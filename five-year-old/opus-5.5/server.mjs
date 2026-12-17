// Plain static server for dist/. No dependencies.
import http from 'node:http'; import { createReadStream, statSync } from 'node:fs'; import { join, normalize, extname } from 'node:path'; import { fileURLToPath } from 'node:url';
const i = process.argv.indexOf('--port'), port = +(i > 0 ? process.argv[i + 1] : process.env.PORT || 8080), root = join(fileURLToPath(new URL('.', import.meta.url)), 'dist');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.bin': 'application/octet-stream', '.png': 'image/png' };
http.createServer((q, r) => {
  let p; try { p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { p = '/'; } if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); let s; try { s = statSync(f); if (!s.isFile() || !f.startsWith(root)) throw 0; } catch { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': T[extname(f)] || 'application/octet-stream', 'content-length': s.size, 'cache-control': 'no-cache' }); if (q.method === 'HEAD') r.end(); else createReadStream(f).pipe(r);
}).listen(port, '0.0.0.0', () => console.log(`Queen of Toots is at http://127.0.0.1:${port}/`));
