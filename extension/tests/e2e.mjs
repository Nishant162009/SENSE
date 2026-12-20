// SENSE extension test harness (no real Chrome extension runtime).
// Runs the REAL src/background.js (in a Node vm with a mocked chrome.* API) and the REAL src/content.js and popup
// (in headless Chromium pages with a mocked chrome.* API), against a stand-in SENSE server that copies the real
// server's validation limits and response shapes. No Adaption credits are used and the real server/model are NOT exercised. What this CANNOT prove: that Chrome loads the manifest, grants activeTab, or runs the
// service worker. Load the extension by hand for that (see extension/README.md).
// Usage (from extension/):  node tests/e2e.mjs      (needs playwright, and axe-core optionally)
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const extDir = path.resolve(here, '..');
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? '  -> ' + detail : ''}`);
};

function png(w, h, [r, g, b]) {
  const crc = (buf) => { let c; const t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of buf) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => [r, g, b]).flat())]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk('IEND', Buffer.alloc(0))]);
}

// ---- test website (:8100) and a cross-origin picture host without CORS headers (:8101) ----
const pageHtml = `<!doctype html><html lang="en"><head><title>Physics notes</title></head><body style="font-family:sans-serif;padding:20px">
<h1>Circuits</h1>
<p id="p1">Ohm's law states that the current through a conductor between two points is directly proportional to the voltage across the two points. Resistance is the constant of proportionality. Voltage is measured in volts and current is measured in amperes. Doubling the voltage doubles the current when the resistance stays the same.</p>
<button id="pagebtn">Page button</button>
<figure><img id="same" src="/same.png" alt="A series circuit with a battery and a bulb" width="300" height="200"><figcaption>Figure 1</figcaption></figure>
<img id="cross" src="http://localhost:8101/cross.png" alt="" width="300" height="200">
<img id="tiny" src="/same.png" alt="decorative dot" width="16" height="16">
<svg id="svg" role="img" width="160" height="100" aria-label="Bar chart of sales"><title>Bar chart of sales</title><rect x="10" y="30" width="40" height="60" fill="#0b5a63"/><rect x="70" y="10" width="40" height="80" fill="#8a1c1c"/></svg>
</body></html>`;
const pageServer = http.createServer((req, res) => {
  if (req.url === '/same.png') { res.setHeader('Content-Type', 'image/png'); return res.end(png(300, 200, [200, 40, 40])); }
  if (req.url.startsWith('/ext/')) { const f = path.join(extDir, req.url.slice(5)); const t = f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : 'text/html'; res.setHeader('Content-Type', t); return res.end(fs.readFileSync(f)); }
  res.setHeader('Content-Type', 'text/html'); res.end(pageHtml);
}).listen(8100);
const picServer = http.createServer((_req, res) => { res.setHeader('Content-Type', 'image/png'); res.end(png(300, 200, [40, 40, 200])); }).listen(8101);

// ---- stand-in for the SENSE server (the real one needs npm packages that are not installable offline) ----
// It copies the real server's validation limits (server/src/routes.js, vision.js) and its response shapes
// ({ parts: [{kind, text}], sources, truncated, cached }), so requests from the extension are checked against them.
const calls = [];
const mockCalls = () => calls;
const DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const sendJson = (res, code, obj) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Access-Control-Allow-Origin', '*'); res.end(JSON.stringify(obj)); };
const fail = (res, msg) => sendJson(res, 400, { error: { message: msg, code: 'bad_request' } });
const senseServer = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); return res.end(); }
  if (req.url === '/api/health') return sendJson(res, 200, { ok: true, aiConfigured: true, model: 'gemma-4-31b-it' });
  let raw = '';
  req.on('data', (d) => (raw += d));
  req.on('end', () => {
    let b; try { b = JSON.parse(raw); } catch { return fail(res, 'The request was not valid JSON.'); }
    if (req.url === '/api/ask' || req.url === '/api/transform') {
      if (!['simple', 'detailed', 'steps'].includes(b.mode) || !['short', 'medium', 'long'].includes(b.length)) return fail(res, 'Unknown style.');
      if (!Array.isArray(b.chunks) || !b.chunks.length || b.chunks.length > 8) return fail(res, 'Bad passages.');
      let total = 0;
      for (const c of b.chunks) { if (!Number.isInteger(c.id) || !c.text || c.text.length > 4000) return fail(res, 'A passage was malformed or too long.'); total += c.text.length; }
      if (total > 14000) return fail(res, 'Too much text was sent at once.');
      if (req.url === '/api/ask') {
        if (!b.question || b.question.length > 1000) return fail(res, 'Type a question first.');
        calls.push('ask');
        return sendJson(res, 200, { parts: [{ kind: 'document', text: 'Mock: the passage says resistance is the constant of proportionality (passage 1).' }, { kind: 'added', text: 'Mock background knowledge.' }], sources: [1], truncated: false, cached: false });
      }
      if (!['simplify', 'summarize', 'overview', 'example', 'terms'].includes(b.action)) return fail(res, 'Unknown action.');
      calls.push('transform:' + b.action);
      return sendJson(res, 200, { parts: [{ kind: ['terms', 'example'].includes(b.action) ? 'added' : 'document', text: `Mock ${b.action} result.` }], sources: [1], truncated: false, cached: false });
    }
    if (req.url === '/api/describe-image') {
      if (typeof b.image !== 'string' || b.image.length > 1_500_000 || !DATA_URL.test(b.image)) return fail(res, 'The image must be a PNG, JPEG, or WebP picture under the size limit.');
      if (b.task === 'ask' && (!b.question || b.question.length > 1000)) return fail(res, 'Type a question first.');
      calls.push('image:' + b.task + ':' + Math.round(b.image.length / 1000) + 'k');
      return sendJson(res, 200, b.task === 'describe'
        ? { parts: [{ kind: 'seen', text: 'Mock: three boxes joined by lines.' }, { kind: 'labels', text: 'Battery 9V\nBulb' }, { kind: 'meaning', text: 'This appears to show a mock circuit.' }], truncated: false, cached: false }
        : { parts: [{ kind: 'answer', text: 'I can see mock details.' }, { kind: 'unsure', text: 'The mock cannot really see.' }], truncated: false, cached: false });
    }
    sendJson(res, 404, { error: { message: 'Not found', code: 'bad_request' } });
  });
}).listen(8787);
const logs = [];
const sense = { kill: () => senseServer.close() };
const mock = { kill() {} };

// ---- background.js in a vm with a mocked chrome ----
const store = {};
const badges = [];
let listener, cmdHandler, ctxHandler;
let injected = false, injectCount = 0, restricted = false, tabPage = null;
const chromeBg = {
  runtime: { onInstalled: { addListener() {} }, onMessage: { addListener: (fn) => (listener = fn) } },
  contextMenus: { removeAll: (cb) => cb && cb(), create() {}, onClicked: { addListener: (fn) => (ctxHandler = fn) } },
  commands: { onCommand: { addListener: (fn) => (cmdHandler = fn) } },
  action: { setBadgeText: async (o) => badges.push(o.text), setBadgeBackgroundColor: async () => {}, setTitle: async () => {} },
  storage: { local: { get: async (keys) => Object.fromEntries(keys.filter((k) => k in store).map((k) => [k, store[k]])), set: async (o) => Object.assign(store, o) } },
  tabs: {
    query: async () => [{ id: 1, windowId: 1 }],
    sendMessage: async (_id, m) => { if (restricted) throw new Error('cannot access'); if (!injected) throw new Error('Receiving end does not exist'); return tabPage.evaluate((x) => new Promise((r) => window.__listener(x, {}, r)), m); },
    captureVisibleTab: async () => 'data:image/png;base64,' + (await tabPage.screenshot()).toString('base64'),
  },
  scripting: { executeScript: async () => { if (restricted) throw new Error('cannot access'); injectCount++; await tabPage.addScriptTag({ content: fs.readFileSync(path.join(extDir, 'src/content.js'), 'utf8') }); injected = true; } },
};
const bgCtx = vm.createContext({ chrome: chromeBg, fetch, AbortController, setTimeout, clearTimeout, console, URL });
vm.runInContext(fs.readFileSync(path.join(extDir, 'src/background.js'), 'utf8'), bgCtx);
const bgSend = (msg, sender = { tab: { windowId: 1 } }) => new Promise((res) => listener(msg, sender, res));

// ---- browser ----
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1000, height: 800 } });
async function mockChrome(page) {
  await page.exposeFunction('__bg', (m) => bgSend(m));
  await page.exposeFunction('__storeGet', async (keys) => chromeBg.storage.local.get(keys));
  await page.exposeFunction('__storeSet', async (o) => { Object.assign(store, o); });
  await page.addInitScript(() => {
    window.chrome = {
      runtime: { sendMessage: (m) => window.__bg(m), onMessage: { addListener: (fn) => (window.__listener = fn) } },
      storage: { local: { get: (k) => window.__storeGet(k), set: (o) => window.__storeSet(o) }, onChanged: { addListener() {} } },
      tabs: { query: async () => [{ id: 1 }] },
    };
    window.__spoken = []; window.__cur = null; window.__canceled = 0; window.__paused = false;
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__spoken.push({ text: u.text, rate: u.rate }); window.__cur = u; }, cancel() { window.__cur = null; window.__canceled++; }, pause() { window.__paused = true; }, resume() { window.__paused = false; } } });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    window.__finish = () => { const u = window.__cur; window.__cur = null; if (u && u.onend) u.onend(); };
  });
}
const tab = await ctx.newPage();
tabPage = tab;
await mockChrome(tab);
const pageErrors = [];
tab.on('pageerror', (e) => pageErrors.push(String(e)));
await tab.goto('http://localhost:8100/');

const S = '#sense-extension-root >> ';
const popupLaunch = (task) => bgSend({ type: 'sense:run', tabId: 1, payload: { task } });
const selectText = () => tab.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById('p1')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
const activeInPanel = () => tab.evaluate(() => { const h = document.getElementById('sense-extension-root'); return !!h && h.shadowRoot.activeElement !== null; });
const axePath = ['/opt/npm-tools/node_modules/axe-core/axe.min.js', path.join(extDir, 'tests/node_modules/axe-core/axe.min.js')].find((p) => fs.existsSync(p));
if (!axePath) console.log('SKIP  axe-core is not installed: automated accessibility scans (panel and popup) were NOT run. Install it with: npm i --no-save axe-core playwright (inside extension/tests).');

try {
  // --- lazy injection + selected text ---
  await tab.focus('#pagebtn');
  await selectText();
  check('content script is NOT in the page before SENSE is invoked', (await tab.evaluate(() => typeof window.__senseLoaded)) === 'undefined');
  const r1 = await popupLaunch('selection');
  check('popup -> background -> inject -> open succeeds', r1.ok === true && injectCount === 1, JSON.stringify(r1));
  const panel = tab.locator(S + 'css=.panel');
  await panel.waitFor({ timeout: 5000 });
  check('panel is a labelled dialog', (await panel.getAttribute('role')) === 'dialog' && !!(await panel.getAttribute('aria-label')));
  check('focus moved into the panel', await activeInPanel());
  check('excerpt shows the selected text', (await tab.locator(S + 'css=.excerpt').innerText()).includes("Ohm's law"));

  const before = mockCalls().length;
  await tab.locator(S + 'text=Simplify').click();
  await tab.locator(S + 'text=Simpler version').waitFor({ timeout: 8000 });
  check('Simplify: one AI call, result labelled "From the selected text"', mockCalls().length === before + 1 && (await tab.locator(S + 'text=From the selected text').count()) > 0);
  check('focus moved to the result heading', await tab.evaluate(() => document.getElementById('sense-extension-root').shadowRoot.activeElement?.textContent === 'Simpler version'));
  check('status region announces completion', (await tab.locator(S + 'css=[role=status]').first().innerText()).includes('Done'));

  await tab.locator(S + '#sense-q').fill('What is resistance?');
  await tab.keyboard.press('Enter');
  await tab.locator(S + 'text=Answer to your question').waitFor({ timeout: 8000 });
  check('Ask (Enter key): "From the selected text" and "Added by SENSE" shown separately', (await tab.locator(S + 'text=Added by SENSE (not from the page)').count()) > 0 && (await tab.locator(S + 'text=From the selected text').count()) > 0);

  await tab.locator(S + '#sense-mode').selectOption('steps');
  check('explanation style saved', store.mode === 'steps');

  // --- audio with a mocked speech engine ---
  await tab.locator(S + 'text=Read selected text aloud').click();
  let spoken = await tab.evaluate(() => window.__spoken.slice());
  check('Read aloud starts speaking at the saved speed', spoken.length === 1 && spoken[0].rate === 1);
  await tab.locator(S + 'button:has-text("Pause")').click();
  check('Pause calls the speech engine and the button becomes Resume', (await tab.evaluate(() => window.__paused)) && (await tab.locator(S + 'button:has-text("Resume")').count()) === 1);
  await tab.locator(S + 'button:has-text("Resume")').click();
  check('Resume works', !(await tab.evaluate(() => window.__paused)));
  await tab.locator(S + '#sense-rate').selectOption('1.5');
  spoken = await tab.evaluate(() => window.__spoken.slice());
  check('changing speed re-reads the current sentence at the new speed', spoken.length === 2 && spoken[1].rate === 1.5 && spoken[1].text === spoken[0].text && store.rate === 1.5);
  await tab.evaluate(() => window.__finish());
  spoken = await tab.evaluate(() => window.__spoken.slice());
  check('reading moves on to the next sentence by itself', spoken.length === 3 && spoken[2].text !== spoken[1].text);
  await tab.locator(S + 'button:has-text("Stop")').click();
  check('Stop cancels speech and disables Pause/Stop', (await tab.locator(S + 'button:has-text("Pause")').isDisabled()) && (await tab.evaluate(() => window.__cur)) === null);

  // --- keyboard: tab trap, Escape, focus restore ---
  for (let i = 0; i < 40; i++) await tab.keyboard.press('Tab');
  check('Tab key stays inside the panel after 40 presses', await activeInPanel());
  await tab.keyboard.press('Escape');
  check('Escape closes the panel', (await tab.locator('#sense-extension-root').count()) === 0);
  check('focus returns to the element that had it before', await tab.evaluate(() => document.activeElement?.id === 'pagebtn'));

  // --- second launch reuses injection; empty selection ---
  await tab.evaluate(() => getSelection().removeAllRanges());
  await popupLaunch('selection');
  await tab.locator(S + 'css=#sense-empty').waitFor({ timeout: 5000 });
  check('second launch does not inject again; empty selection explained', injectCount === 1);
  await tab.keyboard.press('Escape');

  // --- shortcut + context menu handlers ---
  await selectText();
  cmdHandler('explain-selection', { id: 1 });
  await tab.locator(S + 'text=Selected text').first().waitFor({ timeout: 5000 });
  check('keyboard-shortcut handler opens the panel on the selection', true);
  await tab.keyboard.press('Escape');
  ctxHandler({ menuItemId: 'sense-selection', selectionText: 'Context menu text about photosynthesis in plants.' }, { id: 1 });
  await tab.locator(S + 'css=.excerpt').waitFor({ timeout: 5000 });
  check('context-menu text is used when provided', (await tab.locator(S + 'css=.excerpt').innerText()).includes('photosynthesis'));
  await tab.keyboard.press('Escape');

  // --- images ---
  await popupLaunch('images');
  await tab.locator(S + 'text=Images on this page').first().waitFor({ timeout: 5000 });
  const items = await tab.locator(S + 'css=ul.imgs button').allInnerTexts();
  console.log('   image list:', items);
  check('lists 3 images (16px one skipped)', items.length === 3, String(items.length));
  check('labels come from alt text, figure caption and SVG title', items.some((t) => t.includes('series circuit')) && items.some((t) => t.includes('Bar chart of sales')));
  check('image without alt says so', items.some((t) => t.includes('no description on the page')));

  const b2 = mockCalls().length;
  await tab.locator(S + 'css=ul.imgs button', { hasText: 'series circuit' }).click();
  await tab.locator(S + 'text=Image description').waitFor({ timeout: 10000 });
  check('same-origin image described (1 AI call); seen vs interpretation separate', mockCalls().length === b2 + 1 && (await tab.locator(S + 'text=What I can see').count()) > 0 && (await tab.locator(S + 'text=What it likely means').count()) > 0);
  await tab.locator(S + '#sense-iq').fill('What is the battery for?');
  await tab.keyboard.press('Enter');
  await tab.locator(S + 'text=Answer to your question').waitFor({ timeout: 10000 });
  check('image follow-up question works', mockCalls().length === b2 + 2);

  await tab.locator(S + 'text=Back to the image list').click();
  await tab.locator(S + 'css=ul.imgs button', { hasText: 'no description' }).click();
  await tab.locator(S + 'text=Image description').waitFor({ timeout: 15000 });
  check('cross-origin image described through the screenshot fallback', (await tab.locator(S + 'css=.error').count()) === 0);
  check('panel visible again after the screenshot', await tab.evaluate(() => getComputedStyle(document.getElementById('sense-extension-root')).visibility === 'visible'));
  await tab.locator(S + 'text=Back to the image list').click();
  await tab.locator(S + 'css=ul.imgs button', { hasText: 'Bar chart' }).click();
  await tab.locator(S + 'text=Image description').waitFor({ timeout: 15000 });
  check('inline SVG chart described (screenshot fallback)', (await tab.locator(S + 'css=.error').count()) === 0);
  await tab.keyboard.press('Escape');
  ctxHandler({ menuItemId: 'sense-image', srcUrl: 'http://localhost:8100/same.png' }, { id: 1 });
  await tab.locator(S + 'text=Image description').waitFor({ timeout: 10000 });
  check('context-menu image (by address) is described', true);
  await tab.keyboard.press('Escape');

  // --- privacy: what the server was sent ---
  // The SENSE server logs nothing about bodies, so inspect what background forwarded by calling it with a spy.
  const seen = [];
  const origFetch = bgCtx.fetch;
  bgCtx.fetch = (u, o) => { seen.push({ u, body: o?.body }); return origFetch(u, o); };
  await selectText();
  await popupLaunch('selection');
  await tab.locator(S + 'text=Summarize').click();
  await tab.locator(S + 'text=Summary').first().waitFor({ timeout: 8000 });
  const sent = seen.map((s) => s.body || '').join(' ');
  check('request carries no page URL or page title', !sent.includes('localhost:8100') && !sent.includes('Physics notes'), sent.slice(0, 200));
  await tab.keyboard.press('Escape');
  bgCtx.fetch = origFetch;

  // --- background validation ---
  const bad = await bgSend({ type: 'sense:api', path: '/api/usage', body: {} });
  check('background refuses endpoints the extension does not need', bad.ok === false);

  // --- server unreachable ---
  store.serverUrl = 'http://localhost:8999';
  await selectText();
  await popupLaunch('selection');
  await tab.locator(S + 'text=Summarize').click();
  await tab.locator(S + 'css=.error').waitFor({ timeout: 10000 });
  const err = await tab.locator(S + 'css=.error').innerText();
  check('unreachable server: clear error, role=alert', err.includes('Could not reach the SENSE server') && (await tab.locator(S + 'css=[role=alert]').count()) > 0, err);
  store.serverUrl = 'http://localhost:8787';
  await tab.keyboard.press('Escape');

  // --- extension reloaded while the page stays open ("Extension context invalidated") ---
  await selectText();
  await popupLaunch('selection');
  await tab.locator(S + 'text=Summarize').waitFor();
  await tab.evaluate(() => { window.chrome.runtime.sendMessage = () => Promise.reject(new Error('Extension context invalidated.')); });
  await tab.locator(S + 'text=Summarize').click();
  await tab.locator(S + 'css=.error').waitFor({ timeout: 5000 });
  check('stale extension: clear "refresh the page" message, no uncaught error', (await tab.locator(S + 'css=.error').innerText()).includes('Refresh the page') && pageErrors.length === 0, pageErrors.join('|'));
  await tab.keyboard.press('Escape');
  await tab.evaluate(() => { window.chrome.runtime.sendMessage = (m) => window.__bg(m); });

  // --- text size and contrast ---
  store.textSize = 'xlarge'; store.contrast = 'high';
  await selectText();
  await popupLaunch('selection');
  await panel.waitFor();
  check('high contrast and extra large text applied', (await panel.getAttribute('data-contrast')) === 'high' && (await panel.evaluate((e) => getComputedStyle(e).fontSize)) === '24px');
  if (axePath) {
    await tab.addScriptTag({ path: axePath });
    const v = await tab.evaluate(async () => (await axe.run(document.getElementById('sense-extension-root').shadowRoot.querySelector('.panel'), { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => x.id + ': ' + x.nodes.length));
    check('axe WCAG 2 A/AA on the panel (high contrast, XL text, no result)', v.length === 0, v.join('; '));
  }
  await tab.locator(S + 'text=Explain terms').click();
  await tab.locator(S + 'text=Difficult terms explained').waitFor({ timeout: 8000 });
  if (axePath) {
    const v = await tab.evaluate(async () => (await axe.run(document.getElementById('sense-extension-root').shadowRoot.querySelector('.panel'), { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => x.id + ': ' + x.nodes.length));
    check('axe WCAG 2 A/AA on the panel with a result shown', v.length === 0, v.join('; '));
  }
  // narrow screen: no horizontal overflow
  await tab.setViewportSize({ width: 375, height: 700 });
  check('no horizontal overflow at 375px width', await tab.evaluate(() => { const c = document.getElementById('sense-extension-root').shadowRoot.querySelector('.content'); return c.scrollWidth <= c.clientWidth + 1; }));
  await tab.setViewportSize({ width: 1000, height: 800 });
  await tab.keyboard.press('Escape');
  delete store.textSize; delete store.contrast;

  // --- restricted page ---
  restricted = true;
  const r7 = await popupLaunch('selection');
  check('restricted page: clear message, badge set', r7.ok === false && /cannot run on this page/.test(r7.error) && badges.includes('!'), JSON.stringify(r7));
  restricted = false;

  // --- popup ---
  const pop = await ctx.newPage();
  await mockChrome(pop);
  await pop.goto('http://localhost:8100/ext/popup/popup.html');
  await pop.click('summary:has-text("Settings")');
  await pop.selectOption('#length', 'short');
  check('popup saves a setting', store.length === 'short');
  await pop.fill('#serverUrl', 'not a url'); await pop.dispatchEvent('#serverUrl', 'change');
  check('popup rejects an invalid server address', (await pop.locator('#error').innerText()).includes('http'));
  await pop.fill('#serverUrl', 'http://localhost:8787'); await pop.dispatchEvent('#serverUrl', 'change');
  await pop.click('#test');
  await pop.waitForFunction(() => document.getElementById('conn').textContent.includes('Connected'));
  check('Test connection reports the real server and model', (await pop.locator('#conn').innerText()).includes('gemma-4-31b-it'));
  // --- Phase 7: preferences file from the web app ---
  const prefsFile = (preferences, format = 'sense-preferences') => ({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format, version: 1, preferences })) });
  await pop.setInputFiles('#prefs-file', prefsFile({ mode: 'steps', length: 'long', textSize: '175', contrast: 'high', speechRate: 1.4, voice: 'x', autoRead: true }));
  await pop.waitForFunction(() => document.getElementById('prefs-status').textContent.includes('loaded'));
  check('web preferences file imported and mapped (175% -> xlarge, high -> high, 1.4x -> 1.5x)', store.mode === 'steps' && store.length === 'long' && store.textSize === 'xlarge' && store.contrast === 'high' && store.rate === 1.5, JSON.stringify(store));
  check('imported values shown in the popup controls', (await pop.inputValue('#mode')) === 'steps' && (await pop.inputValue('#textSize')) === 'xlarge');
  check('import does not store web-only settings', !('voice' in store) && !('autoRead' in store));
  await pop.setInputFiles('#prefs-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await pop.waitForFunction(() => document.getElementById('prefs-status').textContent.includes('not a SENSE'));
  check('popup rejects a file that is not a SENSE preferences file', store.mode === 'steps');
  await pop.setInputFiles('#prefs-file', prefsFile({ mode: 'evil', length: 99, textSize: '9', contrast: 'x', speechRate: 'fast' }));
  await pop.waitForFunction(() => document.getElementById('prefs-status').textContent.includes('loaded'));
  check('invalid values in a file are ignored, valid settings kept', store.mode === 'steps' && store.length === 'long' && store.rate === 1.5, JSON.stringify(store));
  const pop2 = await ctx.newPage();
  const saveStore = { ...store };
  Object.assign(store, { mode: 'bogus', length: 'huge', rate: 'fast' });
  await mockChrome(pop2);
  await pop2.goto('http://localhost:8100/ext/popup/popup.html');
  await pop2.click('summary:has-text("Settings")');
  check('damaged stored settings fall back to defaults in the popup', (await pop2.inputValue('#mode')) === 'simple' && (await pop2.inputValue('#length')) === 'medium' && (await pop2.inputValue('#rate')) === '1');
  await pop2.close();
  Object.assign(store, saveStore);

  if (axePath) {
    await pop.addScriptTag({ path: axePath });
    await pop.click('summary:has-text("Privacy and permissions")');
    const v = await pop.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => x.id));
    check('axe WCAG 2 A/AA on the popup', v.length === 0, v.join(','));
  }
  check('no uncaught page errors', pageErrors.length === 0, pageErrors.join(' | '));
} catch (e) {
  check('test run completed without exception', false, String(e?.stack || e));
} finally {
  await browser.close();
  for (const p of [mock, sense]) p.kill();
  pageServer.close(); picServer.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}
