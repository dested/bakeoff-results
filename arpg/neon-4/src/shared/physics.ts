import type { ZoneId } from './types';
import { BOX_OBSTACLES, CIRCLE_OBSTACLES, TOWN_BOUNDS, WORLD_BOUNDS } from './world';

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist2(x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  return dx * dx + dz * dz;
}

export function dist(x1: number, z1: number, x2: number, z2: number): number {
  return Math.hypot(x2 - x1, z2 - z1);
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function angleDiff(a: number, b: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function isInsideTown(x: number, z: number): boolean {
  return (
    x >= TOWN_BOUNDS.minX &&
    x <= TOWN_BOUNDS.maxX &&
    z >= TOWN_BOUNDS.minZ &&
    z <= TOWN_BOUNDS.maxZ
  );
}

export function getZoneAt(x: number, z: number): ZoneId {
  if (isInsideTown(x, z)) return 'town';
  if (z >= -14) return 'barrow';
  if (z >= -76) return 'ossuary';
  if (z >= -130) return 'bastion';
  return 'sanctum';
}

export function resolveObstacles(
  x: number,
  z: number,
  radius: number,
  allowTown: boolean = true
): { x: number; z: number; hitWall: boolean } {
  let rx = clamp(x, WORLD_BOUNDS.minX + radius, WORLD_BOUNDS.maxX - radius);
  let rz = clamp(z, WORLD_BOUNDS.minZ + radius, WORLD_BOUNDS.maxZ - radius);
  let hitWall = rx !== x || rz !== z;

  // Monsters cannot enter Lanternhold Sanctuary!
  if (!allowTown && rx > TOWN_BOUNDS.minX - radius && rx < TOWN_BOUNDS.maxX + radius && rz > TOWN_BOUNDS.minZ - radius) {
    rz = TOWN_BOUNDS.minZ - radius - 0.1;
    hitWall = true;
  }

  // Two passes for smooth corner sliding
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < BOX_OBSTACLES.length; i++) {
      const b = BOX_OBSTACLES[i];
      const closestX = clamp(rx, b.x - b.hw, b.x + b.hw);
      const closestZ = clamp(rz, b.z - b.hd, b.z + b.hd);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        hitWall = true;
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const overlap = radius - d;
          rx += (dx / d) * overlap;
          rz += (dz / d) * overlap;
        } else {
          // Inside box: push out along nearest edge
          const penLeft = Math.abs(rx - (b.x - b.hw));
          const penRight = Math.abs(b.x + b.hw - rx);
          const penTop = Math.abs(rz - (b.z - b.hd));
          const penBottom = Math.abs(b.z + b.hd - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = b.x - b.hw - radius;
          else if (minPen === penRight) rx = b.x + b.hw + radius;
          else if (minPen === penTop) rz = b.z - b.hd - radius;
          else rz = b.z + b.hd + radius;
        }
      }
    }

    for (let i = 0; i < CIRCLE_OBSTACLES.length; i++) {
      const c = CIRCLE_OBSTACLES[i];
      const dx = rx - c.x;
      const dz = rz - c.z;
      const minD = radius + c.r;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        hitWall = true;
        const d = Math.sqrt(dSq) || 0.001;
        const overlap = minD - d;
        rx += (dx / d) * overlap;
        rz += (dz / d) * overlap;
      }
    }
  }

  rx = clamp(rx, WORLD_BOUNDS.minX + radius, WORLD_BOUNDS.maxX - radius);
  rz = clamp(rz, WORLD_BOUNDS.minZ + radius, WORLD_BOUNDS.maxZ - radius);
  return { x: rx, z: rz, hitWall };
}

/**
 * Shared deterministic movement integrator used identically by both
 * server authority and client-side prediction/reconciliation.
 */
export function stepMovement(
  x: number,
  z: number,
  dx: number,
  dz: number,
  speed: number,
  dt: number,
  radius: number = 0.65,
  allowTown: boolean = true
): { x: number; z: number; moved: boolean } {
  const len = Math.hypot(dx, dz);
  if (len < 1e-4 || speed <= 0 || dt <= 0) {
    return { x, z, moved: false };
  }
  const ndx = len > 1 ? dx / len : dx;
  const ndz = len > 1 ? dz / len : dz;
  const nx = x + ndx * speed * dt;
  const nz = z + ndz * speed * dt;
  const res = resolveObstacles(nx, nz, radius, allowTown);
  return { x: res.x, z: res.z, moved: true };
}

/**
 * Checks if a segment (x1,z1)->(x2,z2) intersects any solid wall/cliff (ignores low lava_chasm for blink/projectiles).
 */
export function raycastClear(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  ignoreLava: boolean = true
): { clear: boolean; hitX: number; hitZ: number } {
  const steps = Math.max(4, Math.ceil(dist(x1, z1, x2, z2) * 1.6));
  let prevX = x1;
  let prevZ = z1;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const px = x1 + (x2 - x1) * t;
    const pz = z1 + (z2 - z1) * t;
    for (let i = 0; i < BOX_OBSTACLES.length; i++) {
      const b = BOX_OBSTACLES[i];
      if (ignoreLava && b.kind === 'lava_chasm') continue;
      if (px >= b.x - b.hw - 0.35 && px <= b.x + b.hw + 0.35 && pz >= b.z - b.hd - 0.35 && pz <= b.z + b.hd + 0.35) {
        return { clear: false, hitX: prevX, hitZ: prevZ };
      }
    }
    prevX = px;
    prevZ = pz;
  }
  return { clear: true, hitX: x2, hitZ: z2 };
}

export function pointBlocked(x: number, z: number, radius: number = 0.65): boolean {
  if (x < WORLD_BOUNDS.minX + radius || x > WORLD_BOUNDS.maxX - radius || z < WORLD_BOUNDS.minZ + radius || z > WORLD_BOUNDS.maxZ - radius) {
    return true;
  }
  for (let i = 0; i < BOX_OBSTACLES.length; i++) {
    const b = BOX_OBSTACLES[i];
    if (x >= b.x - b.hw - radius && x <= b.x + b.hw + radius && z >= b.z - b.hd - radius && z <= b.z + b.hd + radius) {
      return true;
    }
  }
  for (let i = 0; i < CIRCLE_OBSTACLES.length; i++) {
    const c = CIRCLE_OBSTACLES[i];
    if (dist2(x, z, c.x, c.z) < (c.r + radius) * (c.r + radius)) return true;
  }
  return false;
}
