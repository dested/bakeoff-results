# Harbor & Pine Claims

A self-contained claims operations portal for Harbor & Pine’s intake team, adjusters, supervisors, and auditors. It replaces the legacy claims program and spreadsheets with a morning work queue, complete claim files, server-enforced financial controls, live registers, immutable history, and reconciled management reports.

## Run it

Requirements: **Node.js 24 or newer**. There are no package installs, build-time dependencies, external services, CDNs, remote fonts, or remote images.

```sh
./build
./run --port 3000
```

Open <http://127.0.0.1:3000/>. `build` validates the source exports and atomically creates `data/portal.sqlite`; `run` serves the application on loopback until stopped. Use another port with `./run --port <n>`.

The importer prefers a complete `seed/` directory. It also accepts the supplied flat layout with `people.json`, `codes.json`, and the five CSV exports in the project root. **Running `./build` resets the portal to the source morning and discards portal changes.**

## Sign in and try the morning

There are no passwords: choose a person. All active source users are available; these four show the main workflows.

| Person | Login | Role | What to try first |
|---|---|---|---|
| Priya Raman | `praman` | Adjuster, North Shore | Start with the three priorities. Open **26-0585**, mark it decided, enter the suggested **$5,670.72** payment to Depot Street Body & Paint, reduce the reserve, and close it. |
| Marian Oakes | `moakes` | Supervisor, North Shore | Review team workload and aging. Approve held payment **P31347**, then open **26-0269**, clear its reserve, and close it. |
| Kayla Simms | `ksimms` | Intake | Search for a customer in **New intake**, or open unassigned **26-0622** and hand it to **Dell Hutchins**. Payment amounts and payment history are absent throughout intake. |
| Helen Strand | `hstrand` | Auditor | Inspect the all-office report and **Data quality**. Find quarantined payment **P30440**; all mutating controls are unavailable. |

Useful checks:

- Search by part of a customer name, a claim ID, or the last four digits of a policy. Combine filters, save a personal view, select rows for bulk work, and export the current filtered register to CSV.
- Open two sessions on the same claim. A stale `version` receives a reload dialog instead of overwriting the other person’s work.
- Enter a payment above the signed-in user’s authority. It remains held until an authorized supervisor from the same team supplies a second signature; nobody can approve their own payment.
- On a claim, compare customer, policy, coverage, financial position, notes, and history without leaving the page. Report cards and chart values link back to their underlying rows.

### Keyboard

`/` focuses search, `g m` opens Morning, `g c` opens Claims, and `g r` opens Reports where permitted. In the register use `j`/`k` to move, `x` to select, `Shift+x` for a range, and `Enter` to open the focused claim. `?` shows the shortcut reference.

## Automatic film

Open <http://127.0.0.1:3000/?film=1> in desktop Chrome. The unattended film uses the real routes, forms, and API to complete three different claim workflows, including a blocked close and supervisor approval. It starts from the same source morning each time and includes a locally generated ambient soundtrack.

Film mode clones the SQLite database into `/tmp/opencode` with `VACUUM INTO`, works only in that clone, and removes it when the session expires or the server stops. It never writes film activity to the main portal database. For manual playback in a browser with strict autoplay settings, allow sound for the local site or use Chrome’s `--autoplay-policy=no-user-gesture-required` film setting.

## Tests

Stop the preview server first, then run:

```sh
node --test test/api.test.js
```

The suite rebuilds the database before and after itself, starts an isolated HTTP server on port `4197`, and checks exact report baselines, role scopes, intake redaction, optimistic versions, history order, assignments, notes, payment idempotency, authority thresholds, second signatures, policy coverage/period/limits, recoveries, closed claims, intake creation, saved views, exports, and film isolation. The browser film was also exercised at 1920×1080 with sound and no unexpected JavaScript errors.

## Implementation

- `src/db.js`: strict CSV/JSON import, integer-cent normalization, schema, indexes, exception generation, immutable-history triggers, and integrity checks.
- `src/server.js`: dependency-free HTTP server, cookie sessions, scoped API, transactions, concurrency controls, financial rules, reports, CSV export, and isolated film sessions.
- `public/`: responsive vanilla HTML/CSS/JavaScript interface and automatic film.
- `DATA.md`: source anomalies, migration decisions, report definitions, and reconciliation totals.

## Deliberate demonstration limits

No required claims workflow is left stubbed. Authentication is the requested person picker, not a production identity provider; sessions are in memory and end when the server restarts. The business date is fixed to the source snapshot, **2026-12-01**, and new event times are deterministic sequence values after the latest source activity. Payments are authorized ledger records, not submissions to a bank or payment network. Legacy anomalies without enough evidence for a safe correction remain visible rather than being silently repaired.
