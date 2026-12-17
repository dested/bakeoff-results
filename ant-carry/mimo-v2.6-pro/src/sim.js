// Simulation driver: rigid T-load, walls, colony of ants. Deterministic per seed.

import {
  ROOM, WALL_T, WALL1, WALL2, NEST, LOAD_START, START_ANGLE,
  tPartsLocal, wallRects, makeRng,
} from './world.js';
import { makeBody, stepBody, worldPoint, worldVector, localVector, velocityAt } from './physics.js';
import { ANT, makeAnt, updateAnt, buildNeighborMap, nearestOnLoad } from './ants.js';

const SUBSTEPS = 8;

export class Sim {
  constructor(seed, opts = {}) {
    this.seed = seed >>> 0;
    this.rng = makeRng(this.seed);
    this.time = 0;
    this.through = 0;
    this.done = false;
    this.walls = wallRects();

    // ---- load body (origin at COM) ----
    const partsRaw = tPartsLocal();
    let area = 0;
    for (const p of partsRaw) area += 4 * p.hw * p.hh;
    let comX = 0, comY = 0;
    for (const p of partsRaw) {
      const a = 4 * p.hw * p.hh;
      comX += a * p.cx; comY += a * p.cy;
    }
    comX /= area; comY /= area;
    const parts = partsRaw.map(p => ({ cx: p.cx - comX, cy: p.cy - comY, hw: p.hw, hh: p.hh }));
    const mass = opts.mass ?? 46;
    this.load = makeBody(parts, mass);
    this.load.x = LOAD_START.x;
    this.load.y = LOAD_START.y;
    this.load.a = (this.rng() - 0.5) * 2 * START_ANGLE; // ~+-15 degrees at start
    this.loadSpin0 = this.load.a;

    // ---- ants ----
    this.ants = [];
    const n = opts.ants ?? 84;
    this.antCount = n;
    this.spawnAnts(n);

    this.poly = this.loadPolygon();
    this.events = []; // transient visual/audio events {type, x, y, t, mag}
  }

  loadPolygon() {
    return this.tOutline();
  }

  tOutline() {
    const b = this.load.parts[0], s = this.load.parts[1];
    // bar rect corners and stem rect corners in body frame, merged outline.
    // bar: (cx-b.hw, cy-b.hh) .. stem below bar.
    const bx0 = b.cx - b.hw, bx1 = b.cx + b.hw, by0 = b.cy - b.hh, by1 = b.cy + b.hh;
    const sx0 = s.cx - s.hw, sx1 = s.cx + s.hw, sy2 = s.cy + s.hh;
    const locals = [
      [bx0, by0], [sx0, by0], [sx0, sy2], [sx1, sy2], [sx1, by0], [bx1, by0],
      [bx1, by1], [bx0, by1],
    ];
    return locals.map(([lx, ly]) => worldPoint(this.load, lx, ly));
  }

  randomPointOnOutline(rng) {
    // sample a point uniformly-ish along the outline
    const poly = this.poly || this.tOutline();
    let total = 0;
    const segs = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push(l); total += l;
    }
    let r = rng() * total;
    for (let i = 0; i < segs.length; i++) {
      if (r < segs[i]) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const t = r / segs[i];
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      }
      r -= segs[i];
    }
    return [poly[0][0], poly[0][1]];
  }

  spawnAnts(n) {
    this.poly = this.tOutline();
    for (let i = 0; i < n; i++) this.addAntAtRandom();
  }

  addAntAtRandom(x = null, y = null) {
    const rng = this.rng;
    if (x === null) {
      const r = rng();
      if (r < 0.62) {
        // near the load
        const [px, py] = this.randomPointOnOutline(rng);
        const ang = rng() * Math.PI * 2;
        const rad = ANT.radius + 2 + rng() * 120;
        x = px + Math.cos(ang) * rad;
        y = py + Math.sin(ang) * rad;
      } else if (r < 0.88) {
        // scattered in the start region (west of wall 1)
        x = 40 + rng() * 420;
        y = 40 + rng() * 820;
      } else {
        // a few wanderers anywhere in the room
        x = 40 + rng() * 1520;
        y = 40 + rng() * 820;
      }
    }
    x = Math.max(20, Math.min(ROOM.w - 20, x));
    y = Math.max(20, Math.min(ROOM.h - 20, y));
    // keep out of walls
    for (const w of this.walls) {
      if (x > w.x - 6 && x < w.x + w.w + 6 && y > w.y - 6 && y < w.y + w.h + 6) {
        x = w.x > x ? x - 20 : x + 20;
      }
    }
    const ant = makeAnt(rng, x, y, { id: this.ants.length });
    // a good fraction start already gripping (colony already at work)
    if (this.rng() < 0.38 && this.load) {
      const [px, py] = this.randomPointOnOutline(this.rng);
      const near = nearestOnLoad(this.tOutline(), px, py);
      if (near) {
        const [lx, ly] = localVector(this.load, near.x - this.load.x, near.y - this.load.y);
        const [lnx, lny] = localVector(this.load, near.nx, near.ny);
        ant.grip = { lx, ly, lnx, lny };
        ant.state = 'pull';
      }
    }
    this.ants.push(ant);
    this.antCount = this.ants.length;
    return ant;
  }

  removeNearestAnt(x, y, maxDist = 46) {
    let best = -1, bd = maxDist;
    for (let i = 0; i < this.ants.length; i++) {
      const d = Math.hypot(this.ants[i].x - x, this.ants[i].y - y);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) {
      this.ants.splice(best, 1);
      this.antCount = this.ants.length;
      return true;
    }
    return false;
  }

  setAntCount(n) {
    n = Math.max(0, Math.min(300, Math.round(n)));
    while (this.ants.length < n) this.addAntAtRandom();
    while (this.ants.length > n) {
      const i = Math.floor(this.rng() * this.ants.length);
      this.ants.splice(i, 1);
    }
    this.antCount = this.ants.length;
  }

  step(dt) {
    this.time += dt;
    this.poly = this.tOutline();

    // local neighbour sensing
    const neighbors = buildNeighborMap(this.ants, ANT.senseR);
    const ctx = {
      load: this.load,
      walls: this.walls,
      poly: this.poly,
      neighbors,
    };

    // ants decide & exert forces on the load
    for (const ant of this.ants) updateAnt(ant, ctx, dt, this.rng);

    // physics substeps (forces held constant over the frame)
    let contacts = [];
    const sub = dt / SUBSTEPS;
    for (let i = 0; i < SUBSTEPS; i++) {
      contacts = stepBody(this.load, this.walls, sub, {
        friction: 0.22,
        restitution: 0.01,
        linDamp: 0.62,
        angDamp: 1.2,
      });
      if (contacts.length && i === SUBSTEPS - 1) {
        let mag = 0;
        for (const c of contacts) mag = Math.max(mag, c.depth);
        this.lastContactMag = mag;
      }
    }
    this.load.fx = 0; this.load.fy = 0; this.load.ft = 0;
    this.contacts = contacts;

    // attached ants ride the load (pullers and ants resting at their spot)
    for (const ant of this.ants) {
      if (ant.grip && (ant.state === 'pull' || ant.state === 'rest')) {
        const g = ant.grip;
        const [gwx, gwy] = worldPoint(this.load, g.lx, g.ly);
        const [nx, ny] = worldVector(this.load, g.lnx ?? 0, g.lny ?? 1);
        ant.x = gwx + nx * (ANT.radius + 1.2);
        ant.y = gwy + ny * (ANT.radius + 1.2);
      }
    }

    // progress metrics (harness only; ants never see these)
    const poly = this.poly;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of poly) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    if (this.through < 1 && minX > WALL1.cx + WALL_T / 2) this.through = 1;
    if (this.through < 2 && maxY < WALL2.cy - WALL_T / 2) this.through = 2;
    if (this.through >= 2) this.done = true;
  }

  status() {
    return {
      seed: this.seed,
      time: this.time,
      through: this.through,
      done: this.done,
    };
  }
}
