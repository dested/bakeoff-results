import { DEFAULT_BRAIN_PARAMS, stepAntBrain, type AntBrainParams } from './antBrain';
import {
  buildArenaWalls,
  buildTShapeSpec,
  getLoadWorldPoly,
  queryNearestLoadPerimeter,
  queryNearestWall,
  resolveAntCollisions,
  sampleLoadPerimeter,
  type TShapeSpec,
} from './geometry';
import { DEFAULT_PHYSICS, measureMaxWallOverlap, stepRigidBody, type PhysicsParams } from './physics';
import { SeededRNG } from './rng';
import {
  ANT_LENGTH,
  DEFAULT_ARENA,
  SENSOR_RANGE_CROWD,
  SENSOR_RANGE_LOAD,
  SENSOR_RANGE_WALL,
  type AABB,
  type AntLocalSensors,
  type AntState,
  type ArenaConfig,
  type LoadState,
  type PublicAntsTelemetry,
} from './types';

export interface TrailSample {
  x: number;
  y: number;
  time: number;
}

export class AntMazeSimulation {
  readonly cfg: ArenaConfig;
  readonly spec: TShapeSpec;
  readonly walls: AABB[];
  readonly brainParams: AntBrainParams;
  readonly physicsParams: PhysicsParams;

  seed: number;
  rng: SeededRNG;
  time = 0;
  through: 0 | 1 | 2 = 0;
  done = false;
  slit1Time: number | null = null;
  slit2Time: number | null = null;
  maxOverlapObserved = 0;

  load: LoadState;
  ants: AntState[] = [];
  nextAntId = 1;
  targetAntCount: number;

  /** Visual-only history trail of the load COM (never read by ants) */
  trail: TrailSample[] = [];
  private lastTrailTime = -1;

  /** Reusable sensor object to avoid per-ant allocations in hot simulation loops */
  private readonly sensorBuf: AntLocalSensors = {
    scentX: 1,
    scentY: 0,
    wallAwayX: 0,
    wallAwayY: 0,
    wallDist: Infinity,
    loadDirX: 0,
    loadDirY: 0,
    loadEdgeNx: 0,
    loadEdgeNy: 0,
    loadDist: Infinity,
    loadSpotCrowded: false,
    loadSpotPinched: false,
    crowdRepelX: 0,
    crowdRepelY: 0,
    gripVelX: 0,
    gripVelY: 0,
    gripNormalX: 1,
    gripNormalY: 0,
    colonyScentX: 0,
    colonyScentY: 0,
    colonyScentStrength: 0,
  };

  constructor(
    seed = 1,
    antCount = 96,
    cfg: ArenaConfig = DEFAULT_ARENA,
    brainParams: AntBrainParams = DEFAULT_BRAIN_PARAMS,
    physicsParams: PhysicsParams = DEFAULT_PHYSICS,
  ) {
    this.cfg = cfg;
    this.spec = buildTShapeSpec(cfg, 1.0);
    this.walls = buildArenaWalls(cfg);
    this.brainParams = { ...brainParams };
    this.physicsParams = { ...physicsParams };
    this.seed = seed;
    this.targetAntCount = antCount;
    this.rng = new SeededRNG(seed);
    this.load = this.createInitialLoad();
    this.reset(seed, antCount);
  }

  private createInitialLoad(): LoadState {
    // Place T-load cleanly in Chamber 0 (left chamber) with stem pointing roughly right toward Slit 1
    const startX = -7.6 + this.rng.range(-0.45, 0.45);
    const startY = this.rng.range(-0.65, 0.65);
    const startAngle = this.rng.range(-0.22, 0.22);

    return {
      x: startX,
      y: startY,
      angle: startAngle,
      vx: 0,
      vy: 0,
      omega: 0,
      mass: this.spec.mass,
      inertia: this.spec.inertia,
      comOffset: this.spec.comOffset,
      lastForceX: 0,
      lastForceY: 0,
      lastTorque: 0,
      wallContactImpulse: 0,
      wallContactSlideSpeed: 0,
      wallContactCount: 0,
      wallContactX: 0,
      wallContactY: 0,
    };
  }

  reset(seed: number, antCount = this.targetAntCount): void {
    this.seed = seed;
    this.targetAntCount = antCount;
    this.rng = new SeededRNG(seed);
    this.time = 0;
    this.through = 0;
    this.done = false;
    this.slit1Time = null;
    this.slit2Time = null;
    this.maxOverlapObserved = 0;
    this.ants = [];
    this.nextAntId = 1;
    this.trail = [];
    this.lastTrailTime = -1;

    this.load = this.createInitialLoad();

    // Open on a colony already at work: ~68% attached around the T perimeter, ~32% actively searching nearby
    const attachedTarget = Math.min(Math.round(antCount * 0.68), Math.floor(this.spec.perimeter / 0.25));
    const cos = Math.cos(this.load.angle);
    const sin = Math.sin(this.load.angle);

    for (let i = 0; i < attachedTarget; i++) {
      // Spread evenly with small jitter around perimeter
      const u = ((i + this.rng.range(0.15, 0.85)) / attachedTarget) % 1;
      const sample = sampleLoadPerimeter(this.spec, u);
      const wx = this.load.x + sample.localX * cos - sample.localY * sin;
      const wy = this.load.y + sample.localX * sin + sample.localY * cos;
      const wnx = sample.localNx * cos - sample.localNy * sin;
      const wny = sample.localNx * sin + sample.localNy * cos;

      const initPull = this.rng.range(-0.55, 0.55); // roughly toward nest scent with natural spread
      const isLeader = this.rng.next() < 0.22;
      const ant: AntState = {
        id: this.nextAntId++,
        x: wx + wnx * (ANT_LENGTH * 0.42),
        y: wy + wny * (ANT_LENGTH * 0.42),
        heading: Math.atan2(-wny, -wnx),
        role: isLeader ? 'leader' : 'pulling',
        pullAngle: initPull,
        pullEffort: 0.85,
        attached: true,
        attachTime: this.rng.range(0, 8.0),
        patience: this.rng.range(this.brainParams.patienceMin, this.brainParams.patienceMax),
        stall: 0,
        stallThreshold: this.rng.range(0.55, 1.05),
        leaderTime: isLeader ? this.rng.range(0.8, 2.6) : 0,
        reattachCooldown: 0,
        wallSide: this.rng.next() < 0.5 ? 1 : -1,
        odomX: 0,
        odomY: 0,
        searchTime: 0,
        scoutDirX: Math.cos(initPull),
        scoutDirY: Math.sin(initPull),
        scoutConfidence: 0.5,
        gaitPhase: this.rng.range(0, Math.PI * 2),
        feltVelX: 0,
        feltVelY: 0,
        gripLocalX: sample.localX,
        gripLocalY: sample.localY,
        gripLocalNx: sample.localNx,
        gripLocalNy: sample.localNy,
      };
      this.ants.push(ant);
    }

    const freeTarget = Math.max(0, antCount - this.ants.length);
    for (let i = 0; i < freeTarget; i++) {
      this.spawnFreeAntNearLoad();
    }

    this.trail.push({ x: this.load.x, y: this.load.y, time: 0 });
    this.lastTrailTime = 0;
  }

  private spawnFreeAntNearLoad(): void {
    const r = this.rng.range(1.5, 4.2);
    const a = this.rng.range(-Math.PI, Math.PI);
    const rawX = this.load.x + Math.cos(a) * r;
    const rawY = this.load.y + Math.sin(a) * r;
    const pos = resolveAntCollisions(
      this.spec,
      this.walls,
      this.load.x,
      this.load.y,
      this.load.angle,
      Math.max(-this.cfg.width * 0.48, Math.min(this.cfg.width * 0.48, rawX)),
      Math.max(-this.cfg.height * 0.47, Math.min(this.cfg.height * 0.47, rawY)),
      ANT_LENGTH * 0.4,
    );
    const heading = this.rng.range(-Math.PI, Math.PI);
    this.ants.push(this.makeFreeAnt(pos.x, pos.y, heading));
  }

  private makeFreeAnt(x: number, y: number, heading: number): AntState {
    return {
      id: this.nextAntId++,
      x,
      y,
      heading,
      role: 'searching',
      pullAngle: heading,
      pullEffort: 0,
      attached: false,
      attachTime: 0,
      patience: this.rng.range(this.brainParams.patienceMin, this.brainParams.patienceMax),
      stall: 0,
      stallThreshold: this.rng.range(0.55, 1.05),
      leaderTime: 0,
      reattachCooldown: this.rng.range(0.1, 0.8),
      wallSide: this.rng.next() < 0.5 ? 1 : -1,
      odomX: 0,
      odomY: 0,
      searchTime: this.rng.range(0, 1.5),
      scoutDirX: Math.cos(heading),
      scoutDirY: Math.sin(heading),
      scoutConfidence: 0.3,
      gaitPhase: this.rng.range(0, Math.PI * 2),
      feltVelX: 0,
      feltVelY: 0,
      gripLocalX: 0,
      gripLocalY: 0,
      gripLocalNx: 1,
      gripLocalNy: 0,
    };
  }

  /** Drop a new free searching ant at world coordinates (wx, wy). Returns false if inside wall/load. */
  addAntAt(wx: number, wy: number): boolean {
    const hw = this.cfg.width * 0.5 - 0.15;
    const hh = this.cfg.height * 0.5 - 0.15;
    if (wx < -hw || wx > hw || wy < -hh || wy > hh) return false;
    const wq = queryNearestWall(wx, wy, this.walls, 0.15);
    if (wq.inside) return false;
    const pos = resolveAntCollisions(
      this.spec,
      this.walls,
      this.load.x,
      this.load.y,
      this.load.angle,
      wx,
      wy,
      ANT_LENGTH * 0.42,
    );
    const heading = this.rng.range(-Math.PI, Math.PI);
    const ant = this.makeFreeAnt(pos.x, pos.y, heading);
    ant.reattachCooldown = 0; // eager to join if dropped near the load
    this.ants.push(ant);
    this.targetAntCount = this.ants.length;
    return true;
  }

  /** Remove up to `maxCount` ants within `radius` cm of (wx, wy). Returns number removed. */
  removeAntsNear(wx: number, wy: number, radius = 0.9, maxCount = 3): number {
    const rSq = radius * radius;
    const candidates: { idx: number; dSq: number }[] = [];
    for (let i = 0; i < this.ants.length; i++) {
      const a = this.ants[i];
      const dx = a.x - wx;
      const dy = a.y - wy;
      const dSq = dx * dx + dy * dy;
      if (dSq <= rSq) candidates.push({ idx: i, dSq });
    }
    if (candidates.length === 0) return 0;
    candidates.sort((a, b) => a.dSq - b.dSq);
    const toRemove = new Set(candidates.slice(0, maxCount).map((c) => c.idx));
    this.ants = this.ants.filter((_, idx) => !toRemove.has(idx));
    this.targetAntCount = this.ants.length;
    return toRemove.size;
  }

  /** Adjust colony size cleanly to `count` ants. */
  setAntCount(count: number): void {
    const clamped = Math.max(10, Math.min(260, Math.round(count)));
    this.targetAntCount = clamped;
    while (this.ants.length < clamped) {
      this.spawnFreeAntNearLoad();
    }
    while (this.ants.length > clamped) {
      // Prefer removing searching ants first, then oldest attached ants
      const freeIdx = this.ants.findIndex((a) => !a.attached);
      if (freeIdx >= 0) {
        this.ants.splice(freeIdx, 1);
      } else {
        this.ants.pop();
      }
    }
  }

  /** Test if segment (ax,ay)->(bx,by) is blocked by either partition wall (so local colony scent doesn't pass through solid walls). */
  private isWallBetween(ax: number, ay: number, bx: number, by: number): boolean {
    // Check partition walls (indices 4..walls.length-1)
    for (let i = 4; i < this.walls.length; i++) {
      const w = this.walls[i];
      const minX = Math.min(ax, bx);
      const maxX = Math.max(ax, bx);
      if (maxX < w.minX || minX > w.maxX) continue;
      const minY = Math.min(ay, by);
      const maxY = Math.max(ay, by);
      if (maxY < w.minY || minY > w.maxY) continue;
      // Parametric slab intersection test
      const dx = bx - ax;
      const dy = by - ay;
      let t0 = 0;
      let t1 = 1;
      if (Math.abs(dx) < 1e-8) {
        if (ax < w.minX || ax > w.maxX) continue;
      } else {
        let tx0 = (w.minX - ax) / dx;
        let tx1 = (w.maxX - ax) / dx;
        if (tx0 > tx1) { const tmp = tx0; tx0 = tx1; tx1 = tmp; }
        t0 = Math.max(t0, tx0);
        t1 = Math.min(t1, tx1);
        if (t0 > t1) continue;
      }
      if (Math.abs(dy) < 1e-8) {
        if (ay < w.minY || ay > w.maxY) continue;
      } else {
        let ty0 = (w.minY - ay) / dy;
        let ty1 = (w.maxY - ay) / dy;
        if (ty0 > ty1) { const tmp = ty0; ty0 = ty1; ty1 = tmp; }
        t0 = Math.max(t0, ty0);
        t1 = Math.min(t1, ty1);
        if (t0 > t1) continue;
      }
      if (t0 <= t1) return true;
    }
    return false;
  }

  /** Advance the entire simulation by dt seconds (typically 1/60s). */
  step(dt: number): void {
    const cos = Math.cos(this.load.angle);
    const sin = Math.sin(this.load.angle);
    const nAnts = this.ants.length;

    let netFx = 0;
    let netFy = 0;
    let netTorque = 0;

    // 1. Update attached ant world positions from rigid-body pose before sensing
    for (let i = 0; i < nAnts; i++) {
      const ant = this.ants[i];
      if (!ant.attached) continue;
      const gripWx = this.load.x + ant.gripLocalX * cos - ant.gripLocalY * sin;
      const gripWy = this.load.y + ant.gripLocalX * sin + ant.gripLocalY * cos;
      const wnx = ant.gripLocalNx * cos - ant.gripLocalNy * sin;
      const wny = ant.gripLocalNx * sin + ant.gripLocalNy * cos;
      ant.x = gripWx + wnx * (ANT_LENGTH * 0.42);
      ant.y = gripWy + wny * (ANT_LENGTH * 0.42);
    }

    // 2. Compute strictly local sensors for each ant and run antBrain
    const s = this.sensorBuf;
    const crowdRangeSq = SENSOR_RANGE_CROWD * SENSOR_RANGE_CROWD;
    const colonyScentRange = 1.44; // ~4.0 ant body lengths short-range local recruitment odor
    const colonyScentRangeSq = colonyScentRange * colonyScentRange;
    const minGripSpacingSq = 0.24 * 0.24; // ~0.67 ant lengths along perimeter

    for (let i = 0; i < nAnts; i++) {
      const ant = this.ants[i];

      // Rule 3: Weak local nest scent pointing toward the nest (+x), straight through walls, with subtle noise
      const scentNoise = this.rng.gaussian() * 0.14;
      s.scentX = Math.cos(scentNoise);
      s.scentY = Math.sin(scentNoise);

      // Local antennae wall sensing (within SENSOR_RANGE_WALL)
      const wq = queryNearestWall(ant.x, ant.y, this.walls, SENSOR_RANGE_WALL);
      s.wallDist = wq.dist;
      s.wallAwayX = wq.awayX;
      s.wallAwayY = wq.awayY;

      if (ant.attached) {
        // Mechanical feedback at THIS ant's grip point only!
        const gripWx = this.load.x + ant.gripLocalX * cos - ant.gripLocalY * sin;
        const gripWy = this.load.y + ant.gripLocalX * sin + ant.gripLocalY * cos;
        const rx = gripWx - this.load.x;
        const ry = gripWy - this.load.y;
        // Exact rigid-body velocity of THIS grip point: v_grip = v_cm + omega x r
        s.gripVelX = this.load.vx - this.load.omega * ry;
        s.gripVelY = this.load.vy + this.load.omega * rx;
        s.gripNormalX = ant.gripLocalNx * cos - ant.gripLocalNy * sin;
        s.gripNormalY = ant.gripLocalNx * sin + ant.gripLocalNy * cos;

        // Unused by attached brain
        s.loadDist = 0;
        s.loadDirX = -s.gripNormalX;
        s.loadDirY = -s.gripNormalY;
        s.loadEdgeNx = s.gripNormalX;
        s.loadEdgeNy = s.gripNormalY;
        s.loadSpotCrowded = false;
        s.loadSpotPinched = false;
        s.crowdRepelX = 0;
        s.crowdRepelY = 0;
        s.colonyScentX = 0;
        s.colonyScentY = 0;
        s.colonyScentStrength = 0;

        const action = stepAntBrain(ant, s, this.rng, dt, this.brainParams);
        if (!action.wantDetach && ant.attached) {
          netFx += action.forceX;
          netFy += action.forceY;
          netTorque += rx * action.forceY - ry * action.forceX;
        } else {
          // Detach and step clear
          ant.attached = false;
          const pos = resolveAntCollisions(
            this.spec,
            this.walls,
            this.load.x,
            this.load.y,
            this.load.angle,
            ant.x + action.walkVx * dt,
            ant.y + action.walkVy * dt,
            ANT_LENGTH * 0.4,
          );
          ant.x = pos.x;
          ant.y = pos.y;
        }
      } else {
        // Free searching ant: sense nearby load perimeter (only if within SENSOR_RANGE_LOAD!)
        const qLoad = queryNearestLoadPerimeter(
          this.spec,
          this.load.x,
          this.load.y,
          this.load.angle,
          ant.x,
          ant.y,
        );
        if (qLoad.dist < SENSOR_RANGE_LOAD && !this.isWallBetween(ant.x, ant.y, qLoad.worldX, qLoad.worldY)) {
          s.loadDist = qLoad.dist;
          const ldx = qLoad.worldX - ant.x;
          const ldy = qLoad.worldY - ant.y;
          const ld = Math.hypot(ldx, ldy);
          s.loadDirX = ld > 1e-6 ? ldx / ld : -qLoad.worldNx;
          s.loadDirY = ld > 1e-6 ? ldy / ld : -qLoad.worldNy;
          s.loadEdgeNx = qLoad.worldNx;
          s.loadEdgeNy = qLoad.worldNy;

          // Check if the candidate grip point is pinched too close to a wall
          const spotWall = queryNearestWall(
            qLoad.worldX + qLoad.worldNx * 0.16,
            qLoad.worldY + qLoad.worldNy * 0.16,
            this.walls,
            0.30,
          );
          s.loadSpotPinched = spotWall.dist < 0.24;

          // Check if another attached ant is already gripping this local spot
          let crowded = false;
          for (let j = 0; j < nAnts; j++) {
            const other = this.ants[j];
            if (!other.attached) continue;
            const gdx = other.x - (qLoad.worldX + qLoad.worldNx * (ANT_LENGTH * 0.42));
            const gdy = other.y - (qLoad.worldY + qLoad.worldNy * (ANT_LENGTH * 0.42));
            if (gdx * gdx + gdy * gdy < minGripSpacingSq) {
              crowded = true;
              break;
            }
          }
          s.loadSpotCrowded = crowded;
        } else {
          s.loadDist = Infinity;
          s.loadDirX = 0;
          s.loadDirY = 0;
          s.loadEdgeNx = 0;
          s.loadEdgeNy = 0;
          s.loadSpotCrowded = false;
          s.loadSpotPinched = false;
        }

        // Local crowd spacing + short-range recruitment odor from nearby working ants
        let repX = 0;
        let repY = 0;
        let colX = 0;
        let colY = 0;
        let colW = 0;
        for (let j = 0; j < nAnts; j++) {
          if (i === j) continue;
          const other = this.ants[j];
          const dx = ant.x - other.x;
          const dy = ant.y - other.y;
          const dSq = dx * dx + dy * dy;
          if (dSq > 1e-8 && dSq < crowdRangeSq) {
            const d = Math.sqrt(dSq);
            const f = 1 - d / SENSOR_RANGE_CROWD;
            repX += (dx / d) * f;
            repY += (dy / d) * f;
          }
          if (other.attached && dSq > 1e-8 && dSq < colonyScentRangeSq) {
            // Only smell nearby carriers on our side of any partition wall
            if (!this.isWallBetween(ant.x, ant.y, other.x, other.y)) {
              const d = Math.sqrt(dSq);
              const w = 1 - d / colonyScentRange;
              colX += (-dx / d) * w;
              colY += (-dy / d) * w;
              colW += w;
            }
          }
        }
        s.crowdRepelX = repX;
        s.crowdRepelY = repY;
        if (colW > 1e-4) {
          const cl = Math.hypot(colX, colY);
          s.colonyScentX = cl > 1e-5 ? colX / cl : 0;
          s.colonyScentY = cl > 1e-5 ? colY / cl : 0;
          s.colonyScentStrength = Math.min(1, colW * 0.25);
        } else {
          s.colonyScentX = 0;
          s.colonyScentY = 0;
          s.colonyScentStrength = 0;
        }

        s.gripVelX = 0;
        s.gripVelY = 0;
        s.gripNormalX = 1;
        s.gripNormalY = 0;

        const action = stepAntBrain(ant, s, this.rng, dt, this.brainParams);
        if (action.wantAttach && s.loadDist < 0.35 && !s.loadSpotCrowded && !s.loadSpotPinched) {
          ant.attached = true;
          ant.gripLocalX = qLoad.localX;
          ant.gripLocalY = qLoad.localY;
          ant.gripLocalNx = qLoad.localNx;
          ant.gripLocalNy = qLoad.localNy;
          ant.x = qLoad.worldX + qLoad.worldNx * (ANT_LENGTH * 0.42);
          ant.y = qLoad.worldY + qLoad.worldNy * (ANT_LENGTH * 0.42);
        } else {
          const pos = resolveAntCollisions(
            this.spec,
            this.walls,
            this.load.x,
            this.load.y,
            this.load.angle,
            ant.x + action.walkVx * dt,
            ant.y + action.walkVy * dt,
            ANT_LENGTH * 0.38,
          );
          ant.x = pos.x;
          ant.y = pos.y;
        }
      }
    }

    // 3. Step exact rigid-body physics under ONLY the sum of ant forces/torques (Rule 1)
    stepRigidBody(this.load, this.spec, this.walls, netFx, netFy, netTorque, dt, this.physicsParams);

    // Track exact overlap invariant
    const overlap = measureMaxWallOverlap(this.spec, this.walls, this.load.x, this.load.y, this.load.angle);
    if (overlap > this.maxOverlapObserved) this.maxOverlapObserved = overlap;

    this.time += dt;

    // 4. Re-sync attached ant world coordinates to new rigid-body pose
    const newCos = Math.cos(this.load.angle);
    const newSin = Math.sin(this.load.angle);
    for (let i = 0; i < nAnts; i++) {
      const ant = this.ants[i];
      if (!ant.attached) continue;
      const gripWx = this.load.x + ant.gripLocalX * newCos - ant.gripLocalY * newSin;
      const gripWy = this.load.y + ant.gripLocalX * newSin + ant.gripLocalY * newCos;
      const wnx = ant.gripLocalNx * newCos - ant.gripLocalNy * newSin;
      const wny = ant.gripLocalNx * newSin + ant.gripLocalNy * newCos;
      ant.x = gripWx + wnx * (ANT_LENGTH * 0.42);
      ant.y = gripWy + wny * (ANT_LENGTH * 0.42);
    }

    // 5. Update slit-clearance milestones (purely observational telemetry — never read by ants!)
    this.updateSlitProgress();

    // 6. Record visual trail sample every 0.2s
    if (this.time - this.lastTrailTime >= 0.2) {
      this.trail.push({ x: this.load.x, y: this.load.y, time: this.time });
      if (this.trail.length > 900) this.trail.shift();
      this.lastTrailTime = this.time;
    }
  }

  private updateSlitProgress(): void {
    const poly = getLoadWorldPoly(this.spec, this.load.x, this.load.y, this.load.angle);
    let minX = Infinity;
    for (let i = 0; i < poly.length; i++) {
      if (poly[i].x < minX) minX = poly[i].x;
    }

    const wall1Right = this.cfg.wall1X + this.cfg.wallThickness * 0.5;
    const wall2Right = this.cfg.wall2X + this.cfg.wallThickness * 0.5;

    if (this.through < 1 && minX > wall1Right) {
      this.through = 1;
      if (this.slit1Time === null) this.slit1Time = this.time;
    }
    if (this.through < 2 && minX > wall2Right) {
      this.through = 2;
      this.done = true;
      if (this.slit2Time === null) this.slit2Time = this.time;
    }
  }

  getTelemetry(): PublicAntsTelemetry {
    return {
      seed: this.seed,
      time: Number(this.time.toFixed(3)),
      through: this.through,
      done: this.done,
    };
  }

  getStats(): { attached: number; leaders: number; pullers: number; searching: number; avgStall: number } {
    let attached = 0;
    let leaders = 0;
    let pullers = 0;
    let searching = 0;
    let stallSum = 0;
    for (let i = 0; i < this.ants.length; i++) {
      const a = this.ants[i];
      if (a.attached) {
        attached++;
        stallSum += Math.min(1, a.stall);
        if (a.role === 'leader') leaders++;
        else pullers++;
      } else {
        searching++;
      }
    }
    return {
      attached,
      leaders,
      pullers,
      searching,
      avgStall: attached > 0 ? stallSum / attached : 0,
    };
  }
}
