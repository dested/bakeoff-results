# Promises

What Pinwheel guarantees, and the mechanism that keeps each one.

## 1. A customer is charged exactly once.

No matter whether Tollgate is silent, errors, declines wrongly, or doubles a charge, an
order ends holding **zero or one** paid charge — never two.

- Every order is sent to Tollgate with its own `id` as the `reference`, so the books can be
  read back per order.
- After a charge is confirmed, the order enters **reconcile**: it keeps polling the books,
  refunds any extra paid charge it did not keep, and only stops when every extra is refunded.
- Refunds are idempotent and retried; a refund that times out is re-checked against the books
  rather than assumed failed.

## 2. Pressing twice is safe.

`POST /api/orders` with the same `key` returns the same order, always. The shop generates one
key per intent and reuses it on retry, so a double-click or a dropped response can never
produce a second order or a second charge.

## 3. Status never regresses.

An order moves `working → paid` or `working → failed` and stays there. `paid` is never
downgraded to `failed` or `working`; a `failed` order that later shows a charge is flagged and
refunded, but the customer is told the truth rather than silently re-charged.

## 4. A wrong "no" is corrected; a wrong "yes" is refunded.

- A 402 (decline) is *not* trusted: the books are checked, and if the charge went through the
  order is corrected to **paid** (false decline).
- If the books ever show a charge for an order that was marked failed, it is refunded
  (`charge_after_failure`) so no money is kept for a declined order.

## 5. Nothing is lost on a crash.

Orders and every decision are committed to SQLite (`WAL`, `synchronous=FULL`) **before** the
server answers or fires the charge. On restart the reconciler resumes from the database and
lands every unfinished order consistent with Tollgate's books. A kill-and-restart test
confirms this.

## 6. The truth is shown, not guessed.

- The status page reports what is actually known: money in doubt, refunds in flight, orders
  that need a person, and a per-order timeline of everything sent, answered and decided.
- Tollgate events are used only as a hint to go look; the books are the source of truth.
- When something genuinely needs a human (a stuck refund, a kept charge that got refunded, an
  order paid but holding nothing), it is surfaced as an incident instead of hidden.

## 7. The customer is told the truth.

Every order carries a plain message: paid ("charged exactly once"), declined ("nothing was
charged"), or a refund happened. The shop shows it and keeps polling until it settles.