// Ant agents. Every rule below reads only:
//   - the ant's own state (position, velocity, heading, timers, effort),
//   - the nest-scent field sampled at the ant's own position (finite differences),
//   - other ants within ~13 units (separation),
//   - wall surfaces within ~20 units (repulsion),
//   - the load's surface within sensing range (nearest point, i.e. what the
//     antennae can touch), and while gripping, only the local grip frame:
//     the pull it exerts/feels and its own (the grip point's) movement.
// Nothing else: no load centroid, no load angle, no map, no slit locations,
// no nest location beyond the scent gradient, no paths, no plan.

import { scentGrad, distToLoad, localToWorld, LOAD_SHAPE } from './world.js';
import { pointVelocity } from './load.js';

export const SEEK = 0, HAUL = 1;

export function createAnt(rng, x, y, id) {
  return {
    id, x, y,
    vx: 0, vy: 0,
    heading: rng.range(0, Math.PI * 2),
    state: SEEK,
    grip: null,            // {lx, ly, rect} load-local material point
    gripRect: 0,
    wanderTheta: rng.range(0, Math.PI * 2),
    orbitSign: rng.chance(0.5) ? 1 : -1,
    stickSign: rng.chance(0.5) ? 1 : -1,
    angleSign: rng.chance(0.5) ? 1 : -1,
    strength: rng.range(0.7, 1.3),
    speedMul: rng.range(0.85, 1.15),
    effort: 0,
    strain: 0,
    strainThresh: rng.range(1.0, 2.6),
    stuck: false,
    beh: 'none',           // 'none' | 'reverse' | 'angle' | 'slide'
    behT: 0,
    angleOffset: 0,
    slideX: 0, slideY: 0,
    bx: 0, by: 0,
    decisionT: rng.range(0.3, 1.0),
    cooldown: 0,
    fatigueT: rng.range(7, 16),
    phase: rng.range(0, Math.PI * 2),
    // scratch
    _sx: 0, _sy: 0,
  };
}

const grad = { x: 0, y: 0, mag: 0 };

// Nearest wall AABB within r of the ant (local geometry sense).
function nearestWall(a, sim, r) {
  let best = null, bd = r * r;
  for (const w of sim.walls) {
    const cx = Math.max(w.x0, Math.min(w.x1, a.x));
    const cy = Math.max(w.y0, Math.min(w.y1, a.y));
    const d2 = (a.x - cx) ** 2 + (a.y - cy) ** 2;
    if (d2 < bd) { bd = d2; best = w; }
  }
  return best;
}

function insideAnyWall(x, y, walls) {
  for (const w of walls) {
    if (x >= w.x0 && x <= w.x1 && y >= w.y0 && y <= w.y1) return true;
  }
  return false;
}

// Feel the ENDS of nearby interior walls. If a wall ends within reach and the
// space just past its end is open, that end is an opening I can pull toward.
// Purely local: the ant feels the wall it touches and the wall ending near it;
// it never sees the whole room or knows where the slits are.
function findOpening(a, sim) {
  const P = sim.P;
  let best = null, bd = P.openingSenseR * P.openingSenseR;
  for (const w of sim.walls) {
    if (w.bnd) continue; // boundary walls have no real ends (room corners)
    const vertical = (w.x1 - w.x0) < (w.y1 - w.y0);
    const mx = (w.x0 + w.x1) / 2, my = (w.y0 + w.y1) / 2;
    const ends = vertical
      ? [[mx, w.y0, 0, -1], [mx, w.y1, 0, 1]]
      : [[w.x0, my, -1, 0], [w.x1, my, 1, 0]];
    for (const [ex, ey, dx, dy] of ends) {
      const d2 = (a.x - ex) ** 2 + (a.y - ey) ** 2;
      if (d2 < bd) { bd = d2; best = { ex, ey, dx, dy }; }
    }
  }
  if (!best) return null;
  // probe a few body lengths past the end: is it open space or more wall?
  const px = best.ex + best.dx * P.openingProbe;
  const py = best.ey + best.dy * P.openingProbe;
  if (insideAnyWall(px, py, sim.walls)) return null;
  return best;
}

export function updateSeekingAnt(a, sim, dt, rng) {
  const P = sim.P;
  let dx = 0, dy = 0;

  // 1. scent gradient (weak)
  scentGrad(a.x, a.y, grad);
  dx += P.wSeekScent * grad.x * (0.4 + 0.6 * grad.mag);
  dy += P.wSeekScent * grad.y * (0.4 + 0.6 * grad.mag);

  // 2. wander (smooth random walk)
  a.wanderTheta += rng.gauss() * 2.6 * Math.sqrt(dt);
  dx += P.wSeekWander * Math.cos(a.wanderTheta);
  dy += P.wSeekWander * Math.sin(a.wanderTheta);

  // 3. separation from nearby ants
  sim.forEachNeighbor(a, (b) => {
    const ddx = a.x - b.x, ddy = a.y - b.y;
    const d2 = ddx * ddx + ddy * ddy;
    if (d2 > 0.01 && d2 < P.sepR * P.sepR) {
      const d = Math.sqrt(d2);
      const f = (1 - d / P.sepR) * P.wSep;
      dx += (ddx / d) * f;
      dy += (ddy / d) * f;
    }
  });

  // 4. wall repulsion (local geometry sense)
  for (const w of sim.walls) {
    const cx = Math.max(w.x0, Math.min(w.x1, a.x));
    const cy = Math.max(w.y0, Math.min(w.y1, a.y));
    const ddx = a.x - cx, ddy = a.y - cy;
    const d = Math.hypot(ddx, ddy);
    if (d < P.wallSenseR && d > 0.001) {
      const f = (1 - d / P.wallSenseR) * P.wWall;
      dx += (ddx / d) * f;
      dy += (ddy / d) * f;
    } else if (d <= 0.001) {
      dx += P.wWall; dy += 0;
    }
  }

  // 5. the load: nearest surface point within sensing range (touch)
  const near = distToLoad(a.x, a.y, sim.load);
  let canGrab = false;
  if (near.d < P.senseR) {
    const tp = localToWorld(sim.load, near.lx, near.ly);
    let tx = tp.x - a.x, ty = tp.y - a.y;
    const td = Math.hypot(tx, ty) || 1;
    tx /= td; ty /= td;
    if (sim.grippers >= sim.antCap && near.d < P.gripRange + 9) {
      // crowd is full: orbit the load instead of piling on
      dx += P.wSeekLoad * 0.15 * tx;
      dy += P.wSeekLoad * 0.15 * ty;
      dx += -ty * a.orbitSign * P.wSeekLoad;
      dy += tx * a.orbitSign * P.wSeekLoad;
    } else {
      dx += P.wSeekLoad * tx;
      dy += P.wSeekLoad * ty;
      canGrab = near.d < P.gripRange && a.cooldown <= 0 && sim.grippers < sim.antCap;
    }
  }

  // steer
  const m = Math.hypot(dx, dy);
  if (m > 0.001) {
    const sp = P.antSpeed * a.speedMul;
    const tx = (dx / m) * sp, ty = (dy / m) * sp;
    const k = Math.min(1, dt * 6);
    a.vx += (tx - a.vx) * k;
    a.vy += (ty - a.vy) * k;
  } else {
    a.vx *= 0.9; a.vy *= 0.9;
  }
  a.x += a.vx * dt;
  a.y += a.vy * dt;

  // hard collisions: walls and the load body (seeking ants walk around it)
  sim.pushAntOutOfWalls(a);
  sim.pushAntOutOfLoad(a);

  // heading follows velocity
  const v = Math.hypot(a.vx, a.vy);
  if (v > 2) {
    const want = Math.atan2(a.vy, a.vx);
    let d = want - a.heading;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    a.heading += d * Math.min(1, dt * 10);
  }
  a.phase += v * dt * 1.6;
  if (a.cooldown > 0) a.cooldown -= dt;

  // grab attempt
  if (canGrab && rng.chance(Math.min(1, P.grabRate * dt))) {
    grabLoad(a, sim);
  }
}

export function grabLoad(a, sim) {
  const near = distToLoad(a.x, a.y, sim.load);
  a.state = HAUL;
  a.grip = { lx: near.lx, ly: near.ly, rect: near.rect };
  a.gripRect = near.rect;
  a.effort = 0.25;
  a.strain = 0;
  a.stuck = false;
  a.beh = 'none';
  a.behT = 0;
  a.fatigueT = sim.P.fatigue[0] + sim.rng.next() * (sim.P.fatigue[1] - sim.P.fatigue[0]);
  a.vx = 0; a.vy = 0;
  sim.grippers++;
  sim.events.grips++;
}

export function releaseAnt(a, sim, outward) {
  const P = sim.P;
  const wp = localToWorld(sim.load, a.grip.lx, a.grip.ly);
  // step away from the load so the ant doesn't instantly re-grab the same spot
  let ox = 0, oy = 0;
  if (outward) { ox = outward.x; oy = outward.y; }
  else {
    const d = Math.hypot(wp.x - sim.load.x, wp.y - sim.load.y) || 1;
    ox = (wp.x - sim.load.x) / d; oy = (wp.y - sim.load.y) / d;
  }
  a.x = wp.x + ox * 6;
  a.y = wp.y + oy * 6;
  a.vx = ox * 18 + sim.rng.gauss() * 8;
  a.vy = oy * 18 + sim.rng.gauss() * 8;
  a.state = SEEK;
  a.grip = null;
  a.effort = 0;
  a.strain = 0;
  a.stuck = false;
  a.beh = 'none';
  a.cooldown = P.cooldown[0] + sim.rng.next() * (P.cooldown[1] - P.cooldown[0]);
  sim.grippers--;
  sim.events.releases++;
}

// Outward surface normal (world) at an ant's grip point.
export function gripOutward(a, sim) {
  const g = a.grip;
  const rect = g.rect === 0 ? LOAD_SHAPE.crossbar : LOAD_SHAPE.stem;
  let nlx = 0, nly = 0;
  if (Math.abs(g.lx - rect.cx) / rect.hw > Math.abs(g.ly - rect.cy) / rect.hh) {
    nlx = Math.sign(g.lx - rect.cx) || 1;
  } else {
    nly = Math.sign(g.ly - rect.cy) || 1;
  }
  const c = Math.cos(sim.load.a), s = Math.sin(sim.load.a);
  return { x: c * nlx - s * nly, y: s * nlx + c * nly };
}

export function updateHaulingAnt(a, sim, dt, rng) {
  const P = sim.P;
  const load = sim.load;

  // where am I on the load, and how is that point moving? (own movement)
  const wp = localToWorld(load, a.grip.lx, a.grip.ly);
  a.x = wp.x; a.y = wp.y;
  const rx = wp.x - load.x, ry = wp.y - load.y;
  const pv = pointVelocity(load, rx, ry);
  const speedGrip = Math.hypot(pv.x, pv.y);

  // 1. scent gradient at my position (the only "global" cue, and it is weak)
  scentGrad(a.x, a.y, grad);
  let dx = P.wHaulScent * grad.x;
  let dy = P.wHaulScent * grad.y;

  // 2. personal wander
  a.wanderTheta += rng.gauss() * 1.4 * Math.sqrt(dt);
  dx += P.wHaulWander * Math.cos(a.wanderTheta);
  dy += P.wHaulWander * Math.sin(a.wanderTheta);

  // 3. stuck response: I feel the pull I put into the load and my own
  //    (non-)movement. If I have been straining without moving, I try
  //    something else: back up, pull at an angle, or let go and re-find.
  if (speedGrip < P.stallSpeed && a.effort > 0.35) {
    a.strain += dt;
  } else {
    a.strain = Math.max(0, a.strain - P.strainDecay * dt);
  }
  a.stuck = a.strain > a.strainThresh;

  if (a.stuck) {
    a.decisionT -= dt;
    if (a.decisionT <= 0) {
      a.decisionT = P.decision[0] + rng.next() * (P.decision[1] - P.decision[0]);
      const r = rng.next();
      const wall = nearestWall(a, sim, 24);
      if (wall) {
        // I can feel a wall right here: the load is pressed against it.
        const cx = Math.max(wall.x0, Math.min(wall.x1, a.x));
        const cy = Math.max(wall.y0, Math.min(wall.y1, a.y));
        let ax = a.x - cx, ay = a.y - cy;
        const am = Math.hypot(ax, ay);
        if (am > 0.001) { ax /= am; ay /= am; } else { ax = 0; ay = -1; }
        // can I feel a wall END nearby, with open space just past it?
        const open = findOpening(a, sim);
        const openW = open ? P.behOpening : 0;
        const backW = P.behBackoff + (open ? 0 : P.behOpening * 0.6);
        const slideW = P.behSlide + (open ? 0 : P.behOpening * 0.4);
        if (open && r < openW) {
          // the wall I feel ends here and beyond it is open: pull toward
          // the opening (along the wall), leaning off the wall so I slide
          a.beh = 'opening';
          a.behT = P.openingDur[0] + rng.next() * (P.openingDur[1] - P.openingDur[0]);
          let ox = open.dx + ax * 0.35, oy = open.dy + ay * 0.35;
          const om = Math.hypot(ox, oy) || 1;
          a.bx = ox / om; a.by = oy / om;
          sim.events.openings++;
        } else if (r < openW + backW) {
          // back away from the obstacle I feel
          a.beh = 'backoff';
          a.behT = P.backoffDur[0] + rng.next() * (P.backoffDur[1] - P.backoffDur[0]);
          a.bx = ax; a.by = ay;
          sim.events.backoffs++;
        } else if (r < openW + backW + slideW) {
          // pull along the wall I feel (slide toward an opening)
          a.beh = 'slide';
          a.behT = P.slideDur[0] + rng.next() * (P.slideDur[1] - P.slideDur[0]);
          if (rng.chance(0.25)) a.stickSign = -a.stickSign;
          const vertical = (wall.x1 - wall.x0) < (wall.y1 - wall.y0);
          a.slideX = vertical ? 0 : a.stickSign;
          a.slideY = vertical ? a.stickSign : 0;
          sim.events.slides++;
        } else if (r < openW + backW + slideW + P.behAngle) {
          a.beh = 'angle';
          a.behT = P.angleDur[0] + rng.next() * (P.angleDur[1] - P.angleDur[0]);
          if (rng.chance(0.3)) a.angleSign = -a.angleSign;
          a.angleOffset = a.angleSign * (P.angleRange[0] + rng.next() * (P.angleRange[1] - P.angleRange[0])) * Math.PI / 180;
          sim.events.angleShifts++;
        } else {
          releaseAnt(a, sim, gripOutward(a, sim));
          return;
        }
      } else {
        // no wall felt: jammed on something else (or myself) — try angles,
        // back up, or let go and re-find a grip somewhere else
        if (r < P.behAngleNoWall) {
          a.beh = 'angle';
          a.behT = P.angleDur[0] + rng.next() * (P.angleDur[1] - P.angleDur[0]);
          if (rng.chance(0.3)) a.angleSign = -a.angleSign;
          a.angleOffset = a.angleSign * (P.angleRange[0] + rng.next() * (P.angleRange[1] - P.angleRange[0])) * Math.PI / 180;
          sim.events.angleShifts++;
        } else if (r < P.behAngleNoWall + P.behReverseNoWall) {
          a.beh = 'reverse';
          a.behT = P.reverseDur[0] + rng.next() * (P.reverseDur[1] - P.reverseDur[0]);
          sim.events.reverses++;
        } else {
          releaseAnt(a, sim, gripOutward(a, sim));
          return;
        }
      }
    }
    if (a.beh === 'reverse') {
      dx += P.wBeh * -grad.x;
      dy += P.wBeh * -grad.y;
    } else if (a.beh === 'angle') {
      const ca = Math.cos(a.angleOffset), sa = Math.sin(a.angleOffset);
      dx += P.wBeh * (grad.x * ca - grad.y * sa);
      dy += P.wBeh * (grad.x * sa + grad.y * ca);
    } else if (a.beh === 'slide') {
      dx += P.wBeh * a.slideX;
      dy += P.wBeh * a.slideY;
    } else if (a.beh === 'opening') {
      dx += P.wBehOpening * a.bx;
      dy += P.wBehOpening * a.by;
    } else if (a.beh === 'backoff') {
      dx += P.wBeh * a.bx;
      dy += P.wBeh * a.by;
    }
    a.behT -= dt;
    if (a.behT <= 0) { a.beh = 'none'; }
  } else {
    a.beh = 'none';
    a.behT = 0;
    a.decisionT = P.decision[0] + rng.next() * (P.decision[1] - P.decision[0]);
  }

  // effort: ramp up after grabbing; strain keeps ants at full effort
  a.effort += (1 - a.effort) * Math.min(1, dt * 1.7);

  // force I put into the load at my grip point (ants slacken a little when
  // the load is already moving fast and they cannot keep up)
  const slack = 1 - 0.45 * Math.min(1, speedGrip / 38);
  const fmag = a.strength * a.effort * P.forceBase * slack;
  const m = Math.hypot(dx, dy) || 1;
  const fx = (dx / m) * fmag, fy = (dy / m) * fmag;
  load.Fx += fx;
  load.Fy += fy;
  load.Tz += rx * fy - ry * fx;

  // heading follows the direction I am pulling
  const want = Math.atan2(fy, fx);
  let d = want - a.heading;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  a.heading += d * Math.min(1, dt * 8);
  a.phase += dt * (a.stuck ? 22 : 14); // legs scrabble faster when straining

  // fatigue: let go and wander for a while
  a.fatigueT -= dt;
  if (a.fatigueT <= 0) {
    releaseAnt(a, sim, gripOutward(a, sim));
  }
}