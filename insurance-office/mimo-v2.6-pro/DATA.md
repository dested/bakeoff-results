# DATA.md — what the old system gave us, and what we made of it

The book was rebuilt from five extracts left behind by the 2004 program:
`customers.csv`, `policies.csv`, `claims.csv`, `payments.csv`, `notes.csv`
(plus `people.json` and `codes.json`). Everything below was found while taking
that extract apart, before the portal was written. Nothing was quietly dropped:
every row is in the portal, and the problems are visible in the app itself at
**Data issues** (each one links to the claims and payments involved).

## How the book is counted

* **Today is 1 Dec 2026.** The extract was taken that evening. Ages, “days ago”,
  overdue counts and the report are all as of that date (`APP_TODAY` in the UI,
  `AS_OF` on the server). The report is *not* live — it is counted the way the
  monthly book was counted.
* **Overdue** = nothing for **more than 30 days**, where “something happened”
  is the latest of: the claim being reported, any note written, any payment
  dated. 92 claims are overdue everywhere (13 on Dell Hutchins’ desk, 35 in the
  North Shore office).
* **Paid out** = issued payments, minus what came back (voided money counts
  negative). Payments still waiting for a second signature are not “paid”, but
  they are committed against the policy limit.
* **Set aside** = the reserve on open claims only. Closed claims that still
  carry a reserve are flagged (see below) but never counted here.
* **Whole cents, ISO dates.** Dollars-and-cents strings and `MM/DD/YYYY` dates
  in the extract were converted once, at build time. The portal never sees the
  old formats.

## The extract, row for row

2,400 customers · 3,950 policies · 1,150 claims · 1,233 payments · 9,592 notes.
The build fails if those counts move. The money totals were checked against the
extract independently (a Python pass over the raw files): issued payments net of
voids come to **$5,002,665.58**, and that is exactly what the auditor’s report
shows.

## What was wrong, and what we did

### 1. A payment with no claim — P30440

`payments.csv` has **P30440 for $1,284.60** (16 May 2023, to Two Ladders
Roofing) pointed at claim **23-0062**. That claim does not exist in
`claims.csv`. It is the only gap in the whole claim numbering (claims are
numbered `YY-NNNN` per year), so a claim was deleted or lost long ago.

*Kept.* The money is real and it is in the totals — the auditor’s “paid out”
includes it. It cannot be attached to a claim, so it is listed under **Data
issues → payments on a claim that is missing**, and it is not in any claim
screen. Nothing was invented to replace the missing claim.

### 2. Dates in two shapes

`policies.start/end`, `claims.loss_date/reported/closed` and `payments.date`
arrived as a mixture of `MM/DD/YYYY` and `YYYY-MM-DD`. Anything that looked
ambiguous (`03/04/2021`) was read the way the old program wrote them —
month first — and every date is ISO from the moment it is in the database.

### 3. Money in two units

Amounts arrived as `USD` and `CENTS` strings, sometimes with `$` and commas.
All money is now **integer cents** end to end; the API reports cents, the UI
formats dollars. No floats are used for money anywhere.

### 4. Claims that are not covered — 54 of them

A claim is uncovered when the loss date falls outside the policy’s own period,
or the loss code (`STM`, `THF`, `COL`…) is not in the policy’s `covers` list.
The old program let people work them anyway.

*Left as they are.* The claim stands, the notes stand, the history stands — but
the claim is marked **not covered**, the reason is spelled out on the claim
page, and no new money can go out on it. 54 claims, listed in the Data issues
page.

### 5. Claims paid past the policy limit — 6 of them

The old program’s limit check was broken for six claims, which now sit over
their own policy’s limit: **21-0084, 22-0042, 24-0111, 25-0049, 26-0484,
26-0562**.

*History is untouched.* What went out, went out. The claims are flagged
everywhere they appear. Any **new** payment on these claims is refused if it
would push further past the limit (the committed amount — issued plus held —
counts against the limit from now on).

### 6. Closed claims still carrying money — 23 of them

Reserve was never cleared when the 2004 program closed a claim. These 23 closed
claims hold a reserve that the report correctly ignores (it only counts open
claims), but the figure is visible on the claim and listed under Data issues.

### 7. Claims with somebody who has left

Walt Fenner left on 14 Aug 2026 and the old program kept assigning to him.
**70 claims carry his name — 9 of them still open.** They are counted under
him, shown with a *left* pill, and the supervisor’s morning screen offers to
move them in one click. Nothing was reassigned behind anyone’s back.

### 8. Payments that were “voided and reissued” — 25 pairs

The old way of undoing a payment was to void the row and type a new one. Each
of the 25 VOID payments is a twin of an ISSUED one (same claim, payee and
amount). *Both rows are kept.* Only the issued one ever left the bank — and the
audit trail shows the pattern in plain words.

### 9. Payments waiting for a signature

14 payments were sitting in the old program’s “needs a second signature”
state. They are still waiting — the book did not sign anything by itself. Each
is on a claim with a banner saying so, and on the supervisor’s morning list.

## History, rebuilt

The old program stored no change history. The portal’s claim history (who
changed what, when) was rebuilt once at import, and every new change is written
for real:

* the claim appears at the moment it was **reported**, by the person who wrote
  the first note (that is who the old program logged as the handler);
* the **adjuster** field is set at the same moment (the extract has no handover
  dates);
* every payment is a history row at its date — issued money as paid, held money
  as “waiting for a second signature”, voided money as “voided, sent again”;
* the status row moves it to **closed** on the closed date.

Dates in history are day-granular because the extract is. New events are
recorded with full timestamps and cannot be edited or deleted.

## The numbers on the monthly count

| Who | Open claims | Set aside | Paid out | Overdue |
|---|---|---|---|---|
| Dell Hutchins (adjuster, North Shore) | 47 | $219,900.00 | $572,395.90 | 13 |
| Marian Oakes (supervisor, North Shore) | 151 | $592,400.00 | $1,796,325.69 | 35 |
| Helen Strand (auditor) | 457 | $1,788,150.00 | $5,002,665.58 | 92 |

Each of these is reachable in the portal by opening **Numbers** as that person,
and every figure on that page opens the rows behind it. The auditor’s paid-out
figure includes P30440 — the payment with no claim — exactly as the old ledger
had it.

## What was invented, and what was not

Invented (the extract had nothing): sessions and sign-in, the payment idempotency
key, the “waiting for a second signature” workflow as the old state promised,
history rows for changes made after 1 Dec 2026, and all of the interface.

Not invented: claim numbers, payment numbers, dates, money, notes, people,
limits, covers. Nothing was merged, rounded, deleted or “fixed up” in the
extract itself — `./build` rebuilds the same database from the same files every
time.
