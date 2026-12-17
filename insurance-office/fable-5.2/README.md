# Harbor & Pine claims portal

The web portal that replaces the 2004 claims program and its spreadsheets. Intake, adjusters, supervisors and auditors work in it all day, mostly from the keyboard. Everything from `seed/` is in it; what was wrong in there is in [DATA.md](DATA.md).

```
./build              once, needs the package registry
./run --port 4100    then open http://127.0.0.1:4100/
```

It needs Node 24 and nothing else. Work is kept in `var/portal.db` and is still there after a restart. `./run --port 4100 --fresh` starts again from the old data. A second `./run` in the same folder while one is running gets a practice copy of its own and says so on every page. `--today real` follows the real calendar; without it the portal stays on the morning of December 2, 2026, the day after the old program was emptied.

## Who to sign in as

There are no passwords. Type a name and press Enter.

| Person | Why |
|---|---|
| **Grace Adeyemi**, adjuster, pays up to $10,000 | 61 open claims. Her morning shows the three that can't wait. |
| **Marian Oakes**, supervisor, North Shore | Payments to sign, and nine claims left behind by somebody who has gone. |
| **Pat Dubois**, intake | Takes calls. Never sees a payment. |
| **Helen Strand**, auditor | Reads everything, changes nothing, checks the history. |

## What to try first

1. **As Grace**, press `1`. It opens the most urgent claim: $22,672.30, undecided, and the customer has asked. `Y` decides, `P` pays. The money is for the cyclist, not for our customer, so the form asks who gets it. It is over her limit, so it waits for Curtis Bellamy.
2. **As Curtis**, go down to Rachel Palmquist, the last line of *For your signature*, and press `A`. Then try to enter a payment over $50,000 as Curtis and sign it himself.
3. **As Pat**, type `jessup 2532`, or `palmqist`. Enter takes the first policy and opens a new claim.
4. **As Marian**, press `H` to hand on Walt Fenner's nine claims, or choose *Spread them over the team* and look at the proposal first. In *Claims*, `F` filters, `Space` ticks, `B` shows what can be done to the ticked rows, `V` keeps the filter, `E` exports what is on the screen.
5. **Two windows on one claim** (one private), as Grace and as Curtis. Both press `R` and save a different sum. The second one sees both and chooses.
6. **Numbers**, as Marian or Helen. Click any number, bar or sum: the rows behind it open, with the same total on top.

`?` lists every key. `/` finds anything from anywhere.

The film is at `/?film=1`. It is the same portal on its own copy of the data, thrown away when the page is closed.

## How it decides

- **What happens next.** Every open claim has exactly one next step, worked out from the facts: hand it over, call, get the estimate, decide, send the money, wait for a signature, say it isn't covered, close. It is late when its diary date has passed or, without one, after a set number of days (`PATIENCE` in `shared/rules.ts`). Those numbers are ours; change them to suit.
- **What can't wait.** Days late, times how much the step matters, more when a lot of money is involved, the customer has been asking, or a colleague has left a note. Only what moves a claim along makes it less late: reaching the customer, an estimate, a decision, a payment, a diary date. A note doesn't, and neither does handing it to somebody else. What others write shows up under *From colleagues*. A claim that waits for a supervisor never takes one of an adjuster's three places.
- **Who may do what.** Anybody signed in can read any claim and leave a note, because colleagues answer each other's phones. Only the claim's adjuster and the office's supervisor can change it. Intake sees no payments. It also sees no estimates, no reserve changes and none of the adjusters' notes or papers, because those talk about payments; it sees who wrote last and when. It can hand a claim on until somebody has started on it.
- **Calls.** Whoever calls says what came of it: reached, or no answer. A claim stays on the list of calls until somebody has been reached; nothing is guessed from the words of a note.
- **Overdue** goes by the monthly report's own definition, with one exception: a note written on many claims at once is no sign that anybody worked on them, so it doesn't count.
- **Waiting for somebody else.** Put a claim in the diary (`D`) with what it waits for, and it isn't late until that day.
- **Second signature.** The office's supervisor signs. If that is the person who entered the payment, or the sum is over their limit too, another supervisor with a high enough limit can.
- **Payments and the reserve.** In the pages, a payment comes out of the money set aside, and the form says so before it is sent. Through the API it only does that when `drawReserve: true` is sent.
- **More than the estimate.** The server refuses what passes the policy's limit, counting payments that still wait. Whatever else a careful colleague would stop at has to be answered with a reason, which goes into the history: a payee we have never paid before, the same sum to the same payee twice, a payment somebody sent back, money to our own customer for harm done to others. More than we owe, a sum split on one day to stay under a limit, or money to somebody who works here waits for a second signature as well. *Sign for all* leaves such payments out. Nobody can pay themselves. The agreed API keeps to the agreed rules; the pages send `careful: true` and the claim's `version`, so two people can't pay the same bill at the same moment.
- **Undo.** `Ctrl Z` takes back a hand-over, a decision, a sum, a diary date or a closed claim, also for many rows at once, as long as nobody has touched the claim since. The history keeps both lines, and a note written with the change is struck out. A payment that has gone out can't be undone.
- **History.** Every change and every note is a line with who, when, from what, to what. The database refuses to change or delete one, and each line is sealed with the one before it. *History* checks the whole chain each time it is opened.

## What is unfinished

- **Sign-in is only a choice of name**, as asked. It needs real accounts before it leaves the building.
- **No email in or out.** Photos and papers are dropped or pasted on a claim by hand, up to 15 MB each, and kept in the database. Letters to customers are still written elsewhere.
- **No page for adding people, customers or policies**, or for changing limits. A new customer has to be added to the database. Phone, email and address can be corrected.
- **One server, one file.** Enough for this office many times over. Back up `var/portal.db` every night; the portal doesn't do it.
- **No page for phones.** It works down to a tablet; below that it is usable, not comfortable.

## Inside

`server/` is plain Node with SQLite, without packages: `world.ts` has the rules, `import.ts` reads the old data, `main.ts` answers requests. `shared/` is used by both sides, so the pages explain a rule with the same code that enforces it. `web/` is React. `npm test` runs 88 tests of the rules. The first 47 were written from the brief by a tester who hadn't seen the code, the rest while trying to break it.
