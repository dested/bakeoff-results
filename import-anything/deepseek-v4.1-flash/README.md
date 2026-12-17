# Foxglove

Foxglove is a customer book for small shops and the import screen that fills it. Drop the file that came out of the old till, spreadsheet, or accounting package, and Foxglove works out how it is written, shows the people it found, puts the doubtful rows in one place to fix by typing, and only then adds the good rows to the book. Every import can be taken back whole.

It is plain Node.js and static browser files: no dependencies, no build step beyond syntax checks, and no network requests at runtime. Fonts, icons, art, and the demo file are all local.

## Run it

```sh
./build
./run --port 8080
```

Open `http://127.0.0.1:8080/`. The book starts empty. `./run` keeps running until stopped (Ctrl-C or SIGTERM) and listens only on `127.0.0.1`.

The 60-second film is at `http://127.0.0.1:8080/?film=1`. It runs itself in a fresh window, starts from an empty film-only book, and resets that film session each time it is opened.

## Try it first

1. On the home screen, drop `public/demo/saltbox-accounts-export.csv` (a copy of one of the seed files) or any file from `seed/`.
2. The review screen should show **275 rows = 269 coming in as new + 0 joining someone already here + 6 waiting for a hand**. The 11 columns are read automatically, including `No emails` flipped to "May we email?" and the two extras kept as extras.
3. Fix the waiting rows in the right-hand panel. For example:
   - line 18: `nathansantoro@shoreline.example`
   - line 57: `wanda.merriweather81@lakemail.example`
   - line 15 or 94: `28/02/2020`
   - line 91: `30/09/2023`
   - line 129: `28/02/2022`

   Trying `31/02/2020` on a date shows a plain-words refusal and keeps the row waiting. A resolved row moves straight into the preview, and the summary equation and commit button update.
4. With all six fixed, the button reads **Add 275 customers** and the waiting panel says **All clear**. Commit, then search the book for `zo` to see `Zoë Tuttle` and `Zoë Rutledge`.
5. Press **Undo this import** on the receipt or in Import history. The book is empty again, with zero customers.
6. Change any column's meaning with its dropdown; the preview, waiting list, and projected counts are recalculated from the same rules.

## What the page does

- **Home**: large drop target, file picker, demo file, and the current book summary with a shortcut back into the latest import.
- **Reading state**: staged progress while the file is decoded and read, then the review screen.
- **Review**:
  - summary equation: rows in file = new + joining someone already here + waiting;
  - column cards with heading, chosen meaning, and real sample values, each remappable in one move;
  - customer preview exactly as it would look in the book, searchable and paginated;
  - waiting rows grouped by problem, with inline inputs and immediate validation;
  - commit projection that updates before anything is written.
- **Book**: searchable table, receipt banner with added/updated/waiting counts and one-click undo, import history, extra columns kept, and a designed empty state.
- **Undo**: removes the whole import. Events from other imports are replayed, so customers added by other imports stay and customers changed by the undone import return to the earlier values those other imports established.

## How files are read

- **Encoding**: UTF-8 (with or without BOM), UTF-16 LE/BE (BOM or NUL pattern), and Windows-1252/ISO-8859-1 fallback. Accented names, German headings, and umlauts are preserved.
- **Shape**: comma, semicolon, tab, and pipe delimiters; quoted fields with embedded commas, quotes, and newlines; UTF-16 TSV files.
- **Structure**: preamble titles, printed-on lines, repeated page titles and headers, page footers, totals, and `End of report` lines are skipped. Files with no header row are inferred from the values.
- **Columns**: headings and sample values are matched against English, German, French, and Dutch shop vocabulary plus value patterns. Unknown columns become extras and are kept by heading, never discarded.
- **Names**: split first/last columns are joined first-name-first; `Last, First` full-name columns are flipped; extra whitespace is tidied.
- **Dates**: ISO, `DD/MM/YYYY` vs `MM/DD/YYYY` (inferred from the column and separators), dotted German dates, compact `YYYYMMDD`, `YYYY/MM/DD`, Excel serial numbers, and month-name dates are understood. Impossible dates wait.
- **Money**: currency symbols/codes, parentheses negatives, trailing `CR`/`DR`, trailing minus, and decimal comma vs decimal point are handled; stored as whole cents, negative when the shop owes the customer. More than two non-zero decimal places, scientific notation, and unreadable amounts wait.
- **Phones**: punctuation is stripped, 11-digit US numbers lose the leading `1`, and scientific-notation or too-short/long values wait instead of being guessed.
- **Email permission**: yes/no vocabularies and inverted headings such as `No emails` are handled. Unknown tokens wait; an empty cell never invents permission.
- **Merging**: two rows are the same customer when name and email match, or name and phone match when there is no email. Capitals and spacing do not matter. Later non-empty values win. Existing book customers are matched the same way.

## API

The page uses the API below. All responses are JSON; there is no sign-in.

| Request | Answer |
|---|---|
| `POST /api/imports?name=<file>` with the file as the raw body | `{ id }` |
| `GET /api/imports/:id` | `{ id, rows, columns, waiting }` |
| `PATCH /api/imports/:id/rows/:line` with `{ <field>: "<as typed>" }` | Updated import object |
| `POST /api/imports/:id/commit` | `{ added, changed, waiting }` |
| `POST /api/imports/:id/undo` | `{ ok: true, ... }` |
| `GET /api/customers` | Array of `{ id, name, email, phone, street, city, postcode, since, owesCents, mayEmail, extra }` |

`rows` counts rows with a customer in them, ignoring furniture and furniture-like headings. `line` is the physical line where the row starts, counting from 1. `columns` is `[{ heading, field }]`; split first/last columns both report `field: "name"` in this minimal shape. `waiting` is `[{ line, field, reason }]`, one entry per waiting row.

The page also uses a few additive endpoints and a session header, which do not change the shapes above:

- `GET /api/imports/:id/view?limit=2000` — enriched view with full preview, waiting details, encoding/delimiter labels, and stats.
- `PATCH /api/imports/:id/columns/:index` with `{ field, inverted? }` — remaps a column.
- `GET /api/imports` — history.
- `POST /api/reset` — clears the selected session.
- `X-Foxglove-Session` header — selects an in-memory book. The film uses `film`; normal page and API use `default`.

A later commit after fixing more rows applies only rows that are newly good or changed since the previous commit, so it cannot overwrite values from later rows or later imports with stale data. Sending commit again with nothing changed returns `{ added: 0, changed: 0, waiting }`.

## The film

`/?film=1` loads the same page and the film script in the same document. There are no slides, captions, or pre-rendered frames: a drawn cursor and file ghost operate the real inputs, buttons, and table with real clicks, typing, scrolling, and data requests. The 60-second timeline:

1. A file ghost crosses the home screen and drops a real `saltbox-accounts-export.csv` file through the page's own drag/drop handler.
2. Reading overlay, review overview, column and summary visit.
3. A right-anchored camera push toward the waiting panel; six rows are fixed one at a time, including `31/02/2020` being refused before the real date is typed. Each resolved row leaves the waiting list and joins the preview.
4. All-clear at 275 customers, camera pulls back, commit is clicked.
5. Book receipt, search for `zo` with accents intact, browse down and back up, gentle centered push-in, then undo.
6. Return to the empty book while the finale fades out, ending at about 59.9 seconds.

Sound is generated live with Web Audio: a soft pad, bell motifs for parsing, resolutions, all-clear, commit, undo and finale, plus click, key, drop, and error sounds. No audio files are loaded.

## What is unfinished / honest notes

- **Film audio and browser autoplay**: Chromium's default autoplay policy leaves a fresh page's Web Audio context suspended until a user gesture. The film requests playback immediately, retries while suspended, and resumes on pointer, key, focus, or visibility events. In testing, sound started by itself and the analyser showed non-zero signal with Chromium launched with `--autoplay-policy=no-user-gesture-required`. Without that permission (or an equivalent recording-browser setting), the picture still plays but the default-policy browser keeps the audio context suspended because nobody touches the page.
- **Ambiguous numeric dates**: a column of purely numeric dates where every value is 12 or less cannot be distinguished between day-first and month-first without extra evidence. Dotted dates default to day-first, ISO/compact/month-name dates are unambiguous, and any day above 12 settles the column. The page does not ask about formats; the table simply shows the chosen reading.
- **Heuristic structure detection**: headerless inference and rejoining overflow fields (unquoted commas in addresses) are scored guesses. The review screen always shows the result before commit, and any column can be remapped, but a sufficiently unusual file may still need a manual remap.
- **In-memory book**: the server keeps all sessions in memory. Restarting `./run` starts empty, as required. Undo history lasts for the life of the running process; nothing is persisted to disk.
- **Waiting rows report one primary issue in the minimal API**: a row with several bad cells appears once in `waiting` with the first issue; the page shows all of that row's issues and keeps the row waiting until all are fixed.
- **Film launch test**: the film was exercised in headless Chromium at 1920×1080. Real windowed recording on the RTX 4090 display was not available in this environment; the film has no WebGL/WebGPU dependency and uses ordinary DOM, CSS transforms, canvas-2D background dots, and Web Audio.

## Files

- `build` — checks Node and syntax of server and browser scripts.
- `run` — starts the server with `--port`.
- `server.mjs` — HTTP server, static files, API routes, per-session stores.
- `lib/importer.mjs` — decoding, parsing, structure and column inference, value parsing, merge simulation.
- `lib/store.mjs` — imports, enriched view, commits, incremental fixes, event replay undo.
- `public/index.html`, `public/styles.css`, `public/app.js` — the application UI.
- `public/film.js` — the in-page film director and Web Audio sound engine.
- `public/fonts/` — bundled Fraunces and DM Sans.
- `public/demo/saltbox-accounts-export.csv` — demo file used on the home screen and by the film.
- `FILES.md` — what was wrong in each of the ten seed files and what Foxglove does about it.
