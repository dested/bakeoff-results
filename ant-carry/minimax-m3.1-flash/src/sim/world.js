// The world: walls, the load, the colony, and the rules the ants run.
//
// Rules, in plain words (the full list lives in RULES.md):
//  1. wander / seek: an ant that senses the load walks to it and grips.
//  2. grip: an ant holds a point on the load's outline and walks in its
//     chosen direction; that walk is the only thing that moves the load.
//  3. intent: while holding, an ant drifts slowly toward the local scent
//     gradient, so the colony as a whole leans toward the nest.
//  4. stuck: if the load is not moving while an ant is pulling, the ant
//     gives up on that hold, backs the load up, then crawls to a different
//     place on the outline and pulls from there.
//  5. no map, no plan, no shared memory of any kind.

import { CFG, cloneCfg } from './config.js';
import { makeRng } from './rng.js';
import { makeLoadShape, makeWalls, Outline } from './shapes.js';
import { Body, solveContacts } from './body.js';
import { Ant, ST } from './ants.js';

export { ST };

const TWO_PI = Math.PI * 2;

export class World {
  constructor(opts = {}) {
    this.cfg = opts.cfg ? cloneCfg(opts.cfg) : cloneCfg(CFG);
    this.seed = opts.seed ?? this.cfg.defaults.seed;
    this.rng = makeRng(this.seed * 2654435761 + 12345);
    this.time = 0;
    this.through = 0;
    this.done = false;
    this.doneReason = null;

    const c = this.cfg;
    this.shape = makeLoadShape(c.load);
    this.outline = new Outline(this.shape);
    this.body = new Body(this.shape.parts, 1);
    this.body.setPose(c.loadStart.x, c.loadStart.y, c.loadStart.ang);
    this.walls = makeWalls(c);
    this.nest = { ...c.nest };

    // Per wall: has the load's centre passed through the slit yet?
    this.wallState = [
      { cfg: c.wallA, x: c.wallA.x, crossed: false, prevX: this.body.x },
      { cfg: c.wallB, x: c.wallB.x, crossed: false, prevX: this.body.x },
    ];

    this.ants = [];
    const n = opts.ants ?? c.defaults.ants;
    for (let i = 0; i < n; i++) this.spawnAnt();
    this.seedInitialGrip();
  }

  // ---------------------------------------------------------------- helpers

  scentAt(x, y) {
    const d = Math.hypot(x - this.nest.x, y - this.nest.y);
    return Math.exp(-d / this.cfg.scent.lambda);
  }

  // Local scent reading: sample the field around the ant and take the rise.
  scentRead(x, y) {
    const e = 0.20;
    const s0 = this.scentAt(x, y);
    const gx = (this.scentAt(x + e, y) - this.scentAt(x - e, y)) / (2 * e);
    const gy = (this.scentAt(x, y + e) - this.scentAt(x, y - e)) / (2 * e);
    const mag = Math.hypot(gx, gy);
    return { s: s0, gx, gy, mag };
  }

  // Nearest wall surface to a point (for avoiding walls).
  nearestWall(x, y) {
    let best = null;
    for (const w of this.walls) {
      const dx = Math.max(w.cx - w.hx - x, 0, x - (w.cx + w.hx));
      const dy = Math.max(w.cy - w.hy - y, 0, y - (w.cy + w.hy));
      const d = Math.hypot(dx, dy);
      if (!best || d < best.d) {
        let nx = 0, ny = 0;
        if (d > 1e-6) {
          nx = dx / d;
          ny = dy / d;
        } else {
          // inside the box: push out along the shallowest axis
          const px = Math.min(w.cx + w.hx - x, x - (w.cx - w.hx));
          const py = Math.min(w.cy + w.hy - y, y - (w.cy - w.hy));
          if (px < py) { nx = x < w.cx ? -1 : 1; ny = 0; }
          else { nx = 0; ny = y < w.cy ? -1 : 1; }
        }
        best = { d, nx, ny };
      }
    }
    return best;
  }

  // Nearest point on the load's outline, in world coordinates.
  nearestOutline(x, y) {
    const local = this.body.toLocal(x, y);
    const n = this.outline.nearest(local.x, local.y);
    const c = Math.cos(this.body.a);
    const s = Math.sin(this.body.a);
    return {
      x: this.body.x + n.x * c - n.y * s,
      y: this.body.y + n.x * s + n.y * c,
      nx: n.nx * c - n.ny * s,
      ny: n.nx * s + n.ny * c,
      tx: n.tx * c - n.ty * s,
      ty: n.tx * s + n.ty * c,
      s: n.s,
      dist: n.d,
    };
  }

  spawnAnt(x, y) {
    const rng = this.rng;
    if (x === undefined) {
      // A new ant wanders in from the side the colony came from.
      const a = rng.range(0, TWO_PI);
      const r = rng.range(1.6, 3.4);
      x = this.cfg.loadStart.x - 1.1 + Math.cos(a) * r * 0.7;
      y = this.cfg.loadStart.y + Math.sin(a) * r;
      x = Math.max(this.cfg.room.minX + 0.4, Math.min(this.cfg.room.maxX - 0.4, x));
      y = Math.max(this.cfg.room.minY + 0.4, Math.min(this.cfg.room.maxY - 0.4, y));
    }
    const ang = rng.range(0, TWO_PI);
    const ant = new Ant(this, rng, x, y, Math.cos(ang), Math.sin(ang));
    this.ants.push(ant);
    return ant;
  }

  removeAntNear(x, y, radius = 0.9) {
    let best = -1;
    let bd = radius;
    for (let i = 0; i < this.ants.length; i++) {
      const d = Math.hypot(this.ants[i].x - x, this.ants[i].y - y);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) { this.ants.splice(best, 1); return true; }
    return false;
  }

  // Put most of the colony straight onto the load so the scene opens with
  // the colony already at work.
  seedInitialGrip() {
    const n = this.ants.length;
    const gripCount = Math.round(n * 0.72);
    for (let i = 0; i < gripCount; i++) {
      const ant = this.ants[i];
      const s = this.rng.range(0, this.outline.perimeter);
      const p = this.outline.at(s);
      const c = Math.cos(this.body.a);
      const si = Math.sin(this.body.a);
      const wx = this.body.x + p.x * c - p.y * si;
      const wy = this.body.y + p.x * si + p.y * c;
      ant.x = wx + p.nx * this.cfg.ant.standoff;
      ant.y = wy + p.ny * this.cfg.ant.standoff;
      ant.vx = 0;
      ant.vy = 0;
      // The ants that start on the load are already oriented roughly the way
      // the local scent runs - any ant can sense that - with a wide spread.
      const sc = this.scentRead(wx, wy);
      const base = Math.atan2(sc.gy, sc.gx);
      const dir = base + this.rng.range(-0.5, 0.5);
      ant.hx = Math.cos(dir);
      ant.hy = Math.sin(dir);
      this.gripAt(ant, s);
    }
  }

  gripAt(ant, s) {
    const p = this.outline.at(s);
    const c = Math.cos(this.body.a);
    const si = Math.sin(this.body.a);
    const nx = p.nx * c - p.ny * si;
    const ny = p.nx * si + p.ny * c;
    ant.grip = { lx: p.x, ly: p.y, lnx: p.nx, lny: p.ny, nx, ny, s };
    ant.state = ST.GRIP;
    ant.gripT = 0;
    ant.stuckT = 0;
    ant.jam = 0;
    const wx = this.body.x + p.x * c - p.y * si;
    const wy = this.body.y + p.x * si + p.y * c;
    ant.x = wx + nx * this.cfg.ant.standoff;
    ant.y = wy + ny * this.cfg.ant.standoff;
    ant.vx = this.body.vx;
    ant.vy = this.body.vy;
  }

// ------------------------------------------------------------------ rules
  //
  // The load is only ever moved by the ants. An ant that is holding on has a
  // "pull direction": the way it is trying to haul the load. While it holds,
  // that direction is steered by the local scent, plus a small personal
  // deviation that wanders. When the load stops moving, an ant stops hauling
  // forward, backs the load up, lets go, and crawls to another spot on the
  // outline to try from there.

  thinkAnt(ant, dt) {
    switch (ant.state) {
      case ST.SEARCH:
        this.ruleSearch(ant, dt);
        break;
      case ST.APPROACH:
        this.ruleApproach(ant, dt);
        break;
      case ST.GRIP:
        this.ruleGrip(ant, dt);
        break;
      case ST.BACKOFF:
        this.ruleBackoff(ant, dt);
        break;
      case ST.REPOSITION:
        this.ruleReposition(ant, dt);
        break;
    }
  }

  // Personal deviation from the shared scent line: a slow random walk that
  // widens when the load is not going anywhere.
  updateWobble(ant, dt) {
    const A = this.cfg.ant;
    ant.wobble += this.rng.gauss() * 0.55 * dt;
    ant.wobble *= 1 - 0.35 * dt;
    const limit = 0.30 + 0.5 * ant.agitation;
    if (ant.wobble > limit) ant.wobble = limit;
    if (ant.wobble < -limit) ant.wobble = -limit;
  }

  // Can the ant feel an opening in a wall near it? An ant knows a wall by
  // walking into it, and it can feel the edge of a hole when it is close
  // enough. It learns nothing else about the wall - just that there is a way
  // through here, and which way it lies.
  sensedOpening(x, y) {
    const A = this.cfg.ant;
    for (const ws of this.wallState) {
      const w = ws.cfg;
      const half = w.th / 2;
      const face = x < w.x ? w.x - half : w.x + half;
      if (Math.abs(x - face) > A.senseRadius) continue;
      const dy = y - w.gapY;
      if (Math.abs(dy) > w.gapW / 2 + A.senseRadius * 0.8) continue;
      return { wall: w, dy, gapY: w.gapY };
    }
    return null;
  }

  // How pinned is this ant by a wall? An ant that is squeezed between the
  // load and a wall cannot get any purchase: it can only shove, not haul.
  // The ants that are not pinned keep hauling, and those two facts together
  // are what let the colony turn a load that has a corner caught.
  wallBlock(ant) {
    const A = this.cfg.ant;
    const w = this.nearestWall(ant.x, ant.y);
    if (!w) return 0;
    // dot > 0 means the ant is hauling away from the wall
    const away = ant.dx * w.nx + ant.dy * w.ny;
    if (away > 0.05) return 0;
    const f = (A.blockDist - w.d) / A.blockDist;
    return f < 0 ? 0 : f > 1 ? 1 : f;
  }

  // Point the pull direction at the local scent gradient (or away from it
  // while backing off).
  steerPull(ant, dt, rate, reverse) {
    const A = this.cfg.ant;
    const sc = this.scentRead(ant.x, ant.y);
    let tx = sc.gx;
    let ty = sc.gy;
    if (reverse) {
      tx = -tx;
      ty = -ty;
    }
    if (Math.hypot(tx, ty) < 1e-9) return;
    // Add this ant's personal deviation.
    const base = Math.atan2(ty, tx) + ant.wobble;
    let bx = Math.cos(base);
    let by = Math.sin(base);
    // A wall in the way: the ant cannot push into it, so it slides along
    // the wall instead of shoving into it.
    const w = this.nearestWall(ant.x, ant.y);
    if (w && w.d < A.blockDist) {
      const into = bx * w.nx + by * w.ny;
      if (into < 0.3) {
        const tx = -w.ny;
        const ty = w.nx;
        const s = bx * tx + by * ty >= 0 ? 1 : -1;
        const keep = Math.max(0, into) / 0.3;
        const px = bx * keep + tx * s * (1 - keep);
        const py = by * keep + ty * s * (1 - keep);
        const l = Math.hypot(px, py) || 1;
        bx = px / l;
        by = py / l;
      }
    }
    // If this ant can feel an opening, it hauls the load towards it.
    const open = this.sensedOpening(ant.x, ant.y);
    if (open && !reverse) {
      const w = this.cfg.ant.openPull;
      const side = open.dy > 0 ? -1 : 1;
      bx += 0;
      by += side * w;
    }
    const [dx, dy] = Ant.rotateToward(ant.dx, ant.dy, bx, by, dt, rate);
    ant.dx = dx;
    ant.dy = dy;
  }

  // Rule 1: wander, keeping away from walls, and lean with the scent.
  ruleSearch(ant, dt) {
    const A = this.cfg.ant;
    ant.turnNoise += this.rng.range(-1, 1) * A.wanderTurn * dt;
    ant.turnBy(Math.sin(ant.turnNoise) * A.wanderTurn * 0.35 * dt);

    const sc = this.scentRead(ant.x, ant.y);
    if (sc.mag > 1e-7) {
      const strength = 0.45 + 0.55 * Math.min(1, sc.mag * 3.0);
      ant.steerAlong(sc.gx, sc.gy, dt, this.cfg.scent.turn * strength);
    }

    const w = this.nearestWall(ant.x, ant.y);
    if (w && w.d < A.senseRadius * 0.9) {
      ant.steerAlong(w.nx, w.ny, dt, A.maxTurn * 1.4);
    }

    // Does the load come within reach?
    const near = this.nearestOutline(ant.x, ant.y);
    if (near.dist < A.senseRadius) {
      ant.state = ST.APPROACH;
    }
  }

  // Rule 2: walk to the sensed edge of the load and take hold of it.
  ruleApproach(ant, dt) {
    const A = this.cfg.ant;
    const near = this.nearestOutline(ant.x, ant.y);
    if (near.dist < A.gripReach) {
      this.gripAt(ant, near.s);
      // A fresh grip starts with the ant hauling the way it was walking.
      const l = Math.hypot(ant.hx, ant.hy) || 1;
      ant.dx = ant.hx / l;
      ant.dy = ant.hy / l;
      return;
    }
    ant.steerTo(near.x, near.y, dt, A.maxTurn);
    const w = this.nearestWall(ant.x, ant.y);
    if (w && w.d < A.senseRadius * 0.6) {
      ant.steerAlong(w.nx, w.ny, dt, A.maxTurn * 1.5);
    }
  }

  // Rule 3: hold on and haul. The haul direction drifts with the scent.
  ruleGrip(ant, dt) {
    const A = this.cfg.ant;
    ant.gripT += dt;
    this.updateWobble(ant, dt);

    const loadSpeed = Math.hypot(this.body.vx, this.body.vy);
    const gv = this.body.velocityAt(ant.grip.lx, ant.grip.ly);
    const along = gv.x * ant.dx + gv.y * ant.dy;

    // "Stuck" = the load is not going anywhere while this ant is hauling.
    if (loadSpeed < A.stuckSpeed && along < A.vWalk * 0.35) {
      ant.stuckT += dt;
      ant.agitation = Math.min(1, ant.agitation + dt * 0.25);
    } else {
      ant.stuckT = Math.max(0, ant.stuckT - dt * 1.5);
      ant.agitation = Math.max(0, ant.agitation - dt * 0.4);
    }
    ant.jam = ant.stuckT > ant.stuckLimit ? 1 : 0;

    if (ant.jam) {
      // Rule 4: back the load up, then try somewhere else.
      ant.state = ST.BACKOFF;
      ant.backoffT = 0;
      return;
    }
    if (ant.gripT > A.gripFatigue) {
      this.startReposition(ant);
      return;
    }

    if (ant.surfaceT > 0) {
      // Fresh hold, new angle of attack: haul along the surface the ant is
      // standing on. That drags the load sideways round whatever is in the
      // way instead of straight into it.
      ant.surfaceT -= dt;
      this.surfaceHaul(ant, dt);
    } else {
      this.steerPull(ant, dt, this.cfg.scent.pull, false);
    }
    // The body follows the haul direction, with a little wobble.
    ant.steerAlong(ant.dx, ant.dy, dt, A.maxTurn * 0.8);
    ant.turnBy(Math.sin(ant.turnNoise * 1.7 + ant.id) * 0.5 * dt);
  }

  // Haul along the surface the ant is gripping. The ant feels the surface
  // under its feet and the line the scent runs, and it hauls the way along
  // the surface that agrees with the scent.
  surfaceHaul(ant, dt) {
    const A = this.cfg.ant;
    const sc = this.scentRead(ant.x, ant.y);
    const gl = Math.hypot(sc.gx, sc.gy) || 1;
    const gx = sc.gx / gl;
    const gy = sc.gy / gl;
    // The surface tangent, at the point the ant grips.
    let tx = -ant.grip.ny;
    let ty = ant.grip.nx;
    const dot = tx * gx + ty * gy;
    if (dot < 0) { tx = -tx; ty = -ty; }
    const w = A.surfaceHaul;
    const bx = tx * w + gx * (1 - w);
    const by = ty * w + gy * (1 - w);
    const [dx, dy] = Ant.rotateToward(ant.dx, ant.dy, bx, by, dt, A.maxTurn * 0.9);
    ant.dx = dx;
    ant.dy = dy;
  }

  // Rule 4a: holding on but hauling the load the other way.
  ruleBackoff(ant, dt) {
    const A = this.cfg.ant;
    ant.backoffT += dt;
    ant.gripT += dt;
    // An ant that has given up on hauling forward turns right around and
    // hauls the other way, hard, to draw the load back off whatever it is
    // caught on.
    this.steerPull(ant, dt, A.maxTurn * 1.4, true);
    ant.steerAlong(ant.dx, ant.dy, dt, A.maxTurn * 0.8);
    if (ant.backoffT > ant.backoffFor) {
      this.startReposition(ant);
    }
  }

  // Rule 4b: let go and crawl along the load to a different hold.
  startReposition(ant) {
    const A = this.cfg.ant;
    const g = ant.grip;
    let dir = 1;
    if (g) {
      // Continue around the outline the way the ant was already going.
      const cross = ant.dx * -g.ny + ant.dy * g.nx;
      dir = cross >= 0 ? 1 : -1;
      if (Math.abs(cross) < 0.25) dir = this.rng.sign();
    } else {
      dir = this.rng.sign();
    }
    const arc = this.rng.range(A.replacArcMin, A.replacArcMax);
    const base = g ? g.s : this.nearestOutline(ant.x, ant.y).s;
    const target = this.outline.at(base + dir * arc);
    ant.release();
    ant.state = ST.REPOSITION;
    ant.replacT = 0;
    ant.target = { s: base + dir * arc, dir, lx: target.x, ly: target.y };
  }

  // Rule 4c: crawl to the new spot, then take hold again.
  ruleReposition(ant, dt) {
    const A = this.cfg.ant;
    ant.replacT += dt;
    const c = Math.cos(this.body.a);
    const si = Math.sin(this.body.a);
    const tx = this.body.x + ant.target.lx * c - ant.target.ly * si;
    const ty = this.body.y + ant.target.lx * si + ant.target.ly * c;
    const d = Math.hypot(tx - ant.x, ty - ant.y);
    if (d < A.gripReach * 0.9) {
      const p = this.outline.at(ant.target.s);
      const tx2 = p.tx * c - p.ty * si;
      const ty2 = p.tx * si + p.ty * c;
      this.gripAt(ant, ant.target.s);
      // Come out of the crawl moving along the surface: that is the direction
      // the new haul starts in.
      ant.dx = tx2 * ant.target.dir;
      ant.dy = ty2 * ant.target.dir;
      ant.hx = ant.dx;
      ant.hy = ant.dy;
      ant.surfaceT = A.surfaceHaulTime;
      return;
    }
    ant.steerTo(tx, ty, dt, A.maxTurn * 1.3);
    ant.dx = ant.hx;
    ant.dy = ant.hy;
    if (ant.replacT > 6.0) {
      // Could not get there (the load moved away); try again from here.
      this.startReposition(ant);
    }
  }

  applyAntForces(ant, dt) {
    const A = this.cfg.ant;
    if (ant.grip) {
      // Holding on: the ant hauls with its whole effort in its haul direction.
      // That effort, applied at the point it grips, is the only thing that
      // moves the load.
      const pinned = this.wallBlock(ant);
      const mag = A.force * Math.min(1, ant.gripT * 6 + 0.35) * (1 - A.blockStrength * pinned);
      ant.pull = mag;
      this.body.applyForce(ant.dx * mag, ant.dy * mag, ant.grip.lx, ant.grip.ly);
    } else {
      // Walking: a velocity servo towards the heading, limited by the
      // ant's strength.
      const dvx = A.vWalk * ant.hx - ant.vx;
      const dvy = A.vWalk * ant.hy - ant.vy;
      let fx = A.kWalk * dvx;
      let fy = A.kWalk * dvy;
      const mag = Math.hypot(fx, fy);
      if (mag > A.force) {
        fx = (fx / mag) * A.force;
        fy = (fy / mag) * A.force;
      }
      ant.pull = 0;
      ant.vx += (fx / A.mass) * dt;
      ant.vy += (fy / A.mass) * dt;
    }
  }

  integrateAnts(dt) {
    const A = this.cfg.ant;
    // ants push each other apart a little
    const n = this.ants.length;
    for (let i = 0; i < n; i++) {
      const a = this.ants[i];
      for (let j = i + 1; j < n; j++) {
        const b = this.ants[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const min = A.radius * 2.1;
        if (d2 < min * min && d2 > 1e-9) {
          const d = Math.sqrt(d2);
          const push = (min - d) * 0.5;
          const ux = dx / d;
          const uy = dy / d;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
        }
      }
    }

    const body = this.body;
    for (const ant of this.ants) {
      if (ant.grip) {
        // Holding on: the ant travels with the point of the load it grips and
        // feels exactly that motion through its jaws.
        const c = Math.cos(body.a);
        const si = Math.sin(body.a);
        const nx = ant.grip.lnx * c - ant.grip.lny * si;
        const ny = ant.grip.lnx * si + ant.grip.lny * c;
        ant.grip.nx = nx;
        ant.grip.ny = ny;
        const gp = body.toWorld(ant.grip.lx, ant.grip.ly);
        ant.x = gp.x + nx * A.standoff;
        ant.y = gp.y + ny * A.standoff;
        const gv = body.velocityAt(ant.grip.lx, ant.grip.ly);
        ant.vx = gv.x;
        ant.vy = gv.y;
      } else {
        ant.x += ant.vx * dt;
        ant.y += ant.vy * dt;
      }
      // walls are solid for ants too
      const w = this.nearestWall(ant.x, ant.y);
      if (w && w.d < A.radius) {
        ant.x += w.nx * (A.radius - w.d);
        ant.y += w.ny * (A.radius - w.d);
        const vn = ant.vx * w.nx + ant.vy * w.ny;
        if (vn < 0) {
          ant.vx -= vn * w.nx;
          ant.vy -= vn * w.ny;
        }
      }
    }
  }

  step(dt = this.cfg.dt) {
    const body = this.body;
    body.clearForces();

    for (const ant of this.ants) {
      this.thinkAnt(ant, dt);
      this.applyAntForces(ant, dt);
    }

    // integrate the load
    body.vx += (body.fx * body.invM) * dt;
    body.vy += (body.fy * body.invM) * dt;
    body.w += body.torque * body.invI * dt;
    const dmp = 1 / (1 + this.cfg.body.damping * dt);
    body.vx *= dmp;
    body.vy *= dmp;
    const admp = 1 / (1 + this.cfg.body.angDamping * dt);
    body.w *= admp;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.a += body.w * dt;

    solveContacts(body, this.walls, dt, {
      friction: this.cfg.body.friction,
      restitution: this.cfg.body.restitution,
    });

    this.integrateAnts(dt);

    // progress bookkeeping: a wall counts as cleared once the middle of the
    // load is past the far face of the wall - which can only happen through
    // the slit, because the wall itself is solid.
    for (const ws of this.wallState) {
      if (!ws.crossed && ws.prevX < ws.cfg.x + ws.cfg.th / 2 && body.x >= ws.cfg.x + ws.cfg.th / 2) {
        ws.crossed = true;
        this.through++;
      }
      ws.prevX = body.x;
    }
    const dn = Math.hypot(body.x - this.nest.x, body.y - this.nest.y);
    if (!this.done && (this.through >= 2 || dn < 0.9)) {
      this.done = true;
      this.doneReason = this.through >= 2 ? 'both' : 'nest';
    }

    this.time += dt;
  }

  // Snapshot used by the renderer.
  snapshot() {
    return {
      time: this.time,
      through: this.through,
      done: this.done,
      ants: this.ants,
      body: this.body,
    };
  }
}
