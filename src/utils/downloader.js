/**
 * yt-dlp Wrapper
 * Handles video/audio downloading across platforms
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// Find yt-dlp: prefer environment variable, then local binary, then system PATH
function findYtdlp() {
  if (process.env.YTDLP_PATH) {
    return process.env.YTDLP_PATH;
  }
  const localPath = path.join(__dirname, '..', '..', 'yt-dlp');
  const fs = require('fs');
  if (fs.existsSync(localPath)) {
    return localPath;
  }
  // Fall back to system PATH
  return 'yt-dlp';
}
const YTDLP_PATH = findYtdlp();
const OUTPUT_DIR = process.env.SMX_OUTPUT_DIR || path.join(__dirname, '..', '..', 'output');

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

/**
 * Get video ID using yt-dlp
 * @param {string} url
 * @returns {Promise<string>}
 */
async function getVideoId(url) {
  try {
    const result = execSync(`${YTDLP_PATH} --print id "${url}" 2>/dev/null`, {
      encoding: 'utf8',
      timeout: 30000
    });
    return result.trim();
  } catch (error) {
    throw new Error(`Failed to get video ID: ${error.message}`);
  }
}

/**
 * Get video metadata as JSON
 * @param {string} url
 * @returns {Promise<object>}
 */
async function getMetadata(url) {
  try {
    const result = execSync(
      `${YTDLP_PATH} --dump-json --no-download "${url}" 2>/dev/null`,
      {
        encoding: 'utf8',
        timeout: 60000,
        maxBuffer: 10 * 1024 * 1024
      }
    );
    return JSON.parse(result);
  } catch (error) {
    throw new Error(`Failed to get metadata: ${error.message}`);
  }
}

/**
 * Download subtitles/captions
 * @param {string} url
 * @param {object} options
 * @returns {Promise<string|null>} Path to VTT file or null
 */
async function downloadCaptions(url, options = {}) {
  const { language = 'en', videoId = null } = options;
  const id = videoId || await getVideoId(url);

  // Try multiple language codes
  const langCodes = [
    `${language}-US`,
    `${language}-GB`,
    language,
    `${language}-orig`,
    'en-US',
    'en'
  ];

  for (const lang of langCodes) {
    try {
      execSync(
        `${YTDLP_PATH} --write-subs --write-auto-subs --sub-lang ${lang} --skip-download -o "${OUTPUT_DIR}/%(id)s" "${url}" 2>&1`,
        { timeout: 30000 }
      );

      // Check for various subtitle file patterns
      const patterns = [
        `${id}.${lang}.vtt`,
        `${id}.${lang.toLowerCase()}.vtt`,
        `${id}.${lang.replace('-', '_')}.vtt`
      ];

      for (const pattern of patterns) {
        const subsPath = path.join(OUTPUT_DIR, pattern);
        if (fs.existsSync(subsPath)) {
          return subsPath;
        }
      }

      // Check for any VTT file with this ID
      const files = fs.readdirSync(OUTPUT_DIR);
      const vttFile = files.find(f => f.startsWith(id) && f.endsWith('.vtt'));
      if (vttFile) {
        return path.join(OUTPUT_DIR, vttFile);
      }
    } catch (e) {
      // Continue to next language code
    }
  }

  return null;
}

/**
 * Download video and extract audio
 * @param {string} url
 * @param {object} options
 * @returns {Promise<string>} Path to audio file
 */
async function downloadAudio(url, options = {}) {
  const { videoId = null, format = 'mp3' } = options;
  const id = videoId || await getVideoId(url);

  const videoPath = path.join(OUTPUT_DIR, `${id}.mp4`);
  const audioPath = path.join(OUTPUT_DIR, `${id}.${format}`);

  // Download video if not exists
  if (!fs.existsSync(videoPath)) {
    try {
      execSync(
        `${YTDLP_PATH} -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" -o "${OUTPUT_DIR}/%(id)s.%(ext)s" "${url}" 2>&1`,
        { timeout: 120000 }
      );
    } catch (error) {
      throw new Error(`Failed to download video: ${error.message}`);
    }
  }

  // Extract audio if not exists
  if (!fs.existsSync(audioPath)) {
    try {
      execSync(
        `ffmpeg -i "${videoPath}" -vn -acodec libmp3lame -q:a 2 "${audioPath}" -y 2>/dev/null`,
        { timeout: 60000 }
      );
    } catch (error) {
      throw new Error(`Failed to extract audio: ${error.message}`);
    }
  }

  return audioPath;
}

/**
 * Clean up temporary files for a video
 * @param {string} videoId
 */
function cleanup(videoId) {
  const patterns = ['.mp4', '.mp3', '.vtt', '.m4a', '.webm'];
  for (const ext of patterns) {
    const filePath = path.join(OUTPUT_DIR, `${videoId}${ext}`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

module.exports = {
  getVideoId,
  getMetadata,
  downloadCaptions,
  downloadAudio,
  cleanup,
  OUTPUT_DIR,
  YTDLP_PATH
};
