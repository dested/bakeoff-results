# Pinwheel Kites — Order Service & Saturday Status Desk

Pinwheel is a coastal kite shop order service built to survive **Tollgate**, an unreliable payment processor that times out, loses answers, returns false 500s and false 402 declines, double-charges on a single request, sends misleading webhooks, and goes completely offline during Saturday rushes.

Everything persists durably in local SQLite (`WAL` + `synchronous = FULL`), survives `SIGKILL` or power loss at any moment, and serves both a customer kite shop and a live Saturday Operations status desk with zero external runtime dependencies (all fonts, artwork, and audio are bundled or synthesized locally).

---

## Quick Start

```bash
./build
./run --port 3000
```

- **Without `--vendor`:** `./run` automatically starts the local Tollgate from `vendor/vendor.ts` using `vendor/day.json` and connects `/vendor/events` to your port.
- **With `--vendor <url>`:** `./run --port 3000 --vendor http://127.0.0.1:9000` connects to an already-running Tollgate and keys its SQLite database (`./data/state-vendor-*.db`) to that vendor URL so killing and restarting with the same command restores the exact same state.

Open in Chrome:
- **Saturday Status Desk (Operations):** `http://127.0.0.1:3000/`
- **Kite Shop (Customer Storefront):** `http://127.0.0.1:3000/shop`
- **60-Second Self-Playing Film (Isolated Saturday Morning):** `http://127.0.0.1:3000/?film=1`

---

## What to Try First

1. **Watch the isolated Saturday morning (`/?film=1`):**
   Open `http://127.0.0.1:3000/?film=1` in Chrome with sound on. It spins up a real, isolated in-memory Tollgate and real order engine: Maya orders a Spinnaker Delta (and presses Buy twice safely), the Saturday rush rolls in with real duplicate charges auto-refunded and false 402 declines caught, Tollgate falls over for 13 seconds while orders queue safely and money in doubt rises, and then Tollgate recovers as the entire backlog drains back to calm. Nothing from `?film=1` is saved to disk.
2. **Place orders in the Kite Shop (`/shop`):**
   - Pick a kite and click **Buy** — notice you get an order ID immediately regardless of Tollgate latency or outages.
   - Click **Press Order Again (Safe)** to verify idempotency: the same order is kept with zero extra charges, and the duplicate submit is recorded in the order timeline.
   - Try the **Declined card (`•••• 0000`)** preset — notice it briefly checks Tollgate's ledger for 2.6s before confirming `$0.00` taken and closing as declined.
3. **Explore the Saturday Status Desk (`/`):**
   - Click **any KPI card or sub-chip** (*Waiting now*, *Money in doubt*, *Put right automatically*, *Needs a person*, *Settled today*) to open the exact orders behind that number.
   - Click any order to inspect **"One order, all of it"** on the right: the plain-English phone script, exact Tollgate charge ledger (`ch_*`), and strictly ordered chronological event timeline (every outgoing request, answer, timeout, untrusted webhook, decision, and automatic fix).
   - Use **Check Tollgate** to trigger an immediate live ledger check, or **Flag for follow-up** to add a support note that surfaces in *Needs a person*.
4. **Test the HTTP API directly:**
   - `POST /api/orders` `{ "key", "customer", "item", "card", "amountCents" }` → `{ id, status }` (responds immediately; same `key` returns the same order)
   - `GET /api/orders/:id` → `{ id, key, status, message }`
   - `GET /api/orders` → `[{ id, key, status, message }]`
   - `POST /vendor/events` → receives Tollgate webhooks (treated strictly as untrusted hints)
5. **Run the chaos & `SIGKILL` torture suite:**
   ```bash
   bun test/torture.ts
   ```
   Submits 60 orders (plus concurrent duplicate keys and refused cards) against a nightmare Tollgate day with an outage while `SIGKILL`-ing and restarting the server twice mid-flight, continuously auditing every order against Tollgate's real `books()`.

---

## Architecture Overview

- `src/server/db.ts` — SQLite schema (`orders`, `charge_attempts`, `vendor_charges`, `order_events`, `vendor_health_samples`) with `WAL` + `synchronous = FULL`, atomic idempotent order intake, and startup crash recovery.
- `src/server/engine.ts` — Crash-safe order state machine enforcing write-ahead `IN_FLIGHT` attempt fences, Tollgate settlement/visibility windows (`8.8s` for unanswered/crashed attempts, `2.6s` for `402`/`500`/post-payment duplicate audits), prioritized duplicate refunding, and untrusted webhook verification.
- `src/server/health.ts` — Tollgate health monitor, 60-second pulse telemetry, adaptive `429` concurrency throttling, and `503`/outage circuit breaker with 1.0s recovery probing.
- `src/server/film.ts` — Ephemeral isolated film session runner using the real `vendor/vendor.ts` and real `OrderEngine` over `:memory:` SQLite.
- `src/web/` — React 19 UI with bundled offline `@fontsource` fonts (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`), handcrafted geometric kite SVG art, real-time SSE updates, and procedural Web Audio coastal soundscape.

See [PROMISES.md](PROMISES.md) for the full list of guarantees and how each is enforced.

---

## What Is Unfinished / Known Limitations

- **Single-process SQLite:** Persistence uses local SQLite with WAL, which is rock-solid for a single-host service and survives crashes/restarts, but is not horizontally sharded across multiple active server instances.
- **No operator authentication or multi-user RBAC:** Intentionally omitted per specification so `/api/orders` and the status page open directly with nobody signed in; a real deployment would put operator actions (`Flag`, `Check Tollgate`) behind shop staff login and mask/tokenize card storage via a PCI vault rather than retaining raw test card numbers in local SQLite for retries.
- **No manual partial refund or order cancellation flow:** Automatic refunds cover Tollgate duplicate charges only; customer-initiated post-purchase refunds or inventory tracking are out of scope.
- **Clock assumptions:** Safety-window enforcement relies on the local machine's wall clock (`Date.now()`) not jumping substantially backwards across process restarts.
