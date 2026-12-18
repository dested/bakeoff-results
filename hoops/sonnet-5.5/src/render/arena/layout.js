// Geometry of the bowl shared by the static stands and the crowd. Rows form concentric rectangles around the court.
// Side stands (+-z) span the full length of a row including the corners, end stands (+-x) fill between them.

export const TIERS = [
  // lower bowl: close, full-detail spectators
  { name: 'lower', rows: 14, rise: 0.46, depth: 0.85, h0: 0.35, Z0: 9.2, X0: 15.2, gap: 0.55, detail: 1 },
  // upper bowl: far, simplified spectators
  { name: 'upper', rows: 8, rise: 0.62, depth: 0.8, h0: 8.6, Z0: 23.3, X0: 29.3, gap: 0.6, detail: 0 },
];

export const AISLE_PITCH = 7.7;  // spacing of stairways along a row
export const AISLE_HALF = 0.55;  // half width of a stairway

export const ROOM = { X: 36.8, Z: 30.8, H: 19.5 }; // half extents of the hall and ceiling height

/** Row geometry. zf/xf = front edge of the tread (distance from centre), h = tread height. */
export function rowInfo(t, r) {
  const d = r * t.depth;
  return { h: t.h0 + r * t.rise, zf: t.Z0 + d, xf: t.X0 + d, XE: t.X0 + d + t.depth, ZE: t.Z0 + d };
}

/** Distance from `v` to the nearest stairway centre. */
export function aisleDist(v) {
  const k = Math.round((v - AISLE_PITCH / 2) / AISLE_PITCH);
  return Math.abs(v - (k * AISLE_PITCH + AISLE_PITCH / 2));
}
