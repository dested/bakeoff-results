#!/usr/bin/env node
'use strict';
/**
 * Self-test for server/index.js.
 *
 *   node server/selftest.js
 *
 * Starts the real server on a port the system picks, talks to it over HTTP,
 * prints one PASS/FAIL line per check and exits non-zero if anything failed.
 * The adjuster bot runs at real speed (about 15 seconds in all). HP_PACE in
 * the environment is passed on to the server; below 0.3 the timing checks
 * stop meaning much, so the test refuses to go faster than that.
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { buildWorld } = require('../shared/world.js');

const SERVER = path.join(__dirname, 'index.js');
const PACE = (() => {
  const v = parseFloat(process.env.HP_PACE);
  return Number.isFinite(v) && v >= 0.3 ? v : 1;
})();
const ASSIGN_MS = 2500 * PACE;
const FIRST_MS = 6000 * PACE;
const REPLY_MS = 3500 * PACE;
const RUN = Date.now().toString(36);

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const PNG_1PX =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const JPEG_BYTES = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('selftest-jpeg-' + RUN)]);
const JPEG = 'data:image/jpeg;base64,' + JPEG_BYTES.toString('base64');

/* ------------------------------------------------------------------ */
/* reporting                                                           */
/* ------------------------------------------------------------------ */

let passed = 0;
let failed = 0;
function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log('PASS  ' + name);
  } else {
    failed += 1;
    console.log('FAIL  ' + name + (detail !== undefined ? '\n        got: ' + show(detail) : ''));
  }
  return Boolean(ok);
}
function show(v) {
  let s;
  try {
    s = typeof v === 'string' ? v : JSON.stringify(v);
  } catch (_) {
    s = String(v);
  }
  if (s === undefined) s = 'undefined';
  return s.length > 600 ? s.slice(0, 600) + '…' : s;
}
function same(name, got, want) {
  const a = JSON.stringify(got);
  const b = JSON.stringify(want);
  return check(name, a === b, a === b ? undefined : 'got ' + show(got) + ' but wanted ' + show(want));
}
/** a duration that should be `want` ms: timers never fire early, and may be a little late */
function about(name, got, want, late) {
  const max = want + (late || 600);
  return check(
    name + ' (' + Math.round(got) + ' ms, expected about ' + Math.round(want) + ')',
    got >= want - 40 && got <= max,
  );
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ms = (iso) => Date.parse(iso);

/* ------------------------------------------------------------------ */
/* a small HTTP client and a way to start the server                   */
/* ------------------------------------------------------------------ */

const agent = new http.Agent({ keepAlive: false, maxSockets: 256 });

function request(port, method, urlPath, opts) {
  const o = opts || {};
  return new Promise((resolve, reject) => {
    const headers = Object.assign({}, o.headers);
    let payload = null;
    if (o.json !== undefined) {
      payload = Buffer.from(JSON.stringify(o.json));
      headers['Content-Type'] = 'application/json';
    } else if (o.body !== undefined) {
      payload = Buffer.isBuffer(o.body) ? o.body : Buffer.from(String(o.body));
    }
    if (payload) headers['Content-Length'] = payload.length;
    if (o.install) headers['X-Install'] = o.install;
    const began = Date.now();
    const req = http.request({ host: '127.0.0.1', port, method, path: urlPath, headers, agent }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const body = Buffer.concat(chunks);
        const text = body.toString('utf8');
        let json;
        try {
          json = JSON.parse(text);
        } catch (_) {
          json = undefined;
        }
        resolve({ status: res.statusCode, headers: res.headers, body, text, json, ms: Date.now() - began });
      });
      res.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(60000, () => req.destroy(new Error('no answer within 60 s: ' + method + ' ' + urlPath)));
    req.end(payload || undefined);
  });
}

const children = [];
function startServer(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER, '--port', '0'].concat(args), {
      env: Object.assign({}, process.env, { HP_PACE: String(PACE), HP_LOG: '' }),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(child);
    const info = { child, port: 0, stdout: '', stderr: '', exited: false };
    const timer = setTimeout(() => reject(new Error('the server did not say it was listening within 10 s')), 10000);
    child.stdout.on('data', (d) => {
      info.stdout += d;
      const m = /listening on http:\/\/0\.0\.0\.0:(\d+)/.exec(info.stdout);
      if (m && !info.port) {
        info.port = Number(m[1]);
        clearTimeout(timer);
        resolve(info);
      }
    });
    child.stderr.on('data', (d) => {
      info.stderr += d;
    });
    child.on('exit', (code) => {
      info.exited = true;
      info.exitCode = code;
      clearTimeout(timer);
      if (!info.port) reject(new Error('the server stopped before listening (exit ' + code + '): ' + info.stderr));
    });
    child.on('error', reject);
  });
}

/* ------------------------------------------------------------------ */
/* checks that need no server: shared/world.js                         */
/* ------------------------------------------------------------------ */

function localParts(iso) {
  const d = new Date(iso);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()];
}
function ascending(list) {
  for (let i = 1; i < list.length; i++) if (ms(list[i].at) < ms(list[i - 1].at)) return false;
  return true;
}

function testWorld() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'shared', 'world.js'), 'utf8');
  check(
    'world.js: no Node APIs (no require, process, Buffer, __dirname)',
    !/\brequire\s*\(|\bprocess\.|\bBuffer\b|__dirname|__filename/.test(src),
  );

  const now = new Date(2026, 11, 17, 9, 30, 0);
  const w = buildWorld(now);
  same('world: JSON-pure (survives a round trip unchanged)', JSON.parse(JSON.stringify(w)), w);
  same('world: company', w.company, {
    name: 'Harbor & Pine Mutual',
    tagline: 'On Tamarack Lake since 1953',
    claimsPhone: '(218) 555-0142',
    roadsidePhone: '(218) 555-0177',
    officePhone: '(218) 555-0100',
    officeAddress: '212 Harbor Street, Tamarack Harbor, MN 56470',
    officeHours: 'Weekdays 8 to 5, Saturday 9 to noon',
    companyCode: '41953',
  });
  same('world: customer', w.customer, {
    id: 'cust-june',
    firstName: 'June',
    lastName: 'Halvorsen',
    memberSince: 2009,
    phone: '(218) 555-0163',
    email: 'june.halvorsen@example.com',
    address: { line1: '14 Loon Hollow Road', city: 'Tamarack Harbor', state: 'MN', zip: '56470' },
  });
  same('world: three policies, home / auto / boat', w.policies.map((p) => [p.id, p.number, p.label, p.itemName, p.monthly]), [
    ['home', 'H-2044180', 'Home', '14 Loon Hollow Road', 128.4],
    ['auto', 'A-1183022', 'Car', '2019 Subaru Outback', 96.2],
    ['boat', 'B-0312761', 'Boat', 'Second Wind', 22.5],
  ]);
  check(
    'world: 17 Dec 2026 → policies effective 2026-12-01, expire 2027-12-01',
    w.policies.every((p) => p.effective === '2026-12-01' && p.expires === '2027-12-01' && p.insured[0] === 'June Halvorsen'),
    w.policies.map((p) => [p.effective, p.expires]),
  );
  same('world: 10 Dec → effective 1 Nov (the 1st must be 10 days back)', buildWorld(new Date(2026, 11, 10, 12)).policies[0].effective, '2026-11-01');
  same('world: 11 Dec → effective 1 Dec', buildWorld(new Date(2026, 11, 11, 0, 5)).policies[0].effective, '2026-12-01');
  same('world: 5 Jan 2027 → effective 1 Dec 2026', buildWorld(new Date(2027, 0, 5, 12)).policies[0].effective, '2026-12-01');
  same('world: car and boat details', [w.policies[1].vehicle, w.policies[2].vessel], [
    { year: 2019, make: 'Subaru', model: 'Outback Premium', color: 'Green', vin: '4S4BSANC5K3301746', plate: 'HPN 417', plateState: 'MN' },
    { year: 2016, make: 'Lund', model: '1650 Rebel XL', name: 'Second Wind', registration: 'MN 4417 HP', hullId: 'LBBX1650A616', motor: 'Mercury 60 hp' },
  ]);

  const [a, b] = w.claims;
  same('world: claims newest first', w.claims.map((c) => c.id), ['HP-26-01187', 'HP-25-00642']);
  same('world: kitchen claim happened 9 days ago at 6:40, filed 7:05', [localParts(a.when), localParts(a.filedAt)], [
    [2026, 12, 8, 6, 40],
    [2026, 12, 8, 7, 5],
  ]);
  same('world: kitchen claim state', [a.policyId, a.status, a.waitingOn, a.deductible, a.adjuster.name, 'payout' in a, a.safe, a.others], [
    'home', 'reviewing', 'you', 1500, 'Priya Nair', false, 'ok', { none: true },
  ]);
  same('world: kitchen claim ask', [a.ask.id, a.ask.kind, a.ask.title, localParts(a.ask.askedAt)], [
    'ask-invoice', 'photo', "Send a photo of the plumber's invoice", [2026, 12, 15, 10, 15],
  ]);
  same('world: kitchen claim timeline', a.timeline.map((t) => t.title), [
    'You reported it',
    'Drying crew sent',
    'Priya Nair took your claim',
    'Priya visited and looked at the ceiling',
    'Repair estimate received',
    "Priya asked you for the plumber's invoice",
  ]);
  check('world: kitchen claim timeline and messages run oldest first', ascending(a.timeline) && ascending(a.messages));
  same('world: kitchen claim messages are from', a.messages.map((m) => m.from), ['company', 'adjuster', 'you', 'adjuster', 'you', 'adjuster']);
  check('world: Priya names the real weekday of her visit (Thursday)', /kitchen on Thursday morning\. Does 10 work\?$/.test(a.messages[1].text), a.messages[1].text);
  same('world: kitchen claim photos', [a.photos, a.messages[4].photos], [
    [{ id: 'seed-ceiling-1', url: '/api/photos/seed-ceiling-1' }, { id: 'seed-ceiling-2', url: '/api/photos/seed-ceiling-2' }],
    [{ id: 'seed-ceiling-1', url: '/api/photos/seed-ceiling-1' }, { id: 'seed-ceiling-2', url: '/api/photos/seed-ceiling-2' }],
  ]);
  same('world: hail claim', [b.policyId, b.status, b.waitingOn, b.deductible, b.adjuster.name, b.note, localParts(b.when), b.statusLine, b.nextLine], [
    'boat', 'paid', 'nobody', 500, 'Tom Bergstrom', '', [2025, 7, 28, 16, 30],
    'Paid. $1,840 went to your bank account on August 14, 2025.',
    'Nothing more to do. This claim is closed.',
  ]);
  same('world: hail claim payout', [b.payout.amount, b.payout.estimate, b.payout.method, localParts(b.payout.paidOn).slice(0, 3)], [
    1840, 2340, 'Bank account ending 2204', [2025, 8, 14],
  ]);
  check(
    'world: hail claim has 5 timeline entries, 2 or 3 messages, 1 photo, all oldest first',
    b.timeline.length === 5 && b.messages.length >= 2 && b.messages.length <= 3 && b.photos.length === 1 && b.photos[0].id === 'seed-boat-1' && ascending(b.timeline) && ascending(b.messages),
  );

  const bill = w.bill;
  same('world: bill', [bill.id, bill.label, bill.amountDue, bill.dueDate, bill.lastAmount, bill.status, bill.nextBillDate, 'paid' in bill], [
    'bill-2026-12', 'December bill', 247.1, '2026-12-23', 229.85, 'due', '2027-01-23', false,
  ]);
  same('world: bill lines', bill.lines, [
    { policyId: 'home', label: 'Home · 14 Loon Hollow Road', amount: 128.4, lastAmount: 116.9 },
    { policyId: 'auto', label: 'Car · 2019 Subaru Outback', amount: 96.2, lastAmount: 90.45 },
    { policyId: 'boat', label: 'Boat · Second Wind', amount: 22.5, lastAmount: 22.5 },
  ]);
  const cents = (n) => Math.round(n * 100);
  check(
    'world: the lines add up to the bill, and each change is this month minus last',
    cents(bill.lines.reduce((s, l) => s + l.amount, 0)) === cents(bill.amountDue) &&
      cents(bill.lines.reduce((s, l) => s + l.lastAmount, 0)) === cents(bill.lastAmount) &&
      bill.changes.every((c, i) => c.policyId === bill.lines[i].policyId && cents(c.delta) === cents(bill.lines[i].amount - bill.lines[i].lastAmount)),
  );
  same('world: bill changes', bill.changes.map((c) => [c.policyId, c.delta, c.why.slice(0, 24)]), [
    ['home', 11.5, 'It now costs more to reb'],
    ['auto', 5.75, 'Car repairs cost more ac'],
    ['boat', 0, 'No change.'],
  ]);
  same('world: ways to pay', bill.methods, [
    { id: 'card-4417', kind: 'card', label: 'Visa ending 4417', detail: 'Card on file', isDefault: true },
    { id: 'bank-2204', kind: 'bank', label: 'Checking ending 2204', detail: 'Tamarack Community Credit Union', isDefault: false },
  ]);
  same('world: three earlier payments, newest first, on the 23rd', bill.history.map((p) => [localParts(p.date).slice(0, 3), p.amount, p.method, /^HP-PAY-\d{6}$/.test(p.confirmation)]), [
    [[2026, 11, 23], 229.85, 'Visa ending 4417', true],
    [[2026, 10, 23], 229.85, 'Visa ending 4417', true],
    [[2026, 9, 23], 229.85, 'Visa ending 4417', true],
  ]);
  const jan = buildWorld(new Date(2027, 0, 25, 8)).bill;
  same('world: due on the 31st → next bill and history land on the last day of short months', [jan.dueDate, jan.id, jan.label, jan.nextBillDate, jan.history.map((p) => localParts(p.date).slice(1, 3))], [
    '2027-01-31', 'bill-2027-01', 'January bill', '2027-02-28', [[12, 31], [11, 30], [10, 31]],
  ]);

  const one = buildWorld(now);
  const two = buildWorld(now);
  one.claims[0].messages.push({});
  one.bill.methods[0].isDefault = false;
  one.claims[1].adjuster.name = 'x';
  check(
    'world: every call returns a fresh copy',
    two.claims[0].messages.length === 6 && two.bill.methods[0].isDefault === true && two.claims[1].adjuster.name === 'Tom Bergstrom',
  );
  check('world: buildWorld() with no argument uses today', Math.abs(ms(buildWorld().serverTime) - Date.now()) < 5000);
}

/* ------------------------------------------------------------------ */
/* the API                                                             */
/* ------------------------------------------------------------------ */

let PORT = 0;
const api = (method, urlPath, opts) => request(PORT, method, urlPath, opts);
const me = async (install) => (await api('GET', '/api/me', { install })).json;

/** Poll /api/me until `test(claim)` is true. → { claim, seenAt } (seenAt null on timeout) */
async function waitFor(install, claimId, test, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const snap = await me(install);
    const claim = snap && snap.claims ? snap.claims.find((c) => c.id === claimId) : undefined;
    if (claim && test(claim)) return { claim, seenAt: Date.now() };
    if (Date.now() > deadline) return { claim, seenAt: null };
    await sleep(40);
  }
}

function claimBody(extra) {
  return Object.assign(
    {
      clientId: 'c-' + RUN + '-' + Math.random().toString(36).slice(2),
      policyId: 'auto',
      title: 'Hit a deer',
      what: 'I hit a deer',
      where: 'County Road 12, two miles north of Tamarack Harbor',
      when: new Date().toISOString(),
      note: '',
      safe: 'ok',
      others: { none: true },
      photos: [],
      writtenAt: new Date().toISOString(),
    },
    extra,
  );
}

async function testBasics() {
  const health = await api('GET', '/api/health');
  check('GET /api/health → { ok: true, time }', health.status === 200 && health.json.ok === true && Math.abs(ms(health.json.time) - Date.now()) < 5000, health.text);
  check('API answers carry Cache-Control: no-store and Access-Control-Allow-Origin: *', health.headers['cache-control'] === 'no-store' && health.headers['access-control-allow-origin'] === '*', health.headers);

  const pre = await api('OPTIONS', '/api/claims', {
    headers: { Origin: 'http://localhost:8081', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,x-install' },
  });
  check(
    'OPTIONS → 204 with the CORS headers',
    pre.status === 204 &&
      pre.headers['access-control-allow-origin'] === '*' &&
      pre.headers['access-control-allow-headers'] === 'Content-Type, X-Install' &&
      pre.headers['access-control-allow-methods'] === 'GET,POST,OPTIONS' &&
      pre.body.length === 0,
    [pre.status, pre.headers],
  );

  const r = await api('GET', '/api/me', { install: 'basics-' + RUN });
  const snap = r.json;
  check('GET /api/me → a Snapshot with serverTime = now', r.status === 200 && Math.abs(ms(snap.serverTime) - Date.now()) < 5000 && r.headers['cache-control'] === 'no-store');
  const fresh = buildWorld(new Date());
  same('GET /api/me matches shared/world.js for today', [snap.company, snap.customer, snap.policies, snap.claims, snap.bill], [fresh.company, fresh.customer, fresh.policies, fresh.claims, fresh.bill]);
  const due = new Date();
  due.setDate(due.getDate() + 6);
  same('bill is due 6 days from today', snap.bill.dueDate, due.getFullYear() + '-' + String(due.getMonth() + 1).padStart(2, '0') + '-' + String(due.getDate()).padStart(2, '0'));
  const again = await me('basics-' + RUN);
  same('GET /api/me is steady: nothing but serverTime moves between two reads', [again.claims, again.bill], [snap.claims, snap.bill]);

  const empty = await api('GET', '/api/claims');
  check('GET /api/claims → an array, empty before anything has arrived (seeded claims are not in it)', empty.status === 200 && Array.isArray(empty.json) && empty.json.length === 0, empty.text);

  for (const id of ['seed-ceiling-1', 'seed-ceiling-2', 'seed-boat-1']) {
    const p = await api('GET', '/api/photos/' + id);
    check(
      'GET /api/photos/' + id + ' → an 800x600 SVG drawing',
      p.status === 200 && p.headers['content-type'] === 'image/svg+xml' && /^<svg [^>]*viewBox="0 0 800 600"/.test(p.text) && /max-age=\d+/.test(p.headers['cache-control']) && Number(p.headers['content-length']) === p.body.length,
      [p.status, p.headers['content-type'], p.headers['cache-control']],
    );
  }
  const nophoto = await api('GET', '/api/photos/nope-' + RUN);
  check('GET /api/photos/<unknown> → 404', nophoto.status === 404 && nophoto.json.ok === false);
}

/** The very first claim of this server's life: number, shape, photos, the arrivals list. */
async function testFirstClaim() {
  const install = 'first-' + RUN;
  const written = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const svgPhoto = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#B8442A"/></svg>');
  const body = claimBody({
    policyId: 'boat',
    title: 'Boat hit the dock',
    what: '  The boat hit the dock in the wind  ',
    where: 'At the dock,\n14 Loon Hollow Road',
    when: 'Tonight, around 9',
    note: 'Bow is dented — "Second Wind" took a knock. ½ the rail is loose.',
    coords: { lat: 46.9, lon: -94.6 },
    photos: [
      { id: 'p1-' + RUN, dataUrl: PNG_1PX },
      { id: 'p2-' + RUN, dataUrl: JPEG },
      { id: 'p3-' + RUN, dataUrl: svgPhoto },
    ],
    writtenAt: written,
  });
  const r = await api('POST', '/api/claims', { install, json: body });
  const c = r.json && r.json.claim;
  if (!check('POST /api/claims → 200 { ok, duplicate: false, claim }', r.status === 200 && r.json.ok === true && r.json.duplicate === false && Boolean(c), r.text)) return;
  const yy = String(new Date().getFullYear() % 100).padStart(2, '0');
  same('first claim number is HP-' + yy + '-01874', c.id, 'HP-' + yy + '-01874');
  check('POST /api/claims takes about 350 ms (' + r.ms + ' ms)', r.ms >= 330 && r.ms < 1500);
  same('claim keeps what / where / when / note exactly as sent', [c.what, c.where, c.when, c.note, c.title, c.policyId, c.clientId], [body.what, body.where, body.when, body.note, body.title, 'boat', body.clientId]);
  same('new claim starts as received, waiting on us', [c.status, c.waitingOn, 'ask' in c, 'adjuster' in c, 'payout' in c], ['received', 'us', false, false, false]);
  check('statusLine says when it arrived', /^We have your claim\. It arrived at \d{1,2}:\d\d (am|pm)\.$/.test(c.statusLine), c.statusLine);
  same('nextLine', c.nextLine, 'An adjuster will pick it up in the next few minutes and message you here.');
  same('timeline: reported, then received', c.timeline.map((t) => t.title), ['You reported it', 'Harbor & Pine received it']);
  check(
    'written 5 minutes before it arrived → "You reported it" is stamped with writtenAt and says so',
    c.timeline[0].at === written && c.filedAt === written && /^Written on your phone at \d{1,2}:\d\d (am|pm)\. It reached us at \d{1,2}:\d\d (am|pm)\.$/.test(c.timeline[0].detail || '') && Math.abs(ms(c.timeline[1].at) - Date.now()) < 5000,
    c.timeline,
  );
  same('one message, from the company, naming the claim number', c.messages.map((m) => [m.from, m.name, m.text, m.photos]), [
    ['company', 'Harbor & Pine', 'We have your claim, number ' + c.id + ". You don't need to do anything else right now. An adjuster will message you here shortly.", []],
  ]);
  same('photos keep the ids the phone gave them', c.photos, [1, 2, 3].map((n) => ({ id: 'p' + n + '-' + RUN, url: '/api/photos/p' + n + '-' + RUN })));

  const png = await api('GET', c.photos[0].url);
  check('uploaded PNG comes back byte for byte, as image/png, cacheable for a long time', png.status === 200 && png.headers['content-type'] === 'image/png' && png.body.equals(Buffer.from(PNG_1PX.split(',')[1], 'base64')) && /max-age=31536000/.test(png.headers['cache-control']), [png.status, png.headers]);
  const jpg = await api('GET', c.photos[1].url);
  check('uploaded JPEG comes back byte for byte, as image/jpeg', jpg.headers['content-type'] === 'image/jpeg' && jpg.body.equals(JPEG_BYTES));
  const svg = await api('GET', c.photos[2].url);
  check('uploaded SVG (a data URL that is not base64) comes back as image/svg+xml', svg.headers['content-type'] === 'image/svg+xml' && svg.text.startsWith('<svg '), [svg.headers['content-type'], svg.text.slice(0, 40)]);

  const list = await api('GET', '/api/claims');
  same('GET /api/claims → the one ArrivedClaim, word for word', list.json.map((row) => Object.assign({}, row, { receivedAt: 'x' })), [
    { id: c.id, clientId: body.clientId, what: body.what, where: body.where, when: body.when, note: body.note, policyId: 'boat', title: body.title, photos: 3, writtenAt: written, receivedAt: 'x', install },
  ]);
  check('ArrivedClaim.receivedAt is when it arrived', list.json.length === 1 && Math.abs(ms(list.json[0].receivedAt) - Date.now()) < 5000);

  const snap = await me(install);
  same('GET /api/me lists the new claim first', snap.claims.map((x) => x.id), [c.id, 'HP-26-01187', 'HP-25-00642']);
  const other = await me('someone-else-' + RUN);
  same('another install does not see it (each install has its own sandbox)', other.claims.map((x) => x.id), ['HP-26-01187', 'HP-25-00642']);
}

async function testBadInput() {
  const install = 'bad-' + RUN;
  const before = (await api('GET', '/api/claims')).json.length;
  const noId = await api('POST', '/api/claims', { install, json: { what: 'no client id' } });
  check('POST /api/claims without clientId → 400', noId.status === 400 && noId.json.ok === false, noId.text);
  const emptyId = await api('POST', '/api/claims', { install, json: { clientId: '   ', what: 'x' } });
  check('POST /api/claims with a blank clientId → 400', emptyId.status === 400 && emptyId.json.ok === false, emptyId.text);
  const notJson = await api('POST', '/api/claims', { install, body: '{"clientId": "oops', headers: { 'Content-Type': 'application/json' } });
  check('POST /api/claims with broken JSON → 400, still JSON', notJson.status === 400 && notJson.json && notJson.json.ok === false, notJson.text);
  const arr = await api('POST', '/api/claims', { install, body: '[1,2,3]', headers: { 'Content-Type': 'application/json' } });
  check('POST /api/claims with a JSON array → 400', arr.status === 400 && arr.json.ok === false, arr.text);
  const big = await api('POST', '/api/claims', { install, body: Buffer.alloc(41 * 1024 * 1024, 0x20), headers: { 'Content-Type': 'application/json' } });
  check('POST /api/claims with a 41 MB body → 413, still JSON', big.status === 413 && big.json && big.json.ok === false, [big.status, big.text.slice(0, 200)]);
  const fat = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(6 * 1024 * 1024, 7)]).toString('base64');
  const roomy = await api('POST', '/api/claims', { install, json: claimBody({ photos: [{ id: 'fat-' + RUN, dataUrl: fat }] }) });
  const fatBack = roomy.json && roomy.json.claim ? await api('GET', roomy.json.claim.photos[0].url) : { body: Buffer.alloc(0) };
  check('a claim with a 6 MB photo is fine', roomy.status === 200 && fatBack.body.length === 3 + 6 * 1024 * 1024, [roomy.status, fatBack.body.length]);

  const none = await api('POST', '/api/claims/HP-00-00000/messages', { install, json: { clientId: 'm-x', text: 'hello', photos: [] } });
  check('message to an unknown claim → 404 { ok: false }', none.status === 404 && none.json.ok === false, none.text);
  const noMsgId = await api('POST', '/api/claims/HP-26-01187/messages', { install, json: { text: 'hello' } });
  check('message without clientId → 400', noMsgId.status === 400 && noMsgId.json.ok === false, noMsgId.text);
  const lost = await api('GET', '/api/nothing-here');
  check('unknown /api path → 404 as JSON', lost.status === 404 && lost.json && lost.json.ok === false, lost.text);
  const wrong = await api('GET', '/api/pay');
  check('GET /api/pay → 405 as JSON', wrong.status === 405 && wrong.json && wrong.json.ok === false, wrong.text);
  const odd = await api('GET', '/api/photos/%E0%A4%A');
  check('a photo address that cannot be decoded → 404, no crash', odd.status === 404, odd.status);
  const after = (await api('GET', '/api/claims')).json.length;
  same('none of the refused requests made a claim', after - before, 1);

  const minimal = await api('POST', '/api/claims', { install, json: { clientId: 'min-' + RUN } });
  const c = minimal.json && minimal.json.claim;
  check(
    'a claim with only a clientId is accepted with the defaults',
    minimal.status === 200 && c && c.policyId === 'other' && c.safe === 'unknown' && JSON.stringify(c.others) === '{"none":true}' && c.photos.length === 0 && c.what === '' && c.where === '' && c.when === '' && c.note === '' && typeof c.title === 'string' && c.title.length > 0 && Math.abs(ms(c.filedAt) - Date.now()) < 5000 && !c.timeline[0].detail,
    minimal.text,
  );
  const titled = await api('POST', '/api/claims', { install, json: { clientId: 'min2-' + RUN, what: 'A tree fell on the shed' } });
  same('title defaults to what', titled.json.claim.title, 'A tree fell on the shed');
}

async function testExactlyOnce() {
  const install = 'once-' + RUN;
  const body = claimBody({ what: 'Backed into a post', title: 'Backed into a post', photos: [{ id: 'once-photo-' + RUN, dataUrl: PNG_1PX }] });
  const racers = await Promise.all([1, 2, 3, 4, 5].map(() => api('POST', '/api/claims', { install, json: body })));
  const ids = new Set(racers.map((r) => r.json.claim.id));
  check('five copies of one claim sent at the same moment: all 200, one claim', racers.every((r) => r.status === 200 && r.json.ok) && ids.size === 1, racers.map((r) => [r.status, r.json.claim && r.json.claim.id]));
  same('…exactly one of the five answers says duplicate: false', racers.filter((r) => r.json.duplicate === false).length, 1);
  const id = racers[0].json.claim.id;

  const later = await api('POST', '/api/claims', { install, json: body });
  check('sending it again later → same claim, duplicate: true', later.status === 200 && later.json.duplicate === true && later.json.claim.id === id, later.text);
  const elsewhere = await api('POST', '/api/claims', { install: 'once-other-' + RUN, json: body });
  check('sending it from another install → still the same claim, duplicate: true', elsewhere.json.duplicate === true && elsewhere.json.claim.id === id, elsewhere.text);
  same('…and nothing was made in that other install', (await me('once-other-' + RUN)).claims.length, 2);

  const rows = (await api('GET', '/api/claims')).json.filter((row) => row.clientId === body.clientId);
  same('GET /api/claims shows it arrived exactly once', rows.map((row) => [row.id, row.install, row.photos]), [[id, install, 1]]);
  same('GET /api/me holds it exactly once', (await me(install)).claims.filter((c) => c.clientId === body.clientId).length, 1);

  // Let the whole adjuster script run, then make sure it ran once.
  const done = await waitFor(install, id, (c) => Boolean(c.ask), FIRST_MS + 4000);
  await sleep(600);
  const c = (await me(install)).claims.find((x) => x.id === id);
  check(
    'the adjuster script ran once: one "took your claim", one first message, one question',
    Boolean(done.seenAt) && c.timeline.filter((t) => /took your claim$/.test(t.title)).length === 1 && c.messages.filter((m) => m.from === 'adjuster').length === 1 && c.messages.length === 2 && c.timeline.length === 4,
    { timeline: c.timeline.map((t) => t.title), messages: c.messages.map((m) => m.from) },
  );
  const allIds = (await api('GET', '/api/claims')).json.map((row) => row.id);
  check('every claim number is different and shaped HP-yy-nnnnn', new Set(allIds).size === allIds.length && allIds.every((x) => /^HP-\d\d-\d{5}$/.test(x)), allIds);
}

/**
 * One new claim, start to finish: received → assigned at 2.5 s → first
 * question at 6 s → June answers → reply 3.5 s later.
 */
async function botScenario(tag, s) {
  const install = 'bot-' + tag + '-' + RUN;
  const body = claimBody(s.body);
  const sentAt = Date.now();
  const r = await api('POST', '/api/claims', { install, json: body });
  if (!check(tag + ': claim filed', r.status === 200 && r.json.ok && r.json.duplicate === false, r.text)) return;
  const id = r.json.claim.id;
  const arrivedAt = ms(r.json.claim.timeline[1].at);
  same(tag + ': on arrival it is "received", nobody assigned, nothing asked', [r.json.claim.status, r.json.claim.waitingOn, 'adjuster' in r.json.claim, 'ask' in r.json.claim], ['received', 'us', false, false]);

  // +2.5 s: assigned
  const assigned = await waitFor(install, id, (c) => c.status !== 'received', ASSIGN_MS + 4000);
  let c = assigned.claim;
  if (!check(tag + ': an adjuster takes the claim', Boolean(assigned.seenAt), c)) return;
  const took = c.timeline.find((t) => t.title === s.adjuster + ' took your claim');
  same(tag + ': assigned to ' + s.adjuster, [c.status, c.adjuster && c.adjuster.name, c.statusLine, c.nextLine, c.waitingOn, Boolean(took)], [
    'assigned', s.adjuster, s.adjuster + ' has your claim.', s.first + ' is reading your report now and will message you here.', 'us', true,
  ]);
  same(tag + ': adjuster details', c.adjuster, s.adjuster === 'Tom Bergstrom'
    ? { name: 'Tom Bergstrom', firstName: 'Tom', phone: '(218) 555-0142', hours: 'On call this week, day and night' }
    : { name: 'Priya Nair', firstName: 'Priya', phone: '(218) 555-0142', hours: 'Weekdays 8 to 5' });
  if (took) about(tag + ': assigned 2.5 s after arrival', ms(took.at) - arrivedAt, ASSIGN_MS);
  about(tag + ': …and the phone could see it then', assigned.seenAt - sentAt, ASSIGN_MS, 1000);

  // +6 s: first message and the question
  const asked = await waitFor(install, id, (x) => Boolean(x.ask), FIRST_MS - ASSIGN_MS + 4000);
  c = asked.claim;
  if (!check(tag + ': the adjuster asks a question', Boolean(asked.seenAt), c)) return;
  const opening = c.messages[c.messages.length - 1];
  same(tag + ': first message', [opening.from, opening.name, opening.text], ['adjuster', s.adjuster, s.opening]);
  same(tag + ': now reviewing, waiting on June', [c.status, c.waitingOn, c.statusLine], ['reviewing', 'you', s.first + ' has a question for you.']);
  check(tag + ': nextLine says what happens after she answers', typeof c.nextLine === 'string' && /^Once you answer, /.test(c.nextLine), c.nextLine);
  same(tag + ': the ask', [c.ask.kind, c.ask.quickReplies, c.ask.title, c.ask.detail, c.ask.askedAt === opening.at, typeof c.ask.id], ['reply', s.quickReplies, s.askTitle, s.askDetail, true, 'string']);
  same(tag + ': deductible', c.deductible, s.deductible);
  about(tag + ': first message 6 s after arrival', ms(opening.at) - arrivedAt, FIRST_MS);
  about(tag + ': …and the phone could see it then', asked.seenAt - sentAt, FIRST_MS, 1000);

  // June answers
  const reply = { clientId: 'm-' + tag + '-' + RUN, text: s.reply, photos: [], askId: c.ask.id };
  const sent = await api('POST', '/api/claims/' + encodeURIComponent(id) + '/messages', { install, json: reply });
  const mine = sent.json && sent.json.message;
  if (!check(tag + ': answer accepted → { ok: true, message }', sent.status === 200 && sent.json.ok === true && mine && mine.from === 'you' && mine.name === 'You' && mine.text === s.reply && mine.clientId === reply.clientId && Array.isArray(mine.photos), sent.text)) return;
  c = (await me(install)).claims.find((x) => x.id === id);
  same(tag + ': the question is cleared at once and the claim waits on us', ['ask' in c, c.waitingOn, c.messages[c.messages.length - 1].id], [false, 'us', mine.id]);

  // +3.5 s: the adjuster replies
  const answered = await waitFor(install, id, (x) => x.messages[x.messages.length - 1].from === 'adjuster', REPLY_MS + 4000);
  c = answered.claim;
  if (!check(tag + ': the adjuster replies', Boolean(answered.seenAt), c && c.messages.map((m) => m.from))) return;
  const last = c.messages[c.messages.length - 1];
  same(tag + ': reply', last.text, s.replyText);
  same(tag + ': status after the reply', [c.statusLine, c.nextLine, c.waitingOn, 'ask' in c, c.status], [s.statusLine, s.nextLine, 'us', false, 'reviewing']);
  if (s.timeline) {
    const t = c.timeline[c.timeline.length - 1];
    same(tag + ': timeline', [t.title, t.detail], s.timeline);
  }
  about(tag + ': reply 3.5 s after her message', ms(last.at) - ms(mine.at), REPLY_MS);
  check(tag + ': timeline and messages run oldest first, ids all different', ascending(c.timeline) && ascending(c.messages) && new Set(c.messages.map((m) => m.id)).size === c.messages.length && new Set(c.timeline.map((t) => t.id)).size === c.timeline.length);
}

const TOM = 'June, this is Tom Bergstrom at Harbor & Pine. ';
const PRIYA = 'June, this is Priya Nair at Harbor & Pine. ';
const CAR_ASK = {
  adjuster: 'Tom Bergstrom',
  first: 'Tom',
  quickReplies: ['Yes, it drives', 'No, it needs a tow'],
  askTitle: 'Tell Tom if the car is safe to drive',
  askDetail: "If it isn't, he will send a tow truck. The tow is covered.",
};
const TOW = {
  replyText: "A tow truck is on its way: Lakeside Towing, about 25 minutes. The tow is covered, so you pay nothing for it. If you are close to the road, wait in the car with your seat belt on. I'll call you at 9 tomorrow morning about the repair.",
  statusLine: 'A tow truck is on its way. About 25 minutes.',
  nextLine: 'Tom will call you at 9 tomorrow morning about the repair.',
  timeline: ['Tow truck sent', 'Lakeside Towing, about 25 minutes. Covered.'],
};
const DRIVES = {
  replyText: "Good. Drive home slowly, and stay off the highway if a headlight is out. I'll call you at 9 tomorrow morning to book the repair at a shop you choose. Nothing more is needed from you for now.",
  statusLine: 'Tom has what he needs for now.',
  nextLine: 'Tom will call you at 9 tomorrow morning to book the repair.',
};

const SCENARIOS = {
  'car-deer': Object.assign({}, CAR_ASK, TOW, {
    body: { policyId: 'auto', what: 'I hit a deer', title: 'Hit a deer', photos: [{ id: 'deer-1-' + RUN, dataUrl: PNG_1PX }, { id: 'deer-2-' + RUN, dataUrl: JPEG }] },
    opening: TOM + "I have your report and your photos. I'm glad no one is hurt. Hitting a deer is covered. You pay the first $250 and we pay the rest. One question: is the car safe to drive?",
    deductible: 250,
    reply: 'No, it needs a tow',
  }),
  'car-crash-hurt': Object.assign({}, CAR_ASK, DRIVES, {
    body: { policyId: 'auto', what: 'Another car ran into me at the lights', title: 'Hit at the lights', safe: 'hurt', others: { none: false, otherDriver: true, police: true, details: 'Plate MN 221 KLD' } },
    opening: TOM + "I'm sorry someone is hurt. If you haven't called 911 yet, do that first. I'll be here. I have your report. Damage to your car from a crash is covered. You pay the first $500 and we pay the rest. One question: is the car safe to drive?",
    deductible: 500,
    reply: 'Yes, it drives',
  }),
  'car-glass': Object.assign({}, CAR_ASK, TOW, {
    body: { policyId: 'auto', what: 'A stone cracked the windshield', title: 'Cracked windshield', photos: [{ id: 'glass-1-' + RUN, dataUrl: PNG_1PX }] },
    opening: TOM + "I have your report and your photo. I'm glad no one is hurt. Glass is covered and you pay nothing for it. One question: is the car safe to drive?",
    deductible: 0,
    reply: 'I can\u2019t see through it well enough', // a phone's curly apostrophe
  }),
  boat: {
    body: { policyId: 'boat', what: 'The boat came off its lift in the storm', title: 'Boat off the lift' },
    adjuster: 'Tom Bergstrom',
    first: 'Tom',
    opening: TOM + 'I have your report. One question first: is the boat secure where it is, out of the water or tied up safely?',
    quickReplies: ["Yes, it's secure", 'No, it needs moving'],
    askTitle: 'Tell Tom if the boat is secure',
    askDetail: "If it isn't, he will send someone to move it. Moving it to safety is covered.",
    deductible: 500,
    reply: "Yes, it's secure",
    replyText: "Good. Leave it where it is and don't run the motor. I'll call you at 9 tomorrow morning to plan the repair. Nothing more is needed from you for now.",
    statusLine: 'Tom has what he needs for now.',
    nextLine: 'Tom will call you at 9 tomorrow morning to plan the repair.',
  },
  'home-help': {
    body: { policyId: 'home', what: 'A pipe burst in the basement', title: 'Burst pipe in the basement' },
    adjuster: 'Priya Nair',
    first: 'Priya',
    opening: PRIYA + "I have your report. If water is still coming in, or the house isn't safe to sleep in tonight, I can send Northshore Restoration right now. Emergency work to stop more damage is covered. Is the house safe to stay in tonight?",
    quickReplies: ["Yes, we're fine tonight", 'No, we need help now'],
    askTitle: 'Tell Priya if the house is safe to stay in tonight',
    askDetail: "If it isn't, she will send Northshore Restoration right away. Emergency work is covered.",
    deductible: 1500,
    reply: 'No, we need help now',
    replyText: "Northshore Restoration is on the way, about 40 minutes. Turn the water off at the main if you can do it safely. I'll come by tomorrow morning.",
    statusLine: 'Northshore Restoration is on its way. About 40 minutes.',
    nextLine: 'Priya will come by tomorrow morning.',
    timeline: ['Emergency crew sent', 'Northshore Restoration, about 40 minutes. Covered.'],
  },
  'home-fine': {
    body: { policyId: 'home', what: 'Wind took shingles off the garage roof', title: 'Shingles off the garage' },
    adjuster: 'Priya Nair',
    first: 'Priya',
    opening: PRIYA + "I have your report. If water is still coming in, or the house isn't safe to sleep in tonight, I can send Northshore Restoration right now. Emergency work to stop more damage is covered. Is the house safe to stay in tonight?",
    quickReplies: ["Yes, we're fine tonight", 'No, we need help now'],
    askTitle: 'Tell Priya if the house is safe to stay in tonight',
    askDetail: "If it isn't, she will send Northshore Restoration right away. Emergency work is covered.",
    deductible: 1500,
    reply: "Yes, we're fine tonight",
    replyText: "Good. Keep any damaged things for now and take photos if you can. I'll come by tomorrow morning. Is 10 all right?",
    statusLine: 'Priya has what she needs for now.',
    nextLine: 'Priya will come by tomorrow morning, around 10.',
  },
  other: {
    body: { policyId: 'other', what: 'My bicycle was stolen from the porch', title: 'Stolen bicycle' },
    adjuster: 'Priya Nair',
    first: 'Priya',
    opening: PRIYA + "I have your report. I'd like to call you to go through it. Is this a good number: (218) 555-0163?",
    quickReplies: ['Yes, call me', 'Message me here instead'],
    askTitle: 'Tell Priya how to reach you',
    askDetail: 'She would like to go through your report with you, by phone or here in messages.',
    deductible: undefined,
    reply: 'Yes, call me',
    replyText: "Good. I'll call you on (218) 555-0163 at 9 tomorrow morning. It takes about ten minutes. Nothing more is needed from you for now.",
    statusLine: 'Priya has what she needs for now.',
    nextLine: 'Priya will call you at 9 tomorrow morning on (218) 555-0163.',
  },
};

/** The seeded kitchen claim: Priya wants a photo of the plumber's invoice. */
async function testInvoice() {
  const install = 'invoice-' + RUN;
  const url = '/api/claims/HP-26-01187/messages';
  const find = async () => (await me(install)).claims.find((c) => c.id === 'HP-26-01187');
  const start = await find();
  const count = start.messages.length;

  // Words but no photo, sent three times over: one message, one reminder, still asked.
  const words = { clientId: 'inv-words-' + RUN, text: 'I will look for it tonight.', photos: [], askId: 'ask-invoice' };
  const [w1, w2] = await Promise.all([api('POST', url, { install, json: words }), api('POST', url, { install, json: words })]);
  const w3 = await api('POST', url, { install, json: words });
  check('invoice: a message sent three times over is one message (same id back each time)', [w1, w2, w3].every((r) => r.status === 200 && r.json.ok) && w1.json.message.id === w2.json.message.id && w2.json.message.id === w3.json.message.id, [w1.text, w2.text, w3.text]);
  let c = await find();
  same('invoice: words without a photo leave the ask open', [c.ask && c.ask.id, c.waitingOn, c.messages.length - count], ['ask-invoice', 'you', 1]);
  const reminded = await waitFor(install, 'HP-26-01187', (x) => x.messages[x.messages.length - 1].from === 'adjuster', REPLY_MS + 4000);
  c = reminded.claim;
  const reminder = c.messages[c.messages.length - 1];
  same('invoice: Priya asks again for the photo', [reminder.name, reminder.text], ['Priya Nair', "Thanks, June. I still need the photo of the plumber's invoice when you have a moment. The paper copy is fine, just lay it flat."]);
  about('invoice: reminder 3.5 s after the message', ms(reminder.at) - ms(w1.json.message.at), REPLY_MS);
  await sleep(500);
  c = await find();
  same('invoice: …and she said it once, not three times', [c.messages.length - count, c.ask && c.ask.id, c.statusLine], [2, 'ask-invoice', start.statusLine]);

  // Now the photo.
  const withPhoto = { clientId: 'inv-photo-' + RUN, text: 'Here it is.', photos: [{ id: 'invoice-' + RUN, dataUrl: JPEG }], askId: 'ask-invoice' };
  const p1 = await api('POST', url, { install, json: withPhoto });
  check('invoice: photo message accepted, with its photo', p1.status === 200 && p1.json.message.photos.length === 1 && p1.json.message.photos[0].url === '/api/photos/invoice-' + RUN, p1.text);
  const by = (() => {
    const d = new Date();
    let left = 2;
    while (left > 0) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0 && d.getDay() !== 6) left -= 1;
    }
    return WEEKDAYS[d.getDay()];
  })();
  c = await find();
  same('invoice: the photo clears the ask at once', ['ask' in c, c.waitingOn, c.status, c.statusLine, c.nextLine, c.timeline[c.timeline.length - 1].title], [
    false, 'us', 'reviewing',
    'Priya has everything she needs. She is checking the repair estimate.',
    "You'll hear from her by " + by + '. Then $4,980 goes to your bank account.',
    "You sent the plumber's invoice",
  ]);
  same('invoice: the photo joins the claim’s photos', c.photos.map((p) => p.id), ['seed-ceiling-1', 'seed-ceiling-2', 'invoice-' + RUN]);
  const p2 = await api('POST', url, { install, json: withPhoto });
  same('invoice: sending the photo message again returns the same message', p2.json.message.id, p1.json.message.id);
  const thanked = await waitFor(install, 'HP-26-01187', (x) => x.messages[x.messages.length - 1].from === 'adjuster' && x.messages.length - count >= 4, REPLY_MS + 4000);
  c = thanked.claim;
  const thanks = c.messages[c.messages.length - 1];
  same('invoice: Priya confirms and repeats the honest note', thanks.text, "Got it, June. That is the one I needed, thank you. I'll approve Kessler's estimate by " + by + ". $6,480 for the repair, less your $1,500, so $4,980 goes to your bank account. One honest note: the plumber's own bill isn't covered. Fixing the pipe that failed is yours to pay; the damage it did is ours.");
  about('invoice: her answer 3.5 s after the photo', ms(thanks.at) - ms(p1.json.message.at), REPLY_MS);
  await sleep(500);
  c = await find();
  same('invoice: one photo on the claim, one thank-you, one timeline entry, despite the repeat', [c.photos.length, c.messages.length - count, c.timeline.filter((t) => t.title === "You sent the plumber's invoice").length, 'payout' in c], [3, 4, 1, false]);

  // With nothing being asked any more, a message gets the holding reply.
  const more = await api('POST', url, { install, json: { clientId: 'inv-more-' + RUN, text: 'Thank you Priya.', photos: [] } });
  const held = await waitFor(install, 'HP-26-01187', (x) => x.messages.length - count >= 6, REPLY_MS + 4000);
  const holding = held.claim.messages[held.claim.messages.length - 1];
  same('no open ask: the adjuster sends the holding reply', [holding.from, holding.name, holding.text], ['adjuster', 'Priya Nair', "Thanks, June. I've read your message and added it to the claim. I'll answer properly within the working day, sooner if it's urgent. You can always call me on (218) 555-0142."]);
  about('no open ask: holding reply 3.5 s after the message', ms(holding.at) - ms(more.json.message.at), REPLY_MS);
}

/** Messages where there is no question open: the paid claim, and a claim nobody has picked up yet. */
async function testOtherMessages() {
  const install = 'misc-' + RUN;
  const paid = await api('POST', '/api/claims/HP-25-00642/messages', { install, json: { clientId: 'paid-' + RUN, text: 'Is this one really finished?', photos: [] } });
  const filed = await api('POST', '/api/claims', { install, json: claimBody({ policyId: 'home', what: 'Hail broke a window', title: 'Broken window' }) });
  const id = filed.json.claim.id;
  const early = await api('POST', '/api/claims/' + id + '/messages', { install, json: { clientId: 'early-' + RUN, text: 'One more thing: the glass is all over the porch.', photos: [] } });
  check('a message to a claim nobody has picked up yet is accepted', early.status === 200 && early.json.ok === true, early.text);

  const tom = await waitFor(install, 'HP-25-00642', (c) => c.messages[c.messages.length - 1].from === 'adjuster' && c.messages[c.messages.length - 1].id !== 'msg-00642-3', REPLY_MS + 4000);
  const last = tom.claim.messages[tom.claim.messages.length - 1];
  same('paid claim: Tom sends the holding reply and the claim stays paid', [last.name, last.text, tom.claim.status, tom.claim.waitingOn], ['Tom Bergstrom', "Thanks, June. I've read your message and added it to the claim. I'll answer properly within the working day, sooner if it's urgent. You can always call me on (218) 555-0142.", 'paid', 'nobody']);
  about('paid claim: holding reply 3.5 s after the message', ms(last.at) - ms(paid.json.message.at), REPLY_MS);

  const co = await waitFor(install, id, (c) => c.messages.some((m) => m.from === 'company' && /^Thanks, June\./.test(m.text)), REPLY_MS + 4000);
  const fromCo = co.claim ? co.claim.messages.find((m) => m.from === 'company' && /^Thanks, June\./.test(m.text)) : null;
  check('before an adjuster is assigned, the company itself answers', Boolean(fromCo) && fromCo.name === 'Harbor & Pine' && /Your adjuster will answer properly within the working day/.test(fromCo.text), co.claim && co.claim.messages);
  const asked = await waitFor(install, id, (c) => Boolean(c.ask), FIRST_MS + 4000);
  check('…and the adjuster still arrives and asks the first question', Boolean(asked.seenAt) && asked.claim.adjuster.name === 'Priya Nair');

  // A photo with no words is not an answer to "is the house safe?"
  const pic = await api('POST', '/api/claims/' + id + '/messages', { install, json: { clientId: 'pic-' + RUN, text: '', photos: [{ id: 'window-' + RUN, dataUrl: PNG_1PX }] } });
  const again = await waitFor(install, id, (c) => /I still need your answer/.test(c.messages[c.messages.length - 1].text), REPLY_MS + 4000);
  check('a photo with no words keeps the question open, and the adjuster asks again', pic.status === 200 && Boolean(again.seenAt) && Boolean(again.claim.ask) && again.claim.waitingOn === 'you' && again.claim.photos.some((p) => p.id === 'window-' + RUN), again.claim && again.claim.messages.slice(-1));
}

function dueWords(bill) {
  const [y, m, d] = bill.dueDate.split('-').map(Number);
  const due = new Date(y, m - 1, d);
  return WEEKDAYS[due.getDay()] + ', ' + MONTHS[due.getMonth()] + ' ' + due.getDate();
}

async function testPayments() {
  const A = 'pay-a-' + RUN;
  const B = 'pay-b-' + RUN;
  const C = 'pay-c-' + RUN;
  const billA = (await me(A)).bill;
  const billC = (await me(C)).bill;
  const due = dueWords(billA);
  const future = (() => {
    const d = new Date();
    return String(d.getMonth() + 1).padStart(2, '0') + '/' + String((d.getFullYear() + 2) % 100).padStart(2, '0');
  })();
  const thisMonth = (() => {
    const d = new Date();
    return String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getFullYear() % 100).padStart(2, '0');
  })();
  const pay = (install, body) => api('POST', '/api/pay', { install, json: Object.assign({ clientId: 'pay-' + Math.random().toString(36).slice(2), billId: billA.id }, body) });
  const card = (number, exp, zip) => ({ methodId: 'new-card', newCard: { number, exp: exp || future, zip: zip || '56470' } });

  // Everything that must not charge, all at once.
  const [declined, short, long, expired, zip, bounced, unknown, garbage] = await Promise.all([
    pay(A, { methodId: 'card-4417' }),
    pay(C, card('4242 4242 4242')),
    pay(C, card('4242 4242 4242 4242 4242')),
    pay(C, card('4242 4242 4242 4242', '01/24')),
    pay(C, card('4242 4242 4242 4242', future, '5647')),
    pay(C, card('4000-0000-0000-0002')),
    pay(C, { methodId: 'gift-card' }),
    api('POST', '/api/pay', { install: C, body: 'not json', headers: { 'Content-Type': 'application/json' } }),
  ]);
  same('pay with the Visa ending 4417 → 402 declined, calm words, due date named', [declined.status, declined.json], [402, {
    ok: false,
    code: 'declined',
    message: 'Your bank did not approve the Visa ending 4417. Nothing was charged. Your insurance has not changed, and this bill is not due until ' + due + '.',
    charged: false,
  }]);
  check('POST /api/pay takes about 1.2 s (' + declined.ms + ' ms)', declined.ms >= 1150 && declined.ms < 3000);
  same('new card, number too short → 402 invalid', [short.status, short.json], [402, { ok: false, code: 'invalid', message: 'The card number looks too short. Nothing was charged.', charged: false }]);
  same('new card, number too long → 402 invalid', [long.status, long.json], [402, { ok: false, code: 'invalid', message: 'The card number looks too long. Nothing was charged.', charged: false }]);
  same('new card, expiry in the past → 402 invalid', [expired.status, expired.json], [402, { ok: false, code: 'invalid', message: 'That expiry date has already passed. Nothing was charged.', charged: false }]);
  same('new card, ZIP of four digits → 402 invalid', [zip.status, zip.json], [402, { ok: false, code: 'invalid', message: 'The ZIP code needs five digits. Nothing was charged.', charged: false }]);
  same('new card ending 0002 → 402 declined', [bounced.status, bounced.json], [402, {
    ok: false,
    code: 'declined',
    message: 'Your bank did not approve the card ending 0002. Nothing was charged. Your insurance has not changed, and this bill is not due until ' + due + '.',
    charged: false,
  }]);
  check('an unknown way to pay → 402 invalid, nothing charged', unknown.status === 402 && unknown.json.code === 'invalid' && unknown.json.charged === false, unknown.text);
  check('a payment that is not JSON → refused as JSON, nothing charged', garbage.status === 400 && garbage.json && garbage.json.ok === false && garbage.json.charged === false, garbage.text);
  same('after all those refusals both bills are untouched', [(await me(A)).bill, (await me(C)).bill], [billA, billC]);

  // The bank account works.
  const okBody = { clientId: 'pay-ok-' + RUN, methodId: 'bank-2204' };
  const [ok, okTwin] = await Promise.all([pay(A, okBody), pay(A, okBody)]);
  const p = ok.json && ok.json.payment;
  if (!check('pay from the bank account → 200 { ok, payment, bill }', ok.status === 200 && ok.json.ok === true && Boolean(p) && Boolean(ok.json.bill), ok.text)) return;
  check('payment: today, the full amount, the method by name, an HP-PAY number', Math.abs(ms(p.date) - Date.now()) < 5000 && p.amount === 247.1 && p.method === 'Checking ending 2204' && /^HP-PAY-\d{6}$/.test(p.confirmation) && typeof p.id === 'string' && p.id.length > 0, p);
  const paidBill = ok.json.bill;
  same('bill: paid, bill.paid is the payment, and it heads the history', [paidBill.status, paidBill.paid, paidBill.history[0], paidBill.history.length, paidBill.history.slice(1)], ['paid', p, p, 4, billA.history]);
  same('the same payment sent twice at once is one payment', [okTwin.status, okTwin.json.payment], [200, p]);
  const repeat = await pay(A, okBody);
  same('…and sent again later it is still that payment', [repeat.status, repeat.json.ok, repeat.json.payment, repeat.json.bill.history.length], [200, true, p, 4]);
  same('GET /api/me shows the paid bill', (await me(A)).bill, paidBill);
  const second = await pay(A, { clientId: 'pay-again-' + RUN, methodId: 'bank-2204' });
  check('paying a paid bill → 409 already_paid, nothing charged', second.status === 409 && second.json.ok === false && second.json.code === 'already_paid' && second.json.charged === false && /already paid/.test(second.json.message), second.text);
  same('another install’s bill is still due', (await me(B)).bill.status, 'due');

  // A new card that works.
  const fresh = await pay(C, Object.assign({ clientId: 'pay-new-' + RUN }, card('4242 4242 4242 4242', thisMonth)));
  check('a new card that expires this month still works → 200', fresh.status === 200 && fresh.json.ok === true && fresh.json.payment.method === 'Card ending 4242', fresh.text);
  if (fresh.json && fresh.json.bill) {
    same('the new card is saved as the default and the Visa no longer is', fresh.json.bill.methods, [
      { id: 'card-4417', kind: 'card', label: 'Visa ending 4417', detail: 'Card on file', isDefault: false },
      { id: 'bank-2204', kind: 'bank', label: 'Checking ending 2204', detail: 'Tamarack Community Credit Union', isDefault: false },
      { id: 'card-4242', kind: 'card', label: 'Card ending 4242', detail: 'Added today', isDefault: true },
    ]);
    same('…and that bill is paid too', [fresh.json.bill.status, fresh.json.bill.paid.confirmation === fresh.json.payment.confirmation], ['paid', true]);
  }
}

async function testReset() {
  const install = 'reset-' + RUN;
  const body = claimBody({ policyId: 'boat', what: 'Lost the anchor', title: 'Lost anchor' });
  const filed = await api('POST', '/api/claims', { install, json: body });
  const id = filed.json.claim.id;
  await api('POST', '/api/claims/HP-26-01187/messages', { install, json: { clientId: 'reset-msg-' + RUN, text: 'hello', photos: [] } });
  const paid = await api('POST', '/api/pay', { install, json: { clientId: 'reset-pay-' + RUN, methodId: 'bank-2204' } });
  const dirty = await me(install);
  check('before reset: three claims, a paid bill, an extra message', dirty.claims.length === 3 && dirty.bill.status === 'paid' && paid.status === 200 && dirty.claims[1].messages.length >= 7);

  const reset = await api('POST', '/api/reset', { install, json: {} });
  same('POST /api/reset → { ok: true }', [reset.status, reset.json], [200, { ok: true }]);
  const clean = await me(install);
  const fresh = buildWorld(new Date());
  same('after reset the sandbox is the fresh world again', [clean.claims, clean.bill], [fresh.claims, fresh.bill]);
  check('…but GET /api/claims still lists what arrived', (await api('GET', '/api/claims')).json.some((row) => row.id === id && row.install === install));

  // The adjuster for the wiped claim must not turn up afterwards.
  await sleep(FIRST_MS + 800);
  const after = await me(install);
  same('the wiped claim’s adjuster never turns up in the fresh sandbox', [after.claims, after.bill], [fresh.claims, fresh.bill]);
  const resend = await api('POST', '/api/claims', { install, json: body });
  check('a claim that already arrived is still recognised after a reset (duplicate: true, same number, its script stopped where it was)', resend.json.duplicate === true && resend.json.claim.id === id && JSON.stringify(resend.json.claim) === JSON.stringify(dirty.claims[0]) && (await api('GET', '/api/claims')).json.filter((row) => row.clientId === body.clientId).length === 1, resend.text);
  const payAgain = await api('POST', '/api/pay', { install, json: { clientId: 'reset-pay2-' + RUN, methodId: 'bank-2204' } });
  check('the bill can be paid again after a reset', payAgain.status === 200 && payAgain.json.ok === true, payAgain.text);
}

/* ------------------------------------------------------------------ */
/* the app's files                                                     */
/* ------------------------------------------------------------------ */

function makeDist() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-selftest-'));
  const dist = path.join(dir, 'dist');
  const put = (rel, content) => {
    const file = path.join(dist, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  };
  const files = {
    'index.html': '<!doctype html><html><head><title>selftest app</title></head><body><div id="root"></div></body></html>\n',
    'sw.js': 'self.addEventListener("fetch", () => {});\n',
    'favicon.ico': Buffer.from([0, 0, 1, 0, 1, 0]),
    'metadata.json': '{"version":0}\n',
    '_expo/static/js/web/entry-abc123.js': '/* selftest bundle */\n' + 'console.log("harbor and pine");\n'.repeat(400),
    '_expo/static/css/app-abc123.css': 'body { margin: 0 }\n',
    'assets/images/pine.png': Buffer.from(PNG_1PX.split(',')[1], 'base64'),
    'assets/fonts/Fraunces.ttf': Buffer.alloc(64, 1),
    'assets/sounds/sent.mp3': Buffer.from('ID3-not-really-a-sound-0123456789'),
    'manifest.webmanifest': '{"name":"Harbor & Pine"}\n',
  };
  for (const rel of Object.keys(files)) put(rel, files[rel]);
  return { dir, dist, files };
}

async function testStatic(site) {
  const get = (urlPath, headers) => request(PORT, 'GET', urlPath, { headers });
  const index = site.files['index.html'];

  const root = await get('/');
  check('GET / → index.html, text/html, no-cache', root.status === 200 && root.text === index && /^text\/html/.test(root.headers['content-type']) && root.headers['cache-control'] === 'no-cache', [root.status, root.headers]);
  const direct = await get('/index.html');
  check('GET /index.html → no-cache', direct.status === 200 && direct.text === index && direct.headers['cache-control'] === 'no-cache');
  const route = await get('/claims/HP-26-01187?from=home');
  check('GET /claims/HP-26-01187 (an app address) → index.html, no-cache', route.status === 200 && route.text === index && route.headers['cache-control'] === 'no-cache', [route.status, route.headers['cache-control']]);
  const missing = await get('/claims/missing.png');
  check('GET a file that is not there → 404, not the app', missing.status === 404 && missing.text !== index, missing.status);
  const missingJs = await get('/_expo/static/js/web/entry-old.js');
  check('GET an old bundle that is gone → 404', missingJs.status === 404);

  const js = await get('/_expo/static/js/web/entry-abc123.js');
  check('GET /_expo/… .js → javascript, cached for a year, immutable', js.status === 200 && /javascript/.test(js.headers['content-type']) && js.headers['cache-control'] === 'public, max-age=31536000, immutable' && js.text === site.files['_expo/static/js/web/entry-abc123.js'], [js.status, js.headers]);
  const zipped = await get('/_expo/static/js/web/entry-abc123.js', { 'Accept-Encoding': 'gzip, deflate' });
  check('…and gzipped for a browser that asks (' + zipped.body.length + ' bytes instead of ' + js.body.length + ')', zipped.headers['content-encoding'] === 'gzip' && zlib.gunzipSync(zipped.body).toString() === js.text && zipped.body.length < js.body.length / 4 && zipped.headers['cache-control'] === js.headers['cache-control'], zipped.headers);
  const unchanged = await get('/_expo/static/js/web/entry-abc123.js', { 'If-None-Match': js.headers.etag });
  check('If-None-Match with the same ETag → 304', unchanged.status === 304 && unchanged.body.length === 0, unchanged.status);

  const types = [
    ['/_expo/static/css/app-abc123.css', /^text\/css/, 'public, max-age=31536000, immutable'],
    ['/assets/images/pine.png', /^image\/png$/, 'public, max-age=31536000, immutable'],
    ['/assets/fonts/Fraunces.ttf', /^font\/ttf$/, 'public, max-age=31536000, immutable'],
    ['/assets/sounds/sent.mp3', /^audio\/mpeg$/, 'public, max-age=31536000, immutable'],
    ['/sw.js', /javascript/, 'no-cache'],
    ['/favicon.ico', /^image\/x-icon$/, 'no-cache'],
    ['/metadata.json', /^application\/json/, 'no-cache'],
    ['/manifest.webmanifest', /^application\/manifest\+json/, 'no-cache'],
  ];
  for (const [urlPath, type, cache] of types) {
    const r = await get(urlPath);
    const want = site.files[urlPath.slice(1)];
    check('GET ' + urlPath + ' → ' + r.headers['content-type'] + ', ' + cache, r.status === 200 && type.test(r.headers['content-type']) && r.headers['cache-control'] === cache && r.body.equals(Buffer.from(want)), [r.status, r.headers['content-type'], r.headers['cache-control']]);
  }
  const part = await get('/assets/sounds/sent.mp3', { Range: 'bytes=0-2' });
  check('a Range request for a sound → 206 with just those bytes', part.status === 206 && part.text === 'ID3' && /^bytes 0-2\/\d+$/.test(part.headers['content-range']), [part.status, part.headers]);
  const head = await request(PORT, 'HEAD', '/');
  check('HEAD / → 200, no body', head.status === 200 && head.body.length === 0);
  const post = await request(PORT, 'POST', '/', { body: 'x' });
  check('POST / → 405', post.status === 405);

  // Nothing outside dist may ever be served.
  const sneaky = ['/../server/index.js', '/..%2f..%2fserver%2findex.js', '/%2e%2e/%2e%2e/%2e%2e/etc/passwd', '/assets/../../selftest-secret.txt', '/..\\..\\server\\index.js', '//etc/passwd', '/%00', '/%E0%A4%A'];
  fs.writeFileSync(path.join(site.dir, 'selftest-secret.txt'), 'secret outside dist');
  let leaked = '';
  for (const urlPath of sneaky) {
    const r = await request(PORT, 'GET', urlPath).catch((err) => ({ status: 0, text: String(err) }));
    if (/secret outside dist|root:.*:0:0|createServer/.test(r.text) || r.status >= 500 || r.status === 0) leaked += ' ' + urlPath + '→' + r.status;
  }
  check('addresses that try to climb out of dist get nothing from outside it', leaked === '', leaked);
}

async function testOtherServers(noDist, apiOnly) {
  const page = await request(noDist.port, 'GET', '/');
  check('no dist folder: GET / → a small page that says to run ./build first (503, never cached)', page.status === 503 && /^text\/html/.test(page.headers['content-type']) && /\.\/build/.test(page.text) && page.headers['cache-control'] === 'no-store', [page.status, page.text.slice(0, 120)]);
  const deep = await request(noDist.port, 'GET', '/claims');
  check('no dist folder: app addresses get the same page; missing files get 404', /\.\/build/.test(deep.text) && (await request(noDist.port, 'GET', '/favicon.ico')).status === 404);
  const api1 = await request(noDist.port, 'GET', '/api/me');
  check('no dist folder: the API still works', api1.status === 200 && api1.json.claims.length === 2);

  const none = await request(apiOnly.port, 'GET', '/');
  check('--api-only: GET / → 404', none.status === 404, none.status);
  const api2 = await request(apiOnly.port, 'GET', '/api/health');
  check('--api-only: the API works', api2.status === 200 && api2.json.ok === true);
}

/* ------------------------------------------------------------------ */
/* run                                                                 */
/* ------------------------------------------------------------------ */

async function main() {
  const began = Date.now();
  console.log('Harbor & Pine self-test (HP_PACE=' + PACE + ')\n');
  testWorld();

  const site = makeDist();
  let main;
  let noDist;
  let apiOnly;
  try {
    [main, noDist, apiOnly] = await Promise.all([
      startServer(['--dist', site.dist]),
      startServer(['--dist', path.join(site.dir, 'no-such-dist')]),
      startServer(['--api-only']),
    ]);
    PORT = main.port;
    check('server starts and prints one line when it is listening (port ' + PORT + ')', main.stdout.trim().split('\n').length === 1, main.stdout);

    // In order first: these look at a server nothing has touched yet.
    await testBasics();
    await testFirstClaim();
    await testBadInput();

    // Then everything that waits on the adjuster or the bank, side by side.
    const groups = [testExactlyOnce(), testInvoice(), testOtherMessages(), testPayments(), testReset(), testStatic(site), testOtherServers(noDist, apiOnly)];
    for (const tag of Object.keys(SCENARIOS)) groups.push(botScenario(tag, SCENARIOS[tag]));
    const results = await Promise.allSettled(groups);
    for (const r of results) {
      if (r.status === 'rejected') check('a test group ran to the end', false, r.reason && r.reason.stack ? r.reason.stack : String(r.reason));
    }

    const alive = await api('GET', '/api/health');
    check('after all of that the server is still up', alive.status === 200 && !main.exited && !noDist.exited && !apiOnly.exited);
    await sleep(100);
    check('and it logged no errors', main.stderr === '' && noDist.stderr === '' && apiOnly.stderr === '', main.stderr + noDist.stderr + apiOnly.stderr);
  } catch (err) {
    check('self-test ran to the end', false, err && err.stack ? err.stack : String(err));
  } finally {
    for (const child of children) {
      try {
        child.kill();
      } catch (_) {
        /* already gone */
      }
    }
    try {
      fs.rmSync(site.dir, { recursive: true, force: true });
    } catch (_) {
      /* leave it for the system to clear */
    }
    agent.destroy();
  }

  console.log('\n' + passed + ' passed, ' + failed + ' failed, ' + ((Date.now() - began) / 1000).toFixed(1) + ' s');
  console.log(failed === 0 ? 'SELFTEST PASS' : 'SELFTEST FAIL');
  process.exit(failed === 0 ? 0 : 1);
}

main();
