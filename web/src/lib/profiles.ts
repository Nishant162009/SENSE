import type { Settings } from '../context/SettingsContext';

export type ProfileId = 'standard' | 'visual' | 'hearing' | 'text';
export const PROFILE_IDS: ProfileId[] = ['standard', 'visual', 'hearing', 'text'];

export interface Profile {
  id: ProfileId;
  label: string;
  /** One line, shown next to the choice. */
  summary: string;
  /** Exactly what choosing it changes, in plain words. */
  changes: string[];
  /** Settings it sets. Everything else is left as the person had it, and every setting stays editable. */
  preset: Partial<Settings>;
}

export const PROFILES: Profile[] = [
  {
    id: 'standard',
    label: 'Standard experience',
    summary: 'SENSE as it comes. Audio is there when you ask for it.',
    changes: ['Normal text size', 'The audio bar is always visible', 'Nothing is read aloud unless you press Read aloud'],
    preset: { textSize: '100', autoRead: false, motion: 'system', length: 'medium' },
  },
  {
    id: 'visual',
    label: 'Visual impairment',
    summary: 'Larger text, and new answers are read aloud for you.',
    changes: ['Larger text (150%)', 'New answers and image descriptions are read aloud automatically',
      'SENSE asks if you want to ask questions by voice. It asks your permission first, and you can say no', 'If you use a screen reader, turn automatic reading off in Settings so the two voices do not overlap'],
    preset: { textSize: '150', autoRead: true },
  },
  {
    id: 'hearing',
    label: 'Hearing impairment',
    summary: 'No audio anywhere. Everything is text, short and simple.',
    changes: ['All audio controls and Read aloud buttons are hidden', 'Short answers in simple words', 'Nothing ever plays sound', 'Live captions turn speech around you into large text (Captions in the menu)'],
    preset: { autoRead: false, mode: 'simple', length: 'short' },
  },
  {
    id: 'text',
    label: 'Text-first, no automatic audio',
    summary: 'A quiet, text-focused screen. Audio appears only when you ask.',
    changes: ['The audio bar stays hidden until you press Read aloud', 'Nothing is ever read aloud automatically', 'Animation is reduced'],
    preset: { autoRead: false, motion: 'reduce' },
  },
];

export const profileById = (id: ProfileId): Profile => PROFILES.find((p) => p.id === id) ?? PROFILES[0];
