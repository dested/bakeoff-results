// All sound is synthesized live with the Web Audio API: music, voices, bubbles, toots and sparkles.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------- music definitions ----------
// Chords: arrays of MIDI notes. Melodies: 16 entries per bar (null = rest), 12 per bar for waltz.
const TRACKS = {
  meadow: {
    bpm: 104, stepsPerBar: 16, bars: 4, swing: 0,
    chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    bass: [48, 45, 41, 43],
    bassPat: [0, 3, 6, 8, 11, 14],
    melody: [
      [76, null, 79, 76, null, 81, null, 79, 76, 74, 72, null, 74, null, 76, null],
      [72, null, 76, 72, null, 79, null, 76, 74, 76, 79, 76, 74, null, 72, null],
      [72, 74, 76, 79, null, 81, 79, 76, 74, null, 72, 74, 76, null, 79, null],
      [79, null, 81, 79, 76, null, 74, null, 72, 74, 76, 79, 81, null, 79, null],
    ],
    arp: 'marimba', lead: 'marimba', pad: 'soft', drums: 'meadow',
  },
  lagoon: {
    bpm: 98, stepsPerBar: 16, bars: 4, swing: 0.12,
    chords: [[53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55]],
    bass: [41, 38, 46, 48],
    bassPat: [0, 3, 6, 8, 10, 14],
    melody: [
      [72, null, 74, 72, 69, null, 72, null, 74, 77, 74, 72, 69, null, 67, null],
      [69, null, 72, 69, 65, null, 69, null, 72, 74, 72, 69, 67, null, 65, null],
      [65, null, 69, 72, 74, null, 72, 69, 70, null, 72, null, 74, null, 72, 69],
      [67, null, 72, 67, 69, null, 74, 72, 74, null, 72, 69, 67, null, 65, null],
    ],
    arp: 'steel', lead: 'steel', pad: 'soft', drums: 'lagoon',
  },
  sky: {
    bpm: 112, stepsPerBar: 16, bars: 4, swing: 0,
    chords: [[55, 59, 62], [52, 55, 59], [48, 52, 55], [50, 54, 57]],
    bass: [43, 40, 48, 50],
    bassPat: [0, 8],
    melody: [
      [74, null, null, 76, null, 74, 71, null, 74, null, null, 79, null, 76, null, null],
      [71, null, null, 74, null, 76, 74, null, 71, null, null, 67, null, 69, null, null],
      [72, null, null, 74, null, 76, null, 72, 74, null, null, 71, null, 69, null, null],
      [69, null, null, 74, null, 78, null, 74, 71, null, 69, null, 67, null, null, null],
    ],
    arp: 'harp', lead: 'flute', pad: 'airy', drums: 'sky',
  },
  disco: {
    bpm: 122, stepsPerBar: 16, bars: 4, swing: 0,
    chords: [[62, 65, 69, 72], [58, 62, 65, 69], [60, 64, 67, 70], [57, 60, 64, 67]],
    bass: [38, 34, 36, 33],
    bassPat: [0, 2, 4, 6, 8, 10, 12, 14],
    melody: [
      [74, null, 77, null, 74, 72, 69, null, 74, null, 77, 79, 77, null, 74, null],
      [72, null, 74, null, 77, 74, 72, null, 69, null, 72, 74, 72, null, 69, null],
      [72, null, 76, null, 79, 76, 72, null, 74, null, 76, 79, 76, null, 72, null],
      [74, null, 76, null, 67, 69, 72, null, 74, 76, 74, 72, 69, null, 67, null],
    ],
    arp: 'synth', lead: 'synthlead', pad: 'pad', drums: 'disco',
  },
  castle: {
    bpm: 76, stepsPerBar: 12, bars: 4, swing: 0,
    chords: [[53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55]],
    bass: [41, 38, 46, 48],
    bassPat: [0],
    melody: [
      [72, null, null, 77, null, 76, 74, null, null, 72, null, null],
      [69, null, null, 74, null, 72, 70, null, null, 69, null, null],
      [70, null, 74, null, 72, null, 69, null, 65, null, 69, null],
      [67, null, 72, null, 74, null, 76, null, 74, null, 72, null],
    ],
    arp: 'musicbox', lead: 'musicbox', pad: 'warm', drums: 'castle',
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.land = 'meadow';
    this.muted = false;
    this.volume = 0.86;
    this.startedMusic = false;
    this.musicStep = 0;
    this.nextStepTime = 0;
    this.musicGainValue = 0.5;
    this.musicDuck = 0;
    this._schedTimer = null;
    this._lastTap = 0;
    this._lastFart = 0;
    this._noteScale = [0, 2, 4, 7, 9];
    this._baseMidi = 72;
    this._sleepy = false;
    this.unlocked = false;
    this.paused = false;
  }

  init() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) {
      try { this.ctx = new AC(); } catch (e2) { return null; }
    }
    const ctx = this.ctx;
    // master chain
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : this.volume;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.knee.value = 22; this.comp.ratio.value = 5; this.comp.attack.value = 0.004; this.comp.release.value = 0.2;
    this.master.connect(this.comp); this.comp.connect(ctx.destination);
    // buses
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.55; this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 0.92; this.sfxBus.connect(this.master);
    // reverb
    this.reverbIn = ctx.createGain(); this.reverbIn.gain.value = 1;
    this.convolver = ctx.createConvolver(); this.convolver.buffer = this._makeIR(2.2, 2.6);
    this.reverbOut = ctx.createGain(); this.reverbOut.gain.value = 0.32;
    this.reverbIn.connect(this.convolver); this.convolver.connect(this.reverbOut); this.reverbOut.connect(this.master);
    // delay for disco / sky
    this.delay = ctx.createDelay(1.0); this.delay.delayTime.value = 0.31;
    this.delayFeedback = ctx.createGain(); this.delayFeedback.gain.value = 0.28;
    this.delayOut = ctx.createGain(); this.delayOut.gain.value = 0.22;
    this.delay.connect(this.delayFeedback); this.delayFeedback.connect(this.delay); this.delay.connect(this.delayOut); this.delayOut.connect(this.master);
    // noise buffer
    this.noiseBuf = this._makeNoise(2.0);
    // waveshaper curve
    this.shaperCurve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; this.shaperCurve[i] = Math.tanh(2.8 * x); }
    this.ready = true;
    this._applyLandScale();
    return ctx;
  }

  async unlock() {
    if (!this.init()) return false;
    try { if (this.ctx.state !== 'running') await this.ctx.resume(); } catch (e) { /* ignore */ }
    this.unlocked = this.ctx.state === 'running';
    if (this.unlocked) this.startMusic();
    return this.unlocked;
  }

  kick() {
    // called from a user gesture; also retries resume
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') this.ctx.resume().then(() => { this.unlocked = true; this.startMusic(); }).catch(() => {});
    else { this.unlocked = true; this.startMusic(); }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
  }

  async pause() {
    this.paused = true;
    if (this.ctx && this.ctx.state === 'running') { try { await this.ctx.suspend(); } catch (e) {} }
  }
  async resume() {
    this.paused = false;
    if (this.ctx && this.ctx.state === 'suspended' && this.unlocked) { try { await this.ctx.resume(); } catch (e) {} }
  }

  setLand(land) {
    if (this.land === land) return;
    this.land = land;
    const tr = TRACKS[land] || TRACKS.meadow;
    this.musicStep = 0;
    if (this.ctx) this.nextStepTime = this.ctx.currentTime + 0.14;
    this._applyLandScale();
    if (this.musicBus && this.ctx) {
      const t = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(t);
      this.musicBus.gain.setValueAtTime(0.08, t);
      this.musicBus.gain.linearRampToValueAtTime(this._musicLevel(), t + 0.5);
    }
  }

  _musicLevel() { return (this._sleepy ? 0.34 : 0.52) * (this.land === 'disco' ? 0.92 : 1); }
  _applyLandScale() {
    const map = {
      meadow: { s: [0, 2, 4, 7, 9], b: 72 }, lagoon: { s: [0, 2, 4, 7, 9], b: 65 }, sky: { s: [0, 2, 4, 7, 9], b: 74 },
      disco: { s: [0, 3, 5, 7, 10], b: 69 }, castle: { s: [0, 2, 4, 7, 9], b: 72 },
    };
    const m = map[this.land] || map.meadow;
    this._noteScale = m.s; this._baseMidi = m.b;
  }

  _makeNoise(sec) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  _makeIR(sec, decay) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (1 - Math.exp(-i / 200));
      }
    }
    return buf;
  }

  route(bus = 'sfx', gain = 1, pan = 0, rev = 0, delay = 0) {
    const ctx = this.ctx;
    const g = ctx.createGain(); g.gain.value = gain;
    let last = g;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); last = p;
    }
    last.connect(bus === 'music' ? this.musicBus : this.sfxBus);
    if (rev > 0) { const rg = ctx.createGain(); rg.gain.value = rev; g.connect(rg); rg.connect(this.reverbIn); }
    if (delay > 0) { const dg = ctx.createGain(); dg.gain.value = delay; g.connect(dg); dg.connect(this.delay); }
    return g;
  }

  panForX(x) {
    if (x == null) return 0;
    const w = window.innerWidth || 1180;
    return clamp((x / w - 0.5) * 1.15, -0.65, 0.65);
  }

  // ================= low-level voices =================
  _envGain(t, attack, hold, release, peak = 1) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.max(0.002, attack));
    g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    return g;
  }

  osc(type, freq, t, dur, dest, detune = 0) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (detune) o.detune.setValueAtTime(detune, t);
    o.connect(dest); o.start(t); o.stop(t + dur + 0.08);
    return o;
  }

  noise(t, dur, dest, gainVal = 1) {
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const g = this.ctx.createGain(); g.gain.value = gainVal;
    src.connect(g); g.connect(dest);
    src.start(t, Math.random() * 1.5, dur + 0.05); src.stop(t + dur + 0.05);
    return src;
  }

  // one tuned pluck / mallet / music-box note
  pluck(t, freq, o = {}) {
    const ctx = this.ctx;
    const timbre = o.timbre || 'marimba';
    const gain = o.gain != null ? o.gain : 0.18;
    const dur = o.dur != null ? o.dur : 0.6;
    const bus = o.bus || 'sfx';
    const out = this.route(bus, gain, o.pan || 0, o.rev != null ? o.rev : 0.18, o.delay || 0);
    if (timbre === 'marimba' || timbre === 'steel') {
      const g1 = this._envGain(t, 0.004, 0.012, dur * 0.9, 1); g1.connect(out);
      this.osc('sine', freq, t, dur, g1);
      const g2 = this._envGain(t, 0.002, 0.004, dur * 0.25, timbre === 'steel' ? 0.35 : 0.22); g2.connect(out);
      this.osc(timbre === 'steel' ? 'triangle' : 'sine', freq * (timbre === 'steel' ? 2 : 3.98), t, dur * 0.5, g2);
      if (timbre === 'steel') {
        const g3 = this._envGain(t, 0.004, 0.02, dur * 0.5, 0.2); g3.connect(out);
        const o3 = this.osc('sine', freq, t, dur * 0.5, g3);
        const lfo = ctx.createOscillator(); lfo.frequency.value = 7; const lg = ctx.createGain(); lg.gain.value = 10; lfo.connect(lg); lg.connect(o3.detune); lfo.start(t); lfo.stop(t + dur + 0.05);
      }
    } else if (timbre === 'glock' || timbre === 'celesta' || timbre === 'musicbox') {
      const g1 = this._envGain(t, 0.003, timbre === 'musicbox' ? 0.04 : 0.01, dur * (timbre === 'musicbox' ? 1.4 : 1.1), 1); g1.connect(out);
      this.osc('sine', freq, t, dur * 1.6, g1);
      const g2 = this._envGain(t, 0.002, 0.008, dur * 0.5, timbre === 'musicbox' ? 0.26 : 0.32); g2.connect(out);
      this.osc('sine', freq * 2, t, dur * 0.8, g2);
      if (timbre === 'glock') {
        const g3 = this._envGain(t, 0.002, 0.004, dur * 0.3, 0.18); g3.connect(out);
        this.osc('sine', freq * 2.76, t, dur * 0.4, g3);
      } else if (timbre === 'musicbox') {
        const g3 = this._envGain(t, 0.002, 0.004, dur * 0.35, 0.14); g3.connect(out);
        this.osc('sine', freq * 3.0, t, dur * 0.4, g3);
      }
    } else if (timbre === 'harp') {
      const g1 = this._envGain(t, 0.004, 0.02, dur * 1.1, 1); g1.connect(out);
      const o1 = this.osc('triangle', freq, t, dur * 1.2, g1);
      const g2 = this._envGain(t, 0.004, 0.01, dur * 0.6, 0.25); g2.connect(out);
      this.osc('sine', freq * 2, t, dur * 0.7, g2);
    } else if (timbre === 'synth') {
      const g1 = this._envGain(t, 0.006, 0.02, dur * 0.8, 1); g1.connect(out);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(Math.min(6000, freq * 5), t); f.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 2), t + dur * 0.6); f.Q.value = 2;
      f.connect(g1); this.osc('sawtooth', freq, t, dur, f);
      const g2 = this._envGain(t, 0.006, 0.01, dur * 0.5, 0.35); g2.connect(out);
      const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = freq * 4; f2.connect(g2); this.osc('square', freq * 1.006, t, dur, f2);
    } else if (timbre === 'flute') {
      const g1 = ctx.createGain(); g1.connect(out);
      const a = 0.07, r = 0.22; const total = dur + a + r;
      g1.gain.setValueAtTime(0.0001, t); g1.gain.linearRampToValueAtTime(1, t + a); g1.gain.setValueAtTime(1, t + dur); g1.gain.exponentialRampToValueAtTime(0.0001, t + total);
      const o1 = this.osc('sine', freq, t, total, g1);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 5.2; const lg = ctx.createGain(); lg.gain.value = 12; lfo.connect(lg); lg.connect(o1.detune); lfo.start(t); lfo.stop(t + total + 0.05);
      const g2 = ctx.createGain(); g2.connect(out); g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(0.18, t + a); g2.gain.setValueAtTime(0.18, t + dur); g2.gain.exponentialRampToValueAtTime(0.0001, t + total);
      this.osc('triangle', freq * 2, t, total, g2);
      // breath
      const nb = ctx.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = freq * 2; nb.Q.value = 1; const ng = ctx.createGain(); ng.gain.value = 0.05; ng.connect(out); nb.connect(ng); this.noise(t, total, nb, 1);
    } else {
      const g1 = this._envGain(t, 0.004, 0.02, dur, 1); g1.connect(out); this.osc('sine', freq, t, dur + 0.1, g1);
    }
  }

  flute(t, freq, dur, o = {}) {
    this.pluck(t, freq, { ...o, timbre: 'flute', dur, gain: o.gain != null ? o.gain : 0.14, rev: o.rev != null ? o.rev : 0.3 });
  }

  pad(t, freqs, dur, o = {}) {
    const ctx = this.ctx;
    const gain = o.gain != null ? o.gain : 0.055;
    const out = this.route(o.bus || 'music', gain, o.pan || 0, o.rev != null ? o.rev : 0.35);
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = o.cutoff || 1000; filt.Q.value = 0.4; filt.connect(out);
    const env = ctx.createGain();
    const a = 0.35, r = 0.8;
    env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(1, t + a); env.gain.setValueAtTime(1, t + dur); env.gain.exponentialRampToValueAtTime(0.0001, t + dur + r);
    env.connect(filt);
    for (let i = 0; i < freqs.length; i++) {
      for (const det of [-6, 6]) {
        const osc = ctx.createOscillator(); osc.type = o.type || 'triangle'; osc.frequency.value = mtof(freqs[i]); osc.detune.value = det + (i - 1) * 1.5;
        osc.connect(env); osc.start(t); osc.stop(t + dur + r + 0.1);
      }
    }
  }

  bass(t, freq, dur, o = {}) {
    const gain = o.gain != null ? o.gain : 0.22;
    const out = this.route(o.bus || 'music', gain, 0, o.rev != null ? o.rev : 0.03);
    const g = this._envGain(t, 0.008, Math.max(0.02, dur * 0.35), Math.max(0.08, dur * 0.6), 1); g.connect(out);
    const filt = this.ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = o.cutoff || 420; filt.Q.value = 0.8; filt.connect(g);
    this.osc(o.type || 'triangle', freq, t, dur + 0.2, filt);
    const g2 = this.ctx.createGain(); g2.gain.value = 0.35; g2.connect(filt); this.osc('sine', freq, t, dur + 0.2, g2);
  }

  // ================= percussion =================
  kick(t, gain = 0.34, bus = 'music') {
    const out = this.route(bus, gain, 0, 0.02);
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.14);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25);
  }
  hat(t, gain = 0.12, dur = 0.04, pan = 0.2) {
    const out = this.route('music', gain, pan, 0.05);
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7200; f.connect(out);
    const g = this._envGain(t, 0.002, 0.004, dur, 1); g.connect(f); this.noise(t, dur + 0.04, g, 1);
  }
  clap(t, gain = 0.2) {
    const out = this.route('music', gain, 0, 0.18);
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 1.1; f.connect(out);
    for (let i = 0; i < 3; i++) {
      const g = this._envGain(t + i * 0.012, 0.002, 0.006, i === 2 ? 0.12 : 0.02, 1); g.connect(f); this.noise(t + i * 0.012, 0.16, g, 1);
    }
  }
  shaker(t, gain = 0.05, dur = 0.035) {
    const out = this.route('music', gain, 0.15, 0.04);
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 0.9; f.connect(out);
    const g = this._envGain(t, 0.006, 0.004, dur, 1); g.connect(f); this.noise(t, dur + 0.04, g, 1);
  }
  wood(t, freq = 900, gain = 0.12, pan = -0.2) {
    const out = this.route('music', gain, pan, 0.15);
    const g = this._envGain(t, 0.002, 0.004, 0.06, 1); g.connect(out); this.osc('triangle', freq, t, 0.1, g);
  }
  shakerM(t, gain = 0.06) { this.shaker(t, gain, 0.05); }

  // ================= farts =================
  _fartSpec(style) {
    const S = {
      brass: { dur: 0.72, freqs: [[0, 195], [0.12, 152], [0.42, 96], [0.76, 80], [1, 70]], flut: 29, depth: 0.46, wob: 5.5, wobC: 110, bp: 470, q: 0.9, lp: 1750, gain: 0.5, sub: 0.34, noise: 0.08 },
      brassBig: { dur: 1.04, freqs: [[0, 180], [0.1, 152], [0.36, 94], [0.7, 72], [1, 58]], flut: 26, depth: 0.5, wob: 4.6, wobC: 150, bp: 430, q: 0.9, lp: 1650, gain: 0.55, sub: 0.42, noise: 0.08 },
      brassLong: { dur: 1.2, freqs: [[0, 205], [0.08, 164], [0.3, 108], [0.55, 90], [0.8, 66], [1, 56]], flut: 25, depth: 0.52, wob: 5, wobC: 160, bp: 420, q: 0.9, lp: 1600, gain: 0.56, sub: 0.46, noise: 0.08 },
      squeak: { dur: 0.34, freqs: [[0, 430], [0.25, 640], [0.62, 520], [1, 300]], flut: 44, depth: 0.3, wob: 0, wobC: 0, bp: 1500, q: 1.5, lp: 3800, gain: 0.34, sub: 0.05, noise: 0.06 },
      squeakSoft: { dur: 0.28, freqs: [[0, 365], [0.35, 510], [1, 315]], flut: 40, depth: 0.22, wob: 0, wobC: 0, bp: 1350, q: 1.4, lp: 3000, gain: 0.27, sub: 0.04, noise: 0.04, rev: 0.3 },
      rocket: { dur: 0.95, freqs: [[0, 130], [0.18, 175], [0.5, 360], [0.72, 220], [1, 88]], flut: 36, depth: 0.38, wob: 7, wobC: 90, bp: 640, q: 1.0, lp: 2900, gain: 0.42, sub: 0.2, noise: 0.22, noiseSweep: [500, 2600, 600] },
      rocketLong: { dur: 1.3, freqs: [[0, 140], [0.15, 190], [0.4, 420], [0.6, 185], [0.72, 145], [0.9, 360], [1, 88]], flut: 34, depth: 0.4, wob: 7, wobC: 100, bp: 640, q: 1.0, lp: 3000, gain: 0.46, sub: 0.22, noise: 0.24, noiseSweep: [500, 2900, 700] },
      wet: { dur: 0.8, freqs: [[0, 126], [0.2, 100], [0.5, 72], [1, 58]], flut: 19, depth: 0.58, wob: 4, wobC: 80, bp: 380, q: 1.0, lp: 950, gain: 0.54, sub: 0.55, noise: 0.1, bubbles: 4 },
      wetLong: { dur: 1.25, freqs: [[0, 132], [0.15, 104], [0.45, 80], [0.75, 64], [1, 54]], flut: 18, depth: 0.6, wob: 4, wobC: 90, bp: 380, q: 1.0, lp: 980, gain: 0.56, sub: 0.6, noise: 0.1, bubbles: 7 },
      bubbly: { dur: 0.58, freqs: [[0, 165], [0.3, 120], [1, 76]], flut: 13, depth: 0.7, wob: 3.5, wobC: 60, bp: 480, q: 1.0, lp: 1150, gain: 0.48, sub: 0.36, noise: 0.08, bubbles: 3 },
      funk: { dur: 0.34, freqs: [[0, 230], [0.35, 168], [1, 92]], flut: 32, depth: 0.34, wob: 8, wobC: 60, bp: 640, q: 1.2, lp: 2900, gain: 0.4, sub: 0.16, noise: 0.06 },
      funkLong: { dur: 0.78, freqs: [[0, 190], [0.2, 235], [0.45, 122], [0.7, 165], [1, 74]], flut: 28, depth: 0.4, wob: 6, wobC: 100, bp: 620, q: 1.1, lp: 2700, gain: 0.46, sub: 0.22, noise: 0.08 },
    };
    return S[style] || S.brass;
  }

  _fartVoice(t, spec, o = {}) {
    const ctx = this.ctx;
    const dur = spec.dur * (o.durMul || 1);
    const pitchMul = o.pitchMul || 1;
    const gain = (o.gainMul != null ? o.gainMul : 1) * spec.gain;
    const out = this.route('sfx', gain, o.pan != null ? o.pan : -0.18, spec.rev != null ? spec.rev : 0.07);
    const src = ctx.createOscillator(); src.type = o.wave || 'sawtooth';
    const f0 = spec.freqs[0][1] * pitchMul;
    src.frequency.setValueAtTime(f0, t);
    for (let i = 1; i < spec.freqs.length; i++) {
      const [pt, fv] = spec.freqs[i];
      src.frequency.exponentialRampToValueAtTime(Math.max(20, fv * pitchMul), t + pt * dur);
    }
    // slow wobble
    if (spec.wob) {
      const lfo = ctx.createOscillator(); lfo.frequency.value = spec.wob * (o.wobMul || 1);
      const lg = ctx.createGain(); lg.gain.setValueAtTime(spec.wobC * 0.3, t); lg.gain.linearRampToValueAtTime(spec.wobC, t + dur * 0.35);
      lfo.connect(lg); lg.connect(src.detune); lfo.start(t); lfo.stop(t + dur + 0.1);
    }
    const shaper = ctx.createWaveShaper(); shaper.curve = this.shaperCurve; shaper.oversample = '2x';
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(spec.bp * pitchMul, t); bp.Q.value = spec.q;
    if (spec.bpSweep) { bp.frequency.exponentialRampToValueAtTime(spec.bp * 0.7 * pitchMul, t + dur); }
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(spec.lp * Math.sqrt(pitchMul), t); lp.Q.value = 0.5;
    src.connect(shaper); shaper.connect(bp); bp.connect(lp);
    // sub voice
    const sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.setValueAtTime(f0 * 0.5, t);
    for (let i = 1; i < spec.freqs.length; i++) { const [pt, fv] = spec.freqs[i]; sub.frequency.exponentialRampToValueAtTime(Math.max(15, fv * 0.5 * pitchMul), t + pt * dur); }
    const subG = ctx.createGain(); subG.gain.value = spec.sub; sub.connect(subG); subG.connect(lp);
    // flutter amp
    const amp = ctx.createGain();
    const base = 1 - spec.depth;
    amp.gain.setValueAtTime(base, t);
    const fl = ctx.createOscillator(); fl.type = 'sine'; fl.frequency.setValueAtTime(spec.flut * (o.flutMul || 1) * (0.8 + 0.25 * Math.random()), t);
    fl.frequency.linearRampToValueAtTime(spec.flut * (o.flutMul || 1) * (1.0 + 0.3 * Math.random()), t + dur);
    const flG = ctx.createGain(); flG.gain.value = spec.depth; fl.connect(flG); flG.connect(amp.gain);
    lp.connect(amp);
    // air noise
    if (spec.noise) {
      const ns = ctx.createBufferSource(); ns.buffer = this.noiseBuf; ns.loop = true;
      const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.setValueAtTime((spec.noiseSweep ? spec.noiseSweep[0] : spec.bp * 2.6), t); nf.Q.value = 1.1;
      if (spec.noiseSweep) { nf.frequency.exponentialRampToValueAtTime(spec.noiseSweep[1], t + dur * 0.5); nf.frequency.exponentialRampToValueAtTime(spec.noiseSweep[2], t + dur); }
      const ng = ctx.createGain(); ng.gain.value = spec.noise; ns.connect(nf); nf.connect(ng); ng.connect(amp);
      ns.start(t, Math.random()); ns.stop(t + dur + 0.08);
    }
    // master envelope
    const env = ctx.createGain();
    const atk = 0.014, rel = 0.07;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(1, t + atk);
    env.gain.setValueAtTime(1, t + Math.max(atk, dur - rel));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
    amp.connect(env); env.connect(out);
    src.start(t); src.stop(t + dur + 0.08); sub.start(t); sub.stop(t + dur + 0.08); fl.start(t); fl.stop(t + dur + 0.08);
    // bubbly wet blubs
    if (spec.bubbles) {
      for (let i = 0; i < spec.bubbles; i++) {
        const bt = t + 0.05 + Math.random() * dur * 0.8;
        const f = (240 + Math.random() * 260) * Math.sqrt(pitchMul);
        const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(f, bt); o2.frequency.exponentialRampToValueAtTime(f * 0.55, bt + 0.1);
        const bg = ctx.createGain(); bg.gain.setValueAtTime(0.0001, bt); bg.gain.linearRampToValueAtTime(0.2, bt + 0.008); bg.gain.exponentialRampToValueAtTime(0.0001, bt + 0.12);
        const bo = this.route('sfx', gain * 0.55, o.pan != null ? o.pan : -0.15, 0.15); o2.connect(bg); bg.connect(bo); o2.start(bt); o2.stop(bt + 0.15);
      }
    }
  }

  _tootBlip(t, freq, dur = 0.22, gain = 0.3, pan = -0.12) {
    const ctx = this.ctx;
    const out = this.route('sfx', gain, pan, 0.1);
    const src = ctx.createOscillator(); src.type = 'sawtooth';
    src.frequency.setValueAtTime(freq * 0.94, t);
    src.frequency.linearRampToValueAtTime(freq * 1.06, t + 0.03);
    src.frequency.linearRampToValueAtTime(freq, t + 0.1);
    src.frequency.linearRampToValueAtTime(freq * 0.95, t + dur);
    const shaper = ctx.createWaveShaper(); shaper.curve = this.shaperCurve;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(clamp(freq * 2.1, 320, 1900), t); bp.Q.value = 1.6;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
    src.connect(shaper); shaper.connect(bp); bp.connect(lp);
    const amp = ctx.createGain(); amp.gain.value = 0.62;
    const fl = ctx.createOscillator(); fl.frequency.value = 31; const flG = ctx.createGain(); flG.gain.value = 0.34; fl.connect(flG); flG.connect(amp.gain);
    lp.connect(amp);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(1, t + 0.018); env.gain.setValueAtTime(1, t + Math.max(0.03, dur - 0.06)); env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
    amp.connect(env); env.connect(out);
    src.start(t); src.stop(t + dur + 0.08); fl.start(t); fl.stop(t + dur + 0.08);
    // tiny air puff
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = clamp(freq * 3.4, 600, 3200); nf.Q.value = 1;
    const ng = ctx.createGain(); ng.gain.value = 0.05; nf.connect(ng); ng.connect(out); this.noise(t, 0.18, nf, 1);
  }

  playFart(style, o = {}) {
    const ctx = this.ctx;
    const now = ctx.currentTime + (o.delay || 0);
    if (style === 'double') {
      const s1 = this._fartSpec('brass'); this._fartVoice(now, { ...s1, dur: 0.2, freqs: [[0, 215], [0.4, 150], [1, 125]], flut: 36, depth: 0.35, gain: 0.42, bubbles: 0 }, o);
      const s2 = this._fartSpec('brass'); this._fartVoice(now + 0.3, { ...s2, dur: 0.48, freqs: [[0, 160], [0.3, 118], [1, 74]], flut: 27, gain: 0.48 }, o);
      return;
    }
    if (style === 'squeakLong') {
      const seq = [[0, 0.95, 0.3], [0.22, 1.1, 0.28], [0.44, 1.32, 0.5]];
      const base = this._fartSpec('squeak');
      for (const [dt, pm, durMul] of seq) this._fartVoice(now + dt, { ...base, dur: base.dur * (durMul / 0.34) }, { ...o, pitchMul: pm, wobMul: 1 });
      return;
    }
    if (style === 'tootsymphony') {
      // handled separately
      return;
    }
    const spec = this._fartSpec(style);
    this._fartVoice(now, spec, o);
    if (style === 'brassLong' || style === 'brassBig' || style === 'rocketLong' || style === 'wetLong' || style === 'funkLong') {
      // little "extra" sputter for mega toots
      const s2 = this._fartSpec(style === 'funkLong' ? 'funk' : 'brass');
      this._fartVoice(now + spec.dur * 0.78, { ...s2, dur: 0.2, freqs: [[0, 210], [0.5, 130], [1, 95]], flut: 38, gain: 0.28 }, { ...o, pitchMul: 1.25 });
      this.pling(now + spec.dur + 0.02, 'sparkle', 0.16);
    }
  }

  _tootTune(t, notes, gain = 0.28) {
    const freqs = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0 };
    for (const n of notes) this._tootBlip(t + n[0], freqs[n[1]] || 260, n[2], gain * (n[3] || 1), -0.12);
  }

  // ================= small sfx helpers =================
  pling(t, kind = 'chime', gain = 0.2, pan = 0) {
    if (kind === 'chime') {
      this.pluck(t, mtof(84), { timbre: 'glock', gain, pan, rev: 0.35, bus: 'sfx' });
      this.pluck(t + 0.07, mtof(88), { timbre: 'glock', gain: gain * 0.8, pan, rev: 0.35, bus: 'sfx' });
    } else if (kind === 'sparkle') {
      const scale = this._noteScale, base = this._baseMidi + 12;
      for (let i = 0; i < 4; i++) this.pluck(t + i * 0.045, mtof(base + scale[(i * 2) % scale.length] + 12 * (i > 2 ? 1 : 0)), { timbre: 'glock', gain: gain * (1 - i * 0.12), pan: pan + i * 0.1, rev: 0.4, bus: 'sfx' });
    } else if (kind === 'down') {
      [mtof(81), mtof(77), mtof(72)].forEach((f, i) => this.pluck(t + i * 0.08, f, { timbre: 'glock', gain: gain * (1 - i * 0.15), pan, rev: 0.4, bus: 'sfx' }));
    }
  }

  poppy(t, freq = 600, gain = 0.2, pan = 0, dur = 0.09) {
    const ctx = this.ctx;
    const out = this.route('sfx', gain, pan, 0.12);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.25, t); o.frequency.exponentialRampToValueAtTime(freq * 0.72, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.03);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.06);
    // airy click
    const nf = ctx.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = 1800; const ng = ctx.createGain(); ng.gain.value = 0.22; nf.connect(ng); ng.connect(out); this.noise(t, 0.035, nf, 1);
  }

  whoosh(t, dur = 0.5, f0 = 350, f1 = 1900, gain = 0.2, pan = 0, rev = 0.15) {
    const ctx = this.ctx;
    const out = this.route('sfx', gain, pan, rev);
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6); f.frequency.exponentialRampToValueAtTime(f0 * 0.8, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(out); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  arp(t, notes, o = {}) {
    const step = o.step || 0.065, timbre = o.timbre || 'glock', gain = o.gain || 0.2, dur = o.dur || 0.5, pan = o.pan || 0, rev = o.rev != null ? o.rev : 0.35, bus = o.bus || 'sfx';
    notes.forEach((m, i) => this.pluck(t + i * step, typeof m === 'string' ? mtof(0) : mtof(m), { timbre, gain: gain * (o.decay ? Math.pow(o.decay, i) : 1), dur, pan: pan + (o.spread ? (i / Math.max(1, notes.length - 1) - 0.5) * o.spread : 0), rev, bus }));
  }

  hee(t, f0, dur, gain, pan) {
    const ctx = this.ctx;
    const out = this.route('sfx', gain, pan, 0.1);
    const osc = ctx.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(f0 * 0.92, t); osc.frequency.linearRampToValueAtTime(f0 * 1.12, t + dur * 0.35); osc.frequency.exponentialRampToValueAtTime(f0 * 0.86, t + dur);
    const b1 = ctx.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = clamp(f0 * 1.45, 700, 2200); b1.Q.value = 2.2;
    const b2 = ctx.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = clamp(f0 * 3.1, 1500, 4200); b2.Q.value = 3.0;
    const g1 = ctx.createGain(); g1.gain.value = 1.0; const g2 = ctx.createGain(); g2.gain.value = 0.35;
    const mix = ctx.createGain();
    osc.connect(b1); b1.connect(g1); g1.connect(mix); osc.connect(b2); b2.connect(g2); g2.connect(mix);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(1, t + 0.012); env.gain.setValueAtTime(0.85, t + dur * 0.55); env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.03);
    mix.connect(env); env.connect(out); osc.start(t); osc.stop(t + dur + 0.08);
    // breathy consonant
    const nf = ctx.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = 3200; const ng = ctx.createGain(); ng.gain.value = 0.08; nf.connect(ng); ng.connect(out); this.noise(t, 0.05, nf, 1);
  }

  giggle(t, o = {}) {
    const pitch = o.pitch || 1, n = o.n || 5, speed = o.speed || 1, gain = o.gain != null ? o.gain : 0.2, pan = o.pan || 0;
    const pat = [0, 2, 4, 2, 0, 3, 5, 2];
    for (let i = 0; i < n; i++) {
      const ts = t + i * (0.088 / speed) + (i === 0 ? 0 : 0.004);
      const f = 620 * pitch * Math.pow(2, pat[i % pat.length] / 12);
      this.hee(ts, f, (i === n - 1 ? 0.11 : 0.068) / speed, gain * (i === 0 ? 1 : 0.86 + 0.1 * Math.sin(i * 1.7)), pan);
    }
  }

  // ================= event mapping =================
  handle(ev) {
    if (!this.ctx || !this.ready) return;
    if (this.ctx.state !== 'running') return;
    try { this._handle(ev); } catch (e) { /* audio errors should never stop play */ }
  }

  _handle(ev) {
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.005;
    switch (ev.type) {
      case 'tap': {
        if (now - this._lastTap < 0.018) return;
        this._lastTap = now;
        const scale = this._noteScale;
        const deg = scale[ev.pitch % scale.length];
        const oct = (ev.pitch % 4 === 3) ? 24 : 12;
        const midi = this._baseMidi + deg + oct;
        const pan = this.panForX(ev.x);
        const timbre = this.land === 'sky' ? 'glock' : this.land === 'castle' ? 'celesta' : this.land === 'disco' ? 'synth' : this.land === 'lagoon' ? 'steel' : 'marimba';
        this.pluck(now, mtof(midi), { timbre, gain: 0.13, dur: 0.42, pan, rev: 0.25, bus: 'sfx' });
        this.poppy(now, mtof(midi) * 1.8, 0.09, pan, 0.06);
        break;
      }
      case 'softTap': {
        const scale = this._noteScale; const midi = 72 + scale[ev.pitch % scale.length] + (ev.pitch > 5 ? 12 : 0);
        this.pluck(now, mtof(midi), { timbre: 'musicbox', gain: 0.09, dur: 0.9, pan: this.panForX(ev.x), rev: 0.5, bus: 'sfx' });
        break;
      }
      case 'pop': {
        const scale = this._noteScale;
        const midi = this._baseMidi + scale[ev.pitch % scale.length] + (ev.pitch % 2 ? 12 : 0);
        const f = mtof(midi);
        const pan = this.panForX(ev.x);
        this.poppy(now, f, ev.special === 'dream' ? 0.22 : 0.19, pan, 0.1);
        if (ev.special === 'dream') {
          this.arp(now + 0.02, [midi, midi + 4, midi + 7, midi + 12], { step: 0.055, timbre: 'celesta', gain: 0.15, dur: 0.7, pan, rev: 0.45 });
        } else if (ev.special === 'star') {
          this.pluck(now + 0.03, mtof(midi + 12), { timbre: 'glock', gain: 0.11, dur: 0.7, pan, rev: 0.45 });
        }
        break;
      }
      case 'trailNote': {
        const scale = this._noteScale;
        const midi = 72 + scale[Math.floor(Math.random() * scale.length)] + (Math.random() < 0.4 ? 12 : 0);
        const pan = this.panForX(ev.x);
        const timbre = this.land === 'sky' ? 'harp' : this.land === 'disco' ? 'synth' : this.land === 'castle' ? 'musicbox' : 'harp';
        this.pluck(now, mtof(midi), { timbre, gain: 0.075, dur: 0.45, pan, rev: 0.3, bus: 'sfx' });
        break;
      }
      case 'horn': {
        const pan = this.panForX(ev.x);
        const base = this._baseMidi;
        const scale = this._noteScale;
        const tim = ev.land === 'sky' ? 'glock' : ev.land === 'castle' ? 'celesta' : ev.land === 'disco' ? 'synth' : ev.land === 'lagoon' ? 'steel' : 'glock';
        const notes = [0, 1, 2, 3, 4, 5].map((i) => base + 12 + scale[(i + 1) % scale.length] + Math.floor(i / 3) * 12);
        if (ev.mega) notes.push(base + 24, base + 31, base + 36);
        this.arp(now, notes, { step: 0.052, timbre: tim, gain: 0.19, dur: 0.75, pan, rev: 0.42, spread: 0.4 });
        this.whoosh(now, 0.5, 500, 3200, 0.1, pan, 0.3);
        if (ev.land === 'lagoon') { for (let i = 0; i < 4; i++) this.poppy(now + 0.1 + i * 0.06, 760 + i * 140, 0.1, pan, 0.08); }
        if (ev.land === 'disco') { this.pluck(now, mtof(base + 12), { timbre: 'synth', gain: 0.15, dur: 0.4, pan, rev: 0.2 }); }
        if (ev.mega) { this.giggle(now + 0.3, { pitch: 1.05, n: 4, gain: 0.13, pan: 0 }); }
        break;
      }
      case 'rump': {
        if (now - this._lastFart < 0.045) return;
        this._lastFart = now;
        const pan = this.panForX(ev.x);
        this.playFart(ev.style, { pan });
        if (ev.mega) this.pling(now + 0.2, 'sparkle', 0.15);
        break;
      }
      case 'giggle': {
        const pan = this.panForX(ev.x) * 0.5;
        if (ev.kind === 'toot') this.giggle(now, { pitch: ev.land === 'castle' ? 1.12 : 1.0, n: 5, gain: 0.17, pan });
        else if (ev.kind === 'belly') this.giggle(now, { pitch: 1.08, n: 6, speed: 1.1, gain: 0.2, pan });
        else this.giggle(now, { pitch: 1.18, n: 3, speed: 1.15, gain: 0.15, pan });
        break;
      }
      case 'friend': {
        const p = ev.palette === 'peach' ? 0.92 : 1.14;
        this.giggle(now, { pitch: p, n: 4, speed: 1.1, gain: 0.16, pan: this.panForX(ev.x) });
        const scale = this._noteScale;
        this.pluck(now + 0.05, mtof(72 + scale[(ev.index * 2 + 1) % scale.length] + 12), { timbre: 'glock', gain: 0.14, dur: 0.6, pan: this.panForX(ev.x), rev: 0.4 });
        break;
      }
      case 'tootsymphony': {
        const round = ev.round || 1;
        this.poppy(now, 300, 0.1, -0.1, 0.08);
        if (round === 1) this._tootTune(now + 0.1, [[0, 'C4', 0.32, 1], [0.48, 'D4', 0.32, 1], [0.96, 'E4', 0.32, 1], [1.52, 'G4', 0.62, 1.15]], 0.3);
        else if (round === 2) this._tootTune(now + 0.1, [[0, 'C4', 0.26, 1], [0.4, 'C4', 0.26, 0.9], [0.82, 'D4', 0.26, 1], [1.24, 'G4', 0.26, 1.05], [1.72, 'E4', 0.26, 0.95], [2.2, 'C5', 0.5, 1.1]], 0.3);
        else this._tootTune(now + 0.1, [[0, 'C4', 0.24, 1], [0.36, 'D4', 0.24, 1], [0.72, 'E4', 0.24, 1], [1.08, 'G4', 0.24, 1.05], [1.44, 'A4', 0.24, 1.05], [1.8, 'G4', 0.24, 0.95], [2.16, 'E4', 0.24, 1], [2.54, 'C5', 0.54, 1.15]], 0.3);
        break;
      }
      case 'tootSolo': {
        const times = [0.04, 0.42, 0.76, 1.1, 1.44, 1.78, 2.12];
        const freqs = [220, 220, 261.63, 293.66, 329.63, 293.66, 440];
        const durs = [0.22, 0.2, 0.22, 0.22, 0.22, 0.22, 0.52];
        times.forEach((t, i) => this._tootBlip(now + t, freqs[i], durs[i], i === 6 ? 0.34 : 0.26, -0.12));
        this.pluck(now, mtof(62), { timbre: 'synth', gain: 0.14, dur: 0.3, pan: 0.1, rev: 0.15 });
        break;
      }
      case 'wish': {
        const pan = this.panForX(ev.x);
        this.poppy(now, 420, 0.1, pan, 0.07);
        const map = {
          'meadow:bubbles': () => { this.arp(now + 0.03, [72, 76, 79, 84, 88], { step: 0.05, timbre: 'glock', gain: 0.14, dur: 0.6, rev: 0.45 }); this.whoosh(now, 0.5, 400, 1800, 0.1, 0, 0.2); },
          'meadow:rainbow': () => { this.arp(now + 0.05, [60, 64, 67, 72, 76, 79, 84], { step: 0.07, timbre: 'harp', gain: 0.16, dur: 0.9, rev: 0.5, spread: 0.6 }); this.whoosh(now, 1.0, 500, 2600, 0.12, 0, 0.3); },
          'meadow:toot': () => { this.pluck(now + 0.1, mtof(76), { timbre: 'marimba', gain: 0.12, dur: 0.4, rev: 0.3 }); },
          'lagoon:splash': () => {}, // handled by splash event
          'lagoon:bigbubble': () => { this.pluck(now, mtof(72), { timbre: 'steel', gain: 0.12, dur: 0.7, rev: 0.4 }); this.whoosh(now, 0.8, 300, 1200, 0.08, 0, 0.3); },
          'sky:stars': () => { this.arp(now + 0.05, [86, 83, 79, 76, 79, 86, 91], { step: 0.05, timbre: 'glock', gain: 0.14, dur: 0.8, rev: 0.5, spread: 0.6 }); },
          'sky:cloudhop': () => {},
          'sky:slide': () => { this.arp(now + 0.1, [74, 76, 79, 81, 84], { step: 0.06, timbre: 'harp', gain: 0.14, dur: 0.6, rev: 0.4 }); },
          'disco:dance': () => { this.stab(now, [62, 65, 69, 72], 0.2, 0.26); this.arp(now + 0.08, [74, 77, 81, 86], { step: 0.055, timbre: 'synth', gain: 0.16, dur: 0.35, rev: 0.2, delay: 0.2 }); this.whoosh(now, 0.7, 600, 3600, 0.12, 0, 0.2); },
          'disco:parade': () => { this._paradeTune(now + 0.1); },
          'disco:toot': () => {},
          'castle:stars': () => {},
          'castle:dreams': () => { this.arp(now + 0.05, [72, 76, 79, 84, 81, 88], { step: 0.075, timbre: 'musicbox', gain: 0.15, dur: 1.2, rev: 0.55 }); },
          'castle:toot': () => {},
        };
        if (map[ev.land + ':' + ev.id]) map[ev.land + ':' + ev.id]();
        break;
      }
      case 'confetti': this.whoosh(now, 0.25, 700, 2600, 0.08, 0, 0.1); break;
      case 'bigBubbleStart': {
        this.whoosh(now, 1.0, 260, 900, 0.1, 0, 0.3);
        this.arp(now, [72, 79, 84, 88], { step: 0.09, timbre: 'glock', gain: 0.09, dur: 1.0, rev: 0.5 });
        break;
      }
      case 'bigBubblePop': {
        this.poppy(now, 150, 0.34, 0, 0.22);
        this.whoosh(now, 0.4, 2200, 500, 0.16, 0, 0.3);
        this.arp(now + 0.03, [79, 84, 88, 91, 96], { step: 0.045, timbre: 'glock', gain: 0.16, dur: 0.8, rev: 0.5, spread: 0.5 });
        break;
      }
      case 'splash': {
        const pan = this.panForX(ev.x);
        this.whoosh(now, 0.6, 900, 2400, 0.26, pan, 0.2);
        const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1100; nf.Q.value = 0.7;
        const out = this.route('sfx', 0.28, pan, 0.15); nf.connect(out); const ng = this._envGain(now, 0.01, 0.08, 0.36, 1); ng.connect(nf); this.noise(now, 0.5, ng, 1);
        for (let i = 0; i < 6; i++) this.poppy(now + 0.08 + i * 0.055, 900 + Math.random() * 800, 0.12, pan + (i - 3) * 0.1, 0.08);
        break;
      }
      case 'fishJump': for (let i = 0; i < (ev.count || 3); i++) this.poppy(now + 0.05 + i * 0.16, 500 + i * 120, 0.14, (i - 1) * 0.3, 0.1); break;
      case 'cloudPuff': this.poppy(now, 240, 0.2, 0, 0.14); this.whoosh(now, 0.35, 500, 1600, 0.1, 0, 0.2); break;
      case 'slideWhoosh': {
        this.whoosh(now, 1.1, 400, 2400, 0.18, -0.2, 0.3);
        // slide whistle "wheee"
        const o = ctx.createOscillator(); o.type = 'sine'; const out = this.route('sfx', 0.15, 0, 0.4);
        o.frequency.setValueAtTime(1150, now); o.frequency.exponentialRampToValueAtTime(520, now + 1.2);
        const lfo = ctx.createOscillator(); lfo.frequency.value = 6.5; const lg = ctx.createGain(); lg.gain.value = 22; lfo.connect(lg); lg.connect(o.detune); lfo.start(now); lfo.stop(now + 1.5);
        const g = this._envGain(now, 0.08, 0.75, 0.35, 1); g.connect(out); o.connect(g); o.start(now); o.stop(now + 1.3);
        break;
      }
      case 'surfStart': {
        this.whoosh(now, Math.max(0.6, ev.dur || 1.1), 500, 2800, 0.18, 0, 0.3);
        const o = ctx.createOscillator(); o.type = 'sine'; const out = this.route('sfx', 0.1, 0, 0.35); const dur = ev.dur || 1.0;
        o.frequency.setValueAtTime(980, now); o.frequency.linearRampToValueAtTime(650, now + 0.14);
        o.frequency.linearRampToValueAtTime(1200, now + dur * 0.55); o.frequency.exponentialRampToValueAtTime(600, now + dur);
        const g = this._envGain(now, 0.05, dur * 0.7, 0.25, 1); g.connect(out); o.connect(g); o.start(now); o.stop(now + dur + 0.4);
        break;
      }
      case 'spotlight': {
        this.stab(now, [62, 65, 69, 72], 0.25, 0.22);
        this.pluck(now + 0.02, mtof(86), { timbre: 'glock', gain: 0.12, dur: 0.7, rev: 0.4 });
        break;
      }
      case 'castleStars': {
        [0, 0.55, 1.15].forEach((dt, i) => {
          this.whoosh(now + dt, 0.8, 500, 2800, 0.1, 0.2 - i * 0.2, 0.35);
          this.arp(now + dt + 0.1, [84, 88, 91, 96, 93, 91, 96, 100].map((m) => this._baseMidi + (m - 84)), { step: 0.075, timbre: 'musicbox', gain: 0.14, dur: 1.2, rev: 0.55, pan: 0.15 - i * 0.15 });
        });
        break;
      }
      case 'unlock': {
        const fan = [72, 76, 79, 84, 88, 91];
        this.arp(now, fan, { step: 0.085, timbre: 'glock', gain: 0.22, dur: 1.0, rev: 0.5, spread: 0.5 });
        this.arp(now + 0.5, [84, 88, 91, 96], { step: 0.06, timbre: 'celesta', gain: 0.17, dur: 1.2, rev: 0.55 });
        this.whoosh(now, 0.9, 400, 3000, 0.12, 0, 0.3);
        this.kick(now + 0.02, 0.22, 'sfx');
        break;
      }
      case 'tuck': {
        this.pluck(now, mtof(81), { timbre: 'musicbox', gain: 0.12, dur: 1.2, rev: 0.55 });
        this.pluck(now + 0.35, mtof(76), { timbre: 'musicbox', gain: 0.11, dur: 1.3, rev: 0.55 });
        this.whoosh(now, 0.8, 700, 250, 0.06, 0, 0.3);
        break;
      }
      case 'windDown': {
        [79, 76, 74, 71, 67].forEach((m, i) => this.pluck(now + i * 0.36, mtof(m - 12), { timbre: 'musicbox', gain: 0.11, dur: 1.6, rev: 0.55, bus: 'sfx' }));
        this.whoosh(now, 1.8, 800, 240, 0.08, 0, 0.3);
        break;
      }
      case 'asleep': {
        this.arp(now + 0.2, [77, 72, 69], { step: 0.42, timbre: 'musicbox', gain: 0.1, dur: 2.0, rev: 0.6 });
        break;
      }
      case 'wake': {
        this.arp(now, [60, 64, 67, 72, 76, 79, 84, 88], { step: 0.065, timbre: 'glock', gain: 0.22, dur: 1.0, rev: 0.45, spread: 0.5 });
        this.whoosh(now, 1.0, 350, 2800, 0.14, 0, 0.3);
        // bird-like chirps
        for (let i = 0; i < 4; i++) {
          const bt = now + 0.25 + i * 0.16;
          const o = ctx.createOscillator(); o.type = 'sine'; const g = ctx.createGain();
          const base = 2300 + (i % 2) * 420;
          o.frequency.setValueAtTime(base, bt); o.frequency.exponentialRampToValueAtTime(base * 1.35, bt + 0.06); o.frequency.exponentialRampToValueAtTime(base * 0.95, bt + 0.13);
          g.gain.setValueAtTime(0.0001, bt); g.gain.linearRampToValueAtTime(0.09, bt + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, bt + 0.16);
          const so = this.route('sfx', 0.5, (i - 1.5) * 0.25, 0.3); o.connect(g); g.connect(so); o.start(bt); o.stop(bt + 0.2);
        }
        break;
      }
      case 'travel': {
        this.whoosh(now, 0.5, 500, 2400, 0.13, 0, 0.25);
        break;
      }
      case 'arrive': {
        const base = this._baseMidi;
        this.arp(now + 0.05, [base, base + 7, base + 12, base + 16, base + 19], { step: 0.055, timbre: 'glock', gain: 0.17, dur: 0.8, rev: 0.45, spread: 0.5 });
        this.poppy(now, 520, 0.16, 0, 0.09);
        break;
      }
      case 'atlasOpen': {
        this.whoosh(now, 0.32, 600, 2200, 0.11, 0.3, 0.2);
        this.pluck(now + 0.03, mtof(84), { timbre: 'glock', gain: 0.14, dur: 0.5, rev: 0.4 });
        this.pluck(now + 0.09, mtof(91), { timbre: 'glock', gain: 0.11, dur: 0.5, rev: 0.4 });
        break;
      }
      case 'atlasClose': this.poppy(now, 380, 0.13, 0.2, 0.08); break;
      case 'uiPop': this.poppy(now, 500, 0.11, 0.2, 0.06); break;
      case 'tuck': break;
      case 'surprise': if (ev.kind === 'combo') { this.arp(now, [72, 76, 79, 84, 88, 91, 96], { step: 0.05, timbre: 'glock', gain: 0.17, dur: 0.8, rev: 0.5, spread: 0.5 }); } break;
      default: break;
    }
  }

  stab(t, midiNotes, dur = 0.2, gain = 0.2) {
    for (const m of midiNotes) {
      const f = mtof(m);
      const out = this.route('sfx', gain, 0.1, 0.2, 0.15);
      const g = this._envGain(t, 0.008, 0.015, dur, 1); g.connect(out);
      const filt = this.ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = Math.min(5000, f * 6); filt.Q.value = 1.5; filt.connect(g);
      this.osc('sawtooth', f, t, dur + 0.1, filt);
      this.osc('square', f * 0.5, t, dur + 0.1, filt);
    }
  }

  _paradeTune(t) {
    // jaunty little marching tune in D major
    const song = [[0, 66, 0.2], [0.22, 69, 0.2], [0.44, 74, 0.3], [0.8, 69, 0.2], [1.02, 71, 0.2], [1.24, 73, 0.2], [1.46, 74, 0.34], [1.86, 74, 0.2], [2.08, 78, 0.2], [2.3, 76, 0.2], [2.52, 74, 0.2], [2.74, 73, 0.2], [2.96, 69, 0.2], [3.18, 71, 0.2], [3.4, 69, 0.22], [3.68, 66, 0.4]];
    for (const [dt, m, dur] of song) {
      this.pluck(t + dt, mtof(m), { timbre: 'steel', gain: 0.2, dur: 0.5, pan: -0.1, rev: 0.3, delay: 0.1 });
      this.pluck(t + dt, mtof(m - 12), { timbre: 'marimba', gain: 0.1, dur: 0.4, pan: 0.15, rev: 0.2 });
    }
    for (let i = 0; i < 16; i++) {
      const bt = t + i * 0.29;
      if (i % 2 === 0) this.kick(bt, 0.22, 'sfx'); else this.wood(bt, 1100, 0.14, 0.2);
      this.wood(bt + 0.145, 760, 0.08, -0.2);
    }
    // tiny toots on every other beat
    for (let i = 0; i < 6; i++) this._tootBlip(t + 0.3 + i * 0.58, [330, 330, 392, 440, 392, 523][i], 0.18, 0.12, 0.25);
  }

  // ================= music sequencer =================
  startMusic() {
    if (this.startedMusic || !this.ctx) return;
    this.startedMusic = true;
    this.musicStep = 0;
    this.nextStepTime = this.ctx.currentTime + 0.12;
    this._schedTimer = setInterval(() => this._scheduler(), 30);
  }

  _scheduler() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.paused) return;
    const tr = TRACKS[this.land] || TRACKS.meadow;
    const stepDur = 60 / tr.bpm / 4;
    if (this.nextStepTime < ctx.currentTime - 0.5) this.nextStepTime = ctx.currentTime + 0.05;
    let guard = 0;
    while (this.nextStepTime < ctx.currentTime + 0.16 && guard++ < 24) {
      let when = Math.max(this.nextStepTime, ctx.currentTime + 0.01);
      const stepsPerBar = tr.stepsPerBar;
      const s = this.musicStep % (stepsPerBar * tr.bars);
      const bar = Math.floor(s / stepsPerBar);
      const st = s % stepsPerBar;
      if (tr.swing && st % 2 === 1) when += stepDur * tr.swing;
      try { this._playStep(tr, bar, st, when, stepDur); } catch (e) { /* never let one voice stall the music */ }
      this.nextStepTime += stepDur;
      this.musicStep++;
    }
  }

  _playStep(tr, bar, st, t, stepDur) {
    const beat = st / 4; // 16th steps per beat; for waltz 12 steps = 3 beats
    const chord = tr.chords[bar % tr.chords.length];
    const root = tr.bass[bar % tr.bass.length];
    const melody = tr.melody[bar % tr.melody.length];
    const drows = TRACKS[this.land] || tr;
    const land = this._trackLand(tr);
    // --- drums ---
    if (tr.drums === 'meadow') {
      if (st === 0 || st === 8) this.kick(t, 0.17, 'music');
      if (st % 2 === 0) this.shaker(t, st % 4 === 2 ? 0.045 : 0.028, 0.04);
      if (st === 4 || st === 12) this.clap(t, 0.055);
    } else if (tr.drums === 'lagoon') {
      if (st === 0 || st === 8) this.kick(t, 0.15, 'music');
      if (st === 4 || st === 12) this.wood(t, 880, 0.11, 0.25);
      if (st === 2 || st === 6 || st === 10 || st === 14) this.wood(t, 620, 0.09, -0.25);
      this.shaker(t, st % 4 === 0 ? 0.035 : 0.052, 0.03);
    } else if (tr.drums === 'sky') {
      if (st === 0 || st === 10) this.kick(t, 0.12, 'music');
      if (st === 4 || st === 12) this.shaker(t, 0.04, 0.09);
      if (st % 4 === 2) this.hat(t, 0.035, 0.05, 0.3);
    } else if (tr.drums === 'disco') {
      if (st % 4 === 0) this.kick(t, 0.32, 'music');
      if (st === 4 || st === 12) this.clap(t, 0.2);
      if (st % 4 === 2) this.hat(t, 0.09, 0.07, 0.25);
      if (st % 2 === 1) this.hat(t, 0.04, 0.025, -0.2);
      if (st === 0 || st === 6 || st === 10) this.shaker(t, 0.04, 0.03);
    } else if (tr.drums === 'castle') {
      if (st === 0) this.wood(t, 660, 0.04, 0.2);
      if (st === 6) this.shaker(t, 0.025, 0.06);
    }
    // --- bass ---
    if ((tr.bassPat || [0, 8]).includes(st)) {
      let f = mtof(root);
      if (land === 'disco') {
        const pat = this.musicStep % 16;
        const mult = [0, 0, 0, 0, 0, 0, 12, 0, 0, 0, 0, 12, 0, 7, 0, 12][pat];
        f = mtof(root + mult);
        this.bass(t, f, stepDur * 1.4, { gain: 0.24, cutoff: 520 });
      } else if (land === 'meadow') {
        this.bass(t, f, stepDur * 2.0, { gain: 0.16 });
      } else if (land === 'lagoon') {
        this.bass(t, f, stepDur * 1.5, { gain: 0.19, cutoff: 480 });
      } else if (land === 'sky') {
        this.bass(t, f, stepDur * 4.5, { gain: 0.15 });
      } else {
        this.bass(t, f, stepDur * 5.0, { gain: 0.13 });
      }
    }
    // --- pad / chords ---
    const barLen = stepDur * tr.stepsPerBar;
    if (st === 0) {
      if (tr.pad === 'soft') this.pad(t, chord, barLen * 0.92, { gain: 0.045, cutoff: 950, rev: 0.35, bus: 'music' });
      else if (tr.pad === 'airy') this.pad(t, chord.map((m) => m + 12), barLen * 0.95, { gain: 0.04, cutoff: 1700, rev: 0.4, type: 'sine', bus: 'music' });
      else if (tr.pad === 'pad') this.pad(t, chord, barLen * 0.7, { gain: 0.045, cutoff: 1300, rev: 0.2, type: 'sawtooth', bus: 'music' });
      else if (tr.pad === 'warm') this.pad(t, chord, barLen * 0.95, { gain: 0.05, cutoff: 820, rev: 0.45, bus: 'music' });
    }
    // --- arps / comping ---
    if (land === 'meadow') {
      if (st % 4 === 2) this.pluck(t, mtof(chord[(st / 2) % 3 | 0] + 12), { timbre: 'marimba', gain: 0.055, dur: 0.5, pan: -0.2, rev: 0.3, bus: 'music' });
    } else if (land === 'lagoon') {
      if (st === 2 || st === 6 || st === 10 || st === 14) this.pluck(t, mtof(chord[(st / 4) % 3 | 0] + 12), { timbre: 'steel', gain: 0.075, dur: 0.45, pan: 0.25, rev: 0.3, bus: 'music' });
    } else if (land === 'sky') {
      const arpPat = [0, 1, 2, 1, 0, 2, 1, 2];
      if (st % 2 === 0) {
        const idx = arpPat[(st / 2) % 8];
        this.pluck(t, mtof(chord[idx] + 12 + (st % 8 === 6 ? 12 : 0)), { timbre: 'harp', gain: 0.085, dur: 0.7, pan: (st % 4 === 0 ? -0.3 : 0.3), rev: 0.4, bus: 'music' });
      }
    } else if (land === 'disco') {
      const party = this.musicStep % 16;
      if ([2, 6, 10, 14].includes(st)) {
        for (const m of chord) this.pluck(t, mtof(m + 12), { timbre: 'synth', gain: 0.055, dur: 0.22, pan: 0.2, rev: 0.18, delay: 0.12, bus: 'music' });
      }
      if (st % 2 === 0 && this._partyBoost()) this.pluck(t, mtof(chord[st % chord.length] + 24), { timbre: 'glock', gain: 0.05, dur: 0.3, pan: -0.25, rev: 0.3, bus: 'music' });
    } else if (land === 'castle') {
      if (st === 0) {
        // waltz: bass on 1, chord pluck on 2 and 3 (steps 4 and 8)
      }
      if (st === 4 || st === 8) {
        for (let i = 0; i < chord.length; i++) this.pluck(t + i * 0.005, mtof(chord[i]), { timbre: 'musicbox', gain: 0.042, dur: 1.0, pan: (i - 1) * 0.25, rev: 0.5, bus: 'music' });
      }
    }
    // --- melody ---
    if (melody && melody[st] != null) {
      const m = melody[st];
      if (land === 'meadow') {
        this.pluck(t, mtof(m), { timbre: 'marimba', gain: 0.155, dur: 0.65, pan: -0.05, rev: 0.3, bus: 'music' });
        this.pluck(t + 0.004, mtof(m + 12), { timbre: 'glock', gain: 0.055, dur: 0.5, pan: 0.2, rev: 0.4, bus: 'music' });
      } else if (land === 'lagoon') {
        this.pluck(t, mtof(m), { timbre: 'steel', gain: 0.15, dur: 0.55, pan: 0.05, rev: 0.35, bus: 'music' });
        if (st % 4 === 0) this.pluck(t + 0.006, mtof(m + 12), { timbre: 'glock', gain: 0.045, dur: 0.5, pan: -0.2, rev: 0.4, bus: 'music' });
      } else if (land === 'sky') {
        const next = nextNote(melody, st);
        const len = next.dist * stepDur * (0.85);
        this.flute(t, mtof(m + 12), Math.max(0.18, len), { gain: 0.105, pan: -0.08, rev: 0.45, bus: 'music' });
        this.pluck(t, mtof(m + 12), { timbre: 'harp', gain: 0.05, dur: 0.8, pan: 0.25, rev: 0.4, bus: 'music' });
      } else if (land === 'disco') {
        this.pluck(t, mtof(m + 12), { timbre: 'synth', gain: 0.09, dur: 0.32, pan: -0.15, rev: 0.15, delay: 0.2, bus: 'music' });
        this.pluck(t, mtof(m), { timbre: 'steel', gain: 0.095, dur: 0.35, pan: 0.1, rev: 0.2, bus: 'music' });
      } else if (land === 'castle') {
        this.pluck(t, mtof(m + 12), { timbre: 'musicbox', gain: 0.125, dur: 1.4, pan: 0.05, rev: 0.55, delay: 0.12, bus: 'music' });
        this.pluck(t + 0.008, mtof(m), { timbre: 'celesta', gain: 0.055, dur: 1.2, pan: -0.2, rev: 0.5, bus: 'music' });
      }
    }
  }

  _trackLand(tr) {
    for (const k of Object.keys(TRACKS)) if (TRACKS[k] === tr) return k;
    return this.land;
  }

  _partyBoost() { return this.land === 'disco' && this.game && this.game.state && this.game.state.discoParty > 0; }

  setSleepy(s) {
    if (this._sleepy === s) return;
    this._sleepy = s;
    if (this.ctx && this.musicBus) {
      const t = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(t);
      this.musicBus.gain.setTargetAtTime(this._musicLevel(), t, 0.5);
    }
  }
}

function nextNote(melody, st) {
  for (let d = 1; d < melody.length; d++) {
    const idx = (st + d) % melody.length;
    if (melody[idx] != null) return { dist: d };
  }
  return { dist: 4 };
}
