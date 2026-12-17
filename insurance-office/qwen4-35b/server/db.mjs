// The database. One in-memory SQLite database built from the seed export on every
// start, so the portal always opens on the same morning. A second, identical
// database is kept aside for the film so that the film can be replayed as many
// times as anybody likes without touching the live one.

import { DatabaseSync } from 'node:sqlite';
import { loadSeed, parseDate } from './seed.mjs';
import { diagnose } from './diagnose.mjs';

const SCHEMA = `
PRAGMA journal_mode = memory;
PRAGMA foreign_keys = ON;

CREATE TABLE people (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  team TEXT,
  pays_up_to_cents INTEGER,
  started TEXT,
  left_on TEXT
);

CREATE TABLE customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  born INTEGER,
  phone TEXT,
  email TEXT,
  address TEXT,
  town TEXT,
  since TEXT,
  has_email INTEGER
);

CREATE TABLE policies (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  office TEXT NOT NULL,
  product TEXT NOT NULL,
  insured TEXT NOT NULL,
  covers TEXT NOT NULL,
  limit_cents INTEGER NOT NULL,
  deductible_cents INTEGER NOT NULL,
  premium_cents INTEGER NOT NULL,
  start TEXT,
  end TEXT,
  ended_because TEXT
);
CREATE INDEX policies_customer ON policies(customer_id);
CREATE INDEX policies_office ON policies(office);

CREATE TABLE claims (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL REFERENCES policies(id),
  office TEXT NOT NULL,
  status TEXT NOT NULL,
  adjuster_id TEXT REFERENCES people(id),
  loss TEXT NOT NULL,
  loss_date TEXT,
  reported TEXT,
  closed TEXT,
  place TEXT,
  what_happened TEXT,
  estimate_cents INTEGER,
  reserve_cents INTEGER,
  covered INTEGER NOT NULL,
  coverage_note TEXT,
  flags TEXT NOT NULL DEFAULT '[]',
  last_activity TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT,
  updated_at TEXT
);
CREATE INDEX claims_status ON claims(status);
CREATE INDEX claims_adjuster ON claims(adjuster_id);
CREATE INDEX claims_office ON claims(office);
CREATE INDEX claims_policy ON claims(policy_id);
CREATE INDEX claims_reported ON claims(reported);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  claim_id TEXT NOT NULL REFERENCES claims(id),
  date TEXT,
  payee TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL,
  entered_by TEXT REFERENCES people(id),
  signed_by TEXT REFERENCES people(id),
  idem_key TEXT NOT NULL,
  kind TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'seed'
);
CREATE INDEX payments_claim ON payments(claim_id);
CREATE INDEX payments_status ON payments(status);
CREATE UNIQUE INDEX payments_idem ON payments(claim_id, idem_key);

CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT NOT NULL REFERENCES claims(id),
  written TEXT NOT NULL,
  by TEXT NOT NULL,
  note TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'seed'
);
CREATE INDEX notes_claim ON notes(claim_id);

CREATE TABLE history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT NOT NULL,
  at TEXT NOT NULL,
  user_id TEXT,
  field TEXT NOT NULL,
  from_value TEXT,
  to_value TEXT
);
CREATE INDEX history_claim ON history(claim_id);

CREATE TRIGGER history_read_only_update BEFORE UPDATE ON history
BEGIN SELECT RAISE(ABORT, 'the history cannot be changed'); END;
CREATE TRIGGER history_read_only_delete BEFORE DELETE ON history
BEGIN SELECT RAISE(ABORT, 'the history cannot be changed'); END;
`;

function coverageFor(claim, policy) {
  if (!policy) return { covered: false, note: 'There is no policy on this claim.' };
  if (!claim.lossDate) return { covered: false, note: 'No loss date, so coverage cannot be worked out.' };
  const problems = [];
  if (policy.start && claim.lossDate < policy.start) {
    problems.push(`the loss on ${claim.lossDate} was before the policy started on ${policy.start}`);
  }
  if (policy.end && claim.lossDate > policy.end) {
    problems.push(`the loss on ${claim.lossDate} was after the policy ended on ${policy.end}`);
  }
  if (!policy.covers.includes(claim.loss)) {
    problems.push(`this policy does not cover ${claim.loss}; it covers ${policy.covers.join(', ')}`);
  }
  if (!problems.length) return { covered: true, note: 'Covered: the loss fell while the policy was active and the policy covers this kind of loss.' };
  return { covered: false, note: 'Not covered because ' + problems.join(', and ') + '.' };
}

export function buildDatabase(seedIn) {
  const seed = seedIn || loadSeed();
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);

  const policyById = new Map(seed.policies.map((p) => [p.id, p]));
  const personById = new Map(seed.people.map((p) => [p.id, p]));
  const claimById = new Map(seed.claims.map((c) => [c.id, c]));

  const findings = diagnose(seed);
  const flagsByClaim = new Map();
  const addFlag = (claimId, flag) => {
    if (!flagsByClaim.has(claimId)) flagsByClaim.set(claimId, []);
    if (!flagsByClaim.get(claimId).includes(flag)) flagsByClaim.get(claimId).push(flag);
  };
  for (const f of findings) {
    if (!Array.isArray(f.rows)) continue;
    for (const r of f.rows) if (typeof r === 'string') addFlag(r, f.id);
  }

  const insPerson = db.prepare('INSERT INTO people (id,name,role,team,pays_up_to_cents,started,left_on) VALUES (?,?,?,?,?,?,?)');
  for (const p of seed.people) insPerson.run(p.id, p.name, p.role, p.team, p.paysUpToCents, p.started, p.leftOn);

  const insCustomer = db.prepare('INSERT INTO customers (id,name,born,phone,email,address,town,since,has_email) VALUES (?,?,?,?,?,?,?,?,?)');
  for (const c of seed.customers) insCustomer.run(c.id, c.name, c.born, c.phone, c.email, c.address, c.town, c.since, c.hasEmail ? 1 : 0);

  const insPolicy = db.prepare(`INSERT INTO policies (id,customer_id,office,product,insured,covers,limit_cents,deductible_cents,premium_cents,start,end,ended_because)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const p of seed.policies) {
    insPolicy.run(p.id, p.customerId, p.office, p.product, p.insured, p.covers.join(' '), p.limitCents, p.deductibleCents, p.premiumCents, p.start, p.end, p.endedBecause);
  }

  const insClaim = db.prepare(`INSERT INTO claims (id,policy_id,office,status,adjuster_id,loss,loss_date,reported,closed,place,what_happened,
    estimate_cents,reserve_cents,covered,coverage_note,flags,last_activity,version,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const noteByClaim = new Map();
  for (const n of seed.notes) {
    const d = n.written.slice(0, 10);
    if (!noteByClaim.has(n.claimId) || d > noteByClaim.get(n.claimId)) noteByClaim.set(n.claimId, d);
  }
  const payByClaim = new Map();
  for (const p of seed.payments) {
    if (!claimById.has(p.claimId)) continue;
    if (!payByClaim.has(p.claimId) || (p.date || '') > payByClaim.get(p.claimId)) payByClaim.set(p.claimId, p.date);
  }
  for (const c of seed.claims) {
    const cov = coverageFor(c, policyById.get(c.policyId));
    const flags = (flagsByClaim.get(c.id) || []).slice();
    if (cov.covered) flags.push('covered'); else flags.push('not-covered');
    const acts = [c.reported, c.closed, noteByClaim.get(c.id), payByClaim.get(c.id)].filter(Boolean);
    const lastActivity = acts.length ? acts.sort().slice(-1)[0] : null;
    insClaim.run(c.id, c.policyId, c.office, c.status, c.adjusterId, c.loss, c.lossDate, c.reported, c.closed,
      c.place, c.whatHappened, c.estimateCents, c.reserveCents, cov.covered ? 1 : 0, cov.note,
      JSON.stringify(flags), lastActivity, 1, c.reported ? `${c.reported}T09:00:00` : null, c.reported ? `${c.reported}T09:00:00` : null);
  }

  const insPayment = db.prepare(`INSERT INTO payments (id,claim_id,date,payee,amount_cents,status,entered_by,signed_by,idem_key,kind,source)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  let paymentSeq = 40000;
  for (const p of seed.payments) {
    if (!claimById.has(p.claimId)) continue; // quarantined: no claim to hang it on
    insPayment.run(p.id, p.claimId, p.date, p.payee, p.amountCents, p.status, p.enteredBy, p.signedBy, p.idemKey, p.kind, 'seed');
  }
  paymentSeq = 40000 + seed.payments.length;

  const insNote = db.prepare('INSERT INTO notes (claim_id,written,by,note,source) VALUES (?,?,?,?,?)');
  for (const n of seed.notes) {
    if (!claimById.has(n.claimId)) continue;
    insNote.run(n.claimId, n.written, n.by, n.note, 'seed');
  }

  const insHistory = db.prepare('INSERT INTO history (claim_id,at,user_id,field,from_value,to_value) VALUES (?,?,?,?,?,?)');
  const logHistory = (claimId, at, userId, field, from, to) => {
    insHistory.run(claimId, at, userId, field, JSON.stringify(from === undefined ? null : from), JSON.stringify(to === undefined ? null : to));
  };
  db.__logHistory = logHistory;
  for (const c of seed.claims) {
    const who = c.adjusterId || (seed.notes.find((n) => n.claimId === c.id) || {}).by || null;
    logHistory(c.id, `${c.reported || 'unknown'}T09:00:00`, who, 'status', null, c.status);
  }
  const ordered = [...seed.payments].filter((p) => claimById.has(p.claimId)).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const running = new Map();
  for (const p of ordered) {
    if (p.status !== 'paid') continue;
    const prev = running.get(p.claimId) || 0;
    const next = prev + p.amountCents;
    running.set(p.claimId, next);
    logHistory(p.claimId, `${p.date}T12:00:00`, p.enteredBy, 'paidCents', prev, next);
  }

  const meta = {
    seedDir: seed.dir,
    findings,
    counts: {
      people: seed.people.length,
      customers: seed.customers.length,
      policies: seed.policies.length,
      claims: seed.claims.length,
      payments: db.prepare('SELECT COUNT(*) AS n FROM payments').get().n,
      quarantinedPayments: seed.payments.length - db.prepare('SELECT COUNT(*) AS n FROM payments').get().n,
      notes: db.prepare('SELECT COUNT(*) AS n FROM notes').get().n,
      history: db.prepare('SELECT COUNT(*) AS n FROM history').get().n,
    },
    lastActivity: seed.notes.reduce((m, n) => (m && m > n.written.slice(0, 10) ? m : n.written.slice(0, 10)), null),
  };
  meta.lastActivity = null;
  for (const c of seed.claims) if (c.reported && (!meta.lastActivity || c.reported > meta.lastActivity)) meta.lastActivity = c.reported;
  for (const p of seed.payments) if (p.date && (!meta.lastActivity || p.date > meta.lastActivity)) meta.lastActivity = p.date;
  for (const n of seed.notes) { const d = n.written.slice(0, 10); if (d && (!meta.lastActivity || d > meta.lastActivity)) meta.lastActivity = d; }

  db.__meta = meta;
  db.__seed = seed;
  db.__nextPaymentId = () => `P${++paymentSeq}`;
  return db;
}

export function freshDatabase() {
  return buildDatabase();
}

export { parseDate };
