// All settings are read when needed (not at import time) so .env is always loaded first.

// Prices in credits per 1M tokens, from the Adaption "Models" docs page. Used only for a rough estimate.
export const PRICES = {
  'gemma-4-31b-it': { in: 0.09, out: 0.34 },
  'gemma-4-26b-a4b-it': { in: 0.077, out: 0.26 },
  'glm-5.2': { in: 1.4, out: 4.4 },
  'glm-5.3-flash': { in: 0.15, out: 0.5 },
  'qwen3.5-397b': { in: 0.55, out: 3.5 },
  'qwen4-35b-a3b': { in: 0.06, out: 0.36 },
  'deepseek-v4.1-flash-1017': { in: 0.3, out: 1.2 },
  'nemotron-SEA-LION-v4.8-120b-a12b': { in: 0.08, out: 0.45 },
  'qwen-SEA-LION-v5-397b-a17b-plus': { in: 0.55, out: 3.5 },
};

export function getConfig() {
  const cap = Number(process.env.MAX_AI_CALLS_PER_DAY);
  return {
    apiKey: process.env.ADAPTION_API_KEY || '',
    // Host only. If someone pastes a URL ending in /api/v1, strip it.
    baseUrl: (process.env.ADAPTION_API_BASE_URL || '').trim().replace(/\/+$/, '').replace(/\/api\/v1$/, ''),
    model: (process.env.ADAPTION_MODEL || '').trim(),
    dailyCap: Number.isFinite(cap) && cap > 0 ? cap : 200,
  };
}

export const aiConfigured = () => {
  const c = getConfig();
  return Boolean(c.apiKey && c.baseUrl && c.model);
};
