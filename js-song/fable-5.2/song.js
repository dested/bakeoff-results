#!/usr/bin/env node
'use strict';
// "Neon Coastline" -- a synthwave song computed from nothing.
// Every sample is synthesised below: no audio libraries, no samples, no data files.
const fs = require('fs'), path = require('path');
const SR = 44100, TAU = Math.PI * 2;

// ---------- deterministic randomness ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = mulberry32(20261217);
const rnd = () => R(), rs = () => R() * 2 - 1;
const gs = () => (R() + R() + R() + R() - 2) * 1.732; // ~unit gaussian

// ---------- time grid (with a ritardando at the very end) ----------
const BPM = 110, S16 = 15 / BPM, NBARS = 60, RIT0 = 58 * 16 + 8, RITLEN = 24;
const stepT = new Float64Array((NBARS + 6) * 16 + 2);
{ let t = 0.1; for (let i = 0; i < stepT.length; i++) { stepT[i] = t; let f = 1; if (i >= RIT0) { const x = Math.min(1, (i - RIT0) / RITLEN); f = 1 + 0.8 * x * x; } t += S16 * f; } }
const T = (bar, step = 0) => { const x = bar * 16 + step, i = Math.floor(x); return stepT[i] + (x - i) * (stepT[i + 1] - stepT[i]); };
const END = T(60) + 6.6, N = Math.ceil(END * SR);

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const panLR = p => { const a = (p + 1) * Math.PI / 4; return [Math.cos(a), Math.sin(a)]; };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const sstep = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
function blep(ph, dt) { if (ph < dt) { const x = ph / dt; return x + x - x * x - 1; } if (ph > 1 - dt) { const x = (ph - 1) / dt; return x * x + x + x + 1; } return 0; }

class SVF {
  constructor() { this.z1 = 0; this.z2 = 0; this.a1 = 0; this.a2 = 0; this.a3 = 0; this.k = 1; this.lp = 0; this.bp = 0; this.hp = 0; }
  set(fc, q) { const g = Math.tan(Math.PI * (fc > 18000 ? 18000 : fc < 20 ? 20 : fc) / SR); this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2; }
  run(x) { const v3 = x - this.z2, v1 = this.a1 * this.z1 + this.a2 * v3, v2 = this.z2 + this.a2 * this.z1 + this.a3 * v3; this.z1 = 2 * v1 - this.z1; this.z2 = 2 * v2 - this.z2; this.lp = v2; this.bp = v1; this.hp = x - this.k * v1 - v2; return v2; }
}
// RBJ biquads for bus EQ
function biquad(type, f, q, dB) {
  const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, (dB || 0) / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'pk') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else if (type === 'ls') { const r = 2 * Math.sqrt(A) * al; b0 = A * ((A + 1) - (A - 1) * c + r); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - r); a0 = (A + 1) + (A - 1) * c + r; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - r; }
  else { const r = 2 * Math.sqrt(A) * al; b0 = A * ((A + 1) + (A - 1) * c + r); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - r); a0 = (A + 1) - (A - 1) * c + r; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - r; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
function runBiquad(arr, co) { const [b0, b1, b2, a1, a2] = co; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < arr.length; i++) { const x = arr[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; arr[i] = y; } }
function eq(bus, list) { for (const [t, f, q, d] of list) { const co = biquad(t, f, q, d); runBiquad(bus.L, co); runBiquad(bus.R, co); } }

const mk = () => ({ L: new Float32Array(N), R: new Float32Array(N) });
const B = {}; for (const k of ['kick', 'snare', 'hats', 'toms', 'cym', 'bass', 'pad', 'arp', 'lead', 'ep', 'fx']) B[k] = mk();

// =====================================================================
// INSTRUMENTS
// =====================================================================
const kickTimes = [];
function kick(t, vel) {
  kickTimes.push([t, vel]);
  const n0 = Math.round(t * SR), len = Math.floor(0.45 * SR), L = B.kick.L, Rr = B.kick.R; let ph = 0, lp = 0;
  for (let i = 0; i < len; i++) {
    const n = n0 + i; if (n >= N) break; const tt = i / SR;
    const f = 46 + 72 * Math.exp(-tt / 0.055) + 250 * Math.exp(-tt / 0.009);
    ph += f / SR;
    let env = Math.exp(-tt / 0.2); if (tt < 0.001) env *= tt / 0.001; if (tt > 0.37) env *= Math.max(0, 1 - (tt - 0.37) / 0.08);
    let s = Math.sin(TAU * ph) * env;
    const nz = rs() * Math.exp(-tt / 0.004); lp += 0.45 * (nz - lp); s += (nz - lp) * 0.3;
    s = Math.tanh(s * 1.7) * 0.8 * vel;
    L[n] += s; Rr[n] += s;
  }
}
// 80s snare: tuned body + noise crack + a synthesised "gated reverb" burst in stereo
function snare(t, vel, gate) {
  const n0 = Math.round(t * SR), len = Math.floor(0.4 * SR), L = B.snare.L, Rr = B.snare.R;
  const f1 = new SVF(), g1 = new SVF(), g2 = new SVF(); f1.set(2400, 0.7); g1.set(1500, 0.55); g2.set(1700, 0.55);
  let p1 = 0, p2 = 0; if (gate === undefined) gate = vel > 0.5 ? 1 : 0.15;
  for (let i = 0; i < len; i++) {
    const n = n0 + i; if (n >= N) break; const tt = i / SR;
    const fa = 178 + 95 * Math.exp(-tt / 0.018); p1 += fa / SR; p2 += fa * 1.83 / SR;
    const body = Math.sin(TAU * p1) * Math.exp(-tt / 0.08) + 0.4 * Math.sin(TAU * p2) * Math.exp(-tt / 0.04);
    f1.run(rs()); const crack = (f1.bp * 0.8 + f1.hp * 0.55) * Math.exp(-tt / 0.1);
    const att = tt < 0.0005 ? tt / 0.0005 : 1;
    const mono = (body * 0.85 + crack * 0.85) * att;
    let ge = 0; if (tt > 0.008) { const u = tt - 0.008; ge = u < 0.16 ? (0.7 + 0.3 * Math.exp(-u / 0.05)) : 0.7 * Math.exp(-(u - 0.16) / 0.02); ge *= Math.min(1, u / 0.012); }
    g1.run(rs()); g2.run(rs());
    L[n] += (mono + g1.bp * ge * 0.42 * gate) * vel; Rr[n] += (mono + g2.bp * ge * 0.42 * gate) * vel;
  }
}
function clap(t, vel) {
  const n0 = Math.round(t * SR), len = Math.floor(0.22 * SR), L = B.snare.L, Rr = B.snare.R;
  const a = new SVF(), b = new SVF(); a.set(1250, 1.6); b.set(1400, 1.6);
  for (let i = 0; i < len; i++) {
    const n = n0 + i; if (n >= N) break; const tt = i / SR;
    let e = 0; for (let k = 0; k < 3; k++) { const u = tt - k * 0.011; if (u >= 0) e = Math.max(e, Math.exp(-u / 0.006)); }
    const u = tt - 0.033; if (u >= 0) e = Math.max(e, Math.exp(-u / 0.06));
    a.run(rs()); b.run(rs());
    L[n] += a.bp * e * vel * 0.9; Rr[n] += b.bp * e * vel * 0.9;
  }
}
const HATF = [3170, 4130, 5410, 6230, 7930, 9370];
function hat(t, vel, decay, pan, gateT) {
  const n0 = Math.round(t * SR), len = Math.floor(Math.min(decay * 7, gateT ? gateT + 0.05 : 9) * SR), L = B.hats.L, Rr = B.hats.R;
  const hp = new SVF(); hp.set(7400, 0.9); const [gl, gr] = panLR(pan); const ph = HATF.map(() => rnd());
  for (let i = 0; i < len; i++) {
    const n = n0 + i; if (n >= N) break; const tt = i / SR; let m = 0;
    for (let k = 0; k < 6; k++) { ph[k] += HATF[k] / SR; if (ph[k] >= 1) ph[k] -= 1; m += ph[k] < 0.5 ? 1 : -1; }
    hp.run(m * 0.1 + rs() * 0.7);
    let e = Math.exp(-tt / decay); if (tt < 0.0006) e *= tt / 0.0006; if (gateT && tt > gateT) e *= Math.exp(-(tt - gateT) / 0.008);
    const s = hp.hp * e * vel; L[n] += s * gl; Rr[n] += s * gr;
  }
}
const TOMF = [205, 154, 116, 87], TOMP = [-0.55, -0.2, 0.2, 0.55];
function tom(t, idx, vel) {
  const n0 = Math.round(t * SR), len = Math.floor(0.55 * SR), L = B.toms.L, Rr = B.toms.R; const [gl, gr] = panLR(TOMP[idx]); let ph = 0, lp = 0; const f0 = TOMF[idx];
  for (let i = 0; i < len; i++) {
    const n = n0 + i; if (n >= N) break; const tt = i / SR;
    ph += f0 * (1 + 0.85 * Math.exp(-tt / 0.04)) / SR;
    let e = Math.exp(-tt / 0.17); if (tt < 0.001) e *= tt / 0.001; if (tt > 0.45) e *= Math.max(0, 1 - (tt - 0.45) / 0.1);
    lp += 0.25 * (rs() - lp);
    const s = (Math.tanh(Math.sin(TAU * ph) * 1.4) * e + lp * 0.6 * Math.exp(-tt / 0.03)) * vel;
    L[n] += s * gl; Rr[n] += s * gr;
  }
}
function crashBuf(dec, bright) {
  const len = Math.floor(dec * 5 * SR), l = new Float32Array(len), r = new Float32Array(len);
  const a = new SVF(), b = new SVF(); a.set(bright, 0.8); b.set(bright * 1.07, 0.8); const ph = HATF.map(() => rnd());
  for (let i = 0; i < len; i++) {
    const tt = i / SR; let m = 0;
    for (let k = 0; k < 6; k++) { ph[k] += HATF[k] * 0.83 / SR; if (ph[k] >= 1) ph[k] -= 1; m += ph[k] < 0.5 ? 1 : -1; }
    a.run(rs() * 0.7 + m * 0.08); b.run(rs() * 0.7 - m * 0.08);
    let e = 0.75 * Math.exp(-tt / dec) + 0.25 * Math.exp(-tt / (dec * 0.15)); if (tt < 0.002) e *= tt / 0.002;
    const fo = Math.min(1, (len - i) / 2000);
    l[i] = a.hp * e * fo; r[i] = b.hp * e * fo;
  }
  return [l, r];
}
function crash(t, vel, dec = 1.0) { const [l, r] = crashBuf(dec, 4800); const n0 = Math.round(t * SR); for (let i = 0; i < l.length && n0 + i < N; i++) { B.cym.L[n0 + i] += l[i] * vel; B.cym.R[n0 + i] += r[i] * vel; } }
function revCym(tEnd, dur, vel) { // reversed cymbal swelling into tEnd
  const [l, r] = crashBuf(dur / 2.2, 4200); const n1 = Math.round(tEnd * SR), len = Math.min(l.length, Math.floor(dur * SR));
  for (let i = 0; i < len; i++) { const n = n1 - 1 - i; if (n < 0 || n >= N) continue; const fo = Math.min(1, i / 300) * Math.min(1, (len - i) / 3000); B.cym.L[n] += r[i] * vel * fo; B.cym.R[n] += l[i] * vel * fo; }
}
function riser(t0, t1, vel) {
  const n0 = Math.round(t0 * SR), n1 = Math.round(t1 * SR), a = new SVF(), b = new SVF();
  for (let n = n0; n < n1 && n < N; n++) {
    const x = (n - n0) / (n1 - n0);
    if (((n - n0) & 31) === 0) { const fc = 350 * Math.pow(26, x); a.set(fc, 2.5); b.set(fc * 1.12, 2.5); }
    const e = x * x * vel * Math.min(1, (n1 - n) / 400); a.run(rs()); b.run(rs());
    B.fx.L[n] += a.bp * e; B.fx.R[n] += b.bp * e;
  }
}
function downer(t0, dur, vel) {
  const n0 = Math.round(t0 * SR), len = Math.floor(dur * SR), a = new SVF(), b = new SVF();
  for (let i = 0; i < len && n0 + i < N; i++) {
    const x = i / len; if ((i & 31) === 0) { const fc = 7000 * Math.pow(0.04, x); a.set(fc, 1.8); b.set(fc * 1.1, 1.8); }
    const e = (1 - x) * (1 - x) * vel * Math.min(1, i / 200); a.run(rs()); b.run(rs());
    B.fx.L[n0 + i] += a.bp * e; B.fx.R[n0 + i] += b.bp * e;
  }
}
function impact(t, vel) {
  const n0 = Math.round(t * SR), len = Math.floor(2.2 * SR); let ph = 0, l1 = 0, l2 = 0;
  for (let i = 0; i < len && n0 + i < N; i++) {
    const tt = i / SR; ph += (40 + 45 * Math.exp(-tt / 0.1)) / SR;
    const sub = Math.sin(TAU * ph) * Math.exp(-tt / 0.42) * Math.min(1, tt / 0.003) * 0.8;
    l1 += 0.06 * (rs() - l1); l2 += 0.06 * (rs() - l2); const e = Math.exp(-tt / 0.3) * Math.min(1, (len - i) / 2000);
    B.fx.L[n0 + i] += (sub + l1 * 3 * e) * vel; B.fx.R[n0 + i] += (sub + l2 * 3 * e) * vel;
  }
}
// bass: band-limited saw through a plucked low-pass + phase-locked sine sub (mono) + quiet detuned octave layer (stereo)
function bass(t, dur, m, vel, bright, mid = 0) {
  const f = mtof(m), dt = f / SR, n0 = Math.round(t * SR), len = Math.floor((dur + 0.04) * SR), L = B.bass.L, Rr = B.bass.R;
  const flt = new SVF(); let ph = 0, pa = rnd(), pb = rnd(), ma = 0, mb = 0, mc = 0.1; const da = dt * 2 * 1.0045, db = dt * 2 * 0.9955;
  for (let i = 0; i < len; i++) {
    const n = n0 + i; if (n >= N) break; const tt = i / SR;
    ph += dt; if (ph >= 1) ph -= 1; const s = 2 * ph - 1 - blep(ph, dt);
    if ((i & 15) === 0) { const pe = Math.exp(-tt / 0.1); flt.set(130 + 600 * bright + (400 + 3600 * bright * vel) * pe, 1.25); mc = 1 - Math.exp(-TAU * (500 + 3200 * bright * pe) / SR); }
    flt.run(s);
    let e = tt < 0.004 ? tt / 0.004 : 0.7 + 0.3 * Math.exp(-(tt - 0.004) / 0.13); if (tt > dur) e *= Math.max(0, 1 - (tt - dur) / 0.035);
    const mono = (flt.lp * 0.62 - Math.sin(TAU * ph) * 0.5) * e * vel;
    let xl = 0, xr = 0;
    if (mid > 0) { pa += da; if (pa >= 1) pa -= 1; pb += db; if (pb >= 1) pb -= 1; ma += mc * ((2 * pa - 1 - blep(pa, da)) - ma); mb += mc * ((2 * pb - 1 - blep(pb, db)) - mb); xl = ma * mid * e * vel * 0.3; xr = mb * mid * e * vel * 0.3; }
    L[n] += mono + xl; Rr[n] += mono + xr;
  }
}
// pad: 5 detuned band-limited saws per chord note spread across the stereo field, slow envelope, automated low-pass
function pad(t, dur, notes, vel, cutFn, att = 0.14, rel = 0.35) {
  const n0 = Math.max(0, Math.round(t * SR)), len = Math.min(N - n0, Math.floor((dur + rel * 5) * SR)); if (len <= 0) return;
  const tl = new Float32Array(len), tr = new Float32Array(len), det = [-13, -6, 0, 5, 12], pans = [-0.9, 0.55, 0, -0.5, 0.9];
  for (const m of notes) for (let k = 0; k < 5; k++) {
    const f = mtof(m + det[k] / 100 + rs() * 0.015), dt = f / SR; let ph = rnd(); const [gl0, gr0] = panLR(pans[k]), g = (k === 2 ? 1 : 0.8) * (m > 66 ? 0.8 : 1), gl = gl0 * g, gr = gr0 * g;
    for (let i = 0; i < len; i++) { ph += dt; if (ph >= 1) ph -= 1; const s = 2 * ph - 1 - blep(ph, dt); tl[i] += s * gl; tr[i] += s * gr; }
  }
  const fl = new SVF(), fr = new SVF(), L = B.pad.L, Rr = B.pad.R;
  for (let i = 0; i < len; i++) {
    const tt = i / SR; if ((i & 31) === 0) { const c = cutFn((n0 + i) / SR); fl.set(c, 0.75); fr.set(c * 1.03, 0.75); }
    let e = 1 - Math.exp(-tt / att); if (tt > dur) e *= Math.exp(-(tt - dur) / rel); e *= Math.min(1, (len - i) / 2000) * vel;
    L[n0 + i] += fl.run(tl[i]) * e; Rr[n0 + i] += fr.run(tr[i]) * e;
  }
}
// arp: saw + square pluck with a fast filter envelope
function pluck(t, dur, m, vel, pan, cut) {
  const f = mtof(m), dt = f / SR, n0 = Math.round(t * SR), len = Math.floor((dur + 0.3) * SR), L = B.arp.L, Rr = B.arp.R;
  const flt = new SVF(); let ph = rnd(), p2 = rnd(); const d2 = dt * 1.004; const [gl, gr] = panLR(pan);
  for (let i = 0; i < len; i++) {
    const n = n0 + i; if (n >= N) break; const tt = i / SR;
    ph += dt; if (ph >= 1) ph -= 1; p2 += d2; if (p2 >= 1) p2 -= 1; let q = p2 + 0.5; if (q >= 1) q -= 1;
    const s = (2 * ph - 1 - blep(ph, dt)) + 0.55 * ((2 * p2 - 1 - blep(p2, d2)) - (2 * q - 1 - blep(q, d2)));
    if ((i & 7) === 0) flt.set(220 + cut * (0.16 + 0.84 * Math.exp(-tt / 0.08)) * (0.55 + 0.45 * vel), 2.0);
    let e = Math.exp(-tt / 0.24); if (tt < 0.0015) e *= tt / 0.0015; if (tt > dur) e *= Math.exp(-(tt - dur) / 0.05);
    const o = flt.run(s) * e * vel; L[n] += o * gl; Rr[n] += o * gr;
  }
}
// lead: three detuned saws + a square, vibrato that arrives late, glide from the previous note
function lead(t, dur, m, vel, prevM, pan = 0, bright = 1) {
  const f0 = mtof(m), n0 = Math.round(t * SR), rel = 0.11, len = Math.floor((dur + rel * 4) * SR), L = B.lead.L, Rr = B.lead.R;
  const det = [Math.pow(2, -9 / 1200), 1, Math.pow(2, 8 / 1200)], ph = [rnd(), rnd(), rnd()]; let pq = rnd();
  const fl = new SVF(), fr = new SVF(), vr = 5.3 + rs() * 0.35, vd = dur > 0.33 ? 0.17 : 0.03, vp = rnd() * TAU, gl = prevM == null ? 0 : (prevM - m);
  const [pl, pr] = panLR(pan);
  for (let i = 0; i < len; i++) {
    const n = n0 + i; if (n >= N) break; const tt = i / SR;
    const pm = gl * Math.exp(-tt / 0.022) + vd * sstep((tt - 0.16) / 0.3) * Math.sin(TAU * vr * tt + vp);
    const f = f0 * Math.pow(2, pm / 12), dt = f / SR;
    let a = 0, b = 0, c = 0;
    { let p = ph[0] + dt * det[0]; if (p >= 1) p -= 1; ph[0] = p; a = 2 * p - 1 - blep(p, dt); }
    { let p = ph[1] + dt; if (p >= 1) p -= 1; ph[1] = p; b = 2 * p - 1 - blep(p, dt); }
    { let p = ph[2] + dt * det[2]; if (p >= 1) p -= 1; ph[2] = p; c = 2 * p - 1 - blep(p, dt); }
    pq += dt * 0.5; if (pq >= 1) pq -= 1; const sq = (pq < 0.5 ? 0.22 : -0.22);
    if ((i & 15) === 0) { const c0 = (900 + 6400 * bright * vel * (0.5 + 0.5 * Math.exp(-tt / 0.4))); fl.set(c0, 1.1); fr.set(c0, 1.1); }
    let e = tt < 0.012 ? tt / 0.012 : 0.8 + 0.2 * Math.exp(-(tt - 0.012) / 0.25); if (tt > dur) e *= Math.exp(-(tt - dur) / rel) * Math.min(1, (len - i) / 500);
    e *= vel;
    L[n] += fl.run(b * 0.7 + a * 0.75 + c * 0.25 + sq) * e * pl * 1.414; Rr[n] += fr.run(b * 0.7 + a * 0.25 + c * 0.75 + sq) * e * pr * 1.414;
  }
}
// FM electric piano / bell (two operator pairs: body + tine)
function epn(t, dur, m, vel, pan) {
  const f = mtof(m), n0 = Math.round(t * SR), len = Math.floor((dur + 0.7) * SR), L = B.ep.L, Rr = B.ep.R, w = TAU * f / SR;
  const r2 = f * 14 < 13000 ? 14 : f * 7 < 13000 ? 7 : 3; const [gl, gr] = panLR(pan);
  for (let i = 0; i < len; i++) {
    const n = n0 + i; if (n >= N) break; const tt = i / SR, p = w * i;
    const s = Math.sin(p + 1.5 * vel * Math.exp(-tt / 0.6) * Math.sin(p)) * 0.8 + Math.sin(p * 1.002 + 0.85 * vel * Math.exp(-tt / 0.07) * Math.sin(p * r2)) * 0.38 * Math.exp(-tt / 0.45);
    let e = Math.exp(-tt / 1.3); if (tt < 0.002) e *= tt / 0.002; if (tt > dur) e *= Math.exp(-(tt - dur) / 0.16); e *= Math.min(1, (len - i) / 800);
    const o = s * e * vel; L[n] += o * gl; Rr[n] += o * gr;
  }
}

// =====================================================================
// THE SONG
// =====================================================================
const CH = {
  Am: { b: 33, p: [57, 60, 64, 67], a: [57, 64, 69, 72, 76] },
  F: { b: 29, p: [53, 57, 60, 64], a: [53, 60, 65, 69, 72] },
  C: { b: 36, p: [55, 60, 64, 67], a: [60, 64, 67, 72, 76] },
  G: { b: 31, p: [55, 59, 62, 67], a: [55, 62, 67, 71, 74] },
  Em: { b: 40, p: [55, 59, 62, 64], a: [52, 59, 64, 67, 71] },
  Dm: { b: 38, p: [53, 57, 60, 64], a: [50, 57, 62, 65, 69] },
  Es: { b: 28, p: [52, 57, 59, 64], a: [52, 59, 64, 69, 71] },
  E: { b: 28, p: [52, 56, 59, 64], a: [52, 59, 64, 68, 71] },
};
const SECT = [['intro', 0, 8], ['verse', 8, 8], ['build1', 16, 4], ['chorus1', 20, 8], ['break', 28, 8], ['build2', 36, 4], ['chorus2', 40, 16], ['outro', 56, 4]];
const PROG = [].concat(
  ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'], ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'], ['Dm', 'Dm', 'Es', 'E'],
  ['F', 'G', 'Am', 'C', 'F', 'G', 'Em', 'Am'], ['Dm', 'Am', 'F', 'C', 'Dm', 'Am', 'F', 'G'], ['Dm', 'Dm', 'Es', 'E'],
  ['F', 'G', 'Am', 'C', 'F', 'G', 'Em', 'Am', 'F', 'G', 'Am', 'C', 'F', 'G', 'Em', 'Am'], ['F', 'G', 'F', 'E'], ['Am']);
const secOf = bar => { for (const [name, s, l] of SECT) if (bar >= s && bar < s + l) return { name, start: s, len: l }; return { name: 'end', start: 60, len: 1 }; };
// automation: breakpoints in bars -> function of seconds
function auto(pts) { const ts = pts.map(p => T(p[0])), vs = pts.map(p => p[1]); return t => { if (t <= ts[0]) return vs[0]; for (let i = 1; i < ts.length; i++) if (t < ts[i]) { const x = (t - ts[i - 1]) / (ts[i] - ts[i - 1]); return vs[i - 1] + (vs[i] - vs[i - 1]) * x; } return vs[vs.length - 1]; }; }
const padCutA = auto([[0, 620], [4, 1000], [8, 1500], [16, 1500], [19.9, 4200], [20, 3600], [28, 3400], [28.2, 1100], [32, 1500], [36, 1700], [39.9, 4600], [40, 3900], [48, 4300], [56, 3600], [60, 1500], [61, 1900], [64, 700]]);
const padCut = t => padCutA(t) * 1.45 * (1 + 0.12 * Math.sin(TAU * 0.11 * t));
const arpCut = auto([[0, 850], [4, 1500], [8, 3100], [16, 2800], [20, 5200], [20.01, 4400], [28, 4200], [36, 900], [40, 5200], [40.01, 4600], [48, 5200], [56, 4200], [60, 1100]]);
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const dia = (m, k) => { const pc = ((m % 12) + 12) % 12, oct = Math.floor(m / 12); let i = SCALE.indexOf(pc); if (i < 0) return m + (k < 0 ? -3 : 3); i += k; const o = Math.floor(i / 7); return (oct + o) * 12 + SCALE[((i % 7) + 7) % 7]; };

// ---------------- drums ----------------
const K = (bar, st, v = 1) => kick(T(bar, st) + gs() * 0.0007, v * (0.95 + 0.07 * rnd()));
const S = (bar, st, v = 1, g) => snare(T(bar, st) + 0.004 + gs() * 0.0022, v * (0.92 + 0.1 * rnd()), g);
const CL = (bar, st, v = 1) => clap(T(bar, st) + 0.006 + gs() * 0.003, v * (0.9 + 0.15 * rnd()));
const H = (bar, st, v, open) => { const t = T(bar, st) + gs() * 0.0028 + ((st % 2) ? 0.004 : 0); if (open) hat(t, v * (0.9 + 0.15 * rnd()), 0.16, 0.28, S16 * open - 0.01); else hat(t, v * (0.82 + 0.3 * rnd()), 0.026 + 0.012 * rnd(), 0.28 + rs() * 0.05); };
const TM = (bar, st, i, v) => tom(T(bar, st) + gs() * 0.002, i, v * (0.92 + 0.12 * rnd()));
function tomFill(bar, from, v = 1) { // descending toms over the steps from..15
  const n = 16 - from; for (let k = 0; k < n; k++) { const idx = Math.min(3, Math.floor(k * 4 / n)); if (n > 4 && k % 2 === 1 && k < n - 3 && rnd() < 0.35) continue; TM(bar, from + k, idx, v * (0.7 + 0.3 * k / n)); }
}
for (let bar = 0; bar < NBARS; bar++) {
  const s = secOf(bar), rb = bar - s.start, name = s.name;
  if (name === 'intro') {
    if (rb >= 4) {
      K(bar, 0, 0.8); for (let st = 0; st < 16; st += 2) H(bar, st, (0.25 + 0.08 * (rb - 4)) * (st % 4 ? 1 : 0.7)); if (rb >= 6) { H(bar, 7, 0.2); H(bar, 15, 0.25); }
      if (rb === 7) { S(bar, 8, 0.75); S(bar, 10, 0.5, 0.2); tomFill(bar, 11, 0.9); }
    } else if (rb >= 2) for (let st = 2; st < 16; st += 4) H(bar, st, 0.16 + 0.03 * rb);
  } else if (name === 'verse') {
    if (rb === 0) crash(T(bar), 0.8);
    K(bar, 0); K(bar, 8, 0.95); if (rb % 2 === 1) K(bar, 10, 0.8); if (rb === 3) K(bar, 7, 0.7); if (rb === 6) K(bar, 15, 0.7);
    S(bar, 4); if (!(rb === 7)) S(bar, 12); if (rb === 1 || rb === 5) S(bar, 15, 0.22); if (rb === 2) S(bar, 7, 0.18);
    for (let st = 0; st < 16; st += 2) { if (st === 14 && rb % 2 === 1 && rb !== 7) H(bar, st, 0.5, 2); else H(bar, st, st % 4 ? 0.62 : 0.42); }
    if (rb % 2 === 0) H(bar, 13, 0.3); if (rb === 2 || rb === 5) H(bar, 5, 0.25);
    if (rb === 3) { TM(bar, 14, 1, 0.7); TM(bar, 15, 2, 0.8); }
    if (rb === 7) { S(bar, 12, 0.6); S(bar, 13, 0.7, 0.3); TM(bar, 14, 1, 0.85); TM(bar, 15, 3, 0.95); }
  } else if (name === 'build1' || name === 'build2') {
    const two = name === 'build2';
    if (rb === 0) crash(T(bar), 0.55);
    if (rb < 2) { for (const st of [0, 4, 8, 12]) K(bar, st, 0.95); S(bar, 4, 0.8); S(bar, 12, 0.85); for (let st = 0; st < 16; st++) H(bar, st, (st % 4 === 0 ? 0.45 : st % 2 ? 0.28 : 0.5) * (0.8 + 0.1 * rb)); if (rb === 1) { S(bar, 15, 0.3); if (two) S(bar, 14, 0.25); } }
    else if (rb === 2) { for (const st of [0, 4, 8, 12]) K(bar, st, 0.95); for (let st = 0; st < 16; st += 2) S(bar, st, 0.32 + 0.3 * st / 16, 0.35); for (let st = 0; st < 16; st++) H(bar, st, st % 2 ? 0.3 : 0.5); }
    else {
      K(bar, 0); K(bar, 4); K(bar, 8);
      if (!two) { for (let st = 0; st < 12; st++) S(bar, st, 0.5 + 0.45 * st / 12, 0.3 + 0.5 * st / 12); TM(bar, 12, 1, 0.95); TM(bar, 13, 3, 1); }
      else { for (let st = 0; st < 8; st++) S(bar, st, 0.5 + 0.3 * st / 8, 0.4); for (let st = 8; st < 12; st += 0.5) S(bar, st, 0.6 + 0.4 * (st - 8) / 4, 0.5); TM(bar, 12, 0, 0.95); TM(bar, 12.5, 1, 0.9); TM(bar, 13, 2, 1); TM(bar, 13.5, 3, 1); }
    }
  } else if (name === 'chorus1' || name === 'chorus2') {
    const pass2 = rb >= 8, r8 = rb % 8, big = r8 === 7, small = r8 === 3;
    if (r8 === 0) { crash(T(bar), pass2 ? 0.85 : 1, 1.2); }
    for (const st of [0, 4, 8, 12]) K(bar, st, st === 0 ? 1 : 0.96); if (r8 % 4 === 1) K(bar, 15, 0.7); if (r8 === 5) K(bar, 7, 0.65);
    S(bar, 4); CL(bar, 4, 0.55); if (!big) { S(bar, 12); CL(bar, 12, 0.6); }
    if (r8 === 2 || r8 === 6) S(bar, 7, 0.2); if (r8 === 0 || r8 === 4) S(bar, 15, 0.2);
    const lim = big ? 8 : small ? 12 : 16;
    for (let st = 0; st < lim; st++) {
      if (pass2 && st % 4 === 2) H(bar, st, 0.55, 1.6); else if (st === 14 && r8 % 2 === 0) H(bar, st, 0.55, 2); else H(bar, st, [0.6, 0.3, 0.52, 0.34][st % 4]);
    }
    if (small) tomFill(bar, 12, 0.9);
    if (big) {
      if (name === 'chorus2' && !pass2) { S(bar, 8, 0.9); S(bar, 9.5, 0.6, 0.3); S(bar, 11, 0.8); TM(bar, 12, 0, 0.9); TM(bar, 13, 1, 0.95); TM(bar, 14, 2, 1); TM(bar, 15, 3, 1); }
      else if (name === 'chorus2') { S(bar, 8, 0.85); TM(bar, 9, 0, 0.8); TM(bar, 10, 0, 0.9); S(bar, 11, 0.7, 0.4); TM(bar, 12, 1, 0.9); TM(bar, 13, 2, 0.95); S(bar, 14, 0.9); TM(bar, 15, 3, 1); }
      else { S(bar, 8, 0.85); S(bar, 9, 0.4, 0.2); tomFill(bar, 10, 1); }
    }
  } else if (name === 'break') {
    if (rb === 0) { K(bar, 0, 1); crash(T(bar), 0.9, 1.6); }
    if (rb >= 2 && rb < 4) for (let st = 2; st < 16; st += 4) H(bar, st, 0.22);
    if (rb >= 4) {
      K(bar, 0, 0.95); if (rb % 2 === 1) K(bar, 10, 0.75); S(bar, 8, 0.8); if (rb === 5) S(bar, 15, 0.2);
      for (let st = 0; st < 16; st += 2) H(bar, st, st % 4 ? 0.5 : 0.33); H(bar, 11, 0.22); if (rb % 2 === 0) H(bar, 15, 0.26);
      if (rb === 7) { S(bar, 12, 0.55, 0.3); S(bar, 14, 0.7, 0.4); S(bar, 15, 0.85); TM(bar, 13, 2, 0.7); }
    }
  } else if (name === 'outro') {
    if (rb === 0) crash(T(bar), 0.8, 1.4);
    if (rb < 3) { K(bar, 0, 0.95); K(bar, 10, 0.7); S(bar, 8, 0.85 - 0.08 * rb); for (let st = 0; st < 16; st += 2) H(bar, st, (st % 4 ? 0.5 : 0.34) * (1 - 0.2 * rb)); if (rb === 1) H(bar, 15, 0.25); }
    else { K(bar, 0, 0.9); TM(bar, 4, 0, 0.7); TM(bar, 8, 1, 0.8); TM(bar, 12, 2, 0.85); TM(bar, 14, 3, 0.95); }
  }
}
// final hit
K(60, 0, 1); crash(T(60), 0.75, 2.0); impact(T(60), 0.8);
// transitions
revCym(T(8), 1.6, 0.5); revCym(T(20), 2.2, 0.8); revCym(T(40), 2.4, 0.85); revCym(T(48), 1.2, 0.5); revCym(T(32), 1.5, 0.4); revCym(T(60), 2.0, 0.5);
riser(T(16), T(19, 14), 0.5); riser(T(36), T(39, 14), 0.62); riser(T(6), T(8), 0.22);
impact(T(20), 0.45); impact(T(28), 1.0); impact(T(40), 0.5); downer(T(28), 2.5, 0.6); downer(T(56), 2.0, 0.35);

// ---------------- bass ----------------
const below = n => { let x = n - 1; while (!SCALE.includes(((x % 12) + 12) % 12)) x--; return x; };
const above = n => { let x = n + 1; while (!SCALE.includes(((x % 12) + 12) % 12)) x++; return x; };
for (let bar = 0; bar < NBARS; bar++) {
  const s = secOf(bar), rb = bar - s.start, name = s.name, c = CH[PROG[bar]], root = c.b, next = CH[PROG[bar + 1]].b;
  const appr = next === root ? root + 12 : next > root ? below(next) : above(next);
  const bn = (st, len, m, v, br, mid) => bass(T(bar, st) + gs() * 0.0015, (T(bar, st + len) - T(bar, st)), m, v * (0.94 + 0.1 * rnd()), br, mid);
  if (name === 'intro') { if (rb >= 4) bn(0, 15.5, root + 12, 0.62, 0.1 + 0.05 * (rb - 4), 0.3); }
  else if (name === 'verse') {
    for (let st = 0; st < 16; st += 2) { let m = root, v = st % 4 === 0 ? 0.95 : 0.8; if (st === 10 && rb % 2 === 1) m = root + 12; if (st === 6 && rb % 4 === 2) m = root + 7; if (st === 14) { m = appr; v = 0.85; } bn(st, 1.55, m, v, 0.42, 0.5); }
  } else if (name === 'build1' || name === 'build2') {
    if (rb < 2) for (let st = 0; st < 16; st += 2) bn(st, 1.5, st === 14 && rb === 1 ? above(root) : root, st % 4 === 0 ? 0.95 : 0.82, 0.4 + 0.08 * rb, 0.5);
    else for (let st = 0; st < (rb === 3 ? 14 : 16); st++) bn(st, 0.78, root + (rb === 3 && st % 4 === 2 ? 12 : 0), (st % 4 === 0 ? 0.95 : st % 2 === 0 ? 0.82 : 0.7), 0.45 + 0.4 * ((rb - 2) * 16 + st) / 32, 0.7);
  } else if (name === 'chorus1' || name === 'chorus2') {
    const pass2 = rb >= 8, r8 = rb % 8;
    const oct = pass2 ? [6, 14, 11] : r8 % 2 ? [6, 14] : [14];
    for (let st = 0; st < 16; st++) { let m = root + (oct.includes(st) ? 12 : 0), v = st % 4 === 0 ? 1 : st % 2 === 0 ? 0.84 : 0.72; if (st === 15 && next !== root) m = appr; if (st === 13 && r8 === 3) m = root + 7; bn(st, 0.8, m, v, 0.62 + (pass2 ? 0.1 : 0), 0.9); }
  } else if (name === 'break') {
    if (rb < 4) bn(0, 15.6, root, 0.5, 0.1, 0);
    else { bn(0, 5.6, root, 0.9, 0.3, 0.4); bn(6, 3.6, root, 0.75, 0.3, 0.4); bn(10, 3.6, rb % 2 ? root + 12 : root + 7, 0.75, 0.32, 0.4); bn(14, 1.7, appr, 0.8, 0.35, 0.4); }
  } else if (name === 'outro') {
    if (rb < 3) for (let st = 0; st < 16; st += 2) bn(st, 1.6, st === 14 ? appr : root, (st % 4 === 0 ? 0.92 : 0.78) * (1 - 0.07 * rb), 0.4 - 0.06 * rb, 0.5);
    else { bn(0, 7.6, root, 0.85, 0.3, 0.4); bn(8, 7.8, root, 0.8, 0.25, 0.4); }
  }
}
bass(T(60), 4.2, 33, 0.9, 0.22, 0.5);

// ---------------- pad ----------------
for (let bar = 0; bar < NBARS; bar++) {
  const s = secOf(bar), name = s.name, c = CH[PROG[bar]]; let notes = c.p.slice(), v = 0.8;
  if (name.startsWith('chorus')) { notes.push(c.p[1] + 12, c.p[0] - 12); v = 1; }
  if (name === 'break') { notes.push(c.p[2] + 12); v = 0.9; }
  if (name === 'intro') v = 0.75; if (name === 'verse') v = 0.7; if (name === 'outro') v = 0.8;
  const early = 0.03 + rnd() * 0.02;
  pad(T(bar) - early, T(bar + 1) - T(bar) - 0.04, notes, v, padCut, name.startsWith('chorus') ? 0.05 : 0.16, name === 'break' ? 0.5 : 0.3);
}
pad(T(60) - 0.03, 3.2, [45, 57, 60, 64, 71, 76], 0.9, padCut, 0.08, 0.75);

// ---------------- arp ----------------
const ARP = { a: [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1], b: [0, 2, 1, 3, 2, 4, 3, 2, 0, 2, 1, 3, 2, 4, 3, 1], c: [0, 2, 4, 2, 1, 3, 4, 3, 0, 2, 4, 2, 1, 3, 2, 1], d: [4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 3, 4] };
for (let bar = 0; bar < NBARS; bar++) {
  const s = secOf(bar), rb = bar - s.start, name = s.name, c = CH[PROG[bar]];
  let pat = ARP.a, v = 0.7, tr = 0, steps = 16, hi = false;
  if (name === 'intro') { pat = rb % 2 ? ARP.b : ARP.a; v = 0.55 + 0.04 * rb; }
  else if (name === 'verse') { pat = rb % 4 === 3 ? ARP.d : rb % 2 ? ARP.b : ARP.a; v = 0.55; }
  else if (name.startsWith('build')) { pat = ARP.a; v = 0.6 + 0.1 * rb; if (rb === 3) steps = 14; }
  else if (name.startsWith('chorus')) { pat = rb % 4 === 3 ? ARP.d : ARP.c; v = 0.8; tr = 12; hi = rb >= 8; }
  else if (name === 'break') { if (rb < 4) continue; pat = ARP.b; v = 0.4 + 0.04 * rb; }
  else if (name === 'outro') { pat = ARP.a; v = 0.7 - 0.1 * rb; if (rb === 3) steps = 12; }
  for (let st = 0; st < steps; st++) {
    const acc = st % 4 === 0 ? 1 : st % 2 === 0 ? 0.8 : 0.66;
    const t = T(bar, st) + gs() * 0.002, d = (T(bar, st + 1) - T(bar, st)) * 0.85;
    pluck(t, d, c.a[pat[st]] + tr, v * acc * (0.9 + 0.2 * rnd()), (st % 2 ? 0.38 : -0.38), arpCut(t) * 1.5);
    if (hi && st % 2 === 0) pluck(t + 0.004, d * 1.6, Math.min(93, c.a[pat[(st + 6) % 16]] + 24), v * 0.42 * (0.85 + 0.3 * rnd()), (st % 4 ? -0.6 : 0.6), arpCut(t) * 1.7);
  }
}

// ---------------- lead (the hook) ----------------
const HOOK = [
  [[0, 3, 69], [3, 3, 72], [6, 6, 76], [12, 2, 74], [14, 2, 72]],
  [[0, 3, 74], [3, 3, 71], [6, 6, 67], [12, 2, 69], [14, 2, 71]],
  [[0, 3, 72], [3, 3, 76], [6, 6, 81], [12, 2, 79], [14, 2, 76]],
  [[0, 6, 79], [6, 4, 76], [10, 2, 74], [12, 2, 72], [14, 2, 74]],
  [[0, 3, 69], [3, 3, 72], [6, 6, 76], [12, 2, 77], [14, 2, 76]],
  [[0, 3, 74], [3, 3, 79], [6, 6, 83], [12, 2, 81], [14, 2, 79]],
  [[0, 6, 76], [6, 4, 79], [10, 2, 76], [12, 2, 74], [14, 2, 71]],
  [[0, 3, 72], [3, 3, 71], [6, 9, 69]],
];
const HOOK2 = HOOK.map(b => b.map(n => n.slice()));
HOOK2[3] = [[0, 6, 79], [6, 2, 81], [8, 2, 79], [10, 2, 76], [12, 2, 74], [14, 2, 76]];
HOOK2[5] = [[0, 3, 74], [3, 3, 79], [6, 4, 83], [10, 2, 84], [12, 2, 83], [14, 2, 79]];
HOOK2[7] = [[0, 3, 84], [3, 3, 83], [6, 10, 81]];
const leadNotes = []; // [bar, step, len, midi, vel, harmony?]
const addBars = (bar0, bars, v, harm) => bars.forEach((b, i) => b.forEach(n => leadNotes.push([bar0 + i, n[0], n[1], n[2], v * (n[3] || 1), harm])));
addBars(16, [[[0, 8, 74, 0.8], [8, 8, 77, 0.85]], [[0, 8, 81, 0.9], [8, 4, 79, 0.85], [12, 4, 77, 0.85]], [[0, 15, 76, 0.9]], [[0, 7, 80, 0.95], [7, 6.5, 83, 1]]], 0.72);
addBars(20, HOOK, 1);
addBars(32, [[[0, 7, 77, 0.8], [8, 8, 76, 0.75]], [[0, 11, 72, 0.8], [12, 4, 74, 0.7]], [[0, 7, 76, 0.85], [8, 8, 72, 0.8]], [[0, 14, 74, 0.85]]], 0.62);
addBars(36, [[[0, 8, 74, 0.8], [8, 8, 77, 0.85]], [[0, 8, 81, 0.9], [8, 4, 79, 0.85], [12, 4, 81, 0.9]], [[0, 8, 76, 0.9], [8, 8, 81, 0.95]], [[0, 6, 80, 0.95], [6, 7.5, 83, 1]]], 0.78);
addBars(40, HOOK, 1); addBars(48, HOOK2, 1.04, true);
addBars(56, [[[0, 3, 69], [3, 3, 72], [6, 10, 76]], [[0, 3, 74], [3, 3, 71], [6, 10, 67]], [[0, 3, 69], [3, 3, 72], [6, 6, 76], [12, 4, 74]], [[0, 8, 71], [8, 8, 68]]], 0.8);
leadNotes.push([60, 0, 18, 69, 0.8, false]);
{
  let prev = null, prevEnd = -9;
  for (const [bar, st, len, m, v, harm] of leadNotes) {
    const strong = st % 4 === 0 ? 1 : 0.93, long = len >= 6 ? 1.05 : len <= 2 ? 0.88 : 0.96;
    const t = T(bar, st) + 0.004 + gs() * 0.005 + (st === 0 ? 0.004 : 0), tEnd = bar === 60 ? t + 3.6 : T(bar, st + len * (len <= 2 ? 0.9 : 0.94));
    const vel = clamp(v * strong * long * (0.95 + 0.1 * rnd()), 0, 1.1), legato = t - prevEnd < 0.09;
    lead(t, tEnd - t, m, vel, legato ? prev : null, 0, 1);
    if (harm) { let hm = dia(m, -2); if (bar < 60 && CH[PROG[bar]].a.some(c => ((hm - c) % 12 + 12) % 12 === 1)) hm -= 1; lead(t + 0.007 + rnd() * 0.006, tEnd - t - 0.01, hm, vel * 0.5, legato ? dia(prev, -2) : null, 0.45, 0.85); }
    else if (bar >= 40 && bar < 48 && len >= 6) lead(t + 0.01, tEnd - t, m - 12, vel * 0.33, null, -0.4, 0.8);
    prev = m; prevEnd = tEnd;
  }
}

// ---------------- FM electric piano ----------------
const E = (bar, st, len, m, v, pan) => epn(T(bar, st) + 0.003 + gs() * 0.006, T(bar, st + len) - T(bar, st), m, clamp(v * (0.9 + 0.2 * rnd()), 0, 1), pan === undefined ? rs() * 0.3 : pan);
const VERSE = [
  [[4, 2, 76], [6, 2, 72], [8, 6, 69], [14, 2, 72]], [[0, 8, 69], [12, 2, 67], [14, 2, 69]],
  [[4, 2, 76], [6, 2, 74], [8, 6, 72], [14, 2, 76]], [[0, 10, 74], [12, 2, 71], [14, 2, 67]],
  [[4, 2, 76], [6, 2, 72], [8, 6, 81], [14, 2, 79]], [[0, 4, 77], [4, 4, 76], [8, 6, 72], [14, 2, 69]],
  [[0, 4, 67], [4, 2, 72], [6, 2, 76], [8, 6, 79], [14, 2, 76]], [[0, 12, 74]],
];
VERSE.forEach((b, i) => b.forEach(n => { E(8 + i, n[0], n[1], n[2], n[1] >= 6 ? 0.85 : 0.7); if (n[1] >= 6) E(8 + i, n[0], n[1], n[2] - 12, 0.4); }));
[[4, 2, 76], [6, 2, 72], [8, 8, 69]].forEach(n => E(4, n[0], n[1], n[2], 0.55)); [[4, 2, 76], [6, 2, 74], [8, 8, 72]].forEach(n => E(6, n[0], n[1], n[2], 0.6));
E(1, 8, 8, 81, 0.4, -0.4); E(3, 8, 8, 79, 0.42, 0.4);
// breakdown: broken chords in eighths, then answering the lead
for (let bar = 28; bar < 36; bar++) {
  const c = CH[PROG[bar]], rb = bar - 28, order = rb % 2 ? [0, 2, 3, 4, 3, 2, 1, 2] : [0, 1, 2, 4, 3, 2, 3, 1];
  for (let k = 0; k < 8; k++) { if (rb >= 4 && k % 4 === 3) continue; E(bar, k * 2, 3.5, c.a[order[k]] + (k === 3 ? 12 : 0) + 0, (k === 0 ? 0.8 : 0.55 + 0.05 * (k % 3)) * (0.85 + 0.03 * rb), (k % 2 ? 0.45 : -0.45)); }
  if (rb < 4) E(bar, 0, 14, c.b + 24, 0.6, 0);
}
// chorus: off-beat chord stabs, soft
for (let bar = 20; bar < 56; bar++) { if (bar >= 28 && bar < 40) continue; const c = CH[PROG[bar]]; for (const st of (bar % 2 ? [3, 6, 11, 14] : [3, 6, 10])) for (const m of [c.p[1], c.p[2], c.p[3]]) E(bar, st, 1.6, m + 12, 0.45, m % 2 ? 0.5 : -0.5); }
// final chord, rolled upwards
[57, 64, 69, 72, 76, 83, 88].forEach((m, i) => epn(T(60) + 0.02 + i * 0.085 + i * i * 0.006, 4, m, 0.75 - i * 0.04, (i % 2 ? 0.4 : -0.4) * (i / 6)));

// =====================================================================
// MIX
// =====================================================================
function stats(bus) { // peak and gated rms
  let pk = 0; const blk = 8820, p = []; for (let i = 0; i + blk <= N; i += blk) { let s = 0; for (let j = i; j < i + blk; j++) { const l = bus.L[j], r = bus.R[j]; s += l * l + r * r; const a = Math.max(Math.abs(l), Math.abs(r)); if (a > pk) pk = a; } p.push(s / (2 * blk)); }
  const mx = Math.max(...p), act = p.filter(x => x > mx * 0.003); return { pk, rms: Math.sqrt(act.reduce((a, b) => a + b, 0) / Math.max(1, act.length)) };
}
const dB = x => 20 * Math.log10(Math.max(x, 1e-12)), lin = d => Math.pow(10, d / 20);
function gain(bus, g) { for (let i = 0; i < N; i++) { bus.L[i] *= g; bus.R[i] *= g; } }
function chorus(bus, rate, base, depth, mix) {
  [bus.L, bus.R].forEach((a, ch) => { const M = 4096, buf = new Float32Array(M); let w = 0; for (let n = 0; n < N; n++) { buf[w] = a[n]; const d = (base + depth * Math.sin(TAU * rate * n / SR + ch * 1.9) + 0.4 * depth * Math.sin(TAU * rate * 2.3 * n / SR + ch * 0.7)) * SR / 1000; let rp = w - d; if (rp < 0) rp += M; const i0 = Math.floor(rp), fr = rp - i0; const y = buf[i0 & 4095] * (1 - fr) + buf[(i0 + 1) & 4095] * fr; a[n] = a[n] * (1 - mix * 0.3) + y * mix; w = (w + 1) & 4095; } });
}
function reverb(inL, inR, o) {
  const { rt, size, damp, pre, lpIn } = o, outL = new Float32Array(N), outR = new Float32Array(N), preN = Math.round(pre * SR);
  const mkAP = len => ({ b: new Float32Array(len), i: 0, len }), apL = [211, 347, 503, 89].map(mkAP), apR = [223, 359, 487, 97].map(mkAP), ag = 0.6;
  const len = [1031, 1327, 1523, 1871, 2137, 2473, 2819, 3191].map(x => Math.round(x * size)), bufs = len.map(l => new Float32Array(l)), idx = new Int32Array(8);
  const g = len.map(l => Math.pow(10, -3 * l / (rt * SR))), dc = 1 - Math.exp(-TAU * damp / SR), lp = new Float64Array(8), d = new Float64Array(8), o8 = new Float64Array(8), s8 = 1 / Math.sqrt(8);
  const ic = 1 - Math.exp(-TAU * lpIn / SR); let il = 0, ir = 0;
  for (let n = 0; n < N; n++) {
    let xl = n >= preN ? inL[n - preN] : 0, xr = n >= preN ? inR[n - preN] : 0;
    il += ic * (xl - il); ir += ic * (xr - ir); xl = il; xr = ir;
    for (let k = 0; k < 4; k++) { const a = apL[k], dl = a.b[a.i], y = dl - ag * xl; a.b[a.i] = xl + ag * y; if (++a.i >= a.len) a.i = 0; xl = y; const b = apR[k], dr = b.b[b.i], z = dr - ag * xr; b.b[b.i] = xr + ag * z; if (++b.i >= b.len) b.i = 0; xr = z; }
    for (let k = 0; k < 8; k++) { const v = bufs[k][idx[k]]; o8[k] = v; lp[k] += dc * (v - lp[k]); d[k] = lp[k] * g[k]; }
    for (let h = 1; h < 8; h <<= 1) for (let i = 0; i < 8; i += h << 1) for (let j = i; j < i + h; j++) { const a = d[j], b = d[j + h]; d[j] = a + b; d[j + h] = a - b; }
    for (let k = 0; k < 8; k++) { bufs[k][idx[k]] = d[k] * s8 + ((k & 1) ? xr : xl) * 0.5; if (++idx[k] >= len[k]) idx[k] = 0; }
    outL[n] = (o8[0] + o8[2] - o8[4] - o8[6]) * 0.5; outR[n] = (o8[1] + o8[3] - o8[5] - o8[7]) * 0.5;
  }
  return { L: outL, R: outR };
}
function pingpong(inL, inR, time, fb, lpHz, hpHz) {
  const D = Math.round(time * SR), bl = new Float32Array(D), br = new Float32Array(D), outL = new Float32Array(N), outR = new Float32Array(N);
  const lc = 1 - Math.exp(-TAU * lpHz / SR), hc = 1 - Math.exp(-TAU * hpHz / SR); let i = 0, a = 0, b = 0, c = 0, d = 0;
  for (let n = 0; n < N; n++) { const dl = bl[i], dr = br[i]; outL[n] = dl; outR[n] = dr; a += lc * (dr - a); b += hc * (a - b); c += lc * (dl - c); d += hc * (c - d); bl[i] = (inL[n] + inR[n]) * 0.5 + (a - b) * fb; br[i] = (c - d) * fb + 0; if (++i >= D) i = 0; }
  return { L: outL, R: outR };
}

// per-bus tone shaping
eq(B.kick, [['hp', 27, 0.7], ['pk', 58, 1.0, 1], ['pk', 280, 1.0, -4], ['pk', 3500, 0.8, 4]]);
eq(B.snare, [['hp', 140, 0.7], ['pk', 210, 1.2, 2], ['pk', 3000, 1.0, -1], ['hs', 6000, 0.7, 2]]);
eq(B.hats, [['hp', 6000, 0.7], ['hs', 12000, 0.7, -3.5]]);
eq(B.toms, [['hp', 70, 0.7], ['pk', 350, 1.0, -3]]);
eq(B.cym, [['hp', 3000, 0.7], ['hs', 11000, 0.7, -1.5]]);
eq(B.bass, [['hp', 33, 0.7], ['ls', 70, 0.7, -1.5], ['pk', 900, 0.8, 2], ['lp', 8000, 0.7]]);
chorus(B.pad, 0.31, 14, 3.2, 0.5);
eq(B.pad, [['hp', 170, 0.7], ['pk', 480, 0.9, -2.5], ['hs', 5000, 0.7, 2]]);
eq(B.arp, [['hp', 300, 0.7], ['hs', 5000, 0.7, 2.5]]);
eq(B.lead, [['hp', 260, 0.7], ['pk', 2900, 1.3, -1.5], ['hs', 6500, 0.7, 2], ['lp', 13000, 0.7]]);
chorus(B.ep, 0.55, 9, 2.2, 0.45);
eq(B.ep, [['hp', 200, 0.7], ['hs', 6000, 0.7, 2]]);
eq(B.fx, [['hp', 32, 0.7]]);

// level each bus to an explicit target (dBFS): drums by peak, tonal parts by RMS inside a reference passage (bars)
const TARGET = { kick: ['pk', -3.5], snare: ['pk', -5.5], hats: ['pk', -11.5], toms: ['pk', -7], cym: ['pk', -11.5], bass: ['rms', -15.5, 40, 48], pad: ['rms', -20.5, 40, 48], arp: ['rms', -22.5, 40, 48], lead: ['rms', -17.5, 40, 48], ep: ['rms', -21.5, 8, 16], fx: ['pk', -9] };
function rmsBars(bus, b0, b1) { const n0 = Math.round(T(b0) * SR), n1 = Math.min(N, Math.round(T(b1) * SR)); let s = 0; for (let i = n0; i < n1; i++) s += bus.L[i] * bus.L[i] + bus.R[i] * bus.R[i]; return Math.sqrt(s / (2 * Math.max(1, n1 - n0))); }
const report = {};
for (const k in B) { const s = stats(B[k]), [mode, tg, b0, b1] = TARGET[k]; const g = lin(tg) / (mode === 'pk' ? s.pk : rmsBars(B[k], b0, b1)); gain(B[k], g); report[k] = `${k}: gain ${dB(g).toFixed(1)} dB -> pk ${dB(s.pk * g).toFixed(1)}`; }

// final chord: the held notes die away like a struck chord ringing out
{ const n0 = Math.round((T(60) + 0.25) * SR); for (const k of ['bass', 'pad', 'lead']) for (let i = n0; i < N; i++) { const g = Math.exp(-(i - n0) / SR / 1.7); B[k].L[i] *= g; B[k].R[i] *= g; } }
// sidechain: everything sustained ducks under the kick
const duck = new Float32Array(N).fill(1);
for (const [t, v] of kickTimes) { const n0 = Math.round((t - 0.006) * SR), len = Math.floor(0.36 * SR); for (let i = 0; i < len; i++) { const n = n0 + i; if (n < 0 || n >= N) continue; const tt = i / SR - 0.006; const sh = tt < 0 ? 1 + tt / 0.006 : tt < 0.035 ? 1 : Math.exp(-(tt - 0.035) / 0.075); const g = 1 - Math.min(1, v) * sh; if (g < duck[n]) duck[n] = g; } }
function sidechain(bus, depth) { for (let i = 0; i < N; i++) { const g = 1 - depth * (1 - duck[i]); bus.L[i] *= g; bus.R[i] *= g; } }
sidechain(B.bass, 0.62); sidechain(B.pad, 0.58); sidechain(B.arp, 0.3); sidechain(B.ep, 0.3); sidechain(B.lead, 0.12);

// sends
function sendMix(list) { const o = mk(); for (const [bus, g] of list) for (let i = 0; i < N; i++) { o.L[i] += bus.L[i] * g; o.R[i] += bus.R[i] * g; } return o; }
const dIn = sendMix([[B.arp, 0.55], [B.lead, 0.42], [B.ep, 0.35]]);
const dly = pingpong(dIn.L, dIn.R, S16 * 3, 0.5, 4200, 350);
const hIn = sendMix([[B.pad, 0.5], [B.lead, 0.5], [B.arp, 0.3], [B.ep, 0.6], [B.fx, 0.5], [B.cym, 0.5], [B.toms, 0.2], [dly, 0.3], [B.snare, 0.08]]);
const hall = reverb(hIn.L, hIn.R, { rt: 2.6, size: 1.55, damp: 5200, pre: 0.028, lpIn: 9000 });
const pIn = sendMix([[B.snare, 0.5], [B.toms, 0.5], [B.hats, 0.25], [B.kick, 0.04]]);
const plate = reverb(pIn.L, pIn.R, { rt: 0.85, size: 0.8, damp: 5500, pre: 0.008, lpIn: 8000 });
eq(hall, [['hp', 260, 0.7], ['hs', 8000, 0.7, -1]]); eq(plate, [['hp', 220, 0.7]]); eq(dly, [['hp', 300, 0.7]]);
sidechain(hall, 0.35); sidechain(dly, 0.25);

if (process.env.SONG_VERBOSE) { const all = Object.assign({}, B, { dly, hall, plate }); console.log('section      ' + Object.keys(all).map(k => k.padStart(6)).join('')); for (const [name, s0, l] of SECT.concat([['end', 60, 2]])) console.log(name.padEnd(12) + Object.keys(all).map(k => dB(rmsBars(all[k], s0, s0 + l)).toFixed(0).padStart(6)).join('')); }
const mix = mk();
for (const [bus, g] of [[B.kick, 1], [B.snare, 1], [B.hats, 1], [B.toms, 1], [B.cym, 1], [B.bass, 1], [B.pad, 1], [B.arp, 1], [B.lead, 1], [B.ep, 1], [B.fx, 1], [dly, 0.55], [hall, 0.6], [plate, 0.5]])
  for (let i = 0; i < N; i++) { mix.L[i] += bus.L[i] * g; mix.R[i] += bus.R[i] * g; }

// fader rides: verses and breakdown sit a little under the choruses
{ const ride = auto([[0, 2.5], [4, 0], [8, -1.8], [16, -1.8], [19.9, -0.4], [20, 0], [28, 0], [28.1, -1.2], [36, -1.2], [39.9, -0.3], [40, 0], [48, 0.5], [56, 0.5], [56.1, -0.8], [61, -0.8]]); let g = 1; for (let i = 0; i < N; i++) { if ((i & 255) === 0) g = lin(ride(i / SR)); mix.L[i] *= g; mix.R[i] *= g; } }
// ---------- master ----------
eq(mix, [['hp', 24, 0.7], ['ls', 90, 0.7, -1.5], ['pk', 520, 0.7, -1.5], ['hs', 6500, 0.7, 2.2], ['hs', 13500, 0.7, -3.5]]);
// keep everything under 120 Hz mono
{ const c = 1 - Math.exp(-TAU * 120 / SR); let a = 0, b = 0; for (let i = 0; i < N; i++) { const sd = (mix.L[i] - mix.R[i]) * 0.5; a += c * (sd - a); b += c * (a - b); mix.L[i] -= b; mix.R[i] += b; } }
// gentle glue compression (stereo-linked, slow)
{ let env = 0; const at = 1 - Math.exp(-1 / (0.03 * SR)), rl = 1 - Math.exp(-1 / (0.25 * SR)), th = lin(-8), ratio = 1.5; for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(mix.L[i]), Math.abs(mix.R[i])); env += (p > env ? at : rl) * (p - env); const g = env > th ? Math.pow(env / th, 1 / ratio - 1) : 1; mix.L[i] *= g; mix.R[i] *= g; } }

function lufs(Lc, Rc) { // ITU-R BS.1770 integrated loudness
  const pre = (() => { const f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196, Kk = Math.tan(Math.PI * f0 / SR), Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416), a0 = 1 + Kk / Q + Kk * Kk; return [(Vh + Vb * Kk / Q + Kk * Kk) / a0, 2 * (Kk * Kk - Vh) / a0, (Vh - Vb * Kk / Q + Kk * Kk) / a0, 2 * (Kk * Kk - 1) / a0, (1 - Kk / Q + Kk * Kk) / a0]; })();
  const hp = (() => { const f0 = 38.13547087602444, Q = 0.5003270373238773, Kk = Math.tan(Math.PI * f0 / SR), a0 = 1 + Kk / Q + Kk * Kk; return [1, -2, 1, 2 * (Kk * Kk - 1) / a0, (1 - Kk / Q + Kk * Kk) / a0]; })();
  const kl = Float64Array.from(Lc), kr = Float64Array.from(Rc); for (const a of [kl, kr]) { runBiquad(a, pre); runBiquad(a, hp); }
  const blk = Math.round(0.4 * SR), hop = Math.round(0.1 * SR), z = [];
  for (let i = 0; i + blk <= N; i += hop) { let s = 0; for (let j = i; j < i + blk; j++) s += kl[j] * kl[j] + kr[j] * kr[j]; z.push(s / blk); }
  const ld = x => -0.691 + 10 * Math.log10(x), a = z.filter(x => ld(x) > -70), m1 = a.reduce((p, q) => p + q, 0) / a.length, b = a.filter(x => ld(x) > ld(m1) - 10);
  return ld(b.reduce((p, q) => p + q, 0) / b.length);
}
function limiter(bus, ceil) { // look-ahead brickwall: sliding minimum + release + box-smoothed attack
  const LA = 220, g = new Float32Array(N + LA + 1).fill(1), raw = new Float32Array(N);
  const TP = 8, taps = [1, 2, 3].map(ph => { const a = []; for (let k = -TP + 1; k <= TP; k++) { const x = k - ph / 4, w = 0.5 + 0.5 * Math.cos(Math.PI * x / TP); a.push(Math.sin(Math.PI * x) / (Math.PI * x) * w); } return a; });
  for (let i = 0; i < N; i++) {
    let p = Math.max(Math.abs(bus.L[i]), Math.abs(bus.R[i]));
    if (p > ceil * 0.6 && i >= TP && i < N - TP - 1) for (const a of taps) { let sl = 0, sr = 0; for (let k = 0; k < 2 * TP; k++) { sl += a[k] * bus.L[i - TP + 1 + k]; sr += a[k] * bus.R[i - TP + 1 + k]; } const q = Math.max(Math.abs(sl), Math.abs(sr)); if (q > p) p = q; }
    raw[i] = p > ceil ? ceil / p : 1;
  }
  // an inter-sample peak belongs to both of its neighbours
  { let prevRaw = 1; for (let i = 0; i < N; i++) { const r = raw[i]; if (prevRaw < raw[i]) raw[i] = prevRaw; prevRaw = r; } }
  const dq = new Int32Array(N); let h = 0, tl = 0, prev = 1; const rc = 1 - Math.exp(-1 / (0.09 * SR)); const rel = new Float32Array(N);
  let j = 0; for (let i = 0; i < N; i++) { const hi = Math.min(N - 1, i + LA); while (j <= hi) { while (tl > h && raw[dq[tl - 1]] >= raw[j]) tl--; dq[tl++] = j; j++; } while (dq[h] < i) h++; const m = raw[dq[h]]; prev = Math.min(m, prev + (1 - prev) * rc); rel[i] = prev; }
  let acc = 0, minG = 1, red = 0; for (let i = 0; i < N; i++) { acc += rel[i]; if (i >= LA) acc -= rel[i - LA]; const gg = i >= LA - 1 ? acc / LA : 1 < 0 ? 1 : Math.min(rel[i], acc / (i + 1)); g[i] = gg; }
  for (let i = 0; i < N; i++) { const gg = Math.min(g[i], raw[i] < 1 ? raw[i] : 1); bus.L[i] *= gg; bus.R[i] *= gg; if (gg < minG) minG = gg; if (gg < 0.999) red++; }
  return { minG, frac: red / N };
}
const TARGET_LUFS = -10.6, CEIL = lin(-1.6);
const l0 = lufs(mix.L, mix.R); gain(mix, lin(TARGET_LUFS - l0));
// soft clip the tallest transients a little before the limiter
{ const th = lin(1.5); for (let i = 0; i < N; i++) for (const a of [mix.L, mix.R]) { const x = a[i], ax = Math.abs(x); if (ax > th * 0.7) { const k = th * 0.7, r = th - k; a[i] = Math.sign(x) * (k + r * Math.tanh((ax - k) / r)); } } }
let lim = limiter(mix, CEIL);
let l1 = lufs(mix.L, mix.R);
if (Math.abs(l1 - TARGET_LUFS) > 0.15) { gain(mix, lin(TARGET_LUFS - l1)); lim = limiter(mix, CEIL); l1 = lufs(mix.L, mix.R); }
// trim silence handling: tiny fade over the last 0.4 s of the (already decayed) reverb tail so the file ends at true zero
{ const f = Math.floor(0.4 * SR); for (let i = 0; i < f; i++) { const g = i / f; mix.L[N - 1 - i] *= g; mix.R[N - 1 - i] *= g; } }

// ---------- write 16-bit stereo WAV (TPDF dither from the seeded generator) ----------
const data = Buffer.alloc(44 + N * 4);
data.write('RIFF', 0); data.writeUInt32LE(36 + N * 4, 4); data.write('WAVE', 8); data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22);
data.writeUInt32LE(SR, 24); data.writeUInt32LE(SR * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(N * 4, 40);
let peak = 0; const D2 = mulberry32(777);
for (let i = 0; i < N; i++) {
  for (let c = 0; c < 2; c++) { const x = (c ? mix.R[i] : mix.L[i]); let v = Math.round(x * 32767 + (D2() - D2()) * 0.5); v = clamp(v, -32767, 32767); if (Math.abs(v) > peak) peak = Math.abs(v); data.writeInt16LE(v, 44 + i * 4 + c * 2); }
}
const out = path.join(__dirname, 'song.wav'); fs.writeFileSync(out, data);
if (process.env.SONG_VERBOSE) { for (const k in report) console.log(report[k]); if (process.env.SONG_STEMS) { /* debugging aid only */ } }
console.log(`song.wav: ${(N / SR).toFixed(2)} s, peak ${dB(peak / 32768).toFixed(2)} dBFS, ${l1.toFixed(2)} LUFS (pre-master ${l0.toFixed(1)}), limiter min gain ${dB(lim.minG).toFixed(1)} dB active ${(lim.frac * 100).toFixed(1)}%`);
