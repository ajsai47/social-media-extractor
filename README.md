# SMX - Social Media Extractor

Universal social media content extraction for AI agents. Supports TikTok, YouTube, and Instagram with automatic transcription.

## Features

- **Multi-platform support** — TikTok, YouTube (videos + Shorts), Instagram (Reels, posts, stories)
- **Automatic transcription** — Extracts built-in captions or falls back to Whisper API
- **Structured JSON output** — Consistent schema across all platforms for easy AI consumption
- **Multiple interfaces** — CLI, Node.js module, HTTP API
- **Graceful degradation** — Returns partial data when full extraction isn't possible

## Quick Start

```bash
# Install
npm install
./install-ytdlp.sh

# Extract (JSON output)
npx smx "https://www.tiktok.com/t/ZThy3xKMN/"

# Quiet mode for piping
npx smx "https://youtube.com/shorts/abc123" -q | jq .content.transcript

# Start API server
npx smx serve --port 3000
```

## Installation

```bash
git clone <repo>
cd social-media-extractor
npm install
```

This installs yt-dlp automatically. You also need:
- Node.js 18+
- ffmpeg (for audio extraction when using Whisper)

## CLI Usage

```bash
smx <url> [options]

Options:
  -f, --format    Output format: json (default), text, markdown
  --no-whisper    Skip Whisper fallback (captions only)
  --cookies       Path to cookies file for authenticated content
  --timeout       Max seconds per extraction (default: 60)
  -q, --quiet     Suppress progress output (JSON only)
  -v, --verbose   Show debug info

Server Mode:
  smx serve [options]
  -p, --port      Server port (default: 3000)
```

### Examples

```bash
# TikTok video
smx "https://www.tiktok.com/t/ZThy3xKMN/"

# YouTube Shorts
smx "https://youtube.com/shorts/dQw4w9WgXcQ"

# Instagram Reel (text output)
smx "https://instagram.com/reel/xyz123" -f text

# With authenticated content
smx "https://instagram.com/stories/user/123" --cookies cookies.txt
```

## Node.js Module

```javascript
const { extract, extractBatch } = require('social-media-extractor');

// Single URL
const result = await extract('https://tiktok.com/@user/video/123');
console.log(result.content.transcript);

// Multiple URLs
const results = await extractBatch([
  'https://tiktok.com/...',
  'https://youtube.com/...',
  'https://instagram.com/...'
], { concurrency: 3 });
```

## HTTP API

Start the server:
```bash
smx serve --port 3000
```

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check and platform info |
| GET | `/extract?url=...` | Extract single URL |
| POST | `/extract` | Extract single URL (body: `{url}`) |
| POST | `/extract/batch` | Extract multiple URLs (body: `{urls}`) |

### Examples

```bash
# Health check
curl http://localhost:3000/health

# Extract (GET)
curl "http://localhost:3000/extract?url=https://tiktok.com/..."

# Extract (POST)
curl -X POST http://localhost:3000/extract \
  -H "Content-Type: application/json" \
  -d '{"url": "https://tiktok.com/..."}'

# Batch extract
curl -X POST http://localhost:3000/extract/batch \
  -H "Content-Type: application/json" \
  -d '{"urls": ["https://tiktok.com/...", "https://youtube.com/..."]}'
```

## Output Schema

All extractions return this consistent structure:

```json
{
  "status": {
    "success": true,
    "platform": "tiktok",
    "url": "https://...",
    "extracted_at": "2026-02-01T17:30:00Z",
    "errors": [],
    "warnings": ["captions_unavailable", "used_whisper_fallback"]
  },
  "content": {
    "transcript": "Full spoken text here...",
    "transcript_source": "captions | whisper | none",
    "language": "en",
    "duration_seconds": 45
  },
  "metadata": {
    "title": "Video title",
    "description": "Video description...",
    "author": {
      "username": "creator123",
      "display_name": "Creator Name",
      "url": "https://..."
    },
    "published_at": "2026-01-15",
    "stats": {
      "views": 150000,
      "likes": 5000,
      "comments": 230
    },
    "hashtags": ["viral", "fyp"],
    "audio": {
      "title": "Original Sound",
      "artist": "creator123"
    }
  },
  "raw": {}
}
```

## Transcription

### Captions (Free)
Most videos have auto-generated captions. SMX extracts these first — completely free.

### Whisper Fallback
When no captions are available, SMX can use OpenAI's Whisper API:

```bash
export OPENAI_API_KEY=sk-...
smx "https://video-without-captions.com/..."
```

Use `--no-whisper` to disable the fallback.

### Cost

| Method | Cost |
|--------|------|
| Built-in captions | $0 |
| Whisper API | ~$0.006/min |

## Supported Platforms

### TikTok
- Regular videos
- Share links (`tiktok.com/t/...`)
- Direct links (`tiktok.com/@user/video/123`)

### YouTube
- Regular videos
- Shorts
- Embed links

### Instagram
- Reels
- Posts (video posts)
- Stories (requires `--cookies`)
- IGTV

## Authentication

Some content requires authentication (private videos, stories). Export cookies from your browser:

1. Install a cookie export extension (e.g., "Get cookies.txt")
2. Log into the platform
3. Export cookies to a file
4. Use with SMX:

```bash
smx "https://instagram.com/stories/user/123" --cookies cookies.txt
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | OpenAI API key for Whisper fallback |
| `SMX_OUTPUT_DIR` | Directory for temporary files (default: `./output`) |
| `YTDLP_PATH` | Path to yt-dlp binary (default: `./yt-dlp`) |
| `SMX_API_KEY` | API key for server authentication |

## Error Handling

SMX uses graceful degradation:

| Scenario | Behavior |
|----------|----------|
| Invalid URL | Fail immediately, exit code 1 |
| Unsupported platform | Fail immediately, exit code 1 |
| Private/deleted video | Fail with error message |
| No captions | Try Whisper, or return partial data with warning |
| Whisper fails | Return partial data with warning |
| Rate limited | Retry with exponential backoff |

## Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Invalid input (bad URL, unsupported platform) |
| 2 | Extraction failed |

## License

MIT
