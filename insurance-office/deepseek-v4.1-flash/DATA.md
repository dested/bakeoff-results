# What was wrong in the old data, and what we did about it

The old claims program was taken out on the evening of **2026-12-01** as one flat file per table (`people.json`, `codes.json`, `customers.csv`, `policies.csv`, `claims.csv`, `payments.csv`, `notes.csv`). Those seven source files sit untouched at the root of this folder.

`seed_import.py` reads them on every `./build` and writes the normalised database `data/seed_template.db`. Nothing is dropped or silently corrected: every non-trivial finding is recorded in the `data_notes` table, shown on the portal's **Data health** page, and described here.

The portal opens on the morning of **2026-12-02**; the monthly report is calculated **as of 2026-12-01**, which is also the date it counts overdue from (the old report counted back from the day it was run).

## What was loaded

| Table | Rows | Notes |
|---|---|---|
| people | 24 | 23 active; 1 adjuster (Walt Fenner) left 2026-08-14 |
| customers | 2,400 | 46 duplicate pairs (92 records) linked as households, all kept |
| policies | 3,950 | HOME, CAR and BOAT; some ended during 2026 |
| claims | 1,150 | 75 new, 288 open, 94 decided, 693 closed |
| payments | 1,233 | 1,194 paid (1 of them unmatched), 14 waiting for signature, 25 void |
| notes | 9,592 | oldest first |

Baseline after normalisation, all offices: **457 open claims**, **$1,788,150.00** set aside, **$5,001,380.98** paid net of recoveries, **92 overdue**.

## Findings

### 1. Dates came in two formats — Normalised

816 policy dates, 357 claim dates and 155 payment dates were `MM/DD/YYYY`; the rest were ISO `YYYY-MM-DD`. Every date was parsed explicitly at import (never guessed from locale) and stored as ISO `YYYY-MM-DD`. Every API date is ISO.

### 2. Money came in dollars and cents — Normalised

Claims: 299 rows in USD and 851 in CENTS. Payments: 430 in USD and 803 in CENTS. Each row remembers its `source_unit`, and conversion happens exactly once with `Decimal` arithmetic (half-up to the cent where a conversion needs rounding). From then on every amount in the database, the API and the screen is a whole number of cents; nothing is rescaled a second time.

### 3. The same customer was entered twice — Resolved by linking (46 pairs, 92 records)

46 pairs of customer records share the same phone digits, birth year and town, usually with a name variant, missing e-mail or unformatted phone — the footprint of records being merged or re-keyed over time.

**What we did:** grouped each pair under the earliest customer number as one household; the later record is kept as an alias. All 2,400 customer numbers, policies and claims are kept and no policy or claim was re-keyed, because the brief promises every id is the one from the seed extract. Search finds the household from either name, either phone, any town or any policy's last four digits; the customer page names the other record as "also known as".

### 4. One issued payment points at a claim that does not exist — Quarantined

**P30440** names claim **23-0062**: **$1,284.60** to Two Ladders Roofing, status paid. Claim 23-0062 is not in `claims.csv`.

**What we did:** kept the payment flagged as unmatched (`orphan`), excluded it from every claim total, every list, every export and every report total, and listed it on Data health for supervisors and auditors with a note that it is not attached to any claim. It was not attached to a guessed claim and no fake claim was created.

### 5. Voided payments still carried a second signature — Corrected (4 rows)

**P30317, P30435, P30481, P30507** were VOID but still had `signed_by` filled in. A stopped payment never went out, so the signature is misleading.

**What we did:** cleared `signed_by` on those four rows only. They remain VOID and are excluded from paid totals.

### 6. Legacy claims were paid past the policy limit — Flagged (6 claims, $13,956.40 over in total)

| Claim | Net paid | Policy limit | Over limit by |
|---|---:|---:|---:|
| 21-0084 | $26,413.40 | $23,500.00 | $2,913.40 |
| 22-0042 | $18,816.40 | $17,000.00 | $1,816.40 |
| 24-0111 | $21,326.40 | $18,000.00 | $3,326.40 |
| 25-0049 | $24,594.40 | $23,000.00 | $1,594.40 |
| 26-0484 | $9,352.40 | $8,000.00 | $1,352.40 |
| 26-0562 | $22,453.40 | $19,500.00 | $2,953.40 |

**What we did:** historical payments are facts and were not rewritten. Each claim is flagged **over limit**; the server refuses any further payment on it (remaining limit is zero, never negative); reports include what was actually paid, exactly as the old report did. The claim page shows the overage so an adjuster can see it immediately.

### 7. Claims outside the policy's period or cover — Flagged (54 claims: 18 open, 36 closed)

Some losses fall days before cover started or after it ended; others are loss types the policy does not list.

**What we did:** coverage is computed live from the policy period (inclusive) and its cover codes, and shown as **Not covered** with the reason (before cover, after cover, or loss type not covered). No new payment is accepted on an uncovered claim, and the over-limit arithmetic still applies. Legacy closed claims remain visible and flagged; they are not deleted or hidden.

### 8. Open claims still sit with an adjuster who has left — Needs action (9 claims)

Nine open claims are assigned to **Walt Fenner (`wfenner`)**, whose last day was 2026-08-14. Former staff cannot sign in.

**What we did:** left the claims assigned to him for the audit trail and flagged them **Needs reassignment**. Supervisors see a dedicated queue on Today and can transfer them one at a time or in bulk to active adjusters in the same office; the reassignment clears the flag and is written to the claim's history.

### 9. Closed claims still carry a reserve — Flagged (23 claims, $40,750.00)

**What we did:** left the reserve on the claim for history rather than zeroing it. The monthly report counts set-aside only on non-closed claims, exactly as the old report did, so these amounts do not inflate the total. The claim page marks the reserve as stale on a closed claim so whoever closes the loop can clear it.

### 10. Two claims on one policy share a loss date and cause — Flagged for review (4 pairs, 8 claims)

| Policy | Loss date | Loss | Claims |
|---|---|---|---|
| HP-H-396573 | 2026-07-18 | STM | 26-0143, 26-0267 |
| HP-H-337270 | 2026-07-18 | STM | 26-0150, 26-0217 |
| HP-C-841526 | 2026-07-18 | WTH | 26-0158, 26-0334 |
| HP-H-301751 | 2026-07-18 | STM | 26-0174, 26-0224 |

**What we did:** nothing was merged or deleted. Claims on the 2026-07-18 storm can legitimately be separate (different damage at the same address), but the pair **26-0143 / 26-0267** looks like the same report taken twice. All eight are cross-linked as **Related claims** on each claim page and flagged **Possible duplicate**; a person decides. Each remains a separate claim with its own policy limit; nothing is merged or netted between them.

### 11. Everything from the old program is here — Imported

2,400 customers, 3,950 policies, 1,150 claims, 1,233 payment rows (including 1 unmatched and 25 void), 9,592 notes and 24 people. The source files are untouched; new work in the portal is stored alongside them in SQLite.

## Checks that came out clean

- No duplicate claim, policy, payment or customer number in the source.
- Every policy's customer exists; every claim's policy exists; every assigned adjuster exists.
- Every non-orphan payment and every note points at an existing claim.
- Claim statuses are only NEW, OPEN, DECIDED, CLOSED; payment statuses only ISSUED, HELD, VOID (stored lower-case: `new/open/decided/closed`, `paid/waiting/void`). `codes.json` supplied the labels used on screen.

## How the monthly report reconciles

The old counting rules were kept exactly:

| Measure | Rule | Seeded value |
|---|---|---:|
| Open claims | every claim that is not CLOSED | 457 |
| Set aside | reserves of the open claims only | $1,788,150.00 |
| Paid | everything ISSUED, less everything recovered (negative payments), on all claims including closed ones; HELD and VOID excluded | $5,001,380.98 |
| Overdue | open claims with no activity (reported, note, payment or recovery) for more than 30 days, counted back from 2026-12-01 | 92 |

The unmatched payment P30440 ($1,284.60) is excluded from Paid; with it, issued gross would be $5,002,665.58, which is why it is shown separately and never silently added.

## Choices we did not make

- We did not rewrite history: over-limit and uncovered legacy payments, stale reserves and the departed adjuster's assignments are left as found and flagged, not silently "fixed".
- We did not merge duplicate customers or duplicate claims; merging would either lose records or invent ids that are not in the extract.
- We did not attach the orphan payment to a nearby claim or create a placeholder claim for it.
- We did not drop or round away any row; every source record is in the database.

## Appendix: the source extract

The old extract is documented here as it was received. Files live at the root of this folder.

**people.json** — everybody with a login: `login` (used by the other files), `name`, `role` (`INTAKE`, `ADJUSTER`, `SUPERVISOR`, `AUDITOR`), `team` (office; a supervisor runs the one they are in), `pays_up_to_usd` (most they may pay in one payment without a second signature), `left` (last day).

**codes.json** — the short codes used in the other files and what they stand for (loss types, products, statuses).

**customers.csv** — `customer` (number on their letters), `name`, `born` (year), `phone`, `email`, `address`, `town`, `since` (first policy start).

**policies.csv** — `policy` (number on the card; customers usually give the last four digits), `customer`, `office`, `product` and `insured` (what kind, and what exactly), `covers` (loss codes it pays for), `limit_usd` (most it pays for one claim, all payments together), `deductible_usd` (paid by the customer once per claim), `premium_usd` (per year), `start`, `end` (first and last day it counts; no `end` means still running), `ended_because`.

**claims.csv** — `claim` (year and number), `policy`, `office`, `status` (`NEW`, `OPEN`, `DECIDED`, `CLOSED`), `adjuster` (empty until handed on; until then it is the office's), `loss` (code), `loss_date`, `reported`, `closed`, `place`, `what_happened`, `estimate` (cost before deductible; empty until there is one), `reserve` (set aside for what is still to be paid), `unit` (`USD` or `CENTS` for `estimate` and `reserve`).

**payments.csv** — one line per payment; money coming back (another insurer, court, salvage) is negative in the same file. `status` `ISSUED`, `HELD` (waiting for a second signature) or `VOID`; `unit` for `amount`; `signed_by` is the second signature where one was needed.

**notes.csv** — what people wrote on a claim, oldest first.
