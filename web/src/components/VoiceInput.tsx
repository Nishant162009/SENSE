import { askConsent } from '../lib/consent';
import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useSpeech } from '../context/SpeechContext';

// The browser's speech recognition is not in TypeScript's built-in types.
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type Ctor = new () => Recognition;

function getCtor(): Ctor | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'The microphone is blocked. Allow microphone access for this site in the browser, or type your question instead.',
  'service-not-allowed': 'The microphone is blocked. Allow microphone access for this site in the browser, or type your question instead.',
  'no-speech': 'No speech was heard. Try again, or type your question.',
  'audio-capture': 'No microphone was found. Type your question instead.',
  network: 'Voice input needs an internet connection. Type your question instead.',
};

type Perm = 'granted' | 'denied' | 'prompt' | 'unknown';

const PERM_TEXT: Record<Perm, string> = {
  granted: 'Microphone permission: allowed for this site. It only listens after you press a button, and stops when you stop speaking.',
  denied: 'Microphone permission: blocked for this site. To use your voice, allow the microphone in your browser’s site settings. Typing always works.',
  prompt: 'Microphone permission: not asked yet. Your browser will ask when you first press a speak button.',
  unknown: '',
};

/** Reads the permission without switching the microphone on. */
function useMicPermission(): Perm {
  const [perm, setPerm] = useState<Perm>('unknown');
  useEffect(() => {
    let status: PermissionStatus | undefined;
    let dead = false;
    const read = () => status && !dead && setPerm(status.state as Perm);
    navigator.permissions
      ?.query({ name: 'microphone' as PermissionName })
      .then((s) => {
        status = s;
        read();
        s.addEventListener('change', read);
      })
      .catch(() => {});
    return () => {
      dead = true;
      status?.removeEventListener('change', read);
    };
  }, []);
  return perm;
}

interface Props {
  /** Puts the spoken words into the question box. */
  onText: (text: string) => void;
  /** When given, a second button asks the question straight away so the answer can be heard. */
  onAsk?: (text: string) => void;
}

/** Optional speech input. Hidden when the browser cannot do it. Typing always works. The microphone only starts when a button is pressed. */
export default function VoiceInput({ onText, onAsk }: Props) {
  const Recog = getCtor();
  const { stop: stopSpeaking } = useSpeech();
  const perm = useMicPermission();
  const [listening, setListening] = useState<'' | 'fill' | 'ask'>('');
  const [message, setMessage] = useState('');
  const rec = useRef<Recognition | null>(null);

  useEffect(() => () => rec.current?.abort(), []);

  if (!Recog) return null;

  const start = (mode: 'fill' | 'ask') => {
    if (listening) {
      rec.current?.stop();
      return;
    }
    void askConsent('mic').then((ok) => {
      if (ok) begin(mode);
      else setMessage('Voice input is off, because you chose not to use the microphone. Type your question instead.');
    });
  };

  const begin = (mode: 'fill' | 'ask') => {
    stopSpeaking(); // so the microphone does not pick up SENSE reading aloud
    const r = new Recog();
    r.lang = navigator.language || 'en-US';
    r.continuous = false;
    r.interimResults = false;
    r.onresult = (e) => {
      const text = Array.from(e.results).map((x) => x[0]?.transcript ?? '').join(' ').trim();
      if (!text) return;
      if (mode === 'ask' && onAsk) {
        setMessage(`You said: ${text}. Asking SENSE now.`);
        onAsk(text);
      } else {
        onText(text);
        setMessage(`Added to your question: ${text}`);
      }
    };
    r.onerror = (e) => setMessage(ERRORS[e.error] ?? 'Voice input stopped. Type your question instead.');
    r.onend = () => setListening('');
    rec.current = r;
    setMessage('Listening. Speak now.');
    setListening(mode);
    try {
      r.start();
    } catch {
      setListening('');
      setMessage('Voice input could not start. Type your question instead.');
    }
  };

  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-quiet" onClick={() => start('fill')} aria-pressed={listening === 'fill'} disabled={listening === 'ask'}>
          {listening === 'fill' ? <MicOff aria-hidden="true" size={18} /> : <Mic aria-hidden="true" size={18} />}
          {listening === 'fill' ? 'Stop listening' : 'Speak your question'}
        </button>
        {onAsk && (
          <button type="button" className="btn btn-quiet" onClick={() => start('ask')} aria-pressed={listening === 'ask'} disabled={listening === 'fill'}>
            {listening === 'ask' ? <MicOff aria-hidden="true" size={18} /> : <Mic aria-hidden="true" size={18} />}
            {listening === 'ask' ? 'Stop listening' : 'Ask by voice and hear the answer'}
          </button>
        )}
      </div>
      <p role="status" className="mt-1 text-sm text-muted">{message}</p>
      <p className="text-sm text-muted">
        Optional. In Chrome and Edge, voice input sends your speech to an online speech service.
        {PERM_TEXT[perm] && ` ${PERM_TEXT[perm]}`}
      </p>
    </div>
  );
}
