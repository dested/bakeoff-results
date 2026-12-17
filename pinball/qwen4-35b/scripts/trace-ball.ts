import { PinballGame, FIXED_DT } from '../src/engine/game';
import { neonNights } from '../src/engine/tables/neon';

const seed = parseInt(process.argv[2] ?? '42', 10);
const seconds = parseFloat(process.argv[3] ?? '120');
const game = new PinballGame(neonNights, { seed, autoPlay: true, emitEvents: true });

const maxSteps = Math.ceil(seconds / FIXED_DT);
let lastLog = -10;
let lastTags: string[] = [];
for (let i = 0; i < maxSteps; i++) {
  game.step(FIXED_DT);
  const evs = game.drainEvents();
  for (const e of evs) if (e.type !== 'flipper') lastTags.push(e.type);
  if (lastTags.length > 6) lastTags = lastTags.slice(-6);
  const t = Math.floor(game.time);
  if (t !== lastLog && game.time - lastLog >= 2) {
    lastLog = game.time;
    const b = game.ball;
    console.log(
      `t=${game.time.toFixed(1)} state=${game.ballState} pos=${b ? `(${b.p.x.toFixed(0)},${b.p.y.toFixed(0)})` : 'null'} v=${b ? `(${b.v.x.toFixed(0)},${b.v.y.toFixed(0)})` : '-'} score=${game.score} drained=${game.drained} tags=${lastTags.join(',')}`
    );
  }
  if (game.gameOver) {
    console.log(`GAME OVER at t=${game.time.toFixed(1)} score=${game.score}`);
    break;
  }
}