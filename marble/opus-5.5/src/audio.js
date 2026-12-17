// Every sound is made here, in code, and every instrument is fired clay:
// porcelain bowls, a clay-pot drum (udu), a ghatam, an ocarina and a blown jug.
import { THEME } from './themes.js';
import { Rng, hash } from './rng.js';

const SCALES = { pent: [0, 2, 4, 7, 9], major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 4, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11] };
const PROGS = [[0, 5, 3, 4], [0, 3, 4, 3], [0, 4, 5, 3], [0, 2, 3, 4], [5, 3, 0, 4]];
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class Sound {
  constructor(film) {
    this.film = film; this.muted = false; this.ready = false; this.ctx = null; this.beatDone = -1; this.sim = null; this.off = null; this.duck = 1;
    try { this.init(); } catch (e) { console.warn('no sound', e); }
  }
  init() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = (this.ctx = new AC({ latencyHint: 'interactive' }));
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = 0.5;
    this.music = ctx.createGain(); this.music.gain.value = 0.8;
    this.fxBus = ctx.createGain(); this.fxBus.gain.value = 1;
    this.music.connect(this.lp); this.fxBus.connect(this.lp); this.lp.connect(comp); comp.connect(this.master); this.master.connect(ctx.destination);
    // a small stone room
    this.verb = ctx.createConvolver(); this.verb.buffer = this.impulse(2.4);
    this.wet = ctx.createGain(); this.wet.gain.value = 0.32; this.verb.connect(this.wet); this.wet.connect(this.lp);
    this.buf = {
      ting: this.render(1.8, (t) => this.modal(t, 1046.5, [[1, 1, 1.6], [2.32, 0.5, 2.6], [4.25, 0.32, 4], [6.63, 0.2, 6], [9.38, 0.1, 9]], 0.0015)),
      tock: this.render(0.7, (t) => this.modal(t, 261.6, [[1, 1, 9], [3.93, 0.35, 22], [9.2, 0.12, 40]], 0.001) + (t < 0.004 ? (Math.random() - 0.5) * (1 - t / 0.004) * 0.6 : 0)),
      udu: this.render(0.9, (t) => { const f = 92 + 46 * (1 - Math.exp(-t * 9)); return Math.sin(2 * Math.PI * (92 * t + 46 * (t - (1 - Math.exp(-t * 9)) / 9))) * Math.exp(-t * 5) * Math.min(1, t * 400) * 0.9 + (t < 0.01 ? (Math.random() - 0.5) * 0.5 * (1 - t / 0.01) : 0) + 0 * f; }),
      ghatam: this.render(0.25, (t) => (Math.sin(2 * Math.PI * 640 * t) * 0.5 + Math.sin(2 * Math.PI * 1530 * t) * 0.3) * Math.exp(-t * 38) + (Math.random() - 0.5) * Math.exp(-t * 80) * 0.6),
      shaker: this.render(0.12, (t) => (Math.random() - 0.5) * Math.min(1, t * 120) * Math.exp(-t * 40), 'hp'),
      shatter: this.render(0.9, (() => { const pings = Array.from({ length: 14 }, () => [2000 + Math.random() * 6000, Math.random() * 0.12, 20 + Math.random() * 40]); return (t) => { let s = (Math.random() - 0.5) * Math.exp(-t * 30) * 0.5; for (const [f, d, k] of pings) if (t > d) s += Math.sin(2 * Math.PI * f * (t - d)) * Math.exp(-(t - d) * k) * 0.13; return s; }; })(), 'hp'),
      plop: this.render(1.2, (t) => Math.sin(2 * Math.PI * (70 * t + 300 * (1 - Math.exp(-t * 12)) / 12)) * Math.exp(-t * 6) * 0.9 + (Math.random() - 0.5) * Math.exp(-t * 14) * 0.25, 'lp'),
      crack: this.render(0.5, (t) => ((Math.random() - 0.5) * Math.exp(-t * 25) + Math.sin(2 * Math.PI * 1900 * t) * Math.exp(-t * 18) * 0.4 + Math.sin(2 * Math.PI * 2870 * t) * Math.exp(-t * 22) * 0.3) * 0.8),
      whoosh: this.render(0.45, (() => { let a = 0, b = 0; return (t) => { const x = Math.random() - 0.5; a += (x - a) * (0.05 + 0.4 * Math.sin(Math.PI * t / 0.45)); b += (a - b) * 0.3; return (a - b) * Math.sin(Math.PI * t / 0.45) * 3; }; })()),
    };
    this.ready = true;
    if (this.film) this.unlock();
  }
  impulse(sec) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (0.6 - 0.4 * t / sec); d[i] = lp * Math.pow(1 - t / sec, 2.2) * (t < 0.01 ? t / 0.01 : 1); } }
    return b;
  }
  modal(t, f0, parts, attack) {
    let s = 0;
    for (const [r, a, k] of parts) s += Math.sin(2 * Math.PI * f0 * r * t + r) * a * Math.exp(-t * k);
    return s * Math.min(1, t / attack) * 0.45;
  }
  render(sec, fn, filt) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let y = 0, x1 = 0;
    for (let i = 0; i < n; i++) {
      let v = fn(i / ctx.sampleRate);
      if (filt === 'hp') { const o = v - x1 + 0.9 * y; x1 = v; y = o; v = o; } else if (filt === 'lp') { y += (v - y) * 0.2; v = y; }
      d[i] = v * Math.min(1, (n - i) / 200);
    }
    return b;
  }
  unlock() {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05); }

  // ---- playing things -------------------------------------------------------------------------
  play(name, { when = 0, rate = 1, gain = 1, pan = 0, verb = 0.3, bus } = {}) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.buf[name]; src.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain;
    let node = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); node = p; }
    src.connect(g); node.connect(bus || this.fxBus);
    if (verb) { const s = ctx.createGain(); s.gain.value = verb; node.connect(s); s.connect(this.verb); }
    src.start(Math.max(ctx.currentTime, when)); this.count = (this.count || 0) + 1;
  }
  tone(freq, when, dur, { type = 'sine', gain = 0.2, attack = 0.02, verb = 0.4, vib = 0, breath = 0, bus, bend = 0, pan = 0 } = {}) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = Math.max(ctx.currentTime, when);
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq * (1 - bend), t); if (bend) o.frequency.exponentialRampToValueAtTime(freq, t + 0.08);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2; lg.gain.value = freq * vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
    let node = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
    node.connect(bus || this.music);
    if (verb) { const s = ctx.createGain(); s.gain.value = verb; node.connect(s); s.connect(this.verb); }
    o.start(t); o.stop(t + dur + 0.05);
    if (breath) this.play('shaker', { when: t, rate: 0.5, gain: breath, verb: 0.2, bus: bus || this.music });
  }

  // ---- the song of a place ---------------------------------------------------------------------
  key(sim, place) {
    const th = THEME[place.theme], sc = SCALES[th.scale];
    return { sc, root: 48 + ((place.root + 5) % 12), prog: PROGS[place.song % PROGS.length], th, r: new Rng(place.song) };
  }
  note(k, deg, oct = 0) { const n = k.sc.length, o = Math.floor(deg / n), d = ((deg % n) + n) % n; return k.root + 12 * (o + oct) + k.sc[d]; }
  reset(sim) { this.sim = sim; this.beatDone = Math.floor(sim.beat) - 1; this.off = null; this.melody = 0; if (this.lp && this.ctx) { this.lp.frequency.cancelScheduledValues(this.ctx.currentTime); this.lp.frequency.setTargetAtTime(20000, this.ctx.currentTime, 0.05); } }
  drift() { return 1; }

  // When will beat b be heard? Game time is the master; this keeps a smoothed offset to the sound clock.
  at(sim, b) {
    const W = sim.world; let r = sim.a;
    if (b < r.beat) { let i = r.i; while (i > 0 && W.row(i).beat > b) i--; r = W.row(i); }
    else while (b >= r.beat + r.hop) r = W.row(r.i + 1);
    const t = r.t + (b - r.beat) / r.hop * r.dur;
    return t + this.off;
  }
  frame(sim, dt) {
    if (!this.ready) return;
    if (this.film && this.ctx.state !== 'running') this.unlock();
    if (this.ctx.state !== 'running') return;
    const lat = (this.ctx.outputLatency || this.ctx.baseLatency || 0.02);
    const want = this.ctx.currentTime + 0.02 - sim.t;
    if (this.off == null || Math.abs(want - this.off) > 0.08) this.off = want; else this.off += (want - this.off) * 0.03;
    this.lat = lat;
    if (sim.state !== 'run' && sim.state !== 'hold') return;
    // schedule music a little ahead
    const ahead = sim.beat + 0.35 * (sim.a.bpm / 60);
    if (this.beatDone < sim.beat - 1) this.beatDone = Math.floor(sim.beat * 2) / 2 - 0.5;
    while (this.beatDone + 0.5 <= ahead) {
      this.beatDone += 0.5;
      if (sim.state === 'run' || this.beatDone > sim.beat - 1) this.musicAt(sim, this.beatDone);
    }
  }
  musicAt(sim, b) {
    if (sim.state === 'hold') { return; }
    const W = sim.world;
    let row = sim.a; while (row.beat + row.hop <= b) row = W.row(row.i + 1);
    const place = W.places[row.place], ph = W.phrases[row.phrase], k = this.key(sim, place);
    const when = this.at(sim, b), spb = 60 / row.bpm;
    const inPlace = b - place.beat, bar = Math.floor(inPlace / 4), beatIn = ((inPlace % 4) + 4) % 4;
    const chord = k.prog[bar % 4], ten = ph.tension, streak = sim.streak;
    const half = b % 1 !== 0;
    const energy = Math.min(1, ten * 0.7 + Math.min(streak, 6) * 0.08 + Math.min(1, sim.bounces / 24) * 0.3);
    // drums: udu on the beat, ghatam answers, sand shaker on the off-beats
    if (!half) {
      if (beatIn === 0 || (beatIn === 2 && energy > 0.25)) this.play('udu', { when, gain: 0.7, rate: beatIn === 0 ? 1 : 1.12, verb: 0.15, bus: this.music });
      if (beatIn === 1 || beatIn === 3) this.play('ghatam', { when, gain: 0.32 + energy * 0.2, rate: 1 + 0.06 * (beatIn === 3), verb: 0.2, bus: this.music, pan: 0.2 });
    } else {
      this.play('shaker', { when, gain: 0.16 + energy * 0.12, verb: 0.05, bus: this.music, pan: -0.25 });
      if (energy > 0.55 && beatIn > 2) this.play('ghatam', { when, gain: 0.18, rate: 1.3, verb: 0.2, bus: this.music, pan: -0.3 });
    }
    // the jug: a round bass on the chord root
    if (!half && (beatIn === 0 || (beatIn === 2 && energy > 0.4) || (beatIn === 3 && energy > 0.7))) {
      const n = this.note(k, chord + (beatIn === 3 ? 4 : 0), -1);
      this.tone(midi(n), when, spb * 1.6, { type: 'triangle', gain: 0.2, attack: 0.03, verb: 0.08, bend: 0.06 });
      this.tone(midi(n - 12), when, spb * 1.4, { type: 'sine', gain: 0.22, attack: 0.02, verb: 0 });
    }
    // a bowed bowl hums the chord, one bar at a time
    if (!half && beatIn === 0) for (const d of [0, 2, 4]) this.tone(midi(this.note(k, chord + d, 0)), when, spb * 4.2, { gain: 0.035, attack: spb * 1.2, verb: 0.8, vib: 0.003 });
    // the ocarina joins when you are on a roll
    if (energy > 0.6 || streak >= 4) {
      const pat = [0, 2, 4, 2, 5, 4, 2, 1], i = Math.floor((b * 2) % 8);
      if (!half || streak >= 6) this.tone(midi(this.note(k, chord + pat[i], 1)), when, spb * 0.9, { gain: 0.07, attack: 0.03, verb: 0.5, vib: 0.006, breath: 0.03, pan: 0.15 });
    }
  }

  // ---- reactions -------------------------------------------------------------------------------
  event(e, sim) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const W = sim.world, now = this.ctx.currentTime;
    const row = e.row || sim.a, place = W.places[row.place], k = this.key(sim, place);
    const pan = Math.max(-0.7, Math.min(0.7, sim.m.u / 4));
    if (e.type === 'idle' || (e.type === 'land' && e.first)) {
      this.play('tock', { gain: 0.5, rate: 1, pan, verb: 0.2 });
      this.play('ting', { gain: 0.18, rate: midi(this.note(k, 0, 1)) / 1046.5, pan, verb: 0.5 });
    } else if (e.type === 'land') {
      // the plate you land on rings; a centre landing climbs the scale with the streak
      const bar = Math.floor((row.beat - place.beat) / 4), chord = k.prog[((bar % 4) + 4) % 4];
      const deg = e.grade === 'centre' ? chord + Math.min(e.streak, 9) : chord + [0, 2, 4][Math.floor(Math.abs(e.u * 7)) % 3] + Math.round((row.y - 5) / 2);
      const f = midi(this.note(k, deg, 1));
      this.play('tock', { gain: e.grade === 'rim' ? 0.45 : 0.62, rate: f / 2 / 261.6, pan, verb: 0.2 });
      this.play('ting', { gain: e.grade === 'centre' ? 0.42 : 0.24, rate: f / 1046.5, pan, verb: 0.55 });
      if (e.grade === 'centre' && e.streak >= 2) this.play('ting', { when: now + 0.06, gain: 0.16, rate: (f * 2) / 1046.5, pan: -pan, verb: 0.7 });
      if (e.grade === 'rim') this.play('crack', { gain: 0.25, rate: 1.4, pan, verb: 0.3 });
      if (row.entry && row.i > 0) { [0, 4, 7, 11, 14].forEach((d, i) => this.play('ting', { when: now + 0.04 + i * 0.07, gain: 0.2, rate: midi(this.note(k, d, 1)) / 1046.5, pan: (i - 2) * 0.25, verb: 0.9 })); this.play('udu', { gain: 0.8, rate: 0.7, verb: 0.5 }); }
      if (row.hop >= 2 || (W.row(row.i - 1) && W.row(row.i - 1).hop >= 2)) this.play('udu', { gain: 0.6, rate: 0.8, verb: 0.3 });
      // its break is the hi-hat: half a hop later, behind you
      const t = this.at(sim, row.beat + row.hop * 0.5);
      this.play('shatter', { when: t, gain: 0.15, rate: 0.9 + Math.random() * 0.25, pan: -pan * 0.5, verb: 0.25 });
    } else if (e.type === 'bead') {
      const f = midi(this.note(k, 7 + Math.min(e.run, 10), 1));
      this.play('ting', { gain: 0.2, rate: f / 1046.5, pan, verb: 0.7 });
    } else if (e.type === 'hoop') {
      [0, 2, 4, 7].forEach((d, i) => this.play('ting', { when: now + i * 0.05, gain: 0.22, rate: midi(this.note(k, d + 5, 1)) / 1046.5, pan: (i - 1.5) * 0.3, verb: 0.8 }));
      this.play('whoosh', { gain: 0.5, rate: 0.8 });
    } else if (e.type === 'near') {
      this.play('whoosh', { gain: 0.55, rate: 1.2, pan: -e.side * 0.6 });
      this.play('ting', { when: now + 0.03, gain: 0.12, rate: midi(this.note(k, 9, 1)) / 1046.5, pan: -e.side * 0.5, verb: 0.6 });
    } else if (e.type === 'die') {
      this.play(e.reason === 'hit' ? 'crack' : 'tock', { gain: 0.7, rate: e.reason === 'hit' ? 0.8 : 0.6, verb: 0.4 });
      this.lp.frequency.cancelScheduledValues(now); this.lp.frequency.setValueAtTime(20000, now); this.lp.frequency.exponentialRampToValueAtTime(380, now + 0.7);
      for (let i = 0; i < 3; i++) this.tone(midi(this.note(k, 4 - i * 2, 0)), now + i * 0.12, 0.6, { gain: 0.06, bus: this.fxBus, verb: 0.6, bend: -0.05 });
    } else if (e.type === 'splash') {
      this.play('plop', { gain: 0.9, verb: 0.35 });
      this.lp.frequency.setTargetAtTime(20000, now + 0.4, 0.3);
    }
  }
}
