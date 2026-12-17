import { readFileSync } from 'node:fs';
import { FIXED_DT, GameEngine, runHeadlessGame } from '../src/game/engine';
import { FilmDirector } from '../src/game/film';
import { BUILD_SPOTS } from '../src/game/map';
import { SeededRNG } from '../src/game/rng';
import { TOWER_LIST } from '../src/game/towers';
import type { Order, TowerId } from '../src/game/types';

let failures = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error(`  FAIL: ${msg}`);
    failures++;
  } else {
    console.log(`  PASS: ${msg}`);
  }
}

console.log('=== 1. TURN-IN SCRIPTS (win.json & lazy.json) ===');
const winOrders = JSON.parse(readFileSync('/w/project/win.json', 'utf8')) as Order[];
const lazyOrders = JSON.parse(readFileSync('/w/project/lazy.json', 'utf8')) as Order[];

const cheapest = [...TOWER_LIST].sort((a, b) => a.cost - b.cost)[0];
assert(
  lazyOrders.every((o) => o.action === 'build' && o.tower === cheapest.id),
  `lazy.json builds ONLY cheapest tower (${cheapest.id}, cost ${cheapest.cost})`
);
assert(
  winOrders.every((o) => typeof o.wave === 'number' && typeof o.x === 'number' && typeof o.y === 'number'),
  `win.json orders match canonical { wave, action, tower, x, y } schema (${winOrders.length} orders)`
);

const w1 = runHeadlessGame(1, winOrders);
const w2 = runHeadlessGame(1, winOrders);
const l1 = runHeadlessGame(1, lazyOrders);
assert(w1.won && w1.wave === 30 && w1.lives > 0, `win.json wins seed 1: ${JSON.stringify(w1)}`);
assert(JSON.stringify(w1) === JSON.stringify(w2), 'win.json is 100% deterministic across runs');
assert(!l1.won && l1.lives === 0 && l1.wave <= 15, `lazy.json loses on seed 1 <= W15: ${JSON.stringify(l1)}`);

console.log('\n=== 2. EDGE CASES (EMPTY & INVALID ORDERS) ===');
const rEmpty = runHeadlessGame(1, []);
assert(!rEmpty.won && rEmpty.lives === 0 && rEmpty.wave >= 1, `empty orders lose cleanly: ${JSON.stringify(rEmpty)}`);
const rJunk = runHeadlessGame(1, [
  { wave: 1, action: 'build', tower: 'nonexistent', x: 9999, y: 9999 },
  { wave: 1, action: 'sell', tower: 'sundew', x: BUILD_SPOTS[0].x, y: BUILD_SPOTS[0].y },
  { wave: 1, action: 'upgrade', tower: 'sundew', x: BUILD_SPOTS[0].x, y: BUILD_SPOTS[0].y },
  { wave: 1, action: 'build', tower: 'sundew', x: BUILD_SPOTS[0].x, y: BUILD_SPOTS[0].y },
  { wave: 1, action: 'build', tower: 'mist', x: BUILD_SPOTS[0].x, y: BUILD_SPOTS[0].y }, // occupied spot!
]);
assert(!rJunk.won && rJunk.lives === 0, `invalid/occupied orders handled safely without crashing: ${JSON.stringify(rJunk)}`);

console.log('\n=== 3. EXHAUSTIVE MONO-TOWER STRESS TEST (6 TOWERS × 4 ORDERS × 4 POLICIES = 96 RUNS) ===');
const rng = new SeededRNG(777);
const shuffledSpots = [...BUILD_SPOTS].sort(() => rng.next() - 0.5);
const primeIds = [4, 3, 2, 1, 14, 15, 10, 11, 8, 9, 12, 19, 5, 6, 0, 16, 20, 13, 7, 17, 18, 21, 22, 23];
const orderings = [
  { name: 'forward', spots: BUILD_SPOTS },
  { name: 'reverse', spots: [...BUILD_SPOTS].reverse() },
  { name: 'prime', spots: primeIds.map((id) => BUILD_SPOTS[id]) },
  { name: 'shuffled', spots: shuffledSpots },
];

let worstMonoWave = 0;
let monoViolations = 0;
for (const def of TOWER_LIST) {
  let towerMaxW = 0;
  for (const ord of orderings) {
    for (const pol of ['base', 'default', 'a', 'b'] as const) {
      const orders: Order[] = [];
      for (let i = 0; i < ord.spots.length; i++) {
        const sp = ord.spots[i];
        orders.push({ wave: 1, action: 'build', tower: def.id, x: sp.x, y: sp.y });
        if (pol !== 'base' && i < 10) {
          const upTower = pol === 'default' ? def.id : `${def.id}:${pol}`;
          orders.push({ wave: 1 + i, action: 'upgrade', tower: upTower, x: sp.x, y: sp.y });
          orders.push({ wave: 2 + i, action: 'upgrade', tower: upTower, x: sp.x, y: sp.y });
        }
      }
      const res = runHeadlessGame(1, orders);
      if (res.wave > towerMaxW) towerMaxW = res.wave;
      if (res.wave > worstMonoWave) worstMonoWave = res.wave;
      if (res.won || res.wave > 15) {
        monoViolations++;
        console.error(`    MONO VIOLATION: ${def.id} (${ord.name}/${pol}) reached W${res.wave} won=${res.won}`);
      }
    }
  }
  console.log(`  ${def.id.padEnd(8)} max wave across 16 mono variants: W${towerMaxW}`);
}
assert(monoViolations === 0, `All 96 mono-tower scripts lose <= Wave 15 (worst: W${worstMonoWave})`);

console.log('\n=== 4. FILM DIRECTOR 60-68s STABILITY CHECK ===');
for (const fps of [60, 30, 20]) {
  const eng = new GameEngine(1, true);
  const dir = new FilmDirector();
  let speed = 1;
  let acc = 0;
  for (let f = 1; f <= fps * 68; f++) {
    dir.update(1 / fps, eng, { setSpeed: (s) => (speed = s), selectTower: () => {} });
    if (!eng.lost && !eng.won) {
      acc += (1 / fps) * speed;
      let steps = 0;
      while (acc >= FIXED_DT && steps < 20) {
        eng.step(FIXED_DT, false);
        acc -= FIXED_DT;
        steps++;
      }
    }
  }
  const uniqueTypes = new Set(eng.towers.map((t) => t.type)).size;
  assert(
    !eng.lost && eng.wave >= 20 && uniqueTypes === 6 && eng.totalSynergies > 400,
    `Film @${fps}fps @68s: W${eng.wave}, lives=${eng.lives}, types=${uniqueTypes}/6, synergies=${eng.totalSynergies}`
  );
}

console.log(`\n=== SUMMARY: ${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} FAILURES`} ===`);
if (failures > 0) process.exit(1);
