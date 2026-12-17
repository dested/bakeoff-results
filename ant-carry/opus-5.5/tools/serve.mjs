// A small static server for dist/. No dependencies.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const i = process.argv.indexOf('--port');
const port = Number(i > 0 ? process.argv[i + 1] : (process.argv.find((a) => a.startsWith('--port='))?.slice(7) ?? 8080));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.map': 'application/json' };

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/ is missing. Run ./build first.');
  process.exit(1);
}
createServer((req, res) => {
  let path = '/';
  try {
    path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    // keep '/'
  }
  const file = join(dist, normalize(path === '/' ? '/index.html' : path));
  if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
