import { Game, Table } from './game';
import { Rng } from './rng';
import { DT } from './world';
import type { TableDef } from './types';

export interface PlayResult { score: number; drained: number; escaped: number; seconds: number }
export interface PlayStats extends PlayResult { searches: number; lost: number; hits: Record<string, number>; perBall: number[]; timedOut: boolean; progress: number }

/** Longest a single ball may stay in play before the run is called off, in table seconds. */
const BALL_LIMIT = 900;

/** A whole game with the flippers just flapping. Headless, deterministic, as fast as the CPU goes. */
export function flapGame(def: TableDef | Table, seed: unknown, balls: number, onStep?: (g: Game) => void): PlayStats {
  const T = def instanceof Table ? def : new Table(def);
  const g = new Game(T, seed, { quiet: true, balls: Math.max(1, Math.floor(balls) || 1) });
  const hand = new Rng(`hands ${seed}`); // the flapping has its own dice
  const hits: Record<string, number> = {}; const perBall: number[] = [];
  const hit = g.hit.bind(g); g.hit = (k, p, b, v) => { const id = k === 'enter' ? `enter ${T.parts[p].id}` : T.parts[p].id!; hits[id] = (hits[id] ?? 0) + 1; hit(k, p, b, v); };
  g.start();
  let tl = 0, tr = 0, pull = 0.5, began = 0, ball = 0, timedOut = false;
  while (g.phase !== 'over') {
    const t = g.world.time;
    if (g.ball !== ball) { if (ball) perBall.push(t - began); ball = g.ball; began = t; }
    if (t >= tl) { g.input.left = !g.input.left; tl = t + (g.input.left ? hand.range(0.06, 0.2) : hand.range(0.08, 0.4)); }
    if (t >= tr) { g.input.right = !g.input.right; tr = t + (g.input.right ? hand.range(0.06, 0.2) : hand.range(0.08, 0.4)); }
    if (g.ballInLane() && g.phase === 'plunge') { if (!g.input.plunge && g.pull === 0) { g.input.plunge = true; pull = hand.range(0.55, 1); } if (g.pull >= pull) g.input.plunge = false; } else g.input.plunge = false;
    g.step(); onStep?.(g);
    if (t - began > BALL_LIMIT) { timedOut = true; break; }
  }
  perBall.push(g.world.time - began);
  return { score: g.score, drained: g.drained, escaped: g.escaped, seconds: Math.round(g.world.steps) * DT, searches: g.searches, lost: g.lost, hits, perBall, timedOut, progress: g.progress };
}
