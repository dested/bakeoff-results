#!/usr/bin/env node
// Tiny static file server. No dependencies. Usage: node scripts/serve.mjs --port 8080 [--root dist]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
let port = 8080, root = null, host = '127.0.0.1';
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--port' || a === '-p') port = parseInt(args[++i], 10);
  else if (a.startsWith('--port=')) port = parseInt(a.slice(7), 10);
  else if (a === '--root') root = args[++i];
  else if (a === '--host') host = args[++i];
}
const proj = path.resolve(here, '..');
if (!root) root = fs.existsSync(path.join(proj, 'dist', 'index.html')) ? path.join(proj, 'dist') : proj;
root = path.resolve(root);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.wav': 'audio/wav', '.map': 'application/json', '.txt': 'text/plain',
};

const server = http.createServer((req, res) => {
  try {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(root, p));
    if (!file.startsWith(root)) { res.writeHead(403); res.end('forbidden'); return; }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) {
        if (p === '/favicon.ico') { res.writeHead(204); res.end(); return; }
        res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Content-Length': st.size,
        'Cache-Control': 'no-cache',
      });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(file).pipe(res);
    });
  } catch (e) { res.writeHead(500); res.end('error'); }
});
server.listen(port, host, () => console.log(`RIM RIOT serving ${root} at http://${host}:${port}/`));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { server.close(); process.exit(0); });
