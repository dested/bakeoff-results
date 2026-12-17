# What arrived at Foxglove

Each row below describes the first pass through a file before anyone edits it. The ten lists share a single initially empty book. They contain no cross-file matches under the name-and-contact rule. The joined column counts the *additional* source rows combined with a match. Every line of this table balances.

| File | Customer rows | Added | Joined | Waiting |
|---|---:|---:|---:|---:|
| Halfmoon Yoga - Sheet1.csv | 620 | 608 | 0 | 12 |
| Kundenliste Bootsverleih Ahlsee.csv | 240 | 235 | 0 | 5 |
| bramble nursery customers.csv | 158 | 156 | 0 | 2 |
| copperleaf_report_FINAL(2).csv | 331 | 328 | 0 | 3 |
| fern-and-fable-books.csv | 184 | 179 | 0 | 5 |
| members.csv | 506 | 502 | 0 | 4 |
| old mill bakery.csv | 412 | 406 | 0 | 6 |
| pocket_twine_customers_2026.csv | 1,951 | 1,844 | 102 | 5 |
| saltbox-accounts-export.csv | 275 | 269 | 0 | 6 |
| the long table.csv | 379 | 362 | 12 | 5 |
| **Total** | **5,056** | **4,889** | **114** | **53** |

## Halfmoon Yoga

The spreadsheet turned dates into day counts, removed the first zero from ZIPs and expressed nine phone numbers in rounded scientific notation. Foxglove uses the spreadsheet calendar and restores five-digit ZIP formatting. For Noreen Birdsall that gives 7 March 2011 and 04188. The missing phone digits cannot be recovered. Those nine rows and three with bad emails wait. Class and Careful with remain on each record.

## Bootsverleih Ahlsee

The export uses Western European single-byte text and semicolons. Foxglove reads umlauts and ß, puts Vorname before Nachname, handles day.month.year and parses amounts such as 1.656,99 into 165699 cents. Ja and nein set email permission. Kd-Nr and Boot are extras. Three damaged emails and two instances of 31 February 2019 wait.

## Bramble Nursery

The UTF-8 signature precedes the first heading. Quoted addresses wrap over two physical lines and the notes contain commas, double quotes and more line breaks. Foxglove reads whole CSV records, splits the street, town and postal code, and preserves multiline notes. The two incomplete emails start on physical lines 141 and 295.

## Copperleaf Clock Repair

This is a printed report with four introductory lines, repeated headings and page labels, blank lines and an end marker. Foxglove finds the table on line 5, excludes report furniture and reads English month names. A trailing minus marks credit. Piece stays with the customer. Three emails wait.

## Fern and Fable Books

Reader, Lives at, Write to and Ring give the name, street, email and phone. Owes us contains signed dollar amounts. Favourite shelf is kept. Three email errors, one missing name and one missing contact wait. The last line really is a customer, even without a phone or email.

## Members

There are no headings. The first record belongs to Karl Achterberg. Value patterns, repetition, proximity to postal codes and overlap with email names distinguish the name, email, telephone, year-first date, postcode, town and street. The membership and other codes stay under Column 1 and Column 9. Four email errors wait.

## Old Mill Bakery

The file is tab-separated despite its extension. Names are family name first with a comma. Dates use US month/day order with two-digit years. On the tab is the balance. Usual and Last in are extras. Foxglove excludes the trailing total and blank separator. Four bad emails and two people missing both ways to reach them wait.

## Pocket & Twine

The columns are out of the usual order. Dates run together as YYYYMMDD, and email permission uses 1 and 0. Six unquoted apartment commas shift later values. Foxglove scores possible alignments against the other columns and puts those apartment numbers back in the street. It joins 102 additional rows, taking later nonempty values, including zero and explicit refusals. DEPT and TYPE are retained. Five damaged emails wait.

## Saltbox Accounts

Customer from is day-first. Last order and Wood are extras. The accounts use grouping commas, accounting dashes for zero, parentheses and CR for credits. An x in No emails means no permission. A blank gives no instruction. Four impossible dates and two emails with a doubled @ wait.

## The Long Table

The file is UTF-16 little endian with tabs. The reader handles padded names, quoted commas and double quotes, English month names, dollar balances and Yes please or No thanks. Table and eats survive as extra details. Twelve repeat rows join their earlier matches despite changes of case and spacing. Two missing names and three incomplete or malformed emails wait.
