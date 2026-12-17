/**
 * Shared types and physical constants for the Weizmann T-maze ant transport simulation.
 * All length units are in centimeters (cm), time in seconds (s), angles in radians.
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface OBB {
  cx: number;
  cy: number;
  hx: number;
  hy: number;
  cos: number;
  sin: number;
}

export interface ArenaConfig {
  /** Interior width (cm): x in [-width/2, +width/2] */
  width: number;
  /** Interior height (cm): y in [-height/2, +height/2] */
  height: number;
  /** X coordinate of Wall 1 center (cm) */
  wall1X: number;
  /** X coordinate of Wall 2 center (cm) */
  wall2X: number;
  /** Thickness of partition walls (cm) */
  wallThickness: number;
  /** Height of each narrow slit opening (cm) */
  slitWidth: number;
  /** Vertical center of Slit 1 (cm) */
  slit1Y: number;
  /** Vertical center of Slit 2 (cm) */
  slit2Y: number;
  /** T-load crossbar length (cm) */
  tCrossbarLen: number;
  /** T-load total height from back of crossbar to tip of stem (cm) */
  tTotalHeight: number;
  /** T-load bar thickness (cm) */
  tThickness: number;
}

/**
 * Default physical dimensions (cm).
 * Verified mathematically:
 * - No fixed orientation can translate through either slit (must rotate ~90 deg at each slit).
 * - Middle chamber clear width (wall2X - wall1X - wallThickness = 4.2 cm) < crossbar length (6.0 cm).
 * - Ant body length = 0.36 cm (~17 ant lengths per crossbar).
 */
export const DEFAULT_ARENA: ArenaConfig = {
  width: 24.0,
  height: 12.0,
  wall1X: -2.30,
  wall2X: 2.30,
  wallThickness: 0.40,
  slitWidth: 3.75,
  slit1Y: 0.0,
  slit2Y: 0.0,
  tCrossbarLen: 6.0,
  tTotalHeight: 4.85,
  tThickness: 0.72,
};

export const ANT_LENGTH = 0.36; // cm (~3.6 mm, real Paratrechina longicornis)
export const SENSOR_RANGE_WALL = 1.15; // ~3.2 ant lengths (antennae + near vision)
export const SENSOR_RANGE_LOAD = 1.44; // ~4.0 ant lengths (near antennae/contact/vision)
export const SENSOR_RANGE_CROWD = 0.45; // ~1.25 ant lengths

/** Rigid-body state of the T-shaped load (center-of-mass coordinates). */
export interface LoadState {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  omega: number;
  mass: number;
  inertia: number;
  /** COM offset from the center-line of the crossbar along local +x (toward stem) */
  comOffset: number;
  /** Last applied net force & torque (for visualization / audio only, NEVER read by ants) */
  lastForceX: number;
  lastForceY: number;
  lastTorque: number;
  /** Wall contact intensity in last step (for audio scrape/knock & visual feedback only) */
  wallContactImpulse: number;
  wallContactSlideSpeed: number;
  wallContactCount: number;
  wallContactX: number;
  wallContactY: number;
}

export type AntRole = 'searching' | 'pulling' | 'leader';

/**
 * Per-ant internal state.
 * Note: gripLocalX/Y and gripLocalNx/Ny are the physical mandible attachment coordinates
 * maintained by the world physics engine (NOT read by antBrain.ts).
 */
export interface AntState {
  id: number;
  /** World position (cm) */
  x: number;
  y: number;
  /** Physical body facing angle (rad) */
  heading: number;
  /** Current role: 'searching' (free), 'leader' (freshly attached / bursting), 'pulling' (conformist carrier) */
  role: AntRole;
  /** Desired pulling / walking direction unit angle (rad) */
  pullAngle: number;
  /** Normalized pulling effort [0..1] */
  pullEffort: number;
  /** Whether mandibles are currently clamped onto the load */
  attached: boolean;
  /** Internal attachment duration timer (s) */
  attachTime: number;
  /** Individual patience / detachment lifetime (s) */
  patience: number;
  /** Local mechanical stall / frustration accumulator [0..1] */
  stall: number;
  /** Individual stall flip threshold [0.45..0.95] */
  stallThreshold: number;
  /** Remaining leader/informed burst time (s) */
  leaderTime: number;
  /** Cooldown before a recently detached ant can re-attach (s) */
  reattachCooldown: number;
  /** Preferred wall-following handedness (+1 or -1) */
  wallSide: number;
  /** Local step-counting odometry since detaching from load (internal dead reckoning) */
  odomX: number;
  odomY: number;
  /** Time spent searching since last detachment (s) */
  searchTime: number;
  /** Remembered clear walking direction from recent unobstructed scouting */
  scoutDirX: number;
  scoutDirY: number;
  scoutConfidence: number;
  /** Leg gait phase for rendering */
  gaitPhase: number;
  /** Actual velocity felt last tick (for rendering / visualization) */
  feltVelX: number;
  feltVelY: number;

  // --- Physical mandible grip pin (maintained by simulation.ts, NEVER passed to antBrain.ts) ---
  gripLocalX: number;
  gripLocalY: number;
  gripLocalNx: number;
  gripLocalNy: number;
}

/**
 * STRICTLY LOCAL sensory inputs provided to antBrain.ts.
 * Every field obeys Rules 2 & 3:
 * - No load position, no load angle, no map, no wall coords, no exit location, no global state.
 */
export interface AntLocalSensors {
  /** Rule 3: Weak local nest scent direction (unit vector toward nest, straight through walls) */
  scentX: number;
  scentY: number;
  /** Local antennae wall sensing (within ~3.2 body lengths): unit vector pointing AWAY from wall */
  wallAwayX: number;
  wallAwayY: number;
  /** Distance to nearest wall surface within SENSOR_RANGE_WALL (Infinity if none in range) */
  wallDist: number;
  /** Local load edge sensor for free ants (within SENSOR_RANGE_LOAD): unit vector toward nearest edge point */
  loadDirX: number;
  loadDirY: number;
  /** Outward normal of the nearest load edge surface (valid when loadDist < Infinity) */
  loadEdgeNx: number;
  loadEdgeNy: number;
  /** Distance to nearest load surface within SENSOR_RANGE_LOAD (Infinity if none in range) */
  loadDist: number;
  /** True if another attached ant is already gripping within ~1 body length of the nearest spot */
  loadSpotCrowded: boolean;
  /** True if the nearest grip point on the load is pinched too close to a wall for an ant body */
  loadSpotPinched: boolean;
  /** Local neighbor spacing vector (repulsion from ants within ~1.25 body lengths) */
  crowdRepelX: number;
  crowdRepelY: number;
  /** Local mechanical feedback through mandibles (valid when attached): grip point velocity (cm/s) */
  gripVelX: number;
  gripVelY: number;
  /** Local surface outward normal at this ant's grip point (valid when attached) */
  gripNormalX: number;
  gripNormalY: number;
  /** Local recruitment scent emitted by nearby attached carriers (within ~4 body lengths, fades quickly) */
  colonyScentX: number;
  colonyScentY: number;
  colonyScentStrength: number;
}

export interface AntAction {
  /** Desired walk velocity for free ants (cm/s) */
  walkVx: number;
  walkVy: number;
  /** Applied force vector on load for attached ants (in force units) */
  forceX: number;
  forceY: number;
  /** Request to attach to nearest load edge right now */
  wantAttach: boolean;
  /** Request to detach from load right now */
  wantDetach: boolean;
}

export interface PublicAntsTelemetry {
  seed: number;
  time: number;
  through: 0 | 1 | 2;
  done: boolean;
}
