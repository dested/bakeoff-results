import { PinballGame, FIXED_DT } from '../src/engine/game';
import { neonNights } from '../src/engine/tables/neon';
const game = new PinballGame(neonNights, { seed: 42, autoPlay: true, emitEvents: true });
const max = Math.ceil(90 / FIXED_DT);
const pos: Record<string, number> = {};
for (let i = 0; i < max; i++) {
  game.step(FIXED_DT);
  for (const e of game.drainEvents()) {
    if (e.type === 'stuck') {
      const k = `${Math.round(e.x / 50) * 50},${Math.round(e.y / 50) * 50}`;
      pos[k] = (pos[k] ?? 0) + 1;
    }
  }
  if (game.gameOver) break;
}
const sorted = Object.entries(pos).sort((a, b) => b[1] - a[1]);
console.log(sorted.slice(0, 12).map(([k, v]) => `${k}: ${v}`).join('  '));
