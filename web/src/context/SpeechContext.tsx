import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSettings } from './SettingsContext';

export type SpeechStatus = 'idle' | 'speaking' | 'paused';

interface SpeechApi {
  supported: boolean;
  status: SpeechStatus;
  label: string;
  /** The sentence being read right now, so it can also be shown as text. */
  currentText: string;
  /** Which sentence-sized part is being read (1-based) and how many there are. */
  part: number;
  totalParts: number;
  voices: SpeechSynthesisVoice[];
  speak: (text: string, label: string) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  next: () => void;
  previous: () => void;
}

const Ctx = createContext<SpeechApi | null>(null);

/** Browsers cut off long utterances, so read in sentence-sized pieces. */
function chunk(text: string, max = 220): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [];
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && (cur + s).length > max) {
      out.push(cur.trim());
      cur = '';
    }
    if (s.length > max) {
      let rest = s;
      while (rest.length > max) {
        let i = rest.lastIndexOf(' ', max);
        if (i < 1) i = max;
        out.push(rest.slice(0, i).trim());
        rest = rest.slice(i);
      }
      cur = rest;
    } else {
      cur += s;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export function SpeechProvider({ children }: { children: ReactNode }) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const { settings } = useSettings();
  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [label, setLabel] = useState('');
  const [currentText, setCurrentText] = useState('');
  const [part, setPart] = useState(0);
  const [totalParts, setTotalParts] = useState(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const token = useRef(0);
  const parts = useRef<string[]>([]);
  const index = useRef(0);
  const statusRef = useRef<SpeechStatus>('idle');
  const rateRef = useRef(settings.speechRate);
  const voiceRef = useRef(settings.voice);
  rateRef.current = settings.speechRate;
  voiceRef.current = settings.voice;

  const setStat = useCallback((s: SpeechStatus) => {
    statusRef.current = s;
    setStatus(s);
  }, []);

  // Voices load late in some browsers. Voices that match the page language come first.
  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const load = () => {
      const lang = (navigator.language || 'en').slice(0, 2).toLowerCase();
      const all = [...synth.getVoices()].sort((x, y) => {
        const dx = x.lang.toLowerCase().startsWith(lang) ? 0 : 1;
        const dy = y.lang.toLowerCase().startsWith(lang) ? 0 : 1;
        return dx - dy || x.name.localeCompare(y.name);
      });
      setVoices(all);
    };
    load();
    synth.addEventListener?.('voiceschanged', load);
    return () => synth.removeEventListener?.('voiceschanged', load);
  }, [supported]);

  const stop = useCallback(() => {
    token.current += 1;
    if (supported) window.speechSynthesis.cancel();
    setStat('idle');
    setPart(0);
    setCurrentText('');
  }, [supported, setStat]);

  /** Reads part i, then carries on to the next one. Any earlier playback is cancelled. */
  const playFrom = useCallback(
    (i: number) => {
      const synth = window.speechSynthesis;
      const mine = ++token.current;
      synth.cancel();
      synth.resume(); // clears a leftover paused state
      const list = parts.current;
      if (i >= list.length) {
        setStat('idle');
        setPart(0);
        setCurrentText('');
        return;
      }
      const at = Math.max(0, i);
      index.current = at;
      setPart(at + 1);
      setCurrentText(list[at]);
      setStat('speaking');
      const u = new SpeechSynthesisUtterance(list[at]);
      u.rate = rateRef.current;
      const v = voiceRef.current ? synth.getVoices().find((x) => x.voiceURI === voiceRef.current) : undefined;
      if (v) {
        u.voice = v;
        u.lang = v.lang;
      }
      u.onend = () => {
        if (token.current === mine) playFrom(at + 1);
      };
      u.onerror = (e) => {
        if (token.current !== mine) return;
        if (e.error === 'canceled' || e.error === 'interrupted') return;
        setStat('idle');
        setPart(0);
      };
      synth.speak(u);
    },
    [setStat],
  );

  const speak = useCallback(
    (text: string, lbl: string) => {
      if (!supported) return;
      const list = chunk(text);
      if (!list.length) return;
      parts.current = list;
      setTotalParts(list.length);
      setLabel(lbl);
      playFrom(0);
    },
    [supported, playFrom],
  );

  const pause = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.pause();
    setStat('paused');
  }, [supported, setStat]);

  const resume = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.resume();
    setStat('speaking');
  }, [supported, setStat]);

  const next = useCallback(() => {
    if (supported && statusRef.current !== 'idle') playFrom(index.current + 1);
  }, [supported, playFrom]);

  const previous = useCallback(() => {
    if (supported && statusRef.current !== 'idle') playFrom(Math.max(0, index.current - 1));
  }, [supported, playFrom]);

  // A new speed or voice applies straight away, not after the current sentence.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (supported && statusRef.current === 'speaking') playFrom(index.current);
  }, [settings.speechRate, settings.voice, supported, playFrom]);

  useEffect(() => () => { if (supported) window.speechSynthesis.cancel(); }, [supported]);

  const api = useMemo(
    () => ({ supported, status, label, currentText, part, totalParts, voices, speak, pause, resume, stop, next, previous }),
    [supported, status, label, currentText, part, totalParts, voices, speak, pause, resume, stop, next, previous],
  );
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useSpeech(): SpeechApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSpeech must be used inside SpeechProvider');
  return v;
}
