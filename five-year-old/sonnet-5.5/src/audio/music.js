// Six little composed loops plus the look-ahead player for them.
// Melody notation: "E5:1 G5:.5 r:1 | ..."  (durations in beats, bars split by "|").
import { TAU, Biquad, mulberry32, midiHz, clamp, bell } from './dsp.js';

export const MUSIC_RATE = 24000;

const SONG_DATA = {
  meadow: {
    level: 0.72,
    bpm: 108, beats: 4, lead: 'marimba', alt: 'mbox', lowpass: 7000, send: 0.12,
    chords: 'C | Am | F | G | C | Am | F G | C | F | C | Dm | G | F | C | Dm G | C',
    melody: `E5:1 G5:1 G5:.5 A5:.5 G5:1 | E5:1 C5:1 E5:2 | F5:1 A5:1 A5:.5 G5:.5 F5:1 | D5:1 E5:.5 D5:.5 G4:2 |
      E5:1 G5:1 G5:.5 A5:.5 G5:1 | C6:1.5 A5:.5 E5:2 | F5:1 A5:1 G5:1 D5:1 | C5:3 r:1 |
      A5:.5 A5:.5 A5:1 C6:1 A5:1 | G5:1 E5:1 G5:2 | F5:.5 F5:.5 F5:1 A5:1 F5:1 | E5:1 D5:1 D5:1 r:1 |
      A5:.5 A5:.5 A5:1 C6:1 A5:1 | G5:1 E5:1 C5:2 | D5:1 F5:1 E5:1 D5:1 | C5:2 r:1 G4:.5 A4:.5`,
    style: 'skip',
  },
  sea: {
    level: 0.55,
    bpm: 80, beats: 3, lead: 'softbell', alt: 'mbox', lowpass: 2800, send: 0.42,
    chords: 'F | Dm | Bb | C | F | Am | Bb | C | Dm | Am | Bb | F | Gm | Dm | Bb | C',
    melody: `A5:2 C6:1 | A5:1.5 F5:1.5 | D5:1 F5:1 A5:1 | G5:3 |
      A5:2 C6:1 | E6:1.5 C6:1.5 | D6:1 A#5:1 F5:1 | G5:3 |
      F5:1 A5:1 D6:1 | C6:2 A5:1 | A#5:1 A5:1 G5:1 | A5:3 |
      A#5:2 G5:1 | A5:2 F5:1 | D5:1 F5:1 A#5:1 | G5:2 r:1`,
    style: 'waves',
  },
  sky: {
    level: 0.45,
    bpm: 94, beats: 4, lead: 'flute', alt: 'mbox', lowpass: 6500, send: 0.3,
    chords: 'G | Em | C | D | G | Bm | C | D | C | G | Am | D | C | Bm | Am D | G',
    melody: `D5:1 G5:1 B5:2 | A5:1 G5:1 E5:2 | E5:1 G5:1 C6:1.5 B5:.5 | A5:3 r:1 |
      D5:1 G5:1 B5:2 | D6:1.5 B5:.5 F#5:2 | G5:1 A5:1 B5:1 C6:1 | A5:3 r:1 |
      E6:1.5 D6:.5 C6:2 | D6:1 B5:1 G5:2 | C6:1.5 B5:.5 A5:2 | F#5:1 A5:1 D6:2 |
      E6:1 D6:1 C6:1 G5:1 | B5:2 F#5:2 | A5:1 C6:1 B5:1 A5:1 | G5:3 r:1`,
    style: 'float',
  },
  moon: {
    level: 0.72,
    bpm: 72, beats: 4, lead: 'celesta', alt: 'softbell', lowpass: 5200, send: 0.5,
    chords: 'C | D/C | C | D/C | Am | Em | F | G | F | G | Em | Am | Dm | G | C | C',
    melody: `G5:2 B5:1 E6:1 | F#6:3 D6:1 | E6:2 B5:2 | A5:3 r:1 |
      C6:1 B5:1 A5:2 | B5:1 G5:1 E5:2 | A5:1 C6:1 E6:2 | D6:3 r:1 |
      E6:2 C6:2 | D6:2 B5:2 | B5:1 D6:1 G6:2 | E6:3 r:1 |
      F5:1 A5:1 D6:2 | B5:2 G5:2 | E5:1 G5:1 B5:2 | C6:3 r:1`,
    style: 'stars',
  },
  candy: {
    level: 0.72,
    bpm: 118, beats: 4, lead: 'xylo', alt: 'marimba', lowpass: 7500, send: 0.1, swing: 0.62,
    chords: 'C | F | G | C | C | F | G | C | Am | Em | F | C | Dm | G | G | C',
    melody: `C5:.5 E5:.5 G5:.5 E5:.5 C6:1 G5:1 | A5:.5 F5:.5 A5:.5 C6:.5 A5:1 r:1 | B5:.5 G5:.5 D5:.5 G5:.5 B5:.5 D6:.5 B5:1 | C6:1 G5:1 E5:1 r:1 |
      C5:.5 E5:.5 G5:.5 E5:.5 C6:1 G5:1 | A5:.5 C6:.5 F6:.5 C6:.5 A5:1 F5:1 | G5:.5 A5:.5 B5:.5 C6:.5 D6:1 B5:1 | C6:2 r:2 |
      E6:1 C6:.5 A5:.5 E5:1 A5:1 | G5:1 E5:.5 G5:.5 B5:2 | A5:.5 G5:.5 F5:.5 A5:.5 C6:1 A5:1 | G5:1 E5:1 C5:1 r:1 |
      D5:.5 F5:.5 A5:.5 F5:.5 D6:1 A5:1 | B5:.5 A5:.5 G5:.5 A5:.5 B5:1 G5:1 | D6:.5 r:.5 D6:.5 r:.5 B5:.5 G5:.5 D5:1 | C6:1 r:.5 G5:.5 C6:1 r:1`,
    style: 'bounce',
  },
  lullaby: {
    level: 0.8,
    bpm: 66, beats: 3, lead: 'mbox', alt: 'celesta', lowpass: 3600, send: 0.35,
    chords: 'F | C | Dm | Bb | F | C | Bb C | F | Bb | F | Gm | C | Bb | F | C | F',
    melody: `A5:2 C6:1 | G5:2 C6:1 | F5:1 A5:1 D6:1 | D6:2 A#5:1 |
      A5:2 C6:1 | G5:1 C6:1 E6:1 | D6:1 A#5:1 G5:1 | F5:3 |
      D6:2 F6:1 | C6:2 A5:1 | A#5:1 A5:1 G5:1 | G5:2 r:1 |
      D6:2 A#5:1 | C6:1 A5:1 F5:1 | G5:1 A#5:1 E5:1 | F5:3`,
    style: 'cradle',
  },
};

export const TRACK_NAMES = Object.keys(SONG_DATA);

const PC = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

export function noteToMidi(s) {
  const m = /^([A-G][#b]?)(\d)$/.exec(s);
  if (!m || PC[m[1]] === undefined) throw new Error(`bad note ${s}`);
  return PC[m[1]] + 12 * (Number(m[2]) + 1);
}

function parseChord(name) {
  const [main, slash] = name.split('/');
  const m = /^([A-G](?:#|b)?)(m?)$/.exec(main);
  const root = PC[m[1]];
  const third = m[2] ? 3 : 4;
  // close voicing kept between E3 and D#4 so the accompaniment never jumps about
  const voicing = [0, third, 7].map((iv) => 52 + ((root + iv - 4 + 120) % 12)).sort((a, b) => a - b);
  const bassPc = slash ? PC[slash] : root;
  const bass = 40 + ((bassPc - 4 + 12) % 12);
  return { voicing, bass, fifth: slash ? bass + 7 : 40 + ((root + 7 - 4 + 12) % 12) };
}

/**
 * Expand a song into a sorted event list for one pass.
 * tier 0 = always, 1 = dropped when very sleepy, 2 = ornaments (dropped first).
 */
export function buildSong(name) {
  const d = SONG_DATA[name];
  if (!d) return null;
  const events = [];
  const add = (beat, dur, midi, part, tier = 0, vel = 1) => events.push({ beat, dur, midi, part, tier, vel });
  const bars = d.melody.split('|').map((b) => b.trim().split(/\s+/));
  const chords = d.chords.split('|').map((b) => b.trim().split(/\s+/).map(parseChord));
  if (bars.length !== chords.length) throw new Error(`${name}: ${bars.length} melody bars, ${chords.length} chord bars`);
  bars.forEach((tokens, bar) => {
    const b0 = bar * d.beats;
    let pos = 0;
    for (const tok of tokens) {
      const [n, len] = tok.split(':');
      const dur = Number(len);
      if (n !== 'r') add(b0 + pos, dur, noteToMidi(n), 'mel', 0, pos === 0 ? 1 : 0.88);
      pos += dur;
    }
    if (Math.abs(pos - d.beats) > 1e-6) throw new Error(`${name}: bar ${bar + 1} has ${pos} beats`);

    const list = chords[bar];
    const at = (beat) => list[Math.min(list.length - 1, Math.floor((beat / d.beats) * list.length))];
    const c = at(0);
    const half = at(d.beats / 2);
    switch (d.style) {
      case 'skip': // sunny: root-fifth bass, little off-beat strums
        add(b0, 1.5, c.bass, 'bass');
        add(b0 + 2, 1.5, half === c ? c.fifth : half.bass, 'bass');
        for (const beat of [1, 3]) at(beat).voicing.forEach((m, i) => add(b0 + beat + i * 0.04, 0.6, m + 12, 'acc', 1, 0.8));
        for (const beat of [0.5, 1.5, 2.5, 3.5]) add(b0 + beat, 0.2, 0, 'shaker', 2, beat === 3.5 ? 1 : 0.6);
        break;
      case 'waves': { // underwater: held chord and a rolling harp
        add(b0, 3, c.bass, 'bass', 0, 0.8);
        c.voicing.forEach((m) => add(b0, 3, m, 'pad'));
        const v = c.voicing;
        [v[0], v[1], v[2], v[0] + 12, v[2], v[1]].forEach((m, i) => add(b0 + i * 0.5, 1, m + 12, 'harp', i % 2 ? 2 : 1, 0.75));
        break;
      }
      case 'float': { // airy
        add(b0, 2, c.bass, 'bass', 0, 0.75);
        add(b0 + 2, 2, half === c ? c.fifth : half.bass, 'bass', 1, 0.6);
        c.voicing.forEach((m) => add(b0, d.beats / 2, m, 'pad'));
        half.voicing.forEach((m) => add(b0 + 2, d.beats / 2, m, 'pad'));
        [0, 2, 1, 2, 0, 2, 1, 2].forEach((k, i) => add(b0 + i * 0.5, 0.5, at(i * 0.5).voicing[k] + 12, 'harp', i % 2 ? 2 : 1, 0.6));
        break;
      }
      case 'stars': { // wondrous and sparse
        add(b0, 4, c.bass, 'bass', 0, 0.7);
        c.voicing.forEach((m) => add(b0, 4, m, 'pad'));
        [0, 1, 2, 1].forEach((k, i) => add(b0 + i + 0.5, 1, c.voicing[k] + 24, 'harp', i % 2 ? 2 : 1, 0.45));
        if (bar % 4 === 3) [96, 91, 88].forEach((m, i) => add(b0 + 3 + i * 0.33, 0.5, m, 'twink', 2, 0.6));
        break;
      }
      case 'bounce': // oom-pah with woodblock
        add(b0, 1, c.bass, 'bass');
        add(b0 + 2, 1, half === c ? c.fifth : half.bass, 'bass');
        for (const beat of [1, 3]) at(beat).voicing.forEach((m) => add(b0 + beat, 0.4, m + 12, 'acc', 1, 0.75));
        for (let i = 0; i < 8; i++) add(b0 + i * 0.5, 0.2, 0, 'shaker', i % 2 ? 1 : 2, i % 2 ? 0.8 : 0.45);
        if (bar % 2) { add(b0 + 3.5, 0.2, 76, 'wood', 2); }
        break;
      case 'cradle':
        add(b0, 3, c.bass, 'bass', 0, 0.7);
        c.voicing.forEach((m) => add(b0, 3, m, 'pad'));
        add(b0 + 1, 1, at(1).voicing[1] + 12, 'harp', 1, 0.6);
        add(b0 + 2, 1, at(2).voicing[2] + 12, 'harp', 2, 0.55);
        break;
    }
  });
  if (d.swing) {
    for (const e of events) if (Math.abs((e.beat % 1) - 0.5) < 1e-6) e.beat += d.swing - 0.5;
  }
  events.sort((a, b) => a.beat - b.beat);
  return { ...d, name, events, total: bars.length * d.beats };
}

// ---- instruments (pure) ---------------------------------------------------

const TIMBRE = {
  mbox: { dur: 1.3, decay: 0.42, attack: 0.002, partials: [[1, 1, 1], [2, 0.12, 0.7], [3, 0.2, 0.35], [5.93, 0.06, 0.18]] },
  marimba: { dur: 0.85, decay: 0.24, attack: 0.004, partials: [[1, 1, 1], [3.93, 0.2, 0.16], [2, 0.08, 0.5], [9.2, 0.04, 0.06]] },
  xylo: { dur: 0.55, decay: 0.15, attack: 0.003, partials: [[1, 1, 1], [3, 0.28, 0.25], [2, 0.08, 0.6], [6.1, 0.07, 0.12]] },
  softbell: { dur: 1.8, decay: 0.6, attack: 0.025, partials: [[1, 1, 1], [2, 0.28, 0.6], [3, 0.06, 0.4]], vib: [4.6, 0.0022] },
  celesta: { dur: 1.8, decay: 0.55, attack: 0.004, partials: [[1, 1, 1], [4, 0.12, 0.22], [2, 0.14, 0.6]] },
  harp: { dur: 1.1, decay: 0.3, attack: 0.006, partials: [[1, 1, 1], [2, 0.35, 0.55], [3, 0.14, 0.35], [4, 0.05, 0.25]] },
  acc: { dur: 0.55, decay: 0.14, attack: 0.006, partials: [[1, 1, 1], [2, 0.4, 0.6], [3, 0.2, 0.4], [4, 0.08, 0.25]] },
  bass: { dur: 1.3, decay: 0.45, attack: 0.012, partials: [[1, 1, 1], [2, 0.45, 0.6], [3, 0.16, 0.4]] },
  twink: { dur: 0.7, decay: 0.2, attack: 0.002, partials: [[1, 1, 1], [2.76, 0.2, 0.4]] },
};

/** Render one note of an instrument. `seconds` only matters for the sustained flute. */
export function renderNote(inst, midi, seconds = 1, sr = MUSIC_RATE) {
  if (inst === 'shaker') {
    const out = new Float32Array(Math.round(0.07 * sr));
    const rng = mulberry32(99);
    const hp = new Biquad().bp(6500, 1.2, sr);
    for (let i = 0; i < out.length; i++) {
      const t = i / out.length;
      out[i] = hp.run(rng() * 2 - 1) * Math.min(1, t * 6) * (1 - t) * (1 - t);
    }
    return out;
  }
  if (inst === 'wood') {
    const out = new Float32Array(Math.round(0.09 * sr));
    bell(out, sr, { f: midiHz(midi), dur: 0.09, decay: 0.018, partials: [[1, 1, 1], [2.4, 0.3, 0.5]] });
    return out;
  }
  if (inst === 'flute') {
    const dur = seconds + 0.18;
    const out = new Float32Array(Math.round(dur * sr));
    const w = (TAU * midiHz(midi)) / sr;
    const rng = mulberry32(midi);
    const breath = new Biquad().bp(midiHz(midi) * 2, 4, sr);
    let ph = 0;
    for (let i = 0; i < out.length; i++) {
      const ts = i / sr;
      ph += w * (1 + 0.006 * Math.min(1, ts * 2.5) * Math.sin(TAU * 5 * ts));
      const env = Math.min(1, ts / 0.07, (dur - ts) / 0.2) * (0.82 + 0.18 * Math.exp(-ts * 3));
      out[i] = (Math.sin(ph) + 0.16 * Math.sin(2 * ph) + 0.05 * Math.sin(3 * ph) + breath.run(rng() * 2 - 1) * 0.12) * env * 0.75;
    }
    return out;
  }
  const t = TIMBRE[inst];
  const out = new Float32Array(Math.round(t.dur * sr));
  bell(out, sr, { f: midiHz(midi), dur: t.dur, decay: t.decay, attack: t.attack, partials: t.partials, vib: t.vib || [0, 0], gain: 0.75 });
  return out;
}

// ---- player ----------------------------------------------------------------

const PART_GAIN = { mel: 0.5, bass: 0.36, acc: 0.11, harp: 0.16, pad: 0.055, shaker: 0.07, wood: 0.13, twink: 0.13 };
const FADE = 1.4;

class Track {
  constructor(owner, name) {
    const { ctx, out, send } = owner;
    this.owner = owner;
    this.song = buildSong(name);
    this.gain = ctx.createGain();
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = this.song.lowpass;
    this.filter.Q.value = 0.5;
    this.send = ctx.createGain();
    this.send.gain.value = this.song.send;
    this.gain.connect(this.filter);
    this.filter.connect(out);
    this.filter.connect(this.send);
    this.send.connect(send);
    const now = ctx.currentTime;
    this.born = now;
    this.gain.gain.setValueAtTime(0.0001, now);
    this.gain.gain.linearRampToValueAtTime(this.song.level, now + FADE);
    this.index = 0;
    this.pass = 0;
    this.beat = 0;
    this.time = now + 0.1;
    this.live = new Set();
    this.stopAt = Infinity;
  }

  schedule(until, energy) {
    const { ctx } = this.owner;
    const now = ctx.currentTime;
    if (now >= this.stopAt) return;
    const song = this.song;
    const beatDur = 60 / (song.bpm * (0.7 + 0.3 * energy));
    for (let guard = 0; guard < 400; guard++) {
      const e = song.events[this.index];
      const beat = e ? e.beat : song.total;
      let t = this.time + (beat - this.beat) * beatDur;
      // fell badly behind (tab was asleep): carry on from here instead of bursting
      if (t < now - 0.25) {
        this.time += now + 0.05 - t;
        t = now + 0.05;
      }
      if (t > until) break;
      this.time = t;
      this.beat = beat;
      if (!e) {
        this.index = 0;
        this.beat = 0;
        this.pass++;
        continue;
      }
      this.index++;
      if (t >= now - 0.05) this.play(e, Math.max(t, now), e.dur * beatDur, energy);
    }
  }

  play(e, t, seconds, energy) {
    if (e.tier === 2 && energy < 0.7) return;
    if (e.tier === 1 && energy < 0.35) return;
    const song = this.song;
    const variation = this.pass % 4;
    let vel = e.vel * (0.93 + Math.random() * 0.12) * (0.7 + 0.3 * energy);
    if (e.part === 'pad') return this.pad(e.midi, t, seconds, vel * PART_GAIN.pad);
    let inst = e.part;
    let midi = e.midi;
    if (e.part === 'mel') {
      // keep it fresh over a long session: swap instrument, add echoes, take a breather
      if (variation === 3 && e.beat < song.total / 2) return;
      inst = variation === 2 ? song.alt : song.lead;
      if (variation === 1 && energy > 0.7 && e.beat % (song.beats * 2) === 0) {
        this.note('twink', midi + 12, t + seconds * 0.5, 0.4, PART_GAIN.twink * 0.6);
      }
    }
    if (midi > 80) vel *= clamp(1 - (midi - 80) * 0.018, 0.65, 1);
    this.note(inst, midi, t + (Math.random() - 0.5) * 0.006, seconds, vel * PART_GAIN[e.part]);
  }

  note(inst, midi, t, seconds, level) {
    const { ctx } = this.owner;
    const src = ctx.createBufferSource();
    src.buffer = this.owner.buffer(inst, midi, seconds);
    const g = ctx.createGain();
    g.gain.value = level;
    src.connect(g);
    g.connect(this.gain);
    this.track(src, g);
    src.start(Math.max(t, ctx.currentTime));
  }

  pad(midi, t, seconds, level) {
    const { ctx } = this.owner;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + Math.min(0.5, seconds * 0.4));
    g.gain.setValueAtTime(level, t + seconds * 0.85);
    g.gain.linearRampToValueAtTime(0, t + seconds + 0.45);
    g.connect(this.gain);
    for (const [type, detune] of [['triangle', -5], ['sine', 7]]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = midiHz(midi);
      osc.detune.value = detune;
      osc.connect(g);
      this.track(osc, g);
      osc.start(t);
      osc.stop(t + seconds + 0.5);
    }
  }

  track(src, g) {
    this.live.add(src);
    src.onended = () => {
      this.live.delete(src);
      src.disconnect();
      g.disconnect(); // a pad's two oscillators stop together
    };
  }

  fadeOut(seconds) {
    const { ctx } = this.owner;
    const now = ctx.currentTime;
    const p = this.gain.gain;
    // worked out by hand: Safari does not always report a ramping param's current value
    const v = this.song.level * clamp((now - this.born) / FADE, 0.0001, 1);
    p.cancelScheduledValues(now);
    p.setValueAtTime(v, now);
    p.linearRampToValueAtTime(0, now + seconds);
    this.stopAt = now + seconds;
    for (const src of this.live) {
      try { src.stop(now + seconds + 0.05); } catch { /* already stopped */ }
    }
  }

  dispose() {
    this.gain.disconnect();
    this.filter.disconnect();
    this.send.disconnect();
  }
}

export class MusicPlayer {
  /** @param out dry destination node  @param send echo input node */
  constructor(ctx, out, send) {
    this.ctx = ctx;
    this.out = out;
    this.send = send;
    this.name = null;
    this.current = null;
    this.fading = [];
    this.cache = new Map();
  }

  buffer(inst, midi, seconds) {
    const len = inst === 'flute' ? Math.max(0.25, Math.round(seconds * 4) / 4) : 0;
    const key = `${inst}:${midi}:${len}`;
    let buf = this.cache.get(key);
    if (!buf) {
      const data = renderNote(inst, midi, len || 1);
      buf = this.ctx.createBuffer(1, data.length, MUSIC_RATE);
      buf.getChannelData(0).set(data);
      this.cache.set(key, buf);
    }
    return buf;
  }

  set(name) {
    if (!SONG_DATA[name]) name = null;
    if (name === this.name) return;
    this.name = name;
    if (this.current) {
      const old = this.current;
      old.fadeOut(FADE);
      this.fading.push(old);
      this.current = null;
    }
    if (name) this.current = new Track(this, name);
  }

  tick(until, energy) {
    for (let i = this.fading.length - 1; i >= 0; i--) {
      if (this.ctx.currentTime > this.fading[i].stopAt + 2.5) {
        this.fading[i].dispose();
        this.fading.splice(i, 1);
      }
    }
    if (this.current) this.current.schedule(until, energy);
  }
}
