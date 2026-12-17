// Small static server for dist/. Node standard library only.
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join, normalize, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const i = process.argv.indexOf('--port'); const port = Number(i > 0 ? process.argv[i + 1] : process.env.PORT || 8080);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.svg': 'image/svg+xml' };
if (!existsSync(join(root, 'index.html'))) { console.error('dist/ is missing. Run ./build first.'); process.exit(1); }
http.createServer((q, s) => {
  let p; try { p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { s.writeHead(400).end(); return; }
  if (p.endsWith('/')) p += 'index.html'; const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f) || !statSync(f).isFile()) { s.writeHead(404, { 'content-type': 'text/plain' }).end('not here'); return; }
  s.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache', 'content-length': statSync(f).size }); if (q.method === 'HEAD') s.end(); else createReadStream(f).pipe(s);
}).listen(port, '127.0.0.1', () => console.log(`Cellar Door: http://127.0.0.1:${port}/`));
