import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
};

function parsePort(argv) {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port' || a === '-p') {
      const n = Number(argv[i + 1]);
      if (Number.isFinite(n) && n > 0) return n;
    } else if (a.startsWith('--port=')) {
      const n = Number(a.slice(7));
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  const env = Number(process.env.PORT);
  if (Number.isFinite(env) && env > 0) return env;
  return 8080;
}

const port = parsePort(process.argv.slice(2));

const server = http.createServer(async (req, res) => {
  try {
    let url = decodeURIComponent((req.url || '/').split('?')[0]);
    if (url === '/') url = '/index.html';
    let file = path.normalize(path.join(root, url));
    if (!file.startsWith(root)) { res.writeHead(403).end('forbidden'); return; }
    let st;
    try { st = await fsp.stat(file); } catch (e) { st = null; }
    if (st && st.isDirectory()) { file = path.join(file, 'index.html'); st = await fsp.stat(file); }
    if (!st) {
      const ext = path.extname(file).toLowerCase();
      const isDoc = ext === '' || ext === '.html';
      if (!isDoc) { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found'); return; }
      // fall back to the shell so deep links still boot the game
      file = path.join(root, 'index.html');
      st = await fsp.stat(file);
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = fs.createReadStream(file);
    stream.on('error', () => { res.end(); });
    stream.pipe(res);
  } catch (e) {
    try { res.writeHead(500).end('error'); } catch (e2) {}
  }
});

server.on('error', (e) => {
  console.error('marble: server error', e.message);
  process.exit(1);
});

server.listen(port, '0.0.0.0', () => {
  console.log(`marble: http://127.0.0.1:${port}/`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 400); });
}