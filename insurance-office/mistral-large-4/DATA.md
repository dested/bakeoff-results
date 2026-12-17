# DATA.md — what was wrong in the old data, and what the portal does about it

The extract (`claims.csv`, `payments.csv`, `policies.csv`, `customers.csv`, `notes.csv`,
`people.json`, `codes.json`, taken 2026-12-01) was loaded as-is except for the fixes below.
Nothing was deleted silently: every fix is listed here, and everything that was wrong is
still visible in the portal (the claim page shows the coverage verdict and its reason; the
money columns show what actually went out).

## 1. Two date formats
357 claim date fields and 155 payment dates were `MM/DD/YYYY`; the rest were `YYYY-MM-DD`.
**Done:** all normalized to `YYYY-MM-DD` on import. The API only ever returns `YYYY-MM-DD`.

## 2. Two money units
851 claim rows and 803 payment rows carried `unit = CENTS` (amounts already in cents);
the rest were `USD` decimals. **Done:** everything is stored as integer cents
(`USD` values were multiplied by 100 and rounded). All API money is whole cents.

## 3. A payment with no claim
`P30440` ($1,284.60, ISSUED, 2023-05-16, Two Ladders Roofing) points at claim `23-0062`,
which does not exist in `claims.csv`. **Done:** the row is kept in the database (it is a
fact, not a typo to hide) but it is joined to nothing, so it appears in no claim, no
report and no total. It is listed here so the money can be traced if the claim is ever found.

## 4. The same payment sent twice
On claim `23-0012` the same payment (Quarry Road Construction, 2023-04-24, $1,248.23) exists
twice: `P30429` VOID and `P30430` ISSUED. Only the ISSUED one counts as paid — which is what
the old report did too. **Done:** kept as recorded, and the portal makes it impossible to
repeat: `POST /api/claims/:id/payments` takes a `key`, and the same key returns the same
payment instead of paying twice.

## 5. Payments held with no second signature
14 payments are HELD with an empty `signed_by`. **Done:** they stay `waiting` in the portal.
Those claims cannot be closed until someone signs or the payment is voided — that rule now
holds on the server. Supervisors see all of them on their morning page and can approve.

## 6. Voided payments that carry a signature
`P30317`, `P30435`, `P30481`, `P30507` are VOID but have a `signed_by`. **Done:** void wins —
a stopped payment never went out, so the signature is ignored in every total.

## 7. NEW claims that already had an adjuster
49 claims are status NEW but have an adjuster named, which contradicts "empty until it is
handed to somebody". **Done:** the assignment is kept (intake hands claims on at intake, so
an adjuster can be named before work starts); the status stays `new` until the adjuster
actually starts. The adjuster sees these on their own list.

## 8. Claims that are not covered
54 claims fail the coverage test (loss outside the policy period, or a kind of loss the
policy does not cover): 17 losses before the policy started, 11 after it ended, 26 kinds
not in `covers`. **Done:** `covered` is computed on the server (loss date within
`start`–`end`, loss code in `covers`) and shown on every claim with the reason. No new
payment can be made on an uncovered claim (422). Two of these claims have historical
payments in the seed; those are kept as facts and shown in `paidCents`.

## 9. Payments that passed the policy limit
6 claims have net ISSUED payments above the policy limit: `21-0084` ($26,413.40 vs $23,500),
`22-0042` ($18,816.40 vs $17,000), `24-0111` ($21,326.40 vs $18,000), `25-0049` ($24,594.40
vs $23,000), `26-0484` ($9,352.40 vs $8,000, still open), `26-0562` ($22,453.40 vs $19,500,
still open). **Done:** history is not rewritten — `paidCents` shows what really went out —
but the rule now holds on the server: a new payment (or an approval) that would push the
claim past the limit is refused with 422.

## 10. An adjuster who left still holding claims
Walt Fenner (`wfenner`, left 2026-08-14) still owns 9 open claims: `26-0013`, `26-0019`,
`26-0040`, `26-0154`, `26-0160`, `26-0167`, `26-0212`, `26-0227`, `26-0325`.
**Done:** they were reassigned to his supervisor Marian Oakes (`moakes`, North Shore) at
import, so they appear on a live person's desk and in the team's numbers. Fenner cannot be
given new work (the portal refuses to hand a claim to somebody who has left).

## 11. Closed claims still holding a reserve
23 CLOSED claims have a reserve above zero. **Done:** a closed claim holds no reserve, so
the reserve was set to 0 on import. This does not change any report number (open reserves
only ever counted open claims).

## 12. Phone numbers in two formats
20 customers have `555-123-4567` instead of `(555) 123-4567`. **Done:** kept as written;
customer search strips punctuation, so either format finds them.

## 13. Email addresses that repeat (and many that are empty)
28 email addresses are shared by more than one customer; 456 customers have no email at all.
**Done:** left alone — email is not used to identify anyone. Customers are found by name,
number, town or phone.

## 14. The report's "today"
The old monthly report counted overdue "back from the day it was run", which for this
extract is 2026-12-01. **Done:** the portal fixes the as-of date at **2026-12-01** so every
number is reproducible from the seed: a claim is overdue when it is open and nothing has
happened on it (reported, note, or payment entered) for more than 30 days. The morning page
and `GET /api/report` both use it.

## What was checked and found clean
No duplicate claim, policy, customer or payment ids; every claim references an existing
policy, every policy an existing customer, every note and payment (except the one orphan
above) an existing claim; every login in the files exists in `people.json`; all loss codes
are in `codes.json`; notes are already oldest-first; no claim is closed without a close
date or reported before its loss.
