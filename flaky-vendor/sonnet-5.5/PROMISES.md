# What Pinwheel promises, whatever Tollgate does

Tollgate (the payment company) times out, takes the money and says nothing, charges twice, and says no when it means yes.
Everything below is about the order service, and each promise names the part of the code that keeps it.
Tollgate's own words are never believed on their own: they are *evidence to be checked against its books*
(`GET /charges?reference=`), which "has never been wrong, only late" (at most 2 s) and whose charges land at most 6 s after a request.

## The promises

### 1. Nobody pays twice, and nobody pays for nothing

* **We never ask for money that may already be there.** A charge request is only sent for an order when we *know* nothing was taken by any earlier one.
  After any answer that doesn't settle it (no answer, a 500, a 402 that might be wrong, a dropped connection) the order is **unsure**.
  An unsure order sends nothing. It waits until the books are complete for its last request, *then* looks in the books for its reference.
  Tollgate takes the money before it answers, so for a request that got **any answer** the books are complete 2.5 s after the answer (the list is at most 2 s late, plus 0.5 s margin).
  For a request that **never answered** (timeout, reset) a charge can still land up to 6 s after it was sent and show 2 s late, so we wait **9 s** from the send (6 + 2 + 1 s margin).
  This leans on one fact about Tollgate that we have seen in `vendor.ts` and in VENDOR.md ("sometimes it took the money first"): it takes the money *before* it answers, so an answer is never followed by a late charge.
  Only a look sent after that moment and showing nothing lets the order ask again. (`engine.ts` → `reconcile`, `order.completeAt`; constants in `tollgate.ts`.)
* Only answers that prove nothing was taken free an order straight away: `429` (busy: "says it before it looks"), `503` (down), or a connection refused (nothing was even sent).
* One documented shortcut: VENDOR.md says a card ending `0000` "is always refused", so Tollgate never takes money for it. For such a card, a silent or errored request cannot have taken anything and
  is simply asked again. The order still only *fails* on Tollgate's own `402` followed by a clean look at the books.
* **One request at a time per order.** `order.inflight` is set before anything leaves, and an order that has an unsure request never gets another.
* **The request is written down before it is sent.** The intent (with an upper bound for when it leaves: `sendBy`) is committed to disk and fsynced first, so a service that is killed
  mid-request wakes up knowing a request may be out there, and waits the same 9 s from the same `sendBy` (`completeAt` is saved too).
* **If Tollgate takes it double anyway**, a charge for the same order shows up twice in the books. We keep exactly one (the one Tollgate answered with, else the lowest id; the choice is stored
  before the first refund is sent) and ask for the others back. Refunds are idempotent at Tollgate ("refunding twice gives the money back once"), so we repeat them until the books say `refunded`.
  We never refund the charge we keep, and we never mark an extra as returned on Tollgate's say-so: only on the books.
* "Paid" is only ever said when the money is really there: after a `201`, or after the books show a charge for the order. A `402` is *not* taken as "no": the books are checked first,
  and if the money was taken, the order is paid (the person is told they paid, and nothing is asked again).

### 2. Nothing is lost

* **The order is on disk before the person is answered.** `POST /api/orders` returns only after the order has been committed (SQLite, WAL, `synchronous=FULL`, group commit: one fsync for a burst).
  Same `key`, same order, even when sent twice at the same instant (the second request waits for the first one's commit and gets the same id).
* **What people are shown only moves once the write behind it is on disk** (`order.pub`, published by the store after each commit). So after a kill and restart no order is ever seen to go
  backwards, and `paid` / `failed` never change into anything else.
* **Killed at any moment, started again with the same command**: all state is reloaded; every order that wasn't finished picks up exactly where its saved state says
  (unsure → wait out the 9 s from the saved `sendBy`, then look; unsettled paid → look and fix; queued → ask). The data file is named after the port and the Tollgate URL.
* **Tollgate gone for as long as it likes**: orders wait (no cap, no give-up). While Tollgate is judged gone (no good answer for 3.5 s after 3 failures) we send nothing at all except a
  heartbeat every 1.5 s, so an outage doesn't create a pile of unsure orders. The first good answer releases everything.
* An order only **fails when the card is really refused**: a `402` *and* books, looked at after the last request could still land, that show nothing taken.

### 3. The person always knows

* They order and at once have an order: `POST /api/orders` answers `{ id, status: "working", … }` in milliseconds, independent of Tollgate (it never waits for Tollgate).
* `GET /api/orders/:id` says `working`, `paid` or `failed`, with a `message` that says what is true:
  working-and-sending, working-and-**we don't know whether you were charged yet (and what happens next)**, working-and-Tollgate-is-down-so-nothing-was-charged, paid
  (with "charged twice by mistake, the extra $X is on its way back / has been sent back" when that happened), failed ("your card was refused, nothing was charged").
* `paid` and `failed` are final. They are published only after the decision is on disk, and the engine has no path that changes a decided order's status.
* Pressing the button again is safe: the page keeps the idempotency key of a purchase until it has an order, and the server answers a repeated key with the same order.

### 4. The shop always knows

`/status` shows, live: how Tollgate is doing right now (judged from our own calls, plus a heartbeat), which orders wait and for how long, how much money is in doubt
(orders where a request went unanswered), what was put right (double charges, lost answers, false "refused"), and what needs a person (books that disagree with what Tollgate said, a refund that won't land, an order stuck although Tollgate is well; a long Tollgate outage alone is not one, because the orders finish by themselves).
It is calm and green when all is well and says what is going on in a sentence when it isn't. Every number is a link to the orders behind it.

### 5. One order, all of it

`/status/orders/<id>` is the whole story in order: what was sent, what came back or didn't, every look at the books, every message Tollgate sent (marked as a hint), each decision, each refund, with times.
The same log is stored with the order in the database.

## What we do not promise

* Tollgate's own books are the ground truth. If a charge disappears from them, or a refund never lands, the order says so and asks for a person; it doesn't pretend.
* We keep the card number (the payment company needs it for every retry). It is shown only as its last four digits.
* Clock skew between this service and Tollgate larger than the 1 s margin could break the 9 s rule.
