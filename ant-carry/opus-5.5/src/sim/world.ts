/**
 * The world: moves bodies, adds up forces, and runs each ant's mind once per step.
 *
 * Order of a step:
 *   1. every ant gets its Senses (senses.ts) and decides (ant.ts);
 *   2. ants that hold the load put their force on it;
 *   3. the load moves as a rigid body among the walls (load.ts);
 *   4. loose ants walk.
 * The world itself never looks at how well things are going. `through` is a score for the onlooker;
 * nothing in the simulation reads it.
 */
import * as M from './math.ts';
import { NEST, PARTS, ROOM, SPOTS, WALLS, WALL_THICK, WALL_X } from './arena.ts';
import { BODY, Mode, RULES, letGo, takeHold, think } from './ant.ts';
import type { Act, Ant, Senses } from './ant.ts';
import { Load } from './load.ts';
import { Rng } from './rng.ts';
import { SENSE, blankSenses, gripRoom, senseHolding, senseLoose, sniff } from './senses.ts';

export const DT = 1 / 30;
export const MAX_ANTS = 600;
export const DEFAULT_ANTS = 180;

export const MUSCLE = {
  pull: 3.0, // dyn, what one ant can haul
  walk: 1.15, // cm/s at which a hauling ant has no force left
  hang: 0.35, // dyn per cm/s, drag of an ant that only holds on
  lift: 2.2, // dyn taken off the floor by a lifting ant
  liftPull: 0.8, // dyn taken off by a pulling ant
  cone: 1.25, // rad, how far from straight out an ant can haul
  warmUp: 0.4, // s to get a proper stance
};

const HOLD_RADIUS = 0.17;
const CELL = 0.5;
const GX = Math.ceil((ROOM.x1 - ROOM.x0) / CELL);
const GY = Math.ceil((ROOM.y1 - ROOM.y0) / CELL);

/** Smallest turn from one heading to another. */
function turnTo(from: number, to: number): number {
  let d = (to - from) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  else if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

export class World {
  readonly seed: number;
  readonly rng: Rng;
  readonly load = new Load();
  ants: Ant[] = [];
  /** Which ant is at each place on the load's edge, -1 for none. */
  readonly taken = new Int32Array(SPOTS.length).fill(-1);
  time = 0;
  steps = 0;
  /** Slits the whole load has cleared. For the onlooker only. */
  through = 0;
  done = false;
  clearedAt: number[] = [];
  private nextId = 1;
  private readonly byId = new Map<number, Ant>();
  private readonly senses: Senses = blankSenses();
  private readonly act: Act = { release: false, grab: false, climb: false, turnX: 0, turnY: 0 };
  private readonly head = new Int32Array(GX * GY);
  private readonly link = new Int32Array(MAX_ANTS + 8);

  constructor(seed: number, count = DEFAULT_ANTS) {
    this.seed = seed;
    this.rng = new Rng(seed);
    const r = this.rng;
    for (;;) {
      const x = r.range(ROOM.x0 + 2.5, WALL_X[0] - 2.5);
      const y = r.range(-4, 4);
      // Anywhere in the first room, and the wrong way round: the stem points more or less at the walls.
      const a = r.range(-1.1, 1.1);
      this.load.place(x, y, a);
      if (!Load.blocked(x, y, a) && this.load.spanX()[1] < WALL_X[0] - 0.3) break;
    }
    // The colony is already at work: most of the edge is taken, the rest of the ants are about.
    const order = SPOTS.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r.next() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const holding = Math.min(Math.floor(count * 0.6), Math.floor(order.length * 0.75));
    for (let i = 0; i < count; i++) {
      const ant = this.add(0, 0);
      if (!ant) break;
      if (i < holding) {
        const spot = SPOTS[order[i]];
        ant.x = this.gripX(spot.x, spot.y);
        ant.y = this.gripY(spot.x, spot.y);
        sniff(ant.x, ant.y, this.senses, r);
        this.attach(ant, order[i], this.senses.scentX, this.senses.scentY);
        // They have been at it for a while already.
        ant.shift = r.wait(RULES.shift);
        ant.fresh = r.next();
      } else {
        const p = this.freeFloor(r.next() < 0.75 ? WALL_X[0] : ROOM.x1);
        ant.x = p[0];
        ant.y = p[1];
      }
    }
  }

  private gripX(lx: number, ly: number) {
    return this.load.x + this.load.cos * lx - this.load.sin * ly;
  }
  private gripY(lx: number, ly: number) {
    return this.load.y + this.load.sin * lx + this.load.cos * ly;
  }

  /** A random clear place on the floor, left of maxX. */
  private freeFloor(maxX: number): [number, number] {
    const r = this.rng;
    for (let k = 0; k < 200; k++) {
      const x = r.range(ROOM.x0 + 0.3, maxX - 0.3);
      const y = r.range(ROOM.y0 + 0.3, ROOM.y1 - 0.3);
      if (!this.inWall(x, y, 0.15) && !this.onLoad(x, y, 0.15)) return [x, y];
    }
    return [NEST.x, NEST.y];
  }

  inWall(x: number, y: number, pad: number): boolean {
    for (let i = 0; i < WALLS.length; i++) {
      const w = WALLS[i];
      if (x > w.x0 - pad && x < w.x1 + pad && y > w.y0 - pad && y < w.y1 + pad) return true;
    }
    return false;
  }

  onLoad(x: number, y: number, pad: number): boolean {
    const rx = x - this.load.x;
    const ry = y - this.load.y;
    const lx = this.load.cos * rx + this.load.sin * ry;
    const ly = this.load.cos * ry - this.load.sin * rx;
    for (let i = 0; i < PARTS.length; i++) {
      const p = PARTS[i];
      if (lx > p.x0 - pad && lx < p.x1 + pad && ly > p.y0 - pad && ly < p.y1 + pad) return true;
    }
    return false;
  }

  /** Put one loose ant on the floor. Returns null when the room is full. */
  add(x: number, y: number): Ant | null {
    if (this.ants.length >= MAX_ANTS) return null;
    const r = this.rng;
    const a = r.range(-Math.PI, Math.PI);
    const ant: Ant = {
      id: this.nextId++,
      mode: Mode.Search,
      x, y, heading: a, spot: -1, lx: 0, ly: 0,
      wantX: M.cos(a), wantY: M.sin(a),
      fresh: 1, fed: 0, patience: RULES.patience * r.range(0.4, 1.6), stubborn: 0,
      side: r.next() < 0.5 ? -1 : 1, shift: 0, rest: 0,
      backX: 0, backY: 0, trust: 0, outbound: 0,
      speed: 0, since: 0,
    };
    this.ants.push(ant);
    this.byId.set(ant.id, ant);
    return ant;
  }

  /** Put an ant down by hand: on the floor, or on the load if that is where it lands. */
  drop(x: number, y: number): Ant | null {
    if (this.inWall(x, y, 0.1)) return null;
    const ant = this.add(x, y);
    if (ant && this.onLoad(x, y, 0.05)) this.climb(ant);
    return ant;
  }

  /** New ants come out of the nest and walk away from it. */
  addFromNest() {
    const r = this.rng;
    const ant = this.add(NEST.x + r.range(-0.25, 0.25), NEST.y + r.range(-0.25, 0.25));
    if (ant) ant.outbound = r.range(25, 60);
  }

  remove(ant: Ant) {
    const i = this.ants.indexOf(ant);
    if (i < 0) return;
    if (ant.spot >= 0) this.taken[ant.spot] = -1;
    this.ants.splice(i, 1);
    this.byId.delete(ant.id);
  }

  find(id: number): Ant | undefined {
    return this.byId.get(id);
  }

  private attach(ant: Ant, spot: number, sx: number, sy: number) {
    takeHold(ant, this.rng, sx, sy);
    ant.spot = spot;
    this.taken[spot] = ant.id;
  }

  private detach(ant: Ant) {
    const s = SPOTS[ant.spot];
    this.taken[ant.spot] = -1;
    ant.spot = -1;
    letGo(ant, this.rng);
    const { load } = this;
    const nx = load.cos * s.nx - load.sin * s.ny;
    const ny = load.sin * s.nx + load.cos * s.ny;
    const gx = this.gripX(s.x, s.y);
    const gy = this.gripY(s.x, s.y);
    if (gripRoom(gx, gy, nx, ny) < SENSE.roomNeeded || this.inWall(gx + nx * 0.17, gy + ny * 0.17, 0.1)) {
      // No floor to stand on: up onto the load.
      ant.mode = Mode.Climb;
      ant.lx = s.x - s.nx * 0.12;
      ant.ly = s.y - s.ny * 0.12;
    } else {
      ant.x = gx + nx * 0.2;
      ant.y = gy + ny * 0.2;
    }
    ant.wantX = nx;
    ant.wantY = ny;
  }

  step() {
    const dt = DT;
    const { load, rng, senses, act } = this;
    this.hash();
    load.begin();

    for (let i = 0; i < this.ants.length; i++) {
      const ant = this.ants[i];
      if (ant.spot >= 0) {
        const spot = SPOTS[ant.spot];
        const rx = load.cos * spot.x - load.sin * spot.y;
        const ry = load.sin * spot.x + load.cos * spot.y;
        const nx = load.cos * spot.nx - load.sin * spot.ny;
        const ny = load.sin * spot.nx + load.cos * spot.ny;
        const gx = load.x + rx;
        const gy = load.y + ry;
        const vx = load.vx - load.va * ry;
        const vy = load.vy + load.va * rx;
        senseHolding(ant, gx, gy, nx, ny, vx, vy, senses, rng);
        think(ant, senses, act, rng, dt);
        if (act.release) {
          this.detach(ant);
          continue;
        }
        // The body leans toward the want, as far as it can from straight out.
        let bx = nx;
        let by = ny;
        if (ant.mode === Mode.Pull) {
          const along = ant.wantX * -ny + ant.wantY * nx;
          const out = ant.wantX * nx + ant.wantY * ny;
          const lean = Math.max(-MUSCLE.cone, Math.min(MUSCLE.cone, M.atan2(along, out)));
          const c = M.cos(lean);
          const s = M.sin(lean);
          bx = nx * c - ny * s;
          by = ny * c + nx * s;
          const f = MUSCLE.pull * Math.min(1, ant.since / MUSCLE.warmUp);
          load.grip(rx, ry, bx * f, by * f, f / MUSCLE.walk);
          load.raise(MUSCLE.liftPull);
        } else {
          // Lifting: no haul, so the stance is only a matter of comfort.
          const lean = 0.5 * M.sin(ant.id * ant.id * 1.7 + this.time * 0.15);
          bx = nx - ny * lean;
          by = ny + nx * lean;
          load.grip(rx, ry, 0, 0, MUSCLE.hang);
          load.raise(MUSCLE.lift * Math.min(1, ant.since / MUSCLE.warmUp));
        }
        this.pose(ant, gx, gy, nx, ny, bx, by, dt);
      } else {
        senseLoose(ant, load, senses, rng);
        this.neighbours(ant, i);
        let spot = -1;
        if (senses.loadNear && senses.loadDist < HOLD_RADIUS) {
          spot = this.freeSpot(ant);
          senses.holdHere = spot >= 0;
        }
        think(ant, senses, act, rng, dt);
        if (act.grab && spot >= 0) this.attach(ant, spot, senses.scentX, senses.scentY);
        else if (act.climb) this.climb(ant);
        else this.walk(ant, act, dt);
      }
    }

    load.step(dt);
    this.time += dt;
    this.steps++;
    this.score();
  }

  /** Where the body of a holding ant is drawn: behind its grip, swung aside if a wall is in the way. */
  private pose(ant: Ant, gx: number, gy: number, nx: number, ny: number, bx: number, by: number, dt: number) {
    const cur = ant.heading + Math.PI;
    let target = M.atan2(by, bx);
    const L = BODY * 1.02;
    if (this.inWall(gx + bx * L, gy + by * L, 0.02)) {
      const base = M.atan2(ny, nx);
      for (let k = 1; k <= 8; k++) {
        const a = base + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.35;
        if (!this.inWall(gx + M.cos(a) * L, gy + M.sin(a) * L, 0.02)) {
          target = a;
          break;
        }
      }
    }
    const d = turnTo(cur, target);
    const a = cur + d * Math.min(1, dt * 7);
    ant.heading = a - Math.PI;
    ant.x = gx + M.cos(a) * BODY * 0.5;
    ant.y = gy + M.sin(a) * BODY * 0.5;
    ant.speed = 0;
  }

  private freeSpot(ant: Ant): number {
    const { load } = this;
    const rx = ant.x - load.x;
    const ry = ant.y - load.y;
    const lx = load.cos * rx + load.sin * ry;
    const ly = load.cos * ry - load.sin * rx;
    let best = -1;
    let bd = 0.2 * 0.2;
    for (let i = 0; i < SPOTS.length; i++) {
      if (this.taken[i] >= 0) continue;
      const s = SPOTS[i];
      const dx = s.x - lx;
      const dy = s.y - ly;
      const d = dx * dx + dy * dy;
      if (d < bd) {
        const nx = load.cos * s.nx - load.sin * s.ny;
        const ny = load.sin * s.nx + load.cos * s.ny;
        if (gripRoom(this.gripX(s.x, s.y), this.gripY(s.x, s.y), nx, ny) >= SENSE.roomNeeded) {
          bd = d;
          best = i;
        }
      }
    }
    return best;
  }

  private climb(ant: Ant) {
    const { load } = this;
    const rx = ant.x - load.x;
    const ry = ant.y - load.y;
    const lx = load.cos * rx + load.sin * ry;
    const ly = load.cos * ry - load.sin * rx;
    let bd = Infinity;
    for (const p of PARTS) {
      const qx = Math.max(p.x0 + 0.1, Math.min(p.x1 - 0.1, lx));
      const qy = Math.max(p.y0 + 0.1, Math.min(p.y1 - 0.1, ly));
      const d = (qx - lx) * (qx - lx) + (qy - ly) * (qy - ly);
      if (d < bd) {
        bd = d;
        ant.lx = qx;
        ant.ly = qy;
      }
    }
    const tx = load.cos * (ant.lx - lx) - load.sin * (ant.ly - ly);
    const ty = load.sin * (ant.lx - lx) + load.cos * (ant.ly - ly);
    const l = M.length(tx, ty) || 1;
    ant.wantX = tx / l;
    ant.wantY = ty / l;
    ant.mode = Mode.Climb;
    ant.since = 0;
    ant.x = this.gripX(ant.lx, ant.ly);
    ant.y = this.gripY(ant.lx, ant.ly);
  }

  /** Legs of a loose ant: turn toward where it wants to go, walk, and be stopped by what is solid. */
  private walk(ant: Ant, act: Act, dt: number) {
    const { load, rng } = this;
    const target = M.atan2(act.turnY, act.turnX);
    const d = turnTo(ant.heading, target);
    ant.heading += d * Math.min(1, dt * 9);
    const pace = RULES.walk * (0.75 + 0.5 * ((ant.id * 0.618) % 1)) * (Math.abs(d) > 1.2 ? 0.35 : 1);
    ant.speed += (pace - ant.speed) * Math.min(1, dt * 5);
    const ux = M.cos(ant.heading) * ant.speed * dt;
    const uy = M.sin(ant.heading) * ant.speed * dt;

    if (ant.mode === Mode.Climb) {
      const lx = ant.lx + load.cos * ux + load.sin * uy;
      const ly = ant.ly + load.cos * uy - load.sin * ux;
      let on = false;
      for (const p of PARTS) if (lx > p.x0 && lx < p.x1 && ly > p.y0 && ly < p.y1) on = true;
      if (on) {
        ant.lx = lx;
        ant.ly = ly;
      } else {
        // At the edge: climb down if there is floor to stand on, else turn back.
        const ox = this.gripX(lx, ly) + M.cos(ant.heading) * 0.15;
        const oy = this.gripY(lx, ly) + M.sin(ant.heading) * 0.15;
        if (!this.inWall(ox, oy, 0.12) && !this.onLoad(ox, oy, 0.02)) {
          ant.mode = Mode.Search;
          ant.since = 0;
          ant.x = ox;
          ant.y = oy;
          return;
        }
        const a = rng.range(-Math.PI, Math.PI);
        ant.wantX = M.cos(a);
        ant.wantY = M.sin(a);
        ant.heading = a;
      }
      ant.x = this.gripX(ant.lx, ant.ly);
      ant.y = this.gripY(ant.lx, ant.ly);
      return;
    }

    const x0 = ant.x;
    const y0 = ant.y;
    // Ants are not solid to each other, but they do shoulder their way apart.
    const shove = 0.9 * dt;
    ant.x += ux + Math.max(-1, Math.min(1, this.senses.crowdX)) * shove;
    ant.y += uy + Math.max(-1, Math.min(1, this.senses.crowdY)) * shove;
    // The load is solid: stay at its edge.
    const pad = 0.09;
    const rx = ant.x - load.x;
    const ry = ant.y - load.y;
    if (rx * rx + ry * ry < 30) {
      const lx = load.cos * rx + load.sin * ry;
      const ly = load.cos * ry - load.sin * rx;
      let outX = lx;
      let outY = ly;
      for (let i = 0; i < PARTS.length; i++) {
        const p = PARTS[i];
        if (outX > p.x0 - pad && outX < p.x1 + pad && outY > p.y0 - pad && outY < p.y1 + pad) {
          const l = outX - (p.x0 - pad);
          const r = p.x1 + pad - outX;
          const b = outY - (p.y0 - pad);
          const t = p.y1 + pad - outY;
          const m = Math.min(l, r, b, t);
          if (m === l) outX = p.x0 - pad;
          else if (m === r) outX = p.x1 + pad;
          else if (m === b) outY = p.y0 - pad;
          else outY = p.y1 + pad;
        }
      }
      if (outX !== lx || outY !== ly) {
        ant.x = this.gripX(outX, outY);
        ant.y = this.gripY(outX, outY);
      }
    }
    for (let i = 0; i < WALLS.length; i++) {
      const w = WALLS[i];
      const p = 0.1;
      if (ant.x > w.x0 - p && ant.x < w.x1 + p && ant.y > w.y0 - p && ant.y < w.y1 + p) {
        const l = ant.x - (w.x0 - p);
        const r = w.x1 + p - ant.x;
        const b = ant.y - (w.y0 - p);
        const t = w.y1 + p - ant.y;
        const m = Math.min(l, r, b, t);
        if (m === l) ant.x = w.x0 - p;
        else if (m === r) ant.x = w.x1 + p;
        else if (m === b) ant.y = w.y0 - p;
        else ant.y = w.y1 + p;
      }
    }
    // The nest hole: ants coming out may cross it, the others go round.
    if (ant.outbound <= 0) {
      const dx = ant.x - NEST.x;
      const dy = ant.y - NEST.y;
      const d = M.length(dx, dy);
      if (d < NEST.r && d > 0) {
        ant.x = NEST.x + (dx / d) * NEST.r;
        ant.y = NEST.y + (dy / d) * NEST.r;
      }
    }
    if (this.onLoad(ant.x, ant.y, 0)) this.climb(ant); // caught between load and wall
    ant.backX -= ant.x - x0;
    ant.backY -= ant.y - y0;
  }

  private hash() {
    this.head.fill(-1);
    for (let i = 0; i < this.ants.length; i++) {
      const c = this.cell(this.ants[i].x, this.ants[i].y);
      this.link[i] = this.head[c];
      this.head[c] = i;
    }
  }

  private cell(x: number, y: number): number {
    const i = Math.max(0, Math.min(GX - 1, Math.floor((x - ROOM.x0) / CELL)));
    const j = Math.max(0, Math.min(GY - 1, Math.floor((y - ROOM.y0) / CELL)));
    return i * GY + j;
  }

  /** Shoves from ants that are nearly touching. */
  private neighbours(ant: Ant, self: number) {
    const near = BODY * 0.8;
    let cx = 0;
    let cy = 0;
    const i0 = Math.max(0, Math.floor((ant.x - near - ROOM.x0) / CELL));
    const i1 = Math.min(GX - 1, Math.floor((ant.x + near - ROOM.x0) / CELL));
    const j0 = Math.max(0, Math.floor((ant.y - near - ROOM.y0) / CELL));
    const j1 = Math.min(GY - 1, Math.floor((ant.y + near - ROOM.y0) / CELL));
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++)
        for (let k = this.head[i * GY + j]; k >= 0; k = this.link[k]) {
          if (k === self || k >= this.ants.length) continue;
          const o = this.ants[k];
          const dx = ant.x - o.x;
          const dy = ant.y - o.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < near * near && d2 > 1e-8) {
            const d = Math.sqrt(d2);
            const w = (1 - d / near) / d;
            cx += dx * w;
            cy += dy * w;
          }
        }
    this.senses.crowdX = cx;
    this.senses.crowdY = cy;
  }

  private score() {
    const [lo, hi] = this.load.spanX();
    const was = this.through;
    if (this.through < 1 && lo > WALL_X[0] + WALL_THICK) this.through = 1;
    if (this.through === 1 && lo > WALL_X[1] + WALL_THICK) this.through = 2;
    if (this.through === 1 && hi < WALL_X[0]) this.through = 0;
    if (this.through > was) this.clearedAt[this.through - 1] = this.time;
    if (this.through === 2) this.done = true;
  }
}
