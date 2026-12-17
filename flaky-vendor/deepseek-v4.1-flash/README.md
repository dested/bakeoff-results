# Pinwheel — kites that survive Tollgate

Pinwheel is a small order service, customer order page, live shop-floor status page, and a self-running 60-second film for a kite shop whose payment processor (Tollgate) times out, lies, double-charges, and disappears.

Everything is served locally. There are no remote fonts, images, scripts, CDNs, or package installs at runtime.

## Build and run

Requires Bun (used for the server and `bun:sqlite`).

```sh
./build
./run --port 3000
```

Without `--vendor`, `./run` starts `vendor/vendor.ts` on a free local port using `vendor/day.json`. To use a Tollgate that is already running:

```sh
./run --port 3000 --vendor http://127.0.0.1:9000
```

The server keeps running until stopped. State lives in `data/pinwheel.sqlite` (SQLite, WAL mode, `synchronous=EXTRA`). Delete `data/*.sqlite*` to start the shop empty; restarting with the same command resumes whatever is on disk.

`./build` bundles `src/server.ts` (plus `src/engine.ts` and `src/film.ts`) into `dist/server.js`. `./run` uses `dist/server.js` when present and falls back to `src/server.ts`.

## What to open

| URL | What it is |
|---|---|
| `http://127.0.0.1:<n>/` | **Shop floor** — the status page for whoever is running the shop. |
| `http://127.0.0.1:<n>/shop` | **Storefront** — place an order. Any card ending in `0000` is refused; every other card has money on it. |
| `http://127.0.0.1:<n>/order/<id>` | **Customer order page** — live status sentence plus the complete history, in order. |
| `http://127.0.0.1:<n>/?film=1` | **The film** — a fresh, self-running shop for 60 seconds. |

### Try first

1. Open `/` in one window and `/shop` in another. Place an order with `4242 4242 4242 4242`; the order page appears at once and the shop floor shows it while it is being confirmed.
2. With the stock `vendor/day.json`, Tollgate goes down from 60s to 85s after startup. Leave the shop floor open: the banner and health card turn red while orders keep arriving and are saved, then everything finishes by itself when Tollgate returns. Click any number or row to open the orders behind it and their full records.
3. Kill the server with `kill -9` while an order is waiting, then restart with the same command. In-flight requests are not repeated blindly: the order waits out the safety window, checks Tollgate's books, and finishes. Its timeline shows the restart.
4. Open `http://127.0.0.1:<n>/?film=1` in a fresh 1920×1080 window. No input is needed. Each open starts a new Tollgate day and an in-memory shop, so every showing begins at the same morning and leaves no state behind.

### The film

The film is the real application, not slides or a video: the browser drives 29 real orders into `/api/film/orders` at scripted times while a spawned Tollgate runs the day in `src/film.ts` (seed 7717, down from 16s to 32s). It has a generated ambient soundtrack and chimes via WebAudio (started on load; resumed on the first click/keypress if the browser blocks autoplay). Around 42s the shop is healthy and caught up; at 43.1s the best correction record opens by itself and closes at 53.7s. The film is tuned for a fresh 1920×1080 Chromium window.

## HTTP API

All JSON, no authentication, CORS open.

| Request | Answer |
|---|---|
| `POST /api/orders` with `{ "key", "customer", "item", "card", "amountCents" }` | `{ id, status }` immediately, whatever Tollgate is doing. The same `key` returns the same order. |
| `GET /api/orders/:id` | `{ id, key, status, message }` |
| `GET /api/orders` | `[{ id, key, status, message }]` for every order |
| `GET /api/orders/:id/timeline` | The order summary plus every timeline entry, known charges, and refunds |
| `GET /api/shop` | Shop-floor snapshot: vendor health, counts, money in doubt, waiting orders, put right, needs a person, recently finished |
| `GET /api/shop/orders?view=<view>` | Orders behind a shop-floor number: `all`, `working`, `in-doubt`, `paid`, `failed`, `needs-person`, `duplicates`, `refunds-pending`, `refunded`, `false-declines`, `timeouts`, `settled`, `fixed` |
| `POST /vendor/events` | Tollgate event hook; events are logged as hints and never trusted for money decisions |

`status` is one of `working`, `paid`, `failed` and never changes once it is `paid` or `failed`. The order `id` is sent to Tollgate as the charge `reference`.

Film-only routes mirror these under `/api/film/*` after `POST /api/film/start` (which resets the film world).

## How it works

- **`src/engine.ts`** is the durable order state machine and scheduler. Orders move through `charge → inflight → verify/refused → paid/failed`, then `settling → settled` once duplicates are refunded and the books confirm it. A background timer launches charges, books checks, and refunds with bounded concurrency and backoff.
- **Safety rule:** after any ambiguous outcome, no charge is retried and no failure is declared until a `GET /charges?reference=<orderId>` that *starts* at least **8.5s** after the last charge attempt returns an empty list. That is Tollgate's 6s maximum late-charge window, plus its 2s maximum books lag, plus 0.5s margin.
- **`src/server.ts`** serves static files, the API, the vendor event hook, and the film lifecycle (fresh vendor child + in-memory world). It also writes a port-specific vendor PID file so a restart on the same port cleans up an orphaned vendor.
- **`public/`** is a dependency-free single-page app (vanilla JS/CSS/SVG). Polling drives the floor, drawer, order page, and film sound cues.
- **`src/film.ts`** defines the film's Tollgate day.

## What is unfinished / known limits

- No core requirement is knowingly incomplete, but these are real limits:
  - No authentication or accounts (the brief asks for none). Anyone who can reach the port can use the API.
  - One server process per data directory. SQLite is durable across `kill -9` and restarts, but two servers pointed at the same `data/pinwheel.sqlite` are not supported.
  - The live health probe sends an intentionally invalid `POST /charges {}` and treats a 400 as "answering", 503/silence as "down". This is side-effect-free on the supplied Tollgate and matches its documented behavior; a different implementation that charges on malformed bodies would not be safe. Order safety never depends on the health probe.
  - `429` and `503` are treated as "nothing was charged", as Tollgate documents. Only those two responses allow a retry without waiting for the books check.
  - Orders never expire into `failed`. If Tollgate never comes back, they stay `working` and are flagged under "Needs a person" after 60s. During a very long outage that list will grow even though the right action is to wait.
  - "Needs a person" intentionally flags every working order older than 60s (and healthy-but-stuck orders after 30s); it is a prompt to look, not an error count.
  - Film: one film world is shared per server, so opening `/?film=1` again resets it (the previous film vendor is stopped). Film timing and card outcomes are calibrated against the current vendor luck rules; a heavily loaded machine can shift timings by a little. WebAudio needs the browser to allow autoplay for hands-free sound (a recording harness should allow it; otherwise any click or key resumes sound).
  - The UI is designed and tested for desktop Chromium (1920×1080 recording window, and 1440×1000); phone layouts were not tuned.
  - Chaos/soak harnesses used during development ran from `/tmp` and are not included in this folder; there is no checked-in unit-test suite. The included `./build` and `./run` were exercised from a clean state, including repeated `SIGKILL` restarts, an 80-order adversarial day with two outages, and film recording runs.
