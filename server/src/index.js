import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { AiError } from './adaption.js';
import { aiConfigured, getConfig } from './config.js';
import { authGate } from './auth.js';
import { rateLimit } from './ratelimit.js';
import { registerRoutes } from './routes.js';

const app = express();

// Render proxy configuration
app.set('trust proxy', 1);

const PORT = Number(process.env.PORT) || 8787;

// Allowed origins
const allowed = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// Allowed Chrome extension IDs
const extensionIds = (process.env.ALLOWED_EXTENSION_IDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const extensionAllowed = (origin) => {
  if (!origin.startsWith('chrome-extension://')) return false;

  return (
    extensionIds.length === 0 ||
    extensionIds.includes(origin.slice('chrome-extension://'.length))
  );
};

// CORS configuration
app.use(
  cors({
    origin(origin, cb) {
      if (
        !origin ||
        allowed.includes(origin) ||
        extensionAllowed(origin)
      ) {
        return cb(null, true);
      }

      return cb(
        new AiError('Origin not allowed', {
          status: 403,
          code: 'origin',
        })
      );
    },
  })
);

// JSON middleware
app.use(express.json({ limit: '2mb' }));

// Root route - FIXES THE ROOT URL 404
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'SENSE API is running!',
    status: 'online',
  });
});

// Health check
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    aiConfigured: aiConfigured(),
    model: getConfig().model || null,
  });
});

// Chrome DevTools probe
app.get(
  '/.well-known/appspecific/com.chrome.devtools.json',
  (_req, res) => res.status(204).end()
);

// API authentication and rate limiting
app.use('/api', rateLimit, authGate);

// Register application routes
registerRoutes(app);

// Error handling middleware
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof AiError) {
    return res.status(err.status).json({
      error: {
        message: err.message,
        code: err.code,
      },
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: {
        message: 'The request was not valid JSON.',
        code: 'bad_request',
      },
    });
  }

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      error: {
        message: 'The request was too large.',
        code: 'too_large',
      },
    });
  }

  console.error('Unexpected server error:', err?.message ?? err);

  return res.status(500).json({
    error: {
      message: 'Something went wrong on the server.',
      code: 'server',
    },
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`SENSE server listening on port ${PORT}`);

  console.log(
    aiConfigured()
      ? `AI settings found (model: ${getConfig().model}).`
      : 'AI settings missing: check server environment variables.'
  );
});
