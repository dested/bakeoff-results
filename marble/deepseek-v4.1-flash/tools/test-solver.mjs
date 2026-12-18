import { solve, Simulation, Bot, DT, ACT_LEN, BEAT, laneX, HAZ_R, TILE_HALF } from '../src/sim.js';

const seeds = [];
for (let i = 0; i < 100; i++) seeds.push(1000 + i * 7919);
let failures = 0, total = 0;
const t0 = performance.now();
for (const seed of seeds) {
  const r = solve(seed, 300);
  total++;
  if (!r.survived) { failures++; console.log('FAIL', seed, r); }
}
const dt = performance.now() - t0;
console.log(`100 seeds x 300: ${total - failures}/${total} survived in ${dt.toFixed(1)}ms (${(dt / total).toFixed(2)}ms each)`);

// Longer runs through many acts
let longFails = 0;
const t1 = performance.now();
for (let i = 0; i < 20; i++) {
  const seed = i * 104729 + 42;
  const r = solve(seed, 2000);
  if (!r.survived) { longFails++; console.log('LONG FAIL', seed, r); }
}
console.log(`20 seeds x 2000 bounces: ${20 - longFails}/20 survived in ${((performance.now() - t1) / 1000).toFixed(2)}s`);

// Gameplay stats
const sim = new Simulation(12345);
const bot = new Bot(sim);
let fallbacks = 0;
const hazards = new Map();
const actCounts = Array.from({ length: 7 }, () => ({ gaps: 0, hazards: 0, rows: 0, pearls: 0, blocked: 0, x4: 0 }));
const t2 = performance.now();
let lastRow = -1;
while (sim.alive && sim.row < 600) {
  sim.step(DT, bot.steer(DT));
  const row = sim.gen.getRow(sim.row);
  if (row.index !== lastRow) {
    lastRow = row.index;
    const a = Math.min(6, Math.floor(sim.row / ACT_LEN));
    const st = actCounts[a];
    st.rows++;
    let present = 0;
    for (let l = 0; l < 5; l++) if (row.tiles & (1 << l)) present++;
    st.blocked += 5 - present;
    if (present === 1) st.x4++;
    st.hazards += row.hazards.length;
    if (row.pearl) st.pearls++;
    for (const h of row.hazards) hazards.set(h.kind, (hazards.get(h.kind) || 0) + 1);
  }
}
fallbacks = bot.fallbacks;
console.log('sim 12345 row', sim.row, 'alive', sim.alive, 'reason', sim.reason, 'pearls', sim.pearls, 'glimmers', sim.glimmers, 'fallbacks', fallbacks, 'ms', (performance.now() - t2).toFixed(1));
console.log('hazards', Object.fromEntries(hazards));
console.table(actCounts.map((s, a) => ({ act: a, ...s, avgBlocked: (s.blocked / s.rows).toFixed(2) })));

// Check first rows of some seeds
for (const seed of [1, 2, 3]) {
  const s = new Simulation(seed);
  console.log('seed', seed);
  for (let r = 0; r < 12; r++) {
    const row = s.gen.getRow(r);
    const tiles = [0,1,2,3,4].map(l => (row.tiles & (1<<l)) ? (row.hazards.some(h=>h.lane===l) ? 'X' : '·') : ' ').join('|');
    console.log(String(r).padStart(2), tiles, 'route', row.route, 'pearl', row.pearl ? row.pearl.lane : '-', row.hazards.map(h=>h.kind).join(','));
  }
}
