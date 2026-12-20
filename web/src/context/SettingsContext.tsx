import { sanitize } from '../lib/preferences';
import { profileById, type ProfileId } from '../lib/profiles';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type TextSize = '100' | '125' | '150' | '175';
export type Contrast = 'standard' | 'high';
export type MotionPref = 'system' | 'reduce' | 'allow';
export type ExplainMode = 'simple' | 'detailed' | 'steps';
export type Theme = 'system' | 'light' | 'dark';
export type Length = 'short' | 'medium' | 'long';

export interface Settings {
  textSize: TextSize;
  contrast: Contrast;
  theme: Theme;
  motion: MotionPref;
  mode: ExplainMode;
  length: Length;
  speechRate: number;
  /** voiceURI of the chosen reading voice; empty means the browser default. */
  voice: string;
  /** Read each new answer aloud as soon as it arrives. Off unless the person turns it on. */
  autoRead: boolean;
  /** Which experience profile the person picked. A starting point only: every setting stays editable. */
  profile: ProfileId;
}

export const DEFAULT_SETTINGS: Settings = {
  textSize: '100',
  contrast: 'standard',
  theme: 'system',
  motion: 'system',
  mode: 'simple',
  length: 'medium',
  speechRate: 1,
  voice: '',
  autoRead: false,
  profile: 'standard',
};

const KEY = 'sense:settings';

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? sanitize(JSON.parse(raw)) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface SettingsApi {
  settings: Settings;
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  reset: () => void;
  /** Replace everything at once, for example from an imported preferences file. */
  replace: (next: Settings) => void;
  /** Picks a profile and applies its preset settings. */
  applyProfile: (id: ProfileId) => void;
  /** True when the dark theme is showing (chosen, or following the device). */
  isDark: boolean;
}

const Ctx = createContext<SettingsApi | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);

  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = `${settings.textSize}%`;
    root.dataset.contrast = settings.contrast;
    root.dataset.motion = settings.motion;
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* Storage blocked: settings still apply for this session. */
    }
  }, [settings]);

  const [sysDark, setSysDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setSysDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const isDark = settings.theme === 'dark' || (settings.theme === 'system' && sysDark);
  useEffect(() => {
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  }, [isDark]);

  const update = useCallback<SettingsApi['update']>((key, value) => {
    setSettings((s) => ({ ...s, [key]: value }));
  }, []);
  const reset = useCallback(() => setSettings(DEFAULT_SETTINGS), []);

  const replace = useCallback((next: Settings) => setSettings(sanitize(next)), []);

  const applyProfile = useCallback((id: ProfileId) => {
    setSettings((s) => ({ ...s, ...profileById(id).preset, profile: id }));
  }, []);

  const api = useMemo(
    () => ({ settings, update, reset, replace, applyProfile, isDark }),
    [settings, update, reset, replace, applyProfile, isDark],
  );
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useSettings(): SettingsApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSettings must be used inside SettingsProvider');
  return v;
}
