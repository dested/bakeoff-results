/* ============================================================================
 * Stars - generative ambient audio engine (ES module, no dependencies/assets).
 *
 * Everything is synthesized live with the Web Audio API:
 *   - slow detuned pad chords (D lydian by default, drifting key, darker modes
 *     as tension rises), a faint sub drone, airy filtered-noise "space wind"
 *   - sparse glassy FM bells / plucks through a long, dark, generated-IR reverb
 *     and a filtered ping-pong feedback delay
 *   - battle layer: filters open, a soft low pulse swells in, and a granular
 *     crackle/shimmer of tiny ticks (one per few kills) is panned to the fight
 *   - discrete one-shots for game events, rate- and voice-limited
 *   - master: DC-block -> dark tone filter -> compressor -> soft safety
 *     ceiling (-3.7 dBFS) -> volume; nothing can clip.
 *
 * Public API: SwarmAudio { start, running, setVolume, setMuted, setScene,
 *                          update, event, dispose }
 *   new SwarmAudio({ ctx?, volume?, film?, seed? })  (seed = optional deterministic RNG seed for tests;
 *   an OfflineAudioContext passed as ctx is treated as always "running"; frames are fed with ctx.suspend()).
 * SwarmAudio.LEVELS is the mix table (mutate before start() to rebalance).
 * CPU: ~25 oscillators + 1 mono 4 s convolver + ~120 small nodes; one-shots are short-lived nodes (max 24 voices).
 * ========================================================================== */

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bump = (x, c, w) => Math.max(0, 1 - Math.abs(x - c) / w);

/** Small fast PRNG (seeded from Math.random unless opts.seed is given). */
function mulberry32(a) {
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- musical material -------------------------------------------------------
const MODES = {
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
};
const PENT = new Set([0, 1, 2, 4, 5]); // scale degrees that are always safe for bells
const ROOT_W = [4, 1.1, 1.6, 0.9, 2.6, 2.0, 0.6]; // chord-root weights by degree
const VOICINGS = [ // scale-index offsets from the chord root (first = bass)
  [-7, 0, 4, 8], [-7, 0, 4, 9], [-7, 0, 4, 6, 9], [-7, 0, 4, 7, 8], [-7, 0, 2, 4, 8],
];
// Each colour (owner 0..5) owns a scale degree and a bell timbre: six players = a six-voice chord.
const OWNER_DEG = [0, 4, 2, 8, 5, 6];
const TIMBRE = [
  { r: 3.5, i: 1.0, p: 2.76 }, { r: 2.0, i: 0.7, p: 4.1 }, { r: 1.0, i: 1.5, p: 3.0 },
  { r: 5.19, i: 0.6, p: 2.0 }, { r: 3.0, i: 0.9, p: 5.4 }, { r: 1.41, i: 0.8, p: 2.4 },
];
const GLASS = TIMBRE[0];

const SCENES = {
  menu: { pad: 0.95, bellGap: 2.2, battle: 0, width: 0.8, rev: 1.0 },
  game: { pad: 1.0, bellGap: 1.0, battle: 1, width: 1.0, rev: 1.0 },
  film: { pad: 1.05, bellGap: 0.8, battle: 1, width: 1.4, rev: 1.25 },
};

// Level table (linear gain of each voice before the master chain); tuned by measurement.
const LV = {
  pad: 0.125, drone: 0.013, air: 0.06, pulse: 0.06, grain: 0.14, ping: 0.06, bell: 0.075,
  capture: 0.06, launch: 0.065, lost: 0.05, levelup: 0.036, elim: 0.065, end: 0.055, ui: 0.09, trim: 1.06,
};
const MAX_VOICES = 24;
const GRAIN_MAX = 55; // crackle ticks per second at most

export class SwarmAudio {
  constructor(opts = {}) {
    opts = opts || {};
    this.ctx = opts.ctx || null;
    this._ownCtx = !opts.ctx;
    this._vol = clamp(opts.volume == null ? 0.8 : +opts.volume);
    this._muted = false;
    this._scene = opts.film ? 'film' : 'game';
    this._seed = opts.seed != null ? opts.seed >>> 0 : (Math.random() * 4294967296) >>> 0;
    this._rnd = mulberry32(this._seed);
    this._built = false;
    this._warned = 0;
    this._resetState();
  }

  /** true when the context is actually producing sound (offline contexts always count as running). */
  get running() {
    const c = this.ctx;
    return !!c && (this._offline || c.state === 'running');
  }

  // ---------------------------------------------------------------- lifecycle
  start() {
    if (typeof window === 'undefined' && !this.ctx) return Promise.resolve(false);
    try {
      if (!this._built) this._build();
    } catch (e) {
      this._warn(e);
      return Promise.resolve(false);
    }
    if (!this.ctx) return Promise.resolve(false);
    if (!this._offline) this._armResume();
    return this._tryResume().then(() => this.running, () => this.running);
  }

  dispose() {
    this._disarmResume();
    if (this._timer) clearInterval(this._timer);
    this._timer = 0;
    const c = this.ctx;
    if (c && this._onState) { try { c.removeEventListener('statechange', this._onState); } catch (e) { /* */ } }
    for (const s of this._src) { try { s.stop(); } catch (e) { /* */ } }
    for (const v of this.voices) for (const s of v.nodes) { try { s.stop(); } catch (e) { /* */ } }
    if (this.chord) for (const s of this.chord.nodes) { try { s.stop(); } catch (e) { /* */ } }
    for (const k in this.n) { try { if (this.n[k].disconnect) this.n[k].disconnect(); } catch (e) { /* */ } }
    this.n = {};
    this._built = false;
    if (c && this._ownCtx) { try { c.close(); } catch (e) { /* */ } this.ctx = null; }
    this._resetState();
  }

  setVolume(v) {
    this._vol = clamp(+v || 0);
    this._applyMaster(0.06);
  }

  setMuted(b) {
    this._muted = !!b;
    this._applyMaster(0.15);
  }

  setScene(name) {
    if (!SCENES[name]) return;
    this._scene = name;
    if (this._built) this._applyScene();
  }

  // -------------------------------------------------------------- state feed
  /** Called every frame; cheap scalar smoothing here, AudioParams are touched at ~20 Hz inside _tick(). */
  update(s) {
    if (!this._built || !s) return;
    try {
      const S = this.S;
      const dt = clamp(+s.dt || 1 / 60, 0.001, 0.25);
      const kr = Math.max(0, +s.killRate || 0);
      S.kr += (kr - S.kr) * (1 - Math.exp(-dt / (kr > S.kr ? 0.5 : 2.5)));
      S.tens += (clamp(+s.tension || 0) - S.tens) * (1 - Math.exp(-dt / 1.5));
      S.units += (Math.max(0, +s.units || 0) - S.units) * (1 - Math.exp(-dt / 1.0));
      if (kr > 1) S.bx += (clamp(+s.battleX || 0, -1, 1) - S.bx) * (1 - Math.exp(-dt / 0.3));
      S.sides = +s.sides || S.sides;
      S.alive = s.alive == null ? S.alive : +s.alive;
      S.mine = s.mine;
      this._lastUpd = this.ctx.currentTime;
      this._tick();
    } catch (e) { this._warn(e); }
  }

  // ------------------------------------------------------------- one-shots
  event(name, d) {
    if (!this._built || !this.running) return;
    d = d || {};
    try { this._event(name, d); } catch (e) { this._warn(e); }
  }

  _event(name, d) {
    const N = this.n, sc = SCENES[this._scene];
    const pan = clamp((+d.x || 0) * sc.width, -1, 1);
    const owner = clamp((d.owner | 0) || 0, 0, 5);
    const lev = clamp((d.level | 0) || 1, 1, 4);
    switch (name) {
      case 'launch': {
        const n = clamp(+d.n || 20, 1, 400);
        const t = this._slot('launch', 0.08, 0.25); if (t < 0) break;
        const ln = Math.log(n) / Math.log(400); // 0..1 (log scale)
        const lvl = LV.launch * (0.45 + 0.75 * ln);
        const dur = 0.45 + 0.5 * ln;
        if (!this._admit(lvl, dur)) break;
        this._noise(t, { dur, f0: 260 - 90 * ln, f1: 1500 - 600 * ln, q: 1.3, att: dur * 0.5, level: lvl * 1.1, pan, dest: N.sfx });
        const idx = [21, 18, 16, 14, 11, 9, 7][Math.round((1 - ln) * 6)]; // bigger swarm = lower pluck
        this._tone(t + 0.02, this._f(idx) * 0.97, { // airy pluck gliding up into its pitch
          f2: this._f(idx), type: 'triangle', level: lvl * 0.6, att: 0.006, tau: 0.16 + 0.1 * ln, cut: 1400, pan, dest: N.sfx });
        break;
      }
      case 'capture': {
        const t = this._slot('capture', 0.15, 0.9); if (t < 0) break;
        const mine = !!d.mine;
        const idx = OWNER_DEG[owner] + [14, 7, 7, 0][lev - 1];
        const dur = (1.7 + 0.95 * lev) * (mine ? 1.3 : 1);
        const lvl = LV.capture * (0.85 + 0.1 * lev) * (mine ? 1.2 : 1);
        if (!this._admit(lvl, dur)) break;
        const tb = TIMBRE[owner];
        this._bell(t, this._f(idx), { level: lvl, dur, pan, tb, bright: mine ? 1.4 : 1, dest: N.sfx });
        if (lev >= 3) this._bell(t + 0.03, this._f(idx - 7), { level: lvl * 0.4, dur: dur * 1.2, pan, tb, bright: 0.6, dest: N.sfx });
        if (mine) this._bell(t + 0.1, this._f(idx + 4), { level: lvl * 0.35, dur: dur * 0.8, pan, tb: GLASS, bright: 1, dest: N.sfx });
        break;
      }
      case 'lost': {
        const t = this._slot('lost', 0.3, 0.8); if (t < 0) break;
        const f1 = this._f(OWNER_DEG[owner] + 7), lvl = LV.lost;
        if (!this._admit(lvl, 2)) break;
        this._tone(t, f1, { type: 'triangle', level: lvl, att: 0.015, tau: 0.5, cut: 1300, pan, dest: N.sfx });
        this._tone(t + 0.3, f1 * Math.pow(2, -3 / 12), { type: 'sine', level: lvl * 0.9, att: 0.02, tau: 0.75, cut: 900, pan, dest: N.sfx });
        break;
      }
      case 'levelup': {
        const t = this._slot('levelup', 0.3, 0.7); if (t < 0) break;
        const base = OWNER_DEG[owner] + (lev >= 3 ? 7 : 14);
        const lvl = LV.levelup * (1 + 0.08 * lev);
        if (!this._admit(lvl, 1.6)) break;
        [0, 2, 4].forEach((o, i) => this._bell(t + i * 0.09, this._f(base + o), { level: lvl * (0.8 + 0.2 * i), dur: 1.5, pan, tb: GLASS, bright: 1.2, dest: N.sfx }));
        break;
      }
      case 'eliminated': {
        const t = this._slot('elim', 1.2, 1.0); if (t < 0) break;
        if (!this._admit(LV.elim, 6)) break;
        const root = this.key.tonic - 12; // D2-ish
        this._tone(t, mtof(root), { type: 'sine', level: LV.elim, att: 0.9, tau: 1.5, cut: 500, pan, dest: N.sfx, dur: 6 });
        this._tone(t, mtof(root + 7), { type: 'triangle', level: LV.elim * 0.35, att: 1.1, tau: 1.3, cut: 450, pan, dest: N.sfx, dur: 5 });
        this._noise(t, { dur: 4.5, f0: 120, f1: 520, q: 0.8, att: 1.8, level: LV.elim * 0.5, pan, dest: N.sfx });
        // resolving tone: leading tone -> tonic
        this._tone(t + 1.5, this._f(6), { type: 'sine', level: LV.elim * 0.22, att: 0.25, tau: 0.5, cut: 1500, pan, dest: N.sfx });
        this._tone(t + 2.3, this._f(7), { type: 'sine', level: LV.elim * 0.3, att: 0.35, tau: 1.2, cut: 1500, pan, dest: N.sfx });
        break;
      }
      case 'win': this._finale(true); break;
      case 'lose': this._finale(false); break;
      case 'start': {
        const t = this._slot('start', 2.0, 0.5); if (t < 0) break;
        this._endUntil = 0; this._endMode = null;
        this._noise(t, { dur: 3.2, f0: 160, f1: 1300, q: 0.7, att: 1.6, level: LV.launch * 1.6, pan: 0, dest: N.sfx });
        this._bell(t + 0.8, this._f(11), { level: LV.capture * 0.7, dur: 4.5, pan: -0.2, tb: TIMBRE[1], bright: 0.9, dest: N.sfx });
        this._bell(t + 1.5, this._f(14), { level: LV.capture * 0.6, dur: 5, pan: 0.2, tb: GLASS, bright: 0.9, dest: N.sfx });
        break;
      }
      case 'ui': {
        const kind = d.kind, u = N.ui, L = LV.ui;
        const t = this._slot('ui', 0.025, 0.1); if (t < 0) break;
        if (kind === 'select') this._bell(t, this._f(21), { level: L * 0.5, dur: 0.22, tb: GLASS, bright: 0.6, dest: u });
        else if (kind === 'send') {
          this._bell(t, this._f(16), { level: L * 0.55, dur: 0.4, tb: GLASS, bright: 0.7, dest: u });
          this._bell(t + 0.075, this._f(18), { level: L * 0.6, dur: 0.55, tb: GLASS, bright: 0.7, dest: u });
        } else if (kind === 'error') {
          this._tone(t, 125, { f2: 78, gt: 0.12, type: 'sine', level: L * 0.55, att: 0.004, tau: 0.05, cut: 400, dest: u });
          this._noise(t, { dur: 0.08, f0: 300, f1: 200, q: 1, att: 0.004, level: L * 0.6, dest: u });
        } else if (kind === 'fraction') {
          const st = clamp((d.step | 0) || 0, 0, 3);
          this._bell(t, this._f([14, 16, 18, 21][st]), { level: L * 0.5, dur: 0.14, tb: TIMBRE[1], bright: 0.5, dest: u });
        }
        break;
      }
      default: break;
    }
  }

  // ===================================================================== build
  _resetState() {
    this.n = {};
    this._src = [];               // long-lived sources (stopped at dispose)
    this.voices = [];             // active one-shot voices {out,nodes,end,level}
    this.chord = null;
    this.key = { tonic: 50, mode: 'lydian', scale: MODES.lydian };
    this.S = { kr: 0, tens: 0, units: 0, bx: 0, sides: 2, alive: 2, mine: true };
    this._slots = {};
    this._lastTick = -1; this._lastUpd = 0;
    this._nextChord = 0; this._nextBell = 0; this._nextGrain = 0; this._nextPing = 0; this._nextPulse = 0; this._nextKey = 0;
    this._beat = 0; this._lastIdx = 12; this._rootHz = 36.7;
    this._endUntil = 0; this._endMode = null;
    this._fadedIn = false;
    this._timer = 0; this._retry = 0;
    this._listeners = null;
  }

  _warn(e) {
    if (this._warned++ < 3 && typeof console !== 'undefined') console.warn('[SwarmAudio]', e);
  }

  _build() {
    let c = this.ctx;
    if (!c) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) throw new Error('Web Audio unavailable');
      try { c = new AC({ latencyHint: 'playback' }); } catch (e) { c = new AC(); }
      this.ctx = c;
      this._ownCtx = true;
    }
    this._offline = typeof c.startRendering === 'function';
    this._resetState();
    const sr = c.sampleRate, N = this.n;
    const G = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    const F = (type, f, q = 0.7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const O = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; this._src.push(o); return o; };
    const lfo = (f, depth, param, ph = 0) => { // free-running modulation of an AudioParam
      const o = O('sine', f), g = G(depth);
      o.connect(g); g.connect(param); o.start(c.currentTime + ph); return o;
    };

    // ---- master chain: mix -> hp -> tone lp -> trim -> fade -> comp -> ceiling -> volume -> out
    N.mix = G(1);
    N.hp = F('highpass', 34, 0.6);
    N.tone = F('lowpass', 6000, 0.5);
    N.trim = G(LV.trim);
    N.fade = G(0);
    N.comp = c.createDynamicsCompressor();
    N.comp.threshold.value = -16; N.comp.knee.value = 12; N.comp.ratio.value = 10;
    N.comp.attack.value = 0.005; N.comp.release.value = 0.25;
    N.ceil = c.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) { // linear to 0.45, soft-saturating towards 0.65 (-3.7 dBFS)
      const x = (i / 1024) - 1, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.45 ? a : 0.45 + 0.2 * Math.tanh((a - 0.45) / 0.2));
    }
    N.ceil.curve = curve; N.ceil.oversample = '2x';
    N.master = G(0);
    N.mix.connect(N.hp); N.hp.connect(N.tone); N.tone.connect(N.trim); N.trim.connect(N.fade);
    N.fade.connect(N.comp); N.comp.connect(N.ceil); N.ceil.connect(N.master); N.master.connect(c.destination);
    N.master.gain.value = this._masterTarget();

    // ---- reverb (generated dark IR) and ping-pong feedback delay
    // (a mono convolver is half the CPU of a stereo one; stereo width comes from allpass decorrelation)
    N.revIn = G(1);
    const revHP = F('highpass', 170, 0.6);
    N.conv = c.createConvolver(); N.conv.channelCount = 1; N.conv.channelCountMode = 'explicit'; // mono convolution = half the CPU
    N.conv.buffer = this._makeIR(sr, 4.0);
    N.revOut = G(0.85);
    const revMerge = c.createChannelMerger(2);
    N.revIn.connect(revHP); revHP.connect(N.conv);
    [[240, 1700], [410, 2900]].forEach(([f1, f2], i) => {
      const a1 = F('allpass', f1, 0.7), a2 = F('allpass', f2, 0.9);
      N.conv.connect(a1); a1.connect(a2); a2.connect(revMerge, 0, i);
    });
    revMerge.connect(N.revOut); N.revOut.connect(N.mix);

    N.dlyIn = G(1);
    const dL = c.createDelay(2), dR = c.createDelay(2);
    dL.delayTime.value = 0.43; dR.delayTime.value = 0.61;
    const lpL = F('lowpass', 2300, 0.5), lpR = F('lowpass', 1900, 0.5), hpD = F('highpass', 220, 0.5);
    const fbL = G(0.56), fbR = G(0.56);
    N.dlyIn.connect(hpD); hpD.connect(dL);
    dL.connect(lpL); lpL.connect(fbL); fbL.connect(dR);
    dR.connect(lpR); lpR.connect(fbR); fbR.connect(dL);
    N.dlyOut = G(0.5);
    const pL = c.createStereoPanner(), pR = c.createStereoPanner(); pL.pan.value = -0.65; pR.pan.value = 0.65;
    lpL.connect(pL); lpR.connect(pR); pL.connect(N.dlyOut); pR.connect(N.dlyOut);
    N.dlyOut.connect(N.mix); N.dlyOut.connect(N.revIn);

    // ---- sub-buses for one-shots: sfx (wet, bells/whooshes), ui (nearly dry), grains
    const bus = (rev, dly) => {
      const b = G(1);
      b.connect(N.mix); // dry path straight into the mix
      const r = G(rev); b.connect(r); r.connect(N.revIn);
      if (dly) { const d = G(dly); b.connect(d); d.connect(N.dlyIn); }
      return b;
    };
    N.sfx = bus(0.6, 0.22); N.ui = bus(0.16, 0); N.grainBus = bus(0.34, 0.06);
    N.grainLevel = G(0); N.grainLevel.connect(N.grainBus); // crackle level follows the battle
    N.pingLevel = G(0); N.pingLevel.connect(N.sfx);

    // ---- pads: two filtered mono layers merged to stereo, with a width crossfeed
    N.padL = G(1); N.padR = G(1);
    N.fL = F('lowpass', 500, 0.5); N.fR = F('lowpass', 520, 0.5);
    N.padL.connect(N.fL); N.padR.connect(N.fR);
    const merge = c.createChannelMerger(2);
    N.xLL = G(1); N.xLR = G(0); N.xRR = G(1); N.xRL = G(0);
    N.fL.connect(N.xLL); N.fL.connect(N.xLR); N.fR.connect(N.xRR); N.fR.connect(N.xRL);
    N.xLL.connect(merge, 0, 0); N.xRL.connect(merge, 0, 0); N.xRR.connect(merge, 0, 1); N.xLR.connect(merge, 0, 1);
    N.padBus = G(0); N.padBreath = G(1);
    merge.connect(N.padBus); N.padBus.connect(N.padBreath); N.padBreath.connect(N.mix);
    const padRev = G(0.55); N.padBus.connect(padRev); padRev.connect(N.revIn);
    lfo(0.043, 110, N.fL.frequency); lfo(0.061, 110, N.fR.frequency, 0.7);
    lfo(0.037, 0.14, N.padBreath.gain); // gentle breathing (relative, +-14 %)
    const re = new Float32Array(26), im = new Float32Array(26);
    for (let h = 1; h < 26; h++) im[h] = 1 / Math.pow(h, 1.6) * (h % 2 ? 1 : 0.7);
    this._padWave = c.createPeriodicWave(re, im);

    // ---- sub drone (follows the chord root)
    N.d1 = O('sine', 36.7); N.d2 = O('sine', 73.4);
    N.droneBus = G(0); const d2g = G(0.4);
    const droneTrem = G(1);
    N.d1.connect(N.droneBus); N.d2.connect(d2g); d2g.connect(N.droneBus); N.droneBus.connect(droneTrem); droneTrem.connect(N.mix);
    N.d1.start(); N.d2.start();
    lfo(0.05, 0.2, droneTrem.gain);

    // ---- space wind: two looped, seamless pink-noise layers, slowly swept
    N.airBus = G(0);
    const airMerge = c.createChannelMerger(2);
    N.airBP = []; const air = [];
    for (let i = 0; i < 2; i++) {
      const src = c.createBufferSource(); src.buffer = air[i] = this._noiseBuf(sr, 6.5, i); src.loop = true;
      const bp = F('bandpass', 900, 0.55), lp = F('lowpass', 3000, 0.4), amp = G(0.7);
      src.connect(bp); bp.connect(lp); lp.connect(amp); amp.connect(airMerge, 0, i);
      const hi = F('bandpass', 4200, 0.7), hiG = G(0.07); // faint high "sparkle" of the wind
      src.connect(hi); hi.connect(hiG); hiG.connect(amp);
      lfo(0.031 + 0.012 * i, 380, bp.frequency, i); lfo(0.057 - 0.01 * i, 0.4, amp.gain, 2 * i); lfo(0.023 + 0.007 * i, 1200, hi.frequency, i);
      src.start(0, i * 3.7); this._src.push(src); N.airBP.push(bp);
    }
    airMerge.connect(N.airBus); N.airBus.connect(N.mix);
    const airRev = G(0.5); N.airBus.connect(airRev); airRev.connect(N.revIn);
    N.noiseBuf = air[0]; // also feeds the one-shot whooshes

    // ---- low battle pulse (scheduled soft swells) through a lowpass
    N.pulseBus = G(1); const pLP = F('lowpass', 260, 0.5);
    N.pulseBus.connect(pLP); pLP.connect(N.mix);
    const pulseRev = G(0.25); pLP.connect(pulseRev); pulseRev.connect(N.revIn);

    // ---- pre-rendered crackle ticks: tiny damped resonances at 1.4-5 kHz
    this._ticks = [];
    for (let k = 0; k < 10; k++) {
      const len = Math.floor(sr * 0.04), b = c.createBuffer(1, len, sr), d = b.getChannelData(0);
      const f = 1400 * Math.pow(3.6, k / 9), tau = 0.0016 + 0.0035 * ((k * 7) % 10) / 9, ph = k * 1.7;
      for (let i = 0; i < len; i++) {
        const tt = i / sr;
        d[i] = Math.sin(TAU * f * tt + ph) * Math.exp(-tt / tau) * Math.min(1, tt / 0.0004);
      }
      this._ticks.push(b);
    }

    this._applyScene(true);
    // initial musical state
    const now = c.currentTime;
    this._newChord(now, true);
    this._nextBell = now + 3.2; this._nextKey = now + 260 + this._rnd() * 160;
    this._nextGrain = now; this._nextPulse = now;

    this._built = true;
    this._onState = () => this._stateChanged();
    try { c.addEventListener('statechange', this._onState); } catch (e) { /* */ }
    this._stateChanged();
    if (!this._offline) this._timer = setInterval(() => this._tick(), 90);
  }

  // Dark generated impulse response: decaying noise whose cutoff falls with time, 25 ms pre-delay.
  _makeIR(sr, secs) {
    const n = Math.floor(sr * secs), buf = this.ctx.createBuffer(1, n, sr), pre = Math.floor(sr * 0.025);
    const rnd = mulberry32(this._seed ^ 0x9e3779b9), fadeN = Math.floor(sr * 1.2);
    const d = buf.getChannelData(0);
    let lp = 0, a = 0, env = 1;
    const dec = Math.exp(-Math.log(1000) / (5.5 * sr)); // RT60 ~5.5 s, truncated + faded out at `secs`
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr;
      if (((i - pre) & 31) === 0) a = 1 - Math.exp(-TAU * (420 + 5200 * Math.exp(-t * 0.75)) / sr);
      lp += a * ((rnd() * 2 - 1) - lp); // one-pole lowpass whose cutoff keeps falling = dark tail
      env *= dec;
      d[i] = lp * env * Math.min(1, t / 0.03) * (i > n - fadeN ? 0.5 - 0.5 * Math.cos(Math.PI * (n - i) / fadeN) : 1);
    }
    return buf;
  }

  // Seamless-looping pink-ish noise (Paul Kellet filter, equal-power loop crossfade).
  _noiseBuf(sr, secs, seedOff) {
    const n = Math.floor(sr * secs), x = Math.floor(sr * 0.6), tot = n + x;
    const rnd = mulberry32(this._seed + 7919 * (seedOff + 1)), src = new Float32Array(tot);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < tot; i++) {
      const w = rnd() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
      src[i] = (b0 + b1 + b2 + w * 0.1848) * 0.28;
    }
    const buf = this.ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = src[i];
    for (let i = 0; i < x; i++) { // blend the overrun tail into the head
      const p = (i / x) * Math.PI / 2;
      d[i] = src[i] * Math.sin(p) + src[n + i] * Math.cos(p);
    }
    return buf;
  }

  // ======================================================= context / autoplay
  _masterTarget() { return this._muted ? 0 : this._vol * this._vol; }

  _applyMaster(tau) {
    if (!this._built) return;
    const g = this.n.master.gain;
    g.setTargetAtTime(this._masterTarget(), this.ctx.currentTime, tau);
  }

  _applyScene(initial) {
    const N = this.n, c = this.ctx, sc = SCENES[this._scene], t = c.currentTime, tau = initial ? 0.001 : 0.8;
    // stereo width w: L' = a L + b R with a=(1+w)/2, b=(1-w)/2 (w>1 widens via anti-phase crossfeed), power-normalised
    const w = sc.width, a = (1 + w) / 2, b = (1 - w) / 2, nrm = 1 / Math.sqrt(a * a + b * b), same = a * nrm, cross = b * nrm;
    N.xLL.gain.setTargetAtTime(same, t, tau); N.xRR.gain.setTargetAtTime(same, t, tau);
    N.xLR.gain.setTargetAtTime(cross, t, tau); N.xRL.gain.setTargetAtTime(cross, t, tau);
    N.revOut.gain.setTargetAtTime(0.85 * sc.rev, t, tau);
    this._last = {};
  }

  _stateChanged() {
    const c = this.ctx; if (!c) return;
    const run = this.running, N = this.n;
    if (run && !this._fadedIn) {
      this._fadedIn = true;
      const t = c.currentTime;
      N.fade.gain.cancelScheduledValues(t);
      N.fade.gain.setValueAtTime(0, t);
      N.fade.gain.setTargetAtTime(1, t + 0.05, 0.65); // ~2 s gentle fade-in whenever sound starts
      this._disarmResume();
    } else if (!run && this._fadedIn) {
      this._fadedIn = false;
      try { N.fade.gain.cancelScheduledValues(0); N.fade.gain.value = 0; } catch (e) { /* */ }
      if (!this._offline) this._armResume();
    }
  }

  _tryResume() {
    const c = this.ctx;
    if (!c || this._offline) return Promise.resolve();
    if (c.state === 'running') { this._stateChanged(); return Promise.resolve(); }
    let p;
    try { p = c.resume(); } catch (e) { return Promise.resolve(); }
    // resume() may stay pending until a user gesture; never block the caller on it.
    return Promise.race([Promise.resolve(p).catch(() => {}), new Promise((r) => setTimeout(r, 300))])
      .then(() => { if (c.state === 'running') this._stateChanged(); });
  }

  _armResume() {
    if (this._listeners || typeof window === 'undefined' || !this.ctx || this.running) return;
    const kick = () => { this._tryResume(); };
    const evs = ['pointerdown', 'pointerup', 'keydown', 'touchstart', 'touchend', 'click', 'mousedown'];
    evs.forEach((e) => window.addEventListener(e, kick, true));
    this._listeners = { evs, kick };
    this._retry = 0;
    this._retryTimer = setInterval(() => {   // keep trying for ~2 minutes (autoplay-policy flags may allow it later)
      if (this.running || ++this._retry > 240) { clearInterval(this._retryTimer); this._retryTimer = 0; return; }
      this._tryResume();
    }, 500);
  }

  _disarmResume() {
    if (this._retryTimer) { clearInterval(this._retryTimer); this._retryTimer = 0; }
    const L = this._listeners; if (!L) return;
    L.evs.forEach((e) => window.removeEventListener(e, L.kick, true));
    this._listeners = null;
  }

  // ======================================================== musical helpers
  _semi(idx) {
    const s = this.key.scale, o = Math.floor(idx / 7);
    return s[idx - o * 7] + 12 * o;
  }
  _f(idx) { return mtof(this.key.tonic + this._semi(idx)); }

  /** Rate limiter that staggers bursts instead of stacking them; returns start time or -1 to drop. */
  _slot(key, gap, maxAhead) {
    const now = this.ctx.currentTime;
    const t = Math.max(now + 0.004, this._slots[key] || 0);
    if (t - now > maxAhead) return -1;
    this._slots[key] = t + gap;
    return t;
  }

  /** Voice budget: admit a new voice or evict the quietest/oldest; false = drop the newcomer. */
  _admit(level, dur) {
    const now = this.ctx.currentTime, V = this.voices;
    for (let i = V.length - 1; i >= 0; i--) if (V[i].end <= now) V.splice(i, 1);
    if (V.length < MAX_VOICES) return true;
    let bs = Infinity;
    for (let i = 0; i < V.length; i++) bs = Math.min(bs, V[i].level * Math.max(0.05, V[i].end - now));
    return bs <= level * dur; // newcomer quieter/shorter than everything playing -> drop it
  }

  /** Register a voice; the cap is strict (multi-voice events may add several at once). */
  _voice(t, level, dur, out, nodes) {
    const V = this.voices, now = this.ctx.currentTime;
    V.push({ out, nodes, end: t + dur, level });
    for (let i = V.length - 1; i >= 0; i--) if (V[i].end <= now) V.splice(i, 1);
    while (V.length > MAX_VOICES) this._evict(now);
  }

  _evict(now) { // fade out the quietest/shortest-remaining voice quickly
    const V = this.voices;
    let bi = 0, bs = Infinity;
    for (let i = 0; i < V.length - 1; i++) { // never the newest one
      const s = V[i].level * Math.max(0.05, V[i].end - now);
      if (s < bs) { bs = s; bi = i; }
    }
    const v = V.splice(bi, 1)[0];
    try {
      v.out.gain.cancelScheduledValues(now); v.out.gain.setTargetAtTime(0, now, 0.03);
      for (const s of v.nodes) s.stop(now + 0.25);
    } catch (e) { /* */ }
  }

  _panTo(node, pan, dest) {
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1);
      node.connect(p); p.connect(dest);
    } else node.connect(dest);
  }

  /** FM glass bell: sine carrier + decaying FM modulator + inharmonic partial. */
  _bell(t, f, o) {
    const c = this.ctx, tb = o.tb || GLASS, dur = o.dur || 2, lvl = o.level, br = o.bright == null ? 1 : o.bright;
    const car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), pa = c.createOscillator(), pg = c.createGain(), out = c.createGain();
    car.frequency.value = f; mod.frequency.value = f * tb.r; pa.frequency.value = f * tb.p;
    const dev = f * tb.r * tb.i * br * 0.55;
    mg.gain.setValueAtTime(dev, t); mg.gain.setTargetAtTime(dev * 0.06, t, dur / 9);
    pg.gain.setValueAtTime(0.16 * br, t); pg.gain.setTargetAtTime(0, t, dur / 14);
    mod.connect(mg); mg.connect(car.frequency); pa.connect(pg); pg.connect(out); car.connect(out);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(lvl, t + 0.004); out.gain.setTargetAtTime(0, t + 0.004, dur / 5.5);
    const end = t + dur * 1.5;
    for (const s of [car, mod, pa]) { s.start(t); s.stop(end); }
    this._panTo(out, o.pan, o.dest);
    this._voice(t, lvl, dur, out, [car, mod, pa]);
  }

  /** Simple filtered tone with fast attack and exponential decay (pluck / thunk / swell body). */
  _tone(t, f, o) {
    const c = this.ctx, osc = c.createOscillator(), out = c.createGain(), lp = c.createBiquadFilter();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.gt || 0.08)); // optional pitch glide f -> f2
    lp.type = 'lowpass'; lp.frequency.value = o.cut || 3000; lp.Q.value = 0.4;
    const att = o.att || 0.01, tau = o.tau || 0.3;
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(o.level, t + att); out.gain.setTargetAtTime(0, t + att, tau);
    osc.connect(lp); lp.connect(out); this._panTo(out, o.pan, o.dest);
    const dur = Math.max(o.dur || 0, att + tau * 8);
    osc.start(t); osc.stop(t + dur);
    this._voice(t, o.level, dur, out, [osc]);
    return osc;
  }

  /** Band-passed noise sweep (whoosh / swell). */
  _noise(t, o) {
    const c = this.ctx, src = c.createBufferSource(), bp = c.createBiquadFilter(), out = c.createGain();
    src.buffer = this.n.noiseBuf;
    bp.type = 'bandpass'; bp.Q.value = o.q || 1;
    bp.frequency.setValueAtTime(o.f0, t); bp.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur * 0.9);
    const att = o.att || o.dur * 0.4, tau = Math.max(0.04, (o.dur - att) / 3.5), total = att + tau * 8;
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(o.level, t + att);
    out.gain.setTargetAtTime(0, t + att, tau);
    src.connect(bp); bp.connect(out); this._panTo(out, o.pan, o.dest);
    src.loop = true; // buffer loops seamlessly, so long swells never run off its end
    src.start(t, this._rnd() * 6); src.stop(t + total);
    this._voice(t, o.level, o.dur, out, [src]);
  }

  /** Several detuned oscillators through one sweeping lowpass: the win/lose chords. */
  _swellChord(t, semis, o) {
    const c = this.ctx, out = c.createGain(), lp = c.createBiquadFilter(), nodes = [];
    lp.type = 'lowpass'; lp.Q.value = 0.5;
    lp.frequency.setValueAtTime(o.cutA, t); lp.frequency.setTargetAtTime(o.cutB, t + o.att * 0.3, o.att * 0.7);
    const total = o.att + o.hold + o.rel * 7;
    out.gain.setValueAtTime(0, t); out.gain.setTargetAtTime(o.level, t, o.att / 3);
    out.gain.setTargetAtTime(0, t + o.att + o.hold, o.rel);
    const per = 1 / Math.sqrt(semis.length);
    semis.forEach((s, i) => {
      const f = mtof(this.key.tonic + s);
      [[0, 'sine', 0.6], [-9, 'wave', 0.4], [9, 'wave', 0.4]].forEach(([cents, type, w]) => {
        const osc = c.createOscillator(), g = c.createGain();
        if (type === 'wave') osc.setPeriodicWave(this._padWave); else osc.type = 'sine';
        osc.frequency.value = f; osc.detune.value = cents;
        if (o.sink) osc.detune.linearRampToValueAtTime(cents - o.sink, t + o.att + o.hold + o.rel * 2);
        g.gain.value = w * per * (i === 0 ? 1.2 : 1);
        osc.connect(g); g.connect(lp); osc.start(t); osc.stop(t + total); nodes.push(osc);
      });
    });
    lp.connect(out); this._panTo(out, 0, this.n.sfx);
    this._voice(t, o.level, total, out, nodes);
  }

  _finale(win) {
    const t = this._slot('finale', 6, 1.0); if (t < 0) return;
    const N = this.n, e = LV.end;
    this._endUntil = t + 14; this._endMode = win ? 'lydian' : 'aeolian';
    if (win) { // D lydian / major: warm swell, then a glittering ascending run
      this._swellChord(t, [-12, 0, 7, 12, 16, 19, 23, 26], { att: 3.2, hold: 2.2, rel: 1.8, cutA: 350, cutB: 2800, level: e });
      [12, 16, 19, 23, 26, 31, 35].forEach((s, i) => this._bell(t + 1.6 + i * 0.34, mtof(this.key.tonic + s), {
        level: LV.end * 0.6, dur: 4.5, pan: (i % 2 ? 0.35 : -0.35), tb: i % 2 ? GLASS : TIMBRE[1], bright: 1.1, dest: N.sfx }));
    } else { // sad: minor chord that sinks and darkens, slow descending bells
      this._swellChord(t, [-12, -5, 3, 10, 15], { att: 2.4, hold: 2.0, rel: 2.0, cutA: 1700, cutB: 260, level: e * 1.05, sink: 55 });
      [19, 17, 15, 14, 12, 10, 7].forEach((s, i) => this._bell(t + 0.8 + i * 0.95, mtof(this.key.tonic + s), {
        level: LV.end * 0.55, dur: 3.2 + i * 0.15, pan: 0, tb: TIMBRE[2], bright: 0.5, dest: N.sfx }));
    }
  }

  // ===================================================== generative scheduler
  _pickMode(tens) {
    const w = [
      ['lydian', 0.15 + bump(tens, 0, 0.55) * 1.2], ['mixolydian', bump(tens, 0.3, 0.4)],
      ['dorian', bump(tens, 0.55, 0.4)], ['aeolian', bump(tens, 0.8, 0.45)], ['phrygian', bump(tens, 1, 0.3) * 0.6],
    ];
    let sum = 0; for (const x of w) sum += x[1];
    let r = this._rnd() * sum;
    for (const x of w) { r -= x[1]; if (r <= 0) return x[0]; }
    return 'lydian';
  }

  _newChord(now, first) {
    const c = this.ctx, N = this.n, R = this._rnd, S = this.S, sc = SCENES[this._scene], K = this.key;
    // slow key drift by fifths/fourths every few minutes
    if (!first && now >= this._nextKey) {
      let t = K.tonic - 50 + [7, -5, 5, -7][(R() * 4) | 0];
      while (t > 6) t -= 12; while (t < -5) t += 12;
      K.tonic = 50 + t; this._nextKey = now + 240 + R() * 200;
    }
    const tens = clamp(S.tens + 0.5 * Math.log1p(S.kr) / Math.log1p(450));
    const mode = (now < this._endUntil + 8 && this._endMode) || (first ? 'lydian' : this._pickMode(tens));
    if (!first && mode !== K.mode) this._nextBell = Math.max(this._nextBell, now + 4); // let the old chord fade before bells use the new scale
    K.mode = mode; K.scale = MODES[mode];
    // choose a chord root degree; avoid a diminished fifth above it and immediate repeats
    const prev = this.chord ? this.chord.root : -1;
    let root = 0, sum = 0;
    const wts = ROOT_W.map((w, d) => {
      const fifth = this._semi(d + 4) - this._semi(d);
      return (fifth === 6 || d === prev || (d === 0 && prev === 0)) ? 0 : w;
    });
    for (const w of wts) sum += w;
    let r = R() * sum;
    for (let d = 0; d < 7; d++) { r -= wts[d]; if (r <= 0) { root = d; break; } }
    if (first) root = 0;
    const vo = VOICINGS[(R() * VOICINGS.length) | 0];
    const idxs = vo.map((o) => root + o);
    const env = [c.createGain(), c.createGain()], nodes = [];
    const lvl = LV.pad * sc.pad / Math.sqrt(idxs.length);
    const att = first ? 1.1 : 1.9;
    env.forEach((g, i) => { g.gain.setValueAtTime(0, now); g.gain.setTargetAtTime(lvl, now, att); g.connect(i ? N.padR : N.padL); });
    idxs.forEach((idx, k) => {
      const f = this._f(idx), bass = k === 0;
      const parts = bass ? [['sine', 0, 0.38, 2], ['tri', 0, 0.1, 0]] : [['sine', 0, 0.45, 2], ['wave', -4.5, 0.42, 0], ['wave', 4.5, 0.42, 1]];
      for (const [type, cents, w, side] of parts) {
        const o = c.createOscillator(), g = c.createGain();
        if (type === 'wave') o.setPeriodicWave(this._padWave); else o.type = type === 'tri' ? 'triangle' : 'sine';
        o.frequency.value = f; o.detune.value = cents + (R() - 0.5) * 3;
        g.gain.value = w; o.connect(g);
        if (side === 0 || side === 2) g.connect(env[0]);
        if (side === 1 || side === 2) g.connect(env[1]);
        o.start(now); nodes.push(o);
      }
    });
    // retire the previous chord with a slow release
    const old = this.chord;
    if (old) {
      for (const g of old.env) g.gain.setTargetAtTime(0, now, 1.9);
      for (const o of old.nodes) { try { o.stop(now + 13); } catch (e) { /* */ } }
    }
    this.chord = { root, idxs, env, nodes, pcs: new Set(idxs.map((i) => ((i % 7) + 7) % 7)) };
    // drone follows the chord root, folded into ~32-62 Hz
    let m = K.tonic + this._semi(root) - 24; while (m > 43) m -= 12; while (m < 31) m += 12;
    this._rootHz = mtof(m);
    N.d1.frequency.setTargetAtTime(this._rootHz, now, 2.2); N.d2.frequency.setTargetAtTime(this._rootHz * 2, now, 2.2);
    const inten = clamp(S.tens * 0.7 + 0.4 * Math.log1p(S.kr) / Math.log1p(450));
    this._nextChord = now + (first ? 12 : (17 + R() * 15) * (1 - 0.4 * inten));
  }

  _genBell(now) {
    const R = this._rnd, ch = this.chord, N = this.n, sc = SCENES[this._scene];
    const inten = this._inten || 0;
    // weighted pick of a scale index near the previous note, favouring chord tones
    let tot = 0; const w = [];
    for (let idx = 7; idx <= 21; idx++) {
      const pc = idx % 7;
      const x = (ch.pcs.has(pc) ? 3 : PENT.has(pc) ? 1 : 0.12) * Math.exp(-Math.abs(idx - this._lastIdx) / 4.5) * (idx === this._lastIdx ? 0.2 : 1);
      w.push(x); tot += x;
    }
    let r = R() * tot, idx = 14;
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) { idx = 7 + i; break; } }
    this._lastIdx = idx;
    const pan = (R() * 2 - 1) * 0.7 * sc.width;
    const tb = R() < 0.65 ? GLASS : TIMBRE[1 + ((R() * 5) | 0)];
    const lvl = LV.bell * (0.55 + 0.45 * R()) * (1 - 0.3 * inten);
    const dur = 3 + R() * 3;
    const t = now + 0.02;
    if (!this._admit(lvl, dur)) return;
    this._bell(t, this._f(idx), { level: lvl, dur, pan, tb, bright: 0.8 + 0.4 * R(), dest: N.sfx });
    const m = R(); // sometimes a small answering figure
    if (m < 0.3) {
      this._bell(t + 0.28 + R() * 0.25, this._f(idx + [2, 4, -2, 3][(R() * 4) | 0]), {
        level: lvl * 0.7, dur: dur * 0.8, pan: -pan * 0.6, tb, bright: 0.8, dest: N.sfx });
    }
    if (m < 0.1) this._bell(t + 0.75 + R() * 0.3, this._f(idx + 4), { level: lvl * 0.5, dur: dur * 0.7, pan: pan * 0.4, tb, bright: 0.8, dest: N.sfx });
    this._nextBell = now + (6.5 + R() * 8) * sc.bellGap * (1 - 0.5 * inten);
  }

  _grain(t, battle) {
    const c = this.ctx, R = this._rnd, sc = SCENES[this._scene], N = this.n;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = this._ticks[(R() * this._ticks.length) | 0];
    src.playbackRate.value = 0.8 + R() * 0.5;
    g.gain.value = (0.25 + 0.75 * R() * R()) * (0.5 + 0.5 * battle);
    src.connect(g);
    const pan = clamp(this.S.bx * sc.width + (R() - 0.5) * 0.45, -1, 1);
    this._panTo(g, pan, N.grainLevel);
    src.start(t);
  }

  _ping(t, battle) { // pitched glass shimmer in the current scale (tiny, quick, reverberant)
    const c = this.ctx, R = this._rnd, sc = SCENES[this._scene];
    const idx = [21, 22, 23, 25, 26, 28, 30][(R() * 7) | 0];
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = this._f(idx);
    const lv = 0.4 + 0.6 * R();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lv, t + 0.003); g.gain.setTargetAtTime(0, t + 0.003, 0.05 + 0.1 * R());
    o.connect(g); this._panTo(g, clamp(this.S.bx * sc.width + (R() - 0.5) * 0.8, -1, 1), this.n.pingLevel);
    o.start(t); o.stop(t + 1.2);
  }

  _pulse(t, amt, accent) {
    const c = this.ctx, N = this.n, f = this._rootHz * 2, lvl = LV.pulse * amt * (accent ? 1 : 0.7);
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
    o.frequency.setValueAtTime(f * 1.06, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.25);
    o2.type = 'triangle'; o2.frequency.value = f * 2; g2.gain.value = 0.22;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.16); g.gain.setTargetAtTime(0, t + 0.16, 0.28);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(N.pulseBus);
    o.start(t); o2.start(t); o.stop(t + 2.4); o2.stop(t + 2.4);
  }

  /** Throttled (~20 Hz) parameter + scheduling pass; driven by update() and by a 90 ms backup timer. */
  _tick() {
    if (!this._built) return;
    const c = this.ctx, now = c.currentTime;
    if (now - this._lastTick < 0.045 && now >= this._lastTick) return;
    if (!this.running) return;
    const S = this.S, N = this.n, sc = SCENES[this._scene], R = this._rnd;
    if (now - this._lastUpd > 1.0) { // no frames arriving (paused / hidden tab): relax to calm
      const k = Math.exp(-Math.max(0, now - this._lastTick) / 2.5);
      S.kr *= k; S.tens *= k; S.units *= k;
    }
    this._lastTick = now;
    const calm = now > this._endUntil ? 1 : 0; // after win/lose the bed returns to calm
    const battle = clamp(Math.log1p(S.kr) / Math.log1p(450)) * sc.battle * calm;
    const mass = Math.sqrt(clamp(S.units / 6000));
    const tens = clamp(S.tens + (S.alive > 0 && S.alive <= 2 && S.sides > 2 ? 0.08 : 0) + (S.mine === false ? 0.05 : 0)) * calm * sc.battle;
    const inten = clamp(0.55 * battle + 0.65 * tens);
    const open = clamp(0.9 * inten + 0.12 * mass);
    this._inten = inten;

    // ---- smooth parameter targets (only touched when they moved noticeably)
    const L = this._last;
    const set = (key, param, v, tau, rel = 0.02, abs = 0.0005) => {
      const o = L[key];
      if (o === undefined || Math.abs(v - o) > Math.max(abs, rel * Math.abs(o))) { param.setTargetAtTime(v, now, tau); L[key] = v; }
    };
    const cut = 480 * Math.pow(2600 / 480, open);
    set('fL', N.fL.frequency, cut, 0.8); set('fR', N.fR.frequency, cut * 1.04, 0.8);
    set('pad', N.padBus.gain, 0.5 * (0.9 + 0.2 * open), 1.0);
    set('tone', N.tone.frequency, 4200 * Math.pow(10500 / 4200, open), 1.0);
    set('air', N.airBus.gain, LV.air * (0.6 + 0.6 * open + 0.4 * mass) * (this._scene === 'menu' ? 1.15 : 1), 1.5);
    set('airf', N.airBP[0].frequency, 650 * (1 + 1.4 * open), 2.0); set('airf1', N.airBP[1].frequency, 720 * (1 + 1.4 * open), 2.0);
    set('drone', N.droneBus.gain, LV.drone * (0.75 + 0.5 * battle) * (0.7 + 0.3 * sc.pad), 1.5);
    set('grain', N.grainLevel.gain, LV.grain * (0.3 + 0.7 * battle), 0.4);
    set('ping', N.pingLevel.gain, LV.ping * smooth(0.1, 0.7, battle), 0.5);
    const pulseAmt = smooth(0.15, 0.85, 0.55 * battle + 0.7 * tens);

    // ---- chord changes and generative bells
    if (now >= this._nextChord) this._newChord(now, false);
    if (now >= this._nextBell && sc.bellGap < 9) this._genBell(now);

    // ---- granular crackle (rate follows kills/sec, panned to the fight)
    const rate = battle > 0.03 ? Math.min(GRAIN_MAX, 1.5 * Math.pow(S.kr + 0.001, 0.6)) * calm : 0;
    if (rate < 0.3) this._nextGrain = now;
    else {
      if (this._nextGrain < now) this._nextGrain = now;
      for (let g = 0; this._nextGrain < now + 0.12 && g < 10; g++) {
        this._grain(this._nextGrain, battle);
        this._nextGrain += Math.min(0.7, -Math.log(1 - R()) / rate);
      }
    }
    // pitched shimmer
    const prate = battle > 0.25 ? 0.4 + 5 * battle * battle : 0;
    if (prate === 0) this._nextPing = now;
    else {
      if (this._nextPing < now) this._nextPing = now;
      for (let g = 0; this._nextPing < now + 0.12 && g < 3; g++) {
        this._ping(this._nextPing, battle);
        this._nextPing += Math.min(1.2, -Math.log(1 - R()) / prate);
      }
    }
    // soft low pulse (tempo rises with intensity)
    if (pulseAmt < 0.05) this._nextPulse = now;
    else {
      if (this._nextPulse < now) this._nextPulse = now;
      while (this._nextPulse < now + 0.12) {
        this._pulse(this._nextPulse, pulseAmt, (this._beat++ & 3) === 0);
        this._nextPulse += lerp(1.55, 0.8, inten) * (0.96 + 0.08 * R());
      }
    }
  }
}

// Exposed for tuning/tests: mutate before start() to rebalance the mix.
SwarmAudio.LEVELS = LV;
