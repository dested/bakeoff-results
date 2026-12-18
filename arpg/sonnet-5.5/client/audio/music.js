// Generative music + ambience engine.  A Zone owns a beat clock, a chord timeline (Markov progression),
// a set of layers (pads, drones, melodies, arpeggios, percussion, event one-shots) and continuous ambience beds.
// Everything is scheduled ahead of time from a ~100ms timer (see Music.tick) and crossfades between zones.
import { mulberry32, hashStr, clamp, lerp, smooth, makeV, subVoice, lfoTo, runSrc, rr, mtof, crackle, dbToGain } from './toolbox.js';
import * as I from './instruments.js';
import { MIX } from './mix.js';

const mod = (a, n) => ((a % n) + n) % n;
const pv = (V, p) => { if (!p) return V; const W = Object.create(V); W.pan = p; return W; };
export const SCALES = {
  dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmMinor: [0, 2, 3, 5, 7, 8, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
};
const wpick = (rng, list) => {
  let tot = 0; for (const [, w] of list) tot += w;
  let r = rng() * tot;
  for (const [v, w] of list) { r -= w; if (r <= 0) return v; }
  return list[list.length - 1][0];
};
const rpick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];
const rint = (rng, [a, b]) => a + Math.floor(rng() * (b - a + 1));

// =====================================================================  ZONE
class Zone {
  constructor(M, key, cfg, o) {
    const E = M.E, ctx = E.ctx;
    this.M = M; this.E = E; this.ctx = ctx; this.key = key; this.cfg = cfg;
    this.rng = mulberry32(o.seed >>> 0);
    this.bpm = o.bpm ?? cfg.bpm; this.beat = 60 / this.bpm; this.bpb = cfg.beatsPerBar ?? 4;
    this.t0 = o.t0;
    this.root = o.root ?? cfg.root; this.scale = SCALES[cfg.scale];
    this.reg = new Set();
    this.dead = false; this.retired = false; this.intensity = 0; this.killAt = 0;
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.nodes = [];
    const mk = (v) => { const n = g(v); this.nodes.push(n); return n; };
    this.musOut = mk(o.instant ? 1 : 0); this.ambOut = mk(o.instant ? 1 : 0);
    this.musRev = mk(o.instant ? 1 : 0); this.ambRev = mk(o.instant ? 1 : 0);
    this.musOut.connect(E.musicBus); this.ambOut.connect(E.ambBus);
    this.musRev.connect(E.musicRevIn); this.ambRev.connect(E.ambRevIn);
    this.fadeInfo = { t: o.t0 - 1, dur: 0.001, from: o.instant ? 1 : 0, to: o.instant ? 1 : 0 };
    this.calib = !!o.calib; this.solo = o.solo || null;
    const mixz = (this.calib ? null : MIX[o.mixKey || key]) || {};
    const gain = this.calib ? 1 : (mixz.gain ?? cfg.gain ?? 1);
    const ambGain = this.calib ? 1 : (mixz.ambGain ?? cfg.ambGain ?? 1);
    this.mix = mk(gain); this.mix.connect(this.musOut);
    this.ambMix = mk(ambGain); this.ambMix.connect(this.ambOut);
    this.bedOut = mk(this.calib ? 1 : dbToGain(mixz.bed ?? 0)); this.bedOut.connect(this.ambMix);
    this.darkGain = mk(0); this.darkGain.connect(this.mix);
    this.pulseGain = mk(0); this.pulseGain.connect(this.mix);
    this.gateLast = { dark: 0, pulse: 0 };
    // optional feedback echo (dub-style bells / flute)
    this.echoIn = null;
    if (cfg.echo) {
      const e = cfg.echo;
      this.echoIn = mk(1);
      const dl = ctx.createDelay(3); dl.delayTime.value = e.time * this.beat;
      const fb = mk(e.fb ?? 0.35), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = e.lp ?? 2400;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 250;
      const out = mk(e.level ?? 0.6);
      this.echoIn.connect(dl); dl.connect(lp); lp.connect(hp); hp.connect(fb); fb.connect(dl); hp.connect(out);
      out.connect(this.mix);
      const rs = mk(0.4 * gain); out.connect(rs); rs.connect(this.musRev);
      this.nodes.push(dl, lp, hp);
    }
    const w = (cfg.wet ?? 1) * gain;
    const V = (out, rev, echo, wet) => makeV(E, out, rev, { rng: this.rng, reg: this.reg, echo, wet });
    this.V = V(this.mix, this.musRev, this.echoIn, w);
    this.Vd = V(this.darkGain, this.musRev, null, w);
    this.Vp = V(this.pulseGain, this.musRev, null, w);
    this.Va = V(this.ambMix, this.ambRev, null, (cfg.ambWet ?? 1) * ambGain);
    if (o.ambience === false) { this.ambMix.gain.value = 0; this.Va.wet = 0; }
    this.chords = [];
    this.layers = [];
    cfg.layers.forEach((mkLayer, i) => {
      const L = mkLayer(this);
      const db = this.calib ? 0 : (mixz.layers ? mixz.layers[i] ?? 0 : 0), gm = dbToGain(db);
      const lv = (base, dest) => { const n = mk(gm); n.connect(dest); const W = Object.create(base); W.out = n; W.gm = gm; return W; };
      L.vs = [lv(this.V, this.mix), lv(this.Vd, this.darkGain), lv(this.Vp, this.pulseGain), lv(this.Va, this.ambMix)];
      L.muted = !!(this.solo && !this.solo.includes(i));
      this.layers.push(L);
    });
    if (o.ambience !== false && (!this.solo || this.solo.includes('bed'))) for (const bed of cfg.beds || []) bed(this);
    if (!o.instant) this.fade(o.t0, o.fade ?? 3, true);
  }
  time(beat) { return this.t0 + beat * this.beat; }
  degMidi(deg) { return this.root + 12 * Math.floor(deg / 7) + this.scale[mod(deg, 7)]; }

  // ---- chords
  nextChord() {
    const cfg = this.cfg, last = this.chords[this.chords.length - 1], rng = this.rng;
    let deg;
    if (!last) deg = cfg.start ?? 0;
    else {
      const tr = cfg.trans[last.deg] || cfg.trans[cfg.start ?? 0];
      deg = wpick(rng, tr.filter(([d]) => d !== last.deg).length ? tr.filter(([d]) => d !== last.deg) : tr);
    }
    const bars = rpick(rng, cfg.bars);
    const steps = [0, 2, 4];
    if (cfg.sevenths && rng() < cfg.sevenths) steps.push(6);
    else if (cfg.ninths && rng() < cfg.ninths) steps.push(8);
    this.chords.push({ start: last ? last.start + last.len : 0, len: bars * this.bpb, deg, steps });
  }
  ensureChords(beat) { while (!this.chords.length || this.chords[this.chords.length - 1].start + this.chords[this.chords.length - 1].len <= beat) this.nextChord(); }
  chordAt(beat) {
    this.ensureChords(beat);
    for (let i = this.chords.length - 1; i >= 0; i--) if (this.chords[i].start <= beat) return this.chords[i];
    return this.chords[0];
  }
  isChordDeg(chord, deg) { return chord.steps.some((s) => mod(s, 7) === mod(deg - chord.deg, 7)); }
  voice(chord, lo, hi, steps, prev) {
    const pcs = steps.map((s) => mod(this.degMidi(chord.deg + s), 12));
    const center = prev && prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : (lo + hi) / 2;
    const out = [];
    for (const pc of pcs) {
      let best = -1;
      for (let m = lo; m <= hi; m++) if (mod(m, 12) === pc && (best < 0 || Math.abs(m - center) < Math.abs(best - center))) best = m;
      if (best >= 0 && !out.includes(best)) out.push(best);
    }
    return out.sort((a, b) => a - b);
  }

  // ---- fades
  level(now) {
    const f = this.fadeInfo, u = clamp((now - f.t) / f.dur, 0, 1);
    return f.to > f.from ? f.from + (f.to - f.from) * Math.sin(u * Math.PI / 2) : f.from * Math.cos(u * Math.PI / 2) + f.to * (1 - Math.cos(u * Math.PI / 2));
  }
  fade(now, sec, toward) {
    const v0 = this.level(now), v1 = toward ? 1 : 0;
    this.fadeInfo = { t: now, dur: sec, from: v0, to: v1 };
    const n = 48, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      curve[i] = v1 > v0 ? v0 + (v1 - v0) * Math.sin(u * Math.PI / 2) : v0 * Math.cos(u * Math.PI / 2);
    }
    for (const p of [this.musOut.gain, this.ambOut.gain, this.musRev.gain, this.ambRev.gain]) {
      p.cancelScheduledValues(now);
      p.setValueCurveAtTime(curve, now, sec);
    }
  }

  updateGates(now) {
    const cfg = this.cfg, I = this.intensity;
    const d = smooth((I - 0.12) / 0.5) * (cfg.darkLevel ?? 1), p = smooth((I - 0.25) / 0.4) * (cfg.pulseLevel ?? 1);
    if (Math.abs(d - this.gateLast.dark) > 0.02 || (d === 0 && this.gateLast.dark !== 0)) { this.darkGain.gain.setTargetAtTime(d, now, 0.7); this.gateLast.dark = d; }
    if (Math.abs(p - this.gateLast.pulse) > 0.02 || (p === 0 && this.gateLast.pulse !== 0)) { this.pulseGain.gain.setTargetAtTime(p, now, 0.5); this.gateLast.pulse = p; }
  }

  advance(now, hidden) {
    const nowBeat = (now - this.t0) / this.beat;
    const scale = hidden ? 2 : 1;
    const sv = [this.V, this.Vd, this.Vp, this.Va];
    let maxTo = 0;
    for (const L of this.layers) {
      if (L.muted) continue;
      const from = Math.max(L.done ?? 0, nowBeat - 1);
      const to = (now + (L.look ?? 2.4) * scale - this.t0) / this.beat;
      if (to <= from) continue;
      this.ensureChords(to + 2);
      [this.V, this.Vd, this.Vp, this.Va] = L.vs;
      L.tick(this, from, to);
      L.done = to;
      if (to > maxTo) maxTo = to;
    }
    [this.V, this.Vd, this.Vp, this.Va] = sv;
    // prune old chords
    const lo = nowBeat - 12;
    while (this.chords.length > 4 && this.chords[1].start < lo) this.chords.shift();
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    for (const s of [...this.reg]) { try { s.stop(); } catch (e) { /* */ } try { s.disconnect(); } catch (e) { /* */ } }
    this.reg.clear();
    for (const n of this.nodes) { try { n.disconnect(); } catch (e) { /* */ } }
  }
}

// =====================================================================  LAYERS
// Pad / drone / chord-start notes
function chordLayer(o) {
  return () => {
    const L = {
      prev: null, played: new WeakSet(), label: 'chord:' + (o.inst.name || '?') + (o.dark ? ':dark' : ''), lvl: o.lvl ?? -21,
      tick(Z, from, to) {
        const V = o.dark ? Z.Vd : Z.V;
        const nowBeat = (Z.M.nowT - Z.t0) / Z.beat;
        for (const c of Z.chords) {
          const end = c.start + c.len;
          if (c.start >= to || end <= Math.max(from, nowBeat)) continue;
          if (L.played.has(c)) continue;
          if (o.dark) { if (Z.intensity < 0.06) continue; }   // dark layers start lazily (also mid-chord) once intensity rises
          else if (c.start < from) continue;
          L.played.add(c);
          if (o.prob !== undefined && Z.rng() > o.prob) continue;
          const steps = o.use ? o.use.map((i) => c.steps[i]).filter((x) => x !== undefined) : c.steps.slice(0, o.count ?? 3);
          const notes = Z.voice(c, o.lo, o.hi, steps, L.prev);
          L.prev = notes;
          if (o.extra) for (const off of o.extra) notes.push(Z.degMidi(c.deg) - 12 * Math.floor((Z.degMidi(c.deg) - (o.extraLo ?? o.lo)) / 12) + off);
          const t = o.dark ? Math.max(Z.time(c.start), Z.M.nowT + 0.05) : Z.time(c.start);
          const dur = (Z.time(end) - t) * (o.durMul ?? 1);
          if (dur < 0.5) continue;
          const flip = Z.rng() < 0.5 ? -1 : 1, spread = o.spread ?? 0.4;
          notes.forEach((m, i) => {
            const tt = t + i * (o.stagger ?? 0) + (o.jitter ? Z.rng() * o.jitter : 0);
            if (Z.M.trace) Z.M.trace.push([L.label, +(tt - Z.t0).toFixed(2), m, +dur.toFixed(2)]);
            const pn = notes.length > 1 ? (i / (notes.length - 1) - 0.5) * 2 * spread * flip : 0;
            o.inst(pv(V, pn), tt, m, dur, (o.vel ?? 0.8) * (0.85 + 0.3 * Z.rng()), o.opts || {});
          });
        }
      },
    };
    return L;
  };
}

// Random-walk melody with phrases, motif repetition and rests
function melodyLayer(o) {
  return (Z) => {
    const lo = (() => { let d = -21; while (Z.degMidi(d) < o.lo) d++; return d; })();
    const hi = (() => { let d = 28; while (Z.degMidi(d) > o.hi) d--; return d; })();
    const mid = (lo + hi) / 2;
    const STEP = { '-3': 0.05, '-2': 0.15, '-1': 0.27, '0': 0.07, '1': 0.27, '2': 0.15, '3': 0.05, '4': 0.01, '-4': 0.01 };
    const L = {
      next: o.first ?? 3, deg: Math.round(mid), motif: null, label: 'melody:' + (o.inst.name || '?'), lvl: o.lvl ?? -18,
      build(Z, start) {
        const rng = Z.rng, n = rint(rng, o.len);
        let replay = null;
        if (L.motif && L.motif.length >= 3 && rng() < (o.repeat ?? 0.3)) {
          replay = L.motif.map((m) => ({ ...m }));
          if (rng() < 0.6) { const k = 1 + Math.floor(rng() * (replay.length - 1)); replay[k].di += rng() < 0.5 ? 1 : -1; }
        }
        const N = replay ? replay.length : n;
        const chord0 = Z.chordAt(start);
        // starting degree: a chord tone near the register centre (replays are re-centred so motifs do not creep upward)
        const aim = replay ? mid - replay.reduce((a, m) => a + m.di, 0) / 2 : L.deg * 0.5 + mid * 0.5;
        let d = Math.round(aim), bestScore = -1;
        for (let c = lo; c <= hi; c++) {
          if (!Z.isChordDeg(chord0, c)) continue;
          const sc = Math.exp(-Math.abs(c - aim) * 0.5) * (0.4 + rng());
          if (sc > bestScore) { bestScore = sc; d = c; }
        }
        let beat = start, prev = d, lastStep = 0;
        const notes = [], deltas = [];
        for (let i = 0; i < N; i++) {
          const chord = Z.chordAt(beat);
          if (i > 0) {
            if (replay) { let nd = prev + replay[i].di; if (nd > hi || nd < lo) nd = prev - replay[i].di; d = clamp(nd, lo, hi); }
            else {
              const strong = Math.abs(beat - Math.round(beat / 2) * 2) < 0.01, last = i === N - 1;
              const cands = [];
              for (let st = -4; st <= 4; st++) {
                const c = prev + st; if (c < lo || c > hi) continue;
                const base = STEP[st] ?? 0; if (!base) continue;
                let w = base;
                const isC = Z.isChordDeg(chord, c);
                if (last) w *= isC ? (mod(c - chord.deg, 7) === 0 || mod(c - chord.deg, 7) === 4 ? 6 : 3.5) : 0.25;
                else if (strong) w *= isC ? 3.2 : 1;
                else w *= isC ? 1.4 : 1;
                if (st === 0) w *= 0.4;
                if (Math.sign(st) === Math.sign(lastStep) && st !== 0) w *= 1.25;
                w *= Math.exp(-Math.abs(c - mid) * (o.center ?? 0.14));
                cands.push([c, w, st]);
              }
              if (!cands.length) cands.push([clamp(prev, lo, hi), 1, 0]);
              const pick = wpick(rng, cands.map(([c, w]) => [c, w]));
              lastStep = pick - prev; d = pick;
            }
          }
          let dur = replay ? replay[i].dur : rpick(rng, o.durs);
          if (i === N - 1) dur = Math.max(dur, 1) * (o.endMul ?? 1.6);
          notes.push({ beat, dur, midi: Z.degMidi(d), vel: (o.vel ?? 0.8) * (0.75 + 0.35 * rng()), deg: d, last: i === N - 1 });
          deltas.push({ di: d - prev, dur: replay ? replay[i].dur : (i === N - 1 ? 1 : dur) });
          prev = d;
          beat += dur + (!replay && rng() < (o.gap ?? 0) ? rpick(rng, [0.5, 1]) : 0);
        }
        L.deg = prev;
        if (!replay) L.motif = deltas;
        return { notes, end: beat };
      },
      tick(Z, from, to) {
        if (L.next < from) L.next = from + 1;
        while (L.next < to) {
          const ph = L.build(Z, L.next);
          const pn = (Z.rng() * 2 - 1) * (o.pan ?? 0.22);
          for (const nt of ph.notes) {
            const t = Z.time(nt.beat) + (Z.rng() - 0.5) * 0.02;
            if (t < Z.M.nowT - 0.1) continue;
            if (Z.M.trace) Z.M.trace.push([L.label, +(t - Z.t0).toFixed(2), nt.midi, +(nt.dur * Z.beat).toFixed(2)]);
            o.inst(pv(Z.V, pn), t, nt.midi, nt.dur * Z.beat, nt.vel, o.opts || {});
            if (o.accent && nt.last && Z.rng() < (o.accent.prob ?? 0.5)) o.accent.inst(pv(Z.V, -pn * 1.5), t + (o.accent.delay ?? 0.02), nt.midi + (o.accent.shift ?? 12), nt.dur * Z.beat, nt.vel * (o.accent.vel ?? 0.5), o.accent.opts || {});
          }
          L.next = ph.end + rpick(Z.rng, o.rest);
        }
      },
    };
    return L;
  };
}

// Step-sequenced notes (bass, arpeggio, pulse). fn(Z, L, beat, k, chord) -> {midi, vel, dur?}|null
function stepLayer(o) {
  return (Z) => {
    const L = {
      chord: null, bar: -1, pat: null, silent: false, tones: null, label: 'step:' + (o.label || o.inst.name || '?') + (o.pulse ? ':pulse' : ''), lvl: o.lvl ?? -23, look: o.gate || o.pulse ? 1.0 : 2.4,
      tick(Z, from, to) {
        const k0 = Math.ceil(from / o.step - 1e-6), k1 = Math.ceil(to / o.step - 1e-6);
        const V = o.pulse ? Z.Vp : o.dark ? Z.Vd : Z.V;
        for (let k = k0; k < k1; k++) {
          const b = k * o.step, chord = Z.chordAt(b);
          if (chord !== L.chord) { L.chord = chord; if (o.onChord) o.onChord(Z, L, chord); }
          const bar = Math.floor(b / Z.bpb);
          if (bar !== L.bar) { L.bar = bar; if (o.onBar) o.onBar(Z, L, bar); }
          if (o.gate && Z.intensity < o.gate) continue;
          const ev = o.fn(Z, L, b, k, chord);
          if (!ev) continue;
          const t = Z.time(b) + (Z.rng() - 0.5) * (o.hum ?? 0.01);
          if (Z.M.trace) Z.M.trace.push([L.label, +(t - Z.t0).toFixed(2), ev.midi, +((ev.dur ?? o.step) * Z.beat).toFixed(2)]);
          o.inst(pv(V, o.pan ? (Z.rng() * 2 - 1) * o.pan : 0), t, ev.midi, (ev.dur ?? o.step) * Z.beat, ev.vel, o.opts || {});
        }
      },
    };
    return L;
  };
}

function arpLayer(o) {
  const templates = [[0, 1, 2, 1, 3, 2, 1, 2], [0, 2, 1, 3, 2, 4, 3, 1], [0, 1, 2, 3, 2, 1, 2, 0], [0, 2, 3, 2, 1, 2, 4, 2], [2, 0, 1, 2, 3, 1, 2, 4]];
  return stepLayer({
    step: o.step ?? 0.5, inst: o.inst, opts: o.opts, hum: 0.014, pan: o.pan ?? 0.35,
    onChord(Z, L, chord) {
      L.tones = [];
      for (let m = o.lo; m <= o.hi; m++) { const pc = mod(m, 12); if (chord.steps.some((s) => mod(Z.degMidi(chord.deg + s), 12) === pc)) L.tones.push(m); }
      const tpl = rpick(Z.rng, templates);
      L.pat = tpl.map((x, i) => (i % 4 !== 0 && Z.rng() < (o.rest ?? 0.25) ? null : x));
      L.base = Math.floor(Z.rng() * Math.max(1, L.tones.length - 5));
    },
    onBar(Z, L) {
      L.silent = Z.rng() < (o.barRest ?? 0.15);
      if (L.pat && Z.rng() < 0.5) { const i = 1 + Math.floor(Z.rng() * 7); L.pat[i] = Z.rng() < 0.25 ? null : Math.max(0, Math.min(5, (L.pat[i] ?? 1) + (Z.rng() < 0.5 ? -1 : 1))); }
    },
    fn(Z, L, b, k) {
      if (L.silent || !L.tones || !L.tones.length) return null;
      const i = Math.round(b / (o.step ?? 0.5));
      const x = L.pat[i % L.pat.length];
      if (x === null || x === undefined) return null;
      const m = L.tones[Math.min(L.tones.length - 1, L.base + x)];
      return { midi: m, vel: (o.vel ?? 0.6) * (i % 4 === 0 ? 1 : 0.7) * (0.8 + 0.4 * Z.rng()) };
    },
  });
}

// Percussion with intensity-driven density, per-bar variation (drops, fills)
const STYLES = {
  folk(s, I, r, L) {
    const h = [];
    if (s === 0) h.push(['kick', 1]);
    else if (s === 10 && I > 0.3 && r() < 0.6) h.push(['kick', 0.7]);
    else if (s === 7 && I > 0.6 && r() < 0.35) h.push(['kick', 0.6]);
    if ((s === 4 || s === 12) && I > 0.35) h.push(['rim', 0.8]);
    if (s % 2 === 0 && I > 0.15 && r() < 0.92) h.push(['shaker', s % 4 === 2 ? 0.8 : 0.5]);
    else if (s % 2 === 1 && I > 0.55 && r() < 0.5) h.push(['shaker', 0.3]);
    if (s === 8 && I > 0.5 && r() < 0.6) h.push(['tom', 0.6]);
    if (L.fill && s >= 13 && I > 0.5) h.push(['tom', 0.4 + (s - 13) * 0.12]);
    return h;
  },
  tribal(s, I, r, L) {
    const h = [];
    if (s === 0) h.push(['tom', 1]);
    if (s === 6 && I > 0.3 && r() < 0.7) h.push(['tom', 0.6]);
    if (s === 10 && I > 0.2 && r() < 0.8) h.push(['tom', 0.8]);
    if (s === 13 && I > 0.5 && r() < 0.5) h.push(['tom', 0.5]);
    if ((s === 4 || s === 12) && I > 0.45 && r() < 0.7) h.push(['wood', 0.6]);
    if (s % 4 === 2 && I > 0.6 && r() < 0.5) h.push(['shaker', 0.5]);
    if (L.fill && s >= 12 && I > 0.5) h.push(['tom', 0.4 + (s - 12) * 0.1]);
    return h;
  },
  industrial(s, I, r, L) {
    const h = [];
    if (s === 0) h.push(['kick', 1]);
    if (s === 8 && I > 0.3) h.push(['kick', 0.8]);
    if ((s === 4 || s === 12) && I > 0.4 && r() < 0.75) h.push(['metal', 0.7]);
    if (s % 4 === 2 && I > 0.35 && r() < 0.5) h.push(['steam', 0.6]);
    if (s === 11 && I > 0.6 && r() < 0.6) h.push(['tom', 0.6]);
    if (L.fill && s >= 12 && I > 0.5) h.push(['tom', 0.4 + (s - 12) * 0.1]);
    return h;
  },
  taiko(s, I, r, L) {
    const h = [];
    if (s === 0) h.push(['taiko', 1]);
    if (s === 8 && I > 0.15 && r() < 0.85) h.push(['taiko', 0.8]);
    if ((s === 6 || s === 14) && I > 0.4 && r() < 0.6) h.push(['tom', 0.6]);
    if (s === 10 && I > 0.5 && r() < 0.7) h.push(['taiko', 0.7]);
    if (I > 0.75 && s % 4 === 0 && s !== 0 && s !== 8) h.push(['taiko', 0.5]);
    if (L.fill && s >= 12 && I > 0.4) h.push(['taiko', 0.4 + (s - 12) * 0.12]);
    if (s % 4 === 2 && I > 0.6 && r() < 0.5) h.push(['shaker', 0.4]);
    return h;
  },
  boss(s, I, r, L) {
    const h = [];
    if (s === 0) h.push(['taiko', 1]);
    if (s === 8) h.push(['taiko', 0.75]);
    if (s === 4 || s === 12) h.push(['taiko', 0.38]);
    if ((s === 6 || s === 14) && r() < 0.45) h.push(['tom', 0.55]);
    if (s === 10 && r() < 0.5) h.push(['taiko', 0.6]);
    if (L.fill && s >= 8 && s % 2 === 0) h.push(['taiko', 0.35 + (s - 8) * 0.07]);
    if (I > 0.6 && s % 2 === 1 && r() < 0.35) h.push(['tom', 0.3]);
    return h;
  },
};
const PERC_PAN = { shaker: 0.55, rim: 0.4, wood: 0.4, steam: 0.5, metal: 0.3, tom: 0.2 };
function percLayer(o) {
  return () => {
    const L = {
      bar: -1, drop: false, fill: false, look: 1.0, label: 'perc:' + o.style, lvl: o.lvl ?? -14,
      tick(Z, from, to) {
        const k0 = Math.ceil(from * 4 - 1e-6), k1 = Math.ceil(to * 4 - 1e-6);
        const style = STYLES[o.style], rng = Z.rng;
        for (let k = k0; k < k1; k++) {
          const s = mod(k, 16), bar = Math.floor(k / 16);
          if (bar !== L.bar) { L.bar = bar; L.drop = rng() < 0.06; L.fill = rng() < 0.18 || mod(bar, 8) === 7; }
          const Iv = Math.max(Z.intensity, o.floor ?? 0);
          if (Iv < 0.08 || (L.drop && s !== 0)) continue;
          const b = k / 4;
          for (const [name, vel] of style(s, Iv, rng, L)) {
            const fn = o.kit[name]; if (!fn) continue;
            const t = Z.time(b) + (rng() - 0.5) * 0.012;
            fn(pv(Z.V, PERC_PAN[name] ? (rng() * 2 - 1) * PERC_PAN[name] : 0), t, vel * (0.45 + 0.55 * Iv) * (0.85 + 0.3 * rng()) * (o.vel ?? 1));
          }
        }
      },
    };
    return L;
  };
}

// Poisson (or periodic) event one-shots: [{rate, fn(Z,t), first:[a,b], min, every}]
function eventsLayer(list) {
  return (Z) => {
    const st = list.map((e) => ({ e, next: Z.t0 + (e.first ? rr({ rng: Z.rng }, e.first[0], e.first[1]) : -Math.log(1 - Z.rng()) / e.rate) }));
    return {
      label: 'event:' + (list[0].label || '?'), lvl: list[0].lvl ?? -28,
      tick(Z, from, to) {
        const tf = Z.time(from), tt = Z.time(to);
        for (const s of st) {
          let guard = 0;
          while (s.next < tt && guard++ < 50) {
            if (s.next >= tf - 0.25) s.e.fn(Z, Math.max(s.next, Z.M.nowT + 0.02));
            s.next += (s.e.every ? s.e.every * (0.9 + 0.2 * Z.rng()) : -Math.log(1 - Z.rng()) / s.e.rate) + (s.e.min ?? 0);
          }
        }
      },
    };
  };
}
const ambVoice = (Z, o) => subVoice(Z.Va, o);

// =====================================================================  BEDS (continuous ambience)
function bedSrc(Z, color) {
  const s = Z.ctx.createBufferSource(); s.buffer = Z.E.noise[color]; s.loop = true;
  runSrc(Z.Va, s, Z.t0, undefined, Z.rng() * 3.5);
  return s;
}
function bedChain(Z, color, type, f, q, level, o = {}) {
  const ctx = Z.ctx, V = Z.Va, t0 = Z.t0, rng = Z.rng;
  const s = bedSrc(Z, color);
  const bq = ctx.createBiquadFilter(); bq.type = type; bq.frequency.value = f; bq.Q.value = q;
  const g = ctx.createGain(); g.gain.value = level * (o.base ?? 0.6);
  s.connect(bq); bq.connect(g); g.connect(Z.bedOut);
  Z.nodes.push(bq, g);
  if (o.fl) lfoTo(V, t0, undefined, bq.frequency, o.fl[0] * (0.8 + 0.4 * rng()), o.fl[1]);
  if (o.gl) lfoTo(V, t0, undefined, g.gain, o.gl[0] * (0.8 + 0.4 * rng()), level * o.gl[1]);
  return { s, bq, g };
}
const bedWind = (level, o = {}) => (Z) => {
  const f = o.f ?? 500;
  bedChain(Z, 'pink', 'bandpass', f, o.q ?? 0.6, level, { fl: [0.043, f * 0.5], gl: [0.071, 0.4] });
  bedChain(Z, 'pink', 'bandpass', f * 0.45, 0.8, level * 0.8, { fl: [0.031, f * 0.2], gl: [0.057, 0.5] });
  bedChain(Z, 'white', 'bandpass', 2600, 0.5, level * 0.22, { fl: [0.05, 700], gl: [0.083, 0.8] });
  if (o.whistle) {
    const w = bedChain(Z, 'white', 'bandpass', o.whistle, 22, level * 0.55, { fl: [0.037, o.whistle * 0.12], gl: [0.061, 0.95] });
  }
};
const bedWater = (level) => (Z) => {
  bedChain(Z, 'brown', 'lowpass', 320, 0.7, level, { gl: [0.12, 0.6] });
  bedChain(Z, 'pink', 'bandpass', 1300, 2.5, level * 0.18, { fl: [0.2, 300], gl: [0.17, 0.9] });
  bedChain(Z, 'pink', 'bandpass', 380, 1.6, level * 0.5, { fl: [0.07, 80], gl: [0.05, 0.6] }); // reeds
  bedChain(Z, 'pink', 'bandpass', 3200, 0.7, level * 0.1, { gl: [0.11, 0.9] });
};
const bedLava = (level) => (Z) => {
  bedChain(Z, 'brown', 'lowpass', 130, 0.9, level * 1.6, { fl: [0.04, 40], gl: [0.06, 0.35] });
  bedChain(Z, 'brown', 'lowpass', 55, 1.2, level * 1.4, { gl: [0.03, 0.4] });
  bedChain(Z, 'pink', 'bandpass', 420, 1.2, level * 0.25, { fl: [0.09, 120], gl: [0.13, 0.7] });
};
const bedDeep = (level) => (Z) => {
  bedChain(Z, 'brown', 'lowpass', 200, 0.8, level * 1.6, { fl: [0.03, 60], gl: [0.045, 0.45] });
  bedChain(Z, 'pink', 'bandpass', 140, 1.0, level * 0.8, { fl: [0.05, 40], gl: [0.037, 0.6] });
  bedChain(Z, 'white', 'bandpass', 700, 18, level * 0.18, { fl: [0.021, 80], gl: [0.047, 0.9] });
};

// =====================================================================  ZONE CONFIGS
const kitFolk = (o = {}) => ({
  kick: (V, t, v) => I.kick(V, t, v * 0.85, { f: 110, f2: 52, d: 0.25 }),
  tom: (V, t, v) => I.tom(V, t, v * 0.9, { f: 130, d: 0.35 }),
  rim: (V, t, v) => I.rim(V, t, v),
  shaker: (V, t, v) => I.shaker(V, t, v),
  ...o,
});
const pan = (Z, a = 0.85) => rr(Z, -a, a);
// one event type per layer so that each gets its own calibrated level
const ev = (label, lvl, rate, fn, extra = {}) => eventsLayer([{ label, lvl, rate, fn, ...extra }]);
const chordRoot = (Z, c, lo, hi) => Z.voice(c, lo, hi, [c.steps[0]])[0];

export const ZONES = {
  // ------------------------------------------------ town: lantern-lit D dorian
  town: {
    bpm: 74, root: 50, scale: 'dorian', start: 0, bars: [2, 2, 3, 4], sevenths: 0.3, ninths: 0.15,
    trans: { 0: [[3, 3], [6, 2], [4, 2], [2, 2], [1, 1]], 3: [[0, 3], [6, 2], [2, 2], [4, 1], [1, 1]], 6: [[3, 3], [0, 2], [2, 2], [4, 1]], 4: [[3, 2], [0, 3], [6, 2], [2, 2]], 2: [[6, 2], [3, 3], [0, 2], [4, 1]], 1: [[0, 3], [3, 3], [6, 1]] },
    wet: 1, echo: { time: 0.75, fb: 0.3, lp: 2400, level: 0.5 }, darkLevel: 0.9, pulseLevel: 0.8,
    layers: [
      chordLayer({ inst: I.padSoft, lo: 55, hi: 76, count: 4, vel: 0.8 }),
      chordLayer({ inst: I.bellSoft, lo: 74, hi: 88, use: [0, 2], prob: 0.4, vel: 0.5, stagger: 0.5, jitter: 0.4, opts: { d: 3 }, lvl: -25 }),
      stepLayer({ step: 1, label: 'bass', inst: I.bassPluck, hum: 0.012, lvl: -22, fn: (Z, L, b, k, c) => { const bi = mod(Math.round(b), 4); if (bi === 0) return { midi: chordRoot(Z, c, 36, 50), vel: 0.9 }; if (bi === 2 && Z.rng() < 0.55) return { midi: Z.voice(c, 36, 50, [c.steps[Z.rng() < 0.6 ? 2 : 0]])[0], vel: 0.6 }; return null; } }),
      arpLayer({ inst: I.pluck, lo: 57, hi: 81, vel: 0.5, rest: 0.25, barRest: 0.18, opts: { echo: 0.25 }, lvl: -23 }),
      melodyLayer({ inst: I.flute, lo: 62, hi: 81, durs: [0.5, 1, 1, 1.5, 2], len: [3, 6], rest: [3, 5, 8, 12], gap: 0.2, repeat: 0.35, vel: 0.75, endMul: 1.8, opts: { echo: 0.4 }, accent: { inst: I.bellSoft, prob: 0.45, shift: 12, vel: 0.6, delay: 0.03, opts: { d: 2.6 } }, first: 6 }),
      percLayer({ style: 'folk', kit: kitFolk(), vel: 0.9 }),
      chordLayer({ dark: true, inst: I.padDark, lo: 36, hi: 58, count: 3, vel: 0.9, extra: [1], extraLo: 36, opts: { lp: 380 }, lvl: -23 }),
      stepLayer({ pulse: true, step: 0.5, inst: I.pulseBass, hum: 0.006, gate: 0.2, fn: (Z, L, b, k, c) => { const q = mod(k, 8); if (q === 0) return { midi: chordRoot(Z, c, 31, 43), vel: 1 }; if ((q === 3 || q === 5 || q === 6) && Z.rng() < 0.65) return { midi: chordRoot(Z, c, 31, 43), vel: 0.6 }; return null; } }),
      ev('crow', -30, 1 / 28, (Z, t) => I.crow(ambVoice(Z, { pan: pan(Z, 0.8), lp: 2600, gain: 0.8 }), t), { first: [6, 18] }),
      ev('cricket', -36, 1.7, (Z, t) => I.cricket(ambVoice(Z, { pan: pan(Z, 0.9), gain: 0.8 }), t), { first: [0.2, 1] }),
    ],
    beds: [bedWind(0.5, { f: 520 })],
  },

  // ------------------------------------------------ title: melancholy lantern-lit A minor
  title: {
    bpm: 58, root: 45, scale: 'aeolian', start: 0, bars: [2, 3, 4], sevenths: 0.35, ninths: 0.1,
    trans: { 0: [[5, 3], [3, 2], [6, 2], [4, 1]], 5: [[2, 3], [0, 2], [6, 2], [3, 1]], 2: [[6, 3], [0, 2], [3, 2]], 6: [[0, 3], [5, 2], [3, 1]], 3: [[0, 3], [5, 2], [4, 1]], 4: [[0, 3], [5, 2]] },
    wet: 1.15, echo: { time: 1.5, fb: 0.38, lp: 2000, level: 0.5 }, darkLevel: 0.7, pulseLevel: 0.5,
    layers: [
      chordLayer({ inst: I.padSoft, lo: 52, hi: 74, count: 4, vel: 0.85, opts: { lp: 900, wet: 0.6 } }),
      chordLayer({ inst: I.bowed, lo: 33, hi: 47, use: [0], vel: 0.55, prob: 0.8, lvl: -23 }),
      stepLayer({ step: 1, label: 'harp', inst: I.pluckSoft, hum: 0.015, lvl: -24, opts: { d: 1.8, echo: 0.3 }, fn: (Z, L, b, k, c) => { if (mod(Math.round(b), 2) !== 0 || Z.rng() < 0.35) return null; const n = Z.voice(c, 45, 72, c.steps.slice(0, 3)); return { midi: n[Math.floor(Z.rng() * n.length)], vel: 0.4 + Z.rng() * 0.25 }; } }),
      melodyLayer({ inst: I.pluck, lo: 64, hi: 84, durs: [1, 1.5, 2, 3], len: [3, 5], rest: [3, 5, 8], gap: 0.1, repeat: 0.4, vel: 0.75, endMul: 1.6, opts: { d: 2.4, echo: 0.5, wet: 0.45 }, accent: { inst: I.celeste, prob: 0.5, shift: 12, vel: 0.45, delay: 0.04 }, first: 5, center: 0.12 }),
      percLayer({ style: 'folk', kit: kitFolk(), vel: 0.6 }),
      chordLayer({ dark: true, inst: I.padDark, lo: 33, hi: 55, count: 3, vel: 0.8, opts: { lp: 360 }, lvl: -23 }),
      stepLayer({ pulse: true, step: 1, inst: I.pulseBass, gate: 0.2, fn: (Z, L, b, k, c) => (mod(k, 2) === 0 ? { midi: chordRoot(Z, c, 31, 43), vel: 0.8 } : null) }),
    ],
    beds: [bedWind(0.25, { f: 450 })],
  },

  // ------------------------------------------------ gloamwood: eerie E phrygian
  gloamwood: {
    bpm: 52, root: 40, scale: 'phrygian', start: 0, bars: [3, 4, 6], sevenths: 0.25,
    trans: { 0: [[1, 3], [3, 2], [6, 2], [5, 1]], 1: [[0, 4], [6, 1]], 3: [[0, 3], [6, 2], [5, 1]], 6: [[0, 3], [3, 2]], 5: [[0, 3], [6, 2]], 2: [[0, 3], [3, 1]] },
    wet: 1.2, echo: { time: 1.5, fb: 0.4, lp: 1800, level: 0.45 }, darkLevel: 1, pulseLevel: 0.8,
    layers: [
      chordLayer({ inst: I.drone, lo: 28, hi: 45, use: [0, 2], vel: 0.95, opts: { lp: 190 }, lvl: -22 }),
      chordLayer({ inst: I.padDark, lo: 50, hi: 70, count: 3, vel: 0.65, opts: { lp: 520 } }),
      melodyLayer({ inst: I.hollow, lo: 59, hi: 78, durs: [1.5, 2, 3], len: [2, 5], rest: [4, 7, 11], gap: 0, repeat: 0.25, vel: 0.8, endMul: 1.4, opts: { echo: 0.5 }, first: 8 }),
      percLayer({ style: 'tribal', kit: { tom: (V, t, v) => I.tom(V, t, v, { f: 85, d: 0.55 }), wood: (V, t, v) => I.woodKnock(V, t, v), shaker: (V, t, v) => I.shaker(V, t, v * 0.7, { f: 4500 }) }, vel: 0.95 }),
      chordLayer({ dark: true, inst: I.padHeavy, lo: 28, hi: 48, count: 2, vel: 0.9, extra: [6], extraLo: 28, opts: { lp: 240 }, lvl: -23 }),
      stepLayer({ pulse: true, step: 1, inst: I.pulseBass, gate: 0.2, opts: { d: 0.45 }, fn: (Z, L, b, k, c) => (mod(k, 4) === 0 || (mod(k, 4) === 3 && Z.rng() < 0.5) ? { midi: chordRoot(Z, c, 28, 40), vel: 0.85 } : null) }),
      ev('owl', -27, 1 / 24, (Z, t) => I.owl(ambVoice(Z, { pan: pan(Z), lp: 2200, gain: 0.9 }), t), { first: [5, 14] }),
      ev('creak', -29, 1 / 16, (Z, t) => I.creak(ambVoice(Z, { pan: pan(Z, 0.8), lp: 1800, gain: 0.8 }), t), { first: [3, 9] }),
      ev('knock', -32, 1 / 20, (Z, t) => I.woodKnock(ambVoice(Z, { pan: pan(Z, 0.9), lp: 1500, gain: 0.8 }), t, 0.6, { f: rr(Z, 300, 520) }), { first: [8, 16] }),
    ],
    beds: [bedWind(0.8, { f: 430, whistle: 780 })],
  },

  // ------------------------------------------------ reach: drowned G aeolian, FM bells
  reach: {
    bpm: 56, root: 43, scale: 'aeolian', start: 0, bars: [2, 3, 4], sevenths: 0.2, ninths: 0.5,
    trans: { 0: [[5, 3], [2, 2], [6, 2], [3, 2]], 5: [[2, 2], [6, 3], [0, 2], [3, 1]], 2: [[6, 2], [0, 3], [3, 2]], 6: [[0, 3], [5, 2], [2, 1]], 3: [[0, 2], [6, 2], [5, 2]], 4: [[0, 3], [5, 1]] },
    wet: 1.2, echo: { time: 0.75, fb: 0.5, lp: 2200, level: 0.6 }, darkLevel: 0.9, pulseLevel: 0.6,
    layers: [
      chordLayer({ inst: I.padWaver, lo: 48, hi: 72, count: 4, vel: 0.85, opts: { echo: 0.2 } }),
      chordLayer({ inst: I.padHeavy, lo: 31, hi: 45, use: [0], vel: 0.5, opts: { lp: 200 }, lvl: -24 }),
      melodyLayer({ inst: I.fmWater, lo: 67, hi: 91, durs: [0.75, 1.5, 2, 3], len: [2, 5], rest: [3, 5, 8], gap: 0.3, repeat: 0.45, vel: 0.75, endMul: 1.5, opts: { d: 3.2 }, first: 5 }),
      ev('sparkle', -27, 1 / 3.2, (Z, t) => { const c = Z.chordAt((t - Z.t0) / Z.beat); const n = Z.voice(c, 72, 96, c.steps.slice(0, 3)); I.fmWater(ambVoice(Z, { pan: pan(Z, 0.7), gain: 0.8 }), t, n[Math.floor(Z.rng() * n.length)] ?? 84, 1, 0.45, { d: 2.4 }); }, { first: [1, 3] }),
      ev('drip', -29, 0.4, (Z, t) => I.drip(ambVoice(Z, { pan: pan(Z, 0.9), gain: 0.9 }), t), { first: [0.5, 2] }),
      ev('frog', -31, 1 / 8, (Z, t) => I.frog(ambVoice(Z, { pan: pan(Z, 0.9), gain: 0.9, lp: 3000 }), t), { first: [3, 9] }),
      percLayer({ style: 'folk', kit: kitFolk({ kick: (V, t, v) => I.kick(V, t, v * 0.8, { f: 90, f2: 46, d: 0.3, wet: 0.35 }), tom: (V, t, v) => I.tom(V, t, v, { f: 100, d: 0.5, wet: 0.5 }), rim: (V, t, v) => I.woodKnock(V, t, v * 0.6, { f: 700 }), shaker: (V, t, v) => I.shaker(V, t, v * 0.8, { f: 5200 }) }), vel: 0.9 }),
      chordLayer({ dark: true, inst: I.padHeavy, lo: 31, hi: 52, count: 3, vel: 0.9, extra: [6], extraLo: 31, opts: { lp: 300 }, lvl: -23 }),
      stepLayer({ pulse: true, step: 1, inst: I.pulseBass, gate: 0.2, opts: { d: 0.4 }, fn: (Z, L, b, k, c) => (mod(k, 2) === 0 ? { midi: chordRoot(Z, c, 31, 43), vel: 0.8 } : null) }),
    ],
    beds: [bedWater(0.55)],
  },

  // ------------------------------------------------ vaults: C phrygian, heavy drones, anvils
  vaults: {
    bpm: 46, root: 36, scale: 'phrygian', start: 0, bars: [4, 4, 6], sevenths: 0.2,
    trans: { 0: [[1, 3], [3, 2], [6, 2]], 1: [[0, 4], [6, 1]], 3: [[0, 3], [1, 2], [6, 1]], 6: [[0, 3], [3, 2]] },
    wet: 1.4, darkLevel: 1, pulseLevel: 0.9, echo: { time: 1, fb: 0.35, lp: 1500, level: 0.35 },
    layers: [
      chordLayer({ inst: I.drone, lo: 24, hi: 40, use: [0, 2], vel: 1, opts: { lp: 170 }, lvl: -21 }),
      chordLayer({ inst: I.padHeavy, lo: 36, hi: 56, count: 3, vel: 0.6, opts: { lp: 300 } }),
      melodyLayer({ inst: I.horn, lo: 48, hi: 67, durs: [3, 4, 6], len: [2, 3], rest: [10, 14, 20], gap: 0, repeat: 0.2, vel: 0.65, endMul: 1.3, center: 0.12, first: 10, lvl: -20 }),
      stepLayer({ step: 4, label: 'boom', inst: (V, t, m, d, v) => I.tom(V, t, v, { f: 62, d: 1.0, wet: 0.7 }), hum: 0.02, lvl: -22, fn: (Z, L, b, k) => (Z.rng() < 0.45 ? { midi: 0, vel: 0.5 } : null) }),
      percLayer({ style: 'industrial', kit: { kick: (V, t, v) => I.kick(V, t, v * 0.9, { f: 80, f2: 38, d: 0.4, wet: 0.35 }), tom: (V, t, v) => I.tom(V, t, v, { f: 75, d: 0.6, wet: 0.5 }), metal: (V, t, v) => I.metalHit(V, t, v, { d: 0.9 }), steam: (V, t, v) => I.steam(V, t, v) }, vel: 1 }),
      chordLayer({ dark: true, inst: I.padHeavy, lo: 24, hi: 46, count: 2, vel: 0.9, extra: [6], extraLo: 24, opts: { lp: 220, dist: 2 }, lvl: -22 }),
      stepLayer({ pulse: true, step: 1, inst: I.pulseBass, gate: 0.2, opts: { d: 0.5, dist: 3 }, fn: (Z, L, b, k, c) => (mod(k, 4) === 0 || (mod(k, 4) === 2 && Z.rng() < 0.6) ? { midi: chordRoot(Z, c, 24, 36), vel: 0.9 } : null) }),
      ev('anvil', -26, 1 / 9, (Z, t) => { const v = ambVoice(Z, { pan: pan(Z, 0.8), lp: 3500, gain: 0.9 }); I.metalHit(v, t, 0.8, { f: rr(Z, 200, 300) }); if (Z.rng() < 0.55) I.metalHit(v, t + rr(Z, 0.4, 0.9), 0.5, { f: rr(Z, 200, 300) }); }, { first: [3, 8] }),
      ev('groan', -28, 1 / 40, (Z, t) => I.stoneGroan(ambVoice(Z, { pan: pan(Z, 0.5), lp: 1200, gain: 0.9 }), t), { first: [10, 25] }),
      ev('ember', -34, 0.5, (Z, t) => I.emberPop(ambVoice(Z, { pan: pan(Z), gain: 0.9 }), t), { first: [0.2, 1] }),
      ev('crackle', -34, 0.5, (Z, t) => crackle(ambVoice(Z, { pan: pan(Z, 0.7), gain: 0.9 }), t, { dur: 2.2, rate: 7, g: 0.5, f: 3200 }), { every: 2.0, first: [0.1, 0.5] }),
    ],
    beds: [bedLava(0.6)],
  },

  // ------------------------------------------------ lair: D harmonic minor, dread
  lair: {
    bpm: 66, root: 38, scale: 'harmMinor', start: 0, bars: [2, 2, 4],
    trans: { 0: [[5, 3], [3, 2], [4, 2]], 5: [[0, 2], [4, 3], [3, 1]], 3: [[0, 2], [4, 3], [5, 1]], 4: [[0, 4], [5, 1]] },
    wet: 1.4, darkLevel: 1, pulseLevel: 1,
    layers: [
      chordLayer({ inst: I.drone, lo: 26, hi: 40, use: [0, 2], vel: 1, opts: { lp: 220, dist: 2 }, lvl: -21 }),
      chordLayer({ inst: I.padBrass, lo: 45, hi: 64, count: 3, vel: 0.75 }),
      chordLayer({ inst: I.choirPad, lo: 50, hi: 71, count: 3, vel: 0.65, lvl: -22 }),
      melodyLayer({ inst: I.horn, lo: 45, hi: 64, durs: [2, 3, 4], len: [2, 4], rest: [6, 8, 12], gap: 0, repeat: 0.3, vel: 0.7, endMul: 1.4, opts: { bright: 6 }, center: 0.1, first: 8, lvl: -19 }),
      percLayer({ style: 'taiko', floor: 0.3, kit: { taiko: (V, t, v) => I.taiko(V, t, v * 0.95, { f: 88 }), tom: (V, t, v) => I.tom(V, t, v, { f: 80, d: 0.6, wet: 0.5 }), shaker: (V, t, v) => I.shaker(V, t, v * 0.6, { f: 5000 }) }, vel: 1 }),
      chordLayer({ dark: true, inst: I.padBrass, lo: 33, hi: 52, count: 2, vel: 0.9, extra: [6, 1], extraLo: 33, opts: { lp2: 900 }, lvl: -23 }),
      stepLayer({ pulse: true, step: 0.5, inst: I.pulseBass, gate: 0.2, opts: { d: 0.3, dist: 3 }, fn: (Z, L, b, k, c) => (mod(k, 4) === 0 || (mod(k, 8) === 5 && Z.rng() < 0.6) ? { midi: chordRoot(Z, c, 26, 38), vel: 0.9 } : null) }),
      ev('riser', -20, 1 / 26, (Z, t) => I.riser(Z.V, t, rr(Z, 5, 7.5), { f: mtof(Z.root - 12) }), { min: 18, first: [8, 14] }),
      ev('heart', -26, 0.5, (Z, t) => I.heartDrone(subVoice(Z.Va, { gain: 0.9 }), t, 0.9), { every: 1.9, first: [0.5, 1.2] }),
    ],
    beds: [bedDeep(0.55)],
  },
};

// Boss layer (rides on top of any zone, locked to its tempo and key).  cfg is created per-use.
export function bossConfig(root, bpm) {
  return {
    bpm, root: 26 + mod(root - 26, 12), scale: 'harmMinor', start: 0, bars: [4, 4, 6], wet: 1.4, darkLevel: 1, pulseLevel: 1,
    trans: { 0: [[5, 3], [3, 2], [4, 2]], 5: [[0, 2], [4, 3], [3, 1]], 3: [[0, 2], [4, 3], [5, 1]], 4: [[0, 4], [5, 1]] },
    layers: [
      chordLayer({ inst: I.drone, lo: 24, hi: 38, use: [0, 2], vel: 1.0, opts: { lp: 200, dist: 3 }, lvl: -21 }),
      chordLayer({ inst: I.padBrass, lo: 38, hi: 58, count: 3, vel: 0.7, opts: { lp2: 1300 } }),
      chordLayer({ inst: I.choirPad, lo: 45, hi: 66, count: 3, vel: 0.55, lvl: -22 }),
      percLayer({ style: 'boss', floor: 1, kit: { taiko: (V, t, v) => I.taiko(V, t, v, { f: 84 }), tom: (V, t, v) => I.tom(V, t, v, { f: 72, d: 0.6, wet: 0.5 }) }, vel: 0.95, lvl: -15 }),
      ev('riser', -20, 1 / 24, (Z, t) => I.riser(Z.V, t, rr(Z, 4.5, 7), { f: mtof(Z.root - 12) }), { min: 14, first: [6, 12] }),
    ],
    beds: [],
  };
}

// =====================================================================  MUSIC MANAGER
export class Music {
  constructor(E) {
    this.E = E; this.zone = null; this.dying = []; this.boss = null; this.bossOn = false;
    this.intT = 0; this.int = 0; this.last = -1; this.lh = 0; this.lhNext = 0; this.lhApplied = -1;
    this.nowT = 0; this.seedBase = null;
    this.Vh = makeV(E, E.sfxBus, E.sfxRevIn, { wet: 0.5 });
  }
  setSeed(s) { this.seedBase = s >>> 0; }
  setZone(key, o = {}) {
    const cfg = ZONES[key];
    if (!cfg) { if (!this._warned) { this._warned = 1; console.warn('[audio] unknown zone', key); } return false; }
    if (this.zone && !this.zone.retired && this.zone.key === key) return true;
    const now = o.now ?? this.E.ctx.currentTime;
    this.nowT = Math.max(this.nowT, now);
    const seed = o.seed ?? (this.seedBase !== null ? (this.seedBase ^ hashStr(key)) : (Math.random() * 4294967296) >>> 0);
    const fade = o.fade ?? 3;
    const old = this.zone;
    const z = new Zone(this, key, cfg, { t0: o.t0 ?? now + 0.12, seed, fade, instant: o.instant, ambience: o.ambience, solo: o.solo, calib: o.calib });
    this.calib = !!o.calib;
    if (old) this.retire(old, now, fade);
    this.zone = z;
    if (this.bossOn) this.startBoss(now);
    return true;
  }
  retire(z, now, fade) {
    z.retired = true; z.fade(now, fade, false); z.killAt = now + fade + 2.5;
    this.dying.push(z);
    while (this.dying.length > 3) this.dying.shift().destroy();
  }
  startBoss(now) {
    if (this.boss) { this.retire(this.boss, now, 1.5); this.boss = null; }
    const base = this.zone;
    if (!base) return;
    const bpm = base.bpm, bar = base.beat * base.bpb;
    const t0 = base.t0 + Math.max(0, Math.ceil((now + 0.15 - base.t0) / bar)) * bar;
    this.boss = new Zone(this, 'boss', bossConfig(base.root, bpm), { t0, seed: (Math.random() * 4294967296) >>> 0, fade: this.calib ? 0.01 : 2.2, bpm, ambience: false, solo: this.bossSolo, calib: this.calib, instant: this.calib });
  }
  setBoss(on, now) {
    on = !!on;
    if (on === this.bossOn) return;
    this.bossOn = on;
    now = now ?? this.E.ctx.currentTime;
    if (on) this.startBoss(now);
    else if (this.boss) { this.retire(this.boss, now, 2.5); this.boss = null; }
  }
  setIntensity(v) { this.intT = clamp(+v || 0, 0, 1); }
  setLowHealth(v) { this.lh = clamp(+v || 0, 0, 1); }

  tick(now) {
    this.nowT = now;
    const dt = this.last < 0 ? 0.1 : clamp(now - this.last, 0, 1);
    this.last = now;
    const tc = this.intT > this.int ? 0.7 : 2.5;
    this.int += (this.intT - this.int) * (1 - Math.exp(-dt / tc));
    const hidden = typeof document !== 'undefined' && document.hidden;
    const hbHorizon = now + (hidden ? 3 : 1.2);
    for (const z of [this.zone, this.boss]) {
      if (!z || z.dead) continue;
      z.intensity = this.int;
      z.updateGates(now);
      z.advance(now, hidden);
    }
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const z = this.dying[i];
      if (now >= z.killAt || z.dead) { z.destroy(); this.dying.splice(i, 1); }
    }
    // low-health: muffle + heartbeat
    const lh = this.lh;
    if (Math.abs(lh - this.lhApplied) > 0.01) {
      this.lhApplied = lh;
      const cut = 600 + (20000 - 600) * Math.pow(1 - lh, 2.6);
      this.E.muffle.frequency.setTargetAtTime(cut, now, 0.35);
    }
    if (lh > 0.03) {
      if (this.lhNext < now) this.lhNext = now + 0.05;
      let guard = 0;
      while (this.lhNext < hbHorizon && guard++ < 8) {
        I.heartbeat(this.Vh, this.lhNext, 0.35 + 0.65 * lh);
        this.lhNext += lerp(1.25, 0.55, lh);
      }
    } else this.lhNext = 0;
  }
  destroy() {
    for (const z of [this.zone, this.boss, ...this.dying]) if (z) z.destroy();
    this.zone = this.boss = null; this.dying = [];
  }
}
