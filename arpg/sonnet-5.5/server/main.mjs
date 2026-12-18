// Candlewick server: static files + WebSocket game server (single authoritative world).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { TICK_MS, NAME_RE } from '../shared/consts.js';
import { CLASSES, SKILLS } from '../shared/game/classes.js';
import { genItem } from '../shared/game/items.js';
import { Store } from './store.mjs';
import { World } from './world.mjs';
import { Player, newCharacter } from './players.mjs';
import * as Skills from './skills.mjs';
import * as Social from './social.mjs';
import * as Events from './events.mjs';
import { createFilmSession } from './showcase.mjs';
import { EQUIP_SLOTS } from '../shared/stats.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const PORT = parseInt(arg('port', process.env.PORT || '8080'), 10);
const HOST = arg('host', '0.0.0.0');
const DATA = path.resolve(arg('data', process.env.CANDLEWICK_DATA || path.join(root, 'data')));
const DIST = path.join(root, 'dist');

let store;
try { store = new Store(DATA); } catch (e) { const alt = path.join((await import('node:os')).tmpdir(), 'candlewick-data'); console.warn(`[candlewick] cannot use ${DATA} (${e.message}); falling back to ${alt}`); store = new Store(alt); }
const world = new World(store, { name: 'main', persist: true, huntFirst: process.env.CANDLEWICK_HUNT_FIRST ? +process.env.CANDLEWICK_HUNT_FIRST : 150 });
console.log(`[candlewick] world ready: ${world.monsters.size} monsters in ${world.packs.length} packs`);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.map': 'application/json' };
const server = http.createServer((req, res) => {
  try { handleHttp(req, res); } catch { try { res.writeHead(400); res.end('bad request'); } catch {} }
});
function handleHttp(req, res) {
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch { res.writeHead(400); res.end('bad request'); return; }
  if (url.includes('\0') || url.includes('\\')) { res.writeHead(400); res.end('bad request'); return; }
  if (url === '/healthz') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, players: world.players.size, monsters: world.monsters.size, tick: world.tick, heapMB: Math.round(process.memoryUsage().heapUsed / 1e6), rssMB: Math.round(process.memoryUsage().rss / 1e6) })); return; }
  if (url === '/') url = '/index.html';
  const file = path.normalize(path.join(DIST, url));
  if (!file.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(buf);
  });
}
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16384, perMessageDeflate: false });

const DEBUG = process.env.CANDLEWICK_DEBUG === '1';
const finite = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
function handleJoin(ws, m) {
  if (m.film === true) return handleFilmJoin(ws);
  const name = String(m.name ?? '').trim().replace(/\s+/g, ' ');
  if (!NAME_RE.test(name)) return ws.send(JSON.stringify({ k: 'err', c: 'name', t: 'Names are 3–16 letters, numbers, spaces, - _ \'' }));
  const token = String(m.token ?? '');
  if (token.length < 12 || token.length > 80) return ws.send(JSON.stringify({ k: 'err', c: 'token', t: 'Bad session key' }));
  const key = Store.key(name);
  if (key.length < 3) return ws.send(JSON.stringify({ k: 'err', c: 'name', t: 'Pick a different name' }));
  const th = Store.hashToken(token);
  let ch = null;
  if (store.exists(key)) {
    ch = store.load(key);
    if (!ch) return ws.send(JSON.stringify({ k: 'err', c: 'load', t: 'Could not load that hero' }));
    if (ch.th !== th) return ws.send(JSON.stringify({ k: 'err', c: 'name_taken', t: `"${ch.name}" belongs to another hero. Enter its key, or pick another name.` }));
  } else {
    const cls = String(m.cls ?? '');
    if (!Object.hasOwn(CLASSES, cls)) return ws.send(JSON.stringify({ k: 'err', c: 'class', t: 'Pick a class' }));
    ch = newCharacter(name, cls, th);
    store.saveNow(key, ch);
  }
  // kick duplicate session
  const old = world.byName.get(ch.name.toLowerCase());
  if (old) { try { old.sendObj({ k: 'kicked', t: 'Logged in from another place' }); old.ws.close(); } catch {} world.removePlayer(old); old.ws = null; }
  const p = new Player(ws, ch, key, world);
  world.addPlayer(p);
  const sp = world.map.spawn;
  p.enter(sp.x + (Math.random() - 0.5) * 8, sp.y + (Math.random() - 0.5) * 3);
  p.ws = ws; ws.player = p;
  p.sendObj({
    k: 'welcome', id: p.id, ch: p.fullChar(), x: p.x, y: p.y, T: world.tick, tickMs: TICK_MS, hp: p.hp, res: p.res, v: 1,
    npcs: world.map.npcs, wps: world.map.waypoints, bossState: bossBrief(world), online: world.players.size,
  });
  p.sendObj({ k: 'msg', t: `Welcome to Candlewick, ${ch.name}. Press H for help.`, c: 'sys' });
  { const h = Events.huntFor(world); if (h) p.sendObj({ k: 'hunt', ...h }); }
  if (!/^Bot[a-z0-9]{6,}$/.test(ch.name)) world.broadcast({ k: 'sys', t: `${ch.name} (${ch.cls} ${ch.level}) arrived.`, id: p.id });
}
const filmWorlds = new Set();
const FILM_NAMES = ['Aurelia', 'Cassian', 'Isolde', 'Rowan', 'Seraphine', 'Tamsin', 'Corvin'];
function handleFilmJoin(ws) {
  while (filmWorlds.size >= 6) { const old = filmWorlds.values().next().value; filmWorlds.delete(old); for (const pl of [...old.players.values()]) { try { pl.ws?.close?.(); } catch {} } }
  const heroName = FILM_NAMES[Math.floor(Math.random() * FILM_NAMES.length)];
  const sess = createFilmSession({ store, dispatch, ws, heroName, heroCls: 'emberist' });
  filmWorlds.add(sess.world);
  const p = sess.hero; p.ws = ws; ws.player = p; const w = sess.world;
  p.sendObj({ k: 'welcome', id: p.id, ch: p.fullChar(), x: p.x, y: p.y, T: w.tick, tickMs: TICK_MS, hp: p.hp, res: p.res, v: 1, npcs: w.map.npcs, wps: w.map.waypoints, bossState: bossBrief(w), online: 4, film: 1 });
}
function bossBrief(w = world) { const S = w.bossState; return { phase: S.phase, br: S.br.map((b) => (b.lit ? 1 : 0)), engaged: S.engaged }; }

function onMessage(ws, raw) {
  let m;
  try { m = JSON.parse(raw); } catch { return; }
  if (!m || typeof m !== 'object' || typeof m.k !== 'string') return;
  const p = ws.player;
  if (!p) { if (m.k === 'join' && !ws.joining) { ws.joining = true; try { handleJoin(ws, m); } finally { ws.joining = false; } } else if (m.k === 'ping') ws.send(JSON.stringify({ k: 'pong', t: m.t, T: world.tick })); return; }
  // rate limit: token bucket
  const now = Date.now();
  p.bucket = Math.min(200, (p.bucket ?? 200) + (now - (p.bucketT ?? now)) * 0.12); p.bucketT = now;
  if (p.bucket < 1) { p.dropped = (p.dropped || 0) + 1; if (p.dropped > 2000) ws.close(); return; }
  p.bucket -= 1;
  try { dispatch(p, m); } catch (e) { console.error('dispatch error', m.k, e); }
}
function dispatch(p, m) {
  const w = p.world;
  switch (m.k) {
    case 'i': {
      if (p.inq.length < 8) p.inq.push({ q: m.q | 0, x: finite(m.x), y: finite(m.y) });
      return;
    }
    case 'c': if (!Object.hasOwn(SKILLS, String(m.s))) return; return Skills.cast(w, p, { s: String(m.s), x: finite(m.x, NaN), y: finite(m.y, NaN), t: m.t | 0 });
    case 'pk': p.pickup(m.id | 0); return;
    case 'use': p.usePotion(m.w); return;
    case 'eq': p.equip(m.i | 0, m.slot); return;
    case 'ue': if (EQUIP_SLOTS.includes(String(m.slot))) p.unequip(String(m.slot)); return;
    case 'trash': Social.trashItem(w, p, m.i); return;
    case 'sw': Social.swapInv(w, p, m.a, m.b); return;
    case 'shop': Social.shopOp(w, p, m); return;
    case 'stash': Social.stashOp(w, p, m); return;
    case 'sk': p.learnSkill(String(m.id)); return;
    case 'mod': p.setMod(String(m.id), m.mod === null ? null : String(m.mod)); return;
    case 'tal': p.setTalent(String(m.id)); return;
    case 'bar': p.setBar(m.i | 0, m.id === null ? null : String(m.id)); return;
    case 'respec': p.respec(); return;
    case 'chat': Social.chat(w, p, m); return;
    case 'party': Social.partyOp(w, p, m); return;
    case 'trade': Social.tradeOp(w, p, m); return;
    case 'chest': Social.openChest(w, p, String(m.id)); return;
    case 'interact': Social.interact(w, p, String(m.npc)); return;
    case 'emote': Social.emote(w, p, String(m.e)); return;
    case 'rv': Social.startRevive(w, p, m.id | 0); return;
    case 'respawn': Social.respawn(w, p); return;
    case 'ping': p.sendObj({ k: 'pong', t: m.t, T: w.tick }); return;
    case 'recall': if (!p.dead && !p.recall) { p.recall = { at: w.time + 3.5 }; w.emit('rcl', p.x, p.y, p.id, 3.5); } else if (p.recall) { p.recall = null; p.msg('Recall cancelled.', 'sys'); } return;
    case 'wp': {
      if (p.dead || (p.wpCd || 0) > w.time) return;
      const dest = w.map.waypoints.find((x) => x.id === m.id);
      if (!dest || !p.ch.wps.includes(dest.id)) return p.err('wp', 'Waypoint not discovered');
      const near = w.map.waypoints.some((x) => Math.hypot(x.x - p.x, x.y - p.y) < 8);
      if (!near) return p.err('wp', 'Stand next to a waypoint stone');
      p.wpCd = w.time + 3;
      w.emit('port', p.x, p.y, p.id);
      p.teleport(dest.x + 2.5, dest.y + 1.5);
      w.emit('port', p.x, p.y, p.id);
      return;
    }
    case 'dbg': {
      if (!DEBUG) return;
      if (m.op === 'level') { p.ch.level = Math.min(30, m.n | 0); p.ch.xp = 0; p.refreshStats(); p.hp = p.S.maxHp; p.dirty.add('skills'); p.dirty.add('xp'); }
      else if (m.op === 'gold') { p.addGold(m.n | 0); }
      else if (m.op === 'tp') { p.teleport(+m.x, +m.y); }
      else if (m.op === 'item') { for (let i = 0; i < (m.n || 1); i++) p.giveItem(genItem(Math.random, m.l || p.ch.level, { rarity: m.r, cls: p.ch.cls, slot: m.slot, base: m.base })); }
      else if (m.op === 'wps') { p.ch.wps = w.map.waypoints.map((x) => x.id); p.dirty.add('wps'); }
      else if (m.op === 'god') { p.invulnUntil = w.time + 99999; }
      else if (m.op === 'god2') { p.godMode = true; }
      return;
    }
    case 'inspect': {
      const q = w.players.get(m.id | 0); if (!q || !q.joined || Math.hypot(q.x - p.x, q.y - p.y) > 60) return;
      p.sendObj({ k: 'insp', id: q.id, n: q.ch.name, c: q.ch.cls, lv: q.ch.level, eq: q.ch.eq, kills: q.ch.kills, bk: q.ch.bossKills });
      return;
    }
  }
}

wss.on('connection', (ws, req) => {
  if (wss.clients.size > 400) { try { ws.close(1013, 'server busy'); } catch {} return; }
  ws.isAlive = true;
  ws.joinTimer = setTimeout(() => { if (!ws.player) { try { ws.close(); } catch {} } }, 20000);
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', (data, isBinary) => { if (isBinary) return; onMessage(ws, data.toString()); });
  ws.on('close', () => { clearTimeout(ws.joinTimer); const p = ws.player; if (p && p.ws === ws) { p.ws = null; p.world.removePlayer(p); if (p.world.film) filmWorlds.delete(p.world); } });
  ws.on('error', () => {});
});
// ping/pong keepalive
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { try { ws.terminate(); } catch {} continue; } ws.isAlive = false; try { ws.ping(); } catch {} } }, 15000).unref();

// ---- main loop with catch-up ----
let last = performance.now(), acc = 0;
let maxTickMs = 0, tickSum = 0, tickN = 0;
setInterval(() => {
  const now = performance.now(); acc += now - last; last = now;
  let n = 0;
  while (acc >= TICK_MS && n < 4) {
    const t0 = performance.now();
    try { world.step(); } catch (e) { console.error('tick error', e); }
    for (const fw of filmWorlds) { try { fw.step(); } catch (e) { console.error('film tick error', e); } }
    const d = performance.now() - t0; tickSum += d; tickN++; if (d > maxTickMs) maxTickMs = d;
    acc -= TICK_MS; n++;
  }
  if (acc > 250) acc = 0;
}, 4);
setInterval(() => {
  if (process.env.CANDLEWICK_STATS) console.log(`[stats] players=${world.players.size} monsters=${world.monsters.size} tick avg=${(tickSum / Math.max(1, tickN)).toFixed(2)}ms max=${maxTickMs.toFixed(1)}ms kills=${world.stats.kills} boss=${world.boss ? Math.round(100 * world.boss.hp / world.boss.maxHp) + '%/ph' + world.bossState.phase + (world.bossState.engaged ? '/eng' : '') + '/t' + (world.boss.target || 0) : '-'}`);
  tickSum = 0; tickN = 0; maxTickMs = 0;
}, 10000).unref();

function shutdown() {
  console.log('[candlewick] saving...');
  for (const p of world.players.values()) { try { p.save(true); } catch {} }
  store.flush(true);
  process.exit(0);
}
process.on('uncaughtException', (e) => { console.error('[candlewick] uncaught exception:', e && e.stack || e); });
process.on('unhandledRejection', (e) => { console.error('[candlewick] unhandled rejection:', e && e.stack || e); });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
server.listen(PORT, HOST, () => console.log(`[candlewick] listening on http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}/`));
