// One set of books: the database, the rows the lists are made of, and every change that can be made.
// The live portal is one World. Each showing of the film gets its own, and it is thrown away after.
import { DatabaseSync } from 'node:sqlite';
import type { StatementSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import type {
  ClaimFile, ClaimRow, Codes, CustomerRow, Finding, HistoryRow, NoteRow, PaymentRow, Person, PolicyRow, Status,
} from '../shared/model.ts';
import { STATUSES } from '../shared/model.ts';
import { payWarnings, coverage, coverText, nextStep, OVERDUE_DAYS, STATUS_NAME } from '../shared/rules.ts';
import { day, daysBetween, firstName, isDay, isNamed, usd, visible } from '../shared/format.ts';
import type { Clock } from './clock.ts';
import { SearchIndex } from './search.ts';

/** A request that is turned down, in words for the person who made it. */
export class Refusal extends Error {
  status: number;
  extra: Record<string, unknown>;
  constructor(status: number, message: string, extra: Record<string, unknown> = {}) {
    super(message); this.status = status; this.extra = extra;
  }
}
function no(message: string): never { throw new Refusal(403, message); }
function rule(message: string, extra: Record<string, unknown> = {}): never { throw new Refusal(422, message, extra); }

type Rec = Record<string, any>;
export type Listener = (e: { type: string; [k: string]: unknown }) => void;

export interface ApiClaim {
  id: string; status: Status; policyId: string; lossDate: string; adjusterId: string | null;
  reserveCents: number; paidCents: number | null; covered: boolean; version: number;
}

/** What was sent where words belong. Anything that isn't words or a number counts as nothing, so it is turned down and never breaks anything. */
const words = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').trim();
/** The last change that moved a claim along. Handing it over doesn't, and neither does setting money aside. */
const MOVED = `SELECT claim_id, max(at) at FROM history WHERE claim_id IS NOT NULL AND field IN ('status', 'estimateCents', 'payment', 'lossDate', 'loss') AND NOT (field = 'status' AND from_json = 'null') AND NOT (field = 'payment' AND to_json = '"void"')
  AND detail IS NOT 'Undone' AND NOT EXISTS (SELECT 1 FROM history z WHERE z.claim_id = history.claim_id AND z.detail = 'Undone' AND z.version = history.version + 1)`;
const RELEASED = 'Released when the claim was closed';
const WHOLE = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
const MAX_CENTS = 100_000_000_00;

export class World {
  db: DatabaseSync;
  clock: Clock;
  codes: Codes;
  people = new Map<string, Person>();
  claims = new Map<string, ClaimRow>();
  customers = new Map<string, CustomerRow>();
  policies = new Map<string, PolicyRow>();
  payments = new Map<string, PaymentRow>();
  index: SearchIndex;
  listeners = new Set<Listener>();
  private countedOn = '';
  private own = new Map<string, [number, number]>(); // claims under each customer number by itself
  private prepared = new Map<string, StatementSync>();
  private claimsOfPolicy = new Map<string, Set<string>>();

  constructor(file: string, clock: Clock) {
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 4000; PRAGMA recursive_triggers = ON;');
    this.clock = clock;
    clock.after((this.one('SELECT max(at) m FROM (SELECT max(at) at FROM history UNION ALL SELECT max(at) FROM notes)')?.m as string) ?? null);
    this.codes = JSON.parse(this.one(`SELECT value FROM meta WHERE key = 'codes'`)!.value);
    for (const p of this.all('SELECT * FROM people')) this.people.set(p.id, { id: p.id, name: p.name, role: p.role, team: p.team, limitCents: p.limit_cents, started: p.started, left: p.left_on });
    this.load();
    this.index = new SearchIndex(this);
  }
  close() { this.db.close(); }

  // ---- small database helpers
  private stmt(sql: string): StatementSync {
    let s = this.prepared.get(sql);
    if (!s) this.prepared.set(sql, (s = this.db.prepare(sql)));
    return s;
  }
  all(sql: string, ...a: any[]): Rec[] { return this.stmt(sql).all(...a) as Rec[]; }
  one(sql: string, ...a: any[]): Rec | undefined { return this.stmt(sql).get(...a) as Rec | undefined; }
  run(sql: string, ...a: any[]) { return this.stmt(sql).run(...a); }
  private tx<T>(f: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try { const r = f(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  emit(e: { type: string; [k: string]: unknown }) { for (const l of this.listeners) l(e); }

  // ---- rows
  /** A new day moves every claim's age, so the rows are counted again on the first request of the day. */
  newDay() { if (this.countedOn === this.clock.today()) return; this.load(); this.index = new SearchIndex(this); this.emit({ type: 'again' }); }
  private load() {
    this.countedOn = this.clock.today(); for (const m of [this.claims, this.customers, this.policies, this.payments, this.claimsOfPolicy]) m.clear();
    const same = new Map<string, Rec>();
    const cust = this.all('SELECT * FROM customers ORDER BY id');
    for (const c of cust) if (c.same_as) same.set(c.same_as, c);
    const firstSince = (c: Rec) => { const o = c.same_as ? cust.find((x) => x.id === c.same_as) : same.get(c.id); return o && o.since < c.since ? o.since : c.since; };
    for (const c of cust) this.customers.set(c.id, {
      id: c.id, name: c.name, born: c.born, phone: c.phone, email: c.email, address: c.address, town: c.town, since: firstSince(c),
      alsoId: same.get(c.id)?.id ?? c.same_as ?? null, alsoName: same.get(c.id)?.name ?? (c.same_as ? this.customers.get(c.same_as)?.name : null) ?? null,
      policies: 0, active: 0, claims: 0, openClaims: 0,
    });
    const today = this.clock.today();
    for (const p of this.all('SELECT * FROM policies ORDER BY id')) {
      const c = this.customers.get(p.customer_id)!;
      const active = p.start_on <= today && (p.end_on === null || p.end_on >= today);
      this.policies.set(p.id, {
        id: p.id, customerId: c.id, customer: c.name, town: c.town, office: p.office, product: p.product, insured: p.insured, covers: p.covers.split(' '),
        limitCents: p.limit_cents, deductibleCents: p.deductible_cents, premiumCents: p.premium_cents, start: p.start_on, end: p.end_on, endedBecause: p.ended_because,
        active, claims: 0, openClaims: 0,
      });
      c.policies++; if (active) c.active++;
      this.claimsOfPolicy.set(p.id, new Set());
    }
    for (const c of this.customers.values()) if (c.alsoId && c.alsoId > c.id) { const o = this.customers.get(c.alsoId)!; c.policies = o.policies = c.policies + o.policies; c.active = o.active = c.active + o.active; }
    for (const r of this.all('SELECT * FROM claims ORDER BY id')) this.claimsOfPolicy.get(r.policy_id)!.add(r.id);
    const pays = Map.groupBy(this.all('SELECT * FROM payments ORDER BY id'), (p) => p.claim_ref as string);
    const notes = Map.groupBy(this.all('SELECT notes.*, b.note_id IS NOT NULL AS back FROM notes LEFT JOIN notes_back b ON b.note_id = notes.id ORDER BY claim_id, at, id'), (n) => n.claim_id as string);
    const moved = new Map(this.all(`${MOVED} GROUP BY claim_id`).map((h) => [h.claim_id as string, h.at as string]));
    for (const r of this.all('SELECT * FROM claims ORDER BY id')) this.claims.set(r.id, this.row(r, pays.get(r.id) ?? [], notes.get(r.id) ?? [], moved.get(r.id) ?? null));
    for (const list of pays.values()) for (const p of list) this.payments.set(p.id, this.payRow(p));
    this.countUp();
  }
  private countUp(policyId?: string) {
    for (const p of policyId ? [this.policies.get(policyId)!] : this.policies.values()) {
      const ids = [...this.claimsOfPolicy.get(p.id)!];
      p.claims = ids.length;
      p.openClaims = ids.filter((i) => this.claims.get(i)!.status !== 'closed').length;
    }
    const of = policyId ? this.policies.get(policyId)!.customerId : null;
    const sums = new Map<string, [number, number]>();
    for (const p of this.policies.values()) if (!of || p.customerId === of) {
      const s = sums.get(p.customerId) ?? [0, 0]; s[0] += p.claims; s[1] += p.openClaims; sums.set(p.customerId, s);
    }
    // One person under two numbers is one person: both rows show everything.
    for (const [id, [a, b]] of sums) { const c = this.customers.get(id)!; this.own.set(id, [a, b]); c.claims = a; c.openClaims = b; }
    for (const id of sums.keys()) { const c = this.customers.get(id)!; const o = c.alsoId ? this.customers.get(c.alsoId) : null; if (!o) continue; const x = this.own.get(c.id) ?? [0, 0]; const y = this.own.get(o.id) ?? [0, 0]; c.claims = o.claims = x[0] + y[0]; c.openClaims = o.openClaims = x[1] + y[1]; }
  }

  private payRow(p: Rec): PaymentRow {
    const c = this.claims.get(p.claim_ref);
    return {
      id: p.id, claimId: p.claim_ref, claimMissing: p.claim_id === null, customer: c?.customer ?? '', office: c?.office ?? '', product: c?.product ?? null,
      adjusterId: c?.adjusterId ?? null, claimStatus: c?.status ?? null, date: p.date, payee: p.payee, amountCents: p.amount_cents, status: p.status,
      enteredBy: p.entered_by, signedBy: p.signed_by, memo: p.memo, stoppedBy: p.stopped_by, stoppedOn: p.stopped_on, stoppedWhy: p.stopped_why,
    };
  }

  private row(r: Rec, pays: Rec[], notes: Rec[], moved: string | null): ClaimRow {
    const pol = this.policies.get(r.policy_id)!; const cust = this.customers.get(pol.customerId)!;
    const today = this.clock.today();
    let gross = 0; let back = 0; let waiting = 0; let waitingSince: string | null = null; let last: string = r.reported;
    for (const p of pays) {
      if (p.date > last) last = p.date;
      if (p.status === 'paid') { if (p.amount_cents > 0) gross += p.amount_cents; else back -= p.amount_cents; }
      if (p.status === 'waiting') { waiting += p.amount_cents; if (!waitingSince || p.date < waitingSince) waitingSince = p.date; }
    }
    let work: string = last; if (moved && moved.slice(0, 10) > work) work = moved.slice(0, 10);
    let here = moved !== null; // whether the owner has worked on it in this portal
    let ownAt = moved ?? ''; let word: Rec | null = null; let bill: string | null = null;
    let contacted = false; let tried: string | null = null; let asking: string | null = null;
    for (const n of notes) {
      if (n.back) continue;
      const d = n.at.slice(0, 10); if (d > last && !n.many) last = d; // a note on many claims at once is no sign of work on this one
      const role = this.people.get(n.by)?.role;
      const own = n.by === r.adjuster_id;
      // A note says something, it doesn't move the claim. Reaching the customer does.
      if ((n.old || n.call === 'reached') && d > work) work = d;
      if (own && !n.old && !n.many) here = true;
      if (own && !n.many) ownAt = n.at > ownAt ? n.at : ownAt; else if (!own && !n.old) word = n;
      if (own || (n.old && role !== 'INTAKE')) bill = n.text.match(/payment once the (\w+) is in/i)?.[1]?.toLowerCase() ?? (/still|no answer|chased/i.test(n.text) ? bill : null);
      // Whoever calls says what came of it. Only in the old notes does it have to be read from the words.
      if (!n.old) { if (n.call === 'reached') contacted = true; else if (n.call === 'tried') tried = d; }
      else if (role === 'ADJUSTER' || role === 'SUPERVISOR') { if (/no answer|left a message|will call back|on vacation|try again/i.test(n.text)) tried = d; else contacted = true; }
      if (/called to ask where it stands|is asking|asked twice when the money/i.test(n.text)) asking = d;
      else if (asking && (role === 'ADJUSTER' || role === 'SUPERVISOR') && d > asking) asking = null;
    }
    const cov = coverage(r.loss_date, r.loss, pol);
    const adj = r.adjuster_id ? this.people.get(r.adjuster_id)! : null;
    const paid = gross - back; const open = r.status !== 'closed';
    const quiet = Math.max(0, daysBetween(last, today));
    const payTo = !cov.covered || !open ? 0 : r.estimate_cents === null ? null : Math.max(0, Math.min(r.estimate_cents - pol.deductibleCents, pol.limitCents) - gross - waiting);
    const lastNote = notes.findLast((n) => !n.back);
    if (word && (word.at <= ownAt || (r.assigned_on && word.at.slice(0, 10) < r.assigned_on) || (r.status === 'new' && word.by === r.assigned_by))) word = null;
    // A date read out of an old note is only a guess. Once the owner has worked on the claim here, it has served its purpose.
    const diary = r.follow_up_read && here ? null : r.follow_up;
    const handed = !!(open && r.assigned_on && r.assigned_by && r.assigned_by !== r.adjuster_id && !notes.some((n) => n.by === r.adjuster_id && n.at.slice(0, 10) >= r.assigned_on && !n.old) && !(moved && moved.slice(0, 10) > r.assigned_on));
    const lastPay = pays.at(-1); const sent = open && lastPay?.status === 'void' && lastPay.stopped_why && lastPay.stopped_by !== lastPay.entered_by ? lastPay : null;
    const sentBack = sent ? { id: sent.id, by: sent.stopped_by, on: sent.stopped_on, why: sent.stopped_why, amountCents: sent.amount_cents, payee: sent.payee } : null;
    const step = nextStep({
      status: r.status, customer: cust.name, adjusterId: r.adjuster_id, adjusterName: adj?.name ?? null, adjusterLeft: adj?.left ?? null,
      covered: cov.covered, coverWhy: cov.why, reported: r.reported, lastActivity: last, lastWork: work, bill,
      word: word ? { by: this.people.get(word.by)!.name, on: word.at.slice(0, 10), text: word.text, many: word.many === 1 } : null, handed: handed ? { by: this.people.get(r.assigned_by)?.name ?? null, on: r.assigned_on } : null,
      sentBack: sentBack ? { ...sentBack, by: this.people.get(sentBack.by)!.name } : null, contacted, tried, estimateCents: r.estimate_cents,
      deductibleCents: pol.deductibleCents, limitCents: pol.limitCents, grossCents: gross, paidCents: paid, waitingCents: waiting, waitingSince,
      reserveCents: r.reserve_cents, followUp: diary, followUpWhy: diary ? r.follow_up_why : null, asking,
    }, today);
    const overdue = open && quiet > OVERDUE_DAYS;
    const flags: string[] = [];
    if (overdue) flags.push('overdue');
    if (waiting > 0) flags.push('waiting');
    if (open && !r.adjuster_id) flags.push('unassigned');
    if (open && adj?.left) flags.push('left');
    if (!cov.covered) flags.push('uncovered');
    if (paid > pol.limitCents) flags.push('overlimit');
    const owed = !cov.covered ? 0 : r.estimate_cents === null ? Infinity : Math.max(0, Math.min(r.estimate_cents - pol.deductibleCents, pol.limitCents));
    if (paid > owed) flags.push('overestimate');
    if (paid > 0 && !cov.covered) flags.push('paiduncovered');
    if (!open && r.reserve_cents > 0) flags.push('leftover');
    const twins = [...this.claimsOfPolicy.get(pol.id)!].some((id) => { if (id === r.id) return false; const o = this.claims.get(id); return o && o.lossDate === r.loss_date && o.loss === r.loss; });
    if (twins) flags.push('twin');
    return {
      id: r.id, status: r.status, version: r.version, policyId: pol.id, customerId: cust.id, customer: cust.name, phone: cust.phone, town: cust.town, office: r.office,
      product: pol.product, insured: pol.insured, adjusterId: r.adjuster_id, loss: r.loss, lossDate: r.loss_date, reported: r.reported, closed: r.closed, place: r.place, what: r.what,
      estimateCents: r.estimate_cents, reserveCents: r.reserve_cents, limitCents: pol.limitCents, deductibleCents: pol.deductibleCents,
      covered: cov.covered, coverWhy: cov.why, policyStart: pol.start, policyEnd: pol.end,
      grossCents: gross, recoveredCents: back, paidCents: paid, waitingCents: waiting, toPayCents: payTo,
      lastActivity: last, ageDays: Math.max(0, daysBetween(r.reported, today)), quietDays: quiet, overdue, followUp: diary, followUpWhy: diary ? r.follow_up_why : null,
      contacted, lastNote: lastNote ? { at: lastNote.at, by: lastNote.by, text: lastNote.text } : null,
      lastWork: work, word: word ? { at: word.at, by: word.by, text: word.text, many: word.many === 1 } : null, assignedOn: r.assigned_on, assignedBy: r.assigned_by, justHanded: handed, sentBack, otherName: r.other_name, otherPhone: r.other_phone, step, flags,
    };
  }

  /** Recomputes one claim after a change and tells everybody who is watching. */
  private refresh(id: string, by: string, said: string) {
    const r = this.one('SELECT * FROM claims WHERE id = ?', id)!;
    this.claimsOfPolicy.get(r.policy_id)!.add(id);
    const pays = this.all('SELECT * FROM payments WHERE claim_ref = ? ORDER BY id', id);
    const fresh = this.row(r, pays, this.all('SELECT notes.*, b.note_id IS NOT NULL AS back FROM notes LEFT JOIN notes_back b ON b.note_id = notes.id WHERE claim_id = ? ORDER BY at, id', id), (this.one(`${MOVED} AND claim_id = ?`, id)?.at as string) ?? null);
    this.claims.set(id, fresh);
    if (fresh.flags.includes('twin')) for (const o of this.claimsOfPolicy.get(r.policy_id)!) { const c = this.claims.get(o)!; if (o !== id && c.lossDate === fresh.lossDate && c.loss === fresh.loss && !c.flags.includes('twin')) c.flags.push('twin'); }
    const rows = pays.map((p) => this.payRow(p));
    for (const p of rows) this.payments.set(p.id, p);
    this.countUp(r.policy_id);
    this.emit({ type: 'claim', id, version: fresh.version, by, said, row: fresh, payments: rows });
  }

  // ---- who may do what
  person(id: string): Person | undefined { return this.people.get(id); }
  claimOr404(id: string): ClaimRow { return this.claims.get(id) ?? (() => { throw new Refusal(404, `There is no claim ${id}.`); })(); }

  mayWork(u: Person, c: ClaimRow): boolean {
    return (u.role === 'ADJUSTER' && c.adjusterId === u.id) || (u.role === 'SUPERVISOR' && u.team === c.office);
  }
  private mustWork(u: Person, c: ClaimRow, doing: string) {
    if (u.role === 'AUDITOR') no('Auditors read everything and change nothing.');
    if (u.role === 'INTAKE') no(`Intake can't ${doing}. Leave a note for the adjuster instead.`);
    if (u.role === 'ADJUSTER' && c.adjusterId !== u.id) no(`Claim ${c.id} is ${c.adjusterId ? this.people.get(c.adjusterId)!.name + "'s" : "nobody's yet"}, not yours. You can leave a note on it.`);
    if (u.role === 'SUPERVISOR' && c.office !== u.team) no(`Claim ${c.id} belongs to ${c.office}. You look after ${u.team}.`);
  }

  // ---- history
  private write(u: string, claimId: string | null, about: string | null, field: string, from: unknown, to: unknown, detail: string | null, version: number | null) {
    const prev = (this.one('SELECT hash FROM history ORDER BY n DESC LIMIT 1')?.hash as string) ?? this.one(`SELECT value FROM meta WHERE key = 'seed_sha256'`)!.value;
    const at = this.clock.now(); const f = JSON.stringify(from ?? null); const t = JSON.stringify(to ?? null);
    const hash = createHash('sha256').update([prev, at, u, claimId, about, field, f, t, detail, version].join('\u001f')).digest('hex');
    this.run('INSERT INTO history (at, user_id, claim_id, about, field, from_json, to_json, detail, version, prev, hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', at, u, claimId, about, field, f, t, detail, version, prev, hash);
    this.run(`INSERT INTO meta VALUES ('history_head', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value`, hash);
  }
  private hist(r: Rec): HistoryRow {
    return { n: r.n, at: r.at, userId: r.user_id, claimId: r.claim_id, about: r.about, field: r.field, from: JSON.parse(r.from_json), to: JSON.parse(r.to_json), detail: r.detail, version: r.version };
  }
  historyOf(claimId: string, u: Person): HistoryRow[] {
    const rows = this.all('SELECT * FROM history WHERE claim_id = ? ORDER BY n', claimId).map((r) => this.hist(r));
    return this.historyFor(u, rows);
  }
  /** Money moves leave traces in more than one line: what came out of the reserve is the size of a payment. Intake gets the plain facts only. */
  private historyFor(u: Person, rows: HistoryRow[]): HistoryRow[] {
    if (u.role !== 'INTAKE') return rows;
    return rows.filter((h) => (h.field === 'note' || h.field === 'file' ? this.mayRead(u, h.userId) : true) && ['note', 'file', 'status', 'adjusterId', 'lossDate', 'loss', 'place', 'what', 'covered'].includes(h.field) || h.field.startsWith('other')).map((h) => ({ ...h, about: null, detail: h.field === 'covered' ? h.detail : null }));
  }
  recentHistory(u: Person, limit: number): HistoryRow[] {
    const rows = this.all('SELECT * FROM history ORDER BY n DESC LIMIT ?', limit).map((r) => this.hist(r));
    return u.role === 'AUDITOR' ? rows : rows.filter((h) => h.claimId && this.claims.get(h.claimId)?.office === u.team);
  }
  /** Walks the whole chain. Any line changed, added or taken out behind the portal's back breaks it. */
  verifyHistory(): { ok: boolean; lines: number; brokenAt: number | null } {
    let prev = this.one(`SELECT value FROM meta WHERE key = 'seed_sha256'`)!.value as string; let lines = 0; let expect = 1;
    for (const r of this.all('SELECT * FROM history ORDER BY n')) {
      const h = createHash('sha256').update([prev, r.at, r.user_id, r.claim_id, r.about, r.field, r.from_json, r.to_json, r.detail, r.version].join('\u001f')).digest('hex');
      if (r.prev !== prev || r.hash !== h || r.n !== expect) return { ok: false, lines, brokenAt: r.n };
      prev = r.hash; lines++; expect++;
    }
    for (const f of this.all('SELECT claim_id, name, data FROM files WHERE removed_by IS NULL')) { const print = createHash('sha256').update(f.data).digest('hex').slice(0, 16); const h = this.one(`SELECT n FROM history WHERE claim_id = ? AND field = 'file' AND about = ?`, f.claim_id, print); if (!h) return { ok: false, lines, brokenAt: Number(this.one(`SELECT max(n) n FROM history WHERE claim_id = ? AND field = 'file'`, f.claim_id)?.n ?? 0) }; }
    // Lines cut off the end leave a whole chain behind, so the last seal is kept apart as well.
    const head = this.one(`SELECT value FROM meta WHERE key = 'history_head'`)?.value as string | undefined;
    if (head !== undefined && head !== prev) return { ok: false, lines, brokenAt: lines + 1 };
    return { ok: true, lines, brokenAt: null };
  }

  // ---- reading
  api(c: ClaimRow, u: Person): ApiClaim {
    return { id: c.id, status: c.status, policyId: c.policyId, lossDate: c.lossDate, adjusterId: c.adjusterId, reserveCents: c.reserveCents, paidCents: u.role === 'INTAKE' ? null : c.paidCents, covered: c.covered, version: c.version };
  }
  /** Intake never sees payments: not the sums, not the words about them. */
  seenBy(u: Person, c: ClaimRow): ClaimRow {
    if (u.role !== 'INTAKE') return c;
    const closed = c.status === 'closed';
    // Days count from notes alone here: the day of a payment would show in them.
    const last = c.lastNote && c.lastNote.at.slice(0, 10) > c.reported ? c.lastNote.at.slice(0, 10) : c.reported; const quiet = Math.max(0, daysBetween(last, this.clock.today())); const overdue = !closed && quiet > OVERDUE_DAYS;
    const step = ['assign', 'call'].includes(c.step.key) ? { ...c.step, why: c.step.fact, heat: c.step.late }
      : { key: closed ? 'done' as const : 'estimate' as const, text: closed ? 'Nothing. It is closed.' : `With ${firstName(this.people.get(c.adjusterId!)?.name ?? 'the office')}`, why: '', fact: '', due: null, late: 0, heat: 0 };
    return {
      ...c, lastActivity: last, lastWork: last, quietDays: quiet, overdue, followUpWhy: null, word: null, sentBack: null, estimateCents: null, reserveCents: 0, grossCents: null, recoveredCents: null, paidCents: null, waitingCents: null, toPayCents: null, step,
      flags: [...(overdue ? ['overdue'] : []), ...c.flags].filter((f, i, a) => (f !== 'overdue' || (overdue && i === 0)) && a.indexOf(f) === i).filter((f) => ['overdue', 'unassigned', 'left', 'uncovered', 'twin'].includes(f)),
      lastNote: c.lastNote && !this.mayRead(u, c.lastNote.by) ? { ...c.lastNote, text: '' } : c.lastNote,
    };
  }
  /** Adjusters write about money in every other note and in their own words. No list of words catches that, so intake reads what intake wrote. */
  private mayRead(u: Person, by: string): boolean { return u.role !== 'INTAKE' || this.people.get(by)?.role === 'INTAKE'; }
  file(id: string, u: Person): ClaimFile {
    const c = this.claimOr404(id); const pol = this.policies.get(c.policyId)!; const cust = this.customers.get(c.customerId)!;
    const ids = [cust.id, cust.alsoId];
    const pays = u.role === 'INTAKE' ? null : this.all('SELECT * FROM payments WHERE claim_ref = ? ORDER BY date, id', id).map((p) => this.payRow(p));
    const notes: NoteRow[] = this.all('SELECT notes.*, b.note_id IS NOT NULL AS back FROM notes LEFT JOIN notes_back b ON b.note_id = notes.id WHERE claim_id = ? ORDER BY at, id', id).map((n) => {
      const hide = !this.mayRead(u, n.by);
      return { id: n.id, at: n.at, by: n.by, text: hide ? '' : n.text, hidden: hide || undefined, old: n.old === 1, call: n.call, back: n.back === 1 };
    });
    const old = [['claim', id], ['policy', pol.id], ['customer', cust.id], ...(pays ?? []).map((p) => ['payment', p.id])];
    return {
      claim: this.seenBy(u, c), customer: cust, policy: pol,
      otherPolicies: [...this.policies.values()].filter((p) => ids.includes(p.customerId) && p.id !== pol.id),
      otherClaims: [...this.claims.values()].filter((o) => ids.includes(o.customerId) && o.id !== id).map((o) => this.seenBy(u, o)).reverse(),
      payments: pays, notes, files: this.filesOf(id, u), history: this.historyOf(id, u),
      findings: u.role === 'INTAKE' ? [] : this.findings(u).filter((f) => f.claimId === id || (f.kind === 'twin' && f.text.includes(id))),
      old: old.flatMap(([kind, key]) => { const r = this.one('SELECT json FROM old_records WHERE kind = ? AND id = ?', kind, key); if (!r) return []; const row = JSON.parse(r.json); if (u.role === 'INTAKE') for (const k of ['estimate', 'reserve', 'unit']) delete row[k]; return [{ kind, id: key, row }]; }),
    };
  }
  customerFile(id: string, u: Person) {
    const c = this.customers.get(id); if (!c) throw new Refusal(404, `There is no customer ${id}.`);
    const ids = [c.id, c.alsoId];
    const old = ids.flatMap((i) => { const r = i && this.one(`SELECT json FROM old_records WHERE kind = 'customer' AND id = ?`, i); return r ? [{ kind: 'customer', id: i!, row: JSON.parse(r.json) }] : []; });
    return {
      customer: c, also: c.alsoId ? this.customers.get(c.alsoId)! : null,
      policies: [...this.policies.values()].filter((p) => ids.includes(p.customerId)).sort((a, b) => Number(b.active) - Number(a.active) || a.start.localeCompare(b.start)),
      claims: [...this.claims.values()].filter((o) => ids.includes(o.customerId)).map((o) => this.seenBy(u, o)).reverse(), old,
      history: this.all('SELECT * FROM history WHERE claim_id IS NULL AND about IN (?, ?) ORDER BY n DESC', c.id, c.alsoId ?? '').map((r) => this.hist(r)).filter((h) => u.role !== 'INTAKE' || ['phone', 'email', 'address', 'town'].includes(h.field)),
    };
  }
  /** Customers move and change their number. Each field comes with what it was when the form was opened, so nobody writes over a newer one. */
  patchCustomer(u: Person, id: string, body: Rec) {
    if (u.role === 'AUDITOR') no('Auditors read everything and change nothing.');
    const c = this.customers.get(id); if (!c) throw new Refusal(404, `There is no customer ${id}.`);
    const FIELDS: Record<string, [string, string]> = { phone: ['phone', 'phone number'], email: ['email', 'email'], address: ['address', 'address'], town: ['town', 'town'] };
    const set: { f: 'phone' | 'email' | 'address' | 'town'; from: string; to: string }[] = [];
    for (const [f, pair] of Object.entries(body)) {
      if (!Object.hasOwn(FIELDS, f)) rule(`A customer has no “${f}” that can be changed here.`);
      const { was, is } = (pair ?? {}) as { was?: unknown; is?: unknown }; if (typeof was !== 'string' || typeof is !== 'string') rule('Send what it was and what it is now.');
      const key = f as 'phone'; let to = (is as string).trim();
      if (c[key] !== was) throw new Refusal(409, `The ${FIELDS[f][1]} was changed to “${c[key]}” while you had this open. Nothing of yours was saved.`, { customer: c });
      if (f === 'phone') { const d = to.replace(/\D/g, ''); if (d.length !== 10) rule('A phone number has ten digits.'); to = `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`; }
      if (f === 'email' && to && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) rule("That isn't an email address."); if (f !== 'email' && !to) rule(`The ${FIELDS[f][1]} can't be empty.`); if (to.length > 200) rule('That is too long.');
      if (to !== c[key]) set.push({ f: key, from: c[key], to });
    }
    if (set.length) {
      // One person under two numbers has one telephone.
      const both = [c, ...(c.alsoId ? [this.customers.get(c.alsoId)!] : [])];
      this.tx(() => { for (const x of both) for (const s of set) if (x[s.f] !== s.to) { this.run(`UPDATE customers SET ${s.f} = ? WHERE id = ?`, s.to, x.id); this.write(u.id, null, x.id, s.f, x[s.f], s.to, null, null); } });
      for (const x of both) for (const s of set) x[s.f] = s.to;
      for (const p of this.policies.values()) if (both.some((x) => x.id === p.customerId)) { p.town = c.town; for (const cl of this.claimsOfPolicy.get(p.id)!) { const r = this.claims.get(cl)!; r.phone = c.phone; r.town = c.town; } }
      this.index = new SearchIndex(this); this.emit({ type: 'customer', id, by: u.id });
    }
    return c;
  }
  report(u: Person) {
    if (u.role === 'INTAKE') no("Intake doesn't see the money report.");
    const mine = (c: ClaimRow) => u.role === 'AUDITOR' || (u.role === 'SUPERVISOR' ? c.office === u.team : c.adjusterId === u.id);
    let openClaims = 0; let openReserveCents = 0; let paidCents = 0; let overdueClaims = 0;
    for (const c of this.claims.values()) {
      if (!mine(c)) continue;
      paidCents += c.paidCents!;
      if (c.status === 'closed') continue;
      openClaims++; openReserveCents += c.reserveCents; if (c.overdue) overdueClaims++;
    }
    // Money that went out on a claim that isn't in the file still went out: it counts for the company.
    if (u.role === 'AUDITOR') for (const p of this.payments.values()) if (p.claimMissing && p.status === 'paid') paidCents += p.amountCents;
    return { openClaims, openReserveCents, paidCents, overdueClaims };
  }
  findings(u: Person): Finding[] {
    const rows = this.all('SELECT * FROM findings ORDER BY id').map((f): Finding => {
      let open = f.settled_by === null;
      if (f.kind === 'leftover' && this.claims.get(f.claim_id)!.reserveCents === 0) open = false;
      return { id: f.id, kind: f.kind, office: f.office, claimId: f.claim_id, customerId: f.customer_id, paymentId: f.payment_id, text: f.text, action: f.action, open, settledBy: f.settled_by, settledAt: f.settled_at, settledText: f.settled_text };
    });
    if (u.role === 'AUDITOR') return rows;
    return rows.filter((f) => f.office === u.team);
  }

  // ---- changing a claim
  /** A version may be left out of a payment, but a broken one is never taken for a missing one. */
  private upToDate(u: Person, c: ClaimRow, version: unknown) {
    if (version === undefined || version === null) return;
    if (!WHOLE(version)) rule('The version has to be a whole number.');
    if (version !== c.version) this.stale(u, c, version);
  }
  private stale(u: Person, c: ClaimRow, version: number): never {
    const since = this.all('SELECT * FROM history WHERE claim_id = ? AND version > ? ORDER BY n', c.id, version).map((r) => this.hist(r));
    const last = since.at(-1); const who = last ? this.people.get(last.userId)?.name : 'Somebody';
    throw new Refusal(409, `${who} changed this claim while you had it open. Nothing of yours was saved yet.`, { claim: this.api(c, u), changes: this.historyFor(u, since) });
  }
  /** Takes back the last thing this person did to the claim, as long as nobody has touched it since. The history keeps both. */
  undo(u: Person, id: string, version: unknown): ClaimRow {
    const c = this.claimOr404(id);
    if (u.role === 'AUDITOR') no('Auditors read everything and change nothing.');
    if (!WHOLE(version)) rule('Say which version of the claim you want to undo.');
    if (version !== c.version) { const since = this.all('SELECT DISTINCT user_id FROM history WHERE claim_id = ? AND version > ?', id, version); if (since.length === 1 && since[0].user_id === u.id) throw new Refusal(409, 'You have changed this claim since, so that can no longer be undone.', { claim: this.api(c, u), changes: [] }); this.stale(u, c, version); }
    const rows = this.all('SELECT * FROM history WHERE claim_id = ? AND version = ? ORDER BY n DESC', id, c.version);
    const COLS: Record<string, string> = { status: 'status', adjusterId: 'adjuster_id', reserveCents: 'reserve_cents', estimateCents: 'estimate_cents', lossDate: 'loss_date', loss: 'loss', place: 'place', what: 'what', otherName: 'other_name', otherPhone: 'other_phone', followUp: 'follow_up', followUpWhy: 'follow_up_why' };
    if (!rows.length || rows.some((r) => r.user_id !== u.id || r.detail === 'Undone' || (r.from_json === 'null' && r.field === 'status')) || rows.some((r) => r.field !== 'covered' && !COLS[r.field])) rule('That can no longer be undone.');
    const set = new Map<string, any>(); const said: string[] = [];
    for (const r of rows) {
      if (r.field === 'covered') continue;
      const was = JSON.parse(r.from_json); set.set(COLS[r.field], was); said.push(NAME[r.field] ?? r.field);
      if (r.field === 'status') set.set('closed', was === 'closed' ? r.detail?.match(/\d{4}-\d\d-\d\d/)?.[0] ?? this.clock.today() : null);
      if (r.field === 'adjusterId') { const h = this.one(`SELECT at, user_id FROM history WHERE claim_id = ? AND field = 'adjusterId' AND to_json = ? AND n < ? ORDER BY n DESC LIMIT 1`, id, r.from_json, r.n); set.set('assigned_on', h?.at.slice(0, 10) ?? null); set.set('assigned_by', h?.user_id ?? null); }
    }
    const v = c.version + 1;
    this.tx(() => {
      this.run(`UPDATE claims SET ${[...set.keys()].map((k) => `${k} = ?`).join(', ')}, version = ? WHERE id = ?`, ...set.values(), v, id);
      for (const r of [...rows].reverse()) this.write(u.id, id, null, r.field, JSON.parse(r.to_json), JSON.parse(r.from_json), 'Undone', v);
      for (const n of this.all('SELECT id, text FROM notes WHERE claim_id = ? AND version = ?', id, c.version)) { this.run('INSERT INTO notes_back VALUES (?)', n.id); this.write(u.id, id, null, 'note', n.text, null, 'Undone', null); }
      if (c.status === 'closed' && (set.get('reserve_cents') ?? 0) > 0) this.run(`UPDATE findings SET settled_by = NULL, settled_at = NULL, settled_text = NULL WHERE kind = 'leftover' AND claim_id = ? AND settled_text = 'Released'`, id);
    });
    this.refresh(id, u.id, `took back the change to the ${[...new Set(said)].join(' and the ')}`);
    return this.claims.get(id)!;
  }
  patch(u: Person, id: string, body: Rec): ClaimRow {
    const c = this.claimOr404(id);
    const want = new Set(Object.keys(body).filter((k) => k !== 'version' && body[k] !== undefined));
    if (u.role === 'AUDITOR') no('Auditors read everything and change nothing.');
    if (u.role === 'INTAKE') {
      // Intake corrects what it took down and hands the claim on, until somebody has started on it.
      for (const k of want) if (!['adjusterId', 'lossDate', 'loss', 'place', 'what', 'otherName', 'otherPhone'].includes(k)) no(`Intake can't change the ${NAME[k] ?? k}.`);
      if (c.status !== 'new') no(`${c.adjusterId ? this.people.get(c.adjusterId)!.name : 'The office'} has started on ${c.id}. Intake can't change it any more.`);
    } else this.mustWork(u, c, 'change a claim');
    if (want.has('adjusterId') && u.role === 'ADJUSTER' && body.adjusterId !== c.adjusterId) no('Only a supervisor moves a claim to somebody else.');

    const KNOWN = ['reserveCents', 'adjusterId', 'status', 'estimateCents', 'lossDate', 'loss', 'place', 'what', 'otherName', 'otherPhone', 'followUp', 'followUpWhy', 'note'];
    for (const k of want) if (!KNOWN.includes(k)) rule(`A claim has no “${k}” that can be changed.`);
    if (!WHOLE(body.version)) rule('Say which version of the claim you were looking at.');
    if (body.version !== c.version) this.stale(u, c, body.version);

    // Work out the whole change first, then write it in one go.
    const set: { field: string; col: string; from: any; to: any; detail?: string }[] = [];
    const put = (field: string, col: string, from: any, to: any, detail?: string) => { if (from !== to) set.push({ field, col, from, to, detail }); };

    if (want.has('adjusterId')) {
      const a = body.adjusterId;
      if (a === null) { if (c.status !== 'new') rule('A claim that has been started has to belong to somebody.'); }
      else {
        const p = typeof a === 'string' ? this.people.get(a) : undefined;
        if (!p) return rule(words(a) ? `Nobody here is called “${words(a)}”.` : 'Say who it goes to.');
        if (a !== c.adjusterId) {
          if (p.role !== 'ADJUSTER') rule(`${p.name} isn't an adjuster.`);
          if (p.left) rule(`${p.name} left on ${day(p.left)}.`);
          if (p.team !== c.office) rule(`${p.name} works for ${p.team}. This claim belongs to ${c.office}.`);
        }
      }
      put('adjusterId', 'adjuster_id', c.adjusterId, a);
      if (a !== c.adjusterId) set.push({ field: '', col: 'assigned_on', from: null, to: a ? this.clock.today() : null }, { field: '', col: 'assigned_by', from: null, to: a ? u.id : null });
    }
    for (const [k, col] of [['reserveCents', 'reserve_cents'], ['estimateCents', 'estimate_cents']] as const) if (want.has(k)) {
      const v = body[k];
      if (k === 'estimateCents' && v === null) { put(k, col, c[k], null); continue; }
      if (!WHOLE(v) || v < 0 || v > MAX_CENTS) rule(`The ${NAME[k]} has to be an amount of money, zero or more.`);
      put(k, col, c[k], v);
    }
    const today = this.clock.today();
    let lossDate = c.lossDate; let loss = c.loss;
    if (want.has('lossDate')) {
      if (!isDay(body.lossDate)) rule('That is not a date.');
      if (body.lossDate > today) rule("The loss can't be in the future.");
      if (body.lossDate > c.reported) rule(`The claim was reported on ${day(c.reported)}. The loss can't be later than that.`);
      lossDate = body.lossDate; put('lossDate', 'loss_date', c.lossDate, lossDate);
    }
    if (want.has('loss')) { if (typeof body.loss !== 'string' || !Object.hasOwn(this.codes.losses, body.loss)) rule('That is not a kind of loss we know.'); loss = body.loss; put('loss', 'loss', c.loss, loss); }
    for (const k of ['place', 'what'] as const) if (want.has(k)) {
      const v = typeof body[k] === 'string' ? body[k].trim() : ''; if (!v || v.length > 2000) rule(`Write down ${k === 'what' ? 'what happened' : 'where it happened'}.`);
      put(k, k, c[k], v);
    }
    for (const [k, col] of [['otherName', 'other_name'], ['otherPhone', 'other_phone']] as const) if (want.has(k)) put(k, col, c[k], words(body[k]).slice(0, 120) || null);
    if (want.has('followUp')) {
      const v = body.followUp; if (v !== null && !isDay(v)) rule('That is not a date.');
      if (v !== null && v < today) rule("The diary can't be in the past.");
      put('followUp', 'follow_up', c.followUp, v);
    }
    if (want.has('followUp') || want.has('followUpWhy')) {
      const on = want.has('followUp') ? body.followUp : c.followUp; const why = on === null ? null : want.has('followUpWhy') || on !== c.followUp ? words(body.followUpWhy).slice(0, 200) || null : c.followUpWhy;
      put('followUpWhy', 'follow_up_why', c.followUpWhy, why);
      // What was read out of an old note is gone for good now, also where it was hidden already.
      if (why === c.followUpWhy) set.push({ field: '', col: 'follow_up_why', from: null, to: why }); if (on === c.followUp) set.push({ field: '', col: 'follow_up', from: null, to: on }); set.push({ field: '', col: 'follow_up_read', from: null, to: 0 });
    }
    let reserve = want.has('reserveCents') ? body.reserveCents : c.reserveCents;
    let status = c.status;
    if (want.has('status')) {
      if (!STATUSES.includes(body.status)) rule(`A claim is ${STATUSES.join(', ')}, ${words(body.status) ? `not “${words(body.status)}”` : 'nothing else'}.`);
      status = body.status;
      if (status === 'new' && c.status !== 'new') rule("A claim that has been started can't be new again.");
      if (status !== c.status) {
        if (status === 'closed') {
          if (c.waitingCents! > 0) rule(`${c.id} can't close: ${usd(c.waitingCents)} is still waiting for a second signature.`);
          if (!c.adjusterId) rule('Hand the claim to somebody before it is closed.');
        }
        put('status', 'status', c.status, status, c.status === 'closed' ? `It had been closed on ${c.closed}` : undefined);
        if (c.status === 'closed' && !want.has('reserveCents') && c.reserveCents === 0) {
          // What was released when it closed is needed again now that it is open.
          const h = this.one(`SELECT from_json FROM history WHERE claim_id = ? AND field = 'reserveCents' AND detail = ? AND version = (SELECT max(version) FROM history WHERE claim_id = ? AND field = 'status' AND to_json = '"closed"')`, id, RELEASED, id); const back = h ? Number(JSON.parse(h.from_json)) : 0;
          if (back > 0) { reserve = back; put('reserveCents', 'reserve_cents', 0, back, 'Set aside again when the claim was opened'); }
        }
        set.push({ field: '', col: 'closed', from: null, to: status === 'closed' ? today : null });
        if (status === 'closed') for (const [f, col] of [['followUp', 'follow_up'], ['followUpWhy', 'follow_up_why']] as const) { let i; while ((i = set.findIndex((s) => s.col === col)) >= 0) set.splice(i, 1); if (c[f] === null) set.push({ field: '', col, from: null, to: null }); put(f, col, c[f], null); }
      }
    }
    if (status === 'closed') {
      if (want.has('reserveCents') && reserve > 0) rule('A closed claim has nothing left to set money aside for. Open it again first.');
      if (c.status !== 'closed' && c.reserveCents > 0 && !want.has('reserveCents')) { reserve = 0; put('reserveCents', 'reserve_cents', c.reserveCents, 0, RELEASED); }
      if (c.status === 'closed' && (want.has('estimateCents') || want.has('lossDate') || want.has('loss') || want.has('adjusterId'))) {
        if (set.some((s) => ['estimateCents', 'lossDate', 'loss', 'adjusterId'].includes(s.field))) rule(`${c.id} is closed. Open it again to change it.`);
      }
    }
    if (c.status === 'new' && status === 'new' && u.role !== 'INTAKE' && set.some((s) => s.field === 'estimateCents')) put('status', 'status', 'new', 'open', 'Started with the estimate');

    const real = set.filter((s) => s.field);
    if (!real.length) { if (words(body.note)) this.note(u, id, { text: words(body.note) }); return this.claims.get(id)!; } // nothing to change, but what was written still counts
    const pol = this.policies.get(c.policyId)!;
    const before = c.covered; const after = coverage(lossDate, loss, pol).covered;
    const v = c.version + 1;
    this.tx(() => {
      this.run(`UPDATE claims SET ${set.map((s) => `${s.col} = ?`).join(', ')}, version = ? WHERE id = ?`, ...set.map((s) => s.to), v, id);
      for (const s of real) this.write(u.id, id, null, s.field, s.from, s.to, s.detail ?? null, v);
      const said = words(body.note).slice(0, 5000);
      if (said) { this.run('INSERT INTO notes (claim_id, at, by, text, version) VALUES (?, ?, ?, ?, ?)', id, this.clock.now(), u.id, said, v); this.write(u.id, id, null, 'note', null, said, null, null); }
      if (before !== after) this.write(u.id, id, null, 'covered', before, after, coverText(coverage(lossDate, loss, pol).why, pol, lossDate, this.codes.losses[loss]), v);
      if (want.has('reserveCents') && reserve === 0) this.settleLeftover(u, id);
    });
    this.refresh(id, u.id, real.map((s) => this.say(s.field, s.from, s.to)).join(', '));
    return this.claims.get(id)!;
  }
  private settleLeftover(u: Person, claimId: string) {
    this.run(`UPDATE findings SET settled_by = ?, settled_at = ?, settled_text = 'Released' WHERE kind = 'leftover' AND claim_id = ? AND settled_by IS NULL`, u.id, this.clock.now(), claimId);
  }
  say(field: string, from: any, to: any): string {
    const money = field.endsWith('Cents');
    const show = (v: any) => v === null ? 'nothing' : money ? usd(v, true) : field === 'adjusterId' ? this.people.get(v)?.name ?? v : field === 'status' ? STATUS_NAME[v as Status].toLowerCase() : field === 'loss' ? this.codes.losses[v] : isDay(v) ? day(v, this.clock.today()) : `“${v}”`;
    if (field === 'place' || field === 'what') return `rewrote ${field === 'what' ? 'what happened' : 'the place'}`;
    if (field === 'adjusterId') return to ? `gave it to ${show(to)}` : 'put it back in the tray';
    return `changed the ${NAME[field] ?? field} ${show(from)} → ${show(to)}`;
  }

  // ---- money
  private capacity(c: ClaimRow, amount: number, countWaiting: boolean) {
    const room = c.limitCents - c.paidCents! - (countWaiting ? c.waitingCents! : 0);
    if (amount > room) {
      const parts = [`${usd(c.paidCents)} has been paid`]; if (countWaiting && c.waitingCents! > 0) parts.push(`${usd(c.waitingCents)} is waiting for a signature`);
      rule(`That would pass the policy's limit of ${usd(c.limitCents, true)}. ${parts.join(' and ')}, so ${room > 0 ? usd(room) + ' is the most that can still go out' : 'nothing more can go out'}.`);
    }
  }
  pay(u: Person, id: string, body: Rec): { id: string; status: string; repeated: boolean } {
    const c = this.claimOr404(id);
    this.mustWork(u, c, 'pay');
    const key = words(body.key);
    if (!key || key.length > 200) rule('A payment needs a key, so that sending it twice pays it once.');
    const twin = this.one('SELECT id, status, claim_ref, amount_cents FROM payments WHERE key = ?', key);
    if (twin && twin.claim_ref === id && twin.amount_cents > 0) return { id: twin.id, status: twin.status, repeated: true };
    if (twin) rule(`That key already belongs to ${twin.id} on claim ${twin.claim_ref}. A new payment needs a new key.`);
    this.upToDate(u, c, body.version); if (body.careful !== undefined && typeof body.careful !== 'boolean') rule('“careful” is true or false.');
    const amount = body.amountCents;
    if (!WHOLE(amount)) return rule('The amount has to be in whole cents.');
    if (amount <= 0) rule(amount === 0 ? "A payment can't be nothing." : "A payment can't be less than nothing. Money that came back is written down as a recovery.");
    const payee = typeof body.payee === 'string' ? visible(body.payee) : '';
    if (!payee || payee.length > 120) rule('Say who the money goes to.');
    if (isNamed(payee, u.name)) rule('That is you. Somebody else has to enter a payment to you.');
    if (c.status === 'closed') rule(`${id} is closed. Open it again before anything is paid.`);
    if (!c.covered) rule(`${id} isn't covered, so nothing can be paid. ${coverText(c.coverWhy, { start: c.policyStart, end: c.policyEnd }, c.lossDate, this.codes.losses[c.loss])}`);
    this.capacity(c, amount, true);
    const limit = u.limitCents ?? 0; const memo = words(body.memo).slice(0, 300);
    // The agreed rule is the person's own limit. The pages ask to be careful on top: what is more than we owe, split to stay
    // under a limit, or meant for somebody who works here waits for a second person too, and the reason is written down.
    const doubts = body.careful === true ? payWarnings({ amountCents: amount, payee, loss: c.loss, customer: c.customer, estimateCents: c.estimateCents, deductibleCents: c.deductibleCents, limitCents: c.limitCents, paidCents: c.paidCents!, waitingCents: c.waitingCents!, ownLimitCents: limit, known: this.knownPayee(payee, c), others: [...this.payments.values()].filter((p) => p.claimId === id && p.amountCents > 0), staff: [...this.people.values()].map((p) => p.name), nameOf: (x) => this.people.get(x)?.name ?? x, today: this.clock.today() }) : [];
    if (doubts.length && !memo) rule(`Say why it is right all the same. ${doubts.map((d) => d.text).join(' ')}`);
    const over = amount > limit || doubts.some((d) => d.sign);
    if (over && !this.signersFor(amount, u.id, c.office).length) rule(`Nobody here may sign for ${usd(amount)}. The most one person can sign for is ${usd(Math.max(...[...this.people.values()].filter((p) => p.role === 'SUPERVISOR' && !p.left && p.id !== u.id).map((p) => p.limitCents ?? 0)), true)}.`);
    const draws = body.drawReserve === true ? 1 : 0;
    const pid = 'P' + (Number(this.one(`SELECT max(CAST(substr(id, 2) AS INTEGER)) m FROM payments`)!.m) + 1);
    const status = over ? 'waiting' : 'paid'; const v = c.version + 1;
    this.tx(() => {
      this.run('INSERT INTO payments (id, claim_id, claim_ref, date, payee, amount_cents, status, entered_by, key, memo, draws) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', pid, id, id, this.clock.today(), payee, amount, status, u.id, key, memo, draws);
      this.write(u.id, id, pid, 'payment', null, status, `${usd(amount)} to ${payee}${memo ? `. ${memo}` : ''}`, v);
      this.run('UPDATE claims SET version = ? WHERE id = ?', v, id);
      if (c.status === 'new') { this.run(`UPDATE claims SET status = 'open' WHERE id = ?`, id); this.write(u.id, id, null, 'status', 'new', 'open', 'Started with a payment', v); }
      if (status === 'paid' && draws) this.draw(u.id, c, amount, pid, v);
    });
    this.refresh(id, u.id, over ? `${usd(amount)} to ${payee} needs a second signature` : `paid ${usd(amount)} to ${payee}`);
    return { id: pid, status, repeated: false };
  }
  private knownPayee(payee: string, c: ClaimRow): boolean {
    const same = (x: string | null) => !!x && x.trim().toLowerCase() === payee.toLowerCase();
    if (same(c.customer) || same(c.otherName)) return true;
    for (const p of this.payments.values()) if (p.status === 'paid' && p.amountCents > 0 && same(p.payee)) return true; return false;
  }
  private draw(userId: string, c: ClaimRow, amount: number, pid: string, v: number) {
    const to = Math.max(0, c.reserveCents - amount);
    if (to === c.reserveCents) return;
    this.run('UPDATE claims SET reserve_cents = ? WHERE id = ?', to, c.id);
    this.write(userId, c.id, pid, 'reserveCents', c.reserveCents, to, `Payment ${pid} came out of it`, v);
  }
  /** Who can put the second signature: the office's supervisor, or another one when the sum or the person calls for it. */
  signersFor(amount: number, enteredBy: string, office: string): Person[] {
    const sup = [...this.people.values()].filter((p) => p.role === 'SUPERVISOR' && !p.left && p.id !== enteredBy && (p.limitCents ?? 0) >= amount);
    const home = sup.filter((p) => p.team === office);
    return home.length ? home : sup;
  }
  approve(u: Person, pid: string, body: Rec): { id: string; status: string } {
    const p = this.one('SELECT * FROM payments WHERE id = ?', pid);
    if (u.role !== 'SUPERVISOR') no(u.role === 'AUDITOR' ? 'Auditors read everything and change nothing.' : 'Only a supervisor gives the second signature.');
    if (!p) throw new Refusal(404, `There is no payment ${pid}.`);
    if (p.status === 'paid' && p.signed_by === u.id) return { id: pid, status: 'paid' };
    if (isNamed(p.payee, u.name)) rule('This money goes to you, so somebody else has to sign for it.');
    if (p.entered_by === u.id) rule("You entered this payment, so somebody else has to sign for it.");
    const c = p.claim_id ? this.claims.get(p.claim_id)! : null;
    const office = c?.office ?? null;
    if (office !== u.team && !(p.status === 'waiting' && c && this.signersFor(p.amount_cents, p.entered_by, c.office).some((s) => s.id === u.id)))
      no(`${pid} belongs to ${office ?? 'no office'}. ${this.people.get([...this.people.values()].find((x) => x.role === 'SUPERVISOR' && x.team === office)?.id ?? '')?.name ?? 'Its supervisor'} signs for it.`);
    if (p.status === 'paid') { rule(p.signed_by ? `${this.people.get(p.signed_by)!.name} has already signed for ${pid}.` : `${pid} has gone out. It didn't need a second signature.`); }
    if (p.status === 'void') rule(`${pid} was stopped. It can't be signed for any more.`);
    if (p.amount_cents > (u.limitCents ?? 0)) {
      const who = this.signersFor(p.amount_cents, p.entered_by, c!.office).map((s) => s.name);
      rule(`${usd(p.amount_cents)} is over your limit of ${usd(u.limitCents, true)} too.${who.length ? ` ${who.join(' or ')} can sign for it.` : ''}`);
    }
    if (c!.status === 'closed') rule(`${c!.id} is closed.`);
    if (!c!.covered) rule(`${c!.id} isn't covered, so ${pid} can't go out. ${coverText(c!.coverWhy, { start: c!.policyStart, end: c!.policyEnd }, c!.lossDate, this.codes.losses[c!.loss])}`);
    this.capacity(c!, p.amount_cents, false);
    const v = c!.version + 1;
    this.tx(() => {
      const r = this.run(`UPDATE payments SET status = 'paid', signed_by = ? WHERE id = ? AND status = 'waiting'`, u.id, pid);
      if (r.changes !== 1) rule(`${pid} isn't waiting any more.`);
      this.write(u.id, c!.id, pid, 'payment', 'waiting', 'paid', `Signed for ${usd(p.amount_cents)} to ${p.payee}`, v);
      this.run('UPDATE claims SET version = ? WHERE id = ?', v, c!.id);
      if (p.draws || body.drawReserve === true) this.draw(u.id, c!, p.amount_cents, pid, v);
    });
    this.refresh(c!.id, u.id, `signed for ${usd(p.amount_cents)} to ${p.payee}`);
    return { id: pid, status: 'paid' };
  }
  stop(u: Person, pid: string, body: Rec): { id: string; status: string } {
    if (u.role === 'INTAKE') no("Intake doesn't see payments."); if (u.role === 'AUDITOR') no('Auditors read everything and change nothing.');
    const p = this.one('SELECT * FROM payments WHERE id = ?', pid);
    if (!p || !p.claim_id) throw new Refusal(404, `There is no payment ${pid}.`);
    const c = this.claims.get(p.claim_id)!;
    const mine = p.entered_by === u.id && this.mayWork(u, c);
    if (!mine && !(u.role === 'SUPERVISOR' && (u.team === c.office || this.signersFor(p.amount_cents, p.entered_by, c.office).some((s) => s.id === u.id)))) no('Only the person who entered it or the supervisor can stop a payment.');
    if (p.status !== 'waiting') rule(p.status === 'void' ? `${pid} was already stopped.` : `${pid} has gone out. If the money comes back, write it down as a recovery.`);
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';
    if (!reason) rule('Say why it is being sent back.');
    const v = c.version + 1;
    this.tx(() => {
      this.run(`UPDATE payments SET status = 'void', stopped_by = ?, stopped_on = ?, stopped_why = ? WHERE id = ?`, u.id, this.clock.today(), reason, pid);
      this.write(u.id, c.id, pid, 'payment', 'waiting', 'void', `${usd(p.amount_cents)} to ${p.payee}. ${reason}`, v);
      this.run('UPDATE claims SET version = ? WHERE id = ?', v, c.id);
    });
    this.refresh(c.id, u.id, `stopped ${usd(p.amount_cents)} to ${p.payee}: ${reason}`);
    return { id: pid, status: 'void' };
  }
  recover(u: Person, id: string, body: Rec): { id: string; status: string } {
    const c = this.claimOr404(id);
    this.mustWork(u, c, 'write down money');
    const key = words(body.key); if (!key) rule('A recovery needs a key, so that sending it twice counts it once.');
    const twin = this.one('SELECT id, status, claim_ref, amount_cents FROM payments WHERE key = ?', key);
    if (twin && twin.claim_ref === id && twin.amount_cents < 0) return { id: twin.id, status: twin.status };
    if (twin) rule(`That key already belongs to ${twin.id} on claim ${twin.claim_ref}. A new recovery needs a new key.`);
    this.upToDate(u, c, body.version);
    if (!WHOLE(body.amountCents) || body.amountCents <= 0) rule('The amount has to be more than nothing.');
    const from = typeof body.from === 'string' ? body.from.trim() : ''; if (!from) rule('Say who the money came from.');
    if (body.amountCents > c.paidCents!) rule(`Only ${usd(c.paidCents)} has gone out on ${id}, so no more than that can come back.`);
    const pid = 'P' + (Number(this.one(`SELECT max(CAST(substr(id, 2) AS INTEGER)) m FROM payments`)!.m) + 1); const v = c.version + 1;
    this.tx(() => {
      this.run(`INSERT INTO payments (id, claim_id, claim_ref, date, payee, amount_cents, status, entered_by, key) VALUES (?, ?, ?, ?, ?, ?, 'paid', ?, ?)`, pid, id, id, this.clock.today(), from, -body.amountCents, u.id, key);
      this.write(u.id, id, pid, 'payment', null, 'recovered', `${usd(body.amountCents)} back from ${from}`, v);
      this.run('UPDATE claims SET version = ? WHERE id = ?', v, id);
    });
    this.refresh(id, u.id, `${usd(body.amountCents)} back from ${from}`);
    return { id: pid, status: 'paid' };
  }

  // ---- photos and papers
  private filesOf(id: string, u: Person) { return this.all('SELECT id, name, type, size, by, at FROM files WHERE claim_id = ? AND removed_by IS NULL ORDER BY id', id).filter((f) => this.mayRead(u, f.by)) as any[]; }
  addFile(u: Person, id: string, name: string, data: Buffer) {
    this.claimOr404(id); if (u.role === 'AUDITOR') no('Auditors read everything and change nothing.');
    const label = visible(name).replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 160); if (!label) rule('The file needs a name.'); if (!data.length) rule(`${label} is empty.`);
    if (/\.(exe|com|scr|bat|cmd|msi|ps1|vbs|js|jse|wsf|hta|lnk|jar|reg|dll|apk|app|dmg|sh)$/i.test(label) || data.subarray(0, 2).toString('latin1') === 'MZ') rule(`${label} is a program, not a photo or a paper.`);
    const head = data.subarray(0, 12); const is = (hex: string, at = 0) => head.subarray(at, at + hex.length / 2).toString('hex') === hex;
    const type = is('ffd8ff') ? 'image/jpeg' : is('89504e47') ? 'image/png' : is('47494638') ? 'image/gif' : is('52494646') && is('57454250', 8) ? 'image/webp' : is('25504446') ? 'application/pdf' : 'application/octet-stream';
    const sha = createHash('sha256').update(data).digest('hex');
    if (this.all('SELECT by FROM files WHERE claim_id = ? AND sha256 = ? AND removed_by IS NULL', id, sha).some((f) => this.mayRead(u, f.by))) rule(`${label} is already on this claim.`);
    this.tx(() => { this.run('INSERT INTO files (claim_id, name, type, size, sha256, by, at, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, label, type, data.length, sha, u.id, this.clock.now(), data); this.write(u.id, id, sha.slice(0, 16), 'file', null, label, null, null); });
    this.refresh(id, u.id, `added ${label}`);
    return { files: this.filesOf(id, u) };
  }
  getFile(u: Person, fid: number): { name: string; type: string; data: Uint8Array } {
    const f = this.one('SELECT name, type, by, claim_id, data FROM files WHERE id = ? AND removed_by IS NULL', fid); if (!f || !this.mayRead(u, f.by)) throw new Refusal(404, 'There is no such file.');
    // The history holds a fingerprint of every file. One that was swapped behind the portal's back is not handed out.
    const print = createHash('sha256').update(f.data).digest('hex').slice(0, 16);
    if (!this.one(`SELECT n FROM history WHERE claim_id = ? AND field = 'file' AND about = ?`, f.claim_id, print)) rule(`${f.name} is not the file that was added. Tell the auditors.`);
    return { name: f.name, type: f.type, data: f.data };
  }
  /** A wrong photo must be possible to take out. Its name, who added it and who took it out stay in the history. */
  dropFile(u: Person, fid: number) {
    const f = this.one('SELECT id, claim_id, name, by FROM files WHERE id = ? AND removed_by IS NULL', fid); if (!f || !this.mayRead(u, f.by)) throw new Refusal(404, 'There is no such file.');
    const c = this.claims.get(f.claim_id)!; if (f.by !== u.id && !(u.role === 'SUPERVISOR' && u.team === c.office)) no('Only whoever added it or the supervisor can take it out.');
    this.tx(() => { this.run('UPDATE files SET removed_by = ?, removed_at = ?, data = NULL WHERE id = ?', u.id, this.clock.now(), fid); this.write(u.id, c.id, null, 'file', f.name, null, null, null); });
    this.refresh(c.id, u.id, `took out ${f.name}`);
    return { files: this.filesOf(c.id, u) };
  }

  // ---- words
  note(u: Person, id: string, body: Rec, many = false): NoteRow {
    const c = this.claimOr404(id);
    if (u.role === 'AUDITOR') no('Auditors read everything and change nothing.');
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) rule('The note is empty.'); if (text.length > 5000) rule('That note is too long.');
    const key = words(body.key) || null;
    const twin = key && this.one('SELECT * FROM notes WHERE claim_id = ? AND key = ?', id, key);
    if (twin) return { id: twin.id, at: twin.at, by: twin.by, text: twin.text, old: false, call: twin.call, back: false };
    const at = this.clock.now();
    const call = body.call === 'reached' || body.call === 'tried' ? body.call : null; let nid = 0;
    this.tx(() => {
      nid = Number(this.run('INSERT INTO notes (claim_id, at, by, text, key, call, many) VALUES (?, ?, ?, ?, ?, ?, ?)', id, at, u.id, text, key, call, many ? 1 : 0).lastInsertRowid);
      this.write(u.id, id, null, 'note', null, text, call === 'reached' ? 'Reached the customer' : call === 'tried' ? 'Called, not reached' : null, null);
    });
    this.refresh(id, u.id, 'left a note');
    return { id: nid, at, by: u.id, text, old: false, call, back: false };
  }

  open(u: Person, body: Rec): ClaimRow {
    if (u.role !== 'INTAKE' && u.role !== 'SUPERVISOR') no(u.role === 'AUDITOR' ? 'Auditors read everything and change nothing.' : 'Intake opens claims. Send them the call.');
    const key = words(body.key); if (!key) rule('A new claim needs a key, so that sending it twice opens it once.');
    const twin = this.one('SELECT id FROM claims WHERE opened_key = ?', key); if (twin) return this.claims.get(twin.id)!;
    const pol = this.policies.get(words(body.policyId)); if (!pol) return rule('Choose the policy first.');
    if (u.role === 'SUPERVISOR' && pol.office !== u.team) no(`That policy belongs to ${pol.office}. You look after ${u.team}.`);
    if (typeof body.loss !== 'string' || !Object.hasOwn(this.codes.losses, body.loss)) rule('Choose what kind of loss it was.');
    const today = this.clock.today();
    if (!isDay(body.lossDate)) rule('Say which day it happened.'); if (body.lossDate > today) rule("The loss can't be in the future.");
    const what = words(body.what); if (!what) rule('Write down what happened.');
    const place = words(body.place) || this.customers.get(pol.customerId)!.town;
    let adj: string | null = null;
    if (body.adjusterId) {
      const p = this.people.get(words(body.adjusterId)); if (!p || p.role !== 'ADJUSTER' || p.left) return rule('That adjuster is not here.');
      if (p.team !== pol.office) rule(`${p.name} works for ${p.team}. This policy belongs to ${pol.office}.`);
      adj = p.id;
    }
    const yy = today.slice(2, 4);
    const top = Number(this.one(`SELECT max(CAST(substr(id, 4) AS INTEGER)) m FROM claims WHERE id LIKE ?`, yy + '-%')!.m ?? 0);
    const id = `${yy}-${String(top + 1).padStart(4, '0')}`;
    this.tx(() => {
      this.run(`INSERT INTO claims (id, policy_id, office, status, adjuster_id, loss, loss_date, reported, place, what, reserve_cents, opened_key, other_name, other_phone, assigned_on, assigned_by) VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`, id, pol.id, pol.office, adj, body.loss, body.lossDate, today, place, what, key, words(body.otherName).slice(0, 120) || null, words(body.otherPhone).slice(0, 40) || null, adj ? today : null, adj ? u.id : null);
      this.write(u.id, id, null, 'status', null, 'new', 'Opened', 1);
      if (adj) this.write(u.id, id, null, 'adjusterId', null, adj, null, 1);
      const note = words(body.note);
      if (note) { this.run('INSERT INTO notes (claim_id, at, by, text) VALUES (?, ?, ?, ?)', id, this.clock.now(), u.id, note); this.write(u.id, id, null, 'note', null, note, null, null); }
    });
    this.claimsOfPolicy.get(pol.id)!.add(id);
    this.refresh(id, u.id, 'opened it');
    return this.claims.get(id)!;
  }

  /** The same thing done to many rows. Each row stands or falls on its own, and the answer says which. */
  bulk(u: Person, body: Rec) {
    const items: Rec[] = Array.isArray(body.items) ? body.items : []; if (!items.length) rule('Nothing was chosen.'); if (items.length > 2000) rule('That is more than 2,000 rows at once.');
    if (items.some((it) => typeof it !== 'object' || it === null || typeof it.id !== 'string')) rule('Every row needs its id.');
    if (!['assign', 'status', 'release', 'followUp', 'note', 'approve', 'undo'].includes(body.action)) rule('That cannot be done to many rows.');
    const results = items.map((it) => {
      try {
        switch (body.action) {
          case 'assign': this.patch(u, it.id, { version: it.version, adjusterId: body.adjusterId }); break;
          case 'status': this.patch(u, it.id, { version: it.version, status: body.status, note: body.text }); break;
          case 'release': this.patch(u, it.id, { version: it.version, reserveCents: 0 }); break;
          case 'followUp': this.patch(u, it.id, { version: it.version, followUp: body.followUp, followUpWhy: body.followUpWhy }); break;
          case 'note': this.note(u, it.id, { text: body.text, key: body.key }, items.filter((x) => this.claims.has(x.id)).length > 1); break;
          case 'undo': this.undo(u, it.id, it.version); break;
          case 'approve': this.approve(u, it.id, { drawReserve: true }); break;
        }
        return { id: it.id, ok: true, version: this.claims.get(it.id)?.version };
      } catch (e) { if (!(e instanceof Refusal)) console.error('bulk', body.action, it.id, e); return { id: it.id, ok: false, error: e instanceof Refusal ? e.message : 'Something broke on our side. This row was not changed.' }; }
    });
    return { done: results.filter((r) => r.ok).length, refused: results.filter((r) => !r.ok), results };
  }

  settle(u: Person, fid: number, body: Rec) {
    const f = this.one('SELECT * FROM findings WHERE id = ?', fid); if (!f) throw new Refusal(404, 'There is no such line.');
    if (u.role !== 'SUPERVISOR') no(u.role === 'AUDITOR' ? 'Auditors read everything and change nothing.' : 'A supervisor settles these.');
    if (f.office !== u.team) no(`That one belongs to ${f.office}.`);
    if (f.settled_by) rule(`${this.people.get(f.settled_by)!.name} has already settled that.`);
    const text = words(body.text); if (!text) rule('Say what you found, in a few words.'); let apartNow = false;
    this.tx(() => {
      this.run('UPDATE findings SET settled_by = ?, settled_at = ?, settled_text = ? WHERE id = ?', u.id, this.clock.now(), text, fid);
      const apart = f.kind === 'customer' && body.separate === true;
      this.write(u.id, f.claim_id, f.payment_id ?? f.customer_id ?? null, 'question', 'open', apart ? 'separated' : 'settled', text, null);
      if (f.kind === 'customer' && body.separate === true) {
        this.run('UPDATE customers SET same_as = NULL WHERE same_as = ?', f.customer_id);
        const a = this.customers.get(f.customer_id)!; if (a.alsoId) { const b = this.customers.get(a.alsoId)!; b.alsoId = b.alsoName = null; } a.alsoId = a.alsoName = null; apartNow = true;
      }
    });
    if (apartNow) { this.load(); this.index = new SearchIndex(this); this.emit({ type: 'customer', id: f.customer_id, by: u.id }); }
    this.emit({ type: 'findings' });
    if (f.claim_id) this.refresh(f.claim_id, u.id, `settled: ${text}`);
    return { ok: true };
  }

  // ---- filters people keep
  views(u: Person) { return this.all('SELECT id, list, name, query FROM views WHERE user_id = ? ORDER BY id', u.id); }
  keepView(u: Person, b: Rec) {
    const name = words(b.name).slice(0, 60); const query = words(b.query).slice(0, 2000); if (!name) rule('Give the filter a name.');
    if (!['claims', 'payments', 'customers', 'policies'].includes(b.list)) rule('There is no such list.');
    const same = this.one('SELECT id FROM views WHERE user_id = ? AND name = ? AND list = ?', u.id, name, b.list);
    if (same) this.run('UPDATE views SET query = ? WHERE id = ?', query, same.id);
    else this.run('INSERT INTO views (user_id, list, name, query) VALUES (?, ?, ?, ?)', u.id, b.list, name, query);
    return this.views(u);
  }
  dropView(u: Person, id: number) { this.run('DELETE FROM views WHERE id = ? AND user_id = ?', id, u.id); return this.views(u); }

  // ---- signing in
  signIn(userId: unknown): { token: string; person: Person } {
    const p = typeof userId === 'string' ? this.people.get(userId) : undefined;
    if (!p) throw new Refusal(404, words(userId) ? `Nobody here is called “${words(userId)}”.` : 'Say who you are.');
    if (p.left) no(`${p.name} left on ${day(p.left)} and can't sign in.`);
    const token = randomBytes(24).toString('base64url');
    this.run('INSERT INTO sessions VALUES (?, ?, ?)', token, p.id, this.clock.now());
    return { token, person: p };
  }
  session(token: string | undefined): Person | null {
    if (!token) return null;
    const s = this.one('SELECT user_id FROM sessions WHERE token = ?', token);
    const p = s && this.people.get(s.user_id);
    return p && !p.left ? p : null;
  }
  signOut(token: string | undefined) { if (token) this.run('DELETE FROM sessions WHERE token = ?', token); }
}

const NAME: Record<string, string> = {
  reserveCents: 'money set aside', estimateCents: 'estimate', adjusterId: 'adjuster', status: 'status', lossDate: 'day of the loss', loss: 'kind of loss',
  place: 'place', what: 'story', otherName: 'other party', otherPhone: 'other party’s phone', followUp: 'diary', followUpWhy: 'diary', covered: 'cover',
};
