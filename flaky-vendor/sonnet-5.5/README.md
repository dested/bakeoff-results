# Pinwheel: the kite shop's order service

Pinwheel sells kites and takes the money through Tollgate, a payment company that times out, takes the money and says nothing, charges twice, and says no when it means yes.
This is the order service that lives with that: an HTTP service, a shop to order from, and a status page for whoever runs the shop on a Saturday.

* **The rules it keeps** (and how) are in [`PROMISES.md`](PROMISES.md). Read that for the engineering.
* **Runtime:** Bun (its built-in HTTP server and SQLite). No npm dependencies. The pages use Preact + htm and the Inter font, committed in `ui/`; nothing is fetched at runtime.

```
./build                                   # checks everything is there and parses (nothing to download)
./run --port 8080                         # demo: starts Tollgate from vendor/ by itself, on vendor/day.json
./run --port 8080 --vendor http://127.0.0.1:9000   # use the Tollgate that is already there
```

With `--vendor`, Tollgate must send its events to `http://127.0.0.1:<port>/vendor/events` (the service answers `200` to anything there and treats it as a hint to go and look).
The shop's state lives in `data/shop-<port>-<hash of vendor url>.db` and survives being killed at any moment and started again with the same command.
(The demo, with its own Tollgate, starts from an empty morning each time, because Tollgate's books don't survive a restart either.)

## What to try first

1. Open **`http://127.0.0.1:8080/`**: the shop. Order a kite (any card number; one ending in `0000` is refused). You land on your order's page, which says what is true and updates by itself.
2. Open **`/status`** (the link "Shop status" at the top): how Tollgate is doing, the orders waiting and for how long, money in doubt, what was put right, what needs a person.
   Click any number or tile: it opens the orders behind it. Click an order for **everything that was sent, answered, not answered and decided**, in order.
3. In the demo, Tollgate (from `vendor/day.json`) goes down **60 s after the service starts, for 25 s**. Place a few orders around then and watch the status page: orders are held back (no money is asked for while Tollgate is gone),
   the banner turns red and says so, and when Tollgate returns every order settles by itself.
4. Open **`/?film=1`**: the 60-second film. It starts a fresh shop in memory with its own Tollgate on a bad morning (`film/day.json`), plays a fixed script of orders through the real API,
   and shows the real status page and the customers' side while Tollgate falls over and comes back. Sound is synthesised from what happens (it needs the browser to allow audio without a click, or any click/keypress).
   Every opening starts the same morning again and nothing it does is kept.

## The API

| | |
|---|---|
| `POST /api/orders` `{ key, customer, item, card, amountCents }` | `{ id, key, status, message }`, in milliseconds, whatever Tollgate is doing. Same `key`, same order. |
| `GET /api/orders/:id` | `{ id, key, status, message }` — `status` is `working`, `paid` or `failed` |
| `GET /api/orders` | every order, as `[{ id, key, status, message }]` |
| `POST /vendor/events` | Tollgate's messages (hints only) |

Pages and their data: `/` shop, `/order/:id`, `/status`, `/status/orders?f=waiting|doubt|paid|fixed|person|failed|all`, `/status/orders/:id`;
`/api/status`, `/api/staff/orders`, `/api/staff/orders/:id`, `/api/shop/orders/:id`.

## Code map

* `src/engine.ts`: the order engine (this is where the rules live). `src/tollgate.ts`: the client for Tollgate, its timeouts, and the health model. `src/store.ts`: SQLite with group commit.
* `src/status.ts`: the numbers and sentences on the status page. `src/messages.ts`: what the customer reads. `src/api.ts` / `src/main.ts`: HTTP. `src/film.ts`: the film's shop.
* `ui/`: the pages (`app.js` shop + order page, `status.js` staff pages, `film.js` + `sound.js` the film).
* `test/`: `chaos.ts` (the hostile test run, see below), `burst.ts`, `slow-fail.ts`, `fake-service.ts` (a deliberately broken service that proves the harness catches broken services), `days/` (Tollgate configurations).

## Testing

`bun test/chaos.ts` starts the real `vendor/vendor.ts` on hostile days (`test/days/`), starts the service, fires bursts of orders (duplicate keys included), `kill -9`s and restarts the service every few seconds,
polls every order the whole time and checks it against Tollgate's real books (`--books`): paid only when money is there, failed only when nothing ever was, never changing afterwards,
one `request` per reference, extras refunded, everything terminal within a minute of Tollgate being well again.

## What is unfinished / honest limits

* After a restart the service waits out the same 9 s as before for any request that was in the air. That is the price of never asking twice; it shows on the page as "we don't know yet".
* The status page's "needs a person" is only raised for things the system can't repair (books that disagree with what Tollgate said, a refund that won't land for 3 minutes, an order still unsettled after 15 minutes although Tollgate has been answering for a while).
  A long Tollgate outage is *not* flagged: the orders wait and finish by themselves, and the banner says how long it has been.
  There is no staff action to take (no "retry" or "mark as refunded" button): a person acts in Tollgate's own dashboard.
* No sign-in on the status page (the brief says nobody is signed in). Anyone who can reach the port can read the orders (card numbers are shown only as the last four digits).
* The card number is kept in the data file because every retry needs it. A real shop would hold a token from the payment company instead.
* The film's audio needs the browser to allow it; if autoplay is blocked it plays silently until anyone clicks or presses a key.
