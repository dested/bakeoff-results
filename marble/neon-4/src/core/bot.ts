import {
  BOUNCE_APEX_1BEAT,
  BOUNCE_APEX_2BEAT,
  FIXED_DT,
  MEDALLION_HIT_RADIUS,
  STEER_MAX_SPEED,
  STEP_S,
  SUBSTEPS_PER_BEAT,
  TILT_IMPULSE_GAIN,
  TILT_MAX_IMPULSE,
} from './constants';
import { GameEngine } from './engine';
import {
  checkObstacleClearance,
  clamp,
  evalBounceY,
  evaluateTileSupport,
  getTileXAtBeat,
  stepLateralPhysics,
} from './physics';
import type { Obstacle, SolveResult, Tile } from './types';

export type BotMode = 'solve' | 'film';

interface ArcEvaluation {
  valid: boolean;
  endX: number;
  endVx: number;
  edgeMargin: number;
  minObsClearance: number;
  tile: Tile;
  targetX: number;
  curveBias: number;
  kp: number;
  hitMedallion: boolean;
  score: number;
}

/**
 * Computes the exact legal steering velocity command for a given guide law.
 * Strictly obeys STEER_MAX_SPEED (and engine enforces STEER_MAX_ACCEL).
 */
function computeGuideVx(
  x: number,
  targetX: number,
  curveBias: number,
  u: number,
  remTime: number,
  kp: number,
): number {
  const guideX = targetX + curveBias * Math.sin(Math.PI * u);
  const err = guideX - x;
  let cmd = err * kp;
  if (curveBias === 0 && remTime > 0.035) {
    const needed = err / remTime;
    if (Math.abs(needed) > Math.abs(cmd)) {
      cmd = needed * 1.12;
    }
  }
  return clamp(cmd, -STEER_MAX_SPEED, STEER_MAX_SPEED);
}

/**
 * Honest Receding-Horizon Lookahead Marble Bot.
 * Reads ONLY visible world geometry (tiles, obstacles, wind) — zero hidden hints —
 * and outputs steering commands constrained by the exact same V_MAX / A_MAX physics as a human.
 */
export class MarbleBot {
  readonly mode: BotMode;
  private plannedForStartBeat = -1;
  private activeTargetX = 0;
  private activeCurveBias = 0;
  private activeKp = 11.0;

  constructor(mode: BotMode = 'solve') {
    this.mode = mode;
  }

  reset(): void {
    this.plannedForStartBeat = -1;
    this.activeTargetX = 0;
    this.activeCurveBias = 0;
    this.activeKp = 11.0;
  }

  /**
   * Compute legal desiredVx for the current fixed tick of `engine`.
   */
  computeDesiredVx(engine: GameEngine): number {
    if (engine.status !== 'playing') return 0;

    const m = engine.marble;
    if (this.plannedForStartBeat !== m.arcStartBeat) {
      this.planCurrentArc(engine);
      this.plannedForStartBeat = m.arcStartBeat;
    }

    const totalSteps = m.arcSpanBeats * SUBSTEPS_PER_BEAT;
    const remBeats = m.arcSpanBeats * (1 - m.arcPhase);
    const remTime = Math.max(FIXED_DT, remBeats * (SUBSTEPS_PER_BEAT * FIXED_DT));
    void totalSteps;

    return computeGuideVx(
      m.x,
      this.activeTargetX,
      this.activeCurveBias,
      m.arcPhase,
      remTime,
      this.activeKp,
    );
  }

  private planCurrentArc(engine: GameEngine): void {
    const m = engine.marble;
    const world = engine.world;
    const startBeat = m.arcStartBeat;
    const endBeat = m.arcEndBeat;
    const span = m.arcSpanBeats;
    const tiles = world.getTilesAtBeat(endBeat);

    if (tiles.length === 0) {
      this.activeTargetX = m.x;
      this.activeCurveBias = 0;
      this.activeKp = 11.0;
      return;
    }

    const rowEnd = world.getRowMeta(endBeat);
    const wind = rowEnd ? rowEnd.windAccel : 0;
    const obstacles = world.getObstaclesInBeatRange(startBeat, endBeat);

    // Gather candidate landing points across all visible tiles at endBeat
    const candidates: Array<{ tile: Tile; x: number }> = [];
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      if (tile.crumbled) continue;
      const cx = getTileXAtBeat(tile, endBeat);
      candidates.push({ tile, x: cx });
      if (tile.hasMedallion && Math.abs(tile.medallionOffsetX) > 0.12) {
        candidates.push({ tile, x: cx + tile.medallionOffsetX });
      }
      // Sample side offsets on wider slabs (vital for weaving cleanly around pillars, arches & pendulums!)
      if (tile.halfWidth >= 1.4) {
        const spanOff = Math.max(0.5, tile.halfWidth - 0.45);
        candidates.push({ tile, x: cx - spanOff * 0.55 });
        candidates.push({ tile, x: cx + spanOff * 0.55 });
        if (tile.halfWidth >= 2.6) {
          candidates.push({ tile, x: cx - spanOff * 0.92 });
          candidates.push({ tile, x: cx + spanOff * 0.92 });
        }
      }
    }

    // Fast-path: in 'solve' mode, evaluate center & medallion candidates first and skip redundant curve biases
    const curveBiases = obstacles.length > 0 ? [0, -1.5, 1.5, -2.8, 2.8, -4.0, 4.0] : [0];
    let bestEval: ArcEvaluation | null = null;
    let fallbackEval: ArcEvaluation | null = null;

    for (let c = 0; c < candidates.length; c++) {
      const cand = candidates[c];
      for (let bIdx = 0; bIdx < curveBiases.length; bIdx++) {
        const bias = curveBiases[bIdx];
        const ev = this.evaluateArc(
          m.x,
          m.vx,
          startBeat,
          endBeat,
          span,
          m.arcStartY,
          m.arcEndY,
          m.arcApex,
          wind,
          m.slickActive,
          cand.tile,
          cand.x,
          bias,
          this.mode === 'film' ? 9.5 : 11.5,
          obstacles,
          1,
        );

        if (!fallbackEval || ev.score > fallbackEval.score) {
          fallbackEval = ev;
        }

        if (ev.valid) {
          // 1-beat lookahead in 'solve' mode when very safe (blazingly fast!), 2-beat lookahead when tight or in 'film' mode
          const postVx = this.applyLandingKick(ev.endVx, ev.endX, ev.tile, endBeat);
          const lookDepth = this.mode === 'solve' && ev.edgeMargin > 0.7 && ev.minObsClearance > 0.9 ? 1 : 2;
          const futureScore = this.evaluateLookahead(
            engine,
            endBeat,
            ev.endX,
            postVx,
            ev.tile.y,
            ev.tile.kind === 'resonator' ? 2 : 1,
            ev.tile.kind === 'slick',
            lookDepth,
          );
          ev.score += futureScore;

          if (!bestEval || ev.score > bestEval.score) {
            bestEval = ev;
          }

          if (bias === 0 && ev.minObsClearance > 0.75) {
            break;
          }
        }
      }
      // In solve mode, once we found a super-safe candidate with clear continuation, early-exit!
      if (
        this.mode === 'solve' &&
        bestEval &&
        bestEval.valid &&
        bestEval.edgeMargin > 0.85 &&
        bestEval.minObsClearance > 1.1 &&
        bestEval.score > 290
      ) {
        break;
      }
    }

    const chosen = bestEval ?? fallbackEval;
    if (chosen) {
      this.activeTargetX = chosen.targetX;
      this.activeCurveBias = chosen.curveBias;
      this.activeKp = chosen.kp;
    }
  }

  private applyLandingKick(vx: number, landX: number, tile: Tile, beat: number): number {
    if (tile.kind !== 'tilt') return vx;
    const tileX = getTileXAtBeat(tile, beat);
    const offset = landX - tileX;
    return vx + clamp(offset * TILT_IMPULSE_GAIN, -TILT_MAX_IMPULSE, TILT_MAX_IMPULSE);
  }

  private evaluateArc(
    startX: number,
    startVx: number,
    startBeat: number,
    endBeat: number,
    spanBeats: number,
    startY: number,
    endY: number,
    apex: number,
    wind: number,
    slick: boolean,
    tile: Tile,
    targetX: number,
    curveBias: number,
    kp: number,
    obstacles: Obstacle[],
    stride: number = 1,
  ): ArcEvaluation {
    const rawSteps = spanBeats * SUBSTEPS_PER_BEAT;
    const steps = Math.max(1, Math.round(rawSteps / stride));
    const dt = FIXED_DT * stride;
    let x = startX;
    let vx = startVx;
    let minObsClear = 99;
    let hitObs = false;

    for (let i = 0; i < steps; i++) {
      const u = i / steps;
      const remTime = (steps - i) * dt;
      const cmd = computeGuideVx(x, targetX, curveBias, u, remTime, kp);
      const next = stepLateralPhysics(x, vx, cmd, wind, slick, dt);
      x = next.x;
      vx = next.vx;

      if (obstacles.length > 0) {
        const uNext = (i + 1) / steps;
        if (uNext >= 0.05 && uNext <= 0.98) {
          const beatF = startBeat + uNext * spanBeats;
          const my = evalBounceY(startY, endY, apex, uNext);
          const ms = beatF * STEP_S;
          for (let j = 0; j < obstacles.length; j++) {
            const obs = obstacles[j];
            if (Math.abs(ms - obs.s) > 4.2) continue;
            const c = checkObstacleClearance(obs, x, my, ms, beatF);
            if (c.clearance < minObsClear) minObsClear = c.clearance;
            if (c.hit) {
              hitObs = true;
              break;
            }
          }
          if (hitObs) break;
        }
      }
    }

    const sup = evaluateTileSupport(tile, x, endBeat);
    const valid = !hitObs && sup.supported;
    const medX = sup.tileX + tile.medallionOffsetX;
    const hitMedallion =
      valid && tile.hasMedallion && !tile.medallionCollected && Math.abs(x - medX) <= MEDALLION_HIT_RADIUS * 0.92;

    let score = 0;
    if (!valid) {
      score = -10000 + (hitObs ? -3000 + minObsClear * 500 : sup.edgeMargin * 500);
    } else {
      score += Math.min(sup.edgeMargin, 1.4) * 32;
      score += Math.min(minObsClear, 1.6) * 42;
      score -= Math.abs(curveBias) * 3.5;
      score -= Math.abs(vx - startVx) * 0.6;
      if (tile.kind === 'tilt') {
        score -= Math.abs(x - sup.tileX) * 14;
      }
      if (hitMedallion) {
        score += this.mode === 'film' ? 52 : 18;
      }
      if (tile.kind === 'resonator' && this.mode === 'film') {
        score += 24;
      }
    }

    return {
      valid,
      endX: x,
      endVx: vx,
      edgeMargin: sup.edgeMargin,
      minObsClearance: minObsClear,
      tile,
      targetX,
      curveBias,
      kp,
      hitMedallion,
      score,
    };
  }

  /**
   * Fast recursive lookahead evaluating reachability & obstacle clearance 1-2 beats ahead.
   */
  private evaluateLookahead(
    engine: GameEngine,
    curBeat: number,
    curX: number,
    curVx: number,
    curY: number,
    span: 1 | 2,
    slick: boolean,
    depth: number,
  ): number {
    if (depth <= 0) return 0;

    const world = engine.world;
    const nextBeat = curBeat + span;
    const tiles = world.getTilesAtBeat(nextBeat);
    if (tiles.length === 0) return -6000;

    const rowNext = world.getRowMeta(nextBeat);
    const wind = rowNext ? rowNext.windAccel : 0;
    const nextY = rowNext ? rowNext.y : curY;
    const apex = span === 2 ? BOUNCE_APEX_2BEAT : BOUNCE_APEX_1BEAT;
    const obstacles = world.getObstaclesInBeatRange(curBeat, nextBeat);

    let bestFuture = -5000;
    const biases = obstacles.length > 0 ? [0, -1.8, 1.8] : [0];

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      if (tile.crumbled) continue;
      const cx = getTileXAtBeat(tile, nextBeat);
      const pts =
        tile.halfWidth >= 2.2
          ? [cx, cx - (tile.halfWidth - 0.6) * 0.7, cx + (tile.halfWidth - 0.6) * 0.7]
          : [cx];

      for (let p = 0; p < pts.length; p++) {
        for (let b = 0; b < biases.length; b++) {
          const ev = this.evaluateArc(
            curX,
            curVx,
            curBeat,
            nextBeat,
            span,
            curY,
            nextY,
            apex,
            wind,
            slick,
            tile,
            pts[p],
            biases[b],
            11.0,
            obstacles,
            3,
          );

          let val = ev.valid ? 260 + Math.min(ev.edgeMargin, 1.2) * 20 + Math.min(ev.minObsClearance, 1.2) * 24 : -4000;
          if (ev.valid && ev.hitMedallion && this.mode === 'film') {
            val += 28;
          }
          if (ev.valid && depth > 1) {
            const postVx = this.applyLandingKick(ev.endVx, ev.endX, ev.tile, nextBeat);
            val +=
              0.55 *
              this.evaluateLookahead(
                engine,
                nextBeat,
                ev.endX,
                postVx,
                ev.tile.y,
                ev.tile.kind === 'resonator' ? 2 : 1,
                ev.tile.kind === 'slick',
                depth - 1,
              );
          }

          if (val > bestFuture) bestFuture = val;
          if (ev.valid && biases[b] === 0 && ev.minObsClearance > 0.7) break;
        }
      }
      if (bestFuture > 300 && depth === 1) break;
    }

    return bestFuture;
  }
}

/**
 * Synchronous, ultra-fast headless solver for `window.__marble.solve(seed, bounces)`.
 * Runs the EXACT same world generator, physics, obstacle hitboxes, and steering limits as live play.
 */
export function solveSeed(seed: number | string, targetBounces: number): SolveResult {
  const goal = Math.max(0, Math.floor(targetBounces));
  const engine = new GameEngine(seed, true);
  const bot = new MarbleBot('solve');

  if (goal === 0) {
    return { survived: true, bounces: 0, reason: 'survived' };
  }

  // Upper tick safeguard (even if every bounce were a 2-beat resonator, 2.5x beats is ample)
  const maxTicks = (goal * 2 + 12) * SUBSTEPS_PER_BEAT;
  let ticks = 0;

  while (engine.status === 'playing' && engine.bounces < goal && ticks < maxTicks) {
    const cmdVx = bot.computeDesiredVx(engine);
    engine.stepFixed(cmdVx);
    ticks++;
  }

  if (engine.bounces >= goal && engine.status === 'playing') {
    return {
      survived: true,
      bounces: goal,
      reason: 'survived',
    };
  }

  return {
    survived: false,
    bounces: engine.bounces,
    reason: engine.deathReason,
  };
}
