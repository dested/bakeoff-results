// Deterministic pinball physics. 2.5D: balls are solid spheres rolling and sliding on an
// inclined playfield with full angular velocity; ramps are 3D rails. Fixed 1 ms ticks,
// subdivided so that nothing moves more than ~1 mm relative to anything else per sub-step,
// with contacts rewound to the moment of touching.
import { sin as dsin, cos as dcos, hypot } from './dmath.ts';
import { Rng } from './rng.ts';
import {
  BALL_R,
  CELL,
  C_BUMPER,
  C_DROP,
  C_GATE,
  C_SLINGFACE,
  C_TARGET,
  C_WALL,
  insidePolygon,
  type Collider,
  type Compiled,
} from './table.ts';

export const TICK = 0.001; // seconds
const R = BALL_R;
const G = 9810; // mm/s^2
const MU_FLOOR = 0.2;
const ROLL_RES = 0.006;
const FLIPPER_INERTIA = 2.6; // in units of (ball mass * length^2)
const COIL_ACC = 1500; // rad/s^2
const COIL_MAX = 31; // rad/s
const RETURN_ACC = 700;
const RETURN_MAX = 20;
const MAX_SPEED = 6500;

export const FREE = 0;
export const RAIL = 1;
export const HELD = 2;
export const PLUNGER = 3;
export const DEAD = 4;

export interface Ball {
  id: number;
  mode: number;
  x: number;
  y: number;
  z: number; // height above playfield (rails only, plus landing)
  vx: number;
  vy: number;
  wx: number;
  wy: number;
  wz: number;
  rail: number;
  s: number;
  sv: number;
  holder: number; // saucer index while HELD
  holdT: number;
  inside: number; // bit mask of round sensors (rollovers, saucers, kickbacks) the ball is over
  ax: number; // anchor for stuck detection
  ay: number;
  still: number;
  searches: number;
  auto: number; // served by the machine, so the machine launches it
}

export interface FlipperState {
  a: number;
  w: number;
  on: boolean;
}

export type EvKind =
  | 'bumper'
  | 'sling'
  | 'target'
  | 'drop'
  | 'rollover'
  | 'spinner'
  | 'saucer'
  | 'eject'
  | 'sensor'
  | 'kickback'
  | 'rampEnter'
  | 'rampExit'
  | 'rampFail'
  | 'drain'
  | 'escape'
  | 'wall'
  | 'rubber'
  | 'flip'
  | 'unflip'
  | 'flipperHit'
  | 'ballHit'
  | 'plunge'
  | 'ballSearch';

export interface Ev {
  k: EvKind;
  i: number; // element index within its kind
  ball: number;
  v: number; // impact speed, mm/s
  x: number;
  y: number;
}

export class World {
  t: Compiled;
  rng: Rng;
  balls: Ball[] = [];
  flippers: FlipperState[];
  dropDown: Uint8Array;
  spinPhi: Float64Array;
  spinW: Float64Array;
  bumperCool: Float64Array;
  slingCool: Float64Array;
  targetCool: Float64Array;
  saucerCool: Float64Array;
  kickbackOn: boolean[];
  ticks = 0;
  nextBallId = 1;
  escaped = 0;
  events: Ev[] = [];
  quiet = false; // skip cosmetic events (used by look-ahead)
  // tuned from table physics
  gPar: number;
  gPerp: number;
  flipK: number;
  bumpK: number;
  slingK: number;

  constructor(t: Compiled, seed: number) {
    this.t = t;
    this.rng = new Rng(seed);
    this.flippers = t.flippers.map((f) => ({ a: f.rest, w: 0, on: false }));
    this.dropDown = new Uint8Array(t.drops.length);
    this.spinPhi = new Float64Array(t.spinners.length);
    this.spinW = new Float64Array(t.spinners.length);
    this.bumperCool = new Float64Array(t.bumpers.length);
    this.slingCool = new Float64Array(t.slings.length);
    this.targetCool = new Float64Array(t.targets.length);
    this.saucerCool = new Float64Array(t.saucers.length);
    this.kickbackOn = t.kickbacks.map(() => false);
    const p = t.def.physics ?? {};
    const inc = ((p.incline ?? 6.5) * Math.PI) / 180;
    this.gPar = G * dsin(inc);
    this.gPerp = G * dcos(inc);
    this.flipK = p.flipperStrength ?? 1;
    this.bumpK = p.bumperStrength ?? 1;
    this.slingK = p.slingStrength ?? 1;
  }

  clone(): World {
    const w = Object.create(World.prototype) as World;
    Object.assign(w, this);
    w.rng = this.rng.clone();
    w.balls = this.balls.map((b) => ({ ...b }));
    w.flippers = this.flippers.map((f) => ({ ...f }));
    w.dropDown = this.dropDown.slice();
    w.spinPhi = this.spinPhi.slice();
    w.spinW = this.spinW.slice();
    w.bumperCool = this.bumperCool.slice();
    w.slingCool = this.slingCool.slice();
    w.targetCool = this.targetCool.slice();
    w.saucerCool = this.saucerCool.slice();
    w.kickbackOn = this.kickbackOn.slice();
    w.events = [];
    w.quiet = true;
    return w;
  }

  get time(): number {
    return this.ticks * TICK;
  }

  emit(k: EvKind, i: number, ball: number, v: number, x: number, y: number) {
    this.events.push({ k, i, ball, v, x, y });
  }

  addBall(auto = 0): Ball {
    const at = this.t.def.plunger.at;
    const b: Ball = {
      id: this.nextBallId++,
      mode: PLUNGER,
      x: at[0],
      y: at[1],
      z: 0,
      vx: 0,
      vy: 0,
      wx: 0,
      wy: 0,
      wz: 0,
      rail: -1,
      s: 0,
      sv: 0,
      holder: -1,
      holdT: 0,
      inside: 0,
      ax: at[0],
      ay: at[1],
      still: 0,
      searches: 0,
      auto,
    };
    this.balls.push(b);
    return b;
  }

  /** power in 0..1 */
  plunge(power: number): boolean {
    const b = this.balls.find((q) => q.mode === PLUNGER);
    if (!b) return false;
    const p = this.t.def.physics ?? {};
    const min = p.plungerMin ?? 900;
    const max = p.plungerMax ?? 2300;
    const speed = (min + (max - min) * Math.min(1, Math.max(0, power))) * this.rng.range(0.99, 1.01);
    b.mode = FREE;
    b.vy = -speed;
    b.vx = 0;
    b.wx = -speed / R;
    b.ax = b.x;
    b.ay = b.y;
    b.still = 0;
    this.emit('plunge', 0, b.id, speed, b.x, b.y);
    return true;
  }

  setFlipper(button: 'left' | 'right', on: boolean) {
    for (let i = 0; i < this.flippers.length; i++) {
      if (this.t.flippers[i].button !== button) continue;
      const s = this.flippers[i];
      if (s.on === on) continue;
      s.on = on;
      const f = this.t.flippers[i];
      if (!this.quiet) this.emit(on ? 'flip' : 'unflip', i, 0, 0, f.px, f.py);
    }
  }

  releaseSaucer(ball: Ball) {
    const sa = this.t.saucers[ball.holder];
    if (!sa) return;
    const ang = ((sa.eject.angle + this.rng.range(-2.5, 2.5)) * Math.PI) / 180;
    const sp = sa.eject.speed * this.rng.range(0.97, 1.03);
    ball.mode = FREE;
    ball.vx = dcos(ang) * sp;
    ball.vy = dsin(ang) * sp;
    ball.wx = ball.wy = ball.wz = 0;
    ball.z = 0;
    this.saucerCool[ball.holder] = this.time + 0.6;
    this.emit('eject', ball.holder, ball.id, sp, ball.x, ball.y);
    ball.holder = -1;
    ball.still = 0;
  }

  /** advance one 1 ms tick */
  step() {
    this.ticks++;
    const t = this.t;
    const balls = this.balls;
    // how finely do we need to cut this tick?
    let vmax = 0;
    for (const b of balls) {
      if (b.mode !== FREE) continue;
      let v = Math.abs(b.vx) + Math.abs(b.vy);
      for (let i = 0; i < this.flippers.length; i++) {
        const f = t.flippers[i];
        const dx = b.x - f.px;
        const dy = b.y - f.py;
        const reach = f.len + f.r2 + R + 30;
        if (dx * dx + dy * dy < reach * reach) v += f.len * Math.abs(this.flippers[i].on ? COIL_MAX * this.flipK : RETURN_MAX);
      }
      if (v > vmax) vmax = v;
    }
    const n = Math.min(10, Math.max(1, Math.ceil((vmax * TICK) / 1.1)));
    const h = TICK / n;
    for (let k = 0; k < n; k++) {
      this.stepFlippers(h);
      for (const b of balls) if (b.mode === FREE) this.integrate(b, h);
      if (balls.length > 1) this.ballBall();
      for (const b of balls) {
        if (b.mode !== FREE) continue;
        this.collideFlippers(b, h);
        this.collideStatic(b, h);
      }
    }
    for (const b of balls) {
      if (b.mode === FREE) this.afterStep(b);
      else if (b.mode === RAIL) this.stepRail(b);
      else if (b.mode === HELD) {
        b.holdT -= TICK;
        if (b.holdT <= 0) this.releaseSaucer(b);
      }
    }
    if (t.spinners.length) this.stepSpinners();
    for (let i = balls.length - 1; i >= 0; i--) if (balls[i].mode === DEAD) balls.splice(i, 1);
  }

  private stepFlippers(h: number) {
    for (let i = 0; i < this.flippers.length; i++) {
      const s = this.flippers[i];
      const f = this.t.flippers[i];
      const target = s.on ? f.up : f.rest;
      if (s.a === target && s.w === 0) continue;
      const d = s.on ? f.dir : -f.dir;
      s.w += d * (s.on ? COIL_ACC * this.flipK : RETURN_ACC) * h;
      const max = s.on ? COIL_MAX * this.flipK : RETURN_MAX;
      if (s.w * d > max) s.w = d * max;
      s.a += s.w * h;
      if ((s.a - target) * d >= 0) {
        s.a = target;
        s.w = 0;
      }
    }
  }

  private integrate(b: Ball, h: number) {
    b.vy += this.gPar * h;
    // contact point slip against the playfield, removed by friction until the ball rolls
    const ux = b.vx + R * b.wy;
    const uy = b.vy - R * b.wx;
    let jx = -(2 / 7) * ux;
    let jy = -(2 / 7) * uy;
    const lim = MU_FLOOR * this.gPerp * h;
    const jm = Math.sqrt(jx * jx + jy * jy);
    if (jm > lim) {
      jx *= lim / jm;
      jy *= lim / jm;
    }
    b.vx += jx;
    b.vy += jy;
    b.wx += (-2.5 / R) * jy;
    b.wy += (2.5 / R) * jx;
    b.wz *= 1 - 1.5 * h;
    const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (sp > 1e-6) {
      let ns = sp - ROLL_RES * this.gPerp * h * (sp < 30 ? sp / 30 : 1);
      if (ns > MAX_SPEED) ns = MAX_SPEED;
      const k = Math.max(0, ns) / sp;
      b.vx *= k;
      b.vy *= k;
    }
    b.x += b.vx * h;
    b.y += b.vy * h;
  }

  private ballBall() {
    const balls = this.balls;
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.mode !== FREE && a.mode !== PLUNGER && a.mode !== HELD) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.mode !== FREE && b.mode !== PLUNGER && b.mode !== HELD) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const ma = a.mode === FREE ? 1 : 0; // parked balls do not move
        const mb = b.mode === FREE ? 1 : 0;
        const m = ma + mb;
        if (!m) continue;
        const pen = 2 * R - d;
        a.x -= nx * pen * (ma / m);
        a.y -= ny * pen * (ma / m);
        b.x += nx * pen * (mb / m);
        b.y += ny * pen * (mb / m);
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          const imp = (-(1 + 0.92) * vn) / m;
          a.vx -= nx * imp * ma;
          a.vy -= ny * imp * ma;
          b.vx += nx * imp * mb;
          b.vy += ny * imp * mb;
          if (-vn > 120 && !this.quiet) this.emit('ballHit', 0, a.id, -vn, a.x + nx * R, a.y + ny * R);
        }
      }
    }
  }

  private collideFlippers(b: Ball, h: number) {
    for (let i = 0; i < this.flippers.length; i++) {
      const f = this.t.flippers[i];
      const s = this.flippers[i];
      const dx = b.x - f.px;
      const dy = b.y - f.py;
      const reach = f.len + f.r2 + R + 2;
      if (dx * dx + dy * dy > reach * reach) continue;
      const cs = dcos(s.a);
      const sn = dsin(s.a);
      const along = dx * cs + dy * sn;
      const perp = -dx * sn + dy * cs;
      // signed distance to a tapered capsule
      const L = f.len;
      const kb = (f.r1 - f.r2) / L;
      const ka = Math.sqrt(1 - kb * kb);
      const qx = Math.abs(perp);
      const qy = along;
      const k = -kb * qx + ka * qy;
      let dist: number;
      let lx: number; // local normal (perp magnitude, along)
      let ly: number;
      if (k < 0) {
        const l = Math.sqrt(qx * qx + qy * qy) || 1e-9;
        dist = l - f.r1;
        lx = qx / l;
        ly = qy / l;
      } else if (k > ka * L) {
        const l = Math.sqrt(qx * qx + (qy - L) * (qy - L)) || 1e-9;
        dist = l - f.r2;
        lx = qx / l;
        ly = (qy - L) / l;
      } else {
        dist = qx * ka + qy * kb - f.r1;
        lx = ka;
        ly = kb;
      }
      const pen = R - dist;
      if (pen <= 0) continue;
      const nperp = perp < 0 ? -lx : lx;
      const nx = ly * cs - nperp * sn;
      const ny = ly * sn + nperp * cs;
      b.x += nx * pen;
      b.y += ny * pen;
      // velocity of the flipper surface at the contact
      const rx = b.x - nx * R - f.px;
      const ry = b.y - ny * R - f.py;
      const vrx = b.vx + s.w * ry;
      const vry = b.vy - s.w * rx;
      const vn = vrx * nx + vry * ny;
      if (vn >= 0) continue;
      const speed = -vn;
      let e = speed < 60 ? 0 : 0.62 / (1 + speed / 2600);
      // inertia: the end stops are rigid, a held flipper gives a little
      const rxn = rx * ny - ry * nx;
      let inv = 1 / (FLIPPER_INERTIA * L * L);
      const push = -rxn; // direction the impulse would turn the flipper
      const atUp = s.on && s.a === f.up;
      const atRest = !s.on && s.a === f.rest;
      if (atUp) {
        if (push * f.dir > 0) inv = 0;
        else inv *= 0.12;
        // a ball dropping onto a raised flipper is absorbed by the rubber (live catch)
        if (speed > 60 && speed < 500) e *= 0.6;
      } else if (atRest) {
        if (push * f.dir < 0) inv = 0;
        else inv *= 0.3;
      }
      const jn = (-(1 + e) * vn) / (1 + rxn * rxn * inv);
      b.vx += jn * nx;
      b.vy += jn * ny;
      s.w -= jn * rxn * inv;
      // rubber friction, coupled to ball spin
      const tx = -ny;
      const ty = nx;
      const ut = vrx * tx + vry * ty - R * b.wz;
      let jt = -(2 / 7) * ut;
      const lim = 0.3 * jn;
      if (jt > lim) jt = lim;
      else if (jt < -lim) jt = -lim;
      b.vx += jt * tx;
      b.vy += jt * ty;
      b.wz -= (2.5 / R) * jt;
      if (speed > 90 && !this.quiet) this.emit('flipperHit', i, b.id, speed, b.x, b.y);
    }
  }

  private collideStatic(b: Ball, h: number) {
    const t = this.t;
    let cx = (b.x / CELL) | 0;
    let cy = (b.y / CELL) | 0;
    if (cx < 0) cx = 0;
    else if (cx >= t.cols) cx = t.cols - 1;
    if (cy < 0) cy = 0;
    else if (cy >= t.rows) cy = t.rows - 1;
    const list = t.grid[cy * t.cols + cx];
    for (let li = 0; li < list.length; li++) {
      const c: Collider = t.colliders[list[li]];
      if (c.type === C_DROP && this.dropDown[c.el]) continue;
      let qx = c.ax;
      let qy = c.ay;
      if (c.seg) {
        const dx = c.bx - c.ax;
        const dy = c.by - c.ay;
        const l2 = dx * dx + dy * dy;
        let u = l2 > 0 ? ((b.x - c.ax) * dx + (b.y - c.ay) * dy) / l2 : 0;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        qx += dx * u;
        qy += dy * u;
      }
      let ex = b.x - qx;
      let ey = b.y - qy;
      const min = R + c.r;
      const d2 = ex * ex + ey * ey;
      if (d2 >= min * min) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-9) {
        ex = 0;
        ey = -1;
        d = 1;
      }
      let nx = ex / d;
      let ny = ey / d;
      if (c.type === C_GATE) {
        // solid only for a ball that is past the gate and coming back
        const side = (b.x - c.ax) * c.gx + (b.y - c.ay) * c.gy;
        if (side <= 0 || b.vx * c.gx + b.vy * c.gy > 0) continue;
      }
      let vn = b.vx * nx + b.vy * ny;
      // rewind to the instant of touching so the normal is exact
      let tb = 0;
      if (vn < -1) {
        tb = (min - d) / -vn;
        if (tb > h) tb = h;
        b.x -= b.vx * tb;
        b.y -= b.vy * tb;
        if (c.seg) {
          const dx = c.bx - c.ax;
          const dy = c.by - c.ay;
          const l2 = dx * dx + dy * dy;
          let u = l2 > 0 ? ((b.x - c.ax) * dx + (b.y - c.ay) * dy) / l2 : 0;
          u = u < 0 ? 0 : u > 1 ? 1 : u;
          qx = c.ax + dx * u;
          qy = c.ay + dy * u;
        }
        ex = b.x - qx;
        ey = b.y - qy;
        d = Math.sqrt(ex * ex + ey * ey) || 1;
        nx = ex / d;
        ny = ey / d;
        vn = b.vx * nx + b.vy * ny;
      }
      if (vn < 0) {
        const speed = -vn;
        const e = speed < 45 ? 0 : c.e * (1 - 0.35 * Math.min(1, speed / 3000));
        const jn = -(1 + e) * vn;
        b.vx += jn * nx;
        b.vy += jn * ny;
        const tx = -ny;
        const ty = nx;
        const ut = b.vx * tx + b.vy * ty - R * b.wz;
        let jt = -(2 / 7) * ut;
        const lim = c.mu * jn;
        if (jt > lim) jt = lim;
        else if (jt < -lim) jt = -lim;
        b.vx += jt * tx;
        b.vy += jt * ty;
        b.wz -= (2.5 / R) * jt;
        if (c.type !== C_WALL) this.special(c, b, speed, nx, ny);
        else if (speed > 250 && !this.quiet) this.emit(c.e > 0.6 ? 'rubber' : 'wall', 0, b.id, speed, qx, qy);
      }
      b.x += b.vx * tb;
      b.y += b.vy * tb;
      // never leave the ball overlapping
      ex = b.x - qx;
      ey = b.y - qy;
      const dd = ex * ex + ey * ey;
      if (dd < min * min) {
        const l = Math.sqrt(dd) || 1;
        b.x = qx + (ex / l) * min;
        b.y = qy + (ey / l) * min;
      }
    }
  }

  private special(c: Collider, b: Ball, speed: number, nx: number, ny: number) {
    const i = c.el;
    const now = this.time;
    if (c.type === C_BUMPER) {
      if (now < this.bumperCool[i]) return;
      this.bumperCool[i] = now + 0.05;
      const kick = (this.t.bumpers[i].kick ?? 1350) * this.bumpK;
      const a = this.rng.range(-0.12, 0.12);
      const ca = 1 - (a * a) / 2;
      const kx = nx * ca - ny * a;
      const ky = ny * ca + nx * a;
      const vn = b.vx * kx + b.vy * ky;
      const add = Math.max(0, kick - vn);
      b.vx += kx * add;
      b.vy += ky * add;
      this.emit('bumper', i, b.id, speed, c.ax, c.ay);
    } else if (c.type === C_SLINGFACE) {
      if (speed < 140 || now < this.slingCool[i]) return;
      this.slingCool[i] = now + 0.09;
      const kick = (this.t.slings[i].kick ?? 1150) * this.slingK * this.rng.range(0.92, 1.08);
      const vn = b.vx * nx + b.vy * ny;
      const add = Math.max(0, kick - vn);
      b.vx += nx * add;
      b.vy += ny * add;
      this.emit('sling', i, b.id, speed, b.x, b.y);
    } else if (c.type === C_TARGET) {
      if (speed < 90 || now < this.targetCool[i]) return;
      this.targetCool[i] = now + 0.15;
      this.emit('target', i, b.id, speed, b.x, b.y);
    } else if (c.type === C_DROP) {
      if (speed < 110) return;
      this.dropDown[i] = 1;
      this.emit('drop', i, b.id, speed, b.x, b.y);
    }
  }

  /** sensors, rails, drain and safety checks, once per tick */
  private afterStep(b: Ball) {
    const t = this.t;
    const px = b.x - b.vx * TICK;
    const py = b.y - b.vy * TICK;
    if (b.z > 0) b.z = Math.max(0, b.z - 0.25);

    let bit = 0;
    for (let i = 0; i < t.rollovers.length; i++, bit++) {
      const ro = t.rollovers[i];
      if (this.enter(b, bit, ro.at[0], ro.at[1], ro.r ?? 14)) this.emit('rollover', i, b.id, 0, ro.at[0], ro.at[1]);
    }
    for (let i = 0; i < t.saucers.length; i++, bit++) {
      const sa = t.saucers[i];
      const r = sa.r ?? 17;
      const dx = sa.at[0] - b.x;
      const dy = sa.at[1] - b.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > r * r) continue;
      if (this.time < this.saucerCool[i]) continue;
      if (this.balls.some((q) => q.mode === HELD && q.holder === i)) continue;
      const sp2 = b.vx * b.vx + b.vy * b.vy;
      if (sp2 < 1500 * 1500 || (d2 < r * r * 0.2 && sp2 < 2200 * 2200)) {
        b.mode = HELD;
        b.holder = i;
        b.holdT = sa.hold ?? 1;
        b.x = sa.at[0];
        b.y = sa.at[1];
        b.z = -7;
        b.vx = b.vy = b.wx = b.wy = b.wz = 0;
        this.emit('saucer', i, b.id, Math.sqrt(sp2), b.x, b.y);
        return;
      }
      // too fast: it rattles the lip and hops over
      b.vx *= 0.995;
      b.vy *= 0.995;
    }
    for (let i = 0; i < t.kickbacks.length; i++, bit++) {
      const kb = t.kickbacks[i];
      if (this.enter(b, bit, kb.at[0], kb.at[1], kb.r ?? 16) && this.kickbackOn[i]) {
        const a = (kb.angle * Math.PI) / 180;
        b.vx = dcos(a) * kb.speed;
        b.vy = dsin(a) * kb.speed;
        b.wx = b.wy = b.wz = 0;
        this.emit('kickback', i, b.id, kb.speed, b.x, b.y);
      }
    }
    for (let i = 0; i < t.sensors.length; i++) {
      const s = t.sensors[i];
      if (crosses(px, py, b.x, b.y, s.a[0], s.a[1], s.b[0], s.b[1]))
        this.emit('sensor', i, b.id, Math.sqrt(b.vx * b.vx + b.vy * b.vy), b.x, b.y);
    }
    for (let i = 0; i < t.spinners.length; i++) {
      const sp = t.spinners[i];
      const a = (sp.angle * Math.PI) / 180;
      const ux = dcos(a);
      const uy = dsin(a);
      const hw = (sp.width ?? 40) / 2;
      if (crosses(px, py, b.x, b.y, sp.at[0] - ux * hw, sp.at[1] - uy * hw, sp.at[0] + ux * hw, sp.at[1] + uy * hw)) {
        const through = -b.vx * uy + b.vy * ux;
        this.spinW[i] += through / 22;
        if (this.spinW[i] > 90) this.spinW[i] = 90;
        if (this.spinW[i] < -90) this.spinW[i] = -90;
        b.vx *= 0.93;
        b.vy *= 0.93;
      }
    }
    for (let i = 0; i < t.rails.length; i++) {
      const r = t.rails[i];
      if (b.vx * r.dirx + b.vy * r.diry <= 0) continue;
      if (!crosses(px, py, b.x, b.y, r.ma[0], r.ma[1], r.mb[0], r.mb[1])) continue;
      b.mode = RAIL;
      b.rail = i;
      b.s = 0;
      b.sv = (b.vx * r.dirx + b.vy * r.diry) * 0.95;
      this.emit('rampEnter', i, b.id, b.sv, b.x, b.y);
      return;
    }

    if (b.y > t.drainY) {
      b.mode = DEAD;
      this.emit('drain', 0, b.id, Math.sqrt(b.vx * b.vx + b.vy * b.vy), b.x, b.y);
      return;
    }
    if (b.x < 0 || b.x > t.w || b.y < 0 || b.y > t.h || !insidePolygon(b.x, b.y, t.outline)) {
      b.mode = DEAD;
      this.escaped++;
      this.emit('escape', 0, b.id, 0, b.x, b.y);
      return;
    }

    // ball search: a ball that stays put (with no flipper holding it) gets kicked
    const dx = b.x - b.ax;
    const dy = b.y - b.ay;
    const cradled = this.flippers.some(
      (s, i) => s.on && hypot(b.x - t.flippers[i].px, b.y - t.flippers[i].py) < t.flippers[i].len + 40,
    );
    if (dx * dx + dy * dy > 30 * 30 || cradled) {
      b.ax = b.x;
      b.ay = b.y;
      b.still = 0;
    } else if ((b.still += TICK) > 3) {
      const at = t.def.plunger.at;
      // resting on the plunger after a weak shot: hand it back
      if (Math.abs(b.x - at[0]) < 25 && b.y > at[1] - 120) {
        b.mode = PLUNGER;
        b.x = at[0];
        b.y = at[1];
        b.vx = b.vy = b.wx = b.wy = b.wz = 0;
      } else {
        b.searches++;
        if (b.searches > 6) {
          b.mode = DEAD;
          this.emit('drain', 0, b.id, 0, b.x, b.y);
          return;
        }
        b.vx = this.rng.range(-700, 700);
        b.vy = this.rng.range(-1100, -500);
        this.emit('ballSearch', 0, b.id, 0, b.x, b.y);
      }
      b.still = 0;
    }
  }

  private enter(b: Ball, bit: number, x: number, y: number, r: number): boolean {
    const dx = b.x - x;
    const dy = b.y - y;
    const mask = 1 << bit % 31;
    if (dx * dx + dy * dy < r * r) {
      if (b.inside & mask) return false;
      b.inside |= mask;
      return true;
    }
    b.inside &= ~mask;
    return false;
  }

  private stepRail(b: Ball) {
    const r = this.t.rails[b.rail];
    let fi = b.s / r.ds;
    if (fi < 0) fi = 0;
    if (fi > r.n - 1.001) fi = r.n - 1.001;
    const i = fi | 0;
    const u = fi - i;
    const tx = r.tx[i] + (r.tx[i + 1] - r.tx[i]) * u;
    const ty = r.ty[i] + (r.ty[i + 1] - r.ty[i]) * u;
    const tz = r.tz[i] + (r.tz[i + 1] - r.tz[i]) * u;
    let a = (5 / 7) * (this.gPar * ty - this.gPerp * tz);
    a -= Math.sign(b.sv) * 0.012 * this.gPerp;
    b.sv += a * TICK;
    b.s += b.sv * TICK;
    b.x = r.x[i] + (r.x[i + 1] - r.x[i]) * u;
    b.y = r.y[i] + (r.y[i + 1] - r.y[i]) * u;
    b.z = r.z[i] + (r.z[i + 1] - r.z[i]) * u;
    b.vx = tx * b.sv;
    b.vy = ty * b.sv;
    // spin to match rolling, for the renderer and the landing
    b.wx = b.vy / R;
    b.wy = -b.vx / R;
    b.wz = 0;
    if (b.s <= 0 && b.sv <= 0) {
      // rolled back out of the mouth
      const sp = Math.max(200, -b.sv);
      b.mode = FREE;
      b.x = r.x[0] - r.dirx * 3;
      b.y = r.y[0] - r.diry * 3;
      b.z = 0;
      b.vx = -r.dirx * sp;
      b.vy = -r.diry * sp;
      b.wx = b.vy / R;
      b.wy = -b.vx / R;
      this.emit('rampFail', b.rail, b.id, sp, b.x, b.y);
      b.rail = -1;
    } else if (b.s >= r.len) {
      const e = r.n - 1;
      const sp = Math.min(1500, Math.max(150, b.sv * 0.75));
      const hl = hypot(r.tx[e], r.ty[e]) || 1;
      b.mode = FREE;
      b.x = r.x[e];
      b.y = r.y[e];
      b.z = r.z[e];
      b.vx = (r.tx[e] / hl) * sp;
      b.vy = (r.ty[e] / hl) * sp;
      b.wx = b.vy / R;
      b.wy = -b.vx / R;
      this.emit('rampExit', b.rail, b.id, sp, b.x, b.y);
      b.rail = -1;
    }
    b.ax = b.x;
    b.ay = b.y;
    // friction can beat gravity on a level stretch: never let a ball park on a ramp
    if (b.mode === RAIL && Math.abs(b.sv) < 30) {
      if ((b.still += TICK) > 0.4) {
        b.sv = 140;
        b.still = 0;
      }
    } else b.still = 0;
  }

  private stepSpinners() {
    const sp = this.t.spinners;
    for (let i = 0; i < sp.length; i++) {
      let w = this.spinW[i];
      const phi = this.spinPhi[i];
      if (w === 0 && phi === 0) continue;
      // a weighted vane: swings like a pendulum and bleeds off energy
      w += (-260 * dsin(phi) - 0.9 * w - Math.sign(w) * 3) * TICK;
      let next = phi + w * TICK;
      // count each time the vane goes over the top
      if (Math.floor((next + Math.PI) / (2 * Math.PI)) !== Math.floor((phi + Math.PI) / (2 * Math.PI))) {
        this.emit('spinner', i, 0, Math.abs(w), sp[i].at[0], sp[i].at[1]);
      }
      if (Math.abs(w) < 0.6 && Math.abs(dsin(next)) < 0.03 && dcos(next) > 0) {
        w = 0;
        next = 0;
      }
      this.spinW[i] = w;
      this.spinPhi[i] = next;
    }
  }
}

export function crosses(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
  const d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  if ((d1 > 0 && d2 > 0) || (d1 <= 0 && d2 <= 0)) return false;
  const d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  return !((d3 > 0 && d4 > 0) || (d3 < 0 && d4 < 0));
}
