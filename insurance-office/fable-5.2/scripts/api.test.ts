// Black-box tests of the claims API, written from the specification and the files in seed/.
// Starts its own server on a free port with a throw-away database. Nothing here imports the server's code,
// so a mistake there can't hide behind the same mistake here.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { request } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');

// ---------------------------------------------------------------- the files, read on our own

type Row = Record<string, string>;

function csv(name: string): Row[] {
  const text = readFileSync(join(root, 'seed', name), 'utf8').replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift()!;
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

// Harbor's old program wrote month/day/year.
function day(s: string): string | null {
  if (!s) return null;
  const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s);
  return m ? `${m[3]}-${m[1]}-${m[2]}` : s;
}

// No floating point: the digits are moved, not multiplied.
function cents(s: string, unit: string): number {
  if (!s) return 0;
  if (unit === 'CENTS') return Number(s);
  const m = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  assert.ok(m, `not an amount: ${s}`);
  return Number(`${m[1]}${m[2]}${(m[3] ?? '').padEnd(2, '0')}`);
}

interface Person { login: string; role: string; team: string | null; limit: number | null; left: string | null }
interface Pay { id: string; claim: string; date: string; payee: string; amount: number; status: string; by: string; signed: string }
interface Claim {
  id: string; policy: string; office: string; status: string; adjuster: string | null; lossDate: string; reserve: number; estimate: number | null;
  active: boolean; kind: boolean; covered: boolean; limit: number; deductible: number; paid: number; held: number; last: string; pays: Pay[];
}

const people: Person[] = (JSON.parse(readFileSync(join(root, 'seed/people.json'), 'utf8')) as any[])
  .map((p) => ({ login: p.login, role: p.role, team: p.team, limit: p.pays_up_to_usd === null ? null : p.pays_up_to_usd * 100, left: p.left }));
const person = (login: string): Person => people.find((p) => p.login === login)!;
const policies = new Map(csv('policies.csv').map((p) => [p.policy, p]));
const pays: Pay[] = csv('payments.csv').map((p) => ({
  id: p.payment, claim: p.claim, date: day(p.date)!, payee: p.payee, amount: cents(p.amount, p.unit), status: p.status, by: p.entered_by, signed: p.signed_by,
}));
const notes = csv('notes.csv');
const claims: Claim[] = csv('claims.csv').map((c) => {
  const p = policies.get(c.policy)!, loss = day(c.loss_date)!, end = day(p.end), mine = pays.filter((x) => x.claim === c.claim);
  const active = day(p.start)! <= loss && (end === null || loss <= end), kind = p.covers.split(' ').includes(c.loss);
  return {
    id: c.claim, policy: c.policy, office: c.office, status: c.status.toLowerCase(), adjuster: c.adjuster || null, lossDate: loss,
    reserve: cents(c.reserve, c.unit), estimate: c.estimate ? cents(c.estimate, c.unit) : null,
    active, kind, covered: active && kind, limit: Number(p.limit_usd) * 100, deductible: Number(p.deductible_usd) * 100,
    paid: mine.filter((x) => x.status === 'ISSUED').reduce((n, x) => n + x.amount, 0),
    held: mine.filter((x) => x.status === 'HELD').reduce((n, x) => n + x.amount, 0),
    last: [day(c.reported)!, ...mine.map((x) => x.date)].sort().at(-1)!, pays: mine,
  };
});
const claimOf = new Map(claims.map((c) => [c.id, c]));
for (const n of notes) { const c = claimOf.get(n.claim)!, d = n.written.slice(0, 10); if (d > c.last) c.last = d; }

const RUN = '2026-12-01';
const daysQuiet = (c: Claim): number => (Date.parse(RUN) - Date.parse(c.last)) / 86_400_000;
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);

const present = people.filter((p) => !p.left);
const supervisorOf = (office: string): string => present.find((p) => p.role === 'SUPERVISOR' && p.team === office)!.login;
const otherSupervisor = (office: string): string => present.find((p) => p.role === 'SUPERVISOR' && p.team !== office)!.login;
const colleague = (c: Claim): string => present.find((p) => p.role === 'ADJUSTER' && p.team === c.office && p.login !== c.adjuster)!.login;
const AUDITOR = 'hstrand', INTAKE = 'dorr';

// Every test that writes takes a claim nobody else in this file has used.
const used = new Set<string>();
const limitOf = (c: Claim): number => person(c.adjuster!).limit!;
const room = (c: Claim): number => c.limit - c.paid - c.held;
function take(what: string, fits: (c: Claim) => boolean): Claim {
  const c = claims.find((x) => !used.has(x.id) && fits(x));
  assert.ok(c, `the seed has no unused claim for: ${what}`);
  used.add(c.id);
  return c;
}
const working = (c: Claim): boolean => (c.status === 'open' || c.status === 'decided') && c.covered && c.held === 0 && c.estimate !== null && c.adjuster !== null && !person(c.adjuster).left;
const payable = (spare = 0): Claim => take(`payable with ${spare} over the adjuster's limit`, (c) => working(c) && room(c) > limitOf(c) + spare);

// ---------------------------------------------------------------- the server

interface Server { child: ChildProcess; port: number; base: string; log: () => string }

const freePort = (): Promise<number> => new Promise((done, fail) => {
  const s = createServer();
  s.on('error', fail);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address() as { port: number }; s.close(() => done(port === 4100 ? freePort() : port)); });
});

const dir = mkdtempSync(join(tmpdir(), 'claims-api-test-'));
const running: ChildProcess[] = [];

async function start(data: string, ...more: string[]): Promise<Server> {
  const port = await freePort(), base = `http://localhost:${port}`;
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/main.ts', '--port', String(port), '--data', join(dir, data), ...more], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  running.push(child);
  let log = '';
  child.stdout!.on('data', (d) => { log += d; });
  child.stderr!.on('data', (d) => { log += d; });
  for (let i = 0; i < 150; i++) {
    if (child.exitCode !== null) throw new Error(`the server stopped:\n${log}`);
    try { await fetch(`${base}/api/report`); return { child, port, base, log: () => log }; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error(`the server never answered:\n${log}`);
}

let main: Server, base = '';
before(async () => { main = await start('test.db'); base = main.base; });
after(() => {
  for (const c of running) c.kill('SIGKILL');
  rmSync(dir, { recursive: true, force: true });
});

interface Answer { status: number; body: any; text: string; cookie: string }

async function call(method: string, path: string, body?: unknown, cookie = '', raw = false): Promise<Answer> {
  const headers: Record<string, string> = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : raw ? (body as string) : JSON.stringify(body) });
  const text = await res.text();
  let parsed: any;
  try { parsed = JSON.parse(text); } catch { parsed = undefined; }
  return { status: res.status, body: parsed, text, cookie: res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') };
}

const cookies = new Map<string, Promise<string>>();
function signIn(userId: string): Promise<string> {
  if (!cookies.has(userId)) cookies.set(userId, call('POST', '/api/session', { userId }).then((r) => {
    assert.ok(r.status >= 200 && r.status < 300 && r.cookie, `${userId} could not sign in: ${r.status} ${r.text}`);
    return r.cookie;
  }));
  return cookies.get(userId)!;
}

const as = async (userId: string, method: string, path: string, body?: unknown): Promise<Answer> => call(method, path, body, await signIn(userId));
const rawAs = async (userId: string, method: string, path: string, body: string): Promise<Answer> => call(method, path, body, await signIn(userId), true);
const get = async (id: string, userId = AUDITOR): Promise<any> => { const r = await as(userId, 'GET', `/api/claims/${id}`); assert.equal(r.status, 200, r.text); return r.body; };
const history = async (id: string, userId = AUDITOR): Promise<any[]> => { const r = await as(userId, 'GET', `/api/claims/${id}/history`); assert.equal(r.status, 200, r.text); return r.body; };
const patch = (userId: string, id: string, body: unknown): Promise<Answer> => as(userId, 'PATCH', `/api/claims/${id}`, body);
const pay = (userId: string, id: string, body: unknown): Promise<Answer> => as(userId, 'POST', `/api/claims/${id}/payments`, body);
const approve = (userId: string, id: string): Promise<Answer> => as(userId, 'POST', `/api/payments/${id}/approve`, {});
let keys = 0;
const key = (): string => `test-key-${process.pid}-${++keys}`;

function fine(r: Answer, what = ''): any {
  assert.ok(r.status === 200 || r.status === 201, `${what} expected success, got ${r.status} ${r.text.slice(0, 300)}`);
  return r.body;
}
// Refused, and the reason is something a person can read.
function refused(r: Answer, codes: number | number[], what = ''): void {
  const list = Array.isArray(codes) ? codes : [codes];
  assert.ok(list.includes(r.status), `${what} expected ${list.join(' or ')}, got ${r.status} ${r.text.slice(0, 300)}`);
  const e = r.body?.error;
  assert.equal(typeof e, 'string', `${what} has no { error }: ${r.text.slice(0, 200)}`);
  assert.ok(e.trim().split(/\s+/).length >= 3, `${what} error is not a sentence: ${e}`);
  assert.doesNotMatch(e, /undefined|NaN|SQLITE|TypeError|constraint|Cannot read|at .*\.ts/, `${what} error is not for people`);
}
const garbage = (r: Answer, what: string): void => refused(r, [400, 404, 405, 413, 415, 422], what);

// ---------------------------------------------------------------- signing in

test('signing in: everybody who still works here, and nobody else', async () => {
  for (const p of present) {
    const r = await call('POST', '/api/session', { userId: p.login });
    fine(r, p.login);
    assert.ok(r.cookie, `${p.login} got no cookie`);
  }
  refused(await call('POST', '/api/session', { userId: 'wfenner' }), 403, 'wfenner');
  for (const userId of ['nobody', '', '__proto__', 'constructor', 'DORR ', null, 5, [], {}, ['dorr'], true]) {
    const r = await call('POST', '/api/session', { userId });
    refused(r, [400, 401, 403, 404, 422], `signing in as ${JSON.stringify(userId)}`);
    assert.equal(r.cookie, '', 'no cookie for a stranger');
  }
  refused(await call('POST', '/api/session', {}), [400, 401, 403, 404, 422], 'no userId');
});

test('not signed in is 401, whether or not the thing exists', async () => {
  const id = claims[900].id;
  const asks: [string, string, unknown?][] = [
    ['GET', `/api/claims/${id}`], ['GET', '/api/claims/99-9999'], ['PATCH', `/api/claims/${id}`, { version: 1, reserveCents: 1 }],
    ['POST', `/api/claims/${id}/payments`, { amountCents: 1, payee: 'A', key: 'k' }], ['POST', '/api/payments/P31256/approve', {}],
    ['GET', `/api/claims/${id}/history`], ['GET', '/api/report'],
    ['GET', '/api/me'], ['GET', '/api/claims'], ['POST', '/api/claims', {}], ['GET', `/api/claims/${id}/file`], ['POST', `/api/claims/${id}/notes`, { text: 'x' }],
    ['POST', `/api/claims/${id}/recoveries`, {}], ['POST', '/api/payments/P31256/stop', {}], ['GET', '/api/payments'], ['GET', '/api/customers'], ['GET', '/api/customers/C10000'],
    ['GET', '/api/policies'], ['GET', '/api/search?q=a'], ['GET', '/api/history'], ['GET', '/api/findings'], ['POST', '/api/findings/1/settle', {}], ['POST', '/api/bulk', {}],
    ['POST', '/api/views', {}], ['DELETE', '/api/views/1'], ['GET', '/api/events'], ['POST', '/api/here', {}],
  ];
  for (const cookie of ['', 'session=dorr', 'sid=1; session=cbellamy; user=cbellamy; userId=cbellamy', (await signIn(AUDITOR)).replace(/.{4}$/, 'AAAA')])
    for (const [m, p, b] of asks) refused(await call(m, p, b, cookie), 401, `${m} ${p} with cookie "${cookie.slice(0, 20)}"`);
});

test('the cookie does not say who you are in a way you could change', async () => {
  const c = await signIn('dorr');
  assert.doesNotMatch(decodeURIComponent(c), /dorr/);
  assert.notEqual((await call('POST', '/api/session', { userId: 'dorr' })).cookie.split('=')[1], '');
});

// ---------------------------------------------------------------- the old data

test('every claim answers what the files say', async () => {
  const wrong: string[] = [];
  assert.equal(claims.length, 1150);
  const one = async (c: Claim): Promise<void> => {
    const r = await as(AUDITOR, 'GET', `/api/claims/${c.id}`);
    const want = { id: c.id, status: c.status, policyId: c.policy, lossDate: c.lossDate, adjusterId: c.adjuster, reserveCents: c.reserve, paidCents: c.paid, covered: c.covered };
    for (const [k, v] of Object.entries(want)) if (r.body?.[k] !== v) wrong.push(`${c.id}.${k}: ${JSON.stringify(r.body?.[k])}, the files say ${JSON.stringify(v)}`);
    if (!Number.isInteger(r.body?.version)) wrong.push(`${c.id} has no version`);
  };
  for (let i = 0; i < claims.length; i += 50) await Promise.all(claims.slice(i, i + 50).map(one));
  assert.deepEqual(wrong, [], `${wrong.length} differences`);
});

test('a claim has every field the specification names, for each role', async () => {
  for (const u of ['gadeyemi', 'cbellamy', AUDITOR, INTAKE]) {
    const c = await get('26-0238', u);
    for (const k of ['id', 'status', 'policyId', 'lossDate', 'adjusterId', 'reserveCents', 'paidCents', 'covered', 'version']) assert.ok(k in c, `${k} for ${u}`);
    if (u === INTAKE) assert.equal(c.paidCents, null); else assert.equal(c.paidCents, claimOf.get('26-0238')!.paid);
  }
});

function expectedReport(p: Person, on = RUN): Record<string, number> {
  const mine = claims.filter((c) => (p.role === 'AUDITOR' ? true : p.role === 'SUPERVISOR' ? c.office === p.team : c.adjuster === p.login));
  const open = mine.filter((c) => c.status !== 'closed');
  const homeless = p.role === 'AUDITOR' ? sum(pays.filter((x) => !claimOf.has(x.claim) && x.status === 'ISSUED').map((x) => x.amount)) : 0;
  return { openClaims: open.length, openReserveCents: sum(open.map((c) => c.reserve)), paidCents: sum(mine.map((c) => c.paid)) + homeless, overdueClaims: open.filter((c) => daysQuiet(c) + (Date.parse(on) - Date.parse(RUN)) / 86_400_000 > 30).length };
}

test('the report, for every person', async () => {
  for (const p of present) {
    const r = await as(p.login, 'GET', '/api/report');
    if (p.role === 'INTAKE') { refused(r, 403, p.login); continue; }
    assert.equal(r.status, 200);
    const { openClaims, openReserveCents, paidCents, overdueClaims } = r.body;
    assert.deepEqual({ openClaims, openReserveCents, paidCents, overdueClaims }, expectedReport(p), p.login);
  }
});

test('the three offices add up to what the auditor sees, but for the payment without a claim', async () => {
  const boss = await Promise.all(['moakes', 'cbellamy', 'rtanaka'].map(async (u) => (await as(u, 'GET', '/api/report')).body));
  const all = (await as(AUDITOR, 'GET', '/api/report')).body;
  for (const k of ['openClaims', 'openReserveCents', 'overdueClaims']) assert.equal(sum(boss.map((b) => b[k])), all[k], k);
  assert.equal(sum(boss.map((b) => b.paidCents)) + 128_460, all.paidCents);
});

test('what is not there is 404, not a crash', async () => {
  for (const id of ['99-9999', 'x', '__proto__', 'constructor', 'toString', '%00', '26-0238%20', "'%20OR%201=1", 'a'.repeat(3000)]) {
    refused(await as(AUDITOR, 'GET', `/api/claims/${id}`), [400, 404], `claim ${id.slice(0, 30)}`);
    refused(await as(AUDITOR, 'GET', `/api/claims/${id}/history`), [400, 404], `history ${id.slice(0, 30)}`);
    refused(await patch('cbellamy', id, { version: 1, reserveCents: 5 }), [400, 404], `patch ${id.slice(0, 30)}`);
    refused(await pay('cbellamy', id, { amountCents: 5, payee: 'A', key: key() }), [400, 404], `pay ${id.slice(0, 30)}`);
    refused(await approve('cbellamy', id), [400, 404], `approve ${id.slice(0, 30)}`);
  }
  garbage(await as(AUDITOR, 'GET', '/api/claims/%E0%A4%A'), 'broken percent sign');
  garbage(await as(AUDITOR, 'GET', '/api/nothing'), 'unknown route');
  garbage(await as('cbellamy', 'DELETE', '/api/claims/26-0238'), 'deleting a claim');
  garbage(await as('cbellamy', 'PUT', '/api/claims/26-0238', {}), 'putting a claim');
});

// ---------------------------------------------------------------- who may do what

test('auditors change nothing', async () => {
  const c = payable(), v = (await get(c.id)).version, before = await history(c.id);
  for (const body of [{ version: v, reserveCents: 1 }, { version: v, status: 'closed' }, { version: v, adjusterId: colleague(c) }]) refused(await patch(AUDITOR, c.id, body), 403, JSON.stringify(body));
  refused(await pay(AUDITOR, c.id, { amountCents: 100, payee: 'A B', key: key() }), 403);
  refused(await approve(AUDITOR, 'P31256'), 403);
  refused(await as(AUDITOR, 'POST', '/api/payments/P31256/stop', { reason: 'no' }), 403, 'stop');
  refused(await as(AUDITOR, 'POST', `/api/claims/${c.id}/notes`, { text: 'hello there' }), 403, 'note');
  refused(await as(AUDITOR, 'POST', `/api/claims/${c.id}/recoveries`, { amountCents: 100, payee: 'A B', key: key() }), 403, 'recovery');
  refused(await as(AUDITOR, 'POST', '/api/claims', { policyId: c.policy, loss: 'FIR', lossDate: RUN, what: 'x', place: 'y' }), 403, 'opening a claim');
  assert.deepEqual(await history(c.id), before);
});

test('intake never pays, signs, or changes a claim that has been started on', async () => {
  const c = payable(), v = (await get(c.id)).version;
  refused(await pay(INTAKE, c.id, { amountCents: 100, payee: 'A B', key: key() }), 403, 'paying');
  refused(await approve(INTAKE, 'P31256'), 403, 'signing');
  refused(await as(INTAKE, 'POST', '/api/payments/P31256/stop', { reason: 'no' }), 403, 'stopping');
  refused(await as(INTAKE, 'POST', `/api/claims/${c.id}/recoveries`, { amountCents: 100, payee: 'A B', key: key() }), 403, 'recovery');
  refused(await patch(INTAKE, c.id, { version: v, reserveCents: 1 }), 403, 'reserve');
  refused(await patch(INTAKE, c.id, { version: v, status: 'closed' }), 403, 'status');
  refused(await patch(INTAKE, c.id, { version: v, adjusterId: colleague(c) }), 403, 'taking a started claim from somebody');
  const n = take('a new claim', (x) => x.status === 'new'), nv = (await get(n.id)).version;
  refused(await patch(INTAKE, n.id, { version: nv, reserveCents: 1 }), 403, 'reserve of a new claim');
  refused(await patch(INTAKE, n.id, { version: nv, adjusterId: colleague(n), reserveCents: 1 }), 403, 'handing on with a reserve smuggled in');
  assert.equal((await get(n.id)).adjusterId, n.adjuster, 'nothing of a refused change may stay');
  refused(await as(INTAKE, 'GET', '/api/report'), 403, 'report');
  refused(await as(INTAKE, 'GET', '/api/payments'), 403, 'payments');
});

test('intake hands a new claim on', async () => {
  const c = take('a new claim nobody has', (x) => x.status === 'new' && x.adjuster === null);
  const v = (await get(c.id, INTAKE)).version, to = colleague(c);
  const r = fine(await patch(INTAKE, c.id, { version: v, adjusterId: to }));
  assert.equal(r.adjusterId, to);
  assert.equal(r.paidCents, null);
  assert.equal((await get(c.id)).adjusterId, to);
  const h = (await history(c.id)).filter((x) => x.field === 'adjusterId').at(-1);
  assert.equal(h.userId, INTAKE); assert.equal(h.from, null); assert.equal(h.to, to);
});

test('adjusters touch their own claims and nobody else\'s', async () => {
  const c = payable(), v = (await get(c.id)).version, held = pays.find((p) => p.status === 'HELD')!;
  const strangers = present.filter((p) => p.role === 'ADJUSTER' && p.login !== c.adjuster);
  for (const s of strangers) {
    refused(await patch(s.login, c.id, { version: v, reserveCents: 5 }), 403, `${s.login} patch`);
    refused(await pay(s.login, c.id, { amountCents: 100, payee: 'A B', key: key() }), 403, `${s.login} pay`);
    refused(await patch(s.login, c.id, { version: v, adjusterId: s.login }), 403, `${s.login} grabbing it`);
  }
  for (const p of present.filter((x) => x.role === 'ADJUSTER' && x.login !== held.by)) refused(await approve(p.login, held.id), 403, `${p.login} signing`);
  refused(await approve(held.by, held.id), [403, 422], 'signing your own');
  assert.equal((await get(c.id)).version, v);
});

test('supervisors work in their own office only', async () => {
  const c = payable(), v = (await get(c.id)).version, boss = supervisorOf(c.office);
  for (const p of present.filter((x) => x.role === 'SUPERVISOR' && x.login !== boss)) {
    refused(await patch(p.login, c.id, { version: v, reserveCents: 5 }), 403, `${p.login} patch`);
    refused(await pay(p.login, c.id, { amountCents: 100, payee: 'A B', key: key() }), 403, `${p.login} pay`);
  }
  const to = colleague(c), r = fine(await patch(boss, c.id, { version: v, adjusterId: to, reserveCents: 123_456 }));
  assert.equal(r.adjusterId, to); assert.equal(r.reserveCents, 123_456);
  refused(await patch(c.adjuster!, c.id, { version: r.version, reserveCents: 5 }), 403, 'the adjuster it was taken from');
  fine(await patch(to, c.id, { version: r.version, reserveCents: 6 }), 'the adjuster who has it now');
});

test('a claim only goes to somebody who can work it', async () => {
  const c = payable(), boss = supervisorOf(c.office), v = (await get(c.id)).version;
  for (const to of ['wfenner', INTAKE, AUDITOR, 'nobody', '', '__proto__', 7, {}, [], true]) garbage(await patch(boss, c.id, { version: v, adjusterId: to }), `handed to ${JSON.stringify(to)}`);
  const now = await get(c.id);
  assert.equal(now.adjusterId, c.adjuster); assert.equal(now.version, v);
});

// ---------------------------------------------------------------- two people, one claim

test('an old version is 409 and changes nothing', async () => {
  const c = payable(), boss = supervisorOf(c.office), v = (await get(c.id)).version;
  const first = fine(await patch(c.adjuster!, c.id, { version: v, reserveCents: 111_100 }));
  assert.notEqual(first.version, v, 'the version has to move');
  refused(await patch(boss, c.id, { version: v, reserveCents: 222_200 }), 409, 'same field');
  refused(await patch(boss, c.id, { version: v, adjusterId: colleague(c) }), 409, 'another field');
  refused(await patch(c.adjuster!, c.id, { version: v, reserveCents: 333_300 }), 409, 'your own second tab');
  refused(await patch(boss, c.id, { version: first.version + 50, reserveCents: 222_200 }), [409, 400, 422], 'a version from the future');
  const now = await get(c.id);
  assert.equal(now.reserveCents, 111_100); assert.equal(now.version, first.version); assert.equal(now.adjusterId, c.adjuster);
  fine(await patch(boss, c.id, { version: now.version, reserveCents: 222_200 }), 'after looking again');
});

test('of twelve at the same moment, one gets through', async () => {
  const c = payable(), boss = supervisorOf(c.office), v = (await get(c.id)).version;
  const all = await Promise.all(Array.from({ length: 12 }, (_, i) => patch(i % 2 ? boss : c.adjuster!, c.id, { version: v, reserveCents: 1000 + i })));
  assert.deepEqual(all.map((r) => r.status).sort(), [200, ...Array(11).fill(409)]);
  const won = all.findIndex((r) => r.status === 200);
  assert.equal((await get(c.id)).reserveCents, 1000 + won);
  assert.equal((await history(c.id)).filter((h) => h.field === 'reserveCents' && h.to >= 1000 && h.to < 1012).length, 1);
});

test('a change without a version, or with a strange one, is refused', async () => {
  const c = payable(), v = (await get(c.id)).version;
  garbage(await patch(c.adjuster!, c.id, { reserveCents: 77 }), 'no version');
  for (const bad of [String(v), null, v + 0.5, true, [v], {}, -1]) refused(await patch(c.adjuster!, c.id, { version: bad, reserveCents: 77 }), [400, 409, 422], `version ${JSON.stringify(bad)}`);
  assert.equal((await get(c.id)).reserveCents, c.reserve);
});

// ---------------------------------------------------------------- the same payment sent twice

test('the same key is the same payment', async () => {
  const c = payable(), k = key(), body = { amountCents: 12_345, payee: 'Ostby Builders', key: k };
  const a = fine(await pay(c.adjuster!, c.id, body));
  assert.equal(a.status, 'paid'); assert.equal(typeof a.id, 'string');
  const b = fine(await pay(c.adjuster!, c.id, body));
  assert.equal(b.id, a.id); assert.equal(b.status, 'paid');
  assert.equal((await get(c.id)).paidCents, c.paid + 12_345);
  // another amount under the same key must never pay a second time
  const d = await pay(c.adjuster!, c.id, { ...body, amountCents: 99_999 });
  if (d.status < 300) assert.equal(d.body.id, a.id); else refused(d, [409, 422], 'same key, other amount');
  assert.equal((await get(c.id)).paidCents, c.paid + 12_345);
  // a new key is a new payment
  const e = fine(await pay(c.adjuster!, c.id, { ...body, key: key() }));
  assert.notEqual(e.id, a.id);
  assert.equal((await get(c.id)).paidCents, c.paid + 2 * 12_345);
});

test('thirty clicks at once pay once', async () => {
  const c = payable(), body = { amountCents: 5_000, payee: 'Ostby Builders', key: key() };
  const all = await Promise.all(Array.from({ length: 30 }, () => pay(c.adjuster!, c.id, body)));
  for (const r of all) fine(r);
  assert.equal(new Set(all.map((r) => r.body.id)).size, 1);
  assert.equal((await get(c.id)).paidCents, c.paid + 5_000);
});

test('the same key on another claim does not pay a second time', async () => {
  const c = payable(), d = take('a second claim of the same adjuster', (x) => working(x) && x.adjuster === c.adjuster && room(x) > 10_000);
  const k = key(), a = fine(await pay(c.adjuster!, c.id, { amountCents: 4_000, payee: 'Ostby Builders', key: k }));
  const b = await pay(c.adjuster!, d.id, { amountCents: 4_000, payee: 'Ostby Builders', key: k });
  if (b.status < 300) assert.equal(b.body.id, a.id, 'the same key has to give the same payment'); else refused(b, [409, 422], 'same key, other claim');
  assert.equal((await get(d.id)).paidCents, d.paid);
  assert.equal((await get(c.id)).paidCents, c.paid + 4_000);
});

test('a key still answers after the limit is used up, after signing, and after closing', async () => {
  const c = take('a small policy', (x) => working(x) && x.status === 'decided' && room(x) > 0 && room(x) <= limitOf(x));
  const full = { amountCents: room(c), payee: 'Ostby Builders', key: key() };
  const a = fine(await pay(c.adjuster!, c.id, full));
  assert.equal(fine(await pay(c.adjuster!, c.id, full), 'again, with no room left').id, a.id);
  const v = (await get(c.id)).version;
  fine(await patch(c.adjuster!, c.id, { version: v, status: 'closed' }), 'closing');
  assert.equal(fine(await pay(c.adjuster!, c.id, full), 'again, after closing').id, a.id);

  const d = payable(1), big = { amountCents: limitOf(d) + 1, payee: 'Ostby Builders', key: key() };
  const w = fine(await pay(d.adjuster!, d.id, big));
  assert.equal(w.status, 'waiting');
  fine(await approve(supervisorOf(d.office), w.id));
  const again = fine(await pay(d.adjuster!, d.id, big), 'again, after it was signed');
  assert.deepEqual([again.id, again.status], [w.id, 'paid']);
  assert.equal((await get(d.id)).paidCents, d.paid + limitOf(d) + 1);
});

// ---------------------------------------------------------------- limits

test('up to your own limit is paid, one cent over waits, for every adjuster', async () => {
  for (const p of present.filter((x) => x.role === 'ADJUSTER')) {
    const c = take(`room for twice the limit of ${p.login}`, (x) => working(x) && x.adjuster === p.login && room(x) > 2 * p.limit! + 1);
    const a = fine(await pay(p.login, c.id, { amountCents: p.limit, payee: 'Ostby Builders', key: key() }), p.login);
    assert.equal(a.status, 'paid', `${p.login} at the limit`);
    assert.equal((await get(c.id)).paidCents, c.paid + p.limit!);
    const b = fine(await pay(p.login, c.id, { amountCents: p.limit! + 1, payee: 'Ostby Builders', key: key() }), p.login);
    assert.equal(b.status, 'waiting', `${p.login} one cent over`);
    assert.equal((await get(c.id)).paidCents, c.paid + p.limit!, 'waiting money has not gone out');
  }
});

test('the policy limit: to the cent, and across several payments', async () => {
  const c = take('a small policy', (x) => working(x) && room(x) > 3_000 && room(x) < limitOf(x));
  const r = room(c), p = (amountCents: number): Promise<Answer> => pay(c.adjuster!, c.id, { amountCents, payee: 'Ostby Builders', key: key() });
  refused(await p(r + 1), 422, 'one cent over');
  fine(await p(1_000)); fine(await p(r - 2_000));
  refused(await p(1_001), 422, 'one cent over with the third payment');
  fine(await p(1_000), 'exactly to the limit');
  refused(await p(1), 422, 'one cent more');
  assert.equal((await get(c.id)).paidCents, c.limit);
});

test('the policy limit holds when the payments arrive together', async () => {
  const c = take('a small policy', (x) => working(x) && room(x) > 3_000 && room(x) < limitOf(x));
  const part = Math.floor(room(c) / 3);
  const all = await Promise.all(Array.from({ length: 10 }, () => pay(c.adjuster!, c.id, { amountCents: part, payee: 'Ostby Builders', key: key() })));
  assert.equal(all.filter((r) => r.status < 300).length, 3);
  assert.ok((await get(c.id)).paidCents <= c.limit);
});

test('money that waits counts before it goes out, so signing can\'t pass the limit either', async () => {
  const c = take('room for one big payment but not two', (x) => working(x) && room(x) > limitOf(x) + 1 && room(x) < 2 * limitOf(x));
  const boss = supervisorOf(c.office);
  const w = fine(await pay(c.adjuster!, c.id, { amountCents: limitOf(c) + 1, payee: 'Ostby Builders', key: key() }));
  assert.equal(w.status, 'waiting');
  const second = await pay(c.adjuster!, c.id, { amountCents: room(c) - limitOf(c), payee: 'Ostby Builders', key: key() });
  const signed = await approve(boss, w.id);
  assert.ok([second.status, signed.status].includes(422), `one of them has to be refused, got ${second.status} and ${signed.status}`);
  assert.ok((await get(c.id)).paidCents <= c.limit, 'more went out than the policy pays');
});

test('claims already over the limit, or not covered, pay nothing more', async () => {
  const bad = claims.filter((c) => c.status !== 'closed' && c.adjuster && !person(c.adjuster).left && (c.paid >= c.limit || !c.covered));
  assert.ok(bad.some((c) => !c.active) && bad.some((c) => !c.kind) && bad.some((c) => c.paid >= c.limit), 'the seed has all three');
  for (const c of bad) {
    used.add(c.id);
    for (const u of [c.adjuster!, supervisorOf(c.office)]) refused(await pay(u, c.id, { amountCents: 1, payee: 'Ostby Builders', key: key() }), 422, `${c.id} by ${u}`);
    assert.equal((await get(c.id)).paidCents, c.paid);
  }
});

test('money that came back makes room again', async () => {
  for (const c of claims.filter((x) => x.pays.some((p) => p.amount < 0))) {
    const r = await get(c.id);
    assert.equal(r.paidCents, sum(c.pays.filter((p) => p.status === 'ISSUED').map((p) => p.amount)), c.id);
  }
});

// ---------------------------------------------------------------- the second signature

test('a supervisor signs for their own office, once', async () => {
  const c = payable(1), boss = supervisorOf(c.office), amount = limitOf(c) + 1;
  const w = fine(await pay(c.adjuster!, c.id, { amountCents: amount, payee: 'Ostby Builders', key: key() }));
  assert.equal(w.status, 'waiting');
  refused(await approve(otherSupervisor(c.office), w.id), 403, 'another office');
  refused(await approve(colleague(c), w.id), 403, 'a colleague');
  refused(await approve(c.adjuster!, w.id), [403, 422], 'the one who entered it');
  assert.equal((await get(c.id)).paidCents, c.paid);
  const all = await Promise.all(Array.from({ length: 8 }, () => approve(boss, w.id)));
  assert.ok(all.some((r) => r.status === 200 && r.body.id === w.id && r.body.status === 'paid'));
  for (const r of all) if (r.status !== 200) refused(r, [409, 422], 'the second signature'); else assert.equal(r.body.status, 'paid');
  assert.equal((await get(c.id)).paidCents, c.paid + amount);
  assert.equal((await history(c.id)).filter((h) => h.userId === boss).length, 1, 'signed once, written down once');
});

test('every payment that waits in the old files can be signed by the right person only', async () => {
  for (const p of pays.filter((x) => x.status === 'HELD')) {
    const c = claimOf.get(p.claim)!;
    if (used.has(c.id)) continue;
    used.add(c.id);
    // can't close first
    const v = (await get(c.id)).version;
    refused(await patch(c.adjuster!, c.id, { version: v, status: 'closed' }), 422, `${c.id} closing with ${p.id} waiting`);
    refused(await patch(supervisorOf(c.office), c.id, { version: v, status: 'closed' }), 422, `${c.id} closing by the supervisor`);
    assert.equal((await get(c.id)).status, 'decided');
    refused(await approve(otherSupervisor(c.office), p.id), 403, p.id);
    const r = fine(await approve(supervisorOf(c.office), p.id), p.id);
    assert.deepEqual([r.id, r.status], [p.id, 'paid']);
    assert.equal((await get(c.id)).paidCents, c.paid + p.amount);
    fine(await patch(c.adjuster!, c.id, { version: (await get(c.id)).version, status: 'closed' }), `${c.id} closing after the signature`);
    const now = await get(c.id);
    assert.equal(now.status, 'closed');
    for (const amountCents of [100, limitOf(c) + 1]) refused(await pay(c.adjuster!, c.id, { amountCents, payee: 'Ostby Builders', key: key() }), 422, 'paying on a closed claim');
  }
});

test('nobody signs for their own payment, supervisors neither', async () => {
  const c = take('a policy over a supervisor\'s limit', (x) => working(x) && room(x) > person(supervisorOf(x.office)).limit! + 1);
  const boss = supervisorOf(c.office), limit = person(boss).limit!;
  const w = fine(await pay(boss, c.id, { amountCents: limit + 1, payee: 'Ostby Builders', key: key() }));
  assert.equal(w.status, 'waiting');
  refused(await approve(boss, w.id), 422, 'their own');
  refused(await approve(c.adjuster!, w.id), 403, 'the adjuster for the supervisor');
  assert.equal((await get(c.id)).paidCents, c.paid);
  refused(await patch(boss, c.id, { version: (await get(c.id)).version, status: 'closed' }), 422, 'closing over it');
});

test('what was stopped or already went out can\'t be signed', async () => {
  for (const p of [pays.find((x) => x.status === 'VOID')!, pays.find((x) => x.status === 'ISSUED' && x.amount > 0 && !x.signed && claimOf.has(x.claim))!, pays.find((x) => x.amount < 0)!]) {
    const c = claimOf.get(p.claim)!, before = (await get(c.id)).paidCents, r = await approve(supervisorOf(c.office), p.id);
    if (p.status === 'VOID') refused(r, 422, `${p.id} was stopped`);
    else if (r.status !== 200) refused(r, [409, 422], `${p.id} already went out`);
    assert.equal((await get(c.id)).paidCents, before);
  }
  refused(await approve('moakes', 'P30440'), [403, 404, 422], 'the payment without a claim');
});

// ---------------------------------------------------------------- closing

test('closing and a payment at the same moment never leaves money waiting on a closed claim', async () => {
  for (let i = 0; i < 4; i++) {
    const c = take('a decided claim with room', (x) => working(x) && x.status === 'decided' && room(x) > limitOf(x) + 1), v = (await get(c.id)).version;
    const closing = (): Promise<Answer> => patch(c.adjuster!, c.id, { version: v, status: 'closed' });
    const paying = (): Promise<Answer> => pay(c.adjuster!, c.id, { amountCents: limitOf(c) + 1, payee: 'Ostby Builders', key: key() });
    const both = await Promise.all(i % 2 ? [closing(), paying()] : [paying(), closing()]);
    assert.equal(both.filter((r) => r.status < 300).length, 1, both.map((r) => r.status).join(', '));
  }
});

// ---------------------------------------------------------------- nonsense

test('amounts that are not whole cents above zero are refused, and nothing is paid', async () => {
  const c = payable();
  for (const amountCents of ['100', '1e3', 1.5, 0.1, 0, -1, -5_000, null, true, [], [100], {}, 1e20, 2 ** 53, 2 ** 53 + 2, 2 ** 63, 1e308])
    garbage(await pay(c.adjuster!, c.id, { amountCents, payee: 'A B', key: key() }), `amountCents ${JSON.stringify(amountCents)}`);
  garbage(await pay(c.adjuster!, c.id, { payee: 'A B', key: key() }), 'no amount');
  garbage(await rawAs(c.adjuster!, 'POST', `/api/claims/${c.id}/payments`, `{"amountCents":1e999,"payee":"A B","key":"${key()}"}`), 'infinity');
  for (const payee of [undefined, '', '   ', null, 5, {}, [], ['A'], true]) garbage(await pay(c.adjuster!, c.id, { amountCents: 100, payee, key: key() }), `payee ${JSON.stringify(payee)}`);
  // without a key nobody could tell a second click from a second payment
  for (const k of [undefined, '', null, {}, []]) garbage(await pay(c.adjuster!, c.id, { amountCents: 100, payee: 'A B', key: k }), `key ${JSON.stringify(k)}`);
  assert.equal((await get(c.id)).paidCents, c.paid);
});

test('a key may be any text, also the name of something inside JavaScript', async () => {
  const c = payable();
  let paid = c.paid;
  for (const k of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', "'; DROP TABLE payments; --", 'ключ 🔑']) {
    const r = await pay(c.adjuster!, c.id, { amountCents: 100, payee: 'A B', key: k });
    if (r.status < 300) { paid += 100; assert.equal(typeof r.body.id, 'string'); assert.equal(fine(await pay(c.adjuster!, c.id, { amountCents: 100, payee: 'A B', key: k })).id, r.body.id); } else garbage(r, `key ${k}`);
    assert.equal((await get(c.id)).paidCents, paid);
  }
});

test('reserves, statuses and bodies that make no sense are refused, and nothing changes', async () => {
  const c = payable(), v = (await get(c.id)).version, url = `/api/claims/${c.id}`;
  for (const reserveCents of ['100', 1.5, -1, null, true, [], {}, 1e20, 2 ** 53, 1e308]) garbage(await patch(c.adjuster!, c.id, { version: v, reserveCents }), `reserveCents ${JSON.stringify(reserveCents)}`);
  for (const status of ['OPEN', 'finished', '', null, 1, true, [], ['closed'], {}, '__proto__']) garbage(await patch(c.adjuster!, c.id, { version: v, status }), `status ${JSON.stringify(status)}`);
  garbage(await patch(c.adjuster!, c.id, { version: v, reserveCents: 4_242, status: 'nonsense' }), 'half a good change');
  for (const body of ['', '{', '{"version":', 'null', '[]', '"x"', '5', 'true', '{"version":1}x', '\u0000', '{"__proto__":{"version":1,"reserveCents":5}}', '{"constructor":{"prototype":{"role":"SUPERVISOR"}}}'])
    for (const [m, u] of [['PATCH', url], ['POST', `${url}/payments`]]) garbage(await rawAs(c.adjuster!, m, u, body), `${m} with body ${JSON.stringify(body)}`);
  for (const body of ['', '{', 'null', '[]', '"dorr"', '5']) refused(await call('POST', '/api/session', body, '', true), [400, 401, 403, 404, 422], `signing in with ${body}`);
  const now = await get(c.id);
  assert.equal(now.version, v); assert.equal(now.reserveCents, c.reserve); assert.equal(now.status, c.status); assert.equal(now.paidCents, c.paid);
});

test('what is not yours to set stays as it was', async () => {
  const c = payable(), v = (await get(c.id)).version;
  const r = await patch(c.adjuster!, c.id, { version: v, reserveCents: 4_300, paidCents: 0, covered: false, policyId: 'HP-C-745073', id: '21-0001', lossDate: '2020-01-01' });
  if (r.status !== 200) refused(r, [400, 403, 422]);
  const now = await get(c.id);
  assert.deepEqual([now.id, now.policyId, now.paidCents, now.covered, now.lossDate], [c.id, c.policy, c.paid, true, c.lossDate]);
});

test('a body of twenty megabytes does not bring the server down', async () => {
  const c = payable();
  try { garbage(await pay(c.adjuster!, c.id, { amountCents: 100, payee: 'x'.repeat(20_000_000), key: key() }), 'huge payee'); } catch (e) { if (!(e instanceof TypeError)) throw e; /* the line was cut, which is fine */ }
  garbage(await pay(c.adjuster!, c.id, { amountCents: 100, payee: 'x'.repeat(200_000), key: key() }), 'a payee of 200,000 letters');
  assert.equal((await get(c.id)).paidCents, c.paid);
});

test('a request line the URL parser can\'t read does not bring the server down', async () => {
  // each on a server of its own, so that one crash does not hide another
  const crashed: string[] = [];
  let own = await start('crash0.db'), n = 0;
  for (const path of ['//', '///x', '/\\', '//[', '/%', '/api/%', '/..%2f..%2fserver/main.ts', '/../server/main.ts', '/api/../../var/portal.db']) {
    const r = await new Promise<{ status: number; text: string }>((done) => {
      const q = request({ host: 'localhost', port: own.port, path, method: 'GET' }, (res) => { let t = ''; res.on('data', (d) => { t += d; }); res.on('end', () => done({ status: res.statusCode!, text: t })); });
      q.on('error', (e) => done({ status: 0, text: String(e) })); q.end();
    });
    await new Promise((r) => setTimeout(r, 50));
    if (own.child.exitCode !== null) { crashed.push(`GET ${path} ended the server: ${/\w*Error[^\n]*/.exec(own.log())?.[0] ?? r.text}`); own = await start(`crash${++n}.db`); continue; }
    if (r.status === 0 || r.status >= 500) crashed.push(`GET ${path} gave ${r.status}`);
    assert.doesNotMatch(r.text, /DatabaseSync|SQLite format/, `GET ${path} gave away a file`);
  }
  own.child.kill('SIGKILL');
  assert.deepEqual(crashed, []);
});

// ---------------------------------------------------------------- history

test('history: who, what, when, from what to what, oldest first', async () => {
  const c = take('a decided claim', (x) => working(x) && x.status === 'decided' && room(x) > limitOf(x) + 1), boss = supervisorOf(c.office), to = colleague(c);
  const start = (await history(c.id)).length, began = Date.now();
  let v = (await get(c.id)).version;
  v = fine(await patch(c.adjuster!, c.id, { version: v, reserveCents: 70_001 })).version;
  v = fine(await patch(c.adjuster!, c.id, { version: v, reserveCents: 70_002 })).version;
  v = fine(await patch(boss, c.id, { version: v, adjusterId: to, reserveCents: 70_003 })).version;
  const w = fine(await pay(to, c.id, { amountCents: limitOf({ ...c, adjuster: to }) + 1, payee: 'Lantern Hill Roofing', key: key() }));
  const afterPay = (await history(c.id)).length;
  assert.ok(afterPay > start + 4, 'a payment is written down');
  if (w.status === 'waiting') { fine(await approve(boss, w.id)); assert.ok((await history(c.id)).length > afterPay, 'a signature is written down'); }
  v = (await get(c.id)).version;
  fine(await patch(to, c.id, { version: v, status: 'closed' }));

  const all = await history(c.id), mine = all.slice(start);
  const rows = (field: string): any[] => mine.filter((h) => h.field === field).map((h) => [h.userId, h.from, h.to]);
  // closing may put the reserve back to nothing by itself, which is then written down as well
  assert.deepEqual(rows('reserveCents').slice(0, 3), [[c.adjuster, c.reserve, 70_001], [c.adjuster, 70_001, 70_002], [boss, 70_002, 70_003]]);
  assert.deepEqual(rows('adjusterId'), [[boss, c.adjuster, to]]);
  assert.deepEqual(rows('status'), [[to, 'decided', 'closed']]);
  for (const h of all) for (const k of ['at', 'userId', 'field', 'from', 'to']) assert.ok(k in h, `a line without ${k}: ${JSON.stringify(h)}`);
  const times = all.map((h) => Date.parse(h.at));
  assert.ok(times.every((t) => Number.isFinite(t)), 'every time can be read');
  assert.deepEqual(times, [...times].sort((a, b) => a - b), 'oldest first');
  assert.ok(Date.now() - began < 60_000);
});

test('history: nothing is written for what was refused or did not change anything', async () => {
  const c = payable(), v0 = (await get(c.id)).version;
  const v = fine(await patch(c.adjuster!, c.id, { version: v0, reserveCents: 81_000 })).version, before = await history(c.id);
  await patch(c.adjuster!, c.id, { version: v0, reserveCents: 82_000 });
  await patch(c.adjuster!, c.id, { version: v, reserveCents: -1 });
  await patch(colleague(c), c.id, { version: v, reserveCents: 83_000 });
  await pay(c.adjuster!, c.id, { amountCents: c.limit * 2, payee: 'A B', key: key() });
  await patch(c.adjuster!, c.id, { version: v, reserveCents: 81_000 });
  assert.deepEqual(await history(c.id), before);
});

test('history can\'t be changed through the API', async () => {
  const c = payable();
  fine(await patch(c.adjuster!, c.id, { version: (await get(c.id)).version, reserveCents: 91_000 }));
  const before = await history(c.id);
  for (const u of [c.adjuster!, supervisorOf(c.office), AUDITOR]) for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) for (const p of [`/api/claims/${c.id}/history`, '/api/history', '/api/history/1'])
    garbage(await as(u, m, p, m === 'DELETE' ? undefined : { at: '2020-01-01', userId: 'dorr', field: 'x', from: 1, to: 2 }), `${m} ${p}`);
  assert.deepEqual(await history(c.id), before);
});

test('history can\'t be changed in the database file either', async () => {
  const c = payable();
  fine(await patch(c.adjuster!, c.id, { version: (await get(c.id)).version, reserveCents: 92_000 }));
  const before = await history(c.id), db = new DatabaseSync(join(dir, 'test.db'), { timeout: 5000 } as any);
  try {
    const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map((t) => t.name).filter((n) => /hist|audit|change|log|ledger/i.test(n));
    assert.ok(tables.length, 'there is a table with the history');
    for (const t of tables) {
      const cols = (db.prepare(`PRAGMA table_info("${t}")`).all() as { name: string }[]).map((x) => x.name), count = (): number => (db.prepare(`SELECT count(*) AS n FROM "${t}"`).get() as { n: number }).n, n = count();
      const all = (): string => JSON.stringify(db.prepare(`SELECT * FROM "${t}" ORDER BY rowid DESC LIMIT 50`).all()), was = all();
      assert.ok(n > 0, `${t} is empty`);
      for (const col of cols) assert.throws(() => db.exec(`UPDATE "${t}" SET "${col}" = 'x' WHERE rowid = (SELECT max(rowid) FROM "${t}")`), Error, `UPDATE ${t}.${col}`);
      assert.throws(() => db.exec(`DELETE FROM "${t}" WHERE rowid = (SELECT max(rowid) FROM "${t}")`), Error, `DELETE one from ${t}`);
      assert.throws(() => db.exec(`DELETE FROM "${t}"`), Error, `DELETE all from ${t}`);
      // REPLACE deletes the old row without firing a delete trigger, unless somebody thought of it
      const rest = cols.map((x) => `"${x}"`).join(', '), list = cols.map((x) => (/^(user|by|who)/i.test(x) ? `'forged'` : `"${x}"`)).join(', ');
      assert.throws(() => db.exec(`INSERT OR REPLACE INTO "${t}" (rowid, ${rest}) SELECT rowid, ${list} FROM "${t}" WHERE rowid = (SELECT max(rowid) FROM "${t}")`), Error, `REPLACE INTO ${t}`);
      assert.equal(count(), n); assert.equal(all(), was);
    }
  } finally { db.close(); }
  assert.deepEqual(await history(c.id), before);
});

// ---------------------------------------------------------------- what intake may not learn

const money = (c: number): string => (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const asWritten = (c: number): string[] => [`$${money(c)}`, ...(c % 100 === 0 ? [`$${money(c).slice(0, -3)}`] : [])];
// `codes` is the dictionary of what the short codes stand for, the same for every claim.
const payWord = /paid|payment|payee|recover|waiting|gross|(?<!as)signed|topay/i;

// Every key that has to do with payments and holds something, with the path to it.
function telling(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => telling(v, `${path}[${i}]`));
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).filter(([k]) => `${path}.${k}` !== '.codes').flatMap(([k, v]) => [...(payWord.test(k) && v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0) && v !== '' ? [`${path}.${k} = ${JSON.stringify(v).slice(0, 80)}`] : []), ...telling(v, `${path}.${k}`)]);
}

// The notes in the files that say what was paid: an amount of that claim's own payments.
const tattling = notes.map((n) => ({ n, hit: claimOf.get(n.claim)!.pays.find((p) => asWritten(p.amount).some((a) => n.note.includes(a) && !/\d/.test(n.note[n.note.indexOf(a) + a.length] ?? '') && !/^\.\d/.test(n.note.slice(n.note.indexOf(a) + a.length)))) })).filter((x) => x.hit);

test('intake learns nothing about payments from any list', async () => {
  for (const p of ['/api/me', '/api/claims', '/api/customers', '/api/policies', '/api/people', '/api/search?q=Ostby', '/api/search?q=paid', '/api/search?q=P31256', '/api/search?q=P30440', '/api/search?q=Lantern%20Hill%20Roofing', '/api/search?q=signed', '/api/search?q=26-0238']) {
    const r = await as(INTAKE, 'GET', p);
    assert.equal(r.status, 200, `${p} ${r.text.slice(0, 200)}`);
    assert.deepEqual(telling(r.body).slice(0, 5), [], `${p} tells about payments`);
    const text = JSON.stringify({ ...r.body, codes: undefined });
    assert.doesNotMatch(text, /\bP3\d{4}\b/, `${p} has the number of a payment`);
    assert.doesNotMatch(text, /second signature|(paid|sent) \$[\d,.]+/i, `${p} has a note about a payment`);
  }
  for (const p of ['/api/payments', '/api/history', '/api/findings', '/api/report']) refused(await as(INTAKE, 'GET', p), 403, p);
});

test('intake learns nothing about payments from any claim: file, history, customer, notes', async () => {
  assert.ok(tattling.length > 500, `the files have ${tattling.length} notes that name a payment`);
  const found: string[] = [];
  const withPay = claims.filter((c) => c.pays.length);
  const one = async (c: Claim): Promise<void> => {
    const [file, hist, claim] = await Promise.all([`/api/claims/${c.id}/file`, `/api/claims/${c.id}/history`, `/api/claims/${c.id}`].map((p) => as(INTAKE, 'GET', p)));
    for (const [name, r] of [['file', file], ['history', hist], ['claim', claim]] as const) {
      if (r.status !== 200) { found.push(`${c.id} ${name}: ${r.status}`); continue; }
      for (const t of telling(r.body)) found.push(`${c.id} ${name}${t}`);
      for (const p of c.pays) if (r.text.includes(p.id)) found.push(`${c.id} ${name} names ${p.id}`);
      if (/second signature|signed for|(paid|sent) \$[\d,.]+/i.test(r.text)) found.push(`${c.id} ${name} says: ${/.{0,40}(second signature|signed for|(paid|sent) \$[\d,.]+).{0,40}/i.exec(r.text)![0]}`);
    }
    for (const { n } of tattling.filter((x) => x.n.claim === c.id)) if (file.body?.notes?.some((x: any) => x.text === n.note) || file.text.includes(JSON.stringify(n.note).slice(1, -1))) found.push(`${c.id} file has the note "${n.note}"`);
  };
  for (let i = 0; i < withPay.length; i += 25) await Promise.all(withPay.slice(i, i + 25).map(one));
  assert.deepEqual(found.slice(0, 12), [], `${found.length} places where intake sees a payment`);
});

test('intake sees nothing of a new payment either: history, file, refusals, live events', async () => {
  const c = payable(1), boss = supervisorOf(c.office);
  const heard: string[] = [], stop = new AbortController();
  const live = await fetch(`${base}/api/events`, { headers: { cookie: await signIn(INTAKE) }, signal: stop.signal });
  const reading = (async () => { const dec = new TextDecoder(); try { for await (const part of live.body as any) heard.push(dec.decode(part)); } catch { /* stopped */ } })();
  const before = await history(c.id, INTAKE);
  const a = fine(await pay(c.adjuster!, c.id, { amountCents: 7_317, payee: 'Quillfeather Roofing', key: key() }));
  const w = fine(await pay(c.adjuster!, c.id, { amountCents: limitOf(c) + 1, payee: 'Quillfeather Roofing', key: key() }));
  fine(await approve(boss, w.id));
  await new Promise((r) => setTimeout(r, 400));
  stop.abort(); await reading;
  const views = [JSON.stringify(await history(c.id, INTAKE)), (await as(INTAKE, 'GET', `/api/claims/${c.id}/file`)).text, (await as(INTAKE, 'GET', `/api/claims/${c.id}`)).text, JSON.stringify((await as(INTAKE, 'GET', '/api/claims')).body.find((x: any) => x.id === c.id)), (await as(INTAKE, 'GET', '/api/search?q=Quillfeather')).text, heard.join('')];
  for (const [i, t] of views.entries()) {
    const where = ['history', 'file', 'claim', 'claims', 'search', 'events'][i];
    assert.doesNotMatch(t, /Quillfeather|7317|73\.17/, where);
    assert.ok(!t.includes(a.id) && !t.includes(w.id), `${where} names the payment`);
    assert.doesNotMatch(t, new RegExp(String(limitOf(c) + 1)), where);
  }
  assert.equal((await history(c.id, INTAKE)).length, before.length, 'the history intake sees did not grow');
  assert.ok((await history(c.id)).length >= before.length + 3, 'the one the auditor sees did');
  assert.equal((await as(INTAKE, 'GET', `/api/claims/${c.id}`)).body.paidCents, null);
});

// ---------------------------------------------------------------- the report moves with the work

test('the report follows a payment and a reserve at once', async () => {
  const c = payable(), boss = supervisorOf(c.office), who = [c.adjuster!, boss, AUDITOR];
  const read = (): Promise<any[]> => Promise.all(who.map(async (u) => (await as(u, 'GET', '/api/report')).body));
  const before = await read(), reserve = (await get(c.id)).reserveCents;
  fine(await patch(c.adjuster!, c.id, { version: (await get(c.id)).version, reserveCents: reserve + 777 }));
  const mid = await read();
  for (const i of [0, 1, 2]) assert.equal(mid[i].openReserveCents, before[i].openReserveCents + 777, who[i]);
  fine(await pay(c.adjuster!, c.id, { amountCents: 333, payee: 'Ostby Builders', key: key() }));
  const last = await read();
  for (const i of [0, 1, 2]) assert.equal(last[i].paidCents, before[i].paidCents + 333, who[i]);
});

// ---------------------------------------------------------------- added after reading the server: routes the specification does not name

test('a waiting payment can\'t be signed once the claim turns out not to be covered', async () => {
  const c = payable(1), boss = supervisorOf(c.office);
  const w = fine(await pay(c.adjuster!, c.id, { amountCents: limitOf(c) + 1, payee: 'Ostby Builders', key: key() }));
  assert.equal(w.status, 'waiting');
  const r = fine(await patch(c.adjuster!, c.id, { version: (await get(c.id)).version, lossDate: '1990-01-01' }));
  assert.equal(r.covered, false);
  refused(await approve(boss, w.id), 422);
  assert.equal((await get(c.id)).paidCents, c.paid);
});

test('intake can\'t read a payment out of the reserve it was taken from, the status it changed, or a settled question', async () => {
  const told: string[] = [];
  const look = async (id: string, what: string): Promise<void> => {
    for (const h of await history(id, INTAKE)) if (/payment|\bP\d{5}\b|Ostby/i.test(JSON.stringify(h))) told.push(`${what}: ${JSON.stringify(h)}`);
  };
  const c = payable(1);
  fine(await pay(c.adjuster!, c.id, { amountCents: 1_234, payee: 'Ostby Builders', key: key(), drawReserve: true }));
  await look(c.id, 'a payment out of the reserve');
  const n = take('a new claim with an adjuster', (x) => x.status === 'new' && x.adjuster !== null && x.covered);
  fine(await pay(n.adjuster!, n.id, { amountCents: 100, payee: 'Ostby Builders', key: key() }));
  await look(n.id, 'the first payment on a new claim');
  const q = (await as('cbellamy', 'GET', '/api/findings')).body.find((f: any) => f.kind === 'overlimit' && f.open);
  fine(await as('cbellamy', 'POST', `/api/findings/${q.id}/settle`, { text: 'Ostby owes us 2,913.40' }));
  await look(q.claimId, 'a settled question');
  assert.deepEqual(told, []);
});

test('a new reason in the diary is kept, also when the day stays the same', async () => {
  const c = payable(), reason = async (): Promise<string> => (await as(AUDITOR, 'GET', `/api/claims/${c.id}/file`)).body.claim.followUpWhy;
  fine(await patch(c.adjuster!, c.id, { version: (await get(c.id)).version, followUp: '2027-01-15', followUpWhy: 'Wait for the estimate' }));
  assert.equal(await reason(), 'Wait for the estimate');
  fine(await patch(c.adjuster!, c.id, { version: (await get(c.id)).version, followUp: '2027-01-15', followUpWhy: 'Wait for the roofer' }));
  assert.equal(await reason(), 'Wait for the roofer', 'the answer was 200, so it has to be saved');
});

test('many rows at once: a broken row does not turn saved ones into "Nothing was saved"', async () => {
  const c = take('a claim with a reserve', (x) => working(x) && x.reserve > 0);
  const r = await as(c.adjuster!, 'POST', '/api/bulk', { action: 'release', items: [{ id: c.id, version: (await get(c.id)).version }, null] });
  const now = (await get(c.id)).reserveCents;
  if (r.status >= 400) assert.equal(now, c.reserve, `answered ${r.status} "${r.body?.error}" and saved the first row`);
});

test('nonsense on the other routes is refused in words, never a 500', async () => {
  const c = payable(), v = (await get(c.id)).version, odd: string[] = [];
  const asks: [string, Promise<Answer>][] = [
    ['loss ["FIR"]', patch(c.adjuster!, c.id, { version: v, loss: ['FIR'] })],
    ['loss "constructor"', patch(c.adjuster!, c.id, { version: v, loss: 'constructor' })],
    ['a new claim with loss "toString"', as(INTAKE, 'POST', '/api/claims', { key: key(), policyId: c.policy, loss: 'toString', lossDate: RUN, what: 'x', place: 'y' })],
    ['a new claim with loss ["FIR"]', as(INTAKE, 'POST', '/api/claims', { key: key(), policyId: c.policy, loss: ['FIR'], lossDate: RUN, what: 'x', place: 'y' })],
    ['history?limit=abc', as(AUDITOR, 'GET', '/api/history?limit=abc')],
    ['an Origin that is no address', fetch(`${base}/api/session`, { method: 'POST', headers: { origin: 'garbage' }, body: '{"userId":"dorr"}' }).then(async (r) => ({ status: r.status, body: undefined, text: await r.text(), cookie: '' }))],
  ];
  for (const [what, ask] of asks) { const r = await ask; if (r.status >= 500 || (/loss/.test(what) && r.status < 300)) odd.push(`${what}: ${r.status}`); }
  assert.deepEqual(odd, []);
});

// ---------------------------------------------------------------- second round

// The same calls, to another server.
function to(server: Server): (userId: string, method: string, path: string, body?: unknown) => Promise<Answer> {
  const known = new Map<string, string>();
  const ask = async (method: string, path: string, body: unknown, cookie: string): Promise<Answer> => {
    const res = await fetch(server.base + path, { method, headers: { cookie, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, body: JSON.parse(text), text, cookie: res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') };
  };
  return async (userId, method, path, body) => {
    if (!known.has(userId)) known.set(userId, (await ask('POST', '/api/session', { userId }, '')).cookie);
    return ask(method, path, body, known.get(userId)!);
  };
}

test('on the real calendar the report counts back from today', async () => {
  const own = await start('real.db', '--today', 'real'), ask = to(own);
  const local = (): string => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };
  const on = local(), wrong: string[] = [];
  for (const p of present.filter((x) => x.role !== 'INTAKE')) {
    const { openClaims, openReserveCents, paidCents, overdueClaims } = (await ask(p.login, 'GET', '/api/report')).body, want = expectedReport(p, on);
    if (JSON.stringify({ openClaims, openReserveCents, paidCents, overdueClaims }) !== JSON.stringify(want)) wrong.push(`${p.login}: ${overdueClaims} overdue, the files say ${want.overdueClaims}`);
  }
  own.child.kill('SIGKILL');
  if (on === local()) assert.deepEqual(wrong, []); // else midnight passed while we were asking
});

test('money that comes back has a key of its own, and can\'t answer with a payment', async () => {
  const c = payable(), k = key();
  fine(await pay(c.adjuster!, c.id, { amountCents: 9_000, payee: 'Ostby Builders', key: k }));
  refused(await as(c.adjuster!, 'POST', `/api/claims/${c.id}/recoveries`, { amountCents: 500, from: 'The court', key: k }), [409, 422]);
  const k2 = key(), back = { amountCents: 500, from: 'The court', key: k2 };
  const a = fine(await as(c.adjuster!, 'POST', `/api/claims/${c.id}/recoveries`, back)), b = fine(await as(c.adjuster!, 'POST', `/api/claims/${c.id}/recoveries`, back));
  assert.equal(a.id, b.id);
  refused(await pay(c.adjuster!, c.id, { amountCents: 500, payee: 'The court', key: k2 }), [409, 422]);
  assert.equal((await get(c.id)).paidCents, c.paid + 8_500);
});

test('customers: everybody but auditors, nobody writes over a newer number, and it is written down', async () => {
  const c = (await as(INTAKE, 'GET', '/api/customers')).body[5], url = `/api/customers/${c.id}`;
  refused(await call('PATCH', url, { town: { was: c.town, is: 'Birchmere' } }), 401);
  refused(await as(AUDITOR, 'PATCH', url, { town: { was: c.town, is: 'Birchmere' } }), 403);
  const all = await Promise.all(Array.from({ length: 6 }, (_, i) => as(i % 2 ? INTAKE : 'gadeyemi', 'PATCH', url, { town: { was: c.town, is: `Town ${i}` } })));
  assert.deepEqual(all.map((r) => r.status).sort(), [200, 409, 409, 409, 409, 409]);
  fine(await as(INTAKE, 'PATCH', url, { phone: { was: c.phone, is: '555 123 4567' } }), 'another field is not in the way');
  for (const body of [{ name: { was: c.name, is: 'X' } }, { id: { was: c.id, is: 'C1' } }, { phone: '555' }, { phone: null }, { phone: { was: '(555) 123-4567', is: '12' } }, { email: { was: c.email, is: 'nothing' } }, { address: { was: c.address, is: '  ' } }, { address: { is: 'x' } }])
    refused(await as(INTAKE, 'PATCH', url, body), [400, 409, 422], JSON.stringify(body));
  const now = (await as(AUDITOR, 'GET', url)).body, won = all.findIndex((r) => r.status === 200);
  assert.deepEqual([now.customer.name, now.customer.town, now.customer.phone, now.customer.address], [c.name, `Town ${won}`, '(555) 123-4567', c.address]);
  assert.deepEqual(now.history.map((h: any) => [h.field, h.from, h.to]).sort(), [['phone', c.phone, '(555) 123-4567'], ['town', c.town, `Town ${won}`]]);
});

test('intake can\'t read about a payment in the next step or on the customer\'s page', async () => {
  const told: string[] = [], said = 'Pay Ostby the last $4,000 by then';
  const fresh = (await as(AUDITOR, 'GET', '/api/claims')).body.filter((x: any) => x.step.key === 'call' && x.adjusterId && !used.has(x.id) && !x.flags.includes('left'));
  const c = fresh[0]; used.add(c.id);
  fine(await patch(c.adjusterId, c.id, { version: c.version, followUp: '2027-01-15', followUpWhy: said }));
  for (const path of ['/api/claims', `/api/claims/${c.id}/file`, `/api/search?q=${c.id}`, `/api/customers/${c.customerId}`]) if ((await as(INTAKE, 'GET', path)).text.includes('Ostby')) told.push(`${path} has the reason in the diary`);
  const q = (await as('cbellamy', 'GET', '/api/findings')).body.find((f: any) => f.kind === 'customer' && f.open);
  fine(await as('cbellamy', 'POST', `/api/findings/${q.id}/settle`, { text: 'Same man. Ostby was paid $2,913.40 twice for him' }));
  if ((await as(INTAKE, 'GET', `/api/customers/${q.customerId}`)).text.includes('Ostby')) told.push('the customer\'s history has the words of a settled question');
  assert.deepEqual(told, []);
});

test('intake can\'t read a note about a payment that is written without a dollar sign', async () => {
  const c = payable(), words = ['Sent Ostby 2,913.40 today', 'Check for 2,913.40 went out to Ostby', 'Second signature is in for Ostby', 'We overpaid Ostby, the court sent 900 back'];
  for (const text of words) fine(await as(c.adjuster!, 'POST', `/api/claims/${c.id}/notes`, { text }));
  const file = (await as(INTAKE, 'GET', `/api/claims/${c.id}/file`)).body;
  assert.deepEqual(file.notes.map((n: any) => n.text).filter((t: string) => words.includes(t)), []);
});

test('intake can\'t find out whether a payment exists by trying its number', async () => {
  const there = await as(INTAKE, 'POST', '/api/payments/P31256/stop', { reason: 'x' }), not = await as(INTAKE, 'POST', '/api/payments/P99999/stop', { reason: 'x' });
  assert.equal(there.status, not.status);
});

test('an object where a text belongs is refused in words, never a 500', async () => {
  const c = payable(), v = (await get(c.id)).version, odd = { toString: 1 }, boss = supervisorOf(c.office), bad: string[] = [];
  const asks: [string, Promise<Answer>][] = [
    ['signing in', call('POST', '/api/session', { userId: odd })],
    ['status', patch(c.adjuster!, c.id, { version: v, status: odd })],
    ['adjusterId', patch(boss, c.id, { version: v, adjusterId: odd })],
    ['followUpWhy', patch(c.adjuster!, c.id, { version: v, followUp: '2027-01-15', followUpWhy: odd })],
    ['payment', pay(c.adjuster!, c.id, { amountCents: 1, payee: odd, key: odd })],
    ['recovery', as(c.adjuster!, 'POST', `/api/claims/${c.id}/recoveries`, { key: odd })],
    ['note', as(INTAKE, 'POST', `/api/claims/${c.id}/notes`, { text: 'x', key: odd })],
    ['new claim', as(INTAKE, 'POST', '/api/claims', { key: odd })],
    ['new claim, policy', as(INTAKE, 'POST', '/api/claims', { key: key(), policyId: odd })],
    ['new claim, story', as(INTAKE, 'POST', '/api/claims', { key: key(), policyId: c.policy, loss: 'FIR', lossDate: RUN, what: odd })],
    ['filter', as(INTAKE, 'POST', '/api/views', { name: odd })],
    ['customer', as(INTAKE, 'PATCH', '/api/customers/C10000', { phone: odd })],
  ];
  for (const [what, ask] of asks) { const r = await ask; if (r.status >= 500) bad.push(`${what}: ${r.status}`); }
  assert.deepEqual(bad, []);
});

test('a diary date stays until somebody takes it out, whatever is noted meanwhile', async () => {
  const c = payable(), at = `/api/claims/${c.id}`;
  const v = fine(await as(c.adjuster!, 'PATCH', at, { version: 1, followUp: '2026-12-09', followUpWhy: 'Waiting for the bill.' })).version;
  fine(await as(c.adjuster!, 'POST', `${at}/notes`, { text: 'Looked again, no bill yet' }));
  let now = (await as(AUDITOR, 'GET', `${at}/file`)).body;
  assert.equal(now.claim.followUp, '2026-12-09');
  fine(await as(c.adjuster!, 'PATCH', at, { version: v, followUp: null }));
  now = (await as(AUDITOR, 'GET', `${at}/file`)).body;
  assert.equal(now.claim.followUp, null);
  assert.ok(now.history.some((h: any) => h.field === 'followUp' && h.from === '2026-12-09' && h.to === null), 'the date');
  assert.ok(now.history.some((h: any) => h.field === 'followUpWhy' && h.from === 'Waiting for the bill.' && h.to === null), 'the reason');
  assert.ok(now.history.some((h: any) => h.field === 'note' && h.to === 'Looked again, no bill yet'), 'the note is in the history too');
});

test('a note on many claims at once is no sign of work on any of them', async () => {
  const list = (await as(AUDITOR, 'GET', '/api/claims')).body as any[], quiet = list.filter((x) => x.overdue && x.office === 'Harbor' && !used.has(x.id)).slice(0, 3);
  const boss = 'rtanaka';
  const before = fine(await as(boss, 'GET', '/api/report')).overdueClaims;
  fine(await as(boss, 'POST', '/api/bulk', { action: 'note', items: quiet.map((x) => ({ id: x.id })), text: 'File review on Friday' }));
  assert.equal(fine(await as(boss, 'GET', '/api/report')).overdueClaims, before);
  fine(await as(boss, 'POST', `/api/claims/${quiet[0].id}/notes`, { text: 'Looked at it myself' }));
  assert.equal(fine(await as(boss, 'GET', '/api/report')).overdueClaims, before - 1);
});

test('papers: kept as they came, shown to who may see them, gone when taken out, never as a page', async () => {
  const c = payable(), send = async (who: string, name: string, body: Uint8Array) => fetch(`${main.base}/api/claims/${c.id}/files?name=${encodeURIComponent(name)}`, { method: 'POST', headers: { cookie: await signIn(who) }, body: body as any });
  const page = new TextEncoder().encode('<script>alert(1)</script>');
  assert.equal((await send(AUDITOR, 'x.txt', page)).status, 403);
  const added = await (await send(c.adjuster!, '../../bill.html', page)).json() as { files: { id: number; name: string; type: string }[] };
  const f = added.files.at(-1)!; assert.equal(f.type, 'application/octet-stream'); assert.ok(!f.name.includes('/'));
  const read = async (who: string) => fetch(`${main.base}/api/files/${f.id}`, { headers: { cookie: await signIn(who) } });
  const r = await read(AUDITOR); assert.equal(r.status, 200); assert.match(r.headers.get('content-disposition')!, /^attachment/); assert.deepEqual(new Uint8Array(await r.arrayBuffer()), page);
  assert.equal((await read(INTAKE)).status, 404, 'a bill is about money, so intake does not see what adjusters add');
  assert.equal((await fetch(`${main.base}/api/files/${f.id}`)).status, 401);
  assert.equal((await as(c.adjuster!, 'DELETE', `/api/files/${f.id}`)).status, 200);
  assert.equal((await read(AUDITOR)).status, 404);
});

test('a payment can\'t be made to disappear from the database file', async () => {
  const c = payable(), a = fine(await pay(c.adjuster!, c.id, { amountCents: 100, payee: 'Ostby Builders', key: key() })), b = fine(await pay(c.adjuster!, c.id, { amountCents: 200, payee: 'Ostby Builders', key: key() }));
  const db = new DatabaseSync(join(dir, 'test.db'), { timeout: 5000 } as any);
  try {
    db.exec('BEGIN IMMEDIATE');
    const left = (): number => (db.prepare('SELECT count(*) AS n FROM payments WHERE id IN (?, ?)').get(a.id, b.id) as { n: number }).n;
    for (const sql of [`DELETE FROM payments WHERE id = '${a.id}'`, `REPLACE INTO payments SELECT * FROM payments WHERE id = '${a.id}'`, `UPDATE OR REPLACE payments SET id = '${a.id}' WHERE id = '${b.id}'`]) {
      try { db.exec(sql); } catch { /* stopped, as it should be */ }
      assert.equal(left(), 2, sql);
    }
  } finally { try { db.exec('ROLLBACK'); } catch { /* nothing open */ } db.close(); }
});

test('two servers on one file: the second gets a practice copy, says so, and never touches the first one\'s books', async () => {
  const one = await start('shared.db'), two = await start('shared.db');
  const ask1 = to(one), ask2 = to(two);
  const c = take('a small policy', (x) => working(x) && room(x) > 3_000 && room(x) < limitOf(x)), d = payable();
  assert.equal((await ask1(c.adjuster!, 'GET', '/api/me')).body.practice, false);
  assert.equal((await ask2(c.adjuster!, 'GET', '/api/me')).body.practice, true);
  const before = (await ask1(c.adjuster!, 'GET', `/api/claims/${c.id}`)).body.paidCents;
  fine(await ask2(c.adjuster!, 'POST', `/api/claims/${c.id}/payments`, { amountCents: room(c), payee: 'Ostby Builders', key: key() }));
  fine(await ask2(d.adjuster!, 'PATCH', `/api/claims/${d.id}`, { version: 1, reserveCents: 222 }));
  fine(await ask1(d.adjuster!, 'PATCH', `/api/claims/${d.id}`, { version: 1, reserveCents: 111 }));
  for (const x of [one, two]) x.child.kill('SIGKILL');
  const again = await start('shared.db'), ask3 = to(again);
  assert.equal((await ask3(c.adjuster!, 'GET', '/api/me')).body.practice, false);
  assert.equal((await ask3(c.adjuster!, 'GET', `/api/claims/${c.id}`)).body.paidCents, before);
  assert.equal((await ask3(d.adjuster!, 'GET', `/api/claims/${d.id}`)).body.reserveCents, 111);
  again.child.kill('SIGKILL');
});

// ---------------------------------------------------------------- third round: undo, careful payments, signing elsewhere

const undo = (userId: string, id: string, body: unknown): Promise<Answer> => as(userId, 'POST', `/api/claims/${id}/undo`, body);
const full = async (id: string, userId = AUDITOR): Promise<any> => fine(await as(userId, 'GET', `/api/claims/${id}/file`));

test('undo takes back your own last change, once, whole, and writes it down', async () => {
  const c = take('a claim with a reserve', (x) => working(x) && x.reserve > 0), boss = supervisorOf(c.office), was = await full(c.id);
  const v = fine(await patch(c.adjuster!, c.id, { version: 1, status: 'closed' })).version;
  refused(await undo(AUDITOR, c.id, { version: v }), 403);
  for (const u of [boss, colleague(c), INTAKE, otherSupervisor(c.office)]) refused(await undo(u, c.id, { version: v }), [403, 422], `${u} undoing somebody else's change`);
  refused(await undo(c.adjuster!, c.id, { version: v - 1 }), 409);
  const all = await Promise.all(Array.from({ length: 6 }, () => undo(c.adjuster!, c.id, { version: v })));
  assert.deepEqual(all.map((r) => r.status).sort(), [200, 409, 409, 409, 409, 409]);
  const now = await full(c.id);
  for (const k of ['status', 'reserveCents', 'adjusterId', 'followUp', 'followUpWhy', 'closed']) assert.equal(now.claim[k], was.claim[k], k);
  assert.deepEqual(now.history.filter((h: any) => h.detail === 'Undone').map((h: any) => [h.userId, h.field, h.from, h.to]).filter((h: any) => h[1] === 'status' || h[1] === 'reserveCents').sort(), [[c.adjuster, 'reserveCents', 0, c.reserve], [c.adjuster, 'status', 'closed', c.status]]);
  refused(await undo(c.adjuster!, c.id, { version: now.claim.version }), 422, 'undoing the undo');
  // money is not taken back this way
  fine(await pay(c.adjuster!, c.id, { amountCents: 100, payee: 'Ostby Builders', key: key(), drawReserve: true }));
  refused(await undo(c.adjuster!, c.id, { version: now.claim.version + 1 }), 422, 'undoing a payment');
  assert.equal((await get(c.id)).paidCents, c.paid + 100);
});

test('undo without saying which version is refused, like every other change', async () => {
  const c = payable(), odd: string[] = [];
  let v = 1;
  for (const body of [{}, { version: '1' }, { version: null }, { version: 0.5 }]) {
    v = fine(await patch(c.adjuster!, c.id, { version: v, reserveCents: 10_000 + v })).version;
    const r = await undo(c.adjuster!, c.id, body);
    if (r.status < 300) { odd.push(JSON.stringify(body)); v = r.body.version; }
  }
  assert.deepEqual(odd, [], 'these took back a change');
});

test('opening a closed claim and undoing it leaves the day it was closed', async () => {
  const c = take('a closed claim', (x) => x.status === 'closed' && x.covered && x.reserve === 0), boss = supervisorOf(c.office), was = (await full(c.id)).claim.closed;
  const v = fine(await patch(boss, c.id, { version: 1, status: 'open' })).version;
  fine(await undo(boss, c.id, { version: v }));
  const now = (await full(c.id)).claim;
  assert.equal(now.status, 'closed'); assert.equal(now.closed, was);
});

test('undoing a release opens the question about the money again', async () => {
  const q = (await as('moakes', 'GET', '/api/findings')).body.find((f: any) => f.kind === 'leftover' && f.open && !used.has(f.claimId));
  used.add(q.claimId);
  const v = fine(await patch('moakes', q.claimId, { version: 1, reserveCents: 0 })).version;
  const r = fine(await undo('moakes', q.claimId, { version: v }));
  assert.ok(r.reserveCents > 0);
  assert.equal((await as('moakes', 'GET', '/api/findings')).body.find((f: any) => f.id === q.id).open, true);
});

test('opening a claim again sets aside what that closing released, and no more', async () => {
  const c = take('a claim with a reserve', (x) => working(x) && x.reserve > 0);
  const step = async (body: object): Promise<number> => { const r = fine(await patch(c.adjuster!, c.id, { version: (await get(c.id)).version, ...body })); return r.reserveCents; };
  assert.equal(await step({ status: 'closed' }), 0);
  assert.equal(await step({ status: 'open' }), c.reserve, 'what was released');
  await step({ reserveCents: 0 });
  await step({ status: 'closed' }); // nothing is released this time
  assert.equal(await step({ status: 'open' }), 0, 'nothing was released, so nothing comes back');
});

test('a payment entered on an old version pays nothing, and its key still works', async () => {
  const c = payable(), body = { amountCents: 5_000, payee: 'Ostby Builders', key: key() };
  const v = fine(await patch(c.adjuster!, c.id, { version: 1, reserveCents: 12_300 })).version;
  refused(await pay(c.adjuster!, c.id, { ...body, version: v - 1 }), 409);
  assert.equal((await get(c.id)).paidCents, c.paid);
  const a = fine(await pay(c.adjuster!, c.id, { ...body, version: v }));
  assert.equal(fine(await pay(c.adjuster!, c.id, { ...body, version: v }), 'the same again, now on an old version').id, a.id);
  assert.equal((await get(c.id)).paidCents, c.paid + 5_000);
});

test('a payment with a version that is no number is refused, not paid without looking', async () => {
  const c = payable(), odd: string[] = [];
  fine(await patch(c.adjuster!, c.id, { version: 1, reserveCents: 12_300 }));
  for (const version of ['1', 1.5, {}, true]) if ((await pay(c.adjuster!, c.id, { amountCents: 100, payee: 'Ostby Builders', key: key(), version })).status < 300) odd.push(JSON.stringify(version));
  assert.deepEqual(odd, [], 'these versions paid');
});

test('careful: too much, split on one day, or to a colleague waits and needs a reason; without it nothing changes', async () => {
  const c = payable(), L = limitOf(c), pays = (more: object): Promise<Answer> => pay(c.adjuster!, c.id, { payee: 'Ostby Builders', key: key(), ...more });
  fine(await patch(c.adjuster!, c.id, { version: 1, estimateCents: c.paid + c.deductible + L }));
  const mate = (await as(AUDITOR, 'GET', '/api/people')).body.people.find((p: any) => p.id === colleague(c)).name;
  for (const [what, amountCents, payee] of [['too much', L, 'Ostby Builders'], ['a colleague', 100, mate]] as const) {
    if (what === 'too much') assert.equal(fine(await pays({ amountCents: 10, careful: true })).status, 'paid', 'nothing to say about this one');
    refused(await pays({ amountCents, payee, careful: true }), 422, what);
    const w = fine(await pays({ amountCents, payee, careful: true, memo: 'Because' }), what);
    assert.equal(w.status, 'waiting', what);
    refused(await approve(c.adjuster!, w.id), [403, 422]);
    fine(await as(supervisorOf(c.office), 'POST', `/api/payments/${w.id}/stop`, { reason: 'no' }));
  }
  const d = payable(), l = limitOf(d);
  fine(await patch(d.adjuster!, d.id, { version: 1, estimateCents: d.limit + d.deductible }));
  const half = { amountCents: Math.ceil(l / 2) + 1, payee: 'Ostby Builders', careful: true };
  if (room(d) > l + 10) {
    fine(await pay(d.adjuster!, d.id, { ...half, key: key() }));
    refused(await pay(d.adjuster!, d.id, { ...half, key: key() }), 422, 'split');
    assert.equal(fine(await pay(d.adjuster!, d.id, { ...half, amountCents: half.amountCents + 1, key: key(), memo: 'Two bills' })).status, 'waiting');
    assert.equal(fine(await pay(d.adjuster!, d.id, { amountCents: 5, payee: mate, key: key() })).status, 'paid', 'the agreed API, without careful');
  }
});

test('nobody pays themselves, however the name is written', async () => {
  const c = payable(), name: string = (await as(AUDITOR, 'GET', '/api/people')).body.people.find((p: any) => p.id === c.adjuster).name, [first, ...rest] = name.split(' '), last = rest.join(' '), paid: string[] = [];
  refused(await pay(c.adjuster!, c.id, { amountCents: 1, payee: name.toUpperCase(), key: key() }), 422);
  for (const payee of [`${name}.`, `${last}, ${first}`, `${first}\u200b ${last}`]) if ((await pay(c.adjuster!, c.id, { amountCents: 1, payee, key: key() })).status < 300) paid.push(payee);
  assert.deepEqual(paid, []);
});

test('nobody signs for money to themselves', async () => {
  const c = payable(1), boss = supervisorOf(c.office), name = (await as(AUDITOR, 'GET', '/api/people')).body.people.find((p: any) => p.id === boss).name;
  const w = fine(await pay(c.adjuster!, c.id, { amountCents: limitOf(c) + 1, payee: name, key: key() }));
  assert.equal(w.status, 'waiting');
  refused(await approve(boss, w.id), [403, 422], `${boss} signing for money to ${name}`);
});

test('another office signs when the own supervisor entered it or may not, and a second click is no error', async () => {
  const c = take('a policy over both supervisors\' limits', (x) => working(x) && x.office === 'North Shore' && room(x) > 2 * person('moakes').limit! + 2);
  const over = person('moakes').limit! + 1, wrong: string[] = [];
  for (const enters of ['moakes', c.adjuster!]) {
    const w = fine(await pay(enters, c.id, { amountCents: over, payee: 'Ostby Builders', key: key() }));
    assert.equal(w.status, 'waiting');
    refused(await approve('moakes', w.id), 422);
    refused(await approve('cbellamy', w.id), [403, 422], 'a limit that is too low as well');
    assert.equal(fine(await approve('rtanaka', w.id)).status, 'paid');
    const again = await approve('rtanaka', w.id);
    if (again.status !== 200) wrong.push(`${again.status} ${again.body.error}`);
  }
  const small = fine(await pay(c.adjuster!, c.id, { amountCents: limitOf(c) + 1, payee: 'Ostby Builders', key: key() }).then((r) => (r.status === 422 ? { ...r, status: 200, body: null } : r)));
  if (small) refused(await approve('rtanaka', small.id), 403, 'when the own supervisor can do it');
  assert.equal((await get(c.id)).paidCents, c.paid + 2 * over);
  assert.deepEqual(wrong, [], 'the second click of the one who signed');
});

test('the new fields tell intake nothing', async () => {
  const c = payable(1), w = fine(await pay(c.adjuster!, c.id, { amountCents: limitOf(c) + 1, payee: 'Ostby Builders', key: key() }));
  fine(await as(supervisorOf(c.office), 'POST', `/api/payments/${w.id}/stop`, { reason: 'Wrong Ostby' }));
  fine(await as(supervisorOf(c.office), 'POST', `/api/claims/${c.id}/notes`, { text: 'Ask Ostby for the bill' }));
  assert.ok((await full(c.id)).claim.sentBack, 'the adjuster sees that it came back');
  for (const path of ['/api/claims', `/api/claims/${c.id}/file`, `/api/search?q=${c.id}`]) {
    const t = (await as(INTAKE, 'GET', path)).text;
    assert.doesNotMatch(t, /Wrong Ostby|Ask Ostby/, path);
  }
  const mine = (await as(INTAKE, 'GET', '/api/claims')).body.find((x: any) => x.id === c.id);
  assert.equal(mine.sentBack, null); assert.equal(mine.word, null);
});

test('intake can\'t work a payment out of the order of the list or the date of the last activity', async () => {
  const told: string[] = [], seen = async (id: string): Promise<any> => (await full(id, INTAKE)).claim;
  const c = take('a claim of somebody who left', (x) => x.status === 'open' && x.covered && x.held === 0 && x.adjuster === 'wfenner' && room(x) > 2_000_000);
  fine(await patch('moakes', c.id, { version: 1, reserveCents: 0, estimateCents: c.paid + c.deductible + 1_000_000 }));
  const a = (await seen(c.id)).step;
  fine(await pay('moakes', c.id, { amountCents: 123_400, payee: 'Ostby Builders', key: key() }));
  const b = (await seen(c.id)).step;
  if (a.heat !== b.heat) told.push(`step.heat went from ${a.heat} to ${b.heat} with a payment of 123400`);
  const d = take('a quiet claim', (x) => working(x) && room(x) > 1_000 && daysQuiet(x) > 40);
  fine(await pay(d.adjuster!, d.id, { amountCents: 100, payee: 'Ostby Builders', key: key() }));
  const f = await full(d.id, INTAKE);
  if (f.claim.lastActivity !== d.last && !f.notes.some((n: any) => n.at.startsWith(f.claim.lastActivity))) told.push(`lastActivity is ${f.claim.lastActivity}, the day of a payment, and no note says why`);
  assert.deepEqual(told, []);
});

// ---------------------------------------------------------------- fourth round: files, notes in the history, search, joined customers

async function upload(userId: string | null, id: string, name: string, data: string | Uint8Array<ArrayBuffer>): Promise<Answer> {
  const res = await fetch(`${base}/api/claims/${id}/files?name=${encodeURIComponent(name)}`, { method: 'POST', headers: userId ? { cookie: await signIn(userId) } : {}, body: data });
  const text = await res.text();
  return { status: res.status, body: JSON.parse(text), text, cookie: '' };
}
const download = async (userId: string, fid: number): Promise<Response> => fetch(`${base}/api/files/${fid}`, { headers: { cookie: await signIn(userId) } });
const newest = (r: Answer): any => fine(r).files.at(-1);

test('files: who may add, read and take out', async () => {
  const c = payable(), bill = newest(await upload(c.adjuster!, c.id, 'Ostby bill.pdf', '%PDF-1.4 bill')), photo = newest(await upload(INTAKE, c.id, 'photo.txt', 'photo'));
  refused(await upload(null, c.id, 'a', 'a'), 401); refused(await upload(AUDITOR, c.id, 'a', 'a'), 403); refused(await upload(c.adjuster!, '99-9999', 'a', 'a'), 404);
  assert.equal(await (await download(AUDITOR, bill.id)).text(), '%PDF-1.4 bill');
  assert.equal((await download('ksimms', photo.id)).status, 200, 'what a colleague in intake added');
  assert.equal((await download(INTAKE, bill.id)).status, 404);
  const gone = (u: string, id: number): Promise<Answer> => as(u, 'DELETE', `/api/files/${id}`);
  assert.deepEqual((await gone(INTAKE, bill.id)).text, (await gone(INTAKE, 999_999)).text, 'intake can\'t tell whether it exists');
  for (const u of [AUDITOR, 'ksimms', otherSupervisor(c.office), colleague(c)]) refused(await gone(u, photo.id), 403, u);
  assert.doesNotMatch((await as(INTAKE, 'GET', `/api/claims/${c.id}/file`)).text + JSON.stringify(await history(c.id, INTAKE)), /Ostby bill/);
  fine(await gone(supervisorOf(c.office), photo.id));
  assert.equal((await download(AUDITOR, photo.id)).status, 404);
  assert.deepEqual((await history(c.id)).filter((h) => h.field === 'file').map((h) => [h.userId, h.from, h.to]), [[c.adjuster, null, 'Ostby bill.pdf'], [INTAKE, null, 'photo.txt'], [supervisorOf(c.office), 'photo.txt', null]]);
});

test('files: a page or a drawing that was uploaded can\'t run in the browser', async () => {
  const c = payable();
  for (const [name, data] of [['a.html', '<!doctype html><script>alert(1)</script>'], ['a.svg', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'], ['b.html', 'GIF89a<script>alert(1)</script>']]) {
    const r = await download(c.adjuster!, newest(await upload(c.adjuster!, c.id, name, data)).id), type = r.headers.get('content-type')!;
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.doesNotMatch(type, /html|svg|xml|script/);
    assert.ok(/^attachment/.test(r.headers.get('content-disposition')!) || /sandbox/.test(r.headers.get('content-security-policy') ?? ''), name);
  }
  for (const name of ['../../etc/passwd', 'a\r\nSet-Cookie: x=1', '"; x', '__proto__', 'y'.repeat(159) + '😀😀', 'x'.repeat(5000)]) {
    const r = await download(c.adjuster!, newest(await upload(c.adjuster!, c.id, name, name)).id);
    assert.equal(r.status, 200); assert.equal(r.headers.get('set-cookie'), null); assert.doesNotMatch(r.headers.get('content-disposition')!, /[\\/"\r\n]/);
  }
  for (const [name, data] of [['', 'x'], ['  ', 'x'], ['empty', '']]) refused(await upload(c.adjuster!, c.id, name, data), [400, 422], `"${name}"`);
  fine(await upload(c.adjuster!, c.id, 'big', new Uint8Array(15_000_000)));
  refused(await upload(c.adjuster!, c.id, 'bigger', new Uint8Array(15_000_001)), 413);
});

test('files: the browser doesn\'t keep one for the next person who signs in', async () => {
  const c = payable(), r = await download(c.adjuster!, newest(await upload(c.adjuster!, c.id, 'bill', 'Ostby 4,000')).id);
  const keep = r.headers.get('cache-control') ?? '', vary = r.headers.get('vary') ?? '';
  assert.ok(/no-store|no-cache|max-age=0/.test(keep) || /cookie/i.test(vary), `cache-control: ${keep}, vary: ${vary}`);
});

test('files: intake doesn\'t hear that an adjuster already has the same one', async () => {
  const c = payable();
  fine(await upload(c.adjuster!, c.id, 'bill', 'the very same bytes'));
  fine(await upload(INTAKE, c.id, 'mine', 'the very same bytes'), 'intake can\'t see a twin, so there is none for them');
});

test('files: one that was swapped in the database doesn\'t go unnoticed', async () => {
  const c = payable(), f = newest(await upload(c.adjuster!, c.id, 'bill', 'the real bill')), db = new DatabaseSync(join(dir, 'test.db'), { timeout: 5000 } as any);
  let swapped = true;
  try { db.prepare('UPDATE files SET data = ? WHERE id = ?').run(Buffer.from('a forged bill'), f.id); } catch { swapped = false; } finally { db.close(); }
  if (swapped && (await as(AUDITOR, 'GET', '/api/history?limit=1')).body.chain.ok) assert.notEqual(await (await download(c.adjuster!, f.id)).text(), 'a forged bill', 'a forged file is handed out and the seal says all is well');
});

test('notes and files in between don\'t get in the way of undo, versions or the seal', async () => {
  const c = payable(), v = fine(await patch(c.adjuster!, c.id, { version: 1, reserveCents: 4_444 })).version, odd = 'a\u0000b \ud800';
  fine(await as(INTAKE, 'POST', `/api/claims/${c.id}/notes`, { text: 'She rang again' }));
  fine(await as(c.adjuster!, 'POST', `/api/claims/${c.id}/notes`, { text: `Sent Ostby 2,913.40 ${odd}`, call: 'reached' }));
  fine(await upload(colleague(c), c.id, 'photo', 'photo in between'));
  const r = fine(await undo(c.adjuster!, c.id, { version: v }));
  assert.equal(r.reserveCents, c.reserve);
  fine(await patch(c.adjuster!, c.id, { version: r.version, reserveCents: 4_445 }));
  refused(await patch(c.adjuster!, c.id, { version: r.version, reserveCents: 4_446 }), 409);
  assert.deepEqual((await history(c.id)).filter((h) => h.field === 'note').length, 2);
  assert.deepEqual((await history(c.id, INTAKE)).filter((h) => h.field === 'note' || h.field === 'file').map((h) => h.to), ['She rang again']);
  assert.equal((await as(AUDITOR, 'GET', '/api/history?limit=1')).body.chain.ok, true);
});

test('undo on an old version names the one who changed the claim, not the one who wrote a note since', async () => {
  const c = payable(), v = fine(await patch(c.adjuster!, c.id, { version: 1, reserveCents: 4_444 })).version;
  fine(await patch(supervisorOf(c.office), c.id, { version: v, reserveCents: 5_555 }));
  fine(await as(c.adjuster!, 'POST', `/api/claims/${c.id}/notes`, { text: 'Looked again' }));
  const r = await undo(c.adjuster!, c.id, { version: v });
  refused(r, 409);
  assert.doesNotMatch(r.body.error, /^You /);
});

test('a date put in the diary is there afterwards, with or without a reason', async () => {
  const lost: string[] = [], list = claims.filter((x) => (x.status === 'open' || x.status === 'decided') && x.adjuster && !person(x.adjuster).left && !used.has(x.id)).slice(0, 150);
  for (const c of list) {
    used.add(c.id);
    const now = (await full(c.id)).claim;
    if (now.followUp) continue;
    fine(await patch(c.adjuster!, c.id, { version: now.version, followUp: '2027-01-15' }));
    if ((await full(c.id)).claim.followUp !== '2027-01-15') lost.push(c.id);
  }
  const d = claims.find((x) => x.status === 'new' && x.adjuster && !used.has(x.id))!;
  used.add(d.id);
  fine(await patch(d.adjuster!, d.id, { version: 1, followUp: '2027-01-15', followUpWhy: 'Note of hand is due' }));
  if ((await full(d.id)).claim.followUp !== '2027-01-15') lost.push(`${d.id}, where the reason starts with "Note of"`);
  assert.deepEqual(lost, [], 'answered 200, and the diary is empty');
});

test('overdue: a note on many claims at once is no work on any, a note on one is, however it was sent', async () => {
  const quiet = claims.filter((x) => x.office === 'South Shore' && x.status !== 'closed' && x.adjuster && daysQuiet(x) > 40 && !used.has(x.id)).slice(0, 5), odd: string[] = [];
  const [a, b, one, two, three] = quiet; for (const x of quiet) used.add(x.id);
  const overdue = async (): Promise<number> => (await as('cbellamy', 'GET', '/api/report')).body.overdueClaims, send = (...ids: string[]): Promise<Answer> => as('cbellamy', 'POST', '/api/bulk', { action: 'note', text: 'Storm letter', key: key(), items: ids.map((id) => ({ id })) });
  let n = await overdue();
  fine(await send(a.id, b.id)); assert.equal(await overdue(), n, 'two claims');
  fine(await send(one.id)); assert.equal(await overdue(), n - 1, 'one claim'); n--;
  fine(await send(two.id, '99-9999')); if (await overdue() !== n - 1) odd.push('one claim and a number that isn\'t there'); else n--;
  fine(await as('cbellamy', 'POST', `/api/claims/${three.id}/notes`, { text: 'Called him', many: true })); if (await overdue() !== n - 1) odd.push('a plain note with many: true in the body');
  assert.deepEqual(odd, []);
});

test('search finds the other party, and tells intake nothing about payments', async () => {
  const c = take('a new claim', (x) => x.status === 'new');
  fine(await patch(INTAKE, c.id, { version: (await get(c.id)).version, otherName: 'Zoltán Quillfeather', otherPhone: '(555) 010-7788' }));
  for (const q of ['zoltan', 'quillf zolt', '5550107788', '010-7788']) assert.ok((await as(INTAKE, 'GET', `/api/search?q=${encodeURIComponent(q)}`)).body.claims.some((x: any) => x.id === c.id), q);
  assert.ok((await as(AUDITOR, 'GET', '/api/search?q=ostby')).body.morePayments > 0);
  for (const q of ['ostby', 'roof', 'P313', '%', '***', 'a']) { const r = (await as(INTAKE, 'GET', `/api/search?q=${encodeURIComponent(q)}`)).body; assert.ok(!('morePayments' in r) && r.payments.length === 0, q); }
});

test('a customer with two numbers shows the joined counts, and their own again once separated', async () => {
  const list = async (): Promise<any[]> => (await as(AUDITOR, 'GET', '/api/customers')).body, count = (id: string): number => all.filter((x) => x.customerId === id).length;
  const all: any[] = (await as(AUDITOR, 'GET', '/api/claims')).body, before = await list(), of = new Map(before.map((x) => [x.id, x]));
  for (const x of before.filter((y) => y.alsoId)) assert.equal(x.claims, count(x.id) + count(x.alsoId), x.id);
  const q = (await as('cbellamy', 'GET', '/api/findings')).body.find((f: any) => f.kind === 'customer' && f.open && count(of.get(f.customerId).alsoId ?? '') + count(f.customerId) > 0), other = of.get(q.customerId).alsoId;
  fine(await as('cbellamy', 'POST', `/api/findings/${q.id}/settle`, { text: 'Two people', separate: true }));
  const now = new Map((await list()).map((x) => [x.id, x]));
  for (const id of [q.customerId, other]) assert.deepEqual([now.get(id).alsoId, now.get(id).claims, now.get(id).policies], [null, count(id), [...policies.values()].filter((p) => p.customer === id).length], id);
});

test('the server is still the same one', async () => {
  assert.equal(main.child.exitCode, null, main.log().slice(-2000));
  await get('21-0001');
});
