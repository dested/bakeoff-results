#!/usr/bin/env node
// Dependency-free static file server for the built app.
// Usage: ./run --port <n>
const http = require('http');
const fs = require('fs');
const path = require('path');

function parsePort(argv) {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port' && argv[i + 1] !== undefined) return Number(argv[i + 1]);
    const m = a.match(/^--port=(\d+)$/);
    if (m) return Number(m[1]);
  }
  return 8080;
}

const PORT = parsePort(process.argv.slice(2)) || 8080;
const DIST = path.join(__dirname, 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
};

const server = http.createServer((req, res) => {
  let filePath = path.join(DIST, req.url === '/' || req.url === '' ? '/index.html' : req.url);
  // Guard against directory traversal.
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DIST + path.sep) && resolved !== DIST) {
    res.statusCode = 403;
    res.end('forbidden');
    return;
  }
  fs.stat(resolved, (err, stat) => {
    if (err || !stat.isFile()) {
      // Fall back to index.html for client-side routing.
      const idx = path.join(DIST, 'index.html');
      fs.stat(idx, (e2) => {
        if (e2) {
          res.statusCode = 404;
          res.end('not found');
          return;
        }
        res.setHeader('Content-Type', MIME['.html']);
        fs.createReadStream(idx).pipe(res);
      });
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');
    fs.createReadStream(resolved).pipe(res);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  process.stdout.write(`serving http://127.0.0.1:${PORT}/\n`);
});

process.on('SIGTERM', () => server.close());
process.on('SIGINT', () => server.close());
