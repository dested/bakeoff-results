import {
  COURT_HALF_X,
  PAINT_X_START,
  RIM_X,
  THREE_PT_RADIUS,
} from './constants';
import type { PRNG } from './prng';
import type { ControlInput, Difficulty, GameState, PlayerState } from './types';

interface DifficultyTuning {
  timingSpread: number;
  decisionInterval: number;
  blockChance: number;
  stealChance: number;
  shoveChance: number;
  oopChance: number;
  passVision: number;
  speedMult: number;
  guardDist: number;
  turboUse: number;
}

const TUNING: Record<Difficulty, DifficultyTuning> = {
  rookie: {
    timingSpread: 0.13,
    decisionInterval: 0.65,
    blockChance: 0.14,
    stealChance: 0.08,
    shoveChance: 0.08,
    oopChance: 0.22,
    passVision: 0.48,
    speedMult: 0.87,
    guardDist: 2.05,
    turboUse: 0.42,
  },
  allstar: {
    timingSpread: 0.072,
    decisionInterval: 0.36,
    blockChance: 0.32,
    stealChance: 0.18,
    shoveChance: 0.18,
    oopChance: 0.42,
    passVision: 0.78,
    speedMult: 0.96,
    guardDist: 1.58,
    turboUse: 0.7,
  },
  legend: {
    timingSpread: 0.036,
    decisionInterval: 0.2,
    blockChance: 0.48,
    stealChance: 0.23,
    shoveChance: 0.23,
    oopChance: 0.58,
    passVision: 0.92,
    speedMult: 1.0,
    guardDist: 1.28,
    turboUse: 0.88,
  },
};

export function emptyInput(): ControlInput {
  return {
    moveX: 0,
    moveZ: 0,
    turbo: false,
    shootDown: false,
    shootPressed: false,
    shootReleased: false,
    passPressed: false,
    shovePressed: false,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

export function computeAIInput(
  state: GameState,
  p: PlayerState,
  dt: number,
  rng: PRNG
): ControlInput {
  const inp = emptyInput();
  const tune = TUNING[state.difficulty];
  const atkDir = p.team === 0 ? 1 : -1;
  const targetRimX = atkDir * RIM_X;
  const ownRimX = -atkDir * RIM_X;

  const teammate = state.players.find((o) => o.team === p.team && o.index !== p.index)!;
  const opponents = state.players.filter((o) => o.team !== p.team);
  const ball = state.ball;

  // --- TIP-OFF ---
  if (state.phase === 'tipoff') {
    const isJumper =
      p.profile.appearance.height > teammate.profile.appearance.height ||
      (p.profile.appearance.height === teammate.profile.appearance.height && p.slot === 0);
    if (isJumper && ball.mode === 'tipoff' && ball.y > 2.3 && ball.vy < 4.5 && p.y <= 0.05) {
      const jumpProb = state.difficulty === 'rookie' ? 0.08 : state.difficulty === 'allstar' ? 0.18 : 0.34;
      if (rng.chance(jumpProb)) {
        inp.shootPressed = true;
        inp.shootDown = true;
      }
    }
    return inp;
  }

  if (state.phase !== 'live') {
    return inp;
  }

  // --- CHARGING A JUMP SHOT: RELEASE NEAR SWEET SPOT ---
  if (p.action === 'shoot_charge') {
    const sweetCenter = (p.shotSweetMin + p.shotSweetMax) * 0.5;
    if (p.aiShotDelay <= 0) {
      const offset = (rng.next() * 2 - 1) * tune.timingSpread;
      p.aiShotDelay = clamp(sweetCenter + offset, 0.25, 0.98);
    }
    if (p.shotCharge >= p.aiShotDelay) {
      inp.shootReleased = true;
      p.aiShotDelay = 0;
    } else {
      inp.shootDown = true;
    }
    return inp;
  }
  p.aiShotDelay = 0;

  if (p.action === 'knockdown' || p.action === 'dunk' || p.action === 'layup') {
    return inp;
  }

  // --- ALLEY-OOP IN FLIGHT TO THIS PLAYER ---
  if (ball.mode === 'alley_oop' && ball.passTo === p.index) {
    moveToward(inp, p, ball.passEndX, ball.passEndZ, true, 1.0);
    if (ball.passProgress > 0.5) {
      inp.shootPressed = true;
      inp.shootDown = true;
    }
    return inp;
  }

  // --- LOOSE BALL OR SHOT IN FLIGHT (REBOUNDING & BLOCKING) ---
  if (ball.mode === 'loose' || ball.mode === 'shot') {
    let tx = ball.x + ball.vx * 0.3;
    let tz = ball.z + ball.vz * 0.3;
    if (ball.mode === 'shot' && !ball.shotHitRim) {
      const rimX = ball.shooterTeam === 0 ? RIM_X : -RIM_X;
      tx = rimX - (ball.shooterTeam === 0 ? 1 : -1) * 1.4;
      tz = p.slot === 0 ? -1.1 : 1.1;
    }
    moveToward(inp, p, tx, tz, p.turbo > 30, tune.speedMult);

    const dBall = dist2D(p.x, p.z, ball.x, ball.z);

    // Block / occasional mistimed goaltend on live shot
    if (
      ball.mode === 'shot' &&
      ball.shooterTeam !== p.team &&
      !ball.shotHitRim &&
      dBall < 1.95 &&
      ball.y > 1.8 &&
      ball.y < 3.45 &&
      p.y <= 0.05
    ) {
      const isDescendingNearRim = ball.shotDescending && Math.abs(ball.x - ownRimX) < 1.8;
      const attempt = isDescendingNearRim ? tune.blockChance * 0.032 : tune.blockChance * 0.045;
      if (rng.chance(attempt)) {
        inp.shootPressed = true;
        inp.turbo = p.turbo > 25;
      }
    }

    // Rebound jump
    if (
      (ball.mode === 'loose' || (ball.mode === 'shot' && ball.shotHitRim)) &&
      dBall < 1.85 &&
      ball.y > 1.45 &&
      ball.y < 3.35 &&
      p.y <= 0.05 &&
      ball.vy < 2.5
    ) {
      if (rng.chance(0.26)) {
        inp.shootPressed = true;
        inp.turbo = p.turbo > 20;
      }
    }
    return inp;
  }

  // --- PASS IN FLIGHT ---
  if (ball.mode === 'pass') {
    if (ball.passTo === p.index) {
      moveToward(inp, p, ball.passEndX, ball.passEndZ, false, tune.speedMult);
    } else if (ball.lastTouchTeam !== p.team) {
      const midX = (ball.x + ball.passEndX) * 0.5;
      const midZ = (ball.z + ball.passEndZ) * 0.5;
      moveToward(inp, p, midX, midZ, p.turbo > 45, tune.speedMult);
      if (dist2D(p.x, p.z, ball.x, ball.z) < 1.15 && p.stealCooldown <= 0 && rng.chance(tune.stealChance * 0.08)) {
        inp.passPressed = true;
      }
    }
    return inp;
  }

  // --- BALL HANDLER OFFENSE ---
  if (ball.holder === p.index) {
    const distRim = dist2D(p.x, p.z, targetRimX, 0);
    const nearestDef = getNearest(p, opponents);
    const defDist = dist2D(p.x, p.z, nearestDef.x, nearestDef.z);
    const defBetweenRim =
      (targetRimX - p.x) * (nearestDef.x - p.x) > 0 &&
      Math.abs(nearestDef.z - p.z) < 1.75 &&
      defDist < 3.1;

    const tmDistRim = dist2D(teammate.x, teammate.z, targetRimX, 0);
    const tmNearestDef = getNearest(teammate, opponents);
    const tmDefDist = dist2D(teammate.x, teammate.z, tmNearestDef.x, tmNearestDef.z);

    // Urgent shot clock / end-of-quarter!
    const urgent = state.shotClock < 3.5 || (state.clock < 2.6 && state.quarter >= 4);
    if (urgent && p.x * atkDir > -1.0) {
      if (distRim < 3.4) {
        moveToward(inp, p, targetRimX, 0, true, 1.0);
      }
      inp.shootPressed = true;
      inp.shootDown = true;
      inp.turbo = true;
      return inp;
    }

    const inFrontcourt = p.x * atkDir > 1.8;

    // Periodic half-court playmaking decision
    p.aiRoleTimer -= dt;
    if (p.aiRoleTimer <= 0) {
      p.aiRoleTimer = tune.decisionInterval * rng.range(0.75, 1.45);

      const threeRating = p.profile.stats.threePt;
      const dunkRating = p.profile.stats.dunk;
      const isOutsideArc = distRim > THREE_PT_RADIUS + 0.1;
      const rimProtectorInPaint = opponents.some(
        (o) => dist2D(o.x, o.z, targetRimX - atkDir * 1.3, 0) < 2.3 && o.action !== 'knockdown'
      );

      if (!inFrontcourt) {
        p.aiDesireAction = 'drive';
        p.aiTargetX = atkDir * 4.2;
        p.aiTargetZ = clamp(p.z + (nearestDef.z > p.z ? -1.4 : 1.4), -4.6, 4.6);
      }
      // 1. Alley-Oop to open cutting teammate!
      else if (
        tmDistRim < 4.3 &&
        distRim > 3.8 &&
        distRim < 10.5 &&
        teammate.action !== 'knockdown' &&
        teammate.aiCutToRim &&
        tmDefDist > 1.8 &&
        rng.chance(tune.oopChance * 0.19)
      ) {
        p.aiDesireAction = 'oop';
      }
      // 2. Swing Pass to open teammate (builds real 2v2 teamwork & assists!)
      else if (
        teammate.action !== 'knockdown' &&
        teammate.x * atkDir > 1.8 &&
        (tmDefDist > 2.05 || (defDist < 1.7 && tmDefDist > 1.55) || (teammate.profile.stats.threePt >= 8 && tmDefDist > 1.75)) &&
        rng.chance(tune.passVision * 0.56)
      ) {
        p.aiDesireAction = 'pass';
      }
      // 3. 3-Point Pull-up (shooters love open 3s, ON FIRE loves any 3!)
      else if (
        isOutsideArc &&
        distRim < 8.3 &&
        (defDist > 1.45 || p.onFire) &&
        rng.chance(p.onFire ? 0.78 : threeRating >= 9 ? 0.74 : threeRating >= 7 ? 0.54 : 0.24)
      ) {
        p.aiDesireAction = 'shoot';
      }
      // 4. Midrange Jump Shot (when paint is clogged or open elbow look!)
      else if (
        !isOutsideArc &&
        distRim > 3.1 &&
        distRim < 6.1 &&
        (defDist > 1.55 || rimProtectorInPaint) &&
        rng.chance(rimProtectorInPaint ? 0.52 : 0.38)
      ) {
        p.aiDesireAction = 'shoot';
      }
      // 5. Probe / Drive to hoop!
      else {
        p.aiDesireAction = 'drive';
        const preferPerimeter = threeRating >= 8 && dunkRating <= 7 && rng.chance(0.45);
        if (preferPerimeter) {
          // Work around the 3-point arc for space
          const wingZ = p.z >= 0 ? rng.range(2.2, 5.1) : rng.range(-5.1, -2.2);
          p.aiTargetX = targetRimX - atkDir * rng.range(5.8, 7.1);
          p.aiTargetZ = wingZ;
        } else {
          // Attack lane away from defender
          const dodgeZ = defBetweenRim
            ? nearestDef.z >= p.z
              ? clamp(p.z - 2.6, -5.0, 5.0)
              : clamp(p.z + 2.6, -5.0, 5.0)
            : clamp(p.z * 0.4 + rng.range(-1.8, 1.8), -4.2, 4.2);
          p.aiTargetX = targetRimX - atkDir * (dunkRating >= 7 ? 1.9 : 3.4);
          p.aiTargetZ = dodgeZ;
        }
      }
    }

    // Execute chosen play!
    if (p.aiDesireAction === 'oop' && tmDistRim < 4.6 && teammate.action !== 'knockdown') {
      inp.shovePressed = true;
      p.aiDesireAction = 'drive';
      return inp;
    }

    if (p.aiDesireAction === 'pass' && teammate.action !== 'knockdown') {
      inp.passPressed = true;
      p.aiDesireAction = 'drive';
      return inp;
    }

    if (p.aiDesireAction === 'shoot' && distRim < 8.3 && inFrontcourt) {
      inp.shootPressed = true;
      inp.shootDown = true;
      p.aiDesireAction = 'drive';
      return inp;
    }

    // Movement toward target
    const tx = !inFrontcourt ? atkDir * 4.4 : p.aiTargetX;
    const tz = !inFrontcourt
      ? clamp(p.z + (nearestDef.z > p.z ? -1.1 : 1.1), -4.4, 4.4)
      : p.aiTargetZ;

    const laneOpen = !defBetweenRim && distRim < 5.6;
    const useTurbo =
      p.onFire ||
      (p.turbo > 35 && (laneOpen || (!inFrontcourt && dist2D(p.x, p.z, nearestDef.x, nearestDef.z) > 2.8)) && rng.chance(tune.turboUse));
    moveToward(inp, p, tx, tz, useTurbo, tune.speedMult);

    // Finish at the rim (Dunk / Layup) when inside paint!
    const strikeReach = 2.55 + p.profile.stats.dunk * 0.16 + (p.onFire ? 0.55 : 0);
    if (distRim < strikeReach && p.x * atkDir > PAINT_X_START - 1.2) {
      if (!defBetweenRim || distRim < 2.15 || rng.chance(0.24)) {
        inp.shootPressed = true;
        inp.shootDown = true;
        inp.turbo = (p.turbo > 14 && (!defBetweenRim || p.profile.stats.dunk >= 8)) || p.onFire;
      }
    }

    return inp;
  }

  // --- OFF-BALL OFFENSE (TEAMMATE HAS BALL) ---
  if (ball.holder !== -1 && state.players[ball.holder].team === p.team) {
    const carrier = state.players[ball.holder];
    p.aiRoleTimer -= dt;
    if (p.aiRoleTimer <= 0) {
      p.aiRoleTimer = rng.range(1.4, 2.6);
      const wantCut = carrier.x * atkDir > 1.0 && rng.chance(p.profile.stats.dunk >= 8 ? 0.42 : 0.24);
      p.aiCutToRim = wantCut;

      const oppSideZ = carrier.z >= 0 ? -1 : 1;
      if (wantCut) {
        p.aiTargetX = targetRimX - atkDir * rng.range(1.3, 2.4);
        p.aiTargetZ = oppSideZ * rng.range(0.7, 1.9);
      } else {
        const corner = rng.chance(0.38);
        p.aiTargetX = corner
          ? targetRimX - atkDir * rng.range(1.4, 2.8)
          : targetRimX - atkDir * rng.range(5.6, 7.1);
        p.aiTargetZ = corner
          ? oppSideZ * 5.65
          : oppSideZ * rng.range(3.2, 5.0);
      }
    }

    moveToward(inp, p, p.aiTargetX, p.aiTargetZ, p.aiCutToRim && p.turbo > 45, tune.speedMult);

    // Occasional physical screen shove!
    const nearOpp = getNearest(p, opponents);
    if (
      dist2D(p.x, p.z, nearOpp.x, nearOpp.z) < 1.2 &&
      p.shoveCooldown <= 0 &&
      p.turbo > 60 &&
      p.profile.stats.power >= 8 &&
      rng.chance(tune.shoveChance * 0.015)
    ) {
      inp.shovePressed = true;
    }
    return inp;
  }

  // --- DEFENSE ---
  const carrier = ball.holder !== -1 ? state.players[ball.holder] : null;
  if (carrier && carrier.team !== p.team) {
    const dSelf = dist2D(p.x, p.z, carrier.x, carrier.z);
    const dTm = dist2D(teammate.x, teammate.z, carrier.x, carrier.z);
    const guardBall = dSelf <= dTm + (p.slot === carrier.slot ? 0.5 : -0.5);

    const mark = guardBall
      ? carrier
      : opponents.find((o) => o.index !== carrier.index) ?? carrier;

    // Stay squarely between mark and own basket!
    const toRimX = ownRimX - mark.x;
    const toRimZ = 0 - mark.z;
    const rimDist = Math.hypot(toRimX, toRimZ) || 1;
    const nx = toRimX / rimDist;
    const nz = toRimZ / rimDist;

    let desiredX = mark.x + nx * (guardBall ? tune.guardDist : 1.85);
    let desiredZ = mark.z + nz * (guardBall ? tune.guardDist : 1.65);

    // Help protect the rim if carrier drives into paint!
    const carrierDistOwnRim = dist2D(carrier.x, carrier.z, ownRimX, 0);
    if (!guardBall && carrierDistOwnRim < 4.6 && p.profile.stats.block >= 6) {
      desiredX = ownRimX + atkDir * 1.45;
      desiredZ = clamp(carrier.z * 0.35, -1.3, 1.3);
    }

    const dToMark = dist2D(p.x, p.z, mark.x, mark.z);
    const sprintDef = p.turbo > 28 && (dToMark > 2.3 || carrier.turboUsing || carrierDistOwnRim < 4.8);
    moveToward(inp, p, desiredX, desiredZ, sprintDef, tune.speedMult);

    // BLOCK dunk / jump shot / layup!
    const dCarrier = dist2D(p.x, p.z, carrier.x, carrier.z);
    if (
      (carrier.action === 'shoot_charge' ||
        carrier.action === 'dunk' ||
        carrier.action === 'layup') &&
      dCarrier < 2.2 &&
      p.y <= 0.05
    ) {
      const triggerChance =
        carrier.action === 'dunk' ? tune.blockChance * 0.095 : tune.blockChance * 0.055;
      if (rng.chance(triggerChance)) {
        inp.shootPressed = true;
        inp.turbo = p.turbo > 18;
        return inp;
      }
    }

    // Tactical STEAL or SHOVE on ball-carrier (well-paced, not spammed!)
    if (guardBall && dCarrier < 1.15 && carrier.action !== 'dunk' && carrier.y < 0.25) {
      const stlFactor = (p.profile.stats.steal / 10) * tune.stealChance;
      const pwrFactor = (p.profile.stats.power / 10) * tune.shoveChance;
      if (p.shoveCooldown <= 0 && p.turbo >= 50 && rng.chance(pwrFactor * 0.011)) {
        inp.shovePressed = true;
        return inp;
      }
      if (p.stealCooldown <= 0 && rng.chance(stlFactor * 0.0042)) {
        inp.passPressed = true;
        return inp;
      }
    }
  } else {
    moveToward(inp, p, ownRimX * 0.3, p.slot === 0 ? -1.5 : 1.5, false, tune.speedMult);
  }

  return inp;
}

function getNearest(p: PlayerState, others: PlayerState[]): PlayerState {
  let best = others[0];
  let bestD = Infinity;
  for (const o of others) {
    const d = dist2D(p.x, p.z, o.x, o.z);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

function moveToward(
  inp: ControlInput,
  p: PlayerState,
  tx: number,
  tz: number,
  turbo: boolean,
  speedMult: number
): void {
  const dx = clamp(tx, -COURT_HALF_X + 0.7, COURT_HALF_X - 0.7) - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d > 0.22) {
    inp.moveX = (dx / d) * speedMult;
    inp.moveZ = (dz / d) * speedMult;
    inp.turbo = turbo && d > 0.85;
  }
}
