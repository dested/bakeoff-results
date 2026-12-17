# Tern Street Bindery — year-end desk, 2025

A year-end reconciliation that Orla can sit down to on a Friday afternoon.

It has two halves that share one engine:

- **`./match`** reads a bank statement and a ledger as CSV and writes the reconciliation as JSON, with no internet and no hand-holding.
- **`./run`** serves the desk: a local web app built from the same engine that shows what matched, what still needs thought, the proof that every cent is accounted for, a printable handover, and one finding that is not an ordinary mistake.
- **`/?film=1`** plays a 60-second film of the real desk clearing the three held matches and reaching the owner finding. It starts by itself, with sound, and keeps nothing.

Everything is local: Python standard library on the server, browser-native ES modules in the browser, no package installs, no remote fonts, images or analytics. The film's music and interface sounds are synthesized in the browser with Web Audio.

## Quick start

```bash
./build                      # compile checks + regenerate matches.json from seed/
./run --port 8000            # serves http://127.0.0.1:8000/ (takes ~2–3 seconds to open the year)
```

Then open:

- `http://127.0.0.1:8000/` — the desk
- `http://127.0.0.1:8000/?film=1` — the 60-second film

For a file-only reconciliation of any year in the same CSV shape:

```bash
./match seed/bank.csv seed/books.csv out.json
```

`./match` returns in a few seconds, needs only Python 3, and writes exactly the four keys in the brief: `matches`, `only_in_bank`, `only_in_books`, `tell_the_owner`.

## What to try first

1. **Open the year.** The cover opens to the desk: 624 automatic matches are already in the book; 3 uncertain matches are held back for a look; 10 loose-end questions are explained; the bridge already accounts for the $3,864.62 gap; and the owner finding is flagged separately.
2. **Check a page of matches.** Go to **Matched**. Every row says why the lines belong together. Filter by kind, search an ID or wording, open a row to see both sides. Take any match apart with its × — the lines return to the short list, the bridge stays balanced, and **Undo** puts it back. There is a difference column even when the difference is $0.00.
3. **Clear one that took thought.** Go to **Needs thought**. The three held matches come first, with confidence, the evidence, the doubt, and a suggested selection in the tray. Open **Review in tray**, look at the lines, add a note if you like, and match them — or press **Accept suggestion**. Every line also opens on its own.
4. **Read a loose end.** The ten questions below the held matches say what most likely happened and which lines it covers. Mark one **reviewed — leave open** if you agree; it stays open in the books and is recorded in the handover.
5. **Match something by hand.** Use **Match by hand** on a loose end (or **Find a match in the tray** in a line's drawer) to open the matching tray. Select a line or several on either side (click, or use the keyboard), watch the difference update as you select, optionally leave a note, and commit. If both sides balance, the match goes into the book; the tray never hides a difference. Press **?** anywhere for the full keyboard map: `G` then `D/M/T/R/H/O` jumps between views, `Space` selects a tray line, `Enter` matches, `Esc` closes a panel or leaves the tray, and `⌘/Ctrl+Z` (or `U` while in the tray) undoes the last change.
6. **Follow the proof.** **Reconciliation** is a bridge from the bank's closing balance to the books'. Every step opens to show the actual lines behind the number; either closing balance opens a full list. Take a match apart and the bridge still sums to the same gap — both sides simply reappear as separate steps.
7. **Print the handover.** **Handover** contains the reconciliation, what was matched (by kind), every open question with its explanation, the owner finding with its evidence, how the matching was done, a signature block, and an appendix of every match. **Print / save PDF** gives a clean A4/Letter print (browser print dialog → Save as PDF); **Download JSON** carries the same detail for a spreadsheet. The appendix is included by default; hiding it keeps the appendix rows off the screen, and a print made while it is hidden says so instead of printing a dead button.
8. **Read the page for the owner.** **For the owner** is deliberately not styled as another reconciliation error. It lays out the seven Harlan Supply payments that went to the account used to reimburse Colm Pell, each under the $1,000 signature threshold, and what Orla should do — and should not do — with them.
9. **Reload.** Everything you did is saved in this browser under `tern-street-recon-v1` (removed auto matches, manual matches, review decisions, opened section). Reload the page or restart `./run`: the year reopens as you left it. Opening `?film=1` never reads or writes that storage.

## The 2025 answer

`matches.json` in this folder is the canonical output for `seed/bank.csv` and `seed/books.csv`:

| | Count |
|---|---:|
| Matches | 627 |
| Only in bank | 33 |
| Only in books | 11 |
| For the owner | 7 |

- At opening, 624 matches are in the book and cover 1,666 of 1,721 lines. Of the 55 lines still open, 44 sit in the ten loose-end questions and 11 sit in the three held matches. After those three are confirmed, all 627 matches cover 1,677 lines and 44 remain open.
- Differences inside matches are recorded rather than hidden: card fees, supplier typing slips, customer short-pays and foreign transfer fees each carry a signed `difference_cents` and a plain-English `why`.
- The automatic pass leaves three plausible matches for a person: `M0154` (Marlow Paper, one bank line to three bills), `M0145` (four customer checks in one deposit), and `M0484` (Northlight Printing, where the bank paid $27.00 more than the bill entered in the books — a typing slip). The first two balance; the third carries `-2700` cents and says so.
- `tell_the_owner` holds seven payments to Harlan Supply totaling $5,517.18, all going to account ending 9038 (also used to reimburse Colm Pell), all entered by `colm`, each under $1,000, while the genuine Harlan Supply bills went to account ending 4471 or by check.
- The same seed always produces the same file; the matcher's output is independent of Python's hash seed. `./build` refreshes it.

Output shape, per the brief:

```json
{
  "matches": [{ "bank": ["B0012"], "books": ["E0031"], "difference_cents": -1500, "why": "…" }],
  "only_in_bank": [{ "id": "B0101", "why": "…" }],
  "only_in_books": [{ "id": "E0400", "why": "…" }],
  "tell_the_owner": [{ "bank": ["B0007"], "books": ["E0009"], "why": "…" }]
}
```

`difference_cents` is always **bank side minus books side**. Every bank line and every ledger entry appears in exactly one match or in one of the two `only_*` lists. Lines in `tell_the_owner` also keep their normal place in a match.

## The film

Open `http://127.0.0.1:8000/?film=1` in a fresh 1920 × 1080 Chrome window. Do not touch it. For 60 seconds it is the actual desk, not a video or a mock-up:

- The cover opens itself; the cursor moves like a person, clicks real buttons, types notes into the real tray at reading speed, commits the three held matches, and leaves the other loose ends open on purpose.
- It opens the `review-M0154` and `review-M0484` lines in the tray, writes the reason into the note field, and commits; it accepts the `M0145` suggestion from its card. After the third commit the state is 627 matches, 3 manual/confirmed, 0 held back, bridge balanced.
- It visits the reconciliation bridge and opens the supplier-differences drawer, scrolls the handover, reaches the owner page, scrolls through the payments to the compare note, and returns to the top for the finish.
- The score and interface cues are generated live in Web Audio: a warm pad/piano/bell bed that changes with each section, short clicks, key ticks, match chimes, a rising owner reveal, and a resolving final cadence. The master fades out at the end.
- Film mode starts from a fresh state every time and never reads or writes `localStorage`. Reloading gives the same film.
- The film exposes `window.__ternFilmStep`, `window.__ternFilmRunning` and `window.__ternFilmAudio` and sets `data-film-step`, `data-film-done`, `data-film-error` and `data-film-warn` on `<html>` for inspection. The film's timeline is deterministic to the action, not frame-locked; marks may land a fraction of a second after their nominal cue.

If Chrome blocks unprompted audio playback in a particular browser profile, the film still runs visually; the standard fresh-window setup in the brief allows Web Audio to start.

## How it works

- **Matching engine** (`lib/engine.py`, standard library Python): normalizes names, references, bank wording and dates; learns aliases from the data; tries explicit invoice/bill reference matches, exact singles, then bounded exact-cover search for one-to-many and many-to-one groups; classifies explained differences (processor fees, short/over payments, transfer fees, check differences, timing); then groups what remains into explained loose ends (duplicates, interest, bank charges, December timing, unbanked items) rather than forcing a bad match. Finally it looks for the owner pattern — repeated vendor payments going to the employee reimbursement account, entered by one person, under the signature limit — and sorts those findings most serious first.
- **Server** (`server.py`): Python `ThreadingHTTPServer`. On start it runs the engine over `seed/` and holds the year in memory; it serves the static app, `/api/data` (the full payload), `/api/matches.json` (the canonical file) and `/healthz`. No network calls, no database.
- **Desk** (`web/index.html`, `web/styles.css`, `web/js/app.js`): one page, a persistent left navigation, a paper-and-ink visual system, hash-free in-memory state derived from the payload plus a small saved delta, and an accessible drawer/modal/focus system. All actions are keyboard-accessible. Print styles are in `styles.css` under `@media print`.
- **Film and sound** (`web/js/film.js`, `web/js/audio.js`): the film drives the same `window.__tern` API and real DOM clicks a person would; the audio module is a small original score/synth with convolution reverb and a compressor, no audio files.

### Project layout

| Path | What it does |
|---|---|
| `build` | Executable. Compiles Python, makes wrappers executable, regenerates `matches.json` from `seed/`. |
| `run` | Executable. `./run --port <n>` (default 8000) serves the desk. |
| `match` | Executable. `./match <bank.csv> <books.csv> <out.json>` runs the engine with no server. |
| `matches.json` | Canonical answer for the 2025 seed. |
| `lib/engine.py` | Reconciliation engine, CLI and library used by both `match` and `server.py`. |
| `server.py` | Local HTTP server and API. |
| `seed/` | The 2025 bank statement, ledger and Orla's notes. |
| `web/index.html` | App shell, cover, SVG icons. |
| `web/styles.css` | Screen, print and film styles. |
| `web/js/app.js` | The desk: views, tray, drawers, proof, handover, owner page, keyboard, persistence. |
| `web/js/film.js` | 60-second real-UI film timeline and cursor. |
| `web/js/audio.js` | Synthesized score and sound effects. |
| `README.md` | This file. |

## What was checked

The engine was checked against the seed invariants (every line in exactly one place, bridge sums to the gap, deterministic across runs) and browser-driven checks covered all views, manual matching, take-apart/undo, reload persistence, persistence across a server restart, drawers opened from chips, print/PDF output, and two full 60-second film runs. The film's recorded audio was checked for loudness and clipping (about −17 LUFS integrated, −3.3 dBFS true peak, no clipping, fade to silence at the end). Those test scripts live in the scratch area and are not part of the deliverable.

## What is unfinished / known limits

- The matcher is tuned to the shapes of this year's bank and ledger: it handles the rule families in the brief (one-to-many, many-to-one, fees, typing slips, duplicates, timing, unbanked items) and learns names/references from the input, but a future year with a radically different bank narrative, currency, or CSV layout would need more aliases or parser work. It never forces an unexplained match; anything it cannot justify stays open with its explanation.
- Exact-cover search is bounded; a much larger or denser year could leave some multi-line groups open rather than spend minutes searching.
- After accepting only the Northlight suggestion, the bridge can still show a $0.00 "Matches held for a second look" step for the remaining held matches. It is arithmetically correct and explains the lines, but a zero-value step is slightly noisier than it needs to be.
- Rapid actions in normal mode can stack two or three toasts at the top right; the film uses a shorter toast life so its frames stay clean.
- The handover's PDF is the browser's print output, not a server-generated PDF; page furniture (headers/footers/page numbers) is whatever the browser's print dialog adds. With the appendix included, the pack is about 40 A4 pages; hiding the appendix prints a short pack and notes that it was left out.
- The layout targets desktop Chrome at 1920 × 1080 and smaller laptop widths; there is no phone layout.
- The film's audio depends on the browser allowing Web Audio to start without a click; in the fresh-window capture setup it starts automatically, but a browser profile with strict autoplay blocking may play it silently.
- There is no multi-user or server-side authentication: state belongs to one browser profile, which is the intended local-desk model.
