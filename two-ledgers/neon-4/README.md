# Tern Street Bindery — Bank & Books Reconciliation Ledger

Built for Orla at Tern Street Bindery: an offline reconciliation engine (`./match`) and desktop ledger workbench (`./run`) that ties out the bank statement (`bank.csv`) and bindery books (`books.csv`) down to the penny, keeps her judgment list short, makes manual matching fast from the keyboard, prepares an accountant-ready handover, and surfaces deliberate misconduct with clear evidence.

## What Is Included

| Path | Description |
|---|---|
| `./build` | Builds the offline frontend bundle (`web/dist/`) and regenerates `matches.json` from `seed/`. |
| `./run --port <n>` | Serves the finished offline application at `http://127.0.0.1:<n>/` using Python 3 stdlib (zero runtime dependencies, zero network access). |
| `./match <bank.csv> <books.csv> <out.json>` | Pure Python 3 stdlib reconciliation and forensic engine. Matches any year of the same two CSV formats in under 1 second offline. |
| `matches.json` | Complete 2025 reconciliation answer for `seed/bank.csv` and `seed/books.csv`. |
| `matcher/reconcile.py` | Multi-stage deterministic matcher, entity/alias learner, global check-deposit subset solver, typo detector, and forensic anomaly detectors. |
| `server/server.py` | Offline local HTTP server serving static assets, dataset API, persistent workspace state, live CSV upload reconciliation, and exports. |
| `web/` | React + TypeScript + Vite editorial ledger UI with bundled `@fontsource` fonts (Newsreader, Inter, IBM Plex Mono) and Web Audio foley. |

## What to Try First

1. **Start the app**:
   ```bash
   ./build
   ./run --port 8765
   ```
   Open `http://127.0.0.1:8765/`.
2. **Work through "Needs Thought" (keyboard-first)**:
   - Hundreds of slam-dunk lines (611 groups, ~95% of 2025) are already matched before you sit down.
   - Only 29 prioritized cards remain, ordered largest-dollar first. Use `J`/`K` (or arrow keys) to move through them and inspect the Marl Bay digit transposition (`$504.12` vs `$540.12`, highlighted digits `04` ↔ `40`), Ida Thornbury's decimal shift (`$52.40` vs `$5.24`), St. Brannoc's 65-day date typo (`INV 2491`), and the grouped `PAGEWRIGHT SOFTWARE` recurring debit. Press `Enter` to confirm or `M` to send any item to the Manual Workbench.
3. **Match by hand in "Manual Workbench"**:
   - Select 1 to N lines on either side (`Space` / click, `Tab` to switch panes) — for example `E0520` (`$305.65`) with `B0336` (`$150.00`) and `B0381` (`$155.65`). Watch the bottom bar update live until `Diff $0.00` locks in green, then press `Enter`.
   - Switch to `All` on either pane (or open **Auto-Matched**) to expand any batch (such as a Cardpoint weekly payout or 4-check deposit) and click **Split** to take any match apart again.
   - Refresh the browser or restart `./run` — your decisions persist automatically (use **Reset to Auto-Match** in the sidebar to start over).
4. **Verify that every cent adds up in "Balance Proof"**:
   - Inspect the Jan 1 opening tie-out (`$31,846.22 − $306.80 = $31,539.42`) and the two-column Bank ↔ Books proof (`$78,380.02` adjusted cash balance). Click any dollar figure to open the Line Inspector Drawer showing the exact bank and book lines behind it.
5. **Review "Accountant Handover"**:
   - View the self-contained reconciliation pack with adjusting journal entries, one-sided registers, Print Pack formatting, CSV export, and live `matches.json` export.
6. **Open "For the Owner"**:
   - Inspect the forensic briefing on **Colm Pell**, who directed 7 transfers totaling **$5,517.18** labeled `Harlan Supply` into bank account `..9038` (his own expense reimbursement account) using sequential `HS-88xx` references entered solely by `colm`, with every payment structured below Orla's `$1,000` dual-signature threshold while legitimate Harlan Supply payments continued to `..4471`. Click any dot on the threshold scatter chart or any row in the table to inspect the bank lines side by side with Colm's personal reimbursements.
7. **Watch the 60-second film**:
   - Open `http://127.0.0.1:8765/?film=1` in a fresh 1920×1080 window. It starts automatically with sound, reviews the auto-matched ledger, clears three items that took thought (an unlabeled 4-invoice batch, a digit transposition typo, and a 2-to-1 manual installment match), inspects Balance Proof and Handover, and reveals the owner briefing. It starts from the exact same clean state every time and persists nothing.

## 2025 Reconciliation Summary (`matches.json`)

- **627 matches** (646 bank lines ↔ 1,031 book entries): exact 1-to-1s, 51 Cardpoint weekly payouts (learned 1.9% + $0.30/entry fee model), 31 check deposit batches (globally solved), 14 installment invoices, 6 international wires ($15–$25 fees), 4 amount typos (3 digit transpositions, 1 decimal shift), 1 date typo (`E0426`), and automatically learned company aliases (`BIRCH GROUP HOLDINGS` → Lantern Hill Inn, `MK HOSPITALITY LLC` → Bluebell Tea Room).
- **33 `only_in_bank`**: 3 prior-year checks (`1035`, `1037`, `1039`, `-$306.80`), 12 monthly account charges (`-$222.00`), 4 quarterly interest credits (`+$27.53`), 8 recurring unrecorded `PAGEWRIGHT SOFTWARE` direct debits (`-$232.00`), 4 unrecorded customer receipts (`+$1,234.16`), and 2 duplicate vendor payments to recover (`-$373.89`: Calfskin & Cloth `B0388`, Beaver Dam Freight `B0458`).
- **11 `only_in_books`**: 6 duplicate invoice entries (`$2,365.74`) and 5 Dec 29–31 year-end in-transit items (`+$559.23` net).
- **1 `tell_the_owner`**: Colm Pell (`B0182`, `B0238`, `B0296`, `B0375`, `B0435`, `B0527`, `B0601` / `E0281`..`E0911`, `$5,517.18` diverted to `..9038`). Legitimate vendor account switchover (`Marlow Paper ..2210 → ..6655`) is recognized as clean and not falsely flagged.

## What Is Unfinished / Known Limitations

- **Single-currency / single-account assumption**: Designed for one bank account in USD dollars and cents matching the `bank.csv` / `books.csv` schema in `seed/`.
- **Check deposit batch solver with amount typos**: The global check-deposit solver finds exact subset sums for `DEPOSIT N CHECKS`; if a customer check inside a multi-check deposit also has a book entry typo, it stays open for Orla to match manually in the Workbench rather than guessing.
- **CSV export of custom uploaded years**: Uploading a new year's CSVs via **Load Another Year…** runs the full reconciliation engine live in-browser and supports full editing and JSON/CSV export, while persistent server state is scoped to the active `seed/` dataset hash.
- **Mobile layout**: Optimized for desktop/laptop screens (1280px–1920px wide) where side-by-side ledgers are practical for bookkeepers.
