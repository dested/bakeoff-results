// Entry: static file server + WebSocket game server.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { World } from './world.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
let port = 8080;
for (let i = 0; i < args.length; i++) if (args[i] === '--port') port = +args[++i];
if (process.env.PORT && !args.includes('--port')) port = +process.env.PORT;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.map': 'application/json', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
const STATIC = { '/': 'client/index.html', '/index.html': 'client/index.html', '/style.css': 'client/style.css' };

const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  let file = STATIC[url];
  if (!file && url.startsWith('/dist/')) file = url.slice(1);
  if (!file && url === '/favicon.ico') { res.writeHead(204); return res.end(); }
  if (url === '/zone/town') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(world.zones.town.zoneMsg);
  }
  if (url === '/status') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ players: [...world.players.values()].filter(p => !p.film).length, uptime: Math.round(world.now) }));
  }
  if (!file || file.includes('..')) { res.writeHead(404); return res.end('not found'); }
  if (file.includes('\0')) { res.writeHead(400); return res.end(); }
  const full = path.join(ROOT, file);
  try { fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(full)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  }); } catch { res.writeHead(400); res.end(); }
});

const world = new World({ dataDir: process.env.WICK_DATA || path.join(ROOT, 'data') });
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024, perMessageDeflate: false });

const MAX_CONN = 400, MAX_PER_IP = 160, NEW_PER_IP_PER_SEC = 25;
const ipConns = new Map(), ipNew = new Map();
setInterval(() => ipNew.clear(), 1000);
wss.on('connection', (ws, req) => {
  let player = null;
  const ip = req.socket.remoteAddress || '?';
  ipNew.set(ip, (ipNew.get(ip) || 0) + 1);
  if (wss.clients.size > MAX_CONN || (ipConns.get(ip) || 0) >= MAX_PER_IP || ipNew.get(ip) > NEW_PER_IP_PER_SEC) { ws.close(1013, 'Server busy'); return; }
  ipConns.set(ip, (ipConns.get(ip) || 0) + 1);
  ws.on('close', () => { const n = (ipConns.get(ip) || 1) - 1; if (n <= 0) ipConns.delete(ip); else ipConns.set(ip, n); });
  // per-socket rate limit, applied before parsing anything
  let tokens = 80, last = Date.now(), dropped = 0;
  const loginTimer = setTimeout(() => { if (!player) ws.close(4001, 'Login timeout'); }, 20000);
  ws.on('close', () => clearTimeout(loginTimer));
  ws.on('message', (data, isBinary) => {
    const now = Date.now();
    tokens = Math.min(80, tokens + (now - last) * 0.06); last = now;
    if (tokens < 1 || isBinary) { if (++dropped > 400) ws.close(4002, 'Too many messages'); return; }
    tokens -= player ? 1 : 10;
    let msg;
    try { msg = JSON.parse(data.toString()); } catch { return; }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    try {
      if (!player) {
        if (msg.t !== 'hello') return;
        const r = world.login(ws, msg);
        if (r.err) { ws.send(JSON.stringify({ t: 'loginErr', text: r.err })); return; }
        player = r.p;
        return;
      }
      if (world.players.get(player.id) !== player) return;
      world.handle(player, msg);
    } catch (e) { console.error('message error', e); }
  });
  ws.on('close', () => { if (player && world.players.get(player.id) === player) world.removePlayer(player, 'disconnect'); });
  ws.on('error', () => {});
});

// heartbeat to drop dead sockets
setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) { ws.terminate(); continue; }
    ws.isAlive = false; try { ws.ping(); } catch {}
  }
}, 15000);
wss.on('connection', ws => { ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; }); });

server.on('error', (e) => { console.error('server error:', e.message); process.exit(1); });
server.listen(port, '0.0.0.0', () => console.log(`Wickhollow listening on http://127.0.0.1:${port}/`));

function shutdown() {
  console.log('saving and shutting down...');
  world.shutdown();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('uncaughtException', (e) => { console.error('uncaught', e); });
