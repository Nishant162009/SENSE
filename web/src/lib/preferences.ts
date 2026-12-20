import {
  DEFAULT_SETTINGS,
  type Contrast,
  type ExplainMode,
  type Length,
  type MotionPref,
  type Settings,
  type Theme,
  type TextSize,
} from '../context/SettingsContext';
import { PROFILE_IDS, type ProfileId } from './profiles';

const TEXT_SIZES: TextSize[] = ['100', '125', '150', '175'];
const CONTRASTS: Contrast[] = ['standard', 'high'];
const THEMES: Theme[] = ['system', 'light', 'dark'];
const MOTIONS: MotionPref[] = ['system', 'reduce', 'allow'];
const MODES: ExplainMode[] = ['simple', 'detailed', 'steps'];
const LENGTHS: Length[] = ['short', 'medium', 'long'];

const pick = <T extends string>(v: unknown, allowed: T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

/** Turns anything (old saved settings, a hand-edited file, a corrupt value) into valid settings. Unknown keys are dropped. */
export function sanitize(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rate = typeof r.speechRate === 'number' && Number.isFinite(r.speechRate) ? r.speechRate : DEFAULT_SETTINGS.speechRate;
  return {
    textSize: pick(r.textSize, TEXT_SIZES, DEFAULT_SETTINGS.textSize),
    contrast: pick(r.contrast, CONTRASTS, DEFAULT_SETTINGS.contrast),
    theme: pick(r.theme, THEMES, DEFAULT_SETTINGS.theme),
    motion: pick(r.motion, MOTIONS, DEFAULT_SETTINGS.motion),
    mode: pick(r.mode, MODES, DEFAULT_SETTINGS.mode),
    length: pick(r.length, LENGTHS, DEFAULT_SETTINGS.length),
    speechRate: rate >= 0.5 && rate <= 2 ? rate : DEFAULT_SETTINGS.speechRate,
    voice: typeof r.voice === 'string' ? r.voice.slice(0, 300) : '',
    autoRead: r.autoRead === true,
    profile: pick<ProfileId>(r.profile, PROFILE_IDS, DEFAULT_SETTINGS.profile),
  };
}

/** File format shared with the Chrome extension. Only the settings the person chose; nothing about documents or usage. */
export const PREFS_FORMAT = 'sense-preferences';

export function exportPreferences(s: Settings): string {
  return JSON.stringify({ format: PREFS_FORMAT, version: 1, preferences: s }, null, 2);
}

export class PreferencesFileError extends Error {}

export function parsePreferencesFile(text: string): Settings {
  if (text.length > 20_000) throw new PreferencesFileError('That file is too large to be a SENSE preferences file.');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new PreferencesFileError('That file is not a SENSE preferences file.');
  }
  const d = data as { format?: unknown; preferences?: unknown } | null;
  if (!d || d.format !== PREFS_FORMAT || typeof d.preferences !== 'object' || d.preferences === null) {
    throw new PreferencesFileError('That file is not a SENSE preferences file.');
  }
  return sanitize(d.preferences);
}
