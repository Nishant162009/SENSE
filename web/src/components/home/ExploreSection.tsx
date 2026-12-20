import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

function Numeral({ n }: { n: string }) {
  return <span aria-hidden="true" className="display block text-6xl italic text-muted sm:text-7xl">{n}</span>;
}

function Row({ n, title, children, cta }: { n: string; title: string; children: React.ReactNode; cta: React.ReactNode }) {
  return (
    <div>
      <Numeral n={n} />
      <h3 className="display mt-2 text-3xl leading-tight sm:text-4xl">{title}</h3>
      <p className="mt-4 max-w-md text-lg leading-relaxed text-muted">{children}</p>
      <p className="mt-6 font-medium">{cta}</p>
    </div>
  );
}

const Arrow = () => <ArrowRight aria-hidden="true" size={18} className="arrow ml-1 inline" />;

/** The specimens are labelled examples, drawn for illustration. They are not live results. */
function DocumentSpecimen() {
  return (
    <div role="img" aria-label="Example: a document passage with the key sentence highlighted, and an answer that keeps what the document says apart from what SENSE adds." className="panel p-6 sm:p-9">
      <div aria-hidden="true">
        <p className="eyebrow">Example</p>
        <p className="mt-3 rounded-3xl bg-surface p-6 text-lg leading-relaxed">
          Photosynthesis is the process by which plants <span className="mark">convert light energy into chemical energy</span> stored in glucose. It takes place in the chloroplasts, which contain chlorophyll.
        </p>
        <div className="mt-4 rounded-3xl border-2 border-ink p-5">
          <p className="text-sm font-medium">From your document</p>
          <p className="mt-1 text-lg">Plants turn light into chemical energy that is stored as glucose.</p>
        </div>
        <div className="ml-6 mt-3 rounded-3xl border-l-4 border-ink bg-surface p-5">
          <p className="text-sm font-medium">Added by SENSE, not from your document</p>
          <p className="mt-1 text-lg">Think of glucose as the plant’s stored fuel.</p>
        </div>
      </div>
    </div>
  );
}

function VisualSpecimen() {
  return (
    <div role="img" aria-label="Example: a simple circuit diagram with a battery, a resistor and a bulb, described as what is visible, the labels read, and what it likely means." className="rounded-[2rem] p-6 sm:p-9" style={{ background: 'var(--sky-panel)' }}>
      <div aria-hidden="true">
        <p className="eyebrow">Example</p>
        <svg viewBox="0 0 520 170" className="mt-3 h-auto w-full rounded-3xl bg-[var(--ill-page)]" focusable="false">
          <g fill="none" stroke="var(--ill-ink)" strokeWidth="3" strokeLinecap="round">
            <rect x="24" y="58" width="116" height="62" rx="10" />
            <rect x="202" y="58" width="116" height="62" rx="10" />
            <rect x="380" y="58" width="116" height="62" rx="10" />
            <path d="M140 89h62M318 89h62" />
          </g>
          <g fill="var(--ill-ink)" fontFamily="Atkinson Hyperlegible Next, system-ui, sans-serif" fontSize="15" textAnchor="middle">
            <text x="82" y="95">Battery 9V</text><text x="260" y="95">Resistor 100 Ω</text><text x="438" y="95">Bulb</text>
          </g>
          {[[82, 40, '1'], [260, 40, '2'], [438, 40, '3']].map(([x, y, t]) => (
            <g key={t as string}><circle cx={x as number} cy={y as number} r="14" fill="var(--ill-butter)" stroke="var(--ill-ink)" strokeWidth="2.5" /><text x={x as number} y={(y as number) + 5} textAnchor="middle" fontSize="15" fontWeight="600" fill="#172b49">{t}</text></g>
          ))}
        </svg>
        <dl className="mt-5 space-y-3">
          <div><dt className="text-sm font-medium">What is visible</dt><dd className="text-lg">Three boxes joined by wires in a row.</dd></div>
          <div><dt className="text-sm font-medium">Labels read from the image</dt><dd className="text-lg">Battery 9V, Resistor 100 Ω, Bulb</dd></div>
          <div className="border-l-4 border-ink pl-4"><dt className="text-sm font-medium">What it likely means (SENSE’s interpretation)</dt><dd className="text-lg">A simple series circuit: one path for the current.</dd></div>
        </dl>
      </div>
    </div>
  );
}

function AudioSpecimen() {
  const bars = [14, 28, 44, 30, 56, 38, 62, 34, 48, 22, 40, 58, 30, 46, 20, 36, 52, 26, 42, 18, 32, 50, 24, 38];
  return (
    <div role="img" aria-label="Example: an audio player reading a document, with previous, pause and next controls, a progress bar and a speed choice." className="rounded-[2rem] p-6 sm:p-10" style={{ background: 'var(--butter-panel)' }}>
      <div aria-hidden="true">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="eyebrow">Example</p>
          <p className="rounded-full border border-ink px-3 py-1 text-sm font-medium">1.25× speed</p>
        </div>
        <svg viewBox="0 0 600 90" className="mt-4 h-auto w-full" focusable="false">
          {bars.map((h, i) => <rect key={i} x={8 + i * 24.5} y={45 - h / 2} width="9" height={h} rx="4.5" fill={i < 9 ? 'var(--ill-ink)' : 'var(--ill-line)'} />)}
        </svg>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface"><div className="h-full w-[38%] rounded-full bg-ink" /></div>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-ink">⏮</span>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-xl text-bg">❚❚</span>
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-ink">⏭</span>
          <p className="ml-2 text-lg">Reading: Photosynthesis, part 6 of 15</p>
        </div>
      </div>
    </div>
  );
}

export default function ExploreSection() {
  return (
    <section id="explore" aria-labelledby="explore-h" className="wrap py-16 lg:py-24">
      <p className="eyebrow">What SENSE can do</p>
      <h2 id="explore-h" tabIndex={-1} className="display mt-3 max-w-4xl text-[clamp(2rem,5vw,4.25rem)] leading-[1.03] focus:outline-none">
        Four ways to make <span className="italic">sense</span> of things.
      </h2>

      <div className="mt-16 grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="min-w-0 lg:col-span-5">
          <Row n="01" title="Document Intelligence" cta={<Link to="/workspace">Open the workspace <Arrow /></Link>}>
            Add a PDF, Word or text file. Ask questions, summarize a section, simplify a hard paragraph or explain the difficult terms. Every answer keeps what your document says apart from what SENSE adds.
          </Row>
        </div>
        <div className="min-w-0 lg:col-span-7"><DocumentSpecimen /></div>
      </div>

      <div className="mt-24 grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="min-w-0 order-2 lg:order-1 lg:col-span-6 lg:-ml-2"><VisualSpecimen /></div>
        <div className="min-w-0 order-1 lg:order-2 lg:col-span-5 lg:col-start-8">
          <Row n="02" title="Visual Understanding" cta={<Link to={{ pathname: '/', hash: '#start' }}>Add an image <Arrow /></Link>}>
            Photos, diagrams and charts, described. SENSE says what is visible, reads the labels, explains what it likely means, and tells you what it is unsure about. Then keep asking.
          </Row>
        </div>
      </div>

      <div className="mt-24 grid items-end gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="min-w-0 lg:col-span-5 lg:col-start-2">
          <Row n="03" title="Audio Experience" cta={<Link to="/settings">Choose your voice and speed <Arrow /></Link>}>
            Listen to documents, answers and image descriptions, with pause, skip and speed controls and a voice you pick. Prefer silence? Switch audio off completely.
          </Row>
        </div>
        <div className="min-w-0 lg:col-span-6"><AudioSpecimen /></div>
      </div>

      <div className="mt-24 border-t border-ink pt-10">
        <div className="grid items-end gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-2"><Numeral n="04" /></div>
          <div className="min-w-0 lg:col-span-6">
            <h3 className="display text-3xl leading-tight sm:text-4xl">Web Companion</h3>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted">
              Select text or an image on a web page and SENSE explains it, simplifies it or reads it aloud. Only when you ask, and only on that page.
            </p>
          </div>
          <p className="font-medium lg:col-span-4 lg:text-right"><Link to={{ pathname: '/', hash: '#extension' }}>See the Chrome extension <Arrow /></Link></p>
        </div>
      </div>
    </section>
  );
}
