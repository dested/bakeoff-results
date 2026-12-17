// Serves dist/. No dependencies.
import http from 'node:http'; import { readFile, stat } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { gzipSync } from 'node:zlib';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'), at = process.argv.indexOf('--port'), port = Number(at > 0 ? process.argv[at + 1] : process.env.PORT || 8080);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' }, cache = new Map();
http.createServer(async (q, r) => {
  try {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.normalize(path.join(root, p)); if (!f.startsWith(root + path.sep)) throw 0;
    const s = await stat(f), key = f + s.mtimeMs; if (!cache.has(key)) { const b = await readFile(f); cache.set(key, { b, z: /\.(html|js|svg|bin)$/.test(f) ? gzipSync(b) : null }); } const { b, z } = cache.get(key), gz = z && /gzip/.test(q.headers['accept-encoding'] || '');
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache', ...(gz ? { 'content-encoding': 'gzip' } : {}), 'content-length': (gz ? z : b).length }); r.end(q.method === 'HEAD' ? undefined : gz ? z : b);
  } catch { r.writeHead(404, { 'content-type': 'text/plain' }); r.end('not found'); }
}).listen(port, '0.0.0.0', () => console.log(`China Shop on http://127.0.0.1:${port}/`));
