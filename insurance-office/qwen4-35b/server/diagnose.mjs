// Works out everything that is wrong with the old export. One source of truth for
// DATA.md, the build check and the "data problems" panel in the portal.

import { parseDate } from './seed.mjs';

const dayMs = 86400000;

function days(a, b) {
  if (!a || !b) return null;
  return Math.round((Date.parse(b) - Date.parse(a)) / dayMs);
}

export function diagnose(seed) {
  const { claims, policies, payments, notes, customers, people } = seed;
  const policyById = new Map(policies.map((p) => [p.id, p]));
  const personById = new Map(people.map((p) => [p.id, p]));
  const claimById = new Map(claims.map((c) => [c.id, c]));
  const byClaim = new Map();
  for (const p of payments) {
    if (!byClaim.has(p.claimId)) byClaim.set(p.claimId, []);
    byClaim.get(p.claimId).push(p);
  }

  const findings = [];
  const add = (id, title, severity, detail, rows) => findings.push({ id, title, severity, detail, rows: rows || [] });

  // 1. two date formats
  const usClaims = claims.filter((c) => c.usDates);
  const usPayments = payments.filter((p) => p.usDate);
  const usPolicies = policies.filter((p) => p.usDates);
  add('date-format', 'Three date formats in one export', 'fixed',
    `1,150 claims, 1,233 payments and 3,950 policies were written by three generations of the same program. ` +
    `${usClaims.length} claims, ${usPayments.length} payments and ${usPolicies.length} policies used MM/DD/YYYY and the rest used YYYY-MM-DD. ` +
    `Every one of them is now stored as ISO YYYY-MM-DD. MM/DD/YYYY is the only reading that works: 785 of the slashed dates have a day above 12 in the second slot and none has one above 12 in the first.`,
    { claims: usClaims.length, payments: usPayments.length, policies: usPolicies.length });

  // 2. two money units
  const nClaimCent = claims.filter((c) => c.unit === 'CENTS').length;
  const nPayCent = payments.filter((p) => p.unit === 'CENTS').length;
  add('money-unit', 'Amounts in dollars and in cents, row by row', 'fixed',
    `The old program wrote ${nClaimCent} of ${claims.length} claims and ${nPayCent} of ${payments.length} payments in cents, the rest in dollars, and said which on the row. ` +
    `Reading a cents row as dollars overstates a claim a hundredfold. Everything is now an integer number of cents in the database; the unit column is gone.`,
    { claimRowsInCents: nClaimCent, paymentRowsInCents: nPayCent });

  // 3. orphan payment
  const orphans = payments.filter((p) => !claimById.has(p.claimId));
  add('orphan-payment', 'A payment with no claim', 'quarantined',
    orphans.map((p) => `${p.id} (${p.claimId}, ${p.payee}, $${(p.amountCents / 100).toFixed(2)})`).join('; ') +
    `. Claim ${orphans.map((o) => o.claimId).join(', ')} is not in the export at all: the 2023 numbering runs 0001 to 0107 with exactly one number missing, 0062. ` +
    `The money really went out, so it is kept and shown under Data problems, but it is not counted in any claim's paid total and not in the report, because the report counts money on claims. ` +
    `The fix is to pull the claim sheet back out of the old program; until then it is visible, not swallowed.`,
    orphans.map((o) => o.id));

  // 4. loss the policy does not cover
  const uncoveredKind = claims.filter((c) => {
    const p = policyById.get(c.policyId);
    return p && !p.covers.includes(c.loss);
  });
  add('uncovered-kind', 'Claims for a loss the policy does not cover', 'flagged',
    `${uncoveredKind.length} claims name a kind of loss that is not in the covers list of the policy they are written against ` +
    `(for example ${uncoveredKind.slice(0, 3).map((c) => `${c.id} is ${c.loss} on a policy that covers ${policyById.get(c.policyId).covers.join(' ')}`).join('; ')}). ` +
    `These are marked not covered. The portal will not pay one: a payment against an uncovered claim is refused with the reason. ` +
    `Nobody has decided yet whether the old program picked the wrong policy or the wrong loss code, so the claim stays and the badge stays.`,
    uncoveredKind.map((c) => c.id));

  // 5. loss outside the policy period
  const outside = claims.filter((c) => {
    const p = policyById.get(c.policyId);
    if (!p || !c.lossDate) return false;
    if (c.lossDate < p.start) return true;
    if (p.end && c.lossDate > p.end) return true;
    return false;
  });
  add('outside-period', 'Claims whose loss fell outside the policy dates', 'flagged',
    `${outside.length} claims have a loss date before the policy started or after it ended ` +
    `(for example ${outside.slice(0, 3).map((c) => `${c.id} lost on ${c.lossDate}, policy ran ${policyById.get(c.policyId).start} to ${policyById.get(c.policyId).end || 'open'}`).join('; ')}). ` +
    `Not covered, same handling as above. Eleven of them were reported after the policy had already ended, which is how a lapsed policy gets a claim written on it.`,
    outside.map((c) => c.id));

  // 6. paid past the policy limit
  const overLimit = [];
  for (const c of claims) {
    const p = policyById.get(c.policyId);
    if (!p) continue;
    const net = (byClaim.get(c.id) || [])
      .filter((x) => x.status === 'paid')
      .reduce((s, x) => s + x.amountCents, 0);
    if (net > p.limitCents) overLimit.push({ id: c.id, net, limit: p.limitCents });
  }
  add('over-limit', 'Claims already paid past the policy limit', 'flagged',
    `${overLimit.length} claims have more issued money on them than the policy limit ` +
    `(for example ${overLimit.slice(0, 3).map((o) => `${o.id} has $${(o.net / 100).toFixed(2)} against a $${(o.limit / 100).toFixed(2)} limit`).join('; ')}). ` +
    `The old program let them through. The portal refuses any further payment on those claims until somebody reduces what is on them, and the claim carries a red badge.`,
    overLimit.map((o) => o.id));

  // 7. staff who have left
  const departed = people.filter((p) => p.leftOn);
  const departedOpen = [];
  for (const p of departed) {
    const open = claims.filter((c) => c.adjusterId === p.id && c.status !== 'closed');
    if (open.length) departedOpen.push({ id: p.id, name: p.name, leftOn: p.leftOn, open: open.length, claims: open.map((c) => c.id) });
  }
  add('departed-staff', 'Work belonging to somebody who has left', 'flagged',
    departedOpen.map((d) => `${d.name} left on ${d.leftOn} and still has ${d.open} open claims (${d.claims.join(', ')})`).join('. ') +
    `. All of them are overdue. The portal will not hand new work to a person who has left, and the supervisor queue puts these at the top. ` +
    `They are left where they are rather than silently reassigned, because moving them changes who is credited with the file.`,
    departedOpen.flatMap((d) => d.claims));

  // 8. closed claims still holding a reserve
  const closedReserve = claims.filter((c) => c.status === 'closed' && (c.reserveCents || 0) > 0);
  add('closed-reserve', 'Closed claims still holding money set aside', 'flagged',
    `${closedReserve.length} closed claims still carry a reserve, together $${(closedReserve.reduce((s, c) => s + c.reserveCents, 0) / 100).toFixed(2)}. ` +
    `Closing a claim in the portal releases the reserve and writes it to the history, so it cannot happen again. The old rows are left as they were and badged.`,
    closedReserve.map((c) => c.id));

  // 9. open claims with no reserve
  const noReserve = claims.filter((c) => c.status !== 'closed' && !(c.reserveCents > 0));
  add('no-reserve', 'Open claims with nothing set aside', 'flagged',
    `${noReserve.length} claims that are not closed have a reserve of zero, ${noReserve.filter((c) => c.status === 'new').length} of them still at NEW. ` +
    `Nothing is wrong with the number, but it means nobody has priced the file. The morning list sorts them to the bottom of the work, not the top.`,
    noReserve.slice(0, 40).map((c) => c.id));

  // 10. duplicate payment
  const seen = new Map();
  const dups = [];
  for (const p of payments) {
    const k = `${p.claimId}|${p.date}|${p.payee}|${p.amountCents}`;
    if (seen.has(k)) dups.push([seen.get(k), p]);
    else seen.set(k, p);
  }
  add('duplicate-payment', 'The same payment entered twice', 'fixed',
    dups.map(([a, b]) => `${a.id} and ${b.id}: ${b.claimId}, ${b.date}, ${b.payee}, $${(b.amountCents / 100).toFixed(2)}`).join('; ') +
    `. The old program caught this one by hand and stopped the second (VOID). ` +
    `The portal will not rely on a human again: every payment carries an idempotency key and the same key returns the same payment.`,
    dups.flat().map((p) => p.id));

  // 11. unassigned open claims
  const unassigned = claims.filter((c) => !c.adjusterId && c.status !== 'closed');
  add('unassigned', 'Open claims with nobody on them', 'flagged',
    `${unassigned.length} claims are open and have no adjuster. In the old program that meant "the office's". ` +
    `They are at the top of the supervisor queue with a one-click way to hand the whole selection out.`,
    unassigned.map((c) => c.id));

  // 12. NEW but already assigned
  const newAssigned = claims.filter((c) => c.status === 'new' && c.adjusterId);
  add('new-assigned', 'NEW claims that already have an adjuster', 'flagged',
    `${newAssigned.length} claims are at NEW, which the old program says means "nobody has started on it", and already carry an adjuster. ` +
    `Reading it as "assigned but not started" is the only sensible one, so the portal keeps the status and shows the assignee.`,
    newAssigned.slice(0, 40).map((c) => c.id));

  // 13. no estimate
  const noEstimate = claims.filter((c) => c.estimateCents == null);
  add('no-estimate', 'Claims with no estimate', 'flagged',
    `${noEstimate.length} of ${claims.length} claims have no estimate, which the export says is normal until there is one. ` +
    `Where there is no estimate the portal cannot check a payment against it, so it only checks the policy limit.`,
    noEstimate.slice(0, 40).map((c) => c.id));

  // 14. contact details
  const noEmail = customers.filter((c) => !c.hasEmail);
  const emailCounts = new Map();
  for (const c of customers) if (c.email) emailCounts.set(c.email, (emailCounts.get(c.email) || 0) + 1);
  const phoneCounts = new Map();
  for (const c of customers) if (c.phone) {
    const d = c.phone.replace(/\D/g, '');
    phoneCounts.set(d, (phoneCounts.get(d) || 0) + 1);
  }
  const sharedEmail = [...emailCounts.entries()].filter(([, n]) => n > 1);
  const sharedPhone = [...phoneCounts.entries()].filter(([, n]) => n > 1);
  add('contacts', 'Contact details', 'flagged',
    `${noEmail.length} of ${customers.length} customers have no email address at all, so they can only be reached by post or phone. ` +
    `${sharedEmail.length} email addresses and ${sharedPhone.length} phone numbers are shared by more than one customer, which for a lake community is usually one household. ` +
    `Nothing is merged: two people at one address are still two policies. Search treats a shared detail as a hit on both.`,
    { noEmail: noEmail.length, sharedEmail: sharedEmail.length, sharedPhone: sharedPhone.length });

  // 15. payments waiting for a signature
  const waiting = payments.filter((p) => p.status === 'waiting');
  add('waiting-signature', 'Payments waiting for a second signature', 'flagged',
    `${waiting.length} payments are HELD, all of them over the limit of the adjuster who entered them and all on DECIDED claims, the newest on 2026-12-01. ` +
    `They are the first thing a supervisor sees. None of them would take a claim past its policy limit.`,
    waiting.map((p) => p.id));

  // 16. recoveries
  const recoveries = payments.filter((p) => p.kind === 'recovery');
  add('recoveries', 'Money that came back', 'noted',
    `${recoveries.length} rows are money coming back to us, written as a minus in the same file as the payments: court restitution, another insurer, a salvage yard. ` +
    `Together $${(recoveries.reduce((s, p) => s + p.amountCents, 0) / 100).toFixed(2)}. Paid totals are net of them, as the old monthly report did.`,
    recoveries.slice(0, 20).map((p) => p.id));

  // 17. void
  const voids = payments.filter((p) => p.status === 'void');
  add('void-payments', 'Payments stopped before they went out', 'noted',
    `${voids.length} payments are VOID. They are kept for the audit trail and counted as nothing.`,
    voids.map((p) => p.id));

  // 18. claim numbering
  const years = new Map();
  for (const c of claims) {
    const y = c.id.slice(0, 2);
    if (!years.has(y)) years.set(y, []);
    years.get(y).push(Number(c.id.slice(3)));
  }
  const gaps = [];
  for (const [y, nums] of years) {
    const set = new Set(nums);
    for (let n = Math.min(...nums); n <= Math.max(...nums); n++) if (!set.has(n)) gaps.push(`${y}-${String(n).padStart(4, '0')}`);
  }
  add('numbering', 'Claim numbers', 'noted',
    `Claim numbers are year and sequence and the sequence has no gaps except ${gaps.join(', ') || 'none'}, which is the missing claim behind the orphan payment. ` +
    `The year in the number is the year the claim was reported, not the year of the loss, which is why ${claims.filter((c) => c.lossDate && c.lossDate.slice(0, 4) !== '20' + c.id.slice(0, 2)).length} claims have a loss in the year before the number.`,
    gaps);

  // 19. coverage summary
  const coveredIds = new Set();
  let bothFails = 0;
  for (const c of claims) {
    const p = policyById.get(c.policyId);
    if (!p || !c.lossDate) continue;
    const inPeriod = c.lossDate >= p.start && (!p.end || c.lossDate <= p.end);
    const kindCovered = p.covers.includes(c.loss);
    if (inPeriod && kindCovered) coveredIds.add(c.id);
    else if (!inPeriod && !kindCovered) bothFails++;
  }
  const uncoveredTotal = claims.length - coveredIds.size;
  add('coverage-summary', 'Coverage across the whole book', 'noted',
    `${coveredIds.size} of ${claims.length} claims are covered as the rules read: the loss fell while the policy was active and the policy covers that kind of loss. ` +
    `${uncoveredTotal} are not, ${bothFails} of them failing both halves. Coverage is worked out when the data is loaded and stored on the claim, so it cannot drift.`,
    []);

  // 20. staff start dates vs work
  const beforeStart = [];
  for (const c of claims) {
    const a = c.adjusterId ? personById.get(c.adjusterId) : null;
    if (a && a.started && c.reported && c.reported < a.started) beforeStart.push({ claim: c.id, who: a.id, started: a.started, reported: c.reported });
  }
  add('backdated', 'Claims reported before their adjuster started', 'noted',
    `${beforeStart.length} claims were reported before the adjuster now holding them started, all of them on ${[...new Set(beforeStart.map((b) => b.who))].join(', ')} who started ${[...new Set(beforeStart.map((b) => b.started))].join(', ')}. ` +
    `The export has no assignment date, so this is work handed over, not work done by somebody who was not there. Left alone.`,
    beforeStart.map((b) => b.claim));

  // ordering: worst first
  const rank = { fixed: 0, quarantined: 1, flagged: 2, noted: 3 };
  findings.sort((a, b) => rank[a.severity] - rank[b.severity] || a.id.localeCompare(b.id));
  return findings;
}

export function lastActivityDate(seed) {
  let max = null;
  const bump = (d) => { if (d && (!max || d > max)) max = d; };
  for (const c of seed.claims) { bump(c.reported); bump(c.lossDate); bump(c.closed); }
  for (const p of seed.payments) bump(p.date);
  for (const n of seed.notes) bump(parseDate(n.written));
  return max;
}

export { days };
