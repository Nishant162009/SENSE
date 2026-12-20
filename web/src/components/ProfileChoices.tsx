import { askConsent } from '../lib/consent';
import { useId } from 'react';
import { PROFILES } from '../lib/profiles';
import { useSettings } from '../context/SettingsContext';

/** The four experience profiles as a radio group. Choosing one applies its preset; every setting stays editable. */
export default function ProfileChoices({ legend = 'Choose how SENSE works for you' }: { legend?: string }) {
  const { settings, applyProfile } = useSettings();
  const name = useId();
  return (
    <fieldset>
      <legend className="display text-2xl">{legend}</legend>
      <p className="mt-1 max-w-prose text-muted">This is a starting point. It changes a few settings at once, and you can change any of them afterwards. SENSE never guesses which profile you need.</p>
      <div className="mt-4 grid gap-3">
        {PROFILES.map((p) => {
          const on = settings.profile === p.id;
          return (
            <label
              key={p.id}
              className={`block cursor-pointer rounded-3xl border p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)] ${
                on ? 'border-ink bg-tint' : 'border-line bg-surface hover:bg-tint'
              }`}
            >
              <span className="flex items-start gap-3">
                <input
                  type="radio"
                  name={name}
                  value={p.id}
                  checked={on}
                  onChange={() => {
                    applyProfile(p.id);
                    // Voice questions suit this profile, so ask for the microphone now. They can still say no.
                    if (p.id === 'visual') void askConsent('mic');
                  }}
                  className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]"
                />
                <span className="min-w-0">
                  <span className="block text-lg font-medium">{p.label}</span>
                  <span className="block text-muted">{p.summary}</span>
                  {on && (
                    <span className="mt-2 block text-sm">
                      <span className="font-medium">What this changes:</span>
                      <ul className="mt-1 list-disc space-y-0.5 pl-5">
                        {p.changes.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    </span>
                  )}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
