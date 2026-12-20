import crypto from 'node:crypto';

const MAX = 300;
const TTL_MS = 24 * 60 * 60 * 1000;
const store = new Map();

export function makeKey(obj) {
  return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
}

export function cacheGet(key) {
  const hit = store.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > TTL_MS) {
    store.delete(key);
    return undefined;
  }
  return hit.value;
}

export function cacheSet(key, value) {
  if (store.size >= MAX) store.delete(store.keys().next().value);
  store.set(key, { at: Date.now(), value });
}
