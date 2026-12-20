import { useRef, useState } from 'react';
import { FileUp, Image as ImageIcon } from 'lucide-react';
import { ACCEPT, SUPPORTED_HELP } from '../lib/documents';
import type { AddResult } from '../hooks/useDocuments';
import { useAnnounce } from '../context/AnnounceContext';

interface Props {
  onFiles: (files: File[]) => Promise<AddResult>;
  onAdded: (firstId: string) => void;
  /** "panel" is the compact box in the workspace. "hero" is the large drop area on the homepage. */
  variant?: 'panel' | 'hero';
}

const DOC_ACCEPT = '.pdf,.docx,.txt';
const IMG_ACCEPT = '.png,.jpg,.jpeg';
const FORMATS = ['PDF', 'DOCX', 'TXT', 'PNG', 'JPG'];

export default function UploadZone({ onFiles, onAdded, variant = 'panel' }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [problems, setProblems] = useState<AddResult['rejected']>([]);
  const hero = variant === 'hero';
  const announce = useAnnounce();

  const handle = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setBusy(true);
    setMessage('');
    setProblems([]);
    const res = await onFiles(Array.from(list));
    setBusy(false);
    setProblems(res.rejected);
    if (res.added.length) {
      const names = res.added.map((d) => d.name).join(', ');
      const text = `Added ${res.added.length === 1 ? '1 file' : `${res.added.length} files`}: ${names}.`;
      setMessage(text);
      announce(text);
      onAdded(res.added[0].id);
    }
    if (res.rejected.length) {
      announce(`${res.rejected.length === 1 ? '1 file was' : `${res.rejected.length} files were`} not added. ${res.rejected.map((p) => `${p.name}: ${p.reason}`).join(' ')}`);
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const pick = (accept: string) => {
    if (!inputRef.current) return;
    inputRef.current.accept = accept;
    inputRef.current.click();
  };

  const dropProps = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      void handle(e.dataTransfer.files);
    },
  };

  const input = (
    <input
      ref={inputRef}
      type="file"
      multiple
      accept={ACCEPT}
      className="sr-only"
      tabIndex={-1}
      aria-label="Choose files to add"
      aria-hidden="true"
      onChange={(e) => void handle(e.target.files)}
    />
  );

  const feedback = (
    <>
      <div className="mt-3" data-upload-message>
        {message && <p>{message}</p>}
      </div>
      {problems.length > 0 && (
        <div className="mt-3 rounded-2xl border border-ctl p-4">
          <p className="font-medium">
            {problems.length === 1 ? '1 file was not added:' : `${problems.length} files were not added:`}
          </p>
          <ul className="mt-1 list-disc pl-5">
            {problems.map((p, i) => (
              <li key={`${p.name}-${i}`}>
                <span className="font-medium">{p.name}</span>: {p.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );

  if (hero) {
    return (
      <div>
        <div
          {...dropProps}
          className={`flex min-h-[22rem] flex-col justify-between rounded-[2rem] border-2 p-7 transition-colors sm:p-10 ${
            dragging ? 'border-solid border-ink bg-sky' : 'border-dashed border-ctl bg-surface'
          } ${dragging ? 'text-navy' : ''}`}
        >
          <div>
            <p className="display text-3xl leading-tight sm:text-4xl">{dragging ? 'Drop to add.' : 'Drag a file here.'}</p>
            <p id="upload-help" className={`mt-3 max-w-md ${dragging ? '' : 'text-muted'}`}>
              A document to read, or an image, diagram or chart to describe. {SUPPORTED_HELP}
            </p>
          </div>
          <div>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" className="btn btn-primary" onClick={() => pick(DOC_ACCEPT)} disabled={busy} aria-describedby="upload-help">
                <FileUp aria-hidden="true" size={20} />
                {busy ? 'Adding…' : 'Choose a document'}
              </button>
              <button type="button" className="btn" onClick={() => pick(IMG_ACCEPT)} disabled={busy} aria-describedby="upload-help">
                <ImageIcon aria-hidden="true" size={20} />
                Choose an image
              </button>
            </div>
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Supported file types">
              {FORMATS.map((f) => (
                <li key={f} className="rounded-full border border-ctl px-3 py-1 text-sm font-medium">{f}</li>
              ))}
            </ul>
          </div>
          {input}
        </div>
        {feedback}
      </div>
    );
  }

  return (
    <section aria-labelledby="upload-h">
      <h2 id="upload-h" className="display mb-3 text-2xl">Add a document</h2>
      <div
        {...dropProps}
        className={`rounded-3xl border border-ctl p-5 ${dragging ? 'border-solid bg-tint' : 'border-dashed bg-surface'}`}
      >
        <p className="mb-3 text-muted" id="upload-help">
          {dragging ? 'Drop to add.' : 'Drag files here, or choose them from your device.'} {SUPPORTED_HELP}
        </p>
        {input}
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => pick(ACCEPT)}
          disabled={busy}
          aria-describedby="upload-help"
        >
          <FileUp aria-hidden="true" size={20} />
          {busy ? 'Adding…' : 'Choose files'}
        </button>
      </div>
      {feedback}
    </section>
  );
}
