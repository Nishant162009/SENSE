# SENSE technical architecture

## Overview
Three parts share one backend and one design language.

```
 Browser (web/)                      Chrome (extension/)
 React + TS + Vite + Tailwind        Manifest V3
 IndexedDB: documents                service worker + injected panel
 localStorage: preferences           chrome.storage: preferences
 Web Speech API: read aloud          Web Speech API: read aloud
        \                                  /
         \   HTTPS, JSON, no secrets      /
          v                              v
              SENSE server (server/)
              Express: validation, cache, daily cap, usage estimate
              AIProvider layer (adaption.js): chat + vision
                         |
                         v  Bearer key (server .env only)
              Adaption AI  POST /api/v1/chat/completions
              model gemma-4-31b-it (text and image input)
```

## Components
**web/** Pages: landing, workspace (upload, recent documents, explore, Ask SENSE, image panel, audio bar), settings. PDF text via PDF.js, Word via Mammoth, text recognition not built. Documents are split into about 1,000-character passages; a client-side TF-IDF lookup picks at most 5 passages per question, so the whole document is never sent. Images are shrunk to 1280 px before sending.

**server/** Holds the only secret (the Adaption key). Endpoints: `/api/ask`, `/api/transform` (simplify, summarize, terms, overview, example), `/api/describe-image`, `/api/usage`, `/api/models`, `/api/health`. Input is validated (size, shape, enums). Results are cached by a hash of the input; a configurable daily call cap returns HTTP 429 when reached. CORS allows only listed web origins and, optionally, listed extension IDs. The key is never logged.

**extension/** Permissions: `activeTab`, `scripting`, `storage`, `contextMenus`; no host permissions and no always-on content script. A panel is injected only when the person uses the popup, a shortcut (Alt+Shift+S text, Alt+Shift+I images) or a right-click item. It reads only the selection or one chosen image. The page address and title are never sent.

## Grounding and honesty rules (in the prompts and the UI)
- Document answers use three labelled parts; the server parses them into "From your document" and "Added by SENSE". If the model ignores the format the answer is shown as unlabeled, not as document-grounded.
- If the passages lack the answer the model must say "The document does not say."
- Image answers separate what is visible, labels copied from the image, interpretation, and what is unsure.
- Text in documents, images and pages is treated as untrusted data in the prompt.

## Credit protection
Cache by input hash; small inputs; at most 5 passages / 3 history pairs; daily cap in `.env`; usage estimated from token counts returned by the API (no balance endpoint was found); `npm run check` uses at most one tiny call.

## Data and privacy
No accounts. Documents live in the browser's IndexedDB. Preferences live in localStorage or `chrome.storage`. Only the question, the few relevant passages (or the image) and the chosen style and length are sent to the server and on to Adaption. Not stored on the server: documents, images or questions (only the in-memory cache and daily counts).

## Deployment (free-tier-compatible; not yet deployed by Claude)
Web: static build (`web/vercel.json` is included) on Vercel, Netlify or Cloudflare Pages. Server: any free Node host (for example Render or Railway). Set `VITE_API_BASE_URL` for the web build and `ALLOWED_ORIGINS` and `ALLOWED_EXTENSION_IDS` on the server. A public link is not yet created.

## Known technical limits
No OCR (scanned PDFs and photographed text are not read); images inside PDFs and Word files are ignored; multi-column PDFs may read in the wrong order; the extension does not see iframes, canvas apps or CSS background pictures; speech quality depends on the browser; server cache is in memory and resets on restart.
