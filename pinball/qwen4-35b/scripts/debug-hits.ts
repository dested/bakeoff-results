import { PinballGame, FIXED_DT } from '../src/engine/game';
import { neonNights } from '../src/engine/tables/neon';

const seed = Number(process.argv[2] ?? 1);
const game = new PinballGame(neonNights, { seed, autoPlay: true, balls: 3, emitEvents: true });

const counts: Record<string, number> = {};
let steps = 0;
const maxSteps = Math.ceil(60 / FIXED_DT);
const bottomHits: { x: number; y: number; type: string }[] = [];

while (steps < maxSteps && !game.gameOver) {
  game.step(FIXED_DT);
  const events = game.drainEvents();
  for (const e of events) {
    counts[e.type] = (counts[e.type] ?? 0) + 1;
    if (e.y > 1150 && (e.type === 'wall' || e.type === 'flipper' || e.type === 'sling')) {
      if (bottomHits.length < 40) bottomHits.push({ x: Math.round(e.x), y: Math.round(e.y), type: e.type });
    }
  }
  steps++;
}

console.log(`seed ${seed}: score=${game.score} drained=${game.drained} time=${game.time.toFixed(1)}`);
console.log('event counts:', JSON.stringify(counts));
console.log('\nbottom-area hits (y>1150):');
for (const h of bottomHits) console.log(`  ${h.type} at (${h.x},${h.y})`);