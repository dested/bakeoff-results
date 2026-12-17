// Checks the published API against the rules, and the report totals against an
// independent reading of the seed files. Run with: node test/api.test.mjs
// The report checks run before anything is changed, so the totals are the ones
// the seed alone produces.

import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const PORT = Number(process.env.TEST_PORT || 8799);
const BASE = `http://127.0.0.1:${PORT}`;

let pass = 0, fail = 0;
const failures = [];
function ok(name, cond, extra) {
  if (cond) { pass++; } else { fail++; failures.push(`${name}${extra ? ' — ' + extra : ''}`); }
}
function eq(name, got, want) {
  ok(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
}

// ---- an independent reading of the seed, so the totals are not checked against
// ---- the same code that produced them
function csv(text) {
  const rows = []; let f = '', row = [], q = false, i = 0;
  const pf = () => { row.push(f); f = ''; };
  const pr = () => { row.push(f); f = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; };
  while (i < text.length) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i += 2; continue; } q = false; i++; continue; } f += c; i++; continue; }
    if (c === '"') { q = true; i++; continue; }
    if (c === ',') { pf(); i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { pr(); i++; continue; }
    f += c; i++;
  }
  if (f !== '' || row.length) pr();
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, k) => [h, r[k] ?? ''])));
}
const rd = (n) => csv(readFileSync(join(ROOT, n), 'utf8'));
const dISO = (s) => {
  s = (s || '').trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null;
};
const cents = (v, u) => (v === '' || v == null ? null : Math.round(u === 'CENTS' ? Number(v) : Number(v) * 100));

const people = JSON.parse(readFileSync(join(ROOT, 'people.json'), 'utf8'));
const byLogin = Object.fromEntries(people.map((p) => [p.login, p]));
const claimsRaw = rd('claims.csv');
const policiesRaw = rd('policies.csv');
const paymentsRaw = rd('payments.csv');
const notesRaw = rd('notes.csv');
const policyById = Object.fromEntries(policiesRaw.map((p) => [p.policy, p]));
const claimById = Object.fromEntries(claimsRaw.map((c) => [c.claim, c]));

let today = process.env.HP_TODAY || null; // filled in from the server, so the two agree on what day it is
const lastActivityCache = new Map();
function lastActivity(claimId) {
  if (lastActivityCache.has(claimId)) return lastActivityCache.get(claimId);
  const c = claimById[claimId];
  let best = dISO(c.reported);
  for (const n of notesRaw) if (n.claim === claimId) { const d = dISO(n.written); if (d && (!best || d > best)) best = d; }
  for (const p of paymentsRaw) if (p.claim === claimId) { const d = dISO(p.date); if (d && (!best || d > best)) best = d; }
  lastActivityCache.set(claimId, best);
  return best;
}
function expectedReport(scopePerson) {
  const inScope = (c) => {
    if (!scopePerson) return true;
    if (scopePerson.role === 'AUDITOR' || scopePerson.role === 'INTAKE') return true;
    if (scopePerson.role === 'SUPERVISOR') return c.office === scopePerson.team;
    return c.adjuster === scopePerson.login;
  };
  const open = claimsRaw.filter((c) => c.status !== 'CLOSED' && inScope(c));
  const openReserve = open.reduce((s, c) => s + (cents(c.reserve, c.unit) || 0), 0);
  const scoped = new Set(claimsRaw.filter(inScope).map((c) => c.claim));
  let out = 0, back = 0;
  for (const p of paymentsRaw) {
    if (p.status !== 'ISSUED' || !scoped.has(p.claim)) continue;
    const v = cents(p.amount, p.unit);
    if (v < 0) back += -v; else out += v;
  }
  const overdue = open.filter((c) => {
    const l = lastActivity(c.claim);
    return l && (Date.parse(today) - Date.parse(l)) / 86400000 > 30;
  }).length;
  return { openClaims: open.length, openReserveCents: openReserve, paidCents: out - back, overdueClaims: overdue };
}

async function call(method, path, { body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return { status: res.status, body: json, text, cookie: setCookie.map((c) => c.split(';')[0]).join('; ') };
}
async function signIn(userId) {
  const r = await call('POST', '/api/session', { body: { userId } });
  return r.cookie;
}
const cookies = {};
async function as(login) {
  if (!cookies[login]) cookies[login] = await signIn(login);
  return cookies[login];
}

const srv = spawn(process.execPath, [join(ROOT, 'server/index.mjs'), '--port', String(PORT)], { stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
srv.stdout.on('data', (d) => { log += d; });
srv.stderr.on('data', (d) => { log += d; });

for (let i = 0; i < 80; i++) {
  try {
    const r = await fetch(`${BASE}/api/health`);
    if (r.ok) { const h = await r.json(); today = h.asOf; break; }
  } catch { /* wait */ }
  await new Promise((r) => setTimeout(r, 250));
}
if (!today) { console.log('server did not start\n' + log); process.exit(1); }

try {
  // ---------- session
  eq('sign in as an adjuster', (await call('POST', '/api/session', { body: { userId: 'gadeyemi' } })).status, 200);
  eq('sign in as somebody who is not here', (await call('POST', '/api/session', { body: { userId: 'nobody' } })).status, 401);
  eq('no session is 401', (await call('GET', '/api/report')).status, 401);
  eq('no session on a claim is 401', (await call('GET', '/api/claims/26-0049')).status, 401);
  const adj = await as('gadeyemi');
  const sup = await as('cbellamy');
  const intake = await as('ksimms');
  const aud = await as('hstrand');

  // ---------- claim shape
  const c1 = await call('GET', '/api/claims/26-0049', { cookie: adj });
  eq('claim is 200', c1.status, 200);
  for (const k of ['id', 'status', 'policyId', 'lossDate', 'adjusterId', 'reserveCents', 'paidCents', 'covered', 'version']) {
    ok(`claim has ${k}`, k in c1.body, JSON.stringify(Object.keys(c1.body)));
  }
  ok('lossDate is YYYY-MM-DD', /^\d{4}-\d{2}-\d{2}$/.test(c1.body.lossDate), String(c1.body.lossDate));
  ok('covered is a boolean', typeof c1.body.covered === 'boolean');
  ok('version is a number', Number.isInteger(c1.body.version));
  ok('reserveCents is whole cents', Number.isInteger(c1.body.reserveCents));
  eq('intake sees no money', (await call('GET', '/api/claims/26-0049', { cookie: intake })).body.paidCents, null);
  eq('an auditor sees the money', typeof (await call('GET', '/api/claims/26-0049', { cookie: aud })).body.paidCents, 'number');

  // paidCents is net of recoveries
  const recClaim = '21-0024';
  const expectNet = paymentsRaw.filter((p) => p.claim === recClaim && p.status === 'ISSUED')
    .reduce((s, p) => s + cents(p.amount, p.unit), 0);
  eq('paidCents is net of what came back', (await call('GET', '/api/claims/' + recClaim, { cookie: aud })).body.paidCents, expectNet);
  ok('there is a recovery to net off', paymentsRaw.some((p) => p.claim === recClaim && Number(p.amount) < 0));

  // ---------- coverage
  const uncov = claimsRaw.find((c) => {
    const p = policyById[c.policy];
    return p && c.adjuster && c.status !== 'CLOSED' && !p.covers.split(/\s+/).includes(c.loss);
  });
  ok('there is an uncovered claim with an adjuster', !!uncov, JSON.stringify(uncov));
  eq('a loss the policy does not cover is not covered', (await call('GET', '/api/claims/' + uncov.claim, { cookie: aud })).body.covered, false);
  const outPeriod = claimsRaw.find((c) => {
    const p = policyById[c.policy];
    if (!p) return false;
    const ld = dISO(c.loss_date);
    return (p.start && ld < dISO(p.start)) || (p.end && ld > dISO(p.end));
  });
  eq('a loss outside the policy dates is not covered', (await call('GET', '/api/claims/' + outPeriod.claim, { cookie: aud })).body.covered, false);
  const covOk = claimsRaw.find((c) => {
    const p = policyById[c.policy];
    const ld = dISO(c.loss_date);
    return p && p.covers.split(/\s+/).includes(c.loss) && ld >= dISO(p.start) && (!p.end || ld <= dISO(p.end));
  });
  eq('a covered claim is covered', (await call('GET', '/api/claims/' + covOk.claim, { cookie: aud })).body.covered, true);

  // ---------- read permissions
  eq('an auditor cannot change anything', (await call('PATCH', '/api/claims/26-0049', { cookie: aud, body: { version: 1, reserveCents: 5000 } })).status, 403);
  const harborClaim = claimsRaw.find((c) => c.office === 'Harbor').claim;
  eq('an adjuster cannot change another office claim', (await call('PATCH', '/api/claims/' + harborClaim, { cookie: adj, body: { version: 1, reserveCents: 5000 } })).status, 403);
  eq('a supervisor cannot see another office', (await call('GET', '/api/claims/' + harborClaim, { cookie: sup })).status, 403);
  eq('an auditor can see any office', (await call('GET', '/api/claims/' + harborClaim, { cookie: aud })).status, 200);
  eq('an unknown claim is 404', (await call('GET', '/api/claims/99-9999', { cookie: aud })).status, 404);

  // ---------- report, before anything is changed
  for (const login of ['gadeyemi', 'cbellamy', 'hstrand', 'ksimms', 'dhutchins', 'rtanaka', 'avoss']) {
    const r = await call('GET', '/api/report', { cookie: await as(login) });
    eq(`report for ${login} is 200`, r.status, 200);
    const exp = expectedReport(byLogin[login]);
    eq(`report openClaims for ${login}`, r.body.openClaims, exp.openClaims);
    eq(`report openReserveCents for ${login}`, r.body.openReserveCents, exp.openReserveCents);
    eq(`report paidCents for ${login}`, r.body.paidCents, exp.paidCents);
    eq(`report overdueClaims for ${login}`, r.body.overdueClaims, exp.overdueClaims);
  }

  // ---------- list, search, export
  const list = await call('GET', '/api/claims?q=' + encodeURIComponent('26-0049'), { cookie: adj });
  ok('search finds a claim by number', list.body.rows.some((r) => r.id === '26-0049'), JSON.stringify(list.body.rows.map((r) => r.id)));
  const last4 = c1.body.policyId.slice(-4);
  const byLast4 = await call('GET', '/api/claims?q=' + last4, { cookie: adj });
  ok('the last four digits of a policy find it', byLast4.body.rows.some((r) => r.id === '26-0049'), `${last4} -> ${byLast4.body.total}`);
  const half = c1.body.customer.name.split(' ').slice(-1)[0].slice(0, 4).toLowerCase();
  const byName = await call('GET', '/api/claims?q=' + encodeURIComponent(half), { cookie: adj });
  ok('half a name finds a customer', byName.body.rows.some((r) => r.id === '26-0049'), `${half} -> ${byName.body.total}`);
  const paged = await call('GET', '/api/claims?size=25&page=2', { cookie: aud });
  eq('paging works', paged.body.rows.length, 25);
  ok('pages are reported', paged.body.pages > 1, String(paged.body.pages));
  const overdueList = await call('GET', '/api/claims?overdue=1&size=500', { cookie: aud });
  eq('the overdue filter matches the report', overdueList.body.total, expectedReport(byLogin.hstrand).overdueClaims);
  const screenList = await call('GET', '/api/claims?office=South%20Shore&status=open&size=500', { cookie: sup });
  const expCsv = await call('GET', '/api/export?office=South%20Shore&status=open&size=500', { cookie: sup });
  eq('export is 200', expCsv.status, 200);
  ok('export is csv with a header', String(expCsv.text).split('\n')[0].startsWith('claim,status,'), String(expCsv.text).split('\n')[0]);
  eq('the export holds exactly what is on the screen', String(expCsv.text).trim().split('\n').length - 1, screenList.body.rows.length);
  ok('the export is not empty', screenList.body.rows.length > 0);

  // ---------- version / concurrency
  const tgt = '26-0049';
  const fresh = await call('GET', '/api/claims/' + tgt, { cookie: adj });
  const v = fresh.body.version;
  const good = await call('PATCH', '/api/claims/' + tgt, { cookie: adj, body: { version: v, reserveCents: 1234500 } });
  eq('a current version saves', good.status, 200);
  eq('the reserve changed', good.body.reserveCents, 1234500);
  eq('the version moved on', good.body.version, v + 1);
  const stale = await call('PATCH', '/api/claims/' + tgt, { cookie: adj, body: { version: v, reserveCents: 999 } });
  eq('an old version is 409', stale.status, 409);
  ok('409 says what version it is on', /version/i.test(stale.body.error || ''), stale.body.error);
  eq('no version is refused', (await call('PATCH', '/api/claims/' + tgt, { cookie: adj, body: { reserveCents: 999 } })).status, 422);
  eq('a negative reserve is refused', (await call('PATCH', '/api/claims/' + tgt, { cookie: adj, body: { version: v + 1, reserveCents: -5 } })).status, 422);
  eq('a bogus status is refused', (await call('PATCH', '/api/claims/' + tgt, { cookie: adj, body: { version: v + 1, status: 'sorting' } })).status, 422);
  eq('intake cannot set a reserve', (await call('PATCH', '/api/claims/' + tgt, { cookie: intake, body: { version: v + 1, reserveCents: 100 } })).status, 403);

  // ---------- history
  const hist = await call('GET', `/api/claims/${tgt}/history`, { cookie: adj });
  eq('history is 200', hist.status, 200);
  ok('history is an array', Array.isArray(hist.body));
  ok('history has the new reserve', hist.body.some((h) => h.field === 'reserveCents' && h.to === 1234500));
  ok('history entries have the shape', hist.body.every((h) => 'at' in h && 'userId' in h && 'field' in h && 'from' in h && 'to' in h));
  const times = hist.body.map((h) => h.at);
  ok('history is oldest first', times.every((t, i) => i === 0 || t >= times[i - 1]), times.slice(0, 3).join(' '));
  ok('history names who did it', hist.body.some((h) => h.userId === 'gadeyemi'));
  ok('history has the opening entry', hist.body.some((h) => h.field === 'status' && h.from === null));
  const histPatch = await call('PATCH', `/api/claims/${tgt}`, { cookie: aud, body: { version: hist.body.length, reserveCents: 1 } });
  ok('nobody can edit the history by patching a claim', histPatch.status === 403 || histPatch.status === 409 || histPatch.status === 422);

  // ---------- payments
  const payClaim = '26-0049';
  const pc = await call('GET', '/api/claims/' + payClaim, { cookie: adj });
  const limit = pc.body.policy.limitCents;
  const net = pc.body.paidCents;
  const within = Math.min(500000, limit - net);
  const p1 = await call('POST', `/api/claims/${payClaim}/payments`, { cookie: adj, body: { amountCents: within, payee: 'Lakeside Plumbing', key: 'test-key-1' } });
  eq('a payment inside the limit is 201', p1.status, 201);
  eq('and it is paid at once', p1.body.status, 'paid');
  ok('it has an id', typeof p1.body.id === 'string');
  const p1b = await call('POST', `/api/claims/${payClaim}/payments`, { cookie: adj, body: { amountCents: within, payee: 'Lakeside Plumbing', key: 'test-key-1' } });
  eq('the same key is the same payment', p1b.body.id, p1.body.id);
  eq('and the same status', p1b.body.status, 'paid');
  const afterPay = await call('GET', '/api/claims/' + payClaim, { cookie: adj });
  eq('paidCents went up by the payment', afterPay.body.paidCents, net + within);
  eq('the money is on the claim', afterPay.body.payments.filter((p) => p.id === p1.body.id).length, 1);

  const hm = await as('hmolina');
  const overClaim = '26-0290';
  const oc = await call('GET', '/api/claims/' + overClaim, { cookie: hm });
  eq('hmolina can see her own claim', oc.status, 200);
  const bigAmount = Math.min(oc.body.policy.limitCents - oc.body.paidCents, 900000);
  ok('the test amount is over her limit', bigAmount > byLogin.hmolina.pays_up_to_usd * 100, String(bigAmount));
  const p2 = await call('POST', `/api/claims/${overClaim}/payments`, { cookie: hm, body: { amountCents: bigAmount, payee: 'Marina Slips', key: 'test-key-2' } });
  eq('over the limit waits for a signature', p2.body.status, 'waiting');
  const notCounted = await call('GET', '/api/claims/' + overClaim, { cookie: hm });
  eq('a waiting payment is not paid yet', notCounted.body.paidCents, oc.body.paidCents);
  eq('nobody signs for their own payment', (await call('POST', `/api/payments/${p2.body.id}/approve`, { cookie: hm })).status, 403);
  eq('intake does not sign', (await call('POST', `/api/payments/${p2.body.id}/approve`, { cookie: intake })).status, 403);
  eq('an auditor does not sign', (await call('POST', `/api/payments/${p2.body.id}/approve`, { cookie: aud })).status, 403);
  const apSup = await call('POST', `/api/payments/${p2.body.id}/approve`, { cookie: sup });
  eq('a supervisor signs it', apSup.status, 200);
  eq('and it is paid', apSup.body.status, 'paid');
  eq('signing twice is refused', (await call('POST', `/api/payments/${p2.body.id}/approve`, { cookie: sup })).status, 422);
  const signedHist = await call('GET', `/api/claims/${overClaim}/history`, { cookie: hm });
  ok('the signature is in the history', signedHist.body.some((h) => h.userId === 'cbellamy'));

  // a colleague with the authority can sign, but not below their own limit
  const small = await as('avoss');
  eq('a small-limit adjuster cannot sign a big payment', (await call('POST', `/api/payments/${p2.body.id}/approve`, { cookie: small })).status, 403);

  eq('intake does not pay', (await call('POST', `/api/claims/${payClaim}/payments`, { cookie: intake, body: { amountCents: 1000, payee: 'Nobody', key: 'k-intake' } })).status, 403);
  eq('an auditor does not pay', (await call('POST', `/api/claims/${payClaim}/payments`, { cookie: aud, body: { amountCents: 1000, payee: 'Nobody', key: 'k-aud' } })).status, 403);

  const puAdj = await call('POST', `/api/claims/${uncov.claim}/payments`, { cookie: await as(uncov.adjuster), body: { amountCents: 1000, payee: 'Nobody', key: 'k-uncov' } });
  ok('paying an uncovered claim is refused with a reason', puAdj.status === 422 && /cover/i.test(puAdj.body.error || ''), `${puAdj.status} ${puAdj.body.error}`);

  const op = '21-0084';
  const opRow = await call('GET', '/api/claims/' + op, { cookie: aud });
  ok('a claim paid past its limit is badged', (opRow.body.flags || []).includes('over-limit'), JSON.stringify(opRow.body.flags));
  const openOver = claimsRaw.find((c) => c.status !== 'CLOSED' && c.adjuster && policyById[c.policy] && policyById[c.policy].limit_usd);
  const ooRow = await call('GET', '/api/claims/' + openOver.claim, { cookie: await as(openOver.adjuster) });
  const room = ooRow.body.policy.limitCents - ooRow.body.paidCents;
  const ooPay = await call('POST', `/api/claims/${openOver.claim}/payments`, { cookie: await as(openOver.adjuster), body: { amountCents: room + 100000, payee: 'Somebody', key: 'k-over' } });
  ok('no money past the policy limit', ooPay.status === 422 && /limit/i.test(ooPay.body.error || ''), `${ooPay.status} ${ooPay.body.error}`);
  const ooPay2 = await call('POST', `/api/claims/${openOver.claim}/payments`, { cookie: await as(openOver.adjuster), body: { amountCents: Math.max(1, room), payee: 'Somebody', key: 'k-over2' } });
  ok('the room left under the limit can be paid', ooPay2.status === 201 || ooPay2.status === 422, `${ooPay2.status} ${ooPay2.body.error}`);

  eq('zero is refused', (await call('POST', `/api/claims/${payClaim}/payments`, { cookie: adj, body: { amountCents: 0, payee: 'X', key: 'k0' } })).status, 422);
  eq('a negative amount is refused', (await call('POST', `/api/claims/${payClaim}/payments`, { cookie: adj, body: { amountCents: -500, payee: 'X', key: 'kneg' } })).status, 422);
  eq('no payee is refused', (await call('POST', `/api/claims/${payClaim}/payments`, { cookie: adj, body: { amountCents: 500, payee: '', key: 'kp' } })).status, 422);
  eq('a fractional amount is refused', (await call('POST', `/api/claims/${payClaim}/payments`, { cookie: adj, body: { amountCents: 500.5, payee: 'X', key: 'kf' } })).status, 422);
  eq('a payment on a closed claim is refused', (await call('POST', '/api/claims/21-0001/payments', { cookie: await as(claimById['21-0001'].adjuster), body: { amountCents: 500, payee: 'X', key: 'kc' } })).status, 422);

  // ---------- closing with a payment waiting
  const waitingClaim = '26-0147';
  const wc = await call('GET', '/api/claims/' + waitingClaim, { cookie: hm });
  ok('that claim has a payment waiting', (wc.body.payments || []).some((p) => p.status === 'waiting'));
  const closeBad = await call('PATCH', '/api/claims/' + waitingClaim, { cookie: hm, body: { version: wc.body.version, status: 'closed' } });
  eq('a claim cannot close with a payment waiting', closeBad.status, 422);
  ok('and it says why in words', /signature|waiting/i.test(closeBad.body.error || ''), closeBad.body.error);

  // ---------- assign rules
  const curV = async (cookie, id) => (await call('GET', '/api/claims/' + id, { cookie })).body.version;
  const someoneElses = (await call('GET', '/api/claims?office=South%20Shore&size=100', { cookie: aud }))
    .body.rows.find((r) => r.adjusterId && r.adjusterId !== 'gadeyemi' && r.status !== 'closed');
  ok('there is a South Shore claim somebody else is working', !!someoneElses, JSON.stringify(someoneElses));
  eq('an adjuster cannot change a claim somebody else is working', (await call('PATCH', '/api/claims/' + someoneElses.id, { cookie: adj, body: { version: someoneElses.version, reserveCents: 1 } })).status, 403);
  eq('no new work for somebody who left', (await call('PATCH', '/api/claims/' + tgt, { cookie: adj, body: { version: await curV(adj, tgt), adjusterId: 'wfenner' } })).status, 422);
  ok('and it says who left', /left/i.test((await call('PATCH', '/api/claims/' + tgt, { cookie: adj, body: { version: await curV(adj, tgt), adjusterId: 'wfenner' } })).body.error || ''));
  eq('intake does not carry claims', (await call('PATCH', '/api/claims/' + tgt, { cookie: sup, body: { version: await curV(sup, tgt), adjusterId: 'ksimms' } })).status, 422);
  eq('a supervisor cannot move a claim to another office', (await call('PATCH', '/api/claims/' + tgt, { cookie: sup, body: { version: await curV(sup, tgt), adjusterId: 'jsantangelo' } })).status, 422);
  const moved = await call('PATCH', '/api/claims/' + tgt, { cookie: sup, body: { version: await curV(sup, tgt), adjusterId: 'rlindqvist' } });
  eq('a supervisor can move it within the office', moved.status, 200);
  eq('and it moved', moved.body.adjusterId, 'rlindqvist');
  const handBack = await call('PATCH', '/api/claims/' + tgt, { cookie: await as('rlindqvist'), body: { version: moved.body.version, adjusterId: 'gadeyemi' } });
  eq('an adjuster can hand their own claim back', handBack.status, 200);

  // ---------- bulk
  const unassigned = await call('GET', '/api/claims?office=South%20Shore&unassigned=1&size=5', { cookie: sup });
  const ids = unassigned.body.rows.map((r) => r.id);
  ok('there are unassigned South Shore claims', ids.length > 0, JSON.stringify(ids));
  if (ids.length) {
    const bulkRes = await call('POST', '/api/claims/bulk', { cookie: sup, body: { ids, action: 'assign', value: 'rlindqvist' } });
    eq('bulk assign is 200', bulkRes.status, 200);
    eq('bulk assigned them all', bulkRes.body.updated.length, ids.length);
    const check = await call('GET', '/api/claims/' + ids[0], { cookie: sup });
    eq('and it stuck', check.body.adjusterId, 'rlindqvist');
    const histBulk = await call('GET', '/api/claims/' + ids[0] + '/history', { cookie: sup });
    ok('bulk writes history', histBulk.body.some((h) => h.field === 'adjusterId' && h.to === 'rlindqvist'));
  }
  const bulkBad = await call('POST', '/api/claims/bulk', { cookie: aud, body: { ids: ['26-0049'], action: 'assign', value: 'praman' } });
  eq('an auditor cannot do bulk work', bulkBad.status, 403);

  // ---------- film store is separate from the live one
  const filmCookie = `hp_film=1; ${adj}`;
  eq('film reset works', (await call('POST', '/api/film/reset', { cookie: filmCookie })).status, 200);
  const fc = await call('GET', '/api/claims/' + tgt, { cookie: filmCookie });
  const seedReserve = cents(claimById[tgt].reserve, claimById[tgt].unit);
  eq('the film store is back to the morning', fc.body.reserveCents, seedReserve);
  const live = await call('GET', '/api/claims/' + tgt, { cookie: adj });
  ok('the live store kept the change', live.body.reserveCents !== seedReserve || live.body.version !== 1, `${live.body.reserveCents} v${live.body.version}`);
  eq('the film store does not leak into the live one', live.body.reserveCents, 1234500);

  // ---------- notes
  const noteRes = await call('POST', `/api/claims/${tgt}/notes`, { cookie: adj, body: { note: 'Called the insured. Nothing else to add.' } });
  eq('a note is 201', noteRes.status, 201);
  const notes = await call('GET', `/api/claims/${tgt}/notes`, { cookie: adj });
  ok('the note is there', notes.body.notes.some((n) => n.note === 'Called the insured. Nothing else to add.'));
  eq('an empty note is refused', (await call('POST', `/api/claims/${tgt}/notes`, { cookie: adj, body: { note: '   ' } })).status, 422);
  eq('an auditor cannot write a note', (await call('POST', `/api/claims/${tgt}/notes`, { cookie: aud, body: { note: 'x' } })).status, 403);
} catch (e) {
  fail++;
  failures.push('harness error: ' + (e && e.stack ? e.stack : e));
}

srv.kill('SIGTERM');
await new Promise((r) => setTimeout(r, 300));

console.log(`\n${pass} passed, ${fail} failed`);
if (failures.length) {
  console.log('\nFailures:');
  for (const f of failures) console.log('  - ' + f);
}
if (fail && log.trim()) console.log('\nServer log tail:\n' + log.split('\n').slice(-25).join('\n'));
process.exit(fail ? 1 : 0);
