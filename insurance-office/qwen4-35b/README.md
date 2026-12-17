# Harbor & Pine claims portal

The portal for the three offices — North Shore, South Shore and Harbor — that replaces the old claims program and the spreadsheets it was propped up with. It reads the same export the old program was taken out of, on the evening of 2026-12-01, and turns it into something you can work in: one page per claim with everything needed to decide, a morning that says what can't wait, and a Numbers page that is the old monthly report computed live instead of by hand.

There are no dependencies to install. The server is Node's built-in `node:http` and `node:sqlite`, the pages are plain ES modules and hand-written CSS, and the whole thing starts from the files in this directory.

## Starting it

```
./build                  # checks everything parses, checks the seed, prints what is wrong with it
./run --port 8080        # http://127.0.0.1:8080
node test/api.test.mjs   # 149 assertions against the running rules
```

`./build` also writes `web/roster.json`, the list of people who may sign in, so the sign-in door does not need a session first. If the build is green and the tests pass, the portal is running.

## Signing in

There are no passwords. The door lists everybody in the export and you pick yourself: 24 people, four roles, and the role is what decides what you can do.

- **INTAKE** opens claims and writes what the customer said. Money is not shown to intake and cannot be changed.
- **ADJUSTER** works a book of claims. Each one has a ceiling: `pays_up_to_usd` is the most they may pay out in one payment without somebody else signing, and above it the payment goes into the queue as HELD.
- **SUPERVISOR** runs one office: the waiting signatures, the claims with nobody on them, the work of somebody who has left. Their signature is the second signature.
- **AUDITOR** reads and changes nothing. The Numbers page is theirs.

Walt Fenner left on 2026-08-14 and is still on the door, badged as having left, with his nine open claims at the top of the supervisor's queue. The portal will not hand new work to a person who has left, and it will not silently reassign his files.

## The film

```
/?film=1
```

Sixty seconds, played by itself on the real pages against the real rules: a cursor, sound, Grace Adeyemi signing in, one claim paid and closed, one claim over her limit waiting for a supervisor's signature, intake opening a new one and handing it on, and the auditor's Numbers page at the end. It runs against a copy of the data held in memory for the film alone, reset on every load, so it never touches the live book and always starts from the same morning.

## What to try, as an adjuster

Sign in as **Grace Adeyemi** (gadeyemi):

- **Morning** (`M`) is her day: the book, what is overdue, what is waiting, in the order the old program's thirty-day rule puts them.
- **Claims** (`C`) is the whole book, filterable and sortable; the priority sort puts the claim that has sat longest at the top, not the one written last. Filters you like are saved and come back next time.
- **A claim** (`O` on a row) is everything: the customer, the policy and whether the loss is covered by it, the money in and out, the notes, and the changes — reserve, payment, recovery, status, assignment. Every change carries the version it was made against: change a claim in two places and the second save refuses, shows what moved, and keeps what you typed.
- **Payments** check the policy limit and the estimate before they go out, and carry an idempotency key, so entering the same payment twice gives the same payment. A payment above your ceiling waits for a second signature; a claim will not close while one of its payments is waiting, and closing releases its reserve.
- **Find** (`F` or `/`) searches claims, customers, policies and people at once. **Data problems** (`P`) is the list of everything wrong with the old export and what was done about it; the reasoning is in `DATA.md`.
- **Numbers** (`R`) is the old monthly report, live: open claims, set aside, paid net of what came back, overdue by the thirty-day rule.
- **Open one** (`N`) is intake's form; the policy search takes a number, a name, or the last four digits on the card.

On a list, `j` and `k` walk the rows, `O` opens one, `X` ticks one, `E` exports what is on the screen as CSV. `?` is the whole keyboard.

## How it is put together

- `server/seed.mjs` reads the export and fixes it on the way in: dates to ISO, money to integer cents, coverage worked out once and stored on the claim so it cannot drift.
- `server/diagnose.mjs` is the single source of truth for what is wrong with the export; the build, `npm run diagnose` and the Data problems page all print the same list.
- `server/db.mjs` holds the data in two in-memory SQLite databases: the live book, and the film's copy.
- `server/api.mjs` is every rule — coverage, limits, signatures, versions, idempotency, the report — and `server/index.mjs` serves the pages and the API.
- `web/` is the portal: no build step, no framework. `web/film.js` is the film.
- `test/api.test.mjs` tests the rules against a seeded database, including the refusals.

## What is unfinished, honestly

- **There is no authentication.** The door is the whole of it. That is fine for a portal on the office network where everybody knows everybody, and it is not fine for anything facing the internet; a real deployment needs identities from somewhere.
- **The database is in memory.** Restart the server and everything you changed is gone; the export files are the source of truth and the seed is rebuilt from them on every start. Writing the changes back is the first thing a real deployment needs.
- **The orphan payment is still orphaned.** P30440's claim sheet has to come out of the old program; until then it is quarantined and visible, not counted.
- **Nothing about the old program's assignments is dated**, so claims reported before their adjuster started are handed-over work, not a mystery, and are left alone.
- **No attachments.** What intake wrote in `what_happened` is what there is; photographs stay on email for now.
- **One currency, one reading of the codes.** The codes are what `codes.json` says they are; if a claim's loss code looks wrong for its policy, the claim is badged not covered rather than guessed at.

`DATA.md` is the full account of the export: every problem found, what was done to it, and why.