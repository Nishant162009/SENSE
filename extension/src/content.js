// SENSE content script. Injected only when the person invokes SENSE on this tab.
// It reads ONLY: the text the person selected, or one image the person chose.
// It never reads other page content, never sends the page address, and keeps nothing after the panel closes.
(() => {
  if (window.__senseLoaded) return;
  window.__senseLoaded = true;

  const DEFAULTS = { mode: 'simple', length: 'medium', rate: 1, textSize: 'normal', contrast: 'normal' };
  const MAX_CHUNK = 4000; // the server accepts passages up to 4000 characters
  const MAX_CHUNKS = 3;
  const MAX_IMAGES = 40;
  const MAX_SIDE = 1280;
  const SCALE = { normal: 1, large: 1.25, xlarge: 1.5 };

  const HEADINGS = {
    document: 'From the selected text',
    added: 'Added by SENSE (not from the page)',
    unlabeled: 'Answer',
    seen: 'What I can see',
    labels: 'Text and labels in the image',
    meaning: 'What it likely means (SENSE’s interpretation)',
    unsure: 'What I am not sure about',
    answer: 'Answer',
  };
  const MODE_LABELS = { simple: 'Simple', detailed: 'Detailed', steps: 'Step by step' };
  const LENGTH_LABELS = { short: 'Short', medium: 'Medium', long: 'Long' };

  let settings = { ...DEFAULTS };
  let host = null;
  let root = null; // shadow root
  let panel = null;
  let bodyEl = null;
  let statusEl = null;
  let previousFocus = null;
  let busy = false;
  let view = null; // { kind: 'text' | 'images' | 'image', ... }
  let audio = {};

  // ---------- Helpers ----------

  function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
    return el;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));

  const STALE = 'SENSE was reloaded or updated, so this page lost its connection to it. Refresh the page, then try again.';
  // Never throws: a reloaded extension leaves old panels on open pages, and their chrome.* calls fail with "Extension context invalidated".
  async function send(message) {
    try {
      return await chrome.runtime.sendMessage(message);
    } catch (e) {
      return { ok: false, error: /context invalidated|Receiving end/i.test(String(e?.message)) ? STALE : String(e?.message || e) };
    }
  }
  const api = (path, body) => send({ type: 'sense:api', path, body });

  async function loadSettings() {
    try {
      settings = { ...DEFAULTS, ...(await chrome.storage.local.get(Object.keys(DEFAULTS))) };
    } catch {
      settings = { ...DEFAULTS };
    }
  }
  const saveSetting = (k, v) => {
    settings[k] = v;
    try {
      chrome.storage.local.set({ [k]: v }).catch(() => {});
    } catch {
      /* extension was reloaded; the setting stays for this panel only */
    }
  };

  function say(msg) {
    if (statusEl) statusEl.textContent = msg;
  }

  // ---------- Text preparation ----------

  function normalize(text) {
    return String(text || '').replace(/\r/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function splitChunks(text) {
    const chunks = [];
    let rest = text;
    while (rest && chunks.length < MAX_CHUNKS) {
      if (rest.length <= MAX_CHUNK) {
        chunks.push(rest);
        rest = '';
        break;
      }
      const slice = rest.slice(0, MAX_CHUNK);
      let cut = Math.max(slice.lastIndexOf('\n\n'), slice.lastIndexOf('. '), slice.lastIndexOf('\n'));
      if (cut < MAX_CHUNK * 0.5) cut = slice.lastIndexOf(' ');
      if (cut < MAX_CHUNK * 0.5) cut = MAX_CHUNK;
      chunks.push(rest.slice(0, cut + 1).trim());
      rest = rest.slice(cut + 1).trim();
    }
    return { chunks: chunks.map((t, i) => ({ id: i + 1, label: chunks.length > 1 ? `Selected text, part ${i + 1}` : 'Selected text', text: t })), cutOff: Boolean(rest) };
  }

  // ---------- Panel shell ----------

  const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.panel {
  --bg:#ffffff; --ink:#0d1b2a; --muted:#41506a; --line:#bfc9d6; --accent:#0b5a63; --accent-ink:#ffffff; --tint:#e3eef0; --focus:#1747d6; --danger:#8a1c1c;
  position: fixed; top: 12px; right: 12px; bottom: 12px; width: min(440px, calc(100vw - 24px)); z-index: 2147483647;
  display: flex; flex-direction: column; background: var(--bg); color: var(--ink); border: 3px solid var(--ink); border-radius: 12px;
  font: 400 calc(16px * var(--scale, 1))/1.5 "Atkinson Hyperlegible", system-ui, -apple-system, "Segoe UI", sans-serif;
  box-shadow: 0 8px 32px rgba(0,0,0,.35);
}
.panel[data-contrast="high"] { --bg:#000; --ink:#fff; --muted:#e8e8e8; --line:#fff; --accent:#ffe14d; --accent-ink:#000; --tint:#1c1c1c; --focus:#ffe14d; --danger:#ff9a9a; }
:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
header { display:flex; align-items:center; justify-content:space-between; gap:8px; padding: 10px 14px; border-bottom: 2px solid var(--line); }
h2 { margin:0; font-size: 1.25em; }
h3 { margin: 0 0 6px; font-size: 1.1em; }
h4 { margin: 0 0 4px; font-size: 1em; }
.content { flex:1; overflow:auto; padding: 12px 14px; }
.sr-status { padding: 4px 14px; min-height: 1.6em; color: var(--muted); font-size: .9em; border-top: 1px solid var(--line); }
button, select, input { font: inherit; color: var(--ink); }
button { min-height: 44px; padding: 6px 12px; border: 2px solid var(--ink); border-radius: 8px; background: var(--bg); font-weight: 700; cursor: pointer; }
button:hover:not(:disabled) { background: var(--tint); }
button:disabled { opacity: .55; cursor: not-allowed; }
button.primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
button.primary:hover:not(:disabled) { background: var(--accent); text-decoration: underline; }
select, input[type=text] { min-height: 44px; padding: 6px 10px; border: 2px solid var(--ink); border-radius: 8px; background: var(--bg); width: 100%; }
label { display:block; font-weight: 700; margin-bottom: 2px; }
.row { display:flex; flex-wrap:wrap; gap:8px; margin: 8px 0; }
.row > * { flex: 1 1 130px; }
.field { flex: 1 1 130px; }
.excerpt { margin: 4px 0 8px; padding: 8px 10px; background: var(--tint); border-radius: 8px; max-height: 7em; overflow:auto; white-space: pre-wrap; overflow-wrap: anywhere; }
.note { color: var(--muted); font-size: .9em; margin: 4px 0; }
.result { margin-top: 14px; padding-top: 10px; border-top: 2px solid var(--line); }
.result h3:focus { outline-offset: 4px; }
.part { margin: 10px 0; padding: 8px 10px; border-left: 5px solid var(--accent); background: var(--tint); border-radius: 4px; }
.part.added { border-left-style: dashed; }
.part .txt { white-space: pre-wrap; overflow-wrap: anywhere; }
.error { padding: 8px 10px; border: 2px solid var(--danger); border-radius: 8px; color: var(--danger); font-weight: 700; overflow-wrap: anywhere; }
ul.imgs { list-style:none; margin:0; padding:0; display:grid; gap:8px; }
ul.imgs button { width:100%; text-align:left; }
.audio { padding: 8px 14px; border-top: 2px solid var(--line); display:flex; flex-wrap:wrap; gap:8px; align-items:flex-end; }
.audio .field { flex: 1 1 110px; }
@media (max-width: 480px) { .panel { top:6px; right:6px; bottom:6px; width: calc(100vw - 12px); } }
`;

  function ensurePanel() {
    if (host && host.isConnected) return;
    host = h('div', { id: 'sense-extension-root' });
    root = host.attachShadow({ mode: 'open' });
    statusEl = h('div', { class: 'sr-status', role: 'status', 'aria-live': 'polite' });
    bodyEl = h('div', { class: 'content', tabindex: '0', role: 'region', 'aria-label': 'SENSE content' });
    audio = buildAudioBar();
    const closeBtn = h('button', { type: 'button', 'aria-label': 'Close SENSE', onclick: closePanel, text: 'Close' });
    panel = h(
      'div',
      { class: 'panel', role: 'dialog', 'aria-label': 'SENSE assistant', tabindex: '-1', onkeydown: onPanelKey },
      h('header', {}, h('h2', { text: 'SENSE' }), closeBtn),
      bodyEl,
      statusEl,
      audio.el,
    );
    root.append(h('style', { text: CSS }), panel);
    document.documentElement.append(host);
    applyLook();
  }

  function applyLook() {
    if (!panel) return;
    panel.style.setProperty('--scale', String(SCALE[settings.textSize] ?? 1));
    if (settings.contrast === 'high') panel.setAttribute('data-contrast', 'high');
    else panel.removeAttribute('data-contrast');
  }

  function closePanel() {
    stopSpeech();
    host?.remove();
    host = root = panel = bodyEl = statusEl = null;
    view = null;
    busy = false;
    if (previousFocus && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  function focusables() {
    return [...panel.querySelectorAll('button, select, input, [href], [tabindex]:not([tabindex="-1"])')].filter((e) => !e.disabled && e.offsetParent !== null);
  }

  function onPanelKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closePanel();
      return;
    }
    if (e.key === 'Tab') {
      const list = focusables();
      if (!list.length) return;
      const active = root.activeElement;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function setBusy(on, message) {
    busy = on;
    panel?.querySelectorAll('[data-act]').forEach((b) => (b.disabled = on));
    if (message) say(message);
  }

  // ---------- Results ----------

  function partsView(parts, truncated) {
    return h(
      'div',
      {},
      ...parts.map((p) =>
        h(
          'div',
          { class: `part ${p.kind === 'added' ? 'added' : ''}` },
          h('h4', { text: HEADINGS[p.kind] || 'Answer' }),
          h('div', { class: 'txt', text: p.text }),
        ),
      ),
      truncated ? h('p', { class: 'note', text: 'The answer was cut off at the length limit. Choose a longer answer length to get more.' }) : null,
    );
  }

  const plain = (parts) => parts.map((p) => `${HEADINGS[p.kind] || 'Answer'}. ${p.text}`).join('\n');

  function showResult(box, title, res, { readText } = {}) {
    box.replaceChildren();
    const heading = h('h3', { tabindex: '-1', text: title });
    box.append(heading);
    if (!res.ok) {
      box.append(h('div', { class: 'error', role: 'alert', text: res.error || 'Something went wrong.' }));
      say('That did not work.');
    } else {
      const parts = res.data?.parts ?? [];
      box.append(partsView(parts, res.data?.truncated));
      const text = readText ? readText(parts) : plain(parts);
      box.append(h('div', { class: 'row' }, h('button', { type: 'button', 'data-act': '', onclick: () => startSpeech(text), text: 'Read this aloud' })));
      say('Done. The result is below.');
      box._lastParts = parts;
    }
    heading.focus();
  }

  // ---------- Selected text view ----------

  function renderTextView(text) {
    const { chunks, cutOff } = splitChunks(text);
    view = { kind: 'text', text, chunks, history: [] };
    const resultBox = h('section', { class: 'result', 'aria-live': 'off' });
    resultBox.hidden = true;

    const preview = text.length > 300 ? text.slice(0, 300) + '…' : text;
    const qInput = h('input', { type: 'text', id: 'sense-q', maxlength: '1000', autocomplete: 'off' });

    const run = async (action, title) => {
      if (busy) return;
      setBusy(true, 'Working on it…');
      resultBox.hidden = false;
      resultBox.replaceChildren(h('h3', { text: 'Working…' }));
      const res = await api('/api/transform', { action, docName: 'Selected webpage text', chunks: view.chunks, mode: settings.mode, length: settings.length });
      setBusy(false);
      if (!panel) return;
      showResult(resultBox, title, res);
    };

    const ask = async () => {
      if (busy) return;
      const question = qInput.value.trim();
      if (!question) {
        resultBox.hidden = false;
        showResult(resultBox, 'Ask a question', { ok: false, error: 'Type a question first.' });
        qInput.focus();
        return;
      }
      setBusy(true, 'Working on it…');
      resultBox.hidden = false;
      resultBox.replaceChildren(h('h3', { text: 'Working…' }));
      const res = await api('/api/ask', {
        question,
        docName: 'Selected webpage text',
        chunks: view.chunks,
        mode: settings.mode,
        length: settings.length,
        history: view.history.slice(-3),
      });
      setBusy(false);
      if (!panel) return;
      if (res.ok) view.history.push({ q: question, a: (res.data?.parts ?? []).map((p) => p.text).join(' ').slice(0, 800) });
      showResult(resultBox, 'Answer to your question', res);
      if (res.ok) qInput.value = '';
    };

    bodyEl.replaceChildren(
      h('h3', { text: 'Selected text' }),
      h('p', { class: 'note', text: `${text.length.toLocaleString()} characters selected.` + (cutOff ? ` Only the first ${MAX_CHUNKS * MAX_CHUNK} characters are used.` : '') }),
      h('div', { class: 'excerpt', tabindex: '0', role: 'region', 'aria-label': 'Selected text', text: preview }),
      styleControls(),
      h(
        'div',
        { class: 'row' },
        h('button', { type: 'button', class: 'primary', 'data-act': '', onclick: () => run('simplify', 'Simpler version'), text: 'Simplify' }),
        h('button', { type: 'button', 'data-act': '', onclick: () => run('summarize', 'Summary'), text: 'Summarize' }),
        h('button', { type: 'button', 'data-act': '', onclick: () => run('terms', 'Difficult terms explained'), text: 'Explain terms' }),
        h('button', { type: 'button', 'data-act': '', onclick: () => run('example', 'Examples'), text: 'Give an example' }),
        h('button', { type: 'button', onclick: () => startSpeech(text), text: 'Read selected text aloud' }),
      ),
      h(
        'form',
        {
          onsubmit: (e) => {
            e.preventDefault();
            ask();
          },
        },
        h('label', { for: 'sense-q', text: 'Ask a question about this text' }),
        qInput,
        h('div', { class: 'row' }, h('button', { type: 'submit', 'data-act': '', text: 'Ask SENSE' })),
      ),
      h('button', { type: 'button', 'data-act': '', onclick: () => openImages(), text: 'Find images on this page instead' }),
      resultBox,
    );
    say('Selected text loaded. Choose an action or ask a question.');
    panel.focus();
  }

  function styleControls() {
    const sel = (id, label, opts, key) =>
      h(
        'div',
        { class: 'field' },
        h('label', { for: id, text: label }),
        h(
          'select',
          { id, onchange: (e) => saveSetting(key, e.target.value) },
          ...Object.entries(opts).map(([v, t]) => h('option', { value: v, selected: settings[key] === v, text: t })),
        ),
      );
    return h('div', { class: 'row' }, sel('sense-mode', 'Explanation style', MODE_LABELS, 'mode'), sel('sense-length', 'Answer length', LENGTH_LABELS, 'length'));
  }

  function renderNoSelection() {
    view = { kind: 'none' };
    bodyEl.replaceChildren(
      h('h3', { tabindex: '-1', id: 'sense-empty', text: 'No text is selected' }),
      h('p', { text: 'Select some text on the page, then press Alt+Shift+S, or open SENSE from the toolbar again. You can also right-click selected text and choose “Explain selected text with SENSE”.' }),
      h('p', { class: 'note', text: 'Text inside some embedded frames and PDF viewers cannot be reached by SENSE.' }),
      h('button', { type: 'button', class: 'primary', onclick: () => openImages(), text: 'Find images on this page' }),
    );
    say('No text is selected.');
    panel.focus();
  }

  // ---------- Images ----------

  function labelFor(el) {
    const fig = el.closest('figure')?.querySelector('figcaption')?.textContent;
    const svgTitle = el.tagName.toLowerCase() === 'svg' ? el.querySelector('title')?.textContent : '';
    const t = el.getAttribute('aria-label') || el.getAttribute('alt') || el.getAttribute('title') || svgTitle || fig || '';
    return normalize(t).slice(0, 120);
  }

  function findImages() {
    const own = (el) => host && (el === host || host.contains(el));
    const all = [...document.querySelectorAll('img, svg, canvas, [role="img"]')].filter((el) => {
      if (own(el)) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 48 || r.height < 48) return false;
      const cs = getComputedStyle(el);
      return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
    });
    const set = new Set(all);
    // Drop elements nested inside another candidate (for example an svg inside a role="img" wrapper).
    return all.filter((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (set.has(p)) return false;
      return true;
    });
  }

  function openImages() {
    ensurePanel();
    const imgs = findImages();
    const shown = imgs.slice(0, MAX_IMAGES);
    view = { kind: 'images', shown };
    const heading = h('h3', { tabindex: '-1', text: 'Images on this page' });
    if (!shown.length) {
      bodyEl.replaceChildren(heading, h('p', { text: 'No images large enough to describe were found on this page. Images that are still loading, hidden, or tiny are skipped. Background pictures set in CSS cannot be listed.' }));
    } else {
      bodyEl.replaceChildren(
        heading,
        h('p', { class: 'note', text: `${imgs.length} found${imgs.length > MAX_IMAGES ? `, showing the first ${MAX_IMAGES}` : ''}. Choose one to describe. Only the image you choose is sent.` }),
        styleControls(),
        h(
          'ul',
          { class: 'imgs', 'aria-label': 'Images on this page' },
          ...shown.map((el, i) => {
            const label = labelFor(el);
            const r = el.getBoundingClientRect();
            const kind = { img: 'Image', svg: 'Drawing', canvas: 'Canvas picture' }[el.tagName.toLowerCase()] || 'Image';
            const text = `${kind} ${i + 1} of ${shown.length}: ${label || 'no description on the page'} (about ${Math.round(r.width)} by ${Math.round(r.height)} pixels)`;
            return h('li', {}, h('button', { type: 'button', 'data-act': '', onclick: () => describeElement(el, label), text }));
          }),
        ),
      );
    }
    say(shown.length ? `${shown.length} images listed.` : 'No images found.');
    heading.focus();
  }

  function drawScaled(source, sw, sh, sx = 0, sy = 0, cw = sw, ch = sh) {
    const k = Math.min(1, MAX_SIDE / Math.max(cw, ch));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(cw * k));
    c.height = Math.max(1, Math.round(ch * k));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(source, sx, sy, cw, ch, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85); // throws SecurityError if the canvas is tainted
  }

  const loadImg = (src) =>
    new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('The picture could not be read.'));
      i.src = src;
    });

  // Tries the picture itself first. If the website forbids reading it (cross-origin), crops a screenshot of the visible tab instead.
  async function captureElement(el) {
    const tag = el.tagName.toLowerCase();
    try {
      if (tag === 'img' && el.complete && el.naturalWidth > 0) return drawScaled(el, el.naturalWidth, el.naturalHeight);
      if (tag === 'canvas' && el.width > 0) return drawScaled(el, el.width, el.height);
    } catch {
      /* tainted canvas: use the screenshot route */
    }
    el.scrollIntoView({ block: 'center', inline: 'center' });
    if (host) host.style.visibility = 'hidden';
    await frame();
    await frame();
    await sleep(150);
    let shot;
    try {
      shot = await send({ type: 'sense:capture' });
    } finally {
      if (host) host.style.visibility = 'visible';
    }
    if (!shot?.ok) throw new Error('SENSE could not capture this image from the page. ' + (shot?.error || ''));
    const r = el.getBoundingClientRect();
    const left = Math.max(0, r.left);
    const top = Math.max(0, r.top);
    const right = Math.min(window.innerWidth, r.right);
    const bottom = Math.min(window.innerHeight, r.bottom);
    if (right - left < 8 || bottom - top < 8) throw new Error('The image is not visible on screen. Scroll it into view and try again.');
    const img = await loadImg(shot.dataUrl);
    const dpr = img.naturalWidth / window.innerWidth;
    return drawScaled(img, img.naturalWidth, img.naturalHeight, Math.round(left * dpr), Math.round(top * dpr), Math.round((right - left) * dpr), Math.round((bottom - top) * dpr));
  }

  async function describeElement(el, label) {
    if (busy) return;
    setBusy(true, 'Getting the image ready…');
    let dataUrl;
    try {
      dataUrl = await captureElement(el);
    } catch (e) {
      setBusy(false);
      if (!panel) return;
      view = { kind: 'image', label, dataUrl: null, history: [], el };
      renderImageView(label, null, { ok: false, error: String(e?.message || e) });
      return;
    }
    view = { kind: 'image', label, dataUrl, history: [], el };
    renderImageView(label, dataUrl, null);
    setBusy(true, 'Describing the image…');
    const res = await api('/api/describe-image', { task: 'describe', image: dataUrl, docName: 'Image from a webpage', mode: settings.mode, length: settings.length });
    setBusy(false);
    if (!panel) return;
    showResult(view.resultBox, 'Image description', res);
  }

  function renderImageView(label, dataUrl, firstResult) {
    const resultBox = h('section', { class: 'result' });
    view.resultBox = resultBox;
    const qInput = h('input', { type: 'text', id: 'sense-iq', maxlength: '1000', autocomplete: 'off' });

    const askAbout = async () => {
      if (busy || !view?.dataUrl) return;
      const question = qInput.value.trim();
      if (!question) return showResult(resultBox, 'Ask a question', { ok: false, error: 'Type a question first.' });
      setBusy(true, 'Working on it…');
      resultBox.replaceChildren(h('h3', { text: 'Working…' }));
      const res = await api('/api/describe-image', { task: 'ask', image: view.dataUrl, question, docName: 'Image from a webpage', mode: settings.mode, length: settings.length, history: view.history.slice(-3) });
      setBusy(false);
      if (!panel) return;
      if (res.ok) {
        view.history.push({ q: question, a: (res.data?.parts ?? []).map((p) => p.text).join(' ').slice(0, 800) });
        qInput.value = '';
      }
      showResult(resultBox, 'Answer to your question', res);
    };

    bodyEl.replaceChildren(
      h('h3', { text: label ? `Image: ${label}` : 'Image from this page' }),
      h('button', { type: 'button', 'data-act': '', onclick: () => openImages(), text: 'Back to the image list' }),
      styleControls(),
      resultBox,
      dataUrl
        ? h(
            'form',
            {
              style: 'margin-top:14px',
              onsubmit: (e) => {
                e.preventDefault();
                askAbout();
              },
            },
            h('label', { for: 'sense-iq', text: 'Ask a follow-up question about this image' }),
            qInput,
            h('div', { class: 'row' }, h('button', { type: 'submit', 'data-act': '', text: 'Ask SENSE' })),
          )
        : null,
    );
    if (firstResult) showResult(resultBox, 'Image description', firstResult);
    else resultBox.append(h('h3', { text: 'Working…' }));
  }

  // ---------- Audio (browser speech, nothing is sent anywhere) ----------

  const speech = { gen: 0, parts: [], i: 0, state: 'idle' };

  function splitSpeech(text) {
    const out = [];
    for (const line of String(text).split(/\n+/)) {
      const sentences = line.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*\s*/g) || [];
      let cur = '';
      for (const s of sentences) {
        if (cur && (cur + s).length > 220) {
          out.push(cur.trim());
          cur = s;
        } else cur += s;
      }
      if (cur.trim()) out.push(cur.trim());
    }
    return out.flatMap((p) => (p.length > 400 ? p.match(/.{1,300}(\s|$)/g).map((x) => x.trim()).filter(Boolean) : [p]));
  }

  function buildAudioBar() {
    const pause = h('button', { type: 'button', disabled: true, onclick: togglePause, text: 'Pause' });
    const stop = h('button', { type: 'button', disabled: true, onclick: () => { stopSpeech(); say('Reading stopped.'); }, text: 'Stop' });
    const rate = h(
      'select',
      { id: 'sense-rate', onchange: (e) => changeRate(Number(e.target.value)) },
      ...[0.75, 1, 1.25, 1.5, 2].map((r) => h('option', { value: r, selected: Number(settings.rate) === r, text: `${r}×` })),
    );
    const el = h('div', { class: 'audio', role: 'group', 'aria-label': 'Audio controls' }, pause, stop, h('div', { class: 'field' }, h('label', { for: 'sense-rate', text: 'Reading speed' }), rate));
    return { el, pause, stop, rate };
  }

  function syncAudio() {
    if (!audio.pause) return;
    audio.pause.disabled = speech.state === 'idle';
    audio.stop.disabled = speech.state === 'idle';
    audio.pause.textContent = speech.state === 'paused' ? 'Resume' : 'Pause';
  }

  function startSpeech(text) {
    if (!('speechSynthesis' in window)) {
      say('This browser cannot read text aloud.');
      return;
    }
    stopSpeech();
    const parts = splitSpeech(text);
    if (!parts.length) return say('There is nothing to read.');
    speech.parts = parts;
    speech.i = 0;
    speech.state = 'playing';
    syncAudio();
    say('Reading aloud.');
    speakNext();
  }

  function speakNext() {
    const g = speech.gen;
    if (speech.i >= speech.parts.length) {
      speech.state = 'idle';
      syncAudio();
      say('Finished reading.');
      return;
    }
    const u = new SpeechSynthesisUtterance(speech.parts[speech.i]);
    u.rate = Number(settings.rate) || 1;
    u.lang = document.documentElement.lang || navigator.language || 'en-US';
    u.onend = () => {
      if (g !== speech.gen) return;
      speech.i += 1;
      speakNext();
    };
    u.onerror = (e) => {
      if (g !== speech.gen || e.error === 'canceled' || e.error === 'interrupted') return;
      speech.state = 'idle';
      syncAudio();
      say('Reading stopped because the browser voice reported an error.');
    };
    window.speechSynthesis.speak(u);
  }

  function togglePause() {
    if (speech.state === 'playing') {
      window.speechSynthesis.pause();
      speech.state = 'paused';
      say('Paused.');
    } else if (speech.state === 'paused') {
      window.speechSynthesis.resume();
      speech.state = 'playing';
      say('Resumed.');
    }
    syncAudio();
  }

  function stopSpeech() {
    speech.gen += 1;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    speech.state = 'idle';
    syncAudio();
  }

  function changeRate(r) {
    saveSetting('rate', r);
    if (speech.state === 'playing') {
      speech.gen += 1;
      window.speechSynthesis.cancel();
      speakNext(); // repeats the current sentence at the new speed
    }
  }

  // ---------- Entry point ----------

  function currentSelection() {
    return normalize(window.getSelection()?.toString() ?? '');
  }

  async function open(msg) {
    await loadSettings();
    if (!panel) previousFocus = document.activeElement;
    // Read the selection before building the panel so nothing else disturbs it.
    const picked = msg.task === 'selection' ? normalize(msg.text) || currentSelection() : '';
    ensurePanel();
    applyLook();
    if (audio.rate) audio.rate.value = String(Number(settings.rate) || 1);
    if (msg.task === 'selection') {
      if (picked) renderTextView(picked);
      else renderNoSelection();
    } else if (msg.task === 'images') {
      openImages();
    } else if (msg.task === 'image') {
      const target = [...document.images].find((i) => i.currentSrc === msg.srcUrl || i.src === msg.srcUrl);
      if (target) {
        const label = labelFor(target);
        view = { kind: 'image', label, history: [] };
        describeElement(target, label);
      } else {
        openImages();
        say('SENSE could not match that exact picture, so here is the list of images on the page.');
      }
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'sense:open') {
      open(msg).catch(() => {});
      sendResponse({ ok: true });
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const k of Object.keys(DEFAULTS)) if (changes[k]) settings[k] = changes[k].newValue;
    applyLook();
  });
})();
