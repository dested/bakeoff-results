// The server. Node's own http and SQLite, nothing else to install.

import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

import { buildDatabase } from './db.mjs';
import {
  getClaim, patchClaim, createClaim, listPayments, createPayment, createRecovery,
  approvePayment, voidPayment, getHistory, addNote, listNotes, report, morning,
  searchPeople, searchCustomers, searchPolicies, customerDetail, policyDetail,
  bulk, analytics, exportCsv, publicPerson, todayISO, buildList,
} from './api.mjs';

const OPEN_API = new Set([
  '/api/session|POST',
  '/api/session/film|POST',
  '/api/film/reset|POST',
  '/api/health|GET',
]);

const here = dirname(fileURLToPath(import.meta.url));
const webRoot = join(here, '..', 'web');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.csv': 'text/csv; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 2 * 1024 * 1024) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}

// ---------------------------------------------------------------- routing

const routes = [];
function route(method, pattern, handler) {
  const keys = [];
  const rx = new RegExp('^' + pattern.split('/').map((seg) => {
    if (seg.startsWith(':')) { keys.push(seg.slice(1)); return '([^/]+)'; }
    return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('/') + '$');
  routes.push({ method, rx, keys, handler });
}

route('POST', '/api/session', async (ctx, m) => {
  const body = ctx.body;
  const userId = body.userId || body.user || body.id;
  if (!userId) throw err(400, 'Say who is signing in.');
  const p = ctx.db.prepare('SELECT * FROM people WHERE id = ?').get(String(userId));
  if (!p) throw err(401, `There is nobody called ${userId} here.`);
  ctx.cookies.hp_session = p.id;
  return { status: 200, body: { ...publicPerson(p), signedInAs: p.name }, cookie: `hp_session=${p.id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=432000` };
});

route('GET', '/api/session', async (ctx) => {
  if (!ctx.person) throw err(401, 'Sign in first.');
  return { status: 200, body: publicPerson(ctx.person), film: !!ctx.film };
});

route('POST', '/api/session/film', async (ctx) => {
  ctx.cookies.hp_film = '1';
  return { status: 200, body: { film: true }, cookie: 'hp_film=1; Path=/; SameSite=Lax; Max-Age=3600' };
});

route('POST', '/api/film/reset', async (ctx) => {
  if (!ctx.film) throw err(400, 'The film store is only used by the film.');
  ctx.resetFilm();
  return { status: 200, body: { reset: true, asOf: ctx.today } };
});

route('POST', '/api/logout', async (ctx) => ({ status: 200, body: { ok: true }, cookie: 'hp_session=; Path=/; Max-Age=0' }));

route('GET', '/api/health', async (ctx) => ({
  status: 200,
  body: { ok: true, asOf: ctx.today, counts: ctx.db.__meta.counts, seedDir: ctx.db.__meta.seedDir, film: !!ctx.film },
}));

route('GET', '/api/meta', async (ctx) => ({
  status: 200,
  body: {
    asOf: ctx.today,
    person: ctx.person ? publicPerson(ctx.person) : null,
    codes: ctx.db.__seed.codes,
    offices: ctx.db.prepare('SELECT DISTINCT office FROM policies ORDER BY office').all().map((r) => r.office),
    people: ctx.db.prepare('SELECT id, name, role, team, pays_up_to_cents AS paysUpToCents, started, left_on AS leftOn FROM people ORDER BY role, name').all()
      .map((r) => ({ ...r, leftOn: r.leftOn })),
    findings: ctx.db.__meta.findings.map((f) => ({ id: f.id, title: f.title, severity: f.severity, detail: f.detail })),
    counts: ctx.db.__meta.counts,
    lastActivity: ctx.db.__meta.lastActivity,
    film: !!ctx.film,
  },
}));

route('GET', '/api/codes', async (ctx) => ({ status: 200, body: ctx.db.__seed.codes }));

route('GET', '/api/people', async (ctx, m, q) => ({ status: 200, body: { people: searchPeople(ctx, q.q) } }));

route('GET', '/api/morning', async (ctx) => ({ status: 200, body: morning(ctx) }));

route('GET', '/api/report', async (ctx) => ({ status: 200, body: report(ctx) }));

route('GET', '/api/analytics', async (ctx) => ({ status: 200, body: analytics(ctx) }));

route('GET', '/api/claims', async (ctx, m, q) => {
  const opts = listOptions(ctx, q);
  const list = buildList(ctx.db, opts);
  return { status: 200, body: list };
});

route('POST', '/api/claims', async (ctx) => createClaim(ctx, ctx.body));

route('POST', '/api/claims/bulk', async (ctx) => bulk(ctx, ctx.body));

route('GET', '/api/claims/:id', async (ctx, m) => ({ status: 200, body: getClaim(ctx, m.id) }));

route('PATCH', '/api/claims/:id', async (ctx, m) => patchClaim(ctx, m.id, ctx.body));
route('PUT', '/api/claims/:id', async (ctx, m) => patchClaim(ctx, m.id, ctx.body));

route('GET', '/api/claims/:id/history', async (ctx, m) => ({ status: 200, body: getHistory(ctx, m.id) }));
route('GET', '/api/claims/:id/notes', async (ctx, m) => ({ status: 200, body: { notes: listNotes(ctx, m.id) } }));
route('POST', '/api/claims/:id/notes', async (ctx, m) => addNote(ctx, m.id, ctx.body));
route('GET', '/api/claims/:id/payments', async (ctx, m) => ({ status: 200, body: listPayments(ctx, m.id) }));
route('POST', '/api/claims/:id/payments', async (ctx, m) => createPayment(ctx, m.id, ctx.body));
route('POST', '/api/claims/:id/recoveries', async (ctx, m) => createRecovery(ctx, m.id, ctx.body));

route('POST', '/api/payments/:id/approve', async (ctx, m) => approvePayment(ctx, m.id));
route('POST', '/api/payments/:id/void', async (ctx, m) => voidPayment(ctx, m.id, ctx.body));

route('GET', '/api/customers', async (ctx, m, q) => ({ status: 200, body: { customers: searchCustomers(ctx, q.q) } }));
route('GET', '/api/customers/:id', async (ctx, m) => ({ status: 200, body: customerDetail(ctx, m.id) }));
route('GET', '/api/policies', async (ctx, m, q) => ({ status: 200, body: { policies: searchPolicies(ctx, q.q) } }));
route('GET', '/api/policies/:id', async (ctx, m) => ({ status: 200, body: policyDetail(ctx, m.id) }));

route('GET', '/api/export', async (ctx, m, q) => {
  const opts = listOptions(ctx, q);
  const out = exportCsv(ctx, opts);
  return {
    status: 200,
    body: out.csv,
    contentType: 'text/csv; charset=utf-8',
    headers: { 'Content-Disposition': `attachment; filename="claims-${ctx.today}.csv"` },
  };
});

function err(status, message, extra) {
  const e = new Error(message);
  e.status = status;
  e.body = { error: message, ...(extra || {}) };
  return e;
}

function listOptions(ctx, q) {
  const sort = q.sort || 'priority';
  return {
    person: ctx.person,
    today: ctx.today,
    q: q.q,
    status: q.status ? String(q.status).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) : null,
    open: q.open === '1' || q.open === 'true',
    mine: q.mine === '1' || q.mine === 'true',
    adjuster: q.adjuster,
    office: q.office,
    product: q.product,
    loss: q.loss,
    covered: q.covered,
    flag: q.flag,
    waiting: q.waiting === '1' || q.waiting === 'true',
    pool: q.pool === '1' || q.pool === 'true',
    unassigned: q.unassigned === '1' || q.unassigned === 'true',
    overdue: q.overdue === '1' || q.overdue === 'true',
    from: q.from, to: q.to,
    sort,
    dir: q.dir || (sort === 'priority' ? 'desc' : 'asc'),
    page: q.page || 1,
    size: q.size || 50,
  };
}

// ---------------------------------------------------------------- request

const stores = { live: null, film: null };
function store(film) {
  if (film) {
    if (!stores.film) stores.film = buildDatabase();
    return stores.film;
  }
  if (!stores.live) stores.live = buildDatabase();
  return stores.live;
}
function resetFilm() {
  if (stores.film) { try { stores.film.close(); } catch { /* ignore */ } }
  stores.film = buildDatabase();
}

function send(res, status, body, contentType, headers) {
  const isText = typeof body === 'string';
  const payload = isText ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': contentType || (isText ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8'),
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    ...(headers || {}),
  });
  res.end(payload);
}

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  rel = normalize(rel).replace(/^(\.\.[/\\])+/, '');
  let file = join(webRoot, rel);
  if (!file.startsWith(webRoot)) { send(res, 403, 'Not allowed', 'text/plain'); return; }
  if (!existsSync(file) || !statSync(file).isFile()) {
    // SPA fallback for unknown non-asset paths
    if (!extname(rel)) {
      file = join(webRoot, 'index.html');
      if (!existsSync(file)) { send(res, 404, 'Not found', 'text/plain'); return; }
    } else {
      send(res, 404, 'Not found', 'text/plain');
      return;
    }
  }
  const ext = extname(file).toLowerCase();
  const body = readFileSync(file);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': body.length,
    'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=60',
  });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const cookies = parseCookies(req.headers.cookie);
  const film = cookies.hp_film === '1';
  let db;
  try {
    db = store(film);
  } catch (e) {
    send(res, 500, { error: 'The data would not load: ' + e.message });
    return;
  }

  if (!pathname.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { send(res, 405, 'Method not allowed'); return; }
    serveStatic(req, res, pathname);
    return;
  }

  const personId = cookies.hp_session;
  let person = null;
  if (personId) {
    const p = db.prepare('SELECT * FROM people WHERE id = ?').get(personId);
    if (p) person = { id: p.id, name: p.name, role: p.role, team: p.team, pays_up_to_cents: p.pays_up_to_cents, started: p.started, left_on: p.left_on };
  }
  const ctx = {
    db, person, film, cookies,
    today: process.env.HP_TODAY ? process.env.HP_TODAY : todayISO(),
    body: {},
    query: Object.fromEntries(url.searchParams.entries()),
    resetFilm,
  };

  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = r.rx.exec(pathname);
    if (!m) continue;
    const params = {};
    r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    if (!OPEN_API.has(pathname + '|' + req.method) && !person) {
      send(res, 401, { error: 'Sign in first. Pick yourself at the door.' });
      return;
    }
    try {
      if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') ctx.body = await readBody(req);
      const out = await r.handler(ctx, params, ctx.query);
      const headers = { ...(out.headers || {}) };
      if (out.cookie) headers['Set-Cookie'] = out.cookie;
      send(res, out.status || 200, out.body, out.contentType, headers);
    } catch (e) {
      const status = e.status || (e.message === 'bad json' ? 400 : e.message === 'too large' ? 413 : 500);
      if (status >= 500) process.stderr.write(`[500] ${req.method} ${pathname}: ${e && e.stack ? e.stack : e}\n`);
      const message = e.body && e.body.error ? e.body.error : (status === 500 ? 'Something went wrong on our side. Nothing was changed.' : e.message);
      send(res, status, { error: message, ...(e.body && e.body.currentVersion != null ? { currentVersion: e.body.currentVersion } : {}) });
    }
    return;
  }

  send(res, 404, { error: `There is no ${req.method} ${pathname} here.` });
});

// api.mjs needs buildList exported for the router above
const port = Number(process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : (process.env.PORT || 8080));
const host = process.argv.includes('--host') ? process.argv[process.argv.indexOf('--host') + 1] : (process.env.HOST || '127.0.0.1');

store(false); // warm the live store so the first request is quick

server.listen(port, host, () => {
  const m = stores.live.__meta;
  process.stdout.write(`Harbor & Pine claims portal\n  http://${host}:${port}/\n  ${m.counts.claims} claims, ${m.counts.customers} customers, ${m.counts.policies} policies, ${m.counts.notes} notes\n  film: http://${host}:${port}/?film=1\n`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 500); });
}
