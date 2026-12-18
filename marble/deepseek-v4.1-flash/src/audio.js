import { mulberry32, hash3, BEAT, ACT_LEN } from './sim.js';
import { themeIndexForAct } from './themes.js';

const MUSIC_THEMES = [
  { root: 50, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 3, 4, 2], density: 0.5, sixteenths: 0.0, clap: 0.0, strum: 2 },
  { root: 53, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], density: 0.58, sixteenths: 0.18, clap: 0.55, strum: 3 },
  { root: 52, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 4, 5, 3], density: 0.5, sixteenths: 0.1, clap: 0.3, strum: 3 },
  { root: 48, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 4, 5, 3], density: 0.56, sixteenths: 0.15, clap: 0.35, strum: 2 },
  { root: 45, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 3, 4, 2], density: 0.5, sixteenths: 0.22, clap: 0.5, strum: 4 },
  { root: 55, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 3, 5, 4], density: 0.48, sixteenths: 0.12, clap: 0.25, strum: 2 },
  { root: 54, scale: [0, 2, 4, 5, 7, 9, 10], prog: [0, 5, 3, 4], density: 0.54, sixteenths: 0.16, clap: 0.4, strum: 3 },
  { root: 50, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 4, 3, 4], density: 0.6, sixteenths: 0.25, clap: 0.55, strum: 4 },
];

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.running = false;
    this.muted = false;
    this.seed = 1;
    this.act = 0;
    this.conf = MUSIC_THEMES[0];
    this.barIndex = -1;
    this.melody = new Array(16).fill(null);
    this.melodyDeg = 2;
    this.melodyRng = mulberry32(1);
    this.volume = 0.82;
    this.lastPearlChime = 0;
    this.unlockedByGesture = false;
    this.bindUnlock();
  }

  bindUnlock() {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      this.unlockedByGesture = true;
      this.ensure();
      this.resume();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    window.addEventListener('mousedown', unlock);
  }

  ensure() {
    if (this.ctx || this.ready) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) {
      try {
        this.ctx = new AC();
      } catch (e2) {
        return null;
      }
    }
    this.build();
    return this.ctx;
  }

  init() {
    const ctx = this.ensure();
    if (!ctx) return;
    if (!this.running) this.tryResume();
  }

  tryResume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'running') {
      this.running = true;
      return;
    }
    try {
      const p = this.ctx.resume();
      if (p && p.then) {
        p.then(() => {
          this.running = this.ctx.state === 'running';
        }).catch(() => {});
      }
    } catch (e) {
      // Browser needs a gesture; listeners will retry.
    }
  }

  resume() {
    return this.tryResume();
  }

  build() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;

    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -15;
    this.comp.knee.value = 18;
    this.comp.ratio.value = 3.2;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.24;
    this.comp.connect(ctx.destination);
    this.master.connect(this.comp);

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.56;
    this.musicGain.connect(this.master);

    this.drumGain = ctx.createGain();
    this.drumGain.gain.value = 0.86;
    this.drumGain.connect(this.master);

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.86;
    this.sfxGain.connect(this.master);

    // Reverb impulse: warm tiled courtyard, short and soft.
    const len = Math.floor(ctx.sampleRate * 2.1);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const n = Math.random() * 2 - 1;
        lp += (n - lp) * 0.32;
        data[i] = lp * Math.pow(1 - t, 2.7) * (1 - Math.exp(-i / 180));
      }
    }
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = impulse;
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.42;
    this.reverbIn = ctx.createGain();
    this.reverbIn.gain.value = 1;
    this.reverbIn.connect(this.convolver);
    this.convolver.connect(this.reverbGain);
    this.reverbGain.connect(this.master);

    const nlen = Math.floor(ctx.sampleRate * 1.0);
    const noise = ctx.createBuffer(1, nlen, ctx.sampleRate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = noise;

    this.ready = true;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  setSeed(seed) {
    this.seed = seed >>> 0 || 1;
    this.melodyRng = mulberry32((this.seed ^ 0x7a11e5) >>> 0);
    this.barIndex = -1;
    this.act = -1;
  }

  setAct(act, when = 0, fanfare = false) {
    if (act === this.act) return;
    this.act = act;
    const ti = themeIndexForAct(act, this.seed);
    this.conf = MUSIC_THEMES[ti % MUSIC_THEMES.length];
    this.melodyDeg = 2 + Math.floor(this.melodyRng() * 5);
    this.melodyBar = -1;
    this.barIndex = -1;
    if (fanfare) this.actFanfare(when);
  }

  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  panner(pan) {
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      return p;
    }
    return this.ctx.createGain();
  }

  connectOut(node, bus, wet = 0.25, pan = 0) {
    const p = this.panner(pan);
    node.connect(p);
    p.connect(bus);
    if (wet > 0) {
      const send = this.ctx.createGain();
      send.gain.value = wet;
      p.connect(send);
      send.connect(this.reverbIn);
    }
  }

  chordNotes(barGlobal) {
    const cfg = this.conf;
    const deg = cfg.prog[((barGlobal % cfg.prog.length) + cfg.prog.length) % cfg.prog.length];
    const notes = [];
    for (let k = 0; k < 4; k++) {
      const idx = deg + k * 2;
      notes.push(cfg.root + 12 + cfg.scale[idx % 7] + 12 * Math.floor(idx / 7));
    }
    return { deg, notes };
  }

  scaleNote(deg, octave = 24) {
    const cfg = this.conf;
    const n = cfg.scale.length;
    const d = ((deg % n) + n) % n;
    const oct = Math.floor(deg / n);
    return cfg.root + octave + cfg.scale[d] + oct * 12;
  }

  // ---------------------------------------------------------------- instruments

  dum(t, accent = 1, pitch = 1) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(48 * pitch, t + 0.15);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.72 * accent, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(g);
    g.connect(this.drumGain);
    osc.start(t);
    osc.stop(t + 0.34);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const nf = ctx.createBiquadFilter();
    nf.type = 'lowpass';
    nf.frequency.value = 420;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.28 * accent, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    n.connect(nf);
    nf.connect(ng);
    ng.connect(this.drumGain);
    n.start(t, Math.random() * 0.5, 0.09);
  }

  clack(t, pitch, pan = 0, vel = 1) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(690 * pitch, t + 0.035);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16 * vel, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    osc.connect(g);
    this.connectOut(g, this.sfxGain, 0.18, pan);
    osc.start(t);
    osc.stop(t + 0.085);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2300 * pitch;
    f.Q.value = 2.4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.11 * vel, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    n.connect(f);
    f.connect(ng);
    this.connectOut(ng, this.sfxGain, 0.12, pan);
    n.start(t, 0.1 + Math.random() * 0.3, 0.05);
  }

  pluck(t, midi, vel = 0.5, dur = 0.8, pan = 0, wet = 0.35) {
    const ctx = this.ctx;
    const f = mtof(midi);
    const out = ctx.createGain();
    out.gain.value = 1;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(Math.min(5200, f * 6.5), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(480, f * 2.0), t + dur * 0.55);
    filt.Q.value = 0.8;
    filt.connect(out);
    this.connectOut(out, this.musicGain, wet, pan);

    const specs = [
      ['triangle', 1, 0, 1.0],
      ['sawtooth', 1, 6, 0.22],
      ['triangle', 2, -4, 0.24],
    ];
    for (const [type, mul, cents, amp] of specs) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mul;
      o.detune.value = cents;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.32 * vel * amp, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(filt);
      o.start(t);
      o.stop(t + dur + 0.06);
    }
  }

  bass(t, midi, vel = 0.55, dur = 0.42) {
    const ctx = this.ctx;
    const f = mtof(midi);
    const out = ctx.createGain();
    out.gain.value = 1;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 360;
    filt.Q.value = 0.7;
    filt.connect(out);
    this.connectOut(out, this.musicGain, 0.08, 0);
    for (const [type, mul, amp] of [
      ['triangle', 1, 0.55],
      ['sine', 1, 0.6],
      ['triangle', 2, 0.12],
    ]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mul;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.38 * vel * amp, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(filt);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  pad(t, notes, vel = 0.5, dur = 2.05) {
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 1;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 980;
    filt.Q.value = 0.5;
    filt.connect(out);
    this.connectOut(out, this.musicGain, 0.3, 0);
    notes.forEach((m, i) => {
      const o1 = ctx.createOscillator();
      o1.type = 'triangle';
      o1.frequency.value = mtof(m);
      o1.detune.value = -5 + i * 2;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = mtof(m + 12);
      o2.detune.value = 4;
      const g = ctx.createGain();
      const peak = 0.09 * vel * (i === 0 ? 1.0 : 0.7);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.55);
      g.gain.setValueAtTime(peak, t + dur - 0.5);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      const g2 = ctx.createGain();
      g2.gain.value = 0.28;
      o1.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(filt);
      o1.start(t);
      o2.start(t);
      o1.stop(t + dur + 0.08);
      o2.stop(t + dur + 0.08);
    });
  }

  chime(t, midi, vel = 0.5, pan = 0, dur = 1.2) {
    const ctx = this.ctx;
    const f = mtof(midi);
    const out = ctx.createGain();
    out.gain.value = 1;
    this.connectOut(out, this.sfxGain, 0.55, pan);
    for (const [mul, amp, decay] of [
      [1, 0.26, 1.0],
      [2.76, 0.08, 0.55],
      [5.4, 0.035, 0.3],
    ]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * mul;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp * vel, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * decay);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + dur * decay + 0.05);
    }
  }

  shaker(t, vel = 0.5, pan = 0.2) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 5800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11 * vel, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    n.connect(f);
    f.connect(g);
    this.connectOut(g, this.drumGain, 0.1, pan);
    n.start(t, 0.2 + Math.random() * 0.4, 0.075);
  }

  tak(t, vel = 0.5, pan = -0.15) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1700;
    f.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.2 * vel, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    n.connect(f);
    f.connect(g);
    this.connectOut(g, this.drumGain, 0.25, pan);
    n.start(t, 0.05 + Math.random() * 0.4, 0.11);
  }

  noiseSplash(t, dur = 0.4, vel = 0.5, cutoff = 900) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    n.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff * 1.8, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(160, cutoff * 0.35), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.24 * vel, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f);
    f.connect(g);
    this.connectOut(g, this.sfxGain, 0.22, 0);
    n.start(t, Math.random() * 0.3, dur + 0.05);
  }

  boom(t, vel = 1) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(96, t);
    o.frequency.exponentialRampToValueAtTime(36, t + 0.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.7 * vel, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(g);
    g.connect(this.drumGain);
    o.start(t);
    o.stop(t + 0.75);
  }

  // ---------------------------------------------------------------- music logic

  makeMelody(barGlobal) {
    const cfg = this.conf;
    const rng = this.melodyRng;
    const slots = new Array(16).fill(null);
    const beatSlots = [0, 4, 8, 12];
    let deg = this.melodyDeg;
    for (let b = 0; b < 4; b++) {
      const slot = beatSlots[b];
      const restChance = b === 0 ? 0.08 : 1 - cfg.density;
      if (rng() > restChance) {
        const step = [-2, -1, -1, 0, 1, 1, 2][Math.floor(rng() * 7)];
        deg = deg + step;
        if (deg < 0) deg += 5;
        if (deg > 11) deg -= 5;
        slots[slot] = deg;
        if (rng() < 0.65) {
          const idx = slot + 2;
          if (idx < 16) {
            const step2 = rng() < 0.55 ? 1 : -1;
            let d2 = deg + step2;
            if (d2 < 0) d2 += 5;
            if (d2 > 11) d2 -= 5;
            slots[idx] = d2;
          }
        }
        if (cfg.sixteenths > 0 && rng() < cfg.sixteenths) {
          const idx = slot + 3;
          if (idx < 16) slots[idx] = deg + 1;
        }
      }
    }
    // Cadence: always a clear note on the bar's first beat.
    if (slots[0] == null) slots[0] = deg;
    this.melodyDeg = deg;
    this.melody = slots;
    this.melodyBar = barGlobal;
  }

  playMelodySlot(slot, t, vel = 0.5) {
    const deg = this.melody[slot];
    if (deg == null) return;
    const midi = this.scaleNote(deg, 24);
    const pan = (slot % 2 === 0 ? -0.2 : 0.2);
    const dur = slot % 4 === 0 ? 0.72 : 0.42;
    this.pluck(t, midi, vel, dur, pan, 0.38);
    if (slot % 8 === 0) this.pluck(t + 0.012, midi - 12, vel * 0.55, 0.8, -pan, 0.3);
  }

  actFanfare(t) {
    const cfg = this.conf;
    const notes = [0, 2, 4, 6].map((k) => this.scaleNote(k + 2, 24));
    notes.forEach((m, i) => {
      this.chime(t + i * 0.055, m, 0.36, (i - 1.5) * 0.22, 1.4);
      this.pluck(t + i * 0.055, m, 0.36, 0.9, (i - 1.5) * 0.2, 0.4);
    });
  }

  onReset(simOrSeed) {
    const seed = typeof simOrSeed === 'object' ? simOrSeed.seed : simOrSeed;
    this.setSeed(seed);
    this.setAct(0, this.now() + 0.03, false);
    this.barIndex = -1;
    this.melodyBar = -1;
  }

  handleEvents(events, sim) {
    if (!this.ctx || !this.ready) return;
    if (this.ctx.state !== 'running') {
      this.running = false;
      return;
    }
    this.running = true;
    const ctx = this.ctx;
    let t = ctx.currentTime + 0.012;
    for (const ev of events) {
      if (ev.type === 'land') {
        const act = Math.floor(ev.row / ACT_LEN);
        if (act !== this.act) this.setAct(act, t, true);
        const cfg = this.conf;
        const local = ev.row % ACT_LEN;
        const beatInBar = local % 4;
        const barGlobal = Math.floor(local / 4) + act * Math.ceil(ACT_LEN / 4);
        const barAbs = Math.floor(ev.row / 4);
        const isBarStart = beatInBar === 0;
        const accent = isBarStart ? 1.0 : 0.68;
        this.dum(t, accent, 1 + (beatInBar === 2 ? 0.06 : 0));
        const lane = ev.lane ?? 2;
        const side = (ev.x ?? (lane - 2) * 0.8) / 2;
        const pitch = 0.92 + ((ev.row * 5 + lane) % 7) * 0.035 + (act % 3) * 0.035;
        this.clack(t, pitch, clampPan(side * 1.2), isBarStart ? 1.0 : 0.8);
        if (isBarStart) {
          if (this.melodyBar !== barAbs) this.makeMelody(barAbs);
          const chord = this.chordNotes(barAbs);
          this.pad(t, chord.notes, ev.row < 4 ? 0.6 : 0.48, 2.08);
          this.bass(t, chord.notes[0] - 12, 0.66, 0.46);
          this.playMelodySlot(0, t, 0.62);
        } else {
          if (this.melodyBar !== barAbs) this.makeMelody(barAbs);
          if (beatInBar === 2) {
            const chord = this.chordNotes(barAbs);
            this.bass(t, chord.notes[2] - 12 > 48 ? chord.notes[2] - 12 : chord.notes[0] - 12, 0.48, 0.34);
          } else if (beatInBar === 1) {
            this.bass(t, this.chordNotes(barAbs).notes[0] - 12, 0.4, 0.24);
          } else {
            this.bass(t, this.chordNotes(barAbs).notes[2] - 12 > 48 ? this.chordNotes(barAbs).notes[2] - 12 : this.chordNotes(barAbs).notes[0] - 12, 0.36, 0.22);
          }
          this.playMelodySlot(beatInBar * 4, t, 0.52);
        }
        if (this.melodyBar !== barAbs) this.makeMelody(barAbs);
        void barGlobal;
        void cfg;
      } else if (ev.type === 'offbeat') {
        if (!sim) continue;
        const act = Math.floor(ev.row / ACT_LEN);
        if (act !== this.act) this.setAct(act, t, true);
        const cfg = this.conf;
        const local = ev.row % ACT_LEN;
        const beatInBar = local % 4;
        const barAbs = Math.floor(ev.row / 4);
        if (this.melodyBar !== barAbs) this.makeMelody(barAbs);
        const part = ev.part;
        if (part === 2) {
          this.shaker(t, 0.75, 0.25);
          if (cfg.clap > 0 && (beatInBar === 1 || beatInBar === 3) && this.act % 2 === 1) {
            this.tak(t, 0.5 + cfg.clap * 0.4, -0.2);
          }
          this.playMelodySlot(beatInBar * 4 + 2, t, 0.46);
        } else if (part === 1) {
          this.shaker(t, 0.38, -0.28);
          if (cfg.sixteenths > 0) this.playMelodySlot(beatInBar * 4 + 1, t, 0.32);
          if (cfg.clap > 0.5 && beatInBar === 3) this.shaker(t, 0.5, 0.15);
        } else if (part === 3) {
          this.shaker(t, 0.44, 0.12);
          if (cfg.sixteenths > 0) this.playMelodySlot(beatInBar * 4 + 3, t, 0.34);
        }
      } else if (ev.type === 'pearl') {
        const cfg = this.conf;
        const base = 24 + 4 + this.conf.scale[Math.floor(Math.random() * 5)];
        const arp = [0, 2, 4];
        for (let i = 0; i < 3; i++) {
          const midi = cfg.root + 24 + cfg.scale[(Math.floor(Math.random() * 4) + i * 2) % 7] + (i === 2 ? 12 : 0);
          this.chime(t + i * 0.06, midi, 0.34, (i - 1) * 0.25, 1.1);
        }
        this.pluck(t, base + 12, 0.4, 0.55, 0.1, 0.4);
        void arp;
      } else if (ev.type === 'nearMiss') {
        const cfg = this.conf;
        const m1 = cfg.root + 24 + cfg.scale[1];
        const m2 = cfg.root + 24 + cfg.scale[4];
        this.pluck(t, m1, 0.42, 0.3, -0.32, 0.4);
        this.pluck(t + 0.07, m2, 0.46, 0.36, 0.32, 0.4);
        this.shaker(t + 0.02, 0.5, 0.3);
      } else if (ev.type === 'death') {
        const cfg = this.conf;
        this.boom(t, 0.9);
        this.noiseSplash(t, 0.65, 0.8, 780);
        const low = cfg.root + 12 + cfg.scale[0];
        const fallNotes = [cfg.scale[4], cfg.scale[1], cfg.scale[0]];
        fallNotes.forEach((s, i) => {
          this.pluck(t + 0.18 + i * 0.16, cfg.root + 12 + s, 0.46, 0.75, (0.4 - i * 0.4), 0.5);
        });
        void low;
      }
    }
    t += 0.01;
  }

  handleRendererSfx(list) {
    if (!this.ctx || !this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    let t = ctx.currentTime + 0.008;
    for (const s of list) {
      if (s.type === 'splash') {
        this.noiseSplash(t, 0.55, 0.9, 950);
        this.boom(t, 0.35);
        const cfg = this.conf;
        for (let i = 0; i < 3; i++) {
          this.chime(t + 0.04 + i * 0.05, cfg.root + 12 + cfg.scale[(i * 2 + 1) % 7], 0.22, 0, 0.9);
        }
      } else if (s.type === 'tileSplash') {
        const now = ctx.currentTime;
        if (now - (this._lastTileSplash || 0) > 0.11) {
          this._lastTileSplash = now;
          this.noiseSplash(t, 0.22, 0.24, 720);
        }
      }
    }
  }
}

function clampPan(p) {
  return Math.max(-1, Math.min(1, p));
}
