# Study folders: Notes, Questions and Ask as tabs

Status: revised after review by the zoom-out, design, implementation readiness and codebase details reviewers (Dec 2026). Builds on `docs/study-ask-and-select.md` and the folder redesign (folder boxes, subfolders). Files: `frontend/study.html`, `backend/study.js`, `backend/server.js`, `tests/study.test.js`, `frontend/help.js`, `README.md`.

## What and why

A folder can make notes, multiple-choice questions and answers. Users find this part hard to use:

1. **The three kinds are hidden in a select.** "Make: Notes / Questions / Answer" looks like one form with a mode. Asking a question means picking "Answer" and typing into a box that was labelled Topic.
2. **Everything lands in one long mixed list.** Notes, quizzes and answers pile up together as collapsed rows. There is no way to see only your quizzes.
3. **A minimum of 3.** Sections and questions are limited to 3 to 15, so you cannot ask for one question or a single section.
4. **The quiz is a printout.** Each question lists A to D with a "Show answer" link. You cannot pick an option and be told if you were right.
5. **The AI disclaimer repeats** under every item.

## Audit (unslop)

The page follows DESIGN.md, so there is little visual slop. The signs are in layout and components:
- Kind chosen in a `<select>` (`#kind`) instead of visible choices. One form whose fields relabel themselves.
- Mixed list of identical `<details>` rows (`#items`), the kind only in a muted label on the right.
- Make panel squeezed into half the width: the count field and the Make button wrap onto a second row.
- Repeated boilerplate line in every item.
- Quiz answers behind a disclosure, no interaction.

## Direction

- **Product:** turn your own documents into notes, questions to test yourself, and answers that cite where they came from.
- **Character:** steady, legible, a little warm (DESIGN.md).
- **World:** a desk lamp over a squared notebook; a test sheet you mark in green pencil.
- **Moment:** the quiz you take. Pick an option and it is marked in place: the right one outlined in `--ac`, a wrong pick outlined in `--bad`, each named in words, then the explanation. The set's row shows `2 of 3 right` when you finish. This is the one place the accent appears in quantity on this page.
- **Signature:** the marks on a finished question, an outline plus the word Right or Wrong, like a pencil tick in a margin. Used only in the quiz.

## User-facing behaviour

### Layout of an open folder

Under the breadcrumbs, heading and subfolder boxes:

- **Documents** panel on the left (`minmax(280px, 1fr)`), **Study** panel on the right (`2fr`). Below 900px they stack, Documents first.
- The Study panel holds three tabs: **Notes**, **Questions**, **Ask**, as `<button role=tab>` with `aria-controls` pointing at three `role=tabpanel` sections. Each label carries its count in muted mono (`Notes 2`), drawn from the folder's items on every draw, so it goes up when something is made and down when it is deleted.
- Tabs use `Shell.tabs` (keyboard: arrows, Home, End), called once when the page loads. Their look is defined in `study.html` (Settings keeps its own): a row of 36px `.nv`-style buttons; the selected one gets `--s2` and a 2px `--ac` underline (`box-shadow: inset 0 -2px var(--ac)`). The page opens on Notes. The selected tab stays as it is when you open another folder.
- Under the tab panels, once: `Written by AI from your documents. Check anything that looks wrong against the source`.
- Tabs show the items made in this folder only, not in its subfolders (as the API returns them today). Make itself still reads the subfolders' documents.

### Each tab

Every tab has its own small form on one row (it wraps on narrow screens), a status line under it, then that kind's saved items, newest first.

| Tab | Form (ids) | Button | Empty state |
| --- | --- | --- | --- |
| Notes | `#f-notes`: Topic (optional, "Leave empty for the whole folder"), Sections 1 to 15, default 5 | Make notes | `Notes you make from this folder show up here` |
| Questions | `#f-questions`: Topic (optional), Questions 1 to 15, default 5 | Make questions | `Make a set of questions, then pick an answer to check it` |
| Ask | `#f-answer`: Question (required, 3 to 300 characters) | Ask | `Ask anything your documents cover. Each answer lists its sources` |

- The old form (`#make`, `#kind` and its change handler, the shared `#topic`, `#count`, `#mkmsg`) is removed.
- The document checkboxes apply to all three forms, as today. `Choose at least one document` shows in the status line of the form that was submitted.
- **One request at a time.** While one runs, all three buttons are disabled and the submitted form's status line says what is happening. Tabs can still be switched. The folder id is kept when the request is sent: if that folder is still open when it returns, the item is added and opened in its tab; if the user has moved to another folder, the item is saved on the server and shows when they go back. Buttons come back when the request finishes, whichever folder is open. On a folder change every status line is cleared.
- All items, answers included, are `<details>` rows: title, `Shell.ago` time and delete. The kind label is dropped, since the tab names it. Answers' title is their question.
- **What stays open.** The page keeps a set of open item ids, updated on each `toggle`. A draw opens exactly those. The first draw of a folder opens the newest item of each tab; a newly made item is added to the set. So uploads, deletes and new items never close what you are reading.
- Delete stays on every item, with the same confirm.

### Taking a quiz

- Each question's options are buttons in an `<ol type=A>`. Under them is a line with `role=status`, empty until a pick.
- Picking one records it and redraws that question:
  - right pick: outlined in `--ac`; the status line says `Right`, then the explanation (`why`);
  - wrong pick: outlined in `--bad`, and the right option outlined in `--ac`; the status line says `Wrong. The answer is B`, then the explanation.
- After a pick the options get `aria-disabled=true` (not `disabled`, so focus stays on the picked button) and ignore further clicks.
- Colour is never the only signal: the words are always in the status line.
- When every question is answered, the set's summary row shows `n of m right` and a **Try again** button appears at the end of the set, which clears that set's picks.
- Picks live in the page only: a `Map` from item id to the list of picks. `item()` draws the marks, status lines, summary and Try again from it, so any redraw keeps them. They are gone on reload; nothing about quiz results is stored.
- The stored `answer` is read as a number when it is 0 to 3, or as a letter A to D. Anything else shows the options as plain text with the explanation under them.

## API

`POST /api/ai/study/:id/make`: `count` must be an integer **1 to 15** for `notes` and `questions` (was 3 to 15). For `answer` it is not checked and the page does not send it. The page's own clamp (`Math.max(3, …)`) and `min=3` go too.

`backend/study.js` gets a small helper, `few(n, word)` → `1 section`, `5 sections`, used by the notes and questions prompts. No schema change: items already store their kind.

## Limits

- Retrieval unchanged: 12 chunks a request.
- AI requests share the server's 15-a-minute limit on all `/api/ai` routes; one request at a time keeps the page well under it.

## Out of scope

- Clickable source marks (`[2]` opening that source). Considered, left out after review to keep this to navigation, counts and the quiz.
- Remembering the selected tab across reloads.
- Items from subfolders in a parent's tabs.
- Storing quiz scores, flashcards, editing or exporting notes, follow-up questions.

## Text changes elsewhere

- `frontend/help.js`, study `how`: `Choose which documents to use, then make notes or questions, or ask a question, each in its own tab` and `Pick an answer in a question set to check it`.
- `README.md`, Study folders: Make is three tabs (Notes, Questions, Ask), 1 to 15 sections or questions, quizzes can be taken in the page (picks are not saved).

## Testing

- `tests/study.test.js`: `few(1, 'section')` is `1 section`; `prompt('notes', 1, …)` contains `1 section` and `prompt('questions', 1, …)` contains `1 question`; with 5 both stay plural.
- Browser, local server with seeded items (notes, a 3-question set, an answer):
  - each tab shows its count and only its own items; arrow keys move between tabs; deleting an item lowers its tab's count;
  - quiz: a right pick, a wrong pick (status line and outlines), focus stays on the picked button, `n of m right` once all are answered, Try again clears; picks and open rows survive a delete of another item;
  - Ask: under 3 characters is refused by the form;
  - phone width: panels stack, tabs fit on one row; light theme: outlines readable.
- `curl` the make endpoint with `count` 1 (accepted) and 0 (400) for notes, and with no count for answer (accepted).
- With a Gemini stub preloaded into the server (scratchpad only): make notes with 1 section and questions with 1 question; start a request, switch tab and folder before it returns, and check the item is not added to the other folder and appears when going back.
