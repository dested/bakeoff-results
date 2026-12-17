# Harbor & Pine — Claims Portal

Offline claims portal for the back office. SQLite (in-memory, seeded from `*.csv`/`people.json`), Node+Express, vanilla JS frontend, no external CDNs.

## Run

```
./build
./run --port 3000  # http://127.0.0.1:3000/
```

## Sign in (no password — pick a person)

- **Intake:** `ksimms` (Kayla Simms) — hand off NEW claims, no payment view
- **Adjuster:** `jsantangelo` (Joe Santangelo, Harbor, limit $15k) or `gadeyemi`, `praman`, `dhutchins`
- **Supervisor:** `moakes` (North Shore), `cbellamy` (South), `rtanaka` (Harbor, $75k) — can approve HELD payments
- **Auditor:** `hstrand`, `icole` — read-only

## What to try first

1. Sign in as `moakes` — see team KPIs, overdue, reserves. Click a row to open claim drawer.
2. As `jsantangelo` — pay `Pay` with amount under limit → `paid`, over limit → `waiting`.
3. As `rtanaka` — approve a `waiting` payment; self-approval is blocked.
4. PATCH a claim with old `version` → 409. Close with HELD payment → 422.
5. Search by half name (“Vanden”) or last 4 of policy (“9138”). Use `?film=1` for the 60s auto-play.

## Film

Open `/?film=1` — auto-plays three claims, no interaction needed.

## Unfinished / trade-offs

- No new-claim creation UI (API supports assign/status).
- Notes are read-only (no add-note endpoint in spec).
- Product breakdown vs premium not charted — report shows aggregates per spec.
- In-memory DB — resets on restart (desired for film).
