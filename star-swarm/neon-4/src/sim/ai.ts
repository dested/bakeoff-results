import { STATE_FLIGHT, SwarmEngine } from './engine';
import { generateProceduralMap } from './maps';
import { RNG } from './rng';
import { AIKind, MAX_SIDES, PlayResult, SIM_DT, UNIT_SPEED } from './types';

// Shared human-paced order cadence across ALL AI levels (including random!).
// Average ~1.05 orders/sec max when active — strictly within natural human drag speed.
const BASE_COOLDOWN = 0.88;
const COOLDOWN_JITTER = 0.22;
const INITIAL_DELAY_MIN = 0.65;
const INITIAL_DELAY_MAX = 1.15;
const HUMAN_REACTION_LAG = 0.28;

interface IncomingWave {
  eta: number;
  owner: number;
  count: number;
}

interface StarForecast {
  starId: number;
  ownIncoming: number;
  enemyIncoming: number;
  earliestEnemyEta: number;
  projectedOwner: number;
  projectedUnits: number;
  minOwnUnits: number;
  neededToHold: number;
  safeSurplus: number;
  isFrontline: boolean;
  nearestEnemyDist: number;
  nearestEnemyUnits: number;
  nearestOwnDist: number;
  enemySupportWithin360: number;
  waves: IncomingWave[];
}

interface StrategicPlan {
  kind: 'none' | 'assault' | 'feint';
  targetId: number;
  feintTargetId: number;
  stage: number;
  createdAt: number;
  expiresAt: number;
  remainingSources: { id: number; amount: number }[];
}

export class AIController {
  readonly side: number;
  readonly kind: AIKind;
  private readonly rng: RNG;

  private nextActionTime: number;
  private prevStarGarrison: Float32Array;
  private lastDefendedTime: Float32Array;
  private plan: StrategicPlan = {
    kind: 'none',
    targetId: -1,
    feintTargetId: -1,
    stage: 0,
    createdAt: 0,
    expiresAt: 0,
    remainingSources: [],
  };
  private lastFeintTime = -24;

  constructor(side: number, kind: AIKind, seed: number | string, numStars: number) {
    this.side = side;
    this.kind = kind;
    this.rng = new RNG(`${seed}-ai-${side}-${kind}`);
    this.nextActionTime = this.rng.range(INITIAL_DELAY_MIN, INITIAL_DELAY_MAX);
    this.prevStarGarrison = new Float32Array(numStars);
    this.prevStarGarrison.fill(-1);
    this.lastDefendedTime = new Float32Array(numStars);
    this.lastDefendedTime.fill(-10);
  }

  private scheduleNext(now: number, idle = false): void {
    const base = idle ? BASE_COOLDOWN * 0.72 : BASE_COOLDOWN;
    const wait = base + this.rng.range(-COOLDOWN_JITTER, COOLDOWN_JITTER);
    this.nextActionTime = now + Math.max(0.48, wait);
  }

  update(engine: SwarmEngine): void {
    if (engine.winner !== -1) return;
    if (engine.time < this.nextActionTime) return;
    if (engine.sideStars[this.side] <= 0) {
      this.scheduleNext(engine.time, true);
      return;
    }

    let acted = false;
    switch (this.kind) {
      case 'random':
        acted = this.actRandom(engine);
        break;
      case 'easy':
        acted = this.actEasy(engine);
        break;
      case 'medium':
        acted = this.actMedium(engine);
        break;
      case 'hard':
        acted = this.actHard(engine);
        break;
    }

    this.scheduleNext(engine.time, !acted);
  }

  // ---------------------------------------------------------------------------
  // 1. RANDOM: sends random legal orders at the exact same human cadence
  // ---------------------------------------------------------------------------
  private actRandom(engine: SwarmEngine): boolean {
    const stars = engine.stars;
    const owned: number[] = [];
    for (let i = 0; i < stars.length; i++) {
      if (stars[i].owner === this.side && stars[i].orbitCount >= 6) {
        owned.push(i);
      }
    }
    if (owned.length === 0) return false;
    const srcId = this.rng.pick(owned);
    let dstId = this.rng.int(0, stars.length - 1);
    if (dstId === srcId) dstId = (dstId + 1) % stars.length;
    const fracs = [0.25, 0.5, 0.75, 1.0];
    const frac = this.rng.pick(fracs);
    return engine.issueOrder(this.side, srcId, dstId, frac) > 0;
  }

  // ---------------------------------------------------------------------------
  // Shared observable board perception (reads ONLY what a human sees on screen)
  // ---------------------------------------------------------------------------
  private buildForecasts(
    engine: SwarmEngine,
    reactionLag: number,
    aggressiveReserve = false
  ): StarForecast[] {
    const stars = engine.stars;
    const ns = stars.length;
    const side = this.side;

    const forecasts: StarForecast[] = new Array(ns);
    for (let i = 0; i < ns; i++) {
      forecasts[i] = {
        starId: i,
        ownIncoming: 0,
        enemyIncoming: 0,
        earliestEnemyEta: Infinity,
        projectedOwner: stars[i].owner,
        projectedUnits: stars[i].orbitCount,
        minOwnUnits: stars[i].owner === side ? stars[i].orbitCount : 0,
        neededToHold: 0,
        safeSurplus: 0,
        isFrontline: false,
        nearestEnemyDist: Infinity,
        nearestEnemyUnits: 0,
        nearestOwnDist: Infinity,
        enemySupportWithin360: 0,
        waves: [],
      };
    }

    for (let i = 0; i < ns; i++) {
      let nearE = Infinity;
      let nearEUnits = 0;
      let nearO = Infinity;
      let enemySup = 0;
      for (let j = 0; j < ns; j++) {
        if (i === j) continue;
        const d = engine.getDistance(i, j);
        const ow = stars[j].owner;
        if (ow === side) {
          if (d < nearO) nearO = d;
        } else if (ow >= 0) {
          if (d < nearE) {
            nearE = d;
            nearEUnits = stars[j].orbitCount;
          }
          if (d < 380) {
            enemySup += stars[j].orbitCount * (1 - d / 440);
          }
        }
      }
      forecasts[i].nearestEnemyDist = nearE;
      forecasts[i].nearestEnemyUnits = nearEUnits;
      forecasts[i].nearestOwnDist = nearO;
      forecasts[i].enemySupportWithin360 = enemySup;
    }

    const bucketMap = new Map<number, IncomingWave>();
    const activeIds = engine.activeIds;
    const activeCount = engine.activeCount;
    const uState = engine.uState;
    const uOwner = engine.uOwner;
    const uStar = engine.uStar;
    const uX = engine.uX;
    const uY = engine.uY;
    const uFlightTime = engine.uFlightTime;

    for (let idx = 0; idx < activeCount; idx++) {
      const id = activeIds[idx];
      if (uState[id] !== STATE_FLIGHT) continue;
      const ow = uOwner[id];
      if (ow !== side && uFlightTime[id] < reactionLag) continue;

      const dstId = uStar[id];
      const dst = stars[dstId];
      const dx = dst.x - uX[id];
      const dy = dst.y - uY[id];
      const dist = Math.sqrt(dx * dx + dy * dy);
      const eta = Math.max(0.05, (dist - dst.radius) / UNIT_SPEED);
      const timeBin = Math.min(30, Math.floor(eta / 0.45));
      const key = (dstId << 9) | ((ow + 1) << 5) | timeBin;

      let w = bucketMap.get(key);
      if (!w) {
        w = { eta: (timeBin + 0.5) * 0.45, owner: ow, count: 0 };
        bucketMap.set(key, w);
        forecasts[dstId].waves.push(w);
      }
      w.count++;

      const fc = forecasts[dstId];
      if (ow === side) {
        fc.ownIncoming += 1;
      } else if (ow >= 0) {
        fc.enemyIncoming += 1;
        if (eta < fc.earliestEnemyEta) fc.earliestEnemyEta = eta;
      }
    }

    for (let i = 0; i < ns; i++) {
      const st = stars[i];
      const fc = forecasts[i];
      fc.waves.sort((a, b) => a.eta - b.eta);

      let simOwner = st.owner;
      let simUnits = st.orbitCount;
      let prevT = 0;
      let minOwn = simOwner === side ? simUnits : 0;

      for (const w of fc.waves) {
        const dt = Math.max(0, w.eta - prevT);
        if (simOwner >= 0 && dt > 0) {
          const cap = st.softCap;
          const mult = simUnits >= cap ? 0.22 : 1.0;
          // Slightly conservative production credit (0.82) when predicting own defense
          // so we account for siege production pause & arrival spread!
          const prodCredit = simOwner === side && fc.enemyIncoming > 0 ? 0.82 : 1.0;
          simUnits = Math.min(cap * 1.45, simUnits + st.prodRate * mult * prodCredit * dt);
        }
        prevT = w.eta;

        if (w.owner === simOwner) {
          simUnits += w.count;
        } else {
          simUnits -= w.count;
          if (simUnits < 0) {
            simOwner = w.owner;
            simUnits = -simUnits;
          }
        }
        if (st.owner === side) {
          const ownVal = simOwner === side ? simUnits : -simUnits;
          if (ownVal < minOwn) minOwn = ownVal;
        }
      }

      fc.projectedOwner = simOwner;
      fc.projectedUnits = simUnits;
      fc.minOwnUnits = minOwn;

      if (st.owner === side) {
        fc.isFrontline = fc.nearestEnemyDist < 420 || fc.enemyIncoming > 0;
        if (minOwn < 4) {
          fc.neededToHold = Math.ceil(12 - minOwn);
          fc.safeSurplus = 0;
        } else {
          let dangerReserve = 2;
          if (fc.enemyIncoming > 0) {
            // Never empty a star while an enemy fleet is actively flying straight at it!
            dangerReserve = Math.max(16, Math.min(st.orbitCount, Math.ceil(fc.enemyIncoming * 0.55)));
          } else if (!aggressiveReserve && fc.nearestEnemyDist < 300) {
            dangerReserve = 10;
          } else if (!aggressiveReserve && fc.nearestEnemyDist < 440) {
            dangerReserve = 5;
          }
          fc.safeSurplus = Math.max(0, Math.floor(Math.min(st.orbitCount, minOwn) - dangerReserve));
        }
      }
    }

    return forecasts;
  }

  // ---------------------------------------------------------------------------
  // 2. EASY: Authentic Beginner — local view, no in-flight forecasting, rough 50% splits,
  //    tempted by big shiny stars, late panic defense, no backline coordination.
  // ---------------------------------------------------------------------------
  private actEasy(engine: SwarmEngine): boolean {
    const stars = engine.stars;
    const ns = stars.length;
    const side = this.side;
    const now = engine.time;

    const owned: number[] = [];
    for (let i = 0; i < ns; i++) {
      if (stars[i].owner === side) owned.push(i);
    }
    if (owned.length === 0) return false;

    // 1. Occasional late panic reaction (only sees very close threats < 1.3s, once per 5s)
    const forecasts = this.buildForecasts(engine, 1.4);
    for (const id of owned) {
      const fc = forecasts[id];
      if (
        fc.enemyIncoming > stars[id].orbitCount &&
        fc.earliestEnemyEta < 1.35 &&
        now - this.lastDefendedTime[id] > 5.5
      ) {
        let bestHelper = -1;
        let bestDist = Infinity;
        for (const h of owned) {
          if (h === id || stars[h].orbitCount < 45) continue;
          const d = engine.getDistance(h, id);
          if (d < bestDist && d < 350) {
            bestDist = d;
            bestHelper = h;
          }
        }
        if (bestHelper !== -1) {
          this.lastDefendedTime[id] = now;
          return engine.issueOrder(side, bestHelper, id, 0.5) > 0;
        }
      }
    }

    // 2. Beginner picks one ready star at random (local focus, no global planning)
    const ready = owned.filter((id) => stars[id].orbitCount >= 48);
    if (ready.length === 0) return false;
    const srcId = this.rng.pick(ready);
    const src = stars[srcId];

    // Evaluates targets locally without checking in-flight waves or production during travel,
    // and gets tempted by big stars or sends clumsy 50% probes that sometimes bounce!
    let bestTarget = -1;
    let bestScore = -Infinity;
    for (let j = 0; j < ns; j++) {
      if (j === srcId) continue;
      const dst = stars[j];
      const d = engine.getDistance(srcId, j);
      if (dst.owner === side) {
        // Only occasionally reinforces nearby friendly star when nearly full
        if (src.orbitCount > src.softCap * 0.9 && d < 360) {
          const sc = -d * 0.03;
          if (sc > bestScore) {
            bestScore = sc;
            bestTarget = j;
          }
        }
        continue;
      }

      const guard = dst.orbitCount;
      // Classic beginner error: compares total star garrison (not 50% send!) to target garrison,
      // so a 50% send sometimes bounces off a target with ~70% of src's garrison!
      if (src.orbitCount > guard * 0.8) {
        const sc =
          -d * 0.02 +
          dst.tier * 2.8 +
          (dst.owner === -1 ? 2.5 : 2.0) -
          guard * 0.03 +
          this.rng.range(-5.5, 5.5);
        if (sc > bestScore) {
          bestScore = sc;
          bestTarget = j;
        }
      }
    }

    if (bestTarget === -1) {
      if (src.orbitCount > 120) {
        let near = -1;
        let nd = Infinity;
        for (let j = 0; j < ns; j++) {
          if (stars[j].owner !== side) {
            const d = engine.getDistance(srcId, j);
            if (d < nd) {
              nd = d;
              near = j;
            }
          }
        }
        if (near !== -1) return engine.issueOrder(side, srcId, near, 0.5) > 0;
      }
      return false;
    }

    // Beginners rely mostly on default 50% drags
    const frac = this.rng.next() < 0.78 ? 0.5 : 0.75;
    return engine.issueOrder(side, srcId, bestTarget, frac) > 0;
  }

  // ---------------------------------------------------------------------------
  // 3. MEDIUM: Solid Tactical Player — global ROI, incoming forecasts, defense,
  //    evacuation, backline logistics (single-star tactics, no poaching/feints/hammers)
  // ---------------------------------------------------------------------------
  private actMedium(engine: SwarmEngine): boolean {
    const stars = engine.stars;
    const ns = stars.length;
    const side = this.side;
    const forecasts = this.buildForecasts(engine, 0.45, false);

    const owned: number[] = [];
    for (let i = 0; i < ns; i++) {
      if (stars[i].owner === side) owned.push(i);
    }
    if (owned.length === 0) return false;

    // 1. Active Defense & Evacuation triage
    for (const id of owned) {
      const fc = forecasts[id];
      if (fc.neededToHold <= 0) continue;

      let bestSrc = -1;
      let bestDist = Infinity;
      for (const h of owned) {
        if (h === id) continue;
        const hfc = forecasts[h];
        if (hfc.safeSurplus < Math.min(fc.neededToHold, 14)) continue;
        const d = engine.getDistance(h, id);
        const eta = d / UNIT_SPEED;
        if (eta < fc.earliestEnemyEta - 0.15 && d < bestDist) {
          bestDist = d;
          bestSrc = h;
        }
      }
      if (bestSrc !== -1) {
        const send = Math.min(forecasts[bestSrc].safeSurplus, fc.neededToHold + 10);
        const frac = Math.min(1, send / Math.max(1, stars[bestSrc].orbitCount));
        if (engine.issueOrder(side, bestSrc, id, frac) > 0) return true;
      } else if (fc.earliestEnemyEta < 1.8 && stars[id].orbitCount >= 14) {
        let safeDst = -1;
        let safeDist = Infinity;
        for (const h of owned) {
          if (h === id || forecasts[h].neededToHold > 0) continue;
          const d = engine.getDistance(id, h);
          if (d < safeDist) {
            safeDist = d;
            safeDst = h;
          }
        }
        if (safeDst !== -1) {
          return engine.issueOrder(side, id, safeDst, 0.95) > 0;
        }
      }
    }

    // 2. Global ROI Expansion & Single-Star Strikes
    let bestMove: { src: number; dst: number; frac: number; score: number } | null = null;
    for (const srcId of owned) {
      const src = stars[srcId];
      const sfc = forecasts[srcId];
      if (sfc.safeSurplus < 16) continue;

      for (let j = 0; j < ns; j++) {
        if (j === srcId) continue;
        const dst = stars[j];
        const dfc = forecasts[j];
        if (dfc.projectedOwner === side) continue;

        const d = engine.getDistance(srcId, j);
        const eta = d / UNIT_SPEED;

        if (dst.owner === -1 && dfc.projectedOwner === -1) {
          if (dfc.nearestEnemyDist < dfc.nearestOwnDist * 0.65) continue;
          const margin = dfc.nearestEnemyDist < 420 ? 16 : 8;
          const needed = Math.ceil(dfc.projectedUnits + margin);
          if (sfc.safeSurplus >= needed) {
            const roi = (dst.prodRate * 20) / (needed + 12 + eta * 18);
            if (!bestMove || roi > bestMove.score) {
              const send = Math.min(
                sfc.safeSurplus,
                needed + Math.min(16, Math.floor((sfc.safeSurplus - needed) * 0.3))
              );
              bestMove = {
                src: srcId,
                dst: j,
                frac: Math.min(1, send / src.orbitCount),
                score: roi,
              };
            }
          }
        } else if (dfc.projectedOwner >= 0 && dfc.projectedOwner !== side) {
          if (eta > 3.8 && src.orbitCount < src.softCap * 0.8) continue;
          const enemyFuture = dfc.projectedUnits + dst.prodRate * eta * 1.02;
          const needed = Math.ceil(enemyFuture + 16);
          if (sfc.safeSurplus >= needed) {
            const val = (dst.prodRate * 26) / (needed + 16 + eta * 18);
            if (!bestMove || val > bestMove.score) {
              const send = Math.min(
                sfc.safeSurplus,
                needed + Math.min(28, Math.floor((sfc.safeSurplus - needed) * 0.45))
              );
              bestMove = {
                src: srcId,
                dst: j,
                frac: Math.min(1, send / src.orbitCount),
                score: val,
              };
            }
          }
        }
      }
    }

    if (bestMove && bestMove.score > 0.72) {
      return engine.issueOrder(side, bestMove.src, bestMove.dst, bestMove.frac) > 0;
    }

    // 3. Backline Supply River
    let bestSupply: { src: number; dst: number; frac: number; score: number } | null = null;
    for (const srcId of owned) {
      const src = stars[srcId];
      const sfc = forecasts[srcId];
      if (sfc.isFrontline || sfc.safeSurplus < 34) continue;

      for (const dstId of owned) {
        if (dstId === srcId) continue;
        const dfc = forecasts[dstId];
        if (dfc.nearestEnemyDist >= sfc.nearestEnemyDist - 85) continue;
        const d = engine.getDistance(srcId, dstId);
        const sc = sfc.safeSurplus * (1 + (src.orbitCount > src.softCap * 0.7 ? 1.5 : 0)) - d * 0.08;
        if (!bestSupply || sc > bestSupply.score) {
          bestSupply = {
            src: srcId,
            dst: dstId,
            frac: Math.min(0.9, sfc.safeSurplus / src.orbitCount),
            score: sc,
          };
        }
      }
    }

    if (bestSupply) {
      return engine.issueOrder(side, bestSupply.src, bestSupply.dst, bestSupply.frac) > 0;
    }

    if (bestMove) {
      return engine.issueOrder(side, bestMove.src, bestMove.dst, bestMove.frac) > 0;
    }

    return false;
  }

  // ---------------------------------------------------------------------------
  // 4. HARD: Grandmaster — Strict Tactical Superset + Payback Opening +
  //    Neutral Poaching + Mistake Punishment + Coordinated Hammers + Real Feints!
  // ---------------------------------------------------------------------------
  private actHard(engine: SwarmEngine): boolean {
    const stars = engine.stars;
    const ns = stars.length;
    const side = this.side;
    const now = engine.time;

    // Global empire balance & multipolar threat assessment
    const sidePower = new Float32Array(MAX_SIDES);
    let topEnemyPower = 1;
    let topEnemySide = -1;
    let totalEnemyPower = 0;
    let topEnemyUnits = 0;
    for (let s = 0; s < engine.numSides; s++) {
      const p = engine.sideUnits[s] + engine.sideProd[s] * 16;
      sidePower[s] = p;
      if (s !== side && p > 0) {
        totalEnemyPower += p;
        if (p > topEnemyPower) {
          topEnemyPower = p;
          topEnemySide = s;
        }
        if (engine.sideUnits[s] > topEnemyUnits) {
          topEnemyUnits = engine.sideUnits[s];
        }
      }
    }
    const myPower = sidePower[side];
    const myUnits = engine.sideUnits[side];
    const unitLead = myUnits - topEnemyUnits;
    const clearlyAhead = myPower > totalEnemyPower * 1.18;
    const dominating = myPower > totalEnemyPower * 1.42;

    const forecasts = this.buildForecasts(engine, HUMAN_REACTION_LAG, dominating);

    const owned: number[] = [];
    let myTotalSurplus = 0;
    for (let i = 0; i < ns; i++) {
      if (stars[i].owner === side) {
        owned.push(i);
        myTotalSurplus += forecasts[i].safeSurplus;
      }
    }
    if (owned.length === 0) return false;

    // Track enemy garrison drops to ruthlessly punish mistakes / over-commitments!
    const exposedBonus = new Float32Array(ns);
    for (let i = 0; i < ns; i++) {
      const st = stars[i];
      const prev = this.prevStarGarrison[i];
      if (st.owner >= 0 && st.owner !== side && prev >= 0) {
        const drop = prev - st.orbitCount;
        if (drop >= 20) {
          exposedBonus[i] = Math.min(2.6, 0.9 + drop / 50);
        }
      }
      this.prevStarGarrison[i] = st.orbitCount;
    }

    // -------------------------------------------------------------------------
    // PRIORITY 1: Precision Defense, Rescue, or Smart Evacuation + Short Counter-Punch
    // -------------------------------------------------------------------------
    let urgentStar = -1;
    let urgentScore = -1;
    for (const id of owned) {
      const fc = forecasts[id];
      if (fc.neededToHold <= 0) continue;
      const urgency = (stars[id].prodRate * stars[id].prodRate + 50) / Math.max(0.45, fc.earliestEnemyEta);
      if (urgency > urgentScore) {
        urgentScore = urgency;
        urgentStar = id;
      }
    }

    if (urgentStar !== -1) {
      const ufc = forecasts[urgentStar];
      const helpers: { id: number; avail: number; eta: number }[] = [];
      let canSaveTotal = 0;
      for (const h of owned) {
        if (h === urgentStar) continue;
        const hfc = forecasts[h];
        if (hfc.neededToHold > 0) continue;
        const avail = Math.max(hfc.safeSurplus, Math.floor(stars[h].orbitCount * 0.82 - 4));
        if (avail < 8) continue;
        const eta = engine.getDistance(h, urgentStar) / UNIT_SPEED;
        if (eta < ufc.earliestEnemyEta - 0.1) {
          helpers.push({ id: h, avail, eta });
          canSaveTotal += avail;
        }
      }

      if (canSaveTotal >= ufc.neededToHold) {
        helpers.sort(
          (a, b) =>
            (b.avail >= ufc.neededToHold ? 1 : 0) - (a.avail >= ufc.neededToHold ? 1 : 0) ||
            a.eta - b.eta
        );
        const h = helpers[0];
        const send = Math.min(h.avail, ufc.neededToHold + 14);
        const frac = Math.min(1, send / Math.max(1, stars[h.id].orbitCount));
        if (engine.issueOrder(side, h.id, urgentStar, frac) > 0) return true;
      } else if (ufc.earliestEnemyEta < 1.85 && stars[urgentStar].orbitCount >= 9) {
        // Doomed star: evacuate 100% to nearest safe hub or adjacent soft target
        let bestEscape = -1;
        let bestEscScore = -Infinity;
        const evacUnits = stars[urgentStar].orbitCount;
        for (let j = 0; j < ns; j++) {
          if (j === urgentStar) continue;
          const dst = stars[j];
          const dfc = forecasts[j];
          const d = engine.getDistance(urgentStar, j);
          if (d > 540) continue;
          if (dst.owner === side && dfc.neededToHold <= 0) {
            const sc = 115 - d * 0.12 + (dfc.isFrontline ? 30 : 0) + dst.tier * 12;
            if (sc > bestEscScore) {
              bestEscScore = sc;
              bestEscape = j;
            }
          } else if (dst.owner >= 0 && dst.owner !== side && d < 350) {
            const enemyDef = dfc.projectedUnits + dst.prodRate * (d / UNIT_SPEED);
            if (evacUnits > enemyDef + 8) {
              const sc = 140 + dst.prodRate * 9 - d * 0.1;
              if (sc > bestEscScore) {
                bestEscScore = sc;
                bestEscape = j;
              }
            }
          } else if (dst.owner === -1 && d < 330 && dfc.projectedUnits <= 45 && evacUnits > dfc.projectedUnits + 8) {
            const sc = 110 + dst.prodRate * 7 - d * 0.1;
            if (sc > bestEscScore) {
              bestEscScore = sc;
              bestEscape = j;
            }
          }
        }
        if (bestEscape !== -1) {
          return engine.issueOrder(side, urgentStar, bestEscape, 1.0) > 0;
        }
      }
    }

    // -------------------------------------------------------------------------
    // PRIORITY 2: Neutral Poaching / Sniping (Steal stars right after enemy pays neutral tax!)
    // -------------------------------------------------------------------------
    let bestPoach: { src: number; dst: number; frac: number; score: number } | null = null;
    for (let j = 0; j < ns; j++) {
      const dst = stars[j];
      const dfc = forecasts[j];
      if (dst.owner !== -1) continue;
      if (dfc.enemyIncoming <= 14) continue;
      if (dfc.projectedOwner === side) continue;

      const enemyEta = dfc.earliestEnemyEta;
      const postGuard = dfc.projectedUnits;
      if (postGuard > 58) continue;

      for (const srcId of owned) {
        const sfc = forecasts[srcId];
        const myEta = engine.getDistance(srcId, j) / UNIT_SPEED;
        if (myEta >= enemyEta + 0.2 && myEta <= enemyEta + 3.2) {
          const postProd = dfc.projectedOwner >= 0 ? dst.prodRate * Math.max(0, myEta - enemyEta) : 0;
          const need = Math.ceil(postGuard + postProd + 16);
          if (sfc.safeSurplus >= need) {
            const score = (dst.prodRate * 50) / (need + 8);
            if (!bestPoach || score > bestPoach.score) {
              bestPoach = {
                src: srcId,
                dst: j,
                frac: Math.min(1, (need + 12) / Math.max(1, stars[srcId].orbitCount)),
                score,
              };
            }
          }
        }
      }
    }
    if (bestPoach && bestPoach.score > 3.0) {
      return engine.issueOrder(side, bestPoach.src, bestPoach.dst, bestPoach.frac) > 0;
    }

    // -------------------------------------------------------------------------
    // PRIORITY 3: Execute Active Multi-Turn Plan (Coordinated Hammer or Feint Follow-Up)
    // -------------------------------------------------------------------------
    if (this.plan.kind !== 'none' && now < this.plan.expiresAt) {
      if (this.plan.kind === 'assault') {
        const tId = this.plan.targetId;
        const tfc = forecasts[tId];
        if (tfc.projectedOwner === side && tfc.projectedUnits >= 22) {
          this.plan.kind = 'none';
        } else {
          while (this.plan.remainingSources.length > 0) {
            const next = this.plan.remainingSources.shift()!;
            if (stars[next.id].owner !== side) continue;
            const sfc = forecasts[next.id];
            if (sfc.neededToHold > 0 || sfc.safeSurplus < 14) continue;
            const send = Math.min(sfc.safeSurplus, next.amount);
            if (send >= 14) {
              const frac = Math.min(1, send / Math.max(1, stars[next.id].orbitCount));
              if (engine.issueOrder(side, next.id, tId, frac) > 0) return true;
            }
          }
          this.plan.kind = 'none';
        }
      } else if (this.plan.kind === 'feint') {
        if (this.plan.stage === 1 && now >= this.plan.createdAt + 1.45) {
          const realId = this.plan.targetId;
          const feintId = this.plan.feintTargetId;
          const pickTarget =
            forecasts[realId].projectedOwner !== side &&
            forecasts[realId].projectedUnits <= forecasts[feintId].projectedUnits * 1.25
              ? realId
              : forecasts[feintId].projectedOwner !== side
                ? feintId
                : -1;

          this.plan.kind = 'none';
          if (pickTarget !== -1) {
            if (this.launchCoordinatedAssault(engine, forecasts, owned, pickTarget)) {
              return true;
            }
          }
        }
      }
    } else {
      this.plan.kind = 'none';
    }

    // -------------------------------------------------------------------------
    // PRIORITY 4: Unified Value Scoring — Rapid Expansion, Surgical Punishment,
    //             & Synchronized Multi-Star Hammers on the SAME comparable scale!
    // -------------------------------------------------------------------------
    let bestAction: { src: number; dst: number; frac: number; score: number } | null = null;
    const maxAttackEta = dominating ? 9.5 : clearlyAhead ? 5.2 : 3.7;

    for (const srcId of owned) {
      const src = stars[srcId];
      const sfc = forecasts[srcId];
      if (sfc.safeSurplus < 14) continue;

      for (let j = 0; j < ns; j++) {
        if (j === srcId) continue;
        const dst = stars[j];
        const dfc = forecasts[j];
        if (dfc.projectedOwner === side) continue;

        const d = engine.getDistance(srcId, j);
        const eta = d / UNIT_SPEED;

        if (dst.owner === -1 && dfc.projectedOwner === -1) {
          // Don't feed a neutral star enemy is already attacking (let Priority 2 poach!)
          if (dfc.enemyIncoming > 12 && eta < dfc.earliestEnemyEta + 0.35) continue;
          const myD = dfc.nearestOwnDist;
          const enD = dfc.nearestEnemyDist;
          if (enD < myD * 0.65) continue;

          const neutGuard = dfc.projectedUnits;
          const isSafeHomeSide = myD < enD * 0.85;
          // IRONCLAD NEUTRAL BUDGET LAW (universal across 2P-6P!):
          // - Safe home-side Tier-1/Tier-2 stars (up to 54% of empire, e.g. 64-78 guard beacons!)
          //   pay back in 4-5s and MUST be claimed early!
          // - Contested mid-field or massive Tier-3 stars (> 42% of empire, e.g. 116-165 guard)
          //   are deferred until empire scales up so we NEVER hollow out our defense!
          const maxBudgetFrac = isSafeHomeSide ? 0.58 : 0.42;
          if (neutGuard > myUnits * maxBudgetFrac && src.orbitCount < src.softCap * 0.92) {
            continue;
          }
          if (
            !isSafeHomeSide &&
            neutGuard > 95 &&
            unitLead < neutGuard * 0.45 &&
            src.orbitCount < src.softCap * 0.9
          ) {
            continue;
          }

          const margin = isSafeHomeSide ? 5 : enD < 390 ? 18 : 10;
          const need = Math.ceil(neutGuard + margin);
          if (sfc.safeSurplus < need) continue;
          if (eta > 3.9 && src.orbitCount < src.softCap * 0.8) continue;

          const contestMult = !isSafeHomeSide && enD <= myD * 1.32 ? 1.38 : 1.12;
          const tierVal = dst.prodRate * (1 + dst.tier * 0.22);
          // Comparable ROI scale with enemy strikes (enemy strikes get ~2x weight!)
          const score =
            ((tierVal * 22 * contestMult) / (need + 10 + eta * 20)) *
            (1 + (src.orbitCount > src.softCap * 0.68 ? 0.45 : 0));

          if (!bestAction || score > bestAction.score) {
            // Lean exact sizing during rapid opening (grabs 3-4 stars fast!),
            // forward momentum push during midgame!
            const forwardBonus =
              now < 10
                ? 2
                : sfc.nearestEnemyDist > dfc.nearestEnemyDist
                  ? Math.min(34, Math.floor((sfc.safeSurplus - need) * 0.42))
                  : 4;
            const send = Math.min(sfc.safeSurplus, need + forwardBonus);
            bestAction = {
              src: srcId,
              dst: j,
              frac: Math.min(1, send / src.orbitCount),
              score,
            };
          }
        } else if (dfc.projectedOwner >= 0 && dfc.projectedOwner !== side) {
          if (eta > maxAttackEta) continue;

          const enemyProd = dst.prodRate * eta * 1.02;
          const reinforceBuffer =
            !dominating && eta > 2.0
              ? Math.min(26, dfc.enemySupportWithin360 * 0.1 * (eta - 1.7))
              : 0;
          const need = Math.ceil(dfc.projectedUnits + enemyProd + reinforceBuffer + 13);

          if (sfc.safeSurplus >= need) {
            const targetSide = dfc.projectedOwner;
            // In 3-6P: attack weakest neighbor to snowball quickly, OR top leader if runaway!
            let sideMult = 1.0;
            if (engine.numSides > 2) {
              if (targetSide === topEnemySide && topEnemyPower > totalEnemyPower * 0.45) {
                sideMult = 1.35;
              } else if (sidePower[targetSide] < myPower * 0.85) {
                sideMult = 1.25; // Harvest weak neighbor for fast economy!
              }
            }
            const punishMult = 1 + exposedBonus[j];
            const aheadMult = clearlyAhead ? 1.45 : 1.0;
            const tierVal = dst.prodRate * (1 + dst.tier * 0.36);
            // Enemy star = 2x economic swing + 0 neutral tax!
            const score =
              (tierVal * 46 * sideMult * punishMult * aheadMult) /
              (need + 10 + eta * 16);

            if (!bestAction || score > bestAction.score) {
              const overmatch = Math.min(55, Math.max(18, Math.floor((sfc.safeSurplus - need) * 0.56)));
              const send = Math.min(sfc.safeSurplus, need + overmatch);
              bestAction = {
                src: srcId,
                dst: j,
                frac: Math.min(1, send / src.orbitCount),
                score,
              };
            }
          }
        }
      }
    }

    // Evaluate Synchronized Multi-Star Hammers on the exact same score scale
    let bestMultiTarget = -1;
    let bestMultiScore = -Infinity;
    if (myTotalSurplus >= 58) {
      for (let j = 0; j < ns; j++) {
        const dst = stars[j];
        const dfc = forecasts[j];
        if (dfc.projectedOwner === side) continue;
        if (dst.owner === -1 && dfc.enemyIncoming > 12) continue;
        if (dst.owner === -1 && dfc.nearestEnemyDist < dfc.nearestOwnDist * 0.7) continue;
        const isSafeNeutral = dst.owner === -1 && dfc.nearestOwnDist < dfc.nearestEnemyDist * 0.85;
        if (dst.owner === -1 && dfc.projectedUnits > myUnits * (isSafeNeutral ? 0.58 : 0.42)) continue;
        if (
          dst.owner === -1 &&
          !isSafeNeutral &&
          dfc.projectedUnits > 95 &&
          unitLead < dfc.projectedUnits * 0.45
        ) {
          continue;
        }

        const maxStrikeDist = dominating ? 1400 : clearlyAhead ? 780 : 520;
        const maxSources = dst.owner === -1 ? 2 : 4;
        const nearSources = owned
          .filter((id) => forecasts[id].safeSurplus >= 16 && engine.getDistance(id, j) <= maxStrikeDist)
          .map((id) => ({ id, dist: engine.getDistance(id, j), surplus: forecasts[id].safeSurplus }))
          .sort((a, b) => a.dist - b.dist)
          .slice(0, maxSources);

        if (nearSources.length < 2) continue;
        const maxEta = nearSources[nearSources.length - 1].dist / UNIT_SPEED;
        const combined = nearSources.reduce((acc, s) => acc + s.surplus, 0);
        const isEnemy = dfc.projectedOwner >= 0;
        const margin = isEnemy ? 22 : dfc.nearestEnemyDist < 420 ? 22 : 10;
        const targetDef =
          dfc.projectedUnits + (isEnemy ? dst.prodRate * maxEta * 1.06 : 0) + margin;

        if (combined >= targetDef * 1.1) {
          const leaderMult =
            isEnemy && engine.numSides > 2 && dfc.projectedOwner === topEnemySide ? 1.35 : 1.0;
          const finishBonus = isEnemy && clearlyAhead ? 1.8 : 1.0;
          const tierVal = dst.prodRate * (1 + dst.tier * 0.48);
          const sc =
            ((tierVal * (isEnemy ? 48 : 22) * leaderMult * finishBonus) /
              (targetDef + 12 + maxEta * 15)) *
            (1 + exposedBonus[j]);
          if (sc > bestMultiScore) {
            bestMultiScore = sc;
            bestMultiTarget = j;
          }
        }
      }
    }

    const immediateThresh = now < 14 ? 0.55 : clearlyAhead ? 0.32 : 0.78;
    const assaultThresh = clearlyAhead ? 0.25 : 0.72;

    if (
      bestMultiTarget !== -1 &&
      bestMultiScore > assaultThresh &&
      (!bestAction || bestMultiScore > bestAction.score * 1.08)
    ) {
      if (this.launchCoordinatedAssault(engine, forecasts, owned, bestMultiTarget)) {
        return true;
      }
    }

    if (bestAction && bestAction.score > immediateThresh) {
      return engine.issueOrder(side, bestAction.src, bestAction.dst, bestAction.frac) > 0;
    }

    if (bestMultiTarget !== -1 && bestMultiScore > assaultThresh) {
      if (this.launchCoordinatedAssault(engine, forecasts, owned, bestMultiTarget)) {
        return true;
      }
    }

    // -------------------------------------------------------------------------
    // PRIORITY 5: Endgame Knockout (NEVER stall when winning!)
    // -------------------------------------------------------------------------
    if (clearlyAhead && myTotalSurplus >= 40) {
      let weakEnemy = -1;
      let weakScore = Infinity;
      for (let j = 0; j < ns; j++) {
        if (stars[j].owner >= 0 && stars[j].owner !== side) {
          const u = forecasts[j].projectedUnits + forecasts[j].nearestOwnDist * 0.08;
          if (u < weakScore) {
            weakScore = u;
            weakEnemy = j;
          }
        }
      }
      if (weakEnemy !== -1) {
        if (this.launchCoordinatedAssault(engine, forecasts, owned, weakEnemy, 1800)) {
          return true;
        }
      }
    }

    // -------------------------------------------------------------------------
    // PRIORITY 6: Strategic Feint (When fronts are deadlocked in mid-game!)
    // -------------------------------------------------------------------------
    if (
      now > 24 &&
      now - this.lastFeintTime > 24 &&
      owned.length >= 3 &&
      myTotalSurplus >= 115 &&
      !clearlyAhead
    ) {
      const enemyTargets: number[] = [];
      for (let j = 0; j < ns; j++) {
        if (stars[j].owner >= 0 && stars[j].owner !== side && forecasts[j].nearestOwnDist < 540) {
          enemyTargets.push(j);
        }
      }
      if (enemyTargets.length >= 2) {
        enemyTargets.sort((a, b) => stars[b].prodRate - stars[a].prodRate);
        const primary = enemyTargets[0];
        let secondary = -1;
        let bestSep = 240;
        for (let k = 1; k < enemyTargets.length; k++) {
          const cand = enemyTargets[k];
          const sep = engine.getDistance(primary, cand);
          if (sep > bestSep) {
            bestSep = sep;
            secondary = cand;
          }
        }
        if (secondary !== -1) {
          let probeSrc = -1;
          let probeDist = Infinity;
          for (const id of owned) {
            if (forecasts[id].safeSurplus >= 44) {
              const d = engine.getDistance(id, secondary);
              if (d < probeDist && d < 520) {
                probeDist = d;
                probeSrc = id;
              }
            }
          }
          if (probeSrc !== -1) {
            const probeUnits = Math.min(34, Math.max(20, Math.round(stars[probeSrc].orbitCount * 0.22)));
            const frac = Math.min(0.28, probeUnits / Math.max(1, stars[probeSrc].orbitCount));
            if (engine.issueOrder(side, probeSrc, secondary, frac) > 0) {
              this.lastFeintTime = now;
              this.plan = {
                kind: 'feint',
                targetId: primary,
                feintTargetId: secondary,
                stage: 1,
                createdAt: now,
                expiresAt: now + 5.0,
                remainingSources: [],
              };
              return true;
            }
          }
        }
      }
    }

    // -------------------------------------------------------------------------
    // PRIORITY 7: Relentless Supply River (Funnel backline stars forward to front!)
    // -------------------------------------------------------------------------
    let bestFlow: { src: number; dst: number; frac: number; score: number } | null = null;
    for (const srcId of owned) {
      const src = stars[srcId];
      const sfc = forecasts[srcId];
      const nearCap = src.orbitCount > src.softCap * 0.68;
      if (sfc.isFrontline && !nearCap) continue;
      if (sfc.safeSurplus < (nearCap ? 26 : 22)) continue;

      for (const dstId of owned) {
        if (dstId === srcId) continue;
        const dfc = forecasts[dstId];
        const advance = sfc.nearestEnemyDist - dfc.nearestEnemyDist;
        if (advance < 65) continue;
        if (stars[dstId].orbitCount > stars[dstId].softCap * 1.25) continue;
        const hop = engine.getDistance(srcId, dstId);
        const score =
          sfc.safeSurplus * (nearCap ? 2.0 : 1.0) * (advance / Math.max(110, hop)) -
          hop * 0.03 +
          (dfc.isFrontline ? 28 : 0);
        if (!bestFlow || score > bestFlow.score) {
          bestFlow = {
            src: srcId,
            dst: dstId,
            frac: Math.min(0.95, sfc.safeSurplus / Math.max(1, src.orbitCount)),
            score,
          };
        }
      }
    }
    if (bestFlow && bestFlow.score > 12) {
      return engine.issueOrder(side, bestFlow.src, bestFlow.dst, bestFlow.frac) > 0;
    }

    if (bestAction) {
      return engine.issueOrder(side, bestAction.src, bestAction.dst, bestAction.frac) > 0;
    }

    // Final fallback: never sit paralyzed with large stacks — press weakest reachable target!
    if (myTotalSurplus >= 55) {
      let bestPress: { src: number; dst: number; frac: number; score: number } | null = null;
      for (const srcId of owned) {
        const sfc = forecasts[srcId];
        if (sfc.safeSurplus < 34) continue;
        for (let j = 0; j < ns; j++) {
          if (stars[j].owner === side) continue;
          const dfc = forecasts[j];
          if (dfc.projectedOwner === side) continue;
          const d = engine.getDistance(srcId, j);
          const eta = d / UNIT_SPEED;
          if (!dominating && eta > 4.2) continue;
          const sc = (stars[j].prodRate * 25) / (dfc.projectedUnits + 18 + eta * 16);
          if (!bestPress || sc > bestPress.score) {
            bestPress = {
              src: srcId,
              dst: j,
              frac: Math.min(0.82, sfc.safeSurplus / Math.max(1, stars[srcId].orbitCount)),
              score: sc,
            };
          }
        }
      }
      if (bestPress) {
        return engine.issueOrder(side, bestPress.src, bestPress.dst, bestPress.frac) > 0;
      }
    }

    return false;
  }

  private launchCoordinatedAssault(
    engine: SwarmEngine,
    forecasts: StarForecast[],
    owned: number[],
    targetId: number,
    maxDist = 820
  ): boolean {
    const stars = engine.stars;
    const dst = stars[targetId];
    const dfc = forecasts[targetId];

    const cands = owned
      .filter((id) => id !== targetId && forecasts[id].safeSurplus >= 16 && engine.getDistance(id, targetId) <= maxDist)
      .map((id) => ({
        id,
        dist: engine.getDistance(id, targetId),
        surplus: forecasts[id].safeSurplus,
      }))
      .sort((a, b) => a.dist - b.dist);

    if (cands.length === 0) return false;

    const chosen: { id: number; dist: number; surplus: number }[] = [];
    let acc = 0;
    let targetNeed = 0;
    const maxChosen = dfc.projectedOwner === -1 ? 2 : 4;
    for (const c of cands) {
      chosen.push(c);
      acc += c.surplus;
      const eta = c.dist / UNIT_SPEED;
      targetNeed = Math.ceil(
        dfc.projectedUnits + (dfc.projectedOwner >= 0 ? dst.prodRate * eta * 1.06 : 0) + 26
      );
      if (acc >= targetNeed || chosen.length >= maxChosen) break;
    }

    // Sort FARTHEST first so waves arrive synchronized!
    chosen.sort((a, b) => b.dist - a.dist);
    const first = chosen[0];
    const firstSend = chosen.length === 1 ? Math.min(first.surplus, targetNeed + 20) : first.surplus;
    const frac = Math.min(1, firstSend / Math.max(1, stars[first.id].orbitCount));

    if (engine.issueOrder(this.side, first.id, targetId, frac) > 0) {
      let remNeed = Math.max(0, targetNeed - firstSend);
      if (chosen.length > 1 && remNeed > 0) {
        const queued: { id: number; amount: number }[] = [];
        for (let k = 1; k < chosen.length && remNeed > 0; k++) {
          const amt = Math.min(chosen[k].surplus, remNeed + 14);
          queued.push({ id: chosen[k].id, amount: amt });
          remNeed -= amt;
        }
        this.plan = {
          kind: 'assault',
          targetId,
          feintTargetId: -1,
          stage: 0,
          createdAt: engine.time,
          expiresAt: engine.time + 3.2,
          remainingSources: queued,
        };
      }
      return true;
    }
    return false;
  }
}

export function normalizeAIKind(raw: string): AIKind {
  const s = String(raw || '').toLowerCase().trim();
  if (s === 'hard' || s === 'medium' || s === 'easy' || s === 'random') return s;
  return 'random';
}

/**
 * Plays a complete match headlessly as fast as possible using the EXACT same
 * real-unit simulation engine and human-paced AI controllers as live play.
 */
export function playHeadlessMatch(seed: number | string, rawSides: string[]): PlayResult {
  const sides = (Array.isArray(rawSides) ? rawSides : ['hard', 'random'])
    .slice(0, MAX_SIDES)
    .map(normalizeAIKind);
  if (sides.length < 2) sides.push('random');

  const map = generateProceduralMap(seed, sides.length);
  const engine = new SwarmEngine(map, sides.length, seed, true);
  const controllers = sides.map((kind, idx) => new AIController(idx, kind, seed, map.stars.length));

  const MAX_TICKS = Math.round(720 / SIM_DT);

  while (engine.winner === -1 && engine.tickCount < MAX_TICKS) {
    engine.step();
    if (engine.winner !== -1) break;
    for (let i = 0; i < controllers.length; i++) {
      controllers[i].update(engine);
    }
  }

  let winner = engine.winner;
  if (winner === -1) {
    let best = 0;
    let bestScore = -1;
    for (let s = 0; s < sides.length; s++) {
      const sc = engine.sideUnits[s] + engine.sideStars[s] * 60 + engine.sideProd[s] * 10;
      if (sc > bestScore) {
        bestScore = sc;
        best = s;
      }
    }
    winner = best;
  }

  return {
    winner,
    seconds: Math.round(engine.time * 100) / 100,
    orders: engine.totalOrders,
    ordersBySide: [...engine.ordersBySide],
  };
}
