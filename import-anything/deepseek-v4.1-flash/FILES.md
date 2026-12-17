# What was wrong with the ten files

These are the ten files in `seed/`, what Foxglove detects and does with each one, and the numbers from importing each file on its own into an empty book. The review screen shows the same counts before anything is committed, and every result can be undone.

| File | Rows | Added | Joined in file | Waiting |
|---|---:|---:|---:|---:|
| `Halfmoon Yoga - Sheet1.csv` | 620 | 608 | 0 | 12 |
| `Kundenliste Bootsverleih Ahlsee.csv` | 240 | 235 | 0 | 5 |
| `bramble nursery customers.csv` | 158 | 156 | 0 | 2 |
| `copperleaf_report_FINAL(2).csv` | 331 | 328 | 0 | 3 |
| `fern-and-fable-books.csv` | 184 | 179 | 0 | 5 |
| `members.csv` | 506 | 502 | 0 | 4 |
| `old mill bakery.csv` | 412 | 406 | 0 | 6 |
| `pocket_twine_customers_2026.csv` | 1,951 | 1,844 | 102 | 5 |
| `saltbox-accounts-export.csv` | 275 | 269 | 0 | 6 |
| `the long table.csv` | 379 | 362 | 12 | 5 |

"Joined in file" means additional rows in the same file that became part of an earlier customer rather than making a second person; they are still counted in the row total.

## 1. `Halfmoon Yoga - Sheet1.csv`

**What was wrong**

- UTF-8 comma-separated export with CRLF line endings and 12 columns.
- `Joined` is an Excel serial number (`40609`) rather than a date.
- Some mobile numbers were shortened by the spreadsheet into scientific notation (`5.55499E+09`); the missing digits cannot be recovered.
- Three email cells are malformed: a trailing dot (`viola.cunningham@orrinnet.`), a bare local part (`claire.buchholz30`), and spaces instead of `@` (`billcheung at post.example`).
- `Subscribed` is a TRUE/FALSE column, and `Class` and `Careful with` have no place in the book.

**What Foxglove does**

- Reads Excel serial dates as calendar dates (`40609` becomes `2011-03-07`).
- Keeps `First name` + `Last name` as one first-name-first customer name and `Subscribed` as email permission.
- Keeps `Class` and `Careful with` in `extra` by heading.
- Blocks the nine scientific-notation phones and the three broken emails as waiting rows rather than inventing digits or dropping the rows: 9 phones + 3 emails = 12 waiting, 608 added.

## 2. `Kundenliste Bootsverleih Ahlsee.csv`

**What was wrong**

- Windows-1252 (ISO-8859-1 family) text with CRLF and semicolons, so reading it as UTF-8 would mangle umlauts (`Rössler`, `Mühlenstraße`, `Süderbrück`).
- German headings: `Nachname`, `Vorname`, `Straße`, `PLZ`, `Ort`, `E-Mail`, `Telefon`, `Kunde seit`, `Offener Betrag`, `Newsletter`.
- Dates use `DD.MM.YYYY`; two rows say `31.02.2019`, which is not a real day.
- Amounts use German decimal commas; three emails are malformed (` at ` instead of `@`, doubled `@@`).
- `Kd-Nr` is a customer number and `Boot` is the boat they hire; neither belongs in a fixed book field.

**What Foxglove does**

- Decodes as Windows-1252 and keeps the accented names and street intact.
- Maps the German headings, joins `Vorname` + `Nachname` first-name-first, parses `31.12.2019` style dates and comma-decimal money.
- Keeps `Kd-Nr` and `Boot` as extras.
- Sends the two impossible dates and three broken emails to waiting: 5 waiting, 235 added.

## 3. `bramble nursery customers.csv`

**What was wrong**

- UTF-8 with a byte-order mark and quoted fields containing real line breaks.
- `Address` packs street, town, and postcode into one multi-line cell (`1 Street\nTown AB1 2CD` or `Town 12345`).
- Dates are US-style `MM/DD/YYYY`; permission uses `Y`/`N`; `Notes` is an extra column.
- Two emails are malformed (`vernon_gentry65` with no domain, `karen_yoder82@lakemail.` with a trailing dot).

**What Foxglove does**

- Strips the BOM, parses quoted newlines as part of the field, and starts each row at the physical line where the record begins.
- Splits the multi-line address into `street`, `city`, and `postcode` when the last line ends in a postcode.
- Maps `OK to email?` to `mayEmail`, reads US dates, and keeps `Notes` as an extra.
- Holds the two bad emails: 2 waiting, 156 added.

## 4. `copperleaf_report_FINAL(2).csv`

**What was wrong**

- A quoted CSV report, not a plain export: it opens with three preamble lines (shop title, report title, `Printed ...`), a blank line, and only then the real header.
- Pages repeat the shop/page title `"Copperleaf Clock Repair",...,"Page 2"` and repeat the full header row; each page boundary also has a blank line. The file ends with a `"End of report"` row.
- Dates are day-month-name (`23 May 2012`), money can carry thousands commas, and negatives use a trailing minus (`"21.18-"`, `"43.47-"`).
- Column names are friendly rather than database names (`Client`, `Town`, `Post code`, `First visit`, `Piece`), and three emails are malformed.

**What Foxglove does**

- Skips the preamble, repeated page titles, repeated headers, blank separators, and `End of report` row. None are counted as customers, and line numbers remain the real physical lines.
- Reads month-name dates, thousands separators, and trailing-minus money as negative cents.
- Maps the headings, keeps `Piece` as an extra, and holds three malformed emails: 3 waiting, 328 added.

## 5. `fern-and-fable-books.csv`

**What was wrong**

- All headings are bookshop language that no fixed schema would guess: `Reader`, `Lives at`, `Write to`, `Ring`, `Reader since`, `Owes us`, `Newsletter`, `Favourite shelf`.
- Dates are ISO (`2012-12-05`); money is `$0.00`, `$102.44`, and negative `-$88.30`; permission mixes `yes`, `no`, and blanks.
- One row has no name; one has neither email nor phone; three emails are malformed (` at ` instead of `@`, a trailing domain dot, and doubled `@@`).

**What Foxglove does**

- Uses heading synonyms and sample values to map the shop-specific headings to name, street, email, phone, since, balance owed, email permission, and extra.
- Parses ISO dates and `$`/negative amounts. A blank `Newsletter` cell does not grant permission (`mayEmail: false` in the output unless a row says yes).
- Sends the blank-name row, the no-contact row, and three bad-email rows to waiting: 5 waiting, 179 added.

## 6. `members.csv`

**What was wrong**

- No header row at all: nine comma-separated columns of values, starting immediately with data.
- The columns are member number, name, email, phone, a `YYYY/MM/DD` date, postcode, town, street, and a membership category or code.
- Four rows have malformed emails (bare local part, trailing domain dot, ` at ` instead of `@`, doubled `@@`).

**What Foxglove does**

- Detects that no row is header-like and infers columns from the values: column 1 and column 9 become extras, column 2 name, column 3 email, column 4 phone, column 5 `since`, column 6 postcode, column 7 city, column 8 street.
- Reads `YYYY/MM/DD` dates and leaves missing email or phone as empty cells.
- Holds the four bad-email rows: 4 waiting, 502 added. The inferred headings display as `Column 1` etc., so the review screen makes clear the file had no headings.

## 7. `old mill bakery.csv`

**What was wrong**

- UTF-8 tab-separated file (not a comma CSV).
- `Customer` is written surname-first as `Blanchard, Wanda`; the comma is inside a TSV cell, so a naive comma split would destroy the row.
- `Since` uses `M/D/YY`; `On the tab` has thousands separators (`1,234.50`); `Usual` and `Last in` have no book field.
- Rows with neither phone nor email (two) and four malformed emails cannot be contacted.
- A `TOTAL` footer row is present and is not a customer.

**What Foxglove does**

- Chooses tab as the delimiter, parses `Customer` as a full name, detects the surname-first pattern, and flips it to first-name-first (`Wanda Blanchard`).
- Reads `M/D/YY`, thousands-separated money, and keeps `Usual` and `Last in` as extras.
- Skips the `TOTAL` footer.
- Holds the two no-contact rows and four bad-email rows: 6 waiting, 406 added.

## 8. `pocket_twine_customers_2026.csv`

**What was wrong**

- The largest file: 1,951 customer rows with all-caps system headings (`DEPT`, `LAST`, `FIRST`, `ADDR1`, `CUST_SINCE`, `BAL`, `EMAIL_OPT_IN`, `TYPE`).
- Names are split into `LAST` and `FIRST`.
- Six street addresses contain an unquoted comma (`161 Cove View Dr, Apt 10`), so those records have two extra fields; a simple positional read shifts city, postcode, phone, and everything after it one column to the right.
- Dates are compact `YYYYMMDD`; money is plain decimal without a symbol; permission is `0`/`1`.
- 102 rows repeat a customer already seen earlier in the file, sometimes with a corrected or filled-in value.
- Five emails are malformed.

**What Foxglove does**

- Maps the all-caps headings, joins `FIRST` + `LAST` first-name-first, reads `YYYYMMDD` dates, parses `0`/`1` permission, and keeps `DEPT` and `TYPE` as extras.
- When a record has more fields than the header, tries each possible merge point and keeps the alignment whose values best fit their columns. The overflow lands back in the street cell (for example `161 Cove View Dr, Apt 10`), so later columns line up again.
- Merges the 102 duplicate rows into the earlier customer, with later non-empty values winning; they are counted as joined rows, not new people.
- Holds the five bad-email rows: 5 waiting, 1,844 added, 102 joined.

## 9. `saltbox-accounts-export.csv`

This is the file used on the home screen and in the film.

**What was wrong**

- UTF-8 comma-separated export with shop-specific headings (`Account name`, `Mail`, `Tel.`, `Deliver to`, `Customer from`, `Outstanding`, `No emails`, `Wood`).
- Dates are `DD/MM/YYYY`, which looks ambiguous until a day above 12 appears; four dates are impossible (`30/02/2020`, `31/09/2023`, `30/02/2020`, `31/02/2022`).
- `No emails` is inverted: `x` means "do not email", and a blank cell means permission is allowed.
- `Outstanding` has surrounding spaces, dash-only cells meaning zero, thousands separators, and possibly `CR`/parentheses negatives.
- Two emails have doubled `@@`; `Last order` and `Wood` are extras; names carry accents (`Zoë`, `McElroy`, etc.).

**What Foxglove does**

- Maps the headings, flips `No emails` to `mayEmail` (so the first row, blank, is "OK to email", and `x` rows are "No email please"), and parses dash-as-zero and thousands-separated balances.
- Reads day-first dates from the column evidence, and keeps `Last order` and `Wood` as extras.
- Holds the four impossible dates and two bad emails: 6 waiting, 269 added.
- The film fixes those rows (`nathansantoro@shoreline.example`, `wanda.merriweather81@lakemail.example`, `28/02/2020`, `30/09/2023`, `28/02/2020`, `28/02/2022`), showing `31/02/2020` being refused first. The result is 275 added, 0 waiting, searched with `zo` for two matching customers, then undone back to an empty book.

## 10. `the long table.csv`

**What was wrong**

- UTF-16 little-endian with a BOM and tab separators; reading it as UTF-8 produces NUL-filled gibberish.
- Lower-case headings (`guest`, `e-mail`, `first dinner`, `owes`, `may we write`, `table`, `eats`).
- Some names are padded with spaces; dates are month-name (`Jul 5, 2022`); money is `$137.43` or negative; permission is `Yes please` / `No thanks` or blank.
- `eats` contains embedded quotes and commas (`"No onions, ""not even a little"""`), and `table` and `eats` are extras.
- 12 rows repeat an earlier customer; two rows have no name; three emails are malformed.

**What Foxglove does**

- Decodes UTF-16 LE, removes the BOM, detects tab separators, and parses quoted embedded quotes/commas.
- Cleans surrounding whitespace in names, reads month-name dates, `$` and negative money, and `Yes please`/`No thanks` permission.
- Joins the 12 duplicate rows to the earlier customer, later non-empty values winning, and keeps `table` and `eats` as extras.
- Holds the two nameless rows and three bad-email rows: 5 waiting, 362 added, 12 joined.

## Rules applied to every file

- A customer needs a name and at least one of email or phone. A non-empty value that cannot be read makes its row wait; an empty cell is only empty and is never guessed. Missing contact and invalid contact are reported in plain words, and the row can be fixed inline (for example, a typed email or phone can fill a missing contact).
- Two rows are the same customer when name + email match (ignoring capitals and spaces), or name + phone match when there is no email. A later non-empty value overrides an earlier one; an empty cell never erases an earlier value.
- Titles, printed lines, page furniture, repeated headers, totals, and report endings are skipped before row counts, so `rows` counts only rows with a customer in them.
- A column with no fixed book destination is kept in `extra` under its original heading. Known columns are still editable in the review screen; remapping one recalculates the preview, waiting list, and projected counts immediately.
- Committing only writes good rows, and committing again after fixing waiting rows applies only the newly good or changed rows. Undoing removes the whole import and replays the others, so new customers disappear and changed customers return to the values left by earlier imports.
