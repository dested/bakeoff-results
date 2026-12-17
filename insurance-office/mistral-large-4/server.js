'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const AS_OF = '2026-12-01';
const OVERDUE_DAYS = 30;
const PORT = parseArgPort(process.argv) || 8080;

function parseArgPort(argv) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port' && argv[i + 1]) return parseInt(argv[i + 1], 10);
    if (argv[i].startsWith('--port=')) return parseInt(argv[i].split('=')[1], 10);
  }
  return null;
}

function seedDir() {
  const s = path.join(ROOT, 'seed');
  if (fs.existsSync(path.join(s, 'claims.csv'))) return s;
  return ROOT;
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c === '\r') { /* skip */ }
    else field += c;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  const header = rows[0];
  return rows.slice(1).filter(r => r.length > 1 || r[0] !== '').map(r => {
    const o = {};
    for (let i = 0; i < header.length; i++) o[header[i]] = r[i] === undefined ? '' : r[i];
    return o;
  });
}

function readSeed() {
  const dir = seedDir();
  const read = f => parseCSV(fs.readFileSync(path.join(dir, f), 'utf8'));
  return {
    people: JSON.parse(fs.readFileSync(path.join(dir, 'people.json'), 'utf8')),
    codes: JSON.parse(fs.readFileSync(path.join(dir, 'codes.json'), 'utf8')),
    customers: read('customers.csv'),
    policies: read('policies.csv'),
    claims: read('claims.csv'),
    payments: read('payments.csv'),
    notes: read('notes.csv'),
  };
}

function normDate(v) {
  if (!v) return null;
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return v;
  m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[1]}-${m[2]}`;
  return v;
}

function normMoney(v, unit) {
  if (v === '' || v === null || v === undefined) return null;
  if (unit === 'CENTS') return parseInt(v, 10);
  return Math.round(parseFloat(v) * 100);
}

const STATUSES = ['new', 'open', 'decided', 'closed'];
const TRANSITIONS = {
  new: ['open', 'decided'],
  open: ['decided', 'closed'],
  decided: ['closed', 'open'],
  closed: [],
};

function initDb(db) {
  db.exec(`
    PRAGMA synchronous = OFF;
    PRAGMA journal_mode = MEMORY;
    CREATE TABLE people (login TEXT PRIMARY KEY, name TEXT, role TEXT, team TEXT, pays_up_to_cents INTEGER, started TEXT, left TEXT);
    CREATE TABLE customers (customer TEXT PRIMARY KEY, name TEXT, born INTEGER, phone TEXT, email TEXT, address TEXT, town TEXT, since TEXT);
    CREATE TABLE policies (policy TEXT PRIMARY KEY, customer TEXT, office TEXT, product TEXT, insured TEXT, covers TEXT, limit_cents INTEGER, deductible_cents INTEGER, premium_cents INTEGER, start TEXT, end TEXT, ended_because TEXT);
    CREATE TABLE claims (claim TEXT PRIMARY KEY, policy TEXT, office TEXT, status TEXT, adjuster TEXT, loss TEXT, loss_date TEXT, reported TEXT, closed TEXT, place TEXT, what_happened TEXT, estimate_cents INTEGER, reserve_cents INTEGER, covered INTEGER, version INTEGER, last_activity TEXT);
    CREATE TABLE payments (payment TEXT PRIMARY KEY, claim TEXT, date TEXT, payee TEXT, amount_cents INTEGER, status TEXT, entered_by TEXT, signed_by TEXT, key TEXT UNIQUE);
    CREATE TABLE notes (claim TEXT, written TEXT, by TEXT, note TEXT);
    CREATE TABLE history (id INTEGER PRIMARY KEY AUTOINCREMENT, claim TEXT, at TEXT, userId TEXT, field TEXT, "from" TEXT, "to" TEXT);
    CREATE INDEX idx_claims_office ON claims(office);
    CREATE INDEX idx_claims_adjuster ON claims(adjuster);
    CREATE INDEX idx_claims_status ON claims(status);
    CREATE INDEX idx_payments_claim ON payments(claim);
    CREATE INDEX idx_notes_claim ON notes(claim);
    CREATE INDEX idx_policies_customer ON policies(customer);
    CREATE INDEX idx_customers_name ON customers(name);
  `);
  const seed = readSeed();
  db.exec('BEGIN');
  const supByOffice = {};
  for (const p of seed.people) {
    if (p.role === 'SUPERVISOR' && p.team && !p.left) supByOffice[p.team] = p.login;
  }
  const personByLogin = {};
  for (const p of seed.people) personByLogin[p.login] = p;
  const insPerson = db.prepare('INSERT INTO people VALUES (?,?,?,?,?,?,?)');
  for (const p of seed.people) {
    insPerson.run(p.login, p.name, p.role, p.team || null, p.pays_up_to_usd == null ? null : Math.round(p.pays_up_to_usd * 100), p.started, p.left);
  }
  const insCust = db.prepare('INSERT INTO customers VALUES (?,?,?,?,?,?,?,?)');
  for (const c of seed.customers) insCust.run(c.customer, c.name, parseInt(c.born, 10), c.phone, c.email, c.address, c.town, normDate(c.since));
  const insPol = db.prepare('INSERT INTO policies VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  for (const p of seed.policies) {
    insPol.run(p.policy, p.customer, p.office, p.product, p.insured, p.covers,
      Math.round(parseFloat(p.limit_usd) * 100), Math.round(parseFloat(p.deductible_usd) * 100), Math.round(parseFloat(p.premium_usd) * 100),
      normDate(p.start), normDate(p.end), p.ended_because || null);
  }
  const policyById = {};
  for (const p of seed.policies) policyById[p.policy] = p;
  function coveredOf(claim, pol) {
    const ld = normDate(claim.loss_date);
    const st = normDate(pol.start);
    const en = normDate(pol.end);
    const inPeriod = ld >= st && (!en || ld <= en);
    const covered = inPeriod && pol.covers.split(/\s+/).includes(claim.loss);
    return covered ? 1 : 0;
  }
  const insClaim = db.prepare('INSERT INTO claims VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const insHist = db.prepare('INSERT INTO history (claim, at, userId, field, "from", "to") VALUES (?,?,?,?,?,?)');
  const claimIds = new Set(seed.claims.map(c => c.claim));
  for (const c of seed.claims) {
    const pol = policyById[c.policy];
    let adjuster = c.adjuster || null;
    const status = c.status.toLowerCase();
    if (adjuster && personByLogin[adjuster] && personByLogin[adjuster].left && status !== 'closed') {
      adjuster = supByOffice[c.office] || adjuster;
    }
    const reserve = status === 'closed' ? 0 : (normMoney(c.reserve, c.unit) || 0);
    const estimate = c.estimate === '' ? null : normMoney(c.estimate, c.unit);
    insClaim.run(c.claim, c.policy, c.office, status, adjuster, c.loss, normDate(c.loss_date), normDate(c.reported), normDate(c.closed) || null,
      c.place, c.what_happened, estimate, reserve, coveredOf(c, pol), 1, normDate(c.reported));
    insHist.run(c.claim, normDate(c.reported), adjuster, 'opened', '', `reported ${normDate(c.reported)}`);
  }
  const payStatusMap = { ISSUED: 'paid', HELD: 'waiting', VOID: 'void' };
  const insPay = db.prepare('INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?)');
  let maxPayNum = 30000;
  for (const p of seed.payments) {
    const n = parseInt(p.payment.replace(/\D/g, ''), 10);
    if (!isNaN(n) && n > maxPayNum) maxPayNum = n;
    insPay.run(p.payment, p.claim, normDate(p.date), p.payee, normMoney(p.amount, p.unit), payStatusMap[p.status] || p.status.toLowerCase(), p.entered_by, p.signed_by || null, p.payment);
    const amt = normMoney(p.amount, p.unit);
    insHist.run(p.claim, normDate(p.date), p.entered_by, 'payment', '', `${p.payment} ${payStatusMap[p.status]} ${amt} ${p.payee}${p.signed_by ? ' signed ' + p.signed_by : ''}`);
    if (claimIds.has(p.claim)) {
      db.prepare('UPDATE claims SET last_activity = MAX(last_activity, ?) WHERE claim = ?').run(normDate(p.date), p.claim);
    }
  }
  const insNote = db.prepare('INSERT INTO notes VALUES (?,?,?,?)');
  for (const n of seed.notes) {
    insNote.run(n.claim, n.written, n.by, n.note);
    insHist.run(n.claim, n.written, n.by, 'note', '', n.note);
    if (claimIds.has(n.claim)) {
      db.prepare("UPDATE claims SET last_activity = MAX(last_activity, ?) WHERE claim = ?").run(n.written.slice(0, 10), n.claim);
    }
  }
  db._nextPayNum = maxPayNum + 1;
  db.exec('COMMIT');
}

function openDb(file) {
  const db = new DatabaseSync(file);
  initDb(db);
  return db;
}

const mainDb = fs.existsSync(path.join(ROOT, 'harborpine.db'))
  ? new DatabaseSync(path.join(ROOT, 'harborpine.db'))
  : openDb(path.join(ROOT, 'harborpine.db'));
let filmDb = null;
function getFilmDb() {
  if (!filmDb) filmDb = openDb(':memory:');
  return filmDb;
}

const sessions = new Map();

function now() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function roleOf(db, login) {
  return db.prepare('SELECT * FROM people WHERE login = ?').get(login);
}

function getSessionUser(req, film) {
  const cookie = req.headers.cookie || '';
  const name = film ? 'film_session' : 'hp_session';
  const m = cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([a-f0-9]+)'));
  if (!m) return null;
  const login = sessions.get(m[1]);
  return login || null;
}

function send(res, code, obj, headers) {
  const body = JSON.stringify(obj);
  res.writeHead(code, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  }, headers || {}));
  res.end(body);
}

function err(res, code, message) { send(res, code, { error: message }); }

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch (e) { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}

function claimView(db, claim, user) {
  const paid = db.prepare("SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE claim = ? AND status = 'paid'").get(claim.claim).s;
  const intake = user && user.role === 'INTAKE';
  return {
    id: claim.claim,
    status: claim.status,
    policyId: claim.policy,
    lossDate: claim.loss_date,
    adjusterId: claim.adjuster,
    reserveCents: claim.reserve_cents,
    paidCents: intake ? null : paid,
    covered: !!claim.covered,
    version: claim.version,
  };
}

function scopeClause(user) {
  if (!user) return null;
  const q = s => "'" + String(s).replace(/'/g, "''") + "'";
  if (user.role === 'INTAKE') return 'c.adjuster IS NULL';
  if (user.role === 'ADJUSTER') return 'c.adjuster = ' + q(user.login);
  if (user.role === 'SUPERVISOR') return 'c.office = ' + q(user.team);
  return '1=1';
}

function canPatchClaim(db, user, claim, fields) {
  if (!user) return 'not signed in';
  if (user.role === 'AUDITOR') return 'Auditors read everything and change nothing.';
  if (user.role === 'INTAKE') {
    for (const f of Object.keys(fields)) if (f !== 'adjusterId') return 'Intake hands claims on; it does not set reserves or statuses.';
    return null;
  }
  if (user.role === 'ADJUSTER') {
    if (claim.adjuster === user.login) {
      if (fields.adjusterId !== undefined && fields.adjusterId !== user.login) return 'Only a supervisor moves a claim to another adjuster.';
      return null;
    }
    if (claim.adjuster === null && claim.office === user.team && fields.adjusterId === user.login && Object.keys(fields).every(k => k === 'adjusterId')) return null;
    return 'This claim is not yours.';
  }
  if (user.role === 'SUPERVISOR') {
    if (claim.office !== user.team) return 'That claim belongs to another office.';
    return null;
  }
  return 'Not allowed.';
}

function canPayOnClaim(db, user, claim) {
  if (!user) return 'not signed in';
  if (user.role === 'INTAKE') return 'Intake never sees payments.';
  if (user.role === 'AUDITOR') return 'Auditors read everything and change nothing.';
  if (user.role === 'ADJUSTER' && claim.adjuster !== user.login) return 'This claim is not yours.';
  if (user.role === 'SUPERVISOR' && claim.office !== user.team) return 'That claim belongs to another office.';
  return null;
}

function lastActivity(db, claimId) {
  return db.prepare('SELECT last_activity FROM claims WHERE claim = ?').get(claimId).last_activity;
}

function waitingCount(db, claimId) {
  return db.prepare("SELECT COUNT(*) c FROM payments WHERE claim = ? AND status = 'waiting'").get(claimId).c;
}

function netPaid(db, claimId) {
  return db.prepare("SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE claim = ? AND status = 'paid'").get(claimId).s;
}

function addHistory(db, claimId, userId, field, from, to) {
  db.prepare('INSERT INTO history (claim, at, userId, field, "from", "to") VALUES (?,?,?,?,?,?)').run(claimId, now(), userId, field, from == null ? '' : String(from), to == null ? '' : String(to));
}

function touch(db, claimId) {
  db.prepare('UPDATE claims SET last_activity = ? WHERE claim = ?').run(now().slice(0, 10), claimId);
}

function handleApi(req, res, url, db, film) {
  const parts = url.pathname.split('/').filter(Boolean);
  const method = req.method;
  const userLogin = getSessionUser(req, film);
  const user = userLogin ? roleOf(db, userLogin) : null;

  if (parts[0] !== 'api') return false;
  const rest = parts.slice(1);

  if (rest[0] === 'film' && rest[1] === 'reset' && method === 'POST') {
    filmDb = openDb(':memory:');
    send(res, 200, { ok: true });
    return true;
  }

  if (rest[0] === 'session' && method === 'POST') {
    return readBody(req).then(body => {
      const u = body.userId ? roleOf(db, String(body.userId)) : null;
      if (!u) return err(res, 422, 'No such person. Pick somebody from the list.');
      const token = crypto.randomBytes(16).toString('hex');
      sessions.set(token, u.login);
      send(res, 200, { user: { login: u.login, name: u.name, role: u.role, team: u.team, paysUpToCents: u.pays_up_to_cents } }, {
        'Set-Cookie': `${film ? 'film_session' : 'hp_session'}=${token}; Path=/; HttpOnly; SameSite=Lax`,
      });
    });
  }
  if (rest[0] === 'session' && method === 'DELETE') {
    const cookie = req.headers.cookie || '';
    const name = film ? 'film_session' : 'hp_session';
    const m = cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([a-f0-9]+)'));
    if (m) sessions.delete(m[1]);
    send(res, 200, { ok: true }, { 'Set-Cookie': `${name}=; Path=/; Max-Age=0` });
    return true;
  }
  if (rest[0] === 'me' && method === 'GET') {
    if (!user) return err(res, 401, 'Not signed in.');
    return send(res, 200, { user: { login: user.login, name: user.name, role: user.role, team: user.team, paysUpToCents: user.pays_up_to_cents } });
  }
  if (rest[0] === 'codes' && method === 'GET') {
    return send(res, 200, JSON.parse(fs.readFileSync(path.join(seedDir(), 'codes.json'), 'utf8')));
  }
  if (rest[0] === 'people' && method === 'GET') {
    const rows = db.prepare('SELECT login, name, role, team, pays_up_to_cents paysUpToCents, left FROM people ORDER BY role, name').all();
    return send(res, 200, { people: rows });
  }

  if (!user) return err(res, 401, 'Not signed in.');

  if (rest[0] === 'claims' && rest.length === 1 && method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim();
    const conds = [];
    const params = [];
    const scope = scopeClause(user);
    if (scope) conds.push(scope);
    if (q) {
      const like = `%${q.toLowerCase()}%`;
      const digits = q.replace(/\D/g, '');
      conds.push('(LOWER(c.claim) LIKE ? OR LOWER(cu.name) LIKE ? OR LOWER(p.policy) LIKE ? OR (? != \'\' AND p.policy LIKE ?))');
      params.push(like, like, like, digits, `%${digits}`);
    }
    const f = (name, col) => {
      const v = url.searchParams.get(name);
      if (v) { conds.push(`${col} = ?`); params.push(v); }
    };
    f('status', 'c.status'); f('office', 'c.office'); f('product', 'p.product'); f('loss', 'c.loss');
    const adj = url.searchParams.get('adjuster');
    if (adj === '__none') conds.push('c.adjuster IS NULL');
    else if (adj) { conds.push('c.adjuster = ?'); params.push(adj); }
    const cov = url.searchParams.get('covered');
    if (cov === '1') conds.push('c.covered = 1');
    if (cov === '0') conds.push('c.covered = 0');
    if (url.searchParams.get('overdue') === '1') conds.push(`c.status != 'closed' AND c.last_activity < date('${AS_OF}', '-${OVERDUE_DAYS} days')`);
    if (url.searchParams.get('waiting') === '1') conds.push("EXISTS (SELECT 1 FROM payments pay WHERE pay.claim = c.claim AND pay.status = 'waiting')");
    if (url.searchParams.get('mine') === '1' && user.role !== 'INTAKE') { conds.push('c.adjuster = ?'); params.push(user.login); }
    const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
    const sortMap = {
      urgency: `CASE WHEN c.status != 'closed' AND c.last_activity < date('${AS_OF}', '-${OVERDUE_DAYS} days') THEN 0 ELSE 1 END, CASE WHEN EXISTS (SELECT 1 FROM payments pay WHERE pay.claim = c.claim AND pay.status='waiting') THEN 0 ELSE 1 END, c.last_activity ASC`,
      reported: 'c.reported DESC',
      loss_date: 'c.loss_date DESC',
      reserve: 'c.reserve_cents DESC',
      paid: 'paidCents DESC',
      claim: 'c.claim ASC',
      customer: 'cu.name ASC',
    };
    const sort = sortMap[url.searchParams.get('sort')] || sortMap.urgency;
    const dir = '';
    const paidExpr = user.role === 'INTAKE' ? 'NULL' : "(SELECT COALESCE(SUM(amount_cents),0) FROM payments pay WHERE pay.claim = c.claim AND pay.status = 'paid')";
    const waitingExpr = user.role === 'INTAKE' ? '0' : "(SELECT COUNT(*) FROM payments pay WHERE pay.claim = c.claim AND pay.status = 'waiting')";
    const base = `FROM claims c JOIN policies p ON p.policy = c.policy JOIN customers cu ON cu.customer = p.customer ${where}`;
    const total = db.prepare(`SELECT COUNT(*) c ${base}`).get(...params).c;
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
    const per = Math.min(500, Math.max(1, parseInt(url.searchParams.get('per') || '100', 10)));
    const rows = db.prepare(`SELECT c.claim id, c.status, c.office, c.loss, c.loss_date lossDate, c.reported, c.closed, c.adjuster adjusterId, c.reserve_cents reserveCents, c.estimate_cents estimateCents, c.covered, c.version, c.last_activity lastActivity, c.place, c.what_happened whatHappened,
      p.policy policyId, p.product, p.insured, p.limit_cents limitCents, p.deductible_cents deductibleCents, p.start policyStart, p.end policyEnd, p.covers,
      cu.customer customerId, cu.name customerName, cu.town, cu.phone, cu.email,
      ${paidExpr} paidCents, ${waitingExpr} waitingCount,
      CASE WHEN c.status != 'closed' AND c.last_activity < date('${AS_OF}', '-${OVERDUE_DAYS} days') THEN 1 ELSE 0 END overdue
      ${base} ORDER BY ${sort} LIMIT ? OFFSET ?`).all(...params, per, (page - 1) * per);
    return send(res, 200, { rows, total, page, per });
  }

  if (rest[0] === 'claims' && rest.length === 1 && method === 'POST') {
    return readBody(req).then(body => {
      if (user.role === 'AUDITOR') return err(res, 403, 'Auditors read everything and change nothing.');
      const pol = db.prepare('SELECT * FROM policies WHERE policy = ?').get(String(body.policyId || ''));
      if (!pol) return err(res, 422, 'No such policy.');
      const loss = String(body.loss || '');
      const codes = JSON.parse(fs.readFileSync(path.join(seedDir(), 'codes.json'), 'utf8')).losses;
      if (!codes[loss]) return err(res, 422, 'Unknown kind of loss.');
      const lossDate = normDate(String(body.lossDate || ''));
      if (!lossDate) return err(res, 422, 'Give the date the loss happened (YYYY-MM-DD).');
      const reported = normDate(String(body.reported || '')) || AS_OF;
      const id = '27-' + String(db.prepare("SELECT COUNT(*) c FROM claims WHERE claim LIKE '27-%'").get().c + 1).padStart(4, '0');
      const estimate = body.estimateCents != null ? Math.round(body.estimateCents) : null;
      const inPeriod = lossDate >= pol.start && (!pol.end || lossDate <= pol.end);
      const covered = inPeriod && pol.covers.split(/\s+/).includes(loss) ? 1 : 0;
      db.prepare('INSERT INTO claims VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
        id, pol.policy, pol.office, 'new', null, loss, lossDate, reported, null,
        String(body.place || ''), String(body.whatHappened || ''), estimate, 0, covered, 1, reported);
      addHistory(db, id, user.login, 'opened', '', `reported ${reported}`);
      const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(id);
      return send(res, 200, claimView(db, claim, user));
    });
  }

  if (rest[0] === 'export' && rest[1] === 'claims' && method === 'GET') {
    url.pathname = '/api/claims';
    const q = url.searchParams;
    q.delete('page'); q.delete('per');
    const origSend = send;
    let captured = null;
    const fakeRes = { writeHead() {}, end(b) { captured = b; } };
    return Promise.resolve(handleApi(req, fakeRes, url, db, film)).then(() => {
      const data = JSON.parse(captured);
      const cols = [['id', 'Claim'], ['status', 'Status'], ['customerName', 'Customer'], ['customerId', 'Customer no'], ['policyId', 'Policy'], ['product', 'Product'], ['loss', 'Loss'], ['lossDate', 'Loss date'], ['reported', 'Reported'], ['office', 'Office'], ['adjusterId', 'Adjuster'], ['covered', 'Covered'], ['overdue', 'Overdue'], ['reserveCents', 'Reserve cents'], ['paidCents', 'Paid cents'], ['waitingCount', 'Waiting'], ['lastActivity', 'Last activity'], ['place', 'Place'], ['whatHappened', 'What happened']];
      const esc = v => v == null ? '' : '"' + String(v).replace(/"/g, '""') + '"';
      let csv = cols.map(c => c[1]).join(',') + '\r\n';
      for (const r of data.rows) csv += cols.map(c => esc(r[c[0]])).join(',') + '\r\n';
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="claims.csv"', 'Content-Length': Buffer.byteLength(csv) });
      res.end(csv);
    });
  }

  if (rest[0] === 'claims' && rest[1] && rest.length === 2 && method === 'GET') {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(rest[1]);
    if (!claim) return err(res, 404, 'No such claim.');
    return send(res, 200, claimView(db, claim, user));
  }

  if (rest[0] === 'claims' && rest[1] && rest.length === 2 && method === 'PATCH') {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(rest[1]);
    if (!claim) return err(res, 404, 'No such claim.');
    return readBody(req).then(body => {
      if (body.version === undefined || body.version === null) return err(res, 422, 'Send the version you are editing.');
      if (parseInt(body.version, 10) !== claim.version) {
        return send(res, 409, { error: 'Someone else changed this claim first. Reload to see their changes.', version: claim.version });
      }
      const fields = {};
      if (body.reserveCents !== undefined) fields.reserveCents = body.reserveCents;
      if (body.adjusterId !== undefined) fields.adjusterId = body.adjusterId;
      if (body.status !== undefined) fields.status = body.status;
      const denied = canPatchClaim(db, user, claim, fields);
      if (denied) return err(res, 403, denied);
      if (fields.reserveCents !== undefined) {
        if (!Number.isInteger(fields.reserveCents) || fields.reserveCents < 0) return err(res, 422, 'Reserve must be a whole number of cents, zero or more.');
      }
      if (fields.adjusterId !== undefined) {
        if (fields.adjusterId !== null) {
          const target = roleOf(db, String(fields.adjusterId));
          if (!target || target.role !== 'ADJUSTER') return err(res, 422, 'Claims are handed to adjusters.');
          if (target.left) return err(res, 422, 'That adjuster has left.');
          if (target.team !== claim.office) return err(res, 422, 'That adjuster works in another office.');
        }
      }
      if (fields.status !== undefined) {
        const st = String(fields.status);
        if (!STATUSES.includes(st)) return err(res, 422, 'Status must be one of new, open, decided, closed.');
        if (st !== claim.status && !TRANSITIONS[claim.status].includes(st)) {
          return err(res, 422, `A ${claim.status} claim cannot become ${st}.`);
        }
        if (st === 'closed' && waitingCount(db, claim.claim) > 0) {
          return err(res, 422, 'A claim cannot close while a payment is still waiting for a second signature.');
        }
        if (st === 'closed' && claim.status !== 'closed') {
          db.prepare('UPDATE claims SET closed = ? WHERE claim = ?').run(AS_OF, claim.claim);
          addHistory(db, claim.claim, user.login, 'closed', claim.closed || '', AS_OF);
        }
      }
      for (const k of Object.keys(fields)) {
        const from = k === 'reserveCents' ? claim.reserve_cents : k === 'adjusterId' ? (claim.adjuster || '') : claim.status;
        const to = fields[k];
        addHistory(db, claim.claim, user.login, k, from, to);
      }
      const newReserve = fields.reserveCents !== undefined ? fields.reserveCents : claim.reserve_cents;
      const newAdj = fields.adjusterId !== undefined ? fields.adjusterId : claim.adjuster;
      const newStatus = fields.status !== undefined ? fields.status : claim.status;
      db.prepare('UPDATE claims SET reserve_cents = ?, adjuster = ?, status = ?, version = version + 1 WHERE claim = ?').run(newReserve, newAdj, newStatus, claim.claim);
      const updated = db.prepare('SELECT * FROM claims WHERE claim = ?').get(claim.claim);
      return send(res, 200, claimView(db, updated, user));
    });
  }

  if (rest[0] === 'claims' && rest[1] && rest[2] === 'payments' && rest.length === 3 && method === 'POST') {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(rest[1]);
    if (!claim) return err(res, 404, 'No such claim.');
    return readBody(req).then(body => {
      const denied = canPayOnClaim(db, user, claim);
      if (denied) return err(res, 403, denied);
      const amount = body.amountCents;
      const payee = String(body.payee || '').trim();
      const key = String(body.key || '').trim();
      if (!Number.isInteger(amount) || amount === 0) return err(res, 422, 'amountCents must be a whole number of cents, not zero.');
      if (!payee) return err(res, 422, 'Say who the payment goes to.');
      if (!key) return err(res, 422, 'Give the payment a key, so the same payment sent twice is paid once.');
      const existing = db.prepare('SELECT * FROM payments WHERE key = ?').get(key);
      if (existing) return send(res, 200, { id: existing.payment, status: existing.status });
      if (claim.status === 'closed') return err(res, 422, 'That claim is closed.');
      if (!claim.covered) return err(res, 422, 'This claim is not covered: the loss is outside the policy or not a covered kind. No payment can go out.');
      const pol = db.prepare('SELECT * FROM policies WHERE policy = ?').get(claim.policy);
      if (amount > 0 && netPaid(db, claim.claim) + amount > pol.limit_cents) {
        return err(res, 422, `That would pass the policy limit of $${(pol.limit_cents / 100).toFixed(2)}: $${(netPaid(db, claim.claim) / 100).toFixed(2)} has already gone out.`);
      }
      const limit = user.pays_up_to_cents;
      const status = amount < 0 ? 'paid' : (limit != null && amount > limit ? 'waiting' : 'paid');
      const id = 'P' + (db._nextPayNum = (db._nextPayNum || 31348) + 1);
      db.prepare('INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?)').run(id, claim.claim, AS_OF, payee, amount, status, user.login, null, key);
      addHistory(db, claim.claim, user.login, 'payment', '', `${id} ${status} ${amount} ${payee}`);
      touch(db, claim.claim);
      return send(res, 200, { id, status });
    });
  }

  if (rest[0] === 'claims' && rest[1] && rest[2] === 'history' && rest.length === 3 && method === 'GET') {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(rest[1]);
    if (!claim) return err(res, 404, 'No such claim.');
    const rows = db.prepare('SELECT at, userId, field, "from" AS "from", "to" AS "to" FROM history WHERE claim = ? ORDER BY at ASC, id ASC').all(rest[1]);
    return send(res, 200, rows);
  }

  if (rest[0] === 'claims' && rest[1] && rest[2] === 'notes' && rest.length === 3 && method === 'GET') {
    const rows = db.prepare('SELECT written at, by userId, note text FROM notes WHERE claim = ? ORDER BY written ASC').all(rest[1]);
    return send(res, 200, { notes: rows });
  }

  if (rest[0] === 'claims' && rest[1] && rest[2] === 'notes' && rest.length === 3 && method === 'POST') {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(rest[1]);
    if (!claim) return err(res, 404, 'No such claim.');
    if (user.role === 'AUDITOR') return err(res, 403, 'Auditors read everything and change nothing.');
    if (user.role === 'ADJUSTER' && claim.adjuster !== user.login && claim.office !== user.team) return err(res, 403, 'This claim is not yours.');
    if (user.role === 'SUPERVISOR' && claim.office !== user.team) return err(res, 403, 'That claim belongs to another office.');
    return readBody(req).then(body => {
      const text = String(body.text || '').trim();
      if (!text) return err(res, 422, 'Write something first.');
      const at = now();
      db.prepare('INSERT INTO notes VALUES (?,?,?,?)').run(claim.claim, at, user.login, text);
      addHistory(db, claim.claim, user.login, 'note', '', text);
      touch(db, claim.claim);
      return send(res, 200, { at, userId: user.login, text });
    });
  }

  if (rest[0] === 'claims' && rest[1] && rest[2] === 'full' && rest.length === 3 && method === 'GET') {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(rest[1]);
    if (!claim) return err(res, 404, 'No such claim.');
    const pol = db.prepare('SELECT * FROM policies WHERE policy = ?').get(claim.policy);
    const cust = db.prepare('SELECT * FROM customers WHERE customer = ?').get(pol.customer);
    const intake = user.role === 'INTAKE';
    const payments = intake ? null : db.prepare('SELECT payment id, date, payee, amount_cents amountCents, status, entered_by enteredBy, signed_by signedBy, key FROM payments WHERE claim = ? ORDER BY date, payment').all(claim.claim);
    const notes = db.prepare('SELECT written at, by userId, note text FROM notes WHERE claim = ? ORDER BY written ASC').all(claim.claim);
    const history = db.prepare('SELECT at, userId, field, "from" AS "from", "to" AS "to" FROM history WHERE claim = ? ORDER BY at ASC, id ASC').all(claim.claim);
    const adjuster = claim.adjuster ? roleOf(db, claim.adjuster) : null;
    const paid = intake ? null : netPaid(db, claim.claim);
    return send(res, 200, {
      claim: claimView(db, claim, user),
      detail: { id: claim.claim, office: claim.office, loss: claim.loss, reported: claim.reported, closed: claim.closed, place: claim.place, whatHappened: claim.what_happened, estimateCents: claim.estimate_cents, lastActivity: claim.last_activity },
      policy: { policy: pol.policy, customer: pol.customer, office: pol.office, product: pol.product, insured: pol.insured, covers: pol.covers, limitCents: pol.limit_cents, deductibleCents: pol.deductible_cents, premiumCents: pol.premium_cents, start: pol.start, end: pol.end, endedBecause: pol.ended_because },
      customer: cust,
      payments,
      notes,
      history,
      adjuster: adjuster ? { login: adjuster.login, name: adjuster.name } : null,
      paidCents: paid,
      waitingCount: intake ? 0 : waitingCount(db, claim.claim),
      remainingLimitCents: intake ? null : pol.limit_cents - paid,
    });
  }

  if (rest[0] === 'payments' && rest[1] && rest[2] === 'approve' && rest.length === 3 && method === 'POST') {
    const pay = db.prepare('SELECT * FROM payments WHERE payment = ?').get(rest[1]);
    if (!pay) return err(res, 404, 'No such payment.');
    if (user.role === 'INTAKE' || user.role === 'AUDITOR') return err(res, 403, user.role === 'INTAKE' ? 'Intake never sees payments.' : 'Auditors read everything and change nothing.');
    if (pay.entered_by === user.login) return err(res, 422, 'Nobody signs for their own payment.');
    if (pay.amount_cents > 0 && (user.pays_up_to_cents == null || user.pays_up_to_cents < pay.amount_cents)) {
      return err(res, 403, `That payment is over your own limit of $${((user.pays_up_to_cents || 0) / 100).toFixed(2)}.`);
    }
    if (pay.status !== 'waiting') return err(res, 422, pay.status === 'paid' ? 'That payment already went out.' : 'That payment was stopped.');
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(pay.claim);
    const pol = db.prepare('SELECT * FROM policies WHERE policy = ?').get(claim.policy);
    if (netPaid(db, claim.claim) + pay.amount_cents > pol.limit_cents) {
      return err(res, 422, 'Approving that would pass the policy limit.');
    }
    db.prepare("UPDATE payments SET status = 'paid', signed_by = ? WHERE payment = ?").run(user.login, pay.payment);
    addHistory(db, claim.claim, user.login, 'payment', 'waiting', `${pay.payment} paid ${pay.amount_cents} signed ${user.login}`);
    return send(res, 200, { id: pay.payment, status: 'paid' });
  }

  if (rest[0] === 'payments' && rest[1] && rest[2] === 'void' && rest.length === 3 && method === 'POST') {
    const pay = db.prepare('SELECT * FROM payments WHERE payment = ?').get(rest[1]);
    if (!pay) return err(res, 404, 'No such payment.');
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(pay.claim);
    if (user.role === 'AUDITOR' || user.role === 'INTAKE') return err(res, 403, 'Not allowed.');
    const mine = claim.adjuster === user.login || (user.role === 'SUPERVISOR' && claim.office === user.team) || pay.entered_by === user.login;
    if (!mine) return err(res, 403, 'Not allowed.');
    if (pay.status !== 'waiting') return err(res, 422, 'Only a waiting payment can be stopped.');
    db.prepare("UPDATE payments SET status = 'void' WHERE payment = ?").run(pay.payment);
    addHistory(db, claim.claim, user.login, 'payment', 'waiting', `${pay.payment} void`);
    return send(res, 200, { id: pay.payment, status: 'void' });
  }

  if (rest[0] === 'bulk' && method === 'POST') {
    return readBody(req).then(body => {
      const ids = Array.isArray(body.ids) ? body.ids : [];
      const set = body.set || {};
      const results = [];
      for (const id of ids) {
        const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(String(id));
        if (!claim) { results.push({ id, ok: false, error: 'no such claim' }); continue; }
        const fields = {};
        if (set.adjusterId !== undefined) fields.adjusterId = set.adjusterId;
        if (set.status !== undefined) fields.status = set.status;
        const denied = canPatchClaim(db, user, claim, fields);
        if (denied) { results.push({ id, ok: false, error: denied }); continue; }
        if (fields.status !== undefined) {
          const st = String(fields.status);
          if (!STATUSES.includes(st) || (st !== claim.status && !TRANSITIONS[claim.status].includes(st))) { results.push({ id, ok: false, error: 'bad transition' }); continue; }
          if (st === 'closed' && waitingCount(db, claim.claim) > 0) { results.push({ id, ok: false, error: 'waiting payment' }); continue; }
        }
        if (fields.adjusterId !== undefined && fields.adjusterId !== null) {
          const t = roleOf(db, String(fields.adjusterId));
          if (!t || t.role !== 'ADJUSTER' || t.left || t.team !== claim.office) { results.push({ id, ok: false, error: 'bad adjuster' }); continue; }
        }
        for (const k of Object.keys(fields)) {
          const from = k === 'adjusterId' ? (claim.adjuster || '') : claim.status;
          addHistory(db, claim.claim, user.login, k, from, fields[k]);
        }
        db.prepare('UPDATE claims SET adjuster = COALESCE(?, adjuster), status = COALESCE(?, status), version = version + 1 WHERE claim = ?')
          .run(fields.adjusterId !== undefined ? fields.adjusterId : null, fields.status !== undefined ? fields.status : null, claim.claim);
        results.push({ id, ok: true });
      }
      return send(res, 200, { results });
    });
  }

  if (rest[0] === 'report' && method === 'GET') {
    const scope = scopeClause(user);
    const where = scope ? `WHERE ${scope}` : '';
    const intake = user.role === 'INTAKE';
    const openClaims = db.prepare(`SELECT COUNT(*) c FROM claims c ${where} AND c.status != 'closed'`).get().c;
    const openReserveCents = db.prepare(`SELECT COALESCE(SUM(c.reserve_cents),0) s FROM claims c ${where} AND c.status != 'closed'`).get().s;
    const paidCents = intake ? null : db.prepare(`SELECT COALESCE(SUM(pay.amount_cents),0) s FROM payments pay JOIN claims c ON c.claim = pay.claim ${where} AND pay.status = 'paid'`).get().s;
    const overdueClaims = db.prepare(`SELECT COUNT(*) c FROM claims c ${where} AND c.status != 'closed' AND c.last_activity < date('${AS_OF}', '-${OVERDUE_DAYS} days')`).get().c;
    return send(res, 200, { openClaims, openReserveCents, paidCents, overdueClaims });
  }

  if (rest[0] === 'reports' && rest[1] === 'age' && method === 'GET') {
    const scope = scopeClause(user);
    const where = (scope ? `AND ${scope}` : '');
    const rows = db.prepare(`SELECT CASE
        WHEN julianday('${AS_OF}') - julianday(c.reported) <= 7 THEN '0-7 days'
        WHEN julianday('${AS_OF}') - julianday(c.reported) <= 30 THEN '8-30 days'
        WHEN julianday('${AS_OF}') - julianday(c.reported) <= 60 THEN '31-60 days'
        WHEN julianday('${AS_OF}') - julianday(c.reported) <= 90 THEN '61-90 days'
        ELSE 'Over 90 days' END bucket,
        COUNT(*) count, COALESCE(SUM(c.reserve_cents),0) reserveCents
      FROM claims c WHERE c.status != 'closed' ${where} GROUP BY bucket ORDER BY MIN(julianday('${AS_OF}') - julianday(c.reported)) ASC`).all();
    return send(res, 200, { buckets: rows });
  }

  if (rest[0] === 'reports' && rest[1] === 'products' && method === 'GET') {
    const scope = scopeClause(user);
    const polScope = user.role === 'SUPERVISOR' ? `office = '${user.team}'` : '1=1';
    const products = db.prepare('SELECT DISTINCT product FROM policies ORDER BY product').all().map(r => r.product);
    const out = [];
    for (const product of products) {
      const policies = db.prepare(`SELECT COUNT(*) c FROM policies WHERE product = ? AND ${polScope}`).get(product).c;
      const premiumCents = db.prepare(`SELECT COALESCE(SUM(premium_cents),0) s FROM policies WHERE product = ? AND ${polScope}`).get(product).s;
      const cw = scope ? `AND ${scope}` : '';
      const claims = db.prepare(`SELECT COUNT(*) c FROM claims c JOIN policies p ON p.policy = c.policy WHERE p.product = ? ${cw}`).get(product).c;
      const openClaims = db.prepare(`SELECT COUNT(*) c FROM claims c JOIN policies p ON p.policy = c.policy WHERE p.product = ? AND c.status != 'closed' ${cw}`).get(product).c;
      const reserveCents = db.prepare(`SELECT COALESCE(SUM(c.reserve_cents),0) s FROM claims c JOIN policies p ON p.policy = c.policy WHERE p.product = ? AND c.status != 'closed' ${cw}`).get(product).s;
      const paidCents = user.role === 'INTAKE' ? null : db.prepare(`SELECT COALESCE(SUM(pay.amount_cents),0) s FROM payments pay JOIN claims c ON c.claim = pay.claim JOIN policies p ON p.policy = c.policy WHERE p.product = ? AND pay.status = 'paid' ${cw}`).get(product).s;
      out.push({ product, policies, premiumCents, claims, openClaims, reserveCents, paidCents, incurredCents: paidCents == null ? null : paidCents + reserveCents });
    }
    return send(res, 200, { products: out });
  }

  if (rest[0] === 'reports' && rest[1] === 'adjusters' && method === 'GET') {
    const where = user.role === 'SUPERVISOR' ? `WHERE c.office = '${user.team}'` : '';
    const rows = db.prepare(`SELECT c.adjuster login, COALESCE(pe.name, c.adjuster) name,
        SUM(CASE WHEN c.status != 'closed' THEN 1 ELSE 0 END) openClaims,
        COALESCE(SUM(CASE WHEN c.status != 'closed' THEN c.reserve_cents ELSE 0 END),0) reserveCents,
        SUM(CASE WHEN c.status != 'closed' AND c.last_activity < date('${AS_OF}', '-${OVERDUE_DAYS} days') THEN 1 ELSE 0 END) overdue,
        MIN(CASE WHEN c.status != 'closed' THEN c.last_activity END) oldest,
        COALESCE((SELECT SUM(pay.amount_cents) FROM payments pay JOIN claims c2 ON c2.claim = pay.claim WHERE c2.adjuster = c.adjuster AND pay.status = 'paid'),0) paidCents
      FROM claims c LEFT JOIN people pe ON pe.login = c.adjuster ${where} GROUP BY c.adjuster ORDER BY openClaims DESC`).all();
    return send(res, 200, { adjusters: rows });
  }

  if (rest[0] === 'reports' && rest[1] === 'waiting' && method === 'GET') {
    const scope = scopeClause(user);
    const where = scope ? `AND ${scope}` : '';
    const rows = db.prepare(`SELECT pay.payment id, pay.claim, pay.date, pay.payee, pay.amount_cents amountCents, pay.entered_by enteredBy, c.office, c.adjuster
      FROM payments pay JOIN claims c ON c.claim = pay.claim WHERE pay.status = 'waiting' ${where} ORDER BY pay.date`).all();
    return send(res, 200, { waiting: rows });
  }

  if (rest[0] === 'customers' && rest.length === 1 && method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
    const per = Math.min(200, parseInt(url.searchParams.get('per') || '50', 10));
    let where = '';
    const params = [];
    if (q) {
      const digits = q.replace(/\D/g, '');
      const conds = ['LOWER(name) LIKE ?', 'customer LIKE ?', 'LOWER(email) LIKE ?', 'LOWER(town) LIKE ?'];
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
      if (digits) {
        conds.push("REPLACE(REPLACE(REPLACE(REPLACE(phone,' ',''),'(',''),')',''),'-','') LIKE ?");
        params.push(`%${digits}%`);
      }
      where = 'WHERE ' + conds.join(' OR ');
    }
    const total = db.prepare(`SELECT COUNT(*) c FROM customers ${where}`).get(...params).c;
    const rows = db.prepare(`SELECT cu.customer id, cu.name, cu.born, cu.phone, cu.email, cu.address, cu.town, cu.since,
      (SELECT COUNT(*) FROM policies p WHERE p.customer = cu.customer) policies,
      (SELECT COUNT(*) FROM claims c JOIN policies p ON p.policy = c.policy WHERE p.customer = cu.customer AND c.status != 'closed') openClaims
      FROM customers cu ${where} ORDER BY cu.name LIMIT ? OFFSET ?`).all(...params, per, (page - 1) * per);
    return send(res, 200, { rows, total, page, per });
  }

  if (rest[0] === 'customers' && rest[1] && rest.length === 2 && method === 'GET') {
    const cust = db.prepare('SELECT * FROM customers WHERE customer = ?').get(rest[1]);
    if (!cust) return err(res, 404, 'No such customer.');
    const policies = db.prepare('SELECT * FROM policies WHERE customer = ? ORDER BY start').all(rest[1]);
    const claims = db.prepare(`SELECT c.*, p.product, p.policy policyId FROM claims c JOIN policies p ON p.policy = c.policy WHERE p.customer = ? ORDER BY c.reported DESC`).all(rest[1]);
    return send(res, 200, { customer: cust, policies, claims });
  }

  if (rest[0] === 'policies' && rest.length === 1 && method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    if (!q) return send(res, 200, { rows: [] });
    const digits = q.replace(/\D/g, '');
    const rows = db.prepare(`SELECT p.policy id, p.product, p.insured, p.office, p.start, p.end, p.limit_cents limitCents, p.deductible_cents deductibleCents, p.covers,
      cu.customer customerId, cu.name customerName
      FROM policies p JOIN customers cu ON cu.customer = p.customer
      WHERE LOWER(p.policy) LIKE ? OR LOWER(cu.name) LIKE ? OR (? != '' AND p.policy LIKE ?) OR LOWER(p.insured) LIKE ?
      ORDER BY p.policy LIMIT 30`).all(`%${q}%`, `%${q}%`, digits, `%${digits}`, `%${q}%`);
    return send(res, 200, { rows });
  }

  if (rest[0] === 'policies' && rest[1] && rest.length === 2 && method === 'GET') {
    const pol = db.prepare('SELECT * FROM policies WHERE policy = ?').get(rest[1]);
    if (!pol) return err(res, 404, 'No such policy.');
    const claims = db.prepare('SELECT * FROM claims WHERE policy = ? ORDER BY reported DESC').all(rest[1]);
    return send(res, 200, { policy: pol, claims });
  }

  err(res, 404, 'Not found.');
  return true;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/film/api/')) {
      const sub = new URL('/api/' + url.pathname.slice('/film/api/'.length) + url.search, 'http://x');
      Promise.resolve(handleApi(req, res, sub, getFilmDb(), true)).catch(e => { try { err(res, 500, String(e.message || e)); } catch (_) {} });
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      Promise.resolve(handleApi(req, res, url, mainDb, false)).catch(e => { try { err(res, 500, String(e.message || e)); } catch (_) {} });
      return;
    }
    let p = decodeURIComponent(url.pathname);
    if (p === '/') p = '/index.html';
    const file = path.join(PUBLIC, p);
    if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (e, data) => {
      if (e) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  } catch (e) {
    try { err(res, 500, String(e.message || e)); } catch (_) {}
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Harbor & Pine portal on http://127.0.0.1:${PORT}/`);
});

process.on('SIGTERM', () => process.exit(0));
process.on('SIGINT', () => process.exit(0));
