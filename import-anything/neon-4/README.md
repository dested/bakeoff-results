# Foxglove — Bring your customers with you

Foxglove is the customer import workspace for small shops moving off older tills, spreadsheets, and accounting exports into a clean customer book.

It is designed for a shopkeeper with ten minutes before opening — never asking about encodings, delimiters, date orders, or spreadsheet quirks.

## Build & Run

```bash
./build
./run --port 3000
```

Then open `http://127.0.0.1:3000/` in desktop Chrome.

- `./run --port <n>` always starts with an empty customer book and runs completely offline (all fonts, icons, styles, and Web Audio synthesis are bundled locally; zero CDNs or external requests).
- Open `http://127.0.0.1:<n>/?film=1` to watch the 60-second autonomous walkthrough with synthesized sound. Film mode runs inside an isolated ephemeral session so it always starts from an empty book and leaves nothing in the real book.

## What to try first

1. **Drop `seed/Halfmoon Yoga - Sheet1.csv`** (or click it under *Try one of ten real shop files*):
   - Notice it immediately decodes Excel serial dates (`40609 → 7 Mar 2011`), restores stripped US ZIP leading zeros (`4188 → 04188`), and splits out the 15 waiting rows (9 ruined scientific-notation phones, 3 `#N/A` streets, 3 broken emails).
   - Click **Bring in 605 ready customers** right away — good rows never wait for bad ones.
   - Switch to **Waiting (15)** and clear all 9 ruined phones in **one click**, clear all 3 `#N/A` streets in **one click**, fix the 3 emails on the spot, and bring in the remaining 15 fixed customers.
   - Open **Import history** and click **Take this import back** to see the exact before/after undo preview and cleanly roll back both commits as one.
2. **Drop `seed/Kundenliste Bootsverleih Ahlsee.csv`** to see automatic Windows-1252 German accents (`Straße`, `Rössler`, `Süderbrück`), semicolon delimiters, `Nachname;Vorname` reordering, `DD.MM.YYYY` dates, and European decimal-comma balances (`1.656,99`).
3. **Drop `seed/pocket_twine_customers_2026.csv`** (1,951 rows) to see automatic repair of 6 unquoted-comma street addresses (`161 Cove View Dr, Apt 10`), 102 joined duplicate rows (inspectable side-by-side under **Duplicates joined**), and 6 distinct same-name customers kept separate.
4. **Drop the same file twice** to confirm zero duplicates are created (`0 added, 0 changed`).
5. **Drop `seed/members.csv`** (no header row at all) and check the **Columns** tab to see content-inferred columns with line 1 preserved as customer #1 (`Karl Achterberg`).

See [FILES.md](FILES.md) for the complete breakdown of all ten files in `seed/`.

## HTTP API

The server exposes the full customer-book API with no authentication required:

| Request | Response |
|---|---|
| `POST /api/imports?name=<file name>` (raw file bytes as body) | `{ id }` — reads file and infers columns; nothing in book yet |
| `GET /api/imports/:id` | `{ id, rows, columns: [{ heading, field }], waiting: [{ line, field, reason }] }` |
| `PATCH /api/imports/:id/rows/:line` `{ <field>: "<as typed>" }` | Updates a waiting row and re-validates live |
| `POST /api/imports/:id/commit` | `{ added, changed, waiting }` — commits ready uncommitted rows; safe to call again after fixing waiting rows |
| `POST /api/imports/:id/undo` | Takes the entire import back cleanly (even non-LIFO, after later imports) |
| `GET /api/customers` | `[{ id, name, email, phone, street, city, postcode, since, owesCents, mayEmail, extra }]` |

## Tests

```bash
bun test
```

Runs automated tests covering all ten files in `seed/`, unseen synthetic files (French Windows-1252, double-encoded UTF-8 mojibake, classic Mac `\r` pipe-delimited exports, Australian 4-digit postcodes, 40-row batch fixes), phone-only duplicate matching, incremental commits, and non-LIFO undo.

## What is unfinished / known trade-offs

- **Excel binary `.xlsx` / `.xls` workbooks**: Foxglove handles delimited text exports (CSV, TSV, semicolon, pipe) in UTF-8, UTF-8 BOM, UTF-16 LE/BE, UTF-32, Windows-1252 / Latin-1, and double-encoded UTF-8 mojibake. Native binary `.xlsx` parsing is not yet included.
- **Ambiguous 2-state opt-out columns**: For inverted opt-out checkbox columns like Saltbox's `No emails` (where only `'x'` and blank exist), Foxglove treats `'x'` as `mayEmail: false` and unmarked blanks as `mayEmail: true`, with a one-click flip toggle in the **Columns** tab if a shop prefers treating unmarked rows as `false`.
- **Single-book persistence**: `./run --port <n>` creates a fresh SQLite database on launch (per spec, starting with an empty book) and cleans it up on exit. Set `FOXGLOVE_DB=/path/to/book.db` to persist the SQLite ledger across restarts.
- **Cross-file manual customer editing / export**: Customers can be searched and inspected in the Customer Book and rolled back per import, but individual post-import editing and CSV re-export are not yet built.
