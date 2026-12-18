#!/usr/bin/env node
/**
 * Harbor & Pine — small, dependency-free web + API server.
 *
 *   node server.mjs --port 8080
 *
 * Serves the static Expo web export from ./dist, falls back to index.html for
 * client-side routes, and keeps a tiny in-memory claim inbox so offline reports
 * can be delivered exactly once.
 */
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const gzip = promisify(zlib.gzip);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const INDEX_FILE = path.join(DIST_DIR, 'index.html');
const MAX_BODY_BYTES = 16 * 1024 * 1024;

function argValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1] !== undefined) return process.argv[idx + 1];
  const pref = process.argv.find((a) => a.startsWith(`${flag}=`));
  return pref ? pref.slice(flag.length + 1) : undefined;
}

function preferredPort() {
  const raw = argValue('--port') ?? process.env.PORT ?? '8080';
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 65535) {
    console.error(`Invalid port "${raw}". Use a number between 1 and 65535.`);
    process.exit(2);
  }
  return n;
}

const HOST = argValue('--host') ?? process.env.HOST ?? '0.0.0.0';
const PORT = preferredPort();

/* ------------------------------------------------------------------ */
/* In-memory state                                                     */
/* ------------------------------------------------------------------ */

/** Claims that arrived through the API, oldest first. */
const claims = [];
/** id -> claim */
const claimsById = new Map();
/** Idempotency-Key -> claim id */
const idempotencyKeys = new Map();
/** Payment receipts, oldest first. */
const payments = [];

function firstReplyFor(payload) {
  const what = String(payload.what || '').toLowerCase();
  if (payload.category === 'auto' && /(deer|animal)/.test(what)) {
    return "Hi Ruth, this is Daniel at Harbor & Pine. I'm sorry about the deer — and glad you're safe. Hitting an animal is covered under your comprehensive coverage, and I've already noted your $500 deductible so there are no surprises. I've sent Harbor Point Towing to Route 9. Nothing else is needed from you tonight. I'll call by 9 AM with the repair shop details.";
  }
  if (payload.category === 'auto') {
    return "Hi Ruth, this is Daniel at Harbor & Pine. Thanks for sending this — and I'm glad you're safe. Your car is covered, and I've noted your $500 deductible. I've arranged a tow and a rental car if you need one. Nothing else is needed from you tonight. I'll call by 9 AM with the repair shop details.";
  }
  if (payload.category === 'home') {
    return "Hi Ruth, this is Daniel at Harbor & Pine. I'm sorry this happened at home. I have your photos and details, and I've opened your claim. If water is still coming in, keep the main valve off. Nothing else is needed from you tonight. I'll call by 9 AM with the next step.";
  }
  if (payload.category === 'boat') {
    return "Hi Ruth, this is Daniel at Harbor & Pine. Thanks for sending this — I'm glad you're safe. I've opened your boat claim and noted your $250 deductible. If the boat is at the marina, please leave it tied up and don't move it until we talk. I'll call by 9 AM with next steps.";
  }
  return "Hi Ruth, this is Daniel at Harbor & Pine. I've received your claim and I'm looking at it now. You don't need to do anything else tonight. I'll call you by 9 AM with the next step.";
}

function newClaimId() {
  for (let i = 0; i < 20; i += 1) {
    const id = `HP-C-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    if (!claimsById.has(id)) return id;
  }
  return `HP-C-${Date.now().toString(36).toUpperCase()}`;
}

function cleanText(value, max = 4000) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/* ------------------------------------------------------------------ */
/* HTTP helpers                                                        */
/* ------------------------------------------------------------------ */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Idempotency-Key',
  'Access-Control-Max-Age': '86400',
};

function sendJson(res, status, payload, extra = {}) {
  if (res.writableEnded) return;
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...CORS_HEADERS,
    ...extra,
  });
  res.end(res.req && res.req.method === 'HEAD' ? undefined : body);
}

function sendText(res, status, text, extra = {}) {
  if (res.writableEnded) return;
  const body = Buffer.from(text);
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extra,
  });
  res.end(res.req && res.req.method === 'HEAD' ? undefined : body);
}

function readJsonBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooBig = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        tooBig = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooBig) {
        reject(Object.assign(new Error('Request is too large'), { code: 'too_large' }));
        return;
      }
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(Object.assign(new Error('Expected a JSON object'), { code: 'bad_json' }));
          return;
        }
        resolve(parsed);
      } catch {
        reject(Object.assign(new Error('Could not read that JSON'), { code: 'bad_json' }));
      }
    });
    req.on('error', reject);
  });
}

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

function publicClaim(claim) {
  return {
    id: claim.id,
    category: claim.category,
    what: claim.what,
    where: claim.where,
    when: claim.when,
    whenIso: claim.whenIso,
    note: claim.note,
    safe: claim.safe,
    others: claim.others,
    photos: claim.photos,
    receivedAt: claim.receivedAt,
    adjusterReply: claim.adjusterReply,
    ...(Array.isArray(claim.messages) ? { messages: claim.messages } : {}),
    ...(claim.approvedAt ? { approvedAt: claim.approvedAt } : {}),
  };
}

function handleCreateClaim(req, res, body) {
  const headerKey =
    typeof req.headers['idempotency-key'] === 'string'
      ? req.headers['idempotency-key'].trim().slice(0, 160)
      : '';
  const bodyId = cleanText(body.id, 160);
  const existing =
    (bodyId && claimsById.get(bodyId)) ||
    (headerKey ? claimsById.get(idempotencyKeys.get(headerKey)) : undefined);

  if (existing) {
    if (headerKey) idempotencyKeys.set(headerKey, existing.id);
    sendJson(res, 200, { ok: true, duplicate: true, claim: publicClaim(existing) });
    return;
  }

  const category = ['auto', 'home', 'boat'].includes(body.category) ? body.category : 'auto';
  const what = cleanText(body.what, 300);
  const where = cleanText(body.where, 300);
  if (!what) {
    sendJson(res, 400, {
      ok: false,
      code: 'invalid_claim',
      message: 'A claim needs to say what happened. Nothing was sent.',
    });
    return;
  }

  const receivedAt = new Date().toISOString();
  const id = bodyId || newClaimId();
  const claim = {
    id,
    category,
    what,
    where: where || (category === 'auto' ? 'Route 9, near Pine Hollow' : '18 Juniper Lane, Harbor Point'),
    when: cleanText(body.when, 300) || 'Just now',
    whenIso: cleanText(body.whenIso, 80) || undefined,
    note: cleanText(body.note, 4000),
    safe: body.safe !== false,
    others: cleanText(body.others, 300) || 'No one else was involved',
    photos: Array.isArray(body.photos) ? body.photos.slice(0, 12) : [],
    receivedAt,
    adjusterReply: {
      author: 'Daniel',
      body: firstReplyFor({ ...body, category, what }),
      at: receivedAt,
    },
  };

  claims.push(claim);
  claimsById.set(claim.id, claim);
  if (headerKey) idempotencyKeys.set(headerKey, claim.id);

  sendJson(res, 201, { ok: true, duplicate: false, claim: publicClaim(claim) });
}

function handlePayment(req, res, body) {
  const methodId = cleanText(body.methodId, 40);
  const amount =
    Number.isFinite(Number(body.amount)) && Number(body.amount) > 0
      ? Math.round(Number(body.amount) * 100) / 100
      : 218.4;

  const receiptFor = (methodLabel) => {
    const receipt = {
      id: `pay-${crypto.randomBytes(4).toString('hex')}`,
      amount,
      paidAt: new Date().toISOString(),
      methodLabel,
      confirmation: `HP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    };
    payments.push(receipt);
    return receipt;
  };

  if (methodId === 'visa-4021') {
    sendJson(res, 402, {
      ok: false,
      code: 'card_expired',
      message:
        'That card expired in November. Nothing was charged. Pick your other card below, or use a new one.',
    });
    return;
  }

  if (methodId === 'visa-7340') {
    sendJson(res, 200, {
      ok: true,
      receipt: receiptFor('Visa ending 7340 · Harbor Point Credit Union · checking'),
    });
    return;
  }

  if (methodId === 'new') {
    const card = body.card && typeof body.card === 'object' ? body.card : {};
    const digits = String(card.number || '').replace(/\D/g, '');
    const expiryDigits = String(card.expiry || '').replace(/\D/g, '');
    const cvc = String(card.cvc || '').replace(/\D/g, '');
    const name = cleanText(card.name, 120);
    const month = Number(expiryDigits.slice(0, 2));
    const valid =
      (digits.length === 15 || digits.length === 16) &&
      expiryDigits.length === 4 &&
      month >= 1 &&
      month <= 12 &&
      cvc.length >= 3 &&
      cvc.length <= 4 &&
      name.length > 0;
    if (!valid) {
      sendJson(res, 400, {
        ok: false,
        code: 'invalid_card',
        message: 'Please check the card number, expiry, and security code. Nothing was charged.',
      });
      return;
    }
    const last4 = digits.slice(-4);
    if (digits === '4000000000000002') {
      sendJson(res, 402, {
        ok: false,
        code: 'card_declined',
        message:
          "Your bank didn't approve this payment. Nothing was charged. Try another card — it only takes a few seconds.",
      });
      return;
    }
    let brand = 'Card';
    if (digits.startsWith('4')) brand = 'Visa';
    else if (digits.startsWith('5') || digits.startsWith('2')) brand = 'Mastercard';
    else if (digits.startsWith('3')) brand = 'American Express';
    else if (digits.startsWith('6')) brand = 'Discover';
    sendJson(res, 200, { ok: true, receipt: receiptFor(`${brand} ending ${last4}`) });
    return;
  }

  sendJson(res, 400, {
    ok: false,
    code: 'invalid_method',
    message: 'Please choose a saved card or enter a new one. Nothing was charged.',
  });
}

async function handleApi(req, res, url) {
  const method = req.method || 'GET';
  if (method === 'OPTIONS') {
    res.writeHead(204, { ...CORS_HEADERS, 'Content-Length': '0' });
    res.end();
    return;
  }

  const pathname = url.pathname.replace(/\/+$/, '') || '/';

  if (pathname === '/api/health') {
    if (method !== 'GET' && method !== 'HEAD') {
      sendJson(res, 405, { ok: false, code: 'method_not_allowed', message: 'Use GET.' }, { Allow: 'GET' });
      return;
    }
    sendJson(res, 200, {
      ok: true,
      service: 'harbor-pine',
      claims: claims.length,
      payments: payments.length,
      uptimeSeconds: Math.round(process.uptime()),
    });
    return;
  }

  if (pathname === '/api/claims') {
    if (method === 'GET' || method === 'HEAD') {
      sendJson(res, 200, claims.map(publicClaim));
      return;
    }
    if (method === 'POST') {
      try {
        const body = await readJsonBody(req);
        handleCreateClaim(req, res, body);
      } catch (err) {
        if (err?.code === 'too_large') {
          sendJson(res, 413, {
            ok: false,
            code: 'too_large',
            message: 'That claim is too large to send with its photos. Nothing was lost on your phone.',
          });
        } else {
          sendJson(res, 400, {
            ok: false,
            code: 'bad_json',
            message: 'Could not read that request. Nothing was sent.',
          });
        }
      }
      return;
    }
    sendJson(res, 405, { ok: false, code: 'method_not_allowed', message: 'Use GET or POST.' }, { Allow: 'GET, POST' });
    return;
  }

  const claimRoute = pathname.match(/^\/api\/claims\/([^/]+)(?:\/(approve|messages))?$/);
  if (claimRoute) {
    let claimId = '';
    try {
      claimId = decodeURIComponent(claimRoute[1]);
    } catch {
      claimId = claimRoute[1];
    }
    const action = claimRoute[2];
    const claim = claimsById.get(claimId);

    if (!action) {
      if (method !== 'GET' && method !== 'HEAD') {
        sendJson(res, 405, { ok: false, code: 'method_not_allowed', message: 'Use GET.' }, { Allow: 'GET' });
        return;
      }
      if (!claim) {
        sendJson(res, 404, { ok: false, code: 'not_found', message: 'No claim with that id.' });
        return;
      }
      sendJson(res, 200, publicClaim(claim));
      return;
    }

    if (method !== 'POST') {
      sendJson(res, 405, { ok: false, code: 'method_not_allowed', message: 'Use POST.' }, { Allow: 'POST' });
      return;
    }

    if (action === 'approve') {
      try {
        await readJsonBody(req, 64 * 1024);
      } catch {
        // Approval body is optional for this small server.
      }
      if (claim) claim.approvedAt = new Date().toISOString();
      sendJson(res, 200, { ok: true, claimId, persisted: !!claim });
      return;
    }

    if (action === 'messages') {
      let body;
      try {
        body = await readJsonBody(req, 256 * 1024);
      } catch (err) {
        sendJson(res, err?.code === 'too_large' ? 413 : 400, {
          ok: false,
          code: err?.code || 'bad_request',
          message: 'Could not read that message. It is still on your phone and will try again.',
        });
        return;
      }
      const text = cleanText(body.body, 4000);
      if (!text) {
        sendJson(res, 400, { ok: false, code: 'empty_message', message: 'A message needs some text.' });
        return;
      }
      const messageId = cleanText(body.id, 120) || `msg-${crypto.randomBytes(4).toString('hex')}`;
      if (!claim) {
        sendJson(res, 200, { ok: true, duplicate: false, persisted: false, messageId });
        return;
      }
      if (!Array.isArray(claim.messages)) claim.messages = [];
      const duplicate = claim.messages.some((m) => m.id === messageId);
      if (!duplicate) {
        claim.messages.push({
          id: messageId,
          from: 'you',
          author: 'You',
          body: text,
          at: cleanText(body.at, 80) || new Date().toISOString(),
        });
      }
      sendJson(res, 200, { ok: true, duplicate, persisted: true, messageId });
      return;
    }
  }

  if (pathname === '/api/payments') {
    if (method === 'GET' || method === 'HEAD') {
      sendJson(res, 200, payments);
      return;
    }
    if (method === 'POST') {
      try {
        const body = await readJsonBody(req, 128 * 1024);
        handlePayment(req, res, body);
      } catch (err) {
        sendJson(res, err?.code === 'too_large' ? 413 : 400, {
          ok: false,
          code: err?.code || 'bad_request',
          message: 'Could not read that payment. Nothing was charged.',
        });
      }
      return;
    }
    sendJson(res, 405, { ok: false, code: 'method_not_allowed', message: 'Use POST.' }, { Allow: 'POST' });
    return;
  }

  sendJson(res, 404, { ok: false, code: 'not_found', message: 'That API route does not exist.' });
}

/* ------------------------------------------------------------------ */
/* Static files                                                        */
/* ------------------------------------------------------------------ */

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
};

const COMPRESSIBLE = new Set([
  '.html', '.htm', '.js', '.mjs', '.css', '.json', '.map', '.txt', '.xml',
  '.webmanifest', '.svg',
]);

/** file path -> { mtimeMs, size, gz?, gzEtag? } */
const gzipCache = new Map();

function cacheControlFor(pathname) {
  if (pathname === '/' || pathname === '/index.html') return 'no-cache';
  if (pathname === '/film-audio.mp3') return 'no-cache';
  if (pathname.startsWith('/_expo/static/')) return 'public, max-age=31536000, immutable';
  const ext = path.extname(pathname).toLowerCase();
  if (['.js', '.css', '.woff', '.woff2', '.ttf', '.otf'].includes(ext)) {
    return 'public, max-age=86400, must-revalidate';
  }
  if (['.png', '.jpg', '.jpeg', '.webp', '.svg', '.ico'].includes(ext)) {
    return 'public, max-age=86400';
  }
  return 'public, max-age=0, must-revalidate';
}

function parseRange(rangeHeader, size) {
  if (!rangeHeader || typeof rangeHeader !== 'string') return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match) return { invalid: true };
  const [, a, b] = match;
  if (!a && !b) return { invalid: true };
  if (!a) {
    const suffix = Number(b);
    if (!Number.isFinite(suffix) || suffix <= 0) return { invalid: true };
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(a);
  const end = b ? Math.min(Number(b), size - 1) : size - 1;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) {
    return { invalid: true };
  }
  return { start, end };
}

async function serveFile(req, res, filePath, pathname, { spaFallback = false } = {}) {
  let stat;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    stat = null;
  }
  if (!stat || !stat.isFile()) {
    if (spaFallback) return serveFile(req, res, INDEX_FILE, '/index.html');
    sendText(res, 404, 'Not found.');
    return;
  }

  const method = req.method || 'GET';
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME_TYPES[ext] || 'application/octet-stream';
  const baseHeaders = {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': cacheControlFor(pathname),
    'Accept-Ranges': ext === '.mp3' || ext === '.mp4' || ext === '.webm' ? 'bytes' : 'none',
  };

  const size = stat.size;
  const mtime = Math.floor(stat.mtimeMs);
  const rawEtag = `W/"${size.toString(16)}-${mtime.toString(16)}"`;
  const acceptsGzip =
    COMPRESSIBLE.has(ext) &&
    typeof req.headers['accept-encoding'] === 'string' &&
    req.headers['accept-encoding'].includes('gzip') &&
    !req.headers.range;
  const gzEtag = `W/"${size.toString(16)}-${mtime.toString(16)}-gz"`;
  const chosenEtag = acceptsGzip ? gzEtag : rawEtag;

  if (acceptsGzip) baseHeaders.Vary = 'Accept-Encoding';

  if (req.headers['if-none-match'] && req.headers['if-none-match'] === chosenEtag) {
    res.writeHead(304, { ...baseHeaders, ETag: chosenEtag });
    res.end();
    return;
  }

  const range = ext === '.mp3' && req.headers.range ? parseRange(req.headers.range, size) : null;
  if (range?.invalid) {
    res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${size}` });
    res.end();
    return;
  }

  let buffer;
  try {
    buffer = await fsp.readFile(filePath);
  } catch {
    sendText(res, 500, 'Could not read that file.');
    return;
  }

  if (acceptsGzip && buffer.length >= 1024) {
    const cached = gzipCache.get(filePath);
    if (cached && cached.mtimeMs === mtime && cached.size === size && cached.gz) {
      buffer = cached.gz;
    } else {
      const gz = await gzip(buffer, { level: 6 });
      if (gzipCache.size > 64) gzipCache.clear();
      gzipCache.set(filePath, { mtimeMs: mtime, size, gz });
      buffer = gz;
    }
    baseHeaders['Content-Encoding'] = 'gzip';
    baseHeaders.ETag = gzEtag;
    res.writeHead(200, { ...baseHeaders, 'Content-Length': buffer.length });
    res.end(method === 'HEAD' ? undefined : buffer);
    return;
  }

  if (range) {
    const chunk = buffer.subarray(range.start, range.end + 1);
    res.writeHead(206, {
      ...baseHeaders,
      ETag: rawEtag,
      'Content-Range': `bytes ${range.start}-${range.end}/${size}`,
      'Content-Length': chunk.length,
    });
    res.end(method === 'HEAD' ? undefined : chunk);
    return;
  }

  res.writeHead(200, { ...baseHeaders, ETag: rawEtag, 'Content-Length': buffer.length });
  res.end(method === 'HEAD' ? undefined : buffer);
}

async function handleStatic(req, res, url) {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    sendText(res, 405, 'Method not allowed.', { Allow: 'GET, HEAD' });
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    sendText(res, 400, 'Bad request.');
    return;
  }
  if (pathname === '' || pathname === '/') pathname = '/index.html';

  const rel = pathname.replace(/^\/+/, '');
  const filePath = path.resolve(DIST_DIR, rel);
  if (filePath !== DIST_DIR && !filePath.startsWith(DIST_DIR + path.sep)) {
    sendText(res, 403, 'Forbidden.');
    return;
  }

  let stat = null;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    stat = null;
  }

  if (stat && stat.isFile()) {
    await serveFile(req, res, filePath, pathname);
    return;
  }

  // Client-side routes (for example /claim/HP-C-123 or /bill/pay) get the app shell.
  const ext = path.extname(pathname);
  const wantsHtml = (req.headers.accept || '').includes('text/html') || !ext;
  if (!stat && !ext && wantsHtml) {
    let hasIndex = false;
    try {
      const s = await fsp.stat(INDEX_FILE);
      hasIndex = s.isFile();
    } catch {
      hasIndex = false;
    }
    if (!hasIndex) {
      sendText(res, 503, 'The app has not been built yet. Run ./build, then start the server again.');
      return;
    }
    await serveFile(req, res, INDEX_FILE, '/index.html');
    return;
  }

  if (!ext) {
    // Asset-less directory request that isn't the app shell.
    sendText(res, 404, 'Not found.');
    return;
  }
  sendText(res, 404, 'Not found.');
}

/* ------------------------------------------------------------------ */
/* Server                                                              */
/* ------------------------------------------------------------------ */

const server = http.createServer(async (req, res) => {
  const started = performance.now();
  let url;
  try {
    url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  } catch {
    sendText(res, 400, 'Bad request.');
    return;
  }

  const isApi = url.pathname === '/api' || url.pathname.startsWith('/api/');
  if (isApi) {
    res.on('finish', () => {
      const ms = Math.round(performance.now() - started);
      console.info(`[api] ${req.method} ${url.pathname} -> ${res.statusCode} (${ms}ms)`);
    });
    try {
      await handleApi(req, res, url);
    } catch (err) {
      console.error('[api] unexpected error:', err);
      if (!res.headersSent) {
        sendJson(res, 500, {
          ok: false,
          code: 'server_error',
          message: 'Something went wrong on our side. Nothing was charged or lost. Please try again.',
        });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
    return;
  }

  try {
    await handleStatic(req, res, url);
  } catch (err) {
    console.error('[static] unexpected error:', err);
    if (!res.headersSent) sendText(res, 500, 'Something went wrong.');
    else if (!res.writableEnded) res.end();
  }
});

server.keepAliveTimeout = 65_000;
server.headersTimeout = 70_000;

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Try a different one: ./run --port ${PORT + 1}`);
  } else {
    console.error('Server error:', err.message);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const shownHost = HOST === '0.0.0.0' || HOST === '::' ? 'localhost' : HOST;
  console.info(`Harbor & Pine is running at http://${shownHost}:${PORT}`);
  console.info(`  Film:  http://${shownHost}:${PORT}/?film=1`);
  console.info(`  API:   http://${shownHost}:${PORT}/api/health`);
  console.info('  Press Ctrl+C to stop.');
});

function shutdown() {
  console.info('\nStopping Harbor & Pine…');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
