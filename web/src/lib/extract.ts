export class ExtractError extends Error {}

export interface PdfItem {
  str: string;
  transform: number[]; // [a, b, c, d, x, y]
  width: number;
  height: number;
}

interface Line {
  text: string;
  y: number;
  h: number; // tallest text piece on the line (a proxy for font size)
}

/**
 * Turns the text pieces of one PDF page into paragraphs.
 * Pieces on the same baseline form a line; a larger-than-usual gap between lines starts a new paragraph.
 */
export function itemsToParagraphs(items: PdfItem[]): string[] {
  const lines: Line[] = [];
  let cur: Line | null = null;
  let prevEnd = 0;
  let prevH = 0;

  for (const it of items) {
    if (!it.str) continue;
    const x = it.transform[4];
    const y = it.transform[5];
    const h = it.height || Math.abs(it.transform[3]) || 10;
    if (cur && Math.abs(y - cur.y) <= Math.max(2, h * 0.5)) {
      const gap = x - prevEnd;
      const needsSpace = gap > h * 0.15 && !cur.text.endsWith(' ') && !it.str.startsWith(' ');
      cur.text += (needsSpace ? ' ' : '') + it.str;
      cur.h = Math.max(cur.h, h);
    } else {
      cur = { text: it.str, y, h };
      lines.push(cur);
    }
    prevEnd = x + (it.width || 0);
    prevH = h;
  }
  void prevH;

  const clean = lines.map((l) => ({ ...l, text: l.text.replace(/\s+/g, ' ').trim() })).filter((l) => l.text);
  if (!clean.length) return [];

  const gaps = clean.slice(1).map((l, i) => Math.abs(clean[i].y - l.y)).filter((g) => g > 0).sort((a, b) => a - b);
  const typical = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;

  // A short line set noticeably larger than the body text is a heading.
  const heights = clean.map((l) => l.h).sort((a, b) => a - b);
  const body = heights[Math.floor(heights.length / 2)];
  const isHeading = (l: Line) => body > 0 && l.h >= body * 1.2 && l.text.length <= 100 && !/[.!?,;:]$/.test(l.text);

  const paragraphs: string[] = [];
  let buf = '';
  clean.forEach((l, i) => {
    if (isHeading(l)) {
      if (buf) paragraphs.push(buf);
      buf = '';
      paragraphs.push(`# ${l.text}`);
      return;
    }
    if (i > 0) {
      const gap = Math.abs(clean[i - 1].y - l.y);
      const newPara = typical > 0 && gap > typical * 1.6;
      if (newPara) {
        paragraphs.push(buf);
        buf = '';
      }
    }
    if (!buf) buf = l.text;
    else if (/[a-z]-$/.test(buf) && /^[a-z]/.test(l.text)) buf = buf.slice(0, -1) + l.text; // re-join hyphenated words
    else buf += ' ' + l.text;
  });
  if (buf) paragraphs.push(buf);
  return paragraphs;
}

async function extractPdf(blob: Blob): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  let pdf;
  try {
    pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  } catch (e) {
    if (e instanceof Error && e.name === 'PasswordException') {
      throw new ExtractError('This PDF is password-protected, so SENSE cannot open it.');
    }
    throw new ExtractError('This PDF could not be opened. It may be damaged.');
  }

  const blocks: string[] = [];
  let letters = 0;
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const items = content.items.filter((i) => 'str' in i) as unknown as PdfItem[];
    const paras = itemsToParagraphs(items);
    if (paras.length) {
      blocks.push(`# Page ${p}`, ...paras);
      letters += paras.join('').length;
    }
  }
  await pdf.destroy();

  if (letters < 40) {
    throw new ExtractError(
      'This PDF has no selectable text. It is probably a scan or made of pictures. Reading scanned pages needs OCR, which SENSE does not have yet.',
    );
  }
  return blocks.join('\n\n');
}

/** Converts mammoth's HTML into text blocks: headings become "# ...", everything else a paragraph. */
export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out: string[] = [];
  const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  // Word files mark their real headings, so a short list item or table row must not be mistaken for one.
  const body = (t: string) => (t.length <= 80 && !/[.!?,;:]$/.test(t) ? `${t}.` : t);

  const walk = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (/^h[1-6]$/.test(tag)) {
      const t = text(el);
      if (t) out.push(`# ${t}`);
    } else if (tag === 'p' || tag === 'li') {
      const t = text(el);
      if (t) out.push(body(t));
    } else if (tag === 'tr') {
      const cells = [...el.children].map(text).filter(Boolean);
      if (cells.length) out.push(body(cells.join('; ')));
    } else {
      [...el.children].forEach(walk);
    }
  };
  [...doc.body.children].forEach(walk);
  return out.join('\n\n');
}

async function extractDocx(blob: Blob): Promise<string> {
  let html: string;
  try {
    const mammoth = await import('mammoth');
    const api = (mammoth as unknown as { default?: typeof mammoth }).default ?? mammoth;
    html = (await api.convertToHtml({ arrayBuffer: await blob.arrayBuffer() })).value;
  } catch {
    throw new ExtractError('This Word file could not be opened. It may be damaged, protected, or an old .doc file renamed to .docx.');
  }
  const text = htmlToText(html);
  if (text.replace(/#/g, '').trim().length < 5) throw new ExtractError('This Word file has no readable text.');
  return text;
}

export async function extractText(blob: Blob, kind: 'pdf' | 'docx'): Promise<string> {
  return kind === 'pdf' ? extractPdf(blob) : extractDocx(blob);
}
