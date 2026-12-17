import { cos, hypot, sin } from './math';
/**
 * Physics. A fixed 1 ms step with continuous collision detection.
 *
 * - The ball is a real sphere: 3D velocity and 3D spin, coupled by Coulomb friction against the
 *   playfield, the rubbers, the flippers and the spinning discs. Rolling, skidding, backspin and
 *   curve all come out of that, none of it is scripted.
 * - Every wall is an exact segment or an exact circular arc, swept against the moving ball: the
 *   time of impact is solved, the ball is moved to it, the impulse applied, and the rest of the
 *   step carried on. The ball centre can never cross a wall, whatever its speed.
 * - Flippers are driven by coil torque against their own inertia, and take the reaction of every
 *   hit, so live catches, drop catches and cradles behave like they should.
 *
 * Units: mm, seconds, ball mass = 1.
 */
import { compilePath, RampPath, samplePath, type Prim } from './geometry';
import type { FlipperPart, HolePart, KickbackPart, Part, RampPart, TableDef } from './types';
import { expandParts } from './base';
import type { Rng } from './rng';

export const R = 13.5;
export const DT = 0.001;
const G = 9810;
const VMAX = 8500;

const MAT: Record<string, { e: number; f: number; mu: number; h: number }> = {
  //            bounce  falloff with speed  friction
  metal: { e: 0.42, f: 0.12, mu: 0.12, h: 1.5 },
  wire: { e: 0.4, f: 0.12, mu: 0.12, h: 2 },
  wood: { e: 0.38, f: 0.12, mu: 0.2, h: 2 },
  plastic: { e: 0.45, f: 0.12, mu: 0.2, h: 2 },
  rubber: { e: 0.82, f: 0.22, mu: 0.45, h: 4 },
};

export class Collider {
  kind = 0; // 0 segment, 1 arc, 2 circle
  ax = 0; ay = 0; bx = 0; by = 0; tx = 0; ty = 0; nx = 0; ny = 0; len = 0;
  cx = 0; cy = 0; r = 0; mx = 0; my = 0; cosHalf = -1;
  h = 0; e = 0.5; f = 0.1; mu = 0.2;
  part = -1;
  sub = 0; // sling: 1 = live edge
  oneWay = false;
  off = false;
}

export interface Contact { t: number; nx: number; ny: number; c: Collider | null; flip: number; other: number }

export class Ball {
  id = 0;
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; wx = 0; wy = 0; wz = 0;
  /** 0 playfield, 1 ramp, 2 held in a hole, 3 gone */
  mode = 0;
  ramp = -1; s = 0; d = 0; V = 0; vd = 0;
  hole = -1; holeT = 0; fall = 0; ignoreHole = -1; locked = false; nextHole = -1;
  inside = 0; // bitmask-free: index of last sensor entered is tracked per sensor list
  sens: Uint8Array;
  still = 0;
  launched = false;
  captive = false;
  escaped = false;
  touched = false;
  constructor(n: number) { this.sens = new Uint8Array(n); }
  copy(b: Ball) {
    this.id = b.id; this.x = b.x; this.y = b.y; this.z = b.z; this.vx = b.vx; this.vy = b.vy; this.vz = b.vz;
    this.wx = b.wx; this.wy = b.wy; this.wz = b.wz; this.mode = b.mode; this.ramp = b.ramp; this.s = b.s; this.d = b.d;
    this.V = b.V; this.vd = b.vd; this.hole = b.hole; this.holeT = b.holeT; this.fall = b.fall; this.ignoreHole = b.ignoreHole;
    this.locked = b.locked; this.nextHole = b.nextHole; this.sens.set(b.sens); this.still = b.still; this.launched = b.launched;
    this.captive = b.captive; this.escaped = b.escaped;
  }
}

export class Flipper {
  part: number; x: number; y: number; len: number; r1 = 10.5; r2 = 6.5; side: 1 | -1; a0: number; a1: number; a: number; w = 0; on = false;
  up: number; ret: number; I = 3000; sn: number; cs: number; lo: number; hi: number; dir: number; left: boolean;
  constructor(p: FlipperPart, part: number, power: number) {
    this.part = part; this.x = p.at[0]; this.y = p.at[1]; this.len = p.length ?? 70; this.left = p.side === 'left';
    const rest = ((p.rest ?? 28) * Math.PI) / 180, up = ((p.up ?? 26) * Math.PI) / 180;
    this.a0 = this.left ? rest : Math.PI - rest;
    this.a1 = this.left ? -up : Math.PI + up;
    this.dir = this.left ? -1 : 1;
    this.side = this.left ? 1 : -1;
    this.a = this.a0; this.lo = Math.min(this.a0, this.a1); this.hi = Math.max(this.a0, this.a1);
    this.up = 3900 * power * (p.power ?? 1); this.ret = 1500;
    this.sn = (this.r1 - this.r2) / this.len; this.cs = Math.sqrt(1 - this.sn * this.sn);
  }
}

export interface Sensor { part: number; type: 'lane' | 'zone' | 'spinner' | 'kickback' | 'mouth'; ax: number; ay: number; bx: number; by: number; nx: number; ny: number; r: number; ramp: number }
export interface Bump { part: number; x: number; y: number; r: number; power: number }
export interface HoleC { part: number; x: number; y: number; r: number; def: HolePart; to: number; ramp: number; locked: boolean; cool: number }
export interface DiscC { part: number; x: number; y: number; r: number; w: number; target: number; a: number }
export interface MagC { part: number; x: number; y: number; r: number; s: number; on: boolean; until: number }
export interface SpinC { part: number; a: number; w: number; n: number }
export interface RampC { part: number; path: RampPath; hw: number; def: RampPart; open: boolean }

export interface WorldEvents {
  /** gameplay-relevant */
  hit(kind: string, part: number, ball: Ball, v: number): void;
  /** sound and sparks only */
  fx(kind: string, x: number, y: number, z: number, v: number, part: number): void;
  onDrain(ball: Ball): void;
}

const CELL = 12;
const _c: Contact = { t: 0, nx: 0, ny: 0, c: null, flip: -1, other: -1 };
const _r = { x: 0, y: 0, z: 0, tx: 0, ty: 0, k: 0, dz: 0 };

/** Everything that never changes while playing. Shared between the live game and the autoplayer's look-ahead. */
export class Compiled {
  parts: Part[]; byId = new Map<string, number>();
  cols: Collider[] = []; grid: Collider[][]; gw: number; gh: number;
  ramps: RampC[] = []; sensors: Sensor[] = []; sGrid: number[][];
  W: number; H: number; outline: [number, number][]; drainY: number; plunger = { x: 483, y: 985, part: -1, power: 3400 };
  gs: number; gc: number; mu: number; hasPlunger = false;
  partCols: Collider[][] = [];
  constructor(public def: TableDef) {
    const parts = (this.parts = expandParts(def));
    [this.W, this.H] = def.size ?? [514, 1067];
    this.drainY = this.H - 47;
    const slope = ((def.physics?.slope ?? 6.5) * Math.PI) / 180;
    this.gs = G * sin(slope); this.gc = G * cos(slope); this.mu = def.physics?.friction ?? 0.16;
    const bounce = def.physics?.bounce ?? 1;
    parts.forEach((p, i) => { if (!p.id) p = parts[i] = { ...p, id: `${p.type}${i}` } as Part; this.byId.set(p.id!, i); this.partCols.push([]); });

    const add = (c: Collider, part: number) => { c.part = part; this.cols.push(c); this.partCols[part].push(c); };
    const addPrims = (prims: Prim[], part: number, m: { e: number; f: number; mu: number }, h: number, caps: boolean, oneWay = false, subFirst = 0) => {
      prims.forEach((p, k) => {
        const c = new Collider();
        c.e = m.e * bounce; c.f = m.f; c.mu = m.mu; c.h = h; c.oneWay = oneWay;
        if (subFirst && k === subFirst - 1) c.sub = 1;
        if (p.k === 0) {
          c.kind = 0; c.ax = p.ax; c.ay = p.ay; c.bx = p.bx; c.by = p.by; c.len = p.len; c.tx = (p.bx - p.ax) / p.len; c.ty = (p.by - p.ay) / p.len;
          c.nx = c.ty; c.ny = -c.tx;
        } else {
          c.kind = 1; c.cx = p.cx; c.cy = p.cy; c.r = p.r; const mid = p.a0 + p.sweep / 2; c.mx = cos(mid); c.my = sin(mid); c.cosHalf = cos(Math.abs(p.sweep) / 2);
          c.ax = p.ax; c.ay = p.ay; c.bx = p.bx; c.by = p.by;
        }
        add(c, part);
        if (caps) for (const [x, y] of k === prims.length - 1 ? [[p.ax, p.ay], [p.bx, p.by]] : [[p.ax, p.ay]]) {
          const d = new Collider(); d.kind = 2; d.cx = x; d.cy = y; d.r = 0; d.h = h; d.e = c.e; d.f = c.f; d.mu = c.mu; add(d, part);
        }
      });
    };
    const circle = (x: number, y: number, r: number, part: number, m: { e: number; f: number; mu: number }) => {
      const c = new Collider(); c.kind = 2; c.cx = x; c.cy = y; c.r = r; c.e = m.e * bounce; c.f = m.f; c.mu = m.mu; add(c, part); return c;
    };
    const line = (ax: number, ay: number, bx: number, by: number) => ({ k: 0 as const, ax, ay, bx, by, len: hypot(bx - ax, by - ay) });
    const rad = (a: number) => (a * Math.PI) / 180;

    parts.forEach((p, i) => {
      switch (p.type) {
        case 'wall': {
          const m = { ...(MAT[p.material ?? 'metal'] ?? MAT.metal) };
          if (p.bounce != null) m.e = p.bounce;
          addPrims(compilePath(p.path, p.closed).prims, i, m, (p.thickness ?? m.h * 2) / 2, !p.oneWay, p.oneWay);
          break;
        }
        case 'gate': {
          const dx = cos(rad(p.angle)), dy = sin(rad(p.angle));
          let s = line(p.from[0], p.from[1], p.to[0], p.to[1]);
          if (((s.by - s.ay) * dx - (s.bx - s.ax) * dy) < 0) s = line(p.to[0], p.to[1], p.from[0], p.from[1]);
          addPrims([s], i, { e: 0.25, f: 0.1, mu: 0.05 }, 0.5, false, true);
          break;
        }
        case 'post': circle(p.at[0], p.at[1], p.r ?? 5, i, { ...MAT[p.material ?? 'rubber'], ...(p.bounce != null ? { e: p.bounce } : {}) }); break;
        case 'bumper': circle(p.at[0], p.at[1], p.r ?? 27, i, { e: 0.6, f: 0.2, mu: 0.15 }); break;
        case 'sling': addPrims(compilePath(p.path as any, true).prims, i, MAT.rubber, 4, true, false, 1); break;
        case 'target': {
          const a = rad(p.facing ?? 90), w = (p.width ?? 26) / 2, x = p.at[0], y = p.at[1], px = -sin(a), py = cos(a);
          addPrims([line(x - px * w, y - py * w, x + px * w, y + py * w)], i, { e: p.drop ? 0.25 : 0.5, f: 0.15, mu: 0.2 }, 2.5, true);
          break;
        }
        case 'lane': {
          const a = rad(p.angle ?? 90), l = (p.length ?? 34) / 2, x = p.at[0], y = p.at[1], c = cos(a), s = sin(a);
          this.sensors.push({ part: i, type: 'lane', ax: x - c * l, ay: y - s * l, bx: x + c * l, by: y + s * l, nx: 0, ny: 0, r: 11, ramp: -1 });
          break;
        }
        case 'zone': this.sensors.push({ part: i, type: 'zone', ax: p.at[0], ay: p.at[1], bx: p.at[0], by: p.at[1], nx: 0, ny: 0, r: p.r, ramp: -1 }); break;
        case 'spinner': case 'kickback': {
          const a = rad(p.angle ?? (p.type === 'spinner' ? 90 : 270)), w = (p.width ?? 40) / 2, x = p.at[0], y = p.at[1], px = -sin(a), py = cos(a);
          this.sensors.push({ part: i, type: p.type, ax: x - px * w, ay: y - py * w, bx: x + px * w, by: y + py * w, nx: cos(a), ny: sin(a), r: p.type === 'spinner' ? 5 : 8, ramp: -1 });
          break;
        }
        case 'plunger': // the ball rests on the tip of the rod
          this.plunger = { x: p.at[0], y: p.at[1], part: i, power: p.power ?? 3400 }; this.hasPlunger = true;
          addPrims([line(p.at[0] - 24, p.at[1] + R, p.at[0] + 24, p.at[1] + R)], i, { e: 0.2, f: 0.1, mu: 0.2 }, 0.01, false);
          break;
        case 'ramp': {
          const path = new RampPath(p.path), hw = (p.width ?? 44) / 2, ri = this.ramps.length;
          this.ramps.push({ part: i, path, hw, def: p, open: p.open !== false });
          if (p.open !== false) {
            path.at(0, _r);
            const { x, y, tx, ty } = _r;
            this.sensors.push({ part: i, type: 'mouth', ax: x - ty * hw, ay: y + tx * hw, bx: x + ty * hw, by: y - tx * hw, nx: tx, ny: ty, r: 0, ramp: ri });
            // the part of the ramp that is too low to roll under is an obstacle on the playfield
            let s1 = 0; while (s1 < path.length && path.at(s1, _r).z < 2 * R + 3) s1 += 4;
            const l: [number, number][] = [], r: [number, number][] = [];
            for (let s = 0; ; s += 6) {
              const q = path.at(Math.min(s, s1), _r); const w = hw + 1.5;
              l.push([q.x - q.ty * w, q.y + q.tx * w]); r.push([q.x + q.ty * w, q.y - q.tx * w]);
              if (s >= s1) break;
            }
            // slope the closed end so that a ball landing behind the ramp rolls off it, towards the middle of the table
            if (s1 < path.length) { const q = path.at(s1, _r), a = l[l.length - 1], b = r[r.length - 1], o = Math.abs(a[0] - this.W / 2) > Math.abs(b[0] - this.W / 2) ? a : b; (o === a ? l : r).push([o[0] + q.tx * hw * 1.3, o[1] + q.ty * hw * 1.3]); }
            const pts = s1 < path.length ? [...l, ...r.reverse()] : null;
            const go = (a: [number, number][]) => addPrims(compilePath(a).prims, i, MAT.plastic, 1.5, true);
            if (pts) go(pts); else { go(l); go(r); }
          }
          break;
        }
      }
    });

    // broadphase grid: each cell lists what a ball centred inside it could touch within one step
    this.gw = Math.ceil(this.W / CELL) + 2; this.gh = Math.ceil(this.H / CELL) + 2;
    this.grid = Array.from({ length: this.gw * this.gh }, () => []);
    this.sGrid = Array.from({ length: this.gw * this.gh }, () => []);
    for (let gy = 0; gy < this.gh; gy++) for (let gx = 0; gx < this.gw; gx++) {
      const x = (gx - 0.5) * CELL, y = (gy - 0.5) * CELL, reach = CELL * 0.7072 + 9.5;
      const cell = this.grid[gy * this.gw + gx];
      for (const c of this.cols) if (distTo(c, x, y) < reach + R + c.h) cell.push(c);
      this.sensors.forEach((s, k) => { if (segDist(x, y, s.ax, s.ay, s.bx, s.by) < reach + s.r + 4) this.sGrid[gy * this.gw + gx].push(k); });
    }
    // what counts as "inside the table": the true outer wall
    const o = parts.find((p) => p.id === 'outline' && p.type === 'wall') as any;
    this.outline = o ? samplePath(o.path, o.closed, 1) : [[0, 0], [this.W, 0], [this.W, this.H], [0, this.H]];
  }
  cell(x: number, y: number) {
    let gx = Math.floor(x / CELL) + 1, gy = Math.floor(y / CELL) + 1;
    gx = gx < 0 ? 0 : gx >= this.gw ? this.gw - 1 : gx; gy = gy < 0 ? 0 : gy >= this.gh ? this.gh - 1 : gy;
    return gy * this.gw + gx;
  }
}

export function segDist(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  return hypot(x - ax - dx * t, y - ay - dy * t);
}
function distTo(c: Collider, x: number, y: number) {
  if (c.kind === 0) return segDist(x, y, c.ax, c.ay, c.bx, c.by);
  const d = hypot(x - c.cx, y - c.cy);
  if (c.kind === 2) return Math.abs(d - c.r) < d ? Math.max(0, d - c.r) : 0;
  if (d > 1e-6 && ((x - c.cx) * c.mx + (y - c.cy) * c.my) / d >= c.cosHalf) return Math.abs(d - c.r);
  return Math.min(hypot(x - c.ax, y - c.ay), hypot(x - c.bx, y - c.by));
}

export class World {
  balls: Ball[] = [];
  flippers: Flipper[] = [];
  bumps: Bump[] = [];
  holes: HoleC[] = []; discs: DiscC[] = []; mags: MagC[] = []; spins: SpinC[] = [];
  /** per part: drop target down / kickback lit */
  down: Uint8Array; lit: Uint8Array;
  time = 0; nextId = 1;
  nudgeX = 0; nudgeY = 0;
  tableVx = 0; tableVy = 0; tableX = 0; tableY = 0;
  steps = 0;
  private bumpOf: Int16Array;
  constructor(public C: Compiled, public ev: WorldEvents, public rng: Rng) {
    this.down = new Uint8Array(C.parts.length); this.lit = new Uint8Array(C.parts.length);
    this.bumpOf = new Int16Array(C.parts.length).fill(-1);
    C.parts.forEach((p, i) => {
      if (p.type === 'flipper') this.flippers.push(new Flipper(p, i, C.def.physics?.flipperPower ?? 1));
      else if (p.type === 'bumper') { this.bumpOf[i] = this.bumps.length; this.bumps.push({ part: i, x: p.at[0], y: p.at[1], r: p.r ?? 27, power: p.power ?? 1900 }); }
      else if (p.type === 'hole') this.holes.push({ part: i, x: p.at[0], y: p.at[1], r: p.r ?? 19, def: p, to: -1, ramp: -1, locked: false, cool: 0 });
      else if (p.type === 'disc') { const w = ((p.rpm ?? 0) * Math.PI) / 30; this.discs.push({ part: i, x: p.at[0], y: p.at[1], r: p.r, w, target: w, a: 0 }); }
      else if (p.type === 'magnet') this.mags.push({ part: i, x: p.at[0], y: p.at[1], r: p.r, s: p.strength ?? 9000, on: !!p.on, until: 0 });
      else if (p.type === 'spinner') this.spins.push({ part: i, a: 0, w: 0, n: 0 });
      else if (p.type === 'kickback' && p.lit) this.lit[i] = 1;
    });
    for (const h of this.holes) {
      if (h.def.to) h.to = this.holes.findIndex((o) => C.parts[o.part].id === h.def.to);
      if (h.def.ramp) h.ramp = C.ramps.findIndex((o) => C.parts[o.part].id === h.def.ramp);
    }
  }

  copyFrom(w: World) {
    while (this.balls.length < w.balls.length) this.balls.push(new Ball(this.C.sensors.length));
    this.balls.length = w.balls.length;
    for (let i = 0; i < w.balls.length; i++) this.balls[i].copy(w.balls[i]);
    for (let i = 0; i < w.flippers.length; i++) { const a = this.flippers[i], b = w.flippers[i]; a.a = b.a; a.w = b.w; a.on = b.on; }
    for (let i = 0; i < w.holes.length; i++) { this.holes[i].locked = w.holes[i].locked; this.holes[i].cool = w.holes[i].cool; }
    for (let i = 0; i < w.discs.length; i++) { const a = this.discs[i], b = w.discs[i]; a.w = b.w; a.target = b.target; a.a = b.a; }
    for (let i = 0; i < w.mags.length; i++) { const a = this.mags[i], b = w.mags[i]; a.on = b.on; a.until = b.until; }
    for (let i = 0; i < w.spins.length; i++) { const a = this.spins[i], b = w.spins[i]; a.a = b.a; a.w = b.w; a.n = b.n; }
    this.down.set(w.down); this.lit.set(w.lit);
    this.time = w.time; this.nextId = w.nextId; this.tableVx = w.tableVx; this.tableVy = w.tableVy; this.tableX = w.tableX; this.tableY = w.tableY;
    this.rng.s = w.rng.s; this.steps = w.steps;
  }

  addBall(x: number, y: number, vx = 0, vy = 0): Ball {
    const b = new Ball(this.C.sensors.length);
    b.id = this.nextId++; b.x = x; b.y = y; b.vx = vx; b.vy = vy; this.balls.push(b); return b;
  }
  removeBall(b: Ball) { const i = this.balls.indexOf(b); if (i >= 0) this.balls.splice(i, 1); }

  /** Shove the cabinet. The playfield moves under the ball. */
  nudge(dx: number, dy: number) { this.tableVx += dx; this.tableVy += dy; }

  /** Push every free ball a little: the last resort when one has come to rest somewhere. */
  shakeLoose(v: number) {
    for (const b of this.balls) if (b.mode === 0) { const a = this.rng.range(0, 6.283); b.vx += cos(a) * v; b.vy += sin(a) * v - v * 0.4; }
  }

  step() {
    const dt = DT, C = this.C;
    this.time += dt; this.steps++;
    // cabinet sway: a damped spring; the balls feel its acceleration through the rubber they touch and a little on the floor
    let ax = 0, ay = 0;
    if (this.tableVx || this.tableVy || this.tableX || this.tableY) {
      const ox = this.tableVx, oy = this.tableVy;
      this.tableVx += (-this.tableX * 3200 - this.tableVx * 34) * dt; this.tableVy += (-this.tableY * 3200 - this.tableVy * 34) * dt;
      this.tableX += this.tableVx * dt; this.tableY += this.tableVy * dt;
      ax = -(this.tableVx - ox) * 1.1; ay = -(this.tableVy - oy) * 1.1;
      if (Math.abs(this.tableX) + Math.abs(this.tableY) < 0.002 && Math.abs(this.tableVx) + Math.abs(this.tableVy) < 0.05) this.tableX = this.tableY = this.tableVx = this.tableVy = 0;
    }
    for (const f of this.flippers) {
      const goUp = f.on, stop = goUp ? f.a1 : f.a0;
      if (f.a !== stop || f.w !== 0) {
        const acc = goUp ? f.dir * f.up : -f.dir * f.ret;
        f.w += acc * dt;
        const m = 95; f.w = f.w > m ? m : f.w < -m ? -m : f.w;
      }
    }
    for (const d of this.discs) { d.w += (d.target - d.w) * 0.0012; d.a += d.w * dt; }
    for (const m of this.mags) if (m.until && this.time > m.until) { m.on = false; m.until = 0; }
    for (const s of this.spins) if (s.w !== 0) {
      s.a += s.w * dt; s.w -= s.w * 1.15 * dt + Math.sign(s.w) * 0.9 * dt - sin(s.a * 2) * 2 * dt;
      const n = Math.floor(s.a / Math.PI);
      if (n !== s.n) { s.n = n; this.ev.hit('spinner', s.part, this.balls[0], Math.abs(s.w)); }
      if (Math.abs(s.w) < 0.6) { s.w = 0; s.a = Math.round(s.a / Math.PI) * Math.PI; s.n = Math.floor(s.a / Math.PI + 0.5); s.a = s.n * Math.PI + 1e-6; }
    }
    for (const h of this.holes) if (h.cool > 0) h.cool -= dt;

    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      if (b.mode === 1) this.stepRamp(b, dt);
      else if (b.mode === 2) this.stepHeld(b, dt);
      else if (b.mode === 0) this.forces(b, dt, ax, ay);
    }
    this.move(dt);
    for (let i = this.balls.length - 1; i >= 0; i--) { const b = this.balls[i]; if (b.mode === 0) this.sense(b); }
  }

  private forces(b: Ball, dt: number, ax: number, ay: number) {
    const C = this.C;
    b.vy += C.gs * dt; b.vx += ax; b.vy += ay;
    for (let i = 0; i < this.mags.length; i++) {
      const m = this.mags[i]; if (!m.on) continue;
      const dx = m.x - b.x, dy = m.y - b.y, d2 = dx * dx + dy * dy;
      if (d2 < m.r * m.r) {
        const d = Math.sqrt(d2), q = d / m.r, a = m.s * (1 - q * q) * Math.min(1, d / 6);
        if (d > 0.01) { b.vx += (dx / d) * a * dt; b.vy += (dy / d) * a * dt; }
        if (m.s > 0) { const damp = 1 - 3.2 * (1 - q) * dt; b.vx *= damp; b.vy *= damp; }
      }
    }
    if (b.z > 0 || b.vz > 0) {
      b.vz -= C.gc * dt; b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0; const v = -b.vz;
        if (v > 60) { this.ev.fx('land', b.x, b.y, 0, v, -1); b.vz = v * 0.32; this.floor(b, v * 1.3, 0); } else b.vz = 0;
      } else if (b.z > 70) { b.z = 70; if (b.vz > 0) { if (b.vz > 80) this.ev.fx('glass', b.x, b.y, 70, b.vz, -1); b.vz *= -0.3; } }
    } else {
      b.z = 0; b.vz = 0;
      this.floor(b, C.gc * dt, dt);
    }
    const v2 = b.vx * b.vx + b.vy * b.vy;
    if (v2 > VMAX * VMAX) { const k = VMAX / Math.sqrt(v2); b.vx *= k; b.vy *= k; }
  }

  /** Friction between the ball and the playfield (or a moving disc), for a given normal impulse. */
  private floor(b: Ball, N: number, dt: number) {
    let sx = 0, sy = 0, mu = this.C.mu;
    for (let i = 0; i < this.discs.length; i++) {
      const d = this.discs[i], dx = b.x - d.x, dy = b.y - d.y;
      if (dx * dx + dy * dy < d.r * d.r) { sx = -d.w * dy; sy = d.w * dx; mu = 0.42; }
    }
    const ux = b.vx - R * b.wy - sx, uy = b.vy + R * b.wx - sy;
    const u = Math.sqrt(ux * ux + uy * uy);
    if (u > 1e-9) {
      let j = (2 / 7) * u; const lim = mu * N; if (j > lim) j = lim;
      const jx = (-ux / u) * j, jy = (-uy / u) * j;
      b.vx += jx; b.vy += jy;
      const k = 2.5 / R; b.wy -= k * jx; b.wx += k * jy;
    }
    if (dt > 0) {
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (v > 1e-6) { const rr = 26 * dt, q = v > rr ? 1 - rr / v : 0; b.vx *= q; b.vy *= q; b.wx *= q; b.wy *= q; }
      b.wz *= 1 - 0.9 * dt;
    }
  }

  // ------------------------------------------------------------------ continuous movement
  private move(dt: number) {
    const balls = this.balls, n = balls.length;
    let left = dt;
    for (let iter = 0; iter < 10 && left > 1e-9; iter++) {
      let best = left, who = -1, bnx = 0, bny = 0, bc: Collider | null = null, bflip = -1, bother = -1;
      for (let i = 0; i < n; i++) {
        const b = balls[i]; if (b.mode !== 0) continue;
        if (this.first(b, best)) { who = i; best = _c.t; bnx = _c.nx; bny = _c.ny; bc = _c.c; bflip = _c.flip; bother = -1; }
        for (let j = i + 1; j < n; j++) {
          const o = balls[j]; if (o.mode !== 0) continue;
          const dx = o.x - b.x, dy = o.y - b.y, dz = o.z - b.z, vx = o.vx - b.vx, vy = o.vy - b.vy, vz = o.vz - b.vz;
          const bb = dx * vx + dy * vy + dz * vz; if (bb >= 0) continue;
          const cc = dx * dx + dy * dy + dz * dz - 4 * R * R;
          let t = 0;
          if (cc > 0) { const aa = vx * vx + vy * vy + vz * vz, disc = bb * bb - aa * cc; if (disc < 0) continue; t = (-bb - Math.sqrt(disc)) / aa; }
          if (t < best) { best = t; who = i; bother = j; bc = null; bflip = -1; }
        }
      }
      // advance everything to the earliest impact
      for (let i = 0; i < n; i++) { const b = balls[i]; if (b.mode === 0) { b.x += b.vx * best; b.y += b.vy * best; } }
      for (const f of this.flippers) {
        if (f.w === 0) continue;
        f.a += f.w * best;
        if (f.a <= f.lo) { f.a = f.lo; if (f.w < 0) this.flipStop(f); } else if (f.a >= f.hi) { f.a = f.hi; if (f.w > 0) this.flipStop(f); }
      }
      left -= best;
      if (who < 0) break;
      const b = balls[who]; b.touched = true;
      if (bother >= 0) { balls[bother].touched = true; this.ballBall(b, balls[bother]); }
      else if (bflip >= 0) this.hitFlipper(b, this.flippers[bflip], bnx, bny);
      else if (bc) this.hitWall(b, bc, bnx, bny);
    }
    for (let i = 0; i < n; i++) { const b = balls[i]; if (b.touched) { b.touched = false; if (b.mode === 0) this.separate(b); } }
  }
  private flipStop(f: Flipper) {
    if (Math.abs(f.w) > 12) this.ev.fx(f.on ? 'flipperTop' : 'flipperRest', f.x, f.y, 10, Math.abs(f.w), f.part);
    f.w = Math.abs(f.w) > 30 ? -f.w * 0.08 : 0;
  }

  /** Earliest impact of one ball within dt. Result in _c. */
  private first(b: Ball, dt: number): boolean {
    let best = dt, hit = false;
    const x = b.x, y = b.y, vx = b.vx, vy = b.vy;
    const list = this.C.grid[this.C.cell(x, y)];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.off || (this.down[c.part] && !c.oneWay)) continue;
      const D = R + c.h;
      if (c.kind === 0) {
        const s = (x - c.ax) * c.nx + (y - c.ay) * c.ny, vn = vx * c.nx + vy * c.ny;
        let t: number, sg = 1;
        if (c.oneWay) {
          if (vn >= 0 || s < 0) continue;
          t = s < D ? 0 : (s - D) / -vn;
        } else {
          sg = s >= 0 ? 1 : -1;
          if (sg * vn >= 0) continue;
          const g = sg * s - D; t = g <= 0 ? 0 : g / (-sg * vn);
        }
        if (t >= best) continue;
        const u = (x + vx * t - c.ax) * c.tx + (y + vy * t - c.ay) * c.ty;
        if (u < 0 || u > c.len) continue;
        best = t; hit = true; _c.nx = c.nx * sg; _c.ny = c.ny * sg; _c.c = c;
      } else {
        const dx = x - c.cx, dy = y - c.cy, bb = dx * vx + dy * vy, rr = c.r + (c.kind === 2 ? D : 0);
        const d2 = dx * dx + dy * dy;
        if (c.kind === 2) {
          if (bb >= 0) continue;
          const cc = d2 - rr * rr; let t = 0;
          if (cc > 0) { const aa = vx * vx + vy * vy, disc = bb * bb - aa * cc; if (disc < 0) continue; t = (-bb - Math.sqrt(disc)) / aa; }
          if (t >= best) continue;
          const px = dx + vx * t, py = dy + vy * t, l = Math.sqrt(px * px + py * py) || 1;
          best = t; hit = true; _c.nx = px / l; _c.ny = py / l; _c.c = c;
        } else {
          const rho = Math.sqrt(d2), out = rho >= c.r, aa = vx * vx + vy * vy;
          let t = 0;
          if (out) {
            if (bb >= 0) continue;
            const ro = c.r + D, cc = d2 - ro * ro;
            if (cc > 0) { const disc = bb * bb - aa * cc; if (disc < 0) continue; t = (-bb - Math.sqrt(disc)) / aa; }
          } else {
            const ri = c.r - D; if (ri <= 0) continue;
            const cc = d2 - ri * ri;
            if (cc < 0) { if (aa < 1e-12) continue; t = (-bb + Math.sqrt(bb * bb - aa * cc)) / aa; } else if (bb <= 0) continue;
          }
          if (t >= best) continue;
          const px = dx + vx * t, py = dy + vy * t, l = Math.sqrt(px * px + py * py) || 1;
          if ((px * c.mx + py * c.my) / l < c.cosHalf) continue;
          const sg = out ? 1 : -1;
          best = t; hit = true; _c.nx = (sg * px) / l; _c.ny = (sg * py) / l; _c.c = c;
        }
      }
    }
    let flip = -1;
    for (let i = 0; i < this.flippers.length; i++) {
      const f = this.flippers[i], dx = x - f.x, dy = y - f.y, reach = f.len + 32;
      if (dx * dx + dy * dy > reach * reach) continue;
      const t = this.flipTOI(b, f, best);
      if (t < best) { best = t; hit = true; flip = i; _c.nx = fn.x; _c.ny = fn.y; _c.c = null; }
    }
    _c.t = best; _c.flip = flip;
    return hit;
  }

  /** Conservative advancement: both the ball and the bat move, so the gap is closed by safe steps until it is zero. */
  private flipTOI(b: Ball, f: Flipper, dt: number): number {
    const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy) + Math.abs(f.w) * (f.len + f.r2 + 2);
    let t = 0;
    for (let k = 0; k < 24; k++) {
      let a = f.a + f.w * t; a = a < f.lo ? f.lo : a > f.hi ? f.hi : a;
      const g = flipGap(f, a, b.x + b.vx * t, b.y + b.vy * t);
      if (g < 0.004) {
        const w = (a === f.lo && f.w < 0) || (a === f.hi && f.w > 0) ? 0 : f.w;
        const cx = b.x + b.vx * t - fn.x * R - f.x, cy = b.y + b.vy * t - fn.y * R - f.y;
        const vn = (b.vx + w * cy) * fn.x + (b.vy - w * cx) * fn.y;
        return vn < -1e-7 ? t : dt + 1;
      }
      if (speed < 1e-9) return dt + 1;
      t += g / speed;
      if (t >= dt) return dt + 1;
    }
    return t;
  }

  /** Push out whatever rounding has left overlapping. */
  private separate(b: Ball) {
    const list = this.C.grid[this.C.cell(b.x, b.y)];
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (let i = 0; i < list.length; i++) {
        const c = list[i]; if (c.off || c.oneWay || this.down[c.part]) continue;
        const D = R + c.h;
        let nx = 0, ny = 0, pen = 0;
        if (c.kind === 0) {
          const u = (b.x - c.ax) * c.tx + (b.y - c.ay) * c.ty; if (u < 0 || u > c.len) continue;
          const s = (b.x - c.ax) * c.nx + (b.y - c.ay) * c.ny, sg = s >= 0 ? 1 : -1;
          pen = D - sg * s; nx = c.nx * sg; ny = c.ny * sg;
        } else {
          const dx = b.x - c.cx, dy = b.y - c.cy, d = Math.sqrt(dx * dx + dy * dy) || 1e-6;
          if (c.kind === 2) { pen = c.r + D - d; nx = dx / d; ny = dy / d; }
          else {
            if ((dx * c.mx + dy * c.my) / d < c.cosHalf) continue;
            if (d >= c.r) { pen = c.r + D - d; nx = dx / d; ny = dy / d; } else { if (c.r <= D) continue; pen = d - (c.r - D); nx = -dx / d; ny = -dy / d; }
          }
        }
        if (pen > 0.0005) { b.x += nx * pen; b.y += ny * pen; moved = true; }
      }
      for (const f of this.flippers) {
        const dx = b.x - f.x, dy = b.y - f.y; if (dx * dx + dy * dy > (f.len + 30) * (f.len + 30)) continue;
        const g = flipGap(f, f.a, b.x, b.y);
        if (g < -0.0005) { b.x -= fn.x * g; b.y -= fn.y * g; moved = true; }
      }
      if (!moved) break;
    }
  }

  // ------------------------------------------------------------------ impulses
  /** Impact against something with normal n (pointing to the ball) moving at (sx, sy). Returns the normal impulse. */
  private bounce(b: Ball, nx: number, ny: number, vn: number, e: number, mu: number, sx: number, sy: number, meff: number): number {
    const j = -(1 + e) * vn * meff;
    b.vx += j * nx; b.vy += j * ny;
    const tx = -ny, ty = nx;
    const ut = (b.vx - sx) * tx + (b.vy - sy) * ty - R * b.wz;
    const uz = b.vz + R * (b.wy * nx - b.wx * ny);
    const u = Math.sqrt(ut * ut + uz * uz);
    if (u > 1e-9) {
      let q = (2 / 7) * u; const lim = mu * j; if (q > lim) q = lim;
      const jt = (-ut / u) * q, jz = (-uz / u) * q;
      b.vx += jt * tx; b.vy += jt * ty; if (q * 0.35 > 30) b.vz += jz * 0.35;
      const k = 2.5 / R;
      b.wx -= k * ny * jz; b.wy += k * nx * jz; b.wz -= k * jt;
    }
    return j;
  }
  private hitWall(b: Ball, c: Collider, nx: number, ny: number) {
    const C = this.C, p = C.parts[c.part];
    const vn = b.vx * nx + b.vy * ny, v = -vn;
    let e = c.e / (1 + (c.f * v) / 1000); if (v < 60) e *= v / 60;
    this.bounce(b, nx, ny, vn, e, c.mu, 0, 0, 1);
    switch (p.type) {
      case 'bumper': if (v > 40) {
        const bp = this.bumps[this.bumpOf[c.part]], kick = bp.power * this.rng.range(0.93, 1.07), now = b.vx * nx + b.vy * ny;
        if (now < kick) { b.vx += nx * (kick - now); b.vy += ny * (kick - now); }
        this.ev.hit('bumper', c.part, b, v);
      } break;
      case 'sling': if (c.sub === 1 && v > 110) {
        const u = ((b.x - c.ax) * c.tx + (b.y - c.ay) * c.ty) / c.len;
        const kick = (p.power ?? 1500) * (0.55 + 0.45 * sin(Math.max(0, Math.min(1, u)) * Math.PI)) * this.rng.range(0.92, 1.08), now = b.vx * nx + b.vy * ny;
        if (now < kick) { b.vx += nx * (kick - now); b.vy += ny * (kick - now); }
        this.ev.hit('sling', c.part, b, v);
      } else if (v > 60) this.ev.fx('rubber', b.x, b.y, b.z, v, c.part); break;
      case 'target': if (v > 70) { if (p.drop) this.down[c.part] = 1; this.ev.hit('target', c.part, b, v); } break;
      case 'post': if (v > 60) this.ev.fx(p.material ?? 'rubber', b.x, b.y, b.z, v, c.part); break;
      case 'wall': if (v > 60) this.ev.fx(p.material ?? 'metal', b.x, b.y, b.z, v, c.part); break;
      case 'gate': if (v > 60) this.ev.fx('gate', b.x, b.y, b.z, v, c.part); break;
      default: if (v > 60) this.ev.fx('plastic', b.x, b.y, b.z, v, c.part);
    }
  }
  private hitFlipper(b: Ball, f: Flipper, nx: number, ny: number) {
    const cx = b.x - nx * R - f.x, cy = b.y - ny * R - f.y;
    // velocity of the bat's surface at the contact, w x r (y axis points down, angles grow clockwise on screen)
    const sx = -f.w * cy, sy = f.w * cx;
    const vn = (b.vx - sx) * nx + (b.vy - sy) * ny, v = -vn;
    if (v <= 0) return;
    // turning effect of an impulse +n on the ball is -n on the bat
    const arm = cx * ny - cy * nx;
    const into = -arm; // sign of the bat's angular response
    const atStop = (f.a <= f.lo + 1e-6 && into < 0) || (f.a >= f.hi - 1e-6 && into > 0);
    // the hold coil keeps a raised bat solid under a light touch; only a real blow knocks it back
    const solid = atStop || (f.on && f.a === f.a1 && v < 700);
    const inv = solid ? 0 : (arm * arm) / f.I;
    const meff = 1 / (1 + inv);
    let e = 0.78 / (1 + (0.26 * v) / 1000); if (v < 90) e *= v / 90;
    const j = this.bounce(b, nx, ny, vn, e, 0.55, sx, sy, meff);
    if (!solid) f.w += (into * j) / f.I;
    if (v > 60) this.ev.hit('flipper', f.part, b, v);
  }
  private ballBall(a: Ball, b: Ball) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, nx = dx / d, ny = dy / d, nz = dz / d;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz; if (vn >= 0) return;
    const v = -vn, e = v < 60 ? (0.92 * v) / 60 : 0.92, j = (-(1 + e) * vn) / 2;
    a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
    if (a.z > 0 || b.z > 0) { a.vz -= j * nz; b.vz += j * nz; }
    if (v > 50) this.ev.fx('ballBall', (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, v, -1);
  }

  // ------------------------------------------------------------------ switches, holes, ramps
  private sense(b: Ball) {
    const C = this.C;
    const list = C.sGrid[C.cell(b.x, b.y)];
    for (let i = 0; i < list.length; i++) {
      const k = list[i], s = C.sensors[k];
      if (s.type === 'mouth') {
        const side = (b.x - s.ax) * s.nx + (b.y - s.ay) * s.ny;
        const u = ((b.x - s.ax) * (s.bx - s.ax) + (b.y - s.ay) * (s.by - s.ay)) / ((s.bx - s.ax) ** 2 + (s.by - s.ay) ** 2);
        const vin = b.vx * s.nx + b.vy * s.ny;
        if (side >= 0 && side < 16 && u > 0.02 && u < 0.98 && vin > 0 && b.sens[k] === 1 && b.z < 12) this.enterRamp(b, s.ramp, side, vin);
        else b.sens[k] = side < 0 ? 1 : 0;
        continue;
      }
      const d = segDist(b.x, b.y, s.ax, s.ay, s.bx, s.by);
      if (b.sens[k]) { if (d > s.r + 3) b.sens[k] = 0; continue; }
      if (d > s.r || b.z > 20) continue;
      b.sens[k] = 1;
      if (s.type === 'lane') this.ev.hit('lane', s.part, b, hypot(b.vx, b.vy));
      else if (s.type === 'zone') this.ev.hit('zone', s.part, b, hypot(b.vx, b.vy));
      else if (s.type === 'spinner') {
        const v = b.vx * s.nx + b.vy * s.ny, sp = this.spins.find((q) => q.part === s.part)!;
        sp.w = (Math.sign(v) * Math.min(90, Math.abs(v) / 24) + sp.w * 0.2) * 1; b.vx -= s.nx * v * 0.03; b.vy -= s.ny * v * 0.03;
      } else if (s.type === 'kickback' && this.lit[s.part]) {
        const p = C.parts[s.part] as KickbackPart, v = (p.power ?? 2900) * this.rng.range(0.97, 1.03);
        b.vx = s.nx * v; b.vy = s.ny * v; b.wx = -b.vy / R; b.wy = b.vx / R; this.ev.hit('kickback', s.part, b, v);
      }
    }
    for (let i = 0; i < this.holes.length; i++) {
      const h = this.holes[i], dx = h.x - b.x, dy = h.y - b.y, d2 = dx * dx + dy * dy;
      if (b.ignoreHole === i) { if (d2 > (h.r + 12) ** 2) b.ignoreHole = -1; continue; }
      if (d2 < h.r * h.r && b.z < 4) {
        // while its centre is over the hole, the ball is falling; too fast and it skips across
        b.holeT += DT; const fall = 0.5 * C.gc * b.holeT * b.holeT, d = Math.sqrt(d2) || 1;
        b.vx += (dx / d) * 1800 * DT; b.vy += (dy / d) * 1800 * DT;
        b.fall = fall;
        if (fall > 3.2 && h.cool <= 0) { this.capture(b, i); return; }
        b.hole = i;
      } else if (b.hole === i) { b.hole = -1; b.holeT = 0; b.fall = 0; }
    }
    if (b.y > C.drainY && (!C.hasPlunger || Math.abs(b.x - C.plunger.x) > 22)) { b.mode = 3; this.ev.onDrain(b); }
  }
  private capture(b: Ball, i: number) {
    const h = this.holes[i], v = hypot(b.vx, b.vy);
    b.mode = 2; b.hole = i; b.holeT = 0; b.vx = b.vy = b.vz = 0; b.nextHole = -1;
    this.ev.hit('hole', h.part, b, v);
  }
  private stepHeld(b: Ball, dt: number) {
    const h = this.holes[b.hole];
    b.holeT += dt;
    const k = Math.min(1, dt * 30); b.x += (h.x - b.x) * k; b.y += (h.y - b.y) * k;
    const deep = h.to >= 0 || h.ramp >= 0 || b.locked || h.def.style === 'scoop' || h.def.style === 'pit' ? -40 : -8;
    b.fall = Math.max(0, b.fall - dt * 0); b.z += (deep - b.z) * Math.min(1, dt * 22);
    b.wx *= 1 - 4 * dt; b.wy *= 1 - 4 * dt; b.wz *= 1 - 4 * dt;
    if (b.locked) return;
    const hold = (h.def.hold ?? 900) / 1000;
    if (b.holeT < hold) return;
    if (h.to >= 0 && b.nextHole < 0) { b.nextHole = h.to; b.hole = h.to; const o = this.holes[h.to]; b.x = o.x; b.y = o.y; b.z = -40; b.holeT = Math.min(hold, (o.def.hold ?? 900) / 1000 - 0.35); return; }
    if (h.cool > 0) return;
    for (const o of this.balls) if (o !== b && o.mode === 0 && hypot(o.x - h.x, o.y - h.y) < 2 * R + 6) return;
    this.eject(b, b.hole);
  }
  eject(b: Ball, i: number) {
    const h = this.holes[i];
    h.cool = 0.45; b.locked = false; b.hole = -1; b.holeT = 0; b.fall = 0; b.nextHole = -1; b.ignoreHole = i; b.x = h.x; b.y = h.y;
    if (h.ramp >= 0) {
      b.mode = 1; b.ramp = h.ramp; b.s = 1; b.d = 0; b.vd = 0; b.V = h.def.kick?.speed ?? 1500; b.z = 0;
    } else {
      const k = h.def.kick ?? { angle: 90, speed: 900 }, a = ((k.angle + this.rng.range(-1, 1) * (k.spread ?? 1.5)) * Math.PI) / 180, v = k.speed * this.rng.range(0.97, 1.03);
      b.mode = 0; b.z = 0; b.vx = cos(a) * v; b.vy = sin(a) * v; b.vz = 0; b.wx = -b.vy / R; b.wy = b.vx / R; b.wz = 0;
    }
    this.ev.fx('holeOut', h.x, h.y, 0, 1500, h.part);
  }
  private enterRamp(b: Ball, i: number, side: number, vin: number) {
    const r = this.C.ramps[i];
    r.path.at(0, _r);
    b.mode = 1; b.ramp = i; b.s = side; b.d = (b.x - _r.x) * _r.ty - (b.y - _r.y) * _r.tx; // left of travel is positive
    b.vd = b.vx * _r.ty - b.vy * _r.tx; b.V = vin; b.z = 0; b.vz = 0; b.hole = -1; b.holeT = 0;
    this.ev.hit('enter', r.part, b, vin);
  }
  /** On a ramp the ball follows the curved trough: it climbs, slows, leans on the walls and may roll back. */
  private stepRamp(b: Ball, dt: number) {
    const C = this.C, r = C.ramps[b.ramp], q = r.path.at(b.s, _r);
    const k = Math.sqrt(1 + q.dz * q.dz);
    b.V += ((5 / 7) * (C.gs * q.ty - C.gc * q.dz) * dt) / k;
    const a = Math.abs(b.V), rr = 34 * dt; b.V = a > rr ? b.V - Math.sign(b.V) * rr : b.V * 0.5;
    const vs = b.V / k, lim = Math.max(0, r.hw - R);
    // sideways: gravity across the ramp, the bend trying to throw it outwards, and the gutter of a wireform
    b.vd += (-(5 / 7) * C.gs * q.tx + vs * vs * q.k) * dt;
    const wire = r.def.style === 'wire' || (r.def.wireFrom != null && b.s > r.def.wireFrom);
    if (wire) { b.vd += (-b.d * 420 - b.vd * 9) * dt; }
    b.d += b.vd * dt;
    if (b.d > lim || b.d < -lim) {
      const hitv = Math.abs(b.vd); b.d = b.d > 0 ? lim : -lim;
      if (b.vd * b.d > 0 || lim === 0) { if (hitv > 120) this.ev.fx(wire ? 'metal' : 'plastic', b.x, b.y, b.z, hitv, r.part); const loss = Math.min(Math.abs(b.V), 0.08 * hitv); b.V -= Math.sign(b.V) * loss; b.vd *= hitv > 60 ? -0.3 : 0; }
    }
    b.s += vs * dt;
    r.path.at(b.s, q);
    b.vx = q.tx * vs + q.ty * b.vd; b.vy = q.ty * vs - q.tx * b.vd; b.vz = q.dz * vs;
    b.x = q.x + q.ty * b.d; b.y = q.y - q.tx * b.d; b.z = q.z;
    b.wx = -b.vy / R; b.wy = b.vx / R; b.wz *= 1 - 2 * dt;
    if (b.s <= 0 && b.V < 0) {
      b.mode = 0; b.ramp = -1; b.z = 0; b.vz = 0; for (let i = 0; i < b.sens.length; i++) if (C.sensors[i].type === 'mouth') b.sens[i] = 0;
    } else if (b.s >= r.path.length) {
      const part = r.part; b.mode = 0; b.ramp = -1; this.ev.hit('ramp', part, b, Math.abs(b.V));
    }
  }
}

const fn = { x: 0, y: 0 };
/** Gap between a ball at (x, y) and the tapered bat at angle a. Normal (bat to ball) left in fn. */
function flipGap(f: Flipper, a: number, x: number, y: number): number {
  const c = cos(a), s = sin(a), dx = x - f.x, dy = y - f.y;
  const along = dx * c + dy * s, across = -dx * s + dy * c, sg = across >= 0 ? 1 : -1, ac = Math.abs(across);
  // flank normal in (along, |across|) space is (sn, cs)
  const k = along * f.cs - ac * f.sn;
  let la: number, lc: number, d: number;
  if (k < 0) { d = hypot(along, ac) || 1e-9; la = along / d; lc = ac / d; d -= f.r1; }
  else if (k > f.len * f.cs) { const q = along - f.len; d = hypot(q, ac) || 1e-9; la = q / d; lc = ac / d; d -= f.r2; }
  else { la = f.sn; lc = f.cs; d = along * f.sn + ac * f.cs - f.r1; }
  lc *= sg;
  fn.x = la * c - lc * s; fn.y = la * s + lc * c;
  return d - R;
}
