/** Helpers for live captions: a transcript is a list of timed segments. Pure functions, easy to test. */
export interface Segment {
  /** Milliseconds from the moment captions were started. */
  start: number;
  end: number;
  text: string;
}

const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, '0');

/** 0:07 or 1:02:09, for the on-screen transcript. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** 00:00:07,250, the SubRip (.srt) time format that video players understand. */
export function srtTime(ms: number): string {
  const t = Math.max(0, Math.round(ms));
  return `${pad(t / 3600000)}:${pad((t % 3600000) / 60000)}:${pad((t % 60000) / 1000)},${pad(t % 1000, 3)}`;
}

/** A SubRip caption file. A caption that would show for under a second is stretched so it can be read. */
export function toSrt(segments: Segment[]): string {
  return segments
    .map((s, i) => {
      const end = Math.max(s.end, s.start + 1200);
      return `${i + 1}\n${srtTime(s.start)} --> ${srtTime(end)}\n${s.text.trim()}\n`;
    })
    .join('\n');
}

/** Plain text with a time before every line. */
export function toText(segments: Segment[], withTimes = true): string {
  return segments.map((s) => (withTimes ? `[${clock(s.start)}] ${s.text.trim()}` : s.text.trim())).join('\n');
}

/** Languages the browser's speech service commonly offers. The browser decides what it really supports. */
export const CAPTION_LANGS: { code: string; label: string }[] = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'mr-IN', label: 'Marathi' },
  { code: 'gu-IN', label: 'Gujarati' },
  { code: 'bn-IN', label: 'Bengali' },
  { code: 'ta-IN', label: 'Tamil' },
  { code: 'te-IN', label: 'Telugu' },
  { code: 'kn-IN', label: 'Kannada' },
];
