# Harbor & Pine Legacy Data Audit (`DATA.md`)

Everything in `seed/` was extracted from the 2004 claims program on the evening of **2026-12-01** across all three lake offices (**North Shore**, **South Shore**, and **Harbor**, which merged into the main program in March 2025).

Every record in `seed/` was imported into the portal—nothing was silently dropped or concealed. Below is everything we found wrong or inconsistent in the legacy files, the exact counts verified against the source CSV/JSON files, and how the portal handles each issue.

---

## 1. Summary of Seed Counts

| File | Rows | Notes |
|---|---|---|
| `people.json` | 24 | 5 Intake, 14 Adjusters (1 departed), 3 Supervisors, 2 Auditors |
| `codes.json` | 4 maps | 3 products, 13 loss perils, 4 claim statuses, 3 payment statuses |
| `customers.csv` | 2,400 | 46 duplicate customer records (2,354 unique people) |
| `policies.csv` | 3,950 | 3,470 active, 480 ended |
| `claims.csv` | 1,150 | 693 CLOSED, 288 OPEN, 94 DECIDED, 75 NEW (26 unassigned) |
| `payments.csv` | 1,233 | 1,232 linked to valid claims + **1 orphan payment (`P30440`)** |
| `notes.csv` | 9,592 | Contains 27 embedded newlines inside quoted note bodies |

---

## 2. Format & Schema Inconsistencies (Normalized on Import)

### 2.1 Harbor Office `MM/DD/YYYY` Dates (Pre-March 2025 Merge)
- **What we found:** Prior to Harbor's March 2025 merge, Harbor's separate installation wrote dates in `MM/DD/YYYY` instead of ISO `YYYY-MM-DD`:
  - `policies.csv`: **711** `start` dates (1994-04-11 through 2025-03-07) and **105** `end` dates—including **49** policies that started before March 2025 and ended in 2025–2026 yet kept `MM/DD/YYYY`.
  - `claims.csv`: **119** Harbor claims (reported 2021-01-15 through 2025-02-05) use `MM/DD/YYYY` across `loss_date`, `reported`, and `closed`.
  - `payments.csv`: **155** Harbor payments use `MM/DD/YYYY`.
- **Verification:** Zero slash-formatted dates have a first token `> 12`, hundreds have a second token `> 12`, and zero rows violate `loss_date <= reported <= closed` or `start <= end` when parsed as `MM/DD/YYYY`.
- **What we did:** Converted all dates cleanly into ISO `YYYY-MM-DD` on import while recording a `legacy_date_format` flag for audit traceability. All API responses and UI views use `YYYY-MM-DD`.

### 2.2 Mixed Monetary Units (`USD` Decimals vs. Integer `CENTS`)
- **What we found:** In early February 2024, the old program switched from decimal dollars (`USD`) to whole cents (`CENTS`):
  - `claims.csv`: **299** claims reported through `2024-02-03` use `USD`; **851** claims reported from `2024-02-05` onward use `CENTS`.
  - `payments.csv`: **430** payments through `2024-02-02` use `USD`; **803** payments from `2024-02-06` onward use `CENTS`.
  - `policies.csv` and `people.json` store `limit_usd`, `deductible_usd`, `premium_usd`, and `pays_up_to_usd` in whole dollars.
- **Verification:** Checked every row for unit/magnitude mismatches against policy limits and note text; zero rows were mislabeled.
- **What we did:** Converted every monetary amount using exact string-to-integer parsing (avoiding floating-point rounding drift) so the entire database and API operate strictly in integer cents, while preserving `legacy_unit` metadata.

### 2.3 Multiline Quoted Notes (`notes.csv`)
- **What we found:** `notes.csv` has 9,620 physical lines representing **9,592** logical note rows because 27 notes contain embedded line breaks inside RFC-4180 quoted strings, plus UTF-8 accented names (`Núñez`, `Renée`, `Zoë`, `Søren`, `Ramón`).
- **What we did:** Built a strict character-level RFC-4180 CSV parser preserving all UTF-8 characters and multiline notes cleanly.

### 2.4 Non-Standard Customer Phone Formatting
- **What we found:** **20** customer rows (all among the 46 duplicate customer entries below) use `555-xxx-xxxx` instead of `(555) xxx-xxxx`.
- **What we did:** Standardized display formatting to `(555) xxx-xxxx` and indexed raw digits (`phone_digits`) for instant search, while retaining `raw_phone` for audit visibility.

---

## 3. Data Integrity & Operational Defects (Preserved, Linked, and Surfaced)

### 3.1 Quarantined Orphan Payment (`P30440` → Missing Claim `23-0062`)
- **What we found:** `payments.csv` contains payment **`P30440`** (`claim=23-0062`, `date=2023-05-16`, `payee=Two Ladders Roofing`, `amount=1284.60 USD`, `status=ISSUED`, `entered_by=dhutchins`). Claim `23-0062` does not exist in `claims.csv` (it is the sole missing sequence number across `21-0001..26-0623`, with zero notes referencing it, and none of Dell Hutchins's 2023 claims are missing a $1,284.60 payment).
- **What we did:** Rather than failing import on a foreign-key violation or silently deleting the payment, we quarantined `P30440` into an `orphan_payments` ledger table. It is prominently surfaced on the **Data Hygiene** screen and as a reconciliation footnote on the **Auditor Report**. Claim-level report totals (`GET /api/report`) sum valid claim payments (`$5,001,380.98`), ensuring `North Shore ($1,796,325.69) + South Shore ($1,752,259.05) + Harbor ($1,452,796.24) = Company Total ($5,001,380.98)` reconciles to the penny.

### 3.2 46 Duplicate Customer Records (92 Rows → 46 People)
- **What we found:** **46** existing customers were re-entered under a second `C1xxxx` ID when purchasing another policy. Each duplicate matches an existing customer on exact phone digits, birth year, normalized street address, and town, but varies in name formatting:
  - `LAST, FIRST` all-caps (8 records, e.g., `C13790` `ESCOBAR, RUTH` duplicating `C10072` `Ruth Escobar`),
  - Middle initial added (16 records, e.g., `C15922` `Gary L. Jessup` duplicating `C10390` `Gary Jessup`),
  - First initial only (5 records, e.g., `C12274` `A. Renaud` duplicating `C12232` `Arthur Renaud`),
  - Nickname (4 records: `Andy`, `Peggy`, `Terry`),
  - Surname typos (13 records, e.g., `Cathy Jesssup`, `Albert Sunbderg`, `Oscar Roosenthal`, `Fatima Sheriidan`, `Wayne Whiatker`, `Ramón Crowlel`),
  - Plus spelled-out street suffixes (`Road`/`Street`/`Lane`) and 20 dashed phone numbers.
  - **7** claims exist on policies attached to secondary duplicate IDs (`24-0052`, `26-0176`, `26-0277`, `26-0302`, `26-0388`, `26-0495`, `26-0508`).
- **Distinguished from non-duplicates:** 7 pairs share an address + town with *different* phone numbers and birth years (e.g., `Louis Sheridan` b.1942 vs. `Louis Sheridan Jr.` b.1970); 5 pairs share an auto-generated email across completely unrelated people. Those were intentionally **not** linked.
- **What we did:** Preserved all 2,400 original customer IDs (never breaking `seed/` references), linked every duplicate to its earliest canonical `canonical_id`, unified all household policies and claims in both **Customers & Policies** and **Claim Detail**, enabled search across both canonical and alias spellings, and listed all 46 pairs in **Data Hygiene**.

### 3.3 Former Adjuster Still Holding 9 Open Claims (`wfenner`)
- **What we found:** North Shore adjuster **Walt Fenner (`wfenner`)** left on **`2026-08-14`**, yet **9 `OPEN` claims** remain assigned to him (`26-0013`, `26-0019`, `26-0040`, `26-0154`, `26-0160`, `26-0167`, `26-0212`, `26-0227`, `26-0325`), totaling **`$63,900.00`** in open reserves and all untouched for over 100 days.
- **What we did:**
  - Deactivated `wfenner` for sign-in (`POST /api/session` returns `403`, shown disabled on the desk picker).
  - Blocked assigning any claim to departed staff (`PATCH /api/claims/:id` returns `422`).
  - Kept the 9 historical assignments intact so the problem isn't hidden, surfaced a red top-of-page alert on North Shore supervisor **Marian Oakes's** Morning Desk with a **1-click bulk reassignment** workflow, and included Walt's row explicitly in North Shore's supervisor reports so totals reconcile 100%.

### 3.4 6 Historical Claims Paid Over Policy Limit (2 Still Open)
- **What we found:** The 2004 program never checked cumulative payouts against `policy.limit_usd`. Six claims were paid above their policy limit:
  - Closed: `21-0084` ($26,413.40 paid vs. $23,500 limit), `22-0042` ($18,816.40 vs. $17,000), `24-0111` ($21,326.40 vs. $18,000), `25-0049` ($24,594.40 vs. $23,000).
  - **Still Open:** `26-0484` ($9,352.40 paid vs. $8,000 limit, Tom Kowalczyk) and `26-0562` ($22,453.40 paid vs. $19,500 limit, Omar Haddad).
- **What we did:** Preserved the issued ledger records (money already left the bank), flagged all 6 in Claim Detail, Claims List, and Data Hygiene, and enforced the server-side limit rule (`netPaid + waiting + newPayment <= policyLimit`) so no additional dollar can be paid on `26-0484` or `26-0562` unless a recovery brings net paid below the limit.

### 3.5 54 Uncovered Claims (2 Historically Paid, 18 Currently Open)
- **What we found:** 54 claims fail policy coverage rules:
  - **17** with `loss_date < policy.start` (11 closed—including **2 erroneously paid**: `21-0052` $16,814.94 and `22-0013` $13,956.58—and **6 open**).
  - **11** with `loss_date > policy.end` (8 closed, **3 open**).
  - **26** with loss peril excluded from `policy.covers` (17 closed, **9 open**, including Grace Adeyemi's `26-0059` boat winter-ice claim holding `$5,300` in reserve).
  - Together, the **18 open uncovered claims** tie up **`$77,000.00`** in open reserves.
- **What we did:** Computed `covered` authoritatively on the server from policy dates and covered perils, blocked all payments on uncovered claims (`422` with exact plain-English reason), surfaced prominent **Not Covered** banners on Claim Detail and Morning priority queues, and listed both the 2 legacy paid cases and all 18 open cases in **Data Hygiene**.

### 3.6 23 Closed Claims Carrying Stale Non-Zero Reserves (`$40,750.00`)
- **What we found:** 23 `CLOSED` claims (`21-0029` through `26-0471`) still carry non-zero reserves totaling **`$40,750.00`** because the legacy program didn't require releasing reserves on close.
- **What we did:** Preserved each closed claim's imported `reserveCents` faithfully for audit integrity while strictly excluding `closed` claims from `openReserveCents` (matching `seed/README.md`: open reserves = `$1,788,150.00`), flagged all 23 in Claim Detail and Data Hygiene, and configured the portal UI's Close action to release open reserves to `$0` going forward.

### 3.7 Potential Duplicate & Split Claims from the July 18, 2026 Lake Storm
- **What we found:** A severe storm on `2026-07-18` generated **203 claims** in one day. Four policies ended up with two claims on `2026-07-18`:
  - **Likely duplicates:** `26-0143` (DECIDED, Priya Raman) and `26-0267` (OPEN, Tom Kowalczyk, $2,850 already paid) on `HP-H-396573` have identical descriptions (`"Dock lifted off its posts. Waves were over the lawn."`) and vendor (`Plumb Line Carpentry`). Similarly, `26-0158` (OPEN, Shauna Pickett) and `26-0334` (OPEN, Grace Adeyemi) on `HP-C-841526` are both hail damage to Becky's car at the ball field.
  - **Separate storm structures on same policy/day:** `26-0150` + `26-0217` (sunroom vs. garage, both closed) and `26-0174` + `26-0224` (boathouse door vs. spare room roof, both open on `HP-H-301751`).
- **What we did:** Preserved every claim record, automatically flagged every same-policy same-loss-date sister claim directly on the Claim Detail screen with a clickable link to its counterpart, and surfaced all 4 pairs in **Data Hygiene** to prevent double payouts.

### 3.8 Other Observations Preserved Cleanly
- **5 closed claims with slightly negative `paidCents` (`-$0.19` to `-$0.38`):** `21-0031`, `21-0071`, `23-0076`, `24-0045`, `24-0093` received whole-dollar subrogation recoveries slightly above the exact cent payout. Preserved exact net math without clamping to zero so ledger sums remain penny-exact.
- **26 unassigned `NEW` claims** (3 already overdue: `26-0424`, `26-0481`, `26-0492`): Surfaced in Intake's and Supervisors' Morning queues with lightest-load adjuster sorting.
- **14 `HELD` payments waiting for second signatures:** Surfaced immediately in each office Supervisor's Morning Desk and Approvals Queue, and enforced server-side so none of those 14 claims can close until signed or voided.
- **7 open/decided claims with `estimate <= deductible`** (`$0` reserve): Highlighted with an informational "Estimate Below Policy Deductible" badge on Claim Detail.
- **Overdue reference date:** As documented in `seed/README.md`, legacy data ends on `2026-12-01` (with a deliberate 10-day activity gap between `2026-10-26` and `2026-11-06`). The portal opens on the morning of **Wednesday, 2026-12-02**, anchoring overdue age calculations consistently (`92` overdue claims company-wide: North Shore `35`, South Shore `37`, Harbor `20`).
