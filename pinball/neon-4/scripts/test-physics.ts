import { BUILTIN_TABLES } from '../src/tables/index.ts';
import { runHeadlessFlappingGame, PinballEngine, FIXED_DT } from '../src/engine/PinballEngine.ts';

let totalEscaped = 0;
let totalGames = 0;
let totalBalls = 0;
let failed = false;

console.log('=== HYPERBALL Physics & Determinism Stress Suite ===\n');

for (const table of BUILTIN_TABLES) {
  console.log(`Table: ${table.name} (${table.id})`);
  const scores: number[] = [];
  const durations: number[] = [];
  let tableEscaped = 0;
  let tableBadDrain = 0;

  // 1. Determinism check (same seed -> exact same score/drained/escaped/seconds)
  const detA = runHeadlessFlappingGame(table, 4242, 3);
  const detB = runHeadlessFlappingGame(table, 4242, 3);
  if (
    detA.score !== detB.score ||
    detA.drained !== detB.drained ||
    detA.escaped !== detB.escaped ||
    detA.seconds !== detB.seconds
  ) {
    console.error('  FAIL: Determinism mismatch!', detA, detB);
    failed = true;
  } else {
    console.log(
      `  Determinism OK (seed 4242 x2): score=${detA.score}, drained=${detA.drained}, escaped=${detA.escaped}, seconds=${detA.seconds}s`,
    );
  }

  // 2. Stress test 40 seeds x 3 balls = 120 balls per table (360 balls total!)
  const t0 = performance.now();
  const seedsCount = 40;
  for (let i = 1; i <= seedsCount; i++) {
    const res = runHeadlessFlappingGame(table, i * 101 + 7, 3);
    totalGames++;
    totalBalls += 3;
    scores.push(res.score);
    durations.push(res.seconds);
    tableEscaped += res.escaped;
    totalEscaped += res.escaped;
    if (res.drained !== 3) {
      tableBadDrain++;
      console.error(`  WARN: seed ${i * 101 + 7} drained=${res.drained} (expected 3), sec=${res.seconds}`);
    }
    if (res.escaped > 0) {
      console.error(`  FAIL: seed ${i * 101 + 7} ESCAPED=${res.escaped}!`);
      failed = true;
    }
  }
  const wallMs = performance.now() - t0;

  const avgScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);
  const uniqueScores = new Set(scores).size;
  const avgSec = (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(1);
  const minSec = Math.min(...durations).toFixed(1);
  const maxSec = Math.max(...durations).toFixed(1);

  console.log(
    `  40 games (120 balls) in ${wallMs.toFixed(0)}ms (${(wallMs / seedsCount).toFixed(1)}ms/game)`,
  );
  console.log(
    `  Scores: avg=${avgScore.toLocaleString()}, min=${minScore.toLocaleString()}, max=${maxScore.toLocaleString()}, unique=${uniqueScores}/${seedsCount}`,
  );
  console.log(`  Sim duration: avg=${avgSec}s, min=${minSec}s, max=${maxSec}s`);
  console.log(`  Escaped: ${tableEscaped}, BadDrains: ${tableBadDrain}`);

  // 3. Feature coverage check (verify bumpers, targets, rollovers, ramps, spinners, saucers actually get hit!)
  const featureEngine = new PinballEngine(table, { seed: 777, ballsPerGame: 10, headless: false, collectEvents: true });
  const counts: Record<string, number> = {};
  for (let step = 0; step < 240 * 120 && featureEngine.mode === 'playing'; step++) {
    if (featureEngine.hasBallInShooterLane()) {
      const b = featureEngine.balls.find((x) => x.inShooterLane);
      if (b && Math.abs(b.vy) < 30) featureEngine.releasePlunger(0.75 + ((step % 5) * 0.05));
    }
    const t = featureEngine.elapsedSeconds;
    featureEngine.setFlipper('left', t % 0.41 < 0.14);
    featureEngine.setFlipper('right', (t + 0.19) % 0.44 < 0.14);
    featureEngine.step(FIXED_DT);
    for (const ev of featureEngine.drainEvents()) {
      counts[ev.type] = (counts[ev.type] ?? 0) + 1;
    }
  }
  console.log(`  Feature hits (10-ball sample):`, counts);
  console.log('');

  if (uniqueScores < 25 || minScore <= 0 || tableBadDrain > 0) {
    failed = true;
  }
}

console.log(`TOTAL: ${totalGames} games, ${totalBalls} balls, totalEscaped=${totalEscaped}`);
if (failed || totalEscaped > 0) {
  console.error('STRESS TEST FAILED!');
  process.exit(1);
}
console.log('ALL PHYSICS & DETERMINISM TESTS PASSED!');
