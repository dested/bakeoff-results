// Tiny static file server (no dependencies). Usage: node server.js --port 8080
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'web');
let port = 8080;
const a = process.argv;
for (let i = 2; i < a.length; i++) {
  if (a[i] === '--port' || a[i] === '-p') port = +a[++i];
  else if (a[i].startsWith('--port=')) port = +a[i].slice(7);
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.wav': 'audio/wav',
  '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/' || p === '') p = '/index.html';
  const top = path.dirname(root);
  const f = (p === '/win.json' || p === '/lazy.json') ? path.join(top, p) : path.normalize(path.join(root, p));
  if (!f.startsWith(root) && !(p === '/win.json' || p === '/lazy.json')) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(buf);
  });
});
server.listen(port, '127.0.0.1', () => console.log('Last Reef on http://127.0.0.1:' + port + '/'));
const bye = () => { server.close(); process.exit(0); };
process.on('SIGINT', bye); process.on('SIGTERM', bye);
