// The physics. A solid steel ball (position, velocity, spin, all in 3D) against exact
// geometry: lines, true arcs, cylinders, swept ramps and rotating flippers.
//
// 1 kHz fixed step with continuous collision: inside each step the ball is moved to the
// exact time of the next contact (Newton on the distance function), the contact is
// resolved, and the rest of the step continues from there. Nothing tunnels.
import { atan2, cos, sin, DEG, Rng } from './math';
import {
  ACT_BUMPER, ACT_DROP, ACT_GATE, ACT_SLING, ACT_TARGET, ARC, BALL_R, CYL, FLIP, GLASS_Z, LINE, RAMP, SLAB,
  rampHalfWidth, rampSlope, rampZ, type Collider, type Layout,
} from './layout';
import type { GateSpec, KickerSpec, MagnetSpec } from './spec';

export const DT = 0.001;
const R = BALL_R;
const EPS = 0.02;
const BIG = 1e9;
const CELL = 20;
const REACH = R + 10;
const G = 9810;
export const MAX_BALLS = 8;
const FLIP_I = 8000; // flipper inertia in ball-masses · mm²
const SLIP_STOP = 22; // below this approach speed (mm/s) contacts don't bounce

export const enum BallState { None = 0, Free = 1, Held = 2 }

export interface Ball {
  id: number; state: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  wx: number; wy: number; wz: number;
  /** Orientation quaternion, only for rendering. */
  qx: number; qy: number; qz: number; qw: number;
  hold: number; holdEl: number; noGrab: number;
  ramp: number; rampS: number; rampOff: number;
  stillX: number; stillY: number; stillT: number;
  age: number;
}

/** Called for everything that happens. `what`: main 0.., see WorldEvent. */
export const enum Ev { Hit = 0, Enter = 1, Exit = 2, Out = 3, Drop = 4, Complete = 5, Drain = 6, Escape = 7, Bounce = 8, BallBall = 9, Rescue = 10 }
export type WorldListener = (ev: Ev, el: number, part: number, ball: Ball, speed: number) => void;

function newBall(): Ball {
  return { id: 0, state: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, qx: 0, qy: 0, qz: 0, qw: 1, hold: 0, holdEl: -1, noGrab: -1, ramp: -1, rampS: 0, rampOff: 0, stillX: 0, stillY: 0, stillT: 0, age: 0 };
}
const BALL_KEYS = Object.keys(newBall()) as (keyof Ball)[];

export class World {
  readonly L: Layout;
  rng: Rng;
  tick = 0;
  balls: Ball[] = [];
  /** Flipper state: angle, angular velocity. */
  fa: Float64Array; fw: Float64Array;
  fOn = new Uint8Array(8);
  /** Collider enabled flags (drop targets, gates opened by rules). */
  on: Uint8Array;
  /** Per-sensor state. Spinner: angle, speed. Rollover: occupied. Magnet: off-tick. */
  s0: Float64Array; s1: Float64Array;
  /** Pending: drop-target falls and bank resets. */
  dropT: Float64Array;
  cool: Float64Array;
  nudgeX = 0; nudgeY = 0; // table acceleration felt by the balls
  flippersDead = false;
  escaped = 0; rescues = 0;
  nextId = 1;
  listen: WorldListener = () => {};
  readonly gy: number; readonly gz: number;
  private cells: Int32Array[]; private scells: Int32Array[]; private gw: number; private gh: number;
  private accel: number;
  private C: Collider[];
  // scratch results of dist()
  private D = 0; private nx = 0; private ny = 0; private nz = 0;
  private cIdx = new Int32Array(64); private cD = new Float64Array(64);
  private cnx = new Float64Array(64); private cny = new Float64Array(64); private cnz = new Float64Array(64); private nC = 0;
  private hitV = 0;
  private fBase: Float64Array; private fT0: Float64Array;
  readonly kickers: number[] = [];

  constructor(L: Layout, seed: number | string) {
    this.L = L; this.C = L.colliders;
    this.rng = new Rng(seed);
    const th = L.slope * DEG, g = G * (L.spec.physics?.gravity ?? 1);
    this.gy = g * sin(th); this.gz = g * cos(th);
    const nf = L.flippers.length;
    this.fa = new Float64Array(nf); this.fw = new Float64Array(nf); this.fBase = new Float64Array(nf); this.fT0 = new Float64Array(nf);
    this.accel = 3000 * (L.spec.physics?.flipperPower ?? 1);
    this.on = new Uint8Array(this.C.length);
    this.dropT = new Float64Array(this.C.length); this.cool = new Float64Array(this.C.length);
    this.s0 = new Float64Array(L.sensors.length); this.s1 = new Float64Array(L.sensors.length);
    L.sensors.forEach((s, i) => { if (s.kind === 'kicker') this.kickers.push(i); });
    for (let i = 0; i < MAX_BALLS; i++) this.balls.push(newBall());
    // broadphase
    this.gw = Math.ceil(L.W / CELL) + 2; this.gh = Math.ceil(L.H / CELL) + 2;
    const cells: number[][] = [], sc: number[][] = [];
    for (let i = 0; i < this.gw * this.gh; i++) { cells.push([]); sc.push([]); }
    const put = (into: number[][], i: number, x0: number, y0: number, x1: number, y1: number) => {
      const a = this.cx(x0), b = this.cx(x1), c = this.cy(y0), d = this.cy(y1);
      for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) into[y * this.gw + x].push(i);
    };
    this.C.forEach((c, i) => {
      if (c.kind !== ARC) { put(cells, i, c.minX - REACH, c.minY - REACH, c.maxX + REACH, c.maxY + REACH); return; }
      // arcs: only cells the curve actually passes
      const x0 = this.cx(c.minX - REACH), x1 = this.cx(c.maxX + REACH), y0 = this.cy(c.minY - REACH), y1 = this.cy(c.maxY + REACH);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = (x - 0.5) * CELL, py = (y - 0.5) * CELL;
        const d = Math.abs(Math.sqrt((px - c.cx) * (px - c.cx) + (py - c.cy) * (py - c.cy)) - c.R) - c.rad;
        if (d < REACH + CELL * 0.75 || c.side === 1) cells[y * this.gw + x].push(i);
      }
    });
    L.sensors.forEach((s, i) => put(sc, i, s.x - s.r - 22, s.y - s.r - 22, s.x + s.r + 22, s.y + s.r + 22));
    this.cells = cells.map((a) => Int32Array.from(a)); this.scells = sc.map((a) => Int32Array.from(a));
    this.reset();
  }

  private cx(x: number) { const c = Math.floor(x / CELL) + 1; return c < 0 ? 0 : c >= this.gw ? this.gw - 1 : c; }
  private cy(y: number) { const c = Math.floor(y / CELL) + 1; return c < 0 ? 0 : c >= this.gh ? this.gh - 1 : c; }

  reset() {
    this.tick = 0; this.nextId = 1; this.escaped = 0; this.rescues = 0; this.nudgeX = this.nudgeY = 0; this.flippersDead = false;
    for (const b of this.balls) Object.assign(b, newBall());
    this.L.flippers.forEach((f, i) => { this.fa[i] = f.rest; this.fw[i] = 0; this.fOn[i] = 0; });
    this.C.forEach((c, i) => { this.on[i] = c.on ? 1 : 0; this.dropT[i] = 0; this.cool[i] = 0; });
    this.s0.fill(0); this.s1.fill(0);
  }

  // ------------------------------------------------------------ snapshots (the autopilot thinks ahead with these)
  snapSize() { return 12 + MAX_BALLS * BALL_KEYS.length + this.fa.length * 3 + this.on.length * 3 + this.s0.length * 2; }
  save(a: Float64Array, o: number): number {
    a[o++] = this.tick; a[o++] = this.nextId; a[o++] = this.escaped; a[o++] = this.rescues; a[o++] = this.nudgeX; a[o++] = this.nudgeY; a[o++] = this.flippersDead ? 1 : 0;
    for (let i = 0; i < 4; i++) a[o++] = this.rng.s[i];
    for (const b of this.balls) for (const k of BALL_KEYS) a[o++] = b[k];
    a.set(this.fa, o); o += this.fa.length; a.set(this.fw, o); o += this.fw.length;
    for (let i = 0; i < this.fa.length; i++) a[o++] = this.fOn[i];
    a.set(this.on, o); o += this.on.length; a.set(this.dropT, o); o += this.dropT.length; a.set(this.cool, o); o += this.cool.length;
    a.set(this.s0, o); o += this.s0.length; a.set(this.s1, o); o += this.s1.length;
    return o;
  }
  load(a: Float64Array, o: number): number {
    this.tick = a[o++]; this.nextId = a[o++]; this.escaped = a[o++]; this.rescues = a[o++]; this.nudgeX = a[o++]; this.nudgeY = a[o++]; this.flippersDead = a[o++] > 0;
    for (let i = 0; i < 4; i++) this.rng.s[i] = a[o++];
    for (const b of this.balls) for (const k of BALL_KEYS) b[k] = a[o++];
    for (let i = 0; i < this.fa.length; i++) this.fa[i] = a[o++];
    for (let i = 0; i < this.fa.length; i++) this.fw[i] = a[o++];
    for (let i = 0; i < this.fa.length; i++) this.fOn[i] = a[o++];
    for (let i = 0; i < this.on.length; i++) this.on[i] = a[o++];
    for (let i = 0; i < this.on.length; i++) this.dropT[i] = a[o++];
    for (let i = 0; i < this.on.length; i++) this.cool[i] = a[o++];
    for (let i = 0; i < this.s0.length; i++) this.s0[i] = a[o++];
    for (let i = 0; i < this.s0.length; i++) this.s1[i] = a[o++];
    return o;
  }

  // ------------------------------------------------------------ control
  addBall(x: number, y: number, z = R, vx = 0, vy = 0, vz = 0): Ball | null {
    const b = this.balls.find((q) => q.state === BallState.None);
    if (!b) return null;
    Object.assign(b, newBall(), { id: this.nextId++, state: BallState.Free, x, y, z, vx, vy, vz, stillX: x, stillY: y });
    return b;
  }
  removeBall(b: Ball) { b.state = BallState.None; }
  count() { let n = 0; for (const b of this.balls) if (b.state) n++; return n; }
  setFlipper(button: 'left' | 'right', down: boolean) {
    const F = this.L.flippers;
    for (let i = 0; i < F.length; i++) if (F[i].button === button) this.fOn[i] = down ? 1 : 0;
  }
  /** Release a held ball from a kicker. */
  release(el: number) { for (const b of this.balls) if (b.state === BallState.Held && b.holdEl === el && b.hold < 0) b.hold = 0.001; }
  heldAt(el: number) { for (const b of this.balls) if (b.state === BallState.Held && b.holdEl === el) return true; return false; }
  resetDrops(el: number, delay = 0.05) {
    this.C.forEach((c, i) => { if (c.el === el && c.act === ACT_DROP) this.dropT[i] = -(this.tick + delay / DT); });
  }
  dropsUp(el: number) { let n = 0; this.C.forEach((c, i) => { if (c.el === el && c.act === ACT_DROP && this.on[i] && this.dropT[i] <= 0) n++; }); return n; }
  setEnabled(el: number, v: boolean) { this.C.forEach((c, i) => { if (c.el === el) this.on[i] = v ? 1 : 0; }); }
  magnetOn(el: number, secs: number) { this.L.sensors.forEach((s, i) => { if (s.el === el) this.s0[i] = this.tick + secs / DT; }); }
  inLane(b: Ball) { const l = this.L.lane; return !!l && b.state === BallState.Free && b.x > l.left && b.y > l.plungerY - R - 4 && Math.abs(b.vy) < 60; }

  // ------------------------------------------------------------ geometry
  /** Signed distance from the ball surface to collider c at time t in the step. Result in D, nx, ny, nz. */
  private dist(i: number, x: number, y: number, z: number, t: number): number {
    const c = this.C[i];
    let d = BIG, nx = 0, ny = 0, u = 0;
    switch (c.kind) {
      case LINE: {
        const dx = x - c.ax, dy = y - c.ay;
        u = dx * c.ux + dy * c.uy;
        if (c.side) {
          const p = dx * c.nx + dy * c.ny;
          if (c.side === 2 && p < 0) { this.D = BIG; return BIG; }
          if (u >= 0 && u <= c.len) { d = p; nx = c.nx; ny = c.ny; break; }
          if (c.side === 1 && p < 0) { this.D = BIG; return BIG; }
        }
        const q = u < 0 ? 0 : u > c.len ? c.len : u;
        nx = dx - q * c.ux; ny = dy - q * c.uy;
        d = Math.sqrt(nx * nx + ny * ny);
        if (d > 1e-9) { nx /= d; ny /= d; } else { nx = c.nx; ny = c.ny; }
        u = q / c.len;
        break;
      }
      case ARC: {
        const dx = x - c.cx, dy = y - c.cy, rho = Math.sqrt(dx * dx + dy * dy);
        if (rho > 1e-6 && dx * c.mx + dy * c.my >= c.cosHalf * rho) {
          const inside = rho < c.R;
          d = inside || c.side === 1 ? c.R - rho : rho - c.R;
          const k = inside || c.side === 1 ? -1 / rho : 1 / rho;
          nx = dx * k; ny = dy * k;
          if (c.z0a !== c.z0b || c.z1a !== c.z1b) { let a = atan2(dy, dx) - c.a0; if (a > 3.141592653589793) a -= 6.283185307179586; else if (a < -3.141592653589793) a += 6.283185307179586; u = a / c.da; u = u < 0 ? 0 : u > 1 ? 1 : u; }
        } else {
          if (c.side === 1) { this.D = BIG; return BIG; }
          const e1 = x - c.ax, e2 = y - c.ay, e3 = x - c.bx, e4 = y - c.by, d1 = e1 * e1 + e2 * e2, d2 = e3 * e3 + e4 * e4;
          if (d1 < d2) { nx = x - c.ax; ny = y - c.ay; d = Math.sqrt(d1); u = 0; } else { nx = x - c.bx; ny = y - c.by; d = Math.sqrt(d2); u = 1; }
          if (d > 1e-9) { nx /= d; ny /= d; } else nx = 1;
        }
        break;
      }
      case CYL: {
        nx = x - c.cx; ny = y - c.cy; d = Math.sqrt(nx * nx + ny * ny);
        if (d > 1e-9) { nx /= d; ny /= d; } else nx = 1;
        d -= c.R;
        break;
      }
      case RAMP: {
        const g = c.ramp!; let s: number, lat: number, gx: number, gy: number, stretch = 1;
        if (c.R === 0) {
          const dx = x - c.ax, dy = y - c.ay;
          s = dx * c.ux + dy * c.uy;
          if (s < 0 || s > c.len) { this.D = BIG; return BIG; }
          lat = dx * -c.uy + dy * c.ux; gx = c.ux; gy = c.uy;
        } else {
          const dx = x - c.cx, dy = y - c.cy, rho = Math.sqrt(dx * dx + dy * dy);
          if (rho < 1 || dx * c.mx + dy * c.my < c.cosHalf * rho) { this.D = BIG; return BIG; }
          let a = atan2(dy, dx) - c.a0; if (a > 3.141592653589793) a -= 6.283185307179586; else if (a < -3.141592653589793) a += 6.283185307179586;
          const k = c.da > 0 ? 1 : -1;
          s = a * k * c.R; s = s < 0 ? 0 : s > c.len ? c.len : s;
          lat = rho - c.R; gx = (-dy / rho) * k; gy = (dx / rho) * k; stretch = c.R / rho;
        }
        s += c.s0;
        const hw = rampHalfWidth(g, s);
        if (lat > hw || lat < -hw) { this.D = BIG; return BIG; }
        const h = rampZ(g, s), m = rampSlope(g, s) * stretch, inv = 1 / Math.sqrt(1 + m * m);
        let dd = (z - h) * inv;
        const up = dd >= 0 ? 1 : -1;
        dd = dd * up - R;
        if (up < 0 && h < 31) { this.D = BIG; return BIG; }
        this.D = dd; this.nx = -gx * m * inv * up; this.ny = -gy * m * inv * up; this.nz = inv * up;
        this.rampHit = s;
        return dd;
      }
      case SLAB: {
        const dz = z - c.z1a;
        if (dz < 0 || dz > R + 12) { this.D = BIG; return BIG; }
        const P = c.poly!; let inside = false;
        for (let a = 0, b = P.length - 1; a < P.length; b = a++) {
          if (P[a][1] > y !== P[b][1] > y && x < ((P[b][0] - P[a][0]) * (y - P[a][1])) / (P[b][1] - P[a][1]) + P[a][0]) inside = !inside;
        }
        if (!inside) { this.D = BIG; return BIG; }
        this.D = dz - R; this.nx = 0; this.ny = 0; this.nz = 1;
        return this.D;
      }
      case FLIP: {
        const k = c.flip, f = this.L.flippers[k];
        const a = this.angleAt(k, t), ca = cos(a), sa = sin(a);
        const dx = x - f.x, dy = y - f.y;
        // local frame: +X along the bat
        const px = dx * ca + dy * sa, py = -dx * sa + dy * ca;
        const b = (f.rb - f.rt) / f.L, w = Math.sqrt(1 - b * b), ay = py < 0 ? -py : py;
        const proj = -b * ay + w * px; // along the tangent line
        let lx: number, ly: number;
        if (proj < 0) { d = Math.sqrt(px * px + py * py); lx = px / (d || 1); ly = py / (d || 1); d -= f.rb; }
        else if (proj > w * f.L) { const qx = px - f.L; d = Math.sqrt(qx * qx + py * py); lx = qx / (d || 1); ly = py / (d || 1); d -= f.rt; }
        else { d = ay * w + px * b - f.rb; lx = b; ly = py < 0 ? -w : w; }
        nx = lx * ca - ly * sa; ny = lx * sa + ly * ca;
        break;
      }
    }
    d -= c.rad;
    const zt = c.z1a + (c.z1b - c.z1a) * u, zb = c.z0a + (c.z0b - c.z0a) * u;
    if (z > zt || z < zb) {
      const dz = z > zt ? z - zt : zb - z, sg = z > zt ? 1 : -1;
      if (d > 0) { const h = Math.sqrt(d * d + dz * dz); nx *= d / h; ny *= d / h; this.nz = (sg * dz) / h; d = h; }
      else { nx = 0; ny = 0; this.nz = sg; d = dz; }
    } else this.nz = 0;
    this.D = d - R; this.nx = nx; this.ny = ny;
    return this.D;
  }
  private rampHit = 0;

  private angleAt(k: number, t: number): number {
    const f = this.L.flippers[k];
    const a = this.fBase[k] + this.fw[k] * (t - this.fT0[k]);
    const lo = Math.min(f.rest, f.up), hi = Math.max(f.rest, f.up);
    return a < lo ? lo : a > hi ? hi : a;
  }

  // ------------------------------------------------------------ contact response
  /** One contact impulse: restitution, Coulomb friction with spin, and the flipper's own inertia. Returns approach speed. */
  private resolve(b: Ball, i: number, nx: number, ny: number, nz: number, t: number): number {
    let vfx = 0, vfy = 0, k = -1, crx = 0, cry = 0, e = 0.28, fall = 0, mu = 0.19, stop = SLIP_STOP;
    if (i >= 0) {
      const c = this.C[i]; e = c.e; fall = c.fall; mu = c.mu;
      if (c.kind === FLIP) {
        k = c.flip; const f = this.L.flippers[k];
        crx = b.x - nx * R - f.x; cry = b.y - ny * R - f.y;
        const w = this.flipW(k, t);
        vfx = -w * cry; vfy = w * crx;
      }
      if (c.kind === RAMP || c.kind === SLAB) stop = 120;
    } else stop = 150;
    let rx = b.vx - R * (b.wy * nz - b.wz * ny) - vfx;
    let ry = b.vy - R * (b.wz * nx - b.wx * nz) - vfy;
    let rz = b.vz - R * (b.wx * ny - b.wy * nx);
    const vn = rx * nx + ry * ny + rz * nz;
    if (vn >= -0.02) return 0;
    const bounce = -vn > stop ? e / (1 + (fall * -vn) / 1000) : 0;
    let K = 1, arm = 0, free = false;
    if (k >= 0) {
      arm = crx * ny - cry * nx; // torque arm
      const f = this.L.flippers[k], a = this.angleAt(k, t);
      const push = -arm; // direction the impulse turns the flipper
      const atUp = Math.abs(a - f.up) < 1e-6, atRest = Math.abs(a - f.rest) < 1e-6;
      const toUp = push * f.dir > 0;
      free = !((atUp && toUp) || (atRest && !toUp));
      if (free) K += (arm * arm) / FLIP_I;
    }
    const j = (-(1 + bounce) * vn) / K;
    b.vx += j * nx; b.vy += j * ny; b.vz += j * nz;
    if (free) this.kickFlipper(k, t, (-arm * j) / FLIP_I);
    rx -= vn * nx; ry -= vn * ny; rz -= vn * nz;
    const vt = Math.sqrt(rx * rx + ry * ry + rz * rz);
    if (vt > 1e-6) {
      const jt = Math.min(mu * j, vt / 3.5) / vt;
      const fx = -jt * rx, fy = -jt * ry, fz = -jt * rz;
      // The ball's contact with an upright rubber is never a perfect grip vertically: damp the climb.
      const climb = nz < 0.3 && nz > -0.3 ? 0.2 : 1;
      b.vx += fx; b.vy += fy; b.vz += fz * climb;
      const q = -2.5 / R; // Δω = (−r n × J) / I
      b.wx += q * (ny * fz - nz * fy); b.wy += q * (nz * fx - nx * fz); b.wz += q * (nx * fy - ny * fx);
    }
    return -vn;
  }
  private flipW(k: number, t: number): number {
    const f = this.L.flippers[k], w = this.fw[k]; if (w === 0) return 0;
    const a = this.fBase[k] + w * (t - this.fT0[k]);
    const lo = Math.min(f.rest, f.up), hi = Math.max(f.rest, f.up);
    return (w > 0 && a >= hi) || (w < 0 && a <= lo) ? 0 : w;
  }
  private kickFlipper(k: number, t: number, dw: number) {
    this.fBase[k] = this.angleAt(k, t); const w = this.flipW(k, t); this.fT0[k] = t; this.fw[k] = w + dw;
  }

  // ------------------------------------------------------------ step
  step() {
    this.tick++;
    const F = this.L.flippers;
    for (let k = 0; k < F.length; k++) {
      const f = F[k], on = this.fOn[k] && !this.flippersDead;
      // Coil: strong, fading a little with speed (back-EMF). Return: spring.
      let acc: number;
      if (on) { const w = this.fw[k] * f.dir; acc = f.dir * this.accel * (w > 0 ? Math.max(0.15, 1 - w / 95) : 1); }
      else acc = -f.dir * 750;
      const a = this.fa[k], atStop = on ? a === f.up : a === f.rest;
      if (!(atStop && Math.abs(this.fw[k]) < 1e-9)) this.fw[k] += acc * DT;
      if ((a === f.up && this.fw[k] * f.dir > 0) || (a === f.rest && this.fw[k] * f.dir < 0)) this.fw[k] = 0;
      this.fBase[k] = a; this.fT0[k] = 0;
    }
    for (const b of this.balls) {
      if (b.state === BallState.Free) this.stepBall(b);
      else if (b.state === BallState.Held) this.stepHeld(b);
    }
    for (let k = 0; k < F.length; k++) {
      const f = F[k], raw = this.fBase[k] + this.fw[k] * (DT - this.fT0[k]);
      const lo = Math.min(f.rest, f.up), hi = Math.max(f.rest, f.up);
      if (raw <= lo || raw >= hi) { const w = this.fw[k]; this.fa[k] = raw <= lo ? lo : hi; this.fw[k] = Math.abs(w) > 8 ? -w * 0.12 : 0; }
      else this.fa[k] = raw;
    }
    this.ballBall();
    this.sensors();
    this.nudgeX *= 0.965; this.nudgeY *= 0.965;
  }

  private stepBall(b: Ball) {
    b.age++;
    b.vx += this.nudgeX * DT;
    b.vy += (this.gy + this.nudgeY) * DT;
    b.vz -= this.gz * DT;
    // air drag and rolling resistance
    b.vx *= 0.99996; b.vy *= 0.99996; b.wx *= 0.99994; b.wy *= 0.99994; b.wz *= 0.9988;
    const cell = this.cells[this.cy(b.y) * this.gw + this.cx(b.x)], n = cell.length;
    let rem = DT, t = 0;
    b.rampOff++;
    for (let it = 0; it < 12; it++) {
      const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
      // contacts right now
      this.nC = 0;
      for (let q = 0; q < n; q++) {
        const i = cell[q]; if (!this.on[i]) continue;
        const d = this.dist(i, b.x, b.y, b.z, t);
        if (d < 4 && this.C[i].kind === RAMP && this.nz > 0) { b.ramp = this.C[i].el; this.trackRamp(b, this.rampHit); }
        if (d <= EPS) this.addContact(i, d);
      }
      if (b.z - R <= EPS) { this.D = b.z - R; this.nx = 0; this.ny = 0; this.nz = 1; this.addContact(-1, this.D); }
      else if (GLASS_Z - b.z - R <= EPS) { this.D = GLASS_Z - b.z - R; this.nx = 0; this.ny = 0; this.nz = -1; this.addContact(-2, this.D); }
      for (let pass = 0; pass < 6; pass++) {
        let any = false;
        for (let c = 0; c < this.nC; c++) {
          const v = this.resolve(b, this.cIdx[c], this.cnx[c], this.cny[c], this.cnz[c], t);
          if (v > 0.05) { any = true; if (v > 28) this.impact(b, this.cIdx[c], v, this.cnx[c], this.cny[c], this.cnz[c]); }
        }
        if (!any) break;
      }
      for (let c = 0; c < this.nC; c++) {
        const d = this.cD[c];
        if (d < 0) { const p = Math.min(1.2, -d * (d < -0.3 ? 0.8 : 0.5)); b.x += this.cnx[c] * p; b.y += this.cny[c] * p; b.z += this.cnz[c] * p; }
      }
      if (b.state !== BallState.Free) return;
      // time of the next contact
      let tm = rem;
      const reach = Math.max(speed, Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz)) * rem;
      for (let q = 0; q < n; q++) {
        const i = cell[q]; if (!this.on[i] || this.touching(i)) continue;
        const c = this.C[i];
        const d = this.dist(i, b.x, b.y, b.z, t);
        if (d > reach + (c.kind === FLIP ? Math.abs(this.fw[c.flip]) * 95 * rem : 0) + EPS) continue;
        const h = this.toi(b, i, t, rem, d);
        if (h < tm) tm = h;
      }
      if (b.vz < 0 && b.z > R + EPS) { const h = (b.z - R) / -b.vz; if (h < tm) tm = h; }
      b.x += b.vx * tm; b.y += b.vy * tm; b.z += b.vz * tm;
      rem -= tm; t += tm;
      if (rem < 1e-8) break;
    }
    // orientation
    const wx = b.wx * DT * 0.5, wy = b.wy * DT * 0.5, wz = b.wz * DT * 0.5, { qx, qy, qz, qw } = b;
    b.qx += wx * qw + wy * qz - wz * qy; b.qy += wy * qw + wz * qx - wx * qz; b.qz += wz * qw + wx * qy - wy * qx; b.qw += -wx * qx - wy * qy - wz * qz;
    const l = 1 / Math.sqrt(b.qx * b.qx + b.qy * b.qy + b.qz * b.qz + b.qw * b.qw); b.qx *= l; b.qy *= l; b.qz *= l; b.qw *= l;
    const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
    if (sp > 8500) { const k = 8500 / sp; b.vx *= k; b.vy *= k; b.vz *= k; }
    if (b.ramp >= 0 && b.rampOff > 12) { const g = this.L.ramps[b.ramp]; if (g && b.rampS > g.len * 0.85) this.listen(Ev.Exit, b.ramp, 0, b, sp); b.ramp = -1; b.rampS = 0; }
    this.guard(b);
  }

  /** The independent check behind `escaped`: is the ball's centre outside the cabinet? It knows nothing about the colliders. */
  private guard(b: Ball) {
    const { W, H, arch } = this.L;
    let out = !(b.x >= 0 && b.x <= W && b.y >= 0 && b.y <= H && b.z > -2 && b.z < GLASS_Z + R);
    if (!out && b.y < arch) {
      const cx = b.x < arch ? arch : b.x > W - arch ? W - arch : b.x;
      const dx = b.x - cx, dy = b.y - arch;
      out = dx !== 0 && dx * dx + dy * dy > arch * arch;
    }
    if (out) { this.escaped++; this.listen(Ev.Escape, -1, 0, b, 0); b.state = BallState.None; }
  }

  private trackRamp(b: Ball, s: number) {
    const g = this.L.ramps[b.ramp]!;
    if (b.rampOff > 12) { b.rampS = s; if (s < g.len * 0.3) b.rampS = 0; }
    b.rampOff = 0;
    const gate = Math.min(45, g.len * 0.2);
    if (b.rampS < gate && s >= gate) this.listen(Ev.Enter, b.ramp, 0, b, 0);
    if (b.rampS < g.sMade && s >= g.sMade) { b.rampS = s; this.listen(Ev.Hit, b.ramp, 0, b, Math.sqrt(b.vx * b.vx + b.vy * b.vy)); }
    // only count backwards once it has properly rolled back
    if (s > b.rampS || s < b.rampS - 60) b.rampS = s;
  }

  private addContact(i: number, d: number) {
    if (this.nC >= 32) return;
    const c = this.nC++; this.cIdx[c] = i; this.cD[c] = d; this.cnx[c] = this.nx; this.cny[c] = this.ny; this.cnz[c] = this.nz;
  }
  private touching(i: number) { for (let c = 0; c < this.nC; c++) if (this.cIdx[c] === i) return true; return false; }

  private toi(b: Ball, i: number, t0: number, rem: number, d: number): number {
    let t = 0;
    const c = this.C[i];
    for (let k = 0; k < 12; k++) {
      if (d <= EPS * 0.5 && d >= -EPS) return t;
      let vn = b.vx * this.nx + b.vy * this.ny + b.vz * this.nz;
      if (c.kind === FLIP) {
        const f = this.L.flippers[c.flip], w = this.flipW(c.flip, t0 + t);
        if (w !== 0) {
          const rx = b.x + b.vx * t - this.nx * R - f.x, ry = b.y + b.vy * t - this.ny * R - f.y;
          vn -= w * (-ry * this.nx + rx * this.ny);
        }
      }
      if (vn > -1e-3) return d < 0 ? t : BIG;
      t += (d - EPS * 0.25) / -vn;
      if (t < 0) return 0;
      if (t > rem) return BIG;
      d = this.dist(i, b.x + b.vx * t, b.y + b.vy * t, b.z + b.vz * t, t0 + t);
      if (d > 1e8) return BIG;
    }
    return t;
  }

  /** Something was struck hard enough to matter: kicks, switches and sounds. */
  private impact(b: Ball, i: number, v: number, nx: number, ny: number, nz: number) {
    if (i < 0) { if (v > 250) this.listen(Ev.Bounce, -1, i, b, v); return; }
    const c = this.C[i];
    switch (c.act) {
      case ACT_BUMPER:
        if (v > 60 && this.tick > this.cool[i]) {
          this.cool[i] = this.tick + 40;
          this.kick(b, nx, ny, c.kick * (1 + 0.12 * this.rng.tri()), 0.12);
          this.listen(Ev.Hit, c.el, 0, b, v); return;
        }
        break;
      case ACT_SLING: {
        // Only the middle of the band reaches the switch.
        const u = ((b.x - c.ax) * c.ux + (b.y - c.ay) * c.uy) / c.len;
        if (v > 140 && u > 0.1 && u < 0.9 && this.tick > this.cool[i]) {
          this.cool[i] = this.tick + 70;
          this.kick(b, nx, ny, c.kick * (1 + 0.15 * this.rng.tri()), 0.1);
          this.listen(Ev.Hit, c.el, 0, b, v); return;
        }
        break;
      }
      case ACT_TARGET:
        if (v > 90 && this.tick > this.cool[i]) { this.cool[i] = this.tick + 120; this.listen(Ev.Hit, c.el, 0, b, v); return; }
        break;
      case ACT_DROP:
        if (v > 90 && this.dropT[i] === 0) { this.dropT[i] = this.tick + 18; this.listen(Ev.Hit, c.el, c.part, b, v); return; }
        break;
      case ACT_GATE: return;
    }
    if (v > 70 && nz < 0.9) this.listen(Ev.Bounce, c.el, i, b, v);
  }
  private kick(b: Ball, nx: number, ny: number, v: number, spread: number) {
    const a = spread * this.rng.tri(), ca = cos(a), sa = sin(a);
    const dx = nx * ca - ny * sa, dy = nx * sa + ny * ca;
    const vn = b.vx * dx + b.vy * dy; // coil drives the ball up to v, it doesn't stack on top
    const add = Math.max(0, v - Math.max(0, vn) * 0.6);
    b.vx += dx * add; b.vy += dy * add;
  }

  private stepHeld(b: Ball) {
    const si = this.L.sensors.findIndex((s) => s.el === b.holdEl), s = this.L.sensors[si];
    b.age++;
    b.x += (s.x - b.x) * 0.02; b.y += (s.y - b.y) * 0.02; b.z += (2 - b.z) * 0.02;
    b.vx = b.vy = b.vz = 0; b.wx *= 0.98; b.wy *= 0.98; b.wz *= 0.98;
    if (b.hold < 0) return;
    b.hold -= DT;
    if (b.hold > 0) return;
    const k = this.L.els[b.holdEl] as KickerSpec, ej = k.eject;
    const a = (ej.heading + (ej.jitter ?? 1.5) * this.rng.tri()) * DEG, v = ej.speed * (1 + 0.03 * this.rng.tri());
    const from = ej.from;
    b.x = from ? from[0] : s.x; b.y = from ? from[1] : s.y; b.z = from ? from[2] + R + 0.5 : R + 0.01;
    b.vx = sin(a) * v; b.vy = -cos(a) * v; b.vz = ej.lift ?? 0;
    b.wx = b.wy = b.wz = 0;
    b.state = BallState.Free; b.noGrab = b.holdEl; b.stillT = 0; b.stillX = b.x; b.stillY = b.y; b.ramp = -1; b.rampOff = 99;
    this.listen(Ev.Out, b.holdEl, 0, b, v);
  }

  private ballBall() {
    const B = this.balls;
    for (let i = 0; i < B.length; i++) {
      const a = B[i]; if (a.state !== BallState.Free) continue;
      for (let j = i + 1; j < B.length; j++) {
        const b = B[j]; if (b.state !== BallState.Free) continue;
        let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        let d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= 4 * R * R) continue;
        const vx = b.vx - a.vx, vy = b.vy - a.vy, vz = b.vz - a.vz;
        const rv = dx * vx + dy * vy + dz * vz;
        if (rv < 0) {
          // rewind to the moment of touching so the normal is exact
          const A = vx * vx + vy * vy + vz * vz, disc = rv * rv - A * (d2 - 4 * R * R);
          const t = A > 1e-6 ? Math.min(DT, (rv + Math.sqrt(Math.max(0, disc))) / A) : 0;
          const nx0 = dx - vx * t, ny0 = dy - vy * t, nz0 = dz - vz * t, l = Math.sqrt(nx0 * nx0 + ny0 * ny0 + nz0 * nz0) || 1;
          const nx = nx0 / l, ny = ny0 / l, nz = nz0 / l, vn = vx * nx + vy * ny + vz * nz;
          if (vn < 0) {
            const jn = (-(1 + (vn < -30 ? 0.92 : 0)) * vn) / 2;
            a.vx -= jn * nx; a.vy -= jn * ny; a.vz -= jn * nz; b.vx += jn * nx; b.vy += jn * ny; b.vz += jn * nz;
            if (vn < -120) this.listen(Ev.BallBall, -1, 0, a, -vn);
          }
        }
        const d = Math.sqrt(d2) || 1e-6, p = (2 * R - d) * 0.3; dx /= d; dy /= d; dz /= d;
        a.x -= dx * p; a.y -= dy * p; a.z -= dz * p * 0.2; b.x += dx * p; b.y += dy * p; b.z += dz * p * 0.2;
        if (a.z < R) a.z = R; if (b.z < R) b.z = R;
      }
    }
  }

  private sensors() {
    const S = this.L.sensors, L = this.L;
    // drop targets falling / rising
    for (let i = 0; i < this.dropT.length; i++) {
      const q = this.dropT[i]; if (q === 0) continue;
      if (q > 0 && this.on[i] && this.tick >= q) {
        this.on[i] = 0; const c = this.C[i];
        let left = 0; for (let k = 0; k < this.C.length; k++) if (this.C[k].el === c.el && this.C[k].act === ACT_DROP && this.on[k]) left++;
        this.listen(Ev.Drop, c.el, c.part, this.balls[0], 0);
        if (!left) this.listen(Ev.Complete, c.el, 0, this.balls[0], 0);
      } else if (q < 0 && this.tick >= -q) {
        const c = this.C[i]; let clear = true;
        for (const b of this.balls) if (b.state && this.dist(i, b.x, b.y, b.z, 0) < 3) clear = false;
        if (clear) { this.on[i] = 1; this.dropT[i] = 0; } void c;
      }
    }
    for (let i = 0; i < S.length; i++) if (S[i].kind === 'rollover' && this.s0[i] > 0) this.s0[i]--;
      else if (S[i].kind === 'spinner' && this.s1[i] !== 0) {
        // a plate on a wire: friction, a little gravity toward hanging straight
        const a = this.s0[i]; let w = this.s1[i];
        w -= (w * 0.55 + 7 * sin(2 * 3.141592653589793 * a) * 1 + (w > 0 ? 0.8 : -0.8)) * DT;
        const na = a + w * DT;
        if (Math.floor(na * 2) !== Math.floor(a * 2)) this.listen(Ev.Hit, S[i].el, 1, this.balls[0], Math.abs(w) * 100);
        this.s0[i] = na; this.s1[i] = Math.abs(w) < 0.35 && Math.abs(sin(3.141592653589793 * na)) < 0.1 ? 0 : w;
      }
    for (const b of this.balls) {
      if (b.state !== BallState.Free) continue;
      if (b.y > L.drainY && b.x < L.drainRight && b.z < 60) { this.listen(Ev.Drain, -1, 0, b, 0); b.state = BallState.None; continue; }
      const sc = this.scells[this.cy(b.y) * this.gw + this.cx(b.x)];
      for (let q = 0; q < sc.length; q++) {
        const i = sc[q], s = S[i], dx = b.x - s.x, dy = b.y - s.y;
        if (s.kind === 'rollover') {
          if (b.z < R + 8 && dx * dx + dy * dy < s.r * s.r) { if (this.s0[i] <= 0) this.listen(Ev.Hit, s.el, 0, b, Math.sqrt(b.vx * b.vx + b.vy * b.vy)); this.s0[i] = 60; }
        } else if (s.kind === 'spinner') {
          const along = dx * s.hx + dy * s.hy, side = dx * -s.hy + dy * s.hx, va = b.vx * s.hx + b.vy * s.hy;
          if (b.z < R + 8 && Math.abs(side) < s.r) {
            const prev = along - va * DT;
            if (prev < 0 !== along < 0 && Math.abs(va) > 80) {
              // the plate takes a little of the ball's energy
              this.s1[i] = Math.max(-24, Math.min(24, va / 115)); const k = 0.955; b.vx *= k; b.vy *= k;
              this.listen(Ev.Enter, s.el, 0, b, Math.abs(va));
            }
          }
        } else if (s.kind === 'magnet') {
          if (this.s0[i] > this.tick) {
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < s.r && b.z < R + 10) {
              const m = L.els[s.el] as MagnetSpec, f = (m.strength ?? 1) * 26000 * (d / s.r) * (1 - 0.6 * (d / s.r));
              if (d > 0.5) { b.vx -= (dx / d) * f * DT; b.vy -= (dy / d) * f * DT; }
              const k = d < s.r * 0.6 ? 0.985 : 0.995; b.vx *= k; b.vy *= k; b.stillT = 0;
            }
          }
        } else if (s.kind === 'kicker') {
          const d = Math.sqrt(dx * dx + dy * dy);
          if (b.noGrab === s.el) { if (d > s.r + 14) b.noGrab = -1; continue; }
          if (d < s.r && b.z < R + 6) {
            const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy), k = L.els[s.el] as KickerSpec;
            if (d < s.r * 0.8 && sp < (k.maxSpeed ?? 3200) && !this.heldAt(s.el)) {
              b.state = BallState.Held; b.holdEl = s.el; b.hold = k.hold ?? 0.9; this.listen(Ev.Hit, s.el, 0, b, sp);
            } else if (d > 1) { // the dished lip pulls the ball in
              b.vx -= (dx / d) * 6000 * DT; b.vy -= (dy / d) * 6000 * DT;
            }
          }
        }
      }
    }
    // Ball search, as on a real machine: a ball that hasn't moved for a while gets a coil pulse.
    if ((this.tick & 63) === 0) for (const b of this.balls) {
      if (b.state !== BallState.Free) continue;
      const dx = b.x - b.stillX, dy = b.y - b.stillY;
      if (dx * dx + dy * dy > 1600 || this.inLane(b) || this.cradled(b)) { b.stillX = b.x; b.stillY = b.y; b.stillT = 0; continue; }
      b.stillT += 64;
      if (b.stillT >= 3500) {
        const n = Math.floor(b.stillT / 64) % 16;
        if (n === 0) { const a = this.rng.next() * 6.283, v = 300 + this.rng.next() * 700; b.vx += cos(a) * v; b.vy += sin(a) * v - 200; b.vz += 200; }
        if (b.stillT > 14000) { this.rescues++; this.listen(Ev.Rescue, -1, 0, b, 0); b.state = BallState.None; }
      }
    }
  }
  private cradled(b: Ball) {
    for (let k = 0; k < this.L.flippers.length; k++) {
      const f = this.L.flippers[k];
      if (this.fOn[k] && (b.x - f.x) * (b.x - f.x) + (b.y - f.y) * (b.y - f.y) < 110 * 110) return true;
    }
    return false;
  }
  gateHeading(el: number) { return (this.L.els[el] as GateSpec).heading; }
}
