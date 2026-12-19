# Study folders: ask questions, and choose which documents to use

Status: approved and built (Dec 2026), after review by zoom-out, design, implementation readiness and codebase details reviewers. Builds on Study folders: `frontend/study.html`, `frontend/study.js`, `backend/study.js`, the `/api/study` and `/api/ai/study` routes in `backend/server.js`, and the README section "Study folders".

## What and why

Today a folder makes notes or multiple-choice questions, always from every document in it. Users want two more things:

1. **Ask a question** about their documents and get an answer that cites where it came from.
2. **Choose the documents** a request uses: a quiz on the past paper only, an answer from the textbook only.

## User-facing behaviour

**Choosing documents**
- Each document row gets a checkbox (`<label>` with `aria-label="Use <name>"`), checked by default. Partly uploaded documents are checkable too and use whatever text they have.
- The page keeps `off`, a Set of *unchecked* document ids, outside `F`. `open()` clears it only when the folder id changes, so the choice survives uploads, deletes and redraws. New uploads are checked because they are not in `off`; deleted ids are simply ignored.
- No live counter and no disabled button. If Make is pressed with every document unchecked, the existing status line says `Choose at least one document` (`say(m, …, 1)`) and nothing is sent.
- The choice lives in the page only and resets on reload.

**Asking**
- The **Make** select gets a third option, **Answer**. The existing `#kind` change handler, extended:
  - relabels Topic to **Question** (the label text moves into a span, like `#cntl`), sets `required` and `minlength=3` on it, and hides the "Leave empty for the whole folder" hint;
  - hides the count field's label;
  - reverses all of that for Notes and Questions.
- An answer is saved like notes and questions: an item with kind `answer`, its title the question itself, its body 1 to 4 short paragraphs with `[n]` citations, then **Sources used**.
- `item()` gets an `answer` branch (`j.paragraphs` as `<p>`) and a label map `{notes: 'Notes', questions: 'Questions', answer: 'Answer'}`. The empty state reads `Notes, questions and answers you make show up here`.
- When the chosen documents do not cover the question, the prompt asks the model to say so in one sentence. That answer is still saved; the user can delete it.

## API

`POST /api/ai/study/:id/make`:

- `kind` is one of `notes`, `questions`, `answer`; a map `FIELD = {notes: 'sections', questions: 'questions', answer: 'paragraphs'}` replaces both two-way checks (the whitelist and the output-shape check).
- `count` is checked as today (integer 3 to 15) for every kind; the page keeps sending it, and the answer prompt ignores it.
- `topic` is measured after `trim()`: at most 300 characters for every kind, and at least 3 for `answer`.
- New optional `docs`: an array of 1 to 3000 strings, each matching `/^[\w-]{8,64}$/` (document ids are browser-made UUID text). Anything else is 400 `Bad request`, checked before any query so a malformed id never reaches Postgres. The page sends `docs` only when `off` holds an id that is still in the folder; otherwise it leaves it out, which means every document.
- No separate ownership query. The chunks query already filters `WHERE d.folder_id=$1`; with `docs` it adds `AND d.id = ANY($2::text[])`, so ids from another folder or user match nothing.
- No rows: with `docs` given, 400 `The chosen documents have no text yet`; without it, the existing `Upload a document to this folder first`.
- For `answer`, the stored title is the question (`topic.trim()`); the model is not asked for a title. Stored JSON keeps today's shape plus `paragraphs`: `{ title, topic, paragraphs, sources }`. The selected ids are not stored, since `sources[].name` already shows what was used.

**Retrieval.** With a topic or question: the 12 closest chunks by cosine similarity, as today. Without a topic (notes or questions only): `study.spread` changes from evenly spaced chunks to round-robin by document, so a 5-chunk past paper next to a 600-chunk textbook still gets its share. It takes chunks from each document in turn, each document's chunks evenly spaced within it, until 12 are taken.

**Prompt for `answer`** (an entry in `PROMPT` in `backend/study.js`; `prompt()` prints `Question: <q>` in place of `Focus on: <q>` for this kind, and its shared line already asks for `[n]` citations and only what the sources say):

> Answer the question in 1 to 4 short paragraphs. If the sources do not answer it, say so in one sentence and do not guess. Return {"paragraphs": [string]}.

## Limits and cost

- Same rate limit as Make today (`aiLimit`, 15 a minute per IP) and 12 chunks (~14k characters) a request: one question costs one query embedding and one generation call, on the user's own key.
- No chat history: each question stands alone.

## Out of scope

- A multi-turn chat with the documents.
- Remembering the document choice across reloads.
- Page numbers in citations: chunks do not record pages.

## Files

- `backend/study.js`: `PROMPT.answer`, the `Question:` line, round-robin `spread`.
- `backend/server.js`: `FIELD` map, validation, `docs` filter, the two no-rows messages, title for answers.
- `frontend/study.html`: checkboxes and `off`, Answer mode in the `#kind` handler, `answer` rendering, empty-state text.
- `tests/study.test.js`, `README.md` ("Study folders" section).

## Testing

- `tests/study.test.js`:
  - the answer prompt has `Question: <q>`, the "do not guess" line, numbered sources and no `title` in its shape;
  - round-robin `spread`: a 5-chunk and a 600-chunk document with k=12 gives 5 or 6 chunks from the small one; one document behaves as before.
- Local run with a Gemini stub preloaded into the server (a test-only file in the scratchpad, not in the repo), with two documents:
  - uncheck one, make notes: every source comes from the checked one; upload a third document and delete an item, then confirm the unchecked one is still unchecked;
  - Answer mode: the field relabels, count hides, a question under 3 characters is refused by the form; the answer renders with its question as the title, persists after reload and can be deleted;
  - uncheck all: Make shows `Choose at least one document` and sends nothing;
  - `curl` the endpoint with a `docs` id from another folder (400 no text) and with a malformed id (400 Bad request).
- Not testable with the stub: whether a real model follows "do not guess". Check once with a real key by asking something the documents do not cover.
