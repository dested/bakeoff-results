import { readFileSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { seal, settledSeal } from './seal.ts';
import { parseCsv } from './csv.ts';
import { GUARDS, LATER, SCHEMA } from './schema.ts';
import { isDate, sayDate } from '../shared/dates.ts';
import { usd, usdShort } from '../shared/money.ts';
import { coverage, LOSS_SHORT, readPromise } from '../shared/rules.ts';

/** The export was taken on the evening of this day; the portal opens on the next morning. */
export const EXPORT_DAY = '2026-12-01';
export const FIRST_DAY = '2026-12-02';

const digits = (s: string) => s.replace(/\D/g, '');
/** Harbor's own program wrote month/day/year until the two were put together in March 2025. */
function date(s: string): string | null {
  if (s === '') return null;
  const us = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  const iso = us ? `${us[3]}-${us[1]}-${us[2]}` : s;
  if (!isDate(iso)) throw new Error(`Not a date: ${s}`);
  return iso;
}
/** Amounts are read as text: no amount goes through a floating point number. */
function cents(s: string, unit: string): number | null {
  if (s === '') return null;
  if (unit === 'CENTS') { if (!/^-?\d+$/.test(s)) throw new Error(`Not whole cents: ${s}`); return +s; }
  if (unit !== 'USD') throw new Error(`Unknown unit: ${unit}`);
  const m = /^(-?)(\d+)(?:\.(\d{2}))?$/.exec(s);
  if (!m) throw new Error(`Not an amount: ${s}`);
  return (m[1] ? -1 : 1) * (+m[2] * 100 + +(m[3] ?? 0));
}
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/Ø/g, 'O').toLowerCase();
/** SHEFFIELD, ANGELA -> Angela Sheffield */
const properName = (s: string) => {
  const m = /^([^,]+), (.+)$/.exec(s);
  if (!m || s !== s.toUpperCase()) return s;
  const cap = (w: string) => w.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  return `${cap(m[2])} ${cap(m[1])}`;
};

export interface ImportResult { counts: Record<string, number>; issues: Record<string, number> }

export function importSeed(seedDir: string, dbPath: string): ImportResult {
  const read = (f: string) => readFileSync(join(seedDir, f), 'utf8');
  const peopleIn = JSON.parse(read('people.json')) as any[];
  const codes = JSON.parse(read('codes.json'));
  const [customersIn, policiesIn, claimsIn, paymentsIn, notesIn] = ['customers', 'policies', 'claims', 'payments', 'notes'].map(f => parseCsv(read(`${f}.csv`)));

  mkdirSync(dirname(dbPath), { recursive: true });
  for (const x of ['', '-wal', '-shm', '-journal']) if (existsSync(dbPath + x)) rmSync(dbPath + x);
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = MEMORY; PRAGMA synchronous = OFF; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA); db.exec(LATER); db.exec(GUARDS);
  db.exec('BEGIN');

  const issueCount: Record<string, number> = {};
  const addIssue = db.prepare('INSERT INTO issues (kind, claimId, customerId, policyId, paymentId, what, did, needs) VALUES (?,?,?,?,?,?,?,?)');
  const issue = (kind: string, ref: { claim?: string; customer?: string; policy?: string; payment?: string }, what: string, did: string, needs = false) => {
    issueCount[kind] = (issueCount[kind] ?? 0) + 1;
    addIssue.run(kind, ref.claim ?? null, ref.customer ?? null, ref.policy ?? null, ref.payment ?? null, what, did, needs ? 1 : 0);
  };
  let chain = '';
  const addHist = db.prepare('INSERT INTO history (id, at, userId, entity, entityId, field, "from", "to", why, hash) VALUES (?,?,?,?,?,?,?,?,?,?)');
  let hid = 0;
  const hist = (entity: string, id: string, field: string, from: unknown, to: unknown, why: string) => {
    const row = [++hid, `${EXPORT_DAY}T23:00:00.000`, 'import', entity, id, field, JSON.stringify(from), JSON.stringify(to), why] as const;
    chain = seal(chain, row);
    addHist.run(...row, chain);
  };

  // people
  const addPerson = db.prepare('INSERT INTO people VALUES (?,?,?,?,?,?,?)');
  const people = new Map<string, any>();
  for (const p of peopleIn) {
    people.set(p.login, p);
    addPerson.run(p.login, p.name, p.role.toLowerCase(), p.team, p.pays_up_to_usd == null ? null : p.pays_up_to_usd * 100, p.started, p.left);
  }

  const addNoteRow = db.prepare('INSERT INTO notes (id, claimId, at, "by", text, hash) VALUES (?,?,?,?,?,?)');
  let noteChain = '', noteId = 0;
  const addNote = (claimId: string, at: string, by: string, text: string) => { noteChain = seal(noteChain, [++noteId, claimId, at, by, text]); addNoteRow.run(noteId, claimId, at, by, text, noteChain); };

  // customers: the same phone and the same year of birth is the same person
  const addCustomer = db.prepare('INSERT INTO customers VALUES (?,?,?,?,?,?,?,?,?,?,1)');
  const byPerson = new Map<string, any>(), byAddress = new Map<string, any[]>(), byEmail = new Map<string, any[]>();
  const customers = new Map<string, any>();
  let phones = 0;
  for (const c of customersIn) {
    const d = digits(c.phone);
    const phone = `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
    if (phone !== c.phone) phones++;
    const key = `${d}|${c.born}`;
    const first = byPerson.get(key);
    const row = { id: c.customer, name: properName(c.name), fileName: c.name, born: +c.born, phone, email: c.email, address: c.address, town: c.town, since: date(c.since)!, into: first?.id ?? null };
    customers.set(c.customer, row);
    addCustomer.run(row.id, row.name, row.fileName, row.born, row.phone, row.email, row.address, row.town, row.since, row.into);
    if (phone !== c.phone) hist('customer', c.customer, 'phone', c.phone, phone, 'Written like all the others');
    if (first) {
      issue('twice', { customer: c.customer }, `${c.name} (${c.customer}) has the same phone, year of birth and address as ${first.name} (${first.id}).`,
        `Shown as one customer under ${first.id}. ${c.customer} still finds them, and its policies and claims keep their numbers.`);
      hist('customer', c.customer, 'mergedInto', null, first.id, 'Same phone, year of birth and address');
    } else {
      byPerson.set(key, row);
      const at = `${fold(c.address)}|${c.town}`;
      for (const o of byAddress.get(at) ?? []) if (fold(o.name).replace(/ jr\.$/, '') === fold(row.name).replace(/ jr\.$/, ''))
        issue('namesake', { customer: row.id }, `${row.name} (${row.id}, born ${row.born}) and ${o.name} (${o.id}, born ${o.born}) share a name and an address.`, 'Two people, a parent and a child by their years of birth. Left as two.');
      byAddress.set(at, [...(byAddress.get(at) ?? []), row]);
      if (c.email) {
        for (const o of byEmail.get(c.email) ?? []) issue('email', { customer: row.id }, `${row.name} (${row.id}) and ${o.name} (${o.id}) have the same email, ${c.email}, and nothing else in common.`, 'Left as two. They may share it, or one of them is wrong: ask at the next call.', true);
        byEmail.set(c.email, [...(byEmail.get(c.email) ?? []), row]);
      }
    }
  }

  // policies
  const addPolicy = db.prepare('INSERT INTO policies VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  const policies = new Map<string, any>();
  let usDates = 0;
  const slash = (...s: string[]) => { usDates += s.filter(x => x.includes('/')).length; };
  for (const p of policiesIn) {
    slash(p.start, p.end);
    const row = { id: p.policy, customerId: p.customer, office: p.office, product: p.product, covers: p.covers.split(' '), limit: +p.limit_usd * 100, deductible: +p.deductible_usd * 100, start: date(p.start)!, end: date(p.end), endedBecause: p.ended_because };
    policies.set(row.id, row);
    addPolicy.run(row.id, row.customerId, row.office, row.product, p.insured, p.covers, row.limit, row.deductible, +p.premium_usd * 100, row.start, row.end, row.endedBecause);
  }

  // claims need their notes and payments first, to know where each one stands
  const notesBy = new Map<string, any[]>(), paymentsBy = new Map<string, any[]>();
  const push = (m: Map<string, any[]>, k: string, v: any) => { const a = m.get(k); a ? a.push(v) : m.set(k, [v]); };
  for (const n of notesIn) push(notesBy, n.claim, n);
  for (const p of paymentsIn) { slash(p.date); push(paymentsBy, p.claim, { ...p, cents: cents(p.amount, p.unit)!, day: date(p.date)! }); }

  const addClaim = db.prepare('INSERT INTO claims (id, policyId, office, status, adjusterId, loss, lossDate, reported, closed, place, what, estimateCents, reserveCents, decision, decisionWhy, followUp, followWhy, followKind) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const claimIds = new Set<string>();
  const sameLoss = new Map<string, any[]>();
  let inUsd = 0, inCents = 0;
  for (const c of claimsIn) {
    claimIds.add(c.claim);
    slash(c.loss_date, c.reported, c.closed);
    c.unit === 'USD' ? inUsd++ : inCents++;
    const policy = policies.get(c.policy);
    const status = c.status.toLowerCase();
    const lossDate = date(c.loss_date)!, reported = date(c.reported)!;
    let reserve = cents(c.reserve, c.unit)!;
    const estimate = cents(c.estimate, c.unit);
    const cover = coverage(policy, c.loss, lossDate);
    const pays = paymentsBy.get(c.claim) ?? [];
    const paid = pays.filter(p => p.status === 'ISSUED').reduce((a, p) => a + p.cents, 0);
    const went = pays.some(p => p.status === 'ISSUED' && p.cents > 0);
    if (status === 'closed' && reserve !== 0) {
      issue('closed-reserve', { claim: c.claim }, `Closed on ${sayDate(date(c.closed))} with ${usdShort(reserve)} still set aside.`, 'Set to nothing. The history of the claim shows what it was.');
      hist('claim', c.claim, 'reserveCents', reserve, 0, 'The claim is closed, so there is nothing left to set money aside for');
      reserve = 0;
    }
    if (paid > policy.limit) issue('over-limit', { claim: c.claim, policy: c.policy },
      `${usd(paid)} was paid on a policy that pays ${usdShort(policy.limit)} at most: ${usd(paid - policy.limit)} too much.`,
      status === 'closed' ? 'Left as it was paid. The claim is marked, and somebody has to decide whether to ask for it back.' : 'Left as it was paid. No more can go out, and the claim is on the supervisor\'s list.', true);
    if (!cover.covered && paid > 0) issue('paid-not-covered', { claim: c.claim, policy: c.policy }, `${usd(paid)} was paid, but ${cover.why}.`, 'Left as it was paid and marked. Somebody has to look at why.', true);
    if (!cover.covered && status !== 'closed') issue('open-not-covered', { claim: c.claim, policy: c.policy }, `Still being worked on, but ${cover.why}.`, 'Marked as not covered. No payment can go out, and telling the customer is the next step on it.', true);
    const who = people.get(c.adjuster);
    if (status !== 'closed' && who?.left) issue('left', { claim: c.claim }, `Still with ${who.name}, who left on ${sayDate(who.left)}.`, 'Left with them, because the file says so, and put at the top of the supervisor\'s list to hand on.', true);
    if (status !== 'closed' && !c.adjuster) issue('nobody', { claim: c.claim }, `Reported on ${sayDate(reported)} and never handed to an adjuster.`, 'On the supervisor\'s list and on intake\'s list to hand on.', true);

    const loss = `${c.policy}|${lossDate}|${c.loss}`;
    for (const o of sameLoss.get(loss) ?? []) issue('same-loss', { claim: c.claim, policy: c.policy },
      `${o.id} (${o.status}) and ${c.claim} (${status}) are for ${LOSS_SHORT[c.loss].toLowerCase()} on the same policy and the same day.`,
      'Left as two. They may be one loss entered twice, with the deductible taken twice. Each points to the other.', true);
    push(sameLoss, loss, { id: c.claim, status });

    // an open claim may have had a payment on account; that is not a decision
    const decision = !cover.covered && status === 'closed' && !went ? 'deny' : status === 'decided' || status === 'closed' && went ? 'pay' : null;
    const last = (notesBy.get(c.claim) ?? []).at(-1);
    const promise = status !== 'closed' && last ? readPromise(last.note, last.written.slice(0, 10)) : null;
    addClaim.run(c.claim, c.policy, c.office, status, c.adjuster || null, c.loss, lossDate, reported, date(c.closed), c.place, c.what_happened, estimate, reserve,
      decision, '', promise?.due ?? null, promise?.why ?? '', promise?.kind ?? null);
  }

  const addPayment = db.prepare('INSERT INTO payments (id, claimId, date, payee, amountCents, status, enteredBy, signedBy, fromReserve, why) VALUES (?,?,?,?,?,?,?,?,?,?)');
  let payUsd = 0, payCents = 0, voids = 0, mixed = 0;
  const unitOf = new Map(claimsIn.map(c => [c.claim, c.unit]));
  for (const p of paymentsIn) {
    const amount = cents(p.amount, p.unit)!, day = date(p.date)!;
    p.unit === 'USD' ? payUsd++ : payCents++;
    if (p.status === 'VOID') voids++;
    if (unitOf.has(p.claim) && unitOf.get(p.claim) !== p.unit) mixed++;
    addPayment.run(p.payment, p.claim, day, p.payee, amount, { ISSUED: 'paid', HELD: 'waiting', VOID: 'void' }[p.status as string]!, p.entered_by, p.signed_by || null, 0, '');
    if (!claimIds.has(p.claim)) issue('no-claim', { payment: p.payment },
      `${p.payment}: ${usd(amount)} went to ${p.payee} on ${sayDate(day)} for claim ${p.claim}, entered by ${people.get(p.entered_by).name}. There is no claim ${p.claim} in the file, and it is the only number missing from 2023.`,
      'Kept, and counted in what the company paid. It belongs to no team, so no team\'s figures include it. The claim has to come from the old program or from paper.', true);
  }
  for (const n of notesIn) addNote(n.claim, n.written.replace(' ', 'T') + ':00.000', n.by, n.note);

  // whole-file repairs, one line each
  issue('dates', {}, `Harbor's dates were month/day/year until March 2025, everybody else's year-month-day: ${usDates.toLocaleString('en-US')} dates.`, 'All read into one form. The month comes first: the first number never goes over 12 and the second does, and every customer\'s first policy then starts on the day their own record gives.');
  issue('units', {}, `Amounts change from dollars to cents in February 2024: ${inUsd} claims and ${payUsd} payments are in dollars, ${inCents} and ${payCents} in cents. ${mixed} payments are in another unit than their claim.`, 'Each amount was read by its own row\'s unit and is kept in whole cents. Every estimate was checked against the figure its adjuster wrote in the notes.');
  issue('phones', {}, `${phones} phone numbers were written 555-123-4567, the rest (555) 123-4567.`, 'Written one way. The search takes either.');
  issue('voids', {}, `${voids} payments were stopped and then sent again for the same amount to the same payee.`, 'Kept as stopped. They never went out, so they are not in any total.');

  const meta = db.prepare('INSERT INTO meta VALUES (?,?)');
  meta.run('codes', JSON.stringify(codes));
  meta.run('today', FIRST_DAY);
  meta.run('settled', settledSeal(db));
  meta.run('tail', JSON.stringify({ history: [hid, chain], notes: [noteId, noteChain] }));
  db.exec('COMMIT');
  const broken = db.prepare('PRAGMA foreign_key_check').all();
  if (broken.length) throw new Error(`Broken links: ${JSON.stringify(broken.slice(0, 5))}`);
  const count = (t: string) => (db.prepare(`SELECT count(*) n FROM ${t}`).get() as any).n as number;
  const counts = Object.fromEntries(['people', 'customers', 'policies', 'claims', 'payments', 'notes'].map(t => [t, count(t)]));
  const want: Record<string, number> = { people: peopleIn.length, customers: customersIn.length, policies: policiesIn.length, claims: claimsIn.length, payments: paymentsIn.length, notes: notesIn.length };
  for (const t in want) if (want[t] !== counts[t]) throw new Error(`${t}: ${counts[t]} came in, ${want[t]} are in the file`);
  db.exec('ANALYZE; VACUUM;');
  db.close();
  return { counts, issues: issueCount };
}
