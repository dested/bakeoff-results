import { BIOMES, getBiome } from './biomes';
import {
  BOUNCE_APEX_1BEAT,
  BOUNCE_APEX_2BEAT,
  MARBLE_RADIUS,
  STEP_S,
  SUBSTEPS_PER_BEAT,
  TRACK_HALF_SPAN,
} from './constants';
import {
  checkObstacleClearance,
  clamp,
  computeReachableXRange,
  evalBounceY,
  lerp,
  simulateArcToward,
} from './physics';
import { Rng } from './rng';
import type { MaterialId, Obstacle, RowMeta, Tile, TileKind } from './types';

type PatternId =
  | 'PROMENADE'
  | 'GENTLE_WEAVE'
  | 'STEPPING_ISLANDS'
  | 'PILLAR_SLALOM'
  | 'SPLIT_SANCTUARY'
  | 'NARROW_SPINE'
  | 'RESONATOR_VAULT'
  | 'TERRACED_STAIRS'
  | 'CRUMBLE_RUN'
  | 'SLIDING_BRIDGES'
  | 'ARCHWAY_COLONNADE'
  | 'GLAZE_DRIFT_CURVES'
  | 'PENDULUM_GALLERY'
  | 'WIND_CANYON'
  | 'PISTON_PLAZA'
  | 'CANTILEVER_BEAMS'
  | 'LOTUS_BLOOM_PATH'
  | 'TURNSTILE_OBSERVATORY'
  | 'SCISSOR_BRIDGES'
  | 'SKY_VAULT_CHAIN'
  | 'WIND_PENDULUM_BRIDGE'
  | 'CASCADE_CRUMBLE_STEPS'
  | 'LOTUS_SLALOM'
  | 'TRI_SPLIT_CITADEL'
  | 'OBSERVATORY_GAUNTLET';

interface ChapterSpec {
  chapterIdx: number;
  startBeat: number;
  endBeat: number;
  biomeIndex: number;
  signaturePatterns: PatternId[];
}

interface GoldenCursor {
  beat: number;
  x: number;
  vx: number;
  y: number;
  slickNext: boolean;
  /** If previous beat was a resonator, next arrival is beat + 2 */
  pendingSpan: 1 | 2;
}

const MIN_SAFE_CLEARANCE = 0.88;

/**
 * Endless Constructive Procedural World Generator.
 * Streams deterministic beat rows on demand while guaranteeing 100% physical fairness
 * via a conservative Golden Spine and real collision-tube clearance checks.
 */
export class WorldGenerator {
  readonly seed: number;
  private rng: Rng;
  private nextTileId = 1;
  private nextObsId = 1;

  /** Map from integer beat -> Tiles at that beat */
  readonly tilesByBeat = new Map<number, Tile[]>();
  /** Map from integer beat -> Row metadata */
  readonly rowsByBeat = new Map<number, RowMeta>();
  /** All active obstacles indexed by floor(beatPos) */
  readonly obstaclesByBeat = new Map<number, Obstacle[]>();

  private cursor: GoldenCursor = {
    beat: 0,
    x: 0,
    vx: 0,
    y: 0,
    slickNext: false,
    pendingSpan: 1,
  };

  private generatedUpToBeat = -1;
  private chapterIdx = 0;
  private currentChapter: ChapterSpec;
  private biomeOrder: number[];
  private currentBendX = 0;
  private currentBendY = -0.0005;
  private targetBendX = 0.0004;
  private targetBendY = -0.00045;
  private lastPattern: PatternId = 'PROMENADE';

  constructor(seed: number) {
    this.seed = seed;
    this.rng = new Rng(seed);
    // Keep the first 7 chapters in a curated sunlit architectural arc (with seed-driven variation in patterns),
    // then shuffle subsequent biome cycles deterministically per seed so every seed feels distinct!
    this.biomeOrder = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    this.currentChapter = this.buildChapterSpec(0, 0);
    this.initStartPlatform();
  }

  private buildChapterSpec(chapterIdx: number, startBeat: number): ChapterSpec {
    let length: number;
    if (chapterIdx === 0) length = 34;
    else if (chapterIdx === 1) length = 35;
    else if (chapterIdx === 2) length = 35;
    else if (chapterIdx === 3) length = 38;
    else if (chapterIdx === 4) length = 46;
    else if (chapterIdx === 5) length = 50;
    else if (chapterIdx === 6) length = 56;
    else if (chapterIdx === 7) length = 64;
    else if (chapterIdx === 8) length = 72;
    else length = this.rng.int(64, 86);

    let biomeIndex: number;
    if (chapterIdx < this.biomeOrder.length) {
      biomeIndex = this.biomeOrder[chapterIdx];
    } else {
      // Seed-driven endless progression avoiding immediate repeat
      const prev = this.currentChapter ? this.currentChapter.biomeIndex : -1;
      let pick = this.rng.int(0, BIOMES.length - 1);
      if (pick === prev) pick = (pick + 1 + this.rng.int(0, BIOMES.length - 3)) % BIOMES.length;
      biomeIndex = pick;
    }

    const signaturePatterns = this.patternsForChapter(chapterIdx, startBeat);
    return {
      chapterIdx,
      startBeat,
      endBeat: startBeat + length,
      biomeIndex,
      signaturePatterns,
    };
  }

  /**
   * Curated progressive unlock curve extending well past bounce 1,400 (10+ minutes!).
   */
  private patternsForChapter(chapterIdx: number, startBeat: number): PatternId[] {
    switch (chapterIdx) {
      case 0:
        return ['GENTLE_WEAVE', 'STEPPING_ISLANDS', 'PILLAR_SLALOM', 'SPLIT_SANCTUARY', 'NARROW_SPINE'];
      case 1:
        return ['RESONATOR_VAULT', 'TERRACED_STAIRS', 'CRUMBLE_RUN', 'SPLIT_SANCTUARY', 'PILLAR_SLALOM'];
      case 2:
        return ['SLIDING_BRIDGES', 'ARCHWAY_COLONNADE', 'GLAZE_DRIFT_CURVES', 'STEPPING_ISLANDS', 'RESONATOR_VAULT'];
      case 3:
        return ['PENDULUM_GALLERY', 'WIND_CANYON', 'TERRACED_STAIRS', 'RESONATOR_VAULT', 'NARROW_SPINE'];
      case 4:
        return ['PISTON_PLAZA', 'TURNSTILE_OBSERVATORY', 'SKY_VAULT_CHAIN', 'ARCHWAY_COLONNADE', 'PENDULUM_GALLERY'];
      case 5:
        return ['CANTILEVER_BEAMS', 'SPLIT_SANCTUARY', 'TERRACED_STAIRS', 'SLIDING_BRIDGES', 'GLAZE_DRIFT_CURVES'];
      case 6:
        return ['LOTUS_BLOOM_PATH', 'SKY_VAULT_CHAIN', 'SCISSOR_BRIDGES', 'PILLAR_SLALOM', 'WIND_CANYON'];
      case 7:
        return ['SCISSOR_BRIDGES', 'CASCADE_CRUMBLE_STEPS', 'PENDULUM_GALLERY', 'RESONATOR_VAULT', 'PISTON_PLAZA'];
      case 8:
        return ['TRI_SPLIT_CITADEL', 'LOTUS_SLALOM', 'WIND_PENDULUM_BRIDGE', 'SKY_VAULT_CHAIN', 'NARROW_SPINE'];
      case 9:
        return [
          'OBSERVATORY_GAUNTLET',
          'SCISSOR_BRIDGES',
          'CANTILEVER_BEAMS',
          'LOTUS_SLALOM',
          'WIND_PENDULUM_BRIDGE',
        ];
      default: {
        // Endless masterwork chapters (beats 530..1500+): progressively unlock compound forms
        const pool: PatternId[] = [
          'STEPPING_ISLANDS',
          'PILLAR_SLALOM',
          'SPLIT_SANCTUARY',
          'NARROW_SPINE',
          'RESONATOR_VAULT',
          'TERRACED_STAIRS',
          'CRUMBLE_RUN',
          'SLIDING_BRIDGES',
          'ARCHWAY_COLONNADE',
          'GLAZE_DRIFT_CURVES',
          'PENDULUM_GALLERY',
          'WIND_CANYON',
          'PISTON_PLAZA',
          'CANTILEVER_BEAMS',
          'LOTUS_BLOOM_PATH',
          'TURNSTILE_OBSERVATORY',
          'SCISSOR_BRIDGES',
          'SKY_VAULT_CHAIN',
        ];
        if (startBeat >= 580) pool.push('CASCADE_CRUMBLE_STEPS', 'LOTUS_SLALOM');
        if (startBeat >= 760) pool.push('WIND_PENDULUM_BRIDGE', 'TRI_SPLIT_CITADEL');
        if (startBeat >= 960) pool.push('OBSERVATORY_GAUNTLET');
        // Pick 5 varied patterns for this chapter
        const chosen: PatternId[] = [];
        for (let i = 0; i < 5; i++) {
          const p = this.rng.pick(pool);
          if (!chosen.includes(p)) chosen.push(p);
        }
        return chosen.length >= 3 ? chosen : ['SKY_VAULT_CHAIN', 'PENDULUM_GALLERY', 'SCISSOR_BRIDGES'];
      }
    }
  }

  private initStartPlatform(): void {
    const biome = getBiome(this.currentChapter.biomeIndex);
    // Beat 0: marble spawns right on this welcoming wide sunlit slab
    this.addRowMeta(0, 0, biome.id, 0, 'PROMENADE', false, 0.2);
    this.addTile({
      beat: 0,
      baseX: 0,
      halfWidth: 3.8,
      y: 0,
      kind: 'solid',
      biomeIndex: biome.id,
      materialId: biome.materialId,
      hasMedallion: false,
      medallionOffsetX: 0,
    });
    this.generatedUpToBeat = 0;

    // Immediate "Fun in 5 seconds" opening runway (beats 1..6): wide sunlit travertine slabs
    // with an inviting golden medallion arc so the player feels the beat & steering instantly!
    const introOffsets = [0, 0.4, 1.1, 1.5, 0.9, -0.4, -1.2];
    for (let b = 1; b <= 6; b++) {
      const targetX = b <= 2 ? 0 : introOffsets[b] * 0.45;
      const halfW = b <= 3 ? 3.6 : b <= 5 ? 3.2 : 2.8;
      this.advanceGoldenStep(1, targetX, 0, 0, {
        kind: 'solid',
        halfWidth: halfW,
        medallionOffset: introOffsets[b] - targetX,
        hasMedallion: b >= 2,
        patternName: 'PROMENADE',
        intensity: 0.25,
      });
    }
  }

  /**
   * Ensure world is generated cleanly up through `targetBeat`.
   */
  ensureGeneratedUpTo(targetBeat: number): void {
    let safety = 0;
    while (this.generatedUpToBeat < targetBeat && safety < 200) {
      safety++;
      this.generateNextSegment();
    }
  }

  /**
   * Prune old beats well behind the marble to keep memory bounded during infinite play.
   */
  pruneBefore(minBeat: number): void {
    for (const k of this.tilesByBeat.keys()) {
      if (k < minBeat) this.tilesByBeat.delete(k);
    }
    for (const k of this.rowsByBeat.keys()) {
      if (k < minBeat) this.rowsByBeat.delete(k);
    }
    for (const k of this.obstaclesByBeat.keys()) {
      if (k < minBeat) this.obstaclesByBeat.delete(k);
    }
  }

  getTilesAtBeat(beat: number): Tile[] {
    return this.tilesByBeat.get(beat) ?? [];
  }

  getRowMeta(beat: number): RowMeta | undefined {
    return this.rowsByBeat.get(beat);
  }

  /** Collect all obstacles within [minBeat, maxBeat] inclusive. */
  getObstaclesInBeatRange(minBeat: number, maxBeat: number): Obstacle[] {
    const out: Obstacle[] = [];
    const lo = Math.floor(minBeat) - 1;
    const hi = Math.ceil(maxBeat) + 1;
    for (let b = lo; b <= hi; b++) {
      const list = this.obstaclesByBeat.get(b);
      if (list) {
        for (let i = 0; i < list.length; i++) {
          const o = list[i];
          if (o.beatPos >= minBeat - 0.6 && o.beatPos <= maxBeat + 0.6) {
            out.push(o);
          }
        }
      }
    }
    return out;
  }

  private addRowMeta(
    beat: number,
    y: number,
    biomeIndex: number,
    windAccel: number,
    patternName: string,
    isThreshold: boolean,
    intensity: number,
  ): void {
    // Slowly evolve horizon curve bend so the world gracefully sweeps through vistas
    if (beat % 18 === 0) {
      this.targetBendX = this.rng.range(-0.0014, 0.0014);
      this.targetBendY = this.rng.range(-0.00075, -0.00028);
    }
    this.currentBendX = lerp(this.currentBendX, this.targetBendX, 0.09);
    this.currentBendY = lerp(this.currentBendY, this.targetBendY, 0.09);

    this.rowsByBeat.set(beat, {
      beat,
      s: beat * STEP_S,
      y,
      biomeIndex,
      windAccel,
      bendTargetX: this.currentBendX,
      bendTargetY: this.currentBendY,
      patternName,
      isThreshold,
      intensity,
    });
  }

  private addTile(opts: {
    beat: number;
    baseX: number;
    halfWidth: number;
    y: number;
    kind: TileKind;
    biomeIndex: number;
    materialId: MaterialId;
    halfLen?: number;
    thickness?: number;
    moveAmp?: number;
    movePeriodBeats?: number;
    movePhase?: number;
    hasMedallion?: boolean;
    medallionOffsetX?: number;
  }): Tile {
    const tile: Tile = {
      id: this.nextTileId++,
      beat: opts.beat,
      s: opts.beat * STEP_S,
      halfLen: opts.halfLen ?? (opts.kind === 'threshold' ? 2.15 : 1.72),
      baseX: opts.baseX,
      halfWidth: opts.halfWidth,
      y: opts.y,
      thickness: opts.thickness ?? (opts.kind === 'threshold' ? 1.55 : opts.kind === 'crumble' ? 0.68 : 0.96),
      kind: opts.kind,
      biomeIndex: opts.biomeIndex,
      materialId: opts.materialId,
      moveAmp: opts.moveAmp ?? 0,
      movePeriodBeats: opts.movePeriodBeats ?? 4,
      movePhase: opts.movePhase ?? 0,
      hasMedallion: opts.hasMedallion ?? false,
      medallionOffsetX: opts.medallionOffsetX ?? 0,
      medallionCollected: false,
      touched: false,
      touchTime: -1,
      crumbled: false,
      crumbleTime: -1,
      tiltAngle: 0,
      tiltVel: 0,
      depress: 0,
      depressVel: 0,
      rippleAge: 99,
      rippleX: 0,
      rippleStrength: 0,
      fallStarted: false,
      fallStartTime: -1,
      fallRotAxisX: (this.rng.next() - 0.5) * 1.4,
      fallRotAxisZ: (this.rng.next() - 0.5) * 1.4,
      fallSpinSpeed: this.rng.range(1.1, 2.4),
    };

    let list = this.tilesByBeat.get(opts.beat);
    if (!list) {
      list = [];
      this.tilesByBeat.set(opts.beat, list);
    }
    list.push(tile);
    return tile;
  }

  private addObstacleIfClear(
    obs: Omit<Obstacle, 'id' | 'nearMissAwarded'>,
    goldenStartBeat: number,
    goldenSpan: number,
    goldenStartY: number,
    goldenEndY: number,
    goldenPathX: Float32Array,
  ): Obstacle | null {
    const fullObs: Obstacle = {
      ...obs,
      id: this.nextObsId++,
      nearMissAwarded: false,
    };

    const apex = goldenSpan === 2 ? BOUNCE_APEX_2BEAT : BOUNCE_APEX_1BEAT;
    const totalSteps = goldenSpan * SUBSTEPS_PER_BEAT;
    let minClear = 999;

    // Verify full 3D parabolic flight tube clears this obstacle with generous margin!
    for (let i = 0; i <= totalSteps; i += 2) {
      const u = i / totalSteps;
      const beatF = goldenStartBeat + u * goldenSpan;
      const mx = goldenPathX[i];
      const my = evalBounceY(goldenStartY, goldenEndY, apex, u);
      const ms = beatF * STEP_S;
      const res = checkObstacleClearance(fullObs, mx, my, ms, beatF);
      if (res.clearance < minClear) minClear = res.clearance;
      if (res.hit || minClear < MIN_SAFE_CLEARANCE) {
        return null;
      }
    }

    const bucket = Math.floor(fullObs.beatPos);
    let list = this.obstaclesByBeat.get(bucket);
    if (!list) {
      list = [];
      this.obstaclesByBeat.set(bucket, list);
    }
    list.push(fullObs);
    return fullObs;
  }

  /**
   * Core constructive golden-spine advance:
   * Moves the guaranteed feasible path from `cursor.beat` to `cursor.beat + span`,
   * clamps targetX strictly within conservative reachability, places the guaranteed landing tile,
   * and returns the simulated golden flight path so obstacles can be safely validated against it.
   */
  private advanceGoldenStep(
    span: 1 | 2,
    desiredX: number,
    deltaY: number,
    windAccel: number,
    tileSpec: {
      kind: TileKind;
      halfWidth: number;
      hasMedallion?: boolean;
      medallionOffset?: number;
      moveAmp?: number;
      movePeriodBeats?: number;
      patternName: string;
      intensity: number;
      isThreshold?: boolean;
      halfLen?: number;
      thickness?: number;
      overrideBaseX?: number;
    },
  ): {
    startBeat: number;
    endBeat: number;
    startY: number;
    endY: number;
    endX: number;
    pathX: Float32Array;
    tile: Tile;
  } {
    const startBeat = this.cursor.beat;
    const endBeat = startBeat + span;
    const startY = this.cursor.y;
    const endY = clamp(startY + deltaY, -3.5, 5.5);

    // Compute conservative reachable lateral range using only ~54% of human steering capacity!
    const reach = computeReachableXRange(
      this.cursor.x,
      this.cursor.vx,
      span,
      windAccel,
      this.cursor.slickNext,
      0.54,
      0.48,
    );

    const safeBound = TRACK_HALF_SPAN - Math.min(1.0, tileSpec.halfWidth * 0.25);
    const minClamped = Math.max(-safeBound, reach.minX);
    const maxClamped = Math.min(safeBound, reach.maxX);
    const targetX = minClamped <= maxClamped ? clamp(desiredX, minClamped, maxClamped) : clamp(this.cursor.x, -safeBound, safeBound);

    const sim = simulateArcToward(
      this.cursor.x,
      this.cursor.vx,
      targetX,
      span,
      windAccel,
      this.cursor.slickNext,
      0.58,
    );

    const landX = clamp(sim.endX, -safeBound, safeBound);
    const biome = getBiome(this.currentChapter.biomeIndex);

    // Fill intermediate beat metadata on 2-beat Resonator jumps
    if (span === 2) {
      this.addRowMeta(
        startBeat + 1,
        (startY + endY) * 0.5,
        biome.id,
        windAccel,
        tileSpec.patternName,
        false,
        tileSpec.intensity,
      );
    }

    this.addRowMeta(
      endBeat,
      endY,
      biome.id,
      windAccel,
      tileSpec.patternName,
      tileSpec.isThreshold ?? false,
      tileSpec.intensity,
    );

    // Phase-lock moving tiles analytically so at `beat === endBeat` the tile is centered right at `landX`!
    let baseX = tileSpec.overrideBaseX ?? landX;
    let moveAmp = tileSpec.moveAmp ?? 0;
    let movePeriodBeats = tileSpec.movePeriodBeats ?? 4;
    let movePhase = 0;

    if (tileSpec.kind === 'moving' && moveAmp > 0) {
      // Choose baseX such that sin(phase) puts tile cleanly at landX on arrival
      const maxOffset = Math.min(moveAmp, 2.2);
      baseX = clamp(landX + this.rng.range(-maxOffset * 0.5, maxOffset * 0.5), -3.8, 3.8);
      const ratio = clamp((landX - baseX) / moveAmp, -0.92, 0.92);
      movePhase = Math.asin(ratio) - (2 * Math.PI * endBeat) / movePeriodBeats;
    }

    // Ensure medallion sits safely inside the tile
    const medOff = clamp(
      tileSpec.medallionOffset ?? 0,
      -Math.max(0.2, tileSpec.halfWidth - 0.55),
      Math.max(0.2, tileSpec.halfWidth - 0.55),
    );

    const tile = this.addTile({
      beat: endBeat,
      baseX,
      halfWidth: tileSpec.halfWidth,
      y: endY,
      kind: tileSpec.kind,
      biomeIndex: biome.id,
      materialId: biome.materialId,
      halfLen: tileSpec.halfLen,
      thickness: tileSpec.thickness,
      moveAmp,
      movePeriodBeats,
      movePhase,
      hasMedallion: tileSpec.hasMedallion ?? false,
      medallionOffsetX: medOff,
    });

    // Update golden cursor for next step
    this.cursor.beat = endBeat;
    this.cursor.x = landX;
    this.cursor.vx = sim.endVx;
    this.cursor.y = endY;
    this.cursor.slickNext = tileSpec.kind === 'slick';
    this.cursor.pendingSpan = tileSpec.kind === 'resonator' ? 2 : 1;
    this.generatedUpToBeat = endBeat;

    return {
      startBeat,
      endBeat,
      startY,
      endY,
      endX: landX,
      pathX: sim.pathX,
      tile,
    };
  }

  /**
   * High-level Pacing Director: chooses the next architectural pattern,
   * alternates tension & rest, and smoothly crosses Grand Threshold Gates between biomes.
   */
  private generateNextSegment(): void {
    // Check if we've reached the end of the current chapter -> build Grand Threshold Gate into next biome!
    if (this.cursor.beat >= this.currentChapter.endBeat) {
      this.chapterIdx++;
      this.currentChapter = this.buildChapterSpec(this.chapterIdx, this.cursor.beat);
      this.emitThresholdPromenade();
      return;
    }

    const chapterProgress =
      (this.cursor.beat - this.currentChapter.startBeat) /
      Math.max(1, this.currentChapter.endBeat - this.currentChapter.startBeat);

    // Choose a pattern from this chapter's signature pool without repeating back-to-back
    const candidates = this.currentChapter.signaturePatterns.filter((p) => p !== this.lastPattern);
    let chosen: PatternId;
    if (this.chapterIdx === 0 && this.cursor.beat < 16) {
      // Early chapter 0: smoothly escalate from gentle weave -> stepping islands -> pillars
      chosen = this.cursor.beat < 11 ? 'GENTLE_WEAVE' : 'STEPPING_ISLANDS';
    } else if (chapterProgress > 0.78 && this.cursor.beat >= 35) {
      // Chapter crescendo: lean into thrilling showcase patterns (resonators, pendulums, split bridges)
      const exciting = candidates.filter(
        (p) =>
          p === 'RESONATOR_VAULT' ||
          p === 'SKY_VAULT_CHAIN' ||
          p === 'PENDULUM_GALLERY' ||
          p === 'SCISSOR_BRIDGES' ||
          p === 'SPLIT_SANCTUARY' ||
          p === 'OBSERVATORY_GAUNTLET',
      );
      chosen = exciting.length > 0 ? this.rng.pick(exciting) : this.rng.pick(candidates);
    } else {
      chosen = this.rng.pick(candidates);
    }

    this.lastPattern = chosen;
    const difficulty = clamp(this.cursor.beat / 650, 0, 1);

    switch (chosen) {
      case 'PROMENADE':
      case 'GENTLE_WEAVE':
        this.emitGentleWeave(difficulty);
        break;
      case 'STEPPING_ISLANDS':
        this.emitSteppingIslands(difficulty);
        break;
      case 'PILLAR_SLALOM':
        this.emitPillarSlalom(difficulty);
        break;
      case 'SPLIT_SANCTUARY':
        this.emitSplitSanctuary(difficulty);
        break;
      case 'NARROW_SPINE':
        this.emitNarrowSpine(difficulty);
        break;
      case 'RESONATOR_VAULT':
        this.emitResonatorVault(difficulty, false);
        break;
      case 'SKY_VAULT_CHAIN':
        this.emitResonatorVault(difficulty, true);
        break;
      case 'TERRACED_STAIRS':
        this.emitTerracedStairs(difficulty);
        break;
      case 'CRUMBLE_RUN':
        this.emitCrumbleRun(difficulty);
        break;
      case 'SLIDING_BRIDGES':
        this.emitSlidingBridges(difficulty, false);
        break;
      case 'SCISSOR_BRIDGES':
        this.emitSlidingBridges(difficulty, true);
        break;
      case 'ARCHWAY_COLONNADE':
        this.emitArchwayColonnade(difficulty);
        break;
      case 'GLAZE_DRIFT_CURVES':
        this.emitGlazeDriftCurves(difficulty);
        break;
      case 'PENDULUM_GALLERY':
        this.emitPendulumGallery(difficulty, false);
        break;
      case 'WIND_CANYON':
        this.emitWindCanyon(difficulty);
        break;
      case 'WIND_PENDULUM_BRIDGE':
        this.emitPendulumGallery(difficulty, true);
        break;
      case 'PISTON_PLAZA':
        this.emitPistonPlaza(difficulty);
        break;
      case 'CANTILEVER_BEAMS':
        this.emitCantileverBeams(difficulty);
        break;
      case 'LOTUS_BLOOM_PATH':
        this.emitLotusBloomPath(difficulty, false);
        break;
      case 'LOTUS_SLALOM':
        this.emitLotusBloomPath(difficulty, true);
        break;
      case 'TURNSTILE_OBSERVATORY':
        this.emitTurnstileObservatory(difficulty, false);
        break;
      case 'OBSERVATORY_GAUNTLET':
        this.emitTurnstileObservatory(difficulty, true);
        break;
      case 'CASCADE_CRUMBLE_STEPS':
        this.emitCascadeCrumbleSteps(difficulty);
        break;
      case 'TRI_SPLIT_CITADEL':
        this.emitTriSplitCitadel(difficulty);
        break;
    }
  }

  /**
   * Ceremonial Grand Threshold Gate entering a new architectural place (rest & delight!).
   */
  private emitThresholdPromenade(): void {
    const biome = getBiome(this.currentChapter.biomeIndex);
    // Gently return elevation toward 0 and center X toward 0 across 4 celebratory beats
    for (let i = 0; i < 4; i++) {
      const span = this.cursor.pendingSpan;
      const dy = clamp(-this.cursor.y * 0.45, -0.65, 0.65);
      const targetX = i === 0 ? this.cursor.x * 0.5 : 0;
      const step = this.advanceGoldenStep(span, targetX, dy, 0, {
        kind: i === 1 ? 'threshold' : 'solid',
        halfWidth: i === 1 ? 4.2 : 3.4,
        hasMedallion: i === 1 || i === 2,
        medallionOffset: 0,
        patternName: 'THRESHOLD_GATE',
        intensity: 0.35,
        isThreshold: i === 1,
      });

      // Place a majestic wide ceremonial stone archway framing the threshold beat!
      if (i === 1) {
        this.addObstacleIfClear(
          {
            beatPos: step.endBeat,
            s: step.endBeat * STEP_S,
            baseY: step.endY,
            kind: 'arch',
            biomeIndex: biome.id,
            materialId: biome.materialId,
            x: step.endX,
            halfWidth: 4.5,
            halfDepth: 0.48,
            height: 4.4,
            bottomY: 0,
            archOpenHalf: 3.1,
            archPierWidth: 0.85,
            amp: 0,
            periodBeats: 4,
            phase: 0,
            armLength: 0,
            pivotHeight: 0,
            bobRadius: 0,
          },
          step.startBeat,
          span,
          step.startY,
          step.endY,
          step.pathX,
        );
      }
    }
    this.lastPattern = 'PROMENADE';
  }

  private emitGentleWeave(diff: number): void {
    const count = this.rng.int(6, 8);
    const dir = this.rng.chance(0.5) ? 1 : -1;
    const baseAmp = lerp(2.2, 3.2, diff);
    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const phase = (i / count) * Math.PI * 2;
      const targetX = Math.sin(phase) * baseAmp * dir;
      this.advanceGoldenStep(span, targetX, 0, 0, {
        kind: 'solid',
        halfWidth: lerp(2.55, 2.0, diff),
        hasMedallion: i % 2 === 1,
        medallionOffset: 0,
        patternName: 'GENTLE_WEAVE',
        intensity: 0.4,
      });
    }
  }

  private emitSteppingIslands(diff: number): void {
    const count = this.rng.int(6, 9);
    let side = this.cursor.x >= 0 ? -1 : 1;
    const biome = getBiome(this.currentChapter.biomeIndex);

    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const hop = this.rng.range(1.5, lerp(2.4, 3.1, diff));
      const targetX = clamp(this.cursor.x + side * hop, -4.6, 4.6);
      const halfW = lerp(1.65, 1.28, diff);
      const step = this.advanceGoldenStep(span, targetX, 0, 0, {
        kind: 'solid',
        halfWidth: halfW,
        halfLen: 1.48,
        hasMedallion: i % 2 === 0,
        medallionOffset: 0,
        patternName: 'STEPPING_ISLANDS',
        intensity: 0.62,
      });

      // Occasional decorative secondary side island across the gap for visual rhythm
      if (i % 3 === 1 && Math.abs(step.endX) > 1.4) {
        const altX = clamp(-step.endX * 0.85, -4.8, 4.8);
        if (Math.abs(altX - step.endX) > halfW * 2 + 1.1) {
          this.addTile({
            beat: step.endBeat,
            baseX: altX,
            halfWidth: 1.25,
            halfLen: 1.4,
            y: step.endY,
            kind: 'solid',
            biomeIndex: biome.id,
            materialId: biome.materialId,
            hasMedallion: true,
            medallionOffsetX: 0,
          });
        }
      }
      side = -side;
    }
  }

  private emitPillarSlalom(diff: number): void {
    const count = this.rng.int(6, 9);
    const biome = getBiome(this.currentChapter.biomeIndex);
    let side = this.cursor.x >= 0 ? -1 : 1;

    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const targetX = side * this.rng.range(1.7, 3.0);
      const step = this.advanceGoldenStep(span, targetX, 0, 0, {
        kind: 'solid',
        halfWidth: 3.6,
        overrideBaseX: 0,
        hasMedallion: i % 2 === 1,
        medallionOffset: targetX,
        patternName: 'PILLAR_SLALOM',
        intensity: 0.7,
      });

      // Place a fluted stone pillar on the opposite side of the wide deck (strictly verified clear!)
      if (i >= 1) {
        const pillarX = clamp(-side * this.rng.range(0.2, 1.3), -2.6, 2.6);
        this.addObstacleIfClear(
          {
            beatPos: step.endBeat - 0.12,
            s: (step.endBeat - 0.12) * STEP_S,
            baseY: step.endY,
            kind: 'pillar',
            biomeIndex: biome.id,
            materialId: biome.materialId,
            x: pillarX,
            halfWidth: 0.58,
            halfDepth: 0.58,
            height: 3.8,
            bottomY: 0,
            archOpenHalf: 0,
            archPierWidth: 0,
            amp: 0,
            periodBeats: 4,
            phase: 0,
            armLength: 0,
            pivotHeight: 0,
            bobRadius: 0,
          },
          step.startBeat,
          span,
          step.startY,
          step.endY,
          step.pathX,
        );
      }

      if (i % 2 === 1) side = -side;
    }
  }

  private emitSplitSanctuary(diff: number): void {
    const count = this.rng.int(6, 8);
    const biome = getBiome(this.currentChapter.biomeIndex);
    const safeSide = this.cursor.x >= 0 ? 1 : -1;

    // Wide junction entry
    this.advanceGoldenStep(this.cursor.pendingSpan, safeSide * 1.4, 0, 0, {
      kind: 'solid',
      halfWidth: 3.9,
      overrideBaseX: 0,
      hasMedallion: false,
      patternName: 'SPLIT_SANCTUARY',
      intensity: 0.55,
    });

    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const spread = i === 0 || i === count - 1 ? 2.4 : 3.2;
      const safeX = safeSide * spread;
      const riskyX = -safeSide * spread;

      const step = this.advanceGoldenStep(span, safeX, 0, 0, {
        kind: 'solid',
        halfWidth: lerp(1.75, 1.45, diff),
        hasMedallion: false,
        patternName: 'SPLIT_SANCTUARY',
        intensity: 0.68,
      });

      // Parallel narrow high-reward medallion ridge on the opposite side!
      this.addTile({
        beat: step.endBeat,
        baseX: riskyX,
        halfWidth: 1.08,
        y: step.endY,
        kind: 'solid',
        biomeIndex: biome.id,
        materialId: biome.materialId,
        hasMedallion: true,
        medallionOffsetX: 0,
      });
    }

    // Wide reunion terrace
    this.advanceGoldenStep(this.cursor.pendingSpan, 0, 0, 0, {
      kind: 'solid',
      halfWidth: 3.9,
      overrideBaseX: 0,
      hasMedallion: true,
      medallionOffset: 0,
      patternName: 'SPLIT_SANCTUARY',
      intensity: 0.45,
    });
  }

  private emitNarrowSpine(diff: number): void {
    const count = this.rng.int(6, 9);
    const dir = this.rng.chance(0.5) ? 1 : -1;
    const halfW = lerp(1.22, 0.96, diff);
    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const targetX = clamp(Math.sin(i * 0.62) * 3.1 * dir, -4.2, 4.2);
      this.advanceGoldenStep(span, targetX, 0, 0, {
        kind: 'solid',
        halfWidth: halfW,
        halfLen: 1.95,
        hasMedallion: i % 2 === 0,
        medallionOffset: 0,
        patternName: 'NARROW_SPINE',
        intensity: 0.72,
      });
    }
  }

  private emitResonatorVault(diff: number, chained: boolean): void {
    const biome = getBiome(this.currentChapter.biomeIndex);
    const vaults = chained ? this.rng.int(2, 3) : this.rng.int(1, 2);

    for (let v = 0; v < vaults; v++) {
      // Approach / launch pad (Brass Resonator!)
      const spanIn = this.cursor.pendingSpan;
      const launchX = clamp(this.cursor.x + this.rng.range(-1.6, 1.6), -3.5, 3.5);
      this.advanceGoldenStep(spanIn, launchX, 0, 0, {
        kind: 'resonator',
        halfWidth: 2.1,
        hasMedallion: false,
        patternName: chained ? 'SKY_VAULT_CHAIN' : 'RESONATOR_VAULT',
        intensity: 0.85,
      });

      // Now `cursor.pendingSpan === 2`: soaring 2-beat sky-arc!
      const landX = clamp(launchX + this.rng.range(-2.6, 2.6), -3.8, 3.8);
      const dy = this.rng.pick([0, 0.8, -0.6]);
      const landStep = this.advanceGoldenStep(2, landX, dy, 0, {
        kind: v < vaults - 1 && chained ? 'resonator' : 'solid',
        halfWidth: lerp(2.4, 1.95, diff),
        hasMedallion: true,
        medallionOffset: 0,
        patternName: chained ? 'SKY_VAULT_CHAIN' : 'RESONATOR_VAULT',
        intensity: 0.9,
      });

      // Place a sculpted terracotta Relief Wall underneath the apex (beat + 1) to vault dramatically over!
      // Its height (2.4) is well below the 2-beat soaring arc (~5.15)!
      if (this.rng.chance(0.75)) {
        this.addObstacleIfClear(
          {
            beatPos: landStep.startBeat + 1,
            s: (landStep.startBeat + 1) * STEP_S,
            baseY: Math.min(landStep.startY, landStep.endY) - 0.3,
            kind: 'barrier',
            biomeIndex: biome.id,
            materialId: biome.materialId,
            x: (launchX + landStep.endX) * 0.5,
            halfWidth: 3.4,
            halfDepth: 0.38,
            height: 2.35,
            bottomY: 0,
            archOpenHalf: 0,
            archPierWidth: 0,
            amp: 0,
            periodBeats: 4,
            phase: 0,
            armLength: 0,
            pivotHeight: 0,
            bobRadius: 0,
          },
          landStep.startBeat,
          2,
          landStep.startY,
          landStep.endY,
          landStep.pathX,
        );
      }

      // If not chaining straight from another resonator, add one breather step
      if (!chained || v === vaults - 1) {
        this.advanceGoldenStep(this.cursor.pendingSpan, landStep.endX * 0.6, 0, 0, {
          kind: 'solid',
          halfWidth: 2.6,
          hasMedallion: false,
          patternName: 'RESONATOR_VAULT',
          intensity: 0.5,
        });
      }
    }
  }

  private emitTerracedStairs(diff: number): void {
    const climbDir = this.cursor.y > 2.2 ? -1 : this.cursor.y < -1.2 ? 1 : this.rng.chance(0.55) ? 1 : -1;
    const steps = this.rng.int(5, 7);
    const driftDir = this.rng.chance(0.5) ? 1 : -1;

    for (let i = 0; i < steps; i++) {
      const span = this.cursor.pendingSpan;
      const targetX = clamp(this.cursor.x + driftDir * this.rng.range(0.4, 1.3), -4.0, 4.0);
      const dy = climbDir * 0.62;
      this.advanceGoldenStep(span, targetX, dy, 0, {
        kind: 'solid',
        halfWidth: lerp(2.3, 1.75, diff),
        thickness: 1.55,
        hasMedallion: i === steps - 1 || i % 2 === 0,
        medallionOffset: 0,
        patternName: 'TERRACED_STAIRS',
        intensity: 0.6,
      });
    }
  }

  private emitCrumbleRun(diff: number): void {
    const count = this.rng.int(5, 8);
    let dir = this.rng.chance(0.5) ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const targetX = clamp(this.cursor.x + dir * this.rng.range(1.1, 2.2), -4.2, 4.2);
      this.advanceGoldenStep(span, targetX, 0, 0, {
        kind: 'crumble',
        halfWidth: lerp(1.75, 1.35, diff),
        hasMedallion: i % 2 === 1,
        medallionOffset: 0,
        patternName: 'CRUMBLE_RUN',
        intensity: 0.78,
      });
      if (this.rng.chance(0.65)) dir = -dir;
    }
  }

  private emitSlidingBridges(diff: number, scissor: boolean): void {
    const count = this.rng.int(5, 7);
    const biome = getBiome(this.currentChapter.biomeIndex);
    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const targetX = clamp(Math.sin(i * 1.1) * 2.5, -3.5, 3.5);
      const moveAmp = lerp(1.6, 2.3, diff);
      const period = this.rng.pick([4, 6]);
      const step = this.advanceGoldenStep(span, targetX, 0, 0, {
        kind: 'moving',
        halfWidth: lerp(1.9, 1.55, diff),
        moveAmp,
        movePeriodBeats: period,
        hasMedallion: i % 2 === 0,
        medallionOffset: 0,
        patternName: scissor ? 'SCISSOR_BRIDGES' : 'SLIDING_BRIDGES',
        intensity: 0.75,
      });

      // In Scissor Bridges, add an opposing moving companion raft crossing opposite phase!
      if (scissor && Math.abs(step.endX) < 2.2) {
        this.addTile({
          beat: step.endBeat,
          baseX: -step.tile.baseX,
          halfWidth: 1.35,
          y: step.endY,
          kind: 'moving',
          biomeIndex: biome.id,
          materialId: biome.materialId,
          moveAmp: moveAmp * 0.85,
          movePeriodBeats: period,
          movePhase: step.tile.movePhase + Math.PI,
          hasMedallion: false,
        });
      }
    }
  }

  private emitArchwayColonnade(diff: number): void {
    const count = this.rng.int(5, 7);
    const biome = getBiome(this.currentChapter.biomeIndex);
    let side = this.rng.chance(0.5) ? 1 : -1;

    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const portalX = side * this.rng.range(1.1, 2.5);
      const step = this.advanceGoldenStep(span, portalX, 0, 0, {
        kind: 'solid',
        halfWidth: 4.1,
        overrideBaseX: 0,
        hasMedallion: i % 2 === 0,
        medallionOffset: portalX,
        patternName: 'ARCHWAY_COLONNADE',
        intensity: 0.72,
      });

      if (i % 2 === 0) {
        this.addObstacleIfClear(
          {
            beatPos: step.endBeat - 0.15,
            s: (step.endBeat - 0.15) * STEP_S,
            baseY: step.endY,
            kind: 'arch',
            biomeIndex: biome.id,
            materialId: biome.materialId,
            x: step.endX,
            halfWidth: 3.0,
            halfDepth: 0.42,
            height: 3.6,
            bottomY: 0,
            archOpenHalf: lerp(1.65, 1.35, diff),
            archPierWidth: 0.72,
            amp: 0,
            periodBeats: 4,
            phase: 0,
            armLength: 0,
            pivotHeight: 0,
            bobRadius: 0,
          },
          step.startBeat,
          span,
          step.startY,
          step.endY,
          step.pathX,
        );
        side = -side;
      }
    }
  }

  private emitGlazeDriftCurves(diff: number): void {
    const count = this.rng.int(6, 8);
    const dir = this.rng.chance(0.5) ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      // Smooth wide curves tailored for silky ceramic glaze drift!
      const targetX = Math.sin((i / count) * Math.PI * 1.6) * 2.8 * dir;
      this.advanceGoldenStep(span, targetX, 0, 0, {
        kind: i < count - 1 ? 'slick' : 'solid',
        halfWidth: lerp(2.55, 2.1, diff),
        hasMedallion: i % 2 === 1,
        medallionOffset: 0,
        patternName: 'GLAZE_DRIFT_CURVES',
        intensity: 0.65,
      });
    }
  }

  private emitPendulumGallery(diff: number, withWind: boolean): void {
    const count = this.rng.int(6, 8);
    const biome = getBiome(this.currentChapter.biomeIndex);
    const wind = withWind ? (this.rng.chance(0.5) ? 1 : -1) * lerp(4.5, 7.2, diff) : 0;

    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const laneSide = i % 2 === 0 ? -1 : 1;
      const targetX = laneSide * this.rng.range(1.6, 2.6);
      const step = this.advanceGoldenStep(span, targetX, 0, wind, {
        kind: 'solid',
        halfWidth: 3.7,
        overrideBaseX: 0,
        hasMedallion: i % 2 === 1,
        medallionOffset: targetX,
        patternName: withWind ? 'WIND_PENDULUM_BRIDGE' : 'PENDULUM_GALLERY',
        intensity: 0.82,
      });

      // Place a giant rhythmic swinging brass pendulum on alternating beats,
      // phase-locked so when the marble passes through `beatPos`, the pendulum bob is swung to the OPPOSITE side!
      if (i >= 1 && i % 2 === 1) {
        const beatPos = step.endBeat - 0.18;
        const period = 4;
        // Want sin(2*PI*beatPos/period + phase) = -laneSide (opposite side of marble!)
        const desiredSinAngle = -laneSide > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        const phase = desiredSinAngle - (2 * Math.PI * beatPos) / period;

        this.addObstacleIfClear(
          {
            beatPos,
            s: beatPos * STEP_S,
            baseY: step.endY,
            kind: 'pendulum',
            biomeIndex: biome.id,
            materialId: biome.materialId,
            x: 0,
            halfWidth: 3.8,
            halfDepth: 0.32,
            height: 5.5,
            bottomY: 0,
            archOpenHalf: 3.6,
            archPierWidth: 0.5,
            amp: 0.62,
            periodBeats: period,
            phase,
            armLength: 4.3,
            pivotHeight: 5.4,
            bobRadius: 0.68,
          },
          step.startBeat,
          span,
          step.startY,
          step.endY,
          step.pathX,
        );
      }
    }
  }

  private emitWindCanyon(diff: number): void {
    const count = this.rng.int(6, 9);
    const windDir = this.rng.chance(0.5) ? 1 : -1;
    const windStrength = windDir * lerp(5.2, 8.4, diff);

    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const targetX = clamp(Math.sin(i * 0.75) * 2.8, -3.8, 3.8);
      this.advanceGoldenStep(span, targetX, 0, windStrength, {
        kind: 'solid',
        halfWidth: lerp(2.15, 1.65, diff),
        hasMedallion: i % 2 === 0,
        medallionOffset: 0,
        patternName: 'WIND_CANYON',
        intensity: 0.74,
      });
    }
  }

  private emitPistonPlaza(diff: number): void {
    const count = this.rng.int(6, 8);
    const biome = getBiome(this.currentChapter.biomeIndex);

    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const lane = i % 2 === 0 ? -1.8 : 1.8;
      const step = this.advanceGoldenStep(span, lane, 0, 0, {
        kind: 'solid',
        halfWidth: 3.8,
        overrideBaseX: 0,
        hasMedallion: i % 2 === 0,
        medallionOffset: lane,
        patternName: 'PISTON_PLAZA',
        intensity: 0.78,
      });

      // Place rhythmic stone pistons on the opposite lane (rising tall on your arrival beat!)
      if (i >= 1) {
        const obsBeat = step.endBeat - 0.1;
        const period = 4;
        const phase = Math.PI * 0.5 - (2 * Math.PI * obsBeat) / period;
        this.addObstacleIfClear(
          {
            beatPos: obsBeat,
            s: obsBeat * STEP_S,
            baseY: step.endY,
            kind: 'piston',
            biomeIndex: biome.id,
            materialId: biome.materialId,
            x: -lane * 0.75,
            halfWidth: lerp(0.95, 1.15, diff),
            halfDepth: 0.95,
            height: 2.85,
            bottomY: 0,
            archOpenHalf: 0,
            archPierWidth: 0,
            amp: 0,
            periodBeats: period,
            phase,
            armLength: 0,
            pivotHeight: 0,
            bobRadius: 0,
          },
          step.startBeat,
          span,
          step.startY,
          step.endY,
          step.pathX,
        );
      }
    }
  }

  private emitCantileverBeams(diff: number): void {
    const count = this.rng.int(5, 7);
    let side = this.rng.chance(0.5) ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const targetX = clamp(side * this.rng.range(0.8, 2.5), -3.6, 3.6);
      this.advanceGoldenStep(span, targetX, 0, 0, {
        kind: 'tilt',
        halfWidth: lerp(2.25, 1.85, diff),
        hasMedallion: true,
        medallionOffset: 0,
        patternName: 'CANTILEVER_BEAMS',
        intensity: 0.7,
      });
      side = -side;
    }
  }

  private emitLotusBloomPath(diff: number, withPillars: boolean): void {
    const count = this.rng.int(6, 8);
    const biome = getBiome(this.currentChapter.biomeIndex);
    let side = this.rng.chance(0.5) ? 1 : -1;

    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const targetX = clamp(side * this.rng.range(1.2, 2.8), -4.2, 4.2);
      const step = this.advanceGoldenStep(span, targetX, 0, 0, {
        kind: 'lotus',
        halfWidth: withPillars ? 2.5 : lerp(1.75, 1.4, diff),
        hasMedallion: i % 2 === 1,
        medallionOffset: 0,
        patternName: withPillars ? 'LOTUS_SLALOM' : 'LOTUS_BLOOM_PATH',
        intensity: 0.76,
      });

      if (withPillars && i >= 1 && i % 2 === 1) {
        const px = step.endX + (step.endX > 0 ? -1.7 : 1.7);
        this.addObstacleIfClear(
          {
            beatPos: step.endBeat - 0.12,
            s: (step.endBeat - 0.12) * STEP_S,
            baseY: step.endY,
            kind: 'pillar',
            biomeIndex: biome.id,
            materialId: biome.materialId,
            x: px,
            halfWidth: 0.55,
            halfDepth: 0.55,
            height: 3.6,
            bottomY: 0,
            archOpenHalf: 0,
            archPierWidth: 0,
            amp: 0,
            periodBeats: 4,
            phase: 0,
            armLength: 0,
            pivotHeight: 0,
            bobRadius: 0,
          },
          step.startBeat,
          span,
          step.startY,
          step.endY,
          step.pathX,
        );
      }
      side = -side;
    }
  }

  private emitTurnstileObservatory(diff: number, gauntlet: boolean): void {
    const count = gauntlet ? 8 : 6;
    const biome = getBiome(this.currentChapter.biomeIndex);

    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const side = i % 2 === 0 ? -1 : 1;
      const targetX = side * this.rng.range(2.0, 2.8);
      const step = this.advanceGoldenStep(span, targetX, 0, 0, {
        kind: 'solid',
        halfWidth: 4.0,
        overrideBaseX: 0,
        hasMedallion: i % 2 === 0,
        medallionOffset: targetX,
        patternName: gauntlet ? 'OBSERVATORY_GAUNTLET' : 'TURNSTILE_OBSERVATORY',
        intensity: 0.85,
      });

      if (i % 2 === 1) {
        const obsBeat = step.endBeat - 0.15;
        const period = 6;
        // Phase-lock rotating brass arm so at crossing time it points OPPOSITE to side!
        const targetAngle = side > 0 ? Math.PI : 0;
        const phase = targetAngle - (2 * Math.PI * obsBeat) / period;
        this.addObstacleIfClear(
          {
            beatPos: obsBeat,
            s: obsBeat * STEP_S,
            baseY: step.endY,
            kind: 'sweeper',
            biomeIndex: biome.id,
            materialId: biome.materialId,
            x: 0,
            halfWidth: 3.2,
            halfDepth: 0.3,
            height: 2.0,
            bottomY: 0,
            archOpenHalf: 0,
            archPierWidth: 0,
            amp: 0,
            periodBeats: period,
            phase,
            armLength: lerp(2.7, 3.2, diff),
            pivotHeight: 0,
            bobRadius: 0,
          },
          step.startBeat,
          span,
          step.startY,
          step.endY,
          step.pathX,
        );
      }
    }
  }

  private emitCascadeCrumbleSteps(diff: number): void {
    const steps = this.rng.int(6, 8);
    const dir = this.cursor.y > 0.5 ? -1 : 1;
    let side = this.rng.chance(0.5) ? 1 : -1;
    for (let i = 0; i < steps; i++) {
      const span = this.cursor.pendingSpan;
      const targetX = clamp(this.cursor.x + side * this.rng.range(1.2, 2.1), -4.0, 4.0);
      this.advanceGoldenStep(span, targetX, dir * 0.58, 0, {
        kind: 'crumble',
        halfWidth: lerp(1.75, 1.4, diff),
        thickness: 1.15,
        hasMedallion: i % 2 === 0,
        medallionOffset: 0,
        patternName: 'CASCADE_CRUMBLE_STEPS',
        intensity: 0.84,
      });
      side = -side;
    }
  }

  private emitTriSplitCitadel(diff: number): void {
    const count = 6;
    const biome = getBiome(this.currentChapter.biomeIndex);
    // Entry terrace
    this.advanceGoldenStep(this.cursor.pendingSpan, 0, 0, 0, {
      kind: 'solid',
      halfWidth: 4.4,
      overrideBaseX: 0,
      hasMedallion: false,
      patternName: 'TRI_SPLIT_CITADEL',
      intensity: 0.65,
    });

    const chosenLane = this.rng.pick([-3.4, 0, 3.4]);
    for (let i = 0; i < count; i++) {
      const span = this.cursor.pendingSpan;
      const step = this.advanceGoldenStep(span, chosenLane, 0, 0, {
        kind: 'solid',
        halfWidth: lerp(1.3, 1.12, diff),
        hasMedallion: chosenLane === 0 && i % 2 === 0,
        medallionOffset: 0,
        patternName: 'TRI_SPLIT_CITADEL',
        intensity: 0.8,
      });

      // Add the other two parallel citadel ribbons!
      for (const laneX of [-3.4, 0, 3.4]) {
        if (Math.abs(laneX - chosenLane) < 0.5) continue;
        this.addTile({
          beat: step.endBeat,
          baseX: laneX,
          halfWidth: laneX === 0 ? 1.05 : 1.25,
          y: step.endY,
          kind: laneX === 0 ? 'lotus' : 'solid',
          biomeIndex: biome.id,
          materialId: biome.materialId,
          hasMedallion: laneX === 0 || i % 2 === 1,
          medallionOffsetX: 0,
        });
      }
    }

    // Reunion deck
    this.advanceGoldenStep(this.cursor.pendingSpan, 0, 0, 0, {
      kind: 'solid',
      halfWidth: 4.4,
      overrideBaseX: 0,
      hasMedallion: true,
      medallionOffset: 0,
      patternName: 'TRI_SPLIT_CITADEL',
      intensity: 0.55,
    });
  }
}

export { MARBLE_RADIUS };
