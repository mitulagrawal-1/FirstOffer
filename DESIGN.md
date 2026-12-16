# Design

A personal study desk for interview prep and the resume it feeds. One person uses it for hours at a time, mostly at night. The interface should be the quietest thing on screen; problems, notes, code and resume text are what you look at.

## Direction

- **Product**: track and solve ~95 core DSA problems, keep notes, and turn the progress into resume lines.
- **Character**: steady, legible, a little warm.
- **World**: a desk lamp over a squared notebook. Warm paper, graphite, one green pencil for ticks.
- **Moment**: the tally strip (below). The only place the accent appears in quantity.
- **Signature**: the tally strip. Nothing else repeats it.

## Training-log revision (Dec 2026)

The first pass was too quiet; the app should feel like doing reps. Changes on top of the rules below:
- **Panels** (`.panel`): `--s1` surface, 1px `--line` border, 12px radius, 20px padding. They group a piece of work; content no longer floats on hairlines.
- **Type:** page title 20px/600, panel titles 17px/600, body 14px. Key figures (streak, solved, this week) use `.big`: 32px mono.
- **Buttons:** 36px tall, 8px radius, filled `--s2` by default, solid accent for the one primary action, a 0.97 press scale. Keys show as keycaps inside the button.
- **Difficulty dots** (`.dif E|M|H`): `--easy` / `--med` / `--hard` (dark `#7CC4A4` / `#E2B866` / `#E08A7C`, light `#3E8A6E` / `#B5832A` / `#C0533D`). Dots and bar fills only, never body text.
- **Meters** (`.meter`): 6px bars with rounded ends on `--s3`; ticks in the tally strip are 3px wide and 16/28/40px tall for 1/2/3+ solved.
- **Home** leads with a Today panel: the next problem as a big title with Start (N), Back to (C) and Revise (R) buttons, next to the three figures.

## Anti-slop rules

These never ship. Checked again at the end with unslop.

- No gradients of any kind, no glassmorphism, no `backdrop-filter`, no glows, no colored shadows
- No purple or blue-violet. The current `#3a5bd9` / `#8aa4ff` accent goes
- No emoji anywhere in the UI. Icons are one line set (the existing inline SVGs), 16px, stroke 1.5, text color
- No rows of identical stat cards. The current 5-card `.stats` grid is replaced by the tally strip and one sentence
- No hero sections. The login page loses its marketing split ("A clean, one-page resume that...") and is just a form
- No greetings or filler ("Welcome back", "Track the core interview problems..."). Titles name the place: `Home`, `DSA`, `Resume`
- No exclamation marks, no trailing periods on labels or buttons, no hype words
- No Inter. No uppercase tracked labels (the resume document's own section headings are exempt; that is ATS convention, not UI)
- No toasts. Saves and results show as quiet inline status text where the action happened
- No looping or attention-pulling motion. Nothing over 150ms, except the pomodoro squares (see Motion)
- No pills by default. Radius follows size (see Shape)
- No weights above 600. No colored difficulty badges: difficulty is a muted word

## Color

Dark is the default. Light is a toggle (stored in `localStorage.rf_theme`).

| Token | Role | Dark | Light |
| --- | --- | --- | --- |
| `--bg` | page | `#161513` | `#F7F6F2` |
| `--s1` | sidebar, panels, editor gutter | `#1C1B19` | `#FDFCFA` |
| `--s2` | raised: hover row, input, selected | `#262421` | `#EEECE6` |
| `--line` | 1px borders and dividers | `#2E2C29` | `#E3E0D9` |
| `--tx` | primary text | `#ECE8E1` | `#1C1B19` |
| `--tx2` | secondary text, body of notes | `#ABA59C` | `#56524B` |
| `--tx3` | muted: meta, counts, placeholders, icons | `#968F86` | `#6F6A62` |
| `--ac` | accent: primary action, solved, progress | `#7CC4A4` | `#2F6B57` |
| `--ac-tx` | text on accent fill | `#161513` | `#FDFCFA` |
| `--bad` | errors, failed tests only | `#E08A7C` | `#B0402C` |

The accent is a muted pine green. It means "done or do": the primary button, a solved tick, progress, the tally strip, focus rings. It is never decoration, never a background wash, never on more than a few percent of the screen. Green for "solved" doubles as the success color, so there is no separate `--ok`.

Measured contrast (WCAG 2.1):

| Pair | Dark | Light |
| --- | --- | --- |
| `--tx` on `--bg` | 14.9 | 15.9 |
| `--tx2` on `--bg` | 7.5 | 7.2 |
| `--tx3` on `--bg` / on `--s2` | 5.7 / 4.8 | 5.0 / 4.5 |
| `--ac` on `--bg` (as text) | 7.8 | 5.8 |
| `--ac-tx` on `--ac` (button) | 7.8 | 6.1 |
| `--bad` on `--bg` | 7.0 | 5.4 |

All text pairs pass AA (4.5:1). `--line` is non-text and only separates.

Depth comes from `--s1` / `--s2` steps and `--line`. No shadows, except the command palette and dialogs, which get `0 0 0 1px var(--line)` plus a flat `rgba(0,0,0,.4)` backdrop.

## Type

- **UI: Atkinson Hyperlegible Next** (Google Fonts, 400 / 500 / 600). Designed for legibility, with distinct `l I 1` and `0 O` shapes and open counters. It has character without being decorative, and long problem statements stay readable at 14 to 15px
- **Code: Atkinson Hyperlegible Mono** (Google Fonts, 400 / 500). Same family logic, so code and prose sit together without a visual seam. Used for code, test I/O and counts in tabular contexts
- The resume document and its PDF keep Arial / Times New Roman for ATS parsing. Those are content fonts, not UI

| Use | Size / line | Weight |
| --- | --- | --- |
| Meta, counts, keycaps | 12 / 16 | 400 |
| Secondary, table cells, labels | 13 / 20 | 400 |
| Body, nav, notes, problem text | 15 / 24 | 400 |
| Section heading | 15 / 24 | 600 |
| Problem title | 20 / 28 | 500 |
| Page title | 24 / 32 | 500 |

Sentence case everywhere. `font-variant-numeric: tabular-nums` on every number. Letter spacing 0. Line length capped at 72ch for problem statements and notes.

## Space

Strict 4px grid, from this scale only: `4 8 12 16 24 32 48 64`.

- Inside controls: 4 to 12
- Between rows of a list: 0 (rows separated by `--line`)
- Between groups: 16 to 24
- Between page sections: 32 to 48
- Page padding: 32 desktop, 16 mobile
- Row height: 36 (table rows, nav rows); controls 32; touch targets on mobile 40

## Shape

- Borders: always 1px `--line`. Never 2px, never colored, except the 2px `--ac` focus ring
- Radius: `4px` for keycaps, tags, checkboxes; `6px` for buttons, inputs, rows; `8px` for panels, dialogs, palette. Nothing round except the 6px status dot

## Motion

- Only for state change: hover/selected background, theme switch, focus mode collapsing the sidebar, palette open
- `120ms` for color and background, `150ms` max for anything else, one curve `cubic-bezier(.2,0,0,1)`
- Transition named properties only (`background-color, color, border-color, opacity, transform`)
- `prefers-reduced-motion: reduce` sets all durations to 0
- One exception: going from the Pomodoro page to any other while a timer is active, its clock and squares fly up into the page header (420ms, squares 8ms apart), and back again on return. It shows where the timer went
- The demos in the setup guide are films, so they move for as long as they run (10 to 13 s). They play once, never loop, and have pause and a scrub bar; with reduced motion they open on their last picture
- When the timer length changes, its squares glide to their new places while extra ones pop in or surplus ones leave one by one first (320ms each, all within 750ms)

## The tally strip (signature)

A single row of thin ticks at the top of the Problems view, one per day for the last 26 weeks (182 ticks). Each tick is a 2px-wide, 4px-gap vertical line on a hairline baseline:

- 0 solved: a 2px dot on the baseline in `--line`
- 1, 2, 3+ solved: a 8 / 16 / 24px tall line in `--ac`
- Today is the rightmost tick; on narrow screens the oldest days are clipped on the left

To the right, one sentence in `--tx2`, no cards: `12-day streak, 47 of 95 solved, 6 to revise`. Hovering a tick shows its date and count in that same sentence slot (no tooltip). Below it, solved-by-topic as a plain two-column list: topic name and a mono `7/9`, with a 2px `--ac` bar under the name filled to the ratio.

It reads like pencil tallies in a margin: dense, quiet, and only colored where work happened.

## Layout

Seven pages in the sidebar: Home, DSA, LeetCode sheet, CAT 2027, Pomodoro, Friends, Resume, with the Setup guide among the tools below them: four numbered tabs, the demo with a few words beside it (above them on phones), and Back and Next at the bottom. It always fits the window: the demo takes the height that is left, and only the words may scroll on very small phones. Friends has one small card per friend with two meters on one scale, yours in `--ac` over theirs in `--tx2`, which opens a 640px dialog with a pair of 12px meters per kind of work and both lists; the cards sit beside the add form, requests and a list of what was done today. The LeetCode sheet is one collapsible panel per topic, rows on hairlines, its solved tick read-only. The extension's panel on LeetCode is a 320px dark card, bottom right: title, one status line, the newest hint, then the two actions. Pomodoro is a sheet of rounded squares beside a large mono clock: one square a minute (every 2 or 3 minutes above 30 and 60, so never more than 30), filled from the bottom as it passes, `--ac` for focus and amber `--med` for breaks. Under its buttons, on a hairline, is the lobby: its code, the names of who is there, and the invite button. On other pages an active timer sits in the page bar beside the title, with the same squares in a row (hidden below 1280px). The DSA editor toolbar and the top bar on phones show only the clock and its button. CAT 2027 colours events by section (dot plus a 16% tint): QA blue `#7DB3D8` / light `#2F78A8`, RC `--med`, VA rose `#D99BB5` / light `#A8507A`, DILR `--easy`, Full test `--hard`, General `--tx3`. Its top panel has four figures (days to CAT, days active, streak, done) over an activity map: one square a day for the whole plan, `--ac` at 40/70/100% for 1/2/3+ done, rest days outlined, the exam in `--hard`. A day's learning score is a mono figure with a meter on the day view and `n/100` in a grid cell. AI resources and the quiz share one 820px dialog: rows on hairlines, the clock in mono in its header (`--bad` in the last minute), right and wrong options outlined in `--ac` and `--bad` and named in words. Home opens with the tally strip (same code as DSA, from shell.js), then two columns: quick access (C continue, N next unsolved, R revise, E last resume, plus New) above recently solved; progress by difficulty above the three weakest topics (each opens DSA filtered to that topic). Lists and thin bars, no cards. The DSA page holds the revise queue above the practice list; there is no separate Revise view.

```
Desktop (≥ 900px)                         Mobile (< 900px)
┌────────┬───────────────────────────┐    ┌──────────────────────┐
│ Prep   │ Problems                  │    │ ≡  Problems     ⌘K   │
│        │ ||. |  ||| .|  12-day ... │    ├──────────────────────┤
│Home    │ [search] [topic] [diff]   │    │ ||.|  ||| .|         │
│DSA    6│ ───────────────────────── │    │ 12-day streak, ...   │
│Resume  │ ✓ Two Sum       Easy  Arr │    │ [search]             │
│        │ ○ 3Sum          Med   Two │    │ ✓ Two Sum      Easy  │
│ ⌘K     │ ...                       │    │ ...                  │
│ ◐ theme│                           │    └──────────────────────┘
└────────┴───────────────────────────┘

Problem view                              Problem view, focus mode (F)
┌────────┬──────────┬────────────────┐    ┌───────────┬──────────────────┐
│sidebar │statement │ editor         │    │ statement │ editor           │
│        │──────────│                │    │───────────│                  │
│        │ notes    │────────────────│    │ notes     │──────────────────│
│        │          │ results        │    │           │ results          │
└────────┴──────────┴────────────────┘    └───────────┴──────────────────┘
```

- Sidebar 232px, `--s1`, 1px right border. Nav rows 36px, 2px apart, icon + label, count right-aligned in `--tx3` mono
- Content left-aligned, max 1200px for lists. The problem view uses the full width
- Focus mode removes the sidebar and the problem header; only statement, notes and editor remain. `Esc` or `F` restores
- Resume: editor left (420px), live A4 preview right on `--s2`, page itself pure white in both themes (it is paper)
- Below 900px: sidebar becomes a top bar with a menu button; problem view stacks statement, editor, results; resume preview moves below the editor behind a toggle

## Keyboard

| Key | Action |
| --- | --- |
| `Ctrl/⌘ K` | command palette (go to problem, page, action) |
| `J` / `K` | next / previous problem (list and problem view) |
| `S` | mark solved / unsolved |
| `R` | add to / remove from revise queue (a flag separate from solved, so a solved problem can still be queued) |
| `F` | focus mode |
| `/` | focus search |
| `Ctrl/⌘ Enter` | run tests; `Ctrl/⌘ Shift Enter` submit |
| `Ctrl/⌘ S` | save resume |

Single-letter shortcuts are off while typing in an input or the editor. Keycaps render as 12px mono, 4px radius, 1px `--line`, `--s2` fill.

## Copy

- Titles name the place. Buttons say what happens: `Run`, `Submit`, `Mark solved`, `Revise later`, `Export PDF`, `Insert DSA stats`
- Status is inline and past tense: `Saved`, `3 of 5 passed`, `Exported`
- Empty states give the next action: `Nothing to revise. Press R on a problem to queue it`
