# Tern Street Bindery

A local reconciliation desk for Orla’s 2025 bank account. It keeps the two ledgers intact and records decisions about which lines belong together.

## Start here

```sh
./build
./run --port 8000
```

Open [the desk](http://127.0.0.1:8000/). Build uses npm and Python 3. The server, fonts, icons, illustration, sound and matching engine all run offline after that.

1. **Review** opens with 609 matched groups covering 1,626 of the 1,721 source lines. Start with Atelier Brune. Compare the similar receipts, then add a note about verifying the $15 fee. Press Enter to confirm. On the four-check deposit, try **Edit match** and remove a receipt to see the shortfall. The editor ranks the missing amount first.
2. Sort by **Biggest gap** to see the decimal shift on invoice 2263. **Separate** moves a suggestion's lines to **Unpaired**. **Keep unpaired** records a review decision without inventing a match. Similar open items such as monthly bank fees can be reviewed together.
3. **Matched** shows both sources and the reason on each row. Open a row, then use V to check it and advance. A check is an audit mark. Unmatch returns the lines to review. To combine lines already linked elsewhere, choose **All lines** in the hand-matching editor. It identifies affected groups and asks before replacing them.
4. **Balance** opens the supporting records behind each amount. The bank closes at $77,820.79 and the books at $81,685.41. The difference is −$3,864.62. The proof includes pending and unpaired lines. A zero unexplained balance means the arithmetic ties, even while work remains.
5. **Report** exports a standalone HTML summary with itemized schedules, a print view for PDF, and a CSV with one record per source line. The CSV shows each group difference once. The report includes the sensitive owner finding and any follow-up note.

### The owner alert

Seven Harlan Supply transfers totaling **$5,517.18** went to an account ending in 9038. The other thirteen transfers used 4471. Compare the flagged payments with the reimbursements and the other supplier transfers in the three evidence tabs. The shared ending, different reference format, entry attribution and amounts below the signature threshold warrant verification. A suffix and an entry name cannot establish who received or approved a payment. Ask the bank for the complete beneficiary details and contact the supplier independently.

### Keyboard and saving

| Keys | Action |
|---|---|
| J / K or ↓ / ↑ | Next or previous review item |
| Enter · E · N | Confirm the selected review, edit a match, add a note |
| M | Start a match by hand |
| Alt+B / Alt+L | Focus bank or books in the editor |
| ↑ / ↓ and Enter | Choose from search results |
| Ctrl+Enter | Save a note or confirm a manual match |
| / or Ctrl+K | Search the full year by name, reference, amount, date or ID |
| 1 through 5 | Review, Matched, Balance, Report, Owner |
| Ctrl+Z / Ctrl+Shift+Z | Undo or redo |
| H · ? · Esc | Activity history, shortcut list, close dialog |

Completed decisions, notes and undo history are saved to this browser profile at the same address and port. Use one editing tab. Clearing site data clears that work. A note follows the first source line when a group is split. Unsubmitted drafts are temporary. No edits are posted to the source CSVs or sent to anyone.

[Film mode](http://127.0.0.1:8000/?film=1) drives the live controls for one minute from the initial state. It neither loads nor saves local decisions. The original Web Audio score starts automatically where Chrome permits sound. A fresh Chrome profile can block audible autoplay. Use a recording browser with autoplay enabled, such as Chromium launched with `--autoplay-policy=no-user-gesture-required`. If blocked, the visuals proceed and a real click or keypress enables sound.

## Offline answer

```sh
./match seed/bank.csv seed/books.csv /tmp/answer.json
cmp matches.json /tmp/answer.json
python3 -m unittest -v
```

The command uses only the Python standard library and accepts paths to any year in Orla's format. The checked-in answer makes the best unattended decisions, including the 18 proposals the interactive desk initially leaves for Orla. It contains **627 groups**, **33 bank-only lines** and **11 books-only entries**. The owner alert references payments already in those groups. It makes no additional adjustment.

| Component of bank less books in the unattended answer | USD |
|---|---:|
| Opening difference from three prior checks | +306.80 |
| Cardpoint fees on 51 payouts | −1,246.61 |
| Likely wire fees | −120.00 |
| Four amount discrepancies, net | −6.84 |
| Bank-only lines, including clearance of prior checks | +127.00 |
| Less book-only entries | −2,924.97 |
| **Closing difference** | **−3,864.62** |

The matcher works in signed integer cents. It learns payer labels from invoice references and distinctive same-amount transactions, uses check numbers and Cardpoint weeks, and ranks exact single payments, combined bills and installments. It looks for the stated check count and deposit total among remaining receipts. Only then does it consider amount and date errors. The card fee estimate of 1.9% of net sales plus 30 cents per entry fits every payout to the cent. The files do not include remittance advice or the processor contract.

### Limits

The browser is built for the supplied year and desktop Chrome. The command handles new files separately. Matching uses date windows and ranked, non-overlapping candidates. It can miss unusually late installments, unfamiliar statement formats or ambiguous combinations. It considers up to five unnumbered combined entries, four installments and six deposited checks. For equivalent duplicate lines it favors an earlier original. The owner check looks specifically for repeated supplier transfers sharing a reimbursement suffix and a consistent entry name. It cannot identify account owners or certify that all other payments were legitimate.
