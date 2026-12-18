// Every instrument in the song, synthesised sample by sample.
// Each function adds one note or hit into a stereo buffer. `r` is a seeded PRNG.
'use strict';

const { SR, TAU, mtof, clamp, panGains, saw, pulse, SVF, Delay } = require('./dsp');

const at = (t) => Math.max(0, Math.round(t * SR));

/** Loop helper: call gen(i, seconds) and add its mono result at `pan`. */
function render(buf, t, dur, pan, gen) {
  const s = at(t);
  const n = Math.min(buf.L.length - s, Math.ceil(dur * SR));
  const [gl, gr] = panGains(pan);
  const fade = Math.min(220, n >> 2); // 5 ms guard so no voice ends on a step
  for (let i = 0; i < n; i++) {
    let v = gen(i, i / SR);
    if (i > n - fade) v *= (n - i) / fade;
    buf.L[s + i] += v * gl;
    buf.R[s + i] += v * gr;
  }
}

// ───────────────────────────── drums ─────────────────────────────

/** Kick: swept sine (body) + short noise click, gently saturated. */
function kick(buf, t, vel, r, o = {}) {
  let ph = 0;
  const hp = new SVF(2500, 0.7);
  const base = o.f || 46;
  const tau = o.tau || 0.095;
  render(buf, t, 0.46, 0, (i, s) => {
    const f = base + 105 * Math.exp(-s / 0.021) + 38 * Math.exp(-s / 0.085);
    ph += f / SR;
    const env = s < 0.0025 ? s / 0.0025 : Math.exp(-Math.max(0, s - 0.038) / tau);
    const body = Math.tanh(1.9 * Math.sin(TAU * ph) * env) / Math.tanh(1.9);
    hp.tick(r.bi());
    const click = hp.hp * Math.exp(-s / 0.0016) * 0.22;
    return (body + click) * vel;
  });
}

/** Hand clap: three fast noise bursts then a tail, decorrelated left/right. */
function clap(buf, t, vel, r) {
  for (const side of [-0.55, 0.55]) {
    const bp = new SVF(1150 + 180 * r(), 1.1);
    const hp = new SVF(600, 0.7);
    const air = new SVF(5200, 0.8);
    const offs = [0, 0.0095 + 0.002 * r(), 0.0195 + 0.003 * r()];
    render(buf, t, 0.42, side, (i, s) => {
      let env = 0;
      for (const d of offs) if (s >= d) env = Math.max(env, Math.exp(-(s - d) / 0.0055));
      if (s >= 0.027) env = Math.max(env, 0.75 * Math.exp(-(s - 0.027) / 0.085));
      const x = r.bi();
      bp.tick(x);
      hp.tick(bp.bp);
      air.tick(x);
      return (hp.hp * 1.9 + air.bp * 0.35) * env * vel * 0.62;
    });
  }
}

/** Snare: two shell modes plus high-passed wire noise. */
function snare(buf, t, vel, r, pan = 0) {
  const hp = new SVF(1700, 0.7);
  const lp = new SVF(9000, 0.7);
  let p1 = 0;
  let p2 = 0;
  render(buf, t, 0.34, pan, (i, s) => {
    const bend = 1 + 0.25 * Math.exp(-s / 0.012);
    p1 += (188 * bend) / SR;
    p2 += (331 * bend) / SR;
    const tone = (Math.sin(TAU * p1) * 0.7 + Math.sin(TAU * p2) * 0.35) * Math.exp(-s / 0.055);
    hp.tick(r.bi());
    lp.tick(hp.hp);
    const wires = lp.lp * Math.exp(-s / (0.07 + 0.06 * vel));
    return (tone * 0.62 + wires * 0.72) * vel * Math.min(1, s / 0.001);
  });
}

const HAT_F = [205.3, 304.4, 369.6, 522.7, 540, 800];

/** Hi-hat: six detuned square waves (metal) + noise, band- and high-passed. */
function hat(buf, t, vel, r, o = {}) {
  const open = !!o.open;
  const bp = new SVF(8600, 0.9);
  const hp = new SVF(6200, 0.75);
  const lp = new SVF(12500, 0.6);
  const ph = HAT_F.map(() => r());
  const tau = open ? o.tau || 0.11 : 0.014 + 0.016 * vel;
  const hold = open ? 0.03 : 0;
  render(buf, t, open ? 0.42 : 0.14, o.pan ?? 0.36, (i, s) => {
    let m = 0;
    for (let k = 0; k < 6; k++) {
      const dt = (HAT_F[k] * 1.71) / SR;
      ph[k] = (ph[k] + dt) % 1;
      m += pulse(ph[k], dt, 0.5);
    }
    bp.tick(m * 0.17 + r.bi() * 0.75);
    hp.tick(bp.bp);
    lp.tick(hp.hp);
    const env = Math.min(1, s / 0.0012) * Math.exp(-Math.max(0, s - hold) / tau);
    return lp.lp * env * vel * 0.9;
  });
}

/** Shaker: band-limited noise with a soft attack, like beads arriving. */
function shaker(buf, t, vel, r, pan = -0.58) {
  const bp = new SVF(6400 + 900 * r(), 1.3);
  const atk = 0.012 + 0.008 * (1 - vel);
  render(buf, t, 0.16, pan, (i, s) => {
    bp.tick(r.bi());
    const env = s < atk ? Math.pow(s / atk, 2) : Math.exp(-(s - atk) / 0.028);
    return bp.bp * env * vel * 0.85;
  });
}

/** Tambourine: narrow noise resonances (the jingles) with a double strike. */
function tambourine(buf, t, vel, r, pan = -0.5) {
  const res = [5450, 7150, 8900, 10900].map((f) => new SVF(f * (0.97 + 0.06 * r()), 9));
  render(buf, t, 0.26, pan, (i, s) => {
    const x = r.bi();
    let y = 0;
    for (const f of res) {
      f.tick(x);
      y += f.bp;
    }
    let env = Math.min(1, s / 0.002) * Math.exp(-s / 0.045);
    if (s > 0.018) env += 0.55 * Math.exp(-(s - 0.018) / 0.05);
    return y * env * vel * 0.75;
  });
}

/** Conga: pitched membrane with a small slap. */
function conga(buf, t, vel, r, f, pan, slap = false) {
  let ph = 0;
  let ph2 = 0;
  const bp = new SVF(2300, 1.5);
  render(buf, t, 0.3, pan, (i, s) => {
    const fr = f * (1 + 0.18 * Math.exp(-s / 0.016));
    ph += fr / SR;
    ph2 += (fr * 2.31) / SR;
    bp.tick(r.bi());
    const tone = Math.sin(TAU * ph) * Math.exp(-s / (slap ? 0.04 : 0.12)) + 0.22 * Math.sin(TAU * ph2) * Math.exp(-s / 0.025);
    return (tone * 0.75 + bp.bp * Math.exp(-s / 0.009) * (slap ? 0.9 : 0.3)) * vel * Math.min(1, s / 0.0012);
  });
}

/** Tom, used for fills. */
function tom(buf, t, vel, r, f, pan) {
  let ph = 0;
  const lp = new SVF(2600, 0.7);
  render(buf, t, 0.55, pan, (i, s) => {
    ph += (f * (1 + 0.55 * Math.exp(-s / 0.03))) / SR;
    lp.tick(r.bi());
    return Math.tanh(1.4 * (Math.sin(TAU * ph) * Math.exp(-s / 0.16) + lp.lp * Math.exp(-s / 0.03) * 0.35)) * vel * Math.min(1, s / 0.0015);
  });
}

/** Crash / ride cymbal: a cloud of inharmonic partials over filtered noise. */
function cymbal(buf, t, vel, r, o = {}) {
  const ride = !!o.ride;
  const decay = o.decay || (ride ? 0.32 : 0.75);
  const dur = decay * 4;
  for (const side of [-0.7, 0.7]) {
    const hp = new SVF(ride ? 5200 : 3300, 0.6);
    const lp = new SVF(11500, 0.6);
    const parts = [];
    for (let k = 0; k < (ride ? 7 : 22); k++) {
      parts.push({ f: ride ? [3143, 3787, 4621, 5387, 6563, 7879, 9341][k] * (0.995 + 0.01 * r()) : 2200 + 7200 * r(), p: r(), a: ride ? 1 / (1 + k * 0.25) : 1 });
    }
    const np = ride ? 0.14 : 0.8;
    const pa = ride ? 0.1 : 0.04;
    render(buf, t, dur, ride ? o.pan ?? side * 0.3 + 0.25 : side, (i, s) => {
      let m = 0;
      for (const q of parts) m += Math.sin(TAU * (q.f * s + q.p)) * q.a;
      hp.tick(r.bi() * np);
      lp.tick(hp.hp + m * pa);
      const env = Math.min(1, s / 0.002) * (Math.exp(-s / decay) * 0.8 + 0.2 * Math.exp(-s / 0.04));
      const ping = ride ? Math.sin(TAU * 4150 * s) * Math.exp(-s / 0.05) * 0.14 : 0;
      return (lp.lp + ping) * env * vel * 0.5;
    });
  }
}

/** Reverse cymbal / noise riser that peaks exactly at t + dur. */
function riser(buf, t, dur, vel, r, o = {}) {
  const down = !!o.down;
  for (const side of [-0.8, 0.8]) {
    const bp = new SVF(400, 1.6);
    const hp = new SVF(300, 0.7);
    let ph = 0;
    render(buf, t, dur, side, (i, s) => {
      const u = down ? 1 - s / dur : s / dur;
      if ((i & 15) === 0) bp.set(350 * Math.pow(24, u) * (side < 0 ? 1 : 1.13), 1.6);
      bp.tick(r.bi());
      hp.tick(bp.bp);
      ph += (170 * Math.pow(6, u)) / SR;
      const env = u * u * (down ? 1 : Math.min(1, (dur - s) / 0.012)) * Math.min(1, s / 0.008);
      return (hp.hp * 1.3 + Math.sin(TAU * ph) * 0.07) * env * vel;
    });
  }
}

// ───────────────────────────── bass ─────────────────────────────

/** Electric/synth bass: saw + pulse through an enveloped 24 dB filter, with a sine sub. */
function bass(buf, n, r) {
  const { t, dur, midi, vel } = n;
  const f0 = mtof(midi);
  const lp1 = new SVF(400, 0.9);
  const lp2 = new SVF(400, 1.25);
  const click = new SVF(2600, 1.2);
  let p = 0;
  let q = 0.3;
  let sub = 0;
  const slide = n.slide ? n.slide - midi : 0;
  const pop = !!n.pop;
  const ghost = !!n.ghost;
  const rel = n.release ?? (ghost ? 0.012 : 0.028);
  render(buf, t, dur + rel * 5, 0, (i, s) => {
    const f = slide ? f0 * Math.pow(2, (slide * Math.exp(-s / 0.028)) / 12) : f0;
    const dt = f / SR;
    p = (p + dt) % 1;
    q = (q + dt * 1.0016) % 1;
    sub = (sub + dt) % 1;
    if ((i & 7) === 0) {
      const env = Math.exp(-s / (pop ? 0.06 : 0.085));
      const cut = 190 + 260 * vel + (pop ? 3600 : 1900) * vel * vel * env;
      lp1.set(cut, 0.85);
      lp2.set(cut * 1.15, pop ? 1.9 : 1.35);
    }
    lp1.tick(saw(p, dt) * 0.62 + pulse(q, dt * 1.0016, 0.32) * 0.3);
    lp2.tick(lp1.lp);
    let amp = Math.min(1, s / 0.0035) * (0.72 + 0.28 * Math.exp(-s / 0.16));
    if (s > dur) amp *= Math.exp(-(s - dur) / rel);
    click.tick(r.bi());
    const thumb = click.bp * Math.exp(-s / 0.006) * (pop ? 0.55 : ghost ? 0.3 : 0.12);
    const body = ghost ? lp2.lp * 0.4 * Math.exp(-s / 0.025) : lp2.lp * 0.85 + Math.sin(TAU * sub) * (pop ? 0.35 : 0.72);
    return (Math.tanh(1.5 * body * amp) * 0.72 + thumb * amp) * vel;
  });
}

// ───────────────────────────── keys ─────────────────────────────

/** Electric piano: FM tone pair + fast-decaying "tine" pair, velocity opens the timbre. */
function epiano(buf, n, r) {
  const { t, dur, midi, vel } = n;
  const f = mtof(midi) * Math.pow(2, (r.bi() * 2.5) / 1200);
  const tau = 1.7 * Math.pow(220 / f, 0.45);
  const rel = n.release ?? 0.085;
  const pan = clamp((midi - 61) / 14, -0.6, 0.6);
  let pc = r() * 0.02;
  render(buf, t, Math.min(dur + rel * 5, tau * 4), pan, (i, s) => {
    pc += f / SR;
    const w = TAU * pc;
    const idx = (0.25 + 1.9 * vel * vel) * Math.exp(-s / 0.42) + 0.22 * vel;
    const tone = Math.sin(w + idx * Math.sin(w));
    const tine = Math.sin(w * 1.0012 + 0.55 * vel * Math.exp(-s / 0.035) * Math.sin(w * 14));
    const bell = Math.sin(w * 7.03) * Math.exp(-s / 0.09) * 0.05 * vel;
    let env = Math.min(1, s / 0.004) * (0.82 * Math.exp(-s / tau) + 0.18 * Math.exp(-s / 0.12));
    if (s > dur) env *= Math.exp(-(s - dur) / rel);
    return (tone * 0.68 + tine * 0.32 + bell) * env * vel * 0.42;
  });
}

// ──────────────────────────── guitar ────────────────────────────

/** Funk guitar: Karplus-Strong string excited by a filtered pick burst. */
function pluckString(buf, t, midi, vel, r, o = {}) {
  const f = mtof(midi) * Math.pow(2, (r.bi() * 3) / 1200);
  const period = SR / f;
  const S = 0.5; // loop damping filter: delays half a sample
  const L = period - S;
  const line = new Delay(period + 8);
  const muted = !!o.muted;
  const dur = o.dur || 0.15;
  const N = Math.round(period);
  const exc = new Float64Array(N);
  const lp = new SVF(muted ? 2600 : 2400 + 4200 * vel, 0.6);
  for (let i = 0; i < N; i++) exc[i] = lp.tick(r.bi());
  const pick = Math.round(period * (0.12 + 0.05 * r()));
  let mean = 0;
  const x = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    x[i] = exc[i] - exc[(i - pick + N) % N] * 0.85;
    mean += x[i] / N;
  }
  const rho = (t60) => Math.pow(10, -3 / (t60 * f));
  const gOpen = rho(muted ? 0.07 : 1.1);
  const gStop = rho(0.045);
  let prev = 0;
  render(buf, t, muted ? 0.11 : dur + 0.07, o.pan || 0, (i, s) => {
    let v = i < N ? x[i] - mean : 0;
    if (i >= 2) {
      const d = line.read(L);
      const g = s > dur ? gStop : gOpen;
      v += g * ((1 - S) * d + S * prev);
      prev = d;
    }
    line.push(v);
    return v * vel * 0.8;
  });
}

// ─────────────────────────── strings ────────────────────────────

/** String section: six detuned, individually vibrating saws split across the stereo field. */
function strings(buf, n, r) {
  const { t, dur, midi, vel } = n;
  const f = mtof(midi);
  const attack = n.attack ?? 0.14;
  const rel = n.release ?? 0.3;
  const cents = [-13, 9, -5, 4, -8, 14];
  const s0 = at(t);
  const len = Math.min(buf.L.length - s0, Math.ceil((dur + rel * 4) * SR));
  const voices = cents.map((c, k) => ({
    ph: r(),
    base: (f * Math.pow(2, (c + r.bi() * 2) / 1200)) / SR,
    rate: (4.6 + 1.6 * r()) / SR,
    vph: r(),
    side: k % 2,
    dt: 0,
  }));
  const flt = [new SVF(3000, 0.6), new SVF(3000, 0.6)];
  const bright = 1500 + 3600 * vel + (f > 600 ? 800 : 0);
  const gain = vel * 0.085;
  for (let i = 0; i < len; i++) {
    const s = i / SR;
    let env = s < attack ? Math.pow(s / attack, 1.4) : 1;
    if (s > dur) env *= Math.exp(-(s - dur) / rel);
    if (n.swell) env *= 0.55 + 0.45 * Math.min(1, s / dur);
    if ((i & 31) === 0) {
      const cut = bright * (0.55 + 0.45 * Math.min(1, s / (attack * 2.5)));
      flt[0].set(cut, 0.6);
      flt[1].set(cut, 0.6);
    }
    let a = 0;
    let b = 0;
    for (let k = 0; k < 6; k++) {
      const v = voices[k];
      if ((i & 31) === 0) v.dt = v.base * (1 + 0.0032 * Math.sin(TAU * (v.rate * i + v.vph)) * Math.min(1, s / 0.3));
      v.ph += v.dt;
      if (v.ph >= 1) v.ph -= 1;
      const w = saw(v.ph, v.dt);
      if (v.side) b += w;
      else a += w;
    }
    const tail = i > len - 200 ? (len - i) / 200 : 1;
    buf.L[s0 + i] += flt[0].tick(a * 0.85 + b * 0.15) * env * gain * tail;
    buf.R[s0 + i] += flt[1].tick(b * 0.85 + a * 0.15) * env * gain * tail;
  }
}

/** Synth brass stab: three saws with a fast filter "bwah". */
function brass(buf, n, r) {
  const { t, dur, midi, vel } = n;
  const f = mtof(midi);
  for (const [c, pan] of [[-9, -0.75], [0, 0], [9, 0.75]]) {
    const lp = new SVF(500, 1.1);
    const dt = (f * Math.pow(2, c / 1200)) / SR;
    let ph = r();
    render(buf, t + r() * 0.004, dur + 0.12, pan, (i, s) => {
      const sc = 1 - 0.025 * Math.exp(-s / 0.02); // lips scoop up into the note
      ph = (ph + dt * sc) % 1;
      if ((i & 7) === 0) lp.set(380 + 5200 * vel * (1 - Math.exp(-s / 0.022)) * (0.4 + 0.6 * Math.exp(-s / 0.22)), 1.1);
      lp.tick(saw(ph, dt * sc));
      let env = Math.min(1, s / 0.014);
      if (s > dur) env *= Math.exp(-(s - dur) / 0.035);
      return Math.tanh(lp.lp * 1.3) * env * vel * 0.17;
    });
  }
}

// ─────────────────────────── bell / pluck ───────────────────────

/** Glassy FM pluck used for the counter-melody and arpeggios. */
function bell(buf, n, r) {
  const { t, dur, midi, vel } = n;
  const f = mtof(midi);
  let ph = 0;
  if (n.warm) {
    const lp = new SVF(900, 1.6);
    const dt = f / SR;
    let a = r();
    let b = r();
    render(buf, t, dur + 0.14, n.pan ?? 0, (i, s) => {
      a = (a + dt * 0.9972) % 1;
      b = (b + dt * 1.0028) % 1;
      if ((i & 7) === 0) lp.set(650 + 4200 * vel * Math.exp(-s / 0.11) + 500, 1.6);
      lp.tick(pulse(a, dt, 0.3) * 0.5 + saw(b, dt) * 0.5);
      let env = Math.min(1, s / 0.004) * (0.55 + 0.45 * Math.exp(-s / 0.14));
      if (s > dur) env *= Math.exp(-(s - dur) / 0.04);
      return lp.lp * env * vel * 0.17;
    });
  }
  render(buf, t, Math.min(dur + 0.5, 1.6), n.pan ?? 0, (i, s) => {
    ph += f / SR;
    const w = TAU * ph;
    const idx = 1.7 * vel * Math.exp(-s / 0.09) + 0.18;
    let env = Math.min(1, s / 0.002) * Math.exp(-s / 0.42);
    if (s > dur) env *= Math.exp(-(s - dur) / 0.16);
    return (Math.sin(w + idx * Math.sin(w * 3.0005)) * 0.8 + Math.sin(w * 2.001) * 0.2 * Math.exp(-s / 0.18)) * env * vel * 0.3;
  });
}

// ─────────────────────────── choir ──────────────────────────────

/** Vocoder-style choir: detuned saws through vowel formants that open from "oh" to "ah". */
function choir(buf, n, r) {
  const { t, dur, midi, vel } = n;
  const f = mtof(midi);
  const attack = 0.22;
  const rel = n.release ?? 0.28;
  const s0 = at(t);
  const len = Math.min(buf.L.length - s0, Math.ceil((dur + rel * 4) * SR));
  for (const [ch, cents] of [[buf.L, [-11, 3]], [buf.R, [-3, 12]]]) {
    const v = cents.map((c) => ({ ph: r(), dt: (f * Math.pow(2, c / 1200)) / SR, rate: 4.8 + r(), vph: r() }));
    const bp = [new SVF(500, 6), new SVF(900, 8), new SVF(2600, 9)];
    const lift = 0.97 + 0.06 * r(); // no two singers have the same mouth
    for (let i = 0; i < len; i++) {
      const s = i / SR;
      if ((i & 63) === 0) {
        const u = Math.min(1, s / (dur * 0.7));
        for (let k = 0; k < 3; k++) bp[k].set(Math.max(k ? 0 : f * 1.03, (VOWEL.o[k] + (VOWEL.a[k] - VOWEL.o[k]) * u) * lift), [6, 8, 9][k]);
      }
      let x = r.bi() * 0.05; // breath
      for (const q of v) {
        q.ph += q.dt * (1 + 0.004 * Math.sin(TAU * (q.rate * s + q.vph)));
        if (q.ph >= 1) q.ph -= 1;
        x += saw(q.ph, q.dt) * 0.5;
      }
      for (const b of bp) b.tick(x);
      let env = s < attack ? s / attack : 1;
      if (s > dur) env *= Math.exp(-(s - dur) / rel);
      if (i > len - 200) env *= (len - i) / 200;
      ch[s0 + i] += (bp[0].bp * 0.8 + bp[1].bp * 0.75 + bp[2].bp * 0.4) * env * vel * 0.22;
    }
  }
}

// ─────────────────────────── talk box ───────────────────────────

const VOWEL = {
  a: [760, 1180, 2650], o: [500, 880, 2500], u: [340, 720, 2300], e: [520, 1820, 2600],
  i: [310, 2250, 3000], ae: [670, 1680, 2500], er: [500, 1350, 1750], m: [280, 900, 2200],
};
// Each syllable is a path of [seconds after onset, vowel]; `c` is the consonant.
const SYL = {
  wa: { path: [[0, 'u'], [0.075, 'a']] },
  wo: { path: [[0, 'u'], [0.08, 'o']] },
  ya: { path: [[0, 'i'], [0.08, 'a']] },
  yeah: { path: [[0, 'i'], [0.06, 'e'], [0.2, 'ae']] },
  da: { path: [[0, 'e'], [0.04, 'a']], c: 'd' },
  dee: { path: [[0, 'e'], [0.05, 'i']], c: 'd' },
  doo: { path: [[0, 'o'], [0.05, 'u']], c: 'd' },
  ba: { path: [[0, 'm'], [0.045, 'a']] },
  oh: { path: [[0, 'o'], [0.3, 'u']] },
  ow: { path: [[0, 'a'], [0.1, 'a'], [0.24, 'u']] },
  ay: { path: [[0, 'e'], [0.18, 'i']] },
  ah: { path: [[0, 'a']] },
  wee: { path: [[0, 'u'], [0.09, 'i']] },
  love: { path: [[0, 'u'], [0.05, 'a'], [0.35, 'er']] },
};

/**
 * Talk box: one continuous, monophonic synth voice shaped by three moving formants.
 * Notes glide into each other when they are slurred.
 */
function talkbox(buf, notes, r) {
  notes = [...notes].sort((a, b) => a.t - b.t);
  if (!notes.length) return;
  const bpf = [new SVF(500, 7), new SVF(1500, 10), new SVF(2500, 11)];
  const body = new SVF(620, 0.7);
  const air = new SVF(3400, 0.7);
  const cons = new SVF(3200, 1.4);
  const soft = new SVF(5200, 0.6);
  let logf = Math.log2(mtof(notes[0].midi));
  let p1 = 0;
  let p2 = 0.4;
  let p3 = 0.7;
  const form = [...VOWEL.a];
  let amp = 0;
  for (let k = 0; k < notes.length; k++) {
    const n = notes[k];
    const next = notes[k + 1];
    const prev = notes[k - 1];
    const syl = SYL[n.syl || 'wa'];
    const slur = prev && n.t - (prev.t + prev.dur) < 0.06;
    const target = Math.log2(mtof(n.midi));
    const s0 = at(n.t);
    const dur = next ? Math.min(n.dur, next.t - n.t) : n.dur;
    const legatoNext = next && next.t - (n.t + dur) < 0.06;
    const end = legatoNext ? at(next.t) : Math.min(buf.L.length, at(n.t + dur + 0.16));
    const scoop = slur ? 0 : -(n.scoop ?? 0.7) / 12;
    if (!slur) logf = target + scoop;
    const dip = slur ? 0.55 : 0;
    for (let i = s0; i < end && i < buf.L.length; i++) {
      const s = (i - s0) / SR;
      logf += (target - logf) * (slur ? 0.0016 : 0.0021);
      const vibAmt = clamp((s - 0.17) / 0.25, 0, 1) * (n.vib ?? 1);
      const vib = Math.sin((TAU * 5.4 * i) / SR) * vibAmt * (19 / 1200);
      let fall = 0;
      if (n.fall && s > dur - 0.11) fall = -((s - dur + 0.11) / 0.11) * (3 / 12);
      const f = Math.pow(2, logf + vib + fall);
      const dt = f / SR;
      p1 = (p1 + dt) % 1;
      p2 = (p2 + dt * 1.0035) % 1;
      p3 = (p3 + dt * 0.4996) % 1;
      let vow = syl.path[0][1];
      for (const [when, v] of syl.path) if (s >= when) vow = v;
      const target3 = VOWEL[vow];
      for (let j = 0; j < 3; j++) form[j] += (target3[j] - form[j]) * 0.0016;
      if ((i & 15) === 0) {
        // Formants track the pitch a little so high notes stay full.
        bpf[0].set(Math.max(form[0], f * 1.05), 6.5);
        bpf[1].set(form[1], 9);
        bpf[2].set(form[2], 10);
      }
      let env;
      const want = s < dur ? (n.vel * (0.86 + 0.14 * Math.exp(-s / 0.12))) * (s > 0.3 && dur > 0.7 ? 1 + 0.12 * Math.sin(Math.PI * Math.min(1, (s - 0.3) / dur)) : 1) : 0;
      amp += (want - amp) * (want > amp ? 0.0045 : 0.0016);
      env = amp;
      if (s < 0.018 && dip) env *= 1 - dip * (1 - s / 0.018);
      const src = Math.tanh((saw(p1, dt) * 0.7 + pulse(p2, dt * 1.0035, 0.28) * 0.35 + pulse(p3, dt * 0.4996, 0.42) * 0.3) * 2.4);
      bpf[0].tick(src);
      bpf[1].tick(src);
      bpf[2].tick(src);
      body.tick(src);
      air.tick(src);
      let y = bpf[0].bp * 0.66 + bpf[1].bp * 1.08 + bpf[2].bp * 0.62 + body.lp * 0.19 + air.hp * 0.045;
      cons.tick(r.bi());
      if (syl.c === 'd') y += cons.bp * Math.exp(-s / 0.007) * 0.35;
      soft.tick(y);
      const out = Math.tanh(soft.lp * env * 1.7) * 0.5;
      buf.L[i] += out;
      buf.R[i] += out;
    }
    if (!legatoNext) amp = 0;
  }
}

module.exports = { kick, clap, snare, hat, shaker, tambourine, conga, tom, cymbal, riser, bass, epiano, pluckString, strings, brass, bell, choir, talkbox };
