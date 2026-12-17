// WaterAudio - the complete, sample-free sound design of the fluid maze solver.
//
//   water    looping stochastic bubble textures (Minnaert bubbles, pre-rendered once) whose gains, pitch and
//            stereo position follow the simulation, a few individually scheduled foreground bubbles and "glugs",
//            a quiet filtered noise bed and a low rumble
//   music    soft struck-glass / marimba notes for newly reached cells (on a light rhythmic grid, voice limited),
//            over a slow pad that walks I - vi - IV - Vsus while exploring and resolves to Imaj9 on solved()
//   gestures wallsDown() whoosh and slosh, wallsUp() ceramic slide, click() ceramic tick
//   master   generated-IR reverb -> tone -> glue compressor -> limiter -> soft ceiling below -1 dBFS -> volume
//
// Everything expensive is rendered into AudioBuffers once in start(), in a worker. update() only nudges a few
// AudioParams (about 30x/s) and starts a handful of short buffer sources per second.
//
// For offline rendering pass an OfflineAudioContext to the constructor and call update() from suspend() steps.

const TAU = Math.PI * 2;
const clamp01 = (v) => (v > 0 ? (v < 1 ? +v : 1) : 0); // also maps NaN/undefined to 0
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const noop = () => {};

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------------------------------- harmony (semitones)

const ROOTS = [38, 41, 36, 39, 34]; // D F C Eb Bb: one per maze

// v: pad voicing above the root, s: scale used by the cell notes
const EXPLORE = [
  { v: [0, 7, 12, 19, 26], s: [0, 2, 4, 7, 9] },            // open fifths, add9
  { v: [-3, 9, 12, 16, 19, 26], s: [0, 2, 4, 7, 9] },       // vi9
  { v: [-7, 5, 12, 16, 21, 23], s: [0, 4, 7, 9, 11] },      // IVmaj7#11, lydian colour
  { v: [-5, 7, 14, 17, 21, 24], s: [0, 2, 4, 7, 9] },       // V9sus
  { v: [-7, 5, 12, 16, 21, 28], s: [0, 4, 7, 9, 11] },      // IV, wider
  { v: [-5, 7, 14, 17, 24, 28], s: [0, 2, 4, 7, 9] },       // Vsus13, leaning home
];
const SOLVED = { v: [-12, 0, 7, 12, 16, 19, 23, 26, 31], s: [0, 2, 4, 7, 9] };
const RELAX = [
  { v: [0, 9, 12, 17, 19, 24], s: [0, 2, 4, 7, 9] },        // IVadd9 over I
  { v: [0, 7, 14, 16, 19, 23], s: [0, 2, 4, 7, 9] },        // Imaj9
];
const HOLLOW = { v: [0, 7, 12], s: [0, 2, 4, 7, 9] };

const STEP = 0.135;         // grid of the cell notes, seconds
const CHORD_TIME = 7.4;     // seconds per exploration chord
const ACCENT = [1, 0.56, 0.74, 0.5, 0.86, 0.58, 0.7, 0.46];

// ------------------------------------------------------------------------------------------------- buffer synthesis

/**
 * Renders every buffer; returns { name: [Float32Array per channel] } and yields every few milliseconds of work.
 * Runs in a Blob worker via toString(), so it must not reference anything outside itself.
 */
function* synthesize(sr) {
  const TAU = Math.PI * 2;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  let seed = 20240717;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /** One bubble: decaying sine with rising pitch. Damping follows the radius, high ones ring a little longer than real. */
  function bubble(f, rise, ring = 1) {
    const r = 3.26 / f;
    const tauPhys = 1 / (0.13 / r + 0.0072 * Math.pow(r, -1.5));
    const tau = 0.0195 * Math.pow(tauPhys / 0.0128, 0.74) * ring;
    const at = Math.min(0.0035, tau * 0.14);
    const n = Math.min(Math.ceil(tau * 5.5 * sr), Math.floor(sr * 0.4));
    const out = new Float32Array(n);
    const kd = Math.exp(-1 / (tau * sr)), ka = Math.exp(-1 / (at * sr));
    let env = 1, att = 1, ph = 0;
    const w0 = (TAU * f) / sr, dw = (w0 * rise) / (tau * sr), wMax = w0 * 1.9;
    let w = w0;
    const fade = n * 0.15;
    for (let i = 0; i < n; i++) {
      const tail = n - i < fade ? (n - i) / fade : 1;
      out[i] = Math.sin(ph) * env * (1 - att) * tail;
      ph += w;
      if (w < wMax) w += dw;
      env *= kd;
      att *= ka;
    }
    return out;
  }

  function makeBank() {
    const bank = [];
    const N = 100;
    for (let i = 0; i < N; i++) {
      const f = 170 * Math.pow(6200 / 170, (i + rnd() * 0.8) / N);
      const rise = rnd() < 0.17 ? 0.1 + rnd() * 0.16 : rnd() * 0.045; // most bubbles hold their pitch, a few chirp
      bank.push({ f, data: bubble(f, rise, 0.85 + rnd() * 0.5) });
    }
    return bank;
  }

  /** Add a grain into a looping buffer (wraps around), resampled by `rate`. */
  function stamp(out, g, pos, amp, rate) {
    const L = out.length, n = Math.floor((g.length - 2) / rate);
    let p = pos % L, q = 0;
    for (let i = 0; i < n; i++) {
      const k = q | 0, fr = q - k;
      out[p] += amp * (g[k] + (g[k + 1] - g[k]) * fr);
      q += rate;
      if (++p === L) p = 0;
    }
  }

  function stampStereo([l, r], g, p, al, ar) {
    const L = l.length;
    for (let i = 0; i < g.length; i++) {
      l[p] += al * g[i];
      r[p] += ar * g[i];
      if (++p === L) p = 0;
    }
  }

  /** Seamless loop of clustered random bubbles between fLo and fHi. */
  function* bubbleTexture(bank, { sec, lo, hi, rate, cluster, tilt, channels = 1 }) {
    const L = Math.floor(sec * sr);
    const chans = Array.from({ length: channels }, () => new Float32Array(L));
    const set = bank.filter((b) => b.f >= lo && b.f <= hi);
    const total = Math.floor(sec * rate);
    let made = 0, sliceWork = 0;
    while (made < total) {
      const size = cluster <= 1 ? 1 : 1 + Math.floor(-Math.log(1 - rnd() * 0.98) * cluster);
      let pos = rnd() * L;
      let idx = rnd() * set.length;
      const drift = rnd() < 0.65 ? 0.5 + rnd() * 2 : -rnd() * 1.5; // clusters mostly climb in pitch, like a glug
      const gap = (0.014 + rnd() * 0.05) * sr;
      const cAmp = 0.35 + 0.65 * rnd() * rnd();
      const pan = rnd();
      for (let k = 0; k < size; k++) {
        const g = set[Math.max(0, Math.min(set.length - 1, Math.floor(idx)))];
        const amp = cAmp * (0.25 + 0.75 * rnd() * rnd()) * Math.pow(g.f / 1000, tilt);
        const rr = 0.94 + rnd() * 0.12;
        if (channels === 2) stampStereo(chans, g.data, Math.floor(pos) % L, amp * Math.cos(pan * 1.5708), amp * Math.sin(pan * 1.5708));
        else stamp(chans[0], g.data, Math.floor(pos), amp, rr);
        sliceWork += g.data.length * channels;
        idx += drift * (0.5 + rnd());
        pos += gap * (0.4 + 1.2 * rnd());
        made++;
      }
      if (sliceWork > 5e5) { sliceWork = 0; yield; }
    }
    normaliseRms(chans, 0.1);
    return chans;
  }

  function normaliseRms(chans, target) {
    let e = 0, n = 0;
    for (const c of chans) { for (let i = 0; i < c.length; i++) e += c[i] * c[i]; n += c.length; }
    const k = target / Math.sqrt(e / n + 1e-12);
    for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= k;
  }

  function normalisePeak(chans, target) {
    let p = 1e-9;
    for (const c of chans) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > p) p = a; }
    for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= target / p;
  }

  /** Loopable pink-ish noise (crossfaded ends). */
  function pinkNoise(sec) {
    const L = Math.floor(sec * sr), X = Math.floor(0.25 * sr);
    const src = new Float32Array(L + X);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < L + X; i++) {
      const w = rnd() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      src[i] = b0 + b1 + b2 + w * 0.1848;
    }
    const out = src.slice(0, L);
    for (let i = 0; i < X; i++) {
      const t = i / X;
      out[i] = src[i] * Math.sqrt(t) + src[L + i] * Math.sqrt(1 - t);
    }
    return out;
  }

  /** Stereo impulse response: short predelay, a few early taps, exponential tail that darkens as it decays. */
  function impulse(sec) {
    const L = Math.floor(sec * sr), pre = Math.floor(0.016 * sr);
    const chans = [new Float32Array(L), new Float32Array(L)];
    chans.forEach((c, ch) => {
      let l1 = 0, l2 = 0, hp = 0, a = 0, env = 1, build = 0;
      const kEnv = Math.exp(-6.2 / (sec * sr)), kBuild = Math.exp(-1 / (0.018 * sr));
      for (let i = pre; i < L; i++) {
        if (((i - pre) & 63) === 0) a = 1 - Math.exp((-TAU * (700 + 5200 * Math.exp((-3.2 * (i - pre)) / sr))) / sr);
        l1 += a * (rnd() * 2 - 1 - l1);
        l2 += a * (l1 - l2);
        hp += 0.012 * (l2 - hp); // removes the low build-up
        env *= kEnv;
        build += (1 - build) * (1 - kBuild);
        c[i] = (l2 - hp) * build * env * (1 - i / L);
      }
      for (let k = 0; k < 7; k++) {
        const at = pre + Math.floor((0.004 + 0.011 * k + rnd() * 0.009) * sr);
        const g = (0.34 * (rnd() < 0.5 ? -1 : 1)) / (1 + k * 0.7) * (ch === k % 2 ? 1 : 0.6);
        for (let j = 0; j < 24; j++) c[at + j] += g * Math.sin((Math.PI * j) / 24) * 0.25;
      }
    });
    return chans;
  }

  /** Struck tone. kind 0: soft marimba heard through water, kind 1: glass. */
  function tone(midi, kind) {
    const f = mtof(midi);
    const len = Math.pow(330 / f, 0.32);
    const parts = kind === 0
      ? [[1, 1, 0.62 * len], [2, 0.07, 0.4 * len], [3.98, 0.17, 0.16 * len], [9.1, 0.03, 0.045]]
      : [[1, 1, 1.15 * len], [1.0023, 0.45, 1.3 * len], [2.003, 0.13, 0.7 * len], [2.99, 0.075, 0.5 * len], [5.02, 0.04, 0.22 * len]];
    const L = Math.floor(sr * Math.min(3.4, (kind ? 4.2 : 4.6) * parts[0][2]));
    const out = new Float32Array(L);
    for (const [ratio, amp, tau] of parts) {
      const ff = f * ratio;
      if (ff > 9000) continue;
      const k = Math.exp(-1 / (tau * sr));
      let env = amp, ph = 0;
      const w = (TAU * ff) / sr;
      const bend = kind === 0 ? 0.035 : 0.006; // starts a hair flat: the bubble "bloop"
      const n = Math.min(L, Math.floor(tau * 7 * sr)), kb = Math.exp(-1 / (0.016 * sr));
      const n0 = Math.min(n, Math.floor(0.11 * sr)); // bend while it matters, then a plain damped rotation
      let b = bend;
      for (let i = 0; i < n0; i++) {
        out[i] += Math.sin(ph) * env;
        ph += w * (1 - b);
        b *= kb;
        env *= k;
      }
      let si = Math.sin(ph) * env, co = Math.cos(ph) * env;
      const cr = Math.cos(w) * k, sn = Math.sin(w) * k;
      for (let i = n0; i < n; i++) {
        out[i] += si;
        const s2 = si * cr + co * sn;
        co = co * cr - si * sn;
        si = s2;
      }
    }
    const at = (kind ? 0.0045 : 0.003) * sr, rel = L * 0.2;
    let lp = 0;
    const ks = Math.exp(-1 / at);
    let strike = 1;
    for (let i = 0; i < L; i++) {
      const t = i / sr;
      strike *= ks;
      const wob = 1 - (kind ? 0.06 : 0.14) * (0.5 - 0.5 * Math.cos(TAU * 4.6 * t)) * Math.min(1, t * 4);
      const a = 1 - strike;
      const z = L - i < rel ? (L - i) / rel : 1;
      let v = out[i] * wob * a * z;
      if (i < 0.03 * sr) { lp += 0.08 * (rnd() * 2 - 1 - lp); v += lp * 0.5 * Math.exp(-t / 0.006) * a; }
      out[i] = v;
    }
    normalisePeak([out], 0.9);
    return out;
  }

  /** Modal ceramic contact: a few damped inharmonic modes, shared by the tick and the stone slide. */
  function ceramicHit(size, soft) {
    const base = 1150 / size;
    const modes = [[1, 1, 0.016], [1.83, 0.55, 0.011], [2.71, 0.3, 0.007], [3.9, 0.12, 0.004]];
    const n = Math.floor(sr * 0.09 * Math.min(2.2, size));
    const out = new Float32Array(n);
    for (const [r, a, d] of modes) {
      const f = base * r * (0.97 + rnd() * 0.06), tau = d * Math.pow(size, 0.8), p0 = rnd() * 0.6;
      for (let i = 0; i < n; i++) out[i] += a * Math.sin((TAU * f * i) / sr + p0) * Math.exp(-i / (tau * sr));
    }
    const at = soft * sr;
    for (let i = 0; i < n; i++) out[i] *= (1 - Math.exp(-i / at)) * (1 - i / n);
    return out;
  }

  /** A plate of ceramic walls sliding out: individual soft contacts over a dark friction murmur, then settling. */
  function* stoneSlide(sec) {
    const L = Math.floor(sec * sr);
    const chans = [new Float32Array(L), new Float32Array(L)];
    const hits = Array.from({ length: 16 }, () => ceramicHit(1.5 + rnd() * 2.4, 0.001 + rnd() * 0.0015));
    const put = (t, g, amp, rate) => {
      const pan = 0.15 + 0.7 * rnd();
      stamp(chans[0], g, Math.floor(t * sr), amp * Math.cos(pan * 1.57), rate);
      stamp(chans[1], g, Math.floor(t * sr), amp * Math.sin(pan * 1.57), rate);
    };
    const end = sec - 0.7;
    for (let k = 0; k < 120; k++) {
      const u = Math.pow(rnd(), 0.75);
      const amp = 0.14 * (0.15 + Math.sin(Math.PI * u)) * (0.12 + Math.pow(rnd(), 3));
      put(u * end, hits[Math.floor(rnd() * hits.length)], amp, 0.75 + 0.35 * u + rnd() * 0.15); // pitch climbs as they rise
    }
    yield;
    for (let k = 0; k < 6; k++) put(end + 0.02 + k * 0.055 + rnd() * 0.04, hits[k], 0.2 * Math.pow(0.74, k), 0.72);
    for (const c of chans) {
      yield;
      let a = 0, b = 0, b2 = 0, r = 0, rt = 0;
      const soften = 1 - Math.exp((-TAU * 2600) / sr);
      let l = 0;
      for (let i = 0; i < L; i++) {
        if (i % 900 === 0) rt = 0.25 + 0.75 * rnd(); // stick and slip
        r += 0.003 * (rt - r);
        const u = Math.min(1, i / (end * sr));
        const k = 0.03 + 0.035 * u;
        a += k * (rnd() * 2 - 1 - a);
        b += k * (a - b);
        b2 += 0.008 * (b - b2);
        l += soften * (c[i] - l);
        c[i] = l + (b - b2) * 1.1 * r * Math.pow(Math.sin(Math.PI * u), 1.3);
      }
    }
    normalisePeak(chans, 0.8);
    return chans;
  }

  const out = {};
  const bank = makeBank();
  yield;
  out.babble = yield* bubbleTexture(bank, { sec: 7.3, lo: 400, hi: 1900, rate: 52, cluster: 3, tilt: -0.2 });
  out.trickle = yield* bubbleTexture(bank, { sec: 6.1, lo: 1300, hi: 5600, rate: 120, cluster: 2.4, tilt: -0.25 });
  out.gurgle = yield* bubbleTexture(bank, { sec: 8.7, lo: 170, hi: 620, rate: 15, cluster: 3.6, tilt: -0.2 });
  out.rush = yield* bubbleTexture(bank, { sec: 5.3, lo: 380, hi: 5200, rate: 640, cluster: 1, tilt: -0.2, channels: 2 });
  for (let i = 0; i < 26; i++) { // foreground bubbles, large to small
    const g = bubble(340 * Math.pow(3400 / 340, i / 25), i % 4 === 0 ? 0.24 : 0.05 + 0.08 * rnd(), 1.25);
    normalisePeak([g], 0.8);
    out['grain' + i] = [g];
  }
  yield;
  out.noise = [pinkNoise(5.7)];
  yield;
  out.noise.push(pinkNoise(5.7));
  normaliseRms(out.noise, 0.1);
  yield;
  for (let kind = 0; kind < 2; kind++) {
    for (let m = 44; m <= 92; m += 8) { out['tone' + kind + '_' + m] = [tone(m, kind)]; yield; }
  }
  out.impulse = impulse(2.1);
  yield;
  out.tick = [ceramicHit(0.62, 0.0006)];
  normalisePeak(out.tick, 0.8);
  out.slide = yield* stoneSlide(2.1);
  return out;
}

/** Off the main thread when possible; null if workers are unavailable (CSP, old browser, mangled source...). */
function synthesizeInWorker(sr) {
  return new Promise((resolve) => {
    let worker = null, url = '', timer = 0;
    const finish = (v) => {
      clearTimeout(timer);
      if (worker) worker.terminate();
      if (url) URL.revokeObjectURL(url);
      resolve(v);
    };
    try {
      const code = `onmessage = (e) => {
        const it = (${synthesize})(e.data);
        let r;
        do r = it.next(); while (!r.done);
        postMessage(r.value, Object.values(r.value).flat().map((c) => c.buffer));
      };`;
      url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = (e) => finish(e.data);
      worker.onerror = (e) => { e.preventDefault?.(); finish(null); };
      timer = setTimeout(() => finish(null), 8000);
      worker.postMessage(sr);
    } catch { finish(null); }
  });
}

// ---------------------------------------------------------------------------------------------------------- helpers

/** One value per 128 samples: filters that are always gliding otherwise recompute their coefficients per sample. */
function blockRate(...params) {
  for (const p of params) { try { p.automationRate = 'k-rate'; } catch { /* older browsers: a-rate only */ } }
}

/** AudioParam wrapper that skips inaudible changes, so per-frame updates stay nearly free. */
class Knob {
  constructor(param, initial, tau = 0.08) {
    this.p = param;
    this.v = initial;
    this.tau = tau;
    param.value = initial;
  }
  to(v, now, tau = this.tau) {
    if (Math.abs(v - this.v) <= 0.012 * Math.abs(this.v) + 2e-5) return;
    this.v = v;
    this.p.setTargetAtTime(v, now, tau);
  }
}

// ---------------------------------------------------------------------------------------------------------------------

export class WaterAudio {
  /** @param {BaseAudioContext} [context] optional, e.g. an OfflineAudioContext for rendering to a file */
  constructor(context = null) {
    this._ext = context;
    this._offline = !!context && typeof context.startRendering === 'function';
    this._volume = 1;
    this._gen = 0;
    this.ctx = null;
    /** Final node (post limiter and volume): connect a MediaStreamDestination here to record. */
    this.output = null;
    this._wake = this._wake.bind(this);
    this._reset();
  }

  _reset() {
    this._booting = null;
    this._ready = false;
    this._wasLive = false;
    this._timer = 0;
    this._rnd = makeRng(0x5eed1e);
    this._n = null;
    this._s = {
      pour: 0, pourX: 0.5, energy: 0, drain: 0, drainX: 0.5, fill: 0,
      bands: new Float32Array(8), heights: new Float32Array(4),
    };
    this._e = 0;                // slightly smoothed energy
    this._lastCtl = -1;
    this._lastUpdateMs = 0;
    this._onsetT = -9;
    this._prevPour = 0;
    this._grainT = 0;
    this._glugT = 0;
    this._grainEnds = [];
    this._noteEnds = [];
    this._lastClick = -1;
    // music
    this._state = 'idle';       // idle | explore | resolved
    this._rootIdx = 0;
    this._keyFresh = true;
    this._chordIdx = 0;
    this._chordT = Infinity;
    this._chord = null;
    this._playing = null;
    this._exploreT0 = 0;
    this._holdUntil = 0;        // no new harmony before this time (walls are moving)
    this._tension = 0;
    this._bloom = 0;
    this._cells = [];
    this._stepT = 0;
    this._step = 0;
    this._lastDeg = 8;
    this._dir = 1;
  }

  // ----------------------------------------------------------------------------------------------------- lifecycle

  async start() {
    try {
      if (!this._booting) this._booting = this._boot();
      await this._booting;
      await this._resume(250);
    } catch (err) {
      this._booting = null;
      if (!this._warned) { this._warned = true; console.warn('WaterAudio: audio unavailable', err); }
    }
  }

  get running() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  setVolume(v) {
    this._volume = clamp01(v);
    if (this._n) this._n.volume.to(Math.pow(this._volume, 1.5), this.ctx.currentTime, 0.06);
  }

  dispose() {
    this._gen++;
    clearInterval(this._timer);
    if (typeof window !== 'undefined') {
      for (const e of ['pointerdown', 'keydown', 'touchend']) window.removeEventListener(e, this._wake, true);
      document.removeEventListener('visibilitychange', this._wake);
    }
    const ctx = this.ctx;
    if (this._n) {
      for (const { node } of this._n.loops) { try { node.stop(); } catch { /* never started */ } }
      try { this.output.disconnect(); } catch { /* not connected */ }
    }
    if (ctx && !this._ext && ctx.state !== 'closed') ctx.close().catch(noop);
    this.ctx = null;
    this.output = null;
    this._reset(); // a later start() builds a fresh instance (React StrictMode mounts twice)
  }

  async _boot() {
    const gen = this._gen;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!this._ext && !AC) return;
    // ~30 ms of buffer: inaudible for water, but safe against dropouts while the GPU and main thread are busy
    const ctx = this.ctx = this._ext || new AC({ latencyHint: 0.03 });
    if (!this._offline && typeof window !== 'undefined') {
      for (const e of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(e, this._wake, { capture: true, passive: true });
      document.addEventListener('visibilitychange', this._wake);
      this._resume(0);
    }
    const buffers = await this._render(ctx, () => gen === this._gen);
    if (!buffers) return; // disposed meanwhile
    this._build(ctx, buffers);
    this._ready = true;
    if (!this._offline) {
      // the render loop stops in hidden tabs or when paused: let the water fade instead of freezing at one level
      this._timer = setInterval(() => {
        if (this._wasLive && performance.now() - this._lastUpdateMs > 900) this._gate(0, 0.5);
      }, 500);
    }
  }

  _wake() {
    if (typeof document !== 'undefined' && document.hidden) { if (this._ready) this._gate(0, 0.25); return; }
    this._resume(0);
  }

  /** Never rejects and never blocks on Chrome's "resume() stays pending until a gesture". */
  async _resume(waitMs) {
    const ctx = this.ctx;
    if (!ctx || this._offline || ctx.state === 'running' || ctx.state === 'closed') return;
    let p;
    try { p = Promise.resolve(ctx.resume()).catch(noop); } catch { return; }
    if (waitMs) await Promise.race([p, new Promise((r) => setTimeout(r, waitMs))]);
  }

  _gate(v, tau) {
    if (this._n && this.ctx) this._n.gate.to(v, this.ctx.currentTime, tau);
  }

  /** All sounds as AudioBuffers, or null when disposed meanwhile. */
  async _render(ctx, alive) {
    let raw = await synthesizeInWorker(ctx.sampleRate);
    if (!raw) {
      const it = synthesize(ctx.sampleRate);
      for (;;) {
        const r = it.next();
        if (r.done) { raw = r.value; break; }
        await new Promise((res) => setTimeout(res, 0));
        if (!alive()) return null;
      }
    }
    if (!alive()) return null;
    const out = { grains: [], tones: [[], []] };
    for (const [name, chans] of Object.entries(raw)) {
      const b = ctx.createBuffer(chans.length, chans[0].length, ctx.sampleRate);
      chans.forEach((c, i) => b.copyToChannel(c, i));
      const note = /^tone(\d)_(\d+)$/.exec(name);
      if (note) out.tones[+note[1]].push({ m: +note[2], b });
      else if (name.startsWith('grain')) out.grains.push(b);
      else out[name] = b;
    }
    return out;
  }

  // --------------------------------------------------------------------------------------------------------- graph

  _build(ctx, buf) {
    const gain = (v, ...dst) => { const g = ctx.createGain(); g.gain.value = v; dst.forEach((d) => g.connect(d)); return g; };
    const pan = (v, dst) => { const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(dst); return p; };
    const filter = (type, f, q, dst, g = 0) => {
      const b = ctx.createBiquadFilter();
      b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g;
      blockRate(b.frequency, b.gain, b.Q);
      b.connect(dst);
      return b;
    };
    const loops = [];
    const loop = (b, dst, rate = 1) => {
      const s = ctx.createBufferSource();
      s.buffer = b; s.loop = true; s.playbackRate.value = rate;
      s.connect(dst);
      loops.push({ node: s, offset: this._rnd() * b.duration * 0.98 });
      return s;
    };

    // ---- master: tone -> glue -> limiter -> ceiling -> volume
    const volume = gain(0, ctx.destination);
    this.output = volume;
    const ceiling = ctx.createWaveShaper();
    ceiling.curve = ceilingCurve();
    ceiling.connect(volume);
    const toCeiling = gain(0.5, ceiling); // the curve spans +-2
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8; limiter.knee.value = 5; limiter.ratio.value = 20;
    limiter.attack.value = 0.002; limiter.release.value = 0.14;
    limiter.connect(toCeiling);
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -20; glue.knee.value = 14; glue.ratio.value = 2;
    glue.attack.value = 0.02; glue.release.value = 0.3;
    const trim = gain(0.68, limiter);
    glue.connect(trim);
    const air = filter('lowpass', 11000, 0.5, glue);
    const shelf = filter('highshelf', 5500, 0.7, air, -2);
    const master = gain(1, filter('highpass', 28, 0.6, shelf));

    // ---- reverb
    const reverb = ctx.createConvolver();
    reverb.buffer = buf.impulse;
    reverb.connect(gain(0.9, master));

    // ---- water
    const gate = gain(1, master);
    const gateSend = gain(1, reverb);
    const duck = gain(1, gate, gain(0.16, gateSend));
    const level = gain(1, duck); // evens out differently scaled or very lively simulations
    const waterOut = gain(0.42, level);
    const body1 = filter('peaking', 760, 1.6, waterOut, 2);
    const body2 = filter('peaking', 1500, 1.4, body1, 1.5);
    const water = filter('lowshelf', 210, 0.7, body2, 0);
    const bandPan = Array.from({ length: 8 }, (_, i) => pan(lerp(-0.82, 0.82, i / 7), water));

    const strips = [];
    for (let i = 0; i < 4; i++) {
      const p = pan(lerp(-0.75, 0.75, i / 3), water);
      const b = gain(0, p), t = gain(0, p);
      const bs = loop(buf.babble, b), ts = loop(buf.trickle, t);
      strips.push({
        babble: new Knob(b.gain, 0, 0.09), trickle: new Knob(t.gain, 0, 0.07),
        bRate: new Knob(bs.playbackRate, 1, 0.4), tRate: new Knob(ts.playbackRate, 1, 0.4),
      });
    }

    const pourPan = pan(0, water);
    blockRate(pourPan.pan);
    const pourTone = filter('lowpass', 3000, 0.5, pourPan);
    const pourBody = gain(0, pourTone), pourTop = gain(0, pourTone), pourDeep = gain(0, pourTone);
    loop(buf.babble, pourBody, 1.12);
    loop(buf.trickle, pourTop, 0.9);
    loop(buf.babble, pourDeep, 0.62);

    const rushTone = filter('lowpass', 1800, 0.4, water);
    const rush = gain(0, rushTone);
    const rushSrc = loop(buf.rush, rush, 0.9);

    const gurgle = gain(0, water);
    const gurgleSrc = loop(buf.gurgle, gurgle);

    const drainPan = pan(0, water);
    blockRate(drainPan.pan);
    const drainTone = filter('lowpass', 1300, 0.7, drainPan);
    const drain = gain(0, drainTone);
    loop(buf.babble, drain, 0.7);
    loop(buf.gurgle, drain, 1.25);

    const bedLp = filter('lowpass', 900, 0.4, water);
    const bedBp = filter('bandpass', 600, 0.55, bedLp);
    const bed = gain(0, bedBp);
    loop(buf.noise, bed);

    const rumbleLp = filter('lowpass', 95, 0.8, water);
    const rumble = gain(0, rumbleLp);
    loop(buf.noise, rumble, 0.5);

    // ---- music
    const musicOut = gain(1, gate);
    const musicSend = gain(1, gateSend);
    const notes = gain(1.5, musicOut, gain(0.42, musicSend));
    const echo = ctx.createDelay(1);
    echo.delayTime.value = STEP * 3;
    const echoLp = filter('lowpass', 1500, 0.3, echo);
    const echoIn = gain(0.2, echoLp);
    notes.connect(echoIn);
    echo.connect(gain(0.34, echoLp));
    echo.connect(pan(0.35, gain(0.8, musicOut, gain(0.5, musicSend))));
    const notePan = Array.from({ length: 8 }, (_, i) => pan(lerp(-0.7, 0.7, i / 7), notes));

    const padLevel = gain(0.8, musicOut, gain(0.5, musicSend));
    const padOut = gain(0, padLevel);
    const padLp = filter('lowpass', 320, 0.5, padOut);
    const airOut = gain(0, musicOut, gain(0.8, musicSend));
    const lfo = (freq, depth, param) => {
      const o = ctx.createOscillator();
      o.frequency.value = freq;
      o.connect(gain(depth, param));
      loops.push({ node: o, offset: 0 });
    };
    const padSides = [-0.4, 0.4].map((p, i) => {
      const g = gain(0.82, pan(p, padLp));
      lfo(i ? 0.083 : 0.061, 0.16, g.gain);
      return g;
    });
    const airSides = [-0.6, 0.6].map((p, i) => {
      const g = gain(0.6, pan(p, airOut));
      lfo(i ? 0.19 : 0.137, 0.38, g.gain);
      return g;
    });
    const wave = ctx.createPeriodicWave(
      new Float32Array(10),
      new Float32Array([0, 1, 0.46, 0.3, 0.15, 0.11, 0.06, 0.045, 0.03, 0.02]),
    );

    // ---- gestures
    const fx = gain(1, master, gain(0.3, reverb));

    this._n = {
      buf, loops, started: false, wave, fx, strips, bandPan, notePan, notes, padSides, airSides,
      volume: new Knob(volume.gain, 0, 0.06),
      gate: new Knob(gate.gain, 1, 0.2),
      gateSend: new Knob(gateSend.gain, 1, 0.2),
      duck, level: new Knob(level.gain, 1, 0.25),
      body1F: new Knob(body1.frequency, 760, 0.5), body1G: new Knob(body1.gain, 2, 0.5),
      body2F: new Knob(body2.frequency, 1500, 0.5), lowG: new Knob(water.gain, 0, 0.5),
      pourPan: new Knob(pourPan.pan, 0, 0.12), pourTone: new Knob(pourTone.frequency, 3000, 0.15),
      pourBody: new Knob(pourBody.gain, 0, 0.05), pourTop: new Knob(pourTop.gain, 0, 0.05), pourDeep: new Knob(pourDeep.gain, 0, 0.1),
      rush: new Knob(rush.gain, 0, 0.1), rushTone: new Knob(rushTone.frequency, 1800, 0.12), rushRate: new Knob(rushSrc.playbackRate, 0.9, 0.5),
      gurgle: new Knob(gurgle.gain, 0, 0.12), gurgleRate: new Knob(gurgleSrc.playbackRate, 1, 0.5),
      drainPan: new Knob(drainPan.pan, 0, 0.2), drain: new Knob(drain.gain, 0, 0.15),
      bed: new Knob(bed.gain, 0, 0.1), bedLp: new Knob(bedLp.frequency, 900, 0.12), bedBp: new Knob(bedBp.frequency, 600, 0.2),
      rumble: new Knob(rumble.gain, 0, 0.15),
      pad: new Knob(padOut.gain, 0, 0.8), padLp: new Knob(padLp.frequency, 320, 0.9), air: new Knob(airOut.gain, 0, 1.2),
      musicOut, musicSend, waterOut,
    };
    this._n.volume.to(Math.pow(this._volume, 1.5), ctx.currentTime, 0.05);
  }

  // -------------------------------------------------------------------------------------------------------- update

  _live() {
    return this._ready && (this._offline || this.ctx.state === 'running');
  }

  update(s) {
    if (!s) return;
    const S = this._s;
    S.pour = clamp01(s.pour);
    S.pourX = s.pourX == null ? 0.5 : clamp01(s.pourX);
    S.energy = clamp01(s.energy);
    S.drain = clamp01(s.drain);
    S.drainX = s.drainX == null ? 0.5 : clamp01(s.drainX);
    S.fill = clamp01(s.fill);
    for (let i = 0; i < 8; i++) S.bands[i] = s.bands ? clamp01(s.bands[i]) : S.energy;
    for (let i = 0; i < 4; i++) S.heights[i] = s.heights ? clamp01(s.heights[i]) : S.energy;

    if (!this._live()) { this._wasLive = false; this._cells.length = 0; return; }
    const now = this.ctx.currentTime;
    if (!this._offline) this._lastUpdateMs = performance.now();
    if (!this._wasLive) {
      this._wasLive = true;
      if (!this._n.started) { // only now: starting sources in a suspended context makes Chrome log a warning for each
        this._n.started = true;
        for (const { node, offset } of this._n.loops) { if (node.buffer) node.start(0, offset); else node.start(); }
      }
      this._grainT = this._glugT = this._stepT = now + 0.02;
      this._lastCtl = now - 0.033;
      if (this._chord) this._startChord(this._chord, 1.5, now);
      if (this._chordT !== Infinity) this._chordT = now + CHORD_TIME;
    }
    const dt = now - this._lastCtl;
    if (dt >= 0.03) {
      this._lastCtl = now;
      this._n.gate.to(1, now, 0.15);
      this._n.gateSend.to(1, now, 0.15);
      this._water(now, Math.min(dt, 0.12));
      this._harmony(now, Math.min(dt, 0.12));
    }
    this._sequence(now);
  }

  _water(now, dt) {
    const S = this._s, n = this._n;
    const k = S.energy > this._e ? 1 - Math.exp(-dt / 0.06) : 1 - Math.exp(-dt / 0.2);
    this._e += (S.energy - this._e) * k;
    const E = this._e, P = S.pour, F = S.fill;

    if (P > 0.05 && this._prevPour <= 0.05 && now - this._onsetT > 1.2) this._pourOnset(now);
    this._prevPour = P;

    // where the action is vertically: high = bright and small bubbles, low = larger and darker
    let hs = 1e-4, hc = 0.5e-4;
    for (let i = 0; i < 4; i++) { hs += S.heights[i]; hc += S.heights[i] * (1 - i / 3); }
    const high = hc / hs;
    const size = 1.1 - 0.3 * F + 0.14 * (high - 0.5);          // playback rate of all bubble layers
    const wob = (i, sp) => Math.sin(now * sp + i * 2.1) * 0.6 + Math.sin(now * sp * 2.37 + i * 4.7) * 0.4;

    n.level.to(Math.max(0.5, Math.min(1.7, Math.pow(1.2 / Math.max(0.2, 0.8 * P + 2.2 * E), 0.45))), now);

    // bands give the stereo image; tie their overall size to `energy` in case the two are normalised differently
    let mean = 1e-4;
    for (let i = 0; i < 8; i++) mean += S.bands[i] / 8;
    const tie = Math.min(3, Math.sqrt((E + 1e-4) / mean));
    for (let i = 0; i < 4; i++) {
      const st = n.strips[i];
      const b = Math.max(S.bands[i * 2], S.bands[i * 2 + 1]) * 0.6 + (S.bands[i * 2] + S.bands[i * 2 + 1]) * 0.2;
      const a = Math.pow(Math.min(1, b * tie), 0.75);
      st.babble.to(a * 0.85 * (1 + 0.4 * wob(i, 0.83)), now);
      st.trickle.to(a * (0.28 + 0.4 * high) * (1 - 0.45 * F) * (1 + 0.5 * wob(i + 5, 1.13)), now);
      st.bRate.to(size * (1 + 0.05 * wob(i, 0.31)), now);
      st.tRate.to(size * (1 + 0.06 * wob(i + 3, 0.27)), now);
    }

    const p = Math.pow(P, 0.7);
    n.pourPan.to((S.pourX * 2 - 1) * 0.75, now);
    n.pourTone.to(2200 + 4200 * P, now);
    n.pourBody.to(p * 0.95 * (1 + 0.22 * wob(1, 1.7)), now);
    n.pourTop.to(p * 0.5 * (1 + 0.3 * wob(2, 1.3)), now);
    n.pourDeep.to(p * 0.6 * (1 + 0.3 * wob(3, 0.9)), now);

    n.rush.to(0.75 * Math.pow(E, 1.25) + 0.16 * P, now);
    n.rushTone.to(1500 + 4200 * E, now);
    n.rushRate.to(0.95 * size, now);
    n.gurgle.to((0.25 + 0.75 * F) * Math.pow(E, 0.7) * (1 + 0.35 * wob(7, 0.6)), now);
    n.gurgleRate.to(1.12 - 0.35 * F, now);
    n.drainPan.to((S.drainX * 2 - 1) * 0.7, now);
    n.drain.to(0.8 * Math.pow(S.drain, 0.8) * (1 + 0.2 * wob(9, 1.1)), now);

    n.bed.to(0.55 * Math.pow(E, 1.15) + 0.12 * p, now);
    n.bedLp.to(800 + 5200 * Math.pow(E, 1.1) + 1300 * P, now);
    n.bedBp.to((620 + 900 * E) * (1 + 0.22 * wob(4, 0.43)) * (1 - 0.25 * F), now);
    n.rumble.to(2.6 * E * E, now);

    // the vessel: its resonance sinks and strengthens as it fills
    n.body1F.to(lerp(780, 300, F), now);
    n.body1G.to(lerp(1.5, 6.5, F), now);
    n.body2F.to(lerp(1650, 820, F), now);
    n.lowG.to(lerp(0, 4, F), now);

    this._bubbles(now, dt, P, E, F, high);
  }

  /** Individually placed foreground bubbles: what makes the texture feel alive and in sync with the picture. */
  _bubbles(now, dt, P, E, F, high) {
    const R = this._rnd;
    const rate = 11 * Math.pow(P, 0.8) + 15 * Math.pow(E, 0.8) + 3 * this._s.drain;
    if (rate < 0.2) { this._grainT = this._glugT = now; return; }
    const act = smooth(0, 0.14, P + E + 0.5 * this._s.drain); // a trickle is quiet, not just sparse
    if (this._grainT < now - 0.2) this._grainT = now;
    for (let guard = 0; this._grainT < now + dt && guard < 12; guard++) {
      const atPour = R() < P * 0.5 / (P * 0.5 + E + 1e-3);
      const big = clamp01(0.45 + 0.3 * F - 0.25 * high + (R() - 0.5) * 1.1);
      this._grain(Math.max(now, this._grainT) + R() * 0.02, big, act * (0.07 + 0.2 * R() * R()), atPour ? this._s.pourX : this._pickBand());
      this._grainT += -Math.log(1 - R() * 0.995) / rate;
    }
    if (now >= this._glugT) {
      // a "glug": a short run of growing pitch, air escaping upwards
      const x = R() < 0.4 * P ? this._s.pourX : this._pickBand();
      const count = 3 + Math.floor(R() * 4), g = act * (0.12 + 0.13 * R());
      let t = now + 0.01, big = 0.55 + 0.25 * R() + 0.2 * F;
      for (let i = 0; i < count; i++) {
        this._grain(t, big, g * (1 - 0.1 * i), x);
        t += 0.045 + 0.05 * R();
        big -= 0.04 + 0.06 * R();
      }
      this._glugT = now + (0.35 + 1.3 * R()) / (0.4 + Math.min(1, P * 0.7 + E));
    }
  }

  _pickBand() {
    const b = this._s.bands;
    let sum = 1e-6;
    for (let i = 0; i < 8; i++) sum += b[i];
    let r = this._rnd() * sum;
    for (let i = 0; i < 8; i++) { r -= b[i]; if (r <= 0) return (i + this._rnd()) / 8; }
    return this._rnd();
  }

  /** big: 0 tiny/high .. 1 large/low */
  _grain(t, big, vol, x) {
    const ends = this._grainEnds;
    if (ends.length >= 28) {
      for (let i = ends.length - 1; i >= 0; i--) if (ends[i] < t) ends.splice(i, 1);
      if (ends.length >= 28) return;
    }
    const n = this._n, G = n.buf.grains;
    const b = G[Math.max(0, Math.min(G.length - 1, Math.round((1 - clamp01(big)) * (G.length - 1))))];
    const rate = 0.9 + 0.2 * this._rnd();
    this._shot(b, t, vol * (0.55 + 0.6 * clamp01(big)), rate, n.bandPan[Math.min(7, Math.floor(clamp01(x) * 8))]);
    ends.push(t + b.duration / rate);
  }

  _shot(buffer, t, vol, rate, dst) {
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    g.gain.value = vol;
    src.connect(g).connect(dst);
    src.start(t);
    return src;
  }

  _pourOnset(now) {
    this._onsetT = now;
    const R = this._rnd, x = this._s.pourX;
    for (let i = 0; i < 13; i++) {
      const u = i / 12;
      this._grain(now + 0.01 + Math.pow(u, 0.75) * 0.75 + R() * 0.02, 0.35 + 0.35 * R() + 0.2 * u, 0.2 + 0.16 * R(), clamp01(x + (R() - 0.5) * 0.12));
    }
    this._noise(now, { f: [500, 1500, 500], q: 0.7, vol: 0.5, up: 0.12, len: 0.8, pan: [x * 1.5 - 0.75, x * 1.5 - 0.75] });
  }

  /** Swept band of noise: whooshes, splashes. */
  _noise(t, { f, q, vol, up, len, pan, rate = 1, buffer = this._n.buf.noise, type = 'bandpass' }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    src.buffer = buffer; src.loop = true; src.playbackRate.value = rate;
    flt.type = type; flt.Q.value = q;
    blockRate(flt.frequency, flt.gain, flt.Q);
    flt.frequency.setValueAtTime(f[0], t);
    flt.frequency.exponentialRampToValueAtTime(f[1], t + up);
    flt.frequency.exponentialRampToValueAtTime(f[2], t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(vol, t, up / 2.5);
    g.gain.setTargetAtTime(0, t + up, (len - up) / 4);
    p.pan.setValueAtTime(pan[0], t);
    p.pan.linearRampToValueAtTime(pan[1], t + len);
    src.connect(flt).connect(g).connect(p).connect(this._n.fx);
    src.start(t, this._rnd() * 4);
    src.stop(t + len + 0.3);
  }

  // --------------------------------------------------------------------------------------------------------- music

  get _root() { return ROOTS[this._rootIdx % ROOTS.length]; }

  _harmony(now, dt) {
    const S = this._s, n = this._n;
    if (this._state === 'idle' && now >= this._holdUntil && (S.pour > 0.05 || this._cells.length > 2)) {
      this._state = 'explore';
      this._keyFresh = false;
      this._exploreT0 = now;
      this._chordIdx = 0;
      this._chordT = now + CHORD_TIME;
      this._startChord(EXPLORE[0], 1.1, now);
      this._stepT = now + STEP * 8; // three opening notes first, then the cells take over
      this._note(now + 0.12, this._root + 24, 0.4, S.pourX, 1);
      this._note(now + 0.12 + STEP * 2, this._root + 31, 0.34, S.pourX, 1);
      this._note(now + 0.12 + STEP * 5, this._root + 38, 0.26, S.pourX, 1);
    } else if (now >= this._chordT) {
      if (this._state === 'explore') {
        this._chordIdx++;
        // after the first pass keep leaning between IV and V until the exit is found
        const i = this._chordIdx < EXPLORE.length ? this._chordIdx : 2 + (this._chordIdx % 4);
        this._startChord(EXPLORE[i], 2.2, now);
        this._chordT = now + CHORD_TIME;
      } else if (this._state === 'resolved') {
        this._startChord(RELAX[this._chordIdx++ % 2], 3.5, now);
        this._chordT = now + 10.5;
      }
    }

    let level = 0.3, cutoff = 260, airy = 0, target = 0;
    if (this._state === 'explore') {
      target = 0.5 * smooth(0, 0.7, S.fill) + 0.5 * smooth(0, 32, now - this._exploreT0);
      level = lerp(0.62, 1, this._tension);
      cutoff = lerp(360, 1500, this._tension);
      airy = 0.1 + 0.9 * this._tension;
    } else if (this._state === 'resolved') {
      target = 0.35;
      level = 0.72 + 0.5 * this._bloom;
      cutoff = 760 + 2000 * this._bloom;
      airy = 0.35 + 0.65 * this._bloom;
    }
    this._bloom *= Math.exp(-dt / 2.6);
    this._tension += (target - this._tension) * (1 - Math.exp(-dt / 1.2));
    n.pad.to(level, now, this._bloom > 0.6 ? 0.35 : 0.8);
    n.padLp.to(cutoff, now, this._bloom > 0.6 ? 0.45 : 0.9);
    n.air.to(airy, now);
  }

  _startChord(spec, attack, now) {
    this._chord = spec;
    if (!this._live()) return;
    const ctx = this.ctx, n = this._n;
    this._releaseChord(now, Math.max(0.5, attack * 0.55));
    const envs = [0, 1].map((i) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(n.padSides[i]); return g; });
    const airEnvs = [0, 1].map((i) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(n.airSides[i]); return g; });
    for (const g of [...envs, ...airEnvs]) {
      g.gain.setValueAtTime(0, now);
      g.gain.setTargetAtTime(1, now, attack / 2);
    }
    const oscs = [];
    const osc = (freq, vol, dst, wave) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      if (wave) o.setPeriodicWave(wave);
      o.frequency.value = freq;
      o.detune.value = (this._rnd() - 0.5) * 3;
      g.gain.value = vol;
      o.connect(g).connect(dst);
      o.start(now);
      oscs.push(o);
      return o;
    };
    spec.v.forEach((iv, i) => {
      const f = mtof(this._root + iv);
      const vol = 0.052 * Math.pow(146 / Math.max(70, f), 0.35) * (f < 60 ? 0.7 : 1);
      osc(f, vol, envs[0], n.wave).detune.value = -4 - i * 0.3;
      osc(f, vol, envs[1], n.wave).detune.value = 4 + i * 0.3;
      if (iv >= 12) osc(f * 2, 0.0085, airEnvs[i % 2], null);
    });
    this._playing = { envs: [...envs, ...airEnvs], oscs };
  }

  _releaseChord(now, tau) {
    const c = this._playing;
    if (!c) return;
    this._playing = null;
    for (const g of c.envs) {
      if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(now);
      g.gain.setTargetAtTime(0, now, tau);
    }
    for (const o of c.oscs) o.stop(now + tau * 7);
  }

  /** Struck note. kind 0 marimba in water, 1 glass. */
  _note(t, midi, vel, x, kind) {
    const ends = this._noteEnds;
    for (let i = ends.length - 1; i >= 0; i--) if (ends[i] < t) ends.splice(i, 1);
    if (ends.length >= 22) return;
    const bank = this._n.buf.tones[kind];
    const e = bank[Math.max(0, Math.min(bank.length - 1, Math.round((midi - 44) / 8)))];
    const rate = Math.pow(2, (midi - e.m) / 12);
    // equal loudness-ish: lows need more, highs stay gentle
    const vol = 0.2 * vel * Math.pow(392 / mtof(midi), 0.28);
    this._shot(e.b, t, vol, rate, this._n.notePan[Math.min(7, Math.floor(clamp01(x) * 8))]);
    ends.push(t + (e.b.duration / rate) * 0.55);
  }

  cell(x, y, n) {
    const q = this._cells;
    if (!this._live() || this.ctx.currentTime < this._holdUntil) return;
    if (q.length >= 64) q.shift();
    q.push({ x: clamp01(x), y: clamp01(y), t: this.ctx.currentTime });
  }

  /** Turns irregular bursts of cells into a flowing line: at most one or two notes per grid step. */
  _sequence(now) {
    if (this._stepT < now - STEP) this._stepT = now + 0.01;
    while (this._stepT < now + 0.07) {
      const t = this._stepT + (this._rnd() - 0.5) * 0.012;
      this._playStep(Math.max(now, t), now);
      this._stepT += STEP * (this._step & 1 ? 0.94 : 1.06); // slight swing
      this._step++;
    }
  }

  _playStep(t, now) {
    const q = this._cells, R = this._rnd;
    while (q.length && now - q[0].t > 0.55) q.shift();
    if (!q.length) return;
    const st = this._step & 7, phrase = this._step & 31;
    const busy = clamp01(q.length / 10);
    const calm = this._state === 'resolved';
    let chance = lerp(0.72, 0.95, busy) * (st & 1 ? 0.8 : 1);
    if (phrase >= 28) chance *= 0.45; // breathe at the end of each phrase
    if (calm) chance *= 0.45;
    if (R() > chance) return;

    const scale = (this._chord || HOLLOW).s, N = 12;
    const degOf = (c) => (1 - c.y) * (N - 3) + (c.x - 0.5) * 4 + 1.5;
    // the line wanders, but always orbits the height where the water actually is
    let mean = 0;
    for (const c of q) mean += degOf(c) / q.length;
    const off = this._lastDeg - mean;
    if (R() < 0.12 || Math.abs(off) > 2.6) this._dir = off > 0 ? -1 : 1;
    const want = this._lastDeg + this._dir * (1 + (R() < 0.3 ? 1 : 0));
    const pick = (avoid) => {
      let best = -1, bestCost = 1e9;
      for (let i = 0; i < q.length; i++) {
        const d = degOf(q[i]);
        const cost = avoid == null ? Math.abs(d - want) + R() * 1.5 : -Math.min(6, Math.abs(d - avoid)) + R();
        if (cost < bestCost) { bestCost = cost; best = i; }
      }
      return q.splice(best, 1)[0];
    };
    const play = (c, vel, deg, low) => {
      const d = Math.max(0, Math.min(N, deg));
      const midi = this._root + 24 + 12 * Math.floor(d / 5) + scale[d % 5];
      const glass = R() < 0.25 + 0.35 * this._tension;
      this._note(t, midi, vel * (glass ? 0.8 : 1), c.x, glass ? 1 : 0);
      if (low) this._note(t, midi - 12, vel * 0.55, c.x, 0); // warmth as it builds
    };

    const c = pick(null);
    // follow the real height, but bend it by up to two steps towards the melodic line
    let deg = Math.round(degOf(c));
    deg += Math.max(-2, Math.min(2, Math.round(want) - deg));
    if (deg === this._lastDeg) deg += this._dir;
    const vel = (0.34 + 0.3 * this._tension + 0.12 * busy) * ACCENT[st] * (0.82 + 0.36 * R()) * (calm ? 0.65 : 1);
    play(c, vel, deg, st === 0 && this._tension > 0.35 && !calm);
    this._lastDeg = deg;
    if (q.length > 8 && (st === 0 || st === 4) && !calm) {
      const c2 = pick(deg);
      let d2 = Math.round(degOf(c2));
      if (Math.abs(d2 - deg) < 2) d2 = deg + (deg > 6 ? -3 : 3);
      play(c2, vel * 0.6, d2, false);
    }
    if (q.length > 14) q.splice(0, q.length - 14);
  }

  // ------------------------------------------------------------------------------------------------------ gestures

  solved(x) {
    x = x == null ? 0.5 : clamp01(x);
    this._state = 'resolved';
    this._keyFresh = false;
    this._chordIdx = 0;
    this._bloom = 1;
    this._cells.length = 0;
    this._chord = SOLVED;
    if (!this._live()) { this._chordT = 0; return; }
    const now = this.ctx.currentTime, R = this._rnd, n = this._n, root = this._root;
    this._chordT = now + 10;
    this._startChord(SOLVED, 0.9, now);
    // let the chord bloom through the water
    n.duck.gain.cancelScheduledValues(now);
    n.duck.gain.setTargetAtTime(0.6, now, 0.25);
    n.duck.gain.setTargetAtTime(1, now + 3.2, 1.6);
    // soft low bell, then a rising glass arpeggio opening outwards from the exit
    this._note(now + 0.01, root + 12, 1, 0.5, 0);
    this._note(now + 0.01, root + 19, 0.6, 0.45, 1);
    const run = [24, 26, 28, 31, 35, 36, 38, 40, 43, 47, 48, 50];
    let t = now + 0.1;
    run.forEach((iv, i) => {
      const u = i / (run.length - 1);
      const side = i & 1 ? 1 : -1;
      this._note(t, root + iv, (0.62 + 0.3 * Math.sin(Math.PI * u)) * (1 - 0.25 * u), x + side * 0.45 * u + (0.5 - x) * u, 1);
      t += 0.098 + 0.03 * u * u + R() * 0.008;
    });
    // afterglow
    [43, 40, 47, 38, 43, 36].forEach((iv, i) => {
      t += 0.27 + 0.09 * i;
      this._note(t, root + iv, 0.42 * Math.pow(0.84, i), 0.2 + 0.6 * R(), 1);
    });
    this._stepT = now + 1.6;
  }

  _nextKey() {
    if (!this._keyFresh) this._rootIdx++;
    this._keyFresh = true;
    this._state = 'idle';
    this._chordIdx = 0;
    this._chordT = Infinity;
    this._tension = 0;
    this._bloom = 0;
    this._cells.length = 0;
    this._lastDeg = 10;
    this._dir = -1;
    this._chord = null;
  }

  wallsDown() {
    const live = this._live();
    this._nextKey();
    if (!live) return;
    const ctx = this.ctx, now = ctx.currentTime, n = this._n, R = this._rnd;
    this._holdUntil = now + 9; // even if water keeps pouring; wallsUp() shortens this
    this._releaseChord(now, 0.55);
    n.duck.gain.cancelScheduledValues(now);
    n.duck.gain.setTargetAtTime(1, now, 0.2);
    // the walls let go
    this._shot(n.buf.slide, now, 0.22, 1.5, n.fx);
    // the body of the wave: two broad sweeps moving against each other
    this._noise(now, { f: [110, 560, 130], q: 0.6, vol: 2.3, up: 0.6, len: 3.6, pan: [-0.5, 0.35] });
    this._noise(now + 0.12, { f: [160, 950, 170], q: 0.8, vol: 1.2, up: 0.75, len: 3.2, pan: [0.6, -0.5] });
    // sub drop
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(82, now);
    o.frequency.exponentialRampToValueAtTime(38, now + 1.1);
    g.gain.setValueAtTime(0, now);
    g.gain.setTargetAtTime(0.17, now, 0.12);
    g.gain.setTargetAtTime(0, now + 0.5, 0.45);
    o.connect(g).connect(n.fx);
    o.start(now);
    o.stop(now + 3.2);
    // slosh: the wave runs to one side and comes back, slower and softer each time
    [[0.5, -0.7, 0.8], [1.75, 0.7, 0.62], [3.2, -0.5, 0.4], [4.9, 0.4, 0.22]].forEach(([dt, p, v]) => {
      this._noise(now + dt, { buffer: n.buf.rush, type: 'lowpass', rate: 0.6, f: [300, 1500, 320], q: 0.5, vol: 1.2 * v, up: 0.55, len: 1.9, pan: [-p * 0.4, p] });
      this._noise(now + dt, { buffer: n.buf.gurgle, type: 'lowpass', rate: 0.8, f: [500, 1200, 400], q: 0.4, vol: 1.1 * v, up: 0.4, len: 2.2, pan: [p * 0.3, p * 0.8] });
    });
    for (let i = 0; i < 18; i++) this._grain(now + 0.25 + R() * 2.2, 0.6 + 0.4 * R(), 0.16 + 0.14 * R(), R());
  }

  wallsUp() {
    const live = this._live();
    this._nextKey();
    if (!live) return;
    const ctx = this.ctx, now = ctx.currentTime, n = this._n;
    this._holdUntil = now + 1.5;
    this._releaseChord(now, 0.8);
    this._shot(n.buf.slide, now, 0.34, 0.92, n.fx);
    this._noise(now, { f: [90, 240, 100], q: 0.8, vol: 0.6, up: 0.9, len: 2.3, pan: [-0.2, 0.2] });
    this._startChord(HOLLOW, 2.2, now + 0.01);
  }

  click(x) {
    if (!this._live()) return;
    const now = this.ctx.currentTime;
    if (now - this._lastClick < 0.035) return;
    this._lastClick = now;
    const p = this.ctx.createStereoPanner();
    p.pan.value = x == null ? 0 : (clamp01(x) * 2 - 1) * 0.7;
    p.connect(this._n.fx);
    this._shot(this._n.buf.tick, now, 0.15 + 0.04 * this._rnd(), 0.92 + 0.18 * this._rnd(), p);
  }
}

/** Transparent up to about -4 dBFS, then rounds off; can never exceed -1.2 dBFS. Input is pre-scaled by 0.5. */
function ceilingCurve() {
  const N = 4097, c = new Float32Array(N), knee = 0.62, top = 0.87;
  for (let i = 0; i < N; i++) {
    const x = ((i / (N - 1)) * 2 - 1) * 2, a = Math.abs(x);
    const y = a <= knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee));
    c[i] = Math.sign(x) * y;
  }
  return c;
}
