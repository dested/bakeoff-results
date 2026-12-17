#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BookStore } from './lib/store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

const stores = new Map();
function getStore(req, urlObj) {
  let key = req.headers['x-foxglove-session'];
  if (Array.isArray(key)) key = key[0];
  if (!key) key = urlObj.searchParams.get('session');
  if (!key) key = 'default';
  key = String(key).slice(0, 80).replace(/[^A-Za-z0-9_-]/g, '');
  if (!key) key = 'default';
  if (!stores.has(key)) stores.set(key, new BookStore());
  return stores.get(key);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.csv': 'text/csv; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, limit = 60 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', c => {
      total += c.length;
      if (total > limit) { reject(new Error('Body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  const buf = await readBody(req, 2 * 1024 * 1024);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); } catch { return null; }
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/') rel = '/index.html';
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) {
      // SPA fallback for non-file paths
      if (!path.extname(rel)) {
        return serveFile(path.join(PUBLIC_DIR, 'index.html'), req, res);
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    serveFile(filePath, req, res);
  });
}

function serveFile(filePath, req, res) {
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  fs.stat(filePath, (err, st) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    const headers = {
      'Content-Type': type,
      'Content-Length': st.size,
      'Cache-Control': ext === '.woff2' ? 'public, max-age=31536000' : 'no-cache',
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    const pathname = urlObj.pathname;
    const method = req.method || 'GET';

    if (!pathname.startsWith('/api/')) {
      if (method === 'GET' || method === 'HEAD') return serveStatic(req, res, pathname);
      res.writeHead(405); res.end('Method not allowed'); return;
    }

    const store = getStore(req, urlObj);

    if (pathname === '/api/reset' && method === 'POST') {
      store.reset();
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/customers' && method === 'GET') {
      return sendJson(res, 200, store.customers());
    }

    if (pathname === '/api/imports' && method === 'POST') {
      const name = urlObj.searchParams.get('name') || 'customers.csv';
      const buf = await readBody(req);
      const record = store.createImport(buf, name);
      return sendJson(res, 200, { id: record.id });
    }

    if (pathname === '/api/imports' && method === 'GET') {
      return sendJson(res, 200, store.history());
    }

    let m = pathname.match(/^\/api\/imports\/([^/]+)$/);
    if (m && method === 'GET') {
      const record = store.getImport(decodeURIComponent(m[1]));
      if (!record) return sendJson(res, 404, { error: 'Import not found' });
      return sendJson(res, 200, store.importApi(record));
    }

    m = pathname.match(/^\/api\/imports\/([^/]+)\/view$/);
    if (m && method === 'GET') {
      const record = store.getImport(decodeURIComponent(m[1]));
      if (!record) return sendJson(res, 404, { error: 'Import not found' });
      const limit = Math.max(1, Math.min(2000, Number(urlObj.searchParams.get('limit')) || 300));
      return sendJson(res, 200, store.importView(record, limit));
    }

    m = pathname.match(/^\/api\/imports\/([^/]+)\/rows\/(\d+)$/);
    if (m && method === 'PATCH') {
      const record = store.getImport(decodeURIComponent(m[1]));
      if (!record) return sendJson(res, 404, { error: 'Import not found' });
      const line = Number(m[2]);
      const body = await readJson(req);
      if (!body || typeof body !== 'object' || Array.isArray(body)) return sendJson(res, 400, { error: 'Expected JSON object' });
      const ok = store.patchRow(record, line, body);
      if (!ok) return sendJson(res, 404, { error: 'Row not found' });
      return sendJson(res, 200, store.importApi(record));
    }

    m = pathname.match(/^\/api\/imports\/([^/]+)\/columns\/(\d+)$/);
    if (m && method === 'PATCH') {
      const record = store.getImport(decodeURIComponent(m[1]));
      if (!record) return sendJson(res, 404, { error: 'Import not found' });
      const idx = Number(m[2]);
      const body = await readJson(req);
      if (!body || typeof body !== 'object') return sendJson(res, 400, { error: 'Expected JSON object' });
      const ok = store.patchColumn(record, idx, body);
      if (!ok) return sendJson(res, 404, { error: 'Column not found' });
      return sendJson(res, 200, store.importApi(record));
    }

    m = pathname.match(/^\/api\/imports\/([^/]+)\/commit$/);
    if (m && method === 'POST') {
      const record = store.getImport(decodeURIComponent(m[1]));
      if (!record) return sendJson(res, 404, { error: 'Import not found' });
      const result = store.commit(record.id);
      if (!result) return sendJson(res, 404, { error: 'Import not found' });
      return sendJson(res, 200, result);
    }

    m = pathname.match(/^\/api\/imports\/([^/]+)\/undo$/);
    if (m && method === 'POST') {
      const record = store.getImport(decodeURIComponent(m[1]));
      if (!record) return sendJson(res, 404, { error: 'Import not found' });
      const result = store.undo(record.id);
      return sendJson(res, 200, result || { ok: true });
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error(err);
    try { sendJson(res, 500, { error: 'Server error' }); } catch {}
  }
});

let port = 3000;
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--port' && process.argv[i + 1]) { port = Number(process.argv[i + 1]); i++; }
  else if (process.argv[i].startsWith('--port=')) port = Number(process.argv[i].split('=')[1]);
}
const host = '127.0.0.1';
server.listen(port, host, () => {
  console.log(`Foxglove listening on http://${host}:${port}/`);
});
process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('SIGINT', () => server.close(() => process.exit(0)));
