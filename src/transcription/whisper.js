/**
 * OpenAI Whisper API Integration
 * Audio transcription fallback when captions unavailable
 */

const fs = require('fs');
const path = require('path');

/**
 * Check if Whisper is available
 * @returns {boolean}
 */
function isAvailable() {
  return !!process.env.OPENAI_API_KEY;
}

/**
 * Transcribe audio file using OpenAI Whisper API
 * @param {string} audioPath - Path to audio file
 * @param {object} options
 * @returns {Promise<object>} Transcription result
 */
async function transcribe(audioPath, options = {}) {
  const {
    language = 'en',
    model = 'whisper-1',
    responseFormat = 'json'
  } = options;

  if (!isAvailable()) {
    throw new Error('OPENAI_API_KEY environment variable not set');
  }

  if (!fs.existsSync(audioPath)) {
    throw new Error(`Audio file not found: ${audioPath}`);
  }

  // Dynamically import OpenAI to avoid issues if not installed
  let OpenAI;
  try {
    OpenAI = require('openai');
  } catch (e) {
    throw new Error('OpenAI package not installed. Run: npm install openai');
  }

  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });

  // Check file size (Whisper has 25MB limit)
  const stats = fs.statSync(audioPath);
  const fileSizeMB = stats.size / (1024 * 1024);

  if (fileSizeMB > 25) {
    throw new Error(`Audio file too large (${fileSizeMB.toFixed(1)}MB). Whisper limit is 25MB.`);
  }

  const audioFile = fs.createReadStream(audioPath);

  const response = await openai.audio.transcriptions.create({
    file: audioFile,
    model,
    language,
    response_format: responseFormat
  });

  // Handle different response formats
  if (typeof response === 'string') {
    return { text: response };
  }

  return {
    text: response.text,
    language: response.language || language,
    duration: response.duration || null
  };
}

/**
 * Transcribe with verbose output including timestamps
 * @param {string} audioPath
 * @param {object} options
 * @returns {Promise<object>}
 */
async function transcribeVerbose(audioPath, options = {}) {
  return transcribe(audioPath, {
    ...options,
    responseFormat: 'verbose_json'
  });
}

/**
 * Get estimated cost for transcription
 * @param {number} durationSeconds
 * @returns {number} Estimated cost in USD
 */
function estimateCost(durationSeconds) {
  // Whisper pricing: $0.006 per minute
  const minutes = durationSeconds / 60;
  return minutes * 0.006;
}

module.exports = {
  transcribe,
  transcribeVerbose,
  isAvailable,
  estimateCost
};
