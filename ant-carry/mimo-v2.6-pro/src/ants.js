// Ant behaviour. Each ant only reads:
//  - its own state (heading, speed, timers, memory of a wandering bias),
//  - the local scent gradient (sampled at its own position, noisy),
//  - nearby neighbours (within a few body lengths),
//  - the load surface within reach (distance + contact normal),
//  - while gripping: the pull it applies and its own velocity (= load surface
//    velocity at the grip point).
// Nothing else. No map, no load pose, no exit location, no path.

import { scentGrad, makeRng } from './world.js';
import { worldPoint, velocityAt, localVector } from './physics.js';

export const ANT = {
  radius: 4.6,
  length: 12,
  vSearch: 27,        // walking speed while searching
  vWalk: 34,          // preferred surface speed while pulling
  senseR: 44,         // neighbour sense radius (~3.5 body lengths)
  gripReach: 16,      // how close the surface must be to grip
  Fmax: 26,           // max pull force per ant
  kv: 1.6,            // force gain per (desired - actual) speed
  releaseBase: 0.02,  // spontaneous release rate /s
  releaseStress: 0.8, // extra release rate when pulling near max
  releaseStuck: 0.35, // extra release rate when jammed (no motion, high pull)
  stuckV: 2.6,
  restMin: 0.4, restMax: 2.2,
  cooldownMin: 0.3, cooldownMax: 2.6,
  surfaceWalk: [6, 14], // seconds walking the surface before gripping (motion)
  surfaceWalkStuck: [2, 5], // shorter reshuffle when the load is jammed
  turnRate: 6.5,      // rad/s steering toward desired direction
  wanderJitter: 3.2,  // rad/s of heading noise while searching
  scentBias: 0.12,    // weight of scent gradient in search steering (weak)
  pullScent: 1.0,     // weight of scent gradient in pull direction
  pullBias: 0.55,     // weight of personal persistent pull bias
  pullAlign: 0.15,    // weight of neighbour pull alignment
  pullNoise: 0.9,     // rad/s of pull-direction noise
  sepR: 11,           // ant-ant separation radius
  sepF: 95,
  inspectR: 48,       // distance at which a searcher notices the load and looks
};

function nearestOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby || 1)));
  return [ax + abx * t, ay + aby * t];
}

// Closest point on the load polygon boundary (world coords) to (px,py).
export function nearestOnLoad(poly, px, py) {
  let best = null, bestD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const [cx, cy] = nearestOnSegment(px, py, a[0], a[1], b[0], b[1]);
    const d = Math.hypot(px - cx, py - cy);
    if (d < bestD) {
      bestD = d;
      best = { x: cx, y: cy, dist: d };
    }
  }
  if (best) {
    let nx = px - best.x, ny = py - best.y;
    const l = Math.hypot(nx, ny) || 1;
    best.nx = nx / l; best.ny = ny / l;
  }
  return best;
}

export function makeAnt(rng, x, y, opts = {}) {
  const a = {
    x, y,
    a: rng() * Math.PI * 2,
    state: opts.state || 'search', // search | pull | rest
    timer: opts.timer ?? 0,
    surfaceTimer: 0,
    cooldown: opts.cooldown ?? rng() * 1.5,
    grip: null,          // {lx, ly, nx, ny} in load-local coords
    tension: 0,
    desired: [1, 0],
    // persistent personal pull bias (slow random walk) and scent noise
    biasTheta: rng() * Math.PI * 2,
    biasOmega: 0,
    scentNoise: (rng() - 0.5) * 0.5,
    Fmax: ANT.Fmax * (0.72 + 0.55 * rng()),
    releaseThresh: ANT.Fmax * (0.32 + 0.5 * rng()),
    walkSign: rng() < 0.5 ? -1 : 1,
    fatigue: 0,
    id: opts.id ?? 0,
  };
  return a;
}

// Update one ant for dt. `ctx` carries the load body, wall rects, load polygon
// and the accumulator for forces on the load.
export function updateAnt(ant, ctx, dt, rng) {
  const P = ANT;
  ant.cooldown = Math.max(0, ant.cooldown - dt);
  ant.biasOmega += (rng() - 0.5) * 2.2 * dt;
  ant.biasOmega *= Math.max(0, 1 - 1.6 * dt);
  ant.biasTheta += ant.biasOmega * dt + (rng() - 0.5) * 0.9 * dt;

  if (ant.state === 'rest') {
    ant.timer -= dt;
    ant.desired = [Math.cos(ant.a), Math.sin(ant.a)];
    ant.tension *= Math.max(0, 1 - 4 * dt);
    if (ant.timer <= 0) {
      ant.state = 'search';
      ant.grip = null;
    }
    return;
  }

  if (ant.state === 'pull') {
    const g = ant.grip;
    const [gwx, gwy] = worldPoint(ctx.load, g.lx, g.ly);
    const [vcx, vcy] = velocityAt(ctx.load, gwx, gwy);
    const speed = Math.hypot(vcx, vcy);

    // desired pull direction: scent + persistent personal bias + neighbour alignment + noise
    let [gx, gy] = scentGrad(ant.x, ant.y, 8);
    const gl = Math.hypot(gx, gy) || 1e-6;
    gx = gx / gl * P.pullScent; gy = gy / gl * P.pullScent;
    const bx = Math.cos(ant.biasTheta) * P.pullBias * ant.scentNoise * 2.2;
    const by = Math.sin(ant.biasTheta) * P.pullBias * ant.scentNoise * 2.2;
    let ax = 0, ay = 0, ac = 0;
    for (const n of ctx.neighbors.get(ant) || []) {
      if (n.state === 'pull') {
        ax += n.desired[0]; ay += n.desired[1]; ac++;
      }
    }
    if (ac > 0) { ax = ax / ac * P.pullAlign; ay = ay / ac * P.pullAlign; }
    let dx = gx + bx + ax + (rng() - 0.5) * P.pullNoise;
    let dy = gy + by + ay + (rng() - 0.5) * P.pullNoise;
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl; dy /= dl;
    ant.desired = [dx, dy];
    ant.a = Math.atan2(dy, dx);

    // bounded motor: pull the grip point toward vWalk * desired
    let fx = P.kv * (P.vWalk * dx - vcx);
    let fy = P.kv * (P.vWalk * dy - vcy);
    const fm = Math.hypot(fx, fy);
    if (fm > ant.Fmax) { fx *= ant.Fmax / fm; fy *= ant.Fmax / fm; }
    ctx.load.fx += fx;
    ctx.load.fy += fy;
    // torque about COM: r x F where r = R * (lx, ly)
    const c = Math.cos(ctx.load.a), s = Math.sin(ctx.load.a);
    const rx = g.lx * c - g.ly * s;
    const ry = g.lx * s + g.ly * c;
    ctx.load.ft += rx * fy - ry * fx;

    const tension = Math.hypot(fx, fy);
    ant.tension = tension;

    // the ant's own movement is the load surface speed at the grip point
    const stress = Math.max(0, (tension - ant.releaseThresh)) / ant.Fmax;
    const stuck = speed < P.stuckV && tension > 0.45 * ant.Fmax;
    if (stuck) ant.fatigue += dt * 1.6; else ant.fatigue = Math.max(0, ant.fatigue - dt * 0.9);
    const jammed = stuck && ant.fatigue > 1.1;
    const rate = P.releaseBase + (stuck ? P.releaseStress * stress + (jammed ? P.releaseStuck : 0) : 0) + ant.fatigue * 0.12;
    if (rng() < rate * dt) {
      ant.state = 'rest';
      ant.timer = P.restMin + rng() * (P.restMax - P.restMin);
      ant.cooldown = P.cooldownMin + rng() * (P.cooldownMax - P.cooldownMin);
      const w = stuck ? P.surfaceWalkStuck : P.surfaceWalk;
      ant.surfaceTimer = w[0] + rng() * (w[1] - w[0]);
    }
    return;
  }

  // ---- searching ----
  ant.surfaceTimer = Math.max(0, ant.surfaceTimer - dt);
  if (rng() < 0.04 * dt) ant.walkSign *= -1;

  // neighbours: alignment + separation
  let alignX = 0, alignY = 0, sepX = 0, sepY = 0, nCount = 0;
  const ns = ctx.neighbors.get(ant) || [];
  for (const n of ns) {
    alignX += Math.cos(n.a); alignY += Math.sin(n.a); nCount++;
    const dx = ant.x - n.x, dy = ant.y - n.y;
    const d = Math.hypot(dx, dy);
    if (d > 1e-3 && d < P.sepR) {
      const w = (P.sepR - d) / P.sepR;
      sepX += dx / d * w; sepY += dy / d * w;
    }
  }
  if (nCount > 0) { alignX /= nCount; alignY /= nCount; }

  // scent gradient (local, noisy)
  let [gx, gy] = scentGrad(ant.x, ant.y, 8);
  const gl = Math.hypot(gx, gy) || 1e-6;
  gx = gx / gl; gy = gy / gl;
  const noiseA = (rng() - 0.5) * ANT.wanderJitter * 2.4;
  const cs = Math.cos(noiseA), sn = Math.sin(noiseA);
  const ngx = gx * cs - gy * sn, ngy = gx * sn + gy * cs;

  let dx = ngx * P.scentBias * (0.55 + 0.9 * Math.abs(ant.scentNoise))
        + Math.cos(ant.biasTheta) * 0.72
        + alignX * 0.55
        + sepX * 1.6;
  let dy = ngy * P.scentBias * (0.55 + 0.9 * Math.abs(ant.scentNoise))
        + Math.sin(ant.biasTheta) * 0.72
        + alignY * 0.55
        + sepY * 1.6;

  const near = nearestOnLoad(ctx.poly, ant.x, ant.y);

  // Mill around the load: walk tangentially along the surface at a steady
  // stand-off, so grip points cover the whole perimeter.
  if (near && near.dist < P.inspectR) {
    const tx = -near.ny * ant.walkSign, ty = near.nx * ant.walkSign;
    const stand = P.gripReach * 0.75;
    const radial = near.dist > stand ? 1.0 : (near.dist < stand * 0.45 ? -0.7 : 0);
    dx = tx * 1.25 - near.nx * radial + sepX * 1.4;
    dy = ty * 1.25 - near.ny * radial + sepY * 1.4;
  }

  const dl = Math.hypot(dx, dy) || 1;
  dx /= dl; dy /= dl;
  ant.desired = [dx, dy];

  // steer heading toward desired direction
  const want = Math.atan2(dy, dx);
  let diff = want - ant.a;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  ant.a += Math.max(-ANT.turnRate * dt, Math.min(ANT.turnRate * dt, diff * 6 * dt));
  ant.a += (rng() - 0.5) * ANT.wanderJitter * dt;

  // move
  let speed = ANT.vSearch * (0.85 + 0.3 * rng());
  let mx = Math.cos(ant.a) * speed;
  let my = Math.sin(ant.a) * speed;
  if (near && near.dist < P.inspectR) {
    // milling on the load: walk with the local surface so the ring travels
    // with the load instead of trailing behind it
    const [lvx, lvy] = velocityAt(ctx.load, near.x, near.y);
    mx += lvx; my += lvy;
  }
  ant.x += mx * dt;
  ant.y += my * dt;

  // wall collision (circle vs AABB pushout)
  for (const w of ctx.walls) {
    const nx = Math.max(w.x, Math.min(ant.x, w.x + w.w));
    const ny = Math.max(w.y, Math.min(ant.y, w.y + w.h));
    let dxw = ant.x - nx, dyw = ant.y - ny;
    const d = Math.hypot(dxw, dyw);
    if (d < ANT.radius) {
      if (d < 1e-6) { dxw = 1; dyw = 0; }
      const l = Math.hypot(dxw, dyw);
      ant.x = nx + dxw / l * ANT.radius;
      ant.y = ny + dyw / l * ANT.radius;
      // slide along the wall: damp the heading into the wall
      const dot = Math.cos(ant.a) * (dxw / l) + Math.sin(ant.a) * (dyw / l);
      if (dot < 0) {
        const tx = -dyw / l, ty = dxw / l;
        const sgn = Math.cos(ant.a) * tx + Math.sin(ant.a) * ty >= 0 ? 1 : -1;
        ant.a = Math.atan2(ty * sgn, tx * sgn);
      }
    }
  }

  // load collision / grip
  if (near && near.dist < ANT.radius + 0.5) {
    const push = ANT.radius - near.dist;
    if (push > 0) {
      ant.x += near.nx * push;
      ant.y += near.ny * push;
    }
  }

  // grip?
  if (near && near.dist < P.gripReach && ant.cooldown <= 0 && ant.surfaceTimer <= 0) {
    const [lx, ly] = localVector(ctx.load, near.x - ctx.load.x, near.y - ctx.load.y);
    const [lnx, lny] = localVector(ctx.load, near.nx, near.ny);
    ant.grip = { lx, ly, lnx, lny };
    ant.state = 'pull';
    ant.fatigue = 0;
  }
}

// Build a neighbour map (local sensing only). Symmetric pairs within senseR.
export function buildNeighborMap(ants, senseR) {
  const map = new Map();
  const cell = senseR;
  const grid = new Map();
  for (const a of ants) {
    const k = Math.floor(a.x / cell) + ',' + Math.floor(a.y / cell);
    let arr = grid.get(k);
    if (!arr) { arr = []; grid.set(k, arr); }
    arr.push(a);
  }
  for (const a of ants) {
    const cx = Math.floor(a.x / cell), cy = Math.floor(a.y / cell);
    const list = [];
    for (let ix = -1; ix <= 1; ix++) {
      for (let iy = -1; iy <= 1; iy++) {
        const arr = grid.get((cx + ix) + ',' + (cy + iy));
        if (!arr) continue;
        for (const b of arr) {
          if (b === a) continue;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < senseR) list.push(b);
        }
      }
    }
    map.set(a, list);
  }
  return map;
}
