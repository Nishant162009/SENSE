import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useDocuments } from '../../hooks/useDocuments';
import { formatSize, getBlob, KIND_LABEL, type DocRecord } from '../../lib/documents';

function ago(t: number): string {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

function state(d: DocRecord): string {
  if (d.status === 'ready') return 'Ready to read';
  if (d.status === 'extracting') return 'Reading the file…';
  if (d.status === 'failed') return 'Could not read text';
  return d.kind === 'image' ? (d.description ? 'Described' : 'Not described yet') : 'Waiting to be read';
}

function Thumb({ doc }: { doc: DocRecord }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (doc.kind !== 'image') return;
    let u: string | null = null;
    let off = false;
    void getBlob(doc.id).then((b) => {
      if (b && !off) setUrl((u = URL.createObjectURL(b)));
    });
    return () => {
      off = true;
      if (u) URL.revokeObjectURL(u);
    };
  }, [doc.id, doc.kind]);
  return (
    <div aria-hidden="true" className="relative h-44 overflow-hidden rounded-3xl bg-tint">
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="space-y-3 p-6 pt-12">
          {[82, 96, 58, 88, 70].map((w, i) => <div key={i} className="h-2 rounded-full bg-line" style={{ width: `${w}%` }} />)}
        </div>
      )}
      <span className="absolute left-3 top-3 rounded-full bg-bg px-3 py-0.5 text-xs font-medium tracking-wide">{KIND_LABEL[doc.kind].toUpperCase()}</span>
    </div>
  );
}

export default function RecentGallery() {
  const { docs, loading } = useDocuments();
  const scroller = useRef<HTMLDivElement>(null);
  const list = docs.slice(0, 12);

  const nudge = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    const reduce = document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <section aria-labelledby="recent-h" className="py-16 lg:py-24">
      <div className="wrap flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Recent activity</p>
          <h2 id="recent-h" tabIndex={-1} className="display mt-3 text-[clamp(2rem,4.4vw,3.5rem)] leading-[1.05] focus:outline-none">
            Pick up where you <span className="italic">left off.</span>
          </h2>
        </div>
        {list.length > 1 && (
          <div className="flex gap-2">
            <button type="button" className="btn h-12 w-12 px-0" onClick={() => nudge(-1)} aria-label="Scroll recent documents left"><ChevronLeft aria-hidden="true" size={22} /></button>
            <button type="button" className="btn h-12 w-12 px-0" onClick={() => nudge(1)} aria-label="Scroll recent documents right"><ChevronRight aria-hidden="true" size={22} /></button>
          </div>
        )}
      </div>

      <div className="wrap mt-10">
        {loading ? (
          <p className="text-lg text-muted">Loading your documents…</p>
        ) : list.length === 0 ? (
          <p className="max-w-xl text-xl leading-relaxed text-muted">
            Nothing here yet. Whatever you add will appear in this row, ready to pick up. <Link to={{ pathname: '/', hash: '#start' }} className="font-medium text-ink">Add your first file</Link>. Files stay in this browser.
          </p>
        ) : (
          <div
            ref={scroller}
            role="region"
            aria-label="Recent documents. Scrolls sideways."
            tabIndex={0}
            className="-mx-5 snap-x snap-mandatory overflow-x-auto px-5 pb-6 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12"
          >
            <ul className="flex w-max gap-6">
              {list.map((d, i) => (
                <li key={d.id} className={`w-[17rem] shrink-0 snap-start sm:w-[19rem] ${i % 2 ? 'sm:mt-10' : ''}`}>
                  <Link
                    to="/workspace"
                    onClick={() => {
                      try {
                        sessionStorage.setItem('sense:open', d.id);
                      } catch {
                        /* opens the most recent instead */
                      }
                    }}
                    className="group block no-underline"
                  >
                    <Thumb doc={d} />
                    <span className="mt-4 block px-1">
                      <span className="block break-words text-lg font-medium underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{d.name}</span>
                      <span className="block text-sm text-muted">{KIND_LABEL[d.kind]}, {formatSize(d.size)}. {state(d)}. {ago(d.addedAt)}.</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
