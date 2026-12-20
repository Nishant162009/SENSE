import { chatCompletion, listModels, AiError } from './adaption.js';
import { aiConfigured, getConfig } from './config.js';
import { ACTIONS, LENGTHS, MAX_TOKENS, MODES, askMessages, transformMessages } from './prompts.js';
import { snapshot } from './usage.js';
import { bad, clean, respond, wrap } from './http.js';
import { registerVisionRoutes } from './vision.js';

const MAX_CHUNKS = 8;
const MAX_CHUNK_CHARS = 4000;
const MAX_TOTAL_CHARS = 14000;

function validate(body, { needsQuestion }) {
  if (!body || typeof body !== 'object') throw bad('The request was empty.');
  const mode = body.mode ?? 'simple';
  const length = body.length ?? 'medium';
  if (!MODES.includes(mode)) throw bad('Unknown explanation style.');
  if (!LENGTHS.includes(length)) throw bad('Unknown answer length.');
  const docName = String(body.docName ?? 'Untitled').slice(0, 120);

  const chunks = body.chunks;
  if (!Array.isArray(chunks) || chunks.length === 0) throw bad('No document text was provided.');
  if (chunks.length > MAX_CHUNKS) throw bad('Too many passages were sent.');
  let total = 0;
  const clean = chunks.map((c) => {
    const id = Number(c?.id);
    const text = typeof c?.text === 'string' ? c.text.trim() : '';
    if (!Number.isInteger(id) || !text) throw bad('A passage was malformed.');
    if (text.length > MAX_CHUNK_CHARS) throw bad('A passage was too long.');
    total += text.length;
    return { id, label: String(c.label ?? `Passage ${id}`).slice(0, 60), text };
  });
  if (total > MAX_TOTAL_CHARS) throw bad('Too much text was sent at once.');

  let question = '';
  if (needsQuestion) {
    question = typeof body.question === 'string' ? body.question.trim() : '';
    if (!question) throw bad('Type a question first.');
    if (question.length > 1000) throw bad('The question is too long. Keep it under 1000 characters.');
  }
  const history = Array.isArray(body.history)
    ? body.history
        .slice(-3)
        .map((h) => ({ q: String(h?.q ?? '').slice(0, 600), a: String(h?.a ?? '').slice(0, 800) }))
        .filter((h) => h.q && h.a)
    : [];
  return { mode, length, docName, chunks: clean, question, history };
}

function parseAsk(raw, validIds) {
  const text = raw.trim();
  const re = /^[ \t]*(FROM_DOCUMENT|ADDED_EXPLANATION|SOURCES)[ \t]*:[ \t]*/gim;
  const found = [...text.matchAll(re)];
  if (!found.length) return { parts: [{ kind: 'unlabeled', text: clean(text) }], sources: [] };

  const parts = [];
  let sources = [];
  found.forEach((m, i) => {
    const start = m.index + m[0].length;
    const end = i + 1 < found.length ? found[i + 1].index : text.length;
    const body = text.slice(start, end).trim();
    const name = m[1].toUpperCase();
    if (name === 'SOURCES') {
      sources = [...new Set((body.match(/\d+/g) ?? []).map(Number))].filter((n) => validIds.has(n));
    } else if (name === 'FROM_DOCUMENT' && body) {
      parts.push({ kind: 'document', text: clean(body) });
    } else if (name === 'ADDED_EXPLANATION' && body && !/^none\.?$/i.test(body)) {
      parts.push({ kind: 'added', text: clean(body) });
    }
  });
  if (!parts.length) parts.push({ kind: 'unlabeled', text: clean(text) });
  return { parts, sources };
}

export function registerRoutes(app) {
  registerVisionRoutes(app);

  app.post(
    '/api/ask',
    wrap(async (req, res) => {
      const v = validate(req.body, { needsQuestion: true });
      const ids = new Set(v.chunks.map((c) => c.id));
      await respond(
        res,
        { a: 'ask', ...v, chunks: v.chunks.map((c) => [c.id, c.text]) },
        () => chatCompletion({ messages: askMessages(v), maxTokens: MAX_TOKENS[v.length] }),
        (raw) => parseAsk(raw, ids),
      );
    }),
  );

  app.post(
    '/api/transform',
    wrap(async (req, res) => {
      const action = req.body?.action;
      if (!ACTIONS.includes(action)) throw bad('Unknown action.');
      const v = validate(req.body, { needsQuestion: false });
      const ids = v.chunks.map((c) => c.id);
      // Simplify, summary and overview come from the document. Term explanations and examples are general knowledge.
      const kind = action === 'terms' || action === 'example' ? 'added' : 'document';
      await respond(
        res,
        { a: action, ...v, chunks: v.chunks.map((c) => [c.id, c.text]) },
        () => chatCompletion({ messages: transformMessages({ action, ...v }), maxTokens: MAX_TOKENS[v.length] }),
        (raw) => ({ parts: [{ kind, text: clean(raw) }], sources: ids }),
      );
    }),
  );

  app.get('/api/usage', (_req, res) => res.json(snapshot()));

  // Lists the hosted models for this key and says whether the configured model is among them.
  app.get(
    '/api/models',
    wrap(async (_req, res) => {
      if (!aiConfigured()) throw new AiError('The AI service is not set up on the server.', { status: 503, code: 'not_configured' });
      const models = await listModels();
      res.json({ configuredModel: getConfig().model, available: models.includes(getConfig().model), models });
    }),
  );
}
