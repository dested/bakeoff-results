import type { ClaimRow, Policy } from '../shared/types.ts';
import { daysBetween, MONTHS, policyState, sayDate } from '../shared/dates.ts';
import { LOSS_SHORT, PRODUCTS } from '../shared/rules.ts';
import { usd } from '../shared/money.ts';
import type { Column, Facet } from './ui/List.tsx';
import { me, nameOf, roomy, today } from './lib/store.ts';
import { voidWord } from './lib/changes.ts';
import { Flags, Icon, productIcon, STATUS, StatusMark } from './ui/bits.tsx';

export const LIVE = 'status=new,open,decided';
export const AGES = ['0-30', '31-60', '61-90', '91-180', 'over180'];
export const ageOf = (n: number) => n <= 30 ? '0-30' : n <= 60 ? '31-60' : n <= 90 ? '61-90' : n <= 180 ? '91-180' : 'over180';
export const sayAge = (v: string) => v === 'over180' ? 'Over 180 days' : `${v.replace('-', ' to ')} days`;
export const OFFICES = ['North Shore', 'South Shore', 'Harbor'];
export const STEPS: Record<string, string> = {
  call: 'Reach the customer', estimate: 'Get the estimate', decide: 'Decide', pay: 'Pay', close: 'Close', below: 'Below the deductible', notcovered: 'Not covered: tell the customer',
  signature: 'Waiting for a signature', assign: 'Hand to an adjuster', owner: 'Adjuster has left', overlimit: 'Paid over the limit', none: 'Nothing',
};
const day = (d: string | null) => d ? <span class="num">{sayDate(d, today.value)}</span> : null;

export const claimText = (r: ClaimRow) => `${r.id} ${r.customer} ${r.policyId} ${r.insured} ${r.place} ${r.town} ${r.what} ${LOSS_SHORT[r.loss]} ${nameOf(r.adjusterId)}`;
export const claimFacets: Facet<ClaimRow>[] = [
  { id: 'status', label: 'Status', main: true, get: r => r.status, say: v => STATUS[v as keyof typeof STATUS] ?? v, order: ['new', 'open', 'decided', 'closed'] },
  { id: 'adjuster', label: 'Adjuster', main: true, get: r => r.adjusterId, say: v => v === '-' ? 'Nobody yet' : nameOf(v) },
  { id: 'step', label: 'Next step', main: true, get: r => r.step.code, say: v => STEPS[v] ?? v, order: Object.keys(STEPS) },
  { id: 'overdue', label: 'Overdue', main: true, get: r => r.status === 'closed' ? null : r.overdue ? 'yes' : 'no', say: v => v === 'yes' ? 'Nothing for over 30 days' : v === '-' ? 'Closed' : 'Something in the last 30 days', order: ['yes', 'no'] },
  { id: 'age', label: 'Age', main: true, get: r => ageOf(r.age), say: sayAge, order: AGES },
  { id: 'loss', label: 'Loss', main: true, get: r => r.loss, say: v => LOSS_SHORT[v] ?? v },
  { id: 'product', label: 'Product', get: r => r.product, say: v => PRODUCTS[v] ?? v, order: ['HOME', 'CAR', 'BOAT'] },
  { id: 'office', label: 'Office', get: r => r.office, order: OFFICES },
  { id: 'covered', label: 'Coverage', get: r => r.covered ? 'yes' : 'no', say: v => v === 'yes' ? 'Covered' : 'Not covered', order: ['yes', 'no'] },
  { id: 'asking', label: 'Customer', get: r => r.asking ? 'yes' : 'no', say: v => v === 'yes' ? 'Is waiting for an answer' : 'Is not waiting', order: ['yes', 'no'] },
  { id: 'money', label: 'Money', get: r => [r.waitingCents ? 'waiting' : '', r.paidCents ? 'paid' : 'unpaid', r.reserveCents ? 'set' : 'unset', r.overCents ? 'over' : '', r.tooMuchCents ? 'toomuch' : '', r.shortCents ? 'short' : '', r.paidCents && !r.decision ? 'undecided' : ''].filter(Boolean), say: v => ({ waiting: 'A payment is waiting', over: 'Paid over the policy limit', toomuch: 'Paid more than the estimate', short: 'Closed with money still owed', undecided: 'Paid without a decision', paid: 'Something was paid', unpaid: 'Nothing paid', set: 'Money set aside', unset: 'Nothing set aside' })[v] ?? v },
  { id: 'lossyear', label: 'Year of the loss', get: r => r.lossDate.slice(0, 4) },
  { id: 'reported', label: 'Year reported', get: r => r.reported.slice(0, 4) },
  { id: 'closedin', label: 'Year closed', get: r => r.closed?.slice(0, 4) ?? null, say: v => v === '-' ? 'Still open' : v },
  { id: 'town', label: 'Town', get: r => r.town },
];
/** losses: with a column for paid and set aside together, as the numbers page counts a year's losses */
export const claimColumns = (losses = false): Column<ClaimRow>[] => {
  const role = me.value!.role, money = role !== 'intake', many = role !== 'adjuster';
  const columns: Column<ClaimRow>[] = [
    { id: 'id', label: 'Claim', width: 82, get: r => r.id, cell: r => <b class="num">{r.id}</b> },
    { id: 'status', label: 'Status', width: 94, get: r => ['new', 'open', 'decided', 'closed'].indexOf(r.status), text: r => STATUS[r.status], cell: r => <StatusMark s={r.status} /> },
    { id: 'customer', label: 'Customer', width: 150, grow: .7, get: r => r.customer },
    { id: 'loss', label: 'Loss', width: 138, get: r => LOSS_SHORT[r.loss], text: r => `${PRODUCTS[r.product]}: ${LOSS_SHORT[r.loss]}`, cell: r => <><Icon name={productIcon(r.product)} size={13} /> {LOSS_SHORT[r.loss]}</> },
    { id: 'step', label: 'Next step', width: 270, grow: roomy.value && role !== 'intake' ? .5 : 1.7, desc: true, get: r => r.step.urgency, cell: r => r.status === 'closed' ? <span class="none">Closed {sayDate(r.closed, today.value)}</span> : <>{r.step.label} <Flags r={r} /></>, text: r => r.status === 'closed' ? `Closed ${sayDate(r.closed, today.value)}` : [r.step.label, r.asking && 'Customer is waiting', r.overdue && `${r.quiet} days quiet`, !r.covered && 'Not covered', r.waitingCents && 'Waiting for a signature'].filter(Boolean).join('. ') },
    ...(roomy.value && role !== 'intake' ? [{ id: 'why', label: 'Why', width: 200, grow: 1.8, get: (r: ClaimRow) => r.status === 'closed' ? '' : r.step.why, cell: (r: ClaimRow) => r.status === 'closed' ? null : <span class="dim" title={r.step.why}>{r.step.why}</span> }] : []),
    ...(many ? [{ id: 'adjuster', label: 'Adjuster', width: 118, get: (r: ClaimRow) => nameOf(r.adjusterId), cell: (r: ClaimRow) => r.adjusterId ? nameOf(r.adjusterId) : <span class="nobody">Nobody yet</span> }] : []),
    ...(role === 'auditor' || role === 'intake' ? [{ id: 'office', label: 'Office', width: 104, get: (r: ClaimRow) => r.office }] : []),
    { id: 'age', label: 'Age', width: 84, align: 'right', desc: true, get: r => r.age, foot: rows => `avg ${Math.round(rows.reduce((a, r) => a + r.age, 0) / rows.length)} d`, cell: r => <span class="num">{r.age} d</span> },
    { id: 'last', label: 'Last touched', width: 120, get: r => r.last, cell: r => day(r.last) },
    ...(money ? [
      { id: 'estimate', label: 'Estimate', width: 96, align: 'right', money: true, get: (r: ClaimRow) => r.estimateCents },
      { id: 'reserve', label: 'Set aside', width: 112, align: 'right', money: true, sum: true, get: (r: ClaimRow) => r.reserveCents },
      { id: 'paid', label: 'Paid', width: 120, align: 'right', money: true, sum: true, get: (r: ClaimRow) => r.paidCents },
      ...(losses ? [{ id: 'losses', label: 'Losses', width: 124, align: 'right', money: true, sum: true, get: (r: ClaimRow) => (r.paidCents ?? 0) + (r.reserveCents ?? 0) }] : []),
    ] as Column<ClaimRow>[] : [{ id: 'place', label: 'Place', width: 180, grow: 1.4, get: (r: ClaimRow) => r.place }]),
  ];
  return columns;
};

export interface PaymentRow { id: string; claimId: string; date: string; payee: string; amountCents: number; status: 'paid' | 'waiting' | 'void'; enteredBy: string; signedBy: string | null; firstSignedBy: string | null; customer: string; office: string; product: string; adjusterId: string | null; claimStatus: string | null; why: string; memo: string; method: string; /** the day it went out: for a signed payment, the day it was signed */ outOn: string; flags: string[] }
export const PAID: Record<string, string> = { paid: 'Paid', waiting: 'Waiting', void: 'Did not go out' };
export const payWord = (p: PaymentRow) => p.amountCents < 0 ? 'Came back' : p.status === 'void' ? voidWord(p.why) : PAID[p.status];
export const paymentText = (p: PaymentRow) => `${usd(Math.abs(p.amountCents))} ${usd(Math.abs(p.amountCents)).slice(1)} ${p.id} ${p.claimId} ${p.payee} ${p.customer} ${nameOf(p.enteredBy)} ${(p.amountCents / 100).toFixed(2)} ${p.memo}`;
export const paymentFacets: Facet<PaymentRow>[] = [
  { id: 'status', label: 'Status', main: true, get: p => p.status, say: v => PAID[v] ?? v, order: ['waiting', 'paid', 'void'] },
  { id: 'kind', label: 'In or out', main: true, get: p => p.amountCents < 0 ? 'in' : 'out', say: v => v === 'in' ? 'Came back' : 'Went out', order: ['out', 'in'] },
  { id: 'by', label: 'Entered by', main: true, get: p => p.enteredBy, say: nameOf },
  { id: 'signed', label: 'Signed by', main: true, get: p => p.signedBy, say: v => v === '-' ? 'No second signature' : nameOf(v) },
  { id: 'product', label: 'Product', get: p => p.product || '-', say: v => PRODUCTS[v] ?? 'Claim is not in the file', order: ['HOME', 'CAR', 'BOAT'] },
  { id: 'office', label: 'Office', get: p => p.office || '-', say: v => v === '-' ? 'No claim, so no office' : v, order: OFFICES },
  { id: 'year', label: 'Year', main: true, get: p => p.outOn.slice(0, 4) },
  { id: 'month', label: 'Month', get: p => p.outOn.slice(0, 7), say: v => `${MONTHS[+v.slice(5) - 1]} ${v.slice(0, 4)}` },
  { id: 'size', label: 'Amount', get: p => [5, 10, 20, 50].filter(k => Math.abs(p.amountCents) > k * 100_000).map(k => `${k}`), say: v => `Over $${v},000`, order: ['5', '10', '20', '50'] },
  { id: 'look', label: 'Worth a look', get: p => p.flags.length ? p.flags : null, say: v => ({ twice: 'Same amount to the same payee', split: 'Each under the limit, together over it' })[v] ?? 'Nothing', order: ['twice', 'split', '-'] },
];
export const paymentColumns: Column<PaymentRow>[] = [
  { id: 'id', label: 'Payment', width: 78, get: p => p.id, cell: p => <b class="num">{p.id}</b> },
  { id: 'date', label: 'Date', width: 104, desc: true, get: p => p.outOn, cell: p => day(p.outOn) },
  { id: 'status', label: 'Status', width: 90, get: p => PAID[p.status], cell: p => <span class={`pay pay-${p.status}`}>{payWord(p)}</span>, text: payWord },
  { id: 'payee', label: 'Payee', width: 190, grow: 1.4, get: p => p.payee },
  { id: 'amount', label: 'Amount', width: 124, align: 'right', money: true, sum: true, get: p => p.amountCents,
    // what waits or never went out is not added to what did
    total: rows => { const of = (s: string) => rows.filter(p => p.status === s).reduce((a, p) => a + p.amountCents, 0), kinds = new Set(rows.map(p => p.status)); if (kinds.size < 2 || !kinds.has('paid')) return { cents: rows.reduce((a, p) => a + p.amountCents, 0) }; return { cents: of('paid'), say: ['Paid only.', kinds.has('waiting') && `Waiting ${usd(of('waiting'))}.`, kinds.has('void') && `Did not go out ${usd(of('void'))}.`].filter(Boolean).join(' ') }; } },
  { id: 'claim', label: 'Claim', width: 84, get: p => p.claimId, cell: p => p.claimStatus ? <span class="num">{p.claimId}</span> : <span class="flag flag-red" title="This claim is not in the old file">{p.claimId}</span> },
  { id: 'customer', label: 'Customer', width: 150, grow: 1, get: p => p.customer },
  { id: 'memo', label: 'What for', width: 110, grow: .7, get: p => p.memo },
  { id: 'by', label: 'Entered by', width: 124, get: p => nameOf(p.enteredBy) },
  { id: 'signed', label: 'Signed by', width: 124, get: p => nameOf(p.signedBy) },
  { id: 'office', label: 'Office', width: 104, get: p => p.office },
];

export interface CustomerRow { id: string; name: string; born: number; phone: string; email: string; address: string; town: string; since: string; also: string; policies: number; active: number; claims: number; open: number; premium: number }
export const customerText = (c: CustomerRow) => `${c.id} ${c.also} ${c.name} ${c.phone} ${c.phone.replace(/\D/g, '')} ${c.email} ${c.address} ${c.town}`;
export const customerFacets: Facet<CustomerRow>[] = [
  { id: 'town', label: 'Town', main: true, get: c => c.town },
  { id: 'open', label: 'Open claims', main: true, get: c => c.open === 0 ? 'none' : c.open === 1 ? 'one' : 'more', say: v => ({ none: 'None', one: 'One', more: 'Two or more' })[v] ?? v, order: ['more', 'one', 'none'] },
  { id: 'active', label: 'Policies', main: true, get: c => c.active ? 'yes' : 'no', say: v => v === 'yes' ? 'Has an active policy' : 'All policies have ended', order: ['yes', 'no'] },
  { id: 'twice', label: 'Entered twice', get: c => c.also ? 'yes' : 'no', say: v => v === 'yes' ? 'Was in the old program twice' : 'Once', order: ['yes', 'no'] },
  { id: 'since', label: 'Since', get: c => `${c.since.slice(0, 3)}0s` },
];
export const customerColumns: Column<CustomerRow>[] = [
  { id: 'name', label: 'Customer', width: 170, grow: 1.2, get: c => c.name, cell: c => <b>{c.name}</b> },
  { id: 'id', label: 'Number', width: 76, get: c => c.id }, { id: 'also', label: 'Also', width: 72, get: c => c.also },
  { id: 'phone', label: 'Phone', width: 120, get: c => c.phone, cell: c => <span class="num">{c.phone}</span> }, { id: 'email', label: 'Email', width: 210, grow: 1.2, get: c => c.email },
  { id: 'address', label: 'Address', width: 170, grow: 1, get: c => c.address }, { id: 'town', label: 'Town', width: 120, get: c => c.town },
  { id: 'since', label: 'Since', width: 106, get: c => c.since, cell: c => day(c.since) },
  { id: 'active', label: 'Active policies', width: 108, align: 'right', get: c => c.active }, { id: 'open', label: 'Open claims', width: 94, align: 'right', get: c => c.open, cell: c => c.open ? <b>{c.open}</b> : <span class="zero">0</span> },
  { id: 'claims', label: 'All claims', width: 80, align: 'right', get: c => c.claims },
  { id: 'premium', label: 'Yearly premium', width: 118, align: 'right', money: true, sum: true, get: c => c.premium },
];

export type PolicyRow = Policy & { customer: string; town: string; claims: number };
/** The part of a year's premium that belongs to the days a policy counted between two days, both included. */
export function earned(p: Pick<Policy, 'start' | 'end' | 'premiumCents'>, from: string, to: string): number {
  const a = p.start > from ? p.start : from, b = p.end && p.end < to ? p.end : to;
  return b < a ? 0 : Math.round(p.premiumCents * (daysBetween(a, b) + 1) / (daysBetween(`${from.slice(0, 4)}-01-01`, `${from.slice(0, 4)}-12-31`) + 1));
}
export const yearSpan = (y: string, now: string): [string, string] => [`${y}-01-01`, y === now.slice(0, 4) ? now : `${y}-12-31`];
export const policyText = (p: PolicyRow) => `${p.id} ${p.customer} ${p.customerId} ${p.insured} ${p.town}`;
/** the years a policy was active in, worked out once for each */
const counted = new WeakMap<object, string[]>();
export const policyFacets = (now: string): Facet<PolicyRow>[] => [
  { id: 'product', label: 'Product', main: true, get: p => p.product, say: v => PRODUCTS[v] ?? v, order: ['HOME', 'CAR', 'BOAT'] },
  { id: 'office', label: 'Office', main: true, get: p => p.office, order: OFFICES },
  { id: 'state', label: 'State', main: true, get: p => policyState(p, now), say: v => ({ ended: 'Ended', later: 'Not started yet', active: 'Active' })[v] ?? v, order: ['active', 'later', 'ended'] },
  { id: 'counted', label: 'Active in', main: true, get: p => { let out = counted.get(p); if (!out) { out = []; for (let y = +now.slice(0, 4); y >= 2021; y--) { const [a, b] = yearSpan(String(y), now); if (earned(p, a, b) > 0) out.push(String(y)); } counted.set(p, out); } return out; } },
  { id: 'covers', label: 'Covers', get: p => p.covers, say: v => LOSS_SHORT[v] ?? v },
  { id: 'because', label: 'Ended because', get: p => p.endedBecause || '-', say: v => v === '-' ? 'Not ended' : v },
];
export const policyColumns = (year: string | null, now: string): Column<PolicyRow>[] => [
  { id: 'id', label: 'Policy', width: 112, get: p => p.id, cell: p => <b class="num">{p.id}</b> },
  { id: 'customer', label: 'Customer', width: 160, grow: 1, get: p => p.customer },
  { id: 'product', label: 'Product', width: 76, get: p => PRODUCTS[p.product], cell: p => <><Icon name={productIcon(p.product)} size={13} /> {PRODUCTS[p.product]}</> },
  { id: 'insured', label: 'What is insured', width: 210, grow: 1.4, get: p => p.insured },
  { id: 'office', label: 'Office', width: 104, get: p => p.office },
  { id: 'start', label: 'Started', width: 106, get: p => p.start, cell: p => day(p.start) },
  { id: 'end', label: 'Ended', width: 190, get: p => p.end, cell: p => p.end ? <>{day(p.end)} <span class="dim">{p.endedBecause}</span></> : <span class="none">{policyState(p, now) === 'later' ? 'Not started yet' : 'Active'}</span>, text: p => p.end ? `${p.end} ${p.endedBecause}` : policyState(p, now) === 'later' ? 'Not started yet' : 'Active' },
  { id: 'limit', label: 'Limit', width: 104, align: 'right', money: true, get: p => p.limitCents },
  { id: 'deductible', label: 'Deductible', width: 94, align: 'right', money: true, get: p => p.deductibleCents },
  { id: 'claims', label: 'Claims', width: 62, align: 'right', get: p => p.claims, cell: p => p.claims ? p.claims : <span class="zero">0</span> },
  { id: 'premium', label: 'Yearly premium', width: 124, align: 'right', money: true, sum: true, get: p => p.premiumCents },
  ...(year ? [{ id: 'earned', label: `Earned in ${year}`, width: 124, align: 'right' as const, money: true, sum: true, get: (p: PolicyRow) => earned(p, ...yearSpan(year, now)) }] : []),
];
