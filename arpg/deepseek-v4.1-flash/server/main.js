import { resolve, join, extname } from 'node:path';
import { existsSync } from 'node:fs';
import { Store } from './persistence.js';
import { Game } from './game.js';
import { createFilmDirector } from './film.js';

const ROOT = resolve(import.meta.dir, '..');

function parseArgs(argv) {
  const args = { port: 3000, host: '0.0.0.0', dataDir: process.env.BRIMHOLT_DATA || null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port' && argv[i + 1]) { args.port = Number(argv[++i]); }
    else if (a.startsWith('--port=')) args.port = Number(a.slice(7));
    else if (a === '--host' && argv[i + 1]) args.host = argv[++i];
    else if (a === '--data-dir' && argv[i + 1]) args.dataDir = argv[++i];
  }
  if (!Number.isFinite(args.port) || args.port <= 0) args.port = 3000;
  return args;
}

const args = parseArgs(process.argv.slice(2));
const dataDir = args.dataDir || join(ROOT, 'data');
const store = new Store(dataDir);
const game = new Game(store);
createFilmDirector(game);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json'
};

function fileResponse(path, req, cache = 'no-store') {
  if (!existsSync(path)) return new Response('Not found', { status: 404 });
  const f = Bun.file(path);
  return new Response(f, {
    headers: {
      'Content-Type': MIME[extname(path)] || 'application/octet-stream',
      'Cache-Control': cache,
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="g" cx="50%" cy="42%" r="60%"><stop offset="0" stop-color="#fff2b0"/><stop offset=".45" stop-color="#ffb347"/><stop offset="1" stop-color="#7a2d1e"/></radialGradient></defs><rect width="64" height="64" rx="14" fill="#0e1118"/><path d="M32 7c3 9 13 13 13 26a13 13 0 0 1-26 0c0-6 3-9 6-13 1 4 3 6 5 7-1-8 0-14 2-20z" fill="url(#g)"/><rect x="26" y="35" width="12" height="18" rx="2" fill="#2a1c18" stroke="#e8b658" stroke-width="2"/><path d="M28 44h8M28 48h8" stroke="#ffcf7a" stroke-width="2"/></svg>`;

const server = Bun.serve({
  port: args.port,
  hostname: args.host,
  development: false,
  async fetch(req, server) {
    try {
      const url = new URL(req.url);
      const path = url.pathname;
      if (path === '/ws') {
        if (server.upgrade(req, { data: {} })) return undefined;
        return new Response('WebSocket upgrade failed', { status: 400 });
      }
      if (path === '/api/status' || path === '/health') {
        return new Response(JSON.stringify(game.status()), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } });
      }
      if (path === '/favicon.ico' || path === '/favicon.svg') {
        return new Response(FAVICON, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' } });
      }
      if (path === '/' || path === '/index.html') {
        const p = join(ROOT, 'dist', 'index.html');
        return fileResponse(existsSync(p) ? p : join(ROOT, 'client', 'index.html'), req);
      }
      if (path === '/client.js') return fileResponse(join(ROOT, 'dist', 'client.js'), req);
      if (path === '/style.css') {
        const p = join(ROOT, 'dist', 'style.css');
        return fileResponse(existsSync(p) ? p : join(ROOT, 'client', 'style.css'), req);
      }
      if (path === '/client.js.map') return fileResponse(join(ROOT, 'dist', 'client.js.map'), req);
      return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    } catch (e) {
      console.error('fetch error', e);
      return new Response('Internal error', { status: 500 });
    }
  },
  websocket: {
    maxPayloadLength: 16384,
    idleTimeout: 120,
    sendPings: true,
    perMessageDeflate: false,
    backpressureLimit: 4 * 1024 * 1024,
    closeOnBackpressureLimit: false,
    open(ws) { game.onConnection(ws); },
    message(ws, message) { game.onMessage(ws, message); },
    close(ws, code, reason) { game.onClose(ws, code, reason); },
    drain(ws) {}
  },
  error(err) {
    console.error('server error', err);
    return new Response('Internal error', { status: 500 });
  }
});

console.log(`[brimholt] listening on http://127.0.0.1:${server.port} (data: ${dataDir})`);

let stopping = false;
function shutdown(sig) {
  if (stopping) return;
  stopping = true;
  console.log(`[brimholt] ${sig} received, saving world...`);
  try { game.stop(); game.saveNow(); } catch (e) { console.error('shutdown save error', e); }
  try { server.stop(true); } catch {}
  setTimeout(() => process.exit(0), 50);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGHUP', () => shutdown('SIGHUP'));
process.on('uncaughtException', (e) => { console.error('uncaught', e && e.stack || e); });
process.on('unhandledRejection', (e) => { console.error('unhandledRejection', e && e.stack || e); });
