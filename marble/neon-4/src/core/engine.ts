import {
  BEAT_DURATION,
  BOUNCE_APEX_1BEAT,
  BOUNCE_APEX_2BEAT,
  FALL_GRAVITY,
  FIXED_DT,
  FORWARD_SPEED,
  GENERATE_AHEAD_BEATS,
  KEEP_BEHIND_BEATS,
  MARBLE_RADIUS,
  MEDALLION_HIT_RADIUS,
  NEAR_MISS_EDGE_DIST,
  NEAR_MISS_OBS_DIST,
  STEP_S,
  SUBSTEPS_PER_BEAT,
  TILT_IMPULSE_GAIN,
  TILT_MAX_IMPULSE,
} from './constants';
import { WorldGenerator } from './generator';
import {
  checkObstacleClearance,
  clamp,
  evalBounceVy,
  evalBounceY,
  evaluateTileSupport,
  getTileXAtBeat,
  stepLateralPhysics,
} from './physics';
import { normalizeSeed } from './rng';
import type { DeathReason, GameSnapshot, MarbleState, SimEvent, Tile } from './types';

export class GameEngine {
  readonly seed: number;
  readonly world: WorldGenerator;
  readonly headless: boolean;

  status: 'playing' | 'falling' | 'dead' = 'playing';
  tick = 0;
  elapsedSec = 0;
  bounces = 0;
  score = 0;
  streak = 0;
  bestStreak = 0;
  nearMisses = 0;
  medallions = 0;
  biomeIndex = 0;
  deathReason: DeathReason = 'survived';
  deathTime = -1;
  windAccel = 0;

  /** Current arc tick counter [0 .. arcTotalSubsteps] */
  private arcSubstep = 0;
  private arcTotalSubsteps = SUBSTEPS_PER_BEAT;
  private apexEmitted = false;

  marble: MarbleState;

  /** Events accumulated during the latest step(s); consumer drains after ticking */
  readonly events: SimEvent[] = [];

  constructor(seed: number | string, headless: boolean = false) {
    this.seed = normalizeSeed(seed);
    this.headless = headless;
    this.world = new WorldGenerator(this.seed);
    this.world.ensureGeneratedUpTo(GENERATE_AHEAD_BEATS);

    const row1 = this.world.getRowMeta(1);
    const startY = 0;
    const endY = row1 ? row1.y : 0;

    this.marble = {
      x: 0,
      y: startY,
      s: 0,
      vx: 0,
      vy: evalBounceVy(startY, endY, BOUNCE_APEX_1BEAT, 0, BEAT_DURATION),
      vs: FORWARD_SPEED,
      arcStartBeat: 0,
      arcEndBeat: 1,
      arcSpanBeats: 1,
      arcStartY: startY,
      arcEndY: endY,
      arcApex: BOUNCE_APEX_1BEAT,
      arcPhase: 0,
      slickActive: false,
      squash: 0.78,
      rollPitch: 0,
      rollBank: 0,
      rollYaw: 0,
      resonanceGlow: 0,
    };

    // Mark starting slab touched
    const t0 = this.world.getTilesAtBeat(0)[0];
    if (t0) {
      t0.touched = true;
      t0.touchTime = 0;
      t0.depressVel = -2.0;
    }
  }

  get beatFloat(): number {
    return this.marble.arcStartBeat + (this.arcSubstep / this.arcTotalSubsteps) * this.marble.arcSpanBeats;
  }

  drainEvents(): SimEvent[] {
    if (this.events.length === 0) return [];
    const copy = this.events.slice();
    this.events.length = 0;
    return copy;
  }

  /**
   * Advance the simulation by exactly one fixed physics step (FIXED_DT = BEAT_DURATION / 60).
   * `desiredVx` is clamped identically for human players and bots inside `stepLateralPhysics`.
   */
  stepFixed(desiredVx: number): void {
    this.tick++;
    this.elapsedSec += FIXED_DT;

    if (this.status === 'dead') {
      return;
    }

    if (this.status === 'falling') {
      this.stepFalling();
      if (!this.headless) {
        this.updateTileAnimations();
      }
      return;
    }

    // Active playing state
    const m = this.marble;
    const curRow = this.world.getRowMeta(m.arcEndBeat);
    this.windAccel = curRow ? curRow.windAccel : 0;

    // 1. Lateral steering physics (strictly shared between humans & bot)
    const lat = stepLateralPhysics(m.x, m.vx, desiredVx, this.windAccel, m.slickActive, FIXED_DT);
    m.x = lat.x;
    m.vx = lat.vx;

    // 2. Advance beat-locked parabolic arc
    this.arcSubstep++;
    const u = this.arcSubstep / this.arcTotalSubsteps;
    m.arcPhase = u;

    const beatF = m.arcStartBeat + u * m.arcSpanBeats;
    m.s = beatF * STEP_S;
    m.y = evalBounceY(m.arcStartY, m.arcEndY, m.arcApex, u);
    const arcDur = m.arcSpanBeats * BEAT_DURATION;
    m.vy = evalBounceVy(m.arcStartY, m.arcEndY, m.arcApex, u, arcDur);
    m.vs = FORWARD_SPEED;

    // Visual rolling & squash recovery
    if (!this.headless) {
      m.rollPitch += (FORWARD_SPEED / MARBLE_RADIUS) * FIXED_DT;
      m.rollBank += (-m.vx / MARBLE_RADIUS) * FIXED_DT * 0.65;
      // Squash springs back smoothly to 1.0, slight vertical stretch at takeoff
      const targetSquash = u < 0.14 ? 1.09 : 1.0;
      m.squash += (targetSquash - m.squash) * Math.min(1, FIXED_DT * 18);
      const targetGlow = clamp(this.streak / 8, 0, 1);
      m.resonanceGlow += (targetGlow - m.resonanceGlow) * Math.min(1, FIXED_DT * 4);
    }

    // Half-beat apex event (used by audio groove shaker / visual shimmer)
    if (!this.apexEmitted && u >= 0.5) {
      this.apexEmitted = true;
      if (!this.headless) {
        this.events.push({
          type: 'apex',
          x: m.x,
          y: m.y,
          s: m.s,
          beat: m.arcStartBeat + m.arcSpanBeats * 0.5,
          biomeIndex: this.biomeIndex,
          streak: this.streak,
          scoreDelta: 0,
        });
      }
    }

    // 3. Continuous 3D Obstacle collision & near-miss detection during flight
    if (u >= 0.05 && u <= 0.98) {
      const obstacles = this.world.getObstaclesInBeatRange(m.arcStartBeat, m.arcEndBeat);
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        const check = checkObstacleClearance(obs, m.x, m.y, m.s, beatF);
        if (check.hit) {
          this.triggerObstacleDeath(check.reason, obs.x);
          return;
        }
        if (!obs.nearMissAwarded && check.clearance < NEAR_MISS_OBS_DIST && Math.abs(m.s - obs.s) < 0.65) {
          obs.nearMissAwarded = true;
          this.nearMisses++;
          this.score += 3;
          if (!this.headless) {
            this.events.push({
              type: 'near_miss',
              x: m.x,
              y: m.y + MARBLE_RADIUS,
              s: m.s,
              beat: beatF,
              biomeIndex: this.biomeIndex,
              streak: this.streak,
              scoreDelta: 3,
            });
          }
        }
      }
    }

    // 4. Exact Beat Landing Evaluation
    if (this.arcSubstep >= this.arcTotalSubsteps) {
      this.resolveLanding();
    }

    // 5. Update cosmetic tile physics (spring dips, falling behind track, ripples)
    if (!this.headless) {
      this.updateTileAnimations();
    }
  }

  private resolveLanding(): void {
    const m = this.marble;
    const landBeat = m.arcEndBeat;
    const tiles = this.world.getTilesAtBeat(landBeat);

    let bestTile: Tile | null = null;
    let bestMargin = -999;
    let bestTileX = 0;

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const sup = evaluateTileSupport(tile, m.x, landBeat);
      if (sup.edgeMargin > bestMargin) {
        bestMargin = sup.edgeMargin;
        bestTile = tile;
        bestTileX = sup.tileX;
      }
    }

    if (!bestTile || bestMargin < 0) {
      // Missed the landing! Check for tactile stone rim-glance kick
      if (bestTile && bestMargin > -MARBLE_RADIUS * 0.95) {
        const pushDir = m.x >= bestTileX ? 1 : -1;
        m.vx += pushDir * 3.4;
        m.vy = 1.6;
        if (!this.headless) {
          this.events.push({
            type: 'rim_glance',
            x: m.x,
            y: m.y,
            s: m.s,
            beat: landBeat,
            biomeIndex: this.biomeIndex,
            streak: this.streak,
            scoreDelta: 0,
          });
        }
      }
      this.triggerFallDeath();
      return;
    }

    // SUCCESSFUL ON-BEAT LANDING!
    this.bounces++;
    const prevBiome = this.biomeIndex;
    this.biomeIndex = bestTile.biomeIndex;

    // Tile physical impact reaction
    bestTile.touched = true;
    bestTile.touchTime = this.elapsedSec;
    bestTile.depressVel = bestTile.kind === 'resonator' ? -5.2 : -3.4;
    bestTile.rippleAge = 0;
    bestTile.rippleX = m.x - bestTileX;
    bestTile.rippleStrength = bestTile.kind === 'resonator' ? 1.5 : 1.0;

    m.y = bestTile.y;
    m.squash = bestTile.kind === 'resonator' ? 0.66 : 0.74;

    // Score calculation
    let deltaScore = 1;
    let hitMedallion = false;
    if (bestTile.hasMedallion && !bestTile.medallionCollected) {
      const medWorldX = bestTileX + bestTile.medallionOffsetX;
      if (Math.abs(m.x - medWorldX) <= MEDALLION_HIT_RADIUS) {
        bestTile.medallionCollected = true;
        hitMedallion = true;
        this.medallions++;
        this.streak++;
        if (this.streak > this.bestStreak) this.bestStreak = this.streak;
        const medBonus = 2 + Math.min(this.streak, 8);
        deltaScore += medBonus;
        bestTile.rippleStrength = 1.8;
        if (!this.headless) {
          this.events.push({
            type: 'medallion',
            x: medWorldX,
            y: bestTile.y,
            s: bestTile.s,
            beat: landBeat,
            biomeIndex: this.biomeIndex,
            streak: this.streak,
            scoreDelta: medBonus,
          });
        }
      }
    }

    // Edge-graze save reward (thrilling near-miss on narrow/medium tiles!)
    if (!hitMedallion && bestMargin < NEAR_MISS_EDGE_DIST && bestTile.halfWidth < 2.8) {
      this.nearMisses++;
      deltaScore += 2;
      if (!this.headless) {
        this.events.push({
          type: 'near_miss',
          x: m.x,
          y: bestTile.y + 0.15,
          s: bestTile.s,
          beat: landBeat,
          biomeIndex: this.biomeIndex,
          streak: this.streak,
          scoreDelta: 2,
        });
      }
    }

    // Tile-specific physical responses
    let nextSpan: 1 | 2 = 1;
    let nextApex = BOUNCE_APEX_1BEAT;
    m.slickActive = false;

    if (bestTile.kind === 'resonator') {
      nextSpan = 2;
      nextApex = BOUNCE_APEX_2BEAT;
      deltaScore += 2;
      if (!this.headless) {
        this.events.push({
          type: 'resonator',
          x: m.x,
          y: bestTile.y,
          s: bestTile.s,
          beat: landBeat,
          biomeIndex: this.biomeIndex,
          streak: this.streak,
          scoreDelta: 2,
          tileKind: 'resonator',
        });
      }
    } else if (bestTile.kind === 'crumble') {
      bestTile.crumbled = true;
      bestTile.crumbleTime = this.elapsedSec;
      if (!this.headless) {
        this.events.push({
          type: 'crumble',
          x: bestTileX,
          y: bestTile.y,
          s: bestTile.s,
          beat: landBeat,
          biomeIndex: this.biomeIndex,
          streak: this.streak,
          scoreDelta: 0,
          tileKind: 'crumble',
        });
      }
    } else if (bestTile.kind === 'slick') {
      m.slickActive = true;
    } else if (bestTile.kind === 'tilt') {
      const offset = m.x - bestTileX;
      const kick = clamp(offset * TILT_IMPULSE_GAIN, -TILT_MAX_IMPULSE, TILT_MAX_IMPULSE);
      m.vx += kick;
      bestTile.tiltVel += clamp(offset * 2.4, -3.5, 3.5);
    }

    if (bestTile.kind === 'threshold' || (this.biomeIndex !== prevBiome && landBeat > 5)) {
      deltaScore += 5;
      if (!this.headless) {
        this.events.push({
          type: 'threshold',
          x: m.x,
          y: bestTile.y,
          s: bestTile.s,
          beat: landBeat,
          biomeIndex: this.biomeIndex,
          streak: this.streak,
          scoreDelta: 5,
        });
      }
    }

    this.score += deltaScore;

    if (!this.headless) {
      const rowMeta = this.world.getRowMeta(landBeat);
      this.events.push({
        type: 'bounce',
        x: m.x,
        y: bestTile.y,
        s: bestTile.s,
        beat: landBeat,
        biomeIndex: this.biomeIndex,
        streak: this.streak,
        scoreDelta: deltaScore,
        tileKind: bestTile.kind,
        intensity: rowMeta ? rowMeta.intensity : 0.5,
      });
    }

    // Stream world ahead and prune far-behind tiles
    this.world.ensureGeneratedUpTo(landBeat + GENERATE_AHEAD_BEATS);
    this.world.pruneBefore(landBeat - KEEP_BEHIND_BEATS);

    // Prepare next beat-locked arc
    const nextEndBeat = landBeat + nextSpan;
    const nextRow = this.world.getRowMeta(nextEndBeat);
    const nextY = nextRow ? nextRow.y : bestTile.y;

    m.arcStartBeat = landBeat;
    m.arcEndBeat = nextEndBeat;
    m.arcSpanBeats = nextSpan;
    m.arcStartY = bestTile.y;
    m.arcEndY = nextY;
    m.arcApex = nextApex;
    m.arcPhase = 0;
    this.arcSubstep = 0;
    this.arcTotalSubsteps = nextSpan * SUBSTEPS_PER_BEAT;
    this.apexEmitted = false;
  }

  private triggerFallDeath(): void {
    this.deathReason = 'fell';
    this.deathTime = this.elapsedSec;
    this.status = this.headless ? 'dead' : 'falling';
    if (!this.headless) {
      this.events.push({
        type: 'death',
        x: this.marble.x,
        y: this.marble.y,
        s: this.marble.s,
        beat: this.beatFloat,
        biomeIndex: this.biomeIndex,
        streak: this.streak,
        scoreDelta: 0,
        reason: 'fell',
      });
    }
  }

  private triggerObstacleDeath(reason: DeathReason, obsX: number): void {
    this.deathReason = reason;
    this.deathTime = this.elapsedSec;
    this.status = this.headless ? 'dead' : 'falling';
    // Crisp tactile physical rebound off the stone/brass obstacle!
    const pushDir = this.marble.x >= obsX ? 1 : -1;
    this.marble.vx = pushDir * 4.8;
    this.marble.vy = 3.4;
    this.marble.vs = -3.6;
    this.marble.squash = 0.72;

    if (!this.headless) {
      this.events.push({
        type: 'death',
        x: this.marble.x,
        y: this.marble.y + MARBLE_RADIUS,
        s: this.marble.s,
        beat: this.beatFloat,
        biomeIndex: this.biomeIndex,
        streak: this.streak,
        scoreDelta: 0,
        reason,
      });
    }
  }

  private stepFalling(): void {
    const m = this.marble;
    m.vy -= FALL_GRAVITY * FIXED_DT;
    m.x += m.vx * FIXED_DT;
    m.y += m.vy * FIXED_DT;
    m.s += m.vs * FIXED_DT;
    m.vs *= 0.992;
    m.rollPitch += (m.vs / MARBLE_RADIUS) * FIXED_DT;
    m.rollBank += (-m.vx / MARBLE_RADIUS) * FIXED_DT;
    m.squash += (1.0 - m.squash) * Math.min(1, FIXED_DT * 12);

    // Transition from falling into dead state quickly (~0.62s) for sub-second restart!
    if (this.elapsedSec - this.deathTime >= 0.62) {
      this.status = 'dead';
    }
  }

  private updateTileAnimations(): void {
    const curS = this.marble.s;
    const now = this.elapsedSec;

    for (const tiles of this.world.tilesByBeat.values()) {
      for (let i = 0; i < tiles.length; i++) {
        const t = tiles[i];

        // Spring depression damping
        if (Math.abs(t.depress) > 0.0005 || Math.abs(t.depressVel) > 0.0005) {
          const springK = 310;
          const damp = 18;
          const acc = -springK * t.depress - damp * t.depressVel;
          t.depressVel += acc * FIXED_DT;
          t.depress += t.depressVel * FIXED_DT;
        } else {
          t.depress = 0;
          t.depressVel = 0;
        }

        // Cantilever beam rocking damping
        if (Math.abs(t.tiltAngle) > 0.0005 || Math.abs(t.tiltVel) > 0.0005) {
          const acc = -65 * t.tiltAngle - 6 * t.tiltVel;
          t.tiltVel += acc * FIXED_DT;
          t.tiltAngle = clamp(t.tiltAngle + t.tiltVel * FIXED_DT, -0.45, 0.45);
        }

        // Surface impact ripple
        if (t.rippleAge < 1.8) {
          t.rippleAge += FIXED_DT;
        }

        // Track falling away behind the marble!
        if (!t.fallStarted && (t.s < curS - 1.55 || (t.crumbled && now - t.crumbleTime > 0.04))) {
          t.fallStarted = true;
          t.fallStartTime = now;
        }
      }
    }
  }

  getSnapshot(): GameSnapshot {
    return {
      seed: this.seed,
      status: this.status,
      tick: this.tick,
      beatFloat: this.beatFloat,
      bounces: this.bounces,
      score: this.score,
      streak: this.streak,
      bestStreak: this.bestStreak,
      nearMisses: this.nearMisses,
      medallions: this.medallions,
      biomeIndex: this.biomeIndex,
      deathReason: this.deathReason,
      deathTime: this.deathTime,
      marble: { ...this.marble },
      windAccel: this.windAccel,
    };
  }
}

export { getTileXAtBeat };
