// A player that only uses what a person has: it sees about eight beats ahead, changes its
// mind ten times a second, and can do nothing except move the pointer. The marble then
// obeys the same speed and acceleration limits it obeys under a thumb.
import { DT } from './constants.js';
import { Sim } from './sim.js';
import { constraintsFor, reach, gx, gi, GN, GSTEP } from './verify.js';
import { tileX, isSolid } from './shapes.js';

const SEE = 7.2; // beats ahead at which obstacles have risen into view
const EVERY = 0.08; // seconds between decisions

export class Bot {
  constructor(sim, opts = {}) {
    this.sim = sim;
    this.target = 0;
    this.timer = 0;
    this.cache = new WeakMap();
    this.style = opts.style || 0; // >0: chase beads and perfect landings harder
  }

  // constraint list for one stretch of world, plus how comfortable each position is
  listFor(section, margin) {
    let c = this.cache.get(section);
    if (c && c.margin === margin) return c.list;
    const w = this.sim.world;
    const rows = w.rows.filter((r) => r.section === section);
    const hazards = w.hazards.filter((h) => h.section === section);
    const list = constraintsFor(rows, hazards, margin);
    for (const item of list) {
      item.cost = comfort(item, w, this.style);
      // the flight that follows this moment happens on this stretch's tempo and floor
      item.beatSec = section.beatSec;
      item.grip = section.ice ? 0.55 : 1;
    }
    this.cache.set(section, { margin, list });
    return list;
  }

  upcoming(margin) {
    const sim = this.sim;
    const out = [];
    const secs = sim.world.sections;
    for (let s = sim.section.index; s < secs.length && secs[s].b0 < sim.b + SEE; s++) {
      for (const item of this.listFor(secs[s], margin)) {
        if (item.leave > sim.b + 1e-6 && item.t <= sim.b + SEE) out.push(item);
      }
    }
    return out;
  }

  think() {
    const sim = this.sim;
    const wind = sim.world.windAt(sim.b);
    let pick = this.plan(0.11);
    if (pick === null) pick = this.plan(0);
    if (pick !== null) this.target = pick;
    return this.target - wind;
  }

  plan(margin) {
    const sim = this.sim;
    const list = this.upcoming(margin);
    if (!list.length) return null;
    const sec = sim.section;
    const beatSec = sec.beatSec;
    const grip = sec.ice ? 0.55 : 1;
    const n = list.length;
    const V = new Array(n);
    for (let j = n - 1; j >= 0; j--) {
      const { mask, cost } = list[j];
      const v = new Float64Array(GN).fill(Infinity);
      const next = V[j + 1];
      const ds = next ? Math.max(0, (list[j + 1].enter - Math.max(list[j].leave, sim.b)) * list[j].beatSec) : 0;
      const k = next ? Math.max(0, Math.floor(reach(ds, list[j].grip) / GSTEP)) : 0;
      for (let i = 0; i < GN; i++) {
        if (!mask[i]) continue;
        let best = 0;
        if (next) {
          best = Infinity;
          const lo = Math.max(0, i - k);
          const hi = Math.min(GN - 1, i + k);
          for (let q = lo; q <= hi; q++) {
            const d = (q - i) * GSTEP;
            const c = next[q] + (d * d * 0.12) / (ds + 0.1);
            if (c < best) best = c;
          }
        }
        v[i] = best + cost[i];
      }
      if (!list[j].row && list[j].leave > list[j].enter) {
        const s = Math.floor(reach((list[j].leave - Math.max(list[j].enter, sim.b)) * list[j].beatSec, list[j].grip) / GSTEP);
        const src = Float64Array.from(v);
        for (let i = 0; i < GN; i++) {
          if (!mask[i]) continue;
          for (const dir of [-1, 1]) {
            for (let d = 1; d <= s; d++) {
              const q = i + dir * d;
              if (q < 0 || q >= GN || !mask[q]) break;
              const c = src[q] + cost[i] * 0.5;
              if (c < v[i]) v[i] = c;
            }
          }
        }
      }
      V[j] = v;
    }
    // where can we actually be at the first moment, given how we are already moving?
    // already inside a hazard's window: anywhere we can slide to before it shuts, and stay safe
    const due = sim.b < list[0].enter ? list[0].enter : list[0].leave;
    const ds0 = Math.max(0, (due - sim.b) * beatSec);
    const from = sim.x + sim.vx * 0.035;
    const r = reach(ds0, grip) + 0.08;
    // Once a window is open there is no jumping across what is in it: only the clear stretch
    // we are standing in (or right beside) is on offer.
    let lowest = 0;
    let highest = GN - 1;
    if (sim.b >= list[0].enter) {
      const mask = list[0].mask;
      let at = gi(sim.x);
      for (let d = 1; !mask[at] && d <= 4; d++) {
        const c = gi(sim.x);
        if (mask[c - d]) at = c - d;
        else if (mask[c + d]) at = c + d;
      }
      if (!mask[at]) return sim.x;
      lowest = highest = at;
      while (mask[lowest - 1]) lowest--;
      while (mask[highest + 1]) highest++;
    }
    let best = Infinity;
    let pick = null;
    for (let i = lowest; i <= highest; i++) {
      const x = gx(i);
      if (V[0][i] === Infinity) continue;
      const d = x - from;
      const over = Math.max(0, Math.abs(d) - r);
      const c = V[0][i] + (d * d * 0.12) / (ds0 + 0.1) + over * 60;
      if (c < best) {
        best = c;
        pick = x;
      }
    }
    this.moment = list[0];
    // a person is not dead centre every time: wander a little where there is room to
    const first = list[0];
    if (this.style && pick !== null && first.row && first.leave === first.t) {
      const off = 0.3 * Math.sin(first.t * 2.17) * Math.max(0, Math.sin(first.t * 0.61));
      if (first.mask[gi(pick + off * 1.5)] && first.mask[gi(pick + off)]) return pick + off;
    }
    return pick;
  }

  // pointer position for the next simulation step
  input() {
    this.timer -= DT;
    // like anyone tapping along, move off the instant the last moment has passed
    const passed = this.moment && this.sim.b >= this.moment.leave;
    if (this.timer <= 0 || passed) {
      this.moment = null;
      this.timer = EVERY;
      this.out = this.think();
    }
    return this.out;
  }
}

function comfort(item, world, style) {
  const { mask, row, t } = item;
  const cost = new Float64Array(GN);
  // distance (in cells) from the nearest unsafe position: stay away from edges
  const dist = new Float64Array(GN);
  let last = -1;
  for (let i = 0; i < GN; i++) {
    if (!mask[i]) last = i;
    dist[i] = i - last;
  }
  last = GN;
  for (let i = GN - 1; i >= 0; i--) {
    if (!mask[i]) last = i;
    dist[i] = Math.min(dist[i], last - i);
  }
  // the film's player shaves every other obstacle, for the thrill of it
  const daring = style && !row && Math.floor(t / 4) % 2 === 0;
  const want = row ? 9 : daring ? 2 : 7;
  for (let i = 0; i < GN; i++) {
    const short = Math.max(0, want - dist[i]) / want;
    cost[i] = short * short * 2.2;
    // close to the edge of what is clear, but not on it
    if (daring) cost[i] += Math.min(4, Math.max(0, dist[i] - 3) * 0.4);
  }
  if (row) {
    const centres = row.tiles.filter((c) => isSolid(c) && c.kind !== 'plank').map((c) => tileX(c, t));
    const beads = world.beads.filter((b) => !b.taken && Math.abs(b.t - t) < 1e-6);
    for (let i = 0; i < GN; i++) {
      const x = gx(i);
      if (centres.length) {
        let d = 9;
        for (const c of centres) d = Math.min(d, Math.abs(x - c));
        cost[i] += Math.min(1, d) * (0.3 + style * 0.5);
      } else cost[i] += Math.abs(x - row.golden) * 0.02;
      for (const b of beads) if (Math.abs(x - b.x) < 0.36) cost[i] -= 0.45 + style * 0.5;
    }
  }
  return cost;
}

export function solve(seed, bounces = 300) {
  const sim = new Sim(seed);
  const bot = new Bot(sim);
  const limit = Math.ceil(bounces * 2 / DT) + 20000;
  for (let i = 0; i < limit && sim.alive && sim.landings < bounces; i++) {
    sim.step(bot.input());
    sim.events.length = 0;
  }
  return {
    survived: sim.alive && sim.landings >= bounces,
    bounces: sim.landings,
    reason: sim.alive ? (sim.landings >= bounces ? 'completed' : 'timeout') : sim.reason,
  };
}
