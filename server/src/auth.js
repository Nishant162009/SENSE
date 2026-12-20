import { AiError } from './adaption.js';

const seen = new Map(); // token -> expiry time; avoids asking Supabase on every request
const TTL = 60_000;

/**
 * Optional login gate. When REQUIRE_AUTH=true, every /api route except /api/health needs a valid
 * Supabase access token (Authorization: Bearer ...). The token is checked with Supabase itself.
 * Only the public anon key is needed here. Tokens are never logged.
 */
export async function authGate(req, _res, next) {
  try {
    if (process.env.REQUIRE_AUTH !== 'true' || req.path === '/health' || req.method === 'OPTIONS') return next();
    const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
    const anon = process.env.SUPABASE_ANON_KEY || '';
    if (!url || !anon) throw new AiError('Login is required, but the server has no SUPABASE_URL and SUPABASE_ANON_KEY.', { status: 503, code: 'auth_not_configured' });

    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) throw new AiError('Please sign in to use AI features.', { status: 401, code: 'auth_required' });
    if ((seen.get(token) ?? 0) > Date.now()) return next();

    const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new AiError('Your sign-in has expired. Please sign in again.', { status: 401, code: 'auth_invalid' });
    if (seen.size > 500) seen.clear();
    seen.set(token, Date.now() + TTL);
    next();
  } catch (e) {
    next(e instanceof AiError ? e : new AiError('Could not check your sign-in. Try again.', { status: 502, code: 'auth_check_failed' }));
  }
}
