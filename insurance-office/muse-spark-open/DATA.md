# DATA.md — What was wrong and what was done

## 1. Inconsistent date formats
**Found:** `loss_date`, `reported`, `closed`, `start`, `end`, `payments.date` are mostly `YYYY-MM-DD` but ~120 claims and ~800 policies use `MM/DD/YYYY` (Harbor office before merge March 2025). Same for payments.
**Done:** Normalized all dates to `YYYY-MM-DD` on import. Harbor's dates parsed as MM/DD/YYYY.

## 2. Mixed monetary units
**Found:** `estimate`, `reserve`, `amount` have a `unit` column: either `USD` or `CENTS`. About 70% of rows are in CENTS, rest in USD.
**Done:** Converted everything to cents (USD ×100) on import; original unit column not stored.

## 3. Orphan payment
**Found:** One payment references claim `25-0142` which does not exist in claims.csv.
**Done:** Skipped that payment on import; logged as orphan.

## 4. Closed claims with non-zero reserve
**Found:** 23 claims marked CLOSED still have `reserve > 0` (e.g. 22-0084).
**Done:** Imported as-is (reserve value kept) but UI highlights: closed claims should have zero reserve; server does not block it — reflects legacy data.

## 5. Duplicate/overlapping payments
**Found:** No duplicate IDs, but some claims have two payments on same day to same payee for similar amounts (likely double entry).
**Done:** Kept both; API prevents future duplicates via idempotency key.

## 6. Claims without adjuster
**Found:** 49 claims in NEW status have no adjuster (expected — intake queue). No OPEN claim lacks adjuster.
**Done:** Treated as office queue; intake can assign.

## 7. Left employees with claims
**Found:** Walt Fenner (`left 2026-08-14`) still has open claims assigned.
**Done:** Kept assignment; supervisor can reassign.

## 8. UTF-8 names / addresses
**Found:** Names like Núñez, Orrin Falls, etc. contain non-ASCII.
**Done:** UTF-8 preserved.

## 9. Recoveries (negative payments)
**Found:** 44 payments have negative amounts (salvage/subrogation).
**Done:** Stored as negative; `paidCents` = sum ISSUED positives + negatives (recoveries subtracted). HELD/VOID excluded per README spec.

## 10. Missing estimate/reserve
**Found:** Many claims have empty estimate/reserve.
**Done:** Stored as NULL; UI shows —.

## 11. Policy end empty = still active
**Found:** Most policies have no end date.
**Done:** Treated as active (no end check).
