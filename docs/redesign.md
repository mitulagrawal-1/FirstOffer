# ResumeForge redesign: structure, guidance and fixes

Status: approved Dec 2026 with the recommended answers to section 11 (keep the look; keep the Gemini key at logout and add "Remove key from this browser"; only solves after pressing Solve count; one phase at a time, each pushed after its checks).
Inputs: a code audit of every page by three reviewers, screenshots of every page as a new user, `README.md`, `DESIGN.md`.

## 1. The problem

ResumeForge is a study desk for students preparing for placements and/or the CAT exam. It covers:
- LeetCode practice tracked by sheet
- a day-by-day CAT 2027 plan with AI resources and quizzes
- study folders that turn your own PDFs into notes, questions and answers
- a focus timer you can share with friends
- a resume builder with AI checks

All AI runs on the user's own Gemini key.

The features mostly work. The experience around them does not:

- **Nothing is explained.**
  - The sign-in screen does not say what the product is.
  - Terms are never defined: "sheet", "follow", "session", "ATS", "job match", "Pomodoro", "lobby", "RC/VA/DILR", "learning score", "chunks".
  - The setup guide (`welcome.html`, five films) skips Study folders.
- **Navigation hides things.**
  - "Go to" is really search.
  - Profile editing exists only inside the setup guide.
  - There is no settings page and no help outside the guide.
- **Home serves one goal.** It is built around LeetCode even for CAT-only users, and has no "what to do first".
- **Feedback is far away or missing.**
  - Errors land at the top of long pages (sheets) or in a header pill (resume).
  - Friends errors vanish after about 5 s.
  - While loading, Home shows "0 solved" as if it were data.
  - Study folders uses `confirm()` and `alert()`.
- **Hidden rules surprise people.**
  - Only solves done after pressing Solve count.
  - CAT rest days live in one browser.
  - Making a rest day reshuffles the month.
  - Switching focus mode wipes a running session.
- **No wait message on first use.** The first request after the free server sleeps takes 30–60 s, and sign-up just looks stuck.
- **Accessibility gaps.**
  - The app stays reachable behind the sign-in overlay.
  - Inputs lose their focus ring (`base.css:76`).
  - The palette, the editor tabs and the CAT activity map do not work with keyboard or screen reader.
  - Many tap targets are 30 px.
  - Control borders are about 1.5:1 contrast.
  - There is no skip link.
- **Bugs that lose or misreport data.** See section 8, Phase 0.

## 2. Principles

1. **Explain where it appears.** Each page opens with one plain sentence on what it is for. Terms are explained next to where they are used.
2. **One way to each thing.** One search, one help page, one settings page.
3. **Essentials first, depth on request.** Advanced options and explanations sit behind a disclosure. Experts lose nothing: every current control, shortcut and URL stays.
4. **Feedback next to the action.** It is announced to screen readers and says what to do next.
5. **No surprise data loss.** Destructive actions confirm and say what will be lost. Rules that discard work are stated before they apply.
6. **Keep the look.** `DESIGN.md` stays: warm graphite, one pine-green accent, Atkinson Hyperlegible, the tally strip. This is a redesign of structure, guidance and components, not of the palette.
7. **Cheap to keep up.** One person maintains this. All guidance text lives in one file, and there are no tour engines or per-page tutorials to keep in step with the UI.

## 3. Old to new

| Today | After |
| --- | --- |
| Sign-in overlay in `index.html` | Same place. Adds a product description and a server wake message. The app behind it is `inert` |
| `welcome.html` "Setup guide" (films, Set up checklist, Your details) | Same file, renamed **Help and guides**: films, per-page how-tos, glossary, shortcuts. The checklist moves to Today and the profile form moves to Settings. Sign-up still lands here first, with the Today checklist link on top |
| `tour.js` `Tour` (SVG films) | Unchanged, including its test |
| Home | **Today**, same file |
| Pomodoro | **Focus timer**. The file stays `pomodoro.html`, because lobby invites use `pomodoro.html#code` |
| "Go to" | **Search**, same palette |
| Theme in the sidebar | Stays, and also in Settings |
| Logout code copied into 8 pages; `study.html` has none, so its Log out button does nothing | One handler in `shell.js` |
| — | **Settings**, new `settings.html` |

## 4. Navigation

Flat list, fixed order, labels renamed:

```
ResumeForge
  Today
  LeetCode sheets
  CAT 2027 plan
  Study folders
  Focus timer
  Resume
  Friends          badge reads "2 requests waiting" to screen readers (incoming requests)
  ─────
  Search   Ctrl K
  Help and guides
  Settings
  Theme
  Log out
  you@example.com
```

- The user's goal changes what Today shows, not the sidebar.
- Breadcrumbs appear where a page has depth: `LeetCode sheets / Blind 75`, `Study folders / Operating systems`, `Resume / My SDE resume`.
- Below 900 px the sidebar becomes the existing top bar with a menu button. The menu then closes on Escape or a click outside, and gets `aria-expanded`/`aria-controls`.

## 5. Design system changes

Tokens stay as in `DESIGN.md`, plus:

- **`--ctl`**, a new token for the borders of inputs, selects and `.b` buttons: dark `#736E66` (3.4:1 on `--s1`, 3.06:1 on `--s2`), light `#8A857B` (3.58:1 on `--s1`, 3.11:1 on `--s2`). `--line2` stays as it is, because it also draws the tally strip, status dots and timer squares.
- **Focus:** remove `outline:0` from `input:focus`. Every control gets the 2 px accent ring on `:focus-visible`.
- **Targets:** under `@media (pointer: coarse)`, `.b`, `.b.s`, `.b.i`, checkboxes, tabs and palette rows are at least 40 px. On desktop the minimum is 32 px.
- **Text:** interactive text is at least 13 px.
- **Breakpoints:** 1100, 900 and 560 (written `max-width:1099/899/559px`). The existing 1279, 599, 480 and 359 rules merge into the nearest of these.

### Shared components (`shell.js`, `base.css`)

| Component | API | Notes |
| --- | --- | --- |
| `Shell.confirm({title, body, ok='Delete', danger=true})` → `Promise<boolean>` | Native `<dialog>`, focus on Cancel, Esc cancels | `Shell.confirm({title, body, ok:'OK', cancel:false})` replaces `alert()`. Replaces `confirm()` and every two-click "Delete?" state (resume, unlink, friends) |
| `Shell.status(box, text, kind)` | `box` is an existing `<p class="st" role="status">` placed beside the control. `kind` is `busy`, `ok` or `err`; `err` switches it to `role=alert` | Stays until the next call on that box. Replaces the far-away `#said` and toast use |
| `Shell.term(id)` → HTML string | `<button class="term" popovertarget="t-id">Sheet</button><div popover id="t-id">…</div>`, with text from `GLOSSARY[id]` | One component for both terms and "What is this?" tips. The `popover` attribute only, with no fallback |
| `Shell.tabs(root)` | Markup: `[role=tablist] > button[role=tab][aria-controls]` plus `[role=tabpanel]`. Adds arrow keys, Home/End and roving tabindex | Resume editor, Settings, Help |
| `.crumbs` | `<nav class="crumbs" aria-label="Breadcrumb"><a href>…</a> / <span aria-current="page">…</span></nav>` | Plain markup, no helper |
| `.how` | `<details class="how"><summary>How this works</summary>…</details>` | One per page at most |
| `.empty` | One sentence on why the page is empty, plus one action | |

`Shell.api` sends `keepalive` only for `POST/DELETE /api/activity`. It also does the 401 redirect, so `study.html` and `cat.html` drop their own fetch copies.

**Palette:** gets `role=combobox`, `aria-controls`, `aria-activedescendant` and option ids. Ctrl/Cmd+K works everywhere except the sign-in overlay. It searches pages, sheets, commands, and (from Phase 3) Help topics, with results grouped by type.

## 6. Learning experience

Three pieces only.

### 6.1 Explanations in place

- **Page intro:** one sentence under each page title. On first visit there is also one `.how` disclosure, open, whose open state is remembered per page in localStorage.
- **Terms:** `Shell.term` where a term first appears on a page.
- **Content:** all text lives in `frontend/help.js`:

```js
HELP = { pageId: { about: 'one sentence', how: ['step', ...], terms: ['sheet', ...] } }
GLOSSARY = { id: { term: 'Sheet', def: 'A list of LeetCode problems in a set order ...' } }
```

Page ids are the existing `Shell.init` ids, plus `settings`.

**Glossary, first set:**
- **LeetCode:** sheet, follow, practice session, link LeetCode, accepted submission, Easy/Medium/Hard.
- **CAT:** CAT, QA (Quant), VARC, RC, VA, DILR, mock, checkpoint, phase, rest day, carry-over, learning score.
- **Focus timer:** focus timer (Pomodoro), lobby.
- **Resume:** ATS check, job match, action verb.
- **Study folders:** study folder, document part (replaces "chunk"), sources.
- **AI:** Gemini key, model, free-tier limit.

### 6.2 Getting started on Today

This is the Set up checklist from `welcome.html` (its `TODO` list and `done()` checks), moved into `help.js` as `CHECKLIST` and shown at the top of Today. Items depend on the goal, and each has a source of truth:

| Item | Goal | Done when | Source |
| --- | --- | --- | --- |
| Turn on AI | all | key saved | `rf_ai_<email>` (this browser only; labelled so) |
| Follow a LeetCode sheet | jobs, both | `users.sheet` set | `GET /api/sheet` |
| Link your LeetCode account | jobs, both | verified | `GET /api/sheet` |
| Add the browser extension | jobs, both, desktop Chrome/Edge only | `data-rf-ext` on `<html>` | this browser |
| Tick your first CAT task | cat, both | any `activity kind='cat'` | `GET /api/cat/ticks` (Phase 0) |
| Add a document to a study folder | all | any `study_docs` row | `GET /api/study` |
| Start a resume | all | any resume | `GET /api/resumes` |

- Each item has one line of why, plus a "Do it" button. The button goes to the exact place and opens the dialog if there is one (`Shell.aiSettings('…')`, the linking dialog, the new-folder field).
- On phones, the extension item reads "Needs Chrome or Edge on a computer. Use Mark complete instead" and does not count toward the total.
- The panel shows "3 of 6 done". It disappears when everything is done, or when the user hides it (stored in `rf_guide_hidden:<email>`). Settings can bring it back.
- Friends and the focus timer are covered in Help, not in the list.

### 6.3 Help and guides page

`welcome.html` keeps its films and gains:
- one section per page (`about` and `how`, from `HELP`);
- the glossary, searchable through the palette;
- keyboard shortcuts, the one place they are listed.

Each page's `.how` ends with a "More in Help" link to its section.

### 6.4 AI key rule

Every AI button pressed without a key opens `Shell.aiSettings(reason)` in place, as `cat.html:320` and `study.html:85` already do. Settings shows the key status and a button that opens the same dialog.

## 7. Page notes

Every current control and shortcut stays unless listed as renamed.

**Sign-in (`index.html`)**
- A product sentence and three plain bullets beside the form.
- Birth date gets a reason: "Used only to check you are 13 or over".
- After about 3 s without a reply: "Starting the server, this can take up to a minute".
- The app behind is `inert`.

**Today**
- Checklist.
- One "Up next" card per chosen goal:
  - the next LeetCode problem;
  - today's CAT tasks;
  - the last study folder;
  - the last resume.
- Numbers show "–" while loading.
- An error shows a Retry button.

**LeetCode sheets**
- Intro.
- `.how` explains:
  - press Solve, then submit on LeetCode;
  - the extension, or Mark complete, counts it;
  - sessions last 6 h;
  - only the last 20 submissions are checked.
- The A to Z sheet is marked "Start here if you are new".
- Feedback appears on the row that caused it.
- Filters show a result count and a Clear button.
- The linking dialog becomes three numbered steps with one primary action per step.
- After `SESSION_OVER`, the Practicing panel is cleared.
- An expired code cannot be copied.
- The Follow button style no longer depends on `D.active`.

**CAT 2027 plan**
- Sections are spelled out ("Quant (QA)").
- Learning score and carry-over get `Shell.term`.
- "Make this a rest day" shows which days move, then confirms.
- Activity map cells become `<button>`s with a date label, in tab order. Hover details also show on focus.
- AI resources wait for a click instead of starting on open.
- The quiz asks before handing in with questions unanswered.
- The dialog no longer closes on clicks in its own padding (`cat.html:214`).
- Load failures show a Retry button. A 401 logs out.
- Plan days stay in India time (IST), because the exam and plan dates are Indian dates. The intro says so.

**Study folders**
- Intro.
- Make is disabled, with the reason shown, when the folder has no documents or an upload is running.
- Opening a folder shows "Loading…" instead of the previous folder. On mobile it scrolls into view.
- `[n]` markers link to their source.
- `Shell.confirm` replaces `confirm()` and `alert()`.
- `accept` includes `.json`.
- "Partly uploaded" says what to do.

**Focus timer**
- Renamed. One paragraph on the method.
- These ask first while a session is running: switching mode, pressing R, and the header End button.
- The join dialog's name field moves inside its form.

**Resume list**
- Intro.
- "Start from an example" and "Start blank", each with one line on what you get.
- Import sits beside them.
- An empty state.

**Resume editor**
- Breadcrumbs.
- Accessible tabs.
- Each section gets a `Shell.term` tip: what goes here, a strong bullet and a weak one.
- ATS check and Job match each get one sentence: what it does and when to use which.
- Feedback appears beside the button that caused it.
- Export PDF keeps its accessible name on mobile.

**Friends**
- Says what friends see: name, today's solves, CAT tasks and focus sessions.
- Says the friend needs an account.
- The add form comes first when the list is empty.
- Errors stay until the next action (the 5 s poll no longer clears them).
- `me` becomes a local variable.

**Settings (`settings.html`, `Shell.tabs`, hash routes)**
- `#profile`: name, birth date, goal. Moved from `welcome.html`, same `PUT /api/me`.
- `#password`.
- `#ai`: status and a button that opens `Shell.aiSettings`.
- `#appearance`: theme.
- `#data`: what is stored where.
- `#account`: delete account.

## 8. Phases

Each phase ends with its tests (`node --test`), a browser check (1280, 900 and 375 px, both themes, keyboard only), axe DevTools with zero serious or critical issues on the pages it touched, the journeys listed for it, and a commit. Each page phase also writes that page's `HELP` entry and terms.

### Phase 0: must-fix bugs (no redesign)

Built Dec 2026. Differences from the plan below:
- One route pair, `GET/PUT /api/me/cat`, carries both ticks (read from `activity`) and rest days. `PUT` replaces `rest` and adds `done` ticks in one transaction; the validator is `profile.catState`.
- Logout leaves the lobby and clears the token and email. It does not reset a running solo timer, which is stored per account.
- `badChars` lives inline in `resume.html`, so it is checked in the browser, not by a unit test.
- Resume delete keeps its two-click confirm.
- A failed tick or rest-day change is undone and shown with "Not saved, try again".

1. **Shared logout in `shell.js`**, wired to `#lo` on every page. It does this, in order:
   - saves the resume first if it has unsaved changes (`resume.html:430` behaviour);
   - `Pomo.leave()`;
   - removes `rf_token`, `rf_email`, the running timer (keeping lengths and today's count), and the Gemini key per open question 2;
   - keeps `rf_theme`, `rf_name:*` and `rf_cat:<email>`.
   - Fixes `study.html`'s dead Log out button.
2. **Resume delete** reports server failures, and confirms with a plain `confirm()` until Phase 1.
3. **Import** saves unsaved edits (`if(dirty)await save()`) before replacing `R`.
4. **Editor URL `resume.html#<id>`.** Open, reload, Back and a hash change to `#new` or `#blank` all work. Ids are 8 random base-36 characters (`resume.html:174`), so `new` and `blank` cannot collide.
5. **PDF export** warns before export and names the characters that will become "?". The check uses the same regex as `cl()` (`resume.html:439`), extracted as `badChars(text)`. Embedding a Unicode font in jsPDF is out of scope because of font size (hundreds of KB).
6. **Sign-in overlay:** the app is `inert` behind it, and the palette is off. Add the server wake message.
7. **CAT ticks follow the account.** Ticks already reach `activity` through `Shell.done`.
   - Add `GET /api/cat/ticks` (`SELECT item, at FROM activity WHERE uid=$1 AND kind='cat'`), registered before `GET /api/cat/:id`.
   - `cat.html` loads ticks from it.
   - Writes are awaited, and a failure shows a message with Retry, no longer swallowed by `.catch(()=>{})`.
   - Rest days go in a new column `users.cat_rest JSONB` (`{"YYYY-MM-DD": true}`), via `GET/PUT /api/me/cat-rest` (PUT replaces, capped at 400 keys).
   - Migration on first load: POST any localStorage tick the server lacks, and PUT local rest days if the server has none. Then set `rf_cat_synced:<email>` and stop writing localStorage. A tick merged in this way can bring back a task that was unticked in another browser; this is accepted.

Tests:
- `badChars`;
- the tick merge (a pure function `mergeTicks(local, server)` in `cat.js`);
- the rest-day validator.

Journeys: 3, 5 and 7.

### Phase 1: design system and shell

Built Dec 2026. Differences from the plan below:
- `--ctl` borders fields, selects and checkboxes only. Buttons keep their quiet border, because their text already identifies them.
- Each page phase merges that page's own breakpoints into 1100/900/560. The base.css 1279 rule stays, because it is about header room for the timer squares.
- AI settings stays in the sidebar until Settings exists (Phase 2).
- `Shell.status`, `Shell.term` and `Shell.tabs` are built and tested in the browser; pages start using them in their own phases. `Shell.confirm` already replaces Study folders' `confirm()` and `alert()`.
- `Shell.term(id, label)` takes the label to show in a sentence; it defaults to the glossary's capitalised term.
- Pages load `help.js` in their own phase, when they first show its text.

Section 5, section 4 (renames, skip link, menu behaviour, badge name), `help.js` with the glossary data, and the sign-in page copy.

Tests:
- every `HELP` page id is a real `Shell.init` id;
- every `terms` id exists in `GLOSSARY`.

### Phase 2: Settings and account

Built Dec 2026. Differences from the plan below:
- Wrong passwords return 403 so the client's automatic logout on 401 does not fire.
- `requireAuth` turns a database error into a 500, not a logout.
- AI settings left the sidebar for Settings; the dialog is still in Search (Ctrl K) and on Settings, AI.
- Saving the profile does not overwrite the lobby name people pick in the Focus timer.
- Extra tests: `rooms.forget` (lobby and invites) alongside the `tokens_after` check.

- **New column `users.tokens_after BIGINT`.** `requireAuth` looks up the user (one primary-key read). It returns 401 if the row is gone or `iat*1000 < tokens_after`.
- **`PUT /api/me/password`** (`{current, next}`, min length as at sign-up):
  - sets `tokens_after = now`;
  - returns a fresh token to the caller;
  - other sessions, including the extension, are logged out.
- **`DELETE /api/me`** (`{password}`):
  - the database cascades as today;
  - the user is removed from in-memory lobbies (`rooms.js`);
  - the client runs the shared logout.
- Both are rate limited per uid (`keyGenerator: req => String(req.uid)`, as `roomLimit` does).
- `settings.html`; the profile form leaves `welcome.html`.

Tests:
- the `tokens_after` check as a pure function;
- password input validation.

Journey 7.

### Phase 3: Today and Help

Built Dec 2026. Differences from the plan below:
- Up next: the LeetCode panel stays as it was, with cards for today's CAT tasks and the newest study folder below it. Recent resumes keep their own panel. A CAT-only account sees no LeetCode panels.
- The Set up step keeps its films as how-tos and points to the checklist on Today.
- Help gains three steps (Each page, Glossary, Shortcuts). `welcome.html#h-<page>` and `#g-<term>` open one entry; Search lists them once you type.
- `sheet.html#link` opens the linking dialog; `study.html#new` focuses the folder name.
- The per-page "How this works" disclosure (6.1) comes with each page's own phase.

- Checklist (`CHECKLIST` in `help.js`, `checklistState(goal, facts)` as a pure function).
- Up next cards.
- `welcome.html` becomes Help and guides.
- Help topics in Search.

Tests: `checklistState` for each goal.

Journey 1.

### Phase 4: LeetCode sheets

Section 7. Journey 2.

### Phase 5: CAT 2027 plan

Section 7. Journey 3.

### Phase 6: Resume

Section 7. Journey 5.

### Phase 7: Study folders, Focus timer, Friends

Section 7. Journeys 4 and 6.

### Phase 8: end-to-end

- All journeys at 375 px with keyboard only.
- README and DESIGN.md updated.
- The owner asks two or three students who have never used the app to do journey 1 without help, and notes where they get stuck.

## 9. Contracts that must not change

The browser extension and old links depend on these:
- **localStorage keys:** `rf_token`, `rf_email`, `rf_ai_<email>` (`.key`, `.hint`), `rf_room:<email>`, and `rf_pomo:<email>[:room]` with its timer shape.
- **Page hooks:** `data-rf-ext` on `<html>`, and the `postMessage({rf:'done'})` listener on `sheet.html`.
- **URLs:** `/`, `/sheet.html`, `pomodoro.html#code`, `?s=` and `#problem` on sheets.

`tests/extension.test.js` and `tests/tour.test.js` keep passing.

## 10. Later (not in this redesign)

- Guided step-by-step tours.
- A side help panel.
- Answering and scoring study questions.
- Per-kind counts in folders.
- A sample study document.
- Resume completeness line.
- Renaming resumes from the card.
- Focus-timer browser notifications.
- Searching folders and resumes.
- Password reset by email (needs an email service).
- Unicode PDF font.
- Chrome Web Store extension.
- Pausing the CAT quiz when its dialog closes (today it is timed on purpose).

## 11. Open questions for the owner

1. **Look:** keep the current look (recommended), or a new visual identity?
2. **Gemini key at logout:** clear it (safer on shared computers, but the key must be pasted again after each login), or keep it per account in this browser (current)? Recommended: keep it, and add "Remove key from this browser" to Settings and the logout confirm on shared devices. The key is stored per email, so the next user cannot use it through the app.
3. **Past LeetCode solves:** keep "only solves after pressing Solve count" (current), or turn on the existing `ALLOW_PRIOR_SOLVES` server flag (`server.js:17`)?
4. **Rollout:** one phase at a time, each pushed after its own checks (recommended), or all phases then one push?

## 12. Journeys

1. A new user signs up for "both" and completes every checklist item using only links inside the app.
2. Follow a sheet, link LeetCode, solve, Mark complete; the solve shows on Today and on a friend's Friends page.
3. Tick a CAT task, run a quiz, make a rest day. Open in a second browser and see the same ticks and rest days.
4. Make a study folder, add a document, make notes, ask a question with only one document chosen.
5. Start a resume from the example, edit it, run the ATS check, fix a line, reload mid-edit (the same resume opens), export a PDF with a non-Latin name (warning shown), delete a resume while offline (failure shown).
6. A focus session alone, then in a lobby with a friend; switching mode mid-session asks first.
7. Change password (another browser is logged out), change goal, log out, delete account.
