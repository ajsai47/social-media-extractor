/**
 * Output Schema Builder
 * Constructs standardized output format for all platforms
 */

/**
 * Build a successful extraction result
 * @param {object} params
 * @returns {object}
 */
function buildResult({
  platform,
  url,
  transcript = null,
  transcriptSource = 'none',
  language = null,
  durationSeconds = null,
  title = null,
  description = null,
  author = null,
  publishedAt = null,
  stats = null,
  hashtags = [],
  audio = null,
  raw = {},
  warnings = []
}) {
  return {
    status: {
      success: true,
      platform,
      url,
      extracted_at: new Date().toISOString(),
      errors: [],
      warnings
    },
    content: {
      transcript,
      transcript_source: transcriptSource,
      language,
      duration_seconds: durationSeconds
    },
    metadata: {
      title,
      description,
      author: author ? {
        username: author.username || null,
        display_name: author.displayName || null,
        url: author.url || null
      } : null,
      published_at: publishedAt,
      stats: stats ? {
        views: stats.views || null,
        likes: stats.likes || null,
        comments: stats.comments || null
      } : null,
      hashtags,
      audio: audio ? {
        title: audio.title || null,
        artist: audio.artist || null
      } : null
    },
    raw
  };
}

/**
 * Build an error result
 * @param {object} params
 * @returns {object}
 */
function buildError({ platform, url, errors, warnings = [] }) {
  return {
    status: {
      success: false,
      platform,
      url,
      extracted_at: new Date().toISOString(),
      errors: Array.isArray(errors) ? errors : [errors],
      warnings
    },
    content: {
      transcript: null,
      transcript_source: 'none',
      language: null,
      duration_seconds: null
    },
    metadata: {
      title: null,
      description: null,
      author: null,
      published_at: null,
      stats: null,
      hashtags: [],
      audio: null
    },
    raw: {}
  };
}

/**
 * Merge partial result with defaults
 * @param {object} partial
 * @param {object} defaults
 * @returns {object}
 */
function mergeResult(partial, defaults) {
  return {
    status: { ...defaults.status, ...partial.status },
    content: { ...defaults.content, ...partial.content },
    metadata: { ...defaults.metadata, ...partial.metadata },
    raw: { ...defaults.raw, ...partial.raw }
  };
}

/**
 * Add a warning to an existing result
 * @param {object} result
 * @param {string} warning
 * @returns {object}
 */
function addWarning(result, warning) {
  return {
    ...result,
    status: {
      ...result.status,
      warnings: [...result.status.warnings, warning]
    }
  };
}

module.exports = {
  buildResult,
  buildError,
  mergeResult,
  addWarning
};
