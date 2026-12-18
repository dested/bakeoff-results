// Swarmsong's entire sound world is synthesised live in the browser.
// No samples, no remote files: drones, wind, bells and glassy plucks.

const MIDI = (n) => 440 * Math.pow(2, (n - 69) / 12);
const D_SCALE = [50, 57, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89];
const CHORDS = [
  [50, 57, 62, 65, 69],
  [46, 53, 58, 62, 65],
  [53, 60, 65, 69, 72],
  [48, 55, 60, 64, 67],
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.intensity = 0;
    this.lastNote = 0;
    this.nextNoteIn = 2.2;
    this.nextChordIn = 13;
    this.chordIndex = 0;
    this.lastBattle = -1;
    this.noteCounter = 0;
    this.sceneRoot = 0;
    this.autoplay = false;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) {
      return null;
    }
    this.build();
    return this.ctx;
  }

  build() {
    const ctx = this.ctx;
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0.0001 : 0.55;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 20;
    comp.ratio.value = 3;
    comp.attack.value = 0.008;
    comp.release.value = 0.28;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.master = master;

    // Reverb: a soft late-night hall made from decaying noise.
    const conv = ctx.createConvolver();
    const seconds = 3.2;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const ir = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const w = Math.random() * 2 - 1;
        lp += (w - lp) * 0.32;
        d[i] = lp * Math.pow(1 - t, 2.6) * (1 - Math.exp(-i / (rate * 0.012)));
      }
    }
    conv.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    conv.connect(wet);
    wet.connect(master);
    this.reverb = conv;

    // Shared noise for wind and battle rustle.
    const nlen = Math.floor(rate * 3);
    const nb = ctx.createBuffer(2, nlen, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = nb.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < nlen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + 0.03 * w;
        b1 = 0.985 * b1 + 0.07 * w;
        d[i] = (b0 + b1 * 0.55) * 1.6;
      }
      // Fade loop edges to avoid clicks.
      const fade = Math.floor(rate * 0.25);
      for (let i = 0; i < fade; i++) {
        const k = i / fade;
        d[i] *= k;
        d[nlen - 1 - i] *= k;
      }
    }
    this.noiseBuffer = nb;

    // Wind layer.
    const wind = ctx.createBufferSource();
    wind.buffer = nb;
    wind.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 420;
    wf.Q.value = 0.55;
    const wg = ctx.createGain();
    wg.gain.value = 0.045;
    wind.connect(wf);
    wf.connect(wg);
    wg.connect(master);
    const wsend = ctx.createGain();
    wsend.gain.value = 0.55;
    wg.connect(wsend);
    wsend.connect(conv);
    wind.start();
    this.windFilter = wf;
    this.windGain = wg;

    // Pad voices.
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 520;
    padFilter.Q.value = 0.6;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.0001;
    padFilter.connect(padGain);
    padGain.connect(master);
    const psend = ctx.createGain();
    psend.gain.value = 0.7;
    padGain.connect(psend);
    psend.connect(conv);
    padGain.gain.setTargetAtTime(0.115, ctx.currentTime + 0.05, 2.0);
    this.padFilter = padFilter;
    this.padGain = padGain;
    this.padOsc = [];
    const chord = CHORDS[0];
    for (let i = 0; i < chord.length; i++) {
      const f = MIDI(chord[i]);
      for (let k = 0; k < 2; k++) {
        const osc = ctx.createOscillator();
        osc.type = k === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f * (k === 0 ? 1 : 1.002);
        osc.detune.value = (i - 2) * 3 + (k ? 4 : -3);
        const g = ctx.createGain();
        g.gain.value = (k === 0 ? 0.26 : 0.075) / Math.sqrt(chord.length);
        osc.connect(g);
        g.connect(padFilter);
        osc.start();
        this.padOsc.push({ osc, base: chord[i], gain: g });
      }
    }
    // A sub drone at the root.
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = MIDI(chord[0] - 12);
    const sg = ctx.createGain();
    sg.gain.value = 0.16;
    sub.connect(sg);
    sg.connect(padFilter);
    sub.start();
    this.subOsc = { osc: sub, gain: sg };

    // Slow filter breathing.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.055;
    const lg = ctx.createGain();
    lg.gain.value = 140;
    lfo.connect(lg);
    lg.connect(padFilter.frequency);
    lfo.start();
    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.037;
    const lg2 = ctx.createGain();
    lg2.gain.value = 120;
    lfo2.connect(lg2);
    lg2.connect(wf.frequency);
    lfo2.start();
    const lfo3 = ctx.createOscillator();
    lfo3.frequency.value = 0.031;
    const lg3 = ctx.createGain();
    lg3.gain.value = 0.012;
    lfo3.connect(lg3);
    lg3.connect(wg.gain);
    lfo3.start();

    this.ready = true;
    this.nextChordIn = 12;
    this.nextNoteIn = 1.8;
    this._chordTimer = null;
  }

  async start(auto = false) {
    this.autoplay = auto;
    const ctx = this.ensure();
    if (!ctx) return false;
    const tryResume = () => {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    };
    tryResume();
    if (auto) {
      // Film mode: nobody will click, so keep asking politely.
      this._autoTimer = setInterval(() => {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      }, 700);
    }
    if (!this._unlockBound) {
      this._unlockBound = true;
      const unlock = () => {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
    }
    return true;
  }

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(m ? 0.0001 : 0.55, t, 0.08);
  }

  setScene(index = 0) {
    this.sceneRoot = index % 4;
    this.chordIndex = this.sceneRoot;
    if (!this.ready) return;
    this.applyChord(this.chordIndex, 1.2);
  }

  applyChord(ci, glide = 3.0) {
    const chord = CHORDS[ci % CHORDS.length].map((n) => n + (ci >= CHORDS.length ? -12 : 0));
    const t = this.ctx.currentTime;
    let idx = 0;
    for (const p of this.padOsc) {
      const note = chord[Math.floor(idx / 2) % chord.length];
      p.base = note;
      p.osc.frequency.setTargetAtTime(MIDI(note), t, glide);
      idx++;
    }
    this.subOsc.osc.frequency.setTargetAtTime(MIDI(chord[0] - 12), t, glide);
  }

  // Called every animation frame with real seconds.
  update(dt, intensity = 0) {
    if (!this.ready || !this.ctx) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    this.intensity += (intensity - this.intensity) * Math.min(1, dt * 1.2);
    const t = ctx.currentTime;
    this.padGain.gain.setTargetAtTime(0.10 + 0.055 * this.intensity, t, 1.5);
    this.padFilter.frequency.setTargetAtTime(430 + 260 * this.intensity, t, 1.8);

    this.nextChordIn -= dt;
    if (this.nextChordIn <= 0) {
      this.chordIndex = (this.chordIndex + 1) % CHORDS.length;
      this.applyChord(this.chordIndex, 4.5);
      this.nextChordIn = 14 + Math.random() * 4;
    }

    this.nextNoteIn -= dt;
    if (this.nextNoteIn <= 0) {
      // Sparse glassy notes from D Dorian; denser when the sky is busy.
      const scale = D_SCALE;
      const note = scale[2 + Math.floor(Math.random() * (scale.length - 3))];
      const vol = 0.045 + 0.03 * this.intensity;
      this.pluck(MIDI(note), t + 0.02, 3.2, vol, 0.5, 0.85);
      if (Math.random() < 0.3 + 0.25 * this.intensity) {
        setTimeout(() => {
          if (this.ctx && this.ctx.state === 'running') {
            this.pluck(MIDI(note + (Math.random() < 0.5 ? 7 : 5)), this.ctx.currentTime + 0.02, 2.6, vol * 0.7, 0.4, 0.9);
          }
        }, 320 + Math.random() * 420);
      }
      this.nextNoteIn = 3.4 - 1.7 * this.intensity + Math.random() * 2.2;
    }
  }

  route(node, dry = 1, wet = 0.5) {
    const g = this.ctx.createGain();
    g.gain.value = dry;
    node.connect(g);
    g.connect(this.master);
    if (wet > 0) {
      const w = this.ctx.createGain();
      w.gain.value = wet;
      node.connect(w);
      w.connect(this.reverb);
    }
  }

  pluck(freq, when, dur, gain, bright = 0.4, detune = 1.0) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = Math.max(when, ctx.currentTime + 0.005);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = freq;
    o1.connect(out);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = freq * 2.002 * detune;
    const g2 = ctx.createGain();
    g2.gain.value = bright * 0.22;
    o2.connect(g2);
    g2.connect(out);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.05);
    o2.stop(t + dur + 0.05);
    this.route(out, 0.85, 0.7);
  }

  bell(freq, when, dur, gain) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = Math.max(when, ctx.currentTime + 0.005);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.015);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const partials = [
      [1, 1],
      [2.003, 0.36],
      [3.01, 0.15],
      [4.98, 0.06],
    ];
    for (const [mul, amp] of partials) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * mul;
      const g = ctx.createGain();
      g.gain.value = amp;
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    this.route(out, 0.8, 0.95);
  }

  thump(freq, when, dur, gain) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = Math.max(when, ctx.currentTime + 0.005);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.35, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + dur * 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
    this.route(g, 0.9, 0.35);
  }

  noise(when, dur, gain, freq, q = 1.0, sweepTo = null) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = Math.max(when, ctx.currentTime + 0.005);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.05, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    src.start(t, Math.random() * 2.5);
    src.stop(t + dur + 0.05);
    this.route(g, 0.8, 0.6);
  }

  // --- Game events -----------------------------------------------------------
  send(count, frac = 0.5, fromId = 0) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.01;
    const root = 62 + ((fromId * 3) % 5);
    const notes = [root, root + 7, root + 12];
    const n = frac > 0.75 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      this.pluck(MIDI(notes[i]), t + i * 0.045, 1.6 + frac, 0.045 + frac * 0.04, 0.35);
    }
    this.noise(t, 0.32 + frac * 0.3, 0.025 + frac * 0.04, 700 + frac * 500, 0.7, 1800 + frac * 900);
  }

  battle(strength = 0.5) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    if (ctx.currentTime - this.lastBattle < 0.052) return;
    this.lastBattle = ctx.currentTime;
    const t = ctx.currentTime + 0.01;
    const pitch = 900 + Math.random() * 1600;
    this.noise(t, 0.07 + Math.random() * 0.09, 0.022 + strength * 0.045, pitch, 1.6, pitch * 0.55);
    if (Math.random() < 0.15 + strength * 0.2) {
      this.pluck(220 + Math.random() * 500, t, 0.28, 0.022 + strength * 0.025, 1.2);
    }
  }

  capture(side = 0, big = false) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.015;
    const degree = [62, 65, 69, 72, 74, 67][side % 6];
    this.bell(MIDI(degree), t, big ? 3.0 : 2.2, 0.085);
    this.bell(MIDI(degree + 7), t + 0.11, 2.4, 0.055);
    if (big) this.bell(MIDI(degree + 12), t + 0.22, 2.0, 0.035);
    this.thump(64, t, 0.42, 0.12);
    this.noise(t, 1.4, 0.035, 2600, 0.6, 900);
  }

  neutralize() {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.01;
    this.thump(58, t, 0.7, 0.11);
    this.pluck(MIDI(53), t, 1.2, 0.05, 0.8, 0.7);
    this.pluck(MIDI(52), t + 0.12, 1.4, 0.04, 0.6, 0.7);
  }

  eliminate(side = 0) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.02;
    this.thump(48, t, 1.3, 0.22);
    this.bell(MIDI(38), t, 3.0, 0.07);
    this.noise(t, 2.2, 0.06, 500, 0.5, 140);
  }

  victory(playerWon = true) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.08;
    const notes = playerWon ? [62, 69, 74, 77, 81, 86] : [62, 60, 57, 53, 50];
    notes.forEach((n, i) => {
      this.bell(MIDI(n), t + i * 0.16, 4.2, 0.085);
      this.pluck(MIDI(n), t + i * 0.16, 3.4, 0.04, 0.4);
    });
    this.thump(playerWon ? 73 : 55, t, 2.2, 0.14);
  }

  ui(kind = 'click') {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.005;
    if (kind === 'hover') this.pluck(MIDI(81), t, 0.25, 0.012, 0.2);
    else if (kind === 'start') {
      [62, 69, 74, 81].forEach((n, i) => this.bell(MIDI(n), t + i * 0.07, 2.6, 0.06));
    } else this.pluck(MIDI(74), t, 0.35, 0.028, 0.5);
  }

  winSequence(side) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.1;
    const notes = [62, 65, 69, 74, 77, 81];
    notes.forEach((n, i) => this.bell(MIDI(n), t + i * 0.13, 4.5, 0.085));
  }
}
