// Player archetypes used for balance testing and for generating win.json / lazy.json.
// A "strategy" is a function that, given the live sim state, returns a list of orders.
// It plans against a LOCAL budget - the driver applies the orders for real.
import { Sim, play, DT } from '../src/sim.js';
import { TOWERS, SPOTS, PATH, CELL } from '../src/data.js';
import { bestSpot, planWave } from '../src/ai.js';

export const CHEAPEST = Object.values(TOWERS).reduce((a, b) => (b.cost < a.cost ? b : a));

// Spots ordered by how far along the trench they sit - used so that scripted
// builders spread along the route instead of clumping at the entrance.
export const SPOTS_BY_PROGRESS = SPOTS.slice().sort((a, b) => a.prog - b.prog);

// ---------------------------------------------------------------------------
// Generic driver: plays the whole game, calling the strategy at each wave
// boundary. Returns the outcome plus the order list it produced.
export function playWithStrategy(seed, strategy, opts = {}) {
  const sim = new Sim(seed, { prepTime: 0, ...opts });
  const orders = [];
  let ticks = 0;
  const maxTicks = 60 * 60 * 40;
  for (let w = 1; w <= sim.maxWave; w++) {
    if (sim.state === 'lost' || sim.state === 'won') break;
    sim.startWave(w);
    const made = strategy(sim, w) || [];
    for (const o of made) {
      o.wave = w;
      orders.push(o);
      const st = sim.applyOrder(o);
      if (st !== 'ok') console.error('  ! order failed', JSON.stringify(o), st);
    }
    while (sim.state === 'wave' && ticks < maxTicks) {
      sim.step(DT);
      ticks++;
    }
    if (sim.state === 'lost') break;
    if (ticks >= maxTicks) break;
  }
  return {
    result: { wave: sim.wave, lives: sim.lives, won: sim.state === 'won', gold: sim.gold, stats: sim.stats },
    orders,
    sim,
  };
}

// ---------------------------------------------------------------------------
// LAZY: buys the cheapest tower, over and over, everywhere it can afford it.
export function lazyStrategy(seed, opts = {}) {
  return playWithStrategy(seed, (sim) => {
    const out = [];
    const model = { gold: sim.gold, towers: sim.towers.map(t => ({ type: t.type, x: t.x, y: t.y, lvl: t.lvl, sx: t.sx, sy: t.sy })) };
    let budget = sim.gold;
    let guard = 0;
    while (budget >= CHEAPEST.cost && guard++ < 8) {
      const pick = bestSpot(model, CHEAPEST.id, null);
      if (!pick) break;
      out.push({ wave: sim.wave, action: 'build', tower: CHEAPEST.id, x: pick.spot.x, y: pick.spot.y });
      budget -= CHEAPEST.cost;
      model.towers.push({ type: CHEAPEST.id, x: pick.spot.x, y: pick.spot.y, lvl: 0, sx: pick.spot.sx, sy: pick.spot.sy });
    }
    return out;
  }, opts);
}

// ---------------------------------------------------------------------------
// CASUAL: a plausible first-time player. Mixes roles, spreads towers over the
// route, upgrades now and then, never reads the wave composition.
export function casualStrategy(seed, opts = {}) {
  // A thoughtful first-timer: several kinds of tower, some upgrades, no theory.
  const want = { polyp: 5, harpoon: 2, salt: 1, frost: 2, vent: 2, anemone: 1, censer: 0, pearl: 1 };
  return playWithStrategy(seed, (sim, w) => {
    const made = planWave(sim, w, { want, doUpgrade: w % 2 === 0 }) || [];
    for (const o of made) { o.wave = w; }
    return made;
  }, opts);
}

// ---------------------------------------------------------------------------
// AI: the scripted good player (also drives the film).
export function aiStrategy(seed, opts = {}) {
  const sim = new Sim(seed, { prepTime: 0, ...opts });
  const orders = [];
  let ticks = 0;
  const maxTicks = 60 * 60 * 40;
  for (let w = 1; w <= sim.maxWave; w++) {
    if (sim.state === 'lost' || sim.state === 'won') break;
    sim.startWave(w);
    const made = planWave(sim, w, opts.plan) || [];
    for (const o of made) {
      o.wave = w;
      orders.push(o);
      const st = sim.applyOrder(o);
      if (st !== 'ok') console.error('  ! order failed', JSON.stringify(o), st);
    }
    while (sim.state === 'wave' && ticks < maxTicks) {
      sim.step(DT);
      ticks++;
    }
    if (sim.state === 'lost') break;
    if (ticks >= maxTicks) break;
  }
  return {
    result: { wave: sim.wave, lives: sim.lives, won: sim.state === 'won', gold: sim.gold, stats: sim.stats },
    orders, sim,
  };
}


// ---------------------------------------------------------------------------
// SMART: the strategy win.json is built from. Armour shred + pierce for tanks,
// chill to hold the line, censers to make everyone better, vaults to pay for it.
export function smartStrategy(seed, opts = {}) {
  const spots = SPOTS_BY_PROGRESS;
  const used = new Set();
  function nextSpot(sim, preferProgress) {
    let best = null, bd = 1e9;
    for (const s of spots) {
      if (used.has(s.id) || sim.towerAt(s.x, s.y)) continue;
      const d = Math.abs(s.progress - preferProgress);
      if (d < bd) { bd = d; best = s; }
    }
    if (!best) return null;
    used.add(best.id);
    return best;
  }

  const blueprint = [
    { w: 1, items: [['pearl', 0.10], ['polyp', 0.25], ['polyp', 0.35]] },
    { w: 2, items: [['polyp', 0.45], ['frost', 0.55]] },
    { w: 3, items: [['pearl', 0.12], ['polyp', 0.55], ['salt', 0.62]] },
    { w: 4, items: [['vent', 0.40], ['polyp', 0.65], ['frost', 0.70]] },
    { w: 5, items: [['harpoon', 0.50], ['polyp', 0.75], ['polyp', 0.80]] },
    { w: 6, items: [['censer', 0.45], ['vent', 0.68], ['salt', 0.72]] },
    { w: 7, items: [['polyp', 0.85], ['frost', 0.88], ['harpoon', 0.90]] },
    { w: 8, items: [['salt', 0.20], ['vent', 0.50], ['polyp', 0.90]] },
    { w: 9, items: [['harpoon', 0.25], ['anemone', 0.35], ['salt', 0.55]] },
    { w: 10, items: [['harpoon', 0.45], ['harpoon', 0.60], ['vent', 0.75]] },
  ];

  return playWithStrategy(seed, (sim, w) => {
    const out = [];
    let budget = sim.gold;
    const bp = blueprint.find(b => b.w === w);
    if (bp) {
      for (const [type, prog] of bp.items) {
        const def = TOWERS[type];
        if (def.cost > budget) continue;
        const s = nextSpot(sim, prog);
        if (!s) continue;
        out.push({ wave: w, action: 'build', tower: type, x: s.x, y: s.y });
        budget -= def.cost;
      }
    }
    // upgrades: keep the oldest towers growing
    let guard = 0;
    while (budget > 300 && guard++ < 6) {
      const t = sim.towers.filter(t => t.lvl < 2).sort((a, b) => a.lvl - b.lvl || a.born - b.born)[0];
      if (!t) break;
      const cost = TOWERS[t.type].levels[t.lvl].upCost;
      if (!cost || budget < cost + 120) break;
      out.push({ wave: w, action: 'upgrade', tower: t.type, x: t.x, y: t.y });
      budget -= cost;
    }
    return out;
  }, opts);
}

// ---------------------------------------------------------------------------
export function runAll(seed = 1) {
  return { lazy: lazyStrategy(seed), casual: casualStrategy(seed), smart: smartStrategy(seed) };
}
