// Shared constants for RIM RIOT. Units: metres, seconds. Y is up.
// The court lies in the XZ plane, centred on the origin. Baskets sit on the X axis.
// Team 0 attacks the +X basket, team 1 attacks the -X basket.
export const TICK_HZ = 120;
export const DT = 1 / TICK_HZ;

export const COURT = {
  halfL: 12.5, // half length: baselines at x = +-12.5
  halfW: 6.75, // half width: sidelines at z = +-6.75
  rimX: 11.0, // rim centre |x|
  rimY: 3.05, // rim height
  rimR: 0.23, // rim radius (centre of ring to centre of tube)
  rimTube: 0.02,
  boardX: 11.42, // backboard front face |x|
  boardW: 1.83, // backboard width (z)
  boardH: 1.07, // backboard height
  boardBottom: 2.9, // y of backboard bottom edge
  threeR: 6.5, // three point arc radius, measured from the rim centre
  threeCornerZ: 5.9, // |z| of the straight corner segments
  keyHalfW: 2.2, // painted key half width
  keyLen: 5.8, // free throw line distance from the baseline
  ftR: 1.8, // free throw circle radius
  centerR: 1.8, // centre circle radius
  apron: 2.4, // run-off space outside the lines before the boards / stands
  ballR: 0.125,
};

export const RULES = {
  quarterLen: 120,
  quarters: 4,
  otLen: 60,
  shotClock: 24,
};

// x coordinate of the hoop a team attacks
export function hoopX(team) { return team === 0 ? COURT.rimX : -COURT.rimX; }
export function attackDir(team) { return team === 0 ? 1 : -1; }
