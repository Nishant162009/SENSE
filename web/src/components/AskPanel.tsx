import { useEffect, useMemo, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import StyleControls from './StyleControls';
import ServerFooter from './ServerFooter';
import VoiceInput from './VoiceInput';
import AnswerView, { type Exchange } from './AnswerView';
import { useSettings, type ExplainMode } from '../context/SettingsContext';
import { AiRequestError, askDocument, transformText, type AiAnswer, type PassageIn, type TransformAction } from '../lib/ai';
import { buildChunks, retrieve, sample, sectionChunk, type Chunk } from '../lib/chunks';
import { splitSections, type DocRecord } from '../lib/documents';
import type { AskContext } from './ExplorePanel';

interface Props {
  doc: DocRecord | null;
  context: AskContext | null;
  /** A question typed on the homepage. */
  initialQuestion?: string;
}

const MODES: { value: ExplainMode; label: string; hint: string }[] = [
  { value: 'simple', label: 'Simple', hint: 'Plain words' },
  { value: 'detailed', label: 'Detailed', hint: 'Full explanation' },
  { value: 'steps', label: 'Step by step', hint: 'One idea at a time' },
];

const DOC_LABELS = { document: 'From your document', added: 'Added by SENSE, not from your document' };

const ACTIONS: Record<TransformAction, { button: string; title: string; labels: Exchange['labels'] }> = {
  simplify: { button: 'Simplify this section', title: 'Simplified version of the selected section', labels: { ...DOC_LABELS, document: 'Simplified from your document' } },
  summarize: { button: 'Summarize this section', title: 'Summary of the selected section', labels: { ...DOC_LABELS, document: 'Summary of your document section' } },
  terms: { button: 'Explain difficult terms', title: 'Difficult terms in the selected section', labels: { ...DOC_LABELS, added: 'Explained by SENSE using general knowledge, not from your document' } },
  example: { button: 'Give an example', title: 'Example for the selected section', labels: { ...DOC_LABELS, added: 'Example from SENSE, general knowledge and not from your document' } },
  overview: { button: 'Document overview', title: 'Overview of the whole document', labels: { ...DOC_LABELS, document: 'Overview of your document, based on excerpts' } },
};

export default function AskPanel({ doc, context, initialQuestion }: Props) {
  const { settings } = useSettings();
  const [question, setQuestion] = useState(initialQuestion ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [focusId, setFocusId] = useState<number | null>(null);
  const idRef = useRef(0);

  const ready = doc?.status === 'ready' && Boolean(doc.text);
  const sections = useMemo(() => (ready && doc?.text ? splitSections(doc.text) : []), [ready, doc?.text]);
  const chunks = useMemo(() => buildChunks(sections), [sections]);

  // A different document means a fresh conversation.
  useEffect(() => {
    setExchanges([]);
    setError('');
    setFocusId(null);
  }, [doc?.id]);

  const selected: Chunk | null = context && doc && context.docId === doc.id ? sectionChunk(sections, context.index) : null;

  const run = async (title: string, labels: Exchange['labels'], used: Chunk[], call: () => Promise<AiAnswer>, replay: Exchange['replay'], mode: ExplainMode, spoken = false) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const answer = await call();
      const id = ++idRef.current;
      const passageLabels = Object.fromEntries(used.map((c) => [c.id, c.label]));
      setExchanges((prev) => [{ id, title, answer, passageLabels, labels, mode, replay, spoken }, ...prev].slice(0, 20));
      setFocusId(id);
    } catch (e) {
      setError(e instanceof AiRequestError ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const toPayload = (used: Chunk[]) => used.map((c) => ({ id: c.id, label: c.label, text: c.text }));
  const common = { mode: settings.mode, length: settings.length, docName: doc?.name ?? '' };

  // Earlier questions in this session (oldest first) so follow-ups like "why?" or "give an example" make sense.
  const historyFor = () =>
    [...exchanges]
      .reverse()
      .filter((e) => e.replay.kind === 'ask')
      .slice(-3)
      .map((e) => ({ q: (e.replay as { question: string }).question, a: e.answer.parts.map((p) => p.text).join(' ') }));

  const runAsk = (q: string, payload: PassageIn[], used: Chunk[], mode: ExplainMode, titleSuffix = '', spoken = false) =>
    run(
      q + titleSuffix,
      DOC_LABELS,
      used,
      () => askDocument({ ...common, mode, question: q, chunks: payload, history: historyFor() }),
      { kind: 'ask', question: q, chunks: payload },
      mode,
      spoken,
    );

  const runTransform = (action: TransformAction, payload: PassageIn[], used: Chunk[], mode: ExplainMode, titleSuffix = '') => {
    const a = ACTIONS[action];
    return run(
      a.title + titleSuffix,
      a.labels,
      used,
      () => transformText({ ...common, mode, action, chunks: payload }),
      { kind: 'transform', action, chunks: payload },
      mode,
    );
  };

  const ask = () => {
    const q = question.trim();
    if (!doc || !ready) return;
    if (!q) {
      setError('Type a question first.');
      return;
    }
    const used = selected ? [selected] : retrieve(chunks, q, 5);
    void runAsk(q, toPayload(used), used, settings.mode);
  };

  // Asked by voice: the words are sent as they were heard, and the answer is read aloud.
  const askByVoice = (heard: string) => {
    const q = heard.trim();
    if (!doc || !ready || !q) return;
    setQuestion(q);
    const used = selected ? [selected] : retrieve(chunks, q, 5);
    void runAsk(q, toPayload(used), used, settings.mode, '', true);
  };

  const act = (action: TransformAction) => {
    const used = action === 'overview' ? sample(chunks, 8) : selected ? [selected] : [];
    if (!used.length) return;
    void runTransform(action, toPayload(used), used, settings.mode);
  };

  // Repeat an earlier request, using the same passages, in another explanation style.
  const again = (ex: Exchange, mode: ExplainMode) => {
    const used = ex.replay.chunks.map((c) => ({ ...c, start: 0, end: 0 }));
    const suffix = ` (${MODES.find((m) => m.value === mode)?.label} style)`;
    void (ex.replay.kind === 'ask'
      ? runAsk(ex.replay.question, ex.replay.chunks, used, mode, suffix)
      : runTransform(ex.replay.action, ex.replay.chunks, used, mode, suffix));
  };

  const example = (ex: Exchange) => {
    const used = ex.replay.chunks.map((c) => ({ ...c, start: 0, end: 0 }));
    void runTransform('example', ex.replay.chunks, used, ex.mode);
  };

  const scope = !doc
    ? 'No document is open. Open one to ask about it.'
    : !ready
      ? 'This document has no readable text yet, so SENSE cannot answer questions about it.'
      : selected
        ? `Asking about the section you selected: ${selected.label}.`
        : `Asking about the whole of ${doc.name}. SENSE will look up the passages that best match your question.`;

  return (
    <section aria-labelledby="ask-h">
      <h2 id="ask-h" className="mb-3 text-xl font-semibold">Ask SENSE</h2>
      <p className="mb-4 text-muted">{scope}</p>

      {ready && (
        <>
          <StyleControls />

          <label htmlFor="question" className="mb-1 block font-semibold">Your question</label>
          <textarea
            id="question"
            className="field min-h-[7rem]"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={1000}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) ask();
            }}
            aria-describedby="ask-hint"
          />
          <p id="ask-hint" className="mt-1 text-sm text-muted">Press Ctrl+Enter to ask, or use the button.</p>
          <VoiceInput onText={(t) => setQuestion((q) => (q ? `${q} ${t}` : t))} onAsk={askByVoice} />

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary" onClick={ask} aria-disabled={busy}>
              <Send aria-hidden="true" size={18} />
              {busy ? 'Working…' : 'Ask'}
            </button>
          </div>

          <div className="mt-6">
            <h3 className="mb-2 font-semibold">Quick actions</h3>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn" onClick={() => act('overview')} aria-disabled={busy}>
                {ACTIONS.overview.button}
              </button>
              {selected && (['simplify', 'summarize', 'terms', 'example'] as const).map((a) => (
                <button key={a} type="button" className="btn" onClick={() => act(a)} aria-disabled={busy}>
                  {ACTIONS[a].button}
                </button>
              ))}
            </div>
            {!selected && (
              <p className="mt-2 text-sm text-muted">
                To simplify, summarize, or explain terms in one section, choose Use for questions on that section above.
              </p>
            )}
          </div>
        </>
      )}

      <div role="status" className="mt-3">{busy && <p>SENSE is working on your request…</p>}</div>
      <div role="alert" className="mt-3">{error && <p className="rounded-md border border-ctl p-3">{error}</p>}</div>

      {exchanges.length > 0 && (
        <div className="mt-6 space-y-6">
          <h3 className="text-lg font-semibold">Answers this session</h3>
          {exchanges.map((ex) => (
            <AnswerView key={ex.id} ex={ex} focus={ex.id === focusId} busy={busy} onAgain={again} onExample={example} />
          ))}
        </div>
      )}

      <ServerFooter signal={busy} />
    </section>
  );
}
