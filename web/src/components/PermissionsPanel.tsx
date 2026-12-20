import { useState } from 'react';
import { forgetConsent, getConsent, type ConsentKind } from '../lib/consent';
import ClearDataButton from './ClearDataButton';

const ROWS: { kind: ConsentKind; name: string; what: string }[] = [
  { kind: 'mic', name: 'Microphone (voice questions)', what: 'Speak your question instead of typing.' },
  { kind: 'ai', name: 'Sending questions to the AI', what: 'Needed for answers and image descriptions.' },
];

export default function PermissionsPanel() {
  const [, tick] = useState(0);
  return (
    <section aria-labelledby="perm-h" className="border-t border-line pt-6">
      <h2 id="perm-h" className="text-xl font-semibold">Privacy and permissions</h2>
      <p className="mt-2 max-w-prose text-muted">SENSE asks before it uses your microphone or sends anything to the AI. Here you can see your choices and take them back.</p>
      <ul className="mt-4 space-y-4">
        {ROWS.map(({ kind, name, what }) => {
          const c = getConsent(kind);
          const status = !c ? 'Not asked yet. SENSE will ask the first time.' : c.choice === 'granted' ? `Allowed on ${new Date(c.at).toLocaleDateString()}.` : 'You said no. SENSE will ask again if you use it.';
          return (
            <li key={kind} className="flex flex-wrap items-center justify-between gap-3">
              <span>
                <span className="block font-medium">{name}</span>
                <span className="block text-sm text-muted">{what} {status}</span>
              </span>
              <button type="button" className="btn" disabled={!c} onClick={() => { forgetConsent(kind); tick((n) => n + 1); }} aria-label={`Ask me again before using: ${name}`}>
                Ask me again
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-5"><ClearDataButton /></div>
    </section>
  );
}
