import { AiError } from './adaption.js';
import { getConfig } from './config.js';
import { cacheGet, cacheSet, makeKey } from './cache.js';
import { recordCacheHit, recordTokens, reserveCall } from './usage.js';

export function bad(msg) {
  return new AiError(msg, { status: 400, code: 'bad_request' });
}

/** The model is told to avoid markdown; strip what slips through so it is not read aloud. */
export function clean(text, { citations = true } = {}) {
  let out = text
    .replace(/\*\*|__|`+/g, '')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*[*•]\s+/gm, '- ');
  // Passage markers like [2] are document citations. Image labels may legitimately contain "[2]", so images skip this.
  if (citations) out = out.replace(/\[(\d+)\]/g, '(passage $1)');
  return out.trim();
}

export async function respond(res, cacheParts, call, parse) {
  const key = makeKey(cacheParts);
  const hit = cacheGet(key);
  if (hit) {
    recordCacheHit();
    return res.json({ ...hit, cached: true });
  }
  if (!reserveCall()) {
    throw new AiError(`The daily AI limit (${getConfig().dailyCap} calls) was reached. It resets tomorrow, or raise MAX_AI_CALLS_PER_DAY in server/.env.`, {
      status: 429,
      code: 'daily_cap',
    });
  }
  const out = await call();
  recordTokens(out.usage);
  const result = { ...parse(out.text), truncated: out.finishReason === 'length', cached: false };
  cacheSet(key, result);
  res.json(result);
}

export const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
