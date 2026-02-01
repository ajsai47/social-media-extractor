#!/usr/bin/env node
/**
 * TikTok Transcribe
 * Downloads TikTok videos and extracts transcripts
 */

const { execSync, exec } = require('child_process');
const fs = require('fs');
const path = require('path');

const YTDLP_PATH = process.env.YTDLP_PATH || path.join(__dirname, 'yt-dlp');
const OUTPUT_DIR = process.env.OUTPUT_DIR || path.join(__dirname, 'output');

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function parseVTT(vtt) {
  const lines = vtt.split('\n');
  const textLines = [];
  let lastLine = '';
  
  for (const line of lines) {
    if (line.startsWith('WEBVTT') || 
        line.includes('-->') || 
        line.trim() === '' ||
        /^\d+$/.test(line.trim())) {
      continue;
    }
    if (line.trim() !== lastLine.trim()) {
      textLines.push(line.trim());
      lastLine = line;
    }
  }
  
  return textLines.join(' ').replace(/\s+/g, ' ').trim();
}

async function transcribe(url, options = {}) {
  const { verbose = true, outputFormat = 'text' } = options;
  
  if (verbose) console.log('🎬 Processing:', url);
  
  // Get video ID
  let videoId;
  try {
    videoId = execSync(`${YTDLP_PATH} --print id "${url}" 2>/dev/null`, { encoding: 'utf8' }).trim();
    if (verbose) console.log('📋 Video ID:', videoId);
  } catch (e) {
    throw new Error('Failed to get video info. Check URL or try again.');
  }
  
  // Try captions first
  const subsPath = path.join(OUTPUT_DIR, `${videoId}.eng-US.vtt`);
  
  try {
    if (verbose) console.log('📝 Checking for captions...');
    execSync(`${YTDLP_PATH} --write-subs --sub-lang eng-US --skip-download -o "${OUTPUT_DIR}/%(id)s" "${url}" 2>&1`);
    
    if (fs.existsSync(subsPath)) {
      const vtt = fs.readFileSync(subsPath, 'utf8');
      const transcript = parseVTT(vtt);
      
      if (verbose) console.log('✅ Captions extracted!\n');
      
      if (outputFormat === 'json') {
        return { videoId, transcript, method: 'captions', url };
      }
      return transcript;
    }
  } catch (e) {
    if (verbose) console.log('⚠️  No captions found');
  }
  
  // Fallback: download video and extract audio
  if (verbose) console.log('🎥 Downloading video...');
  const videoPath = path.join(OUTPUT_DIR, `${videoId}.mp4`);
  const audioPath = path.join(OUTPUT_DIR, `${videoId}.mp3`);
  
  try {
    execSync(`${YTDLP_PATH} -o "${OUTPUT_DIR}/%(id)s.%(ext)s" "${url}" 2>&1`);
    execSync(`ffmpeg -i "${videoPath}" -vn -acodec libmp3lame -q:a 2 "${audioPath}" -y 2>/dev/null`);
    
    if (verbose) {
      console.log('✅ Audio extracted:', audioPath);
      console.log('\n⚠️  No captions. Use Whisper API to transcribe audio.');
      console.log('   Set OPENAI_API_KEY and run: node whisper.js ' + audioPath);
    }
    
    if (outputFormat === 'json') {
      return { videoId, audioPath, method: 'needs-whisper', url };
    }
    return null;
  } catch (e) {
    throw new Error('Failed to download video: ' + e.message);
  }
}

// CLI
if (require.main === module) {
  const url = process.argv[2];
  const jsonFlag = process.argv.includes('--json');
  
  if (!url) {
    console.log('Usage: node transcribe.js <tiktok_url> [--json]');
    console.log('\nExamples:');
    console.log('  node transcribe.js "https://www.tiktok.com/t/ZThy3xKMN/"');
    console.log('  node transcribe.js "https://www.tiktok.com/@user/video/123" --json');
    process.exit(1);
  }
  
  transcribe(url, { outputFormat: jsonFlag ? 'json' : 'text' })
    .then(result => {
      if (jsonFlag) {
        console.log(JSON.stringify(result, null, 2));
      } else if (result) {
        console.log('\n=== TRANSCRIPT ===\n');
        console.log(result);
        console.log('\n==================');
      }
    })
    .catch(err => {
      console.error('Error:', err.message);
      process.exit(1);
    });
}

module.exports = { transcribe };
