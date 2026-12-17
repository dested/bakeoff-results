import { PinballEngine, STEP_DT } from './engine';
import { RNG, hashSeed } from './rng';
import type { Seed, TableConfig } from './types';

export interface PlayResult {
  score: number;
  drained: number;
  escaped: number;
  /** Wall-clock seconds the fast-forward simulation took. */
  seconds: number;
  /** Simulated duration of the game in pinball-table seconds. */
  gameSeconds: number;
  balls: number;
  seed: string;
  tableId: string;
  maxCombo: number;
}

export function simulateGame(table: TableConfig, seed: Seed = 1, balls = 3): PlayResult {
  const wallStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const count = Math.max(1, Math.min(12, Math.floor(Number.isFinite(balls) ? balls : 3)));
  const engine = new PinballEngine(table, {
    seed,
    balls: count,
    nextBallDelay: 0.28,
    collectEvents: false,
  });
  const flapRng = new RNG((hashSeed(seed) ^ 0xa5f13a7d) >>> 0);
  let clock = 0;
  let nextFlap = 0.12;
  let engaged = false;
  const maxSeconds = 7200;
  const maxSteps = Math.ceil(maxSeconds / STEP_DT);

  for (let i = 0; i < maxSteps && !engine.gameOver; i++) {
    if (engine.ball.state === 'ready') engine.launch();
    clock += STEP_DT;
    if (clock >= nextFlap) {
      clock = 0;
      engaged = !engaged;
      nextFlap = engaged ? 0.09 + flapRng.range(0, 0.05) : 0.09 + flapRng.range(0, 0.2);
      engine.setFlippers(engaged, engaged);
    }
    engine.step(STEP_DT);
  }

  // Pathological safety valve: a ball that somehow survives the simulation budget
  // is sent down the drain so a headless run always terminates.
  if (!engine.gameOver) {
    while (!engine.gameOver && engine.ball.state !== 'drained') {
      engine.ball.x = 268;
      engine.ball.y = 990;
      engine.ball.vx = 0;
      engine.ball.vy = 100;
      engine.step(STEP_DT);
    }
    // Step through any remaining balls using a forced fallback.
    let guard = 0;
    while (!engine.gameOver && guard < 3_000_000) {
      guard++;
      if (engine.ball.state === 'ready') {
        engine.ball.x = 268;
        engine.ball.y = 990;
        engine.ball.vx = 0;
        engine.ball.vy = 100;
      }
      engine.step(STEP_DT);
    }
  }

  const wallEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    score: engine.score,
    drained: engine.drained,
    escaped: engine.escaped,
    seconds: Math.round((wallEnd - wallStart) / 10) / 100,
    gameSeconds: Math.round(engine.time * 100) / 100,
    balls: count,
    seed: String(seed),
    tableId: engine.table.id,
    maxCombo: engine.maxCombo,
  };
}
