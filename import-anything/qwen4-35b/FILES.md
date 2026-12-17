# What was wrong with each of the ten files, and what this does about it

Every number below is what `test/analyse-all.mjs` prints for that file, so you can check them.
"Ready" means the row can come in; "waiting" means a value is there but cannot be read, so the row
waits and is never guessed.

## Halfmoon Yoga - Sheet1.csv

UTF-8, comma-separated, headings on line 1, twelve columns, 620 rows with a customer.

- **The "Joined" column holds the numbers spreadsheets count dates from.** `40609` is 7 March
  2011. The date reader recognises those numbers and reads them as dates; the column card says so.
- **Nine phone numbers were ruined by the spreadsheet** into scientific notation
  (`5.55499E+09`). The last digits are gone, so those nine rows wait with the number shown as it
  is, and you can type the real one or leave the phone blank.
- **Three emails are broken**: one with no @ at all, one with the @ written out as " at ", one
  whose domain was cut short. All three wait.
- **First name and Last name are two columns**; they become one name, first name first.
- **Four-digit zip codes** are kept as written.
- **Class and Careful with** have no place in the book, so they are kept with each customer under
  those headings.

608 ready, 12 waiting.

## Kundenliste Bootsverleih Ahlsee.csv

Windows-1252 (the umlauts come out wrong if you guess UTF-8), semicolon-separated, German
headings, 240 rows.

- **Dates are day.month.year** (`03.08.2015` is 3 August 2015), worked out from the column.
- **Money uses a comma for the pence and a leading minus** (`29,85`, `-59,77`).
- **Two dates do not exist** — 31 February 2019, twice. Those rows wait.
- **Two emails have two @ signs and one has the @ written out.** They wait, and one move puts the
  @ back in all of them.
- **Newsletter is ja/nein**; ja means yes, nein means no, and a blank means the file says nothing.
- **Kd-Nr (customer number) and Boot (boat)** have no place in the book; they are kept.

235 ready, 5 waiting.

## bramble nursery customers.csv

UTF-8 with a byte-order mark, comma-separated, quoted cells that run over more than one line.

- **The Address cell holds the street, the town and the postcode on separate lines** inside one
  quoted cell. It is split into the three, because the book wants three.
- **Customer since is month/day/year**; a blank stays blank.
- **OK to email?** is Y, N or blank. Y is yes, N is no, blank means the file says nothing.
- **Two emails are broken**: one with no @ and one whose domain was cut short. They wait.
- **Notes** has no place in the book; it is kept.

156 ready, 2 waiting.

## copperleaf_report_FINAL(2).csv

The worst of the ten. 356 lines of which only 331 are customers.

- **Eight title and page-number rows** ("Copperleaf … report", "Page 2 of 9") and **seven heading
  rows** — the headings are repeated every fifty rows, mid-file. None of them are customers.
- **Two footer rows**: "Printed 11 Nov 2026 16:42" and "End of report".
- **Money with a trailing minus** (`171.65-`) is a debt the shop owes, and comes out negative.
- **Dates are written "23 May 2012"**; read as they are written.
- **Three emails are broken**: two with the @ written out, one with two @ signs. They are one
  group, and "Put the @ back in all 3" puts them right in one move.
- **Piece** (what they bought) has no place in the book; it is kept.

328 ready, 3 waiting. "How it adds up" shows 356 = 8 + 7 + 8 + 2 + 331 and 331 = 328 + 3.

## fern-and-fable-books.csv

Headings nobody would guess: **Write to** is the email, **Ring** is the phone, **Reader since** is
the date, **Owes us** is the money, **Lives at** is the street.

- **Money carries a dollar sign** (`$0.00`); the sign is read and dropped, the amount is kept.
- **Newsletter is yes/no**; blank means the file says nothing.
- **Five rows wait**: three broken emails, one row with no name, one row with neither an email nor
  a phone.
- **Favourite shelf** has no place in the book; it is kept.

179 ready, 5 waiting.

## members.csv

**No headings at all.** Nine columns, worked out from the values: which column holds a name, which
an email, which a phone, which a date, which a town, which a street.

- **Dates are year/month/day.**
- **The first column is a member number and the last is a section code**; neither has a place in
  the book, so both are kept under "Column 1" and "Column 9".
- **Four emails are broken**: two with no @, one cut short, one with two @ signs. They wait.

502 ready, 4 waiting.

## old mill bakery.csv

Tab-separated, and the names are written **"Blanchard, Wanda"**.

- **The name column is turned round** to first name first, and the column card has a switch to put
  it back if you disagree.
- **A TOTAL row and a blank line** are not customers; they are set aside and counted.
- **Since is month/day/two-digit-year** (`11/9/24` is 9 November 2024).
- **On the tab** is the money, with minus signs for what the shop owes.
- **Six rows wait**: four broken emails and two rows with neither an email nor a phone.
- **Usual** (what they always order) and **Last in** have no place in the book; they are kept.

406 ready, 6 waiting.

## pocket_twine_customers_2026.csv

The big one: 1,951 rows.

- **Six rows have one field too many** because an address contains a comma that was not quoted
  (`161 Cove View Dr, Apt 10`). The extra field is put back into the address instead of shifting
  the whole row across.
- **The same customer appears more than once.** 1,844 went in as new and 82 filled in somebody
  already in the book, so nobody is doubled.
- **CUST_SINCE is yearmonthday** (`20161217`).
- **EMAIL_OPT_IN is 1, 0 or blank**; 1 is yes, 0 is no, blank means the file says nothing.
- **Emails are in upper case**; they are kept in lower case, which is how email works.
- **DEPT and TYPE** have no place in the book; they are kept.
- **Five emails are broken.** They wait.

1,946 ready, 5 waiting.

## saltbox-accounts-export.csv

- **Outstanding uses a bare dash for nothing** (`-`), and writes some amounts with **CR** or
  **DR** at the end. `59.91 CR` is money the shop owes, so it comes out negative; a dash is zero.
- **Customer from is day/month/year**, and three of them **do not exist** (30 February, 31
  September, 31 February). Those rows wait.
- **No emails is a do-not-email mark**: an x means no, and a blank means the file says nothing.
- **One email has two @ signs.** It waits, and one move puts the @ back in.
- **Last order and Wood** have no place in the book; they are kept.

269 ready, 6 waiting.

## the long table.csv

**UTF-16**, tab-separated — the encoding most likely to be guessed wrong.

- **Names are written in mixed case and some in all caps** (`CLAIRE Reyes`, `HAROLD LaPointe`).
  The file's own spellings are used as a vocabulary, so the caps come out as the rest of the file
  writes them.
- **Two rows have no name at all**; they wait.
- **Three emails are broken**: one with no @ and one with two @ signs and one more. They wait.
- **Dates are written "Jul 5, 2022"**; money carries a dollar sign.
- **table and eats** (seating and dietary notes) have no place in the book; they are kept, and the
  quotes inside them survive.
- **Twelve rows are the same customer as somebody else in the file**; they join instead of
  doubling.

362 went in as new, 12 joined somebody already there, 5 waiting.