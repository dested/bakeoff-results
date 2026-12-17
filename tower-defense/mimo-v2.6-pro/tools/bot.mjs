// Strategy search for win.json / lazy.json
import { play, playVerbose, Sim, SPOTS, TOWER_TYPES, PURCHASES, WAVES, ENEMY_TYPES, PATH_META, FLIGHT_META, pointAt } from '../src/sim.js';

// Precompute path sample points
const PATH_SAMPLES = [];
for (let t = 0; t < PATH_META.total; t += 12) {
  const p = pointAt(PATH_META, t);
  PATH_SAMPLES.push({ x: p.x, y: p.y, t });
}

function coverageOf(x, y, range) {
  let c = 0;
  for (const s of PATH_SAMPLES) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d <= range) c += 12;
  }
  return c;
}

// Rank spots by coverage with vent range
const SPOT_RANK = SPOTS.map((s, i) => ({
  ...s,
  i,
  cov: coverageOf(s.x, s.y, 130),
})).sort((a, b) => b.cov - a.cov);

// ---------------------------------------------------------------------------
// Lazy: only vent, as often as it can afford
// ---------------------------------------------------------------------------
function lazyOrders(seed = 1) {
  const sim = new Sim(seed, {});
  const orders = [];
  const built = new Set();
  // We emit one build order per wave slot using spots in rank order
  for (let w = 1; w <= 30; w++) {
    // simulate credit accrual roughly by actually running?
    // Simplest: emit builds for successive spots each wave.
    const s = SPOT_RANK[built.size];
    if (s) {
      orders.push({ wave: w, action: 'build', tower: 'vent', x: s.x, y: s.y });
      built.add(`${s.x},${s.y}`);
    }
  }
  return orders;
}

// ---------------------------------------------------------------------------
// Smart bot: reactive planning
// ---------------------------------------------------------------------------
function waveThreat(waveNum) {
  const w = WAVES[waveNum - 1];
  const t = { swarm: 0, armor: 0, stealth: 0, fast: 0, tank: 0, shield: 0, air: 0, boss: 0, slowImmune: 0 };
  for (const g of w.groups) {
    const d = ENEMY_TYPES[g.enemy];
    if (d.boss) t.boss += g.count;
    if (d.stealth) t.stealth += g.count;
    if (d.armor >= 4) t.armor += g.count;
    if (d.speed >= 150) t.fast += g.count;
    if (d.hp >= 150) t.tank += g.count;
    if (d.shield || d.shieldPulse) t.shield += g.count;
    if (d.flying) t.air += g.count;
    if (d.slowImmune) t.slowImmune += g.count;
    if (d.hp <= 25 && g.count >= 8) t.swarm += g.count;
  }
  return t;
}

function botOrders() {
  const orders = [];
  // Manual curated build that counters the design. Tuned below.
  const S = Object.fromEntries(SPOT_RANK.map((s, i) => [i, s]));
  const spot = (i) => ({ x: S[i].x, y: S[i].y });

  // Plan: opening economy + coverage
  const plan = [
    // w1-4 opening
    { wave: 1, action: 'build', tower: 'vent', ...spot(0) },
    { wave: 1, action: 'build', tower: 'vent', ...spot(1) },
    { wave: 2, action: 'build', tower: 'anemone', ...spot(2) },
    { wave: 3, action: 'build', tower: 'kelp', ...spot(3) },
    { wave: 4, action: 'build', tower: 'vent', ...spot(4) },
    { wave: 4, action: 'build', tower: 'vent', ...spot(5) },
    // w5-8 armor appears
    { wave: 5, action: 'build', tower: 'harpoon', ...spot(6) },
    { wave: 6, action: 'build', tower: 'jelly', ...spot(7) },
    { wave: 6, action: 'upgrade', tower: 'vent.geyser', ...spot(0) },
    { wave: 7, action: 'build', tower: 'anemone', ...spot(8) },
    { wave: 7, action: 'build', tower: 'vent', ...spot(9) },
    { wave: 8, action: 'upgrade', tower: 'kelp.canopy', ...spot(3) },
    { wave: 8, action: 'build', tower: 'sonar', ...spot(10) },
    // w9-12
    { wave: 9, action: 'build', tower: 'harpoon', ...spot(11) },
    { wave: 9, action: 'upgrade', tower: 'anemone.hypothermia', ...spot(2) },
    { wave: 10, action: 'build', tower: 'jelly', ...spot(12) },
    { wave: 10, action: 'upgrade', tower: 'jelly.storm', ...spot(7) },
    { wave: 11, action: 'build', tower: 'lure', ...spot(13) },
    { wave: 11, action: 'upgrade', tower: 'vent.superheated', ...spot(1) },
    // w12-15 stealth
    { wave: 12, action: 'build', tower: 'sonar', ...spot(14) },
    { wave: 12, action: 'upgrade', tower: 'sonar.resonance', ...spot(10) },
    { wave: 13, action: 'upgrade', tower: 'harpoon.barbed', ...spot(6) },
    { wave: 13, action: 'build', tower: 'vent', ...spot(15) },
    { wave: 14, action: 'upgrade', tower: 'anemone.glacial', ...spot(2) },
    { wave: 14, action: 'build', tower: 'harpoon', ...spot(16) },
    { wave: 15, action: 'upgrade', tower: 'jelly.stasis', ...spot(12) },
    { wave: 15, action: 'build', tower: 'kelp', ...spot(17) },
    // w16-20
    { wave: 16, action: 'upgrade', tower: 'kelp.grove', ...spot(3) },
    { wave: 16, action: 'build', tower: 'jelly', ...spot(18) },
    { wave: 17, action: 'upgrade', tower: 'harpoon.harvest', ...spot(6) },
    { wave: 17, action: 'build', tower: 'anemone', ...spot(19) },
    { wave: 18, action: 'upgrade', tower: 'jelly.absolute', ...spot(12) },
    { wave: 18, action: 'build', tower: 'sonar', ...spot(20) },
    { wave: 19, action: 'upgrade', tower: 'sonar.disruption', ...spot(14) },
    { wave: 19, action: 'build', tower: 'harpoon', ...spot(21) },
    { wave: 20, action: 'upgrade', tower: 'vent.eruption', ...spot(1) },
    { wave: 20, action: 'build', tower: 'lure', ...spot(22) },
    // w21-25
    { wave: 21, action: 'upgrade', tower: 'jelly.storm', ...spot(18) },
    { wave: 21, action: 'build', tower: 'jelly', ...spot(23) },
    { wave: 22, action: 'upgrade', tower: 'lure.whirlpool', ...spot(13) },
    { wave: 22, action: 'upgrade', tower: 'kelp.canopy', ...spot(17) },
    { wave: 23, action: 'upgrade', tower: 'sonar.cascade', ...spot(10) },
    { wave: 23, action: 'upgrade', tower: 'harpoon.barbed', ...spot(16) },
    { wave: 24, action: 'upgrade', tower: 'jelly.tempest', ...spot(18) },
    { wave: 24, action: 'upgrade', tower: 'anemone.nematocyst', ...spot(8) },
    { wave: 25, action: 'upgrade', tower: 'harpoon.rail', ...spot(11) },
    { wave: 25, action: 'upgrade', tower: 'vent.superheated', ...spot(4) },
    // w26-30
    { wave: 26, action: 'upgrade', tower: 'kelp.grove', ...spot(17) },
    { wave: 26, action: 'upgrade', tower: 'sonar.nullfield', ...spot(14) },
    { wave: 27, action: 'upgrade', tower: 'harpoon.gauss', ...spot(11) },
    { wave: 27, action: 'upgrade', tower: 'lure.maelstrom', ...spot(13) },
    { wave: 28, action: 'upgrade', tower: 'jelly.absolute', ...spot(7) },
    { wave: 28, action: 'upgrade', tower: 'vent.inferno', ...spot(1) },
    { wave: 29, action: 'upgrade', tower: 'anemone.glacial', ...spot(19) },
    { wave: 29, action: 'upgrade', tower: 'harpoon.harvest', ...spot(16) },
    { wave: 30, action: 'upgrade', tower: 'lure.abyss', ...spot(13) },
    { wave: 30, action: 'upgrade', tower: 'sonar.cascade', ...spot(20) },
  ];
  return plan;
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------
const which = process.argv[2] || 'both';

if (which === 'lazy' || which === 'both') {
  const orders = lazyOrders(1);
  const r = play(1, orders);
  console.log('LAZY seed1:', JSON.stringify(r));
  if (which === 'lazy') {
    console.log(JSON.stringify(orders));
  }
}

if (which === 'smart' || which === 'both') {
  const orders = botOrders();
  const r = playVerbose(1, orders);
  console.log('SMART seed1:', JSON.stringify({ wave: r.wave, lives: r.lives, won: r.won, credits: r.credits, leaks: r.leaks, kills: r.kills }));
  const failed = r.log.filter((o) => o.failed);
  if (failed.length) console.log('FAILED ORDERS:', failed);
  if (which === 'smart') {
    // print what wave we died on
    console.log('leaksByEnemy', r.leaksByEnemy);
  }
}

if (which === 'scan') {
  // How far does smart get on many seeds?
  const orders = botOrders();
  for (const seed of [1, 2, 3, 4, 5, 7, 11, 13, 17, 23]) {
    const r = play(seed, orders);
    console.log(`seed ${seed}: wave=${r.wave} lives=${r.lives} won=${r.won}`);
  }
}

if (which === 'bal') {
  // Balance probe: naive all-vent on various seeds
  for (const seed of [1, 2, 3]) {
    const orders = lazyOrders(seed);
    const r = play(seed, orders);
    console.log(`lazy seed ${seed}: wave=${r.wave} lives=${r.lives} won=${r.won}`);
  }
}
