# What was wrong in the old data, and what was done about it

Everything in `seed/` is in the portal: 2,400 customer records, 3,950 policies, 1,150 claims, 1,233 payments, 9,592 notes and 24 people. No row was dropped, merged or given a different number.

The rule followed throughout:

- **A matter of format** (how a date or an amount was written) is put right at import.
- **A matter of fact or judgement** (money that shouldn't have gone out, a loss that may have been opened twice) is **left as recorded** and shown where somebody will act on it: on the claim, on the customer, on the **Data problems** page, and on the morning of whoever has to decide.

What is wrong with a claim is worked out from the claim as it stands (`server/findings.ts`), not noted once at import. So it also catches trouble that starts in the portal (a second claim opened for the same loss, a change of facts that leaves a paid claim uncovered), and it goes away when it is put right: the claim handed to somebody, the money released, the double closed. The import itself is in `server/importer.ts`.

## Put right at import

| Found | How many | What was done |
|---|---|---|
| Harbor's records write dates as month/day/year; everyone else writes year-month-day | 119 claims, 155 payments, 711 policies | Read as month/day/year (the second number goes up to 31, so there is no other reading) and stored as `YYYY-MM-DD`. |
| Amounts are in dollars in some rows and in cents in others. The `unit` column says which; the program changed over during 2024 | 1,654 rows in cents, 729 in dollars | Everything is stored in whole cents. Checked independently: every payment that a note mentions matches the converted amount to the cent, and on open claims the reserve equals estimate less deductible less paid. |
| Names typed `LAST, FIRST` in capitals | 8 | Shown as `First Last`. The name as filed is kept and shown on the customer page. |
| Phone numbers in two shapes | 20 in the short shape | All shown as `(555) 123-4567`. |
| Money and notes are in separate files with nothing saying which notes are about money | — | Notes that talk about payments or money coming back are marked, so intake (who never sees payments) doesn't read them in passing. This goes by the wording; see the limits below. |

## Left as recorded, and shown

| Found | How many | What was done |
|---|---|---|
| **The same person under two customer numbers** (same year of birth, phone and address; often a typo in the name, `ESCOBAR, RUTH`, a nickname, or an added initial) | 46 people | Linked, not merged. Both numbers and their policies stay; screens show one person with both records, and search finds either. 2,400 records are 2,354 people. |
| **The same loss opened twice** (same person, same day, same kind of loss) | 4 pairs | Both claims kept. Each warns about the other, and the morning list says "check before anything is paid". **26-0143 / 26-0267** is certainly a double: same words, two adjusters, one of whom has paid $2,850 while the other had approved $1,570.68 more. The other three (26-0150/0217, 26-0158/0334, 26-0174/0224) share policy, day and kind of loss but describe it differently: one loss with one deductible, or two. That is a person's call. |
| **Paid on a claim the policy did not cover** (loss days before cover began) | 2: 21-0052 $16,814.94, 22-0013 $13,956.58 | Kept as paid. Flagged; the server refuses any further payment. |
| **More came back than was ever paid**: the other side repaid a round figure (21-0031: paid $2,208.81, got back $2,209.00) | 5 closed claims, 19 to 38 cents each: 21-0031, 21-0071, 23-0076, 24-0045, 24-0093 | Kept as received, because the money did come in and the notes agree. The claim shows it, and "paid" on those claims is a few cents below zero, so the totals match the payment file. |
| **Paid past the policy limit** | 6, together $13,956.40 over: 21-0084, 22-0042, 24-0111, 25-0049, 26-0484, 26-0562 (the last two are still open) | Kept as paid. The claim shows the excess and nothing more can be paid. Worth recovering or explaining. |
| **A payment on a claim that doesn't exist**: P30440, $1,284.60 to Two Ladders Roofing, 16 May 2023, on claim 23-0062 (there is a gap in the numbering there, and the date is earlier than that number would have been issued) | 1 | Kept in the payment list marked "No such claim". **Not counted in "paid"**, which the old report counted claim by claim. Shown beside the total, so the two can be reconciled: $5,001,380.98 on claims + $1,284.60 = $5,002,665.58 in the payment file. |
| **Open claims still with an adjuster who has left** (Walt Fenner, 14 August) | 9 | First thing on Marian Oakes's morning, with one button that shares them evenly round the team. |
| **Money set aside on open claims the policy does not cover** | 18, $77,000 | Left, because releasing it is a decision. It is on the adjuster's list ("Not covered, yet $X is set aside"). It still counts in "set aside", as it did in the old report. |
| **Closed claims still showing money set aside** | 23, $40,750 | Left. It doesn't count in any total (totals are of open claims), and anyone who works the claim can release it. Closing a claim in the portal releases the reserve, so it can't happen again. |
| **Claims the policy did not cover** (outside the dates, or that kind of loss is not on it) | 28 and 26 | Shown as *Not covered*. Cover is worked out from the facts every time, never stored, and the server will not pay them. |
| **New claims nobody has been given** | 26 | Not a fault. They are on intake's "hand these on" list and the supervisor's morning. |
| **Payments waiting for a second signature** | 14, $134,633.02 | Carried over as waiting, on the supervisors' mornings. All 14 are on covered claims and inside their limits. |

## Checked and found sound

Every claim has a policy and every policy a customer. Claim and policy offices agree, and adjusters belong to the claim's office. No claim was closed before it was reported, or reported before the loss. Every payment over its author's limit that went out carries a second signature from a supervisor with a high enough limit, never the author's own. No payment was entered twice. No text was damaged on the way (accented names are intact and found without the accents).

## Worth knowing

- **The date.** The files were taken out on the evening of 1 December 2026, so the portal's clock starts on the morning of **2 December 2026** and runs from there. Overdue is counted the way the old report did it (nothing for more than 30 days: reported, a note, or a payment or recovery entered). No claim's last activity falls close enough to the line for the one day to change the count: it is 92, as of 1 December.
- **Premium.** The policies give one yearly premium and no history. "Losses against premium" earns that premium over the days each policy ran in the year; it is a good guide, not the accounts.
- **Missing e-mail addresses** (456) are shown as none. A name, phone, e-mail or address can be corrected on the customer page; the change is kept in the history, and the name as filed in 2004 is kept beside it.
- **Notes hidden from intake** are chosen by their wording. A new note that mentions money in other words would not be caught.
- **History** begins with the move. The old program did not record who changed what; what it did record (when a claim was reported and closed, who entered and signed each payment) is shown below the portal's own history and labelled as such.
