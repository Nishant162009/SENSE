// SENSE extension service worker.
// Holds no secrets. All AI calls go to the SENSE server, which keeps the Adaption key.
// Nothing is injected into a page until the person asks (popup, shortcut or right-click menu).

const DEFAULTS = {
  serverUrl: 'https://sense-api-6o0r.onrender.com/',
  mode: 'simple',
  length: 'medium',
  rate: 1,
  textSize: 'normal',
  contrast: 'normal',
};

async function getSettings() {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULTS));
  const merged = { ...DEFAULTS, ...stored };
  // A damaged or hand-edited setting must not break a request: fall back to the default.
  if (!['simple', 'detailed', 'steps'].includes(merged.mode)) merged.mode = DEFAULTS.mode;
  if (!['short', 'medium', 'long'].includes(merged.length)) merged.length = DEFAULTS.length;
  return merged;
}

function serverBase(url) {
  const u = String(url || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^\s/]+/i.test(u)) throw new Error('The server address in SENSE settings is not a valid web address.');
  return u;
}

// ---------- Page injection ----------

async function deliver(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch {
    // Not injected yet (or the extension was reloaded). Inject once, then retry.
    await chrome.scripting.executeScript({ target: { tabId }, files: ['src/content.js'] });
    return await chrome.tabs.sendMessage(tabId, message);
  }
}

async function run(tabId, message) {
  try {
    await deliver(tabId, { type: 'sense:open', ...message });
    await chrome.action.setBadgeText({ tabId, text: '' });
    return { ok: true };
  } catch (e) {
    // Chrome blocks extensions on its own pages, the Web Store, and some viewers (such as the built-in PDF viewer).
    await chrome.action.setBadgeText({ tabId, text: '!' });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#8a1c1c' });
    await chrome.action.setTitle({ tabId, title: 'SENSE cannot run on this page' });
    return { ok: false, error: 'SENSE cannot run on this page. Chrome does not let extensions work on its own pages, the Chrome Web Store, or the built-in PDF viewer. Open a normal webpage and try again.' };
  }
}

// ---------- Context menu and shortcuts ----------

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'sense-selection', title: 'Explain selected text with SENSE', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'sense-image', title: 'Describe this image with SENSE', contexts: ['image'] });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  if (info.menuItemId === 'sense-selection') run(tab.id, { task: 'selection', text: info.selectionText || '' });
  if (info.menuItemId === 'sense-image') run(tab.id, { task: 'image', srcUrl: info.srcUrl || '' });
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  const t = tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  if (!t?.id) return;
  if (command === 'explain-selection') run(t.id, { task: 'selection' });
  if (command === 'find-images') run(t.id, { task: 'images' });
});

// ---------- Messages from the popup and the page panel ----------

async function callServer(path, body) {
  const s = await getSettings();
  const base = serverBase(s.serverUrl);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 90_000);
  try {
    const res = await fetch(`${base}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* non-JSON reply */
    }
    if (!res.ok) return { ok: false, error: data?.error?.message || `The SENSE server replied with an error (${res.status}).`, code: data?.error?.code };
    return { ok: true, data };
  } catch (e) {
    if (e?.name === 'AbortError') return { ok: false, error: 'The SENSE server took too long to answer. Try again.' };
    return { ok: false, error: `Could not reach the SENSE server at ${base}. Check that it is running and that the address in SENSE settings is right.`, code: 'network' };
  } finally {
    clearTimeout(timer);
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      if (msg?.type === 'sense:api') {
        // Only the endpoints the extension needs.
        const allowed = ['/api/ask', '/api/transform', '/api/describe-image'];
        if (!allowed.includes(msg.path)) return sendResponse({ ok: false, error: 'Unknown request.' });
        return sendResponse(await callServer(msg.path, msg.body));
      }
      if (msg?.type === 'sense:health') return sendResponse(await callServer('/api/health'));
      if (msg?.type === 'sense:capture') {
        // Needs the activeTab permission, which Chrome grants because the person invoked SENSE on this tab.
        const dataUrl = await chrome.tabs.captureVisibleTab(sender.tab?.windowId, { format: 'png' });
        return sendResponse({ ok: true, dataUrl });
      }
      if (msg?.type === 'sense:run') return sendResponse(await run(msg.tabId, msg.payload || {}));
      sendResponse({ ok: false, error: 'Unknown message.' });
    } catch (e) {
      sendResponse({ ok: false, error: String(e?.message || e) });
    }
  })();
  return true; // async response
});
