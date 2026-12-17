# Promises — Pinwheel Kites Order Service

This document states the exact guarantees Pinwheel makes regardless of how badly Tollgate behaves or when our own process is killed, and explains the concrete mechanisms that enforce each one.

---

## 1. Nobody Pays Twice — We Never Ask for Money That May Already Be There

**Promise:**
- Submitting the same order `key` any number of times (sequentially or concurrently) creates **at most one** order and **never** initiates a second charge.
- Once a `POST /charges` request has been sent to Tollgate, Pinwheel will **never** send another `POST /charges` for that order while the first attempt could have taken money or could still take money.
- If Tollgate itself creates two charges from a single `POST /charges` request (`double`), Pinwheel automatically detects the duplicate and refunds it until exactly one paid charge remains.

**How we keep it:**
1. **Database-enforced idempotency:** `orders.idempotency_key` has a `UNIQUE` constraint in SQLite. `POST /api/orders` resolves conflicts atomically inside a transaction, returning the existing `{ id, status }` immediately and logging the duplicate press cleanly in the order timeline.
2. **Write-ahead attempt fence before network I/O:** Before calling `fetch(POST /charges)`, Pinwheel commits a `charge_attempts` row with `state = 'IN_FLIGHT'`, `started_at`, and `safe_after` inside a durable SQLite transaction (`PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;`). A structural guard (`hasBlockingAttempt`) refuses to issue a new `POST /charges` if any earlier attempt is in `IN_FLIGHT`, `UNCERTAIN`, `DECLINED_UNVERIFIED`, `PAID`, or `FALSE_DECLINE_PAID`.
3. **Strict mathematical settlement windows:** From Tollgate's documented behavior (`VENDOR.md`), an abandoned charge can land up to `LATEST_MS = 6,000 ms` after sending, and `GET /charges?reference=` can lag up to `BEHIND_MS = 2,000 ms`:
   - **Unanswered / timed-out / 504 / connection-error / crash-recovered attempts:** `safe_after = started_at + 8,800 ms` (`6,000 + 2,000 + 800 ms` safety margin).
   - **Explicit `500` responses:** Tollgate takes money *before* returning `500`, so `safe_after = ended_at + 2,600 ms` (`2,000 + 600 ms` margin).
   - **Verification lower bound:** Before calling `GET /charges?reference=<order.id>`, we record `queryStartedAt = Date.now()`. Early checks can discover a charge immediately (marking the order `paid` fast), but an empty `200 []` is **only** treated as proof of `$0 taken` when `queryStartedAt >= attempt.safe_after`. Until then, retries are strictly forbidden.
   - **Explicit `429` and `503` responses:** Only when Tollgate explicitly returns `429` or `503` (which occur before any charge is taken) is the attempt marked `REJECTED_RETRYABLE` and queued for backoff/outage retry. If the process crashes *before* receiving `429`/`503`, it is treated conservatively as `IN_FLIGHT` -> `UNCERTAIN`.
4. **Mandatory post-payment duplicate audit & prioritized auto-refunds:**
   - Every order transitioning to `paid` enters `PAID_AUDITING` with `audit_not_before = ended_at + 2,600 ms` (or `safe_after` when recovered from an uncertain attempt).
   - When `GET /charges?reference=<order.id>` runs at `>= audit_not_before`, any `paid` charge other than `primary_charge_id` moves the order into `PAID_REFUNDING` — the **highest priority** queue in the worker pool.
   - Duplicate refunds use `POST /charges/<id>/refund` (idempotent on Tollgate). If a refund times out (`refund.silentPaid`), the next tick checks `GET /charges/<id>` before retrying so refunds settle rapidly.
   - Once all extras are refunded, a final post-refund `GET /charges?reference=<order.id>` audit after `refunded_at + 2,600 ms` confirms Tollgate's books show exactly one `paid` charge.

---

## 2. Nobody Pays for Nothing — False Declines Are Caught Before Failing

**Promise:**
- An order is **never** marked `failed` if Tollgate took money for it.
- An order only transitions to `failed` when the card was genuinely refused and Tollgate's books confirm `$0` taken.

**How we keep it:**
1. When `POST /charges` returns `402`, Pinwheel does **not** mark the order `failed`. Instead it keeps `status = 'working'`, enters `VERIFYING_DECLINE`, and sets `safe_after = ended_at + 2,600 ms`.
2. After `safe_after`, Pinwheel queries `GET /charges?reference=<order.id>` (retrying lookups on `500`/`503`/timeout — never guessing).
3. If Tollgate returns `200 []` after `safe_after`, the decline is confirmed and the order closes as `failed`.
4. If Tollgate returns one or more `paid` charges, Pinwheel catches the false decline (`put_right.false_decline`), marks the order `paid` (and refunds any duplicates if `> 1`), and never re-charges the customer.

---

## 3. Nothing Is Lost — Survives `SIGKILL`, Power Loss, and Long Outages

**Promise:**
- `POST /api/orders` persists the order and answers `{ id, status }` within a second regardless of what Tollgate is doing (even during a total Tollgate outage).
- Killing the service at any microsecond (`SIGKILL` / power cut) and restarting it with the same command loses zero orders, zero history, and causes zero duplicate charges.
- Every accepted order finishes once Tollgate returns, however long Tollgate was down.

**How we keep it:**
1. **Non-blocking durable intake:** `POST /api/orders` writes solely to local SQLite (`WAL` + `synchronous = FULL`, which calls `fsync` on every commit) and never awaits Tollgate before responding.
2. **Crash recovery on startup:** `recoverAfterRestart()` scans for any order left in `CHARGING` or any `charge_attempts` row still in `IN_FLIGHT`, transitions them atomically to `VERIFYING_UNCERTAIN` preserving their persisted `started_at` and `safe_after` timestamps, and logs a `system.restart_recovery` event on the order's timeline.
3. **Outage circuit breaker & fast recovery:** When Tollgate returns `503` (or connection refused / 5 consecutive timeouts), the health monitor enters `OUTAGE` mode, pausing new `POST /charges` so queued orders are not trapped in Tollgate's 40% silent-timeout outage behavior. A lightweight probe (`GET /charges?reference=_pinwheel_health_probe`) checks every `1.0 s`. The instant Tollgate responds again, all queued and waiting orders wake immediately and drain concurrently (adaptive concurrency `5..18`, throttling gracefully on `429`).

---

## 4. Truthful, Irreversible Status — Webhooks Are Never Trusted

**Promise:**
- Public `status` (`working` | `paid` | `failed`) is strictly monotonic: `paid` and `failed` are terminal and never revert or flip.
- `message` always reflects what is actually known right now and tells the customer what happens next.
- Untrusted webhooks at `/vendor/events` can never corrupt order state.

**How we keep it:**
1. **Monotonic state transitions:** Code paths only transition `status` from `'working'` to `'paid'` (only after receiving `201` or observing a `paid` charge on `GET /charges?reference=`) or from `'working'` to `'failed'` (only after a `402` followed by a post-window `200 []` on `GET /charges?reference=`).
2. **Webhooks as hints only:** `/vendor/events` always responds `200`, records the raw event in `order_events`, and never changes `status` directly. It only wakes an authoritative `GET /charges?reference=<id>` check (while still respecting `safe_after` before any retry). Even stray late `charge.paid` webhooks on settled orders trigger a defensive ledger check and are explicitly logged as ignored when false.

---

## 5. Complete Auditability & Operator Clarity

**Promise:**
- Every order retains an immutable, strictly sequenced chronological record (`order_events`) of every customer submission/replay, outgoing HTTP call, Tollgate response, timeout, webhook, decision, auto-fix, crash recovery, and operator action.
- Every KPI number on the Saturday Status page opens the exact orders behind it.
- Film mode (`/?film=1`) runs the real engine and real `vendor/vendor.ts` inside an isolated in-memory session so it starts from the exact same Saturday morning every time and leaves zero persisted traces behind.

---

## Explicit Boundaries & Assumptions

- **Vendor timing contract:** Safety windows (`8,800 ms` unknown settle, `2,600 ms` response visibility) rely on Tollgate's documented upper bounds (`LATEST_MS <= 6,000 ms`, `BEHIND_MS <= 2,000 ms`) and on `GET /charges?reference=` eventually answering `200` accurately. If a future vendor exceeded those bounds, `TIMING.UNKNOWN_SETTLE_MS` and `TIMING.RESPONSE_SETTLE_MS` in `src/server/engine.ts` would need to be increased accordingly.
- **Host wall clock:** Safety window checks compare persisted epoch timestamps (`Date.now()`) across restarts and assume the host clock does not jump dramatically backwards during a crash restart.
- **Local storage:** Order state is stored in `./data/state-*.db` keyed by the normalized `--vendor` URL (or local port when built-in Tollgate is used) so killing and restarting with the same command always resumes the exact same ledger.
