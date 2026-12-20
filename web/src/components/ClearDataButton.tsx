import { useState } from 'react';
import { clearAllLocalData } from '../lib/consent';

/** Two steps, so it cannot be pressed by accident. Reloads the app afterwards so nothing stale stays on screen. */
export default function ClearDataButton() {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  return sure ? (
    <button
      type="button"
      className="btn"
      autoFocus
      aria-disabled={busy}
      onBlur={() => setSure(false)}
      onClick={async () => {
        setBusy(true);
        await clearAllLocalData();
        window.location.assign('/');
      }}
    >
      {busy ? 'Clearing…' : 'Confirm: delete everything SENSE keeps on this device'}
    </button>
  ) : (
    <button type="button" className="btn" onClick={() => setSure(true)}>Delete all my data on this device</button>
  );
}
