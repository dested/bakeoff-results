import { Database } from 'bun:sqlite';
import { join, extname } from 'node:path';
import { existsSync, copyFileSync, rmSync } from 'node:fs';
import { importAll, DB_PATH } from './import';

const ROOT = import.meta.dir;
const WEB = join(ROOT, 'web');
const AS_OF = '2026-12-01';
const CODE = { UNAUTHORIZED: 401, FORBIDDEN: 403, CONFLICT: 409, INVALID: 422, NOTFOUND: 404, BAD: 400 } as const;

if (!existsSync(DB_PATH)) importAll();
const main = new Database(DB_PATH);
main.exec('PRAGMA busy_timeout = 5000;');
const forks = new Map<string, Database>();
const sessions = new Map<string, { login: string; film: string }>();
const listeners = new Map<string, Set<(s: string) => void>>();
const filmClock = new Map<string, number>();

class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const fail = (status: number, msg: string): never => { throw new HttpError(status, msg); };
const json = (data: any, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

function dbFor(req: Request): { db: Database; film: string } {
  const cookie = cookieOf(req);
  const film = cookie['hp_film'] || '';
  if (film && forks.has(film)) return { db: forks.get(film)!, film };
  return { db: main, film: '' };
}
function cookieOf(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function personFor(req: Request, db: Database) {
  const token = cookieOf(req)['hp_session'];
  const s = token ? sessions.get(token) : null;
  if (!s) fail(CODE.UNAUTHORIZED, 'Sign in first.');
  const p = db.query('SELECT * FROM people WHERE login=?').get(s.login) as any;
  if (!p) fail(CODE.UNAUTHORIZED, 'Sign in first.');
  return { ...p, film: s.film };
}
function scopeWhere(p: any): { sql: string; args: any[] } {
  if (p.role === 'ADJUSTER') return { sql: 'adjuster=?', args: [p.login] };
  if (p.role === 'SUPERVISOR') return { sql: 'office=?', args: [p.team] };
  return { sql: '1=1', args: [] };
}
function canSee(p: any, c: any) {
  if (p.role === 'AUDITOR' || p.role === 'INTAKE') return true;
  if (p.role === 'ADJUSTER') return true;
  if (p.role === 'SUPERVISOR') return true;
  return false;
}
function isOwnOrTeam(p: any, c: any) {
  if (p.role === 'ADJUSTER') return c.adjuster === p.login;
  if (p.role === 'SUPERVISOR') return c.office === p.team;
  return false;
}
const roleRank = (p: any) => p.pays_up_to_cents == null ? 0 : p.pays_up_to_cents;
function nowAt(film: string) {
  if (!film) return new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  let t = filmClock.get(film) || Date.parse('2026-12-02T08:12:00Z');
  t += 180000;
  filmClock.set(film, t);
  return new Date(t).toISOString().replace(/\.\d+Z$/, 'Z');
}
function addHistory(db: Database, film: string, claim: string, who: string, field: string, from: any, to: any) {
  db.prepare('INSERT INTO history (claim,at,user_id,field,from_val,to_val) VALUES (?,?,?,?,?,?)')
    .run(claim, nowAt(film), who, field, from == null ? '' : String(from), to == null ? '' : String(to));
}
function bump(db: Database, film: string, claim: string, who: string, field: string, from: any, to: any, activity = false) {
  db.prepare('UPDATE claims SET version=version+1' + (activity ? ', last_activity=?' : '') + ' WHERE claim=?')
    .run(...(activity ? [AS_OF] : []), claim);
  addHistory(db, film, claim, who, field, from, to);
  announce(film, { claim, userId: who, field, version: (db.query('SELECT version FROM claims WHERE claim=?').get(claim) as any).version });
}
function announce(film: string, data: any) {
  const msg = `data: ${JSON.stringify(data)}\n\n`;
  for (const send of listeners.get(film) || []) { try { send(msg); } catch { } }
}
function claimShape(db: Database, p: any, c: any) {
  const paid = db.query("SELECT coalesce(sum(amount_cents),0) n FROM payments WHERE claim=? AND status='paid'").get(c.claim) as any;
  return {
    id: c.claim, status: c.status, policyId: c.policy, lossDate: c.loss_date, adjusterId: c.adjuster,
    reserveCents: c.reserve_cents, paidCents: p.role === 'INTAKE' ? null : paid.n, covered: !!c.covered, version: c.version,
  };
}
function getClaim(db: Database, id: string) {
  const c = db.query('SELECT * FROM claims WHERE claim=?').get(id) as any;
  if (!c) fail(CODE.NOTFOUND, 'No such claim.');
  return c;
}
const moneyCents = (n: any) => Number.isInteger(n) && n >= 0 ? n : fail(CODE.INVALID, 'Money must be a whole number of cents.');
const CSV = (rows: any[], cols: string[]) =>
  '\ufeff' + [cols.join(','), ...rows.map(r => cols.map(c => {
    const v = r[c] == null ? '' : String(r[c]);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }).join(','))].join('\n') + '\n';

// ---------- list / filters ----------
const LIST_COLUMNS = ['claim', 'reported', 'lossDate', 'customer', 'policy', 'last4', 'office', 'product', 'loss', 'status', 'adjuster', 'reserveCents', 'paidCents', 'estimateCents', 'covered', 'ageDays', 'lastActivity', 'overdue', 'waiting', 'flags'];
function listQuery(db: Database, p: any, url: URL, all = false) {
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const status = url.searchParams.get('status') || '';
  const office = url.searchParams.get('office') || '';
  const adjuster = url.searchParams.get('adjuster') || '';
  const product = url.searchParams.get('product') || '';
  const covered = url.searchParams.get('covered') || '';
  const flag = url.searchParams.get('flag') || '';
  const overdue = url.searchParams.get('overdue') === '1';
  const waiting = url.searchParams.get('waiting') === '1';
  const unassigned = url.searchParams.get('unassigned') === '1';
  const drill = url.searchParams.get('drill') || '';
  const where: string[] = [], args: any[] = [];
  if (q) {
    where.push(`(lower(c.claim) like ? OR lower(cu.name) like ? OR lower(cu.search_name) like ? OR lower(pol.policy) like ? OR pol.last4 like ? OR lower(pay.payee) like ? OR lower(c.place) like ? OR lower(c.what_happened) like ? OR lower(pol.insured) like ? OR lower(cu.town) like ? OR lower(cu.email) like ? OR lower(cu.phone) like ?)`);
    for (let i = 0; i < 12; i++) args.push('%' + q + '%');
  }
  if (status) { where.push('c.status=?'); args.push(status); }
  if (office) { where.push('c.office=?'); args.push(office); }
  if (adjuster) { where.push('c.adjuster=?'); args.push(adjuster); }
  if (product) { where.push('pol.product=?'); args.push(product); }
  if (covered === '1') where.push('c.covered=1');
  if (covered === '0') where.push('c.covered=0');
  if (flag) where.push('c.flags like ?'), args.push('%' + flag + '%');
  if (overdue) where.push(`c.status!='closed' AND (julianday('${AS_OF}')-julianday(c.last_activity))>30`);
  if (waiting) where.push(`EXISTS (SELECT 1 FROM payments x WHERE x.claim=c.claim AND x.status='waiting')`);
  if (unassigned) where.push('c.adjuster IS NULL');
  if (drill === 'all') where.push(`c.status!='closed'`);
  if (drill === 'age0') where.push(`c.status!='closed' AND (julianday('${AS_OF}')-julianday(c.reported))<=30`);
  if (drill === 'age1') where.push(`c.status!='closed' AND (julianday('${AS_OF}')-julianday(c.reported))>30 AND (julianday('${AS_OF}')-julianday(c.reported))<=90`);
  if (drill === 'age2') where.push(`c.status!='closed' AND (julianday('${AS_OF}')-julianday(c.reported))>90 AND (julianday('${AS_OF}')-julianday(c.reported))<=180`);
  if (drill === 'age3') where.push(`c.status!='closed' AND (julianday('${AS_OF}')-julianday(c.reported))>180`);
  if (drill === 'overdue') where.push(`c.status!='closed' AND (julianday('${AS_OF}')-julianday(c.last_activity))>30`);
  if (drill === 'paid') where.push(`EXISTS (SELECT 1 FROM payments x WHERE x.claim=c.claim AND x.status='paid')`);
  if (drill === 'reserve') where.push(`c.status!='closed' AND c.reserve_cents>0`);
  if (drill.startsWith('loss:')) { where.push('pol.product=?'); args.push(drill.slice(5)); }
  const sql = `FROM claims c
    JOIN policies pol ON pol.policy=c.policy
    JOIN customers cu ON cu.customer=pol.customer
    LEFT JOIN (SELECT claim, group_concat(payee, ' | ') payee FROM payments GROUP BY claim) pay ON pay.claim=c.claim
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`;
  const allowed: Record<string, string> = {
    claim: 'c.claim', reported: 'c.reported', lossDate: 'c.loss_date', customer: 'cu.name', policy: 'pol.policy',
    last4: 'pol.last4', office: 'c.office', product: 'pol.product', loss: 'c.loss', status: 'c.status',
    adjuster: 'c.adjuster', reserveCents: 'c.reserve_cents', estimateCents: 'c.estimate_cents',
    covered: 'c.covered', ageDays: 'c.age_days', lastActivity: 'c.last_activity', flags: 'c.flags',
    paidCents: '(SELECT coalesce(sum(amount_cents),0) FROM payments z WHERE z.claim=c.claim AND z.status=\'paid\')',
    overdue: `(julianday('${AS_OF}')-julianday(c.last_activity))`,
  };
  const sort = url.searchParams.get('sort') || 'claim';
  const dir = url.searchParams.get('dir') === 'desc' ? 'DESC' : 'ASC';
  const order = allowed[sort] || 'c.claim';
  const total = (db.query('SELECT count(*) n ' + sql).get(...args) as any).n;
  const limit = all ? 100000 : Math.min(Number(url.searchParams.get('limit')) || 200, 2000);
  const offset = all ? 0 : Number(url.searchParams.get('offset')) || 0;
  const rows = db.query(`SELECT c.claim, c.reported, c.loss_date lossDate, cu.name customer, pol.policy, pol.last4, c.office,
      pol.product, c.loss, c.status, c.adjuster, c.reserve_cents reserveCents, c.estimate_cents estimateCents,
      c.covered, c.age_days ageDays, c.last_activity lastActivity, c.flags,
      (SELECT coalesce(sum(amount_cents),0) FROM payments z WHERE z.claim=c.claim AND z.status='paid') paidCents,
      (SELECT count(*) FROM payments z WHERE z.claim=c.claim AND z.status='waiting') waiting,
      CASE WHEN c.status!='closed' AND (julianday('${AS_OF}')-julianday(c.last_activity))>30 THEN 1 ELSE 0 END overdue
    ${sql} ORDER BY ${order} ${dir}, c.claim ASC LIMIT ? OFFSET ?`).all(...args, limit, offset) as any[];
  return { rows, total, sql, args, limit, offset };
}

// ---------- main route handler ----------
async function api(req: Request, url: URL): Promise<Response> {
  const { db, film } = dbFor(req);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = req.method;
  let body: any = {};
  if (method === 'POST' || method === 'PATCH' || method === 'PUT') {
    try { body = await req.json(); } catch { body = {}; }
  }

  if (path === '/api/film/start' && method === 'POST') {
    const id = 'f' + Math.random().toString(36).slice(2, 10);
    const base = join(ROOT, 'data', 'film-base.db');
    const file = join('/tmp', `hp-film-${id}.db`);
    copyFileSync(existsSync(base) ? base : DB_PATH, file);
    const fork = new Database(file);
    fork.exec('PRAGMA journal_mode = DELETE; PRAGMA busy_timeout = 5000;');
    forks.set(id, fork);
    filmClock.set(id, Date.parse('2026-12-02T08:12:00Z'));
    return json({ ok: true, film: id }, 200, { 'set-cookie': `hp_film=${id}; Path=/; SameSite=Lax` });
  }
  if (path === '/api/session' && method === 'POST') {
    const login = String(body.userId || '');
    const p = db.query('SELECT * FROM people WHERE login=?').get(login) as any;
    if (!p) fail(CODE.INVALID, 'No such person. Pick somebody from the list.');
    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    sessions.set(token, { login, film });
    return json({ userId: login, name: p.name, role: p.role, team: p.team, paysUpToCents: p.pays_up_to_cents, film }, 200,
      { 'set-cookie': `hp_session=${token}; Path=/; HttpOnly; SameSite=Lax` });
  }
  if (path === '/api/logout' && method === 'POST') {
    const t = cookieOf(req)['hp_session']; if (t) sessions.delete(t);
    return json({ ok: true }, 200, { 'set-cookie': 'hp_session=; Path=/; Max-Age=0' });
  }
  if (path === '/api/bootstrap') {
    const people = db.query('SELECT login,name,role,team,pays_up_to_cents paysUpToCents,left_date leftDate FROM people ORDER BY role,team,name').all();
    const codes = JSON.parse((db.query("SELECT value FROM meta WHERE key='codes'").get() as any).value);
    const s = cookieOf(req)['hp_session'];
    let me: any = null;
    if (s && sessions.has(s)) { try { const pr = personFor(req, db); me = { userId: pr.login, name: pr.name, role: pr.role, team: pr.team, paysUpToCents: pr.pays_up_to_cents }; } catch { } }
    return json({ asOf: AS_OF, me, people, codes, film: !!film,
      counts: { claims: (db.query('select count(*) n from claims').get() as any).n, customers: (db.query('select count(*) n from customers').get() as any).n, policies: (db.query('select count(*) n from policies').get() as any).n },
      issues: (db.query('select count(*) n from issues').get() as any).n });
  }
  if (path === '/api/live') {
    const p = personFor(req, db);
    let send: (s: string) => void;
    const stream = new ReadableStream({
      start(c) { send = (s) => c.enqueue(new TextEncoder().encode(s)); if (!listeners.has(film)) listeners.set(film, new Set()); listeners.get(film)!.add(send); send(`data: ${JSON.stringify({ hello: p.login })}\n\n`); },
      cancel() { listeners.get(film)?.delete(send); },
    });
    return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' } });
  }

  const p = personFor(req, db);
  const readonly = p.role === 'AUDITOR';

  if (path === '/api/me') return json({ userId: p.login, name: p.name, role: p.role, team: p.team, paysUpToCents: p.pays_up_to_cents, film });

  // ---- core tested endpoints ----
  const cm = /^\/api\/claims\/([^/]+)$/.exec(path);
  if (cm) {
    const id = decodeURIComponent(cm[1]);
    const c = getClaim(db, id);
    if (method === 'GET') return json(claimShape(db, p, c));
    if (method === 'PATCH') {
      if (readonly) fail(CODE.FORBIDDEN, 'Auditors can read but not change anything.');
      if (typeof body.version !== 'number' || body.version !== c.version) fail(CODE.CONFLICT, 'This claim changed while you were looking at it. Reload before saving.');
      const changes: [string, any, any, string][] = [];
      if (body.reserveCents !== undefined) {
        if (!isOwnOrTeam(p, c)) fail(CODE.FORBIDDEN, 'Only the adjuster on this claim or their supervisor can change the reserve.');
        const v = moneyCents(body.reserveCents);
        if (v !== c.reserve_cents) changes.push(['reserve_cents', c.reserve_cents, v, 'reserveCents']);
      }
      if (body.adjusterId !== undefined) {
        if (!(p.role === 'SUPERVISOR' && c.office === p.team) && p.role !== 'INTAKE') fail(CODE.FORBIDDEN, 'Only intake and the team supervisor can hand a claim on.');
        const a = body.adjusterId === null ? null : String(body.adjusterId);
        if (a) {
          const t = db.query('SELECT * FROM people WHERE login=?').get(a) as any;
          if (!t || t.role !== 'ADJUSTER' || t.team !== c.office || t.left_date) fail(CODE.INVALID, 'Pick a working adjuster in the claim\'s office.');
        }
        if (a !== c.adjuster) changes.push(['adjuster', c.adjuster, a, 'adjusterId']);
      }
      if (body.status !== undefined) {
        if (!isOwnOrTeam(p, c)) fail(CODE.FORBIDDEN, 'Only the adjuster on this claim or their supervisor can change its status.');
        const s = String(body.status);
        if (!['new', 'open', 'decided', 'closed'].includes(s)) fail(CODE.INVALID, 'Status must be new, open, decided or closed.');
        if (s === 'closed') {
          const w = db.query("SELECT count(*) n FROM payments WHERE claim=? AND status='waiting'").get(id) as any;
          if (w.n) fail(CODE.INVALID, 'A payment is still waiting for a second signature. Approve or stop it before closing.');
        }
        if (s !== c.status) changes.push(['status', c.status, s, 'status']);
      }
      if (!changes.length) return json(claimShape(db, p, getClaim(db, id)));
      for (const [col, from, to, field] of changes) {
        db.prepare(`UPDATE claims SET ${col}=? WHERE claim=?`).run(to, id);
        bump(db, film, id, p.login, field, from, to);
      }
      if (changes.some(x => x[0] === 'status' && x[2] === 'closed')) db.prepare('UPDATE claims SET closed=? WHERE claim=?').run(AS_OF, id);
      return json(claimShape(db, p, getClaim(db, id)));
    }
  }
  const pm = /^\/api\/claims\/([^/]+)\/payments$/.exec(path);
  if (pm && method === 'POST') {
    const id = decodeURIComponent(pm[1]);
    const c = getClaim(db, id);
    if (readonly || p.role === 'INTAKE') fail(CODE.FORBIDDEN, 'You are not allowed to make payments.');
    if (!isOwnOrTeam(p, c)) fail(CODE.FORBIDDEN, 'This claim is not in your care.');
    const key = body.key == null ? null : String(body.key);
    if (key) {
      const prev = db.query('SELECT payment,status FROM payments WHERE idem_key=?').get(key) as any;
      if (prev) return json({ id: prev.payment, status: prev.status });
    }
    const amount = body.amountCents;
    if (!Number.isInteger(amount) || amount <= 0) fail(CODE.INVALID, 'The payment must be a positive whole number of cents, with the deductible already taken off.');
    const payee = String(body.payee || '').trim();
    if (!payee) fail(CODE.INVALID, 'Name the payee.');
    if (c.status === 'closed') fail(CODE.INVALID, 'This claim is closed; no more payments can go out.');
    if (!c.covered) fail(CODE.INVALID, 'Not covered: ' + (c.coverage_reason || 'this claim fails the coverage rules') + '.');
    const pol = db.query('SELECT * FROM policies WHERE policy=?').get(c.policy) as any;
    const paid = (db.query("SELECT coalesce(sum(amount_cents),0) n FROM payments WHERE claim=? AND status='paid'").get(id) as any).n;
    if (paid + amount > pol.limit_cents) fail(CODE.INVALID, `That would take payments past the ${(pol.limit_cents / 100).toFixed(2)} USD policy limit; only ${Math.max(0, (pol.limit_cents - paid) / 100).toFixed(2)} USD is left.`);
    const status = amount > (p.pays_up_to_cents || 0) ? 'waiting' : 'paid';
    const pid = 'P' + (40000 + (db.query('SELECT count(*) n FROM payments').get() as any).n + 1);
    db.prepare('INSERT INTO payments (payment,claim,date,payee,amount_cents,status,entered_by,signed_by,idem_key,at,source) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(pid, id, AS_OF, payee, amount, status, p.login, null, key, nowAt(film), 'portal');
    bump(db, film, id, p.login, 'payment', '', `${pid} ${status} ${(amount / 100).toFixed(2)} to ${payee}`, true);
    return json({ id: pid, status });
  }
  const ap = /^\/api\/payments\/([^/]+)\/approve$/.exec(path);
  if (ap && method === 'POST') {
    const id = decodeURIComponent(ap[1]);
    const r = db.query('SELECT * FROM payments WHERE payment=?').get(id) as any;
    if (!r) fail(CODE.NOTFOUND, 'No such payment.');
    if (readonly || p.role !== 'SUPERVISOR') fail(CODE.FORBIDDEN, 'Only a supervisor can give a second signature.');
    const c = getClaim(db, r.claim);
    if (c.office !== p.team) fail(CODE.FORBIDDEN, 'That payment is not in your team.');
    if (r.status === 'paid') return json({ id, status: 'paid' });
    if (r.status !== 'waiting') fail(CODE.INVALID, 'This payment is not waiting for a second signature.');
    if (r.entered_by === p.login) fail(CODE.INVALID, 'You cannot sign for your own payment.');
    if (r.amount_cents > (p.pays_up_to_cents || 0)) fail(CODE.INVALID, `This payment is over your signing limit of ${((p.pays_up_to_cents || 0) / 100).toFixed(2)} USD.`);
    if (!c.covered) fail(CODE.INVALID, 'The claim is not covered, so this payment cannot go out.');
    const pol = db.query('SELECT * FROM policies WHERE policy=?').get(c.policy) as any;
    const paid = (db.query("SELECT coalesce(sum(amount_cents),0) n FROM payments WHERE claim=? AND status='paid'").get(r.claim) as any).n;
    if (paid + r.amount_cents > pol.limit_cents) fail(CODE.INVALID, `That would take payments past the ${(pol.limit_cents / 100).toFixed(2)} USD policy limit.`);
    db.prepare("UPDATE payments SET status='paid', signed_by=?, at=? WHERE payment=?").run(p.login, nowAt(film), id);
    bump(db, film, r.claim, p.login, 'payment_status', 'waiting', 'paid', true);
    addHistory(db, film, r.claim, p.login, 'signed_by', '', `${id} by ${p.login}`);
    return json({ id, status: 'paid' });
  }
  const hm = /^\/api\/claims\/([^/]+)\/history$/.exec(path);
  if (hm && method === 'GET') {
    const c = getClaim(db, decodeURIComponent(hm[1]));
    const rows = db.query('SELECT at,user_id userId,field,from_val `from`,to_val `to` FROM history WHERE claim=? ORDER BY at ASC, id ASC').all(c.claim);
    return json(rows);
  }
  if (path === '/api/report' && method === 'GET') {
    if (p.role === 'INTAKE') fail(CODE.FORBIDDEN, 'Intake does not see payments or reports.');
    const s = scopeWhere(p);
    const open = db.query(`SELECT count(*) n, coalesce(sum(reserve_cents),0) r FROM claims WHERE status!='closed' AND ${s.sql}`).get(...s.args) as any;
    const overdue = db.query(`SELECT count(*) n FROM claims WHERE status!='closed' AND (julianday('${AS_OF}')-julianday(last_activity))>30 AND ${s.sql}`).get(...s.args) as any;
    const paid = db.query(`SELECT coalesce(sum(y.amount_cents),0) n FROM payments y JOIN claims c ON c.claim=y.claim WHERE y.status='paid' AND ${s.sql.replace(/\b(adjuster|office|status|covered|reserve_cents)\b/g, 'c.$1')}`).get(...s.args) as any;
    return json({ openClaims: open.n, openReserveCents: open.r, paidCents: paid.n, overdueClaims: overdue.n });
  }

  // ---- portal's own API ----
  if (path === '/api/morning' && method === 'GET') {
    const s = p.role === 'ADJUSTER' ? { sql: 'c.adjuster=?', args: [p.login] } : p.role === 'SUPERVISOR' ? { sql: 'c.office=?', args: [p.team] } : { sql: '1=1', args: [] };
    const base = `FROM claims c JOIN policies pol ON pol.policy=c.policy JOIN customers cu ON cu.customer=pol.customer WHERE c.status!='closed' AND ${s.sql}`;
    const urgent = db.query(`SELECT c.claim, c.status, c.loss, c.office, c.adjuster, c.reported, c.last_activity, c.reserve_cents reserveCents,
      c.covered, c.flags, cu.name customer, pol.product, pol.last4,
      (julianday('${AS_OF}')-julianday(c.last_activity)) idle,
      (SELECT count(*) FROM payments x WHERE x.claim=c.claim AND x.status='waiting') waiting,
      CASE WHEN c.covered=0 THEN 120 WHEN (julianday('${AS_OF}')-julianday(c.last_activity))>60 THEN 100 WHEN (SELECT count(*) FROM payments x WHERE x.claim=c.claim AND x.status='waiting')>0 THEN 90 WHEN (julianday('${AS_OF}')-julianday(c.last_activity))>30 THEN 70 WHEN c.status='new' THEN 50 ELSE 10+c.reserve_cents/100000 END urgency
      ${base} ORDER BY urgency DESC, idle DESC LIMIT 8`).all(...s.args);
    const counts = {
      open: (db.query(`SELECT count(*) n ${base}`).get(...s.args) as any).n,
      overdue: (db.query(`SELECT count(*) n ${base} AND (julianday('${AS_OF}')-julianday(c.last_activity))>30`).get(...s.args) as any).n,
      waiting: (db.query(`SELECT count(*) n ${base} AND EXISTS (SELECT 1 FROM payments x WHERE x.claim=c.claim AND x.status='waiting')`).get(...s.args) as any).n,
      unassigned: (db.query(`SELECT count(*) n ${base} AND c.adjuster IS NULL`).get(...s.args) as any).n,
      uncovered: (db.query(`SELECT count(*) n ${base} AND c.covered=0`).get(...s.args) as any).n,
    };
    let queue: any[] = [];
    if (p.role === 'SUPERVISOR' || p.role === 'AUDITOR') {
      const qs = p.role === 'SUPERVISOR' ? `AND c.office='${p.team}'` : '';
      queue = db.query(`SELECT y.payment, y.claim, y.payee, y.amount_cents amountCents, y.entered_by enteredBy, c.office, c.status claimStatus
        FROM payments y JOIN claims c ON c.claim=y.claim WHERE y.status='waiting' ${qs} ORDER BY y.amount_cents DESC LIMIT 20`).all();
    }
    const workload = (p.role === 'SUPERVISOR' || p.role === 'AUDITOR' || p.role === 'ADJUSTER') ? db.query(`SELECT c.adjuster, count(*) open, sum(c.reserve_cents) reserve FROM claims c WHERE c.status!='closed' ${p.role === 'SUPERVISOR' ? `AND c.office='${p.team}'` : p.role === 'ADJUSTER' ? `AND c.adjuster='${p.login}'` : ''} AND c.adjuster IS NOT NULL GROUP BY c.adjuster ORDER BY open DESC`).all() : [];
    return json({ asOf: AS_OF, person: { name: p.name, role: p.role, team: p.team }, urgent, counts, queue, workload });
  }
  if (path === '/api/list' && method === 'GET') {
    const { rows, total, limit, offset } = listQuery(db, p, url);
    return json({ rows, total, limit, offset, columns: LIST_COLUMNS });
  }
  if (path === '/api/export' && method === 'GET') {
    const cols = (url.searchParams.get('cols') || LIST_COLUMNS.join(',')).split(',').filter(c => LIST_COLUMNS.includes(c));
    const { rows } = listQuery(db, p, url, true);
    return new Response(CSV(rows, cols), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="harbor-pine-export.csv"' } });
  }
  if (path === '/api/views') {
    if (method === 'GET') return json(db.query('SELECT id,name,params FROM views WHERE login=? ORDER BY id').all(p.login));
    if (method === 'POST') {
      if (readonly) fail(CODE.FORBIDDEN, 'Auditors can read but not change anything.');
      const name = String(body.name || '').trim(); if (!name) fail(CODE.INVALID, 'Give the view a name.');
      db.prepare('INSERT INTO views (login,name,params,created) VALUES (?,?,?,?)').run(p.login, name, String(body.params || ''), nowAt(film));
      return json({ ok: true, views: db.query('SELECT id,name,params FROM views WHERE login=? ORDER BY id').all(p.login) });
    }
  }
  const vm = /^\/api\/views\/(\d+)$/.exec(path);
  if (vm && method === 'DELETE') {
    if (readonly) fail(CODE.FORBIDDEN, 'Auditors can read but not change anything.');
    db.prepare('DELETE FROM views WHERE id=? AND login=?').run(Number(vm[1]), p.login);
    return json({ ok: true });
  }
  if (path === '/api/bulk' && method === 'POST') {
    if (readonly || p.role === 'INTAKE' && body.action !== 'assign') fail(CODE.FORBIDDEN, 'You are not allowed to change claims in bulk.');
    const ids: string[] = Array.isArray(body.ids) ? body.ids.map(String) : [];
    const action = String(body.action || '');
    let changed = 0; const failures: any[] = [];
    for (const id of ids.slice(0, 500)) {
      try {
        const c = getClaim(db, id);
        if (!isOwnOrTeam(p, c) && !(p.role === 'INTAKE' && action === 'assign')) { failures.push({ id, error: 'not in your care' }); continue; }
        if (action === 'assign') {
          const a = String(body.value || '');
          const t = db.query('SELECT * FROM people WHERE login=?').get(a) as any;
          if (!t || t.role !== 'ADJUSTER' || t.team !== c.office || t.left_date) { failures.push({ id, error: 'not a working adjuster in this office' }); continue; }
          if (c.adjuster === a) continue;
          db.prepare('UPDATE claims SET adjuster=? WHERE claim=?').run(a, id);
          bump(db, film, id, p.login, 'adjusterId', c.adjuster, a); changed++;
        } else if (action === 'status') {
          const s = String(body.value || '');
          if (!['new', 'open', 'decided', 'closed'].includes(s)) { failures.push({ id, error: 'bad status' }); continue; }
          if (s === 'closed' && (db.query("SELECT count(*) n FROM payments WHERE claim=? AND status='waiting'").get(id) as any).n) { failures.push({ id, error: 'a payment is waiting' }); continue; }
          if (c.status === s) continue;
          db.prepare('UPDATE claims SET status=? WHERE claim=?').run(s, id);
          bump(db, film, id, p.login, 'status', c.status, s, true); changed++;
          if (s === 'closed') db.prepare('UPDATE claims SET closed=? WHERE claim=?').run(AS_OF, id);
        } else if (action === 'reserve') {
          const v = moneyCents(body.value);
          db.prepare('UPDATE claims SET reserve_cents=? WHERE claim=?').run(v, id);
          bump(db, film, id, p.login, 'reserveCents', c.reserve_cents, v); changed++;
        } else failures.push({ id, error: 'unknown action' });
      } catch (e: any) { failures.push({ id, error: e.message }); }
    }
    return json({ changed, failures });
  }
  const dm = /^\/api\/claims\/([^/]+)\/detail$/.exec(path);
  if (dm && method === 'GET') {
    const c = getClaim(db, decodeURIComponent(dm[1]));
    const pol = db.query('SELECT * FROM policies WHERE policy=?').get(c.policy) as any;
    const cu = db.query('SELECT * FROM customers WHERE customer=?').get(pol.customer) as any;
    const pays = p.role === 'INTAKE' ? [] : db.query('SELECT * FROM payments WHERE claim=? ORDER BY date, payment').all(c.claim);
    const noteRows = db.query('SELECT * FROM notes WHERE claim=? ORDER BY written, id').all(c.claim);
    const hist = db.query(`SELECT at,user_id userId,field,from_val \`from\`,to_val \`to\` FROM history WHERE claim=? ${p.role === 'INTAKE' ? "AND field NOT IN ('payment','payment_status','signed_by')" : ''} ORDER BY at DESC, id DESC LIMIT 200`).all(c.claim);
    const paid = p.role === 'INTAKE' ? null : (db.query("SELECT coalesce(sum(amount_cents),0) n FROM payments WHERE claim=? AND status='paid'").get(c.claim) as any).n;
    const waiting = p.role === 'INTAKE' ? [] : db.query("SELECT * FROM payments WHERE claim=? AND status='waiting'").all(c.claim);
    const people = db.query('SELECT login,name,role,team,pays_up_to_cents paysUpToCents,left_date leftDate FROM people').all();
    const codes = JSON.parse((db.query("SELECT value FROM meta WHERE key='codes'").get() as any).value);
    return json({ claim: c, policy: pol, customer: cu, payments: pays, notes: noteRows, history: hist, paidCents: paid,
      waiting, people, codes, asOf: AS_OF, viewer: { login: p.login, role: p.role, team: p.team, limit: p.pays_up_to_cents },
      remainingCents: pol.limit_cents - (paid || 0), flags: JSON.parse(c.flags || '[]') });
  }
  const nm = /^\/api\/claims\/([^/]+)\/notes$/.exec(path);
  if (nm && method === 'POST') {
    const c = getClaim(db, decodeURIComponent(nm[1]));
    if (readonly) fail(CODE.FORBIDDEN, 'Auditors can read but not change anything.');
    if (p.role === 'ADJUSTER' && c.adjuster !== p.login) fail(CODE.FORBIDDEN, 'This claim is not yours.');
    const text = String(body.text || '').trim();
    if (!text) fail(CODE.INVALID, 'Write something first.');
    db.prepare('INSERT INTO notes (claim,written,by_user,note,source) VALUES (?,?,?,?,?)').run(c.claim, nowAt(film).replace('T', ' ').slice(0, 16), p.login, text, 'portal');
    bump(db, film, c.claim, p.login, 'note', '', text, true);
    return json({ ok: true });
  }
  if (path === '/api/claims' && method === 'POST') {
    if (readonly || p.role !== 'INTAKE') fail(CODE.FORBIDDEN, 'Only intake opens a new claim.');
    const pol = db.query('SELECT * FROM policies WHERE policy=?').get(String(body.policyId || '')) as any;
    if (!pol) fail(CODE.INVALID, 'Pick a policy that exists.');
    const lossDate = String(body.lossDate || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lossDate)) fail(CODE.INVALID, 'Give the date of the loss as YYYY-MM-DD.');
    const loss = String(body.loss || ''); if (!pol.covers.split(/\s+/).includes(loss)) fail(CODE.INVALID, 'That policy does not cover this kind of loss.');
    const id = '26-' + String((db.query("SELECT count(*) n FROM claims WHERE claim like '26-%'").get() as any).n + 1000);
    const covered = lossDate >= pol.start && (!pol.end || lossDate <= pol.end) && pol.covers.split(/\s+/).includes(loss) ? 1 : 0;
    db.prepare(`INSERT INTO claims (claim,policy,office,status,adjuster,loss,loss_date,reported,closed,place,what_happened,estimate_cents,reserve_cents,covered,coverage_reason,flags,last_activity,age_days,version)
      VALUES (?,?,?,'new',NULL,?,?,?,NULL,?,?,NULL,0,?,?,'[]',?,0,1)`)
      .run(id, pol.policy, pol.office, loss, lossDate, AS_OF, String(body.place || ''), String(body.whatHappened || ''), covered,
        covered ? '' : 'Loss happened outside the policy dates', AS_OF);
    addHistory(db, film, id, p.login, 'status', '', 'new');
    return json({ id, status: 'new' });
  }
  if (path === '/api/numbers' && method === 'GET') {
    if (p.role === 'INTAKE') fail(CODE.FORBIDDEN, 'Intake does not see the numbers.');
    const s = p.role === 'ADJUSTER' ? { sql: 'c.adjuster=?', args: [p.login] } : p.role === 'SUPERVISOR' ? { sql: 'c.office=?', args: [p.team] } : { sql: '1=1', args: [] };
    const age = db.query(`SELECT
      sum(CASE WHEN (julianday('${AS_OF}')-julianday(c.reported))<=30 THEN 1 ELSE 0 END) a0,
      sum(CASE WHEN (julianday('${AS_OF}')-julianday(c.reported))>30 AND (julianday('${AS_OF}')-julianday(c.reported))<=90 THEN 1 ELSE 0 END) a1,
      sum(CASE WHEN (julianday('${AS_OF}')-julianday(c.reported))>90 AND (julianday('${AS_OF}')-julianday(c.reported))<=180 THEN 1 ELSE 0 END) a2,
      sum(CASE WHEN (julianday('${AS_OF}')-julianday(c.reported))>180 THEN 1 ELSE 0 END) a3,
      count(*) total FROM claims c WHERE c.status!='closed' AND ${s.sql}`).get(...s.args) as any;
    const reserve = db.query(`SELECT coalesce(sum(c.reserve_cents),0) total FROM claims c WHERE c.status!='closed' AND ${s.sql}`).get(...s.args) as any;
    const paidRow = db.query(`SELECT coalesce(sum(y.amount_cents),0) total FROM payments y JOIN claims c ON c.claim=y.claim WHERE y.status='paid' AND ${s.sql}`).get(...s.args) as any;
    const openByProduct = db.query(`SELECT pol.product, count(*) open FROM claims c JOIN policies pol ON pol.policy=c.policy
      WHERE c.status!='closed' AND ${s.sql} GROUP BY pol.product`).all(...s.args);
    const paidByProduct = db.query(`SELECT pol.product, coalesce(sum(y.amount_cents),0) paid FROM payments y
      JOIN claims c ON c.claim=y.claim JOIN policies pol ON pol.policy=c.policy
      WHERE y.status='paid' AND ${s.sql} GROUP BY pol.product`).all(...s.args);
    const premiumRows = db.query(`SELECT p.product, sum(p.premium_cents) premium, count(*) policies FROM policies p
      WHERE ${p.role === 'SUPERVISOR' ? 'p.office=?' : p.role === 'ADJUSTER' ? 'p.policy IN (SELECT policy FROM claims WHERE adjuster=?)' : '1=1'}
      GROUP BY p.product`).all(...(p.role === 'AUDITOR' ? [] : s.args));
    const byProduct = ['CAR', 'HOME', 'BOAT'].map(product => ({
      product,
      open: openByProduct.find((x: any) => x.product === product)?.open || 0,
      paid: paidByProduct.find((x: any) => x.product === product)?.paid || 0,
      premium: premiumRows.find((x: any) => x.product === product)?.premium || 0,
      policies: premiumRows.find((x: any) => x.product === product)?.policies || 0,
    }));
    const byAdjuster = db.query(`SELECT c.adjuster, count(*) open, sum(c.reserve_cents) reserve
      FROM claims c WHERE c.status!='closed' AND ${s.sql} ${p.role === 'AUDITOR' ? '' : ''} GROUP BY c.adjuster`).all(...s.args);
    return json({ asOf: AS_OF, age: [age.a0 || 0, age.a1 || 0, age.a2 || 0, age.a3 || 0], ageTotal: age.total,
      reserveCents: reserve.total, paidCents: paidRow.total, byProduct, premium: premiumRows, byAdjuster,
      overdue: (db.query(`SELECT count(*) n FROM claims c WHERE c.status!='closed' AND (julianday('${AS_OF}')-julianday(c.last_activity))>30 AND ${s.sql}`).get(...s.args) as any).n });
  }
  if (path === '/api/issues' && method === 'GET') {
    const issues = db.query('SELECT * FROM issues ORDER BY id').all();
    const orphans = db.query('SELECT * FROM orphans').all();
    return json({ issues, orphans, asOf: AS_OF });
  }
  if (path === '/api/lookup' && method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const kind = url.searchParams.get('kind') || 'customers';
    if (kind === 'customers') return json(db.query(`SELECT c.*, (SELECT count(*) FROM policies p WHERE p.customer=c.customer) policies FROM customers c WHERE lower(c.name) like ? OR lower(c.search_name) like ? OR lower(c.customer) like ? OR lower(c.email) like ? OR lower(c.phone) like ? LIMIT 30`).all(...Array(5).fill('%' + q + '%')));
    return json(db.query(`SELECT p.*, c.name customerName FROM policies p JOIN customers c ON c.customer=p.customer WHERE lower(p.policy) like ? OR p.last4 like ? OR lower(p.insured) like ? OR lower(c.name) like ? LIMIT 40`).all(...Array(4).fill('%' + q + '%')));
  }
  fail(CODE.NOTFOUND, 'No such endpoint.');
}

const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.json': 'application/json' };
async function serve(req: Request) {
  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/')) {
    try { return await api(req, url); }
    catch (e: any) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      return json({ error: e.message || 'Something went wrong.' }, status);
    }
  }
  let rel = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = join(WEB, rel.replace(/^\/+/, ''));
  if (!file.startsWith(WEB) || !existsSync(file)) {
    return new Response(Bun.file(join(WEB, 'index.html')));
  }
  return new Response(Bun.file(file), { headers: { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' } });
}

const portArg = process.argv.indexOf('--port');
const port = portArg >= 0 ? Number(process.argv[portArg + 1]) : Number(process.env.PORT || 3000);
Bun.serve({ port, hostname: '127.0.0.1', fetch: serve, idleTimeout: 60 });
console.log(`Harbor & Pine portal on http://127.0.0.1:${port}/`);
