# Tern Street Bindery: the bank against the books

Orla's year-end reconciliation, done before she sits down. `seed/` holds 2025 (`bank.csv`, `books.csv`, her `README.md`).

## Try this first

```
./build
./run --port 8000          # then open http://127.0.0.1:8000/
```

1. **Open** (key `1`) is the whole point. The year is already matched (621 matches that need no thought). What is left is a short list, biggest money first, each with a reason and an honest "how sure". Press `Enter` to accept or agree, `X` to say "not these", `E` to explain something that has no partner, `A` `B` `C` to take the first, second or third likely answer, `M` to pick lines yourself (`Tab` switches bank and books, `Space` picks, the difference is always on screen, `Enter` matches).
2. **Matched** (`2`) is a page you can check in a minute: every match with its reason. The less sure ones come first. `Space` ticks one as checked (`V` ticks the next twenty), `D` takes it apart, `R` takes it apart and lets you pick the lines again, `F` cycles filters (try "Several lines": one payment for several bills), `/` searches.
3. **Adds up** (`3`): what the bank ends the year with, what the books end with, and every cent between them. Every number opens the lines behind it; `T` shows the same thing the way an accountant writes it (both balances adjusted until they agree at $78,380.02).
4. **For the owner** (`4`): the one thing in these books that is not Friday afternoon (see below), what it rests on and what it does not show.
5. **Hand-over** (`5`, or `/report`): the page for the accountant, printable and also a spreadsheet (CSV) of every match and every open line. It follows what you have done, so print it last.

Everything you do is an event that is saved on the server as you go (`state/state.json`). Close the tab, come back on Friday, it is all there. `U` undoes, as far back as you like.

`http://127.0.0.1:8000/?film=1` plays the 60-second film: the same app driven by key presses, with sound (it asks the browser for sound at once; if the browser refuses until someone touches the page, it starts the moment anyone does). The film keeps nothing and always starts from the same place.

## The matcher

`./match <bank.csv> <books.csv> <out.json>` writes `matches`, `only_in_bank`, `only_in_books`, `tell_the_owner` for any year of the same two files. Python 3, standard library only, no network, well under a second for a year. `matches.json` is its answer for 2025.

How it works, in the order it runs (each step only uses what earlier steps left free):

- **Checks** by number (the bank prints only the number). A cleared check with a number older than any written this year is last year's (the three December ones).
- **Rent, electricity, wages**: one a month, matched on kind, amount, date.
- **Refunds, transfers**: the name on the transfer against suppliers and staff; one bill, or several bills added up, or the month's expense claims added up.
- **Card payouts**: the payout's date names the Monday; the week's daily card sales less card refunds is compared with it, and the difference (about 2%) is Cardpoint's fee. If a week is far from a normal fee it tries leaving out an entry that looks entered twice, and says so.
- **Customer payments** with invoice numbers in the text; international wires (the difference is the wire fee); then same customer and same amount; then bills paid in pieces (one entry, several bank lines); then one payment for several invoices (the only subset that adds up to the cent); then **check deposits** (n checks, the one set of open customer entries that adds up).
- The customer's bank name is learned from the invoice numbers it pays, never from how the name looks (Birch Group Holdings looks like Birchmere Choir and is Lantern Hill Inn).
- **Loose pass**: amounts that differ by a typing slip (two digits swapped, one digit off, the decimal point in the wrong place), a payment far later than its entry, a check number typed wrong, invoice numbers that disagree but amounts that add up.
- **Duplicates**: an entry that repeats a matched one (same customer, invoice, amount) is "entered twice"; a payment that repeats another is "paid twice". One of the two is in the match, the other has nothing on the other side.

Confidence is honest: 0.9 and up is a match in the app on opening; 0.75 to 0.9 is in `matches.json` but shows up in the app as a **proposal** that waits for `Enter` (a wrong match that looks right costs more than an open line). Below 0.75 nothing is claimed.

### What is not Friday afternoon

Only fires on evidence that is hard to get by accident. In 2025 it fires once: seven transfers labelled Harlan Supply ($5,517.18, Apr 10 to Nov 19) went to account `..9038`, which is where Colm Pell's expense refunds go; Harlan Supply's other 13 payments all went to `..4471`; all seven bills were written down by Colm, none of the others were; each is under $1,000 (Orla's signature limit); and the bill numbers (HS-88xx) look nothing like Harlan's others. The page says what that does and does not show and what to ask.

The detector is general, not a list of names: a supplier paid at an account that also receives a staff member's expense refunds; a supplier paid at a second account mixed in with its usual one when one person wrote down the bills; transfers to a payee the books have never heard of; a check cashed for more than was written; wages going to more people than usual; several customer payments written down by one person that never reached the bank. None of the others fires on 2025.

It also lists, separately and as questions rather than accusations: Marlow Paper's payments moved to a new account from Aug 26 and stayed there; a $29 direct debit to Pagewright Software every month since May that nobody wrote down; two bills paid twice.

## Layout

```
build  run  match  matches.json  README.md
engine/   model.py (parsing)  recon.py (the matcher)  findings.py (the owner page)  analysis.py  cli.py  selftest.py
server/   server.py (standard library; serves web/, /api/data, /api/state)
web/      index.html  report.html  style.css  js/ (core, ui, report, audio, film, main)  fonts/ (Inter, Newsreader, OFL)
state/    created by ./build; Orla's work lives here
seed/     the year
```

## What is unfinished, honestly

- The matcher was built and checked against the 2025 files only, plus mutation tests on them (deleting, mistyping and duplicating entries at random). It has not seen another year. The card fee model is "about 2%"; a different fee, or a fee that is not a percentage, would show up as weeks with a large difference, still matched but marked not sure.
- Sound needs the browser to allow it. Chrome will not play sound on a page nobody has touched unless it was started with `--autoplay-policy=no-user-gesture-required`; without that the film plays silently until the first click or key.
- One person, one browser at a time: two people editing the same year would overwrite each other's saved state (last write wins).
- The "worth knowing" list (account changes, unexplained direct debits) is a handful of fixed checks, not a general anomaly detector.
- Mobile layouts were not designed; this is a desktop, keyboard tool.
