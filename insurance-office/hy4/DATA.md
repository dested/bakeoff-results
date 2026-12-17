# What was wrong in the old data, and what we did about it

Import is `import.ts`: it reads `people.json`, `codes.json` and the five CSVs, normalises them, and writes `data/portal.db` (SQLite, via Bun). Every finding is also recorded in the `issues` table and shown under **Data health** with the action taken, so nothing here is only in a document. Counts: 24 people, 2,400 customers, 3,950 policies, 1,150 claims, 1,233 payment rows, 9,592 notes. No duplicate ids, no missing customer/policy/adjuster references, no impossible date order once the date format below is settled.

## 1. Two date formats, one of them ambiguous

985 rows use `MM/DD/YYYY` slashes (119 claim loss dates, 711 policy starts, 155 payment dates); the rest are ISO. Every slash row comes from Harbor, which had its own copy of the program until March 2025 (or from a Harbor adjuster entering a payment). 48 claim loss dates, 313 policy starts and 54 payment dates have both parts ≤ 12, so either reading is possible.

**Did:** normalised every date to `YYYY-MM-DD`. Chose **month/day/year**: with that reading, `loss ≤ reported ≤ closed` holds for all 1,150 claims and `start ≤ end` for all policies; day/month/year leaves 3 order violations and 106 unparsable values. That choice is what makes claims such as `21-0002` (loss `01/08/2021`, policy starts `01/11/2021`) genuinely outside the policy dates — a real finding, not a parsing artifact.

## 2. Money in two units, sometimes mixed on one claim

`estimate`/`reserve` are USD on 299 claims and whole cents on 851; payment `amount` is USD on 430 rows and cents on 803. 27 payments are in cents on an older USD claim (post-merge entries). The row's own `unit` is authoritative.

**Did:** every amount is stored as an integer number of cents using that row's unit; the portal only ever displays cents/dollars. The 27 mixed-unit payments are flagged as a finding. Nothing was multiplied twice.

## 3. One payment points at a claim that does not exist

`P30440` ($1,284.60, 2023-05-16, Two Ladders Roofing, entered by `dhutchins`) refers to claim `23-0062`; `claims.csv` goes from `23-0061` to `23-0063`.

**Did:** quarantined it in the `orphans` table and on the Data health page, with its payee, amount and date. Did **not** invent a claim or silently attach it to a neighbour. It is excluded from claim totals and from `/api/report`, which is why the auditor's paid total is 500,138,098 cents rather than 500,266,558.

## 4. Claims the policy does not cover (54)

28 losses happened outside the policy's start/end, and 26 are a kind of loss missing from the policy's `covers` list. Together 54 claims fail the coverage rule. Examples: `22-0043` (GLS on a LIA-only policy), `24-0102` (loss 2024-10-31, policy starts 2024-11-02), `26-0007` (FRZ on a HOME policy without FRZ).

**Did:** computed and stored `covered` and a plain-language reason for every claim, showed the reason on the claim page, and blocked any new payment on them (422). No coverage was quietly widened. Two of them — `21-0052` and `22-0013` — already have payments out from the old program (four rows, $30,771.52 in total). Those rows are kept in the history and in the numbers, flagged `legacy_uncovered_payment`; no further payment is possible.

## 5. Six claims already past their policy limit

`21-0084`, `22-0042`, `24-0111`, `25-0049`, `26-0484`, `26-0562` have net issued payments above `limit_usd` (e.g. `21-0084`: $26,413.40 against a $23,500 limit; `26-0562`: $22,453.40 against $19,500, still open).

**Did:** kept the rows so the totals add up, flagged `over_limit`, and the server refuses any payment where `paid + amount > limit`. No money was deleted or capped.

## 6. Rounding dust: five tiny negative balances

`21-0031`, `21-0071`, `23-0076`, `24-0045`, `24-0093` have recoveries exceeding payments by 19, 32, 33, 38 and 37 cents after the legacy import.

**Did:** kept the small negative net `paidCents` (the rule says paid *less what was recovered*) and flagged them, rather than clamping and breaking the sum. They are visible to auditors under Data health.

## 7. 25 voided payments and their replacements

25 `VOID` rows ("stopped before it went out") each have a later `ISSUED` row to the same payee for the same amount on the same claim.

**Did:** `VOID` is stored as `void` and excluded from paid totals; the replacement row is the one payment that counts. The pairs are recorded as corrected duplicates, not as double payments. Idempotency of *new* payments is a separate rule: `POST /api/claims/:id/payments` takes a `key`, and the same key always returns the same payment id and status.

## 8. 14 payments waiting for a second signature

All 14 `HELD` payments are on `DECIDED` claims, all exceed the entering adjuster's `pays_up_to_usd` (from $5,397.74 to $25,405.07), and none has `signed_by`.

**Did:** imported them as `waiting`, put them in the supervisor's **Signatures** queue, and made closure of those claims impossible until they are signed. Conversely, 234 issued payments do carry a supervisor's second signature; no payment above the enterer's limit went out unsigned, and nobody signed their own payment. That part needed no repair — the portal enforces the same rules on the server (including "nobody signs for their own payment" and the approver's own limit).

## 9. Nine claims left with somebody who has gone

`wfenner` (North Shore adjuster) left on 2026-08-14 but still owns 9 non-closed claims.

**Did:** returned them to the office pool (`adjuster = null`) and flagged `reassigned`, so they show up in "No owner" and a supervisor can hand them to somebody working today. The 26 `NEW` claims that never had an adjuster were left as they are — that is the normal office pool, not an error.

## 10. Customer records: blanks, old name style, shared contact details

456 customers have no email; 8 names are stored as `LAST, FIRST` in capitals (the Harbor style); some households share a phone number or an email address. 601 last-four-digit groups belong to more than one policy.

**Did:** did not invent contact details or merge customers. Original text is kept; a normalised lowercase search name is stored alongside it so `dahl` or `escobar, ruth` still finds the person. Last-four search returns every matching policy with the customer and product beside it, because "the last four" is not a unique key.

## 11. The deductible is once per claim

On most closed claims the issued payments add up to `estimate − deductible` exactly (580 of the 693 closed claims); the rest are partial payments, recoveries or claims where the estimate was below the deductible. Payments are therefore entered as what actually goes out, after the deductible has come off once.

**Did:** `POST /api/claims/:id/payments` takes `amountCents` with the deductible already taken off, and the server never subtracts it again — so a claim with several payments cannot be charged the deductible several times. The claim page shows the deductible once next to the policy, and the limit check uses the net of everything paid less everything recovered.

## 12. There was no history of field changes

The old program kept notes and payments but no log of who changed a status, reserve or assignment, from what to what.

**Did:** reconstructed 13,742 read-only history entries from the reported date, notes, payments and status changes, sorted by time. Every change made in the portal appends `{at, userId, field, from, to}` to the same table; there is no endpoint that edits or deletes it. `GET /api/claims/:id/history` is oldest first.

## How the numbers add up

With `AS_OF = 2026-12-01` (the day the files were taken out, so "overdue" counts back the way the old monthly report did), for everything an auditor can see:

| | |
|---|---|
| Open claims (not closed) | 457 |
| Reserves on those open claims | 178,815,000 cents ($1,788,150.00) |
| Everything issued, less everything recovered, on all claims | 500,138,098 cents ($5,001,380.98) |
| Overdue open claims (no activity for more than 30 days) | 92 |

"Something happened" means the claim was reported, a note was written, or a payment was entered or money came back — exactly the old report's definition, with the last such event stored per claim. Paid includes closed claims and excludes `HELD`, `VOID` and the quarantined orphan. Scoping is by `adjuster` for an adjuster, `office = team` for a supervisor, and everything for an auditor; the numbers page drills each figure into the same filtered list, so the buckets sum to the totals.

Every one of these findings is browsable in the portal at **Data health** (`GET /api/issues`), and each affected claim carries its flags on the claim page.
