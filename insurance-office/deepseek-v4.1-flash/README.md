# Harbor & Pine Claims Desk

A web portal that replaces the 2004 claims program and the spreadsheets around it. One place for intake, adjusters, supervisors and auditors to work a claim from first call to final payment, with the rules enforced on the server, a history nobody can edit, and numbers that add up.

Everything runs from this folder with nothing installed beyond Python 3: a standard-library HTTP server, SQLite, and plain HTML/CSS/JavaScript. No build step downloads anything, no page loads a CDN, font or image from the network, and all money is handled in whole cents.

## Run it

```sh
./build                 # rebuilds data/seed_template.db from the seed extract (optional: ./run does it if missing)
./run --port 8080       # serves http://127.0.0.1:8080/ until stopped
```

`./run` resets the working database from the seed template on every start, so the portal always opens on the same morning: business date **2026-12-02**, monthly report as of **2026-12-01**. Nothing done in the portal survives a server restart unless you keep a copy of `data/portal.db` yourself. `./run` accepts `--host` as well (default `127.0.0.1`).

There are no passwords. Signing in is picking a person from the list.

### Good people to sign in as

| Login | Name | Role | Office | Single-payment limit |
|---|---|---|---|---|
| `gadeyemi` | Grace Adeyemi | Adjuster | South Shore | $10,000 |
| `cbellamy` | Curtis Bellamy | Supervisor | South Shore | $50,000 |
| `ksimms` | Kayla Simms | Intake | — | — |
| `hstrand` | Helen Strand | Auditor | — | — |
| `rtanaka` | Ruth Tanaka | Supervisor | Harbor | $75,000 |
| `wfenner` | Walt Fenner | Adjuster (left 2026-08-14) | North Shore | cannot sign in |

The sign-in screen lists everyone active, grouped by role, with their limit shown so a new user can tell who can sign what.

## What to try first

**As Grace Adeyemi (`gadeyemi`), South Shore adjuster.** Today is built to answer "what can't wait": her open claims, the three most urgent in priority order with the reason spelled out, coverage concerns, and anything waiting on a signature.

1. Open claim **26-0049**. Coverage, policy period, deductible and remaining limit are on one page. Record a payment of **$1,250.00** to *North Shore Restoration* — it is under her $10,000 limit, so it goes out as **Paid**; set the reserve to 0 and close the claim.
2. Open **26-0059**. The loss is ice damage and the policy does not cover it. The page says *Not covered* and why, and the server refuses any new payment. Write a note, set the reserve to 0, close it.
3. Open **26-0522**. Record a payment using *Use suggested* ($11,485.83, estimate less deductible). It is over her limit, so the claim shows a **Waiting for signature** payment.

**As Curtis Bellamy (`cbellamy`), South Shore supervisor.** His morning lists what needs a signature and whose desk is overloaded. Go to **Approvals**: the waiting Lakeshore Restoration payment is there. Approve it (the server refuses if the approver is the person who entered it), then open 26-0522, set the reserve to 0 and close it. His team page also shows the departed adjuster's open claims and lets him move them one at a time or in bulk.

**As Kayla Simms (`ksimms`), intake.** A caller rings in. Find them under **Customers** by half a name or the last four digits of a policy (try `vandenberg` or `5073`; the household's policies come up with the customer). Choose **New claim** from the claims list, enter the policy number (`HP-C-745073` for Anita Vandenberg), the kind of loss, the dates, the place and what happened; the claim number is allocated and the claim opens as New. Hand it to an adjuster under Handling. Intake never sees a payment amount, a reserve or a paid total anywhere: not in lists, not on a claim, not in exports, not in reports.

**As Helen Strand (`hstrand`), auditor.** She can open everything, including Reports and Data health, and change nothing. Every edit control is absent or disabled, and the server refuses writes from an auditor regardless of what the page sends.

**Any role:** press `/` or `Ctrl`/`⌘`+`K` for the command palette (arrow keys and Enter; jump to a claim like `26-0522`, a customer, a person or a page), and `?` for the shortcut sheet. Tick the checkboxes on a claims page for bulk reassign or bulk status change. Filter a claims list, save the view, then **Export view** — the CSV holds exactly the rows and columns on screen, in the same order.

## What is in the portal

- **Today** — a role-specific morning: an adjuster's urgent queue, a supervisor's signatures / overload / reassignment panels, intake's new claims and hand-offs, an auditor's whole-book overview. Every count opens the list behind it.
- **Claims** — one dense, server-paged list over the whole book (or the person's scope). Search by claim, policy, customer, place or description; filters for status, office, adjuster, product, loss, age, coverage and special flags; sortable columns; saved views; bulk reassign and bulk status change; keyboard driven; export that mirrors the view.
- **One claim** — customer and household, policy with coverage test and remaining limit, what happened, estimate / deductible / reserve, every payment (paid, waiting, void, recoveries), notes, attachments-free history, related claims on the same incident, and the next step. Optimistic concurrency: an edit carries the version it was based on, so a second person gets a clear conflict message instead of silently overwriting.
- **Customers** — search by name, phone, customer number or policy digits; household view that links duplicate customer records.
- **Approvals** — every waiting payment the person may see, newest first, as a card with payee, claim, amount, who entered it and why it is held. A supervisor who may sign gets an **Approve payment** button; anyone else gets the reason they cannot. Nobody can sign their own payment, supervisors cannot approve outside their office or above their own limit, and auditors only read. A waiting payment can be voided from its claim.
- **Reports** — the monthly report the old program produced (open claims, set aside, paid net of recoveries, overdue), plus breakdowns by age, product and office. Every number is a link to the rows behind it.
- **Data health** — the honest list of what the old extract got wrong, what was normalised, what was quarantined and what was flagged, with counts, amounts and what was done about each. Supervisors and auditors also see the unmatched payment table.

### Rules the server keeps

- **Coverage**: a loss is covered only when the loss date falls inside the policy period (inclusive) and the policy lists that kind of loss. The deductible comes off once per claim, not per payment. Net paid on a claim can never pass the policy limit; a claim already over its limit from the old system accepts no further payment.
- **Signatures**: a payment above the entrant's limit is stored as *waiting*, never paid. A supervisor in the same office with a limit at or above the amount must approve. Nobody approves their own payment, including supervisors. An approved payment becomes *paid* in the same transaction.
- **Idempotency**: every payment carries a client `key`; sending the same key again returns the same payment instead of paying twice.
- **Closing**: a claim cannot be closed while any payment on it is waiting.
- **Statuses**: moving to `closed` sets the closed date to the business date; reopening clears it. Reassignment only goes to an active adjuster in the same office.
- **Roles**: intake can create claims and hand them on, never sees money; adjusters work claims assigned to them; supervisors see their office and approve; auditors read everything and write nothing.
- **History**: every change appends who, when, what field, old value and new value to an append-only log; no API or page can edit or delete an entry.
- **Scope**: lists, search, counts, reports, exports and direct claim URLs all apply the same role scope on the server.

## The film (`/?film=1`)

Open `http://127.0.0.1:<port>/?film=1` in a fresh 1920×1080 window and leave it alone. It is the real portal, driven by a scripted cursor (`web/film.js`) against the real API, with no slides, captions or mock screens. The fade starts at about 56 seconds and the screen is fully dark by about 57 seconds, so a 60-second recording catches the whole thing and ends on a calm frame.

- It signs in as Grace Adeyemi and works three different claims from the list to closed: **26-0049** (paid $1,250, reserve 0, closed), **26-0059** (not covered, note added, reserve 0, closed), and **26-0522** (suggested payment $11,485.83, waiting for signature). It signs out, signs in as Curtis Bellamy, approves the waiting payment from his queue, finds the claim again through the command palette, closes it, and finishes on the Reports page.
- It starts by itself. The score is a 60-second piece synthesized for this project (`web/audio/score.mp3`, 96 BPM, D major) and played through `Audio`; interface cues (keys, clicks, chime, approval) are generated live with WebAudio. If Chrome blocks autoplay at load, the film retries every 1.2 seconds and again on the first interaction; the picture never waits for sound.
- Film sessions run against a **private throwaway copy** of the database created under the system temp directory (`/tmp/harbor-pine-film/`), reset on every fresh film sign-in, reaped automatically, and removed on server shutdown. The real `data/portal.db` is never touched, so the film starts from the same morning every time and leaves nothing behind.

## Layout

```
build              executable: checks sources/assets, rebuilds data/seed_template.db, removes runtime db
run                executable: ./run --port <n>, resets portal.db from the template and serves
seed_import.py     reads the seed extract, normalises it, records every finding, writes data/seed_template.db
server.py          HTTP server, JSON API, rule engine, history, exports, static files, film session store
data/              seed_template.db (built, committed) and portal.db (runtime, recreated on start)
web/index.html     single page shell
web/app.js         SPA: router, views, forms, lists, palette, film hooks
web/styles.css     design system and layout
web/film.js        the 60-second film controller (cursor, choreography, SFX, score sync)
web/audio/score.mp3  the 60-second score (1.2 MB, generated for this project; no other audio files)
README.md          this file
DATA.md            what was wrong in the old data and what was done about it
```

### API

The JSON API the pages use lives under `/api/` on the same server, with money in whole cents and dates as `YYYY-MM-DD`. It includes the contract the brief specifies (`POST /api/session`, `GET /api/claims/:id`, `PATCH /api/claims/:id`, `POST /api/claims/:id/payments`, `POST /api/payments/:id/approve`, `GET /api/claims/:id/history`, `GET /api/report`) plus the pages' own endpoints (`/api/dashboard`, `/api/approvals`, `/api/claims`, `/api/claims/export.csv`, `/api/customers`, `/api/customers/:id`, `/api/search`, `/api/views`, `/api/data-health`, `/api/reports/overview`, `/api/me`, `/api/meta`, `/api/claims/:id/detail`, `/api/claims/:id/notes`, `/api/claims/:id/recoveries`, `/api/payments/:id/void`). Unauthenticated calls get `401`; forbidden calls `403`; rule violations `422` with `{ "error": "..." }`. The seeded baseline monthly report for all offices is 457 open claims, $1,788,150.00 set aside, $5,001,380.98 paid and 92 overdue.

## What is unfinished, and choices made

- **Sign-in is picking a person**, as the brief asks; there are no passwords, sessions are in server memory, and restarting the server signs everyone out and resets the data by design.
- **Duplicate customers are linked, not merged.** 46 duplicate pairs are grouped into households under the earliest customer number; policies and claims were deliberately not re-keyed, because renumbering would break the promise that every id is the one in the seed extract.
- **Possible duplicate claims are flagged, never auto-merged.** Four same-policy/same-date/same-cause pairs are cross-linked and tagged; a person decides.
- **No claim merge or delete tools.** Claims can be reassigned and closed, not deleted; there is no UI to undo a payment (a recovery is a negative payment, which is how the old data records money coming back).
- **Exports are CSV only**, rendered from the same query and column set as the visible list. There is no PDF or XLSX export.
- **The film has no voice-over.** Sound is the synthesized score plus interface cues; browsers that refuse autoplay even after retries will play the film silently until the first gesture.
- **Tested in Chromium at 1920×1080** (Playwright, headless and recorded); other browsers and small screens are not part of the brief and were not polished, though the layout narrows reasonably.
- **One process, local only.** The server binds to `127.0.0.1` and uses a single SQLite file with a global write lock; it is built for one office's load on one machine, not for a public deployment.
