// Harbor & Pine claims portal: database schema and import of the old program's export.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export const TODAY = '2026-12-01';          // the portal's clock: the morning the export describes
export const CLOCK_BASE = '2026-12-01T14:00:00';
const started = Date.now();

export function nowStamp() {
  // Time moves inside a session so that new entries sort after old ones, but the day never changes.
  const t = new Date(CLOCK_BASE + 'Z').getTime() + (Date.now() - started);
  return new Date(t).toISOString().slice(0, 19);
}

export const STATUSES = ['new', 'open', 'decided', 'closed'];

export function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;');
  return db;
}

export function createSchema(db) {
  db.exec(`
CREATE TABLE IF NOT EXISTS people (
  login TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, team TEXT,
  pay_limit_cents INTEGER, started TEXT, left TEXT
);
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, born INTEGER, phone TEXT, phone_digits TEXT,
  email TEXT, address TEXT, town TEXT, since TEXT, search TEXT
);
CREATE TABLE IF NOT EXISTS policies (
  id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id), office TEXT NOT NULL,
  product TEXT NOT NULL, insured TEXT, covers TEXT NOT NULL, limit_cents INTEGER NOT NULL,
  deductible_cents INTEGER NOT NULL, premium_cents INTEGER NOT NULL, start TEXT NOT NULL, end TEXT,
  ended_because TEXT, last4 TEXT NOT NULL, search TEXT
);
CREATE TABLE IF NOT EXISTS claims (
  id TEXT PRIMARY KEY, policy_id TEXT NOT NULL REFERENCES policies(id), office TEXT NOT NULL,
  status TEXT NOT NULL, adjuster_id TEXT, loss TEXT NOT NULL, loss_date TEXT NOT NULL,
  reported TEXT NOT NULL, closed TEXT, place TEXT, what_happened TEXT,
  estimate_cents INTEGER, reserve_cents INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1, rev INTEGER NOT NULL DEFAULT 1,
  covered INTEGER NOT NULL DEFAULT 0, cover_reason TEXT,
  deductible_taken INTEGER NOT NULL DEFAULT 0,
  last_activity TEXT NOT NULL, flags TEXT NOT NULL DEFAULT '[]', source_unit TEXT, search TEXT
);
CREATE INDEX IF NOT EXISTS claims_adjuster ON claims(adjuster_id);
CREATE INDEX IF NOT EXISTS claims_office ON claims(office);
CREATE INDEX IF NOT EXISTS claims_policy ON claims(policy_id);
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY, claim_id TEXT, date TEXT NOT NULL, payee TEXT NOT NULL,
  amount_cents INTEGER NOT NULL, status TEXT NOT NULL, entered_by TEXT NOT NULL,
  signed_by TEXT, key TEXT, at TEXT, source_unit TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS payments_key ON payments(claim_id, key) WHERE key IS NOT NULL;
CREATE INDEX IF NOT EXISTS payments_claim ON payments(claim_id);
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, claim_id TEXT NOT NULL, written TEXT NOT NULL,
  by TEXT NOT NULL, note TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS notes_claim ON notes(claim_id, written);
CREATE TABLE IF NOT EXISTS history (
  seq INTEGER PRIMARY KEY AUTOINCREMENT, claim_id TEXT NOT NULL, at TEXT NOT NULL,
  user_id TEXT, field TEXT NOT NULL, from_value TEXT, to_value TEXT
);
CREATE INDEX IF NOT EXISTS history_claim ON history(claim_id, seq);
CREATE TRIGGER IF NOT EXISTS history_no_update BEFORE UPDATE ON history
BEGIN SELECT RAISE(ABORT, 'history is permanent'); END;
CREATE TRIGGER IF NOT EXISTS history_no_delete BEFORE DELETE ON history
BEGIN SELECT RAISE(ABORT, 'history is permanent'); END;
CREATE TRIGGER IF NOT EXISTS note_touch AFTER INSERT ON notes
BEGIN UPDATE claims SET last_activity = MAX(last_activity, substr(NEW.written, 1, 10)), rev = rev + 1 WHERE id = NEW.claim_id; END;
CREATE TRIGGER IF NOT EXISTS pay_touch AFTER INSERT ON payments
BEGIN UPDATE claims SET last_activity = MAX(last_activity, NEW.date), rev = rev + 1 WHERE id = NEW.claim_id; END;
`);
}

// ---------- reading the export ----------
export function parseCsv(text) {
  const rows = []; let row = []; let field = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = ''; rows.push(row); row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift();
  return rows.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

export function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
const readCsv = (dir, name) => parseCsv(fs.readFileSync(path.join(dir, name + '.csv'), 'utf8'));

export function isoDate(s) {
  s = (s || '').trim(); if (!s) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return s;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);              // Harbor's old copy wrote MM/DD/YYYY
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  throw new Error('Unreadable date: ' + s);
}
export function toCents(value, unit) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error('Unreadable amount: ' + value);
  return Math.round(n * (unit === 'CENTS' ? 1 : 100));
}
export const fold = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Coverage: the loss must have happened while the policy counted, and be a kind the policy pays for.
export function coverageOf(claim, policy) {
  if (!policy) return { covered: false, reason: 'No policy found' };
  if (claim.loss_date < policy.start) return { covered: false, reason: 'The loss happened before this policy started.' };
  if (policy.end && claim.loss_date > policy.end) return { covered: false, reason: 'The loss happened after this policy ended.' };
  const kinds = Array.isArray(policy.covers) ? policy.covers : policy.covers.split(' ');
  if (!kinds.includes(claim.loss)) return { covered: false, reason: 'This policy does not pay for this kind of loss.' };
  return { covered: true, reason: null };
}

export function importSeed(db, seedDir) {
  const people = readJson(path.join(seedDir, 'people.json'));
  const codes = readJson(path.join(seedDir, 'codes.json'));
  const customers = readCsv(seedDir, 'customers');
  const policies = readCsv(seedDir, 'policies');
  const claims = readCsv(seedDir, 'claims');
  const payments = readCsv(seedDir, 'payments');
  const notes = readCsv(seedDir, 'notes');

  db.exec(`
    DROP TRIGGER IF EXISTS note_touch; DROP TRIGGER IF EXISTS pay_touch;
    DROP TRIGGER IF EXISTS history_no_update; DROP TRIGGER IF EXISTS history_no_delete;
    DELETE FROM history; DELETE FROM notes; DELETE FROM payments; DELETE FROM claims;
    DELETE FROM policies; DELETE FROM customers; DELETE FROM people;
    DELETE FROM sqlite_sequence;
  `);
  db.exec('BEGIN');
  try {
    const pPeople = db.prepare('INSERT INTO people VALUES (?,?,?,?,?,?,?)');
    for (const p of people) pPeople.run(p.login, p.name, p.role, p.team, p.pays_up_to_usd == null ? null : Math.round(p.pays_up_to_usd * 100), p.started, p.left || null);
    const role = Object.fromEntries(people.map(p => [p.login, p.role]));

    const pCust = db.prepare('INSERT INTO customers VALUES (?,?,?,?,?,?,?,?,?,?)');
    for (const c of customers) {
      const digits = (c.phone || '').replace(/\D/g, '');
      pCust.run(c.customer, c.name.trim(), Number(c.born) || null, c.phone, digits, c.email, c.address, c.town, isoDate(c.since),
        fold([c.customer, c.name, c.address, c.town, c.email, digits].join(' ')));
    }
    const custById = Object.fromEntries(customers.map(c => [c.customer, c]));

    const pPol = db.prepare('INSERT INTO policies VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    const polById = {};
    for (const p of policies) {
      const last4 = p.policy.slice(-4);
      const cust = custById[p.customer];
      polById[p.policy] = { ...p, start: isoDate(p.start), end: isoDate(p.end), limit_cents: toCents(p.limit_usd, 'USD'), deductible_cents: toCents(p.deductible_usd, 'USD') };
      pPol.run(p.policy, p.customer, p.office, p.product, p.insured, p.covers, polById[p.policy].limit_cents,
        polById[p.policy].deductible_cents, toCents(p.premium_usd, 'USD'), polById[p.policy].start, polById[p.policy].end,
        p.ended_because || null, last4, fold([p.policy, last4, p.insured, cust ? cust.name : ''].join(' ')));
    }

    const netPaid = {}, waiting = {}, paidCount = {};
    for (const p of payments) {
      const amt = toCents(p.amount, p.unit);
      if (p.status === 'ISSUED') { netPaid[p.claim] = (netPaid[p.claim] || 0) + amt; paidCount[p.claim] = (paidCount[p.claim] || 0) + 1; }
      if (p.status === 'HELD') waiting[p.claim] = (waiting[p.claim] || 0) + amt;
    }
    const notesByClaim = {};
    for (const n of notes) (notesByClaim[n.claim] ||= []).push(n);
    for (const k in notesByClaim) notesByClaim[k].sort((a, b) => a.written < b.written ? -1 : 1);

    const pClaim = db.prepare(`INSERT INTO claims (id, policy_id, office, status, adjuster_id, loss, loss_date, reported, closed, place,
      what_happened, estimate_cents, reserve_cents, version, rev, covered, cover_reason, deductible_taken, last_activity, flags, source_unit, search)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const claimRows = {};
    for (const c of claims) {
      const pol = polById[c.policy];
      const cust = custById[pol.customer];
      const loss_date = isoDate(c.loss_date), reported = isoDate(c.reported), closed = isoDate(c.closed);
      const claim = { loss: c.loss, loss_date };
      const cov = coverageOf(claim, pol);
      const paid = netPaid[c.claim] || 0;
      const flags = [];
      if (!cov.covered) flags.push('not-covered');
      if (!cov.covered && paid !== 0) flags.push('paid-not-covered');
      if (paid > pol.limit_cents) flags.push('over-limit');
      const person = people.find(p => p.login === c.adjuster);
      if (person && person.left && c.status !== 'CLOSED') flags.push('adjuster-left');
      const reserve = toCents(c.reserve, c.unit) || 0;
      if (c.status === 'CLOSED' && reserve > 0) flags.push('closed-with-reserve');
      let last = reported;
      for (const n of notesByClaim[c.claim] || []) if (n.written.slice(0, 10) > last) last = n.written.slice(0, 10);
      for (const p of payments) if (p.claim === c.claim && isoDate(p.date) > last) last = isoDate(p.date);
      claimRows[c.claim] = { ...c, loss_date, reported, closed, reserve, flags, last };
      pClaim.run(c.claim, c.policy, c.office, c.status.toLowerCase(), c.adjuster || null, c.loss, loss_date, reported, closed,
        c.place, c.what_happened, toCents(c.estimate, c.unit), reserve, 1, 1, cov.covered ? 1 : 0, cov.reason,
        (paidCount[c.claim] || 0) > 0 ? 1 : 0, last, JSON.stringify(flags), c.unit,
        fold([c.claim, c.policy, pol.last4, cust ? cust.name : '', pol.customer, cust ? cust.phone : '', cust ? cust.town : '', c.place, c.what_happened].join(' ')));
    }

    const payStatus = { ISSUED: 'paid', HELD: 'waiting', VOID: 'void' };
    const pPay = db.prepare('INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    for (const p of payments) pPay.run(p.payment, p.claim, isoDate(p.date), p.payee, toCents(p.amount, p.unit), payStatus[p.status], p.entered_by, p.signed_by || null, null, null, p.unit);
    const orphan = payments.filter(p => !claimRows[p.claim]);

    const pNote = db.prepare('INSERT INTO notes (claim_id, written, by, note) VALUES (?,?,?,?)');
    for (const n of notes) pNote.run(n.claim, n.written, n.by, n.note);

    // History that can be trusted: only what the export says for certain.
    const pHist = db.prepare('INSERT INTO history (claim_id, at, user_id, field, from_value, to_value) VALUES (?,?,?,?,?,?)');
    const money = c => '$' + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    for (const c of claims) {
      const row = claimRows[c.claim], ns = notesByClaim[c.claim] || [], first = ns[0];
      const opener = first && role[first.by] === 'INTAKE' ? first.by : null;
      const openedAt = first && first.written.slice(0, 10) === row.reported ? first.written.replace(' ', 'T') : row.reported + 'T12:00:00';
      pHist.run(c.claim, openedAt, opener, 'status', null, JSON.stringify('new'));
      if (c.adjuster) {
        const person = people.find(p => p.login === c.adjuster);
        const first_name = person.name.split(' ')[0];
        const re = new RegExp('\\b' + first_name + '\\b', 'i');
        const hand = ns.find(n => role[n.by] === 'INTAKE' && re.test(n.note));
        if (hand) pHist.run(c.claim, hand.written.replace(' ', 'T'), hand.by, 'adjusterId', null, JSON.stringify(c.adjuster));
      }
    }
    for (const p of payments) {
      const who = p.status === 'VOID' ? ', stopped before it went out' : p.status === 'HELD' ? ', waiting for a second signature' : p.amount.startsWith('-') ? ', came back to us' : ', went out';
      pHist.run(p.claim, isoDate(p.date) + 'T12:00:00', p.entered_by, 'payment', null, JSON.stringify(`${p.payment}: ${money(toCents(p.amount, p.unit))} ${p.amount.startsWith('-') ? 'from' : 'to'} ${p.payee}${who}`));
      if (p.signed_by) pHist.run(p.claim, isoDate(p.date) + 'T12:30:00', p.signed_by, 'signature', null, JSON.stringify(`${p.payment}: second signature`));
    }
    db.exec('COMMIT');
    db.exec(`CREATE TRIGGER note_touch AFTER INSERT ON notes
      BEGIN UPDATE claims SET last_activity = MAX(last_activity, substr(NEW.written, 1, 10)), rev = rev + 1 WHERE id = NEW.claim_id; END;
      CREATE TRIGGER pay_touch AFTER INSERT ON payments
      BEGIN UPDATE claims SET last_activity = MAX(last_activity, NEW.date), rev = rev + 1 WHERE id = NEW.claim_id; END;
      CREATE TRIGGER history_no_update BEFORE UPDATE ON history BEGIN SELECT RAISE(ABORT, 'history is permanent'); END;
      CREATE TRIGGER history_no_delete BEFORE DELETE ON history BEGIN SELECT RAISE(ABORT, 'history is permanent'); END;`);
    return { counts: { people: people.length, customers: customers.length, policies: policies.length, claims: claims.length, payments: payments.length, notes: notes.length }, orphan };
  } catch (e) {
    db.exec('ROLLBACK'); throw e;
  }
}

export function buildDb(file, seedDir) {
  try { fs.unlinkSync(file); } catch {}
  for (const suffix of ['-wal', '-shm']) { try { fs.unlinkSync(file + suffix); } catch {} }
  const db = openDb(file);
  createSchema(db);
  importSeed(db, seedDir);
  return db;
}
