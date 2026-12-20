# SENSE: AI accessibility companion

SENSE helps students who are blind or have low vision understand documents, images, and diagrams by listening and asking questions.
Built for the ATLAS Hackathon 2026, track TC3 "Accessible Everything".

**Status: all phases built (Phase 8 done). Still to verify by hand: the live Adaption model, the extension in real Chrome, real audio and screen readers.** See `DEMO_WORKFLOW.md`, `ARCHITECTURE.md`, `PITCH_SCRIPT.md`, `report/SENSE-Project-Report.pdf`. Sample files for a demo are in `demo/`. The web app reads text, PDF (with selectable text) and Word files, describes images and diagrams, answers questions, and reads aloud. The Chrome extension (`extension/`) explains, simplifies and reads aloud selected webpage text and describes images on a page. Live captions (`/captions`) turn speech heard by the microphone into large text with a downloadable transcript and .srt file. Scanned-PDF OCR is not built yet.

## Folder layout

```
sense/
  web/         React + TypeScript + Vite + Tailwind (the app people use)
  server/      Node + Express (the ONLY place the Adaption key lives)
  extension/   Chrome extension (Manifest V3, plain JavaScript, no build step)
```

## Run it

Needs Node.js 20 or newer (`node -v`).

**Terminal 1: server**
```
cd server
npm install
```
Create your settings file if you do not have one: `copy .env.example .env` (Windows) or `cp .env.example .env` (Mac/Linux). Then:
```
npm run dev
```

**Terminal 2: web app**
```
cd web
npm install
npm run dev
```
Open http://localhost:5173.

## Settings: `server/.env`

```
ADAPTION_API_KEY=your key
ADAPTION_API_BASE_URL=https://api.prod.adaptionlabs.ai
ADAPTION_MODEL=gemma-4-31b-it
MAX_AI_CALLS_PER_DAY=200
```
- The base URL is the host only. The server adds `/api/v1/chat/completions`.
- Keep the key in this file only. Never in `web`, never committed, never pasted in chat.
- Restart the server after editing (Ctrl+C, then `npm run dev`).

## Check your Adaption setup (cheap, do this first)

In the `server` folder:
```
npm run check
```
Lists the models your key can use and confirms `ADAPTION_MODEL` is among them. It does not generate any text.

```
npm run check -- --chat
```
Also sends ONE tiny message (a few dozen tokens). Use it once to confirm the key works end to end.

```
npm run check -- --vision
```
Sends ONE tiny generated picture (red on the left, blue on the right) and asks for its colours. Use it once to confirm the model really accepts images before testing Phase 3.

## Test without spending credits

A fake Adaption server is included.
1. Terminal A, in `server`: `npm run mock`
2. In `server/.env`, temporarily set `ADAPTION_API_BASE_URL=http://localhost:9999` (any key text works).
3. Restart the server. Answers will be fake placeholders, which is fine for testing the screens.
4. Put the real base URL back when done.

## Describing images (Phase 3)

Add a PNG or JPG in the workspace, open it, and choose Describe and explain this image. SENSE shrinks the picture in your browser, sends it to the server, and shows four parts: what is visible, text and labels read from the image, what it likely means (SENSE's interpretation), and what is unsure. You can then ask follow-up questions. The first description is saved in your browser with the image, so reopening it uses no credits.

## Audio

Read aloud works on a whole document, a section, an answer, or an image description. The bar at the bottom has Pause or Resume, Previous, Next, Stop, and a speed menu. Choose a reading voice in Settings. Under the question boxes, Speak your question is optional dictation; it only appears in browsers that support it, and Chrome and Edge send the speech to an online service.

## How credits are protected

- Only the few passages that match your question are sent, never the whole document.
- Identical requests are answered from a server cache and cost nothing (cache is cleared when the server restarts).
- `MAX_AI_CALLS_PER_DAY` stops further AI calls once reached.
- The Ask panel shows today's call count and an estimated credit use. This is SENSE's own estimate from token counts, not your account balance.

## Accessibility features

Skip link, keyboard-operable controls, visible focus, focus moves to the page heading on navigation and to each new answer,
semantic landmarks, text size up to 175%, high-contrast theme, reduced-motion control, Atkinson Hyperlegible font,
read-aloud with pause, stop, and speed. AI answers are requested as plain text so screen readers do not read out symbols.

## Known limitations

- Scanned PDFs and images have no readable text yet (OCR and image description are later steps).
- Images inside Word and PDF files are not described yet.
- PDF paragraph detection is a best guess from line spacing. Multi-column layouts and tables may read out of order.
- Answers come from an AI model and can be wrong. Check important facts against the source.
- Not yet tested with a screen reader or on multiple browsers. AI calls have not yet been tested against the live Adaption service by the assistant.
- Large documents are stored whole in the browser and may be slow on very big files.

## Your preferences (Phase 7)

SENSE adapts only to choices you make on the Settings page: text size, contrast, motion, explanation style, answer length, reading speed, reading voice, and "Read new answers aloud automatically" (off by default). They are saved in your browser, apply at once, and can be reset. Explanation style and answer length can also be switched while you work, above the question box. SENSE does not guess anything about you from how you use it.

Settings can be saved to a file (`sense-preferences.json`) and loaded into another browser or into the Chrome extension popup (Settings, then Load preferences). The extension uses the subset it supports: style, length, text size, contrast and reading speed. The file has only your choices, never documents or usage.

## Chrome extension (Phase 6)

See `extension/README.md` for install steps, what it does, permissions, privacy and limits.
Short version: open `chrome://extensions`, switch on Developer mode, choose "Load unpacked", pick the `extension/` folder. The SENSE server must be running (`cd server && npm run dev`).


## Dark mode and optional login (Supabase)

**Theme:** Settings has Follow my device, Light, or Dark, and the sidebar switch toggles it. High contrast overrides both.

**Login is optional.** Without it, SENSE works as a guest and documents stay in this browser. To turn it on:
1. Create a free project at supabase.com. In Project Settings, then API, copy the Project URL and the `anon public` key.
2. Put them in `web/.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then restart the web app. Never use the `service_role` key.
3. In Supabase, Authentication, URL Configuration: set Site URL to http://localhost:5173 (and your public web address later). Email sign-in is on by default. For quick testing you can switch off Confirm email.
4. To make AI calls require a login (protects your credits once public), set in `server/.env`: `REQUIRE_AUTH=true`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`. The Chrome extension has no login yet and would be refused, so leave this off if you demo the extension.


## Extension download

The Extension page (`/extension`) offers `sense-extension.zip` for download. It is built from the `extension/` folder automatically before `npm run dev` and `npm run build` (or run `npm run pack:extension` in `web`). The generated files in `web/public/downloads/` are meant to be committed so a deployment that only has the `web` folder still serves the download.

- To point the download at your public server, build with `SENSE_SERVER_URL=https://your-server` set (no path). Otherwise it defaults to `http://localhost:8787`.
- The extension has a fixed ID, `hkkmilfedgdphelhmcaljmmcdomehace`, because `extension/manifest.json` contains a public `key`. Put that ID in `ALLOWED_EXTENSION_IDS` in `server/.env` to make the server accept only this extension. If you had loaded the extension before this change, remove it and load it again (its ID changed).
- Chrome cannot install a downloaded extension in one click. Users unzip it and use Load unpacked. One-click install needs the Chrome Web Store.

## Privacy, permissions and legal pages

- The footer links to Privacy, Cookies and storage, Terms of use, and an Accessibility statement (`/privacy`, `/cookies`, `/terms`, `/accessibility-statement`). The text lives in `web/src/pages/LegalPage.tsx`. **Before going public:** set `CONTACT_EMAIL` in `web/src/lib/site.ts`, decide which country's law applies in the Terms, and have a lawyer review the pages. They describe how SENSE works today and are not legal advice.
- SENSE asks before it uses the microphone, and before the first time anything is sent to the AI (`web/src/lib/consent.ts`, `components/ConsentDialog.tsx`). Choices are stored in the browser, shown in Settings under Privacy and permissions, and can be taken back. "Delete all my data on this device" is on the Privacy and Cookies pages and in Settings.
- Choosing the Visual impairment profile also offers voice setup (the microphone question). The person can say no.
- The Chrome extension has its own, separate privacy behaviour (see `extension/README.md`) and does not use these dialogs.

## Hosting

See `DEPLOY.md` for step-by-step hosting on Render (free): `render.yaml` creates the website and the server. The server has a per-visitor rate limit (`RATE_LIMIT_PER_10_MIN`) besides the daily cap.
