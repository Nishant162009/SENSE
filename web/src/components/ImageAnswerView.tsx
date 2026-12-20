import { useEffect, useRef } from 'react';
import { Volume2 } from 'lucide-react';
import type { ImageAnswer, ImagePartKind } from '../lib/ai';
import { useSpeech } from '../context/SpeechContext';
import { useAudioUi } from '../hooks/useAudioUi';
import { useSettings } from '../context/SettingsContext';

export interface ImageExchange {
  id: number;
  title: string;
  answer: ImageAnswer;
}

// Each heading says whether the text is what the picture shows or what SENSE is inferring.
const LABEL: Record<ImagePartKind, string> = {
  seen: 'What is visible in the image',
  labels: 'Text and labels read from the image',
  meaning: 'What it likely means (SENSE’s interpretation, not stated in the image)',
  unsure: 'What SENSE is unsure about',
  answer: 'Answer',
  unlabeled: 'Answer (SENSE could not separate what is visible from its own interpretation)',
};

export default function ImageAnswerView({ ex, focus }: { ex: ImageExchange; focus: boolean }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { speak, supported } = useSpeech();
  const { showReadAloud } = useAudioUi();
  const { settings } = useSettings();

  const spoken = ex.answer.parts.map((p) => `${LABEL[p.kind]}. ${p.text}`).join(' ');

  // After a new answer arrives, move focus to it so screen-reader users hear it.
  // If the person chose "read new answers aloud", also start reading it. Reopened or cached-on-load content is not focused, so it stays silent.
  useEffect(() => {
    if (!focus) return;
    headingRef.current?.focus();
    if (settings.autoRead && supported && showReadAloud) speak(spoken, 'the image description');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);


  return (
    <article aria-labelledby={`img-ex-${ex.id}`} className="border-t border-line pt-4">
      <h3 id={`img-ex-${ex.id}`} ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
        {ex.title}
      </h3>
      <div className="mt-3 space-y-4">
        {ex.answer.parts.map((p, i) => (
          <section
            key={i}
            aria-label={LABEL[p.kind]}
            className={p.kind === 'meaning' || p.kind === 'unsure' ? 'border-l-2 border-ctl pl-4' : ''}
          >
            <h4 className="font-semibold">{LABEL[p.kind]}</h4>
            <p className="mt-1 max-w-prose whitespace-pre-line leading-relaxed">{p.text}</p>
          </section>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">
        AI descriptions can be wrong. Check anything important.
        {ex.answer.cached && ' This repeats an earlier answer, so no AI credits were used.'}
        {ex.answer.truncated && ' This answer may be cut off. Try a longer answer length in Settings.'}
      </p>
      {showReadAloud && (
        <button
          type="button"
          className="btn mt-3"
          disabled={!supported}
          onClick={() => speak(spoken, 'the image description')}
          aria-label={`Read aloud: ${ex.title}`}
        >
          <Volume2 aria-hidden="true" size={20} />
          Read aloud
        </button>
      )}
    </article>
  );
}
