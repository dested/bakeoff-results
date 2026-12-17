import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), 'dist');
const args = process.argv.slice(2);
let port = 8080;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port' && args[i + 1]) port = Number(args[i + 1]);
  else if (args[i].startsWith('--port=')) port = Number(args[i].slice(7));
}
if (!Number.isFinite(port) || port < 1 || port > 65535) { console.error('usage: ./run --port <n>'); process.exit(1); }

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.wav': 'audio/wav', '.md': 'text/plain; charset=utf-8',
};

createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
  if (p === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  if (p === '/' || p === '') p = '/index.html';
  const safe = normalize(p).replace(/^(\.\.[/\\])+/, '');
  const file = join(root, safe.startsWith('/') ? safe.slice(1) : safe);
  try {
    const st = statSync(file);
    if (!st.isFile()) throw new Error('not a file');
    const body = readFileSync(file);
    res.writeHead(200, {
      'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(body);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 — ' + safe);
  }
}).listen(port, '127.0.0.1', () => console.log('Hothouse: Night Bloom serving at http://127.0.0.1:' + port + '/'));

process.on('SIGTERM', () => process.exit(0));
