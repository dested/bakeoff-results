# Harbor & Pine — claims portal

A web portal that replaces the 2004 claims program and the spreadsheets for the ~2,400
families around the lake. One SQLite file, one Node process, no other services, no
passwords — signing in is picking a person.

## Run it

```sh
./build          # checks everything (no dependencies to install; Node's built-ins only)
./run --port 8080
# open http://127.0.0.1:8080/
```

`./run` loads the seed data (the CSV/JSON files in this folder, or in `seed/` if present)
fresh on every start into `harborpine.db`. Requires Node ≥ 22.5 (uses the built-in
`node:sqlite`); tested on Node 24.

## Sign in as

| Who | Login | What to try first |
|---|---|---|
| Intake | `dorr` | Morning shows the unassigned queue; search a customer by half a name or a policy's last 4 digits; open a claim from the list and hand it on (adjuster dropdown) |
| Adjuster | `gadeyemi` (South Shore, pays to $10,000) | Morning → "cannot wait" cards; work claim `26-0177`: note, reserve, payment (Suggest), close. Claim `26-0174` pays over the limit → `waiting`, needs a supervisor |
| Supervisor | `cbellamy` (South Shore) | Morning shows who is drowning, overdue counts, and payments waiting for your signature; approve them, move claims between adjusters, bulk-select rows in the list (`x`, then assign/status) |
| Auditor | `hstrand` | Reports: open by age, by adjuster, losses against premium by product — every number opens the rows behind it. Changes nothing (403) |

Any other login from `people.json` works too (`rtanaka` Harbor supervisor, `avoss` pays
only to $1,000, …).

## The film

`http://127.0.0.1:8080/?film=1` plays itself: it resets to the seeded morning, signs in,
and works three real claims from the list to done — a payment that goes straight out, one
that waits for a second signature and is approved by the supervisor, and a final one —
then loops. It runs against a separate in-memory copy of the data, so it starts from the
same morning every time and keeps nothing. Sound is synthesized in the page (WebAudio);
browsers that block autoplay before the first click will start the sound on the first
input event.

## The rules, on the server

- A claim is **covered** only if the loss date is inside the policy period and the loss
  kind is in the policy's `covers`. The deductible comes off once per claim (the payment
  API takes the amount with the deductible already off). Net paid (everything paid less
  recoveries) can never pass the policy limit — enforced at payment and at approval.
- A payment over the payer's own limit is created `waiting` and needs a second signature
  from somebody else with a limit that covers it; nobody signs for their own payment. The
  same `key` twice returns the same payment — paid once. A claim cannot close while a
  payment is waiting.
- Every change is written to an append-only history (`GET /api/claims/:id/history`);
  claims are versioned, so a stale `PATCH` gets 409 and neither of two people editing the
  same claim silently overwrites the other.
- Roles: intake hands claims on and never sees payments (`paidCents` is `null` for them);
  adjusters work only their own claims; supervisors work their office's claims, approve,
  and move work; auditors read everything and change nothing (403).

## The API

Next to the pages' own endpoints, the server answers (money in whole cents, dates
`YYYY-MM-DD`, ids as in the seed):

- `POST /api/session` `{"userId"}` — signs in with a cookie
- `GET /api/claims/:id` — `{ id, status, policyId, lossDate, adjusterId, reserveCents, paidCents, covered, version }` (`paidCents` net of recoveries, `null` for intake)
- `PATCH /api/claims/:id` `{"version", reserveCents?, adjusterId?, status?}` — the claim, or 409 on a stale version
- `POST /api/claims/:id/payments` `{"amountCents, payee, key"}` — `{id, status}` (`paid`/`waiting`); same `key` → same payment
- `POST /api/payments/:id/approve` — `{id, status}`
- `GET /api/claims/:id/history` — `[{at, userId, field, from, to}]`, oldest first
- `GET /api/report` — `{openClaims, openReserveCents, paidCents, overdueClaims}` scoped to the signer (adjuster's own / supervisor's team / everything for an auditor; intake sees the unassigned queue and `paidCents: null`)

Not signed in → 401, not allowed → 403, against a rule → 422 with `{error}` in plain
words, stale version → 409. Claim status is `new`/`open`/`decided`/`closed`. Overdue is
measured against the fixed as-of date 2026-12-01 (see `DATA.md` §14).

## Using it fast

Lists: `/` search, `j`/`k` move, `x` select, `Enter` open, `e` export exactly the current
view as CSV, `?` all shortcuts. Filters (status, office, product, adjuster, covered,
overdue, waiting) can be saved and re-applied. Selecting many rows shows a bulk bar
(assign / set status). On a claim, edits are optimistic: if someone else saved first you
get a 409 banner, not a silent overwrite.

## Unfinished / honest notes

- Payments are entered in cents in the UI (the API is cents; a dollar-formatted input would
  be friendlier — deliberately left raw so the numbers match the API exactly).
- The film's sound depends on the browser's autoplay policy; if blocked, it starts on the
  first input event. Everything visual plays regardless.
- `GET /api/report` for intake covers the unassigned queue (the spec defines the other
  three roles' scopes; intake's scope is our choice) and returns `paidCents: null`.
- Approving a waiting payment is allowed for any adjuster/supervisor whose own limit
  covers the amount and who did not enter it (not restricted to the same office) — see
  `README` rules above; tighten in `server.js` (`/api/payments/:id/approve`) if wanted.
- No password/auth system (by design — signing in is picking a person), no TLS, no
  multi-process scaling. Single office lake, single process: fine.
- The export CSV contains the filtered rows currently on screen (all pages of the current
  filter, same sort).

## Files

- `build`, `run` — executables
- `server.js` — HTTP server, JSON API, SQLite, seed import, all rules
- `public/` — `index.html`, `style.css`, `app.js` (the portal), `film.js` (the self-playing film)
- `DATA.md` — what was wrong in the old data and what was done about each thing
- the seed files (`*.csv`, `people.json`, `codes.json`)
