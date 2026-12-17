#!/usr/bin/env node
// Harbor & Pine — plays the company: static export + a small API.
// No dependencies beyond Node's standard library.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, 'dist');
const SEED_PATH = path.join(__dirname, 'data', 'seed.json');

// ---- args ----
let PORT = 8080;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--port' && argv[i + 1]) PORT = Number(argv[i + 1]) || PORT;
  else if (argv[i].startsWith('--port=')) PORT = Number(argv[i].split('=')[1]) || PORT;
}

const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
const DAY = 86400000;

// ---- state ----
let claims = [];
let bill = null;
let debitRetried = false;

function buildClaims(now = Date.now()) {
  return seed.claims.map((c) => {
    const createdAt = now - c.whenOffsetDays * DAY;
    const msgs = (c.messages || []).map((m, i) => ({
      id: `${c.id}-m${i}`,
      from: m.from,
      text: m.text,
      at: now + m.offsetHours * 3600000,
      photos: [],
    }));
    return {
      id: c.id,
      ref: c.ref,
      category: c.category,
      what: c.what,
      detail: c.detail,
      where: c.where,
      when: createdAt,
      whenLabel: undefined,
      safety: c.safety || 'safe',
      people: c.people || [],
      photos: [],
      note: undefined,
      createdAt,
      serverStatus: c.status,
      waitingOn: c.waitingOn || null,
      amountPaid: c.amountPaid,
      closedAt: c.closedOffsetDays ? now - c.closedOffsetDays * DAY : undefined,
      messages: msgs,
      adjuster: {
        name: seed.adjuster.name,
        initials: seed.adjuster.initials,
        title: seed.adjuster.title,
      },
    };
  });
}

function buildBill(now = Date.now()) {
  return {
    ...seed.bill,
    dueDate: new Date(now + seed.bill.dueInDays * DAY).toISOString(),
    paid: null,
  };
}

function resetState() {
  claims = buildClaims();
  bill = buildBill();
  debitRetried = false;
}
resetState();

// ---- helpers ----
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json',
};

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, limitBytes = 20 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limitBytes) {
        reject(new Error('payload too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function findClaim(id) {
  return claims.find((c) => c.id === id);
}

function scheduleAdjusterFlow(claim) {
  const reply = seed.adjusterReplies[claim.category] || seed.adjusterReplies.other;
  setTimeout(() => {
    if (findClaim(claim.id) !== claim) return;
    claim.messages.push({
      id: `${claim.id}-sys`,
      from: 'system',
      text: 'Claim received. An adjuster will reach out shortly.',
      at: Date.now(),
      photos: [],
    });
  }, 1500);
  setTimeout(() => {
    if (findClaim(claim.id) !== claim) return;
    claim.serverStatus = 'adjuster';
    claim.messages.push({
      id: `${claim.id}-adj1`,
      from: 'adjuster',
      text: reply,
      at: Date.now(),
      photos: [],
    });
  }, 3500);
  setTimeout(() => {
    const c = findClaim(claim.id);
    if (!c || c.serverStatus === 'closed' || c.serverStatus === 'waiting_you') return;
    c.serverStatus = 'waiting_you';
    c.waitingOn = {
      what: '2 photos',
      detail:
        claim.category === 'boat'
          ? 'When you have a minute: 2 photos of the damage — the hull and the motor. Add them right here.'
          : 'When you have a minute: 2 photos of the damage — one wide, one close. Add them right here.',
    };
    c.messages.push({
      id: `${claim.id}-adj2`,
      from: 'adjuster',
      text: 'To get you moving fastest: 2 photos of the damage when you can — you can add them right here in the app.',
      at: Date.now(),
      photos: [],
    });
  }, 12000);
}

// ---- API ----
async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method;

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (p === '/api/health') return sendJson(res, 200, { ok: true, time: Date.now() });

  if (p === '/api/bootstrap' && method === 'GET') {
    return sendJson(res, 200, {
      company: seed.company,
      customer: seed.customer,
      adjuster: seed.adjuster,
      policies: seed.policies,
      coverage: seed.coverage,
      quickAnswers: seed.quickAnswers,
      bill,
      claims,
    });
  }

  if (p === '/api/claims' && method === 'GET') {
    return sendJson(res, 200, claims);
  }

  if (p === '/api/claims' && method === 'POST') {
    let body;
    try {
      body = await readBody(req);
    } catch {
      return sendJson(res, 400, { ok: false, code: 'bad_body', message: 'Could not read that.' });
    }
    if (!body || typeof body.id !== 'string' || !body.id) {
      return sendJson(res, 400, { ok: false, code: 'bad_id', message: 'Missing claim id.' });
    }
    const existing = findClaim(body.id);
    if (existing) {
      // exactly-once: a repeated submission returns the original, never duplicates
      console.log(`[claims] duplicate submission ignored: ${body.id} (${existing.ref})`);
      return sendJson(res, 200, { ok: true, duplicate: true, claim: existing });
    }
    const claim = {
      id: body.id,
      ref: body.ref || `HP-${2472 + claims.length}`,
      category: body.category || 'other',
      what: body.what || 'Something happened',
      detail: body.detail,
      where: body.where || 'Not given',
      when: body.when || Date.now(),
      whenLabel: body.whenLabel,
      safety: body.safety || 'safe',
      people: Array.isArray(body.people) ? body.people : [],
      photos: Array.isArray(body.photos) ? body.photos : [],
      note: body.note,
      createdAt: body.createdAt || Date.now(),
      serverStatus: 'received',
      waitingOn: null,
      amountPaid: undefined,
      closedAt: undefined,
      messages: [],
      adjuster: {
        name: seed.adjuster.name,
        initials: seed.adjuster.initials,
        title: seed.adjuster.title,
      },
    };
    claims.unshift(claim);
    console.log(`[claims] received ${claim.ref} (${claim.what}) — ${claims.length} total`);
    scheduleAdjusterFlow(claim);
    return sendJson(res, 201, { ok: true, duplicate: false, claim });
  }

  let m = p.match(/^\/api\/claims\/([^/]+)$/);
  if (m && method === 'GET') {
    const claim = findClaim(decodeURIComponent(m[1]));
    if (!claim) return sendJson(res, 404, { ok: false, code: 'not_found', message: 'No such claim.' });
    return sendJson(res, 200, claim);
  }

  m = p.match(/^\/api\/claims\/([^/]+)\/messages$/);
  if (m && method === 'POST') {
    const claim = findClaim(decodeURIComponent(m[1]));
    if (!claim) return sendJson(res, 404, { ok: false, code: 'not_found', message: 'No such claim.' });
    let body;
    try {
      body = await readBody(req);
    } catch {
      return sendJson(res, 400, { ok: false, code: 'bad_body', message: 'Could not read that.' });
    }
    const msg = {
      id: `msg-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
      from: 'customer',
      text: String(body.text || ''),
      at: Date.now(),
      photos: Array.isArray(body.photos) ? body.photos : [],
    };
    claim.messages.push(msg);
    console.log(`[claims] message on ${claim.ref}: "${msg.text.slice(0, 60)}"`);
    if (claim.serverStatus === 'waiting_you' && msg.photos.length > 0) {
      claim.serverStatus = 'adjuster';
      claim.waitingOn = null;
      setTimeout(() => {
        const c = findClaim(claim.id);
        if (!c) return;
        c.messages.push({
          id: `${claim.id}-adjgot`,
          from: 'adjuster',
          text: 'Got them — thank you. That\'s everything I need. I\'ll call you within the hour.',
          at: Date.now(),
          photos: [],
        });
      }, 4000);
    }
    return sendJson(res, 200, { ok: true, claim });
  }

  if (p === '/api/payments' && method === 'POST') {
    let body;
    try {
      body = await readBody(req);
    } catch {
      return sendJson(res, 400, { ok: false, code: 'bad_body', message: 'Could not read that.' });
    }
    if (bill.paid) {
      return sendJson(res, 200, {
        ok: false,
        code: 'already_paid',
        message: 'This bill is already paid — receipt ' + bill.paid.receiptId + '.',
      });
    }
    const methodId = String(body.methodId || '');
    if (methodId === 'debit8821' && !debitRetried) {
      debitRetried = true;
      console.log('[pay] bank declined debit8821 (first attempt)');
      return sendJson(res, 200, {
        ok: false,
        code: 'bank_declined',
        message:
          'Your bank declined this one — usually a hold or a daily limit, not anything wrong with the bill. No money moved.',
      });
    }
    const method = seed.bill.methods.find((x) => x.id === methodId);
    const receipt = {
      id: 'RCT-' + Math.floor(100000 + Math.random() * 899999),
      paidAt: new Date().toISOString(),
      method: method ? method.label : methodId,
      amount: bill.amount,
    };
    bill.paid = receipt;
    console.log(`[pay] paid ${receipt.id} — ${bill.amount} via ${receipt.method}`);
    return sendJson(res, 200, { ok: true, receipt });
  }

  if (p === '/api/bill' && method === 'GET') {
    return sendJson(res, 200, bill);
  }

  if (p === '/api/reset' && method === 'POST') {
    resetState();
    console.log('[reset] state re-seeded');
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { ok: false, code: 'not_found', message: 'No such endpoint.' });
}

// ---- static ----
function serveStatic(req, res, url) {
  if (!fs.existsSync(DIST)) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('The app export is missing. Run ./build first.');
    return;
  }
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  let filePath = path.normalize(path.join(DIST, pathname));
  if (!filePath.startsWith(DIST)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // SPA fallback: unknown paths get the app shell
    filePath = path.join(DIST, 'index.html');
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
  }
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else {
      serveStatic(req, res, url);
    }
  } catch (e) {
    console.error('[error]', e);
    if (!res.headersSent) sendJson(res, 500, { ok: false, code: 'server_error', message: 'Server error.' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Harbor & Pine serving on http://127.0.0.1:${PORT}/`);
  console.log(`  export: ${DIST}`);
  console.log(`  film:   http://127.0.0.1:${PORT}/?film=1`);
});