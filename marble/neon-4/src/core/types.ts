/**
 * Core data types for world geometry, biomes, simulation state, events, and solver output.
 */

export type TileKind =
  | 'solid'
  | 'resonator'
  | 'crumble'
  | 'moving'
  | 'slick'
  | 'tilt'
  | 'lotus'
  | 'threshold';

export type ObstacleKind =
  | 'pillar'
  | 'barrier'
  | 'arch'
  | 'pendulum'
  | 'piston'
  | 'sweeper';

export type MaterialId =
  | 0 // Travertine limestone + terracotta
  | 1 // Hinoki cedar wood joinery
  | 2 // Celadon crackle-glaze ceramic
  | 3 // Ochre carved sandstone
  | 4 // Honed volcanic basalt + brass
  | 5 // Rose marble & fluted alabaster
  | 6 // Kintsugi ivory porcelain + gold
  | 7 // Kiln terracotta & antique copper
  | 8 // Cloud-white travertine & sky ceramic
  | 9; // Moonlit silver slate & gilded brass

export interface Tile {
  id: number;
  beat: number;
  /** World center s = beat * STEP_S */
  s: number;
  /** Half-length along track (s axis) */
  halfLen: number;
  /** Base lateral center X */
  baseX: number;
  /** Half-width along X */
  halfWidth: number;
  /** Surface top Y elevation */
  y: number;
  /** Slab masonry thickness */
  thickness: number;
  kind: TileKind;
  biomeIndex: number;
  materialId: MaterialId;

  /** For 'moving' tiles: x(t) = baseX + moveAmp * sin(2*PI * t / movePeriodBeats + movePhase) */
  moveAmp: number;
  movePeriodBeats: number;
  movePhase: number;

  /** Gold Resonance Medallion inlaid on surface */
  hasMedallion: boolean;
  /** Offset from tile current center X */
  medallionOffsetX: number;
  medallionCollected: boolean;

  /** Runtime interactive animation state (visual + crumble trigger) */
  touched: boolean;
  touchTime: number;
  crumbled: boolean;
  crumbleTime: number;
  tiltAngle: number;
  tiltVel: number;
  depress: number;
  depressVel: number;
  rippleAge: number;
  rippleX: number;
  rippleStrength: number;
  /** Fall-away state once behind marble */
  fallStarted: boolean;
  fallStartTime: number;
  fallRotAxisX: number;
  fallRotAxisZ: number;
  fallSpinSpeed: number;
}

export interface Obstacle {
  id: number;
  /** Beat index where obstacle sits (can be integer or half-beat, e.g., beat + 0.5) */
  beatPos: number;
  s: number;
  /** Base elevation of deck beneath obstacle */
  baseY: number;
  kind: ObstacleKind;
  biomeIndex: number;
  materialId: MaterialId;

  /** Lateral center X */
  x: number;
  /** Half-width (or radius for pillar/pendulum bob) */
  halfWidth: number;
  /** Half-depth along s */
  halfDepth: number;
  /** Height above baseY */
  height: number;
  /** Bottom clearance above baseY (0 for ground-based, >0 for overhead arch lintel) */
  bottomY: number;

  /** Arch opening half-width (for 'arch': piers sit outside [x - archOpenHalf, x + archOpenHalf]) */
  archOpenHalf: number;
  archPierWidth: number;

  /** Dynamic animation parameters (beat-locked!) */
  amp: number;
  periodBeats: number;
  phase: number;
  /** For 'sweeper': arm half-length */
  armLength: number;
  /** For 'pendulum': pivot height above baseY & bob radius */
  pivotHeight: number;
  bobRadius: number;

  /** Runtime near-miss tracking so each obstacle awards near-miss at most once */
  nearMissAwarded: boolean;
}

export interface RowMeta {
  beat: number;
  s: number;
  y: number;
  biomeIndex: number;
  /** Lateral wind acceleration (units/sec^2) during flight toward/across this row */
  windAccel: number;
  /** Smooth horizon bend curvature target (visual shader only) */
  bendTargetX: number;
  bendTargetY: number;
  /** Pattern tag for debugging & variety analysis */
  patternName: string;
  /** True on grand threshold gates entering a new place */
  isThreshold: boolean;
  /** Musical intensity suggestion [0..1] */
  intensity: number;
}

export interface BiomeDef {
  id: number;
  name: string;
  materialId: MaterialId;
  /** Musical scale semitone offsets relative to root */
  scaleRootMidi: number;
  scaleIntervals: readonly number[];
  /** 4-chord progression root offsets (in scale degrees) */
  chordDegrees: readonly number[];
  /** Visual palette (linear-friendly RGB 0..1) */
  skyZenith: [number, number, number];
  skyHorizon: [number, number, number];
  fogColor: [number, number, number];
  sunColor: [number, number, number];
  sunDir: [number, number, number];
  ambientSky: [number, number, number];
  ambientGround: [number, number, number];
  tilePrimary: [number, number, number];
  tileSecondary: [number, number, number];
  tileTrim: [number, number, number];
  tileAccent: [number, number, number];
  monumentColor: [number, number, number];
  cloudColor: [number, number, number];
  /** Acoustic material family for bounce sound synthesis */
  soundMaterial: 'stone' | 'wood' | 'ceramic' | 'sandstone' | 'basalt' | 'marble' | 'porcelain';
  /** Architectural silhouette style for background monuments */
  monumentStyle: 'viaduct' | 'pagoda' | 'kiln' | 'aqueduct' | 'observatory' | 'conservatory' | 'sanctuary';
  /** Ambient particle type (dust, petals, sparks, mist) */
  moteColor: [number, number, number];
}

export type DeathReason =
  | 'survived'
  | 'fell'
  | 'hit_pillar'
  | 'hit_barrier'
  | 'hit_arch'
  | 'hit_pendulum'
  | 'hit_piston'
  | 'hit_sweeper';

export interface SimEvent {
  type:
    | 'bounce'
    | 'resonator'
    | 'medallion'
    | 'near_miss'
    | 'crumble'
    | 'threshold'
    | 'death'
    | 'apex'
    | 'rim_glance';
  x: number;
  y: number;
  s: number;
  beat: number;
  biomeIndex: number;
  streak: number;
  scoreDelta: number;
  reason?: DeathReason;
  tileKind?: TileKind;
  intensity?: number;
}

export interface MarbleState {
  x: number;
  y: number;
  s: number;
  vx: number;
  vy: number;
  vs: number;
  /** Current bounce arc metadata */
  arcStartBeat: number;
  arcEndBeat: number;
  arcSpanBeats: number;
  arcStartY: number;
  arcEndY: number;
  arcApex: number;
  /** Progress in current arc [0..1] */
  arcPhase: number;
  /** Whether next bounce has reduced ceramic-glaze lateral grip */
  slickActive: boolean;
  /** Visual squash/stretch & rolling angles */
  squash: number;
  rollPitch: number;
  rollBank: number;
  rollYaw: number;
  /** Flow / glow resonance [0..1] */
  resonanceGlow: number;
}

export interface GameSnapshot {
  seed: number;
  status: 'playing' | 'falling' | 'dead';
  tick: number;
  beatFloat: number;
  bounces: number;
  score: number;
  streak: number;
  bestStreak: number;
  nearMisses: number;
  medallions: number;
  biomeIndex: number;
  deathReason: DeathReason;
  deathTime: number;
  marble: MarbleState;
  windAccel: number;
}

export interface SolveResult {
  survived: boolean;
  bounces: number;
  reason: DeathReason;
}
