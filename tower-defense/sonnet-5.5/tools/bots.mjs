import { rankSpots, MAP, TOWERS, CFG, coverage } from './lib.mjs';

const ranks = {};
const rank = (type) => ranks[type] || (ranks[type] = rankSpots(type));

// mono: build as many as possible of one tower at best spots; then upgrades if `up`
export function mono(type, upMode = 'none') {
  return (g, w, act) => {
    const R = rank(type);
    let progress = true;
    while (progress) {
      progress = false;
      if (upMode === 'first') {
        for (const t of g.towers.slice()) if (act.upgrade(t.spot, 'a')) progress = true;
      }
      for (const s of R) if (g.spotFree(s)) { if (act.build(type, s)) progress = true; break; }
      if (upMode === 'after') {
        const full = !R.some((s) => g.spotFree(s));
        if (full) for (const t of g.towers.slice()) if (act.upgrade(t.spot, 'a')) progress = true;
      }
    }
  };
}

// balanced novice: round robin of towers, upgrades with leftover gold
export function novice(seq = ['shrimp', 'shrimp', 'urchin', 'jelly', 'archer', 'eel', 'shrimp', 'cone', 'urchin', 'lantern', 'eel', 'clam']) {
  let i = 0;
  const used = new Set();
  return (g, w, act) => {
    for (let guard = 0; guard < 80; guard++) {
      const type = seq[i % seq.length];
      const cost = TOWERS[type].cost;
      // upgrade a tower if we have a lot of gold left over
      if (g.gold >= cost) {
        const R = rank(type);
        const spot = R.find((s) => g.spotFree(s));
        if (spot === undefined) break;
        if (act.build(type, spot)) { i++; continue; }
      }
      break;
    }
    // spend leftovers on first-path upgrades of oldest towers
    for (let k = 0; k < 20; k++) {
      let did = false;
      for (const t of g.towers.slice()) {
        if (t.type === 'clam' && t.level > 0) continue;
        if (g.gold > 160 && act.upgrade(t.spot, 'a')) { did = true; break; }
      }
      if (!did) break;
    }
  };
}

// A "thoughtful first-time player": reads the wave preview, builds one answer per threat, upgrades the
// first path, never uses clams or forks deliberately.
import { WAVES, ENEMIES } from '../web/data.js';
import { upgradeChoices } from '../web/sim.js';
export function thoughtful(opts = {}) {
  const lookahead = opts.look ?? 2;
  return (g, w, act) => {
    const up = { air: 0, camo: 0, armor: 0, heal: 0, swarm: 0, boss: 0 };
    for (let k = w; k <= Math.min(30, w + lookahead); k++) for (const grp of WAVES[k]) {
      const d = ENEMIES[grp.type];
      if (d.route === 'air') up.air += grp.count; if (d.camo) up.camo += grp.count; if (d.armor >= 5) up.armor += grp.count;
      if (d.heal) up.heal += grp.count; if (grp.type === 'bead') up.swarm += grp.count; if (d.boss) up.boss += grp.count;
    }
    const have = {}; for (const t of g.towers) have[t.type] = (have[t.type] || 0) + 1;
    // learn from leaks: every wave in which an invisible / surface / armored enemy leaked adds one counter tower
    const lw = { camo: new Set(), air: new Set(), armor: new Set() };
    for (const l of g.leakLog) { const d = ENEMIES[l.type]; if (d.camo) lw.camo.add(l.enemyWave); if (d.route === 'air') lw.air.add(l.enemyWave); if (d.armor >= 5) lw.armor.add(l.enemyWave); }
    const want = {
      shrimp: 2 + Math.floor(w / 4),
      urchin: 1 + Math.floor(w / 6),
      jelly: w >= 6 ? 1 + Math.floor(w / 10) : 0,
      eel: w >= 8 ? 1 + Math.floor((w - 8) / 5) : 0,
      archer: (up.air ? 1 + Math.floor(up.air / 12) + (w > 14 ? 1 : 0) : (w > 10 ? 1 : 0)) + lw.air.size,
      lantern: (up.camo ? 1 + (w > 18 ? 1 : 0) : (w > 12 ? 1 : 0)) + lw.camo.size,
      cone: ((up.armor || up.boss) ? 1 + Math.floor(Math.max(0, w - 10) / 6) : (w > 9 ? 1 : 0)) + lw.armor.size,
      clam: 0,
    };
    const order = ['archer', 'lantern', 'cone', 'shrimp', 'urchin', 'jelly', 'eel'];
    for (let guard = 0; guard < 40; guard++) {
      let built = false;
      for (const type of order) {
        if ((have[type] || 0) < want[type] && g.gold >= TOWERS[type].cost) {
          let R = rank(type);
          if (type === 'lantern') {
            const att = g.towers.filter((t) => t.type !== 'clam' && t.type !== 'lantern');
            const cov = coverage(165); const sc = (id) => { const sp = MAP.spots[id]; let n = 0; for (const t of att) if ((t.x - sp.x) ** 2 + (t.y - sp.y) ** 2 < 165 * 165) n++; return cov[id].g * (1 + n); };
            R = R.slice().sort((a, b) => sc(b) - sc(a));
          }
          const s = R.find((x) => g.spotFree(x));
          if (s !== undefined && act.build(type, s)) { have[type] = (have[type] || 0) + 1; built = true; break; }
        }
      }
      if (!built) break;
    }
    // surplus gold: add more of the staples
    for (let guard = 0; guard < 20 && g.gold > 260; guard++) {
      const type = ['shrimp', 'urchin', 'eel', 'cone'][guard % 4]; const R = rank(type); const s = R.find((x) => g.spotFree(x));
      if (s === undefined || !act.build(type, s)) break;
    }
    // upgrades: tier 1 then path 'a', best earners first, when gold is comfortable
    for (let k = 0; k < 10; k++) {
      const ts = g.towers.filter((t) => t.type !== 'clam' && upgradeChoices(t.type, t.ups).length).sort((a, b) => b.dmgTotal - a.dmgTotal);
      let did = false;
      for (const t of ts) { if (g.gold >= 140 && act.upgrade(t.spot, 'a')) { did = true; break; } }
      if (!did) break;
    }
  };
}

// casual: random mix of towers at random spots (spot-list order bias), first-path upgrades.
function rng(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function casual(rs, types = ['shrimp', 'shrimp', 'urchin', 'jelly', 'eel', 'archer', 'cone', 'lantern']) {
  const r = rng(rs);
  return (g, w, act) => {
    for (let guard = 0; guard < 60; guard++) {
      const type = types[Math.floor(r() * types.length)];
      if (g.gold < TOWERS[type].cost) { if (r() < 0.5) break; else continue; }
      const free = []; for (const sp of MAP.spots) if (g.spotFree(sp.id)) free.push(sp.id);
      if (!free.length) break;
      const s = free[Math.floor(r() * free.length)];
      if (!act.build(type, s)) break;
    }
    for (let k = 0; k < 10; k++) {
      const ts = g.towers.filter((t) => upgradeChoices(t.type, t.ups).length);
      if (!ts.length || g.gold < 150) break;
      const t = ts[Math.floor(r() * ts.length)];
      if (!act.upgrade(t.spot, r() < 0.5 ? 'a' : 'b')) break;
    }
  };
}
