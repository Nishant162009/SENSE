import { Pause, Play, SkipBack, SkipForward, Square } from 'lucide-react';
import { useSpeech } from '../context/SpeechContext';
import { useSettings } from '../context/SettingsContext';
import { useAudioUi } from '../hooks/useAudioUi';

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export default function AudioBar() {
  const { supported, status, label, currentText, part, totalParts, pause, resume, stop, next, previous } = useSpeech();
  const { settings, update } = useSettings();
  const { showAudioBar } = useAudioUi();

  if (!showAudioBar) return null;

  if (!supported) {
    return (
      <section aria-labelledby="audio-h" className="border-t border-line bg-surface p-4">
        <h2 id="audio-h" className="text-lg font-semibold">Audio</h2>
        <p>This browser does not support reading aloud. Try a current version of Chrome, Edge, or Safari.</p>
      </section>
    );
  }

  const idle = status === 'idle';
  // Not a live region on purpose: announcing it would talk over the speech being played.
  const statusText = idle ? 'Not reading. Choose Read aloud on a section.' : `${status === 'paused' ? 'Paused' : 'Reading'}: ${label}, part ${part} of ${totalParts}`;

  return (
    <section aria-labelledby="audio-h" className="border-t border-line bg-surface p-4">
      <h2 id="audio-h" className="sr-only">Audio controls</h2>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
        {status === 'paused' ? (
          <button type="button" className="btn btn-primary" onClick={resume}>
            <Play aria-hidden="true" size={20} />
            Resume
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={pause} disabled={idle}>
            <Pause aria-hidden="true" size={20} />
            Pause
          </button>
        )}
        <button type="button" className="btn" onClick={previous} disabled={idle || part <= 1}>
          <SkipBack aria-hidden="true" size={20} />
          Previous
        </button>
        <button type="button" className="btn" onClick={next} disabled={idle}>
          <SkipForward aria-hidden="true" size={20} />
          Next
        </button>
        <button type="button" className="btn" onClick={stop} disabled={idle}>
          <Square aria-hidden="true" size={20} />
          Stop
        </button>
        <div className="flex items-center gap-2">
          <label htmlFor="rate" className="font-semibold">Speed</label>
          <select
            id="rate"
            className="field w-auto"
            value={settings.speechRate}
            onChange={(e) => update('speechRate', Number(e.target.value))}
          >
            {RATES.map((r) => (
              <option key={r} value={r}>{r}×</option>
            ))}
          </select>
        </div>
        <p className="min-w-0 flex-1 break-words text-muted">{statusText}</p>
      </div>
      {!idle && currentText && (
        // A written caption of the sentence being spoken. Hidden from screen readers, which are already hearing it.
        <p aria-hidden="true" className="mx-auto mt-3 max-w-6xl break-words text-xl">{currentText}</p>
      )}
    </section>
  );
}
