// Static file server for ./dist. No dependencies, no network.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('./dist', import.meta.url)));
const at = process.argv.findIndex((a) => a === '--port');
const inline = process.argv.find((a) => a.startsWith('--port='));
const port = Number(inline ? inline.slice(7) : at > 0 ? process.argv[at + 1] : 8080);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.json': 'application/json',
};

if (!existsSync(join(root, 'index.html'))) {
  console.error('dist/index.html is missing. Run ./build first.');
  process.exit(1);
}

createServer((req, res) => {
  let path = '/';
  try {
    path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  } catch {}
  let file = normalize(join(root, path));
  if (file !== root && !file.startsWith(root + sep)) file = root;
  if (!existsSync(file) || statSync(file).isDirectory()) {
    if (extname(path)) {
      res.writeHead(404).end('Not found');
      return;
    }
    file = join(root, 'index.html');
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Headwater is running at http://127.0.0.1:${port}/`));
