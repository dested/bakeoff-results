# Pinwheel

An order service for kites, flown on a windy Saturday. Customers place orders on a shop
page; the service charges them through **Tollgate**, a payment vendor that is famously bad
at saying what it did. Pinwheel's whole job is to make sure that, no matter what Tollgate
does, **every customer is charged exactly once** — and told the truth.

See `PROMISES.md` for the guarantees and how each is kept.

## Run it

```
./build     # bundles the server to dist/server.js (falls back to source if bundling fails)
./run       # starts the server (bun), optionally: ./run --port 3000 --vendor http://host:port
```

`./run` needs `bun`. If `vendor/vendor.ts` is present it starts a bundled Tollgate on a free
port automatically; pass `--vendor <url>` to point at your own instead. State lives in
`data/orders.db` (SQLite, WAL, `synchronous=FULL`) so a crash or power cut never loses an
order or double-charges it.

Pages:

- `/` — the shop. Pick a kite, pay once, track the order.
- `/admin` — the live desk: vendor health, money in doubt, orders, incidents, and a
  per-order timeline of everything sent, answered and decided.
- `/?film=1` — a self-playing 60-second film of one bad day, with synthesised sound.

## The API (no auth)

- `POST /api/orders` `{key, customer, item, card, amountCents}` → `{id, status}` in under a
  second. The same `key` always returns the same order, so a retried or double-submitted
  request can never create a second charge.
- `GET /api/orders/:id` → `{id, key, status, message}` with `status` in
  `working | paid | failed`, never going backwards.
- `GET /api/orders` → the list.

The order `id` is what gets sent to Tollgate as the `reference`, so Tollgate's books can
always be read back per order.

## How a charge is decided

Tollgate can be silent, answer 500 after taking money, answer 402 after taking money, turn
one request into two charges, and lie through its events. Pinwheel therefore never trusts a
single answer:

- A charge request is sent and given an **authoritative deadline** of 8.5s (a charge is
  never later than 6s after the request).
- Until the deadline, an *empty* charge list means "not yet"; after it, an empty list is the
  truth. A *non-empty* list is always the truth.
- A clear 429/503 (busy/down) retries fast; anything ambiguous (timeout, 500, 504, network)
  goes to verification against Tollgate's books instead of guessing.
- If the books show more than one paid charge for an order, the extras are refunded
  (idempotently, with retries) until only one is held.
- If a 402 came back but the books show the charge went through, the order is corrected to
  paid (a false decline).
- Vendor events are treated only as a hint to go look, never as a source of truth.

## Layout

```
server/   index.ts (HTTP), service.ts (order state machine), db.ts (sqlite), vendor.ts (client + child process), film.ts (scripted day)
public/   index.html+app.js (shop), admin.html+admin.js (desk), film.html+film.js (film), sound.js (WebAudio), style.css, kite.svg
vendor/   vendor.ts (Tollgate), day.json (a bad day), VENDOR.md (its contract)
film/     day.json (the crafted day the film plays against)
```

## Testing

The vendor can be run standalone and pointed at with `--vendor`. `--books <file>` on the
vendor writes what Tollgate really did, which is what the consistency checks compare
against. A kill-and-restart test (create orders, `SIGKILL` the server, restart) confirms the
reconciler resumes and lands every order consistent with the books.