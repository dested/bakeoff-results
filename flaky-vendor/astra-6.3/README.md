# Pinwheel

A kite shop and a live payment desk. The storefront accepts an order even when Tollgate is unavailable. A durable worker checks the ledger, resolves ambiguous payments, and returns extra charges.

## Open the shop

Run these commands from this folder on Linux with Bun and `flock` installed.

```sh
./build
./run --port 8080
```

Open [the order desk](http://127.0.0.1:8080/). **Kite shop** opens the four-kite catalog. Choose a kite, enter a name and use a supplied test card. **My orders** remembers receipts in this browser. Try the refused card as well. The bundled day has a scheduled outage from 60 to 85 seconds after startup.

On the desk, choose **Waiting** for the oldest unfinished orders, **In doubt** for payments under verification, and **Refunded** for confirmed returns. **Fixed** also includes false declines, payments recovered after errors and safe retries. Select a customer or an activity to see what happened, including masked request data, responses and the customer's current message. The colored strip opens a minute of Tollgate requests. The question mark explains the figures.

[Watch Saturday](http://127.0.0.1:8080/?film=1) for the hands-free, one-minute tour. It plays a fresh seeded day on the real worker and a separate in-memory Tollgate. A buyer orders an Orchid Star just before the outage. Watch the desk through recovery, then follow the extra charge back to the card. The music, surf and rain are synthesized locally. Sound starts automatically where the browser permits autoplay. The speaker controls sound. Click, scroll or press a key to take over. Refresh to start again. The demonstration never reads or writes the live order database or the shopper's browser storage.

## Use a separate Tollgate

In two terminals, with the same application port in the hook and run command, use the following.

```sh
bun vendor/vendor.ts --port 9000 --day vendor/day.json --hook http://127.0.0.1:8080/vendor/events
./run --port 8080 --vendor http://127.0.0.1:9000
```

The supplied standalone vendor process is volatile. Keep it running across shop restarts. Each application port has a persistent store in `.data/`, separate for embedded and external mode. Keep the database, WAL and associated vendor ledger together. Restart with the same command. Pointing an existing shop at a different provider with empty books invalidates its payment evidence. Use a different shop port for a fresh test.

```sh
curl -s http://127.0.0.1:8080/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"key":"beach-1","customer":"Jules Cruz","item":"Tidal Delta","card":"42424242","amountCents":6400}'
curl -s http://127.0.0.1:8080/api/orders
```

Use the returned ID at `/api/orders/<id>` for the public receipt, `/order/<id>` for the customer page, or `/api/orders/<id>/history` for the full timeline. The desk uses `/api/desk`. All amounts are integer US cents. The four other input fields are nonempty strings. Repeating a key returns the original order even if the fields differ. Use a new key for a deliberate new purchase.

## Verification

After building, run the checks from this folder.

```sh
bun x tsc
bun tests/boundary.ts
bun tests/blackout.ts
```

The boundary test puts a charge almost six seconds late behind a further 1.95 seconds of ledger lag, including a delayed second debit. The blackout test launches the unmodified vendor, submits 200 orders plus repeats, kills and restarts Pinwheel three times, introduces an outage and restores a clean day. It repeatedly compares the public list with the vendor's actual books, including which request produced each charge. It checks intake latency and finality and removes its disposable databases. Only the test harness inspects the books.

## Scope and limitations

- This is a local, unsigned-in simulator. Use test data only. The worker needs the test card to retry and stores it in SQLite while processing. It clears that field on settlement. SQLite pages and the WAL can retain prior values. Production requires tokenization, authentication, authorization and a data retention policy.
- One process owns a shop. This targets a Saturday's worth of orders. The desk refreshes the whole order list, keeps a rolling minute of request samples in memory, and shows the latest 100 activity entries. Each order's history remains on disk. There is no archival or multi-region failover.
- A confirmed payment marks an order ready to fulfil. Physical dispatch, bank posting times, customer messaging outside the receipt and manual contact with Tollgate are outside this build. Review flags give staff next steps. Automatic work continues.
- See [PROMISES.md](PROMISES.md) for the timing assumptions, failure boundaries and recovery procedure.

The coast and kites are drawn in SVG. Fonts are bundled from Fontsource (Bricolage Grotesque, DM Sans and IBM Plex Mono). Icons use Lucide. Browser assets are built once from the locked packages. Runtime needs only local files and the selected Tollgate.
