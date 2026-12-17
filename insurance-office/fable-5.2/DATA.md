# What was wrong in the old data

Everything in `seed/` is in the portal: 24 people, 2,400 customers, 3,950 policies, 1,150 claims, 1,233 payments and 9,592 notes. `./build` counts them after loading and stops if a single row is missing.

Two rules were followed:

1. **Form was put right by the program.** Dates, units, capitals: there is only one right answer, so the portal has it.
2. **Facts were not.** Where the file says something that can't be right, the figure was kept, marked, and put in front of a person. Those are the **82 open questions** under *Old data* (supervisors see their own office, auditors see all). Settling one writes a name and a reason into the history.

Every row is also kept word for word as it came out. On any claim or customer page, choose **As it was in the old program**.

## Put right on the way in

| What | How many | What was done |
|---|---|---|
| **Harbor wrote dates the other way round.** `03/07/2025` instead of `2025-03-07`, in everything Harbor entered until the two copies were put together in March 2025. | 1,328 dates: 816 on policies, 357 on claims, 155 on payments | Read as month first. The first number is never over 12, the second is 785 times. 543 could be read both ways and follow the rest. After that no claim is reported before its loss or closed before it was reported. |
| **Money in two units.** Dollars until February 3, 2024, whole cents from February 5. A reader who misses it is wrong by a hundred times. | 299 claims and 430 payments in dollars, 851 and 803 in cents | Converted by the `unit` on each row, never by how big the number looks. Checked against the notes: every estimate and every payment is also written out in a note on its claim, and all of them agree. |
| **Names as `ESCOBAR, RUTH`.** | 8 | Shown as Ruth Escobar. |
| **Phone numbers as `555-418-5326`.** | 20 | Shown like the others, (555) 418-5326. Search finds either. |

## Left as it was, and put in front of somebody

| What | How many | What the portal does |
|---|---|---|
| **Customers on file twice.** Typing slips, initials, short names, capitals: *Cathy Jessup* and *Cathy Jesssup*, *Margaret* and *Peggy McKinnon*. Same phone and same year of birth. | 46 people with 92 numbers | Joined. Either number opens one page with all policies and claims, and search shows the person once. Both numbers stay. A supervisor confirms the pair or separates it. **Not** joined: five juniors at the same address as their namesake (*Louis Sheridan* and *Louis Sheridan Jr.*, born 28 years apart), and five pairs of different people with the same email. |
| **A payment for a claim that isn't there.** P30440, $1,284.60 to Two Ladders Roofing on May 16, 2023, for claim 23-0062. It is the only gap in the claim numbers. | 1 | Kept. The money went out, so it counts in what the company has paid. It counts for no adjuster and no office, because there is no claim to say whose it was. Dell Hutchins entered it, so Marian Oakes has the question. |
| **Paid past the policy's limit.** 21-0084, 22-0042, 24-0111, 25-0049 (closed), 26-0484, 26-0562 (open). | 6 claims, $13,956.40 too much | Figures kept. Marked on the claim and in the auditors' checks. Nothing more can go out on them. |
| **Paid although the policy hadn't started.** 21-0052 (loss 4 days before) and 22-0013 (6 days before). | 2 claims, $30,771.52 | Kept and marked. The portal would refuse both today. |
| **Two claims for what looks like one loss.** Same policy, same day, same kind. 26-0143 and 26-0267 even use the same words about the same dock, with two adjusters and two estimates; $2,850.00 has gone out on one of them. | 4 pairs | Both claims show a warning that names the other. Not merged: two different things can break on one day. |
| **Closed with money still set aside.** | 23 claims, $40,750.00 | Not counted as set aside, as in the old report. A supervisor releases them, one by one or all at once. From now on closing a claim releases what is left, and the history says so. |

## Not wrong, but somebody has to act on it

- **Walt Fenner left on August 14, 2026 and still has nine open claims**, with $63,900.00 set aside and nothing done since. They stay in his name, because who gets them is Marian's decision. They are at the top of her morning, with a button to hand them on together or spread them over the team. He can't sign in and can't be given a claim.
- **18 open claims aren't covered**, with $77,000.00 set aside: 9 happened before the policy started or after it ended, 9 are a kind of loss the policy doesn't pay for. Their next step is to tell the customer. Nothing can be paid on them.
- **26 claims belong to nobody yet.** Another 35 are with an adjuster who has never written a word on them.
- **14 payments are waiting for a second signature**, the oldest since November 13. They came over as waiting and are on the supervisors' morning pages.
- **The last four digits of a policy aren't unique.** 601 endings are shared, some by five policies. Search shows all of them, running ones first, with the name next to each.
- **Four times two payments went to the same payee on the same day and together passed the adjuster's own limit**, with no second signature: 22-0051, 24-0097, 25-0067 and 26-0070. The old rule looked at each payment by itself, so it was allowed. The auditors' checks list them. From now on the second one waits for a signature.
- **Promises in the notes became dates.** "Will look again Friday" or "In the diary for next week", when it is the last note on an open claim, is now a diary date, with the sentence quoted.

## How it is counted

The same way as the monthly report in `seed/README.md`, on the server and again in the pages; the Numbers page says so when the two agree.

- The old program was emptied on the evening of December 1, 2026, so the portal opens on the **morning of December 2**. The report counts back from December 1. No claim is on the edge that day, so counting from either day gives the same 92 overdue.
- *Overdue* counts from the last of: reported, a note, a payment entered, money back. Nothing else, so a corrected estimate doesn't make a claim look busy. In the portal, a note put on many claims at once doesn't count either.

| December 1, 2026 | Open | Set aside | Paid | Overdue |
|---|---|---|---|---|
| North Shore | 151 | $592,400.00 | $1,796,325.69 | 35 |
| South Shore | 186 | $791,500.00 | $1,752,259.05 | 37 |
| Harbor | 120 | $404,250.00 | $1,452,796.24 | 20 |
| Payment without a claim | | | $1,284.60 | |
| **Company** | **457** | **$1,788,150.00** | **$5,002,665.58** | **92** |
