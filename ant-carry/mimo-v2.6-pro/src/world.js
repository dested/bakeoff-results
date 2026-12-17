// World geometry and constants. y grows downward (screen-like).
// Layout: region 1 (left) -> slit 1 in vertical wall -> region 2 -> slit 2 in
// horizontal wall -> region 3 (nest). The load must turn 90 degrees between slits.

export const ROOM = { w: 1600, h: 900 };
export const WALL_T = 24;

// Vertical wall at x = 520 with slit 1 (gap in y).
// Slice test (probe/slice.js): the T's slab-slice is 80 at 0 deg, 127 at 45
// deg, 180 at 90 deg. A 126 gap passes |theta| <= 42 deg clean and blocks the
// 45 deg diagonal (127 > 126) and anything past ~85 deg (poke > wall).
export const WALL1 = {
  cx: 520,
  slitLo: 450,
  slitHi: 576, // 126 wide
};

// Horizontal wall at y = 300 with slit 2 (gap in x), spanning from wall 1 to
// the east wall. Centered on the load's path from slit 1 to the nest.
// A 105 gap passes 61..119 deg clean; the load arrives near 5 deg and is
// blocked at the wall face until the ants turn it.
export const WALL2 = {
  cy: 300,
  slitLo: 760,
  slitHi: 865, // 105 wide
};

// Nest: north of wall 2's slit, with room for the whole load to clear the wall
// (through-2 metric: load bbox maxY < 288).
export const NEST = { x: 1000, y: 180 };
export const LOAD_START = { x: 300, y: 629 };

// T-shaped load: horizontal bar + vertical stem hanging below the bar center.
// Body origin will be shifted to the COM at init.
// Extents: 180 x 80. Slit 1 needs sy <= gap (angles <= 42 deg); slit 2 needs
// sx <= gap (angles 61..119 deg). Bands are disjoint: the load must turn.
export const T_BAR = { w: 180, h: 20 };
export const T_STEM = { w: 20, h: 60 };
export const START_ANGLE = 0.12; // ~7 deg, inside slit-1 band

export function tPolygonLocal() {
  const b = T_BAR, s = T_STEM;
  const x0 = -b.w / 2, x1 = b.w / 2;
  const y0 = -b.h / 2, y1 = b.h / 2;
  const sx0 = -s.w / 2, sx1 = s.w / 2;
  const y2 = y1 + s.h;
  // CCW in y-down coordinates is CW visually; order only needs to be simple & consistent.
  return [
    [x0, y0], [sx0, y0], [sx0, y2], [sx1, y2], [sx1, y0], [x1, y0],
    [x1, y1], [x0, y1],
  ];
}

// Convex pieces of the T (bar rect, stem rect) as {cx, cy, hw, hh} in body frame
// (before COM shift).
export function tPartsLocal() {
  const b = T_BAR, s = T_STEM;
  return [
    { cx: 0, cy: 0, hw: b.w / 2, hh: b.h / 2 },
    { cx: 0, cy: b.h / 2 + s.h / 2, hw: s.w / 2, hh: s.h / 2 },
  ];
}

// Static wall rectangles (AABBs). Slits are simply omitted segments.
export function wallRects() {
  const R = [];
  const t = WALL_T / 2;
  // Outer border
  R.push({ x: -t - 40, y: -t - 40, w: ROOM.w + 2 * (t + 40), h: t + 40 }); // north
  R.push({ x: -t - 40, y: ROOM.h, w: ROOM.w + 2 * (t + 40), h: t + 40 }); // south
  R.push({ x: -t - 40, y: -t - 40, w: t + 40, h: ROOM.h + 2 * (t + 40) }); // west
  R.push({ x: ROOM.w, y: -t - 40, w: t + 40, h: ROOM.h + 2 * (t + 40) }); // east
  // Wall 1 (vertical), slit between slitLo..slitHi
  R.push({ x: WALL1.cx - t, y: -t - 40, w: WALL_T, h: WALL1.slitLo - (-t - 40) });
  R.push({ x: WALL1.cx - t, y: WALL1.slitHi, w: WALL_T, h: ROOM.h + t + 40 - WALL1.slitHi });
  // Wall 2 (horizontal), from wall 1 to east wall, slit between slitLo..slitHi
  R.push({ x: WALL1.cx - t, y: WALL2.cy - t, w: WALL2.slitLo - (WALL1.cx - t), h: WALL_T });
  R.push({ x: WALL2.slitHi, y: WALL2.cy - t, w: ROOM.w + t + 40 - WALL2.slitHi, h: WALL_T });
  return R;
}

// Scent: weak field that grows toward the nest. Goes straight through walls.
export const SCENT = { lambda: 260, amp: 1 };

export function scent(x, y) {
  const dx = x - NEST.x, dy = y - NEST.y;
  return SCENT.amp / (1 + Math.hypot(dx, dy) / SCENT.lambda);
}

// Central-difference gradient of the scent field at (x,y).
export function scentGrad(x, y, h = 6) {
  const gx = (scent(x + h, y) - scent(x - h, y)) / (2 * h);
  const gy = (scent(x, y + h) - scent(x, y - h)) / (2 * h);
  return [gx, gy];
}

// Deterministic RNG (mulberry32).
export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
