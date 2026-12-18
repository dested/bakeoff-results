import { AI_PACE } from './constants.js';
import { RNG, hashSeed } from './rng.js';
import { PlannerAI, planParams, dist } from './planner.js';

export { dist };

class BaseAI {
  constructor(side, type, seed) {
    this.side = side;
    this.type = type;
    this.pace = AI_PACE[type];
    this.rng = new RNG(hashSeed(`${seed}:ai:${side}:${type}`));
    this.nextAt = this.pace.delay * this.rng.range(0.5, 1.15);
    this.lastOrder = -999;
  }
  scheduleGap() {
    return this.rng.range(this.pace.min, this.pace.max);
  }
  issue(sim, from, to, amount) {
    const f = sim.order(this.side, from, to, amount);
    if (f) {
      this.lastOrder = sim.time;
      this.nextAt = sim.time + this.scheduleGap();
    }
    return f;
  }
  idle(wait = 0.12) {
    this.nextAt = this.nextAt + wait;
  }
  update(sim) {
    if (sim.over) return;
    if (sim.time < this.nextAt) return;
    this.act(sim);
  }
  act() {}
}

// ---------------------------------------------------------------------------
// Random: legal orders, chosen without judgement, at the hard pace.
// ---------------------------------------------------------------------------
export class RandomAI extends BaseAI {
  constructor(side, seed) {
    super(side, 'random', seed);
  }
  act(sim) {
    const mine = sim.stars.filter((s) => s.owner === this.side && s.units > 0);
    if (!mine.length) {
      this.idle(0.2);
      return;
    }
    const from = this.rng.pick(mine);
    const targets = sim.stars.filter((s) => s.id !== from.id);
    const to = this.rng.pick(targets);
    const roll = this.rng.float();
    let amount;
    if (roll < 0.26) amount = from.units;
    else amount = Math.max(1, Math.floor(from.units * this.rng.range(0.15, 0.85)));
    const f = this.issue(sim, from.id, to.id, amount);
    if (!f) this.idle(0.08);
  }
}

// ---------------------------------------------------------------------------
// Easy: greedy, near-sighted, slow. It sends the biggest pile it has at the
// cheapest nearby star, ignores defence, and frequently misjudges the cost.
// ---------------------------------------------------------------------------
export class EasyAI extends BaseAI {
  constructor(side, seed) {
    super(side, 'easy', seed);
  }
  act(sim) {
    const mine = sim.stars.filter((s) => s.owner === this.side && s.units > 5);
    if (!mine.length) {
      this.idle(0.45);
      return;
    }
    // Mostly the biggest pile, sometimes a random one.
    const from = this.rng.chance(0.78)
      ? mine.reduce((a, b) => (b.units > a.units ? b : a))
      : this.rng.pick(mine);
    const targets = sim.stars.filter((s) => s.id !== from.id && s.owner !== this.side);
    if (!targets.length) {
      this.idle(0.45);
      return;
    }
    const enemies = sim.stars.filter((s) => s.owner >= 0 && s.owner !== this.side);
    let best = null;
    let bestScore = -Infinity;
    for (const t of targets) {
      // Easy mostly ignores enemy-held stars until it has a big pile.
      if (t.owner >= 0 && from.units < 46 + enemies.length * 8 && !this.rng.chance(0.12)) continue;
      const d = sim.paths[from.id][t.id].path.length;
      const cost = t.units + 1;
      let score = -d * 0.02 - cost * 0.85 + this.rng.range(0, 16);
      if (t.owner >= 0) score -= 5;
      if (score > bestScore) {
        bestScore = score;
        best = { t, cost };
      }
    }
    if (!best || this.rng.chance(0.16)) {
      this.idle(0.4);
      return;
    }
    // Sometimes miscounts the required force; otherwise adds a random cushion.
    if (this.rng.chance(0.14)) {
      const amount = Math.max(1, Math.floor(from.units * this.rng.range(0.35, 0.8)));
      this.issue(sim, from.id, best.t.id, amount);
      return;
    }
    const amount = Math.min(from.units, best.cost + 1 + this.rng.int(0, 6));
    this.issue(sim, from.id, best.t.id, amount);
  }
}

class DemeanedPlanner extends PlannerAI {
  constructor(side, type, seed, params) {
    super(side, type, seed, params);
    this.pace = AI_PACE[type];
    this.rng = new RNG(hashSeed(`${seed}:ai:${side}:${type}`));
    this.nextAt = this.pace.delay * this.rng.range(0.5, 1.15);
    this.lastOrder = -999;
  }
  scheduleGap() {
    return this.rng.range(this.pace.min, this.pace.max);
  }
  idle(wait = 0.12) {
    this.nextAt = this.nextAt + wait;
  }
  update(sim) {
    if (sim.over) return;
    if (sim.time < this.nextAt) return;
    this.act(sim);
  }
}

export class MediumAI extends DemeanedPlanner {
  constructor(side, seed) {
    super(side, 'medium', seed, planParams('medium'));
  }
}

export class HardAI extends DemeanedPlanner {
  constructor(side, seed) {
    super(side, 'hard', seed, planParams('hard'));
  }
}

export function createAI(side, type, seed) {
  switch (type) {
    case 'easy':
      return new EasyAI(side, seed);
    case 'medium':
      return new MediumAI(side, seed);
    case 'hard':
      return new HardAI(side, seed);
    case 'random':
      return new RandomAI(side, seed);
    default:
      return new MediumAI(side, seed);
  }
}

export function createAIs(sideTypes, seed) {
  return sideTypes.map((t, i) => createAI(i, t, seed));
}
