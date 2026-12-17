import { PinballGame, FIXED_DT } from '../src/engine/game';
import { neonNights } from '../src/engine/tables/neon';

interface Result {
  score: number;
  drained: number;
  escaped: number;
  seconds: number;
  steps: number;
  ended: boolean;
  table: string;
  seed: number;
}

function playHeadless(config: any, seed: number, balls: number, maxSeconds = 400): Result {
  const game = new PinballGame(config, { seed, autoPlay: true, balls, emitEvents: false });
  const maxSteps = Math.ceil(maxSeconds / FIXED_DT);
  let steps = 0;
  let ended = false;
  while (steps < maxSteps) {
    game.step(FIXED_DT);
    game.drainEvents();
    steps++;
    if (game.gameOver) {
      ended = true;
      break;
    }
  }
  const s = game.snapshot();
  return { ...s, steps, ended };
}

function runSuite(label: string, config: any, seeds: number[], balls: number) {
  console.log(`\n=== ${label} ===`);
  let totalEscaped = 0;
  let unfinished = 0;
  const scores: number[] = [];
  const seconds: number[] = [];
  for (const seed of seeds) {
    const r = playHeadless(config, seed, balls);
    totalEscaped += r.escaped;
    if (!r.ended) unfinished++;
    scores.push(r.score);
    seconds.push(r.seconds);
    const flag = r.escaped > 0 ? ' <-- ESCAPED!' : !r.ended ? ' <-- UNFINISHED' : '';
    console.log(
      `seed ${String(seed).padEnd(6)} score ${String(r.score).padStart(8)}  drained ${r.drained}  escaped ${r.escaped}  ${r.seconds.toFixed(1)}s  steps ${r.steps}${flag}`
    );
  }
  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  const avgSec = seconds.reduce((a, b) => a + b, 0) / seconds.length;
  console.log(`--- summary: escaped=${totalEscaped} unfinished=${unfinished} avgScore=${avgScore.toFixed(0)} avgSeconds=${avgSec.toFixed(1)}`);
  return { totalEscaped, unfinished, avgScore, avgSec };
}

// determinism check
function checkDeterminism(config: any, seed: number, balls: number) {
  const a = playHeadless(config, seed, balls);
  const b = playHeadless(config, seed, balls);
  const same = a.score === b.score && a.drained === b.drained && a.escaped === b.escaped && Math.abs(a.seconds - b.seconds) < 1e-9;
  console.log(`\n=== determinism (seed ${seed}) ===`);
  console.log(`run A: score=${a.score} drained=${a.drained} escaped=${a.escaped} seconds=${a.seconds.toFixed(4)}`);
  console.log(`run B: score=${b.score} drained=${b.drained} escaped=${b.escaped} seconds=${b.seconds.toFixed(4)}`);
  console.log(same ? 'DETERMINISTIC: yes' : 'DETERMINISTIC: NO  <<< BUG');
  return same;
}

const seeds = [1, 2, 3, 42, 123, 777, 31337, 99999];
const balls = 3;

const det = checkDeterminism(neonNights, 42, balls);
const summary = runSuite('Neon Nights', neonNights, seeds, balls);

console.log('\n========================================');
console.log(`ESCAPED TOTAL: ${summary.totalEscaped} (want 0)`);
console.log(`UNFINISHED GAMES: ${summary.unfinished} (want 0)`);
console.log(`DETERMINISM: ${det ? 'OK' : 'FAIL'}`);
console.log('========================================');

if (summary.totalEscaped > 0 || summary.unfinished > 0 || !det) {
  process.exit(1);
}