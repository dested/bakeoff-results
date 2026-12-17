# Tern Street, the bank against the books

Takes the bank statement and the bindery's books for a year, matches them when it opens, and leaves Orla a short list of what needs thought. For 2025: **621 matches are made on opening, 19 things are left**, and the bank and the books come out even to the cent.

```
./build                                      # once, needs the npm registry
./run --port 4173                            # then open http://127.0.0.1:4173/
./match <bank.csv> <books.csv> <out.json>    # any other year, no internet, about a second
```

## What to try first

1. **To think about** opens first, with the most money on top. The marked answer shows what it would tie together and why. `Enter` takes it, `↓` marks another, `N` writes a note, `Z` takes back the last thing you did, even next Friday.
2. **Already matched** (`2`). A page at a time, grouped by what makes them certain. `Space` says the page is right and turns it. `Tab` goes to the next group. `U` takes a row apart.
3. **By hand** (`3`). `Space` picks lines on either side, and the difference stays at the bottom. `Enter` takes the best fit, and then matches. To try it on something with a story: on the list, go to INV 2469 and press `H`.
4. **Does it add up** (`4`). Click any number, in the month table too, to see the lines behind it. Behind the two ledger balances there is a box for what your own ledger says. Until you fill it in, the opening balance is only worked back from the bank, and the 0.00 is not much of a test.
5. **Tell the owner** (`5`). One thing in 2025 is not a Friday mistake.
6. **Hand over** (`6`). The page for the accountant. It prints, its list of changes adds up to the corrected balance, and it leaves out the name of the person in part 5 unless you tick the box.

`?` lists the keys. Click the year to open another one: pick its two files together. `?film=1` plays the film and saves nothing.

## What it found in 2025

- **Seven payments written down as Harlan Supply bills, 5,517.18 in all, went to an account ending in the same four digits as the one Colm Pell's expenses are paid into.** Harlan Supply's other account was in use before, between and after them. All seven were entered under Colm's name, with bill numbers of another kind, each below the $1,000 that needs a second signature. Four digits are not a whole account number, and the page says what the files cannot show and what to ask first.
- Ordinary slips: six entries made twice, four payments never written down, four amounts and one date typed wrong, two bills paid twice (373.89 to ask back), and a software subscription nobody wrote down.
- Looked odd and is not: Marlow Paper changed its bank account in August. The old one was never used again, the bills are of the same kind, and several people entered them.

## How it decides

Apart from the $1,000 that needs a second signature, `src/engine` has no settings, and it knows no names. It works out from each year who is behind every name the bank prints (invoice numbers and exact amounts count for more than likeness, so BIRCH GROUP HOLDINGS is Lantern Hill Inn and not Birchmere Choir) and what the card company's fee is (for 2025, 1.9% plus 30 cents an entry, to the cent in all 51 weeks). It then lists every plausible match, scores each by how surprising it would be, and picks the set that explains the whole year best with no line used twice.

How sure it is of a match is how much worse the best story without it would be. Anything below about 150 to 1 goes on the list instead of being done. So does every amount that differs for another reason than a known fee, and every date that looks wrong.

I tested it on invented years, which share my guesses about how such a year goes wrong. In 200 of them, 80 made harder than 2025, about 112,500 matches were made on opening and none was wrong. The answers `./match` gives for the uncertain lines are its best guess: about one in fifty of those was not the right one.

## Where things are kept

What Orla does is saved after every key press in `data/`, next to the program. Nothing leaves the computer, and the two files are never changed. Corrections come out as a list to write into the books by hand, or as a CSV.

## Unfinished

- Opening 2026 next to 2025 recognises what was on its way on December 31 and says what never came. I could only try that on a year made from this one with its dates moved, not on a real 2026.
- A December check that was never cashed would not be noticed, unless you type in your ledger's opening balance.
- One person at a time. Two open windows are kept from overwriting each other, not merged.
- It is made for a desktop or laptop screen, not a phone.
- The list of what to tell an owner covers accounts shared with staff, suppliers with two accounts and receipts that never arrive under one name. Lesser oddities, such as a supplier only one person ever enters or a bill number used twice, are put as questions. Other kinds of dishonesty would pass unremarked.
