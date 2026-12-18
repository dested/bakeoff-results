'use strict';
// "Neon Coastline" — a synthwave song computed from nothing.
// Every sample comes from the oscillators, noise generators and effects below.
// Deterministic: all randomness comes from seeded PRNGs.
const fs = require('fs');
const SR = 44100;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- randomness
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hr = mulberry32(20261217);           // humanisation
const nr = mulberry32(777);                // audio-rate noise
const noise = () => nr() * 2 - 1;
const jit = (ms) => (hr() + hr() - 1) * ms / 1000;   // triangular +-ms
const vj = (v, a = 0.08) => v * (1 + (hr() * 2 - 1) * a);

// ---------------------------------------------------------------- tempo map
const BPM = 100, BPM_END = 74;
const RIT_S = 49 * 4, RIT_E = 51 * 4;      // ritardando over the last two bars
function bt(b) {
  if (b <= RIT_S) return b * 60 / BPM;
  const k = (BPM_END - BPM) / (RIT_E - RIT_S);
  const x = Math.min(b, RIT_E) - RIT_S;
  let t = RIT_S * 60 / BPM + 60 / k * Math.log((BPM + k * x) / BPM);
  if (b > RIT_E) t += (b - RIT_E) * 60 / BPM_END;
  return t;
}
const T = (bar, step = 0) => bt(bar * 4 + step / 4);   // step = 16th note
const FINAL_BAR = 51;
const END_T = T(FINAL_BAR) + 7.5;
const N = Math.ceil(END_T * SR);

// ---------------------------------------------------------------- utilities
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function nn(s) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
  return base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
}
function panG(p) { const a = (p + 1) * Math.PI / 4; return [Math.cos(a) * Math.SQRT2, Math.sin(a) * Math.SQRT2]; }

class SVF { // Simper/Cytomic trapezoidal state-variable filter
  constructor() { this.ic1 = 0; this.ic2 = 0; this.a1 = 0; this.a2 = 0; this.a3 = 0; this.k = 1; this.lp = 0; this.bp = 0; this.hp = 0; }
  set(fc, q) {
    if (fc > SR * 0.45) fc = SR * 0.45; if (fc < 8) fc = 8;
    const g = Math.tan(Math.PI * fc / SR); this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2; return this;
  }
  run(v0) {
    const v3 = v0 - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2; this.bp = v1; this.hp = v0 - this.k * v1 - v2; return v2;
  }
}
function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
const saw = (ph, dt) => 2 * ph - 1 - blep(ph, dt);
function sqr(ph, dt, d) {
  let v = ph < d ? 1 : -1; v += blep(ph, dt);
  let p2 = ph - d; if (p2 < 0) p2 += 1; v -= blep(p2, dt); return v;
}
const fadeEnd = (i, len) => { const r = len - i; return r < 220 ? r / 220 : 1; };

// ---------------------------------------------------------------- buses
function mkBus() { return { L: new Float32Array(N), R: new Float32Array(N) }; }
const B = {};
for (const k of ['kick', 'snare', 'hat', 'perc', 'bass', 'pad', 'arp', 'keys', 'lead', 'soft', 'bell', 'fx']) B[k] = mkBus();
function put(bus, idx, l, r) { if (idx >= 0 && idx < N) { bus.L[idx] += l; bus.R[idx] += r; } }

const kickTimes = [];

// ================================================================ DRUMS
function kick(t, vel) {
  kickTimes.push([t, vel]);
  const s0 = Math.round(t * SR), len = Math.floor(0.7 * SR);
  let ph = 0; const hp = new SVF().set(2500, 0.7);
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    const f = 51 + 95 * Math.exp(-x / 0.028) + 260 * Math.exp(-x / 0.0035);
    ph += f / SR; if (ph >= 1) ph -= 1;
    const env = (x < 0.0015 ? x / 0.0015 : 1) * (0.6 * Math.exp(-x / 0.08) + 0.4 * Math.exp(-x / 0.2));
    hp.run(noise());
    const v = Math.tanh(1.6 * (Math.sin(TAU * ph) * env + hp.hp * Math.exp(-x / 0.003) * 0.5)) * vel * fadeEnd(i, len);
    put(B.kick, s0 + i, v, v);
  }
}

function snare(t, vel, gate = 1, pan = 0.04) {
  const s0 = Math.round(t * SR), len = Math.floor(0.42 * SR);
  const [pl, pr] = panG(pan);
  const hp = new SVF().set(1400, 0.7), lp = new SVF().set(9000, 0.7);
  const bl = new SVF().set(2200, 0.55), br = new SVF().set(2000, 0.55);
  const ll = new SVF().set(320, 0.8), lr = new SVF().set(300, 0.8);
  let p1 = 0, p2 = 0;
  const gEnd = 0.27;
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    p1 += 188 * (1 + 0.35 * Math.exp(-x / 0.012)) / SR; p2 += 335 / SR;
    const body = Math.sin(TAU * p1) * Math.exp(-x / 0.06) * 0.55 + Math.sin(TAU * p2) * Math.exp(-x / 0.03) * 0.22;
    hp.run(noise()); lp.run(hp.hp);
    const nz = lp.lp * Math.exp(-x / 0.11) * 0.75;
    const dry = (body + nz) * (x < 0.001 ? x / 0.001 : 1);
    // gated reverb tail: dense decorrelated noise, held then chopped
    const nl = noise(), nrr = noise();
    bl.run(nl); br.run(nrr); ll.run(nl); lr.run(nrr);
    let g = (1 - Math.exp(-x / 0.014)) * (1 - 0.45 * x / gEnd);
    if (x > gEnd) g *= Math.max(0, 1 - (x - gEnd) / 0.035);
    g *= 0.36 * gate;
    const tl = (bl.bp * 0.9 + ll.bp * 0.7) * g, tr = (br.bp * 0.9 + lr.bp * 0.7) * g;
    const fe = fadeEnd(i, len) * vel;
    put(B.snare, s0 + i, (dry * pl + tl) * fe, (dry * pr + tr) * fe);
  }
}

function clap(t, vel) {
  const s0 = Math.round(t * SR), len = Math.floor(0.35 * SR);
  const fl = new SVF().set(1300, 1.1), fr = new SVF().set(1150, 1.1);
  const offs = [0, 0.010, 0.021, 0.030];
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    let e = 0;
    for (let j = 0; j < 4; j++) if (x >= offs[j]) e += Math.exp(-(x - offs[j]) / 0.0055) * (j === 3 ? 1 : 0.7);
    if (x >= 0.03) e += 0.55 * Math.exp(-(x - 0.03) / 0.085);
    fl.run(noise()); fr.run(noise());
    const fe = fadeEnd(i, len) * vel * e * 0.8;
    put(B.snare, s0 + i, fl.bp * fe, fr.bp * fe);
  }
}

const HAT_F = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
function metal(t, vel, decay, len, pan, bus, hpHz, mult, stereo) {
  const s0 = Math.round(t * SR), n = Math.floor(len * SR);
  const [pl, pr] = panG(pan);
  const ph = new Float64Array(6);
  for (let j = 0; j < 6; j++) ph[j] = hr();
  const b1 = new SVF().set(9500, 0.9), h1 = new SVF().set(hpHz, 0.7);
  const b2 = new SVF().set(9000, 0.9), h2 = new SVF().set(hpHz, 0.7);
  for (let i = 0; i < n; i++) {
    const x = i / SR;
    let m = 0;
    for (let j = 0; j < 6; j++) { ph[j] += HAT_F[j] * mult / SR; if (ph[j] >= 1) ph[j] -= 1; m += ph[j] < 0.5 ? 1 : -1; }
    m /= 6;
    const env = (x < 0.0007 ? x / 0.0007 : 1) * Math.exp(-x / decay) * fadeEnd(i, n) * vel;
    const sL = 0.55 * m + 0.6 * noise();
    const sR = stereo ? 0.55 * m + 0.6 * noise() : sL;
    b1.run(sL); h1.run(b1.bp + 0.3 * sL);
    let l = h1.hp, r = l;
    if (stereo) { b2.run(sR); h2.run(b2.bp + 0.3 * sR); r = h2.hp; }
    put(bus, s0 + i, l * env * pl, r * env * pr);
  }
}
const hat = (t, vel, open = false, pan = 0.25) => metal(t, vel, open ? 0.16 : 0.028, open ? 0.6 : 0.14, pan, B.hat, 7000, 1, false);
const crash = (t, vel) => metal(t, vel * 0.8, 1.1, 3.0, 0, B.perc, 4500, 1.73, true);

function tom(t, f, vel, pan) {
  const s0 = Math.round(t * SR), len = Math.floor(0.65 * SR);
  const [pl, pr] = panG(pan);
  const bp = new SVF().set(f * 3, 1.0);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    ph += f * (1 + 0.7 * Math.exp(-x / 0.035)) / SR;
    bp.run(noise());
    const v = (Math.sin(TAU * ph) * Math.exp(-x / 0.24) + bp.bp * Math.exp(-x / 0.03) * 0.6) * (x < 0.001 ? x / 0.001 : 1);
    const o = Math.tanh(v * 1.3) * vel * fadeEnd(i, len);
    put(B.perc, s0 + i, o * pl, o * pr);
  }
}

function riser(t0, t1, vel) {
  const s0 = Math.round(t0 * SR), n = Math.round((t1 - t0) * SR);
  const fl = new SVF(), fr = new SVF();
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if ((i & 15) === 0) { const fc = 250 * Math.pow(9000 / 250, u * u); fl.set(fc, 2.2); fr.set(fc * 1.06, 2.2); }
    fl.run(noise()); fr.run(noise());
    const a = vel * Math.pow(u, 1.8) * fadeEnd(i, n);
    put(B.fx, s0 + i, fl.bp * a, fr.bp * a);
  }
}
function boom(t, vel) { // sub drop on big downbeats
  const s0 = Math.round(t * SR), len = Math.floor(1.6 * SR);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    ph += (48 + 40 * Math.exp(-x / 0.2)) / SR;
    const v = Math.sin(TAU * ph) * Math.exp(-x / 0.35) * (x < 0.01 ? x / 0.01 : 1) * vel * fadeEnd(i, len);
    put(B.fx, s0 + i, v, v);
  }
}

// ================================================================ BASS
function bass(t, dur, midi, vel, bright) {
  const s0 = Math.round(t * SR), len = Math.floor((dur + 0.06) * SR), nd = dur * SR;
  const f = mtof(midi);
  const f1 = new SVF(), f2 = new SVF();
  let pa = hr(), pb = hr(), ps = 0;
  const da = f * 1.004 / SR, db = f * 0.996 / SR;
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    if ((i & 7) === 0) { const fc = 70 + f * 1.2 + bright * vel * Math.exp(-x / 0.085); f1.set(fc, 0.75); f2.set(fc, 0.6); }
    const o = 0.5 * saw(pa, da) + 0.5 * saw(pb, db);
    pa += da; if (pa >= 1) pa -= 1; pb += db; if (pb >= 1) pb -= 1;
    ps += f / SR; if (ps >= 1) ps -= 1;
    f1.run(o); f2.run(f1.lp);
    let env = (x < 0.003 ? x / 0.003 : 1) * (0.75 + 0.25 * Math.exp(-x / 0.12));
    if (i > nd) env *= Math.max(0, 1 - (i - nd) / (0.05 * SR));
    const v = (f2.lp * 0.9 + Math.sin(TAU * ps) * (f < 70 ? 0.25 : 0.38)) * env * vel * fadeEnd(i, len);
    put(B.bass, s0 + i, v, v);
  }
}

// ================================================================ PAD (supersaw)
const DET = [-0.17, -0.09, -0.03, 0.03, 0.09, 0.17]; // semitones
function pad(t, dur, notes, vel, cutFn, atk = 0.35, rel = 1.4) {
  const s0 = Math.round(t * SR), len = Math.floor((dur + rel * 3) * SR), nd = dur * SR;
  const vs = [];
  for (const m of notes) for (let j = 0; j < DET.length; j++) {
    const f = mtof(m + DET[j]);
    const [pl, pr] = panG((j % 2 ? 1 : -1) * (0.45 + 0.5 * (j / (DET.length - 1))));
    vs.push({ ph: hr(), dt: f / SR, pl, pr });
  }
  const scale = 1 / Math.sqrt(vs.length);
  const fl = [new SVF(), new SVF()], fr = [new SVF(), new SVF()];
  const hl = new SVF().set(170, 0.7), hrr = new SVF().set(170, 0.7);
  let relStart = 1;
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    if ((i & 31) === 0) {
      const fc = cutFn(t + x) * (1 + 0.12 * Math.sin(TAU * 0.13 * (t + x)));
      fl[0].set(fc, 0.7); fl[1].set(fc, 0.6); fr[0].set(fc * 1.03, 0.7); fr[1].set(fc * 1.03, 0.6);
    }
    let l = 0, r = 0;
    for (let j = 0; j < vs.length; j++) {
      const v = vs[j]; const s = saw(v.ph, v.dt);
      v.ph += v.dt; if (v.ph >= 1) v.ph -= 1;
      l += s * v.pl; r += s * v.pr;
    }
    fl[0].run(l); fl[1].run(fl[0].lp); fr[0].run(r); fr[1].run(fr[0].lp);
    hl.run(fl[1].lp); hrr.run(fr[1].lp);
    let env = x < atk ? 0.5 - 0.5 * Math.cos(Math.PI * x / atk) : 1;
    if (i === Math.floor(nd)) relStart = env;
    if (i > nd) env = relStart * Math.exp(-(i - nd) / (rel * SR));
    const g = env * vel * scale * fadeEnd(i, len);
    put(B.pad, s0 + i, hl.hp * g, hrr.hp * g);
  }
}

// ================================================================ ARP pluck
function pluck(t, midi, vel, bright, pan) {
  const s0 = Math.round(t * SR), len = Math.floor(0.55 * SR);
  const f = mtof(midi); const dt = f / SR, dt2 = f * 1.006 / SR;
  const [pl, pr] = panG(pan);
  const f1 = new SVF(), hp = new SVF().set(220, 0.7);
  let p = hr(), p2 = hr();
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    if ((i & 7) === 0) f1.set(250 + f * 0.8 + bright * Math.exp(-x / 0.065), 1.6);
    const o = 0.6 * saw(p, dt) + 0.4 * sqr(p2, dt2, 0.5);
    p += dt; if (p >= 1) p -= 1; p2 += dt2; if (p2 >= 1) p2 -= 1;
    f1.run(o); hp.run(f1.lp);
    const v = hp.hp * (x < 0.002 ? x / 0.002 : 1) * Math.exp(-x / 0.16) * vel * fadeEnd(i, len);
    put(B.arp, s0 + i, v * pl, v * pr);
  }
}

// ================================================================ FM electric piano
function epiano(t, dur, midi, vel, pan) {
  const s0 = Math.round(t * SR), len = Math.floor((dur + 1.0) * SR), nd = dur * SR;
  const f = mtof(midi);
  const [pl, pr] = panG(pan);
  const trem = hr() * TAU;
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    const I = (0.6 + 1.4 * vel) * Math.exp(-x / 0.45) + 0.25;
    const mod = Math.sin(TAU * f * x) * I;
    const car = Math.sin(TAU * f * x + mod) + 0.5 * Math.sin(TAU * f * 1.0013 * x + mod * 0.8);
    const tine = Math.sin(TAU * f * x + 1.6 * Math.exp(-x / 0.04) * Math.sin(TAU * 14 * f * x)) * Math.exp(-x / 0.06) * 0.25;
    let env = (x < 0.002 ? x / 0.002 : 1) * Math.exp(-x / 1.8);
    if (i > nd) env *= Math.exp(-(i - nd) / (0.18 * SR));
    const v = (car * 0.6 + tine) * env * vel * fadeEnd(i, len);
    const tr = 0.18 * Math.sin(TAU * 4.2 * x + trem);
    put(B.keys, s0 + i, v * pl * (1 + tr), v * pr * (1 - tr));
  }
}

// ================================================================ FM bell
function bell(t, midi, vel, pan, decay = 1.3) {
  const s0 = Math.round(t * SR), len = Math.floor(decay * 4 * SR);
  const f = mtof(midi);
  const [pl, pr] = panG(pan);
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    const mod = Math.sin(TAU * f * 3.5 * x) * 2.2 * Math.exp(-x / 0.35);
    const mod2 = Math.sin(TAU * f * 2 * x) * 0.8;
    const v = (Math.sin(TAU * f * x + mod) * 0.7 + Math.sin(TAU * f * 2.001 * x + mod2) * 0.18 * Math.exp(-x / 0.6))
      * (x < 0.002 ? x / 0.002 : 1) * Math.exp(-x / decay) * vel * fadeEnd(i, len);
    put(B.bell, s0 + i, v * pl, v * pr);
  }
}

// ================================================================ LEADS (monophonic, gliding)
// kind 'saw': bright hook lead.  kind 'pulse': soft PWM verse lead.
function leadNote(bus, kind, t, dur, midi, from, vel, pan) {
  const rel = kind === 'saw' ? 0.14 : 0.18;
  const s0 = Math.round(t * SR), len = Math.floor((dur + rel * 4) * SR), nd = dur * SR;
  const [pl, pr] = panG(pan);
  const [al, ar] = panG(Math.max(-1, pan - 0.35)), [bl, br] = panG(Math.min(1, pan + 0.35));
  const f1 = new SVF(), f2 = new SVF();
  let p1 = hr(), p2 = hr(), p3 = hr();
  const glide = from != null ? 0.028 : 0;
  const scoop = from == null ? -0.35 : 0; // tiny scoop into detached notes
  let relStart = 1;
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    let m = midi;
    if (glide > 0 && x < glide * 3) m = midi + (from - midi) * Math.exp(-x / glide);
    else if (scoop) m += scoop * Math.exp(-x / 0.03);
    const vd = Math.min(1, Math.max(0, (x - 0.22) / 0.35));
    m += vd * 0.2 * Math.sin(TAU * 5.4 * x);
    const f = mtof(m);
    let l, r;
    if (kind === 'saw') {
      const d1 = f * 1.0042 / SR, d2 = f * 0.9958 / SR, d3 = f * 0.5 / SR;
      const a = saw(p1, d1), b = saw(p2, d2), c = sqr(p3, d3, 0.5);
      p1 += d1; if (p1 >= 1) p1 -= 1; p2 += d2; if (p2 >= 1) p2 -= 1; p3 += d3; if (p3 >= 1) p3 -= 1;
      if ((i & 7) === 0) { const fc = 900 + f * 1.5 + 3200 * vel * (0.45 + 0.55 * Math.exp(-x / 0.25)); f1.set(fc, 0.9); f2.set(fc, 0.7); }
      f1.run(a * 0.5 * al + b * 0.5 * bl + c * 0.25 * pl);
      f2.run(a * 0.5 * ar + b * 0.5 * br + c * 0.25 * pr);
      l = f1.lp; r = f2.lp;
    } else {
      const d1 = f / SR, d2 = f * 1.003 / SR;
      const duty = 0.32 + 0.14 * Math.sin(TAU * 0.6 * (t + x));
      const a = sqr(p1, d1, duty), b = saw(p2, d2);
      p1 += d1; if (p1 >= 1) p1 -= 1; p2 += d2; if (p2 >= 1) p2 -= 1;
      if ((i & 7) === 0) { const fc = 700 + f * 1.2 + 1400 * vel * Math.exp(-x / 0.3); f1.set(fc, 0.8); f2.set(fc, 0.6); }
      f1.run(a * 0.6 + b * 0.3); f2.run(f1.lp);
      l = f2.lp * pl; r = f2.lp * pr;
    }
    const atk = from != null ? 0.012 : 0.008;
    let env = x < atk ? x / atk : 1;
    env *= kind === 'saw' ? 0.85 + 0.15 * Math.exp(-x / 0.2) : 0.9 + 0.1 * Math.exp(-x / 0.3);
    if (i === Math.floor(nd)) relStart = env;
    if (i > nd) env = relStart * Math.exp(-(i - nd) / (rel * SR));
    const g = env * vel * fadeEnd(i, len);
    put(bus, s0 + i, l * g, r * g);
  }
}

// melody helper: bars = array of [ [step,len,'A4'], ... ] per bar
function playMel(bar0, bars, opts) {
  const { kind, bus, vel = 0.8, pan = 0, transpose = 0, legato = 0.92, harmony = null, arc = true } = opts;
  let prevEnd = -1, prevMidi = null;
  const notes = [];
  bars.forEach((bn, bi) => { for (const [st, ln, nm] of bn) notes.push({ bar: bar0 + bi, st, ln, m: nn(nm) + transpose }); });
  notes.forEach((n, k) => {
    const t = T(n.bar, n.st) + jit(7) + 0.004;
    const tEnd = T(n.bar, n.st + n.ln);
    const dur = (tEnd - t) * legato;
    const leg = prevEnd > 0 && t - prevEnd < 0.06;
    // phrase dynamics: higher notes a touch louder, slight swell through the phrase
    let v = vj(vel, 0.06) * (arc ? 0.9 + 0.12 * Math.min(1, (n.m - 64) / 16) : 1);
    if (n.st === 0) v *= 1.05;
    let m = n.m;
    if (harmony) m = harmony(m, n.bar);
    if (kind === 'bell') bell(t, m, v, pan, opts.decay || 1.3);
    else leadNote(bus, kind, t, dur, m, leg ? prevMidi : null, v, pan);
    prevEnd = t + dur; prevMidi = m;
  });
}

// diatonic shift in A natural minor
const POS = [0, 2, 3, 5, 7, 8, 10];
function dia(m, steps) {
  const rel = m - 9, oct = Math.floor(rel / 12), pc = rel - oct * 12;
  let idx = POS.indexOf(pc); if (idx < 0) idx = POS.indexOf(pc - 1);
  let ni = idx + steps; const o = Math.floor(ni / 7); ni -= o * 7;
  return 9 + (oct + o) * 12 + POS[ni];
}

// ================================================================ HARMONY / FORM
const CH = {
  Am: { r: 33, v: [52, 57, 60, 64] },
  F: { r: 41, v: [53, 57, 60, 64] },
  C: { r: 36, v: [52, 55, 60, 64] },
  G: { r: 43, v: [50, 55, 59, 62] },
  Em: { r: 40, v: [52, 55, 59, 62] },
  Dm: { r: 38, v: [53, 57, 60, 62] },
  E: { r: 40, v: [52, 56, 59, 64] },
  Bb: { r: 34, v: [53, 58, 62, 65] },
};
const PROG = [
  'Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G',          // 0  intro
  'Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'E',          // 8  verse
  'Dm', 'Em', 'F', 'G',                              // 16 pre-chorus
  'F', 'G', 'Em', 'Am', 'F', 'G', 'Am', 'Am',        // 20 chorus 1 (hook)
  'Dm', 'Am', 'F', 'C', 'Dm', 'Am', 'Bb', 'E',       // 28 breakdown
  'Dm', 'Em', 'F', 'G',                              // 36 build
  'F', 'G', 'Em', 'Am', 'F', 'G', 'Am', 'Am',        // 40 chorus 2
  'F', 'G', 'E',                                     // 48 outro (ritardando)
  'Am',                                              // 51 final chord
];
const SECS = [['intro', 0, 8], ['verse', 8, 8], ['pre', 16, 4], ['chorus', 20, 8], ['break', 28, 8], ['build', 36, 4], ['chorus2', 40, 8], ['outro', 48, 3], ['end', 51, 1]];
function secOf(bar) { for (const s of SECS) if (bar >= s[1] && bar < s[1] + s[2]) return { name: s[0], start: s[1], len: s[2], i: bar - s[1] }; return null; }
function barOfTime(t) { if (t < T(RIT_S / 4)) return t / (240 / BPM); for (let b = 49; b < 60; b++) if (T(b + 1) > t) return b + (t - T(b)) / (T(b + 1) - T(b)); return 60; }

// ---------------------------------------------------------------- melodies
const HOOK = [
  [[0, 3, 'A4'], [3, 3, 'C5'], [6, 4, 'F5'], [10, 2, 'E5'], [12, 4, 'C5']],
  [[0, 3, 'B4'], [3, 3, 'D5'], [6, 4, 'G5'], [10, 2, 'E5'], [12, 4, 'D5']],
  [[0, 3, 'E5'], [3, 3, 'G5'], [6, 6, 'B5'], [12, 2, 'A5'], [14, 2, 'G5']],
  [[0, 10, 'A5'], [12, 2, 'C5'], [14, 2, 'E5']],
  [[0, 3, 'A5'], [3, 3, 'G5'], [6, 4, 'F5'], [10, 2, 'E5'], [12, 4, 'C5']],
  [[0, 3, 'D5'], [3, 3, 'E5'], [6, 4, 'G5'], [10, 2, 'A5'], [12, 4, 'B5']],
  [[0, 6, 'C6'], [6, 2, 'B5'], [8, 4, 'A5'], [12, 2, 'G5'], [14, 2, 'E5']],
  [[0, 12, 'A5']],
];
const VERSE = [
  [[2, 2, 'A4'], [4, 2, 'C5'], [6, 4, 'E5'], [10, 2, 'D5'], [12, 4, 'C5']],
  [[0, 4, 'C5'], [4, 8, 'A4']],
  [[2, 2, 'G4'], [4, 2, 'C5'], [6, 4, 'E5'], [10, 2, 'G5'], [12, 4, 'E5']],
  [[0, 12, 'D5']],
  [[2, 2, 'A4'], [4, 2, 'C5'], [6, 2, 'E5'], [8, 4, 'A5'], [12, 2, 'G5'], [14, 2, 'E5']],
  [[0, 4, 'F5'], [4, 2, 'E5'], [6, 6, 'C5']],
  [[0, 3, 'E5'], [3, 3, 'D5'], [6, 4, 'C5'], [10, 2, 'D5'], [12, 4, 'E5']],
  [[0, 4, 'G#4'], [4, 4, 'B4'], [8, 6, 'E5']],
];
const PRE = [
  [[0, 6, 'D5'], [6, 2, 'E5'], [8, 8, 'F5']],
  [[0, 6, 'E5'], [6, 2, 'F5'], [8, 8, 'G5']],
  [[0, 6, 'F5'], [6, 2, 'G5'], [8, 8, 'A5']],
  [[0, 4, 'G5'], [4, 4, 'A5'], [8, 6, 'B5'], [14, 2, 'A5']],
];
const BREAK = [
  [[0, 6, 'F5'], [6, 2, 'E5'], [8, 8, 'D5']],
  [[0, 6, 'C5'], [6, 2, 'E5'], [8, 8, 'A4']],
  [[0, 4, 'A4'], [4, 4, 'C5'], [8, 4, 'F5'], [12, 4, 'E5']],
  [[0, 6, 'E5'], [6, 2, 'D5'], [8, 8, 'C5']],
  [[0, 6, 'A5'], [6, 2, 'G5'], [8, 8, 'F5']],
  [[0, 6, 'E5'], [6, 2, 'C5'], [8, 8, 'A4']],
  [[0, 6, 'D5'], [6, 2, 'F5'], [8, 8, 'D5']],
  [[0, 8, 'E5'], [8, 4, 'G#5'], [12, 4, 'B5']],
];
const INTRO_MOTIF = [
  [[0, 3, 'A5'], [3, 3, 'C6'], [6, 4, 'E6'], [10, 2, 'D6'], [12, 4, 'C6']],
  [[0, 8, 'A5']],
  [[0, 3, 'G5'], [3, 3, 'C6'], [6, 4, 'E6'], [10, 2, 'D6'], [12, 4, 'C6']],
  [[0, 8, 'B5'], [8, 8, 'D6']],
];
const OUTRO = [
  [[0, 3, 'A5'], [3, 3, 'G5'], [6, 4, 'F5'], [10, 2, 'E5'], [12, 4, 'C5']],
  [[0, 3, 'D5'], [3, 3, 'E5'], [6, 4, 'G5'], [10, 2, 'A5'], [12, 4, 'B5']],
  [[0, 8, 'B5'], [8, 4, 'G#5'], [12, 4, 'B5']],
];

// harmony voice: the highest chord tone at least a minor third below the melody
function chordBelow(m, bar) {
  const pcs = CH[PROG[Math.min(bar, PROG.length - 1)]].v.map((x) => x % 12);
  for (let k = m - 3; k > m - 12; k--) if (pcs.includes(((k % 12) + 12) % 12)) return k;
  return dia(m, -2);
}

// ================================================================ ARRANGEMENT
console.log(`length ${END_T.toFixed(2)} s`);

// ---- pad cutoff automation (Hz) by bar position
function padCut(t) {
  const b = barOfTime(t);
  const ex = (a, c, u) => a * Math.pow(c / a, Math.min(1, Math.max(0, u)));
  if (b < 8) return ex(300, 2200, b / 8);
  if (b < 16) return 1900;
  if (b < 20) return ex(1900, 5200, (b - 16) / 4);
  if (b < 28) return 4600;
  if (b < 32) return 1300;
  if (b < 36) return ex(1300, 2200, (b - 32) / 4);
  if (b < 40) return ex(1500, 6500, (b - 36) / 4);
  if (b < 51) return 5200;
  return ex(5200, 1500, (b - 51) / 2);
}
const padVel = { intro: 0.75, verse: 0.55, pre: 0.75, chorus: 0.95, break: 0.95, build: 0.85, chorus2: 1.0, outro: 1.0, end: 1.0 };

// ---- pads: merge repeated chords
for (let bar = 0; bar < FINAL_BAR;) {
  let e = bar + 1;
  while (e < FINAL_BAR && PROG[e] === PROG[bar] && secOf(e).name === secOf(bar).name) e++;
  const s = secOf(bar);
  pad(T(bar) - 0.02, T(e) - T(bar) + 0.02, CH[PROG[bar]].v, padVel[s.name], padCut, bar === 0 ? 2.5 : 0.3, 1.2);
  bar = e;
}
// final chord: wide Am with an added octave and 9th shimmer
pad(T(FINAL_BAR), 2.2, [45, 52, 57, 60, 64, 71], 1.0, padCut, 0.02, 1.6);

// ---- arpeggio
const ARP_PAT = [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 1, 3, 2, 4, 3, 1];
const ARP_PAT2 = [0, 2, 4, 2, 1, 3, 5, 3, 2, 4, 6, 4, 3, 5, 7, 5];
for (let bar = 0; bar < 51; bar++) {
  const s = secOf(bar);
  if (s.name === 'break' && s.i < 4) continue;
  const v = CH[PROG[bar]].v.map((m) => m + 12);
  const tones = [v[0], v[1], v[2], v[3], v[0] + 12, v[1] + 12, v[2] + 12, v[3] + 12];
  const pat = s.name === 'chorus2' || s.name === 'outro' ? ARP_PAT2 : ARP_PAT;
  let bright = { intro: 0, verse: 2200, pre: 2600, chorus: 3800, break: 1500, build: 0, chorus2: 4200, outro: 3800 }[s.name];
  if (s.name === 'intro') bright = 300 + 2300 * (bar / 8);
  if (s.name === 'build') bright = 1500 + 3000 * (s.i / 4);
  if (s.name === 'pre') bright = 2200 + 1000 * (s.i / 4);
  const baseV = { intro: 0.5, verse: 0.55, pre: 0.6, chorus: 0.62, break: 0.45, build: 0.6, chorus2: 0.62, outro: 0.6 }[s.name];
  for (let st = 0; st < 16; st++) {
    if (s.name === 'outro' && bar === 50 && st >= 8) break;
    const t = T(bar, st) + (st % 2 ? 0.012 : 0) + jit(2);
    let acc = st % 4 === 0 ? 1.0 : st % 2 === 0 ? 0.8 : 0.68;
    if (bar < 2) acc *= 0.25 + 0.75 * (bar * 16 + st) / 32;   // arp fades in from nothing
    pluck(t, tones[pat[st]], vj(baseV * acc, 0.07), bright * (st % 4 === 0 ? 1.15 : 1), st % 2 ? 0.5 : -0.5);
  }
}

// ---- bass
for (let bar = 4; bar < 51; bar++) {
  const s = secOf(bar);
  const r = CH[PROG[bar]].r;
  const nextR = bar + 1 < PROG.length ? CH[PROG[bar + 1]].r : r;
  const sub = s.name === 'break' && s.i < 4;
  if (sub) { // sustained, round notes in the first half of the breakdown
    bass(T(bar) + jit(3), T(bar + 1) - T(bar) - 0.05, r + 12, 0.6, 300);
    continue;
  }
  const sixteenth = s.name === 'pre' || s.name === 'build';
  const bright = { intro: 400 + 150 * (bar - 4), verse: 1100, pre: 900 + 500 * s.i, chorus: 1700, break: 900, build: 800 + 600 * s.i, chorus2: 1900, outro: 1700 }[s.name];
  const vBase = s.name === 'intro' ? 0.7 : 0.9;
  if (sixteenth) {
    for (let st = 0; st < 16; st++) {
      const t = T(bar, st) + jit(2);
      bass(t, (T(bar, st + 1) - T(bar, st)) * 0.7, r + (st % 8 === 6 ? 12 : 0), vj(vBase * (st % 4 === 0 ? 1 : 0.72), 0.05), bright);
    }
    continue;
  }
  for (let e = 0; e < 8; e++) {
    let m = r + (e % 2 === 1 && s.name !== 'intro' ? 12 : 0);
    // approach note into the next chord at phrase ends
    if (e === 7 && (s.i % 4 === 3) && nextR !== r) m = nextR + (nextR > r ? -1 : 1) + 12;
    if (e === 7 && s.name === 'break') m = r + 7;
    const t = T(bar, e * 2) + jit(3);
    const len = (T(bar, e * 2 + 2) - T(bar, e * 2)) * (e % 2 ? 0.55 : 0.8);
    bass(t, len, m, vj(vBase * (e % 2 ? 0.78 : 1.0), 0.05), bright * (e % 2 ? 0.8 : 1));
    // chorus gallop: extra 16th before beats 2 and 4
    if ((s.name === 'chorus' || s.name === 'chorus2' || s.name === 'outro') && (e === 3 || e === 7) && bar !== 50) {
      bass(T(bar, e * 2 + 1) + jit(2), 0.07, r + 12, vj(0.55, 0.05), bright * 0.7);
    }
  }
}
bass(T(FINAL_BAR) + 0.004, 2.6, 33, 1.0, 900);

// ---- electric piano
for (let bar = 8; bar < 51; bar++) {
  const s = secOf(bar);
  const v = CH[PROG[bar]].v;
  if (s.name === 'verse') { // syncopated stabs
    for (const [st, ln, vv] of [[0, 5, 0.55], [6, 4, 0.42], [10, 6, 0.48]]) {
      const t = T(bar, st) + jit(5);
      v.forEach((m, k) => epiano(t + k * 0.004, T(bar, st + ln) - T(bar, st) - 0.05, m, vj(vv, 0.1), k % 2 ? 0.35 : -0.35));
    }
  } else if (s.name === 'break' || s.name === 'pre') { // rolled chords
    const t = T(bar) + jit(4);
    v.forEach((m, k) => epiano(t + k * 0.018, T(bar + 1) - T(bar) - 0.1, m, vj(0.6, 0.08), k % 2 ? 0.4 : -0.4));
    if (s.name === 'break') epiano(T(bar, 10) + jit(4), T(bar, 16) - T(bar, 10) - 0.1, v[3] + 12, vj(0.35, 0.1), 0.2);
  } else if (s.name === 'chorus' || s.name === 'chorus2' || s.name === 'build') {
    for (const st of [4, 12]) { // offbeat comping
      const t = T(bar, st) + jit(5);
      v.forEach((m, k) => epiano(t + k * 0.003, 0.22, m + 12, vj(0.35, 0.1), k % 2 ? 0.5 : -0.5));
    }
  }
}
CH.Am.v.concat([69]).forEach((m, k) => epiano(T(FINAL_BAR) + k * 0.025, 3.0, m, 0.7, k % 2 ? 0.4 : -0.4));

// ---- melodies
playMel(4, INTRO_MOTIF, { kind: 'bell', vel: 0.55, pan: -0.15, decay: 1.1 });
playMel(8, VERSE, { kind: 'pulse', bus: B.soft, vel: 0.75, pan: 0.0 });
playMel(16, PRE, { kind: 'pulse', bus: B.soft, vel: 0.8, pan: 0.0 });
playMel(20, HOOK, { kind: 'saw', bus: B.lead, vel: 0.85, pan: 0.0 });
playMel(28, BREAK, { kind: 'bell', vel: 0.6, pan: 0.15, decay: 1.4 });
playMel(32, BREAK.slice(4), { kind: 'pulse', bus: B.soft, vel: 0.6, pan: -0.1, transpose: -12 });
playMel(36, PRE, { kind: 'saw', bus: B.lead, vel: 0.7, pan: 0.0, legato: 0.97 });
playMel(40, HOOK, { kind: 'saw', bus: B.lead, vel: 0.9, pan: 0.0 });
playMel(40, HOOK, { kind: 'pulse', bus: B.soft, vel: 0.55, pan: -0.45, harmony: chordBelow });
playMel(40, HOOK, { kind: 'bell', vel: 0.28, pan: 0.5, transpose: 12, decay: 0.7 });
playMel(48, OUTRO, { kind: 'saw', bus: B.lead, vel: 0.9, pan: 0.0 });
playMel(48, OUTRO, { kind: 'pulse', bus: B.soft, vel: 0.5, pan: -0.45, harmony: chordBelow });
// final held note of the song
leadNote(B.lead, 'saw', T(FINAL_BAR) + 0.01, 2.4, nn('A5'), nn('B5'), 0.9, 0);
leadNote(B.soft, 'pulse', T(FINAL_BAR) + 0.01, 2.4, nn('E5'), nn('G#5'), 0.5, -0.45);
bell(T(FINAL_BAR) + 0.02, nn('A6'), 0.35, 0.4, 1.8);
bell(T(FINAL_BAR) + 0.3, nn('E6'), 0.25, -0.4, 1.8);

// ---- drums
function fillToms(bar, fromStep, vel) {
  const tf = [196, 165, 131, 98];
  const pans = [-0.5, -0.15, 0.2, 0.55];
  let k = 0;
  for (let st = fromStep; st < 16; st++, k++) {
    const idx = Math.min(3, Math.floor((st - fromStep) / ((16 - fromStep) / 4)));
    tom(T(bar, st) + jit(4), tf[idx], vj(vel * (0.75 + 0.25 * (st - fromStep) / (16 - fromStep)), 0.08), pans[idx]);
  }
}
for (let bar = 0; bar < 51; bar++) {
  const s = secOf(bar);
  const nm = s.name;
  const last = s.i === s.len - 1;
  const ch = nm === 'chorus' || nm === 'chorus2' || nm === 'outro';
  const sk = (st, v) => kick(T(bar, st) + jit(2.5), vj(v, 0.04));
  const ss = (st, v, g = 1) => snare(T(bar, st) + jit(3.5) + 0.003, vj(v, 0.06), g);
  const sh = (st, v, open = false) => hat(T(bar, st) + jit(5) + (st % 2 ? 0.014 : 0), vj(v, 0.12), open);

  if (nm === 'intro') {
    if (bar < 4) continue;
    sk(0, 0.75); sk(8, 0.75);
    if (bar >= 6) sk(10, 0.5);
    for (let st = 0; st < 16; st += 2) sh(st, st % 4 ? 0.35 : 0.22);
    if (bar === 7) for (let st = 8; st < 16; st += 1) ss(st, 0.25 + 0.5 * (st - 8) / 8, 0.4);
    continue;
  }
  if (nm === 'verse') {
    sk(0, 0.95); sk(8, 0.9);
    if (s.i % 2 === 1) sk(6, 0.6); else sk(10, 0.55);
    ss(4, 0.9); ss(12, 0.92);
    for (let st = 0; st < 16; st += 2) sh(st, st % 4 ? 0.5 : 0.3);
    if (hr() < 0.6) ss(7 + 2 * Math.floor(hr() * 3), 0.12, 0);   // ghost notes
    if (hr() < 0.4) ss(15, 0.1, 0);
    if (s.i === 3) { ss(14, 0.35, 0.2); ss(15, 0.45, 0.2); sh(14, 0.5, true); }
    if (last) fillToms(bar, 12, 0.8);
    continue;
  }
  if (nm === 'pre' || nm === 'build') {
    const fourFloor = nm === 'pre' || s.i >= 1;
    if (fourFloor) for (let b = 0; b < 4; b++) sk(b * 4, 0.9);
    else { sk(0, 0.9); sk(8, 0.85); }
    // snare roll intensifying
    const div = [4, 2, 1, 1][s.i];
    for (let st = 0; st < 16; st += div) {
      const u = (s.i * 16 + st) / 64;
      if (last && st >= 14) break;      // breath before the drop
      ss(st, 0.25 + 0.6 * u, 0.25 + 0.5 * u);
    }
    if (last) { for (let st = 12; st < 14; st++) ss(st + 0.5, 0.7, 0.5); }
    for (let st = 0; st < 16; st += s.i >= 2 ? 1 : 2) sh(st, (st % 4 === 2 ? 0.45 : 0.25) * (0.7 + 0.1 * s.i));
    continue;
  }
  if (ch) {
    const rit = bar >= 49;
    if (!rit) { for (let b = 0; b < 4; b++) sk(b * 4, 0.95); sk(14, 0.45); }
    else { sk(0, 0.95); sk(8, 0.9); if (bar === 49) sk(10, 0.6); }
    ss(4, 0.95); ss(12, 0.98);
    clap(T(bar, 4) + jit(3) + 0.006, vj(0.5)); clap(T(bar, 12) + jit(3) + 0.006, vj(0.52));
    for (let st = 0; st < 16; st++) {
      if (st % 4 === 2) sh(st, 0.42, true);
      else sh(st, st % 4 === 0 ? 0.32 : (st % 2 ? 0.26 : 0.38));
    }
    if (s.i === 3) { ss(14, 0.4, 0.3); ss(15, 0.55, 0.3); }
    if (bar === 27) fillToms(bar, 8, 0.85);
    if (bar === 47) { ss(13, 0.5, 0.4); ss(14, 0.6, 0.5); ss(15, 0.7, 0.6); }
    if (bar === 50) fillToms(bar, 8, 0.95);
    continue;
  }
  if (nm === 'break') {
    if (s.i < 4) continue;
    // half-time groove returns
    sk(0, 0.85); if (s.i % 2) sk(10, 0.55);
    ss(8, 0.8, 1.1);
    for (let st = 0; st < 16; st += 2) sh(st, st % 4 ? 0.3 : 0.2);
    if (s.i === 7) { ss(12, 0.3, 0.3); ss(13, 0.4, 0.3); ss(14, 0.5, 0.4); ss(15, 0.6, 0.4); }
    continue;
  }
}
// crashes, risers, impacts
for (const b of [8, 20, 24, 40, 44, 48]) crash(T(b) + jit(3), b === 20 || b === 40 ? 0.95 : 0.7);
for (const b of [20, 40]) boom(T(b), 0.3);
crash(T(32), 0.5);
riser(T(6), T(8), 0.35);
riser(T(16), T(20), 0.45);
riser(T(36), T(40), 0.55);
riser(T(26), T(28), 0.2);
// final hit
kick(T(FINAL_BAR) + 0.002, 1.0);
snare(T(FINAL_BAR) + 0.004, 1.0, 1.3);
crash(T(FINAL_BAR), 1.0);
boom(T(FINAL_BAR), 0.35);

console.log('voices rendered');

// ================================================================ MIX
// sidechain envelope from the kick schedule
const sc = new Float32Array(N).fill(1);
for (const [t, v] of kickTimes) {
  const s0 = Math.round(t * SR), n = Math.floor(0.32 * SR);
  for (let i = 0; i < n && s0 + i < N; i++) {
    const x = i / SR;
    const g = 1 - 0.55 * v * (x < 0.004 ? x / 0.004 : Math.exp(-(x - 0.004) / 0.09));
    if (g < sc[s0 + i]) sc[s0 + i] = g;
  }
}
const MIX = { // gain, sidechain depth, reverb send, delay send
  kick: [0.85, 0, 0.0, 0],
  snare: [1.05, 0, 0.12, 0],
  hat: [0.85, 0, 0.05, 0],
  perc: [0.45, 0, 0.18, 0],
  bass: [0.62, 0.5, 0.0, 0],
  pad: [0.2, 1.0, 0.25, 0],
  arp: [0.3, 0.8, 0.15, 0.3],
  keys: [0.26, 0.6, 0.25, 0.08],
  lead: [0.42, 0.15, 0.2, 0.26],
  soft: [0.32, 0.2, 0.22, 0.2],
  bell: [0.34, 0.3, 0.35, 0.3],
  fx: [0.4, 0, 0.3, 0],
};
const ML = new Float32Array(N), MR = new Float32Array(N);
const RvL = new Float32Array(N), RvR = new Float32Array(N), DlL = new Float32Array(N), DlR = new Float32Array(N);
for (const k in MIX) {
  const [g, d, rs, ds] = MIX[k]; const b = B[k];
  let ss = 0;
  for (let i = 0; i < N; i++) {
    const s = d ? g * (1 - d * (1 - sc[i])) : g;
    const l = b.L[i] * s, r = b.R[i] * s;
    ML[i] += l; MR[i] += r;
    RvL[i] += l * rs; RvR[i] += r * rs; DlL[i] += l * ds; DlR[i] += r * ds;
    ss += l * l + r * r;
  }
  console.log(`  ${k.padEnd(6)} rms ${(10 * Math.log10(ss / (2 * N) + 1e-20)).toFixed(1)} dB`);
  B[k] = null; // free
}

// ---- ping-pong delay (dotted eighth)
function pingpong(inL, inR, D, fb) {
  const oL = new Float32Array(N), oR = new Float32Array(N);
  const bl = new Float32Array(D), br = new Float32Array(D);
  const lp1 = new SVF().set(3800, 0.7), lp2 = new SVF().set(3800, 0.7), hp1 = new SVF().set(350, 0.7);
  let p = 0;
  for (let n = 0; n < N; n++) {
    const dl = bl[p], dr = br[p];
    oL[n] = dl; oR[n] = dr;
    hp1.run((inL[n] + inR[n]) * 0.5);
    lp1.run(hp1.hp + dr * fb); lp2.run(dl * fb);
    bl[p] = lp1.lp; br[p] = lp2.lp;
    if (++p >= D) p = 0;
  }
  return [oL, oR];
}
const [dOL, dOR] = pingpong(DlL, DlR, Math.round(0.75 * 60 / BPM * SR), 0.42);
for (let i = 0; i < N; i++) { RvL[i] += dOL[i] * 0.25; RvR[i] += dOR[i] * 0.25; }

// ---- FDN reverb (8 lines, Householder feedback, damped)
function reverb(inL, inR, rt60, dampHz, preMs) {
  const oL = new Float32Array(N), oR = new Float32Array(N);
  const lens = [1559, 1867, 2053, 2251, 2399, 2617, 2903, 3121];
  const bufs = lens.map((l) => new Float32Array(l)); const ptr = new Int32Array(8);
  const g = lens.map((l) => Math.pow(10, -3 * l / (rt60 * SR)));
  const a = Math.exp(-TAU * dampHz / SR);
  const lp = new Float64Array(8), o = new Float64Array(8);
  const apL = [113, 337, 557, 773], apR = [127, 353, 587, 809];
  const apb = apL.concat(apR).map((l) => new Float32Array(l)); const app = new Int32Array(8);
  const pre = Math.round(preMs * SR / 1000);
  const hpL = new SVF().set(280, 0.7), hpR = new SVF().set(280, 0.7);
  const lpL = new SVF().set(9000, 0.7), lpR = new SVF().set(9000, 0.7);
  const sign = [1, -1, 1, -1, 1, -1, 1, -1];
  for (let n = 0; n < N; n++) {
    let xl = n >= pre ? inL[n - pre] : 0, xr = n >= pre ? inR[n - pre] : 0;
    hpL.run(xl); lpL.run(hpL.hp); xl = lpL.lp; hpR.run(xr); lpR.run(hpR.hp); xr = lpR.lp;
    for (let j = 0; j < 4; j++) { // input diffusion
      const bL = apb[j], pL = app[j], dL = bL[pL]; const vL = xl + 0.6 * dL; bL[pL] = vL; xl = dL - 0.6 * vL; app[j] = pL + 1 >= bL.length ? 0 : pL + 1;
      const bR = apb[j + 4], pR = app[j + 4], dR = bR[pR]; const vR = xr + 0.6 * dR; bR[pR] = vR; xr = dR - 0.6 * vR; app[j + 4] = pR + 1 >= bR.length ? 0 : pR + 1;
    }
    let s = 0;
    for (let j = 0; j < 8; j++) { o[j] = bufs[j][ptr[j]]; lp[j] = (1 - a) * o[j] + a * lp[j]; s += lp[j]; }
    s *= 0.25;
    let l = 0, r = 0;
    for (let j = 0; j < 8; j++) {
      const fbv = (lp[j] - s) * g[j] + (j & 1 ? xr : xl) * 0.5 * sign[j >> 1];
      bufs[j][ptr[j]] = fbv; if (++ptr[j] >= lens[j]) ptr[j] = 0;
      if (j & 1) r += lp[j] * sign[(j >> 1)]; else l += lp[j] * sign[(j >> 1) ^ 1];
    }
    oL[n] = l * 0.45; oR[n] = r * 0.45;
  }
  return [oL, oR];
}
const [rOL, rOR] = reverb(RvL, RvR, 2.6, 5200, 22);
for (let i = 0; i < N; i++) {
  ML[i] += rOL[i] + dOL[i] * 0.55;
  MR[i] += rOR[i] + dOR[i] * 0.55;
}
console.log('effects done');

// ---- master: DC/sub highpass, gentle glue saturation
{
  const hl = new SVF().set(32, 0.6), hrr = new SVF().set(32, 0.6);
  for (let i = 0; i < N; i++) { hl.run(ML[i]); hrr.run(MR[i]); ML[i] = hl.hp; MR[i] = hrr.hp; }
}

// ---- loudness (ITU-R BS.1770 / EBU R128 integrated)
function biq(x, b0, b1, b2, a1, a2) {
  const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
function kweight(x) {
  let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
  let K = Math.tan(Math.PI * f0 / SR); const Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const y = biq(x, (Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
  f0 = 38.13547087602444; Q = 0.5003270373238773; K = Math.tan(Math.PI * f0 / SR);
  a0 = 1 + K / Q + K * K;
  return biq(y, 1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
}
function lufs(L, R) {
  const kl = kweight(L), kr = kweight(R);
  const blk = Math.round(0.4 * SR), hop = Math.round(0.1 * SR);
  const z = [];
  for (let s = 0; s + blk <= L.length; s += hop) {
    let a = 0; for (let i = s; i < s + blk; i++) a += kl[i] * kl[i] + kr[i] * kr[i];
    z.push(a / blk);
  }
  const ld = (v) => -0.691 + 10 * Math.log10(v);
  let g = z.filter((v) => ld(v) > -70);
  const m1 = g.reduce((a, b) => a + b, 0) / g.length;
  g = g.filter((v) => ld(v) > ld(m1) - 10);
  return ld(g.reduce((a, b) => a + b, 0) / g.length);
}

// ---- lookahead limiter
function limit(L, R, ceil) {
  const n = L.length, la = Math.round(0.004 * SR);
  const need = new Float32Array(n);
  // true-peak estimate: 4x oversampling with a windowed-sinc interpolator
  const TAPS = 8, ph = [];
  for (let k = 1; k < 4; k++) {
    const c = new Float64Array(2 * TAPS); const fr = k / 4;
    for (let j = 0; j < 2 * TAPS; j++) {
      const x = j - TAPS + 1 - fr; const w = 0.5 + 0.5 * Math.cos(Math.PI * x / TAPS);
      c[j] = (Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * w;
    }
    ph.push(c);
  }
  const tp = (X, i) => {
    let p = Math.abs(X[i]);
    if (i >= TAPS && i + TAPS < n) for (let k = 0; k < 3; k++) {
      const c = ph[k]; let s = 0;
      for (let j = 0; j < 2 * TAPS; j++) s += c[j] * X[i - TAPS + 1 + j];
      const a = Math.abs(s); if (a > p) p = a;
    }
    return p;
  };
  for (let i = 0; i < n; i++) {
    const p = Math.max(tp(L, i), tp(R, i));
    need[i] = p > ceil ? ceil / p : 1;
    if (i > 0 && need[i] < need[i - 1]) need[i - 1] = need[i]; // interpolated peak lies between i and i+1
  }
  // sliding minimum over [i, i+la)  (monotonic deque)
  const m = new Float32Array(n); const dq = new Int32Array(n); let h = 0, tl = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (tl > h && need[dq[tl - 1]] >= need[i]) tl--;
    dq[tl++] = i;
    while (dq[h] >= i + la) h++;
    m[i] = need[dq[h]];
  }
  // release smoothing
  const relC = 1 - Math.exp(-1 / (0.09 * SR));
  let r = 1;
  for (let i = 0; i < n; i++) { const v = m[i]; r = v < r ? v : r + (v - r) * relC; m[i] = r; }
  // box-smooth attack over la samples (keeps gain <= needed)
  let acc = 0; const out = new Float32Array(n);
  for (let i = 0; i < n; i++) { acc += m[i]; if (i >= la) acc -= m[i - la]; const gg = acc / Math.min(i + 1, la); out[i] = gg; }
  let gr = 0, grAt = 0, over3 = 0, sumGr = 0;
  for (let i = 0; i < n; i++) {
    const g = Math.min(out[i], 1);
    if (g < 1) { const d = -20 * Math.log10(g); sumGr += d; if (d > 3) over3++; if (d > gr) { gr = d; grAt = i / SR; } }
    let l = L[i] * g, rr = R[i] * g;
    if (l > ceil) l = ceil; if (l < -ceil) l = -ceil; if (rr > ceil) rr = ceil; if (rr < -ceil) rr = -ceil;
    L[i] = l; R[i] = rr;
  }
  if (process.env.DEBUG) console.log(`    limiter: max ${gr.toFixed(1)} dB at ${grAt.toFixed(2)} s, mean ${(sumGr / n).toFixed(2)} dB, >3dB ${(100 * over3 / n).toFixed(1)}%`);
  return gr;
}

const TARGET = -11.5, CEIL = Math.pow(10, -1.6 / 20);
let pre = lufs(ML, MR);
console.log(`pre-master loudness ${pre.toFixed(2)} LUFS`);
let gain = Math.pow(10, (TARGET - pre) / 20);
let FL, FR, out;
for (let it = 0; it < 3; it++) {
  FL = new Float32Array(N); FR = new Float32Array(N);
  for (let i = 0; i < N; i++) { FL[i] = ML[i] * gain; FR[i] = MR[i] * gain; }
  const gr = limit(FL, FR, CEIL);
  out = lufs(FL, FR);
  console.log(`  pass ${it}: gain ${(20 * Math.log10(gain)).toFixed(2)} dB, max GR ${gr.toFixed(2)} dB, ${out.toFixed(2)} LUFS`);
  if (Math.abs(out - TARGET) < 0.15) break;
  gain *= Math.pow(10, (TARGET - out) / 20);
}

// ---- write 16-bit WAV with seeded TPDF dither
const dr = mulberry32(4242);
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
let peak = 0;
for (let i = 0; i < N; i++) {
  for (let c = 0; c < 2; c++) {
    const v = (c ? FR[i] : FL[i]) * 32767 + (dr() - dr());
    let q = Math.round(v); if (q > 32767) q = 32767; if (q < -32768) q = -32768;
    peak = Math.max(peak, Math.abs(q));
    buf.writeInt16LE(q, 44 + i * 4 + c * 2);
  }
}
fs.writeFileSync(process.argv[2] || 'song.wav', buf);
console.log(`wrote ${(N / SR).toFixed(2)} s, peak ${(20 * Math.log10(peak / 32768)).toFixed(2)} dBFS, ${out.toFixed(2)} LUFS`);
