/**
 * Extractor Orchestrator
 * URL detection and platform delegation
 */

const { buildError } = require('./schema');

// Platform imports (lazy loaded)
let platforms = null;

function loadPlatforms() {
  if (!platforms) {
    const TikTok = require('./platforms/tiktok');
    const YouTube = require('./platforms/youtube');
    const Instagram = require('./platforms/instagram');

    platforms = [
      new TikTok(),
      new YouTube(),
      new Instagram()
    ];
  }
  return platforms;
}

/**
 * Detect platform from URL
 * @param {string} url
 * @returns {object|null}
 */
function detectPlatform(url) {
  const allPlatforms = loadPlatforms();
  return allPlatforms.find(p => p.matches(url)) || null;
}

/**
 * Get list of supported platforms
 * @returns {string[]}
 */
function getSupportedPlatforms() {
  return ['tiktok', 'youtube', 'instagram'];
}

/**
 * Validate URL format
 * @param {string} url
 * @returns {boolean}
 */
function isValidUrl(url) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Extract content from a URL
 * @param {string} url
 * @param {object} options
 * @returns {Promise<object>}
 */
async function extract(url, options = {}) {
  const {
    noWhisper = false,
    cookies = null,
    timeout = 60000,
    verbose = false
  } = options;

  // Validate URL
  if (!url || typeof url !== 'string') {
    return buildError({
      platform: 'unknown',
      url: url || '',
      errors: ['Invalid or missing URL']
    });
  }

  if (!isValidUrl(url)) {
    return buildError({
      platform: 'unknown',
      url,
      errors: ['Malformed URL']
    });
  }

  // Detect platform
  const platform = detectPlatform(url);

  if (!platform) {
    return buildError({
      platform: 'unknown',
      url,
      errors: [`Unsupported platform. Supported: ${getSupportedPlatforms().join(', ')}`]
    });
  }

  // Extract using platform-specific handler
  try {
    const result = await Promise.race([
      platform.extract(url, {
        noWhisper,
        cookies,
        verbose
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Extraction timeout')), timeout)
      )
    ]);

    return result;
  } catch (error) {
    return buildError({
      platform: platform.name,
      url,
      errors: [error.message]
    });
  }
}

/**
 * Extract content from multiple URLs
 * @param {string[]} urls
 * @param {object} options
 * @returns {Promise<object[]>}
 */
async function extractBatch(urls, options = {}) {
  const { concurrency = 3, ...extractOptions } = options;

  const results = [];
  const queue = [...urls];

  async function worker() {
    while (queue.length > 0) {
      const url = queue.shift();
      if (url) {
        const result = await extract(url, extractOptions);
        results.push(result);
      }
    }
  }

  // Create workers
  const workers = Array(Math.min(concurrency, urls.length))
    .fill(null)
    .map(() => worker());

  await Promise.all(workers);
  return results;
}

module.exports = {
  extract,
  extractBatch,
  detectPlatform,
  getSupportedPlatforms,
  isValidUrl
};
