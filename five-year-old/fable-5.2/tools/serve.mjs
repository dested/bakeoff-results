// A small static file server. No dependencies, nothing leaves this machine.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import zlib from 'node:zlib';
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'); const a = process.argv; const eq = a.find(x => x.startsWith('--port=')); const port = +(eq ? eq.slice(7) : a[a.indexOf('--port') + 1]) || 8080; const host = a.includes('--lan') ? '0.0.0.0' : '127.0.0.1';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.bin': 'application/octet-stream' }; const cache = new Map();
http.createServer((q, s) => {
  let f; try { f = path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { s.statusCode = 400; return s.end(); } if (f.endsWith('/')) f += 'index.html'; const p = path.join(dist, f); if (!p.startsWith(dist + path.sep)) { s.statusCode = 403; return s.end(); }
  fs.stat(p, (e, st) => {
    if (e || !st.isFile()) { s.statusCode = 404; return s.end(); } const key = p + st.mtimeMs; let c = cache.get(key); if (!c) { const raw = fs.readFileSync(p); c = { raw, gz: /\.(html|js|css|json|bin)$/.test(p) ? zlib.gzipSync(raw, { level: 6 }) : null }; cache.set(key, c); }
    const gz = c.gz && /gzip/.test(q.headers['accept-encoding'] || ''); s.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache', 'content-length': (gz ? c.gz : c.raw).length, ...(gz ? { 'content-encoding': 'gzip' } : {}) }); s.end(q.method === 'HEAD' ? undefined : gz ? c.gz : c.raw);
  });
}).on('error', (e) => { console.error(e.message); process.exit(1); }).listen(port, host, () => console.log(`http://${host === '0.0.0.0' ? '<this computer>' : host}:${port}/`));
