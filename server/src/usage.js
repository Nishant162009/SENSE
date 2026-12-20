import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRICES, getConfig } from './config.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const file = path.join(dir, 'usage.json');

function today() {
  return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
}
function fresh() {
  return { date: today(), calls: 0, cacheHits: 0, promptTokens: 0, completionTokens: 0, estimatedCredits: 0 };
}
function load() {
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    return s.date === today() ? { ...fresh(), ...s } : fresh();
  } catch {
    return fresh();
  }
}

let state = load();

function roll() {
  if (state.date !== today()) state = fresh();
}
function save() {
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(state));
  } catch {
    /* Usage tracking must never break a request. */
  }
}

/** Count an AI call before making it. Returns false when the daily cap is reached. */
export function reserveCall() {
  roll();
  if (state.calls >= getConfig().dailyCap) return false;
  state.calls += 1;
  save();
  return true;
}

export function recordTokens(usage) {
  roll();
  const p = Number(usage?.prompt_tokens) || 0;
  const c = Number(usage?.completion_tokens) || 0;
  state.promptTokens += p;
  state.completionTokens += c;
  const price = PRICES[getConfig().model];
  // Upper bound: ignores any cached-input discount.
  if (price) state.estimatedCredits += (p * price.in + c * price.out) / 1_000_000;
  save();
}

export function recordCacheHit() {
  roll();
  state.cacheHits += 1;
  save();
}

/** These numbers are the server's own count. They are NOT the account balance. */
export function snapshot() {
  roll();
  const { model, dailyCap } = getConfig();
  return {
    date: state.date,
    calls: state.calls,
    cap: dailyCap,
    cacheHits: state.cacheHits,
    promptTokens: state.promptTokens,
    completionTokens: state.completionTokens,
    estimatedCredits: PRICES[model] ? Number(state.estimatedCredits.toFixed(6)) : null,
    model,
  };
}
