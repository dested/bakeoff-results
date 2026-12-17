// The world: an endless list of rows, made eight beats at a time from a seed.
// A row is where the marble comes down. `hop` is the number of beats until the next one.
import { Rng, hash } from './rng.js';
import { R, VMAX, flightY, obstacleU } from './rules.js';
import { fair } from './lanes.js';

export const THEMES = ['celadon', 'delft', 'terracotta', 'zellige', 'jasper', 'tenmoku', 'majolica', 'jun', 'bisque', 'sancai'];
const FIRST = [0, 1, 3, 4, 6];                                        // places that make a good first impression
const EARLY = ['trays', 'movers', 'rings', 'fork', 'pond', 'gates'];  // new things arrive one per place, in seeded order
const MIDDLE = ['trill', 'pendulum', 'carousel', 'crossing', 'risers', 'cups'];
const LATE = ['drips', 'rollers', 'halves', 'bobbing'];
const TWISTS = ['late', 'swell', 'drift', 'small', 'bells', 'pillars', 'pierced'];  // then they start to combine
const W = 2.7;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;

export class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.rows = []; this.places = []; this.phrases = [];
    const r = new Rng(hash(this.seed, 11));
    this.order = [...r.shuffle(EARLY), ...r.shuffle(MIDDLE), ...r.shuffle(LATE)];
    this.twists = r.shuffle(TWISTS);
    this.themeBag = [];
    this.yaw = 0; this.dyaw = 0; this.yawTo = 0;
    this.rejected = 0;
  }
  row(i) { while (this.rows.length <= i + 1) this.phrase(); return this.rows[i]; }

  // ---- places -------------------------------------------------------------------------------------
  newPlace() {
    const n = this.places.length, r = new Rng(hash(this.seed, 23, n));
    if (n === 0) {
      const f = r.pick(FIRST);
      this.themeBag = r.shuffle(THEMES.map((_, i) => i).filter((i) => i !== f)); this.themeBag.unshift(f);
    } else if (!this.themeBag.length) {
      const last = this.places[n - 1].theme;
      do this.themeBag = r.shuffle(THEMES.map((_, i) => i)); while (this.themeBag[0] === last);
    }
    const fresh = n < this.order.length ? this.order[n] : null;
    const known = this.order.slice(0, Math.min(n, this.order.length));
    const twist = [];
    if (n >= 9) twist.push(n - 9 < this.twists.length ? this.twists[n - 9] : r.pick(this.twists));
    if (n >= 18) { const t = r.pick(this.twists.filter((x) => x !== twist[0])); twist.push(t); }
    const place = {
      n, theme: this.themeBag.shift(), hour: n < 2 ? 0 : (Math.floor((n + (this.seed % 3)) / 2)) % 4,
      fresh: fresh || r.pick(known), known, twist,
      phrases: n < 4 ? 5 : n < 12 ? 6 : 7,
      bpm: Math.round(114 + 36 * (1 - Math.exp(-n / 8))),
      beat: this.rows.length ? this.rows.at(-1).beat + this.rows.at(-1).hop : 0,
      row: this.rows.length, root: r.int(12), mode: r.int(5), song: hash(this.seed, 37, n),
    };
    this.places.push(place);
    this.plan = this.planFor(place, r);
  }
  planFor(place, r) {
    const base = () => r.pick(['zigzag', 'sweep', 'stairs', 'fall']);
    const old = () => (place.known.length ? r.pick(place.known) : base());
    if (place.n === 0) return [['welcome', 0], ['sweep', 0.35], ['leap', 0.3], [place.fresh, 0.5], [base(), 0.8]];
    const p = [['entry', 0.1], [place.fresh, 0.45], [r.chance(0.5) ? base() : old(), 0.65]];
    p.push([r.chance(0.65) ? 'leap' : 'stroll', 0.2], [place.fresh, 0.85]);
    if (place.phrases > 5) p.push([old(), 1]);
    if (place.phrases > 6) p.splice(4, 0, [base(), 0.6]);
    return p;
  }

  // ---- one phrase: eight beats -------------------------------------------------------------------
  phrase() {
    const last = this.places.at(-1);
    if (!last || this.plan.length === 0) this.newPlace();
    const place = this.places.at(-1), [name, tension] = this.plan.shift();
    const index = this.phrases.length, prev = this.rows.at(-1);
    const beat0 = prev ? prev.beat + prev.hop : 0;
    const base = 1 - Math.exp(-beat0 / 430);
    const e = clamp(base * (0.5 + 0.5 * tension) + tension * 0.06, 0, 1);
    let made = null, used = name;
    for (let attempt = 0; attempt < 9 && !made; attempt++) {
      const rng = new Rng(hash(this.seed, 101 + index, attempt));
      used = attempt < 6 ? name : 'stroll';
      const ee = attempt < 3 ? e : e * 0.6;
      const b = new Phrase(rng, ee, place, prev);
      PATTERNS[used](b);
      if (attempt < 6 && tension > 0.3) for (const t of place.twist) TWIST[t](b);
      const rows = this.lay(b.rows, place, prev, rng);
      const tail = this.rows.slice(-3);
      if (attempt === 8 || fair(tail.concat(rows))) made = { rows, rng }; else this.rejected++;
    }
    const start = this.rows.length;
    this.phrases.push({ index, name: used, tension, place: place.n, row: start, e });
    for (const r of made.rows) { r.i = this.rows.length; r.phrase = index; this.rows.push(r); }
    this.heading(made.rows, new Rng(hash(this.seed, 55, index)), used);
    for (let i = Math.max(0, start - 1); i < this.rows.length - 1; i++) this.treats(this.rows[i], this.rows[i + 1]);
  }

  // Gives rows their beat, time, distance and height.
  lay(list, place, prev) {
    const spb = 60 / place.bpm;
    const D = lerp(4.9, 5.7, clamp(place.n / 14, 0, 1));
    const reach = (h) => D * (h === 2 ? 1.85 : h === 0.5 ? 0.56 : h);
    let p = prev;
    return list.map((r, k) => {
      const beat = p ? p.beat + p.hop : 0;
      const o = {
        i: 0, beat, hop: r.hop, t: p ? p.t + p.dur : 0, dur: r.hop * spb, bpm: place.bpm, s: p ? p.s + p.len : 0, len: reach(r.hop),
        y: r.y, path: r.u, place: place.n, theme: place.theme, kind: r.kind, shapes: r.shapes, beads: [], hoops: [], entry: k === 0 && r.entry,
        lead: r.lead, wheel: r.wheel, beadU: r.beadU, bead: r.bead, hoop: r.hoop, obs: [], x: 0, z: 0, yaw: 0, dyaw: 0,
      };
      o.obs = r.obs.map((q) => {
        const s = o.s + q.p * o.len;
        const z = { ...q, s, top: o.y + q.top, bot: q.bot == null ? -50 : o.y + q.bot, amp: q.amp || 0, period: q.period || 4, phase: q.phase || 0, beat0: beat + q.p * r.hop };
        return z;
      });
      p = o;
      return o;
    });
  }

  // Bends the track through the world. This is only how it looks: steering is always relative to the track.
  heading(rows, rng, name) {
    if (name !== 'welcome') this.yawTo = clamp(this.yaw + rng.range(-1, 1) * 1.1, -0.95, 0.95);
    for (const r of rows) {
      const q = r.i ? this.rows[r.i - 1] : null;
      if (q) { const e = along(q, 1); r.x = e.x; r.z = e.z; r.yaw = e.yaw; } else { r.x = 0; r.z = 0; r.yaw = 0; }
      const want = clamp((this.yawTo - this.yaw) * 0.22, -0.13, 0.13);
      this.dyaw += (want - this.dyaw) * 0.4;
      r.dyaw = this.dyaw * Math.min(1.5, r.hop); this.yaw = r.yaw + r.dyaw;
    }
  }

  // Gold beads strung along the flight, and hoops at the top of the big leaps.
  treats(a, b) {
    if (a.treated) return; a.treated = true;
    if (a.bead) {
      const u0 = a.beadU ?? a.path, u1 = b.beadU ?? b.path;
      const n = a.hop === 2 ? 5 : a.hop === 1 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const p = a.hop === 2 ? 0.16 + 0.68 * k / (n - 1) : n === 1 ? 0.5 : 0.36 + 0.28 * k;
        const q = p * p * (3 - 2 * p);
        a.beads.push({ p, s: a.s + a.len * p, u: lerp(u0, u1, q), y: flightY(a, b, p) + R, id: k });
      }
    }
    if (a.hoop) a.hoops.push({ p: 0.5, s: a.s + a.len * 0.5, u: (a.path + b.path) / 2, y: flightY(a, b, 0.5) + R, r: 1.25 });
  }
}

/** World position and heading at fraction f of the way from row a to the next, u units to the right. */
export function along(a, f, u = 0, out = {}) {
  const yaw = a.yaw + a.dyaw * f;
  let x, z;
  if (Math.abs(a.dyaw) < 1e-5) { x = a.x + Math.sin(a.yaw) * a.len * f; z = a.z - Math.cos(a.yaw) * a.len * f; }
  else { const q = a.len / a.dyaw; x = a.x - q * (Math.cos(yaw) - Math.cos(a.yaw)); z = a.z - q * (Math.sin(yaw) - Math.sin(a.yaw)); }
  out.x = x + Math.cos(yaw) * u; out.z = z + Math.sin(yaw) * u; out.yaw = yaw;
  return out;
}

// ---- the writing desk for patterns ----------------------------------------------------------------
class Phrase {
  constructor(rng, e, place, prev) {
    this.rng = rng; this.e = e; this.place = place; this.rows = [];
    this.u = prev ? prev.path : 0; this.y = prev ? prev.y : 5; this.hop = prev ? prev.hop : 1;
    this.spb = 60 / place.bpm;
    this.half = lerp(1.38, 0.86, e);
  }
  /** The longest sideways step worth asking for, given the hop that leads to the next row. */
  get step() { return VMAX * Math.max(0.05, this.hop * this.spb - 0.09) * lerp(0.27, 0.56, this.e) * (this.hop > 1 ? 0.6 : 1); }
  move(f, dir) {
    let d = dir || this.rng.sign();
    const amt = this.step * f;
    if (Math.abs(this.u + d * amt) > W) d = -d;
    return clamp(this.u + d * amt, -W, W);
  }
  toward(u, f = 1) { const m = this.step * f; return clamp(u, this.u - m, this.u + m); }
  add(o = {}) {
    const u = o.u ?? this.u, half = o.half ?? this.half;
    this.y = clamp(this.y + (o.dy || 0), 2.6, 11);
    const shapes = o.shapes || [{ u: o.cu ?? u, half, kind: o.kind || 'plate' }];
    for (const s of shapes) {
      s.kind ||= o.kind || 'plate'; s.hole ||= o.hole || 0; s.spot = s.hole ? undefined : s.spot ?? (o.cu != null ? u : s.u);
      if (o.motion && !s.motion) s.motion = o.motion;
      s.id = this.rng.next();
    }
    const row = { hop: o.hop || 1, y: this.y, u, kind: o.kind || 'plate', shapes, obs: o.obs || [], bead: !!o.bead, hoop: !!o.hoop, beadU: o.beadU, entry: !!o.entry, lead: o.lead || 10, wheel: o.wheel };
    this.rows.push(row); this.u = u; this.hop = row.hop;
    return row;
  }
}
const bottle = (u, p = 0, r = 0.42, top = 1.5, kind = 'bottle') => ({ kind, p, u, r, top });
const bell = (p, side, amp, period) => ({ kind: 'bell', p, u: 0, r: 0.5, top: 4.4, bot: 0.25, amp: amp * side, period, phase: 0 });

const PATTERNS = {
  welcome(b) {
    const us = [0, 0, 0, 0.35, 0.9, 0.2, -0.8, -1.2];
    const side = b.rng.sign();
    us.forEach((u, k) => b.add({ u: u * side, half: k === 0 ? 2.1 : k < 3 ? 1.75 : 1.5, kind: k === 0 ? 'platter' : 'plate', entry: k === 0, bead: k > 2 }));
  },
  entry(b) {
    b.add({ u: b.toward(0, 0.8), half: 2.3, kind: 'platter', entry: true });
    for (let k = 1; k < 8; k++) b.add({ u: b.move(b.rng.range(0.2, 0.7)), half: b.half * 1.12, bead: k === 3 || k === 4, dy: b.rng.range(-0.3, 0.3) });
  },
  stroll(b) { for (let k = 0; k < 8; k++) b.add({ u: b.move(b.rng.range(0.15, 0.65)), half: b.half * 1.12, bead: k % 4 === 2, dy: b.rng.range(-0.25, 0.25) }); },
  zigzag(b) {
    let d = b.u > 0 ? -1 : 1; const pair = b.rng.chance(0.4);
    for (let k = 0; k < 8; k++) { b.add({ u: b.move(b.rng.range(0.75, 1), d), bead: k % 2 === 0 && b.rng.chance(0.5) }); if (!pair || k % 2) d = -d; }
  },
  sweep(b) {
    const ph = b.rng.chance(0.5) ? 0 : Math.PI, amp = lerp(1.7, 2.5, b.e);
    for (let k = 0; k < 8; k++) b.add({ u: b.toward(amp * Math.sin(ph + (k + 1) * Math.PI / 4)), dy: 0.28 * Math.cos(k * Math.PI / 4), bead: k > 0 && k < 7 });
  },
  stairs(b) {
    if (b.y > 7) return PATTERNS.fall(b);
    const d = b.rng.sign();
    for (let k = 0; k < 8; k++) b.add({ u: k % 4 === 3 ? b.move(0.9, -d) : b.move(0.5, d), dy: 0.62, half: b.half * 1.06, kind: 'tile', bead: k === 6 });
  },
  fall(b) {
    if (b.y < 5.5) return PATTERNS.stairs(b);
    for (let k = 0; k < 8; k++) b.add({ u: b.move(b.rng.range(0.4, 0.9)), dy: k % 2 ? -1.15 : -0.1, half: b.half * 1.08, kind: 'tile', bead: k % 2 === 0 });
  },
  leap(b) {
    const up = b.y < 6 ? 1 : -1, hops = b.rng.pick([[1, 1, 2, 2, 1, 1], [1, 2, 1, 2, 1, 1], [1, 2, 2, 2, 1]]);
    hops.forEach((h, k) => b.add({ hop: h, u: b.move(h === 1 ? 0.5 : 0.7), kind: h === 2 ? 'bowl' : 'plate', half: h === 2 ? 1.5 : b.half * 1.2, hoop: h === 2, bead: h === 2, dy: k && hops[k - 1] === 2 ? up * b.rng.range(0.4, 1.6) : 0 }));
  },
  trays(b) {
    const L = 1.75; let lane = Math.round(b.u / L);
    for (let k = 0; k < 8; k++) {
      const opts = [-1, 0, 1].filter((l) => l !== lane && Math.abs(l - lane) < 2);
      const next = k === 0 ? lane : b.rng.chance(0.82) ? b.rng.pick(opts) : lane; lane = next;
      const others = [-1, 0, 1].filter((l) => l !== lane);
      const n = k === 0 ? 0 : b.rng.chance(lerp(0.15, 0.9, b.e)) ? 2 : 1;
      b.add({ u: lane * L, cu: 0, half: 2.75, kind: 'tray', obs: b.rng.shuffle(others).slice(0, n).map((l) => bottle(l * L, 0, 0.42, b.rng.range(1.3, 1.9))) , bead: k > 0 && b.rng.chance(0.4) });
    }
  },
  gates(b) {
    for (let k = 0; k < 8; k++) {
      const u0 = b.u, row = b.add({ u: b.move(b.rng.range(0.3, 0.8)), half: b.half * 1.1 });
      if (k === 0) continue;
      const a = b.rows[k - 1], mid = (u0 + row.u) / 2, g = lerp(1.3, 0.92, b.e), r = 0.5;
      if (k % 2 || b.e > 0.6) { a.obs.push(bottle(mid - g - r, 0.5, r, 3.4, 'jar'), bottle(mid + g + r, 0.5, r, 3.4, 'jar')); a.bead = true; }
    }
  },
  movers(b) {
    for (let k = 0; k < 8; k++) {
      const u = b.move(b.rng.range(0.4, 0.85)), go = k % 2 === 1 || b.e > 0.45;
      const away = u > 0 ? -1 : 1;
      b.add({ u, half: b.half * 1.08, motion: go ? { type: 'slide', amp: -away * b.rng.range(1, 1.7), period: b.e > 0.55 && b.rng.chance(0.5) ? 2 : 4, phase: 0 } : null, kind: go ? 'puck' : 'plate', bead: k === 3 || k === 7 });
    }
  },
  rings(b) {
    for (let k = 0; k < 8; k++) {
      if (k % 2 === 0 && b.e < 0.5) { b.add({ u: b.move(0.5), half: b.half * 1.1 }); continue; }
      const half = lerp(1.6, 1.4, b.e), hole = 0.52, side = b.rng.sign(), off = (half + hole) / 2;
      let c = b.move(0.5) - side * off; c = clamp(c, -W + 0.8, W - 0.8);
      const u = c + side * off;
      const uu = Math.abs(u - b.u) > b.step * 1.1 ? c - side * off : u;
      b.add({ u: uu, cu: c, half, hole, kind: 'ring', bead: k % 4 === 3 });
    }
  },
  fork(b) {
    const gold = b.rng.sign(), L = 1.85, small = lerp(0.95, 0.7, b.e), big = lerp(1.3, 1, b.e);
    b.add({ u: b.toward(0), half: 1.7, kind: 'platter', bead: true, beadU: 0 });
    for (let k = 0; k < 5; k++) {
      const w = 0.3 * Math.sin(k * 1.7);
      b.add({ u: -gold * L + w, shapes: [{ u: -gold * L + w, half: big }, { u: gold * L + w, half: small, kind: 'saucer' }], bead: k < 5, beadU: gold * L + w });
    }
    b.add({ u: -gold * 0.8, cu: 0, half: 2.75, kind: 'tray' });
    b.add({ u: b.toward(0), half: b.half * 1.15 });
  },
  pond(b) {
    for (let k = 0; k < 8; k++) {
      const us = [-2.35, 0, 2.35].map((u) => u + b.rng.range(-0.25, 0.25));
      const near = us.reduce((p, u, i) => (Math.abs(u - b.u) < Math.abs(us[p] - b.u) ? i : p), 0);
      const pickI = clamp(near + (b.rng.chance(0.5) ? b.rng.sign() : 0), 0, 2), drop = b.rng.int(3);
      const goldI = b.rng.int(3);
      const shapes = us.map((u, i) => ({ u, half: b.half * (i === pickI ? 1.02 : b.rng.range(0.72, 0.95)), kind: i === goldI ? 'saucer' : 'plate' })).filter((_, i) => i === pickI || i !== drop || b.e < 0.3);
      b.add({ u: us[pickI], shapes, dy: b.rng.range(-0.15, 0.15), bead: k % 2 === 1 });
    }
  },
  trill(b) {
    const hops = b.rng.pick([[1, 0.5, 0.5, 1, 0.5, 0.5, 1, 1, 1, 1], [1, 0.5, 0.5, 1, 1, 0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 1, 1]]);
    let d = b.rng.sign();
    hops.forEach((h, k) => { const quick = h === 0.5 || hops[k - 1] === 0.5; if (!quick) d = -d; b.add({ hop: h, u: b.move(quick ? 0.75 : 0.7, d), half: quick ? b.half * 0.98 : b.half * 1.08, kind: quick ? 'saucer' : 'plate', dy: quick ? 0.16 : -0.2, bead: h === 0.5 }); });
  },
  pendulum(b) {
    const per = b.e > 0.6 ? 2 : 4; let side = b.rng.sign();
    for (let k = 0; k < 8; k++) {
      const u0 = b.u, u = b.toward(-side * b.rng.range(0.7, 1.5), 0.95);
      const row = b.add({ u, half: b.half * 1.08 });
      if (k && Math.abs((u0 + u) / 2 - side * 1.9) > 1.5) b.rows[k - 1].obs.push(bell(0.5, side, 1.9, per));
      row.bead = k % 4 === 1;
      if (b.rng.chance(0.65)) side = -side;
    }
  },
  carousel(b) {
    for (let k = 0; k < 8; k++) {
      if (k % 2 === 0) { b.add({ u: b.toward(b.rng.range(-0.7, 0.7)), half: b.half * 1.15 }); continue; }
      const a = 1.65, dir = b.rng.sign(), per = b.e > 0.5 ? 4 : 8, n = 2, side = b.rng.sign();
      const shapes = [0, 1].map((i) => ({ u: i ? -a : a, half: b.half * 1.02, kind: 'puck', motion: { type: 'orbit', radius: a, period: per * dir, angle: i * Math.PI } }));
      b.add({ u: side * a, shapes, wheel: { radius: a, period: per * dir, n }, bead: true, beadU: side * a });
    }
  },
  crossing(b) {
    for (let k = 0; k < 8; k++) {
      if (k % 4 === 0) { b.add({ u: b.toward(b.rng.range(-0.5, 0.5)), half: b.half * 1.15 }); continue; }
      const a = b.rng.range(1.35, 1.85), per = b.e > 0.55 ? 2 : 4, side = Math.abs(b.u) < 0.3 ? b.rng.sign() : b.rng.chance(0.4) && b.step > 2 * a ? -Math.sign(b.u) : Math.sign(b.u);
      const shapes = [-1, 1].map((q) => ({ u: q * a, half: b.half, kind: 'puck', motion: { type: 'slide', amp: q * a, period: per, phase: 0 } }));
      b.add({ u: side * a, shapes, bead: k % 4 === 2 });
    }
  },
  risers(b) { for (let k = 0; k < 8; k++) b.add({ u: b.move(b.rng.range(0.4, 0.8)), half: b.half * 1.12, lead: k === 0 ? 5 : lerp(3.6, 2.7, b.e), kind: 'tile', bead: k % 3 === 1 }); },
  cups(b) {
    let d = b.rng.sign();
    for (let k = 0; k < 8; k++) { b.add({ u: b.move(b.rng.range(0.3, 0.55), d), half: lerp(0.8, 0.64, b.e), kind: 'saucer', dy: k % 2 ? 0.25 : -0.25, bead: k % 2 === 1 }); if (k % 4 === 3) d = -d; }
  },
  drips(b) {
    const L = 1.75; let lane = Math.round(b.u / L);
    for (let k = 0; k < 8; k++) {
      const go = [-1, 0, 1].filter((l) => Math.abs(l - lane) < 2), next = k === 0 ? lane : b.rng.pick(go);
      b.add({ u: next * L, cu: 0, half: 2.75, kind: 'tray', bead: b.rng.chance(0.3) });
      if (k) { const mid = (lane + next) / 2 * L, a = b.rows[k - 1];
        const c = [-2, -1, 0, 1, 2].map((l) => l * L * 0.95).filter((u) => Math.abs(u - mid) > 1.25);
        b.rng.shuffle(c).slice(0, b.e > 0.6 ? 3 : 2).forEach((u) => a.obs.push({ kind: 'drip', p: 0.5, u, r: 0.36, top: 60, bot: -50 })); }
      lane = next;
    }
  },
  rollers(b) {
    for (let k = 0; k < 8; k++) {
      const side = b.rng.sign(), u = b.toward(side * b.rng.range(0.8, 1.7));
      const s = Math.abs(u) < 0.25 ? side : Math.sign(u);
      const ok = k > 0 && k % 2 === 1 || (b.e > 0.65 && k > 0);
      b.add({ u, cu: 0, half: 2.75, kind: 'tray', bead: k % 4 === 2, obs: ok ? [{ kind: 'roller', p: 0, u: 0, r: 0.5, top: 1.0, bot: -0.2, amp: -s * 2.1, period: b.e > 0.7 ? 2 : 4, phase: 0 }] : [] });
    }
  },
  halves(b) {
    let d = b.u > 0 ? 1 : -1; const pat = b.rng.pick([[1, -1, 1, -1, 1, 1, -1, 1], [1, 1, -1, -1, 1, 1, -1, -1], [1, -1, -1, 1, -1, -1, 1, 1]]);
    pat.forEach((q, k) => b.add({ u: b.toward(q * d * lerp(1.05, 1.35, b.e)), half: lerp(1.35, 1.12, b.e), kind: 'slab', bead: k % 4 === 3 }));
  },
  bobbing(b) { for (let k = 0; k < 8; k++) b.add({ u: b.move(b.rng.range(0.4, 0.85)), half: b.half * 1.08, dy: k % 2 ? 0.5 : -0.5, motion: { type: 'bob', amp: 0.75, period: 4, phase: k % 2 ? 0 : Math.PI }, kind: 'puck', bead: k % 4 === 1 }); },
};

// Late twists change a phrase that is already written. If the result is unfair it is thrown away and written again.
const still = (r) => r.shapes.length === 1 && !r.shapes[0].motion && r.shapes[0].half < 1.7;
const TWIST = {
  late(b) { b.rows.forEach((r, k) => { if (k) r.lead = Math.min(r.lead, 3.2); }); },
  swell(b) { b.rows.forEach((r, k) => { for (const s of r.shapes) if (!s.motion && !r.obs.some((o) => o.p < 0.1)) s.motion = { type: 'bob', amp: 0.55, period: 4, phase: k * Math.PI / 2 }; }); },
  drift(b) { b.rows.forEach((r, k) => { if (k % 2 && still(r)) r.shapes[0].motion = { type: 'slide', amp: (r.u > 0 ? 1 : -1) * 1.2, period: 4, phase: 0 }; }); },
  small(b) { b.rows.forEach((r) => { for (const s of r.shapes) if (!s.hole && s.half < 1.7) s.half *= 0.86; }); },
  bells(b) { b.rows.forEach((r, k) => { const q = b.rows[k + 1]; if (!q || r.obs.length || q.obs.length || k % 2) return; const m = (r.u + q.u) / 2, side = m > 0 ? -1 : 1; if (Math.abs(m - side * 1.9) > 1.6) r.obs.push(bell(0.5, side, 1.9, 4)); }); },
  pillars(b) { b.rows.forEach((r, k) => { const q = b.rows[k + 1]; if (!q || r.obs.length || q.obs.length) return; const m = (r.u + q.u) / 2, side = m > 0 ? -1 : 1; if (r.hop === 1) r.obs.push(bottle(m + side * 1.75, 0.5, 0.45, 3.2, 'jar')); }); },
  pierced(b) { b.rows.forEach((r) => { if (!still(r) || r.shapes[0].half < 1.05 || r.hop !== 1) return; const s = r.shapes[0], c = clamp(s.u, -1.8, 1.8); s.half = 1.45; s.hole = 0.5; s.kind = 'ring'; s.spot = undefined; s.u = c; r.u = Math.abs(c + 0.97 - r.u) < Math.abs(c - 0.97 - r.u) ? c + 0.97 : c - 0.97; }); },
};
export { obstacleU };
