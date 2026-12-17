// Cinderreach server - HTTP + WebSocket entrypoint.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { AREAS, CLASSES, type ClassId } from '../shared/config';
import { VERSION, type ClientMsg, type ServerMsg } from '../shared/protocol';
import { Game, type PlayerEnt } from './game';
import { xpForLevel } from './items';

const DIST = path.join(process.cwd(), 'dist');
const MIME: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.wasm': 'application/wasm',
};

const game = new Game();

const server = http.createServer((req, res) => {
  let url = (req.url || '/').split('?')[0];
  if (url === '/') url = '/index.html';
  const file = path.join(DIST, url);
  if (!file.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(buf);
  });
});

const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  wss.handleUpgrade(req, socket, head, (ws) => { wss.emit('connection', ws, req); });
});

interface Conn { ws: WebSocket; player: PlayerEnt | null; msgs: number[]; alive: boolean; }
const conns = new Map<WebSocket, Conn>();

function send(conn: Conn, m: ServerMsg) {
  if (conn.ws.readyState === 1) { try { conn.ws.send(JSON.stringify(m)); } catch { /* ignore */ } }
}

function worldInfo() {
  return {
    areas: Object.values(AREAS).map(a => ({ id: a.id, name: a.name, sub: a.sub, minLevel: a.minLevel })),
    players: game.players.size,
    uptime: Math.floor(game.t / 1000),
    version: VERSION,
    bossHp: game.boss && !game.boss.dead ? Math.round(game.boss.hp) : 0,
    bossMax: game.boss?.hpMax || 0,
    bossName: game.boss?.name,
    bossPhase: game.boss?.bossPhase || 0,
    remembers: game.bossMemory,
  };
}

function youInfo(p: PlayerEnt) {
  return {
    id: p.id, name: p.name, cls: p.cls, level: p.level, xp: p.xp, xpNext: xpForLevel(p.level),
    hp: Math.round(p.hp), hpMax: p.hpMax, mp: Math.round(p.mp), mpMax: p.mpMax,
    gold: p.gold, stats: p.stats, inv: p.inv, eq: p.eq, boons: p.boons,
    area: p.area, token: p.token, potions: p.potions, skillLevels: {}, pendingBoons: p.pendingBoons,
  };
}

wss.on('connection', (ws: WebSocket) => {
  const conn: Conn = { ws, player: null, msgs: [], alive: true };
  conns.set(ws, conn);
  ws.on('pong', () => { conn.alive = true; });

  ws.on('message', (raw) => {
    let msg: ClientMsg;
    try { msg = JSON.parse(String(raw)); } catch { return; }
    // rate limit: 40 msgs/sec sustained
    const nowMs = Date.now();
    conn.msgs = conn.msgs.filter(t => nowMs - t < 1000);
    if (conn.msgs.length > 40) { send(conn, { t: 'err', code: 'rate', msg: 'Slow down.' }); return; }
    conn.msgs.push(nowMs);
    handle(conn, msg);
  });

  ws.on('close', () => {
    conns.delete(ws);
    const p = conn.player;
    if (p) { game.detach(p); }
  });
  ws.on('error', () => { /* ignore */ });
});

function handle(conn: Conn, msg: ClientMsg) {
  if (msg.t === 'hello') {
    if (conn.player) return;
    const name = String(msg.name || '').replace(/[^\w \-'’]/g, '').trim().slice(0, 16);
    const cls = (CLASSES[msg.cls as ClassId] ? msg.cls : 'warden') as ClassId;
    if (!name || name.length < 2) { send(conn, { t: 'err', code: 'name', msg: 'Name must be 2-16 characters.' }); conn.ws.close(); return; }
    let p: PlayerEnt | null = null;
    if (msg.token && game.byToken.has(msg.token)) {
      const rec = game.byToken.get(msg.token)!;
      // if currently online elsewhere, kick
      const online = [...game.players.values()].find(q => q.token === msg.token);
      if (online) { const oc = [...conns.entries()].find(([, c]) => c.player === online); if (oc) { oc[1].ws.close(); conns.delete(oc[0]); } game.detach(online); }
      p = game.createPlayer(rec.name, rec.cls, msg.token, rec);
    } else {
      p = game.createPlayer(name, cls, 'tok_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36));
    }
    if (!p) { send(conn, { t: 'err', code: 'join', msg: 'Could not join.' }); conn.ws.close(); return; }
    conn.player = p;
    p.conn = conn.ws;
    p.dead = false;
    send(conn, { t: 'welcome', you: youInfo(p) as any, world: worldInfo() as any, tick: game.t });
    send(conn, { t: 'inv', inv: p.inv, eq: p.eq, gold: p.gold, potions: p.potions });
    send(conn, { t: 'stats', stats: p.stats, hp: Math.round(p.hp), mp: Math.round(p.mp) });
    send(conn, { t: 'area', id: p.area, name: AREAS[p.area].name, sub: AREAS[p.area].sub });
    if (p.pendingBoons > 0) game.sendBoons(p);
    game.sysMsg(`${p.name} arrives in Emberhold.`);
    game.save();
    return;
  }

  const p = conn.player;
  if (!p) return;
  if (p.dead && msg.t !== 'respawn' && msg.t !== 'ping' && msg.t !== 'chat') return;

  switch (msg.t) {
    case 'move': {
      const x = Number(msg.x), y = Number(msg.y);
      if (!isFinite(x) || !isFinite(y)) return;
      p.tx = Math.max(-100, Math.min(100, x)); p.ty = Math.max(-100, Math.min(100, y));
      p.moving = true;
      break;
    }
    case 'stop': p.moving = false; break;
    case 'attack': game.doAttack(p, msg.target, msg.x, msg.y); break;
    case 'skill': game.useSkill(p, String(msg.id), msg.target, msg.x, msg.y); break;
    case 'pickup': game.pickup(p, Number(msg.i)); break;
    case 'interact': {
      if (msg.kind === 'portal') game.usePortal(p, String(msg.id));
      else if (msg.kind === 'vendor' && p.area === 'town') {
        // open shop listing
        send(conn, { t: 'shop', items: shopItems(p) });
      }
      break;
    }
    case 'chat': {
      const text = String(msg.text || '').slice(0, 200);
      if (!text.trim()) break;
      if (text.startsWith('/')) { handleSlash(p, text); break; }
      if (msg.ch === 'party') { if (!p.partyId) { send(conn, { t: 'err', code: 'chat', msg: 'You are not in a party.' }); break; } game.chat(p, text, 'party'); break; }
      game.chat(p, text, 'say');
      break;
    }
    case 'party': game.partyOp(p, msg.op, msg.name, msg.id); break;
    case 'trade': game.tradeOp(p, msg.op, msg.target, msg.uid, msg.gold); break;
    case 'equip': game.equip(p, Number(msg.uid)); break;
    case 'unequip': game.unequip(p, String(msg.slot)); break;
    case 'sell': game.sell(p, (msg.uids || []).map(Number)); break;
    case 'buy': game.buy(p, String(msg.base)); break;
    case 'potion': game.usePotion(p); break;
    case 'boon': {
      if (p.pendingBoons <= 0) break;
      p.boons.push(String(msg.id)); p.pendingBoons--;
      game.recompute(p);
      send(conn, { t: 'you', you: { boons: p.boons, pendingBoons: p.pendingBoons } });
      game.sendBoons(p);
      break;
    }
    case 'respawn': if (p.dead) game.respawnPlayer(p); break;
    case 'ping': send(conn, { t: 'pong', ts: msg.ts }); break;
    case 'emote': break;
  }
}

function handleSlash(p: PlayerEnt, text: string) {
  const parts = text.trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();
  if (cmd === '/accept') game.partyOp(p, 'accept');
  else if (cmd === '/leave') game.leaveParty(p);
  else if (cmd === '/p') { const t = parts.slice(1).join(' '); if (t && p.partyId) game.chat(p, t, 'party'); }
  else if (cmd === '/w') {
    const [to, ...rest] = parts.slice(1);
    const t = rest.join(' ');
    const q = [...game.players.values()].find(x => x.name.toLowerCase() === (to || '').toLowerCase());
    if (q && t) game.chat(p, t, 'whisper', q.name);
  } else if (cmd === '/help') {
    game.sysMsgLocal(p, 'Commands: /p <msg> party, /w <name> <msg> whisper, /accept, /leave, /trade <name>, /who');
  } else if (cmd === '/who') {
    game.sysMsgLocal(p, 'Online: ' + [...game.players.values()].map(q => `${q.name}(${q.level})`).join(', '));
  } else {
    game.sysMsgLocal(p, 'Unknown command. /help');
  }
}

function shopItems(p: PlayerEnt) {
  return [
    { base: 'Iron Greatsword', slot: 'weapon', cost: 120 + p.level * 6 },
    { base: 'Emberglass Staff', slot: 'weapon', cost: 120 + p.level * 6 },
    { base: 'Whisperblades', slot: 'weapon', cost: 120 + p.level * 6 },
    { base: 'Tower Shield', slot: 'offhand', cost: 90 + p.level * 5 },
    { base: 'Chainmail', slot: 'chest', cost: 100 + p.level * 5 },
    { base: 'Iron Helm', slot: 'helm', cost: 70 + p.level * 4 },
    { base: 'Striders', slot: 'boots', cost: 60 + p.level * 4 },
    { base: 'Signet of Ash', slot: 'ring', cost: 80 + p.level * 4 },
    { base: 'Hollow Pendant', slot: 'amulet', cost: 90 + p.level * 5 },
  ];
}

// ------------------------------------------------------------------ loops
const TICK_MS = 50;
let last = Date.now();
setInterval(() => {
  const nowMs = Date.now();
  let dt = (nowMs - last) / 1000;
  last = nowMs;
  dt = Math.min(0.12, dt);
  game.tick(dt);
}, TICK_MS);

setInterval(() => {
  const evs = game.flushEvents();
  for (const [, conn] of conns) {
    const p = conn.player;
    if (!p || !p.conn) continue;
    const ents = game.snapshot(p);
    const ev = evs.filter(e => {
      if (e.toId != null) return e.toId === p.id;
      if (e.area) return e.area === p.area;
      if (e.pos) return Math.hypot(e.pos.x - p.x, e.pos.y - p.y) < 46;
      return true;
    });
    send(conn, { t: 'snap', s: Math.floor(game.t / 66), time: Date.now(), ents, ev });
  }
}, 1000 / 15);

setInterval(() => game.save(), 10000);

// heartbeat
setInterval(() => {
  for (const [ws, c] of conns) {
    if (!c.alive) { try { ws.terminate(); } catch { /* */ } conns.delete(ws); continue; }
    c.alive = false;
    try { ws.ping(); } catch { /* */ }
  }
}, 15000);

function shutdown() {
  try { game.save(); } catch { /* */ }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

const port = Number(process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : (process.env.PORT || 8080));
server.listen(port, '127.0.0.1', () => {
  console.log(`[cinderreach] listening on http://127.0.0.1:${port}/  (ws on same port)`);
});