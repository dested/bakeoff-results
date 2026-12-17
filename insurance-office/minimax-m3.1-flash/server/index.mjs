import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { openDb, getMeta, setMeta, DB_FILE, FILM_DB_FILE, DATA_DIR, ROOT } from './db.mjs';
import { RuleError, scopeClause, claimScope, canSeeMoney, canPay, canChangeClaim, fieldPermission, checkPaymentAllowed, checkApprovalAllowed, money } from './rules.mjs';

// ---------------------------------------------------------------- helpers ---

const DIRS = new Set(['new', 'open', 'decided', 'closed']);

// The records were taken out of the old program on the evening of 1 December
// 2026. The portal works to that day, so every number is the same every time
// it is opened, and the film always starts from the same morning.
const SNAPSHOT_DAY = '2026-12-01';

function businessDay(db) {
  try {
    const row = db.prepare("SELECT value FROM meta WHERE key = 'business_date'").get();
    return row ? row.value : SNAPSHOT_DAY;
  } catch {
    return SNAPSHOT_DAY;
  }
}

function nowStamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function json(res, status, body, headers = {}) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...headers,
  });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 2e6) { reject(new RuleError('That is too much to send.', 413)); req.destroy(); }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); }
      catch { reject(new RuleError('That request was not understood.')); }
    });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie;
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

// --------------------------------------------------------------- database ---

let mainDb = openDb(DB_FILE, { create: true });
let filmDb = null;
let filmRevision = null;

function revision(db) {
  return getMeta(db, 'revision') || '0';
}

function bumpRevision(db) {
  const next = String(Number(revision(db)) + 1);
  setMeta(db, 'revision', next);
  return next;
}

function ensureFilmDb() {
  const want = revision(mainDb);
  if (filmDb && filmRevision === want) return filmDb;
  try {
    if (fs.existsSync(FILM_DB_FILE)) fs.rmSync(FILM_DB_FILE);
  } catch { /* ignore */ }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  mainDb.exec(`VACUUM INTO '${FILM_DB_FILE.replace(/'/g, "''")}'`);
  if (filmDb) { try { filmDb.close(); } catch { /* ignore */ } }
  filmDb = openDb(FILM_DB_FILE);
  filmRevision = want;
  return filmDb;
}

// A fresh copy of the database for the film, so nothing the film does is kept.
function dbFor(req) {
  if (req.headers['x-film'] === '1') return ensureFilmDb();
  return mainDb;
}

// --------------------------------------------------------------- context ----

function buildContext(db) {
  const people = new Map();
  for (const p of db.prepare('SELECT * FROM people').all()) people.set(p.id, p);
  const policies = new Map();
  for (const p of db.prepare('SELECT * FROM policies').all()) policies.set(p.id, p);
  const teamMembers = new Map();
  for (const p of people.values()) {
    if (!p.team) continue;
    if (!teamMembers.has(p.team)) teamMembers.set(p.team, []);
    teamMembers.get(p.team).push(p);
  }
  return { people, policies, teamMembers, db };
}

function sessionUser(req, ctx) {
  const token = parseCookies(req).hp_session;
  if (!token) return null;
  const row = ctx.db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token);
  if (!row) return null;
  return ctx.people.get(row.user_id) || null;
}

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id, name: u.name, role: u.role, team: u.team,
    paysUpToCents: u.pays_up_to_cents, started: u.started, left: u.left_on,
  };
}

// ------------------------------------------------------------ claim shape ---

function claimShape(db, claim, user) {
  const paidRow = db.prepare("SELECT COALESCE(SUM(amount_cents),0) AS s FROM payments WHERE claim_id = ? AND status = 'paid'").get(claim.id);
  return {
    id: claim.id,
    status: claim.status,
    policyId: claim.policy_id,
    lossDate: claim.loss_date,
    adjusterId: claim.adjuster_id || null,
    reserveCents: claim.reserve_cents ?? 0,
    paidCents: canSeeMoney(user) ? paidRow.s : null,
    covered: !!claim.covered,
    version: claim.version,
  };
}

function getClaim(db, id) {
  return db.prepare('SELECT * FROM claims WHERE id = ?').get(id) || null;
}

function addHistory(db, claimId, userId, field, from, to, kind = 'change') {
  const at = businessDay(db);
  db.prepare('INSERT INTO history (claim_id, at, at_ts, user_id, field, from_v, to_v, kind) VALUES (?,?,?,?,?,?,?,?)')
    .run(claimId, at, nowStamp(), userId, field, from == null ? null : String(from), to == null ? null : String(to), kind);
}

// ------------------------------------------------------------ list queries --

const CLAIM_SELECT = `
  SELECT c.id, c.status, c.policy_id, c.office, c.adjuster_id, c.loss, c.loss_date, c.reported, c.closed,
         c.estimate_cents, c.reserve_cents, c.covered, c.coverage_note, c.last_activity, c.version,
         p.product, p.limit_cents, p.deductible_cents, p.premium_cents, p.customer_id, p.insured,
         cu.name AS customer_name, cu.town AS customer_town,
         (SELECT COALESCE(SUM(amount_cents),0) FROM payments WHERE claim_id = c.id AND status='paid') AS paid_cents,
         (SELECT COUNT(*) FROM payments WHERE claim_id = c.id AND status='waiting') AS waiting_count,
         (SELECT COUNT(*) FROM notes WHERE claim_id = c.id) AS note_count,
         CAST(julianday(?) - julianday(c.reported) AS INTEGER) AS age_days,
         CAST(julianday(?) - julianday(c.last_activity) AS INTEGER) AS days_since,
         (SELECT COUNT(*) FROM flags WHERE claim_id = c.id) AS flag_count
  FROM claims c
  JOIN policies p ON p.id = c.policy_id
  JOIN customers cu ON cu.id = p.customer_id
`;

function buildFilter(query, user, ctx) {
  const where = [];
  const params = [];
  const scope = query.get('scope') || defaultScope(user);
  if (scope === 'mine') {
    where.push('c.adjuster_id = ?'); params.push(user.id);
  } else if (scope === 'unassigned') {
    where.push('c.adjuster_id IS NULL');
  } else if (scope === 'team') {
    const s = scopeClause(user, ctx, 'c');
    where.push(s.sql); params.push(...s.params);
  } else if (scope === 'all') {
    if (user.role === 'ADJUSTER') { where.push('c.adjuster_id = ?'); params.push(user.id); }
    else if (user.role === 'SUPERVISOR') { const s = scopeClause(user, ctx, 'c'); where.push(s.sql); params.push(...s.params); }
  } else if (scope === 'open-team') {
    const s = scopeClause(user, ctx, 'c');
    where.push(`c.status <> 'closed'`); where.push(s.sql); params.push(...s.params);
  }
  const status = (query.get('status') || '').split(',').filter(Boolean);
  if (status.length) {
    where.push(`c.status IN (${status.map(() => '?').join(',')})`);
    params.push(...status);
  }
  const office = query.get('office');
  if (office) { where.push('c.office = ?'); params.push(office); }
  const adjuster = query.get('adjuster');
  if (adjuster) { where.push('c.adjuster_id = ?'); params.push(adjuster); }
  const loss = query.get('loss');
  if (loss) { where.push(`c.loss IN (${loss.split(',').map(() => '?').join(',')})`); params.push(...loss.split(',')); }
  const product = query.get('product');
  if (product) { where.push(`p.product IN (${product.split(',').map(() => '?').join(',')})`); params.push(...product.split(',')); }
  const ids = (query.get('ids') || '').split(',').filter(Boolean);
  if (ids.length) {
    where.push(`c.id IN (${ids.map(() => '?').join(',')})`);
    params.push(...ids);
  }
  const q = (query.get('q') || '').trim();
  if (q) {
    const like = `%${q.toLowerCase()}%`;
    where.push(`(lower(c.id) LIKE ? OR lower(c.policy_id) LIKE ? OR lower(cu.name) LIKE ? OR lower(cu.id) LIKE ?
                 OR lower(p.insured) LIKE ? OR lower(COALESCE(c.what_happened,'')) LIKE ? OR lower(COALESCE(c.place,'')) LIKE ?
                 OR lower(COALESCE(c.adjuster_id,'')) LIKE ?)`);
    params.push(like, like, like, like, like, like, like, like);
  }
  const flag = (query.get('flag') || '').split(',').filter(Boolean);
  for (const f of flag) {
    if (f === 'overdue') where.push(`c.status <> 'closed' AND julianday(?) - julianday(c.last_activity) > 30`);
    if (f === 'uncovered') where.push('c.covered = 0');
    if (f === 'waiting') where.push(`EXISTS (SELECT 1 FROM payments w WHERE w.claim_id = c.id AND w.status='waiting')`);
    if (f === 'unassigned') where.push('c.adjuster_id IS NULL');
    if (f === 'flagged') where.push(`EXISTS (SELECT 1 FROM flags fl WHERE fl.claim_id = c.id)`);
    if (f === 'no-estimate') where.push('c.estimate_cents IS NULL');
    if (f === 'over-limit') where.push(`(SELECT COALESCE(SUM(amount_cents),0) FROM payments WHERE claim_id=c.id AND status='paid') > p.limit_cents`);
  }
  if (flag.includes('overdue')) params.push(businessDay(ctx.db));
  return { where, params };
}

function defaultScope(user) {
  if (user.role === 'ADJUSTER') return 'mine';
  if (user.role === 'SUPERVISOR') return 'team';
  return 'all';
}

const SORTS = {
  id: 'c.id', status: 'c.status', reported: 'c.reported', lossDate: 'c.loss_date',
  reserve: 'c.reserve_cents', paid: 'paid_cents', age: 'age_days', lastActivity: 'c.last_activity',
  customer: 'cu.name', product: 'p.product', limit: 'p.limit_cents', loss: 'c.loss',
  adjuster: 'c.adjuster_id', estimate: 'c.estimate_cents',
};

function listClaims(db, ctx, user, query, { page = 1, pageSize = 50 } = {}) {
  const f = buildFilter(query, user, ctx);
  const where = f.where.length ? `WHERE ${f.where.join(' AND ')}` : '';
  const sortKey = SORTS[query.get('sort')] || 'c.reported';
  const dir = (query.get('dir') || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  const t = businessDay(ctx.db);
  const total = db.prepare(`SELECT COUNT(*) AS n FROM claims c JOIN policies p ON p.id=c.policy_id JOIN customers cu ON cu.id=p.customer_id ${where}`).get(...f.params).n;
  const rows = db.prepare(`${CLAIM_SELECT} ${where} ORDER BY ${sortKey} ${dir}, c.id ASC LIMIT ? OFFSET ?`)
    .all(t, t, ...f.params, pageSize, (page - 1) * pageSize);
  return { rows, total, page, pageSize };
}

// ----------------------------------------------------------------- routes ---

const routes = [];
const route = (method, pattern, handler) => routes.push({ method, pattern, handler });

function match(method, pathname) {
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = pathname.match(r.pattern);
    if (m) return { handler: r.handler, params: m.slice(1).map((x) => decodeURIComponent(x)) };
  }
  return null;
}

// session
route('POST', /^\/api\/session$/, async (req, res, ctx, body) => {
  const userId = String(body.userId || body.id || '').trim();
  const user = ctx.people.get(userId);
  if (!user) throw new RuleError('We do not know anybody by that name.', 401);
  const token = crypto.randomBytes(18).toString('hex');
  ctx.db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)').run(token, user.id, nowStamp());
  const cookie = `hp_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`;
  json(res, 200, { user: publicUser(user) }, { 'set-cookie': cookie });
});

route('GET', /^\/api\/session$/, async (req, res, ctx) => {
  const user = sessionUser(req, ctx);
  json(res, 200, { user: publicUser(user) });
});

route('DELETE', /^\/api\/session$/, async (req, res, ctx) => {
  const token = parseCookies(req).hp_session;
  if (token) ctx.db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  json(res, 200, { ok: true }, { 'set-cookie': 'hp_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
});

route('GET', /^\/api\/people$/, async (req, res, ctx) => {
  const rows = ctx.db.prepare('SELECT * FROM people ORDER BY role, name').all();
  json(res, 200, { people: rows.map((p) => ({ ...publicUser(p), paysUpToCents: p.pays_up_to_cents })) });
});

// claims list
route('GET', /^\/api\/claims$/, async (req, res, ctx, body, url) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const page = Math.max(1, Number(url.searchParams.get('page') || 1));
  const pageSize = Math.min(500, Math.max(1, Number(url.searchParams.get('pageSize') || 50)));
  const out = listClaims(ctx.db, ctx, user, url.searchParams, { page, pageSize });
  json(res, 200, {
    rows: out.rows.map((r) => shapeRow(r, user)),
    total: out.total,
    page: out.page,
    pageSize: out.pageSize,
  });
});

function shapeRow(r, user) {
  // intake never sees the money on a claim
  const showMoney = !user || canSeeMoney(user);
  return {
    id: r.id, status: r.status, policyId: r.policy_id, customerId: r.customer_id,
    customerName: r.customer_name, town: r.customer_town, product: r.product, insured: r.insured,
    office: r.office, adjusterId: r.adjuster_id, loss: r.loss, lossDate: r.loss_date,
    reported: r.reported, closed: r.closed, estimateCents: r.estimate_cents, reserveCents: showMoney ? r.reserve_cents : null,
    paidCents: showMoney ? r.paid_cents : null, limitCents: r.limit_cents, deductibleCents: r.deductible_cents,
    premiumCents: r.premium_cents, covered: !!r.covered, coverageNote: r.coverage_note,
    lastActivity: r.last_activity, ageDays: r.age_days, daysSince: r.days_since,
    waitingCount: r.waiting_count, noteCount: r.note_count, flagCount: r.flag_count, version: r.version,
  };
}

// export
route('GET', /^\/api\/claims\/export$/, async (req, res, ctx, body, url) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const out = listClaims(ctx.db, ctx, user, url.searchParams, { page: 1, pageSize: 100000 });
  const header = ['Claim', 'Status', 'Customer', 'Policy', 'Product', 'Loss', 'Loss date', 'Reported',
    'Adjuster', 'Office', 'Estimate', 'Deductible', 'Limit', 'Reserve', 'Paid', 'Covered', 'Age (days)',
    'Last activity', 'Notes'];
  const lines = [header.join(',')];
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const money = canSeeMoney(user);
  for (const r of out.rows) {
    lines.push([
      r.id, r.status, r.customer_name, r.policy_id, r.product, r.loss, r.loss_date, r.reported,
      r.adjuster_id || '', r.office, cents(r.estimate_cents), cents(r.deductible_cents), cents(r.limit_cents),
      money ? cents(r.reserve_cents) : '', money ? cents(r.paid_cents) : '',
      r.covered ? 'yes' : 'no', r.age_days, r.last_activity, r.note_count,
    ].map(q).join(','));
  }
  const csv = lines.join('\n');
  res.writeHead(200, {
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="claims-${businessDay(ctx.db)}.csv"`,
    'cache-control': 'no-store',
  });
  res.end(csv);
});

function cents(v) {
  if (v == null) return '';
  return (v / 100).toFixed(2);
}

// one claim
route('GET', /^\/api\/claims\/([\w-]+)$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const claim = getClaim(ctx.db, params[0]);
  if (!claim) throw new RuleError('That claim is not in the system.', 404);
  if (!claimScope(user, claim, ctx)) throw new RuleError('This claim is not yours to look at.', 403);
  json(res, 200, claimShape(ctx.db, claim, user));
});

route('GET', /^\/api\/claims\/([\w-]+)\/full$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const claim = getClaim(ctx.db, params[0]);
  if (!claim) throw new RuleError('That claim is not in the system.', 404);
  if (!claimScope(user, claim, ctx)) throw new RuleError('This claim is not yours to look at.', 403);
  json(res, 200, fullClaim(ctx, user, claim));
});

function fullClaim(ctx, user, claim) {
  const db = ctx.db;
  const policy = ctx.policies.get(claim.policy_id);
  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(policy?.customer_id);
  const adjuster = claim.adjuster_id ? ctx.people.get(claim.adjuster_id) : null;
  const payments = db.prepare('SELECT * FROM payments WHERE claim_id = ? ORDER BY date, id').all(claim.id);
  const notes = db.prepare('SELECT * FROM notes WHERE claim_id = ? ORDER BY written_at, id').all(claim.id);
  const history = db.prepare('SELECT * FROM history WHERE claim_id = ? ORDER BY id').all(claim.id);
  const flags = db.prepare('SELECT * FROM flags WHERE claim_id = ? OR payment_id IN (SELECT id FROM payments WHERE claim_id = ?) ORDER BY severity, id').all(claim.id, claim.id);
  const paid = payments.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount_cents, 0);
  const waiting = payments.filter((p) => p.status === 'waiting').reduce((s, p) => s + p.amount_cents, 0);
  const recovered = payments.filter((p) => p.status === 'paid' && p.amount_cents < 0).reduce((s, p) => s + p.amount_cents, 0);
  const otherPolicies = customer
    ? db.prepare('SELECT id, product, start, end FROM policies WHERE customer_id = ? ORDER BY start DESC').all(customer.id)
    : [];
  const claimFlags = db.prepare('SELECT * FROM flags WHERE claim_id = ? ORDER BY severity, id').all(claim.id);
  return {
    claim: { ...claimShape(db, claim, user), estimateCents: claim.estimate_cents, covered: !!claim.covered,
      coverageNote: claim.coverage_note, whatHappened: claim.what_happened, place: claim.place,
      closed: claim.closed, deductibleApplied: !!claim.deductible_applied, loss: claim.loss,
      office: claim.office, noteCount: notes.length, paymentCount: payments.length },
    policy: policy ? {
      id: policy.id, customerId: policy.customer_id, office: policy.office, product: policy.product,
      insured: policy.insured, covers: (policy.covers || '').split(/\s+/).filter(Boolean),
      limitCents: policy.limit_cents, deductibleCents: policy.deductible_cents, premiumCents: policy.premium_cents,
      start: policy.start, end: policy.end, endedBecause: policy.ended_because,
    } : null,
    customer: customer ? {
      id: customer.id, name: customer.name, born: customer.born, phone: customer.phone,
      email: customer.email, address: customer.address, town: customer.town, since: customer.since,
    } : null,
    adjuster: adjuster ? publicUser(adjuster) : null,
    payments: canSeeMoney(user) ? payments.map((p) => ({
      id: p.id, date: p.date, payee: p.payee, amountCents: p.amount_cents, status: p.status,
      enteredBy: p.entered_by, signedBy: p.signed_by, kind: p.kind, note: p.note,
    })) : [],
    notes: notes.map((n) => ({ id: n.id, writtenAt: n.written_at, by: n.by_id, body: n.body })),
    history: history.map((h) => ({ at: h.at, atTime: h.at_ts, userId: h.user_id, field: h.field, from: h.from_v, to: h.to_v, kind: h.kind })),
    flags: canSeeMoney(user) ? claimFlags.map((f) => ({ kind: f.kind, severity: f.severity, message: f.message })) : [],
    money: canSeeMoney(user) ? {
      paidCents: paid, waitingCents: waiting, recoveredCents: recovered,
      remainingCents: policy ? Math.max(0, policy.limit_cents - paid) : null,
      limitCents: policy?.limit_cents ?? null,
      deductibleCents: policy?.deductible_cents ?? null,
    } : null,
    otherPolicies: otherPolicies.map((p) => ({ id: p.id, product: p.product, start: p.start, end: p.end })),
  };
}

// change a claim
route('PATCH', /^\/api\/claims\/([\w-]+)$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const claim = getClaim(ctx.db, params[0]);
  if (!claim) throw new RuleError('That claim is not in the system.', 404);
  if (!canChangeClaim(user, claim, ctx)) throw new RuleError('This claim is not yours to change.', 403);

  const changes = [];
  if (body.status !== undefined) {
    const status = String(body.status);
    if (!DIRS.has(status)) throw new RuleError('That is not a state a claim can be in.');
    if (!fieldPermission(user, 'status')) throw new RuleError('You cannot move a claim on.', 403);
    if (status !== claim.status) {
      if (status === 'closed') {
        const waiting = ctx.db.prepare("SELECT COUNT(*) AS n FROM payments WHERE claim_id = ? AND status = 'waiting'").get(claim.id).n;
        if (waiting > 0) throw new RuleError('There is a payment still waiting for a signature on this claim. Sign it off first.');
      }
      changes.push({ field: 'status', from: claim.status, to: status });
    }
  }
  if (body.reserveCents !== undefined) {
    if (!fieldPermission(user, 'reserveCents')) throw new RuleError('You cannot set the money aside.', 403);
    const value = Number(body.reserveCents);
    if (!Number.isFinite(value) || value < 0 || !Number.isInteger(value)) throw new RuleError('Put in a whole amount of money, please.');
    if (value !== claim.reserve_cents) changes.push({ field: 'reserveCents', from: claim.reserve_cents, to: value });
  }
  if (body.adjusterId !== undefined) {
    if (!fieldPermission(user, 'adjusterId')) throw new RuleError('Only a supervisor can move work around.', 403);
    const value = body.adjusterId ? String(body.adjusterId) : null;
    if (value) {
      const target = ctx.people.get(value);
      if (!target) throw new RuleError('We do not know anybody by that name.');
      if (target.role !== 'ADJUSTER' && target.role !== 'SUPERVISOR') throw new RuleError('Claims are worked by adjusters.');
      if (target.left_on) throw new RuleError(`${target.name} left the company on ${target.left_on}.`);
      if (target.team && claim.office && target.team !== claim.office) {
        throw new RuleError(`${target.name} works in ${target.team}, and this claim belongs to ${claim.office}.`);
      }
    }
    if (value !== claim.adjuster_id) changes.push({ field: 'adjusterId', from: claim.adjuster_id, to: value });
  }
  if (body.estimateCents !== undefined) {
    if (!fieldPermission(user, 'reserveCents')) throw new RuleError('You cannot change the estimate.', 403);
    const value = Number(body.estimateCents);
    if (!Number.isFinite(value) || value < 0 || !Number.isInteger(value)) throw new RuleError('Put in a whole amount of money, please.');
    if (value !== claim.estimate_cents) changes.push({ field: 'estimateCents', from: claim.estimate_cents, to: value });
  }

  // The rules are checked before the version, so a claim that cannot be
  // changed at all says why, whatever else has happened to it.
  if (body.version != null && Number(body.version) !== claim.version) {
    json(res, 409, {
      error: 'Somebody else changed this claim while you had it open. Look at the change, then try again.',
      version: claim.version, current: claimShape(ctx.db, claim, user),
    });
    return;
  }

  if (!changes.length) {
    json(res, 200, claimShape(ctx.db, claim, user));
    return;
  }

  const sets = [];
  const params2 = [];
  for (const c of changes) {
    if (c.field === 'status') {
      sets.push('status = ?'); params2.push(c.to);
      sets.push('closed = ?'); params2.push(c.to === 'closed' ? businessDay(ctx.db) : null);
    } else if (c.field === 'reserveCents') { sets.push('reserve_cents = ?'); params2.push(c.to); }
    else if (c.field === 'estimateCents') { sets.push('estimate_cents = ?'); params2.push(c.to); }
    else if (c.field === 'adjusterId') { sets.push('adjuster_id = ?'); params2.push(c.to); }
  }
  sets.push('version = version + 1');
  sets.push('updated_at = ?'); params2.push(nowStamp());
  ctx.db.prepare(`UPDATE claims SET ${sets.join(', ')} WHERE id = ?`).run(...params2, claim.id);
  for (const c of changes) addHistory(ctx.db, claim.id, user.id, c.field, c.from, c.to);
  bumpRevision(ctx.db);
  const fresh = getClaim(ctx.db, claim.id);
  json(res, 200, claimShape(ctx.db, fresh, user));
});

// notes
route('POST', /^\/api\/claims\/([\w-]+)\/notes$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const claim = getClaim(ctx.db, params[0]);
  if (!claim) throw new RuleError('That claim is not in the system.', 404);
  if (!claimScope(user, claim, ctx)) throw new RuleError('This claim is not yours to write on.', 403);
  if (user.role === 'AUDITOR') throw new RuleError('Auditors read everything and change nothing.', 403);
  const text = String(body.body || body.text || '').trim();
  if (!text) throw new RuleError('There is nothing in the note.');
  if (text.length > 4000) throw new RuleError('That note is too long.');
  const ts = nowStamp();
  const info = ctx.db.prepare('INSERT INTO notes (claim_id, written_at, by_id, body) VALUES (?,?,?,?)').run(claim.id, ts, user.id, text);
  addHistory(ctx.db, claim.id, user.id, 'note', null, String(info.lastInsertRowid), 'note');
  ctx.db.prepare('UPDATE claims SET last_activity = ?, updated_at = ? WHERE id = ?').run(businessDay(ctx.db), ts, claim.id);
  bumpRevision(ctx.db);
  json(res, 200, { id: Number(info.lastInsertRowid), writtenAt: ts, by: user.id, body: text });
});

// payments on a claim
route('GET', /^\/api\/claims\/([\w-]+)\/payments$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const claim = getClaim(ctx.db, params[0]);
  if (!claim) throw new RuleError('That claim is not in the system.', 404);
  if (!claimScope(user, claim, ctx)) throw new RuleError('This claim is not yours to look at.', 403);
  if (!canSeeMoney(user)) throw new RuleError('Payments are not part of the intake view.', 403);
  const rows = ctx.db.prepare('SELECT * FROM payments WHERE claim_id = ? ORDER BY date, id').all(claim.id);
  json(res, 200, { payments: rows.map((p) => ({ id: p.id, date: p.date, payee: p.payee, amountCents: p.amount_cents, status: p.status, enteredBy: p.entered_by, signedBy: p.signed_by, kind: p.kind })) });
});

// make a payment
route('POST', /^\/api\/claims\/([\w-]+)\/payments$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const claim = getClaim(ctx.db, params[0]);
  if (!claim) throw new RuleError('That claim is not in the system.', 404);

  const key = String(body.key || '').trim();
  if (!key) throw new RuleError('That payment needs a key, so it cannot be sent twice.');
  const existing = ctx.db.prepare('SELECT id, status FROM payments WHERE idem_key = ?').get(key);
  if (existing) {
    json(res, 200, { id: existing.id, status: existing.status });
    return;
  }

  const policy = checkPaymentAllowed(user, claim, ctx);
  const amount = Number(body.amountCents);
  if (!Number.isFinite(amount) || !Number.isInteger(amount)) throw new RuleError('Put in a whole amount of money, please.');
  if (amount <= 0) throw new RuleError('A payment has to be more than nothing.');
  const payee = String(body.payee || '').trim();
  if (!payee) throw new RuleError('Say who the money is going to.');

  const paidSoFar = ctx.db.prepare("SELECT COALESCE(SUM(amount_cents),0) AS s FROM payments WHERE claim_id = ? AND status = 'paid'").get(claim.id).s;
  const heldSoFar = ctx.db.prepare("SELECT COALESCE(SUM(amount_cents),0) AS s FROM payments WHERE claim_id = ? AND status = 'waiting'").get(claim.id).s;
  if (paidSoFar + heldSoFar + amount > policy.limit_cents) {
    throw new RuleError(`That is more than the policy allows. This claim has ${money(policy.limit_cents - paidSoFar - heldSoFar)} left of its ${money(policy.limit_cents)} limit.`);
  }

  const limit = user.pays_up_to_cents ?? 0;
  const needsSignature = limit > 0 && amount > limit;
  const status = needsSignature ? 'waiting' : 'paid';
  const id = nextPaymentId(ctx.db);
  const ts = nowStamp();
  ctx.db.prepare(`INSERT INTO payments (id, claim_id, date, payee, amount_cents, status, entered_by, signed_by, idem_key, kind, note, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, claim.id, businessDay(ctx.db), payee, amount, status, user.id, null, key, 'payment', body.note || null, ts);
  addHistory(ctx.db, claim.id, user.id, 'payment', null, `${id} ${money(amount)} ${status === 'waiting' ? 'waiting for a signature' : 'paid'}`, 'payment');
  if (!claim.deductible_applied) {
    ctx.db.prepare('UPDATE claims SET deductible_applied = 1 WHERE id = ?').run(claim.id);
  }
  ctx.db.prepare('UPDATE claims SET last_activity = ?, updated_at = ?, version = version + 1 WHERE id = ?').run(businessDay(ctx.db), ts, claim.id);
  bumpRevision(ctx.db);
  json(res, 200, { id, status });
});

// record money coming back
route('POST', /^\/api\/claims\/([\w-]+)\/recoveries$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const claim = getClaim(ctx.db, params[0]);
  if (!claim) throw new RuleError('That claim is not in the system.', 404);
  if (!canPay(user, claim, ctx)) throw new RuleError('You cannot put money on this claim.', 403);
  const key = String(body.key || '').trim();
  if (!key) throw new RuleError('That recovery needs a key, so it cannot be entered twice.');
  const existing = ctx.db.prepare('SELECT id, status FROM payments WHERE idem_key = ?').get(key);
  if (existing) { json(res, 200, { id: existing.id, status: existing.status }); return; }
  const amount = Number(body.amountCents);
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) throw new RuleError('Put in a whole amount of money, please.');
  const id = nextPaymentId(ctx.db);
  const ts = nowStamp();
  ctx.db.prepare(`INSERT INTO payments (id, claim_id, date, payee, amount_cents, status, entered_by, signed_by, idem_key, kind, note, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, claim.id, businessDay(ctx.db), String(body.payee || '').trim() || 'Money recovered', -amount, 'paid', user.id, null, key, 'recovery', body.note || null, ts);
  addHistory(ctx.db, claim.id, user.id, 'recovery', null, `${id} ${money(-amount)} recovered`, 'payment');
  ctx.db.prepare('UPDATE claims SET last_activity = ?, updated_at = ?, version = version + 1 WHERE id = ?').run(businessDay(ctx.db), ts, claim.id);
  bumpRevision(ctx.db);
  json(res, 200, { id, status: 'paid' });
});

function nextPaymentId(db) {
  const row = db.prepare("SELECT value FROM meta WHERE key = 'next_payment_number'").get();
  let n = row ? Number(row.value) : 31351;
  while (db.prepare('SELECT 1 FROM payments WHERE id = ?').get(`P${n}`)) n++;
  db.prepare("INSERT INTO meta(key,value) VALUES('next_payment_number', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(String(n + 1));
  return `P${n}`;
}

// approve a payment
route('POST', /^\/api\/payments\/([\w-]+)\/approve$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const payment = ctx.db.prepare('SELECT * FROM payments WHERE id = ?').get(params[0]);
  if (!payment) throw new RuleError('That payment is not in the system.', 404);
  checkApprovalAllowed(user, payment, ctx);
  if (payment.status === 'paid') throw new RuleError('That payment has already gone out.');
  if (payment.status === 'void') throw new RuleError('That payment was stopped and cannot be signed.');
  const claim = getClaim(ctx.db, payment.claim_id);
  const policy = claim ? ctx.policies.get(claim.policy_id) : null;
  if (policy) {
    const paidSoFar = ctx.db.prepare("SELECT COALESCE(SUM(amount_cents),0) AS s FROM payments WHERE claim_id = ? AND status = 'paid'").get(payment.claim_id).s;
    const heldSoFar = ctx.db.prepare("SELECT COALESCE(SUM(amount_cents),0) AS s FROM payments WHERE claim_id = ? AND status = 'waiting'").get(payment.claim_id).s;
    if (paidSoFar + heldSoFar > policy.limit_cents) {
      throw new RuleError(`Signing this off would put the claim over its ${money(policy.limit_cents)} limit.`);
    }
  }
  const ts = nowStamp();
  ctx.db.prepare("UPDATE payments SET status = 'paid', signed_by = ? WHERE id = ?").run(user.id, payment.id);
  addHistory(ctx.db, payment.claim_id, user.id, 'payment approved', payment.id, `${payment.id} paid`, 'payment');
  ctx.db.prepare('UPDATE claims SET last_activity = ?, updated_at = ?, version = version + 1 WHERE id = ?').run(businessDay(ctx.db), ts, payment.claim_id);
  bumpRevision(ctx.db);
  json(res, 200, { id: payment.id, status: 'paid' });
});

// stop a payment that has not gone out
route('POST', /^\/api\/payments\/([\w-]+)\/void$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  if (user.role !== 'SUPERVISOR') throw new RuleError('Only a supervisor can stop a payment.', 403);
  const payment = ctx.db.prepare('SELECT * FROM payments WHERE id = ?').get(params[0]);
  if (!payment) throw new RuleError('That payment is not in the system.', 404);
  if (payment.status === 'paid') throw new RuleError('That payment has already gone out.');
  ctx.db.prepare("UPDATE payments SET status = 'void' WHERE id = ?").run(payment.id);
  addHistory(ctx.db, payment.claim_id, user.id, 'payment stopped', payment.id, `${payment.id} stopped`, 'payment');
  ctx.db.prepare('UPDATE claims SET version = version + 1, updated_at = ? WHERE id = ?').run(nowStamp(), payment.claim_id);
  bumpRevision(ctx.db);
  json(res, 200, { id: payment.id, status: 'void' });
});

// history
route('GET', /^\/api\/claims\/([\w-]+)\/history$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const claim = getClaim(ctx.db, params[0]);
  if (!claim) throw new RuleError('That claim is not in the system.', 404);
  if (!claimScope(user, claim, ctx)) throw new RuleError('This claim is not yours to look at.', 403);
  const rows = ctx.db.prepare('SELECT * FROM history WHERE claim_id = ? ORDER BY id ASC').all(claim.id);
  json(res, 200, rows.map((h) => ({ at: h.at, userId: h.user_id, field: h.field, from: h.from_v, to: h.to_v })));
});

// report
route('GET', /^\/api\/report$/, async (req, res, ctx) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  if (user.role === 'INTAKE') throw new RuleError('The money report is not part of the intake view.', 403);
  const scope = scopeClause(user, ctx, 'c');
  const t = businessDay(ctx.db);
  const row = ctx.db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN c.status <> 'closed' THEN 1 ELSE 0 END), 0) AS openClaims,
      COALESCE(SUM(CASE WHEN c.status <> 'closed' THEN c.reserve_cents ELSE 0 END), 0) AS openReserveCents,
      COALESCE((SELECT SUM(p.amount_cents) FROM payments p JOIN claims c2 ON c2.id = p.claim_id
                WHERE p.status = 'paid' AND ${scope.sql.replace(/\bc\./g, 'c2.')}), 0) AS paidCents,
      COALESCE(SUM(CASE WHEN c.status <> 'closed' AND julianday(?) - julianday(c.last_activity) > 30 THEN 1 ELSE 0 END), 0) AS overdueClaims
    FROM claims c WHERE ${scope.sql}`).get(...scope.params, t, ...scope.params);
  json(res, 200, {
    openClaims: row.openClaims,
    openReserveCents: row.openReserveCents,
    paidCents: row.paidCents,
    overdueClaims: row.overdueClaims,
  });
});

// numbers for the dashboard
route('GET', /^\/api\/reports\/dashboard$/, async (req, res, ctx, body, url) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const scope = scopeClause(user, ctx, 'c');
  const t = businessDay(ctx.db);
  const scope2 = scope.sql.replace(/\bc\./g, 'c2.');
  const byAge = ctx.db.prepare(`
    SELECT CASE
      WHEN julianday(?) - julianday(c.reported) <= 7 THEN '0-7 days'
      WHEN julianday(?) - julianday(c.reported) <= 30 THEN '8-30 days'
      WHEN julianday(?) - julianday(c.reported) <= 90 THEN '31-90 days'
      ELSE 'over 90 days' END AS bucket,
      COUNT(*) AS claims, COALESCE(SUM(c.reserve_cents),0) AS reserveCents
    FROM claims c WHERE c.status <> 'closed' AND ${scope.sql}
    GROUP BY bucket`).all(t, t, t, ...scope.params);
  const byProduct = ctx.db.prepare(`
    SELECT p.product, COUNT(*) AS claims,
      COALESCE(SUM(CASE WHEN c.status <> 'closed' THEN 1 ELSE 0 END),0) AS openClaims,
      COALESCE(SUM(CASE WHEN c.status <> 'closed' THEN c.reserve_cents ELSE 0 END),0) AS openReserveCents,
      COALESCE((SELECT SUM(pay.amount_cents) FROM payments pay JOIN claims c2 ON c2.id = pay.claim_id
                WHERE pay.status='paid' AND c2.policy_id IN (SELECT id FROM policies WHERE product = p.product) AND ${scope2}),0) AS paidCents,
      COALESCE((SELECT SUM(premium_cents) FROM policies WHERE product = p.product AND id IN (SELECT policy_id FROM claims c3 WHERE ${scope.sql})),0) AS premiumCents
    FROM claims c JOIN policies p ON p.id = c.policy_id WHERE ${scope.sql}
    GROUP BY p.product`).all(...scope.params, ...scope.params, ...scope.params);
  const byAdjuster = ctx.db.prepare(`
    SELECT c.adjuster_id AS adjusterId, COUNT(*) AS claims,
      COALESCE(SUM(CASE WHEN c.status <> 'closed' THEN 1 ELSE 0 END),0) AS openClaims,
      COALESCE(SUM(CASE WHEN c.status <> 'closed' THEN c.reserve_cents ELSE 0 END),0) AS openReserveCents,
      COALESCE(SUM(CASE WHEN c.status <> 'closed' AND julianday(?) - julianday(c.last_activity) > 30 THEN 1 ELSE 0 END),0) AS overdueClaims
    FROM claims c WHERE c.status <> 'closed' AND c.adjuster_id IS NOT NULL AND ${scope.sql}
    GROUP BY c.adjuster_id ORDER BY openClaims DESC`).all(t, ...scope.params);
  const waiting = ctx.db.prepare(`
    SELECT COUNT(*) AS n, COALESCE(SUM(p.amount_cents),0) AS amount FROM payments p
    JOIN claims c ON c.id = p.claim_id WHERE p.status='waiting' AND ${scope.sql}`).get(...scope.params);
  const unassigned = ctx.db.prepare(`
    SELECT COUNT(*) AS n FROM claims c WHERE c.adjuster_id IS NULL AND c.status <> 'closed'`).get();
  json(res, 200, { byAge, byProduct, byAdjuster, waiting, unassigned: unassigned.n, today: t });
});

// payments queue
route('GET', /^\/api\/payments$/, async (req, res, ctx, body, url) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  if (!canSeeMoney(user)) throw new RuleError('Payments are not part of the intake view.', 403);
  const scope = scopeClause(user, ctx, 'c');
  const status = url.searchParams.get('status');
  const where = [scope.sql];
  const params = [...scope.params];
  if (status) { where.push('p.status = ?'); params.push(status); }
  const rows = ctx.db.prepare(`
    SELECT p.*, c.adjuster_id, c.id AS claim_id2, c.status AS claim_status, c.policy_id
    FROM payments p JOIN claims c ON c.id = p.claim_id
    WHERE ${where.join(' AND ')} ORDER BY p.date DESC, p.id DESC LIMIT 500`).all(...params);
  json(res, 200, {
    payments: rows.map((p) => ({
      id: p.id, claimId: p.claim_id, date: p.date, payee: p.payee, amountCents: p.amount_cents,
      status: p.status, enteredBy: p.entered_by, signedBy: p.signed_by, kind: p.kind,
    })),
  });
});

// customers and policies
route('GET', /^\/api\/customers$/, async (req, res, ctx, body, url) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const like = `%${q}%`;
  const rows = ctx.db.prepare(`
    SELECT cu.*, (SELECT COUNT(*) FROM policies p WHERE p.customer_id = cu.id) AS policyCount,
      (SELECT COUNT(*) FROM claims c JOIN policies p2 ON p2.id = c.policy_id WHERE p2.customer_id = cu.id) AS claimCount
    FROM customers cu
    WHERE (? = '' OR lower(cu.name) LIKE ? OR lower(cu.id) LIKE ? OR lower(COALESCE(cu.email,'')) LIKE ? OR lower(COALESCE(cu.phone,'')) LIKE ?)
    ORDER BY cu.name LIMIT 300`).all(q, like, like, like, like);
  json(res, 200, {
    customers: rows.map((c) => ({
      id: c.id, name: c.name, born: c.born, phone: c.phone, email: c.email, address: c.address,
      town: c.town, since: c.since, policyCount: c.policyCount, claimCount: c.claimCount,
    })),
  });
});

route('GET', /^\/api\/customers\/([\w-]+)$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const c = ctx.db.prepare('SELECT * FROM customers WHERE id = ?').get(params[0]);
  if (!c) throw new RuleError('That customer is not in the system.', 404);
  const policies = ctx.db.prepare('SELECT * FROM policies WHERE customer_id = ? ORDER BY start DESC').all(c.id);
  const claims = ctx.db.prepare(`
    SELECT c.*, p.product FROM claims c JOIN policies p ON p.id = c.policy_id WHERE p.customer_id = ? ORDER BY c.reported DESC`).all(c.id);
  json(res, 200, {
    customer: { id: c.id, name: c.name, born: c.born, phone: c.phone, email: c.email, address: c.address, town: c.town, since: c.since },
    policies: policies.map((p) => ({ id: p.id, product: p.product, insured: p.insured, office: p.office, start: p.start, end: p.end, limitCents: p.limit_cents, deductibleCents: p.deductible_cents, covers: (p.covers || '').split(/\s+/).filter(Boolean) })),
    claims: claims.map((r) => ({ id: r.id, status: r.status, product: r.product, loss: r.loss, lossDate: r.loss_date, reported: r.reported, adjusterId: r.adjuster_id })),
  });
});

route('GET', /^\/api\/policies$/, async (req, res, ctx, body, url) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const like = `%${q}%`;
  const rows = ctx.db.prepare(`
    SELECT p.*, cu.name AS customer_name,
      (SELECT COUNT(*) FROM claims c WHERE c.policy_id = p.id) AS claimCount
    FROM policies p JOIN customers cu ON cu.id = p.customer_id
    WHERE (? = '' OR lower(p.id) LIKE ? OR lower(cu.name) LIKE ? OR lower(p.customer_id) LIKE ? OR lower(COALESCE(p.insured,'')) LIKE ?)
    ORDER BY p.start DESC LIMIT 300`).all(q, like, like, like, like);
  json(res, 200, {
    policies: rows.map((p) => ({
      id: p.id, customerId: p.customer_id, customerName: p.customer_name, office: p.office,
      product: p.product, insured: p.insured, covers: (p.covers || '').split(/\s+/).filter(Boolean),
      limitCents: p.limit_cents, deductibleCents: p.deductible_cents, premiumCents: p.premium_cents,
      start: p.start, end: p.end, endedBecause: p.ended_because, claimCount: p.claimCount,
    })),
  });
});

// global search
route('GET', /^\/api\/search$/, async (req, res, ctx, body, url) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const q = (url.searchParams.get('q') || '').trim();
  if (!q) { json(res, 200, { customers: [], policies: [], claims: [], people: [] }); return; }
  const like = `%${q.toLowerCase()}%`;
  const customers = ctx.db.prepare(`
    SELECT id, name, town, phone, email FROM customers
    WHERE lower(name) LIKE ? OR lower(id) LIKE ? OR lower(COALESCE(email,'')) LIKE ? OR lower(COALESCE(phone,'')) LIKE ?
    ORDER BY name LIMIT 12`).all(like, like, like, like);
  const policies = ctx.db.prepare(`
    SELECT p.id, p.product, p.insured, p.start, p.end, cu.name AS customer_name FROM policies p
    JOIN customers cu ON cu.id = p.customer_id
    WHERE lower(p.id) LIKE ? OR lower(p.customer_id) LIKE ? OR lower(cu.name) LIKE ? OR lower(COALESCE(p.insured,'')) LIKE ?
    ORDER BY p.start DESC LIMIT 12`).all(like, like, like, like);
  const claims = ctx.db.prepare(`
    SELECT c.id, c.status, c.loss, c.reported, cu.name AS customer_name FROM claims c
    JOIN policies p ON p.id = c.policy_id JOIN customers cu ON cu.id = p.customer_id
    WHERE lower(c.id) LIKE ? OR lower(c.policy_id) LIKE ? ORDER BY c.reported DESC LIMIT 12`).all(like, like);
  const people = ctx.db.prepare(`
    SELECT id, name, role, team FROM people WHERE lower(name) LIKE ? OR lower(id) LIKE ? LIMIT 8`).all(like, like);
  json(res, 200, { customers, policies, claims, people });
});

// saved views
route('GET', /^\/api\/views$/, async (req, res, ctx) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const rows = ctx.db.prepare('SELECT * FROM saved_views WHERE user_id = ? ORDER BY name').all(user.id);
  json(res, 200, { views: rows.map((v) => ({ id: v.id, name: v.name, query: v.query, scope: v.scope })) });
});

route('POST', /^\/api\/views$/, async (req, res, ctx, body) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const name = String(body.name || '').trim();
  if (!name) throw new RuleError('Give the view a name.');
  const id = crypto.randomBytes(6).toString('hex');
  ctx.db.prepare('INSERT INTO saved_views (id,user_id,name,query,scope,created_at) VALUES (?,?,?,?,?,?)')
    .run(id, user.id, name, String(body.query || ''), body.scope || null, nowStamp());
  json(res, 200, { id, name, query: String(body.query || ''), scope: body.scope || null });
});

route('DELETE', /^\/api\/views\/([\w-]+)$/, async (req, res, ctx, body, url, params) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  ctx.db.prepare('DELETE FROM saved_views WHERE id = ? AND user_id = ?').run(params[0], user.id);
  json(res, 200, { ok: true });
});

// data quality
route('GET', /^\/api\/flags$/, async (req, res, ctx, body, url) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const rows = ctx.db.prepare('SELECT * FROM flags ORDER BY CASE severity WHEN \'high\' THEN 0 WHEN \'medium\' THEN 1 ELSE 2 END, id').all();
  const summary = {};
  for (const r of rows) summary[r.kind] = (summary[r.kind] || 0) + 1;
  json(res, 200, {
    flags: rows.map((f) => ({ id: f.id, claimId: f.claim_id, paymentId: f.payment_id, kind: f.kind, severity: f.severity, message: f.message })),
    summary,
  });
});

// audit log across claims
route('GET', /^\/api\/audit$/, async (req, res, ctx, body, url) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  const q = (url.searchParams.get('q') || '').trim();
  const limit = Math.min(500, Number(url.searchParams.get('limit') || 200));
  const like = `%${q.toLowerCase()}%`;
  const rows = ctx.db.prepare(`
    SELECT h.* FROM history h JOIN claims c ON c.id = h.claim_id
    WHERE (? = '' OR lower(h.claim_id) LIKE ? OR lower(COALESCE(h.user_id,'')) LIKE ? OR lower(h.field) LIKE ? OR lower(COALESCE(h.to_v,'')) LIKE ?)
    ORDER BY h.id DESC LIMIT ?`).all(q, like, like, like, like, limit);
  json(res, 200, {
    entries: rows.map((h) => ({ claimId: h.claim_id, at: h.at, atTime: h.at_ts, userId: h.user_id, field: h.field, from: h.from_v, to: h.to_v })),
  });
});

// create a claim (intake)
route('POST', /^\/api\/claims$/, async (req, res, ctx, body) => {
  const user = sessionUser(req, ctx);
  if (!user) throw new RuleError('Sign in first.', 401);
  if (user.role === 'AUDITOR') throw new RuleError('Auditors read everything and change nothing.', 403);
  if (user.role === 'INTAKE' || user.role === 'SUPERVISOR') {
    // ok
  } else {
    throw new RuleError('New claims are opened by intake.', 403);
  }
  const policyId = String(body.policyId || '').trim();
  const policy = ctx.policies.get(policyId);
  if (!policy) throw new RuleError('We could not find that policy.');
  const loss = String(body.loss || '').trim().toUpperCase();
  if (!loss) throw new RuleError('What kind of loss was it?');
  const lossDate = String(body.lossDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lossDate)) throw new RuleError('Give the date of the loss as YYYY-MM-DD.');
  const id = nextClaimId(ctx.db, lossDate);
  const ts = nowStamp();
  const adjuster = body.adjusterId ? ctx.people.get(String(body.adjusterId)) : null;
  if (adjuster && !['ADJUSTER', 'SUPERVISOR'].includes(adjuster.role)) throw new RuleError('Claims are worked by adjusters.');
  const covered = policy.covers.split(/\s+/).includes(loss) && lossDate >= policy.start && (!policy.end || lossDate <= policy.end);
  const note = !policy.covers.split(/\s+/).includes(loss)
    ? `${loss} is not covered by this policy.`
    : (lossDate < policy.start ? `The loss happened on ${lossDate}, before the policy started on ${policy.start}.`
      : (policy.end && lossDate > policy.end ? `The policy had ended on ${policy.end} before the loss on ${lossDate}.` : ''));
  ctx.db.prepare(`INSERT INTO claims (id,policy_id,office,status,adjuster_id,loss,loss_date,reported,place,what_happened,estimate_cents,reserve_cents,covered,coverage_note,deductible_applied,last_activity,version,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, policy.id, policy.office, adjuster ? 'open' : 'new', adjuster ? adjuster.id : null,
    loss, lossDate, businessDay(ctx.db), body.place || null, body.whatHappened || null,
    Number.isFinite(Number(body.estimateCents)) ? Number(body.estimateCents) : null, 0,
    covered ? 1 : 0, note || null, 0, businessDay(ctx.db), 1, ts, ts);
  addHistory(ctx.db, id, user.id, 'claim opened', null, id, 'change');
  bumpRevision(ctx.db);
  json(res, 200, { id, status: adjuster ? 'open' : 'new', policyId: policy.id, lossDate, adjusterId: adjuster ? adjuster.id : null, covered: !!covered, version: 1 });
});

function nextClaimId(db, lossDate) {
  const year = lossDate.slice(2, 4);
  const row = db.prepare("SELECT id FROM claims WHERE id LIKE ? ORDER BY id DESC LIMIT 1").get(`${year}-%`);
  let n = row ? Number(row.id.split('-')[1]) + 1 : 1;
  let id = `${year}-${String(n).padStart(4, '0')}`;
  while (db.prepare('SELECT 1 FROM claims WHERE id = ?').get(id)) {
    n += 1;
    id = `${year}-${String(n).padStart(4, '0')}`;
  }
  return id;
}

// put the film back to the start of the morning
route('POST', /^\/api\/film\/reset$/, async (req, res, ctx) => {
  try { fs.rmSync(FILM_DB_FILE); } catch { /* ignore */ }
  if (filmDb) { try { filmDb.close(); } catch { /* ignore */ } filmDb = null; }
  filmRevision = null;
  ensureFilmDb();
  json(res, 200, { ok: true });
});

// ------------------------------------------------------------- static site --

const DIST = path.join(ROOT, 'dist');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.map': 'application/json',
};

function serveStatic(req, res, pathname) {
  let file = path.join(DIST, pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, ''));
  if (!file.startsWith(DIST)) { res.writeHead(403); res.end('no'); return; }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST, 'index.html');
    if (!fs.existsSync(file)) {
      res.writeHead(503, { 'content-type': 'text/plain' });
      res.end('The site has not been built yet. Run ./build first.');
      return;
    }
  }
  const ext = path.extname(file);
  const stat = fs.statSync(file);
  res.writeHead(200, {
    'content-type': MIME[ext] || 'application/octet-stream',
    'cache-control': ext === '.html' ? 'no-store' : 'public, max-age=31536000, immutable',
    'content-length': stat.size,
  });
  fs.createReadStream(file).pipe(res);
}

// ------------------------------------------------------------------ server --

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  try {
    if (pathname.startsWith('/api/')) {
      const db = dbFor(req);
      const ctx = buildContext(db);
      const hit = match(req.method, pathname);
      if (!hit) { json(res, 404, { error: 'There is nothing at that address.' }); return; }
      const body = req.method === 'GET' || req.method === 'HEAD' ? {} : await readBody(req);
      await hit.handler(req, res, ctx, body, url, hit.params);
      return;
    }
    serveStatic(req, res, pathname);
  } catch (err) {
    if (err instanceof RuleError) {
      json(res, err.status, { error: err.message });
      return;
    }
    console.error(err);
    json(res, 500, { error: 'Something went wrong on the server.' });
  }
});

const portArg = process.argv.indexOf('--port');
const PORT = portArg > -1 ? Number(process.argv[portArg + 1]) : Number(process.env.PORT || 3000);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Harbor & Pine is running at http://127.0.0.1:${PORT}/`);
});
