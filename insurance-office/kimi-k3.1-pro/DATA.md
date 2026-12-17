# Data migration and reconciliation

## Source and import

The source is the legacy export taken on the evening of **2026-12-01**. The original files are read-only inputs; the portal neither edits nor regenerates them. `build` accepts a complete `seed/` directory or the supplied flat project-root layout, validates UTF-8 and CSV structure, and builds a temporary SQLite database before atomically replacing `data/portal.sqlite`.

Imported row counts are checked on every build:

| Source | Rows imported |
|---|---:|
| People / logins | 24 |
| Customers | 2,400 |
| Policies | 3,950 |
| Claims | 1,150 |
| Payments, including recoveries | 1,233 |
| Notes | 9,592 |

Every legacy claim, policy, customer, payment, note, person, and code is retained with its original ID. Claim/payment `USD` and `CENTS` units are normalized to integer cents; dates become ISO `YYYY-MM-DD`. Database claim and payment statuses retain the source’s uppercase representation, while the required public claim API returns lowercase statuses. Money is never stored as a JavaScript floating-point dollar value.

The build enforces foreign keys and indexes, checks expected source and exception counts, runs `PRAGMA foreign_key_check` and `PRAGMA integrity_check`, and validates the generated history. It fails rather than presenting a partial import as complete.

## What was wrong, and what the portal does

There are **98 visible source exceptions**. They are available in **Data quality**, scoped to the signed-in person’s access. No unsupported correction was invented to make the export look clean.

| Finding | Count | Treatment |
|---|---:|---|
| Payment references a missing claim | 1 | **P30440**, issued 2023-05-16 for **$1,284.60** to Two Ladders Roofing, refers to original claim **23-0062**, which is absent. Its `raw_claim_id` and ledger row are preserved, but `claim_id` is `NULL`; no claim was fabricated. It is quarantined in the auditor exception queue and cannot be approved or attached through the UI. |
| Open work assigned to a departed adjuster | 9 | These remain assigned to **Walt Fenner (`wfenner`)**, who left **2026-08-14**, so historical ownership is not rewritten. Each claim is flagged for handoff. Intake or the office supervisor can assign an active adjuster in the same office. Walt cannot sign in. |
| Existing payments exceed the policy limit | 6 | Existing ledger entries are preserved and flagged. New positive payments that would increase exposure beyond the limit are rejected with the remaining amount; valid recoveries can still be recorded. |
| Loss type is absent from policy coverage | 26 | Coverage is shown as uncovered and new positive payments are rejected. Claim facts and historical payments remain readable for review. |
| Loss occurred outside the policy’s active period | 28 | The policy dates and loss date are shown together and new positive payments are rejected. No policy period was extended to hide the conflict. |
| Closed claim still has a reserve | 23 | The reserve is not silently cleared. These claims are flagged; an authorized adjuster or supervisor can explicitly reduce the reserve to zero. Closing with a nonzero reserve remains possible so legacy behavior is not mistaken for a financial rule, but it creates a visible exception. |
| Net issued amount is negative after recoveries | 5 | Negative ledger amounts remain recoveries, not deleted or rewritten as positive payments. The claim and reports show the resulting negative net paid amount for investigation. |

The orphan payment is intentionally included in the **auditor’s global paid total**, because the old all-office cash report counted every issued payment. It cannot belong to an adjuster or office claim scope without its missing claim, so it is not added to any team or adjuster total. This is a scope difference, not a missing row.

## History and notes

The source contains notes but no standalone field-change audit table. The import creates **2,616 provenance events** without inventing intermediate edits:

- one initial `status: new` event for each of the 1,150 claims;
- one payment event for each of the 1,232 payments attached to an existing claim;
- one approval event for each source payment with a recorded second signature.

The orphan has no claim history because its claim does not exist. Its exception retains the available evidence. The 9,592 source notes remain separate chronological records with their original author and timestamp.

Portal reserve, assignment, status, note, payment, and approval actions add actual user-attributed events. New timestamps use a deterministic sequence beginning after the latest source activity on the business date. API history is oldest first; the visual timeline presents newest activity first for daily work. SQLite triggers reject both `UPDATE` and `DELETE` on history, including administrative changes made through the application.

## Financial rules and report definitions

- **Coverage:** the loss date must be inside the policy period and the loss code must appear in the policy’s covered codes.
- **Deductible:** the payment API accepts the amount to go out **after deductible** and never subtracts it again. The payment dialog suggests estimate minus the one claim deductible and prior gross issued/held payments, while allowing an authorized user to enter a different justified amount.
- **Policy limit:** positive issued and held payments, less recoveries, are exposure. A new positive payment cannot increase that exposure above the policy limit. Held payments count so two pending requests cannot jointly bypass the cap.
- **Net paid:** issued payments, including negative recoveries; held and void payments are excluded. Closed claims remain in paid totals.
- **Open claims / reserve:** every claim not `CLOSED`, and the sum of those claims’ reserves.
- **Overdue:** an open claim whose latest source/portal note, payment, or reported date is more than 30 days before **2026-12-01**.

The clean-build API reconciliation is:

| Scope | Open claims | Open reserve (cents) | Net paid (cents) | Overdue |
|---|---:|---:|---:|---:|
| Priya Raman / own claims | 36 | 10,580,000 | 22,711,819 | 4 |
| Marian Oakes / North Shore | 151 | 59,240,000 | 179,632,569 | 35 |
| Curtis Bellamy / South Shore | 186 | 79,150,000 | 175,225,905 | 37 |
| Ruth Tanaka / Harbor | 120 | 40,425,000 | 145,279,624 | 20 |
| Helen Strand / auditor, all records | 457 | 178,815,000 | 500,266,558 | 92 |

The three team paid totals sum to **500,138,098 cents**. The auditor total is **128,460 cents higher**, exactly orphan **P30440**. Open and overdue totals sum across the three teams; open reserves do as well.

## Remaining source limitations

The export does not contain enough evidence to reconstruct claim **23-0062**, infer correct coverage for the exceptions, or decide which departed-adjuster claim should belong to which current adjuster. Those decisions remain explicit operational work. The portal makes the affected records and their financial impact visible rather than silently dropping, repairing, or reallocating them.
