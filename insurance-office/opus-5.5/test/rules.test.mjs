// Faults that were found by trying to break it, so that they stay fixed. Each one happened once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const data = mkdtempSync(join(tmpdir(), 'harbor-rules-')), PORT = 30000 + process.pid % 9000, base = `http://127.0.0.1:${PORT}`;
let server;
const up = async (...more) => { server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'dist/server.mjs', '--port', String(PORT), '--data', data, ...more], { stdio: ['ignore', 'pipe', 'pipe'] }); await new Promise((ok, no) => { server.stdout.once('data', ok); server.once('exit', c => no(new Error(`server ended with ${c}`))); }); };
const down = () => new Promise(r => { server.removeAllListeners('exit'); server.once('exit', r); server.kill(); });
test.before(() => up('--fresh'));
test.after(async () => { await down(); rmSync(data, { recursive: true, force: true }); });
const as = async userId => { const r = await fetch(`${base}/api/session`, { method: 'POST', body: JSON.stringify({ userId }) }), cookie = r.headers.get('set-cookie').split(';')[0]; return async (method, path, body, headers = {}) => { const a = await fetch(base + path, { method, headers: { cookie, ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: a.status, body: await a.json() }; }; };
const pay = (w, id, amountCents, more = {}) => w('POST', `/api/claims/${id}/payments`, { amountCents, payee: 'Two Ladders Roofing', key: crypto.randomUUID(), ...more });
const claim = async (w, id) => (await w('GET', `/api/claims/${id}`)).body;
const patch = async (w, id, set) => w('PATCH', `/api/claims/${id}/full`, { version: (await claim(w, id)).version, ...set });

test('words that exist on every object are not codes, and nothing half done survives a restart', async () => {
  const kayla = await as('ksimms');
  for (const loss of ['constructor', 'toString', '__proto__', 'hasOwnProperty', null, 5, ['STM']]) assert.equal((await kayla('POST', '/api/claims', { policyId: 'HP-H-542297', loss, lossDate: '2026-12-01', what: 'x' })).status, 422, String(loss));
  await down(); await up();
  assert.equal((await (await as('hstrand'))('GET', '/api/report')).body.openClaims, 457);
});
test('a page that shows one person never acts as another', async () => {
  const curtis = await as('cbellamy');
  const r = await curtis('POST', '/api/claims/26-0049/payments', { amountCents: 2000000, payee: 'X', key: 'k' }, { 'x-user': 'gadeyemi' });
  assert.equal(r.status, 409); assert.equal(r.body.signedInAs, 'cbellamy');
  assert.equal((await claim(curtis, '26-0049')).paidCents, 0);
});
test('two people with the same claim open cannot both pay the bill', async () => {
  const [dell, marian] = [await as('dhutchins'), await as('moakes')];
  const full = (await dell('GET', '/api/claims/26-0186/full')).body, left = full.money.leftCents, seen = { payments: full.payments.map(p => p.id) };
  assert.equal((await pay(dell, '26-0186', left, { seen })).status, 200);
  const second = await pay(marian, '26-0186', left, { seen, sure: true });
  assert.equal(second.status, 409); assert.match(second.body.error, /Dell Hutchins paid \$408\.70/);
  assert.equal((await dell('GET', '/api/claims/26-0186/full')).body.money.leftCents, 0);
});
test('a second try with another amount says what the first one did', async () => {
  const grace = await as('gadeyemi'), key = 'retry', seen = { payments: [] };
  const first = await pay(grace, '26-0467', 40000, { key, seen });
  assert.equal(first.status, 200);
  const again = await pay(grace, '26-0467', 90000, { key, seen });
  assert.equal(again.status, 409); assert.match(again.body.error, /\$400\.00/);
  assert.equal((await pay(grace, '26-0467', 90000, { key })).body.id, first.body.id, 'the plain API: the same key is the same payment');
  assert.equal((await grace('POST', '/api/claims/26-0467/recoveries', { amountCents: 100, payee: 'County court', key })).status, 200);
  assert.equal((await claim(grace, '26-0467')).paidCents, 39900);
});
test('a claim that is denied is not paid, whatever the order things are done in', async () => {
  const [grace, curtis] = [await as('gadeyemi'), await as('cbellamy')], id = '26-0522';
  const w = (await pay(grace, id, 1100000)).body; assert.equal(w.status, 'waiting');
  assert.equal((await patch(curtis, id, { decision: 'deny', decisionWhy: 'no' })).status, 422);
  assert.equal((await patch(curtis, id, { lossDate: '1990-01-01' })).status, 422, 'the facts cannot take the cover away under a waiting payment');
  assert.equal((await curtis('POST', `/api/payments/${w.id}/approve`)).body.status, 'paid');
  assert.equal((await patch(curtis, id, { decision: 'deny', decisionWhy: 'no' })).status, 422, 'and not once it has gone out');
});
test('a closed claim stays closed until somebody opens it', async () => {
  const grace = await as('gadeyemi');
  for (const set of [{ decision: 'deny', decisionWhy: 'x' }, { estimateCents: 1 }, { reserveCents: 5 }, { what: 'x' }]) assert.equal((await patch(grace, '21-0004', set)).status, 422, JSON.stringify(set));
  assert.equal((await claim(grace, '21-0004')).status, 'closed');
  assert.equal((await patch(grace, '21-0004', { status: 'open' })).status, 200);
});
test('only a supervisor can turn "not covered" into "covered"', async () => {
  const [tom, marian] = [await as('tkowalczyk'), await as('moakes')];
  assert.equal((await patch(tom, '26-0081', { lossDate: '2026-04-24' })).status, 403);
  assert.equal((await patch(marian, '26-0081', { lossDate: '2026-04-24' })).status, 200);
  assert.equal((await claim(tom, '26-0081')).covered, true);
});
test('nothing that intake can ask for gives a payment away', async () => {
  const [kayla, dell, marian] = [await as('ksimms'), await as('dhutchins'), await as('moakes')], id = '26-0492';
  await patch(marian, id, { adjusterId: 'dhutchins' });
  await dell('POST', `/api/claims/${id}/notes`, { text: 'Talked to Curtis. Same story as the form.' });
  const see = async () => { const f = (await kayla('GET', `/api/claims/${id}/full`)).body, row = (await kayla('GET', '/api/rows/claims')).body.rows.find(r => r.id === id); const same = x => ({ ...x, version: 0, status: 0, last: 0, quiet: 0, overdue: 0 }); return JSON.stringify([same(f.row), same(row), { ...f.claim, version: 0, status: 0 }, f.money, f.payments, f.issues, f.notes, f.history.map(h => [h.field === 'status' ? '' : h.field, h.why])]); };
  const before = await see();
  await pay(dell, id, 123456);
  await dell('POST', `/api/claims/${id}/notes`, { text: 'Sent Acme Roofing 12,400' });
  const after = await see();
  assert.ok(after.replace(/,?\["",""\]/g, '') === before.replace(/,?\["",""\]/g, ''), 'what intake sees of the claim changed when money went out');
  for (const path of [`/api/claims/${id}/history`, '/api/search?q=two%20ladders', `/api/last-notes?ids=${id},26-0238`, '/api/news']) assert.doesNotMatch(JSON.stringify((await kayla('GET', path)).body), /amountCents|payment P|123456|1,234|12,400|10,538/i, path);
});
test('a payment counts in the month it went out, not the month it was entered', async () => {
  const marian = await as('moakes'), rows = async () => (await marian('GET', '/api/rows/payments')).body.rows;
  const p = (await rows()).find(x => x.status === 'waiting' && x.date < '2026-12-01');
  await marian('POST', `/api/payments/${p.id}/approve`);
  assert.equal((await rows()).find(x => x.id === p.id).outOn, '2026-12-02');
});
test('over a supervisor’s own limit it takes two, and the others can see it', async () => {
  const [marian, ruth, curtis] = [await as('moakes'), await as('rtanaka'), await as('cbellamy')], id = '26-0318';
  const p = (await pay(marian, id, 6000000)).body; assert.equal(p.status, 'waiting');
  assert.equal((await marian('POST', `/api/payments/${p.id}/approve`)).status, 422, 'nobody signs their own');
  assert.ok((await ruth('GET', '/api/rows/payments')).body.rows.some(x => x.id === p.id));
  assert.equal((await curtis('POST', `/api/payments/${p.id}/approve`)).body.status, 'waiting');
  assert.equal((await curtis('POST', `/api/payments/${p.id}/approve`)).status, 422, 'and nobody signs twice');
  assert.equal((await ruth('POST', `/api/payments/${p.id}/approve`)).body.status, 'paid');
});
test('"left a message" is not a first call, and a customer who is waiting is never lost', async () => {
  const [grace, kayla] = [await as('gadeyemi'), await as('ksimms')], id = '26-0373', row = async () => (await grace('GET', '/api/rows/claims')).body.rows.find(r => r.id === id);
  await grace('POST', `/api/claims/${id}/notes`, { text: 'Left a message for Sean. Will try again tomorrow.' });
  assert.equal((await row()).step.code, 'call'); assert.equal((await row()).followUp, '2026-12-03');
  await kayla('POST', `/api/claims/${id}/notes`, { text: 'Sean called.', waiting: true });
  const top = (await grace('GET', '/api/rows/claims')).body.rows.filter(r => r.adjusterId === 'gadeyemi' && r.status !== 'closed').sort((a, b) => b.step.urgency - a.step.urgency)[0];
  assert.equal(top.id, id, 'a customer who is waiting comes first'); assert.ok(top.asking); assert.match(top.step.why, /waiting for an answer since today/);
  await grace('POST', `/api/claims/${id}/notes`, { text: 'Talked to Sean. Canopy is in two halves.' });
  assert.equal((await row()).step.code, 'estimate'); assert.equal((await row()).asking, false, 'and is no longer waiting once the adjuster has written');
});
test('two payments that pass the limit together take a signature when the pages send them', async () => {
  const grace = await as('gadeyemi'), id = '26-0174';
  const a = (await pay(grace, id, 900000, { seen: { payments: [] } })).body; assert.equal(a.status, 'paid');
  assert.equal((await pay(grace, id, 988343, { seen: { payments: [a.id] } })).body.status, 'waiting');
});
test('a payment can be taken back for a minute, by whoever sent it, and the history keeps both', async () => {
  const [grace, curtis] = [await as('gadeyemi'), await as('cbellamy')], id = '26-0251', before = await claim(grace, id);
  const p = (await pay(grace, id, 50000, { fromReserve: true })).body;
  assert.equal((await claim(grace, id)).reserveCents, before.reserveCents - 50000);
  assert.equal((await curtis('POST', `/api/payments/${p.id}/take-back`)).status, 403);
  assert.equal((await grace('POST', `/api/payments/${p.id}/take-back`)).body.status, 'void');
  const after = await claim(grace, id);
  assert.equal(after.paidCents, before.paidCents); assert.equal(after.reserveCents, before.reserveCents);
  assert.deepEqual((await grace('GET', `/api/claims/${id}/history`)).body.filter(h => h.field === `payment ${p.id}`).map(h => [h.from, h.to]), [[null, 'paid'], ['paid', 'void']]);
  assert.equal((await (await as('jsantangelo'))('POST', '/api/payments/P30118/take-back')).status, 422, 'not one from 2021');
});
test('a new claim sent twice is one claim, across a restart too; so is a note', async () => {
  let kayla = await as('ksimms');
  const c = { policyId: 'HP-H-542297', loss: 'THF', lossDate: '2026-12-01', what: 'Shed door was open.', key: 'one' };
  const a = (await kayla('POST', '/api/claims', c)).body.claim.id;
  await down(); await up(); kayla = await as('ksimms');
  assert.equal((await kayla('POST', '/api/claims', c)).body.claim.id, a);
  for (let i = 0; i < 2; i++) await kayla('POST', `/api/claims/${a}/notes`, { text: 'Photos tomorrow.', key: 'n1' });
  assert.equal((await kayla('GET', `/api/claims/${a}/full`)).body.notes.length, 1);
});
test('a payment stopped and replaced by somebody else is news too', async () => {
  const [hector, curtis] = [await as('hmolina'), await as('cbellamy')], id = '26-0290', full = (await hector('GET', `/api/claims/${id}/full`)).body, seen = { payments: full.payments.map(p => p.id) };
  const held = full.payments.find(p => p.status === 'waiting');
  await curtis('POST', `/api/payments/${held.id}/stop`, { why: 'wrong roofer' });
  assert.equal((await pay(curtis, id, 1122650, { payee: 'Lantern Hill Roofing' })).body.status, 'paid');
  assert.equal((await pay(hector, id, 200000, { seen, sure: true })).status, 409);
});
test('whoever entered a payment decides whether it comes off the money set aside', async () => {
  const [shauna, curtis] = [await as('spickett'), await as('cbellamy')], id = '26-0045', before = (await claim(shauna, id)).reserveCents;
  const p = (await pay(shauna, id, 600000, { fromReserve: false })).body;
  await curtis('POST', `/api/payments/${p.id}/approve`, { fromReserve: true });
  assert.equal((await claim(shauna, id)).reserveCents, before);
});
test('a retry with something added since loses nothing', async () => {
  const kayla = await as('ksimms'), n = (text, key = 'r1') => kayla('POST', '/api/claims/26-0492/notes', { text, key });
  assert.equal((await n('Curtis called.')).status, 200);
  const again = await n('Curtis called. Wants the rental paid.'); assert.equal(again.status, 409); assert.ok(again.body.again);
});
test('a supervisor’s note does not take a claim nobody has off the list to hand on', async () => {
  const [ruth, kayla] = [await as('rtanaka'), await as('ksimms')];
  await ruth('POST', '/api/bulk/notes', { ids: ['26-0617', '26-0618'], text: 'Please call them today.' });
  const r = (await kayla('GET', '/api/rows/claims')).body.rows.find(x => x.id === '26-0617');
  assert.equal(r.status, 'new'); assert.equal(r.step.code, 'assign');
  assert.equal((await patch(kayla, '26-0617', { adjusterId: 'ohaddad' })).status, 200);
});
test('ordinary sentences are not promises, and a day somebody chose stays', async () => {
  const tom = await as('tkowalczyk'), id = '26-0267', when = async () => (await tom('GET', `/api/claims/${id}/full`)).body.claim.followUp;
  await patch(tom, id, { followUp: '2026-12-20' });
  await tom('POST', `/api/claims/${id}/notes`, { text: 'The shop dried the floor within two days of the storm. Will look again Friday.' });
  assert.equal(await when(), '2026-12-20');
  await patch(tom, id, { followUp: null });
  await tom('POST', `/api/claims/${id}/notes`, { text: 'The shop dried the floor within two days of the storm.' });
  assert.equal(await when(), null);
});
test('two people who change another person on the claim do not undo each other', async () => {
  const [grace, kayla] = [await as('gadeyemi'), await as('ksimms')], url = '/api/claims/26-0049/parties';
  const p = (await grace('POST', url, { name: 'Sam Ostrow', what: 'Harmed person', phone: '555-1', email: '', note: 'We paid them $4,200' })).body.parties[0];
  assert.equal((await kayla('GET', '/api/claims/26-0049/full')).body.parties[0].note, '', 'and intake does not read about money there');
  assert.equal((await grace('POST', url, { id: p.id, phone: '555-2', was: { phone: '555-1' } })).status, 200);
  assert.equal((await kayla('POST', url, { id: p.id, email: 'sam@post.example', was: { email: '' } })).status, 200);
  assert.equal((await kayla('POST', url, { id: p.id, phone: '555-3', was: { phone: '555-1' } })).status, 409);
  const now = (await grace('GET', '/api/claims/26-0049/full')).body.parties[0]; assert.deepEqual([now.phone, now.email], ['555-2', 'sam@post.example']);
});
test('a policy counts from its first day to its last', async () => {
  const kayla = await as('ksimms'), p = { product: 'BOAT', office: 'Harbor', insured: '12 ft skiff', covers: ['SNK', 'SNK', 'constructor'], limitCents: 500000, deductibleCents: 50000, premiumCents: 20000 }, active = async () => (await kayla('GET', '/api/rows/customers')).body.rows.find(c => c.id === 'C10012').active;
  const n = await active();
  assert.equal((await kayla('POST', '/api/customers/C10012/policies', { ...p, start: '2026-11-01' })).status, 422, 'not in the past');
  const made = (await kayla('POST', '/api/customers/C10012/policies', { ...p, start: '2027-01-01' })).body; assert.deepEqual(made.covers, ['SNK']);
  assert.equal(await active(), n, 'one that starts next year is not active yet');
  assert.equal((await kayla('POST', `/api/policies/${made.id}/end`, { end: '2026-12-20', why: 'sold it' })).status, 422, 'nor can it end before it starts');
});
test('a second portal beside a running one works on data of its own and harms nothing', async () => {
  const before = (await (await as('hstrand'))('GET', '/api/report')).body, taken = spawn(process.execPath, ['dist/server.mjs', '--port', String(PORT), '--data', data, '--fresh'], { stdio: 'ignore' });
  assert.equal(await new Promise(r => taken.once('exit', r)), 1, 'on a taken port it ends, and has touched nothing');
  const other = spawn(process.execPath, ['dist/server.mjs', '--port', String(PORT + 1), '--data', data, '--fresh', '--today', '2026-12-09'], { stdio: ['ignore', 'pipe', 'ignore'] }); await new Promise(r => other.stdout.once('data', r));
  const r = await fetch(`http://127.0.0.1:${PORT + 1}/api/session`, { method: 'POST', body: '{"userId":"gadeyemi"}' }), cookie = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await (await fetch(`http://127.0.0.1:${PORT + 1}/api/claims/26-0049/payments`, { method: 'POST', headers: { cookie }, body: '{"amountCents":100,"payee":"X","key":"1"}' })).json()).status, 'paid');
  other.kill(); await new Promise(x => other.once('exit', x));
  assert.deepEqual((await (await as('hstrand'))('GET', '/api/report')).body, before); assert.equal((await (await as('hstrand'))('GET', '/api/history/check')).body.ok, true);
});
test('a folder it may not write to ends the portal with a sentence, not a page without names', { skip: process.getuid?.() === 0 }, async () => {
  const dir = join(data, 'locked'); mkdirSync(dir, { mode: 0o555 });
  const x = spawn(process.execPath, ['dist/server.mjs', '--port', String(PORT + 2), '--data', dir], { stdio: ['ignore', 'ignore', 'pipe'] }); let said = ''; x.stderr.on('data', b => { said += b; });
  assert.equal(await new Promise(r => x.once('close', r)), 1); assert.match(said, /cannot use .*locked/);
});
test('the sum on the page of a payment is what had gone out by then', async () => {
  const helen = await as('hstrand'), full = (await helen('GET', '/api/claims/26-0147/full')).body, paid = full.payments.filter(x => x.status === 'paid'), sums = [];
  for (const x of paid) sums.push((await helen('GET', `/api/payments/${x.id}`)).body.untilCents);
  const total = paid.reduce((a, x) => a + x.amountCents, 0);
  assert.ok(paid.length > 0); assert.equal(Math.max(...sums), total); assert.equal(new Set(sums).size, paid.length);
});
test('a name with a street is found however the street is written', async () => {
  const kayla = await as('ksimms');
  for (const q of ['jessup mill', 'jessup mill st', 'jessup mill street', 'jessup 47 windmill', 'jessup boat', 'the jessup with the boat', 'herrera county road 14', 'county road 14', 'county rd 14', 'herrera county rd 14', '1381 orchard street']) assert.ok((await kayla('GET', `/api/search?q=${encodeURIComponent(q)}`)).body[/boat/.test(q) ? 'policies' : 'customers'].length, q);
});
test('a name with a year or a number is that person, not somebody else’s policy', async () => {
  const kayla = await as('ksimms'), find = async q => (await kayla('GET', `/api/search?q=${encodeURIComponent(q)}`)).body;
  const r = await find('sean finnegan 1962'); assert.equal(r.policies.length, 0); assert.equal(r.customers[0].name, 'Sean Finnegan');
  const p = await find('jessup 7949'); assert.deepEqual(p.policies.map(x => x.id), ['HP-C-457949']);
  assert.ok((await find('7949')).policies.some(x => x.id === 'HP-C-457949')); assert.equal((await find('HP-C-457949')).policies[0].id, 'HP-C-457949');
});
test('whoever writes the note says whether the customer was reached', async () => {
  const grace = await as('gadeyemi'), id = '26-0503', step = async () => (await grace('GET', '/api/rows/claims')).body.rows.find(r => r.id === id).step.code;
  await grace('POST', `/api/claims/${id}/notes`, { text: 'Filed the paperwork. Will look at this after lunch.', reached: false }); assert.equal(await step(), 'call');
  await grace('POST', `/api/claims/${id}/notes`, { text: 'All settled on the phone.', reached: true }); assert.equal(await step(), 'estimate');
});
test('a decision counts as something happening; handing on does not, nor does the plain API', async () => {
  const [bea, ruth] = [await as('bwhitlock'), await as('rtanaka')], rows = async () => (await bea('GET', '/api/rows/claims')).body.rows, old = (await rows()).filter(r => r.adjusterId === 'bwhitlock' && r.overdue && r.covered);
  const [a, b] = old, over = async () => (await bea('GET', '/api/report')).body.overdueClaims, n = await over(), get = async id => (await rows()).find(r => r.id === id);
  await bea('PATCH', `/api/claims/${a.id}`, { version: a.version, reserveCents: 12300 }); assert.equal((await get(a.id)).quiet, a.quiet); assert.equal(await over(), n);
  await patch(ruth, b.id, { adjusterId: 'ohaddad' }); assert.equal((await get(b.id)).quiet, b.quiet);
  await patch(bea, a.id, { estimateCents: 500000 }); assert.equal((await get(a.id)).quiet, 0); assert.equal(await over(), n - 2);
});
test('a refused payment is the first thing its adjuster sees, until they deal with it', async () => {
  const [rob, curtis] = [await as('rlindqvist'), await as('cbellamy')], top = async () => (await rob('GET', '/api/rows/claims')).body.rows.filter(r => r.adjusterId === 'rlindqvist' && r.status !== 'closed').sort((a, b) => b.step.urgency - a.step.urgency)[0];
  const p = (await curtis('GET', '/api/rows/payments')).body.rows.find(x => x.status === 'waiting' && x.enteredBy === 'rlindqvist');
  await curtis('POST', `/api/payments/${p.id}/stop`, { why: 'Invoice is for another address' });
  const t = await top(); assert.equal(t.id, p.claimId); assert.match(t.step.label, /refused/); assert.match(t.step.why, /Refused by Curtis Bellamy: Invoice is for another address/);
  await rob('POST', `/api/claims/${p.claimId}/notes`, { text: 'Asked the roofer for a new invoice.' });
  assert.notEqual((await top()).id, p.claimId);
});
test('adding somebody who may be there already asks first', async () => {
  const kayla = await as('ksimms'), n = { name: 'Aaron Nunez', born: 1984, phone: '(555) 271-3741', email: '', address: '1054 Landing Rd', town: 'Tannery Point' };
  const a = await kayla('POST', '/api/customers', n); assert.equal(a.status, 422); assert.equal(a.body.customerId, 'C10006'); assert.ok(a.body.ask);
  assert.equal((await kayla('POST', '/api/customers', { ...n, sure: true })).status, 200);
});
test('a customer who is waiting stays first until their adjuster writes, whatever else happens', async () => {
  const [lorna, ruth, kayla] = [await as('lmccrae'), await as('rtanaka'), await as('ksimms')], mine = async () => (await lorna('GET', '/api/rows/claims')).body.rows.filter(r => r.adjusterId === 'lmccrae' && r.status !== 'closed').sort((a, b) => b.step.urgency - a.step.urgency);
  const c = (await mine()).find(r => r.covered && r.leftCents > 100000 && r.step.code === 'pay'), id = c.id;
  await patch(lorna, id, { followUp: '2026-12-18' });
  await kayla('POST', `/api/claims/${id}/notes`, { text: 'They called again.', waiting: true });
  const is = async () => { const r = (await mine())[0]; assert.equal(r.id, id); assert.ok(r.asking); assert.equal(r.followUp, '2026-12-18', 'and the diary keeps its day'); };
  await is();
  await ruth('POST', `/api/claims/${id}/notes`, { text: 'Please call them today.' }); await is();
  await patch(lorna, id, { followUp: '2026-12-18', reserveCents: 777700 }); await is();
  assert.equal((await pay(lorna, id, 600000)).body.status, 'waiting'); await is();
  await lorna('POST', `/api/claims/${id}/notes`, { text: 'Told them it is waiting for a signature.' });
  assert.equal((await mine()).find(r => r.id === id).asking, false);
});
test('a supervisor’s reminder is neither a call nor a try', async () => {
  const [omar, ruth] = [await as('ohaddad'), await as('rtanaka')], r = async () => (await omar('GET', '/api/rows/claims')).body.rows.find(x => x.id === '26-0617');
  const before = await r(); assert.equal(before.step.code, 'call');
  await ruth('POST', '/api/claims/26-0617/notes', { text: 'Please call them today.' });
  const after = await r(); assert.equal(after.status, 'new'); assert.equal(after.step.label, before.step.label); assert.ok(after.step.urgency >= before.step.urgency - 1);
});
test('taking back undoes exactly what the payment did', async () => {
  const [bea, ruth] = [await as('bwhitlock'), await as('rtanaka')], rows = (await bea('GET', '/api/rows/claims')).body.rows, get = async id => (await bea('GET', `/api/claims/${id}/full`)).body.claim;
  const open = rows.filter(r => r.adjusterId === 'bwhitlock' && r.covered && r.status === 'open' && !r.decision && r.leftCents > 200000 && !r.paidCents), [x, y] = open;
  const p = (await pay(bea, x.id, 10000, { seen: { payments: [] }, decide: true, fromReserve: true })).body; assert.equal((await get(x.id)).decision, 'pay');
  await bea('POST', `/api/payments/${p.id}/take-back`);
  const c = await get(x.id); assert.equal(c.decision, null); assert.equal(c.status, 'open'); assert.equal(c.reserveCents, x.reserveCents);
  await patch(bea, y.id, { reserveCents: 100000 });
  const a = (await pay(bea, y.id, 80000, { fromReserve: true })).body; await pay(bea, y.id, 50000, { fromReserve: true }); assert.equal((await get(y.id)).reserveCents, 0);
  await bea('POST', `/api/payments/${a.id}/take-back`); assert.equal((await get(y.id)).reserveCents, 50000, 'what the other payment wanted comes off it');
  const back = (await bea('POST', `/api/claims/${y.id}/recoveries`, { amountCents: 50000, payee: 'County court', key: 'b' })).body;
  assert.equal((await bea('POST', `/api/payments/${back.id}/take-back`)).status, 422, 'money that came back is not taken back');
  void ruth;
});
test('any supervisor who may sign a payment may refuse it', async () => {
  const [marian, curtis, ruth] = [await as('moakes'), await as('cbellamy'), await as('rtanaka')];
  const p = (await pay(marian, '26-0238', 5500000)).body; assert.equal(p.status, 'waiting');
  assert.equal((await curtis('POST', `/api/payments/${p.id}/approve`)).body.status, 'waiting');
  assert.equal((await ruth('POST', `/api/payments/${p.id}/stop`, { why: 'No invoice' })).body.status, 'void');
});
test('what comes back unchanged changes nothing', async () => {
  const [grace, kayla] = [await as('gadeyemi'), await as('ksimms')];
  const closed = await claim(grace, '21-0001'); assert.equal((await grace('PATCH', '/api/claims/21-0004/full', { version: (await claim(grace, '21-0004')).version, decision: 'pay' })).status, 200); void closed;
  await patch(grace, '26-0467', { decision: 'pay', decisionWhy: 'Third party at fault.' }); await patch(grace, '26-0467', { decision: 'pay' });
  assert.equal((await grace('GET', '/api/claims/26-0467/full')).body.claim.decisionWhy, 'Third party at fault.');
  const n = await claim(kayla, '26-0609'); assert.equal((await kayla('PATCH', '/api/claims/26-0609', { ...n, adjusterId: 'hmolina' })).body.adjusterId, 'hmolina');
  assert.equal((await kayla('PATCH', '/api/claims/26-0621', { version: 1, reserveCents: (await claim(kayla, '26-0621')).reserveCents })).status, 403);
});
test('text is kept whole or refused, never cut', async () => {
  const grace = await as('gadeyemi');
  assert.equal((await patch(grace, '26-0339', { status: 'closed', why: 'x'.repeat(501) })).status, 422);
  assert.equal((await grace('POST', '/api/claims/26-0339/notes', { text: 'Half an emoji \ud83d here.' })).status, 200);
});
test('names with a hyphen, a full stop or an apostrophe are found as people write them', async () => {
  const kayla = await as('ksimms');
  for (const q of ['Mei-Ling Thornhill', 'mei ling thorn', 'St. Pierre', 'st pierre claire', 'Louis Sheridan Jr.', "O'Brien", 'obrien', '+1 (555) 613-8081']) assert.ok((await kayla('GET', `/api/search?q=${encodeURIComponent(q)}`)).body.customers.length, q);
});
test('the plain API pays and leaves the claim and its version alone', async () => {
  const grace = await as('gadeyemi'), id = '26-0363', c = await claim(grace, id); // its day in the diary has come and gone
  assert.equal((await pay(grace, id, 10000)).body.status, 'paid');
  assert.equal((await grace('PATCH', `/api/claims/${id}`, { version: c.version, reserveCents: 400000 })).status, 200);
});
test('a colleague’s note does not count as reaching the customer', async () => {
  const [annika, dell, priya] = [await as('avoss'), await as('dhutchins'), await as('praman')], step = async (w, id) => (await w('GET', '/api/rows/claims')).body.rows.find(r => r.id === id).step.code, c = (await priya('GET', '/api/rows/claims')).body.rows.find(r => r.adjusterId === 'praman' && r.step.code === 'call');
  await dell('POST', `/api/claims/${c.id}/notes`, { text: 'Nobody has called them yet.' }); assert.equal(await step(priya, c.id), 'call');
  await priya('POST', '/api/bulk/notes', { ids: [c.id], text: 'Storm letter sent to everybody on the lake road.' }); assert.equal(await step(priya, c.id), 'call'); void annika;
});
test('undo, when more than one payment stands on a claim', async () => {
  const [shauna, curtis] = [await as('spickett'), await as('cbellamy')], get = async id => (await shauna('GET', `/api/claims/${id}/full`)).body.claim;
  const x = (await shauna('GET', '/api/rows/claims')).body.rows.filter(r => r.adjusterId === 'spickett' && r.covered && r.status === 'open' && !r.paidCents && r.leftCents > 300000)[0];
  await patch(shauna, x.id, { reserveCents: 400000 });
  const ps = []; for (let i = 0; i < 2; i++) ps.push((await pay(shauna, x.id, 300000, { hold: true, fromReserve: true, payee: `Shop ${i}`, seen: { payments: ps.map(p => p.id) }, sure: true, decide: true })).body);
  await curtis('POST', '/api/bulk/approve', { ids: ps.map(p => p.id) }); assert.equal((await get(x.id)).reserveCents, 0);
  for (const p of ps) await curtis('POST', `/api/payments/${p.id}/take-back`);
  assert.equal((await get(x.id)).reserveCents, 400000); assert.equal((await get(x.id)).decision, 'pay', 'two payments are still waiting on it');
});
test('a refusal ends with the decision not to pay, and stopping one’s own work is not a refusal', async () => {
  const [hector, curtis, shauna] = [await as('hmolina'), await as('cbellamy'), await as('spickett')], full = async id => (await curtis('GET', `/api/claims/${id}/full`)).body;
  const w = (await curtis('GET', '/api/rows/payments')).body.rows.filter(p => p.status === 'waiting' && p.enteredBy === 'hmolina' && !p.firstSignedBy), [a, b] = w;
  await curtis('POST', `/api/payments/${a.id}/stop`, { why: 'no' }); assert.ok((await full(a.claimId)).claim.refused);
  if (!(await full(a.claimId)).money.paidCents) { await patch(hector, a.claimId, { decision: 'deny', decisionWhy: 'Withdrawn.' }); assert.equal((await full(a.claimId)).claim.refused, null); }
  if (b) { await patch(curtis, b.claimId, { adjusterId: 'spickett' }); await shauna('POST', `/api/payments/${b.id}/stop`, { why: 'wrong' }); const c = await full(b.claimId); assert.equal(c.claim.refused, null); assert.match(c.payments.find(p => p.id === b.id).why, /^Stopped by Shauna/); }
});
test('the history still checks out after all of that', async () => {
  const r = (await (await as('hstrand'))('GET', '/api/history/check')).body;
  assert.equal(r.ok, true, r.brokenAt); assert.ok(r.rows > 105); assert.ok(r.notes > 9592);
});
test('the whole claim sent back with one thing different is that one change', async () => {
  const grace = await as('gadeyemi'), c = await claim(grace, '26-0444');
  const r = await grace('PATCH', '/api/claims/26-0444', { ...c, reserveCents: c.reserveCents + 5000 });
  assert.equal(r.status, 200); assert.equal(r.body.reserveCents, c.reserveCents + 5000);
  assert.equal((await grace('PATCH', '/api/claims/26-0444', { ...r.body, status: 'closed' })).body.status, 'closed');
});
