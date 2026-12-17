import { existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

let port = 8080;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--port' && i + 1 < argv.length) {
    port = Number(argv[i + 1]);
    i++;
  } else if (argv[i].startsWith('--port=')) {
    port = Number(argv[i].slice('--port='.length));
  }
}

if (!Number.isFinite(port) || port <= 0) {
  console.error('Invalid --port argument');
  process.exit(2);
}

const distDir = join(import.meta.dir, '..', 'dist');
if (!existsSync(join(distDir, 'index.html'))) {
  console.error('dist/index.html not found. Run ./build first.');
  process.exit(1);
}

const server = Bun.serve({
  hostname: '127.0.0.1',
  port,
  fetch(req) {
    const url = new URL(req.url);
    let relPath = decodeURIComponent(url.pathname);
    if (relPath === '/favicon.ico') {
      return new Response(null, { status: 204 });
    }
    if (relPath === '/' || relPath === '') {
      relPath = '/index.html';
    }
    const safePath = normalize(relPath).replace(/^(\.\.[/\\])+/, '');
    const fullPath = join(distDir, safePath);

    if (!fullPath.startsWith(distDir) || !existsSync(fullPath) || statSync(fullPath).isDirectory()) {
      return new Response('Not Found', { status: 404 });
    }

    const ext = extname(fullPath).toLowerCase();
    const contentType = MIME[ext] ?? 'application/octet-stream';
    return new Response(Bun.file(fullPath), {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
      },
    });
  },
});

console.log(`Serving Ants T-Maze at http://127.0.0.1:${server.port}/`);

const shutdown = () => {
  server.stop(true);
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
