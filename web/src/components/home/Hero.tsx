import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import HeroScene from './HeroScene';

export default function Hero() {
  return (
    <section aria-labelledby="hero-h" className="relative overflow-hidden">
      <div className="wrap grid items-center gap-10 pb-16 pt-12 sm:pt-16 lg:grid-cols-12 lg:gap-6 lg:pb-24 lg:pt-20">
        <div className="lg:col-span-7">
          <p className="eyebrow">AI accessibility companion</p>
          <h1
            id="hero-h"
            tabIndex={-1}
            className="display mt-5 break-words text-[clamp(2.4rem,7.4vw,6.4rem)] leading-[0.98] focus:outline-none"
          >
            The world has a lot to&nbsp;say.
            <span className="mt-2 block italic">
              Now you can <span className="mark">understand it&nbsp;all.</span>
            </span>
          </h1>
          <p className="mt-8 max-w-xl text-xl leading-relaxed text-muted">
            SENSE reads documents, describes images and diagrams, and explains web pages in plain words, out loud or as text, in the way that works for you. Your files stay in your browser. Only the parts you ask about go to the AI.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href="#start" className="btn btn-primary px-8 py-3 text-lg">
              Start Exploring <ArrowRight aria-hidden="true" size={20} className="arrow" />
            </a>
            <Link to={{ pathname: '/', hash: '#explore' }} className="font-medium">See what SENSE can do</Link>
          </div>
        </div>
        <div className="lg:col-span-5 lg:-mr-6 lg:mt-6">
          <HeroScene />
        </div>
      </div>
    </section>
  );
}
