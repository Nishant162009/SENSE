import { del, get, set } from 'idb-keyval';
import type { ImageAnswer } from './ai';

export type DocKind = 'pdf' | 'docx' | 'txt' | 'image';
export type DocStatus = 'ready' | 'extracting' | 'failed' | 'needs-extraction';

export interface DocRecord {
  id: string;
  name: string;
  kind: DocKind;
  mime: string;
  size: number;
  addedAt: number;
  /**
   * ready: text is available.
   * extracting: SENSE is reading the file now.
   * failed: reading failed; see `error`.
   * needs-extraction: waiting to be read (PDF/DOCX), or an image (images are described on request, not read).
   */
  status: DocStatus;
  text?: string;
  error?: string;
  /** Images only: the description SENSE produced, kept so reopening it costs no AI credits. */
  description?: ImageAnswer;
}

export const KIND_LABEL: Record<DocKind, string> = {
  pdf: 'PDF',
  docx: 'Word',
  txt: 'Text',
  image: 'Image',
};

export const MAX_BYTES = 25 * 1024 * 1024;
export const ACCEPT = '.pdf,.docx,.txt,.png,.jpg,.jpeg';
export const SUPPORTED_HELP = 'PDF, Word (DOCX), text, PNG, or JPG, up to 25 MB each.';

const EXT: Record<string, DocKind> = {
  pdf: 'pdf',
  docx: 'docx',
  txt: 'txt',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
};

const LIST_KEY = 'sense:docs';
const blobKey = (id: string) => `sense:blob:${id}`;

// All writes to the document list go through this queue so they cannot overwrite each other.
let chain: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn);
  chain = run.catch(() => undefined);
  return run;
}

export type Validation = { ok: true; kind: DocKind } | { ok: false; reason: string };

export function validateFile(f: File): Validation {
  const ext = f.name.includes('.') ? f.name.split('.').pop()!.toLowerCase() : '';
  const kind = EXT[ext];
  if (!kind) {
    return {
      ok: false,
      reason: `${ext ? `.${ext}` : 'This'} file type is not supported. Use PDF, DOCX, TXT, PNG, or JPG.`,
    };
  }
  if (f.size === 0) return { ok: false, reason: 'The file is empty.' };
  if (f.size > MAX_BYTES) return { ok: false, reason: 'The file is larger than 25 MB.' };
  return { ok: true, kind };
}

export async function listDocs(): Promise<DocRecord[]> {
  const list = (await get<DocRecord[]>(LIST_KEY)) ?? [];
  return [...list].sort((a, b) => b.addedAt - a.addedAt);
}

export async function createDoc(file: File, kind: DocKind): Promise<DocRecord> {
  let text: string | undefined;
  if (kind === 'txt') {
    text = await file.text();
    if (!text.trim()) throw new Error('This text file has no readable text.');
  }
  const rec: DocRecord = {
    id: crypto.randomUUID(),
    name: file.name,
    kind,
    mime: file.type || 'application/octet-stream',
    size: file.size,
    addedAt: Date.now(),
    status: kind === 'txt' ? 'ready' : kind === 'image' ? 'needs-extraction' : 'extracting',
    text,
  };
  try {
    await locked(async () => {
      await set(blobKey(rec.id), file);
      const list = (await get<DocRecord[]>(LIST_KEY)) ?? [];
      await set(LIST_KEY, [...list, rec]);
    });
  } catch {
    throw new Error('Could not save this file in your browser. Storage may be full or blocked.');
  }
  return rec;
}

export function updateDoc(id: string, patch: Partial<DocRecord>): Promise<void> {
  return locked(async () => {
    const list = (await get<DocRecord[]>(LIST_KEY)) ?? [];
    if (!list.some((d) => d.id === id)) return; // deleted while being read
    await set(LIST_KEY, list.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  });
}

export async function getBlob(id: string): Promise<Blob | undefined> {
  return get<Blob>(blobKey(id));
}

export function deleteDoc(id: string): Promise<void> {
  return locked(async () => {
    const list = (await get<DocRecord[]>(LIST_KEY)) ?? [];
    await set(LIST_KEY, list.filter((d) => d.id !== id));
    await del(blobKey(id));
  });
}

export function clearDocs(): Promise<void> {
  return locked(async () => {
    const list = (await get<DocRecord[]>(LIST_KEY)) ?? [];
    await Promise.all(list.map((d) => del(blobKey(d.id))));
    await set(LIST_KEY, []);
  });
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export interface Section {
  text: string;
  isHeading: boolean;
}

/**
 * Splits text into sections at blank lines. A block is a heading if it starts with "# "
 * (written by our PDF and Word readers) or, for plain text, is one short line with no end punctuation.
 */
export function splitSections(text: string): Section[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      if (/^#{1,6}\s+\S/.test(s) && !s.includes('\n')) {
        return { text: s.replace(/^#{1,6}\s+/, ''), isHeading: true };
      }
      return { text: s, isHeading: !s.includes('\n') && s.length <= 80 && !/[.!?,;:]$/.test(s) };
    });
}
