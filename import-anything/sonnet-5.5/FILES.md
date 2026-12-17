# The ten files

What was wrong with each, and what Foxglove does about it. "Customer rows" are lines with a person on them; "waiting" rows stay out of the book until somebody puts them right. Every count below is for the file loaded on its own into an empty book, before anything is fixed.

| File | Customer rows | New customers | Joined to another row | Waiting |
|---|---:|---:|---:|---:|
| Halfmoon Yoga - Sheet1.csv | 620 | 605 | 0 | 15 |
| Kundenliste Bootsverleih Ahlsee.csv | 240 | 235 | 0 | 5 |
| bramble nursery customers.csv | 158 | 156 | 0 | 2 |
| copperleaf_report_FINAL(2).csv | 331 | 328 | 0 | 3 |
| fern-and-fable-books.csv | 184 | 179 | 0 | 5 |
| members.csv | 506 | 502 | 0 | 4 |
| old mill bakery.csv | 412 | 406 | 0 | 6 |
| pocket_twine_customers_2026.csv | 1951 | 1844 | 102 | 5 |
| saltbox-accounts-export.csv | 275 | 269 | 0 | 6 |
| the long table.csv | 379 | 362 | 12 | 5 |

## Halfmoon Yoga - Sheet1.csv
A spreadsheet has been through it.

- **"Joined" dates are day-numbers** (`40609`). Read back as dates (7 March 2011). The column card and the top of the page both say so.
- **Every ZIP code has lost its leading 0** (`4188`). Put back (`04188`), because the column is called "Zip" and every value is one digit short. The page says how many.
- **9 phone numbers are `5.55499E+09`.** The digits are gone, so these wait. One press brings all nine in by email without a phone, or each can be typed.
- **3 streets are `#N/A`.** A spreadsheet error is not a street, so these wait.
- **3 broken email addresses** (cut off, no @, "at"). Where the fix is obvious it is offered, not applied.
- `TRUE`/`FALSE` subscriptions are read as yes/no. "Class" and "Careful with" are kept with each person.

## Kundenliste Bootsverleih Ahlsee.csv
- **Old Windows encoding**, not UTF-8. `Rössler`, `Mühlenstraße` and `Süderbrück` come out right.
- **Semicolons**, because the comma is the decimal mark. `1.656,99` is one thousand six hundred and fifty-six euros ninety-nine; `-59,77` means the shop owes the customer.
- **German headings and answers.** Nachname/Vorname become one first-name-first name, ja/nein become yes/no, dates are day.month.year.
- **31.02.2019**, twice. Waits, and offers the last day of February.
- **`at` and `@@` in addresses.** Wait, with the corrected address offered.
- "Kd-Nr" and "Boot" are kept as notes. The money is shown in euros.

## bramble nursery customers.csv
- **One cell holds the whole address over two lines.** It is split into street, town and postcode.
- **Notes with line breaks, commas and quotes inside them.** The file has 328 lines and 158 people. Line numbers are those of the file, so a waiting row can be found in it.
- **A byte-order mark**, four styles of phone number (all kept as written), month/day/year dates, and a balance headed "Account".
- `Y`/`N`/blank under "OK to email?": blank means not known, not yes.
- Two incomplete email addresses wait.

## copperleaf_report_FINAL(2).csv
It is a printed report, not a list.

- **Title lines, a print date, six page headers with the headings repeated, and "End of report".** None of them become customers. All are listed under "lines that aren't customers".
- **Credit is written `72.44-`.** Read as the shop owing 72.44.
- Dates written `23 May 2012`; `1,048.97` with a thousands comma.
- Three broken email addresses wait.

## fern-and-fable-books.csv
- **Headings nobody would guess:** Reader, Lives at, Write to, Ring, Owes us. Worked out from the words and from what is in the columns.
- `$0.00` and `-$88.30` money.
- **One line has no name** and **one has neither email nor phone.** Both wait. For the nameless one a name is suggested from the email address.
- Three broken email addresses wait.

## members.csv
- **No headings at all.** Every column is worked out from its values: name, email, phone, joining date, ZIP, town, street.
- A member number and a code have no place in the book. They are kept as "Column 1" and "Column 9".
- No balance column, so what they owe is unknown, not zero.
- Four broken email addresses wait.

## old mill bakery.csv
- **Tabs, in a file called .csv.**
- **Names are "Blanchard, Wanda".** Turned round to "Wanda Blanchard".
- **Two-digit years**, month first.
- **Two date columns.** "Since" is used; "Last in" is kept as a note.
- **A TOTAL line** (412 customers, 30,991.56). Not a customer. The page holds its own count and sum against it, and they match.
- Six rows wait: four broken email addresses, and two people with neither an email nor a phone number.

## pocket_twine_customers_2026.csv
- **Six lines have an unquoted comma in the address** (`…, Apt 10`), which shifts every later column. The pieces are put back together, and the page says so.
- **People entered twice**, the second time lower down, often IN CAPITALS with stray spaces and half the fields empty. 102 such rows are joined: the later value wins where there is one, an empty cell changes nothing, and the better-capitalised name is kept.
- **Dates like `20161217`**, `1`/`0` opt-ins, `LAST` and `FIRST` in separate columns.
- "DEPT" and "TYPE" are kept as notes. Five broken email addresses wait.

## saltbox-accounts-export.csv
- **Accounting-style money:** ` - ` is zero, `59.91 CR` and `(48.94)` mean the shop owes the customer, ` 1,054.14 ` is padded with spaces.
- **A column called "No emails"**, where `x` means do *not* email. An `x` is read as no. A blank is left unknown, never "yes".
- Day/month/year dates, with **four dates that don't exist** (30/02/2020 and the like). They wait.
- "Last order" is not mistaken for the joining date.
- Two `@@` addresses wait.

## the long table.csv
- **UTF-16**, tab separated.
- **Names padded with spaces, some half in capitals.** Tidied.
- **12 repeat entries** joined to the person above.
- **Two lines have no name** and wait, with a name suggested from the email address.
- Dates like `Sep 10, 2010`, `-$59.08`, "Yes please"/"No thanks", and quoted notes with quotes inside them.
- Three broken email addresses wait.
