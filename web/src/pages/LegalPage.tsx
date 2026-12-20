import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import ClearDataButton from '../components/ClearDataButton';
import { CONTACT_EMAIL, POLICY_UPDATED } from '../lib/site';

type Page = 'privacy' | 'cookies' | 'terms' | 'accessibility';
type Block = { h: string; p?: string[]; ul?: string[] };

const contact = CONTACT_EMAIL ? `Contact the team at ${CONTACT_EMAIL}.` : 'Contact details have not been published yet. The team must add them before this site goes public.';
const proto = 'SENSE is a prototype built for the ATLAS Hackathon 2026. These words describe how it works today, are written in plain language, and have not been reviewed by a lawyer.';

const PAGES: Record<Page, { title: string; intro: string; blocks: Block[] }> = {
  privacy: {
    title: 'Privacy',
    intro: proto,
    blocks: [
      { h: 'What stays on your device', ul: ['Your uploaded documents, saved in your browser only.', 'Your settings and your permission choices.', 'Your sign-in, if you choose to sign in.'] },
      { h: 'What is sent when you ask', p: ['When you ask a question, simplify text or describe an image, SENSE sends your question, the few passages of your document that match it (or the one image you chose), and your style settings to the SENSE server. The server passes them to the Adaption AI service to get an answer.', 'The server does not save your questions or documents. It keeps a count of how many AI calls were made, and a short-lived memory of answers while it is running. Its logs record errors and status codes, not your content.', 'SENSE asks your permission before the first time anything is sent. How Adaption handles data is described by Adaption.'] },
      { h: 'Your voice', p: ['Voice input is optional. SENSE asks before using the microphone and listens only after you press a speak button. SENSE does not record or keep your voice. In Chrome and Edge, the browser itself sends your speech to an online speech service run by the browser maker. Reading aloud uses your browser’s voices.'] },
      { h: 'Accounts', p: ['An account is optional. If you sign in, your email address and password are handled by Supabase, our sign-in provider. SENSE does not see your password. If the server asks for it, your sign-in token is sent to the SENSE server to check that you are signed in.'] },
      { h: 'The Chrome extension', p: ['The extension runs only when you ask, on the page you use it on. It sends only the text you selected or the one image you chose. It does not send the page address or title, and it does not read your browsing history or other tabs.'] },
      { h: 'Other companies involved', ul: ['Adaption: the AI service that writes answers.', 'Supabase: sign-in, only if you sign in.', 'Your browser maker: speech recognition, only if you use voice input.', 'The company that hosts the SENSE website and server.'] },
      { h: 'Your choices', ul: ['Say no when SENSE asks for the microphone or to send something to the AI. You can still read, listen and type.', 'Change or take back your choices in Settings, under Privacy and permissions.', 'Delete any document, or everything SENSE keeps on this device, using the button below.'] },
      { h: 'Contact', p: [contact] },
    ],
  },
  cookies: {
    title: 'Cookies and storage',
    intro: 'SENSE does not use advertising, analytics or tracking cookies, and it does not set cookies of its own. It does save a few things in your browser so the app can work.',
    blocks: [
      { h: 'What SENSE saves in your browser', ul: ['Your documents (IndexedDB). Needed so your files are still there next time.', 'Your settings: theme, text size, profile and reading speed (local storage).', 'Your permission choices for the microphone and AI (local storage).', 'Your sign-in session, only if you sign in (local storage, by Supabase).'] },
      { h: 'Why there is no cookie banner', p: ['Everything above is needed for SENSE to work as you asked, and none of it is used for tracking or advertising, so there is nothing to opt in to. If that changes, SENSE will ask first.'] },
      { h: 'Fonts', p: ['Fonts are served with the website itself, not from another company.'] },
      { h: 'Removing it', p: ['You can delete saved documents from the Documents page, or remove everything with the button below. You can also clear this site’s data in your browser settings.'] },
    ],
  },
  terms: {
    title: 'Terms of use',
    intro: proto,
    blocks: [
      { h: 'Using SENSE', ul: ['SENSE helps you read, hear and understand documents, images and web pages.', 'Only add content you have the right to use. Do not add anything unlawful or harmful.', 'Do not misuse the service, try to break it, or use it to overload the AI service.'] },
      { h: 'AI answers can be wrong', p: ['Answers and image descriptions are written by an AI model and can be wrong or incomplete. SENSE labels what comes from your document and what it adds itself, but you should check anything important against the original. Do not rely on SENSE for medical, legal, safety or financial decisions, or for exams where outside help is not allowed.'] },
      { h: 'Your content', p: ['Your documents stay yours. You allow SENSE to process the parts you ask about, as described in the Privacy page, only to give you an answer.'] },
      { h: 'No guarantees', p: ['SENSE is an early prototype provided as it is, with no promise that it will always work or be available. To the extent the law allows, the team is not responsible for losses from using it. Nothing here limits rights you have by law.'] },
      { h: 'Changes and contact', p: ['These terms may change as SENSE develops. The date below shows the latest version. The place whose law applies has not been set yet. ' + contact] },
    ],
  },
  accessibility: {
    title: 'Accessibility statement',
    intro: 'SENSE exists to make content easier to access, so we hold it to a high standard and tell you plainly where it falls short. We aim to meet WCAG 2.1 AA.',
    blocks: [
      { h: 'What SENSE offers', ul: ['Works with a keyboard, with a skip link, visible focus and a logical order.', 'Labelled controls and page landmarks for screen readers, and announcements when files are added, read or answered.', 'Light, dark and high-contrast themes, and text size up to 175%.', 'Reduced motion.', 'Read aloud with pause, resume, stop and speed.', 'Live captions in several Indian and English languages, with adjustable size, full-screen view and a saved transcript.', 'A written caption of each sentence while SENSE reads aloud.', 'Optional voice input, with permission asked first.', 'Experience profiles, including visual impairment, hearing impairment and text-first.', 'Image descriptions that separate what is visible from what it likely means, and say when something is unclear.'] },
      { h: 'How it has been checked', p: ['Automated checks (axe-core) found no WCAG 2 A or AA problems on the main pages in light, dark and high-contrast themes, and scripted keyboard journeys passed in a test browser.'] },
      { h: 'What has not been checked yet', ul: ['Real screen readers: NVDA, JAWS, VoiceOver and TalkBack.', 'Real phones and tablets.', 'Testing by people with disabilities.'] },
      { h: 'Known gaps', ul: ['Live captions turn speech heard by the microphone into large text, with a downloadable transcript and .srt file. They cannot yet caption an uploaded audio or video file directly; play it aloud near the microphone instead. Captions can contain mistakes with noise, accents or technical words.', 'Text is available everywhere in the app, and the hearing profile turns audio off.', 'Scanned PDFs and photos of text cannot be read yet because there is no text recognition.', 'AI image descriptions can be wrong.', 'Voice input works only in browsers that support it, mainly Chrome and Edge.', 'The Chrome extension works in Chrome only.'] },
      { h: 'Tell us about a problem', p: ['If something is hard to use, please tell us what you were trying to do. ' + contact] },
    ],
  },
};

export default function LegalPage({ page }: { page: Page }) {
  const d = PAGES[page];
  usePageTitle(d.title);
  return (
    <div className="wrap py-12">
      <div className="max-w-prose">
        <h1 tabIndex={-1} className="display text-5xl">{d.title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated {POLICY_UPDATED}</p>
        <p className="mt-4 text-muted">{d.intro}</p>
        {d.blocks.map((b) => (
          <section key={b.h} className="mt-8">
            <h2 className="text-xl font-semibold">{b.h}</h2>
            {b.p?.map((t) => <p key={t} className="mt-2">{t}</p>)}
            {b.ul && <ul className="mt-2 list-disc space-y-1 pl-6">{b.ul.map((t) => <li key={t}>{t}</li>)}</ul>}
          </section>
        ))}
        {(page === 'privacy' || page === 'cookies') && (
          <div className="mt-8 space-y-3">
            <ClearDataButton />
            <p className="text-sm text-muted">See your microphone and AI choices in <Link to="/settings">Settings</Link>.</p>
          </div>
        )}
        <p className="mt-10 flex flex-wrap gap-x-6 text-sm">
          {page !== 'privacy' && <Link to="/privacy">Privacy</Link>}
          {page !== 'cookies' && <Link to="/cookies">Cookies and storage</Link>}
          {page !== 'terms' && <Link to="/terms">Terms of use</Link>}
          {page !== 'accessibility' && <Link to="/accessibility-statement">Accessibility statement</Link>}
        </p>
      </div>
    </div>
  );
}
