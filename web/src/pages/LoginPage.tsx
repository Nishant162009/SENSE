import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAuth } from '../context/AuthContext';
import { configProblem, supabase, supabaseHost } from '../lib/supabase';

function friendly(m: string, signUp: boolean): string {
  if (/invalid login/i.test(m)) return 'That email and password do not match. If you just created this account, confirm your email first.';
  if (/not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox for the link, then sign in.';
  if (/already registered|already been registered/i.test(m)) return 'That email already has an account. Choose "I already have an account".';
  if (/rate limit|too many/i.test(m)) return 'Too many attempts. Wait a few minutes and try again.';
  if (/fetch|network|failed to/i.test(m)) return `Could not reach Supabase${supabaseHost ? ` (${supabaseHost})` : ''}. Check VITE_SUPABASE_URL in web/.env and your internet connection.`;
  if (/password/i.test(m) && signUp) return m;
  return m;
}

export default function LoginPage() {
  const { configured, user, signOut } = useAuth();
  const navigate = useNavigate();
  const [signUp, setSignUp] = useState(false);
  usePageTitle(signUp ? 'Create account' : 'Sign in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setError('');
    setInfo('');
    let res;
    try {
      const creds = { email: email.trim(), password };
      res = signUp ? await supabase.auth.signUp(creds) : await supabase.auth.signInWithPassword(creds);
    } catch (err) {
      setBusy(false);
      return setError(friendly(err instanceof Error ? err.message : 'Failed to fetch', signUp));
    }
    setBusy(false);
    if (res.error) return setError(friendly(res.error.message, signUp));
    if (signUp && !res.data.session) return setInfo('Account created. Check your email for a confirmation link, then sign in.');
    navigate('/');
  };

  const reset = async () => {
    if (!supabase) return;
    if (!email) return setError('Type your email first, then choose Forgot password.');
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    setError(err?.message ?? '');
    if (!err) setInfo('If that email has an account, a reset link is on its way.');
  };

  return (
    <div className="wrap py-12">
    <div className="mx-auto max-w-md">
      <h1 tabIndex={-1} className="display text-5xl">{signUp ? 'Create your account' : 'Sign in'}</h1>
      <p className="mt-3 text-muted">An account is optional. SENSE works without one, and your documents stay in this browser either way.</p>

      {!configured && (
        <p role="status" className="mt-6 break-words rounded-xl border border-ctl p-4">
          {configProblem || 'Sign-in is not set up yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to web/.env, then stop and restart the web app (npm run dev).'}
        </p>
      )}
      {configured && <p className="mt-4 break-words text-sm text-muted">Connected to {supabaseHost}.</p>}

      {user ? (
        <div className="mt-6">
          <p>You are signed in as <strong>{user.email}</strong>.</p>
          <button type="button" className="btn mt-4" onClick={() => void signOut()}>Sign out</button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="mb-1 block font-semibold">Email</label>
            <input id="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!configured} />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block font-semibold">Password</label>
            <input id="password" type="password" autoComplete={signUp ? 'new-password' : 'current-password'} required minLength={6} className="field" value={password} onChange={(e) => setPassword(e.target.value)} disabled={!configured} aria-describedby="pw-hint" />
            <p id="pw-hint" className="mt-1 text-sm text-muted">At least 6 characters.</p>
          </div>
          <div role="alert">{error && <p className="rounded-xl border border-ctl p-3">{error}</p>}</div>
          <div role="status">{info && <p className="rounded-xl border border-ctl p-3">{info}</p>}</div>
          <button type="submit" className="btn btn-primary w-full" disabled={!configured} aria-disabled={busy}>
            {busy ? 'Please wait…' : signUp ? 'Create account' : 'Sign in'}
          </button>
          <div className="flex flex-wrap justify-between gap-3">
            <button type="button" className="btn btn-quiet px-1" onClick={() => { setSignUp(!signUp); setError(''); setInfo(''); }}>
              {signUp ? 'I already have an account' : 'Create an account'}
            </button>
            {!signUp && <button type="button" className="btn btn-quiet px-1" disabled={!configured} onClick={() => void reset()}>Forgot password</button>}
          </div>
        </form>
      )}
      <p className="mt-6"><Link to="/">Continue without an account</Link></p>
    </div>
    </div>
  );
}
