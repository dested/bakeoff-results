# Foxglove customer import

Foxglove reads a shop’s customer export, lets the owner check the people and balances, and imports the ready rows into one searchable book. The first pass through the ten supplied files finds **5,056 customer rows**. There are 4,889 additions, 114 rows joined with other rows, and 53 waiting for corrections. [FILES.md](FILES.md) breaks this down by shop.

## Run locally

Use Node with npm and Python 3.10 or newer. The build installs pinned frontend packages, checks the TypeScript and bundles the scripts, styles, fonts and artwork. The server uses only the Python standard library. Nothing needs the internet after the build.

```sh
./build
./run --port 8080
```

Open [Foxglove](http://127.0.0.1:8080/). Each ordinary launch starts empty. All tabs use the same book for the lifetime of that server, including after closing and reopening the browser.

To keep the book across **server restarts**, use the same local snapshot file on each launch. This optional mode also keeps pending corrections and undo history. Store the snapshot privately because it includes customer data and the original exports in recoverable form.

```sh
./run --port 8080 --book /path/to/foxglove.json
```

## Try this first

1. Choose **Try a sample file** or drop `seed/pocket_twine_customers_2026.csv`. The ordinary sample uses the real book. Uploading alone makes no changes to customers.
2. Select a customer to see their full address, extra details and source values. Under **Columns**, change any assignment using its menu. A displaced column goes to **Keep as extra**. The first commit locks those choices for this file.
3. Look at **Matches** and select line 322 to compare the two records. Choose **Import 1,946 rows**. Check that 1,844 new customers plus 102 joined rows plus five waiting rows equals 1,951.
4. Open the waiting rows. Remove Carmen’s doubled @. Use **Fix together** for the two written-out “at” symbols. For this fictional shop, append `example` to both incomplete addresses ending in a dot. Check the previews and import the five corrected rows.
5. Search the book for Carmen. Open **Import history** and undo the file. This removes both rounds of additions together.

To try a different problem, import Halfmoon Yoga. Its nine shortened phone numbers need original digits. If the shop wants to keep just the emails, the group editor can explicitly clear those numbers. Any row still missing a way to reach the customer will continue to wait.

## Film

[Open the 60-second demonstration](http://127.0.0.1:8080/?film=1) at 1920 × 1080. A scripted pointer drops the actual Pocket & Twine file and operates the same controls, server and validation as an interactive session. Each opening has its own temporary book. It never writes a snapshot or touches the normal book. The browser releases the temporary session on page exit, with idle expiry as a fallback.

The original instrumental score and interaction sounds use Web Audio. Playback starts automatically where audible autoplay is permitted. Chrome profiles which block autoplay require a genuine interaction for sound. For unattended recording, use a Chrome launch that permits sound, such as `--autoplay-policy=no-user-gesture-required`. The visual workflow runs independently of audio permission.

## How it works

- `reader.py` handles text encodings, delimiter scoring, CSV quoting, physical line numbers, report furniture and column inference. `headings.json` contains reusable heading vocabulary. Value patterns, uniqueness, address neighbours and overlap with email names help interpret opaque and missing headings. No file names select a parser.
- `values.py` validates dates, email addresses, phone numbers, balances and permissions. Amounts are parsed directly into integer cents. Explicit zero and false are retained. Unknown values are null. The API preserves phone formatting and email case. Matching ignores case and whitespace and compares phone digits including country codes when both emails are absent.
- `book.py` keeps the source rows, edits and commit order. Each customer’s later filled cells win within an import, including when an earlier row is fixed last. The same ordered replay computes the preview, updates the book and undoes an entire file while retaining other files’ contributions. An unchanged customer counts as a match with no update.
- `server.py` implements the public API and the page’s additional endpoints. The public import summary lists the first outstanding issue per waiting line. The page shows all issues. Row patches use text as entered. For a balance correction, `"12.50"` means 1250 cents. A commit reports only changes made by that call.
- `web/` holds the React interface, film driver and soundtrack. The artwork in `public/` is local SVG. DM Sans, Fraunces and Lucide icons are bundled from npm.

Run `python3 -m unittest -v` to exercise all ten files, representative values and line numbers, header inference, repeated commits, overlapping imports, isolated sessions, repair order and undo after restarting with a snapshot.

## Limits

- Intended for delimited text from small shops. Export native spreadsheet workbooks to CSV first. The server limits uploads to 25 MiB and tables to 500 columns. Review data lives in memory. A single loopback server owns the book, without authentication or multi-user conflict handling.
- Some files have multiple plausible readings. The date reader uses evidence from the column. Without evidence it defaults to month first, or day first for European-style files. Check slash dates under **Columns** and use YYYY-MM-DD for explicit corrections. Two-digit years 00–49 mean 2000–2049. ZIP-labelled numbers are padded to five digits. The display currency defaults to USD, with EUR and GBP inferred from headings or amounts. There is no exchange-rate conversion.
- The reader handles common Western text encodings and address patterns. Unusual scripts in legacy encodings, unmatched quotes, arbitrary report layouts and multiple independent tables in one file can require a fresh export. Automatic assignments can be wrong, especially with short, heading-free lists. The preview and source values are available before import.
- No service verifies whether an address or phone number actually reaches someone. Corrections need the shop’s knowledge. Only saved edits persist when switching files or closing the browser.
