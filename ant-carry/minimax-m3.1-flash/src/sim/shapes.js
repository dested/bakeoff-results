// Geometry of the T-shaped load and of the walls.
//
// The load is described by two convex rectangles (a crossbar and a stem) so
// collision can use plain OBB-vs-OBB tests. The grip-able outline is a single
// polygon that traces the T.

import { CFG } from './config.js';

export function makeLoadShape(load = CFG.load) {
  const hb = load.barL / 2;
  const tb = load.barT / 2;
  const hs = load.stemW / 2;
  const drop = load.stemDrop; // distance from the bar centre down to the stem tip
  const stemTop = -tb;
  const stemBot = -drop;
  const stemH = (stemTop - stemBot) / 2;
  const stemCy = (stemTop + stemBot) / 2;

  const parts = [
    { cx: 0, cy: 0, hx: hb, hy: tb },
    { cx: 0, cy: stemCy, hx: hs, hy: stemH },
  ];

  // Outline, counter-clockwise. n = outward normal of the edge from p[i] to p[i+1].
  const pts = [
    [-hs, stemBot],
    [hs, stemBot],
    [hs, stemTop],
    [hb, stemTop],
    [hb, tb],
    [-hb, tb],
    [-hb, stemTop],
    [-hs, stemTop],
  ];

  const edges = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1e-9;
    // For a CCW polygon the outward normal of edge (a->b) is (dy, -dx).
    edges.push({ a, b, len, nx: dy / len, ny: -dx / len, s0: total });
    total += len;
  }

  return { parts, outline: pts, edges, perimeter: total };
}

// Arc-length parameterised outline of the T, in load-local coordinates.
export class Outline {
  constructor(shape) {
    this.edges = shape.edges;
    this.perimeter = shape.perimeter;
  }

  // Point and outward normal at arc length s (wrapped).
  at(s) {
    const L = this.perimeter;
    s = ((s % L) + L) % L;
    for (const e of this.edges) {
      if (s >= e.s0 && s < e.s0 + e.len) {
        const t = (s - e.s0) / e.len;
        return {
          x: e.a[0] + (e.b[0] - e.a[0]) * t,
          y: e.a[1] + (e.b[1] - e.a[1]) * t,
          nx: e.nx,
          ny: e.ny,
          tx: (e.b[0] - e.a[0]) / e.len,
          ty: (e.b[1] - e.a[1]) / e.len,
          s,
        };
      }
    }
    const e = this.edges[0];
    return { x: e.a[0], y: e.a[1], nx: e.nx, ny: e.ny, tx: 1, ty: 0, s: 0 };
  }

  // Nearest point on the outline to (x, y) in load-local coordinates.
  nearest(x, y) {
    let best = null;
    for (const e of this.edges) {
      const ex = e.b[0] - e.a[0];
      const ey = e.b[1] - e.a[1];
      const l2 = ex * ex + ey * ey;
      let t = l2 > 0 ? ((x - e.a[0]) * ex + (y - e.a[1]) * ey) / l2 : 0;
      t = Math.max(0, Math.min(1, t));
      const px = e.a[0] + ex * t;
      const py = e.a[1] + ey * t;
      const d = Math.hypot(x - px, y - py);
      if (!best || d < best.d) {
        best = {
          d,
          x: px,
          y: py,
          nx: e.nx,
          ny: e.ny,
          tx: ex / (e.len || 1),
          ty: ey / (e.len || 1),
          s: e.s0 + t * e.len,
        };
      }
    }
    return best;
  }
}

// Axis aligned rectangles (the walls) as OBBs.
export function makeWalls(cfg = CFG) {
  const walls = [];
  const push = (x0, y0, x1, y1, kind) => {
    walls.push({
      cx: (x0 + x1) / 2,
      cy: (y0 + y1) / 2,
      hx: Math.abs(x1 - x0) / 2,
      hy: Math.abs(y1 - y0) / 2,
      ux: 1,
      uy: 0,
      vx: 0,
      vy: 1,
      kind,
    });
  };
  const r = cfg.room;
  const roomWall = 0.6;
  push(r.minX - roomWall, r.minY - roomWall, r.maxX + roomWall, r.minY, 'room');
  push(r.minX - roomWall, r.maxY, r.maxX + roomWall, r.maxY + roomWall, 'room');
  push(r.minX - roomWall, r.minY, r.minX, r.maxY, 'room');
  push(r.maxX, r.minY, r.maxX + roomWall, r.maxY, 'room');

  for (const [w, name] of [
    [cfg.wallA, 'A'],
    [cfg.wallB, 'B'],
  ]) {
    const x0 = w.x - w.th / 2;
    const x1 = w.x + w.th / 2;
    const g0 = w.gapY - w.gapW / 2;
    const g1 = w.gapY + w.gapW / 2;
    push(x0, r.minY - roomWall, x1, g0, name);
    push(x0, g1, x1, r.maxY + roomWall, name);
  }
  return walls;
}
