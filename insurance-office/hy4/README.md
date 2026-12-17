# Harbor & Pine — the claims desk

The web portal that replaces the 2004 claims program and the spreadsheets. One claim, whole; the rules held on the server; history nobody can edit; lists that stay fast.

## Run it

```
./build                 # imports seed/ into data/portal.db (Bun + its built-in SQLite)
./run --port 8788       # serves http://127.0.0.1:8788/
```

`build` needs only Bun (installed on this machine) and the files in this folder; no packages, no database server, no network at run time. `run` also imports automatically if the database is missing. Nothing is fetched from a CDN: fonts are system fonts, the mark is an inline SVG, film sound is generated in the browser.

Open `/?film=1` for the 60-second guided morning. It signs itself in, works three real claims against an isolated copy of the database (so nothing it does is kept), and starts its own sound by itself.

## Sign in as

There are no passwords: pick a person. Good ones to try:

| Person | Login | What you will see |
|---|---|---|
| Dell Hutchins | `dhutchins` | Adjuster, North Shore, 47 open claims, $10,000 payment limit. The three that cannot wait. |
| Marian Oakes | `moakes` | Supervisor, North Shore. Second signatures, team load, the numbers, move work around. |
| Kayla Simms | `ksimms` | Intake. Opens claims, finds customers and policies, never sees a payment. |
| Helen Strand | `hstrand` | Auditor. Reads everything, changes nothing. |

All 24 logins are on the sign-in screen, grouped by role with their team and payment limit. `POST /api/session {"userId":"dhutchins"}` does the same thing with a cookie.

## What to try first

1. **Morning** — three cards that cannot wait, five numbers that each open the rows behind them. `/` focuses search; `?` shows the keyboard.
2. **Claims** — search half a name (`dahl`), a last-four (`4153`), a payee or a place. Stack filters, save the view, `j`/`k` to walk, `x` to select, `a` to hand many rows to an adjuster, `e` to export exactly the filters, order and columns on screen.
3. **One claim** — `26-0186` (Dell's, overdue), `26-0071` (room under a large limit), `26-0238` (a legacy payment waiting for Marian's signature), or `21-0001` (closed, full history). Customer, policy, what happened, coverage, money, notes, immutable history and the next decision are all on one page.
4. **Rules you can watch hold** — try to pay more than $10,000 as Dell: it becomes *waiting*. As Marian, **Signatures** → **Sign & pay** (nobody signs their own; only a supervisor can). Try to close a claim with a payment waiting: 422, in plain words. Send the same payment key twice: one payment.
5. **Numbers** (Marian or Helen) — open claims by age, money set aside, money paid, losses against premium by product. Every figure is a link to the rows behind it; the buckets add to the totals.
6. **Data health** — every finding from the old files and what was done about it. Also `DATA.md`.

## The API next to the pages

```
POST /api/session {"userId"}                    GET  /api/claims/:id
PATCH /api/claims/:id {"version",...}           POST /api/claims/:id/payments {"amountCents","payee","key"}
POST /api/payments/:id/approve                  GET  /api/claims/:id/history
GET  /api/report
```

Money in whole cents, dates `YYYY-MM-DD`, ids unchanged from `seed/`. 401 not signed in, 403 not allowed, 409 stale version, 422 against a rule with `{error}` in words a person understands. The pages also use `/api/morning`, `/api/list`, `/api/export`, `/api/views`, `/api/bulk`, `/api/numbers`, `/api/claims/:id/detail`, `/api/claims/:id/notes`, `/api/lookup`, `/api/issues` and an SSE stream at `/api/live` (two people on one claim see each other's changes; a stale version never overwrites).

The report is anchored to **2026-12-01**, the day the old program was emptied, so overdue is counted the way the old monthly report counted it. `/api/claims/:id/history` is oldest first; seeded history is reconstructed from reports, notes, payments and status changes, and every change made in the portal is appended to the same read-only log.

## What is unfinished / honest notes

- Authentication is deliberately just picking a person; there are no passwords, and sessions live in the server's memory (a restart signs everybody out).
- The seed has no photos, documents or emails, so the portal has no attachment store. Intake can open a new claim, but there is no UI to void a portal payment or to edit an estimate (the rules around both live on the server).
- The list loads 200 rows at a time with **Load more** rather than a virtualised window; sorting and filtering happen in SQLite so it stays quick on the full 1,150 claims / 3,950 policies.
- Bulk actions in the UI are assign and status; reserve is available through `POST /api/bulk` but has no bulk control on screen.
- The film is a fixed script of one morning (three claims, one supervisor cameo), running on an in-memory-like fork of the database in `/tmp`. It is not an editor or a slide deck — it drives the real app.
- `DATA.md` lists the legacy mistakes that were kept so the numbers add up (six claims already over their policy limit, four payments already out on uncovered claims, five tiny negative balances). They are flagged, not hidden, and no new payment can make them worse.
