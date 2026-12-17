# Foxglove: bring your customers with you

The import page for a small shop's customer book. Drop the list your old system gave you; see your people, check the columns, put right what can't be read, bring them in, and take it all back if you change your mind.

## Run it

```
./build                      # once (needs the npm registry)
./run --port 8000            # http://127.0.0.1:8000/  with an empty book
./run --port 8000 --keep     # the same, reopening the book as you last left it
```

Needs Node 24 or newer (it runs the TypeScript server as it is). After the build nothing is fetched from anywhere: fonts and all assets are served locally.

## What to try first

1. Drop `seed/Halfmoon Yoga - Sheet1.csv` (a spreadsheet has mangled it). Look at the people first, then the columns, then the rows that need you.
2. Press "Bring in 605 customers" before fixing anything. The good rows don't wait.
3. Use the one-press answers on the waiting rows, then "Bring in … more".
4. Drop the same file again. It says there is nothing new, nobody is doubled, and what you typed last time is offered back to you.
5. "Past imports" → "Take back". It says what it will do before it does it.
6. Then try `old mill bakery.csv` (its own TOTAL line is checked against ours), `copperleaf_report_FINAL(2).csv` (a printed report) and `pocket_twine_customers_2026.csv` (102 people written twice; see who was joined).

`/?film=1` is the sixty-second film: the real page, driven by a moving hand, in a throwaway book.

## What it does

- **Works out how a file is written** without asking: UTF-8, UTF-16, Windows, Mac and DOS encodings, double-encoded accents; comma, semicolon, tab, pipe or fixed-width; also `.xlsx`, HTML-table `.xls`, vCard and JSON.
- **Works out the columns** from headings (several languages) and from the values, so headerless files work. A column the book has no place for is kept under its heading.
- **Never guesses.** A value that is there but can't be read makes its row wait, with the reason. Suggestions are offered for a person to accept.
- **Says what will happen first.** How many are new and how many change, and for each person who would change, the old and new values side by side.
- **Forty rows are one job.** Rows with the same problem are gathered, with one-press answers. Anything answered can be changed or undone until it goes into the book.
- **Accounts for every line.** Rows = new + joined + waiting, on screen, with one square per line of the file.
- **Undo is exact.** The book keeps what each line of each import said, so taking an import back is adding up again without it. Whoever it brought in goes with it, unless a later list added something of its own about them: loading the same file a second time keeps nobody in the book.

## How it is put together

| Folder | What is there |
|---|---|
| `engine/` | Reading files: decoding, splitting, finding the headings and the junk, columns, values, and the book. No dependencies on the server or page. |
| `server/` | The API from the task, a few extra routes for the page, and static files. |
| `web/` | The page (Preact), its sounds (made with Web Audio, no sound files) and the film. |
| `test/` | `npm test`: every seed file, re-import and undo, and each seed written out again another way (encodings, separators, report pages, other date, money and yes/no styles) which must give the same customers. |

Routes beyond the required ones, all used by the page: `GET /api/imports`, `GET /api/imports/:id?full=1`, `GET /api/imports/:id/undo` (what an undo would do), `POST /api/imports/:id/columns`, `DELETE /api/imports/:id/rows/:line` (forget what was typed).

## Choices worth knowing about

- **Empty "May we email?"** is unknown (`null`), including under a "No emails" heading, where only a mark says anything (no).
- **Lost leading zeros** on ZIP codes are put back when the column is plainly one of five-digit codes, and the page says it did.
- **A new start is an empty book**, as the task asks for `./run`. The previous book is set aside in `data/`, not deleted; `--keep` reopens the last one, and its imports can still be taken back.
- **Columns lock** once rows from that import are in the book. Take it back, change them, bring it in again.
- **The same file again** remembers which person each line became, so answering a question differently the second time cannot make a second person.
- **A new list beats an old one.** Where two imports say different things about somebody, the one brought in later is right.
- **Dates that could be day/month or month/day** take their lead from the rest of the file; the column card says which and offers a swap.

## What is unfinished or weak

- There is no sign-in and no editing of customers once they are in the book.
- Old binary `.xls` files and PDFs are refused with an explanation, not read.
- A name the file only has in capitals (`MACALLISTER`, `DELUCA`) is written `Macallister`, `Deluca`: the inner capital can't be recovered.
- A line holding nothing but a name, sitting next to a gap or a repeated heading, may be taken for a section heading if the name isn't a common one. It is listed under "lines that aren't customers", so it can be seen.
- A line with more pieces than there are columns, which can't be put back together safely, waits to be looked at; the surplus is kept with the customer.
- Only the largest sheet of an Excel workbook is read, plus any others with the same headings.
- A town column with no heading, or with a heading we don't know, is only taken for the town when it sits beside the street or postcode. Otherwise it is kept as a note, and one press puts it right.
- A "since" column holding only years ("2019") or months is kept as a note, not turned into invented dates.
- A legacy-encoded file with only one or two accented letters could be read in the wrong encoding.
- The film's sound needs a browser that lets a page play without a click (as a recording setup normally does).
- Tested in Chromium only, on a machine without a GPU.
