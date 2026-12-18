// Shared geometry + timing constants. Units: meters, seconds.
// World axes: x runs along the court length (baseline to baseline), z across the width, y is up.
// The hoop for side +1 is at +x, side -1 at -x.

export const COURT_HALF_L = 14.325; // 94 ft / 2
export const COURT_HALF_W = 7.62;   // 50 ft / 2

export const RIM_Y = 3.048;
export const RIM_R = 0.2286;        // inner radius of the rim ring (to tube centre)
export const RIM_TUBE = 0.011;      // tube radius of the rim
export const BOARD_X = COURT_HALF_L - 1.22; // backboard front face |x|
export const BOARD_HALF_W = 0.915;
export const BOARD_BOTTOM = 2.90;
export const BOARD_TOP = 3.97;
export const BOARD_THICK = 0.04;
export const HOOP_X = BOARD_X - 0.151 - RIM_R; // rim centre |x|  (~12.725)

export const BALL_R = 0.12;

export const THREE_R = 7.24;        // three point arc radius from rim centre
export const THREE_CORNER_Z = 6.7;  // corner three distance (straight segment)
export const KEY_HALF_W = 2.44;
export const FT_LINE_DIST = 5.8;    // from baseline
export const CENTER_CIRCLE_R = 1.83;

export const GRAVITY = 9.81;

export const TICK_HZ = 60;
export const DT = 1 / TICK_HZ;

export const QUARTER_SECONDS = 120;
export const OT_SECONDS = 60;
export const SHOT_CLOCK = 24;

/** Position of the hoop (rim centre) for side s (+1 or -1). */
export function hoopX(side: number) { return side * HOOP_X; }

// ---- Action timings (shared by sim + animation) ----
export const JS_GATHER = 0.14;      // crouch before leaving floor on a jump shot
export const JS_AIR = 0.78;         // total airtime of a jump shot
export const JS_APEX = JS_GATHER + JS_AIR / 2; // ideal release moment (since action start)
export const LAYUP_DUR = 0.95;
export const PASS_DUR = 0.28;
export const STEAL_DUR = 0.38;
export const SHOVE_DUR = 0.42;
export const BLOCK_DUR = 0.85;
export const REBOUND_DUR = 0.8;
export const KNOCKDOWN_DUR = 1.55;  // fall (0.35) + lie (0.6) + get up (0.6)
export const STUMBLE_DUR = 0.5;
export const CELEBRATE_DUR = 1.2;
export const HANG_DUR = 0.55;       // hang on rim after a dunk
