# The old data, and what was done with it

`seed/` is what came out of the claims program on the evening of 2026-12-01:
24 people, 2,400 customers, 3,950 policies, 1,150 claims, 1,233 payments and
9,592 notes. It is read by `server/import.mjs` into `data/harbor-pine.db` every
time the seed files change.

Nothing in it was thrown away and nothing was quietly tidied. This is what was
wrong with it, what the portal does about each thing, and where the numbers
in the reports come from.

---

## 1. Getting it in

The old program wrote the same thing several ways. Everything was normalised
once, on the way in, and the portal only ever sees the tidy version.

| What | What came | What it is now |
|---|---|---|
| Dates | `2023-07-10` in most files, `07/17/2023` in 119 claims and 155 payments | `YYYY-MM-DD`, always |
| Money on a claim | 851 rows in dollars, 299 in cents (the `unit` column) | whole cents, everywhere, in the database and in the API |
| Money on a payment | 803 rows in cents, 430 in dollars | whole cents |
| Claim status | `NEW`, `OPEN`, `DECIDED`, `CLOSED` | `new`, `open`, `decided`, `closed` |
| Payment status | `ISSUED`, `HELD`, `VOID` | `paid`, `waiting`, `void` |
| Money that came back | negative amounts in the same file | negative amounts in the same file, and counted as money in |
| A person's signing limit | `pays_up_to_usd` | `pays_up_to_cents` |
| Loss and product codes | `STM`, `WTH`, `COL`… | the same codes, with their names from `seed/codes.json` shown beside them |

Notes keep the time they were written; claims, payments and policies keep the
day. The time is only used to put the timeline in order.

## 2. What was wrong with the records themselves

Each of these is found by the import, written to the `flags` table, shown on
**Data** (auditors and supervisors), shown on the claim it belongs to, and
counted here. 340 flags over 1,150 claims.

### 70 — the claim sits with somebody who has left the company
`wfenner` (Walt Fenner) left on 2026-08-14 and still has 70 claims in his
name. Nothing was reassigned: the claim history says who had it, and the
portal says the claim needs a new adjuster. A supervisor can hand each one on
from the claims list, in bulk, or from the claim page.

### 64 — more has been paid out than is set aside
The claim is still open, money has gone out on it, but the reserve is lower
than what has already been paid. The old program let the reserve drift. The
number is shown on the claim (set aside against paid), and the claim is in
**Reports** under *what needs attention*. New payments are still allowed; the
reserve is a number a person has to keep right, not a rule.

### 54 — the loss is not covered by the policy
26 losses are a kind of loss the policy does not pay for (glass on a policy
without glass, for instance), 17 happened before the policy started, and 11
happened after the policy had ended. Coverage is worked out from the policy
every time the seed is read: the loss code has to be on the policy's `covers`
list **and** the loss date has to be inside the policy's dates. The reason is
written on the claim in words, and **no payment can be made on an uncovered
claim** — the server refuses it.

### 49 — marked *new*, but somebody already has it
The claim is still sitting in the intake queue with an adjuster's name on it.
It is in the adjuster's list and in the queue as well.

### 26 — nobody has picked it up
No adjuster. These belong to the office, and a supervisor can hand them out.

### 25 — a payment was stopped before it went out
`VOID` payments: the bank sent it back, the wrong account number, the repairer
went away. The money never left, so it is not in any total, but it stays on the
claim, because "we tried to pay this and it bounced" is part of the story.

### 23 — closed with money still set aside
The claim is finished and there is still a reserve sitting on it. Shown so it
can be released.

### 14 — waiting for a second signature
`HELD` payments. **Every one of them is over the limit of the person who
entered it** — $5,397.74 to $25,405.07 — so the old program was holding these
correctly. They are in **Payments** for the supervisors, they are not in the
paid figures, and a claim with one of them cannot be closed. No payment in the
ledger went out over somebody's own limit without a signature: the old program
got that right.

### 7 — money coming back, handled on its own
Seven recoveries (money received back, $2,788.00 to $8,065.00) were entered by
one person with no second signature. The limit is about paying **out**, so
nothing was broken; it is noted so that nobody is surprised, and no rule is
made up about it.

### 6 — paid more than the policy limit
`21-0084` ($26,413.40 on a $23,500 limit), `22-0042`, `24-0111`, `25-0049`,
`26-0484` and `26-0562`. The old program let these through. They are flagged,
the claim says how much was paid over the limit, and **no further payment can
go out on them** — the server checks the limit before every payment, including
the waiting ones, which are reserved against it.

### 1 — a payment for a claim that is not in the file
`P30440`: $1,284.60 to Two Ladders Roofing on 2023-05-16, entered by
`dhutchins`, for claim **23-0062**. There is no claim 23-0062 in the export —
the claim record was lost, the payment went out.

What was done: the payment is kept (the money did go out) and flagged as an
orphan. It is **not** in any claim, and it is **not** in the money totals,
because the totals are counted claim by claim — an adjuster's own claims, a
supervisor's team, everything for an auditor — and this payment belongs to no
claim that anybody can see. If it were counted, the "paid" figure would not
add up to anything that could be opened and looked at. It is worth $1,284.60
of the difference between the ledger and the claims, and it is called out here
and on **Data** rather than being hidden.

### 1 — the same payment twice
Claim `23-0012`, Quarry Road Construction, $1,248.23, 2023-04-24: two
payments with the same signature, both issued, both in the ledger.

What was done: both are kept and flagged, because both went out and the money
is gone. From now on the portal cannot do this again: `POST
/api/claims/:id/payments` takes a `key`, and the same key gives the same
payment — sent twice, paid once.

## 3. What the old program never kept, and what we did instead

**There was no audit trail.** The program kept claims, notes and payments, and
nothing else. The brief asks for history that can be trusted, so the history
is put back together from what the old records do say:

- the day the claim was reported (with the first person who wrote on it),
- every note, as it was written, with its author,
- every payment: entered, then approved by whoever signed it,
- the closing of a claim.

That is 12,897 rows over the 1,150 claims — 9,592 of them notes, 1,462 of them
payments, 1,843 of them changes. **This is a reconstruction, not a record.**
The dates are right and the order is right; the times of day are invented
(09:00 for an opening, noon for a payment, 16:00 for a closing), because the
old program only kept the day.

From the day the portal starts, history is the real thing: every change is
written as it happens, with the person, the field, the old value and the new
one, and **nobody can edit it** — the database refuses an update or a delete
on the history table, and there is no API that touches it.

## 4. The day the business is run on

`seed/README.md` says the old monthly report counted overdue claims back from
the day it was run: **2026-12-01**, the day the export was taken. The portal
uses that day as "today", so the numbers are the numbers the old report
would have produced, and the top bar says *Today 1 December* so nobody is
misled.

It is stored once, in `meta.business_date`, and it is used for:

- the overdue count (an open claim with nothing for more than 30 days),
- every "days old", "days since" and ageing band in the lists and the reports,
- the date on a note written today, a payment made today and a change made
  today.

Changing it changes the whole portal's clock, which is the point: it is one
number, not thirty.

## 5. The numbers

With the business day at 2026-12-01, for everybody (an auditor):

| | |
|---|---|
| Open claims (anything not closed) | **457** |
| Set aside on those claims | **$1,788,150.00** |
| Paid out, less money recovered, on all claims | **$5,001,380.98** |
| Overdue (open, nothing for 30 days) | **92** |

How they are counted, following `seed/README.md`:

- **Open claims** — every claim that is not `closed`.
- **Set aside** — the reserves of the open claims.
- **Paid** — everything with status *issued*, less everything that came back
  (negative amounts, 44 of them, $112,817.00 in recoveries), on all claims,
  closed ones too. *Held* and *void* payments never went out and are not
  counted. The orphan payment of §2 is not counted either, and the $1,284.60
  difference is the one honest gap between the ledger and the claims.
- **Overdue** — an open claim with no note, no payment and no change since it
  was reported, for more than 30 days.

An adjuster gets the same four numbers for their own claims, a supervisor for
their team, an auditor for everything. Intake is refused.

## 6. The rules, and what the old data says about them

The rules are on the server, not in the browser. The old data is what showed
why they are needed:

| Rule | What the old data shows |
|---|---|
| A claim is covered only if the loss type is on the policy **and** the loss happened while the policy was running | 54 claims that would have been paid outside cover |
| The deductible comes off once per claim | claims with an estimate and a deductible where nothing had been paid yet; the portal works out the payable amount for the adjuster and marks the deductible as taken off on the first payment |
| Everything paid on a claim, less what was recovered, cannot pass the policy limit | 6 claims over the limit |
| Nobody pays over their own limit without a second signature | 14 payments held for a signature, every one of them over the limit of the person who entered it |
| Nobody signs for their own payment | no payment in the ledger was signed by the person who entered it: `signed_by` is either empty or somebody else |
| The same payment sent twice is paid once | the duplicate on claim `23-0012` |
| A claim cannot close with a payment still waiting | 14 claims have a payment waiting on them |

## 7. Still wrong, on purpose

- **The six claims over the policy limit are still there.** They are history:
  the money went out. The portal stops it happening again and shows it
  plainly, but it does not pretend the old money was not spent.
- **The claims of Walt Fenner still carry his name**, because that is the
  history of who had the claim. They are flagged, and a supervisor can move
  them on.
- **Both halves of the duplicate payment are in the ledger.** Neither can be
  deleted from here — one of them was money the repairer really received.
- **The times on the rebuilt history are invented**, as described in §3.
- **Nothing was written back to the old program.** There is no export of
  changes for it. The only way back out of here is the CSV export of the claims
  list and the reports.
