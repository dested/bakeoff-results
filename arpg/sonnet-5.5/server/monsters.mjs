// Monster spawning, packs, AI and abilities.
import { TICK_DT, ZONE, MS } from '../shared/consts.js';
import { MONSTERS, PACKS, ELITE_AFFIXES, CHAMP_FIRST, monsterHp, monsterDmg } from '../shared/game/monsters.js';
import { levelAt, inTown } from '../shared/map.js';
import { circleBlocked, moveCircle, lineClear, findPath, hasLOS, nearestOpen } from '../shared/physics.js';
import * as Combat from './combat.mjs';
import * as Skills from './skills.mjs';
import * as Boss from './boss.mjs';

const ZSPEC = {
  [ZONE.GLOAM]: { cells: 520, minD: 13, max: 62 },
  [ZONE.REACH]: { cells: 560, minD: 15, max: 42 },
  [ZONE.VAULTS]: { cells: 600, minD: 15, max: 36 },
};

export class Monster {
  constructor(w, kind, x, y, lvl, opts = {}) {
    const def = MONSTERS[kind];
    this.world = w; this.id = w.newId(); this.type = 'm'; this.kind = kind; this.def = def;
    this.lvl = Math.max(1, Math.round(lvl));
    this.x = x; this.y = y; this.f = opts.f ?? Math.random() * 6.28;
    this.elite = opts.elite || null; this.leader = !!opts.leader; this.boss = !!def.boss; this.summoned = !!def.summoned;
    this.scale = opts.scale || 1;
    this.r = def.rad * this.scale;
    this.maxHp = Math.round(monsterHp(def, this.lvl) * (this.elite ? 4.2 : 1) * (opts.hpMul || 1) * (w.opts.hpMul ?? 1));
    this.hp = this.maxHp;
    this.name = opts.name || def.name;
    this.state = 0; this.dead = false; this.act = null; this.cds = {};
    this.home = { x, y }; this.pack = opts.pack || null; this.leaderRef = opts.leaderRef || null;
    this.threat = new Map(); this.hitBy = new Map(); this.target = 0;
    this.dots = []; this.stunUntil = 0; this.slowUntil = 0; this.slowAmt = 0; this.rootUntil = 0; this.fearUntil = 0; this.hitUntil = 0;
    this.markUntil = 0; this.guardUntil = 0; this.phaseUntil = 0; this.shieldUntil = 0; this.shieldAmt = 0; this.weakUntil = 0; this.brittleUntil = 0;
    this.buffUntil = 0; this.buffSpd = 0; this.buffDmg = 0; this.dmgMul = 1;
    this.flying = !!def.flying;
    this.ambush = def.ai === 'ambush';
    this.untargetable = false;
    this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = 0;
    this.dt = w.tick; this.wanderT = 0; this.path = null; this.pathT = 0; this.lastTarget = 0; this.noTargetSince = 0; this.hurtAt = -9; this.trailT = 0;
    this.expireAt = def.life ? w.time + def.life : 0;
    if (this.ambush) { this.burrowed = true; this.untargetable = true; this.state = MS.BURROWED; }
    if (this.elite?.speed) this.baseSpeedMul = this.elite.speed;
  }
  desc() {
    return { id: this.id, k: 'm', d: this.kind, n: this.name, lv: this.lvl, x: +this.x.toFixed(2), y: +this.y.toFixed(2), f: +this.f.toFixed(2), hp: Math.round(this.hp), mh: this.maxHp, st: this.state, sc: this.scale, el: this.elite ? this.elite.id : '', ld: this.leader ? 1 : 0, ec: this.elite ? this.elite.color : '' };
  }
  get tup() { return [this.id, +this.x.toFixed(2), +this.y.toFixed(2), +this.f.toFixed(2), Math.round(this.hp), this.state | ((this.markUntil > this.world.time ? 1 : 0) << 8) | ((this.stunUntil > this.world.time ? 1 : 0) << 9) | ((this.guardUntil > this.world.time || this.phaseUntil > this.world.time ? 1 : 0) << 10) | ((this.shieldAmt > 0 && this.shieldUntil > this.world.time ? 1 : 0) << 11) | ((this.slowUntil > this.world.time ? 1 : 0) << 12)]; }
  speed() {
    const t = this.world.time;
    let s = this.def.speed * (this.baseSpeedMul || 1);
    if (this.slowUntil > t) s *= 1 - this.slowAmt;
    if (this.buffUntil > t) s *= 1 + this.buffSpd;
    if (this.rootUntil > t) s = 0;
    return s;
  }
}

// ---------------------------------------------------------------- spawning
export function initSpawns(w) {
  if (w.opts.noPacks) { w.packs = []; return; }
  const map = w.map, packs = [];
  const placed = [];
  const rng = () => w.rng();
  for (const [zid, spec] of Object.entries(ZSPEC)) {
    const zone = +zid;
    const cand = [];
    for (let y = 8; y < map.H - 8; y += 5) for (let x = 8; x < map.W - 8; x += 5) {
      const jx = x + rng() * 5, jy = y + rng() * 5;
      const ci = Math.floor(jy) * map.W + Math.floor(jx);
      if (map.zone[ci] !== zone || map.msolid[ci]) continue;
      if (circleBlocked(map, map.msolid, jx, jy, 1.6)) continue;
      cand.push([jx, jy]);
    }
    // shuffle
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    let n = 0;
    for (const [x, y] of cand) {
      if (n >= spec.max) break;
      const near = zone === ZONE.GLOAM && y > 395 ? spec.minD - 4 : spec.minD;
      if (placed.some((q) => (q[0] - x) ** 2 + (q[1] - y) ** 2 < near * near)) continue;
      if (Math.hypot(x - map.gate.x, y - map.gate.y) < 16) continue;
      if (map.waypoints.some((wp) => Math.hypot(wp.x - x, wp.y - y) < 10)) continue;
      placed.push([x, y]); n++;
      packs.push({ id: packs.length + 1, zone, x, y, lvl: levelAt(zone, y), alive: 0, respawnAt: 0, members: [] });
    }
  }
  w.packs = packs;
  for (const pk of packs) spawnPack(w, pk);
}

function pickTemplate(w, zone, lvl = 99) {
  const list = PACKS[zone].filter((t) => !t.minLvl || lvl >= t.minLvl); let tot = 0; for (const t of list) tot += t.w;
  let r = w.rng() * tot; for (const t of list) { r -= t.w; if (r <= 0) return t; }
  return list[0];
}
function openNear(w, x, y, r, rad) {
  for (let i = 0; i < 12; i++) {
    const a = w.rng() * Math.PI * 2, d = 1.5 + w.rng() * r;
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    if (!circleBlocked(w.map, w.map.msolid, px, py, rad + 0.1)) return [px, py];
  }
  return [x, y];
}
export function spawnPack(w, pk) {
  const tpl = pickTemplate(w, pk.zone, pk.lvl);
  pk.tpl = tpl; pk.members.length = 0;
  const lvl = pk.lvl + (w.rng() - 0.3) * 0.8;
  let leader = null;
  if (tpl.leader) {
    const def = MONSTERS[tpl.leader];
    let elite = null, name = def.name, scale = 1.0;
    if (tpl.champ) {
      const ids = Object.keys(ELITE_AFFIXES); const aid = ids[Math.floor(w.rng() * ids.length)];
      elite = { id: aid, ...ELITE_AFFIXES[aid] };
      name = `${CHAMP_FIRST[Math.floor(w.rng() * CHAMP_FIRST.length)]} the ${elite.name}`;
      scale = 1.3;
    } else scale = def.leaderOnly ? 1.0 : 1.15;
    const [x, y] = openNear(w, pk.x, pk.y, 1.5, def.rad * scale);
    leader = new Monster(w, tpl.leader, x, y, lvl + (elite ? 1 : 0), { elite, leader: true, name, scale, pack: pk });
    w.monsters.set(leader.id, leader); pk.members.push(leader);
  }
  for (const [kind, mn, mx] of tpl.members) {
    const n = mn + Math.floor(w.rng() * (mx - mn + 1));
    const def = MONSTERS[kind];
    for (let i = 0; i < n; i++) {
      const [x, y] = openNear(w, pk.x, pk.y, 4.5, def.rad);
      const m = new Monster(w, kind, x, y, lvl, { pack: pk, leaderRef: leader });
      m.home = { x: pk.x, y: pk.y };
      w.monsters.set(m.id, m); pk.members.push(m);
    }
  }
  if (leader) leader.home = { x: pk.x, y: pk.y };
  pk.alive = pk.members.length; pk.leader = leader;
  if (leader?.elite?.frenzy) for (const m of pk.members) if (m !== leader) m.frenzied = true;
}
export function updateSpawns(w) {
  if (w.tick % 20 !== 3) return;
  const t = w.time;
  for (const pk of w.packs) {
    if (pk.alive > 0 || t < pk.respawnAt || !pk.respawnAt) continue;
    if (w.playersNear(pk.x, pk.y, 18).length) { pk.respawnAt = t + 3; continue; }
    pk.respawnAt = 0;
    spawnPack(w, pk);
  }
  // corpse cleanup for non-active monsters
  for (const m of w.monsters.values()) if (m.dead && t - m.diedAt > 2) w.monsters.delete(m.id);
}

export function onDeath(w, m, killer) {
  const pk = m.pack, t = w.time;
  if (pk) {
    pk.alive--;
    if (pk.alive <= 0) pk.respawnAt = t + (pk.zone === ZONE.GLOAM ? 12 : pk.zone === ZONE.REACH ? 20 : 26) + w.rng() * 6;
    if (m.leader) {
      for (const o of pk.members) { if (o.dead || o === m) continue; o.fearUntil = t + 1.8; o.weakUntil = t + 10; o.weakAmt = 0.2; o.act = null; }
      w.emit('ldr', m.x, m.y, m.id);
    }
  }
  if (m.def.deathExplode) {
    const d = m.def.deathExplode;
    w.emit('tel', m.x, m.y, d.radius, d.windup, 'poison', 'bloat');
    const x = m.x, y = m.y, lvl = m.lvl;
    w.after(d.windup, () => { w.emit('bm', x, y, d.radius, 'spore', 1, 'poison'); for (const p of w.playersNear(x, y, d.radius + 0.4)) Combat.hurtPlayer(w, p, monsterDmg({ dmg: 1 }, lvl) * d.dmg, 'poison', { lvl, type: 'm', def: { name: 'a bloatcap' } }, { aoe: true }); });
  }
  if (m.elite?.molten) {
    const x = m.x, y = m.y, lvl = m.lvl;
    w.emit('tel', x, y, 4, 1.0, 'fire', 'molten');
    w.after(1.0, () => { w.emit('bm', x, y, 4, 'fire', 1, 'fire'); for (const p of w.playersNear(x, y, 4.4)) Combat.hurtPlayer(w, p, monsterDmg({ dmg: 1 }, lvl) * 1.8, 'fire', { lvl, type: 'm', def: { name: 'a molten champion' } }, { aoe: true }); });
  }
  // summoner dies: its summons vanish
  for (const o of w.monsters.values()) if (o.summoner === m.id && !o.dead) { o.dead = true; o.state = 7; o.diedAt = t; o.dt = w.tick; w.emit('d', o.x, o.y, o.id, 'spirit'); }
}
export function onHurt(w, m, src, dmg) {
  m.hurtAt = w.time;
  if (src && src.type === 'p' && !m.target) { m.target = src.id; alertPack(w, m, src); }
}
function alertPack(w, m, pl) {
  const pk = m.pack; if (!pk) return;
  for (const o of pk.members) { if (o.dead || o === m) continue; if (!o.target && Math.hypot(o.x - m.x, o.y - m.y) < 30) { o.target = pl.id; o.threat.set(pl.id, (o.threat.get(pl.id) || 0) + 5); if (o.burrowed) reveal(w, o, 0.3 + w.rng() * 0.7); } }
}
function reveal(w, m, delay = 0) {
  if (!m.burrowed) return;
  m.burrowed = false; m.state = MS.RISE; m.dt = w.tick;
  m.act = { type: 'rise', end: w.time + delay + 0.9, strikeAt: 1e9, ab: { type: 'rise' } };
  w.emit('ma', m.x, m.y, m.id, 'rise', '', 0.9 + delay, m.x, m.y, m.f);
}

// ---------------------------------------------------------------- AI
export function update(w) {
  const t = w.time;
  for (const m of w.active) {
    if (m.dead) continue;
    if (m.world.name === 'x') continue;
    try { think(w, m, t); } catch (e) { console.error('monster ai error', m.kind, e); m.act = null; }
  }
}
function dmgAmount(m, ab) {
  const t = m.world.time;
  let d = monsterDmg(m.def, m.lvl) * (ab.dmg ?? 1) * (m.world.opts.dmgMul ?? 1);
  if (m.elite) d *= 1.25;
  if (m.leaderRef && !m.leaderRef.dead) d *= 1.15;
  if (m.buffUntil > t) d *= 1 + m.buffDmg;
  if (m.weakUntil > t) d *= 1 - m.weakAmt;
  return d;
}
function pickTarget(w, m, t) {
  // taunt / decoy
  if (m.taunt && m.taunt.until > t) { const p = w.players.get(m.taunt.id); if (p && !p.dead && !p.inTown) return p; }
  if (m.target) { const cur = w.players.get(m.target); if (!cur || cur.dead || cur.inTown) { m.target = 0; } }
  // highest threat among nearby players
  let best = null, bs = 0;
  for (const [pid, th] of m.threat) {
    const p = w.players.get(pid); if (!p || p.dead || p.inTown) { m.threat.delete(pid); continue; }
    const d = Math.hypot(p.x - m.x, p.y - m.y);
    if (d > m.def.aggro * 2.6 + 12) continue;
    const s = th - d * 3;
    if (!best || s > bs) { best = p; bs = s; }
  }
  if (best) { m.target = best.id; return best; }
  if (m.target) { const cur = w.players.get(m.target); if (cur) return cur; }
  // acquire nearest
  if (!m.burrowed) {
    let near = null, nd = m.def.aggro;
    for (const p of w.playersNear(m.x, m.y, m.def.aggro)) { if (p.dead || p.inTown) continue; const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < nd) { nd = d; near = p; } }
    if (near) { m.target = near.id; m.threat.set(near.id, 1); alertPack(w, m, near); return near; }
  }
  return null;
}
function think(w, m, t) {
  const def = m.def;
  if (m.ai_skip) return;
  if (m.expireAt && t > m.expireAt) { Combat.killMonster(w, m, null); return; }
  // ambush reveal
  if (m.burrowed) {
    for (const p of w.playersNear(m.x, m.y, def.aggro)) { if (p.dead || p.inTown) continue; m.target = p.id; m.threat.set(p.id, 1); reveal(w, m); for (const o of (m.pack?.members || [])) if (o !== m && o.burrowed && Math.hypot(o.x - m.x, o.y - m.y) < 9) reveal(w, o, 0.2 + w.rng() * 0.8); break; }
    return;
  }
  // timed untargetable (rise)
  if (m.act && m.act.type === 'rise') { if (t >= m.act.end) { m.act = null; m.untargetable = false; m.state = 0; m.dt = w.tick; } else { m.untargetable = t > m.act.end - 0.5 ? false : true; return; } }
  if (m.stunUntil > t) { if (m.state !== 6) { m.state = 6; m.dt = w.tick; } return; }
  else if (m.state === 6) { m.state = 0; m.dt = w.tick; }
  if (m.fearUntil > t) { fleeAway(w, m, t); return; }
  if (m.hitUntil > t && !m.act) { return; }
  else if (m.state === 5 && m.hitUntil <= t) { m.state = 0; m.dt = w.tick; }
  if (m.decoy && m.decoy.until < t) m.decoy = null;
  if (m.brazierMode && m.kind === 'shade' && Boss.shadeThink(w, m)) return;
  // action in progress
  if (m.act) { progressAct(w, m, t); return; }
  const tgt = pickTarget(w, m, t);
  // leash / reset
  const hd = Math.hypot(m.x - m.home.x, m.y - m.home.y);
  if (!tgt) {
    if (m.target) m.target = 0;
    if (t - m.hurtAt > 6 && m.hp < m.maxHp && !m.boss) { m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.12 * TICK_DT); m.dt = w.tick; }
    idle(w, m, t, hd);
    return;
  }
  if (hd > 48 && !m.boss) { m.threat.clear(); m.target = 0; return; }
  m.noTargetSince = 0;
  if (m.decoy) { m.tx = m.decoy.x; m.ty = m.decoy.y; }
  const px = m.decoy ? m.decoy.x : tgt.x, py = m.decoy ? m.decoy.y : tgt.y;
  const dx = px - m.x, dy = py - m.y, dist = Math.hypot(dx, dy);
  const gap = dist - m.r - (m.decoy ? 0 : tgt.r);
  m.f = Math.atan2(dy, dx);
  // elite upkeep
  eliteTick(w, m, t);
  // choose ability
  const ab = pickAbility(w, m, tgt, dist, gap, t);
  if (ab) { startAct(w, m, ab, tgt, px, py, dist); return; }
  // movement by AI style
  const sp = m.speed();
  if (sp <= 0) { setState(w, m, 0); return; }
  const ai = def.ai;
  let mvx = 0, mvy = 0, moving = false;
  const ux = dx / (dist || 1), uy = dy / (dist || 1);
  if (ai === 'ranged' || ai === 'caster' || ai === 'support') {
    const [kmin, kmax] = def.kite || [6, 11];
    if (ai === 'support') {
      // stay close to the wounded / the leader, keep distance from players
      const ally = m.leaderRef && !m.leaderRef.dead ? m.leaderRef : null;
      if (dist < kmin) { mvx = -ux; mvy = -uy; moving = true; }
      else if (ally && Math.hypot(ally.x - m.x, ally.y - m.y) > 7) { const ax = ally.x - m.x, ay = ally.y - m.y, ad = Math.hypot(ax, ay); mvx = ax / ad; mvy = ay / ad; moving = true; }
      else if (dist > kmax + 4) { mvx = ux; mvy = uy; moving = true; }
    } else if (dist < kmin) { mvx = -ux + m.strafe * uy * 0.5; mvy = -uy - m.strafe * ux * 0.5; moving = true; }
    else if (dist > kmax || !losTo(w, m, px, py, t)) { return chase(w, m, px, py, sp, t); }
    else { // hold, small strafe
      if (t > m.strafeT) { m.strafe = -m.strafe; m.strafeT = t + 1.5 + w.rng() * 2; }
      mvx = m.strafe * uy * 0.35; mvy = -m.strafe * ux * 0.35; moving = true;
    }
    if (moving) { stepMove(w, m, mvx, mvy, sp * (dist < kmin ? 1 : 0.55)); } else setState(w, m, 0);
    return;
  }
  if (ai === 'swarm') {
    // circle then dive
    if (t > m.strafeT) { m.strafe = -m.strafe; m.strafeT = t + 1.2 + w.rng() * 1.5; }
    if (gap > 4.5) return chase(w, m, px, py, sp, t);
    if (gap < 0.45) { setState(w, m, 0); return; }          // in biting range: stand and bite, do not pile onto the hero
    const lat = Math.min(1, gap / 4);
    mvx = ux * 0.7 + m.strafe * uy * lat; mvy = uy * 0.7 - m.strafe * ux * lat; moving = true;
    stepMove(w, m, mvx, mvy, sp * (gap < 1.2 ? 0.5 : 1));
    return;
  }
  // melee / bomber / ambush
  if (gap > 0.6) return chase(w, m, px, py, sp, t);
  setState(w, m, 0);
}
function setState(w, m, s) { if (m.state !== s && m.state !== 5 && m.state !== 6) { m.state = s; m.dt = w.tick; } }
function losTo(w, m, x, y, t) {
  if (((w.tick + m.id) % 4) === 0) m.los = hasLOS(w.map, w.map.pgrid, m.x, m.y, x, y, 0.2);
  return m.los !== false;
}
function stepMove(w, m, dx, dy, sp) {
  const len = Math.hypot(dx, dy); if (len < 0.001) { setState(w, m, 0); return false; }
  dx /= len; dy /= len;
  const d = sp * TICK_DT;
  // separation from other monsters
  let sx = 0, sy = 0;
  w.forCells(m.x, m.y, 2.5, (c) => {
    for (const o of c.m) { if (o === m || o.dead) continue; const ox = m.x - o.x, oy = m.y - o.y, dd = Math.hypot(ox, oy), mind = m.r + o.r; if (dd < mind && dd > 0.001) { sx += ox / dd * (mind - dd); sy += oy / dd * (mind - dd); } }
    for (const o of c.p) { if (o.dead) continue; const ox = m.x - o.x, oy = m.y - o.y, dd = Math.hypot(ox, oy), mind = m.r + o.r + 0.15; if (dd < mind && dd > 0.001) { sx += ox / dd * (mind - dd) * 1.6; sy += oy / dd * (mind - dd) * 1.6; } }
  });
  const fx = dx * d + sx * 0.25, fy = dy * d + sy * 0.25;
  const grid = w.map.msolid;
  const o = moveCircle(w.map, grid, m.x, m.y, fx, fy, Math.min(m.r, 1.3));
  const moved = Math.hypot(o[0] - m.x, o[1] - m.y);
  m.x = o[0]; m.y = o[1];
  if (m.act == null && (m.state === 0 || m.state === 1)) { m.f = Math.atan2(dy, dx); }
  if (moved > 0.01) { setState(w, m, 1); m.dt = w.tick; } else setState(w, m, 0);
  m.dt = w.tick;
  // trail
  if (m.def.trail && moved > 0.01) { m.trailT += TICK_DT; if (m.trailT >= m.def.trail.every) { m.trailT = 0; Skills.hostileZone(w, m, m.x, m.y, m.def.trail.radius, m.def.trail.dur, m.def.trail.dps, 'fire', m.lvl, 'fire'); } }
  if (m.elite?.molten && moved > 0.01) { m.trailT += TICK_DT; if (m.trailT >= 1.2) { m.trailT = 0; Skills.hostileZone(w, m, m.x, m.y, 1.5, 3, 0.35, 'fire', m.lvl, 'fire'); } }
  return moved > 0.01;
}
function chase(w, m, tx, ty, sp, t) {
  // direct if line is clear; otherwise follow an A* path
  const needPath = !lineClear(w.map, w.map.msolid, m.x, m.y, tx, ty, Math.min(m.r, 1.0));
  if (!needPath) { m.path = null; stepMove(w, m, tx - m.x, ty - m.y, sp); return; }
  if (!m.path || t > m.pathT) {
    m.path = findPath(w.map, w.map.msolid, m.x, m.y, tx, ty, Math.min(m.r, 0.9), 2500);
    m.pathT = t + 0.8 + (m.id % 5) * 0.05; m.pi = 0;
  }
  if (m.path && m.path.length) {
    while (m.path.length > 1 && Math.hypot(m.path[0][0] - m.x, m.path[0][1] - m.y) < 0.8) m.path.shift();
    stepMove(w, m, m.path[0][0] - m.x, m.path[0][1] - m.y, sp);
  } else stepMove(w, m, tx - m.x, ty - m.y, sp);
}
function fleeAway(w, m, t) {
  const p = w.players.get(m.target) || w.playersNear(m.x, m.y, 20)[0];
  if (!p) return;
  stepMove(w, m, m.x - p.x, m.y - p.y, m.speed() * 1.2);
}
function idle(w, m, t, hd) {
  if (m.state === 3 || m.state === 4 || m.state === 2) return;
  const sp = m.speed();
  if (hd > 6) { stepMove(w, m, m.home.x - m.x, m.home.y - m.y, sp * 0.9); return; }
  if (t > m.wanderT) { m.wanderT = t + 2 + w.rng() * 5; if (w.rng() < 0.5) { m.wx = m.home.x + (w.rng() - 0.5) * 8; m.wy = m.home.y + (w.rng() - 0.5) * 8; } else m.wx = null; }
  if (m.wx != null && Math.hypot(m.wx - m.x, m.wy - m.y) > 0.8) stepMove(w, m, m.wx - m.x, m.wy - m.y, sp * 0.35);
  else setState(w, m, 0);
}

function eliteTick(w, m, t) {
  const e = m.elite; if (!e) return;
  if (e.shield && t > (m.shieldReady || 0)) { m.shieldReady = t + 14; m.shieldAmt = m.maxHp * 0.25; m.shieldUntil = t + 5; w.emit('shd', m.x, m.y, m.id); m.dt = w.tick; }
}

function pickAbility(w, m, tgt, dist, gap, t) {
  const abs = m.def.abilities;
  for (const ab of abs) {
    const key = ab.id || ab.type;
    if ((m.cds[key] || 0) > t) continue;
    let ok = false;
    switch (ab.type) {
      case 'melee': ok = gap <= ab.range; break;
      case 'cone': ok = gap <= ab.range; break;
      case 'nova': ok = gap <= ab.range; break;
      case 'explode': ok = dist <= ab.range + m.r; break;
      case 'shoot': ok = dist <= ab.range && dist >= 2.2 && losTo(w, m, tgt.x, tgt.y, t); break;
      case 'lob': ok = dist <= ab.range && dist >= 3 && losTo(w, m, tgt.x, tgt.y, t); break;
      case 'curse': ok = dist <= ab.range && losTo(w, m, tgt.x, tgt.y, t); break;
      case 'charge': ok = dist >= ab.minRange && dist <= ab.range && lineClear(w.map, w.map.msolid, m.x, m.y, tgt.x, tgt.y, 0.5); break;
      case 'summon': { let n = 0; for (const o of w.monsters.values()) if (o.summoner === m.id && !o.dead) n++; ok = n < ab.max; break; }
      case 'heal': { ok = !!healTarget(w, m, ab); break; }
      case 'shield': { ok = !!shieldTarget(w, m, ab); break; }
      case 'buff': ok = dist < 22; break;
      case 'blink': ok = ab.mode === 'away' ? dist < ab.trigger : dist > ab.trigger; break;
      case 'guard': ok = t - m.hurtAt < 1.2 && dist < 8; break;
      case 'phase': ok = t - m.hurtAt < 1.5 && m.hp < m.maxHp * 0.95; break;
    }
    if (ok && (ab.type === 'melee' || w.rng() < 0.85)) return ab;
  }
  return null;
}
function healTarget(w, m, ab) {
  let best = null, bs = 0.85;
  for (const o of w.monstersNearRaw(m.x, m.y, ab.range)) { if (o === m || o.dead) continue; const f = o.hp / o.maxHp; if (f < bs) { bs = f; best = o; } }
  return best;
}
function shieldTarget(w, m, ab) {
  const t = w.time;
  for (const o of w.monstersNearRaw(m.x, m.y, ab.range)) { if (o.dead || o === m) continue; if (!(o.shieldAmt > 0 && o.shieldUntil > t) && (o.target || o.hp < o.maxHp)) return o; }
  return null;
}

function startAct(w, m, ab, tgt, px, py, dist) {
  const t = w.time, key = ab.id || ab.type;
  const frenzy = m.frenzied && m.leaderRef && !m.leaderRef.dead ? 0.75 : 1;
  m.cds[key] = t + (ab.cd || 1) * frenzy * (0.9 + w.rng() * 0.25);
  const windup = ab.windup ?? 0.5;
  const ang = Math.atan2(py - m.y, px - m.x);
  m.f = ang;
  const act = { ab, type: ab.type, t0: t, strikeAt: t + windup, end: t + windup + (ab.recover ?? 0.45), tx: px, ty: py, ang, done: false, tgtId: tgt ? tgt.id : 0, committed: ab.type === 'charge' };
  if (ab.type === 'lob' || ab.type === 'curse') { act.tx = tgt.x; act.ty = tgt.y; }
  if (ab.type === 'summon') act.end = t + windup + 0.5;
  m.act = act;
  m.state = ab.type === 'summon' || ab.type === 'heal' || ab.type === 'buff' || ab.type === 'shield' || ab.type === 'curse' || ab.type === 'blink' || ab.type === 'phase' || ab.type === 'guard' ? (ab.type === 'guard' || ab.type === 'phase' ? MS.SPECIAL : MS.CAST) : MS.WINDUP;
  if (ab.type === 'buff') m.state = MS.SPECIAL;
  m.dt = w.tick;
  const shape = ab.type === 'cone' || ab.type === 'melee' ? [ab.arc || 120, ab.range] : ab.type === 'nova' ? [ab.radius] : ab.type === 'lob' ? [ab.radius] : ab.type === 'explode' ? [ab.radius] : ab.type === 'charge' ? [ab.width, Math.min(ab.range + 2, dist + 3)] : null;
  w.emit('ma', m.x, m.y, m.id, ab.type, ab.id || '', +windup.toFixed(2), +act.tx.toFixed(2), +act.ty.toFixed(2), JSON.stringify(shape));
  if (ab.type === 'guard') { m.guardUntil = t + ab.dur; m.guardDr = ab.dr; act.end = t + ab.dur; act.strikeAt = 1e9; }
  if (ab.type === 'phase') { m.phaseUntil = t + ab.dur; act.end = t + 0.5; act.strikeAt = 1e9; w.emit('ph2', m.x, m.y, m.id, ab.dur); }
}
function progressAct(w, m, t) {
  const a = m.act;
  if (a.type === 'charge' && a.charging) { chargeTick(w, m, a, t); return; }
  if (!a.done && t >= a.strikeAt) { a.done = true; strike(w, m, a, t); if (!m.act) return; }
  // melee windup tracking: lunging monsters slowly keep facing the target
  if (!a.done && (a.type === 'melee' || a.type === 'cone') && m.target) { const p = w.players.get(m.target); if (p) { const f = Math.atan2(p.y - m.y, p.x - m.x); let d = f - m.f; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; m.f += Math.max(-0.1, Math.min(0.1, d)); } }
  if (t >= a.end) { m.act = null; m.state = 0; m.dt = w.tick; }
}
function playersInArc(w, m, range, arcDeg, ang, extra = 0.3) {
  const out = []; const half = arcDeg * Math.PI / 360;
  for (const p of w.playersNear(m.x, m.y, range + m.r + 1.2)) {
    if (p.dead) continue;
    const d = Math.hypot(p.x - m.x, p.y - m.y);
    if (d > range + m.r + p.r + extra) continue;
    let da = Math.atan2(p.y - m.y, p.x - m.x) - ang; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283;
    if (Math.abs(da) <= half + Math.asin(Math.min(1, (p.r + 0.2) / Math.max(0.5, d)))) out.push(p);
  }
  return out;
}
function strike(w, m, a, t) {
  const ab = a.ab, def = m.def;
  m.state = MS.STRIKE; m.dt = w.tick;
  const amt = ab.type === 'explode' ? 0 : dmgAmount(m, ab);
  const el = ab.el || (def.res?.fire >= 0.6 ? 'fire' : 'phys');
  const src = m;
  switch (ab.type) {
    case 'melee': {
      const hit = playersInArc(w, m, ab.range, ab.arc || 120, m.f);
      w.emit('ms', m.x, m.y, m.id, 'melee');
      for (const p of hit) { Combat.hurtPlayer(w, p, amt, el, src); if (ab.slow) { p.slowAmt = ab.slow; p.slowUntil = t + ab.slowDur; } if (m.elite?.leech) m.hp = Math.min(m.maxHp, m.hp + amt * 0.5); }
      break;
    }
    case 'cone': {
      const hit = playersInArc(w, m, ab.range, ab.arc, m.f);
      w.emit('ms', m.x, m.y, m.id, 'cone');
      w.emit('bm', m.x + Math.cos(m.f) * ab.range * 0.6, m.y + Math.sin(m.f) * ab.range * 0.6, ab.range * 0.6, 'slam', 0, 'phys');
      for (const p of hit) { Combat.hurtPlayer(w, p, amt, el, src); if (ab.knock) Combat.knock(w, p, m.x, m.y, ab.knock); }
      break;
    }
    case 'nova': {
      w.emit('bm', m.x, m.y, ab.radius, 'slam', 1, el);
      w.emit('ring', m.x, m.y, ab.radius);
      for (const p of w.playersNear(m.x, m.y, ab.radius + 0.4)) { if (p.dead) continue; Combat.hurtPlayer(w, p, amt, el, src, { aoe: true }); if (ab.knock) Combat.knock(w, p, m.x, m.y, ab.knock); }
      break;
    }
    case 'explode': {
      w.emit('bm', m.x, m.y, ab.radius, 'spore', 1, 'poison');
      const dmg = monsterDmg(def, m.lvl) * ab.dmg * (m.elite ? 1.2 : 1);
      for (const p of w.playersNear(m.x, m.y, ab.radius + 0.4)) if (!p.dead) Combat.hurtPlayer(w, p, dmg, 'poison', src, { aoe: true });
      m.dead = true; m.state = 7; m.diedAt = t; m.hp = 0; m.act = null; m.dt = w.tick; m.suicide = true;
      w.emit('d', m.x, m.y, m.id, def.family);
      if (m.pack) { m.pack.alive--; if (m.pack.alive <= 0) m.pack.respawnAt = t + 18; }
      return;
    }
    case 'shoot': {
      const tg = w.players.get(a.tgtId);
      const px = tg && !tg.dead ? tg.x : a.tx, py = tg && !tg.dead ? tg.y : a.ty;
      const ang = Math.atan2(py - m.y, px - m.x);
      w.emit('ms', m.x, m.y, m.id, 'shoot');
      const n = ab.count || 1;
      for (let i = 0; i < n; i++) {
        const aa = ang + (n === 1 ? 0 : (i - (n - 1) / 2) * (ab.spread || 0.2));
        Skills.spawnProj(w, { owner: m.id, hostile: true, x: m.x + Math.cos(aa) * (m.r + 0.2), y: m.y + Math.sin(aa) * (m.r + 0.2), ang: aa, speed: ab.speed, range: ab.range + 4, rad: ab.rad || 0.35, el: ab.el || 'phys', fx: ab.fx || 'arrow', dmg: amt, lvl: m.lvl, src: m, zone: ab.zone, slow: ab.slow ? { amt: ab.slow, dur: ab.slowDur } : null });
      }
      break;
    }
    case 'lob': {
      const x = a.tx, y = a.ty;
      w.emit('ms', m.x, m.y, m.id, 'lob');
      const delay = 0.15;
      w.after(delay, () => {
        w.emit('bm', x, y, ab.radius, ab.fx || 'slag', 1, el);
        for (const p of w.playersNear(x, y, ab.radius + 0.4)) if (!p.dead) Combat.hurtPlayer(w, p, amt, el, src, { aoe: true });
        if (ab.zone) Skills.hostileZone(w, m, x, y, ab.radius * 0.9, ab.zone.dur, ab.zone.dps, el, m.lvl, el === 'fire' ? 'fire' : 'tide');
      });
      break;
    }
    case 'charge': {
      const tg = w.players.get(a.tgtId);
      const ang = tg ? Math.atan2(tg.y - m.y, tg.x - m.x) : a.ang;
      a.charging = true; a.cx = Math.cos(ang); a.cy = Math.sin(ang); a.dist = 0; a.maxDist = Math.min(ab.range + 3, 16); a.hit = new Set();
      m.f = ang; m.state = MS.STRIKE; w.emit('ms', m.x, m.y, m.id, 'charge');
      a.end = t + 3;
      return;
    }
    case 'summon': {
      w.emit('ms', m.x, m.y, m.id, 'summon');
      for (let i = 0; i < ab.count; i++) {
        const [x, y] = openNear(w, m.x, m.y, 2.5, 0.4);
        const s = new Monster(w, ab.kind, x, y, m.lvl, { pack: null, leaderRef: m });
        s.summoner = m.id; s.home = { x: m.x, y: m.y }; s.target = m.target; s.threat.set(m.target, 5);
        w.monsters.set(s.id, s); w.emit('sm', x, y, s.id);
      }
      break;
    }
    case 'heal': {
      const o = healTarget(w, m, ab) || m;
      o.hp = Math.min(o.maxHp, o.hp + o.maxHp * ab.pct); o.dt = w.tick;
      w.emit('mhl', o.x, o.y, o.id, m.id, Math.round(o.maxHp * ab.pct));
      break;
    }
    case 'buff': {
      w.emit('howl', m.x, m.y, m.id);
      for (const o of w.monstersNearRaw(m.x, m.y, ab.radius)) { o.buffUntil = t + ab.dur; o.buffSpd = ab.spd; o.buffDmg = ab.dmgUp; }
      break;
    }
    case 'shield': {
      const o = shieldTarget(w, m, ab);
      if (o) { o.shieldAmt = o.maxHp * ab.amount; o.shieldUntil = t + ab.dur; o.dt = w.tick; w.emit('shd', o.x, o.y, o.id, m.id); }
      break;
    }
    case 'curse': {
      const p = w.players.get(a.tgtId);
      if (p && !p.dead && Math.hypot(p.x - m.x, p.y - m.y) <= ab.range + 2) {
        w.emit('mc', m.x, m.y, m.id, p.id);
        Combat.hurtPlayer(w, p, amt, ab.el || 'cold', src, { aoe: true });
        p.slowAmt = ab.slow; p.slowUntil = t + ab.dur;
      }
      break;
    }
    case 'blink': {
      const tg = w.players.get(m.target);
      let ang = tg ? Math.atan2(m.y - tg.y, m.x - tg.x) : w.rng() * 6.28;
      if (ab.mode === 'toward' && tg) ang = Math.atan2(tg.y - m.y, tg.x - m.x) + Math.PI;
      let best = null;
      for (let i = 0; i < 8; i++) {
        const aa = ang + (i % 2 ? 1 : -1) * Math.floor(i / 2) * 0.5;
        const dd = ab.mode === 'toward' && tg ? Math.max(1.5, Math.hypot(tg.x - m.x, tg.y - m.y) - 2.2) : ab.range;
        const ox = ab.mode === 'toward' && tg ? m.x + Math.cos(aa + Math.PI) * dd : m.x + Math.cos(aa) * dd, oy = ab.mode === 'toward' && tg ? m.y + Math.sin(aa + Math.PI) * dd : m.y + Math.sin(aa) * dd;
        if (!circleBlocked(w.map, w.map.msolid, ox, oy, m.r + 0.1)) { best = [ox, oy]; break; }
      }
      if (best) { w.emit('mb', m.x, m.y, m.id, +best[0].toFixed(2), +best[1].toFixed(2)); m.x = best[0]; m.y = best[1]; }
      break;
    }
  }
}
function chargeTick(w, m, a, t) {
  const ab = a.ab, sp = ab.speed * TICK_DT;
  const o = moveCircle(w.map, w.map.msolid, m.x, m.y, a.cx * sp, a.cy * sp, Math.min(m.r, 1.0));
  const moved = Math.hypot(o[0] - m.x, o[1] - m.y);
  m.x = o[0]; m.y = o[1]; a.dist += moved; m.dt = w.tick; m.state = MS.STRIKE;
  for (const p of w.playersNear(m.x, m.y, ab.width * 0.5 + m.r + 0.3)) {
    if (p.dead || a.hit.has(p.id)) continue; a.hit.add(p.id);
    const amt = dmgAmount(m, ab);
    const dealt = Combat.hurtPlayer(w, p, amt, ab.el || 'phys', m);
    if (ab.stun && dealt > 0) { p.stunUntil = Math.max(p.stunUntil, t + ab.stun); p.dirtyForce = true; p.evq.push(['stun', ab.stun]); }
    if (ab.leech) m.hp = Math.min(m.maxHp, m.hp + amt * ab.leech);
    Combat.knock(w, p, m.x - a.cx * 2, m.y - a.cy * 2, 1.2);
  }
  if (moved < sp * 0.4 || a.dist >= a.maxDist || t > a.end) { m.act = { ...a, charging: false, type: 'recover', end: t + 0.5, strikeAt: 1e9, done: true }; m.state = 0; m.dt = w.tick; }
}

export const stepMoveExt = stepMove;
