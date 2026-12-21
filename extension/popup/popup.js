const $ = (id) => document.getElementById(id);
const DEFAULTS = { serverUrl: 'https://sense-api-6o0r.onrender.com/', mode: 'simple', length: 'medium', rate: 1, textSize: 'normal', contrast: 'normal' };
const SCALE = { normal: 1, large: 1.25, xlarge: 1.5 };
const FIELDS = ['mode', 'length', 'rate', 'textSize', 'contrast', 'serverUrl'];

const CHOICES = {
  mode: ['simple', 'detailed', 'steps'],
  length: ['short', 'medium', 'long'],
  rate: [0.75, 1, 1.25, 1.5, 2],
  textSize: ['normal', 'large', 'xlarge'],
  contrast: ['normal', 'high'],
};

// Keeps only values the extension understands, so a damaged setting cannot break a request.
function clean(s) {
  const out = { ...s };
  for (const [k, list] of Object.entries(CHOICES)) {
    if (!list.map(String).includes(String(out[k]))) out[k] = DEFAULTS[k];
  }
  out.rate = Number(out.rate);
  return out;
}

// Reads a preferences file saved by the SENSE web app and maps it onto this extension's smaller set of choices.
function fromWebFile(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('That file is not a SENSE preferences file.'); }
  const p = data && data.format === 'sense-preferences' ? data.preferences : null;
  if (!p || typeof p !== 'object') throw new Error('That file is not a SENSE preferences file.');
  const out = {};
  if (CHOICES.mode.includes(p.mode)) out.mode = p.mode;
  if (CHOICES.length.includes(p.length)) out.length = p.length;
  if (p.contrast === 'high') out.contrast = 'high';
  else if (p.contrast === 'standard') out.contrast = 'normal';
  const size = { 100: 'normal', 125: 'large', 150: 'xlarge', 175: 'xlarge' }[String(p.textSize)];
  if (size) out.textSize = size;
  if (typeof p.speechRate === 'number' && Number.isFinite(p.speechRate)) {
    out.rate = CHOICES.rate.reduce((best, r) => (Math.abs(r - p.speechRate) < Math.abs(best - p.speechRate) ? r : best), 1);
  }
  return out;
}

function look(s) {
  document.documentElement.style.setProperty('--scale', String(SCALE[s.textSize] ?? 1));
  if (s.contrast === 'high') document.documentElement.setAttribute('data-contrast', 'high');
  else document.documentElement.removeAttribute('data-contrast');
}

function showError(msg) {
  const e = $('error');
  e.textContent = msg;
  e.hidden = !msg;
}

async function launch(task) {
  showError('');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return showError('No page is open to use SENSE on.');
  const res = await chrome.runtime.sendMessage({ type: 'sense:run', tabId: tab.id, payload: { task } });
  if (res?.ok) window.close();
  else showError(res?.error || 'SENSE could not start on this page.');
}

async function init() {
  const s = clean({ ...DEFAULTS, ...(await chrome.storage.local.get(FIELDS)) });
  look(s);
  for (const f of FIELDS) $(f).value = String(s[f]);
  for (const f of FIELDS) {
    $(f).addEventListener('change', async () => {
      let v = $(f).value.trim();
      if (f === 'rate') v = Number(v);
      if (f === 'serverUrl') {
        if (!/^https?:\/\/[^\s/]+/i.test(v)) {
          showError('The server address must start with http:// or https://');
          $(f).value = (await chrome.storage.local.get('serverUrl')).serverUrl || DEFAULTS.serverUrl;
          return;
        }
        showError('');
        v = v.replace(/\/+$/, '');
        $(f).value = v;
      }
      await chrome.storage.local.set({ [f]: v });
      if (f === 'textSize' || f === 'contrast') look({ ...s, [f]: v, textSize: $('textSize').value, contrast: $('contrast').value });
    });
  }
  $('load-prefs').addEventListener('click', () => $('prefs-file').click());
  $('prefs-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const status = $('prefs-status');
    try {
      if (file.size > 20000) throw new Error('That file is too large to be a SENSE preferences file.');
      const next = fromWebFile(await file.text());
      await chrome.storage.local.set(next);
      for (const [k, v] of Object.entries(next)) $(k).value = String(v);
      look({ ...s, ...next });
      Object.assign(s, next);
      status.textContent = 'Preferences loaded. They apply the next time you use SENSE on a page.';
    } catch (err) {
      status.textContent = err.message || 'That file could not be read.';
    }
    e.target.value = '';
  });
  $('btn-text').addEventListener('click', () => launch('selection'));
  $('btn-images').addEventListener('click', () => launch('images'));
  $('test').addEventListener('click', async () => {
    $('conn').textContent = 'Testing…';
    const res = await chrome.runtime.sendMessage({ type: 'sense:health' });
    if (!res?.ok) $('conn').textContent = res?.error || 'The server did not answer.';
    else $('conn').textContent = res.data?.aiConfigured ? `Connected. The AI is set up (model ${res.data.model}).` : 'Connected, but the server has no AI key set up yet.';
  });
  $('btn-text').focus();
}
init();
