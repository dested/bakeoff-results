# Migration and reconciliation

The export was at the checkout root. I moved the eight source files intact to `seed/`. The business date for this snapshot is **December 1, 2026**. The importer in `import_data.py` creates a clean SQLite starting database. The live database is a separate copy, so a rebuild does not erase work.

## Control totals

| Source | Rows | Treatment |
| --- | ---: | --- |
| People | 24 | Original logins, offices, roles, employment dates and signature limits. 23 active. |
| Customers | 2,400 | Keyed by customer number. All have at least one policy. |
| Policies | 3,950 | 3,470 active, 480 ended. Each references a known customer. |
| Claims | 1,150 | 75 new, 288 open, 94 decided, 693 closed. Each references a known policy and the offices agree. |
| Notes | 9,592 | Each references a known claim and author. |
| Payments | 1,233 | 1,232 linked and one held separately for reconciliation. |

The source identifiers are unique within each table that has an ID. A CSV re-sum and the SQLite results agree on the linked book.

| Office | Open including new and decided | Open reserve | Net paid on all linked claims | Overdue |
| --- | ---: | ---: | ---: | ---: |
| North Shore | 151 | $592,400.00 | $1,796,325.69 | 35 |
| South Shore | 186 | $791,500.00 | $1,752,259.05 | 37 |
| Harbor | 120 | $404,250.00 | $1,452,796.24 | 20 |
| **All offices** | **457** | **$1,788,150.00** | **$5,001,380.98** | **92** |

Overdue means strictly more than 30 days since the latest report date, note or payment entry, including held and void entries. The cutoff here is before November 1. A reassignment or reserve change alone does not count as contact. Age is days since the report, ending at closure for a closed claim. The portal uses the snapshot date for business transactions. It records real UTC timestamps for live changes and notes. An activity after the snapshot is shown as zero days idle. Film timestamps use a separate demonstration clock.

## Reading the files

* Harbor mixed ISO dates and U.S. month/day/year. The slash dates include 711 policy starts, 105 policy ends, 119 claims and 155 payment entries. Dates with a component above 12 and surrounding report dates resolve the order. We parse each value, retain blank end dates as open-ended, and include both endpoints in coverage. A blank estimate stays unknown.
* 299 claims and 430 payments use dollars, the other 851 claims and 803 payments use cents. Each row's unit governs. The importer uses exact decimal arithmetic and checks for fractional cents before storing signed integers. Policy values and staff authority are in dollars in the source.
* Quoted commas, quotes and newlines matter. There are 9,619 physical lines after the notes header but only 9,592 records. Six notes contain line breaks. We use a UTF-8 CSV reader, preserve line breaks, accents, case and angle brackets, and render notes as plain text. Source order breaks ties for notes written in the same minute.
* 456 customers have no email. 26 phone numbers and 28 nonblank emails are each shared by multiple customers. 601 policy suffixes match multiple policies, up to five. We never deduplicate by contact or suffix. Lookups show the full numbers, customer, property and town. Search ignores punctuation, accents and case.
* The source has no versioned edit trail. The archive preserves the original notes and ledger entries separately from subsequent, append-only field changes. Older payment dates have day precision. We do not infer signature times, previous field values or missing authors from prose.

## Payment reconciliation

**P30440** is issued for **$1,284.60** to Two Ladders Roofing on May 16, 2023, entered by dhutchins. Claim **23-0062** does not exist. There is no reliable substitute. The payment remains in the `suspense` table and is visible to auditors under **Payments → Unmatched** with the original reference. It is excluded from all linked claim and office totals. The raw net including that entry is $5,002,665.58.

| Linked category | Count | Amount |
| --- | ---: | ---: |
| Issued out | 1,149 | $5,114,197.98 |
| Recoveries | 44 | −$112,817.00 |
| Waiting | 14 | $134,633.02 |
| Void | 25 | $101,424.60 |

Only issued outflows and signed negative recoveries contribute to net paid. A void and a later reissue may look identical. Their original IDs and statuses are retained. No closed claim has a held payment. No issued payment above its originator's authority lacks a second signature. No payment is self-signed.

## Exceptions to review

Open **Review exceptions** in the sidebar as Helen Strand. Filter by the reason, open a claim and compare related claims, original notes and ledger. The starting book has 83 distinct claims flagged. These are review signals, not automatic corrections.

* **Former employee.** Walt Fenner left North Shore on August 14, 2026. He still has nine unfinished claims with $63,900 reserved. His login and new assignments are disabled. Historical ownership is intact. Marian Oakes can filter for him and reassign the open files in bulk. There are also 26 truly unassigned new claims.
* **Employment dates.** Twelve claims now assigned to Annika Voss predate her October 5, 2026 start. Some early intake notes even name her. Her own notes and payments are within her employment dates. The export does not establish when the assignment actually changed. We flag the timing and retain the owner.
* **Same loss.** Four pairs share policy, loss date (July 18, 2026) and loss type. 26-0143 and 26-0267 describe identical dock damage with different estimates. 26-0158 and 26-0334 describe hail at the ball field. 26-0150 and 26-0217, and 26-0174 and 26-0224, describe different damage. They may represent separate repairs. We keep all eight claims, show duplicate warnings and alert intake when the same policy already has a claim on the loss date. We never merge reserves or payments on this evidence alone.
* **Coverage.** Of 54 failures, 26 lack the peril, 17 losses predate inception and 11 follow termination. Two closed claims, 21-0052 and 22-0013, were paid despite pre-inception dates ($30,771.52 combined). Eighteen open failures still have $77,000 reserved. We preserve those balances and flag the financial discrepancies. All 54 can be found with the coverage filter. A new payment requires coverage, including at approval.
* **Historical overpayment.** Net paid exceeds the contractual limit on 21-0084, 22-0042, 24-0111, 25-0049, 26-0484 and 26-0562. Historical cash is retained in full. No further payout may breach the limit.
* **Excess recovery.** Five closed files have small negative net paid totals. In order, 21-0031, 21-0071, 23-0076, 24-0045 and 24-0093 are −19, −32, −33, −38 and −37 cents. The recoveries appear rounded to dollars. No artificial floor is applied.
* **Closed reserves.** 23 closed claims retain $40,750 in total. The file and unfiltered exports preserve it. The open reserve report excludes it. New closures release outstanding reserves.

## Reporting choices

Net paid includes closed claims. Available policy capacity subtracts net paid and outstanding commitments. The estimate is guidance. The payout API accepts net cents after the deductible. In gross-invoice mode the server checks that the one deductible is subtracted on the first payment, including a first waiting request. Settlement suggestions subtract prior issued amounts and pending requests so a recovery from a third party does not suggest paying a customer twice.

For each product the comparison uses lifetime net paid plus current open reserves, divided by annual premium on active policies counted once each. The active premium control total is $4,632,706.00. A historical earned-premium series is absent, so this is an exposure comparison and should not be used as an actuarial period loss ratio.
