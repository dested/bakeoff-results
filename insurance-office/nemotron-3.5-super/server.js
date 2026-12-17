import express from 'express';
import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { readFileSync, existsSync, mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { createServer } from 'node:http';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const AS_OF = '2026-12-01'; // morning the data was extracted; "today" anchors here
const seedDir = join(__dirname);
let port = 3000;
for (let i = 0; i < process.argv.length; i++) {
  if (process.argv[i] === '--port') port = Number(process.argv[i + 1]);
}
const dbPath = join(__dirname, 'data', 'claims.db');

// ---------- csv helpers ----------

function parseDate(s) {
  if (!s || !String(s).trim()) return null;
  s = String(s).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${String(Number(m[1])).padStart(2, '0')}-${String(Number(m[2])).padStart(2, '0')}`;
  return null;
}

function toCents(amount, unit) {
  const v = Number(amount);
  if (!Number.isFinite(v)) return null;
  return (unit || '').toUpperCase() === 'USD' ? Math.round(v * 100) : Math.round(v);
}

function readCsv(name) {
  const text = readFileSync(join(seedDir, name), 'utf8');
  const lines = text.split(/\r?\n/).filter(l => l.length > 0);
  const header = lines[0].split(',').map(h => h.trim());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const fields = []; let f = ''; let q = false;
    for (let k = 0; k < lines[i].length; k++) {
      const ch = lines[i][k];
      if (q) {
        if (ch === '"') {
          if (lines[i][k + 1] === '"') { f += '"'; k++; }
          else q = false;
        } else f += ch;
      } else {
        if (ch === '"') q = true;
        else if (ch === ',') { fields.push(f); f = ''; }
        else f += ch;
      }
    }
    fields.push(f);
    const row = {};
    for (let h = 0; h < header.length; h++) row[header[h]] = h < fields.length ? fields[h] : '';
    rows.push(row);
  }
  return rows;
}

// ---------- database ----------

function initDb() {
  if (existsSync(dbPath)) unlinkSync(dbPath);
  mkdirSync(join(__dirname, 'data'), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE people(login TEXT PRIMARY KEY, name TEXT, role TEXT, team TEXT, pays_up_to_usd INTEGER, started TEXT, left TEXT);
    CREATE TABLE customers(customer TEXT PRIMARY KEY, name TEXT, born INTEGER, phone TEXT, email TEXT, address TEXT, town TEXT, since TEXT);
    CREATE TABLE policies(policy TEXT PRIMARY KEY, customer TEXT, office TEXT, product TEXT, insured TEXT, covers TEXT, limit_usd INTEGER, deductible_usd INTEGER, premium_usd INTEGER, start TEXT, end TEXT, ended_because TEXT);
    CREATE TABLE claims(claim TEXT PRIMARY KEY, policy TEXT, office TEXT, status TEXT, adjuster TEXT, loss TEXT, loss_date TEXT, reported TEXT, closed TEXT, place TEXT, what_happened TEXT, estimate_cents INTEGER, reserve_cents INTEGER, version INTEGER DEFAULT 1);
    CREATE TABLE payments(payment TEXT PRIMARY KEY, claim TEXT, date TEXT, payee TEXT, amount_cents INTEGER, status TEXT, entered_by TEXT, signed_by TEXT, idem_key TEXT);
    CREATE TABLE notes(claim TEXT, written TEXT, by TEXT, note TEXT);
    CREATE TABLE history(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, claim_id TEXT, user_id TEXT, field TEXT, from_text TEXT, to_text TEXT);
  `);

  const ppl = JSON.parse(readFileSync(join(seedDir, 'people.json'), 'utf8'));
  const insPeople = db.prepare('INSERT INTO people VALUES (?,?,?,?,?,?,?)');
  for (const p of ppl) insPeople.run(p.login, p.name, p.role, p.team || null, p.pays_up_to_usd || null, p.started || null, p.left || null);

  const insCust = db.prepare('INSERT INTO customers VALUES (?,?,?,?,?,?,?,?)');
  for (const c of readCsv('customers.csv')) insCust.run(c.customer, c.name, c.born ? Number(c.born) : null, c.phone, c.email, c.address, c.town, c.since || null);

  const insPol = db.prepare('INSERT INTO policies VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  for (const p of readCsv('policies.csv')) insPol.run(p.policy, p.customer, p.office, p.product, p.insured, p.covers, p.limit_usd ? Number(p.limit_usd) : null, p.deductible_usd ? Number(p.deductible_usd) : null, p.premium_usd ? Number(p.premium_usd) : null, p.start || null, p.end || null, p.ended_because || null);

  const insClaim = db.prepare('INSERT INTO claims VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1)');
  for (const c of readCsv('claims.csv')) {
    insClaim.run(c.claim, c.policy, c.office, (c.status || '').toLowerCase(), c.adjuster || null, c.loss, parseDate(c.loss_date), parseDate(c.reported), c.closed ? parseDate(c.closed) : null, c.place, c.what_happened, c.estimate && c.estimate.trim() ? toCents(c.estimate, c.unit) : null, toCents(c.reserve, c.unit));
  }
  // wfenner left on 2026-08-14; open claims they carried are returned to the unassigned pool
  db.prepare("UPDATE claims SET adjuster = NULL WHERE adjuster = 'wfenner' AND status <> 'CLOSED'").run();

  const insPay = db.prepare('INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?)');
  for (const p of readCsv('payments.csv')) {
    const claimExists = db.prepare('SELECT 1 FROM claims WHERE claim = ?').get(p.claim);
    insPay.run(p.payment, claimExists ? p.claim : null, parseDate(p.date), p.payee, toCents(p.amount, p.unit), p.status, p.entered_by, p.signed_by || null, null);
  }
  // P30440 refers to claim 23-0062, which does not exist: kept as an unmatched row (see DATA.md)
  // P30429/P30430: the same payment (Quarry Road Construction, 2023-04-24, $1,248.23) entered twice,
  // once VOID and once ISSUED. Both rows are kept; the VOID line pays nothing, so the money counts once.

  const insNote = db.prepare('INSERT INTO notes VALUES (?,?,?,?)');
  for (const n of readCsv('notes.csv')) insNote.run(n.claim, n.written, n.by, n.note);

  db.exec(`CREATE INDEX idx_payments_claim ON payments(claim);
           CREATE INDEX idx_payments_idem ON payments(idem_key) WHERE idem_key IS NOT NULL;
           CREATE INDEX idx_notes_claim ON notes(claim);
           CREATE INDEX idx_history_claim ON history(claim_id);
           CREATE INDEX idx_claims_status ON claims(status);
           CREATE INDEX idx_claims_adjuster ON claims(adjuster);
           CREATE INDEX idx_claims_office ON claims(office);`);
  return db;
}

let db = initDb();

// ---------- sessions ----------
const sessions = new Map();
function sessLogin(req) {
  const sid = req.cookies?.sid;
  if (!sid) return null;
  const s = sessions.get(sid);
  if (!s) return null;
  s.at = Date.now();
  return s.login;
}
function requireAuth(req, res, next) {
  const login = sessLogin(req);
  if (!login) return res.status(401).json({ error: 'Sign in first.' });
  req.user = login;
  next();
}
function getUser(login) {
  return db.prepare('SELECT * FROM people WHERE login = ?').get(login);
}
function claimJson(c, u) {
  const covers = (c.covers || '').split(/\s+/);
  const covered = !!(c.loss_date && covers.includes(c.loss) && (!c.start || c.loss_date >= c.start) && (!c.end || c.loss_date <= c.end));
  const paid = u.role === 'INTAKE' ? null : db.prepare('SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE claim = ? AND status = ?').get(c.claim, 'ISSUED').s;
  const cust = db.prepare('SELECT cu.* FROM customers cu JOIN policies p ON p.customer = cu.customer WHERE p.policy = ?').get(c.policy);
  const adj = c.adjuster ? getUser(c.adjuster) : null;
  return {
    id: c.claim, status: c.status, policyId: c.policy, lossDate: c.loss_date, adjusterId: c.adjuster,
    reserveCents: c.reserve_cents, paidCents: paid, covered, version: c.version,
    customer: cust ? cust.name : null, customerId: cust ? cust.customer : null,
    office: c.office, loss: c.loss, reported: c.reported, closed: c.closed,
    place: c.place, whatHappened: c.what_happened, estimateCents: c.estimate_cents,
    limitUsd: c.limit_usd, deductibleUsd: c.deductible_usd,
    adjusterName: adj ? adj.name : '',
  };
}

function canWriteClaim(user, claim, u) {
  const r = u.role;
  if (r === 'AUDITOR') return false;
  if (r === 'SUPERVISOR') return claim.office === u.team;
  if (r === 'ADJUSTER') return claim.adjuster === user || (claim.adjuster == null && claim.office === u.team);
  if (r === 'INTAKE') return true;
  return false;
}

function canPayClaim(user, claim, u) {
  if (u.role === 'AUDITOR' || u.role === 'INTAKE') return false;
  if (u.role === 'SUPERVISOR') return claim.office === u.team;
  return claim.adjuster === user || (claim.adjuster == null && claim.office === u.team);
}

function money(cents) {
  if (cents == null) return '';
  const neg = cents < 0;
  const v = Math.abs(cents);
  return (neg ? '-' : '') + '$' + Math.floor(v / 100) + '.' + String(v % 100).padStart(2, '0');
}

function isOverdue(claimId, reported) {
  const lastNote = db.prepare("SELECT MAX(substr(written,1,10)) d FROM notes WHERE claim = ?").get(claimId).d;
  const lastPay = db.prepare("SELECT MAX(date) d FROM payments WHERE claim = ?").get(claimId).d;
  let last = reported || '';
  for (const d of [lastNote, lastPay]) if (d && d > last) last = d;
  if (!last) return false;
  return (Date.parse(AS_OF + 'T00:00:00Z') - Date.parse(last + 'T00:00:00Z')) / 86400000 > 30;
}

// ---------- app ----------
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use((req, res, next) => {
  req.cookies = {};
  const cookie = req.headers.cookie || '';
  for (const part of cookie.split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) req.cookies[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
  }
  next();
});
app.use(express.static(join(__dirname, 'public')));

// ---------- auth ----------
app.post('/api/session', (req, res) => {
  const { userId } = req.body || {};
  const u = getUser(userId);
  if (!u) return res.status(401).json({ error: 'No such person.' });
  const sid = 's_' + Date.now() + '_' + Math.random().toString(36).slice(2);
  sessions.set(sid, { login: userId, at: Date.now() });
  res.cookie('sid', sid, { httpOnly: true, sameSite: 'lax', path: '/' });
  res.json({ login: u.login, name: u.name, role: u.role, team: u.team, pays_up_to_usd: u.pays_up_to_usd });
});
app.post('/api/session/clear', (req, res) => {
  res.clearCookie('sid', { path: '/' });
  res.json({ ok: true });
});

// ---------- claims list ----------
app.get('/api/claims', requireAuth, (req, res) => {
  const u = getUser(req.user);
  const { q, status, office, adjuster, sort } = req.query;
  let sql = `SELECT c.claim, c.policy, c.office, c.status, c.adjuster, c.loss, c.loss_date,
                    c.reported, c.reserve_cents, c.version,
                    p.customer AS polCustomer, a.name AS adjName
             FROM claims c
             JOIN policies p ON p.policy = c.policy
             LEFT JOIN people a ON a.login = c.adjuster`;
  const scopes = []; const params = [];
  if (u.role === 'ADJUSTER') { scopes.push('c.adjuster = ?'); params.push(u.login); }
  else if (u.role === 'SUPERVISOR') { scopes.push('c.office = ?'); params.push(u.team); }
  else if (u.role === 'INTAKE') { /* intake sees everything: find any claim */ }
  if (q) { scopes.push('(c.claim LIKE ? OR p.policy LIKE ? OR c.place LIKE ?)'); const pat = `%${q}%`; params.push(pat, pat, pat); }
  if (status) { scopes.push('c.status = ?'); params.push(status); }
  if (office) { scopes.push('c.office = ?'); params.push(office); }
  if (adjuster) { scopes.push('c.adjuster = ?'); params.push(adjuster); }
  if (scopes.length) sql += ' WHERE ' + scopes.join(' AND ');
  let order = 'c.reported DESC';
  if (sort === 'reserve') order = 'c.reserve_cents DESC NULLS LAST, c.claim';
  else if (sort === 'age') order = 'c.reported ASC, c.claim';
  else if (sort === 'claim') order = 'c.claim';
  sql += ' ORDER BY ' + order;
  const rows = db.prepare(sql).all(params);
  const out = [];
  for (const c of rows) {
    const cust = db.prepare('SELECT name FROM customers WHERE customer = ?').get(c.polCustomer);
    const paid = db.prepare('SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE claim = ? AND status = ?').get(c.claim, 'ISSUED').s;
    out.push({
      id: c.claim, policyId: c.policy, customer: cust ? cust.name : '', customerId: c.polCustomer,
      office: c.office, status: c.status, adjusterId: c.adjuster, adjusterName: c.adjName || '',
      loss: c.loss, lossDate: c.loss_date, reported: c.reported,
      reserveCents: c.reserve_cents, version: c.version, paidCents: paid, overdue: isOverdue(c.claim, c.reported),
    });
  }
  res.json(out);
});

app.get('/api/claims/export', requireAuth, (req, res) => {
  // same filtering as the list; CSV of exactly what is on screen
  const u = getUser(req.user);
  const { q, status, office, adjuster, sort } = req.query;
  let sql = `SELECT c.claim, c.policy, p.customer, cu.name AS customer, c.office, c.status, c.adjuster, c.loss, c.loss_date, c.reported, c.reserve_cents
             FROM claims c JOIN policies p ON p.policy = c.policy JOIN customers cu ON cu.customer = p.customer`;
  const scopes = []; const params = [];
  if (u.role === 'ADJUSTER') { scopes.push('c.adjuster = ?'); params.push(u.login); }
  else if (u.role === 'SUPERVISOR') { scopes.push('c.office = ?'); params.push(u.team); }
  else if (u.role === 'INTAKE') { /* intake sees everything */ }
  if (q) { scopes.push('(c.claim LIKE ? OR p.policy LIKE ? OR cu.name LIKE ?)'); const pat = `%${q}%`; params.push(pat, pat, pat); }
  if (status) { scopes.push('c.status = ?'); params.push(status); }
  if (office) { scopes.push('c.office = ?'); params.push(office); }
  if (adjuster) { scopes.push('c.adjuster = ?'); params.push(adjuster); }
  if (scopes.length) sql += ' WHERE ' + scopes.join(' AND ');
  sql += ' ORDER BY c.claim';
  const rows = db.prepare(sql).all(params);
  const lines = ['claim,policy,customer,office,status,adjuster,loss,loss_date,reported,reserve_cents'];
  for (const r of rows) lines.push([r.claim, r.policy, r.customer, r.office, r.status, r.adjuster || '', r.loss, r.loss_date || '', r.reported || '', r.reserve_cents || 0].join(','));
  res.set('Content-Type', 'text/csv').set('Content-Disposition', 'attachment; filename=claims.csv').send(lines.join('\n'));
});

// ---------- claim detail ----------
app.get('/api/claims/:id', requireAuth, (req, res) => {
  const u = getUser(req.user);
  const c = db.prepare(`SELECT c.*, p.limit_usd, p.deductible_usd, p.covers, p.start, p.end
                        FROM claims c JOIN policies p ON p.policy = c.policy WHERE c.claim = ?`).get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Claim not found.' });
  res.json(claimJson(c, u));
});

app.patch('/api/claims/:id', requireAuth, (req, res) => {
  const u = getUser(req.user);
  const c = db.prepare('SELECT * FROM claims WHERE claim = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Claim not found.' });
  if (!canWriteClaim(req.user, c, u)) return res.status(403).json({ error: 'You are not allowed to change this claim.' });
  const { version, reserveCents, adjusterId, status } = req.body || {};
  if (version == null || Number(version) !== c.version) return res.status(409).json({ error: 'This claim has changed since you opened it. Reload and try again.' });
  const changes = [];
  if (reserveCents != null) {
    if (u.role === 'INTAKE') return res.status(403).json({ error: 'Intake cannot set reserves.' });
    const v = Number(reserveCents);
    if (!Number.isFinite(v) || v < 0) return res.status(422).json({ error: 'Reserve cannot be negative.' });
    if (v !== c.reserve_cents) { changes.push(['reserveCents', c.reserve_cents, v]); c.reserve_cents = v; }
  }
  if (adjusterId !== undefined && adjusterId !== c.adjuster) {
    if (adjusterId !== null) {
      const a = getUser(adjusterId);
      if (!a || a.role !== 'ADJUSTER') return res.status(422).json({ error: 'That is not an adjuster.' });
    }
    changes.push(['adjusterId', c.adjuster, adjusterId]); c.adjuster = adjusterId;
  }
  if (status !== undefined && status !== c.status) {
    if (!['new', 'open', 'decided', 'closed'].includes(status)) return res.status(422).json({ error: 'Unknown claim status.' });
    if (status === 'closed') {
      const held = db.prepare('SELECT 1 FROM payments WHERE claim = ? AND status = ? LIMIT 1').get(c.claim, 'HELD');
      if (held) return res.status(422).json({ error: "A claim can't close while a payment is still waiting for a second signature." });
    }
    changes.push(['status', c.status, status]); c.status = status;
    if (status === 'closed' && !c.closed) c.closed = AS_OF;
  }
  if (changes.length) {
    const now = new Date().toISOString();
    db.transaction(() => {
      db.prepare('UPDATE claims SET status = ?, adjuster = ?, reserve_cents = ?, version = version + 1 WHERE claim = ?').run(c.status, c.adjuster, c.reserve_cents, c.claim);
      for (const [field, from, to] of changes) {
        db.prepare('INSERT INTO history (at, claim_id, user_id, field, from_text, to_text) VALUES (?,?,?,?,?,?)').run(now, c.claim, req.user, field, from == null ? '' : String(from), to == null ? '' : String(to));
      }
    })();
  }
  const out = db.prepare('SELECT c.*, p.limit_usd, p.deductible_usd, p.covers, p.start, p.end FROM claims c JOIN policies p ON p.policy = c.policy WHERE c.claim = ?').get(c.claim);
  res.json(claimJson(out, u));
});

// ---------- payments ----------
app.get('/api/claims/:id/payments', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM payments WHERE claim = ? ORDER BY date, payment').all(req.params.id);
  res.json(rows.map(p => ({ id: p.payment, date: p.date, payee: p.payee, amountCents: p.amount_cents, status: p.status, enteredBy: p.entered_by, signedBy: p.signed_by })));
});

app.post('/api/claims/:id/payments', requireAuth, (req, res) => {
  const u = getUser(req.user);
  const c = db.prepare('SELECT * FROM claims WHERE claim = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Claim not found.' });
  if (!canPayClaim(req.user, c, u)) return res.status(403).json({ error: 'You are not allowed to pay on this claim.' });
  const { amountCents, payee, key } = req.body || {};
  if (amountCents == null || !payee || !payee.trim()) return res.status(422).json({ error: 'Amount and payee are required.' });
  const amount = Number(amountCents);
  if (!Number.isFinite(amount) || amount === 0) return res.status(422).json({ error: 'Enter a non-zero amount.' });
  if (key) {
    const existing = db.prepare('SELECT * FROM payments WHERE idem_key = ?').get(key);
    if (existing) return res.json({ id: existing.payment, status: existing.status });
  }
  const pol = db.prepare('SELECT * FROM policies WHERE policy = ?').get(c.policy);
  const limitCents = (pol.limit_usd || 0) * 100;
  const net = db.prepare('SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE claim = ? AND status = ?').get(c.claim, 'ISSUED').s;
  const ownLimit = (u.pays_up_to_usd || 0) * 100;
  let status = 'ISSUED';
  if (amount > ownLimit) status = 'HELD';
  if (status === 'ISSUED' && net + amount > limitCents) {
    return res.status(422).json({ error: `This payment would push the claim past its policy limit of $${pol.limit_usd}.` });
  }
  const id = 'P' + Date.now() + String(Math.floor(Math.random() * 1000)).padStart(3, '0');
  db.transaction(() => {
    db.prepare('INSERT INTO payments (payment, claim, date, payee, amount_cents, status, entered_by, signed_by, idem_key) VALUES (?,?,?,?,?,?,?,?,?)').run(id, c.claim, AS_OF, payee.trim(), amount, status, req.user, null, key || null);
    db.prepare('INSERT INTO history (at, claim_id, user_id, field, from_text, to_text) VALUES (?,?,?,?,?,?)').run(new Date().toISOString(), c.claim, req.user, 'payment', '', `${payee.trim()} ${money(amount)} (${status === 'HELD' ? 'waiting for a second signature' : 'paid'})`);
  })();
  res.json({ id, status: status === 'HELD' ? 'waiting' : 'paid' });
});

app.post('/api/payments/:id/approve', requireAuth, (req, res) => {
  const u = getUser(req.user);
  if (u.role !== 'SUPERVISOR') return res.status(403).json({ error: 'Only a supervisor can sign for a second signature.' });
  const p = db.prepare('SELECT * FROM payments WHERE payment = ?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Payment not found.' });
  if (p.status !== 'HELD') return res.status(422).json({ error: 'This payment is not waiting for a signature.' });
  if (p.entered_by === req.user) return res.status(422).json({ error: 'You cannot sign for your own payment.' });
  const c = db.prepare('SELECT * FROM claims WHERE claim = ?').get(p.claim);
  const pol = db.prepare('SELECT * FROM policies WHERE policy = ?').get(c.policy);
  const limitCents = (pol.limit_usd || 0) * 100;
  const net = db.prepare('SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE claim = ? AND status = ?').get(p.claim, 'ISSUED').s;
  if (net + p.amount_cents > limitCents) {
    return res.status(422).json({ error: `Approving this payment would push the claim past its policy limit of $${pol.limit_usd}.` });
  }
  db.transaction(() => {
    db.prepare('UPDATE payments SET status = ?, signed_by = ? WHERE payment = ?').run('ISSUED', req.user, p.payment);
    db.prepare('INSERT INTO history (at, claim_id, user_id, field, from_text, to_text) VALUES (?,?,?,?,?,?)').run(new Date().toISOString(), p.claim, req.user, 'payment', 'waiting for a second signature', `${p.payee} ${money(p.amount_cents)} approved`);
  })();
  res.json({ id: p.payment, status: 'paid' });
});

// ---------- notes ----------
app.get('/api/claims/:id/notes', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM notes WHERE claim = ? ORDER BY written').all(req.params.id);
  res.json(rows.map(n => ({ written: n.written, by: n.by, note: n.note })));
});
app.post('/api/claims/:id/notes', requireAuth, (req, res) => {
  const u = getUser(req.user);
  if (u.role === 'AUDITOR') return res.status(403).json({ error: 'Auditors change nothing.' });
  const c = db.prepare('SELECT 1 FROM claims WHERE claim = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Claim not found.' });
  const { note } = req.body || {};
  if (!note || !note.trim()) return res.status(422).json({ error: 'Write something before saving.' });
  const written = new Date().toISOString().replace('T', ' ').slice(0, 16);
  db.prepare('INSERT INTO notes (claim, written, by, note) VALUES (?,?,?,?)').run(req.params.id, written, req.user, note.trim());
  db.prepare('INSERT INTO history (at, claim_id, user_id, field, from_text, to_text) VALUES (?,?,?,?,?,?)').run(new Date().toISOString(), req.params.id, req.user, 'note', '', 'added a note');
  res.json({ ok: true });
});

// ---------- history ----------
app.get('/api/claims/:id/history', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM history WHERE claim_id = ? ORDER BY id').all(req.params.id);
  res.json(rows.map(h => ({ at: h.at, userId: h.user_id, field: h.field, from: h.from_text || null, to: h.to_text || null })));
});

// ---------- me / people ----------
app.get('/api/me', requireAuth, (req, res) => {
  const u = getUser(req.user);
  res.json({ login: u.login, name: u.name, role: u.role, team: u.team, pays_up_to_usd: u.pays_up_to_usd });
});
app.get('/api/people', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT login, name, role, team, pays_up_to_usd FROM people ORDER BY name').all();
  res.json(rows);
});

// ---------- report ----------
app.get('/api/report', requireAuth, (req, res) => {
  const u = getUser(req.user);
  let scope = '1=1'; const params = [];
  if (u.role === 'ADJUSTER') { scope = 'c.adjuster = ?'; params.push(u.login); }
  else if (u.role === 'SUPERVISOR') { scope = 'c.office = ?'; params.push(u.team); }
  else if (u.role === 'INTAKE') { scope = '1=0'; }
  const openClaims = db.prepare(`SELECT COUNT(*) n FROM claims c WHERE ${scope} AND status <> 'CLOSED'`).get(...params).n;
  const openReserve = db.prepare(`SELECT COALESCE(SUM(reserve_cents),0) s FROM claims c WHERE ${scope} AND status <> 'CLOSED'`).get(...params).s;
  const paid = db.prepare(`SELECT COALESCE(SUM(p.amount_cents),0) s FROM payments p JOIN claims c ON c.claim = p.claim WHERE ${scope} AND p.status = 'ISSUED'`).get(...params).s;
  let overdue = 0;
  const claims = db.prepare(`SELECT claim, reported FROM claims c WHERE ${scope} AND status <> 'CLOSED'`).all(...params);
  for (const c of claims) if (isOverdue(c.claim, c.reported)) overdue++;
  res.json({ openClaims, openReserveCents: openReserve, paidCents: paid, overdueClaims: overdue });
});

// ---------- film reset ----------
app.post('/api/__film_reset', (req, res) => {
  db.close();
  db = initDb();
  sessions.clear();
  res.json({ ok: true });
});

// ---------- 404 / spa ----------
app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint.' }));
app.use((req, res) => {
  if (req.url.startsWith('/api')) return res.status(404).json({ error: 'Unknown endpoint.' });
  res.sendFile(join(__dirname, 'public', 'index.html'));
});

const server = createServer(app).listen(port, () => console.log('listening on', port));
