#!/usr/bin/env node
/**
 * SMX - Social Media Extractor CLI
 * Universal social media content extraction for AI agents
 */

const { extract, extractBatch, getSupportedPlatforms } = require('../src/extractor');

// Parse command line arguments
function parseArgs(args) {
  const options = {
    url: null,
    urls: [],
    format: 'json',
    noWhisper: false,
    cookies: null,
    timeout: 60000,
    quiet: false,
    verbose: false,
    serve: false,
    port: 3000,
    help: false,
    version: false
  };

  let i = 0;
  while (i < args.length) {
    const arg = args[i];

    if (arg === 'serve') {
      options.serve = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--version' || arg === '-V') {
      options.version = true;
    } else if (arg === '--format' || arg === '-f') {
      options.format = args[++i] || 'json';
    } else if (arg === '--no-whisper') {
      options.noWhisper = true;
    } else if (arg === '--cookies') {
      options.cookies = args[++i];
    } else if (arg === '--timeout') {
      options.timeout = parseInt(args[++i], 10) * 1000;
    } else if (arg === '--quiet' || arg === '-q') {
      options.quiet = true;
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true;
    } else if (arg === '--port' || arg === '-p') {
      options.port = parseInt(args[++i], 10);
    } else if (!arg.startsWith('-')) {
      if (!options.url) {
        options.url = arg;
      }
      options.urls.push(arg);
    }

    i++;
  }

  return options;
}

function showHelp() {
  console.log(`
SMX - Social Media Extractor v1.0.0
Universal social media content extraction for AI agents

Usage:
  smx <url> [options]
  smx serve [options]

Commands:
  <url>           Extract content from a social media URL
  serve           Start HTTP API server

Options:
  -f, --format    Output format: json (default), text, markdown
  --no-whisper    Skip Whisper fallback (captions only)
  --cookies       Path to cookies file for authenticated content
  --timeout       Max seconds per extraction (default: 60)
  -q, --quiet     Suppress progress output (JSON only)
  -v, --verbose   Show debug info
  -h, --help      Show this help message
  -V, --version   Show version number

Server Options:
  -p, --port      Server port (default: 3000)

Supported Platforms:
  - TikTok (videos, shares)
  - YouTube (videos, Shorts)
  - Instagram (Reels, posts, stories*)
  * Stories require --cookies for authentication

Examples:
  # Extract TikTok video
  smx "https://www.tiktok.com/t/ZThy3xKMN/"

  # Extract YouTube Shorts (quiet mode for piping)
  smx "https://youtube.com/shorts/abc" -q | jq .

  # Extract with Whisper disabled
  smx "https://instagram.com/reel/xyz" --no-whisper

  # Start API server
  smx serve --port 3000

Exit Codes:
  0  Success
  1  Invalid input (bad URL, unsupported platform)
  2  Extraction failed

Environment Variables:
  OPENAI_API_KEY    Required for Whisper fallback transcription
  SMX_OUTPUT_DIR    Directory for temporary files (default: ./output)
  YTDLP_PATH        Path to yt-dlp binary (default: ./yt-dlp)
`);
}

function showVersion() {
  const pkg = require('../package.json');
  console.log(`smx v${pkg.version}`);
}

function formatOutput(result, format) {
  if (format === 'text') {
    if (result.content.transcript) {
      return result.content.transcript;
    }
    return '[No transcript available]';
  }

  if (format === 'markdown') {
    const lines = [];
    lines.push(`# ${result.metadata.title || 'Untitled'}`);
    lines.push('');

    if (result.metadata.author) {
      lines.push(`**Author:** [@${result.metadata.author.username}](${result.metadata.author.url})`);
    }

    if (result.metadata.published_at) {
      lines.push(`**Published:** ${result.metadata.published_at}`);
    }

    lines.push(`**Platform:** ${result.status.platform}`);
    lines.push('');

    if (result.content.transcript) {
      lines.push('## Transcript');
      lines.push('');
      lines.push(result.content.transcript);
      lines.push('');
      lines.push(`*Source: ${result.content.transcript_source}*`);
    } else {
      lines.push('*No transcript available*');
    }

    if (result.metadata.description) {
      lines.push('');
      lines.push('## Description');
      lines.push('');
      lines.push(result.metadata.description);
    }

    if (result.metadata.hashtags && result.metadata.hashtags.length > 0) {
      lines.push('');
      lines.push(`**Tags:** ${result.metadata.hashtags.map(t => `#${t}`).join(' ')}`);
    }

    return lines.join('\n');
  }

  // Default: JSON
  return JSON.stringify(result, null, 2);
}

async function main() {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  if (options.help) {
    showHelp();
    process.exit(0);
  }

  if (options.version) {
    showVersion();
    process.exit(0);
  }

  // Server mode
  if (options.serve) {
    const { startServer } = require('../src/server');
    startServer({ port: options.port, verbose: options.verbose });
    return;
  }

  // Extract mode
  if (!options.url) {
    console.error('Error: URL required');
    console.error('Usage: smx <url> [options]');
    console.error('Run "smx --help" for more information');
    process.exit(1);
  }

  try {
    const result = await extract(options.url, {
      noWhisper: options.noWhisper,
      cookies: options.cookies,
      timeout: options.timeout,
      verbose: options.verbose && !options.quiet
    });

    const output = formatOutput(result, options.format);
    console.log(output);

    // Exit with appropriate code
    if (!result.status.success) {
      process.exit(2);
    }
  } catch (error) {
    if (!options.quiet) {
      console.error('Error:', error.message);
    } else {
      // In quiet mode, output error as JSON
      console.log(JSON.stringify({
        status: {
          success: false,
          platform: 'unknown',
          url: options.url,
          extracted_at: new Date().toISOString(),
          errors: [error.message],
          warnings: []
        },
        content: { transcript: null, transcript_source: 'none', language: null, duration_seconds: null },
        metadata: { title: null, description: null, author: null, published_at: null, stats: null, hashtags: [], audio: null },
        raw: {}
      }, null, 2));
    }
    process.exit(2);
  }
}

main();
