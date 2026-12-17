import { PinballGame, FIXED_DT } from '../src/engine/game';
import { neonNights } from '../src/engine/tables/neon';

const seed = Number(process.argv[2] ?? 31337);
const game = new PinballGame(neonNights, { seed, autoPlay: true, balls: 3, emitEvents: false });

let steps = 0;
const maxSteps = Math.ceil(60 / FIXED_DT);
let lastLog = -1;
const trajectory: { x: number; y: number; vx: number; vy: number; state: string; t: number }[] = [];

while (steps < maxSteps && !game.gameOver) {
  game.step(FIXED_DT);
  game.drainEvents();
  steps++;
  if (game.ball && steps % 24 === 0) {
    trajectory.push({
      x: Math.round(game.ball.p.x),
      y: Math.round(game.ball.p.y),
      vx: Math.round(game.ball.v.x),
      vy: Math.round(game.ball.v.y),
      state: game.ballState,
      t: Number(game.time.toFixed(2)),
    });
  }
}

console.log(`seed ${seed}: score=${game.score} drained=${game.drained} escaped=${game.escaped} ballsLeft=${game.ballsLeft} state=${game.ballState} time=${game.time.toFixed(1)} gameOver=${game.gameOver}`);
console.log('ball state:', game.ballState, 'ball pos:', game.ball ? `${Math.round(game.ball.p.x)},${Math.round(game.ball.p.y)}` : 'none', 'vel:', game.ball ? `${Math.round(game.ball.v.x)},${Math.round(game.ball.v.y)}` : '');
console.log('\nTrajectory (every 0.1s):');
for (const p of trajectory.slice(0, 80)) {
  console.log(`t=${String(p.t).padStart(6)}  (${String(p.x).padStart(4)},${String(p.y).padStart(4)})  v=(${String(p.vx).padStart(5)},${String(p.vy).padStart(5)})  ${p.state}`);
}