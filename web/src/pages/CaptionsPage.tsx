import { useEffect, useMemo, useRef, useState } from 'react';
import { Captions, Copy, Download, FilePlus2, Maximize2, Mic, Square, Trash2 } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';
import { useDocuments } from '../hooks/useDocuments';
import { askConsent } from '../lib/consent';
import { CAPTION_LANGS, clock, toSrt, toText, type Segment } from '../lib/captions';
import { useAnnounce } from '../context/AnnounceContext';
import RadioGroup from '../components/RadioGroup';

// The browser's speech recognition is not in TypeScript's built-in types.
interface Result {
  isFinal: boolean;
  0: { transcript: string };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type Ctor = new () => Recognition;

function getCtor(): Ctor | undefined {
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const FATAL: Record<string, string> = {
  'not-allowed': 'The microphone is blocked. Allow microphone access for this site in the browser settings, then press Start captions again.',
  'service-not-allowed': 'The microphone is blocked. Allow microphone access for this site in the browser settings, then press Start captions again.',
  'audio-capture': 'No microphone was found. Connect one and press Start captions again.',
  network: 'Live captions need an internet connection, because the browser sends the sound to its speech service.',
  'language-not-supported': 'This browser cannot caption that language. Choose another language.',
};

type Size = 'm' | 'l' | 'xl';
const SIZE_CLASS: Record<Size, string> = { m: 'text-2xl', l: 'text-4xl', xl: 'text-6xl' };

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}`;
}

function save(name: string, body: string, mime: string) {
  const url = URL.createObjectURL(new Blob([body], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function CaptionsPage() {
  usePageTitle('Live captions');
  const announce = useAnnounce();
  const { add } = useDocuments();
  const Recog = typeof window === 'undefined' ? undefined : getCtor();

  const [lang, setLang] = useState(() => {
    const n = typeof navigator === 'undefined' ? '' : navigator.language;
    return CAPTION_LANGS.find((l) => l.code === n)?.code ?? 'en-IN';
  });
  const [size, setSize] = useState<Size>(() => {
    try {
      const s = localStorage.getItem('sense:captionSize');
      return s === 'm' || s === 'l' || s === 'xl' ? s : 'l';
    } catch {
      return 'l';
    }
  });
  const [running, setRunning] = useState(false);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [interim, setInterim] = useState('');
  const [message, setMessage] = useState('');

  const rec = useRef<Recognition | null>(null);
  const want = useRef(false); // true while the person wants captions on; the browser stops on silence, so restart
  const t0 = useRef(0);
  const segStart = useRef<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const langRef = useRef(lang);
  langRef.current = lang;

  useEffect(() => {
    try {
      localStorage.setItem('sense:captionSize', size);
    } catch {
      /* the size just is not remembered */
    }
  }, [size]);

  useEffect(
    () => () => {
      want.current = false;
      rec.current?.abort();
    },
    [],
  );

  // Keep the newest caption in view.
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [segments, interim]);

  const begin = () => {
    if (!Recog) return;
    const r = new Recog();
    r.lang = langRef.current;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const text = (res[0]?.transcript ?? '').trim();
        if (!text) continue;
        const now = Date.now() - t0.current;
        if (segStart.current === null) segStart.current = now;
        if (res.isFinal) {
          const seg: Segment = { start: segStart.current, end: now, text };
          segStart.current = null;
          setSegments((s) => [...s, seg]);
        } else {
          live += `${text} `;
        }
      }
      setInterim(live.trim());
    };
    r.onerror = (e) => {
      const fatal = FATAL[e.error];
      if (fatal) {
        want.current = false;
        setRunning(false);
        setMessage(fatal);
        announce(fatal);
      }
      // 'no-speech' and 'aborted' are normal pauses: the restart in onend carries on.
    };
    r.onend = () => {
      setInterim('');
      if (want.current) {
        window.setTimeout(() => {
          if (want.current) begin();
        }, 250);
      } else {
        setRunning(false);
      }
    };
    rec.current = r;
    try {
      r.start();
    } catch {
      want.current = false;
      setRunning(false);
      setMessage('Captions could not start. Press Start captions again.');
    }
  };

  const start = async () => {
    if (running) return;
    const ok = await askConsent('mic');
    if (!ok) {
      setMessage('Captions are off, because you chose not to use the microphone. SENSE never listens unless you press Start captions.');
      return;
    }
    want.current = true;
    t0.current = segments.length ? Date.now() - (segments[segments.length - 1].end + 2000) : Date.now();
    segStart.current = null;
    setRunning(true);
    setMessage('Captions are on. Speak, or place the device near the speaker.');
    announce('Captions are on.');
    begin();
  };

  const stop = () => {
    want.current = false;
    rec.current?.stop();
    setRunning(false);
    setInterim('');
    setMessage('Captions are off.');
    announce('Captions are off.');
  };

  const clear = () => {
    setSegments([]);
    setInterim('');
    setMessage('The transcript was cleared.');
  };

  const plain = useMemo(() => toText(segments, false), [segments]);
  const hasText = segments.length > 0;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toText(segments));
      setMessage('The transcript was copied.');
    } catch {
      setMessage('Copying is blocked in this browser. Use Download instead.');
    }
  };

  const toWorkspace = async () => {
    const file = new File([toText(segments)], `Captions ${stamp()}.txt`, { type: 'text/plain' });
    const { added, rejected } = await add([file]);
    const m = added.length
      ? 'Saved to your documents. Open Documents to ask questions about it, simplify it or have it read aloud.'
      : rejected[0]?.reason ?? 'It could not be saved.';
    setMessage(m);
    announce(m);
  };

  const fullscreen = () => {
    void box.current?.requestFullscreen?.().catch(() => setMessage('Full screen is not available in this browser.'));
  };

  if (!Recog) {
    return (
      <div className="wrap py-12">
        <h1 tabIndex={-1} className="display mb-6 text-5xl">Live captions</h1>
        <p className="max-w-prose text-lg">
          This browser cannot turn speech into text. Live captions work in current versions of Chrome and Edge on a computer or an
          Android phone. You can still use everything else in SENSE.
        </p>
      </div>
    );
  }

  return (
    <div className="wrap py-12">
      <h1 tabIndex={-1} className="display mb-3 text-5xl">Live captions</h1>
      <p className="mb-8 max-w-prose text-lg text-muted">
        For people who are deaf or hard of hearing. SENSE listens through the microphone, only while you press Start, and shows
        what it hears as large text. It works for a teacher, a video playing on speakers, or a conversation.
      </p>

      <div className="mb-6 flex flex-wrap items-end gap-4">
        {running ? (
          <button type="button" className="btn btn-primary" onClick={stop}>
            <Square aria-hidden="true" size={20} />
            Stop captions
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => void start()}>
            <Mic aria-hidden="true" size={20} />
            Start captions
          </button>
        )}
        <div>
          <label htmlFor="cap-lang" className="mb-1 block font-semibold">Spoken language</label>
          <select id="cap-lang" className="field w-auto" value={lang} disabled={running} onChange={(e) => setLang(e.target.value)}>
            {CAPTION_LANGS.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        </div>
        <button type="button" className="btn" onClick={fullscreen}>
          <Maximize2 aria-hidden="true" size={20} />
          Full screen
        </button>
      </div>

      <div className="mb-6">
        <RadioGroup<Size>
          legend="Caption size"
          value={size}
          onChange={setSize}
          options={[
            { value: 'm', label: 'Medium' },
            { value: 'l', label: 'Large' },
            { value: 'xl', label: 'Extra large' },
          ]}
        />
      </div>

      <p role="status" className="mb-3 min-h-[1.75rem] text-muted">{message}</p>

      {/* Not a live region on purpose: captions arrive many times a second and would flood a screen reader. */}
      <div
        ref={box}
        role="log"
        aria-live="off"
        aria-label="Live captions"
        tabIndex={0}
        className={`card min-h-[16rem] max-h-[28rem] overflow-y-auto bg-surface p-6 leading-snug ${SIZE_CLASS[size]}`}
      >
        {!hasText && !interim && (
          <p className="text-muted">
            {running ? 'Listening. Captions appear here as people speak.' : 'Press Start captions. What is said will appear here.'}
          </p>
        )}
        {segments.slice(-4).map((s, i) => (
          <p key={`${s.start}-${i}`} className="mb-3">{s.text}</p>
        ))}
        {interim && <p className="text-muted">{interim}</p>}
      </div>

      <section aria-labelledby="tr-h" className="mt-10">
        <h2 id="tr-h" className="mb-3 text-2xl font-semibold">Transcript</h2>
        {hasText ? (
          <ol className="card mb-5 max-h-72 space-y-2 overflow-y-auto p-5">
            {segments.map((s, i) => (
              <li key={`${s.start}-${i}`} className="flex gap-3">
                <span className="w-14 shrink-0 text-muted" aria-label={`at ${clock(s.start)}`}>{clock(s.start)}</span>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mb-5 text-muted">Nothing yet.</p>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn" disabled={!hasText} onClick={() => void copy()}>
            <Copy aria-hidden="true" size={20} />
            Copy
          </button>
          <button type="button" className="btn" disabled={!hasText} onClick={() => save(`captions ${stamp()}.txt`, toText(segments), 'text/plain')}>
            <Download aria-hidden="true" size={20} />
            Download text
          </button>
          <button type="button" className="btn" disabled={!hasText} onClick={() => save(`captions ${stamp()}.srt`, toSrt(segments), 'application/x-subrip')}>
            <Captions aria-hidden="true" size={20} />
            Download captions (.srt)
          </button>
          <button type="button" className="btn" disabled={!hasText} onClick={() => void toWorkspace()}>
            <FilePlus2 aria-hidden="true" size={20} />
            Save to my documents
          </button>
          <button type="button" className="btn btn-quiet" disabled={!hasText && !interim} onClick={clear}>
            <Trash2 aria-hidden="true" size={20} />
            Clear
          </button>
        </div>
        {plain && <p className="sr-only">{segments.length} captions recorded.</p>}
      </section>

      <section aria-labelledby="cap-priv" className="mt-10 max-w-prose">
        <h2 id="cap-priv" className="mb-2 text-xl font-semibold">Good to know</h2>
        <ul className="list-disc space-y-1 pl-6 text-muted">
          <li>Chrome and Edge send the sound to their own online speech service. SENSE never receives the audio and stores nothing on its server.</li>
          <li>The transcript stays in this page until you clear it or leave. It is only saved if you press Save to my documents.</li>
          <li>It captions what the microphone hears. Sit close, and expect mistakes with noise, accents or technical words.</li>
          <li>Save to my documents lets you then simplify the transcript, ask questions about it or get a summary.</li>
        </ul>
      </section>
    </div>
  );
}
