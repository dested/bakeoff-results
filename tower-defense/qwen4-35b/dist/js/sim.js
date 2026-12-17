// SPORELIGHT simulation core. Pure + deterministic: no DOM, no Math.random,
// no Date. All randomness flows from the seeded PRNG. Used by the browser game,
// by window.__td.play(), and by the Node balance harness.

import {
  PATH, SPOTS, HEART, TOWERS, ENEMIES, WAVES,
  START_GOLD, START_LIVES, FINAL_WAVE, FIRST_PREP, PREP_TIME, SELL_RATIO,
  waveHpMul, waveBountyMul, waveSpeedMul, waveBonus, mulberry32,
} from './data.js';

const DT = 1 / 60;
const MAX_EVENTS = 600;

// ---------------------------------------------------------------- helpers
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

export function spotAt(g, x, y, tol = 34) {
  let best = -1, bd = tol;
  for (let i = 0; i < SPOTS.length; i++) {
    const d = dist(x, y, SPOTS[i].x, SPOTS[i].y);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

export function towerAt(g, x, y, tol = 30) {
  for (const t of g.towers) if (dist(x, y, t.x, t.y) < tol) return t;
  return null;
}

export function spotTaken(g, i) { return g.towers.some(t => t.spot === i); }

export function sellValue(t) { return Math.floor(t.invested * SELL_RATIO); }

export function waveComp(n) {
  const script = WAVES[n - 1] || [];
  const m = new Map();
  for (const g of script) m.set(g.type, (m.get(g.type) || 0) + g.count);
  return [...m.entries()].map(([type, count]) => ({ type, count }));
}

function ev(g, kind, data) {
  g.events.push({ kind, ...data });
  if (g.events.length > MAX_EVENTS) g.events.splice(0, 200);
}

// ---------------------------------------------------------------- game
export function createGame(seed) {
  return {
    seed, rng: mulberry32(seed),
    time: 0, gold: START_GOLD, lives: START_LIVES,
    wave: 0, phase: 'prep', prepT: FIRST_PREP,
    enemies: [], towers: [], projectiles: [], puddles: [],
    queue: [], waveT: 0, nextId: 1,
    stats: { kills: 0, leaks: 0, goldEarned: 0, built: 0 },
    events: [],
    autoOrders: null,   // optional [{wave,...}] applied live at wave starts (film mode)
    orderSkips: 0,
  };
}

// ---------------------------------------------------------------- commands
export function cmdBuild(g, typeId, spotIdx) {
  const def = TOWERS[typeId];
  if (!def) return { ok: false, reason: 'unknown tower' };
  if (spotIdx < 0 || spotIdx >= SPOTS.length) return { ok: false, reason: 'bad spot' };
  if (spotTaken(g, spotIdx)) return { ok: false, reason: 'spot taken' };
  if (g.gold < def.cost) return { ok: false, reason: 'not enough gold' };
  const s = SPOTS[spotIdx];
  const t = {
    id: g.nextId++, type: typeId, def, x: s.x, y: s.y, spot: spotIdx,
    owned: [], cd: 0, angle: 0, stunned: 0, invested: def.cost,
    buffDmg: 0, buffRate: 0, timer: 0, target: null, kills: 0, dmgDone: 0,
  };
  g.towers.push(t);
  g.gold -= def.cost;
  g.stats.built++;
  recomputeBuffs(g);
  ev(g, 'build', { x: s.x, y: s.y, type: typeId });
  return { ok: true, tower: t };
}

export function cmdUpgrade(g, tower, upgId) {
  if (!tower || tower.owned.includes(upgId)) return { ok: false, reason: 'already owned' };
  const upg = tower.def.upgrades.find(u => u.id === upgId);
  if (!upg) return { ok: false, reason: 'unknown upgrade' };
  if (g.gold < upg.cost) return { ok: false, reason: 'not enough gold' };
  tower.owned.push(upgId);
  tower.invested += upg.cost;
  g.gold -= upg.cost;
  applyUpgradeStats(tower);
  recomputeBuffs(g);
  ev(g, 'upgrade', { x: tower.x, y: tower.y, type: tower.type, upg: upgId });
  return { ok: true };
}

export function cmdSell(g, tower) {
  if (!tower) return { ok: false, reason: 'no tower' };
  const v = sellValue(tower);
  g.gold += v;
  g.towers = g.towers.filter(t => t !== tower);
  recomputeBuffs(g);
  ev(g, 'sell', { x: tower.x, y: tower.y, value: v });
  return { ok: true, value: v };
}

export function cmdEarly(g) {
  if (g.phase !== 'prep') return { ok: false };
  const bonus = Math.floor(g.prepT * 2);
  g.gold += bonus;
  startWave(g);
  return { ok: true, bonus };
}

// Upgrades that change stats (most changes are read live in fire logic).
function applyUpgradeStats(t) {
  const d = t.def;
  if (t.type === 'frost' && t.owned.includes('whiteout')) { /* aura handled in update */ }
  if (t.type === 'hive' && t.owned.includes('jelly')) {
    t.rateMul = 3.2 / d.rate; t.rangeMul = 245 / d.range;
  }
  if (t.type === 'thorn' && t.owned.includes('volley')) {
    t.rateMul = 2.0 / d.rate; t.rangeMul = 1.12;
  }
  if (t.type === 'mortar' && t.owned.includes('siege')) {
    t.rateMul = 0.75;
  }
  if (t.type === 'acid' && t.owned.includes('caustic')) {
    t.splashMul = 80 / d.splash; t.dmgAdd = 8;
  }
}

function recomputeBuffs(g) {
  for (const t of g.towers) { t.buffDmg = 0; t.buffRate = 0; }
  for (const l of g.towers) {
    if (l.type !== 'lantern') continue;
    const buffR = l.def.buffR;
    const dmgPct = l.owned.includes('warding') ? 0.14 : l.def.buffDmg;
    const haste = l.owned.includes('haste') ? 0.2 : 0;
    for (const t of g.towers) {
      if (dist(t.x, t.y, l.x, l.y) <= buffR) {
        t.buffDmg += dmgPct;
        t.buffRate += haste;
      }
    }
  }
}

// ---------------------------------------------------------------- waves
function buildQueue(g, n) {
  const script = WAVES[n - 1] || [];
  const q = [];
  let t = 0.6;
  const bosses = [];
  for (const grp of script) {
    const def = ENEMIES[grp.type];
    if (def.boss) { bosses.push(grp); continue; }
    for (let i = 0; i < grp.count; i++) {
      const jitter = 0.85 + g.rng() * 0.3;
      q.push({ type: grp.type, t: t + i * grp.gap * jitter });
    }
    t += grp.count * grp.gap + 1.6;
  }
  // The lord brings up the rear: it arrives after the vanguard, so focused
  // fire can actually land on it instead of the fast minions shielding it.
  let bt = t + 1.5;
  for (const grp of bosses) {
    for (let i = 0; i < grp.count; i++) q.push({ type: grp.type, t: bt + i * 3 });
    bt += grp.count * 3 + 2;
  }
  q.sort((a, b) => a.t - b.t);
  return q;
}

function startWave(g) {
  g.wave++;
  g.queue = buildQueue(g, g.wave);
  g.waveT = 0;
  g.phase = 'wave';
  ev(g, 'wavestart', { n: g.wave, boss: g.wave === 10 || g.wave === 20 || g.wave === 30 });
}

function spawnEnemy(g, type) {
  const def = ENEMIES[type];
  const n = g.wave;
  const hp = Math.round(def.hp * waveHpMul(n) * (def.boss ? (n === 10 ? 0.26 : n === 20 ? 0.34 : 0.36) : 1));
  const e = {
    id: g.nextId++, type, def,
    hp, maxHp: hp,
    x: PATH[0].x, y: PATH[0].y, wp: 1,
    baseSpeed: def.speed * waveSpeedMul(n),
    bounty: Math.round(def.bounty * waveBountyMul(n)),
    leak: def.leak,
    flying: !!def.flying,
    slowMul: 1, slowT: 0, rootT: 0,
    venomT: 0, overchargeT: 0, shredT: 0,
    burns: [],           // {dps, t, kind}
    burrowT: g.rng() * 8, surfaced: true, revealed: false,
    phaseT: g.rng() * 8, phasing: false,
    enraged: false, flashT: 0, dead: false,
    progress: 0,
  };
  g.enemies.push(e);
  ev(g, 'spawn', { type, x: e.x, y: e.y });
}

// ---------------------------------------------------------------- damage
function targetable(e) {
  if (e.dead) return false;
  if (e.phasing) return false;
  if (e.type === 'burrower' && !e.surfaced && !e.revealed) return false;
  return true;
}

export function damageEnemy(g, e, amount, opts = {}) {
  if (e.dead || !targetable(e)) return 0;
  let dmg = amount;
  if (!opts.ignoreArmor) {
    let armor = e.def.armor || 0;
    if (e.enraged && e.def.enrage) armor += e.def.enrage.armorAdd;
    if (e.shredT > 0) armor *= 0.4;
    if (!opts.pierceArmor) dmg = Math.max(1, dmg - armor);
  }
  if (e.venomT > 0) dmg *= 1.25;
  if (e.overchargeT > 0) dmg *= 1.25;
  e.hp -= dmg;
  e.flashT = 0.12;
  if (opts.src) opts.src.dmgDone += Math.min(dmg, Math.max(0, e.hp + dmg));
  if (e.hp <= 0) killEnemy(g, e, opts);
  return dmg;
}

function killEnemy(g, e, opts = {}) {
  if (e.dead) return;
  e.dead = true;
  g.gold += e.bounty;
  g.stats.goldEarned += e.bounty;
  g.stats.kills++;
  ev(g, 'death', { type: e.type, x: e.x, y: e.y, boss: !!e.def.boss });

  // splitter -> spites
  if (e.def.splits) {
    const s = e.def.splits;
    for (let i = 0; i < s.count; i++) {
      const def = ENEMIES[s.into];
      const hp = Math.round(e.maxHp * s.hpFrac);
      const spite = {
        id: g.nextId++, type: s.into, def, hp, maxHp: hp,
        x: e.x + (i === 0 ? -14 : 14), y: e.y + (i === 0 ? -10 : 10), wp: e.wp,
        baseSpeed: def.speed * waveSpeedMul(g.wave),
        bounty: Math.round(def.bounty * waveBountyMul(g.wave)),
        leak: def.leak, flying: false,
        slowMul: 1, slowT: 0, rootT: 0,
        venomT: 0, overchargeT: 0, shredT: 0, burns: [],
        burrowT: 0, surfaced: true, revealed: false,
        phaseT: 0, phasing: false, enraged: false, flashT: 0, dead: false,
        progress: e.progress,
      };
      g.enemies.push(spite);
    }
  }

  // sporeling death burst stuns towers
  if (e.def.deathBurst) {
    const b = e.def.deathBurst;
    let stunned = 0;
    for (const t of g.towers) {
      if (dist(t.x, t.y, e.x, e.y) <= b.r) { t.stunned = b.stun; stunned++; }
    }
    if (stunned) ev(g, 'stun', { x: e.x, y: e.y, r: b.r, count: stunned });
  }

  // spore mines
  for (const t of g.towers) {
    if (t.type === 'snare' && t.owned.includes('mines') && dist(t.x, t.y, e.x, e.y) <= t.def.zone) {
      for (const o of g.enemies) {
        if (!o.dead && o !== e && dist(o.x, o.y, e.x, e.y) <= 100) damageEnemy(g, o, 18, { ignoreArmor: true });
      }
      ev(g, 'mine', { x: e.x, y: e.y });
    }
  }
}

function leakEnemy(g, e) {
  e.dead = true;
  g.lives -= e.leak;
  g.stats.leaks++;
  ev(g, 'leak', { type: e.type, name: e.def.name, leak: e.leak, x: HEART.x, y: HEART.y, boss: !!e.def.boss });
  if (g.lives <= 0) {
    g.lives = 0;
    g.phase = 'lost';
    ev(g, 'lost', {});
  }
}

function applySlow(e, mul, t) {
  if (mul < e.slowMul) e.slowMul = mul;
  if (t > e.slowT) e.slowT = t;
}

// ---------------------------------------------------------------- updates
function updateEnemies(g, dt) {
  // revealed check for burrowers
  const lanterns = g.towers.filter(t => t.type === 'lantern');
  for (const e of g.enemies) {
    if (e.dead) continue;
    // timers
    if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowMul = 1; }
    if (e.rootT > 0) e.rootT -= dt;
    if (e.venomT > 0) e.venomT -= dt;
    if (e.overchargeT > 0) e.overchargeT -= dt;
    if (e.shredT > 0) e.shredT -= dt;
    if (e.flashT > 0) e.flashT -= dt;

    // burrow cycle
    if (e.def.burrow) {
      e.burrowT += dt;
      const cyc = e.def.burrow.cycle;
      const ph = e.burrowT % cyc;
      e.surfaced = ph < e.def.burrow.surface;
    }
    e.revealed = false;
    if (e.type === 'burrower') {
      for (const l of lanterns) if (dist(l.x, l.y, e.x, e.y) <= l.def.reveal) { e.revealed = true; break; }
    }
    // wraith phase cycle
    if (e.def.phase) {
      e.phaseT += dt;
      const ph = e.phaseT % e.def.phase.cycle;
      e.phasing = ph < e.def.phase.duration;
    }
    // enrage
    if (e.def.enrage && !e.enraged && e.hp <= e.maxHp * e.def.enrage.below) {
      e.enraged = true;
      ev(g, 'enrage', { type: e.type, x: e.x, y: e.y });
    }

    // damage over time
    if (e.burns.length) {
      let total = 0;
      for (const b of e.burns) {
        total += b.dps * dt;
        b.t -= dt;
      }
      e.burns = e.burns.filter(b => b.t > 0);
      if (total > 0) {
        e.hp -= total; // DoT ignores armor
        if (e.hp <= 0) { killEnemy(g, e, {}); continue; }
      }
    }

    // leech heal aura
    if (e.def.healAura && !e.dead) {
      const h = e.def.healAura;
      for (const o of g.enemies) {
        if (o.dead || o === e) continue;
        if (dist(o.x, o.y, e.x, e.y) <= h.r && o.hp < o.maxHp) {
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * h.pct * dt);
        }
      }
    }

    // movement
    if (e.dead) continue;
    let spd = e.baseSpeed;
    if (e.enraged && e.def.enrage) spd *= e.def.enrage.speedMul;
    spd *= e.slowMul;
    if (e.rootT > 0) spd = 0;
    if (spd > 0) {
      const tgt = PATH[e.wp];
      const dx = tgt.x - e.x, dy = tgt.y - e.y;
      const d = Math.hypot(dx, dy);
      const stepLen = spd * dt;
      if (d <= stepLen) {
        e.x = tgt.x; e.y = tgt.y; e.wp++;
        if (e.wp >= PATH.length) { leakEnemy(g, e); continue; }
      } else {
        e.x += (dx / d) * stepLen;
        e.y += (dy / d) * stepLen;
      }
    }
    // progress for targeting ("first" = closest to the Heartwood)
    const prev = PATH[e.wp - 1] || PATH[0];
    const segLen = dist(prev.x, prev.y, PATH[e.wp].x, PATH[e.wp].y) || 1;
    e.progress = (e.wp - 1) + (1 - dist(e.x, e.y, PATH[e.wp].x, PATH[e.wp].y) / segLen);
  }
  g.enemies = g.enemies.filter(e => !e.dead);
}

function canTarget(t, e) {
  if (!targetable(e)) return false;
  const groundOnly =
    (t.type === 'acid' && !t.owned.includes('sky')) ||
    t.type === 'mortar' || t.type === 'snare';
  if (groundOnly && e.flying) return false;
  const d = dist(t.x, t.y, e.x, e.y);
  const range = t.def.range ? t.def.range * (t.rangeMul || 1) : 0;
  if (t.def.minRange && d < t.def.minRange) return false;
  return d <= range;
}

function pickTarget(g, t) {
  let best = null, bp = -1;
  for (const e of g.enemies) {
    if (e.dead) continue;
    if (!canTarget(t, e)) continue;
    if (e.progress > bp) { bp = e.progress; best = e; }
  }
  return best;
}

function fireShot(g, t, e) {
  const dmg = t.def.dmg * (1 + t.buffDmg) + (t.dmgAdd || 0);
  const speed = t.def.shotSpeed;
  g.projectiles.push({
    kind: 'shot', x: t.x, y: t.y, target: e, lx: e.x, ly: e.y,
    speed, dmg, tower: t,
    pierce: t.type === 'thorn' && t.owned.includes('pierce') ? 3 : 0,
    hitIds: [], traveled: 0, maxDist: (t.def.range * (t.rangeMul || 1)) * 1.3,
    dx: 0, dy: 0,
  });
  if (t.type === 'hive' && t.owned.includes('twin')) {
    g.projectiles.push({
      kind: 'shot', x: t.x, y: t.y - 8, target: e, lx: e.x, ly: e.y,
      speed, dmg, tower: t, pierce: 0, hitIds: [], traveled: 0, maxDist: 9999, dx: 0, dy: 0,
    });
  }
  ev(g, 'shoot', { type: t.type, x: t.x, y: t.y });
}

function fireLob(g, t, e) {
  const speed = t.def.shotSpeed;
  const range = t.def.range * (t.rangeMul || 1);
  const d0 = dist(t.x, t.y, e.x, e.y);
  const travel = d0 / speed;
  // simple lead so lobs don't whiff entirely against runners
  const seg = segDir(e);
  const lead = e.rootT > 0 ? 0 : e.baseSpeed * e.slowMul * travel * 0.7;
  const tx = e.x + seg.x * lead, ty = e.y + seg.y * lead;
  let dmg = t.def.dmg * (1 + t.buffDmg) + (t.dmgAdd || 0);
  let pierceArmor = false;
  if (t.type === 'mortar' && t.owned.includes('siege')) { dmg = 130 * (1 + t.buffDmg); pierceArmor = true; }
  g.projectiles.push({
    kind: 'lob', x: t.x, y: t.y, tx, ty, speed, dmg, tower: t,
    splash: t.def.splash * (t.splashMul || 1), pierceArmor,
    arc: t.type === 'mortar',
  });
  ev(g, 'shoot', { type: t.type, x: t.x, y: t.y });
}

function segDir(e) {
  const tgt = PATH[Math.min(e.wp, PATH.length - 1)];
  const d = dist(e.x, e.y, tgt.x, tgt.y) || 1;
  return { x: (tgt.x - e.x) / d, y: (tgt.y - e.y) / d };
}

function fireChain(g, t, e) {
  const chains = t.def.chains + (t.owned.includes('fork') ? 2 : 0);
  const hit = new Set([e.id]);
  const pts = [{ x: t.x, y: t.y }, { x: e.x, y: e.y }];
  let cur = e;
  let dmg = t.def.dmg * (1 + t.buffDmg);
  damageEnemy(g, e, dmg, { src: t });
  if (t.owned.includes('overcharge') && !e.dead) e.overchargeT = Math.max(e.overchargeT, 3);
  for (let j = 1; j < chains; j++) {
    let next = null, bd = 110;
    for (const o of g.enemies) {
      if (o.dead || hit.has(o.id) || !targetable(o)) continue;
      const d = dist(cur.x, cur.y, o.x, o.y);
      if (d < bd) { bd = d; next = o; }
    }
    if (!next) break;
    dmg *= t.def.jumpFall;
    pts.push({ x: next.x, y: next.y });
    damageEnemy(g, next, dmg, { src: t });
    if (t.owned.includes('overcharge') && !next.dead) next.overchargeT = Math.max(next.overchargeT, 3);
    hit.add(next.id);
    cur = next;
  }
  ev(g, 'chain', { pts });
}

function impact(g, p) {
  const t = p.tower;
  if (p.kind === 'shot') {
    const e = p.target && !p.target.dead ? p.target : null;
    if (!e) return;
    damageEnemy(g, e, p.dmg, { src: t });
    if (t.type === 'thorn' && t.owned.includes('poison') && !e.dead) {
      e.burns.push({ dps: 9, t: 4, kind: 'poison' });
      if (e.burns.length > 4) e.burns.shift();
    }
    if (t.type === 'frost') {
      if (!e.dead) {
        applySlow(e, t.def.slowMul, t.def.slowT);
        if (t.owned.includes('deepfreeze') && g.rng() < 0.12 && !e.dead) e.rootT = Math.max(e.rootT, 0.9);
        if (t.owned.includes('rime')) {
          for (const o of g.enemies) {
            if (o.dead || o === e || !targetable(o)) continue;
            if (dist(o.x, o.y, e.x, e.y) <= 90) applySlow(o, 0.75, 1.5);
          }
        }
      }
      ev(g, 'frost', { x: e.x, y: e.y });
    }
    if (t.type === 'hive' && t.owned.includes('venom') && !e.dead) {
      e.venomT = Math.max(e.venomT, 4);
    }
    ev(g, 'hit', { x: e.x, y: e.y, type: t.type });
    return;
  }
  if (p.kind === 'lob') {
    const { x, y } = p;
    const splash = p.splash;
    const hitsAir = t.type === 'acid' && t.owned.includes('sky');
    for (const e of g.enemies) {
      if (e.dead || !targetable(e)) continue;
      if (e.flying && !hitsAir) continue;
      if (dist(e.x, e.y, x, y) <= splash) damageEnemy(g, e, p.dmg, { src: t, pierceArmor: p.pierceArmor });
    }
    ev(g, 'boom', { x, y, r: splash, type: t.type });
    if (t.type === 'acid' && t.owned.includes('corrosive')) {
      g.puddles.push({ x, y, r: splash, t: 5, maxT: 5, dps: 4, shred: true, kind: 'acid' });
    }
    if (t.type === 'mortar' && t.owned.includes('shrapnel')) {
      g.puddles.push({ x, y, r: 60, t: 4, maxT: 4, dps: 7, shred: false, kind: 'fire' });
    }
    if (t.type === 'mortar' && t.owned.includes('cluster')) {
      for (let k = 0; k < 3; k++) {
        const a = g.rng() * Math.PI * 2;
        const d = 25 + g.rng() * 35;
        const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
        for (const e of g.enemies) {
          if (e.dead || !targetable(e) || e.flying) continue;
          if (dist(e.x, e.y, bx, by) <= 42) damageEnemy(g, e, 22, { src: t });
        }
        ev(g, 'boom', { x: bx, y: by, r: 42, type: 'mortar' });
      }
    }
  }
}

function updateProjectiles(g, dt) {
  const keep = [];
  for (const p of g.projectiles) {
    if (p.kind === 'shot') {
      if (p.target && !p.target.dead) { p.lx = p.target.x; p.ly = p.target.y; }
      const dx = p.lx - p.x, dy = p.ly - p.y;
      const d = Math.hypot(dx, dy);
      const stepLen = p.speed * dt;
      if (p.pierce > 0) {
        // straight-line piercer
        if (p.dx === 0 && p.dy === 0) {
          const inv = d === 0 ? 0 : 1 / d;
          p.dx = dx * inv; p.dy = dy * inv;
        }
        p.x += p.dx * stepLen; p.y += p.dy * stepLen;
        p.traveled += stepLen;
        let done = p.traveled > p.maxDist;
        for (const e of g.enemies) {
          if (e.dead || p.hitIds.includes(e.id) || !targetable(e)) continue;
          if (dist(e.x, e.y, p.x, p.y) <= e.def.r + 6) {
            p.hitIds.push(e.id);
            damageEnemy(g, e, p.dmg, { src: p.tower });
            ev(g, 'hit', { x: e.x, y: e.y, type: p.tower.type });
            if (p.hitIds.length >= p.pierce) { done = true; break; }
          }
        }
        if (!done) keep.push(p);
        continue;
      }
      if (d <= stepLen + 4) { p.x = p.lx; p.y = p.ly; impact(g, p); continue; }
      p.x += (dx / d) * stepLen; p.y += (dy / d) * stepLen;
      keep.push(p);
    } else { // lob
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      const stepLen = p.speed * dt;
      if (d <= stepLen) { p.x = p.tx; p.y = p.ty; impact(g, p); continue; }
      p.x += (dx / d) * stepLen; p.y += (dy / d) * stepLen;
      keep.push(p);
    }
  }
  g.projectiles = keep;
}

function updateTowers(g, dt) {
  for (const t of g.towers) {
    if (t.stunned > 0) { t.stunned -= dt; continue; }
    const rateMul = 1 + t.buffRate + (t.rateMul ? t.rateMul - 1 : 0);
    t.cd -= dt;

    if (t.type === 'snare') {
      // zone effects
      const z = t.def.zone;
      let rooted = false;
      for (const e of g.enemies) {
        if (e.dead || e.flying || !targetable(e)) continue;
        if (dist(e.x, e.y, t.x, t.y) <= z) {
          applySlow(e, t.def.slowMul, 0.25);
          e.hp -= t.def.dps * dt; // web chip damage ignores armor
          if (t.owned.includes('leech')) {
            const drain = e.maxHp * 0.03 * dt;
            const real = Math.min(drain, Math.max(0, e.hp + drain));
            e.hp -= real;
            g.gold += real * 0.25;
            g.stats.goldEarned += real * 0.25;
          }
          if (e.hp <= 0) { killEnemy(g, e, {}); continue; }
        }
      }
      if (t.owned.includes('entangle')) {
        t.timer -= dt;
        if (t.timer <= 0) {
          t.timer = 3.5;
          rooted = true;
          for (const e of g.enemies) {
            if (e.dead || e.flying || !targetable(e)) continue;
            if (dist(e.x, e.y, t.x, t.y) <= z) e.rootT = Math.max(e.rootT, 0.9);
          }
          if (rooted) ev(g, 'entangle', { x: t.x, y: t.y, r: z });
        }
      }
      continue;
    }

    if (t.type === 'lantern') {
      if (t.owned.includes('sunwell')) {
        t.timer -= dt;
        if (t.timer <= 0) {
          t.timer = 1.1;
          let hitAny = false;
          for (const e of g.enemies) {
            if (e.dead || !targetable(e)) continue;
            if (dist(e.x, e.y, t.x, t.y) <= 120) {
              damageEnemy(g, e, 8, { ignoreArmor: true, src: t });
              hitAny = true;
            }
          }
          if (hitAny) ev(g, 'sunwell', { x: t.x, y: t.y });
        }
      }
      continue;
    }

    // attack towers
    const range = (t.def.range || 0) * (t.rangeMul || 1);
    const target = pickTarget(g, t);
    t.target = target;
    if (target) {
      t.angle = Math.atan2(target.y - t.y, target.x - t.x);
      if (t.cd <= 0) {
        t.cd = 1 / (t.def.rate * rateMul);
        if (t.def.kind === 'shot') fireShot(g, t, target);
        else if (t.def.kind === 'lob') fireLob(g, t, target);
        else if (t.def.kind === 'chain') fireChain(g, t, target);
      }
    }

    // aura towers with continuous damage
    if (t.type === 'arc' && t.owned.includes('static')) {
      for (const e of g.enemies) {
        if (e.dead || !targetable(e)) continue;
        if (dist(e.x, e.y, t.x, t.y) <= 110) {
          e.hp -= 5 * dt;
          t.dmgDone += 5 * dt;
          if (e.hp <= 0) killEnemy(g, e, {});
        }
      }
    }
    if (t.type === 'frost' && t.owned.includes('whiteout')) {
      for (const e of g.enemies) {
        if (e.dead || !targetable(e)) continue;
        if (dist(e.x, e.y, t.x, t.y) <= 120) applySlow(e, 0.75, 0.25);
      }
    }
  }
}

function updatePuddles(g, dt) {
  const keep = [];
  for (const pd of g.puddles) {
    pd.t -= dt;
    if (pd.t <= 0) continue;
    for (const e of g.enemies) {
      if (e.dead || e.flying || !targetable(e)) continue;
      if (dist(e.x, e.y, pd.x, pd.y) <= pd.r) {
        e.hp -= pd.dps * dt; // ground pools ignore armor
        if (pd.shred) e.shredT = Math.max(e.shredT, 0.6);
        if (e.hp <= 0) killEnemy(g, e, {});
      }
    }
    keep.push(pd);
  }
  g.puddles = keep;
}

// ---------------------------------------------------------------- main step
export function step(g, dt = DT) {
  if (g.phase === 'won' || g.phase === 'lost') return;
  g.time += dt;

  if (g.phase === 'prep') {
    if (g.autoOrders) {
      if (!g.autoDone) g.autoDone = new Set();
      const w = g.wave + 1;
      if (!g.autoDone.has(w)) {
        g.autoDone.add(w);
        for (const o of g.autoOrders) if ((o.wave | 0) === w) applyOrder(g, o);
      }
    }
    g.prepT -= dt;
    if (g.prepT <= 0) startWave(g);
  }

  if (g.phase === 'wave') {
    g.waveT += dt;
    while (g.queue.length && g.queue[0].t <= g.waveT) {
      spawnEnemy(g, g.queue.shift().type);
    }
  }

  updateEnemies(g, dt);
  if (g.phase === 'lost') return;
  updateTowers(g, dt);
  updateProjectiles(g, dt);
  updatePuddles(g, dt);

  if (g.phase === 'wave' && g.queue.length === 0 && g.enemies.length === 0) {
    const bonus = waveBonus(g.wave);
    g.gold += bonus;
    g.stats.goldEarned += bonus;
    ev(g, 'wavewon', { n: g.wave, bonus });
    if (g.wave >= FINAL_WAVE) {
      g.phase = 'won';
      ev(g, 'won', {});
    } else {
      g.phase = 'prep';
      g.prepT = PREP_TIME;
    }
  }
}

// ---------------------------------------------------------------- undo (prep-phase snapshots)
export function snapshotForUndo(g) {
  return {
    gold: g.gold, built: g.stats.built,
    towers: g.towers.map(t => ({
      id: t.id, type: t.type, spot: t.spot, owned: [...t.owned], invested: t.invested,
      cd: t.cd, angle: t.angle, stunned: t.stunned, kills: t.kills, dmgDone: t.dmgDone,
      timer: t.timer, rateMul: t.rateMul, rangeMul: t.rangeMul, splashMul: t.splashMul, dmgAdd: t.dmgAdd,
    })),
  };
}

export function restoreUndo(g, snap) {
  g.gold = snap.gold;
  g.stats.built = snap.built;
  g.towers = snap.towers.map(s => {
    const def = TOWERS[s.type];
    const sp = SPOTS[s.spot];
    return {
      id: s.id, type: s.type, def, x: sp.x, y: sp.y, spot: s.spot, owned: s.owned,
      cd: s.cd, angle: s.angle, stunned: s.stunned, invested: s.invested,
      buffDmg: 0, buffRate: 0, timer: s.timer, target: null, kills: s.kills, dmgDone: s.dmgDone,
      rateMul: s.rateMul, rangeMul: s.rangeMul, splashMul: s.splashMul, dmgAdd: s.dmgAdd,
    };
  });
  recomputeBuffs(g);
}

// ---------------------------------------------------------------- orders / play
export function applyOrder(g, o) {
  try {
    if (o.action === 'build') {
      const si = spotAt(g, o.x, o.y);
      if (si < 0) { g.orderSkips++; return { ok: false, reason: 'no spot' }; }
      const r = cmdBuild(g, o.tower, si);
      if (!r.ok) g.orderSkips++;
      return r;
    }
    if (o.action === 'upgrade') {
      const t = towerAt(g, o.x, o.y);
      if (!t) { g.orderSkips++; return { ok: false, reason: 'no tower' }; }
      let upgId = o.upgrade;
      if (!upgId || !t.def.upgrades.some(u => u.id === upgId)) {
        // default: first unowned upgrade in listed order
        upgId = t.def.upgrades.map(u => u.id).find(id => !t.owned.includes(id));
        if (!upgId) { g.orderSkips++; return { ok: false, reason: 'maxed' }; }
      }
      const r = cmdUpgrade(g, t, upgId);
      if (!r.ok) g.orderSkips++;
      return r;
    }
    if (o.action === 'sell') {
      const t = towerAt(g, o.x, o.y);
      if (!t) { g.orderSkips++; return { ok: false, reason: 'no tower' }; }
      const r = cmdSell(g, t);
      if (!r.ok) g.orderSkips++;
      return r;
    }
  } catch (err) {
    g.orderSkips++;
    return { ok: false, reason: String(err) };
  }
  g.orderSkips++;
  return { ok: false, reason: 'unknown action' };
}

export function play(seed, orders = []) {
  const g = createGame(seed);
  const byWave = new Map();
  for (const o of orders) {
    const w = (o.wave | 0);
    if (!byWave.has(w)) byWave.set(w, []);
    byWave.get(w).push(o);
  }
  let guard = 0;
  const MAX_STEPS = 60 * 60 * 45; // hard cap ~45 min of game time
  while (g.phase !== 'won' && g.phase !== 'lost' && guard++ < MAX_STEPS) {
    const w = g.wave + 1;
    const list = byWave.get(w);
    if (list) {
      for (const o of list) applyOrder(g, o);
      byWave.delete(w);
    }
    // step exactly one wave: prep countdown -> wave -> back to prep (or end)
    let inner = 0;
    while (inner++ < 60 * 240) {
      step(g, DT);
      if (g.events.length > 400) g.events.length = 0; // play() doesn't need events
      if (g.phase === 'lost' || g.phase === 'won') break;
      if (g.phase === 'prep' && g.wave >= w) break;
    }
  }
  return {
    wave: g.phase === 'won' ? FINAL_WAVE : g.wave,
    lives: Math.max(0, Math.floor(g.lives)),
    won: g.phase === 'won',
    skips: g.orderSkips,
  };
}