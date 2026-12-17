// Generates the endless track, phrase by phrase, from a seed. A phrase is 4 to 8 beats built
// from three layers (a path, a kind of plate, something in the air). The budget for how many
// layers may be interesting at once grows with the distance. No phrase is accepted before the
// planner has found a way through it with far slower hands than the player has.
import { Rng, hash, clamp, lerp } from './rng.js';
import { MARBLE, UNIT, hopHeight } from './rules.js';
import { plan } from './planner.js';

export const PLACES = ['delft', 'terracotta', 'celadon', 'majolica', 'rose', 'raku', 'moon', 'oxblood', 'bisque', 'kiln', 'turquoise', 'memphis'];
const DARK = new Set(['raku', 'moon', 'oxblood', 'kiln']);
const OPENERS = ['delft', 'majolica', 'rose', 'celadon', 'turquoise', 'memphis'];

// what each place is known for
const SIGN = {
  delft: { plate: 'fork' }, terracotta: { plate: 'half' }, celadon: { plate: 'slide' }, majolica: { plate: 'decoy' },
  rose: { air: 'swing' }, raku: { plate: 'decoy' }, moon: { path: 'roll' }, oxblood: { air: 'bull' },
  bisque: { air: 'gate' }, kiln: { air: 'steam' }, turquoise: { plate: 'carousel' }, memphis: { path: 'double', air: 'center' },
};
const PATHS = { stroll: [0, 0, 3], stairs: [0, 0, 2], drop: [0, 1, 1.5], zig: [1, 0, 2], sweep: [1, 0, 2], helix: [1, 2, 1.6], double: [1, 2, 1.4], roll: [1, 1, 1.6], sync: [2, 4, 1.4], ladder: [2, 8, 1.3], seesaw: [1, 13, 1.6] };
const PLATES = { plain: [0, 0, 3], saucer: [1, 1, 1.6], fork: [1, 0, 1.2], half: [1, 2, 1.3], slide: [1, 1, 1.6], decoy: [1, 3, 1.5], carousel: [2, 4, 1.2], floor: [1, 2, 1.5], holes: [2, 7, 1.4], parade: [1, 11, 2], whirl: [2, 22, 2] };
const AIRS = { none: [0, 0, 3], vase: [1, 1, 2], gate: [1, 2, 1.4], steam: [1, 3, 1.2], swing: [1, 3, 1.5], center: [1, 4, 1.2], bull: [2, 5, 1], bells: [2, 7, 1.2], stampede: [3, 9, 1.1], gusts: [1, 16, 2], colonnade: [2, 19, 2], zoo: [2, 27, 3] };

export class World {
  constructor(seed, { tour = false, order = null } = {}) {
    this.seed = seed >>> 0; this.tour = tour;
    this.rng = new Rng(hash(this.seed, 4711));
    this.rows = []; this.blocks = []; this.deck = order ? order.slice() : []; this.heading = 0; this.turn = 0; this.lastSpec = '';
    this.rejected = 0; this.unproven = 0;
    this.rows.push({ i: 0, beat: 0, db: 1, t: 0, s: 0, y: 0, hop: 1.5, gx: 0, plates: [{ x: 0, r: 2.0, hw: 2.0, kind: 'platter' }], obs: [], beads: [], wind: 0, block: 0, kind: 'start', turn: 0, tension: 0, rest: true, seed: hash(this.seed, 1) });
    this.block();
  }
  ensure(i) { while (this.rows.length <= i) this.block(); return this.rows[i]; }

  nextPlace(L) {
    if (!this.deck.length) {
      const prev = this.blocks.slice(-3).map((b) => b.id);
      let d = this.rng.shuffle(PLACES.slice());
      if (L === 0) { const first = this.rng.pick(OPENERS); d = [first, ...d.filter((p) => p !== first)]; }
      // keep the dark places apart, and the start of a run in daylight
      for (let n = 0; n < 40; n++) {
        let bad = -1;
        for (let i = 0; i < d.length; i++) {
          if (L === 0 && i < 2 && DARK.has(d[i])) bad = i;
          if (i && DARK.has(d[i]) && DARK.has(d[i - 1])) bad = i;
          if (L > 0 && i < 2 && prev.includes(d[i])) bad = i;
        }
        if (bad < 0) break;
        const lo = L === 0 ? 1 : 0; const j = this.rng.int(lo, d.length - 1); if (bad >= lo) [d[bad], d[j]] = [d[j], d[bad]];
      }
      this.deck = d;
    }
    return this.deck.shift();
  }

  block() {
    const rng = this.rng, L = this.blocks.length, id = this.nextPlace(L);
    // after the first round of places, one place's china turns up under another place's sky
    let sky = id;
    if (L >= PLACES.length && rng.chance(0.75)) { do sky = rng.pick(PLACES); while (sky === id || (this.blocks[L - 1] && this.blocks[L - 1].sky === sky)); }
    const b = { index: L, id, sky, first: this.rows.length - (L === 0 ? 1 : 0), beat0: this.rows.length ? this.rows[this.rows.length - 1].beat : 0, bpm: this.tour ? 122 : 106 + 46 * (1 - Math.exp(-L / 5)), seed: hash(this.seed, 900 + L), gold: L >= 24 }; // two dozen places in, the rooms are gilded
    this.blocks.push(b); this.cur = b;
    const ph = [];
    if (this.tour) {
      if (L > 0) ph.push([1, 0, 'arrive']);
      ph.push(...(L === 0 ? [[4, 0, 'intro'], [4, 0.45], [4, 0.6]] : [[4, 0.75], [4, 0.95, 'sign'], [2, 0.5]]), [1, 0, 'launch']);
    } else if (L === 0) {
      ph.push([6, 0, 'intro'], [6, 0.12], [8, 0.3], [4, 0.1], [4, 0.45], [4, 0.5, 'sign'], [1, 0, 'launch']);
    } else {
      ph.push([1, 0, 'arrive'], [3, 0.1]);
      const sets = 2 + (rng.chance(0.5) ? 1 : 0) + (L > 5 ? 1 : 0);
      for (let k = 0; k < sets; k++) {
        const top = lerp(0.6, 1, (k + 1) / sets);
        ph.push([rng.pick([4, 4, 6]), top * 0.7], [rng.pick([4, 8]), top, k % 2 === 0 ? 'sign' : '']);
        ph.push([rng.pick([3, 4]), 0.08]);
      }
      ph.push([1, 0, 'launch']);
    }
    for (const [n, tension, tag] of ph) this.phrase(n, tension, tag || '');
    b.beats = this.rows[this.rows.length - 1].beat - b.beat0;
  }

  difficulty(tension) {
    const beat = this.rows[this.rows.length - 1].beat + (this.tour ? 170 : 0);
    return clamp((0.05 + 0.9 * (1 - Math.exp(-beat / 400))) * lerp(0.45, 1.05, tension), 0, 1);
  }

  spec(tension, tag) {
    const rng = this.rng, L = this.cur.index + (this.tour ? 5 : 0), sig = SIGN[this.cur.id];
    if (tag === 'intro') return { path: 'intro', plate: 'plain', air: 'none' };
    if (tag === 'arrive') return { path: 'arrive', plate: 'platter', air: 'none' };
    if (tag === 'launch') return { path: 'launch', plate: 'platter', air: 'none' };
    if (tension < 0.2) return { path: rng.pick(['stroll', 'stairs', 'stroll', 'drop']), plate: rng.chance(0.5) ? 'platter' : 'plain', air: 'none', rest: true };
    let budget = clamp(Math.round(tension * (1.15 + L * 0.3)), 1, 4);
    const draw = (table, forced) => {
      if (forced) { budget = Math.max(0, budget - table[forced][0]); return forced; }
      const list = []; for (const k in table) { const [cost, min, w] = table[k]; if (cost <= budget && min <= L) list.push([k, w * (cost ? 1.3 : 0.75)]); }
      const k = rng.weighted(list); budget -= table[k][0]; return k;
    };
    for (let n = 0; n < 6; n++) {
      const s = { path: '', plate: '', air: '' }; const keep = budget; const sign = tag === 'sign';
      const todo = rng.shuffle(['path', 'plate', 'air']);
      if (sign) todo.sort((p, q) => (sig[q] ? 1 : 0) - (sig[p] ? 1 : 0));
      for (const k of todo) s[k] = draw(k === 'path' ? PATHS : k === 'plate' ? PLATES : AIRS, sign ? sig[k] : null);
      const key = s.path + s.plate + s.air;
      const clash = ((s.path === 'roll' || s.path === 'ladder') && (s.plate !== 'plain' && s.plate !== 'saucer')) || (s.air === 'center' && s.plate !== 'plain') || (s.plate === 'fork' && s.air !== 'none' && s.air !== 'steam' && s.air !== 'gusts') || ((s.plate === 'carousel' || s.plate === 'whirl') && s.air !== 'none') || ((s.air === 'steam' || s.air === 'gusts') && (s.path === 'roll' || s.path === 'ladder' || s.path === 'sync'));
      if ((s.plate === 'floor' || s.plate === 'holes') && (s.path === 'double' || s.path === 'roll' || s.path === 'ladder' || s.path === 'sync')) s.path = 'sweep'; if (s.plate === 'floor' && (s.air === 'none' || s.air === 'center')) s.air = 'vase'; if (s.plate === 'holes' && s.air === 'center') s.air = 'none';
      if (!clash && (key !== this.lastSpec || n > 3)) { this.lastSpec = key; return s; }
      budget = keep;
    }
    return { path: 'zig', plate: 'plain', air: 'none' };
  }

  phrase(n, tension, tag) {
    const D = this.difficulty(tension);
    let spec = this.spec(tension, tag), rows = null;
    for (let tries = 0; tries < 14 && !rows; tries++) {
      const ease = clamp(1 - tries * 0.09, 0.2, 1);
      if (tries === 9) spec = { ...spec, air: 'none' };
      if (tries === 12) spec = { path: 'stroll', plate: 'plain', air: 'none' };
      const cand = this.build(n, spec, D * ease, tension, tag, hash(this.rng.s, tries));
      if (this.fair(cand)) rows = cand; else this.rejected++;
    }
    for (let k = 0; !rows && k < 12; k++) { const c = this.build(n, { path: tag === 'arrive' || tag === 'launch' ? tag : k < 6 ? 'stroll' : 'home', plate: 'platter', air: 'none' }, 0, tension, tag, hash(this.rng.s, 100 + k)); if (this.fair(c)) rows = c; }
    if (!rows) { this.unproven++; rows = this.build(n, { path: 'home', plate: 'platter', air: 'none' }, 0, tension, tag, this.rng.s); } // has not happened in 170,000 phrases; the test counts it
    this.rng.next();
    const id = (this.phrases = (this.phrases || 0) + 1);
    for (const r of rows) { r.i = this.rows.length; r.phrase = id; r.spec = spec; this.rows.push(r); }
    this.turn = rows[rows.length - 1].turn;
  }

  // Survivable from anywhere sensible on the last plate, and from every plate that can be chosen on the way.
  fair(rows) {
    const opt = { speed: 6.9, margin: 0.2, obsMargin: 0.15 };
    const prev = this.rows[this.rows.length - 1], prev2 = this.rows[this.rows.length - 2] || prev;
    const all = [prev2, prev, ...rows], last = all.length - 1;
    const p0 = prev.plates.find((p) => !p.cracked && Math.abs(p.gx - prev.gx) < 0.01) || prev.plates[0];
    const w = Math.min(0.75, p0.hw * 0.6);
    const mid = plan(all, 2, last, prev.gx, prev.t, { ...opt, center: 2 });
    if (!mid) return false;
    const from = [prev.gx - w, prev.gx + w]; for (const p of prev.plates) if (!p.cracked && Math.abs(p.gx - prev.gx) > 0.05) from.push(p.gx);
    for (const x of from) if (!plan(all, 2, last, x, prev.t, opt)) return false;
    for (let i = 2; i < last; i++) for (const p of all[i].plates) if (!p.cracked && Math.abs(p.gx - all[i].gx) > 0.05) if (!plan(all, i + 1, last, p.gx, all[i].t, opt)) return false;
    // beads are strung along the line that was found
    const at = (t) => {
      let t0 = prev.t, x0 = prev.gx;
      for (let m = 0; m < mid.cps.length; m++) { const c = mid.cps[m]; if (t <= c.t) { const u = clamp((t - t0) / Math.max(1e-4, c.t - t0), 0, 1), v = u * u * (3 - 2 * u); return lerp(x0, mid.xs[m], v); } t0 = c.t; x0 = mid.xs[m]; }
      return x0;
    };
    for (let i = 2; i <= last; i++) { const a = all[i - 1], b = all[i]; for (const bd of b.beads) if (bd.auto) bd.x = at(a.t + bd.f * (b.t - a.t)); }
    return true;
  }

  build(n, spec, D, tension, tag, seed) {
    const rng = new Rng(seed), out = [], bpm = this.cur.bpm, spb = 60 / bpm;
    let prev = this.rows[this.rows.length - 1], gx = prev.gx, y = prev.y;
    const afterLaunch = prev.kind === 'launch';
    const lat = lerp(1.7, 5.2, D) * spb;            // how far sideways one beat may ask for
    const R = lerp(1.22, 0.8, D);
    const bound = 2.75;
    let dir = gx > 0.4 ? -1 : gx < -0.4 ? 1 : rng.sign(), mom = dir * lat * 0.4;
    const turnT = (spec.path === 'helix' ? rng.sign() * 0.17 : rng.range(-0.09, 0.09)) * (tag === 'intro' ? 0.3 : 1);
    const beadOdds = spec.path === 'intro' ? 1 : tension < 0.2 ? 0.55 : 0.5;
    const beaded = rng.chance(beadOdds);
    // rhythm
    const dbs = [];
    if (spec.path === 'double') { while (n > 0) { const pat = rng.pick([[1, 1, 2], [2, 1, 1], [2, 2]]); for (const d of pat) dbs.push(d); n -= 4; } }
    else if (spec.path === 'roll') { dbs.push(1); n--; while (n > 0) { const k = Math.min(n, rng.int(1, 2)); for (let q = 0; q < k * 2; q++) dbs.push(0.5); n -= k; if (n > 0) { dbs.push(1); n--; } } }
    else if (spec.path === 'sync') { while (n > 0) { dbs.push(...rng.pick([[1, 0.5, 0.5], [0.5, 0.5, 1]])); n -= 2; } }
    else if (spec.path === 'ladder') { while (n > 0) { dbs.push(0.5, 0.5); n--; } }
    else for (let k = 0; k < n; k++) dbs.push(1);
    if (afterLaunch) dbs[0] = 4;
    const look = { carry: spec.plate === 'parade' || spec.plate === 'plain' && this.cur.index + (this.tour ? 4 : 0) >= 2 && tag !== 'arrive' && tag !== 'launch' && !spec.rest && rng.chance(0.3), hang: spec.plate !== 'parade' && this.cur.index >= 3 && rng.chance(0.5), stack: spec.plate !== 'half' && rng.chance(0.2) };
    const slidePer = rng.pick(D > 0.55 ? [4, 2, 4] : [4, 8, 4]), bullDir = rng.sign();
    for (let k = 0; k < dbs.length; k++) {
      const db = dbs[k], L = lat * db, last = k === dbs.length - 1;
      // ---- where the good line goes
      let dy = 0;
      switch (spec.path) {
        case 'intro': gx = k < 4 ? 0 : clamp(gx + [0.6, 0.8, -0.6, -0.9][(k - 4) % 4] * 0.9, -1.4, 1.4); break;
        case 'arrive': gx = clamp(gx * 0.3 + rng.range(-0.5, 0.5), -1, 1); dy = rng.pick([-4.5, -2.5, 2.2]); break;
        case 'home': gx = clamp(gx * 0.3 + rng.range(-0.3, 0.3), -0.8, 0.8); break;
        case 'launch': gx = clamp(gx + clamp(-gx * 0.5, -L * 0.6, L * 0.6), -bound, bound); break;
        case 'zig': { const a = L * rng.range(0.72, 1); if (Math.abs(gx + dir * a) > bound) dir = -dir; gx += dir * a; dir = -dir; break; }
        case 'sweep': { const a = L * rng.range(0.6, 0.85); if (Math.abs(gx + dir * a) > bound) dir = -dir; gx += dir * a; break; }
        case 'ladder': { const a = L * 0.8; if (Math.abs(gx + dir * a) > bound) dir = -dir; gx += dir * a; if (k % 2) dir = -dir; break; }
        default: {
          const t = spec.path === 'roll' && db === 0.5 ? 0.55 : 0.75;
          mom = clamp(mom * 0.5 + rng.range(-1, 1) * L * 0.8 - gx * 0.12, -L * t, L * t);
          if (Math.abs(gx + mom) > bound) mom = -mom; gx += mom;
        }
      }
      if (spec.path === 'stairs') dy = 0.62; else if (spec.path === 'drop') dy = -0.85; else if (spec.path === 'helix') dy = -0.8; else if (spec.path === 'seesaw') dy = k % 2 ? -1.7 : 1.5; else if (spec.path === 'stroll') dy = rng.range(-0.25, 0.25);
      gx = clamp(gx, -bound, bound); y += dy;
      const beat = prev.beat + db, row = {
        beat, db, t: prev.t + db * spb, s: prev.s + db * UNIT, y, hop: hopHeight(db), gx, plates: [], obs: [], beads: [], wind: 0,
        block: this.cur.index, kind: tag === 'arrive' || tag === 'launch' ? tag : 'row', turn: 0, tension, rest: !!spec.rest || tension < 0.2, seed: hash(seed, k + 1), look,
      };
      row.turn = lerp(out.length ? out[out.length - 1].turn : this.turn, turnT, 0.4);
      // ---- what there is to land on
      let r = R * (db === 0.5 ? 0.82 : 1) * (db === 2 ? 1.12 : 1); if (db === 0.5) r = Math.min(r, 0.86);
      const add = (x, rad, kind, more) => { const p = { x, gx: x, r: rad, hw: rad, kind, ...more }; row.plates.push(p); return p; };
      const kind = this.cur.id === 'celadon' && rng.chance(0.5) ? 'bowl' : this.cur.id === 'majolica' && rng.chance(0.4) ? 'tile' : 'plate';
      if (tag === 'arrive') add(gx, 2.0, 'platter');
      else if (tag === 'launch') add(gx, 1.55, 'launch');
      else if (spec.plate === 'platter') add(gx, db === 0.5 ? 0.9 : rng.range(1.55, 1.8), 'platter');
      else if (spec.plate === 'saucer') add(gx, Math.max(0.6, r * 0.72), 'saucer');
      else if (spec.plate === 'floor' || spec.plate === 'holes') {
        row.floor = true; if (last) gx = row.gx = clamp(gx, -1.3, 1.3); const T = 2.1, lane = clamp(Math.round(gx / T), -1, 1), hole = spec.plate === 'holes' && k > 0 && !last; let open = [-1, 0, 1]; if (hole) { open = [lane]; if (D < 0.75 || rng.chance(0.4)) open.push(rng.pick([-1, 0, 1].filter((q) => q !== lane))); gx = row.gx = lane * T; }
        for (const q of [-1, 0, 1]) if (open.includes(q)) { const p = add(q * T, T / 2, 'tile'); p.lane = q; }
      } else if (spec.plate === 'half' && !last) { const side = rng.sign(), rr = r * 1.45; const p = add(gx, rr, 'half', { half: side }); p.hw = rr * 0.5; p.off = side * rr * 0.5; }
      else if ((spec.plate === 'slide' || spec.plate === 'parade') && !(last && D < 0.3)) {
        const amp = lerp(0.6, 1.5, D) * (spec.plate === 'parade' ? 0.75 : rng.range(0.7, 1)), ph = rng.next(), o = amp * Math.sin(2 * Math.PI * (beat / slidePer + ph));
        const x0 = clamp(gx - o, -2.9 + amp, 2.9 - amp); gx = row.gx = x0 + o; const p = add(x0, r, kind, { mv: { amp, per: slidePer, ph } }); p.gx = gx;
      } else if ((spec.plate === 'carousel' || spec.plate === 'whirl') && db >= 1) {
        const amp = 1.3, cx = clamp(gx - rng.sign() * amp, -1.5, 1.5); const near = Math.abs(gx - (cx + amp)) < Math.abs(gx - (cx - amp)) ? 1 : -1;
        const per = spec.plate === 'whirl' ? 2 : rng.pick([4, 8]), ph = 0.25 - beat / per; const rr = Math.min(r, 0.95);
        const a = add(cx, rr, 'saucer', { mv: { amp, per, ph, orbit: true } }), b = add(cx, rr, 'saucer', { mv: { amp, per, ph: ph + 0.5, orbit: true } });
        a.gx = cx + amp; b.gx = cx - amp; gx = row.gx = near > 0 ? a.gx : b.gx;
      } else if (spec.plate === 'fork' && k > 0 && !last) {
        const a = clamp(1.25 + 0.35 * Math.sin(k), 1.1, 1.8), rr = Math.min(r, 0.95); if (k === 1) this.lure = rng.sign();
        add(-a, rr, 'plate'); add(a, rr, 'plate'); const q = row.plates[this.lure < 0 ? 0 : 1]; q.r = q.hw = rr * 0.82; q.kind = 'saucer'; q.lure = true; gx = row.gx = -this.lure * a;
        for (const f of [0.3, 0.5, 0.7]) row.beads.push({ f, x: k === 1 ? lerp(prev.gx, q.x, f) : q.x });
      } else if (spec.plate === 'decoy' && k > 0) {
        const rr = Math.min(r, 0.96); add(gx, rr, kind);
        const gap = 2 * rr + 0.12; for (const sd of rng.shuffle([-1, 1])) { const x = gx + sd * gap; if (Math.abs(x) < 3.3 && (row.plates.length < 2 || D > 0.4)) add(x, rr, 'plate', { cracked: true }); }
      } else add(gx, r, kind);
      // ---- what there is to avoid
      const air = spec.air === 'zoo' ? ['vase', 'bells', 'gate', 'bull'][(k + (seed % 4)) % 4] : spec.air;
      const xm = (prev.gx + gx) / 2, sm = (prev.s + row.s) / 2, clear = lerp(0.62, 0.3, D), canAir = db >= 1 && db <= 2 && !last;
      if (air === 'vase' && canAir && (k % 2 === 1 || D > 0.45 || spec.plate === 'floor')) {
        const rad = rng.range(0.42, 0.62); row.obs.push({ s: sm, x: clamp(xm + rng.range(-0.55, 0.55), -2.6, 2.6), r: rad, h: rng.range(2.6, 3.3), model: 'vase', seed: rng.int(0, 1e6) });
      } else if ((air === 'colonnade' && canAir) || (air === 'gate' && canAir && (k % 2 === 1 || spec.air === 'zoo'))) {
        const xg = clamp(xm + rng.range(-1, 1) * lat * 0.3, -1.8, 1.8), rad = 0.4, half = MARBLE + clear + rad;
        for (const sd of [-1, 1]) row.obs.push({ s: sm, x: xg + sd * half, r: rad, h: 3.4, model: 'pillar', gate: true, seed: 7 });
      } else if ((air === 'swing' || air === 'bells') && canAir && (air === 'bells' || k % 2 === 1 || D > 0.5)) {
        const per = rng.pick([4, 4, 2]), amp = rng.range(1.6, 2.4), rad = 0.55, sd = rng.sign(), bp = prev.beat + db / 2;
        const want = clamp(xm + sd * (rad + MARBLE + clear + rng.range(-0.25, 0.2)), -3, 3), q = clamp(want / amp, -0.95, 0.95);
        row.obs.push({ s: sm, x: want - amp * q, r: rad, h: 9, model: 'swing', mv: { type: 'swing', amp, per, ph: Math.asin(q) / (2 * Math.PI) - bp / per }, seed: rng.int(0, 1e6) });
      } else if (db === 1 && ((air === 'bull' && k >= Math.min(2, dbs.length - 1) && !out.some((r) => r.obs.length)) || (air === 'stampede' && k % 2 === 1))) {
        const v = 3.7 * bullDir * (air === 'stampede' && k % 4 === 3 ? -1 : 1), sd = xm > 0.3 ? -1 : xm < -0.3 ? 1 : rng.sign(), bp = prev.beat + db / 2;
        row.obs.push({ s: sm, x: clamp(xm + sd * (1.0 + MARBLE + clear + 0.15), -3.2, 3.2), r: 0.95, h: 3, model: 'bull', mv: { type: 'run', v, beat: bp }, seed: 1 });
      } else if (air === 'center' && db >= 1 && k % 2 === 1 && !last) {
        const p = row.plates[0]; p.kind = 'platter'; const c = clamp(p.x, -1, 1); p.r = p.hw = 1.95; p.x = c; row.obs.push({ s: row.s, x: c, r: 0.52, h: 1.5, model: 'center', seed: rng.int(0, 1e6) });
        gx = c + (gx >= c ? 1 : -1) * 1.3; row.gx = gx; p.gx = gx;
      }
      if ((air === 'steam' || air === 'gusts') && db >= 1 && k > 0) { if (k === 1) this.gust = rng.sign() * lerp(0.5, 1.0, D); else if (air === 'gusts') this.gust = -this.gust; row.wind = this.gust; }
      // ---- beads
      if (beaded && spec.plate !== 'fork' && (tag === 'intro' ? k < 5 : k % 4 !== 3)) { const fs = db === 0.5 ? [0.5] : db === 1 ? [0.27, 0.5, 0.73] : [0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86]; for (const f of fs) row.beads.push({ f, x: 0, auto: true }); }
      if (db === 4) { const w = rng.sign() * rng.range(1.2, 1.9); for (let q = 0; q < 13; q++) { const f = 0.14 + q * 0.06; row.beads.push({ f, x: lerp(prev.gx, gx, f) + w * Math.sin(f * Math.PI * 2) }); } }
      out.push(row); prev = row;
    }
    return out;
  }
}
