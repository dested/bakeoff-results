import { createServer } from 'http';
import { existsSync, readFileSync } from 'fs';
import { join, parse } from 'path';

const port = Number(process.argv[2]) || 8080;
const root = join(process.cwd(), 'dist');

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
};

const indexPath = join(root, 'index.html');
const index = readFileSync(indexPath);

function serveFile(res, file) {
  const ext = parse(file).ext;
  const type = mime[ext] || 'application/octet-stream';
  try {
    const body = readFileSync(file);
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end('not found');
  }
}

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${port}`);
    let target = join(root, url.pathname.replace(/^\/+/, '') || 'index.html');
    if (!target.startsWith(root + '/') && target !== root) {
      res.statusCode = 403;
      res.end('forbidden');
      return;
    }
    if (existsSync(target)) {
      const isIndex = target === indexPath;
      if (!isIndex) res.setHeader('Cache-Control', 'public, max-age=3600');
      serveFile(res, target);
    } else {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(index);
    }
  } catch {
    res.statusCode = 500;
    res.end('error');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`pinball serving http://127.0.0.1:${port}/`);
});
