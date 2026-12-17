// Balance harness: runs strategies through the sim headlessly.
// usage: node tools/harness.mjs [strategy] [seed]
import { play } from '../js/sim.js';
import { orders as casualOrders } from './casualplan.mjs';
import { SPOTS, TOWERS, CHEAPEST_TOWER } from '../js/data.js';

const SEEDS = [1, 2, 3];

function spot(i) { return SPOTS[i % SPOTS.length]; }

// --- lazy: cheapest tower, as often as affordable, spots in order ---
function lazyOrders(maxWaves = 30) {
  const orders = [];
  let next = 0;
  for (let w = 1; w <= maxWaves; w++) {
    // greedy: keep building while affordable (gold simulated roughly by
    // letting the sim reject unaffordable builds — but orders are static,
    // so we approximate: schedule builds across waves generously and let
    // the sim skip what it can't afford.)
    for (let k = 0; k < 6; k++) {
      const s = spot(next++);
      orders.push({ wave: w, action: 'build', tower: CHEAPEST_TOWER, x: s.x, y: s.y });
    }
  }
  return orders;
}

// --- single type spam ---
function singleOrders(type, maxWaves = 30) {
  const orders = [];
  let next = 0;
  for (let w = 1; w <= maxWaves; w++) {
    for (let k = 0; k < 4; k++) {
      const s = spot(next++);
      orders.push({ wave: w, action: 'build', tower: type, x: s.x, y: s.y });
    }
  }
  return orders;
}

const STRATS = {
  lazy: () => lazyOrders(),
  casual: () => casualOrders,
  thorn: () => singleOrders('thorn'),
  frost: () => singleOrders('frost'),
  acid: () => singleOrders('acid'),
  arc: () => singleOrders('arc'),
  hive: () => singleOrders('hive'),
  snare: () => singleOrders('snare'),
  lantern: () => singleOrders('lantern'),
  mortar: () => singleOrders('mortar'),
};

function run(name, fn) {
  const out = [];
  for (const seed of SEEDS) {
    const t0 = Date.now();
    const r = play(seed, fn());
    out.push(`seed${seed}: wave=${r.wave} lives=${r.lives} won=${r.won} (${Date.now() - t0}ms, skips=${r.skips})`);
  }
  console.log(`${name.padEnd(9)} | ${out.join(' | ')}`);
}

const only = process.argv[2];
for (const [name, fn] of Object.entries(STRATS)) {
  if (only && name !== only) continue;
  run(name, fn);
}