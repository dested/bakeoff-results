// Mixing desk and mastering chain: per-track processing, sends, sidechain,
// filter automation, loudness measurement and a look-ahead true-peak limiter.
'use strict';

const { SR, TAU, db, clamp, stereo, SVF, Biquad, eq, Delay, chorus, addInto } = require('./dsp');

/** Gain curve that dips on every kick and recovers: the "pump". */
function duckCurve(n, kicks) {
  const c = new Float32Array(n);
  for (const k of kicks) {
    const s0 = Math.round(k.t * SR);
    for (let i = 0; i < SR * 0.4 && s0 + i < n; i++) {
      const s = i / SR;
      const v = (s < 0.006 ? s / 0.006 : Math.exp(-(s - 0.006) / 0.095)) * Math.min(1, k.vel * 1.1);
      if (v > c[s0 + i]) c[s0 + i] = v;
    }
  }
  return c;
}
function duck(buf, curve, depthDb) {
  const d = 1 - db(-depthDb);
  for (let i = 0; i < curve.length; i++) {
    const g = 1 - d * curve[i];
    buf.L[i] *= g;
    buf.R[i] *= g;
  }
  return buf;
}

function gain(buf, g) {
  for (let i = 0; i < buf.L.length; i++) { buf.L[i] *= g; buf.R[i] *= g; }
  return buf;
}

/** Feed-forward compressor, linked stereo. */
function compress(buf, { threshold, ratio, attack, release, makeup = 0, knee = 6 }) {
  const aa = Math.exp(-1 / (attack * SR));
  const ar = Math.exp(-1 / (release * SR));
  let env = 0;
  const mk = db(makeup);
  let g = 1;
  for (let i = 0; i < buf.L.length; i++) {
    const p = Math.max(buf.L[i] * buf.L[i], buf.R[i] * buf.R[i]);
    env = p > env ? aa * env + (1 - aa) * p : ar * env + (1 - ar) * p;
    if ((i & 7) === 0) {
      const over = 10 * Math.log10(env + 1e-12) - threshold;
      let red = 0;
      if (over > knee / 2) red = over * (1 - 1 / ratio);
      else if (over > -knee / 2) red = ((1 - 1 / ratio) * (over + knee / 2) ** 2) / (2 * knee);
      g = db(-red) * mk;
    }
    buf.L[i] *= g;
    buf.R[i] *= g;
  }
  return buf;
}

/** Electric-piano suitcase tremolo: the two channels swell in opposition. */
function autoPan(buf, rate, depth) {
  for (let i = 0; i < buf.L.length; i++) {
    const m = Math.sin((TAU * rate * i) / SR);
    buf.L[i] *= 1 - depth * (0.5 + 0.5 * m);
    buf.R[i] *= 1 - depth * (0.5 - 0.5 * m);
  }
  return buf;
}

/** Scale the side signal of a track. */
function widen(buf, k) {
  for (let i = 0; i < buf.L.length; i++) {
    const m = (buf.L[i] + buf.R[i]) * 0.5;
    const s = (buf.L[i] - buf.R[i]) * 0.5 * k;
    buf.L[i] = m + s;
    buf.R[i] = m - s;
  }
  return buf;
}

/** A short echo of the right channel in the left: the part spreads without losing its side. */
function haas(buf, time, g) {
  const d = Math.round(time * SR);
  for (let i = buf.L.length - 1; i >= d; i--) buf.L[i] += buf.R[i - d] * g;
  return buf;
}

/** Envelope-following auto-wah mixed with the dry guitar. */
function wah(buf, beat) {
  for (const ch of [buf.L, buf.R]) {
    const f = new SVF(1200, 2.6);
    let env = 0;
    for (let i = 0; i < ch.length; i++) {
      const x = ch[i];
      env += (Math.abs(x) - env) * (Math.abs(x) > env ? 0.006 : 0.0006);
      if ((i & 15) === 0) {
        const lfo = 0.5 - 0.5 * Math.cos((TAU * i) / SR / (beat * 8));
        f.set(650 + 850 * lfo + Math.min(950, env * 7000), 1.8);
      }
      f.tick(x);
      ch[i] = Math.tanh((x * 0.66 + f.bp * 1.05) * 1.5) / 1.5;
    }
  }
  return buf;
}

/** Widen a mono voice with two slowly drifting delayed copies, one per side. */
function doubler(buf, amount) {
  const n = buf.L.length;
  const d = new Delay(SR * 0.05);
  for (let i = 0; i < n; i++) {
    const x = (buf.L[i] + buf.R[i]) * 0.5;
    d.push(x);
    const a = d.read((0.014 + 0.0022 * Math.sin((TAU * 0.31 * i) / SR)) * SR);
    const b = d.read((0.021 + 0.0026 * Math.sin((TAU * 0.23 * i) / SR + 2)) * SR);
    buf.L[i] += (a - b * 0.35) * amount;
    buf.R[i] += (b - a * 0.35) * amount;
  }
  return buf;
}

/** Automated filter over a time window. `freq(u)` with u from 0 to 1. */
function sweep(buf, t0, t1, type, freq, q = 0.8) {
  const a = Math.round(t0 * SR);
  const b = Math.min(buf.L.length, Math.round(t1 * SR));
  const tail = Math.round(0.012 * SR);
  for (const ch of [buf.L, buf.R]) {
    const f1 = new SVF(freq(0), q);
    const f2 = new SVF(freq(0), 0.6);
    for (let i = a; i < b + tail && i < ch.length; i++) {
      const u = clamp((i - a) / (b - a), 0, 1);
      if ((i & 15) === 0) { f1.set(freq(u), q); f2.set(freq(u), 0.6); }
      f1.tick(ch[i]);
      f2.tick(type === 'lp' ? f1.lp : f1.hp);
      const y = type === 'lp' ? f2.lp : f2.hp;
      const w = i < b ? 1 : 1 - (i - b) / tail; // short crossfade back to dry
      ch[i] = y * w + ch[i] * (1 - w);
    }
  }
  return buf;
}

// ─────────────────────── loudness (ITU-R BS.1770) ───────────────────────
function kWeight(x) {
  let f0 = 1681.974450955533;
  const G = 3.999843853973347;
  let Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / SR);
  const Vh = Math.pow(10, G / 20);
  const Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const b = [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0];
  const a = [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];
  f0 = 38.13547087602444;
  Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / SR);
  a0 = 1 + K / Q + K * K;
  const c = [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
    const w = v - 2 * y1 + y2 - c[0] * z1 - c[1] * z2;
    x2 = x1; x1 = x[i];
    y2 = y1; y1 = v;
    z2 = z1; z1 = w;
    y[i] = w;
  }
  return y;
}
function loudness(buf) {
  const l = kWeight(buf.L);
  const r = kWeight(buf.R);
  const block = Math.round(0.4 * SR);
  const hop = Math.round(0.1 * SR);
  const z = [];
  for (let s = 0; s + block <= l.length; s += hop) {
    let e = 0;
    for (let i = s; i < s + block; i++) e += l[i] * l[i] + r[i] * r[i];
    z.push(e / block);
  }
  const lk = (p) => -0.691 + 10 * Math.log10(p + 1e-20);
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const abs = z.filter((p) => lk(p) > -70);
  const gate = lk(mean(abs)) - 10;
  return lk(mean(abs.filter((p) => lk(p) > gate)));
}

// ───────────────────────── true-peak limiter ─────────────────────────
function truePeaks(buf) {
  const n = buf.L.length;
  const TAPS = 16;
  const phases = [1, 2, 3].map((p) => {
    const h = [];
    for (let k = 0; k < TAPS; k++) {
      const x = k - (TAPS / 2 - 1) - p / 4;
      const win = 0.5 + 0.5 * Math.cos((Math.PI * x) / (TAPS / 2));
      h.push(x === 0 ? 1 : (Math.sin(Math.PI * x) / (Math.PI * x)) * win);
    }
    return h;
  });
  const peak = new Float32Array(n);
  for (const ch of [buf.L, buf.R]) {
    for (let i = 0; i < n; i++) {
      let m = Math.abs(ch[i]);
      if (m > 0.3 || (i + 1 < n && Math.abs(ch[i + 1]) > 0.3)) {
        for (const h of phases) {
          let s = 0;
          for (let k = 0; k < TAPS; k++) {
            const j = i + k - (TAPS / 2 - 1);
            if (j >= 0 && j < n) s += h[k] * ch[j];
          }
          if (Math.abs(s) > m) m = Math.abs(s);
        }
      }
      // an inter-sample peak between i and i+1 constrains both neighbours
      if (m > peak[i]) peak[i] = m;
      if (i + 1 < n && m > peak[i + 1]) peak[i + 1] = m;
    }
  }
  return peak;
}

function limit(buf, ceiling, { lookahead = 0.0025, release = 0.09 } = {}) {
  const n = buf.L.length;
  const L = Math.round(lookahead * SR);
  const peak = truePeaks(buf);
  const target = new Float32Array(n);
  for (let i = 0; i < n; i++) target[i] = peak[i] > ceiling ? ceiling / peak[i] : 1;
  // sliding minimum over [i, i + L]
  const mins = new Float32Array(n);
  const q = new Int32Array(n);
  let head = 0, tail = 0, next = 0;
  for (let i = 0; i < n; i++) {
    while (next <= Math.min(n - 1, i + L)) {
      while (tail > head && target[q[tail - 1]] >= target[next]) tail--;
      q[tail++] = next++;
    }
    while (q[head] < i) head++;
    mins[i] = target[q[head]];
  }
  const rc = 1 - Math.exp(-1 / (release * SR));
  let g = 1;
  for (let i = 0; i < n; i++) {
    g = mins[i] < g ? mins[i] : g + (mins[i] - g) * rc;
    mins[i] = g;
  }
  // moving average: a smooth attack that still arrives in time
  let sum = 0;
  const hist = new Float32Array(L).fill(1);
  sum = L;
  for (let i = 0; i < n; i++) {
    const k = i % L;
    sum += mins[i] - hist[k];
    hist[k] = mins[i];
    const gg = Math.min(1, sum / L);
    buf.L[i] *= gg;
    buf.R[i] *= gg;
  }
  return buf;
}

/** Gentle saturation above the knee, transparent below it. */
function softClip(buf, knee, top) {
  const span = top - knee;
  for (const ch of [buf.L, buf.R]) {
    for (let i = 0; i < ch.length; i++) {
      const a = Math.abs(ch[i]);
      if (a > knee) ch[i] = Math.sign(ch[i]) * (knee + span * Math.tanh((a - knee) / span));
    }
  }
  return buf;
}

// ───────────────────────────── the desk ─────────────────────────────
const BEAT = 60 / 118;

/** Insert processing for one track. Touches nothing else, so tracks can run in parallel. */
function inserts(name, buf) {
  const beat = BEAT;
  // tone shaping: everything but kick and bass is kept out of the low end
  if (name === 'kick') eq(buf, [['hp', 30, 0.7], ['peak', 58, 1.1, 1.5], ['peak', 320, 1.1, -4]]);
  if (name === 'snares') eq(buf, [['hp', 140, 0.7], ['peak', 420, 1, -2]]);
  if (name === 'hats') eq(buf, [['hp', 1800, 0.7], ['lp', 14500, 0.6]]);
  if (name === 'perc') eq(buf, [['hp', 130, 0.7]]);
  if (name === 'bass') {
    eq(buf, [['hp', 34, 0.7], ['peak', 95, 1, 1], ['peak', 260, 1, -1.5], ['peak', 900, 0.8, 2], ['lp', 6500, 0.7]]);
    compress(buf, { threshold: -13, ratio: 3, attack: 0.012, release: 0.11, makeup: 1.5 });
  }
  if (name === 'rhodes') {
    eq(buf, [['hp', 190, 0.7], ['peak', 380, 0.9, -2.5], ['peak', 2400, 0.8, 1.5], ['highshelf', 4000, 0.7, 2.5]]);
    autoPan(buf, 1 / beat / 0.5 / 1.6, 0.32);
    chorus(buf, { depth: 0.0022, rate: 0.55, mix: 0.55 });
    widen(buf, 1.5);
  }
  if (name === 'guitar') {
    eq(buf, [['hp', 330, 0.7], ['lp', 7800, 0.7]]);
    wah(buf, beat);
    eq(buf, [['peak', 3400, 1, -3], ['highshelf', 5000, 0.7, 1]]);
    haas(buf, 0.0115, 0.42);
  }
  if (name === 'strings') {
    eq(buf, [['hp', 260, 0.7], ['peak', 3200, 0.9, -2], ['highshelf', 5000, 0.7, 2], ['lp', 12000, 0.6]]);
    chorus(buf, { depth: 0.0032, base: 0.012, rate: 0.47, mix: 0.6, voices: 3 });
    widen(buf, 1.25);
  }
  if (name === 'choir') {
    eq(buf, [['hp', 300, 0.7], ['peak', 3000, 1, -2], ['lp', 8500, 0.7]]);
    chorus(buf, { depth: 0.0028, base: 0.014, rate: 0.37, mix: 0.5 });
  }
  if (name === 'brass') eq(buf, [['hp', 230, 0.7], ['peak', 2800, 1, -1.5]]);
  if (name === 'bell') eq(buf, [['hp', 380, 0.7], ['lp', 9000, 0.7]]);
  if (name === 'lead' || name === 'harm') {
    eq(buf, [['hp', 190, 0.7], ['peak', 420, 1, -1.5], ['peak', 1700, 0.8, 1.5], ['peak', 3600, 1.4, -2.5], ['lp', 8500, 0.7]]);
    compress(buf, { threshold: -17, ratio: 3, attack: 0.008, release: 0.12, makeup: 3 });
    doubler(buf, name === 'harm' ? 0.55 : 0.22);
    if (name === 'harm') widen(buf, 1.15);
  }
  if (name === 'fx') eq(buf, [['hp', 350, 0.7], ['lp', 9500, 0.7]]);
  return buf;
}

async function mixdown(tracks, song, run) {
  const n = tracks.kick.L.length;
  const beat = BEAT;
  const pump = duckCurve(n, song.parts.kick);
  const T = tracks;
  const bar = (b) => song.barStart[b];

  // fader levels, in dB
  const LEVEL = {
    kick: -7.8, snares: -7.8, hats: -9, perc: -11.5, bass: -5.4, rhodes: -9,
    guitar: -4.5, strings: -7, brass: -8.5, bell: -6.8, lead: -5.8, fx: -12, choir: -3.5, harm: -12,
  };
  for (const k of Object.keys(LEVEL)) gain(T[k], db(LEVEL[k]));

  duck(T.bass, pump, 5.5);
  duck(T.rhodes, pump, 3.5);
  duck(T.strings, pump, 4.5);
  duck(T.choir, pump, 4.5);
  duck(T.guitar, pump, 2);
  duck(T.brass, pump, 2);
  duck(T.bell, pump, 1.5);

  // ── sends ──
  const send = (list) => {
    const s = stereo(n);
    for (const [k, d] of list) addInto(s, T[k], db(d));
    return s;
  };
  const echoSend = send([['lead', -10.5], ['bell', -7], ['guitar', -19], ['brass', -16]]);
  for (const [b, from, to] of song.throws) {
    const a = Math.round(song.timeAt(b, from) * SR);
    const z = Math.round(song.timeAt(b, to) * SR);
    const edge = 0.01 * SR;
    for (let i = a; i < z && i < n; i++) {
      const g = 0.62 * Math.min(1, (i - a) / edge, (z - i) / edge);
      echoSend.L[i] += T.lead.L[i] * g;
      echoSend.R[i] += T.lead.R[i] * g;
    }
  }
  const [room, hall, echo] = await Promise.all([
    run({ kind: 'plate', input: send([['snares', -9], ['perc', -10], ['hats', -20], ['rhodes', -9], ['guitar', -12], ['brass', -8], ['lead', -12], ['bell', -9]]), opts: { decay: 0.48, damp: 0.34, predelay: 0.012 } }),
    run({ kind: 'plate', input: send([['strings', -6], ['lead', -10], ['bell', -8], ['fx', -6], ['snares', -16], ['brass', -12], ['choir', -5], ['harm', -9]]), opts: { decay: 0.72, damp: 0.42, predelay: 0.034 } }),
    run({ kind: 'echo', input: echoSend, opts: [beat * 0.75, 0.4, 3600, 500] }),
  ]);
  eq(room, [['hp', 280, 0.7], ['lp', 9000, 0.7]]);
  eq(hall, [['hp', 320, 0.7], ['lp', 8000, 0.7]]);
  duck(hall, pump, 4);
  duck(room, pump, 2);
  duck(echo, pump, 2);

  // ── buses ──
  const low = stereo(n); // kick and bass
  addInto(low, T.kick);
  addInto(low, T.bass);
  const music = stereo(n);
  for (const k of ['snares', 'perc', 'rhodes', 'guitar', 'strings', 'choir', 'brass', 'bell']) addInto(music, T[k]);
  addInto(music, room, db(-3));
  addInto(music, hall, db(-4));

  // the intro opens up like a filtered record; the build thins out before the drop
  const open = (u) => 850 * Math.pow(19000 / 850, Math.pow(u, 1.6));
  sweep(music, 0, bar(8), 'lp', open, 1.15);
  sweep(low, 0, bar(8), 'lp', open, 0.9);
  const thin = (hi) => (u) => 25 * Math.pow(hi / 25, u * u);
  sweep(music, bar(42), bar(44) - 0.012, 'hp', thin(700), 0.9);
  sweep(low, bar(42), bar(44) - 0.012, 'hp', thin(260), 0.8);

  const mix = stereo(n);
  addInto(mix, low);
  addInto(mix, music);
  addInto(mix, T.lead);
  addInto(mix, T.harm);
  addInto(mix, T.hats);
  addInto(mix, T.fx);
  addInto(mix, echo, db(-7));
  return ride(mix, song);
}

/**
 * Volume riding, as a hand on the master fader: verses sit back so that the
 * choruses arrive. Points are [bar, dB]; the fader glides between them.
 */
const RIDE = [
  [0, 4.6], [3.9, 3.2], [4, -2.6], [7.9, -1.4], [8, -1.8], [16, -1.7], [19.9, -0.3], [20, 0], [27.9, 0],
  [28, -1.7], [35.9, -1.2], [36, 0], [43.9, -0.3], [44, 0], [51.9, 0], [52, 0.5], [60, 0.3], [66, 0.3],
];
function ride(mix, song) {
  const pts = RIDE.map(([b, d]) => {
    const i = Math.floor(b);
    const t = song.barStart[i] + (b - i) * (song.barStart[i + 1] - song.barStart[i]) - 0.012;
    return [b === 0 ? 0 : t * SR, d];
  });
  let k = 0;
  for (let i = 0; i < mix.L.length; i++) {
    while (k + 2 < pts.length && i >= pts[k + 1][0]) k++;
    const u = clamp((i - pts[k][0]) / (pts[k + 1][0] - pts[k][0]), 0, 1);
    const g = db(pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u);
    mix.L[i] *= g;
    mix.R[i] *= g;
  }
  return mix;
}

/** Mastering: rumble filter, mono bass, tone, glue, loudness and limiting. */
function master(mix, { target = -11, ceilingDb = -1.25 } = {}) {
  eq(mix, [['hp', 31, 0.54], ['hp', 31, 1.31]]);
  // mid/side: nothing wide below ~150 Hz, a touch wider above
  const side = new Float32Array(mix.L.length);
  for (let i = 0; i < side.length; i++) side[i] = (mix.L[i] - mix.R[i]) * 0.5;
  const h1 = new Biquad('hp', 160, 0.54);
  const h2 = new Biquad('hp', 160, 1.31);
  const lift = new Biquad('highshelf', 2500, 0.6, 1.2);
  for (let i = 0; i < side.length; i++) {
    const mid = (mix.L[i] + mix.R[i]) * 0.5;
    const s = lift.tick(h2.tick(h1.tick(side[i]))) * 1.4;
    mix.L[i] = mid + s;
    mix.R[i] = mid - s;
  }
  eq(mix, [['lowshelf', 90, 0.7, -0.8], ['peak', 290, 0.8, -1.4], ['highshelf', 2200, 0.55, 2], ['peak', 4600, 0.7, 1.2], ['highshelf', 9000, 0.7, 0.2]]);
  // bring the mix to a known level before the glue compressor
  gain(mix, db(-15.5 - loudness(mix)));
  compress(mix, { threshold: -15, ratio: 1.8, attack: 0.025, release: 0.16, knee: 8 });

  const ceiling = db(ceilingDb);
  let g = db(target - loudness(mix));
  let out;
  let lufs = 0;
  for (let pass = 0; pass < 3; pass++) {
    out = { L: Float32Array.from(mix.L), R: Float32Array.from(mix.R) };
    gain(out, g);
    softClip(out, ceiling * 0.74, ceiling * 1.22);
    if (process.env.MASTER_REPORT) {
      const pk = truePeaks(out);
      let over = 0, max = 0;
      for (const v of pk) { if (v > ceiling) over++; if (v > max) max = v; }
      process.stderr.write(`  pass ${pass}: peak into limiter ${(20 * Math.log10(max / ceiling)).toFixed(1)} dB over, ${((100 * over) / pk.length).toFixed(2)}% of samples\n`);
    }
    limit(out, ceiling);
    lufs = loudness(out);
    if (Math.abs(lufs - target) < 0.08) break;
    g *= db((target - lufs) * 1.1);
  }
  return { out, lufs };
}

module.exports = { inserts, mixdown, master, loudness, truePeaks };
