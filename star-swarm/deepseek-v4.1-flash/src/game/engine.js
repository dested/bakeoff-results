import {
  DT,
  UNIT_SPEED,
  MAX_MATCH_SECONDS,
  swarmRadius,
  SIDE_NAMES,
} from './constants.js';
import { RNG, hashSeed } from './rng.js';

function pairCurve(i, j, dist) {
  const s = Math.sin((i + 1) * 12.9898 + (j + 1) * 78.233) * 43758.5453;
  const f = (s - Math.floor(s)) * 2 - 1;
  return f * Math.min(46, dist * 0.13);
}

export function buildPaths(stars) {
  const n = stars.length;
  const paths = [];
  for (let i = 0; i < n; i++) {
    paths.push(new Array(n).fill(null));
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = stars[i];
      const b = stars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const curve = pairCurve(i, j, dist);
      const nx = -dy / dist;
      const ny = dx / dist;
      const cx = (a.x + b.x) / 2 + nx * curve;
      const cy = (a.y + b.y) / 2 + ny * curve;
      let length = 0;
      let px = a.x;
      let py = a.y;
      const S = 12;
      for (let k = 1; k <= S; k++) {
        const t = k / S;
        const mt = 1 - t;
        const x = mt * mt * a.x + 2 * mt * t * cx + t * t * b.x;
        const y = mt * mt * a.y + 2 * mt * t * cy + t * t * b.y;
        length += Math.hypot(x - px, y - py);
        px = x;
        py = y;
      }
      const path = { a: i, b: j, i, j, cx, cy, length, key: (i << 8) | j };
      paths[i][j] = { path, forward: true };
      paths[j][i] = { path, forward: false };
    }
  }
  return paths;
}

export function pathPoint(path, forward, u) {
  const t = forward ? u : 1 - u;
  const mt = 1 - t;
  const ax = path.ax;
  const ay = path.ay;
  const bx = path.bx;
  const by = path.by;
  const x = mt * mt * ax + 2 * mt * t * path.cx + t * t * bx;
  const y = mt * mt * ay + 2 * mt * t * path.cy + t * t * by;
  let tx = 2 * mt * (path.cx - ax) + 2 * t * (bx - path.cx);
  let ty = 2 * mt * (path.cy - ay) + 2 * t * (by - path.cy);
  const tl = Math.hypot(tx, ty) || 1;
  tx /= tl;
  ty /= tl;
  if (!forward) {
    tx = -tx;
    ty = -ty;
  }
  return { x, y, tx, ty };
}

function cachePathEndpoints(paths, stars) {
  for (let i = 0; i < stars.length; i++) {
    for (let j = i + 1; j < stars.length; j++) {
      const path = paths[i][j].path;
      path.ax = stars[i].x;
      path.ay = stars[i].y;
      path.bx = stars[j].x;
      path.by = stars[j].y;
    }
  }
}

export class Sim {
  constructor(map, sideTypes, opts = {}) {
    this.map = map;
    this.sideTypes = sideTypes.slice();
    this.nSides = sideTypes.length;
    this.stars = map.stars.map((s) => ({
      id: s.id,
      x: s.x,
      y: s.y,
      r: s.r,
      cap: s.cap,
      prod: s.prod,
      owner: s.owner,
      units: s.units,
      frac: 0,
      phase: s.phase ?? 0,
      tilt: s.tilt ?? 0,
    }));
    this.paths = buildPaths(this.stars);
    cachePathEndpoints(this.paths, this.stars);
    this.flights = [];
    this.nextFlightId = 1;
    this.time = 0;
    this.tick = 0;
    this.totalOrders = 0;
    this.events = opts.events ? [] : null;
    this.maxSeconds = opts.maxSeconds ?? MAX_MATCH_SECONDS;
    this.sides = sideTypes.map((type, index) => ({
      index,
      name: SIDE_NAMES[index],
      type,
      alive: true,
      orders: 0,
      unitsSent: 0,
      eliminatedAt: null,
    }));
    this.over = false;
    this.winner = -1;
    this.reason = '';
    this._aliveCache = -1;
    this._seed = opts.seed ?? map.seed ?? 'sim';
    this.runtimeSeed = hashSeed(`${this._seed}:${map.id}:${sideTypes.join('|')}`);
  }

  emit(ev) {
    if (this.events) this.events.push(ev);
  }

  aliveSides() {
    const alive = new Set();
    for (const s of this.stars) if (s.owner >= 0) alive.add(s.owner);
    for (const f of this.flights) if (f.count > 0) alive.add(f.side);
    return alive;
  }

  order(side, fromId, toId, amount) {
    if (this.over) return null;
    if (side < 0 || side >= this.nSides) return null;
    if (!Number.isInteger(fromId) || !Number.isInteger(toId) || fromId === toId) return null;
    const from = this.stars[fromId];
    const to = this.stars[toId];
    if (!from || !to) return null;
    if (from.owner !== side || from.units <= 0) return null;
    let amt = amount == null ? from.units : Math.floor(amount);
    if (!Number.isFinite(amt) || amt < 1) return null;
    if (amt > from.units) amt = from.units;
    if (amt <= 0) return null;

    const link = this.paths[fromId][toId];
    const path = link.path;
    from.units -= amt;
    const flight = {
      id: this.nextFlightId++,
      side,
      from: fromId,
      to: toId,
      pair: path,
      pairKey: path.key,
      forward: link.forward,
      count: amt,
      startCount: amt,
      lost: 0,
      u: 0,
      rate: UNIT_SPEED / path.length,
      length: path.length,
      age: 0,
    };
    this.flights.push(flight);
    const sd = this.sides[side];
    sd.orders++;
    sd.unitsSent += amt;
    this.totalOrders++;
    this.emit({ type: 'launch', side, from: fromId, to: toId, count: amt, flightId: flight.id });
    return flight;
  }

  produce(dt) {
    for (const s of this.stars) {
      if (s.owner < 0) continue;
      if (s.units >= s.cap) {
        s.frac = 0;
        continue;
      }
      s.frac += s.prod * dt;
      if (s.frac >= 1) {
        const gain = Math.floor(s.frac);
        s.frac -= gain;
        s.units += gain;
        if (s.units > s.cap) {
          s.frac = 0;
        }
      }
    }
  }

  moveFlights(dt) {
    for (const f of this.flights) {
      f.u += f.rate * dt;
      f.age += dt;
    }
  }

  collide() {
    const byPair = new Map();
    for (const f of this.flights) {
      if (f.count <= 0) continue;
      let arr = byPair.get(f.pairKey);
      if (!arr) {
        arr = [];
        byPair.set(f.pairKey, arr);
      }
      arr.push(f);
    }
    for (const arr of byPair.values()) {
      if (arr.length < 2) continue;
      for (let i = 0; i < arr.length; i++) {
        const A = arr[i];
        if (A.count <= 0) continue;
        for (let j = i + 1; j < arr.length; j++) {
          const B = arr[j];
          if (B.count <= 0 || A.count <= 0) continue;
          if (A.side === B.side || A.forward === B.forward) continue;
          const qa = A.forward ? A.u : 1 - A.u;
          const qb = B.forward ? B.u : 1 - B.u;
          const gap = Math.abs(qa - qb) * A.pair.length;
          const touch = 0.9 * (swarmRadius(A.count) + swarmRadius(B.count));
          if (gap > touch) continue;
          const m = Math.min(A.count, B.count);
          let k = Math.ceil(DT * (20 + m));
          if (k < 1) k = 1;
          if (k > m) k = m;
          A.count -= k;
          B.count -= k;
          A.lost += k;
          B.lost += k;
          if (this.events) {
            const q = (qa + qb) / 2;
            const clampQ = Math.max(0, Math.min(1, q));
            const p = A.pair;
            const mt = 1 - clampQ;
            const x = mt * mt * p.ax + 2 * mt * clampQ * p.cx + clampQ * clampQ * p.bx;
            const y = mt * mt * p.ay + 2 * mt * clampQ * p.cy + clampQ * clampQ * p.by;
            this.emit({ type: 'battle', x, y, a: A.side, b: B.side, count: k, pairKey: A.pairKey });
          }
        }
      }
    }
    if (this.flights.some((f) => f.count <= 0)) {
      this.flights = this.flights.filter((f) => f.count > 0);
    }
  }

  resolveArrivals() {
    const buckets = new Map();
    let any = false;
    for (const f of this.flights) {
      if (f.u >= 1) {
        any = true;
        let arr = buckets.get(f.to);
        if (!arr) {
          arr = [];
          buckets.set(f.to, arr);
        }
        arr.push(f);
      }
    }
    if (!any) return;
    this.flights = this.flights.filter((f) => f.u < 1);
    for (const [starId, flights] of buckets) {
      this.resolveStar(this.stars[starId], flights);
    }
  }

  resolveStar(star, flights) {
    const oldOwner = star.owner;
    const groups = new Map();
    groups.set(oldOwner >= 0 ? oldOwner : -1, star.units);
    for (const f of flights) {
      groups.set(f.side, (groups.get(f.side) || 0) + f.count);
      this.emit({ type: 'arrive', star: star.id, x: star.x, y: star.y, side: f.side, count: f.count, from: f.from });
    }
    const total = [...groups.values()].reduce((a, b) => a + b, 0);
    let maxColor = -2;
    let max = -1;
    let nPositive = 0;
    for (const [color, count] of groups) {
      if (count > max) {
        max = count;
        maxColor = color;
      }
      if (count > 0) nPositive++;
    }
    let rest = total - max;
    let survivorColor;
    let survivors;
    if (nPositive <= 1) {
      survivorColor = maxColor;
      survivors = max;
      rest = 0;
    } else if (max > rest) {
      survivorColor = maxColor;
      survivors = max - rest;
    } else {
      survivorColor = null;
      survivors = 0;
    }

    if (survivorColor === null) {
      // Mutual annihilation: an incumbent that was not outnumbered keeps the bare star.
      const incumbent = oldOwner >= 0 ? groups.get(oldOwner) || 0 : -1;
      let maxOther = 0;
      for (const [color, count] of groups) {
        if (color !== oldOwner && count > maxOther) maxOther = count;
      }
      if (oldOwner >= 0 && incumbent >= maxOther) {
        star.units = 0;
      } else {
        star.owner = -1;
        star.units = 0;
        star.frac = 0;
        if (oldOwner >= 0) this.emit({ type: 'neutralized', star: star.id, old: oldOwner });
      }
      this.emit({ type: 'clash', star: star.id, held: star.owner === oldOwner });
      return;
    }

    if (survivorColor === oldOwner) {
      star.units = survivors;
      if (oldOwner < 0) star.units = Math.min(star.units, 9999);
      this.emit({ type: 'hold', star: star.id, side: survivorColor, units: survivors, attacked: flights.some((f) => f.side !== oldOwner) });
      return;
    }

    if (survivorColor === -1) {
      star.owner = -1;
      star.units = survivors;
      star.frac = 0;
    } else {
      star.owner = survivorColor;
      star.units = survivors;
      star.frac = 0;
      this.emit({ type: 'capture', star: star.id, x: star.x, y: star.y, from: oldOwner, to: survivorColor, count: survivors });
    }
  }

  checkEnd() {
    const alive = this.aliveSides();
    for (const sd of this.sides) {
      if (sd.alive && !alive.has(sd.index)) {
        sd.alive = false;
        sd.eliminatedAt = this.time;
        this.emit({ type: 'eliminate', side: sd.index });
      }
    }
    if (alive.size <= 1) {
      if (alive.size === 1) {
        this.finish([...alive][0], 'last-colour');
      } else {
        this.finish(this.scoreLeader(), 'annihilation');
      }
      return;
    }
    if (this.time >= this.maxSeconds) {
      this.finish(this.scoreLeader(), 'time');
    }
  }

  score(side) {
    let score = 0;
    for (const s of this.stars) if (s.owner === side) score += 1000 + s.units;
    for (const f of this.flights) if (f.side === side) score += f.count;
    return score;
  }

  scoreLeader() {
    let best = 0;
    let bestScore = -1;
    for (const sd of this.sides) {
      const sc = this.score(sd.index);
      if (sc > bestScore) {
        bestScore = sc;
        best = sd.index;
      }
    }
    return best;
  }

  finish(winner, reason) {
    if (this.over) return;
    this.over = true;
    this.winner = winner;
    this.reason = reason;
    this.emit({ type: 'end', winner, reason, seconds: this.time, orders: this.totalOrders });
  }

  step(dt = DT) {
    if (this.over) return;
    this.produce(dt);
    this.moveFlights(dt);
    this.collide();
    this.resolveArrivals();
    this.time += dt;
    this.tick++;
    this.checkEnd();
  }

  // Public snapshot helper for AI and renderer
  incomingTo(starId) {
    const out = [];
    for (const f of this.flights) {
      if (f.to === starId) {
        out.push({
          flight: f,
          side: f.side,
          count: f.count,
          eta: Math.max(0, (1 - f.u) / f.rate),
          from: f.from,
        });
      }
    }
    return out;
  }
}

export function makeSim(map, sideTypes, opts) {
  return new Sim(map, sideTypes, opts);
}
