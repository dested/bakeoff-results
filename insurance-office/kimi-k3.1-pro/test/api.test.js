'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { buildDatabase } = require('../src/db.js');
const { createServer } = require('../src/server.js');

const ROOT = path.resolve(__dirname, '..');
const PORT = 4197;
const BASE = `http://127.0.0.1:${PORT}`;
let server;

async function request(pathname, { method = 'GET', cookie, body, expected = 200 } = {}) {
  const response = await fetch(BASE + pathname, {
    method,
    headers: { Accept: 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  assert.equal(response.status, expected, `${method} ${pathname}: ${response.status} ${text}`);
  return { data, response };
}

async function signIn(userId) {
  const { response, data } = await request('/api/session', { method: 'POST', body: { userId } });
  const cookie = response.headers.get('set-cookie').split(';')[0];
  return { cookie, user: data.user };
}

async function getClaim(cookie, id, expected = 200) {
  return (await request(`/api/claims/${id}`, { cookie, expected })).data;
}

async function patch(cookie, id, body, expected = 200) {
  return (await request(`/api/claims/${id}`, { method: 'PATCH', cookie, body, expected })).data;
}

test.before(async () => {
  buildDatabase(ROOT);
  server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, '127.0.0.1', resolve);
  });
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  buildDatabase(ROOT);
});

test('sessions, authentication, inactive users and person directory', async () => {
  await request('/api/claims/26-0585', { expected: 401 });
  await request('/api/report', { expected: 401 });
  await request('/api/session', { method: 'POST', body: { userId: 'nobody' }, expected: 404 });
  await request('/api/session', { method: 'POST', body: { userId: 'wfenner' }, expected: 403 });
  const people = await request('/api/people');
  assert.equal(people.data.length, 24);
  const priya = await signIn('praman');
  assert.equal(priya.user.role, 'ADJUSTER');
  assert.equal((await request('/api/session', { cookie: priya.cookie })).data.user.id, 'praman');
});

test('required report baselines reconcile to the old program', async () => {
  const cases = [
    ['praman', { openClaims: 36, openReserveCents: 10580000, paidCents: 22711819, overdueClaims: 4 }],
    ['moakes', { openClaims: 151, openReserveCents: 59240000, paidCents: 179632569, overdueClaims: 35 }],
    ['cbellamy', { openClaims: 186, openReserveCents: 79150000, paidCents: 175225905, overdueClaims: 37 }],
    ['rtanaka', { openClaims: 120, openReserveCents: 40425000, paidCents: 145279624, overdueClaims: 20 }],
    ['hstrand', { openClaims: 457, openReserveCents: 178815000, paidCents: 500266558, overdueClaims: 92 }]
  ];
  for (const [userId, expected] of cases) {
    const { cookie } = await signIn(userId);
    assert.deepEqual((await request('/api/report', { cookie })).data, expected, userId);
  }
  const intake = await signIn('ksimms');
  await request('/api/report', { cookie: intake.cookie, expected: 403 });
});

test('claim representation and role scoped visibility', async () => {
  const priya = await signIn('praman');
  const claim = await getClaim(priya.cookie, '26-0585');
  assert.deepEqual(claim, {
    id: '26-0585', status: 'open', policyId: 'HP-C-778282', lossDate: '2026-11-17',
    adjusterId: 'praman', reserveCents: 570000, paidCents: 0, covered: true, version: 1
  });
  const intake = await signIn('ksimms');
  const intakeClaim = await getClaim(intake.cookie, '26-0585');
  assert.equal(intakeClaim.paidCents, null);
  assert.equal((await request('/api/claims/26-0585/full', { cookie: intake.cookie })).data.payments, null);
  assert.equal((await request('/api/claims/26-0269', { cookie: intake.cookie })).data.paidCents, null);
  await getClaim(priya.cookie, '26-0204', 403);
  const curtis = await signIn('cbellamy');
  await getClaim(curtis.cookie, '26-0585', 403);
  const auditor = await signIn('hstrand');
  assert.equal((await getClaim(auditor.cookie, '26-0501')).paidCents, 0);
  const rows = (await request('/api/claims?q=7782&pageSize=100', { cookie: auditor.cookie })).data;
  assert.ok(rows.rows.some(row => row.id === '26-0585'));
  const nunez = (await request('/api/claims?q=nunez&pageSize=100', { cookie: auditor.cookie })).data;
  assert.ok(nunez.total > 0, 'accent-insensitive partial-name search');
});

test('optimistic versions and immutable, oldest-first history', async () => {
  const { cookie } = await signIn('praman');
  const updated = await patch(cookie, '26-0585', { version: 1, reserveCents: 570001 });
  assert.equal(updated.version, 2);
  assert.equal(updated.reserveCents, 570001);
  const conflict = await patch(cookie, '26-0585', { version: 1, reserveCents: 1 }, 409);
  assert.match(conflict.error, /changed after you opened/i);
  const history = (await request('/api/claims/26-0585/history', { cookie })).data;
  assert.equal(history.at(-1).field, 'reserveCents');
  assert.equal(history.at(-1).from, 570000);
  assert.equal(history.at(-1).to, 570001);
  assert.equal(history.at(-1).userId, 'praman');
  assert.ok(Date.parse(history[0].at.replace(' ', 'T')) <= Date.parse(history.at(-1).at.replace(' ', 'T')));
  const restored = await patch(cookie, '26-0585', { version: 2, reserveCents: 570000 });
  assert.equal(restored.version, 3);
});

test('role rules for patch, assignment and notes', async () => {
  const priya = await signIn('praman');
  const intake = await signIn('ksimms');
  const auditor = await signIn('hstrand');
  const marian = await signIn('moakes');
  const version = (await getClaim(priya.cookie, '26-0585')).version;
  await patch(auditor.cookie, '26-0585', { version: 1, reserveCents: 1 }, 403);
  await patch(intake.cookie, '26-0585', { version: 1, reserveCents: 1 }, 403);
  await patch(priya.cookie, '26-0585', { version: 1, adjusterId: 'praman' }, 403);
  await patch(marian.cookie, '26-0585', { version, adjusterId: 'gadeyemi' }, 422);
  await request('/api/claims/26-0585/notes', { method: 'POST', cookie: auditor.cookie, body: { body: 'no' }, expected: 403 });
  const handedOff = await patch(intake.cookie, '26-0622', { version: 1, adjusterId: 'dhutchins' });
  assert.equal(handedOff.adjusterId, 'dhutchins');
  assert.equal(handedOff.status, 'new');
  const dell = await signIn('dhutchins');
  await getClaim(dell.cookie, '26-0622');
  const note = await request('/api/claims/26-0585/notes', { method: 'POST', cookie: priya.cookie, body: { body: 'Called Ron; agreed on the repair appointment.' }, expected: 201 });
  assert.equal(note.data.userId, 'praman');
  const full = await request('/api/claims/26-0585/full', { cookie: priya.cookie });
  assert.equal(full.data.notes.at(-1).body, 'Called Ron; agreed on the repair appointment.');
});

test('payments are idempotent, preserve submitted net amount and enforce authority', async () => {
  const priya = await signIn('praman');
  const body = { amountCents: 567072, payee: 'Depot Street Body & Paint', key: 'test-0585-main' };
  const first = await request('/api/claims/26-0585/payments', { method: 'POST', cookie: priya.cookie, body });
  assert.equal(first.data.status, 'paid');
  const replay = await request('/api/claims/26-0585/payments', { method: 'POST', cookie: priya.cookie, body });
  assert.deepEqual(replay.data, first.data);
  await request('/api/claims/26-0585/payments', { method: 'POST', cookie: priya.cookie, body: { ...body, amountCents: 567073 }, expected: 409 });
  assert.equal((await getClaim(priya.cookie, '26-0585')).paidCents, 567072);
  const atLimit = await request('/api/claims/26-0585/payments', { method: 'POST', cookie: priya.cookie, body: { amountCents: 750000, payee: 'Glass supplier', key: 'test-exact-authority' } });
  assert.equal(atLimit.data.status, 'paid');
  const overLimit = await request('/api/claims/26-0585/payments', { method: 'POST', cookie: priya.cookie, body: { amountCents: 750001, payee: 'Additional repairs', key: 'test-over-authority' } });
  assert.equal(overLimit.data.status, 'waiting');
  const closeVersion = (await getClaim(priya.cookie, '26-0585')).version;
  const close = await patch(priya.cookie, '26-0585', { version: closeVersion, status: 'CLOSED' }, 422);
  assert.match(close.error, /waiting for a second signature/i);
  await request(`/api/payments/${overLimit.data.id}/approve`, { method: 'POST', cookie: priya.cookie, expected: 403 });
  const marian = await signIn('moakes');
  const approved = await request(`/api/payments/${overLimit.data.id}/approve`, { method: 'POST', cookie: marian.cookie });
  assert.deepEqual(approved.data, { id: overLimit.data.id, status: 'paid' });
  assert.equal((await getClaim(priya.cookie, '26-0585')).paidCents, 2067073);
  const cap = await request('/api/claims/26-0585/payments', { method: 'POST', cookie: priya.cookie, body: { amountCents: 632928, payee: 'Over policy cap', key: 'test-policy-cap' }, expected: 422 });
  assert.match(cap.data.error, /policy limit/i);
  const recovery = await request('/api/claims/26-0585/payments', { method: 'POST', cookie: priya.cookie, body: { amountCents: -100000, payee: 'Other insurer recovery', key: 'test-recovery' } });
  assert.equal(recovery.data.status, 'paid');
  assert.equal((await getClaim(priya.cookie, '26-0585')).paidCents, 1967073);
});

test('coverage, inactive period, legacy cap and payment role prohibitions hold', async () => {
  const rob = await signIn('rlindqvist');
  const inactive = await request('/api/claims/26-0583/payments', { method: 'POST', cookie: rob.cookie, body: { amountCents: 10000, payee: 'Marina', key: 'test-inactive' }, expected: 422 });
  assert.match(inactive.data.error, /active period/i);
  const joe = await signIn('jsantangelo');
  const uncovered = await request('/api/claims/26-0565/payments', { method: 'POST', cookie: joe.cookie, body: { amountCents: 10000, payee: 'Body shop', key: 'test-uncovered' }, expected: 422 });
  assert.match(uncovered.data.error, /does not cover/i);
  const tom = await signIn('tkowalczyk');
  const legacyCap = await request('/api/claims/26-0484/payments', { method: 'POST', cookie: tom.cookie, body: { amountCents: 100, payee: 'Propeller shop', key: 'test-legacy-cap' }, expected: 422 });
  assert.match(legacyCap.data.error, /policy limit/i);
  const intake = await signIn('ksimms');
  await request('/api/claims/26-0585/payments', { method: 'POST', cookie: intake.cookie, body: { amountCents: 100, payee: 'No', key: 'test-intake-pay' }, expected: 403 });
  const auditor = await signIn('hstrand');
  await request('/api/claims/26-0585/payments', { method: 'POST', cookie: auditor.cookie, body: { amountCents: 100, payee: 'No', key: 'test-auditor-pay' }, expected: 403 });
});

test('existing held payment requires another team supervisor and approval is replay safe', async () => {
  const priya = await signIn('praman');
  assert.equal((await getClaim(priya.cookie, '26-0269')).paidCents, 709000);
  const close = await patch(priya.cookie, '26-0269', { version: 1, status: 'CLOSED' }, 422);
  assert.match(close.error, /cannot close/i);
  await request('/api/payments/P31347/approve', { method: 'POST', cookie: priya.cookie, expected: 403 });
  const curtis = await signIn('cbellamy');
  await request('/api/payments/P31347/approve', { method: 'POST', cookie: curtis.cookie, expected: 403 });
  const marian = await signIn('moakes');
  assert.deepEqual((await request('/api/payments/P31347/approve', { method: 'POST', cookie: marian.cookie })).data, { id: 'P31347', status: 'paid' });
  assert.deepEqual((await request('/api/payments/P31347/approve', { method: 'POST', cookie: marian.cookie })).data, { id: 'P31347', status: 'paid' });
  assert.equal((await getClaim(priya.cookie, '26-0269')).paidCents, 1846076);
  await patch(priya.cookie, '26-0269', { version: 1, reserveCents: 0 });
  const closed = await patch(priya.cookie, '26-0269', { version: 2, status: 'CLOSED' });
  assert.equal(closed.status, 'closed');
  await request('/api/claims/26-0269/payments', { method: 'POST', cookie: priya.cookie, body: { amountCents: 100, payee: 'Late', key: 'test-closed-pay' }, expected: 422 });
});

test('intake creates real IDs, saved views stay personal and exports match filters', async () => {
  const intake = await signIn('ksimms');
  const created = await request('/api/claims', {
    method: 'POST', cookie: intake.cookie, expected: 201,
    body: { policyId: 'HP-C-427269', lossCode: 'THF', lossDate: '2026-12-01', reportedDate: '2026-12-01', place: 'North dock', description: 'Customer called to report a stolen catalytic converter.', reserveCents: 100000 }
  });
  assert.equal(created.data.id, '26-0624');
  assert.equal(created.data.status, 'new');
  assert.equal(created.data.paidCents, null);
  await request('/api/views', { method: 'POST', cookie: intake.cookie, body: { name: 'Today intake', filters: { status: 'NEW' } }, expected: 201 });
  assert.equal((await request('/api/views', { cookie: intake.cookie })).data.length, 1);
  const other = await signIn('dorr');
  assert.equal((await request('/api/views', { cookie: other.cookie })).data.length, 0);
  const csv = await request(`/api/export?q=${created.data.id}`, { cookie: intake.cookie });
  assert.match(csv.data, new RegExp(created.data.id));
  assert.doesNotMatch(csv.data, /Net paid/);
  const auditor = await signIn('hstrand');
  const auditorCsv = await request(`/api/export?q=${created.data.id}`, { cookie: auditor.cookie });
  assert.match(auditorCsv.data, /Net paid \(USD\)/);
});

test('film starts from the same morning and leaves the main report untouched', async () => {
  const before = await signIn('hstrand');
  const baseline = (await request('/api/report', { cookie: before.cookie })).data.paidCents;
  const response = await fetch(`${BASE}/api/film/start`, { method: 'POST' });
  assert.equal(response.status, 200);
  const filmCookie = response.headers.get('set-cookie').split(';')[0];
  const beforePaid = (await getClaim(filmCookie, '26-0585')).paidCents;
  const payment = await request('/api/claims/26-0585/payments', { method: 'POST', cookie: filmCookie, body: { amountCents: 567072, payee: 'Depot Street Body & Paint', key: 'film-test' } });
  assert.equal(payment.data.status, 'paid');
  assert.equal((await getClaim(filmCookie, '26-0585')).paidCents, beforePaid + 567072);
  assert.equal((await request('/api/report', { cookie: before.cookie })).data.paidCents, baseline);
});
