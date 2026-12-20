// Builds web/public/downloads/sense-extension.zip from ../extension so the website can offer it as a download.
// Runs automatically before `npm run dev` and `npm run build`.
// Set SENSE_SERVER_URL (for example https://sense-api.onrender.com) to make the download point at your public server.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '../../extension');
const out = path.resolve(here, '../public/downloads');

if (!fs.existsSync(path.join(src, 'manifest.json'))) {
  console.warn('pack-extension: ../extension not found, keeping any existing download.');
  process.exit(0);
}

let server = (process.env.SENSE_SERVER_URL || '').trim().replace(/\/+$/, '');
// Forgive a missing scheme (for example sense-api.onrender.com): hosting dashboards make that easy to do.
if (server && !/^https?:\/\//i.test(server)) server = `https://${server}`;
if (server && !/^https?:\/\/[^\s/]+$/.test(server)) {
  console.error('pack-extension: SENSE_SERVER_URL must look like https://host (no path).');
  process.exit(1);
}
const SKIP = new Set(['tests', 'node_modules', 'README.md']);
const manifest = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json'), 'utf8'));

const INSTALL = `SENSE extension for Chrome (version ${manifest.version})

1. Unzip this file. You should get a folder that contains manifest.json.
2. In Chrome, open chrome://extensions and turn on Developer mode (top right).
3. Choose Load unpacked and select the folder that contains manifest.json.
4. Pin SENSE from the puzzle-piece menu.
5. Select text on a web page and press Alt+Shift+S. Press Alt+Shift+I to list the images on a page.

Server: ${server || 'http://localhost:8787 (your own computer). Change it in the SENSE popup, under Settings.'}
SENSE only runs when you ask, and only on the page you use it on.
`;

const zip = new AdmZip();
(function add(dir, rel) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if ((!rel && SKIP.has(e.name)) || e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) add(full, r);
    else {
      let buf = fs.readFileSync(full);
      if (server && (e.name.endsWith('.js') || e.name.endsWith('.html'))) buf = Buffer.from(buf.toString('utf8').replaceAll('http://localhost:8787', server));
      zip.addFile(r, buf);
    }
  }
})(src, '');
zip.addFile('INSTALL.txt', Buffer.from(INSTALL));

fs.mkdirSync(out, { recursive: true });
const file = path.join(out, 'sense-extension.zip');
zip.writeZip(file);
fs.writeFileSync(
  path.join(out, 'extension-info.json'),
  JSON.stringify({ version: manifest.version, bytes: fs.statSync(file).size, server: server || null }),
);
console.log(`pack-extension: wrote sense-extension.zip (${fs.statSync(file).size} bytes, version ${manifest.version}${server ? `, server ${server}` : ''})`);
