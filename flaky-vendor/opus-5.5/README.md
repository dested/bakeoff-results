# Pinwheel: kites, and an order service that lives with Tollgate

Pinwheel sells kites, and every payment goes through Tollgate. Tollgate times out, takes money without
saying, charges twice, says no when it means yes, and sometimes goes away. This is the order service
built to live with that:

- **The shop** (`/`) — pick a kite, pay, and land on your order's own page (`/order/<id>`). That page
  says what is true: paid, declined with nothing taken, or "we don't know yet — here's what happens
  next". It updates by itself, and pressing Pay again brings you back to the same order.
- **The shop desk** (`/status`) — one page for whoever is running Pinwheel on a Saturday. It shows how
  Tollgate is right now, which orders are waiting and for how long, how much money is in doubt, what
  was put right automatically, and what needs a person. Every number opens the orders behind it, and
  so does every column of the Tollgate chart. You can find an order by name, order number or card
  ending. Every order opens its whole story, with a paragraph you can read to the customer on the phone.
  It can play quiet sounds, and it survives our own restarts: the page says when the service last
  restarted, and its history carries on.
- **The film** (`/?film=1`) — a windy Saturday morning in 60 seconds, from the same start every time.
  Orders pour in and Tollgate falls over for about 16 seconds. On the real desk, you watch the money
  in doubt climb and then drain. Meanwhile, on the real shop, a customer orders at the worst moment and
  presses Pay again. She ends up charged once; when Tollgate double-charges her, the extra is
  refunded. Then the owner finds her order by name and reads its story. Nothing it does is kept: it
  runs in its own in-memory world, with its own Tollgate.

How the service keeps its promises is in [PROMISES.md](PROMISES.md).

## Running it

```sh
./build                                   # bun install + bundle the pages into dist/
./run --port 8080                         # also runs the Tollgate in vendor/ on port 8081
./run --port 8080 --vendor http://127.0.0.1:9000   # use a Tollgate that is already running
```

Tollgate's events go to `http://127.0.0.1:<port>/vendor/events`. Data lives in `data/` (or wherever
`PINWHEEL_DATA` points), one SQLite file per port and Tollgate URL. Killing the service at any moment
and starting it again with the same command picks up exactly where it was.

Without `--vendor`, the bundled Tollgate runs as its own process, so it outlives a `kill -9` of the
service, and the next start reuses it. Ctrl-C or SIGTERM stops both.

### The API (no sign-in)

| Request | Answer |
|---|---|
| `POST /api/orders` `{ key, customer, item, card, amountCents }` | `{ id, status, message }` in milliseconds. 201 for a new order, 200 for a `key` seen before (the same order). |
| `GET /api/orders/:id` | `{ id, key, status, message }` |
| `GET /api/orders` | every order, `[{ id, key, status, message }]` |

`status` is `working`, `paid` or `failed`, and never changes once it is `paid` or `failed`. The order
`id` (like `PW-7K3F9QX`) is sent to Tollgate as the `reference`.

The pages use a few more endpoints:

- `/api/shop/orders/:id` — the order page
- `/api/desk`, `/api/desk/orders?f=<filter>`, `/api/desk/orders/:id` — the desk
- `POST /api/film` — starts a film world, served under `/film/<id>/…`

## What to try first

1. Open `/?film=1` and watch it, with sound if you can (wind, a soft note per paid order, a low tone
   when Tollgate goes down).
2. Open `/`, buy a kite with any card number (one ending in `0000` is always refused). Then open
   `/status` in another tab. With no `--vendor`, the bundled Tollgate runs `vendor/day.json`. That day
   goes down from 60 to 85 seconds after start, so order a few kites during that window and watch the
   desk and the order page.
3. On the desk, click any number. Then click an order to read its story.
4. Try to break it:

   ```sh
   bun test/chaos.ts --harsh --orders 300 --minutes 2 --kills 5
   ```

   This starts Tollgate with a much worse day, sends orders (some pressed twice) and `kill -9`s the
   service at random moments, Tollgate outages included. It polls every order all the time, then
   checks every order against Tollgate's real books. It reports any violation and exits non-zero if
   there is one.

## How it's built

- `server/engine.ts` — the order state machine. Write-ahead attempts; a charge is only re-asked after
  a final reading of Tollgate's books. Doubles are found and refunded. Events are only hints. Outages
  are detected by when requests were *sent*. While Tollgate is down, one probe a second instead of
  hundreds of requests.
- `server/store.ts` — SQLite (WAL). `durable()` waits for a background `fsync` of the WAL, so
  nothing is acknowledged before it is on disk, and the event loop never blocks on the disk.
- `server/words.ts` — every sentence a customer reads, in one place.
- `server/desk.ts` — the numbers behind the desk, and each order's story.
- `web/` — Preact pages bundled by Bun: shop, order page, desk, film, and WebAudio sound. Fonts
  (Inter, Fraunces) are bundled, and nothing is fetched from the internet at run time.
- `web/film.tsx` — the film is the real desk and the real shop. A short script plays the customer and
  the owner on them (moves a pointer, types, clicks), on a schedule tied to the film world's clock.
- `test/chaos.ts` — the chaos harness described above.

## Results so far

All runs below use `test/chaos.ts`, with every order checked against Tollgate's real books at the end.

| Day | Orders | Kills | Result |
|---|---|---|---|
| `vendor/day.json` (one 25 s outage) | 400 | 6 | Pass, 0 violations. 361 paid, 39 refused; 9 Tollgate doubles refunded. Median 1.8 s to a final status. POST max 52 ms. |
| `--harsh` (high failure rates, two outages) | 300 | 5 | Pass, 0 violations. 269 paid, 31 refused; 46 doubles refunded. POST max 104 ms. |
| Lunch break (a 2-minute outage, then another 15 s one) | 1,500 | 6 | Pass, 0 violations. 1,353 paid, 147 refused; 109 doubles refunded. About 540 orders that piled up during the outage settled within about 25 s of Tollgate coming back. POST max 328 ms. |
| `--harsh` | 600 | 15 | Pass, 0 violations. 534 paid, 66 refused; 77 doubles refunded. POST max 24 ms. |
| `--harsh`, after the review fixes | 500 | 10 | Pass, 0 violations. 465 paid, 35 refused; 73 doubles refunded. POST max 66 ms. |
| `vendor/day.json`, after the review fixes | 400 | 8 | Pass, 0 violations. 359 paid, 41 refused; 17 doubles refunded. Median 2.0 s to a final status. |

In every run, every order with more than one charge got them all from a single request: Tollgate's own
doubles. Pinwheel never asked again while money might already be there.

An independent review of the engine found one real hole. A `kill -9` landing exactly between
Tollgate's 201 and the order being marked paid could make the restart ask again. The review also
found smaller issues: the HTTP client's per-process connection limit, statuses racing between
concurrent GETs, and the bundled Tollgate dying with the service. All of these are fixed, and the
crash case was reproduced and is now covered.

A second reviewer played a shop owner seeing the desk for the first time, during a harsh chaos run,
and said what they thought was going on. The page got the story across. The places where it misled
are fixed:
- when our own service is unreachable, the page now says so and dims, instead of staying green;
- "put right" now counts only settled orders, with routine retries apart;
- Tollgate's replies are no longer labelled as if they were orders;
- the health word no longer flickers;
- the chart labels now agree with the tiles;
- a search with no matches says so.

"Refused" means the card really was refused (ending `0000`, as the test cards are), with nothing taken.

## Unfinished, honestly

- **Slow on purpose.** After an unclear answer (a 500, silence, even a 402) an order waits until 9 s
  after its request before trusting Tollgate's books. That is the bound Tollgate documents. Its code
  suggests a 500 or 402 only ever comes after the money moved, which would allow about 3 s, but we
  didn't build on an undocumented detail. On a really bad day, a card that keeps getting unclear
  answers can take a minute or two to be declined.
- **History is an hour deep.** The desk's history goes back one hour (the Tollgate chart switches
  between 10 minutes and an hour). Orders and their stories are kept for good.
- **Sound needs permission.** It depends on the browser letting the page play audio without a click.
  The film starts it on load. If the browser refuses, the first click anywhere turns it on.
- **Built for one shop.** The desk handles one shop's Saturday: thousands of orders, not millions.
  Every poll reads every order. At 10,000 orders the order list takes about 70 ms.
- **The film shares the process.** It runs inside the same process as the real service: in-memory
  books, its own Tollgate, and the same request limits. A film playing during a real rush leaves the
  real orders slightly less room. It can never make them unsafe.
- **No sign-in.** The brief asks for none.
