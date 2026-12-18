// Lasthearth server: static files over HTTP, the game over a WebSocket on /ws, characters on disk.
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { CLASSES, SKILLS, SLOTS, ATTRS, INV_SIZE, MAX_LEVEL, MAX_FLASKS, DT, QUESTS } from '../shared/defs.js';
import { Realm } from './realm.js';
import { Player, newCharData } from './player.js';
import { validItem, reId } from './items.js';
import { onLeave } from './social.js';
import { Director, filmCharData } from './film.js';

const here = path.dirname(fileURLToPath(import.meta.url)); // server/ when run from source, dist/ when bundled
const root = path.resolve(here, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1]; const e = process.argv.find((a) => a.startsWith(k + '=')); return e ? e.slice(k.length + 1) : d; };
const PORT = parseInt(arg('--port', process.env.PORT || '8080'), 10);
const DATA = path.resolve(arg('--data', path.join(root, 'data')));
const DIST = path.resolve(arg('--dist', path.basename(here) === 'dist' ? here : path.join(root, 'dist')));
const CHARS = path.join(DATA, 'chars');
fs.mkdirSync(CHARS, { recursive: true });

const MAX_PLAYERS = 120, MAX_FILM_REALMS = 6;
const main = new Realm('main');
main.savePlayer = (p) => saveChar(p);
const filmRealms = new Map();

// ------------------------------------------------------------------------- persistence
const hashToken = (t) => crypto.createHash('sha256').update('lasthearth:' + t).digest('hex');
const charFile = (name) => path.join(CHARS, name.toLowerCase().replace(/[^a-z0-9_-]/g, '_') + '.json');
function loadChar(name) {
  try { return sanitizeChar(JSON.parse(fs.readFileSync(charFile(name), 'utf8'))); } catch { return null; }
}
function sanitizeChar(d) {
  if (!d || typeof d.cls !== 'string' || !Object.hasOwn(CLASSES, d.cls) || typeof d.name !== 'string') return null;
  const int = (v, lo, hi, def) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : def);
  d.level = int(d.level, 1, MAX_LEVEL, 1); d.xp = int(d.xp, 0, 1e9, 0); d.gold = int(d.gold, 0, 2e9, 0); d.flasks = int(d.flasks, 0, MAX_FLASKS, 0);
  d.attrPts = int(d.attrPts, 0, 999, 0); d.skillPts = int(d.skillPts, 0, 99, 0);
  const alloc = {}; for (const k of ATTRS) alloc[k] = int(d.alloc && d.alloc[k], 0, 999, 0); d.alloc = alloc;
  const skills = {}; for (const id of CLASSES[d.cls].skills) { const r = int(d.skills && d.skills[id], 0, 10, 0); if (r > 0 || SKILLS[id].lvl <= d.level) skills[id] = Math.max(1, r); } d.skills = skills;
  d.talents = [0, 1, 2].map((i) => (d.talents && (d.talents[i] === 0 || d.talents[i] === 1) ? d.talents[i] : -1));
  d.wps = Array.isArray(d.wps) ? d.wps.filter((x) => typeof x === 'string').slice(0, 8) : ['town']; if (!d.wps.includes('town')) d.wps.push('town');
  d.quest = d.quest && Number.isInteger(d.quest.i) ? { i: Math.max(0, Math.min(QUESTS.length, d.quest.i)), n: int(d.quest.n, 0, 999, 0) } : { i: 0, n: 0 };
  const inv = new Array(INV_SIZE).fill(null);
  if (Array.isArray(d.inv)) d.inv.slice(0, INV_SIZE).forEach((it, i) => { if (validItem(it)) inv[i] = reId(it); });
  d.inv = inv;
  const eq = {}; for (const s of SLOTS) { const it = d.equip && d.equip[s]; if (validItem(it) && it.slot === s) eq[s] = reId(it); } d.equip = eq;
  return d;
}
function saveChar(p) {
  if (p.realm.film || p.noSave) return;
  const f = charFile(p.name), tmp = f + '.' + process.pid + '.tmp';
  try { fs.writeFileSync(tmp, JSON.stringify(p.saveData())); fs.renameSync(tmp, f); p.dirty = false; } catch (e) { console.error('save failed', p.name, e.message); }
}
function saveAll() { for (const p of main.players.values()) saveChar(p); }

// ------------------------------------------------------------------------- http
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.map': 'application/json' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/status') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ players: main.players.size, monsters: main.monsters.size, film: filmRealms.size, tickMs: Math.round(tickAvg * 100) / 100, uptime: Math.round(process.uptime()) })); }
  if (u === '/') u = '/index.html';
  const f = path.normalize(path.join(DIST, u));
  if (!f.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(buf);
  });
});

// ------------------------------------------------------------------------- websocket
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192, perMessageDeflate: false });
const NAME_RE = /^[A-Za-z][A-Za-z0-9_'-]{2,15}$/;

function join(ws, o) {
  if (ws.player) return;
  if (!o || typeof o !== 'object') return reject(ws, 'Bad hello.');
  const name = String(o.name || '').trim(), cls = o.cls, token = String(o.token || '');
  if (!NAME_RE.test(name)) return reject(ws, 'Names are 3 to 16 letters or digits, starting with a letter.');
  if (token.length < 8 || token.length > 128) return reject(ws, 'Bad token.');
  let realm = main, data, role = null;
  if (o.film && typeof o.film === 'object') {
    const id = String(o.film.id || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
    if (!id) return reject(ws, 'Bad film id.');
    if (typeof cls !== 'string' || !Object.hasOwn(CLASSES, cls)) return reject(ws, 'Choose a class.');
    realm = filmRealms.get(id);
    if (!realm) {
      if (filmRealms.size >= MAX_FILM_REALMS) { // never let old or squatted film realms block a new film: retire the oldest
        const [oldId, old] = filmRealms.entries().next().value;
        for (const q of [...old.players.values()]) { try { q.conn.close(); } catch {} leave(q.conn); }
        filmRealms.delete(oldId);
      }
      realm = new Realm('film-' + id, { film: true }); realm.director = new Director(realm); filmRealms.set(id, realm);
    }
    if (realm.players.size >= 8) return reject(ws, 'That film is full.');
    role = o.film.role === 'hero' && ![...realm.players.values()].some((p) => p.filmRole === 'hero') ? 'hero' : 'extra';
    data = filmCharData(name, cls, role);
  } else {
    if (main.players.size >= MAX_PLAYERS) return reject(ws, 'Lasthearth is full. Try again in a moment.');
    const th = hashToken(token);
    for (const q of main.players.values()) if (q.name.toLowerCase() === name.toLowerCase()) { // already online: only the owner may take over
      if (q.tokenHash !== th) return reject(ws, 'That name belongs to someone else.');
      try { q.conn.send(JSON.stringify(['reject', 'You joined from somewhere else.'])); q.conn.close(); } catch {}
      leave(q.conn); // saves the live character before it is loaded again below
    }
    data = loadChar(name);
    if (data) {
      if (data.tokenHash !== th) return reject(ws, 'That name belongs to someone else.');
    } else {
      if (typeof cls !== 'string' || !Object.hasOwn(CLASSES, cls)) return reject(ws, 'Choose a class.');
      data = newCharData(name, cls); data.tokenHash = th;
    }
  }
  const p = new Player(realm, ws, data);
  p.filmRole = role;
  if (realm.film) p.safe = false;
  ws.player = p;
  realm.players.set(p.id, p);
  ws.send(JSON.stringify(['welcome', { id: p.id, time: realm.nowMs(), realm: realm.name, char: p.charMsg(), inv: { items: p.inv, equip: p.equip } }]));
  p.charDirty = false; p.invDirty = false;
  if (!realm.film) {
    saveChar(p);
    const q = p.questDef();
    p.send(['sys', `Welcome to Lasthearth, ${p.name}. ${main.players.size} ${main.players.size === 1 ? 'soul keeps' : 'souls keep'} the fire tonight.`, 'info']);
    if (q) p.send(['sys', `Quest: ${q.title} — ${q.text}`, 'quest']);
    for (const x of main.players.values()) if (x !== p) x.send(['sys', `${p.name} the ${CLASSES[p.cls].name} has come in from the dark.`, 'info']);
  }
}
function reject(ws, why) { try { ws.send(JSON.stringify(['reject', why])); } catch {} }
function leave(ws) {
  const p = ws.player; if (!p || p.gone) return;
  p.gone = true; ws.player = null;
  const R = p.realm;
  try { onLeave(R, p); } catch (e) { console.error(e); }
  saveChar(p);
  R.players.delete(p.id);
  if (!R.film) for (const x of R.players.values()) x.send(['sys', `${p.name} has gone back into the dark.`, 'info']);
}

wss.on('connection', (ws) => {
  ws.player = null; ws.budget = 60; ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (raw, isBinary) => {
    if (isBinary) return;
    if (--ws.budget < 0) { if (ws.budget < -400) ws.close(); return; } // flood protection (refilled every tick)
    let m;
    try { m = JSON.parse(raw.toString()); } catch { return; }
    if (!Array.isArray(m) || typeof m[0] !== 'string') return;
    try {
      const type = m[0];
      if (type === 'ping') { const R = ws.player ? ws.player.realm : main; return ws.send(JSON.stringify(['pong', m[1], R.nowMs()])); }
      if (type === 'hello') return join(ws, m[1]);
      const p = ws.player; if (!p) return;
      if (type === 'film') { if (p.realm.film && p.filmRole === 'hero' && m[1] === 'scene') p.realm.director.stage(m[2]); return; }
      p.handle(type, m);
    } catch (e) { console.error('message', m[0], e); }
  });
  ws.on('close', () => leave(ws));
  ws.on('error', () => {});
});

// ------------------------------------------------------------------------- main loop
let tickAvg = 0, next = Date.now() + 50, lastSave = Date.now();
function loop() {
  const now = Date.now();
  let n = 0;
  while (now >= next && n < 3) {
    const t0 = performance.now();
    try { main.tick(); } catch (e) { console.error('tick', e); }
    for (const [id, R] of filmRealms) {
      try { R.tick(); } catch (e) { console.error('film tick', e); }
      if (!R.players.size && R.time - R.lastActive > 5) filmRealms.delete(id);
    }
    tickAvg = tickAvg * 0.98 + (performance.now() - t0) * 0.02;
    next += 50; n++;
  }
  if (now - next > 500) next = now + 50; // fell far behind: drop the backlog instead of spiralling
  for (const ws of wss.clients) ws.budget = Math.min(90, ws.budget + 4);
  if (now - lastSave > 15000) { lastSave = now; for (const p of main.players.values()) if (p.dirty) saveChar(p); }
  setTimeout(loop, Math.max(1, next - Date.now()));
}
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch {} } }, 20000);

function shutdown() { try { saveAll(); } catch {} process.exit(0); }
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
process.on('uncaughtException', (e) => { console.error('uncaught', e); });

server.listen(PORT, '0.0.0.0', () => { console.log(`Lasthearth is burning at http://127.0.0.1:${PORT}/  (data: ${DATA})`); loop(); });
