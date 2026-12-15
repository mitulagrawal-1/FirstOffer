# ResumeForge – full-stack resume builder

Node + Express + SQLite backend, single-file vanilla JS frontend (no build step).

## Run it
1. Install Node 22.13+ (needed for the built-in `node:sqlite`).
2. `npm install`
3. `cp .env.example .env` and set `JWT_SECRET` (e.g. `openssl rand -hex 32`).
4. `npm start` and open http://localhost:3000

## Structure
- `server.js` – auth (bcrypt + JWT), resume CRUD (SQLite), bring-your-own-key AI proxy (`/api/ai`, `/api/ai/models`)
- `public/index.html` – whole UI: editor, live A4 preview, templates, auto-fit, PDF export (jsPDF), dashboard, AI panel
- `public/dsa.html` + `public/dsa-data.js` – DSA prep: a tracker for ~95 core interview problems (status, notes, topic progress, streak; links to LeetCode) and a LeetCode-style judge for 56 of them. Code runs in a Web Worker in the browser (JavaScript, or Python through Pyodide), with a time limit, visible examples on Run and every test on Submit. Progress and code are saved per user (`/api/dsa`).
- `public/base.css` – design tokens (see `DESIGN.md`), sidebar, buttons, command palette
- `public/shell.js` – shared sidebar, light/dark toggle (dark by default), Ctrl/Cmd+K palette. Keys on the Problems page: J/K move, Enter open, S solved, R revise later, F focus mode, / search

## Adding a judge problem
Add an entry to `JUDGE` in `public/dsa-data.js` keyed by its LeetCode slug (the slug must also be in `SHEET`): `fn` (method name), `p` (params), `desc`, and `tests` as `[[args], expected]`. Use `any: 1` when the answer array can be in any order, `any: 2` when nested arrays can be too.

## AI: bring your own key
ResumeForge has no AI key of its own. Each user opens **AI settings** (key icon in the header), picks Google Gemini, xAI Grok or Anthropic Claude, and pastes their own API key. The key is stored only in that browser (per account) and sent with each AI request; the server forwards it to the chosen provider and never stores or logs it. Usage is billed to the user's provider account. Without a key, AI stays off.

## Good next improvements
- Split `public/index.html` into modules or move to React/Vite
- More templates: add a `.tpl-x` CSS block and a matching entry in `pdf()`
- Password reset / email verification, OAuth (Google, GitHub)
- Swap SQLite for Postgres when deploying to multiple servers
- Import from LinkedIn/PDF; cover-letter generator; shareable public links
- Tests for the API (supertest) and PDF output
- Deploy behind HTTPS (Render, Railway, Fly.io); set a strong JWT_SECRET
