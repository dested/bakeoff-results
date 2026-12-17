#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');

let port = 8080;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--port' && args[i + 1]) {
    port = Number.parseInt(args[++i], 10);
  } else if (arg.startsWith('--port=')) {
    port = Number.parseInt(arg.slice('--port='.length), 10);
  }
}

if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  console.error(`Invalid port: ${port}`);
  process.exit(2);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.svg', '.json', '.txt']);

// Preload static files into memory for sub-millisecond local responses.
const fileCache = new Map();

function loadDir(dir, prefix = '') {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = prefix + '/' + entry.name;
    if (entry.isDirectory()) {
      loadDir(full, rel);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      const raw = fs.readFileSync(full);
      const gz = COMPRESSIBLE.has(ext) ? zlib.gzipSync(raw, { level: 6 }) : null;
      const mime = MIME[ext] || 'application/octet-stream';
      const cacheControl = rel.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache';
      fileCache.set(rel, { raw, gz, mime, cacheControl });
    }
  }
}

loadDir(DIST_DIR);

if (!fileCache.has('/index.html')) {
  console.error('dist/index.html not found. Run ./build first.');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let reqPath = '/';
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    reqPath = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (reqPath === '/' || reqPath === '') {
    reqPath = '/index.html';
  }

  const normalized = path.posix.normalize(reqPath);
  const item = fileCache.get(normalized);

  if (!item) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const useGzip = Boolean(item.gz) && /\bgzip\b/i.test(acceptEncoding);
  const body = useGzip ? item.gz : item.raw;

  const headers = {
    'Content-Type': item.mime,
    'Content-Length': String(body.length),
    'Cache-Control': item.cacheControl,
    'X-Content-Type-Options': 'nosniff',
  };
  if (useGzip) {
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
  }

  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
  } else {
    res.end(body);
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Porchlight serving at http://127.0.0.1:${port}/`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
