import Matter from 'matter-js';

const { Engine, Bodies, Body, Composite, Vertices } = Matter;

export const WORLD = Object.freeze({
  width: 1200,
  height: 700,
  nest: { x: 1090, y: 350 },
  walls: [
    { x: 500, gapY: 350, gap: 140 },
    { x: 800, gapY: 350, gap: 140 },
  ],
  wallThickness: 30,
  bounds: { left: 45, right: 1155, top: 55, bottom: 645 },
});

export const LOAD = Object.freeze({
  barWidth: 104,
  barHeight: 18,
  barY: -39,
  stemWidth: 20,
  stemHeight: 100,
  stemY: 20,
  outline: [
    { x: -52, y: -48 }, { x: 52, y: -48 }, { x: 52, y: -30 },
    { x: 10, y: -30 }, { x: 10, y: 70 }, { x: -10, y: 70 },
    { x: -10, y: -30 }, { x: -52, y: -30 },
  ],
});

export const ANT_STATES = Object.freeze({
  PULL: 'pull',
  YIELD: 'yield',
  SIDLE: 'sidle',
  SEARCH: 'search',
});

const DT = 1 / 120;
const TAU = Math.PI * 2;
const SENSE_RADIUS = 52; // 5.2 body lengths; never a global map query.
const ANT_LENGTH = 10;

export function hashSeed(value) {
  const text = String(value ?? 1);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 1;
}

export function makeRng(seed) {
  let a = hashSeed(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const length = (v) => Math.hypot(v.x, v.y);
const normalize = (v, fallback = { x: 1, y: 0 }) => {
  const m = length(v);
  return m > 1e-9 ? { x: v.x / m, y: v.y / m } : { ...fallback };
};
const rotate = (v, a) => ({
  x: v.x * Math.cos(a) - v.y * Math.sin(a),
  y: v.x * Math.sin(a) + v.y * Math.cos(a),
});
const dot = (a, b) => a.x * b.x + a.y * b.y;

function closestOnSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = dx * dx + dy * dy;
  const t = d ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / d, 0, 1) : 0;
  return { x: a.x + dx * t, y: a.y + dy * t };
}

function raySegment(origin, direction, a, b, maxDistance) {
  const sx = b.x - a.x;
  const sy = b.y - a.y;
  const den = direction.x * sy - direction.y * sx;
  if (Math.abs(den) < 1e-8) return Infinity;
  const qx = a.x - origin.x;
  const qy = a.y - origin.y;
  const t = (qx * sy - qy * sx) / den;
  const u = (qx * direction.y - qy * direction.x) / den;
  return t >= 0 && t <= maxDistance && u >= 0 && u <= 1 ? t : Infinity;
}

function buildPerimeter() {
  const points = [];
  const spacing = 5;
  for (let i = 0; i < LOAD.outline.length; i++) {
    const a = LOAD.outline[i];
    const b = LOAD.outline[(i + 1) % LOAD.outline.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const count = Math.max(1, Math.round(len / spacing));
    // Outline is clockwise in screen coordinates: outward is right of each edge.
    const normal = normalize({ x: dy, y: -dx });
    for (let j = 0; j < count; j++) {
      const t = j / count;
      points.push({
        point: { x: a.x + dx * t, y: a.y + dy * t },
        normal,
        edge: i,
      });
    }
  }
  return points;
}

const PERIMETER = buildPerimeter();

export class AntSimulation {
  constructor(seed = 1, antCount = 44) {
    this.seed = hashSeed(seed);
    this.label = String(seed);
    this.rng = makeRng(this.seed);
    this.time = 0;
    this.steps = 0;
    this.through = 0;
    this.done = false;
    this.events = [];
    this.impulse = 0;
    this.peakSpeed = 0;
    this.initialAntCount = antCount;
    this.engine = Engine.create({
      positionIterations: 12,
      velocityIterations: 10,
      constraintIterations: 4,
      enableSleeping: false,
    });
    this.engine.gravity.x = 0;
    this.engine.gravity.y = 0;
    this.engine.gravity.scale = 0;
    this.walls = [];
    this.wallBodies = [];
    this.loadShape = [];
    this._makeWorld();
    this.ants = [];
    this.nextAntId = 1;
    this.setAntCount(antCount);
    this._updateLoadShape();
  }

  _staticRect(x, y, width, height, kind = 'wall', chamfer = 0) {
    const options = {
      isStatic: true,
      friction: 0.08,
      frictionStatic: 0.12,
      restitution: 0,
      label: kind,
    };
    if (chamfer) options.chamfer = { radius: chamfer, quality: 3 };
    const body = Bodies.rectangle(x, y, width, height, options);
    body.plugin.kind = kind;
    Composite.add(this.engine.world, body);
    if (kind === 'wall' || kind === 'boundary') this.wallBodies.push(body);
    return body;
  }

  _makeWorld() {
    const b = WORLD.bounds;
    const t = WORLD.wallThickness;
    this._staticRect((b.left + b.right) / 2, b.top - 20, b.right - b.left + 80, 40, 'boundary');
    this._staticRect((b.left + b.right) / 2, b.bottom + 20, b.right - b.left + 80, 40, 'boundary');
    this._staticRect(b.left - 20, (b.top + b.bottom) / 2, 40, b.bottom - b.top, 'boundary');
    this._staticRect(b.right + 20, (b.top + b.bottom) / 2, 40, b.bottom - b.top, 'boundary');

    WORLD.walls.forEach((spec, index) => {
      const gapTop = spec.gapY - spec.gap / 2;
      const gapBottom = spec.gapY + spec.gap / 2;
      const top = this._staticRect(spec.x, (b.top + gapTop) / 2, t, gapTop - b.top, 'wall', 16);
      const bottom = this._staticRect(spec.x, (gapBottom + b.bottom) / 2, t, gapBottom - b.top, 'wall', 16);
      top.plugin.wallIndex = index;
      bottom.plugin.wallIndex = index;
      this.walls.push(top, bottom);
    });

    const start = {
      x: 222 + (this.rng() - 0.5) * 12,
      y: 350 + (this.rng() - 0.5) * 34,
    };
    const material = {
      friction: 0.055,
      frictionStatic: 0.08,
      frictionAir: 0.035,
      restitution: 0,
      density: 0.0012,
      label: 'load',
    };
    const bar = Bodies.rectangle(start.x, start.y + LOAD.barY, LOAD.barWidth, LOAD.barHeight, {
      ...material, chamfer: { radius: 3, quality: 2 },
    });
    const stem = Bodies.rectangle(start.x, start.y + LOAD.stemY, LOAD.stemWidth, LOAD.stemHeight, {
      ...material, chamfer: { radius: 3, quality: 2 },
    });
    this.load = Body.create({ parts: [bar, stem], ...material });
    Body.setAngle(this.load, -Math.PI / 2 + (this.rng() - 0.5) * 1.25);
    const barOffset = rotate({
      x: this.load.parts[1].position.x - this.load.position.x,
      y: this.load.parts[1].position.y - this.load.position.y,
    }, -this.load.angle);
    this._originLocal = { x: barOffset.x, y: barOffset.y - LOAD.barY };
    Composite.add(this.engine.world, this.load);
    this.load.plugin.kind = 'load';
    this.previousThrough = 0;
  }

  _perimeterWorld(index) {
    const item = PERIMETER[(index + PERIMETER.length) % PERIMETER.length];
    // This is the ant's local tactile frame: a point and outward normal on the patch
    // under its feet. It is not exposed as a yaw, centre, or global load pose.
    const worldOrigin = {
      x: this.load.position.x + rotate(this._originLocal, this.load.angle).x,
      y: this.load.position.y + rotate(this._originLocal, this.load.angle).y,
    };
    const p = rotate(item.point, this.load.angle);
    return {
      point: { x: worldOrigin.x + p.x, y: worldOrigin.y + p.y },
      normal: rotate(item.normal, this.load.angle),
      edge: item.edge,
      origin: worldOrigin,
    };
  }

  _gripWorld(ant) {
    const item = this._perimeterWorld(ant.surfaceIndex);
    const offset = ant.gripOffset || 5.5;
    return {
      point: {
        x: item.point.x + item.normal.x * offset,
        y: item.point.y + item.normal.y * offset,
      },
      contact: item.point,
      normal: item.normal,
    };
  }

  _makeAnt(position = null, surfaceIndex = null) {
    const id = this.nextAntId++;
    const rng = makeRng((this.seed ^ Math.imul(id, 0x9e3779b1)) >>> 0);
    const index = surfaceIndex ?? Math.floor(rng() * PERIMETER.length);
    const ant = {
      id,
      rng,
      state: id % 8 === 0 ? ANT_STATES.SEARCH : ANT_STATES.PULL,
      stateTime: 0,
      age: 0,
      stateDuration: id % 8 === 0 ? 0.5 + rng() * 1.5 : 0,
      strain: 0,
      strainLimit: 0.55 + rng() * 0.85,
      surfaceIndex: index,
      surfaceFloat: index,
      crawlDirection: rng() < 0.5 ? -1 : 1,
      hand: 1,
      sidleTravel: 0,
      gripOffset: 5 + rng() * 2,
      desired: { x: 1, y: 0 },
      lastPull: { x: 1, y: 0 },
      velocity: { x: 0, y: 0 },
      previousPosition: null,
      position: position ? { ...position } : null,
      attached: !position,
      free: !!position,
      force: { x: 0, y: 0 },
      resistance: 0,
      phase: rng() * TAU,
      heading: rng() * TAU,
      sensedWall: 0,
    };
    if (!ant.attached) ant.state = ANT_STATES.SEARCH;
    return ant;
  }

  setAntCount(count) {
    const target = clamp(Math.round(count), 4, 120);
    while (this.ants.length < target) {
      let ant;
      if (this.time === 0 && this.ants.length < this.initialAntCount) {
        ant = this._makeAnt();
        // Even initial coverage with small seeded irregularities, not role assignments.
        ant.surfaceIndex = Math.floor((this.ants.length / target) * PERIMETER.length + ant.rng() * 3) % PERIMETER.length;
        ant.surfaceFloat = ant.surfaceIndex;
      } else {
        const a = this.rng() * TAU;
        const p = { x: this.load.position.x + Math.cos(a) * 82, y: this.load.position.y + Math.sin(a) * 82 };
        ant = this._makeAnt(p);
      }
      this.ants.push(ant);
    }
    if (this.ants.length > target) this.ants.length = target;
  }

  addAnt(x, y) {
    if (this.ants.length >= 120) return null;
    const ant = this._makeAnt({ x, y });
    this.ants.push(ant);
    return ant;
  }

  removeAntAt(x, y, radius = 18) {
    let best = -1;
    let bestD = radius * radius;
    this.ants.forEach((ant, i) => {
      const p = ant.free ? ant.position : this._gripWorld(ant).point;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0) this.ants.splice(best, 1);
    return best >= 0;
  }

  _updateLoadShape() {
    const grip = this._perimeterWorld(0);
    const o = grip.origin;
    this.loadShape = LOAD.outline.map((p) => {
      const q = rotate(p, this.load.angle);
      return { x: o.x + q.x, y: o.y + q.y };
    });
  }

  // A scalar, unoccluded scent field. Only four samples at the ant's antennae are returned.
  _scentAt(p) {
    const dx = p.x - WORLD.nest.x;
    const dy = p.y - WORLD.nest.y;
    return 1 / (1 + Math.hypot(dx, dy) / 230);
  }

  _smell(p) {
    const e = 1.5;
    const dx = (this._scentAt({ x: p.x + e, y: p.y }) - this._scentAt({ x: p.x - e, y: p.y })) / (2 * e);
    const dy = (this._scentAt({ x: p.x, y: p.y + e }) - this._scentAt({ x: p.x, y: p.y - e })) / (2 * e);
    return normalize({ x: dx, y: dy });
  }

  _senseWall(p) {
    let best = null;
    let bestMetric = SENSE_RADIUS;
    for (const body of this.wallBodies) {
      const vertices = body.vertices;
      const inside = Vertices.contains(vertices, p);
      for (let i = 0; i < vertices.length; i++) {
        const q = closestOnSegment(p, vertices[i], vertices[(i + 1) % vertices.length]);
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        // An antenna tip can be pressed against, or fractionally into, a wall even though
        // the rigid load cannot. In that case the tactile normal points toward free space.
        const metric = inside ? d / 1000 : d;
        if (metric < bestMetric) {
          bestMetric = metric;
          best = {
            distance: inside ? 0 : d,
            normal: normalize(inside ? { x: q.x - p.x, y: q.y - p.y } : { x: p.x - q.x, y: p.y - q.y }),
            point: q,
            inside,
          };
        }
      }
    }
    return best;
  }

  _castRay(origin, direction, maxDistance = SENSE_RADIUS) {
    let nearest = maxDistance;
    for (const body of this.wallBodies) {
      const vertices = body.vertices;
      for (let i = 0; i < vertices.length; i++) {
        nearest = Math.min(nearest, raySegment(origin, direction, vertices[i], vertices[(i + 1) % vertices.length], nearest));
      }
    }
    return nearest;
  }

  _avoidWalls(p, scent, ant) {
    const directClearance = this._castRay(p, scent);
    const wall = this._senseWall(p);
    ant.sensedWall = wall ? wall.distance : SENSE_RADIUS;
    if (wall?.inside) {
      // Back out along the contacted surface while retaining a little scent bias.
      return normalize({ x: wall.normal.x + scent.x * 0.32, y: wall.normal.y + scent.y * 0.32 });
    }
    if (directClearance >= SENSE_RADIUS - 0.01 && (!wall || wall.distance > 9)) return scent;

    const angles = [0, 0.25, -0.25, 0.5, -0.5, 0.82, -0.82, 1.15, -1.15, 1.57, -1.57];
    let bestDirection = scent;
    let bestScore = -Infinity;
    for (const angle of angles) {
      const direction = rotate(scent, angle);
      const clearance = this._castRay(p, direction);
      let score = clearance + Math.cos(angle) * 9 - Math.abs(angle) * 0.8;
      if (wall && wall.distance < 12) score += Math.max(0, dot(direction, wall.normal)) * (12 - wall.distance) * 1.8;
      // A tiny, persistent individual preference prevents perfect symmetry without shared information.
      score += Math.sin(ant.phase + angle * 2) * 0.08;
      if (score > bestScore) { bestScore = score; bestDirection = direction; }
    }
    return bestDirection;
  }

  _nearestSurface(p, maxDistance = 48) {
    let best = null;
    let bestDistance = maxDistance;
    for (let i = 0; i < PERIMETER.length; i++) {
      const item = this._perimeterWorld(i);
      const d = Math.hypot(item.point.x - p.x, item.point.y - p.y);
      if (d < bestDistance) { bestDistance = d; best = { index: i, ...item, distance: d }; }
    }
    return best;
  }

  _enterState(ant, state) {
    ant.state = state;
    ant.stateTime = 0;
    if (state === ANT_STATES.YIELD) ant.stateDuration = 0.22 + ant.rng() * 0.42;
    if (state === ANT_STATES.SIDLE) {
      ant.stateDuration = 0.7 + ant.rng() * 1.15;
      ant.sidleTravel = 0;
      ant.hand = ant.rng() < 0.25 ? -1 : 1;
    }
    if (state === ANT_STATES.SEARCH) {
      ant.stateDuration = 0.8 + ant.rng() * 1.8;
      ant.crawlDirection = ant.rng() < 0.5 ? -1 : 1;
      ant.strain = 0;
      ant.strainLimit = 0.55 + ant.rng() * 0.9;
    }
  }

  _updateFreeAnt(ant, dt) {
    const p = ant.position;
    const scent = this._smell(p);
    const nearby = this._nearestSurface(p);
    let desired;
    if (nearby) {
      desired = nearby.distance < 9 ? scent : normalize({ x: nearby.point.x - p.x, y: nearby.point.y - p.y });
      if (nearby.distance < 9) {
        ant.free = false;
        ant.attached = true;
        ant.surfaceIndex = nearby.index;
        ant.surfaceFloat = nearby.index;
        ant.previousPosition = null;
        this._enterState(ant, ANT_STATES.PULL);
        return;
      }
    } else {
      // No load cue: a local, slowly changing search heading plus the weak scent.
      const wander = { x: Math.cos(ant.phase + ant.age * 0.7), y: Math.sin(ant.phase + ant.age * 0.7) };
      desired = normalize({ x: scent.x * 0.55 + wander.x * 0.45, y: scent.y * 0.55 + wander.y * 0.45 });
    }
    desired = this._avoidWalls(p, desired, ant);
    ant.desired = desired;
    const speed = 32;
    const next = { x: p.x + desired.x * speed * dt, y: p.y + desired.y * speed * dt };
    const close = this._senseWall(next);
    if (close && close.distance < 3) {
      next.x += close.normal.x * (3 - close.distance);
      next.y += close.normal.y * (3 - close.distance);
    }
    ant.velocity = { x: (next.x - p.x) / dt, y: (next.y - p.y) / dt };
    ant.position = next;
    ant.heading = Math.atan2(desired.y, desired.x);
    ant.force = { x: 0, y: 0 };
  }

  _stepAnt(ant, dt) {
    ant.stateTime += dt;
    ant.age += dt;
    if (ant.free) { this._updateFreeAnt(ant, dt); return; }

    if (ant.state === ANT_STATES.SEARCH) {
      ant.surfaceFloat += ant.crawlDirection * dt * 7.0;
      ant.surfaceIndex = ((Math.round(ant.surfaceFloat) % PERIMETER.length) + PERIMETER.length) % PERIMETER.length;
    }

    const grip = this._gripWorld(ant);
    const p = grip.point;
    if (!ant.previousPosition) ant.previousPosition = { ...p };
    const rawVelocity = { x: (p.x - ant.previousPosition.x) / dt, y: (p.y - ant.previousPosition.y) / dt };
    ant.velocity = { x: ant.velocity.x * 0.75 + rawVelocity.x * 0.25, y: ant.velocity.y * 0.75 + rawVelocity.y * 0.25 };
    ant.previousPosition = { ...p };
    ant.position = p;

    const scent = this._smell(p);
    const drive = this._avoidWalls(p, scent, ant);
    let desired = drive;
    let targetSpeed = 43;
    let maxForce = 0.00012;

    if (ant.state === ANT_STATES.PULL) {
      const along = dot(ant.velocity, ant.lastPull);
      if (along < 2.2 && ant.stateTime > 0.3) ant.strain += dt;
      else ant.strain = Math.max(0, ant.strain - dt * 1.8);
      if (ant.strain > ant.strainLimit) this._enterState(ant, ANT_STATES.YIELD);
      ant.lastPull = drive;
    }

    if (ant.state === ANT_STATES.YIELD) {
      desired = ant.lastPull;
      targetSpeed = 0;
      maxForce = 0;
      if (ant.stateTime >= ant.stateDuration) this._enterState(ant, ANT_STATES.SIDLE);
    } else if (ant.state === ANT_STATES.SIDLE) {
      // Tactile left-hand rule: follow the load surface at this one grip, while easing backward.
      // The ant has no yaw, centre, moment arm, or collective jam signal.
      const tangent = { x: -grip.normal.y * ant.hand, y: grip.normal.x * ant.hand };
      desired = normalize({ x: tangent.x - ant.lastPull.x * 0.85, y: tangent.y - ant.lastPull.y * 0.85 });
      targetSpeed = 30;
      maxForce = 0.00010;
      ant.sidleTravel += Math.max(0, dot(rawVelocity, desired)) * dt;
      if (ant.stateTime >= ant.stateDuration) this._enterState(ant, ANT_STATES.SEARCH);
    } else if (ant.state === ANT_STATES.SEARCH) {
      desired = normalize({ x: grip.normal.x * 0.25 + ant.crawlDirection * -grip.normal.y, y: grip.normal.y * 0.25 + ant.crawlDirection * grip.normal.x });
      targetSpeed = 0;
      maxForce = 0;
      if (ant.stateTime >= ant.stateDuration) this._enterState(ant, ANT_STATES.PULL);
    }

    ant.desired = desired;
    ant.resistance = clamp(1 - dot(ant.velocity, drive) / 24, 0, 1);
    if (maxForce > 0) {
      const velocityError = {
        x: desired.x * targetSpeed - ant.velocity.x,
        y: desired.y * targetSpeed - ant.velocity.y,
      };
      const magnitude = clamp(length(velocityError) / Math.max(12, targetSpeed), 0, 1);
      const force = { x: desired.x * maxForce * magnitude, y: desired.y * maxForce * magnitude };
      ant.force = force;
      Body.applyForce(this.load, grip.contact, force);
    } else {
      ant.force = { x: 0, y: 0 };
    }
    const headingTarget = Math.atan2(desired.y, desired.x);
    let delta = ((headingTarget - ant.heading + Math.PI * 3) % TAU) - Math.PI;
    ant.heading += delta * 0.18;
  }

  step(dt = DT) {
    if (dt !== DT) throw new Error('AntSimulation uses a fixed 1/120 s step');
    this.events.length = 0;
    this.impulse = 0;
    for (const ant of this.ants) {
      this._stepAnt(ant, dt);
      this.impulse += length(ant.force);
    }
    Engine.update(this.engine, dt * 1000, 1);
    this.time += dt;
    this.steps++;
    this._updateLoadShape();

    const speed = length(this.load.velocity) * 60;
    this.peakSpeed = Math.max(this.peakSpeed, speed);
    let cleared = 0;
    for (const spec of WORLD.walls) {
      if (this.load.bounds.min.x > spec.x + WORLD.wallThickness / 2 + 1) cleared++;
    }
    if (cleared > this.through) {
      this.events.push({ type: 'cleared', count: cleared, time: this.time });
      this.through = cleared;
    }
    // A failed trial also terminates so headless seed runners cannot hang forever.
    if (this.through === 2 || this.time >= 180) this.done = true;
    return this.events;
  }

  getStats() {
    const counts = { pull: 0, search: 0, yield: 0, sidle: 0 };
    for (const ant of this.ants) counts[ant.state]++;
    return {
      seed: this.seed,
      time: this.time,
      through: this.through,
      done: this.done,
      ants: this.ants.length,
      counts,
      speed: length(this.load.velocity) * 60,
      angularSpeed: Math.abs(this.load.angularVelocity) * 60,
      force: this.impulse * 1000,
      x: this.load.position.x,
      y: this.load.position.y,
      angle: this.load.angle,
    };
  }
}

export const FIXED_DT = DT;
export const PERIMETER_COUNT = PERIMETER.length;
