/**
 * The load as a rigid body. Forces come in through `push`; nothing else moves it.
 *
 * Contacts are solved as impulses against the true box shapes. Each step then
 * ends with an exact overlap test; if the step would end inside a wall it is
 * cut short at the last clear pose. The load therefore never overlaps a wall.
 */
import { cos, sin } from './exact.ts';
import { SOLIDS, T_AREA, T_BOXES, T_MOMENT, type Rect } from './room.ts';

const DENSITY = 0.42;
const LOOK = 0.12;        // start solving contacts this far ahead
const SKIN = 0.004;       // resting gap between load and wall
const WALL_GRIP = 0.12;   // friction between load and wall
const ITER = 14;

interface Contact {
  rx: number; ry: number; nx: number; ny: number; gap: number;
  kn: number; kt: number; jn: number; jt: number;
}

const corners = (r: Rect): number[] => [r.x0, r.y0, r.x1, r.y0, r.x1, r.y1, r.x0, r.y1];
const LOAD_POLYS = T_BOXES.map(corners);
const WALL_POLYS = SOLIDS.map(corners);

/** Largest separation over the face normals of `a`; negative for every face means overlap along that set. */
let faceOut = 0;
function faceGap(a: number[], b: number[]): number {
  let best = -Infinity;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) & 3;
    const ax = a[i * 2], ay = a[i * 2 + 1];
    const ex = a[j * 2] - ax, ey = a[j * 2 + 1] - ay;
    const l = Math.sqrt(ex * ex + ey * ey), nx = ey / l, ny = -ex / l;
    let low = Infinity;
    for (let k = 0; k < 4; k++) {
      const d = (b[k * 2] - ax) * nx + (b[k * 2 + 1] - ay) * ny;
      if (d < low) low = d;
    }
    if (low > best) { best = low; faceOut = i; }
  }
  return best;
}

export class Load {
  x = 0; y = 0; a = 0;
  vx = 0; vy = 0; w = 0;
  readonly mass = T_AREA * DENSITY;
  readonly inertia = T_MOMENT * DENSITY;
  /** How hard walls pushed back during the last step (for sound and display). */
  wallPush = 0;
  /** Contact points of the last step in world coordinates: x, y, impulse. */
  touching: number[] = [];

  private fx = 0; private fy = 0; private tq = 0;
  private contacts: Contact[] = [];
  private polys = [new Array<number>(8).fill(0), new Array<number>(8).fill(0)];

  /** Add a force at a world point. This is the only way to move the load. */
  push(px: number, py: number, fx: number, fy: number): void {
    this.fx += fx; this.fy += fy;
    this.tq += (px - this.x) * fy - (py - this.y) * fx;
  }

  private place(x: number, y: number, a: number): void {
    const c = cos(a), s = sin(a);
    for (let b = 0; b < 2; b++) {
      const l = LOAD_POLYS[b], p = this.polys[b];
      for (let k = 0; k < 8; k += 2) {
        p[k] = x + c * l[k] - s * l[k + 1];
        p[k + 1] = y + s * l[k] + c * l[k + 1];
      }
    }
  }

  /** Smallest gap to any wall at a pose. Negative means overlap. Exact for overlap. */
  clearance(x = this.x, y = this.y, a = this.a): number {
    this.place(x, y, a);
    let low = Infinity;
    for (const p of this.polys) for (const q of WALL_POLYS) {
      const g = Math.max(faceGap(p, q), faceGap(q, p));
      if (g < low) low = g;
    }
    return low;
  }

  /**
   * Advance by dt. `dry` is sliding friction with the floor (force units) and
   * `drag` is the viscous part; both act against motion.
   */
  step(dt: number, dry: number, drag: number): void {
    const im = 1 / this.mass, ii = 1 / this.inertia;
    const R2 = this.inertia / this.mass;

    let vx = this.vx + this.fx * im * dt;
    let vy = this.vy + this.fy * im * dt;
    let w = this.w + this.tq * ii * dt;
    this.fx = this.fy = this.tq = 0;

    // Floor friction: drag, then a dry part that can stop the load but never reverse it.
    const k = 1 / (1 + drag * im * dt);
    vx *= k; vy *= k; w *= k;
    const slip = Math.sqrt(vx * vx + vy * vy + w * w * R2);
    const lose = dry * im * dt;
    const keep = slip <= lose ? 0 : (slip - lose) / slip;
    vx *= keep; vy *= keep; w *= keep;

    // Contacts.
    this.place(this.x, this.y, this.a);
    this.contacts.length = 0;
    for (const p of this.polys) for (const q of WALL_POLYS) this.collide(p, q);
    const cs = this.contacts;
    for (let it = 0; it < ITER; it++) for (const c of cs) {
      const tx = -c.ny, ty = c.nx;
      const ux = vx - w * c.ry, uy = vy + w * c.rx;
      // Tangent first, limited by the current normal push.
      let dj = -(ux * tx + uy * ty) * c.kt;
      const lim = WALL_GRIP * c.jn, t0 = c.jt;
      c.jt = Math.max(-lim, Math.min(lim, t0 + dj)); dj = c.jt - t0;
      vx += tx * dj * im; vy += ty * dj * im; w += (c.rx * ty - c.ry * tx) * dj * ii;
      // Normal: may approach only as fast as the gap allows.
      const un = (vx - w * c.ry) * c.nx + (vy + w * c.rx) * c.ny;
      const room = (c.gap - SKIN) / dt;
      let dn = -(un + (room > 0 ? room : room * 0.2)) * c.kn;
      const n0 = c.jn; c.jn = Math.max(0, n0 + dn); dn = c.jn - n0;
      vx += c.nx * dn * im; vy += c.ny * dn * im; w += (c.rx * c.ny - c.ry * c.nx) * dn * ii;
    }
    this.wallPush = 0; this.touching.length = 0;
    for (const c of cs) if (c.jn > 0) {
      this.wallPush += c.jn / dt;
      this.touching.push(this.x + c.rx, this.y + c.ry, c.jn / dt);
    }

    // Move, then verify. Bisect back to the last clear pose if needed.
    let f = 1;
    if (this.clearance(this.x + vx * dt, this.y + vy * dt, this.a + w * dt) < 0) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 12; i++) {
        const m = (lo + hi) / 2;
        if (this.clearance(this.x + vx * dt * m, this.y + vy * dt * m, this.a + w * dt * m) < 0) hi = m; else lo = m;
      }
      f = lo;
    }
    this.x += vx * dt * f; this.y += vy * dt * f; this.a += w * dt * f;
    this.vx = vx * f; this.vy = vy * f; this.w = w * f;
  }

  /** Contact points between one load box and one wall box. */
  private collide(p: number[], q: number[]): void {
    const gp = faceGap(p, q), ip = faceOut;
    if (gp > LOOK) return;
    const gq = faceGap(q, p), iq = faceOut;
    if (gq > LOOK) return;
    const flip = gq > gp + 1e-4;              // reference face on the wall?
    const ref = flip ? q : p, inc = flip ? p : q, i = flip ? iq : ip;
    const j = (i + 1) & 3;
    const ax = ref[i * 2], ay = ref[i * 2 + 1], ex0 = ref[j * 2] - ax, ey0 = ref[j * 2 + 1] - ay;
    const L = Math.sqrt(ex0 * ex0 + ey0 * ey0), ex = ex0 / L, ey = ey0 / L, nx = ey, ny = -ex;
    // Face of the other box that looks most toward us.
    let m = 0, low = Infinity;
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) & 3;
      const fx = inc[n * 2] - inc[k * 2], fy = inc[n * 2 + 1] - inc[k * 2 + 1];
      const d = (fy * nx - fx * ny) / Math.sqrt(fx * fx + fy * fy);
      if (d < low) { low = d; m = k; }
    }
    const n = (m + 1) & 3;
    let x1 = inc[m * 2], y1 = inc[m * 2 + 1], x2 = inc[n * 2], y2 = inc[n * 2 + 1];
    // Clip that face to the width of the reference face.
    let s1 = (x1 - ax) * ex + (y1 - ay) * ey, s2 = (x2 - ax) * ex + (y2 - ay) * ey;
    const cut = (s: number): boolean => {
      const t = (s - s1) / (s2 - s1), cx = x1 + (x2 - x1) * t, cy = y1 + (y2 - y1) * t;
      if (s === 0 ? s1 < 0 : s1 > L) { x1 = cx; y1 = cy; s1 = s; } else { x2 = cx; y2 = cy; s2 = s; }
      return true;
    };
    if ((s1 < 0 && s2 < 0) || (s1 > L && s2 > L)) {
      // Corner against corner: keep the nearer end as the contact.
      const use2 = s1 < 0 ? s2 > s1 : s2 < s1;
      this.add(use2 ? x2 : x1, use2 ? y2 : y1, ax, ay, nx, ny, flip);
      return;
    }
    if (s1 < 0 || s2 < 0) cut(0);
    if (s1 > L || s2 > L) cut(L);
    this.add(x1, y1, ax, ay, nx, ny, flip);
    if (Math.abs(s1 - s2) > 1e-3) this.add(x2, y2, ax, ay, nx, ny, flip);
  }

  private add(px: number, py: number, ax: number, ay: number, nx: number, ny: number, flip: boolean): void {
    const gap = (px - ax) * nx + (py - ay) * ny;
    if (gap > LOOK) return;
    // Normal always points from the wall into the load.
    const sx = flip ? nx : -nx, sy = flip ? ny : -ny;
    const rx = px - this.x, ry = py - this.y;
    const im = 1 / this.mass, ii = 1 / this.inertia;
    const cn = rx * sy - ry * sx, ct = rx * sx + ry * sy;
    this.contacts.push({
      rx, ry, nx: sx, ny: sy, gap,
      kn: 1 / (im + cn * cn * ii), kt: 1 / (im + ct * ct * ii), jn: 0, jt: 0,
    });
  }
}
