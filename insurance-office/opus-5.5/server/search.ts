import type { Person } from '../shared/types.ts';
import type { Store } from './store.ts';
import { policyState } from '../shared/dates.ts';

export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/[’']/g, '').toLowerCase();

/** one slip of the finger apart: a letter wrong, missing, doubled or swapped */
function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** "the Jessup with the boat" */
const SMALL = new Set(['the', 'with', 'a', 'an', 'and', 'of', 'their', 'his', 'her', 'on', 'for']);
const STREET: Record<string, string> = { street: 'st', road: 'rd', lane: 'ln', drive: 'dr', court: 'ct' };
/** An address with its street words one way, so that "County Rd 14" and "County Road 14" are the same place. */
const place = (folded: string) => folded.replace(/\w+/g, w => STREET[w] ?? w);
const CALLED: Record<string, string> = { HOME: 'home house cabin cottage', CAR: 'car truck auto vehicle', BOAT: 'boat' };

/** Half a name, the last four of a policy, a claim number, a phone, a street, a payment. Whatever the caller gives. */
export function search(s: Store, me: Person, q: string, limit = 8) {
  const t = fold(q).trim().slice(0, 100);
  const empty = { more: { customers: 0, policies: 0 }, customers: [] as any[], policies: [] as any[], claims: [] as any[], payments: [] as any[] };
  if (t.length < 2) return empty;
  const said = t.split(/[\s,.-]+/).filter(Boolean), tokens = said.filter(k => !SMALL.has(k) || said.length === 1);
  if (!tokens.length) return empty; // as the names are split below: Mei-Ling, St. Pierre, Jr.
  const digits = t.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); // +1 in front of a whole number is the country
  const numeric = digits.length >= 2 && /^[\d\s().+-]+$/.test(t);

  // customers, found under every name and number they were ever entered with
  const score = new Map<string, number>();
  const hit = (id: string, n: number) => { const p = s.person(id).id; score.set(p, Math.max(score.get(p) ?? 0, n)); };
  const byName = (close: boolean) => {
    for (const c of s.customers.values()) {
      const words = fold(`${c.name} ${c.fileName}`).split(/[\s,.-]+/).filter(Boolean);
      let total = 0;
      for (const k of tokens) {
        let best = 0;
        for (const w of words) best = Math.max(best, w === k ? 4 : w.startsWith(k) ? 3 : k.length >= 3 && w.includes(k) ? 2 : close && k.length >= 4 && near(k, w) ? 1 : 0);
        if (!best && k === String(c.born)) best = 3;
        if (!best && (k.length >= 3 && fold(`${c.address} ${c.town}`).includes(k) || place(fold(c.address)).split(/[\s,.-]+/).includes(STREET[k] ?? k))) best = 1;
        if (!best) { total = 0; break; }
        total += best;
      }
      if (total) hit(c.id, 10 + total - tokens.length);
    }
  };
  if (!numeric) byName(false);
  if (!numeric && t.length >= 4) { const short = place(t); for (const c of s.customers.values()) { const a = fold(`${c.address}, ${c.town}`); if (a.includes(t) || place(a).includes(short)) hit(c.id, 9); } }
  for (const c of s.customers.values()) {
    if (fold(c.id) === t) hit(c.id, 100);
    else if (digits.length >= 4 && numeric) { const p = c.phone.replace(/\D/g, ''); if (p === digits) hit(c.id, 60); else if (p.endsWith(digits)) hit(c.id, digits.length >= 7 ? 50 : 6); }
    if (t.includes('@') && fold(c.email).startsWith(t)) hit(c.id, 50);
  }
  if (!numeric && !score.size) byName(true);
  const openBy = new Map<string, number>();
  for (const r of s.rows.values()) if (r.status !== 'closed') openBy.set(r.customerId, (openBy.get(r.customerId) ?? 0) + 1);
  const policiesOf = new Map<string, string[]>();
  for (const p of s.policies.values()) { const c = s.person(p.customerId).id; policiesOf.set(c, [...(policiesOf.get(c) ?? []), p.id]); }
  const customers = [...score].sort((a, b) => b[1] - a[1] || (openBy.get(b[0]) ?? 0) - (openBy.get(a[0]) ?? 0) || s.customers.get(a[0])!.name.localeCompare(s.customers.get(b[0])!.name));

  const compact = t.replace(/[\s-]/g, '');
  const policies: [string, number][] = [];
  // "jessup 2596" is the policy ending in 2596 that belongs to a Jessup, and "sean finnegan 1962" is a person and the year they were born: never somebody else's policy.
  const words = tokens.filter(k => !/^\d+$/.test(k)), last4 = tokens.find(k => /^\d{4}$/.test(k));
  if (words.length && last4) for (const p of s.policies.values()) {
    if (!p.id.endsWith(last4)) continue;
    const c = s.person(p.customerId), have = fold(`${c.name} ${c.fileName} ${c.town} ${c.address}`).split(/[\s,.-]+/);
    if (words.every(k => have.some(w => w.startsWith(k)))) policies.push([p.id, 120]);
  }
  // a name and what they have: "jessup boat", "jessup pontoon"
  if (words.length > 1 && !last4) for (const p of s.policies.values()) {
    const c = s.person(p.customerId), names = fold(`${c.name} ${c.fileName}`).split(/[\s,.-]+/), thing = fold(`${p.insured} ${CALLED[p.product]}`).split(/[\s,.-]+/);
    let name = false, what = false;
    if (words.every(k => names.some(w => w.startsWith(k)) ? (name = true) : thing.some(w => w.startsWith(k)) ? (what = true) : false) && name && what) policies.push([p.id, 60 + (p.end ? 0 : 20)]);
  }
  if (digits.length >= 3 && /^h?p?[hcb]?\d+$/.test(compact)) for (const p of s.policies.values()) {
    const n = p.id.slice(5), whole = fold(p.id).replace(/-/g, '');
    const v = whole === compact || n === digits ? 100 : digits.length === 4 && n.endsWith(digits) ? 50 : /^h?p?[hcb]?\d+$/.test(compact) && n.includes(digits) ? 10 : 0;
    if (v) policies.push([p.id, v + (p.end ? 0 : 5) + (openBy.has(s.person(p.customerId).id) ? 1 : 0)]);
  }
  policies.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const claims: [string, number][] = [];
  if (/^\d{2}-?\d{1,4}$|^\d{2,4}$/.test(t)) for (const r of s.rows.values()) {
    const v = r.id === t || r.id.replace('-', '') === compact && compact.length === 6 ? 100 : t.includes('-') ? (r.id.startsWith(t) ? 40 : 0) : r.id.slice(3) === t.padStart(4, '0') ? 30 : 0;
    if (v) claims.push([r.id, v + (r.status !== 'closed' ? 5 : 0) + (r.adjusterId === me.id ? 3 : 0)]);
  }
  claims.sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]));

  const payments: string[] = [];
  if (me.role !== 'intake') for (const p of s.payments.values()) {
    if (me.role !== 'auditor' && s.claims.get(p.claimId)?.office !== me.team) continue;
    if (fold(p.id) === t || (t.length >= 4 && !numeric && tokens.every(k => fold(p.payee).includes(k) || place(fold(p.payee)).split(/\s+/).includes(STREET[k] ?? k)))) payments.push(p.id);
  }
  return {
    more: { customers: Math.max(0, customers.length - limit), policies: Math.max(0, policies.length - limit) },
    customers: customers.slice(0, limit).map(([id]) => {
      const c = s.customers.get(id)!, also = s.alsoKnownAs(id);
      return { id, name: c.name, address: c.address, town: c.town, phone: c.phone, born: c.born, also: also.map(a => a.id), policies: policiesOf.get(id)?.length ?? 0, has: [...new Set((policiesOf.get(id) ?? []).map(x => s.policies.get(x)!).filter(x => policyState(x, s.today) === 'active').map(x => x.product))].sort((a, b) => 'HOMECARBOAT'.indexOf(a) - 'HOMECARBOAT'.indexOf(b)), open: openBy.get(id) ?? 0 };
    }),
    policies: policies.slice(0, limit).map(([id]) => { const p = s.policies.get(id)!; return { id, customerId: s.person(p.customerId).id, customer: s.person(p.customerId).name, product: p.product, insured: p.insured, office: p.office, start: p.start, end: p.end }; }),
    claims: claims.slice(0, limit).map(([id]) => { const r = s.rows.get(id)!; return { id, customer: r.customer, status: r.status, loss: r.loss, adjusterId: r.adjusterId, lossDate: r.lossDate }; }),
    payments: payments.slice(-5).reverse().map(id => { const p = s.payments.get(id)!; return { id, claimId: p.claimId, payee: p.payee, amountCents: p.amountCents, date: p.date, status: p.status }; }),
  };
}
