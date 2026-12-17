// Swarmlight audio: fully procedural Web Audio sound (no samples, no network).
//
// Musical frame: everything melodic lives in D major pentatonic (D E F# A B).
// The ambient bed drifts slowly through Dadd9 -> Gmaj9 -> Bm11 -> A6sus4(9),
// and every one of those chords contains the whole pentatonic set as
// consonant extensions, so clashes, bells and the pad never fight each other.
//
// Usage:
//   const audio = new SwarmAudio();   // safe anywhere (no AudioContext yet)
//   audio.init();                     // on page load; resumes on first gesture
//   audio.startAmbient();
//   ...each frame: audio.setTension(t); audio.clash(pan, n); ...
//
// For offline rendering / tests: audio.init({ context: offlineAudioContext }).

const MAX_VOICES = 32; // global voice cap (a voice = one event's node group)
const CLASH_MAX_VOICES = 18; // clash may never take more than this many slots
const CLASH_RATE_MIN = 7; // clash voices/sec for a trickle of annihilations
const CLASH_RATE = 22; // clash voices/sec ceiling (token bucket refill in a huge battle)
const CLASH_BURST = 3; // token bucket depth
const LA = 0.02; // scheduling look-ahead in seconds

// Mix levels (linear), tuned by offline measurement at the default volume 0.8:
// a 200-per-frame battle with bells on top peaks near -5 dBFS (about -20 dBFS
// RMS); the calm bed sits around -37 dBFS RMS.
const MASTER_TRIM = 0.85;
const REVERB_RETURN = 1.84;
const CLASH_LEVEL = 0.26;
const BELL_LEVEL = 0.25;
const BELL_HUMAN_LEVEL = 0.3;
const WHOOSH_LEVEL = 0.16;
const PLUCK_LEVEL = 0.075;
const NEUTRAL_LEVEL = 0.07;
const UPGRADE_LEVEL = 0.12;
const LOST_LEVEL = 0.13;
const VICTORY_LEVEL = 0.022;
const DEFEAT_LEVEL = 0.07;
const UI_LEVEL = 0.05;
const BASS_AMP = 0.075;
const PAD_AMP = 0.03;
const HIGH_AMP = 0.0085;
const PULSE_LEVEL = 0.055;
const AIR_RMS = 0.006; // per band, per channel, inside the pad loop
const AMBIENT_LEVEL = 0.17; // whole bed, after the per-voice levels above
const PAD_LOOP = 24; // seconds; every partial completes whole cycles -> seamless loop
const PAD_RATES = [12000, 22050]; // the bed is < 2 kHz, so a low-rate loop is plenty
const CLASH_PANS = [-0.85, -0.57, -0.28, 0, 0.28, 0.57, 0.85]; // shared pan buses for the rain

// MIDI note tables (all D major pentatonic).
const TICK_NOTES = [81, 83, 86, 88, 90, 93, 95, 98, 100, 102, 105]; // A5..A7
const CAPTURE_NOTES = [74, 76, 78, 81, 83, 86]; // colour 1..6: D5 E5 F#5 A5 B5 D6
const SEND_NOTES = [81, 78, 76, 74, 71, 69]; // small send = high, big send = low
const CHORDS = [
  { bass: 38, pad: [45, 54, 57, 64], high: [78, 81, 88], air: [74, 81] }, // Dadd9
  { bass: 31, pad: [47, 54, 57, 62], high: [78, 83, 86], air: [71, 78] }, // Gmaj9
  { bass: 35, pad: [42, 50, 57, 64], high: [81, 86, 90], air: [74, 78] }, // Bm11
  { bass: 33, pad: [52, 59, 62, 66], high: [76, 81, 83], air: [76, 83] }, // A6sus4(9)
];

const SOFT_WAVE = [0, 1, 0.22, 0.09, 0.04, 0.018]; // sine terms: a soft, breathy organ
const PULSE_WAVE = [0, 1, 0.78, 0.48, 0.22, 0.08]; // cosine terms: a rounded heartbeat bump

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fin = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const rnd = (a, b) => a + Math.random() * (b - a);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- synthesis helpers

// Small seeded PRNG so the hall (and its tone on sustained chords) is
// identical in every session.
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sum of exponentially decaying sine partials, rendered with a stable
// recurrence (no per-sample Math.sin). Raised-cosine attack and tail fade.
function renderPartials(sr, dur, partials, attack, tailFrac) {
  const len = Math.max(64, Math.round(dur * sr));
  const out = new Float32Array(len);
  const nyq = sr * 0.45;
  for (const p of partials) {
    if (!p || !(p.f > 0) || p.f >= nyq || !p.a) continue;
    const w = (2 * Math.PI * p.f) / sr;
    const k = 2 * Math.cos(w);
    let y1 = Math.sin(-w);
    let y2 = Math.sin(-2 * w);
    const d = Math.exp(-1 / (p.tau * sr));
    const n = Math.min(len, Math.ceil(p.tau * sr * 10));
    let e = p.a;
    for (let i = 0; i < n; i++) {
      const y = k * y1 - y2;
      y2 = y1;
      y1 = y;
      out[i] += y * e;
      e *= d;
    }
  }
  const na = Math.max(1, Math.round(attack * sr));
  for (let i = 0; i < na && i < len; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / na);
  const nt = Math.max(1, Math.round(len * (tailFrac || 0.25)));
  const st = len - nt;
  for (let i = 0; i < nt; i++) out[st + i] *= 0.5 + 0.5 * Math.cos((Math.PI * (i + 1)) / nt);
  return out;
}

function toBuffer(ctx, data, peak) {
  let m = 0;
  for (let i = 0; i < data.length; i++) {
    const a = Math.abs(data[i]);
    if (a > m) m = a;
  }
  const s = m > 0 ? peak / m : 0;
  const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
  const ch = b.getChannelData(0);
  for (let i = 0; i < data.length; i++) ch[i] = data[i] * s;
  return b;
}

function whiteNoise(ctx, seconds) {
  const len = Math.round(seconds * ctx.sampleRate);
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

// Synthesized hall: seeded noise, exponential decay, soft build-up and
// frequency-dependent damping (bright early, darker tail).
function makeImpulse(ctx, seconds, t60, channels) {
  const sr = ctx.sampleRate;
  const len = Math.round(seconds * sr);
  const ir = ctx.createBuffer(channels, len, sr);
  const rand = prng(0x5a17);
  for (let ch = 0; ch < channels; ch++) {
    const d = ir.getChannelData(ch);
    const pre = Math.round((0.014 + ch * 0.004) * sr);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      if (i < pre) {
        d[i] = 0;
        continue;
      }
      const t = (i - pre) / sr;
      const a = 0.2 + 0.72 * Math.exp(-t / 1.3);
      lp += a * (rand() * 2 - 1 - lp);
      const env = Math.exp((-6.9 * t) / t60) * (1 - Math.exp(-t / 0.03));
      d[i] = lp * env;
    }
    const ft = Math.round(0.3 * sr);
    for (let i = 0; i < ft; i++) d[len - ft + i] *= 1 - i / ft;
  }
  return ir;
}

// Peak of the SOFT_WAVE series (PeriodicWave normalizes to this).
function softPeak() {
  let mx = 0;
  for (let i = 0; i < 4096; i++) {
    const ph = (2 * Math.PI * i) / 4096;
    let s = 0;
    for (let k = 1; k < SOFT_WAVE.length; k++) s += SOFT_WAVE[k] * Math.sin(k * ph);
    mx = Math.max(mx, Math.abs(s));
  }
  return mx || 1;
}

// Renders one chord of the ambient bed into seamless loops, a slice at a time
// (so the main thread never stalls): a stereo pad (bass, four detuned soft
// voices with slow swells, whispering air bands) and a mono "tension" voice.
// Every frequency is quantized to whole cycles per loop, so the loop point is
// sample-continuous; the air noise is cross-faded over the seam.
function makePadJob(ctx, C, peak) {
  let sr = 0;
  let pad = null;
  let high = null;
  for (const r of [...PAD_RATES, ctx.sampleRate]) {
    try {
      pad = ctx.createBuffer(2, PAD_LOOP * r, r);
      high = ctx.createBuffer(1, PAD_LOOP * r, r);
      sr = r;
      break;
    } catch (_) {}
  }
  if (!pad) throw new Error('pad buffer');
  const L = PAD_LOOP;
  const N = L * sr;
  const nyq = sr * 0.45;
  const q = (f) => Math.max(1, Math.round(f * L)) / L;
  const lfos = [];
  const lfo = (depth) => {
    lfos.push({ cyc: 1 + Math.floor(Math.random() * 3), ph: Math.random() * 2 * Math.PI, depth });
    return lfos.length - 1;
  };
  const parts = [];
  const add = (f, a, ch, l) => {
    const fq = q(f);
    if (fq < nyq) parts.push({ f: fq, a, ch, l });
  };
  const lb = lfo(0.25);
  add(mtof(C.bass), BASS_AMP, 0, lb);
  add(mtof(C.bass), BASS_AMP, 1, lb);
  for (const m of C.pad) {
    const l = lfo(0.5);
    for (let ch = 0; ch < 2; ch++) {
      for (const cents of [rnd(-7, -3), rnd(3, 7)]) {
        const f = mtof(m) * Math.pow(2, cents / 1200);
        for (let h = 1; h < SOFT_WAVE.length; h++) add(f * h, (PAD_AMP * SOFT_WAVE[h]) / peak, ch, l);
      }
    }
  }
  for (const m of C.high) add(mtof(m) * Math.pow(2, rnd(-4, 4) / 1200), HIGH_AMP, 2, lfo(0.75));
  for (const p of parts) {
    const w = (2 * Math.PI * p.f) / sr;
    p.k = 2 * Math.cos(w);
    p.y1 = Math.sin(-w);
    p.y2 = Math.sin(-2 * w);
  }
  for (const o of lfos) {
    const w = (2 * Math.PI * o.cyc) / L / sr;
    o.k = 2 * Math.cos(w);
    o.y1 = Math.sin(o.ph - w);
    o.y2 = Math.sin(o.ph - 2 * w);
  }
  const outs = [pad.getChannelData(0), pad.getChannelData(1), high.getChannelData(0)];
  const SL = Math.round(sr * 1.5);
  const env = lfos.map(() => new Float32Array(SL));
  let pos = 0;
  let airCh = 0;

  const air = (ch) => {
    const M = Math.round(sr * 0.5);
    const tmp = new Float32Array(N + M);
    const band = new Float32Array(N + M);
    for (const m of C.air) {
      const f0 = mtof(m);
      if (f0 >= nyq) continue;
      const w0 = (2 * Math.PI * f0) / sr;
      const al = Math.sin(w0) / (2 * 16);
      const a0 = 1 + al;
      const b0 = al / a0;
      const a1 = (-2 * Math.cos(w0)) / a0;
      const a2 = (1 - al) / a0;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0, e = 0;
      for (let i = -3000; i < N + M; i++) {
        const x = Math.random() * 2 - 1;
        const y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        if (i >= 0) {
          band[i] = y;
          e += y * y;
        }
      }
      const g = AIR_RMS / Math.sqrt(e / (N + M) || 1);
      for (let i = 0; i < N + M; i++) tmp[i] += band[i] * g;
    }
    const out = outs[ch];
    for (let i = 0; i < M; i++) {
      const x = (0.5 * Math.PI * i) / M;
      out[i] += tmp[i] * Math.sin(x) + tmp[N + i] * Math.cos(x);
    }
    for (let i = M; i < N; i++) out[i] += tmp[i];
  };

  return {
    pad,
    high,
    done: false,
    step(slices) {
      while (slices-- > 0 && !this.done) {
        if (pos < N) {
          const n = Math.min(SL, N - pos);
          for (let j = 0; j < lfos.length; j++) {
            const o = lfos[j];
            const e = env[j];
            const k = o.k;
            const d = o.depth;
            let y1 = o.y1, y2 = o.y2;
            for (let i = 0; i < n; i++) {
              const y = k * y1 - y2;
              y2 = y1;
              y1 = y;
              e[i] = 1 + d * y;
            }
            o.y1 = y1;
            o.y2 = y2;
          }
          for (const p of parts) {
            const out = outs[p.ch];
            const e = env[p.l];
            const k = p.k;
            const a = p.a;
            let y1 = p.y1, y2 = p.y2;
            for (let i = 0; i < n; i++) {
              const y = k * y1 - y2;
              y2 = y1;
              y1 = y;
              out[pos + i] += a * e[i] * y;
            }
            p.y1 = y1;
            p.y2 = y2;
          }
          pos += n;
        } else if (airCh < 2) {
          air(airCh++);
        } else {
          this.done = true;
        }
      }
      return this.done;
    },
  };
}

// Transparent below 0.85 (-1.4 dBFS), smooth saturation to a 0.96 ceiling above.
function softClipCurve() {
  const n = 4097;
  const c = new Float32Array(n);
  const th = 0.85;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const ax = Math.abs(x);
    const y = ax <= th ? ax : th + (1 - th) * Math.tanh((ax - th) / (1 - th));
    c[i] = x < 0 ? -y : y;
  }
  return c;
}

// Offset that makes a normalized PULSE_WAVE LFO non-negative when added.
function pulseOffset() {
  const N = 2048;
  let mx = 0, mn = 0;
  for (let i = 0; i < N; i++) {
    const ph = (2 * Math.PI * i) / N;
    let s = 0;
    for (let k = 1; k < PULSE_WAVE.length; k++) s += PULSE_WAVE[k] * Math.cos(k * ph);
    if (s > mx) mx = s;
    if (s < mn) mn = s;
  }
  const peak = Math.max(mx, -mn) || 1;
  return -mn / peak + 0.02;
}

// ---------------------------------------------------------------- the engine

export class SwarmAudio {
  constructor() {
    this._ctx = null;
    this._g = null;
    this._offline = false;
    this._ownsCtx = false;
    this._volume = 0.8;
    this._muted = false;
    this._tTarget = 0;
    this._t = 0;
    this._ambientWanted = false;
    this._amb = null;
    this._voices = new Set();
    this._kinds = Object.create(null);
    this._timer = null;
    this._gesture = null;
    this._onState = null;
    this._initAt = 0;
    this._resumeAt = 0;
    this._resumePending = false;
    this._lastTick = -1;
    this._lastPurge = 0;
    this._cache = new Map();
    this._resetEventState();
  }

  _resetEventState() {
    this._cs = { tokens: CLASH_BURST, last: 0, lastCall: -10, pend: 0, panSum: 0, idx: 4, acc: 0, act: 0, lastVoice: 0 };
    this._next = { send: 0, capture: 0, neutral: 0, upgrade: 0, lost: 0, ui: 0, end: 0 };
    this._heat = Object.create(null);
    this._heatT = Object.create(null);
  }

  // ------------------------------------------------------------ lifecycle

  init(opts) {
    if (this._ctx) {
      this._tryResume(true);
      return;
    }
    let ctx = null;
    const given = opts && opts.context;
    try {
      if (given) {
        ctx = given;
      } else {
        const g = typeof globalThis !== 'undefined' ? globalThis : null;
        const AC = g && (g.AudioContext || g.webkitAudioContext);
        if (!AC) return;
        ctx = new AC();
        this._ownsCtx = true;
      }
      this._ctx = ctx;
      const OAC = typeof OfflineAudioContext !== 'undefined' ? OfflineAudioContext : null;
      this._offline = !!(OAC && ctx instanceof OAC) || typeof ctx.startRendering === 'function';
      this._build();
    } catch (e) {
      try {
        if (ctx && this._ownsCtx && ctx.close) ctx.close().catch(() => {});
      } catch (_) {}
      this._ctx = null;
      this._g = null;
      this._ownsCtx = false;
      return;
    }
    this._initAt = Date.now();
    if (!this._offline) {
      try {
        this._onState = () => this._stateChanged();
        ctx.addEventListener('statechange', this._onState);
      } catch (_) {}
      this._addGestureListeners();
      try {
        this._timer = setInterval(() => this._tick(false), 100);
      } catch (_) {}
      this._tryResume(true);
    }
    if (this._ambientWanted) this._tick(true);
  }

  /** Explicitly ask the context to resume (also done automatically). */
  resume() {
    this._tryResume(true);
  }

  get running() {
    return !!this._ctx && this._ctx.state === 'running';
  }

  setMuted(m) {
    this._muted = !!m;
    this._applyMaster();
  }

  setVolume(v) {
    this._volume = clamp(fin(v, 0.8), 0, 1);
    this._applyMaster();
  }

  dispose() {
    try {
      if (this._timer) clearInterval(this._timer);
    } catch (_) {}
    this._timer = null;
    this._removeGestureListeners();
    const ctx = this._ctx;
    if (ctx && this._onState) {
      try {
        ctx.removeEventListener('statechange', this._onState);
      } catch (_) {}
    }
    this._onState = null;
    for (const v of Array.from(this._voices)) this._release(v, true);
    if (this._amb) {
      const A = this._amb;
      for (const G of [A.cur, ...A.old]) if (G) this._killGroup(G, true);
      for (const n of A.persistent) {
        try {
          if (n.stop) n.stop();
        } catch (_) {}
        try {
          n.disconnect();
        } catch (_) {}
      }
    }
    if (this._g) {
      for (const k of Object.keys(this._g)) {
        try {
          this._g[k].disconnect();
        } catch (_) {}
      }
    }
    if (ctx && this._ownsCtx && typeof ctx.close === 'function' && ctx.state !== 'closed') {
      try {
        ctx.close().catch(() => {});
      } catch (_) {}
    }
    this._ctx = null;
    this._g = null;
    this._bus = null;
    this._clashPans = null;
    this._amb = null;
    this._ambientWanted = false;
    this._ownsCtx = false;
    this._offline = false;
    this._voices.clear();
    this._kinds = Object.create(null);
    this._cache.clear();
    this._lastTick = -1;
    this._lastPurge = 0;
    this._t = 0;
    this._resetEventState();
  }

  /** Number of live event voices (debug / leak checks). */
  get _debugVoices() {
    return this._voices.size;
  }

  /** Approximate number of audio nodes currently held (debug / leak checks). */
  get _debugNodes() {
    let n = 0;
    for (const v of this._voices) n += v.nodes.length + v.srcs.length;
    if (this._amb) {
      const A = this._amb;
      n += A.persistent.length;
      for (const G of [A.cur, ...A.old]) if (G) n += G.nodes.length + G.srcs.length;
    }
    return n;
  }

  // ------------------------------------------------------------ ambient bed

  startAmbient() {
    this._ambientWanted = true;
    this._tick(true);
  }

  setTension(t) {
    this._tTarget = clamp(fin(t, 0), 0, 1);
    this._tick(false);
  }

  // ------------------------------------------------------------ events

  send(pan, amount) {
    if (!this._ok()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now < this._next.send) return;
    const v = this._alloc('send', false);
    if (!v) return;
    try {
      this._next.send = now + 0.06;
      const a = clamp(fin(amount, 0.3), 0, 1);
      const att = 1 / Math.sqrt(this._bump('send', now, 1.2));
      const t0 = now + LA;
      const dur = 0.45 + 0.75 * a;
      const pn = this._panner(v, pan);
      pn.connect(this._bus.event);

      // airy whoosh: band-passed noise sweeping upward under a soft swell
      const ns = this._src(v, ctx.createBufferSource());
      ns.buffer = this._white;
      const bp = this._node(v, ctx.createBiquadFilter());
      bp.type = 'bandpass';
      bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(rnd(320, 520), t0);
      bp.frequency.exponentialRampToValueAtTime(1500 + 2000 * a, t0 + dur * 0.85);
      const wg = this._node(v, ctx.createGain());
      const pk = WHOOSH_LEVEL * (0.45 + 0.55 * a) * att;
      wg.gain.setValueAtTime(0, t0);
      wg.gain.linearRampToValueAtTime(pk, t0 + dur * 0.45);
      wg.gain.setTargetAtTime(0, t0 + dur * 0.45, dur * 0.2);
      ns.connect(bp);
      bp.connect(wg);
      wg.connect(pn);
      const off = Math.max(0, Math.random() * (this._white.duration - dur - 1));
      ns.start(t0, off);
      ns.stop(t0 + dur + 1.0);

      // quiet pluck
      const idx = clamp(Math.round(a * (SEND_NOTES.length - 1) + rnd(-0.6, 0.6)), 0, SEND_NOTES.length - 1);
      const pb = this._pluck(SEND_NOTES[idx]);
      const pl = this._src(v, ctx.createBufferSource());
      pl.buffer = pb;
      const pg = this._node(v, ctx.createGain());
      pg.gain.value = PLUCK_LEVEL * att;
      pl.connect(pg);
      pg.connect(pn);
      pl.start(t0 + 0.012);
      v.end = Math.max(t0 + dur + 1.0, t0 + 0.012 + pb.duration);
    } catch (e) {
      this._release(v, true);
    }
  }

  clash(pan, count) {
    if (!this._ok()) return;
    const ctx = this._ctx;
    const S = this._cs;
    const now = ctx.currentTime;
    let c = Math.floor(fin(count, 1));
    if (c < 1) c = 1;
    if (c > 1e6) c = 1e6;
    const p = clamp(fin(pan, 0), -1, 1);
    const since = Math.max(0, now - S.lastCall);
    if (since > 0.3) {
      S.pend = 0;
      S.panSum = 0;
    }
    S.lastCall = now;
    S.pend += c;
    S.panSum += p * c;
    // leaky estimate of annihilations per second -> how dense the rain may be
    S.acc = S.acc * Math.exp(-since / 0.5) + c;
    const ri = clamp(Math.log1p(S.acc * 2) / Math.log1p(12000), 0, 1);
    const dt = Math.max(0, now - S.last);
    S.last = now;
    S.tokens = Math.min(CLASH_BURST, S.tokens + dt * (CLASH_RATE_MIN + (CLASH_RATE - CLASH_RATE_MIN) * ri));
    if (S.tokens < 1) return;
    if ((this._kinds.clash || 0) >= CLASH_MAX_VOICES) return;
    const v = this._alloc('clash', false);
    if (!v) return;
    S.tokens -= 1;
    const total = S.pend;
    const cp = S.panSum / total;
    S.pend = 0;
    S.panSum = 0;
    try {
      this._clashVoice(v, total, cp, now);
    } catch (e) {
      this._release(v, true);
    }
  }

  _clashVoice(v, total, pan, now) {
    const ctx = this._ctx;
    const S = this._cs;
    const lc = Math.log1p(total); // 0.69 (one pair) .. ~7 (a huge melee)
    const s = clamp(lc / 6.2, 0, 1); // intensity 0..1
    const n = clamp(1 + Math.floor(lc * 0.75), 1, 6); // ticks in this voice
    // anti-fatigue: a long, sustained melee slowly settles ~4 dB lower
    S.act = S.act * Math.exp(-Math.max(0, now - S.lastVoice) / 25) + 1;
    S.lastVoice = now;
    const fatigue = 1 - 0.38 * clamp(S.act / (CLASH_RATE * 25), 0, 1);
    const g = this._node(v, ctx.createGain());
    g.gain.value = (CLASH_LEVEL * fatigue * (0.4 + 0.6 * s)) / Math.pow(n, 0.3);
    const pp = clamp(pan * 0.9 + rnd(-0.15, 0.15), -1, 1);
    const bi = clamp(Math.round(((pp + 1) / 2) * (CLASH_PANS.length - 1)), 0, CLASH_PANS.length - 1);
    g.connect(this._clashPans[bi]);

    // pentatonic random walk inside a register window that widens with intensity
    const top = TICK_NOTES.length - 1;
    const lo = Math.round(2 - 2 * s);
    const hi = Math.min(top, Math.round(6 + 3 * s));
    let idx = clamp(S.idx, lo, hi);
    let t = now + LA + rnd(0, 0.012);
    let end = t;
    for (let i = 0; i < n; i++) {
      if (Math.random() < 0.12) idx = lo + Math.floor(Math.random() * (hi - lo + 1));
      else {
        const step = (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.35 ? 2 : 1);
        idx += step;
        if (idx < lo) idx = Math.min(hi, lo + (lo - idx));
        if (idx > hi) idx = Math.max(lo, hi - (idx - hi));
      }
      const variant = Math.random() < 0.3 + 0.3 * s ? 0 : 1;
      const buf = this._ticks[idx][variant];
      const src = this._src(v, ctx.createBufferSource());
      src.buffer = buf;
      const rate = Math.pow(2, rnd(-6, 6) / 1200);
      src.playbackRate.value = rate;
      src.connect(g);
      src.start(t);
      end = Math.max(end, t + buf.duration / rate);
      t += rnd(0.018, 0.065);
    }
    S.idx = idx;
    v.end = end;
  }

  capture(pan, colorIndex, isHuman) {
    if (!this._ok()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const t0 = Math.max(now + LA, this._next.capture);
    if (t0 - now > 0.6) return;
    const human = !!isHuman;
    const v = this._alloc('bell', human);
    if (!v) return;
    try {
      this._next.capture = t0 + (human ? 0.1 : 0.07);
      const ci = clamp(Math.round(fin(colorIndex, 1)), 1, 6);
      const att = Math.pow(this._bump('bell', now, 1.5), -0.4);
      const pn = this._panner(v, pan);
      pn.connect(this._bus.bell);
      const b = this._bell(CAPTURE_NOTES[ci - 1], human);
      const s = this._src(v, ctx.createBufferSource());
      s.buffer = b;
      const g = this._node(v, ctx.createGain());
      g.gain.value = (human ? BELL_HUMAN_LEVEL : BELL_LEVEL) * att;
      s.connect(g);
      g.connect(pn);
      s.start(t0);
      let end = t0 + b.duration;
      if (human) {
        // a soft octave shimmer just after the strike
        const s2 = this._src(v, ctx.createBufferSource());
        s2.buffer = b;
        s2.playbackRate.value = 2;
        const g2 = this._node(v, ctx.createGain());
        g2.gain.value = BELL_HUMAN_LEVEL * 0.28 * att;
        s2.connect(g2);
        g2.connect(pn);
        s2.start(t0 + 0.085);
        end = Math.max(end, t0 + 0.085 + b.duration / 2);
      }
      v.end = end;
    } catch (e) {
      this._release(v, true);
    }
  }

  neutralized(pan) {
    if (!this._ok()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const t0 = Math.max(now + LA, this._next.neutral);
    if (t0 - now > 0.6) return;
    const v = this._alloc('event', false);
    if (!v) return;
    try {
      this._next.neutral = t0 + 0.09;
      const att = Math.pow(this._bump('neutral', now, 1.5), -0.4);
      const up = Math.random() < 0.5;
      const f1 = mtof(up ? 83 : 81); // B5 / A5
      const f2 = mtof(up ? 78 : 76); // F#5 / E5
      const pn = this._panner(v, pan);
      pn.connect(this._bus.event);
      const g1 = this._node(v, ctx.createGain());
      const g2 = this._node(v, ctx.createGain());
      const L = NEUTRAL_LEVEL * att;
      g1.gain.setValueAtTime(0, t0);
      g1.gain.linearRampToValueAtTime(L, t0 + 0.015);
      g1.gain.setTargetAtTime(0, t0 + 0.03, 0.36);
      g2.gain.setValueAtTime(0, t0);
      g2.gain.linearRampToValueAtTime(L * 0.25, t0 + 0.008);
      g2.gain.setTargetAtTime(0, t0 + 0.012, 0.09);
      g1.connect(pn);
      g2.connect(pn);
      const end = t0 + 2.4;
      const mk = (ratio, det, dest) => {
        const o = this._src(v, ctx.createOscillator());
        o.type = 'sine';
        o.frequency.setValueAtTime(f1 * ratio, t0);
        o.frequency.exponentialRampToValueAtTime(f2 * ratio, t0 + 0.55);
        o.detune.value = det;
        o.connect(dest);
        o.start(t0);
        o.stop(end);
      };
      mk(1, 0, g1);
      mk(1, 7, g1);
      mk(2.76, 0, g2);
      v.end = end;
    } catch (e) {
      this._release(v, true);
    }
  }

  upgrade(pan, level) {
    if (!this._ok()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const t0 = Math.max(now + LA, this._next.upgrade);
    if (t0 - now > 0.8) return;
    const v = this._alloc('event', false);
    if (!v) return;
    try {
      const lvl = Math.round(fin(level, 2));
      const notes = lvl >= 3 ? [78, 81, 86] : [81, 86];
      this._next.upgrade = t0 + 0.12 * notes.length;
      const att = Math.pow(this._bump('upgrade', now, 2), -0.4);
      const pn = this._panner(v, pan);
      pn.connect(this._bus.event);
      const g = this._node(v, ctx.createGain());
      g.gain.value = UPGRADE_LEVEL * att;
      g.connect(pn);
      let end = t0;
      notes.forEach((m, i) => {
        const b = this._mallet(m);
        const s = this._src(v, ctx.createBufferSource());
        s.buffer = b;
        s.connect(g);
        const ts = t0 + i * 0.12;
        s.start(ts);
        end = Math.max(end, ts + b.duration);
      });
      if (lvl >= 3) {
        const tb = this._ticks[7][1]; // D7 glint on top
        const s = this._src(v, ctx.createBufferSource());
        s.buffer = tb;
        const tg = this._node(v, ctx.createGain());
        tg.gain.value = 0.35;
        s.connect(tg);
        tg.connect(g);
        s.start(t0 + 0.36);
        end = Math.max(end, t0 + 0.36 + tb.duration);
      }
      v.end = end;
    } catch (e) {
      this._release(v, true);
    }
  }

  lost(pan) {
    if (!this._ok()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const t0 = Math.max(now + LA, this._next.lost);
    if (t0 - now > 0.8) return;
    const v = this._alloc('event', true);
    if (!v) return;
    try {
      this._next.lost = t0 + 0.25;
      const att = Math.pow(this._bump('lost', now, 2), -0.5);
      const pn = this._panner(v, pan);
      pn.connect(this._bus.event);
      const lp = this._node(v, ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.Q.value = 0.7;
      lp.frequency.setValueAtTime(1100, t0);
      lp.frequency.exponentialRampToValueAtTime(380, t0 + 1.0);
      const g = this._node(v, ctx.createGain());
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(LOST_LEVEL * att, t0 + 0.05);
      g.gain.setTargetAtTime(0, t0 + 0.2, 0.32);
      lp.connect(g);
      g.connect(pn);
      const end = t0 + 2.3;
      // B minor colour: B2 + D3, a breath of F#3; sagging slightly flat
      [
        [47, 1],
        [50, 0.8],
        [54, 0.35],
      ].forEach(([m, a]) => {
        const o = this._src(v, ctx.createOscillator());
        o.setPeriodicWave(this._softWave);
        o.frequency.value = mtof(m);
        o.detune.setValueAtTime(0, t0);
        o.detune.linearRampToValueAtTime(-30, t0 + 1.3);
        const og = this._node(v, ctx.createGain());
        og.gain.value = a;
        o.connect(og);
        og.connect(lp);
        o.start(t0);
        o.stop(end);
      });
      v.end = end;
    } catch (e) {
      this._release(v, true);
    }
  }

  victory() {
    this._finale(true);
  }

  defeat() {
    this._finale(false);
  }

  _finale(win) {
    if (!this._ok()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now < this._next.end) return;
    const v = this._alloc('music', true);
    if (!v) return;
    try {
      this._next.end = now + 2;
      const t0 = now + LA;
      this._duckAmbient(t0, 5);
      const pn = this._panner(v, 0);
      pn.connect(this._bus.music);
      const lp = this._node(v, ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.Q.value = 0.6;
      const out = this._node(v, ctx.createGain());
      out.gain.value = win ? VICTORY_LEVEL : DEFEAT_LEVEL;
      lp.connect(out);
      out.connect(pn);
      const end = t0 + 6;
      // rising Dadd9 bloom, or a falling, sagging Bm7
      const notes = win ? [50, 57, 62, 64, 66, 69, 74] : [66, 62, 57, 54, 47];
      const step = win ? 0.11 : 0.2;
      if (win) {
        lp.frequency.setValueAtTime(450, t0);
        lp.frequency.exponentialRampToValueAtTime(3400, t0 + 1.5);
        lp.frequency.setTargetAtTime(1500, t0 + 1.8, 0.9);
      } else {
        lp.frequency.setValueAtTime(1900, t0);
        lp.frequency.exponentialRampToValueAtTime(330, t0 + 3.2);
      }
      notes.forEach((m, i) => {
        const ti = t0 + i * step;
        const ng = this._node(v, ctx.createGain());
        const a = win ? 1 - i * 0.06 : 0.75 + i * 0.07;
        ng.gain.setValueAtTime(0, ti);
        ng.gain.linearRampToValueAtTime(a, ti + (win ? 0.55 : 0.35));
        ng.gain.setTargetAtTime(0, t0 + (win ? 2.5 : 2.2), win ? 0.55 : 0.6);
        ng.connect(lp);
        for (const det of [-6, 6]) {
          const o = this._src(v, ctx.createOscillator());
          o.setPeriodicWave(this._softWave);
          o.frequency.value = mtof(m);
          if (win) o.detune.value = det;
          else {
            o.detune.setValueAtTime(det, ti);
            o.detune.linearRampToValueAtTime(det - 35, t0 + 3.4);
          }
          o.connect(ng);
          o.start(ti);
          o.stop(end);
        }
      });
      if (win) {
        // glassy sparkle rising over the bloom
        const sg = this._node(v, ctx.createGain());
        sg.gain.value = 0.9;
        sg.connect(pn);
        [2, 4, 5, 7, 9].forEach((ix, i) => {
          const s = this._src(v, ctx.createBufferSource());
          s.buffer = this._ticks[ix][i % 2];
          s.connect(sg);
          s.start(t0 + 0.65 + i * 0.13);
        });
      }
      v.end = end;
    } catch (e) {
      this._release(v, true);
    }
  }

  uiTick() {
    if (!this._ok()) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    if (now < this._next.ui) return;
    const v = this._alloc('ui', false);
    if (!v) return;
    try {
      this._next.ui = now + 0.035;
      const s = this._src(v, ctx.createBufferSource());
      s.buffer = this._uiBuf;
      s.playbackRate.value = Math.pow(2, rnd(-15, 15) / 1200);
      const g = this._node(v, ctx.createGain());
      g.gain.value = UI_LEVEL;
      s.connect(g);
      g.connect(this._bus.ui);
      s.start(now + 0.005);
      v.end = now + 0.005 + this._uiBuf.duration * 1.02;
    } catch (e) {
      this._release(v, true);
    }
  }

  // ------------------------------------------------------------ internals

  _ok() {
    const c = this._ctx;
    if (!c || !this._g) return false;
    return this._offline ? c.state !== 'closed' : c.state === 'running';
  }

  _masterTarget() {
    if (this._muted) return 0;
    const v = this._volume;
    return ((v * v) / 0.64) * MASTER_TRIM; // default 0.8 -> design level
  }

  _applyMaster() {
    if (!this._g || !this._ctx) return;
    try {
      this._g.master.gain.setTargetAtTime(this._masterTarget(), this._ctx.currentTime, 0.06);
    } catch (_) {}
  }

  _build() {
    const ctx = this._ctx;
    const g = {};
    g.out = ctx.createWaveShaper();
    g.out.curve = softClipCurve();
    g.out.oversample = 'none';
    g.comp = ctx.createDynamicsCompressor();
    g.comp.threshold.value = -4;
    g.comp.knee.value = 3;
    g.comp.ratio.value = 12;
    g.comp.attack.value = 0.003;
    g.comp.release.value = 0.25;
    g.master = ctx.createGain();
    g.master.gain.value = this._masterTarget();
    g.dry = ctx.createGain();
    g.rvbIn = ctx.createGain();
    g.rvbHp = ctx.createBiquadFilter();
    g.rvbHp.type = 'highpass';
    g.rvbHp.frequency.value = 170;
    g.rvbHp.Q.value = 0.5;
    g.rvbHp.channelCount = 1; // one mono convolution (half the CPU of stereo)...
    g.rvbHp.channelCountMode = 'explicit';
    g.conv = ctx.createConvolver();
    g.conv.normalize = true;
    g.conv.buffer = makeImpulse(ctx, 4.2, 3.6, 1);
    // ...then the right channel is decorrelated with a short delay and an
    // allpass cascade (flat magnitude per channel, so no note gets coloured)
    g.wide = ctx.createChannelMerger(2);
    g.decR = ctx.createDelay(0.05);
    g.decR.delayTime.value = 0.011;
    let prev = g.decR;
    [190, 720, 2600].forEach((f, i) => {
      const ap = ctx.createBiquadFilter();
      ap.type = 'allpass';
      ap.frequency.value = f;
      ap.Q.value = 0.6;
      prev.connect(ap);
      prev = ap;
      g['decAp' + i] = ap;
    });
    g.rvbOut = ctx.createGain();
    g.rvbOut.gain.value = REVERB_RETURN;
    g.rvbIn.connect(g.rvbHp);
    g.rvbHp.connect(g.conv);
    g.conv.connect(g.wide, 0, 0);
    g.conv.connect(g.decR);
    prev.connect(g.wide, 0, 1);
    g.wide.connect(g.rvbOut);
    g.rvbOut.connect(g.master);
    g.dry.connect(g.master);
    g.master.connect(g.comp);
    g.comp.connect(g.out);
    g.out.connect(ctx.destination);

    // category buses: each has its own dry / reverb-send balance
    this._bus = {};
    const bus = (name, dry, wet) => {
      const b = ctx.createGain();
      const d = ctx.createGain();
      const w = ctx.createGain();
      d.gain.value = dry;
      w.gain.value = wet;
      b.connect(d);
      d.connect(g.dry);
      b.connect(w);
      w.connect(g.rvbIn);
      g['bus_' + name] = b;
      g['busd_' + name] = d;
      g['busw_' + name] = w;
      this._bus[name] = b;
    };
    bus('clash', 0.7, 0.5);
    bus('bell', 0.8, 0.65);
    bus('event', 0.8, 0.55);
    bus('music', 0.75, 0.5);
    bus('pad', 0.8, 0.6);
    bus('ui', 1, 0.06);
    this._clashPans = CLASH_PANS.map((p, i) => {
      let n;
      if (typeof ctx.createStereoPanner === 'function') {
        n = ctx.createStereoPanner();
        n.pan.value = p;
      } else n = ctx.createGain();
      n.connect(this._bus.clash);
      g['clashPan' + i] = n;
      return n;
    });
    this._g = g;
    this._softPeak = softPeak();

    this._softWave = ctx.createPeriodicWave(new Float32Array(SOFT_WAVE.length), Float32Array.from(SOFT_WAVE));
    this._pulseWave = ctx.createPeriodicWave(Float32Array.from(PULSE_WAVE), new Float32Array(PULSE_WAVE.length));
    this._pulseOffset = pulseOffset();
    this._white = whiteNoise(ctx, 2.5);
    const sr = ctx.sampleRate;
    this._ticks = TICK_NOTES.map((m) => {
      const f = mtof(m);
      const T = clamp(0.11 * Math.sqrt(1200 / f), 0.045, 0.13);
      const w = f > 1400 ? Math.pow(1400 / f, 0.6) : 1; // ease off the ear's touchy 3 kHz zone
      const bright = renderPartials(
        sr,
        0.5,
        [
          { f, a: 1, tau: T },
          { f: f * 1.003, a: 0.3, tau: T * 1.2 },
          { f: f * 2.76, a: 0.4, tau: 0.022 },
          { f: f * 5.4, a: 0.18, tau: 0.007 },
        ],
        0.0008,
        0.25
      );
      const soft = renderPartials(
        sr,
        0.5,
        [
          { f, a: 1, tau: T * 0.85 },
          { f: f * 2.76, a: 0.16, tau: 0.015 },
        ],
        0.003,
        0.25
      );
      return [toBuffer(ctx, bright, w), toBuffer(ctx, soft, 0.6 * w)];
    });
    const fu = mtof(95); // B6
    this._uiBuf = toBuffer(
      ctx,
      renderPartials(
        sr,
        0.07,
        [
          { f: fu, a: 1, tau: 0.011 },
          { f: fu * 2.76, a: 0.25, tau: 0.004 },
        ],
        0.0006,
        0.3
      ),
      1
    );
  }

  _cached(key, make) {
    let b = this._cache.get(key);
    if (!b) {
      b = make();
      this._cache.set(key, b);
    }
    return b;
  }

  _bell(m, human) {
    return this._cached('bell' + m + (human ? 'h' : ''), () => {
      const f = mtof(m);
      const br = human ? 1.25 : 0.8;
      const p = [
        { f, a: 1, tau: 1.3 },
        { f: f * 1.0021, a: 0.6, tau: 1.6 },
        { f: f * 2, a: 0.35 * br, tau: 0.75 },
        { f: f * 2.76, a: 0.2 * br, tau: 0.38 },
        { f: f * 4.07, a: 0.11 * br, tau: 0.2 },
        { f: f * 5.43, a: 0.05 * br, tau: 0.11 },
      ];
      if (human) p.push({ f: f * 0.5, a: 0.32, tau: 1.5 });
      return toBuffer(this._ctx, renderPartials(this._ctx.sampleRate, 3.4, p, human ? 0.003 : 0.005, 0.3), 1);
    });
  }

  _pluck(m) {
    return this._cached('pluck' + m, () => {
      const f = mtof(m);
      const p = [
        { f, a: 1, tau: 0.5 },
        { f: f * 1.003, a: 0.3, tau: 0.6 },
        { f: f * 2, a: 0.42, tau: 0.22 },
        { f: f * 3, a: 0.16, tau: 0.11 },
        { f: f * 4, a: 0.07, tau: 0.06 },
      ];
      return toBuffer(this._ctx, renderPartials(this._ctx.sampleRate, 1.6, p, 0.002, 0.3), 1);
    });
  }

  _mallet(m) {
    return this._cached('mallet' + m, () => {
      const f = mtof(m);
      const p = [
        { f, a: 1, tau: 0.85 },
        { f: f * 1.0017, a: 0.45, tau: 1.05 },
        { f: f * 2, a: 0.24, tau: 0.42 },
        { f: f * 3, a: 0.07, tau: 0.18 },
        { f: f * 4, a: 0.09, tau: 0.11 },
      ];
      return toBuffer(this._ctx, renderPartials(this._ctx.sampleRate, 2.4, p, 0.003, 0.3), 1);
    });
  }

  _panner(v, pan) {
    const ctx = this._ctx;
    const p = clamp(fin(pan, 0), -1, 1) * 0.85;
    let n;
    if (typeof ctx.createStereoPanner === 'function') {
      n = ctx.createStereoPanner();
      n.pan.value = p;
    } else {
      n = ctx.createGain();
    }
    v.nodes.push(n);
    return n;
  }

  _bump(key, now, tau) {
    const h = this._heat[key] || 0;
    const t = this._heatT[key] === undefined ? now : this._heatT[key];
    const nh = h * Math.exp(-Math.max(0, now - t) / tau) + 1;
    this._heat[key] = nh;
    this._heatT[key] = now;
    return nh;
  }

  // voice bookkeeping ------------------------------------------------------

  _alloc(kind, important) {
    const now = this._ctx.currentTime;
    if (now - this._lastPurge > 1) {
      this._lastPurge = now;
      this._purge(now);
    }
    const n = this._voices.size;
    if (n >= MAX_VOICES + (important ? 6 : 0)) return null;
    const v = { kind, nodes: [], srcs: [], live: 0, end: 0, born: now, dead: false };
    this._voices.add(v);
    this._kinds[kind] = (this._kinds[kind] || 0) + 1;
    return v;
  }

  _src(v, s) {
    v.srcs.push(s);
    v.live++;
    s.onended = () => {
      if (--v.live <= 0) this._release(v, false);
    };
    return s;
  }

  _node(v, n) {
    v.nodes.push(n);
    return n;
  }

  _release(v, stop) {
    if (v.dead) return;
    v.dead = true;
    for (const s of v.srcs) {
      s.onended = null;
      if (stop) {
        try {
          s.stop();
        } catch (_) {}
      }
      try {
        s.disconnect();
      } catch (_) {}
    }
    for (const n of v.nodes) {
      try {
        n.disconnect();
      } catch (_) {}
    }
    v.srcs.length = 0;
    v.nodes.length = 0;
    if (this._voices.delete(v)) this._kinds[v.kind] = Math.max(0, (this._kinds[v.kind] || 1) - 1);
  }

  // safety net in case an onended never arrives
  _purge(now) {
    for (const v of Array.from(this._voices)) {
      if ((v.end > 0 && now > v.end + 1.5) || (v.end === 0 && now - v.born > 30)) this._release(v, true);
    }
    if (this._amb) {
      const A = this._amb;
      for (const G of A.old.slice()) if (now > G.end + 1.5) this._killGroup(G, true);
    }
  }

  // resume / gesture handling ----------------------------------------------

  _tryResume(force) {
    const ctx = this._ctx;
    if (!ctx || this._offline) return;
    if (ctx.state === 'running' || ctx.state === 'closed') return;
    const now = Date.now();
    if (!force) {
      const every = now - this._initAt < 20000 ? 500 : 3000;
      if (now - this._resumeAt < every) return;
      if (this._resumePending && now - this._resumeAt < 4000) return;
    }
    this._resumeAt = now;
    this._resumePending = true;
    const done = () => {
      this._resumePending = false;
    };
    try {
      const p = ctx.resume();
      if (p && typeof p.then === 'function') p.then(done, done);
      else done();
    } catch (_) {
      done();
    }
  }

  _stateChanged() {
    const ctx = this._ctx;
    if (!ctx) return;
    if (ctx.state === 'running') {
      this._removeGestureListeners();
      this._tick(true);
    } else if (ctx.state !== 'closed') {
      this._addGestureListeners();
    }
  }

  _addGestureListeners() {
    if (this._gesture || typeof window === 'undefined' || !window.addEventListener) return;
    const h = () => this._tryResume(true);
    this._gesture = h;
    for (const ev of ['pointerdown', 'keydown', 'touchstart']) {
      try {
        window.addEventListener(ev, h, { capture: true, passive: true });
      } catch (_) {}
    }
  }

  _removeGestureListeners() {
    const h = this._gesture;
    if (!h) return;
    this._gesture = null;
    if (typeof window === 'undefined' || !window.removeEventListener) return;
    for (const ev of ['pointerdown', 'keydown', 'touchstart']) {
      try {
        window.removeEventListener(ev, h, { capture: true });
      } catch (_) {}
    }
  }

  // ambient ----------------------------------------------------------------

  _tick(force) {
    const ctx = this._ctx;
    if (!ctx || !this._g) return;
    try {
      if (!this._offline && ctx.state !== 'running') {
        this._tryResume(false);
        return;
      }
      if (ctx.state === 'closed') return;
      const now = ctx.currentTime;
      const dt = this._lastTick < 0 ? 0 : now - this._lastTick;
      if (!force && this._lastTick >= 0 && dt < 0.05) return;
      this._lastTick = now;
      const tgt = this._tTarget;
      const tau = tgt > this._t ? 1.4 : 4.0; // swell fairly quickly, relax slowly
      this._t += (tgt - this._t) * (1 - Math.exp(-Math.min(dt, 3) / tau));
      if (this._ambientWanted && !this._amb) this._buildAmbient();
      if (this._amb) this._updateAmbient(now);
      if (now - this._lastPurge > 1) {
        this._lastPurge = now;
        this._purge(now);
      }
    } catch (_) {}
  }

  _buildAmbient() {
    const ctx = this._ctx;
    const t0 = ctx.currentTime + LA;
    const A = {
      appliedT: -1,
      lastDrift: -1,
      ci: 0,
      cur: null,
      old: [],
      persistent: [],
      nextChange: 0,
      job: null,
      jobCi: 0,
      ph1: Math.random() * 6.28,
      ph2: Math.random() * 6.28,
    };
    const P = (n) => {
      A.persistent.push(n);
      return n;
    };
    const C = CHORDS[0];

    A.out = P(ctx.createGain());
    A.out.gain.setValueAtTime(0, t0);
    A.out.gain.linearRampToValueAtTime(AMBIENT_LEVEL, t0 + 6);
    A.out.connect(this._bus.pad);
    A.duck = P(ctx.createGain());
    A.duck.connect(A.out);
    A.level = P(ctx.createGain());
    A.level.connect(A.duck);
    A.filter = P(ctx.createBiquadFilter());
    A.filter.type = 'lowpass';
    A.filter.frequency.value = 480;
    A.filter.Q.value = 0.5;
    try {
      A.filter.frequency.automationRate = 'k-rate'; // slow sweeps only: skip per-sample coefficient maths
    } catch (_) {}
    A.filter.connect(A.level);
    A.sum = P(ctx.createGain()); // chord loops land here; slow "breathing" via the control tick
    A.sum.connect(A.filter);
    // second (tension) voice: high sines that bypass the lowpass
    A.high = P(ctx.createGain());
    A.high.gain.value = 0.06;
    A.high.connect(A.level);

    // soft pulse: a low tone gated by a rounded heartbeat LFO
    A.pulseOsc = P(ctx.createOscillator());
    A.pulseOsc.setPeriodicWave(this._softWave);
    A.pulseOsc.frequency.value = mtof(C.bass + 12);
    A.pulseAmp = P(ctx.createGain());
    A.pulseAmp.gain.value = 0;
    A.pulseOsc.connect(A.pulseAmp);
    A.pulseAmp.connect(A.filter);
    A.pulseLfo = P(ctx.createOscillator());
    A.pulseLfo.setPeriodicWave(this._pulseWave);
    A.pulseLfo.frequency.value = 0.8;
    A.pulseDepth = P(ctx.createGain());
    A.pulseDepth.gain.value = 0;
    A.pulseLfo.connect(A.pulseDepth);
    A.pulseDepth.connect(A.pulseAmp.gain);
    A.pulseOsc.start(t0);
    A.pulseLfo.start(t0);

    this._amb = A;
    A.job = makePadJob(ctx, CHORDS[0], this._softPeak);
    A.jobCi = 0;
    if (this._offline) A.job.step(Infinity); // offline renders have no idle time to spread over
  }

  _updateAmbient(now) {
    const A = this._amb;
    const T = this._t;

    // incremental pad rendering: at most one slice per control tick
    if (A.job && !A.job.done) A.job.step(1);
    if (!A.cur) {
      if (!A.job || !A.job.done) return;
      A.cur = this._makeChord(A.jobCi, A.job, now + LA, 3);
      A.ci = A.jobCi;
      A.job = null;
      A.nextChange = now + LA + rnd(42, 60);
    }
    if (!A.job && now < A.nextChange - 1) {
      A.jobCi = (A.ci + 1) % CHORDS.length;
      A.job = makePadJob(this._ctx, CHORDS[A.jobCi], this._softPeak);
    }

    const drift = A.lastDrift < 0 || now - A.lastDrift > 0.4;
    if (drift || Math.abs(T - A.appliedT) > 0.004) {
      A.appliedT = T;
      A.lastDrift = now;
      const tc = 0.35;
      const wob = Math.pow(2, 0.2 * Math.sin((2 * Math.PI * now) / 59 + A.ph1)); // slow colour drift
      A.filter.frequency.setTargetAtTime(480 * Math.pow(2, T * 2.4) * wob, now, tc);
      A.sum.gain.setTargetAtTime(1 + 0.16 * Math.sin((2 * Math.PI * now) / 91 + A.ph2), now, 0.8); // breathing
      A.level.gain.setTargetAtTime(1 + 0.6 * T, now, tc);
      A.high.gain.setTargetAtTime(0.06 + 0.94 * Math.pow(T, 1.4), now, tc);
      const pd = PULSE_LEVEL * smoothstep(0.12, 0.85, T);
      A.pulseDepth.gain.setTargetAtTime(pd, now, tc);
      A.pulseAmp.gain.setTargetAtTime(pd * this._pulseOffset, now, tc);
      A.pulseLfo.frequency.setTargetAtTime(0.8 + 0.55 * T, now, 1.0);
    }

    if (now >= A.nextChange - 0.3 && A.job) {
      A.job.step(Infinity); // normally long finished; only a throttled tab gets here early
      const XF = 10;
      const t = Math.max(now + LA, A.nextChange);
      this._releaseGroup(A.cur, t, XF);
      A.cur = this._makeChord(A.jobCi, A.job, t, XF);
      A.ci = A.jobCi;
      A.job = null;
      A.pulseOsc.frequency.setTargetAtTime(mtof(CHORDS[A.ci].bass + 12), t, 1.5);
      A.nextChange = t + rnd(42, 66);
    }
  }

  _makeChord(ci, job, t, fade) {
    const ctx = this._ctx;
    const A = this._amb;
    const G = { nodes: [], srcs: [], end: Infinity, dead: false, ci };
    const mk = (buf, dest) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.setTargetAtTime(1, t, fade / 3);
      g.connect(dest);
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.connect(g);
      s.start(t);
      G.nodes.push(g);
      G.srcs.push(s);
      return g;
    };
    G.g = mk(job.pad, A.sum);
    G.hg = mk(job.high, A.high);
    return G;
  }

  _releaseGroup(G, t, fade) {
    if (!G) return;
    const A = this._amb;
    G.g.gain.setTargetAtTime(0, t, fade / 3);
    G.hg.gain.setTargetAtTime(0, t, fade / 3);
    const end = t + fade * 2.3;
    G.end = end;
    let left = G.srcs.length;
    for (const s of G.srcs) {
      s.stop(end);
      s.onended = () => {
        if (--left <= 0) this._killGroup(G, false);
      };
    }
    A.old.push(G);
  }

  _killGroup(G, stop) {
    if (G.dead) return;
    G.dead = true;
    for (const s of G.srcs) {
      s.onended = null;
      if (stop) {
        try {
          s.stop();
        } catch (_) {}
      }
      try {
        s.disconnect();
      } catch (_) {}
    }
    for (const n of G.nodes) {
      try {
        n.disconnect();
      } catch (_) {}
    }
    G.srcs.length = 0;
    G.nodes.length = 0;
    const A = this._amb;
    if (A) {
      const i = A.old.indexOf(G);
      if (i >= 0) A.old.splice(i, 1);
    }
  }

  _duckAmbient(t, hold) {
    const A = this._amb;
    if (!A) return;
    A.duck.gain.setTargetAtTime(0.4, t, 0.4);
    A.duck.gain.setTargetAtTime(1, t + hold, 2.5);
  }
}

export default SwarmAudio;
