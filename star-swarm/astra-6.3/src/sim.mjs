import { generate, dice } from './maps.mjs';
import { Pilot } from './pilot.mjs';
export const HZ = 30;
export const SPEED = 144;
const yieldRate = [0, 7, 11, 16];
class Star {
  constructor([x, y, k, n, side = -1], i, game) {
    this.i = i;
    this.x = x;
    this.y = y;
    this.k = k;
    this.owner = side;
    this.r = [0, 16, 22, 29][k];
    this.rate = yieldRate[k];
    this.capacity = 120 * this.rate;
    this.growth = 0;
    this.stable = side;
    this.captured = null;
    this.units = [];
    for (let j = 0; j < n; j++) this.units.push(++game.serial);
  }
  get n() {
    return this.units.length;
  }
}
export const trainLength = (n) => 0.6 + Math.min(3.2, n / 148);
// Slots form an unbroken procession. The only removals on a lane are
// from the front, so we can resolve its next contacts arithmetically.
export function progress(f, j, time) {
  return (time - f.start - f.gap * j) / f.travel;
}
export class Match {
  constructor(map, players, seed = 1, emit = null) {
    this.map = map;
    this.players = players;
    this.tick = 0;
    this.serial = 0;
    this.emit = emit;
    this.orders = 0;
    this.winner = null;
    this.stars = map.nodes.map((n, i) => new Star(n, i, this));
    this.fleets = [];
    this.encounters = [];
    this.totals = players.map(() => 0);
    this.income = players.map(() => 0);
    this.history = [];
    this.pilots = players.map((name, i) =>
      name === 'you' ? null : new Pilot(i, name, dice(seed + '/' + i))
    );
    this.distance = this.stars.map((a) =>
      this.stars.map((b) => Math.hypot((b.x - a.x) / (map.squash || 1), b.y - a.y) / SPEED)
    );
    this.captures = players.map(() => 0);
    this.tally();
  }
  get time() {
    return this.tick / HZ;
  }
  tally() {
    this.totals.fill(0);
    this.income.fill(0);
    let alive = 0;
    for (const s of this.stars) {
      if (s.owner < 0) continue;
      alive |= 1 << s.owner;
      this.totals[s.owner] += s.n;
      this.income[s.owner] += s.rate;
    }
    for (const f of this.fleets) {
      alive |= 1 << f.side;
      this.totals[f.side] += f.end - f.head;
    }
    if (!(alive & (alive - 1))) this.winner = alive === 0 ? -1 : 31 - Math.clz32(alive);
    if (this.tick % HZ === 0 || this.winner !== null) this.history.push(this.totals.slice());
  }
  send(side, from, to, count) {
    if (
      this.winner !== null ||
      !from ||
      !to ||
      from === to ||
      side !== from.owner ||
      side < 0 ||
      count <= 0 ||
      count > from.n ||
      !Number.isInteger(count)
    )
      return false;
    const start = this.time + 0.12,
      travel = this.distance[from.i][to.i];
    const gap = trainLength(count) / count;
    const f = {
      id: ++this.orders,
      side,
      from,
      to,
      units: from.units.splice(from.n - count),
      head: 0,
      end: count,
      start,
      travel,
      gap,
      arrival: start + travel,
    };
    for (const other of this.fleets) {
      if (other.from === to && other.to === from && other.side !== side) this.encounters.push([other, f]);
    }
    this.fleets.push(f);
    if (this.emit) this.emit('send', f);
    return true;
  }
  arrivals(time) {
    // Interleave simultaneous arrivals by the exact contact time.
    for (;;) {
      let next = Infinity,
        first = null;
      for (const f of this.fleets) {
        const arrival = f.arrival + f.gap * f.head;
        if (f.head < f.end && arrival <= time && arrival < next) {
          first = f;
          next = arrival;
        }
      }
      if (!first) break;
      const f = first,
        s = f.to;
      const id = f.units[f.head++];
      if (s.owner === f.side) {
        s.units.push(id);
        if (this.emit) this.emit('join', f, id);
      } else if (s.n) {
        const lost = s.units.pop();
        if (this.emit) this.emit('hit', f, id, lost);
      } else {
        s.owner = f.side;
        s.growth = 0;
        s.units.push(id);
        s.captured = f;
        s.hold = this.tick + 7;
        if (this.emit) this.emit('join', f, id);
      }
    }
    for (let i = this.fleets.length - 1; i >= 0; i--) {
      if (this.fleets[i].head >= this.fleets[i].end) this.fleets.splice(i, 1);
    }
  }
  step() {
    if (this.winner !== null) return;
    this.tick++;
    const time = this.time;
    for (const s of this.stars) {
      if (s.owner >= 0 && s.n < s.capacity) {
        s.growth += s.rate;
        if (s.growth >= HZ) {
          s.growth -= HZ;
          const id = ++this.serial;
          s.units.push(id);
          if (this.emit) this.emit('birth', s, id);
        }
      }
    }
    for (let i = this.encounters.length - 1; i >= 0; i--) {
      const [a, b] = this.encounters[i];
      while (a.head < a.end && b.head < b.end && progress(a, a.head, time) + progress(b, b.head, time) >= 1) {
        if (this.emit) this.emit('cross', a, b);
        a.head++;
        b.head++;
      }
      if (a.head === a.end || b.head === b.end) this.encounters.splice(i, 1);
    }
    this.arrivals(time);
    this.tally();
    // Control is immediate, but report only captures that survive the clash.
    for (const s of this.stars)
      if (s.captured && (this.tick >= s.hold || this.winner !== null)) {
        if (s.stable !== s.owner) {
          this.captures[s.owner]++;
          if (this.emit) this.emit('capture', s.captured);
        }
        s.stable = s.owner;
        s.captured = null;
      }
    if (this.winner !== null) return;
    for (const p of this.pilots) if (p && p.next <= time) p.think(this);
  }
}

export function play(seed, sides) {
  if (
    !Array.isArray(sides) ||
    sides.length < 2 ||
    sides.length > 6 ||
    sides.some((s) => !['easy', 'medium', 'hard', 'random'].includes(s))
  )
    throw Error('Expected two to six computer players');
  const game = new Match(generate(seed, sides.length), sides, seed);
  while (game.winner === null) game.step();
  return { winner: game.winner, seconds: game.time, orders: game.orders };
}
