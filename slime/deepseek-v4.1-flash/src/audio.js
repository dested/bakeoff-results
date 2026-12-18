// Generative soundscape: everything is synthesised in the browser with WebAudio.
// No audio files, no network.

const D4 = 293.66;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const SPECIES_NOTES = [
  [5, 7, 9, 10, 8, 11],
  [3, 4, 5, 7, 6, 8],
  [0, 2, 1, 3, 2, 4],
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

function hashf(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function freqOf(degree) {
  const semi = SCALE[((degree % SCALE.length) + SCALE.length) % SCALE.length];
  return D4 * Math.pow(2, semi / 12);
}

export class Sonic {
  constructor(opts = {}) {
    this.film = !!opts.film;
    this.muted = false;
    this.ctx = null;
    this.started = false;
    this.nodes = {};
    this.beatCount = 0;
    this.nextBeat = 0;
    this.nextHeart = 0;
    this.nextSweep = 0;
    this.intensity = 0.15;
    this.targetIntensity = 0.15;
    this.rms = 0;
    this._rmsBuf = null;
    this._noise = null;
  }

  buildNoise(seconds = 2.5) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let s = 1234567;
    for (let i = 0; i < len; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      d[i] = (s / 4294967296) * 2 - 1;
    }
    return buf;
  }

  buildIR(seconds = 3.4) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let s = 987654321 + ch * 7777;
      let lp = 0;
      for (let i = 0; i < len; i++) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const n = (s / 4294967296) * 2 - 1;
        lp = lp * 0.72 + n * 0.28;
        const t = i / len;
        const env = Math.pow(1 - t, 2.6) * (1 - Math.exp(-i / (ctx.sampleRate * 0.012)));
        d[i] = lp * env * 0.9;
      }
    }
    return buf;
  }

  build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC({ latencyHint: 'playback' });
    this.ctx = ctx;
    const N = this.nodes;

    N.master = ctx.createGain();
    N.master.gain.value = 0.0;
    N.comp = ctx.createDynamicsCompressor();
    N.comp.threshold.value = -18;
    N.comp.knee.value = 18;
    N.comp.ratio.value = 3.5;
    N.comp.attack.value = 0.008;
    N.comp.release.value = 0.28;
    N.analyser = ctx.createAnalyser();
    N.analyser.fftSize = 1024;
    N.smooth = ctx.createBiquadFilter();
    N.smooth.type = 'lowpass';
    N.smooth.frequency.value = 5200;
    N.smooth.Q.value = 0.4;

    N.master.connect(N.comp);
    N.comp.connect(N.smooth);
    N.smooth.connect(N.analyser);
    N.analyser.connect(ctx.destination);

    // reverb bus
    N.reverb = ctx.createConvolver();
    N.reverb.buffer = this.buildIR(3.4);
    N.revIn = ctx.createGain();
    N.revIn.gain.value = 0.8;
    N.revOut = ctx.createGain();
    N.revOut.gain.value = 0.85;
    N.revIn.connect(N.reverb);
    N.reverb.connect(N.revOut);
    N.revOut.connect(N.master);

    // tempo echo bus
    N.delay = ctx.createDelay(1.5);
    N.delay.delayTime.value = 0.43;
    N.delayFb = ctx.createGain();
    N.delayFb.gain.value = 0.3;
    N.delayLp = ctx.createBiquadFilter();
    N.delayLp.type = 'lowpass';
    N.delayLp.frequency.value = 2300;
    N.delIn = ctx.createGain();
    N.delIn.gain.value = 0.55;
    N.delOut = ctx.createGain();
    N.delOut.gain.value = 0.5;
    N.delIn.connect(N.delay);
    N.delay.connect(N.delayLp);
    N.delayLp.connect(N.delayFb);
    N.delayFb.connect(N.delay);
    N.delayLp.connect(N.delOut);
    N.delOut.connect(N.master);

    N.noiseBuf = this.buildNoise(2.5);

    // --- pad ---
    N.padFilter = ctx.createBiquadFilter();
    N.padFilter.type = 'lowpass';
    N.padFilter.frequency.value = 480;
    N.padFilter.Q.value = 0.8;
    N.padGain = ctx.createGain();
    N.padGain.gain.value = 0.55;
    N.padFilter.connect(N.padGain);
    N.padGain.connect(N.master);
    N.padRev = ctx.createGain();
    N.padRev.gain.value = 0.55;
    N.padGain.connect(N.padRev);
    N.padRev.connect(N.revIn);

    // Dadd9 pad
    const padNotes = [
      { f: 73.416, g: 0.034, type: 'triangle', lfo: 0.061 },
      { f: 110.0, g: 0.03, type: 'sawtooth', lfo: 0.083 },
      { f: 146.83, g: 0.03, type: 'sawtooth', lfo: 0.047 },
      { f: 185.0, g: 0.024, type: 'sawtooth', lfo: 0.071 },
      { f: 220.0, g: 0.022, type: 'triangle', lfo: 0.053 },
      { f: 329.63, g: 0.014, type: 'sine', lfo: 0.091 },
    ];
    for (const note of padNotes) {
      const vg = ctx.createGain();
      vg.gain.value = note.g;
      vg.connect(N.padFilter);
      const o1 = ctx.createOscillator();
      o1.type = note.type;
      o1.frequency.value = note.f * 0.997;
      const o2 = ctx.createOscillator();
      o2.type = note.type;
      o2.frequency.value = note.f * 1.004;
      const g1 = ctx.createGain();
      g1.gain.value = 0.5;
      const g2 = ctx.createGain();
      g2.gain.value = 0.5;
      o1.connect(g1);
      o2.connect(g2);
      g1.connect(vg);
      g2.connect(vg);
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = note.lfo;
      const lfoG = ctx.createGain();
      lfoG.gain.value = note.g * 0.42;
      lfo.connect(lfoG);
      lfoG.connect(vg.gain);
      const t = ctx.currentTime;
      o1.start(t);
      o2.start(t);
      lfo.start(t);
    }

    // sub drones
    for (const [f, g] of [[36.71, 0.06], [73.42, 0.055]]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og);
      og.connect(N.master);
      o.start();
    }

    // air bed
    const air = ctx.createBufferSource();
    air.buffer = N.noiseBuf;
    air.loop = true;
    const airLp = ctx.createBiquadFilter();
    airLp.type = 'bandpass';
    airLp.frequency.value = 420;
    airLp.Q.value = 0.35;
    const airG = ctx.createGain();
    airG.gain.value = 0.05;
    air.connect(airLp);
    airLp.connect(airG);
    airG.connect(N.master);
    air.start();
    return true;
  }

  async ensure() {
    try {
      if (!this.ctx && !this.build()) return false;
      if (this.muted) return false;
      const ctx = this.ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (!this.started) this.startPadFader();
      return ctx.state === 'running';
    } catch {
      return false;
    }
  }

  startPadFader() {
    const ctx = this.ctx;
    if (!ctx) return;
    this.started = true;
    const now = ctx.currentTime;
    const g = this.nodes.master.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0.0001, g.value), now);
    g.linearRampToValueAtTime(0.82, now + (this.film ? 2.6 : 1.6));
    this.nextBeat = now + (this.film ? 0.3 : 0.8);
    this.nextHeart = now + (this.film ? 0.6 : 1.0);
    this.nextSweep = now + 0.2;
    this.beatCount = 0;
    this.intensity = 0.12;
  }

  setMuted(m) {
    this.muted = !!m;
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = this.nodes.master.gain;
    g.cancelScheduledValues(now);
    if (this.muted) {
      g.setTargetAtTime(0.0001, now, 0.06);
    } else {
      g.setTargetAtTime(0.82, now, 0.2);
    }
  }

  route(dest, pan = 0) {
    const ctx = this.ctx;
    const N = this.nodes;
    let tail = dest;
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      dest.connect(p);
      tail = p;
    }
    tail.connect(N.master);
    tail.connect(N.revIn);
    tail.connect(N.delIn);
    return tail;
  }

  pluck(freq, t, dur = 1.3, gain = 0.08, pan = 0, bright = 0.45) {
    const ctx = this.ctx;
    if (!ctx) return;
    const N = this.nodes;
    const t0 = Math.max(t, ctx.currentTime + 0.004);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain * 0.3), t0 + dur * 0.32);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(freq, t0);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(freq * 2.0, t0);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.10 + 0.16 * bright, t0);
    g2.gain.exponentialRampToValueAtTime(0.008, t0 + dur * 0.45);

    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 3.01, t0);
    const modG = ctx.createGain();
    modG.gain.setValueAtTime(freq * 0.95 * bright, t0);
    modG.gain.exponentialRampToValueAtTime(Math.max(0.01, freq * 0.02), t0 + dur * 0.45);
    mod.connect(modG);
    modG.connect(o1.frequency);

    o1.connect(env);
    o2.connect(g2);
    g2.connect(env);
    const tail = this.route(env, pan);
    const stopAt = t0 + dur + 0.08;
    for (const o of [o1, o2, mod]) {
      o.start(t0);
      o.stop(stopAt);
    }
    o1.onended = () => {
      try {
        env.disconnect();
        tail.disconnect();
      } catch {
        /* already gone */
      }
    };
  }

  swell(freqs, t, dur = 2.0, gain = 0.045, pan = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = Math.max(t, ctx.currentTime + 0.004);
    const per = gain / Math.max(1, freqs.length);
    for (const f of freqs) {
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(per, t0 + dur * 0.3);
      env.gain.linearRampToValueAtTime(per * 0.72, t0 + dur * 0.65);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      const o1 = ctx.createOscillator();
      o1.type = 'sine';
      o1.frequency.value = f;
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = f * 1.004;
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      o1.connect(env);
      o2.connect(g2);
      g2.connect(env);
      const tail = this.route(env, pan);
      const stopAt = t0 + dur + 0.05;
      o1.start(t0);
      o2.start(t0);
      o1.stop(stopAt);
      o2.stop(stopAt);
      o1.onended = () => {
        try {
          env.disconnect();
          tail.disconnect();
        } catch {
          /* noop */
        }
      };
    }
  }

  feed(t, pan = 0) {
    if (!this.ready()) return;
    const base = Math.floor(hashf(this.beatCount + 3) * 3);
    const degs = [0, 2, 4, 7, 9];
    for (let i = 0; i < 5; i++) {
      const d = degs[(base + i) % degs.length] + (i > 2 ? 12 : 0);
      this.pluck(freqOf(d), t + 0.02 + i * 0.072, 1.6 + i * 0.1, 0.07 - i * 0.004, pan * 0.6 + (i - 2) * 0.07, 0.38);
    }
    this.swell([146.83, 220.0, 293.66, 369.99], t, 2.6, 0.06, pan * 0.5);
  }

  seed(t, sp = 0, pan = 0) {
    if (!this.ready()) return;
    const set = SPECIES_NOTES[clamp(sp | 0, 0, 2)];
    const start = (this.beatCount + sp * 2) % set.length;
    const n = sp === 0 ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const deg = set[(start + i) % set.length];
      const octave = sp === 0 ? 12 : sp === 2 ? -12 : 0;
      const bright = sp === 0 ? 0.72 : sp === 1 ? 0.45 : 0.26;
      const gain = sp === 1 ? 0.078 : 0.082;
      this.pluck(freqOf(deg) * Math.pow(2, octave / 12), t + 0.02 + i * 0.105, 1.35 + i * 0.12, gain, pan * 0.7 + (i - n / 2) * 0.09, bright);
    }
    if (sp === 2) {
      this.swell([110.0, 146.83, 185.0], t, 2.0, 0.04, pan * 0.5);
    }
  }

  cut(t, pan = 0) {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const N = this.nodes;
    const t0 = Math.max(t, ctx.currentTime + 0.004);

    const sweep = (f0, f1, dur, gain, q, type) => {
      const src = ctx.createBufferSource();
      src.buffer = N.noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(f0, t0);
      f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur * 0.85);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      const tail = this.route(g, pan);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
      src.onended = () => {
        try {
          g.disconnect();
          tail.disconnect();
        } catch {
          /* noop */
        }
      };
    };
    sweep(1900, 170, 0.62, 0.15, 1.1, 'bandpass');
    sweep(5200, 900, 0.22, 0.07, 0.8, 'bandpass');

    // low thump
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(88, t0);
    o.frequency.exponentialRampToValueAtTime(40, t0 + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
    o.connect(g);
    g.connect(N.master);
    g.connect(N.revIn);
    o.start(t0);
    o.stop(t0 + 0.6);
  }

  ready() {
    return !!(this.ctx && this.ctx.state === 'running');
  }

  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  update(dt, film, filmT, intensityTarget) {
    const ctx = this.ctx;
    if (!ctx || !this.started || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const k = 1 - Math.exp(-dt * 1.6);
    this.targetIntensity = intensityTarget;
    this.intensity += (intensityTarget - this.intensity) * k;
    const I = clamp(this.intensity, 0, 1);

    if (now >= this.nextSweep) {
      const cutoff = 380 + 1050 * smooth(I) + 55 * Math.sin(filmT * 0.31);
      this.nodes.padFilter.frequency.setTargetAtTime(cutoff, now, 0.7);
      this.nextSweep = now + 0.28;
    }

    if (this.nextBeat < now - 0.35) {
      this.nextBeat = now + 0.06;
      this.beatCount += 1;
    }
    let guard = 0;
    while (this.nextBeat < now + 0.14 && guard++ < 8) {
      const t = Math.max(this.nextBeat, now + 0.02);
      const step = this.beatCount++;
      let interval;
      if (film) {
        interval = lerp(1.12, 0.31, smooth(I));
      } else {
        interval = 1.5 + hashf(step * 2.31 + 7.7) * 1.25;
      }
      const r1 = hashf(step * 3.17 + 1.3);
      const r2 = hashf(step * 5.71 + 4.9);
      const r3 = hashf(step * 7.13 + 2.2);
      let deg;
      if (film) {
        const idx = Math.floor(r1 * SCALE.length);
        deg = idx + (I > 0.6 && r2 > 0.62 ? 12 : 0);
      } else {
        deg = Math.floor(r1 * 8) + (r2 > 0.72 ? 12 : 0);
      }
      const gain = (film ? 0.028 + 0.058 * I : 0.04) * (0.75 + 0.5 * r2);
      this.pluck(freqOf(deg), t, 1.7 + r3 * 1.2, gain, Math.sin(step * 2.17) * 0.55, 0.35 + 0.3 * r3);
      if (film && I > 0.55 && r3 > 0.56) {
        this.pluck(freqOf(deg + 2), t + 0.11, 1.5, gain * 0.6, -Math.sin(step * 2.17) * 0.5, 0.5);
      }
      this.nextBeat += interval;
    }

    if (this.nextHeart < now - 0.35) this.nextHeart = now + 0.1;
    let hguard = 0;
    while (this.nextHeart < now + 0.12 && hguard++ < 4) {
      const t = Math.max(this.nextHeart, now + 0.02);
      const hg = (this.film ? 0.085 + 0.05 * I : 0.07);
      this.heartbeat(t, hg);
      this.nextHeart += film ? lerp(1.55, 0.78, smooth(I)) : 1.75;
    }
  }

  heartbeat(t, gain) {
    const ctx = this.ctx;
    const N = this.nodes;
    const t0 = Math.max(t, ctx.currentTime + 0.004);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(62, t0);
    o.frequency.exponentialRampToValueAtTime(43, t0 + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
    o.connect(g);
    g.connect(N.master);
    g.connect(N.revIn);
    o.start(t0);
    o.stop(t0 + 0.48);
  }

  measure() {
    if (!this.ctx || !this.nodes.analyser) return 0;
    try {
      const an = this.nodes.analyser;
      const buf = this._rmsBuf || (this._rmsBuf = new Float32Array(an.fftSize));
      an.getFloatTimeDomainData(buf);
      let s = 0;
      for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
      this.rms = Math.sqrt(s / buf.length);
    } catch {
      this.rms = 0;
    }
    return this.rms;
  }
}
