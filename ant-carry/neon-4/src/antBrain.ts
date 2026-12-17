/**
 * STRICTLY LOCAL ANT BRAIN (Rules 2, 3, and 4)
 *
 * Audit guarantee:
 * - This module imports ONLY `types.ts` and `rng.ts`.
 * - It has ZERO access to LoadState, ArenaConfig, walls, slits, coordinates, or any planner.
 * - Each ant sees ONLY its own internal state and `AntLocalSensors` (within a few body lengths
 *   plus the velocity/normal felt through its own mandibles at its grip point).
 */

import type { SeededRNG } from './rng';
import {
  SENSOR_RANGE_LOAD,
  SENSOR_RANGE_WALL,
  type AntAction,
  type AntLocalSensors,
  type AntState,
} from './types';

export interface AntBrainParams {
  /** Base force magnitude exerted by one conformist ant */
  baseForce: number;
  /** Force multiplier for freshly attached / re-oriented leader ants */
  leaderForceMult: number;
  /** Force multiplier when pushing inward vs pulling outward along grip normal */
  pushForceMult: number;
  /** Free ant walking speed (cm/s) */
  walkSpeed: number;
  /** Conformist velocity-alignment angular rate (rad/s) */
  alignRate: number;
  /** Half-saturation grip speed for conformist alignment (cm/s) */
  alignVelHalf: number;
  /** Weak nest scent steering rate for conformists (rad/s) */
  scentRatePuller: number;
  /** Weak nest scent steering rate for leaders (rad/s) */
  scentRateLeader: number;
  /** Local antennae wall-deflection steering rate (rad/s) */
  wallDeflectRate: number;
  /** Angular Brownian noise std dev (rad / sqrt(s)) */
  angularNoise: number;
  /** Stall accumulation rate when grip progress < minProgress (1/s) */
  stallUpRate: number;
  /** Stall decay rate when grip is moving cleanly (1/s) */
  stallDownRate: number;
  /** Minimum progress along desired pull to count as unstalled (cm/s) */
  stallVelMin: number;
  /** Probability a stalled ant detaches instead of pivoting its pull angle */
  stallDetachProb: number;
  /** Base detachment patience range (s) */
  patienceMin: number;
  patienceMax: number;
  /** Leader burst duration range (s) */
  leaderDurMin: number;
  leaderDurMax: number;
}

export const DEFAULT_BRAIN_PARAMS: AntBrainParams = {
  baseForce: 0.64,
  leaderForceMult: 1.28,
  pushForceMult: 0.78,
  walkSpeed: 3.4,
  alignRate: 5.4,
  alignVelHalf: 0.24,
  scentRatePuller: 0.36,
  scentRateLeader: 0.28,
  wallDeflectRate: 5.8,
  angularNoise: 0.58,
  stallUpRate: 0.44,
  stallDownRate: 1.6,
  stallVelMin: 0.26,
  stallDetachProb: 0.32,
  patienceMin: 11.0,
  patienceMax: 24.0,
  leaderDurMin: 1.1,
  leaderDurMax: 2.2,
};

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Smoothly turn angle `cur` toward vector (tx, ty) at angular gain `rate * dt`. */
function steerAngleToward(cur: number, tx: number, ty: number, weight: number): number {
  const len = Math.hypot(tx, ty);
  if (len < 1e-6) return 0;
  const target = Math.atan2(ty, tx);
  const diff = wrapAngle(target - cur);
  return Math.sin(diff) * weight;
}

/**
 * Pure local decision update for a single ant.
 */
export function stepAntBrain(
  ant: AntState,
  s: AntLocalSensors,
  rng: SeededRNG,
  dt: number,
  params: AntBrainParams = DEFAULT_BRAIN_PARAMS,
): AntAction {
  const sqrtDt = Math.sqrt(dt);

  if (ant.attached) {
    return stepAttachedAnt(ant, s, rng, dt, sqrtDt, params);
  } else {
    return stepSearchingAnt(ant, s, rng, dt, sqrtDt, params);
  }
}

function stepAttachedAnt(
  ant: AntState,
  s: AntLocalSensors,
  rng: SeededRNG,
  dt: number,
  sqrtDt: number,
  p: AntBrainParams,
): AntAction {
  ant.attachTime += dt;
  ant.feltVelX = s.gripVelX;
  ant.feltVelY = s.gripVelY;

  // Immediate pinch escape: if wall closes within ~0.55 body lengths of our grip point, let go
  if (s.wallDist < 0.20) {
    return detachAction(ant, s, rng);
  }

  // Leader burst decays into conformist puller
  if (ant.leaderTime > 0) {
    ant.leaderTime -= dt;
    ant.role = ant.leaderTime > 0 ? 'leader' : 'pulling';
  } else {
    ant.role = 'pulling';
  }

  const px = Math.cos(ant.pullAngle);
  const py = Math.sin(ant.pullAngle);

  // 1. Measure local mechanical movement felt through the mandibles
  const gripSpeed = Math.hypot(s.gripVelX, s.gripVelY);
  const progress = s.gripVelX * px + s.gripVelY * py;

  // 2. Local wall proximity sensed by antennae (within ~3.2 body lengths)
  const nearWall = s.wallDist < SENSOR_RANGE_WALL;
  const wallProx = nearWall ? Math.pow(1 - s.wallDist / SENSOR_RANGE_WALL, 1.6) : 0;
  const intoWall = nearWall ? -(px * s.wallAwayX + py * s.wallAwayY) : 0; // >0 means pulling toward wall

  // 3. Update local mechanical stall / frustration
  if (progress < p.stallVelMin) {
    // Pulling without forward grip progress: frustration builds faster if also blocked by a wall
    const deficit = 1 - Math.max(0, progress) / p.stallVelMin;
    const wallBonus = intoWall > 0.15 ? 1.0 + 1.8 * wallProx * intoWall : 1.0;
    ant.stall = Math.min(1.5, ant.stall + dt * p.stallUpRate * deficit * wallBonus);
  } else {
    ant.stall = Math.max(0, ant.stall - dt * p.stallDownRate);
  }

  // 4. Angular update of desired pull direction (pullAngle)
  let dAngle = 0;

  // 4a. Mechanical velocity conformism (Feinerman rigid-body coupling)
  // Conformists strongly lock onto their own grip point's actual motion;
  // leaders stay partially receptive so once a coalition breaks a jam, everyone joins the motion!
  const alignMult = ant.role === 'leader' ? 0.58 : 1.0;
  if (gripSpeed > 0.04) {
    const velGain = (gripSpeed / (gripSpeed + p.alignVelHalf)) * p.alignRate * alignMult;
    dAngle += steerAngleToward(ant.pullAngle, s.gripVelX, s.gripVelY, velGain) * dt;
  }

  // 4b. Weak nest scent (Rule 3: local gradient straight through walls)
  // Notice: when moving strongly (e.g. during a backup or turn), conformism dominates over weak scent!
  // Also suppressed when antennae directly sense a wall blocking the scent direction, or while stalled.
  const scentIntoWall = nearWall ? -(s.scentX * s.wallAwayX + s.scentY * s.wallAwayY) : 0;
  const wallMask = nearWall && scentIntoWall > 0.15 ? Math.max(0.05, 1 - 1.35 * wallProx) : 1.0;
  const stallMask = Math.max(0.15, 1 - 0.85 * Math.min(1, ant.stall));
  const scentGain = (ant.role === 'leader' ? p.scentRateLeader : p.scentRatePuller) * wallMask * stallMask;
  dAngle += steerAngleToward(ant.pullAngle, s.scentX, s.scentY, scentGain) * dt;

  // 4c. Local antennae wall deflection (cannot walk/pull through a wall right in front of us)
  if (nearWall && wallProx > 0.02) {
    // Combine pushing away from wall + tangential sliding along wall
    const tx = -s.wallAwayY * ant.wallSide;
    const ty = s.wallAwayX * ant.wallSide;
    const awayWeight = intoWall > -0.1 ? 1.15 : 0.45;
    const deflectX = s.wallAwayX * awayWeight + tx * 0.65;
    const deflectY = s.wallAwayY * awayWeight + ty * 0.65;
    dAngle += steerAngleToward(ant.pullAngle, deflectX, deflectY, p.wallDeflectRate * wallProx) * dt;
  }

  // 4d. Thermal / sensory angular noise (slightly higher when stalled so jammed crowds unlock)
  const noiseScale = p.angularNoise * (1 + 1.1 * Math.min(1, ant.stall));
  dAngle += rng.gaussian() * noiseScale * sqrtDt;

  ant.pullAngle = wrapAngle(ant.pullAngle + dAngle);

  // 5. Stall response: once local frustration reaches this ant's individual threshold,
  // either detach to search OR decisively re-orient away from the jammed direction!
  if (ant.stall >= ant.stallThreshold) {
    if (rng.next() < p.stallDetachProb) {
      return detachAction(ant, s, rng);
    }
    // Re-orient pull away from the blocked direction (100..175 deg turn), biased away from nearby wall
    const turnSign = rng.next() < 0.5 ? 1 : -1;
    let newAngle = wrapAngle(ant.pullAngle + turnSign * rng.range(1.75, 2.95));
    if (nearWall) {
      // Bias escape direction into the open half-space away from the sensed wall
      const wallEscapeAngle = Math.atan2(s.wallAwayY, s.wallAwayX);
      const sideOffset = ant.wallSide * rng.range(0.15, 1.15);
      newAngle = wrapAngle(wallEscapeAngle + sideOffset);
      if (rng.next() < 0.25) ant.wallSide = -ant.wallSide;
    }
    ant.pullAngle = newAngle;
    ant.stall = 0;
    ant.stallThreshold = rng.range(0.55, 1.05);
    ant.leaderTime = rng.range(p.leaderDurMin, p.leaderDurMax);
    ant.role = 'leader';
  }

  // 6. Natural stochastic turnover (finite patience, shorter when pressed against wall)
  const effectivePatience = nearWall ? ant.patience * (1 - 0.55 * wallProx) : ant.patience;
  if (ant.attachTime >= effectivePatience) {
    return detachAction(ant, s, rng);
  }

  // 7. Compute physical force vector exerted on the load at this grip point
  const fxDir = Math.cos(ant.pullAngle);
  const fyDir = Math.sin(ant.pullAngle);

  // Pullers (outward along grip normal) exert full force; pushers/lifters exert pushForceMult
  const dotNormal = fxDir * s.gripNormalX + fyDir * s.gripNormalY;
  const pullPushFactor = dotNormal >= 0 ? 1.0 : p.pushForceMult + (1 - p.pushForceMult) * (1 + dotNormal);
  const roleFactor = ant.role === 'leader' ? p.leaderForceMult : 1.0;

  // Reduce useless force directly into an immediately adjacent wall
  let wallForceMask = 1.0;
  if (nearWall && s.wallDist < 0.65) {
    const pushIntoWall = -(fxDir * s.wallAwayX + fyDir * s.wallAwayY);
    if (pushIntoWall > 0) {
      wallForceMask = Math.max(0.15, 1 - pushIntoWall * (1 - s.wallDist / 0.65));
    }
  }

  const effort = pullPushFactor * roleFactor * wallForceMask;
  ant.pullEffort = Math.min(1, effort / p.leaderForceMult);

  // Body facing: ants pulling outward face the load (pulling backward), pushing inward face the load too
  // Visually, an ant's mandibles grip the load edge, so its head points opposite gripNormal,
  // leaning slightly into its pulling vector!
  const edgeFace = Math.atan2(-s.gripNormalY, -s.gripNormalX);
  const lean = wrapAngle(ant.pullAngle - (edgeFace + Math.PI));
  ant.heading = wrapAngle(edgeFace + Math.max(-0.45, Math.min(0.45, lean * 0.35)));
  ant.gaitPhase += dt * (4.5 + gripSpeed * 8.5 + effort * 5.0);

  return {
    walkVx: 0,
    walkVy: 0,
    forceX: fxDir * p.baseForce * effort,
    forceY: fyDir * p.baseForce * effort,
    wantAttach: false,
    wantDetach: false,
  };
}

function detachAction(ant: AntState, s: AntLocalSensors, rng: SeededRNG): AntAction {
  ant.attached = false;
  ant.role = 'searching';
  ant.attachTime = 0;
  ant.stall = 0;
  ant.leaderTime = 0;
  ant.searchTime = 0;
  ant.odomX = 0;
  ant.odomY = 0;
  ant.reattachCooldown = rng.range(0.9, 2.2);
  // Step outward from the load edge (and away from any nearby wall)
  let outX = s.gripNormalX + (s.wallDist < SENSOR_RANGE_WALL ? s.wallAwayX * 1.2 : 0);
  let outY = s.gripNormalY + (s.wallDist < SENSOR_RANGE_WALL ? s.wallAwayY * 1.2 : 0);
  if (Math.hypot(outX, outY) < 0.1) {
    const a = rng.range(-Math.PI, Math.PI);
    outX = Math.cos(a);
    outY = Math.sin(a);
  }
  ant.heading = wrapAngle(Math.atan2(outY, outX) + rng.range(-0.6, 0.6));
  ant.pullAngle = ant.heading;
  ant.pullEffort = 0;

  return {
    walkVx: Math.cos(ant.heading) * 2.4,
    walkVy: Math.sin(ant.heading) * 2.4,
    forceX: 0,
    forceY: 0,
    wantAttach: false,
    wantDetach: true,
  };
}

function stepSearchingAnt(
  ant: AntState,
  s: AntLocalSensors,
  rng: SeededRNG,
  dt: number,
  sqrtDt: number,
  p: AntBrainParams,
): AntAction {
  ant.role = 'searching';
  ant.searchTime += dt;
  if (ant.reattachCooldown > 0) {
    ant.reattachCooldown = Math.max(0, ant.reattachCooldown - dt);
  }

  let steerX = Math.cos(ant.heading) * 1.2;
  let steerY = Math.sin(ant.heading) * 1.2;

  const nearWall = s.wallDist < SENSOR_RANGE_WALL;
  const nearLoad = s.loadDist < SENSOR_RANGE_LOAD;

  // 1. Local antennae wall avoidance + wall-following (thigmotaxis)
  if (nearWall) {
    const wallProx = Math.pow(1 - s.wallDist / SENSOR_RANGE_WALL, 1.3);
    const tx = -s.wallAwayY * ant.wallSide;
    const ty = s.wallAwayX * ant.wallSide;
    steerX += (s.wallAwayX * 2.4 + tx * 1.6) * wallProx;
    steerY += (s.wallAwayY * 2.4 + ty * 1.6) * wallProx;
    // Flip wall-following handedness rarely
    if (rng.next() < 0.08 * dt) ant.wallSide = -ant.wallSide;
  }

  // 2. Local neighbor spacing
  steerX += s.crowdRepelX * 1.1;
  steerY += s.crowdRepelY * 1.1;

  // 3. Ready to attach? If load edge is within short antennae/vision range and uncrowded, approach and grip!
  let wantAttach = false;
  if (ant.reattachCooldown <= 0 && nearLoad && !s.loadSpotPinched) {
    if (!s.loadSpotCrowded) {
      // Approach the open grip spot on the load edge
      steerX += s.loadDirX * 3.8;
      steerY += s.loadDirY * 3.8;
      if (s.loadDist < 0.28) {
        wantAttach = true;
      }
    } else {
      // Spot is occupied: walk tangentially around the load perimeter to find an open spot!
      const tangX = -s.loadEdgeNy * ant.wallSide;
      const tangY = s.loadEdgeNx * ant.wallSide;
      steerX += tangX * 2.4 + s.loadDirX * 0.4;
      steerY += tangY * 2.4 + s.loadDirY * 0.4;
    }
  } else {
    // Scouting / returning phase (no global coordinates!)
    // Local recruitment scent from nearby working carriers (short range, ~4 body lengths)
    if (s.colonyScentStrength > 0.02 && ant.reattachCooldown <= 0) {
      steerX += s.colonyScentX * 2.2 * s.colonyScentStrength;
      steerY += s.colonyScentY * 2.2 * s.colonyScentStrength;
    }

    // Internal step-counting odometry return loop: after a short scouting excursion,
    // curve back toward where we departed so scouts stay naturally active around the crowd.
    const odomDist = Math.hypot(ant.odomX, ant.odomY);
    if (ant.searchTime > 2.2 && odomDist > 1.8) {
      const returnStrength = Math.min(2.2, (odomDist - 1.5) * 0.45);
      steerX += (-ant.odomX / odomDist) * returnStrength;
      steerY += (-ant.odomY / odomDist) * returnStrength;
    } else {
      // Weak nest scent bias during outward scouting
      steerX += s.scentX * 0.55;
      steerY += s.scentY * 0.55;
    }
  }

  // Smooth heading update + correlated random walk noise
  const targetAngle = Math.atan2(steerY, steerX);
  const diff = wrapAngle(targetAngle - ant.heading);
  const turnRate = nearLoad && ant.reattachCooldown <= 0 ? 7.5 : 5.2;
  ant.heading = wrapAngle(ant.heading + diff * Math.min(1, turnRate * dt) + rng.gaussian() * 1.45 * sqrtDt);

  const speed = p.walkSpeed * (nearWall ? 0.85 : 1.0);
  const vx = Math.cos(ant.heading) * speed;
  const vy = Math.sin(ant.heading) * speed;

  // Update internal step-counting odometry (purely own movement!)
  ant.odomX += vx * dt;
  ant.odomY += vy * dt;

  // Update local memory of unobstructed walking direction
  if (!nearWall) {
    const blend = Math.min(1, 1.5 * dt);
    ant.scoutDirX = ant.scoutDirX * (1 - blend) + Math.cos(ant.heading) * blend;
    ant.scoutDirY = ant.scoutDirY * (1 - blend) + Math.sin(ant.heading) * blend;
    const sl = Math.hypot(ant.scoutDirX, ant.scoutDirY);
    if (sl > 1e-4) {
      ant.scoutDirX /= sl;
      ant.scoutDirY /= sl;
    }
    ant.scoutConfidence = Math.min(1, ant.scoutConfidence + dt * 0.6);
  } else {
    ant.scoutConfidence = Math.max(0, ant.scoutConfidence - dt * 0.9);
  }

  ant.pullAngle = ant.heading;
  ant.pullEffort = 0;
  ant.feltVelX = vx;
  ant.feltVelY = vy;
  ant.gaitPhase += dt * (speed * 7.5);

  if (wantAttach) {
    // Initialize desired pull direction from weak nest scent + local scout direction, deflected from any wall
    let initX = s.scentX * 0.95 + ant.scoutDirX * 0.45 * ant.scoutConfidence + rng.gaussian() * 0.35;
    let initY = s.scentY * 0.95 + ant.scoutDirY * 0.45 * ant.scoutConfidence + rng.gaussian() * 0.35;
    if (nearWall) {
      const wallProx = 1 - s.wallDist / SENSOR_RANGE_WALL;
      initX += s.wallAwayX * 1.4 * wallProx;
      initY += s.wallAwayY * 1.4 * wallProx;
    }
    ant.pullAngle = Math.atan2(initY, initX);
    ant.attachTime = 0;
    ant.stall = 0;
    ant.stallThreshold = rng.range(0.55, 1.05);
    ant.patience = rng.range(p.patienceMin, p.patienceMax);
    ant.leaderTime = rng.range(p.leaderDurMin, p.leaderDurMax);
    ant.role = 'leader';
  }

  return {
    walkVx: vx,
    walkVy: vy,
    forceX: 0,
    forceY: 0,
    wantAttach,
    wantDetach: false,
  };
}
