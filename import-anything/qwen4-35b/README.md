# The customer book

A page for bringing a customer file into the book. You drop the file that came out of whatever
older thing the shop used, and it works out how the file is written by itself — the encoding,
the separator, whether there are headings, which way the dates and the money are written, which
way the names are written — and shows you the people in it, read correctly. Nothing is asked of
you about the file's shape. Rows it cannot read are not guessed and not dropped: they wait, in
one place, in plain words, and can be put right by typing. Then the whole file goes into the
book, twice-imported rows become one customer, and the whole import can be taken back.

It has no dependencies and makes no network calls. `./build` checks the files, `./run --port <n>`
serves it, and the customer book starts empty every time.

## What to try first

1. `./run --port 4321`, then open `http://127.0.0.1:4321/`.
2. Drop `seed/old mill bakery.csv` on the page. It is tab-separated, the names are written
   "Blanchard, Wanda", there is a TOTAL row and a blank line that are not customers, the dates
   are month/day/two-digit-year and the balances have minus signs. Watch "How it adds up" and the
   book fill in.
3. Drop `seed/copperleaf_report_FINAL(2).csv`. It has titles, page numbers, headings repeated in
   the middle of the file, a footer, money with a trailing minus, and three emails whose @ was
   written out or doubled. Put those three right in one move.
4. Drop `seed/Halfmoon Yoga - Sheet1.csv`. The "Joined" column holds the numbers spreadsheets
   count dates from, and nine phone numbers were ruined into scientific notation.
5. Drop the same file twice. The second time nobody is doubled; rows join the customers already
   there instead.
6. Press "Take this back". Whoever was new is gone and whoever was changed is as they were.
7. `http://127.0.0.1:4321/?film=1` plays a sixty-second film of all of this by itself, with sound.

## What it promises, and where you can see it

- **Drop the file, see your customers.** Names keep their accents, dates come out the right way
  round whatever way they were written, money is money. The badges under the file name say how it
  was read, so you can check.
- **Columns they can check at a glance.** Each column is a card: what it thinks the column is,
  real values from it, and a dropdown to put it right in one move. Columns the book has no place
  for are kept with the customer under their heading, not thrown away.
- **Problems fixed on the spot.** Waiting rows are grouped by the problem, so forty rows with the
  same problem are one job: fix them together, or type each one. The good rows go in without
  waiting for the bad ones.
- **Nothing lost, nothing doubled.** "How it adds up" shows every line of the file accounted for:
  headings, titles, page numbers, totals and blanks set aside, and the rest split into ready and
  waiting, and it says the two add up.
- **Undo that can be trusted.** One import is taken back whole, whenever you press it.
- **It says what will happen before it happens.** The bar at the bottom says how many will go in,
  how many will join somebody already there, and how many are still waiting, before you press
  anything; and the numbers after are the same shape.

## The answers next to the page

With nobody signed in, the server answers:

| Request | Answer |
|---|---|
| `POST /api/imports?name=<file name>`, the file itself as the body | `{ id }` |
| `GET /api/imports/:id` | `{ id, rows, columns, waiting }` |
| `PATCH /api/imports/:id/rows/:line` `{ <field>: "<as typed>" }` | puts a waiting row right |
| `POST /api/imports/:id/commit` | `{ added, changed, waiting }` |
| `POST /api/imports/:id/undo` | takes the whole import back |
| `GET /api/customers` | all of them |

The page itself uses three more, all read-only or about one import: `GET /api/imports/:id/detail`
(the same import with the columns' real values and each row's problems), `GET /api/imports/:id/preview`
(the numbers before you commit) and `POST /api/imports/:id/repair` (the group fixes). There is also
`POST /api/reset`, which empties the book, and `GET /demo/<file name>`, which serves the files in
`seed/` so the film can drop a real one.

`line` counts from 1 at the first line of the file. `name` is first name first. `since` is
`YYYY-MM-DD`. `owesCents` is whole cents and less than nothing when the shop owes the customer.
`mayEmail` is `true` only when the file says so, `false` when the file says no, and `null` when it
says nothing. `extra` holds the columns the book has no place for, by their heading. What isn't
known is `null`.

## Choices worth knowing about

- **A value that is there but cannot be read makes its row wait.** An email with no @, a date of
  31 February, a phone number the spreadsheet turned into `5.55499E+09`. It is never guessed.
  An empty cell is only empty.
- **Two rows are the same customer** when the name and the email match, or the name and the phone
  when there is no email; capitals and extra spaces do not count. The row further down wins where
  both say something. The same goes against customers already in the book.
- **Dates and money are read the way the file writes them**, worked out from the column as a
  whole, including the numbers spreadsheets count dates from and amounts written `59.91 CR`.
- **The book lives in one window's memory.** It starts empty every time the server starts, which
  is what "the book starts empty" means here; nothing is written to disk.

## What is unfinished

- The film's sound depends on the browser letting a page make noise without a click. Chrome
  normally does; if it ever does not, the film runs silently and the speaker in the corner is the
  real control for it.
- Undo is whole-import only. There is no way to take back the second half of one import.
- A multi-line address cell is split into street, town and postcode by looking at its last line;
  an address whose last line is not "town postcode" stays whole in the street.
- Consent columns are read as yes/no per file. A column that means something stranger than that
  would have to be told by hand with the dropdown and its switch.
- There are no automated tests beyond `test/analyse-all.mjs`, which prints what each of the ten
  seed files reads as, so you can see the numbers for yourself.
- The page is in English and assumes a left-to-right shop.