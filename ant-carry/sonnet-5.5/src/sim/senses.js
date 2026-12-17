// What one ant can sense, and nothing more. This turns the world into the small,
// body-relative bundle that brain.js is allowed to see.

import { sin, cos, atan2 } from './dmath.js';
import { lineBlocked, inRects } from './geometry.js';
import { wrap } from './brain.js';

// Where an ant's body sits when it holds a place, pointing along `heading`.
export const BODY_OFFSET = 0.75;

export function senseAnt(world, ant, dt) {
  const { cfg, rng, scent, arena } = world;
  const s = cfg.sense;
  const hx = cos(ant.heading);
  const hy = sin(ant.heading);

  const sense = {
    dt,
    turned: wrap(ant.heading - ant.felt),
    smell: {
      front: scent.sniff(ant.x + hx * s.feeler, ant.y + hy * s.feeler),
      back: scent.sniff(ant.x - hx * s.feeler, ant.y - hy * s.feeler),
      left: scent.sniff(ant.x + hy * s.feeler, ant.y - hx * s.feeler),
      right: scent.sniff(ant.x - hy * s.feeler, ant.y + hx * s.feeler),
    },
    wall: nearestWall(arena, ant, s.wallRange),
    spot: null,
    grip: null,
  };
  ant.felt = ant.heading;

  if (ant.site >= 0) {
    const site = world.shape.sites[ant.site];
    const b = world.body;
    const c = cos(b.a);
    const sn = sin(b.a);
    const rx = site.lx * c - site.ly * sn;
    const ry = site.lx * sn + site.ly * c;
    // How the spot in its jaws is moving. This is its own movement.
    const vx = b.vx - b.w * ry + s.feelNoise * rng.gauss();
    const vy = b.vy + b.w * rx + s.feelNoise * rng.gauss();
    const normal = atan2(site.nx * sn + site.ny * c, site.nx * c - site.ny * sn);
    sense.grip = {
      square: wrap(normal - ant.heading),
      moved: { bearing: wrap(atan2(vy, vx) - ant.heading), speed: Math.sqrt(vx * vx + vy * vy) },
    };
  } else {
    const seen = nearestSpot(world, ant, s.seeRange);
    // Which place it is stays with the world (for the grab); the ant gets only where.
    ant.target = seen ? seen.site : -1;
    sense.spot = seen ? { bearing: seen.bearing, dist: seen.dist } : null;
  }
  return sense;
}

function nearestWall(arena, ant, range) {
  let best = range * range;
  let bx = 0, by = 0;
  let found = false;
  for (const r of arena.rects) {
    const px = Math.max(r.x0, Math.min(r.x1, ant.x));
    const py = Math.max(r.y0, Math.min(r.y1, ant.y));
    const dx = px - ant.x;
    const dy = py - ant.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < best) {
      best = d2;
      bx = dx;
      by = dy;
      found = true;
    }
  }
  if (!found) return null;
  return { bearing: wrap(atan2(by, bx) - ant.heading), dist: Math.sqrt(best) };
}

// The nearest free place on the load that is within sight and has room for a body.
function nearestSpot(world, ant, range) {
  const b = world.body;
  const shape = world.shape;
  const far = range + shape.reach;
  const gx = b.x - ant.x;
  const gy = b.y - ant.y;
  if (gx * gx + gy * gy > far * far) return null;

  const c = cos(b.a);
  const s = sin(b.a);
  let best = range * range;
  let found = null;
  for (let i = 0; i < shape.sites.length; i++) {
    if (world.holders[i] !== null || world.claims[i] !== 0) continue;
    const site = shape.sites[i];
    const nx = site.nx * c - site.ny * s;
    const ny = site.nx * s + site.ny * c;
    const px = b.x + site.lx * c - site.ly * s;
    const py = b.y + site.lx * s + site.ly * c;
    const tx = px + nx * 0.4;
    const ty = py + ny * 0.4;
    const dx = tx - ant.x;
    const dy = ty - ant.y;
    // Places on the far side of the load are hidden behind it.
    if (dx * nx + dy * ny > 0.6) continue;
    const d2 = dx * dx + dy * dy;
    if (d2 >= best) continue;
    if (inRects(world.arena.rects, px + nx * BODY_OFFSET, py + ny * BODY_OFFSET, 0.15)) continue;
    if (lineBlocked(world.arena.rects, ant.x, ant.y, tx, ty)) continue;
    best = d2;
    found = { site: i, dx, dy };
  }
  if (!found) return null;
  return {
    bearing: wrap(atan2(found.dy, found.dx) - ant.heading),
    dist: Math.sqrt(best),
    site: found.site,
  };
}
