import { Link } from 'react-router-dom';
import { LogoMark } from './Art';
import { usePreferencesDialog } from './PreferencesDialog';
import { useAuth } from '../context/AuthContext';
import { useSettings, type TextSize } from '../context/SettingsContext';
import { useServerStatus } from '../hooks/useServerStatus';

const SIZES: TextSize[] = ['100', '125', '150', '175'];
const SIZE_NAME: Record<TextSize, string> = { '100': 'Standard', '125': 'Large', '150': 'Larger', '175': 'Largest' };

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span id={`sw-${label.replace(/\s+/g, "-")}`}>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`sw-${label.replace(/\s+/g, "-")}`}
        onClick={() => onChange(!checked)}
        className="relative h-8 w-14 shrink-0 rounded-full border border-[var(--band-muted)] transition-colors"
        style={{ background: checked ? '#f6e7a8' : 'transparent' }}
      >
        <span
          aria-hidden="true"
          className="absolute top-1 h-5 w-5 rounded-full transition-all"
          style={{ left: checked ? '1.75rem' : '0.25rem', background: checked ? '#172b49' : 'var(--band-ink)' }}
        />
      </button>
    </div>
  );
}

export default function SiteFooter() {
  const { open } = usePreferencesDialog();
  const { settings, update, isDark } = useSettings();
  const { user, signOut } = useAuth();
  const { status } = useServerStatus();
  const i = SIZES.indexOf(settings.textSize);

  const statusText =
    status.state === 'checking'
      ? 'Checking the SENSE server…'
      : status.state === 'offline'
        ? 'The SENSE server is not running.'
        : status.aiConfigured
          ? 'The SENSE server is running.'
          : 'The server is running, but no AI key is set.';

  return (
    <footer className="band">
      <div className="wrap grid gap-12 py-14 lg:grid-cols-[1.3fr_1fr_1.1fr]">
        <div>
          <div className="flex items-center gap-3">
            <LogoMark size={44} />
            <span className="display text-4xl leading-none">SENSE</span>
          </div>
          <p className="display mt-6 max-w-sm text-3xl leading-tight">Understand anything. <span className="italic">Your way.</span></p>
          <p className="muted mt-6 max-w-sm text-sm">
            Built for the ATLAS Hackathon 2026, track TC3 Accessible Everything. An early prototype. Your documents stay in this browser. Only what you ask about is sent for AI answers.
          </p>
        </div>

        <nav aria-label="Footer">
          <h2 className="eyebrow muted">Explore</h2>
          <ul className="mt-4 space-y-1">
            <li><Link to="/" className="inline-flex min-h-[44px] items-center">Home</Link></li>
            <li><Link to={{ pathname: '/', hash: '#explore' }} className="inline-flex min-h-[44px] items-center">What SENSE can do</Link></li>
            <li><Link to="/workspace" className="inline-flex min-h-[44px] items-center">Documents</Link></li>
            <li><Link to="/extension" className="inline-flex min-h-[44px] items-center">Chrome extension</Link></li>
            <li><Link to="/settings" className="inline-flex min-h-[44px] items-center">Settings</Link></li>
            <li>
              {user ? (
                <button type="button" className="inline-flex min-h-[44px] items-center underline underline-offset-4" onClick={() => void signOut()}>Sign out</button>
              ) : (
                <Link to="/login" className="inline-flex min-h-[44px] items-center">Sign in</Link>
              )}
            </li>
          </ul>
        </nav>

        <section aria-labelledby="foot-a11y">
          <h2 id="foot-a11y" className="eyebrow muted">Accessibility</h2>
          <div className="mt-4 space-y-4">
            <Switch label="Dark theme" checked={isDark} onChange={(v) => update('theme', v ? 'dark' : 'light')} />
            <Switch label="High contrast" checked={settings.contrast === 'high'} onChange={(v) => update('contrast', v ? 'high' : 'standard')} />
            <div className="flex items-center justify-between gap-4">
              <span>Text size</span>
              <span className="flex items-center gap-2">
                <button type="button" className="btn-light min-w-[44px] px-3" disabled={i <= 0} onClick={() => update('textSize', SIZES[i - 1])} aria-label="Smaller text">A−</button>
                <button type="button" className="btn-light min-w-[44px] px-3" disabled={i >= SIZES.length - 1} onClick={() => update('textSize', SIZES[i + 1])} aria-label="Larger text">A+</button>
              </span>
            </div>
            <p role="status" className="muted text-sm">Text size: {SIZE_NAME[settings.textSize]}</p>
            <button type="button" className="btn-light w-full sm:w-auto" onClick={open} aria-haspopup="dialog">Choose an experience profile</button>
          </div>
        </section>
      </div>
      <div className="border-t border-[color-mix(in_srgb,var(--band-ink)_20%,transparent)]">
        <div className="wrap muted flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-3 text-sm">
          <p role="status">{statusText}</p>
          <nav aria-label="Legal">
            <ul className="flex flex-wrap gap-x-6">
              {[['/privacy', 'Privacy'], ['/cookies', 'Cookies and storage'], ['/terms', 'Terms of use'], ['/accessibility-statement', 'Accessibility statement']].map(([to, label]) => (
                <li key={to}><Link to={to} className="inline-flex min-h-[44px] items-center">{label}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
