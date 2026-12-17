# What Pinwheel promises, whatever Tollgate does

Tollgate (the card company) times out, takes money without saying, says "error" after taking it,
says "declined" after taking it, sometimes takes it twice, sends messages late, twice, wrong or never,
and sometimes goes away completely. This order service promises the following anyway. Each promise
says how it is kept, and what it relies on.

## What we rely on

Everything below relies on three things Tollgate does (from `vendor/VENDOR.md`, and visible in `vendor/vendor.ts`):

- **A charge never lands more than 6 s after the request was sent.**
- **`GET /charges?reference=` is never wrong, only late, and never more than 2 s late.**
- **429 (busy) and 503 (down) mean the request did nothing.** A refused connection means it never arrived.

From the first two follows the one rule the service is built on:

> A reading of Tollgate's books for an order, **sent at least 9 s after our last charge request for it**
> (6 s + 2 s + 1 s of margin), is final. If it shows no charge, there is none and none can still arrive.

The 9 s are counted from the moment the request really leaves. That moment is written down after the
attempt is safely on disk, just before sending. Nothing queues the request after that. The
process-wide limits on requests in flight (shared by the real desk and any film) stay well below the
HTTP client's connection limit, and `./run` raises that limit further. After a restart we can't know
exactly when an unanswered request left, so those orders wait 3 s longer before trusting the books.

Everything else Tollgate says (a 201, 402, 500, silence, every event) is a hint. Only a 201 is acted on
straight away, because a 201 means a charge exists.

## 1. Nobody pays twice

**We never ask for money that may already be there.** An order gets a new charge request only when one of these is true:

- it has never been sent one, or
- the last request was answered 429/503 or never connected (it did nothing), or
- a final reading of the books (see above) shows no charge.

A 500, a timeout, a broken connection and a 402 all count as "maybe". After any of them the order waits
and reads the books. If a charge shows up, the order is paid. If the final reading is empty, it is safe to ask again.

**Before every charge request, the attempt is written to disk** (number, time sent) and the write is
flushed. If the service dies with a request in flight, the attempt is still on record. On restart it is
treated as "maybe", and the books are read before anything else is done. So a crash can't make us forget we asked.
A 201 is written in a single transaction with the order becoming `paid`, so a crash can't keep one and
lose the other. On restart, only an answer that certainly took nothing (429, 503, no connection) allows
asking again. Any other recorded answer, including one we don't recognise, goes to the books first.

**If Tollgate takes it twice anyway**, we notice. The order's charge is kept (the one the 201 named,
or the first one in the books). Every other paid charge with the order's reference gets refunded. This
starts 2.5 s after the payment, so the extra money goes back within seconds. We read the books again
9 s after the last request and keep refunding until they show nothing extra. Refunding twice is
harmless, so a refund that errors or times out is simply asked again. Customers see "Paid. Tollgate
charged your card twice by mistake; we've sent the extra back". `paid` stays true throughout ("exactly once,
or with the rest on its way back").

A Tollgate message saying money moved on an order we had already closed makes us read its books again.
If there is something to give back, we give it back, and keep at it until the books show it returned.

**Checked by:** `test/chaos.ts`. It runs harsh days with doubles, false declines, silent charges, outages
and repeated `kill -9`, then compares every order with Tollgate's real books. On every run so far, each
order that had more than one charge got them all from the *same* request: Tollgate's own doubles. None
came from us asking twice.

## 2. Nobody pays for nothing, and nothing is lost

- An order is written to disk, and flushed, **before** the customer is told they have one. If the
  answer reached them, the order survives a power cut.
- Every order that isn't finished is picked up again on start. A heartbeat every 5 s also re-schedules
  any open order that has no timer, so nothing is forgotten even if a timer is.
- There is no give-up. An order keeps going until Tollgate's books say paid, or until a card is really
  refused. However long Tollgate is down, waiting orders wait. When it's back they go through,
  oldest first.
- **`failed` happens only one way:** Tollgate said 402, *and* a final reading of its books shows no
  charge. A 402 alone is never believed, because Tollgate sometimes says it after taking the money. Those
  orders end up `paid`, which is the truth.
- On start with `--vendor`, the service checks that the Tollgate at that address is the one its books
  belong to. It asks for a charge it kept and expects that charge to carry the same reference. If this
  Tollgate has never heard of the charge (a fresh Tollgate, e.g. a new test day on the same address),
  the old books are set aside, not deleted, and the service starts clean instead of mixing two sets of
  books. If Tollgate can't be reached within a second, the books are kept.
- Started without `--vendor`, the service runs the Tollgate from `vendor/` as its own process, in its
  own process group. That Tollgate and its books outlive a `kill -9` of the service, and the next start
  uses it again. A polite stop (SIGTERM or Ctrl-C) takes it down too.
- Durability: SQLite in WAL mode. Each change is committed straight away. Before anything leaves the
  service (an answer to a customer, a charge request), we wait for an `fsync` of the WAL that started
  after the change. That runs in the background, so a slow disk never stalls the server, and many
  changes share one flush.

## 3. The person always knows, and pressing again is safe

- `POST /api/orders` answers within a second whatever Tollgate is doing. It only writes the order and
  answers; Tollgate is never asked during the request. (In tests: median 15 ms, max ~100 ms, with
  Tollgate down and the service being killed.)
- **The same `key` is the same order.** Pressing Pay again, reloading, or retrying after our own server
  didn't answer all send the same key, so they all come back to the same order. The shop keeps the key
  for the checkout until the order is finished, and retries a POST that got no answer with the same key.
- `status` moves only from `working` to `paid` or `failed`, and never back. The database updates are
  guarded (`... WHERE status = 'working'`). A status is only shown once it is on disk, so a crash can't
  make a page that said "paid" say "working" again. Every answer reads the order, waits for the disk,
  and reads it again. It answers only with a status that is both on disk and current at that moment,
  so even two requests answered at once can't show a status going backwards.
- `message` is written for the customer and always says which of three things is true:
  - **paid** (with the refund, if Tollgate took it twice),
  - **declined, and nothing taken**, or
  - **we don't know yet**. Then it says what we're doing, roughly when we'll know, that they can't be
    charged twice, and not to order again.

  While Tollgate is down, the message says so.

## 4. The shop always knows

`/status` is one page. It shows:

- how Tollgate is right now, judged by when requests were *sent*, so a slow old answer can't hide an outage;
- which orders are waiting and for how long;
- how much money is in doubt (orders where Tollgate may have taken money without saying);
- what was put right automatically;
- what needs a person.

Every number opens the orders behind it. Each order opens its whole story: every request, answer,
non-answer, reading of the books, message and decision, in order, plus a paragraph to read to the
customer.

"Needs a person" is kept for things the service can't settle by itself:

- an extra charge that still won't refund after many tries;
- a charge someone outside refunded;
- money taken for an order that had been declined;
- an order still unsettled two minutes after Tollgate came back.

## What this does not cover

- If Tollgate ever broke its own bounds (a charge landing more than 6 s late, or books more than 2 s
  behind), an extra charge could happen. Our books reading would still find it and refund it, but we
  would have asked twice.
- A customer who presses Pay in a new browser session (a new checkout) makes a new order. That's
  intentional: it's a new key, and it may be a second kite.
- There is no sign-in: the order API and the desk are open, as the brief asks.
