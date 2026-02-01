/**
 * Social Media Extractor
 * Universal social media content extraction for AI agents
 */

const { extract, extractBatch, detectPlatform, getSupportedPlatforms, isValidUrl } = require('./extractor');
const { buildResult, buildError, addWarning } = require('./schema');
const { TikTok, YouTube, Instagram, BasePlatform } = require('./platforms');
const { captions, whisper } = require('./transcription');
const { startServer } = require('./server');

module.exports = {
  // Main extraction functions
  extract,
  extractBatch,

  // URL utilities
  detectPlatform,
  getSupportedPlatforms,
  isValidUrl,

  // Schema builders
  buildResult,
  buildError,
  addWarning,

  // Platform classes (for extension)
  platforms: {
    BasePlatform,
    TikTok,
    YouTube,
    Instagram
  },

  // Transcription utilities
  transcription: {
    captions,
    whisper
  },

  // Server
  startServer
};
