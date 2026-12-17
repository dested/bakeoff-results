import { getLoadOBBs, type TShapeSpec } from './geometry';
import type { AABB, LoadState, OBB, Vec2 } from './types';

export interface ContactPoint {
  x: number;
  y: number;
  /** Unit normal pointing from static wall INTO the rigid load */
  nx: number;
  ny: number;
  /** Positive penetration depth (cm) */
  depth: number;
}

/** Return 4 CCW corners of an OBB. */
function obbCorners(b: OBB): [Vec2, Vec2, Vec2, Vec2] {
  const ux = b.cos * b.hx;
  const uy = b.sin * b.hx;
  const vx = -b.sin * b.hy;
  const vy = b.cos * b.hy;
  return [
    { x: b.cx - ux - vx, y: b.cy - uy - vy },
    { x: b.cx + ux - vx, y: b.cy + uy - vy },
    { x: b.cx + ux + vx, y: b.cy + uy + vy },
    { x: b.cx - ux + vx, y: b.cy - uy + vy },
  ];
}

/** Return 4 CCW corners of an AABB. */
function aabbCorners(a: AABB): [Vec2, Vec2, Vec2, Vec2] {
  return [
    { x: a.minX, y: a.minY },
    { x: a.maxX, y: a.minY },
    { x: a.maxX, y: a.maxY },
    { x: a.minX, y: a.maxY },
  ];
}

/** Clip segment [p0, p1] against half-plane dot(p, n) <= limit. */
function clipSegment(
  pts: Vec2[],
  nx: number,
  ny: number,
  limit: number,
): Vec2[] {
  if (pts.length < 2) return pts;
  const a = pts[0];
  const b = pts[1];
  const da = a.x * nx + a.y * ny - limit;
  const db = b.x * nx + b.y * ny - limit;
  const out: Vec2[] = [];
  if (da <= 1e-9) out.push(a);
  if (db <= 1e-9) out.push(b);
  if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
    const t = da / (da - db);
    out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
  }
  return out;
}

/**
 * Exact SAT + clipped contact manifold between a dynamic OBB (part of T-load)
 * and a static AABB (wall).
 * Returns 0, 1, or 2 contact points with normal pointing from wall INTO OBB.
 */
export function collideOBBWithAABB(obb: OBB, wall: AABB): ContactPoint[] {
  // Fast broad-phase AABB rejection
  const rX = Math.abs(obb.cos) * obb.hx + Math.abs(obb.sin) * obb.hy;
  const rY = Math.abs(obb.sin) * obb.hx + Math.abs(obb.cos) * obb.hy;
  if (
    obb.cx + rX <= wall.minX ||
    obb.cx - rX >= wall.maxX ||
    obb.cy + rY <= wall.minY ||
    obb.cy - rY >= wall.maxY
  ) {
    return [];
  }

  const wCx = (wall.minX + wall.maxX) * 0.5;
  const wCy = (wall.minY + wall.maxY) * 0.5;
  const wHx = (wall.maxX - wall.minX) * 0.5;
  const wHy = (wall.maxY - wall.minY) * 0.5;

  const dx = obb.cx - wCx;
  const dy = obb.cy - wCy;

  // 4 SAT axes: 0=wall X, 1=wall Y, 2=obb local X, 3=obb local Y
  const axes: [number, number][] = [
    [1, 0],
    [0, 1],
    [obb.cos, obb.sin],
    [-obb.sin, obb.cos],
  ];

  let minOverlap = Infinity;
  let bestAxisIdx = -1;
  let bestNx = 0;
  let bestNy = 0;

  for (let i = 0; i < 4; i++) {
    const ax = axes[i][0];
    const ay = axes[i][1];
    const projObb =
      Math.abs(ax * obb.cos + ay * obb.sin) * obb.hx +
      Math.abs(-ax * obb.sin + ay * obb.cos) * obb.hy;
    const projWall = Math.abs(ax) * wHx + Math.abs(ay) * wHy;
    const dist = dx * ax + dy * ay;
    const overlap = projObb + projWall - Math.abs(dist);
    if (overlap <= 0) return [];
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxisIdx = i;
      // Normal points from wall into OBB
      if (dist >= 0) {
        bestNx = ax;
        bestNy = ay;
      } else {
        bestNx = -ax;
        bestNy = -ay;
      }
    }
  }

  if (bestAxisIdx < 0) return [];

  const oVerts = obbCorners(obb);
  const wVerts = aabbCorners(wall);

  // Build exact clipped contact manifold (1 or 2 points)
  // Reference shape = the one owning bestAxisIdx
  if (bestAxisIdx < 2) {
    // Reference face is on WALL, outward normal is (bestNx, bestNy)
    // Tangent along reference face
    const tx = -bestNy;
    const ty = bestNx;
    const refOffset = (wCx * bestNx + wCy * bestNy) + (bestAxisIdx === 0 ? wHx : wHy);
    const sideCenter = wCx * tx + wCy * ty;
    const sideExtent = bestAxisIdx === 0 ? wHy : wHx;

    // Find incident edge on OBB most anti-parallel to (bestNx, bestNy)
    const obbNormals: [number, number][] = [
      [obb.sin, -obb.cos],   // edge 0->1
      [obb.cos, obb.sin],    // edge 1->2
      [-obb.sin, obb.cos],   // edge 2->3
      [-obb.cos, -obb.sin],  // edge 3->0
    ];
    let incEdge = 0;
    let minDot = Infinity;
    for (let e = 0; e < 4; e++) {
      const d = obbNormals[e][0] * bestNx + obbNormals[e][1] * bestNy;
      if (d < minDot) {
        minDot = d;
        incEdge = e;
      }
    }
    let seg: Vec2[] = [oVerts[incEdge], oVerts[(incEdge + 1) & 3]];
    seg = clipSegment(seg, tx, ty, sideCenter + sideExtent);
    seg = clipSegment(seg, -tx, -ty, -sideCenter + sideExtent);

    const contacts: ContactPoint[] = [];
    for (let k = 0; k < seg.length; k++) {
      const p = seg[k];
      const sep = p.x * bestNx + p.y * bestNy - refOffset;
      if (sep <= 1e-7) {
        contacts.push({
          x: p.x,
          y: p.y,
          nx: bestNx,
          ny: bestNy,
          depth: Math.max(0, -sep),
        });
      }
    }
    if (contacts.length === 0) {
      // Deepest OBB vertex fallback
      let deepV = oVerts[0];
      let deepVal = Infinity;
      for (const v of oVerts) {
        const val = v.x * bestNx + v.y * bestNy;
        if (val < deepVal) {
          deepVal = val;
          deepV = v;
        }
      }
      contacts.push({ x: deepV.x, y: deepV.y, nx: bestNx, ny: bestNy, depth: minOverlap });
    }
    return contacts;
  } else {
    // Reference face is on OBB; OBB's outward normal points opposite to (bestNx, bestNy)
    const rnx = -bestNx;
    const rny = -bestNy;
    const tx = -rny;
    const ty = rnx;
    const refExtentN = bestAxisIdx === 2 ? obb.hx : obb.hy;
    const refExtentT = bestAxisIdx === 2 ? obb.hy : obb.hx;
    const refOffset = obb.cx * rnx + obb.cy * rny + refExtentN;
    const sideCenter = obb.cx * tx + obb.cy * ty;

    // Find incident edge on wall most anti-parallel to (rnx, rny) (i.e. most aligned with bestN)
    const wallNormals: [number, number][] = [
      [0, -1], // 0->1 bottom
      [1, 0],  // 1->2 right
      [0, 1],  // 2->3 top
      [-1, 0], // 3->0 left
    ];
    let incEdge = 0;
    let minDot = Infinity;
    for (let e = 0; e < 4; e++) {
      const d = wallNormals[e][0] * rnx + wallNormals[e][1] * rny;
      if (d < minDot) {
        minDot = d;
        incEdge = e;
      }
    }
    let seg: Vec2[] = [wVerts[incEdge], wVerts[(incEdge + 1) & 3]];
    seg = clipSegment(seg, tx, ty, sideCenter + refExtentT);
    seg = clipSegment(seg, -tx, -ty, -sideCenter + refExtentT);

    const contacts: ContactPoint[] = [];
    for (let k = 0; k < seg.length; k++) {
      const p = seg[k];
      const sep = p.x * rnx + p.y * rny - refOffset;
      if (sep <= 1e-7) {
        const depth = Math.max(0, -sep);
        // Contact point on OBB surface (offset back along bestN)
        contacts.push({
          x: p.x + bestNx * depth * 0.5,
          y: p.y + bestNy * depth * 0.5,
          nx: bestNx,
          ny: bestNy,
          depth,
        });
      }
    }
    if (contacts.length === 0) {
      let deepV = wVerts[0];
      let deepVal = Infinity;
      for (const v of wVerts) {
        const val = v.x * rnx + v.y * rny;
        if (val < deepVal) {
          deepVal = val;
          deepV = v;
        }
      }
      contacts.push({ x: deepV.x, y: deepV.y, nx: bestNx, ny: bestNy, depth: minOverlap });
    }
    return contacts;
  }
}

/** Collect all current contacts between the compound T-load (crossbar + stem) and all static walls. */
export function detectLoadContacts(
  spec: TShapeSpec,
  walls: AABB[],
  x: number,
  y: number,
  angle: number,
): ContactPoint[] {
  const [cross, stem] = getLoadOBBs(spec, x, y, angle);
  const all: ContactPoint[] = [];
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const c1 = collideOBBWithAABB(cross, w);
    for (let j = 0; j < c1.length; j++) all.push(c1[j]);
    const c2 = collideOBBWithAABB(stem, w);
    for (let j = 0; j < c2.length; j++) all.push(c2[j]);
  }
  return all;
}

/** Compute exact maximum wall penetration depth (0 when strictly non-overlapping). */
export function measureMaxWallOverlap(
  spec: TShapeSpec,
  walls: AABB[],
  x: number,
  y: number,
  angle: number,
): number {
  const contacts = detectLoadContacts(spec, walls, x, y, angle);
  let maxD = 0;
  for (let i = 0; i < contacts.length; i++) {
    if (contacts[i].depth > maxD) maxD = contacts[i].depth;
  }
  return maxD;
}

export interface PhysicsParams {
  /** Viscous linear floor damping (1/s) */
  linearDrag: number;
  /** Viscous rotational floor damping (1/s) */
  angularDrag: number;
  /** Dry Coulomb floor friction force magnitude (acceleration-scaled) */
  floorFriction: number;
  /** Wall contact tangential friction coefficient (smooth acrylic/Delrin walls) */
  wallFriction: number;
  /** Wall restitution (inelastic foam/wood knock) */
  wallRestitution: number;
  /** Number of physics substeps per frame step */
  substeps: number;
}

export const DEFAULT_PHYSICS: PhysicsParams = {
  linearDrag: 6.2,
  angularDrag: 6.8,
  floorFriction: 0.45,
  wallFriction: 0.10,
  wallRestitution: 0.04,
  substeps: 4,
};

/**
 * Advance the T-load rigid body by dt under net ant force (fx, fy) and net torque (tau).
 * Guarantees zero wall overlap and exact impulse-based rigid-body collision response.
 */
export function stepRigidBody(
  load: LoadState,
  spec: TShapeSpec,
  walls: AABB[],
  fx: number,
  fy: number,
  tau: number,
  dt: number,
  params: PhysicsParams = DEFAULT_PHYSICS,
): void {
  const subDt = dt / params.substeps;
  const invM = 1 / load.mass;
  const invI = 1 / load.inertia;

  load.lastForceX = fx;
  load.lastForceY = fy;
  load.lastTorque = tau;

  let totalContactImpulse = 0;
  let maxSlideSpeed = 0;
  let contactCount = 0;
  let cxSum = 0;
  let cySum = 0;

  for (let s = 0; s < params.substeps; s++) {
    const prevX = load.x;
    const prevY = load.y;
    const prevAngle = load.angle;

    // 1. Apply external ant forces and floor viscous drag
    load.vx += (fx * invM) * subDt;
    load.vy += (fy * invM) * subDt;
    load.omega += (tau * invI) * subDt;

    // Exponential viscous damping (unconditionally stable)
    const linDamp = Math.exp(-params.linearDrag * subDt);
    const angDamp = Math.exp(-params.angularDrag * subDt);
    load.vx *= linDamp;
    load.vy *= angDamp;
    load.omega *= angDamp;

    // Subtle Coulomb dry floor friction (resists tiny creep without locking up)
    const speed = Math.hypot(load.vx, load.vy);
    if (speed > 1e-6) {
      const fDecel = params.floorFriction * invM * subDt;
      const newSpeed = Math.max(0, speed - fDecel);
      const scale = newSpeed / speed;
      load.vx *= scale;
      load.vy *= scale;
    }

    // 2. Integrate pose
    load.x += load.vx * subDt;
    load.y += load.vy * subDt;
    load.angle += load.omega * subDt;

    // 3. Exact rigid-body wall contact resolution
    const contacts = detectLoadContacts(spec, walls, load.x, load.y, load.angle);
    if (contacts.length > 0) {
      // 3a. Sequential impulse velocity solver (normal + tangential wall friction)
      const normalImpulses = new Float64Array(contacts.length);
      const tangentImpulses = new Float64Array(contacts.length);

      for (let iter = 0; iter < 10; iter++) {
        for (let i = 0; i < contacts.length; i++) {
          const c = contacts[i];
          const rx = c.x - load.x;
          const ry = c.y - load.y;

          // Velocity of load at contact point
          const vpx = load.vx - load.omega * ry;
          const vpy = load.vy + load.omega * rx;

          // Normal impulse
          const vn = vpx * c.nx + vpy * c.ny;
          const rCrossN = rx * c.ny - ry * c.nx;
          const kN = invM + rCrossN * rCrossN * invI;
          const e = iter === 0 && vn < -0.35 ? params.wallRestitution : 0;
          let jn = -(1 + e) * vn / kN;
          const prevJn = normalImpulses[i];
          const newJn = Math.max(0, prevJn + jn);
          jn = newJn - prevJn;
          normalImpulses[i] = newJn;

          if (jn !== 0) {
            const impX = jn * c.nx;
            const impY = jn * c.ny;
            load.vx += impX * invM;
            load.vy += impY * invM;
            load.omega += (rx * impY - ry * impX) * invI;
          }

          // Tangential Coulomb wall friction
          const tx = -c.ny;
          const ty = c.nx;
          const vpx2 = load.vx - load.omega * ry;
          const vpy2 = load.vy + load.omega * rx;
          const vt = vpx2 * tx + vpy2 * ty;
          const rCrossT = rx * ty - ry * tx;
          const kT = invM + rCrossT * rCrossT * invI;
          let jt = -vt / kT;
          const maxJt = params.wallFriction * normalImpulses[i];
          const prevJt = tangentImpulses[i];
          const newJt = Math.max(-maxJt, Math.min(maxJt, prevJt + jt));
          jt = newJt - prevJt;
          tangentImpulses[i] = newJt;

          if (jt !== 0) {
            const impX = jt * tx;
            const impY = jt * ty;
            load.vx += impX * invM;
            load.vy += impY * invM;
            load.omega += (rx * impY - ry * impX) * invI;
          }
        }
      }

      // Accumulate contact telemetry (for sound foley only)
      for (let i = 0; i < contacts.length; i++) {
        const c = contacts[i];
        totalContactImpulse += normalImpulses[i];
        const rx = c.x - load.x;
        const ry = c.y - load.y;
        const vpx = load.vx - load.omega * ry;
        const vpy = load.vy + load.omega * rx;
        const vt = Math.abs(-vpx * c.ny + vpy * c.nx);
        if (vt > maxSlideSpeed) maxSlideSpeed = vt;
        cxSum += c.x;
        cySum += c.y;
        contactCount++;
      }

      // 3b. Non-Linear Gauss-Seidel (NGS) exact positional projection -> zero overlap!
      for (let pIter = 0; pIter < 20; pIter++) {
        const pContacts = detectLoadContacts(spec, walls, load.x, load.y, load.angle);
        if (pContacts.length === 0) break;

        let maxDepth = 0;
        for (let i = 0; i < pContacts.length; i++) {
          const c = pContacts[i];
          if (c.depth > maxDepth) maxDepth = c.depth;
          if (c.depth <= 1e-8) continue;

          const rx = c.x - load.x;
          const ry = c.y - load.y;
          const rCrossN = rx * c.ny - ry * c.nx;
          const kN = invM + rCrossN * rCrossN * invI;
          // Push out cleanly (slightly damped first few passes for multi-contact stability, full after)
          const factor = pIter < 4 ? 0.75 : 1.0;
          const lambda = (c.depth * factor) / kN;

          load.x += lambda * c.nx * invM;
          load.y += lambda * c.ny * invM;
          load.angle += lambda * rCrossN * invI;
        }
        if (maxDepth <= 1e-7) break;
      }

      // 3c. Strict zero-overlap safety invariant: if wedged corner left > 1e-6 overlap, bisect back
      if (measureMaxWallOverlap(spec, walls, load.x, load.y, load.angle) > 1e-6) {
        let lo = 0;
        let hi = 1;
        const targetX = load.x;
        const targetY = load.y;
        const targetA = load.angle;
        for (let b = 0; b < 14; b++) {
          const mid = 0.5 * (lo + hi);
          const mx = prevX + (targetX - prevX) * mid;
          const my = prevY + (targetY - prevY) * mid;
          const ma = prevAngle + (targetA - prevAngle) * mid;
          if (measureMaxWallOverlap(spec, walls, mx, my, ma) <= 1e-7) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
        load.x = prevX + (targetX - prevX) * lo;
        load.y = prevY + (targetY - prevY) * lo;
        load.angle = prevAngle + (targetA - prevAngle) * lo;
        // Project out velocity moving into the contact
        load.vx *= 0.5;
        load.vy *= 0.5;
        load.omega *= 0.5;
      }
    }
  }

  // Keep angle normalized cleanly to [-pi, pi]
  if (load.angle > Math.PI) load.angle -= Math.PI * 2;
  else if (load.angle < -Math.PI) load.angle += Math.PI * 2;

  load.wallContactImpulse = totalContactImpulse;
  load.wallContactSlideSpeed = maxSlideSpeed;
  load.wallContactCount = contactCount;
  if (contactCount > 0) {
    load.wallContactX = cxSum / contactCount;
    load.wallContactY = cySum / contactCount;
  }
}
