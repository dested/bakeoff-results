// Lasthearth client netcode: connection, protocol handling, own-player prediction and
// reconciliation, remote entity interpolation. No DOM access: runs in the browser and in Node (bots).
import { CLASSES, SKILLS, MONSTERS, ST, HF, PLAYER_R, BASE_MOVE, DT, skillLock, skillCast, FLASK_CD } from '../../shared/defs.js';
import { followPath, dashStep, blinkDest, findPath, clamp, boxBlocked } from '../../shared/util.js';
import { lookOf } from '../../shared/items.js';

const STEP = DT;
const HIST_SEC = 2.2;
const r2 = (v) => Math.round(v * 100) / 100;

function memStorage() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; }
function defaultStorage() {
  try { if (typeof localStorage !== 'undefined') { localStorage.getItem('lh_chars'); return localStorage; } } catch (e) { /* private mode */ }
  return memStorage();
}
function randHex(bytes) {
  const a = new Uint8Array(bytes);
  if (globalThis.crypto && globalThis.crypto.getRandomValues) globalThis.crypto.getRandomValues(a);
  else for (let i = 0; i < bytes; i++) a[i] = Math.floor(Math.random() * 256);
  let s = ''; for (let i = 0; i < bytes; i++) s += a[i].toString(16).padStart(2, '0');
  return s;
}
function lerpAngle(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }

export function createNet(G, opts = {}) {
  const WSImpl = opts.WebSocketImpl || globalThis.WebSocket;
  const storage = opts.storage || defaultStorage();
  const clock = opts.clock || (() => performance.now() / 1000);
  const world = G.world;
  const stats = { connectFails: 0, drops: 0, rejects: 0, badMsgs: 0, snaps: 0, hardSnaps: 0, sent: 0 };

  let url = opts.url || '';
  let ws = null, closedByUs = false, retry = 0, retryTimer = null, pingTimer = null;
  let hello = null;            // last hello payload, re-sent on reconnect
  let helloTries = 0;
  let seq = 0;
  const sentAt = new Map();    // seq -> client seconds
  let rttMs = 0, offMs = null, jitterMs = 4, delayMs = 100;
  let lastSnapT = 0, lastFrame = 0;
  let lastMvSent = 0, lastCastSent = 0;

  // ------------------------------------------------------------------ prediction state
  const P = {
    x: 0, y: 0, path: null, pi: 0, dash: null, pending: null,
    dx: 0, dy: 0,              // displayed (predicted) position
    speed: BASE_MOVE, lockUntil: 0, moveLock: false, acc: 0,
    debtX: 0, debtY: 0, bias: 0.02, graceUntil: 0, lastTp: -9,
    timers: [], hist: [], st: 0, ready: false, chanUntil: 0, chanMul: 1,
  };
  const scratch = { x: 0, y: 0, path: null, pi: 0, dash: null };
  const scratchDash = { dx: 0, dy: 0, left: 0, speed: 0 };

  function resetPrediction(x, y) {
    P.x = P.dx = x; P.y = P.dy = y; P.path = null; P.pi = 0; P.dash = null; P.pending = null;
    P.debtX = P.debtY = 0; P.timers.length = 0; P.hist.length = 0; P.acc = 0; P.lockUntil = 0; P.ready = true;
  }
  function shiftHist(ax, ay) { const h = P.hist; for (let i = 0; i < h.length; i++) { h[i].x += ax; h[i].y += ay; } }
  function histAt(t) {
    const h = P.hist; const n = h.length;
    if (!n) return [P.dx, P.dy, 0, 0];
    if (t <= h[0].t) return [h[0].x, h[0].y, 0, 0];
    if (t >= h[n - 1].t) return [h[n - 1].x, h[n - 1].y, 0, 0];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (h[m].t <= t) lo = m; else hi = m; }
    const a = h[lo], b = h[hi];
    if (b.jump) return [a.x, a.y, 0, 0];
    const span = b.t - a.t; const u = span > 1e-6 ? (t - a.t) / span : 0;
    return [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, span > 1e-6 ? (b.x - a.x) / span : 0, span > 1e-6 ? (b.y - a.y) / span : 0];
  }
  function canWalk(t) {
    if (P.st & (ST.DEAD | ST.STUN | ST.ROOT | ST.DOWNED)) return false;
    if (t < P.lockUntil && !P.moveLock) return false;
    return true;
  }
  function simSpeed(t) { return P.speed; }
  function runTimers(t) {
    const tm = P.timers;
    for (let i = 0; i < tm.length; i++) { if (tm[i].t <= t) { const f = tm[i].fn; tm.splice(i, 1); i--; f(); } }
  }
  function simStep(t) {
    runTimers(t + STEP * 0.5);
    if (P.st & (ST.DEAD | ST.DOWNED)) { P.path = null; P.pending = null; P.dash = null; return; }
    if (P.dash) { dashStep(world, P, STEP, PLAYER_R); return; }
    if (!canWalk(t)) return;
    if (P.pending) { P.path = P.pending; P.pi = 0; P.pending = null; }
    if (P.path) followPath(world, P, simSpeed(t), STEP, PLAYER_R);
  }
  function displayStep(t, frac) {
    scratch.x = P.x; scratch.y = P.y; scratch.path = P.path; scratch.pi = P.pi; scratch.dash = null;
    if (frac > 1e-5) {
      if (P.st & (ST.DEAD | ST.DOWNED)) { /* still */ }
      else if (P.dash) { scratchDash.dx = P.dash.dx; scratchDash.dy = P.dash.dy; scratchDash.left = P.dash.left; scratchDash.speed = P.dash.speed; scratch.dash = scratchDash; dashStep(world, scratch, frac, PLAYER_R); }
      else if (canWalk(t)) { if (!scratch.path && P.pending) { scratch.path = P.pending; scratch.pi = 0; } if (scratch.path) followPath(world, scratch, simSpeed(t), frac, PLAYER_R); }
    }
    P.dx = scratch.x; P.dy = scratch.y;
  }
  function applyDebt(dt) {
    const d = Math.hypot(P.debtX, P.debtY);
    if (d < 1e-4) return;
    const k = d < 0.02 ? 1 : 1 - Math.exp(-dt * P.debtGain);
    let ax = P.debtX * k, ay = P.debtY * k;
    if (boxBlocked(world, P.x + ax, P.y + ay, PLAYER_R)) {
      if (!boxBlocked(world, P.x + ax, P.y, PLAYER_R)) ay = 0;
      else if (!boxBlocked(world, P.x, P.y + ay, PLAYER_R)) ax = 0;
      else { P.debtX = P.debtY = 0; return; }
    }
    P.x += ax; P.y += ay; P.debtX -= P.debtX * k; P.debtY -= P.debtY * k;
    shiftHist(ax, ay);
  }
  // Fold the displayed partial step into the sim state so a new command starts exactly where
  // the player is drawn (no visual hop when the direction changes mid-step).
  function commit() {
    if (!P.ready) return;
    if (P.dash && scratch.dash) P.dash.left = scratchDash.left;
    else if (P.dash && P.acc > 0) { /* dash ended inside the partial step */ if (!scratch.dash) P.dash = null; }
    if (scratch.path === P.path && P.path) P.pi = scratch.pi;
    else if (P.path && !scratch.path && P.acc > 0) { P.path = null; P.pi = 0; }
    P.x = P.dx; P.y = P.dy; P.acc = 0;
  }
  function hardSet(x, y, keepPath) {
    const ax = x - P.x, ay = y - P.y;
    P.x = x; P.y = y; P.dx += ax; P.dy += ay; P.debtX = P.debtY = 0; P.dash = null;
    if (!keepPath) { P.path = null; P.pending = null; }
    P.hist.length = 0;
  }

  function predict(now, dt) {
    const me = G.me; if (!me || !P.ready) return;
    const px = P.dx, py = P.dy;
    applyDebt(dt);
    P.acc += dt;
    let n = 0;
    while (P.acc >= STEP) { simStep(now - P.acc); P.acc -= STEP; if (++n > 32) { P.acc = 0; break; } }
    displayStep(now, P.acc);
    const h = P.hist;
    const jump = Math.hypot(P.dx - px, P.dy - py) > 2.2;
    h.push({ t: now, x: P.dx, y: P.dy, jump });
    while (h.length > 2 && h[0].t < now - HIST_SEC) h.shift();
    me.x = P.dx; me.y = P.dy;
    if (dt > 1e-4 && !jump) {
      const vx = (P.dx - px) / dt, vy = (P.dy - py) / dt;
      me.vx = vx; me.vy = vy;
      const sp = Math.hypot(vx, vy);
      me.moving = sp > 0.5;
      if (sp > 1 && !(me.act && now - me.act.t0 < me.act.dur)) me.f = lerpAngle(me.f || 0, Math.atan2(vy, vx), Math.min(1, dt * 16));
    } else if (dt > 1e-4) { me.vx = 0; me.vy = 0; }
  }

  function reconcile(self, tr, selfTp) {
    const sx = self[0], sy = self[1];
    const ack = self[5], age = self[6];
    P.speed = self[7] || BASE_MOVE;
    P.st = self[4] | 0;
    const lockMs = self[8] || 0;
    if (!P.ready) { resetPrediction(sx, sy); return; }
    // lock reconciliation
    const rtt = rttMs / 1000;
    if (lockMs <= 0 && P.lockUntil > tr && tr - lastCastSent > rtt + 0.2) P.lockUntil = tr;
    else if (lockMs > 0 && P.lockUntil < tr && tr - lastCastSent > rtt + 0.2) P.lockUntil = tr + Math.max(0, lockMs / 1000 - rtt * 0.5);
    for (const k of sentAt.keys()) { if (k < ack - 8) sentAt.delete(k); else break; }
    let tCmp;
    const ts = sentAt.get(ack);
    if (ts !== undefined && age < 1500) tCmp = ts + age / 1000 + P.bias; else tCmp = tr - rtt - 0.03;
    if (tCmp > tr) tCmp = tr;
    const hv = histAt(tCmp);
    let ex = sx - hv[0], ey = sy - hv[1];
    const d = Math.hypot(ex, ey);
    if (selfTp) { if (d > 0.6) { hardSet(sx, sy, false); stats.hardSnaps++; } P.graceUntil = tr + 0.25; return; }
    if (tr < P.graceUntil) { if (d > 9) { hardSet(sx, sy, false); stats.hardSnaps++; } return; }
    if (d > 3) {
      stats.hardSnaps++;
      const nx = P.x + ex, ny = P.y + ey;
      if (boxBlocked(world, nx, ny, PLAYER_R)) hardSet(sx, sy, false); else { P.x = nx; P.y = ny; P.debtX = P.debtY = 0; shiftHist(ex, ey); }
      return;
    }
    const sp = Math.hypot(hv[2], hv[3]);
    P.debtGain = 12;
    if (sp > 1.5) {
      // split into along-track (timing) and cross-track (path) error
      const ux = hv[2] / sp, uy = hv[3] / sp;
      const along = ex * ux + ey * uy;
      const cx = ex - along * ux, cy = ey - along * uy;
      P.bias = clamp(P.bias + clamp(along / sp, -0.05, 0.05) * 0.04, -0.06, 0.14);
      const dead = 0.22;
      const al = Math.abs(along) <= dead ? 0 : (along - Math.sign(along) * dead);
      P.debtX = cx + ux * al * 0.5; P.debtY = cy + uy * al * 0.5;
      P.debtGain = 8;
    } else if (d < 0.04) { P.debtX = P.debtY = 0; }
    else { P.debtX = ex; P.debtY = ey; }
  }

  // ------------------------------------------------------------------ connection
  function rawSend(m) { if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(m)); stats.sent++; return true; } catch (e) { /* closing */ } } return false; }
  G.send = rawSend;

  function scheduleRetry() {
    if (retryTimer || closedByUs) return;
    const wait = Math.min(5000, 400 * Math.pow(1.8, retry++));
    retryTimer = setTimeout(() => { retryTimer = null; open(); }, wait);
  }
  function open() {
    if (ws || closedByUs) return;
    let sock;
    try { sock = new WSImpl(url); } catch (e) { stats.connectFails++; scheduleRetry(); return; }
    ws = sock;
    let opened = false;
    sock.onopen = () => {
      if (ws !== sock) return;
      opened = true; G.connected = true; retry = 0; G.emit('connected');
      if (hello) { helloTries = 0; rawSend(['hello', hello]); }
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(sendPing, 2000); sendPing();
    };
    sock.onmessage = (ev) => {
      if (ws !== sock) return;
      let m;
      try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data)); } catch (e) { stats.badMsgs++; return; }
      if (!Array.isArray(m)) { stats.badMsgs++; return; }
      try { handle(m); } catch (e) { stats.badMsgs++; if (opts.onError) opts.onError(e, m); else console.error('net handle', m && m[0], e); }
    };
    sock.onerror = () => { /* onclose follows */ };
    sock.onclose = () => {
      if (ws !== sock) return;
      ws = null;
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
      const wasJoined = G.joined;
      G.connected = false; G.joined = false;
      if (!opened) stats.connectFails++; else if (!closedByUs) stats.drops++;
      G.emit('disconnected', wasJoined);
      if (!closedByUs) scheduleRetry();
    };
  }
  function sendPing() { rawSend(['ping', Math.round(clock() * 1000)]); }
  function close() { closedByUs = true; if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; } if (pingTimer) { clearInterval(pingTimer); pingTimer = null; } if (ws) { try { ws.close(); } catch (e) { /* */ } } }

  // ------------------------------------------------------------------ character tokens
  function knownChars() { try { const a = JSON.parse(storage.getItem('lh_chars') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveChars(a) { try { storage.setItem('lh_chars', JSON.stringify(a.slice(0, 12))); } catch (e) { /* */ } }
  function tokenFor(name, cls) {
    const list = knownChars(); const key = String(name).toLowerCase();
    let c = list.find((e) => e && String(e.name).toLowerCase() === key);
    if (!c) { c = { name, cls, token: randHex(16), level: 1 }; list.unshift(c); saveChars(list); }
    return c.token;
  }
  function rememberChar(ch) {
    const list = knownChars(); const key = String(ch.name).toLowerCase();
    const i = list.findIndex((e) => e && String(e.name).toLowerCase() === key);
    if (i < 0) return;
    const c = list[i]; c.name = ch.name; c.cls = ch.cls; c.level = ch.level;
    list.splice(i, 1); list.unshift(c); saveChars(list);
  }
  function forgetChar(name) { const key = String(name).toLowerCase(); saveChars(knownChars().filter((e) => e && String(e.name).toLowerCase() !== key)); }

  // ------------------------------------------------------------------ entities
  function clearWorld() {
    for (const e of G.entities.values()) G.emit('remove', e);
    G.entities.clear(); G.projectiles.clear(); G.me = null; G.boss = null; G.partyPos.clear();
    P.ready = false; lastSnapT = 0; offMs = null;
  }
  function addEntity(a, t, now) {
    let e = G.entities.get(a.id);
    if (e) { // re-add: refresh fields in place (gear / party / level changes)
      const keepX = e.x, keepY = e.y, keepF = e.f;
      Object.assign(e, a);
      if (e.id === G.myId) { e.x = keepX; e.y = keepY; e.f = keepF; }
      else pushSample(e, t, a.x, a.y, a.f || 0);
      e.dead = !!(e.st & ST.DEAD);
      return e;
    }
    e = a;
    e.f = e.f || 0; e.vx = 0; e.vy = 0; e.moving = false; e.act = null; e.hitT = -9; e.hitDir = 0;
    e.dead = !!(e.st & ST.DEAD); e.deadT = e.dead ? now - 5 : 0; e.born = now;
    e._buf = [{ t, x: e.x, y: e.y, f: e.f }];
    G.entities.set(e.id, e);
    if (e.id === G.myId) { G.me = e; e.me = true; syncMe(); }
    if (e.k === 'm' && e.el === 3) G.boss = { id: e.id, hp: e.hp, mhp: e.mhp, phase: (G.boss && G.boss.phase) || 1, name: e.n || (MONSTERS[e.t] ? MONSTERS[e.t].name : 'Boss') };
    G.emit('add', e);
    return e;
  }
  function pushSample(e, t, x, y, f) {
    const b = e._buf; const last = b[b.length - 1];
    if (last && t - last.t > 80) b.push({ t: t - 50, x: last.x, y: last.y, f: last.f });
    b.push({ t, x, y, f });
    if (b.length > 40) b.splice(0, b.length - 40);
  }
  function syncMe() {
    const me = G.me, c = G.char; if (!me || !c) return;
    me.l = c.level; if (c.stats) { me.mhp = c.stats.hp; me.mmp = c.stats.mp; }
  }

  function interpolate(now) {
    if (offMs === null) return;
    const rt = now * 1000 + offMs - delayMs;
    const starvedT = lastSnapT;
    for (const e of G.entities.values()) {
      if (e.me) continue;
      const b = e._buf; if (!b || !b.length) continue;
      while (b.length > 2 && b[1].t <= rt) b.shift();
      const a = b[0];
      let x = a.x, y = a.y, f = a.f, vx = 0, vy = 0;
      if (b.length >= 2) {
        const c = b[1]; const span = c.t - a.t;
        if (rt <= a.t) { /* hold first */ }
        else if (rt < c.t) {
          const u = (rt - a.t) / span;
          x = a.x + (c.x - a.x) * u; y = a.y + (c.y - a.y) * u; f = lerpAngle(a.f, c.f, u);
          vx = ((c.x - a.x) / span) * 1000; vy = ((c.y - a.y) / span) * 1000;
        } else {
          x = c.x; y = c.y; f = c.f;
          const over = rt - c.t;
          if (starvedT <= c.t + 1 && over < 100 && span <= 110) { // no newer snapshot yet: short extrapolation
            vx = ((c.x - a.x) / span) * 1000; vy = ((c.y - a.y) / span) * 1000;
            x += (vx * over) / 1000; y += (vy * over) / 1000;
          }
        }
      }
      e.x = x; e.y = y; e.f = f; e.vx = vx; e.vy = vy; e.moving = vx * vx + vy * vy > 0.2;
    }
  }

  function stepProjectiles(now, dt) {
    for (const p of G.projectiles.values()) {
      let d = dt;
      if (p.lead > 0) { const ex = Math.min(p.lead, dt * 0.6); p.lead -= ex; d += ex; }
      if (p.homing) {
        const tg = G.entities.get(p.homing);
        if (tg && !tg.dead) {
          const sp = Math.hypot(p.vx, p.vy) || 1; const dx = tg.x - p.x, dy = tg.y - p.y; const dd = Math.hypot(dx, dy) || 1;
          const want = Math.atan2(dy, dx), cur = Math.atan2(p.vy, p.vx);
          const a = lerpAngle(cur, want, Math.min(1, d * (p.turn || 2.2)));
          p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
        }
      }
      p.x += p.vx * d; p.y += p.vy * d;
      if (now > p.die) G.projectiles.delete(p.id);
    }
  }

  // ------------------------------------------------------------------ messages
  function onEvent(ev, t, now) {
    const type = ev[0];
    switch (type) {
      case 'cast': {
        const e = G.entities.get(ev[1]);
        if (e) {
          if (e.me && e.act && e.act.key === ev[2] && now - e.act.t0 < 0.7) break; // already predicted
          e.act = { type: 'cast', key: ev[2], t0: now, dur: ev[6] || 0.4, dir: ev[3], tx: ev[4], ty: ev[5] };
        }
        break;
      }
      case 'matk': { const e = G.entities.get(ev[1]); if (e) e.act = { type: 'matk', key: ev[2], t0: now, dur: ev[6] || 0.4, dir: ev[3], tx: ev[4], ty: ev[5] }; break; }
      case 'hit': {
        const e = G.entities.get(ev[1]);
        if (e && ev[2] > 0 && !(ev[3] & (HF.HEAL | HF.DODGE | HF.MANA))) {
          e.hitT = now; const s = G.entities.get(ev[4]);
          if (s) e.hitDir = Math.atan2(e.y - s.y, e.x - s.x);
        }
        break;
      }
      case 'die': { const e = G.entities.get(ev[1]); if (e && !e.dead) { e.dead = true; e.deadT = now; e.st |= ST.DEAD; } break; }
      case 'rez': { const e = G.entities.get(ev[1]); if (e) { e.dead = false; e.st &= ~ST.DEAD; } break; }
      case 'lvl': { const e = G.entities.get(ev[1]); if (e) e.l = ev[2]; break; }
      case 'look': { const e = G.entities.get(ev[1]); if (e && Array.isArray(ev[2])) e.look = ev[2]; break; }
      case 'proj': {
        const lead = Math.min(0.12, rttMs / 2000);
        G.projectiles.set(ev[1], { id: ev[1], kind: ev[2], x: ev[3], y: ev[4], vx: ev[5], vy: ev[6], ttl: ev[7], owner: ev[8], homing: ev[9] || 0, born: now, die: now + (ev[7] || 2) + 0.25, lead });
        break;
      }
      case 'pend': G.projectiles.delete(ev[1]); break;
      case 'tp': {
        const e = G.entities.get(ev[1]);
        if (e && !e.me) { e._buf = [{ t, x: ev[4], y: ev[5], f: e.f }]; e.x = ev[4]; e.y = ev[5]; }
        break;
      }
      case 'boss': {
        if (ev[1] === 'phase' && G.boss) G.boss.phase = ev[2];
        else if (ev[1] === 'reset' && G.boss) G.boss.phase = 1;
        break;
      }
      default: break;
    }
    G.emit('ev', ev);
  }

  function onSnap(m) {
    const now = clock();
    const t = m[1], self = m[2], adds = m[3] || [], upds = m[4] || [], rems = m[5] || [], evs = m[6] || [];
    stats.snaps++;
    // server clock offset (ms): track the least-delayed samples, measure jitter
    const sample = t - now * 1000;
    if (offMs === null) offMs = sample;
    else {
      const dev = sample - offMs;
      jitterMs += (Math.abs(dev) - jitterMs) * 0.05;
      offMs += dev * (dev > 0 ? 0.25 : 0.03);
    }
    delayMs += (clamp(75 + jitterMs * 2.5, 85, 260) - delayMs) * 0.1;
    lastSnapT = t;

    for (let i = 0; i < adds.length; i++) addEntity(adds[i], t, now);
    if (self && !G.me && G.myId) {
      const c = G.char || {};
      addEntity({ id: G.myId, k: 'p', n: c.name || '', c: c.cls || 'warden', l: c.level || 1, x: self[0], y: self[1], f: 0, hp: self[2], mhp: (c.stats && c.stats.hp) || self[2], st: self[4], pid: 0, look: G.inv ? lookOf(G.inv.equip || {}) : [] }, t, now);
    }
    for (let i = 0; i < upds.length; i++) {
      const u = upds[i]; const e = G.entities.get(u[0]); if (!e) continue;
      if (e.me) continue; // own state comes from snap.self + prediction
      e.hp = u[4];
      const st = u[5] | 0;
      if ((st & ST.DEAD) && !e.dead) { e.dead = true; e.deadT = now; }
      else if (!(st & ST.DEAD) && e.dead) e.dead = false;
      e.st = st;
      if (!e.me) pushSample(e, t, u[1], u[2], u[3]);
    }
    let selfTp = false;
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      if (ev[0] === 'tp' && ev[1] === G.myId) {
        // our own predicted blink lands in the same place: no correction needed
        if (!(now - P.lastTp < 1.2 && Math.hypot(P.dx - ev[4], P.dy - ev[5]) < 4)) selfTp = true;
      }
      onEvent(ev, t, now);
    }
    if (self && G.me) {
      const me = G.me;
      const wasDead = G.dead;
      me.hp = self[2]; me.mp = self[3]; me.st = self[4] | 0; me.speed = self[7]; me.lock = self[8];
      const dead = !!(me.st & (ST.DEAD | ST.DOWNED));
      me.dead = dead;
      reconcile(self, now, selfTp);
      if (dead !== wasDead) { G.dead = dead; if (dead) { me.deadT = now; G.emit('dead'); } else G.emit('alive'); }
    }
    for (let i = 0; i < rems.length; i++) {
      const e = G.entities.get(rems[i]); if (!e) continue;
      G.entities.delete(rems[i]);
      if (G.boss && G.boss.id === e.id) G.boss = null;
      G.emit('remove', e);
    }
  }

  function handle(m) {
    switch (m[0]) {
      case 'snap': onSnap(m); break;
      case 'welcome': {
        const w = m[1] || {};
        clearWorld();
        G.myId = w.id; G.realm = w.realm || 'main'; G.char = w.char || null; G.inv = w.inv || null;
        G.party = null; G.trade = null; G.invites.length = 0; G.tradeReqs.length = 0; G.dead = false; G.cds = {};
        G.joined = true; helloTries = 0;
        if (G.char) rememberChar(G.char);
        G.emit('join'); G.emit('char'); G.emit('inv');
        break;
      }
      case 'reject': {
        stats.rejects++;
        const reason = m[1] || 'refused';
        // kicked while playing (the same character joined from another window): do not fight over it
        if (G.joined) { closedByUs = true; G.emit('reject', reason); G.emit('sys', String(reason), 'warn'); break; }
        // a reconnect can race the server noticing the old socket: try the same hello a few times
        if (hello && hello._auto && helloTries < 4) { helloTries++; setTimeout(() => { if (hello && !G.joined) rawSend(['hello', hello]); }, 700); stats.rejects--; break; }
        G.emit('reject', reason); G.emit('sys', String(reason), 'warn');
        break;
      }
      case 'char': {
        const prev = G.char; G.char = m[1]; syncMe();
        if (prev && G.char && prev.level !== G.char.level) rememberChar(G.char);
        G.emit('char');
        if (prev && G.char && G.char.level > prev.level && prev.name === G.char.name) G.emit('levelup', G.char.level);
        break;
      }
      case 'gx': { const c = G.char; if (c) { c.xp = m[1]; c.gold = m[2]; c.flasks = m[3]; G.emit('char'); } break; }
      case 'inv': {
        G.inv = m[1];
        // the server also broadcasts ["look", id, look]; this keeps our own gear right even if that is late
        if (G.me && G.inv && G.inv.equip) { const lk = lookOf(G.inv.equip); if (!G.me.look || lk.join() !== G.me.look.join()) { G.me.look = lk; G.emit('ev', ['look', G.myId, lk]); } }
        G.emit('inv');
        break;
      }
      case 'cd': { const now = clock(); const dur = (m[2] || 0) / 1000; G.cds[m[1]] = { end: now + dur - Math.min(0.1, rttMs / 2000), dur }; G.emit('cd', m[1]); break; }
      case 'chat': { const c = m[1] || {}; c.t = clock(); G.chatLog.push(c); if (G.chatLog.length > 200) G.chatLog.splice(0, G.chatLog.length - 200); G.emit('chat', c); break; }
      case 'sys': G.emit('sys', m[1], m[2] || 'info'); break;
      case 'party': {
        G.party = m[1] || null;
        if (G.party) G.invites.length = 0; else G.partyPos.clear();
        G.emit('party');
        break;
      }
      case 'pinv': { if (!G.invites.some((i) => i.id === m[1])) G.invites.push({ id: m[1], name: m[2] }); G.emit('pinv', m[1], m[2]); break; }
      case 'pm': {
        const seen = new Set();
        for (const r of m[1] || []) { seen.add(r[0]); G.partyPos.set(r[0], { x: r[1], y: r[2], hp: r[3], mhp: r[4], lvl: r[5], zone: r[6] }); }
        for (const k of [...G.partyPos.keys()]) if (!seen.has(k)) G.partyPos.delete(k);
        break;
      }
      case 'trade': { G.trade = m[1] || null; if (G.trade) G.tradeReqs.length = 0; G.emit('trade'); break; }
      case 'treq': { if (!G.tradeReqs.some((i) => i.id === m[1])) G.tradeReqs.push({ id: m[1], name: m[2] }); G.emit('treq', m[1], m[2]); break; }
      case 'dialog': G.emit('dialog', m[1], m[2]); break;
      case 'inspect': G.emit('inspect', m[1]); break;
      case 'pong': { const r = clock() * 1000 - m[1]; if (r >= 0 && r < 5000) { rttMs = rttMs ? rttMs + (r - rttMs) * 0.3 : r; G.ping = Math.round(rttMs); } break; }
      case 'film': G.emit('film', m[1], m[2]); break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ actions
  const act = G.act;
  act.join = (name, cls, extra) => {
    name = String(name || '').trim();
    hello = Object.assign({ name, cls, token: (extra && extra.token) || tokenFor(name, cls) }, extra || {});
    Object.defineProperty(hello, '_auto', { value: false, writable: true, enumerable: false });
    closedByUs = false;
    if (ws && ws.readyState === 1) rawSend(['hello', hello]); else open();
    // after the first welcome, later hellos are automatic resumes
    const once = G.on('join', () => { hello._auto = true; G.off('join', once); });
  };
  act.knownChars = knownChars;
  act.forgetChar = forgetChar;

  function sendPath(path, now) {
    const flat = [];
    const pts = [];
    for (let i = 0; i < path.length && i < 16; i++) { const x = r2(path[i][0]), y = r2(path[i][1]); flat.push(x, y); pts.push([x, y]); }
    seq++; sentAt.set(seq, now); lastMvSent = now;
    rawSend(['mv', seq, flat]);
    commit();
    if (now < P.lockUntil || P.dash) { P.pending = pts; P.path = null; } else { P.path = pts; P.pi = 0; P.pending = null; }
  }
  // Walk to a world point. Returns true if a move was sent (rate limited to ~10/s unless o.force).
  act.moveTo = (x, y, o) => {
    if (!G.me || !P.ready || G.dead || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const now = clock();
    if (!(o && o.force) && now - lastMvSent < 0.095) return false;
    const path = findPath(world, P.dx, P.dy, x, y, (o && o.maxNodes) || 4000, PLAYER_R) || [[x, y]];
    sendPath(path, now);
    return true;
  };
  act.movePath = (path) => { if (!G.me || !P.ready || G.dead || !path || !path.length) return false; sendPath(path, clock()); return true; };
  act.stop = () => {
    if (!G.me || !P.ready) return;
    if (!P.path && !P.pending) return;
    seq++; sentAt.set(seq, clock()); rawSend(['stop', seq]); commit(); P.path = null; P.pending = null;
  };
  act.isMoving = () => !!(P.path || P.pending || P.dash);
  act.locked = () => clock() < P.lockUntil;
  act.skillOfSlot = (slot) => { const c = G.char; if (!c) return null; const id = CLASSES[c.cls].skills[slot]; return id ? SKILLS[id] && Object.assign({ id }, SKILLS[id]) : null; };
  // Why a skill cannot be used right now: '' if it can.
  act.canCast = (id) => {
    const c = G.char, me = G.me; if (!c || !me || !P.ready) return 'notready';
    const sk = SKILLS[id]; if (!sk) return 'unknown';
    if (G.dead) return 'dead';
    const rank = (c.skills && c.skills[id]) || 0; if (rank <= 0) return 'unlearned';
    const now = clock();
    if (now < P.lockUntil + 0.012 || P.dash) return 'busy';   // a hair late, so jitter never lands it inside the server's lock
    if (P.st & ST.STUN) return 'stunned';
    const cd = G.cds[id]; if (cd && now < cd.end) return 'cooldown';
    if ((me.mp || 0) < sk.cost) return 'spirit';
    return '';
  };
  act.castSkill = (id, tx, ty, targetId) => {
    const why = act.canCast(id); if (why) return false;
    const c = G.char, me = G.me, sk = SKILLS[id];
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) { tx = P.dx + Math.cos(me.f || 0); ty = P.dy + Math.sin(me.f || 0); }
    const now = clock();
    tx = r2(tx); ty = r2(ty);
    seq++; sentAt.set(seq, now); lastCastSent = now;
    rawSend(['sk', seq, id, tx, ty, targetId | 0]);
    const aps = (c.stats && c.stats.aps) || 1;
    const lock = skillLock(sk, aps), cast = skillCast(sk, aps) || 0;
    const dir = Math.atan2(ty - P.dy, tx - P.dx);
    commit();
    // same rules as the server: the rest of the path waits for the lock to end; a channel keeps walking
    if (P.path) { P.pending = P.path.slice(P.pi); P.path = null; P.pi = 0; }
    if (sk.kind === 'channel') { P.path = P.pending; P.pi = 0; P.pending = null; P.lockUntil = now; }
    else P.lockUntil = now + lock;
    P.moveLock = false;
    if (sk.cd) { const cdr = clamp(((c.stats && c.stats.cdr) || 0) / 100, 0, 0.75); G.cds[id] = { end: now + sk.cd * (1 - cdr), dur: sk.cd * (1 - cdr) }; }
    if (sk.cost) me.mp = Math.max(0, (me.mp || 0) - sk.cost);
    if (sk.kind === 'dash') {
      P.graceUntil = Math.max(P.graceUntil, now + cast + sk.range / sk.speed + rttMs / 1000 + 0.3);
      P.timers.push({ t: now + cast, fn: () => { P.dash = { dx: Math.cos(dir), dy: Math.sin(dir), left: dashLen(sk, tx, ty), speed: sk.speed }; } });
    } else if (sk.kind === 'blink') {
      P.graceUntil = Math.max(P.graceUntil, now + cast + rttMs / 1000 + 0.3);
      P.timers.push({ t: now + cast, fn: () => { const d = blinkDest(world, P.x, P.y, tx, ty, sk.range, PLAYER_R); P.x = d[0]; P.y = d[1]; P.lastTp = clock(); } });
    } else if (sk.kind === 'melee' && sk.lunge) {
      P.graceUntil = Math.max(P.graceUntil, now + lock + rttMs / 1000 + 0.2);
    }
    me.act = { type: 'cast', key: id, t0: now, dur: lock, dir, tx, ty };
    me.f = dir;
    G.emit('localcast', id, dir, tx, ty, lock);
    return true;
  };
  // same as the server: dashes cover the aimed distance, within a minimum and the skill's range
  function dashLen(sk, tx, ty) { return clamp(Math.hypot(tx - P.x, ty - P.y), sk.evade ? 3 : 4, sk.range); }
  act.castSlot = (slot, tx, ty, targetId) => {
    const c = G.char; if (!c) return false;
    const id = CLASSES[c.cls].skills[slot]; if (!id) return false;
    if (tx === undefined) { tx = G.mouse.wx; ty = G.mouse.wy; targetId = G.mouse.hover; }
    return act.castSkill(id, tx, ty, targetId);
  };
  act.pick = (id) => rawSend(['pick', id]);
  act.flask = () => {
    const c = G.char; if (!c || !G.me || G.dead || !(c.flasks > 0)) return false;
    const now = clock(); const cd = G.cds.flask; if (cd && now < cd.end) return false;
    G.cds.flask = { end: now + FLASK_CD, dur: FLASK_CD };
    return rawSend(['use', 'flask']);
  };
  act.equip = (i) => rawSend(['equip', i]);
  act.unequip = (slot) => rawSend(['unequip', slot]);
  act.drop = (i) => rawSend(['dropi', i]);
  act.swap = (a, b) => rawSend(['swap', a, b]);
  act.sell = (i) => rawSend(['sell', i]);
  act.buyFlask = (n) => rawSend(['buy', 'flask', n || 1]);
  act.gamble = (slot) => rawSend(['gamble', slot]);
  act.reforge = (i) => rawSend(['reforge', i]);
  act.heal = () => rawSend(['heal']);
  act.respec = () => rawSend(['respec']);
  act.skillUp = (id) => rawSend(['skillup', id]);
  act.attr = (key, n) => rawSend(['attr', key, n || 1]);
  act.talent = (tier, choice) => rawSend(['talent', tier, choice]);
  act.chat = (ch, text, to) => rawSend(to ? ['chat', ch, String(text).slice(0, 200), to] : ['chat', ch, String(text).slice(0, 200)]);
  act.party = (op, arg) => { if (op === 'accept' || op === 'decline') { const i = G.invites.findIndex((v) => v.id === arg); if (i >= 0) G.invites.splice(i, 1); } return rawSend(arg === undefined ? ['party', op] : ['party', op, arg]); };
  act.trade = (op, arg) => { if (op === 'accept' || op === 'decline') { const i = G.tradeReqs.findIndex((v) => v.id === arg); if (i >= 0) G.tradeReqs.splice(i, 1); } return rawSend(arg === undefined ? ['trade', op] : ['trade', op, arg]); };
  act.waypoint = (id) => { P.graceUntil = clock() + 0.3; return rawSend(['wp', id]); };
  act.recall = () => { if (P.path || P.pending) act.stop(); return rawSend(['recall']); };
  act.respawn = () => rawSend(['respawn']);
  act.revive = (id) => rawSend(['revive', id]);
  act.inspect = (id) => rawSend(['inspect', id]);
  act.film = (scene) => rawSend(['film', 'scene', scene]);
  act.talk = (npcKey) => rawSend(['talk', npcKey]);

  // ------------------------------------------------------------------ per-frame
  function frame(now) {
    if (now === undefined) now = clock();
    let dt = lastFrame ? now - lastFrame : 0;
    lastFrame = now;
    if (dt < 0) dt = 0; if (dt > 1.5) dt = 1.5;
    G.now = now;
    if (!G.joined) return;
    predict(now, dt);
    interpolate(now);
    stepProjectiles(now, dt);
    if (G.boss) { const b = G.entities.get(G.boss.id); if (b) { G.boss.hp = b.hp; G.boss.mhp = b.mhp; } }
    if (G.me) {
      const z = world.zoneAt(G.me.x, G.me.y);
      if (z !== G.zone) { G.zone = z; G.emit('zone', z); }
    }
  }

  return {
    frame, open, close, stats, P,
    connect(u) { if (u) url = u; closedByUs = false; open(); },
    get rtt() { return rttMs; }, get delay() { return delayMs; }, get offset() { return offMs; },
    setUrl(u) { url = u; },
    drop() { if (ws) { try { ws.close(); } catch (e) { /* */ } } },   // simulate a lost connection (auto-reconnects)
    debug: () => ({ rttMs, offMs, jitterMs, delayMs, bias: P.bias, hardSnaps: stats.hardSnaps }),
  };
}
