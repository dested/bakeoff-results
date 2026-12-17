/**
 * The only bridge between the world and an ant.
 *
 * Everything an ant perceives is computed here, from things within REACH (about two body lengths)
 * of the ant, plus the scent at the ant's own antennae. If a number is not written into `Senses`
 * by this file, no ant can know it. In particular the load's position, its angle, which slit is
 * where and how far along the job is are never written.
 */
import * as M from './math.ts';
import { NEST, PARTS, WALLS } from './arena.ts';
import { BODY, Mode, REACH } from './ant.ts';
import type { Ant, Senses } from './ant.ts';
import type { Load } from './load.ts';
import type { Rng } from './rng.ts';

export const SENSE = {
  scentNoise: 0.7, // rad, error of a single sniff
  roomNeeded: 0.2, // cm of space behind the load's edge an ant needs to keep standing there
};

export function blankSenses(): Senses {
  return {
    scentX: 1, scentY: 0,
    wallNear: false, wallX: 0, wallY: 0, wallDist: 9,
    loadNear: false, loadX: 0, loadY: 0, loadDist: 9, holdHere: false,
    crowdX: 0, crowdY: 0,
    moveX: 0, moveY: 0, outX: 0, outY: 0, squeezed: false,
  };
}

/** Scent strength at a point. It thins out with distance from the nest and ignores walls. */
export function scentAt(x: number, y: number): number {
  const dx = x - NEST.x;
  const dy = y - NEST.y;
  return 1 / (1 + 0.12 * Math.sqrt(dx * dx + dy * dy));
}

/** Compare the scent half a body length to either side, and misjudge it a little. */
export function sniff(x: number, y: number, s: Senses, rng: Rng) {
  const e = BODY / 2;
  const gx = scentAt(x + e, y) - scentAt(x - e, y);
  const gy = scentAt(x, y + e) - scentAt(x, y - e);
  const l = Math.sqrt(gx * gx + gy * gy) || 1;
  const err = SENSE.scentNoise * rng.normal();
  const c = M.cos(err);
  const n = M.sin(err);
  s.scentX = (gx * c - gy * n) / l;
  s.scentY = (gx * n + gy * c) / l;
}

function touchWalls(x: number, y: number, s: Senses) {
  s.wallNear = false;
  s.wallDist = REACH;
  for (let i = 0; i < WALLS.length; i++) {
    const w = WALLS[i];
    const dx = x < w.x0 ? w.x0 - x : x > w.x1 ? w.x1 - x : 0;
    if (dx >= s.wallDist || -dx >= s.wallDist) continue;
    const dy = y < w.y0 ? w.y0 - y : y > w.y1 ? w.y1 - y : 0;
    const d2 = dx * dx + dy * dy;
    if (d2 < s.wallDist * s.wallDist) {
      const d = Math.sqrt(d2);
      s.wallNear = true;
      s.wallDist = d;
      s.wallX = d > 1e-6 ? dx / d : 0;
      s.wallY = d > 1e-6 ? dy / d : 0;
    }
  }
}

function touchLoad(x: number, y: number, load: Load, s: Senses) {
  s.loadNear = false;
  s.loadDist = REACH;
  const rx = x - load.x;
  const ry = y - load.y;
  if (rx * rx + ry * ry > 7 * 7) return;
  const lx = load.cos * rx + load.sin * ry;
  const ly = load.cos * ry - load.sin * rx;
  for (let i = 0; i < PARTS.length; i++) {
    const p = PARTS[i];
    const dx = lx < p.x0 ? p.x0 - lx : lx > p.x1 ? p.x1 - lx : 0;
    const dy = ly < p.y0 ? p.y0 - ly : ly > p.y1 ? p.y1 - ly : 0;
    const d2 = dx * dx + dy * dy;
    if (d2 < s.loadDist * s.loadDist) {
      const d = Math.sqrt(d2);
      s.loadNear = true;
      s.loadDist = d;
      s.loadX = d > 1e-6 ? (load.cos * dx - load.sin * dy) / d : 0;
      s.loadY = d > 1e-6 ? (load.sin * dx + load.cos * dy) / d : 0;
    }
  }
}

/** What an ant holding the load perceives. (gx, gy) is its grip, (ox, oy) points from the load out through its body. */
export function senseHolding(me: Ant, gx: number, gy: number, ox: number, oy: number, vx: number, vy: number, s: Senses, rng: Rng) {
  sniff(me.x, me.y, s, rng);
  touchWalls(gx + ox * BODY * 0.5, gy + oy * BODY * 0.5, s);
  s.moveX = vx;
  s.moveY = vy;
  s.outX = ox;
  s.outY = oy;
  s.squeezed = s.wallNear && s.wallDist < BODY && gripRoom(gx, gy, ox, oy) < SENSE.roomNeeded;
  s.loadNear = false;
  s.holdHere = false;
}

/** Free space straight out from the load's edge at a grip, up to a body length. */
export function gripRoom(gx: number, gy: number, ox: number, oy: number): number {
  for (let d = 0.04; d <= SENSE.roomNeeded; d += 0.04) {
    const x = gx + ox * d;
    const y = gy + oy * d;
    for (let i = 0; i < WALLS.length; i++) {
      const w = WALLS[i];
      if (x > w.x0 && x < w.x1 && y > w.y0 && y < w.y1) return d;
    }
  }
  return SENSE.roomNeeded;
}

/** What a loose ant perceives. Neighbours and the free hold are filled in by the world's contact pass. */
export function senseLoose(me: Ant, load: Load, s: Senses, rng: Rng) {
  sniff(me.x, me.y, s, rng);
  touchWalls(me.x, me.y, s);
  if (me.mode === Mode.Search) touchLoad(me.x, me.y, load, s);
  else s.loadNear = false;
  s.moveX = s.moveY = s.outX = s.outY = 0;
  s.squeezed = false;
  s.holdHere = false;
}
