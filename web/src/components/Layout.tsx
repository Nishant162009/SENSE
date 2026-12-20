import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Accessibility, Menu, X } from 'lucide-react';
import { LogoMark } from './Art';
import { PreferencesProvider, usePreferencesDialog } from './PreferencesDialog';
import SiteFooter from './SiteFooter';
import DocStatusAnnouncer from './DocStatusAnnouncer';
import { AnnounceProvider } from '../context/AnnounceContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { profileById } from '../lib/profiles';

const link = 'inline-flex min-h-[44px] items-center px-3 font-medium no-underline hover:underline';
const navClass = ({ isActive }: { isActive: boolean }) => `${link} ${isActive ? 'underline decoration-2' : ''}`;

export default function Layout() {
  const { pathname, hash } = useLocation();
  const first = useRef(true);

  // On navigation, move focus to the new page heading so screen-reader and keyboard users land at the top.
  // A link to a section of the homepage (#explore) is handled by the page itself.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (hash) return;
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('main h1')?.focus();
  }, [pathname, hash]);

  return (
    <AnnounceProvider>
    <PreferencesProvider>
      <DocStatusAnnouncer />
      <div className="flex min-h-screen flex-col">
        <a href="#main" className="skip-link no-underline">Skip to main content</a>
        <SiteHeader />
        <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
          <Outlet />
        </main>
        <SiteFooter />
      </div>
    </PreferencesProvider>
    </AnnounceProvider>
  );
}

function SiteHeader() {
  const { open } = usePreferencesDialog();
  const { settings } = useSettings();
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setMenu(false), [pathname]);

  return (
    <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
      <div className="wrap flex flex-wrap items-center gap-x-2 gap-y-1 py-2">
        <Link to="/" className="mr-2 flex items-center gap-3 no-underline sm:mr-6" aria-label="SENSE home. Understand anything. Your way.">
          <LogoMark />
          <span className="display text-3xl leading-none">SENSE</span>
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center">
            <li><Link to={{ pathname: '/', hash: '#explore' }} className={link}>Explore</Link></li>
            <li><NavLink to="/workspace" className={navClass}>Documents</NavLink></li>
            <li><NavLink to="/captions" className={navClass}>Captions</NavLink></li>
            <li><NavLink to="/extension" className={navClass}>Extension</NavLink></li>
          </ul>
        </nav>

        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
          <button type="button" className="btn px-4" onClick={open} aria-haspopup="dialog">
            <Accessibility aria-hidden="true" size={20} />
            <span>Accessibility</span>
            <span className="sr-only">: preferences. Current profile: {profileById(settings.profile).label}</span>
          </button>
          <Account />
          <button
            type="button"
            className="btn px-3 md:hidden"
            aria-expanded={menu}
            aria-controls="mobile-nav"
            onClick={() => setMenu((m) => !m)}
          >
            {menu ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
            <span className="sr-only">{menu ? 'Close menu' : 'Menu'}</span>
          </button>
        </div>

        <nav id="mobile-nav" aria-label="Main (menu)" hidden={!menu} className="w-full md:hidden">
          <ul className="flex flex-col border-t border-line py-2">
            <li><Link to={{ pathname: '/', hash: '#explore' }} className={link}>Explore</Link></li>
            <li><NavLink to="/workspace" className={navClass}>Documents</NavLink></li>
            <li><NavLink to="/captions" className={navClass}>Captions</NavLink></li>
            <li><NavLink to="/extension" className={navClass}>Extension</NavLink></li>
            <li><NavLink to="/settings" className={navClass}>Settings</NavLink></li>
            <li><MobileAccount /></li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

/** Sign in or out inside the phone menu: the header buttons for this are hidden on narrow screens. */
function MobileAccount() {
  const { user, signOut, configured } = useAuth();
  if (!configured) return null;
  if (!user) return <Link to="/login" className={link}>Sign in</Link>;
  return (
    <button type="button" className={`${link} w-full text-left`} onClick={() => void signOut()}>
      Sign out ({user.email})
    </button>
  );
}

function Account() {
  const { user, signOut } = useAuth();
  if (!user) return <Link to="/login" className="btn btn-primary hidden px-5 sm:inline-flex">Sign in</Link>;
  const initials = ((user.email ?? '?').split('@')[0] || '?').slice(0, 2).toUpperCase();
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full bg-sky font-medium text-navy">{initials}</span>
      <span className="sr-only">Signed in as {user.email}</span>
      <button type="button" className="btn hidden px-4 sm:inline-flex" onClick={() => void signOut()}>Sign out</button>
    </div>
  );
}
