// Static server for the built game. Tables are read from ./tables on every request, so a new
// table only needs a page reload.
import { createReadStream, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const tables = join(root, 'tables');

const argv = process.argv.slice(2);
const at = argv.indexOf('--port');
const port = Number(at >= 0 ? argv[at + 1] : (argv.find((a) => a.startsWith('--port='))?.slice(7) ?? 8080));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

createServer((req, res) => {
  const send = (code, type, body) => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(body);
  };
  let path;
  try {
    path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  } catch {
    return send(400, 'text/plain', 'bad request');
  }
  if (path === '/tables/index.json') {
    return send(200, TYPES['.json'], JSON.stringify(readdirSync(tables).filter((f) => f.endsWith('.json')).sort()));
  }
  const base = path.startsWith('/tables/') ? tables : dist;
  const rel = path.startsWith('/tables/') ? path.slice(8) : path === '/' ? 'index.html' : path.slice(1);
  const file = resolve(base, rel);
  if (!file.startsWith(base + sep)) return send(403, 'text/plain', 'forbidden');
  try {
    if (!statSync(file).isFile()) throw new Error('not a file');
  } catch {
    return send(404, 'text/plain', 'not found');
  }
  res.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': base === dist && path.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-store',
  });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`pinball on http://127.0.0.1:${port}/`));
