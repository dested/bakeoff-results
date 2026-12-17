/**
 * The load: a rigid T with mass, pulled around by forces and stopped by walls.
 *
 * Nothing here knows what a solution looks like. The body is given forces at grip points,
 * friction under it, and walls. Three things happen in a step:
 *   1. velocities are advanced with mass, floor friction and the ants' grips (implicit, so it is stable);
 *   2. contact impulses stop any corner from closing more than the gap it has left;
 *   3. the move is checked exactly against every wall. If it would overlap, it is shortened to the
 *      moment of touch. The load therefore never overlaps a wall, not even by rounding.
 */
import * as M from './math.ts';
import { CORNERS, GYRATION2, PARTS, WALLS } from './arena.ts';
import type { Rect } from './arena.ts';

export const LOAD = {
  mass: 0.12, // g (foam board)
  weight: 118, // dyn
  floorMu: 0.3, // sliding friction with the floor
  wallMu: 0.12, // sliding friction with a wall
  slipSpeed: 0.04, // cm/s at which floor friction is fully developed
  skin: 0.004, // cm kept between load and wall
};

/** Where the load rests on the floor: friction is shared between these points. */
const FEET: [number, number][] = [];
for (const r of PARTS) {
  const n = Math.round(Math.max(r.x1 - r.x0, r.y1 - r.y0) / 1.0);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    if (r.x1 - r.x0 > r.y1 - r.y0) FEET.push([r.x0 + f * (r.x1 - r.x0), 0]);
    else FEET.push([(r.x0 + r.x1) / 2, r.y0 + f * (r.y1 - r.y0)]);
  }
}

interface Contact {
  rx: number;
  ry: number;
  nx: number;
  ny: number;
  gap: number;
  pn: number;
  pt: number;
}

/** True if a load part at the given pose overlaps an axis-aligned wall (separating-axis test, exact for boxes). */
function overlaps(part: Rect, wall: Rect, x: number, y: number, c: number, s: number): boolean {
  const hx = (part.x1 - part.x0) / 2;
  const hy = (part.y1 - part.y0) / 2;
  const lx = (part.x0 + part.x1) / 2;
  const ly = (part.y0 + part.y1) / 2;
  const wx = (wall.x1 - wall.x0) / 2;
  const wy = (wall.y1 - wall.y0) / 2;
  const dx = (wall.x0 + wall.x1) / 2 - (x + c * lx - s * ly);
  const dy = (wall.y0 + wall.y1) / 2 - (y + s * lx + c * ly);
  const ac = Math.abs(c);
  const as = Math.abs(s);
  if (Math.abs(dx) >= wx + hx * ac + hy * as) return false;
  if (Math.abs(dy) >= wy + hx * as + hy * ac) return false;
  if (Math.abs(dx * c + dy * s) >= hx + wx * ac + wy * as) return false;
  if (Math.abs(dy * c - dx * s) >= hy + wx * as + wy * ac) return false;
  return true;
}

export class Load {
  x = 0;
  y = 0;
  a = 0;
  vx = 0;
  vy = 0;
  va = 0;
  cos = 1;
  sin = 0;

  // Accumulated for the current step: constant force and torque, and velocity-proportional drag (symmetric 3x3).
  private fx = 0;
  private fy = 0;
  private fa = 0;
  private dxx = 0;
  private dxy = 0;
  private dyy = 0;
  private dxa = 0;
  private dya = 0;
  private daa = 0;
  private lift = 0;

  private contacts: Contact[] = [];
  contactCount = 0;
  /** Largest wall impulse in the last step, for the sound of a knock. */
  knock = 0;
  /** How often step 3 had to shorten a move. */
  shortened = 0;

  place(x: number, y: number, a: number) {
    this.x = x;
    this.y = y;
    this.a = a;
    this.cos = M.cos(a);
    this.sin = M.sin(a);
    this.vx = this.vy = this.va = 0;
  }

  static blocked(x: number, y: number, a: number): boolean {
    const c = M.cos(a);
    const s = M.sin(a);
    for (let i = 0; i < WALLS.length; i++) {
      if (overlaps(PARTS[0], WALLS[i], x, y, c, s) || overlaps(PARTS[1], WALLS[i], x, y, c, s)) return true;
    }
    return false;
  }

  begin() {
    this.fx = this.fy = this.fa = 0;
    this.dxx = this.dxy = this.dyy = this.dxa = this.dya = this.daa = 0;
    this.lift = 0;
  }

  /**
   * One ant's grip at offset (rx, ry) from the centre of mass: a force f minus drag * velocity of the grip point.
   */
  grip(rx: number, ry: number, fx: number, fy: number, drag: number) {
    this.fx += fx;
    this.fy += fy;
    this.fa += rx * fy - ry * fx;
    this.addDrag(rx, ry, drag);
  }

  /** An ant holding some of the weight off the floor. */
  raise(force: number) {
    this.lift += force;
  }

  private addDrag(rx: number, ry: number, k: number) {
    this.dxx += k;
    this.dyy += k;
    this.dxa -= k * ry;
    this.dya += k * rx;
    this.daa += k * (rx * rx + ry * ry);
  }

  step(dt: number) {
    // Floor friction, as drag that saturates at mu * N.
    const normal = Math.max(LOAD.weight * 0.12, LOAD.weight - this.lift) / FEET.length;
    for (let i = 0; i < FEET.length; i++) {
      const px = FEET[i][0];
      const py = FEET[i][1];
      const rx = this.cos * px - this.sin * py;
      const ry = this.sin * px + this.cos * py;
      const ux = this.vx - this.va * ry;
      const uy = this.vy + this.va * rx;
      const speed = Math.sqrt(ux * ux + uy * uy);
      this.addDrag(rx, ry, (LOAD.floorMu * normal) / Math.max(speed, LOAD.slipSpeed));
    }

    // (M + dt D) v' = M v + dt f
    const m = LOAD.mass;
    const a = m + dt * this.dxx;
    const b = 0;
    const c = dt * this.dxa;
    const d = m + dt * this.dyy;
    const e = dt * this.dya;
    const f = m * GYRATION2 + dt * this.daa;
    const i00 = d * f - e * e;
    const i01 = c * e - b * f;
    const i02 = b * e - c * d;
    const i11 = a * f - c * c;
    const i12 = b * c - a * e;
    const i22 = a * d - b * b;
    const det = 1 / (a * i00 + b * i01 + c * i02);
    const I00 = i00 * det;
    const I01 = i01 * det;
    const I02 = i02 * det;
    const I11 = i11 * det;
    const I12 = i12 * det;
    const I22 = i22 * det;
    const px = m * this.vx + dt * this.fx;
    const py = m * this.vy + dt * this.fy;
    const pa = m * GYRATION2 * this.va + dt * this.fa;
    let vx = I00 * px + I01 * py + I02 * pa;
    let vy = I01 * px + I11 * py + I12 * pa;
    let va = I02 * px + I12 * py + I22 * pa;

    // Walls.
    this.findContacts();
    const n = this.contactCount;
    for (let it = 0; it < (n ? 24 : 0); it++) {
      for (let k = 0; k < n; k++) {
        const q = this.contacts[k];
        // Normal: do not close more than the gap that is left.
        {
          const ja = q.rx * q.ny - q.ry * q.nx;
          const vn = vx * q.nx + vy * q.ny + va * ja;
          const gap = q.gap - LOAD.skin;
          const want = gap > 0 ? -gap / dt : Math.min(0.3, (-gap * 0.3) / dt);
          const wx = I00 * q.nx + I01 * q.ny + I02 * ja;
          const wy = I01 * q.nx + I11 * q.ny + I12 * ja;
          const wa = I02 * q.nx + I12 * q.ny + I22 * ja;
          const w = q.nx * wx + q.ny * wy + ja * wa;
          const old = q.pn;
          q.pn = Math.max(0, old + (want - vn) / w);
          const p = q.pn - old;
          vx += wx * p;
          vy += wy * p;
          va += wa * p;
        }
        // Friction along the wall.
        {
          const tx = -q.ny;
          const ty = q.nx;
          const ja = q.rx * ty - q.ry * tx;
          const vt = vx * tx + vy * ty + va * ja;
          const wx = I00 * tx + I01 * ty + I02 * ja;
          const wy = I01 * tx + I11 * ty + I12 * ja;
          const wa = I02 * tx + I12 * ty + I22 * ja;
          const w = tx * wx + ty * wy + ja * wa;
          const old = q.pt;
          const max = LOAD.wallMu * q.pn;
          q.pt = Math.max(-max, Math.min(max, old - vt / w));
          const p = q.pt - old;
          vx += wx * p;
          vy += wy * p;
          va += wa * p;
        }
      }
    }
    this.knock = 0;
    for (let k = 0; k < n; k++) this.knock = Math.max(this.knock, this.contacts[k].pn);

    // Move, stopping at the moment of touch if the move would overlap.
    let t = 1;
    if (Load.blocked(this.x + vx * dt, this.y + vy * dt, this.a + va * dt)) {
      this.shortened++;
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        if (Load.blocked(this.x + vx * dt * mid, this.y + vy * dt * mid, this.a + va * dt * mid)) hi = mid;
        else lo = mid;
      }
      t = lo;
    }
    this.x += vx * dt * t;
    this.y += vy * dt * t;
    this.a += va * dt * t;
    this.vx = vx * t;
    this.vy = vy * t;
    this.va = va * t;
    this.cos = M.cos(this.a);
    this.sin = M.sin(this.a);
  }

  private add(rx: number, ry: number, nx: number, ny: number, gap: number) {
    let q = this.contacts[this.contactCount];
    if (!q) {
      q = { rx: 0, ry: 0, nx: 0, ny: 0, gap: 0, pn: 0, pt: 0 };
      this.contacts.push(q);
    }
    this.contactCount++;
    q.rx = rx;
    q.ry = ry;
    q.nx = nx;
    q.ny = ny;
    q.gap = gap;
    q.pn = 0;
    q.pt = 0;
  }

  /** Every load corner near a wall, and every wall corner near the load. Normals point from wall to load. */
  private findContacts() {
    const near = 0.12;
    const { x, y, cos, sin } = this;
    this.contactCount = 0;
    const reach = 5.6; // farthest corner of the load from its centre, plus a margin
    for (let wi = 0; wi < WALLS.length; wi++) {
      const w = WALLS[wi];
      if (x < w.x0 - reach || x > w.x1 + reach || y < w.y0 - reach || y > w.y1 + reach) continue;
      for (let i = 0; i < CORNERS.length; i++) {
        const lx = CORNERS[i][0];
        const ly = CORNERS[i][1];
        const rx = cos * lx - sin * ly;
        const ry = sin * lx + cos * ly;
        const px = x + rx;
        const py = y + ry;
        const dx = px < w.x0 ? px - w.x0 : px > w.x1 ? px - w.x1 : 0;
        const dy = py < w.y0 ? py - w.y0 : py > w.y1 ? py - w.y1 : 0;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0 && d2 < near * near) {
          const d = Math.sqrt(d2);
          this.add(rx, ry, dx / d, dy / d, d);
        }
      }
      for (let i = 0; i < 4; i++) {
        const wx = (i & 1 ? w.x1 : w.x0) - x;
        const wy = (i & 2 ? w.y1 : w.y0) - y;
        const lx = cos * wx + sin * wy;
        const ly = cos * wy - sin * wx;
        for (let k = 0; k < PARTS.length; k++) {
          const p = PARTS[k];
          const dx = lx < p.x0 ? p.x0 - lx : lx > p.x1 ? p.x1 - lx : 0;
          const dy = ly < p.y0 ? p.y0 - ly : ly > p.y1 ? p.y1 - ly : 0;
          const d2 = dx * dx + dy * dy;
          if (d2 > 0 && d2 < near * near) {
            const d = Math.sqrt(d2);
            const qx = lx + dx;
            const qy = ly + dy;
            this.add(cos * qx - sin * qy, sin * qx + cos * qy, (cos * dx - sin * dy) / d, (sin * dx + cos * dy) / d, d);
          }
        }
      }
    }
  }

  /** Smallest and largest x the load reaches, used only to count cleared slits and by the camera. */
  spanX(): [number, number] {
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < CORNERS.length; i++) {
      const px = this.x + this.cos * CORNERS[i][0] - this.sin * CORNERS[i][1];
      if (px < lo) lo = px;
      if (px > hi) hi = px;
    }
    return [lo, hi];
  }
}
