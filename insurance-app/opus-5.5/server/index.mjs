// Harbor & Pine: serves the exported web app and a small API that plays the
// company (and its adjusters). No dependencies beyond Node itself.
//
//   node server/index.mjs --port 8080
//
// State lives in memory. Each phone/browser is its own "household" (sent as the
// X-Household header) so testers and the film never see each other's claims.
// GET /api/claims lists every claim that has arrived, from any household.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeSeed, ADJUSTERS, CATEGORIES } from '../src/data/seed.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');
const photoDir = path.join(here, 'photos');

const args = process.argv.slice(2);
let port = Number(process.env.PORT || 8080);
let host = '0.0.0.0';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port') port = Number(args[++i]);
  else if (args[i].startsWith('--port=')) port = Number(args[i].slice(7));
  else if (args[i] === '--host') host = args[++i];
}

// ---------------------------------------------------------------- state
const households = new Map(); // id -> { world, film, payTries }
const arrivals = []; // every claim that arrived, in order
const byClientId = new Map(); // clientId -> claim (dedupe: exactly once)
const messageIds = new Map(); // clientId -> message
const paymentIds = new Map(); // clientId -> result
const photos = new Map(); // id -> { type, buf }
let claimCounter = 470;

function household(req) {
  const raw = String(req.headers['x-household'] || 'main').slice(0, 80);
  const id = raw.replace(/[^a-zA-Z0-9_-]/g, '') || 'main';
  let h = households.get(id);
  if (!h) {
    const film = id.startsWith('film');
    // the film happens in the evening: it tells us how far its clock is moved
    let offset = film ? Number(req.headers['x-clock-offset'] || 0) : 0;
    if (!Number.isFinite(offset) || Math.abs(offset) > 86400000) offset = 0;
    h = { id, world: makeSeed(Date.now() + offset), film, offset, payTries: 0, timers: [] };
    households.set(id, h);
  }
  return h;
}

function newId(prefix) {
  return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function savePhotoDataUrl(dataUrl) {
  const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(dataUrl || '');
  if (!m) return null;
  const id = newId('ph');
  photos.set(id, { type: m[1], buf: Buffer.from(m[2], 'base64') });
  return { id, url: '/api/photos/' + id };
}

function nowIso(h) {
  return new Date(Date.now() + ((h && h.offset) || 0)).toISOString();
}

function timeWords(iso) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

// ---------------------------------------------------------------- adjusters
/** When the adjuster will call, in words that fit the time of day. */
function callTime(h) {
  const hour = new Date(Date.now() + ((h && h.offset) || 0)).getHours();
  if (hour >= 6 && hour < 15) return { when: 'this afternoon', When: 'This afternoon', tail: 'Nothing else you need to do right now.', today: true };
  return { when: 'tomorrow around 10', When: 'Tomorrow around 10 AM', tail: hour >= 15 && hour < 18 ? 'Nothing else you need to do today.' : 'Nothing else to do tonight.', today: false };
}

function firstAnswer(claim, first, h) {
  const ct = callTime(h);
  const name = claim.adjuster.first;
  const cat = claim.category;
  if (cat === 'car-animal') {
    const tow =
      claim.drivable === 'no'
        ? 'You said the car can\u2019t be driven, so I\u2019ve asked Pine Landing Towing to come to you. They\u2019ll call in about 10 minutes. Towing is included.'
        : claim.drivable === 'yes'
          ? 'If it starts pulling, steaming or a light comes on, stop and reply TOW. Towing is included.'
          : 'If the car isn\u2019t safe to drive, reply TOW and I\u2019ll send Pine Landing Towing to you. It\u2019s included.';
    return `Hi ${first}, it\u2019s ${name} at Harbor & Pine. I have your claim and I\u2019m glad you\u2019re OK. Hitting a deer is covered by your Comprehensive cover: you pay $250, we pay the rest, and it doesn\u2019t count as an at-fault accident. ${tow} I\u2019ll call you ${ct.when} to set up the repair. ${ct.tail}`;
  }
  if (claim.policyId === 'car') {
    return `Hi ${first}, it\u2019s ${name} at Harbor & Pine. I have your claim and I\u2019m glad you\u2019re safe. If the car can\u2019t be driven, reply TOW and I\u2019ll send someone. I\u2019ll call you within a day to go through what happens next.`;
  }
  if (claim.policyId === 'boat') {
    return `Hi ${first}, it\u2019s ${name} at Harbor & Pine. I have your claim. If the boat is taking on water, get it out or tied up safely if you can do it without risk. I\u2019ll call you within one business day.`;
  }
  if (cat === 'home-water' && claim.source === 'lake') {
    return `Hi ${first}, it\u2019s ${name} at Harbor & Pine. I have your report. I want to be honest up front: water coming in from the lake is flooding, and your house policy doesn\u2019t cover it. I\u2019ll still call you tomorrow, to check nothing else is involved and to help you with what you can do.`;
  }
  return `Hi ${first}, it\u2019s ${name} at Harbor & Pine. I have your claim. If water is involved, turn it off at the main valve if you safely can. I\u2019ll call you within one business day, sooner if I can.`;
}

function replyTo(h, claim, msg) {
  const first = h.world.customer.first;
  const text = (msg.text || '').toLowerCase();
  const hasPhoto = (msg.photos || []).length > 0;

  if (claim.id === 'c-water' && claim.waitingOn.who === 'you' && hasPhoto) {
    claim.waitingOn = { who: 'us', text: 'the payment of $7,420 to your checking account', why: 'It arrives in 2 to 3 days. Nothing else is needed from you.' };
    for (const s of claim.stages) {
      if (s.key === 'approve') {
        s.state = 'done';
        s.detail = 'Approved. Thank you for the photo.';
        s.date = nowIso(h);
      }
      if (s.key === 'pay') s.state = 'current';
    }
    claim.nextStep = '$7,420 goes to your checking account in 2 to 3 days. Then book North Shore Builders when it suits you.';
    return `Thanks ${first}, that\u2019s exactly the one. The estimate is approved. $7,420 will be in your checking account in 2 to 3 days, and you can book North Shore Builders whenever suits you.`;
  }
  if (/\btow/.test(text)) {
    return `Done. Pine Landing Towing is on the way, about 35 minutes. They\u2019ll call ${h.world.customer.phone} when they\u2019re close. Stay in the car with your hazard lights on if it\u2019s safe there.`;
  }
  if (/rent|loaner/.test(text)) {
    return 'You have rental cover: up to $40 a day for 30 days while the car is in the shop. I\u2019ll set it up with Enterprise in Pine Landing so you don\u2019t pay at the counter.';
  }
  if (hasPhoto) {
    return `Thanks ${first}, I have the photos. They help a lot.`;
  }
  if (/thank/.test(text)) {
    return `You\u2019re welcome, ${first}. Take care tonight.`;
  }
  return `Thanks, ${first}. I\u2019ll get back to you on this within one business day, usually sooner. If it\u2019s urgent, call me at ${claim.adjuster.phone}.`;
}

function schedule(h, ms, fn) {
  const t = setTimeout(fn, ms);
  h.timers.push(t);
}

// ---------------------------------------------------------------- claims
function createClaim(h, body) {
  const cat = CATEGORIES.find((c) => c.id === body.category) || guessCategory(body.what || body.title || '');
  const policyId = body.policyId || (cat ? cat.policy : 'car');
  const adjuster = policyId === 'home' ? ADJUSTERS.dale : policyId === 'boat' ? ADJUSTERS.marit : ADJUSTERS.teresa;
  const receivedAt = nowIso(h);
  const ct = callTime(h);
  claimCounter += 1;
  const year = String(new Date().getFullYear()).slice(2);
  const photoList = [];
  for (const p of Array.isArray(body.photos) ? body.photos.slice(0, 40) : []) {
    if (typeof p === 'string') {
      const saved = savePhotoDataUrl(p);
      if (saved) photoList.push(saved);
    }
  }
  const what = String(body.what || (cat && cat.title) || 'Something happened').slice(0, 200);
  const claim = {
    id: newId('c'),
    clientId: body.clientId,
    household: h.id,
    number: `HP-${year}-0${claimCounter}`,
    policyId,
    category: cat ? cat.id : 'other',
    source: body.source,
    title: String(body.title || (cat && cat.title) || what).slice(0, 200),
    what,
    where: String(body.where || '').slice(0, 2000),
    when: String(body.when || body.incidentAt || receivedAt).slice(0, 500),
    note: String(body.note || '').slice(0, 50000),
    incidentAt: body.incidentAt && !isNaN(Date.parse(body.incidentAt)) ? new Date(body.incidentAt).toISOString() : isNaN(Date.parse(body.when)) ? receivedAt : new Date(body.when).toISOString(),
    reportedAt: body.createdAt || receivedAt,
    receivedAt,
    status: 'open',
    safe: body.safe,
    others: body.others,
    othersDetail: body.othersDetail,
    drivable: body.drivable,
    photos: photoList,
    adjuster,
    stages: [
      { key: 'reported', title: 'You told us', detail: `Arrived ${timeWords(receivedAt)}.`, state: 'done', date: receivedAt },
      { key: 'assigned', title: `${adjuster.first} has your claim`, detail: adjuster.role + '.', state: 'done', date: receivedAt },
      {
        key: 'call',
        title: `${adjuster.first} calls you`,
        detail: policyId === 'car' ? `${ct.When}, to set up the repair.` : 'Within one business day.',
        state: 'current',
      },
      { key: 'estimate', title: policyId === 'home' ? 'Someone comes to look' : 'Repair estimate', detail: policyId === 'car' ? 'At North Shore Collision, or a shop you choose.' : 'We arrange it with you.', state: 'next' },
      { key: 'pay', title: 'Repair and payment', detail: policyId === 'car' ? 'We pay the shop directly. You pay them the $250.' : 'We pay you or the contractor.', state: 'next' },
    ],
    waitingOn: {
      who: 'us',
      text: `${adjuster.first} to call you`,
      why: policyId === 'car' ? `${ct.When}. ${ct.tail.replace('Nothing else', 'Nothing')}` : 'Within one business day.',
    },
    nextStep: policyId === 'car' ? `${adjuster.first} calls you ${ct.when} to arrange the repair and, if you need one, a rental car.` : `${adjuster.first} calls you within one business day.`,
    messages: [
      {
        id: newId('m'),
        from: 'system',
        text: `Claim ${'HP-' + year + '-0' + claimCounter} arrived at ${timeWords(receivedAt)}. ${adjuster.name} is your adjuster.`,
        at: receivedAt,
      },
    ],
  };
  if (body.note || photoList.length) {
    claim.messages.push({ id: newId('m'), from: 'you', text: claim.note || 'Photos from the scene.', at: receivedAt, photos: photoList });
  }
  h.world.claims.unshift(claim);
  arrivals.push(claim);
  byClientId.set(body.clientId, claim);

  const delay = h.film ? 3000 : 8000;
  schedule(h, delay, () => {
    claim.messages.push({ id: newId('m'), from: 'adjuster', text: firstAnswer(claim, h.world.customer.first, h), at: nowIso(h) });
    claim.unread = (claim.unread || 0) + 1;
  });
  return claim;
}

function guessCategory(text) {
  const t = String(text).toLowerCase();
  if (/deer|animal|moose|elk/.test(t)) return CATEGORIES.find((c) => c.id === 'car-animal');
  if (/crash|collision|accident|rear/.test(t)) return CATEGORIES.find((c) => c.id === 'car-crash');
  if (/windshield|glass/.test(t)) return CATEGORIES.find((c) => c.id === 'car-glass');
  if (/water|pipe|leak|flood/.test(t)) return CATEGORIES.find((c) => c.id === 'home-water');
  if (/tree|storm|wind|hail/.test(t)) return CATEGORIES.find((c) => c.id === 'home-storm');
  if (/fire|smoke/.test(t)) return CATEGORIES.find((c) => c.id === 'home-fire');
  if (/boat/.test(t)) return CATEGORIES.find((c) => c.id === 'boat-damage');
  if (/theft|stolen|break/.test(t)) return CATEGORIES.find((c) => c.id === 'home-theft');
  return CATEGORIES.find((c) => c.id === 'car-other');
}

function publicClaim(c) {
  return {
    id: c.id,
    clientId: c.clientId,
    number: c.number,
    household: c.household,
    what: c.what,
    where: c.where,
    when: c.when,
    note: c.note,
    title: c.title,
    category: c.category,
    policyId: c.policyId,
    safe: c.safe,
    others: c.others,
    drivable: c.drivable,
    photos: c.photos.length,
    reportedAt: c.reportedAt,
    receivedAt: c.receivedAt,
    status: c.status,
    adjuster: c.adjuster.name,
  };
}

// ---------------------------------------------------------------- http helpers
function send(res, status, body, headers = {}) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    'content-type': typeof body === 'object' && !Buffer.isBuffer(body) ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
    ...headers,
  });
  res.end(data);
}

function readBody(req, limit = 120 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        const e = new Error('too large');
        e.status = 413;
        reject(e);
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        const s = Buffer.concat(chunks).toString('utf8');
        resolve(s ? JSON.parse(s) : {});
      } catch (e) {
        e.status = 400;
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
};

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel.includes('\0')) return send(res, 400, 'bad path');
  let file = path.normalize(path.join(dist, rel));
  if (!file.startsWith(dist)) return send(res, 403, 'no');
  let stat = null;
  try {
    stat = fs.statSync(file);
    if (stat.isDirectory()) {
      file = path.join(file, 'index.html');
      stat = fs.statSync(file);
    }
  } catch {
    stat = null;
  }
  if (!stat) {
    // single-page app: unknown paths get the app, unless they look like files
    if (path.extname(rel) && !rel.endsWith('.html')) return send(res, 404, 'not found');
    file = path.join(dist, 'index.html');
    try {
      stat = fs.statSync(file);
    } catch {
      return send(res, 503, 'The app has not been built yet. Run ./build first.');
    }
  }
  const ext = path.extname(file).toLowerCase();
  const immutable = rel.includes('/_expo/') || rel.includes('/assets/');
  res.writeHead(200, {
    'content-type': MIME[ext] || 'application/octet-stream',
    'content-length': stat.size,
    'cache-control': ext === '.html' ? 'no-cache' : immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

// ---------------------------------------------------------------- routes
async function api(req, res, url) {
  const p = url.pathname;
  const m = req.method;
  if (m === 'OPTIONS') {
    return send(res, 204, '', {
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'content-type,x-household,x-clock-offset',
    });
  }
  if (p === '/api/health') return send(res, 200, { ok: true, time: nowIso() });

  if (p === '/api/claims' && m === 'GET') {
    return send(res, 200, arrivals.map(publicClaim));
  }

  if (p.startsWith('/api/photos/') && m === 'GET') {
    const id = p.slice('/api/photos/'.length).replace(/[^a-zA-Z0-9_-]/g, '');
    const ph = photos.get(id);
    if (ph) return send(res, 200, ph.buf, { 'content-type': ph.type, 'cache-control': 'public, max-age=86400' });
    for (const ext of ['.jpg', '.png']) {
      const f = path.join(photoDir, id + ext);
      if (fs.existsSync(f)) return send(res, 200, fs.readFileSync(f), { 'content-type': ext === '.jpg' ? 'image/jpeg' : 'image/png', 'cache-control': 'public, max-age=86400' });
    }
    return send(res, 404, { error: 'no such photo' });
  }

  const h = household(req);

  if (p === '/api/world' && m === 'GET') {
    h.world.serverTime = nowIso(h);
    return send(res, 200, h.world);
  }

  if (p === '/api/claims' && m === 'POST') {
    const body = await readBody(req);
    if (!body.clientId) body.clientId = newId('srv');
    const existing = byClientId.get(body.clientId);
    if (existing) return send(res, 200, { claim: existing, duplicate: true });
    const claim = createClaim(h, body);
    return send(res, 201, { claim, duplicate: false });
  }

  let mm = /^\/api\/claims\/([^/]+)$/.exec(p);
  if (mm && m === 'GET') {
    const c = h.world.claims.find((x) => x.id === mm[1] || x.number === mm[1]) || arrivals.find((x) => x.id === mm[1]);
    return c ? send(res, 200, c) : send(res, 404, { error: 'no such claim' });
  }

  mm = /^\/api\/claims\/([^/]+)\/read$/.exec(p);
  if (mm && m === 'POST') {
    const c = h.world.claims.find((x) => x.id === mm[1]);
    if (c) c.unread = 0;
    return send(res, 200, { ok: true });
  }

  mm = /^\/api\/claims\/([^/]+)\/messages$/.exec(p);
  if (mm && m === 'POST') {
    const body = await readBody(req);
    let c = h.world.claims.find((x) => x.id === mm[1]);
    if (!c && body.claimClientId) c = byClientId.get(body.claimClientId);
    if (!c) return send(res, 404, { error: 'no such claim' });
    if (body.clientId && messageIds.has(body.clientId)) return send(res, 200, { message: messageIds.get(body.clientId), duplicate: true });
    const ph = [];
    for (const d of Array.isArray(body.photos) ? body.photos.slice(0, 40) : []) {
      const saved = typeof d === 'string' ? savePhotoDataUrl(d) : null;
      if (saved) ph.push(saved);
    }
    const msg = { id: newId('m'), clientId: body.clientId, from: 'you', text: String(body.text || '').slice(0, 50000), at: nowIso(h), photos: ph };
    c.messages.push(msg);
    if (ph.length) c.photos.push(...ph);
    if (body.clientId) messageIds.set(body.clientId, msg);
    schedule(h, h.film ? 1600 : 6000, () => {
      c.messages.push({ id: newId('m'), from: 'adjuster', text: replyTo(h, c, msg), at: nowIso(h) });
      c.unread = (c.unread || 0) + 1;
    });
    return send(res, 201, { message: msg, duplicate: false });
  }

  if (p === '/api/payments' && m === 'POST') {
    const body = await readBody(req);
    if (body.clientId && paymentIds.has(body.clientId)) return send(res, 200, paymentIds.get(body.clientId));
    const bill = h.world.bill;
    const method = h.world.methods.find((x) => x.id === body.methodId) || h.world.methods[0];
    let result;
    if (bill.status === 'paid') {
      result = { ok: true, already: true, bill };
    } else if (method.id === 'visa' && h.payTries === 0 && !body.retry) {
      h.payTries += 1;
      result = {
        ok: false,
        code: 'declined',
        method: method.label,
        title: 'Your bank said no this time',
        message: `Lakeland Bank declined the payment from your ${method.label}. Banks sometimes do this for an amount they haven\u2019t seen before. Nothing was taken from your account.`,
      };
    } else {
      h.payTries += 1;
      const conf = 'HP' + Math.floor(7800000 + Math.random() * 99999);
      bill.status = 'paid';
      bill.paidAt = nowIso(h);
      bill.confirmation = conf;
      const pay = { id: newId('pay'), at: bill.paidAt, amount: bill.amount, method: method.label, confirmation: conf, status: 'paid' };
      h.world.payments.unshift(pay);
      result = { ok: true, payment: pay, bill };
    }
    if (body.clientId) paymentIds.set(body.clientId, result);
    return send(res, result.ok ? 200 : 402, result);
  }

  if (p === '/api/autopay' && m === 'POST') {
    const body = await readBody(req);
    h.world.bill.autopay = !!body.on;
    return send(res, 200, { ok: true, bill: h.world.bill });
  }

  if (p === '/api/reset' && m === 'POST') {
    for (const t of h.timers) clearTimeout(t);
    households.delete(h.id);
    return send(res, 200, { ok: true });
  }

  return send(res, 404, { error: 'not found' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed');
    return serveStatic(req, res, url.pathname);
  } catch (e) {
    if (e && (e.status === 400 || e.status === 413)) {
      if (!res.headersSent) send(res, e.status, { error: e.status === 413 ? 'too large' : 'bad request' });
      return;
    }
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: 'server error' });
    else res.end();
  }
});

server.keepAliveTimeout = 5000;
server.listen(port, host, () => {
  console.log(`Harbor & Pine is running at http://127.0.0.1:${port}/  (film: http://127.0.0.1:${port}/?film=1)`);
});

function stop() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
