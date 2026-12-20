import { useEffect, useState } from 'react';
import { API_BASE } from '../lib/api';

export type ServerStatus =
  | { state: 'checking' }
  | { state: 'offline' }
  | { state: 'online'; aiConfigured: boolean };

/** Calls only /api/health. It never touches the AI provider, so it costs no credits. */
export function useServerStatus() {
  const [status, setStatus] = useState<ServerStatus>({ state: 'checking' });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    setStatus({ state: 'checking' });
    fetch(`${API_BASE}/api/health`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('bad status'))))
      .then((d: { aiConfigured?: boolean }) => {
        if (!cancelled) setStatus({ state: 'online', aiConfigured: Boolean(d.aiConfigured) });
      })
      .catch(() => {
        if (!cancelled) setStatus({ state: 'offline' });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      cancelled = true;
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [nonce]);

  return { status, recheck: () => setNonce((n) => n + 1) };
}
