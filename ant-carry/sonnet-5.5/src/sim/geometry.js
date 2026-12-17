// The room, the T-shaped load and exact overlap tests between them.
// World units are ant body lengths. x runs right, y runs down.

import { sin, cos } from './dmath.js';

export function makeArena(cfg) {
  const { W, H, wall1X, wall2X, wallT, gap1, gap2, slit1Y, slit2Y } = cfg.arena;
  const rects = [];
  const walls = [];
  const addWall = (x, gap, slitY) => {
    const x0 = x - wallT / 2;
    const x1 = x + wallT / 2;
    rects.push({ x0, y0: -20, x1, y1: slitY - gap / 2, kind: 'wall' });
    rects.push({ x0, y0: slitY + gap / 2, x1, y1: H + 20, kind: 'wall' });
    walls.push({ x, x0, x1, gap, slitY });
  };
  addWall(wall1X, gap1, slit1Y);
  addWall(wall2X, gap2, slit2Y);
  // The border is made of thick blocks so nothing can tunnel out.
  rects.push({ x0: -20, y0: -20, x1: 0, y1: H + 20, kind: 'border' });
  rects.push({ x0: W, y0: -20, x1: W + 20, y1: H + 20, kind: 'border' });
  rects.push({ x0: -20, y0: -20, x1: W + 20, y1: 0, kind: 'border' });
  rects.push({ x0: -20, y0: H, x1: W + 20, y1: H + 20, kind: 'border' });
  return { W, H, rects, walls };
}

// The load is a T: a crossbar of length `bar` and a stem of length `stem`, both `thick` wide.
// Local frame: origin at the centre of mass, the stem points along +x.
export function makeLoadShape(cfg) {
  const { bar, stem, thick } = cfg.load;
  const areaBar = bar * thick;
  const areaStem = stem * thick;
  const cx = (areaBar * (thick / 2) + areaStem * (thick + stem / 2)) / (areaBar + areaStem);

  const x0 = -cx;
  const x1 = x0 + thick;
  const x2 = x1 + stem;
  const parts = [
    { x0, y0: -bar / 2, x1, y1: bar / 2 },
    { x0: x1, y0: -thick / 2, x1: x2, y1: thick / 2 },
  ];
  const outline = [
    [x0, -bar / 2], [x1, -bar / 2], [x1, -thick / 2], [x2, -thick / 2],
    [x2, thick / 2], [x1, thick / 2], [x1, bar / 2], [x0, bar / 2],
  ];

  // Second moment of area about the centre of mass, per unit area.
  let second = 0;
  for (const p of parts) {
    const w = p.x1 - p.x0;
    const h = p.y1 - p.y0;
    const mx = (p.x0 + p.x1) / 2;
    const my = (p.y0 + p.y1) / 2;
    second += w * h * ((w * w + h * h) / 12 + mx * mx + my * my);
  }
  const gyration2 = second / (areaBar + areaStem);

  let reach = 0;
  for (const [px, py] of outline) reach = Math.max(reach, Math.sqrt(px * px + py * py));

  return { parts, outline, gyration2, reach, sites: makeSites(outline, cfg.load.siteSpacing), bar, stem, thick };
}

// Places round the edge where one ant can take hold, each with its outward normal.
function makeSites(outline, spacing) {
  const sites = [];
  const n = outline.length;
  const concave = (i) => {
    const [ax, ay] = outline[(i + n - 1) % n];
    const [bx, by] = outline[i];
    const [cx, cy] = outline[(i + 1) % n];
    return (bx - ax) * (cy - by) - (by - ay) * (cx - bx) < 0;
  };
  for (let i = 0; i < n; i++) {
    const [ax, ay] = outline[i];
    const [bx, by] = outline[(i + 1) % n];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.sqrt(dx * dx + dy * dy);
    const tx = dx / len;
    const ty = dy / len;
    // Outward normal for this winding.
    const nx = ty;
    const ny = -tx;
    // No room for two ant bodies right in an inner corner.
    const lo = concave(i) ? 1.45 : 0.3;
    const hi = len - (concave((i + 1) % n) ? 1.45 : 0.3);
    if (hi < lo) continue;
    const count = Math.max(1, Math.floor((hi - lo) / spacing) + 1);
    for (let k = 0; k < count; k++) {
      const s = count === 1 ? (lo + hi) / 2 : lo + ((hi - lo) * k) / (count - 1);
      sites.push({ lx: ax + tx * s, ly: ay + ty * s, nx, ny });
    }
  }
  return sites;
}

// Corners of one rectangular part of the load, in world space.
export function partCorners(part, x, y, c, s, out) {
  const put = (i, lx, ly) => {
    out[i * 2] = x + lx * c - ly * s;
    out[i * 2 + 1] = y + lx * s + ly * c;
  };
  put(0, part.x0, part.y0);
  put(1, part.x1, part.y0);
  put(2, part.x1, part.y1);
  put(3, part.x0, part.y1);
  return out;
}

const corners = new Float64Array(8);
const EPS = 1e-7;

// Separating axis test: does this rotated part overlap this axis-aligned rectangle?
// Touching does not count.
function partOverlapsRect(q, c, s, rect) {
  // Axes of the rectangle.
  const minX = Math.min(q[0], q[2], q[4], q[6]);
  const maxX = Math.max(q[0], q[2], q[4], q[6]);
  if (maxX <= rect.x0 + EPS || minX >= rect.x1 - EPS) return false;
  const minY = Math.min(q[1], q[3], q[5], q[7]);
  const maxY = Math.max(q[1], q[3], q[5], q[7]);
  if (maxY <= rect.y0 + EPS || minY >= rect.y1 - EPS) return false;
  // Axes of the part.
  for (let axis = 0; axis < 2; axis++) {
    const ax = axis === 0 ? c : -s;
    const ay = axis === 0 ? s : c;
    let a0 = Infinity, a1 = -Infinity;
    for (let i = 0; i < 4; i++) {
      const d = q[i * 2] * ax + q[i * 2 + 1] * ay;
      if (d < a0) a0 = d;
      if (d > a1) a1 = d;
    }
    const cxr = (rect.x0 + rect.x1) / 2;
    const cyr = (rect.y0 + rect.y1) / 2;
    const mid = cxr * ax + cyr * ay;
    const half = (Math.abs(ax) * (rect.x1 - rect.x0) + Math.abs(ay) * (rect.y1 - rect.y0)) / 2;
    if (a1 <= mid - half + EPS || a0 >= mid + half - EPS) return false;
  }
  return true;
}

export function poseOverlaps(shape, arena, x, y, a) {
  const c = cos(a);
  const s = sin(a);
  for (const part of shape.parts) {
    partCorners(part, x, y, c, s, corners);
    for (const rect of arena.rects) {
      if (partOverlapsRect(corners, c, s, rect)) return true;
    }
  }
  return false;
}

export function inRects(rects, x, y, pad) {
  for (const r of rects) {
    if (x > r.x0 - pad && x < r.x1 + pad && y > r.y0 - pad && y < r.y1 + pad) return true;
  }
  return false;
}

export function insideLoad(shape, lx, ly, pad) {
  for (const p of shape.parts) {
    if (lx > p.x0 - pad && lx < p.x1 + pad && ly > p.y0 - pad && ly < p.y1 + pad) return true;
  }
  return false;
}

// Is the straight line from a to b blocked by a wall? (An ant cannot see through walls.)
export function lineBlocked(rects, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  for (const r of rects) {
    if (r.kind !== 'wall') continue;
    let t0 = 0, t1 = 1;
    if (Math.abs(dx) < 1e-12) {
      if (ax <= r.x0 || ax >= r.x1) continue;
    } else {
      let u = (r.x0 - ax) / dx, v = (r.x1 - ax) / dx;
      if (u > v) { const w = u; u = v; v = w; }
      if (u > t0) t0 = u;
      if (v < t1) t1 = v;
    }
    if (Math.abs(dy) < 1e-12) {
      if (ay <= r.y0 || ay >= r.y1) continue;
    } else {
      let u = (r.y0 - ay) / dy, v = (r.y1 - ay) / dy;
      if (u > v) { const w = u; u = v; v = w; }
      if (u > t0) t0 = u;
      if (v < t1) t1 = v;
    }
    if (t0 < t1) return true;
  }
  return false;
}
