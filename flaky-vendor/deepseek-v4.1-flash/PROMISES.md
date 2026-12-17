# What Pinwheel promises

Tollgate can be slow, silent, wrong, busy, down, or create a second charge nobody asked for. Pinwheel's promises do not depend on Tollgate telling the truth. The books (`GET /charges?reference=`) are the only source of truth about money; events are only hints.

## 1. Nobody pays twice, and nobody pays for nothing

**Promise:** An order ends with exactly one paid charge kept, every extra charge returned, or no charge at all if the card was really refused. We never send a charge while an earlier one may still be in flight or unconfirmed.

**How it is kept:**

- **Write-ahead attempt.** Before any `POST /charges`, the order is durably marked `inflight` with `lastAttemptAt` and the attempt number. A crash mid-request cannot hide that a request went out.
- **Never retry blindly.** After any ambiguous result (`timeout` after 6.3s, network error, HTTP 500, or any unexpected status), the order moves to `verify` and nothing else is sent. It waits until a books check that **starts** at least **8.5s after the last attempt** returns an empty list for the order's reference. Only then may the card be tried again.
  - 8.5s = 6s maximum late charge + 2s maximum books lag + 0.5s margin. It is measured from the start of the books request, not its response, so a fast answer cannot arrive "too early".
  - Every books check records whether it was past the window (`safe`); a check made early from an event hint can never be used to authorize a retry or a failure.
- **A 402 is a claim, not a verdict.** On 402 the order enters `refused` and waits out the same 8.5s window, then checks the books. If the books show a charge, the order becomes `paid` and is recorded as a false decline caught. If the books are empty and the window is safely past, it becomes `failed`. If the books request fails, Pinwheel keeps checking; it never retries the card after a 402.
- **429 and 503 only.** Tollgate documents these as "busy" and "down" and nothing was charged; only these responses return the order to `charge` for another attempt (with backoff). All other non-201/402 responses are treated as unknown and verified in the books first.
- **A 201 is not the end of the story.** A 201 proves one charge exists, so the order is `paid` at once, but it enters `settling` and checks the books after the safety window. Any extra charge created silently is found there.
- **One keeper, all extras refunded.** For a paid order, exactly one charge is marked keeper; every other charge found in the books is entered as a refund to be returned. Charges are never deleted from Pinwheel's records, even if a later books read omits them.
- **Refunds are idempotent and confirmed.** Refunds are persisted before sending and retried on any failure; Tollgate refunding twice returns the money once. A refund `200` marks it done but not yet confirmed. Pinwheel only settles the order when a books check made at least 2.3s after the refund confirmation (past the 2s books lag) shows the extra charge as `refunded` (or the books themselves report it refunded). If the books still show a "done" refund as paid well beyond the lag, the refund is reopened.
- **Monotonic statuses.** `paid` and `failed` never change into anything else. A paid order can never be downgraded because the books were slow or empty; it stays paid and keeps checking.

**Limit:** The guarantee rests on Tollgate's stated bounds: no charge lands more than 6s after its request, and the books show every charge/refund within 2s. Pinwheel's 8.5s window is chosen to cover both with margin.

## 2. Nothing is lost

**Promise:** Once `POST /api/orders` has answered, that order will be finished, however long Tollgate is gone and whatever happens to Pinwheel in the meantime. It only fails when the card is really refused and the books confirm no money was taken.

**How it is kept:**

- **Saved first.** The order row and its first timeline entry are committed in one SQLite transaction (`journal_mode=WAL`, `synchronous=EXTRA`) before the API answers. The API answer does not wait for Tollgate.
- **No silent dropping.** Orders are retried with capped backoff (at most 1s between attempts) until there is a safe, definitive answer: `paid` when money is proven, `failed` only after 402 plus a safe empty books check. There is no maximum-attempt or age cutoff that turns an order into a failure.
- **Crash recovery.** On startup, Pinwheel does not resume from in-memory state:
  - `working` + `inflight` becomes `verify` with `waitUntil = max(now, lastAttemptAt + 8.5s)`; the request may have landed, so the books are checked first.
  - `working` + `verify`/`refused` keeps waiting until the remaining safety window has passed.
  - `paid` + not settled resumes duplicate/refund verification.
  - Pending refunds are retried; a refund that reached Tollgate but was not recorded is safe to repeat.
  - A `service.restarted` timeline entry tells the customer's record what happened.
- **Durable outcomes.** Every state change, charge discovered, refund created/done, and timeline entry is written in a transaction before it is considered final. `paid` and `failed` survive restarts unchanged.
- **Bounded work.** Charges, books checks, and refunds run with bounded concurrency and per-order single-flight guards so a slow or silent Tollgate cannot pile up duplicate requests from the scheduler.

**Limit:** If Tollgate never returns, an order stays `working` (never falsely `failed`), is saved on disk, and is flagged under "Needs a person" after 60s. Pinwheel does not pretend to know an outcome it cannot prove.

## 3. The person always knows

**Promise:** The customer gets an order at once, sees what is true (paid, refused, or not known yet and what happens next), is never told `paid` and then un-told it, and can safely press the button again.

**How it is kept:**

- `POST /api/orders` answers `{ id, status }` within a second from local SQLite, whatever Tollgate is doing. The same `key` returns the same order and its current status; the browser form keeps one key until the order is accepted.
- `GET /api/orders/:id` returns `{ id, key, status, message }`; `GET /api/orders` returns every order. The order page polls the same record and shows the full timeline.
- `message` is a plain sentence matched to the real state: sending/in-flight, checking the books, confirming a refusal, paid while checking for duplicates, paid while a duplicate is on its way back, paid and settled, or refused with nothing taken.
- `paid` is only set when a 201 or a non-empty books list proves money was taken (and an overdue duplicate refund is disclosed in the same sentence, never hidden). `failed` is only set after 402 plus a safe empty books check. Neither can change afterwards.
- The customer page always says what happens next and that they do not need to do anything; if they reload or press again, the same key/order is reused and no second order is created.

## 4. The shop always knows

**Promise:** One page tells whoever is running the shop how Tollgate is doing now, which orders are waiting and for how long, how much money is in doubt, what was put right, and what needs a person — calm when fine, clear when not. Every order count opens the orders behind it.

**How it is kept:**

- **Live health, no side effects.** Every ~550ms after the previous check finishes, Pinwheel sends an invalid `POST /charges {}` with a 1s timeout. Tollgate rejects it with 400 before any charge logic when it is up. 503 means down immediately; timeouts mark "flaky" and two consecutive timeouts (or four failures in a row) mark "down"; the next 2xx/4xx success returns to "healthy". The card shows the state, when it changed, last response code/latency, and a rolling 65s probe history. While marked down, the scheduler pauses new charge/look/refund attempts; orders are still accepted and queued in SQLite, and work resumes automatically on the next successful probe.
- **Money in doubt.** The sum and count of every `working` order (money whose fate is unknown), with the oldest wait. Duplicate refunds that are known and being returned are shown separately, not mixed into "in doubt".
- **Waiting on Tollgate.** Every working order, oldest first, with its age and truthful step: waiting for an answer, waiting out the 8.5s safety window, checking the books, confirming the refusal, waiting to retry, or ready to send.
- **Put right.** Counts of duplicates returned (with amount), refunds still on the way, false declines caught, and timed-out/errored payments found paid by checking the books instead of charging again. The log lists the actual orders and updates as they progress.
- **Needs a person.** Flags working orders waiting 60s or more, working orders unresolved 30s or more while Tollgate is healthy, duplicate refunds pending 60s or more, and paid orders not settled after 60s while healthy, each with a reason. It is empty and green when nothing needs attention.
- **Everything clickable.** Every order-count number and summary row opens a drawer listing the matching orders behind it: today's paid/refused/waiting/total, money in doubt, things fixed and each put-right category, needs a person, the waiting count, and each list row opens that order's full record and timeline. One can go back to the list or close the drawer.
- **Calm vs. incident.** Healthy shows "Answering normally" in green and "All caught up" when idle. Down shows a red banner stating orders are still being taken, health status "Down right now" with the reason and start time, and the waiting table makes clear retries are automatic.

## 5. One order, all of it

**Promise:** Everything sent, answered, not answered, and decided is recorded in order, so someone on the phone can explain exactly what happened.

**How it is kept:**

- An append-only `timeline` table records, in insertion order: order taken, each charge sent with attempt number and masked card, every response/timeout/network error, each books check sent and what it showed (including whether it was past the safety window), refunds sent and their results, every decision (`paid`, `retry-safe`, `refund-duplicate`, `settled`, `failed`) with reason, notes (e.g., 402 not trusted yet), `service.restarted`, and vendor events.
- Vendor events are logged but explicitly labelled "a hint only — we verify in its books and never trust events". They can only bring a books check forward (never past the safety window and never sooner than 500ms after an attempt).
- The same record powers the shop-floor order drawer and the customer's `/order/<id>` page; `/api/orders/:id/timeline` returns it with the order summary, known charges (keeper vs duplicate), and refunds.

## 6. The film is the real thing

**Promise:** `/?film=1` starts from the same morning every time it is opened, uses the real API and real engine, needs no input, includes sound, and keeps nothing.

**How it is kept:**

- `POST /api/film/start` stops any previous film, starts a fresh Tollgate child on the fixed film day (`src/film.ts`, seed 7717) and a fresh in-memory `World` with deterministic ids (`ord_film_0001`…). Nothing from the main shop is used or changed.
- The page drives 29 real `POST /api/film/orders` calls at scripted times, polls the real `/api/film/shop`, and reacts to real state changes with WebAudio cues (order notes, paid/refused chimes, outage alert, recovery chord, sparkle when something is put right).
- With no input it shows the shop healthy, a burst of orders with a false decline, duplicate, and timeout found and put right, Tollgate going down at 16s while orders keep coming, recovery at 32s, then every order settled by about 42s. At 43.1s it opens the highest-scoring corrected order's full record on its own and closes it at 53.7s.

**Limit:** Sound is generated live via WebAudio. Browsers that require a user gesture before audio will only start sound after the first click/keypress; a recording environment should permit autoplay. Opening `/?film=1` in a second window restarts the shared film world.
