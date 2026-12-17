# What Pinwheel can promise

## What we have to trust

The contract is in [vendor/VENDOR.md](vendor/VENDOR.md). A request can become zero, one or two debits. All debits from it occur within six seconds of sending. A successful reference lookup is complete for changes at least two seconds old. It can omit newer changes. Entries have stable IDs, amounts and references. A refund targets one ID, is idempotent, and a successful refund response confirms the return. No one else charges or refunds against our references.

We need durable local storage that honors sync, a clock that measures elapsed time across restarts without jumping forward, and the same merchant ledger on return. The timing bound includes request delivery. If a charge can first appear arbitrarily late, an empty ledger can never prove that retrying is safe.

## Acceptance and replay

`src/engine.ts` stores each order, its unique client key, a due time and an append-only history in SQLite. Intake does no provider I/O. The client gets its ID after the transaction commits with WAL and FULL synchronous writes. Concurrent work shares a commit. A unique key and a single writer serialize repeat submissions. A lost response can be recovered by submitting the same key. Checkout persists its pending key across reloads and uses it until the order is recovered.

An interrupted transaction has either committed or rolled back. No request can leave the worker on behalf of an uncommitted order. A machine that loses its disk, runs out of space or cannot complete a local commit in time cannot promise fast acceptance. Vendor outages alone do not block intake.

## Never ask twice for money that may be there

1. Save the attempt and its in-flight marker before the HTTP POST. Use the shop order ID as the reference. Exclude the order from dispatch while any request is in flight. Never follow a redirect or replay a charge on a transport error.
2. Record the reply, or record the absence of one. A 201, 402, 429, 5xx, disconnect, timeout or event cannot by itself cause another charge or a final status. Webhooks are journaled and may bring a lookup forward.
3. Start looking early for positive evidence and duplicates. For negative evidence use a successful lookup **started at least 8.25 seconds after dispatch**. This covers six seconds for a late charge and two seconds for visibility, with a quarter-second margin. An empty response to an earlier read is inconclusive even if it arrives late.
4. An authoritative empty list and an explicit declined response for this attempt produce `failed`. Other empty outcomes authorize a new attempt only after that same barrier. Contradictory evidence, such as a reported success followed by a definitively empty ledger, blocks charging and flags review.
5. On finding payment, persist the first retained charge ID. This closes the charge path permanently. A lone early payment stays under verification until the final count can be trusted. The receipt explains why. A paid order never becomes working or failed. A refused order never becomes working or paid.

## Return any excess

Before sending a refund we persist the keeper and the extra IDs. We only refund extras. We confirm a return by its successful response or its ledger status. A lost reply leads to another check and, if necessary, another refund of the **same** ID. A lagging list cannot undo a confirmed refund. Once both possible debits have been found and the excess is confirmed returned, the order can be paid immediately. An early resolution still gets a final audit. A duplicate may be visible to the bank before it is visible to us. We cannot promise instant bank posting or a refund while the provider is unreachable.

## Recovery

The OS releases the per-port process lock on death. At startup we resume scheduled work from the database. An outstanding charge intent could have been interrupted on either side of the network send. We give it a fresh full safety window from restart before allowing a negative decision. Interrupted reads can be repeated. Interrupted refunds reuse the recorded ID. History and state updates share transactions. A crash before a reply is saved leaves an explicit interruption in history on restart. There is no way to reconstruct an unrecorded network reply byte for byte.

In the default embedded mode, `src/prepare.ts` builds a local copy of the supplied vendor with a persistence hook for its own in-memory collections and an exposed listening port. The original files remain unchanged. A separate bank database saves each monetary change synchronously. Future timers can disappear on power loss. A debit that never happened is handled by the normal absence check. The worker uses only the public HTTP protocol in both modes.

## What the shop sees

The worker limits concurrent requests. A health probe checks a reserved reference about once a second. A 503, a broken connection, or sustained failure with unsuccessful probes pauses new work. Existing calls can still complete. A successful fresh probe resumes the queue. The desk distinguishes an unavailable provider from a lost connection to Pinwheel. Slow or erroneous samples can also flag unsteady service. Probe history starts fresh after a process restart.

Waiting includes both queued orders and unresolved requests. In doubt sums one order value for each payment being verified, including a possible second debit, and the amount of known extras awaiting return. A queued order contributes zero. This measures orders exposed to uncertainty. We cannot see the cardholder's balance. Refunded sums confirmed returns. Review flags identify contradictions, four or more attempts, outstanding refunds on orders older than 45 seconds, or a minute of waiting. They never authorize a manual second debit.

## Eventual completion

There is no retry ceiling or order expiry. With finite backlog, a running worker and eventual responsive, conclusive provider operations, every accepted order reaches a final state. With a healthy provider, even an uncertain empty attempt normally needs only the remainder of one safety window and one fresh attempt with its own check. An endless outage, permanent ambiguity, perpetual refund errors or contradictory books cannot be solved by declaring success or refusal. Orders remain visible and the worker keeps checking.
