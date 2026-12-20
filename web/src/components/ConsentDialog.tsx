import { useEffect, useRef, useState, type ReactNode } from 'react';
import { registerConsentHandler, setConsent, type ConsentKind } from '../lib/consent';

const COPY: Record<ConsentKind, { title: string; body: string[]; allow: string; deny: string }> = {
  mic: {
    title: 'Use your microphone?',
    body: [
      'SENSE listens only after you press a speak button, and stops when you stop talking. SENSE does not record or save your voice.',
      'In Chrome and Edge, the browser sends your speech to an online speech service run by the browser maker to turn it into text.',
      'Your browser will then ask for its own microphone permission. You can always type instead.',
    ],
    allow: 'Allow voice input',
    deny: 'Not now, I will type',
  },
  ai: {
    title: 'Send this to the AI?',
    body: [
      'To answer, SENSE sends your question and only the few passages of your document (or the one image) it needs to the SENSE server, which passes them to the Adaption AI service.',
      'The rest of your documents stays in your browser. The server does not save your questions or documents; it keeps a short-lived memory of answers while it runs.',
      'AI answers can be wrong. You can change this choice any time in Settings.',
    ],
    allow: 'Allow and continue',
    deny: 'Cancel, send nothing',
  },
};

export default function ConsentProvider({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const [kind, setKind] = useState<ConsentKind | null>(null);

  useEffect(() => {
    registerConsentHandler(
      (k) =>
        new Promise<boolean>((resolve) => {
          resolver.current?.(false);
          resolver.current = resolve;
          setKind(k);
        }),
    );
    return () => registerConsentHandler(null);
  }, []);

  useEffect(() => {
    if (kind && ref.current && !ref.current.open) ref.current.showModal();
  }, [kind]);

  const finish = (ok: boolean) => {
    if (kind) setConsent(kind, ok ? 'granted' : 'denied');
    const r = resolver.current;
    resolver.current = null;
    ref.current?.close();
    setKind(null); // so the same question can open the dialog again next time
    r?.(ok);
  };

  const c = kind ? COPY[kind] : null;
  return (
    <>
      {children}
      <dialog
        ref={ref}
        aria-labelledby="consent-title"
        aria-describedby="consent-body"
        onClose={() => {
          const r = resolver.current; // closed with Escape
          resolver.current = null;
          setKind(null);
          r?.(false);
        }}
        className="m-auto w-[min(92vw,34rem)] rounded-2xl border border-line bg-surface p-6 text-ink backdrop:bg-black/50"
      >
        {c && (
          <div>
            <h2 id="consent-title" className="text-2xl font-semibold">{c.title}</h2>
            <div id="consent-body" className="mt-3 space-y-3">
              {c.body.map((t) => <p key={t}>{t}</p>)}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" className="btn btn-primary" onClick={() => finish(true)}>{c.allow}</button>
              <button type="button" className="btn" onClick={() => finish(false)}>{c.deny}</button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
