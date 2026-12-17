# The ten files

What was wrong with each, and what this does about it. Line numbers are lines of the file, counted from 1.

A second, separate reading of all ten (`test/seeds.py`, a script that was *told* what each column is) gives the same 4,886 customers, field by field.

| File | Rows | In | Joined | Wait |
|---|---:|---:|---:|---:|
| Halfmoon Yoga - Sheet1.csv | 620 | 605 | 0 | 15 |
| Kundenliste Bootsverleih Ahlsee.csv | 240 | 235 | 0 | 5 |
| bramble nursery customers.csv | 158 | 156 | 0 | 2 |
| copperleaf_report_FINAL(2).csv | 331 | 328 | 0 | 3 |
| fern-and-fable-books.csv | 184 | 179 | 0 | 5 |
| members.csv | 506 | 502 | 0 | 4 |
| old mill bakery.csv | 412 | 406 | 0 | 6 |
| pocket_twine_customers_2026.csv | 1,951 | 1,844 | 102 | 5 |
| saltbox-accounts-export.csv | 275 | 269 | 0 | 6 |
| the long table.csv | 379 | 362 | 12 | 5 |

## Halfmoon Yoga - Sheet1.csv
Went through a spreadsheet, which helped itself.
- **Dates are spreadsheet day counts** (`40609`). Read as days: 7 March 2011.
- **Every zip lost its first 0** (`4188`). The column is called Zip, and a zip has five digits, so the 0 goes back: `04188`. The heading of the column shows this, so it can be checked.
- **Nine phone numbers were rounded off** (`5.55499E+09`, lines 9, 150, 169, 179, 231, 311, 481, 550, 607). The digits are not in the file any more. The rows wait, as one job: type the numbers, or bring all nine in without one.
- **Three streets are `#N/A`** (187, 249, 494). They wait. "Not available" is the spreadsheet losing something, not an empty cell.
- Three emails that aren't (5, 309, 555).
- First and last name are two columns. They become one name.

## Kundenliste Bootsverleih Ahlsee.csv
German, from an old Windows program.
- **Not UTF-8**, so `Süderbrück` and `Mühlenstraße` come out wrong if you assume it is. The encoding is worked out from what makes sensible words.
- Semicolons between the cells, commas in the money: `1.656,99` is 1656.99.
- `03.08.2015` is 3 August. German headings, last name before first name, `ja` and `nein`.
- **31.02.2019 twice** (106, 163), and three broken emails (45, 115, 217). These wait.
- `Kd-Nr` and `Boot` have no place in the book and are kept.

## bramble nursery customers.csv
- **Street, town and zip share one cell, on two lines.** They are taken apart into three. Because of those line breaks, 158 customers take up 328 lines; `line` is the one a row starts on.
- A byte order mark sits in front of the first heading.
- Month first (`05/08/2019` is 8 May): rows like `03/30/2014` settle it for the rest.
- Five ways of writing a phone number. Notes with quotes, commas and line breaks of their own.
- `Account` holds what they owe, and less than nothing when the shop owes them.
- Two broken emails (141, 295).

## copperleaf_report_FINAL(2).csv
A report made for a printer.
- **Three title lines, then the headings again on each of seven pages**, with page numbers, empty lines and "End of report". 25 lines that aren't customers. They are left out, and listed on the page under "Lines that aren't customers".
- **The minus comes last**: `21.18-` is money the shop owes.
- Dates like `23 May 2012`. Three broken emails (47, 242, 315).

## fern-and-fable-books.csv
Tidy, but **the headings are nobody's idea of headings**: "Write to" is the email, "Ring" the phone, "Lives at" the street, "Reader" the name. Columns are recognised by what is in them as well as what is on top.
- One reader has no name (171), one has no email and no phone (185). Three broken emails (57, 91, 102). All wait.
- `-$88.30` is money the shop owes.

## members.csv
- **No headings at all.** The first line is a customer and counts as one. Columns are found from their values: the town is the column that always goes with the zip, the name is the one that turns up inside the emails.
- The member number and the locker have no place in the book. They are kept as "Column 1" and "Column 9".
- Four broken emails (67, 154, 285, 354).

## old mill bakery.csv
- Tabs, not commas. **"Blanchard, Wanda"** becomes Wanda Blanchard, and "St. Pierre, Craig" Craig St. Pierre.
- **Two-digit years**, month first: `10/2/12` is 2 October 2012.
- A second date column, "Last in", which isn't when they became a customer. It is kept as a note.
- **The last line is a total.** It isn't a customer, but it is useful: the file says 412 customers and 30,991.56, and so does what was read. The receipt shows both.
- Four broken emails (161, 246, 350, 406) and two people with neither email nor phone (183, 235).

## pocket_twine_customers_2026.csv
The biggest, and the one with **people in it twice**.
- **102 rows belong to somebody further up**, often in capitals, with cells missing and a newer phone or balance. They are joined, and the lower row wins where both say something. Where only the capitals differ, the book keeps the spelling that doesn't shout.
- People with the same name and *different* emails are left as two people.
- **Six addresses have a comma nobody put in quotes** (`161 Cove View Dr, Apt 10`), which pushes the rest of the row one place to the right. The row is fitted back to its columns. Two of them (191, 641) end in an empty cell and would otherwise have slipped through with a zip for a phone number.
- Dates as `20161217`. Five broken emails (399, 1073, 1093, 1770, 1879).

## saltbox-accounts-export.csv
- **Day first** (`23/11/2022`), in a file that otherwise looks American.
- **"No emails" with an x** means the opposite of the usual column. An x is "don't write". An empty cell isn't a yes, so it stays unknown.
- Money from an accounts program: ` - ` is nothing owed, `59.91 CR` and `(48.94)` are money the shop owes.
- "Last order" is a second date and is kept as a note.
- **Four dates that don't exist**: 30/02/2020 twice (15, 94), 31/09/2023 (91), 31/02/2022 (129). Two broken emails (18, 57).

## the long table.csv
- **UTF-16 with tabs**, which many programs show as gibberish or as nothing.
- Names padded with spaces, some in capitals. 12 rows are somebody who is already in the file.
- "May we write": `Yes please`, `No thanks`.
- Two guests without a name (136, 331), three broken emails (52, 127, 169).
