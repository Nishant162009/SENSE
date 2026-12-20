import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

/** A browser window with a glass SENSE panel beside it. Drawn for illustration. */
function BrowserScene() {
  return (
    <figure role="img" aria-label="Illustration: a web page with a sentence selected, and a SENSE panel beside it giving a simple explanation." className="art relative m-0 mx-auto w-full max-w-xl">
      <div aria-hidden="true" className="relative pb-10 pr-6 sm:pr-14">
        <div className="overflow-hidden rounded-3xl border border-white/20 bg-[#fafaf5] text-[#172b49] shadow-2xl">
          <div className="flex items-center gap-2 border-b border-[#d5e0ea] px-4 py-3">
            <span className="h-3 w-3 rounded-full bg-[#f6e7a8]" /><span className="h-3 w-3 rounded-full bg-[#b9ddf5]" /><span className="h-3 w-3 rounded-full bg-[#d5e0ea]" />
            <span className="ml-3 h-6 flex-1 rounded-full bg-[#e7f2fa] px-4 text-xs leading-6">learn.example.org/biology/photosynthesis</span>
          </div>
          <div className="space-y-3 p-6 sm:p-8">
            <div className="h-5 w-2/3 rounded bg-[#172b49]" />
            <div className="h-3 w-full rounded bg-[#d5e0ea]" />
            <div className="h-3 w-11/12 rounded bg-[#d5e0ea]" />
            <p className="rounded bg-[#f6e7a8] px-2 py-1 text-sm leading-snug">Chlorophyll absorbs light, driving the conversion of CO₂ and water into glucose.</p>
            <div className="h-3 w-full rounded bg-[#d5e0ea]" />
            <div className="h-3 w-3/4 rounded bg-[#d5e0ea]" />
            <div className="h-20 rounded-2xl bg-[#e7f2fa]" />
          </div>
        </div>
        <div className="absolute -bottom-0 right-0 w-[68%] rounded-3xl border border-white/30 p-5 text-[#fafaf5] shadow-2xl backdrop-blur-md" style={{ background: 'rgba(23,43,73,0.82)' }}>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#bccce0]">SENSE · Simple explanation</p>
          <p className="mt-2 text-base leading-snug">Plants use light to turn air and water into sugar they can store.</p>
          <div className="mt-3 flex gap-2">
            <span className="rounded-full bg-[#f6e7a8] px-3 py-1 text-xs font-medium text-[#172b49]">Read aloud</span>
            <span className="rounded-full border border-white/40 px-3 py-1 text-xs">Step by step</span>
          </div>
        </div>
      </div>
    </figure>
  );
}

export default function ExtensionPromo() {
  return (
    <section id="extension" aria-labelledby="ext-h" className="band my-8 overflow-hidden lg:my-16">
      <div className="wrap grid items-center gap-12 py-16 lg:grid-cols-12 lg:py-24">
        <div className="lg:col-span-6">
          <p className="eyebrow muted">Chrome extension</p>
          <h2 id="ext-h" tabIndex={-1} className="display mt-3 text-[clamp(2rem,4.6vw,3.9rem)] leading-[1.04] focus:outline-none">
            Take SENSE with you across the <span className="italic">web.</span>
          </h2>
          <ul className="mt-8 space-y-3 text-lg">
            <li>Select some text, press <kbd className="rounded-md border border-[var(--band-muted)] px-2 py-0.5 text-base">Alt</kbd> + <kbd className="rounded-md border border-[var(--band-muted)] px-2 py-0.5 text-base">Shift</kbd> + <kbd className="rounded-md border border-[var(--band-muted)] px-2 py-0.5 text-base">S</kbd>, and get it explained, simplified or read aloud.</li>
            <li>Choose an image on the page and have it described.</li>
            <li>It runs only on the page you activate it on, and only when you ask. It does not collect your browsing history.</li>
          </ul>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link to="/extension" className="btn-butter px-8 py-3 text-lg">
              Get the extension <ArrowRight aria-hidden="true" size={20} />
            </Link>
          </div>
          <p className="muted mt-5 max-w-md text-sm">For now it installs from the project folder in Chrome’s developer mode. The page has the steps.</p>
        </div>
        <div className="lg:col-span-6"><BrowserScene /></div>
      </div>
    </section>
  );
}
