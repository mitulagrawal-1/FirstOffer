# ResumeForge

Frontend (static, Vercel) + Express API (Render) + PostgreSQL (Render).

```
frontend/   index.html (home + login), welcome.html, resume.html, dsa.html, sheet.html, cat.html, pomodoro.html, friends.html, shell.js, pomo.js, tour.js, base.css, config.js -> Vercel
backend/    server.js, rooms.js, leetcode.js, practice.js, profile.js, package.json -> Render
extension/  browser extension for LeetCode (not deployed, see LeetCode sheet below)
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

## Accounts and the setup guide
Creating an account asks for email, password (twice), full name, date of birth and what the person is preparing for (`backend/profile.js` checks them; 13 is the youngest age allowed). Only accepted friends see the name, and nobody else sees the date of birth. Accounts made before this have no details until their owner fills them in under **Your details** in the guide (`GET/PUT /api/me`).

`frontend/welcome.html` (**Setup guide** in the sidebar) opens after sign-up. It has four steps that fit the window without scrolling: practise, plan and focus, resume, and set up. Each has a short animated demo that covers several features, and the last one checks the Gemini key, the extension and the LeetCode link. People preparing only for CAT see the plan first and are not asked to set up LeetCode. The demos are SVG drawings with a timeline in `frontend/tour.js`, not video files: edit a scene there when the app changes. The extension is offered as a ZIP of this repository's `main` branch, so the repository must stay public for that link to work.

## DSA prep
`frontend/dsa.html` (**DSA** in the sidebar; practice list and revise queue on one page) has a tracker for ~95 core interview problems (status, notes, topic progress, streak, LeetCode links) and a LeetCode-style judge for all of them. Code is edited in Monaco (the VS Code editor) and runs in a Web Worker in the student's browser: JavaScript in `frontend/judge-worker.js`, Python through Pyodide with `frontend/judge.py`. There is a time limit; **Run** checks the examples, **Submit** checks every test.

**Where things are stored (Postgres):**
- `problems`: the questions, one row per LeetCode slug: `title`, `difficulty` (E/M/H), `topic`, `ord` (list order), `premium` (LeetCode Premium only), and `judge` (JSONB, null when the problem only links to LeetCode). `GET /api/problems` returns the whole table; the page loads it on open.
- `dsa`: each student's progress per problem (status, notes, saved code) via `GET/PUT /api/dsa`.

**Adding or editing questions:** edit rows in `problems` directly (e.g. in your database's table editor), or add them to `backend/problems.json`. On every start the server inserts any slug from `problems.json` that is missing from the table, and fills in `judge` and `premium` for rows where they are empty. It never overwrites existing values, so database edits are kept. To remove a question for good, delete it from both the table and `problems.json`.

`judge` fields: `fn` (method name), `p` (params, comma separated), `desc` (HTML), `tests` as `[[args], expected]` (the first `ex`, default 3, are shown as examples). Optional: `any: 1` (answer array in any order), `any: 2` (nested arrays too), `check: "palindrome"` (custom check), param types `name:list|lists|cycle|tree|node|graph` with `ret: list|tree|graph|val`, `inplace: 1`, and `mode: "design"|"codec"` with `m` (method signatures) for class problems.

## LeetCode sheet
`frontend/sheet.html` (**LeetCode sheet** in the sidebar) lists the same `problems` table by topic, for solving on LeetCode itself. A problem is complete only when LeetCode confirms it; nobody can tick one by hand.

1. **Link LeetCode:** the user puts a short code in their LeetCode profile summary, which proves the account is theirs. A username can be linked to one account here.
2. **Solve** opens the problem on LeetCode and starts a practice session.
3. With the **browser extension**, a panel on the LeetCode page has **Help with AI**: up to 3 hints a session from the code in the editor, each more specific, never a solution. When LeetCode accepts a submission the problem is marked complete by itself, also if the tab is closed right away: the extension keeps asking for about two minutes, and open sheet pages update without a reload. Closing a problem's tab checks it once more in any case.
4. Without the extension, **Mark complete** on the sheet does the check.

Either way the server asks LeetCode for the account's accepted submissions and counts only one made since the session started. The problem is then solved on the DSA, Home and Friends pages too.

**Installing the extension** (Chrome or Edge on a computer): open `chrome://extensions`, turn on **Developer mode**, press **Load unpacked** and choose the `extension` folder. Then open ResumeForge once while logged in; the extension takes the login and the Gemini key from there and keeps them in its own storage in that browser. After changing its files, press its reload button on that page and reload open tabs. The site and API addresses are written at the top of `background.js`, in `panel.js` and in `manifest.json`; change them there if either moves.

**LeetCode has no official API.** `backend/leetcode.js` is the only file that talks to it, using the queries its own site uses. If they change, checks fail with "Could not reach LeetCode", nothing is marked complete, and the server log shows the new answer. LeetCode lists only about the last 20 accepted submissions, so mark a problem complete soon after solving it.

Tables: `leetcode_accounts`, `practice_sessions` (with the hints) and `completions`, from which all counts are derived. Limits are optional environment variables, listed in `backend/.env.example`. After adding questions to `problems.json`, run `node validate-slugs.js` in `backend/` to check them against LeetCode (about a second each).

## CAT 2027 tracker
`frontend/cat.html` (**CAT 2027** in the sidebar) is a checklist of two things a day, from `frontend/cat-2027.md`: RC every 3rd study day, VA every 2nd, Quant and DILR in the rest; a mock day has the mock and its analysis. It has Today, Week and Month views, section and phase filters and an .ics export (all-day entries). The markdown file is the only copy of the plan: edit its tables and reload. Ticks are keyed by date and title, so changing either in a row clears its tick and detaches its saved resources and quiz scores.

**Rest and missed days:** rows of type `rest` are the planned rest days, 10 weekdays in a full month. Switching one on a day view slides that month's pairs along, so days keep two things (an extra rest day doubles up at the end of the month). Work left undone on a past day moves to the next study day until it is ticked, never onto exam day.

**AI resources and quiz:** every task except reminders and the exam has both buttons (they need the user's Gemini key).
- **AI resources** writes a summary, key points, steps, videos and links, with a chat for more. A YouTube link is kept only when YouTube confirms the video; a web link only when Gemini really searched Google, which free keys cannot do. The rest open a YouTube or Google search.
- **AI quiz** is 5 to 10 timed multiple-choice questions by section, handed in when the time runs out. Reloading the page during a quiz drops that attempt.
- **Learning score** of a day, 0 to 100: for each task on it, half for ticking it and half for its best quiz, averaged.

Resources, chat (last 40 messages), the latest quiz and all quiz scores are stored in Postgres (`cat_ai`, one row per task, `GET/PUT /api/cat`). Ticks and rest-day changes are saved only in that browser (`localStorage`, per account); the server is only told which tasks were ticked and when, for the Friends page. Tests: `node --test tests/*.test.js`.

## Pomodoro
`frontend/pomodoro.html` (**Pomodoro** in the sidebar) runs 25 minutes of focus, then a 5 minute break, with 15 minutes after every 4th session (**Timer settings** changes all three, 1 to 90 minutes); each phase waits for you to start it. While a timer is running, paused or just finished, every other page shows it in its header, beside the title (`frontend/pomo.js`, loaded before `shell.js`). It is saved only in that browser (`localStorage`, per account), so it keeps counting across pages and reloads. Space starts and pauses, R resets. The flight between the page and the header is a cross-document view transition; browsers without it slide the timer in.

**Lobby:** **Open or join a lobby** on that page gives a 6-character code and an invite link (`pomodoro.html#CODE`; someone signed out logs in first). Up to 20 people share one timer, and anyone in the lobby can start, pause, reset or change its lengths. Browsers fetch it every 3 seconds (`/api/rooms`, `backend/rooms.js`); someone not heard from for 90 seconds is no longer listed. The user's own timer pauses while they are in a lobby. Lobbies are kept in the API's memory, not in Postgres: a restart or deploy closes them, and a timer that was running goes on as each person's own.

## Friends
`frontend/friends.html` (**Friends** in the sidebar) adds people by the email of their account; nothing is shared until they accept, and either side can remove the other.
- **Compare:** each friend is a small card with two bars, yours over theirs; clicking it opens a window with the same for each kind of work and what each of you finished. The bars show what was finished since midnight on your clock: DSA problems, CAT tasks and focus sessions, one point each. **Done today** lists the same things as they happen. The page asks the server every 5 seconds, other pages once a minute for the sidebar count (requests and lobby invites).
- **Lobby:** **Invite to lobby** opens a Pomodoro lobby if you are not in one and shows the friend a **Join their lobby** button for as long as you are there.

Postgres holds `friends` (one row per pair, `ok` once accepted) and `activity` (one row per finished item). Solved problems are recorded when DSA progress is saved; the browser reports CAT ticks and focus sessions (`/api/activity`) and does not resend one that fails. Only things finished from this version on are counted.

## AI: bring your own key (Google Gemini)
ResumeForge has no AI of its own and never uses a built-in or shared key. AI features stay off until a user adds their own Google Gemini API key under **AI settings** in the sidebar, on any page (get one at https://aistudio.google.com/apikey). The key is saved only in that browser, sent with each AI request through the API to Google, and never stored or logged on the server.

- **Models:** AI settings lists every Gemini model the key can use and has one model per feature: quick fixes (Flash-Lite picked), analysis (ATS check, job match, import; Pro picked) DSA hints (gemini-2.5-flash picked), CAT resources (gemini-3.5-flash-lite picked) and CAT quiz (gemini-4-hydrogen picked); any can be changed
- **Busy models:** when Google says a model is overloaded, the server tries it twice more. The CAT page also works in small requests (key points, videos and links apart; a quiz as its passage, then up to 5 questions at a time) and keeps the parts that arrive.
- **Hints (DSA):** the Hint button on a problem sends the problem and your current code to the hint model and gets back a short nudge, never code; each press goes one step further.
- **ATS check tab:** paste or upload (PDF) a job description, or give a target role if there is none. Each suggestion points at one line of the resume and has **Fix with AI**, which rewrites that line (Action–Context–Result) and updates the resume.
- **Job match tab:** skills that match or are missing, strong points to emphasise, and a recommended order for sections, entries and bullets, which can be applied with one click (undo with Ctrl+Z).
- **Import resume (dashboard):** upload a resume PDF or paste LaTeX (.tex) code; Gemini copies its content into a new resume that is edited the normal way.

## Interface
Pages: **Setup guide** (`welcome.html`), **Home** (`index.html`: login, then what to practice next, the revise queue, recent resumes and a resume line built from your DSA progress), **DSA** (`dsa.html`), **LeetCode sheet** (`sheet.html`), **CAT 2027** (`cat.html`), **Pomodoro** (`pomodoro.html`), **Friends** (`friends.html`) and **Resume** (`resume.html`, opens on your list of resumes; `#new` starts one, `#<id>` opens one). The visual system (colors, type, spacing, signature tally strip) is in `DESIGN.md`. `frontend/shell.js` adds the shared sidebar, the light/dark toggle (dark by default) and the Ctrl/Cmd+K command palette. Keys on the Problems page: J/K move, Enter open, S solved, R revise later, F focus mode, / search. The resume editor can insert a line with your solved-problem stats (Achievements, **Insert DSA stats**).
