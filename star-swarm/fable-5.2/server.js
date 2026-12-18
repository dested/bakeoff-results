// Tiny static file server for MURMUR. No dependencies.  node server.js --port 8080
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'web');
let port = 8080;
const a = process.argv.slice(2);
for (let i = 0; i < a.length; i++) {
  if (a[i] === '--port' && a[i + 1]) port = +a[++i];
  else if (a[i].startsWith('--port=')) port = +a[i].slice(7);
}
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.wav': 'audio/wav' };

http.createServer((req, res) => {
  let file;
  try {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    file = path.normalize(path.join(root, p));
    if (p.includes('\0') || (file !== root && !file.startsWith(root + path.sep))) throw new Error('bad path');
  } catch (e) { res.writeHead(400, { 'content-type': 'text/plain' }); res.end('bad request'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log(`MURMUR at http://127.0.0.1:${port}/   (film: http://127.0.0.1:${port}/?film=1)`));
