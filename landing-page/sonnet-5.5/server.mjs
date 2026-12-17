// Serves dist/ and answers the email form. No dependencies.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
const dataDir = process.env.PORCHLIGHT_DATA || path.join(root, 'data');

const args = process.argv.slice(2);
let port = Number(process.env.PORT) || 8080, host = '127.0.0.1';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port' || args[i] === '-p') port = Number(args[++i]);
  else if (args[i].startsWith('--port=')) port = Number(args[i].slice(7));
  else if (args[i] === '--host') host = args[++i];
}
if (!Number.isInteger(port) || port < 0 || port > 65535) { console.error('usage: ./run --port <n>'); process.exit(2); }

// The same validator the page uses (src/email.js is a plain script).
const checkEmail = new Function(fs.readFileSync(path.join(root, 'src/email.js'), 'utf8') + '\nreturn checkEmail;')();

// Sign-ups: appended to data/signups.jsonl. Nothing is sent anywhere.
const seen = new Set();
const signupFile = path.join(dataDir, 'signups.jsonl');
try {
  for (const line of fs.readFileSync(signupFile, 'utf8').split('\n')) {
    if (line.trim()) { try { seen.add(JSON.parse(line).email); } catch {} }
  }
} catch {}
function record(email) {
  if (seen.has(email)) return 'exists';
  seen.add(email);
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.appendFileSync(signupFile, JSON.stringify({ email, at: new Date().toISOString() }) + '\n');
  } catch (e) { console.error('could not save sign-up:', e.message); }
  return 'added';
}

const hits = new Map();
function limited(ip) {
  const now = Date.now(), win = (hits.get(ip) || []).filter((t) => now - t < 60000);
  win.push(now); hits.set(ip, win);
  return win.length > 20;
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webp': 'image/webp'
};
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
const baseHeaders = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'content-security-policy': CSP,
  'permissions-policy': 'camera=(), microphone=(), geolocation=()'
};

function send(res, status, headers, body) {
  res.writeHead(status, { ...baseHeaders, ...headers });
  res.end(body);
}
const json = (res, status, obj) => send(res, status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, JSON.stringify(obj));

function readBody(req, limit = 4096) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const page = (title, msg) => `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>${title}</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#130f0b;color:#f6ecd7;font:18px/1.6 system-ui,sans-serif;padding:24px"><main style="max-width:30em"><h1 style="font:400 2rem/1.1 Georgia,serif">${title}</h1><p>${msg}</p><p><a style="color:#ffd283" href="/#join">Back to Porchlight</a></p></main>`;

async function notify(req, res) {
  const ip = req.socket.remoteAddress || '';
  const wantsJson = /json/.test(req.headers['content-type'] || '') || /json/.test(req.headers.accept || '');
  const reply = (status, o) => {
    if (wantsJson) return json(res, status, o);
    return send(res, status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }, page(o.ok ? 'You’re on the list' : 'That didn’t work', o.message));
  };
  if (limited(ip)) return reply(429, { ok: false, message: 'That’s a lot of tries in a minute. Please wait a moment and try again.' });
  let raw;
  try { raw = await readBody(req); } catch { return reply(413, { ok: false, message: 'That request was too big.' }); }
  let input = {};
  try {
    if (/json/.test(req.headers['content-type'] || '')) input = JSON.parse(raw || '{}');
    else input = Object.fromEntries(new URLSearchParams(raw));
  } catch { return reply(400, { ok: false, message: 'We couldn’t read that. Please try again.' }); }
  if (input.website) return reply(200, { ok: true, status: 'added', message: 'You’re on the list. We’ll write once, on the day orders open.' }); // honeypot
  const r = checkEmail(input.email);
  if (!r.ok) return reply(422, { ok: false, message: r.message, suggest: r.suggest });
  const status = record(r.email);
  return reply(200, {
    ok: true, status,
    message: status === 'exists' ? 'That address is already on the list. We’ll write once, on the day orders open.' : 'You’re on the list. We’ll write once, on the day orders open.'
  });
}

const etagOf = (st) => `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;

function serveStatic(req, res, url) {
  let p;
  try { p = decodeURIComponent(url.pathname); } catch { return send(res, 400, {}, 'bad request'); }
  if (p.includes('\0')) return send(res, 400, {}, 'bad request');
  if (p.endsWith('/')) p += 'index.html';
  let file = path.join(dist, path.normalize(p));
  if (!file.startsWith(dist + path.sep)) return send(res, 403, {}, 'forbidden');
  let st;
  try { st = fs.statSync(file); if (st.isDirectory()) { file = path.join(file, 'index.html'); st = fs.statSync(file); } } catch { st = null; }
  if (!st) {
    return send(res, 404, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
      req.method === 'HEAD' ? '' : page('Nothing here', 'That page doesn’t exist. The lamp is on the home page.'));
  }
  const ext = path.extname(file).toLowerCase();
  const headers = { 'content-type': MIME[ext] || 'application/octet-stream', vary: 'accept-encoding' };
  headers['cache-control'] = ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache';
  headers.etag = etagOf(st);
  if (req.headers['if-none-match'] === headers.etag) return send(res, 304, headers, '');
  let body = file, enc = null;
  const ae = String(req.headers['accept-encoding'] || '');
  if (/\.(html|css|js|json|svg|txt)$/.test(file)) {
    if (/\bbr\b/.test(ae) && fs.existsSync(file + '.br')) { body = file + '.br'; enc = 'br'; }
    else if (/\bgzip\b/.test(ae) && fs.existsSync(file + '.gz')) { body = file + '.gz'; enc = 'gzip'; }
  }
  if (enc) headers['content-encoding'] = enc;
  const size = fs.statSync(body).size;
  headers['content-length'] = size;
  res.writeHead(200, { ...baseHeaders, ...headers });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(body).pipe(res);
}

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/notify') {
      if (req.method === 'POST') return void notify(req, res);
      return json(res, 405, { ok: false, message: 'Use POST.' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { allow: 'GET, HEAD' }, 'method not allowed');
    serveStatic(req, res, url);
  } catch (e) {
    console.error(e);
    try { send(res, 500, {}, 'server error'); } catch {}
  }
});
server.keepAliveTimeout = 30000;
server.listen(port, host, () => console.log(`Porchlight on http://${host}:${server.address().port}/`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
