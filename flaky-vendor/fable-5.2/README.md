# Pinwheel: a kite shop that can live with Tollgate

Pinwheel sells kites and is paid through Tollgate, which times out, takes money without
saying so, charges twice and says no when it means yes. This is the order service that
stands in between: it takes the order at once, gets it paid exactly once however long
that takes, and tells the customer and the shop the truth the whole way.

```
./build                     # nothing to compile; checks that everything parses
./run --port 8080           # starts the Tollgate from vendor/ next to it
./run --port 8080 --vendor http://127.0.0.1:9000   # uses a Tollgate that is already there
```

It needs Node (the service; no packages) and Bun (only to run `vendor/vendor.ts`).

## What to try first

1. **`http://127.0.0.1:8080/?film=1`**: one minute, hands off, with sound. A windy
   Saturday in a throw-away world: a customer shops on the left, the shop desk is on the
   right, Tollgate falls over at about 19 s and comes back at about 36 s. It is the real
   pages against the real service and the real `vendor/` Tollgate; each opening starts
   from the same morning and nothing is kept.
2. **`/status`**, the shop desk. With no `--vendor` there is a strip at the bottom:
   press *Send a Saturday crowd*, then *Pull the plug*, wait, then *Fair*. Click any
   number to see the orders behind it; click an order to see all of it (what to say on
   the phone, what the customer's page says, every step in order). The box at the top
   finds an order by number, name or the last four digits of the card.
3. **`/`**, the shop. Order a kite. A card ending `0000` is refused; anything else pays.
   Press Pay as often as you like.
4. Kill it (`kill -9`) in the middle and start it again with the same command (with
   `--vendor`; see "unfinished" for why not without).
5. `bun test/chaos.ts --preset awful`: 150 orders through an awful day with three
   kill -9s, checked against Tollgate's own books. Other presets: `day`, `outage`, `liar`,
   `clean`; `bun test/chaos.ts --preset day --seconds 90 --kills 4` and so on.

## What it answers

| Request | Answer |
|---|---|
| `POST /api/orders` `{ key, customer, item, card, amountCents }` | `{ id, status }` in milliseconds, whatever Tollgate is doing. Same `key`, same order |
| `GET /api/orders/:id` | `{ id, key, status, message }` |
| `GET /api/orders` | all of them |
| `POST /vendor/events` | Tollgate's events: taken as hints, never believed |
| `GET /status`, `GET /order/:id` | the shop desk; one order in full |
| `GET /api/desk`, `/api/desk/orders?set=…`, `/api/desk/orders/:id` | what the desk page reads |

`status` is `working`, `paid` or `failed`; the last two never change. The order's `id`
(like `PW-7K3Q9D2M`) is the `reference` at Tollgate.

## How it works, in one paragraph

Every order is a line-by-line record in an fsync'ed journal, and one small loop per order
decides what to do next from that record alone. Good news is believed at once: a 201
that names a charge, or a charge in Tollgate's own list, means paid, whatever else
Tollgate said. Bad news is believed from one source only: that list, read after the ask
can no longer have any effect (6 s to land + 2 s for the list). An empty list then means
the ask took nothing, and only then is it asked again, or the order closed as refused if
that is what Tollgate answered. More than one charge means the extras are refunded at
once. While Tollgate is down nothing is asked; orders are taken and kept. `PROMISES.md`
has the details and what they rest on.

## Where things are

```
server/main.mjs          HTTP, the hosted Tollgate, the film's throw-away worlds
server/engine.mjs        the order loop, the breaker, restart recovery
server/journal.mjs       append-only journal with group commit and fsync
server/tollgate.mjs      one request to Tollgate: one connection, never repeated
server/desk.mjs          the customer's sentence, the desk's numbers, one order told in full
server/traffic.mjs       the practice crowd (same customers every time)
server/tollgate-host.ts  runs vendor/vendor.ts unchanged, and lets its "day" be swapped
web/shop.*               the shop          web/status.*  the shop desk
web/film.html            the film: shop and desk side by side   web/sound.js  the desk's sounds
test/chaos.ts            chaos harness: storms, kill -9, audit against Tollgate's books
test/naive.ts            a deliberately naive service, to show the harness catches things
test/torn.mjs            power cuts: a journal cut at random bytes must reopen whole
data/                    journals (created at run time, not committed)
```

## What was tested

- `test/chaos.ts` against `./run`, every run with kill -9 and restarts in the middle of the
  storm, every run with **no violations**:
  - `awful`, three seeds (150 to 220 orders, 3 kills each), and once with 600 orders and 6 kills;
  - `day` stretched to 90 s so its outage bites (220 and 250 orders, 4 and 5 kills);
  - `liar` (120 orders, 2 kills) and `outage` (150 orders, 3 kills);
  - a hand-made worst day: 90 % of events wrong, half of all looks failing, 80 % of refunds
    failing, three outages, 8 kills in 50 s;
  - a day on which only the looks fail (80 % of them), to see that this is not mistaken
    for an outage more than briefly;
  - a pretend slow disk (`PINWHEEL_TEST_SLOW_DISK_MS=300`, every sync taking 0.3 s longer):
    orders still go through, POSTs answer in about 0.4 s;
  - and the whole round again after the last engine changes (`awful` 300 orders and 5
    kills, `day` 250 and 5, `outage`, the worst day).

  Checked each time: every order ends `paid` or `failed`; paid orders have exactly one
  un-refunded charge; refused cards have none; no reference ever has charges from two
  different requests; terminal statuses never change; the same key gives the same id, also
  across restarts; no POST slower than 1 s (slowest seen: 235 ms). Everything was
  terminal 11 to 18 s after Tollgate got well.
- The harness itself was first pointed at `test/naive.ts` and reported double asks, double
  payments and lost orders there, so a pass means something.
- `node test/torn.mjs data/<port>-<tag>/journal.jsonl` cuts a real journal at 200 random
  bytes, as a power cut would, and reopens it each time: only whole lines survive, and the
  engine rebuilds its state from them.
- A second pair of eyes (another instance of the model that wrote it) was set to break
  the engine. It found no way to pay twice, lose an order or flip a settled one, and it
  found real defects that are now fixed: an answer that could be recorded as "lost", a
  breaker that called Tollgate down on a burst of silence, hints dropped without a look.
- The pages were looked at in headless Chromium: the desk at 1920x1080 and 1320x1080, in
  the middle of a chaos run, with the service killed, and with Tollgate down; the shop from
  320 to 1920 wide; the film frame by frame.
- A reader with no knowledge of the system (another instance of the model, shown only
  five screenshots of the desk from the middle of an awful day and asked to play a shop
  owner) said what they thought was going on. They got the situation right each time and
  found the wording wanting: "asked twice" next to "charged twice", sub-totals that did
  not add up, durations that disagreed by a second. Those were rewritten.
- The film's sound was recorded from the page and checked as a spectrogram and for level
  (it cannot be listened to here): bells per payment, silence of bells and a low hum
  during the outage, a rising figure at recovery.

## Unfinished, and things to know

- **Without `--vendor`, a restart starts a new world.** The Tollgate from `vendor/` keeps
  its books in memory and runs as a child of the service, so killing the service ends that
  Tollgate too. The service therefore starts with an empty journal in that mode. Surviving
  a kill is for the `--vendor` mode, where Tollgate outlives the service.
- **A real refusal takes about 9 s to be confirmed**, because a 402 is not believed until
  Tollgate's books agree. The customer is told that this is what is happening.
- **The sound was never heard by a person.** It is synthesised in the browser (a bell per
  paid order, a tick per order kept while Tollgate is down, a low hum during the outage, a
  rising figure when it is back, a little wind) and was tuned by looking at its spectrum,
  not by ear. It needs the browser to allow audio without a click; on the desk it is a
  *Sound* button, off by default.
- **"Today" is everything in the journal.** There is no day roll-over, no archive, no
  paging: the desk's drawers show the first 400 orders of a set. Fine for a Saturday, not
  for a year.
- **No sign-in anywhere**, as the brief asks for the API; the desk and its practice
  controls are equally open. Card numbers are kept in the journal in full, because a retry
  needs them; a real shop would hold a token instead.
- **One instance per journal.** Running two copies on the same port and vendor is not
  guarded against.
- **After a restart the wall clock is trusted** for asks that were already out (see
  `PROMISES.md`, "What these promises rest on"). Within one run a monotonic clock is used.
- **A Tollgate that only goes silent** (no 503, no refused connection) is recognised as
  down after roughly five seconds, not at once; asks sent in between wait out their 8.7 s.
- The shop page was built by a helper and reviewed in screenshots; its orders list keeps
  to the browser (`localStorage`) and there is no account or order lookup by e-mail.
- The desk works on a phone but was designed for a wide screen.
