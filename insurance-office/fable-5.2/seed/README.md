# What is in here

Everything in the claims program, taken out on the evening of 2026-12-01. I ran it once, for all three offices together. One file for each table, with the names of the columns in the first line. Text is UTF-8.

The offices are North Shore, South Shore and Harbor. Harbor had its own copy of the program until March 2025, when the two were put together.

## people.json

Everybody with a login. `login` is what the other files use. `role` is INTAKE, ADJUSTER, SUPERVISOR or AUDITOR. `team` is the office they work for; a supervisor runs the one they are in. `pays_up_to_usd` is the most they may pay out in one payment without somebody else signing. `left` is their last day.

## codes.json

The short codes in the other files, and what they stand for.

## customers.csv

`customer` is the number on their letters. `born` is a year. `since` is when their first policy with us started.

## policies.csv

| Column | |
|---|---|
| `policy` | The number on the card. Customers usually give the last four digits. |
| `customer` | Whose it is. |
| `office` | The office that looks after it, and after its claims. |
| `product`, `insured` | What kind, and what exactly. |
| `covers` | The kinds of loss it pays for, as codes. |
| `limit_usd` | The most it pays for one claim, all payments together. |
| `deductible_usd` | What the customer pays themselves, once for each claim. |
| `premium_usd` | For a year. |
| `start`, `end` | First and last day it counts. No `end` means it is still running. |
| `ended_because` | If somebody filled it in. |

## claims.csv

| Column | |
|---|---|
| `claim` | Year and number. |
| `policy`, `office` | |
| `status` | NEW, OPEN, DECIDED or CLOSED. |
| `adjuster` | Who has it. Empty until it is handed to somebody; until then it is the office's. |
| `loss` | What kind, as a code. |
| `loss_date`, `reported`, `closed` | |
| `place`, `what_happened` | As intake took it down. |
| `estimate` | What it costs to put right, before the deductible. Empty until there is one. |
| `reserve` | Money set aside for what is still to be paid. |
| `unit` | What `estimate` and `reserve` are in: USD or CENTS. |

## payments.csv

One line for each payment. Money that came back to us, from another insurer or a court or a salvage yard, is in the same file with a minus.

`status` is ISSUED, HELD (waiting for a second signature) or VOID (stopped before it went out). `unit` is what `amount` is in. `signed_by` is the second signature, where one was needed.

## notes.csv

What people wrote on a claim, oldest first.

## The monthly report

For whoever has to make it again, this is how the old one counted:

- **Open claims:** every claim that isn't CLOSED.
- **Set aside:** the reserves of the open claims.
- **Paid:** everything that went out, less everything that came back, on all claims, closed ones too. HELD and VOID didn't go out.
- **Overdue:** open claims on which nothing has happened for more than 30 days. Something happened when the claim was reported, when somebody wrote a note, and when a payment was entered or money came back. It counted back from the day it was run, so for these files that is 2026-12-01.
