import type { PinballEngine, FlipperRuntime } from './PinballEngine';
import { SeededRNG } from './prng';

/**
 * Skilled pinball AI player ("plays the way a good player would"):
 * - Smoothly pulls plunger spring to skill-shot tension and releases
 * - Keeps flippers cleanly down at rest when balls are up-table
 * - Predictively aims flipper contact sweet-spots toward ramps, scoops, and orbits
 * - Executes rapid reflex saves during 3-ball Multiball
 * - Performs smart top-lane changes to maximize Bonus Multipliers
 * - Uses gentle save nudges near outlanes without ever tilting
 */
export class PinballAI {
  private rng: SeededRNG;
  private leftHoldTimer = 0;
  private rightHoldTimer = 0;
  private leftCooldown = 0;
  private rightCooldown = 0;
  private plungerTargetPower = 0.86;
  private plungerDelay = 0.35;
  private laneChangeCooldown = 0;
  private shotVarietyIdx = 0;

  constructor(seed: number | string = 2026) {
    this.rng = new SeededRNG(`pro_ai_${seed}`);
  }

  public reset(seed: number | string = 2026): void {
    this.rng = new SeededRNG(`pro_ai_${seed}`);
    this.leftHoldTimer = 0;
    this.rightHoldTimer = 0;
    this.leftCooldown = 0;
    this.rightCooldown = 0;
    this.plungerTargetPower = 0.86;
    this.plungerDelay = 0.35;
    this.laneChangeCooldown = 0;
    this.shotVarietyIdx = 0;
  }

  public update(engine: PinballEngine, dt: number): void {
    if (engine.mode !== 'playing' || engine.tilted) {
      engine.setFlipper('left', false);
      engine.setFlipper('right', false);
      engine.setPlungerPulling(false);
      return;
    }

    this.leftHoldTimer = Math.max(0, this.leftHoldTimer - dt);
    this.rightHoldTimer = Math.max(0, this.rightHoldTimer - dt);
    this.leftCooldown = Math.max(0, this.leftCooldown - dt);
    this.rightCooldown = Math.max(0, this.rightCooldown - dt);
    this.laneChangeCooldown = Math.max(0, this.laneChangeCooldown - dt);

    // 1. Deliberate smooth plunger pull & release when a ball waits in shooter lane
    if (engine.hasBallInShooterLane()) {
      const shooterBall = engine.balls.find((b) => b.inShooterLane && !b.capturedBySaucerId);
      if (shooterBall && Math.abs(shooterBall.vy) < 40) {
        if (!engine.plungerPulling) {
          this.plungerDelay -= dt;
          if (this.plungerDelay <= 0) {
            this.plungerTargetPower = this.rng.range(0.76, 0.96);
            engine.setPlungerPulling(true);
          }
        } else if (engine.plungerPower >= this.plungerTargetPower) {
          engine.setPlungerPulling(false);
          this.plungerDelay = 0.45;
        }
      }
    } else if (engine.plungerPulling) {
      engine.setPlungerPulling(false);
    }

    // 2. Smart predictive flipper aiming for every active flipper (including upper mini-flippers!)
    const ballR = engine.config.dimensions.ballRadius;
    let triggerLeft = false;
    let triggerRight = false;

    for (const ball of engine.balls) {
      if (ball.inShooterLane || ball.capturedBySaucerId || ball.layer === 1) continue;

      // Smart save nudge if ball is drifting straight into an outlane entrance (conservative: max 1 warning)
      if (
        engine.tiltWarnings === 0 &&
        engine.nudgeCooldown <= 0 &&
        ball.y > 708 &&
        ball.y < 760 &&
        ball.vy > 40
      ) {
        if (ball.x > 18 && ball.x < 54 && !engine.kickbackLit) {
          engine.nudge('right');
        } else if (ball.x > 460 && ball.x < 496) {
          engine.nudge('left');
        }
      }

      // Smart top-lane change when ball drops toward top rollover lanes!
      if (
        this.laneChangeCooldown <= 0 &&
        this.leftHoldTimer <= 0 &&
        this.rightHoldTimer <= 0 &&
        ball.y > 85 &&
        ball.y < 140 &&
        ball.vy > 40
      ) {
        for (const group of engine.rolloverGroups.values()) {
          if (group.length < 2 || !group[0].def.laneChange) continue;
          const anyLit = group.some((g) => g.lit);
          const allLit = group.every((g) => g.lit);
          if (anyLit && !allLit) {
            const nearest = group.find((g) => Math.abs(g.def.x - ball.x) < 22);
            if (nearest && nearest.lit) {
              // Tap right flipper briefly to rotate the lit lamp away so ball lights an unlit lane!
              this.rightHoldTimer = 0.06;
              this.laneChangeCooldown = 0.45;
              break;
            }
          }
        }
      }

      // Evaluate each flipper's strike zone
      for (const flipper of engine.flippers) {
        const shouldFire = this.evaluateFlipperShot(flipper, ball.x, ball.y, ball.vx, ball.vy, ballR, engine);
        if (shouldFire) {
          if (flipper.def.side === 'left' && this.leftCooldown <= 0) {
            triggerLeft = true;
          } else if (flipper.def.side === 'right' && this.rightCooldown <= 0) {
            triggerRight = true;
          }
        }
      }
    }

    if (triggerLeft) {
      this.leftHoldTimer = 0.16;
      this.leftCooldown = 0.22;
      this.shotVarietyIdx++;
    }
    if (triggerRight) {
      this.rightHoldTimer = 0.16;
      this.rightCooldown = 0.22;
      this.shotVarietyIdx++;
    }

    engine.setFlipper('left', this.leftHoldTimer > 0);
    engine.setFlipper('right', this.rightHoldTimer > 0);
  }

  private evaluateFlipperShot(
    flipper: FlipperRuntime,
    bx: number,
    by: number,
    vx: number,
    vy: number,
    ballR: number,
    engine: PinballEngine,
  ): boolean {
    const def = flipper.def;
    // Predict position 32ms ahead so fast incoming balls meet the bat right on the sweet spot!
    const lead = 0.032;
    const px = bx + vx * lead;
    const py = by + vy * lead;

    // Transform into resting flipper local coordinate frame
    const cosR = Math.cos(flipper.restAngle);
    const sinR = Math.sin(flipper.restAngle);
    const dx = px - def.x;
    const dy = py - def.y;

    const along = dx * cosR + dy * sinR; // 0 at pivot -> length at tip
    // Outward normal pointing UPWARD above the resting flipper surface
    // Left flipper restAngle ~ +27deg (+x, +y): upward normal is (+sinR, -cosR)
    // Right flipper restAngle ~ +153deg (-x, +y): upward normal is (-sinR, +cosR)
    const upNx = def.side === 'left' ? sinR : -sinR;
    const upNy = def.side === 'left' ? -cosR : cosR;
    const above = dx * upNx + dy * upNy;

    const t = along / def.length;
    if (t < 0.12 || t > 1.16) return false;

    const surfaceDist = ballR + def.baseRadius + (def.tipRadius - def.baseRadius) * Math.max(0, Math.min(1, t));
    // Must be just above or touching the flipper surface
    if (above < -8 || above > surfaceDist + 24) return false;

    // Velocity relative to flipper normal (approaching or rolling along flipper)
    const vIntoBat = -(vx * upNx + vy * upNy);
    if (vIntoBat < -160 && above > surfaceDist + 6) return false;

    // Pick intentional aiming sweet-spot window along the bat to hit ramps, scoops & orbits!
    // Vary shot zone subtly so the AI hits BOTH cross-ramps, the lock scoop, targets, and center lanes!
    const aimProfiles = engine.multiballActive
      ? [0.42, 0.56, 0.72]
      : [0.36, 0.52, 0.68, 0.80];
    const targetT = aimProfiles[this.shotVarietyIdx % aimProfiles.length];

    // If ball is rolling smoothly down the bat, wait cleanly until it reaches our aimed shot spot!
    const speed = Math.hypot(vx, vy);
    const isSlowRolling = speed < 440 && above < surfaceDist + 10;

    if (isSlowRolling && t < targetT - 0.08) {
      return false; // Let it roll to the exact sweet spot for a crisp aimed ramp shot!
    }

    // Fire crisp shot right on sweet spot or defensive save near tip!
    if (t >= targetT - 0.1 || t >= 0.72 || speed > 520) {
      return true;
    }

    return false;
  }
}
