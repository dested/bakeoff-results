/**
 * Shared physics, rhythm, and steering constants.
 * Both human players and the solver bot obey these exact physical limits.
 */

export const BASE_BPM = 124;
export const BEAT_DURATION = 60 / BASE_BPM; // ~0.4838709677 s

/** Exact integer physics ticks per musical beat (zero floating-point drift). */
export const SUBSTEPS_PER_BEAT = 60;
export const FIXED_DT = BEAT_DURATION / SUBSTEPS_PER_BEAT; // ~0.0080645 s (~124 Hz)

/** Forward distance traveled per beat along the track. */
export const STEP_S = 4.5;
export const FORWARD_SPEED = STEP_S / BEAT_DURATION;

/** Marble geometry. */
export const MARBLE_RADIUS = 0.46;

/** Parabolic bounce heights above takeoff-to-landing chord. */
export const BOUNCE_APEX_1BEAT = 2.25;
export const BOUNCE_APEX_2BEAT = 5.15;

/**
 * Shared physical steering limits (human & bot identical).
 */
export const STEER_MAX_SPEED = 12.2;      // max lateral velocity (units/sec)
export const STEER_MAX_ACCEL = 74.0;      // max lateral acceleration (units/sec^2)
export const SLICK_ACCEL_SCALE = 0.50;    // ceramic glaze lateral accel multiplier
export const TILT_IMPULSE_GAIN = 3.2;     // cantilever slab off-center velocity kick
export const TILT_MAX_IMPULSE = 3.8;      // cap on cantilever lateral kick

/** Playable lateral corridor bounds. */
export const TRACK_HALF_SPAN = 6.2;       // generator keeps landing centers inside [-5.4, +5.4]
export const CORRIDOR_LIMIT = 8.4;        // soft visual control boundary

/** Generous landing forgiveness & forgiving obstacle graze margin. */
export const LANDING_FORGIVE = 0.25;      // extra margin around tile edges so visual contact never betrays player
export const OBSTACLE_FORGIVE = 0.08;     // slight forgiving reduction on obstacle radius for crisp near-misses
export const NEAR_MISS_EDGE_DIST = 0.44;  // distance from tile edge that counts as a thrilling edge-save
export const NEAR_MISS_OBS_DIST = 0.52;   // clearance from obstacle that counts as a near-miss
export const MEDALLION_HIT_RADIUS = 0.86; // landing distance to capture a Gold Resonance Medallion

/** Gravity for post-miss ballistic fall. */
export const FALL_GRAVITY = (8 * BOUNCE_APEX_1BEAT) / (BEAT_DURATION * BEAT_DURATION);

/** Number of beats ahead to keep generated in streaming world buffer. */
export const GENERATE_AHEAD_BEATS = 42;
export const KEEP_BEHIND_BEATS = 14;

/** Showcase seed curated for ?film=1 when no explicit ?seed= is passed. */
export const FILM_SHOWCASE_SEED = 7071;
