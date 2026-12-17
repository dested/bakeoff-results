# Foxglove: bring your customers with you

A page where a small shop drops the customer list from its old till, sees its own customers read correctly, puts right the few rows that can't be read, and can take the whole list back.

```
./build              checks that everything is there and reads the ten files once (needs Node 20 or newer, downloads nothing)
./run --port 8080    http://127.0.0.1:8080/ with an empty customer book
```

The book lives in memory, so every `./run` starts empty, as asked. `./run --port 8080 --book shop.json` keeps it on disk between runs.

## What to try first

1. Drop `seed/old mill bakery.csv`. The receipt on the right counts every row, and holds our count and sum against the TOTAL line at the bottom of the bakery's own file.
2. Press **Put 406 customers in the book**, then put the six waiting rows right. Enter saves and goes on to the next.
3. Drop the same file again. It says that everybody is already in your book, and remembers what you typed the first time.
4. Drop `seed/Halfmoon Yoga - Sheet1.csv` for rows that have the same problem and are one job.
5. Open **Receipts** and take the first list back. The second one stays.
6. `/?film=1` is the film. It has a book of its own that nothing else can see.

## How it works

- **`engine/`** reads a file: how its letters are stored (`decode`), where the columns end (`table`), what each column is (`columns`, `words`), and what each cell says (`values`). `reading` puts that together row by row. Nothing in it guesses a value: a cell is read, empty, or the reason its row waits.
- **`engine/book.mjs`** is the book. Customers aren't stored and edited. The book is the pile of rows that came in, in order, and a customer is what their rows say together. Taking a list back removes its rows and adds the pile up again, so "as they were" can't drift, even when other lists came in later.
- **`server.mjs`** has the API from the brief and the few extra addresses the page uses. No packages.
- **`web/`** is the page, as it is served. No build step. Preact and the fonts are in the folder.

### Beyond the API in the brief

- `waiting` has one entry per row. If a row has more than one thing wrong, the others are in `also`.
- `PATCH` with `""` means "leave this one empty". It answers with the value as it was read, and whether the row still waits. Something that can't be read is refused with the reason, and the row goes on saying what the file says.
- A row somebody presses "Leave this person out" on is still in `waiting`, because it isn't in the book. The receipt counts it on a line of its own.
- `added` and `changed` count what that one commit did. `changed` is customers who were in the book before and are different now. Rows that were joined inside one file are in the page's count ("Joined to somebody"), not in `changed`.
- `first name` and `last name` columns both have the field `name`.

## Calls I made

- **A US zip of four digits gets its 0 back** (Halfmoon). Every other value we can't read waits.
- **`#N/A` in a street makes the row wait.** It is a value, and it can't be read. "n/a", "none", "unknown" and "-" count as empty.
- **An empty "No emails" box is not a yes.** `mayEmail` is true only when the file says yes, or says no to "don't write".
- **A Y under a column without a heading is not permission to e-mail.** It is kept as a note.
- **Two phone columns, or two addresses:** one is used, the other is kept as a note and steps in where the first is empty. A company column steps in where a row has no first and last name.
- **The same person twice with two different amounts:** the lower row counts, as the brief says. Because that can change what somebody owes, the page lists every such pair before anything goes in, and the receipt shows the difference.
- **`N` or `0` under "Do not e-mail"** is read as "e-mail is fine". An empty cell there is not.
- **"Mrs. Karen Weiss"** keeps her title in the name, and is the same person as Karen Weiss.
- **Two rows with the same name and phone but different e-mail addresses** are two people.

## What is unfinished

- **No real shopkeeper has used it yet.** It was tried by AI testers playing shopkeepers, and against about 250 made-up lists they wrote for it. Those testers found a good part of what works now, and real people and real files will find more.
- Old Excel files (.xls) can't be opened. The page says so and says what to do. .xlsx works, but only the sheet with the most in it is read, and it has been tried on a handful of files, not on the real variety out there.
- Headings are known in about a dozen languages. A few that could mean two things, like "Baja" or "Cancellato", stay notes, so nobody gets e-mail by mistake.
- A customer who is already in the book can't be edited on the page. Only rows that wait can be typed in.
- The page speaks English only, though it reads files in about a dozen languages.
- One person at a time: if two people change the same list in two windows, the last one wins.
- On a phone it works, but it was made for the laptop on the counter.
