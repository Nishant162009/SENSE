import { useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, FileText, MessageCircle, Mic, Sparkles, Users, Volume2, Wand2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Robot } from './Art';
import { useSpeech } from '../context/SpeechContext';

const GREETING = 'Hello! How can I help you today?';
const CHIPS = [
  { text: 'Summarize this document', Icon: FileText },
  { text: 'Explain this diagram', Icon: Users },
  { text: 'Simplify this concept', Icon: Wand2 },
  { text: 'Answer my question', Icon: MessageCircle },
];

/** A shortcut panel. The real question-and-answer tools live in the workspace; this hands the text over. */
export default function AssistantPanel() {
  const navigate = useNavigate();
  const { speak, supported } = useSpeech();
  const [text, setText] = useState('');

  const go = (q: string) => {
    try {
      if (q.trim()) sessionStorage.setItem('sense:prefill', q.trim());
    } catch {
      /* ignore */
    }
    navigate('/workspace');
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    go(text);
  };

  return (
    <section aria-labelledby="assistant-h" className="card flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between">
        <h2 id="assistant-h" className="flex items-center gap-2 text-lg font-semibold">
          <Sparkles aria-hidden="true" size={20} className="text-accent" /> SENSE Assistant
        </h2>
        <button type="button" className="btn btn-quiet px-2" onClick={() => navigate('/workspace')} aria-label="Open the full workspace">
          <ArrowUpRight aria-hidden="true" size={20} />
        </button>
      </div>
      <Robot />
      <p className="max-w-[16rem] rounded-2xl border border-line bg-surface p-4 text-lg font-semibold shadow-sm">{GREETING}</p>
      <ul className="flex flex-col items-start gap-2">
        {CHIPS.map(({ text: t, Icon }) => (
          <li key={t}>
            <button type="button" className="btn min-h-[40px] rounded-full border-line px-4 py-1.5 font-normal" onClick={() => go(t)}>
              <Icon aria-hidden="true" size={18} className="text-accent" /> {t}
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="relative" role="search" aria-label="Ask SENSE">
        <label htmlFor="assistant-input" className="sr-only">Ask anything. Opens the workspace with your question.</label>
        <input id="assistant-input" className="field rounded-full py-3 pl-5 pr-14" placeholder="Ask anything..." value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" aria-label="Send to the workspace" className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-accent text-accent-ink">
          <ArrowRight aria-hidden="true" size={20} />
        </button>
      </form>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn whitespace-nowrap rounded-full border-line px-2" disabled={!supported} onClick={() => speak(GREETING, 'the greeting')}>
          <Volume2 aria-hidden="true" size={18} className="text-accent" /> Read Aloud
        </button>
        <button type="button" className="btn whitespace-nowrap rounded-full border-line px-2" onClick={() => navigate('/workspace')}>
          <Mic aria-hidden="true" size={18} className="text-accent" /> Voice Input
        </button>
      </div>
    </section>
  );
}
