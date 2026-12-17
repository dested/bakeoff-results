# Harbor & Pine — Claims Desk

A calm, high-density web portal replacing Harbor & Pine Insurance's 2004 claims program and spreadsheet trackers across its three lake offices (**North Shore**, **South Shore**, and **Harbor**).

Built with **Bun + SQLite (`bun:sqlite`)** on the server and **React + TypeScript + Tailwind CSS** on the client, bundled with self-hosted fonts (`Inter`, `Newsreader`, `IBM Plex Mono`) so it runs **100% offline** after `./build`.

---

## Quick Start

```bash
./build
./run --port 3000
```

Then open `http://127.0.0.1:3000/`.
To watch the autonomous 60-second morning demonstration (isolated in-memory sandbox, nothing persisted, with Web Audio sound): open `http://127.0.0.1:3000/?film=1`.

---

## Who to Sign In As (No Passwords)

Pick any active staff member on the landing desk picker (or switch desks anytime from the bottom-left sidebar menu):

| Role | Recommended Desk | Login ID | What to Try First |
|---|---|---|---|
| **Adjuster** | **Grace Adeyemi** (South Shore, 61 open, $10k limit) | `gadeyemi` | Open **Morning** to see her top urgent claims out of 61 in seconds. Try **`26-0100`** (final $382.64 payout under limit), **`26-0059`** (uncovered `ICE` peril blocked on the server), and **`26-0174`** ($18,883.43 payout held for second signature). |
| **Supervisor** | **Curtis Bellamy** (South Shore, $50k limit) | `cbellamy` | Review **Needs Your Second Signature** on Morning/Approvals, inspect **Team Load** (Grace drowning at 61 vs. Annika at 14), bulk-reassign claims in **Claims Workbench**, and click any figure in **Numbers & Reports** to open the exact rows behind it. |
| **Supervisor** | **Marian Oakes** (North Shore, $50k limit) | `moakes` | See the urgent red banner for **Walt Fenner's 9 abandoned open claims** (`$63,900` reserved) with 1-click reassignment, and inspect sister duplicate storm claims `26-0143` / `26-0267`. |
| **Intake** | **Kayla Simms** | `ksimms` | Use **Caller & Policy Quick Lookup** with half a name (`"Escobar"`), phone, or last 4 digits of a policy (`"4876"`). Open a new claim with live coverage warnings, hand off unassigned `NEW` claims, and verify payment figures never appear anywhere. |
| **Auditor** | **Helen Strand** | `hstrand` | Inspect reconciled three-office numbers (`North Shore + South Shore + Harbor = Company Total`), open **Data Hygiene** for all legacy exceptions including quarantined orphan payment `P30440`, and verify read-only enforcement. |

*(Former North Shore adjuster **Walt Fenner**, `wfenner`, left `2026-08-14` and is deactivated—attempts to sign in as him return `403` and assigning claims to him returns `422`.)*

---

## Highlights & Workflows to Try

1. **Keyboard-first Claims Workbench (`G C`):** Press `/` to search (finds half-names, linked duplicate customer aliases, phone digits, or last 4 policy digits), `J`/`K` to move rows, `Enter` to open, `X` to select rows for bulk actions, `E` to export the **exact filtered & sorted rows on screen** to CSV, and `?` for the shortcut sheet. Save custom filter views in the **Saved Views** strip.
2. **One Claim, Whole:** Every claim screen shows customer + linked aliases, policy + effective dates, server-verified coverage checklist, deductible-once calculator, reserve/payment ledger, notes timeline, immutable audit log, sister storm claim warnings, and a contextual **"Next:"** guidance bar without tab hopping.
3. **Server-Enforced Rules & Concurrency:**
   - Coverage (active policy on loss date + covered peril), policy limit (net of recoveries), authority limits (`paid` vs. `waiting`), no self-signing, idempotency keys, and no closing with waiting payments are enforced transactionally on the server.
   - Optimistic locking (`version`) returns `409` with a side-by-side reload banner if two tabs edit the same claim concurrently.
   - Audit history (`claim_history`) is protected by SQLite `BEFORE UPDATE` and `BEFORE DELETE` `RAISE(ABORT)` triggers.
4. **Data Hygiene (`G D`):** Full ledger of every issue found in `seed/` (also documented in [DATA.md](DATA.md)).

---

## API Contract & Verification

The server exposes the exact testing API (`POST /api/session`, `GET /api/claims/:id`, `PATCH /api/claims/:id`, `POST /api/claims/:id/payments`, `POST /api/payments/:id/approve`, `GET /api/claims/:id/history`, `GET /api/report`) alongside the portal's UI endpoints. Run the automated verification suite anytime with:

```bash
bun run test:api
```

---

## What Is Unfinished / Trade-offs

- **Customer & policy editing:** New claims can be opened against any existing policy, and duplicate customer records are linked and unified in search/detail views, but editing policy terms/endorsements or creating brand-new customer/policy records from scratch is not built (assumed handled by underwriting/policy admin).
- **Document / photo attachments:** Legacy notes reference emailed photos and PDF estimates; the portal handles full text notes and facts, without binary file upload storage.
- **Orphan payment reconciliation UI:** Quarantined payment `P30440` (`$1,284.60`, missing claim `23-0062`) is preserved and displayed in Data Hygiene and Auditor reports, but there is no manual "attach orphan payment to another claim" write action yet so historical accounting stays untouched until confirmed.
- **Simulated morning clock:** The portal anchors "today" to **2026-12-02** (the morning after the `2026-12-01` seed export) so overdue counts (`92` company-wide) match the monthly report definition regardless of the host machine's date.
