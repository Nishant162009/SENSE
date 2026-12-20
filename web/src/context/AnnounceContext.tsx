import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

type Announce = (message: string) => void;
const Ctx = createContext<Announce>(() => {});

/**
 * One polite live region that stays on the page for the whole visit. Screen readers only speak changes
 * to a live region that was already there, so progress messages (a file was added, a file is ready) go
 * through here instead of through a region that appears at the same moment as its text. It also
 * survives moving from the homepage to the workspace.
 */
export function AnnounceProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState('');
  const queue = useRef<string[]>([]);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);

  // Messages are spoken one after another, so a quick "added" followed by "ready" does not cut the first one off.
  const next = useCallback(() => {
    const m = queue.current.shift();
    if (m === undefined) {
      busy.current = false;
      setText('');
      return;
    }
    busy.current = true;
    setText('');
    timers.current.push(
      window.setTimeout(() => setText(m), 50),
      window.setTimeout(next, 50 + Math.min(9000, 900 + m.length * 65)),
    );
  }, []);

  const announce = useCallback<Announce>(
    (message) => {
      queue.current.push(message);
      if (!busy.current) next();
    },
    [next],
  );

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const value = useMemo(() => announce, [announce]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-testid="announcer">{text}</div>
    </Ctx.Provider>
  );
}

export const useAnnounce = () => useContext(Ctx);
