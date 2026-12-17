// Reads seed/ into a fresh database. Run by ./build; safe to run again, it always starts over.
// Every change made to a value on the way in is described in DATA.md, and the row as it came
// out of the old program is kept word for word in old_records.
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { SCHEMA } from './schema.ts';
import { addDays, day, isDay, usd } from '../shared/format.ts';
import { coverage, promise } from '../shared/rules.ts';

type Rec = Record<string, string>;

export function parseCsv(text: string): Rec[] {
  const rows: string[][] = [];
  let row: string[] = []; let cell = ''; let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = ''; rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift() ?? [];
  return rows.filter((r) => r.length > 1 || r[0] !== '').map((r, i) => {
    if (r.length !== head.length) throw new Error(`Line ${i + 2} has ${r.length} columns, not ${head.length}`);
    return Object.fromEntries(head.map((h, k) => [h, r[k]]));
  });
}

/** Harbor's old copy wrote 03/07/2025, the others 2025-03-07. Never a first number over 12, so month first. */
function date(s: string): string | null {
  if (s === '') return null;
  const m = s.match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
  const iso = m ? `${m[3]}-${m[1]}-${m[2]}` : s;
  if (!isDay(iso)) throw new Error(`Not a date: ${s}`);
  return iso;
}
const must = <T>(v: T | null, what: string): T => { if (v === null) throw new Error(`Missing ${what}`); return v; };

/** Dollars with a point until January 2024, whole cents after. Goes by the unit on the row, never by the size. */
function cents(s: string, unit: string): number | null {
  if (s === '') return null;
  const neg = s.startsWith('-'); const t = neg ? s.slice(1) : s;
  let v: number;
  if (unit === 'CENTS') { if (!/^\d+$/.test(t)) throw new Error(`Not cents: ${s}`); v = Number(t); }
  else if (unit === 'USD') {
    const m = t.match(/^(\d+)(?:\.(\d{1,2}))?$/); if (!m) throw new Error(`Not dollars: ${s}`);
    v = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  } else throw new Error(`Unknown unit ${unit}`);
  return neg ? -v : v;
}

/** "ESCOBAR, RUTH" to "Ruth Escobar". Anything else stays as it is. */
function tidyName(n: string): string {
  const m = n.match(/^([^a-z,]+), ([^a-z,]+)$/);
  if (!m) return n;
  const cap = (w: string) => w.charAt(0) + w.slice(1).toLowerCase();
  return `${m[2].split(' ').map(cap).join(' ')} ${m[1].split(' ').map(cap).join(' ')}`;
}
const digits = (s: string) => s.replace(/\D/g, '');
function tidyPhone(p: string): string {
  const d = digits(p);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p;
}

export function importSeed(seedDir: string, outFile: string): Record<string, number> {
  const read = (n: string) => readFileSync(join(seedDir, n), 'utf8');
  const hash = createHash('sha256');
  for (const n of ['people.json', 'codes.json', 'customers.csv', 'policies.csv', 'claims.csv', 'payments.csv', 'notes.csv']) hash.update(read(n));
  const seedHash = hash.digest('hex');

  mkdirSync(dirname(outFile), { recursive: true });
  const tmp = outFile + '.tmp';
  rmSync(tmp, { force: true });
  const db = new DatabaseSync(tmp);
  db.exec('PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF;');
  db.exec(SCHEMA);
  db.exec('BEGIN');

  const people = JSON.parse(read('people.json')) as { login: string; name: string; role: string; team: string | null; pays_up_to_usd: number | null; started: string; left: string | null }[];
  const codes = JSON.parse(read('codes.json'));
  const customers = parseCsv(read('customers.csv'));
  const policies = parseCsv(read('policies.csv'));
  const claims = parseCsv(read('claims.csv'));
  const payments = parseCsv(read('payments.csv'));
  const notes = parseCsv(read('notes.csv'));

  const meta = db.prepare('INSERT INTO meta VALUES (?, ?)');
  meta.run('seed_sha256', seedHash);
  meta.run('codes', JSON.stringify(codes));
  meta.run('exported', '2026-12-01');

  const oldRow = db.prepare('INSERT INTO old_records VALUES (?, ?, ?)');

  const byLogin = new Map(people.map((p) => [p.login, p]));
  const insPerson = db.prepare('INSERT INTO people VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const p of people) insPerson.run(p.login, p.name, p.role, p.team, p.pays_up_to_usd === null ? null : p.pays_up_to_usd * 100, p.started, p.left);

  // The same person under two numbers: same phone digits and same year of birth, 46 times.
  // Phone alone would do here, but year of birth keeps a father and son at one number apart.
  const firstBy = new Map<string, Rec>(); const sameAs = new Map<string, string>();
  const byNumber = [...customers].sort((a, b) => a.customer.localeCompare(b.customer));
  for (const c of byNumber) {
    const key = digits(c.phone) + '/' + c.born;
    const first = firstBy.get(key);
    if (first) sameAs.set(c.customer, first.customer); else firstBy.set(key, c);
  }
  const insCustomer = db.prepare('INSERT INTO customers VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (const c of byNumber) {
    insCustomer.run(c.customer, tidyName(c.name), Number(c.born), tidyPhone(c.phone), c.email, c.address, c.town, must(date(c.since), 'since'), sameAs.get(c.customer) ?? null);
    oldRow.run('customer', c.customer, JSON.stringify(c));
  }
  const custById = new Map(customers.map((c) => [c.customer, c]));

  const polById = new Map<string, { row: Rec; start: string; end: string | null; covers: string[]; limit: number }>();
  const insPolicy = db.prepare('INSERT INTO policies VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (const p of policies) {
    const start = must(date(p.start), 'start'); const end = date(p.end);
    const covers = p.covers.split(' ').filter(Boolean);
    for (const k of covers) if (!codes.losses[k]) throw new Error(`Unknown loss ${k} on ${p.policy}`);
    const limit = Number(p.limit_usd) * 100;
    insPolicy.run(p.policy, p.customer, p.office, p.product, p.insured, covers.join(' '), limit, Number(p.deductible_usd) * 100, Number(p.premium_usd) * 100, start, end, p.ended_because);
    oldRow.run('policy', p.policy, JSON.stringify(p));
    polById.set(p.policy, { row: p, start, end, covers, limit });
  }

  const notesBy = Map.groupBy(notes, (n) => n.claim);
  const insClaim = db.prepare(`INSERT INTO claims (id, policy_id, office, status, adjuster_id, loss, loss_date, reported, closed, place, what, estimate_cents, reserve_cents, follow_up, follow_up_why, follow_up_read)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const claimById = new Map<string, { row: Rec; lossDate: string; reserve: number; covered: boolean }>();
  for (const c of claims) {
    const pol = polById.get(c.policy); if (!pol) throw new Error(`${c.claim} has no policy`);
    const lossDate = must(date(c.loss_date), 'loss_date');
    let due: string | null = null; let why: string | null = null;
    if (c.status !== 'CLOSED') {
      // A promise in the last note ("will look again Friday") becomes the date in the diary.
      const last = (notesBy.get(c.claim) ?? []).at(-1);
      const pr = last && byLogin.get(last.by)?.role !== 'INTAKE' ? promise(last.note, last.written) : null;
      if (pr && last) { due = pr.due; why = `Note of ${day(last.written, '2026')}: “${pr.quote}”`; }
    }
    const reserve = must(cents(c.reserve, c.unit), 'reserve');
    insClaim.run(c.claim, c.policy, c.office, c.status.toLowerCase(), c.adjuster || null, c.loss, lossDate, must(date(c.reported), 'reported'), date(c.closed), c.place, c.what_happened, cents(c.estimate, c.unit), reserve, due, why, due ? 1 : 0);
    oldRow.run('claim', c.claim, JSON.stringify(c));
    claimById.set(c.claim, { row: c, lossDate, reserve, covered: coverage(lossDate, c.loss, pol).covered });
  }

  const payStatus: Record<string, string> = { ISSUED: 'paid', HELD: 'waiting', VOID: 'void' };
  const insPay = db.prepare('INSERT INTO payments (id, claim_id, claim_ref, date, payee, amount_cents, status, entered_by, signed_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const net = new Map<string, number>();
  const orphans: { y: Rec; amount: number }[] = [];
  for (const y of payments) {
    const amount = must(cents(y.amount, y.unit), 'amount');
    const known = claimById.has(y.claim);
    if (!known) orphans.push({ y, amount });
    insPay.run(y.payment, known ? y.claim : null, y.claim, must(date(y.date), 'date'), y.payee, amount, payStatus[y.status], y.entered_by, y.signed_by || null);
    oldRow.run('payment', y.payment, JSON.stringify(y));
    if (y.status === 'ISSUED') net.set(y.claim, (net.get(y.claim) ?? 0) + amount);
  }

  const insNote = db.prepare('INSERT INTO notes (claim_id, at, by, text, old) VALUES (?, ?, ?, ?, 1)');
  for (const n of notes) insNote.run(n.claim, n.written.replace(' ', 'T') + ':00', n.by, n.note);

  // What is wrong with the file and can't be put right by a program: a person has to look.
  const ins = db.prepare('INSERT INTO findings (kind, office, claim_id, customer_id, payment_id, text, action) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const { y, amount } of orphans) {
    const who = byLogin.get(y.entered_by)!;
    ins.run('orphan', who.team, null, null, y.payment, `${usd(amount)} went to ${y.payee} on ${day(date(y.date))} for claim ${y.claim}, and there is no claim ${y.claim} in the file. ${who.name} entered it. It counts as paid for the company, but for nobody's claims.`, 'Find the paper file, then say here what it was.');
  }
  for (const [id, c] of claimById) {
    const pol = polById.get(c.row.policy)!; const paid = net.get(id) ?? 0;
    if (paid > pol.limit) ins.run('overlimit', c.row.office, id, null, null, `Paid ${usd(paid)} on a policy that pays ${usd(pol.limit, true)} at most: ${usd(paid - pol.limit)} too much.`, c.row.status === 'CLOSED' ? 'Decide whether to ask for it back.' : 'Nothing more can go out. Decide whether to ask for it back.');
    if (paid > 0 && !c.covered) ins.run('paiduncovered', c.row.office, id, null, null, `Paid ${usd(paid)}, but the loss on ${day(c.lossDate)} was before the policy started on ${day(pol.start)}.`, 'Check the dates against the paper file.');
  }
  const groups = Map.groupBy([...claimById.entries()], ([, c]) => `${c.row.policy}/${c.lossDate}/${c.row.loss}`);
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const [a, b] = g; const same = a[1].row.what_happened === b[1].row.what_happened;
    ins.run('twin', a[1].row.office, b[0], null, null, `${a[0]} and ${b[0]} are the same policy, the same day and the same kind of loss${same ? ', in the same words' : ''}.`, `One loss or two? If it is one, keep ${a[0]} and close ${b[0]}.`);
  }
  for (const [id, c] of claimById) if (c.row.status === 'CLOSED' && c.reserve > 0)
    ins.run('leftover', c.row.office, id, null, null, `Closed on ${day(date(c.row.closed))} with ${usd(c.reserve, true)} still set aside.`, 'Release it.');
  for (const [id, first] of sameAs) {
    const a = custById.get(first)!; const b = custById.get(id)!;
    const office = policies.find((p) => p.customer === id)?.office ?? null;
    ins.run('customer', office, null, first, null, `${first} “${a.name}” and ${id} “${b.name}” have the same phone number and year of birth.`, 'Joined: either number opens both. Separate them if they are two people.');
  }

  db.exec('COMMIT');
  db.exec('ANALYZE');
  const count = (t: string) => Number(db.prepare(`SELECT count(*) n FROM ${t}`).get()!.n);
  const counts = { people: count('people'), customers: count('customers'), policies: count('policies'), claims: count('claims'), payments: count('payments'), notes: count('notes'), findings: count('findings') };
  const expect = { people: people.length, customers: customers.length, policies: policies.length, claims: claims.length, payments: payments.length, notes: notes.length };
  for (const [k, v] of Object.entries(expect)) if (counts[k as keyof typeof counts] !== v) throw new Error(`${k}: ${v} in the file, ${counts[k as keyof typeof counts]} in the portal`);
  db.close();
  rmSync(outFile, { force: true });
  renameSync(tmp, outFile);
  void addDays;
  return counts;
}

if (import.meta.main) {
  const root = join(import.meta.dirname, '..');
  const t = Date.now();
  const c = importSeed(join(root, 'seed'), join(root, 'var', 'pristine.db'));
  console.log(`Imported ${Object.entries(c).map(([k, v]) => `${v} ${k}`).join(', ')} in ${Date.now() - t} ms`);
}
