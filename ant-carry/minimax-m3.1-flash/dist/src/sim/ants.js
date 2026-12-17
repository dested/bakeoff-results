// The ants.
//
// Every ant runs the same small rule set. An ant only ever uses:
//   * its own state (position, heading, timers, what it is holding)
//   * what it can sense within a few body lengths (the surface of the load,
//     a nearby wall, the local scent gradient)
//   * what it feels through the load where it grips (the pull it is applying
//     and the motion of the grip point)
// It never sees the load's overall pose, the map, or where the exit is.

import { CFG } from './config.js';

export const ST = {
  SEARCH: 'search',        // no load in reach, wandering
  APPROACH: 'approach',    // load sensed, moving towards it
  GRIP: 'grip',            // holding the load, pulling
  BACKOFF: 'backoff',      // holding the load but hauling the other way
  REPOSITION: 'reposition', // let go, crawl along the load to another spot
};

export const COL = {
  [ST.SEARCH]: '#7fb3e8',
  [ST.APPROACH]: '#8fd18f',
  [ST.GRIP]: '#f5b642',
  [ST.BACKOFF]: '#ef7a45',
  [ST.REPOSITION]: '#b98ad8',
};

let NEXT_ID = 1;

export class Ant {
  constructor(world, rng, x, y, hx = 1, hy = 0) {
    this.id = NEXT_ID++;
    this.world = world;
    this.rng = rng;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.hx = hx;          // heading (body axis) - what you see
    this.hy = hy;
    this.dx = hx;          // pull direction - the direction this ant hauls
    this.dy = hy;          // the load in while it is holding on
    this.state = ST.SEARCH;
    this.grip = null;      // { lx, ly, lnx, lny, nx, ny, s }
    this.stuckT = 0;
    this.backoffT = 0;
    this.gripT = 0;
    this.replacT = 0;
    this.target = null;    // aim point while repositioning
    this.pull = 0;         // force currently applied to the load
    this.jam = 0;          // 1 while this ant believes the load is stuck
    this.wobble = 0;       // personal deviation from the shared scent line
    this.agitation = 0;    // grows while nothing moves
    this.turnNoise = rng.range(0, 6.28);
    // Every ant has its own patience. If they all gave up at the same
    // moment the whole colony would let go at once and nothing would ever
    // move, so the threshold is staggered per ant.
    this.surfaceT = 0;      // how long this ant keeps hauling along the surface
    this.stuckLimit = CFG.ant.stuckTime * rng.range(0.65, 1.6);
    this.backoffFor = CFG.ant.backoffTime * rng.range(0.8, 1.5);
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  // Rotate a direction vector toward (tx,ty) with a maximum turn rate.
  static rotateToward(dx, dy, tx, ty, dt, rate) {
    const len = Math.hypot(tx, ty);
    if (len < 1e-9) return [dx, dy];
    const ux = tx / len;
    const uy = ty / len;
    const dot = Math.max(-1, Math.min(1, dx * ux + dy * uy));
    const cross = dx * uy - dy * ux;
    let ang = Math.atan2(cross, dot);
    const max = rate * dt;
    if (ang > max) ang = max;
    if (ang < -max) ang = -max;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    return [dx * c - dy * s, dx * s + dy * c];
  }

  // Rotate the heading toward a point in the world.
  steerTo(px, py, dt, rate) {
    const [nx, ny] = Ant.rotateToward(this.hx, this.hy, px - this.x, py - this.y, dt, rate);
    this.hx = nx;
    this.hy = ny;
  }

  // Rotate the heading toward a direction.
  steerAlong(dx, dy, dt, rate) {
    const [nx, ny] = Ant.rotateToward(this.hx, this.hy, dx, dy, dt, rate);
    this.hx = nx;
    this.hy = ny;
  }

  turnBy(ang) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const nhx = this.hx * c - this.hy * s;
    const nhy = this.hx * s + this.hy * c;
    this.hx = nhx;
    this.hy = nhy;
  }

  release() {
    this.grip = null;
    this.stuckT = 0;
    this.gripT = 0;
    this.pull = 0;
    this.jam = 0;
  }
}
