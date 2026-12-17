// Simulation orchestrator: owns the world, the load, the ant crowd, the
// fixed-timestep loop and the bookkeeping (slits cleared, delivery, events).
// Runs headless in Node (for the seed harness) and in the browser.

import { makeRng } from './rng.js';
import {
  ROOM, WALL1_X, WALL2_Y, WALL_T, BOUND_T, NEST, LOAD_SHAPE,
  makeWalls, loadOutline, localToWorld,
} from './world.js';
import { createLoad, integrateLoad, collideLoad, loadRectCorners } from './load.js';
import { createAnt, updateSeekingAnt, updateHaulingAnt, releaseAnt, SEEK, HAUL } from './ants.js';

const LOAD_SHAPE_CROSS = LOAD_SHAPE.crossbar;
const LOAD_SHAPE_STEM = LOAD_SHAPE.stem;

export const PARAMS = {
  dt: 1 / 120,
  // ants
  antSpeed: 42,
  antRadius: 3.2,
  gripRange: 9,
  senseR: 34,
  sepR: 13,
  wallSenseR: 20,
  capFrac: 0.45,
  grabRate: 3.5,
  cooldown: [2, 5],
  fatigue: [7, 16],
  forceBase: 4.0,
  // load physics
  staticFriction: 45,
  kineticFriction: 30,
  viscous: 4.5,
  tauStatic: 60,
  tauKinetic: 34,
  angViscous: 1900,
  restitution: 0.02,
  wallFriction: 0.22,
  // stuck response
  stallSpeed: 2.2,
  strainDecay: 0.6,
  decision: [0.7, 1.5],
  behOpening: 0.55,
  behBackoff: 0.30,
  behSlide: 0.15,
  behAngle: 0.08,
  openingSenseR: 46,
  openingProbe: 18,
  openingDur: [1.2, 2.8],
  behAngleNoWall: 0.45,
  behReverseNoWall: 0.25,
  reverseDur: [0.8, 2.0],
  angleDur: [0.9, 2.2],
  slideDur: [1.5, 3.5],
  backoffDur: [0.8, 1.8],
  angleRange: [40, 115],
  // steering weights
  wSeekScent: 0.35,
  wSeekWander: 0.55,
  wSeekLoad: 1.0,
  wSep: 0.85,
  wWall: 0.6,
  wHaulScent: 0.55,
  wHaulWander: 0.45,
  wBeh: 1.6,
  wBehOpening: 2.4,
};

const CELL = 40;
const COLS = Math.ceil(ROOM.w / CELL);
const ROWS = Math.ceil(ROOM.h / CELL);

export class Sim {
  constructor(opts = {}) {
    this.P = { ...PARAMS, ...(opts.params || {}) };
    this.seed = opts.seed ?? 1;
    this.antCount = opts.antCount ?? 200;
    this.reset(this.seed, this.antCount);
  }

  reset(seed, antCount) {
    this.seed = seed;
    this.antCount = antCount;
    this.rng = makeRng(seed);
    this.walls = makeWalls();
    this.outlineLocal = loadOutline();
    this.worldOutline = new Float64Array(16);

    const rng = this.rng;
    const lx = 210;
    const ly = 337 + rng.range(-30, 30);
    const la = rng.range(0, Math.PI * 2);
    this.load = createLoad(lx, ly, la);

    this.ants = [];
    this.grippers = 0;
    this.antCap = Math.ceil(this.antCount * this.P.capFrac);
    for (let i = 0; i < this.antCount; i++) {
      this.ants.push(this.spawnAnt(rng, lx, ly));
    }

    this.time = 0;
    this.through = 0;
    this.done = false;
    this.delivered = false;
    this.lastHit = 0;       // decaying wall-impact strength (for audio/UI)
    this.curForce = 0;      // force ants applied last step
    this.jamTimer = 0;
    this.jammed = false;
    this.stats = { hauling: 0, stuck: 0, reversing: 0, angling: 0, seeking: 0, orbiting: 0 };
    this.events = {
      grips: 0, releases: 0, reverses: 0, angleShifts: 0, slides: 0, backoffs: 0, openings: 0, wallHits: 0, jams: 0,
      through1: null, through2: null, doneT: null, deliveredT: null,
    };

    // spatial hash for neighbour queries
    this.gridHead = new Int32Array(COLS * ROWS);
    this.gridNext = new Int32Array(this.ants.length + 64);
  }

  spawnAnt(rng, nearX, nearY) {
    let x = 0, y = 0;
    for (let tries = 0; tries < 24; tries++) {
      if (rng.next() < 0.6) {
        const r = rng.range(40, 170);
        const th = rng.range(0, Math.PI * 2);
        x = nearX + Math.cos(th) * r;
        y = nearY + Math.sin(th) * r;
      } else {
        x = rng.range(30, 490);
        y = rng.range(30, ROOM.h - 30);
      }
      x = Math.max(BOUND_T + 6, Math.min(ROOM.w - BOUND_T - 6, x));
      y = Math.max(BOUND_T + 6, Math.min(ROOM.h - BOUND_T - 6, y));
      // reject if inside a wall or the load
      let ok = true;
      for (const w of this.walls) {
        if (x > w.x0 - 4 && x < w.x1 + 4 && y > w.y0 - 4 && y < w.y1 + 4) { ok = false; break; }
      }
      if (ok) {
        // crude load check: distance from load centroid
        const d = Math.hypot(x - this.load.x, y - this.load.y);
        if (d < 75) ok = false;
      }
      if (ok) break;
    }
    const a = createAnt(rng, x, y, this._nextId = (this._nextId || 0) + 1);
    return a;
  }

  setAntCount(n) {
    n = Math.max(10, Math.min(500, Math.round(n)));
    this.antCount = n;
    this.antCap = Math.ceil(n * this.P.capFrac);
    while (this.ants.length < n) {
      this.ants.push(this.spawnAnt(this.rng, this.load.x, this.load.y));
    }
    while (this.ants.length > n) {
      const i = Math.floor(this.rng.next() * this.ants.length);
      const a = this.ants[i];
      if (a.state === HAUL) this.grippers--;
      this.ants.splice(i, 1);
    }
  }

  addAnt(x, y) {
    if (this.ants.length >= 500) return null;
    const a = createAnt(this.rng, x, y, this._nextId = (this._nextId || 0) + 1);
    this.pushAntOutOfWalls(a);
    this.pushAntOutOfLoad(a);
    this.ants.push(a);
    this.antCount = this.ants.length;
    this.antCap = Math.ceil(this.antCount * this.P.capFrac);
    return a;
  }

  removeNearest(x, y, r) {
    let best = -1, bd = r * r;
    for (let i = 0; i < this.ants.length; i++) {
      const a = this.ants[i];
      const d2 = (a.x - x) ** 2 + (a.y - y) ** 2;
      if (d2 < bd) { bd = d2; best = i; }
    }
    if (best >= 0) {
      const a = this.ants[best];
      if (a.state === HAUL) this.grippers--;
      this.ants.splice(best, 1);
      this.antCount = this.ants.length;
      this.antCap = Math.ceil(this.antCount * this.P.capFrac);
      return a;
    }
    return null;
  }

  // ---- spatial hash ----
  rebuildGrid() {
    this.gridHead.fill(-1);
    if (this.gridNext.length < this.ants.length) {
      this.gridNext = new Int32Array(this.ants.length + 64);
    }
    for (let i = 0; i < this.ants.length; i++) {
      const a = this.ants[i];
      const cx = Math.max(0, Math.min(COLS - 1, Math.floor(a.x / CELL)));
      const cy = Math.max(0, Math.min(ROWS - 1, Math.floor(a.y / CELL)));
      const cell = cy * COLS + cx;
      this.gridNext[i] = this.gridHead[cell];
      this.gridHead[cell] = i;
    }
  }

  forEachNeighbor(a, cb) {
    const cx = Math.max(0, Math.min(COLS - 1, Math.floor(a.x / CELL)));
    const cy = Math.max(0, Math.min(ROWS - 1, Math.floor(a.y / CELL)));
    for (let gy = Math.max(0, cy - 1); gy <= Math.min(ROWS - 1, cy + 1); gy++) {
      for (let gx = Math.max(0, cx - 1); gx <= Math.min(COLS - 1, cx + 1); gx++) {
        let i = this.gridHead[gy * COLS + gx];
        while (i !== -1) {
          const b = this.ants[i];
          if (b !== a) cb(b);
          i = this.gridNext[i];
        }
      }
    }
  }

  // ---- ant collisions (hard) ----
  pushAntOutOfWalls(a) {
    const r = this.P.antRadius;
    for (const w of this.walls) {
      const cx = Math.max(w.x0, Math.min(w.x1, a.x));
      const cy = Math.max(w.y0, Math.min(w.y1, a.y));
      let dx = a.x - cx, dy = a.y - cy;
      let d = Math.hypot(dx, dy);
      if (d < r) {
        if (d < 0.0001) {
          // centre inside the rect: push along smallest axis
          const dl = a.x - w.x0, dr = w.x1 - a.x, db = a.y - w.y0, dt2 = w.y1 - a.y;
          const m = Math.min(dl, dr, db, dt2);
          if (m === dl) a.x = w.x0 - r;
          else if (m === dr) a.x = w.x1 + r;
          else if (m === db) a.y = w.y0 - r;
          else a.y = w.y1 + r;
        } else {
          a.x = cx + (dx / d) * r;
          a.y = cy + (dy / d) * r;
        }
      }
    }
    // keep inside room
    a.x = Math.max(BOUND_T + r, Math.min(ROOM.w - BOUND_T - r, a.x));
    a.y = Math.max(BOUND_T + r, Math.min(ROOM.h - BOUND_T - r, a.y));
  }

  pushAntOutOfLoad(a) {
    if (a.state === HAUL) return;
    const r = this.P.antRadius;
    const load = this.load;
    const c = Math.cos(load.a), s = Math.sin(load.a);
    const dx = a.x - load.x, dy = a.y - load.y;
    const lx = c * dx + s * dy;
    const ly = -s * dx + c * dy;
    for (const rect of [LOAD_SHAPE_CROSS, LOAD_SHAPE_STEM]) {
      const qx = Math.max(rect.cx - rect.hw, Math.min(rect.cx + rect.hw, lx));
      const qy = Math.max(rect.cy - rect.hh, Math.min(rect.cy + rect.hh, ly));
      const ddx = lx - qx, ddy = ly - qy;
      const d = Math.hypot(ddx, ddy);
      if (d < r) {
        let nlx, nly;
        if (d < 0.0001) {
          // inside: push out nearest edge
          const dl = lx - (rect.cx - rect.hw), dr = (rect.cx + rect.hw) - lx;
          const db = ly - (rect.cy - rect.hh), dtp = (rect.cy + rect.hh) - ly;
          const m = Math.min(dl, dr, db, dtp);
          if (m === dl) { nlx = -1; nly = 0; }
          else if (m === dr) { nlx = 1; nly = 0; }
          else if (m === db) { nlx = 0; nly = -1; }
          else { nlx = 0; nly = 1; }
        } else {
          nlx = ddx / d; nly = ddy / d;
        }
        // push out in world frame
        const wx = c * nlx - s * nly, wy = s * nlx + c * nly;
        a.x += wx * (r - d + 0.05);
        a.y += wy * (r - d + 0.05);
      }
    }
  }

  // ---- main step ----
  step() {
    const P = this.P;
    const dt = P.dt;
    this.rebuildGrid();

    // ants act first, accumulating forces on the load
    for (const a of this.ants) {
      if (a.state === HAUL) updateHaulingAnt(a, this, dt, this.rng);
      else updateSeekingAnt(a, this, dt, this.rng);
    }

    this.curForce = Math.hypot(this.load.Fx, this.load.Fy);
    this.lastFx = this.load.Fx; this.lastFy = this.load.Fy; this.lastTz = this.load.Tz;
    integrateLoad(this.load, P, dt);
    const hit = collideLoad(this.load, this.walls, P);
    if (hit > 30) {
      this.events.wallHits++;
      this.lastHit = Math.min(1, this.lastHit + hit / 400);
    }
    this.lastHit *= 0.92;

    // refresh world outline + hauling ant positions ride the new load pose
    const c = Math.cos(this.load.a), s = Math.sin(this.load.a);
    for (let k = 0; k < 8; k++) {
      const ox = this.outlineLocal[k][0], oy = this.outlineLocal[k][1];
      this.worldOutline[k * 2] = this.load.x + c * ox - s * oy;
      this.worldOutline[k * 2 + 1] = this.load.y + s * ox + c * oy;
    }

    // slits cleared (monotonic): whole load past a wall line
    let minX1 = Infinity, minY2 = Infinity;
    for (let k = 0; k < 8; k++) {
      const x = this.worldOutline[k * 2], y = this.worldOutline[k * 2 + 1];
      if (x < minX1) minX1 = x;
      if (y < minY2) minY2 = y;
    }
    if (minX1 > WALL1_X + WALL_T / 2 + 2 && this.through < 1) {
      this.through = 1;
      this.events.through1 = this.time;
    }
    if (minY2 > WALL2_Y + WALL_T / 2 + 2 && this.through < 2) {
      this.through = 2;
      this.events.through2 = this.time;
      this.done = true;
      this.events.doneT = this.time;
    }

    // delivery at the nest
    if (!this.delivered) {
      const d = Math.hypot(this.load.x - NEST.x, this.load.y - NEST.y);
      if (d < NEST.r && this.through >= 2) {
        this.delivered = true;
        this.events.deliveredT = this.time;
      }
    }

    // jam tracking (for UI / film warm-up): slow + hard-pushed
    const speed = Math.hypot(this.load.vx, this.load.vy);
    if (speed < 1.5 && this.curForce > P.staticFriction * 0.7) {
      this.jamTimer += dt;
      if (this.jamTimer > 2.5 && !this.jammed) {
        this.jammed = true;
        this.events.jams++;
      }
    } else {
      this.jamTimer = 0;
      this.jammed = false;
    }

    // stats
    let hauling = 0, stuck = 0, reversing = 0, angling = 0, seeking = 0, orbiting = 0;
    for (const a of this.ants) {
      if (a.state === HAUL) {
        hauling++;
        if (a.stuck) stuck++;
        if (a.beh === 'reverse') reversing++;
        if (a.beh === 'angle') angling++;
      } else {
        seeking++;
        const d = Math.hypot(a.x - this.load.x, a.y - this.load.y);
        if (d < this.P.senseR + 10 && this.grippers >= this.antCap) orbiting++;
      }
    }
    this.stats.hauling = hauling;
    this.stats.stuck = stuck;
    this.stats.reversing = reversing;
    this.stats.angling = angling;
    this.stats.seeking = seeking;
    this.stats.orbiting = orbiting;

    this.time += dt;
  }

  snapshot() {
    return {
      seed: this.seed,
      time: this.time,
      through: this.through,
      done: this.done,
      delivered: this.delivered,
      ants: this.ants.length,
      hauling: this.stats.hauling,
      stuck: this.stats.stuck,
      jammed: this.jammed,
    };
  }
}