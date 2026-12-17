import { Sim, FIXED_DT } from './sim';
import { AutoPlayer } from './ai';
import type { TableDef } from './table';

export interface PlayResult {
  score: number;
  drained: number;
  escaped: number;
  seconds: number;
}

/**
 * Play a whole game as fast as the CPU allows, with the auto-player at the
 * controls. Fully deterministic: the same seed always produces the same result.
 */
export function playGame(
  table: TableDef,
  seed: number,
  balls: number,
  opts: { maxSeconds?: number; onStep?: (sim: Sim) => void } = {},
): PlayResult {
  const maxSeconds = opts.maxSeconds ?? 900;
  const sim = new Sim(table, { seed, balls });
  const ai = new AutoPlayer(seed ^ 0x51ed270b);
  const maxSteps = Math.ceil(maxSeconds / FIXED_DT);
  let steps = 0;
  while (sim.phase !== 'gameOver' && steps < maxSteps) {
    ai.update(sim, FIXED_DT);
    sim.step(FIXED_DT);
    steps++;
    if (opts.onStep) opts.onStep(sim);
  }
  return {
    score: sim.score,
    drained: sim.drained,
    escaped: sim.escaped,
    seconds: Math.round(sim.time * 1000) / 1000,
  };
}
