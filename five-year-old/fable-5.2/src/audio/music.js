// Background music: a tiny toy band that makes itself up as it goes.
// instrument() is pure; Music drives WebAudio nodes handed to it by index.js.

import { TAU, addBlip, addNoise, addTone, dcBlock, dice, drain, fadeEdges, level, makeRng, mtof, pluck } from './dsp.js';
import { CHORDS } from './tunes.js';
import { GLOCK, seamless } from './sfx.js';

export const INST_SR = 32000;
const sr = INST_SR;
const make = (s) => new Float32Array(Math.ceil(s * sr));

// sampled roots per pitched instrument; notes in between are resampled
const ROOTS = {
  uke: [55, 60, 64, 67, 72, 76], kal: [57, 62, 67, 72, 77, 82], glock: [72, 79, 86, 93], box: [64, 69, 74, 79, 84, 89],
  bass: [33, 38, 43, 48], pad: [48, 55, 60, 65, 70], oca: [62, 67, 72, 77, 82], mar: [55, 60, 65, 70, 76], tub: [36, 41, 46],
};
const PERC = ['kick', 'brush', 'shaker', 'clap', 'wood', 'snap'];

const LOUD = { uke: 0.09, kal: 0.1, glock: 0.06, box: 0.075, bass: 0.13, pad: 0.07, oca: 0.07, mar: 0.1, tub: 0.1 };

export function* instrument(name, root) {
  const f = mtof(root);
  let b;
  switch (name) {
    case 'uke':
      b = pluck(sr, f, { len: 1.3, bright: 0.34, damp: 1.05, pos: 0.28, seed: 40 + root, body: [[410, 2.2, 0.7], [780, 3, 0.35]] });
      break;
    case 'kal':
      b = make(1.6);
      addTone(b, sr, { len: 1.6, f, amp: 0.6, dec: 3.6, h: [[1, 1, 1], [2.01, 0.1, 1.5], [5.42, 0.16, 5], [8.9, 0.05, 9]] });
      addNoise(b, sr, { len: 0.02, f: [[0, 900]], q: 1, amp: 0.12, env: [[0, 0], [0.1, 1], [1, 0]], seed: root });
      break;
    case 'glock':
      b = make(1.6);
      addTone(b, sr, { len: 1.6, f, amp: 0.5, dec: 3.4, h: GLOCK });
      break;
    case 'box':
      b = make(2.3);
      addTone(b, sr, { len: 2.3, f, amp: 0.5, dec: 2.5, h: [[1, 1, 1], [1.004, 0.3, 0.9], [3.02, 0.2, 2.4], [6.1, 0.1, 5]] });
      addNoise(b, sr, { len: 0.008, f: [[0, 3400]], q: 1.5, amp: 0.1, env: [[0, 0], [0.2, 1], [1, 0]], seed: root });
      break;
    case 'bass':
      b = make(1.5);
      addTone(b, sr, { len: 1.5, f, amp: 0.8, atk: 0.006, dec: 2.8, h: [[1, 1, 1], [2, 0.45, 1.5], [3, 0.2, 2.2], [4, 0.1, 3.5]] });
      break;
    case 'mar':
      b = make(0.9);
      addTone(b, sr, { len: 0.9, f, amp: 0.6, dec: 7, h: [[1, 1, 1], [3.93, 0.22, 2.6], [9.2, 0.06, 5]] });
      addNoise(b, sr, { len: 0.012, f: [[0, 1200]], q: 1, amp: 0.15, env: [[0, 0], [0.1, 1], [1, 0]], seed: root });
      break;
    case 'tub': { // toy tuba oom
      b = make(0.6);
      addTone(b, sr, { len: 0.42, f: f * 0.97, f1: f, glide: 0.3, amp: 0.6, atk: 0.022, hold: 0.12, dec: 8, h: [[1, 1, 1], [2, 0.6, 1.1], [3, 0.4, 1.3], [4, 0.2, 1.6], [5, 0.1, 2]] });
      break;
    }
    case 'pad': { // three slightly detuned soft voices, looped
      const L = 3.6;
      b = make(L);
      const rates = [1, 1.0035, 0.9968];
      for (const r of rates) for (let h = 1; h <= 5; h++) {
        const a = [0, 1, 0.42, 0.2, 0.1, 0.05][h] / 3;
        let ph = h * 1.3 + r * 40;
        const st = (TAU * f * r * h) / sr;
        let re = Math.cos(ph), im = Math.sin(ph);
        const cr = Math.cos(st), ci = Math.sin(st);
        for (let i = 0; i < b.length; i++) { const q = re * cr - im * ci; im = re * ci + im * cr; re = q; b[i] += im * a; }
        yield;
      }
      return level(seamless(b, 0.6), sr, LOUD.pad, 0.7);
    }
    case 'oca': { // ocarina, sustained, with breath
      b = make(1.5);
      addTone(b, sr, { len: 1.5, f: f * 0.985, f1: f, glide: 0.04, amp: 0.5, atk: 0.05, hold: 0.5, dec: 2, vib: 0.006, vibR: 5.3, h: [[1, 1, 1], [2, 0.09, 1], [3, 0.06, 1.2]] });
      addNoise(b, sr, { len: 1.1, f: [[0, f * 2]], q: 2.5, amp: 0.035, env: [[0, 0], [0.04, 1], [0.6, 0.4], [1, 0]], seed: root });
      break;
    }
    default: return percussion(name);
  }
  dcBlock(b, sr, 25);
  level(b, sr, LOUD[name] || 0.08, 0.75, name === 'bass' || name === 'tub' ? 60 : 150);
  return fadeEdges(b, sr, 0.0006, 0.03);
}

function percussion(name) {
  let b, g = 0.05;
  if (name === 'kick') {
    b = make(0.3); g = 0.07;
    addBlip(b, sr, { f: 125, up: 0.36, len: 0.24, amp: 0.9, dec: 3.6 });
    addNoise(b, sr, { len: 0.015, f: [[0, 700]], q: 0.8, amp: 0.12 });
  } else if (name === 'brush') {
    b = make(0.26); g = 0.028;
    addNoise(b, sr, { len: 0.22, f: [[0, 2800], [1, 4200]], q: 0.7, amp: 0.5, env: [[0, 0], [0.12, 1], [0.35, 0.35], [1, 0]], lp: 6000, seed: 21 });
  } else if (name === 'shaker') {
    b = make(0.1); g = 0.02;
    addNoise(b, sr, { len: 0.075, f: [[0, 5200]], q: 1.1, amp: 0.5, env: [[0, 0], [0.3, 1], [1, 0]], seed: 22 });
  } else if (name === 'clap') {
    b = make(0.2); g = 0.04;
    for (const t of [0, 0.011, 0.021]) addNoise(b, sr, { t, len: t ? 0.11 : 0.012, f: [[0, 1500]], q: 1, amp: 0.5, env: [[0, 0], [0.03, 1], [0.3, 0.25], [1, 0]], lp: 4500, seed: 23 });
  } else if (name === 'wood') {
    b = make(0.14); g = 0.035;
    addTone(b, sr, { len: 0.12, f: 830, amp: 0.5, atk: 0.001, dec: 45, h: [[1, 1, 1], [2.4, 0.3, 1.6]] });
  } else { // snap
    b = make(0.1); g = 0.03;
    addNoise(b, sr, { len: 0.06, f: [[0, 1900]], q: 2.4, amp: 0.5, env: [[0, 0], [0.04, 1], [0.3, 0.2], [1, 0]], seed: 25 });
  }
  dcBlock(b, sr, 30);
  level(b, sr, g, 0.75, name === 'kick' ? 50 : 150);
  return fadeEdges(b, sr, 0.0006, 0.01);
}

// -------------------------------------------------------------------------------- moods

const PROG = {
  sunny: ['C F C G', 'C A F G', 'F G C A', 'C E F G', 'F C G C', 'A F C G'],
  dreamy: ['C F C F', 'A F C G', 'F C D G', 'C E F C', 'F C F G'],
  still: ['C F C F', 'C A F C', 'F C F C'],
};

/**
 * play: which instruments take which role; lead: [instrument, octave shift];
 * rest = chance that a two-bar phrase stays empty.
 */
const MOODS = {
  dawn: { vol: 1.25, bpm: 76, prog: 'dreamy', pad: 0.8, arp: 'kal', arpG: 0.55, pat: 'sparse', bass: 0.5, bassPat: 'long', lead: [['glock', 0], ['oca', 0]], leadG: 0.55, rest: 0.45, perc: null },
  day: { bpm: 100, prog: 'sunny', pad: 0.35, arp: 'uke', arpG: 0.8, pat: 'strum', bass: 0.8, bassPat: 'bounce', lead: [['kal', 0], ['glock', 0], ['oca', 0], ['mar', 0]], leadG: 0.85, rest: 0.3, perc: 'light', swing: 0.12 },
  party: { bpm: 126, prog: 'sunny', pad: 0.15, arp: 'uke', arpG: 0.85, pat: 'offbeat', bass: 1, bassPat: 'oom', lead: [['mar', 0], ['oca', 0], ['glock', 0]], leadG: 1, rest: 0.12, perc: 'full', swing: 0.1 },
  sunset: { vol: 1.15, bpm: 82, prog: 'dreamy', pad: 0.75, arp: 'uke', arpG: 0.7, pat: 'arp', bass: 0.65, bassPat: 'long', lead: [['oca', 0], ['kal', 0]], leadG: 0.75, rest: 0.35, perc: 'hush', swing: 0.08 },
  night: { vol: 1.35, bpm: 64, prog: 'still', pad: 0.8, arp: 'kal', arpG: 0.45, pat: 'sparse', bass: 0.35, bassPat: 'long', lead: [['box', 0]], leadG: 0.6, rest: 0.45, perc: null },
  sleep: { vol: 1.3, bpm: 52, prog: 'still', pad: 0.75, arp: 'box', arpG: 0.35, pat: 'drops', bass: 0, bassPat: 'long', lead: [['box', 0]], leadG: 0.45, rest: 0.7, perc: null, fade: true },
};
export const MOOD_NAMES = Object.keys(MOODS);

/** what each mood needs rendered before it can start, most important first */
const NEEDS = {
  dawn: ['kal', 'pad', 'bass', 'glock', 'oca'], day: ['uke', 'bass', 'kal', 'brush', 'shaker', 'kick', 'pad', 'glock', 'oca', 'mar'],
  party: ['uke', 'tub', 'kick', 'clap', 'shaker', 'mar', 'bass', 'wood', 'oca', 'glock', 'pad'],
  sunset: ['uke', 'pad', 'bass', 'oca', 'brush', 'kal'], night: ['box', 'pad', 'kal', 'bass'], sleep: ['box', 'pad'],
};

const RHYTHMS = [[0, 3, 4, 6], [0, 2, 3, 4, 6], [0, 4], [0, 2, 4, 5, 6], [0, 3, 6], [0, 1, 2, 4], [2, 3, 4, 6], [0, 2, 4, 6, 7]];
const SCALE = [67, 69, 72, 74, 76, 79, 81, 84, 86, 88];

class Band {
  constructor(music, mood, at) {
    this.m = music;
    this.mood = mood;
    this.c = MOODS[mood];
    this.R = dice(makeRng((Math.random() * 1e9) | 0));
    this.bus = music.ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.gain.setTargetAtTime(this.c.vol || 1, at, 0.2);
    this.bus.connect(music.input);
    this.bar = 0;
    this.next = at;
    this.pads = [];
    this.newSong();
  }
  newSong() { // every 16 bars: new chords, new tune, another soloist
    const R = this.R, c = this.c;
    this.prog = R.pick(PROG[c.prog]).split(' ');
    this.lead = R.pick(c.lead);
    this.phrase = [this.motif(), this.motif(), this.motif()];
    this.thin = R.chance(0.25); // now and then a verse without drums and bass
    this.walk = R.i(2, 5);
  }
  motif() {
    const R = this.R, bars = [];
    let p = R.i(2, 5);
    for (let b = 0; b < 2; b++) {
      const rh = R.pick(RHYTHMS).filter(() => !R.chance(0.12));
      bars.push(rh.map((s) => { p = Math.max(0, Math.min(7, p + R.pick([-2, -1, -1, 0, 1, 1, 2]) + (p < 2 ? 1 : p > 5 ? -1 : 0))); return [s, p, R.r(0.75, 1)]; }));
    }
    return bars;
  }
  /** write one bar of music starting at this.next */
  writeBar() {
    const { R, c, m } = this, beat = 60 / c.bpm, e8 = beat / 2, t0 = this.next, n = this.bar;
    if (n && n % 16 === 0) this.newSong();
    const ch = CHORDS[this.prog[n % 4]], nextCh = CHORDS[this.prog[(n + 1) % 4]];
    const T = (s) => t0 + s * e8 + (s & 1 ? (c.swing || 0) * e8 : 0) + R.r(0, 0.008);
    const tired = c.fade ? Math.max(0.15, 1 - n / 30) : 1; // sleep thins out to almost nothing
    const say = (inst, midi, s, v, pan) => m.note(this.bus, inst, midi, T(s), v, pan);

    if (c.pad) this.padChord(ch, t0, beat * 4, c.pad * (c.fade ? 0.5 + 0.5 * tired : 1));

    // bass
    if (c.bass && !(this.thin && c.perc)) {
      const b = ch.bass > 47 ? ch.bass - 12 : ch.bass, fifth = b + 7 > 48 ? b - 5 : b + 7;
      if (c.bassPat === 'long') say('bass', b, 0, c.bass);
      else if (c.bassPat === 'oom') { say('tub', b, 0, c.bass); say('tub', fifth, 4, c.bass * 0.9); if (R.chance(0.3)) say('tub', (nextCh.bass > 47 ? nextCh.bass - 12 : nextCh.bass) + 2, 7, c.bass * 0.6); }
      else { say('bass', b, 0, c.bass); if (R.chance(0.8)) say('bass', R.chance(0.6) ? fifth : b, 4, c.bass * 0.75); if (R.chance(0.3)) say('bass', b + 12 > 50 ? b : b + 12, 7, c.bass * 0.45); }
    }

    // accompaniment
    const nt = ch.notes, g = c.arpG * (n < 1 ? 0.8 : 1);
    if (c.pat === 'strum') {
      const pick = (n >> 2) & 1 ? [[0, 0], [2, 1], [3, 2], [4, 0], [6, 2], [7, 1]] : [[0, 9], [3, 9], [4, 1], [6, 9]];
      for (const [s, k] of pick) {
        if (R.chance(0.07)) continue;
        if (k === 9) nt.forEach((p, i) => m.note(this.bus, c.arp, p, T(s) + i * 0.014, g * (s === 0 ? 0.62 : 0.45) * R.r(0.85, 1), -0.25));
        else say(c.arp, nt[k] + (k === 0 && R.chance(0.3) ? 12 : 0), s, g * R.r(0.6, 0.8), -0.25);
      }
    } else if (c.pat === 'offbeat') {
      for (const s of [2, 6]) nt.forEach((p, i) => m.note(this.bus, c.arp, p, T(s) + i * 0.009, g * 0.62, -0.25));
      if (R.chance(0.5)) nt.forEach((p, i) => m.note(this.bus, c.arp, p, T(R.pick([3, 7])) + i * 0.009, g * 0.35, -0.25));
    } else if (c.pat === 'arp') {
      const o = [0, 1, 2, 1, 0, 2, 1, 2];
      for (let s = 0; s < 8; s++) if (s === 0 || R.chance(0.72)) say(c.arp, nt[o[s]] + (s === 5 ? 12 : 0), s, g * R.r(0.5, 0.75), -0.2);
    } else if (c.pat === 'sparse') {
      for (const s of [0, 3, 4, 6]) if (R.chance(s ? 0.5 : 0.85)) say(c.arp, R.pick(nt) + (R.chance(0.4) ? 12 : 0), s, g * R.r(0.5, 0.85), -0.25);
    } else if (R.chance(0.6 * tired)) say(c.arp, R.pick(nt) + 12, R.pick([0, 2, 4]), g * tired, -0.2);

    // the tune: A A' B A, with air between
    const two = n >> 1, slot = [0, 0, 1, 0, 0, 2, 1, 0][two % 8];
    if (n % 2 === 0) this.silent = n < 2 || R.chance(c.rest + (1 - tired) * 0.28);
    if (!this.silent) {
      const [inst, oct] = this.lead;
      const notes = this.phrase[slot][n & 1];
      notes.forEach(([s, p, v], i) => {
        let midi = SCALE[p];
        if (s % 4 === 0) midi = nearestChordTone(midi, nt); // lean on the harmony where it counts
        if (slot === 0 && n % 8 === 7 && i === notes.length - 1) midi = midi < 78 ? 72 : 84; // come home
        if (inst === 'glock' || inst === 'box') midi += midi < 74 ? 12 : 0;
        if (inst === 'mar' && midi > 81) midi -= 12;
        if (i && R.chance(0.1)) return;
        say(inst, midi + oct, s, c.leadG * v * (c.fade ? 0.6 + 0.4 * tired : 1), 0.25);
      });
    }

    // brushes and friends
    if (c.perc === 'light' && !this.thin && n > 1) {
      say('kick', 0, 0, 0.6);
      if (R.chance(0.4)) say('kick', 0, 5, 0.35);
      for (const s of [2, 6]) say('brush', 0, s, 0.8, 0.15);
      for (let s = 0; s < 8; s++) if (s & 1 ? R.chance(0.85) : R.chance(0.4)) say('shaker', 0, s, s & 1 ? 0.6 : 0.35, 0.35);
    } else if (c.perc === 'full') {
      for (const s of [0, 4]) say('kick', 0, s, 1);
      for (const s of [2, 6]) { say('clap', 0, s, 0.75, 0.1); say('brush', 0, s, 0.7, -0.1); }
      for (let s = 0; s < 8; s++) say('shaker', 0, s, s & 1 ? 0.85 : 0.5, 0.35);
      if (n % 4 === 3) for (const s of [5, 6, 7]) say('wood', 0, s, 0.7, -0.3);
      else if (R.chance(0.35)) say('wood', 0, R.pick([3, 7]), 0.6, -0.3);
    } else if (c.perc === 'hush' && n > 1 && !this.thin) {
      for (const s of [2, 6]) say('brush', 0, s, 0.5, 0.15);
    }
    this.next += beat * 4;
    this.bar++;
  }
  padChord(ch, t, len, g) {
    const { m } = this;
    const notes = [ch.notes[0] - 12 < 47 ? ch.notes[0] : ch.notes[0] - 12, ch.notes[1], ch.notes[2]];
    notes.forEach((midi, i) => m.sustain(this.bus, 'pad', midi, t, len, g * 0.55, (i - 1) * 0.35));
  }
  stop(at) {
    this.dead = true;
    this.bus.gain.cancelScheduledValues(at);
    this.bus.gain.setTargetAtTime(0, at, 0.6);
    setTimeout(() => { try { this.bus.disconnect(); } catch { /* gone already */ } }, 6000);
  }
}

function nearestChordTone(midi, notes) {
  let best = midi, d = 99;
  for (const n of notes) for (let o = -12; o <= 24; o += 12) { const e = Math.abs(n + o - midi); if (e < d) { d = e; best = n + o; } }
  return best;
}

export class Music {
  /** toBuffer(Float32Array, rate) -> AudioBuffer; idle(fn) queues a small background job */
  constructor(ctx, input, toBuffer, idle) {
    this.ctx = ctx;
    this.input = input;
    this.toBuffer = toBuffer;
    this.idle = idle;
    this.bank = new Map();
    this.queued = new Set();
    this.band = null;
    this.mood = 'day';
    this.live = 0;
  }
  key(inst, midi) {
    const r = ROOTS[inst];
    if (!r) return [inst, 0];
    let best = r[0];
    for (const x of r) if (Math.abs(x - midi) < Math.abs(best - midi)) best = x;
    return [inst + best, best];
  }
  *renderSlowly(inst, root) {
    const k = inst + (root || '');
    if (this.bank.has(k)) return;
    const b = yield* instrument(inst, root);
    this.bank.set(k, this.toBuffer(b, INST_SR));
  }
  render(inst, root) { drain(this.renderSlowly(inst, root)); }
  queue(mood, first = 99) {
    for (const inst of NEEDS[mood].slice(0, first)) for (const root of ROOTS[inst] || [0]) {
      const k = inst + (root || '');
      if (this.queued.has(k)) continue;
      this.queued.add(k);
      this.idle(() => this.renderSlowly(inst, root));
    }
  }
  queueAll() { for (const m of MOOD_NAMES) this.queue(m); }
  note(bus, inst, midi, t, vel, pan = 0) {
    const [k, root] = this.key(inst, midi), buf = this.bank.get(k);
    if (!buf || this.live > 40) return;
    const { ctx } = this, s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf;
    if (root) s.playbackRate.value = Math.pow(2, (midi - root) / 12);
    g.gain.value = Math.max(0, vel);
    s.connect(g);
    let out = g, p = null;
    if (pan && ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(bus);
    this.live++;
    s.onended = () => { this.live--; g.disconnect(); if (p) p.disconnect(); };
    s.start(Math.max(t, ctx.currentTime));
  }
  sustain(bus, inst, midi, t, len, vel, pan) {
    const [k, root] = this.key(inst, midi), buf = this.bank.get(k);
    if (!buf) return;
    const { ctx } = this, s = ctx.createBufferSource(), g = ctx.createGain();
    t = Math.max(t, ctx.currentTime);
    s.buffer = buf;
    s.loop = true;
    s.playbackRate.value = Math.pow(2, (midi - root) / 12);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + Math.min(0.9, len * 0.4));
    g.gain.setValueAtTime(vel, t + len);
    g.gain.linearRampToValueAtTime(0, t + len + 1.1);
    s.connect(g);
    let out = g, p = null;
    if (pan && ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(bus);
    s.onended = () => { g.disconnect(); if (p) p.disconnect(); };
    s.start(t, Math.random() * 2);
    s.stop(t + len + 1.15);
  }
  setMood(mood) {
    if (!MOODS[mood]) return;
    if (this.band && this.mood === mood) return;
    this.mood = mood;
    this.queue(mood);
    if (this.band) { this.band.stop(this.ctx.currentTime); this.band = null; this.wait = this.ctx.currentTime + 0.3; }
  }
  /** enough of the current mood's sounds rendered to begin? */
  ready() {
    const need = NEEDS[this.mood].slice(0, 2);
    return need.every((inst) => (ROOTS[inst] || [0]).every((r) => this.bank.has(inst + (r || ''))));
  }
  tick() {
    const now = this.ctx.currentTime;
    if (!this.band) {
      if (now < (this.wait || 0) || !this.ready()) return;
      this.band = new Band(this, this.mood, now + 0.12);
    }
    const b = this.band;
    if (b.next < now - 0.05) b.next = now + 0.1; // was asleep: carry on from here
    if (b.next < now + 0.45) b.writeBar();
  }
}
