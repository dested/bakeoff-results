// Networking, client-side prediction with server reconciliation, entity interpolation buffers.
import { G, FLAG, emit, nowMs } from './state.js';
import { getMap } from '../shared/map.js';
import { moveCircle } from '../shared/physics.js';
import { computeStats } from '../shared/stats.js';
import { PLAYER_RADIUS, TICK_MS } from '../shared/consts.js';

export const INTERP_MS = 115;
export const Pred = { x: 0, y: 0, px: 0, py: 0, f: Math.PI / 2, seq: 0, pending: [], hist: new Map(), corrX: 0, corrY: 0, acc: 0, moving: false, stopped: true };
const map = getMap();

let sendQ = [];
export function send(o) {
  const ws = G.ws;
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(o));
}
export function connect(cred, hooks = {}) {
  G.cred = cred;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  clearInterval(G.pingTimer);
  const ws = new WebSocket(`${proto}://${location.host}/ws`);
  G.ws = ws;
  ws.onopen = () => {
    G.connected = true;
    send({ k: 'join', name: cred.name, cls: cred.cls, token: cred.token, film: cred.film ? true : undefined });
    G.pingTimer = setInterval(() => send({ k: 'ping', t: nowMs() }), 2000);
  };
  ws.onmessage = (ev) => { if (G.ws !== ws) return; let m; try { m = JSON.parse(ev.data); } catch { return; } handle(m); };
  ws.onclose = () => {
    if (G.ws !== ws) return;
    G.connected = false; clearInterval(G.pingTimer);
    const was = G.joined; G.joined = false;
    emit('disconnected', was);
    if (G.noReconnect) return;
    // keep trying to get back in (server restart, network blip)
    setTimeout(() => { if (!G.connected && !G.noReconnect) connect(cred); }, 1200);
  };
  ws.onerror = () => {};
}

function resetWorld() {
  G.lastSnapT = 0;
  G.ents.clear(); G.drops.clear(); G.evq = []; G.serverOffset = null;
  Pred.pending.length = 0; Pred.hist.clear(); Pred.corrX = Pred.corrY = 0;
}

function handle(m) {
  emit('raw', m);
  switch (m.k) {
    case 'welcome': {
      resetWorld();
      G.id = m.id; G.ch = m.ch; G.S = computeStats(G.ch); G.npcs = m.npcs; G.wps = m.wps; G.joined = true; G.tickMs = m.tickMs || TICK_MS;
      G.me.x = m.x; G.me.y = m.y; G.me.hp = m.hp; G.me.maxHp = G.S.maxHp; G.me.res = m.res || 0; G.me.maxRes = G.S.maxRes; G.me.spd = G.S.moveSpeed; G.me.fl = 0;
      Pred.x = Pred.px = m.x; Pred.y = Pred.py = m.y; Pred.seq = 0;
      G.boss = m.bossState || G.boss;
      G.accountKey = m.accountKey; G.welcomeMsg = m;
      emit('welcome', m);
      break;
    }
    case 's': snapshot(m); break;
    case 'ch': {
      for (const k in m) if (k !== 'k') G.ch[k] = m[k];
      G.S = computeStats(G.ch);
      emit('ch', m);
      break;
    }
    case 'rs': for (const e of [...G.ents.values()]) emit('ent-', e); G.ents.clear(); break;
    case 'pong': G.rtt = G.rtt * 0.7 + (nowMs() - m.t) * 0.3; break;
    case 'dr': G.drops.set(m.id, { id: m.id, x: m.x, y: m.y, it: m.it, g: m.g, p: m.p, from: m.from, t: nowMs() }); emit('drop+', G.drops.get(m.id)); break;
    case 'dg': G.drops.delete(m.id); emit('drop-', m.id); break;
    case 'pk': { const d = G.drops.get(m.id); G.drops.delete(m.id); emit('drop-', m.id); emit('picked', m, d); break; }
    case 'party': G.party = m; emit('party', m); break;
    case 'hunt': G.hunt = m.end ? null : { ...m, t0: nowMs() }; emit('hunt', G.hunt); break;
    case 'chestok': (G.chestOpen ||= {})[m.id] = nowMs() + m.until * 1000; break;
    case 'kicked': G.noReconnect = true; emit('kicked', m); break;
    case 'err': emit('err', m); break;
    default: emit('srv:' + m.k, m);
  }
}

function snapshot(m) {
  if (m.T <= (G.lastSnapT || 0)) return;   // stale / duplicate (defensive; TCP is ordered)
  G.lastSnapT = m.T;
  const arrival = nowMs();
  const T = m.T, tms = T * TICK_MS;
  const o = arrival - tms;
  if (G.serverOffset === null) G.serverOffset = o; else G.serverOffset += (o - G.serverOffset) * (o < G.serverOffset ? 0.5 : 0.03);
  G.latestT = tms;
  const me = m.me;
  G.me.x = me[0]; G.me.y = me[1]; G.me.hp = me[2]; G.me.maxHp = me[3]; G.me.res = me[4]; G.me.maxRes = me[5]; G.me.spd = me[6]; const fl = me[7]; G.me.barrier = me[8];
  const prevFl = G.me.fl; G.me.fl = fl;
  // reconcile
  reconcile(m.a, me[0], me[1], fl);
  if (m.add) for (const e of m.add) addEnt(e, tms);
  if (m.u) for (const u of m.u) {
    const e = G.ents.get(u[0]); if (!e) continue;
    e.buf.push({ T: tms, x: u[1], y: u[2], f: u[3], hp: u[4], st: u[5] });
    if (e.buf.length > 12) e.buf.shift();
    e.hp = u[4]; e.stRaw = u[5];
    if (e.k === 'm') { const st = u[5] & 0xff; if (st !== e.st) { e.st = st; e.stT = nowMs(); } e.flags = u[5] >> 8; } else { e.fl = u[5]; }
  }
  if (m.rm) for (const id of m.rm) { const e = G.ents.get(id); if (e) { G.ents.delete(id); emit('ent-', e); } }
  if (m.ev) for (const ev of m.ev) { G.evq.push({ at: tms, ev }); }
}
function addEnt(d, tms) {
  const old = G.ents.get(d.id);
  const e = { id: d.id, k: d.k, d: d.d, c: d.c, n: d.n, lv: d.lv, hp: d.hp, mh: d.mh, st: d.st | 0, stT: nowMs(), sc: d.sc || 1, el: d.el || '', ld: d.ld, ec: d.ec, eq: d.eq, sl: d.sl, fl: d.fl | 0, dead: d.dead, flags: 0,
    x: d.x, y: d.y, f: d.f, buf: [{ T: tms, x: d.x, y: d.y, f: d.f, hp: d.hp, st: d.st | d.fl || 0 }], rx: d.x, ry: d.y, rf: d.f, speed: 0, anim: null };
  G.ents.set(d.id, e);
  if (old) emit('ent-', old);
  emit('ent+', e);
}

// ---- render-time sampling of remote entities ----
export function renderServerTime(now) { return now - (G.serverOffset ?? now) - INTERP_MS; }
export function sampleEntity(e, rt) {
  const b = e.buf;
  let i = b.length - 1;
  if (i < 0) return;
  if (rt >= b[i].T) { const s = b[i]; // hold (entities that stopped are not re-sent)
    e.x = s.x; e.y = s.y; e.f = s.f; return; }
  while (i > 0 && b[i - 1].T > rt) i--;
  if (i === 0) { e.x = b[0].x; e.y = b[0].y; e.f = b[0].f; return; }
  const a = b[i - 1], c = b[i], t = (rt - a.T) / Math.max(1, c.T - a.T);
  // large jumps (teleports) are not interpolated
  if (Math.hypot(c.x - a.x, c.y - a.y) > 6) { e.x = c.x; e.y = c.y; e.f = c.f; return; }
  e.x = a.x + (c.x - a.x) * t; e.y = a.y + (c.y - a.y) * t;
  let d = c.f - a.f; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; e.f = a.f + d * t;
}

// ---- prediction ----
function canMove(fl) { return !(fl & (FLAG.DEAD | FLAG.STUN | FLAG.ROOT | FLAG.FORCED)); }
function simStep(x, y, dx, dy) {
  const len = Math.hypot(dx, dy);
  if (len < 0.01) return [x, y];
  if (len > 1) { dx /= len; dy /= len; }
  const sp = G.me.spd * (TICK_MS / 1000) * Math.min(1, len);
  const o = moveCircle(map, map.solid, x, y, dx * sp, dy * sp, PLAYER_RADIUS);
  return [o[0], o[1]];
}
export function stepInput(dx, dy) {
  const fl = G.me.fl;
  Pred.px = Pred.x; Pred.py = Pred.y;
  const moving = Math.hypot(dx, dy) > 0.01;
  if (!moving && Pred.stopped && Pred.pending.length === 0) return false; // idle: nothing to send
  if (canMove(fl) && moving) {
    const r = simStep(Pred.x, Pred.y, dx, dy);
    Pred.x = r[0]; Pred.y = r[1];
    if (moving) Pred.f = Math.atan2(dy, dx);
  }
  const q = ++Pred.seq;
  Pred.pending.push({ q, dx, dy });
  Pred.hist.set(q, { x: Pred.x, y: Pred.y });
  if (Pred.pending.length > 12) { const o = Pred.pending.shift(); Pred.hist.delete(o.q); }
  send({ k: 'i', q, x: +dx.toFixed(3), y: +dy.toFixed(3) });
  Pred.stopped = !moving;
  return true;
}
function reconcile(ack, sx, sy, fl) {
  const h = Pred.hist.get(ack);   // where we predicted to be right after input `ack`
  while (Pred.pending.length && Pred.pending[0].q <= ack) { Pred.hist.delete(Pred.pending[0].q); Pred.pending.shift(); }
  const ex = Pred.x + Pred.corrX, ey = Pred.y + Pred.corrY; // where it is being drawn now
  if (fl & (FLAG.FORCED | FLAG.DEAD)) { Pred.x = sx; Pred.y = sy; Pred.px = sx; Pred.py = sy; Pred.pending.length = 0; Pred.hist.clear(); Pred.corrX = Pred.corrY = 0; return; }
  let nx, ny;
  if (h) {
    const err = Math.hypot(h.x - sx, h.y - sy);
    if (err < 0.03) return;
    nx = sx; ny = sy;
  } else if (Pred.pending.length === 0) {
    const err = Math.hypot(Pred.x - sx, Pred.y - sy);
    if (err < 0.03) return;
    nx = sx; ny = sy;
  } else return; // acked entry no longer known; wait
  // replay unacked inputs on top of the authoritative position
  if (canMove(fl)) for (const p of Pred.pending) { const r = simStep(nx, ny, p.dx, p.dy); nx = r[0]; ny = r[1]; Pred.hist.set(p.q, { x: nx, y: ny }); }
  const jump = Math.hypot(nx - ex, ny - ey);
  (G.recLog ||= []).length < 12 && G.recLog.push({ ack, hist: h ? [+h.x.toFixed(2), +h.y.toFixed(2)] : null, srv: [+sx.toFixed(2), +sy.toFixed(2)], pend: Pred.pending.map((p) => p.q).join(','), pred: [+Pred.x.toFixed(2), +Pred.y.toFixed(2)], seq: Pred.seq });
  G.rec = (G.rec || 0) + 1; G.recMax = Math.max(G.recMax || 0, jump); if (jump > 3) G.snaps = (G.snaps || 0) + 1;
  Pred.x = nx; Pred.y = ny;
  if (jump > 3) { Pred.px = nx; Pred.py = ny; Pred.corrX = Pred.corrY = 0; }
  else { Pred.corrX = ex - nx; Pred.corrY = ey - ny; }
}
export function decayCorrection(dt) { const k = Math.exp(-dt * 10); Pred.corrX *= k; Pred.corrY *= k; if (Math.abs(Pred.corrX) < 0.002) Pred.corrX = 0; if (Math.abs(Pred.corrY) < 0.002) Pred.corrY = 0; }
export function myPos(alpha) {
  return [Pred.px + (Pred.x - Pred.px) * alpha + Pred.corrX, Pred.py + (Pred.y - Pred.py) * alpha + Pred.corrY];
}
