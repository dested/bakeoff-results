// The endless world. A "director" decides what the next stretch is about (place, tension,
// mechanic, set piece); pattern builders lay it out; verify.js refuses anything unfair.
import { hash, makeRng } from './rng.js';
import { clamp, tileX, swingX, hazardClearance } from './shapes.js';
import { constraintsFor, viability, countOf, connects, gi, GN } from './verify.js';

export const PLACES = [
  'nursery', 'music', 'garden', 'trains', 'clockwork', 'bath', 'kites', 'snow', 'castle', 'midnight',
];

const TIERS = [['music', 'garden'], ['trains', 'clockwork', 'bath'], ['kites', 'snow', 'castle', 'midnight']];

// "layout+overlay". Layouts decide where you can land; overlays put things in the way.
const RULES = {
  nursery: { teach: ['stroll'], mid: ['drums'], peak: ['fork', 'slalom'] },
  music: { teach: ['keys'], mid: ['drums'], peak: ['halfrun', 'drums'] },
  garden: { teach: ['movers'], mid: ['planks+skittles', 'fork'], peak: ['movers', 'planks+skittles'] },
  trains: { teach: ['planks+trains'], mid: ['drawers'], peak: ['slalom+trains', 'drawers+trains'] },
  clockwork: { teach: ['planks+hammers'], mid: ['movers', 'checker'], peak: ['slalom+hammers', 'movers+hammers'] },
  bath: { teach: ['planks+rollers'], mid: ['movers'], peak: ['planks+rollers', 'drawers'] },
  kites: { mod: 'wind', teach: ['stroll'], mid: ['planks+gates'], peak: ['slalom+gates', 'drums'] },
  snow: { mod: 'ice', teach: ['stroll'], mid: ['slalom'], peak: ['planks+rollers', 'fork'] },
  castle: { teach: ['planks+gates'], mid: ['planks+skittles'], peak: ['fork+gates', 'slalom+hammers'] },
  midnight: { teach: ['fork'], mid: ['checker'], peak: ['checker', 'halfrun', 'drawers+gates'] },
};

const REMIX_LAYOUTS = ['stroll', 'slalom', 'fork', 'checker', 'keys', 'movers', 'drawers', 'drums', 'halfrun', 'planks'];
const SETS = ['glissando', 'chase', 'pendulums', 'parade', 'tunnel'];

export function placeOfVisit(seed, visit) {
  const loop = Math.floor(visit / PLACES.length);
  const i = visit % PLACES.length;
  const rng = makeRng(hash(seed, 77, loop));
  let order;
  if (loop === 0) order = ['nursery', ...TIERS.flatMap((t) => rng.shuffle(t))];
  else {
    order = rng.shuffle(PLACES);
    const prevLast = placeOfVisit(seed, loop * PLACES.length - 1);
    if (order[0] === prevLast) order.push(order.shift());
  }
  return order[i];
}

const bpmOfVisit = (v) => Math.min(132, 108 + v * 2.5);
const difficultyAt = (beat) => 1 - Math.exp(-beat / 270);
const clampG = (x) => clamp(x, -2.35, 2.35);

function phasesOf(visit) {
  if (visit === 0) {
    return [['intro', 8], ['teach', 8], ['mid', 8], ['peak', 12], ['rest', 4]];
  }
  const setVisit = visit === 1 || visit === 3 || visit === 5 || visit === 7 || (visit >= 9 && visit % 2 === 1);
  if (setVisit) return [['teach', 8], ['set', 16], ['peak', 8], ['rest', 4]];
  return [['teach', 8], ['mid', 8], ['peak', 12], ['rest', 4]];
}

function setOfVisit(visit) {
  const n = Math.floor((visit - 1) / 2);
  return SETS[n % SETS.length];
}

// ---------------------------------------------------------------------------------------------
// Layouts. Each fills ctx.beats beats with rows.

function tile(x, w, kind = 'wood', extra) {
  return { x, w, kind, hue: 0, ...extra };
}

const LAYOUTS = {
  intro(ctx) {
    // Held runway, and the first few bounces, are as wide as the marble can reach: the first
    // wild swing of a mouse costs nothing. Then it narrows and starts to wander.
    const held = ctx.holdRunway;
    for (let i = 0; i < ctx.beats; i++) {
      const open = held || (ctx.section.index === 0 && i < 4);
      const x = open || i < 4 ? 0 : clampG(ctx.g + (i % 2 ? 0.55 : -0.3));
      // brass beads to reach for: the first reward for steering
      if (i >= 2) ctx.bead(ctx.t, x + (Math.floor(i / 2) % 2 ? 0.85 : -0.85));
      if (open) ctx.row(1, [tile(0, 7.3, 'plank')], 0);
      else ctx.row(1, [tile(x, i < 5 ? 3.6 : 2.8)], x);
    }
  },
  stroll(ctx) {
    const { rng } = ctx;
    for (let i = 0; i < ctx.beats; i++) {
      let g = clampG(ctx.g + rng.sign() * rng.range(0.35, 1) * ctx.step);
      if (Math.abs(g - ctx.g) < 0.3) g = clampG(ctx.g + (ctx.g > 0 ? -1 : 1) * rng.range(0.4, 1) * ctx.step);
      const w = ctx.width + rng.range(-0.1, 0.2);
      ctx.row(1, [tile(g + rng.range(-0.12, 0.12), w)], g);
    }
  },
  slalom(ctx) {
    const { rng } = ctx;
    let dir = ctx.g > 0 ? -1 : 1;
    let hold = 0;
    for (let i = 0; i < ctx.beats; i++) {
      const target = dir * rng.range(0.9, 1.7);
      const g = clampG(ctx.g + clamp(target - ctx.g, -ctx.step, ctx.step));
      ctx.row(1, [tile(g, ctx.width * 0.86)], g);
      if (--hold <= 0) {
        dir = -dir;
        hold = rng.chance(0.3) ? 2 : 1;
      }
    }
  },
  fork(ctx) {
    const { rng } = ctx;
    for (let i = 0; i < ctx.beats; i++) {
      const g = clampG(ctx.g + rng.range(-1, 1) * ctx.step * 0.85);
      const w = clamp(ctx.width * 0.85, 1.3, 1.9);
      const off = w + rng.range(0.45, 1.25);
      let side = g > 0.5 ? -1 : g < -0.5 ? 1 : rng.sign();
      const other = clamp(g + side * off, -2.9, 2.9);
      const tiles = [tile(g, w)];
      if (Math.abs(other - g) > w + 0.25) tiles.push(tile(other, w, 'cracked'));
      if (rng.chance(0.5)) tiles.reverse();
      ctx.row(1, tiles, g);
    }
  },
  checker(ctx) {
    const { rng } = ctx;
    const lanes = [-1.75, 0, 1.75];
    let lane = ctx.g < -0.9 ? 0 : ctx.g > 0.9 ? 2 : 1;
    const w = clamp(ctx.width * 0.8, 1.2, 1.5);
    for (let i = 0; i < ctx.beats; i++) {
      const moves = [-1, 0, 1].filter((m) => lane + m >= 0 && lane + m <= 2);
      lane += rng.pick(i % 2 ? moves : moves.filter((m) => m !== 0));
      const tiles = [];
      lanes.forEach((x, k) => {
        if (k === lane) tiles.push(tile(x, w));
        else if (rng.chance(0.55 + 0.25 * ctx.d)) tiles.push(tile(x, w, 'cracked'));
        else if (rng.chance(0.25)) tiles.push(tile(x, w));
      });
      ctx.row(1, tiles, lanes[lane]);
    }
  },
  keys(ctx) {
    const { rng } = ctx;
    let dir = ctx.g > 0 ? -1 : 1;
    const stride = Math.min(ctx.step, rng.range(0.7, 0.95));
    for (let i = 0; i < ctx.beats; i++) {
      if (Math.abs(ctx.g + dir * stride) > 2.35) dir = -dir;
      const g = clampG(ctx.g + dir * stride);
      const w = clamp(ctx.width * 0.75, 1.2, 1.7);
      ctx.row(1, [tile(g, w, 'key', { hue: (g + 2.4) / 4.8 })], g);
    }
  },
  halfrun(ctx) {
    const { rng } = ctx;
    let phase = Math.asin(clamp(ctx.g / 1.9, -1, 1));
    const turn = rng.sign() * rng.range(0.24, 0.3);
    for (let i = 0; i < ctx.beats * 2; i++) {
      phase += turn;
      const g = clampG(ctx.g + clamp(Math.sin(phase) * 1.55 - ctx.g, -0.4, 0.4));
      ctx.row(0.5, [tile(g, clamp(ctx.width * 0.95, 1.65, 2.1), 'key', { hue: (g + 2.4) / 4.8 })], g);
    }
  },
  drums(ctx) {
    const { rng } = ctx;
    let used = 0;
    while (used < ctx.beats) {
      const left = ctx.beats - used;
      if (left >= 4) {
        const g0 = clampG(ctx.g + rng.range(-1, 1) * ctx.step * 0.6);
        ctx.row(1, [tile(g0, ctx.width)], g0);
        const g1 = clampG(g0 + rng.range(-1, 1) * ctx.step * 0.5);
        ctx.row(2, [tile(g1, 1.5, 'drum')], g1);
        const far = (g1 > 0 ? -1 : 1) * rng.range(1.2, 2.3);
        ctx.row(1, [tile(far, ctx.width)], far);
        used += 4;
      } else {
        const g = clampG(ctx.g + rng.range(-1, 1) * ctx.step * 0.7);
        ctx.row(1, [tile(g, ctx.width)], g);
        used += 1;
      }
    }
  },
  movers(ctx) {
    const { rng } = ctx;
    for (let i = 0; i < ctx.beats; i++) {
      const t = ctx.t;
      const w = clamp(ctx.width * 0.85, 1.25, 1.9);
      if (i % 2 && ctx.d < 0.45) {
        const g = clampG(ctx.g + rng.range(-1, 1) * ctx.step * 0.6);
        ctx.row(1, [tile(g, w)], g);
        continue;
      }
      const want = clampG(ctx.g + rng.range(-1, 1) * ctx.step * 0.75);
      const amp = rng.range(0.6, 0.9 + 0.5 * ctx.d);
      const per = rng.chance(0.6) ? 6 : 4;
      let ph = rng();
      const s = Math.sin(Math.PI * 2 * (t / per + ph));
      const base = clamp(want - amp * s, -(2.85 - amp), 2.85 - amp);
      const m = tile(base, w, 'wood', { move: { type: 'sine', amp, per, ph } });
      ctx.row(1, [m], tileX(m, t));
    }
  },
  drawers(ctx) {
    const { rng } = ctx;
    for (let i = 0; i < ctx.beats; i++) {
      const g = clampG(ctx.g + rng.sign() * rng.range(0.3, 1) * ctx.step * 0.8);
      const w = ctx.width * 0.9;
      const slides = i % 2 === 0 || rng.chance(ctx.d);
      const move = slides
        ? { type: 'slide', t0: ctx.t - 3.3, dur: 1.3, from: (g > 0 ? -1 : 1) * rng.range(1.3, 2.4) }
        : undefined;
      ctx.row(1, [tile(g, w, 'wood', move ? { move } : undefined)], g);
    }
  },
  planks(ctx) {
    const { rng } = ctx;
    let dir = ctx.g > 0 ? -1 : 1;
    for (let i = 0; i < ctx.beats; i++) {
      const g = clampG(ctx.g + dir * rng.range(0.6, 1.15) * ctx.step);
      dir = g > 0.8 ? -1 : g < -0.8 ? 1 : rng.sign();
      ctx.row(1, [tile(0, 5.7 - 0.9 * ctx.d, 'plank')], g);
    }
  },
};

// ---------------------------------------------------------------------------------------------
// Overlays. They look at the rows just laid and put things where staying put would hurt.

const midGaps = (rows) => {
  const out = [];
  for (let j = 0; j + 1 < rows.length; j++) {
    if (rows[j].len !== 1) continue;
    out.push({ j, t: rows[j].t + 0.5, mid: (rows[j].golden + rows[j + 1].golden) / 2 });
  }
  return out;
};

const OVERLAYS = {
  gates(ctx, rows, every = ctx.d > 0.55 ? 1 : 2) {
    const { rng } = ctx;
    midGaps(rows).forEach(({ j, t, mid }) => {
      if (j % every !== every - 1) return;
      const w = clamp(2.75 - 1.0 * ctx.d, 1.8, 2.75) + (ctx.section.wind ? 0.35 : 0);
      let c = mid + rng.range(-0.12, 0.12);
      const moving = ctx.d > 0.6 && !ctx.section.wind && rng.chance(0.25);
      const h = { type: 'gate', t, w, x: c, amp: 0, per: 8, ph: rng() };
      if (moving) {
        h.amp = rng.range(0.5, 0.9);
        h.x = c - h.amp * Math.sin(Math.PI * 2 * (t / h.per + h.ph));
      }
      ctx.hazard(h);
    });
  },
  hammers(ctx, rows, every = ctx.d > 0.6 ? 1 : 2) {
    const { rng } = ctx;
    midGaps(rows).forEach(({ j, t, mid }) => {
      if (j % every !== every - 1) return;
      for (let k = 0; k < 16; k++) {
        const per = 4;
        const h = { type: 'hammer', t, x: 0, hw: 0.42, amp: rng.range(1.4, 2.4), per, ph: (rng.chance(0.5) ? 0.25 : 0.75) + rng.range(-0.04, 0.04) - t / per };
        const d = Math.abs(swingX(h, t) - mid);
        if (d > 1.35 && d < 2.6) {
          ctx.hazard(h);
          break;
        }
      }
    });
  },
  trains(ctx, rows, every = ctx.d > 0.65 ? 1 : 2) {
    const { rng } = ctx;
    let dir = rng.sign();
    midGaps(rows).forEach(({ j, t, mid }) => {
      if (j % every !== every - 1) return;
      dir = -dir;
      const speed = dir * rng.range(0.8, 1.2 + ctx.d * 0.4);
      for (let k = 0; k < 24; k++) {
        const h = {
          type: 'train', t, speed, span: 12, off: rng.range(0, 12),
          cars: [{ at: 0, len: 1.5, kind: 'loco' }, { at: -dir * 1.6, len: 1.25, kind: 'car' }],
        };
        const c = hazardClearance(h, t, mid);
        if (c > 0.55 && c < 1.35) {
          ctx.hazard(h);
          break;
        }
      }
    });
  },
  rollers(ctx, rows) {
    const { rng } = ctx;
    rows.forEach((row, j) => {
      if (j === 0 || (ctx.d < 0.5 && j % 2)) return;
      for (let k = 0; k < 16; k++) {
        // slow enough to judge: under two units a beat at its quickest
        const h = { type: 'roller', t: row.t, x: 0, hw: 0.46, amp: rng.range(1.3, 2.0), per: 8, ph: rng() };
        const d = Math.abs(swingX(h, row.t) - row.golden);
        if (d > 1.05 && d < 2.0) {
          ctx.hazard(h);
          break;
        }
      }
    });
  },
  skittles(ctx, rows) {
    const { rng } = ctx;
    rows.forEach((row, j) => {
      if (j === 0) return;
      const prev = rows[j - 1].golden;
      // the first pin stands where you would land if you did not move
      let x = Math.abs(row.golden - prev) > 1.0 ? prev : row.golden + (row.golden > 0 ? -1 : 1) * 1.3;
      ctx.hazard({ type: 'skittle', t: row.t, x: clamp(x, -2.5, 2.5), hw: 0.2 });
      if (rng.chance(Math.max(0, ctx.d - 0.35))) {
        const x2 = row.golden + (x > row.golden ? -1 : 1) * rng.range(1.1, 1.5);
        if (Math.abs(x2) < 2.5) ctx.hazard({ type: 'skittle', t: row.t, x: x2, hw: 0.2 });
      }
    });
  },
};

// ---------------------------------------------------------------------------------------------
// Set pieces: rare, loud, sixteen beats long.

const SET_BUILDERS = {
  glissando(ctx) {
    LAYOUTS.halfrun(ctx);
    ctx.rows.forEach((r, i) => i % 4 === 2 && ctx.bead(r.t, r.golden));
  },
  chase(ctx) {
    LAYOUTS.slalom(ctx);
    ctx.section.bpmBoost = 4;
  },
  pendulums(ctx) {
    ctx.step *= 0.55;
    LAYOUTS.planks(ctx);
    OVERLAYS.hammers(ctx, ctx.rows, 1);
  },
  parade(ctx) {
    ctx.step *= 0.7;
    ctx.d *= 0.5;
    LAYOUTS.planks(ctx);
    OVERLAYS.trains(ctx, ctx.rows, 2);
  },
  tunnel(ctx) {
    const { rng } = ctx;
    let phase = Math.asin(clamp(ctx.g / 2, -1, 1));
    const turn = rng.sign() * rng.range(0.45, 0.6);
    for (let i = 0; i < ctx.beats; i++) {
      phase += turn;
      const g = clampG(ctx.g + clamp(Math.sin(phase) * 1.8 - ctx.g, -1.2, 1.2));
      ctx.row(1, [tile(0, 5.4, 'plank')], g);
    }
    ctx.d *= 0.4; // wider doors, none of them sliding
    OVERLAYS.gates(ctx, ctx.rows, 2);
  },
};

// ---------------------------------------------------------------------------------------------

// The film shows the real generator, but gives each place less time so more of them fit.
const TOUR = [
  { place: 'nursery', phases: [['intro', 8], ['mid', 8], ['peak', 4]] },
  { place: 'music', phases: [['teach', 8], ['set', 12]], set: 'glissando' },
  { place: 'clockwork', phases: [['teach', 8], ['peak', 8]] },
  { place: 'kites', phases: [['mid', 8], ['peak', 8]] },
  { place: 'trains', phases: [['teach', 8], ['set', 12]], set: 'parade' },
  { place: 'midnight', phases: [['teach', 8], ['set', 12]], set: 'tunnel' },
  { place: 'snow', phases: [['mid', 8], ['peak', 8]] },
  { place: 'castle', phases: [['teach', 8], ['peak', 8]] },
  { place: 'garden', phases: [['teach', 8], ['peak', 8]] },
  { place: 'bath', phases: [['teach', 8], ['set', 12]], set: 'chase' },
];

export class World {
  constructor(seed, opts = {}) {
    this.seed = seed | 0;
    this.tour = !!opts.tour;
    this.holding = !!opts.holding; // live game: keep laying runway until the first input
    this.content = 0; // stretches that are part of the seeded world (not held runway)
    this.held = 0; // beats of held runway
    this.rows = [];
    this.hazards = [];
    this.beads = [];
    this.sections = [];
    this.nextBeat = 0;
    this.prevEnd = null; // { t, beatSec, viable }
    this.golden = 0;
    this.visit = 0;
    this.phaseIndex = 0;
    this.stats = { attempts: 0, fallbacks: 0 };
    this.ensure(this.holding ? 6 : 24);
  }

  ensure(beat) {
    const horizon = this.holding ? 12 : 26;
    while (this.nextBeat < beat + horizon) this.addSection();
  }


  plan() {
    const visit = this.visit;
    const tour = this.tour ? TOUR[visit % TOUR.length] : null;
    const phases = tour ? tour.phases : phasesOf(visit);
    const [phase, beats] = phases[this.phaseIndex];
    const place = tour ? tour.place : placeOfVisit(this.seed, visit);
    return { visit, phase, beats, place, set: tour?.set, last: this.phaseIndex === phases.length - 1 };
  }

  addSection() {
    // the very first stretch of a held world is all runway
    const hold = this.holding && this.sections.length > 0 && this.visit === 0 && this.phaseIndex === 1;
    const plan = hold ? { visit: 0, phase: 'intro', beats: 4, place: 'nursery', hold: true } : this.plan();
    if (this.holding && this.sections.length === 0) plan.hold2 = true;
    // seed by position in the seeded world, so held runway does not change what follows
    const index = hold ? 100000 + this.held : this.content;
    let built = null;
    for (let attempt = 0; attempt < 40 && !built; attempt++) {
      built = this.tryBuild(plan, index, attempt, false);
      this.stats.attempts++;
    }
    if (!built) {
      built = this.tryBuild(plan, index, 0, true);
      this.stats.fallbacks++;
    }
    const { section, rows, hazards, beads, end } = built;
    section.index = this.sections.length;
    if (plan.hold) this.held += section.beats;
    else this.content++;
    for (const r of rows) {
      r.i = this.rows.length;
      this.rows.push(r);
    }
    this.hazards.push(...hazards);
    this.beads.push(...beads);
    this.sections.push(section);
    this.prevEnd = end;
    this.golden = rows[rows.length - 1].golden;
    this.nextBeat += section.beats;
    if (!plan.hold) {
      if (plan.last) {
        this.visit++;
        this.phaseIndex = 0;
      } else this.phaseIndex++;
    }
    return section;
  }

  tryBuild(plan, index, attempt, fallback) {
    const rng = makeRng(hash(this.seed, index, attempt, 5));
    const { visit, phase, beats, place } = plan;
    const b0 = this.nextBeat;
    let d = difficultyAt(b0 - this.held + (this.tour ? 40 : 0));
    if (phase === 'teach') d *= 0.45;
    else if (phase === 'mid') d *= 0.85;
    else if (phase === 'peak' || phase === 'set') d = Math.min(1, d + 0.12);
    else if (phase === 'rest' || phase === 'intro') d = 0;
    // later, harder attempts ease off so that something honest always comes out
    d *= attempt > 20 ? 0.5 : 1;

    const rules = RULES[place];
    const loop = Math.floor(visit / PLACES.length);
    const planRng = makeRng(hash(this.seed, index, 11));
    let spec = 'stroll';
    let set = null;
    if (phase === 'intro') spec = 'intro';
    else if (phase === 'rest') spec = 'stroll';
    else if (phase === 'set') set = plan.set || setOfVisit(visit);
    else {
      spec = planRng.pick(rules[phase]);
      if (loop > 0 && phase !== 'teach') {
        // remix: this place's obstacle over some other place's floor
        const layout = planRng.pick(REMIX_LAYOUTS);
        const overlay = spec.split('+')[1] || planRng.pick(['gates', 'hammers', 'trains', '']);
        const onRows = overlay === 'rollers' || overlay === 'skittles';
        const usable = !(layout === 'keys' || layout === 'halfrun' || layout === 'checker' || layout === 'drums');
        spec = onRows ? `planks+${overlay}` : overlay && usable ? `${layout}+${overlay}` : layout;
        if (spec === 'planks') spec = 'planks+skittles';
      }
    }
    if (fallback) {
      spec = 'planks';
      set = null;
    }

    let mod = rules.mod;
    if (loop > 0 && !mod && planRng.chance(0.3)) mod = planRng.pick(['wind', 'ice']);
    if (phase === 'intro' || phase === 'rest' || fallback) mod = null;

    const section = {
      index, place, visit, phase, b0, b1: b0 + beats, beats, spec: set || spec, set,
      loop, difficulty: d,
      bpm: this.tour ? Math.min(128, 112 + visit * 3) : bpmOfVisit(visit),
      wind: mod === 'wind' ? (planRng.sign() * (0.65 + 0.4 * d)) : 0,
      ice: mod === 'ice',
    };

    const rows = [];
    const hazards = [];
    const beads = [];
    const ctx = {
      rng, d, beats, section, rows,
      holdRunway: !!(plan.hold || plan.hold2),
      t: b0,
      g: this.golden,
      step: (0.85 + 0.95 * d) * (section.ice ? 0.72 : 1),
      width: phase === 'rest' ? 2.8 : 2.5 - 1.05 * d + (section.ice ? 0.3 : 0),
      row(len, tiles, golden) {
        rows.push({ t: ctx.t, len, tiles, golden, place, section });
        ctx.t += len;
        ctx.g = golden;
      },
      hazard(h) {
        h.section = section;
        hazards.push(h);
      },
      bead(t, x) {
        beads.push({ t, x, taken: false });
      },
    };

    // every stretch ends on a plain block, so the next one can start from a known place
    ctx.beats = beats - 1;
    if (set) SET_BUILDERS[set](ctx);
    else {
      const [layout, overlay] = spec.split('+');
      if (overlay && layout !== 'planks') {
        ctx.step *= 0.65;
        ctx.width += 0.45;
      }
      LAYOUTS[layout](ctx);
      if (overlay) OVERLAYS[overlay](ctx, rows);
    }
    const seam = clampG(ctx.g + rng.range(-0.5, 0.5) * ctx.step);
    const runway = plan.hold || plan.hold2;
    ctx.row(1, [runway ? tile(0, 7.3, 'plank') : tile(seam, 2.3)], runway ? 0 : seam);
    if (section.bpmBoost) section.bpm += section.bpmBoost;
    section.beatSec = 60 / section.bpm;

    // ---- the proof ----
    const grip = section.ice ? 0.55 : 1;
    const list = constraintsFor(rows, hazards);
    const viab = viability(list, section.beatSec, grip);
    let endViable = null;
    let firstViable = null;
    for (let j = 0; j < list.length; j++) {
      const c = list[j];
      if (!c.row) continue;
      if (!firstViable) firstViable = { v: viab[j], t: c.t };
      endViable = viab[j];
      const safe = countOf(c.mask);
      const ok = countOf(viab[j]);
      // a few blind spots are fine (the player saw it coming); mostly-dead rows are not
      if (ok === 0 || (!fallback && ok < safe * 0.34)) return null;
      if (c.row.tiles[0].kind === 'plank') continue; // any spot that survives will do
      const k = gi(c.row.golden);
      let near = false;
      for (let q = Math.max(0, k - 6); q <= Math.min(GN - 1, k + 6); q++) if (viab[j][q]) near = true;
      if (!near) return null;
    }
    if (this.prevEnd) {
      // nothing hangs over the seam between stretches, so only the two rows need to connect
      const ds = (firstViable.t - this.prevEnd.t) * this.prevEnd.beatSec;
      if (!connects(this.prevEnd.viable, firstViable.v, ds, this.prevEnd.grip)) return null;
    }

    // brass beads: rewards just off the easy line
    if (!set && phase !== 'intro') {
      const share = phase === 'rest' ? 0.85 : 0.22;
      const br = makeRng(hash(this.seed, index, 23));
      rows.forEach((row) => {
        if (!br.chance(share)) return;
        const x = clamp(row.golden + br.range(-0.45, 0.45), -2.7, 2.7);
        if (hazards.some((h) => Math.abs(h.t - row.t) < 0.2 && hazardClearance(h, row.t, x) < 0.25)) return;
        beads.push({ t: row.t, x, taken: false });
      });
    }

    const last = rows[rows.length - 1];
    return { section, rows, hazards, beads, end: { t: last.t, beatSec: section.beatSec, grip, viable: endViable } };
  }

  sectionAt(b) {
    const s = this.sections;
    let lo = 0;
    let hi = s.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (s[mid].b0 <= b) lo = mid;
      else hi = mid - 1;
    }
    return s[lo];
  }

  // Sideways push of the wind, eased in and out over the edges of a windy stretch.
  windAt(b) {
    const s = this.sectionAt(b);
    if (!s.wind) return 0;
    const e = Math.min(1, Math.max(0, (b - s.b0) / 2), Math.max(0, (s.b1 - b) / 2));
    return s.wind * e;
  }
}
