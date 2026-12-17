import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { GameServer } from './game';
import { RateLimiter } from './security';
import type { SocketData } from './state';

function parsePort(argv: string[]): number {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port' && argv[i + 1]) {
      const p = Number(argv[i + 1]);
      if (Number.isInteger(p) && p > 0 && p < 65536) return p;
    } else if (a.startsWith('--port=')) {
      const p = Number(a.slice(7));
      if (Number.isInteger(p) && p > 0 && p < 65536) return p;
    }
  }
  const envP = Number(process.env.PORT);
  return Number.isInteger(envP) && envP > 0 ? envP : 3000;
}

const port = parsePort(process.argv.slice(2));
const publicDir = resolve(process.cwd(), 'dist/public');
const dbPath = process.env.VESPERMARK_DB || resolve(process.cwd(), 'data/vespermark.db');

const game = new GameServer(dbPath);
game.start();

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

function getMime(path: string): string {
  for (const [ext, type] of Object.entries(MIME)) {
    if (path.endsWith(ext)) return type;
  }
  return 'application/octet-stream';
}

const server = Bun.serve<SocketData>({
  hostname: '127.0.0.1',
  port,
  fetch(req, srv) {
    const url = new URL(req.url);

    if (url.pathname === '/ws') {
      const ok = srv.upgrade(req, {
        data: {
          playerId: null,
          limiter: new RateLimiter(75, 130),
          filmClient: false,
        },
      });
      return ok ? undefined : new Response('WebSocket upgrade failed', { status: 400 });
    }

    if (url.pathname === '/api/health') {
      return Response.json({
        ok: true,
        players: game.players.size,
        monsters: game.monsters.size,
      });
    }

    if (url.pathname === '/api/character') {
      const name = (url.searchParams.get('name') || '').trim();
      if (name.length < 2) return Response.json({ exists: false });
      const preview = game.db.getPreview(name);
      return Response.json(preview);
    }

    // Serve static files cleanly from dist/public (100% offline, zero external assets)
    let relPath = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    if (relPath.includes('..')) return new Response('Forbidden', { status: 403 });
    const fullPath = join(publicDir, relPath);
    if (!existsSync(fullPath)) {
      return new Response('Not Found', { status: 404 });
    }
    return new Response(Bun.file(fullPath), {
      headers: {
        'Content-Type': getMime(fullPath),
        'Cache-Control': 'no-cache',
      },
    });
  },
  websocket: {
    maxPayloadLength: 16 * 1024,
    idleTimeout: 120,
    open(_ws) {
      // Ready for join
    },
    message(ws, message) {
      game.handleMessage(ws, message);
    },
    close(ws) {
      game.handleClose(ws);
    },
  },
});

console.log(`Vespermark server listening at http://127.0.0.1:${server.port}/`);

const shutdown = () => {
  console.log('Shutting down Vespermark server cleanly...');
  game.stop();
  server.stop(true);
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
