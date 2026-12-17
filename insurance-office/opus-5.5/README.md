# Harbor & Pine, the claims portal

One place for everybody who works on claims: intake, adjusters, supervisors and auditors. It replaces the 2004 program and the spreadsheets. Everything that was in the old program is in it. [DATA.md](DATA.md) says what was wrong with that data and what was done about it.

```
./build              # once: packages, server, pages, and the data from seed/
./run --port 8080    # then open http://127.0.0.1:8080/
```

What people do is kept in `data/portal.db` and is still there after a restart. `./run --port 8080 --fresh` starts again from the first morning. It needs Node 22.13 or newer and, once built, no internet. Started a second time while the first is running, it works on its own copy of the first morning and says so at the bottom of every page.

The portal's day is **Wednesday, December 2, 2026**, the morning after the export, so that "overdue" means what it meant then. `--today 2026-12-07` moves it. For real use, start it each day with that day's date.

## Who to sign in as

There are no passwords. Type a few letters of a name and press Enter.

| | Who | Why them |
|---|---|---|
| Adjuster | **Grace Adeyemi** (`gadeyemi`) | 61 open claims, 18 of them overdue. Pays up to $10,000. |
| Adjuster | Hector Molina (`hmolina`) | Pays up to $2,500, so most payments need a second signature. |
| Supervisor | **Curtis Bellamy** (`cbellamy`) | Runs South Shore: 8 payments to sign, 8 claims nobody has. |
| Supervisor | Marian Oakes (`moakes`) | Runs North Shore, where Walt Fenner left 9 open claims behind. |
| Intake | **Kayla Simms** (`ksimms`) | Opens claims and hands them on. Never sees a payment. |
| Auditor | **Helen Strand** (`hstrand`) | Reads everything, changes nothing. |

## What to try first

1. **As Grace, look at My day.** Three claims that cannot wait, each with the reason and the last thing anybody wrote. Press `1` to open the first.
2. **Finish one.** On a claim, `D` decides, `P` pays, `C` closes, `N` writes a note, `U` adds a photo. The forms open beside the claim, not over it. Once it is decided, `T` has the letter to the customer. Try to pay more than $10,000.
3. **As Curtis, sign it.** The oldest payment is marked and Grace's is the last. `J` and `K` move the mark, `S` signs, `R` refuses with a reason, `Z` takes back a slip.
4. **Move work.** On Claims, filter to Grace (`F`, then type `grace` and press Enter), pick rows with `X` or Shift and the arrows, press `A`, and give the same number to each of the others. Undo is in the message at the bottom.
5. **Take a call as Kayla.** `O`, then half a name, "jessup boat", or the last four digits of the policy. Coverage is checked while you type, and a call you leave half-way is still there when you come back.
6. **Two windows, one claim.** Change the money set aside in both. The second one is told what the first one did, and chooses.
7. **Open Numbers** as Curtis or Helen and click any amount or count. The last line of the list adds up to it. A percentage opens the claims behind it.
8. **As Helen, follow one payment.** On Payments press `T`, type `45,000.00` and press Enter: who entered it, who signed, and whether it was in order.

`?` shows every key that works on the page you are on. The bar at the bottom shows the ones you need most.

## How it decides what comes first

Every open claim has one next step, worked out on the server from its facts: hand it on, make the first call, tell them it is not covered, get the estimate, decide, pay, close. Steps are put in order by what kind they are, how long nothing has happened, whether the customer was promised something or has asked, and how much money it is about. The reason is always written beside it. The weights are in `shared/rules.ts` and are my own judgment; your supervisors should look at them after the first week.

## Choices somebody should know about

- **Over a supervisor's limit, two supervisors sign.** An adjuster's payment of $60,000 needs Marian (up to $50,000) and one more. Otherwise nobody could pay a large claim, or one person could pay anything.
- **Reserves** go down with a payment when the form says so (it is ticked), also when that payment waits for a signature first, and go to zero when a claim closes. The plain API leaves them alone unless told.
- **An adjuster cannot turn "not covered" into "covered"** by correcting the date or the kind of loss. A supervisor has to make that correction. Intake can put right what it typed wrong, on the day the claim was opened.
- **More than the estimate** is a warning that has to be ticked, not a refusal, because estimates grow. The policy limit is a refusal.
- **Two people cannot pay the same bill.** If anybody paid on a claim while the form was open, the server stops the second payment and says what went out. This protects the pages. The plain API only knows its key.
- **Paying decides.** On the pages, a payment on a claim nobody has decided also records "we pay", and closing with money still owed, or before anybody has reached the customer, takes a reason. The plain API does neither.
- **The limit is for one payment**, as the old program had it, and that is how the plain API counts. The pages are stricter: when one adjuster's payments on a claim pass the limit together within a week, the last one needs a signature. The auditor's first page lists the old ones.
- **A payment can be taken back for one minute** by whoever sent or signed it. The message with Undo stays for 20 seconds of that. Everything the payment changed on the claim goes back too, and the history keeps both. After that, money only comes back as money that came back.
- **A customer who is waiting comes before everything.** Intake, or a colleague or supervisor in the claim's office, can tick that the customer is waiting for an answer. The claim stays at the top of the adjuster's day until the adjuster writes on it. A refused payment comes next, with the reason.
- **Work counts as something happening.** Deciding, entering the estimate, changing the money set aside, correcting a fact or adding a photo makes a claim no longer quiet, as a note does. Handing it on does not. The plain API changes nothing here, so the monthly report counts as it always did.
- **A payment counts in the month it went out.** For one that had to be signed, that is the day it was signed, so signing today never changes last month.
- **"Left a message" is not a first call.** Until somebody has reached the customer, the note form asks whether they have now. For the old notes the portal goes by the words, so it can be wrong.
- **Anybody signed in can read any claim**, because customers call whichever office they like. Changing one takes the right role and the right office. Intake sees neither payments nor the notes that talk about money, only who is working on it and when something last happened. The plain API gives intake the money set aside, as it was asked to, and somebody who watched that closely could guess at payments.
- **Versions.** A payment does not move the claim's version on, unless it changes the claim itself. The rules are checked against what is true at that moment in any case.
- **Policies and customers** can be added by intake and supervisors, since nobody is to open the old program again. A policy cannot start or end in the past.

## What is inside

One Node process with no packages at run time, and one SQLite file. The pages are Preact.

| | |
|---|---|
| `shared/rules.ts` | Coverage, what is owed, the next step. The rules in one place, used by the server and the pages. |
| `server/actions.ts` | Every change, with who may make it. |
| `server/schema.ts` | The tables. History, notes and settled payments cannot be rewritten, even by somebody who opens the file with another program, unless they take the guards out. Then the seals stop matching, and the auditor's first page says so. Somebody who has the file and knows how the seals are made could still forge them: a copy kept somewhere else is the only real proof. |
| `server/import.ts` | Reads `seed/` and writes down every repair. |
| `web/` | The pages. `web/lists.tsx` has the filters that both the lists and the numbers use. |
| `test/` | `npm test` after a build. The contract, the old data, most of the faults found on the way, and the pages in a real browser if Playwright's Chromium is there. |

`/?film=1` plays a morning by itself: real pages, real requests, on a copy of the first morning that is thrown away afterwards. Sound is off in normal use; the menu under your name turns it on, and has a dark theme.

## Unfinished

- **The old photos are not here.** The notes say "photos in the file", and the export had none. New ones can be dropped on a claim. They are kept for good: nobody can take one off again, not even one dropped on the wrong claim.
- **No email goes out by itself.** The letter about a decision is written for you, and it opens in your own mail program or prints. The portal does not know whether it was sent.
- **Nobody is told outside the portal.** An adjuster sees on My day that a payment was signed, but gets no message.
- **Payments are records.** Nothing is connected to a bank, as in the old program.
- **No passwords**, as asked. That is fine for trying it and not for using it: a signature is only worth something when nobody else can give it. Put it behind your own sign-in first. Until then it only listens on this computer.
- **One computer, one process.** Right for 24 people. A backup is a copy of `data/portal.db`, taken at a moment when nobody is saving. Nobody has set that up for you.
- **Pages catch up every 4 seconds**, not instantly.
- **It is made for a desk.** It works down to a small laptop and is readable on a phone, but nobody has done a day's work on one.
