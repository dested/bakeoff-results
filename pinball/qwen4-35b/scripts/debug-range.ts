import { PinballGame, FIXED_DT } from '../src/engine/game';
import { neonNights } from '../src/engine/tables/neon';

const seed = Number(process.argv[2] ?? 1);
const game = new PinballGame(neonNights, { seed, autoPlay: true, balls: 3, emitEvents: false });

let steps = 0;
const maxSteps = Math.ceil(120 / FIXED_DT);
let minY = 9999, maxY = -9999, sumX = 0, sumY = 0, n = 0;
let belowFlipper = 0;
let inGap = 0;
const ys: number[] = [];

while (steps < maxSteps && !game.gameOver) {
  game.step(FIXED_DT);
  game.drainEvents();
  steps++;
  if (game.ball && game.ballState === 'play') {
    const y = game.ball.p.y;
    const x = game.ball.p.x;
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    sumX += x; sumY += y; n++;
    if (y > 1380) belowFlipper++;
    if (y > 1400 && x > 464 && x < 536) inGap++;
    if (steps % 120 === 0) ys.push(Math.round(y));
  }
}

console.log(`seed ${seed}: score=${game.score} drained=${game.drained} time=${game.time.toFixed(1)}`);
console.log(`ball y range: ${Math.round(minY)} .. ${Math.round(maxY)}  (table 0..1600, drain at 1552)`);
console.log(`avg pos: (${Math.round(sumX/n)}, ${Math.round(sumY/n)})`);
console.log(`steps with y>1380 (flipper zone): ${belowFlipper} (${(belowFlipper/steps*100).toFixed(1)}%)`);
console.log(`steps in middle gap (y>1400, x 464-536): ${inGap}`);
console.log(`y samples every 0.5s: ${ys.slice(0, 60).join(',')}`);