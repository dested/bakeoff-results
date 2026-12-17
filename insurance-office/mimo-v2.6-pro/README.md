# Harbor & Pine — The Claim Book

A claims portal for the three offices around the lake. It replaces the 2004
program and the spreadsheets that grew around it, and it is built to be looked
at: one book, four roles, every number openable.

## Run it

```
./build      # rebuilds book.db from the extract in seed/ (~1 second)
./run        # serves http://127.0.0.1:8080/
./run --port 8901
```

That is everything. Node 24 (its built-in `node:sqlite` is the only database),
no installs at runtime, no network calls, no CDN. The whole portal is in
`public/` and the whole API is one file, `server/server.js`.

`./build` refuses to finish if the extract has moved: 2,400 customers, 3,950
policies, 1,150 claims, 1,233 payments, 9,592 notes and 179 recorded import
exceptions are expected, and the money must add up.

## The four roles

Pick a name on the front screen — there is no password; the old system had none
either, and the door is a company problem, not a claim book problem.

* **Intake** — opens claims, hands them to an adjuster, writes notes. Never sees
  money.
* **Adjuster** — works their own claims: notes, reserve, payments, status. Can
  pay up to their own limit; anything more waits for a supervisor.
* **Supervisor** — their whole office, plus reassigning claims and signing the
  payments that are waiting. The morning screen is the worklist: what can’t
  wait, who is holding what, who has left.
* **Auditor** — the whole book, read-only, and the monthly count. Every figure
  opens the rows behind it.

## What is in the portal

* **Morning** — the day’s shape: open claims, set aside, paid out, overdue;
  then what can’t wait (payments waiting for a signature, claims nothing has
  happened to in over a month, claims with somebody who has left).
* **Claims** — the worklist. Filter by status, adjuster, office, product, loss,
  overdue; search by name, town, phone, policy or claim number; sort; select
  many and hand them over or set reserve in one go; export what is on screen as
  a CSV. Keyboard: `/` search, `↑ ↓` move, `Enter` open, `x` select,
  `g` then `m`/`c`/`n`/`p`/`h` to jump, `?` for help.
* **A claim** — the story and the money side by side: does the policy cover it
  (and why), what has been paid, what is set aside, what can still go out,
  notes that cannot be edited afterwards, and the history of who changed what.
* **Customers and policies** — found with half a name or the last four digits
  of a policy card.
* **Numbers** — the monthly count, for your desk, your office or everywhere:
  open claims by age, money by product, losses against premium. Click any bar
  or figure to see the claims behind it.
* **Payments** — everything that went out and what came back, filterable.
* **Team** (supervisors) — who is holding what, what they may pay, who is
  waiting for whom.
* **Data issues** — everything wrong with the old extract, said plainly. The
  full write-up is in [DATA.md](DATA.md).

## How money works

* A payment needs an idempotency `key` — the same key can never pay twice.
* Over the payer’s own limit, the payment is recorded as **waiting for a second
  signature**: it is committed against the policy limit but does not leave.
* A supervisor signs what is waiting. Nobody signs their own payment. Any
  supervisor may sign a payment entered by the claim team’s own supervisor
  (that is how the office signs off its own boss).
* No money on a closed claim, none on a claim the policy does not cover, and
  nothing that would push the claim past the policy limit — counting what is
  already committed.
* Everything is whole cents, and every payment is in the claim’s history.

## How the book changes

Editing a claim carries its `version`. If somebody else got there first you get
a 409 and a look at what is there now — no change is made. Who may change what:

* Intake opens claims and moves them between adjusters. Not the money, not the
  status.
* Adjusters work their own claims, not the money beyond reserve and payments
  within their limit.
* Supervisors work their office.
* Auditors change nothing at all.

Every change writes a history row (`GET /api/claims/:id/history`) — who, when,
what field, from what, to what. Nothing in the app can edit or delete history.

## The API

Seven endpoints define the contract the portal is judged by:

| | |
|---|---|
| `POST /api/session` | sign in `{userId}` → the person |
| `GET /api/claims/:id` | exactly: `id, status, policyId, lossDate, adjusterId, reserveCents, paidCents, covered, version` |
| `PATCH /api/claims/:id` | same shape, requires `version`; stale → 409 with the current claim |
| `POST /api/claims/:id/payments` | `{amountCents, payee, key}` → `{id, status: 'paid'\|'waiting'}` |
| `POST /api/payments/:id/approve` | → `{id, status}` |
| `GET /api/claims/:id/history` | `[{at, userId, field, from, to}]`, oldest first |
| `GET /api/report` | `{openClaims, openReserveCents, paidCents, overdueClaims}` |

Plus the portal’s own list, search, bulk, export, overview, breakdown and
exceptions endpoints. Success is always 200; problems are 401 (nobody signed
in), 403 (not your book), 404 (no such thing), 409 (somebody got there first),
422 (the book says no, and why).

## The film

`http://127.0.0.1:8080/?film=1` plays itself: sixty seconds, one December
morning — Dell opens the book, a payment goes in over his limit, and Marian
signs what is waiting. It is the real portal and the real API against a copy of
the database that is thrown away afterwards, with a hand on the screen and
sound made in the browser (click the page once if your browser keeps sound
locked until you do). It plays the same every time.

## Design

Warm paper and harbor navy, one serif for what people say and one sans for what
the machine says. Money is always right-aligned, always in the same shape, and
the loudest color is saved for what is wrong. The screens are built from one
pattern — a header, a strip of figures, panels, tables, timelines — so the app
feels like one place rather than seven.

## Where things live

```
seed/          the extract, exactly as it arrived
scripts/       import.js — builds book.db, rebuilds history, records exceptions
server/        server.js — the API, sessions, film clones, the book
public/        the portal: index.html, styles.css, js/
build, run     the only two commands you need
DATA.md        what the extract got wrong and what we did about it
```
