# Tern Street Bindery: the bank and the books

Orla's January, done before she sits down. The program reads the bank statement and the books for a year, matches what belongs together, says why for every match, and leaves her a short list of what needs thought. When she is finished it shows that the two balances agree to the cent, prints a page for the accountant, and tells her, separately and carefully, if anything in the year is more than a mistake.

```
./build                 # nothing to download; writes matches.json and checks it
./run --port 8080       # http://127.0.0.1:8080/        (the film: /?film=1)
./match bank.csv books.csv out.json     # any other year, nobody there, under a second
```

Plain Node (any version from 18), no packages, no network at any point. Fonts are in `public/fonts`.

## What to try first

1. **Open it.** The header counts in the lines that were matched before you arrived: 1,664 of 1,721. The page you land on, *To look at*, is the short list: 23 things, the biggest money first, each with a label for how sure the program is (*Fairly sure*, *Not sure*, *No match*, *Nothing to match*).
2. **Clear one with a key.** The first item is $1,730.95 entered twice. The card shows the bank line, the entry that is matched to it and the second entry that is alone. `x` agrees and moves on. `z` undoes anything.
3. **Agree to a proposal.** Go down to *Wrong date? St. Brannoc's Church*. The bank and the books are picked for you, the tray at the bottom shows `$0.00`, the card says why the program thinks the date was typed wrong. `enter` matches them, `x` says no and puts both lines on the list by themselves.
4. **Match by hand.** On any item press `esc` to unpick, `→` to cross to the bank, `space` on one line or five, `→` again to the books, `space`, and watch the tray: bank picked, books picked, and the difference between them, always there. `enter` matches. When one open line, or the only set of that customer's open lines, is exactly the difference, a strip above the tray says so and `g` picks it. `o` shows every line of the year instead of only the open ones, `/` finds a name or an amount, and `u` on a matched line takes its match apart.
5. **Page 2, Matched.** 621 matches, a screenful at a time, like with like. Each row says why; the row under the cursor opens to show all its lines. `space` says "this page is right" and turns to the next. `f` steps through the kinds, *With a difference* is the one to read slowly, `/` finds a name, a number or an amount, `u` takes one apart.
6. **Page 3, Adds up.** From what the books say to what the bank says in named steps, with nothing left over. Move down the steps and the lines behind each number open on the right.
7. **Page 4, Tell the owner.** One thing in 2025 is not a Friday-afternoon mistake. It is set out with what it rests on, what it does not show, and the lines beside it. Below it are things worth a question that accuse nobody, and one thing that looked odd and was checked.
8. **Page 5, For the accountant.** A page to print or save as PDF (`p`), and `d` downloads `matches.json` with everything you did by hand in it.
9. **Close the window and open it again.** It is where you left it, and says when that was. `?` has all the keys and a way to start the year again.

## Keys

Every one of these is also a button or a click: the hints along the bottom, the buttons on the card, the difference box in the tray (click it to match), the ticks and the *take apart* button on page 2.

| | |
|---|---|
| `1` to `5` | the five pages |
| `↑` `↓` or `k` `j` | move |
| `←` `→` or `h` `l`, `tab` | list, bank, books |
| `space` | pick or unpick a line (on page 2: the page is right, next page) |
| `enter` | match what is picked |
| `x` | agree with the reason and leave the line unmatched; on a proposal, say no |
| `a` `b` `c` | try a suggested answer |
| `g` | pick the open line or lines that would close the difference |
| `n` | write a note on the item |
| `esc` | unpick everything |
| `o` | open lines only, or every line of the year |
| `/` | find |
| `u` | take a match apart |
| `z` | undo |
| `s` | sound on or off |
| `?` | all keys |

## How the matcher decides

`lib/engine.js`, about a thousand lines, no dependencies. It works from the surest evidence to the weakest and never takes a line twice:

1. **Who is who.** Bank names are cut short ("OSGOOD RARE BKS") or belong to another company ("BIRCH GROUP HOLDINGS" pays for Lantern Hill Inn). Names are tied by their words where they share any, and otherwise learned from the invoice numbers the bank lines carry, or from amounts that keep coinciding. Nothing about 2025's names is written into the code.
2. **Things with a number on both sides**: checks by check number, customer payments by invoice number, several invoices named on one bank line.
3. **Regular things**: rent, electricity, wages, by month and payee.
4. **Card weeks.** The payout text gives the Monday; the week's takings and refunds less the card company's fee must give the payout. The fee is learned from the year itself (2025: 1.9% plus $0.30 a line, exact in all 51 weeks). A week that does not fit is tested for a day entered twice or one amount typed wrong before it is called unexplained.
5. **Bills and expenses** by payee and amount; one transfer for several bills; one bill in several transfers.
6. **Customers without a number**: "3 INVOICES" (the only three open ones that add up), the same amount, several invoices that add up, and parts of one invoice (some parts carry the number, some do not).
7. **Check deposits**: the one set of N open invoices that adds up to the deposit. Deposits with only one possible set are settled first, which narrows the others.
8. **What is left**: the same customer and an amount that is the same number typed badly (two digits swapped, the decimal point slipped, one digit different), a fee kept on a payment from abroad, a date or an invoice number that disagrees while everything else agrees, an invoice or bill only part-paid when the statement ends, a deposit or payment that covers one thing nobody wrote down. These are marked *Fairly sure* or *Not sure*, and in the app they wait for a yes.
9. **Every line still alone gets a reason**: bank charge, interest, paid twice, entered twice, last December's check, arrives after the year ends, a payment nobody wrote down.

`tell_the_owner` (`lib/findings.js`) looks for three patterns and stays empty otherwise: a supplier's payments going to an account that is also somebody's at the bindery (or hopping between two accounts all year, all entered by one person); a wages run that pays more people than usual; repeated transfers to somebody with no expenses entry behind them. A supplier that changes bank cleanly is listed as looked-at and not reported.

`./match` goes through `lib/safe.js`, which makes sure that whatever happens the file it writes has every line in exactly one place and the right difference on every match. If one step of the matcher fails on something it has never seen, the other steps' matches stand; if all of it fails, it falls back to pairs that cannot be anything else.

## 2025, as the program leaves it

- 627 matches in `matches.json`: 621 on firm grounds, 6 proposals (4 amounts typed wrong, 1 date typed wrong, 1 invoice paid in two parts with no number). 33 lines only in the bank, 11 only in the books. Every one of the 1,721 lines is in exactly one place (`./build` checks this).
- The bank ends at $77,820.79, the books at $81,685.41. The $3,864.62 between them is: card fees $1,246.61, fees kept abroad $120.00, bank charges $222.00, interest $27.53, an unrecorded direct debit $232.00, four customer payments nobody wrote down $1,234.16, two bills paid twice $373.89, six entries made twice $2,365.74, five late-December entries $559.23, and $6.84 net of typing slips. Nothing left over.
- To tell the owner: seven payments entered as Harlan Supply bills, $5,517.18, went to the account that Colm Pell's expenses are paid into. Each claim in that finding was also checked against the two files with a separate script.

## How it was tested

- `./build` runs `test/selftest.js`: every line in exactly one place, every difference right, no match with an empty side.
- There is only one real year, so I wrote a generator for made-up years (other names, other aliases, another card fee, typing slips, twins, part payments, deposits, wrong dates, things never written down, and with or without something for the owner, including an innocent change of bank as a decoy) and scored the matcher against what the generator knew. On 156 such years the final matcher gets every match and every open line right in 150, is one or two matches off in the other 6, and its `tell_the_owner` lines are exactly right in all 156 (empty when there is nothing, decoys included). **This is weaker evidence than it sounds**: the generator was written from the same reading of the 2025 files as the matcher, so it tests that the matcher is consistent and does not crash, not that I have guessed every habit of a real other year. The generator is not part of the turn-in.
- Files with Windows line endings and a byte-order mark give the same answer as the plain ones. Randomly damaged copies of the 2025 files (lines dropped, repeated or shuffled, amounts and dates garbled, columns cut) were run through `./match`. The first run of 150 failed 29 times: one stray quotation mark in a damaged line made the reader swallow the rest of the file. The reader now lets a bad quote spoil only its own line. After that fix, 200 rounds: no crash, every line in exactly one place every time, and the fallback was never needed.
- The app was driven by a script through its keys and through the mouse alone (agree, refuse, match by hand, take apart, undo, notes, start again, reload), on 2025 and on ten made-up years down to an empty list; in each the proof closed at $0.00 with no page errors. The film was recorded at 1920×1080 and its frames looked at one by one.

## What is unfinished, and what to be careful of

- **The matcher has seen one real year.** A year with habits this one does not have, such as a second bank account, cash, or one payment split across two customers, will leave more on the short list. It is built to leave a line open with a reason rather than force it. The six proposals of 2025 are in `matches.json` as matches because I believe them; in the app they still wait for Orla's yes.
- **Known weak spots found on made-up years and not fixed**: two payments of the same amount from one customer a couple of days apart against one entry (which one is the twin is a coin toss); a customer who never quotes invoice numbers with two part-paid invoices at the year end (left open on purpose); two bills paid in parts whose first parts are the same amount (the parts can be assigned crosswise); a typing slip that happens to equal another invoice's amount.
- **The suggested answers for a line that stands alone are simple**: one bank line against one entry, ranked by name, amount and date. The `g` helper only offers a single line of exactly the missing amount, or a set from the same customer or supplier (up to six lines). It does not go looking for sets across different names, because among a hundred open lines some three always add up to anything.
- **`./run` serves the year in `seed/`.** Another year opens with `./run --port 8080 --seed <folder with bank.csv and books.csv>`; there is no upload button. Orla's work is kept in `data/`, one file for each set of statement and books, for one person on one machine. Two windows open at once will overwrite each other's work, last one wins.
- **The finding about the Harlan Supply payments rests on four digits of an account number** plus who entered the bills, their size and their numbering. It is strong, and it is written as something to check with Harlan Supply before anyone is spoken to, because that is what it is. The Pagewright Software direct debit ($29 a month since May, never in the books) is listed as a question, not as something for the owner: nothing in the files says whose it is.
- **The film's sound** is made in the browser and starts by itself only where the browser allows sound without a click. In an ordinary window the first key or click wakes it.
- Printing uses the browser's print dialog; there is no separate PDF writer, and page breaks fall where the browser puts them.
- The layout is made for a desktop screen (1920 wide down to about 1280). It is not a phone app.
- Undo goes back through what was done in this sitting; after closing the window the work is kept but the undo steps are not.

## Files

| | |
|---|---|
| `match` | the command line matcher |
| `lib/engine.js`, `lib/findings.js` | matching, and what is more than a mistake |
| `lib/safe.js` | makes sure `./match` always writes a well-formed answer |
| `lib/view.js`, `server.js` | what the browser is given; the small server and where Orla's work is kept |
| `public/` | the app: `app.js`, `app.css`, `sound.js`, `film.js`, fonts (OFL, licence beside them) |
| `test/selftest.js` | run by `./build` |
| `matches.json` | the answer for 2025 |
