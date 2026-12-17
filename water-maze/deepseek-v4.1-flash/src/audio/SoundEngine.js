const MUSIC = [
  {
    chord: [73.42, 110.0, 146.83, 174.61, 261.63],
    scale: [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 783.99, 880.0],
    wet: 0.42,
  },
  {
    chord: [46.25, 92.5, 138.59, 185.0, 220.0, 277.18],
    scale: [185.0, 220.0, 246.94, 277.18, 329.63, 369.99, 440.0, 493.88, 554.37],
    wet: 0.5,
  },
  {
    chord: [65.41, 98.0, 130.81, 164.81, 196.0, 246.94],
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99],
    wet: 0.4,
  },
];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class SoundEngine {
  constructor(opts = {}) {
    this.opts = opts;
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.started = false;
    this.paletteIndex = 0;
    this.pourOn = false;
    this.masterTarget = 0.82;
    this.filmMode = false;
    this.bubbleTimer = null;
    this.lastPingAt = 0;
    this.lastPingStep = -1;
    this.pads = [];
    this.noiseSrc = [];
    this.extraTimers = [];
    this.fadeScheduled = false;
  }

  get supported() {
    return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
  }

  async unlock() {
    if (!this.supported) return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      try {
        this.ctx = new AC({ latencyHint: 'interactive' });
      } catch (e) {
        this.ctx = new AC();
      }
      this.buildGraph();
      this.ready = true;
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch (e) {
        return false;
      }
    }
    return this.ctx.state === 'running';
  }

  buildGraph() {
    const ctx = this.ctx;
    const now = ctx.currentTime;

    this.master = ctx.createGain();
    this.master.gain.value = 0.0001;
    this.master.gain.setTargetAtTime(this.masterTarget, now, 0.5);

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -20;
    this.compressor.knee.value = 24;
    this.compressor.ratio.value = 3.2;
    this.compressor.attack.value = 0.008;
    this.compressor.release.value = 0.3;

    this.master.connect(this.compressor);
    this.compressor.connect(ctx.destination);

    // reverb bus
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(2.9, 2.6);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.85;
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.master);

    this.padBus = ctx.createGain();
    this.padBus.gain.value = 1.0;
    this.padBus.connect(this.master);
    const padSend = ctx.createGain();
    padSend.gain.value = 0.55;
    this.padBus.connect(padSend);
    padSend.connect(this.reverb);

    // global pad filter with slow movement
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 980;
    this.padFilter.Q.value = 0.55;
    this.padFilter.connect(this.padBus);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 280;
    lfo.connect(lfoGain);
    lfoGain.connect(this.padFilter.frequency);
    lfo.start(now);

    // palettes
    MUSIC.forEach((mus, idx) => {
      const padGain = ctx.createGain();
      padGain.gain.value = idx === 0 ? 1 : 0.0001;
      padGain.connect(this.padFilter);
      const voices = [];
      mus.chord.forEach((freq, i) => {
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.085 : 0.048 / (1 + i * 0.12);
        g.connect(padGain);
        const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        if (pan) {
          pan.pan.value = [-0.35, 0.28, -0.16, 0.4, -0.08, 0.18][i % 6];
          g.disconnect();
          g.connect(pan);
          pan.connect(padGain);
        }
        const o1 = ctx.createOscillator();
        o1.type = 'sine';
        o1.frequency.value = freq;
        const o2 = ctx.createOscillator();
        o2.type = 'triangle';
        o2.frequency.value = freq * 2.002;
        o2.detune.value = i % 2 === 0 ? 4 : -5;
        const g2 = ctx.createGain();
        g2.gain.value = 0.22;
        const slow = ctx.createOscillator();
        slow.frequency.value = 0.055 + i * 0.017 + idx * 0.01;
        const slowG = ctx.createGain();
        slowG.gain.value = 0.026;
        slow.connect(slowG);
        slowG.connect(g.gain);
        o1.connect(g);
        o2.connect(g2);
        g2.connect(g);
        o1.start(now);
        o2.start(now);
        slow.start(now);
        voices.push(o1, o2, slow);
      });
      this.pads.push({ gain: padGain, voices });
    });

    // water bed (filtered noise)
    const noiseBuf = this.makeNoise(3.0, 'brown');
    const mkWater = (type, freq, q, level) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = type;
      filt.frequency.value = freq;
      filt.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = level;
      src.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      const send = ctx.createGain();
      send.gain.value = 0.25;
      g.connect(send);
      send.connect(this.reverb);
      src.start(now, Math.random() * 2);
      this.noiseSrc.push({ src, filt, gain: g, baseLevel: level, send });
      return filt;
    };
    this.waterLow = mkWater('bandpass', 560, 0.65, 0.014);
    this.waterHigh = mkWater('bandpass', 2400, 0.9, 0.003);
    const wfLfo = ctx.createOscillator();
    wfLfo.frequency.value = 0.11;
    const wfG = ctx.createGain();
    wfG.gain.value = 170;
    wfLfo.connect(wfG);
    wfG.connect(this.waterLow.frequency);
    wfLfo.start(now);

    this.noiseSrc.forEach((n, i) => {
      if (i === 0) this.lowNoise = n;
      else this.highNoise = n;
    });

    // pour presence hum
    this.pourHum = ctx.createOscillator();
    this.pourHum.type = 'sine';
    this.pourHum.frequency.value = 55;
    const phG = ctx.createGain();
    phG.gain.value = 0.022;
    this.pourHumGain = ctx.createGain();
    this.pourHumGain.gain.value = 0.0001;
    this.pourHum.connect(phG);
    phG.connect(this.pourHumGain);
    this.pourHumGain.connect(this.master);
    this.pourHum.start(now);

    // bubble scheduler
    this.bubbleTimer = setInterval(() => this.bubbleTick(), 120);
  }

  makeImpulse(seconds, decay) {
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const white = Math.random() * 2 - 1;
        lp += (white - lp) * 0.32;
        d[i] = lp * Math.pow(1 - t, decay) * (1 - Math.exp(-i / 90));
      }
    }
    return buf;
  }

  makeNoise(seconds, kind) {
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(1, len, rate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.2;
      } else {
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }
    return buf;
  }

  setMuted(m) {
    this.muted = !!m;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const target = this.muted ? 0.0001 : this.masterTarget;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(target, now, 0.08);
  }

  startAmbient(paletteIndex = 0, film = false) {
    this.filmMode = film;
    this.started = true;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.muted ? 0.0001 : this.masterTarget, now, 1.1);
    this.setPalette(paletteIndex, true);
  }

  setPalette(index, immediate = false) {
    this.paletteIndex = clamp(index | 0, 0, MUSIC.length - 1);
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.pads.forEach((p, i) => {
      const target = i === this.paletteIndex ? 1.0 : 0.0001;
      p.gain.gain.cancelScheduledValues(now);
      if (immediate) {
        p.gain.gain.setTargetAtTime(target, now, 0.35);
      } else {
        p.gain.gain.setTargetAtTime(target, now, 0.9);
      }
    });
    const mus = MUSIC[this.paletteIndex];
    if (this.reverbGain) this.reverbGain.gain.setTargetAtTime(mus.wet * 1.6, now, 0.8);
  }

  setPour(on) {
    this.pourOn = !!on;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const low = this.lowNoise;
    const high = this.highNoise;
    if (low) {
      low.gain.gain.cancelScheduledValues(now);
      low.gain.gain.setTargetAtTime(on ? 0.075 : 0.016, now, on ? 0.28 : 0.7);
      low.filt.frequency.setTargetAtTime(on ? 640 : 470, now, 0.5);
    }
    if (high) {
      high.gain.gain.cancelScheduledValues(now);
      high.gain.gain.setTargetAtTime(on ? 0.034 : 0.0035, now, on ? 0.22 : 0.7);
    }
    if (this.pourHumGain) {
      this.pourHumGain.gain.cancelScheduledValues(now);
      this.pourHumGain.gain.setTargetAtTime(on ? 0.032 : 0.0001, now, on ? 0.22 : 0.6);
    }
    if (on) this.noiseSwell(0.55, 0.11, 350, 1600);
  }

  noiseSwell(dur = 0.5, level = 0.1, f0 = 400, f1 = 1800) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.makeNoise(Math.max(0.8, dur + 0.2), 'white');
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 0.8;
    filt.frequency.setValueAtTime(f0, now);
    filt.frequency.exponentialRampToValueAtTime(f1, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(level, now + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    const send = ctx.createGain();
    send.gain.value = 0.5;
    g.connect(send);
    send.connect(this.reverb);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  ping(progress, paletteIndex = this.paletteIndex) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    const step = Math.floor(clamp(progress, 0, 0.999) * 8.7);
    if (step === this.lastPingStep && now - this.lastPingAt < 0.5) return;
    if (now - this.lastPingAt < 0.13) return;
    this.lastPingAt = now;
    this.lastPingStep = step;
    const mus = MUSIC[clamp(paletteIndex, 0, 2)];
    const freq = mus.scale[clamp(step, 0, mus.scale.length - 1)];
    this.chime(freq, 0.045, 0.55, 0.0);
  }

  chime(freq, level = 0.05, decay = 0.7, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(level, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = freq * 2.0;
    const g2 = ctx.createGain();
    g2.gain.value = 0.18;
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(this.master);
    const send = ctx.createGain();
    send.gain.value = 0.75;
    g.connect(send);
    send.connect(this.reverb);
    o.start(t0);
    o2.start(t0);
    o.stop(t0 + decay + 0.08);
    o2.stop(t0 + decay + 0.08);
  }

  win(levelIndex = 0, paletteIndex = this.paletteIndex) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const mus = MUSIC[clamp(paletteIndex, 0, 2)];
    const notes = [0, 2, 4, 5, 7, 8];
    notes.forEach((n, i) => {
      this.chime(mus.scale[clamp(n, 0, mus.scale.length - 1)], 0.06 - i * 0.005, 1.5, i * 0.085);
    });
    this.chime(mus.chord[0] * 2, 0.055, 2.6, 0.0);
    this.chime(mus.chord[1] * 2, 0.045, 2.6, 0.05);
    // low bloom
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(96, now);
    o.frequency.exponentialRampToValueAtTime(46, now + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.11, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    o.connect(g);
    g.connect(this.master);
    o.start(now);
    o.stop(now + 1.4);
    this.noiseSwell(1.15, 0.055, 1600, 5200);
  }

  filmCue(stage) {
    if (!this.ctx) return;
    if (stage === 'intro') {
      this.chime(146.83, 0.05, 2.8, 0.15);
      this.chime(220.0, 0.04, 2.6, 0.75);
      this.chime(293.66, 0.032, 2.4, 1.35);
      this.noiseSwell(2.4, 0.045, 220, 1100);
    } else if (stage === 'inter') {
      this.setPalette(1);
      this.chime(277.18, 0.045, 1.8, 0.1);
      this.chime(369.99, 0.038, 1.6, 0.45);
    } else if (stage === 'outro') {
      const mus = MUSIC[this.paletteIndex];
      [0, 2, 4, 7].forEach((n, i) => this.chime(mus.scale[n] * 0.5, 0.04, 3.2, i * 0.22));
    }
  }

  filmFade(filmT) {
    if (!this.ctx || this.filmMode === false) return;
    const now = this.ctx.currentTime;
    const base = this.muted ? 0.0001 : this.masterTarget;
    let target = base;
    if (filmT > 59.15) target = 0.0001;
    else if (filmT > 58.2) target = base * (1 - (filmT - 58.2) / 0.95);
    if (this.lastFadeTarget !== undefined && Math.abs(target - this.lastFadeTarget) < 0.004) return;
    this.lastFadeTarget = target;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(Math.max(0.0001, target), now, 0.22);
  }

  bubbleTick() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const flow = this.pourOn ? 1 : 0.18;
    if (Math.random() > 0.35 + flow * 0.45) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const mus = MUSIC[this.paletteIndex];
    const base = mus.scale[(Math.random() * 5) | 0] * (this.paletteIndex === 1 ? 0.5 : 1.0);
    const f0 = base * (1.6 + Math.random() * 1.8);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(f0 * (1.35 + Math.random() * 0.5), now + 0.09);
    const g = ctx.createGain();
    const lvl = (0.028 + Math.random() * 0.03) * (0.45 + flow * 0.75);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(lvl, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = (Math.random() * 2 - 1) * 0.55;
      o.connect(g);
      g.connect(pan);
      pan.connect(this.master);
    } else {
      o.connect(g);
      g.connect(this.master);
    }
    o.start(now);
    o.stop(now + 0.16);
  }

  dispose() {
    if (this.bubbleTimer) clearInterval(this.bubbleTimer);
    this.bubbleTimer = null;
    this.extraTimers.forEach((t) => clearTimeout(t));
    this.extraTimers = [];
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch (e) {
        /* noop */
      }
      this.ctx = null;
    }
    this.ready = false;
  }
}
