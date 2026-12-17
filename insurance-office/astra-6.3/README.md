# Harbor & Pine

A local claims workspace for the three lake offices. The interface is React with Inter, Source Serif 4, Lucide icons and custom SVG artwork. A Python standard-library HTTP server owns the SQLite ledger, role checks, coverage decisions, revisions, and audit trail.

## Start

```sh
./build
./run --port 8080
```

Open [the portal](http://127.0.0.1:8080/) and choose a person. The name search also matches logins. Use the profile at the bottom of the sidebar to switch users. Node and npm are needed only at build time. Python 3 and its built-in SQLite module run the server. All browser assets are local.

The first run copies `dist/start.db` to `portal.db`. Subsequent runs keep changes. To start over, stop the server and move `portal.db` to a backup location before starting again. The build regenerates the starting database and leaves the live one alone.

[Watch the one-minute morning](http://127.0.0.1:8080/?film=1) at 1920×1080. It opens Curtis's overview, signs and closes Naomi Jarvis's roof claim, schedules contact on Rachel Palmquist's overdue file, and settles Edwin Novak's glass claim. It drives the same forms and rules using a fresh in-memory database. Reloading starts over. It uses a separate header and leaves the live session, saved views and database untouched. Music and click sounds are synthesized locally. Chrome needs to allow autoplay for audible playback.

## Try a morning

| Person | First things to try |
| --- | --- |
| **Curtis Bellamy** · cbellamy · South Shore supervisor | Review the oldest approval, 26-0236. Rob's $5,000 authority is below the $6,587.84 roofing payment. Compare it with the estimate, then approve. Open the workload bars to redistribute claims. |
| **Grace Adeyemi** · gadeyemi · South Shore adjuster | Start with 61 open claims. The overdue queue is sorted by longest inactivity. Open 26-0049, set a follow-up and add a note. On 26-0100, review the partial payment and use the estimated balance. |
| **Annika Voss** · avoss · South Shore adjuster | Her payment authority is $1,000. Send a larger payment on a covered open file, then switch to Curtis to countersign. A waiting payment blocks closure. |
| **Kayla Simms** · ksimms · intake | In Customers, search for `6137` and open Oscar Kessler's policy. Use New claim to take a report and hand it to a Harbor adjuster. Intake sees intake notes and no payment ledger. |
| **Marian Oakes** · moakes · North Shore supervisor | Choose Review exceptions, filter to Former adjuster, select the nine outstanding files and use Bulk actions to reassign them. |
| **Helen Strand** · hstrand · auditor | Browse all offices, inspect the unmatched payment and the data review queue, search the activity log, and reconcile the reports. Business records are read only. |

**Lists.** Search on names, claim or customer numbers, phones and policy fragments. Customers can be grouped by customer or expanded to one row per policy. Select a header to sort. Filters include loss dates, coverage and data issues. Use Choose columns and Save view to keep a named search on this browser for this staff member. The header checkbox selects all eligible matches across pages. Bulk changes succeed or roll back together. CSV uses the same fields, order and filtered rows across pages. Amounts are numeric dollars in exports. API money is integer cents.

**Claims.** Financials shows the estimated balance after one deductible, issued amounts and pending requests. Net payment accepts the amount going out. Gross invoice calculates and checks the deduction. Approval and payment dialogs can release the reserve and close atomically. Record recovery logs money coming back. Reserves are explicit estimates of future obligations, editable independently of payments. Closing clears the reserve and follow-up. A supervisor can void a waiting payment, or the person who entered it can withdraw it. Previously issued entries cannot be edited.

**Reports.** Select a figure to see its supporting rows. The footer totals all matches. The incurred-loss calculation links separately to payments, open reserves and active policies. The charts on the overview group actual records by the relevant date. The business date, reconciliation and treatment of the original export are in [DATA.md](DATA.md).

## Keyboard

| Keys | Action |
| --- | --- |
| Ctrl K or / | Search across the workspace |
| F | Focus the current list's search box |
| ↑ ↓ and Enter | Navigate and open results |
| Space, Ctrl A, B | Toggle a claim, select all eligible matches, open bulk actions |
| Page Up / Page Down | Move between list pages |
| [ and ] | Previous or next claim in the current queue |
| Ctrl Enter | Post a note from the composer |
| N | Start a claim when authorized |
| Esc | Close dialog, clear selection or return from a claim |
| R, ? | Refresh workspace, show shortcuts |

Tab and Shift Tab reach controls, including filters, sorting, column choices, save and export. The server checks the original version on edits. To try a conflict, open a claim in two windows, save a change in one, then submit an older draft in the other. The older draft remains visible alongside recent changes until dismissed. Use separate browser profiles for different simultaneous identities.

## Verification and limits

Run `python3 -m unittest -v` after building. The tests start a temporary loopback server and use disposable databases. They exercise permission boundaries, financial rules, simultaneous retries, report controls, date endpoints, stale writes, immutable history, bulk rollback and film isolation.

This is a local, single-server application with passwordless identity selection as requested. There is no external identity provider, bank integration, email ingestion or document storage. Payments represent recorded issues in the local ledger. Calls and emails are entered by staff. Refresh to see other users' updates. The snapshot business day is fixed to match the supplied report. Historical edits that were never exported cannot be reconstructed. Unmatched funds and possible duplicate claims still require human reconciliation. The portal flags them without guessing a correction.
