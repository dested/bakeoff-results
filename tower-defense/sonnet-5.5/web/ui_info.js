// LAST REEF — pure data helpers for the HUD (no DOM). Everything here reads sim/data objects and returns plain values.
import { TOWERS, ENEMIES, WAVES, CFG, hpScale, bountyScale, enemyTags } from './data.js';
import { computeStats, upgradeChoices } from './sim.js';

export const MODE_LABEL = { first: 'First', last: 'Last', strong: 'Strongest', weak: 'Weakest', close: 'Closest' };
export const MODE_HINT = {
  first: 'furthest along the road (closest to the Heart)',
  last: 'newest arrival, furthest from the Heart',
  strong: 'highest current health',
  weak: 'lowest current health',
  close: 'nearest to this tower',
};

export const r0 = (n) => Math.round(n);
export const f1 = (n) => String(Math.round(n * 10) / 10);
export const num = (n) => Math.floor(n + 1e-6).toLocaleString('en-US');
export function mmss(sec) { sec = Math.max(0, Math.floor(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
export const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
export const tierLabel = (t) => (t.level === 0 ? 'Tier 0' : t.level === 1 ? 'Tier 1' : `Tier ${t.level}${t.branch ? t.branch.toUpperCase() : ''}`);

// does this tower deal damage?
export function dealsDamage(t) {
  if (t.type === 'lantern') return false;
  if (t.type === 'clam') return !!t.s.snapCd;
  if (t.type === 'jelly') return !!t.s.dps;
  return true;
}

export function hitsLabel(type, s) {
  if (type === 'lantern') return 'Boosts allies, reveals invisible';
  if (type === 'jelly') return 'Slows everything in range, reveals invisible';
  if (type === 'clam') return s.snapCd ? 'Seabed + surface (snap)' : 'Economy only';
  if (s.ground && s.air) return 'Seabed + surface';
  if (s.ground) return 'Seabed only';
  if (s.air) return 'Surface only';
  return '—';
}

// stat cells for a tower of `type` with stats `s`; `t` is the live tower (buffs) or null (catalog)
export function statCells(type, s, t) {
  const bR = t ? t.bRate : 1, bD = t ? t.bDmg : 1, bG = t ? t.bRange : 1;
  const range = { k: 'Range', v: r0(t ? t.range : s.range), buff: bG > 1.001 };
  const rate = (cd) => ({ k: 'Rate', v: f1(bR / cd) + '/s', buff: bR > 1.001 });
  switch (type) {
    case 'shrimp': return [range,
      { k: 'Damage', v: r0(s.dmg * bD), sub: s.multi > 1 ? `×${s.multi} targets` : s.crit ? `${r0(s.crit * 100)}% crit` : s.splash ? 'splash' : '', buff: bD > 1.001 }, rate(s.cd)];
    case 'urchin': return [range,
      { k: 'Damage', v: r0(s.dmg * bD), sub: s.mine ? 'pulse + mines' : s.volley ? 'pulse + volley' : 'hits all near', buff: bD > 1.001 }, rate(s.cd)];
    case 'cone': return [range,
      { k: 'Damage', v: r0(s.dmg * bD), sub: `${r0(s.pierce * 100)}% pierce`, buff: bD > 1.001 }, rate(s.cd)];
    case 'jelly': return [range, { k: 'Slow', v: r0(s.slow * 100) + '%', sub: s.dps ? `burn ${r0(s.dps)}/s` : s.clump ? 'drags' : '' }, rate(s.cd)];
    case 'eel': return [range,
      { k: 'Damage', v: r0(s.dmg * bD), sub: `chain ×${s.chain + 1}`, buff: bD > 1.001 }, rate(s.cd)];
    case 'archer': return [range,
      { k: 'Damage', v: r0(s.dmg * bD), sub: s.ground ? '60% vs seabed' : 'surface only', buff: bD > 1.001 }, rate(s.cd)];
    case 'lantern': return [range,
      { k: 'Fire rate', v: '+' + r0(s.rate * 100) + '%' }, { k: 'Damage', v: s.dmgB ? '+' + r0(s.dmgB * 100) + '%' : '—' }];
    case 'clam': return [
      { k: 'Income', v: '+' + s.income, sub: 'per wave' },
      { k: 'Interest', v: s.interest ? r0(s.interest * 100) + '%' : '—', sub: s.interest ? `max +${s.interestCap}` : '' },
      { k: s.snapCd ? 'Snap' : 'Range', v: s.snapCd ? r0(s.snapDmg * bD) : r0(s.range), sub: s.snapCd ? `every ${f1(s.snapCd)}s` : '' }];
    default: return [range];
  }
}

export function alliesInRange(game, t) {
  let n = 0;
  for (const o of game.towers) if (o !== t && (o.x - t.x) ** 2 + (o.y - t.y) ** 2 <= t.range * t.range) n++;
  return n;
}
export function enemiesInRange(game, t, r) {
  let n = 0; r = (r || t.range) ** 2;
  for (const e of game.enemies) if (!e.dead && (e.x - t.x) ** 2 + (e.y - t.y) ** 2 <= r) n++;
  return n;
}

// second row of the live inspector
export function liveRow2(game, t) {
  const s = t.s;
  if (t.type === 'lantern') {
    return [
      { k: 'Range bonus', v: s.rangeB ? '+' + r0(s.rangeB * 100) + '%' : '—' },
      { k: 'Allies', v: String(alliesInRange(game, t)) },
      { k: 'Foes lit', v: String(enemiesInRange(game, t)) },
    ];
  }
  if (t.type === 'clam' && !s.snapCd) {
    return [{ k: 'Invested', v: num(t.invested) }, { k: 'Sells for', v: num(game.sellValue(t)) }, { k: 'Wave pay', v: '+' + num(s.income + (s.interest ? Math.min(s.interestCap, game.gold * s.interest) : 0)) }];
  }
  return [
    { k: 'DPS', v: dealsDamage(t) ? num(t.dps) : '—', big: true },
    { k: 'Dealt', v: num(t.dmgTotal) },
    { k: 'Kills', v: num(t.kills) },
  ];
}

// what is it doing right now?
export function activity(game, t) {
  const s = t.s;
  if (t.disabledT > 0) return { k: 'disabled', head: `ENTANGLED ${t.disabledT.toFixed(1)}s`, sub: 'A ghost net holds this tower offline. Killing the net frees it sooner.' };
  const tgt = t.target ? game.enemies.find((e) => e.id === t.target && !e.dead) : null;
  const recent = game.t - t.lastShot < Math.max(1.4, s.cd * 1.6 || 1.4);
  switch (t.type) {
    case 'lantern': {
      const a = alliesInRange(game, t), l = enemiesInRange(game, t);
      if (!a && !l) return { k: 'idle', head: 'GLOWING', sub: 'No allies in range. Place it right beside other towers.' };
      return { k: 'support', head: 'GLOWING', sub: `Speeding up ${a} tower${a === 1 ? '' : 's'}${l ? ` · lighting ${l} foe${l === 1 ? '' : 's'}` : ''}` };
    }
    case 'clam': {
      if (s.snapCd && t.state === 'active' && recent) return { k: 'fire', head: 'SNAPPING', sub: 'Slamming shut on enemies nearby' };
      return { k: 'income', head: 'GROWING PEARLS', sub: `+${s.income}${s.interest ? ` +${r0(s.interest * 100)}% interest` : ''} gold at the start of every wave` };
    }
    case 'jelly': {
      const n = enemiesInRange(game, t);
      if (n) return { k: 'fire', head: 'PULSING', sub: `Slowing ${n} enem${n === 1 ? 'y' : 'ies'} in the field` };
      return { k: 'idle', head: 'IDLE', sub: 'Nothing in range' };
    }
  }
  if (t.state === 'blind') return { k: 'blind', head: 'BLIND', sub: 'An invisible enemy is in range but cannot be targeted. A Lanternfish or Moon Jelly covering this spot lights it up.' };
  if (t.state === 'unreach') {
    return { k: 'unreach', head: "CAN'T REACH", sub: !s.ground && s.air ? 'Seabed enemies in range: this tower only hits the surface.' : s.ground && !s.air ? 'Surface enemies in range: this tower only hits the seabed.' : 'Enemies in range it cannot hit.' };
  }
  if (t.state === 'active' && recent) {
    let sub = tgt ? `${tgt.def.name} · ${r0((tgt.hp / tgt.maxHp) * 100)}% HP` : t.type === 'urchin' ? 'Spines hitting everything nearby' : 'Shooting';
    if (t.type === 'urchin' && s.mine) {
      let m = 0; for (const z of game.zones) if (z.owner === t && z.kind === 'mine') m++;
      sub += ` · mines ${m}/${s.mineMax}`;
    }
    return { k: 'fire', head: 'FIRING', sub };
  }
  let sub = 'Nothing in range';
  if (t.type === 'urchin' && s.mine) {
    let m = 0; for (const z of game.zones) if (z.owner === t && z.kind === 'mine') m++;
    sub += ` · mines armed ${m}/${s.mineMax}`;
  }
  return { k: 'idle', head: 'IDLE', sub };
}

export function buffLines(t) {
  const out = [];
  if (t.bRate > 1.001) out.push(`Lantern light: +${r0((t.bRate - 1) * 100)}% fire rate`);
  if (t.bDmg > 1.001) out.push(`+${r0((t.bDmg - 1) * 100)}% damage`);
  if (t.bRange > 1.001) out.push(`+${r0((t.bRange - 1) * 100)}% range`);
  return out;
}

// after-upgrade preview: changed range / damage / rate
export function upgradeDeltas(t, code) {
  const a = t.s, b = computeStats(t.type, [...t.ups, code]);
  const out = [];
  const add = (label, x, y, fmt = r0) => { if (Math.abs(x - y) > 1e-6) out.push({ label, from: fmt(x), to: fmt(y), up: y > x }); };
  add('Range', a.range * t.bRange, b.range * t.bRange);
  if (t.type === 'clam') add('Income', a.income, b.income);
  else if (t.type === 'lantern') { add('Rate', a.rate * 100, b.rate * 100, (v) => '+' + r0(v) + '%'); add('Dmg', a.dmgB * 100, b.dmgB * 100, (v) => '+' + r0(v) + '%'); }
  else if (t.type === 'jelly') { add('Slow', a.slow * 100, b.slow * 100, (v) => r0(v) + '%'); add('Burn', a.dps, b.dps); }
  else {
    add('Dmg', a.dmg * t.bDmg, b.dmg * t.bDmg);
    if (Math.abs(a.cd - b.cd) > 1e-6) out.push({ label: 'Rate', from: f1(t.bRate / a.cd), to: f1(t.bRate / b.cd), up: b.cd < a.cd });
  }
  return out.slice(0, 3);
}

// -------------------------------------------------------------- waves
export function wavePreview(n) {
  const w = WAVES[n]; if (!w) return null;
  const map = new Map();
  let total = 0, hp = 0, boss = false;
  for (const g of w) {
    const def = ENEMIES[g.type]; if (!def) continue;
    let r = map.get(g.type);
    if (!r) { r = { type: g.type, def, count: 0, hpEach: def.hp * hpScale(n) * g.hpMul, tags: enemyTags(def), boss: !!def.boss }; map.set(g.type, r); }
    r.count += g.count; total += g.count; hp += g.count * def.hp * hpScale(n) * g.hpMul;
    if (def.boss) boss = true;
  }
  return { n, groups: [...map.values()], total, hp, boss };
}

export function coverage(game) {
  const c = { air: false, reveal: false, revealStrong: false, armor: false, swarm: false, burst: false, count: game.towers.length };
  for (const t of game.towers) {
    const s = t.s, fights = dealsDamage(t);
    if (fights && s.air) c.air = true;
    if (t.type === 'lantern' || t.type === 'jelly') c.revealStrong = true;
    if (t.type === 'lantern' || t.type === 'jelly' || s.reveal) c.reveal = true;
    // armor answers: big pierce, jelly shred, venom (true damage), eel/clam chain hits
    if ((fights && (s.pierce || 0) >= 0.5) || s.shred || s.venom) c.armor = true;
    if (t.type === 'urchin' || t.type === 'eel' || (s.splash && (s.ground || t.type !== 'archer'))) c.swarm = true;
    if (t.type === 'cone' || (t.type === 'shrimp' && (s.dmg >= 25))) c.burst = true;
  }
  return c;
}
export const coverageKey = (c) => (c.air ? 1 : 0) | (c.reveal ? 2 : 0) | (c.armor ? 4 : 0) | (c.swarm ? 8 : 0) | (c.burst ? 16 : 0) | (c.count ? 32 : 0) | (c.revealStrong ? 64 : 0);

// total bounty of everything wave n spawns (boss spawns / splits pay nothing, as in the sim)
export function waveBounty(n) {
  const w = WAVES[n]; if (!w) return 0;
  let sum = 0;
  for (const g of w) { const d = ENEMIES[g.type]; if (d) sum += g.count * Math.max(1, Math.round(d.bounty * bountyScale(n))); }
  return sum;
}

// short advice lines for the next wave, derived from its tags and what you own. lvl: 'warn' (you lack a counter) | 'ok' | 'info' | 'boss'
// Every claim below mirrors sim.js: camo enemies are untargetable until revealT>0 (Lanternfish light / Moon Jelly pulse every pulse;
// Eel Biowire and Archerfish Tracer Spit only reveal enemies they hit or chain into); urchin spines, mines and clam snaps hit unseen enemies;
// armor subtracts from every hit (reduced by pierce / shred), never below 20% of the hit.
export function waveAdvice(preview, cov) {
  if (!preview) return [];
  const has = new Set(); let maxArmor = 0; let bossDef = null, slowR = 0;
  for (const g of preview.groups) {
    for (const t of g.tags) { has.add(t.startsWith('armor') ? 'armor' : t); }
    maxArmor = Math.max(maxArmor, g.def.armor || 0);
    if (g.def.slowResist && !g.def.boss) slowR = Math.max(slowR, g.def.slowResist);
    if (g.def.boss && (!bossDef || g.def.leak > bossDef.leak)) bossDef = g.def;
  }
  const L = [];
  if (bossDef) L.push({ lvl: 'boss', text: `BOSS: ${bossDef.name}. ${bossDef.blurb.replace(/^(FINAL )?BOSS\.\s*/, '')}` });
  if (bossDef) L.push({ lvl: 'info', text: `Bosses resist ${Math.round((bossDef.stunResist || 0) * 100)}% of stuns, ${Math.round((bossDef.slowResist || 0) * 100)}% of slows: raw damage wins.` });
  if (has.has('invisible')) {
    if (cov.revealStrong) L.push({ lvl: 'ok', text: 'Invisible: your Lanternfish / Moon Jelly light them up. Urchins & mines hit them unseen anyway.' });
    else if (cov.reveal) L.push({ lvl: 'warn', text: 'Invisible: Biowire / Tracer Spit only reveal ghosts next to an enemy they hit. Lanternfish or Moon Jelly is reliable.' });
    else L.push({ lvl: 'warn', text: "Invisible: only a Lanternfish or Moon Jelly lets towers target them (urchins & mines still hit). You have neither!" });
  }
  if (has.has('surface')) L.push(cov.air
    ? { lvl: 'ok', text: "Surface units: urchins & mines can't touch them. Your shrimp / eel / cone / archer can." }
    : { lvl: 'warn', text: "Surface units: urchins & mines can't touch them. You have nothing that can: build an Archerfish!" });
  if (has.has('armor')) L.push(cov.armor
    ? { lvl: 'ok', text: `Armor ${maxArmor}: each hit loses ${maxArmor} damage (min 20%). Your cone / venom / shred / eel cope.` }
    : { lvl: 'warn', text: `Armor ${maxArmor}: each hit loses ${maxArmor} damage (min 20%), so weak hits fizzle. Cone, urchin venom, jelly shred or eels beat it.` });
  if (has.has('healer')) L.push({ lvl: 'info', text: 'Red Tide heals nearby enemies 4.5% max HP/s (not itself). Burst it down first.' });
  if (has.has('entangles') && !bossDef) L.push({ lvl: 'info', text: 'Ghost Nets disable the nearest tower for ~4.5s. Kill the net to free it early.' });
  if (has.has('splits')) L.push({ lvl: 'info', text: 'Sludge Mothers burst into 3 Oil Slicks when killed: urchins & splash clean up.' });
  if (has.has('swarm')) L.push(cov.swarm
    ? { lvl: 'ok', text: 'Swarm: your urchins / eel chains / splash can handle it.' }
    : { lvl: 'warn', text: 'Swarm: single-target towers drown. Urchins, eel chains or splash help.' });
  if (slowR >= 0.5) L.push({ lvl: 'info', text: `Lionfish shrug off ${Math.round(slowR * 100)}% of every slow: rely on damage, not Jellies.` });
  if (has.has('regrows')) L.push({ lvl: 'info', text: 'Starfish regrow 1.5% HP/s when left alone: keep burst on them.' });
  const rank = { boss: 0, warn: 1, info: 2, ok: 3 };
  L.sort((a, b) => rank[a.lvl] - rank[b.lvl]);
  if (!L.length) L.push({ lvl: 'info', text: 'Plain oil and plastic: any mix of towers will do. Build up your economy.' });
  return L.slice(0, preview.boss ? 5 : 3);
}

export function tagClass(tag) {
  if (tag === 'surface') return 't-air';
  if (tag === 'invisible') return 't-inv';
  if (tag.startsWith('armor')) return 't-arm';
  if (tag === 'fast') return 't-fast';
  if (tag === 'healer') return 't-heal';
  if (tag === 'splits') return 't-split';
  if (tag === 'regrows') return 't-reg';
  if (tag === 'entangles') return 't-net';
  if (tag === 'boss') return 't-boss';
  return 't-swarm';
}

// -------------------------------------------------------------- leaks
export function leakGroups(log, max = 5) {
  const out = [];
  for (let i = log.length - 1; i >= 0 && out.length < max + 1; i--) {
    const r = log[i], g = out[out.length - 1];
    if (g && g.type === r.type && g.wave === r.wave && g.reasons[0] === r.reasons[0] && g.tOld - r.t < 8) {
      g.count++; g.cost += r.cost; g.tOld = r.t; continue;
    }
    out.push({ type: r.type, wave: r.wave, enemyWave: r.enemyWave, count: 1, cost: r.cost, reasons: r.reasons, t: r.t, tOld: r.t, hpFrac: r.hpFrac });
  }
  return out.slice(0, max);
}

const normReason = (s) => s.replace(/\d+(\.\d+)?/g, '#');
export function worstReasons(log, max = 3) {
  const m = new Map();
  for (const r of log) {
    const reason = r.reasons[0] || 'Overwhelmed';
    const k = normReason(reason);
    let o = m.get(k); if (!o) { o = { text: reason, count: 0, lives: 0 }; m.set(k, o); }
    o.count++; o.lives += r.cost;
  }
  return [...m.values()].sort((a, b) => b.lives - a.lives).slice(0, max);
}
export function worstLeakers(log, max = 3) {
  const m = new Map();
  for (const r of log) { const o = m.get(r.type) || { type: r.type, count: 0, lives: 0 }; o.count++; o.lives += r.cost; m.set(r.type, o); }
  return [...m.values()].sort((a, b) => b.lives - a.lives).slice(0, max);
}

export function enemyStatus(e) {
  const s = [];
  if (e.def.camo) s.push(e.revealT > 0 ? 'revealed' : 'invisible');
  if (e.stunT > 0) s.push('stunned');
  if (e.slowT > 0) s.push(`slowed ${r0(e.slowAmt * 100)}%`);
  if (e.wetT > 0) s.push('drenched');
  if (e.markT > 0) s.push(`marked +${r0(e.markAmt * 100)}%`);
  if (e.dazzleT > 0) s.push('dazzled');
  if (e.shredT > 0) s.push(`armor −${e.shred}`);
  if (e.venomStacks > 0) s.push(`venom ×${e.venomStacks}`);
  if (e.netTo) s.push('netting a tower');
  return s;
}

export function waveBonusEstimate(game, n) {
  let income = CFG.waveBonus(n);
  for (const t of game.towers) if (t.type === 'clam') { income += t.s.income; if (t.s.interest) income += Math.min(t.s.interestCap, game.gold * t.s.interest); }
  return Math.floor(income);
}

export function boostsList(type) { return TOWERS[type]; }
export { TOWERS, ENEMIES, upgradeChoices, computeStats };
