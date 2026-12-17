# What was wrong in the old data

Everything in `seed/` is in the portal: 24 people, 2,400 customers, 3,950 policies, 1,150 claims, 1,233 payments and 9,592 notes. The build counts each file against what came in and stops if one row is missing. Nothing was thrown away. Where a value was changed, the claim or customer has a line in its history, signed "The import", with the value before and after. Dates and amounts were only read into one form, so they have no line each.

Supervisors and auditors see all of this in the portal under **Old data**: every case, what was done, and which ones still need a person. A supervisor writes there what they did about a case, and that goes into the history as well.

The tests in `test/data.test.mjs` check the counts and claims on this page against the files.

## Repaired

| What | How many | What was done |
|---|---|---|
| **Dates written two ways.** Harbor's own program wrote month/day/year until March 2025. | 1,328 dates, in policies, claims and payments | All are now year-month-day. The month comes first: the first number never goes over 12 and the second goes up to 31. As a second check, every customer's first policy then starts on exactly the day in their own `since`, which was never in the American form. |
| **Amounts in dollars and in cents.** The old program changed in February 2024. | 299 claims and 430 payments in dollars, 851 and 803 in cents. 27 payments are in a different unit than their claim. | Each amount was read by the unit in its own row and kept in whole cents. To be sure no unit was wrong, every estimate and every payment was compared with the figure its adjuster wrote in the notes. All agree, except the payment below that has no claim. |
| **Customers entered twice.** One has the name turned round in capitals, a typo, an initial or a nickname. | 46 pairs | The same phone and the same year of birth is one person. In all 46 the address agrees too. They are shown as one customer under the older number. The other number still finds them, their policies and claims keep their ids, and the second spelling is kept on the customer's page. |
| **Closed claims with money still set aside.** | 23 | Set to nothing, because there is nothing left to pay. The history shows what it was. No total changes: money set aside was only ever counted on open claims. |
| **Phone numbers written two ways.** | 20 | Written one way. |

## Not repaired, because a person has to decide

| What | How many | What the portal does |
|---|---|---|
| **A payment for a claim that is not there.** P30440, $1,284.60 to Two Ladders Roofing on May 16, 2023, names claim 23-0062. There is no such claim, and it is the only number missing in any year. Dell Hutchins entered it. | 1 | Kept as it is. The money went out, so it counts in what the company paid. It has no claim and so no office, so it is in no team's figures. This is why the company's paid total, $5,002,665.58, is $1,284.60 more than the three teams together. |
| **Paid past the policy limit.** 21-0084, 22-0042, 24-0111, 25-0049 (closed), 26-0484, 26-0562 (open). Between $1,352.40 and $3,326.40 too much. | 6 | Left as paid. On the two open ones nothing more can go out, and getting the money back is their next step, on the supervisor's list. |
| **Paid, but not covered.** 21-0052 and 22-0013: the loss was 4 and 6 days before the policy started. | 2 | Left as paid and marked. Worth a look: $30,771.52 in all. |
| **Open, but not covered.** In 9 the policy does not cover that kind of loss, in 6 the loss was before it started, in 3 after it ended. | 18 | Marked. The server refuses any payment on them, and telling the customer is their next step. If the customer has another policy that would have covered it, the claim says so (26-0074). |
| **Open claims with Walt Fenner**, who left on August 14, 2026. | 9 | Still with Walt, because the file says so. First on the supervisor's list to hand on. Walt cannot sign in. |
| **Claims that were never handed to anybody.** The oldest has waited since September 8. | 26 | On the supervisor's and intake's lists. |
| **Two claims for one loss, perhaps.** Same policy, same day, same kind of loss: 26-0143 and 26-0267, 26-0150 and 26-0217, 26-0158 and 26-0334, 26-0174 and 26-0224. | 4 pairs | Left as two, and each points to the other. All are from the storm of July 18. Some may be two different things that broke; if not, the deductible came off twice. |
| **One email for two customers** with the same last name and different phones, addresses and years of birth. | 5 pairs | Left as two people. |

## Looked wrong, and is right

- **Five pairs with the same name and address** are parents and children ("Jr.", 25 to 29 years apart). They were not put together.
- **25 stopped payments** have a twin that went out later for the same amount to the same payee. Stopped payments are in no total. No payment went out twice.
- **On five claims more came back than went out**, by 19 to 38 cents (21-0031, 21-0071, 23-0076, 24-0045, 24-0093). The other insurers paid in whole dollars, and the notes give the same figures. So the paid total of these claims is a few cents below zero.
- **85 payments on 37 claims** were each under the adjuster's limit, and over it together with others by the same adjuster in the same week. The rule is per payment, so none of them broke it. The auditor's first page lists them, because that is also how somebody would get around the rule.
- **Six notes have line breaks and quotation marks in them.** They are whole.
- Every payment over its adjuster's limit has a second signature, from somebody else and within that person's own limit. No claim was closed with a payment waiting. No date is in the future.

## What was read out of the notes

The old program had no diary, but people wrote one into their notes. When the last note on an open claim says when something should happen ("Told Rosa to expect a call within two days", "Will look again Friday"), that day is now on the claim: 33 claims, 9 of them promises to a customer. It only affects the order of work. The note itself is unchanged. "Wednesday" and "Thursday" visits were left alone, since the notes do not say whether they happened.

## How the totals are counted

As `seed/README.md` says the old monthly report counted them. The portal's first day is **December 2, 2026**, the morning after the export. Overdue is the same counted from December 1 or December 2.

| | Open | Set aside | Paid | Overdue |
|---|---:|---:|---:|---:|
| North Shore | 151 | $592,400.00 | $1,796,325.69 | 35 |
| South Shore | 186 | $791,500.00 | $1,752,259.05 | 37 |
| Harbor | 120 | $404,250.00 | $1,452,796.24 | 20 |
| No claim, so no office | | | $1,284.60 | |
| **Company** | **457** | **$1,788,150.00** | **$5,002,665.58** | **92** |

Writing a note, entering a payment and money coming back count as something happening, as they did before. So does work that has its own place here and used to be a note: deciding, entering the estimate, changing the money set aside, correcting the facts, adding a photo. Handing a claim on does not, or a claim nobody works on would look fresh. For the old claims nothing changes, so the figures above are the old program's.
