/**
 * HTTP API Server
 * RESTful interface for social media extraction
 */

const { extract, extractBatch, getSupportedPlatforms } = require('./extractor');

let express;
try {
  express = require('express');
} catch (e) {
  express = null;
}

/**
 * Create Express app with routes
 * @param {object} options
 * @returns {object} Express app
 */
function createApp(options = {}) {
  if (!express) {
    throw new Error('Express not installed. Run: npm install express');
  }

  const app = express();
  const { apiKey = null, verbose = false } = options;

  // Middleware
  app.use(express.json());

  // Optional API key authentication
  if (apiKey) {
    app.use((req, res, next) => {
      const providedKey = req.headers['x-api-key'];
      if (providedKey !== apiKey) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Invalid or missing X-API-Key header'
        });
      }
      next();
    });
  }

  // Request logging
  if (verbose) {
    app.use((req, res, next) => {
      console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
      next();
    });
  }

  // Health check
  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      version: require('../package.json').version,
      platforms: getSupportedPlatforms(),
      whisper_available: !!process.env.OPENAI_API_KEY
    });
  });

  // Single URL extraction (GET)
  app.get('/extract', async (req, res) => {
    const { url, no_whisper, timeout } = req.query;

    if (!url) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'URL parameter required'
      });
    }

    try {
      const result = await extract(url, {
        noWhisper: no_whisper === 'true',
        timeout: timeout ? parseInt(timeout, 10) * 1000 : 60000,
        verbose
      });

      const statusCode = result.status.success ? 200 : 422;
      res.status(statusCode).json(result);
    } catch (error) {
      res.status(500).json({
        error: 'Internal Server Error',
        message: error.message
      });
    }
  });

  // Single URL extraction (POST)
  app.post('/extract', async (req, res) => {
    const { url, no_whisper, noWhisper, timeout, cookies } = req.body;

    if (!url) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'URL required in request body'
      });
    }

    try {
      const result = await extract(url, {
        noWhisper: no_whisper || noWhisper || false,
        timeout: timeout ? parseInt(timeout, 10) * 1000 : 60000,
        cookies,
        verbose
      });

      const statusCode = result.status.success ? 200 : 422;
      res.status(statusCode).json(result);
    } catch (error) {
      res.status(500).json({
        error: 'Internal Server Error',
        message: error.message
      });
    }
  });

  // Batch extraction
  app.post('/extract/batch', async (req, res) => {
    const { urls, no_whisper, noWhisper, timeout, concurrency } = req.body;

    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'URLs array required in request body'
      });
    }

    if (urls.length > 50) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Maximum 50 URLs per batch request'
      });
    }

    try {
      const results = await extractBatch(urls, {
        noWhisper: no_whisper || noWhisper || false,
        timeout: timeout ? parseInt(timeout, 10) * 1000 : 60000,
        concurrency: concurrency || 3,
        verbose
      });

      const successCount = results.filter(r => r.status.success).length;
      const failCount = results.length - successCount;

      res.json({
        summary: {
          total: results.length,
          success: successCount,
          failed: failCount
        },
        results
      });
    } catch (error) {
      res.status(500).json({
        error: 'Internal Server Error',
        message: error.message
      });
    }
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({
      error: 'Not Found',
      message: `Route ${req.method} ${req.path} not found`,
      available_routes: [
        'GET  /health',
        'GET  /extract?url=...',
        'POST /extract',
        'POST /extract/batch'
      ]
    });
  });

  // Error handler
  app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({
      error: 'Internal Server Error',
      message: err.message
    });
  });

  return app;
}

/**
 * Start the HTTP server
 * @param {object} options
 */
function startServer(options = {}) {
  const {
    port = 3000,
    host = '0.0.0.0',
    apiKey = process.env.SMX_API_KEY,
    verbose = false
  } = options;

  const app = createApp({ apiKey, verbose });

  app.listen(port, host, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                 SMX - Social Media Extractor              ║
╠═══════════════════════════════════════════════════════════╣
║  Server running at http://${host}:${port}                    ║
║                                                           ║
║  Endpoints:                                               ║
║    GET  /health           - Health check                  ║
║    GET  /extract?url=...  - Extract single URL            ║
║    POST /extract          - Extract single URL            ║
║    POST /extract/batch    - Extract multiple URLs         ║
║                                                           ║
║  Platforms: TikTok, YouTube, Instagram                    ║
║  Whisper: ${process.env.OPENAI_API_KEY ? 'Enabled' : 'Disabled (set OPENAI_API_KEY)'}                           ║
${apiKey ? '║  Auth: API key required (X-API-Key header)               ║' : '║  Auth: None (public access)                               ║'}
╚═══════════════════════════════════════════════════════════╝
    `);
  });

  return app;
}

module.exports = {
  createApp,
  startServer
};
