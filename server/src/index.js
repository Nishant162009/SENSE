import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { AiError } from './adaption.js';
import { aiConfigured, getConfig } from './config.js';
import { authGate } from './auth.js';
import { rateLimit } from './ratelimit.js';
import { registerRoutes } from './routes.js';

const app = express();
// On Render the server sits behind one proxy; this makes req.ip the visitor's address, not the proxy's.
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 8787;
const allowed = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  // A browser's Origin never ends in a slash, so "https://site.onrender.com/" typed in the dashboard would never match. Strip it.
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);
// Extension IDs allowed to call this server. When empty (development), any chrome-extension:// origin is accepted.
const extensionIds = (process.env.ALLOWED_EXTENSION_IDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const extensionAllowed = (origin) => {
  if (!origin.startsWith('chrome-extension://')) return false;
  return extensionIds.length === 0 || extensionIds.includes(origin.slice('chrome-extension://'.length));
};

app.use(
  cors({
    origin(origin, cb) {
      // No Origin header = same-machine tools such as curl. Set ALLOWED_EXTENSION_IDS to restrict the extension origin.
      if (!origin || allowed.includes(origin) || extensionAllowed(origin)) return cb(null, true);
      return cb(new AiError('Origin not allowed', { status: 403, code: 'origin' }));
    },
  }),
);
app.use(express.json({ limit: '2mb' }));

// Health check. Reports only whether the key is set. It never returns or logs the key itself.
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiConfigured: aiConfigured(), model: getConfig().model || null });
});

// Chrome DevTools probes this path on localhost; answer quietly instead of logging a 404.
app.get('/.well-known/appspecific/com.chrome.devtools.json', (_req, res) => res.status(204).end());

app.use('/api', rateLimit, authGate);
registerRoutes(app);

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof AiError) return res.status(err.status).json({ error: { message: err.message, code: err.code } });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: { message: 'The request was not valid JSON.', code: 'bad_request' } });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: { message: 'The request was too large.', code: 'too_large' } });
  console.error('Unexpected server error:', err?.message ?? err);
  res.status(500).json({ error: { message: 'Something went wrong on the server.', code: 'server' } });
});

app.listen(PORT, () => {
  console.log(`SENSE server listening on http://localhost:${PORT}`);
  console.log(aiConfigured() ? `AI settings found in .env (model: ${getConfig().model}).` : 'AI settings missing: fill in server/.env (see .env.example).');
});
