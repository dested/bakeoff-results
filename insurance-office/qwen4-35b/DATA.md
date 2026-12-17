# The data we were given, and what we did with it

Everything here comes out of one evening's run of the old claims program, taken on 2026-12-01 for all three offices together: North Shore, South Shore and Harbor. Harbor had its own copy of the program until March 2025, when the two were put together, and you can see the seam in the files.

The portal does not clean the data and pretend it was never dirty. It reads the export as it is, fixes what can be fixed on the way in, keeps what can only be kept, and shows you every decision on one page (Data problems, or `P`). `./build` re-runs all of this from the files and prints the same list. This document is the reasoning behind that list.

Counts, as `./build` prints them: 24 people, 2,400 customers, 3,950 policies, 1,150 claims, 1,232 payments, 9,592 notes, 2,343 history rows, and 1 payment quarantined.

## Fixed on the way in

These problems existed in the export and no longer exist anywhere in the portal. They are listed here so nobody has to rediscover them.

**Three date formats in one export.** 119 claims, 155 payments and 711 policies were written as MM/DD/YYYY and the rest as YYYY-MM-DD. Every one is now stored as ISO YYYY-MM-DD. MM/DD/YYYY is the only reading that works: 785 of the slashed dates have a day above 12 in the second slot and none has one above 12 in the first. A date that could be either reading is a date the portal will not guess at.

**Amounts in dollars and in cents, row by row.** The old program wrote 851 of 1,150 claims and 803 of 1,233 payments in cents, the rest in dollars, and said which on the row. Reading a cents row as dollars overstates a claim a hundredfold. Everything is now an integer number of cents in the database and the unit column is gone; the portal never shows a float where money is concerned.

**The same payment entered twice.** P30429 and P30430 are the same payment: claim 23-0012, 2023-04-24, Quarry Road Construction, $1,248.23. The old program caught this one by hand and stopped the second (it is VOID in the export). The portal will not rely on a human again: every payment carries an idempotency key, and entering the same key twice returns the same payment rather than a second one.

**Money that came back, written as a minus.** 44 rows in payments.csv are money coming back to us — court restitution, another insurer, a salvage yard — totalling $-112,817.00. They are in the same file as the payments because the old program had nowhere else to put them. Paid totals are net of them, as the old monthly report was.

## Kept, and made visible

**A payment with no claim.** P30440 (claim 23-0062, Two Ladders Roofing, $1,284.60). Claim 23-0062 is not in the export at all: the 2023 numbering runs 0001 to 0107 with exactly one number missing, 0062. The money really went out, so it is not thrown away. It is quarantined: kept in the database, shown under Data problems with the reason, and counted in nothing — not in any claim's paid total, not in the report, because the report counts money on claims. The fix is to pull the claim sheet back out of the old program; until then it is visible, not swallowed.

**Payments stopped before they went out.** 25 payments are VOID. They are kept for the audit trail and counted as nothing.

**Payments waiting for a second signature.** 14 payments are HELD, all of them over the limit of the adjuster who entered them and all on DECIDED claims, the newest on 2026-12-01. None of them would take a claim past its policy limit. They are the first thing a supervisor sees, and a claim cannot close while one of its payments is waiting.

**Closed claims still holding money set aside.** 23 closed claims still carry a reserve, together $40,750.00. Closing a claim in the portal releases the reserve and writes it to the history, so it cannot happen again. The old rows are left as they were and badged, because rewriting history is not ours to do.

## Rules the portal enforces, and what the data shows

**Covered or not.** A claim is covered when the loss fell while the policy was active and the policy covers that kind of loss. 1,096 of 1,150 claims are covered; 54 are not, and none fails both halves: 26 name a loss kind outside the policy's covers list (22-0043 is GLS on a policy that covers LIA, for instance), and 28 have a loss date before the policy started or after it ended (21-0002 lost on 2021-01-08 on a policy that ran from 2021-01-11; 21-0023 lost on 2021-04-03 on a policy that ended 2021-02-13; eleven of these were reported after the policy had already ended, which is how a lapsed policy gets a claim written on it). The portal will not pay an uncovered claim: a payment against one is refused with the reason. Nobody has decided yet whether the old program picked the wrong policy or the wrong loss code, so the claims stay and the badge stays.

**Past the limit.** 6 claims have more issued money on them than the policy limit — 21-0084 has $26,413.40 against a $23,500.00 limit, for example. The old program let them through. The portal refuses any further payment on those claims until somebody reduces what is on them, and the claim carries a red badge.

**NEW with an adjuster.** 49 claims are at NEW — which the old program says means "nobody has started on it" — and already carry an adjuster. Reading it as "assigned but not started" is the only sensible one, so the portal keeps the status and shows the assignee.

**Nobody on it.** 26 claims are open and have no adjuster. In the old program that meant "the office's". They are at the top of the supervisor queue with a one-click way to hand the whole selection out.

**Somebody who has left.** Walt Fenner left on 2026-08-14 and still has 9 open claims, all of them overdue. The portal will not hand new work to a person who has left, and reassigning his files would change who is credited with them, so they are left where they are, badged, and put at the top of the supervisor's queue.

**Overdue.** The old program's rule, kept exactly: an open claim is overdue when nothing has happened on it for more than thirty days. Something happened when the claim was reported, when somebody wrote a note, and when a payment was entered or money came back. The morning list and the Numbers page both use it, and the list sorts by how long a claim has sat, not by when it was written.

## Noted, not wrong

- **Claims reported before their adjuster started.** 12 claims, all on avoss, who started 2026-10-05. The export has no assignment date, so this is work handed over, not work done by somebody who was not there. Left alone.
- **Claim numbers.** Year and sequence; the sequence has no gaps except 23-0062, the missing claim behind the orphan payment. The year in the number is the year the claim was reported, not the year of the loss, which is why 10 claims have a loss in the year before the number.
- **Claims with no estimate.** 202 of 1,150 have none, which the export says is normal until there is one. With no estimate the portal cannot check a payment against it, so it only checks the policy limit.
- **Open claims with nothing set aside.** 38 not-closed claims have a reserve of zero, 29 of them still at NEW. Nothing is wrong with the number; it means nobody has priced the file. The morning list sorts them to the bottom of the work, not the top.
- **Contact details.** 456 of 2,400 customers have no email address at all, so they can only be reached by post or phone. 28 email addresses and 46 phone numbers are shared by more than one customer, which for a lake community is usually one household. Nothing is merged: two people at one address are still two policies. Search treats a shared detail as a hit on both.

## What the export looked like

Kept here because the portal reads these files and somebody will want the column meanings again.

- **people.json** — everybody with a login. `login` is what the other files use; `role` is INTAKE, ADJUSTER, SUPERVISOR or AUDITOR; `team` is the office they work for, and a supervisor runs the one they are in; `pays_up_to_usd` is the most they may pay out in one payment without somebody else signing; `left` is their last day.
- **codes.json** — the short codes in the other files, and what they stand for.
- **customers.csv** — `customer` is the number on their letters; `born` is a year; `since` is when their first policy with us started.
- **policies.csv** — `policy` is the number on the card (customers usually give the last four digits); `office` is the office that looks after it and its claims; `covers` is the kinds of loss it pays for, as codes; `limit_usd` the most it pays for one claim, all payments together; `deductible_usd` what the customer pays themselves once for each claim; `premium_usd` for a year; `start`, `end` the first and last day it counts, no `end` meaning still running; `ended_because` if somebody filled it in.
- **claims.csv** — `claim` is year and number; `status` NEW, OPEN, DECIDED or CLOSED; `adjuster` empty until it is handed to somebody, until then it is the office's; `loss` a code; `place`, `what_happened` as intake took it down; `estimate` what it costs to put right, before the deductible, empty until there is one; `reserve` money set aside for what is still to be paid; `unit` what estimate and reserve are in.
- **payments.csv** — one line per payment; money that came back is in the same file with a minus; `status` ISSUED, HELD or VOID; `signed_by` the second signature where one was needed; `unit` what `amount` is in.
- **notes.csv** — what people wrote on a claim, oldest first.

## How the old monthly report counted

Kept because the portal's Numbers page is that report, computed live:

- **Open claims:** every claim that isn't CLOSED.
- **Set aside:** the reserves of the open claims.
- **Paid:** everything that went out, less everything that came back, on all claims, closed ones too. HELD and VOID didn't go out.
- **Overdue:** open claims on which nothing has happened for more than 30 days, counted back from the day the report is run.