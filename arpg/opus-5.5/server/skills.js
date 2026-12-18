// Player skill execution (server-authoritative).
import { SKILLS, skillDamageMult } from '../shared/data/classes.js';
import { skillRank } from '../shared/stats.js';
import { rnd } from '../shared/rng.js';

const fx1 = v => Math.round(v * 10) / 10;

// returns damage for a hit and whether it crit
export function rollHit(p, sk, rank, extraMult = 1) {
  const s = p.stats;
  let base;
  if (sk.kind === 'spell') base = rnd.range(s.spell[0], s.spell[1]) * (1 + s.spellPct / 100);
  else {
    const ok = (sk.kind === 'melee' && s.wkind === 'melee') || (sk.kind === 'ranged' && s.wkind === 'ranged');
    base = (rnd.range(s.dmg[0], s.dmg[1]) + s.flatDmg) * (ok ? 1 : 0.5) * (1 + s.dmgPct / 100);
    base += s.fireDmg;
  }
  base *= skillDamageMult(sk, rank) * extraMult;
  const now = p.zone ? p.zone.now() : 0;
  if (p.buffs.warcry > now) base *= 1 + (p.buffs.warcryAmt || 0.25);
  if (s.talents.has('pyromancer') && sk.dmgType === 'fire') base *= 1.2;
  if (s.powers.has('berserk')) base *= 1 + 0.5 * (1 - p.hp / s.maxHp);
  if (p.film) base *= 1.3;
  let crit = rnd.chance(s.crit / 100);
  if (p.buffs.rollCrit > now && sk.kind === 'ranged' && sk.proj) { crit = true; p.buffs.rollCrit = 0; }
  if (crit) base *= 1 + s.critDmg / 100;
  return [base, crit];
}

function hitList(z, p, list, sk, rank, opts = {}) {
  let n = 0;
  for (const m of list) {
    const [d, crit] = rollHit(p, sk, rank, opts.mult || 1);
    z.hitMonster(m, d, sk.dmgType, p, { crit, melee: sk.kind === 'melee', pierce: opts.pierce, arrow: opts.arrow });
    if (opts.each) opts.each(m);
    n++;
  }
  return n;
}

function areaMul(p, id) {
  const t = p.stats.talents;
  if (t.has('earthshaker') && (id === 'leap' || id === 'whirl' || id === 'quake')) return 1.2;
  return 1;
}

function fireArrows(z, p, sk, rank, a, count, spread, opts = {}) {
  const extra = p.stats.powers.has('extraProj') ? 2 : 0;
  count += extra; spread += extra * 0.08;
  for (let i = 0; i < count; i++) {
    const aa = count === 1 ? a : a - spread / 2 + spread * i / (count - 1);
    launch(z, p, sk, rank, p.x, p.y, aa, opts);
  }
}

function launch(z, p, sk, rank, x, y, a, opts = {}) {
  const chain = p.stats.powers.has('chain') && !opts.noChain;
  const pr = z.addProj({
    team: 'p', kind: sk.proj, x: x + Math.cos(a) * 0.5, y: y + Math.sin(a) * 0.5, a, speed: sk.speed, max: opts.max || sk.range, owner: p, pierce: !!sk.pierce,
    rad: sk.proj === 'gloambolt' ? 0.6 : 0.3,
    onHit: (m, pr) => {
      if (p.zone !== z) return;
      const [d, crit] = rollHit(p, sk, rank, opts.mult || 1);
      z.hitMonster(m, d, sk.dmgType, p, { crit, pierce: !!sk.pierce, arrow: sk.proj === 'arrow' });
      if (sk.splash) for (const o of z.monstersInCircle(m.x, m.y, sk.splash)) if (o !== m) z.hitMonster(o, d * 0.5, sk.dmgType, p, {});
      if (sk.proj === 'ember' && sk.splash) z.emit(m.x, m.y, ['fx', 'hitburst', fx1(m.x), fx1(m.y), sk.splash]);
      if (opts.splinter) {
        for (let k = -1; k <= 1; k++) launch(z, p, sk, rank, m.x, m.y, pr.a + k * 0.5, { max: 7, mult: 0.5, noChain: true, exclude: m });
      }
      if (chain) {
        const n = z.nearestMonster(m.x, m.y, 7, pr.hit);
        if (n) launch(z, p, sk, rank, m.x, m.y, Math.atan2(n.y - m.y, n.x - m.x), { max: 8, mult: 0.7, noChain: true, exclude: m });
      }
    },
  });
  if (opts.exclude) pr.hit.add(opts.exclude.id);
  return pr;
}

export const HANDLERS = {
  strike(z, p, sk, rank, a, tx, ty, ct) {
    z.after(ct * 0.45, () => {
      if (p.dead || p.zone !== z) return;
      const list = z.monstersInCone(p.x, p.y, a, sk.arc, sk.range + 0.3)
        .sort((m1, m2) => Math.hypot(m1.x - p.x, m1.y - p.y) - Math.hypot(m2.x - p.x, m2.y - p.y)).slice(0, sk.maxTargets);
      hitList(z, p, list, sk, rank);
    });
  },
  bash(z, p, sk, rank, a, tx, ty, ct) {
    p.lastBash = z.now();
    z.after(ct * 0.4, () => {
      if (p.dead || p.zone !== z) return;
      const list = z.monstersInCone(p.x, p.y, a, 1.5, sk.range + 0.3)
        .sort((m1, m2) => Math.hypot(m1.x - p.x, m1.y - p.y) - Math.hypot(m2.x - p.x, m2.y - p.y)).slice(0, 1);
      const stun = (sk.stun + sk.stunRank * (rank - 1)) * (p.stats.talents.has('avenger') ? 2 : 1);
      hitList(z, p, list, sk, rank, { each: (m) => { if (!m.boss) { m.stunUntil = z.now() + stun; m.act = null; if (m.state === 'charging') m.state = 'idle'; } } });
      if (list[0]) z.emit(list[0].x, list[0].y, ['fx', 'bash', fx1(list[0].x), fx1(list[0].y)]);
    });
  },
  leap(z, p, sk, rank, a, tx, ty, ct) {
    const [lx, ly] = z.grid.castFree(p.x, p.y, tx, ty, 0.42);
    p.invulnUntil = z.now() + ct * 0.6;
    p.forced = { x: lx, y: ly, at: z.now() + ct * 0.9 };
    z.after(ct * 0.9, () => {
      if (p.dead || p.zone !== z) return;
      p.x = lx; p.y = ly; p.forced = null;
      z.world.forcePos(p, true);
      const r = sk.radius * areaMul(p, 'leap');
      z.emit(lx, ly, ['fx', 'leap_land', fx1(lx), fx1(ly), r]);
      const list = z.monstersInCircle(lx, ly, r);
      hitList(z, p, list, sk, rank, { each: (m) => {
        if (m.boss || m.dead) return;
        const ka = Math.atan2(m.y - ly, m.x - lx);
        [m.x, m.y] = z.grid.moveCircle(m.x, m.y, Math.cos(ka) * 2.2, Math.sin(ka) * 2.2, Math.min(0.45, m.r));
        m.stunUntil = Math.max(m.stunUntil, z.now() + 0.6);
        z.emit(m.x, m.y, ['tp', m.id]);
      } });
    });
    return { x: lx, y: ly };
  },
  warcry(z, p, sk, rank, a, tx, ty, ct) {
    const dur = sk.dur * (p.stats.talents.has('warlord') ? 2 : 1);
    const amt = sk.buff + sk.perRank * (rank - 1);
    z.emit(p.x, p.y, ['fx', 'warcry', fx1(p.x), fx1(p.y), sk.radius]);
    for (const o of z.world.partyMembersNear(p, z, sk.radius)) {
      o.buffs.warcry = z.now() + dur; o.buffs.warcryAmt = amt;
      if (p.stats.talents.has('warlord')) z.healPlayer(o, o.stats.maxHp * 0.2);
    }
    for (const m of z.monstersInCircle(p.x, p.y, sk.radius)) { if (!m.boss) { m.target = p; m.tauntUntil = z.now() + 4; } if (m.state === 'dormant') m.state = 'idle'; }
  },
  whirl(z, p, sk, rank, a, tx, ty, ct) {
    const r = sk.radius * areaMul(p, 'whirl');
    for (let i = 0; i < sk.hits; i++) {
      z.after(ct * (0.2 + i * 0.3), () => {
        if (p.dead || p.zone !== z) return;
        hitList(z, p, z.monstersInCircle(p.x, p.y, r), sk, rank);
      });
    }
  },
  quake(z, p, sk, rank, a, tx, ty, ct) {
    const x0 = p.x, y0 = p.y;
    const w = sk.width * areaMul(p, 'quake') / 2 + 0.4;
    const hit = new Set();
    z.emit(x0, y0, ['fx', 'quake', fx1(x0), fx1(y0), 0, +a.toFixed(2), sk.range]);
    for (let i = 0; i < 5; i++) {
      z.after(ct * 0.5 + i * 0.09, () => {
        const cx = x0 + Math.cos(a) * (1.5 + i * 2), cy = y0 + Math.sin(a) * (1.5 + i * 2);
        if (!z.grid.walkable(cx, cy) && i > 0) return;
        const list = z.monstersInCircle(cx, cy, w * 1.2).filter(m => !hit.has(m.id));
        list.forEach(m => hit.add(m.id));
        hitList(z, p, list, sk, rank, { each: (m) => { m.slowUntil = z.now() + 3; m.slowAmt = sk.slow; if (!m.boss) m.stunUntil = Math.max(m.stunUntil, z.now() + 0.4); } });
      });
    }
  },
  shot(z, p, sk, rank, a, tx, ty, ct) {
    z.after(ct * 0.5, () => {
      if (p.dead || p.zone !== z) return;
      fireArrows(z, p, sk, rank, a, 1, 0.2, { splinter: p.stats.talents.has('splinter') });
    });
  },
  multi(z, p, sk, rank, a, tx, ty, ct) {
    const n = p.stats.talents.has('stormquiver') ? 9 : sk.count;
    z.after(ct * 0.5, () => { if (!p.dead && p.zone === z) fireArrows(z, p, sk, rank, a, n, sk.spread + (n > 5 ? 0.35 : 0)); });
  },
  roll(z, p, sk, rank, a, tx, ty, ct) {
    const [lx, ly] = z.grid.castFree(p.x, p.y, tx, ty, 0.42);
    p.invulnUntil = z.now() + ct + 0.05;
    p.buffs.rollCrit = z.now() + 3;
    p.forced = { x: lx, y: ly, at: z.now() + ct * 0.85 };
    z.after(ct * 0.85, () => { if (p.dead || p.zone !== z) return; p.x = lx; p.y = ly; p.forced = null; z.world.forcePos(p, true); });
    return { x: lx, y: ly };
  },
  trap(z, p, sk, rank, a, tx, ty, ct) {
    const mine = [...z.objects.values()].filter(o => o.kind === 'trap' && o.owner === p);
    if (mine.length >= 3) z.objects.delete(mine[0].id);
    const [x, y] = z.grid.walkable(tx, ty) ? [tx, ty] : z.grid.castFree(p.x, p.y, tx, ty, 0.2);
    const [d] = rollHit(p, sk, rank);
    const id = z.world.nextId();
    z.after(0.35, () => z.objects.set(id, { id, k: 'o', kind: 'trap', x, y, owner: p, r: sk.radius, root: sk.root, dmg: d, armAt: z.now() + 0.4, until: z.now() + 25, ver: 1 }));
  },
  pierce(z, p, sk, rank, a, tx, ty, ct) {
    z.after(ct * 0.8, () => { if (!p.dead && p.zone === z) fireArrows(z, p, sk, rank, a, 1, 0.15); });
  },
  rain(z, p, sk, rank, a, tx, ty, ct) {
    const r = sk.radius * (p.stats.talents.has('stormquiver') ? 1.41 : 1);
    z.addArea({ x: tx, y: ty, r, dur: sk.dur, every: sk.dur / sk.ticks, delay: 0.3, kind: 'rain', fn: (ar) => {
      hitList(z, p, z.monstersInCircle(ar.x, ar.y, ar.r), sk, rank, { arrow: true });
    } });
  },
  ember(z, p, sk, rank, a, tx, ty, ct) {
    z.after(ct * 0.5, () => {
      if (p.dead || p.zone !== z) return;
      const n = p.stats.talents.has('twinember') ? 2 : 1;
      const extra = p.stats.powers.has('extraProj') ? 2 : 0;
      const tot = n + extra;
      const spread = tot > 1 ? 0.16 * (tot - 1) : 0;
      for (let i = 0; i < tot; i++) launch(z, p, sk, rank, p.x, p.y, tot === 1 ? a : a - spread / 2 + spread * i / (tot - 1));
    });
  },
  flare(z, p, sk, rank, a, tx, ty, ct) {
    const nova = p.stats.talents.has('supernova') ? 1.6 : 1;
    z.after(ct * 0.4, () => {
      if (p.dead || p.zone !== z) return;
      z.emit(p.x, p.y, ['fx', 'flare', fx1(p.x), fx1(p.y), sk.radius * nova]);
      hitList(z, p, z.monstersInCircle(p.x, p.y, sk.radius * nova), sk, rank, { mult: nova, each: (m) => { if (!m.boss) { m.stunUntil = z.now() + sk.stun; m.act = null; if (m.state === 'charging') m.state = 'idle'; } } });
    });
  },
  mend(z, p, sk, rank, a, tx, ty, ct) {
    const mul = p.stats.talents.has('lightkeeper') ? 1.5 : 1;
    const frac = (sk.heal + sk.perRank * (rank - 1)) * mul;
    z.emit(p.x, p.y, ['fx', 'mend', fx1(p.x), fx1(p.y), sk.radius]);
    for (const o of z.world.partyMembersNear(p, z, sk.radius, true)) {
      if (o.dead) continue;
      z.healPlayer(o, o.stats.maxHp * frac);
      o.hot = { per: o.stats.maxHp * frac * 0.3 / 4, until: z.now() + 4 };
      if (p.stats.talents.has('ward')) { o.shieldAmt = o.stats.maxHp * 0.2; o.shieldUntil = z.now() + 6; }
    }
  },
  blink(z, p, sk, rank, a, tx, ty, ct) {
    const [lx, ly] = z.grid.castFree(p.x, p.y, tx, ty, 0.42);
    const ox = p.x, oy = p.y;
    z.emit(ox, oy, ['fx', 'blink_out', fx1(ox), fx1(oy)]);
    p.forced = { x: lx, y: ly, at: z.now() + 0.1 };
    z.after(0.1, () => {
      if (p.dead || p.zone !== z) return;
      p.x = lx; p.y = ly; p.forced = null; z.world.forcePos(p, true);
      z.emit(lx, ly, ['fx', 'blink_in', fx1(lx), fx1(ly)]);
      const [d] = rollHit(p, sk, rank, 0.6);
      for (const m of z.monstersInCircle(ox, oy, 2.2)) z.hitMonster(m, d, 'fire', p, {});
    });
    return { x: lx, y: ly };
  },
  pillar(z, p, sk, rank, a, tx, ty, ct) {
    z.emit(tx, ty, ['fx', 'pillar_warn', fx1(tx), fx1(ty), sk.radius, 0, sk.delay]);
    z.after(sk.delay, () => {
      z.emit(tx, ty, ['fx', 'pillar', fx1(tx), fx1(ty), sk.radius]);
      hitList(z, p, z.monstersInCircle(tx, ty, sk.radius), sk, rank, { each: (m) => z.addDot(m, 4 + p.level, 3, 'fire', p) });
    });
  },
  sentinel(z, p, sk, rank, a, tx, ty, ct) {
    const max = p.stats.talents.has('choir') ? 2 : 1;
    const mine = [...z.summons.values()].filter(s => s.owner === p);
    while (mine.length >= max) { const s = mine.shift(); z.summons.delete(s.id); }
    const [x, y] = z.grid.walkable(tx, ty) ? [tx, ty] : z.grid.castFree(p.x, p.y, tx, ty, 0.3);
    const id = z.world.nextId();
    const dur = sk.dur * (p.stats.talents.has('choir') ? 1.5 : 1);
    const mult = skillDamageMult(sk, rank) * (1 + p.stats.spellPct / 100) * (p.film ? 1.2 : 1);
    z.summons.set(id, { id, k: 's', kind: 'sentinel', x, y, facing: 0, owner: p, until: z.now() + dur, next: z.now() + 0.6, dmg: mult, ver: 1, stats: p.stats });
    z.emit(x, y, ['fx', 'sentinel_summon', fx1(x), fx1(y)]);
  },
};

// Validate and perform a skill. Returns null on success or a reason string.
export function useSkill(z, p, id, tx, ty) {
  if (!Object.hasOwn(SKILLS, id)) return 'unknown';
  const sk = SKILLS[id];
  const now = z.now();
  if (!sk || sk.cls !== p.cls) return 'unknown';
  const rank = skillRank(p, p.stats, id);
  if (rank < 1) return 'Not learned';
  if (p.dead) return 'dead';
  if (p.inTown) return 'You cannot fight in town';
  if (p.stunUntil > now) return 'Stunned';
  if (now < p.busyUntil - 0.1) return 'busy';
  if (now < (p.cds[id] || 0) - 0.1) return 'Not ready';
  if (p.mp < sk.cost) return `Not enough ${p.resName}`;
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) return 'bad target';
  // clamp target to range
  let dx = tx - p.x, dy = ty - p.y;
  let d = Math.hypot(dx, dy);
  if (d < 0.01) { dx = Math.cos(p.facing); dy = Math.sin(p.facing); d = 1; tx = p.x + dx; ty = p.y + dy; }
  const range = sk.range || 1;
  if (sk.target === 'point' && d > range) { tx = p.x + dx / d * range; ty = p.y + dy / d * range; }
  const a = Math.atan2(dy, dx);
  p.facing = a;
  const ct = sk.cast / (1 + p.stats.atkSpeed / 100);
  p.busyUntil = Math.max(now, p.busyUntil) + ct;
  let cd = sk.cd * (1 - p.stats.cdr / 100);
  if ((id === 'roll' || id === 'blink' || id === 'leap') && p.stats.powers.has('shadowstep')) cd *= 0.5;
  if (id === 'roll' && p.stats.talents.has('fleetfoot')) cd *= 0.5;
  p.cds[id] = Math.max(now, p.cds[id] || 0) + cd;
  p.mp -= sk.cost;
  if (p.recallAt) { p.recallAt = 0; z.world.sendTo(p, { t: 'recall', state: 'cancel' }); }
  const res = HANDLERS[id](z, p, sk, rank, a, tx, ty, ct) || null;
  const ex = res ? [fx1(res.x), fx1(res.y)] : [fx1(tx), fx1(ty)];
  z.emit(p.x, p.y, ['cast', p.id, id, ex[0], ex[1], +a.toFixed(3), +ct.toFixed(3)]);
  if (p.stats.powers.has('echo') && !sk.target !== 'self' && ['strike', 'bash', 'shot', 'multi', 'pierce', 'ember', 'pillar', 'flare', 'quake', 'rain'].includes(id) && rnd.chance(0.15)) {
    z.after(ct + 0.05, () => { if (!p.dead && p.zone === z) { HANDLERS[id](z, p, sk, rank, a, tx, ty, ct); z.emit(p.x, p.y, ['cast', p.id, id, ex[0], ex[1], +a.toFixed(3), +ct.toFixed(3), 1]); } });
  }
  return null;
}
