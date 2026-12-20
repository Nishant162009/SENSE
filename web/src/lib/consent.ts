import { clearDocs } from './documents';
import { supabase } from './supabase';

export type ConsentKind = 'mic' | 'ai';
export type Choice = 'granted' | 'denied';
interface Rec {
  choice: Choice;
  at: number;
}

const KEY = 'sense:consent';

function read(): Partial<Record<ConsentKind, Rec>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export const getConsent = (k: ConsentKind): Rec | undefined => read()[k];

export function setConsent(k: ConsentKind, choice: Choice) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [k]: { choice, at: Date.now() } }));
  } catch {
    /* Storage blocked: the person is simply asked again next time. */
  }
}

export function forgetConsent(k: ConsentKind) {
  try {
    const all = read();
    delete all[k];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

type Handler = (k: ConsentKind) => Promise<boolean>;
let handler: Handler | null = null;
export const registerConsentHandler = (h: Handler | null) => {
  handler = h;
};

/** True if the person has already allowed this, or allows it now in the dialog. Fails closed without a dialog. */
export async function askConsent(k: ConsentKind): Promise<boolean> {
  if (getConsent(k)?.choice === 'granted') return true;
  return handler ? handler(k) : false;
}

/** Removes everything SENSE keeps in this browser: saved documents, settings, choices and the sign-in. */
export async function clearAllLocalData(): Promise<void> {
  try {
    await clearDocs();
  } catch {
    /* ignore */
  }
  try {
    await supabase?.auth.signOut();
  } catch {
    /* ignore */
  }
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('sense:') || k.startsWith('sb-'))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
