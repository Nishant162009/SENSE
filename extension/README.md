# SENSE Chrome extension (Phase 6)

Manifest V3. Plain JavaScript, no build step. It uses the same SENSE server as the web app, so the Adaption key never leaves the server.

## Install (development)
1. Start the server: `cd server && npm run dev` (needs `server/.env`, see the main README).
2. Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select this `extension/` folder.
3. Optional: copy the extension's ID from that page into `ALLOWED_EXTENSION_IDS` in `server/.env` and restart the server. This makes the server accept only your extension. Leave it empty during development.
4. If the server is not on `http://localhost:8787`, open the SENSE toolbar popup, then Settings, and change the server address.

## Use
- **Selected text:** select text on a page, then press **Alt+Shift+S**, or right-click and choose "Explain selected text with SENSE", or open the toolbar popup and press "Explain selected text". Choose Simplify, Summarize, Explain terms, Give an example, Read aloud, or type a question.
- **Images and diagrams:** press **Alt+Shift+I** (or the popup button) to get a keyboard-friendly list of the images on the page, with their alt text. Choose one to have it described. You can also right-click an image and choose "Describe this image with SENSE". Then ask follow-up questions.
- Results are labelled: "From the selected text" is what the page says; "Added by SENSE" is general knowledge; for images, "What I can see" is kept apart from "What it likely means".
- **Keys:** Tab moves inside the panel, Escape closes it and returns focus to where you were. Reading aloud has Pause, Resume, Stop and speed. Shortcuts can be changed at `chrome://extensions/shortcuts`.
- The popup has style, answer length, reading speed, text size, contrast and server address settings.

## Permissions (kept to the minimum)
| Permission | Why |
|---|---|
| `activeTab` | Lets SENSE work on the one tab you use it on, only after you press the toolbar button, a shortcut, or a right-click item. No access to other tabs. |
| `scripting` | Adds the SENSE panel to that tab when you ask. Nothing is injected beforehand. |
| `contextMenus` | The two right-click items. |
| `storage` | Remembers your settings in this browser (not synced). |

There are no host permissions and no always-running page scripts.

## Privacy
- Only the text you selected, or the one image you chose, is sent to the SENSE server (and from there to the AI service).
- The page address and page title are **not** sent. Nothing about other tabs or browsing history is read or stored.
- Nothing from the page is saved by the extension. The panel keeps its conversation in memory until you close it.
- Reading aloud uses the browser's own speech engine.

## How images are captured
First SENSE tries to read the picture directly and shrinks it to at most 1280 pixels. Websites often forbid that for pictures hosted elsewhere, so SENSE then scrolls the image into view, briefly hides its own panel, takes a screenshot of the visible tab (allowed by `activeTab`) and crops the image from it. This also works for inline SVG charts. A very large image is cropped to what fits on screen.

## Limits (do not claim more than this)
- Works on ordinary webpages only. Chrome blocks extensions on `chrome://` pages, the Chrome Web Store, and the built-in PDF viewer; SENSE says so.
- Text inside iframes and some web apps (for example canvas-based editors) cannot be selected by SENSE.
- Pictures set as CSS backgrounds are not listed. Pictures still loading, hidden, or smaller than 48 pixels are skipped.
- At most the first 12,000 characters of a selection are used; the panel tells you when the selection is longer.
- Each action is one AI call and counts toward the server's daily cap.
- The extension does not see other applications or the rest of the computer.

## Tests
`tests/e2e.mjs` runs the real `background.js` and `content.js` against a mocked Chrome API in headless Chromium, with a stand-in server. See the development log for exactly what it does and does not prove. Run: `cd extension/tests && npm i --no-save playwright axe-core && npx playwright install chromium && node e2e.mjs`.
