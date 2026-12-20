import { useEffect, useRef, useState } from 'react';
import { ImageIcon, Send } from 'lucide-react';
import StyleControls from './StyleControls';
import ImageAnswerView, { type ImageExchange } from './ImageAnswerView';
import ServerFooter from './ServerFooter';
import VoiceInput from './VoiceInput';
import { useSettings } from '../context/SettingsContext';
import { AiRequestError, describeImage, type ImageAnswer } from '../lib/ai';
import { getBlob, type DocRecord } from '../lib/documents';
import { ImageError, prepareImage } from '../lib/image';

interface Props {
  doc: DocRecord;
  onSaveDescription: (id: string, description: ImageAnswer) => Promise<void>;
  /** A question typed on the homepage. */
  initialQuestion?: string;
}

/** The text of an answer, used as context for the next follow-up question. */
const gist = (a: ImageAnswer) =>
  a.parts
    .filter((p) => p.kind !== 'labels' && p.kind !== 'unsure')
    .map((p) => p.text)
    .join(' ');

export default function ImagePanel({ doc, onSaveDescription, initialQuestion }: Props) {
  const { settings } = useSettings();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [question, setQuestion] = useState(initialQuestion ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [followUps, setFollowUps] = useState<ImageExchange[]>([]);
  const [focusId, setFocusId] = useState<number | null>(null);
  const [descVersion, setDescVersion] = useState(0);
  const idRef = useRef(0);
  const prepared = useRef<{ id: string; dataUrl: string } | null>(null);

  // A different image means a fresh conversation.
  const firstDoc = useRef(true);
  useEffect(() => {
    if (firstDoc.current) {
      firstDoc.current = false;
      return;
    }
    setFollowUps([]);
    setQuestion('');
    setError('');
    setFocusId(null);
    prepared.current = null;
  }, [doc.id]);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    setImageUrl(null);
    void getBlob(doc.id).then((b) => {
      if (b && !cancelled) {
        url = URL.createObjectURL(b);
        setImageUrl(url);
      }
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc.id]);

  const getImage = async (): Promise<string> => {
    if (prepared.current?.id === doc.id) return prepared.current.dataUrl;
    const blob = await getBlob(doc.id);
    if (!blob) throw new ImageError('The saved image could not be found. Add it again.');
    const { dataUrl } = await prepareImage(blob);
    prepared.current = { id: doc.id, dataUrl };
    return dataUrl;
  };

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(e instanceof AiRequestError || e instanceof ImageError ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const describe = () =>
    run(async () => {
      const image = await getImage();
      const answer = await describeImage({ docName: doc.name, image, task: 'describe', mode: settings.mode, length: settings.length });
      // Saved with the image, so reopening it later costs no credits.
      await onSaveDescription(doc.id, answer);
      setDescVersion((v) => v + 1);
      setFocusId(0);
    });

  const ask = () => {
    const q = question.trim();
    if (!q) {
      setError('Type a question first.');
      return;
    }
    void run(async () => {
      const image = await getImage();
      // Context for the model: the description, then earlier follow-ups, oldest first (the server keeps the last three).
      const history = [
        ...(doc.description ? [{ q: 'Describe this image.', a: gist(doc.description) }] : []),
        ...[...followUps].reverse().map((f) => ({ q: f.title, a: gist(f.answer) })),
      ];
      const answer = await describeImage({ docName: doc.name, image, task: 'ask', question: q, history, mode: settings.mode, length: settings.length });
      const id = ++idRef.current;
      setFollowUps((prev) => [{ id, title: q, answer }, ...prev].slice(0, 20));
      setFocusId(id);
      setQuestion('');
    });
  };

  return (
    <section aria-labelledby="image-h">
      <h2 id="image-h" className="mb-3 text-xl font-semibold">Explore image</h2>
      <p className="mb-1 break-words text-lg font-semibold">{doc.name}</p>
      <p className="mb-4 text-sm text-muted">Image</p>

      {imageUrl && (
        <img
          src={imageUrl}
          alt={`Uploaded image named ${doc.name}. Use Describe and explain to hear what it shows.`}
          className="mb-4 max-h-80 max-w-full rounded-md border border-line"
        />
      )}

      <StyleControls />

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" onClick={() => void describe()} aria-disabled={busy}>
          <ImageIcon aria-hidden="true" size={18} />
          {busy ? 'Working…' : doc.description ? 'Describe again' : 'Describe and explain this image'}
        </button>
      </div>
      <p className="mt-2 max-w-prose text-sm text-muted">
        This sends a shrunken copy of the image to the AI service and uses a small amount of AI credit. The description is saved in this
        browser, so opening this image again is free. Asking a question sends the image again.
      </p>

      <div role="status" className="mt-3">{busy && <p>SENSE is looking at the image…</p>}</div>
      <div role="alert" className="mt-3">{error && <p className="rounded-md border border-ctl p-3">{error}</p>}</div>

      {doc.description && (
        <div className="mt-6">
          <ImageAnswerView
            key={descVersion}
            ex={{ id: 0, title: `Description of ${doc.name}`, answer: doc.description }}
            focus={focusId === 0}
          />
        </div>
      )}

      <div className="mt-8">
        <label htmlFor="image-question" className="mb-1 block font-semibold">Ask about this image</label>
        <textarea
          id="image-question"
          className="field min-h-[6rem]"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={1000}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) ask();
          }}
          aria-describedby="image-ask-hint"
        />
        <p id="image-ask-hint" className="mt-1 text-sm text-muted">
          For example: What does the arrow on the left mean? Press Ctrl+Enter to ask, or use the button.
        </p>
        <VoiceInput onText={(t) => setQuestion((q) => (q ? `${q} ${t}` : t))} />
        <div className="mt-3">
          <button type="button" className="btn" onClick={ask} aria-disabled={busy}>
            <Send aria-hidden="true" size={18} />
            Ask about the image
          </button>
        </div>
      </div>

      {followUps.length > 0 && (
        <div className="mt-6 space-y-6">
          <h3 className="text-lg font-semibold">Questions about this image</h3>
          {followUps.map((ex) => (
            <ImageAnswerView key={ex.id} ex={ex} focus={ex.id === focusId} />
          ))}
        </div>
      )}

      <ServerFooter signal={busy} />
    </section>
  );
}
