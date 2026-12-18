// Lasthearth audio core: mixer graph + synthesis primitives.
// Every primitive has the shape (A, dest, time, opts) and only uses nodes that exist on both
// AudioContext and OfflineAudioContext, so the exact same code is used live and for offline measurement.

const bufCache = new Map();
function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
function cached(key, make) { let b = bufCache.get(key); if (!b) { b = make(); bufCache.set(key, b); } return b; }

function noiseBuf(sr, color) {
  return cached(sr + '|n|' + color, () => {
    const n = Math.floor(sr * 3), b = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 1 }), d = b.getChannelData(0);
    const r = lcg(color.length * 7919 + 13);
    if (color === 'white') { for (let i = 0; i < n; i++) d[i] = r() * 2 - 1; }
    else if (color === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < n; i++) {
        const w = r() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      }
    } else { // brown
      let last = 0;
      for (let i = 0; i < n; i++) { const w = r() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      const drift = d[n - 1] - d[0];
      for (let i = 0; i < n; i++) d[i] -= (drift * i) / n;
    }
    let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i]));
    const k = 0.95 / (pk || 1); for (let i = 0; i < n; i++) d[i] *= k;
    return b;
  });
}

// fire crackle loop: sparse random pops with very short decays
function crackleBuf(sr) {
  return cached(sr + '|crackle', () => {
    const n = Math.floor(sr * 6), b = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 1 }), d = b.getChannelData(0);
    const r = lcg(4242);
    let i = 0;
    while (i < n - 600) {
      i += Math.floor((-Math.log(1 - r() * 0.999) / 16) * sr) + 8; // ~16 pops per second
      if (i >= n - 600) break;
      const amp = Math.pow(r(), 3) * 0.9 + 0.05, len = Math.floor(sr * (0.0008 + r() * 0.004));
      let lp = 0; const col = 0.3 + r() * 0.6;
      for (let k = 0; k < len && i + k < n; k++) { const w = r() * 2 - 1; lp += (w - lp) * col; d[i + k] += lp * amp * Math.exp((-5 * k) / len); }
    }
    return b;
  });
}

function impulseBuf(sr) {
  return cached(sr + '|ir', () => {
    const len = Math.floor(sr * 2.9), b = new AudioBuffer({ length: len, sampleRate: sr, numberOfChannels: 2 });
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch), r = lcg(977 + ch * 131); const pre = Math.floor(sr * 0.012);
      let lp = 0;
      for (let i = pre; i < len; i++) {
        const tt = (i - pre) / sr;
        const w = r() * 2 - 1;
        const col = 0.55 * Math.exp(-tt * 1.3) + 0.06; // tail gets darker
        lp += (w - lp) * col;
        d[i] = lp * Math.exp(-tt / 0.62) * (tt < 0.004 ? tt / 0.004 : 1);
      }
      // a few early reflections
      for (let k = 0; k < 6; k++) { const at = pre + Math.floor(sr * (0.007 + r() * 0.06)); d[at] += (r() < 0.5 ? -1 : 1) * (0.5 - k * 0.06); }
    }
    return b;
  });
}

function curve(fn, n = 2048) { const c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = fn((i / (n - 1)) * 2 - 1); return c; }
const DIST = curve((x) => Math.tanh(3 * x));
const LIMIT = 0.885; // just under -1 dBFS
const CLIP = curve((x) => LIMIT * Math.tanh((2 * x) / LIMIT)); // input pre-scaled by 0.5 -> covers +-2.0

// Build the mixer. opts.bare skips the master chain (used to measure raw sound levels).
export function createMixer(ctx, opts = {}) {
  const sr = ctx.sampleRate;
  const A = {
    ctx, offline: !!opts.offline,
    rnd: opts.seed != null ? lcg(opts.seed) : Math.random,
    noise: { white: noiseBuf(sr, 'white'), pink: noiseBuf(sr, 'pink'), brown: noiseBuf(sr, 'brown') },
    crackle: crackleBuf(sr), dist: DIST,
  };
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  A.sfxBus = gain(1); A.musicBus = gain(1); A.ambBus = gain(1);
  A.sfxVol = gain(0.8); A.musicVol = gain(0.5); A.ambVol = gain(0.8);
  A.duck = ctx.createBiquadFilter(); A.duck.type = 'lowpass'; A.duck.frequency.value = 20000; A.duck.Q.value = 0.5;
  A.rev = gain(1);
  const conv = ctx.createConvolver(); conv.buffer = impulseBuf(sr);
  const revOut = gain(opts.reverb ?? 0.9);
  A.rev.connect(conv); conv.connect(revOut);
  A.musicRev = gain(0.5); A.ambRev = gain(0.4);
  A.sfxBus.connect(A.sfxVol); A.musicBus.connect(A.musicVol); A.ambBus.connect(A.ambVol);
  A.musicBus.connect(A.musicRev); A.musicRev.connect(A.rev);
  A.ambBus.connect(A.ambRev); A.ambRev.connect(A.rev);
  A.sfxVol.connect(A.duck); A.ambVol.connect(A.duck); revOut.connect(A.duck);
  A.musicDuck = gain(1); // music dips a little under loud moments
  A.musicVol.connect(A.musicDuck); A.musicDuck.connect(A.duck);
  if (opts.bare) { A.duck.connect(ctx.destination); A.master = A.duck; return A; }
  A.master = gain(opts.master ?? 0.5);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.25;
  const pre = gain(0.5), clip = ctx.createWaveShaper(); clip.curve = CLIP; clip.oversample = '2x';
  A.duck.connect(A.master); A.master.connect(comp); comp.connect(pre); pre.connect(clip); clip.connect(ctx.destination);
  A.comp = comp; A.out = clip;
  return A;
}

// ---------------------------------------------------------------------------------------------
// envelopes
// ---------------------------------------------------------------------------------------------
export function envAD(p, t, a, dur, pk, hold, lin) {
  a = Math.max(0.001, Math.min(a, dur * 0.9));
  p.setValueAtTime(0, t); p.linearRampToValueAtTime(pk, t + a);
  if (hold && a + hold < dur) p.setValueAtTime(pk, t + a + hold);
  if (lin) p.linearRampToValueAtTime(0, t + dur);
  else { p.exponentialRampToValueAtTime(Math.max(pk * 0.0012, 1e-5), t + dur); p.linearRampToValueAtTime(0, t + dur + 0.02); }
}
export function envASR(p, t, a, dur, r, pk) {
  a = Math.max(0.002, Math.min(a, dur * 0.6)); r = Math.max(0.005, Math.min(r, dur - a));
  p.setValueAtTime(0, t); p.linearRampToValueAtTime(pk, t + a);
  p.setValueAtTime(pk, t + dur - r); p.linearRampToValueAtTime(0, t + dur);
}
const F = (f) => Math.max(18, Math.min(19000, f));

// ---------------------------------------------------------------------------------------------
// primitives
// ---------------------------------------------------------------------------------------------
// tone: {type, f, fm (mid freq), mp (mid position 0..1), f2, ft, dur, a, g, hold, lin, det, vib, vibD, lp, lp2, q}
export function tone(A, d, t, o) {
  const c = A.ctx, dur = o.dur ?? 0.2, pk = o.g ?? 0.3;
  const osc = c.createOscillator(); osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(F(o.f), t);
  if (o.fm) osc.frequency.exponentialRampToValueAtTime(F(o.fm), t + dur * (o.mp ?? 0.4));
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(F(o.f2), t + (o.ft ?? dur));
  if (o.det) osc.detune.setValueAtTime(o.det, t);
  if (o.vib) {
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vibD ?? o.f * 0.02;
    if (o.vibA) { lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vibD ?? o.f * 0.02, t + o.vibA); }
    l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.06);
  }
  const g = c.createGain();
  if (o.r) envASR(g.gain, t, o.a ?? 0.01, dur, o.r, pk); else envAD(g.gain, t, o.a ?? 0.004, dur, pk, o.hold, o.lin);
  let out = osc;
  if (o.lp) {
    const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = o.q ?? 0.7; fl.frequency.setValueAtTime(F(o.lp), t);
    if (o.lp2) fl.frequency.exponentialRampToValueAtTime(F(o.lp2), t + (o.lpt ?? dur));
    out.connect(fl); out = fl;
  }
  out.connect(g); g.connect(d);
  osc.start(t); osc.stop(t + dur + 0.06);
}

// nz: filtered noise burst. {color, ft, f, fm, mp, f2, q, dur, a, g, hold, lin, am, amD, rate}
export function nz(A, d, t, o) {
  const c = A.ctx, dur = o.dur ?? 0.2, pk = o.g ?? 0.3;
  const src = c.createBufferSource(); src.buffer = A.noise[o.color || 'white']; src.loop = true;
  if (o.rate) src.playbackRate.value = o.rate;
  const fl = c.createBiquadFilter(); fl.type = o.ft || 'bandpass'; fl.Q.value = o.q ?? 1;
  fl.frequency.setValueAtTime(F(o.f ?? 1000), t);
  if (o.fm) fl.frequency.exponentialRampToValueAtTime(F(o.fm), t + dur * (o.mp ?? 0.4));
  if (o.f2) fl.frequency.exponentialRampToValueAtTime(F(o.f2), t + dur);
  const g = c.createGain();
  if (o.r) envASR(g.gain, t, o.a ?? 0.01, dur, o.r, pk); else envAD(g.gain, t, o.a ?? 0.003, dur, pk, o.hold, o.lin);
  src.connect(fl);
  let out = fl;
  if (o.am) {
    const amp = c.createGain(), l = c.createOscillator(), lg = c.createGain(); const dp = o.amD ?? 0.45;
    amp.gain.value = 1 - dp; l.type = o.amT || 'sine'; l.frequency.value = o.am; lg.gain.value = dp;
    if (o.am2) l.frequency.linearRampToValueAtTime(o.am2, t + dur);
    l.connect(lg); lg.connect(amp.gain); l.start(t); l.stop(t + dur + 0.06); out.connect(amp); out = amp;
  }
  out.connect(g); g.connect(d);
  src.start(t, A.rnd() * 2.2); src.stop(t + dur + 0.06);
}

// metal: inharmonic partials (struck metal). {f, dur, g, ratios, bright}
export function metal(A, d, t, o) {
  const R = o.ratios || [1, 2.76, 5.4, 8.93, 11.34], dur = o.dur ?? 0.4, pk = o.g ?? 0.2;
  for (let i = 0; i < R.length; i++) {
    const fr = o.f * R[i]; if (fr > 15000) break;
    tone(A, d, t, { f: fr * (1 + (A.rnd() - 0.5) * 0.006), dur: dur / (1 + i * (o.damp ?? 0.7)), a: 0.001, g: pk / (1 + i * (o.bright ? 0.25 : 0.6)) });
  }
}

const BELL_R = [0.5, 1, 1.19, 1.5, 2, 2.51, 3.01, 4.17], BELL_G = [0.45, 1, 0.55, 0.3, 0.45, 0.22, 0.16, 0.08], BELL_D = [1.2, 1, 0.8, 0.6, 0.5, 0.35, 0.28, 0.2];
export function bell(A, d, t, o) {
  const dur = o.dur ?? 2.5, pk = o.g ?? 0.2;
  for (let i = 0; i < BELL_R.length; i++) {
    const fr = o.f * BELL_R[i]; if (fr > 14000) break;
    tone(A, d, t, { f: fr, dur: dur * BELL_D[i], a: 0.002, g: pk * BELL_G[i] });
  }
  if (o.strike !== false) nz(A, d, t, { ft: 'bandpass', f: o.f * 3, q: 1.5, dur: 0.03, g: pk * 0.5 });
}

// growl: animal / monster voice. {f, fm, f2, dur, g, form, form2, q, rough, a, hold, lp}
export function growl(A, d, t, o) {
  const c = A.ctx, dur = o.dur ?? 0.4, f = o.f ?? 100, pk = o.g ?? 0.3, f2 = o.f2 ?? f * 0.7;
  const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
  o1.frequency.setValueAtTime(F(f), t); o2.frequency.setValueAtTime(F(f * 0.503), t);
  if (o.fm) { o1.frequency.exponentialRampToValueAtTime(F(o.fm), t + dur * 0.35); o2.frequency.exponentialRampToValueAtTime(F(o.fm * 0.503), t + dur * 0.35); }
  o1.frequency.exponentialRampToValueAtTime(F(f2), t + dur); o2.frequency.exponentialRampToValueAtTime(F(f2 * 0.503), t + dur);
  const am = c.createGain(); am.gain.value = 0.6;
  const l = c.createOscillator(), lg = c.createGain(); l.type = 'sawtooth'; l.frequency.value = (o.rough ?? 28) * (0.9 + A.rnd() * 0.2); lg.gain.value = 0.4;
  l.connect(lg); lg.connect(am.gain);
  const sh = c.createWaveShaper(); sh.curve = A.dist;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = o.q ?? 1.4; bp.frequency.setValueAtTime(F(o.form ?? 600), t);
  if (o.form2) bp.frequency.exponentialRampToValueAtTime(F(o.form2), t + dur);
  const body = c.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = o.lp ?? 260; const bg = c.createGain(); bg.gain.value = o.body ?? 0.5;
  const g = c.createGain(); envAD(g.gain, t, o.a ?? 0.03, dur, pk, o.hold);
  o1.connect(am); o2.connect(am); am.connect(sh); sh.connect(bp); bp.connect(g); sh.connect(body); body.connect(bg); bg.connect(g); g.connect(d);
  for (const n of [o1, o2, l]) { n.start(t); n.stop(t + dur + 0.06); }
}

const VOWEL = { ah: [[650, 1], [1080, 0.5], [2650, 0.2]], oo: [[350, 1], [800, 0.4], [2400, 0.1]], ee: [[300, 1], [2200, 0.35], [3000, 0.2]] };
// choir: formant-filtered saw stack. {f: number|number[], dur, a, r, g, vowel}
export function choir(A, d, t, o) {
  const c = A.ctx, fs = Array.isArray(o.f) ? o.f : [o.f], dur = o.dur ?? 2, pk = (o.g ?? 0.15) / Math.sqrt(fs.length);
  const mix = c.createGain(); mix.gain.value = 0.5;
  for (const f of fs) for (const det of [-8, 7]) {
    const os = c.createOscillator(); os.type = 'sawtooth'; os.frequency.setValueAtTime(F(f), t); os.detune.value = det;
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 4.6 + A.rnd() * 1.2; lg.gain.value = f * 0.004; l.connect(lg); lg.connect(os.frequency);
    os.connect(mix); os.start(t); os.stop(t + dur + 0.06); l.start(t); l.stop(t + dur + 0.06);
  }
  const g = c.createGain(); envASR(g.gain, t, o.a ?? 0.5, dur, o.r ?? 0.8, pk);
  for (const [ff, fg] of VOWEL[o.vowel || 'ah']) {
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = 5; const bg = c.createGain(); bg.gain.value = fg * 2.2;
    mix.connect(bp); bp.connect(bg); bg.connect(g);
  }
  g.connect(d);
}

// pad: bowed-string-like chord voice. {f, dur, a, r, g, cut, det}
export function pad(A, d, t, o) {
  const c = A.ctx, dur = o.dur ?? 3, pk = o.g ?? 0.1, cut = o.cut ?? 800, a = o.a ?? 1;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8;
  lp.frequency.setValueAtTime(F(cut * 0.45), t); lp.frequency.linearRampToValueAtTime(F(cut), t + a); lp.frequency.linearRampToValueAtTime(F(cut * 0.6), t + dur);
  const g = c.createGain(); envASR(g.gain, t, a, dur, o.r ?? 1.4, pk);
  for (const det of o.dets || [-9, 0, 8]) {
    const os = c.createOscillator(); os.type = o.type || 'sawtooth'; os.frequency.setValueAtTime(F(o.f), t); os.detune.value = det + (A.rnd() - 0.5) * 3;
    if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.f * 0.006, t + Math.min(dur * 0.5, 0.6)); l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + dur + 0.06); }
    os.connect(lp); os.start(t); os.stop(t + dur + 0.06);
  }
  lp.connect(g); g.connect(d);
}

// pluck: lute / harp-like. {f, dur, g, bright}
export function pluck(A, d, t, o) {
  const c = A.ctx, dur = o.dur ?? 1.2, pk = o.g ?? 0.2;
  const o1 = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(); o1.type = 'triangle'; o2.type = 'sawtooth';
  o1.frequency.setValueAtTime(F(o.f), t); o2.frequency.setValueAtTime(F(o.f), t); o2.detune.value = 4; g2.gain.value = 0.35;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2;
  lp.frequency.setValueAtTime(F(o.f * (o.bright ?? 7)), t); lp.frequency.exponentialRampToValueAtTime(F(o.f * 1.3), t + dur * 0.55);
  const g = c.createGain(); envAD(g.gain, t, 0.003, dur, pk);
  o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(d);
  o1.start(t); o2.start(t); o1.stop(t + dur + 0.06); o2.stop(t + dur + 0.06);
}

// drum: pitched thump + noise body. {f, f2, dur, g, n, nf}
export function drum(A, d, t, o = {}) {
  const dur = o.dur ?? 0.4, g = o.g ?? 0.5;
  tone(A, d, t, { f: o.f ?? 95, f2: o.f2 ?? 42, ft: dur * 0.5, dur, a: 0.002, g });
  if ((o.n ?? 0.5) > 0) nz(A, d, t, { color: 'brown', ft: 'lowpass', f: o.nf ?? 420, dur: dur * 0.5, g: g * (o.n ?? 0.5) });
}

// crack: a run of tiny bright clicks (fire crackle, debris, bones). {dur, n, g, f}
export function crack(A, d, t, o = {}) {
  const n = o.n ?? 8, dur = o.dur ?? 0.5;
  for (let i = 0; i < n; i++) {
    const at = t + A.rnd() * dur;
    nz(A, d, at, { ft: 'highpass', f: (o.f ?? 1800) * (0.7 + A.rnd() * 0.9), dur: 0.006 + A.rnd() * 0.02, a: 0.0005, g: (o.g ?? 0.2) * (0.3 + A.rnd() * 0.7) });
  }
}

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
