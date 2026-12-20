import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import UploadZone from '../UploadZone';
import VoiceInput from '../VoiceInput';
import { useDocuments } from '../../hooks/useDocuments';

const IDEAS = ['Summarize this document', 'Explain this diagram', 'Simplify this concept', 'What are the key terms?'];

/** The main place to start. Uses the real upload code and hands your question to the real Ask box in the workspace. */
export default function StartSection() {
  const navigate = useNavigate();
  const { docs, add } = useDocuments();
  const [question, setQuestion] = useState('');

  const open = (id: string) => {
    try {
      sessionStorage.setItem('sense:open', id);
    } catch {
      /* The workspace then opens your most recent file. */
    }
    navigate('/workspace');
  };

  const ask = (e: FormEvent) => {
    e.preventDefault();
    try {
      if (question.trim()) sessionStorage.setItem('sense:prefill', question.trim());
      if (docs[0]) sessionStorage.setItem('sense:open', docs[0].id);
    } catch {
      /* ignore */
    }
    navigate('/workspace');
  };

  return (
    <section id="start" aria-labelledby="start-h" className="wrap py-16 lg:py-24">
      <div className="max-w-3xl">
        <p className="eyebrow">Start here</p>
        <h2 id="start-h" tabIndex={-1} className="display mt-3 text-[clamp(2rem,4.6vw,3.75rem)] leading-[1.05] focus:outline-none">
          Bring something you want to <span className="italic">understand.</span>
        </h2>
      </div>

      <div className="mt-12 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <UploadZone variant="hero" onFiles={add} onAdded={open} />
        </div>

        <form onSubmit={ask} aria-labelledby="ask-h" className="rounded-[2rem] p-7 sm:p-9 lg:col-span-5 lg:mt-14" style={{ background: 'var(--sky-panel)' }}>
          <h3 id="ask-h" className="display text-3xl">Ask SENSE</h3>
          <p className="mt-2">
            {docs[0]
              ? <>Your question opens in the workspace, about <span className="font-medium [overflow-wrap:anywhere]">{docs[0].name}</span>.</>
              : 'Add a document or an image first, then ask about it.'}
          </p>
          <label htmlFor="home-question" className="mt-5 block font-medium">Your question</label>
          <textarea
            id="home-question"
            className="field mt-2 min-h-[7rem]"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={1000}
            aria-describedby="home-ideas"
          />
          <p id="home-ideas" className="mt-4 text-sm font-medium">Or start from an idea:</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {IDEAS.map((t) => (
              <li key={t}>
                <button type="button" className="btn min-h-[40px] px-4 py-1 text-[0.95rem]" onClick={() => setQuestion(t)}>{t}</button>
              </li>
            ))}
          </ul>
          <VoiceInput onText={(t) => setQuestion((q) => (q ? `${q} ${t}` : t))} />
          <button type="submit" className="btn btn-primary mt-6">
            Ask in the workspace <ArrowRight aria-hidden="true" size={20} className="arrow" />
          </button>
        </form>
      </div>
    </section>
  );
}
