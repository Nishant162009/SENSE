import { useEffect, useMemo, useState } from 'react';
import { Check, RotateCw, Volume2 } from 'lucide-react';
import { KIND_LABEL, splitSections, type DocRecord } from '../lib/documents';
import { useSpeech } from '../context/SpeechContext';
import { useAudioUi } from '../hooks/useAudioUi';

export interface AskContext {
  docId: string;
  index: number;
  text: string;
}

interface Props {
  doc: DocRecord | null;
  context: AskContext | null;
  onContext: (c: AskContext | null) => void;
  onRetry: (id: string) => void;
}

const PAGE = 100;

export default function ExplorePanel({ doc, context, onContext, onRetry }: Props) {
  const { speak, supported } = useSpeech();
  const { showReadAloud } = useAudioUi();
  const sections = useMemo(() => (doc?.text ? splitSections(doc.text) : []), [doc?.text]);
  const [visible, setVisible] = useState(PAGE);

  useEffect(() => setVisible(PAGE), [doc?.id]);

  const paragraphCount = sections.filter((s) => !s.isHeading).length;

  return (
    <section aria-labelledby="explore-h">
      <h2 id="explore-h" className="mb-3 text-xl font-semibold">Explore document</h2>

      {!doc && (
        <p className="text-muted">Nothing is open. Add a document or choose one from Recent documents to read it here.</p>
      )}

      {doc && (
        <div>
          <p className="mb-1 break-words text-lg font-semibold">{doc.name}</p>
          <p className="mb-4 text-sm text-muted">{KIND_LABEL[doc.kind]} document</p>

          {doc.status === 'extracting' && (
            <p role="status" className="rounded-md border border-ctl p-4">
              Reading this file. Large files can take a little while.
            </p>
          )}

          {doc.status === 'failed' && (
            <div className="rounded-md border border-ctl p-4">
              <p className="font-semibold">SENSE could not read this file.</p>
              <p className="mt-1 max-w-prose">{doc.error}</p>
              {(doc.kind === 'pdf' || doc.kind === 'docx') && (
                <button type="button" className="btn mt-3" onClick={() => onRetry(doc.id)}>
                  <RotateCw aria-hidden="true" size={18} />
                  Try reading again
                </button>
              )}
            </div>
          )}

          {doc.status === 'ready' && (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-3">
                {showReadAloud && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!supported}
                    onClick={() => speak(sections.map((s) => s.text).join('\n\n'), doc.name)}
                  >
                    <Volume2 aria-hidden="true" size={20} />
                    Read whole document aloud
                  </button>
                )}
                <span className="text-sm text-muted">
                  {paragraphCount} {paragraphCount === 1 ? 'paragraph' : 'paragraphs'}, {sections.length} sections in all
                </span>
              </div>
              <ol className="max-h-[60vh] overflow-y-auto border-y border-line" aria-label="Document sections" tabIndex={0}>
                {sections.slice(0, visible).map((s, i) => {
                  const pressed = context?.docId === doc.id && context.index === i;
                  return (
                    <li key={i} className="border-b border-line py-4 last:border-b-0">
                      {s.isHeading ? (
                        <h3 className="text-lg font-semibold">
                          <span className="sr-only">Section {i + 1}, heading: </span>
                          {s.text}
                        </h3>
                      ) : (
                        <>
                          <p className="text-sm text-muted">Section {i + 1}</p>
                          <p className="max-w-prose whitespace-pre-line leading-relaxed">{s.text}</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {showReadAloud && (
                              <button
                                type="button"
                                className="btn btn-quiet"
                                disabled={!supported}
                                onClick={() => speak(s.text, `section ${i + 1}`)}
                                aria-label={`Read aloud section ${i + 1}: ${s.text.slice(0, 50)}`}
                              >
                                <Volume2 aria-hidden="true" size={18} />
                                Read aloud
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-quiet"
                              aria-pressed={pressed}
                              onClick={() => onContext(pressed ? null : { docId: doc.id, index: i, text: s.text })}
                              aria-label={`Use section ${i + 1} for questions: ${s.text.slice(0, 50)}`}
                            >
                              {pressed && <Check aria-hidden="true" size={18} />}
                              {pressed ? 'Selected for questions' : 'Use for questions'}
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ol>
              {visible < sections.length && (
                <button type="button" className="btn mt-3" onClick={() => setVisible((v) => v + PAGE)}>
                  Show {Math.min(PAGE, sections.length - visible)} more sections
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
