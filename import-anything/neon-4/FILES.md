# What was wrong with each of the ten shop files — and what Foxglove does about it

Every file in `seed/` arrived broken in a different way. Foxglove reads all ten automatically without ever asking the shopkeeper about encodings, delimiters, date orders, or spreadsheet quirks.

---

## 1. `Halfmoon Yoga - Sheet1.csv`
**620 customer rows (605 ready immediately, 15 waiting)**

### What was wrong
- **Opened and re-saved in Excel / Google Sheets**, causing five spreadsheet corruptions at once:
  1. **Excel serial dates** in `Joined` (`40609`, `41756`, `45367`) instead of readable dates.
  2. **Leading zeros stripped on US ZIP codes** (`4188`, `4163`, `4021`, `4107`, `4033`, `4219` instead of `04188`–`04219`).
  3. **9 phone numbers ruined by scientific notation** (`5.55499E+09`, lines 9, 150, 169, 179, 231, 311, 481, 550, 607) — the last 4 digits are permanently lost.
  4. **3 `#N/A` spreadsheet formula errors** in `Street` (lines 187, 249, 494).
  5. **Trailing zeros stripped on balances** (`0`, `171.2`, `-67.5`) and uppercase `TRUE`/`FALSE` booleans.
- **Split names**: `First name` and `Last name` in separate columns, including accented names (`Renée Blanchard`, `Wallace Núñez`, `Søren`).
- **3 broken emails**: missing domain ending (`viola.cunningham@orrinnet.`, line 5), missing `@domain` (`claire.buchholz30`, line 309), and `" at "` instead of `@` (`billcheung at post.example`, line 555).
- **Shop-specific columns**: `Class` and `Careful with`.

### What Foxglove does
- Decodes Excel 1900 serial dates (`40609` → `2011-03-07`) automatically.
- Detects Excel-stripped US `Zip` values and restores leading zeros (`4188` → `04188`).
- Combines `First name` + `Last name` into `name` (first name first), preserving all accents.
- Keeps `Class` and `Careful with` in `extra` — never thrown away.
- **Never guesses or quietly drops bad data**: holds the 9 scientific-notation phones, 3 `#N/A` streets, and 3 broken emails in **Waiting**, grouped by problem so all 9 ruined phones can be cleared in one click (using their valid emails) and all 3 `#N/A` streets cleared in one click, while the 605 ready customers can come in immediately.

---

## 2. `Kundenliste Bootsverleih Ahlsee.csv`
**240 customer rows (235 ready immediately, 5 waiting)**

### What was wrong
- **Legacy Windows-1252 / ISO-8859-1 encoding** (not UTF-8): German umlauts and eszett (`Straße`, `Rössler`, `Käthe`, `Süderbrück`, `Großborn`, `Änne`, `Größmann`) break into garbled characters if read as UTF-8.
- **Semicolon-delimited (`;`)** because commas are used as decimal separators.
- **German headings** (`Kd-Nr`, `Nachname`, `Vorname`, `Straße`, `PLZ`, `Ort`, `E-Mail`, `Telefon`, `Kunde seit`, `Offener Betrag`, `Newsletter`, `Boot`) with **`Nachname` (last name) before `Vorname` (first name)**.
- **European date format `DD.MM.YYYY`** (`03.08.2015`) with **2 impossible calendar dates** (`31.02.2019` on lines 106 and 163).
- **German money format** with period thousands and comma decimals (`29,85`, `-59,77`, `1.656,99`, `1.017,40`).
- **German booleans** (`ja` / `nein` / blank) and German phone format (`0555/4354114`).
- **3 broken emails**: `heike.grossmann at ahlnetz.example` (line 45), `fraukehansen80@@seepost.example` (line 115), `elke.grossmann43@@seepost.example` (line 217).

### What Foxglove does
- Detects failed strict UTF-8 decoding and automatically decodes as Windows-1252 so every `ä`, `ö`, `ü`, `Ä`, and `ß` reads cleanly.
- Detects semicolon delimiters and maps all German headings automatically, combining `Vorname` + `Nachname` in first-name-first order (`Wiebke Rössler`).
- Parses `DD.MM.YYYY` dates and European decimal-comma amounts (`1.017,40` → `101740` cents, `-59,77` → `-5977` cents) and `ja`/`nein` permissions.
- Keeps `Kd-Nr` and `Boot` in `extra`.
- Holds the 2 impossible `31.02.2019` dates (grouped together as one job, explaining *"February 2019 only has 28 days"*) and the 3 broken emails (with the two `@@` typos grouped into one 1-click job).

---

## 3. `bramble nursery customers.csv`
**158 customer rows across 328 physical lines (156 ready immediately, 2 waiting)**

### What was wrong
- **UTF-8 BOM (`EF BB BF`)** at the start of the file (which corrupts the first column heading if not stripped).
- **Quoted multi-line fields** throughout the entire file: every `Address` spans 2 lines (`"256 Creamery Rd\r\nLittle Sedge 04033"`), and many `Notes` cells span 2 lines and contain escaped doubled quotes (`"3 x ""Annabelle"", 2 x ""Limelight"""`).
- **Combined address cell**: street, city, and postcode are packed into a single multi-line `Address` column instead of three separate columns.
- **Physical line offsets**: because every row spans 2–3 physical lines, row numbers do not match line numbers.
- **US `MM/DD/YYYY` dates** (`05/08/2019`), mixed phone formats (`+1 555 ...`, `555.277.1025`, `(555) 431-7824`, `5552267474`), and `Y`/`N`/blank opt-ins.
- **2 broken emails**: `vernon_gentry65` (starting on physical line 141) and `karen_yoder82@lakemail.` (starting on physical line 295).

### What Foxglove does
- Strips the UTF-8 BOM cleanly.
- Uses a line-aware RFC-4180 parser that handles embedded newlines and doubled quotes while tracking the exact 1-based physical start line of every record (reporting lines **141** and **295**, not record indices).
- Detects the combined multi-line `Address` column and splits it cleanly into `street`, `city`, and `postcode` (`256 Creamery Rd`, `Little Sedge`, `04033`).
- Infers `MM/DD/YYYY` date order from the column (92 rows have day > 12 in the second position), preserves `Notes` in `extra`, and holds the 2 bad emails in **Waiting**.

---

## 4. `copperleaf_report_FINAL(2).csv`
**331 customer rows across 356 physical lines (328 ready immediately, 3 waiting)**

### What was wrong
- **Printed report wrapper junk** mixed directly into the CSV:
  - 3-line title banner (`"Copperleaf Clock Repair"`, `"Client list, all"`, `"Printed 11 Nov 2026 16:42"`) plus blank line before the real heading row on line 5.
  - **6 mid-file page breaks** (lines 54–56, 105–107, 156–158, 207–209, 258–260, 309–311), each with a blank line, `"Copperleaf Clock Repair",...,"Page 2..7"`, and a repeated column heading row.
  - **End-of-report footer** (`"End of report"`, line 356) after a blank line.
- **Trailing-minus negative balances** (`21.18-`, `7.55-`, 17 rows) indicating shop credit owed to the customer.
- **Named-month dates** (`23 May 2012`, `4 Nov 2011`), commas inside quoted `Piece` values (`"Cuckoo, loud"`), and no `mayEmail` column.
- **3 broken emails**: lines 47 (`walter.padilla12 at post.example`), 242 (`fred_corrigan at post.example`), and 315 (`edward_sundberg@@shoreline.example`).

### What Foxglove does
- Strips the title banner, blank lines, all 6 page-break headers, all 6 repeated heading rows, and the footer (24 skipped lines shown transparently in the **Skipped report lines** tab; only the 331 real customers are counted).
- Parses trailing-minus accounting negatives (`21.18-` → `-2118` cents) and `D Mon YYYY` dates.
- Defaults `mayEmail` to `false` (no consent column in file), keeps `Piece` in `extra`, and holds the 3 broken emails in **Waiting** (grouping the two `" at "` emails into one job).

---

## 5. `fern-and-fable-books.csv`
**184 customer rows (179 ready immediately, 5 waiting)**

### What was wrong
- **Conversational, quirky headings** nobody hardcodes generically: `Reader`, `Lives at`, `Town`, `Zip`, `Write to`, `Ring`, `Reader since`, `Owes us`, `Newsletter`, `Favourite shelf`.
- **Missing required name** on line 171 (has `edithpapadakis88@lakemail.example` and phone, but blank `Reader`).
- **Missing both email and phone** on line 185 (`Ben Lockhart` has neither `Write to` nor `Ring`).
- **3 broken emails**: lines 57 (`meiling_knudsen24 at lakemail.example`), 91 (`olivia.palmquist@lakemail.`), and 102 (`yvonnebyrne24@@lakemail.example`).
- Dollar-prefixed money (`$0.00`, `-$88.30`, `$2,127.84`).

### What Foxglove does
- Combines content-based inference (email regex, phone digits, street patterns, ISO dates, currency, booleans, email-to-name token correlation) with semantic heading matching to map every quirky column accurately on the first try.
- Keeps `Favourite shelf` in `extra`.
- Holds line 171 (missing name), line 185 (needs an email or phone — showing both inputs side by side so typing either one clears it), and the 3 broken emails in **Waiting**.

---

## 6. `members.csv`
**506 customer rows (502 ready immediately, 4 waiting)**

### What was wrong
- **No heading row at all**: line 1 (`M91322,Karl Achterberg,...`) is a real customer and must NOT be swallowed as column names.
- **Scrambled column order**: `[Member ID, Name, Email, Phone, YYYY/MM/DD, Postcode, City, Street, Locker/Slot]`.
- No balance column and no email-consent column.
- **4 broken emails**: lines 67 (`isabelwilcox`), 154 (`eileen.fredrickson@shoreline.`), 285 (`carl.kendrick at orrinnet.example`), and 354 (`jeff.lambert@@shoreline.example`).

### What Foxglove does
- Detects strong data values (email, phone, date, postcode, street, member ID) on line 1, marks the file headerless, and keeps line 1 as customer #1 (`Karl Achterberg`).
- Infers every column purely from content and cross-column relationships: email local-part correlation identifies `Column 2` as `name`, functional dependency (`postcode → city` purity = 1.0) identifies `Column 7` as `city`, and pattern detectors identify `email`, `phone`, `since` (`YYYY/MM/DD`), `postcode`, and `street`.
- Keeps `Column 1` (`M91322`) and `Column 9` (`B9`) in `extra` (and lets the shopkeeper rename them directly on the **Columns** tab), sets `owesCents: null` and `mayEmail: false`, and holds the 4 broken emails in **Waiting**.

---

## 7. `old mill bakery.csv`
**412 customer rows across 415 physical lines (406 ready immediately, 6 waiting)**

### What was wrong
- **Tab-separated values disguised with a `.csv` extension**.
- **`Last, First` name order** (`Blanchard, Wanda`, `Cunningham, Mei-Ling`) in a single `Customer` column.
- **Two date columns** (`Since` vs `Last in`) with **2-digit years** (`10/2/12` → `2012-10-02`, `M/D/YY`).
- **Summary `TOTAL` footer row** after a blank line (line 415: `TOTAL\t412 customers\t...\t30,991.56`).
- **2 customers missing both email and phone**: lines 183 (`Steve Duarte`) and 235 (`Luis Rutledge`).
- **4 broken emails**: lines 161, 246, 350, and 406.

### What Foxglove does
- Detects tab delimiter automatically by measuring column-count consistency across lines.
- Detects `Last, First` formatting across the `Customer` column and flips names to first-name-first (`Wanda Blanchard`, `Mei-Ling Cunningham`).
- Disambiguates `Since` (`since`) from `Last in` (`extra`), expands 2-digit years in US `M/D/YY` order (242 rows have day > 12 in the second position), and keeps `Usual` and `Last in` in `extra`.
- Skips the blank line and `TOTAL` summary row (exact count matches the file's own `412 customers` total!) and holds the 2 missing-contact rows and 4 broken emails in **Waiting**.

---

## 8. `pocket_twine_customers_2026.csv`
**1,951 customer rows (1,844 unique new customers + 102 joined duplicates + 5 waiting)**

### What was wrong
- **6 rows with unquoted commas inside `ADDR1`** (`161 Cove View Dr, Apt 10`, lines 122, 175, 191, 641, 839, 1367), creating 13 columns instead of 12 and shifting every field from `CITY` onward right by one column.
- **102 duplicate customer rows** later in the file, many with ALL-CAPS names/emails (`ROBERT Underhill`, `IRENEMULLIGAN@SHORELINE.EXAMPLE`), trailing spaces (`Santoro `), updated balances/phones/departments, and blank cells where earlier rows had values.
- **6 same-name distinct people** (e.g. two different `Curtis Blanchard` customers with different emails and phones) who must NOT be merged.
- `LAST` before `FIRST`, compact `YYYYMMDD` dates (`20161217`), and `1`/`0`/blank `EMAIL_OPT_IN`.
- **5 broken emails**: lines 399, 1073, 1093, 1770, and 1879.

### What Foxglove does
- Detects wide 13-column rows and runs schema-aligned adjacent-cell merge repair, rejoining `"161 Cove View Dr, Apt 10"` cleanly so all 12 columns snap back into alignment with zero data loss.
- Combines `FIRST` + `LAST`, parses compact `YYYYMMDD` dates and `1`/`0` opt-ins, and keeps `DEPT` and `TYPE` in `extra`.
- Merges the 102 duplicate rows by normalized `(name, email)` — lower row wins wherever both say something, empty cells never erase earlier fields (including preserving `mayEmail = true` when the later row is blank!), cleaner mixed-case names are retained over ALL-CAPS duplicates, and all 6 distinct same-name customers stay separate.
- Shows the exact reconciliation (`1,844 ready + 102 duplicates joined + 5 waiting = 1,951`) and a dedicated **Duplicates joined** inspector tab.

---

## 9. `saltbox-accounts-export.csv`
**275 customer rows (269 ready immediately, 6 waiting)**

### What was wrong
- **Inverted opt-out column (`No emails`)**: marked `'x'` on 121 rows (44%) for customers who do *not* want emails, and blank on 154 rows (56%). Treating `'x'` as truthy emails every opted-out customer!
- **Accounting currency formats** in `Outstanding`: space-padded `' - '` for `$0.00`, space-padded thousands `' 1,054.14 '`, credit suffix `'59.91 CR'` (negative — shop owes customer), and accounting parentheses `'(48.94)'` (negative).
- **UK/international `DD/MM/YYYY` dates** (`23/11/2022`) with **two date columns** (`Customer from` vs `Last order`).
- **4 impossible calendar dates** in `Customer from`: `30/02/2020` (lines 15 & 94), `31/09/2023` (line 91), and `31/02/2022` (line 129).
- **2 broken emails** with `@@`: lines 18 (`nathansantoro@@shoreline.example`) and 57 (`wanda.merriweather81@@lakemail.example`).

### What Foxglove does
- Recognizes `No emails` as an inverted opt-out column (`'x'` → `mayEmail: false`, unmarked → `mayEmail: true`) and surfaces an explicit **"Inverted (opt-out)"** chip + one-click flip toggle on the **Columns** tab.
- Parses all accounting money notations cleanly (` - ` → `0`, `59.91 CR` → `-5991`, `(48.94)` → `-4894`, ` 1,054.14 ` → `105414`).
- Maps `Customer from` to `since` and keeps `Last order` and `Wood` in `extra`; infers `DD/MM/YYYY` from 172 rows with first number > 12.
- Holds the 4 impossible dates (grouping the two `30/02/2020` rows into one job with plain-English calendar explanations) and the 2 `@@` emails (one 1-click batch job).

---

## 10. `the long table.csv`
**379 customer rows (362 unique new customers + 12 joined duplicates + 5 waiting)**

### What was wrong
- **UTF-16 Little Endian encoding with BOM (`FF FE`)** AND **tab-separated values** disguised with a `.csv` extension.
- **Leading and trailing whitespace** padded around 116 guest names (`' Lillian Kellerman  '`, `'CLAIRE Reyes '`).
- **12 duplicate guest rows** with mixed capitalization (`JACK Marquardt`, `MONICA.KLINE@LAKEMAIL.EXAMPLE`), partial field updates (updated phone, balance, or preferred table), and blank cells in `first dinner`, `may we write`, and `eats`.
- **Named-month US dates** (`Jul 5, 2022`), conversational opt-ins (`Yes please` / `No thanks`), and quoted notes with doubled quotes (`"No onions, ""not even a little"""`).
- **2 rows missing a name** (lines 136 and 331) and **3 broken emails** (lines 52, 127, 169).

### What Foxglove does
- Detects the UTF-16 LE BOM and tab delimiter automatically — no garbled null bytes, no broken accents (`Renée`, `Søren`, `Zoë`).
- Trims and collapses whitespace on names, unescapes doubled quotes cleanly (`No onions, "not even a little"`), parses `Mon D, YYYY` dates and `Yes please` / `No thanks` permissions, and keeps `table` and `eats` in `extra`.
- Joins all 12 duplicate rows cleanly (preserving `mayEmail: true`, `since`, and `eats` from the earlier row while applying updated `owesCents`, `phone`, and `table` from the lower row, and keeping cleaner mixed-case names).
- Holds the 2 missing-name rows and 3 broken emails in **Waiting**.
