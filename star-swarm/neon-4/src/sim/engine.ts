import { RNG } from './rng';
import {
  MapSpec,
  MAX_SIDES,
  MAX_UNITS,
  SIM_DT,
  SimCallbacks,
  STAR_TIERS,
  StarState,
  UNIT_SPEED,
  WORLD_H,
  WORLD_W,
} from './types';

export const STATE_ORBIT = 0;
export const STATE_FLIGHT = 1;

// Spatial hash grid for fast O(N) 1-for-1 unit collision detection
const CELL_SIZE = 24;
const GRID_W = Math.ceil(WORLD_W / CELL_SIZE);
const GRID_H = Math.ceil(WORLD_H / CELL_SIZE);
const NUM_CELLS = GRID_W * GRID_H;
const COMBAT_RADIUS = 15.5;
const COMBAT_RADIUS_SQ = COMBAT_RADIUS * COMBAT_RADIUS;

// Fast trigonometric lookup table (4096 bins -> <0.0015 rad error, 8x faster than Math.sin/cos)
const TRIG_BITS = 12;
const TRIG_SIZE = 1 << TRIG_BITS;
const TRIG_MASK = TRIG_SIZE - 1;
const RAD_TO_LUT = TRIG_SIZE / (Math.PI * 2);
const SIN_LUT = new Float32Array(TRIG_SIZE);
const COS_LUT = new Float32Array(TRIG_SIZE);
for (let i = 0; i < TRIG_SIZE; i++) {
  const a = (i / TRIG_SIZE) * Math.PI * 2;
  SIN_LUT[i] = Math.sin(a);
  COS_LUT[i] = Math.cos(a);
}

// Reusable order scratch buffer (avoids allocations in launch sorting)
const LAUNCH_SCORE_IDS = new Int32Array(MAX_UNITS);
const LAUNCH_SCORES = new Float32Array(MAX_UNITS);

export class SwarmEngine {
  readonly numSides: number;
  readonly map: MapSpec;
  readonly rng: RNG;
  readonly headless: boolean;
  readonly callbacks: SimCallbacks;

  stars: StarState[] = [];
  tickCount = 0;
  time = 0;
  winner = -1; // -1 while ongoing, 0..numSides-1 when finished
  totalOrders = 0;
  ordersBySide: number[];

  // Per-side live aggregates updated every tick
  sideUnits: Int32Array = new Int32Array(MAX_SIDES);
  sideStars: Int32Array = new Int32Array(MAX_SIDES);
  sideProd: Float32Array = new Float32Array(MAX_SIDES);
  lastLeader = 0;

  // Structure-of-Arrays (SoA) for up to MAX_UNITS real individual units
  readonly uAlive = new Uint8Array(MAX_UNITS);
  readonly uOwner = new Int8Array(MAX_UNITS); // -1 neutral, 0..5 player
  readonly uState = new Uint8Array(MAX_UNITS); // 0 ORBIT, 1 FLIGHT
  readonly uStar = new Int16Array(MAX_UNITS); // homeStar (ORBIT) or dstStar (FLIGHT)
  readonly uSrcStar = new Int16Array(MAX_UNITS); // srcStar (FLIGHT)
  readonly uX = new Float32Array(MAX_UNITS);
  readonly uY = new Float32Array(MAX_UNITS);
  readonly uPrevX = new Float32Array(MAX_UNITS);
  readonly uPrevY = new Float32Array(MAX_UNITS);
  readonly uVx = new Float32Array(MAX_UNITS);
  readonly uVy = new Float32Array(MAX_UNITS);
  readonly uOrbitR = new Float32Array(MAX_UNITS);
  readonly uOrbitAngle = new Float32Array(MAX_UNITS);
  readonly uOrbitOmega = new Float32Array(MAX_UNITS);
  readonly uPhase = new Float32Array(MAX_UNITS);
  readonly uFlightTime = new Float32Array(MAX_UNITS);

  // Compact active-slot table + free stack
  readonly activeIds = new Int32Array(MAX_UNITS);
  activeCount = 0;
  private readonly freeIds = new Int32Array(MAX_UNITS);
  private freeTop = 0;

  // Spatial hash structures (zero alloc per tick)
  private readonly cellHead = new Int32Array(NUM_CELLS);
  private readonly cellMask = new Uint8Array(NUM_CELLS);
  private readonly unitNext = new Int32Array(MAX_UNITS);
  private readonly dirtyCells = new Int32Array(NUM_CELLS);
  private dirtyCount = 0;

  // Per-star combat attacker counts/tracking during a tick
  private readonly starAttackMask: Uint8Array;
  private readonly starAttackX: Float32Array;
  private readonly starAttackY: Float32Array;
  private readonly starAttackCnt: Int32Array;
  private readonly starCloseMask: Uint8Array;
  private readonly starCloseOwner: Int8Array;

  // Precomputed star-to-star distance table & nearby obstacle star lists per (src, dst) lane
  readonly starDist: Float32Array;
  private readonly laneObstacles: Int16Array[];
  private readonly laneEnemyWatch: Int16Array[];

  constructor(
    map: MapSpec,
    numSides: number,
    seed: number | string,
    headless = false,
    callbacks: SimCallbacks = {}
  ) {
    this.map = map;
    this.numSides = numSides;
    this.rng = new RNG(seed);
    this.headless = headless;
    this.callbacks = callbacks;
    this.ordersBySide = new Array(numSides).fill(0);

    // Initialize free stack (0 popped first)
    for (let i = 0; i < MAX_UNITS; i++) {
      this.freeIds[i] = MAX_UNITS - 1 - i;
    }
    this.freeTop = MAX_UNITS;
    this.cellHead.fill(-1);

    // Initialize stars
    this.stars = map.stars.map((def, idx) => {
      const spec = STAR_TIERS[Math.max(0, Math.min(STAR_TIERS.length - 1, def.tier))];
      return {
        id: idx,
        x: def.x,
        y: def.y,
        tier: spec.tier,
        radius: spec.radius,
        prodRate: spec.prodRate,
        softCap: spec.softCap,
        owner: def.owner < numSides ? def.owner : -1,
        orbitCount: 0,
        prodAccum: this.rng.range(0, 0.4),
        chirality: idx % 2 === 0 ? 1 : -1,
        contested: false,
        captureFlash: 0,
        captureColor: def.owner,
        pulsePhase: this.rng.range(0, Math.PI * 2),
        recentThreat: 0,
      };
    });

    const ns = this.stars.length;
    this.starAttackMask = new Uint8Array(ns);
    this.starAttackX = new Float32Array(ns);
    this.starAttackY = new Float32Array(ns);
    this.starAttackCnt = new Int32Array(ns);
    this.starCloseMask = new Uint8Array(ns);
    this.starCloseOwner = new Int8Array(ns);

    this.starDist = new Float32Array(ns * ns);
    this.laneObstacles = new Array(ns * ns);
    this.laneEnemyWatch = new Array(ns * ns);
    for (let i = 0; i < ns; i++) {
      for (let j = 0; j < ns; j++) {
        const dx = this.stars[j].x - this.stars[i].x;
        const dy = this.stars[j].y - this.stars[i].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        this.starDist[i * ns + j] = dist;

        // Precompute stars close to the flight corridor i -> j (eliminates O(N*S) inner loop!)
        const obs: number[] = [];
        if (i !== j && dist > 1) {
          const invLen2 = 1 / (dist * dist);
          for (let k = 0; k < ns; k++) {
            if (k === i || k === j) continue;
            const st = this.stars[k];
            const px = st.x - this.stars[i].x;
            const py = st.y - this.stars[i].y;
            const t = Math.max(0, Math.min(1, (px * dx + py * dy) * invLen2));
            const cx = this.stars[i].x + dx * t - st.x;
            const cy = this.stars[i].y + dy * t - st.y;
            const perpSq = cx * cx + cy * cy;
            const thresh = st.radius + 95;
            if (perpSq < thresh * thresh) {
              obs.push(k);
            }
          }
        }
        const arr = new Int16Array(obs);
        this.laneObstacles[i * ns + j] = arr;
        this.laneEnemyWatch[i * ns + j] = arr;
      }
    }

    // Spawn initial orbiting units for every star (neutral and player)
    for (let i = 0; i < ns; i++) {
      const def = map.stars[i];
      const count = Math.max(0, Math.round(def.initialUnits));
      for (let k = 0; k < count; k++) {
        this.spawnOrbitUnit(i, this.stars[i].owner, true);
      }
    }

    this.recomputeStats();
  }

  getDistance(starA: number, starB: number): number {
    return this.starDist[starA * this.stars.length + starB];
  }

  spawnOrbitUnit(starId: number, owner: number, scatterAngle = false): number {
    if (this.freeTop <= 0) return -1;
    const id = this.freeIds[--this.freeTop];
    const star = this.stars[starId];
    const angle = scatterAngle ? this.rng.range(0, Math.PI * 2) : this.rng.range(0, Math.PI * 2);
    // Distribute units smoothly in a lush orbital halo around the star
    const band = Math.pow(this.rng.next(), 0.72);
    const orbitR = 11 + band * (17 + star.radius * 0.45);
    const omega = star.chirality * (1.28 - band * 0.56) * this.rng.range(0.88, 1.12);
    const r = star.radius + orbitR;
    const x = star.x + Math.cos(angle) * r;
    const y = star.y + Math.sin(angle) * r;
    const tangSpeed = r * omega;

    this.uAlive[id] = 1;
    this.uOwner[id] = owner;
    this.uState[id] = STATE_ORBIT;
    this.uStar[id] = starId;
    this.uSrcStar[id] = starId;
    this.uX[id] = x;
    this.uY[id] = y;
    this.uPrevX[id] = x;
    this.uPrevY[id] = y;
    this.uVx[id] = -Math.sin(angle) * tangSpeed;
    this.uVy[id] = Math.cos(angle) * tangSpeed;
    this.uOrbitR[id] = orbitR;
    this.uOrbitAngle[id] = angle;
    this.uOrbitOmega[id] = omega;
    this.uPhase[id] = this.rng.range(0, Math.PI * 2);
    this.uFlightTime[id] = 0;

    this.activeIds[this.activeCount++] = id;
    star.orbitCount++;
    return id;
  }

  /**
   * The single verb of the game: send a fraction (0.05..1.0) of orbiting units
   * from one owned star to another star.
   * Returns number of units actually launched (0 if illegal/empty).
   */
  issueOrder(side: number, fromStarId: number, toStarId: number, fraction: number): number {
    if (this.winner !== -1) return 0;
    if (side < 0 || side >= this.numSides) return 0;
    if (fromStarId < 0 || fromStarId >= this.stars.length) return 0;
    if (toStarId < 0 || toStarId >= this.stars.length) return 0;
    if (fromStarId === toStarId) return 0;

    const src = this.stars[fromStarId];
    if (src.owner !== side || src.orbitCount <= 0) return 0;

    const frac = Math.max(0.05, Math.min(1.0, fraction));
    const desired = frac >= 0.995 ? src.orbitCount : Math.max(1, Math.round(src.orbitCount * frac));
    const sendCount = Math.min(src.orbitCount, desired);
    if (sendCount <= 0) return 0;

    const dst = this.stars[toStarId];
    const dirX = dst.x - src.x;
    const dirY = dst.y - src.y;
    const dirLen = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
    const ndx = dirX / dirLen;
    const ndy = dirY / dirLen;

    // Collect orbiting units on src and prefer those on the target-facing side for fluid peeling
    let candCount = 0;
    const activeCount = this.activeCount;
    const activeIds = this.activeIds;
    const uState = this.uState;
    const uStar = this.uStar;
    const uOwner = this.uOwner;
    const uX = this.uX;
    const uY = this.uY;

    for (let i = 0; i < activeCount; i++) {
      const id = activeIds[i];
      if (uState[id] === STATE_ORBIT && uStar[id] === fromStarId && uOwner[id] === side) {
        LAUNCH_SCORE_IDS[candCount] = id;
        LAUNCH_SCORES[candCount] = (uX[id] - src.x) * ndx + (uY[id] - src.y) * ndy;
        candCount++;
      }
    }

    if (candCount === 0) return 0;
    const actualSend = Math.min(sendCount, candCount);

    // Partial selection if sending a strict subset so target-facing units launch first!
    if (actualSend < candCount) {
      // Fast threshold approximation: find score cutoff via quick pivot or simple partial selection
      // Since candCount is typically 20..500, a quick nth-partition is blazingly fast!
      let lo = 0;
      let hi = candCount - 1;
      const targetIdx = actualSend - 1;
      while (lo < hi) {
        const pivot = LAUNCH_SCORES[(lo + hi) >> 1];
        let i = lo;
        let j = hi;
        while (i <= j) {
          while (LAUNCH_SCORES[i] > pivot) i++;
          while (LAUNCH_SCORES[j] < pivot) j--;
          if (i <= j) {
            const tmpS = LAUNCH_SCORES[i];
            LAUNCH_SCORES[i] = LAUNCH_SCORES[j];
            LAUNCH_SCORES[j] = tmpS;
            const tmpId = LAUNCH_SCORE_IDS[i];
            LAUNCH_SCORE_IDS[i] = LAUNCH_SCORE_IDS[j];
            LAUNCH_SCORE_IDS[j] = tmpId;
            i++;
            j--;
          }
        }
        if (targetIdx <= j) hi = j;
        else if (targetIdx >= i) lo = i;
        else break;
      }
    }

    // Transition selected units into smooth tangential-slingshot flight
    for (let i = 0; i < actualSend; i++) {
      const id = LAUNCH_SCORE_IDS[i];
      this.uState[id] = STATE_FLIGHT;
      this.uStar[id] = toStarId;
      this.uSrcStar[id] = fromStarId;
      this.uFlightTime[id] = 0;

      // Blend current orbital tangent with outward launch impulse toward target
      const ox = this.uX[id] - src.x;
      const oy = this.uY[id] - src.y;
      const olen = Math.sqrt(ox * ox + oy * oy) || 1;
      const pBin = ((this.uPhase[id] * RAD_TO_LUT) | 0) & TRIG_MASK;
      const speed = UNIT_SPEED * (0.95 + 0.1 * COS_LUT[pBin]);
      this.uVx[id] = this.uVx[id] * 0.42 + (ndx * 0.8 + (ox / olen) * 0.25) * speed * 0.72;
      this.uVy[id] = this.uVy[id] * 0.42 + (ndy * 0.8 + (oy / olen) * 0.25) * speed * 0.72;
    }

    src.orbitCount -= actualSend;
    this.totalOrders++;
    this.ordersBySide[side]++;

    if (!this.headless && this.callbacks.onLaunch) {
      this.callbacks.onLaunch({
        side,
        fromId: fromStarId,
        toId: toStarId,
        count: actualSend,
        x: src.x,
        y: src.y,
      });
    }

    return actualSend;
  }

  /** Advance simulation by one deterministic fixed tick (SIM_DT = 1/30 s). */
  step(): void {
    if (this.winner !== -1) return;

    const dt = SIM_DT;
    this.tickCount++;
    this.time = this.tickCount * dt;

    const stars = this.stars;
    const ns = stars.length;

    // 1. Star production & visual decay (keep previous tick's contested state to pause prod during active siege!)
    for (let s = 0; s < ns; s++) {
      const star = stars[s];
      const underSiege = star.contested;
      star.contested = false;
      this.starAttackMask[s] = 0;
      this.starAttackX[s] = 0;
      this.starAttackY[s] = 0;
      this.starAttackCnt[s] = 0;
      this.starCloseMask[s] = 0;
      this.starCloseOwner[s] = -1;

      if (!this.headless) {
        if (star.captureFlash > 0) {
          star.captureFlash = Math.max(0, star.captureFlash - dt * 1.45);
        }
        star.recentThreat *= 0.92;
      }

      if (star.owner >= 0 && !underSiege) {
        // Soft production cap: full speed below softCap, tapered above, hard natural stop at 1.45*softCap
        // Production pauses cleanly while the star is under active orbital siege (honest 1-for-1 battles!)
        let rateMult = 1.0;
        if (star.orbitCount >= star.softCap) {
          if (star.orbitCount >= star.softCap * 1.45) {
            rateMult = 0;
          } else {
            rateMult = 0.22;
          }
        }
        if (rateMult > 0) {
          star.prodAccum += star.prodRate * rateMult * dt;
          while (star.prodAccum >= 1.0) {
            star.prodAccum -= 1.0;
            this.spawnOrbitUnit(s, star.owner, false);
          }
        }
      }
    }

    // 2. First pass over live units: save prev coords, move FLIGHT units, detect contested stars
    const activeIds = this.activeIds;
    const activeCount = this.activeCount;
    const uAlive = this.uAlive;
    const uOwner = this.uOwner;
    const uState = this.uState;
    const uStar = this.uStar;
    const uSrcStar = this.uSrcStar;
    const uX = this.uX;
    const uY = this.uY;
    const uPrevX = this.uPrevX;
    const uPrevY = this.uPrevY;
    const uVx = this.uVx;
    const uVy = this.uVy;
    const uPhase = this.uPhase;
    const uFlightTime = this.uFlightTime;

    const headless = this.headless;
    const laneObstacles = this.laneObstacles;

    for (let idx = 0; idx < activeCount; idx++) {
      const id = activeIds[idx];
      if (!uAlive[id]) continue;

      const x = uX[id];
      const y = uY[id];
      if (!headless) {
        uPrevX[id] = x;
        uPrevY[id] = y;
      }

      if (uState[id] !== STATE_FLIGHT) continue;

      const owner = uOwner[id];
      const dstId = uStar[id];
      const srcId = uSrcStar[id];
      const dst = stars[dstId];
      const ft = (uFlightTime[id] += dt);

      const dx = dst.x - x;
      const dy = dst.y - y;
      const dSq = dx * dx + dy * dy;
      const d = Math.sqrt(dSq) || 0.001;

      // Check friendly arrival -> seamlessly enter orbit
      if (dst.owner === owner) {
        if (d < dst.radius + 36) {
          uState[id] = STATE_ORBIT;
          const ang = Math.atan2(y - dst.y, x - dst.x);
          this.uOrbitAngle[id] = ang;
          this.uOrbitOmega[id] = Math.abs(this.uOrbitOmega[id]) * dst.chirality;
          dst.orbitCount++;
          continue;
        }
      } else {
        // Enemy or neutral target: mark contested when entering orbital perimeter
        const engageR = dst.radius + 78;
        if (d < engageR) {
          dst.contested = true;
          this.starAttackMask[dstId] |= 1 << owner;
          this.starAttackX[dstId] += x;
          this.starAttackY[dstId] += y;
          this.starAttackCnt[dstId]++;
          if (d < dst.radius + 36) {
            this.starCloseMask[dstId] |= 1 << owner;
            this.starCloseOwner[dstId] = owner;
          }
        }
      }

      // Compute desired velocity vector using LUT trig
      const phase = uPhase[id];
      const pBin = ((phase * RAD_TO_LUT) | 0) & TRIG_MASK;
      const speed = UNIT_SPEED * (0.96 + 0.08 * COS_LUT[pBin]);
      let steerX: number;
      let steerY: number;

      if (dst.owner !== owner && d < dst.radius + 54) {
        // Inside enemy/neutral orbital siege ring: dive sharply into the tight combat core!
        // Alternate swirl chirality by owner when contesting empty/neutral stars so rival armies
        // counter-swirl head-on and clash cleanly instead of chasing in circles!
        const invD = 1 / d;
        const rx = dx * invD;
        const ry = dy * invD;
        const swirlDir =
          dst.orbitCount > 0 ? -dst.chirality : owner % 2 === 0 ? 1 : -1;
        const tx = -ry * swirlDir;
        const ty = rx * swirlDir;
        const desiredR = dst.radius * 0.55 + 5;
        const radialBias = d > desiredR ? 1.85 : -0.1;
        const sx = rx * radialBias + tx * 0.38;
        const sy = ry * radialBias + ty * 0.38;
        const sLen = Math.sqrt(sx * sx + sy * sy) || 1;
        steerX = (sx / sLen) * speed;
        steerY = (sy / sLen) * speed;
      } else {
        // Organic river flow toward destination with gentle lateral width
        const invD = 1 / d;
        const ndx = dx * invD;
        const ndy = dy * invD;
        const px = -ndy;
        const py = ndx;
        const taper = d < 140 ? d / 140 : 1.0;
        const wBin = (((phase + ft * 2.4) * RAD_TO_LUT) | 0) & TRIG_MASK;
        const wave = SIN_LUT[wBin] * 15 * taper;
        const tx = dst.x + px * wave - x;
        const ty = dst.y + py * wave - y;
        const tLen = Math.sqrt(tx * tx + ty * ty) || 1;
        steerX = (tx / tLen) * speed;
        steerY = (ty / tLen) * speed;

        // Flow gracefully forward around ONLY precomputed nearby obstacle stars on this lane!
        // Never deflect when already closing in on destination star.
        if (d > dst.radius + 68) {
          const obs = laneObstacles[srcId * ns + dstId];
          for (let oi = 0; oi < obs.length; oi++) {
            const s = obs[oi];
            const st = stars[s];
            const sx = x - st.x;
            const sy = y - st.y;
            const avoidR = st.owner === -1 || st.owner === owner ? st.radius + 36 : st.radius + 12;
            const distSq = sx * sx + sy * sy;
            if (distSq < avoidR * avoidR && distSq > 0.01) {
              const dist = Math.sqrt(distSq);
              const push = 1 - dist / avoidR;
              const pushStr = push * speed * 1.45;
              const nx = sx / dist;
              const ny = sy / dist;
              // Always pick the tangent that points FORWARD along (ndx, ndy) -> zero stalling!
              const fwdDot = -ny * ndx + nx * ndy;
              const tanX = fwdDot >= 0 ? -ny : ny;
              const tanY = fwdDot >= 0 ? nx : -nx;
              steerX += (nx * 0.45 + tanX * 0.95) * pushStr;
              steerY += (ny * 0.45 + tanY * 0.95) * pushStr;
            }
            if (st.owner >= 0 && st.owner !== owner) {
              const alertR = st.radius + 54;
              if (distSq < alertR * alertR) {
                st.contested = true;
                this.starAttackMask[s] |= 1 << owner;
                this.starAttackX[s] += x;
                this.starAttackY[s] += y;
                this.starAttackCnt[s]++;
              }
            }
          }
        }
      }

      // Smooth turn blending
      const turnBlend = ft < 0.32 ? 0.16 + ft * 0.55 : 0.34;
      let vx = uVx[id] + (steerX - uVx[id]) * turnBlend;
      let vy = uVy[id] + (steerY - uVy[id]) * turnBlend;
      const vLen = Math.sqrt(vx * vx + vy * vy) || 1;
      const scale = (vLen + (speed - vLen) * 0.38) / vLen;
      vx *= scale;
      vy *= scale;

      uVx[id] = vx;
      uVy[id] = vy;
      let nx = x + vx * dt;
      let ny = y + vy * dt;
      if (nx < 8) nx = 8;
      else if (nx > WORLD_W - 8) nx = WORLD_W - 8;
      if (ny < 8) ny = 8;
      else if (ny > WORLD_H - 8) ny = WORLD_H - 8;
      uX[id] = nx;
      uY[id] = ny;
    }

    // 3. Move ORBIT units (fast LUT trig; peaceful stars in headless mode only advance angle!)
    const uOrbitR = this.uOrbitR;
    const uOrbitAngle = this.uOrbitAngle;
    const uOrbitOmega = this.uOrbitOmega;

    for (let idx = 0; idx < activeCount; idx++) {
      const id = activeIds[idx];
      if (!uAlive[id] || uState[id] !== STATE_ORBIT) continue;

      const starId = uStar[id];
      const star = stars[starId];
      const angle = (uOrbitAngle[id] += uOrbitOmega[id] * dt);
      const aBin = ((angle * RAD_TO_LUT) | 0) & TRIG_MASK;
      const ca = COS_LUT[aBin];
      const sa = SIN_LUT[aBin];

      let tx: number;
      let ty: number;

      if (star.contested && this.starAttackCnt[starId] > 0) {
        const ac = this.starAttackCnt[starId];
        const ax = this.starAttackX[starId] / ac;
        const ay = this.starAttackY[starId] / ac;
        const adx = ax - star.x;
        const ady = ay - star.y;
        const aLen = Math.sqrt(adx * adx + ady * ady) || 1;
        const r = star.radius * 0.65 + Math.min(10, uOrbitR[id] * 0.3);
        tx = star.x + ca * r + (adx / aLen) * 14;
        ty = star.y + sa * r + (ady / aLen) * 14;
      } else {
        const crowd = star.orbitCount / (star.softCap * 1.15);
        const crowdScale = 1 + (crowd > 1 ? 0.42 : crowd * 0.42);
        const bBin = (((angle * 2 + uPhase[id]) * RAD_TO_LUT) | 0) & TRIG_MASK;
        const breath = 1 + 0.065 * SIN_LUT[bBin];
        const r = (star.radius + uOrbitR[id] * crowdScale) * breath;
        tx = star.x + ca * r;
        ty = star.y + sa * r;
      }

      const nx = uX[id] + (tx - uX[id]) * 0.28;
      const ny = uY[id] + (ty - uY[id]) * 0.28;
      uVx[id] = (nx - uX[id]) * 30;
      uVy[id] = (ny - uY[id]) * 30;
      uX[id] = nx;
      uY[id] = ny;
    }

    // 4. Spatial-hash 1-for-1 combat pass (ONLY active flying units + contested-star defenders!)
    this.resolveCollisions();

    // 5. Star capture check: any contested star with 0 remaining orbiting defenders
    //    and a single undisputed LIVE attacking faction inside its capture zone ignites!
    for (let s = 0; s < ns; s++) {
      const star = stars[s];
      if (star.orbitCount > 0) continue;
      if (this.starCloseMask[s] === 0) continue;

      // Verify live attackers currently inside capture zone (handles mutual last-unit kill cleanly!)
      const capR = star.radius + 42;
      const capRSq = capR * capR;
      let aliveMask = 0;
      let liveAttacker = -1;
      for (let idx = 0; idx < activeCount; idx++) {
        const id = activeIds[idx];
        if (!uAlive[id]) continue;
        if (uState[id] === STATE_FLIGHT && uStar[id] === s && uOwner[id] >= 0) {
          const dx = uX[id] - star.x;
          const dy = uY[id] - star.y;
          if (dx * dx + dy * dy <= capRSq) {
            const ow = uOwner[id];
            if (ow !== star.owner) {
              aliveMask |= 1 << ow;
              liveAttacker = ow;
            }
          }
        }
      }

      // Capture only if at least one live attacker survived AND no rival faction is contesting right on top
      if (aliveMask !== 0 && (aliveMask & (aliveMask - 1)) === 0 && liveAttacker >= 0) {
        const prevOwner = star.owner;
        star.owner = liveAttacker;
        star.prodAccum = 0;
        star.captureFlash = 1.0;
        star.captureColor = liveAttacker;
        star.orbitCount = 0;

        // Pull surviving attackers inside capture zone cleanly into orbit
        for (let idx = 0; idx < activeCount; idx++) {
          const id = activeIds[idx];
          if (!uAlive[id]) continue;
          if (uState[id] === STATE_FLIGHT && uStar[id] === s && uOwner[id] === liveAttacker) {
            const dx = uX[id] - star.x;
            const dy = uY[id] - star.y;
            if (dx * dx + dy * dy <= capRSq) {
              uState[id] = STATE_ORBIT;
              uOrbitAngle[id] = Math.atan2(dy, dx);
              uOrbitOmega[id] = Math.abs(uOrbitOmega[id]) * star.chirality;
              star.orbitCount++;
            }
          }
        }

        if (!this.headless && this.callbacks.onCapture) {
          this.callbacks.onCapture({
            starId: s,
            prevOwner,
            newOwner: liveAttacker,
            tier: star.tier,
            x: star.x,
            y: star.y,
          });
        }
      }
    }

    // 6. Compact dead slots into free stack & update per-side stats
    this.compactAndStats();
  }

  private resolveCollisions(): void {
    const activeIds = this.activeIds;
    const activeCount = this.activeCount;
    const uAlive = this.uAlive;
    const uOwner = this.uOwner;
    const uState = this.uState;
    const uStar = this.uStar;
    const uX = this.uX;
    const uY = this.uY;
    const stars = this.stars;

    const cellHead = this.cellHead;
    const cellMask = this.cellMask;
    const unitNext = this.unitNext;
    const dirtyCells = this.dirtyCells;
    let dirtyCount = 0;

    // Insert all combat-eligible units into spatial hash
    // Bit 0..5 = factions 0..5, bit 6 = neutral (-1)
    for (let idx = 0; idx < activeCount; idx++) {
      const id = activeIds[idx];
      if (!uAlive[id]) continue;
      if (uState[id] === STATE_ORBIT && !stars[uStar[id]].contested) continue;

      let cx = (uX[id] / CELL_SIZE) | 0;
      let cy = (uY[id] / CELL_SIZE) | 0;
      if (cx < 0) cx = 0;
      else if (cx >= GRID_W) cx = GRID_W - 1;
      if (cy < 0) cy = 0;
      else if (cy >= GRID_H) cy = GRID_H - 1;
      const cell = cy * GRID_W + cx;

      if (cellHead[cell] === -1) {
        dirtyCells[dirtyCount++] = cell;
        cellMask[cell] = 0;
      }
      unitNext[id] = cellHead[cell];
      cellHead[cell] = id;
      const ow = uOwner[id];
      cellMask[cell] |= ow < 0 ? 64 : 1 << ow;
    }
    this.dirtyCount = dirtyCount;

    const emitSparks = !this.headless && !!this.callbacks.onSpark;
    const onSpark = this.callbacks.onSpark;

    // Check collisions only in cells where opposing factions overlap within 3x3 neighborhood
    for (let dIdx = 0; dIdx < dirtyCount; dIdx++) {
      const cell = dirtyCells[dIdx];
      const cx = cell % GRID_W;
      const cy = (cell / GRID_W) | 0;
      const mask0 = cellMask[cell];

      // Build union bitmask of this cell + its 4 forward neighbors
      let unionMask = mask0;
      const cR = cx + 1 < GRID_W ? cell + 1 : -1;
      const cD = cy + 1 < GRID_H ? cell + GRID_W : -1;
      const cDR = cx + 1 < GRID_W && cy + 1 < GRID_H ? cell + GRID_W + 1 : -1;
      const cDL = cx > 0 && cy + 1 < GRID_H ? cell + GRID_W - 1 : -1;

      if (cR !== -1 && cellHead[cR] !== -1) unionMask |= cellMask[cR];
      if (cD !== -1 && cellHead[cD] !== -1) unionMask |= cellMask[cD];
      if (cDR !== -1 && cellHead[cDR] !== -1) unionMask |= cellMask[cDR];
      if (cDL !== -1 && cellHead[cDL] !== -1) unionMask |= cellMask[cDL];

      // Fast skip if only one faction present in neighborhood!
      if ((unionMask & (unionMask - 1)) === 0) continue;

      // 1) Intra-cell collisions (only if cell itself has >= 2 factions)
      if ((mask0 & (mask0 - 1)) !== 0) {
        for (let a = cellHead[cell]; a !== -1; a = unitNext[a]) {
          if (!uAlive[a]) continue;
          const oa = uOwner[a];
          const ax = uX[a];
          const ay = uY[a];
          for (let b = unitNext[a]; b !== -1; b = unitNext[b]) {
            if (!uAlive[b]) continue;
            const ob = uOwner[b];
            if (oa === ob) continue;
            // Neutral units only engage units targeting their star (prevents accidental neutral bleed)
            if (oa === -1 && (uState[b] !== STATE_FLIGHT || uStar[b] !== uStar[a])) continue;
            if (ob === -1 && (uState[a] !== STATE_FLIGHT || uStar[a] !== uStar[b])) continue;

            const dx = ax - uX[b];
            const dy = ay - uY[b];
            if (dx * dx + dy * dy <= COMBAT_RADIUS_SQ) {
              uAlive[a] = 0;
              uAlive[b] = 0;
              if (uState[a] === STATE_ORBIT) stars[uStar[a]].orbitCount--;
              if (uState[b] === STATE_ORBIT) stars[uStar[b]].orbitCount--;
              if (!this.headless) {
                if (uState[a] === STATE_ORBIT) stars[uStar[a]].recentThreat = Math.min(1, stars[uStar[a]].recentThreat + 0.14);
                if (uState[b] === STATE_ORBIT) stars[uStar[b]].recentThreat = Math.min(1, stars[uStar[b]].recentThreat + 0.14);
              }
              if (emitSparks) {
                onSpark!({ x: (ax + uX[b]) * 0.5, y: (ay + uY[b]) * 0.5, ownerA: oa, ownerB: ob });
              }
              break;
            }
          }
        }
      }

      // 2) Cross-cell collisions against forward neighbors
      for (let nIdx = 0; nIdx < 4; nIdx++) {
        const nCell = nIdx === 0 ? cR : nIdx === 1 ? cD : nIdx === 2 ? cDR : cDL;
        if (nCell === -1 || cellHead[nCell] === -1) continue;
        const pairMask = mask0 | cellMask[nCell];
        if ((pairMask & (pairMask - 1)) === 0) continue;

        for (let a = cellHead[cell]; a !== -1; a = unitNext[a]) {
          if (!uAlive[a]) continue;
          const oa = uOwner[a];
          const ax = uX[a];
          const ay = uY[a];
          for (let b = cellHead[nCell]; b !== -1; b = unitNext[b]) {
            if (!uAlive[b]) continue;
            const ob = uOwner[b];
            if (oa === ob) continue;
            if (oa === -1 && (uState[b] !== STATE_FLIGHT || uStar[b] !== uStar[a])) continue;
            if (ob === -1 && (uState[a] !== STATE_FLIGHT || uStar[a] !== uStar[b])) continue;

            const dx = ax - uX[b];
            const dy = ay - uY[b];
            if (dx * dx + dy * dy <= COMBAT_RADIUS_SQ) {
              uAlive[a] = 0;
              uAlive[b] = 0;
              if (uState[a] === STATE_ORBIT) stars[uStar[a]].orbitCount--;
              if (uState[b] === STATE_ORBIT) stars[uStar[b]].orbitCount--;
              if (!this.headless) {
                if (uState[a] === STATE_ORBIT) stars[uStar[a]].recentThreat = Math.min(1, stars[uStar[a]].recentThreat + 0.14);
                if (uState[b] === STATE_ORBIT) stars[uStar[b]].recentThreat = Math.min(1, stars[uStar[b]].recentThreat + 0.14);
              }
              if (emitSparks) {
                onSpark!({ x: (ax + uX[b]) * 0.5, y: (ay + uY[b]) * 0.5, ownerA: oa, ownerB: ob });
              }
              break;
            }
          }
        }
      }
    }

    // Clear dirty spatial-hash cells cleanly for next tick
    for (let i = 0; i < dirtyCount; i++) {
      const c = dirtyCells[i];
      cellHead[c] = -1;
      cellMask[c] = 0;
    }
    this.dirtyCount = 0;
  }

  private compactAndStats(): void {
    const activeIds = this.activeIds;
    const uAlive = this.uAlive;
    const uOwner = this.uOwner;
    const sideUnits = this.sideUnits;
    sideUnits.fill(0);

    let write = 0;
    for (let i = 0; i < this.activeCount; i++) {
      const id = activeIds[i];
      if (uAlive[id]) {
        activeIds[write++] = id;
        const ow = uOwner[id];
        if (ow >= 0) sideUnits[ow]++;
      } else {
        this.freeIds[this.freeTop++] = id;
      }
    }
    this.activeCount = write;

    this.recomputeStats();

    // Check victory condition: last non-neutral side with at least 1 star OR 1 live unit wins!
    let aliveSides = 0;
    let lastAlive = -1;
    let bestSide = this.lastLeader;
    let bestScore = -1;
    for (let s = 0; s < this.numSides; s++) {
      const score = this.sideUnits[s] + this.sideStars[s] * 40;
      if (score > bestScore) {
        bestScore = score;
        bestSide = s;
      }
      if (this.sideStars[s] > 0 || this.sideUnits[s] > 0) {
        aliveSides++;
        lastAlive = s;
      }
    }
    if (bestScore > 0) this.lastLeader = bestSide;

    if (aliveSides === 1 && lastAlive !== -1) {
      this.winner = lastAlive;
      if (!this.headless && this.callbacks.onVictory) {
        this.callbacks.onVictory(this.winner);
      }
    } else if (aliveSides === 0) {
      this.winner = this.lastLeader;
      if (!this.headless && this.callbacks.onVictory) {
        this.callbacks.onVictory(this.winner);
      }
    }
  }

  private recomputeStats(): void {
    this.sideStars.fill(0);
    this.sideProd.fill(0);
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i];
      if (st.owner >= 0) {
        this.sideStars[st.owner]++;
        this.sideProd[st.owner] += st.prodRate;
      }
    }
    // Also recount units cleanly if called outside compactAndStats (e.g., constructor)
    if (this.tickCount === 0) {
      this.sideUnits.fill(0);
      for (let i = 0; i < this.activeCount; i++) {
        const id = this.activeIds[i];
        const ow = this.uOwner[id];
        if (ow >= 0) this.sideUnits[ow]++;
      }
    }
  }
}
