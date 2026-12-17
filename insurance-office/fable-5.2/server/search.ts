// Finds people the way a phone call goes: half a name, the last four digits of the card, a phone
// number, a street. Accents, capitals and "LAST, FIRST" don't matter, and one slip of the finger is forgiven.
import type { World } from './world.ts';
import type { ClaimRow, CustomerRow, PaymentRow, Person, PolicyRow } from '../shared/model.ts';
import { fold } from '../shared/format.ts';

interface Entry { row: CustomerRow; name: string[]; rest: string[]; digits: string[] }

/** One letter wrong, missing, extra, or two swapped. */
export function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (i === a.length && i === b.length) return true;
  const ra = a.slice(i); const rb = b.slice(i);
  return ra.slice(1) === rb.slice(1) || ra.slice(1) === rb || ra === rb.slice(1) || (ra.length > 1 && rb.length > 1 && ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2));
}

export interface Hits { customers: (CustomerRow & { policyIds: string[] })[]; policies: PolicyRow[]; claims: ClaimRow[]; payments: PaymentRow[]; guessed: boolean; more: number; morePayments?: number }

export class SearchIndex {
  private entries: Entry[] = [];
  private world: World;
  constructor(world: World) {
    this.world = world;
    const joined = new Set<string>();
    for (const c of world.customers.values()) {
      if (joined.has(c.id)) continue; // the second number of somebody already in here
      const also = c.alsoId ? world.customers.get(c.alsoId)! : null;
      if (also) joined.add(also.id);
      const digits = [c.phone.replace(/\D/g, ''), c.id.slice(1)]; if (also) digits.push(also.id.slice(1));
      const name = fold(c.name).split(' '); if (also) for (const w of fold(also.name).split(' ')) if (w.length > 1 && !name.includes(w)) name.push(w);
      this.entries.push({ row: c, name, rest: [...fold(c.address).split(' '), ...fold(c.town).split(' '), ...c.email.toLowerCase().split(/[@.]/)], digits });
    }
  }

  find(q: string, u: Person, limit = 12): Hits {
    const w = this.world; const out: Hits = { customers: [], policies: [], claims: [], payments: [], guessed: false, more: 0 };
    const raw = q.trim(); if (!raw) return out;
    const cust = new Map<string, number>(); const pol = new Map<string, number>();
    const squash = raw.replace(/[\s()-]/g, '');
    const primary = (id: string) => { const c = w.customers.get(id)!; return c.alsoId && c.alsoId < c.id ? c.alsoId : c.id; };

    // Numbers on paper: claims, payments, cards.
    const claim = raw.match(/^(\d\d)[-\s]?(\d{1,4})$/);
    if (claim) for (const c of w.claims.values()) {
      const [y, n] = c.id.split('-');
      if ((raw.includes('-') || squash.length > 4) ? y === claim[1] && (n === claim[2].padStart(4, '0') || n.startsWith(claim[2])) : n === squash) out.claims.push(c);
    } else if (/^\d{1,4}$/.test(squash)) { const n = squash.padStart(4, '0'); for (const c of w.claims.values()) if (c.id.endsWith('-' + n)) out.claims.push(c); }
    if (u.role !== 'INTAKE' && /^p\d{3,}$/i.test(squash)) for (const p of w.payments.values()) if (p.id.startsWith(squash.toUpperCase())) out.payments.push(p);
    if (u.role !== 'INTAKE' && claim) for (const p of w.payments.values()) if (p.claimMissing && p.claimId === raw) out.payments.push(p);

    // Whoever was harmed rings as well, and isn't a customer.
    { const f = fold(raw).split(' ').filter(Boolean); const d = squash.replace(/\D/g, ''); for (const c of w.claims.values()) if (c.otherName || c.otherPhone) { const t = ' ' + fold(c.otherName ?? ''); const tel = (c.otherPhone ?? '').replace(/\D/g, ''); if ((f.length && f.every((x) => t.includes(' ' + x))) || (d.length >= 4 && d.length === squash.length && tel.includes(d))) if (!out.claims.includes(c)) out.claims.push(c); } }

    const num = squash.replace(/^hp[hcb]?/i, '');
    if (/^\d{3,}$/.test(num)) {
      for (const p of w.policies.values()) {
        const d = p.id.slice(5);
        if (d.endsWith(num) || (num.length >= 5 && d.startsWith(num))) pol.set(p.id, (d.endsWith(num) ? 2 : 1) + (p.active ? 1 : 0));
      }
      for (const e of this.entries) for (const d of e.digits) if (num.length >= 4 && (d.endsWith(num) || (num.length >= 5 && d.includes(num)))) cust.set(e.row.id, Math.max(cust.get(e.row.id) ?? 0, 1));
    } else if (/^c\d{3,}$/i.test(squash)) {
      const id = squash.toUpperCase(); for (const c of w.customers.values()) if (c.id.startsWith(id)) cust.set(primary(c.id), 3);
    } else {
      // Words, and possibly the digits of a card among them: "jessup 2532".
      const words = fold(raw).split(' ').filter(Boolean);
      const score = (e: Entry, loose: boolean): number => {
        let s = 0;
        for (const q1 of words) {
          let best = 0;
          if (/^\d{4}$/.test(q1) && this.policiesOf(e.row).some((p) => p.id.endsWith(q1))) best = 6;
          for (const t of e.name) { if (t === q1) best = Math.max(best, 10); else if (t.startsWith(q1)) best = Math.max(best, 8); else if (q1.length >= 3 && t.includes(q1)) best = Math.max(best, 4); }
          if (best < 4) for (const t of e.rest) { if (t === q1) best = Math.max(best, 3); else if (q1.length >= 2 && t.startsWith(q1)) best = Math.max(best, 2); }
          if (!best && loose && q1.length >= 4) for (const t of e.name) if (nearly(t, q1) || (t.length > q1.length && nearly(t.slice(0, q1.length), q1))) best = Math.max(best, 5);
          if (!best) return 0;
          s += best;
        }
        return s + (e.row.active > 0 ? 0.5 : 0) + (fold(e.row.name).startsWith(words[0]) ? 0.25 : 0);
      };
      for (const e of this.entries) { const s = score(e, false); if (s) cust.set(e.row.id, s); }
      if (!cust.size) { for (const e of this.entries) { const s = score(e, true); if (s) cust.set(e.row.id, s); } out.guessed = cust.size > 0; }
      if (u.role !== 'INTAKE') { const f = fold(raw); if (f.length >= 3) for (const p of [...w.payments.values()].reverse()) if (fold(p.payee).includes(f)) { if (out.payments.length < 5) out.payments.push(p); else out.morePayments = (out.morePayments ?? 0) + 1; } }
    }
    out.policies = [...pol].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([id]) => w.policies.get(id)!);
    out.customers = [...cust].map(([id, s]) => ({ c: w.customers.get(id)!, s })).sort((a, b) => b.s - a.s || a.c.name.localeCompare(b.c.name)).slice(0, limit).map(({ c }) => ({ ...c, policyIds: this.policiesOf(c).map((p) => p.id) }));
    out.more = Math.max(0, cust.size - limit) + Math.max(0, pol.size - limit);
    out.claims = out.claims.sort((a, b) => b.id.localeCompare(a.id)).slice(0, limit).map((c) => w.seenBy(u, c));
    return out;
  }
  private byCustomer: Map<string, PolicyRow[]> | null = null;
  policiesOf(c: CustomerRow): PolicyRow[] {
    this.byCustomer ??= Map.groupBy([...this.world.policies.values()], (p) => p.customerId);
    return [...(this.byCustomer.get(c.id) ?? []), ...(c.alsoId ? this.byCustomer.get(c.alsoId) ?? [] : [])].sort((a, b) => Number(b.active) - Number(a.active) || a.start.localeCompare(b.start));
  }
}
