/**
 * The room, the two walls and the shape of the load. Lengths are centimetres.
 *
 * Nothing in this file is visible to an ant. Ants only meet the room through `senses.ts`,
 * which hands them what is within reach.
 */
import * as M from './math.ts';
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const ROOM = { x0: -10.4, x1: 14.6, y0: -7, y1: 7 };
export const SLIT = 3.0;
export const WALL_THICK = 0.35;
export const CORRIDOR = 4.7;
export const WALL_X = [0, WALL_THICK + CORRIDOR]; // left faces of the two walls

/** Nest entrance. The scent comes from here and passes straight through the walls. */
export const NEST = { x: 13.1, y: 0, r: 0.55 };

const OUT = 3; // how far the outer walls extend, so nothing can be "behind" them
export const WALLS: Rect[] = [
  { x0: WALL_X[0], x1: WALL_X[0] + WALL_THICK, y0: SLIT / 2, y1: ROOM.y1 + OUT },
  { x0: WALL_X[0], x1: WALL_X[0] + WALL_THICK, y0: ROOM.y0 - OUT, y1: -SLIT / 2 },
  { x0: WALL_X[1], x1: WALL_X[1] + WALL_THICK, y0: SLIT / 2, y1: ROOM.y1 + OUT },
  { x0: WALL_X[1], x1: WALL_X[1] + WALL_THICK, y0: ROOM.y0 - OUT, y1: -SLIT / 2 },
  { x0: ROOM.x0 - OUT, x1: ROOM.x1 + OUT, y0: ROOM.y1, y1: ROOM.y1 + OUT },
  { x0: ROOM.x0 - OUT, x1: ROOM.x1 + OUT, y0: ROOM.y0 - OUT, y1: ROOM.y0 },
  { x0: ROOM.x0 - OUT, x1: ROOM.x0, y0: ROOM.y0 - OUT, y1: ROOM.y1 + OUT },
  { x0: ROOM.x1, x1: ROOM.x1 + OUT, y0: ROOM.y0 - OUT, y1: ROOM.y1 + OUT },
];

/** The T: a crossbar BAR long, and a stem, TOTAL long over all, both THICK wide. */
export const BAR = 4.0;
export const TOTAL = 7.4;
export const THICK = 0.7;
export const LOAD_HEIGHT = 0.26; // only used for drawing and for ants walking on top

const barArea = BAR * THICK;
const stemArea = (TOTAL - THICK) * THICK;
const AREA = barArea + stemArea;
/** Centre of mass, measured from the outer face of the crossbar along the stem. */
export const CENTROID = (barArea * (THICK / 2) + stemArea * ((TOTAL + THICK) / 2)) / AREA;

/** The two rectangles of the T in the load's own frame: origin at the centre of mass, stem toward +x. */
export const PARTS: Rect[] = [
  { x0: -CENTROID, x1: THICK - CENTROID, y0: -BAR / 2, y1: BAR / 2 },
  { x0: THICK - CENTROID, x1: TOTAL - CENTROID, y0: -THICK / 2, y1: THICK / 2 },
];

const momentOfRect = (r: Rect) => {
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  const cx = (r.x0 + r.x1) / 2;
  const cy = (r.y0 + r.y1) / 2;
  return w * h * ((w * w + h * h) / 12 + cx * cx + cy * cy);
};
/** Moment of inertia for unit mass. */
export const GYRATION2 = (momentOfRect(PARTS[0]) + momentOfRect(PARTS[1])) / AREA;

/** Outline of the T, counter-clockwise, in the load's frame. */
const bx0 = -CENTROID;
const bx1 = THICK - CENTROID;
const tip = TOTAL - CENTROID;
const h = THICK / 2;
const b = BAR / 2;
export const OUTLINE: [number, number][] = [
  [bx0, -b],
  [bx1, -b],
  [bx1, -h],
  [tip, -h],
  [tip, h],
  [bx1, h],
  [bx1, b],
  [bx0, b],
];
/** The six outward corners (the two notch corners can never touch a wall first). */
export const CORNERS: [number, number][] = [OUTLINE[0], OUTLINE[1], OUTLINE[3], OUTLINE[4], OUTLINE[6], OUTLINE[7]];

/** Places around the edge where one ant can take hold. */
export interface Spot {
  x: number;
  y: number;
  nx: number;
  ny: number;
}
export const SPOT_GAP = 0.285;
export const SPOTS: Spot[] = (() => {
  const spots: Spot[] = [];
  const n = OUTLINE.length;
  const isNotch = (i: number) => i === 2 || i === 5;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = OUTLINE[i];
    const [cx, cy] = OUTLINE[(i + 1) % n];
    const len = M.length(cx - ax, cy - ay);
    const tx = (cx - ax) / len;
    const ty = (cy - ay) / len;
    // Keep clear of the notches, where two ants would stand in each other.
    const from = isNotch(i) ? 0.36 : 0.12;
    const to = len - (isNotch((i + 1) % n) ? 0.36 : 0.12);
    const count = Math.max(1, Math.floor((to - from) / SPOT_GAP) + 1);
    const step = count > 1 ? (to - from) / (count - 1) : 0;
    for (let k = 0; k < count; k++) {
      // A little uneven, as ants are. Fixed once, the same for every run.
      const uneven = count > 1 ? 0.045 * M.sin(spots.length * 12.9898) : 0;
      const s = (count > 1 ? from + k * step : len / 2) + uneven;
      spots.push({ x: ax + tx * s, y: ay + ty * s, nx: ty, ny: -tx });
    }
  }
  return spots;
})();
