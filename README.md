# ResumeForge

Frontend (static, Vercel) + Express API (Render) + PostgreSQL (Render).

```
frontend/   index.html (Today + login), welcome.html, settings.html, resume.html, sheet.html, cat.html, study.html, pomodoro.html, friends.html, shell.js, help.js (page help and glossary), pomo.js, tour.js, base.css, config.js -> Vercel
backend/    server.js, rooms.js, leetcode.js, practice.js, profile.js, sheets.js, study.js, package.json -> Render
extension/  browser extension for LeetCode (not deployed, see LeetCode sheets below)
render.yaml                              -> Render blueprint (API + database)
```

## Run locally
1. Create a local Postgres database, or use a Render/Neon connection string.
2. `cd backend && npm install && cp .env.example .env` (Windows: `copy .env.example .env`), then edit `.env`.
3. `npm run dev` (API on :3000)
4. In another terminal: `cd frontend && npx serve -l 5173` and open http://localhost:5173

## Deploy
### 1. Push to GitHub
Create a repo and push this whole folder.

### 2. Backend + database on Render
- Render dashboard > New > Blueprint > pick the repo. It reads `render.yaml` and creates the web service and the Postgres database, wiring `DATABASE_URL` and a generated `JWT_SECRET`.
- When prompted, enter `FRONTEND_URL` (you can set a placeholder now and update it after step 3). There is no AI key to set: the server has none.
- Wait for the deploy, then open `https://<your-service>.onrender.com/health`. You should see `{"ok":true}`.
- Tables are created automatically on first start.

### 3. Frontend on Vercel
- Edit `frontend/config.js`: `window.API_URL = 'https://<your-service>.onrender.com';` and commit.
- Vercel > Add New Project > import the repo > set **Root Directory** to `frontend`. Framework preset: Other. No build command. Deploy.

### 4. Connect them
- In Render > your service > Environment, set `FRONTEND_URL` to your Vercel URL (e.g. `https://resumeforge.vercel.app`, no trailing slash). Add your custom domain too if you use one, comma separated. Redeploy.

## Notes
- Render free web services sleep when idle, so the first request can take ~30-60 seconds. The page pings `/health` on load to wake it early.
- Free databases have time/size limits that change. Check Render's current terms, or use Neon/Supabase and paste their connection string as `DATABASE_URL`.
- Use a strong `JWT_SECRET`, keep secrets such as `DATABASE_URL` and `JWT_SECRET` only on the server, and set a real domain with HTTPS (Vercel and Render provide this).

## Accounts, Getting started and Help
Creating an account asks for email, password (twice), full name, date of birth and what the person is preparing for (`backend/profile.js` checks them; 13 is the youngest age allowed). Only accepted friends see the name, and nobody else sees the date of birth. They can be changed later under **Settings**, Profile (`GET/PUT /api/me`).

`frontend/welcome.html` (**Help and guides** in the sidebar) opens after sign-up. It has seven steps that fit the window without scrolling. Four have a short animated demo: practise, plan and focus, resume, and set up (how to add the Gemini key and the extension, and link LeetCode). Three are reference text from `frontend/help.js`: each page (`welcome.html#h-<page>`), the glossary (`welcome.html#g-<term>`) and keyboard shortcuts. Search (Ctrl K) offers the same pages and terms once you type.

**Getting started** on Today is the checklist (`CHECKLIST` and `checklistState` in `help.js`, tested in `tests/help.test.js`): turn on AI, follow a sheet, link LeetCode, add the extension, tick a CAT task, add a study document, start a resume. Which items show depends on the goal. Each is checked against the server (or this browser, for the key and the extension), and Today re-checks when you come back to the tab. The extension item does not count on phones. **Hide** stores `rf_guide_hidden:<email>`; Settings, Appearance brings it back. Today also shows a card for today's CAT tasks (placed as `cat.html` places them) and the newest study folder; for CAT-only accounts the LeetCode panels are hidden. People preparing only for CAT see the plan first and are not asked to set up LeetCode. The demos are SVG drawings with a timeline in `frontend/tour.js`, not video files: edit a scene there when the app changes. The extension is offered as a ZIP of this repository's `main` branch, so the repository must stay public for that link to work.

## LeetCode sheets
`frontend/sheet.html` (**LeetCode sheets** in the sidebar) lists sheets of LeetCode questions to solve on LeetCode itself; `sheet.html?s=<id>` opens one.
- **Roadmaps:** A to Z sheet (326 questions from first loops to hard DP), Blind 75, NeetCode 150, Top Interview 150, LeetCode 75 and Top 100 Liked. LeetCode Premium questions are left out, so some have fewer questions than their name says.
- **By topic:** 21 sheets with the most solved free questions on a topic, easy to hard.
- **By number:** every free algorithm question on LeetCode (3,181 in December 2026), 500 numbers to a sheet.

Each sheet has its own tracker: progress in all and per group, search by title or number, and filters. **Follow this sheet** makes it the one Home takes its next problem and progress from; a person follows one at a time (`users.sheet`). Progress belongs to the question, so a solved one counts in every sheet it is in.

**Where things are:** `backend/sheets.json` has the roadmaps and topic sheets as groups of LeetCode slugs, `backend/sheets.js` adds the number sheets, and `backend/problems.json` has every question: `num`, `slug`, `title`, `difficulty` (E/M/H) and `topic`. On every start the server copies questions missing from the `problems` table into it and fills in an empty `num`; it never overwrites other values. To add a sheet or a question, edit those two files and run `node --test tests/*.test.js`. New LeetCode questions are not added by themselves.

A problem is complete only when LeetCode confirms it; nobody can tick one by hand.

1. **Link LeetCode:** the user puts a short code in their LeetCode profile summary, which proves the account is theirs. A username can be linked to one account here.
2. **Solve** opens the problem on LeetCode and starts a practice session.
3. With the **browser extension**, a panel on the LeetCode page has **Help with AI**: up to 3 hints a session from the code in the editor, each more specific, never a solution. When LeetCode accepts a submission the problem is marked complete by itself, also if the tab is closed right away: the extension keeps asking for about two minutes, and open sheet pages update without a reload. Closing a problem's tab checks it once more in any case. While a Pomodoro timer is active, the panel also shows the time left, on every LeetCode page, with Pause and Resume (not for a lobby timer, which is paused on ResumeForge).
4. Without the extension, **Mark complete** on the sheets page does the check.

Either way the server asks LeetCode for the account's accepted submissions and counts only one made since the session started. The problem is then solved on the Home and Friends pages too.

**Installing the extension** (Chrome or Edge on a computer): open `chrome://extensions`, turn on **Developer mode**, press **Load unpacked** and choose the `extension` folder. Then open ResumeForge once while logged in; the extension takes the login and the Gemini key from there and keeps them in its own storage in that browser. After changing its files, press its reload button on that page and reload open tabs. The site and API addresses are written at the top of `background.js`, in `panel.js` and in `manifest.json`; change them there if either moves.

**LeetCode has no official API.** `backend/leetcode.js` is the only file that talks to it, using the queries its own site uses. If they change, checks fail with "Could not reach LeetCode", nothing is marked complete, and the server log shows the new answer. LeetCode lists only about the last 20 accepted submissions, so mark a problem complete soon after solving it.

Tables: `leetcode_accounts`, `practice_sessions` (with the hints), `completions` and `activity` (what each person solved and when, from which all counts are derived). The `dsa` table and the `judge` and `ord` columns of `problems` are left from the old in-app editor and are no longer read. Limits are optional environment variables, listed in `backend/.env.example`. After adding questions to `problems.json`, run `node validate-slugs.js <slug> ...` in `backend/` to check them against LeetCode (about a second each; without slugs it checks all of them, which takes over an hour).

## CAT 2027 tracker
`frontend/cat.html` (**CAT 2027** in the sidebar) is a checklist of two things a day, from `frontend/cat-2027.md`: RC every 3rd study day, VA every 2nd, Quant and DILR in the rest; a mock day has the mock and its analysis. It has Today, Week and Month views, section and phase filters and an .ics export (all-day entries). The markdown file is the only copy of the plan: edit its tables and reload. Ticks are keyed by date and title, so changing either in a row clears its tick and detaches its saved resources and quiz scores.

**Rest and missed days:** rows of type `rest` are the planned rest days, 10 weekdays in a full month. Switching one on a day view slides that month's pairs along, so days keep two things (an extra rest day doubles up at the end of the month). Work left undone on a past day moves to the next study day until it is ticked, never onto exam day.

**Question bank:** every subtopic in the Questions tab has about 35 single questions (Quant, VA) or 12 sets (LR, DI, RC) that need no AI key. They live in `backend/cat-questions/<topic>.json` and are copied into the `cat_bank` table when the server starts, so add or correct them there; add new entries at the end. The page reads the table only when Start is pressed, and gets 5 questions or one set, new ones first.

**AI resources and quiz:** every task except reminders and the exam has both buttons (they need the user's Gemini key).
- **AI resources** writes a summary, key points, steps, videos and links, with a chat for more. A YouTube link is kept only when YouTube confirms the video; a web link only when Gemini really searched Google, which free keys cannot do. The rest open a YouTube or Google search.
- **AI quiz** is 5 to 10 timed multiple-choice questions by section, handed in when the time runs out. Reloading the page during a quiz drops that attempt.
- **Learning score** of a day, 0 to 100: for each task on it, half for ticking it and half for its best quiz, averaged.

Resources, chat (last 40 messages), the latest quiz and all quiz scores are stored in Postgres (`cat_ai`, one row per task, `GET/PUT /api/cat`). Ticks and rest-day changes are saved only in that browser (`localStorage`, per account); the server is only told which tasks were ticked and when, for the Friends page. Tests: `node --test tests/*.test.js`.

## Study folders
`frontend/study.html` (**Study folders** in the sidebar) holds folders of the user's documents; `study.html#<id>` opens one. Three tabs, **Notes**, **Questions** and **Ask**, each make their kind from the folder and list what was made, newest first: notes (1 to 15 sections of short points), multiple-choice questions (1 to 15) or an answer to a question. Notes and questions take an optional topic; an answer says so when the documents do not cover the question. A question set can be taken in the page: pick an option and it is marked right or wrong, with a score at the end (picks are not saved). One request runs at a time. Each document has a checkbox: Make uses only the checked ones (the choice resets on reload). Each one cites its sources as [n] and lists them under **Sources used**. It needs the user's Gemini key; the model is **Study folders** in AI settings.

How it works (retrieval-augmented generation, sized for the free tiers):
- **Upload:** the browser reads the text (PDF with pdf.js from jsDelivr, or a text file), cuts it into ~1,200-character chunks with overlap (`frontend/study.js`) and sends 40 at a time. The server embeds them with `gemini-embedding-001` (768 numbers each) and stores the text and vector in Postgres. Files themselves are never stored, so Render's disk is not needed. When Google's free-tier limit answers 429, the page waits 30 seconds and sends the same batch again.
- **Make:** the topic is embedded and the 12 closest chunks are found by cosine similarity in Node (`backend/study.js`); without a topic, 12 chunks are shared out document by document in turn, so a short document still gets its share. With some documents unchecked, only their chunks are searched (`docs` in the request, always within the folder). They go to the chosen Gemini model with the request for notes or questions.
- **Limits:** 600 chunks (~700k characters) a document and 3,000 chunks a user, about 12 MB of the database. Scanned PDFs have no text to read, and Word or slide files should be saved as PDF first.

Tables: `study_folders`, `study_docs`, `study_chunks` (text and `emb`, a BYTEA of float32), `study_items` (made notes and questions). Deleting a folder deletes everything in it.

## Settings
`frontend/settings.html` (**Settings** in the sidebar; `settings.html#profile`, `#password`, `#ai`, `#appearance`, `#data` or `#account` opens one section).
- **Password:** `PUT /api/me/password` with the current and the new password. It sets `users.tokens_after`, so every token issued before then stops working (other browsers and the extension are logged out) and the browser that changed it gets a fresh token. A wrong current password is a 403, not a 401, so the page does not log out.
- **Delete account:** `DELETE /api/me` with the password. Every table references `users` with `ON DELETE CASCADE`, and `rooms.forget` takes the user out of any lobby and its invites.
- `requireAuth` reads `tokens_after` with one primary-key lookup per request, so a deleted account's token stops working at once. Both endpoints allow 10 tries per user per 15 minutes.

## Focus timer (Pomodoro)
`frontend/pomodoro.html` (**Focus timer** in the sidebar) runs 25 minutes of focus, then a 5 minute break, with 15 minutes after every 4th session (**Timer settings** changes all three, 1 to 90 minutes); each phase waits for you to start it. While a timer is running, paused or just finished, every other page shows it in its header, beside the title (`frontend/pomo.js`, loaded before `shell.js`). It is saved only in that browser (`localStorage`, per account), so it keeps counting across pages and reloads. Space starts and pauses, R resets. The flight between the page and the header is a cross-document view transition; browsers without it slide the timer in. The browser extension shows the timer on LeetCode as well; it reads it from an open ResumeForge tab, and keeps counting after that tab is closed. Pausing or resuming there is written back to ResumeForge, at once if a ResumeForge tab is open, otherwise when one is next opened.

**Lobby:** **Open or join a lobby** on that page gives a 6-character code and an invite link (`pomodoro.html#CODE`; someone signed out logs in first). Up to 20 people share one timer, and anyone in the lobby can start, pause, reset or change its lengths. Browsers fetch it every 3 seconds (`/api/rooms`, `backend/rooms.js`); someone not heard from for 90 seconds is no longer listed. The user's own timer pauses while they are in a lobby. Lobbies are kept in the API's memory, not in Postgres: a restart or deploy closes them, and a timer that was running goes on as each person's own.

## Friends
`frontend/friends.html` (**Friends** in the sidebar) adds people by the email of their account; nothing is shared until they accept, and either side can remove the other.
- **Compare:** each friend is a small card with two bars, yours over theirs; clicking it opens a window with the same for each kind of work and what each of you finished. The bars show what was finished since midnight on your clock: LeetCode problems, CAT tasks and focus sessions, one point each. **Done today** lists the same things as they happen. The page asks the server every 5 seconds, other pages once a minute for the sidebar count (requests and lobby invites).
- **Lobby:** **Invite to lobby** opens a Pomodoro lobby if you are not in one and shows the friend a **Join their lobby** button for as long as you are there.

Postgres holds `friends` (one row per pair, `ok` once accepted) and `activity` (one row per finished item). Solved problems are recorded when LeetCode confirms them; the browser reports CAT ticks and focus sessions (`/api/activity`) and does not resend one that fails. Only things finished from this version on are counted.

## AI: bring your own key (Google Gemini)
ResumeForge has no AI of its own and never uses a built-in or shared key. AI features stay off until a user adds their own Google Gemini API key under **Settings**, AI, or **AI settings** in Search (Ctrl K) on any page (get one at https://aistudio.google.com/apikey). The key is saved only in that browser, sent with each AI request through the API to Google, and never stored or logged on the server.

- **Models:** AI settings lists every Gemini model the key can use and has one model per feature: quick fixes (Flash-Lite picked), analysis (ATS check, job match, import; Pro picked), LeetCode hints (gemini-2.5-flash picked), CAT resources (gemini-3.5-flash-lite picked) and CAT quiz (gemini-4-hydrogen picked); any can be changed
- **Busy models:** when Google says a model is overloaded, the server tries it twice more. The CAT page also works in small requests (key points, videos and links apart; a quiz as its passage, then up to 5 questions at a time) and keeps the parts that arrive.
- **ATS check tab:** paste or upload (PDF) a job description, or give a target role if there is none. Each suggestion points at one line of the resume and has **Fix with AI**, which rewrites that line (Action–Context–Result) and updates the resume.
- **Job match tab:** skills that match or are missing, strong points to emphasise, and a recommended order for sections, entries and bullets, which can be applied with one click (undo with Ctrl+Z).
- **Import resume (dashboard):** upload a resume PDF or paste LaTeX (.tex) code; Gemini copies its content into a new resume that is edited the normal way.

## Interface
Pages: **Help and guides** (`welcome.html`), **Settings** (`settings.html`: profile, password, AI key, theme, what is saved where, delete account), **Today** (`index.html`: login, then the next problem in the sheet you follow, your progress in it and recent resumes), **LeetCode sheets** (`sheet.html`), **CAT 2027** (`cat.html`), **Study folders** (`study.html`), **Pomodoro** (`pomodoro.html`), **Friends** (`friends.html`) and **Resume** (`resume.html`, opens on your list of resumes; `#new` starts one, `#<id>` opens one). The visual system (colors, type, spacing, signature tally strip) is in `DESIGN.md`. `frontend/shell.js` adds the shared sidebar, the light/dark toggle (dark by default) and the Ctrl/Cmd+K command palette. The resume editor can insert a line with your solved-problem stats (Achievements, **Insert LeetCode stats**).
