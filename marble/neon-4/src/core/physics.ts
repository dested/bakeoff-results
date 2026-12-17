import {
  CORRIDOR_LIMIT,
  FIXED_DT,
  LANDING_FORGIVE,
  MARBLE_RADIUS,
  NEAR_MISS_OBS_DIST,
  OBSTACLE_FORGIVE,
  SLICK_ACCEL_SCALE,
  STEER_MAX_ACCEL,
  STEER_MAX_SPEED,
  SUBSTEPS_PER_BEAT,
} from './constants';
import type { DeathReason, Obstacle, Tile } from './types';

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Shared deterministic lateral steering step used identically by humans AND the solver bot.
 * Inputs:
 *   x, vx       - current lateral position & velocity
 *   desiredVx   - commanded velocity (automatically clamped to [-STEER_MAX_SPEED, STEER_MAX_SPEED])
 *   windAccel   - active crosswind lateral acceleration
 *   slick       - true when bouncing off a Celadon Glaze slick plate
 *   dt          - timestep (FIXED_DT)
 */
export function stepLateralPhysics(
  x: number,
  vx: number,
  desiredVx: number,
  windAccel: number,
  slick: boolean,
  dt: number = FIXED_DT,
): { x: number; vx: number } {
  const clampedTarget = clamp(desiredVx, -STEER_MAX_SPEED, STEER_MAX_SPEED);
  const maxAccel = STEER_MAX_ACCEL * (slick ? SLICK_ACCEL_SCALE : 1.0);
  const maxDeltaV = maxAccel * dt;
  const steerDv = clamp(clampedTarget - vx, -maxDeltaV, maxDeltaV);
  let nextVx = vx + steerDv + windAccel * dt;
  nextVx = clamp(nextVx, -STEER_MAX_SPEED * 1.15, STEER_MAX_SPEED * 1.15);
  let nextX = x + nextVx * dt;
  if (nextX < -CORRIDOR_LIMIT) {
    nextX = -CORRIDOR_LIMIT;
    if (nextVx < 0) nextVx = 0;
  } else if (nextX > CORRIDOR_LIMIT) {
    nextX = CORRIDOR_LIMIT;
    if (nextVx > 0) nextVx = 0;
  }
  return { x: nextX, vx: nextVx };
}

/**
 * Analytical parabolic height for a beat-locked bounce arc.
 * Phase u in [0, 1].
 */
export function evalBounceY(startY: number, endY: number, apex: number, u: number): number {
  return (1 - u) * startY + u * endY + 4 * apex * u * (1 - u);
}

/**
 * Instantaneous vertical velocity along the beat-locked parabolic arc.
 */
export function evalBounceVy(
  startY: number,
  endY: number,
  apex: number,
  u: number,
  durationSec: number,
): number {
  return (endY - startY + 4 * apex * (1 - 2 * u)) / durationSec;
}

/**
 * Tile lateral center X at a given beatFloat time (handles sliding brass-rail bridges).
 */
export function getTileXAtBeat(tile: Tile, beatFloat: number): number {
  if (tile.kind !== 'moving' || tile.moveAmp === 0 || tile.movePeriodBeats <= 0) {
    return tile.baseX;
  }
  return tile.baseX + tile.moveAmp * Math.sin((2 * Math.PI * beatFloat) / tile.movePeriodBeats + tile.movePhase);
}

/**
 * Blooming openness [0..1] for 'lotus' tiles (1.0 when open and ready to land).
 */
export function getLotusOpenness(tile: Tile, beatFloat: number): number {
  if (tile.kind !== 'lotus') return 1.0;
  const beatsUntil = tile.beat - beatFloat;
  if (beatsUntil <= 0.15) return 1.0;
  if (beatsUntil >= 3.2) return 0.0;
  const t = 1 - (beatsUntil - 0.15) / 3.05;
  // Smooth ease-out cubic
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

/**
 * Dynamic lateral X of a swinging brass pendulum bob at beatFloat.
 */
export function getPendulumState(
  obs: Obstacle,
  beatFloat: number,
): { angle: number; bobX: number; bobY: number } {
  const maxAngle = obs.amp; // radians, e.g. 0.58 rad
  const angle = maxAngle * Math.sin((2 * Math.PI * beatFloat) / obs.periodBeats + obs.phase);
  const pivotY = obs.baseY + obs.pivotHeight;
  const armLen = obs.pivotHeight - 1.05; // bottom of arc passes cleanly at bounce mid-height
  const bobX = obs.x + Math.sin(angle) * armLen;
  const bobY = pivotY - Math.cos(angle) * armLen;
  return { angle, bobX, bobY };
}

/**
 * Dynamic top height above baseY of a rhythmic stone piston at beatFloat.
 */
export function getPistonHeight(obs: Obstacle, beatFloat: number): number {
  const wave = 0.5 + 0.5 * Math.sin((2 * Math.PI * beatFloat) / obs.periodBeats + obs.phase);
  // Crisp musical plateau: low (0) when sunk, full height when raised
  const shaped = clamp((wave - 0.25) / 0.5, 0, 1);
  return shaped * obs.height;
}

/**
 * Dynamic rotation angle (radians) of a rotating brass sweeper turnstile.
 */
export function getSweeperAngle(obs: Obstacle, beatFloat: number): number {
  return (2 * Math.PI * beatFloat) / obs.periodBeats + obs.phase;
}

/**
 * Check if marble at (mx, my, ms) at beatFloat collides with an obstacle,
 * AND returns the closest surface clearance distance for near-miss detection & bot planning.
 */
export function checkObstacleClearance(
  obs: Obstacle,
  mx: number,
  my: number,
  ms: number,
  beatFloat: number,
): { hit: boolean; clearance: number; reason: DeathReason } {
  const r = Math.max(0.18, MARBLE_RADIUS - OBSTACLE_FORGIVE);
  const ballBottom = my;
  const ballCenterY = my + MARBLE_RADIUS;
  const ballTop = my + MARBLE_RADIUS * 2;

  switch (obs.kind) {
    case 'pillar': {
      // Vertical fluted cylinder centered at (obs.x, obs.s)
      if (ballBottom > obs.baseY + obs.height || ballTop < obs.baseY) {
        return { hit: false, clearance: 99, reason: 'hit_pillar' };
      }
      const dx = mx - obs.x;
      const ds = ms - obs.s;
      const dist = Math.hypot(dx, ds);
      const clearance = dist - (obs.halfWidth + r);
      return { hit: clearance < 0, clearance, reason: 'hit_pillar' };
    }

    case 'barrier': {
      // Box wall [obs.x - hw, obs.x + hw] x [baseY + bottomY, baseY + height] x [s - hd, s + hd]
      const minY = obs.baseY + obs.bottomY;
      const maxY = obs.baseY + obs.height;
      const dy = ballCenterY < minY ? minY - ballCenterY : ballCenterY > maxY ? ballCenterY - maxY : 0;
      const dx = Math.max(0, Math.abs(mx - obs.x) - obs.halfWidth);
      const ds = Math.max(0, Math.abs(ms - obs.s) - obs.halfDepth);
      const dist = Math.hypot(dx, dy, ds);
      const clearance = dist - r;
      return { hit: clearance < 0, clearance, reason: 'hit_barrier' };
    }

    case 'arch': {
      // Two vertical stone piers flanking an open central portal [x - openHalf, x + openHalf]
      // plus a high overhead lintel above [baseY + height, baseY + height + 1.0]
      const ds = Math.max(0, Math.abs(ms - obs.s) - obs.halfDepth);
      if (ds > 2.2) return { hit: false, clearance: 99, reason: 'hit_arch' };

      const leftPierCenter = obs.x - obs.archOpenHalf - obs.archPierWidth * 0.5;
      const rightPierCenter = obs.x + obs.archOpenHalf + obs.archPierWidth * 0.5;
      const pierHalf = obs.archPierWidth * 0.5;

      // Distance to left pier
      const dyPier =
        ballCenterY < obs.baseY
          ? obs.baseY - ballCenterY
          : ballCenterY > obs.baseY + obs.height
            ? ballCenterY - (obs.baseY + obs.height)
            : 0;
      const dxLeft = Math.max(0, Math.abs(mx - leftPierCenter) - pierHalf);
      const dxRight = Math.max(0, Math.abs(mx - rightPierCenter) - pierHalf);
      const dLeft = Math.hypot(dxLeft, dyPier, ds);
      const dRight = Math.hypot(dxRight, dyPier, ds);

      // High overhead lintel (safe for normal 1-beat bounces, blocks soaring over-high crashes if lintel low)
      const lintelMinY = obs.baseY + obs.height;
      const lintelMaxY = lintelMinY + 0.95;
      const totalHalf = obs.archOpenHalf + obs.archPierWidth;
      const dxLintel = Math.max(0, Math.abs(mx - obs.x) - totalHalf);
      const dyLintel =
        ballCenterY < lintelMinY ? lintelMinY - ballCenterY : ballCenterY > lintelMaxY ? ballCenterY - lintelMaxY : 0;
      const dLintel = Math.hypot(dxLintel, dyLintel, ds);

      const minDist = Math.min(dLeft, dRight, dLintel);
      const clearance = minDist - r;
      return { hit: clearance < 0, clearance, reason: 'hit_arch' };
    }

    case 'pendulum': {
      // Heavy bronze bob swinging on beat + thin rod above bob
      const ds = Math.abs(ms - obs.s);
      if (ds > 2.2) return { hit: false, clearance: 99, reason: 'hit_pendulum' };
      const { bobX, bobY } = getPendulumState(obs, beatFloat);
      const dist = Math.hypot(mx - bobX, ballCenterY - bobY, Math.max(0, ds - obs.halfDepth));
      const clearance = dist - (obs.bobRadius + r);
      return { hit: clearance < 0, clearance, reason: 'hit_pendulum' };
    }

    case 'piston': {
      const h = getPistonHeight(obs, beatFloat);
      if (h < 0.25) return { hit: false, clearance: 99, reason: 'hit_piston' };
      const minY = obs.baseY;
      const maxY = obs.baseY + h;
      const dx = Math.max(0, Math.abs(mx - obs.x) - obs.halfWidth);
      const ds = Math.max(0, Math.abs(ms - obs.s) - obs.halfDepth);
      const dy = ballCenterY < minY ? minY - ballCenterY : ballCenterY > maxY ? ballCenterY - maxY : 0;
      const dist = Math.hypot(dx, dy, ds);
      const clearance = dist - r;
      return { hit: clearance < 0, clearance, reason: 'hit_piston' };
    }

    case 'sweeper': {
      // Central pedestal + single horizontal rotating brass vane at mid-bounce height
      const dsCheck = Math.abs(ms - obs.s);
      if (dsCheck > obs.armLength + 1.2) return { hit: false, clearance: 99, reason: 'hit_sweeper' };

      // Check central short pedestal
      const pedH = 1.6;
      const pedDy =
        ballCenterY < obs.baseY ? obs.baseY - ballCenterY : ballCenterY > obs.baseY + pedH ? ballCenterY - (obs.baseY + pedH) : 0;
      const pedDist = Math.hypot(mx - obs.x, ms - obs.s);
      const pedClear = Math.hypot(Math.max(0, pedDist - 0.42), pedDy) - r;

      // Rotating horizontal bar from center (obs.x, obs.s) outward along (cos a, sin a) of length armLength
      const angle = getSweeperAngle(obs, beatFloat);
      const dirX = Math.cos(angle);
      const dirS = Math.sin(angle);
      const relX = mx - obs.x;
      const relS = ms - obs.s;
      const proj = clamp(relX * dirX + relS * dirS, 0, obs.armLength);
      const closestX = obs.x + dirX * proj;
      const closestS = obs.s + dirS * proj;
      const barY = obs.baseY + 1.05;
      const barHalfY = 0.34;
      const barDy =
        ballCenterY < barY - barHalfY
          ? barY - barHalfY - ballCenterY
          : ballCenterY > barY + barHalfY
            ? ballCenterY - (barY + barHalfY)
            : 0;
      const barDist = Math.hypot(mx - closestX, ms - closestS, barDy);
      const barClear = barDist - (0.24 + r);

      const clearance = Math.min(pedClear, barClear);
      return { hit: clearance < 0, clearance, reason: 'hit_sweeper' };
    }
  }
}

/**
 * Check if a landing position x is supported by a tile at beatFloat.
 * Returns edge distance (>0 inside, <0 outside) with LANDING_FORGIVE.
 */
export function evaluateTileSupport(
  tile: Tile,
  x: number,
  beatFloat: number,
): { supported: boolean; edgeMargin: number; tileX: number } {
  const tileX = getTileXAtBeat(tile, beatFloat);
  const distFromCenter = Math.abs(x - tileX);
  const effectiveHalf = tile.halfWidth + LANDING_FORGIVE;
  const edgeMargin = effectiveHalf - distFromCenter;
  return {
    supported: edgeMargin >= 0 && !tile.crumbled,
    edgeMargin,
    tileX,
  };
}

/**
 * Compute conservative reachable lateral range [minX, maxX] over `spanBeats` beats
 * using a fraction `budget` of maximum steering speed and acceleration (used by the
 * generator's Golden Spine to guarantee generous fairness margins!).
 */
export function computeReachableXRange(
  startX: number,
  startVx: number,
  spanBeats: number,
  windAccel: number,
  slick: boolean,
  speedBudget: number = 0.56,
  accelBudget: number = 0.50,
): { minX: number; maxX: number } {
  const steps = spanBeats * SUBSTEPS_PER_BEAT;
  const maxV = STEER_MAX_SPEED * speedBudget;
  const maxA = STEER_MAX_ACCEL * accelBudget * (slick ? SLICK_ACCEL_SCALE : 1.0);

  let loX = startX;
  let loV = startVx;
  let hiX = startX;
  let hiV = startVx;

  for (let i = 0; i < steps; i++) {
    const dvLo = clamp(-maxV - loV, -maxA * FIXED_DT, maxA * FIXED_DT);
    loV = clamp(loV + dvLo + windAccel * FIXED_DT, -STEER_MAX_SPEED, STEER_MAX_SPEED);
    loX = clamp(loX + loV * FIXED_DT, -CORRIDOR_LIMIT, CORRIDOR_LIMIT);

    const dvHi = clamp(maxV - hiV, -maxA * FIXED_DT, maxA * FIXED_DT);
    hiV = clamp(hiV + dvHi + windAccel * FIXED_DT, -STEER_MAX_SPEED, STEER_MAX_SPEED);
    hiX = clamp(hiX + hiV * FIXED_DT, -CORRIDOR_LIMIT, CORRIDOR_LIMIT);
  }

  return { minX: Math.min(loX, hiX), maxX: Math.max(loX, hiX) };
}

/**
 * Simulate a smooth steering trajectory toward targetX over `spanBeats` beats using
 * the EXACT shared lateral physics (optionally scaled by budget for golden spine construction).
 */
export function simulateArcToward(
  startX: number,
  startVx: number,
  targetX: number,
  spanBeats: number,
  windAccel: number,
  slick: boolean,
  speedBudget: number = 1.0,
): { endX: number; endVx: number; pathX: Float32Array } {
  const steps = spanBeats * SUBSTEPS_PER_BEAT;
  const pathX = new Float32Array(steps + 1);
  let x = startX;
  let vx = startVx;
  pathX[0] = x;

  const maxCmd = STEER_MAX_SPEED * speedBudget;
  const kp = 10.5;

  for (let i = 0; i < steps; i++) {
    const remSteps = steps - i;
    const remTime = remSteps * FIXED_DT;
    // Blend proportional seek with exact arrival velocity when approaching landing
    const err = targetX - x;
    let cmdVx = clamp(err * kp, -maxCmd, maxCmd);
    if (remTime > 0.04) {
      const neededAvg = err / remTime;
      if (Math.abs(neededAvg) > Math.abs(cmdVx)) {
        cmdVx = clamp(neededAvg * 1.15, -maxCmd, maxCmd);
      }
    }
    const next = stepLateralPhysics(x, vx, cmdVx, windAccel, slick, FIXED_DT);
    x = next.x;
    vx = next.vx;
    pathX[i + 1] = x;
  }

  return { endX: x, endVx: vx, pathX };
}

export { NEAR_MISS_OBS_DIST };
