import { useEffect, useRef } from 'react';
import { useAnnounce } from '../context/AnnounceContext';
import { useDocuments } from '../hooks/useDocuments';
import type { DocRecord } from '../lib/documents';

/** Says out loud when a file finishes being read, on any page. Renders nothing. */
export default function DocStatusAnnouncer() {
  const { docs, loading } = useDocuments();
  const announce = useAnnounce();
  const seen = useRef<Map<string, DocRecord['status']> | null>(null);

  useEffect(() => {
    if (loading) return;
    const now = new Map(docs.map((d) => [d.id, d.status] as const));
    const before = seen.current;
    seen.current = now; // the first snapshot is what was already saved, so it is not announced
    if (!before) return;
    for (const d of docs) {
      const was = before.get(d.id);
      if (was === d.status) continue;
      if (d.status === 'ready' && d.kind !== 'image') {
        announce(`${d.name} is ready. You can now ask questions about it.`);
      } else if (d.status === 'failed') {
        announce(`${d.name} could not be read. ${d.error ?? ''}`.trim());
      } else if (d.status === 'extracting' && was !== 'extracting') {
        announce(`Reading ${d.name}. This can take a moment.`);
      }
    }
  }, [docs, loading, announce]);

  return null;
}
