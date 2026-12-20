import { useState } from 'react';
import { File as FileIcon, Trash2 } from 'lucide-react';
import { formatSize, KIND_LABEL, type DocRecord } from '../lib/documents';

function statusText(d: DocRecord): string {
  if (d.status === 'ready') return 'Ready to read.';
  if (d.status === 'extracting') return 'Reading the file…';
  if (d.status === 'failed') return 'Could not read text.';
  return d.kind === 'image' ? (d.description ? 'Described.' : 'Saved. Open it to have it described.') : 'Waiting to be read.';
}

interface Props {
  docs: DocRecord[];
  loading: boolean;
  loadError: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function DocList({ docs, loading, loadError, selectedId, onSelect, onDelete }: Props) {
  // Two-step delete avoids window.confirm, which is awkward with screen readers.
  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <section aria-labelledby="recent-h">
      <h2 id="recent-h" className="mb-3 text-xl font-semibold">Recent documents</h2>
      {loadError && <p role="alert" className="mb-3 rounded-md border border-ctl p-3">{loadError}</p>}
      {loading ? (
        <p className="text-muted">Loading your documents…</p>
      ) : docs.length === 0 ? (
        <p className="text-muted">No documents yet. Add one above and it will appear here. Documents stay in this browser.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {docs.map((d) => {
            const selected = d.id === selectedId;
            return (
              <li key={d.id} className="flex items-stretch gap-2 py-2">
                <button
                  type="button"
                  onClick={() => onSelect(d.id)}
                  aria-current={selected ? 'true' : undefined}
                  className={`flex min-h-[44px] flex-1 items-start gap-3 rounded-md border-2 px-3 py-2 text-left ${
                    selected ? 'border-ink bg-tint' : 'border-transparent hover:bg-tint'
                  }`}
                >
                  <FileIcon aria-hidden="true" size={20} className="mt-1 shrink-0" />
                  <span className="min-w-0">
                    <span className="block break-words font-semibold [overflow-wrap:anywhere]">{d.name}</span>
                    <span className="block text-sm text-muted">
                      {KIND_LABEL[d.kind]}, {formatSize(d.size)}. {statusText(d)}
                      {selected && ' Currently open.'}
                    </span>
                  </span>
                </button>
                {confirmId === d.id ? (
                  <button
                    type="button"
                    className="btn px-3"
                    onClick={() => {
                      setConfirmId(null);
                      onDelete(d.id);
                    }}
                    onBlur={() => setConfirmId(null)}
                    autoFocus
                  >
                    Confirm delete
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-quiet px-3"
                    onClick={() => setConfirmId(d.id)}
                    aria-label={`Delete ${d.name}`}
                  >
                    <Trash2 aria-hidden="true" size={20} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
