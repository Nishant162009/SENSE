import { useEffect, useState } from 'react';
import { usePageTitle } from '../hooks/usePageTitle';
import { useDocuments } from '../hooks/useDocuments';
import UploadZone from '../components/UploadZone';
import DocList from '../components/DocList';
import ExplorePanel, { type AskContext } from '../components/ExplorePanel';
import AskPanel from '../components/AskPanel';
import ImagePanel from '../components/ImagePanel';
import AudioBar from '../components/AudioBar';

export default function Workspace() {
  usePageTitle('Workspace');
  const { docs, loading, loadError, add, remove, retry, saveDescription } = useDocuments();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [context, setContext] = useState<AskContext | null>(null);

  // Open the most recent document when the list first loads.
  useEffect(() => {
    if (!loading && selectedId === null && docs.length > 0) {
      // The homepage can ask for a particular file to be opened.
      let want: string | null = null;
      try {
        want = sessionStorage.getItem('sense:open');
        sessionStorage.removeItem('sense:open');
      } catch {
        /* open the most recent */
      }
      setSelectedId(docs.find((d) => d.id === want)?.id ?? docs[0].id);
    }
  }, [loading, docs, selectedId]);

  const doc = docs.find((d) => d.id === selectedId) ?? null;

  // A question typed on the homepage. Kept here so it reaches whichever panel the opened file needs.
  const [prefill, setPrefill] = useState(() => {
    try {
      const p = sessionStorage.getItem('sense:prefill');
      sessionStorage.removeItem('sense:prefill');
      return p ?? '';
    } catch {
      return '';
    }
  });
  useEffect(() => {
    if (doc && prefill) setPrefill('');
  }, [doc, prefill]);

  const select = (id: string) => {
    setSelectedId(id);
    setContext(null);
  };

  const handleDelete = async (id: string) => {
    await remove(id);
    if (id === selectedId) {
      setSelectedId(null);
      setContext(null);
    }
  };

  return (
    <div className="wrap py-12">
      <h1 tabIndex={-1} className="display mb-8 text-5xl">Workspace</h1>
      <div className="grid gap-10 lg:grid-cols-[22rem_1fr]">
        <div className="min-w-0 space-y-10">
          <UploadZone onFiles={add} onAdded={select} />
          <DocList
            docs={docs}
            loading={loading}
            loadError={loadError}
            selectedId={selectedId}
            onSelect={select}
            onDelete={handleDelete}
          />
        </div>
        <div className="min-w-0 space-y-10">
          {doc?.kind === 'image' ? (
            <ImagePanel doc={doc} onSaveDescription={saveDescription} initialQuestion={prefill} />
          ) : (
            <>
              <ExplorePanel doc={doc} context={context} onContext={setContext} onRetry={retry} />
              <AskPanel doc={doc} context={context} initialQuestion={prefill} />
            </>
          )}
        </div>
      </div>
      <div className="sticky bottom-0 z-30 mt-10">
        <AudioBar />
      </div>
    </div>
  );
}
