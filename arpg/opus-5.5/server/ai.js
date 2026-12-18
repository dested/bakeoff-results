// Monster behaviours. Each monster type needs a different answer from the player.
import { rnd } from '../shared/rng.js';

const TAU = Math.PI * 2;
const fx1 = v => Math.round(v * 10) / 10;

function angTo(a, b) { return Math.atan2(b.y - a.y, b.x - a.x); }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function speedOf(z, m) {
  let s = m.speed;
  if (m.slowUntil > z.now()) s *= 1 - m.slowAmt;
  return s;
}

function moveToward(z, m, tx, ty, dt, speedMul = 1) {
  const now = z.now();
  if (m.rootUntil > now) return false;
  const sp = speedOf(z, m) * speedMul;
  let gx = tx, gy = ty;
  const d = Math.hypot(tx - m.x, ty - m.y);
  if (d < 0.05) return false;
  if (!z.grid.los(m.x, m.y, tx, ty, Math.min(0.45, m.r * 0.8))) {
    if (!m.path || now > m.pathT || !m.path.length) {
      m.path = z.grid.findPath(m.x, m.y, tx, ty, 1500, Math.min(0.45, m.r * 0.8)) || [];
      m.pathT = now + 0.8 + rnd.next() * 0.4;
    }
    while (m.path.length && Math.hypot(m.path[0][0] - m.x, m.path[0][1] - m.y) < 0.4) m.path.shift();
    if (m.path.length) { gx = m.path[0][0]; gy = m.path[0][1]; }
  } else m.path = null;
  const dd = Math.hypot(gx - m.x, gy - m.y) || 1;
  const step = Math.min(dd, sp * dt);
  const ox = m.x, oy = m.y;
  [m.x, m.y] = z.grid.moveCircle(m.x, m.y, (gx - m.x) / dd * step, (gy - m.y) / dd * step, Math.min(0.45, m.r * 0.8));
  if (Math.abs(m.x - ox) + Math.abs(m.y - oy) > 0.001) m.facing = Math.atan2(m.y - oy, m.x - ox);
  return true;
}

function moveAway(z, m, from, dt, mul = 1) {
  const a = Math.atan2(m.y - from.y, m.x - from.x) + Math.sin(z.now() * 1.3 + m.id) * 0.6;
  const tx = m.x + Math.cos(a) * 3, ty = m.y + Math.sin(a) * 3;
  const ox = m.x, oy = m.y;
  if (m.rootUntil > z.now()) return;
  [m.x, m.y] = z.grid.moveCircle(m.x, m.y, Math.cos(a) * speedOf(z, m) * mul * dt, Math.sin(a) * speedOf(z, m) * mul * dt, Math.min(0.45, m.r * 0.8));
  if (Math.abs(m.x - ox) + Math.abs(m.y - oy) < 0.01 * dt) moveToward(z, m, tx, ty, dt, mul);
}

// emit a cast (animation) event for monsters
function cast(z, m, anim, dur, extra = []) { z.emit(m.x, m.y, ['mcast', m.id, anim, +dur.toFixed(2), ...extra]); }
function tele(z, shape, x, y, r, a, b, dur) { z.emit(x, y, ['tele', shape, fx1(x), fx1(y), +r.toFixed(2), +(a || 0).toFixed(3), +(b || 0).toFixed(3), +dur.toFixed(2)]); }
function snd(z, name, x, y) { z.emit(x, y, ['snd', name, fx1(x), fx1(y)]); }

function atkCd(m, base) { return base * (m.mods && m.mods.includes('swift') ? 0.7 : 1); }

function validTarget(z, m, t) { return t && !t.dead && t.zone === z && !t.inTown && dist(m, t) < 28; }

function acquire(z, m) {
  const now = z.now();
  if (m.tauntUntil > now && validTarget(z, m, m.target)) return m.target;
  if (!validTarget(z, m, m.target)) m.target = null;
  if (!m.target) {
    const r = m.leader ? 12 : m.def.ai === 'leaper' ? 7 : 10;
    const p = z.nearestPlayer(m.x, m.y, r, true);
    if (p) {
      m.target = p;
      if (m.state === 'idle' || m.state === 'dormant') { snd(z, m.def.atk ? m.def.atk.sfx : 'husk_aggro', m.x, m.y); }
      if (m.pack) for (const o of m.pack.members) if (!o.dead && !o.target && dist(o, m) < 14) o.target = p;
    }
  } else if (rnd.chance(0.01)) {
    // occasionally switch to a closer target
    const p = z.nearestPlayer(m.x, m.y, dist(m, m.target) - 3, true);
    if (p) m.target = p;
  }
  return m.target;
}

function leash(z, m, dt) {
  if (m.boss) return false;
  if (Math.hypot(m.x - m.home.x, m.y - m.home.y) > 34) { m.target = null; m.returning = true; }
  if (m.returning) {
    moveToward(z, m, m.home.x, m.home.y, dt, 1.4);
    m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.2 * dt);
    if (Math.hypot(m.x - m.home.x, m.y - m.home.y) < 2) m.returning = false;
    return true;
  }
  return false;
}

function wander(z, m, dt) {
  const now = z.now();
  if (m.def.speed === 0) return;
  if (now > m.wanderAt) {
    m.wanderAt = now + rnd.range(3, 7);
    const a = rnd.range(0, TAU), d = rnd.range(0.5, 3.5);
    m.wx = m.home.x + Math.cos(a) * d; m.wy = m.home.y + Math.sin(a) * d;
  }
  if (m.wx !== undefined && Math.hypot(m.wx - m.x, m.wy - m.y) > 0.3) moveToward(z, m, m.wx, m.wy, dt, 0.35);
}

// basic melee: windup then hit if still in reach & in front
function meleeAttack(z, m, t, opts = {}) {
  const now = z.now();
  const A = m.def.atk;
  const wind = A.windup * (m.mods.includes('swift') ? 0.75 : 1);
  m.facing = angTo(m, t);
  cast(z, m, opts.anim || 'attack', wind + 0.2);
  m.act = { at: now + wind, fn: () => {
    if (!validTarget(z, m, t)) return;
    const d = dist(m, t);
    let da = angTo(m, t) - m.facing; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (d <= A.range + m.r + 0.5 && Math.abs(da) < 1.6) {
      z.emit(m.x, m.y, ['fx', A.fx, fx1(t.x), fx1(t.y), 1, +m.facing.toFixed(2)]);
      z.hitPlayer(t, m.dmg * (opts.mul || 1) * m.atkMul, A.dmgType || 'phys', m);
      if (A.slow) { t.slowUntil = now + 2.5; t.slowAmt = Math.max(t.slowAmt || 0, A.slow); }
    }
  } };
  m.cdAtk = now + atkCd(m, A.cd);
}

function rangedAttack(z, m, t) {
  const now = z.now();
  const A = m.def.atk;
  m.facing = angTo(m, t);
  cast(z, m, 'shoot', A.windup + 0.2);
  m.act = { at: now + A.windup, fn: () => {
    if (!validTarget(z, m, t)) return;
    // lead the target slightly
    const lead = dist(m, t) / A.projSpeed * 0.5;
    const tx = t.x + (t.vx || 0) * lead, ty = t.y + (t.vy || 0) * lead;
    const a = Math.atan2(ty - m.y, tx - m.x);
    const dmg = m.dmg * m.atkMul;
    const homing = A.proj === 'wisporb' ? t : null;
    z.addProj({ team: 'm', kind: A.proj, x: m.x + Math.cos(a) * 0.6, y: m.y + Math.sin(a) * 0.6, a, speed: A.projSpeed, max: A.range + 4, homing, turn: 1.6, rad: A.proj === 'wisporb' ? 0.45 : 0.3,
      onHit: (p) => { z.hitPlayer(p, dmg, A.dmgType || (A.proj === 'hex' || A.proj === 'wisporb' ? 'gloom' : 'fire'), m); if (A.slow) { p.slowUntil = z.now() + 3; p.slowAmt = Math.max(p.slowAmt || 0, A.slow); } } });
    snd(z, A.proj === 'firebolt' ? 'firebolt' : A.proj === 'hex' ? 'hex' : 'wisp_whisper', m.x, m.y);
  } };
  m.cdAtk = now + atkCd(m, A.cd);
}

const behaviours = {
  melee(z, m, t, dt) {
    const d = dist(m, t);
    if (d > m.def.atk.range + m.r + 0.1) moveToward(z, m, t.x, t.y, dt);
    else if (z.now() > m.cdAtk) meleeAttack(z, m, t);
    else m.facing = angTo(m, t);
  },
  swarm(z, m, t, dt) {
    const now = z.now();
    const d = dist(m, t);
    if (d > m.def.atk.range + m.r || now < m.cdAtk) {
      // orbit erratically
      const off = Math.sin(now * 2.3 + m.id * 1.7) * 1.4;
      const orbit = now < m.cdAtk ? 2.2 : 0.5;
      const a = angTo(t, m) + off * 0.6;
      moveToward(z, m, t.x + Math.cos(a) * orbit, t.y + Math.sin(a) * orbit, dt);
    } else meleeAttack(z, m, t);
  },
  leaper(z, m, t, dt) {
    const now = z.now();
    const L = m.def.leap;
    const d = dist(m, t);
    if (m.state === 'dormant') { m.state = 'idle'; m.cdSp = now + rnd.range(0.2, 2.8); }
    const packLeaping = m.pack && m.pack.leapAt && now - m.pack.leapAt < 1.6;
    if (now > m.cdSp && !packLeaping && d > 3 && d < L.range && z.grid.los(m.x, m.y, t.x, t.y)) {
      if (m.pack) m.pack.leapAt = now;
      const tx = t.x, ty = t.y;
      m.facing = angTo(m, t);
      tele(z, 'circle', tx, ty, L.radius, 0, 0, L.windup);
      cast(z, m, 'leap', L.windup + 0.1, [fx1(tx), fx1(ty)]);
      snd(z, 'strawman_laugh', m.x, m.y);
      m.act = { at: now + L.windup, fn: () => {
        const [lx, ly] = z.grid.castFree(m.x, m.y, tx, ty, m.r);
        m.x = lx; m.y = ly;
        z.emit(lx, ly, ['fx', 'm_leap_land', fx1(lx), fx1(ly), L.radius]);
        for (const p of z.playersInCircle(lx, ly, L.radius)) z.hitPlayer(p, m.dmg * 1.3 * m.atkMul, 'phys', m);
      } };
      m.cdSp = now + L.cd; m.cdAtk = now + L.windup + 0.6;
      return;
    }
    behaviours.melee(z, m, t, dt);
  },
  brute(z, m, t, dt) {
    const now = z.now();
    const S = m.def.sweep;
    const d = dist(m, t);
    if (now > m.cdSp && d < S.range - 0.5) {
      m.facing = angTo(m, t);
      tele(z, 'cone', m.x, m.y, S.range, m.facing, S.arc, S.windup);
      cast(z, m, 'special', S.windup + 0.3);
      snd(z, 'harvester_sweep', m.x, m.y);
      const a = m.facing, x = m.x, y = m.y;
      m.act = { at: now + S.windup, fn: () => {
        z.emit(x, y, ['fx', 'm_sweep', fx1(x), fx1(y), S.range, +a.toFixed(2)]);
        for (const p of z.playersInCone(x, y, a, S.arc, S.range)) z.hitPlayer(p, m.dmg * 2.0 * m.atkMul, 'phys', m);
      } };
      m.cdSp = now + atkCd(m, S.cd); m.cdAtk = now + S.windup + 0.8;
      return;
    }
    behaviours.melee(z, m, t, dt);
  },
  bloater(z, m, t, dt) { behaviours.melee(z, m, t, dt); },
  wisp(z, m, t, dt) {
    const now = z.now();
    const d = dist(m, t);
    if (d < 3.5 && now > m.cdSp) {
      // blink away
      for (let k = 0; k < 8; k++) {
        const a = angTo(t, m) + rnd.range(-1.2, 1.2);
        const nx = t.x + Math.cos(a) * rnd.range(6, 8), ny = t.y + Math.sin(a) * rnd.range(6, 8);
        if (z.grid.free(nx, ny, m.r) && z.grid.los(t.x, t.y, nx, ny)) {
          z.emit(m.x, m.y, ['fx', 'm_blink', fx1(m.x), fx1(m.y)]);
          m.x = nx; m.y = ny; m.blinked = now;
          z.emit(m.x, m.y, ['fx', 'm_blink', fx1(m.x), fx1(m.y)]);
          z.emit(m.x, m.y, ['tp', m.id]);
          break;
        }
      }
      m.cdSp = now + 4;
      m.cdAtk = Math.max(m.cdAtk, now + 0.6);
      return;
    }
    if (d > m.def.atk.range - 1 || !z.grid.los(m.x, m.y, t.x, t.y)) moveToward(z, m, t.x, t.y, dt);
    else if (now > m.cdAtk) rangedAttack(z, m, t);
    else { // drift sideways
      const a = angTo(t, m) + 1.2 * Math.sin(now + m.id);
      moveToward(z, m, t.x + Math.cos(a) * 7, t.y + Math.sin(a) * 7, dt, 0.5);
    }
  },
  healer(z, m, t, dt) {
    const now = z.now();
    const H = m.def.heal;
    if (now > m.cdSp && m.pack) {
      let worst = null;
      for (const o of m.pack.members) if (!o.dead && o.hp < o.maxHp * 0.7 && dist(o, m) < H.range && (!worst || o.hp / o.maxHp < worst.hp / worst.maxHp)) worst = o;
      if (worst) {
        m.facing = angTo(m, worst);
        cast(z, m, 'cast', 0.8);
        snd(z, 'hag_cackle', m.x, m.y);
        m.act = { at: now + 0.6, fn: () => {
          if (worst.dead) return;
          worst.hp = Math.min(worst.maxHp, worst.hp + worst.maxHp * H.amount);
          z.emit(m.x, m.y, ['fx', 'm_heal', fx1(m.x), fx1(m.y), 0, 0, fx1(worst.x), fx1(worst.y)]);
          z.emit(worst.x, worst.y, ['heal', worst.id, Math.round(worst.maxHp * H.amount)]);
        } };
        m.cdSp = now + H.cd; m.cdAtk = Math.max(m.cdAtk, now + 1);
        return;
      }
    }
    const d = dist(m, t);
    if (d < 4) moveAway(z, m, t, dt);
    else if (d > m.def.atk.range - 1 || !z.grid.los(m.x, m.y, t.x, t.y)) moveToward(z, m, t.x, t.y, dt);
    else if (now > m.cdAtk) rangedAttack(z, m, t);
    else m.facing = angTo(m, t);
  },
  burrower(z, m, t, dt) {
    const now = z.now();
    const E = m.def.emerge;
    if (m.state === 'burrowed') {
      m.hidden = true;
      const d = dist(m, t);
      if (d > 1.0) moveToward(z, m, t.x, t.y, dt, 1.5);
      if (d < 2.5 && now > m.cdSp) {
        const tx = t.x, ty = t.y;
        tele(z, 'circle', tx, ty, E.radius, 0, 0, E.windup);
        snd(z, 'lurker_burrow', tx, ty);
        m.state = 'emerging';
        m.act = { at: now + E.windup, fn: () => {
          const [lx, ly] = z.grid.nearestFree(tx, ty, m.r);
          m.x = lx; m.y = ly; m.hidden = false; m.state = 'up'; m.st = z.now() + 5;
          z.emit(lx, ly, ['fx', 'm_emerge', fx1(lx), fx1(ly), E.radius]);
          z.emit(lx, ly, ['tp', m.id]);
          cast(z, m, 'spawn', 0.5);
          snd(z, 'lurker_emerge', lx, ly);
          for (const p of z.playersInCircle(lx, ly, E.radius)) { z.hitPlayer(p, m.dmg * 1.5 * m.atkMul, 'phys', m); p.stunUntil = Math.max(p.stunUntil, z.now() + 0.5); }
        } };
        m.cdSp = now + E.cd;
      }
      return;
    }
    if (m.state === 'emerging') return;
    if (m.state === 'up' && now > m.st && dist(m, t) > 3) {
      m.state = 'burrowed'; m.hidden = true; cast(z, m, 'special', 0.6);
      z.emit(m.x, m.y, ['fx', 'm_burrow', fx1(m.x), fx1(m.y)]);
      m.cdSp = now + 2.5;
      return;
    }
    if (m.state !== 'up') { m.state = 'up'; m.st = now + 5; }
    behaviours.melee(z, m, t, dt);
  },
  ranged(z, m, t, dt) {
    const now = z.now();
    const d = dist(m, t);
    if (d < 4.5 && !(m.fleeT > now + 5)) { moveAway(z, m, t, dt, 1.1); if (!m.fleeT || m.fleeT < now) m.fleeT = now + 2.5; return; }
    if (d > m.def.atk.range - 0.5 || !z.grid.los(m.x, m.y, t.x, t.y)) moveToward(z, m, t.x, t.y, dt);
    else if (now > m.cdAtk) rangedAttack(z, m, t);
    else m.facing = angTo(m, t);
  },
  charger(z, m, t, dt) {
    const now = z.now();
    const C = m.def.charge;
    const d = dist(m, t);
    if (m.state === 'charging') {
      const step = C.speed * dt;
      const [nx, ny] = z.grid.moveCircle(m.x, m.y, Math.cos(m.ca) * step, Math.sin(m.ca) * step, m.r * 0.8);
      const moved = Math.hypot(nx - m.x, ny - m.y);
      m.x = nx; m.y = ny; m.cdist -= moved;
      for (const p of z.playersInCircle(m.x, m.y, m.r + 0.5)) {
        if (m.chit.has(p.id)) continue;
        m.chit.add(p.id);
        z.hitPlayer(p, m.dmg * 1.8 * m.atkMul, 'phys', m);
        if (!p.dead) z.knockPlayer(p, m.x, m.y, 3);
      }
      if (moved < step * 0.4) { // hit a wall
        m.state = 'idle'; m.stunUntil = now + 1.6; z.emit(m.x, m.y, ['fx', 'm_smash', fx1(m.x), fx1(m.y), 2]); snd(z, 'golem_smash', m.x, m.y);
      } else if (m.cdist <= 0) m.state = 'idle';
      return;
    }
    if (now > m.cdSp && d > 4 && d < C.range && z.grid.los(m.x, m.y, t.x, t.y, 0.5)) {
      m.facing = angTo(m, t);
      const len = Math.min(C.range + 2, d + 3);
      tele(z, 'line', m.x, m.y, len, m.facing, C.width, C.windup);
      cast(z, m, 'special', C.windup + 0.4);
      snd(z, 'golem_charge', m.x, m.y);
      const a = m.facing;
      m.act = { at: now + C.windup, fn: () => { m.state = 'charging'; m.ca = a; m.cdist = len; m.chit = new Set(); z.emit(m.x, m.y, ['fx', 'm_charge', fx1(m.x), fx1(m.y), 0, +a.toFixed(2), fx1(m.x + Math.cos(a) * len), fx1(m.y + Math.sin(a) * len)]); } };
      m.cdSp = now + C.cd;
      return;
    }
    const A = m.def.atk;
    if (d > A.range + m.r) moveToward(z, m, t.x, t.y, dt);
    else if (now > m.cdAtk) {
      m.facing = angTo(m, t);
      tele(z, 'circle', m.x + Math.cos(m.facing) * 1.6, m.y + Math.sin(m.facing) * 1.6, 1.9, 0, 0, A.windup);
      cast(z, m, 'slam', A.windup + 0.3);
      const x = m.x + Math.cos(m.facing) * 1.6, y = m.y + Math.sin(m.facing) * 1.6;
      m.act = { at: now + A.windup, fn: () => {
        z.emit(x, y, ['fx', 'm_smash', fx1(x), fx1(y), 1.9]); snd(z, 'golem_smash', x, y);
        for (const p of z.playersInCircle(x, y, 1.9)) z.hitPlayer(p, m.dmg * m.atkMul, 'phys', m);
      } };
      m.cdAtk = now + atkCd(m, A.cd);
    }
  },
  knight(z, m, t, dt) {
    // turns slowly toward target so flanking works
    const now = z.now();
    const want = angTo(m, t);
    let da = want - m.facing; da = Math.atan2(Math.sin(da), Math.cos(da));
    const turn = 2.2 * dt;
    const d = dist(m, t);
    if (d > m.def.atk.range + m.r) {
      const fx = m.facing;
      moveToward(z, m, t.x, t.y, dt);
      // keep slow-turning facing
      let d2 = m.facing - fx; d2 = Math.atan2(Math.sin(d2), Math.cos(d2));
      m.facing = fx + Math.max(-turn, Math.min(turn, d2));
    } else {
      m.facing += Math.max(-turn, Math.min(turn, da));
      if (now > m.cdAtk && Math.abs(da) < 0.8) {
        const A = m.def.atk;
        cast(z, m, 'attack2', A.windup + 0.2);
        m.act = { at: now + A.windup, fn: () => {
          if (!validTarget(z, m, t)) return;
          if (dist(m, t) <= A.range + m.r + 0.5) { z.emit(m.x, m.y, ['fx', 'm_shieldslam', fx1(t.x), fx1(t.y), 1, +m.facing.toFixed(2)]); z.hitPlayer(t, m.dmg * m.atkMul, 'phys', m); snd(z, 'knight_clang', m.x, m.y); }
        } };
        m.cdAtk = now + atkCd(m, A.cd);
      }
    }
  },
  spawner(z, m, t, dt) {
    const now = z.now();
    const S = m.def.spawn;
    if (now > m.cdSp) {
      m.cdSp = now + S.cd;
      m.spawned = (m.spawned || []).filter(o => !o.dead);
      if (m.spawned.length < S.max) {
        cast(z, m, 'special', 0.6);
        snd(z, 'cocoon_pulse', m.x, m.y);
        const a = rnd.range(0, TAU);
        const o = z.spawnMonster(S.kind, m.x + Math.cos(a), m.y + Math.sin(a), m.level, m.pack, false);
        if (o) { o.spawnedBy = m; o.target = t; m.spawned.push(o); z.emit(o.x, o.y, ['fx', 'm_spawn', fx1(o.x), fx1(o.y)]); }
      }
    }
  },
};

// ---------------- the Pale Matriarch ----------------
function bossAI(z, m, dt) {
  const now = z.now();
  const arena = z.map.arena;
  const players = [...z.players].filter(p => !p.dead && Math.hypot(p.x - arena.x, p.y - arena.y) < arena.r + 1);
  if (m.state === 'sleep') {
    if (m.wakeup || players.some(p => Math.hypot(p.x - m.x, p.y - m.y) < 13)) {
      m.wakeup = false;
      if (!players.length) return;
      m.state = 'fight'; m.phase = 1; m.phaseT = now; m.ver++;
      cast(z, m, 'special', 1.5);
      z.emit(m.x, m.y, ['fx', 'b_phase', fx1(m.x), fx1(m.y)]);
      snd(z, 'boss_screech', m.x, m.y);
      z.world.announceZone(z, 'The Pale Matriarch stirs. Keep the braziers lit!');
      m.cdAtk = now + 2; m.cdSp = now + 5; m.cdSummon = now + 10; m.cdEclipse = 0; m.cdSpiral = now + 8;
    }
    return;
  }
  // scale HP to the number of fighters
  const n = Math.max(1, players.length);
  const filmers = players.filter(p => p.film).length;
  const key = n * 100 + filmers;
  if (key !== m.scaledFor) {
    const frac = m.hp / m.maxHp;
    m.maxHp = Math.round(z.boss.baseHp * (1 + 0.75 * (n - 1)) * (filmers ? 1.75 : 1));
    m.hp = frac * m.maxHp;
    m.scaledFor = key;
  }
  if (!players.length) {
    // reset when everyone leaves or dies
    if (!m.emptySince) m.emptySince = now;
    if (now - m.emptySince > 8) {
      m.hp = m.maxHp; m.phase = 1; m.state = 'sleep'; m.x = z.boss.x; m.y = z.boss.y; m.untargetable = false; m.speed = m.def.speed; m.act = null; m.wakeup = false; m.ver++;
      z.emit(m.x, m.y, ['tp', m.id]);
      for (const o of z.objects.values()) if (o.kind === 'brazier') { o.lit = true; o.progress = 0; o.ver++; }
    }
    return;
  }
  m.emptySince = 0;
  // phase transitions
  const frac = m.hp / m.maxHp;
  if (m.phase === 1 && frac < 0.66) {
    m.phase = 2; m.phaseT = now; m.ver++;
    z.emit(m.x, m.y, ['fx', 'b_phase', fx1(m.x), fx1(m.y)]);
    snd(z, 'boss_phase', m.x, m.y);
    z.world.announceZone(z, 'The Matriarch drinks the light! Relight the braziers — stand by one to rekindle it.');
    m.cdEclipse = now + 1.5;
    m.act = null;
  } else if (m.phase === 2 && frac < 0.33) {
    m.phase = 3; m.phaseT = now; m.ver++;
    z.emit(m.x, m.y, ['fx', 'b_phase', fx1(m.x), fx1(m.y)]);
    snd(z, 'boss_phase', m.x, m.y);
    z.world.announceZone(z, 'The Matriarch is frenzied! Dust storms — keep moving!');
    m.speed = 3.8; m.cdSpiral = now + 2;
    m.act = null;
  }
  // gloom damage when braziers are out (phases 2+)
  if (m.phase >= 2 && (z.gloomTick || 0) < now) {
    z.gloomTick = now + 1;
    const lit = [...z.objects.values()].filter(o => o.kind === 'brazier' && o.lit);
    const dark = lit.length < 4;
    if (dark) for (const p of players) {
      const safe = lit.some(o => Math.hypot(o.x - p.x, o.y - p.y) < 5) || [...z.summons.values()].some(s => Math.hypot(s.x - p.x, s.y - p.y) < 4)
        || players.some(o => o.stats.talents.has('lightkeeper') && Math.hypot(o.x - p.x, o.y - p.y) < 4);
      if (!safe) { p.gloomStacks = (p.gloomStacks || 0) + 1; z.hitPlayer(p, p.stats.maxHp * (0.03 + 0.012 * Math.min(10, p.gloomStacks)), 'gloom', m, { dot: true, unavoidable: true }); }
      else p.gloomStacks = 0;
    }
  }
  // relighting braziers
  for (const o of z.objects.values()) {
    if (o.kind !== 'brazier' || o.lit) continue;
    const near = players.filter(p => Math.hypot(o.x - p.x, o.y - p.y) < 2.6).length;
    const prev = o.progress;
    if (near) o.progress = Math.min(1, o.progress + dt * (0.5 + 0.3 * (near - 1)));
    else o.progress = Math.max(0, o.progress - dt * 0.15);
    if (o.progress >= 1) { o.lit = true; o.progress = 0; o.ver++; z.emit(o.x, o.y, ['fx', 'brazier_light', fx1(o.x), fx1(o.y)]); snd(z, 'brazier_light', o.x, o.y); }
    else if (Math.floor(prev * 10) !== Math.floor(o.progress * 10)) o.ver++;
  }
  if (m.act) return;
  // eclipse
  if (m.phase >= 2 && now > m.cdEclipse) {
    m.cdEclipse = now + (m.phase === 3 ? 22 : 26);
    m.untargetable = true; m.ver++;
    cast(z, m, 'special', 2.4);
    z.emit(m.x, m.y, ['fx', 'b_eclipse', fx1(m.x), fx1(m.y)]);
    snd(z, 'boss_eclipse', m.x, m.y);
    m.act = { at: now + 2.2, fn: () => {
      m.untargetable = false; m.ver++;
      for (const o of z.objects.values()) if (o.kind === 'brazier') { o.lit = false; o.progress = 0; o.ver++; }
      // moths go for the braziers
      for (let i = 0; i < Math.min(6, 2 + n); i++) {
        const a = rnd.range(0, TAU);
        const o = z.spawnMonster('moth', m.x + Math.cos(a) * 3, m.y + Math.sin(a) * 3, m.level, null, false);
        if (o) { o.spawnedBy = m; o.target = rnd.pick(players); }
      }
    } };
    return;
  }
  const t = (m.target && !m.target.dead && players.includes(m.target)) ? m.target : players.reduce((b, p) => (!b || dist(p, m) < dist(b, m) ? p : b), null);
  m.target = t;
  const d = dist(m, t);
  // spiral (phase 3)
  if (m.phase === 3 && now > m.cdSpiral) {
    m.cdSpiral = now + 11;
    cast(z, m, 'special', 3.5);
    snd(z, 'boss_screech', m.x, m.y);
    const base = rnd.range(0, TAU);
    for (let k = 0; k < 14; k++) {
      z.after(0.4 + k * 0.22, () => {
        if (m.dead) return;
        for (let arm = 0; arm < 4; arm++) {
          const a = base + k * 0.32 + arm * TAU / 4;
          z.addProj({ team: 'm', kind: 'dust', x: m.x, y: m.y, a, speed: 7, max: 20, rad: 0.5, onHit: (p) => z.hitPlayer(p, m.dmg * 0.55, 'gloom', m) });
        }
      });
    }
    m.act = { at: now + 3.6, fn: () => {} };
    return;
  }
  if (now > m.cdSp) {
    const roll = rnd.next();
    if (roll < 0.34) {
      // wing buffet: cone knockback
      m.facing = angTo(m, t);
      tele(z, 'cone', m.x, m.y, 9, m.facing, 1.9, 1.1);
      cast(z, m, 'special', 1.4);
      const a = m.facing, x = m.x, y = m.y;
      m.act = { at: now + 1.1, fn: () => {
        z.emit(x, y, ['fx', 'b_buffet', fx1(x), fx1(y), 9, +a.toFixed(2)]); snd(z, 'boss_screech', x, y);
        for (const p of z.playersInCone(x, y, a, 1.9, 9)) { z.hitPlayer(p, m.dmg * 1.4, 'phys', m); if (!p.dead) z.knockPlayer(p, x, y, 5); }
      } };
    } else if (roll < 0.67) {
      // dust nova: ring — safe right next to her or far away
      tele(z, 'ring', m.x, m.y, 8, 0, 2.6, 1.4);
      cast(z, m, 'cast', 1.6);
      const x = m.x, y = m.y;
      m.act = { at: now + 1.4, fn: () => {
        z.emit(x, y, ['fx', 'b_dust', fx1(x), fx1(y), 8]); snd(z, 'boss_screech', x, y);
        for (const p of z.playersInCircle(x, y, 8)) if (Math.hypot(p.x - x, p.y - y) > 2.6) z.hitPlayer(p, m.dmg * 1.3, 'gloom', m);
      } };
    } else {
      // dive across the arena at a far target
      const far = players.reduce((b, p) => (!b || dist(p, m) > dist(b, m) ? p : b), null) || t;
      const a = angTo(m, far);
      const len = Math.min(24, dist(m, far) + 4);
      tele(z, 'line', m.x, m.y, len, a, 3.2, 1.2);
      cast(z, m, 'leap', 1.6, [fx1(m.x + Math.cos(a) * len), fx1(m.y + Math.sin(a) * len)]);
      m.act = { at: now + 1.2, fn: () => {
        const sx = m.x, sy = m.y;
        const [ex, ey] = z.grid.castFree(m.x, m.y, m.x + Math.cos(a) * len, m.y + Math.sin(a) * len, 1.2);
        z.emit(sx, sy, ['fx', 'b_dive', fx1(sx), fx1(sy), 0, +a.toFixed(2), fx1(ex), fx1(ey)]);
        snd(z, 'boss_screech', sx, sy);
        for (const p of z.playersInLine(sx, sy, a, Math.hypot(ex - sx, ey - sy), 3.2)) { z.hitPlayer(p, m.dmg * 1.6, 'phys', m); if (!p.dead) z.knockPlayer(p, ex, ey, 2); }
        m.x = ex; m.y = ey;
        z.emit(ex, ey, ['tp', m.id]);
      } };
    }
    m.cdSp = now + (m.phase === 3 ? 4.2 : 5.5);
    m.cdAtk = now + 1.8;
    return;
  }
  if (now > m.cdSummon) {
    m.cdSummon = now + 16;
    cast(z, m, 'cast', 1);
    for (let i = 0; i < 3 + n; i++) {
      const a = rnd.range(0, TAU);
      const o = z.spawnMonster('moth', m.x + Math.cos(a) * 3, m.y + Math.sin(a) * 3, m.level, null, false);
      if (o) { o.spawnedBy = m; o.target = rnd.pick(players); z.emit(o.x, o.y, ['fx', 'm_spawn', fx1(o.x), fx1(o.y)]); }
    }
    return;
  }
  // melee claws
  if (d > m.def.atk.range + 0.5) moveToward(z, m, t.x, t.y, dt);
  else if (now > m.cdAtk) {
    m.facing = angTo(m, t);
    cast(z, m, 'attack', 0.9);
    const x = m.x + Math.cos(m.facing) * 2.4, y = m.y + Math.sin(m.facing) * 2.4;
    m.act = { at: now + 0.6, fn: () => {
      z.emit(x, y, ['fx', 'm_claw', fx1(x), fx1(y), 2.2, +m.facing.toFixed(2)]);
      for (const p of z.playersInCircle(x, y, 2.2)) z.hitPlayer(p, m.dmg, 'phys', m);
    } };
    m.cdAtk = now + (m.phase === 3 ? 1.3 : 1.8);
  }
}

export function runAI(z, m, dt) {
  const now = z.now();
  if (m.act) {
    if (m.stunUntil > now && !m.boss) { m.act = null; return; }
    if (now >= m.act.at) { const a = m.act; m.act = null; a.fn(); }
    return;
  }
  if (m.stunUntil > now) return;
  if (m.boss) return bossAI(z, m, dt);
  if (m.def.ai === 'spawner') {
    const t = acquire(z, m);
    if (t) behaviours.spawner(z, m, t, dt);
    return;
  }
  if (leash(z, m, dt)) return;
  const t = acquire(z, m);
  if (!t && m.state === 'charging') m.state = 'idle';
  if (!t && m.surge) { if (Math.hypot(m.x - m.home.x, m.y - m.home.y) > 2.5) moveToward(z, m, m.home.x, m.home.y, dt); return; }
  if (!t) {
    if (m.state === 'dormant') return;
    if (m.state === 'burrowed') return;
    wander(z, m, dt);
    return;
  }
  m.returning = false;
  const b = behaviours[m.def.ai] || behaviours.melee;
  b(z, m, t, dt);
}
