import type { Section } from './documents';

export interface Chunk {
  id: number; // 1-based, in document order
  label: string; // e.g. "Sections 3 to 5"
  text: string;
  start: number; // index into the section list
  end: number;
}

const TARGET = 1000;
const MAX_PIECE = 1400;

function labelFor(start: number, end: number): string {
  return start === end ? `Section ${start + 1}` : `Sections ${start + 1} to ${end + 1}`;
}

/** Splits an over-long paragraph at sentence ends so no piece is huge. */
function splitLong(text: string): string[] {
  if (text.length <= MAX_PIECE) return [text];
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  const out: string[] = [];
  let cur = '';
  for (let s of sentences) {
    while (s.length > MAX_PIECE) {
      if (cur) {
        out.push(cur.trim());
        cur = '';
      }
      out.push(s.slice(0, MAX_PIECE).trim());
      s = s.slice(MAX_PIECE);
    }
    if (cur && (cur + s).length > TARGET) {
      out.push(cur.trim());
      cur = '';
    }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export function buildChunks(sections: Section[]): Chunk[] {
  const raw: Omit<Chunk, 'id' | 'label'>[] = [];
  let buf = '';
  let start = -1;
  let end = -1;
  const flush = () => {
    if (buf.trim()) raw.push({ text: buf.trim(), start, end });
    buf = '';
    start = -1;
  };

  sections.forEach((s, i) => {
    for (const piece of s.isHeading ? [s.text] : splitLong(s.text)) {
      if (buf && !s.isHeading && (buf + piece).length > TARGET) flush();
      if (start < 0) start = i;
      end = i;
      buf += (buf ? '\n\n' : '') + piece;
    }
  });
  flush();

  return raw.map((c, i) => ({ ...c, id: i + 1, label: labelFor(c.start, c.end) }));
}

/** One passage for a single selected section (plus its heading if the section before it is one). */
export function sectionChunk(sections: Section[], index: number): Chunk | null {
  const s = sections[index];
  if (!s) return null;
  const prev = index > 0 && sections[index - 1].isHeading ? sections[index - 1].text : '';
  const body = s.text.length > 3800 ? s.text.slice(0, 3800) : s.text;
  const start = prev ? index - 1 : index;
  return { id: 1, label: labelFor(start, index), text: prev ? `${prev}\n\n${body}` : body, start, end: index };
}

const STOP = new Set(
  'the and for are but not you your with that this from have has had was were what when where which who whom how why does did can could would should about into out over than then them they their there these those its is of to in on at as by an or be me my we our us do if so no yes any all some more most such also been being his her him she he'.split(
    ' ',
  ),
);

function terms(s: string): string[] {
  return (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !STOP.has(w));
}

/** Evenly spaced chunks across the document, for overviews and broad questions. */
export function sample(chunks: Chunk[], k: number): Chunk[] {
  if (chunks.length <= k) return chunks;
  const idx = new Set<number>();
  for (let i = 0; i < k; i++) idx.add(Math.round((i * (chunks.length - 1)) / (k - 1)));
  return [...idx].sort((a, b) => a - b).map((i) => chunks[i]);
}

/** Picks the k chunks that best match the question (simple TF-IDF), in document order. */
export function retrieve(chunks: Chunk[], question: string, k = 5): Chunk[] {
  const q = [...new Set(terms(question))];
  if (!q.length || chunks.length <= k) return chunks.length <= k ? chunks : sample(chunks, k);

  const tokenised = chunks.map((c) => terms(c.text));
  const df = new Map<string, number>();
  for (const t of q) df.set(t, tokenised.filter((tokens) => tokens.includes(t)).length);

  const scored = chunks.map((c, i) => {
    const counts = new Map<string, number>();
    tokenised[i].forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
    let score = 0;
    for (const t of q) {
      const tf = counts.get(t) ?? 0;
      if (tf) score += (1 + Math.log(tf)) * Math.log(1 + chunks.length / (df.get(t) || 1));
    }
    return { c, score };
  });

  const best = scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
  if (!best.length) return sample(chunks, k);
  return best.map((x) => x.c).sort((a, b) => a.id - b.id);
}
