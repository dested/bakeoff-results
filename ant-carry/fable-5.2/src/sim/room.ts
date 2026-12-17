/**
 * The room, the load's shape and the scent. All lengths in centimetres.
 * x runs toward the nest, y runs across the room. Wall 1 starts at x = 0.
 */
import { exp, hypot, sq } from './exact.ts';
export interface Rect { x0: number; y0: number; x1: number; y1: number }

export const WALL = 0.3;          // thickness of the two inner walls
export const SLIT = 3.2;          // width of each slit
export const GAP = 4.7;           // clear distance between the two walls
export const ROOM = { x0: -11, x1: 15.2, y0: -7.5, y1: 7.5 };

export const WALL1 = { x0: 0, x1: WALL };
export const WALL2 = { x0: WALL + GAP, x1: 2 * WALL + GAP };

const S = SLIT / 2, OUT = 2;
/** Every solid thing in the room, as axis-aligned boxes. */
export const SOLIDS: Rect[] = [
  { x0: WALL1.x0, x1: WALL1.x1, y0: S, y1: ROOM.y1 + OUT },
  { x0: WALL1.x0, x1: WALL1.x1, y0: ROOM.y0 - OUT, y1: -S },
  { x0: WALL2.x0, x1: WALL2.x1, y0: S, y1: ROOM.y1 + OUT },
  { x0: WALL2.x0, x1: WALL2.x1, y0: ROOM.y0 - OUT, y1: -S },
  { x0: ROOM.x0 - OUT, x1: ROOM.x0, y0: ROOM.y0 - OUT, y1: ROOM.y1 + OUT },
  { x0: ROOM.x1, x1: ROOM.x1 + OUT, y0: ROOM.y0 - OUT, y1: ROOM.y1 + OUT },
  { x0: ROOM.x0 - OUT, x1: ROOM.x1 + OUT, y0: ROOM.y1, y1: ROOM.y1 + OUT },
  { x0: ROOM.x0 - OUT, x1: ROOM.x1 + OUT, y0: ROOM.y0 - OUT, y1: ROOM.y0 },
];

export const NEST = { x: ROOM.x1, y: 0 };
const SCENT_RANGE = 12;

/** Scent concentration at a point. It ignores walls: they do not stop it. */
export function scentAt(x: number, y: number): number {
  const dx = NEST.x - x, dy = NEST.y - y;
  return exp(-Math.sqrt(dx * dx + dy * dy) / SCENT_RANGE);
}

/** The T. Drawn in its own frame: stem along +x, crossbar at the back. */
export const T_LENGTH = 6.5;      // whole length, crossbar included
export const T_BAR = 4.0;         // length of the crossbar
export const T_ARM = 1.0;         // thickness of both

const aBar = T_BAR * T_ARM, aStem = (T_LENGTH - T_ARM) * T_ARM;
const cBar = T_ARM / 2, cStem = T_ARM + (T_LENGTH - T_ARM) / 2;
/** Distance from the crossbar's flat back to the centre of mass. */
export const T_CENTRE = (aBar * cBar + aStem * cStem) / (aBar + aStem);
export const T_AREA = aBar + aStem;
/** Second moment of area about the centre of mass. */
export const T_MOMENT =
  aBar * ((T_BAR * T_BAR + T_ARM * T_ARM) / 12 + sq(cBar - T_CENTRE)) +
  aStem * ((sq(T_LENGTH - T_ARM) + T_ARM * T_ARM) / 12 + sq(cStem - T_CENTRE));

const bx = -T_CENTRE, h = T_ARM / 2, H = T_BAR / 2;
/** Two overlapping convex boxes that make the T, in the load's frame. */
export const T_BOXES: Rect[] = [
  { x0: bx, x1: bx + T_ARM, y0: -H, y1: H },
  { x0: bx, x1: bx + T_LENGTH, y0: -h, y1: h },
];
/** Outline, counter-clockwise, in the load's frame. */
export const T_OUTLINE: [number, number][] = [
  [bx, -H], [bx + T_ARM, -H], [bx + T_ARM, -h], [bx + T_LENGTH, -h],
  [bx + T_LENGTH, h], [bx + T_ARM, h], [bx + T_ARM, H], [bx, H],
];

export interface Edge { ax: number; ay: number; tx: number; ty: number; nx: number; ny: number; len: number }
/** The outline as edges with outward normals. */
export const T_EDGES: Edge[] = [];
for (let i = 0; i < T_OUTLINE.length; i++) {
  const [ax, ay] = T_OUTLINE[i], [cx, cy] = T_OUTLINE[(i + 1) % T_OUTLINE.length];
  const len = hypot(cx - ax, cy - ay), tx = (cx - ax) / len, ty = (cy - ay) / len;
  T_EDGES.push({ ax, ay, tx, ty, nx: ty, ny: -tx, len });
}
