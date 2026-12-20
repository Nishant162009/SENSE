# SENSE demonstration workflow (about 5 minutes; 90-second version below)

**Before you start (do this once, off camera)**
1. `server/.env` has your real key. In `server/` run `npm run check -- --chat --vision` (two tiny calls) and confirm both pass. If vision fails, do not demo images live; see "If something fails".
2. Start the server (`npm run dev` in `server/`) and the web app (`npm run dev` in `web/`). Load `extension/` unpacked in Chrome and pin it. Run `ALLOWED_EXTENSION_IDS` empty for the demo.
3. Open the web app once, then ask one question on each sample so answers are cached and instant on stage (cache hits cost no credits).
4. Files for the demo are in `demo/`: `sample-physics-ohms-law.pdf`, `sample-biology-photosynthesis.docx`, `sample-circuit-diagram.png`.

**Part 1: documents (web app)**
1. Landing page: Tab once to show the skip link; open the workspace.
2. Upload `sample-physics-ohms-law.pdf`. Show the sections. Press "Read aloud" on a section; show Pause, Next, speed.
3. Ask "What does Ohm's law say?" Point out the two labelled blocks: "From your document" and "Added by SENSE". Press Explain again: Step by step.
4. Ask something the PDF does not cover (for example "Who discovered Ohm's law?"). Show that it says the document does not say.

**Part 2: diagrams**
5. Upload `sample-circuit-diagram.png`. Press "Describe and explain". Read the four parts: what is visible, labels, what it likely means, what is unsure.
6. Ask a follow-up: "What happens if the bulb breaks?"

**Part 3: the extension**
7. Open any educational web page. Select a hard paragraph, press Alt+Shift+S, choose Simplify, then Read aloud. Show Escape closes the panel and focus returns.
8. Right-click a diagram on the page and describe it.

**Part 4: your preferences**
9. Settings: set Largest text and High contrast; show it applies at once. Turn on "Read new answers aloud automatically". Save preferences to a file and load it in the extension popup.

**If something fails**
- Server unreachable: the app shows a clear message; restart the server.
- Credit cap reached (HTTP 429): raise `MAX_AI_CALLS_PER_DAY` or use cached questions.
- Image rejected by the model: switch `ADAPTION_MODEL` to another vision-capable model from `/api/models`.
- Browser has no speech voices: demo on Chrome or Edge.
- Say plainly that AI answers can be wrong; do not claim OCR, universal website support or access to other apps.

**90-second version:** steps 2, 3, 5, 7.
