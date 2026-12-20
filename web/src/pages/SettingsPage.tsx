import PermissionsPanel from '../components/PermissionsPanel';
import { useId, useRef, useState } from 'react';
import { Download, Upload, Volume2 } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';
import ProfileChoices from '../components/ProfileChoices';
import RadioGroup from '../components/RadioGroup';
import { useSettings, type Contrast, type ExplainMode, type Length, type MotionPref,
  type Theme, type TextSize } from '../context/SettingsContext';
import { useSpeech } from '../context/SpeechContext';
import { useDocuments } from '../hooks/useDocuments';
import { exportPreferences, parsePreferencesFile, PreferencesFileError } from '../lib/preferences';

export default function SettingsPage() {
  usePageTitle('Settings');
  const { settings, update, reset, replace } = useSettings();
  const { speak, supported, voices } = useSpeech();
  const { docs, clearAll } = useDocuments();
  const [confirmClear, setConfirmClear] = useState(false);
  const [note, setNote] = useState('');
  const [prefNote, setPrefNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const autoId = useId();

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportPreferences(settings)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sense-preferences.json';
    a.click();
    URL.revokeObjectURL(url);
    setPrefNote('Your preferences were saved to a file named sense-preferences.json.');
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      replace(parsePreferencesFile(await file.text()));
      setPrefNote('Preferences imported. They apply now.');
    } catch (e) {
      setPrefNote(e instanceof PreferencesFileError ? e.message : 'That file could not be read.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="wrap py-12">
    <div className="max-w-3xl">
      <h1 tabIndex={-1} className="display text-5xl">Settings</h1>
      <p className="mt-3 text-muted">
        Changes apply right away and are saved in this browser. SENSE only uses what you choose here.
      </p>

      <div className="mt-10 space-y-10">
        <div className="panel p-5 sm:p-6"><ProfileChoices /></div>
        <RadioGroup<TextSize>
          legend="Text size"
          value={settings.textSize}
          onChange={(v) => update('textSize', v)}
          options={[
            { value: '100', label: 'Standard' },
            { value: '125', label: 'Large' },
            { value: '150', label: 'Larger' },
            { value: '175', label: 'Largest' },
          ]}
        />
        <RadioGroup<Contrast>
          legend="Contrast"
          value={settings.contrast}
          onChange={(v) => update('contrast', v)}
          options={[
            { value: 'standard', label: 'Standard', hint: 'Dark text on a light background' },
            { value: 'high', label: 'High contrast', hint: 'White and yellow on black' },
          ]}
        />
        <RadioGroup<Theme>
          legend="Theme"
          description="Light or dark colours. High contrast, below, overrides both."
          value={settings.theme}
          onChange={(v) => update('theme', v)}
          options={[
            { value: 'system', label: 'Follow my device' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
        <RadioGroup<MotionPref>
          legend="Motion"
          description="SENSE uses very little animation. This turns off what remains."
          value={settings.motion}
          onChange={(v) => update('motion', v)}
          options={[
            { value: 'system', label: 'Follow my device' },
            { value: 'reduce', label: 'Reduce motion' },
            { value: 'allow', label: 'Allow motion' },
          ]}
        />
        <RadioGroup<ExplainMode>
          legend="Default explanation style"
          description="Used when you ask SENSE a question. You can change it any time in the workspace."
          value={settings.mode}
          onChange={(v) => update('mode', v)}
          options={[
            { value: 'simple', label: 'Simple' },
            { value: 'detailed', label: 'Detailed' },
            { value: 'steps', label: 'Step by step' },
          ]}
        />
        <RadioGroup<Length>
          legend="Answer length"
          value={settings.length}
          onChange={(v) => update('length', v)}
          options={[
            { value: 'short', label: 'Short' },
            { value: 'medium', label: 'Medium' },
            { value: 'long', label: 'Long' },
          ]}
        />

        <fieldset className="min-w-0">
          <legend className="mb-1 text-lg font-semibold">Reading speed</legend>
          <div className="flex flex-wrap items-center gap-4">
            <label htmlFor="speed" className="sr-only">Reading speed</label>
            <input
              id="speed"
              type="range"
              min={0.5}
              max={2}
              step={0.25}
              value={settings.speechRate}
              onChange={(e) => update('speechRate', Number(e.target.value))}
              aria-valuetext={`${settings.speechRate} times normal speed`}
              className="h-8 w-64 min-w-0 max-w-full accent-accent"
            />
            <output htmlFor="speed" className="min-w-[4rem] text-lg font-semibold">{settings.speechRate}×</output>
            <button
              type="button"
              className="btn"
              disabled={!supported}
              onClick={() => speak('This is how SENSE sounds at your chosen speed.', 'speed sample')}
            >
              <Volume2 aria-hidden="true" size={20} />
              Play sample
            </button>
          </div>
        </fieldset>

        {supported && (
          <div>
            <label htmlFor="voice" className="mb-1 block text-lg font-semibold">Reading voice</label>
            <select id="voice" className="field max-w-full sm:w-96" value={settings.voice} onChange={(e) => update('voice', e.target.value)}>
              <option value="">Browser default</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>
              ))}
            </select>
            <p className="mt-1 max-w-prose text-sm text-muted">Available voices depend on your device and browser. Use Play sample above to hear your choice.</p>
          </div>
        )}

        <div>
          <div className="flex items-start gap-3">
            <input
              id={autoId}
              type="checkbox"
              className="mt-1 h-6 w-6 shrink-0 accent-accent"
              checked={settings.autoRead}
              onChange={(e) => update('autoRead', e.target.checked)}
              aria-describedby={`${autoId}-d`}
            />
            <label htmlFor={autoId} className="text-lg font-semibold">Read new answers aloud automatically</label>
          </div>
          <p id={`${autoId}-d`} className="ml-9 mt-1 max-w-prose text-sm text-muted">
            When SENSE finishes an answer or image description it starts reading it. If you also use a screen reader, leave this off so the two voices do not overlap.
          </p>
        </div>

        <section aria-labelledby="remember-h" className="border-t border-line pt-6">
          <h2 id="remember-h" className="text-xl font-semibold">What SENSE remembers about you</h2>
          <p className="mt-2 max-w-prose text-muted">
            Only the choices on this page: text size, contrast, motion, explanation style, answer length, reading speed, reading voice, and whether to read answers aloud. They are stored in this browser and nowhere else. SENSE does not guess anything about you from how you use it. Your explanation style and answer length are sent with each question so the answer matches; nothing else from this page is sent.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="btn" onClick={download}>
              <Download aria-hidden="true" size={20} />
              Save preferences to a file
            </button>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              <Upload aria-hidden="true" size={20} />
              Load preferences from a file
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              tabIndex={-1}
              aria-label="Preferences file"
              onChange={(e) => void importFile(e.target.files?.[0])}
            />
          </div>
          <p className="mt-2 max-w-prose text-sm text-muted">Use this to move your choices to another browser, or into the SENSE Chrome extension (open its settings and choose Load preferences).</p>
          <p role="status" className="mt-3">{prefNote}</p>
        </section>

        <PermissionsPanel />

        <section aria-labelledby="data-h" className="border-t border-line pt-6">
          <h2 id="data-h" className="text-xl font-semibold">Your data</h2>
          <p className="mt-2 max-w-prose text-muted">
            Documents are stored only in this browser. You have {docs.length} saved {docs.length === 1 ? 'document' : 'documents'}.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {confirmClear ? (
              <button
                type="button"
                className="btn"
                autoFocus
                onClick={async () => {
                  await clearAll();
                  setConfirmClear(false);
                  setNote('All saved documents were deleted.');
                }}
                onBlur={() => setConfirmClear(false)}
              >
                Confirm: delete all documents
              </button>
            ) : (
              <button
                type="button"
                className="btn"
                disabled={docs.length === 0}
                onClick={() => {
                  setNote('');
                  setConfirmClear(true);
                }}
              >
                Delete all documents
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => {
                reset();
                setNote('Settings were reset to the defaults.');
              }}
            >
              Reset settings
            </button>
          </div>
          <p role="status" className="mt-3">{note}</p>
        </section>
      </div>
    </div>
    </div>
  );
}
