# What Pinwheel promises, whatever Tollgate does

Tollgate lies in every way but one: its list of charges for a reference
(`GET /charges?reference=`) is never wrong, only late. Everything here is built on that
list and on the two numbers the last person measured for a year:

- a charge lands **at most 6 s** after it was asked for, answered or not;
- a charge or refund is in the list **at most 2 s** after it happened.

(Words: an *ask* is one `POST /charges`; a *look* is one read of that list. The pages
say "try" and "Tollgate's records" for the same two things.)

So 8 s after an ask (the service waits 8.7 s, see below), one successful look at the list
says for certain what that ask did, and that it will never do anything more. That moment is
called the **quiet point** of an ask. Nothing else is taken as proof that an ask took
nothing: not a 402, not a 429, not a 500 or 503, not silence, not an event.

The code is in `server/engine.mjs` (about 600 lines). The rules below are the loop in
`drive()`; every one of them is decided from the order's own record, so the loop gives the
same answer after a restart as before it.

## 1. Nobody pays twice, and nobody pays for nothing

**Never asking for money that may already be there.** An order has at most one ask "open"
at a time. An ask stays open until a look that *began after its quiet point* came back
with the list. Only then, and only if the list is empty, is a second ask sent. This is the
only path to a second `POST /charges`; a 429 or a 503 does not shortcut it. The one case
that needs no look is an ask that never left: the connection to Tollgate was refused, so
it cannot have seen the request.

- The quiet point is the journal stamp of the ask + 0.2 s + 6 s + 2 s + 0.5 s. The stamp is
  written to disk *before* the request is sent, and the 0.2 s is the longest the request
  may leave after its stamp: if the disk took longer than that, the ask is not sent at
  all. On a disk that is slow all the time the allowance is stretched (up to 2 s, written
  into the record, and the quiet point moves out with it) so that orders are still asked
  for. If our own process was slow to get the bytes out, the quiet point moves with the
  moment they left. Within one life of the service the wait is also counted on a
  clock that cannot be set forward (the machine's monotonic clock), so a jump of the wall
  clock cannot shorten it.
- The request to Tollgate is made on a fresh connection with no keep-alive and no HTTP
  library that might quietly repeat a POST (`server/tollgate.mjs`).

**Paid means the money is there.** An order becomes `paid` in two ways only: Tollgate
answered 201 with a charge, or a charge for the order's reference showed up in the list.
The second way is what rescues the orders Tollgate takes money for while answering 500,
402 or nothing at all. Good news is read early (looks at 0.5 s, 1.2 s and 2.1 s after an
answer, every 2.2 s while there is none), because the list is never wrong.

**Taken twice: back before they notice.** One charge is chosen as the order's payment (the
one the 201 named, otherwise the lowest in the list) and that choice is written to disk
before any refund is asked for, so no restart can ever refund both. Every other charge is
refunded at once and the refund is repeated until Tollgate confirms it; refunding twice
gives the money back once, so repeating is safe. In the chaos runs the extra charge is
typically gone 1 to 5 s after it was made (the list has to show it first); longer only
while Tollgate itself is down or the looks themselves keep failing.

**Refused means nothing was taken.** A 402 is not believed until a look after the quiet
point shows an empty list. Until then the order stays `working` and the customer is told
exactly that. If the list shows a charge, the order is `paid` (Tollgate's "refused" was
wrong). This makes a real refusal take about 9 s to confirm; that is the price of never
saying "refused" to somebody whose money was taken.

## 2. Nothing is lost

- **On disk first.** Every order, every ask, every answer and every decision is one line
  in an append-only journal (`data/<port>-<vendor>/journal.jsonl`), written and `fsync`ed
  before anything is built on it: the order before `POST /api/orders` answers, the ask
  before the request leaves, the decision before any page shows it. Kill -9 and power
  cuts lose at most a line nobody was told about; a torn last line is cut off at start.
- **Picked up where it was.** At start the journal is replayed and every unfinished order
  goes on from its record. An ask that was in the air when the service died is treated as
  unknown: wait for its quiet point (counted from the stamp on disk), look, then decide.
- **Tollgate gone.** While Tollgate is down no money is asked for at all. "Down" means it
  says 503 or cannot be reached; a run of silence only counts once two looks in a row
  confirm it. The service then probes once a second with a look (looking never takes
  money) and goes on the moment it answers. Orders are still taken, kept and answered
  within milliseconds meanwhile. Retries never back off beyond a few seconds, and there
  is no limit on how long an order waits.
- **It only fails when the card is really refused**: a 402 (or a 400/422, Tollgate
  rejecting the order as written) confirmed by an empty list after the quiet point. No
  error, timeout or outage ever turns an order into `failed`. Answers that point at our
  own set-up (401, 403, 404) do not fail the order either: it is kept, asked again, and
  flagged for a person.

## 3. The person always knows

- `POST /api/orders` answers as soon as the order is on disk (single-digit milliseconds),
  never waiting for Tollgate. The same `key` is the same order, also for two presses in the
  same instant and for a press after a restart. Pressing again is always safe.
- `paid` and `failed` are only shown after they are on disk, and nothing in the code moves
  an order out of either.
- The `message` is written from the order's record at the moment it is read. It says which
  of three things is true: paid, refused with nothing taken, or nobody knows yet, and in
  that case what happens next and roughly when ("We will know for certain in about 6
  seconds", "as soon as Tollgate answers again"). It says "taken exactly once" only after
  the quiet point, and says so plainly when Tollgate took the money twice and it went back.

## 4. The shop always knows

`/status` is one page. Its first sentence says what is going on and whether anybody has
to do anything. Under it: every request to Tollgate in the last three minutes, the orders
waiting and for how long, the money in doubt, what was put right, and what needs a
person. Every number is a button that opens the orders behind it. If the page cannot
reach the order service it says that instead of showing stale numbers as if they were
live.

"Needs a person" is deliberately narrow: a refund that will not go through while Tollgate
is answering, an order still unsettled long after Tollgate came back, a charge with the
wrong amount, Tollgate answering 401, 403 or 404 to our asks, or money appearing on an
order already closed as refused (it is sent back, and flagged).

## 5. One order, all of it

Click any order (or open `/order/<id>`): everything that was sent, answered, not answered,
looked up and decided, in order, with times, plus what Tollgate's books hold for it, what
the customer's page says right now, and a paragraph to read out on the phone. It is the
order's journal, put into sentences.

## What these promises rest on

- The two numbers above (6 s and 2 s). If Tollgate ever breaks them, an order could be
  asked for twice or a refusal could be told wrongly. As a second line, any event that
  names a charge the service has never seen makes it look again; extra money found that
  way is refunded, and the order is flagged for a person if it had been closed as refused.
- The disk honouring `fsync`.
- The machine's clock not being set forward by seconds *across a restart*. Within one life
  of the service the wait is counted on the monotonic clock; after a restart, the wait for
  an ask that was already out can only be counted from its stamp on disk.
- One instance of the service per journal. Two instances on the same journal are not
  guarded against.

## Events

Events are never believed. An event is written into the order's record as a hint and
causes a look at the list, nothing more.

## A Tollgate with different books

If the service starts and the Tollgate at the given address has never heard of payments
that the journal says are in its books (asked twice, about two different orders when
there are two), then these are not the books the journal was written against, for
example a test run started again with a fresh Tollgate on the same port. The old journal
is put aside as `journal-<time>.other-tollgate.jsonl` (not deleted) and the service
starts clean; orders taken since that start are carried over. The port is not opened
until this check is done, which is normally one look; if Tollgate does not answer within
half a second the service opens with the records it has and finishes the check when it
can. This cannot trigger against the same Tollgate, because its list is never wrong about
old charges.
