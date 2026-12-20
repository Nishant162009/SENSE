import { useCallback, useEffect, useState } from 'react';
import {
  clearDocs,
  createDoc,
  deleteDoc,
  getBlob,
  listDocs,
  updateDoc,
  validateFile,
  type DocRecord,
} from '../lib/documents';
import { ExtractError, extractText } from '../lib/extract';

export interface AddResult {
  added: DocRecord[];
  rejected: { name: string; reason: string }[];
}

// Reading files happens one at a time, and survives leaving the page.
const queued = new Set<string>();
let queue: Promise<void> = Promise.resolve();

// Every mounted view of the document list. A file added on the homepage may finish reading after you
// have moved to the workspace, so the queue tells all views, not just the one that started it.
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

const needsReading = (d: DocRecord) =>
  (d.kind === 'pdf' || d.kind === 'docx') && (d.status === 'needs-extraction' || d.status === 'extracting');

async function readOne(id: string, onChange: () => void) {
  try {
    const rec = (await listDocs()).find((d) => d.id === id);
    const blob = await getBlob(id);
    if (!rec || (rec.kind !== 'pdf' && rec.kind !== 'docx')) return;
    if (!blob) {
      await updateDoc(id, { status: 'failed', error: 'The saved file could not be found. Add it again.' });
      return;
    }
    await updateDoc(id, { status: 'extracting', error: undefined });
    onChange();
    const text = await extractText(blob, rec.kind);
    await updateDoc(id, { status: 'ready', text, error: undefined });
  } catch (e) {
    await updateDoc(id, {
      status: 'failed',
      error: e instanceof ExtractError ? e.message : 'This file could not be read. It may be damaged or protected.',
    });
  }
}

export function useDocuments() {
  const [docs, setDocs] = useState<DocRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setDocs(await listDocs());
      setLoadError('');
    } catch {
      setLoadError('Saved documents could not be loaded. Your browser may be blocking storage.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const fn = () => void refresh();
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, [refresh]);

  const enqueue = useCallback(
    (id: string) => {
      if (queued.has(id)) return;
      queued.add(id);
      queue = queue.then(async () => {
        await readOne(id, notify);
        queued.delete(id);
        notify();
      });
    },
    [refresh],
  );

  // On load: show saved documents, and read any PDF/Word file that was saved but not read yet.
  useEffect(() => {
    void (async () => {
      await refresh();
      try {
        (await listDocs()).filter(needsReading).forEach((d) => enqueue(d.id));
      } catch {
        /* handled by refresh */
      }
    })();
  }, [refresh, enqueue]);

  const add = useCallback(
    async (files: File[]): Promise<AddResult> => {
      const added: DocRecord[] = [];
      const rejected: AddResult['rejected'] = [];
      for (const f of files) {
        const v = validateFile(f);
        if (!v.ok) {
          rejected.push({ name: f.name, reason: v.reason });
          continue;
        }
        try {
          added.push(await createDoc(f, v.kind));
        } catch (e) {
          rejected.push({ name: f.name, reason: e instanceof Error ? e.message : 'Could not add this file.' });
        }
      }
      await refresh();
      added.filter(needsReading).forEach((d) => enqueue(d.id));
      return { added, rejected };
    },
    [refresh, enqueue],
  );

  const retry = useCallback(
    async (id: string) => {
      await updateDoc(id, { status: 'extracting', error: undefined });
      await refresh();
      enqueue(id);
    },
    [refresh, enqueue],
  );

  const remove = useCallback(
    async (id: string) => {
      await deleteDoc(id);
      await refresh();
    },
    [refresh],
  );

  const saveDescription = useCallback(
    async (id: string, description: DocRecord['description']) => {
      await updateDoc(id, { description });
      await refresh();
    },
    [refresh],
  );

  const clearAll = useCallback(async () => {
    await clearDocs();
    await refresh();
  }, [refresh]);

  return { docs, loading, loadError, add, remove, clearAll, retry, saveDescription };
}
