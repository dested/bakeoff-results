// What each list is made of: its columns, what it can be narrowed by, and which sums it shows.
import type { ReactNode } from 'react';
import type { ClaimRow, CustomerRow, PaymentRow, Person, PolicyRow } from '../shared/model.ts';
import { FLAG_NAME, STATUS_NAME, STEP_GROUP, STEP_ORDER } from '../shared/rules.ts';
import { addDays, day, daysBetween, usd } from '../shared/format.ts';
import { nameOf, store } from './store.ts';
import type { Table } from './store.ts';
import { DueText, ProductIcon, StatusTag, Who } from './ui.tsx';

export interface Col<T> { id: string; label: string; w: number; grow?: boolean; num?: boolean; val: (r: T) => string | number | null; text: (r: T) => string; show?: (r: T) => ReactNode; money?: boolean; not?: Person['role'][] }
export interface Facet<T> { id: string; label: string; of: (r: T) => string | string[]; name: (v: string) => string; order?: string[]; not?: Person['role'][] }
/** col: only counted while that column is on the screen. */
export interface Measure<T> { label: string; of: (r: T) => number; money: boolean; col?: string; hush?: boolean /* only when there is any */; not?: Person['role'][] }
export interface ListDef<T extends { id: string }> {
  id: 'claims' | 'payments' | 'customers' | 'policies'; title: string; one: string; many: string; table: Table<T>; cols: Col<T>[]; facets: Facet<T>[]; measures: Measure<T>[];
  start: (me: Person) => string; startCols: (me: Person) => string[]; words: (r: T) => string; open: (r: T) => string;
  presets: (me: Person) => { name: string; query: string }[];
}

const d = (iso: string | null | undefined) => day(iso); // always with the year: an export is read without the portal next to it
export const AGES: [string, string, number, number][] = [['0-7', 'A week or less', 0, 7], ['8-30', '8 to 30 days', 8, 30], ['31-60', '31 to 60 days', 31, 60], ['61-90', '61 to 90 days', 61, 90], ['91-180', '91 to 180 days', 91, 180], ['181', 'More than 180 days', 181, 1e9]];
export const ageOf = (n: number) => AGES.find(([, , a, b]) => n >= a && n <= b)![0];
const SIZES: [string, string, number, number][] = [['0', 'Nothing', 0, 0], ['1', 'Up to $1,000', 1, 100000], ['2', '$1,000 to $5,000', 100001, 500000], ['3', '$5,000 to $10,000', 500001, 1000000], ['4', '$10,000 to $25,000', 1000001, 2500000], ['5', 'Over $25,000', 2500001, 1e15]];
const sizeOf = (c: number) => SIZES.find(([, , a, b]) => Math.abs(c) >= a && Math.abs(c) <= b)![0];
const month = (m: string) => { const t = day(m + '-01'); return t.replace(/ 1,/, ''); };
const product = (p: string) => store.codes.products[p] ?? p;
export const lossName = (l: string) => store.codes.losses[l] ?? l;
export const lossShort = (l: string) => lossName(l).split(':')[0].replace('Fire, smoke and lightning', 'Fire and smoke').replace('Theft and break-ins', 'Theft').replace('Harm to other people or their things', 'Harm to others').replace('Sinking and taking on water', 'Sinking').replace(/^Water from (inside|outside)/, 'Water $1');

const money = <T,>(id: string, label: string, of: (r: T) => number | null, w = 104): Col<T> => ({ id, label, w, num: true, money: true, val: of, text: (r) => usd(of(r)) });
const date = <T,>(id: string, label: string, of: (r: T) => string | null, w = 100): Col<T> => ({ id, label, w, val: of, text: (r) => d(of(r)) });

/** Money counts as set aside only while the claim is open, as in the monthly report. */
export const aside = (r: ClaimRow) => (r.status === 'closed' ? 0 : r.reserveCents);
export const losses = (r: ClaimRow) => (r.paidCents ?? 0) + aside(r);
/** Who was paid on a claim, so that "purcell" finds the claims they worked on. */
let payees = new Map<string, string>(); let payeesAt = -1;
function payeesOf(id: string): string { if (payeesAt !== store.payments.rev) { payeesAt = store.payments.rev; payees = new Map(); for (const p of store.payments.rows ?? []) { const was = payees.get(p.claimId) ?? ''; if (!was.includes(p.payee)) payees.set(p.claimId, `${was} ${p.payee}`); } } return payees.get(id) ?? ''; }
const openOnly = 'status=new,open,decided';

export const claimsDef: ListDef<ClaimRow> = {
  id: 'claims', title: 'Claims', one: 'claim', many: 'claims', table: store.claims,
  cols: [
    { id: 'claim', label: 'Claim', w: 76, val: (r) => r.id, text: (r) => r.id, show: (r) => <b className="id">{r.id}</b> },
    { id: 'customer', label: 'Customer', w: 158, grow: true, val: (r) => r.customer, text: (r) => r.customer },
    { id: 'loss', label: 'Kind of loss', w: 148, val: (r) => lossName(r.loss), text: (r) => lossShort(r.loss), show: (r) => <span className="with-icon"><ProductIcon p={r.product} /><span>{lossShort(r.loss)}</span></span> },
    { id: 'status', label: 'Status', w: 84, val: (r) => ['new', 'open', 'decided', 'closed'].indexOf(r.status), text: (r) => STATUS_NAME[r.status], show: (r) => <StatusTag s={r.status} /> },
    { id: 'step', label: 'What is next', w: 232, grow: true, val: (r) => STEP_ORDER.indexOf(r.step.key as any), text: (r) => r.step.text, show: (r) => <span className={r.step.key === 'done' ? 'dim' : ''}>{r.step.key === 'done' ? 'Closed' : r.step.text}</span> },
    { id: 'due', label: 'Due', w: 80, num: true, val: (r) => (r.step.late > 0 ? r.step.late : r.step.due ? -daysBetween(store.today, r.step.due) - 0.5 : -1e6), text: (r) => (r.step.late > 0 ? `${r.step.late}d late` : r.step.due === store.today ? 'today' : day(r.step.due, store.today)), show: (r) => <DueText step={r.step} /> },
    date('duedate', 'Due date', (r) => r.step.due),
    { id: 'heat', label: 'Urgency', w: 76, num: true, val: (r) => r.step.heat, text: (r) => String(Math.round(r.step.heat)) },
    { id: 'adjuster', label: 'Adjuster', w: 118, val: (r) => nameOf(r.adjusterId) || null, text: (r) => nameOf(r.adjusterId) || 'nobody', show: (r) => <Who id={r.adjusterId} /> },
    { id: 'quiet', label: 'Quiet', w: 66, num: true, val: (r) => (r.status === 'closed' ? null : r.quietDays), text: (r) => (r.status === 'closed' ? '' : `${r.quietDays}d`), },
    { id: 'age', label: 'Age', w: 62, num: true, val: (r) => r.ageDays, text: (r) => `${r.ageDays}d` },
    { ...money<ClaimRow>('estimate', 'Estimate', (r) => r.estimateCents), not: ['INTAKE'] },
    { ...money<ClaimRow>('reserve', 'Set aside', (r) => (r.status === 'closed' ? null : r.reserveCents)), not: ['INTAKE'] }, { ...money<ClaimRow>('left', 'Left over', (r) => (r.status === 'closed' && r.reserveCents > 0 ? r.reserveCents : null)), not: ['INTAKE'] },
    { ...money<ClaimRow>('topay', 'Still to pay', (r) => r.toPayCents), not: ['INTAKE'] },
    { ...money<ClaimRow>('paid', 'Paid', (r) => r.paidCents), not: ['INTAKE'] },
    { ...money<ClaimRow>('losses', 'Losses', (r) => losses(r)), not: ['INTAKE'] },
    date('reported', 'Reported', (r) => r.reported), date('lossdate', 'Day of loss', (r) => r.lossDate), date('closed', 'Closed', (r) => r.closed), date('last', 'Last touched', (r) => r.lastActivity, 98),
    { id: 'town', label: 'Town', w: 116, val: (r) => r.town, text: (r) => r.town },
    { id: 'office', label: 'Office', w: 100, val: (r) => r.office, text: (r) => r.office },
    { id: 'policy', label: 'Policy', w: 108, val: (r) => r.policyId, text: (r) => r.policyId },
    { id: 'phone', label: 'Phone', w: 118, val: (r) => r.phone, text: (r) => r.phone },
    { id: 'what', label: 'What happened', w: 300, grow: true, val: (r) => r.what, text: (r) => r.what },
    { id: 'flags', label: 'Watch out for', w: 120, grow: true, val: (r) => r.flags.length, text: (r) => r.flags.map((f) => FLAG_NAME[f]).join(', ') },
  ],
  facets: [
    { id: 'status', label: 'Status', of: (r) => r.status, name: (v) => STATUS_NAME[v as 'new'], order: ['new', 'open', 'decided', 'closed'] },
    { id: 'next', label: 'What is next', of: (r) => r.step.key, name: (v) => STEP_GROUP[v as 'call'], order: STEP_ORDER as string[] },
    { id: 'watch', label: 'Watch out for', of: (r) => [...r.flags, ...(r.step.late > 0 ? ['late'] : [])], name: (v) => (v === 'late' ? 'Late for its next step' : FLAG_NAME[v] ?? v), order: ['late', ...Object.keys(FLAG_NAME)] },
    { id: 'adjuster', label: 'Adjuster', of: (r) => r.adjusterId ?? 'nobody', name: (v) => (v === 'nobody' ? 'Nobody' : nameOf(v) + (store.people.get(v)?.left ? ' (left)' : '')) },
    { id: 'office', label: 'Office', of: (r) => r.office, name: (v) => v },
    { id: 'product', label: 'Product', of: (r) => r.product, name: product },
    { id: 'loss', label: 'Kind of loss', of: (r) => r.loss, name: lossName },
    { id: 'age', label: 'Age', of: (r) => ageOf(r.ageDays), name: (v) => AGES.find((a) => a[0] === v)?.[1] ?? v, order: AGES.map((a) => a[0]) },
    { id: 'aside', label: 'Set aside', of: (r) => sizeOf(aside(r)), name: (v) => SIZES.find((s) => s[0] === v)?.[1] ?? v, order: SIZES.map((s) => s[0]), not: ['INTAKE'] },
    { id: 'year', label: 'Reported in', of: (r) => r.reported.slice(0, 4), name: (v) => v },
    { id: 'lossday', label: 'Day of loss', of: (r) => (r.lossDate >= addDays(store.today, -365) ? r.lossDate : []), name: (v) => day(v) },
    { id: 'town', label: 'Town', of: (r) => r.town, name: (v) => v },
  ],
  measures: [{ label: 'set aside', of: aside, money: true, not: ['INTAKE'] }, { label: 'paid', of: (r) => r.paidCents ?? 0, money: true, not: ['INTAKE'] }, { label: 'losses, both together', of: losses, money: true, col: 'losses', not: ['INTAKE'] }],
  start: (me) => me.role === 'ADJUSTER' ? `adjuster=${me.id}&${openOnly}&sort=-heat` : me.role === 'SUPERVISOR' ? `office=${me.team}&${openOnly}&sort=-heat` : `${openOnly}&sort=-reported`,
  startCols: (me) => me.role === 'ADJUSTER' ? ['claim', 'customer', 'loss', 'status', 'step', 'due', 'quiet', 'age', 'reserve', 'topay'] : me.role === 'INTAKE' ? ['claim', 'customer', 'phone', 'loss', 'status', 'adjuster', 'reported', 'town', 'policy'] : me.role === 'SUPERVISOR' ? ['claim', 'customer', 'loss', 'status', 'step', 'due', 'adjuster', 'quiet', 'reserve', 'paid'] : ['claim', 'customer', 'loss', 'status', 'adjuster', 'office', 'reported', 'quiet', 'reserve', 'paid', 'flags'],
  words: (r) => `${r.id} ${r.id.replace('-', '')} ${payeesOf(r.id)} ${r.phone.replace(/\D/g, '')} ${r.policyId.replace(/\D/g, '')} ${r.customer} ${r.otherName ?? ''} ${(r.otherPhone ?? '').replace(/\D/g, '')} ${r.town} ${r.place} ${r.what} ${r.policyId} ${r.phone} ${lossName(r.loss)} ${r.insured} ${nameOf(r.adjusterId)} ${r.customerId}`,
  open: (r) => `/claims/${r.id}`,
  presets: (me) => me.role === 'ADJUSTER' ? [
    { name: 'My open claims', query: `adjuster=${me.id}&${openOnly}&sort=-heat` }, { name: 'Quiet for 30 days', query: `adjuster=${me.id}&watch=overdue&sort=-quiet` }, { name: 'Money to send', query: `adjuster=${me.id}&next=pay&sort=-topay` }, { name: 'Everything of mine', query: `adjuster=${me.id}&sort=-reported` },
  ] : me.role === 'SUPERVISOR' ? [
    { name: 'My team, open', query: `office=${me.team}&${openOnly}&sort=-heat` }, { name: 'Overdue', query: `office=${me.team}&watch=overdue&sort=-quiet` }, { name: 'To hand out', query: `office=${me.team}&next=assign&sort=-age` }, { name: 'Not covered', query: `office=${me.team}&next=refuse&sort=-reserve` },
  ] : me.role === 'INTAKE' ? [
    { name: 'To hand on', query: `${openOnly}&watch=unassigned&sort=-age` }, { name: 'All open claims', query: `${openOnly}&sort=-reported` }, { name: 'Every claim', query: 'sort=-reported' },
  ] : [
    { name: 'Open claims', query: `${openOnly}&sort=-reported` }, { name: 'Overdue', query: 'watch=overdue&sort=-quiet' }, { name: 'Paid past the limit', query: 'watch=overlimit&sort=-paid' }, { name: 'Every claim', query: 'sort=-reported' },
  ],
};

const PAY_NAME: Record<string, string> = { paid: 'Paid', waiting: 'Waiting', void: 'Stopped', back: 'Came back' };
export const payKind = (p: PaymentRow) => (p.amountCents < 0 ? 'back' : p.status);
export const PayTag = ({ p }: { p: PaymentRow }) => <span className={`status p-${payKind(p)}`}><i />{PAY_NAME[payKind(p)]}</span>;

export const paymentsDef: ListDef<PaymentRow> = {
  id: 'payments', title: 'Payments', one: 'payment', many: 'payments', table: store.payments,
  cols: [
    { id: 'payment', label: 'Payment', w: 82, val: (r) => r.id, text: (r) => r.id, show: (r) => <b className="id">{r.id}</b> },
    date('date', 'Date', (r) => r.date),
    { id: 'payee', label: 'To or from', w: 210, grow: true, val: (r) => r.payee, text: (r) => r.payee },
    money('amount', 'Amount', (r) => r.amountCents, 112),
    { id: 'state', label: 'State', w: 100, val: (r) => PAY_NAME[payKind(r)], text: (r) => PAY_NAME[payKind(r)], show: (r) => <PayTag p={r} /> },
    { id: 'claim', label: 'Claim', w: 92, val: (r) => r.claimId, text: (r) => r.claimId + (r.claimMissing ? ' (missing)' : ''), show: (r) => (r.claimMissing ? <span className="hot" title="There is no such claim in the old data">{r.claimId} ?</span> : <>{r.claimId}</>) },
    { id: 'customer', label: 'Customer', w: 160, grow: true, val: (r) => r.customer, text: (r) => r.customer },
    { id: 'entered', label: 'Entered by', w: 142, val: (r) => nameOf(r.enteredBy), text: (r) => nameOf(r.enteredBy), show: (r) => <Who id={r.enteredBy} /> },
    { id: 'signed', label: 'Signed by', w: 142, val: (r) => nameOf(r.signedBy) || null, text: (r) => nameOf(r.signedBy), show: (r) => (r.signedBy ? <Who id={r.signedBy} /> : <span className="dim">{r.status === 'waiting' ? 'not yet' : ''}</span>) },
    { id: 'office', label: 'Office', w: 100, val: (r) => r.office, text: (r) => r.office },
    { id: 'product', label: 'Product', w: 76, val: (r) => r.product, text: (r) => (r.product ? product(r.product) : '') },
    { id: 'memo', label: 'Memo', w: 160, grow: true, val: (r) => r.memo, text: (r) => r.memo },
  ],
  facets: [
    { id: 'state', label: 'State', of: (r) => payKind(r), name: (v) => PAY_NAME[v], order: ['waiting', 'paid', 'back', 'void'] },
    { id: 'entered', label: 'Entered by', of: (r) => r.enteredBy, name: nameOf },
    { id: 'signed', label: 'Signed by', of: (r) => r.signedBy ?? 'nobody', name: (v) => (v === 'nobody' ? 'Nobody' : nameOf(v)) },
    { id: 'adjuster', label: 'Adjuster of the claim', of: (r) => r.adjusterId ?? 'nobody', name: (v) => (v === 'nobody' ? 'Nobody' : nameOf(v)) },
    { id: 'office', label: 'Office', of: (r) => r.office || 'none', name: (v) => (v === 'none' ? 'No claim' : v) },
    { id: 'product', label: 'Product', of: (r) => r.product ?? 'none', name: (v) => (v === 'none' ? 'No claim' : product(v)) },
    { id: 'size', label: 'Amount', of: (r) => sizeOf(r.amountCents), name: (v) => SIZES.find((s) => s[0] === v)?.[1] ?? v, order: SIZES.map((s) => s[0]) },
    { id: 'year', label: 'Year', of: (r) => r.date.slice(0, 4), name: (v) => v },
    { id: 'month', label: 'Month', of: (r) => r.date.slice(0, 7), name: month },
    { id: 'claimyear', label: 'Claim reported in', of: (r) => (r.claimMissing ? [] : '20' + r.claimId.slice(0, 2)), name: (v) => v },
  ],
  measures: [{ label: 'paid, less what came back', of: (r) => (r.status === 'paid' ? r.amountCents : 0), money: true }, { label: 'waiting for a signature', of: (r) => (r.status === 'waiting' ? r.amountCents : 0), money: true, hush: true }, { label: 'stopped', of: (r) => (r.status === 'void' ? r.amountCents : 0), money: true, hush: true }],
  start: (me) => me.role === 'ADJUSTER' ? `adjuster=${me.id}&sort=-date` : me.role === 'SUPERVISOR' ? `office=${me.team}&sort=-date` : 'sort=-date',
  startCols: () => ['payment', 'date', 'payee', 'amount', 'state', 'claim', 'customer', 'entered', 'signed'],
  words: (r) => `${r.id} ${r.payee} ${r.claimId} ${r.claimId.replace('-', '')} ${r.customer} ${nameOf(r.enteredBy)} ${r.memo} ${(Math.abs(r.amountCents) / 100).toFixed(2)}`,
  open: (r) => (r.claimMissing ? `/questions?payment=${r.id}` : `/claims/${r.claimId}`),
  presets: (me) => me.role === 'SUPERVISOR' ? [
    { name: 'Waiting for my signature', query: `office=${me.team}&state=waiting&sort=date` }, { name: 'Paid by my team', query: `office=${me.team}&state=paid,back&sort=-date` },
  ] : me.role === 'ADJUSTER' ? [{ name: 'Waiting for a signature', query: `adjuster=${me.id}&state=waiting&sort=date` }, { name: 'My payments', query: `adjuster=${me.id}&sort=-date` }]
    : [{ name: 'Waiting', query: 'state=waiting&sort=date' }, { name: 'Everything paid', query: 'state=paid,back&sort=-date' }, { name: 'Over $25,000', query: 'size=5&sort=-amount' }],
};

export const customersDef: ListDef<CustomerRow> = {
  id: 'customers', title: 'Customers', one: 'customer', many: 'customers', table: store.customers,
  cols: [
    { id: 'number', label: 'Number', w: 80, val: (r) => r.id, text: (r) => r.id, show: (r) => <b className="id">{r.id}</b> },
    { id: 'name', label: 'Name', w: 190, grow: true, val: (r) => r.name.split(' ').at(-1)! + ' ' + r.name, text: (r) => r.name + (r.alsoId ? ` (also ${r.alsoId})` : ''), show: (r) => <>{r.name}{r.alsoId && <small className="dim"> (also {r.alsoId})</small>}</> },
    { id: 'phone', label: 'Phone', w: 124, val: (r) => r.phone, text: (r) => r.phone },
    { id: 'email', label: 'Email', w: 210, grow: true, val: (r) => r.email || null, text: (r) => r.email },
    { id: 'address', label: 'Address', w: 152, grow: true, val: (r) => r.address, text: (r) => r.address },
    { id: 'town', label: 'Town', w: 118, val: (r) => r.town, text: (r) => r.town },
    { id: 'born', label: 'Born', w: 56, num: true, val: (r) => r.born, text: (r) => String(r.born) },
    date('since', 'With us since', (r) => r.since, 100),
    { id: 'active', label: 'Policies', w: 72, num: true, val: (r) => r.active, text: (r) => (r.active === r.policies ? String(r.policies) : `${r.active} of ${r.policies}`) },
    { id: 'claims', label: 'Claims', w: 66, num: true, val: (r) => r.claims, text: (r) => (r.claims ? String(r.claims) : '') },
    { id: 'open', label: 'Open', w: 58, num: true, val: (r) => r.openClaims, text: (r) => (r.openClaims ? String(r.openClaims) : '') },
    { id: 'also', label: 'Second number', w: 112, val: (r) => r.alsoId, text: (r) => r.alsoId ?? '' },
  ],
  facets: [
    { id: 'town', label: 'Town', of: (r) => r.town, name: (v) => v },
    { id: 'has', label: 'Has', of: (r) => [...(r.openClaims ? ['open'] : []), ...(r.claims ? ['claims'] : ['noclaims']), ...(r.active ? ['active'] : ['gone']), ...(r.alsoId ? ['twice'] : []), ...(!r.email ? ['noemail'] : [])], name: (v) => ({ open: 'An open claim', claims: 'Any claim', noclaims: 'Never claimed', active: 'A running policy', gone: 'No running policy', twice: 'Two customer numbers', noemail: 'No email' })[v] ?? v, order: ['open', 'claims', 'noclaims', 'active', 'gone', 'twice', 'noemail'] },
    { id: 'since', label: 'Since', of: (r) => `${r.since.slice(0, 3)}0`, name: (v) => `${v}s` },
  ],
  measures: [], start: () => 'sort=name', startCols: () => ['number', 'name', 'phone', 'email', 'address', 'town', 'since', 'active', 'claims', 'open'],
  words: (r) => `${r.id} ${r.name} ${r.alsoId ?? ''} ${r.alsoName ?? ''} ${r.phone} ${r.phone.replace(/\D/g, '')} ${r.email} ${r.address} ${r.town}`,
  open: (r) => `/customers/${r.id}`,
  presets: () => [{ name: 'Everybody', query: 'sort=name' }, { name: 'With an open claim', query: 'has=open&sort=name' }, { name: 'On file twice', query: 'has=twice&sort=name' }],
};

/** What a policy earned in a stretch of time: the year's premium for each day it was running. Whole cents per policy, so the rows add up to the total. */
export function earned(p: PolicyRow, from: string, to: string): number {
  const a = p.start > from ? p.start : from; const b = p.end && p.end < to ? p.end : to;
  if (a > b) return 0;
  return Math.round((p.premiumCents * (daysBetween(a, b) + 1)) / 365.25);
}
export function period(v: string): [string, string] { return v === 'all' ? ['2021-01-01', store.today] : [`${v}-01-01`, v === store.today.slice(0, 4) ? store.today : `${v}-12-31`]; }
let earnIn: [string, string] = ['2026-01-01', '2026-12-02']; export let earnName = '2026';
export function setEarn(v: string) { earnName = v; earnIn = period(v); }

export const policiesDef: ListDef<PolicyRow> = {
  id: 'policies', title: 'Policies', one: 'policy', many: 'policies', table: store.policies,
  cols: [
    { id: 'policy', label: 'Policy', w: 108, val: (r) => r.id, text: (r) => r.id, show: (r) => <b className="id">{r.id.slice(0, -4)}<em>{r.id.slice(-4)}</em></b> },
    { id: 'customer', label: 'Customer', w: 170, grow: true, val: (r) => r.customer, text: (r) => r.customer },
    { id: 'product', label: 'Product', w: 80, val: (r) => r.product, text: (r) => product(r.product), show: (r) => <span className="with-icon"><ProductIcon p={r.product} />{product(r.product)}</span> },
    { id: 'insured', label: 'What is insured', w: 240, grow: true, val: (r) => r.insured, text: (r) => r.insured },
    { id: 'covers', label: 'Pays for', w: 170, val: (r) => r.covers.length, text: (r) => r.covers.map(lossShort).join(', ') },
    date('start', 'Started', (r) => r.start), date('end', 'Ended', (r) => r.end),
    { id: 'why', label: 'Why it ended', w: 150, val: (r) => r.endedBecause || null, text: (r) => r.endedBecause },
    { ...money<PolicyRow>('limit', 'Limit', (r) => r.limitCents, 96), text: (r) => usd(r.limitCents, true) }, { ...money<PolicyRow>('deductible', 'Deductible', (r) => r.deductibleCents, 88), text: (r) => usd(r.deductibleCents, true) }, { ...money<PolicyRow>('premium', 'Premium', (r) => r.premiumCents, 84), text: (r) => usd(r.premiumCents, true) },
    { id: 'earned', label: 'Premium earned', w: 118, num: true, money: true, val: (r) => earned(r, ...earnIn), text: (r) => usd(earned(r, ...earnIn)) },
    { id: 'office', label: 'Office', w: 100, val: (r) => r.office, text: (r) => r.office },
    { id: 'claims', label: 'Claims', w: 66, num: true, val: (r) => r.claims, text: (r) => (r.claims ? String(r.claims) : '') },
    { id: 'town', label: 'Town', w: 116, val: (r) => r.town, text: (r) => r.town },
  ],
  facets: [
    { id: 'running', label: 'State', of: (r) => (r.active ? 'yes' : 'no'), name: (v) => (v === 'yes' ? 'Running now' : 'Ended'), order: ['yes', 'no'] },
    { id: 'product', label: 'Product', of: (r) => r.product, name: product },
    { id: 'office', label: 'Office', of: (r) => r.office, name: (v) => v },
    { id: 'covers', label: 'Pays for', of: (r) => r.covers, name: lossName },
    { id: 'earnedin', label: 'Earned premium in', of: (r) => ['all', '2021', '2022', '2023', '2024', '2025', '2026'].filter((y) => earned(r, ...period(y)) > 0), name: (v) => (v === 'all' ? '2021 to now' : v), order: ['all', '2026', '2025', '2024', '2023', '2022', '2021'] },
    { id: 'why', label: 'Why it ended', of: (r) => r.endedBecause || [], name: (v) => v },
    { id: 'town', label: 'Town', of: (r) => r.town, name: (v) => v },
  ],
  measures: [{ label: 'premium a year', of: (r) => r.premiumCents, money: true }, { label: 'earned', of: (r) => earned(r, ...earnIn), money: true, col: 'earned' }],
  start: () => 'running=yes&sort=customer', startCols: () => ['policy', 'customer', 'product', 'insured', 'start', 'end', 'limit', 'deductible', 'premium', 'claims'],
  words: (r) => `${r.id} ${r.customer} ${r.insured} ${r.town} ${product(r.product)} ${r.customerId}`,
  open: (r) => `/customers/${r.customerId}?policy=${r.id}`,
  presets: () => [{ name: 'Running now', query: 'running=yes&sort=customer' }, { name: 'Every policy', query: 'sort=customer' }],
};
export const DEFS = { claims: claimsDef, payments: paymentsDef, customers: customersDef, policies: policiesDef } as const;

// ---- a filter is an address: ?status=open&adjuster=tkowalczyk&q=storm&sort=-due&cols=claim,customer
/** only: exactly these rows, whatever they are. What a check or a count found. */
export interface Query { only: string[] | null; as: string; facets: Record<string, string[]>; q: string; sort: string; cols: string[] | null }
export function readQuery(p: URLSearchParams, def: ListDef<any>): Query {
  const facets: Record<string, string[]> = {};
  for (const f of def.facets) { const v = p.get(f.id); if (v) facets[f.id] = v.split(',').filter(Boolean); }
  return { only: p.get('only')?.split(',').filter(Boolean) ?? null, as: p.get('as') ?? '', facets, q: p.get('q') ?? '', sort: p.get('sort') ?? '', cols: p.get('cols')?.split(',').filter(Boolean) ?? null };
}
export function writeQuery(q: Query, def: ListDef<any>): string {
  const enc = (s: string) => encodeURIComponent(s).replace(/%2C/g, ',').replace(/%20/g, '+'); const out: string[] = q.only ? [`only=${q.only.join(',')}`, ...(q.as ? [`as=${enc(q.as)}`] : [])] : [];
  for (const f of def.facets) if (q.facets[f.id]?.length) out.push(`${f.id}=${enc(q.facets[f.id].join(','))}`);
  if (q.q) out.push(`q=${enc(q.q)}`); if (q.sort) out.push(`sort=${enc(q.sort)}`); if (q.cols) out.push(`cols=${enc(q.cols.join(','))}`);
  return out.join('&');
}
let folded = new WeakMap<object, string>(); let foldedAt = -1;
import { fold } from '../shared/format.ts';
export function textOf<T extends object>(def: ListDef<any>, r: T): string { if (foldedAt !== store.payments.rev) { foldedAt = store.payments.rev; folded = new WeakMap(); } let t = folded.get(r); if (t === undefined) folded.set(r, (t = ' ' + fold(def.words(r)))); return t; }
export function has<T>(f: Facet<T>, r: T, want: string[]): boolean { const v = f.of(r); return typeof v === 'string' ? want.includes(v) : v.some((x) => want.includes(x)); }
export function filterRows<T extends { id: string }>(def: ListDef<T>, rows: T[], q: Query, skip?: string): T[] {
  const on = def.facets.filter((f) => q.facets[f.id]?.length && f.id !== skip); const words = fold(q.q).split(' ').filter(Boolean);
  const only = q.only ? new Set(q.only) : null;
  return rows.filter((r) => { if (only && !only.has(r.id)) return false; for (const f of on) if (!has(f, r, q.facets[f.id])) return false; if (words.length) { const t = textOf(def, r); for (const w of words) if (!t.includes(w)) return false; } return true; });
}
export function sortRows<T extends { id: string }>(def: ListDef<T>, rows: T[], sort: string): T[] {
  const down = sort.startsWith('-'); const c = def.cols.find((x) => x.id === sort.replace(/^-/, '')); if (!c) return rows;
  const key = new Map(rows.map((r) => [r, c.val(r)])); const s = down ? -1 : 1; const coll = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  return [...rows].sort((a, b) => { const x = key.get(a)!; const y = key.get(b)!; if (x === y) return a.id < b.id ? 1 : -1; if (x === null || x === undefined) return 1; if (y === null || y === undefined) return -1; return s * (typeof x === 'number' && typeof y === 'number' ? x - y : coll.compare(String(x), String(y))); });
}
export function sumUp<T>(rows: T[], of: (r: T) => number): number { let s = 0; for (const r of rows) s += of(r); return s; }
