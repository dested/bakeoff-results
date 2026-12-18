// Monsters: spawning, AI, elite affixes and the boss. Server only.
import { MONSTERS, AFFIX_IDS, ELITE_NAMES_A, ELITE_NAMES_B, ELITE_TITLES, ST, HF, DT, monsterHpScale, monsterDmgScale } from '../shared/defs.js';
import { moveCircle, dist, angDiff, losClear, nearestOpen, dashStep, clamp, findPath, followPath } from '../shared/util.js';

const r2 = (v) => Math.round(v * 100) / 100;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function monsterAdd(m) {
  const o = { id: m.id, k: 'm', t: m.type, l: m.lvl, x: r2(m.x), y: r2(m.y), f: r2(m.f), hp: Math.ceil(m.hp), mhp: m.mhp, st: m.st, el: m.el };
  if (m.name) o.n = m.name;
  if (m.af) o.af = m.af;
  return o;
}

export function spawnMonster(R, type, lvl, x, y, el = 0, camp = null, extra = null) {
  const def = MONSTERS[type];
  const o = nearestOpen(R.world, x, y, Math.min(def.r, 0.45), 6) || [x, y];
  const hpMul = el === 2 ? 3.4 : el === 1 ? 1.35 : 1;
  const m = {
    id: R.id(), k: 'm', type, def, lvl, x: o[0], y: o[1], f: Math.random() * 6.28, r: def.r * (el === 2 ? 1.25 : 1), el, ver: 1, st: 0,
    hp: 0, mhp: Math.round(def.hp * monsterHpScale(lvl) * hpMul), dmgMul: monsterDmgScale(lvl) * (el === 2 ? 1.55 : el === 1 ? 1.15 : 1),
    spd: def.spd, atkCd: def.atkCd || 2, aggro: def.ai === 'turret' ? 14 : el ? 13 : 10.5, hx: o[0], hy: o[1], camp,
    dead: false, deadAt: 0, removeAt: 0, target: null, atk: null, dash: null, busyUntil: 0, nextAtk: 0, nextSpecial: R.time + 2 + Math.random() * 3, nextAura: 0,
    stunUntil: 0, slowUntil: 0, rootUntil: 0, tauntUntil: 0, wardUntil: 0, markUntil: 0, markAmp: 0, invulnUntil: 0, phased: false, phaseAt: 0,
    burn: null, bleed: null, dmgBy: new Set(), lastHit: -99, awake: false, sig: '', slotA: Math.random() * 6.28, mode: 0, modeUntil: 0, raised: false, affix: null,
  };
  if (el === 2) {
    const a = pick(AFFIX_IDS); m.af = [a]; m.affix = { [a]: 1 };
    m.name = pick(ELITE_NAMES_A) + pick(ELITE_NAMES_B) + ' ' + pick(ELITE_TITLES);
    if (a === 'swift') { m.spd *= 1.4; m.atkCd *= 0.65; }
  }
  if (def.boss) { m.el = 3; m.name = def.name; m.phase = 0; m.aggro = 15; }
  if (extra) Object.assign(m, extra);
  m.hp = m.mhp;
  R.monsters.set(m.id, m); R.gridAdd(m);
  if (camp) camp.mobs.push(m);
  return m;
}

function spawnCamp(R, cs) {
  const c = cs.c; cs.mobs = [];
  c.mobs.forEach(([type, el], i) => {
    const a = (i / c.mobs.length) * 6.28 + Math.random(), rr = i === 0 ? 0 : 1.5 + Math.random() * 2.5;
    spawnMonster(R, type, c.lvl, c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr, c.elite ? el : 0, cs);
  });
}

export function initMonsters(R, opts) {
  R.awake = [];
  R.camps = [];
  if (opts.film) return;
  R.camps = R.world.camps.map((c) => ({ c, mobs: [], respawnAt: 0 }));
  for (const cs of R.camps) spawnCamp(R, cs);
  spawnBoss(R);
}
export function spawnBoss(R) {
  const b = R.world.pois.bossSpawn;
  R.boss = spawnMonster(R, 'suneater', 13, b.x, b.y, 3);
  R.boss.f = Math.PI / 2;
  return R.boss;
}

export function wakeCamp(R, m, p) {
  if (!m.camp) return;
  for (const o of m.camp.mobs) if (!o.dead && !o.target) o.target = p;
}

function updateAwake(R) {
  const t = R.time, awake = [];
  for (const m of R.monsters.values()) {
    if (m.dead) { if (t >= m.removeAt) { R.gridRemove(m); R.monsters.delete(m.id); } continue; }
    let near = false;
    for (const p of R.players.values()) { const dx = p.x - m.x, dy = p.y - m.y; if (dx * dx + dy * dy < 2100) { near = true; break; } }
    if (near) awake.push(m);
    else if (m.awake) { m.target = null; m.atk = null; m.dash = null; if (!m.def.boss) m.hp = m.mhp; if (m.raised) { m.dead = true; m.removeAt = 0; } }
    m.awake = near;
  }
  R.awake = awake;
  if (R.tickN % 40 === 0) {
    for (const cs of R.camps) {
      if (cs.respawnAt === 0) { if (cs.mobs.every((m) => m.dead)) cs.respawnAt = t + 40; }
      else if (t >= cs.respawnAt && (t >= cs.respawnAt + 50 || !R.nearestPlayer(cs.c.x, cs.c.y, 20))) { // out of sight if possible, but never starve a crowded zone
        cs.respawnAt = 0; spawnCamp(R, cs);
        for (const m of cs.mobs) R.emit(m.x, m.y, ['aoe', 'nova', Math.round(m.x * 100) / 100, Math.round(m.y * 100) / 100, 1.2, 0, 0.5, 0]);
      }
    }
    if (!R.film && R.boss && R.boss.dead && t >= R.boss.deadAt + 150 && !R.nearestPlayer(R.world.pois.arena.x, R.world.pois.arena.y, 20)) spawnBoss(R);
  }
}

export function tickMonsters(R) {
  if (R.tickN % 10 === 0) updateAwake(R);
  const t = R.time, list = R.awake;
  for (let i = 0; i < list.length; i++) { const m = list[i]; if (!m.dead) { try { tickMonster(R, m, t); } catch (e) { console.error('monster', m.type, e); m.atk = null; } } }
}

const dmgOf = (m, mult = 1) => (m.def.dmg[0] + Math.random() * (m.def.dmg[1] - m.def.dmg[0])) * m.dmgMul * mult;

function walk(R, m, tx, ty, speed, t) {
  if (m.rootUntil > t) return;
  if (m.slowUntil > t) speed *= 0.55;
  const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
  if (d < 0.05) return;
  const step = Math.min(d, speed * DT);
  const moved = moveCircle(R.world, m, (dx / d) * step, (dy / d) * step, Math.min(m.r, 0.45));
  if (moved < step * 0.3) { // blocked: sidestep
    const a = Math.atan2(dy, dx) + (m.id % 2 ? 1.3 : -1.3);
    moveCircle(R.world, m, Math.cos(a) * step, Math.sin(a) * step, Math.min(m.r, 0.45));
  }
  m.f = Math.atan2(dy, dx);
  R.gridMove(m);
}
let pathBudget = 0, pathTick = -1;
function approach(R, m, tg, t, ring) {
  if (m.rootUntil > t) return;
  // following a computed detour around an obstacle
  if (m.path && t < m.pathUntil) {
    const ox = m.x, oy = m.y;
    const going = followPath(R.world, m, m.spd * (m.slowUntil > t ? 0.55 : 1), DT, Math.min(m.r, 0.42));
    if (m.x !== ox || m.y !== oy) m.f = Math.atan2(m.y - oy, m.x - ox);
    R.gridMove(m);
    if (!going) m.path = null;
    return;
  }
  m.path = null;
  const rr = ring ?? Math.min(1.1, m.def.range * 0.6);
  const ox = m.x, oy = m.y;
  walk(R, m, tg.x + Math.cos(m.slotA) * rr, tg.y + Math.sin(m.slotA) * rr, m.spd, t);
  // steering got us nowhere: path-find around the wall (a few per tick at most)
  if (Math.hypot(m.x - ox, m.y - oy) < m.spd * DT * 0.35) m.stuck = (m.stuck || 0) + DT; else m.stuck = Math.max(0, (m.stuck || 0) - DT * 0.5);
  if (m.stuck > 0.5) {
    if (pathTick !== R.tickN) { pathTick = R.tickN; pathBudget = 3; }
    if (pathBudget > 0) {
      pathBudget--; m.stuck = 0;
      const p = findPath(R.world, m.x, m.y, tg.x, tg.y, 900, Math.min(m.r, 0.42));
      if (p && p.length > 1) { m.path = p; m.pi = 0; m.pathUntil = t + 3.5; } else m.slotA = Math.random() * 6.28;
    }
  }
}
function startAtk(R, m, t, key, windup, tx, ty, o) {
  const dir = Math.atan2(ty - m.y, tx - m.x);
  m.f = dir;
  m.atk = Object.assign({ key, at: t + windup, tx, ty, dir }, o || {});
  m.nextAtk = t + windup + m.atkCd;
  R.emit(m.x, m.y, ['matk', m.id, key, r2(dir), r2(tx), r2(ty), r2(windup)]);
}
function shoot(R, m, a, kind, speed, opts = {}) {
  const dir = a.tg && !a.tg.dead ? Math.atan2(a.tg.y - m.y, a.tg.x - m.x) : a.dir;
  R.spawnProj({ kind, x: m.x + Math.cos(dir) * 0.6, y: m.y + Math.sin(dir) * 0.6, dir, speed, range: m.def.range + 4, ttl: opts.ttl, r: opts.r || 0.4, team: 'm', owner: m, homing: opts.homing, turn: opts.turn,
    onHit(p) { R.hitPlayer(m, p, dmgOf(m), { direct: true, slow: opts.slow, flags: opts.flags || 0 }); } });
}
function circleHit(R, m, x, y, r, mult, opts = {}) {
  R.forPlayers(x, y, r + 0.3, (p) => R.hitPlayer(m, p, dmgOf(m, mult), opts));
}

// what happens when a wound-up attack lands
const RESOLVE = {
  melee(R, m, a) { const p = a.tg; if (p && !p.dead && dist(m.x, m.y, p.x, p.y) <= m.def.range + m.r + 0.7) R.hitPlayer(m, p, dmgOf(m), { direct: true }); },
  swoop(R, m, a) { RESOLVE.melee(R, m, a); m.mode = 1; m.modeUntil = R.time + 1.3; },
  leap(R, m, a) {
    const d = Math.min(m.def.leapRange + 1, dist(m.x, m.y, a.tx, a.ty));
    m.dash = { dx: Math.cos(a.dir), dy: Math.sin(a.dir), left: d, speed: 17, land: true }; m.busyUntil = R.time + d / 17 + 0.3;
  },
  fuse(R, m) { explode(R, m, m.def.blast, 1); R.killMonster(m, null); },
  shoot(R, m, a) { shoot(R, m, a, m.def.proj, m.def.projSpd, m.type === 'witch' || m.type === 'chanter' ? { slow: 2, flags: HF.GLOAM } : m.type === 'eye' ? { homing: a.tg, turn: 1.5, ttl: 5, r: 0.55, flags: HF.GLOAM } : {}); },
  slam(R, m, a) { circleHit(R, m, a.tx, a.ty, m.def.slam, 1, { knock: 2.5, kx: a.tx, ky: a.ty }); },
  raise(R, m) {
    let c = null;
    R.forMonsters(m.x, m.y, 10, (o) => { if (!c && !o.raised && !o.rez && o.el < 2 && !o.def.boss && o.type !== 'bloat') c = o; }, true);
    if (c) {
      c.rez = true; c.removeAt = 0;
      const n = spawnMonster(R, c.type, c.lvl, c.x, c.y, 0, null, { raised: true });
      n.hp = n.mhp = Math.round(n.mhp * 0.6); n.target = m.target; n.awake = true; R.awake.push(n);
      R.emit(c.x, c.y, ['aoe', 'nova', r2(c.x), r2(c.y), 1.6, 0, 0.5, 0]);
    } else { // nothing to raise: mend the most wounded friend
      let w = null; R.forMonsters(m.x, m.y, 10, (o) => { if (o.hp < o.mhp && (!w || o.hp / o.mhp < w.hp / w.mhp)) w = o; });
      if (w) { const h = Math.round(w.mhp * 0.25); w.hp = Math.min(w.mhp, w.hp + h); w.ver++; R.emit(w.x, w.y, ['hit', w.id, h, HF.HEAL, m.id]); }
    }
  },
  nova(R, m, a) { circleHit(R, m, m.x, m.y, a.r, 0.9, { slow: 3, flags: HF.FROST }); },
  roar() {},
  // boss
  cleave(R, m, a) { R.forPlayers(m.x, m.y, 7.3, (p, d) => { if (d < 1.8 || Math.abs(angDiff(Math.atan2(p.y - m.y, p.x - m.x), a.dir)) < 1.0) R.hitPlayer(m, p, dmgOf(m, 1.5), { direct: true, knock: 2 }); }); },
  lance(R, m, a) {
    const ux = Math.cos(a.dir), uy = Math.sin(a.dir);
    R.forPlayers(m.x, m.y, 26, (p) => { const rx = p.x - m.x, ry = p.y - m.y, al = rx * ux + ry * uy, pe = Math.abs(rx * uy - ry * ux); if (al > 0 && al < 24 && pe < 1.6) R.hitPlayer(m, p, dmgOf(m, 1.8), { flags: HF.GLOAM }); });
  },
  meteor() {}, summon() {}, eclipse() {},
};

function explode(R, m, r, mult) {
  R.emit(m.x, m.y, ['aoe', 'blast', r2(m.x), r2(m.y), r2(r), 0, 0.4, 1]);
  circleHit(R, m, m.x, m.y, r, mult, { flags: HF.FIRE });
  R.forMonsters(m.x, m.y, r, (o) => { if (o !== m && !o.def.boss) R.hitMonster(null, o, o.mhp * 0.3 + 5, HF.FIRE, { dot: true }); });
}

export function onMonsterDeath(R, m, killer) {
  const t = R.time;
  if (m.type === 'bloat' && killer) { // dies bursting, after a beat
    R.emit(m.x, m.y, ['aoe', 'blast', r2(m.x), r2(m.y), r2(m.def.blast * 0.85), 0.5, 0.3, 1]);
    R.after(0.5, () => explode(R, m, m.def.blast * 0.85, 0.7));
  }
  if (m.affix && m.affix.molten) {
    R.emit(m.x, m.y, ['aoe', 'blast', r2(m.x), r2(m.y), 4, 1.2, 0.4, 1]);
    R.after(1.2, () => { R.emit(m.x, m.y, ['aoe', 'blast', r2(m.x), r2(m.y), 4, 0, 0.4, 1]); circleHit(R, m, m.x, m.y, 4, 2.2, { flags: HF.FIRE }); });
  }
  if (killer && m.burn && m.burn.until > t && m.burn.src && m.burn.src.tal && m.burn.src.tal.wildfire) {
    const b = m.burn; R.forMonsters(m.x, m.y, 4, (o) => R.applyDot(o, b.src, 'burn', b.dps, 3));
  }
  if (killer && killer.stats && killer.stats.u.gravecleaver) {
    R.emit(m.x, m.y, ['aoe', 'killburst', r2(m.x), r2(m.y), 3.2, 0, 0.4, 0]);
    const dmg = m.mhp * 0.25; R.forMonsters(m.x, m.y, 3.2, (o) => { if (o !== m) R.hitMonster(killer, o, dmg, 0, { dot: true }); });
  }
  if (m.def.boss) bossDied(R, m, killer);
}

function tickMonster(R, m, t) {
  // damage over time
  for (const kind of ['burn', 'bleed']) {
    const d = m[kind]; if (!d) continue;
    if (t >= d.next) { d.next += 0.5; R.hitMonster(d.src && !d.src.gone ? d.src : null, m, d.dps * 0.5, HF.DOT | (kind === 'burn' ? HF.FIRE : 0), { dot: true }); if (m.dead) return; }
    if (t >= d.until) m[kind] = null;
  }
  const stunned = m.stunUntil > t;
  if (!stunned) {
    if (m.def.boss) tickBoss(R, m, t);
    else {
      // target upkeep
      let tg = m.target;
      if (tg && (tg.dead || tg.gone || tg.safe || dist(tg.x, tg.y, m.x, m.y) > 36 || dist(m.x, m.y, m.hx, m.hy) > 55)) { tg = m.target = null; m.tauntUntil = 0; }
      if (!tg && (R.tickN + m.id) % 5 === 0) {
        const p = R.nearestPlayer(m.x, m.y, m.aggro);
        if (p && losClear(R.world, m.x, m.y, p.x, p.y)) { tg = m.target = p; wakeCamp(R, m, p); }
      }
      if (m.dash) {
        const going = dashStep(R.world, m, DT, Math.min(m.r, 0.45)); R.gridMove(m);
        if (!going) circleHit(R, m, m.x, m.y, 1.5, 1.3, { direct: true });
      } else if (m.atk) {
        if (t >= m.atk.at) { const a = m.atk; m.atk = null; m.busyUntil = t + 0.35; RESOLVE[a.key](R, m, a); if (m.dead) return; }
      } else if (t >= m.busyUntil) {
        if (tg) AI[m.def.ai](R, m, t, tg, dist(m.x, m.y, tg.x, tg.y));
        else if (dist(m.x, m.y, m.hx, m.hy) > 2.5) { walk(R, m, m.hx, m.hy, m.spd, t); if (m.hp < m.mhp) m.hp = Math.min(m.mhp, m.hp + m.mhp * 0.03); }
      }
      if (m.affix && tg) tickAffix(R, m, t);
    }
  }
  let st = 0;
  if (stunned) st |= ST.STUN;
  if (m.slowUntil > t) st |= ST.SLOW;
  if (m.rootUntil > t) st |= ST.ROOT;
  if (m.burn) st |= ST.BURN;
  if (m.phased) st |= ST.PHASED;
  if (m.markUntil > t) st |= ST.MARKED;
  if (m.wardUntil > t) st |= ST.WARDED;
  if (m.tauntUntil > t) st |= ST.TAUNT;
  if (m.invulnUntil > t) st |= ST.INVULN;
  if (m.enraged) st |= ST.ENRAGE;
  m.st = st;
  const sig = r2(m.x) + ',' + r2(m.y) + ',' + st + ',' + r2(m.f);
  if (sig !== m.sig) { m.sig = sig; m.ver++; }
}

function tickAffix(R, m, t) {
  if (t < m.nextAura) return;
  m.nextAura = t + 1;
  if (m.affix.warding && m.camp) { for (const o of m.camp.mobs) if (o !== m && !o.dead) o.wardUntil = t + 1.6; }
  if (m.affix.molten && (R.tickN % 40 < 20)) {
    R.addZone({ kind: 'molten', x: m.x, y: m.y, r: 1.8, dur: 4, tick: 0.5, hostile: true, onTick(z) { circleHit(R, m, z.x, z.y, z.r, 0.35, { flags: HF.FIRE | HF.DOT }); } });
  }
  if (m.affix.chilling && t >= m.nextSpecial && !m.atk) {
    m.nextSpecial = t + 6;
    R.emit(m.x, m.y, ['aoe', 'nova', r2(m.x), r2(m.y), 5.5, 0.9, 0.3, 1]);
    startAtk(R, m, t, 'nova', 0.9, m.x + Math.cos(m.f), m.y + Math.sin(m.f), { r: 5.5 });
  }
}

function meleeAI(R, m, t, tg, d) {
  if (d <= m.def.range + m.r * 0.5) { m.f = Math.atan2(tg.y - m.y, tg.x - m.x); if (t >= m.nextAtk) startAtk(R, m, t, 'melee', m.def.windup, tg.x, tg.y, { tg }); }
  else approach(R, m, tg, t);
}
function rangedAI(R, m, t, tg, d, special) {
  const keep = m.def.keep;
  if (special && special()) return;
  if (d < keep - 2.5 && t >= m.modeUntil) { // back away from the player, but not forever
    walk(R, m, m.x + (m.x - tg.x), m.y + (m.y - tg.y), m.spd, t);
    if (Math.random() < 0.02) m.modeUntil = t + 2.5;
  } else if (d > m.def.range || !losClear(R.world, m.x, m.y, tg.x, tg.y)) approach(R, m, tg, t, keep * 0.6);
  else { m.f = Math.atan2(tg.y - m.y, tg.x - m.x); if (t >= m.nextAtk) startAtk(R, m, t, 'shoot', m.def.windup, tg.x, tg.y, { tg }); }
}

const AI = {
  melee: meleeAI, swarm: meleeAI, knight: meleeAI,
  leaper(R, m, t, tg, d) {
    if (d > 3.5 && d < m.def.leapRange && t >= m.nextSpecial && losClear(R.world, m.x, m.y, tg.x, tg.y, 1)) {
      m.nextSpecial = t + m.def.leapCd + Math.random() * 2;
      R.emit(tg.x, tg.y, ['aoe', 'slam', r2(tg.x), r2(tg.y), 1.5, 0.45 + d / 17, 0.2, 1]);
      startAtk(R, m, t, 'leap', 0.45, tg.x, tg.y);
    } else meleeAI(R, m, t, tg, d);
  },
  swooper(R, m, t, tg, d) {
    if (m.mode === 1) { // peel away after a bite
      if (t >= m.modeUntil) m.mode = 0;
      else { const a = Math.atan2(m.y - tg.y, m.x - tg.x) + 0.9; walk(R, m, m.x + Math.cos(a) * 3, m.y + Math.sin(a) * 3, m.spd, t); return; }
    }
    if (d <= m.def.range + 0.4) { if (t >= m.nextAtk) startAtk(R, m, t, 'swoop', m.def.windup, tg.x, tg.y, { tg }); }
    else approach(R, m, tg, t, 0.6);
  },
  bomber(R, m, t, tg, d) {
    if (d <= m.def.range) {
      R.emit(m.x, m.y, ['aoe', 'blast', r2(m.x), r2(m.y), r2(m.def.blast), m.def.fuse, 0.3, 1]);
      startAtk(R, m, t, 'fuse', m.def.fuse, tg.x, tg.y);
    } else approach(R, m, tg, t, 0.5);
  },
  ranged: (R, m, t, tg, d) => rangedAI(R, m, t, tg, d),
  turret(R, m, t, tg, d) { m.f = Math.atan2(tg.y - m.y, tg.x - m.x); if (d <= m.def.range && t >= m.nextAtk && losClear(R.world, m.x, m.y, tg.x, tg.y)) startAtk(R, m, t, 'shoot', m.def.windup, tg.x, tg.y, { tg }); },
  shaman(R, m, t, tg, d) {
    rangedAI(R, m, t, tg, d, () => { if (t >= m.nextSpecial) { m.nextSpecial = t + m.def.raiseCd; startAtk(R, m, t, 'raise', 0.8, tg.x, tg.y); return true; } return false; });
  },
  chanter(R, m, t, tg, d) {
    if (t >= m.nextAura) {
      m.nextAura = t + 1;
      R.forMonsters(m.x, m.y, m.def.aura, (o) => { if (o !== m) { o.wardUntil = t + 1.6; } });
    }
    rangedAI(R, m, t, tg, d, () => { if (t >= m.nextSpecial) { m.nextSpecial = t + 4; startAtk(R, m, t, 'roar', 0.5, tg.x, tg.y); R.emit(m.x, m.y, ['aoe', 'rally', r2(m.x), r2(m.y), m.def.aura, 0, 0.6, 0]); return true; } return false; });
  },
  brute(R, m, t, tg, d) {
    if (d <= m.def.range + 1.2) {
      if (t >= m.nextAtk) {
        const a = Math.atan2(tg.y - m.y, tg.x - m.x), l = Math.min(d, 2.2), x = m.x + Math.cos(a) * l, y = m.y + Math.sin(a) * l;
        R.emit(x, y, ['aoe', 'slam', r2(x), r2(y), m.def.slam, m.def.windup, 0.3, 1]);
        startAtk(R, m, t, 'slam', m.def.windup, x, y);
      }
    } else approach(R, m, tg, t, 1.6);
  },
  wraith(R, m, t, tg, d) {
    if (m.phased) {
      const a = tg.f + Math.PI, x = tg.x + Math.cos(a) * 1.4, y = tg.y + Math.sin(a) * 1.4;
      walk(R, m, x, y, m.spd * 1.5, t);
      if (t >= m.phaseAt) { m.phased = false; m.phaseAt = t + 3.2; m.nextAtk = t + 0.5; m.ver++; R.emit(m.x, m.y, ['matk', m.id, 'appear', r2(m.f), r2(m.x), r2(m.y), 0.3]); }
    } else {
      if (t >= m.phaseAt && m.rootUntil <= t) { m.phased = true; m.phaseAt = t + m.def.phase; m.ver++; R.emit(m.x, m.y, ['matk', m.id, 'fade', r2(m.f), r2(m.x), r2(m.y), 0.3]); return; }
      meleeAI(R, m, t, tg, d);
    }
  },
};

// ---------------------------------------------------------------------------------- the boss
function arenaPlayers(R, alive = true) {
  const a = R.world.pois.arena, out = [];
  for (const p of R.players.values()) if ((!alive || !p.dead) && dist(p.x, p.y, a.x, a.y) < a.r + 3) out.push(p);
  return out;
}
function setBraziers(R, lit) { R.braziers.forEach((b, i) => { const s = lit === -1 || i === lit ? 1 : 0; if (b.s !== s) { b.s = s; b.ver++; } }); }

export function startEclipse(R, m, dur = 6.5) {
  const t = R.time, a = R.world.pois.arena;
  const lit = Math.floor(Math.random() * 4), b = R.braziers[lit];
  m.eclipse = { until: t + dur, lit }; m.invulnUntil = t + dur; m.atk = null; m.dash = null; m.busyUntil = t + dur + 0.8; m.ver++;
  setBraziers(R, lit);
  R.emitAll(['boss', 'eclipse', dur, lit]);
  R.emit(m.x, m.y, ['matk', m.id, 'eclipse', r2(m.f), r2(m.x), r2(m.y), dur]);
  R.emit(a.x, a.y, ['aoe', 'eclipse', a.x, a.y, a.r, dur, 0.6, 1]);
  R.emit(b.x, b.y, ['aoe', 'safe', b.x, b.y, 5.5, 0, dur, 0]);
  for (const p of arenaPlayers(R)) p.send(['sys', 'The light is dying — run to the brazier that still burns!', 'boss']);
}
function endEclipse(R, m) {
  const b = R.braziers[m.eclipse.lit]; m.eclipse = null;
  for (const p of arenaPlayers(R)) if (dist(p.x, p.y, b.x, b.y) > 6.2) R.hitPlayer(m, p, p.stats.hp * (R.film ? 0.3 : 0.8), { pure: true, flags: HF.GLOAM });
  setBraziers(R, -1);
  R.emitAll(['boss', 'eclipse_end']);
}
function bossPhase(R, m, n) {
  m.phase = n; m.ver++;
  R.emitAll(['boss', 'phase', n]);
  R.emit(m.x, m.y, ['matk', m.id, 'roar', r2(m.f), r2(m.x), r2(m.y), 0.8]);
  if (n === 3) { m.enraged = true; m.atkCd = 1.5; m.spd = 4.4; }
}
function bossReset(R, m) {
  const b = R.world.pois.bossSpawn;
  if (m.eclipse) { m.eclipse = null; setBraziers(R, -1); R.emitAll(['boss', 'eclipse_end']); }
  m.phase = 0; m.hp = m.mhp = m.baseHp || m.mhp; m.enraged = false; m.atkCd = m.def.atkCd; m.spd = m.def.spd; m.target = null; m.atk = null; m.dmgBy.clear(); m.ecl = 0;
  R.gridRemove(m); m.x = b.x; m.y = b.y; R.gridAdd(m); m.ver++;
  R.emitAll(['boss', 'reset']);
  for (const o of R.monsters.values()) if (o.bossAdd && !o.dead) { o.dead = true; o.removeAt = 0; o.ver++; }
}
function bossDied(R, m, killer) {
  if (m.eclipse) { m.eclipse = null; setBraziers(R, -1); R.emitAll(['boss', 'eclipse_end']); }
  R.emitAll(['boss', 'dead']);
  const names = arenaPlayers(R, false).map((p) => p.name);
  R.sys(`Oruun, the Sun-Eater has fallen to ${names.slice(0, 6).join(', ') || 'no one'}. For a moment, there is dawn.`, 'boss');
  for (const o of R.monsters.values()) if (o.bossAdd && !o.dead) R.killMonster(o, null);
  for (const p of arenaPlayers(R, false)) if (p.dead) p.revived(0.5);
}

function tickBoss(R, m, t) {
  const ps = arenaPlayers(R);
  if (m.phase === 0) {
    const p = R.nearestPlayer(m.x, m.y, 13.5);
    if (!p) { m.noP = 0; return; }
    m.baseHp = m.baseHp || m.mhp;
    m.mhp = Math.round(m.baseHp * (1 + 0.55 * (ps.length - 1))); m.hp = m.mhp; m.target = p; m.ecl = 0; m.nextAtk = t + 1.5; m.nextSpecial = t + 5;
    bossPhase(R, m, 1);
    R.emitAll(['say', m.id, 'I ate your sun. I will eat your little fire.']);
    return;
  }
  if (!ps.length) { m.noP = (m.noP || 0) + DT; if (m.noP > 6) bossReset(R, m); return; }
  m.noP = 0;
  if (m.eclipse) { if (t >= m.eclipse.until) endEclipse(R, m); return; }
  const frac = m.hp / m.mhp;
  if (!R.film) {
    if (m.ecl === 0 && frac < 0.66) { m.ecl = 1; bossPhase(R, m, 2); startEclipse(R, m); return; }
    if (m.ecl === 1 && frac < 0.33) { m.ecl = 2; bossPhase(R, m, 3); startEclipse(R, m); return; }
  }
  if (m.atk) { if (t >= m.atk.at) { const a = m.atk; m.atk = null; m.busyUntil = t + 0.5; RESOLVE[a.key](R, m, a); } return; }
  if (t < m.busyUntil) return;
  let tg = m.target;
  if (!tg || tg.dead || tg.gone || !ps.includes(tg) || Math.random() < 0.004) tg = m.target = pick(ps);
  const d = dist(m.x, m.y, tg.x, tg.y);
  if (t >= m.nextSpecial) {
    m.nextSpecial = t + (m.phase >= 3 ? 4.5 : 6.5);
    const opts = m.phase >= 2 ? ['lance', 'meteor', 'summon', 'meteor'] : ['lance', 'lance', 'meteor'];
    if (m.phase >= 3) opts.push('nova', 'nova');
    const k = pick(opts);
    if (k === 'lance') {
      const v = pick(ps), dir = Math.atan2(v.y - m.y, v.x - m.x);
      R.emit(m.x, m.y, ['line', 'bosslance', r2(m.x), r2(m.y), r2(m.x + Math.cos(dir) * 24), r2(m.y + Math.sin(dir) * 24), 3, 1.1, 1]);
      startAtk(R, m, t, 'lance', 1.1, v.x, v.y);
    } else if (k === 'meteor') {
      startAtk(R, m, t, 'meteor', 0.6, tg.x, tg.y);
      const n = Math.min(8, ps.length + 2 + (m.phase >= 3 ? 2 : 0));
      for (let i = 0; i < n; i++) {
        const v = ps[i % ps.length], x = v.x + (i < ps.length ? 0 : (Math.random() - 0.5) * 9), y = v.y + (i < ps.length ? 0 : (Math.random() - 0.5) * 9), delay = 1.3 + i * 0.12;
        R.emit(x, y, ['aoe', 'meteor', r2(x), r2(y), 3, delay, 0.4, 1]);
        R.after(delay, () => { if (!m.dead) circleHit(R, m, x, y, 3, 1.5, { flags: HF.FIRE }); });
      }
    } else if (k === 'summon') {
      startAtk(R, m, t, 'summon', 0.8, tg.x, tg.y);
      const live = [...R.monsters.values()].filter((o) => o.bossAdd && !o.dead).length;
      for (let i = 0; i < Math.min(3, 6 - live); i++) {
        const a = Math.random() * 6.28, o = spawnMonster(R, i === 0 ? 'wraith' : 'husk', 12, m.x + Math.cos(a) * 5, m.y + Math.sin(a) * 5, 0, null, { bossAdd: true, raised: true });
        o.target = pick(ps); o.awake = true; R.awake.push(o);
      }
    } else {
      R.emit(m.x, m.y, ['aoe', 'nova', r2(m.x), r2(m.y), 8, 1.0, 0.3, 1]);
      startAtk(R, m, t, 'nova', 1.0, tg.x, tg.y, { r: 8 });
    }
    return;
  }
  if (d <= 5.2) {
    if (t >= m.nextAtk) {
      const dir = Math.atan2(tg.y - m.y, tg.x - m.x);
      R.emit(m.x, m.y, ['cone', 'bosscleave', r2(m.x), r2(m.y), r2(dir), 2.0, 7, 0.9, 1]);
      startAtk(R, m, t, 'cleave', 0.9, tg.x, tg.y);
    } else m.f = Math.atan2(tg.y - m.y, tg.x - m.x);
  } else walk(R, m, tg.x, tg.y, m.spd, t);
}
