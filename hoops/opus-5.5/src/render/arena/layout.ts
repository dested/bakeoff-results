// Arena layout: the seating bowl is a rounded rectangle around the court.
// Offsets are measured outward from the inner boundary (front wall of the lower bowl).

export const BOWL = {
  AX: 18.8,          // inner boundary half-length along x (front wall behind the baselines)
  BZ: 11.8,          // inner boundary half-width along z (front wall behind the sidelines)
  RC: 6.0,           // corner radius of the inner boundary
  lowerRows: 18,
  lowerDepth: 0.85,
  lowerRise: 0.42,
  lowerH0: 1.9,      // height of the first tread (front wall height)
  upperRows: 13,
  upperDepth: 0.8,
  upperRise: 0.58,
  upperD0: 15.9,     // offset where the upper bowl starts
  upperH0: 11.9,     // height of the first upper tread
  nearClipZ: 15.4,   // lower bowl is cut here on the camera side (broadcast camera deck)
  ceilingY: 28,
};

export const FLOOR = {
  W: 33,   // wood floor size along x (court + aprons)
  H: 19,   // along z
};

export interface PathPt { x: number; z: number; nx: number; nz: number; s: number; }

/**
 * Sample the rounded rectangle at outward offset d. Straight segments are subdivided to at most `step`
 * metres, corners into `cseg` pieces. Returns a closed loop (first point repeated at the end).
 * Loop order: far side (z<0) left->right, +x end, near side, -x end.
 */
export function bowlPath(d: number, step = 2.0, cseg = 14): PathPt[] {
  const a = BOWL.AX - BOWL.RC, b = BOWL.BZ - BOWL.RC, r = BOWL.RC + d;
  const pts: PathPt[] = [];
  let s = 0;
  const push = (x: number, z: number, nx: number, nz: number) => {
    if (pts.length) { const p = pts[pts.length - 1]; s += Math.hypot(x - p.x, z - p.z); }
    pts.push({ x, z, nx, nz, s });
  };
  const straight = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.ceil(len / step));
    for (let i = 0; i < n; i++) { const t = i / n; push(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, nx, nz); }
  };
  const corner = (cx: number, cz: number, a0: number) => {
    for (let i = 0; i < cseg; i++) {
      const t = a0 + (i / cseg) * Math.PI / 2;
      push(cx + Math.cos(t) * r, cz + Math.sin(t) * r, Math.cos(t), Math.sin(t));
    }
  };
  straight(-a, -(b + r), a, -(b + r), 0, -1);
  corner(a, -b, -Math.PI / 2);
  straight(a + r, -b, a + r, b, 1, 0);
  corner(a, b, 0);
  straight(a, b + r, -a, b + r, 0, 1);
  corner(-a, b, Math.PI / 2);
  straight(-(a + r), b, -(a + r), -b, -1, 0);
  corner(-a, -b, Math.PI);
  push(pts[0].x, pts[0].z, pts[0].nx, pts[0].nz);
  return pts;
}

/** Perimeter length of the rounded rectangle at offset d. */
export function bowlPerimeter(d: number) {
  const a = BOWL.AX - BOWL.RC, b = BOWL.BZ - BOWL.RC;
  return 4 * a + 4 * b + 2 * Math.PI * (BOWL.RC + d);
}

/** Point at arc length s along bowlPath(d) (analytic, s in [0, perimeter)). */
export function bowlPointAt(d: number, s: number): PathPt {
  const a = BOWL.AX - BOWL.RC, b = BOWL.BZ - BOWL.RC, r = BOWL.RC + d;
  const q = (Math.PI / 2) * r;
  const segs: [number, (u: number) => PathPt][] = [
    [2 * a, u => ({ x: -a + u, z: -(b + r), nx: 0, nz: -1, s })],
    [q, u => { const t = -Math.PI / 2 + u / r; return { x: a + Math.cos(t) * r, z: -b + Math.sin(t) * r, nx: Math.cos(t), nz: Math.sin(t), s }; }],
    [2 * b, u => ({ x: a + r, z: -b + u, nx: 1, nz: 0, s })],
    [q, u => { const t = u / r; return { x: a + Math.cos(t) * r, z: b + Math.sin(t) * r, nx: Math.cos(t), nz: Math.sin(t), s }; }],
    [2 * a, u => ({ x: a - u, z: b + r, nx: 0, nz: 1, s })],
    [q, u => { const t = Math.PI / 2 + u / r; return { x: -a + Math.cos(t) * r, z: b + Math.sin(t) * r, nx: Math.cos(t), nz: Math.sin(t), s }; }],
    [2 * b, u => ({ x: -(a + r), z: b - u, nx: -1, nz: 0, s })],
    [q, u => { const t = Math.PI + u / r; return { x: -a + Math.cos(t) * r, z: -b + Math.sin(t) * r, nx: Math.cos(t), nz: Math.sin(t), s }; }],
  ];
  let u = s;
  for (const [len, f] of segs) {
    if (u <= len) return f(u);
    u -= len;
  }
  return segs[0][1](0);
}

export function lowerTreadH(k: number) { return BOWL.lowerH0 + k * BOWL.lowerRise; }
export function upperTreadH(k: number) { return BOWL.upperH0 + k * BOWL.upperRise; }
