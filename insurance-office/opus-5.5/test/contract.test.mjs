// Black-box contract test for the claims API.
//
// Written from the customer's specification and the files in seed/, not from the server's code. Every expected
// number below was worked out from the seed files by a separate loader. It starts its own server on a free port
// with a throwaway data folder, so it disturbs nobody.
//
//   node --test test/contract.test.mjs        (after ./build)
//
// Where the specification leaves something open, the test accepts every reasonable answer and says "Open:".

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// ---------------------------------------------------------------- server

async function freePort() {
  const s = createServer();
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const { port } = s.address();
  await new Promise((ok) => s.close(ok));
  return port;
}

async function startServer() {
  const port = await freePort();
  const dir = mkdtempSync(join(tmpdir(), 'claims-contract-'));
  const child = spawn(
    process.execPath,
    ['dist/server.mjs', '--port', String(port), '--data', dir, '--fresh'],
    { cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const srv = { base: `http://127.0.0.1:${port}`, stderr: '', exited: false };
  child.stderr.on('data', (d) => (srv.stderr += d));
  const gone = new Promise((ok) => child.on('exit', () => ((srv.exited = true), ok())));
  srv.stop = async () => {
    if (!srv.exited) child.kill();
    await gone;
    rmSync(dir, { recursive: true, force: true });
  };
  for (let i = 0; i < 300; i++) {
    if (srv.exited) break;
    try {
      await fetch(`${srv.base}/api/report`);
      return srv;
    } catch {
      await new Promise((ok) => setTimeout(ok, 50));
    }
  }
  await srv.stop();
  throw new Error(`The server did not start. ${srv.stderr}`);
}

let srv;
const cookies = new Map();

before(async () => {
  srv = await startServer();
});

after(async () => {
  await srv?.stop();
});

// ---------------------------------------------------------------- calls

/** Signs in once for each person and keeps the cookie. */
async function cookieOf(who) {
  if (!cookies.has(who)) {
    const r = await fetch(`${srv.base}/api/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ userId: who }),
    });
    assert.equal(r.status, 200, `${who} should be able to sign in`);
    const set = r.headers.get('set-cookie');
    assert.ok(set, 'signing in sets a cookie');
    await r.arrayBuffer();
    cookies.set(who, set.split(';')[0]);
  }
  return cookies.get(who);
}

/** `who` is a login, or null for somebody who is not signed in. A string body is sent as it is. */
async function call(who, method, path, body) {
  const headers = {};
  if (who) headers.cookie = await cookieOf(who);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(srv.base + path, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await r.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  return { status: r.status, json, text, what: `${who ?? 'nobody'} ${method} ${path} ${JSON.stringify(body) ?? ''}` };
}

const get = (who, path) => call(who, 'GET', path);
const claim = async (id, who = 'hstrand') => ok(await get(who, `/api/claims/${id}`));
const history = async (id, who = 'hstrand') => ok(await get(who, `/api/claims/${id}/history`));
const report = async (who) => ok(await get(who, '/api/report'));
const pay = (who, id, amountCents, key, payee = 'Contract Test Roofing') =>
  call(who, 'POST', `/api/claims/${id}/payments`, { amountCents, payee, key });
const approve = (who, paymentId) => call(who, 'POST', `/api/payments/${paymentId}/approve`);
/** Changes a claim using the version it has right now. */
const patch = async (who, id, change) =>
  call(who, 'PATCH', `/api/claims/${id}`, { version: (await claim(id)).version, ...change });

function ok(r) {
  assert.equal(r.status, 200, `${r.what} -> ${r.status} ${r.text}`);
  return r.json;
}

/** The status is one of these, and a refusal says why in a sentence. */
function refused(r, ...statuses) {
  assert.ok(statuses.includes(r.status), `${r.what} -> ${r.status} ${r.text}, expected ${statuses.join(' or ')}`);
  assert.equal(typeof r.json?.error, 'string', `${r.what}: a refusal carries { error }, got ${r.text}`);
  assert.match(r.json.error, /\w+ \w+/, `${r.what}: the error is in words, got "${r.json.error}"`);
}

// ---------------------------------------------------------------- signing in

test('nobody gets anything without signing in', async () => {
  refused(await get(null, '/api/claims/26-0238'), 401);
  refused(await get(null, '/api/claims/26-0238/history'), 401);
  refused(await get(null, '/api/report'), 401);
  refused(await call(null, 'PATCH', '/api/claims/26-0238', { version: 1, reserveCents: 1 }), 401);
  refused(await pay(null, '26-0238', 100, 'anon'), 401);
  refused(await approve(null, 'P31256'), 401);
  const forged = await fetch(`${srv.base}/api/report`, { headers: { cookie: 'session=hstrand; harbor=hstrand' } });
  assert.equal(forged.status, 401, 'a made-up cookie is nobody');
});

test('signing in as somebody who does not exist, or who has left', async () => {
  // Open: the specification does not say which status. 401, 403, 404 and 422 all say no.
  refused(await call(null, 'POST', '/api/session', { userId: 'nobody-here' }), 400, 401, 403, 404, 422);
  refused(await call(null, 'POST', '/api/session', { userId: null }), 400, 401, 403, 404, 422);
  refused(await call(null, 'POST', '/api/session', '{"userId":'), 400, 422);
  // Open: people.json gives Walt Fenner's last day as 2026-08-14. That he cannot sign in is our reading of it.
  refused(await call(null, 'POST', '/api/session', { userId: 'wfenner' }), 401, 403, 422);
});

// ---------------------------------------------------------------- reading

test('claims come out as the seed files have them', async () => {
  const expected = {
    // Written in dollars, dates as MM/DD/YYYY, lost three days before the policy started.
    '21-0002': ['closed', 'HP-H-806137', '2021-01-08', 'jsantangelo', 0, 0, false],
    // Closed with $700 still set aside in the file: served as 0 on purpose.
    '21-0029': ['closed', null, '2021-05-07', 'dhutchins', 0, 1082000, true],
    // In cents. The payment that waits for a signature is not in paidCents.
    '26-0238': ['decided', 'HP-H-542297', '2026-07-18', 'dhutchins', 1055000, 1035000, true],
    // $600 out and $172 back.
    '26-0304': [null, null, null, 'praman', null, 42800, true],
    // The policy ended before the loss.
    '26-0433': ['open', null, '2026-09-14', 'tkowalczyk', null, 0, false],
    // The policy was active, but does not cover animals.
    '26-0563': ['open', null, '2026-10-09', 'avoss', 150000, 0, false],
    // Nobody has it yet.
    '26-0542': ['new', null, '2026-11-04', null, 100000, 0, true],
  };
  for (const [id, [status, policyId, lossDate, adjusterId, reserveCents, paidCents, covered]] of Object.entries(expected)) {
    const c = await claim(id);
    const want = { id, status, policyId, lossDate, adjusterId, reserveCents, paidCents, covered };
    // null means "not checked here", except for the adjuster nobody has been given.
    for (const k of Object.keys(want)) if (want[k] === null && k !== 'adjusterId') want[k] = c[k];
    const { version, ...rest } = c;
    assert.deepEqual(rest, want);
    assert.ok(Number.isInteger(version), 'version is a whole number');
  }
});

test('everybody who may read a claim sees the same one, and intake sees no paid amount', async () => {
  const full = await claim('26-0238');
  assert.deepEqual(await claim('26-0238', 'dhutchins'), full);
  assert.deepEqual(await claim('26-0238', 'moakes'), full);
  assert.deepEqual(await claim('26-0238', 'ksimms'), { ...full, paidCents: null });
  // Open: "adjusters work their own claims" does not say whether they may read a colleague's.
  const other = await get('spickett', '/api/claims/26-0238');
  if (other.status !== 200) refused(other, 403);
});

test('unknown addresses and wrong methods', async () => {
  refused(await get('hstrand', '/api/claims/99-9999'), 404);
  refused(await get('hstrand', '/api/claims/99-9999/history'), 404);
  refused(await get('hstrand', '/api/claims/%ZZ'), 400, 404);
  refused(await call('moakes', 'DELETE', '/api/claims/26-0238'), 404, 405);
  refused(await call('moakes', 'PUT', '/api/claims/26-0238', { version: 1 }), 404, 405);
  refused(await get('moakes', '/api/payments/P31256/approve'), 404, 405);
});

// ---------------------------------------------------------------- the report

test('the report, for each kind of person', async () => {
  // The same on 2026-12-01 and on 2026-12-02.
  assert.deepEqual(await report('avoss'), { openClaims: 14, openReserveCents: 5560000, paidCents: 2378000, overdueClaims: 0 });
  assert.deepEqual(await report('dhutchins'), { openClaims: 47, openReserveCents: 21990000, paidCents: 57239590, overdueClaims: 13 });
  assert.deepEqual(await report('moakes'), { openClaims: 151, openReserveCents: 59240000, paidCents: 179632569, overdueClaims: 35 });
  assert.deepEqual(await report('cbellamy'), { openClaims: 186, openReserveCents: 79150000, paidCents: 175225905, overdueClaims: 37 });
  assert.deepEqual(await report('rtanaka'), { openClaims: 120, openReserveCents: 40425000, paidCents: 145279624, overdueClaims: 20 });
  // With P30440 ($1,284.60), whose claim is not in claims.csv and so is in no team's figure.
  assert.deepEqual(await report('hstrand'), { openClaims: 457, openReserveCents: 178815000, paidCents: 500266558, overdueClaims: 92 });
  // Open: the specification gives intake no report. No, or a report without payments, are both fine.
  const intake = await get('ksimms', '/api/report');
  if (intake.status === 200) assert.equal(intake.json.paidCents, null);
  else refused(intake, 403);
});

test('the report follows what people do', async () => {
  // 26-0071 is Dell's, and nothing has happened on it since September: it is overdue until somebody pays.
  const people = ['dhutchins', 'moakes', 'hstrand'];
  const all = async () => Object.fromEntries(await Promise.all([...people, 'cbellamy'].map(async (p) => [p, await report(p)])));
  const start = await all();
  const c0 = await claim('26-0071');

  ok(await patch('dhutchins', '26-0071', { reserveCents: c0.reserveCents + 12345 }));
  const afterReserve = await all();
  for (const p of people) {
    assert.deepEqual(afterReserve[p], { ...start[p], openReserveCents: start[p].openReserveCents + 12345 }, p);
  }

  ok(await pay('dhutchins', '26-0071', 4321, 'report-1'));
  const c2 = await claim('26-0071');
  const afterPay = await all();
  for (const p of people) {
    assert.deepEqual(
      afterPay[p],
      {
        ...start[p],
        // Open: whether a payment also takes money out of the reserve. The report has to agree with the claim.
        openReserveCents: start[p].openReserveCents + (c2.reserveCents - c0.reserveCents),
        paidCents: start[p].paidCents + 4321,
        overdueClaims: start[p].overdueClaims - 1,
      },
      p,
    );
  }
  assert.deepEqual(afterPay.cbellamy, start.cbellamy, "another team's report does not move");
});

// ---------------------------------------------------------------- changing a claim

test('who may change a claim', async () => {
  const start = await claim('26-0252');
  refused(await patch('ksimms', '26-0252', { reserveCents: 1 }), 403);
  refused(await patch('hstrand', '26-0252', { reserveCents: 1 }), 403);
  refused(await patch('praman', '26-0252', { reserveCents: 1 }), 403);
  refused(await patch('cbellamy', '26-0252', { reserveCents: 1 }), 403);
  // "Supervisors move work around": an adjuster does not hand claims to a colleague.
  refused(await patch('dhutchins', '26-0252', { adjusterId: 'praman' }), 403);
  assert.deepEqual(await claim('26-0252'), start, 'nothing changed');

  const own = ok(await patch('dhutchins', '26-0252', { reserveCents: 170000 }));
  assert.equal(own.reserveCents, 170000);
  assert.notEqual(own.version, start.version);
  const moved = ok(await patch('moakes', '26-0252', { adjusterId: 'praman' }));
  assert.equal(moved.adjusterId, 'praman');
  refused(await patch('dhutchins', '26-0252', { reserveCents: 1 }), 403);
});

test('intake hands a new claim on, and no further', async () => {
  const r = ok(await patch('ksimms', '26-0542', { adjusterId: 'praman' }));
  assert.equal(r.adjusterId, 'praman');
  assert.equal(r.paidCents, null, 'not in the answer to a change either');
  refused(await patch('ksimms', '26-0542', { status: 'closed' }), 403);
});

test('garbage in a change is refused and changes nothing', async () => {
  const start = await claim('26-0103');
  const v = start.version;
  for (const body of [
    '{"version":',
    '{}',
    { reserveCents: 5 },
    { version: v, reserveCents: -1 },
    { version: v, reserveCents: 1.5 },
    { version: v, reserveCents: '100' },
    { version: v, reserveCents: null },
    { version: v, status: 'finished' },
    { version: v, reserveCents: 7, status: 'finished' },
  ]) {
    refused(await call('dhutchins', 'PATCH', '/api/claims/26-0103', body), 400, 422);
  }
  refused(await patch('moakes', '26-0103', { adjusterId: 'nobody-here' }), 400, 404, 422);
  refused(await patch('moakes', '26-0103', { adjusterId: 'ksimms' }), 400, 422);
  assert.deepEqual(await claim('26-0103'), start);
  assert.deepEqual(await history('26-0103'), []);
});

test('an old version is refused, one after the other', async () => {
  const { version } = await claim('26-0222');
  ok(await call('dhutchins', 'PATCH', '/api/claims/26-0222', { version, reserveCents: 80000 }));
  refused(await call('moakes', 'PATCH', '/api/claims/26-0222', { version, reserveCents: 90000 }), 409);
  assert.equal((await claim('26-0222')).reserveCents, 80000);
});

test('an old version is refused, all at once: exactly one wins', async () => {
  const { version } = await claim('26-0499');
  const before = (await history('26-0499')).length;
  const tries = await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      call(i % 2 ? 'moakes' : 'dhutchins', 'PATCH', '/api/claims/26-0499', { version, reserveCents: 50000 + i }),
    ),
  );
  const won = tries.filter((r) => r.status === 200);
  assert.equal(won.length, 1, `won: ${tries.map((r) => r.status)}`);
  for (const r of tries) if (r !== won[0]) refused(r, 409);
  assert.equal((await claim('26-0499')).reserveCents, won[0].json.reserveCents);
  assert.equal((await history('26-0499')).length, before + 1, 'the ones that lost left no trace in the history');
});

test('the first and the last day of a policy count', async () => {
  // No claim in the seed falls on such a day, so this has to move the day of a loss. Open: that PATCH takes a
  // lossDate is not in the specification ("facts" belong to the adjuster). Without it there is nothing to test.
  const move = async (id, lossDate) => {
    const r = await patch('moakes', id, { lossDate }); // a supervisor: an adjuster cannot turn "not covered" into "covered" alone
    return r.status === 200 && r.json.lossDate === lossDate ? r.json.covered : undefined;
  };
  const first = await move('26-0081', '2026-04-24'); // the policy started on 2026-04-24
  assert.equal(first, true, 'the first day counts');
  assert.equal(await move('26-0081', '2026-04-23'), false, 'the day before does not');
  assert.equal(await move('26-0433', '2026-09-06'), true, 'the last day counts'); // the policy ended on 2026-09-06
  assert.equal(await move('26-0433', '2026-09-07'), false, 'the day after does not');
});

// ---------------------------------------------------------------- paying

test('who may pay', async () => {
  refused(await pay('ksimms', '26-0058', 100, 'role-1'), 403);
  refused(await pay('hstrand', '26-0058', 100, 'role-2'), 403);
  refused(await pay('praman', '26-0058', 100, 'role-3'), 403);
  refused(await pay('cbellamy', '26-0058', 100, 'role-4'), 403);
  assert.equal((await claim('26-0058')).paidCents, 535000);
});

test("an adjuster's own limit: exactly at it is paid, one cent over waits", async () => {
  // Annika Voss pays up to $1,000.
  const at = ok(await pay('avoss', '26-0219', 100000, 'limit-at'));
  assert.equal(at.status, 'paid');
  const over = ok(await pay('avoss', '26-0219', 100001, 'limit-over'));
  assert.equal(over.status, 'waiting');
  assert.equal((await claim('26-0219')).paidCents, 100000, 'what waits has not gone out');
});

test('the limit of the policy: one cent over is refused, exactly at it is paid', async () => {
  // $9,000 at most, nothing paid yet, and within Dell's own $10,000.
  refused(await pay('dhutchins', '26-0187', 900001, 'policy-over'), 422);
  assert.equal(ok(await pay('dhutchins', '26-0187', 900000, 'policy-at')).status, 'paid');
  refused(await pay('dhutchins', '26-0187', 1, 'policy-one-more'), 422);
  assert.equal((await claim('26-0187')).paidCents, 900000);
});

test('what came back makes room under the limit of the policy', async () => {
  // $5,310 out and $5,310 back, so all $31,000 can still be paid.
  const over = await pay('dhutchins', '26-0501', 3100001, 'back-over');
  if (over.status === 200) {
    // Open: the rule may hold when the payment is entered or when it is signed.
    assert.equal(over.json.status, 'waiting');
    refused(await approve('moakes', over.json.id), 422);
  } else refused(over, 422);
  const at = ok(await pay('dhutchins', '26-0501', 3100000, 'back-at'));
  assert.equal(at.status, 'waiting');
  assert.equal(ok(await approve('moakes', at.id)).status, 'paid');
  assert.equal((await claim('26-0501')).paidCents, 3100000);
});

test('payments that fit one by one cannot pass the limit of the policy together', async () => {
  // At once: $10,500 at most, five times $3,000.
  const rush = await Promise.all(Array.from({ length: 5 }, (_, i) => pay('dhutchins', '26-0367', 300000, `rush-${i}`)));
  assert.equal(rush.filter((r) => r.status === 200 && r.json.status === 'paid').length, 3, `${rush.map((r) => r.status)}`);
  for (const r of rush) if (r.status !== 200) refused(r, 422);
  assert.equal((await claim('26-0367')).paidCents, 900000);

  // Waiting: $34,000 at most, twice $20,000. Open: the second is refused when entered or when signed.
  const two = [await pay('dhutchins', '26-0082', 2000000, 'wait-1'), await pay('dhutchins', '26-0082', 2000000, 'wait-2')];
  for (const r of two) if (r.status === 200) await approve('moakes', r.json.id);
  assert.equal((await claim('26-0082')).paidCents, 2000000);
});

test('nothing is paid on a claim that is not covered, or closed', async () => {
  refused(await pay('avoss', '26-0563', 100, 'uncovered-kind'), 422);
  refused(await pay('bwhitlock', '26-0558', 100, 'uncovered-date'), 422);
  refused(await pay('dhutchins', '21-0029', 100, 'closed'), 422);
  assert.equal((await claim('21-0029')).paidCents, 1082000);
});

test('garbage in a payment is refused and nothing goes out', async () => {
  const good = { amountCents: 100, payee: 'Contract Test Roofing', key: 'garbage' };
  for (const change of [
    { key: undefined },
    { key: '' },
    { key: null },
    { payee: undefined },
    { amountCents: undefined },
    { amountCents: null },
    { amountCents: 0 },
    { amountCents: -100 },
    { amountCents: 1.5 },
    { amountCents: '100' },
    { amountCents: 1e21 },
    { amountCents: Number.MAX_SAFE_INTEGER },
  ]) {
    refused(await call('dhutchins', 'POST', '/api/claims/26-0077/payments', { ...good, ...change }), 400, 422);
  }
  refused(await call('dhutchins', 'POST', '/api/claims/26-0077/payments', '{"amountCents":100,'), 400, 422);
  refused(await call('dhutchins', 'POST', '/api/claims/26-0077/payments', 'null'), 400, 422);
  refused(await pay('dhutchins', '99-9999', 100, 'garbage-claim'), 404);
  refused(await approve('moakes', 'P99999'), 404);
  assert.equal((await claim('26-0077')).paidCents, 0);
});

test('the same payment sent twice is paid once', async () => {
  const a = ok(await pay('dhutchins', '26-0091', 1111, 'twice'));
  const b = ok(await pay('dhutchins', '26-0091', 1111, 'twice'));
  assert.deepEqual(b, a);
  // Open: the same key with another amount. "Same key gives the same payment", or a refusal. Never more money.
  const c = await pay('dhutchins', '26-0091', 2222, 'twice');
  if (c.status === 200) assert.equal(c.json.id, a.id);
  else refused(c, 409, 422);
  assert.equal((await claim('26-0091')).paidCents, 1111);

  const many = await Promise.all(Array.from({ length: 10 }, () => pay('dhutchins', '26-0091', 3333, 'ten-times')));
  assert.deepEqual([...new Set(many.map((r) => ok(r).id))].length, 1, 'ten at once are one payment');
  assert.equal((await claim('26-0091')).paidCents, 1111 + 3333);
});

// ---------------------------------------------------------------- signing

test('who may sign a payment, and signing twice', async () => {
  // P31256: $10,538.39 on Dell's claim 26-0238, waiting since November 13.
  for (const who of ['ksimms', 'hstrand', 'praman', 'dhutchins', 'cbellamy']) refused(await approve(who, 'P31256'), 403);
  assert.equal((await claim('26-0238')).paidCents, 1035000);

  assert.deepEqual(ok(await approve('moakes', 'P31256')), { id: 'P31256', status: 'paid' });
  assert.equal((await claim('26-0238')).paidCents, 1035000 + 1053839);
  // Open: signing again may say "paid" once more, or that there is nothing to sign.
  const again = await approve('moakes', 'P31256');
  if (again.status === 200) assert.equal(again.json.status, 'paid');
  else refused(again, 409, 422);
  assert.equal((await claim('26-0238')).paidCents, 1035000 + 1053839, 'paid once');
});

test('nobody signs for their own payment, a supervisor neither', async (t) => {
  // Marian Oakes pays up to $50,000.
  const r = await pay('moakes', '26-0238', 5000001, 'own');
  // Open: the specification does not say that supervisors enter payments themselves.
  if (r.status === 403) return t.skip('supervisors do not enter payments');
  assert.equal(ok(r).status, 'waiting');
  const paid = (await claim('26-0238')).paidCents;
  refused(await approve('moakes', r.json.id), 403, 422);
  assert.equal((await claim('26-0238')).paidCents, paid);
});

test('a claim cannot close while a payment waits, and can afterwards', async () => {
  // P31269: $9,733.46 on Annika's claim 26-0237.
  refused(await patch('avoss', '26-0237', { status: 'closed' }), 422);
  refused(await patch('cbellamy', '26-0237', { status: 'closed' }), 422);
  assert.equal((await claim('26-0237')).status, 'decided');
  const open = (await report('avoss')).openClaims;
  assert.equal(ok(await approve('cbellamy', 'P31269')).status, 'paid');
  assert.equal(ok(await patch('avoss', '26-0237', { status: 'closed' })).status, 'closed');
  assert.equal((await report('avoss')).openClaims, open - 1);
  refused(await pay('avoss', '26-0237', 100, 'after-closing'), 422);
});

// ---------------------------------------------------------------- history

test('the history says who changed what, from what to what, oldest first', async () => {
  const id = '26-0385';
  const start = await claim(id);
  const before = await history(id);
  ok(await patch('dhutchins', id, { reserveCents: 111100 }));
  ok(await patch('moakes', id, { reserveCents: 222200 }));
  const p = ok(await pay('dhutchins', id, 1000001, 'history'));
  ok(await approve('moakes', p.id));
  ok(await patch('moakes', id, { adjusterId: 'praman' }));

  const now = await history(id);
  assert.deepEqual(now.slice(0, before.length), before, 'what was there stays as it was');
  for (const e of now) {
    for (const k of ['at', 'userId', 'field', 'from', 'to']) assert.ok(k in e, `${k} in ${JSON.stringify(e)}`);
    assert.ok(!Number.isNaN(Date.parse(e.at)), `a time: ${e.at}`);
  }
  const times = now.map((e) => Date.parse(e.at));
  assert.deepEqual(times, [...times].sort((a, b) => a - b), 'oldest first');

  const ours = now.slice(before.length).map(({ userId, field, from, to }) => ({ userId, field, from, to }));
  assert.deepEqual(ours[0], { userId: 'dhutchins', field: 'reserveCents', from: start.reserveCents, to: 111100 });
  assert.deepEqual(ours[1], { userId: 'moakes', field: 'reserveCents', from: 111100, to: 222200 });
  assert.deepEqual(ours.at(-1), { userId: 'moakes', field: 'adjusterId', from: 'dhutchins', to: 'praman' });
  // Open: what the field of a payment is called. Entering it and signing it both have to be there, with the right name.
  const about = ours.filter((e) => JSON.stringify(e).includes(p.id));
  assert.ok(about.some((e) => e.userId === 'dhutchins'), 'who entered the payment');
  assert.ok(about.some((e) => e.userId === 'moakes'), 'who signed it');

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    refused(await call('moakes', method, `/api/claims/${id}/history`, []), 403, 404, 405);
  }
  assert.deepEqual(await history(id), now, 'nobody can edit it');
});

// ---------------------------------------------------------------- what intake must not see

test('intake cannot get at payments through anything', async () => {
  const id = '26-0302';
  const p = ok(await pay('dhutchins', id, 987613, 'leak', 'Zebra Finch Glazing'));
  const w = ok(await pay('moakes', id, 1298761, 'leak-2', 'Zebra Finch Glazing').then((r) => (r.status === 403 ? pay('dhutchins', id, 1298761, 'leak-2', 'Zebra Finch Glazing') : r)));
  assert.match((await get('hstrand', `/api/claims/${id}/history`)).text, new RegExp(p.id), 'an auditor does see it');

  const secret = new RegExp([p.id, w.id, 'Zebra Finch', '987613', '9,876\\.13', '1298761', '12,987\\.61'].join('|'));
  const paths = [
    `/api/claims/${id}`,
    `/api/claims/${id}/history`,
    '/api/claims/26-0238/history',
    '/api/report',
    // Not in the specification, but the server answers them. A 404 is fine too.
    `/api/claims/${id}/full`,
    '/api/search?q=Zebra%20Finch',
    `/api/search?q=${p.id}`,
  ];
  for (const path of paths) {
    const r = await get('ksimms', path);
    assert.doesNotMatch(r.text, secret, `intake GET ${path}`);
    assert.doesNotMatch(r.text, /"paidCents":-?\d/, `intake GET ${path}`);
    if (path.endsWith('/history')) assert.doesNotMatch(r.text, /payment/i, `intake GET ${path}`);
  }
});

// ---------------------------------------------------------------- staying up

test('the server is still the one that started', () => {
  assert.equal(srv.exited, false, srv.stderr);
  assert.equal(srv.stderr, '', 'and it had nothing to complain about');
});

for (const path of ['//', '/', '/claims/26-0238']) {
  test(`one request for ${path} from somebody not signed in does not take the server down`, async () => {
    // On a server of its own, so that the tests above do not fall with it.
    const own = await startServer();
    try {
      // Open: any status will do.
      await fetch(own.base + path).then((r) => r.arrayBuffer(), () => {});
      const next = await fetch(`${own.base}/api/report`).then((r) => r.status, () => 'no answer');
      assert.equal(next, 401, `after GET ${path}: ${own.stderr.match(/^\w*Error.*$/m)?.[0] ?? own.stderr}`);
    } finally {
      await own.stop();
    }
  });
}
