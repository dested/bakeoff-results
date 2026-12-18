// Player skill execution, projectiles, ground zones, traps, dashes and channels.
import { TICK_DT, ELEMENTS } from '../shared/consts.js';
import { SKILLS, skillParams } from '../shared/game/classes.js';
import { effRank } from '../shared/stats.js';
import { circleBlocked, lineClear, moveCircle, hasLOS } from '../shared/physics.js';
import { monsterDmg } from '../shared/game/monsters.js';
import * as Combat from './combat.mjs';

const EL = Object.fromEntries(ELEMENTS.map((e, i) => [e, i]));
const fin = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

export function paramsFor(p, id) {
  const rank = effRank(p.ch, p.S, id);
  if (!rank) return null;
  const mod = (p.ch.ranks[id] || 0) >= 3 ? p.ch.mods[id] : null;
  return skillParams(id, rank, mod, p.S);
}

function findTargetMonster(w, p, tx, ty, tid, range) {
  if (tid) { const m = w.monsters.get(tid); if (m && !m.dead && !m.untargetable && Math.hypot(m.x - p.x, m.y - p.y) <= range + m.r + 2) return m; }
  let best = null, bd = 6;
  for (const m of w.monstersNear(tx, ty, 4)) { if (m.untargetable) continue; const d = Math.hypot(m.x - tx, m.y - ty) - m.r; if (d < bd && Math.hypot(m.x - p.x, m.y - p.y) <= range + m.r + 2) { bd = d; best = m; } }
  return best;
}

export function cast(w, p, msg) {
  const id = msg.s, def = Object.hasOwn(SKILLS, id) ? SKILLS[id] : null;
  if (!def || def.cls !== p.ch.cls) return;
  const t = w.time;
  if (p.dead || p.stunUntil > t || p.castLock > t) return;
  const P = paramsFor(p, id);
  if (!P) return;
  if (p.inTown && ['arc', 'proj', 'nova', 'ground', 'zone', 'chain', 'trap', 'channel', 'mark'].includes(def.kind)) { p.evq.push(['cf', id, 'town']); return; }
  if ((p.cd[id] || 0) > t + 0.06) { p.evq.push(['cf', id, 'cd']); return; }
  const cost = Math.max(0, P.cost || 0);
  if (p.res < cost) { p.evq.push(['cf', id, 'res']); return; }
  let tx = fin(msg.x, p.x + Math.cos(p.f)), ty = fin(msg.y, p.y + Math.sin(p.f));
  let dx = tx - p.x, dy = ty - p.y, dist = Math.hypot(dx, dy);
  if (dist < 0.01) { dx = Math.cos(p.f); dy = Math.sin(p.f); dist = 1; tx = p.x + dx; ty = p.y + dy; }
  if (dist > 60) { tx = p.x + dx / dist * 60; ty = p.y + dy / dist * 60; dist = 60; }
  const range = P.range || 0;
  let target = null;
  if (def.kind === 'chain' || def.kind === 'mark') {
    target = findTargetMonster(w, p, tx, ty, msg.t | 0, range);
    if (!target) { p.evq.push(['cf', id, 'target']); return; }
    tx = target.x; ty = target.y; dx = tx - p.x; dy = ty - p.y; dist = Math.hypot(dx, dy) || 1;
  }
  // clamp point to range for point-targeted kinds
  if (['ground', 'zone', 'trap'].includes(def.kind) && range > 0 && dist > range) { tx = p.x + dx / dist * range; ty = p.y + dy / dist * range; dist = range; }
  // pay
  p.res -= cost;
  p.cd[id] = t + P.cd;
  p.castLock = t + Math.min(0.28, Math.max(0.1, (P.cd || 0.5) * 0.35));
  p.f = Math.atan2(dy, dx); p.faceLock = t + 0.35;
  p.lastCombat = t;
  p.dirtyForce = true;
  p.evq.push(['cd', id, +P.cd.toFixed(2)]);
  const animDur = Math.max(0.3, P.delay + 0.25);
  w.emit('c', p.x, p.y, p.id, id, def.anim, +tx.toFixed(2), +ty.toFixed(2), +animDur.toFixed(2), +p.f.toFixed(2));
  const exec = (power) => { if (!p.joined || p.dead) return; try { resolve(w, p, def, P, tx, ty, target, power); } catch (e) { console.error('skill error', id, e); } };
  if (P.delay > 0) w.after(P.delay, () => exec(1)); else exec(1);
  // echo
  const echo = (p.S.pw.echo ? 20 : 0) + (p.S.echo || 0);
  if (echo && !def.basic && def.kind !== 'buff' && w.rng() * 100 < echo) w.after((P.delay || 0) + 0.45, () => exec(0.6));
}

function resolve(w, p, def, P, tx, ty, target, power) {
  switch (def.kind) {
    case 'arc': return doArc(w, p, def, P, tx, ty, power);
    case 'proj': return doProj(w, p, def, P, tx, ty, power);
    case 'nova': return doNova(w, p, def, P, power);
    case 'ground': return doGround(w, p, def, P, tx, ty, power);
    case 'zone': return doZone(w, p, def, P, tx, ty, power);
    case 'dash': return doDash(w, p, def, P, tx, ty, power);
    case 'chain': return doChain(w, p, def, P, target, power);
    case 'trap': return doTrap(w, p, def, P, tx, ty, power);
    case 'buff': return doBuff(w, p, def, P, power);
    case 'channel': return doChannel(w, p, def, P, power);
    case 'mark': return doMark(w, p, def, P, target);
    case 'heal': return doHeal(w, p, def, P, power);
  }
}

// ---------- helpers ----------
function afterHit(w, p, m, P, def, o = {}) {
  if (m.dead) return;
  if (P.stun) Combat.applyStun(w, m, P.stun);
  if (P.slow && P.slowDur !== undefined) Combat.applySlow(m, P.slow, P.slowDur);
  else if (P.slow) Combat.applySlow(m, P.slow, 2);
  if (P.dot) Combat.addDot(w, m, p, (P.dot.dmg * p.S.dmgBase) / (P.dot.dur) * 1.0, P.dot.dur, P.dot.el || P.el);
  if (P.burn) Combat.addDot(w, m, p, (P.burn.dmg * p.S.dmgBase) / (P.burn.dur), P.burn.dur, P.burn.el || 'fire');
  if (P.brittle) { m.brittleUntil = w.time + 6; m.brittleAmt = P.brittle; }
  if (P.knock && !m.dead) Combat.knock(w, m, o.fx ?? p.x, o.fy ?? p.y, P.knock);
  if (P.pull && !m.dead) Combat.knock(w, m, o.px ?? p.x, o.py ?? p.y, -P.pull);
  if (P.fear) { m.fearUntil = w.time + P.fear; m.act = null; }
}
function angleTo(x0, y0, x1, y1) { return Math.atan2(y1 - y0, x1 - x0); }
function angDiff(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); }

function doArc(w, p, def, P, tx, ty, power) {
  const f = angleTo(p.x, p.y, tx, ty);
  const half = (P.arc * Math.PI / 180) / 2;
  const cands = [];
  for (const m of w.monstersNear(p.x, p.y, P.reach)) {
    if (m.untargetable) continue;
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    const tol = half + (d > 0.01 ? Math.asin(Math.min(1, m.r / d)) : Math.PI);
    if (angDiff(f, angleTo(p.x, p.y, m.x, m.y)) <= tol) cands.push([d, m]);
  }
  cands.sort((a, b) => a[0] - b[0]);
  w.emit('sw', p.x, p.y, p.id, +f.toFixed(2), P.arc, +P.reach.toFixed(1), def.id);
  let hits = 0;
  for (const [, m] of cands.slice(0, P.maxT)) {
    Combat.playerDamage(w, p, m, P.dmg * power, P.el, { gen: P.gen, basic: def.basic, alwaysCrit: P.alwaysCrit });
    afterHit(w, p, m, P, def);
    hits++;
    if (P.barrierPct && hits === 1) Combat.addBarrier(p, p.S.maxHp * P.barrierPct, 8);
  }
  if (hits && p.S.pw.shockwave && (def.id === 'cleave' || def.id === 'bash') && w.rng() < 0.2) {
    w.emit('bm', p.x, p.y, 5, 'shock', 1);
    for (const m of w.monstersNear(p.x, p.y, 5)) Combat.applyStun(w, m, 1.5);
  }
}

export function spawnProj(w, o) {
  const pr = { id: w.newId(), owner: o.owner, hostile: !!o.hostile, x: o.x, y: o.y, vx: Math.cos(o.ang) * o.speed, vy: Math.sin(o.ang) * o.speed, speed: o.speed, life: o.range / o.speed, rad: o.rad, pierce: o.pierce || 0, hit: new Set(), mult: o.mult, el: o.el, P: o.P, def: o.def, explode: o.explode || 0, homing: o.homing || 0, fx: o.fx, dmg: o.dmg || 0, lvl: o.lvl, src: o.src, power: o.power || 1, dieAt: w.time + o.range / o.speed + 0.05, zone: o.zone, slow: o.slow, noThorns: o.noThorns, noWall: o.noWall };
  w.projs.push(pr);
  w.emit('pj', pr.x, pr.y, pr.id, o.fx || 'arrow', +pr.vx.toFixed(2), +pr.vy.toFixed(2), +(pr.life).toFixed(2), +o.rad.toFixed(2), o.hostile ? 1 : 0);
  return pr;
}

function doProj(w, p, def, P, tx, ty, power) {
  const base = angleTo(p.x, p.y, tx, ty);
  const n = Math.max(1, Math.round(P.count));
  const spread = (P.spread || 0) * Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const a = n === 1 ? base : base - spread / 2 + (spread * i) / (n - 1);
    spawnProj(w, { owner: p.id, x: p.x + Math.cos(a) * 0.6, y: p.y + Math.sin(a) * 0.6, ang: a + (n === 1 && spread ? (w.rng() - 0.5) * spread : 0), speed: P.speed, range: P.range, rad: P.rad || 0.4, pierce: (P.pierce || 0) + (p.S.pw.shadowarrows && def.cls === 'stalker' ? 1 : 0), mult: P.dmg * power, el: P.el, P, def, explode: P.explode, homing: P.homing, fx: def.fx || 'arrow', power });
  }
}

export function updateProjectiles(w) {
  const t = w.time;
  const keep = [];
  for (const pr of w.projs) {
    let alive = true, hitSomething = false;
    const steps = Math.max(1, Math.ceil(pr.speed * TICK_DT / 0.6));
    for (let s = 0; s < steps && alive; s++) {
      if (pr.homing && !pr.hostile) {
        let best = null, bd = 9;
        for (const m of w.monstersNearRaw(pr.x, pr.y, 9)) { const d = Math.hypot(m.x - pr.x, m.y - pr.y); if (d < bd && !pr.hit.has(m.id)) { bd = d; best = m; } }
        if (best) { const a = Math.atan2(best.y - pr.y, best.x - pr.x), cur = Math.atan2(pr.vy, pr.vx); let da = a - cur; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; const na = cur + Math.max(-0.18, Math.min(0.18, da)); pr.vx = Math.cos(na) * pr.speed; pr.vy = Math.sin(na) * pr.speed; }
      }
      pr.x += pr.vx * TICK_DT / steps; pr.y += pr.vy * TICK_DT / steps;
      if (circleBlocked(w.map, w.map.pgrid, pr.x, pr.y, 0.12) && !pr.noWall) { alive = false; break; }
      if (!pr.hostile) {
        const owner = w.players.get(pr.owner);
        if (!owner) { alive = false; break; }
        for (const m of w.monstersNear(pr.x, pr.y, pr.rad)) {
          if (pr.hit.has(m.id) || m.untargetable) continue;
          pr.hit.add(m.id);
          hitSomething = true;
          Combat.playerDamage(w, owner, m, pr.mult, pr.el, { basic: pr.def?.basic, proj: true, alwaysCrit: pr.P?.alwaysCrit });
          afterHit(w, owner, m, pr.P, pr.def, { fx: pr.x - pr.vx * 0.1, fy: pr.y - pr.vy * 0.1 });
          if (pr.explode) {
            for (const o of w.monstersNear(pr.x, pr.y, pr.explode)) if (o !== m) Combat.playerDamage(w, owner, o, pr.mult * 0.7, pr.el, { noProc: true });
            w.emit('bm', pr.x, pr.y, pr.explode, pr.fx, 0);
          }
          if (pr.P?.slow && pr.def?.id === 'firebolt') { /* none */ }
          if (pr.pierce > 0) pr.pierce--; else { alive = false; break; }
        }
      } else {
        for (const pl of w.playersNear(pr.x, pr.y, pr.rad + 0.45)) {
          if (pr.hit.has(pl.id) || pl.dead) continue;
          pr.hit.add(pl.id);
          const src = pr.src && !pr.src.dead ? pr.src : { lvl: pr.lvl, type: 'm', def: { name: 'a projectile' } };
          Combat.hurtPlayer(w, pl, pr.dmg, pr.el, src, { proj: true });
          if (pr.slow) { pl.slowAmt = pr.slow.amt; pl.slowUntil = w.time + pr.slow.dur; }
          if (pr.zone) hostileZone(w, pr.src, pr.x, pr.y, pr.zone.r, pr.zone.dur, pr.zone.dps, pr.el, pr.lvl);
          alive = false; break;
        }
      }
    }
    pr.life -= TICK_DT;
    if (pr.life <= 0) alive = false;
    if (alive) keep.push(pr);
    else {
      if (pr.explode && !pr.hostile && !hitSomething) { const owner = w.players.get(pr.owner); if (owner) { for (const o of w.monstersNear(pr.x, pr.y, pr.explode)) Combat.playerDamage(w, owner, o, pr.mult * 0.7, pr.el, { noProc: true }); w.emit('bm', pr.x, pr.y, pr.explode, pr.fx, 0); } }
      w.emit('pe', pr.x, pr.y, pr.id, hitSomething ? 1 : 0);
    }
  }
  w.projs = keep;
}

function doNova(w, p, def, P, power) {
  w.emit('nv', p.x, p.y, +P.radius.toFixed(1), P.el, p.id, def.id);
  for (const m of w.monstersNear(p.x, p.y, P.radius)) {
    if (m.untargetable) continue;
    Combat.playerDamage(w, p, m, P.dmg * power, P.el, {});
    afterHit(w, p, m, P, def);
  }
}

function doGround(w, p, def, P, tx, ty, power) {
  const count = Math.max(1, Math.round(P.count || 1));
  for (let i = 0; i < count; i++) {
    let x = tx, y = ty;
    if (count > 1) { const a = w.rng() * Math.PI * 2, d = w.rng() * (P.radius + 1.5); x = tx + Math.cos(a) * d; y = ty + Math.sin(a) * d; }
    const delay = (P.fall || 0.8) + i * 0.28;
    w.emit('tel', x, y, +P.radius.toFixed(1), +delay.toFixed(2), P.el, def.id);
    w.after(delay, () => {
      if (!p.joined) return;
      w.emit('bm', x, y, +P.radius.toFixed(1), def.fx || 'meteor', 1, P.el);
      for (const m of w.monstersNear(x, y, P.radius)) {
        if (m.untargetable) continue;
        Combat.playerDamage(w, p, m, P.dmg * power, P.el, {});
        afterHit(w, p, m, P, def, { fx: x, fy: y });
      }
    });
  }
}

function doZone(w, p, def, P, tx, ty, power) {
  const z = { id: w.newId(), owner: p.id, hostile: false, x: tx, y: ty, r: P.radius, until: w.time + P.dur, tick: P.tick, next: w.time + P.tick, mult: P.dmg * power, el: P.el, P, def, kind: 'dmg' };
  w.zones.push(z);
  w.emit('zn', tx, ty, z.id, +P.radius.toFixed(1), +P.dur.toFixed(2), def.fx || def.id, P.el, 0);
}
export function fireZone(w, p, x, y, r, dur, dps) {
  const z = { id: w.newId(), owner: p.id, hostile: false, x, y, r, until: w.time + dur, tick: 0.5, next: w.time + 0.5, mult: dps, el: 'fire', P: {}, def: { id: 'firetrail' }, kind: 'dmg', noProc: true };
  w.zones.push(z);
  w.emit('zn', x, y, z.id, r, dur, 'fire', 'fire', 0);
}
export function hostileZone(w, src, x, y, r, dur, dps, el, lvl, fx) {
  const z = { id: w.newId(), owner: src ? src.id : 0, hostile: true, x, y, r, until: w.time + dur, tick: 0.5, next: w.time + 0.5, dps, el, lvl, kind: 'hostile' };
  w.zones.push(z);
  w.emit('zn', x, y, z.id, r, dur, fx || (el === 'fire' ? 'fire' : el === 'poison' ? 'poison' : el === 'cold' ? 'tide' : 'fire'), el, 1);
  return z;
}
export function updateZones(w) {
  const t = w.time;
  const keep = [];
  for (const z of w.zones) {
    if (t >= z.until) continue;
    keep.push(z);
    if (t < z.next) continue;
    z.next += z.tick;
    if (z.kind === 'dmg') {
      const owner = w.players.get(z.owner);
      if (!owner) continue;
      for (const m of w.monstersNear(z.x, z.y, z.r)) {
        if (m.untargetable) continue;
        Combat.playerDamage(w, owner, m, z.mult, z.el, { noProc: z.noProc, noKnock: true, basic: false });
        if (z.P?.dot) Combat.addDot(w, m, owner, (z.P.dot.dmg * owner.S.dmgBase) / z.P.dot.dur, z.P.dot.dur, z.P.dot.el || z.el);
      }
    } else if (z.kind === 'hostile') {
      for (const pl of w.playersNear(z.x, z.y, z.r + 0.4)) {
        const dmg = monsterDmg({ dmg: 1 }, z.lvl) * z.dps * z.tick;
        Combat.hurtPlayer(w, pl, dmg, z.el, { lvl: z.lvl, type: 'z', def: { name: 'the ground' } }, { aoe: true });
      }
    } else if (z.kind === 'heal') {
      const owner = w.players.get(z.owner);
      for (const pl of w.playersNear(z.x, z.y, z.r)) { if (pl.dead) continue; Combat.healPlayer(w, pl, pl.S.maxHp * z.pct * z.tick); }
    }
  }
  w.zones = keep;
  // traps
  if (w.traps.length) {
    const tk = [];
    for (const tr of w.traps) {
      if (t >= tr.until) { w.emit('tre', tr.x, tr.y, tr.id); continue; }
      let trig = null;
      if (t >= tr.armAt) for (const m of w.monstersNear(tr.x, tr.y, 1.4)) { if (!m.untargetable) { trig = m; break; } }
      if (!trig) { tk.push(tr); continue; }
      const owner = w.players.get(tr.owner);
      w.emit('trt', tr.x, tr.y, tr.id, +tr.P.radius.toFixed(1));
      if (owner) for (const m of w.monstersNear(tr.x, tr.y, tr.P.radius)) {
        Combat.playerDamage(w, owner, m, tr.P.dmg, tr.P.el, { noKnock: true });
        if (tr.P.root) { m.rootUntil = Math.max(m.rootUntil || 0, t + tr.P.root * (m.elite ? 0.6 : 1)); if (m.boss) m.rootUntil = 0; m.act = m.act && m.act.committed ? m.act : null; m.dt = w.tick; w.emit('st', m.x, m.y, m.id, tr.P.root); }
      }
    }
    w.traps = tk;
  }
}

function doDash(w, p, def, P, tx, ty, power) {
  const ang = angleTo(p.x, p.y, tx, ty);
  let dist = Math.hypot(tx - p.x, ty - p.y);
  const maxD = P.dist || P.range;
  dist = def.id === 'roll' ? maxD : Math.min(dist, maxD);
  if (dist < 1) dist = Math.min(maxD, 2);
  // clip against walls
  let d = dist;
  while (d > 0.5 && !lineClear(w.map, w.map.solid, p.x, p.y, p.x + Math.cos(ang) * d, p.y + Math.sin(ang) * d, p.r)) d -= 0.5;
  if (d < 0.5) d = 0;
  const ex = p.x + Math.cos(ang) * d, ey = p.y + Math.sin(ang) * d;
  const t = w.time;
  if (P.invuln) p.invulnUntil = Math.max(p.invulnUntil, t + P.invuln);
  if (P.teleport) {
    const sx = p.x, sy = p.y;
    if (P.burst) { w.emit('bm', sx, sy, P.burst.radius, 'blink', 1, 'fire'); for (const m of w.monstersNear(sx, sy, P.burst.radius)) Combat.playerDamage(w, p, m, P.burst.dmg * power * P.dmg / (P.dmg || 1) * (P.dmg ? 1 : 1), P.el, {}); }
    p.x = ex; p.y = ey; p.dirtyForce = true; p.inq.length = 0;
    p.evq.push(['tp', p.x, p.y]);
    w.emit('bl', sx, sy, p.id, +ex.toFixed(2), +ey.toFixed(2));
    if (P.burst) { w.emit('bm', ex, ey, P.burst.radius, 'blink', 1, 'fire'); for (const m of w.monstersNear(ex, ey, P.burst.radius)) Combat.playerDamage(w, p, m, P.burst.dmg * power, P.el, {}); }
    if (P.trail) { const n = Math.ceil(d / 2.2); for (let i = 0; i <= n; i++) fireZone(w, p, sx + (ex - sx) * i / n, sy + (ey - sy) * i / n, 1.4, 3, 0.5); }
    if (P.decoy) { w.emit('decoy', sx, sy, p.id); for (const m of w.monstersNearRaw(sx, sy, 20)) { if (m.target === p.id || m.threat.has(p.id)) { m.decoy = { x: sx, y: sy, until: t + P.decoy }; } } }
    return;
  }
  p.dash = { sx: p.x, sy: p.y, ex, ey, t0: t, dur: Math.max(0.12, P.dur), P, def, power, ang };
  p.f = ang; p.dirtyForce = true;
  w.emit('ds', p.x, p.y, p.id, +ex.toFixed(2), +ey.toFixed(2), +P.dur.toFixed(2), def.id);
}
export function updateDash(w, p, t) {
  const d = p.dash; if (!d) return;
  const k = Math.min(1, (t - d.t0) / d.dur);
  const e = k < 1 ? k : 1;
  const arc = d.def.id === 'leap' ? Math.sin(k * Math.PI) : 0;
  p.x = d.sx + (d.ex - d.sx) * e; p.y = d.sy + (d.ey - d.sy) * e;
  void arc;
  p.dirtyForce = true;
  if (k >= 1) {
    p.dash = null;
    const P = d.P;
    if (P.land) {
      w.emit('bm', p.x, p.y, +P.land.radius.toFixed(1), 'slam', 1, 'phys');
      for (const m of w.monstersNear(p.x, p.y, P.land.radius)) {
        if (m.untargetable) continue;
        Combat.playerDamage(w, p, m, P.dmg * d.power, P.el, {});
        afterHit(w, p, m, { slow: P.land.slow, slowDur: P.land.slowDur, stun: P.land.stun, knock: P.land.knock }, d.def, { fx: p.x, fy: p.y });
      }
    }
    if (P.haste) p.buffs.push({ k: 'haste', v: P.haste, until: t + (P.hasteDur || 2) });
    if (p.S.rollBonus && d.def.id === 'roll') p.buffs.push({ k: 'dmg', v: 0.2, until: t + 2 });
    if (P.thenShot) {
      let best = null, bd = 18;
      for (const m of w.monstersNearRaw(p.x, p.y, 18)) { const dd = Math.hypot(m.x - p.x, m.y - p.y); if (dd < bd) { bd = dd; best = m; } }
      if (best) { const sp = paramsFor(p, 'shot'); const sdef = SKILLS.shot; if (sp) doProj(w, p, sdef, sp, best.x, best.y, P.thenShot); }
    }
  }
}

function doChain(w, p, def, P, target, power) {
  if (!target || target.dead) return;
  chain(w, p, target, P.dmg * power, Math.floor(P.jumps), P.jr, P.decay, P, def, P.fork);
}
function chain(w, p, first, mult, jumps, jr, decay, P, def, fork) {
  const hit = new Set([first.id]);
  const pts = [[p.x, p.y], [first.x, first.y]];
  let cur = first, m = mult;
  Combat.playerDamage(w, p, first, m, P.el, { noProc: false });
  afterHit(w, p, first, P, def);
  const branches = [];
  if (fork) {
    const near = w.monstersNear(first.x, first.y, jr).filter((o) => o !== first && !o.untargetable).sort((a, b) => Math.hypot(a.x - first.x, a.y - first.y) - Math.hypot(b.x - first.x, b.y - first.y)).slice(0, fork - 1);
    for (const o of near) { hit.add(o.id); Combat.playerDamage(w, p, o, m * decay, P.el, {}); afterHit(w, p, o, P, def); branches.push([[first.x, first.y], [o.x, o.y]]); }
    w.emit('cl', p.x, p.y, JSON.stringify([pts, ...branches]));
    return;
  }
  for (let j = 0; j < jumps; j++) {
    let best = null, bd = jr;
    for (const o of w.monstersNear(cur.x, cur.y, jr)) { if (hit.has(o.id) || o.untargetable) continue; const d = Math.hypot(o.x - cur.x, o.y - cur.y); if (d < bd) { bd = d; best = o; } }
    if (!best) break;
    hit.add(best.id); m *= decay; pts.push([best.x, best.y]);
    Combat.playerDamage(w, p, best, m, P.el, { noProc: true });
    afterHit(w, p, best, P, def);
    cur = best;
  }
  w.emit('cl', p.x, p.y, JSON.stringify([pts]));
}
export function chainFrom(w, p, m, mult, jumps, el) {
  const pts = [[m.x, m.y]];
  let cur = m; const hit = new Set([m.id]); let mm = mult;
  for (let j = 0; j < jumps; j++) {
    let best = null, bd = 8;
    for (const o of w.monstersNear(cur.x, cur.y, 8)) { if (hit.has(o.id)) continue; const d = Math.hypot(o.x - cur.x, o.y - cur.y); if (d < bd) { bd = d; best = o; } }
    if (!best) break;
    hit.add(best.id); mm *= 0.85; pts.push([best.x, best.y]);
    Combat.playerDamage(w, p, best, mm, 'light', { noProc: true });
    cur = best;
  }
  if (pts.length > 1) w.emit('cl', m.x, m.y, JSON.stringify([pts]));
}

function doTrap(w, p, def, P, tx, ty, power) {
  const mine = w.traps.filter((x) => x.owner === p.id);
  if (mine.length >= P.maxActive) { const old = mine[0]; w.traps = w.traps.filter((x) => x !== old); w.emit('tre', old.x, old.y, old.id); }
  const tr = { id: w.newId(), owner: p.id, x: tx, y: ty, armAt: w.time + P.arm, until: w.time + P.life, P: { ...P, dmg: P.dmg * power } };
  w.traps.push(tr);
  w.emit('trp', tx, ty, tr.id, +P.radius.toFixed(1), +P.life.toFixed(0), def.id);
}

function doBuff(w, p, def, P, power) {
  const t = w.time;
  const targets = [p];
  if (P.party) for (const a of Combat.partyAllies(w, p, P.radius)) targets.push(a);
  for (const a of targets) {
    if (def.id === 'aegis') a.buffs.push({ k: 'dr', v: P.dr, until: t + P.dur });
    if (def.id === 'rally') { a.buffs.push({ k: 'dmg', v: P.dmgUp, until: t + P.dur }); a.res = Math.min(a.S.maxRes, a.res + (P.resGive || 0)); }
    if (P.regenPct) a.buffs.push({ k: 'regen', v: P.regenPct, until: t + P.dur });
    if (P.reflect && a === p) a.buffs.push({ k: 'reflect', v: P.reflect, until: t + P.dur });
    a.evq.push(['buff', def.id, P.dur]);
  }
  if (def.id === 'aegis') {
    p.tauntMul = 6; w.after(P.dur, () => { p.tauntMul = 1; });
    for (const m of w.monstersNearRaw(p.x, p.y, P.radius)) { if (m.boss) { m.threat.set(p.id, (m.threat.get(p.id) || 0) + 2000); continue; } m.taunt = { id: p.id, until: t + P.taunt }; m.threat.set(p.id, (m.threat.get(p.id) || 0) + 800); }
  }
  if (def.id === 'rally') {
    for (const m of w.monstersNearRaw(p.x, p.y, P.radius)) {
      m.weakUntil = t + P.dur; m.weakAmt = P.weaken;
      if (P.fear && !m.boss) { m.fearUntil = t + P.fear; m.act = null; }
    }
  }
  w.emit('bf', p.x, p.y, p.id, def.id, +P.radius.toFixed(1), +P.dur.toFixed(1));
}

function doChannel(w, p, def, P, power) {
  p.channel = { def, P, until: w.time + P.dur, next: w.time, tick: P.tick, moveMul: P.moveMul, radius: P.radius, pulses: 0, power };
  p.dirtyForce = true;
  w.emit('ch0', p.x, p.y, p.id, def.id, +P.dur.toFixed(2), +P.radius.toFixed(1));
}
export function updatePlayer(w, p, t) {
  const c = p.channel; if (!c) return;
  if (p.dead || p.stunUntil > t || t >= c.until) { p.channel = null; p.dirtyForce = true; return; }
  while (t >= c.next) {
    c.next += c.tick; c.pulses++;
    const mult = c.P.dmg * c.power * (1 + (c.P.ramp || 0) * c.pulses);
    for (const m of w.monstersNear(p.x, p.y, c.radius)) {
      if (m.untargetable) continue;
      Combat.playerDamage(w, p, m, mult, c.P.el, { gen: 3, basic: false, noProc: c.pulses % 2 === 1 });
      if (!m.dead && c.P.pull) Combat.knock(w, m, p.x, p.y, -c.P.pull * 0.5);
      if (!m.dead && c.P.knock) Combat.knock(w, m, p.x, p.y, c.P.knock);
    }
  }
}

function doMark(w, p, def, P, target) {
  if (!target || target.dead) return;
  const t = w.time;
  target.markUntil = t + P.dur; target.markVuln = P.vuln; target.markSrc = p.id; target.markSpread = P.spread || 0;
  p.markAlwaysCrit = !!P.alwaysCrit;
  w.emit('mk', target.x, target.y, target.id, +P.dur.toFixed(1));
  target.dt = w.tick;
}
export function spreadMark(w, p, m) {
  let best = null, bd = m.markSpread;
  for (const o of w.monstersNearRaw(m.x, m.y, m.markSpread)) { if (o === m || o.dead) continue; const d = Math.hypot(o.x - m.x, o.y - m.y); if (d < bd) { bd = d; best = o; } }
  if (best) { best.markUntil = Math.max(0, m.markUntil); best.markVuln = m.markVuln; best.markSrc = p.id; best.markSpread = m.markSpread; w.emit('mk', best.x, best.y, best.id, +(m.markUntil - w.time).toFixed(1)); }
}

function doHeal(w, p, def, P, power) {
  const t = w.time;
  const targets = [p, ...Combat.partyAllies(w, p, P.radius)];
  const hp = 1 + (p.S.healP || 0) / 100;
  for (const a of targets) {
    if (a.dead) continue;
    if (P.dur > 0) a.buffs.push({ k: 'regen', v: (P.pct * hp) / P.dur, until: t + P.dur });
    else Combat.healPlayer(w, a, a.S.maxHp * P.pct * hp);
    if (P.barrier) Combat.addBarrier(a, a.S.maxHp * P.barrier, 8);
    a.evq.push(['buff', 'ward', P.dur]);
  }
  if (P.pool) {
    const z = { id: w.newId(), owner: p.id, hostile: false, x: p.x, y: p.y, r: 4.5, until: t + P.pool, tick: 0.5, next: t + 0.5, kind: 'heal', pct: 0.04 * hp, el: 'light' };
    w.zones.push(z); w.emit('zn', p.x, p.y, z.id, 4.5, P.pool, 'pool', 'light', 0);
  }
  w.emit('bf', p.x, p.y, p.id, 'ward', +P.radius.toFixed(1), +(P.dur || 1).toFixed(1));
}

// ---------- relic procs ----------
export function unlight(w, p, m) {
  w.emit('bm', m.x, m.y, 4, 'unlit', 1, 'shadow');
  for (const o of w.monstersNear(m.x, m.y, 4)) if (o !== m) Combat.playerDamage(w, p, o, 2.2, 'phys', { noProc: true });
  Combat.healPlayer(w, p, p.S.maxHp * 0.06);
}
export function corpseExplode(w, p, m) {
  w.emit('bm', m.x, m.y, 3.5, 'fire', 1, 'fire');
  for (const o of w.monstersNear(m.x, m.y, 3.5)) if (o !== m) Combat.playerDamage(w, p, o, 2.0, 'fire', { noProc: true });
}
