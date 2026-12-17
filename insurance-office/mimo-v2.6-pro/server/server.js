'use strict';
/* Harbor & Pine claims portal — server. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const { buildDatabase } = require('../scripts/import.js');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const PUBLIC = path.join(ROOT, 'public');
const SEED_DIR = path.join(ROOT, 'seed');

/* The old report counted overdue work back from the day the extract ran. */
const AS_OF = '2026-12-01';
const AS_OF_MS = Date.parse(AS_OF + 'T00:00:00Z');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

/* ---------------------------------------------------------------- db setup */
function openMainDb() {
  const file = path.join(DATA_DIR, 'app.db');
  if (!fs.existsSync(file)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    buildDatabase(file).close();
    fs.writeFileSync(path.join(DATA_DIR, '.built-from'), SEED_DIR);
  }
  return new DatabaseSync(file);
}

const mainDb = openMainDb();

/* Film runs are clones: same data, thrown away when the page goes. */
const filmDbs = new Map(); // token -> { db, born }
function newFilmDb() {
  const token = crypto.randomBytes(12).toString('hex');
  const db = buildDatabase(':memory:');
  filmDbs.set(token, { db, born: Date.now() });
  return token;
}
setInterval(() => {
  for (const [t, f] of filmDbs) {
    if (Date.now() - f.born > 40 * 60 * 1000) { try { f.db.close(); } catch {} filmDbs.delete(t); }
  }
}, 60 * 1000).unref();

/* --------------------------------------------------------------- sessions */
const sessions = new Map(); // sid -> { login, film: token|null, at }
function getUser(login) {
  return mainDb.prepare('SELECT * FROM people WHERE login = ?').get(login);
}

function cookieParse(header) {
  const out = {};
  for (const part of (header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

/* ------------------------------------------------------------- json + http */
function send(res, code, body, headers = {}) {
  const data = body === undefined ? '' : (Buffer.isBuffer(body) ? body : (typeof body === 'string' ? body : JSON.stringify(body)));
  res.writeHead(code, Object.assign({ 'X-Content-Type-Options': 'nosniff' }, headers));
  res.end(data);
}
function sendJSON(res, code, obj) {
  send(res, code, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8' });
}
function fail(res, code, message) { sendJSON(res, code, { error: message }); }

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > 2 * 1024 * 1024) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}

/* ------------------------------------------------------------ claim shapes */
const PAID_STATUSES = new Set(['issued']);
function paidCentsOf(db, claimId) {
  const r = db.prepare(`SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE claim = ? AND status = 'issued'`).get(claimId);
  return r.s;
}
function committedCentsOf(db, claimId) {
  const r = db.prepare(`SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE claim = ? AND status IN ('issued','held')`).get(claimId);
  return r.s;
}

function coverageOf(db, claim) {
  const p = db.prepare('SELECT * FROM policies WHERE policy = ?').get(claim.policy);
  const covers = (p.covers || '').split(/\s+/).filter(Boolean);
  const inPeriod = claim.loss_date >= p.start && (!p.end || claim.loss_date <= p.end);
  const kindOk = covers.includes(claim.loss);
  return {
    covered: inPeriod && kindOk,
    reason: inPeriod && kindOk ? 'The policy was in force on the day of the loss and covers this kind of loss.'
      : !inPeriod ? `The policy ran from ${p.start} to ${p.end || 'today'}. The loss was on ${claim.loss_date}.`
      : `This policy does not cover this kind of loss. It covers ${covers.join(', ')}.`,
    inPeriod, kindOk, covers, policy: p,
  };
}

function apiClaim(db, claim, user) {
  const showMoney = user.role !== 'INTAKE';
  return {
    id: claim.claim,
    status: claim.status,
    policyId: claim.policy,
    lossDate: claim.loss_date,
    adjusterId: claim.adjuster,
    reserveCents: claim.reserve_cents,
    paidCents: showMoney ? paidCentsOf(db, claim.claim) : null,
    covered: coverageOf(db, claim).covered,
    version: claim.version,
  };
}

/* ------------------------------------------------------------------ rules */
function canSeePayments(user) { return user.role !== 'INTAKE'; }
function claimInScope(db, user, claim) {
  if (user.role === 'AUDITOR') return true;
  if (user.role === 'SUPERVISOR') return claim.office === user.team;
  if (user.role === 'ADJUSTER') return claim.adjuster === user.login;
  return true; // intake reads claims (but never payments)
}
function canWriteClaim(db, user, claim) {
  if (user.role === 'AUDITOR') return false;
  if (user.role === 'SUPERVISOR') return claim.office === user.team;
  if (user.role === 'ADJUSTER') return claim.adjuster === user.login;
  return true; // intake may hand claims on (adjusterId only), checked per field
}
function canPayOn(db, user, claim) {
  if (user.role !== 'ADJUSTER' && user.role !== 'SUPERVISOR') return false;
  return canWriteClaim(db, user, claim);
}

function logHistory(db, claimId, at, userId, field, from, to) {
  db.prepare('INSERT INTO history (claim, at, user_id, field, from_val, to_val) VALUES (?,?,?,?,?,?)')
    .run(claimId, at, userId, field, from == null ? '' : String(from), to == null ? '' : String(to));
}
function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/* =================================================================== API */
async function handleAPI(req, res, url, ctx) {
  const { db, user } = ctx;
  const seg = url.pathname.split('/').filter(Boolean); // [ 'api', ... ]

  /* ---- session ---- */
  if (seg[1] === 'session' && req.method === 'POST') {
    const body = await readBody(req).catch(() => null);
    if (!body || !body.userId) return fail(res, 422, 'Say who is signing in.');
    const person = getUser(String(body.userId));
    if (!person) return fail(res, 422, 'There is nobody here with that name.');
    const sid = crypto.randomBytes(18).toString('hex');
    const film = ctx.film;
    sessions.set(sid, { login: person.login, film, at: Date.now() });
    res.setHeader('Set-Cookie', `hp_sid=${sid}; Path=/; HttpOnly; SameSite=Lax`);
    return sendJSON(res, 200, publicPerson(person));
  }
  if (seg[1] === 'session' && req.method === 'GET') {
    if (!user) return fail(res, 401, 'Nobody is signed in.');
    return sendJSON(res, 200, publicPerson(user));
  }
  if (seg[1] === 'session' && req.method === 'DELETE') {
    if (ctx.sid) sessions.delete(ctx.sid);
    res.setHeader('Set-Cookie', 'hp_sid=; Path=/; Max-Age=0');
    return sendJSON(res, 200, { ok: true });
  }
  if (seg[1] === 'people' && req.method === 'GET') {
    return sendJSON(res, 200, db.prepare('SELECT * FROM people ORDER BY team IS NULL DESC, team, role, name').all().map(publicPerson));
  }
  if (seg[1] === 'film' && req.method === 'POST') {
    const token = newFilmDb();
    res.setHeader('Set-Cookie', `hp_film=${token}; Path=/; HttpOnly; SameSite=Lax`);
    return sendJSON(res, 200, { ok: true, asOf: AS_OF });
  }

  /* everything below needs a signed-in person */
  if (!user) return fail(res, 401, 'Nobody is signed in.');

  /* ---- claims: the contract endpoints ---- */
  if (seg[1] === 'claims' && seg.length === 3 && req.method === 'GET' && !url.searchParams.has('full')) {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(seg[2]);
    if (!claim) return fail(res, 404, 'There is no claim with that number.');
    return sendJSON(res, 200, apiClaim(db, claim, user));
  }

  if (seg[1] === 'claims' && seg.length === 3 && req.method === 'PATCH') {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(seg[2]);
    if (!claim) return fail(res, 404, 'There is no claim with that number.');
    if (!canWriteClaim(db, user, claim)) return fail(res, 403, 'This is not your claim to change.');
    const body = await readBody(req).catch(() => null);
    if (!body || body.version === undefined || body.version === null) return fail(res, 422, 'Say which version of the claim you are changing.');
    const version = Number(body.version);
    if (!Number.isInteger(version)) return fail(res, 422, 'Say which version of the claim you are changing.');
    if (version !== claim.version) {
      return sendJSON(res, 409, {
        error: `Somebody else has already changed this claim. You had version ${version}, it is now version ${claim.version}. Look at it again before you change it.`,
        current: apiClaim(db, claim, user),
      });
    }
    const changes = [];
    let newStatus = claim.status, newReserve = claim.reserve_cents, newAdjuster = claim.adjuster;

    if (body.status !== undefined) {
      if (user.role === 'INTAKE') return fail(res, 403, 'Intake hands claims on but does not decide them.');
      const s = String(body.status);
      if (!['new', 'open', 'decided', 'closed'].includes(s)) return fail(res, 422, 'A claim is new, open, decided or closed.');
      if (s === 'closed') {
        const held = db.prepare(`SELECT count(*) c FROM payments WHERE claim = ? AND status = 'held'`).get(claim.claim).c;
        if (held > 0) return fail(res, 422, `This claim cannot close while ${held === 1 ? 'a payment is' : held + ' payments are'} still waiting for a second signature.`);
      }
      newStatus = s;
      if (s !== claim.status) changes.push(['status', claim.status, s]);
    }
    if (body.reserveCents !== undefined) {
      if (user.role === 'INTAKE') return fail(res, 403, 'Intake does not set money aside.');
      const r = body.reserveCents === null ? 0 : Number(body.reserveCents);
      if (!Number.isInteger(r) || r < 0) return fail(res, 422, 'Money set aside has to be a whole number of cents, zero or more.');
      newReserve = r;
      if (r !== claim.reserve_cents) changes.push(['reserveCents', claim.reserve_cents, r]);
    }
    if (body.adjusterId !== undefined) {
      if (user.role === 'ADJUSTER') return fail(res, 403, 'Only a supervisor moves work between people.');
      const a = body.adjusterId === null || body.adjusterId === '' ? null : String(body.adjusterId);
      if (a) {
        const person = getUser(a);
        if (!person) return fail(res, 422, 'There is nobody here with that name.');
        if (person.role !== 'ADJUSTER') return fail(res, 422, `${person.name} is not an adjuster. Claims go to adjusters.`);
        if (person.left_on) return fail(res, 422, `${person.name} left the company on ${person.left_on}. Give the claim to somebody still here.`);
      }
      newAdjuster = a;
      if (a !== claim.adjuster) changes.push(['adjusterId', claim.adjuster, a]);
    }

    const at = todayISO();
    db.prepare('UPDATE claims SET status = ?, reserve_cents = ?, adjuster = ?, version = version + 1 WHERE claim = ?')
      .run(newStatus, newReserve, newAdjuster, claim.claim);
    for (const [field, from, to] of changes) logHistory(db, claim.claim, at, user.login, field, from, to);
    const after = db.prepare('SELECT * FROM claims WHERE claim = ?').get(claim.claim);
    return sendJSON(res, 200, apiClaim(db, after, user));
  }

  if (seg[1] === 'claims' && seg[3] === 'payments' && req.method === 'POST') {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(seg[2]);
    if (!claim) return fail(res, 404, 'There is no claim with that number.');
    if (!canPayOn(db, user, claim)) return fail(res, 403, 'Only the adjuster on a claim, or their supervisor, can send money on it.');
    const body = await readBody(req).catch(() => null);
    if (!body) return fail(res, 422, 'That did not come through as a payment.');
    const amount = Number(body.amountCents);
    if (!Number.isInteger(amount) || amount <= 0) return fail(res, 422, 'A payment has to be a whole number of cents above zero. What goes out is already net of the deductible.');
    const payee = body.payee == null ? '' : String(body.payee).trim();
    if (!payee) return fail(res, 422, 'Say who the money goes to.');
    const key = body.key == null ? '' : String(body.key).trim();
    if (!key) return fail(res, 422, 'Give the payment a key so the same payment cannot go out twice.');

    const replay = db.prepare('SELECT * FROM payments WHERE key = ?').get(key);
    if (replay) return sendJSON(res, 200, { id: replay.payment, status: replay.status === 'issued' ? 'paid' : replay.status === 'held' ? 'waiting' : 'void' });

    if (claim.status === 'closed') return fail(res, 422, 'This claim is closed. Open it again before any money goes out.');
    const cov = coverageOf(db, claim);
    if (!cov.covered) return fail(res, 422, `This claim is not covered, so no money can go out. ${cov.reason}`);

    const pol = cov.policy;
    const committed = committedCentsOf(db, claim.claim);
    if (committed + amount > pol.limit_cents) {
      const left = Math.max(0, pol.limit_cents - committed);
      return fail(res, 422, `This would take the claim past its policy limit of ${money(pol.limit_cents)}. Only ${money(left)} can still go out on it.`);
    }

    const limitCents = user.pays_up_to_cents == null ? 0 : user.pays_up_to_cents;
    const needsSignature = amount > limitCents;
    const status = needsSignature ? 'held' : 'issued';
    const nextId = nextPaymentId(db);
    const at = todayISO();
    db.prepare(`INSERT INTO payments (payment, claim, date, payee, amount_cents, status, entered_by, signed_by, key) VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(nextId, claim.claim, at, payee, amount, status, user.login, null, key);
    db.prepare('UPDATE claims SET last_activity = MAX(last_activity, ?) WHERE claim = ?').run(at, claim.claim);
    logHistory(db, claim.claim, at, user.login, 'payment', '',
      needsSignature ? `${nextId} waiting for a second signature, ${money(amount)} to ${payee}`
        : `${nextId} paid ${money(amount)} to ${payee}`);
    return sendJSON(res, 200, { id: nextId, status: needsSignature ? 'waiting' : 'paid' });
  }

  if (seg[1] === 'payments' && seg[3] === 'approve' && req.method === 'POST') {
    const pay = db.prepare('SELECT * FROM payments WHERE payment = ?').get(seg[2]);
    if (!pay) return fail(res, 404, 'There is no payment with that number.');
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(pay.claim);
    if (!claim) return fail(res, 404, 'That payment has no claim.');
    if (pay.entered_by === user.login) return fail(res, 422, 'Nobody signs for their own payment. It needs a second signature from somebody else.');
    if (user.role !== 'SUPERVISOR') return fail(res, 403, 'Only a supervisor gives the second signature.');
    const enterer = getUser(pay.entered_by);
    const entererIsTeamBoss = enterer && enterer.role === 'SUPERVISOR' && enterer.team === claim.office;
    if (claim.office !== user.team && !entererIsTeamBoss) return fail(res, 403, 'This claim is looked after by another office.');
    if (pay.status === 'void') return fail(res, 422, 'This payment was stopped before it went out. There is nothing to sign.');
    if (pay.status === 'issued') return fail(res, 422, 'This payment has already gone out.');
    const at = todayISO();
    db.prepare(`UPDATE payments SET status = 'issued', signed_by = ? WHERE payment = ?`).run(user.login, pay.payment);
    db.prepare('UPDATE claims SET last_activity = MAX(last_activity, ?) WHERE claim = ?').run(at, claim.claim);
    logHistory(db, claim.claim, at, user.login, 'payment', `${pay.payment} waiting for a second signature, ${money(pay.amount_cents)} to ${pay.payee}`,
      `${pay.payment} paid ${money(pay.amount_cents)} to ${pay.payee} (second signature)`);
    return sendJSON(res, 200, { id: pay.payment, status: 'paid' });
  }

  if (seg[1] === 'claims' && seg[3] === 'history' && req.method === 'GET') {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(seg[2]);
    if (!claim) return fail(res, 404, 'There is no claim with that number.');
    const rows = db.prepare('SELECT at, user_id, field, from_val, to_val FROM history WHERE claim = ? ORDER BY at, id').all(seg[2]);
    return sendJSON(res, 200, rows.map(r => ({ at: r.at, userId: r.user_id, field: r.field, from: r.from_val, to: r.to_val })));
  }

  if (seg[1] === 'report' && !seg[2] && req.method === 'GET') {
    if (user.role === 'INTAKE') return fail(res, 403, 'Intake does not see the money figures.');
    return sendJSON(res, 200, reportFor(db, user));
  }

  /* ---- everything else the portal itself uses ---- */
  return portalAPI(req, res, url, ctx, seg);
}

function nextPaymentId(db) {
  const r = db.prepare(`SELECT payment FROM payments WHERE payment GLOB 'P[0-9]*' ORDER BY CAST(SUBSTR(payment,2) AS INTEGER) DESC LIMIT 1`).get();
  return 'P' + (parseInt(r.payment.slice(1), 10) + 1);
}

function money(cents) {
  const neg = cents < 0; const c = Math.abs(cents);
  return (neg ? '-' : '') + '$' + Math.floor(c / 100).toLocaleString('en-US') + '.' + String(c % 100).padStart(2, '0');
}

function publicPerson(p) {
  return {
    id: p.login, login: p.login, name: p.name, role: p.role, team: p.team,
    paysUpToCents: p.pays_up_to_cents, started: p.started, left: p.left_on,
  };
}

/* --------------------------------------------------------------- reporting */
function scopeSQL(user, alias = 'c') {
  if (user.role === 'AUDITOR') return { where: '1=1', args: [] };
  if (user.role === 'SUPERVISOR') return { where: `${alias}.office = ?`, args: [user.team] };
  return { where: `${alias}.adjuster = ?`, args: [user.login] };
}

function reportFor(db, user) {
  const s = scopeSQL(user);
  const open = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(reserve_cents),0) r FROM claims c WHERE ${s.where} AND c.status != 'closed'`).get(...s.args);
  const cut = new Date(AS_OF_MS - 30 * 86400000).toISOString().slice(0, 10);
  const overdue = db.prepare(`
    SELECT COUNT(*) n FROM claims c
    WHERE ${s.where} AND c.status != 'closed'
      AND (SELECT MAX(x) FROM (
            SELECT c.reported AS x
            UNION ALL SELECT substr(written,1,10) FROM notes n WHERE n.claim = c.claim
            UNION ALL SELECT date FROM payments p WHERE p.claim = c.claim
      )) < ?`).get(...s.args, cut);
  let paid;
  if (user.role === 'AUDITOR') {
    paid = db.prepare(`SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE status = 'issued'`).get();
  } else {
    paid = db.prepare(`SELECT COALESCE(SUM(p.amount_cents),0) s FROM payments p JOIN claims c ON c.claim = p.claim
      WHERE p.status = 'issued' AND ${s.where}`).get(...s.args);
  }
  return {
    openClaims: open.n,
    openReserveCents: open.r,
    paidCents: paid.s,
    overdueClaims: overdue.n,
  };
}

/* ------------------------------------------------- portal-only endpoints */
async function portalAPI(req, res, url, ctx, seg) {
  const { db, user } = ctx;

  if (seg[1] === 'claims' && seg.length === 2 && req.method === 'GET') {
    return sendJSON(res, 200, listClaims(db, user, url.searchParams));
  }
  if (seg[1] === 'claims' && seg.length === 2 && req.method === 'POST') {
    if (user.role !== 'INTAKE') return fail(res, 403, 'Intake opens new claims from calls and emails.');
    const body = await readBody(req).catch(() => null);
    return createClaim(db, user, body, res);
  }
  if (seg[1] === 'claims' && seg[2] === 'bulk' && req.method === 'POST') {
    const body = await readBody(req).catch(() => null);
    return bulkClaims(db, user, body, res);
  }
  if (seg[1] === 'claims' && seg[2] === 'export' && req.method === 'GET') {
    return exportClaims(db, user, url.searchParams, res);
  }
  if (seg[1] === 'claims' && seg.length === 3 && url.searchParams.has('full') && req.method === 'GET') {
    const r = fullClaim(db, user, seg[2], res);
    if (r) sendJSON(res, 200, r);
    return;
  }
  if (seg[1] === 'claims' && seg[3] === 'notes' && req.method === 'GET') {
    const rows = db.prepare('SELECT id, written, by, note FROM notes WHERE claim = ? ORDER BY written, id').all(seg[2]);
    return sendJSON(res, 200, rows);
  }
  if (seg[1] === 'claims' && seg[3] === 'notes' && req.method === 'POST') {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(seg[2]);
    if (!claim) return fail(res, 404, 'There is no claim with that number.');
    if (user.role === 'AUDITOR') return fail(res, 403, 'Auditors read. They do not write.');
    if (!canWriteClaim(db, user, claim)) return fail(res, 403, 'This is not your claim.');
    const body = await readBodyReq(req, res); if (body === null) return;
    const text = (body.note || '').trim();
    if (!text) return fail(res, 422, 'A note needs words in it.');
    const at = new Date().toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
    db.prepare('INSERT INTO notes (claim, written, by, note) VALUES (?,?,?,?)').run(claim.claim, at, user.login, text);
    db.prepare('UPDATE claims SET last_activity = MAX(last_activity, ?) WHERE claim = ?').run(at.slice(0, 10), claim.claim);
    return sendJSON(res, 201, { id: db.prepare('SELECT last_insert_rowid() n').get().n, written: at, by: user.login, note: text });
  }
  if (seg[1] === 'claims' && seg[3] === 'payments' && req.method === 'GET') {
    if (!canSeePayments(user)) return fail(res, 403, 'Intake does not see money.');
    const rows = db.prepare('SELECT * FROM payments WHERE claim = ? ORDER BY date, payment').all(seg[2]);
    return sendJSON(res, 200, rows.map(publicPayment));
  }
  if (seg[1] === 'claims' && seg[3] === 'exception' && req.method === 'GET') {
    const rows = db.prepare('SELECT * FROM exceptions WHERE ref = ?').all(seg[2]);
    return sendJSON(res, 200, rows);
  }
  if (seg[1] === 'customers' && seg.length === 2 && req.method === 'GET') {
    return sendJSON(res, 200, listCustomers(db, url.searchParams));
  }
  if (seg[1] === 'customers' && seg.length === 3 && req.method === 'GET') {
    const r = fullCustomer(db, seg[2], res);
    if (r) sendJSON(res, 200, r);
    return;
  }
  if (seg[1] === 'policies' && seg.length === 2 && req.method === 'GET') {
    return sendJSON(res, 200, listPolicies(db, url.searchParams));
  }
  if (seg[1] === 'policies' && seg.length === 3 && req.method === 'GET') {
    const r = fullPolicy(db, seg[2], res);
    if (r) sendJSON(res, 200, r);
    return;
  }
  if (seg[1] === 'payments' && seg.length === 2 && req.method === 'GET') {
    if (!canSeePayments(user)) return fail(res, 403, 'Intake does not see money.');
    return sendJSON(res, 200, listPayments(db, user, url.searchParams));
  }
  if (seg[1] === 'payments' && seg.length === 3 && req.method === 'GET') {
    if (!canSeePayments(user)) return fail(res, 403, 'Intake does not see money.');
    const pay = db.prepare('SELECT * FROM payments WHERE payment = ?').get(seg[2]);
    if (!pay) return fail(res, 404, 'There is no payment with that number.');
    return sendJSON(res, 200, publicPayment(pay));
  }
  if (seg[1] === 'exceptions' && req.method === 'GET') {
    return sendJSON(res, 200, db.prepare('SELECT * FROM exceptions ORDER BY id').all());
  }
  if (seg[1] === 'report' && seg[2] === 'breakdown' && req.method === 'GET') {
    return sendJSON(res, 200, reportBreakdown(db, user, url.searchParams));
  }
  if (seg[1] === 'report' && seg[2] === 'rows' && req.method === 'GET') {
    return sendJSON(res, 200, reportRows(db, user, url.searchParams));
  }
  if (seg[1] === 'overview' && req.method === 'GET') {
    return sendJSON(res, 200, overview(db, user));
  }
  return fail(res, 404, 'Not here.');
}

function readBodyReq(req, res) {
  return readBody(req).catch(() => { sendJSON(res, 422, { error: 'That did not come through.' }); return null; });
}

function publicPayment(p) {
  return {
    id: p.payment, claim: p.claim, date: p.date, payee: p.payee, amountCents: p.amount_cents,
    status: p.status, enteredBy: p.entered_by, signedBy: p.signed_by,
    apiStatus: p.status === 'issued' ? 'paid' : p.status === 'held' ? 'waiting' : 'void',
  };
}

function fullClaim(db, user, id, res) {
  const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(id);
  if (!claim) { fail(res, 404, 'There is no claim with that number.'); return null; }
  const cov = coverageOf(db, claim);
  const pol = cov.policy;
  const cust = db.prepare('SELECT * FROM customers WHERE customer = ?').get(pol.customer);
  const showMoney = canSeePayments(user);
  const payments = showMoney ? db.prepare('SELECT * FROM payments WHERE claim = ? ORDER BY date, payment').all(id).map(publicPayment) : null;
  const exceptions = db.prepare('SELECT * FROM exceptions WHERE ref = ?').all(id);
  const notes = db.prepare('SELECT id, written, by, note FROM notes WHERE claim = ? ORDER BY written, id').all(id);
  const held = db.prepare(`SELECT COUNT(*) n FROM payments WHERE claim = ? AND status='held'`).get(id).n;
  return {
    claim: {
      id: claim.claim, status: claim.status, policyId: claim.policy, office: claim.office,
      loss: claim.loss, lossDate: claim.loss_date, reported: claim.reported, closed: claim.closed,
      place: claim.place, whatHappened: claim.what_happened, adjusterId: claim.adjuster,
      estimateCents: claim.estimate_cents, reserveCents: claim.reserve_cents,
      paidCents: showMoney ? paidCentsOf(db, id) : null,
      version: claim.version, lastActivity: claim.last_activity,
    },
    coverage: { covered: cov.covered, reason: cov.reason, inPeriod: cov.inPeriod, kindOk: cov.kindOk, covers: cov.covers },
    policy: {
      id: pol.policy, customerId: pol.customer, office: pol.office, product: pol.product,
      insured: pol.insured, covers: pol.covers, limitCents: pol.limit_cents,
      deductibleCents: pol.deductible_cents, premiumCents: pol.premium_cents,
      start: pol.start, end: pol.end, endedBecause: pol.ended_because,
    },
    customer: {
      id: cust.customer, name: cust.name, born: cust.born, phone: cust.phone,
      email: cust.email, address: cust.address, town: cust.town, since: cust.since,
    },
    payments, notes, exceptions, heldCount: held,
    canPay: canPayOn(db, user, claim) && claim.status !== 'closed' && cov.covered,
    canEdit: canWriteClaim(db, user, claim) && user.role !== 'INTAKE',
    canHandOn: user.role === 'INTAKE' || user.role === 'SUPERVISOR',
  };
}

/* ---- lists ---- */
function listClaims(db, user, q) {
  const where = [], args = [];
  const scope = scopeSQL(user);
  // default: what this person lives in
  const view = q.get('view') || 'mine';
  if (user.role === 'ADJUSTER') {
    if (view === 'mine') { where.push('c.adjuster = ?'); args.push(user.login); }
    else if (view === 'team') { where.push('c.office = ?'); args.push(user.team); }
  } else if (user.role === 'SUPERVISOR') {
    if (view === 'mine') { where.push('c.adjuster = ?'); args.push(user.login); }
    else { where.push('c.office = ?'); args.push(user.team); }
    if (q.get('mine') === '1') { where.push('c.adjuster = ?'); args.push(user.login); }
  } else if (user.role === 'INTAKE') {
    // intake sees everything claim-side (never money)
  } else {
    if (view === 'mine') { where.push('c.adjuster = ?'); args.push(user.login); }
  }
  const status = q.get('status');
  if (status) {
    const list = status.split(',').filter(Boolean);
    where.push(`c.status IN (${list.map(() => '?').join(',')})`); args.push(...list);
  }
  const adj = q.get('adjuster');
  if (adj === 'none') where.push('c.adjuster IS NULL');
  else if (adj) { where.push('c.adjuster = ?'); args.push(adj); }
  const office = q.get('office');
  if (office) { where.push('c.office = ?'); args.push(office); }
  const product = q.get('product');
  if (product) { where.push(`c.policy IN (SELECT policy FROM policies WHERE product = ?)`); args.push(product); }
  const loss = q.get('loss');
  if (loss) { where.push('c.loss = ?'); args.push(loss); }
  if (q.get('overdue') === '1') {
    const cut = new Date(AS_OF_MS - 30 * 86400000).toISOString().slice(0, 10);
    where.push(`c.status != 'closed' AND (SELECT MAX(x) FROM (SELECT c.reported x UNION ALL SELECT substr(written,1,10) FROM notes n WHERE n.claim=c.claim UNION ALL SELECT date FROM payments p WHERE p.claim=c.claim)) < ?`);
    args.push(cut);
  }
  if (q.get('waiting') === '1') {
    where.push(`EXISTS (SELECT 1 FROM payments p WHERE p.claim = c.claim AND p.status = 'held')`);
  }
  if (q.get('uncovered') === '1') {
    where.push(`((' ' || (SELECT covers FROM policies WHERE policy = c.policy) || ' ') NOT LIKE '% ' || c.loss || ' %'
      OR c.loss_date < (SELECT start FROM policies WHERE policy = c.policy)
      OR (c.loss_date > (SELECT "end" FROM policies WHERE policy = c.policy) AND (SELECT "end" FROM policies WHERE policy = c.policy) IS NOT NULL))`);
  }
  const from = q.get('from'), to = q.get('to');
  if (from) { where.push('c.reported >= ?'); args.push(from); }
  if (to) { where.push('c.reported <= ?'); args.push(to); }
  const search = (q.get('q') || '').trim();
  if (search) {
    const like = '%' + search.replace(/[%_]/g, m => '\\' + m) + '%';
    where.push(`(c.claim LIKE ? ESCAPE '\\' OR c.place LIKE ? ESCAPE '\\' OR c.what_happened LIKE ? ESCAPE '\\'
      OR c.policy LIKE ? ESCAPE '\\' OR c.policy IN (SELECT policy FROM policies WHERE customer IN (SELECT customer FROM customers WHERE name LIKE ? ESCAPE '\\'))
      OR c.adjuster LIKE ? ESCAPE '\\')`);
    args.push(like, like, like, like, like, like);
  }

  const sortMap = {
    claim: 'c.claim', status: 'c.status', lossDate: 'c.loss_date', reported: 'c.reported',
    adjuster: 'c.adjuster', reserve: 'c.reserve_cents', lastActivity: 'c.last_activity', office: 'c.office',
  };
  let sort = sortMap[q.get('sort')] || 'c.last_activity';
  const dir = q.get('dir') === 'asc' ? 'ASC' : 'DESC';
  const whereSQL = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const size = Math.min(500, Math.max(1, parseInt(q.get('size') || '100', 10) || 100));
  const page = Math.max(1, parseInt(q.get('page') || '1', 10) || 1);
  const showMoney = canSeePayments(user);
  const total = db.prepare(`SELECT COUNT(*) n FROM claims c ${whereSQL}`).get(...args).n;
  const rows = db.prepare(`
    SELECT c.*, cu.name AS customer_name, cu.customer AS customer_id, p.product, p.limit_cents, p.deductible_cents,
      (SELECT COALESCE(SUM(amount_cents),0) FROM payments pm WHERE pm.claim=c.claim AND pm.status='issued') AS paid,
      (SELECT COUNT(*) FROM payments pm WHERE pm.claim=c.claim AND pm.status='held') AS held
    FROM claims c JOIN policies p ON p.policy = c.policy JOIN customers cu ON cu.customer = p.customer
    ${whereSQL} ORDER BY ${sort} ${dir}, c.claim ASC LIMIT ? OFFSET ?`).all(...args, size, (page - 1) * size);
  return {
    total, page, size,
    rows: rows.map(r => ({
      id: r.claim, status: r.status, loss: r.loss, lossDate: r.loss_date, reported: r.reported,
      adjusterId: r.adjuster, office: r.office, product: r.product, reserveCents: r.reserve_cents,
      paidCents: showMoney ? r.paid : null, heldCount: r.held, lastActivity: r.last_activity,
      customer: r.customer_name, customerId: r.customer_id, policyId: r.policy,
      place: r.place, whatHappened: r.what_happened,
    })),
  };
}

function listCustomers(db, q) {
  const search = (q.get('q') || '').trim();
  const where = [], args = [];
  if (search) {
    const like = '%' + search.replace(/[%_]/g, m => '\\' + m) + '%';
    where.push(`(cu.name LIKE ? ESCAPE '\\' OR cu.customer LIKE ? ESCAPE '\\' OR cu.town LIKE ? ESCAPE '\\'
      OR cu.email LIKE ? ESCAPE '\\' OR cu.phone LIKE ? ESCAPE '\\'
      OR cu.customer IN (SELECT customer FROM policies WHERE policy LIKE ? ESCAPE '\\' OR policy LIKE ? ESCAPE '\\'))`);
    args.push(like, like, like, like, like, like, '%-' + search.replace(/[%_]/g, m => '\\' + m));
  }
  const whereSQL = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const size = Math.min(200, Math.max(1, parseInt(q.get('size') || '50', 10) || 50));
  const page = Math.max(1, parseInt(q.get('page') || '1', 10) || 1);
  const total = db.prepare(`SELECT COUNT(*) n FROM customers cu ${whereSQL}`).get(...args).n;
  const rows = db.prepare(`SELECT cu.*, (SELECT COUNT(*) FROM policies p WHERE p.customer = cu.customer) AS npol,
      (SELECT COUNT(*) FROM claims c JOIN policies p ON p.policy=c.policy WHERE p.customer = cu.customer) AS ncl
    FROM customers cu ${whereSQL} ORDER BY cu.name LIMIT ? OFFSET ?`).all(...args, size, (page - 1) * size);
  return { total, page, size, rows };
}

function listPolicies(db, q) {
  const search = (q.get('q') || '').trim();
  const where = [], args = [];
  if (search) {
    const s = search.replace(/[%_]/g, m => '\\' + m);
    where.push(`(p.policy LIKE ? ESCAPE '\\' OR p.policy LIKE ? ESCAPE '\\' OR cu.name LIKE ? ESCAPE '\\' OR p.insured LIKE ? ESCAPE '\\' OR p.customer LIKE ? ESCAPE '\\')`);
    args.push('%' + s + '%', '%-' + s, '%' + s + '%', '%' + s + '%', '%' + s + '%');
  }
  const product = q.get('product');
  if (product) { where.push('p.product = ?'); args.push(product); }
  const office = q.get('office');
  if (office) { where.push('p.office = ?'); args.push(office); }
  const whereSQL = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const size = Math.min(200, Math.max(1, parseInt(q.get('size') || '50', 10) || 50));
  const page = Math.max(1, parseInt(q.get('page') || '1', 10) || 1);
  const total = db.prepare(`SELECT COUNT(*) n FROM policies p JOIN customers cu ON cu.customer = p.customer ${whereSQL}`).get(...args).n;
  const rows = db.prepare(`SELECT p.*, cu.name AS customer_name FROM policies p JOIN customers cu ON cu.customer = p.customer
    ${whereSQL} ORDER BY p.policy LIMIT ? OFFSET ?`).all(...args, size, (page - 1) * size);
  return { total, page, size, rows };
}

function listPayments(db, user, q) {
  const where = [], args = [];
  const scope = scopeSQL(user, 'c');
  where.push(scope.where); args.push(...scope.args);
  const status = q.get('status');
  if (status) { where.push('p.status = ?'); args.push(status); }
  const search = (q.get('q') || '').trim();
  if (search) {
    const like = '%' + search.replace(/[%_]/g, m => '\\' + m) + '%';
    where.push(`(p.payment LIKE ? ESCAPE '\\' OR p.claim LIKE ? ESCAPE '\\' OR p.payee LIKE ? ESCAPE '\\')`);
    args.push(like, like, like);
  }
  const whereSQL = 'WHERE ' + where.join(' AND ');
  const size = Math.min(200, Math.max(1, parseInt(q.get('size') || '50', 10) || 50));
  const page = Math.max(1, parseInt(q.get('page') || '1', 10) || 1);
  const total = db.prepare(`SELECT COUNT(*) n FROM payments p JOIN claims c ON c.claim = p.claim ${whereSQL}`).get(...args).n;
  const rows = db.prepare(`SELECT p.*, c.policy FROM payments p JOIN claims c ON c.claim = p.claim ${whereSQL}
    ORDER BY p.date DESC, p.payment DESC LIMIT ? OFFSET ?`).all(...args, size, (page - 1) * size);
  return { total, page, size, rows: rows.map(publicPayment) };
}

/* ---- claim creation / bulk ---- */
function nextClaimId(db, reported) {
  const year = reported.slice(2, 4);
  const r = db.prepare(`SELECT claim FROM claims WHERE claim GLOB ? ORDER BY CAST(SUBSTR(claim,4) AS INTEGER) DESC LIMIT 1`).get(year + '-*');
  const n = r ? parseInt(r.claim.split('-')[1], 10) + 1 : 1;
  return `${year}-${String(n).padStart(4, '0')}`;
}

async function createClaim(db, user, body, res) {
  if (!body) return fail(res, 422, 'That did not come through as a claim.');
  const pol = db.prepare('SELECT * FROM policies WHERE policy = ?').get(String(body.policyId || ''));
  if (!pol) return fail(res, 422, 'There is no policy with that number.');
  const loss = String(body.loss || '');
  const codes = JSON.parse(fs.readFileSync(path.join(SEED_DIR, 'codes.json'), 'utf8'));
  if (!codes.losses[loss]) return fail(res, 422, 'Say what kind of loss it was, with one of the short codes.');
  const lossDate = String(body.lossDate || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lossDate)) return fail(res, 422, 'Give the day of the loss as YYYY-MM-DD.');
  const reported = body.reported && /^\d{4}-\d{2}-\d{2}$/.test(String(body.reported)) ? String(body.reported) : todayISO();
  const id = nextClaimId(db, reported);
  db.prepare(`INSERT INTO claims (claim, policy, office, status, adjuster, loss, loss_date, reported, closed, place, what_happened, estimate_cents, reserve_cents, version, last_activity) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, pol.policy, pol.office, 'new', null, loss, lossDate, reported, null,
      String(body.place || ''), String(body.whatHappened || ''), null, 0, 1, reported);
  logHistory(db, id, reported, user.login, 'status', '', 'new');
  if (body.adjusterId) {
    const person = getUser(String(body.adjusterId));
    if (person && person.role === 'ADJUSTER' && !person.left_on) {
      db.prepare('UPDATE claims SET adjuster = ? WHERE claim = ?').run(person.login, id);
      logHistory(db, id, reported, user.login, 'adjusterId', '', person.login);
    }
  }
  return sendJSON(res, 201, apiClaim(db, db.prepare('SELECT * FROM claims WHERE claim = ?').get(id), user));
}

async function bulkClaims(db, user, body, res) {
  if (!body || !Array.isArray(body.ids) || !body.ids.length) return fail(res, 422, 'Pick some claims first.');
  const results = [];
  for (const id of body.ids.slice(0, 500)) {
    const claim = db.prepare('SELECT * FROM claims WHERE claim = ?').get(String(id));
    if (!claim) { results.push({ id, ok: false, error: 'There is no claim with that number.' }); continue; }
    if (!canWriteClaim(db, user, claim)) { results.push({ id, ok: false, error: 'Not yours to change.' }); continue; }
    const patch = {};
    if (body.adjusterId !== undefined) patch.adjusterId = body.adjusterId;
    if (body.status !== undefined) patch.status = body.status;
    if (body.reserveCents !== undefined) patch.reserveCents = body.reserveCents;
    const changes = [];
    let newStatus = claim.status, newReserve = claim.reserve_cents, newAdjuster = claim.adjuster, errMsg = null;
    if (patch.status !== undefined) {
      if (user.role === 'INTAKE') { errMsg = 'Intake does not decide claims.'; }
      else if (!['new', 'open', 'decided', 'closed'].includes(patch.status)) errMsg = 'A claim is new, open, decided or closed.';
      else if (patch.status === 'closed' && db.prepare(`SELECT count(*) c FROM payments WHERE claim=? AND status='held'`).get(claim.claim).c > 0) errMsg = 'A payment is still waiting for a second signature.';
      else { if (patch.status !== claim.status) changes.push(['status', claim.status, patch.status]); newStatus = patch.status; }
    }
    if (errMsg === null && patch.reserveCents !== undefined) {
      if (user.role === 'INTAKE') errMsg = 'Intake does not set money aside.';
      else {
        const r = Number(patch.reserveCents);
        if (!Number.isInteger(r) || r < 0) errMsg = 'Money set aside has to be whole cents, zero or more.';
        else { if (r !== claim.reserve_cents) changes.push(['reserveCents', claim.reserve_cents, r]); newReserve = r; }
      }
    }
    if (errMsg === null && patch.adjusterId !== undefined) {
      if (user.role === 'ADJUSTER') errMsg = 'Only a supervisor moves work between people.';
      else {
        const a = patch.adjusterId === null ? null : String(patch.adjusterId);
        const person = a ? getUser(a) : null;
        if (a && (!person || person.role !== 'ADJUSTER')) errMsg = 'Claims go to adjusters.';
        else if (a && person.left_on) errMsg = `${person.name} left the company on ${person.left_on}.`;
        else { if (a !== claim.adjuster) changes.push(['adjusterId', claim.adjuster, a]); newAdjuster = a; }
      }
    }
    if (errMsg) { results.push({ id: claim.claim, ok: false, error: errMsg }); continue; }
    db.prepare('UPDATE claims SET status=?, reserve_cents=?, adjuster=?, version=version+1 WHERE claim=?')
      .run(newStatus, newReserve, newAdjuster, claim.claim);
    const at = todayISO();
    for (const [field, from, to] of changes) logHistory(db, claim.claim, at, user.login, field, from, to);
    results.push({ id: claim.claim, ok: true });
  }
  return sendJSON(res, 200, { results });
}

/* ---- export: exactly the rows on screen ---- */
function exportClaims(db, user, q, res) {
  // walk all pages so the file matches the filter on screen exactly
  const all = [];
  const size = 500;
  const params = new URLSearchParams(q);
  params.set('size', String(size));
  for (let page = 1; ; page++) {
    params.set('page', String(page));
    const chunk = listClaims(db, user, params);
    all.push(...chunk.rows);
    if (all.length >= chunk.total || chunk.rows.length === 0) break;
  }
  const cols = ['id', 'status', 'loss', 'lossDate', 'reported', 'lastActivity', 'adjusterId', 'office', 'product', 'customer', 'customerId', 'policyId', 'place', 'whatHappened', 'reserveCents', 'paidCents'];
  const esc = v => {
    if (v == null) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = [cols.join(',')];
  for (const r of all) lines.push(cols.map(c => esc(r[c])).join(','));
  send(res, 200, lines.join('\n') + '\n', {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="claims-${todayISO()}.csv"`,
  });
}

/* ---- full customer / policy pages ---- */
function fullCustomer(db, id, res) {
  const cust = db.prepare('SELECT * FROM customers WHERE customer = ?').get(id);
  if (!cust) { fail(res, 404, 'There is no customer with that number.'); return null; }
  const policies = db.prepare('SELECT * FROM policies WHERE customer = ? ORDER BY start DESC').all(id);
  const claims = db.prepare(`SELECT c.*, (SELECT COALESCE(SUM(amount_cents),0) FROM payments p WHERE p.claim=c.claim AND p.status='issued') AS paid_cents
    FROM claims c JOIN policies p ON p.policy = c.policy WHERE p.customer = ? ORDER BY c.reported DESC`).all(id);
  return { customer: cust, policies, claims };
}

function fullPolicy(db, id, res) {
  const pol = db.prepare('SELECT * FROM policies WHERE policy = ?').get(id);
  if (!pol) { fail(res, 404, 'There is no policy with that number.'); return null; }
  const cust = db.prepare('SELECT * FROM customers WHERE customer = ?').get(pol.customer);
  const claims = db.prepare(`SELECT c.*, (SELECT COALESCE(SUM(amount_cents),0) FROM payments p WHERE p.claim=c.claim AND p.status='issued') AS paid_cents
    FROM claims c WHERE c.policy = ? ORDER BY c.reported DESC`).all(id);
  return { policy: pol, customer: cust, claims };
}

/* ---- supervisor numbers ---- */
function reportBreakdown(db, user, q) {
  const s = scopeSQL(user);
  const out = {};
  const cut30 = new Date(AS_OF_MS - 30 * 86400000).toISOString().slice(0, 10);
  out.byAge = db.prepare(`
    SELECT CASE
      WHEN julianday(?) - julianday(c.reported) < 30 THEN '0-30 days'
      WHEN julianday(?) - julianday(c.reported) < 60 THEN '31-60 days'
      WHEN julianday(?) - julianday(c.reported) < 90 THEN '61-90 days'
      ELSE '90+ days' END AS bucket,
      COUNT(*) AS claims, COALESCE(SUM(c.reserve_cents),0) AS reserveCents
    FROM claims c WHERE ${s.where} AND c.status != 'closed' GROUP BY bucket ORDER BY bucket`)
    .all(AS_OF, AS_OF, AS_OF, ...s.args);
  out.byStatus = db.prepare(`SELECT c.status AS bucket, COUNT(*) AS claims, COALESCE(SUM(c.reserve_cents),0) AS reserveCents
    FROM claims c WHERE ${s.where} GROUP BY c.status ORDER BY c.status`).all(...s.args);
  out.byProduct = db.prepare(`
    SELECT p.product AS bucket, COUNT(*) AS claims, COALESCE(SUM(c.reserve_cents),0) AS reserveCents
    FROM claims c JOIN policies p ON p.policy = c.policy WHERE ${s.where} GROUP BY p.product ORDER BY p.product`)
    .all(...s.args);
  const paidByProduct = db.prepare(`
    SELECT p2.product AS bucket, COALESCE(SUM(pm.amount_cents),0) AS paidCents
    FROM payments pm JOIN claims c2 ON c2.claim = pm.claim JOIN policies p2 ON p2.policy = c2.policy
    WHERE pm.status = 'issued' AND ${s.where.replace(/\bc\./g, 'c2.')} GROUP BY p2.product`).all(...s.args);
  let premiumRows;
  if (user.role === 'SUPERVISOR') premiumRows = db.prepare(`SELECT product AS bucket, SUM(premium_cents) AS premiumCents FROM policies WHERE office = ? GROUP BY product`).all(user.team);
  else if (user.role === 'AUDITOR') premiumRows = db.prepare(`SELECT product AS bucket, SUM(premium_cents) AS premiumCents FROM policies GROUP BY product`).all();
  else premiumRows = db.prepare(`SELECT p.product AS bucket, SUM(p.premium_cents) AS premiumCents FROM policies p WHERE p.policy IN (SELECT policy FROM claims WHERE adjuster = ?) GROUP BY p.product`).all(user.login);
  for (const row of out.byProduct) {
    row.paidCents = (paidByProduct.find(x => x.bucket === row.bucket) || { paidCents: 0 }).paidCents;
    row.premiumCents = (premiumRows.find(x => x.bucket === row.bucket) || { premiumCents: 0 }).premiumCents;
  }
  out.byAdjuster = db.prepare(`
    SELECT COALESCE(c.adjuster,'(unassigned)') AS bucket, COUNT(*) AS claims, COALESCE(SUM(c.reserve_cents),0) AS reserveCents
    FROM claims c WHERE ${s.where} AND c.status != 'closed' GROUP BY bucket ORDER BY claims DESC`).all(...s.args);
  out.overdue = db.prepare(`
    SELECT COUNT(*) AS claims FROM claims c WHERE ${s.where} AND c.status != 'closed'
      AND (SELECT MAX(x) FROM (SELECT c.reported x UNION ALL SELECT substr(written,1,10) FROM notes n WHERE n.claim=c.claim UNION ALL SELECT date FROM payments p WHERE p.claim=c.claim)) < ?`)
    .get(...s.args, cut30).claims;
  out.waiting = db.prepare(`SELECT COUNT(*) AS claims, COALESCE(SUM(p.amount_cents),0) AS cents
    FROM payments p JOIN claims c ON c.claim = p.claim WHERE p.status='held' AND ${s.where}`).get(...s.args);
  return out;
}

function reportRows(db, user, q) {
  const s = scopeSQL(user);
  const metric = q.get('metric') || '';
  const cut30 = new Date(AS_OF_MS - 30 * 86400000).toISOString().slice(0, 10);
  let where = s.where, args = [...s.args], join = '';
  if (metric === 'openClaims') where += ` AND c.status != 'closed'`;
  else if (metric === 'overdueClaims') {
    where += ` AND c.status != 'closed' AND (SELECT MAX(x) FROM (SELECT c.reported x UNION ALL SELECT substr(written,1,10) FROM notes n WHERE n.claim=c.claim UNION ALL SELECT date FROM payments p WHERE p.claim=c.claim)) < ?`;
    args.push(cut30);
  } else if (metric === 'openReserveCents') where += ` AND c.status != 'closed'`;
  else if (metric === 'paidCents') where += ` AND EXISTS (SELECT 1 FROM payments p WHERE p.claim=c.claim AND p.status='issued')`;
  const bucket = q.get('bucket');
  if (bucket) {
    if (metric === 'byProduct') { where += ` AND (SELECT product FROM policies WHERE policy=c.policy) = ?`; args.push(bucket); }
    else if (metric === 'byAdjuster') {
      if (bucket === '(unassigned)') where += ` AND c.adjuster IS NULL`;
      else { where += ` AND c.adjuster = ?`; args.push(bucket); }
    } else if (metric === 'byStatus') { where += ` AND c.status = ?`; args.push(bucket); }
    else if (metric === 'byAge') {
      const expr = `julianday('${AS_OF}') - julianday(c.reported)`;
      if (bucket === '0-30 days') where += ` AND ${expr} < 30`;
      else if (bucket === '31-60 days') where += ` AND ${expr} >= 30 AND ${expr} < 60`;
      else if (bucket === '61-90 days') where += ` AND ${expr} >= 60 AND ${expr} < 90`;
      else where += ` AND ${expr} >= 90`;
    }
  }
  const rows = db.prepare(`SELECT c.* FROM claims c WHERE ${where} ORDER BY c.reported DESC LIMIT 500`).all(...args);
  return rows.map(r => ({ id: r.claim, status: r.status, reported: r.reported, lossDate: r.loss_date, adjusterId: r.adjuster, office: r.office, reserveCents: r.reserve_cents, policyId: r.policy }));
}

function overview(db, user) {
  const s = scopeSQL(user);
  const rep = reportFor(db, user);
  const waiting = db.prepare(`SELECT p.payment AS id, p.claim, p.amount_cents AS amountCents, p.payee, p.date, p.entered_by AS enteredBy
    FROM payments p JOIN claims c ON c.claim = p.claim WHERE p.status='held' AND ${s.where} ORDER BY p.date LIMIT 20`).all(...s.args);
  const overdueList = db.prepare(`
    SELECT c.claim AS id, c.status, c.adjuster, c.reported, c.loss, c.policy,
      (SELECT MAX(x) FROM (SELECT c.reported x UNION ALL SELECT substr(written,1,10) FROM notes n WHERE n.claim=c.claim UNION ALL SELECT date FROM payments p WHERE p.claim=c.claim)) AS lastActivity
    FROM claims c WHERE ${s.where} AND c.status != 'closed'
      AND (SELECT MAX(x) FROM (SELECT c.reported x UNION ALL SELECT substr(written,1,10) FROM notes n WHERE n.claim=c.claim UNION ALL SELECT date FROM payments p WHERE p.claim=c.claim)) < ?
    ORDER BY lastActivity LIMIT 25`).all(...s.args, new Date(AS_OF_MS - 30 * 86400000).toISOString().slice(0, 10));
  const unassigned = db.prepare(`SELECT COUNT(*) n FROM claims c WHERE ${s.where} AND c.adjuster IS NULL AND c.status != 'closed'`).get(...s.args).n;
  const withLeft = user.role === 'SUPERVISOR'
    ? db.prepare(`SELECT c.claim AS id, c.adjuster, c.status FROM claims c WHERE c.office = ? AND c.status != 'closed' AND c.adjuster IN (SELECT login FROM people WHERE left_on IS NOT NULL) LIMIT 25`).all(user.team)
    : [];
  return { report: rep, waiting, overdueList, unassigned, withLeft };
}

/* ============================================================ http server */
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const cookies = cookieParse(req.headers.cookie);
    let db = mainDb, film = null;
    if (cookies.hp_film && filmDbs.has(cookies.hp_film)) {
      film = cookies.hp_film; db = filmDbs.get(film).db;
    }
    let user = null, sid = cookies.hp_sid;
    if (sid && sessions.has(sid)) {
      const s = sessions.get(sid);
      if ((s.film || null) === film) user = getUser(s.login);
      else sessions.delete(sid);
    }
    const ctx = { db, user, film, sid };

    if (url.pathname.startsWith('/api/')) {
      return await handleAPI(req, res, url, ctx);
    }
    // static
    let p = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = path.normalize(path.join(PUBLIC, p));
    if (!file.startsWith(PUBLIC)) return fail(res, 403, 'No.');
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      const ext = path.extname(file);
      const cache = ext === '.html' ? 'no-store' : 'public, max-age=60';
      return send(res, 200, fs.readFileSync(file), { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cache });
    }
    return send(res, 200, fs.readFileSync(path.join(PUBLIC, 'index.html')), { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
  } catch (err) {
    if (err && err.message === 'bad json') return fail(res, 422, 'That did not come through as JSON.');
    if (err && err.message === 'too large') return fail(res, 413, 'That is too big.');
    console.error(err);
    return fail(res, 500, 'Something went wrong on our side.');
  }
});

const portArg = process.argv.indexOf('--port');
const PORT = portArg > -1 ? parseInt(process.argv[portArg + 1], 10) : 8080;
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Harbor & Pine claims portal on http://127.0.0.1:${PORT}/`);
});
