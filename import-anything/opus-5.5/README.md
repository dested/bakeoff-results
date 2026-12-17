# Foxglove: bring your customers with you

A page that takes the customer list a small shop brings from somewhere older, shows the people in it read correctly, puts the good rows in the book, and lets the owner fix the rest by typing.

```
./build
./run --port 8080          # an empty customer book, every time
```

Open http://127.0.0.1:8080/. The film is http://127.0.0.1:8080/?film=1.

## What to try first

1. Drop `seed/old mill bakery.csv` into the flower. Look at the receipt on the right: the file ends with its own total, and the receipt checks against it.
2. Press a column heading. One press on what it really is puts it right.
3. Press **Put 406 in the book**. The good ones go in, and the six that can't are now at the top.
4. Put one right. If the same correction fits other rows, it offers to do those too.
5. **Take it all back.** Or open **Customer book**, where every file stays listed and can be taken back later, also after other files have come in.
6. Drop the same file again. Nobody is doubled, and it says so first.

Worse files: `Halfmoon Yoga - Sheet1.csv` (ruined by a spreadsheet; the one in the film), `pocket_twine_customers_2026.csv` (people in it twice), `members.csv` (no headings).

## How it works

- `engine/` reads files. `decode.ts` works out the encoding, `split.ts` the cells and their lines, `layout.ts` which rows are customers and what each column is, `read.ts` one value at a time. No column is chosen by its heading alone: what is in it has to agree.
- `engine/book.ts` is the customer book. It keeps every row that went in and works the customers out from those rows. Taking an import back removes its rows and works it out again, so the book is what it would have been without that import.
- `engine/jobs.ts` gathers waiting rows into jobs and works out which other rows the same correction fits. Suggestions are only ever offered. Nothing is corrected unless somebody presses.
- `server/` is the API and the page's own routes. No packages are used when it runs, only Node.
- `web/` is the page. The sounds and the film's tune are made in the browser, and so is the flower (WebGL2, with a plain drawing where there is none).

The film works the real page with a drawn hand, on a book of its own that is thrown away. Its tune only plays there. The page itself just makes counter noises, with a switch at the top right.

### Beyond the brief

- It also opens `.xlsx` files that were never saved as a list.
- `./run --port 8080 --keep shop.journal` remembers the book in that file, so undo still works after a restart. Without `--keep` nothing outlives the server, as asked.
- `PATCH /api/imports/:id/rows/:line` answers `{ line, waiting, field, reason, row }`, so you can see at once whether the row is right now.
- In `GET /api/imports/:id`, each waiting row is listed once, with its first problem. Any others are under `also`.

## Calls I made where the rules were open

- **`n/a`, `none`, `unknown`, `-`** count as an empty cell. **`#N/A`** doesn't: that is a spreadsheet losing something, so the row waits.
- **A zip with four digits** gets its 0 back when the file is clearly American. That is the one place a ruined number is repaired, because only one five-digit zip could have turned into it.
- **`changed`** counts customers who are different afterwards. The same file twice changes nobody.
- **Same name, same phone, two different emails** is two people.
- **Two phone columns:** the second is kept as a note, and only stands in for somebody who would otherwise have no way to be reached.
- **A `No emails` column left empty** is unknown, not yes.
- **A state** (`Marl Bay, ME 04219`) is kept under `State`, so the town is just the town.
- **Columns without a heading** are called "Column 1", "Column 2" and so on.
- **A row put right after another file went in** counts as the newer word.

## Tests

```
npm test                                  # the ten files, and the rules
python3 test/seeds.py http://127.0.0.1:8080   # every customer, against a second reading (needs an empty book)
python3 test/unseen1/run.py               # 33 other files, written by a tester from the rules alone
python3 test/unseen2/run.py               # 28 more, by a second tester
python3 test/unseen3/run.py               # 59 more, by a third (about a minute)
```

The 120 other files were written to break it, and did. The testers were other copies of the AI that built this, given the owner's rules and not my reading of them. On first contact 16 of 33, 19 of 28 and 47 of 51 came out right; the last eight were added to pin down bugs already found. 117 pass now. The three that don't are differences of opinion: whether `Post erwünscht?` and `Wants our post` mean email, which I leave as notes, and whether the state in an address should be kept, which I do.

The third tester also wrote a machine that makes files at random out of the same kinds of damage. The last 920 of those all came out right; before that, 7 of 1,600 didn't, nearly all of them files of 2 to 8 rows without headings. The fixes were made against these files, so the first-contact numbers say more about the next unseen file than the final ones do.

## Unfinished, and what I would watch

- **No person has tried it, least of all one who runs a shop.** The page was tested by scripts and by looking at screenshots.
- **I couldn't hear the sound or see the film on a graphics card.** This machine has neither. The film was checked frame by frame in software, and its sound by measuring levels.
- Old `.xls` files, PDFs and pictures are turned away with a sentence about what to do instead.
- A date column where every day is 12 or under, with no clue anywhere else in the file, is read month first if the file looks American and day first if it looks European. The heading menu flips it.
- The spreadsheet day counts assume Windows dates. A list from a very old Mac spreadsheet, saved as CSV, would be four years off with nothing in the file to show it.
- A customer can't be edited in the book itself, only brought in and taken back.
- Very big files are slow: 2,000 rows take about a second, 40,000 about five.
