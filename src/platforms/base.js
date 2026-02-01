/**
 * Base Platform Class
 * Abstract class defining the interface for all platform extractors
 */

class BasePlatform {
  constructor() {
    if (this.constructor === BasePlatform) {
      throw new Error('BasePlatform is abstract and cannot be instantiated directly');
    }
  }

  /**
   * Platform identifier (e.g., 'tiktok', 'youtube', 'instagram')
   * @returns {string}
   */
  get name() {
    throw new Error('Subclass must implement name getter');
  }

  /**
   * Regex patterns to match URLs for this platform
   * @returns {RegExp[]}
   */
  get urlPatterns() {
    throw new Error('Subclass must implement urlPatterns getter');
  }

  /**
   * Check if a URL belongs to this platform
   * @param {string} url
   * @returns {boolean}
   */
  matches(url) {
    return this.urlPatterns.some(pattern => pattern.test(url));
  }

  /**
   * Extract video ID from URL
   * @param {string} url
   * @returns {Promise<string>}
   */
  async getVideoId(url) {
    throw new Error('Subclass must implement getVideoId');
  }

  /**
   * Extract metadata from video
   * @param {string} url
   * @param {object} options
   * @returns {Promise<object>}
   */
  async getMetadata(url, options = {}) {
    throw new Error('Subclass must implement getMetadata');
  }

  /**
   * Get available captions/subtitles
   * @param {string} url
   * @param {object} options
   * @returns {Promise<string|null>} VTT content or null if unavailable
   */
  async getCaptions(url, options = {}) {
    throw new Error('Subclass must implement getCaptions');
  }

  /**
   * Download video/audio for Whisper processing
   * @param {string} url
   * @param {object} options
   * @returns {Promise<string>} Path to audio file
   */
  async downloadAudio(url, options = {}) {
    throw new Error('Subclass must implement downloadAudio');
  }

  /**
   * Full extraction pipeline
   * @param {string} url
   * @param {object} options
   * @returns {Promise<object>} Structured extraction result
   */
  async extract(url, options = {}) {
    throw new Error('Subclass must implement extract');
  }
}

module.exports = BasePlatform;
