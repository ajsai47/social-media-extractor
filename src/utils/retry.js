/**
 * Retry Utility with Exponential Backoff
 */

const DEFAULT_OPTIONS = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
  retryableErrors: ['ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'EAI_AGAIN'],
  retryableStatusCodes: [429, 500, 502, 503, 504],
  onRetry: null
};

/**
 * Sleep for specified milliseconds
 * @param {number} ms
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Check if an error is retryable
 * @param {Error} error
 * @param {object} options
 * @returns {boolean}
 */
function isRetryable(error, options) {
  // Check error codes
  if (error.code && options.retryableErrors.includes(error.code)) {
    return true;
  }

  // Check HTTP status codes
  if (error.status && options.retryableStatusCodes.includes(error.status)) {
    return true;
  }

  // Check for rate limit messages
  if (error.message && /rate.?limit|too.?many.?requests/i.test(error.message)) {
    return true;
  }

  return false;
}

/**
 * Execute a function with retry logic
 * @param {Function} fn - Async function to execute
 * @param {object} options - Retry options
 * @returns {Promise<any>}
 */
async function withRetry(fn, options = {}) {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError;
  let delay = opts.initialDelayMs;

  for (let attempt = 1; attempt <= opts.maxRetries + 1; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Don't retry if we've exhausted attempts or error isn't retryable
      if (attempt > opts.maxRetries || !isRetryable(error, opts)) {
        throw error;
      }

      // Calculate delay with jitter
      const jitter = Math.random() * 0.3 * delay;
      const actualDelay = Math.min(delay + jitter, opts.maxDelayMs);

      // Callback for logging/monitoring
      if (opts.onRetry) {
        opts.onRetry({
          attempt,
          error,
          nextDelayMs: actualDelay
        });
      }

      await sleep(actualDelay);
      delay *= opts.backoffMultiplier;
    }
  }

  throw lastError;
}

/**
 * Create a retry-wrapped version of a function
 * @param {Function} fn
 * @param {object} options
 * @returns {Function}
 */
function retryable(fn, options = {}) {
  return (...args) => withRetry(() => fn(...args), options);
}

module.exports = {
  withRetry,
  retryable,
  sleep,
  isRetryable,
  DEFAULT_OPTIONS
};
