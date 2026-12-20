import { getConfig } from './config.js';

export class AiError extends Error {
  constructor(message, { status = 502, code = 'ai_error' } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function detail(body) {
  const m = body?.error?.message ?? body?.message ?? body?.detail;
  return typeof m === 'string' ? m.slice(0, 200) : '';
}

/**
 * One call to Adaption's OpenAI-compatible chat completions endpoint.
 * The API key is only ever used in the Authorization header and is never logged.
 */
export async function chatCompletion({ messages, maxTokens, temperature = 0.2 }) {
  const { apiKey, baseUrl, model } = getConfig();
  if (!apiKey || !baseUrl || !model) {
    throw new AiError('The AI service is not set up on the server. Fill in server/.env.', { status: 503, code: 'not_configured' });
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60_000);
  let res;
  try {
    res = await fetch(`${baseUrl}/api/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature, stream: false }),
      signal: ctrl.signal,
    });
  } catch (e) {
    const timedOut = e?.name === 'AbortError';
    throw new AiError(timedOut ? 'The AI service took too long to answer. Try again.' : 'Could not reach the AI service. Check the internet connection and ADAPTION_API_BASE_URL.', {
      status: 504,
      code: timedOut ? 'timeout' : 'network',
    });
  } finally {
    clearTimeout(timer);
  }

  const raw = await res.text();
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    body = undefined;
  }

  if (!res.ok) {
    console.error(`Adaption returned HTTP ${res.status}`);
    const extra = detail(body);
    const tail = extra ? ` Details: ${extra}` : '';
    if (res.status === 401 || res.status === 403) throw new AiError(`The AI service rejected the API key. Check ADAPTION_API_KEY in server/.env.${tail}`, { status: 502, code: 'auth' });
    if (res.status === 402) throw new AiError(`The AI service says the account is out of credits.${tail}`, { status: 502, code: 'credits' });
    if (res.status === 404) throw new AiError(`The AI service did not find that model or endpoint. Check ADAPTION_MODEL and ADAPTION_API_BASE_URL.${tail}`, { status: 502, code: 'not_found' });
    if (res.status === 429) throw new AiError(`The AI service is rate-limiting requests. Wait a moment and try again.${tail}`, { status: 429, code: 'rate_limited' });
    throw new AiError(`The AI service returned an error (HTTP ${res.status}).${tail}`, { status: 502, code: 'upstream' });
  }

  const choice = body?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new AiError('The AI service returned an empty answer. Try again or rephrase the question.', { code: 'empty' });
  }
  return { text: content, usage: body.usage ?? null, finishReason: choice.finish_reason ?? null };
}

/** GET /api/v1/models (hosted models available to this key). */
export async function listModels() {
  const { apiKey, baseUrl } = getConfig();
  if (!apiKey || !baseUrl) throw new AiError('The AI service is not set up on the server.', { status: 503, code: 'not_configured' });
  const res = await fetch(`${baseUrl}/api/v1/models?type=hosted`, { headers: { Authorization: `Bearer ${apiKey}` } });
  if (!res.ok) throw new AiError(`Model list request failed (HTTP ${res.status}).`, { code: 'upstream' });
  const body = await res.json();
  const arr = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
  return arr.map((m) => (typeof m === 'string' ? m : m?.id)).filter(Boolean);
}
