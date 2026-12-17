// The world: holds the ants and the load, lets each ant sense and decide, carries
// out what it decided, and steps the physics. It never tells an ant anything.

import { sin, cos, atan2 } from './dmath.js';
import { makeRng } from './rng.js';
import { makeConfig } from './config.js';
import { makeArena, makeLoadShape, poseOverlaps, inRects, insideLoad } from './geometry.js';
import { makeBody, stepBody } from './physics.js';
import { makeScent } from './scent.js';
import { senseAnt, BODY_OFFSET } from './senses.js';
import { think, newMind, onGrab, onRelease, wrap } from './brain.js';

export function createWorld(seed, overrides) {
  const cfg = makeConfig(overrides);
  const rng = makeRng(seed);
  const arena = makeArena(cfg);
  const shape = makeLoadShape(cfg);

  // The load starts in the left room, turned any way that fits.
  let x, y, a;
  do {
    x = rng.range(cfg.arena.wall1X * 0.35, cfg.arena.wall1X * 0.55);
    y = cfg.arena.H / 2 + rng.range(-5, 5);
    a = rng.range(-Math.PI, Math.PI);
  } while (poseOverlaps(shape, arena, x, y, a));

  const world = {
    seed, cfg, rng, arena, shape,
    body: makeBody(shape, cfg.load.mass, x, y, a),
    scent: makeScent(cfg.nest, cfg.scent, rng),
    ants: [],
    holders: shape.sites.map(() => null),
    claims: new Int32Array(shape.sites.length),
    nextId: 1,
    time: 0,
    through: 0,
    done: false,
    solvedAt: null,
    events: [],
    stats: { pullers: 0, lifters: 0, walkers: 0, fx: 0, fy: 0, torque: 0, friction: 0, effort: 0, speed: 0 },
  };

  // A colony already at work: some ants have hold, the rest are on their way.
  const sites = shape.sites.map((_, i) => i);
  for (let i = sites.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [sites[i], sites[j]] = [sites[j], sites[i]];
  }
  const atStart = Math.min(cfg.colony.atStart, cfg.colony.ants);
  for (const i of sites) {
    if (world.ants.length >= atStart) break;
    const ant = spawnAnt(world, x, y);
    takeHold(world, ant, i, null);
    if (ant.site < 0) world.ants.pop();
  }
  while (world.ants.length < cfg.colony.ants) scatterAnt(world);
  return world;
}

function sniffAround(world, ant) {
  const s = world.cfg.sense.feeler;
  const hx = cos(ant.heading) * s;
  const hy = sin(ant.heading) * s;
  return {
    front: world.scent.sniff(ant.x + hx, ant.y + hy),
    back: world.scent.sniff(ant.x - hx, ant.y - hy),
    left: world.scent.sniff(ant.x + hy, ant.y - hx),
    right: world.scent.sniff(ant.x - hy, ant.y + hx),
  };
}

function spawnAnt(world, x, y) {
  const { rng, cfg } = world;
  const heading = rng.range(-Math.PI, Math.PI);
  const ant = {
    id: world.nextId++,
    x, y, heading,
    felt: heading,
    site: -1,
    target: -1,
    pulling: false,
    strength: cfg.ant.strength * (1 + cfg.ant.strengthSpread * rng.range(-1, 1)),
    walked: rng.range(0, 10),
    mind: newMind(cfg.ant, rng),
  };
  world.ants.push(ant);
  return ant;
}

// New walkers start around the load, or anywhere in the room.
function scatterAnt(world) {
  const { rng, arena, cfg, body } = world;
  let x, y;
  let tries = 0;
  do {
    if (rng.chance(0.65)) {
      x = body.x + rng.gauss() * 8;
      y = body.y + rng.gauss() * 8;
    } else {
      x = rng.range(1, cfg.arena.W - 1);
      y = rng.range(1, cfg.arena.H - 1);
    }
  } while ((x < 0.5 || y < 0.5 || x > arena.W - 0.5 || y > arena.H - 0.5 || inRects(arena.rects, x, y, 0.3) ||
    onLoad(world, x, y)) && ++tries < 200);
  if (tries >= 200) {
    x = 4;
    y = 4;
  }
  return spawnAnt(world, x, y);
}

function onLoad(world, x, y) {
  const { body, shape } = world;
  const c = cos(body.a);
  const s = sin(body.a);
  const dx = x - body.x;
  const dy = y - body.y;
  return insideLoad(shape, c * dx + s * dy, -s * dx + c * dy, 0.4);
}

function takeHold(world, ant, i, sense) {
  if (world.holders[i] !== null) return;
  const site = world.shape.sites[i];
  const b = world.body;
  const c = cos(b.a);
  const s = sin(b.a);
  const nx = site.nx * c - site.ny * s;
  const ny = site.nx * s + site.ny * c;
  const gx = b.x + site.lx * c - site.ly * s;
  const gy = b.y + site.lx * s + site.ly * c;
  const bx = gx + nx * BODY_OFFSET;
  const by = gy + ny * BODY_OFFSET;
  if (inRects(world.arena.rects, bx, by, 0.12)) return;
  world.holders[i] = ant.id;
  ant.site = i;
  ant.heading = atan2(ny, nx);
  ant.x = bx;
  ant.y = by;
  ant.pulling = false;
  if (!sense) {
    // Ants already holding when the run opens take their first sniff from their place.
    ant.felt = ant.heading;
    sense = { smell: sniffAround(world, ant) };
  }
  onGrab(ant.mind, sense, world.cfg.ant, world.rng);
  if (world.time > 0 && world.events.length < 64) world.events.push({ type: 'grab', x: bx, y: by, site: i });
}

function letGo(world, ant) {
  if (ant.site < 0) return;
  world.holders[ant.site] = null;
  ant.site = -1;
  ant.pulling = false;
  onRelease(ant.mind, world.cfg.ant, world.rng);
}

function moveWalker(world, ant, action, dt) {
  const { cfg, arena, body, shape } = world;
  const maxTurn = cfg.ant.turnRate * dt * 1.5;
  ant.heading = wrap(ant.heading + Math.max(-maxTurn, Math.min(maxTurn, action.turn)));
  const step = action.speed * dt;
  let nx = ant.x + cos(ant.heading) * step;
  let ny = ant.y + sin(ant.heading) * step;

  // Walkers go round the load rather than over it.
  const dx = nx - body.x;
  const dy = ny - body.y;
  if (dx * dx + dy * dy < (shape.reach + 1) * (shape.reach + 1)) {
    const c = cos(body.a);
    const s = sin(body.a);
    const lx = c * dx + s * dy;
    const ly = -s * dx + c * dy;
    if (insideLoad(shape, lx, ly, 0.2)) {
      for (const p of shape.parts) {
        if (lx <= p.x0 - 0.2 || lx >= p.x1 + 0.2 || ly <= p.y0 - 0.2 || ly >= p.y1 + 0.2) continue;
        const out = [lx - p.x0, p.x1 - lx, ly - p.y0, p.y1 - ly];
        const f = out.indexOf(Math.min(...out));
        const ox = f === 0 ? -1 : f === 1 ? 1 : 0;
        const oy = f === 2 ? -1 : f === 3 ? 1 : 0;
        const push = step * 1.3;
        nx += (ox * c - oy * s) * push;
        ny += (ox * s + oy * c) * push;
        break;
      }
    }
  }

  // An ant keeps a little off the walls. One that is already closer than that
  // (just squeezed off the load) may still move, so long as it stays out of them.
  const pad = inRects(arena.rects, ant.x, ant.y, 0.22) ? 0.01 : 0.22;
  if (inRects(arena.rects, nx, ny, pad)) {
    if (!inRects(arena.rects, nx, ant.y, pad)) ny = ant.y;
    else if (!inRects(arena.rects, ant.x, ny, pad)) nx = ant.x;
    else {
      nx = ant.x;
      ny = ant.y;
    }
    ant.heading = wrap(ant.heading + ant.mind.hand * maxTurn);
  }
  ant.walked += step;
  ant.x = nx;
  ant.y = ny;
}

// Ant bodies take up room: walkers that overlap anyone are nudged apart.
// (Holders are anchored by their jaws, so only the walkers give way.)
function jostle(world) {
  const { ants, arena, cfg } = world;
  const room = 0.7;
  const cols = Math.ceil(arena.W / room) + 1;
  const rows = Math.ceil(arena.H / room) + 1;
  const head = new Int32Array(cols * rows).fill(-1);
  const next = new Int32Array(ants.length);
  const cellX = (x) => Math.max(0, Math.min(cols - 1, Math.floor(x / room)));
  const cellY = (y) => Math.max(0, Math.min(rows - 1, Math.floor(y / room)));
  for (let i = 0; i < ants.length; i++) {
    const c = cellY(ants[i].y) * cols + cellX(ants[i].x);
    next[i] = head[c];
    head[c] = i;
  }
  for (let i = 0; i < ants.length; i++) {
    const a = ants[i];
    if (a.site >= 0) continue;
    const cx = cellX(a.x);
    const cy = cellY(a.y);
    let px = 0, py = 0;
    for (let gy = Math.max(0, cy - 1); gy <= Math.min(rows - 1, cy + 1); gy++) {
      for (let gx = Math.max(0, cx - 1); gx <= Math.min(cols - 1, cx + 1); gx++) {
        for (let j = head[gy * cols + gx]; j >= 0; j = next[j]) {
          if (j === i) continue;
          const dx = a.x - ants[j].x;
          const dy = a.y - ants[j].y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= room * room || d2 < 1e-6) continue;
          const d = Math.sqrt(d2);
          const push = ((room - d) / d) * (ants[j].site >= 0 ? 0.5 : 0.25);
          px += dx * push;
          py += dy * push;
        }
      }
    }
    if (px === 0 && py === 0) continue;
    const limit = cfg.ant.walkSpeed * cfg.dt;
    const m = Math.sqrt(px * px + py * py);
    if (m > limit) {
      px *= limit / m;
      py *= limit / m;
    }
    const pad = inRects(arena.rects, a.x, a.y, 0.22) ? 0.01 : 0.22;
    if (!inRects(arena.rects, a.x + px, a.y + py, pad)) {
      a.x += px;
      a.y += py;
    }
  }
}

// Put a gripping ant's body where its jaws are, and shake it off if a wall leaves no room.
function seatHolder(world, ant, turnedBy) {
  const site = world.shape.sites[ant.site];
  const b = world.body;
  const c = cos(b.a);
  const s = sin(b.a);
  const gx = b.x + site.lx * c - site.ly * s;
  const gy = b.y + site.lx * s + site.ly * c;
  const normal = atan2(site.nx * s + site.ny * c, site.nx * c - site.ny * s);
  const swivel = world.cfg.ant.swivel;
  let h = wrap(ant.heading + turnedBy);
  const off = wrap(h - normal);
  if (off > swivel) h = wrap(normal + swivel);
  else if (off < -swivel) h = wrap(normal - swivel);

  let bx = gx + cos(h) * BODY_OFFSET;
  let by = gy + sin(h) * BODY_OFFSET;
  if (inRects(world.arena.rects, bx, by, 0.12)) {
    h = normal;
    bx = gx + cos(h) * BODY_OFFSET;
    by = gy + sin(h) * BODY_OFFSET;
    if (inRects(world.arena.rects, bx, by, 0.12)) {
      // Squeezed off. It drops where its jaws were, which is never inside a wall.
      letGo(world, ant);
      ant.x = gx;
      ant.y = gy;
      return;
    }
  }
  ant.heading = h;
  ant.walked += Math.sqrt((bx - ant.x) * (bx - ant.x) + (by - ant.y) * (by - ant.y));
  ant.x = bx;
  ant.y = by;
}

export function stepWorld(world) {
  const { cfg, rng, body, shape, arena, ants, stats } = world;
  const dt = cfg.dt;
  const wrench = { fx: 0, fy: 0, torque: 0 };
  let pullers = 0, lifters = 0, effort = 0;

  world.claims.fill(0);
  for (const ant of ants) {
    const sense = senseAnt(world, ant, dt);
    const action = think(ant.mind, sense, cfg.ant, rng);
    ant.sense = sense; // kept so the person can look at exactly what this ant knew
    if (ant.site < 0) {
      if (ant.target >= 0 && sense.spot.dist < 1.6) world.claims[ant.target] = ant.id;
      moveWalker(world, ant, action, dt);
      if (action.grab && ant.target >= 0) takeHold(world, ant, ant.target, sense);
      continue;
    }
    if (action.release) {
      const out = { x: ant.x, y: ant.y };
      letGo(world, ant);
      ant.x = out.x;
      ant.y = out.y;
      continue;
    }
    // It swings its body towards where it wants to pull, as fast as it can.
    const turn = Math.max(-cfg.ant.bodyTurn * dt, Math.min(cfg.ant.bodyTurn * dt, action.aim));
    ant.heading = wrap(ant.heading + turn);
    ant.pulling = action.pull;
    if (action.pull) {
      pullers++;
      const site = shape.sites[ant.site];
      const c = cos(body.a);
      const s = sin(body.a);
      const rx = site.lx * c - site.ly * s;
      const ry = site.lx * s + site.ly * c;
      const fx = cos(ant.heading) * ant.strength;
      const fy = sin(ant.heading) * ant.strength;
      wrench.fx += fx;
      wrench.fy += fy;
      wrench.torque += rx * fy - ry * fx;
      effort += ant.strength;
    } else {
      lifters++;
    }
  }

  jostle(world);

  const friction = Math.max(cfg.physics.frictionMin, cfg.physics.friction - cfg.physics.lift * lifters);
  const before = body.a;
  const contacts = stepBody(body, shape, arena, wrench, friction, cfg.physics, dt);
  capSpeed(body, shape, cfg.physics.maxSpeed);
  const turned = body.a - before;

  for (const ant of ants) {
    if (ant.site >= 0) seatHolder(world, ant, turned);
  }

  for (const k of contacts) {
    if (k.approach > 0.5 && k.j > 0 && world.events.length < 64) {
      world.events.push({ type: 'impact', x: k.x, y: k.y, strength: k.approach });
    }
  }

  stats.pullers = pullers;
  stats.lifters = lifters;
  stats.walkers = ants.length - pullers - lifters;
  stats.fx = wrench.fx;
  stats.fy = wrench.fy;
  stats.torque = wrench.torque;
  stats.friction = friction;
  stats.effort = effort;
  stats.speed = Math.sqrt(body.vx * body.vx + body.vy * body.vy);

  world.time += dt;
  trackProgress(world);
}

function capSpeed(body, shape, max) {
  const v = Math.sqrt(body.vx * body.vx + body.vy * body.vy);
  if (v > max) {
    body.vx *= max / v;
    body.vy *= max / v;
  }
  const maxSpin = max / shape.reach;
  if (body.w > maxSpin) body.w = maxSpin;
  if (body.w < -maxSpin) body.w = -maxSpin;
}

// How many walls is the whole load beyond? For the scoreboard only; no ant can see it.
export function wallsPassed(world) {
  const { body, shape, arena } = world;
  const c = cos(body.a);
  const s = sin(body.a);
  let passed = 0;
  for (const wall of arena.walls) {
    if (shape.outline.every(([px, py]) => body.x + px * c - py * s > wall.x1)) passed++;
  }
  return passed;
}

function trackProgress(world) {
  const passed = wallsPassed(world);
  if (passed > world.through && !world.done) {
    world.through = passed;
    world.events.push({ type: 'slit', n: passed });
    if (passed === world.arena.walls.length) {
      world.done = true;
      world.solvedAt = world.time;
      world.events.push({ type: 'success' });
    }
  }
  if (!world.done && world.time >= world.cfg.timeLimit) {
    world.done = true;
    world.events.push({ type: 'gaveUp' });
  }
}

// ---------------------------------------------------- what the person can do

export function addAnt(world, x, y) {
  const { arena } = world;
  if (x < 0.4 || y < 0.4 || x > arena.W - 0.4 || y > arena.H - 0.4) return false;
  if (inRects(arena.rects, x, y, 0.3) || world.ants.length >= 400) return false;
  spawnAnt(world, x, y);
  return true;
}

export function removeAntsNear(world, x, y, radius) {
  let n = 0;
  for (let i = world.ants.length - 1; i >= 0; i--) {
    const a = world.ants[i];
    if ((a.x - x) * (a.x - x) + (a.y - y) * (a.y - y) > radius * radius) continue;
    letGo(world, a);
    world.ants.splice(i, 1);
    n++;
  }
  return n;
}

export function setColonySize(world, n) {
  while (world.ants.length < n) scatterAnt(world);
  // Walkers leave first; holders only if there is nobody else.
  for (let i = world.ants.length - 1; i >= 0 && world.ants.length > n; i--) {
    if (world.ants[i].site < 0) world.ants.splice(i, 1);
  }
  while (world.ants.length > n) {
    const a = world.ants.pop();
    letGo(world, a);
  }
}
