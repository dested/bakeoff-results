// Whole games with nobody watching. This is what window.__pinball.play() and the table checker run.
import { Game, Program } from './game';
import { Rng } from './math';

export interface PlayResult { score: number; drained: number; escaped: number; seconds: number }

/** Two flippers flapping at random, nothing else. The flapping has its own seeded dice so it never disturbs the table's. */
export function flapGame(P: Program, seed: number | string, balls?: number, maxSeconds = 3600): Game {
  const g = new Game(P, seed, { balls, fx: false, autoPlunge: true });
  const dice = new Rng('flap:' + seed);
  let lt = 100, rt = 160, l = false, r = false;
  const max = maxSeconds * 1000;
  for (let t = 0; t < max && g.phase !== 'over'; t++) {
    if (t >= lt) { l = !l; g.flip('left', l); lt = t + (l ? 60 + dice.next() * 120 : 90 + dice.next() * 420); }
    if (t >= rt) { r = !r; g.flip('right', r); rt = t + (r ? 60 + dice.next() * 120 : 90 + dice.next() * 420); }
    g.step();
  }
  return g;
}

export function play(P: Program, seed: number | string, balls?: number): PlayResult {
  const g = flapGame(P, seed, balls);
  return { score: g.score, drained: g.drained, escaped: g.world.escaped, seconds: g.seconds };
}
