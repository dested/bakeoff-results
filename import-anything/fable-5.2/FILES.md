# The ten files

What was wrong with each, and what Foxglove does about it. "Waits" means the row is kept out of the book, with the reason in plain words, until somebody types the right thing or says to leave that box empty.

| File | Rows | New customers | Joined | Waiting |
|---|---|---|---|---|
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

`./build` checks these numbers, that each file brought in twice adds nobody, and that taking each one back leaves the book as it was.

## Halfmoon Yoga - Sheet1.csv
Saved from a spreadsheet that took everything for a number.
- **Dates are day counts.** `40609` is read as 7 March 2011.
- **Zip codes lost the 0 at the front.** `4188` is read as `04188`. This is the one place where we write something the file doesn't literally say. A US zip always has five digits and spreadsheets only ever drop zeros at the front, so there is a single possible reading. The column's card says it was done.
- **Nine phone numbers were rounded off** (`5.55499E+09`, lines 9, 150, 169, 179, 231, 311, 481, 550, 607). The digits are gone, so these rows wait. All nine are one job: type the ones you know, leave the rest empty with one press.
- **Three streets say `#N/A`** (187, 249, 494). That is a value that can't be read, so they wait, as one job.
- **Three e-mail addresses are broken:** cut off (5), no @ (309), "at" for @ (555). Where the fix is obvious it is offered, never made by itself.
- `TRUE`/`FALSE` is a yes or a no. "Class" and "Careful with" stay with the customer as notes.

## Kundenliste Bootsverleih Ahlsee.csv
German, from an older Windows program.
- **Not UTF-8 but Windows-1252**, so "Käthe" and "Straße" come out as rubbish if nobody notices. The right reading is picked by which letters make sense inside words, and by the e-mail addresses, which are the same names without the accents.
- Semicolons between the columns, German headings, `1.656,99` for money, `03.08.2015` day first, `ja`/`nein`.
- **Two dates don't exist:** 31 February (106, 163). **Three broken e-mail addresses** (45, 115, 217). They wait.
- The customer number ("Kd-Nr") and the boat are kept as notes.

## bramble nursery customers.csv
- **The whole address is in one cell, on two lines.** It comes apart into street, town and postcode.
- **Line breaks inside notes too**, so row 100 is not line 100. Every line number we show is the line in the file where the row starts.
- Notes with commas and quote marks in them (`Said "the roses are fine, thank you", so don't ask`) stay in one piece.
- An invisible mark at the start of the file that would otherwise stick to the first heading.
- `05/08/2019` could be read two ways. Other dates in the column, like `03/30/2014`, show that the month comes first.
- "Account" is money here, not a name. Two broken e-mail addresses wait (141, 295).

## copperleaf_report_FINAL(2).csv
A print-out saved as a file.
- **Three title lines on top, "Page 2" to "Page 7" and the headings again in the middle, "End of report" at the bottom.** None of them are customers. They are listed on the page under "lines that aren't customers", with a button in case we are wrong.
- **The minus sign is behind the amount:** `21.18-` means the shop owes the customer.
- Dates with the month as a word. Three broken e-mail addresses wait (47, 242, 315).

## fern-and-fable-books.csv
- **Headings nobody would guess:** "Reader", "Lives at", "Write to", "Ring", "Owes us". What is in the column decides, the heading only helps.
- `-$88.30` is money the shop owes.
- One reader has no name (171), one has neither e-mail nor phone (185), and three e-mail addresses are broken (57, 91, 102). They wait. A row with a broken e-mail address waits even when there is a phone number, because the address is never dropped quietly.

## members.csv
- **No headings at all,** so the first line is a customer, Karl Achterberg. Every column is worked out from its values: the column whose words turn up in people's own e-mail addresses is the name.
- Street, town and postcode are in an unusual order.
- The member number and the last column (`B9`, `K18`) have no heading and no place in the book. They are kept as "Column 1" and "Column 9".
- Four broken e-mail addresses wait (67, 154, 285, 354).

## old mill bakery.csv
- **"Blanchard, Wanda"**: last name first. Turned round, also for "St. Pierre, Craig".
- Tabs between the columns, although the name ends in .csv.
- **Two columns of dates.** "Since" is when they became a customer. "Last in" is not, so it stays a note. Years have two digits.
- **A TOTAL line at the bottom (415).** Not a customer, but useful: it says 412 customers and 30,991.56, and the receipt holds our own count and sum against it. Both are the same.
- Two people with no e-mail and no phone (183, 235) and four broken e-mail addresses (161, 246, 350, 406) wait.

## pocket_twine_customers_2026.csv
- **An address with a comma that nobody put in quotes** (`161 Cove View Dr, Apt 10`) pushes everything after it one column along. Six rows (122, 175, 191, 641, 839, 1367) are put back together: of all the ways to join two neighbouring cells, only one gives a town, a zip, a phone, a date and an amount in the right places.
- **102 people are in it twice,** the second time in capitals, with spaces, or half empty. They are joined: the row further down wins where it says something, and an empty cell never wipes anything out.
- **23 pairs of people share one e-mail address** under different first names. They stay two people.
- Dates like `20161217`, and `1`/`0` for yes and no. Five broken e-mail addresses wait (399, 1073, 1093, 1770, 1879).

## saltbox-accounts-export.csv
- **"No emails" is the wrong way round:** an `x` means don't write. It is read as a no. An empty box is not read as a yes, because the file doesn't say yes. It stays "not said".
- **Bookkeeper's money:** ` - ` is nothing owed, `59.91 CR` and `(8.72)` are money the shop owes.
- **American phone numbers with the day first** in the dates. `23/11/2022` settles it.
- **Four dates that don't exist** (15, 91, 94, 129) and two addresses with `@@` (18, 57) wait.
- "Last order" is a date, but not when they became a customer. It stays a note.

## the long table.csv
- **Two bytes for every letter (UTF-16)** and tabs between the columns. Opened the ordinary way it is unreadable.
- Names with spaces around them, "Yes please" and "No thanks", quotes inside quotes (`No onions, "not even a little"`).
- **12 guests are in it twice,** often in capitals and with a newer phone number further down. They are joined.
- Two rows without a name (136, 331) and three broken e-mail addresses (52, 127, 169) wait.
