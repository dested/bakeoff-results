// Play a whole game with no rendering, flippers flapping at random. Fully deterministic:
// the only inputs come from the seed.
import { Game } from './game.ts';
import { TICK } from './physics.ts';
import { Rng } from './rng.ts';
import type { Compiled } from './table.ts';

export interface PlayResult {
  score: number;
  drained: number;
  escaped: number;
  seconds: number; // simulated game time
}

const MAX_SECONDS_PER_BALL = 10 * 60; // a safety net only; games end long before this

/** Random flapping: each flipper is pressed and released on its own irregular rhythm. */
export class Flapper {
  rng: Rng;
  next = [0, 0];
  on = [false, false];
  constructor(seed: number) {
    this.rng = new Rng(seed ^ 0x5eed);
  }
  drive(game: Game) {
    const t = game.time;
    for (let i = 0; i < 2; i++) {
      if (t < this.next[i]) continue;
      this.on[i] = !this.on[i];
      this.next[i] = t + (this.on[i] ? this.rng.range(0.07, 0.22) : this.rng.range(0.08, 0.42));
      game.setFlipper(i ? 'right' : 'left', this.on[i]);
    }
  }
}

export function playGame(table: Compiled, seed: number, balls?: number, onTick?: (g: Game) => void): PlayResult {
  const game = new Game(table, seed, { balls });
  game.quiet = true;
  game.world.quiet = true;
  game.autoLaunch = true;
  const flap = new Flapper(game.world.rng.s);
  const maxTicks = (MAX_SECONDS_PER_BALL * game.ballsPerGame) / TICK;
  while (game.phase !== 'over' && game.world.ticks < maxTicks) {
    flap.drive(game);
    game.step();
    onTick?.(game);
  }
  return {
    score: game.score,
    drained: game.drained,
    escaped: game.world.escaped,
    seconds: Math.round(game.time * 1000) / 1000,
  };
}
