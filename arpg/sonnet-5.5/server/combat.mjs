// Damage, healing, statuses, kills, XP and loot.
import { ELEMENTS, TICK_DT } from '../shared/consts.js';
import { MONSTERS, monsterXp, monsterArmor, monsterDmg } from '../shared/game/monsters.js';
import { armorReduction, xpMult } from '../shared/stats.js';
import { genItem, rollRarity } from '../shared/game/items.js';
import { moveCircle, nearestOpen } from '../shared/physics.js';
import * as Mon from './monsters.mjs';
import * as Boss from './boss.mjs';
import * as Skills from './skills.mjs';
import * as Social from './social.mjs';

const EL = Object.fromEntries(ELEMENTS.map((e, i) => [e, i]));

export function partyAllies(w, p, radius) {
  if (!p.partyId) return [];
  const party = w.parties.get(p.partyId); if (!party) return [];
  const out = [];
  for (const id of party.members) { const o = w.players.get(id); if (o && o !== p && !o.dead && Math.hypot(o.x - p.x, o.y - p.y) <= radius) out.push(o); }
  return out;
}

// ---------------- player -> monster ----------------
export function playerDamage(w, p, m, mult, el, o = {}) {
  if (m.dead || m.untargetable) return 0;
  const S = p.S, t = w.time;
  let dmg = (S.wMin + w.rng() * (S.wMax - S.wMin) + 3 + 1.8 * p.ch.level) * mult;
  let pct = S.dmgPct;
  const elp = { fire: S.fireP, cold: S.coldP, light: S.lightP, poison: S.poisonP }[el]; if (elp) pct += elp;
  for (const b of p.buffs) if (b.k === 'dmg' && b.until > t) pct += b.v * 100;
  const allies = partyAllies(w, p, 12);
  if (allies.length) {
    pct += Math.min(4, allies.length) * (S.allyDmg || 0);
    if (S.pw.partybanner) pct += Math.min(4, allies.length) * 5;
    let aura = 0, auraCrit = 0;
    for (const a of allies) { if (a.S.auraDmg > aura) aura = a.S.auraDmg; if (a.S.auraCrit > auraCrit) auraCrit = a.S.auraCrit; }
    pct += aura; o._auraCrit = auraCrit;
  }
  if (S.execute && m.hp < m.maxHp * 0.3) pct += S.execute;
  if (S.pw.lastlight && p.hp < p.S.maxHp * 0.5) pct += 15;
  if (S.pw.shadowarrows && o.proj) pct += 20;
  dmg *= 1 + pct / 100;
  if (m.markUntil > t) dmg *= 1 + m.markVuln;
  if (m.brittleUntil > t && (el === 'fire' || el === 'light')) dmg *= 1 + m.brittleAmt;
  // resonance: multiple players hitting the same monster
  m.hitBy.set(p.id, t);
  let n = 0; for (const [, ht] of m.hitBy) if (ht > t - 8) n++;
  if (n >= 2) { dmg *= 1 + Math.min(0.3, 0.1 * (n - 1)); if (t - (m.resoAt || 0) > 3) { m.resoAt = t; w.emit('reso', m.x, m.y, m.id, n); } }
  // crit
  let crit = false;
  if (!o.noCrit) {
    const cc = Math.min(90, S.critChance + (o._auraCrit || 0));
    if (o.alwaysCrit && m.markUntil > t && m.markSrc === p.id) crit = true; else crit = w.rng() * 100 < cc;
    if (crit) dmg *= S.critMult;
  }
  const dealt = dealToMonster(w, m, dmg, p, el, { crit, dot: o.dot, noKnock: o.noKnock });
  if (dealt <= 0 && m.dead === false && !o.dot) { /* fully blocked */ }
  // on-hit effects
  p.lastCombat = t;
  if (!o.dot) {
    if (o.gen && p.ch.cls === 'warden') p.res = Math.min(p.S.maxRes, p.res + o.gen * (1 + S.furyGain / 100));
    if (o.basic && p.ch.cls === 'warden' && !o.proj) healPlayer(w, p, p.S.maxHp * 0.008, true);     // frontline sustain: each Cleave hit mends a little
    if (S.leech) { const heal = dealt * S.leech / 100; healPlayer(w, p, heal, true); if (S.pw.bloodshare) for (const a of partyAllies(w, p, 10)) healPlayer(w, a, heal * 0.4, true); }
    if (o.basic && S.poisonTips) addDot(w, m, p, mult * 0.4 * (S.dmgBase) / 3, 3, 'poison');
    if (S.chillTouch && el === 'cold') { applySlow(m, 0.25, 2); }
    if (!o.noProc) {
      if (S.pw.unlitdrain && w.rng() < 0.2) Skills.unlight(w, p, m);
      if (crit && S.pw.stormcrit && w.rng() < 0.5) Skills.chainFrom(w, p, m, 0.7, 3, el);
      if (S.pw.firetrail && el === 'fire' && w.rng() < 0.35) Skills.fireZone(w, p, m.x, m.y, 2.2, 3, 0.4);
    }
  }
  return dealt;
}

export function dealToMonster(w, m, dmg, src, el, o = {}) {
  const t = w.time, def = m.def;
  // mitigation
  if (el === 'phys') { const ar = monsterArmor(def, m.lvl); dmg *= 1 - ar / (ar + 60 + 8 * m.lvl); }
  else if (def.res && def.res[el]) dmg *= 1 - def.res[el];
  if (m.guardUntil > t) dmg *= 1 - m.guardDr;
  if (m.phaseUntil > t) dmg *= 0.12;
  if (m.elite?.thorns && src && src.type === 'p') { /* reflect handled below */ }
  // multiplayer scaling: more attackers => more effective HP
  if (m.boss) dmg /= Boss.hpScale(w, m);
  else if (src && src.type === 'p') { let n = 0; for (const [, ht] of m.hitBy) if (ht > t - 10) n++; dmg /= 1 + 0.45 * (Math.min(5, Math.max(1, n)) - 1); }
  if (m.shieldAmt > 0 && m.shieldUntil > t) { const ab = Math.min(m.shieldAmt, dmg); m.shieldAmt -= ab; dmg -= ab; if (m.shieldAmt <= 0) m.shieldAmt = 0; }
  dmg = Math.max(0, dmg);
  const wasHp = m.hp;
  m.hp -= dmg;
  if (m.boss) { const fl = Boss.hpFloor(m); if (m.hp < fl) m.hp = fl; }
  if (src && src.type === 'p') {
    m.threat.set(src.id, (m.threat.get(src.id) || 0) + dmg * (src.tauntMul || 1) + 1);
    m.lastHitBy = src.id; m.hitBy.set(src.id, t);
    if (m.elite?.thorns) { const refl = dmg * m.elite.thorns; hurtPlayer(w, src, refl, 'phys', m, { aoe: true, noThorns: true }); }
    if (m.elite?.leech && dmg > 0) m.hp = Math.min(m.maxHp, m.hp + dmg * 0.15);
  }
  m.dt = w.tick;
  if (dmg > 0 || o.show) w.emit('h', m.x, m.y, m.id, Math.round(dmg), o.crit ? 1 : 0, EL[el] ?? 0, src ? src.id : 0, o.dot ? 1 : 0);
  if (m.hp <= 0 && !m.dead) { m.hp = 0; killMonster(w, m, src); return dmg; }
  // flinch
  if (dmg > 0 && !o.dot && !m.boss && m.act == null && t > m.hitUntil + 0.25) { m.hitUntil = t + 0.2; m.state = 5; m.dt = w.tick; }
  Mon.onHurt(w, m, src, dmg);
  return dmg;
}
export function addDot(w, m, p, dps, dur, el) {
  if (m.dead) return;
  m.dots.push({ src: p.id, dps, until: w.time + dur, el, next: w.time + 0.5, lvl: p.ch.level });
  if (m.dots.length > 12) m.dots.shift();
}
export function applyStun(w, m, dur) {
  if (m.dead) return;
  if (m.boss) return;
  if (m.elite) dur *= 0.6;
  const t = w.time;
  m.stunUntil = Math.max(m.stunUntil || 0, t + dur);
  m.act = null; m.state = 6; m.dt = w.tick;
  w.emit('st', m.x, m.y, m.id, dur);
}
export function applySlow(m, amt, dur, t = null) {
  const w = m.world; const now = w ? w.time : 0;
  m.slowAmt = Math.max(m.slowUntil > now ? m.slowAmt : 0, amt); m.slowUntil = Math.max(m.slowUntil || 0, now + dur);
  if (m.boss) m.slowAmt = Math.min(m.slowAmt, amt * 0.5);
}
export function knock(w, e, fx, fy, dist) {
  if (e.boss || dist <= 0) return;
  let dx = e.x - fx, dy = e.y - fy; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  const grid = e.type === 'm' ? w.map.msolid : w.map.solid;
  const o = moveCircle(w.map, grid, e.x, e.y, dx * dist, dy * dist, e.r);
  e.x = o[0]; e.y = o[1]; e.dt = w.tick;
  if (e.type === 'p') e.dirtyForce = true;
}

// ---------------- monster -> player ----------------
export function hurtPlayer(w, p, amount, el, src, o = {}) {
  const t = w.time;
  if (p.dead || p.invulnUntil > t || !p.joined || p.godMode) return 0;
  if (p.inTown) return 0;
  const S = p.S;
  if (!o.aoe) {
    if (S.dodge && w.rng() * 100 < S.dodge) { w.emit('dg', p.x, p.y, p.id); return 0; }
    if (S.block && w.rng() * 100 < S.block) { amount *= 0.3; w.emit('blk', p.x, p.y, p.id); }
  }
  if (el === 'phys') amount *= 1 - armorReduction(S.armor, src?.lvl || p.ch.level);
  else amount *= 1 - (S.res[el] || 0) / 100;
  let dr = 0;
  for (const b of p.buffs) if (b.k === 'dr' && b.until > t) dr += b.v;
  if (S.pw.lastlight && p.hp < S.maxHp * 0.5) dr += 0.15;
  if (S.pw.partybanner) { /* armor part via allies */ }
  { const allies = partyAllies(w, p, 12); let ad = 0; for (const a of allies) if (a.S.auraArmor > ad) ad = a.S.auraArmor; if (ad) dr += ad / 200; if (S.pw.partybanner) dr += Math.min(4, allies.length) * 0.03; }
  amount *= Math.max(0.2, 1 - dr);
  if (src?.dmgMul) amount *= src.dmgMul;
  amount = Math.max(1, amount);
  // barrier
  if (p.barrier > 0) { const ab = Math.min(p.barrier, amount); p.barrier -= ab; amount -= ab; }
  if (p.filmSafe && amount > 0) { amount = Math.max(0, Math.min(amount, p.hp - p.S.maxHp * 0.15)); }   // film sandbox only: the showcase heroes never fall
  p.lastCombat = t; p.lastHurt = t;
  if (p.recall) { p.recall = null; p.msg('Recall interrupted.', 'warn'); }
  if (amount > 0) {
    p.hp -= amount;
    w.emit('ph', p.x, p.y, p.id, Math.round(amount), EL[el] ?? 0, src ? src.id : 0);
    if (p.ch.cls === 'warden') p.res = Math.min(p.S.maxRes, p.res + 4 * (1 + S.furyGain / 100));
  }
  // thorns
  if (!o.noThorns && src && src.type === 'm' && src.hitBy && !src.dead && !o.aoe) {
    const th = S.thorns + (S.thornsLvl ? 15 + 4 * p.ch.level : 0) + (S.pw.tidal ? amount * 0.12 : 0);
    for (const b of p.buffs) if (b.k === 'reflect' && b.until > t) { /* handled below */ }
    if (th > 0) dealToMonster(w, src, th, p, 'phys', { show: false });
    for (const b of p.buffs) if (b.k === 'reflect' && b.until > t) dealToMonster(w, src, amount * b.v, p, 'phys', {});
    if (S.pw.tidal) applySlow(src, 0.3, 2);
  }
  // talent: unyielding
  if (S.unyielding && p.hp < S.maxHp * 0.35 && p.hp > 0 && t - p.unyieldAt > 25) { p.unyieldAt = t; addBarrier(p, S.maxHp * 0.3, 6); }
  if (p.hp <= 0) {
    if (S.immortal && t - p.immortalAt > 90) { p.immortalAt = t; p.hp = S.maxHp * 0.4; p.msg('The Immortal Flame saves you!', 'good'); w.emit('im', p.x, p.y, p.id); }
    else killPlayer(w, p, src);
  }
  return amount;
}
export function healPlayer(w, p, amt, quiet) {
  if (p.dead) return;
  amt = Math.min(amt, p.S.maxHp - p.hp);
  if (amt < 0.5) return;
  p.hp += amt;
  if (!quiet || amt > 5) w.emit('hl', p.x, p.y, p.id, Math.round(amt));
}
export function addBarrier(p, amt, dur) { p.barrier = Math.min(p.S.maxHp, p.barrier + amt); p.barrierUntil = p.world.time + dur; }

export function killPlayer(w, p, src) {
  if (p.dead) return;
  p.dead = true; p.hp = 0; p.deadAt = w.time; p.dash = null; p.channel = null; p.recall = null; p.rv = null; p.ch.deaths++;
  p.dirtyForce = true; w.stats.deaths++;
  w.emit('pd', p.x, p.y, p.id, src ? src.id : 0);
  p.msg(src && src.def ? `You were slain by ${src.name || src.def.name}.` : 'You have died.', 'bad');
  Social.cancelTrade(w, p);
  p.sendObj({ k: 'dead' });
  p.save(false);
  // monsters drop their targeting
  for (const m of w.monsters.values()) if (m.target === p.id) { m.target = 0; m.threat.delete(p.id); }
}

// ---------------- kills, xp, loot ----------------
export function killMonster(w, m, killer) {
  if (m.dead) return;
  m.dead = true; m.state = 7; m.diedAt = w.time; m.act = null; m.dt = w.tick; m.hp = 0;
  const t = w.time;
  w.stats.kills++;
  w.emit('d', m.x, m.y, m.id, m.def.family);
  // contributors
  const contrib = new Map();
  for (const [pid, ht] of m.hitBy) { if (ht < t - (m.boss ? 1e6 : 40)) continue; const pl = w.players.get(pid); if (pl && !pl.dead) contrib.set(pid, pl); }
  if (killer && killer.type === 'p' && !killer.dead) contrib.set(killer.id, killer);
  // party members nearby share credit
  for (const pl of [...contrib.values()]) {
    if (!pl.partyId) continue;
    const party = w.parties.get(pl.partyId); if (!party) continue;
    for (const id of party.members) { const o = w.players.get(id); if (o && !o.dead && !contrib.has(id) && Math.hypot(o.x - m.x, o.y - m.y) < 45) contrib.set(id, o); }
  }
  const n = contrib.size;
  const champ = !!m.elite || m.boss;
  const baseXp = monsterXp(m.def, m.lvl) * (m.elite ? 2.5 : 1) * (m.summoned ? 0.2 : 1);
  for (const pl of contrib.values()) {
    const xp = baseXp * xpMult(pl.ch.level, m.lvl) * (1 + 0.12 * (n - 1));
    pl.gainXp(xp, m.lvl);
    pl.ch.kills++;
    pl.sendObj({ k: 'kill', id: m.id, kind: m.kind, xp: Math.round(xp), champ: champ ? 1 : 0 });
    // on-kill effects
    const S = pl.S;
    if (S.lifeKill) healPlayer(w, pl, S.lifeKill, true);
    if (S.resKill) pl.res = Math.min(S.maxRes, pl.res + S.resKill);
    if (S.siphon) { pl.res = Math.min(S.maxRes, pl.res + 6); healPlayer(w, pl, S.maxHp * 0.02, true); }
    if (S.barrierKill) addBarrier(pl, S.maxHp * S.barrierKill / 100, 6);
    if (S.pw.resetkill && champ) { pl.cd = {}; pl.evq.push(['cdr']); }
    if (S.pw.cindernova && w.rng() < 0.3) Skills.corpseExplode(w, pl, m);
    // marks jump
    if (m.markUntil > t && m.markSrc === pl.id && m.markSpread) Skills.spreadMark(w, pl, m);
    if (m.markUntil > t && m.markSrc === pl.id && pl.ch.cls === 'stalker') pl.res = Math.min(S.maxRes, pl.res + 30);
  }
  // loot
  for (const pl of contrib.values()) dropLoot(w, m, pl, n);
  Mon.onDeath(w, m, killer);
  if (m.boss) Boss.onDeath(w, m, [...contrib.values()]);
  if (m.dots) m.dots.length = 0;
}

export function dropLoot(w, m, pl, n) {
  const mf = pl.S.mf, gf = pl.S.gf;
  const def = m.def;
  const rng = () => w.rng();
  const tier = m.boss ? 'boss' : m.event ? 'boss' : m.elite ? 'champion' : 'normal';
  const lvl = m.lvl;
  const ilvl = Math.max(1, Math.round(lvl) + (m.elite ? 1 : 0) + (m.boss ? 4 : 0));
  const scatter = () => { const o = nearestOpen(w.map, w.map.solid, m.x + (rng() - 0.5) * 3.2, m.y + (rng() - 0.5) * 3.2, 0.35); return { x: o[0], y: o[1] }; };
  // gold
  const goldBase = (3 + lvl * 2.6) * (0.6 + rng() * 0.8) * (m.elite ? 3 : 1) * (m.boss ? 30 : 1) * (m.summoned ? 0.2 : 1) * (1 + gf / 100);
  if (rng() < (m.boss ? 1 : m.elite ? 1 : 0.55)) { const s = scatter(); pl.addDrop({ gold: Math.max(1, Math.round(goldBase)), x: s.x, y: s.y }); }
  // items
  if (!pl.ch.starter && !m.summoned && !m.boss) {
    pl.ch.starter = 1;
    const STARTER = { warden: ['sword', 'axe', 'mace', 'plate', 'helm', 'gauntlets', 'greaves', 'shield'], stalker: ['bow', 'longbow', 'leather', 'hood', 'gloves', 'boots', 'quiver'], emberist: ['staff', 'wand', 'robe', 'cap', 'gloves', 'boots', 'orb', 'tome'] }[pl.ch.cls];
    const it = genItem(rng, Math.max(1, ilvl), { rarity: 1, cls: pl.ch.cls, base: STARTER[Math.floor(rng() * STARTER.length)] });
    const s0 = scatter(); pl.addDrop({ item: it, x: s0.x, y: s0.y, from: 'starter' });
  }
  let count = 0;
  const partyBonus = 1 + 0.1 * (n - 1);
  if (m.boss) count = 4 + (rng() < 0.5 ? 1 : 0) + Math.min(2, n - 1);
  else if (m.event) count = 3 + (rng() < 0.5 ? 1 : 0) + Math.min(2, n - 1);
  else if (m.elite) count = (rng() < 0.9 ? 1 : 0) + (rng() < 0.45 ? 1 : 0);
  else if (!m.summoned && rng() < 0.17 * partyBonus * (1 + mf / 400)) count = 1;
  for (let i = 0; i < count; i++) {
    const s = scatter();
    const it = genItem(rng, ilvl, { src: tier, mf, cls: pl.ch.cls, boss: m.boss, rarity: (m.boss && i === 0) ? 3 : (m.event && i === 0 && rng() < 0.55) ? 3 : undefined });
    pl.addDrop({ item: it, x: s.x, y: s.y, from: m.kind });
  }
  if (!m.summoned && rng() < (m.elite ? 0.4 : 0.07)) { const s = scatter(); pl.addDrop({ pot: rng() < 0.65 ? 'hp' : 'mp', x: s.x, y: s.y }); }
}

// ---------------- periodic party auras (relic: Lantern of the Lost, affix: Lamplighter) ----------------
export function partyAuras(w) {
  for (const p of w.players.values()) {
    if (!p.joined || p.dead) continue;
    const S = p.S;
    const pct = S.pw.lanternaura ? 0.015 : 0, flat = S.auraRegen || 0;
    if (!pct && !flat) continue;
    for (const a of partyAllies(w, p, 12)) healPlayer(w, a, (a.S.maxHp * pct + flat) * 0.5, true);
  }
}

// ---------------- periodic status processing ----------------
export function updateStatuses(w) {
  const t = w.time;
  for (const m of w.active) {
    if (m.dead) continue;
    if (m.dots.length) {
      for (let i = m.dots.length - 1; i >= 0; i--) {
        const d = m.dots[i];
        if (t >= d.next) {
          d.next += 0.5;
          const src = w.players.get(d.src);
          dealToMonster(w, m, d.dps * 0.5, src || { type: 'x' }, d.el, { dot: true, show: true });
          if (m.dead) break;
        }
        if (t >= d.until) m.dots.splice(i, 1);
      }
    }
  }
  // party member hp trickle handled in social
}
