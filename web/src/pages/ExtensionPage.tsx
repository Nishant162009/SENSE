import { useEffect, useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAnnounce } from '../context/AnnounceContext';

interface Info {
  version: string;
  bytes: number;
  server: string | null;
}

const ZIP = '/downloads/sense-extension.zip';

export default function ExtensionPage() {
  usePageTitle('Browser extension');
  const announce = useAnnounce();
  // undefined = checking, null = not available on this site, otherwise details
  const [info, setInfo] = useState<Info | null | undefined>(undefined);

  useEffect(() => {
    fetch('/downloads/extension-info.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('missing'))))
      .then((d: Info) => setInfo(typeof d.version === 'string' ? d : null))
      .catch(() => setInfo(null));
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText('chrome://extensions');
      announce('Copied chrome://extensions. Paste it into the Chrome address bar.');
    } catch {
      announce('Could not copy. Type chrome://extensions into the Chrome address bar.');
    }
  };

  return (
    <div className="wrap py-12">
      <div className="max-w-prose [overflow-wrap:anywhere]">
        <h1 tabIndex={-1} className="display text-5xl">Browser extension</h1>
        <p className="mt-3 text-muted">
          The SENSE extension explains, simplifies and reads aloud the text and images you choose on a web page. It runs only when you ask, and only on the page you use it on.
        </p>

        <section aria-labelledby="dl-h" className="mt-8 rounded-2xl border border-line bg-surface p-6">
          <h2 id="dl-h" className="text-xl font-semibold">Download for Chrome</h2>
          {info === null ? (
            <p role="status" className="mt-3">The download is not available on this site yet. If you have the SENSE project, run <code>npm run pack:extension</code> in the web folder.</p>
          ) : (
            <>
              <p className="mt-2 text-muted">
                For Chrome on a computer.{info ? ` Version ${info.version}, ${Math.max(1, Math.round(info.bytes / 1024))} KB.` : ''} Other browsers built on Chromium, such as Edge, may work but are untested.
              </p>
              <a href={ZIP} download="sense-extension.zip" className="btn btn-primary mt-4 no-underline">
                <Download aria-hidden="true" size={20} /> Download extension (.zip)
              </a>
            </>
          )}
        </section>

        <h2 className="mt-10 text-xl font-semibold">Install it in four steps</h2>
        <p className="mt-2 text-muted">Chrome does not install extensions from a downloaded file in one click. These steps take about a minute.</p>
        <ol className="mt-4 list-decimal space-y-3 pl-6">
          <li>Download the file above and unzip it. On Windows, right-click it and choose Extract All. You get a folder with a file named manifest.json inside.</li>
          <li>
            In Chrome, open the address chrome://extensions and turn on Developer mode at the top right.{' '}
            <button type="button" className="btn btn-quiet min-h-[36px] px-2 py-1" onClick={() => void copy()}>
              <Copy aria-hidden="true" size={16} /> Copy address
            </button>
            <span className="block text-sm text-muted">Websites cannot open this page for you, so copy it and paste it into the address bar.</span>
          </li>
          <li>Choose Load unpacked, then select the unzipped folder that holds manifest.json.</li>
          <li>Open the puzzle-piece menu in Chrome and pin SENSE.</li>
        </ol>

        <h2 className="mt-10 text-xl font-semibold">Using it</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>Select text on any page and press Alt+Shift+S, or right-click and choose Explain selected text with SENSE.</li>
          <li>Press Alt+Shift+I to list the images on a page and have one described. You can also right-click an image.</li>
          <li>You can change the shortcuts at chrome://extensions/shortcuts.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold">The SENSE server</h2>
        <p className="mt-2">
          {info?.server
            ? `This download is already set to use ${info.server}.`
            : 'This download is set to use a SENSE server on your own computer (http://localhost:8787), so keep the server running. If your server is somewhere else, open the SENSE popup, choose Settings, and change the server address.'}
        </p>

        <h2 className="mt-10 text-xl font-semibold">What it can access</h2>
        <p className="mt-2 text-muted">
          Only the page you use it on, and only after you ask. It sends just the text you selected or the one image you chose. It does not read your browsing history, the page address or other tabs.
        </p>
        <p className="mt-6 text-sm text-muted">
          This download is for testing. A one-click install needs the extension to be published in the Chrome Web Store, which has a one-time fee.
        </p>
      </div>
    </div>
  );
}
