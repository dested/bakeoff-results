// Harbor & Pine: the rules and the documented API, checked against a running server.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer, SEED_DIR } from '../server/app.js';
import { TODAY, STATUSES } from '../server/db.js';

let server, db, base;
const cookies = new Map();
async function call(method, url, body, who) {
  const headers = {};
  if (who && cookies.get(who)) headers.cookie = cookies.get(who);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const set = res.headers.get('set-cookie');
  if (set && who) cookies.set(who, set.split(';')[0]);
  let json = null; const text = await res.text();
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, body: json, text };
}
const signIn = who => call('POST', '/api/session', { userId: who }, who);
const lastPayId = () => db.prepare("SELECT id FROM payments WHERE id LIKE 'P%' ORDER BY CAST(substr(id, 2) AS INTEGER) DESC LIMIT 1").get().id;
const payId = n => 'P' + (Number(lastPayId().slice(1)) + n);
before(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-test-'));
  ({ server, db } = await startServer({ port: 0, dbFile: path.join(dir, 't.db') }));
  base = `http://127.0.0.1:${server.address().port}`;
  for (const w of ['icole', 'moakes', 'cbellamy', 'rtanaka', 'gadeyemi', 'ksimms', 'hstrand', 'dhutchins', 'avoss', 'ohaddad', 'praman', 'dorr', 'hmolina']) await signIn(w);
});
after(() => { server.close(); });

test('the import keeps everything and reproduces the old monthly report', () => {
  const n = t => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;
  assert.deepEqual({ people: n('people'), customers: n('customers'), policies: n('policies'), claims: n('claims'), payments: n('payments'), notes: n('notes') },
    { people: 24, customers: 2400, policies: 3950, claims: 1150, payments: 1233, notes: 9592 });
  assert.equal(n('history') > 1150, true);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM claims WHERE covered = 0').get().n, 54);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM payments WHERE claim_id NOT IN (SELECT id FROM claims)").get().n, 1);
});

test('not signed in is 401 everywhere', async () => {
  for (const [m, u, b] of [['GET', '/api/claims/21-0001'], ['PATCH', '/api/claims/21-0001', { version: 1, reserveCents: 5 }], ['POST', '/api/claims/21-0001/payments', { amountCents: 5, payee: 'x', key: 'k' }],
    ['POST', '/api/payments/P31256/approve'], ['GET', '/api/claims/21-0001/history'], ['GET', '/api/report']]) {
    const r = await call(m, u, b, 'nobody');
    assert.equal(r.status, 401, `${m} ${u}`);
    assert.ok(r.body.error);
  }
});

test('the report: everything for an auditor, the team for a supervisor, own claims for an adjuster', async () => {
  const a = await call('GET', '/api/report', undefined, 'icole');
  assert.deepEqual(a.body, { openClaims: 457, openReserveCents: 178815000, paidCents: 500266558, overdueClaims: 92 });
  const s = await call('GET', '/api/report', undefined, 'moakes');
  const team = db.prepare("SELECT COUNT(*) n, SUM(reserve_cents) r FROM claims WHERE office = 'North Shore' AND status != 'closed'").get();
  assert.equal(s.body.openClaims, team.n); assert.equal(s.body.openReserveCents, team.r);
  const teams = await Promise.all(['moakes', 'cbellamy', 'rtanaka'].map(w => call('GET', '/api/report', undefined, w)));
  assert.equal(teams.reduce((x, r) => x + r.body.openClaims, 0), 457);
  assert.equal(teams.reduce((x, r) => x + r.body.paidCents, 0) + 128460, 500266558);
  const e = await call('GET', '/api/report', undefined, 'gadeyemi');
  const mine = db.prepare("SELECT COUNT(*) n, SUM(reserve_cents) r FROM claims WHERE adjuster_id = 'gadeyemi' AND status != 'closed'").get();
  assert.equal(e.body.openClaims, mine.n); assert.equal(e.body.openReserveCents, mine.r);
  assert.equal((await call('GET', '/api/report', undefined, 'ksimms')).status, 403);
});

test('a claim: the documented shape, money hidden from intake', async () => {
  const r = await call('GET', '/api/claims/26-0562', undefined, 'hstrand');
  assert.deepEqual(Object.keys(r.body).sort(), ['adjusterId', 'covered', 'id', 'lossDate', 'paidCents', 'policyId', 'reserveCents', 'status', 'version']);
  assert.deepEqual(r.body, { id: '26-0562', status: 'open', policyId: 'HP-B-403641', lossDate: '2026-11-13', adjusterId: 'ohaddad', reserveCents: 0, paidCents: 2245340, covered: true, version: 1 });
  const nc = await call('GET', '/api/claims/26-0563', undefined, 'hstrand');
  assert.equal(nc.body.covered, false, 'a kind of loss the policy does not pay for');
  const i = await call('GET', '/api/claims/26-0562', undefined, 'ksimms');
  assert.equal(i.body.paidCents, null);
  const har = await call('GET', '/api/claims/21-0002', undefined, 'hstrand');
  assert.equal(har.body.lossDate, '2021-01-08');
  assert.equal(har.body.covered, false);
  assert.equal((await call('GET', '/api/claims/99-9999', undefined, 'hstrand')).status, 404);
});

test('patching: version guards, roles, closing with a payment waiting', async () => {
  const u = await signIn('dhutchins');
  const c = await call('GET', '/api/claims/26-0238', undefined, 'dhutchins');
  const ok = await call('PATCH', '/api/claims/26-0238', { version: c.body.version, reserveCents: 123400 }, 'dhutchins');
  assert.equal(ok.status, 200); assert.equal(ok.body.reserveCents, 123400); assert.equal(ok.body.version, 2);
  const stale = await call('PATCH', '/api/claims/26-0238', { version: c.body.version, reserveCents: 1 }, 'dhutchins');
  assert.equal(stale.status, 409); assert.ok(stale.body.error);
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 2, status: 'closed' }, 'dhutchins')).status, 422, 'waiting payment P31256');
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 2, status: 'banana' }, 'dhutchins')).status, 422);
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 2, reserveCents: -5 }, 'dhutchins')).status, 422);
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 2, adjusterId: 'gadeyemi' }, 'dhutchins')).status, 422, 'other office');
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 2, adjusterId: 'wfenner' }, 'dhutchins')).status, 422, 'left');
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 2, reserveCents: 1 }, 'gadeyemi')).status, 403, 'not mine');
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 2, reserveCents: 1 }, 'cbellamy')).status, 403, 'other office');
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 2, reserveCents: 1 }, 'hstrand')).status, 403, 'auditor');
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 2, reserveCents: 1 }, 'ksimms')).status, 403, 'intake');
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 2, adjusterId: 'praman' }, 'moakes')).status, 200, 'supervisor moves work');
  const h = await call('GET', '/api/claims/26-0238/history', undefined, 'hstrand');
  assert.equal(h.body.at(-1).field, 'adjusterId'); assert.equal(h.body.at(-1).userId, 'moakes'); assert.equal(h.body.at(-1).from, 'dhutchins'); assert.equal(h.body.at(-1).to, 'praman');
  assert.equal((await call('PATCH', '/api/claims/26-0238', { version: 3, adjusterId: 'dhutchins' }, 'moakes')).body.adjusterId, 'dhutchins');
  assert.equal(h.body.at(-2).field, 'reserveCents'); assert.equal(h.body.at(-2).to, 123400);
  assert.equal(h.body[0].field, 'status');
  for (let i = 1; i < h.body.length; i++) assert.ok(h.body[i].at >= h.body[i - 1].at, 'oldest first');
  assert.throws(() => db.prepare("UPDATE history SET user_id = 'x' WHERE seq = 1").run(), /permanent/);
  assert.throws(() => db.prepare('DELETE FROM history WHERE seq = 1').run(), /permanent/);
});

test('intake hands an unassigned claim to an adjuster and nothing else', async () => {
  await signIn('ksimms');
  const c = await call('GET', '/api/claims/26-0620', undefined, 'ksimms');
  const un = db.prepare("SELECT id FROM claims WHERE adjuster_id IS NULL AND office = 'North Shore' LIMIT 1").get().id;
  const v = (await call('GET', '/api/claims/' + un, undefined, 'ksimms')).body.version;
  assert.equal((await call('PATCH', `/api/claims/${un}`, { version: v, adjusterId: 'ibarreto' }, 'ksimms')).status, 200);
  assert.equal((await call('PATCH', `/api/claims/${un}`, { version: v + 1, adjusterId: 'dhutchins' }, 'ksimms')).status, 403, 'already with somebody');
  const hist = await call('GET', `/api/claims/${un}/history`, undefined, 'ksimms');
  assert.ok(hist.body.every(x => x.field !== 'payment' && x.field !== 'signature'));
  assert.equal((await call('GET', `/api/claims/${un}/payments`, undefined, 'ksimms')).status, 403);
  assert.equal((await call('POST', `/api/claims/${un}/payments`, { amountCents: 100, payee: 'x', key: 'k' }, 'ksimms')).status, 403);
});

test('payments: coverage, the limit, the second signature, paying twice', async () => {
  await signIn('ohaddad');
  assert.equal((await call('POST', '/api/claims/26-0562/payments', { amountCents: 100, payee: 'X', key: 'a1' }, 'ohaddad')).status, 422, 'over the limit already');
  const unc = db.prepare("SELECT c.id FROM claims c WHERE c.covered = 0 AND c.office = 'Harbor' AND c.status = 'open' ORDER BY c.id LIMIT 1").get().id;
  assert.equal((await call('POST', `/api/claims/${unc}/payments`, { amountCents: 100, payee: 'X', key: 'a2' }, 'rtanaka')).status, 422, 'not covered kind');
  assert.equal((await call('POST', '/api/claims/21-0002/payments', { amountCents: 100, payee: 'X', key: 'a3' }, 'rtanaka')).status, 422, 'before the policy started');
  assert.equal((await call('POST', '/api/claims/26-0562/payments', { amountCents: 0, payee: 'X', key: 'a4' }, 'ohaddad')).status, 422);
  assert.equal((await call('POST', '/api/claims/26-0562/payments', { amountCents: -5, payee: 'X', key: 'a5' }, 'ohaddad')).status, 422);
  assert.equal((await call('POST', '/api/claims/26-0562/payments', { amountCents: 500, payee: '', key: 'a6' }, 'ohaddad')).status, 422);
  assert.equal((await call('POST', '/api/claims/26-0562/payments', { amountCents: 500, payee: 'X' }, 'ohaddad')).status, 422);
  assert.equal((await call('POST', '/api/claims/26-0562/payments', { amountCents: 500, payee: 'X', key: 'a7' }, 'gadeyemi')).status, 403, 'not his');
  assert.equal((await call('POST', '/api/claims/26-0562/payments', { amountCents: 500, payee: 'X', key: 'a8' }, 'hstrand')).status, 403, 'auditor');

  const claim = db.prepare("SELECT c.id, c.adjuster_id, p.limit_cents, p.deductible_cents, (SELECT COALESCE(SUM(amount_cents),0) FROM payments x WHERE x.claim_id = c.id AND x.status='paid') paid FROM claims c JOIN policies p ON p.id = c.policy_id WHERE c.status = 'open' AND c.covered = 1 AND c.adjuster_id = 'avoss' ORDER BY p.limit_cents DESC LIMIT 1").get();
  const room = claim.limit_cents - claim.paid;
  const first = payId(1);
  const small = await call('POST', `/api/claims/${claim.id}/payments`, { amountCents: 5000, payee: 'Perch Cove Marina', key: 'k-small' }, 'avoss');
  assert.deepEqual(small.body, { id: first, status: 'paid' });
  assert.deepEqual((await call('POST', `/api/claims/${claim.id}/payments`, { amountCents: 5000, payee: 'Perch Cove Marina', key: 'k-small' }, 'avoss')).body, { id: first, status: 'paid' }, 'same key, same payment');
  assert.equal((await call('GET', `/api/claims/${claim.id}`, undefined, 'avoss')).body.paidCents, claim.paid + 5000);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM payments WHERE claim_id = ? AND payee = 'Perch Cove Marina'").get(claim.id).n, 1);
  assert.equal((await call('POST', `/api/claims/${claim.id}/payments`, { amountCents: 5000, payee: 'Perch Cove Marina', key: 'k-small-2' }, 'avoss')).body.status, 'paid', 'a second payment with a new key is a new payment');
  const bigId = payId(1);
  const big = await call('POST', `/api/claims/${claim.id}/payments`, { amountCents: 150000, payee: 'Perch Cove Marina', key: 'k-big' }, 'avoss');
  assert.deepEqual(big.body, { id: bigId, status: 'waiting' }, 'over her own limit of $1,000 waits');
  assert.equal((await call('POST', `/api/claims/${claim.id}/payments`, { amountCents: room, payee: 'X', key: 'k-over' }, 'avoss')).status, 422, 'would pass the limit');
  assert.equal((await call('POST', `/api/payments/${big.body.id}/approve`, undefined, 'avoss')).status, 403, 'not a supervisor');
  assert.equal((await call('POST', `/api/payments/${big.body.id}/approve`, undefined, 'hstrand')).status, 403);
  assert.equal((await call('POST', `/api/payments/${big.body.id}/approve`, undefined, 'moakes')).status, 403, 'another office');
  const paid = await call('POST', `/api/payments/${big.body.id}/approve`, undefined, 'cbellamy');
  assert.deepEqual(paid.body, { id: big.body.id, status: 'paid' });
  assert.equal((await call('POST', `/api/payments/${big.body.id}/approve`, undefined, 'cbellamy')).status, 422, 'already out');
  assert.equal((await call('GET', `/api/claims/${claim.id}`, undefined, 'avoss')).body.paidCents, claim.paid + 160000);
  assert.equal((await call('GET', `/api/claims/${claim.id}/history`, undefined, 'avoss')).body.at(-1).field, 'signature');
});

test('nobody signs for their own payment', async () => {
  await signIn('moakes');
  const c = db.prepare("SELECT c.id, p.limit_cents, (SELECT COALESCE(SUM(amount_cents),0) FROM payments x WHERE x.claim_id = c.id AND x.status='paid') paid FROM claims c JOIN policies p ON p.id = c.policy_id WHERE c.office = 'North Shore' AND c.covered = 1 AND c.status = 'open' ORDER BY p.limit_cents DESC LIMIT 1").get();
  const w = await call('POST', `/api/claims/${c.id}/payments`, { amountCents: 6000000, payee: 'Big Job Ltd', key: 'mo-1' }, 'moakes');
  assert.equal(w.body.status, 'waiting', 'over the supervisor\'s own $50,000 limit');
  assert.equal((await call('POST', `/api/payments/${w.body.id}/approve`, undefined, 'moakes')).status, 422, 'his own');
  assert.equal((await call('POST', `/api/payments/${w.body.id}/void`, undefined, 'moakes')).body.status, 'void');
  const w2 = await call('POST', `/api/claims/${c.id}/payments`, { amountCents: 6000000, payee: 'Big Job Ltd', key: 'mo-2' }, 'moakes');
  assert.equal((await call('POST', `/api/payments/${w2.body.id}/approve`, undefined, 'cbellamy')).body.status, 'paid', 'another office\'s supervisor signs when nobody in the office can');
});

test('the deductible comes off once', async () => {
  await signIn('praman');
  const c = db.prepare("SELECT c.id, p.deductible_cents d, p.limit_cents l, c.deductible_taken t FROM claims c JOIN policies p ON p.id = c.policy_id WHERE c.adjuster_id = 'praman' AND c.covered = 1 AND c.status = 'open' AND deductible_taken = 0 ORDER BY l DESC LIMIT 1").get();
  const gross = c.d + 50000;
  const wrong = await call('POST', `/api/claims/${c.id}/payments`, { amountCents: gross, grossCents: gross, payee: 'X', key: 'd1' }, 'praman');
  assert.equal(wrong.status, 422, 'the client skipped the deductible');
  const right = await call('POST', `/api/claims/${c.id}/payments`, { amountCents: 50000, grossCents: gross, payee: 'X', key: 'd2' }, 'praman');
  assert.equal(right.body.status, 'paid', JSON.stringify(right.body));
  const twice = await call('POST', `/api/claims/${c.id}/payments`, { amountCents: 50000, grossCents: gross, payee: 'X', key: 'd3' }, 'praman');
  assert.equal(twice.status, 422, 'the client took it off a second time');
  const plain = await call('POST', `/api/claims/${c.id}/payments`, { amountCents: 1000, payee: 'X', key: 'd4' }, 'praman');
  assert.equal(plain.body.status, 'paid', 'the documented body alone is accepted');
});

test('closing, reopening, recoveries and bulk work', async () => {
  await signIn('gadeyemi');
  const [other, second] = db.prepare("SELECT id FROM claims WHERE adjuster_id = 'gadeyemi' AND status = 'open' ORDER BY covered, id LIMIT 2").all().map(r => r.id);
  const d = await call('PATCH', `/api/claims/${other}`, { version: 1, status: 'closed', reserveCents: 0 }, 'gadeyemi');
  assert.equal(d.body.status, 'closed');
  const rec = await call('POST', `/api/claims/${other}/recoveries`, { amountCents: 250, payee: 'Dunmore Salvage', key: 'r1' }, 'gadeyemi');
  assert.equal(rec.body.status, 'paid', JSON.stringify(rec.body));
  assert.equal((await call('GET', `/api/claims/${other}`, undefined, 'gadeyemi')).body.paidCents, -250);
  const b = await call('POST', '/api/claims/bulk', { ids: [other, second, '26-0562'], action: 'status', value: 'open' }, 'gadeyemi');
  assert.equal(b.body.failed.length, 1); assert.equal(b.body.failed[0].id, '26-0562'); assert.equal(b.body.ok.length, 2);
});

test('intake opens a claim and the rules apply from the first minute', async () => {
  await signIn('dorr');
  const pol = db.prepare("SELECT id, covers, deductible_cents FROM policies WHERE office = 'Harbor' AND product = 'BOAT' LIMIT 1").get();
  const notCovered = Object.keys(db.meta.losses).find(k => !pol.covers.split(' ').includes(k));
  const ok = await call('POST', '/api/claims', { policyId: pol.id, loss: 'SNK', lossDate: '2026-11-20', whatHappened: 'Took on water at the mooring.', note: 'Call from the owner.' }, 'dorr');
  assert.equal(ok.status, 201); assert.equal(ok.body.id, '26-0624');
  const c = await call('GET', `/api/claims/${ok.body.id}`, undefined, 'dorr');
  assert.equal(c.body.status, 'new'); assert.equal(c.body.covered, true); assert.equal(c.body.adjusterId, null);
  const no = await call('POST', '/api/claims', { policyId: pol.id, loss: notCovered, lossDate: '2026-11-20', whatHappened: 'x' }, 'dorr');
  assert.equal((await call('GET', `/api/claims/${no.body.id}`, undefined, 'dorr')).body.covered, false);
  assert.equal((await call('POST', '/api/claims', { policyId: pol.id, loss: 'SNK', lossDate: '2027-01-01', whatHappened: 'x' }, 'dorr')).status, 422);
  assert.equal((await call('POST', '/api/claims', { policyId: 'HP-C-000000', loss: 'SNK', lossDate: '2026-11-20', whatHappened: 'x' }, 'dorr')).status, 422);
  assert.equal((await call('POST', '/api/claims', { policyId: pol.id, loss: 'SNK', lossDate: '2026-11-20', whatHappened: 'x' }, 'hstrand')).status, 403);
  const nextId = payId(1);
  const first = await call('POST', `/api/claims/${ok.body.id}/payments`, { amountCents: 100, payee: 'X', key: 'z' }, 'rtanaka');
  assert.deepEqual(first.body, { id: nextId, status: 'paid' });
});

test('lists are complete and scoped', async () => {
  const a = await call('GET', '/api/claims', undefined, 'icole');
  assert.equal(a.body.rows.length, 1152);
  assert.ok(a.body.rows.every(r => typeof r.paidCents === 'number'));
  const i = await call('GET', '/api/claims', undefined, 'ksimms');
  assert.ok(i.body.rows.every(r => !('paidCents' in r)));
  const w = await call('GET', '/api/payments/waiting', undefined, 'moakes');
  assert.equal(w.body.rows.length, db.prepare("SELECT COUNT(*) n FROM payments p JOIN claims c ON c.id = p.claim_id WHERE p.status = 'waiting' AND c.office = 'North Shore'").get().n);
  const u = await call('GET', '/api/unmatched', undefined, 'icole');
  assert.equal(u.body.rows[0].id, 'P30440');
  const num = await call('GET', '/api/numbers', undefined, 'moakes');
  assert.equal(num.body.age.reduce((x, b) => x + b.openClaims, 0), num.body.report.openClaims);
  assert.equal(num.body.age.reduce((x, b) => x + b.reserveCents, 0), num.body.report.openReserveCents);
  assert.equal(num.body.adjusters.reduce((x, b) => x + b.openClaims, 0), num.body.report.openClaims);
  assert.equal(num.body.status.reduce((x, b) => x + b.openClaims, 0), num.body.report.openClaims);
  const all = await call('GET', '/api/numbers', undefined, 'icole');
  assert.equal(all.body.products.reduce((x, b) => x + b.paidCents, 0) + all.body.unmatched.s, all.body.report.paidCents);
});

test('the flags point at work, not at finished claims', async () => {
  const aud = (await call('GET', '/api/claims', undefined, 'icole')).body.rows;
  const left = aud.filter(r => r.flags.includes('adjuster-left'));
  assert.equal(left.length, 9, 'nine claims were left open by the adjuster who left');
  assert.ok(left.every(r => r.adjusterId === 'wfenner' && r.status !== 'closed'));
  const closedReserve = aud.filter(r => r.flags.includes('closed-with-reserve'));
  assert.equal(closedReserve.length, 23);
  assert.ok(closedReserve.every(r => r.status === 'closed' && r.reserveCents > 0));
  assert.equal(aud.filter(r => r.flags.includes('over-limit')).length, 6);
  assert.equal(aud.filter(r => r.flags.includes('paid-not-covered')).length, 2);
});

test('the list only shows what a person may see', async () => {
  const adj = (await call('GET', '/api/claims', undefined, 'avoss')).body.rows;
  assert.ok(adj.length > 0 && adj.every(r => r.adjusterId === 'avoss'), 'an adjuster sees only their own claims');
  const sup = (await call('GET', '/api/claims', undefined, 'moakes')).body.rows;
  assert.ok(sup.every(r => r.office === 'North Shore'), 'a supervisor sees only the team');
  const int = (await call('GET', '/api/claims', undefined, 'dorr')).body.rows;
  assert.ok(int.every(r => r.paidCents === undefined && r.reserveCents !== undefined), 'intake sees every claim and no payments');
  const aud = (await call('GET', '/api/claims', undefined, 'icole')).body.rows;
  assert.equal(aud.length, int.length);
});
