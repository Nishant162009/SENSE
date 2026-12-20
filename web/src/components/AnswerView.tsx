import { useEffect, useRef } from 'react';
import { Volume2 } from 'lucide-react';
import type { AiAnswer, PassageIn, TransformAction } from '../lib/ai';
import type { ExplainMode } from '../context/SettingsContext';
import { useSpeech } from '../context/SpeechContext';
import { useAudioUi } from '../hooks/useAudioUi';
import { useSettings } from '../context/SettingsContext';

export interface Exchange {
  id: number;
  title: string;
  answer: AiAnswer;
  passageLabels: Record<number, string>;
  labels: { document: string; added: string };
  /** The style this answer was written in. */
  mode: ExplainMode;
  /** What was asked, so the same request can be repeated in another style. */
  /** The question was asked by voice, so the answer is read aloud even if automatic reading is off. */
  spoken?: boolean;
  replay: { kind: 'ask'; question: string; chunks: PassageIn[] } | { kind: 'transform'; action: TransformAction; chunks: PassageIn[] };
}

const MODE_NAME: Record<ExplainMode, string> = { simple: 'Simple', detailed: 'Detailed', steps: 'Step by step' };

const UNLABELED = 'Answer (SENSE could not separate your document from added explanation)';

interface Props {
  ex: Exchange;
  focus: boolean;
  busy?: boolean;
  onAgain?: (ex: Exchange, mode: ExplainMode) => void;
  onExample?: (ex: Exchange) => void;
}

export default function AnswerView({ ex, focus, busy, onAgain, onExample }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { speak, supported } = useSpeech();
  const { showReadAloud } = useAudioUi();
  const { settings } = useSettings();

  const labelOf = (kind: 'document' | 'added' | 'unlabeled') =>
    kind === 'document' ? ex.labels.document : kind === 'added' ? ex.labels.added : UNLABELED;

  const spoken = ex.answer.parts.map((p) => `${labelOf(p.kind)}. ${p.text}`).join(' ');

  // After a new answer arrives, move focus to it so screen-reader users hear it.
  // If the person chose "read new answers aloud", also start reading it. Reopened or cached-on-load content is not focused, so it stays silent.
  useEffect(() => {
    if (!focus) return;
    headingRef.current?.focus();
    if ((settings.autoRead || ex.spoken) && supported && showReadAloud) speak(spoken, 'the answer');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const sourceNames = [...new Set(ex.answer.sources.map((id) => ex.passageLabels[id]).filter(Boolean))];


  return (
    <article aria-labelledby={`ex-${ex.id}`} className="border-t border-line pt-4">
      <h3 id={`ex-${ex.id}`} ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
        {ex.title}
      </h3>
      <div className="mt-3 space-y-4">
        {ex.answer.parts.map((p, i) => (
          <section key={i} aria-label={labelOf(p.kind)} className={p.kind === 'added' ? 'border-l-2 border-ctl pl-4' : ''}>
            <h4 className="font-semibold">{labelOf(p.kind)}</h4>
            <p className="mt-1 max-w-prose whitespace-pre-line leading-relaxed">{p.text}</p>
          </section>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">
        {sourceNames.length > 0 ? `Based on: ${sourceNames.join(', ')}.` : 'SENSE did not name specific passages.'}
        {ex.answer.cached && ' This repeats an earlier answer, so no AI credits were used.'}
        {ex.answer.truncated && ' This answer may be cut off. Try a longer answer length in Settings.'}
      </p>
      {showReadAloud && (
        <button
          type="button"
          className="btn mt-3"
          disabled={!supported}
          onClick={() => speak(spoken, 'the answer')}
          aria-label={`Read this answer aloud: ${ex.title}`}
        >
          <Volume2 aria-hidden="true" size={20} />
          Read answer aloud
        </button>
      )}
      {(onAgain || onExample) && (
        <div role="group" aria-label={`Other ways to explain: ${ex.title}`} className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Written in {MODE_NAME[ex.mode]} style.</span>
          {onAgain &&
            (Object.keys(MODE_NAME) as ExplainMode[])
              .filter((m) => m !== ex.mode)
              .map((m) => (
                <button key={m} type="button" className="btn btn-quiet" aria-disabled={busy} onClick={() => onAgain(ex, m)}>
                  Explain again: {MODE_NAME[m]}
                </button>
              ))}
          {onExample && !(ex.replay.kind === 'transform' && ex.replay.action === 'example') ? (
            <button type="button" className="btn btn-quiet" aria-disabled={busy} onClick={() => onExample(ex)}>
              Give an example
            </button>
          ) : null}
        </div>
      )}
    </article>
  );
}
