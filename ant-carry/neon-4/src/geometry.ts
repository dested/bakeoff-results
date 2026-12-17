import type { AABB, ArenaConfig, OBB, Vec2 } from './types';

export interface TShapeSpec {
  crossbarLen: number;
  totalHeight: number;
  thickness: number;
  stemLen: number;
  /** Offset from crossbar mid-line to COM along local +x */
  comOffset: number;
  /** Local center X of crossbar rect relative to COM */
  crossLocalX: number;
  crossHalfX: number;
  crossHalfY: number;
  /** Local center X of stem rect relative to COM */
  stemLocalX: number;
  stemHalfX: number;
  stemHalfY: number;
  /** Mass and moment of inertia (uniform 2D area density) */
  mass: number;
  inertia: number;
  /** 8 vertices of the T-load outer polygon in CCW local coordinates (COM-centered) */
  localPoly: Vec2[];
  /** 8 perimeter edges with local endpoints and outward unit normals */
  localEdges: LocalEdge[];
  /** Total perimeter length (cm) */
  perimeter: number;
}

export interface LocalEdge {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  nx: number;
  ny: number;
  len: number;
}

/**
 * Compute exact rigid-body mass properties and local geometry for the T-shaped load.
 * Local +x points from the crossbar toward the tip of the stem.
 * Origin (0, 0) is the exact center of mass (COM).
 */
export function buildTShapeSpec(cfg: ArenaConfig, areaDensity = 1.0): TShapeSpec {
  const Lc = cfg.tCrossbarLen;
  const Ht = cfg.tTotalHeight;
  const t = cfg.tThickness;
  const Ls = Ht - t;

  const areaCross = Lc * t;
  const areaStem = Ls * t;
  const totalArea = areaCross + areaStem;

  // Crossbar centered at u = 0; stem spans u in [t/2, t/2 + Ls], centered at u = Ht / 2
  const stemCenterU = t * 0.5 + Ls * 0.5;
  const comOffset = (areaStem * stemCenterU) / totalArea;

  const crossLocalX = -comOffset;
  const stemLocalX = stemCenterU - comOffset;

  const mass = areaDensity * totalArea;
  const mCross = areaDensity * areaCross;
  const mStem = areaDensity * areaStem;

  // Exact moment of inertia via parallel-axis theorem
  const iCross = mCross * ((t * t + Lc * Lc) / 12 + crossLocalX * crossLocalX);
  const iStem = mStem * ((Ls * Ls + t * t) / 12 + stemLocalX * stemLocalX);
  const inertia = iCross + iStem;

  const xBack = -t * 0.5 - comOffset;
  const xFront = t * 0.5 - comOffset;
  const xTip = t * 0.5 + Ls - comOffset;
  const yCross = Lc * 0.5;
  const yStem = t * 0.5;

  // 8 vertices of the T in CCW order (assuming standard math +x right, +y up)
  const localPoly: Vec2[] = [
    { x: xBack, y: -yCross },  // 0: bottom-back of crossbar
    { x: xFront, y: -yCross }, // 1: bottom-front of crossbar
    { x: xFront, y: -yStem },  // 2: bottom inner corner
    { x: xTip, y: -yStem },    // 3: bottom of stem tip
    { x: xTip, y: yStem },     // 4: top of stem tip
    { x: xFront, y: yStem },   // 5: top inner corner
    { x: xFront, y: yCross },  // 6: top-front of crossbar
    { x: xBack, y: yCross },   // 7: top-back of crossbar
  ];

  const localEdges: LocalEdge[] = [];
  let perimeter = 0;
  for (let i = 0; i < localPoly.length; i++) {
    const a = localPoly[i];
    const b = localPoly[(i + 1) % localPoly.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    // Outward normal for CCW polygon is (dy, -dx) / len
    localEdges.push({
      ax: a.x,
      ay: a.y,
      bx: b.x,
      by: b.y,
      nx: dy / len,
      ny: -dx / len,
      len,
    });
    perimeter += len;
  }

  return {
    crossbarLen: Lc,
    totalHeight: Ht,
    thickness: t,
    stemLen: Ls,
    comOffset,
    crossLocalX,
    crossHalfX: t * 0.5,
    crossHalfY: Lc * 0.5,
    stemLocalX,
    stemHalfX: Ls * 0.5,
    stemHalfY: t * 0.5,
    mass,
    inertia,
    localPoly,
    localEdges,
    perimeter,
  };
}

/**
 * Build the 8 static wall AABBs (4 outer boundary walls + 2 split partition walls).
 */
export function buildArenaWalls(cfg: ArenaConfig): AABB[] {
  const hw = cfg.width * 0.5;
  const hh = cfg.height * 0.5;
  const outerT = 2.0; // generous outer wall thickness
  const bt = cfg.wallThickness * 0.5;
  const sw = cfg.slitWidth * 0.5;

  const walls: AABB[] = [
    // Outer boundary walls
    { minX: -hw - outerT, maxX: hw + outerT, minY: hh, maxY: hh + outerT },     // Top
    { minX: -hw - outerT, maxX: hw + outerT, minY: -hh - outerT, maxY: -hh },   // Bottom
    { minX: -hw - outerT, maxX: -hw, minY: -hh - outerT, maxY: hh + outerT },   // Left
    { minX: hw, maxX: hw + outerT, minY: -hh - outerT, maxY: hh + outerT },     // Right
  ];

  // Partition wall 1 (upper and lower segments leaving Slit 1 open)
  const s1Top = cfg.slit1Y + sw;
  const s1Bot = cfg.slit1Y - sw;
  if (s1Top < hh) {
    walls.push({ minX: cfg.wall1X - bt, maxX: cfg.wall1X + bt, minY: s1Top, maxY: hh });
  }
  if (s1Bot > -hh) {
    walls.push({ minX: cfg.wall1X - bt, maxX: cfg.wall1X + bt, minY: -hh, maxY: s1Bot });
  }

  // Partition wall 2 (upper and lower segments leaving Slit 2 open)
  const s2Top = cfg.slit2Y + sw;
  const s2Bot = cfg.slit2Y - sw;
  if (s2Top < hh) {
    walls.push({ minX: cfg.wall2X - bt, maxX: cfg.wall2X + bt, minY: s2Top, maxY: hh });
  }
  if (s2Bot > -hh) {
    walls.push({ minX: cfg.wall2X - bt, maxX: cfg.wall2X + bt, minY: -hh, maxY: s2Bot });
  }

  return walls;
}

/** Return the two world-space OBBs (crossbar, stem) for the T-load at (x, y, angle). */
export function getLoadOBBs(spec: TShapeSpec, x: number, y: number, angle: number): [OBB, OBB] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const cross: OBB = {
    cx: x + spec.crossLocalX * cos,
    cy: y + spec.crossLocalX * sin,
    hx: spec.crossHalfX,
    hy: spec.crossHalfY,
    cos,
    sin,
  };
  const stem: OBB = {
    cx: x + spec.stemLocalX * cos,
    cy: y + spec.stemLocalX * sin,
    hx: spec.stemHalfX,
    hy: spec.stemHalfY,
    cos,
    sin,
  };
  return [cross, stem];
}

/** Return the 8 world-space vertices of the T-load polygon. */
export function getLoadWorldPoly(spec: TShapeSpec, x: number, y: number, angle: number): Vec2[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return spec.localPoly.map((p) => ({
    x: x + p.x * cos - p.y * sin,
    y: y + p.x * sin + p.y * cos,
  }));
}

/** Transform a local load point into world coordinates. */
export function localToWorld(
  lx: number,
  ly: number,
  x: number,
  y: number,
  cos: number,
  sin: number,
): Vec2 {
  return {
    x: x + lx * cos - ly * sin,
    y: y + lx * sin + ly * cos,
  };
}

/** Transform a world point into local load coordinates. */
export function worldToLocal(
  wx: number,
  wy: number,
  x: number,
  y: number,
  cos: number,
  sin: number,
): Vec2 {
  const dx = wx - x;
  const dy = wy - y;
  return {
    x: dx * cos + dy * sin,
    y: -dx * sin + dy * cos,
  };
}

/** Exact shortest distance and outward away-normal from a world point to all walls. */
export function queryNearestWall(
  px: number,
  py: number,
  walls: AABB[],
  maxRange: number,
): { dist: number; awayX: number; awayY: number; inside: boolean } {
  let bestDistSq = maxRange * maxRange;
  let bestDist = Infinity;
  let awayX = 0;
  let awayY = 0;
  let inside = false;

  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const cx = px < w.minX ? w.minX : px > w.maxX ? w.maxX : px;
    const cy = py < w.minY ? w.minY : py > w.maxY ? w.maxY : py;
    const dx = px - cx;
    const dy = py - cy;
    const dSq = dx * dx + dy * dy;

    if (dSq === 0) {
      // Point is inside this wall AABB — push out along shallowest face
      const dl = px - w.minX;
      const dr = w.maxX - px;
      const db = py - w.minY;
      const dt = w.maxY - py;
      const m = Math.min(dl, dr, db, dt);
      inside = true;
      bestDist = 0;
      if (m === dl) {
        awayX = -1;
        awayY = 0;
      } else if (m === dr) {
        awayX = 1;
        awayY = 0;
      } else if (m === db) {
        awayX = 0;
        awayY = -1;
      } else {
        awayX = 0;
        awayY = 1;
      }
      return { dist: 0, awayX, awayY, inside: true };
    }

    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      const d = Math.sqrt(dSq);
      bestDist = d;
      awayX = dx / d;
      awayY = dy / d;
    }
  }

  return { dist: bestDist, awayX, awayY, inside };
}

/** Test if a local point lies inside the T-load union of two rectangles. */
export function isLocalPointInsideT(spec: TShapeSpec, lx: number, ly: number, pad = 0): boolean {
  const inCross =
    Math.abs(lx - spec.crossLocalX) <= spec.crossHalfX + pad &&
    Math.abs(ly) <= spec.crossHalfY + pad;
  if (inCross) return true;
  const inStem =
    Math.abs(lx - spec.stemLocalX) <= spec.stemHalfX + pad &&
    Math.abs(ly) <= spec.stemHalfY + pad;
  return inStem;
}

/**
 * Find the closest point on the T-load perimeter to a world point (px, py).
 * Returns local grip coords, local outward normal, world coords, distance, and whether inside.
 */
export function queryNearestLoadPerimeter(
  spec: TShapeSpec,
  loadX: number,
  loadY: number,
  loadAngle: number,
  px: number,
  py: number,
): {
  dist: number;
  inside: boolean;
  localX: number;
  localY: number;
  localNx: number;
  localNy: number;
  worldX: number;
  worldY: number;
  worldNx: number;
  worldNy: number;
} {
  const cos = Math.cos(loadAngle);
  const sin = Math.sin(loadAngle);
  const lp = worldToLocal(px, py, loadX, loadY, cos, sin);
  const inside = isLocalPointInsideT(spec, lp.x, lp.y, 0);

  let bestDistSq = Infinity;
  let bestLx = 0;
  let bestLy = 0;
  let bestNx = 1;
  let bestNy = 0;

  const edges = spec.localEdges;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const ex = e.bx - e.ax;
    const ey = e.by - e.ay;
    const lenSq = e.len * e.len;
    let t = ((lp.x - e.ax) * ex + (lp.y - e.ay) * ey) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = e.ax + t * ex;
    const cy = e.ay + t * ey;
    const dx = lp.x - cx;
    const dy = lp.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestLx = cx;
      bestLy = cy;
      bestNx = e.nx;
      bestNy = e.ny;
    }
  }

  const dist = Math.sqrt(bestDistSq);
  const wx = loadX + bestLx * cos - bestLy * sin;
  const wy = loadY + bestLx * sin + bestLy * cos;
  const wnx = bestNx * cos - bestNy * sin;
  const wny = bestNx * sin + bestNy * cos;

  return {
    dist,
    inside,
    localX: bestLx,
    localY: bestLy,
    localNx: bestNx,
    localNy: bestNy,
    worldX: wx,
    worldY: wy,
    worldNx: wnx,
    worldNy: wny,
  };
}

/** Sample a uniform random point along the T-load perimeter (in local coords). */
export function sampleLoadPerimeter(
  spec: TShapeSpec,
  u01: number,
): { localX: number; localY: number; localNx: number; localNy: number } {
  let s = u01 * spec.perimeter;
  for (let i = 0; i < spec.localEdges.length; i++) {
    const e = spec.localEdges[i];
    if (s <= e.len || i === spec.localEdges.length - 1) {
      const t = Math.max(0.05, Math.min(0.95, s / e.len));
      return {
        localX: e.ax + t * (e.bx - e.ax),
        localY: e.ay + t * (e.by - e.ay),
        localNx: e.nx,
        localNy: e.ny,
      };
    }
    s -= e.len;
  }
  const e = spec.localEdges[0];
  return { localX: e.ax, localY: e.ay, localNx: e.nx, localNy: e.ny };
}

/** Push a free ant strictly outside all walls and outside the T-load body. */
export function resolveAntCollisions(
  spec: TShapeSpec,
  walls: AABB[],
  loadX: number,
  loadY: number,
  loadAngle: number,
  antX: number,
  antY: number,
  antRadius: number,
): Vec2 {
  let x = antX;
  let y = antY;

  // Keep outside the T-load body
  const qLoad = queryNearestLoadPerimeter(spec, loadX, loadY, loadAngle, x, y);
  if (qLoad.inside) {
    x = qLoad.worldX + qLoad.worldNx * (antRadius + 0.02);
    y = qLoad.worldY + qLoad.worldNy * (antRadius + 0.02);
  } else if (qLoad.dist < antRadius) {
    const push = antRadius - qLoad.dist + 0.005;
    x += qLoad.worldNx * push;
    y += qLoad.worldNy * push;
  }

  // Keep outside all walls
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const cx = x < w.minX ? w.minX : x > w.maxX ? w.maxX : x;
    const cy = y < w.minY ? w.minY : y > w.maxY ? w.maxY : y;
    const dx = x - cx;
    const dy = y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq === 0) {
      const dl = x - w.minX;
      const dr = w.maxX - x;
      const db = y - w.minY;
      const dt = w.maxY - y;
      const m = Math.min(dl, dr, db, dt);
      if (m === dl) x = w.minX - antRadius;
      else if (m === dr) x = w.maxX + antRadius;
      else if (m === db) y = w.minY - antRadius;
      else y = w.maxY + antRadius;
    } else if (dSq < antRadius * antRadius) {
      const d = Math.sqrt(dSq);
      const push = antRadius - d;
      x += (dx / d) * push;
      y += (dy / d) * push;
    }
  }

  return { x, y };
}
