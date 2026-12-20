import { AiError } from './adaption.js';

const hits = new Map(); // visitor address -> times of recent requests
const WINDOW = 10 * 60 * 1000;

/**
 * A simple per-visitor limit on POST requests (the ones that can spend AI credits).
 * It lives in memory, so it resets when the server restarts or sleeps. It is a brake, not a wall.
 * Set RATE_LIMIT_PER_10_MIN to change it.
 */
export function rateLimit(req, _res, next) {
  if (req.method !== 'POST') return next();
  const max = Number(process.env.RATE_LIMIT_PER_10_MIN) > 0 ? Number(process.env.RATE_LIMIT_PER_10_MIN) : 60;
  const now = Date.now();
  const key = req.ip || 'unknown';
  const recent = (hits.get(key) || []).filter((t) => now - t < WINDOW);
  if (recent.length >= max) {
    return next(new AiError('Too many requests from this connection. Please wait a few minutes and try again.', { status: 429, code: 'rate_limited' }));
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW)) hits.delete(k);
  next();
}
