const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  mixo: [0, 2, 4, 5, 7, 9, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  minor: [0, 2, 3, 5, 7, 8, 10]
};

const CHORD_Q = {
  maj: [0, 4, 7, 12, 16],
  min: [0, 3, 7, 12, 15],
  maj7: [0, 4, 7, 11, 14],
  min7: [0, 3, 7, 10, 14],
  sus: [0, 5, 7, 12, 17]
};

export const TRACKS = {
  town: {
    bpm: 84, root: 50, scale: 'mixo', prog: [[0, 'maj'], [7, 'maj'], [9, 'min7'], [5, 'maj']],
    pad: { gain: 0.42, cutoff: 1150, type: 'triangle', oct: 0, bright: 0.2 },
    sub: 0.22, bassPat: [0, 0, 7, 0, 5, 0, 7, 4], arp: 0.34, arpPat: [0, 2, 4, 2, 1, 3, 5, 4, 2, 4, 3, 1, 0, 2, 4, 6],
    arpOct: 24, lead: 0.24, leadStyle: 'flute', drum: 'soft', drumGain: 0.22, bell: 0.16, amb: 'town'
  },
  mirefen: {
    bpm: 72, root: 48, scale: 'minor', prog: [[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']],
    pad: { gain: 0.46, cutoff: 760, type: 'sawtooth', oct: 0, bright: 0.1 },
    sub: 0.34, bassPat: [0, -1, 0, 7, -1, 0, -1, 5], arp: 0.22, arpPat: [-1, -1, 2, -1, 4, -1, 0, 3, -1, 5, -1, 2, -1, -1, 4, -1],
    arpOct: 24, lead: 0.16, leadStyle: 'glass', drum: 'none', drumGain: 0.08, bell: 0.2, amb: 'mirefen'
  },
  wolds: {
    bpm: 94, root: 52, scale: 'minor', prog: [[0, 'min'], [8, 'maj'], [10, 'maj'], [7, 'maj']],
    pad: { gain: 0.4, cutoff: 1050, type: 'sawtooth', oct: 0, bright: 0.12 },
    sub: 0.28, bassPat: [0, 0, 0, 7, 0, 0, 5, 7], arp: 0.32, arpPat: [0, 2, 1, 4, 2, 5, 3, 4, 0, 2, 4, 6, 5, 4, 2, 1],
    arpOct: 12, lead: 0.24, leadStyle: 'horn', drum: 'war', drumGain: 0.3, bell: 0.1, amb: 'wolds'
  },
  reach: {
    bpm: 106, root: 45, scale: 'minor', prog: [[0, 'min'], [8, 'maj'], [5, 'min'], [7, 'maj']],
    pad: { gain: 0.36, cutoff: 1300, type: 'sawtooth', oct: 0, bright: 0.16 },
    sub: 0.32, bassPat: [0, 0, 0, 0, 0, 0, 7, 5], arp: 0.28, arpPat: [0, 0, 3, 0, 4, 0, 3, 2, 0, 0, 5, 4, 3, 2, 0, 1],
    arpOct: 12, lead: 0.2, leadStyle: 'horn', drum: 'drive', drumGain: 0.34, bell: 0.06, amb: 'reach'
  },
  sanctum: {
    bpm: 68, root: 48, scale: 'minor', prog: [[0, 'min'], [8, 'maj'], [7, 'maj'], [10, 'maj']],
    pad: { gain: 0.55, cutoff: 860, type: 'sawtooth', oct: -12, bright: 0.12 },
    sub: 0.42, bassPat: [0, -1, -1, -1, 0, -1, 7, -1], arp: 0.12, arpPat: [-1, -1, -1, 4, -1, -1, -1, -1, -1, 3, -1, -1, -1, -1, 5, -1],
    arpOct: 24, lead: 0.26, leadStyle: 'choir', drum: 'doom', drumGain: 0.3, bell: 0.26, amb: 'sanctum'
  }
};

function pick(arr, rng) { return arr[Math.floor(rng() * arr.length) % arr.length]; }

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.masterVol = 0.85;
    this.zone = 'town';
    this.pendingZone = null;
    this.track = TRACKS.town;
    this.combat = 0;
    this.combatTarget = 0;
    this.boss = 0;
    this.film = false;
    this.reverb = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.ambGain = null;
    this.uiGain = null;
    this.noise = null;
    this.nextStep = 0;
    this.step = 0;
    this.timer = null;
    this.zoneFadeAt = 0;
    this.ambNodes = [];
    this.nextAmb = 0;
    this.throttle = new Map();
    this.rngState = 12345;
    this.chatT = 0;
  }

  rng() {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  async unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.buildGraph();
        this.ready = true;
        this.applyMute();
        this.switchZone(this.zone, true);
        this.nextStep = this.ctx.currentTime + 0.08;
        this.timer = setInterval(() => this.tick(), 25);
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
    } catch (e) { /* audio unavailable */ }
  }

  buildGraph() {
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.masterVol;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
    this.master.connect(comp); comp.connect(c.destination);
    // reverb impulse
    const len = Math.floor(c.sampleRate * 2.8);
    const imp = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = imp.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (1 - 0.3 * Math.sin(t * 18 + ch));
      }
    }
    const conv = c.createConvolver(); conv.buffer = imp;
    const convGain = c.createGain(); convGain.gain.value = 0.55;
    conv.connect(convGain); convGain.connect(this.master);
    this.reverb = conv;

    this.musicDry = c.createGain(); this.musicDry.gain.value = 0.78;
    this.musicWet = c.createGain(); this.musicWet.gain.value = 0.42;
    this.musicGain = c.createGain(); this.musicGain.gain.value = 0.0001;
    this.musicGain.connect(this.musicDry); this.musicGain.connect(this.musicWet);
    this.musicDry.connect(this.master); this.musicWet.connect(conv);

    this.sfxGain = c.createGain(); this.sfxGain.gain.value = 0.9;
    this.sfxGain.connect(this.master);
    const sfxWet = c.createGain(); sfxWet.gain.value = 0.16; this.sfxGain.connect(sfxWet); sfxWet.connect(conv);
    this.uiGain = c.createGain(); this.uiGain.gain.value = 0.55; this.uiGain.connect(this.master);
    this.ambGain = c.createGain(); this.ambGain.gain.value = 0.55; this.ambGain.connect(this.master);
    const ambWet = c.createGain(); ambWet.gain.value = 0.2; this.ambGain.connect(ambWet); ambWet.connect(conv);

    // noise buffer
    const nlen = Math.floor(c.sampleRate * 2.2);
    const nb = c.createBuffer(1, nlen, c.sampleRate);
    const nd = nb.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < nlen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
      nd[i] = (w * 0.35 + (b0 + b1 + b2) * 0.12);
    }
    this.noise = nb;
  }

  applyMute() {
    if (!this.ctx) return;
    const target = this.muted ? 0.0001 : this.masterVol;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
  }

  setMuted(m) { this.muted = !!m; this.applyMute(); }

  setZone(zone) {
    if (zone === this.zone && !this.pendingZone) return;
    if (!this.ready) { this.zone = zone; return; }
    this.pendingZone = zone;
    this.zoneFadeAt = this.ctx.currentTime + 1.1;
    // duck music briefly
    this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.35);
    this.stopAmbience(0.8);
  }

  switchZone(zone, instant = false) {
    this.zone = zone;
    this.pendingZone = null;
    this.track = TRACKS[zone] || TRACKS.town;
    this.step = 0;
    this.nextStep = this.ctx.currentTime + 0.12;
    this.startAmbience();
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(0.0001, now);
    this.musicGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.75, now + 0.25, 0.8);
  }

  setCombat(level) { this.combatTarget = clamp(level, 0, 1); }
  setBoss(phase) { this.boss = phase || 0; }
  setFilm(f) { this.film = !!f; }

  // ------------------------------------------------------------- synthesis helpers
  bus(name) {
    return name === 'ui' ? this.uiGain : name === 'amb' ? this.ambGain : name === 'music' ? this.musicGain : name === 'musicdry' ? this.musicDry : this.sfxGain;
  }

  tone(o) {
    const c = this.ctx; if (!c) return;
    const t = o.t ?? c.currentTime + 0.005;
    const osc = c.createOscillator();
    osc.type = o.type || 'sine';
    const f0 = Math.max(15, o.f0 || 440), f1 = o.f1 !== undefined ? Math.max(15, o.f1) : null;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== null) osc.frequency.exponentialRampToValueAtTime(f1, t + (o.fdur || o.dur || 0.2));
    if (o.detune) osc.detune.value = o.detune;
    const g = c.createGain();
    const dur = o.dur || 0.2, atk = o.attack ?? 0.005, gain = o.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + atk);
    if (o.hold) g.gain.setValueAtTime(gain, t + atk + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.01));
    let node = osc;
    if (o.filter) {
      const f = c.createBiquadFilter(); f.type = o.filter; f.frequency.setValueAtTime(o.cutoff || 1200, t); f.Q.value = o.q || 0.7;
      if (o.cutoff1) f.frequency.exponentialRampToValueAtTime(o.cutoff1, t + dur);
      osc.connect(f); node = f;
    }
    node.connect(g);
    let out = g;
    if (o.pan) { const p = c.createStereoPanner(); p.pan.value = o.pan; g.connect(p); out = p; }
    out.connect(this.bus(o.bus));
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  noiseHit(o) {
    const c = this.ctx; if (!c) return;
    const t = o.t ?? c.currentTime + 0.005;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    src.playbackRate.value = o.rate || 1;
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(Math.max(40, o.f0 || 1200), t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), t + (o.fdur || o.dur || 0.2));
    f.Q.value = o.q || 0.8;
    const g = c.createGain();
    const dur = o.dur || 0.2, atk = o.attack ?? 0.004, gain = o.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + atk);
    if (o.hold) g.gain.setValueAtTime(gain, t + atk + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.01));
    let out = g;
    if (o.pan) { const p = c.createStereoPanner(); p.pan.value = o.pan; g.connect(p); out = p; }
    src.connect(f); f.connect(g); out.connect(this.bus(o.bus || 'sfx'));
    src.start(t, this.rng() * 1.5); src.stop(t + dur + 0.05);
  }

  bell(freq, t, dur, gain, bus = 'music', pan = 0) {
    const ratios = [1, 2.76, 5.4], amps = [1, 0.32, 0.12];
    for (let i = 0; i < ratios.length; i++) {
      this.tone({ t, type: 'sine', f0: freq * ratios[i], dur: dur * (i === 0 ? 1 : 0.55), gain: gain * amps[i], attack: 0.004, bus, pan });
    }
  }

  pluck(freq, t, dur, gain, bus = 'music', type = 'triangle', pan = 0) {
    this.tone({ t, type, f0: freq, dur, gain, attack: 0.004, bus, pan, filter: 'lowpass', cutoff: Math.min(5200, freq * 6), cutoff1: Math.min(1400, freq * 2) });
    this.tone({ t, type: 'sine', f0: freq * 2, dur: dur * 0.5, gain: gain * 0.25, attack: 0.003, bus, pan });
  }

  flute(freq, t, dur, gain, bus = 'music', pan = 0) {
    const c = this.ctx;
    this.tone({ t, type: 'sine', f0: freq, dur, gain, attack: 0.07, hold: Math.max(0.01, dur - 0.16), bus, pan });
    this.tone({ t, type: 'triangle', f0: freq * 2, dur, gain: gain * 0.16, attack: 0.09, hold: Math.max(0.01, dur - 0.18), bus, pan });
    this.noiseHit({ t, dur: Math.min(dur, 0.3), gain: gain * 0.12, type: 'bandpass', f0: freq * 2.2, q: 1.4, bus, attack: 0.04 });
  }

  horn(freq, t, dur, gain, bus = 'music', pan = 0, bright = 0.3) {
    const cut = 400 + bright * 1400;
    this.tone({ t, type: 'sawtooth', f0: freq, dur, gain: gain * 0.55, attack: 0.09, hold: Math.max(0.01, dur - 0.22), bus, pan, filter: 'lowpass', cutoff: cut * 0.6, cutoff1: cut, q: 1.2 });
    this.tone({ t, type: 'sawtooth', f0: freq * 1.004, dur, gain: gain * 0.35, attack: 0.12, hold: Math.max(0.01, dur - 0.24), bus, pan, detune: 5, filter: 'lowpass', cutoff: cut * 0.5, cutoff1: cut * 0.9, q: 0.8 });
    this.tone({ t, type: 'triangle', f0: freq * 0.5, dur, gain: gain * 0.3, attack: 0.1, hold: Math.max(0.01, dur - 0.2), bus, pan });
  }

  padChord(freqs, t, dur, gain, cutoff = 1000, type = 'sawtooth', pan = 0, bus = 'music') {
    for (const f of freqs) {
      this.tone({ t, type, f0: f, dur, gain: gain / Math.sqrt(freqs.length), attack: Math.min(1.2, dur * 0.35), hold: Math.max(0.05, dur * 0.3), bus, pan, filter: 'lowpass', cutoff: cutoff * 0.7, cutoff1: cutoff, q: 0.8, detune: -4 });
      this.tone({ t, type, f0: f * 1.003, dur, gain: gain * 0.55 / Math.sqrt(freqs.length), attack: Math.min(1.4, dur * 0.4), hold: Math.max(0.05, dur * 0.25), bus, pan, filter: 'lowpass', cutoff: cutoff * 0.6, cutoff1: cutoff * 0.95, q: 0.6, detune: 5 });
    }
  }

  drum(kind, t, gain = 0.3, bus = 'music') {
    if (kind === 'kick' || kind === 'taiko' || kind === 'tom') {
      const f0 = kind === 'kick' ? 130 : kind === 'taiko' ? 92 : 165;
      const f1 = kind === 'kick' ? 44 : kind === 'taiko' ? 42 : 84;
      const dur = kind === 'kick' ? 0.26 : 0.42;
      this.tone({ t, type: 'sine', f0, f1, dur, gain, attack: 0.003, bus });
      if (kind !== 'kick') this.noiseHit({ t, dur: dur * 0.5, gain: gain * 0.4, type: 'lowpass', f0: 380, f1: 120, q: 0.8, bus });
    } else if (kind === 'frame') {
      this.tone({ t, type: 'sine', f0: 108, f1: 72, dur: 0.22, gain: gain * 0.9, attack: 0.003, bus });
      this.noiseHit({ t, dur: 0.12, gain: gain * 0.55, type: 'bandpass', f0: 420, f1: 190, q: 1.1, bus });
    } else if (kind === 'shaker') {
      this.noiseHit({ t, dur: 0.075, gain: gain * 0.4, type: 'highpass', f0: 5200, q: 0.7, bus, rate: 1.2 });
    } else if (kind === 'hat') {
      this.noiseHit({ t, dur: 0.045, gain: gain * 0.34, type: 'highpass', f0: 7600, q: 0.6, bus });
    } else if (kind === 'gong') {
      this.tone({ t, type: 'sine', f0: 82, f1: 68, dur: 3.2, gain, attack: 0.02, bus });
      this.tone({ t, type: 'sine', f0: 131, dur: 2.6, gain: gain * 0.4, attack: 0.02, bus });
      this.tone({ t, type: 'sine', f0: 197, dur: 2.0, gain: gain * 0.24, attack: 0.02, bus });
      this.noiseHit({ t, dur: 1.6, gain: gain * 0.35, type: 'bandpass', f0: 900, f1: 240, q: 0.7, bus });
    }
  }

  chordNotes(rootMidi, offset, quality, octShift = 0) {
    const q = CHORD_Q[quality] || CHORD_Q.maj;
    return q.map(iv => midi(rootMidi + offset + iv + octShift));
  }

  // ------------------------------------------------------------- music scheduler
  tick() {
    if (!this.ready || !this.ctx) return;
    const c = this.ctx;
    if (c.state !== 'running') return;
    const now = c.currentTime;
    this.combat += (this.combatTarget - this.combat) * 0.08;
    if (this.pendingZone && now >= this.zoneFadeAt) {
      this.switchZone(this.pendingZone);
    }
    const tr = this.track;
    const spb = 60 / tr.bpm;
    const stepDur = spb / 4;
    let guard = 0;
    while (this.nextStep < now + 0.14 && guard++ < 16) {
      this.scheduleStep(this.step, this.nextStep, stepDur);
      this.nextStep += stepDur;
      this.step++;
    }
    // ambience random events
    if (now >= this.nextAmb) {
      this.ambEvent(now);
      const base = { town: 2.6, mirefen: 2.0, wolds: 2.8, reach: 2.2, sanctum: 3.4 }[tr.amb] || 2.5;
      this.nextAmb = now + base * (0.5 + this.rng());
    }
  }

  scheduleStep(step, t, stepDur) {
    const tr = this.track;
    const rng = () => this.rng();
    const bar = Math.floor(step / 16);
    const s16 = step % 16;
    const beat = s16 / 4;
    const prog = tr.prog[bar % tr.prog.length];
    const [off, qual] = prog;
    const barDur = stepDur * 16;
    const rootM = tr.root;

    // Pads at bar start
    if (s16 === 0) {
      const notes = this.chordNotes(rootM, off, qual, tr.pad.oct);
      this.padChord(notes, t, barDur * 1.06, tr.pad.gain, tr.pad.cutoff, tr.pad.type);
      // bass root
      if (tr.sub > 0) {
        this.tone({ t, type: 'sine', f0: midi(rootM - 12 + off), dur: barDur * 0.95, gain: tr.sub * 0.55, attack: 0.05, hold: barDur * 0.55, bus: 'music' });
        this.tone({ t, type: 'triangle', f0: midi(rootM + off), dur: barDur * 0.85, gain: tr.sub * 0.22, attack: 0.08, hold: barDur * 0.45, bus: 'music', filter: 'lowpass', cutoff: 320 });
      }
    }

    // Bass pattern every 8th (steps 0,2,4,...)
    if (tr.bassPat && s16 % 2 === 0) {
      const bi = Math.floor(s16 / 2) % tr.bassPat.length;
      const bv = tr.bassPat[bi];
      if (bv >= 0 && rng() > 0.08) {
        const f = midi(rootM - 12 + off + bv);
        const dur = stepDur * (tr.amb === 'reach' ? 1.2 : 2.4);
        this.pluck(f, t, dur, (tr.sub * 0.55 + 0.08) * (bi % 2 === 0 ? 1 : 0.72), 'music', 'triangle', -0.1);
        if (tr.amb === 'reach' || tr.amb === 'sanctum') this.tone({ t, type: 'sawtooth', f0: f, dur: dur * 0.8, gain: tr.sub * 0.18, attack: 0.005, bus: 'music', filter: 'lowpass', cutoff: 520, q: 1.2 });
      }
    }

    // Arpeggio / pluck pattern
    if (tr.arp > 0) {
      const pat = tr.arpPat;
      const v = pat[s16 % pat.length];
      if (v >= 0) {
        const scale = SCALES[tr.scale] || SCALES.minor;
        const deg = v;
        const oct = Math.floor(deg / scale.length);
        const semi = scale[((deg % scale.length) + scale.length) % scale.length];
        const shift = tr.arpOct === 12 ? 12 : 24;
        const f = midi(rootM + off + semi + shift + oct * 12);
        const accent = s16 % 4 === 0 ? 1 : 0.7;
        const pg = tr.arp * accent * (0.85 + rng() * 0.3);
        this.pluck(f, t, stepDur * 2.4, pg, 'music', tr.amb === 'reach' ? 'sawtooth' : 'triangle', (rng() - 0.5) * 0.5);
        if (tr.amb === 'town' && rng() < 0.3) this.bell(f * 2, t + stepDur * 0.5, 1.2, tr.arp * 0.25, 'music', 0.3);
      }
    }

    // Lead melody: phrases every 2 bars
    if (tr.lead > 0) {
      if (s16 === 0 && bar % 2 === 0) this.leadPhrase(bar, t, stepDur, barDur);
    }

    // Bells / tolls
    if (tr.bell > 0) {
      if (s16 === 0 && bar % 4 === 0) {
        const scale = SCALES[tr.scale] || SCALES.minor;
        const f = midi(rootM + off + scale[4] + 24);
        this.bell(f, t + stepDur * 2, 3.6, tr.bell, 'music', 0.35);
      }
      if (tr.amb === 'mirefen' && s16 === 8 && rng() < 0.5) {
        const scale = SCALES[tr.scale];
        this.bell(midi(rootM + off + scale[Math.floor(rng() * 7)] + 24), t, 2.4, tr.bell * 0.55, 'music', -0.4);
      }
    }

    // Drums per zone
    const dg = tr.drumGain;
    if (tr.drum === 'soft') {
      if (s16 === 0 || s16 === 10) this.drum('frame', t, dg * 0.7);
      if (s16 % 2 === 0) this.drum('shaker', t, dg * 0.35);
    } else if (tr.drum === 'war') {
      if (s16 === 0 || s16 === 6 || s16 === 10) this.drum('frame', t, dg);
      if (s16 === 8) this.drum('tom', t, dg * 0.8);
      if (s16 % 2 === 0) this.drum('shaker', t, dg * 0.42);
      if (s16 === 14 && bar % 2 === 1) this.drum('tom', t, dg * 0.6);
    } else if (tr.drum === 'drive') {
      if (s16 % 4 === 0) this.drum('kick', t, dg * 0.95);
      if (s16 === 4 || s16 === 12) this.drum('taiko', t, dg * 0.7);
      if (s16 % 2 === 1) this.drum('hat', t, dg * 0.42);
      if (s16 === 10 || s16 === 15) this.drum('tom', t, dg * 0.55);
    } else if (tr.drum === 'doom') {
      if (s16 === 0) this.drum('taiko', t, dg);
      if (s16 === 8 && bar % 2 === 0) this.drum('frame', t, dg * 0.6);
      if (this.boss && s16 === 12) this.drum('kick', t, dg * 0.6);
    }

    // Combat layer
    if (this.combat > 0.08) this.scheduleCombat(s16, t, stepDur, off, bar);

    // Boss layer
    if (this.boss && tr.amb === 'sanctum') this.scheduleBoss(s16, t, stepDur, bar);
  }

  leadPhrase(bar, t, stepDur, barDur) {
    const tr = this.track;
    const scale = SCALES[tr.scale] || SCALES.minor;
    const prog = tr.prog[(bar + 2) % tr.prog.length];
    const [off] = prog;
    const ph = (bar / 2) % 4;
    // simple curated motifs by phrase index (degrees)
    const motifs = [
      [[0, 4, 4], [1, 3, 4], [2, 3, 6], [4, 2, 8]],
      [[4, 3, 2], [3, 4, 4], [2, 6, 6], [1, 3, 4]],
      [[2, 4, 4], [4, 3, 6], [3, 3, 4], [1, 4, 8]],
      [[0, 3, 2], [2, 4, 4], [4, 3, 6], [3, 2, 8]]
    ];
    const motif = motifs[Math.floor(ph) % motifs.length];
    let pos = 0;
    for (const [deg, len, wait] of motif) {
      if (pos >= 16) break;
      const semi = scale[deg % scale.length] + 12 * (Math.floor(deg / scale.length) + 1);
      const f = midi(tr.root + off + semi);
      const when = t + pos * stepDur;
      const dur = len * stepDur;
      const g = tr.lead * (0.85 + this.rng() * 0.25);
      if (tr.leadStyle === 'flute') this.flute(f, when, dur * 1.25, g, 'music', 0.15);
      else if (tr.leadStyle === 'horn') this.horn(f, when, dur * 1.1, g, 'music', -0.15, 0.3);
      else if (tr.leadStyle === 'glass') this.bell(f, when, dur * 2.2, g * 0.9, 'music', -0.2);
      else if (tr.leadStyle === 'choir') { this.tone({ t: when, type: 'sine', f0: f, dur: dur * 1.5, gain: g * 0.7, attack: Math.min(0.6, dur * 0.4), hold: dur * 0.6, bus: 'music', pan: 0.2 }); this.tone({ t: when, type: 'triangle', f0: f * 0.5, dur: dur * 1.5, gain: g * 0.35, attack: Math.min(0.7, dur * 0.4), bus: 'music' }); }
      pos += wait;
    }
  }

  scheduleCombat(s16, t, stepDur, off, bar) {
    const tr = this.track;
    const inten = this.combat;
    const dg = 0.3 * inten;
    // driving low pulse on 8ths
    if (s16 % 2 === 0) {
      const rootM = tr.root - 12 + off;
      this.tone({ t, type: 'sawtooth', f0: midi(rootM + (s16 % 4 === 0 ? 0 : 7)), dur: stepDur * 1.5, gain: 0.14 * inten, attack: 0.006, bus: 'music', filter: 'lowpass', cutoff: 320, cutoff1: 160, q: 2 });
    }
    if (s16 % 4 === 0) this.drum('kick', t, dg);
    if (s16 % 4 === 2) this.drum('shaker', t, dg * 0.8);
    if (s16 === 6 || s16 === 11 || s16 === 14) this.drum('tom', t, dg * 0.62);
    if (s16 === 8 && bar % 2 === 1) this.drum('taiko', t, dg * 0.8);
    // tension strings: quick minor-second stabs
    if (s16 === 4 || s16 === 12) {
      const f = midi(tr.root + off + 12 + 7);
      this.tone({ t, type: 'sawtooth', f0: f, f1: f * 1.01, dur: stepDur * 2.2, gain: 0.08 * inten, attack: 0.015, bus: 'music', filter: 'lowpass', cutoff: 1700, q: 1.4 });
      this.tone({ t, type: 'sawtooth', f0: f * 1.06, dur: stepDur * 2.0, gain: 0.05 * inten, attack: 0.02, bus: 'music', filter: 'lowpass', cutoff: 1500, q: 1.2 });
    }
  }

  scheduleBoss(s16, t, stepDur, bar) {
    const tr = this.track;
    const ph = this.boss;
    // ominous pulse
    if (s16 % 4 === 0) this.drum('kick', t, ph >= 3 ? 0.4 : 0.3);
    if (ph >= 2) {
      if (s16 === 0) {
        const f = midi(tr.root + 12 + 1);
        this.tone({ t, type: 'sawtooth', f0: f * 0.5, dur: stepDur * 14, gain: 0.16, attack: 0.5, hold: stepDur * 8, bus: 'music', filter: 'lowpass', cutoff: 600, q: 1.5 });
        this.tone({ t, type: 'sine', f0: f, dur: stepDur * 14, gain: 0.1, attack: 0.6, hold: stepDur * 8, bus: 'music' });
      }
    }
    if (ph >= 3) {
      if (s16 % 2 === 1) this.drum('shaker', t, 0.24);
      if (s16 === 6 || s16 === 13) this.drum('taiko', t, 0.3);
      if (s16 === 0 && bar % 2 === 0) this.bell(midi(tr.root + 24 + 1), t, 2.8, 0.2, 'music', -0.3);
    }
  }

  startAmbience() {
    const c = this.ctx; if (!c) return;
    const tr = this.track;
    // noise bed
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = c.createBiquadFilter(); const g = c.createGain();
    const bedCfg = {
      town: { type: 'lowpass', freq: 340, gain: 0.1, q: 0.5 },
      mirefen: { type: 'bandpass', freq: 260, gain: 0.14, q: 0.6 },
      wolds: { type: 'bandpass', freq: 520, gain: 0.18, q: 0.5 },
      reach: { type: 'lowpass', freq: 130, gain: 0.24, q: 0.6 },
      sanctum: { type: 'bandpass', freq: 170, gain: 0.16, q: 0.7 }
    }[tr.amb] || { type: 'lowpass', freq: 400, gain: 0.1, q: 0.5 };
    f.type = bedCfg.type; f.frequency.value = bedCfg.freq; f.Q.value = bedCfg.q;
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(bedCfg.gain, c.currentTime + 0.3, 0.9);
    src.connect(f); f.connect(g); g.connect(this.ambGain);
    src.start();
    // slow modulation for wind
    const lfo = c.createOscillator(); lfo.frequency.value = tr.amb === 'reach' || tr.amb === 'town' ? 0.09 : 0.16;
    const lg = c.createGain(); lg.gain.value = bedCfg.freq * 0.35;
    lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    this.ambNodes.push({ src, g, lfo });
  }

  stopAmbience(fade = 0.6) {
    const c = this.ctx; if (!c) return;
    for (const n of this.ambNodes) {
      try {
        n.g.gain.cancelScheduledValues(c.currentTime);
        n.g.gain.setTargetAtTime(0.0001, c.currentTime, fade / 3);
        n.src.stop(c.currentTime + fade + 0.2);
        n.lfo.stop(c.currentTime + fade + 0.2);
      } catch {}
    }
    this.ambNodes = [];
  }

  ambEvent(t) {
    const amb = this.track.amb;
    const r = this.rng();
    if (amb === 'town') {
      if (r < 0.45) { // distant chatter-like murmur
        this.noiseHit({ t, dur: 1.1, gain: 0.04, type: 'bandpass', f0: 480 + this.rng() * 220, q: 2.2, bus: 'amb', attack: 0.25 });
      } else if (r < 0.8) { // fire crackle
        for (let i = 0; i < 4; i++) this.noiseHit({ t: t + i * 0.07 + this.rng() * 0.04, dur: 0.03, gain: 0.07, type: 'highpass', f0: 2400, q: 0.8, bus: 'amb' });
      } else {
        this.bell(midi(74 + Math.floor(this.rng() * 3) * 2), t, 1.6, 0.045, 'amb', 0.5);
      }
    } else if (amb === 'mirefen') {
      if (r < 0.55) { // frog croaks
        const base = 150 + this.rng() * 130;
        for (let i = 0; i < 3; i++) this.tone({ t: t + i * 0.13, type: 'sawtooth', f0: base, f1: base * 1.35, dur: 0.09, gain: 0.05, attack: 0.01, bus: 'amb', filter: 'bandpass', cutoff: base * 1.8, q: 4, pan: (this.rng() - 0.5) * 1.2 });
      } else if (r < 0.82) { // water bubble/drip
        this.tone({ t, type: 'sine', f0: 620 + this.rng() * 500, f1: 1300 + this.rng() * 400, dur: 0.09, gain: 0.04, attack: 0.004, bus: 'amb', pan: (this.rng() - 0.5) });
      } else { // low drone swell
        this.tone({ t, type: 'sawtooth', f0: midi(36), dur: 3.2, gain: 0.05, attack: 1.4, hold: 0.6, bus: 'amb', filter: 'lowpass', cutoff: 180, q: 1.5 });
      }
    } else if (amb === 'wolds') {
      if (r < 0.5) { // wind gust
        this.noiseHit({ t, dur: 1.8, gain: 0.11, type: 'bandpass', f0: 380, f1: 760, q: 1.6, bus: 'amb', attack: 0.7 });
      } else if (r < 0.78) { // dry rattle / embers
        for (let i = 0; i < 5; i++) this.noiseHit({ t: t + i * 0.05, dur: 0.03, gain: 0.055, type: 'highpass', f0: 3200, bus: 'amb' });
      } else { // hawk cry far away
        this.tone({ t, type: 'sawtooth', f0: 1500, f1: 900, dur: 0.5, gain: 0.025, attack: 0.04, bus: 'amb', filter: 'bandpass', cutoff: 1600, q: 5, pan: 0.6 });
      }
    } else if (amb === 'reach') {
      if (r < 0.48) { // lava rumble
        this.tone({ t, type: 'sine', f0: 46, f1: 32, dur: 2.2, gain: 0.12, attack: 0.5, hold: 0.5, bus: 'amb' });
        this.noiseHit({ t, dur: 2.0, gain: 0.06, type: 'lowpass', f0: 160, q: 0.7, bus: 'amb', attack: 0.6 });
      } else if (r < 0.8) { // fire burst
        this.noiseHit({ t, dur: 0.4, gain: 0.08, type: 'bandpass', f0: 700, f1: 240, q: 0.7, bus: 'amb' });
      } else { // ember crackle
        for (let i = 0; i < 6; i++) this.noiseHit({ t: t + i * 0.045, dur: 0.025, gain: 0.07, type: 'highpass', f0: 2600, bus: 'amb' });
      }
    } else if (amb === 'sanctum') {
      if (r < 0.45) { // ghostly whisper
        this.noiseHit({ t, dur: 1.4, gain: 0.06, type: 'bandpass', f0: 900 + this.rng() * 600, f1: 500, q: 5, bus: 'amb', attack: 0.5, pan: (this.rng() - 0.5) });
      } else if (r < 0.75) { // distant chime
        this.bell(midi(72 + Math.floor(this.rng() * 3) * 3), t, 3.0, 0.055, 'amb', (this.rng() - 0.5) * 1.2);
      } else {
        this.tone({ t, type: 'sawtooth', f0: midi(31), dur: 3.4, gain: 0.07, attack: 1.2, hold: 1.0, bus: 'amb', filter: 'lowpass', cutoff: 150, q: 2 });
      }
    }
  }

  // ------------------------------------------------------------- SFX
  sfx(name, opts = {}) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || this.muted) return;
    const now = c.currentTime;
    const gap = name === 'uiHover' ? 30 : name === 'hit' ? 35 : 45;
    const last = this.throttle.get(name) || 0;
    if (now - last < gap / 1000) return;
    this.throttle.set(name, now);
    const g = clamp((opts.gain ?? 1) * (opts.vol ?? 1), 0, 2.5);
    if (g <= 0.01) return;
    let t = now + 0.005;
    if (opts.delay) t += opts.delay;
    const pan = opts.pan || 0;
    const S = (o) => o.t = t;
    switch (name) {
      case 'cleave':
        this.noiseHit({ t, dur: 0.2, gain: 0.36 * g, type: 'bandpass', f0: 2400, f1: 600, q: 0.9, pan });
        this.tone({ t: t + 0.02, type: 'sine', f0: 1500, f1: 900, dur: 0.14, gain: 0.12 * g, pan });
        break;
      case 'shield_bash':
        this.tone({ t, type: 'sine', f0: 150, f1: 48, dur: 0.24, gain: 0.55 * g });
        this.noiseHit({ t, dur: 0.16, gain: 0.3 * g, type: 'lowpass', f0: 900, f1: 180, q: 0.8 });
        this.tone({ t, type: 'square', f0: 420, f1: 300, dur: 0.14, gain: 0.1 * g, filter: 'bandpass', cutoff: 700, q: 2 });
        break;
      case 'whirlwind':
        this.noiseHit({ t, dur: 0.26, gain: 0.3 * g, type: 'bandpass', f0: 500, f1: 1900, q: 1.2, pan });
        this.noiseHit({ t: t + 0.13, dur: 0.3, gain: 0.3 * g, type: 'bandpass', f0: 2000, f1: 420, q: 1.0, pan });
        this.tone({ t, type: 'sine', f0: 90, f1: 55, dur: 0.35, gain: 0.28 * g });
        break;
      case 'iron_skin':
        this.bell(330, t, 0.8, 0.22 * g, 'sfx'); this.bell(495, t + 0.03, 0.6, 0.14 * g, 'sfx');
        this.noiseHit({ t, dur: 0.35, gain: 0.16 * g, type: 'highpass', f0: 2600, f1: 5200, q: 1, attack: 0.08 });
        break;
      case 'warhorn':
        this.horn(midi(50), t, 1.0, 0.42 * g, 'sfx', pan, 0.55);
        this.horn(midi(57), t + 0.05, 0.92, 0.28 * g, 'sfx', pan, 0.5);
        this.horn(midi(62), t + 0.1, 0.82, 0.2 * g, 'sfx', pan, 0.5);
        break;
      case 'dawnbreaker':
        this.tone({ t, type: 'sine', f0: 115, f1: 38, dur: 0.65, gain: 0.55 * g });
        this.noiseHit({ t, dur: 0.7, gain: 0.3 * g, type: 'lowpass', f0: 1600, f1: 140, q: 0.8 });
        this.bell(midi(74), t + 0.02, 1.4, 0.2 * g, 'sfx'); this.bell(midi(81), t + 0.06, 1.2, 0.14 * g, 'sfx');
        this.noiseHit({ t, dur: 0.4, gain: 0.12 * g, type: 'highpass', f0: 3000, f1: 6000, q: 1 });
        break;
      case 'ember_bolt': case 'emberBolt':
        this.noiseHit({ t, dur: 0.12, gain: 0.26 * g, type: 'bandpass', f0: 1900, f1: 650, q: 1.1, pan });
        this.tone({ t, type: 'triangle', f0: 760, f1: 320, dur: 0.12, gain: 0.16 * g, pan });
        break;
      case 'cinder_lance':
        this.noiseHit({ t, dur: 0.32, gain: 0.36 * g, type: 'highpass', f0: 700, f1: 3400, q: 0.9, pan });
        this.tone({ t, type: 'sawtooth', f0: 1900, f1: 520, dur: 0.28, gain: 0.14 * g, filter: 'lowpass', cutoff: 2400, pan });
        this.tone({ t, type: 'sine', f0: 130, f1: 55, dur: 0.3, gain: 0.32 * g });
        break;
      case 'flame_nova':
        this.noiseHit({ t, dur: 0.4, gain: 0.4 * g, type: 'lowpass', f0: 1100, f1: 160, q: 0.9 });
        this.tone({ t, type: 'sine', f0: 120, f1: 40, dur: 0.4, gain: 0.45 * g });
        break;
      case 'blink':
        [880, 1175, 1568].forEach((f, i) => this.bell(f, t + i * 0.035, 0.35, 0.13 * g, 'sfx'));
        this.noiseHit({ t, dur: 0.2, gain: 0.14 * g, type: 'highpass', f0: 500, f1: 4500, q: 1.2, attack: 0.06 });
        break;
      case 'meteorCast':
        this.tone({ t, type: 'sine', f0: 1500, f1: 280, dur: 0.8, gain: 0.12 * g, attack: 0.1, pan });
        this.noiseHit({ t, dur: 0.85, gain: 0.16 * g, type: 'bandpass', f0: 1800, f1: 380, q: 2.5, attack: 0.1, pan });
        break;
      case 'meteorHit': case 'meteor':
        this.tone({ t, type: 'sine', f0: 110, f1: 32, dur: 0.8, gain: 0.7 * g });
        this.noiseHit({ t, dur: 0.95, gain: 0.5 * g, type: 'lowpass', f0: 1800, f1: 90, q: 0.8 });
        this.noiseHit({ t: t + 0.04, dur: 0.35, gain: 0.22 * g, type: 'bandpass', f0: 2600, f1: 700, q: 1.4 });
        break;
      case 'dawnfall': case 'dawnfallCast':
        [523, 659, 784, 1047].forEach((f, i) => this.bell(f, t + i * 0.05, 0.9, 0.14 * g, 'sfx'));
        this.noiseHit({ t, dur: 0.5, gain: 0.16 * g, type: 'highpass', f0: 2600, f1: 6500, q: 0.8, attack: 0.1 });
        break;
      case 'quick_cut': case 'quickCut':
        this.noiseHit({ t, dur: 0.09, gain: 0.3 * g, type: 'bandpass', f0: 3600, f1: 1400, q: 1.1, pan });
        this.tone({ t, type: 'sine', f0: 2100, f1: 1500, dur: 0.07, gain: 0.08 * g, pan });
        break;
      case 'venom_edge': case 'venomEdge':
        this.noiseHit({ t, dur: 0.2, gain: 0.24 * g, type: 'bandpass', f0: 1400, f1: 420, q: 3, pan });
        this.tone({ t, type: 'sine', f0: 240, f1: 90, dur: 0.2, gain: 0.2 * g, pan });
        break;
      case 'fan_of_knives': case 'fanOfKnives':
        for (let i = 0; i < 3; i++) this.noiseHit({ t: t + i * 0.04, dur: 0.1, gain: 0.22 * g, type: 'bandpass', f0: 2800 + i * 500, f1: 1200, q: 1.5, pan: pan + (i - 1) * 0.2 });
        break;
      case 'shadowstep':
        this.noiseHit({ t, dur: 0.32, gain: 0.26 * g, type: 'bandpass', f0: 180, f1: 1100, q: 1.5, attack: 0.06, pan });
        this.tone({ t, type: 'sine', f0: 900, f1: 220, dur: 0.26, gain: 0.1 * g, pan });
        break;
      case 'smoke_veil': case 'smoke':
        this.noiseHit({ t, dur: 1.0, gain: 0.24 * g, type: 'highpass', f0: 4000, f1: 500, q: 0.8, attack: 0.25, pan });
        this.tone({ t, type: 'sine', f0: 110, f1: 70, dur: 0.8, gain: 0.16 * g, attack: 0.2, pan });
        break;
      case 'nightfall':
        this.tone({ t, type: 'sawtooth', f0: 70, f1: 50, dur: 0.9, gain: 0.22 * g, filter: 'lowpass', cutoff: 400, attack: 0.1 });
        for (let i = 0; i < 4; i++) {
          this.noiseHit({ t: t + 0.08 + i * 0.13, dur: 0.11, gain: 0.24 * g, type: 'bandpass', f0: 3000 - i * 300, f1: 1100, q: 1.2, pan });
          this.tone({ t: t + 0.08 + i * 0.13, type: 'sine', f0: 1600 - i * 180, f1: 900, dur: 0.1, gain: 0.08 * g });
        }
        break;
      case 'cast':
        this.tone({ t, type: 'sine', f0: 700, f1: 1100, dur: 0.09, gain: 0.06 * g, pan });
        break;
      case 'hit': {
        const crit = opts.crit;
        this.tone({ t, type: 'sine', f0: crit ? 190 : 160, f1: 62, dur: 0.1, gain: (crit ? 0.5 : 0.32) * g, pan });
        this.noiseHit({ t, dur: 0.055, gain: (crit ? 0.3 : 0.2) * g, type: 'bandpass', f0: crit ? 1900 : 950, f1: 500, q: 1.0, pan });
        if (crit) { this.tone({ t, type: 'sine', f0: 2300, f1: 1700, dur: 0.14, gain: 0.14 * g, pan }); this.tone({ t: t + 0.02, type: 'triangle', f0: 320, f1: 190, dur: 0.16, gain: 0.16 * g, pan }); }
        break;
      }
      case 'playerHurt':
        this.tone({ t, type: 'sine', f0: 140, f1: 60, dur: 0.15, gain: 0.45 * g });
        this.tone({ t, type: 'sawtooth', f0: 250, f1: 140, dur: 0.16, gain: 0.12 * g, filter: 'lowpass', cutoff: 700 });
        break;
      case 'playerDie':
        [146.8, 174.6, 220, 293.7].forEach((f, i) => this.tone({ t: t + i * 0.12, type: 'triangle', f0: f, dur: 1.6, gain: 0.2 * g, attack: 0.1, hold: 0.5, filter: 'lowpass', cutoff: 900 }));
        this.tone({ t, type: 'sine', f0: 80, f1: 36, dur: 1.0, gain: 0.4 * g });
        break;
      case 'monsterDie':
        this.noiseHit({ t, dur: 0.26, gain: 0.26 * g, type: 'lowpass', f0: 900, f1: 180, q: 0.8, pan });
        this.tone({ t, type: 'triangle', f0: 280, f1: 80, dur: 0.25, gain: 0.14 * g, pan });
        break;
      case 'eliteDie':
        this.noiseHit({ t, dur: 0.4, gain: 0.34 * g, type: 'lowpass', f0: 1300, f1: 150, q: 0.8, pan });
        this.tone({ t, type: 'sine', f0: 100, f1: 36, dur: 0.5, gain: 0.45 * g });
        this.bell(midi(76), t + 0.06, 1.2, 0.16 * g, 'sfx', pan);
        break;
      case 'bossRoar': case 'enrage':
        this.tone({ t, type: 'sawtooth', f0: 62, f1: 38, dur: 1.3, gain: 0.45 * g, attack: 0.08, hold: 0.3, filter: 'lowpass', cutoff: 420, q: 2.5 });
        this.tone({ t: t + 0.05, type: 'sawtooth', f0: 93, f1: 55, dur: 1.0, gain: 0.24 * g, attack: 0.1, filter: 'lowpass', cutoff: 600, q: 2, detune: 14 });
        this.noiseHit({ t, dur: 1.3, gain: 0.3 * g, type: 'lowpass', f0: 520, f1: 140, q: 1.2, attack: 0.1 });
        break;
      case 'bossPhase':
        this.sfx('bossRoar', { gain: g * 1.1 });
        this.drum('gong', t + 0.05, 0.42 * g, 'sfx');
        this.tone({ t: t + 0.1, type: 'sine', f0: 115, f1: 32, dur: 1.2, gain: 0.45 * g });
        [midi(50), midi(57), midi(62)].forEach((f, i) => this.tone({ t: t + 0.2, type: 'sawtooth', f0: f, dur: 1.6, gain: 0.09 * g, attack: 0.3, filter: 'lowpass', cutoff: 900 }));
        break;
      case 'bossDie':
        this.tone({ t, type: 'sine', f0: 120, f1: 26, dur: 1.4, gain: 0.8 * g });
        this.noiseHit({ t, dur: 1.6, gain: 0.5 * g, type: 'lowpass', f0: 2200, f1: 70, q: 0.8 });
        this.drum('gong', t + 0.1, 0.5 * g, 'sfx');
        [midi(62), midi(66), midi(69), midi(74)].forEach((f, i) => this.bell(f, t + 0.5 + i * 0.15, 2.6, 0.16 * g, 'sfx'));
        break;
      case 'telegraph':
        this.tone({ t, type: 'sine', f0: 96, f1: 70, dur: 0.1, gain: 0.12 * (opts.gain ?? 1), pan });
        break;
      case 'wardBreak': case 'bloomPop':
        this.noiseHit({ t, dur: 0.3, gain: 0.3 * g, type: 'highpass', f0: 3000, f1: 1200, q: 1.2, pan });
        [1320, 1760, 2200].forEach((f, i) => this.tone({ t: t + i * 0.03, type: 'sine', f0: f, dur: 0.3, gain: 0.12 * g, pan }));
        break;
      case 'levelUp':
        [midi(62), midi(66), midi(69), midi(74), midi(78), midi(81)].forEach((f, i) => this.bell(f, t + i * 0.07, 1.5, 0.18 * g, 'sfx'));
        this.padChord([midi(50), midi(57), midi(62), midi(66)], t + 0.1, 2.2, 0.24 * g, 1800, 'triangle', 0, 'sfx');
        this.noiseHit({ t: t + 0.2, dur: 0.8, gain: 0.1 * g, type: 'highpass', f0: 4200, f1: 7600, q: 0.8, attack: 0.3 });
        break;
      case 'talent':
        this.bell(midi(74), t, 1.2, 0.2 * g, 'sfx'); this.bell(midi(81), t + 0.09, 1.2, 0.16 * g, 'sfx');
        this.noiseHit({ t, dur: 0.3, gain: 0.1 * g, type: 'highpass', f0: 3600, q: 0.8, attack: 0.08 });
        break;
      case 'potion':
        for (let i = 0; i < 3; i++) this.tone({ t: t + i * 0.07, type: 'sine', f0: 280 + i * 75, f1: 520 + i * 80, dur: 0.08, gain: 0.16 * g });
        this.bell(midi(79), t + 0.25, 0.8, 0.1 * g, 'sfx');
        break;
      case 'drop': {
        const rar = opts.rar ?? 0;
        const notes = [[midi(74)], [midi(74), midi(78)], [midi(74), midi(78), midi(81)], [midi(74), midi(78), midi(81), midi(86)], [midi(62), midi(69), midi(74), midi(78), midi(86)]][Math.max(0, Math.min(4, rar))];
        notes.forEach((f, i) => this.bell(f, t + i * 0.06, rar >= 3 ? 1.6 : 0.8, (0.07 + rar * 0.028) * g, 'sfx'));
        break;
      }
      case 'pick':
        this.bell(midi(79), t, 0.5, 0.12 * g, 'sfx'); this.bell(midi(86), t + 0.05, 0.5, 0.09 * g, 'sfx');
        this.noiseHit({ t, dur: 0.08, gain: 0.1 * g, type: 'bandpass', f0: 2400, q: 1.2 });
        break;
      case 'gold':
        this.tone({ t, type: 'sine', f0: 2400, f1: 2900, dur: 0.08, gain: 0.08 * g, pan: pan - 0.1 });
        this.tone({ t: t + 0.05, type: 'sine', f0: 3000, f1: 2600, dur: 0.09, gain: 0.07 * g, pan: pan + 0.1 });
        break;
      case 'buy':
        this.tone({ t, type: 'sine', f0: 1900, f1: 2300, dur: 0.07, gain: 0.1 * g }); this.tone({ t: t + 0.06, type: 'sine', f0: 2600, dur: 0.12, gain: 0.08 * g });
        this.noiseHit({ t: t + 0.04, dur: 0.1, gain: 0.12 * g, type: 'lowpass', f0: 600, q: 0.8 });
        break;
      case 'sell': case 'sell_junk':
        this.tone({ t, type: 'sine', f0: 2200, dur: 0.07, gain: 0.08 * g }); this.tone({ t: t + 0.05, type: 'sine', f0: 1750, dur: 0.12, gain: 0.09 * g });
        break;
      case 'equip': case 'unequip':
        this.noiseHit({ t, dur: 0.12, gain: 0.16 * g, type: 'bandpass', f0: 1300, f1: 500, q: 1.4 });
        this.tone({ t: t + 0.05, type: 'square', f0: 520, f1: 380, dur: 0.06, gain: 0.05 * g, filter: 'lowpass', cutoff: 900 });
        break;
      case 'gate': case 'zone':
        this.noiseHit({ t, dur: 1.2, gain: 0.3 * g, type: 'bandpass', f0: 300, f1: 2400, q: 1.4, attack: 0.2 });
        this.padChord([midi(62), midi(69), midi(74)], t + 0.1, 1.8, 0.24 * g, 1600, 'triangle', 0, 'sfx');
        [midi(74), midi(81), midi(86)].forEach((f, i) => this.bell(f, t + 0.35 + i * 0.1, 1.6, 0.12 * g, 'sfx'));
        break;
      case 'respawn':
        this.noiseHit({ t, dur: 0.7, gain: 0.14 * g, type: 'highpass', f0: 1200, f1: 4200, q: 0.8, attack: 0.25 });
        [midi(57), midi(62), midi(69), midi(74)].forEach((f, i) => this.bell(f, t + i * 0.09, 1.4, 0.12 * g, 'sfx'));
        break;
      case 'victory':
        [midi(50), midi(57), midi(62), midi(66), midi(69), midi(74)].forEach((f, i) => this.horn(f, t + i * 0.03, 2.2, 0.2 * g, 'sfx', (i - 2.5) * 0.12, 0.55));
        [midi(74), midi(78), midi(81), midi(86)].forEach((f, i) => this.bell(f, t + 0.33 + i * 0.1, 2.6, 0.18 * g, 'sfx'));
        this.drum('taiko', t, 0.45 * g, 'sfx'); this.drum('taiko', t + 0.45, 0.4 * g, 'sfx');
        break;
      case 'uiClick': this.tone({ t, type: 'sine', f0: 780, f1: 560, dur: 0.055, gain: 0.12 * g, bus: 'ui' }); break;
      case 'uiHover': this.tone({ t, type: 'sine', f0: 1050, dur: 0.03, gain: 0.035 * g, bus: 'ui' }); break;
      case 'uiOpen': this.pluck(midi(72), t, 0.22, 0.1 * g, 'ui'); this.pluck(midi(77), t + 0.04, 0.25, 0.08 * g, 'ui'); break;
      case 'uiClose': this.pluck(midi(77), t, 0.16, 0.08 * g, 'ui'); this.pluck(midi(69), t + 0.04, 0.2, 0.07 * g, 'ui'); break;
      case 'error': this.tone({ t, type: 'square', f0: 190, f1: 140, dur: 0.16, gain: 0.08 * g, filter: 'lowpass', cutoff: 520, bus: 'ui' }); break;
      case 'chat': this.tone({ t, type: 'sine', f0: 920, f1: 760, dur: 0.05, gain: 0.05 * g, bus: 'ui' }); break;
      case 'invite': [midi(76), midi(81)].forEach((f, i) => this.bell(f, t + i * 0.09, 0.6, 0.11 * g, 'ui')); break;
      case 'roll': this.drum('frame', t, 0.2 * g, 'ui'); break;
      case 'telegraphWarn': this.tone({ t, type: 'triangle', f0: 520, f1: 380, dur: 0.16, gain: 0.06 * g, bus: 'ui' }); break;
      case 'heartbeat': this.tone({ t, type: 'sine', f0: 65, f1: 42, dur: 0.14, gain: 0.22 * g, bus: 'ui' }); break;
      case 'join': this.bell(midi(69), t, 0.9, 0.1 * g, 'ui'); break;
      default: break;
    }
  }
}
