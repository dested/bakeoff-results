// A walk through the rules of the house, the way the portal must behave.
// Run it against a copy of the data:  node test/api-check.mjs [port]

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const PORT = Number(process.argv[2] || 3399);
const BASE = `http://127.0.0.1:${PORT}`;

let pass = 0;
let fail = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; failures.push(`${name} ${detail}`); console.log(`  FAIL ${name} ${detail}`); }
}

async function call(cookie, method, url, body) {
  const res = await fetch(BASE + url, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  const text = await res.text();
  if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  return { status: res.status, data, setCookie: res.headers.get('set-cookie') };
}

async function signIn(userId) {
  const r = await call(null, 'POST', '/api/session', { userId });
  const cookie = (r.setCookie || '').split(';')[0];
  return { cookie, user: r.data?.user };
}

const key = (s) => `test-${s}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

async function main() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-test-'));
  fs.copyFileSync(path.join(root, 'data', 'harbor-pine.db'), path.join(dataDir, 'harbor-pine.db'));

  const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(root, 'server', 'index.mjs'), '--port', String(PORT)], {
    env: { ...process.env, HP_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (d) => process.env.VERBOSE && process.stdout.write(`[server] ${d}`));
  server.stderr.on('data', (d) => process.stdout.write(`[server] ${d}`));
  await new Promise((r) => setTimeout(r, 900));

  try {
    // ---- signing in ------------------------------------------------------
    console.log('\nsigning in');
    const adjuster = await signIn('praman');              // North Shore, limit $7,500
    const other = await signIn('dhutchins');              // North Shore, limit $10,000
    const intake = await signIn('vashby');
    const auditor = await signIn('hstrand');
    const boss = await signIn('moakes');                  // North Shore supervisor, limit $50,000
    const boss2 = await signIn('rtanaka');                // Harbor supervisor
    const southBoss = await signIn('cbellamy');
    check('sign in as a person', !!adjuster.cookie && adjuster.user.role === 'ADJUSTER');
    const bad = await call(null, 'POST', '/api/session', { userId: 'nobody' });
    check('sign in as somebody unknown is refused', bad.status === 401, `got ${bad.status}`);

    // ---- reading a claim -------------------------------------------------
    console.log('\nreading a claim');
    const mine = await call(adjuster.cookie, 'GET', '/api/claims/26-0352');
    check('adjuster can open their own claim', mine.status === 200, `got ${mine.status}`);
    check('the claim has the right fields',
      ['id', 'status', 'policyId', 'lossDate', 'adjusterId', 'reserveCents', 'paidCents', 'covered', 'version']
        .every((k) => k in (mine.data || {})),
      JSON.stringify(Object.keys(mine.data || {})));
    check('money is in whole cents', Number.isInteger(mine.data.paidCents));
    check('the date is YYYY-MM-DD', /^\d{4}-\d{2}-\d{2}$/.test(mine.data.lossDate));

    const notMine = await call(other.cookie, 'GET', '/api/claims/26-0352');
    check('one adjuster cannot open another adjuster\'s claim', notMine.status === 403, `got ${notMine.status}`);
    const asIntake = await call(intake.cookie, 'GET', '/api/claims/26-0352');
    check('intake can open a claim', asIntake.status === 200, `got ${asIntake.status}`);
    check('intake does not see the money', asIntake.data.paidCents === null, `got ${asIntake.data.paidCents}`);
    const asAuditor = await call(auditor.cookie, 'GET', '/api/claims/26-0352');
    check('an auditor can read a claim', asAuditor.status === 200);
    const noSession = await call(null, 'GET', '/api/claims/26-0352');
    check('not signed in is 401', noSession.status === 401, `got ${noSession.status}`);
    const asBoss = await call(boss.cookie, 'GET', '/api/claims/26-0352');
    check('a supervisor can open a claim on their team', asBoss.status === 200, `got ${asBoss.status}`);
    const otherTeam = await call(boss2.cookie, 'GET', '/api/claims/26-0352');
    check('a supervisor cannot open a claim on another team', otherTeam.status === 403, `got ${otherTeam.status}`);

    // ---- changing a claim ------------------------------------------------
    console.log('\nchanging a claim');
    const current = await call(adjuster.cookie, 'GET', '/api/claims/26-0352');
    const stale = await call(adjuster.cookie, 'PATCH', '/api/claims/26-0352', { version: current.data.version - 1, reserveCents: 100000 });
    check('an old version is 409', stale.status === 409, `got ${stale.status}`);
    check('the 409 says why in words', typeof stale.data.error === 'string' && stale.data.error.length > 10);

    const good = await call(adjuster.cookie, 'PATCH', '/api/claims/26-0352', { version: current.data.version, reserveCents: 123456 });
    check('a change with the right version works', good.status === 200, `got ${good.status} ${JSON.stringify(good.data)}`);
    check('the version goes up', good.data.version === current.data.version + 1);
    check('the reserve changed', good.data.reserveCents === 123456);

    const intakeReserve = await call(intake.cookie, 'PATCH', '/api/claims/26-0352', { version: good.data.version, reserveCents: 1 });
    check('intake cannot set money aside', intakeReserve.status === 403, `got ${intakeReserve.status}`);
    const auditorPatch = await call(auditor.cookie, 'PATCH', '/api/claims/26-0352', { version: good.data.version, status: 'open' });
    check('an auditor cannot change anything', auditorPatch.status === 403, `got ${auditorPatch.status}`);
    const adjusterMove = await call(adjuster.cookie, 'PATCH', '/api/claims/26-0352', { version: good.data.version, adjusterId: 'praman' });
    check('an adjuster cannot move work to somebody else', adjusterMove.status === 403, `got ${adjusterMove.status}`);
    const bossMove = await call(boss.cookie, 'PATCH', '/api/claims/26-0352', { version: good.data.version, adjusterId: 'dhutchins' });
    check('a supervisor can move work around', bossMove.status === 200, `got ${bossMove.status} ${JSON.stringify(bossMove.data)}`);
    // put it back
    await call(boss.cookie, 'PATCH', '/api/claims/26-0352', { version: bossMove.data.version, adjusterId: 'praman' });

    // ---- payments --------------------------------------------------------
    console.log('\npaying');
    const before = await call(adjuster.cookie, 'GET', '/api/claims/26-0352');
    const payKey = key('pay');
    const small = await call(adjuster.cookie, 'POST', '/api/claims/26-0352/payments', { amountCents: 12000, payee: 'Test Roofing', key: payKey });
    check('a payment within the limit is paid at once', small.status === 200 && small.data.status === 'paid', `${small.status} ${JSON.stringify(small.data)}`);
    check('the payment has an id', typeof small.data.id === 'string' && small.data.id.length > 2);

    const again = await call(adjuster.cookie, 'POST', '/api/claims/26-0352/payments', { amountCents: 12000, payee: 'Test Roofing', key: payKey });
    check('the same key gives the same payment', again.data.id === small.data.id, `${again.data.id} vs ${small.data.id}`);

    const afterPay = await call(adjuster.cookie, 'GET', '/api/claims/26-0352');
    check('the paid money shows on the claim', afterPay.data.paidCents === before.data.paidCents + 12000,
      `${afterPay.data.paidCents} vs ${before.data.paidCents + 12000}`);

    const overLimit = await call(adjuster.cookie, 'POST', '/api/claims/26-0352/payments', { amountCents: 999999999, payee: 'Too Much Ltd', key: key('big') });
    check('a payment over the policy limit is 422', overLimit.status === 422, `got ${overLimit.status}`);
    check('the 422 explains itself', typeof overLimit.data.error === 'string' && /limit/i.test(overLimit.data.error));

    const overOwn = await call(adjuster.cookie, 'POST', '/api/claims/26-0352/payments', { amountCents: 1100000, payee: 'Big Job Ltd', key: key('own') });
    check('a payment over the adjuster\'s own limit waits', overOwn.status === 200 && overOwn.data.status === 'waiting',
      `${overOwn.status} ${JSON.stringify(overOwn.data)}`);

    const selfApprove = await call(adjuster.cookie, 'POST', `/api/payments/${overOwn.data.id}/approve`, {});
    check('nobody signs for their own payment', selfApprove.status === 403, `got ${selfApprove.status}`);
    const intakePay = await call(intake.cookie, 'POST', '/api/claims/26-0352/payments', { amountCents: 100, payee: 'Intake Ltd', key: key('intake') });
    check('intake cannot pay', intakePay.status === 403, `got ${intakePay.status}`);
    const auditorPay = await call(auditor.cookie, 'POST', '/api/claims/26-0352/payments', { amountCents: 100, payee: 'Audit Ltd', key: key('audit') });
    check('an auditor cannot pay', auditorPay.status === 403, `got ${auditorPay.status}`);
    const otherTeamPay = await call(southBoss.cookie, 'POST', '/api/claims/26-0352/payments', { amountCents: 100, payee: 'South Ltd', key: key('south') });
    check('a supervisor on another team cannot pay on this claim', otherTeamPay.status === 403, `got ${otherTeamPay.status}`);

    const fresh = await call(adjuster.cookie, 'GET', '/api/claims/26-0352');
    const closeWithWaiting = await call(adjuster.cookie, 'PATCH', '/api/claims/26-0352', { version: fresh.data.version, status: 'closed' });
    check('a claim cannot close with a payment still waiting', closeWithWaiting.status === 422, `got ${closeWithWaiting.status}`);

    const approved = await call(boss.cookie, 'POST', `/api/payments/${overOwn.data.id}/approve`, {});
    check('a supervisor can sign for it', approved.status === 200 && approved.data.status === 'paid',
      `${approved.status} ${JSON.stringify(approved.data)}`);
    const approveTwice = await call(boss.cookie, 'POST', `/api/payments/${overOwn.data.id}/approve`, {});
    check('a payment cannot be signed twice', approveTwice.status === 422, `got ${approveTwice.status}`);

    // a claim that is not covered
    const uncovered = await call(boss.cookie, 'GET', '/api/claims?flag=uncovered&pageSize=1');
    const uncoveredId = uncovered.data.rows?.[0]?.id;
    if (uncoveredId) {
      const r = await call(boss.cookie, 'POST', `/api/claims/${uncoveredId}/payments`, { amountCents: 100, payee: 'Nobody Ltd', key: key('unc') });
      check('money cannot go out on a claim that is not covered', r.status === 422, `got ${r.status}`);
    } else {
      check('found a claim that is not covered', false, 'none found');
    }

    // ---- history ---------------------------------------------------------
    console.log('\nhistory');
    const history = await call(adjuster.cookie, 'GET', '/api/claims/26-0352/history');
    check('history comes back as a list', Array.isArray(history.data), JSON.stringify(history.data).slice(0, 80));
    check('history entries have the right fields',
      history.data.every((h) => 'at' in h && 'userId' in h && 'field' in h && 'from' in h && 'to' in h));
    check('history dates are YYYY-MM-DD', history.data.every((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.at)));
    const dates = history.data.map((h) => h.at);
    check('history is oldest first', dates.slice().sort().join() === dates.join());
    check('history records the reserve change', history.data.some((h) => h.field === 'reserveCents'));

    // ---- the report ------------------------------------------------------
    console.log('\nthe report');
    const adjReport = await call(adjuster.cookie, 'GET', '/api/report');
    check('an adjuster gets their own numbers', adjReport.status === 200 &&
      Object.keys(adjReport.data).join() === 'openClaims,openReserveCents,paidCents,overdueClaims',
      JSON.stringify(adjReport.data));
    const supReport = await call(boss.cookie, 'GET', '/api/report');
    const audReport = await call(auditor.cookie, 'GET', '/api/report');
    check('a supervisor sees more than their adjuster', supReport.data.openClaims >= adjReport.data.openClaims);
    check('an auditor sees everything', audReport.data.openClaims >= supReport.data.openClaims);
    check('the report is in whole cents', Number.isInteger(audReport.data.paidCents) && Number.isInteger(audReport.data.openReserveCents));
    const intakeReport = await call(intake.cookie, 'GET', '/api/report');
    check('intake does not get the money report', intakeReport.status === 403, `got ${intakeReport.status}`);
    const noSessionReport = await call(null, 'GET', '/api/report');
    check('the report needs a session', noSessionReport.status === 401);

    // ---- search and lists ------------------------------------------------
    console.log('\nsearch and lists');
    const search = await call(intake.cookie, 'GET', '/api/search?q=Kaczmarek');
    check('search finds a customer by half a name', search.data.customers.length > 0, JSON.stringify(search.data).slice(0, 120));
    const polSearch = await call(intake.cookie, 'GET', '/api/search?q=7352');
    check('search finds a policy by its last four digits', polSearch.data.policies.length > 0, JSON.stringify(polSearch.data).slice(0, 120));
    const claims = await call(adjuster.cookie, 'GET', '/api/claims?scope=mine&pageSize=10');
    check('the claims list comes back with a total', typeof claims.data.total === 'number');
    check('the claims list only has their claims', claims.data.rows.every((r) => r.adjusterId === 'praman'));
    const exportRes = await fetch(`${BASE}/api/claims/export?scope=mine`, { headers: { cookie: adjuster.cookie } });
    const csv = await exportRes.text();
    check('the export is csv', exportRes.headers.get('content-type').includes('text/csv'));
    check('the export has a row for every claim on screen', csv.trim().split('\n').length - 1 === claims.data.total,
      `${csv.trim().split('\n').length - 1} vs ${claims.data.total}`);

    const intakeList = await call(intake.cookie, 'GET', '/api/claims?pageSize=10');
    check('intake does not see the money in the list',
      intakeList.data.rows.every((r) => r.reserveCents === null && r.paidCents === null),
      JSON.stringify(intakeList.data.rows[0]).slice(0, 160));
    const intakeExport = await fetch(`${BASE}/api/claims/export`, { headers: { cookie: intake.cookie } });
    const intakeCsv = await intakeExport.text();
    const header = intakeCsv.split('\n')[0].split(',').map((h) => h.replace(/"/g, '').trim());
    const cellsOf = (line) => line.replace(/^"/, '').replace(/"$/, '').split('","');
    const reserveCol = header.indexOf('Reserve');
    const paidCol = header.indexOf('Paid');
    check('intake does not see the money in the export',
      reserveCol >= 0 && paidCol >= 0 &&
      intakeCsv.split('\n').slice(1).filter(Boolean).every((line) => {
        const cells = cellsOf(line);
        return cells[reserveCol] === '' && cells[paidCol] === '';
      }),
      intakeCsv.split('\n')[1]);

    // ---- two people, one claim --------------------------------------------
    console.log('\ntwo people, one claim');
    const a = await call(adjuster.cookie, 'GET', '/api/claims/26-0352');
    const b = await call(adjuster.cookie, 'GET', '/api/claims/26-0352');
    await call(adjuster.cookie, 'PATCH', '/api/claims/26-0352', { version: a.data.version, reserveCents: 222222 });
    const conflict = await call(adjuster.cookie, 'PATCH', '/api/claims/26-0352', { version: b.data.version, reserveCents: 333333 });
    check('the second person is told, not allowed to overwrite', conflict.status === 409, `got ${conflict.status}`);

    console.log(`\n${pass} passed, ${fail} failed`);
    if (fail) {
      console.log('\nwhat went wrong:');
      failures.forEach((f) => console.log('  - ' + f));
    }
  } finally {
    server.kill();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
