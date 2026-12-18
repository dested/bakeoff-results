// RIM RIOT audio — shared WebAudio helpers.
// Everything here works on ANY BaseAudioContext (live AudioContext or OfflineAudioContext), so the dev page
// can render each sound offline and analyse it.

const shared = new Map(); // sampleRate -> shared AudioBuffers

export function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function mkBuffer(ch, len, sr) {
  return new AudioBuffer({ numberOfChannels: ch, length: len, sampleRate: sr });
}

function buildShared(sr) {
  const r = mulberry(0x51ab17);
  // white noise, 3 s mono
  const nW = Math.floor(sr * 3);
  const white = mkBuffer(1, nW, sr);
  const w = white.getChannelData(0);
  for (let i = 0; i < nW; i++) w[i] = r() * 2 - 1;
  // pink noise, 4 s mono (Kellet filter), ends cross-faded so the loop is seamless
  const nP = Math.floor(sr * 4), xf = Math.floor(sr * 0.05);
  const tmp = new Float32Array(nP + xf);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < tmp.length; i++) {
    const x = r() * 2 - 1;
    b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852;
    b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
    tmp[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.16;
    b6 = x * 0.115926;
  }
  const pink = mkBuffer(1, nP, sr);
  const p = pink.getChannelData(0);
  for (let i = 0; i < nP; i++) p[i] = tmp[i];
  for (let i = 0; i < xf; i++) { const a = i / xf; p[i] = tmp[i] * a + tmp[nP + i] * (1 - a); }
  // slow random modulator: periodic sum of low sines (0.05..9 Hz), ~unit variance, stored at a low sample rate
  const srS = 3000, durS = 20, nS = srS * durS;
  const slow = mkBuffer(1, nS, srS);
  const s = slow.getChannelData(0);
  const parts = [];
  let norm = 0;
  for (let i = 0; i < 48; i++) {
    const cyc = 1 + Math.floor(Math.pow(r(), 1.6) * 180); // cycles per buffer -> 0.05..9 Hz
    const amp = 1 / Math.sqrt(0.6 + cyc / 20);
    parts.push([cyc, amp, r() * 6.283]);
    norm += amp * amp * 0.5;
  }
  norm = 1 / Math.sqrt(norm);
  for (let i = 0; i < nS; i++) {
    let v = 0; const ph = (i / nS) * 6.283185307;
    for (let j = 0; j < parts.length; j++) v += parts[j][1] * Math.sin(ph * parts[j][0] + parts[j][2]);
    s[i] = v * norm;
  }
  // fire crackle: sparse random pops, 5 s
  const nC = Math.floor(sr * 5);
  const crackle = mkBuffer(1, nC, sr);
  const c = crackle.getChannelData(0);
  let i = 0;
  while (i < nC - 600) {
    i += Math.floor(sr * (0.004 + Math.pow(r(), 2.5) * 0.16));
    if (i >= nC - 600) break;
    const a = 0.15 + Math.pow(r(), 3) * 0.85, len = 20 + Math.floor(r() * 220), dec = 0.9 + r() * 0.08;
    let e = a;
    for (let j = 0; j < len && i + j < nC; j++) { c[i + j] += (r() * 2 - 1) * e; e *= dec; }
  }
  // arena impulse response: early slap reflections + long diffuse tail, stereo decorrelated
  const irDur = 2.6, nI = Math.floor(sr * irDur);
  const ir = mkBuffer(2, nI, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0, lp2 = 0;
    for (let n = 0; n < nI; n++) {
      const t = n / sr;
      const env = Math.pow(1 - t / irDur, 1.5) * Math.exp(-t * 2.3);
      const build = Math.min(1, t / 0.035); // diffuse field builds up after the direct sound
      const x = (r() * 2 - 1) * env * build;
      const k = clamp(0.75 - t * 0.33, 0.1, 0.8); // tail gets darker with time
      lp += k * (x - lp);
      lp2 += 0.012 * (lp - lp2); // remove sub rumble
      d[n] = lp - lp2;
    }
    const taps = ch === 0 ? [[0.019, 0.5], [0.043, -0.38], [0.071, 0.3], [0.118, 0.26], [0.167, -0.2], [0.232, 0.16]]
      : [[0.023, 0.48], [0.039, 0.36], [0.083, -0.3], [0.109, 0.24], [0.181, 0.2], [0.247, -0.15]];
    for (const [tt, a] of taps) { const n = Math.floor(tt * sr); for (let j = 0; j < 24; j++) d[n + j] += a * (r() * 2 - 1) * (1 - j / 24) * 0.6; }
    let e = 0;
    for (let n = 0; n < nI; n++) e += d[n] * d[n];
    const g = 1 / Math.sqrt(e); // unit energy
    for (let n = 0; n < nI; n++) d[n] *= g;
  }
  return { white, pink, slow, crackle, ir };
}

export function sharedBuffers(sr) {
  let b = shared.get(sr);
  if (!b) { b = buildShared(sr); shared.set(sr, b); }
  return b;
}

const curves = {};
function curve(name) {
  if (curves[name]) return curves[name];
  const n = 2049, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x), s = Math.sign(x);
    if (name === 'soft') c[i] = Math.tanh(x * 1.6) / Math.tanh(1.6);
    else if (name === 'hard') c[i] = Math.tanh(x * 5) / Math.tanh(5);
    else if (name === 'fuzz') c[i] = s * (1 - Math.pow(1 - a, 4));
    else if (name === 'limit') c[i] = a < 0.72 ? x : s * (0.72 + 0.2 * Math.tanh((a - 0.72) / 0.2)); // max 0.90
    else c[i] = x;
  }
  curves[name] = c;
  return c;
}

const E = 0.0001;

// A "kit" bundles a context with the node helpers used by every synth voice.
export function makeKit(ctx) {
  const buf = sharedBuffers(ctx.sampleRate);
  const waves = {};
  const k = {
    ctx, sr: ctx.sampleRate, buf,
    gain(v = 1) { const g = ctx.createGain(); g.gain.value = v; return g; },
    bq(type, f, q = 0.7, gainDb = 0) {
      const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gainDb; return b;
    },
    pan(p = 0) { const n = ctx.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return n; },
    shaper(name) { const s = ctx.createWaveShaper(); s.curve = curve(name); return s; },
    delay(t, max = 1) { const d = ctx.createDelay(max); d.delayTime.value = t; return d; },
    wave(name) {
      if (waves[name]) return waves[name];
      let h;
      if (name === 'organ') h = [0, 1, 0.75, 0.5, 0.18, 0, 0.22, 0, 0.12];
      else if (name === 'ep') h = [0, 1, 0.32, 0.1, 0.16, 0.03, 0.02, 0.05];
      else if (name === 'reed') h = [0, 1, 0.1, 0.7, 0.08, 0.45, 0.06, 0.3, 0.05, 0.2, 0.03, 0.12];
      else if (name === 'pulse') { h = [0]; for (let i = 1; i < 24; i++) h.push(Math.sin(Math.PI * i * 0.3) / i * 1.4); }
      else h = [0, 1];
      const im = new Float32Array(h), re = new Float32Array(h.length);
      waves[name] = ctx.createPeriodicWave(re, im, { disableNormalization: false });
      return waves[name];
    },
    // oscillator started at t0, stopped at t1
    osc(type, f, t0, t1) {
      const o = ctx.createOscillator();
      if (type === 'sine' || type === 'square' || type === 'sawtooth' || type === 'triangle') o.type = type;
      else o.setPeriodicWave(k.wave(type));
      o.frequency.value = f; o.start(t0); o.stop(t1);
      return o;
    },
    // looping noise source started at t0, stopped at t1
    noise(t0, t1, which = 'white', rate = 1) {
      const s = ctx.createBufferSource();
      s.buffer = buf[which]; s.loop = true; s.playbackRate.value = rate;
      s.start(t0, Math.random() * (s.buffer.duration - 0.2)); s.stop(t1);
      return s;
    },
    // percussive envelope on an AudioParam: 0 -> peak (attack) -> hold -> exp decay -> 0
    perc(param, t, peak, a = 0.002, d = 0.2, hold = 0) {
      peak = Math.max(peak, E * 2);
      param.setValueAtTime(0, t);
      param.linearRampToValueAtTime(peak, t + a);
      if (hold > 0) param.setValueAtTime(peak, t + a + hold);
      param.exponentialRampToValueAtTime(E, t + a + hold + d);
      param.linearRampToValueAtTime(0, t + a + hold + d + 0.008);
      return t + a + hold + d + 0.012;
    },
    // linear break-point envelope: pts = [[dt, value], ...] relative to t
    line(param, t, pts) {
      param.setValueAtTime(pts[0][1], t + pts[0][0]);
      for (let i = 1; i < pts.length; i++) param.linearRampToValueAtTime(pts[i][1], t + pts[i][0]);
    },
    // exponential break-point envelope (values must be > 0)
    xline(param, t, pts) {
      param.setValueAtTime(Math.max(E, pts[0][1]), t + pts[0][0]);
      for (let i = 1; i < pts.length; i++) param.exponentialRampToValueAtTime(Math.max(E, pts[i][1]), t + pts[i][0]);
    },
  };

  // --- generic voices -------------------------------------------------------------------------------------------
  // pitched blip. p: { type, f0, f1, glide, a, d, hold, peak, fenv:[[dt,f]..] } -> returns the oscillator
  k.tone = (out, t, p) => {
    const { type = 'sine', f0 = 440, f1 = f0, glide = 0.1, a = 0.003, d = 0.2, hold = 0, peak = 0.5, fenv } = p;
    const end = t + a + hold + d + 0.012;
    const o = k.osc(type, f0, t, end + 0.01);
    if (fenv) k.xline(o.frequency, t, fenv);
    else if (f1 !== f0) { o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + glide); }
    const g = ctx.createGain();
    k.perc(g.gain, t, peak, a, d, hold);
    o.connect(g); g.connect(out);
    return o;
  };
  // filtered noise burst. p: { ft, f0, f1, sweep, q, a, d, hold, peak, buf, rate, fenv } -> returns the filter
  k.burst = (out, t, p) => {
    const { ft = 'bandpass', f0 = 1000, f1 = f0, sweep = 0.1, q = 1, a = 0.002, d = 0.1, hold = 0, peak = 0.5, buf: which = 'white', rate = 1, fenv } = p;
    const end = t + a + hold + d + 0.012;
    const s = k.noise(t, end + 0.01, which, rate);
    const f = k.bq(ft, f0, q);
    if (fenv) k.xline(f.frequency, t, fenv);
    else if (f1 !== f0) { f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + sweep); }
    const g = ctx.createGain();
    k.perc(g.gain, t, peak, a, d, hold);
    s.connect(f); f.connect(g); g.connect(out);
    return f;
  };
  // bank of decaying partials (metal, glass). list = [[freq, amp, decay], ...]
  k.partials = (out, t, list, { a = 0.001, type = 'sine', mul = 1, gain = 1 } = {}) => {
    for (let i = 0; i < list.length; i++) {
      const [f, amp, d] = list[i];
      k.tone(out, t, { type, f0: f * mul, a, d, peak: amp * gain });
    }
  };
  return k;
}

// The mixer. Same graph on live and offline contexts:
//   buses (sfx, music, crowd, voice) -> pre -> compressor -> limiter -> trim -> soft clip -> destination
//   reverbIn -> convolver (generated arena impulse) -> pre
export function buildMix(k, dest) {
  const ctx = k.ctx;
  const m = {};
  m.pre = k.gain(0.9); // master volume
  m.comp = ctx.createDynamicsCompressor();
  m.comp.threshold.value = -17; m.comp.knee.value = 10; m.comp.ratio.value = 3; m.comp.attack.value = 0.008; m.comp.release.value = 0.2;
  m.lim = ctx.createDynamicsCompressor();
  m.lim.threshold.value = -4; m.lim.knee.value = 0; m.lim.ratio.value = 20; m.lim.attack.value = 0.001; m.lim.release.value = 0.07;
  m.trim = k.gain(0.93); // compensates the automatic make-up gain of the two compressors
  m.clip = k.shaper('limit'); // last line of defence: output can never exceed 0.92
  m.pre.connect(m.comp); m.comp.connect(m.lim); m.lim.connect(m.trim); m.trim.connect(m.clip); m.clip.connect(dest || ctx.destination);
  m.out = m.clip;

  m.sfx = k.gain(0.9); m.music = k.gain(0.5); m.crowd = k.gain(0.75); m.voice = k.gain(0.85);
  // music goes through a duck gain (announcer / cheers) and a low-pass (pause menu)
  m.musicDuck = k.gain(1);
  m.musicLP = k.bq('lowpass', 20000, 0.5);
  m.musicIn = k.gain(1);
  m.musicIn.connect(m.musicLP); m.musicLP.connect(m.musicDuck); m.musicDuck.connect(m.music);
  m.crowdIn = k.gain(1); m.crowdDuck = k.gain(1);
  m.crowdIn.connect(m.crowdDuck); m.crowdDuck.connect(m.crowd);
  m.sfx.connect(m.pre); m.music.connect(m.pre); m.crowd.connect(m.pre); m.voice.connect(m.pre);

  m.reverbIn = k.gain(1);
  m.conv = ctx.createConvolver();
  m.conv.normalize = false;
  m.conv.buffer = k.buf.ir;
  m.reverbOut = k.gain(0.9);
  m.reverbHP = k.bq('highpass', 190, 0.6);
  m.reverbIn.connect(m.reverbHP); m.reverbHP.connect(m.conv); m.conv.connect(m.reverbOut); m.reverbOut.connect(m.pre);
  // per-bus reverb sends (sfx one-shots have their own send amount)
  m.sfxRev = k.gain(1); m.sfxRev.connect(m.reverbIn);
  m.musicRev = k.gain(0.05); m.musicDuck.connect(m.musicRev); m.musicRev.connect(m.reverbIn);
  m.crowdRev = k.gain(0.1); m.crowdDuck.connect(m.crowdRev); m.crowdRev.connect(m.reverbIn);
  m.voiceRev = k.gain(1); m.voiceRev.connect(m.reverbIn);
  m.setVolumes = (v, t = ctx.currentTime) => {
    const set = (p, x) => { if (typeof x === 'number' && isFinite(x)) p.setTargetAtTime(clamp(x, 0, 1), t, 0.03); };
    set(m.pre.gain, v.master); set(m.sfx.gain, v.sfx); set(m.music.gain, v.music); set(m.crowd.gain, v.crowd); set(m.voice.gain, v.voice);
  };
  m.setNow = (v) => {
    const set = (p, x) => { if (typeof x === 'number' && isFinite(x)) p.value = clamp(x, 0, 1); };
    set(m.pre.gain, v.master); set(m.sfx.gain, v.sfx); set(m.music.gain, v.music); set(m.crowd.gain, v.crowd); set(m.voice.gain, v.voice);
  };
  return m;
}
