import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import ProfileChoices from './ProfileChoices';
import RadioGroup from './RadioGroup';
import { useSettings, type Contrast, type TextSize, type Theme } from '../context/SettingsContext';

const Ctx = createContext<{ open: () => void } | null>(null);

/** Opens the accessibility dialog from anywhere (the header and the footer both use it). */
export function usePreferencesDialog() {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePreferencesDialog must be used inside PreferencesProvider');
  return v;
}

/** A native <dialog>: the browser traps focus, closes on Escape, and returns focus to the button that opened it. */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { settings, update } = useSettings();
  const open = useCallback(() => ref.current?.showModal(), []);
  const api = useMemo(() => ({ open }), [open]);
  const close = () => ref.current?.close();

  return (
    <Ctx.Provider value={api}>
      {children}
      <dialog
        ref={ref}
        aria-labelledby="prefs-h"
        onClick={(e) => {
          if (e.target === ref.current) close(); // a click on the dimmed backdrop
        }}
        className="m-auto max-h-[92vh] w-[min(94vw,46rem)] overflow-y-auto rounded-[2rem] border border-line bg-bg p-0 text-ink shadow-2xl backdrop:bg-[#172b49]/60 backdrop:backdrop-blur-sm"
      >
        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow">Accessibility</p>
              <h2 id="prefs-h" className="display mt-1 text-3xl sm:text-4xl">Make SENSE work your way</h2>
            </div>
            <button type="button" className="btn shrink-0 px-3" onClick={close} aria-label="Close accessibility preferences">
              <X aria-hidden="true" size={20} />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>

          <div className="mt-6"><ProfileChoices legend="Experience profile" /></div>

          <div className="mt-8 space-y-6 border-t border-line pt-6">
            <h3 className="display text-2xl">Quick settings</h3>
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
                { value: 'standard', label: 'Standard' },
                { value: 'high', label: 'High contrast', hint: 'White and yellow on black' },
              ]}
            />
            <RadioGroup<Theme>
              legend="Theme"
              value={settings.theme}
              onChange={(v) => update('theme', v)}
              options={[
                { value: 'system', label: 'Follow my device' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
            <button type="button" className="btn btn-primary" onClick={close}>Done</button>
            <Link to="/settings" className="btn" onClick={close}>All settings</Link>
            <p className="text-sm text-muted">Saved in this browser only.</p>
          </div>
        </div>
      </dialog>
    </Ctx.Provider>
  );
}
