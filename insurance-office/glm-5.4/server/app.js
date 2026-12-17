// Harbor & Pine claims portal: HTTP layer.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { TODAY, STATUSES, buildDb, importSeed, nowStamp, fold } from './db.js';
import * as D from './domain.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const WEB_DIR = path.join(here, '..', 'web');
export const SEED_DIR = path.join(here, '..', 'seed');
export const DATA_DIR = path.join(here, '..', 'data');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.csv': 'text/csv; charset=utf-8' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function attachHelpers(db) {
  db.TODAY = TODAY;
  db.now = nowStamp;
  const d = new Date(TODAY + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 30);
  db.cutoff30 = d.toISOString().slice(0, 10);
  return db;
}
export function loadMeta(db) {
  const codes = JSON.parse(fs.readFileSync(path.join(SEED_DIR, 'codes.json'), 'utf8'));
  db.meta = { today: TODAY, cutoff30: db.cutoff30, losses: codes.losses, products: codes.products,
    offices: db.prepare('SELECT DISTINCT office FROM policies ORDER BY 1').all().map(r => r.office),
    people: db.prepare('SELECT login, name, role, team, pay_limit_cents AS payLimitCents, started, left FROM people ORDER BY name').all() };
  return db.meta;
}

export function numbers(db, user) {
  const s = D.scopeSql(user);
  if (!s) throw new D.HttpError(403, 'Intake does not work with money.');
  const where = s.where, params = s.params;
  const openWhere = `${where} AND c.status != 'closed'`;
  const q = (sql, ...p) => db.prepare(sql).all(...p);
  const ageDef = [['0-30', 'First month', 0, 30], ['31-60', 'One to two months', 31, 60], ['61-90', 'Two to three months', 61, 90], ['91-180', 'Three to six months', 91, 180], ['181-', 'More than six months', 181, 100000]];
  const ageRows = q(`SELECT CAST(julianday(?) - julianday(c.reported) AS INTEGER) AS days, c.reserve_cents AS r FROM claims c WHERE ${openWhere}`, db.TODAY, ...params);
  const age = ageDef.map(([key, label, lo, hi]) => {
    const rows = ageRows.filter(r => r.days >= lo && r.days <= hi);
    return { key, label, openClaims: rows.length, reserveCents: rows.reduce((a, r) => a + r.r, 0), view: { age: key } };
  });
  const adjRows = q(`SELECT c.adjuster_id AS login, pe.name, pe.left, pe.pay_limit_cents AS limitCents, c.status, c.reserve_cents AS r, c.last_activity,
      (SELECT COALESCE(SUM(amount_cents),0) FROM payments x WHERE x.claim_id = c.id AND x.status = 'waiting') AS w,
      (SELECT COALESCE(SUM(amount_cents),0) FROM payments x WHERE x.claim_id = c.id AND x.status = 'paid') AS p
    FROM claims c LEFT JOIN people pe ON pe.login = c.adjuster_id WHERE ${where}`, ...params);
  const byAdj = new Map();
  for (const r of adjRows) {
    const k = r.login || '';
    const a = byAdj.get(k) || { login: r.login || null, name: r.name || 'Nobody yet', left: r.left || null, limitCents: r.limitCents ?? null, openClaims: 0, overdueClaims: 0, newClaims: 0, reserveCents: 0, paidCents: 0, waitingCents: 0, view: r.login ? { adjusterId: r.login } : { unassigned: true } };
    a.paidCents += r.p; a.waitingCents += r.w;
    if (r.status !== 'closed') { a.openClaims++; a.reserveCents += r.r; if (r.status === 'new') a.newClaims++; if (r.last_activity < db.cutoff30) a.overdueClaims++; }
    byAdj.set(k, a);
  }
  const adjusters = [...byAdj.values()].sort((a, b) => b.openClaims - a.openClaims || (a.name < b.name ? -1 : 1));
  const statusRows = q(`SELECT c.status, COUNT(*) n, SUM(c.reserve_cents) r FROM claims c WHERE ${openWhere} GROUP BY c.status`, ...params);
  const status = STATUSES.map(st => { const r = statusRows.find(x => x.status === st); return { status: st, openClaims: r ? r.n : 0, reserveCents: r ? r.r : 0, view: { status: st } }; });
  const yearAgo = String(Number(db.TODAY.slice(0, 4)) - 1) + db.TODAY.slice(4);
  const prodRows = q(`SELECT p.product, c.status, c.reserve_cents AS r, p.id AS pid, p.premium_cents AS prem, p.start, p.end,
      (SELECT COALESCE(SUM(amount_cents),0) FROM payments x WHERE x.claim_id = c.id AND x.status = 'paid') AS p,
      (SELECT COALESCE(SUM(amount_cents),0) FROM payments x WHERE x.claim_id = c.id AND x.status = 'paid' AND x.date > ?) AS p12
    FROM claims c JOIN policies p ON p.id = c.policy_id WHERE ${where}`, yearAgo, ...params);
  const byProd = new Map(); const seenPol = new Set();
  for (const r of prodRows) {
    const g = byProd.get(r.product) || { product: r.product, openClaims: 0, reserveCents: 0, paidCents: 0, paid12Cents: 0, premiumCents: 0, claims: 0, view: { product: r.product } };
    g.claims++; g.paidCents += r.p; g.paid12Cents += r.p12;
    if (r.status !== 'closed') { g.openClaims++; g.reserveCents += r.r; }
    if (!seenPol.has(r.pid)) { seenPol.add(r.pid); if (r.start <= db.TODAY && (!r.end || r.end >= db.TODAY)) g.premiumCents += r.prem; }
    byProd.set(r.product, g);
  }
  const products = [...byProd.values()].map(g => ({ ...g, ratio: g.premiumCents ? g.paid12Cents / g.premiumCents : null }));
  const byOffice = new Map();
  if (user.role === 'AUDITOR') for (const r of q(`SELECT c.office, c.status, c.reserve_cents AS r, c.last_activity FROM claims c`)) {
    const o = byOffice.get(r.office) || { office: r.office, openClaims: 0, overdueClaims: 0, reserveCents: 0, view: { office: r.office } };
    if (r.status !== 'closed') { o.openClaims++; o.reserveCents += r.r; if (r.last_activity < db.cutoff30) o.overdueClaims++; }
    byOffice.set(r.office, o);
  }
  const monthRows = q(`SELECT substr(x.date,1,7) AS month, SUM(CASE WHEN x.amount_cents > 0 THEN x.amount_cents ELSE 0 END) AS paid, SUM(CASE WHEN x.amount_cents < 0 THEN -x.amount_cents ELSE 0 END) AS back
    FROM payments x ${s.all ? '' : 'JOIN claims c ON c.id = x.claim_id'} WHERE x.status = 'paid' AND x.date > ? ${s.all ? '' : 'AND ' + where} GROUP BY month`, yearAgo, ...(s.all ? [] : params));
  const months = []; const d = new Date(yearAgo + 'T01:00:00Z');
  for (let i = 0; i < 12; i++) { months.push({ month: d.toISOString().slice(0, 7), paidCents: 0, recoveredCents: 0 }); d.setUTCMonth(d.getUTCMonth() + 1); }
  for (const r of monthRows) { const m = months.find(x => x.month === r.month); if (m) { m.paidCents = r.paid; m.recoveredCents = r.back; } }
  const unmatched = db.prepare('SELECT COUNT(*) n, COALESCE(SUM(amount_cents),0) s FROM payments x WHERE claim_id NOT IN (SELECT id FROM claims)').get();
  const issues = {};
  for (const f of ['over-limit', 'paid-not-covered', 'adjuster-left', 'closed-with-reserve', 'not-covered'])
    issues[f] = q(`SELECT COUNT(*) n FROM claims c WHERE ${where} AND c.flags LIKE ?`, ...params, `%"${f}"%`)[0].n;
  return { report: D.report(db, user), age, adjusters, status, products, offices: [...byOffice.values()], months, unmatched, issues, asOf: db.TODAY, scope: s.all ? 'all' : s.team || user.login };
}

export function describeChange(db, e) {
  const name = login => { const p = db.prepare('SELECT name FROM people WHERE login = ?').get(login); return p ? p.name : login; };
  const val = (f, v) => f === 'reserveCents' || f === 'estimateCents' ? (v == null ? 'nothing' : D.money(v)) : f === 'status' ? (STATUSES_LABEL[v] || v) : f === 'adjusterId' ? name(v) : String(v);
  if (e.field === 'payment' || e.field === 'signature') { if (e.to == null) return ''; try { return String(JSON.parse(e.to)); } catch { return String(e.to); } }
  if (e.field === 'status' && e.from == null) return 'opened the claim';
  if (e.field === 'adjusterId' && e.from == null) return `gave the claim to ${val(e.field, e.to)}`;
  if (e.field === 'adjusterId' && e.to == null) return `took the claim back from ${val(e.field, e.from)}`;
  return `changed ${({ reserveCents: 'the amount set aside', estimateCents: 'the estimate', status: 'the status', adjusterId: 'the adjuster' })[e.field] || e.field} from ${val(e.field, e.from)} to ${val(e.field, e.to)}`;
}
const STATUSES_LABEL = { new: 'New', open: 'Open', decided: 'Decided', closed: 'Closed' };

function activity(db, user) {
  const s = D.scopeSql(user); const hide = user.role === 'INTAKE';
  const notes = db.prepare(`SELECT n.written AS at, n.by AS userId, pe.name AS userName, n.claim_id AS claimId, 'note' AS kind, n.note AS text
    FROM notes n JOIN claims c ON c.id = n.claim_id LEFT JOIN people pe ON pe.login = n.by ${s ? 'WHERE ' + s.where : ''} ORDER BY n.written DESC LIMIT 40`).all(...(s ? s.params : []));
  const hist = db.prepare(`SELECT h.at, h.user_id AS userId, pe.name AS userName, h.claim_id AS claimId, h.field AS kind, h.from_value AS fromValue, h.to_value AS toValue
    FROM history h JOIN claims c ON c.id = h.claim_id LEFT JOIN people pe ON pe.login = h.user_id
    ${s || hide ? 'WHERE ' + [s ? s.where : '1=1', hide ? "h.field NOT IN ('payment','signature')" : '1=1'].join(' AND ') : ''} ORDER BY h.at DESC, h.seq DESC LIMIT 40`).all(...(s ? s.params : []));
  const parse = v => { if (v == null) return null; try { return JSON.parse(v); } catch { return v; } };
  return [...notes, ...hist.map(e => ({ ...e, text: describeChange(db, { field: e.kind, from: parse(e.fromValue), to: parse(e.toValue) }) }))]
    .sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 30);
}

export function createApp(db, options = {}) {
  const sessions = new Map();
  const json = (res, status, body, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
    res.end(JSON.stringify(body));
  };
  const fail = (res, e) => {
    if (!(e instanceof D.HttpError)) console.error(e);
    json(res, e instanceof D.HttpError ? e.status : 500, { error: e instanceof D.HttpError ? e.error : 'Something went wrong on our side.' });
  };
  const readBody = req => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 1e6) { reject(new D.HttpError(413, 'That request is too large.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { if (!chunks.length) return resolve({}); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new D.HttpError(400, 'That request could not be read. Send JSON.')); } });
    req.on('error', reject);
  });
  const cookieOf = req => /(?:^|;\s*)hp_session=([A-Za-z0-9_-]+)/.exec(req.headers.cookie || '')?.[1];
  const userOf = req => { const t = cookieOf(req); const u = t && sessions.get(t); return u ? { ...u } : null; };
  const need = req => { const u = userOf(req); if (!u) throw new D.HttpError(401, 'Sign in first.'); return u; };
  const publicUser = p => ({ userId: p.login, name: p.name, role: p.role, team: p.team, paysUpToCents: p.payLimitCents ?? null, left: p.left ?? null });
  const sendFile = (res, file) => {
    const data = fs.readFileSync(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
  };
  const serveStatic = (res, url) => {
    let p = decodeURIComponent(url.pathname);
    if (p === '/' || p === '') p = '/index.html';
    const file = path.normalize(path.join(WEB_DIR, p));
    if (!file.startsWith(WEB_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      if (path.extname(p)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      return sendFile(res, path.join(WEB_DIR, 'index.html'));
    }
    return sendFile(res, file);
  };

  const handlers = {
    'POST /api/session': async req => {
      const body = await readBody(req);
      const person = D.getPerson(db, String(body.userId ?? ''));
      if (!person) throw new D.HttpError(404, 'There is nobody with that login.');
      const token = crypto.randomUUID();
      sessions.set(token, person);
      return { body: publicUser(person), headers: { 'Set-Cookie': `hp_session=${token}; Path=/; HttpOnly; SameSite=Lax` } };
    },
    'GET /api/session': req => { const u = userOf(req); if (!u) throw new D.HttpError(401, 'Sign in first.'); return { body: publicUser(u) }; },
    'DELETE /api/session': req => { const t = cookieOf(req); if (t) sessions.delete(t); return { body: { ok: true }, headers: { 'Set-Cookie': 'hp_session=; Path=/; Max-Age=0' } }; },
    'GET /api/meta': () => ({ body: { ...db.meta, now: db.now() } }),
    'GET /api/whoami': req => ({ body: { user: userOf(req) ? publicUser(userOf(req)) : null } }),
    'GET /api/report': req => { const u = need(req); return { body: D.report(db, u) }; },
    'GET /api/numbers': req => { const u = need(req); return { body: numbers(db, u) }; },
    'GET /api/activity': req => { const u = need(req); return { body: activity(db, u) }; },
    'GET /api/claims': req => { const u = need(req); const s = D.scopeSql(u); return { body: { rows: D.listClaims(db, u, s ? s.where : '1=1', s ? s.params : []), today: db.TODAY } }; },
    'POST /api/claims': async req => { const u = need(req); const b = await readBody(req); return { status: 201, body: D.createClaim(db, u, b) }; },
    'POST /api/claims/bulk': async req => {
      const u = need(req);
      const body = await readBody(req);
      const ids = Array.isArray(body.ids) ? body.ids.slice(0, 5000).map(String) : null;
      if (!ids || !['assign', 'status', 'reserve'].includes(body.action)) throw new D.HttpError(422, 'Choose the claims and what to do with them.');
      const ok = [], failed = [];
      for (const id of [...new Set(ids)]) {
        const patch = { version: D.getClaimRow(db, id)?.version };
        if (body.action === 'assign') patch.adjusterId = body.value || null; else if (body.action === 'status') patch.status = body.value; else patch.reserveCents = body.value;
        try { D.patchClaim(db, u, id, patch); ok.push(id); } catch (e) { failed.push({ id, status: e.status || 500, error: e.message }); }
      }
      return { body: { ok, failed } };
    },
    'POST /api/claims/:id/notes': async req => { const u = need(req); const b = await readBody(req); return { body: D.addNote(db, u, req.params.id, b.note) }; },
    'POST /api/claims/:id/recoveries': async req => { const u = need(req); const b = await readBody(req); return D.createPayment(db, u, req.params.id, b, 'recovery'); },
    'POST /api/claims/:id/payments': async req => { const u = need(req); const b = await readBody(req); return D.createPayment(db, u, req.params.id, b); },
    'POST /api/payments/:id/approve': req => { const u = need(req); return { body: D.approvePayment(db, u, req.params.id) }; },
    'POST /api/payments/:id/void': req => { const u = need(req); return { body: D.voidPayment(db, u, req.params.id) }; },
    'PATCH /api/claims/:id': async req => { const u = need(req); const b = await readBody(req); return { body: D.patchClaim(db, u, req.params.id, b) }; },
    'GET /api/claims/:id/history': req => { const u = need(req); return { body: D.history(db, u, req.params.id) }; },
    'GET /api/claims/:id/detail': req => { const u = need(req); return { body: D.detail(db, u, req.params.id) }; },
    'GET /api/claims/:id/payments': req => {
      const u = need(req);
      if (u.role === 'INTAKE') throw new D.HttpError(403, 'Intake does not handle payments.');
      const c = D.getClaimRow(db, req.params.id);
      if (!c) throw new D.HttpError(404, 'There is no claim with that number.');
      return { body: db.prepare('SELECT * FROM payments WHERE claim_id = ? ORDER BY date, id').all(req.params.id) };
    },
    'GET /api/claims/:id': req => {
      const u = need(req); const c = D.getClaimRow(db, req.params.id);
      if (!c) throw new D.HttpError(404, 'There is no claim with that number.');
      return { body: D.claimShape(db, c, u) };
    },
    'GET /api/payments/waiting': req => {
      const u = need(req);
      if (u.role === 'INTAKE') throw new D.HttpError(403, 'Intake does not handle payments.');
      const s = D.scopeSql(u);
      const rows = db.prepare(`SELECT p.*, c.office, c.adjuster_id AS adjusterId, c.status AS claimStatus, pe.name AS enteredName FROM payments p JOIN claims c ON c.id = p.claim_id
        LEFT JOIN people pe ON pe.login = p.entered_by WHERE p.status = 'waiting' ${s && !s.all ? 'AND ' + s.where : ''} ORDER BY p.date, p.id`).all(...(s && !s.all ? s.params : []));
      return { body: { rows, mine: u.login } };
    },
    'GET /api/unmatched': req => {
      const u = need(req);
      if (u.role === 'INTAKE') throw new D.HttpError(403, 'Intake does not handle payments.');
      return { body: { rows: db.prepare('SELECT p.*, pe.name AS enteredName FROM payments p LEFT JOIN people pe ON pe.login = p.entered_by WHERE p.claim_id NOT IN (SELECT id FROM claims)').all() } };
    },
    'GET /api/customers': req => {
      need(req);
      const q = fold((new URL(req.url, 'http://x').searchParams.get('q') || '').trim());
      let rows = [];
      if (q) {
        const terms = q.split(/\s+/).filter(Boolean);
        rows = db.prepare('SELECT * FROM customers ORDER BY name').all().filter(c => terms.every(t => c.search.includes(t))).slice(0, 25);
      }
      return { body: { rows: rows.map(c => ({ ...c, search: undefined, policies: db.prepare('SELECT id, product, insured, last4, start, end FROM policies WHERE customer_id = ? ORDER BY start DESC').all(c.id) })) } };
    },
    'GET /api/customers/:id': req => {
      const u = need(req); const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
      if (!c) throw new D.HttpError(404, 'There is no customer with that number.');
      const policies = db.prepare('SELECT * FROM policies WHERE customer_id = ? ORDER BY start DESC').all(c.id).map(p => ({ ...p, covers: p.covers.split(' ') }));
      return { body: { customer: c, policies, claims: D.listClaims(db, u, 'c.policy_id IN (SELECT id FROM policies WHERE customer_id = ?)', [c.id]) } };
    },
    'GET /api/policies/:id': req => {
      const u = need(req); const p = D.getPolicy(db, req.params.id);
      if (!p) throw new D.HttpError(404, 'There is no policy with that number.');
      return { body: { policy: p, customer: db.prepare('SELECT * FROM customers WHERE id = ?').get(p.customer_id), claims: D.listClaims(db, u, 'c.policy_id = ?', [p.id]) } };
    },
    'GET /api/people': req => { need(req); return { body: { rows: db.meta.people } }; },
    'POST /api/demo/reset': async req => { await readBody(req); importSeed(db, options.seedDir || SEED_DIR); loadMeta(db); return { body: { ok: true, today: db.TODAY } }; },
  };
  const routes = Object.keys(handlers).map(k => {
    const [method, pattern] = k.split(' '); const keys = [];
    const re = new RegExp('^' + pattern.replace(/:[a-z]+/g, m => { keys.push(m.slice(1)); return '([^/]+)'; }) + '$');
    return { method, re, keys, fn: handlers[k] };
  });
  const publicUserSafe = publicUser;
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      if (!url.pathname.startsWith('/api/')) return serveStatic(res, url);
      const route = routes.find(r => r.method === req.method && r.re.test(url.pathname));
      if (!route) throw new D.HttpError(404, 'There is no such address.');
      const m = route.re.exec(url.pathname);
      req.params = Object.fromEntries(route.keys.map((k, i) => [k, m[i + 1]]));
      const out = await route.fn(req, res);
      json(res, out.status || 200, out.body ?? {}, out.headers || {});
    } catch (e) { if (!res.headersSent) fail(res, e); else res.end(); }
  });
  server.sessions = sessions;
  return server;
}

export async function startServer({ port, dbFile, seedDir = SEED_DIR }) {
  fs.mkdirSync(path.dirname(dbFile), { recursive: true });
  const db = attachHelpers(buildDb(dbFile, seedDir));
  loadMeta(db);
  const server = createApp(db, { seedDir });
  await new Promise((resolve, reject) => { server.on('error', reject); server.listen(port, '0.0.0.0', resolve); });
  return { server, db };
}
export { MONTHS };
