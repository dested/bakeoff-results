/**
 * The world: one load, the walls, the scent and the crowd. Each step it
 *   1. measures each ant's surroundings and hands them over, body-relative,
 *   2. lets each ant decide (brain.ts),
 *   3. turns the decisions into forces on the load and lets physics act.
 * It never looks at progress and never helps.
 */
import { atan2, cos, exp, hypot, sin, sq } from './exact.ts';
import {
  ANTENNA_F, ANTENNA_L, FEELER, LOAD_SMELL, carry, newMind, onBite, onLetGo, walk,
  type GripSenses, type Mind, type WalkSenses,
} from './brain.ts';
import { Load } from './body.ts';
import { Rng } from './rng.ts';
import { ROOM, SLIT, SOLIDS, T_BOXES, T_EDGES, WALL1, WALL2, scentAt } from './room.ts';

export const DT = 1 / 60;
export const ANT = 0.3;             // body length, cm
const THINK = 3;                    // an ant decides every third step
const PULL = 1;                     // force of one ant, arbitrary units
const PULL_SPEED = 1.6;             // cm/s at which a pulling ant adds nothing
const DRY = 9, DRY_LIFTED = 2.5;    // floor friction, and what is left when well lifted
const DRAG = 16;                    // viscous drag
const SPACING = 0.2;                // closest two ants can bite
const NOISE = 0.01;                 // each smell reading is off by about this fraction
const DOOR = 1.15;                  // half-width of the nest door
const RADIUS = 0.1;                 // half-width of a walking ant

export interface Ant {
  id: number;
  x: number; y: number;             // head
  h: number;                        // heading: the way the head points
  mind: Mind;
  holding: boolean;
  pulling: boolean;
  gx: number; gy: number;           // grip point in the load's frame
  na: number;                       // outward normal there, load frame
  bend: number;                     // tail swing from that normal
  pull: number; swing: number;      // current action
  speed: number; turn: number;
  onTop: boolean;                   // walking across the top of the load
  gait: number;                     // distance walked, drives the legs
  indoors: number;                  // seconds left inside the nest, 0 when outside
}

/** Things that happened, for the page to draw and play. Nothing here is read back. */
export const BIT = 0, LET_GO = 1, CHANGED_MIND = 2;

const TAU = Math.PI * 2;
const wrap = (a: number): number => a - TAU * Math.floor((a + Math.PI) / TAU);

/** Is this point in a wall, or within `pad` of one? */
function insideWall(x: number, y: number, pad: number): boolean {
  if (x < ROOM.x0 + pad || x > ROOM.x1 - pad || y < ROOM.y0 + pad || y > ROOM.y1 - pad) return true;
  if (y < SLIT / 2 - pad && y > pad - SLIT / 2) return false;
  return (x > WALL1.x0 - pad && x < WALL1.x1 + pad) || (x > WALL2.x0 - pad && x < WALL2.x1 + pad);
}

/** Distance along a short feeler until it meets a wall. */
function feel(x: number, y: number, a: number): number {
  const dx = cos(a), dy = sin(a);
  if (!insideWall(x, y, FEELER)) return FEELER;
  for (let d = 0.12; d < FEELER; d += 0.12) if (insideWall(x + dx * d, y + dy * d, 0)) return d;
  return FEELER;
}

export class World {
  readonly seed: number;
  readonly rng: Rng;
  readonly load = new Load();
  ants: Ant[] = [];
  private holders: Ant[] = [];         // ants holding on when the step began
  steps = 0;
  /** Triples of kind, x, y since the page last emptied it. */
  events: number[] = [];
  /** The crowd's summed pull in the last step, for display. */
  netX = 0; netY = 0;
  private nextId = 0;
  private grip: GripSenses = { moveF: 0, moveL: 0, turn: 0, smellL: 0, smellR: 0, smellC: 0, bend: 0 };
  private around: WalkSenses = {
    smellL: 0, smellR: 0, smellC: 0, wallF: 0, wallL: 0, wallR: 0,
    load: false, loadF: 0, loadL: 0, spot: false,
  };
  private near = { dist: 0, x: 0, y: 0, gx: 0, gy: 0, na: 0 };

  constructor(seed: number, count: number) {
    this.seed = seed;
    this.rng = new Rng(seed);
    const r = this.rng, L = this.load;
    // The load starts somewhere in the left chamber, at any angle.
    do {
      L.x = r.range(ROOM.x0 + 2.5, -3.2); L.y = r.range(-4, 4); L.a = r.range(-Math.PI, Math.PI);
    } while (L.clearance() < 0.35);
    for (let i = 0; i < count; i++) {
      // Most of the colony is already around the load.
      let x: number, y: number;
      do {
        if (r.next() < 0.75) { const a = r.range(-Math.PI, Math.PI), d = r.range(0, 5); x = L.x + d * cos(a); y = L.y + d * sin(a); }
        else { x = r.range(ROOM.x0, ROOM.x1); y = r.range(ROOM.y0, ROOM.y1); }
      } while (insideWall(x, y, RADIUS));
      this.add(x, y);
    }
  }

  get time(): number { return this.steps * DT; }

  /** Put one ant on the floor. Returns false if a wall is there. */
  add(x: number, y: number): boolean {
    if (insideWall(x, y, RADIUS)) return false;
    this.ants.push({
      id: this.nextId++, x, y, h: this.rng.range(-Math.PI, Math.PI), mind: newMind(this.rng),
      holding: false, pulling: false, gx: 0, gy: 0, na: 0, bend: 0,
      pull: 0, swing: 0, speed: 0, turn: 0, onTop: false, gait: this.rng.range(0, 9), indoors: 0,
    });
    return true;
  }

  /** One more ant walks out of the nest door. */
  addFromNest(): void {
    if (this.add(ROOM.x1 - RADIUS * 1.5, this.rng.range(-DOOR, DOOR) * 0.9)) this.ants[this.ants.length - 1].h = Math.PI + this.rng.range(-1, 1);
  }

  /** Take ants away, those not holding the load first. */
  dismiss(n: number): void {
    const free = this.ants.filter(a => !a.holding), held = this.ants.filter(a => a.holding);
    const gone = new Set([...free, ...held].slice(0, n));
    this.ants = this.ants.filter(a => !gone.has(a));
  }

  removeNear(x: number, y: number, radius: number): number {
    const before = this.ants.length;
    this.ants = this.ants.filter(a => sq(a.x - x) + sq(a.y - y) > radius * radius);
    return before - this.ants.length;
  }

  step(): void {
    const L = this.load, dt = DT;
    const c = cos(L.a), s = sin(L.a);
    let lifting = 0;
    this.netX = this.netY = 0;
    this.holders.length = 0;
    for (const a of this.ants) if (a.holding) this.holders.push(a);

    for (let i = 0; i < this.ants.length; i++) {
      const a = this.ants[i];
      const think = (this.steps + a.id) % THINK === 0;
      if (a.indoors > 0) { this.stayIndoors(a); continue; }
      if (a.holding) {
        a.x = L.x + c * a.gx - s * a.gy; a.y = L.y + s * a.gx + c * a.gy;
        if (think) this.thinkHolding(a);
        if (!a.holding) continue;
        a.bend += a.swing * dt;
        if (!this.fitTail(a)) { this.letGo(a); continue; }
        if (a.pulling) {
          // Pull along the body, tail first; weaker the faster it already goes.
          const px = -cos(a.h), py = -sin(a.h);
          const along = (L.vx - L.w * (a.y - L.y)) * px + (L.vy + L.w * (a.x - L.x)) * py;
          const f = PULL * a.pull * Math.max(0, Math.min(1.3, 1 - along / PULL_SPEED));
          L.push(a.x, a.y, px * f, py * f);
          this.netX += px * f; this.netY += py * f;
        } else lifting++;
        a.gait += hypot(L.vx - L.w * (a.y - L.y), L.vy + L.w * (a.x - L.x)) * dt;
      } else {
        if (think) this.thinkWalking(a);
        if (a.holding) continue;
        this.moveWalker(a, c, s);
      }
    }
    if (this.steps % THINK === 0) this.spread();

    const dry = DRY_LIFTED + (DRY - DRY_LIFTED) * exp(-lifting / 8);
    L.step(dt, dry, DRAG);
    this.steps++;
  }

  // ---- what an ant is told ------------------------------------------------

  private smell(a: Ant, out: { smellL: number; smellR: number; smellC: number }): void {
    const c = cos(a.h), s = sin(a.h), r = this.rng;
    const fx = a.x + c * ANTENNA_F, fy = a.y + s * ANTENNA_F, lx = -s * ANTENNA_L, ly = c * ANTENNA_L;
    out.smellL = scentAt(fx + lx, fy + ly) * (1 + NOISE * r.gauss());
    out.smellR = scentAt(fx - lx, fy - ly) * (1 + NOISE * r.gauss());
    out.smellC = scentAt(a.x, a.y) * (1 + NOISE * r.gauss());
  }

  private feelHolding(a: Ant): GripSenses {
    const L = this.load, g = this.grip, c = cos(a.h), s = sin(a.h);
    const vx = L.vx - L.w * (a.y - L.y), vy = L.vy + L.w * (a.x - L.x);
    g.moveF = vx * c + vy * s; g.moveL = -vx * s + vy * c;
    g.turn = L.w + a.swing; g.bend = a.bend;
    this.smell(a, g);
    return g;
  }

  private thinkHolding(a: Ant): void {
    const act = carry(a.mind, this.feelHolding(a), DT * THINK, this.rng);
    a.pull = act.pull; a.swing = act.swing; a.pulling = act.pull > 0;
    if (act.changed) this.note(CHANGED_MIND, a);
    if (act.letGo) this.letGo(a);
  }

  private thinkWalking(a: Ant): void {
    const w = this.around, c = cos(a.h), s = sin(a.h);
    this.smell(a, w);
    w.wallF = feel(a.x, a.y, a.h); w.wallL = feel(a.x, a.y, a.h + 0.8); w.wallR = feel(a.x, a.y, a.h - 0.8);
    this.nearestRim(a.x, a.y);
    const n = this.near;
    w.load = n.dist < LOAD_SMELL;
    w.spot = false; w.loadF = w.loadL = 0;
    if (w.load) {
      const dx = n.x - a.x, dy = n.y - a.y;
      w.loadF = dx * c + dy * s; w.loadL = -dx * s + dy * c;
      w.spot = n.dist < 0.18 && this.spotFree(n.x, n.y, n.na + this.load.a);
    }
    const act = walk(a.mind, w, DT * THINK, this.rng);
    a.speed = act.speed; a.turn = act.turn;
    if (act.goIn && a.x > ROOM.x1 - 0.5 && Math.abs(a.y) < DOOR) {
      a.indoors = 4 + this.rng.wait(10); a.x = ROOM.x1 - RADIUS; a.speed = 0;
      return;
    }
    if (act.bite) {
      a.holding = true; a.gx = n.gx; a.gy = n.gy; a.na = n.na;
      a.x = n.x; a.y = n.y; a.onTop = false; a.swing = 0; a.pull = 0; a.pulling = false;
      a.bend = Math.max(-1.2, Math.min(1.2, wrap(a.h + Math.PI - n.na - this.load.a)));
      a.h = this.load.a + a.na + a.bend + Math.PI;
      this.holders.push(a);
      onBite(a.mind, this.feelHolding(a), this.rng);
      this.note(BIT, a);
    }
  }

  private note(kind: number, a: Ant): void {
    if (this.events.length < 240) this.events.push(kind, a.x, a.y);
  }

  /** An ant that went in through the nest door comes back out after a while. */
  private stayIndoors(a: Ant): void {
    a.indoors = Math.max(0, a.indoors - DT);
    if (a.indoors === 0) { a.y = this.rng.range(-DOOR, DOOR) * 0.9; a.h = wrap(Math.PI + this.rng.range(-1, 1)); }
  }

  // ---- bodies -------------------------------------------------------------

  private letGo(a: Ant): void {
    a.holding = false; a.pulling = false; a.pull = 0;
    onLetGo(a.mind, this.rng);
    this.note(LET_GO, a);
    // Turn round and step away from the load.
    a.h = wrap(this.load.a + a.na + a.bend);
    a.speed = 0; a.turn = 0;
  }

  /** Bend the tail round any wall it would touch. False: no room, squeezed off. */
  private fitTail(a: Ant): boolean {
    const out = this.load.a + a.na;
    if (insideWall(a.x, a.y, 0.05)) return false;
    if (a.bend > 1.5) a.bend = 1.5; else if (a.bend < -1.5) a.bend = -1.5;
    for (let k = 0; k <= 12; k++) {
      const d = (k >> 1) * 0.26, b = k & 1 ? a.bend - d : a.bend + d;
      if (k === 1 || b > 1.5 || b < -1.5) continue;
      const tx = cos(out + b), ty = sin(out + b);
      if (!insideWall(a.x + tx * ANT, a.y + ty * ANT, 0.04) && !insideWall(a.x + tx * ANT * 0.5, a.y + ty * ANT * 0.5, 0.05)) {
        a.bend = b; a.h = wrap(out + b + Math.PI);
        return true;
      }
    }
    return false;
  }

  private moveWalker(a: Ant, c: number, s: number): void {
    const L = this.load;
    a.h = wrap(a.h + a.turn * DT);
    let x = a.x + cos(a.h) * a.speed * DT, y = a.y + sin(a.h) * a.speed * DT;
    if (a.onTop) { x += (L.vx - L.w * (a.y - L.y)) * DT; y += (L.vy + L.w * (a.x - L.x)) * DT; }
    if (insideWall(x, y, RADIUS)) for (const r of SOLIDS) {
      const x0 = r.x0 - RADIUS, x1 = r.x1 + RADIUS, y0 = r.y0 - RADIUS, y1 = r.y1 + RADIUS;
      if (x > x0 && x < x1 && y > y0 && y < y1) {
        const l = x - x0, e = x1 - x, b = y - y0, t = y1 - y, m = Math.min(l, e, b, t);
        if (m === l) x = x0; else if (m === e) x = x1; else if (m === b) y = y0; else y = y1;
      }
    }
    a.gait += a.speed * DT;
    a.x = x; a.y = y;
    const lx = c * (x - L.x) + s * (y - L.y), ly = -s * (x - L.x) + c * (y - L.y);
    a.onTop = insideT(lx, ly);
  }

  /** Walking ants keep a little apart. Only touching neighbours matter. */
  private heads = new Int32Array(64 * 40);
  private links = new Int32Array(0);
  private spread(): void {
    const N = this.ants.length, G = 0.45, W = 64;
    if (this.links.length < N) this.links = new Int32Array(N * 2);
    this.heads.fill(-1);
    const cell = (x: number, y: number): number =>
      Math.max(0, Math.min(39, ((y - ROOM.y0) / G) | 0)) * W + Math.max(0, Math.min(63, ((x - ROOM.x0) / G) | 0));
    for (let i = 0; i < N; i++) { const k = cell(this.ants[i].x, this.ants[i].y); this.links[i] = this.heads[k]; this.heads[k] = i; }
    for (let i = 0; i < N; i++) {
      const a = this.ants[i];
      if (a.holding || a.indoors > 0) continue;
      for (let gy = -1; gy <= 1; gy++) for (let gx = -1; gx <= 1; gx++) {
        const k = cell(a.x + gx * G, a.y + gy * G);
        for (let j = this.heads[k]; j >= 0; j = this.links[j]) {
          const b = this.ants[j];
          if (j === i || b.indoors > 0) continue;
          const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 > 0.0484 || d2 === 0) continue;
          const d = Math.sqrt(d2), p = (0.22 - d) * 0.25 / d;
          const nx = a.x + dx * p, ny = a.y + dy * p;
          if (!insideWall(nx, ny, RADIUS)) { a.x = nx; a.y = ny; }
        }
      }
    }
  }

  /** Nearest point of the load's rim to a floor point, into `near`. */
  private nearestRim(x: number, y: number): void {
    const L = this.load, n = this.near;
    if (sq(x - L.x) + sq(y - L.y) > 30) { n.dist = 99; return; }
    const c = cos(L.a), s = sin(L.a);
    const lx = c * (x - L.x) + s * (y - L.y), ly = -s * (x - L.x) + c * (y - L.y);
    let best = Infinity;
    for (const e of T_EDGES) {
      const t = Math.max(0.05, Math.min(e.len - 0.05, (lx - e.ax) * e.tx + (ly - e.ay) * e.ty));
      const px = e.ax + e.tx * t, py = e.ay + e.ty * t, d = sq(lx - px) + sq(ly - py);
      if (d < best) { best = d; n.gx = px; n.gy = py; n.na = atan2(e.ny, e.nx); }
    }
    n.dist = Math.sqrt(best);
    n.x = L.x + c * n.gx - s * n.gy; n.y = L.y + s * n.gx + c * n.gy;
  }

  /** Room to bite: no other ant in the way and no wall behind. */
  private spotFree(x: number, y: number, out: number): boolean {
    for (const b of this.holders) if (b.holding && sq(b.x - x) + sq(b.y - y) < SPACING * SPACING) return false;
    return !insideWall(x, y, 0.1) && !insideWall(x + cos(out) * 0.2, y + sin(out) * 0.2, 0.06);
  }
}

function insideT(x: number, y: number): boolean {
  for (const b of T_BOXES) if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) return true;
  return false;
}
