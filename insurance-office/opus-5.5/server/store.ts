import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { seal, settledSeal } from './seal.ts';
import type { Claim, ClaimRow, Customer, FileRow, HistoryRow, Issue, Note, Party, Payment, Person, Policy } from '../shared/types.ts';
import { aboutMoney, coverage, moneyOf, nextStep, OVERDUE_DAYS, reached, type Cover, type MoneyState } from '../shared/rules.ts';
import { daysBetween } from '../shared/dates.ts';
import { usd } from '../shared/money.ts';
import { GUARDS, LATER, LATER_COLUMNS } from './schema.ts';

export class Refusal extends Error {
  status: 400 | 401 | 403 | 404 | 409 | 422;
  extra: Record<string, unknown>;
  constructor(status: Refusal['status'], message: string, extra: Record<string, unknown> = {}) { super(message); this.status = status; this.extra = extra; }
}
export const rule = (message: string): never => { throw new Refusal(422, message); };
export const forbid = (message: string): never => { throw new Refusal(403, message); };

export interface Full { claim: Claim; policy: Policy; customer: Customer; cover: Cover; money: MoneyState; payments: Payment[]; notes: Note[]; row: ClaimRow }

/**
 * One office, one file. Everything is held in memory for reading and written through to SQLite in one transaction for each change.
 * The program is single-threaded and every change runs to its end without giving way, so two requests can never interleave inside one.
 */
export class Store {
  db: DatabaseSync;
  people = new Map<string, Person>();
  customers = new Map<string, Customer>();
  policies = new Map<string, Policy>();
  claims = new Map<string, Claim>();
  payments = new Map<string, Payment>();
  paymentsBy = new Map<string, Payment[]>();
  keys = new Map<string, string>();
  notesBy = new Map<string, Note[]>();
  filesBy = new Map<string, FileRow[]>();
  partiesBy = new Map<string, Party[]>();
  issues = new Map<number, Issue>();
  rows = new Map<string, ClaimRow>();
  codes: any;
  today = '';
  /** Goes up by one with every change; the pages ask what is newer than what they have. Starts from the clock, so a number from before a restart is never mistaken for one from after it. */
  readonly firstSeq = Date.now() * 10;
  seq = this.firstSeq;
  changes: { seq: number; claim: string; by: string }[] = [];
  presence = new Map<string, Map<string, { at: number; doing: string }>>();
  private chain = '';
  private noteChain = '';
  private noteId = 0;
  private statements = new Map<string, StatementSync>();
  private startedAt = Date.now();
  private clockFrom: number | null;

  /** clockFrom: minutes after midnight at which this store's clock starts, for the film; the real time of day otherwise. */
  constructor(path: string, clockFrom: number | null = null, scratch = false) {
    this.clockFrom = clockFrom;
    this.db = new DatabaseSync(path);
    this.db.exec(scratch ? 'PRAGMA journal_mode = MEMORY; PRAGMA synchronous = OFF;' : 'PRAGMA busy_timeout = 300; PRAGMA locking_mode = EXCLUSIVE; PRAGMA journal_mode = TRUNCATE; PRAGMA synchronous = FULL; BEGIN EXCLUSIVE; COMMIT;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec(LATER);
    for (const [t, c, how] of LATER_COLUMNS) if (!this.db.prepare(`SELECT 1 FROM pragma_table_info('${t}') WHERE name = '${c}'`).get()) {
      this.db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${how}`);
      if (t === 'notes' && c === 'hash') this.sealNotes();
    }
    this.db.exec(GUARDS);
    this.load();
  }
  /** Reads everything from the file into memory. */
  private load() {
    for (const m of [this.people, this.customers, this.policies, this.claims, this.payments, this.paymentsBy, this.keys, this.notesBy, this.filesBy, this.partiesBy, this.issues, this.rows]) m.clear();
    const all = (t: string) => this.db.prepare(`SELECT * FROM ${t}`).all() as any[];
    const meta = Object.fromEntries(all('meta').map(m => [m.k, m.v]));
    this.codes = JSON.parse(meta.codes);
    this.today = meta.today;
    for (const r of all('people')) this.people.set(r.id, { ...r });
    for (const r of all('customers')) this.customers.set(r.id, { ...r });
    for (const r of all('policies')) this.policies.set(r.id, { ...r, covers: r.covers.split(' ') });
    for (const { openKey, ...r } of all('claims')) { this.claims.set(r.id, r); if (openKey) this.keys.set(`claim\n${openKey}`, r.id); }
    for (const r of all('payments')) this.keepPayment({ ...r, fromReserve: r.fromReserve === 0 ? null : r.fromReserve > 0 }, r.key);
    for (const { hash, ...r } of all('notes')) this.keepNote({ ...r, money: aboutMoney(r.text) });
    for (const r of this.db.prepare('SELECT id, claimId, at, "by", name, type, size FROM files ORDER BY id').all() as any[]) this.keepFile({ ...r });
    for (const r of all('parties')) this.keepParty({ ...r });
    for (const r of all('issues')) this.issues.set(r.id, { ...r, needs: !!r.needs });
    this.chain = (this.db.prepare('SELECT hash FROM history ORDER BY id DESC LIMIT 1').get() as any)?.hash ?? '';
    const lastNote = this.db.prepare('SELECT id, hash FROM notes ORDER BY id DESC LIMIT 1').get() as any;
    this.noteChain = lastNote?.hash ?? ''; this.noteId = lastNote?.id ?? 0;
    this.lastAt = (this.db.prepare('SELECT max(at) a FROM (SELECT max(at) at FROM history UNION ALL SELECT max(at) FROM notes)').get() as any).a ?? '';
    for (const id of this.claims.keys()) this.refresh(id);
  }
  close() { this.db.close(); }
  /** Whether nobody else has this file open. */
  static free(path: string): boolean {
    const db = new DatabaseSync(path);
    try { db.exec('PRAGMA busy_timeout = 300; BEGIN EXCLUSIVE; ROLLBACK;'); return true; } catch { return false; } finally { db.close(); }
  }
  /** For a file from before notes were sealed: seals the ones that are there, once. */
  private sealNotes() {
    this.db.exec('DROP TRIGGER IF EXISTS notes_fixed; BEGIN');
    const set = this.db.prepare('UPDATE notes SET hash = ? WHERE id = ?');
    let chain = '', n = 0;
    for (const r of this.db.prepare('SELECT id, claimId, at, "by", text FROM notes ORDER BY id').all() as any[]) { chain = seal(chain, [r.id, r.claimId, r.at, r.by, r.text]); set.run(chain, r.id); n = r.id; }
    const h = this.db.prepare('SELECT id, hash FROM history ORDER BY id DESC LIMIT 1').get() as any;
    this.db.prepare("INSERT INTO meta VALUES ('tail', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").run(JSON.stringify({ history: [h?.id ?? 0, h?.hash ?? ''], notes: [n, chain] }));
    this.db.exec('COMMIT');
  }

  run(sql: string, ...args: any[]) {
    let s = this.statements.get(sql);
    if (!s) this.statements.set(sql, (s = this.db.prepare(sql)));
    return s.run(...args);
  }
  all<T = any>(sql: string, ...args: any[]): T[] {
    let s = this.statements.get(sql);
    if (!s) this.statements.set(sql, (s = this.db.prepare(sql)));
    return s.all(...args) as T[];
  }
  /** All or nothing. Memory is only touched by `then`, after the file has it. */
  change<T>(write: () => T): T {
    const [begin, keep, undo] = this.batching ? ['SAVEPOINT one', 'RELEASE one', 'ROLLBACK TO one; RELEASE one'] : ['BEGIN IMMEDIATE', 'COMMIT', 'ROLLBACK'];
    this.db.exec(begin);
    const chain = this.chain, noteChain = this.noteChain, noteId = this.noteId;
    try {
      const out = write();
      // where the history and the notes end, so that rows cut off at the end are missed as well
      if (chain !== this.chain || noteChain !== this.noteChain) this.run("INSERT INTO meta VALUES ('tail', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v", JSON.stringify({ history: [(this.db.prepare('SELECT max(id) n FROM history').get() as any).n, this.chain], notes: [this.noteId, this.noteChain] }));
      this.db.exec(keep);
      return out;
    } catch (e) { this.db.exec(undo); this.chain = chain; this.noteChain = noteChain; this.noteId = noteId; throw e; }
  }

  private batching = false;
  /** Many changes written to the disk once. Each still goes through or is refused by itself. Should the disk refuse the lot, memory is read again from the file, so the two never differ. */
  batch<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    this.batching = true;
    try { const out = work(); this.batching = false; this.db.exec('COMMIT'); return out; }
    catch (e) { this.batching = false; try { this.db.exec('ROLLBACK'); } catch { /* it is rolled back already */ } this.load(); this.seq++; this.changes.length = 0; throw e; }
  }

  /** The portal's day with the real time of day. It never goes backwards: past midnight the day stays the portal's day, and the time waits for the clock to catch up. */
  now(): string {
    const p = (n: number, l = 2) => String(n).padStart(l, '0');
    let t: string;
    if (this.clockFrom != null) {
      const ms = this.clockFrom * 60_000 + (Date.now() - this.startedAt);
      t = `${this.today}T${p(Math.floor(ms / 3600_000) % 24)}:${p(Math.floor(ms / 60_000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
    } else {
      const d = new Date();
      t = `${this.today}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
    }
    if (t <= this.lastAt) { const next = new Date(Date.parse(this.lastAt + 'Z') + 1).toISOString().slice(0, 23); t = next.slice(0, 10) === this.lastAt.slice(0, 10) ? next : this.lastAt; }
    return (this.lastAt = t);
  }
  lastAt = '';
  /** a second portal beside a running one, on data of its own */
  second = false;

  history(entity: HistoryRow['entity'], id: string, userId: string, field: string, from: unknown, to: unknown, why = '', at = this.now()) {
    const next = (this.db.prepare('SELECT coalesce(max(id), 0) + 1 n FROM history').get() as any).n as number;
    const row = [next, at, userId, entity, id, field, JSON.stringify(from ?? null), JSON.stringify(to ?? null), why] as const;
    this.chain = seal(this.chain, row);
    this.run('INSERT INTO history (id, at, userId, entity, entityId, field, "from", "to", why, hash) VALUES (?,?,?,?,?,?,?,?,?,?)', ...row, this.chain);
  }
  historyOf(entity: HistoryRow['entity'], id: string): HistoryRow[] {
    return this.all('SELECT * FROM history WHERE entity = ? AND entityId = ? ORDER BY id', entity, id).map(readHistory);
  }
  historyAll(): HistoryRow[] { return this.all('SELECT * FROM history ORDER BY id DESC').map(readHistory); }
  writeNote(claimId: string, at: string, by: string, text: string, reached: number | null = null): number {
    const id = this.noteId + 1;
    this.noteChain = seal(this.noteChain, [id, claimId, at, by, text]);
    this.run('INSERT INTO notes (id, claimId, at, "by", text, hash, reached) VALUES (?,?,?,?,?,?,?)', id, claimId, at, by, text, this.noteChain, reached);
    return (this.noteId = id);
  }
  /** Goes through every line of history and every note and works the seals out again. */
  checkHistory(): { rows: number; notes: number; ok: boolean; brokenAt: string | null } {
    const tail = JSON.parse((this.db.prepare("SELECT v FROM meta WHERE k = 'tail'").get() as any)?.v ?? '{}');
    const walk = (rows: any[], parts: (r: any) => unknown[], end: [number, string] | undefined, what: string): string | null => {
      let chain = '', n = 0;
      for (const r of rows) { n++; chain = seal(chain, parts(r)); if (chain !== r.hash || r.id !== n) return `${what} ${r.id}`; }
      return end && (end[0] !== n || end[1] !== chain) ? `${what} ${n + 1}` : null;
    };
    const history = this.all('SELECT * FROM history ORDER BY id'), notes = this.all('SELECT * FROM notes ORDER BY id');
    const broken = walk(history, r => [r.id, r.at, r.userId, r.entity, r.entityId, r.field, r.from, r.to, r.why], tail.history, 'line') ?? walk(notes, r => [r.id, r.claimId, r.at, r.by, r.text], tail.notes, 'note') ?? this.checkPayments();
    return { rows: history.length, notes: notes.length, ok: !broken, brokenAt: broken };
  }

  /** The payments from the old program against their one seal, and each payment made here against what the history says of it. */
  private checkPayments(): string | null {
    const was = (this.db.prepare("SELECT v FROM meta WHERE k = 'settled'").get() as any)?.v;
    if (was && was !== settledSeal(this.db)) return 'a payment from the old program';
    const said = new Map<string, any[]>();
    for (const h of this.all("SELECT * FROM history WHERE field LIKE 'payment %' AND field NOT LIKE '% signature' ORDER BY id")) { const id = h.field.slice(8); said.set(id, [...(said.get(id) ?? []), h]); }
    for (const p of this.all('SELECT * FROM payments')) {
      const h = said.get(p.id);
      if (!h) continue;
      const first = h[0], last = h.at(-1), here = JSON.parse(first.from) == null, signed = JSON.parse(last.to) === 'paid' && JSON.parse(last.from) === 'waiting';
      const amount = `${usd(Math.abs(p.amountCents))} ${p.amountCents < 0 ? 'back from' : 'to'} ${p.payee}`;
      const fits = JSON.parse(last.to) === p.status && h.every(x => x.entityId === p.claimId && x.why.startsWith(amount)) && (!here || first.userId === p.enteredBy && first.at.slice(0, 10) === p.date)
        && p.signedBy === (signed ? last.userId : null) && p.paidOn === (signed ? last.at.slice(0, 10) : null);
      if (!fits) return `payment ${p.id}`;
    }
    return null;
  }

  keepPayment(p: Payment & { key?: string | null }, key?: string | null) {
    const { key: _, ...clean } = p as any;
    if (key != null) this.keys.set(`${p.claimId}\n${key}`, p.id);
    this.payments.set(p.id, clean);
    const a = this.paymentsBy.get(p.claimId);
    if (!a) this.paymentsBy.set(p.claimId, [clean]);
    else { const i = a.findIndex(x => x.id === p.id); i < 0 ? a.push(clean) : (a[i] = clean); }
  }
  keepNote(n: Note) { const a = this.notesBy.get(n.claimId); a ? a.push(n) : this.notesBy.set(n.claimId, [n]); }

  keepParty(p: Party) { const a = (this.partiesBy.get(p.claimId) ?? []).filter(x => x.id !== p.id); if (!p.gone) a.push(p); this.partiesBy.set(p.claimId, a.sort((x, y) => x.id - y.id)); }
  keepFile(f: FileRow) { const a = this.filesBy.get(f.claimId); a ? a.push(f) : this.filesBy.set(f.claimId, [f]); }
  /** C13790 and C10072 are one person: C10072. */
  person(id: string): Customer { const c = this.customers.get(id)!; return c.mergedInto ? this.customers.get(c.mergedInto)! : c; }
  alsoKnownAs(id: string): Customer[] { return [...this.customers.values()].filter(c => c.mergedInto === id); }
  supervisorOf(team: string | null): Person | undefined { return [...this.people.values()].find(p => p.role === 'supervisor' && p.team === team && !p.left); }

  full(id: string): Full {
    const claim = this.claims.get(id)!;
    const policy = this.policies.get(claim.policyId)!;
    const customer = this.person(policy.customerId);
    const payments = this.paymentsBy.get(id) ?? [];
    const notes = this.notesBy.get(id) ?? [];
    return { claim, policy, customer, cover: coverage(policy, claim.loss, claim.lossDate), money: moneyOf(claim, policy, payments), payments, notes, row: this.rows.get(id)! };
  }
  /** Works out the list row of a claim again after anything on it changed. */
  refresh(id: string) {
    const f = this.full(id), { claim: c, policy, customer, cover, money, payments, notes } = f;
    // "Something happened": it was reported, somebody wrote a note, a payment was entered or money came back.
    let last = c.reported;
    for (const p of payments) if (p.date > last) last = p.date;
    if (c.touched && c.touched > last) last = c.touched;
    const lastNote = notes.at(-1) ?? null;
    if (lastNote && lastNote.at.slice(0, 10) > last) last = lastNote.at.slice(0, 10);
    const quiet = daysBetween(last, this.today);
    const adjuster = c.adjusterId ? this.people.get(c.adjusterId)! : null;
    // Somebody has spoken to the customer when a note by anybody but intake is more than "left a message, will try again".
    const theirs = notes.filter(n => this.people.get(n.by)!.role !== 'intake');
    const tries = theirs.filter(n => this.people.get(n.by)!.role === 'adjuster');
    const worked = c.status === 'decided' || payments.length > 0 || theirs.some(n => n.reached == null ? reached(n.text, this.people.get(n.by)!.role) : n.reached === 1), tried = worked ? null : tries.at(-1)?.at.slice(0, 10) ?? null;
    const owes = cover.covered && c.decision !== 'deny' ? money.owedCents : 0;
    this.rows.set(id, {
      id, version: c.version, status: c.status, office: c.office, adjusterId: c.adjusterId,
      customerId: customer.id, customer: customer.name, town: customer.town, policyId: policy.id, product: policy.product, insured: policy.insured,
      loss: c.loss, lossDate: c.lossDate, reported: c.reported, closed: c.closed, place: c.place, what: c.what,
      estimateCents: c.estimateCents, deductibleCents: policy.deductibleCents, reserveCents: c.reserveCents, paidCents: money.paidCents, waitingCents: money.waitingCents, leftCents: c.status === 'closed' || owes === 0 ? 0 : money.leftCents, overCents: Math.max(0, money.paidCents - policy.limitCents),
      tooMuchCents: c.estimateCents == null || !cover.covered ? 0 : Math.max(0, money.outCents + money.waitingCents - Math.max(0, c.estimateCents - policy.deductibleCents)), shortCents: c.status === 'closed' && owes ? Math.max(0, owes - money.outCents) : 0,
      covered: cover.covered, coverWhy: cover.why, decision: c.decision,
      last, quiet, overdue: c.status !== 'closed' && quiet > OVERDUE_DAYS, age: daysBetween(c.reported, c.closed ?? this.today),
      followUp: c.followUp, asking: c.status !== 'closed' && c.asked != null,
      step: nextStep({ claim: c, policy, cover, money, today: this.today, last, adjuster, payments, lastNote, worked, tried, signer: this.supervisorOf(c.office)?.name.split(' ')[0] ?? 'A supervisor' }),
    });
  }
  touched(claim: string, by: string) {
    if (this.claims.has(claim)) this.refresh(claim);
    this.changes.push({ seq: ++this.seq, claim, by });
    if (this.changes.length > 5000) this.changes.splice(0, 1000);
  }
  token() { return randomBytes(24).toString('base64url'); }
}
const readHistory = (r: any): HistoryRow => ({ id: r.id, at: r.at, userId: r.userId, entity: r.entity, entityId: r.entityId, field: r.field, from: JSON.parse(r.from), to: JSON.parse(r.to), why: r.why });
