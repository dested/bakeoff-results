'use strict';
/* Builds the Harbor & Pine database from the seed extract.
   Used by ./build (writes data/app.db) and by the film (in-memory clone). */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const SEED = path.join(__dirname, '..', 'seed');

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE people (
  login TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, team TEXT,
  pays_up_to_cents INTEGER, started TEXT, left_on TEXT
);
CREATE TABLE customers (
  customer TEXT PRIMARY KEY, name TEXT NOT NULL, born INTEGER, phone TEXT,
  email TEXT, address TEXT, town TEXT, since TEXT
);
CREATE TABLE policies (
  policy TEXT PRIMARY KEY, customer TEXT NOT NULL REFERENCES customers(customer),
  office TEXT NOT NULL, product TEXT NOT NULL, insured TEXT, covers TEXT NOT NULL,
  limit_cents INTEGER NOT NULL, deductible_cents INTEGER NOT NULL, premium_cents INTEGER NOT NULL,
  start TEXT NOT NULL, end TEXT, ended_because TEXT
);
CREATE TABLE claims (
  claim TEXT PRIMARY KEY, policy TEXT NOT NULL REFERENCES policies(policy), office TEXT NOT NULL,
  status TEXT NOT NULL, adjuster TEXT, loss TEXT NOT NULL, loss_date TEXT NOT NULL,
  reported TEXT NOT NULL, closed TEXT, place TEXT, what_happened TEXT,
  estimate_cents INTEGER, reserve_cents INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1, last_activity TEXT NOT NULL
);
CREATE TABLE payments (
  payment TEXT PRIMARY KEY, claim TEXT NOT NULL, date TEXT NOT NULL, payee TEXT NOT NULL,
  amount_cents INTEGER NOT NULL, status TEXT NOT NULL, entered_by TEXT NOT NULL,
  signed_by TEXT, key TEXT
);
CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, claim TEXT NOT NULL, written TEXT NOT NULL,
  by TEXT NOT NULL, note TEXT NOT NULL
);
CREATE TABLE history (
  id INTEGER PRIMARY KEY AUTOINCREMENT, claim TEXT NOT NULL, at TEXT NOT NULL,
  user_id TEXT NOT NULL, field TEXT NOT NULL, from_val TEXT, to_val TEXT
);
CREATE TABLE exceptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, ref TEXT NOT NULL,
  detail TEXT NOT NULL
);
CREATE INDEX idx_claims_status ON claims(status);
CREATE INDEX idx_claims_adjuster ON claims(adjuster);
CREATE INDEX idx_claims_office ON claims(office);
CREATE INDEX idx_claims_policy ON claims(policy);
CREATE INDEX idx_claims_activity ON claims(last_activity);
CREATE INDEX idx_payments_claim ON payments(claim);
CREATE INDEX idx_payments_key ON payments(key);
CREATE INDEX idx_notes_claim ON notes(claim, id);
CREATE INDEX idx_history_claim ON history(claim, id);
CREATE INDEX idx_policies_customer ON policies(customer);
`;

/* ---------- parsing helpers (no floats for money) ---------- */
function moneyToCents(raw, unit) {
  const s = (raw || '').trim();
  if (!s) return null;
  if (unit === 'CENTS') {
    if (!/^-?\d+$/.test(s)) throw new Error(`bad cents: ${s}`);
    return parseInt(s, 10);
  }
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) throw new Error(`bad usd: ${s}`);
  const sign = m[1] === '-' ? -1 : 1;
  const frac = (m[3] || '').padEnd(2, '0');
  if (frac.length > 2 && /[1-9]/.test(frac.slice(2))) throw new Error(`sub-cent usd: ${s}`);
  return sign * (parseInt(m[2], 10) * 100 + parseInt(frac.slice(0, 2), 10));
}

function normDate(raw) {
  const s = (raw || '').trim();
  if (!s) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[1]}-${m[2]}`; // seed mixes MM/DD/YYYY
  throw new Error(`bad date: ${s}`);
}

function normStamp(raw) {
  const s = (raw || '').trim().replace(' ', 'T');
  return s.length === 16 ? s + ':00' : s;
}

function parseCSV(file) {
  const text = fs.readFileSync(path.join(SEED, file), 'utf8');
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift();
  return rows.filter(r => r.length > 1 || (r[0] || '').trim() !== '').map(r => {
    const o = {};
    header.forEach((h, i) => { o[h] = (r[i] || '').trim(); });
    return o;
  });
}

const CLAIM_STATUSES = { NEW: 'new', OPEN: 'open', DECIDED: 'decided', CLOSED: 'closed' };
const PAY_STATUSES = { ISSUED: 'issued', HELD: 'held', VOID: 'void' };

function buildDatabase(target) {
  const db = new DatabaseSync(target || ':memory:');
  db.exec(SCHEMA);
  db.exec('PRAGMA synchronous = OFF');
  db.exec('BEGIN');

  const people = JSON.parse(fs.readFileSync(path.join(SEED, 'people.json'), 'utf8'));
  const codes = JSON.parse(fs.readFileSync(path.join(SEED, 'codes.json'), 'utf8'));
  const customers = parseCSV('customers.csv');
  const policies = parseCSV('policies.csv');
  const claims = parseCSV('claims.csv');
  const payments = parseCSV('payments.csv');
  const notes = parseCSV('notes.csv');

  const exceptions = [];
  const insP = db.prepare(`INSERT INTO people VALUES (?,?,?,?,?,?,?)`);
  for (const p of people) {
    insP.run(p.login, p.name, p.role, p.team, p.pays_up_to_usd == null ? null : Math.round(p.pays_up_to_usd * 100),
      p.started, p.left);
  }

  const insC = db.prepare(`INSERT INTO customers VALUES (?,?,?,?,?,?,?,?)`);
  for (const c of customers) {
    insC.run(c.customer, c.name, c.born ? parseInt(c.born, 10) : null, c.phone, c.email, c.address, c.town, normDate(c.since));
  }

  const insPol = db.prepare(`INSERT INTO policies VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const p of policies) {
    insPol.run(p.policy, p.customer, p.office, p.product, p.insured, p.covers.trim().replace(/\s+/g, ' '),
      moneyToCents(p.limit_usd, 'USD'), moneyToCents(p.deductible_usd, 'USD'), moneyToCents(p.premium_usd, 'USD'),
      normDate(p.start), normDate(p.end), p.ended_because || null);
  }

  // first note author per claim -> who opened the claim in the old system
  const openedBy = {};
  const notesByClaim = {};
  for (const n of notes) {
    (notesByClaim[n.claim] = notesByClaim[n.claim] || []).push(n);
    if (!(n.claim in openedBy)) openedBy[n.claim] = n.by;
  }
  for (const k of Object.keys(notesByClaim)) {
    notesByClaim[k].sort((a, b) => a.written < b.written ? -1 : a.written > b.written ? 1 : 0);
  }

  const insCl = db.prepare(`INSERT INTO claims VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const claimRows = {};
  for (const c of claims) {
    const status = CLAIM_STATUSES[c.status];
    if (!status) throw new Error(`bad claim status ${c.status}`);
    const est = moneyToCents(c.estimate, c.unit);
    const res = moneyToCents(c.reserve, c.unit) || 0;
    const reported = normDate(c.reported);
    const closed = normDate(c.closed);
    claimRows[c.claim] = c;
    insCl.run(c.claim, c.policy, c.office, status, c.adjuster || null, c.loss, normDate(c.loss_date),
      reported, closed, c.place, c.what_happened, est, res, 1, reported);
  }

  // payments (keep every row; P30440 points at claim 23-0062 which is missing from the extract)
  const knownClaims = new Set(claims.map(c => c.claim));
  const insPay = db.prepare(`INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?)`);
  for (const p of payments) {
    const status = PAY_STATUSES[p.status];
    if (!status) throw new Error(`bad pay status ${p.status}`);
    if (!knownClaims.has(p.claim)) {
      exceptions.push({ kind: 'orphan-payment', ref: p.payment, detail: `Payment ${p.payment} (${p.date}, ${p.payee}, ${p.amount} ${p.unit}, by ${p.entered_by}) points at claim ${p.claim}, which is missing from the extract. Kept as issued money and shown under Exceptions; it cannot be attached to a claim.` });
    }
    insPay.run(p.payment, p.claim, normDate(p.date), p.payee, moneyToCents(p.amount, p.unit), status,
      p.entered_by, p.signed_by || null, null);
  }

  const insNote = db.prepare(`INSERT INTO notes (claim, written, by, note) VALUES (?,?,?,?)`);
  for (const n of notes) insNote.run(n.claim, normStamp(n.written), n.by, n.note);

  // last activity: reported / notes / payments
  const act = {};
  const touch = (claim, d) => { if (d && (!act[claim] || d > act[claim])) act[claim] = d; };
  for (const c of claims) touch(c.claim, normDate(c.reported));
  for (const n of notes) touch(n.claim, normStamp(n.written).slice(0, 10));
  for (const p of payments) touch(p.claim, normDate(p.date));
  const updAct = db.prepare(`UPDATE claims SET last_activity = ? WHERE claim = ?`);
  for (const [cid, d] of Object.entries(act)) updAct.run(d, cid);

  // ---- reconstructed history (oldest first, appended in order) ----
  const insH = db.prepare(`INSERT INTO history (claim, at, user_id, field, from_val, to_val) VALUES (?,?,?,?,?,?)`);
  const fmt = cents => (cents < 0 ? '-' : '') + '$' + (Math.abs(cents) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  for (const c of claims) {
    const cid = c.claim;
    const opener = openedBy[cid] || c.adjuster || 'vashby';
    insH.run(cid, normDate(c.reported), opener, 'status', '', 'new');
    if (c.adjuster) insH.run(cid, normDate(c.reported), opener, 'adjusterId', '', c.adjuster);
  }
  for (const p of payments) {
    const amt = moneyToCents(p.amount, p.unit);
    let to;
    if (p.status === 'VOID') to = `${p.payment} stopped, ${fmt(amt)} to ${p.payee}`;
    else if (p.status === 'HELD') to = `${p.payment} waiting for a second signature, ${fmt(amt)} to ${p.payee}`;
    else if (amt < 0) to = `${p.payment} recovered ${fmt(-amt)} from ${p.payee}`;
    else to = `${p.payment} paid ${fmt(amt)} to ${p.payee}`;
    insH.run(p.claim, normDate(p.date), p.entered_by, 'payment', '', to);
  }
  for (const c of claims) {
    if (c.closed) {
      insH.run(c.claim, normDate(c.closed), c.adjuster || openedBy[c.claim] || 'vashby', 'status', 'decided', 'closed');
    }
  }

  // ---- data exceptions recorded at import (also written up in DATA.md) ----
  const polBy = Object.fromEntries(policies.map(p => [p.policy, p]));
  for (const c of claims) {
    const p = polBy[c.policy];
    const covers = new Set(p.covers.trim().split(/\s+/));
    const ld = normDate(c.loss_date), s = normDate(p.start), e = normDate(p.end);
    const inPeriod = ld >= s && (!e || ld <= e);
    const kindOk = covers.has(c.loss);
    if (!inPeriod || !kindOk) {
      const why = !inPeriod
        ? `loss ${ld} is outside policy ${p.policy} (${s} to ${e || 'running'})`
        : `loss ${c.loss} is not in the covers of policy ${p.policy} (${p.covers.trim()})`;
      exceptions.push({ kind: 'uncovered-claim', ref: c.claim, detail: `Claim ${c.claim}: ${why}. Shown as not covered with the reason spelled out; the record is kept as it stands.` });
    }
  }
  // net paid over policy limit
  const net = {};
  for (const p of payments) {
    if (p.status !== 'ISSUED') continue;
    net[p.claim] = (net[p.claim] || 0) + moneyToCents(p.amount, p.unit);
  }
  for (const c of claims) {
    const p = polBy[c.policy];
    const lim = moneyToCents(p.limit_usd, 'USD');
    if ((net[c.claim] || 0) > lim) {
      exceptions.push({ kind: 'over-policy-limit', ref: c.claim, detail: `Claim ${c.claim}: ${fmt(net[c.claim])} went out against a limit of ${fmt(lim)} — ${fmt(net[c.claim] - lim)} over. Left as it happened; flagged on the claim. New money is capped at the limit.` });
    }
  }
  // closed claims still carrying a reserve
  for (const c of claims) {
    const res = moneyToCents(c.reserve, c.unit) || 0;
    if (c.status === 'CLOSED' && res !== 0) {
      exceptions.push({ kind: 'reserve-on-closed', ref: c.claim, detail: `Claim ${c.claim}: closed with ${fmt(res)} still set aside. Kept as found (it never counts as set aside in the report, which only counts open claims) and flagged on the claim.` });
    }
  }
  // claims held by someone who has left
  const leftPeople = new Set(people.filter(p => p.left).map(p => p.login));
  for (const c of claims) {
    if (c.adjuster && leftPeople.has(c.adjuster) && c.status !== 'closed') {
      exceptions.push({ kind: 'with-former-staff', ref: c.claim, detail: `Claim ${c.claim}: still with ${c.adjuster}, who left on ${people.find(p => p.login === c.adjuster).left}. Kept assigned as found; supervisors see these on their morning list to move.` });
    }
  }
  // double entries the old program voided and re-issued
  const twin = {};
  for (const p of payments) {
    const k = `${p.claim}|${moneyToCents(p.amount, p.unit)}|${p.payee}`;
    (twin[k] = twin[k] || []).push(p);
  }
  for (const [k, group] of Object.entries(twin)) {
    if (group.length > 1 && group.some(g => g.status === 'VOID') && group.some(g => g.status === 'ISSUED')) {
      const v = group.find(g => g.status === 'VOID');
      exceptions.push({ kind: 'voided-and-reissued', ref: v.payment, detail: `Payment ${v.payment} on claim ${v.claim} was voided in the old program and re-issued as ${group.find(g => g.status === 'ISSUED').payment}. Only the issued one went out. Kept both rows.` });
    }
  }

  const insE = db.prepare(`INSERT INTO exceptions (kind, ref, detail) VALUES (?,?,?)`);
  const order = { 'orphan-payment': 0, 'uncovered-claim': 1, 'over-policy-limit': 2, 'reserve-on-closed': 3, 'with-former-staff': 4, 'voided-and-reissued': 5 };
  exceptions.sort((a, b) => (order[a.kind] - order[b.kind]) || (a.ref < b.ref ? -1 : 1));
  for (const e of exceptions) insE.run(e.kind, e.ref, e.detail);

  db.exec('COMMIT');
  db.exec('PRAGMA synchronous = NORMAL');
  return db;
}

module.exports = { buildDatabase };

if (require.main === module) {
  const out = process.argv[2] || path.join(__dirname, '..', 'data', 'app.db');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  for (const f of ['app.db', 'app.db-wal', 'app.db-shm']) {
    try { fs.unlinkSync(path.join(path.dirname(out), f)); } catch {}
  }
  const t0 = Date.now();
  const db = buildDatabase(out);
  const n = db.prepare('SELECT (SELECT count(*) FROM claims) c, (SELECT count(*) FROM payments) p, (SELECT count(*) FROM notes) n, (SELECT count(*) FROM exceptions) e').get();
  console.log(`built ${out} in ${Date.now() - t0}ms`, n);
  db.close();
}
