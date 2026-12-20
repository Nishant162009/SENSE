import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import Hero from '../components/home/Hero';
import StartSection from '../components/home/StartSection';
import ExploreSection from '../components/home/ExploreSection';
import RecentGallery from '../components/home/RecentGallery';
import ExtensionPromo from '../components/home/ExtensionPromo';

export default function Landing() {
  usePageTitle('SENSE');
  const { hash } = useLocation();

  // A link such as /#explore scrolls to that section and moves focus to its heading.
  useEffect(() => {
    if (!hash) return;
    const el = document.querySelector<HTMLElement>(hash);
    if (!el) return;
    el.scrollIntoView();
    el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [hash]);

  return (
    <>
      <Hero />
      <StartSection />
      <ExploreSection />
      <RecentGallery />
      <ExtensionPromo />
    </>
  );
}
