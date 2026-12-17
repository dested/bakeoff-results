// A competent player, in code. Used to generate win.json and to drive the film.
// It reasons about the wave that is coming (composition), about what the army
// needs (armour, speed, bulk) and about where a tower would cover the most
// trench that nobody else is covering yet.
import { TOWERS, ENEMIES, PATH, SPOTS, WAVES, CELL, TUNING } from './data.js';

const PATH_CELLS = PATH.cells;

// Every buildable cell, with coverage counts per tower type.
export const SPOT_INFO = (() => {
  const list = SPOTS.map(s => ({ x: s.x, y: s.y, id: s.id }));
  for (const s of list) {
    s.sx = s.x * CELL + CELL / 2;
    s.sy = s.y * CELL + CELL / 2;
    s.cover = {};
    for (const def of Object.values(TOWERS)) {
      const r = def.levels[def.levels.length - 1].range * CELL;
      let n = 0;
      for (const c of PATH_CELLS) {
        if (Math.hypot(c.sx - s.sx, c.sy - s.sy) <= r) n++;
      }
      s.cover[def.id] = n;
    }
  }
  return list;
})();

export function snapshot(sim) {
  return {
    gold: sim.gold,
    towers: sim.towers.map(t => ({ type: t.type, x: t.x, y: t.y, lvl: t.lvl, sx: t.sx, sy: t.sy })),
  };
}

// Which problems does the incoming wave have?
export function waveProfile(waveIdx) {
  const def = WAVES[Math.min(WAVES.length - 1, Math.max(0, waveIdx))];
  const p = { count: 0, armor: 0, fast: 0, bulk: 0, immuneThermal: 0, immuneShock: 0, shield: 0, heal: 0, boss: 0 };
  for (const g of def.groups) {
    const e = ENEMIES[g.type];
    p.count += g.count;
    p.armor += g.count * (e.armor || 0);
    if (e.speed >= 2.4) p.fast += g.count;
    p.bulk += g.count * (e.hp / 100);
    if ((e.immune || []).includes('thermal')) p.immuneThermal += g.count;
    if ((e.immune || []).includes('shock')) p.immuneShock += g.count;
    if (e.shield) p.shield += g.count;
    if (e.heal) p.heal += g.count;
    if (e.hp > 2000) p.boss += g.count;
  }
  return p;
}

// The shop list for a wave: which towers the AI wants, scored.
const BASE_VALUE = { polyp: 1.0, harpoon: 0.85, vent: 0.8, anemone: 0.8, frost: 0.75, salt: 0.8, censer: 0.7, pearl: 0.55 };

export function towerValue(type, profile, model) {
  const owned = model.towers.filter(t => t.type === type).length;
  let v = BASE_VALUE[type] || 1;
  if (type === 'pearl') {
    if (owned >= 2) v = 0;
    else if (model.gold < 260) v = 0.15;
    else v = 0.5;
  }
  if (type === 'harpoon' && profile.armor > 18) v *= 1.7;
  if (type === 'salt' && profile.armor > 25) v *= 1.5;
  if (type === 'frost' && profile.fast > 2) v *= 1.5;
  if (type === 'vent' && profile.count > 13) v *= 1.35;
  if (type === 'anemone') {
    if (profile.immuneShock > 0) v *= 0.45;
    if (profile.count > 12) v *= 1.25;
  }
  if (type === 'vent' && profile.immuneThermal > 0) v *= 0.6;
  if (type === 'polyp') {
    if (profile.immuneThermal > 0) v *= 1.25;
    if (profile.immuneShock > 0) v *= 1.2;
  }
  if (type === 'censer' && owned >= 3) v *= 0.4;
  // do not pile more than 7 of one kind
  if (owned >= 7) v *= 0.35;
  return v;
}

export function shoppingList(model, wave) {
  const profile = waveProfile(wave - 1);
  const ids = Object.keys(BASE_VALUE);
  return ids.map(id => ({ id, v: towerValue(id, profile, model) }))
    .filter(x => x.v > 0)
    .sort((a, b) => b.v - a.v)
    .map(x => x.id);
}

// Score every free spot by how much NEW trench it would cover.
export function bestSpot(model, type, banned) {
  const def = TOWERS[type];
  const r = def.levels[def.levels.length - 1].range * CELL * (TUNING.rangeK || 1);
  const covered = new Set();
  for (const t of model.towers) {
    const rt = TOWERS[t.type].levels[t.lvl].range * CELL * (TUNING.rangeK || 1);
    for (const c of PATH_CELLS) {
      if (Math.hypot(c.sx - t.sx, c.sy - t.sy) <= rt) covered.add(c.x + ',' + c.y);
    }
  }
  let best = null, bestScore = -1;
  for (const s of SPOT_INFO) {
    if (model.towers.some(t => t.x === s.x && t.y === s.y)) continue;
    if (banned && banned.has(s.id)) continue;
    let fresh = 0;
    for (const c of PATH_CELLS) {
      const d = Math.hypot(c.sx - s.sx, c.sy - s.sy);
      if (d <= r && !covered.has(c.x + ',' + c.y)) fresh++;
    }
    // once the route is covered, spread the towers out instead of stacking them
    let near = 1e9;
    for (const t of model.towers) near = Math.min(near, Math.hypot(t.sx - s.sx, t.sy - s.sy));
    const score = fresh * 1.5 + Math.min(near, 700) / 140;
    if (score > bestScore) { bestScore = score; best = s; }
  }
  return best ? { spot: best, score: bestScore } : null;
}

// Which existing tower deserves the next upgrade?
export function bestUpgrade(model) {
  let best = null, bestScore = -1;
  for (const t of model.towers) {
    const L = TOWERS[t.type].levels[t.lvl];
    if (!L.upCost) continue;
    const dps = (L.dmg || 0) * (L.rate || 0);
    const score = dps / L.upCost;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}

// Target composition: how many of each tower a strong player wants by now.
export function targets(wave) {
  return {
    polyp: 7,
    harpoon: wave >= 5 ? 4 : 2,
    salt: wave >= 6 ? 3 : wave >= 4 ? 1 : 0,
    frost: wave >= 4 ? 3 : 1,
    vent: wave >= 6 ? 3 : wave >= 4 ? 1 : 0,
    anemone: wave >= 9 ? 3 : wave >= 5 ? 1 : 0,
    censer: wave >= 7 ? 2 : 0,
    pearl: wave >= 3 ? 2 : 1,
  };
}

// The plan for one wave. Pure: it plans on a snapshot and returns orders.
export function planWave(sim, wave, opts = {}) {
  const model = snapshot(sim);
  const orders = [];
  const profile = waveProfile(wave - 1);
  const want = opts.want || targets(wave);
  let budget = model.gold;
  const banned = new Set();

  // 1. New towers, filling the biggest gaps in the composition.
  let guard = 0;
  while (guard++ < 12) {
    const deficit = [];
    for (const type of Object.keys(want)) {
      const owned = model.towers.filter(t => t.type === type).length;
      if (owned >= want[type]) continue;
      const def = TOWERS[type];
      if (def.cost > budget) continue;
      const v = towerValue(type, profile, model);
      deficit.push({ type, score: v * (1 + (want[type] - owned) * 0.45) });
    }
    if (!deficit.length) break;
    deficit.sort((x, y) => y.score - x.score);
    const type = deficit[0].type;
    const pick = bestSpot(model, type, banned);
    if (!pick) break;
    const def = TOWERS[type];
    orders.push({ wave, action: 'build', tower: type, x: pick.spot.x, y: pick.spot.y });
    budget -= def.cost;
    banned.add(pick.spot.id);
    model.towers.push({ type, x: pick.spot.x, y: pick.spot.y, lvl: 0, sx: pick.spot.sx, sy: pick.spot.sy });
  }

  // 2. Upgrades with what is left - a good player upgrades before spamming.
  guard = 0;
  const doUpgrade = opts.doUpgrade !== false;
  while (doUpgrade && guard++ < 10 && budget > 140) {
    const cands = model.towers
      .filter(t => t.lvl < 2)
      .map(t => ({ t, c: TOWERS[t.type].levels[t.lvl].upCost }))
      .filter(x => x.c)
      .sort((a2, b2) => {
        const sa = (TOWERS[a2.t.type].levels[a2.t.lvl].dmg || 0) * (TOWERS[a2.t.type].levels[a2.t.lvl].rate || 0) / a2.c;
        const sb = (TOWERS[b2.t.type].levels[b2.t.lvl].dmg || 0) * (TOWERS[b2.t.type].levels[b2.t.lvl].rate || 0) / b2.c;
        return sb - sa;
      });
    if (!cands.length) break;
    const pick = cands[0];
    if (pick.c > budget - 100) break;
    orders.push({ wave, action: 'upgrade', tower: pick.t.type, x: pick.t.x, y: pick.t.y });
    budget -= pick.c;
    pick.t.lvl++;
  }
  return orders;
}
