import { solveSeed } from '../src/core/bot';
import { GameEngine } from '../src/core/engine';
import { MarbleBot } from '../src/core/bot';
import { FILM_SHOWCASE_SEED, SUBSTEPS_PER_BEAT } from '../src/core/constants';

function runStressTest(): void {
  console.log('=== 1. Verifying 200 seeds x 300 bounces ===');
  const t0 = performance.now();
  let passed = 0;
  const failures: Array<{ seed: number; res: ReturnType<typeof solveSeed> }> = [];

  for (let seed = 1; seed <= 200; seed++) {
    const res = solveSeed(seed, 300);
    if (res.survived && res.bounces === 300) {
      passed++;
    } else {
      failures.push({ seed, res });
    }
  }
  const elapsed = performance.now() - t0;
  console.log(`Passed: ${passed}/200 in ${elapsed.toFixed(1)} ms (${(elapsed / 200).toFixed(2)} ms/seed)`);
  if (failures.length > 0) {
    console.log('Failures:', failures.slice(0, 15));
  }

  console.log('\n=== 2. Verifying Film Showcase Seed (film bot mode, 300 bounces) ===');
  const filmEngine = new GameEngine(FILM_SHOWCASE_SEED, false);
  const filmBot = new MarbleBot('film');
  const patternsSeen = new Set<string>();
  const biomesSeen = new Set<number>();
  let ticks = 0;
  while (filmEngine.status === 'playing' && filmEngine.bounces < 300 && ticks < 700 * SUBSTEPS_PER_BEAT) {
    const cmd = filmBot.computeDesiredVx(filmEngine);
    filmEngine.stepFixed(cmd);
    const meta = filmEngine.world.getRowMeta(Math.floor(filmEngine.beatFloat));
    if (meta) {
      patternsSeen.add(meta.patternName);
      biomesSeen.add(meta.biomeIndex);
    }
    ticks++;
  }
  console.log(
    `Film seed ${FILM_SHOWCASE_SEED}: status=${filmEngine.status}, bounces=${filmEngine.bounces}, score=${filmEngine.score}, medallions=${filmEngine.medallions}, bestStreak=${filmEngine.bestStreak}, nearMisses=${filmEngine.nearMisses}, biomes=${biomesSeen.size}, patterns=${patternsSeen.size}`,
  );
  console.log('Patterns seen in 300 bounces:', [...patternsSeen].join(', '));

  console.log('\n=== 3. Verifying 10-Minute Endless Endurance (10 seeds x 1500 bounces) ===');
  const t1 = performance.now();
  let longPass = 0;
  const longPatterns = new Set<string>();
  for (let s = 1001; s <= 1010; s++) {
    const res = solveSeed(s, 1500);
    if (res.survived) longPass++;
    else console.log(`Long seed ${s} failed at bounce ${res.bounces}: ${res.reason}`);
  }
  // Sample patterns across 1500 bounces on seed 1001
  const eLong = new GameEngine(1001, true);
  const bLong = new MarbleBot('solve');
  while (eLong.status === 'playing' && eLong.bounces < 1500) {
    eLong.stepFixed(bLong.computeDesiredVx(eLong));
    const meta = eLong.world.getRowMeta(Math.floor(eLong.beatFloat));
    if (meta) longPatterns.add(meta.patternName);
  }
  console.log(
    `1500-bounce endurance: ${longPass}/10 passed in ${(performance.now() - t1).toFixed(1)} ms | Total distinct patterns: ${longPatterns.size}`,
  );
  console.log('All patterns seen over 1500 bounces:', [...longPatterns].join(', '));

  console.log('\n=== 4. Verifying Determinism (same seed -> identical outcome) ===');
  const r1 = solveSeed(424242, 300);
  const r2 = solveSeed(424242, 300);
  console.log('Determinism check:', JSON.stringify(r1) === JSON.stringify(r2) ? 'PASS' : 'FAIL', r1);

  if (passed < 200 || longPass < 10 || filmEngine.status !== 'playing') {
    process.exit(1);
  }
}

runStressTest();
