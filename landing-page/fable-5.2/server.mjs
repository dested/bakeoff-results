// Porchlight: a small static server with one real endpoint for the email list.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, 'dist');
const args = process.argv.slice(2);
let port = 8080;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port' && args[i + 1]) port = Number(args[++i]);
  else if (args[i].startsWith('--port=')) port = Number(args[i].slice(7));
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json',
};
const TEXT = new Set(['.html', '.css', '.js', '.svg', '.txt', '.json']);

// Read everything once, compress the text once. The site is tiny.
const cache = new Map();
function load(dir, base = '') {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name), rel = base + '/' + name;
    if (fs.statSync(full).isDirectory()) { load(full, rel); continue; }
    const ext = path.extname(name).toLowerCase();
    const raw = fs.readFileSync(full);
    const entry = { raw, type: TYPES[ext] || 'application/octet-stream' };
    if (TEXT.has(ext)) {
      entry.br = zlib.brotliCompressSync(raw);
      entry.gz = zlib.gzipSync(raw, { level: 9 });
    }
    cache.set(rel, entry);
  }
}
if (!fs.existsSync(root)) { console.error('dist/ is missing. Run ./build first.'); process.exit(1); }
load(root);

const LOCAL = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const DOMAIN = /^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;
function validEmail(v) {
  if (typeof v !== 'string') return false;
  v = v.trim();
  if (!v || v.length > 254 || /\s/.test(v)) return false;
  const parts = v.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || local.length > 64 || !LOCAL.test(local)) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  return DOMAIN.test(domain);
}
const list = new Set();
const listFile = path.join(os.tmpdir(), 'porchlight-list.txt');

function json(res, code, body) {
  const s = JSON.stringify(body);
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(s) });
  res.end(s);
}

const server = http.createServer((req, res) => {
  try { handle(req, res); } catch { try { res.writeHead(400); res.end('Bad request'); } catch {} }
});
function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/list') {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method' });
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      let email = '';
      try { email = String(JSON.parse(body).email || '').trim(); } catch { return json(res, 400, { ok: false, error: 'bad-request' }); }
      if (!validEmail(email)) return json(res, 422, { ok: false, error: 'invalid' });
      const key = email.toLowerCase();
      const already = list.has(key);
      if (!already) {
        list.add(key);
        try { fs.appendFileSync(listFile, new Date().toISOString() + '\t' + email + '\n'); } catch {}
      }
      json(res, 200, { ok: true, already, email });
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let p = decodeURIComponent(url.pathname);
  if (p === '/' || p === '') p = '/index.html';
  const entry = cache.get(p);
  if (!entry) {
    const nf = cache.get('/index.html');
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end(nf ? 'Not found. The only page here is /.' : 'Not found');
  }
  const headers = {
    'Content-Type': entry.type,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': p.startsWith('/fonts/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  };
  let out = entry.raw;
  const ae = String(req.headers['accept-encoding'] || '');
  if (entry.br && /\bbr\b/.test(ae)) { out = entry.br; headers['Content-Encoding'] = 'br'; headers['Vary'] = 'Accept-Encoding'; }
  else if (entry.gz && /\bgzip\b/.test(ae)) { out = entry.gz; headers['Content-Encoding'] = 'gzip'; headers['Vary'] = 'Accept-Encoding'; }
  headers['Content-Length'] = out.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : out);
}
server.listen(port, '127.0.0.1', () => console.log(`Porchlight is at http://127.0.0.1:${port}/`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
