// Shared constants. World units are metres, seconds. Right-handed, y up.
// x runs along the court length, z across it. Team 0 attacks +x in the first half, team 1 attacks -x.
// A character's forward vector for yaw θ is (sin θ, 0, cos θ). Camera sits on the +z side.

export const COURT = {
  HL: 12.0,            // half length: baselines at x = ±HL
  HW: 6.5,             // half width: sidelines at z = ±HW
  RIM_Y: 3.05,         // rim height
  RIM_R: 0.27,         // rim inner radius (bigger than real for arcade forgiveness)
  RIM_TUBE: 0.022,     // rim tube thickness (radius of the torus tube)
  RIM_X: 10.5,         // |x| of rim centre
  BOARD_X: 11.12,      // |x| of backboard front face
  BOARD_W: 1.85,       // glass width (z)
  BOARD_H: 1.1,        // glass height
  BOARD_Y0: 2.95,      // bottom of glass (top = 4.05)
  BALL_R: 0.125,
  // Out-of-bounds is never called: invisible walls bounce the ball and stop the players.
  WALL_X: 14.0,        // |x| of the end walls (baseline pad + stanchions sit between HL and this)
  WALL_Z: 8.0,         // |z| of the side barrier (ad boards)
  // Lines
  LANE_HW: 2.45,       // half width of the key
  FT_DIST: 5.8,        // free-throw line distance from baseline (x = ±(HL - FT_DIST))
  THREE_R: 6.3,        // 3pt arc radius around the rim centre
  THREE_CORNER_Z: 5.6, // corner 3pt lines at |z| = this
  CENTER_R: 1.8,
};

export const PHYS = {
  G_PLAYER: 19.0,      // player gravity (floaty arcade)
  G_BALL: 15.0,
  DT: 1 / 60,
};

// World-space hoop descriptors. side = +1 → rim at +x.
export const HOOPS = [
  { side: +1, x: COURT.RIM_X, y: COURT.RIM_Y, z: 0, boardX: COURT.BOARD_X },
  { side: -1, x: -COURT.RIM_X, y: COURT.RIM_Y, z: 0, boardX: -COURT.BOARD_X },
];

export const MATCH = {
  QUARTERS: 4,
  QUARTER_SECONDS: 120,
  OT_SECONDS: 60,
  SHOT_CLOCK: 24,
  SHOT_CLOCK_RESET_REBOUND: 14,
};
