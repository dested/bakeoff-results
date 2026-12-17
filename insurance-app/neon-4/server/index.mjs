import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  createInitialState,
  inferPolicyAndDetails,
  buildFirstAdjusterReply,
  buildFollowUpAdjusterReply,
} from './seed.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function parseArgs(argv) {
  let port = Number(process.env.PORT || 3000);
  let host = process.env.HOST || '127.0.0.1';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port' && argv[i + 1]) {
      port = Number(argv[i + 1]);
      i++;
    } else if (argv[i].startsWith('--port=')) {
      port = Number(argv[i].split('=')[1]);
    } else if (argv[i] === '--host' && argv[i + 1]) {
      host = argv[i + 1];
      i++;
    }
  }
  if (!Number.isFinite(port) || port <= 0) {
    port = 3000;
  }
  return { port, host };
}

// Per-session in-memory stores. Normal traffic & automated API checks use 'default'.
// Film recordings (?film=1) pass an X-Session-Id so repeated film captures start fresh
// without polluting the default session.
const sessions = new Map();
const pendingTimers = new Set();

function scheduleTimer(fn, ms) {
  const handle = setTimeout(() => {
    pendingTimers.delete(handle);
    try {
      fn();
    } catch (err) {
      console.error('[Harbor&Pine API] timer error:', err);
    }
  }, ms);
  pendingTimers.add(handle);
  return handle;
}

function getSessionId(req) {
  const raw = req.headers['x-session-id'];
  if (typeof raw === 'string' && raw.trim().length > 0 && raw.length <= 80) {
    return raw.trim();
  }
  return 'default';
}

function getStore(sessionId) {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, createInitialState(new Date()));
  }
  return sessions.get(sessionId);
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Session-Id',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed);
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function isFutureExpiry(expiryStr) {
  const match = String(expiryStr || '').trim().match(/^(\d{1,2})\s*\/\s*(\d{2}|\d{4})$/);
  if (!match) return false;
  const month = Number(match[1]);
  let year = Number(match[2]);
  if (month < 1 || month > 12) return false;
  if (year < 100) year += 2000;
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
}

function handleApi(req, res, urlObj) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Session-Id',
    });
    res.end();
    return;
  }

  const sessionId = getSessionId(req);
  const store = getStore(sessionId);
  const pathname = urlObj.pathname;

  // Health check
  if (req.method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      company: 'Harbor & Pine Mutual',
      serverTime: new Date().toISOString(),
    });
    return;
  }

  // Full bootstrap state
  if (req.method === 'GET' && pathname === '/api/bootstrap') {
    sendJson(res, 200, {
      customer: store.customer,
      policies: store.policies,
      coverageScenarios: store.coverageScenarios,
      claims: store.claims,
      billing: store.billing,
      serverTime: new Date().toISOString(),
    });
    return;
  }

  // GET /api/claims — directly returns array of all arrived claims
  if (req.method === 'GET' && pathname === '/api/claims') {
    sendJson(res, 200, store.claims);
    return;
  }

  // POST /api/claims — idempotent claim intake + automated adjuster response
  if (req.method === 'POST' && pathname === '/api/claims') {
    readJsonBody(req)
      .then((body) => {
        const clientClaimId =
          typeof body.clientClaimId === 'string' && body.clientClaimId.trim()
            ? body.clientClaimId.trim()
            : `srv-${crypto.randomUUID()}`;

        // Strict idempotency check: never duplicate a claim with the same clientClaimId
        const existing = store.claims.find((c) => c.clientClaimId === clientClaimId);
        if (existing) {
          sendJson(res, 200, { claim: existing, duplicate: true });
          return;
        }

        const nowIso = new Date().toISOString();
        const inferred = inferPolicyAndDetails(body);
        const seq = store.nextClaimSeq++;
        const year = new Date().getFullYear();
        const claimNumber = `CLM-${year}-${String(seq).padStart(4, '0')}`;

        const photos = Array.isArray(body.photos)
          ? body.photos.slice(0, 8).map((p, idx) => ({
              id: p.id || `ph-${seq}-${idx + 1}`,
              uri: p.uri || null,
              assetKey: p.assetKey || null,
              caption: p.caption || 'Submitted photo',
              takenAt: p.takenAt || nowIso,
            }))
          : [];

        const whatText = String(body.what || 'Incident reported').trim();
        const whereText = String(body.where || 'Cedar Bay / Lake area').trim();
        const whenText = String(body.when || 'Just now').trim();
        const noteText = String(body.note || '').trim();

        const initialCustomerText = [
          `Reported: ${whatText}`,
          `Location: ${whereText}`,
          `Time: ${whenText}`,
          body.drivable === false ? 'Vehicle is not drivable — tow requested.' : null,
          body.anyoneElse === true
            ? `Other party involved${body.otherPartyInfo ? `: ${body.otherPartyInfo}` : '.'}`
            : null,
          noteText ? `Note: ${noteText}` : null,
        ]
          .filter(Boolean)
          .join('\n');

        const newClaim = {
          id: claimNumber,
          claimNumber,
          clientClaimId,
          what: whatText,
          where: whereText,
          when: whenText,
          note: noteText,
          safe: body.safe !== false,
          anyoneElse: Boolean(body.anyoneElse),
          otherPartyInfo: body.otherPartyInfo ? String(body.otherPartyInfo) : '',
          drivable: typeof body.drivable === 'boolean' ? body.drivable : null,
          policyId: body.policyId || inferred.policyId,
          assetName: body.assetName || inferred.assetName,
          category: body.category || inferred.category,
          status: 'Received — Adjuster reviewing',
          waitingOn: 'adjuster',
          waitingSummary: `${inferred.adjuster.name} received your report and is reviewing it now.`,
          nextStep: `${inferred.adjuster.name} will message you here shortly with your next steps and local repair options.`,
          deductibleLabel: inferred.deductibleLabel,
          coverageSummary: inferred.coverageSummary,
          createdAt: body.createdAt || nowIso,
          receivedAt: nowIso,
          updatedAt: nowIso,
          adjuster: inferred.adjuster,
          adjusterTyping: false,
          photos,
          timeline: [
            { step: 'Claim received by Harbor & Pine', state: 'done', detail: 'Just now' },
            { step: `${inferred.adjuster.name} reviewing`, state: 'active', detail: 'In progress' },
            { step: 'Repair & coverage confirmed', state: 'upcoming', detail: 'Next' },
            { step: 'Payment sent', state: 'upcoming', detail: 'After repair estimate' },
          ],
          messages: [
            {
              id: `msg-${seq}-init`,
              sender: 'customer',
              senderName: store.customer.fullName,
              text: initialCustomerText,
              photos,
              createdAt: body.createdAt || nowIso,
            },
          ],
          payout: null,
        };

        store.claims.unshift(newClaim);

        // Schedule realistic live adjuster first response (~3.2s after arrival)
        scheduleTimer(() => {
          const target = store.claims.find((c) => c.id === claimNumber);
          if (!target) return;
          target.adjusterTyping = true;
          target.updatedAt = new Date().toISOString();
        }, 1600);

        scheduleTimer(() => {
          const target = store.claims.find((c) => c.id === claimNumber);
          if (!target) return;
          const reply = buildFirstAdjusterReply(target);
          const replyIso = new Date().toISOString();
          target.adjusterTyping = false;
          target.messages.push({
            id: `msg-${seq}-adj-1`,
            sender: 'adjuster',
            senderName: reply.senderName,
            senderRole: reply.senderRole,
            text: reply.text,
            photos: [],
            createdAt: replyIso,
          });
          target.status = 'Adjuster responded';
          target.waitingSummary = `${target.adjuster.name} sent your first update — open the thread to reply.`;
          target.nextStep =
            target.drivable === false
              ? 'North Shore Towing is on the way. Let Dan know in the thread if you need a rental car.'
              : `Reply to ${target.adjuster.name} below whenever you are ready to schedule repairs or a rental.`;
          target.timeline = [
            { step: 'Claim received by Harbor & Pine', state: 'done', detail: 'Confirmed' },
            { step: `${target.adjuster.name} reviewed & replied`, state: 'done', detail: 'Just now' },
            { step: 'Repair shop & rental setup', state: 'active', detail: 'Ready when you are' },
            { step: 'Payment sent', state: 'upcoming', detail: 'Direct to shop or your bank' },
          ];
          target.updatedAt = replyIso;
        }, 3200);

        sendJson(res, 201, { claim: newClaim, duplicate: false });
      })
      .catch((err) => {
        sendJson(res, err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400, {
          error: err.message || 'Bad request',
        });
      });
    return;
  }

  // GET /api/claims/:id
  const claimGetMatch = pathname.match(/^\/api\/claims\/([^/]+)$/);
  if (req.method === 'GET' && claimGetMatch) {
    const id = decodeURIComponent(claimGetMatch[1]);
    const claim = store.claims.find((c) => c.id === id || c.claimNumber === id);
    if (!claim) {
      sendJson(res, 404, { error: 'Claim not found' });
      return;
    }
    sendJson(res, 200, claim);
    return;
  }

  // POST /api/claims/:id/messages
  const msgMatch = pathname.match(/^\/api\/claims\/([^/]+)\/messages$/);
  if (req.method === 'POST' && msgMatch) {
    const id = decodeURIComponent(msgMatch[1]);
    const claim = store.claims.find((c) => c.id === id || c.claimNumber === id);
    if (!claim) {
      sendJson(res, 404, { error: 'Claim not found' });
      return;
    }
    readJsonBody(req)
      .then((body) => {
        const clientMessageId =
          typeof body.clientMessageId === 'string' && body.clientMessageId.trim()
            ? body.clientMessageId.trim()
            : `msg-${crypto.randomUUID()}`;

        const existingMsg = claim.messages.find((m) => m.clientMessageId === clientMessageId);
        if (existingMsg) {
          sendJson(res, 200, { claim, message: existingMsg, duplicate: true });
          return;
        }

        const text = String(body.text || '').trim();
        const photos = Array.isArray(body.photos) ? body.photos.slice(0, 6) : [];
        if (!text && photos.length === 0) {
          sendJson(res, 400, { error: 'Message text or photo is required' });
          return;
        }

        const nowIso = new Date().toISOString();
        const newMsg = {
          id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          clientMessageId,
          sender: 'customer',
          senderName: store.customer.fullName,
          text: text || 'Attached a photo.',
          photos,
          createdAt: nowIso,
        };
        claim.messages.push(newMsg);
        if (photos.length > 0) {
          claim.photos.push(...photos);
        }
        claim.updatedAt = nowIso;

        const followUp = buildFollowUpAdjusterReply(claim, text, photos.length > 0);
        if (followUp.markResolvedWaiting && claim.waitingOn === 'customer') {
          claim.waitingOn = 'adjuster';
          claim.status = 'Estimate received — Dan reviewing';
          claim.waitingSummary = 'Estimate received! Dan is reviewing it now.';
          claim.nextStep = 'Dan will confirm approval shortly and deposit $2,640 to Checking •••• 4821.';
          claim.timeline = [
            { step: 'Claim received', state: 'done', detail: claim.when },
            { step: 'Dan inspected boathouse', state: 'done', detail: 'Completed' },
            { step: 'Roofer estimate received', state: 'done', detail: 'Just now' },
            { step: 'Payout approval ($2,640)', state: 'active', detail: 'Dan reviewing now' },
          ];
        }

        scheduleTimer(() => {
          claim.adjusterTyping = true;
          claim.updatedAt = new Date().toISOString();
        }, 700);

        scheduleTimer(() => {
          const replyIso = new Date().toISOString();
          claim.adjusterTyping = false;
          claim.messages.push({
            id: `msg-adj-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            sender: 'adjuster',
            senderName: claim.adjuster.name,
            senderRole: claim.adjuster.role,
            text: followUp.text,
            photos: [],
            createdAt: replyIso,
          });
          if (followUp.markResolvedWaiting) {
            claim.status = 'Payout approved ($2,640)';
            claim.waitingOn = 'none';
            claim.waitingSummary = '$2,640.00 approved — depositing to Checking •••• 4821 within 2 business days.';
            claim.nextStep = 'Nothing else needed from you. You will get a confirmation once the deposit clears.';
            claim.timeline = [
              { step: 'Claim received', state: 'done', detail: claim.when },
              { step: 'Dan inspected boathouse', state: 'done', detail: 'Completed' },
              { step: 'Roofer estimate approved', state: 'done', detail: 'Just now' },
              { step: 'Payout approved ($2,640)', state: 'done', detail: 'Depositing to •••• 4821' },
            ];
          }
          claim.updatedAt = replyIso;
        }, 2300);

        sendJson(res, 201, { claim, message: newMsg, duplicate: false });
      })
      .catch((err) => {
        sendJson(res, 400, { error: err.message || 'Invalid body' });
      });
    return;
  }

  // GET /api/billing
  if (req.method === 'GET' && pathname === '/api/billing') {
    sendJson(res, 200, store.billing);
    return;
  }

  // POST /api/billing/pay
  if (req.method === 'POST' && pathname === '/api/billing/pay') {
    readJsonBody(req)
      .then((body) => {
        const billing = store.billing;
        if (billing.status === 'paid') {
          sendJson(res, 200, { ok: true, alreadyPaid: true, receipt: billing.lastReceipt, billing });
          return;
        }

        let method = billing.paymentMethods.find((m) => m.id === body.methodId);

        // Allow adding a new payment method inline
        if (body.newMethod && body.newMethod.last4) {
          const nm = {
            id: `pm-new-${Date.now()}`,
            type: body.newMethod.type === 'bank' ? 'bank' : 'card',
            brand: body.newMethod.brand || (body.newMethod.type === 'bank' ? 'Checking' : 'Card'),
            last4: String(body.newMethod.last4).slice(-4),
            label:
              body.newMethod.label ||
              `${body.newMethod.brand || 'Card'} •••• ${String(body.newMethod.last4).slice(-4)}`,
            bank: body.newMethod.bank || 'Personal Account',
            expiry: body.newMethod.expiry || null,
            isExpiredOnBank: false,
          };
          billing.paymentMethods.push(nm);
          billing.defaultMethodId = nm.id;
          method = nm;
        }

        if (!method) {
          sendJson(res, 400, {
            ok: false,
            code: 'METHOD_NOT_FOUND',
            title: 'Please choose a payment method',
            message: 'Select one of your saved accounts or enter a card to pay your bill.',
          });
          return;
        }

        // If user updated expiration date inline on the expired Visa card
        if (method.id === 'pm-visa-9014' && body.updatedExpiry) {
          if (!isFutureExpiry(body.updatedExpiry)) {
            sendJson(res, 402, {
              ok: false,
              code: 'INVALID_EXPIRY',
              title: 'That expiration date is in the past — nothing was charged',
              message:
                'Check the month and year on the front of your card (for example, 11/29) and try again, or switch to Checking •••• 4821.',
              canUpdateExpiry: true,
              suggestedAlternativeMethodId: 'pm-checking-4821',
            });
            return;
          }
          method.expiry = String(body.updatedExpiry).trim();
          method.isExpiredOnBank = false;
        }

        // Simulate realistic calm bank decline for the outdated card on file
        if (method.isExpiredOnBank || body.simulateDecline === true) {
          sendJson(res, 402, {
            ok: false,
            code: 'CARD_EXPIRED',
            title: 'Your payment didn\'t go through — nothing was charged',
            message: `First Lake Bank paused this charge on ${method.label} because the expiration date on file (${method.expiry || '11/26'}) is out of date. Your policies are still active, and you still have ${billing.dueInDays} days left before ${billing.dueDate}.`,
            canUpdateExpiry: method.type === 'card',
            failedMethodId: method.id,
            suggestedAlternativeMethodId: 'pm-checking-4821',
          });
          return;
        }

        // Payment succeeds cleanly
        const paidAt = new Date();
        const receipt = {
          id: `RCP-${paidAt.getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`,
          amount: billing.amountDue,
          paidAt: paidAt.toISOString(),
          paidDateLabel: paidAt.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
          methodId: method.id,
          methodLabel: method.label,
        };
        billing.status = 'paid';
        billing.defaultMethodId = method.id;
        billing.lastReceipt = receipt;
        billing.history.unshift({
          id: billing.billId,
          date: receipt.paidDateLabel,
          amount: billing.amountDue,
          status: 'Paid',
          method: method.label,
        });

        sendJson(res, 200, { ok: true, receipt, billing });
      })
      .catch((err) => {
        sendJson(res, 400, { ok: false, error: err.message || 'Bad request' });
      });
    return;
  }

  // Toggle autopay
  if (req.method === 'POST' && pathname === '/api/billing/autopay') {
    readJsonBody(req)
      .then((body) => {
        store.billing.autopayEnabled = Boolean(body.enabled);
        sendJson(res, 200, { ok: true, billing: store.billing });
      })
      .catch(() => sendJson(res, 400, { error: 'Bad request' }));
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
}

function serveStaticFile(req, res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isHashedAsset =
      filePath.includes('/_expo/static/') || filePath.includes('/assets/');
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Cache-Control': isHashedAsset
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500);
      }
      res.end();
    });
  });
}

function handleStatic(req, res, urlObj) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method not allowed');
    return;
  }

  let relPath = decodeURIComponent(urlObj.pathname);
  if (relPath === '/') relPath = '/index.html';

  // Prevent path traversal
  const resolved = path.resolve(DIST_DIR, `.${relPath}`);
  if (!resolved.startsWith(DIST_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
    serveStaticFile(req, res, resolved);
    return;
  }

  // Try .html extension
  if (fs.existsSync(`${resolved}.html`) && fs.statSync(`${resolved}.html`).isFile()) {
    serveStaticFile(req, res, `${resolved}.html`);
    return;
  }

  // SPA fallback for Expo Router web routes
  const indexHtml = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtml)) {
    serveStaticFile(req, res, indexHtml);
    return;
  }

  res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Web export not found in dist/. Run ./build first.');
}

const { port, host } = parseArgs(process.argv.slice(2));

const server = http.createServer((req, res) => {
  try {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);
    if (urlObj.pathname.startsWith('/api/')) {
      handleApi(req, res, urlObj);
      return;
    }
    handleStatic(req, res, urlObj);
  } catch (err) {
    console.error('[Harbor&Pine server] error:', err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Internal server error' });
    }
  }
});

server.listen(port, host, () => {
  console.log(`Harbor & Pine server listening at http://${host}:${port}/`);
});

function shutdown() {
  for (const t of pendingTimers) clearTimeout(t);
  pendingTimers.clear();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
