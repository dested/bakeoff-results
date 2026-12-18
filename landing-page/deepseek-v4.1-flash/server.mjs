import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');

const args = process.argv.slice(2);
let port = 3000;
let host = '127.0.0.1';
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--port' || args[i] === '-p') {
    const value = Number(args[i + 1]);
    if (!Number.isInteger(value) || value < 1 || value > 65535) {
      console.error('Usage: ./run --port <n>');
      process.exit(2);
    }
    port = value;
    i += 1;
  } else if (args[i] === '--host') {
    host = args[i + 1] || host;
    i += 1;
  } else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: ./run --port <n>');
    process.exit(0);
  }
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const compressible = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.txt', '.xml']);
const cache = new Map();

function load(file) {
  const mtime = fs.statSync(file).mtimeMs;
  const cached = cache.get(file);
  if (cached && cached.mtime === mtime) return cached;
  const ext = path.extname(file).toLowerCase();
  const body = fs.readFileSync(file);
  const entry = {
    mtime,
    body,
    ext,
    gzip: compressible.has(ext) ? zlib.gzipSync(body, { level: 9 }) : null,
  };
  cache.set(file, entry);
  return entry;
}

function resolve(urlPath) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(urlPath, 'http://localhost').pathname);
  } catch {
    return null;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const normalized = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let file = path.join(root, normalized);
  if (!file.startsWith(root)) return null;
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    if (!path.extname(file)) {
      const html = `${file}.html`;
      if (fs.existsSync(html)) return html;
    }
    return null;
  }
  return file;
}

if (!fs.existsSync(path.join(root, 'index.html'))) {
  console.error('No build found. Run ./build first.');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  const file = resolve(req.url || '/');
  if (!file) {
    const notFound = path.join(root, '404.html');
    if (fs.existsSync(notFound)) {
      const entry = load(notFound);
      res.writeHead(404, { 'Content-Type': types['.html'], 'Cache-Control': 'no-cache' });
      res.end(entry.body);
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    }
    return;
  }

  const entry = load(file);
  const headers = {
    'Content-Type': types[entry.ext] || 'application/octet-stream',
    'Cache-Control': entry.ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  };

  let body = entry.body;
  if (entry.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    body = entry.gzip;
  }
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  if (req.method === 'HEAD') res.end();
  else res.end(body);
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : error.message);
  process.exit(1);
});

server.listen(port, host, () => {
  console.log(`Porchlight is running at http://${host}:${port}/`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 800).unref();
  });
}
