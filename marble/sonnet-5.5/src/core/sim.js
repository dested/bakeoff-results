// The marble. Fixed time step, no randomness, no rendering: the game and solve() run this.
import { BEAT_Z, R, XMAX, VMAX, AMAX, KP, DT, GRACE, hopHeight } from './constants.js';
import { clamp, tileUnder, tileX, hazardClearance, hazardHalfBeats } from './shapes.js';
import { World } from './gen.js';

export const START_BEAT = -0.75;

export class Sim {
  constructor(seed, world) {
    this.world = world || new World(seed);
    this.b = START_BEAT;
    this.x = 0;
    this.vx = 0;
    this.next = 0; // index of the row we are flying towards
    this.from = START_BEAT;
    this.fromLen = -START_BEAT;
    this.alive = true;
    this.reason = null;
    this.landings = 0;
    this.combo = 0;
    this.bonus = 0;
    this.beadStreak = 0;
    this.events = [];
    this.hazardFrom = 0;
    this.beadFrom = 0;
    this.near = new Map(); // hazard -> closest clearance seen
    this.death = null;
  }

  get score() {
    return this.landings + this.bonus;
  }

  get section() {
    return this.world.sectionAt(Math.max(0, this.b));
  }

  get beatSec() {
    return this.section.beatSec;
  }

  // height of the marble's underside above the block tops
  height(b = this.b) {
    const row = this.world.rows[this.next];
    const span = row.t - this.from;
    const u = clamp((b - this.from) / span, 0, 1);
    if (this.next === 0) return hopHeight(1) * 1.6 * (1 - u * u);
    return hopHeight(this.fromLen) * 4 * u * (1 - u);
  }

  die(reason, extra) {
    this.alive = false;
    this.reason = reason;
    this.death = { reason, b: this.b, x: this.x, vx: this.vx, y: this.height(), ...extra };
    this.events.push({ type: 'die', ...this.death });
  }

  step(input) {
    if (!this.alive) return;
    const world = this.world;
    const sec = this.section;
    const grip = sec.ice ? 0.55 : 1;
    const wind = world.windAt(this.b);
    const target = clamp(input + wind, -XMAX, XMAX);
    const e = target - this.x;
    const want = Math.sign(e) * Math.min(VMAX * grip, KP * Math.abs(e), Math.sqrt(2 * AMAX * grip * 0.85 * Math.abs(e)));
    const lim = AMAX * grip * DT;
    this.vx += clamp(want - this.vx, -lim, lim);
    this.x += this.vx * DT;

    const prevB = this.b;
    const b = prevB + DT / sec.beatSec;
    this.b = b;
    world.ensure(b);

    // hazards close to the marble's z
    const hz = world.hazards;
    while (this.hazardFrom < hz.length && hz[this.hazardFrom].t < b - 1) this.hazardFrom++;
    for (let i = this.hazardFrom; i < hz.length && hz[i].t < b + 1; i++) {
      const h = hz[i];
      const zh = hazardHalfBeats(h);
      if (b < h.t - zh) continue;
      if (b <= h.t + zh) {
        const c = hazardClearance(h, b, this.x);
        if (c < 0) {
          this.die(h.type, { hazard: h });
          return;
        }
        const best = this.near.get(h);
        if (best === undefined || c < best) this.near.set(h, c);
      } else if (this.near.has(h)) {
        const c = this.near.get(h);
        this.near.delete(h);
        if (c < 0.32) {
          this.bonus += 1;
          this.events.push({ type: 'near', hazard: h, x: this.x, b });
        } else this.events.push({ type: 'pass', hazard: h, x: this.x, b });
      }
    }

    // beads
    const beads = world.beads;
    while (this.beadFrom < beads.length && beads[this.beadFrom].t < b - 0.5) this.beadFrom++;
    for (let i = this.beadFrom; i < beads.length && beads[i].t < b + 1; i++) {
      const bead = beads[i];
      if (!bead.taken && bead.t <= b && bead.t > prevB && Math.abs(this.x - bead.x) < R + 0.24) {
        bead.taken = true;
        this.bonus += 2;
        this.beadStreak++;
        this.events.push({ type: 'bead', bead, streak: this.beadStreak });
      }
    }

    // touchdown
    const row = world.rows[this.next];
    if (b >= row.t) {
      const xl = this.x - this.vx * (b - row.t) * sec.beatSec;
      const tile = tileUnder(row, xl);
      if (!tile) {
        this.b = row.t;
        this.x = xl;
        this.die('gap', { row });
        return;
      }
      if (tile.kind === 'cracked') {
        this.b = row.t;
        this.x = xl;
        this.die('cracked', { row, tile });
        return;
      }
      const off = xl - tileX(tile, row.t);
      const perfect = tile.kind !== 'plank' && Math.abs(off) < Math.min(0.2, tile.w * 0.14);
      const edge = tile.w / 2 - Math.abs(off) < 0.14 - GRACE * 0.5;
      this.combo = perfect ? this.combo + 1 : tile.kind === 'plank' ? this.combo : 0;
      if (perfect) this.bonus += Math.min(5, this.combo);
      this.landings++;
      this.from = row.t;
      this.fromLen = row.len;
      this.next++;
      this.events.push({ type: 'land', row, tile, off, perfect, edge, combo: this.combo, x: xl, z: row.t * BEAT_Z });
      if (row.len >= 2) this.events.push({ type: 'launch', row, x: xl });
    }
  }
}
