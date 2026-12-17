// World geometry: the room, the two walls with their slits, the nest, and the
// T-shaped load's shape + mass properties. Pure data + small helpers, no DOM.

export const ROOM = { w: 1600, h: 900 };

// Walls are axis-aligned rectangles (AABBs). The room is enclosed by four
// boundary walls; two interior walls each carry one slit (a gap).
export const WALL_T = 12;          // interior wall thickness
export const BOUND_T = 18;         // boundary wall thickness

export const WALL1_X = 520;        // centre of first interior wall (vertical)
export const WALL2_Y = 560;        // centre of second interior wall (horizontal)
export const SLIT1_Y = 450;        // centre of slit 1 (gap in wall 1, runs in y)
export const SLIT2_X = 720;        // centre of slit 2 (gap in wall 2, runs in x)
export const SLIT_GAP = 96;        // width of each slit

export const NEST = { x: 1100, y: 720, r: 110 };

// The nest sits at y = SLIT1_Y + 18.7 on purpose: the T-load's crossing chord
// is asymmetric (the stem hangs to one side), so the centroid must ride ~18.7
// units below the slit centre for the chord to fit. The scent drift line runs
// through the nest, which passively keeps the load near that window.

export function makeWalls() {
  const g = SLIT_GAP / 2;
  const h = WALL_T / 2;
  const b = BOUND_T;
  const walls = [
    // room boundary (b: true -> not sensed for openings; its "ends" are corners)
    { x0: -b, y0: -b, x1: ROOM.w + b, y1: b, bnd: true },
    { x0: -b, y0: ROOM.h - b, x1: ROOM.w + b, y1: ROOM.h + b, bnd: true },
    { x0: -b, y0: -b, x1: b, y1: ROOM.h + b, bnd: true },
    { x0: ROOM.w - b, y0: -b, x1: ROOM.w + b, y1: ROOM.h + b, bnd: true },
    // wall 1 (vertical), slit around SLIT1_Y
    { x0: WALL1_X - h, y0: b, x1: WALL1_X + h, y1: SLIT1_Y - g },
    { x0: WALL1_X - h, y0: SLIT1_Y + g, x1: WALL1_X + h, y1: ROOM.h - b },
    // wall 2 (horizontal), slit around SLIT2_X
    { x0: WALL1_X - h, y0: WALL2_Y - h, x1: SLIT2_X - g, y1: WALL2_Y + h },
    { x0: SLIT2_X + g, y0: WALL2_Y - h, x1: ROOM.w - b, y1: WALL2_Y + h },
  ];
  return walls;
}

// T-load shape in load-local coordinates (centroid at origin).
// Built from two rectangles: the crossbar and the stem.
export const LOAD_SHAPE = {
  crossbar: { cx: 0, hw: 55, hh: 7, cy: 16.333 },   // 110 x 14
  stem:     { cx: 0, hw: 7,  hh: 35, cy: -25.667 }, // 14 x 70, hangs from crossbar middle
};

export const LOAD_DENSITY = 0.02;

export function loadMassProperties() {
  const { crossbar, stem } = LOAD_SHAPE;
  const m1 = 2 * crossbar.hw * 2 * crossbar.hh * LOAD_DENSITY;
  const m2 = 2 * stem.hw * 2 * stem.hh * LOAD_DENSITY;
  const m = m1 + m2;
  // inertia about centroid (parallel axis for each rect)
  const i1 = m1 * ((4 * crossbar.hw ** 2 + 4 * crossbar.hh ** 2) / 12 + crossbar.cy ** 2);
  const i2 = m2 * ((4 * stem.hw ** 2 + 4 * stem.hh ** 2) / 12 + stem.cy ** 2);
  return { m, i: i1 + i2 };
}

// The 8 outline vertices of the T, in load-local coords (centroid origin).
export function loadOutline() {
  const cb = LOAD_SHAPE.crossbar, st = LOAD_SHAPE.stem;
  return [
    [-cb.hw, cb.cy - cb.hh],
    [cb.hw, cb.cy - cb.hh],
    [cb.hw, cb.cy + cb.hh],
    [st.hw, cb.cy + cb.hh],
    [st.hw, st.cy - st.hh],
    [-st.hw, st.cy - st.hh],
    [-st.hw, cb.cy + cb.hh],
    [-cb.hw, cb.cy + cb.hh],
  ];
}

// Distance from point p to the T-load's surface (union of the two rects'
// boundaries), given the load pose. Returns {d, lx, ly, rect} with the nearest
// surface point in load-local coords. This is what an ant's antennae "feel".
export function distToLoad(px, py, load) {
  const c = Math.cos(load.a), s = Math.sin(load.a);
  const dx = px - load.x, dy = py - load.y;
  // into local frame
  const lx = c * dx + s * dy;
  const ly = -s * dx + c * dy;
  let best = null;
  const rects = [
    { ...LOAD_SHAPE.crossbar, id: 0 },
    { ...LOAD_SHAPE.stem, id: 1 },
  ];
  for (const r of rects) {
    const qx = Math.max(r.cx - r.hw, Math.min(r.cx + r.hw, lx));
    const qy = Math.max(r.cy - r.hh, Math.min(r.cy + r.hh, ly));
    // clamp point is on/inside the rect boundary region
    let bx = qx, by = qy;
    const inside = lx >= r.cx - r.hw && lx <= r.cx + r.hw && ly >= r.cy - r.hh && ly <= r.cy + r.hh;
    if (inside) {
      // push out to nearest edge of this rect
      const dl = lx - (r.cx - r.hw), dr = (r.cx + r.hw) - lx;
      const db = ly - (r.cy - r.hh), dt2 = (r.cy + r.hh) - ly;
      const m = Math.min(dl, dr, db, dt2);
      if (m === dl) bx = r.cx - r.hw; else if (m === dr) bx = r.cx + r.hw;
      else if (m === db) by = r.cy - r.hh; else by = r.cy + r.hh;
    }
    const d = Math.hypot(lx - bx, ly - by);
    if (!best || d < best.d) best = { d, lx: bx, ly: by, rect: r.id, inside };
  }
  return best;
}

// World-space position of a load-local point.
export function localToWorld(load, lx, ly) {
  const c = Math.cos(load.a), s = Math.sin(load.a);
  return { x: load.x + c * lx - s * ly, y: load.y + s * lx + c * ly };
}

// Weak nest scent: a static concentration field that rises toward the nest and
// passes straight through walls. Ants sense it locally by finite differences.
export function scent(px, py) {
  const d2 = (px - NEST.x) ** 2 + (py - NEST.y) ** 2;
  return 1 / (1 + d2 / (260 * 260));
}

export function scentGrad(px, py, out) {
  const e = 12;
  const gx = (scent(px + e, py) - scent(px - e, py)) / (2 * e);
  const gy = (scent(px, py + e) - scent(px, py - e)) / (2 * e);
  const m = Math.hypot(gx, gy) || 1;
  out.x = gx / m; out.y = gy / m;
  out.mag = Math.min(1, m * 260 * 2); // 0..1 strength cue
  return out;
}