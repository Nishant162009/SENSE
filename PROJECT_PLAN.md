# SENSE project plan

## Architecture
- `web/`: React, TypeScript, Vite, Tailwind. Documents stored in IndexedDB, settings in localStorage. No accounts.
- `server/`: Express. Holds the Adaption credentials. Planned endpoints: `/api/ask`, `/api/simplify`, `/api/describe-image`, `/api/health`, `/api/usage`.
- `extension/`: Manifest V3. Content script reads only the user's selection or a chosen image. Permissions: `activeTab`, `scripting`, `storage`.
- AI service layer: one `AIProvider` interface (`chat`, `vision`) with an Adaption implementation, so the provider can be swapped in one file.
- Client-side, no credit cost: PDF.js, Mammoth, Tesseract.js, Web Speech API.
- Grounding: send only relevant document chunks; answers separate "From your document" from "Additional explanation".

## Phases
| Phase | Scope | Status |
|---|---|---|
| 0 | Plan, audit, docs | Done |
| 1 | Web shell: landing, workspace, upload, explore, settings, read-aloud | Done; confirmed working by the team lead |
| 2 | Document intelligence (PDF/DOCX, Q&A, summaries, simplify, terms, overview) | Re-verified in Chromium against a mock; live Adaption test pending. OCR deferred |
| 3 | Image and diagram understanding | Built; tested against a mock; live vision test pending (`npm run check -- --vision`) |
| 4 | Assistant modes and context | Built for documents (history, explain again, examples); tested against a mock; live test pending |
| 5 | Audio polish | Built (skip, progress, live speed, voice choice, optional voice input); tested with mocked speech; real-audio test pending |
| 6 | Chrome extension | Built; logic tested with a mocked Chrome API (41 checks); NOT yet loaded in real Chrome; real-server and real-model tests pending |
| 7 | Adaptive preferences | Built; web tests (26) and extension tests (48) pass against mocks; screen reader and real-Chrome checks pending |
| 8 | Testing, report, pitch script | Done for what can be tested without your key; live model, real Chrome, audio and screen reader tests pending |

## Adaption API facts (from their docs)
- Endpoint `POST https://api.prod.adaptionlabs.ai/api/v1/chat/completions`, OpenAI-compatible, Bearer auth.
- Image input is supported (https or data URL) on some models. Chosen model `gemma-4-31b-it` accepts text and images.
- No balance endpoint seen; each reply includes token usage, which SENSE uses for an estimate.

## Credit protection rules
Cache by input hash, small test inputs first, daily call cap in `.env`, no repeated processing of the same document, warn before heavy features.
