const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const norm01 = (v, d = 0) => { const x = Number(v); return Number.isFinite(x) ? clamp(x, 0, 1) : d; };
const rnd = (a, b) => a + Math.random() * (b - a);
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const BPM = 112;
const STEP = 60 / BPM / 4;
const LOOKAHEAD = 0.12;

const CHORDS = [
  { root: 38, tones: [50, 57, 60, 65] },
  { root: 34, tones: [46, 53, 58, 62] },
  { root: 41, tones: [53, 57, 60, 64] },
  { root: 36, tones: [48, 55, 60, 64] },
];

const MODE_CFG = { menu: { intensity: 0.55 }, game: { intensity: 0.7 }, film: { intensity: 0.72 }, final: { intensity: 1 } };

const BASS = {
  menu: [
    [0, -1, -1, -1, -1, -1, 12, -1, -1, 0, -1, -1, -1, 7, -1, -1],
    [0, -1, -1, -1, -1, -1, 12, -1, -1, 0, -1, 12, -1, 7, -1, 7],
  ],
  game: [
    [0, -1, -1, 0, -1, -1, 12, -1, -1, 0, -1, 0, -1, 12, 7, -1],
    [0, -1, 0, -1, -1, 0, 12, -1, -1, 0, -1, 0, 12, -1, 7, 12],
  ],
  film: [
    [0, -1, -1, -1, -1, -1, -1, -1, 0, -1, -1, 12, -1, -1, 7, -1],
    [0, -1, -1, -1, -1, -1, 12, -1, 0, -1, -1, 12, -1, 7, -1, -1],
  ],
  final: [
    [0, 0, -1, 12, -1, 0, 12, -1, 0, 0, -1, 12, -1, 12, 7, 12],
    [0, -1, 0, 12, 0, -1, 12, 0, -1, 0, 12, -1, 12, 7, 12, 7],
  ],
};

const STABS = {
  menu: [[[6, 2, 0.55], [12, 1, 0.45]], [[3, 1, 0.45], [10, 2, 0.55]]],
  game: [[[0, 2, 0.9], [6, 1, 0.75], [10, 2, 0.85], [14, 1, 0.7]], [[2, 1, 0.7], [6, 2, 0.85], [11, 1, 0.7], [14, 2, 0.8]]],
  film: [[[3, 2, 0.65], [11, 3, 0.75]], [[3, 2, 0.6], [10, 2, 0.65], [14, 1, 0.5]]],
  final: [
    [[0, 2, 1], [3, 1, 0.8], [6, 1, 0.85], [8, 2, 0.95], [11, 1, 0.8], [14, 2, 0.9]],
    [[0, 1, 0.9], [3, 1, 0.8], [6, 2, 0.95], [10, 1, 0.8], [12, 2, 0.95], [15, 1, 0.75]],
  ],
};

const DRUMS = {
  menu: {
    kick: { 0: 1, 8: 0.85 }, kickOdd: { 10: 0.55 }, snare: { 4: 0.62, 12: 0.62 }, clap: { 12: 0.5 },
    hats: { 0: 0.8, 2: 0.55, 4: 0.75, 6: 0.55, 8: 0.8, 10: 0.55, 12: 0.75 }, open: { 14: 0.55 },
  },
  game: {
    kick: { 0: 1, 6: 0.85, 8: 0.95 }, kickOdd: { 10: 0.7 }, kickEven: { 11: 0.55 },
    snare: { 4: 0.95, 12: 1 }, clap: { 4: 0.65, 12: 0.7 }, ghostSnare: { 15: 0.28 },
    hats: { 0: 1, 2: 0.55, 4: 0.85, 6: 0.55, 8: 0.95, 10: 0.55, 12: 0.85 },
    ghostHat: { 1: 0.32, 3: 0.28, 5: 0.3, 7: 0.26, 9: 0.32, 11: 0.28, 13: 0.3, 15: 0.3 }, open: { 14: 0.62 },
  },
  film: {
    kick: { 0: 1, 7: 0.65, 10: 0.85 }, kickOdd: { 14: 0.45 }, snare: { 8: 0.72 }, clap: { 8: 0.55 },
    stick: { 4: 0.65, 12: 0.6 }, hats: { 0: 0.62, 2: 0.42, 4: 0.55, 8: 0.62, 10: 0.42, 12: 0.55 },
    ghostHat: { 1: 0.18, 3: 0.18, 5: 0.18, 7: 0.18, 9: 0.18, 11: 0.18, 13: 0.18, 15: 0.18 }, open: { 6: 0.5, 14: 0.55 },
  },
  final: {
    kick: { 0: 1, 6: 0.9, 8: 0.95, 10: 0.85 }, kickOdd: { 14: 0.6 }, snare: { 4: 1, 12: 1 },
    clap: { 4: 0.8, 12: 0.85 }, ghostSnare: { 15: 0.35 },
    hats: { 0: 1, 2: 0.7, 4: 0.9, 8: 1, 10: 0.7, 12: 0.9 },
    ghostHat: { 1: 0.45, 3: 0.4, 5: 0.42, 7: 0.4, 9: 0.45, 11: 0.4, 13: 0.42, 15: 0.4 }, open: { 6: 0.7, 14: 0.75 },
  },
};

const HOOK = [
  [0, 69, 2, 1], [3, 72, 1, 0.8], [4, 74, 3, 1], [8, 77, 2, 0.95], [10, 76, 1, 0.8], [11, 74, 1, 0.85], [12, 72, 2, 0.9], [14, 69, 2, 0.9],
  [16, 70, 2, 1], [19, 74, 1, 0.8], [20, 77, 3, 1], [24, 74, 2, 0.9], [26, 70, 1, 0.8], [27, 72, 1, 0.85], [28, 74, 3, 0.95],
  [32, 72, 2, 0.95], [35, 76, 1, 0.85], [36, 77, 2, 1], [38, 81, 2, 1], [40, 79, 2, 0.95], [42, 77, 1, 0.85], [43, 76, 1, 0.85], [44, 72, 2, 0.9], [46, 69, 2, 0.9],
  [48, 67, 2, 0.95], [51, 72, 1, 0.85], [52, 76, 2, 0.95], [54, 79, 2, 1], [56, 76, 2, 0.9], [58, 74, 2, 0.9], [60, 72, 2, 0.9], [62, 74, 1, 0.8], [63, 76, 1, 0.85],
];
const HOOK_GAME = [
  [0, 69, 2, 0.95], [4, 74, 3, 1], [8, 77, 2, 0.95], [12, 72, 2, 0.9], [14, 69, 2, 0.85],
  [16, 70, 2, 0.95], [20, 77, 3, 1], [24, 74, 2, 0.9], [28, 74, 3, 0.95],
  [32, 72, 2, 0.9], [36, 77, 2, 0.95], [38, 81, 2, 1], [42, 77, 2, 0.9], [44, 72, 2, 0.88], [46, 69, 2, 0.88],
  [48, 67, 2, 0.9], [52, 76, 2, 0.92], [54, 79, 2, 1], [56, 76, 2, 0.9], [60, 72, 2, 0.9], [62, 74, 1, 0.8], [63, 76, 1, 0.85],
];
const FILM_LEAD = [
  [0, 65, 6, 0.85], [8, 69, 4, 0.8], [12, 72, 4, 0.85], [16, 74, 6, 0.9], [24, 70, 4, 0.8], [28, 72, 4, 0.82],
  [32, 72, 6, 0.88], [40, 76, 4, 0.85], [44, 77, 4, 0.88], [48, 79, 4, 0.9], [54, 76, 4, 0.85], [58, 74, 4, 0.82], [62, 72, 2, 0.8],
];
function indexPattern(list) {
  const m = Array.from({ length: 64 }, () => []);
  for (const n of list) m[n[0] & 63].push(n);
  return m;
}
const LEAD = { menu: indexPattern(HOOK), game: indexPattern(HOOK_GAME), film: indexPattern(FILM_LEAD), final: indexPattern(HOOK) };

const VOWELS = { A: [800, 1250, 2600], E: [500, 1850, 2600], I: [320, 2250, 2900], O: [520, 920, 2550], U: [350, 850, 2450], Y: [360, 1900, 2700] };
const VOWEL_LEN = { A: 0.115, E: 0.1, I: 0.085, O: 0.11, U: 0.085, Y: 0.085 };

const CALLOUTS = {
  dunk: { text: 'BOOM!', pitch: 94, rate: 1.02, bend: -0.2, vol: 1.15, sting: 'brass', notes: [50, 57, 62, 65, 69], len: 0.5 },
  three: { text: 'THREE!', pitch: 150, rate: 1.15, bend: 0.16, vol: 1.0, sting: 'arp', notes: [72, 76, 79, 84] },
  block: { text: 'REJECTED!', pitch: 104, rate: 1.22, bend: -0.16, vol: 1.0, sting: 'stab', notes: [52, 48, 45] },
  steal: { text: 'MINE!', pitch: 172, rate: 1.2, bend: 0.24, vol: 0.95, sting: 'zip', notes: [74, 81] },
  fire: { text: 'ON FIRE!', pitch: 130, rate: 1.1, bend: 0.3, vol: 1.05, sting: 'siren', notes: [62, 66, 69, 74] },
  oop: { text: 'ALLEY OOP!', pitch: 122, rate: 1.14, bend: 0.3, vol: 1.05, sting: 'arp', notes: [57, 62, 66, 69, 74] },
  buzzer: { text: 'AT THE HORN!', pitch: 112, rate: 1.1, bend: 0.05, vol: 1.0, sting: 'horn', notes: [50, 57], len: 0.45 },
  goaltend: { text: 'GOALTENDING!', pitch: 110, rate: 1.18, bend: -0.2, vol: 1.0, sting: 'stab', notes: [55, 54, 52, 50] },
  shove: { text: 'HEY!', pitch: 86, rate: 0.95, bend: -0.1, vol: 1.1, sting: 'punch', notes: [38, 45] },
  heating: { text: 'HEATING UP!', pitch: 136, rate: 1.1, bend: 0.26, vol: 1.0, sting: 'arp', notes: [62, 65, 69, 72, 77] },
  final: { text: 'THAT IS THE GAME!', pitch: 100, rate: 1.05, bend: -0.08, vol: 1.1, sting: 'horn', notes: [50, 57, 62, 66, 69], len: 0.85 },
  quarter: { text: 'QUARTER!', pitch: 128, rate: 1.05, bend: 0, vol: 0.95, sting: 'chime', notes: [67, 74] },
  halftime: { text: 'HALFTIME!', pitch: 120, rate: 1.05, bend: -0.12, vol: 0.95, sting: 'chime', notes: [72, 67, 64] },
};

const driveCache = new Map();
function driveCurve(k) {
  const key = Math.round(clamp(k, 1, 40) * 10) / 10;
  let cv = driveCache.get(key);
  if (!cv) {
    const n = 1024, norm = Math.tanh(key);
    cv = new Float32Array(n);
    for (let i = 0; i < n; i++) cv[i] = Math.tanh(((i / (n - 1)) * 2 - 1) * key) / norm;
    driveCache.set(key, cv);
  }
  return cv;
}

function makeNoiseBuffer(c, seconds, color) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  if (color === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else if (color === 'brown') {
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
  } else {
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function splitSyllables(text) {
  const out = [];
  const words = String(text == null ? '' : text).toUpperCase().replace(/[^A-Z0-9!?.,' -]/g, ' ').split(/\s+/).filter(Boolean);
  for (const w of words) {
    if (out.length >= 28) break;
    if (/^[0-9]+$/.test(w)) {
      for (let i = 0; i < w.length && out.length < 28; i++) out.push({ on: 'T', v: 'E' });
      continue;
    }
    const clean = w.replace(/[^A-Z]/g, '');
    if (!clean) continue;
    const parts = clean.match(/[^AEIOUY]*[AEIOUY]+(?:[^AEIOUY]+(?=$|[AEIOUY]))?/g);
    if (!parts) { out.push({ on: clean[0], v: 'E' }); continue; }
    for (const p of parts) {
      if (out.length >= 28) break;
      const vm = p.match(/[AEIOUY]/);
      out.push({ on: p[0], v: vm ? vm[0] : 'E' });
    }
  }
  return out;
}

function makeNoop() {
  const n = () => {};
  return {
    unlock: () => false, isRunning: () => false, setMuted: n, setVolume: n, getContext: () => null, getAnalyser: () => null,
    startMusic: n, stopMusic: n, setIntensity: n, setHype: n, setFire: n,
    uiMove: n, uiSelect: n, uiBack: n, bounce: n, rim: n, backboard: n, swish: n, dunk: n, jump: n, land: n, pass: n, steal: n, shove: n,
    block: n, shootRelease: n, layup: n, buzzer: n, shotclockBuzzer: n, finalBuzzer: n, tipWhistle: n, fireIgnite: n, crowdCheer: n,
    crowdOoh: n, crowdGroan: n, tick: n, countdownBeep: n, callout: n, say: n,
  };
}

export function createAudio() {
  if (typeof window === 'undefined') return makeNoop();
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return makeNoop();

  let ctx = null, masterIn = null, masterGain = null, analyser = null;
  let sfxBus = null, musicBus = null, crowdBus = null, voiceBus = null, delay = null, NOISE = null;
  let amb = null, fireNodes = null;
  let muted = false, volume = 0.75, hype = 0.2, fireLevel = 0, intensity = 0.7;
  let musicPlaying = false, musicMode = 'off', musicStep = 0, nextTime = 0;
  let nextCrowdAt = 0, nextFireAt = 0, nextVoiceAt = 0, nextCalloutAt = 0;

  function autoClean(src, nodes) {
    src.onended = () => { for (const n of nodes) { try { n.disconnect(); } catch (e) {} } };
  }

  function noiseHit(t, dur, peak, opt = {}) {
    const c = ctx, buf = NOISE[opt.color || 'white'];
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = opt.type || 'bandpass';
    f.Q.value = opt.q == null ? (f.type === 'bandpass' ? 1 : 0.7) : opt.q;
    f.frequency.setValueAtTime(Math.max(20, opt.freq || 1200), t);
    if (opt.freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(20, opt.freqEnd), t + dur);
    const g = c.createGain(), p = Math.max(0.0002, peak);
    const atk = Math.min(opt.attack == null ? 0.003 : Math.max(0.0005, opt.attack), dur * 0.9);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + atk);
    const hold = opt.hold ? Math.max(0, Math.min(opt.hold, dur - atk - 0.01)) : 0;
    if (hold > 0) g.gain.setValueAtTime(p, t + atk + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const nodes = [src, f, g]; let tail = g;
    if (opt.pan != null && typeof c.createStereoPanner === 'function') {
      const pn = c.createStereoPanner(); pn.pan.value = clamp(opt.pan, -1, 1); g.connect(pn); nodes.push(pn); tail = pn;
    }
    src.connect(f); f.connect(g); tail.connect(opt.dest || sfxBus);
    src.start(t, Math.random() * Math.max(0, buf.duration - dur - 0.1)); src.stop(t + dur + 0.02);
    autoClean(src, nodes);
  }

  function toneHit(t, dur, peak, opt = {}) {
    const c = ctx, o = c.createOscillator();
    o.type = opt.type || 'sine';
    const f0 = Math.max(20, opt.freq || 440);
    o.frequency.setValueAtTime(f0, t);
    if (opt.freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.freqEnd), Math.min(t + dur, t + (opt.glide != null ? opt.glide : dur * 0.8)));
    if (opt.detune) o.detune.value = opt.detune;
    const nodes = [o]; let sig = o;
    if (opt.filter) {
      const f = c.createBiquadFilter(); f.type = opt.filter; f.Q.value = opt.q == null ? 0.8 : opt.q;
      f.frequency.setValueAtTime(Math.max(20, opt.cutoff || 1200), t);
      if (opt.cutoffEnd) f.frequency.exponentialRampToValueAtTime(Math.max(20, opt.cutoffEnd), t + dur);
      sig.connect(f); sig = f; nodes.push(f);
    }
    const g = c.createGain(), p = Math.max(0.0002, peak);
    const atk = Math.min(opt.attack == null ? 0.004 : Math.max(0.0005, opt.attack), dur * 0.9);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + atk);
    const hold = opt.hold ? Math.max(0, Math.min(opt.hold, dur - atk - 0.01)) : 0;
    if (hold > 0) g.gain.setValueAtTime(p, t + atk + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    sig.connect(g); nodes.push(g); let tail = g;
    if (opt.pan != null && typeof c.createStereoPanner === 'function') {
      const pn = c.createStereoPanner(); pn.pan.value = clamp(opt.pan, -1, 1); g.connect(pn); nodes.push(pn); tail = pn;
    }
    tail.connect(opt.dest || sfxBus);
    o.start(t); o.stop(t + dur + 0.03);
    autoClean(o, nodes);
  }

  function brassStab(t, notes, dur, vel = 1, dest = null) {
    const c = ctx, v = clamp(num(vel, 1), 0.1, 1.6), hold = Math.max(0.05, dur);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.4;
    lp.frequency.setValueAtTime(340, t);
    lp.frequency.exponentialRampToValueAtTime(1700 + 1500 * v, t + 0.03);
    lp.frequency.exponentialRampToValueAtTime(680, t + hold);
    const g = c.createGain(), peak = 0.06 * v * (4 / Math.sqrt(Math.max(1, notes.length)));
    const dec = Math.max(0.04, Math.min(hold * 0.55, 0.1));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.014);
    g.gain.exponentialRampToValueAtTime(peak * 0.55, t + dec);
    g.gain.setValueAtTime(peak * 0.5, t + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + hold + 0.07);
    lp.connect(g); g.connect(dest || sfxBus);
    const nodes = [lp, g], end = t + hold + 0.09; let last = null;
    for (const m of notes) for (const det of [-7, 7]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(end); nodes.push(o); last = o;
    }
    if (last) autoClean(last, nodes);
  }

  function chimeNote(t, freq, vel) {
    toneHit(t, 0.75, vel, { type: 'sine', freq, attack: 0.003 });
    toneHit(t, 0.34, vel * 0.35, { type: 'sine', freq: freq * 2.76, attack: 0.002, pan: 0.2 });
    toneHit(t, 0.5, vel * 0.22, { type: 'triangle', freq: freq * 1.5, attack: 0.002, pan: -0.2 });
  }

  function blowWhistle(t, dur, vol = 1, base = 2250) {
    const c = ctx, nodes = [], g = c.createGain(), peak = 0.19 * vol, atk = Math.min(0.012, dur * 0.3);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + atk);
    g.gain.setValueAtTime(peak, t + Math.max(atk + 0.01, dur - 0.045)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = base; bp.Q.value = 0.9;
    g.connect(bp); bp.connect(sfxBus); nodes.push(g, bp);
    let last = null;
    for (let i = 0; i < 2; i++) {
      const o = c.createOscillator(); o.type = i === 0 ? 'square' : 'sine'; o.frequency.value = base + (i === 0 ? 0 : 37);
      const lfo = c.createOscillator(); lfo.frequency.value = 38 + i * 3;
      const lg = c.createGain(); lg.gain.value = 185 + i * 30;
      lfo.connect(lg); lg.connect(o.frequency);
      const og = c.createGain(); og.gain.value = i === 0 ? 0.45 : 0.85;
      o.connect(og); og.connect(g);
      o.start(t); lfo.start(t); o.stop(t + dur + 0.03); lfo.stop(t + dur + 0.03);
      nodes.push(o, lfo, lg, og); last = o;
    }
    if (last) autoClean(last, nodes);
  }

  function hornBlast(t, dur, vel, freqs) {
    const c = ctx, mix = c.createGain(); mix.gain.value = 0.5;
    const ws = c.createWaveShaper(); ws.curve = driveCurve(3.5); ws.oversample = '2x';
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1900; lp.Q.value = 0.8;
    const g = c.createGain(), peak = 0.38 * clamp(vel, 0.1, 1.5), atk = Math.min(0.025, dur * 0.25);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + atk);
    g.gain.setValueAtTime(peak, t + Math.max(atk + 0.02, dur - 0.07)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    mix.connect(ws); ws.connect(lp); lp.connect(g); g.connect(sfxBus);
    const nodes = [mix, ws, lp, g], end = t + dur + 0.04; let last = null;
    for (const [f, lv, type] of freqs) {
      const o = c.createOscillator(); o.type = type || 'sawtooth'; o.frequency.value = f;
      const og = c.createGain(); og.gain.value = lv;
      o.connect(og); og.connect(mix); o.start(t); o.stop(end);
      nodes.push(o, og); last = o;
    }
    if (last) autoClean(last, nodes);
  }

  function clapBurst(t, vel = 1, dest = null) {
    const n = 3 + ((Math.random() * 3) | 0), pan = rnd(-0.65, 0.65), gap = rnd(0.009, 0.014);
    for (let i = 0; i < n; i++) {
      const last = i === n - 1;
      noiseHit(t + i * gap, last ? 0.15 : 0.032, (last ? 0.15 : 0.095) * vel, {
        type: 'bandpass', freq: rnd(900, 1500), q: 1.5, attack: 0.001, pan, dest: dest || crowdBus,
      });
    }
  }

  function crowdWhistleAt(t, vol = 1) {
    const c = ctx, f = rnd(1750, 2550), o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f * 0.82, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.07);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.22);
    o.frequency.exponentialRampToValueAtTime(f * 0.86, t + 0.32);
    const lfo = c.createOscillator(); lfo.frequency.value = rnd(24, 34);
    const lg = c.createGain(); lg.gain.value = rnd(45, 85); lfo.connect(lg); lg.connect(o.frequency);
    const g = c.createGain(), peak = 0.07 * clamp(vol, 0.1, 1.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.04);
    g.gain.setValueAtTime(peak, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    const nodes = [o, lfo, lg, g]; let tail = g;
    if (typeof c.createStereoPanner === 'function') {
      const pn = c.createStereoPanner(); pn.pan.value = rnd(-0.6, 0.6); g.connect(pn); nodes.push(pn); tail = pn;
    }
    tail.connect(crowdBus); o.connect(g); o.start(t); lfo.start(t); o.stop(t + 0.36); lfo.stop(t + 0.36);
    autoClean(lfo, nodes);
  }

  function cheerAt(t, intensityIn, durationIn) {
    const amp = clamp(num(intensityIn, 1), 0, 1.5), dur = clamp(num(durationIn, 1.2), 0.15, 5);
    if (amp <= 0.001) return;
    const a = Math.min(amp, 1.3), atk = Math.min(0.14, dur * 0.3);
    const hold = Math.max(0, Math.min(dur * 0.22, dur - atk - 0.06));
    noiseHit(t, dur, 0.55 * a, { type: 'bandpass', freq: 700, freqEnd: 1150, q: 0.5, attack: atk, hold, pan: -0.25, dest: crowdBus });
    noiseHit(t, dur, 0.3 * a, { type: 'bandpass', freq: 1900, freqEnd: 2600, q: 0.7, attack: atk, hold, pan: 0.3, dest: crowdBus });
    noiseHit(t, dur, 0.2 * a, { type: 'lowpass', freq: 360, freqEnd: 420, q: 0.6, attack: atk, hold, pan: 0, dest: crowdBus });
    const claps = Math.round(3 + 5 * Math.min(amp, 1.2));
    for (let i = 0; i < claps; i++) clapBurst(t + rnd(0.02, Math.max(0.07, dur * 0.8)), rnd(0.55, 1) * Math.min(amp, 1.2), crowdBus);
    if (amp > 0.55) {
      const wh = 1 + ((Math.random() * 2) | 0);
      for (let i = 0; i < wh; i++) crowdWhistleAt(t + rnd(0.05, dur * 0.6), 0.55 + Math.random() * 0.5);
    }
  }

  function mKick(t, vel = 1) {
    const c = ctx, mb = musicBus, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(158, t);
    o.frequency.exponentialRampToValueAtTime(54, t + 0.085);
    o.frequency.exponentialRampToValueAtTime(43, t + 0.24);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * vel, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(mb); o.start(t); o.stop(t + 0.32); autoClean(o, [o, g]);
    noiseHit(t, 0.015, 0.1 * vel, { type: 'highpass', freq: 2200, attack: 0.001, dest: mb });
  }
  function mSnare(t, vel = 1) {
    noiseHit(t, 0.17, 0.34 * vel, { type: 'bandpass', freq: 1850, freqEnd: 1500, q: 0.8, attack: 0.002, dest: musicBus, pan: 0.05 });
    noiseHit(t, 0.06, 0.13 * vel, { type: 'highpass', freq: 4200, q: 0.6, attack: 0.001, dest: musicBus, pan: -0.05 });
    toneHit(t, 0.1, 0.22 * vel, { type: 'triangle', freq: 196, freqEnd: 142, glide: 0.05, attack: 0.002, dest: musicBus });
  }
  function mClap(t, vel = 1) {
    const pan = rnd(-0.2, 0.2);
    for (let i = 0; i < 4; i++) {
      noiseHit(t + i * 0.011 + rnd(0, 0.004), i === 3 ? 0.17 : 0.03, (i === 3 ? 0.22 : 0.13) * vel, {
        type: 'bandpass', freq: 1150 + i * 40, q: 1.3, attack: 0.001, dest: musicBus, pan,
      });
    }
  }
  function mHat(t, open, vel = 1, pan = 0.15) {
    noiseHit(t, open ? 0.2 : 0.038, (open ? 0.12 : 0.085) * vel, { type: 'highpass', freq: open ? 6800 : 7600, q: 0.8, attack: 0.001, dest: musicBus, pan });
  }
  function mTom(t, freq, vel = 1) {
    toneHit(t, 0.22, 0.32 * vel, { type: 'sine', freq: freq * 1.45, freqEnd: freq, glide: 0.05, attack: 0.003, dest: musicBus });
    noiseHit(t, 0.05, 0.07 * vel, { type: 'lowpass', freq: 600, q: 0.8, attack: 0.002, dest: musicBus });
  }
  function mStick(t, vel = 1) {
    toneHit(t, 0.06, 0.16 * vel, { type: 'triangle', freq: 330, freqEnd: 250, glide: 0.03, attack: 0.001, dest: musicBus, pan: 0.12 });
    noiseHit(t, 0.05, 0.12 * vel, { type: 'bandpass', freq: 1650, freqEnd: 1200, q: 1.6, attack: 0.001, dest: musicBus, pan: 0.12 });
  }
  function mCrash(t, vel = 1) {
    noiseHit(t, 1.3, 0.13 * vel, { type: 'highpass', freq: 5200, q: 0.6, attack: 0.004, dest: musicBus, pan: -0.15 });
    noiseHit(t, 0.9, 0.07 * vel, { type: 'bandpass', freq: 7800, freqEnd: 6200, q: 1.2, attack: 0.004, dest: musicBus, pan: 0.2 });
  }
  function mRiser(t, dur) {
    noiseHit(t, dur, 0.17, { type: 'bandpass', freq: 320, freqEnd: 6200, q: 1.5, attack: dur * 0.9, dest: musicBus, pan: rnd(-0.2, 0.2) });
    toneHit(t, dur, 0.05, { type: 'sawtooth', freq: 110, freqEnd: 880, glide: dur * 0.95, attack: dur * 0.88, filter: 'lowpass', cutoff: 500, cutoffEnd: 3800, dest: musicBus });
  }

  function bassNote(t, midi, dur, vel, bright = 1) {
    const c = ctx, mb = musicBus, f = mtof(midi), v = clamp(vel, 0.05, 1.5), D = Math.max(0.075, dur);
    const o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator(), g2 = c.createGain(), g3 = c.createGain();
    o1.type = 'sawtooth'; o1.frequency.value = f;
    o2.type = 'square'; o2.frequency.value = f; o2.detune.value = -7;
    o3.type = 'sine'; o3.frequency.value = f;
    g2.gain.value = 0.5; g3.gain.value = 0.85;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 4;
    lp.frequency.setValueAtTime(700 + 850 * v * bright, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(130, 220 + 300 * clamp(intensity, 0, 1) * bright), t + Math.min(0.15, D));
    const g = c.createGain(), peak = 0.27 * v, dec = Math.max(0.03, Math.min(D * 0.55, 0.09)), rel = Math.max(D - 0.025, dec + 0.01);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.006);
    g.gain.exponentialRampToValueAtTime(peak * 0.62, t + dec);
    g.gain.setValueAtTime(peak * 0.58, t + rel); g.gain.exponentialRampToValueAtTime(0.0001, t + rel + 0.045);
    o1.connect(lp); o2.connect(g2); g2.connect(lp); o3.connect(g3); g3.connect(lp); lp.connect(g); g.connect(mb);
    const end = t + rel + 0.06;
    for (const o of [o1, o2, o3]) { o.start(t); o.stop(end); }
    autoClean(o3, [o1, o2, o3, g2, g3, lp, g]);
  }

  function leadNote(t, midi, dur, vel, opt = {}) {
    const c = ctx, f = mtof(midi), v = clamp(vel, 0.05, 1.5);
    const o1 = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o1.frequency.value = f; o1.detune.value = -6;
    o2.type = 'square'; o2.frequency.value = f; o2.detune.value = 7; g2.gain.value = 0.5;
    lp.type = 'lowpass'; lp.Q.value = 2;
    const brightV = num(opt.bright, 1), atk = opt.smooth ? 0.08 : 0.012, D = Math.max(dur, atk + 0.08);
    lp.frequency.setValueAtTime(800 + 700 * v, t);
    lp.frequency.exponentialRampToValueAtTime((2500 + 1500 * v) * brightV, t + Math.max(0.04, atk + 0.02));
    lp.frequency.exponentialRampToValueAtTime(1200, t + D);
    const peak = 0.085 * v, dec = Math.min(Math.max(atk + 0.04, 0.07), D * 0.7), rel = Math.max(D - 0.04, dec + 0.01);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + atk);
    g.gain.exponentialRampToValueAtTime(peak * 0.72, t + dec);
    g.gain.setValueAtTime(peak * 0.68, t + rel); g.gain.exponentialRampToValueAtTime(0.0001, t + rel + 0.07);
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(musicBus);
    const nodes = [o1, o2, g2, lp, g];
    const sendAmt = num(opt.echo, 0.25);
    if (sendAmt > 0) { const sg = c.createGain(); sg.gain.value = sendAmt; g.connect(sg); sg.connect(delay); nodes.push(sg); }
    const end = t + rel + 0.09;
    if (num(opt.vib, 0) > 0) {
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 5.4; lg.gain.value = opt.vib;
      lfo.connect(lg); lg.connect(o1.detune); lg.connect(o2.detune);
      lfo.start(t + Math.min(0.12, D * 0.2)); lfo.stop(end); nodes.push(lfo, lg);
    }
    o1.start(t); o2.start(t); o1.stop(end); o2.stop(end);
    autoClean(o2, nodes);
  }

  function padChord(t, notes, dur, vel = 1, opt = {}) {
    const c = ctx, lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
    const cut = num(opt.cutoff, 900), atk = num(opt.attack, 0.18);
    lp.frequency.setValueAtTime(cut, t); lp.frequency.linearRampToValueAtTime(cut * 1.3, t + dur * 0.5);
    const g = c.createGain();
    const peak = 0.05 * clamp(vel, 0.1, 2) * num(opt.level, 1) * (4 / Math.sqrt(Math.max(1, notes.length)));
    const rel = Math.max(atk + 0.05, dur - 0.1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0005, peak), t + atk);
    g.gain.setValueAtTime(Math.max(0.0005, peak), t + rel); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.22);
    lp.connect(g); g.connect(musicBus);
    const nodes = [lp, g], end = t + dur + 0.25; let last = null;
    for (const m of notes) for (const det of [-8, 8]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(end); nodes.push(o); last = o;
    }
    if (last) autoClean(last, nodes);
  }

  function singSyllable(t, dur, f0, syl, vol, opt) {
    const c = ctx, nodes = [];
    const src = c.createOscillator(); src.type = opt.wave || 'sawtooth';
    src.frequency.setValueAtTime(f0 * 1.05, t);
    src.frequency.exponentialRampToValueAtTime(f0, t + Math.min(0.045, dur * 0.4));
    src.frequency.exponentialRampToValueAtTime(f0 * 0.93, t + dur);
    const soft = c.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600; soft.Q.value = 0.5;
    src.connect(soft); nodes.push(src, soft);
    const g = c.createGain(), atk = Math.min(0.018, dur * 0.3), p = Math.max(0.0004, vol);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + atk);
    g.gain.setValueAtTime(p * 0.85, t + Math.max(atk + 0.01, dur - 0.03)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    nodes.push(g);
    const fm = VOWELS[syl.v] || VOWELS.A, qs = [5.5, 7.5, 8.5], lv = [1.0, 0.65, 0.32];
    for (let i = 0; i < 3; i++) {
      const bp = c.createBiquadFilter(), fg = c.createGain();
      bp.type = 'bandpass'; bp.frequency.setValueAtTime(fm[i] * (0.95 + Math.random() * 0.1), t); bp.Q.value = qs[i]; fg.gain.value = lv[i];
      soft.connect(bp); bp.connect(fg); fg.connect(g); nodes.push(bp, fg);
    }
    g.connect(voiceBus);
    const on = syl.on || '';
    if (!opt.noCons && 'SPTKFBCH'.indexOf(on) >= 0) {
      const cv = vol / 0.22;
      if ('SCH'.indexOf(on) >= 0) noiseHit(t, 0.03, 0.035 * cv, { type: 'bandpass', freq: 4600, q: 1.8, attack: 0.004, dest: voiceBus });
      else noiseHit(t, 0.022, 0.026 * cv, { type: 'bandpass', freq: 1900, q: 1.4, attack: 0.001, dest: voiceBus });
    }
    src.start(t); src.stop(t + dur + 0.02);
    autoClean(src, nodes);
  }

  function speak(t, text, opt = {}) {
    if (t < nextVoiceAt) return 0;
    const syls = splitSyllables(text);
    if (!syls.length) return 0;
    const rate = clamp(num(opt.rate, 1), 0.6, 2.2), basePitch = clamp(num(opt.pitch, 128), 60, 320), bend = num(opt.bend, -0.06);
    const vol = clamp(num(opt.vol, 1), 0.2, 1.5) * 0.22;
    let tt = t;
    const start = tt, last = syls.length - 1;
    for (let i = 0; i < syls.length; i++) {
      const s = syls[i], frac = last > 0 ? i / last : 0, dur = (VOWEL_LEN[s.v] || 0.1) * (i === last ? 1.28 : 1) / rate;
      let f0 = basePitch * (1 + bend * frac) * ((i & 1) ? 1.035 : 0.975);
      if (i === last && last > 0) f0 *= 0.94;
      singSyllable(tt, dur, f0, s, vol, opt);
      tt += dur + 0.016 / rate;
    }
    const total = tt - start;
    nextVoiceAt = start + Math.max(0.18, total * 0.8);
    return total;
  }

  function calloutSting(t, k, vol) {
    const notes = k.notes || [];
    switch (k.sting) {
      case 'brass':
        brassStab(t, notes, k.len || 0.42, 1.15 * vol, sfxBus);
        toneHit(t, 0.5, 0.25 * vol, { type: 'sine', freq: 110, freqEnd: 40, glide: 0.16, attack: 0.005 });
        break;
      case 'horn':
        brassStab(t, notes, k.len || 0.5, 0.95 * vol, sfxBus);
        if ((k.len || 0.5) > 0.7) brassStab(t + 0.42, notes, 0.6, 1.0 * vol, sfxBus);
        break;
      case 'arp':
        notes.forEach((m, i) => {
          toneHit(t + i * 0.06, 0.14, 0.13 * vol, { type: 'square', freq: mtof(m), attack: 0.004, filter: 'lowpass', cutoff: 3600, cutoffEnd: 1800, pan: i % 2 ? 0.22 : -0.22 });
          toneHit(t + i * 0.06, 0.11, 0.07 * vol, { type: 'triangle', freq: mtof(m + 12), attack: 0.003 });
        });
        break;
      case 'stab':
        notes.forEach((m, i) => {
          toneHit(t + i * 0.085, 0.17, 0.095 * vol, { type: 'sawtooth', freq: mtof(m), attack: 0.004, filter: 'lowpass', cutoff: 1500, cutoffEnd: 420, q: 3 });
          brassStab(t + i * 0.085, [m, m + 7], 0.1, 0.6 * vol, sfxBus);
        });
        break;
      case 'zip':
        toneHit(t, 0.1, 0.14 * vol, { type: 'square', freq: 850, freqEnd: 2400, attack: 0.004, filter: 'lowpass', cutoff: 3200, pan: -0.15 });
        toneHit(t + 0.085, 0.15, 0.14 * vol, { type: 'square', freq: 2400, freqEnd: 620, attack: 0.004, filter: 'lowpass', cutoff: 3200, pan: 0.15 });
        toneHit(t + 0.085, 0.15, 0.085 * vol, { type: 'sine', freq: 1200, freqEnd: 310, attack: 0.004 });
        break;
      case 'siren':
        [0, 0.16, 0.32, 0.48].forEach((dt, i) => {
          const f = notes[Math.min(i, notes.length - 1)] + 12;
          toneHit(t + dt, i === 3 ? 0.3 : 0.17, 0.13 * vol, { type: 'square', freq: mtof(f - 2), freqEnd: mtof(f + 2), attack: 0.01, filter: 'lowpass', cutoff: 3000, q: 1.5 });
        });
        break;
      case 'punch':
        brassStab(t, [notes[0], notes[0] + 7, notes[1]], 0.2, 0.85 * vol, sfxBus);
        toneHit(t, 0.25, 0.2 * vol, { type: 'sine', freq: 120, freqEnd: 48, glide: 0.08, attack: 0.004 });
        break;
      default:
        notes.forEach((m, i) => chimeNote(t + i * 0.13, mtof(m), 0.2 * vol));
        break;
    }
  }

  function calloutAt(t, kind) {
    const k = CALLOUTS[kind];
    if (!k) { if (kind) speak(t, String(kind)); return; }
    if (t < nextCalloutAt) return;
    nextCalloutAt = t + 0.16;
    calloutSting(t, k, 1);
    speak(t + 0.02, k.text, { pitch: k.pitch, rate: k.rate, bend: k.bend, vol: k.vol });
  }

  const sfx = (fn) => (...args) => {
    if (!ctx || ctx.state !== 'running' || muted) return;
    try { fn(ctx.currentTime + 0.005, ...args); } catch (e) {}
  };

  function _uiMove(t) {
    toneHit(t, 0.055, 0.095, { type: 'square', freq: 880, freqEnd: 1080, attack: 0.002, filter: 'lowpass', cutoff: 2600 });
    noiseHit(t, 0.02, 0.03, { type: 'highpass', freq: 5200, attack: 0.001 });
  }
  function _uiSelect(t) {
    toneHit(t, 0.075, 0.085, { type: 'square', freq: 660, freqEnd: 990, attack: 0.003, filter: 'lowpass', cutoff: 3200 });
    toneHit(t + 0.06, 0.13, 0.095, { type: 'square', freq: 990, freqEnd: 1480, attack: 0.003, filter: 'lowpass', cutoff: 3600 });
    toneHit(t + 0.06, 0.13, 0.05, { type: 'triangle', freq: 1320, attack: 0.003 });
  }
  function _uiBack(t) {
    toneHit(t, 0.08, 0.1, { type: 'square', freq: 540, freqEnd: 400, attack: 0.003, filter: 'lowpass', cutoff: 1900 });
    toneHit(t + 0.06, 0.11, 0.095, { type: 'square', freq: 400, freqEnd: 250, attack: 0.003, filter: 'lowpass', cutoff: 1500 });
  }
  function _bounce(t, strength = 0.5) {
    const s = clamp(num(Number(strength), 0.5), 0.08, 1), f = rnd(0.95, 1.06);
    toneHit(t, 0.17, 0.62 * s, { type: 'sine', freq: 150 * f, freqEnd: 52 * f, glide: 0.085, attack: 0.004 });
    toneHit(t, 0.05, 0.09 * s, { type: 'triangle', freq: 225 * f, freqEnd: 170 * f, attack: 0.002 });
    noiseHit(t, 0.055, 0.2 * s, { type: 'lowpass', freq: 420, freqEnd: 180, q: 0.7, attack: 0.002 });
  }
  function _rim(t) {
    const base = rnd(420, 500), ratios = [1, 1.63, 2.41, 3.37, 4.63, 6.05];
    for (let i = 0; i < ratios.length; i++) {
      toneHit(t + rnd(0, 0.004), 0.42 / (1 + i * 0.55), 0.17 / (1 + i * 0.5), {
        type: 'sine', freq: base * ratios[i] * (1 + rnd(-0.02, 0.02)), attack: 0.001, pan: rnd(-0.3, 0.3),
      });
    }
    toneHit(t, 0.075, 0.1, { type: 'triangle', freq: base * 0.5, freqEnd: base * 0.42, attack: 0.001 });
    noiseHit(t, 0.055, 0.09, { type: 'bandpass', freq: rnd(3000, 3800), q: 3.5, attack: 0.001 });
  }
  function _backboard(t) {
    toneHit(t, 0.2, 0.38, { type: 'triangle', freq: 130, freqEnd: 68, glide: 0.06, attack: 0.003 });
    toneHit(t, 0.1, 0.16, { type: 'sine', freq: 236, freqEnd: 190, glide: 0.05, attack: 0.002 });
    noiseHit(t, 0.12, 0.2, { type: 'bandpass', freq: 780, freqEnd: 520, q: 1.3, attack: 0.002 });
    noiseHit(t, 0.04, 0.07, { type: 'highpass', freq: 2800, q: 0.7, attack: 0.001 });
  }
  function _swish(t) {
    const pan = rnd(-0.12, 0.12);
    noiseHit(t, 0.36, 0.82, { type: 'bandpass', freq: 5400, freqEnd: 1900, q: 0.8, attack: 0.055, pan });
    noiseHit(t + 0.02, 0.26, 0.26, { type: 'highpass', freq: 4200, q: 0.5, attack: 0.05, pan: -pan });
    noiseHit(t + 0.12, 0.16, 0.18, { type: 'bandpass', freq: 7200, freqEnd: 5200, q: 1.2, attack: 0.02 });
  }
  function _dunk(t) {
    toneHit(t, 0.55, 0.78, { type: 'sine', freq: 110, freqEnd: 36, glide: 0.16, attack: 0.004 });
    toneHit(t, 0.2, 0.35, { type: 'triangle', freq: 150, freqEnd: 60, glide: 0.07, attack: 0.003 });
    noiseHit(t, 0.16, 0.38, { type: 'lowpass', freq: 900, freqEnd: 200, q: 0.8, attack: 0.003 });
    noiseHit(t, 0.09, 0.22, { type: 'bandpass', freq: 1300, freqEnd: 700, q: 1.1, attack: 0.002 });
    for (let i = 0; i < 5; i++) {
      toneHit(t + 0.01 + i * rnd(0.04, 0.075), rnd(0.12, 0.25), rnd(0.06, 0.11), {
        type: 'triangle', freq: rnd(520, 1400), freqEnd: rnd(460, 900), glide: 0.08, attack: 0.002, pan: rnd(-0.35, 0.35),
      });
    }
    brassStab(t + 0.02, [50, 57, 62, 65, 69], 0.42, 0.85, sfxBus);
    cheerAt(t + 0.02, 0.85, 1.0);
  }
  function _jump(t) {
    noiseHit(t, 0.17, 0.34, { type: 'bandpass', freq: 380, freqEnd: 1300, q: 1.3, attack: 0.04 });
    toneHit(t, 0.14, 0.13, { type: 'sine', freq: 170, freqEnd: 280, attack: 0.02 });
  }
  function _land(t) {
    const f = rnd(0.92, 1.08);
    toneHit(t, 0.14, 0.26, { type: 'sine', freq: 96 * f, freqEnd: 44 * f, glide: 0.07, attack: 0.004 });
    noiseHit(t, 0.07, 0.1, { type: 'lowpass', freq: 380, q: 0.8, attack: 0.003 });
    if (Math.random() < 0.25) noiseHit(t + 0.01, 0.05, 0.035, { type: 'bandpass', freq: 2700, freqEnd: 3300, q: 4, attack: 0.005 });
  }
  function _pass(t) {
    noiseHit(t, 0.16, 0.42, { type: 'bandpass', freq: 700, freqEnd: 1700, q: 1.8, attack: 0.03, pan: rnd(-0.25, 0.25) });
    toneHit(t + 0.01, 0.07, 0.16, { type: 'triangle', freq: 240, freqEnd: 160, attack: 0.004 });
  }
  function _steal(t) {
    noiseHit(t, 0.11, 0.42, { type: 'bandpass', freq: 3000, freqEnd: 5600, q: 1.6, attack: 0.02, pan: -0.2 });
    noiseHit(t + 0.07, 0.13, 0.38, { type: 'bandpass', freq: 5200, freqEnd: 2200, q: 1.6, attack: 0.01, pan: 0.2 });
    toneHit(t + 0.07, 0.1, 0.11, { type: 'square', freq: 1100, freqEnd: 1650, attack: 0.003, filter: 'lowpass', cutoff: 3000 });
    toneHit(t, 0.05, 0.1, { type: 'triangle', freq: 700, freqEnd: 1100, attack: 0.002 });
  }
  function _shove(t) {
    toneHit(t, 0.22, 0.42, { type: 'sine', freq: 118, freqEnd: 46, glide: 0.08, attack: 0.004 });
    toneHit(t, 0.1, 0.12, { type: 'triangle', freq: 210, freqEnd: 90, glide: 0.06, attack: 0.003 });
    noiseHit(t, 0.2, 0.22, { type: 'lowpass', freq: 620, freqEnd: 260, q: 1.1, attack: 0.012 });
    noiseHit(t + 0.02, 0.11, 0.1, { type: 'bandpass', freq: 1200, freqEnd: 700, q: 1.4, attack: 0.01 });
  }
  function _block(t) {
    noiseHit(t, 0.09, 0.5, { type: 'bandpass', freq: 1900, freqEnd: 900, q: 1.1, attack: 0.001 });
    noiseHit(t, 0.04, 0.2, { type: 'highpass', freq: 3600, q: 0.7, attack: 0.001 });
    toneHit(t, 0.16, 0.34, { type: 'sine', freq: 230, freqEnd: 62, glide: 0.07, attack: 0.002 });
    toneHit(t, 0.07, 0.12, { type: 'square', freq: 420, freqEnd: 210, glide: 0.05, attack: 0.001, filter: 'lowpass', cutoff: 1500 });
  }
  function _shootRelease(t) {
    noiseHit(t, 0.14, 0.36, { type: 'bandpass', freq: 900, freqEnd: 2600, q: 1.4, attack: 0.03 });
    toneHit(t, 0.08, 0.11, { type: 'sine', freq: 520, freqEnd: 880, attack: 0.01 });
  }
  function _layup(t) {
    noiseHit(t, 0.1, 0.28, { type: 'bandpass', freq: 1000, freqEnd: 650, q: 1.5, attack: 0.003 });
    toneHit(t, 0.1, 0.22, { type: 'sine', freq: 210, freqEnd: 120, attack: 0.003 });
    noiseHit(t + 0.04, 0.26, 0.42, { type: 'bandpass', freq: 4800, freqEnd: 2200, q: 0.9, attack: 0.04 });
  }
  function _buzzer(t) {
    hornBlast(t, 0.85, 0.9, [[146, 0.45, 'sawtooth'], [148.2, 0.45, 'sawtooth'], [220, 0.35, 'sawtooth'], [73.4, 0.45, 'square']]);
  }
  function _shotclock(t) {
    hornBlast(t, 0.36, 0.7, [[233.1, 0.5, 'sawtooth'], [235.4, 0.4, 'sawtooth'], [349.2, 0.35, 'sawtooth'], [116.5, 0.4, 'square']]);
  }
  function _finalBuzzer(t) {
    const set = [[110, 0.45, 'sawtooth'], [110.8, 0.4, 'sawtooth'], [73.4, 0.45, 'square'], [146.8, 0.3, 'sawtooth'], [220, 0.22, 'sawtooth']];
    hornBlast(t, 0.5, 1.0, set);
    hornBlast(t + 0.58, 1.15, 1.0, set);
    cheerAt(t + 0.55, 1.1, 1.8);
  }
  function _tipWhistle(t) {
    blowWhistle(t, 0.13, 0.9);
    blowWhistle(t + 0.2, 0.42, 1);
  }
  function _fireIgnite(t) {
    noiseHit(t, 0.55, 0.38, { type: 'bandpass', freq: 260, freqEnd: 1900, q: 0.7, attack: 0.12, hold: 0.05 });
    toneHit(t, 0.5, 0.32, { type: 'sine', freq: 110, freqEnd: 44, glide: 0.2, attack: 0.06 });
    noiseHit(t + 0.05, 0.7, 0.21, { type: 'highpass', freq: 2600, q: 0.5, attack: 0.12 });
    for (let i = 0; i < 9; i++) {
      noiseHit(t + rnd(0.18, 0.85), rnd(0.02, 0.05), rnd(0.06, 0.14), { type: 'bandpass', freq: rnd(2200, 5200), q: 2.2, attack: 0.001, pan: rnd(-0.4, 0.4) });
    }
  }
  function _cheer(t, intensityIn, durationIn) { cheerAt(t, intensityIn, durationIn); }
  function _ooh(t) {
    noiseHit(t, 0.65, 0.46, { type: 'bandpass', freq: 620, freqEnd: 330, q: 2.2, attack: 0.07, hold: 0.05, dest: crowdBus });
    noiseHit(t, 0.6, 0.22, { type: 'bandpass', freq: 1150, freqEnd: 760, q: 3, attack: 0.06, hold: 0.04, dest: crowdBus, pan: 0.25 });
    toneHit(t, 0.5, 0.09, { type: 'sine', freq: 300, freqEnd: 190, attack: 0.06, dest: crowdBus });
  }
  function _groan(t) {
    noiseHit(t, 0.95, 0.42, { type: 'bandpass', freq: 420, freqEnd: 180, q: 2, attack: 0.1, hold: 0.12, dest: crowdBus });
    noiseHit(t, 0.9, 0.2, { type: 'bandpass', freq: 700, freqEnd: 360, q: 2.6, attack: 0.12, hold: 0.1, dest: crowdBus, pan: -0.3 });
    toneHit(t, 0.8, 0.14, { type: 'sine', freq: 150, freqEnd: 88, attack: 0.1, dest: crowdBus });
  }
  function _tick(t) {
    toneHit(t, 0.035, 0.11, { type: 'square', freq: 1180, freqEnd: 980, attack: 0.001, filter: 'lowpass', cutoff: 2600 });
    noiseHit(t, 0.018, 0.06, { type: 'bandpass', freq: 3200, q: 2, attack: 0.001 });
  }
  function _countdown(t, final = false) {
    if (final) {
      toneHit(t, 0.38, 0.18, { type: 'square', freq: 1320, attack: 0.004, filter: 'lowpass', cutoff: 3200 });
      toneHit(t, 0.38, 0.16, { type: 'sine', freq: 660, attack: 0.004 });
    } else {
      toneHit(t, 0.13, 0.15, { type: 'square', freq: 880, attack: 0.003, filter: 'lowpass', cutoff: 2600 });
      toneHit(t, 0.13, 0.08, { type: 'sine', freq: 1760, attack: 0.003 });
    }
  }
  function _say(t, text) { speak(t, text); }
  function _callout(t, kind) { calloutAt(t, kind); }

  function ensureAmbient() {
    if (amb || !ctx || ctx.state !== 'running') return;
    const c = ctx;
    const g1 = c.createGain(); g1.gain.value = 0.0001;
    const bp1 = c.createBiquadFilter(); bp1.type = 'bandpass'; bp1.frequency.value = 420; bp1.Q.value = 0.45;
    const lp1 = c.createBiquadFilter(); lp1.type = 'lowpass'; lp1.frequency.value = 900; lp1.Q.value = 0.5;
    const s1 = c.createBufferSource(); s1.buffer = NOISE.white; s1.loop = true;
    s1.connect(bp1); bp1.connect(lp1); lp1.connect(g1); g1.connect(crowdBus); s1.start(0, Math.random() * 2);
    const g2 = c.createGain(); g2.gain.value = 0.0001;
    const bp2 = c.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 1500; bp2.Q.value = 0.9;
    const s2 = c.createBufferSource(); s2.buffer = NOISE.pink; s2.loop = true;
    s2.connect(bp2); bp2.connect(g2); g2.connect(crowdBus); s2.start(0, Math.random() * 2);
    amb = { g1, g2, bp1, bp2, lp1, s1, s2 };
  }

  function applyHype() {
    if (!amb || !ctx) return;
    const n = ctx.currentTime, tc = 0.2, h = hype;
    amb.g1.gain.setTargetAtTime(0.012 + 0.25 * Math.pow(h, 1.35), n, tc);
    amb.g2.gain.setTargetAtTime(0.004 + 0.12 * Math.pow(h, 1.7), n, tc);
    amb.bp1.frequency.setTargetAtTime(330 + 390 * h, n, tc);
    amb.lp1.frequency.setTargetAtTime(620 + 1100 * h, n, tc);
    amb.bp2.frequency.setTargetAtTime(1250 + 950 * h, n, tc);
  }

  function ensureFire() {
    if (fireNodes || !ctx || ctx.state !== 'running') return;
    const c = ctx, bus = c.createGain(); bus.gain.value = 0.0001; bus.connect(sfxBus);
    const s1 = c.createBufferSource(); s1.buffer = NOISE.brown; s1.loop = true;
    const roarF = c.createBiquadFilter(); roarF.type = 'lowpass'; roarF.frequency.value = 420; roarF.Q.value = 0.7;
    const roarG = c.createGain(); roarG.gain.value = 0.0001;
    s1.connect(roarF); roarF.connect(roarG); roarG.connect(bus);
    const s2 = c.createBufferSource(); s2.buffer = NOISE.white; s2.loop = true;
    const hissF = c.createBiquadFilter(); hissF.type = 'bandpass'; hissF.frequency.value = 2600; hissF.Q.value = 0.7;
    const hissG = c.createGain(); hissG.gain.value = 0.0001;
    s2.connect(hissF); hissF.connect(hissG); hissG.connect(bus);
    const flick = c.createOscillator(), flickG = c.createGain();
    flick.frequency.value = 7.1; flickG.gain.value = 0;
    flick.connect(flickG); flickG.connect(bus.gain);
    s1.start(0, Math.random() * 1.5); s2.start(0, Math.random() * 2); flick.start();
    fireNodes = { bus, s1, s2, roarF, roarG, hissF, hissG, flick, flickG };
  }

  function applyFire() {
    if (!fireNodes || !ctx) return;
    const n = ctx.currentTime, l = clamp(fireLevel, 0, 1), f = fireNodes;
    f.bus.gain.setTargetAtTime(l > 0.001 ? 0.06 * l + 0.3 * l * l : 0.0001, n, 0.1);
    f.roarG.gain.setTargetAtTime(0.2 + 0.6 * l, n, 0.15);
    f.roarF.frequency.setTargetAtTime(240 + 520 * l, n, 0.18);
    f.hissG.gain.setTargetAtTime(0.04 + 0.22 * l, n, 0.12);
    f.hissF.frequency.setTargetAtTime(1700 + 1900 * l, n, 0.18);
    f.flickG.gain.setTargetAtTime(l > 0.001 ? 0.05 + 0.1 * l : 0, n, 0.2);
  }

  function syncContinuous() {
    if (!ctx || ctx.state !== 'running') return;
    if (!amb) { ensureAmbient(); applyHype(); }
    if (!fireNodes && fireLevel > 0.001) { ensureFire(); applyFire(); }
  }

  function ambientTick(now) {
    if (hype > 0.5) {
      if (now >= nextCrowdAt) {
        const rate = 0.4 + (hype - 0.45) * 3.2;
        nextCrowdAt = now + (0.35 + Math.random() * 0.9) / rate;
        const t = now + 0.03, r = Math.random();
        if (r < 0.62) clapBurst(t, 0.4 + Math.random() * 0.35 + (hype - 0.5) * 0.5, crowdBus);
        else if (r < 0.86) crowdWhistleAt(t, 0.5 + Math.random() * 0.5);
        else { clapBurst(t, 0.75, crowdBus); clapBurst(t + rnd(0.08, 0.2), 0.65, crowdBus); }
      }
    } else nextCrowdAt = now + 0.4;
    if (fireLevel > 0.04 && fireNodes) {
      if (now >= nextFireAt) {
        nextFireAt = now + (0.05 + Math.random() * 0.16) / (0.4 + fireLevel);
        const t = now + 0.02, n = 1 + ((Math.random() * 2) | 0);
        for (let i = 0; i < n; i++) {
          noiseHit(t + i * rnd(0.008, 0.03), rnd(0.015, 0.045), rnd(0.04, 0.1) * fireLevel, {
            type: 'bandpass', freq: rnd(1900, 5200), q: 2.4, attack: 0.001, pan: rnd(-0.5, 0.5),
          });
        }
      }
    } else nextFireAt = now + 0.1;
  }

  function applyMusicGain(tc = 0.05) {
    if (!ctx || !musicBus) return;
    const n = ctx.currentTime, target = musicPlaying && !muted ? 0.5 + 0.16 * intensity : 0;
    try { musicBus.gain.cancelScheduledValues(n); musicBus.gain.setTargetAtTime(target, n, tc); } catch (e) {}
  }

  function scheduleStep(step, t) {
    const mode = musicMode, e = clamp(intensity, 0, 1), sub = step & 15, bar = (step >> 4) & 7;
    const chord = CHORDS[bar & 3], odd = bar & 1, d = DRUMS[mode];
    if (!d) return;

    if (sub === 0 && bar === 0) mCrash(t, mode === 'final' ? 1.1 : 0.8);
    if (mode === 'final' && sub === 0 && bar === 4) mCrash(t, 0.9);

    if (d.kick[sub] != null) mKick(t, d.kick[sub]);
    if (odd && d.kickOdd && d.kickOdd[sub] != null) mKick(t, d.kickOdd[sub]);
    if (!odd && d.kickEven && d.kickEven[sub] != null) mKick(t, d.kickEven[sub]);
    if (d.snare[sub] != null) mSnare(t, d.snare[sub]);
    if (d.clap[sub] != null && (e > 0.3 || mode !== 'game')) mClap(t, d.clap[sub] * (0.55 + 0.45 * e));
    if (d.stick && d.stick[sub] != null) mStick(t, d.stick[sub]);
    if (d.ghostSnare && d.ghostSnare[sub] != null && e > 0.35 && odd) mSnare(t, d.ghostSnare[sub]);
    const open = d.open && d.open[sub];
    if (open != null && e > 0.3) mHat(t, true, open * (0.6 + 0.4 * e), -0.15);
    const hv = d.hats[sub];
    if (hv != null && open == null) mHat(t, false, hv * (0.65 + 0.35 * e), sub % 4 === 2 ? -0.2 : 0.18);
    if (d.ghostHat && d.ghostHat[sub] != null && e > (mode === 'final' ? 0.2 : 0.4)) {
      mHat(t, false, d.ghostHat[sub] * e, sub & 1 ? 0.25 : -0.25);
    }

    if ((mode === 'game' || mode === 'final') && (bar === 3 || bar === 7)) {
      if (sub === 13) mSnare(t, 0.4);
      if (sub === 14) { mTom(t, 165, 0.55); mSnare(t, 0.5); }
      if (sub === 15) { mTom(t, 120, 0.7); mSnare(t, 0.7); if (mode === 'final') mTom(t, 92, 0.5); }
      if (mode === 'final' && bar === 7 && sub === 12) mTom(t, 200, 0.5);
    }
    if ((mode === 'final' && sub === 8 && (bar === 3 || bar === 7)) || (mode === 'game' && bar === 7 && sub === 8)) {
      mRiser(t, STEP * 8);
    }

    const pats = BASS[mode], pat = pats[odd && pats.length > 1 ? 1 : 0], off = pat[sub];
    if (off >= 0) {
      const accent = sub === 0 ? 1 : off === 12 || off === 7 ? 0.86 : 0.78;
      let durSteps = mode === 'film' ? 2.3 : off === 12 && mode !== 'menu' ? 0.95 : 1.55;
      if (mode === 'game' && sub === 0) durSteps = 1.8;
      const bv = accent * (mode === 'final' ? 1.05 : mode === 'film' ? 0.92 : 0.95) * (0.8 + 0.2 * e);
      bassNote(t, chord.root + off, STEP * durSteps, bv, mode === 'final' ? 1.15 : mode === 'film' ? 0.8 : 1);
    }

    if (sub === 0) {
      if (mode === 'menu') padChord(t, chord.tones, STEP * 15, 0.85, { attack: 0.14, cutoff: 900 });
      else if (mode === 'film') padChord(t, [chord.root + 12, ...chord.tones, chord.tones[2] + 12, chord.tones[3] + 12], STEP * 15.2, 1.1, { attack: 0.26, cutoff: 780 });
      else if (mode === 'game') { if ((bar & 3) === 0) padChord(t, chord.tones, STEP * 15.2, 0.75, { attack: 0.2, cutoff: 820 }); }
      else if (mode === 'final') { if ((bar & 3) === 0) padChord(t, [...chord.tones, chord.tones[3] + 12], STEP * 15.2, 1.0, { attack: 0.12, cutoff: 1000 }); }
    }

    const stabEvents = STABS[mode][odd ? 1 : 0] || STABS[mode][0];
    for (const ev of stabEvents) {
      if (ev[0] !== sub) continue;
      const notes = mode === 'film' ? [...chord.tones, chord.tones[3] + 12] : chord.tones;
      const sv = ev[2] * (0.55 + 0.5 * e) * (mode === 'final' ? 1.12 : mode === 'film' ? 0.95 : 1);
      brassStab(t, notes, STEP * ev[1] * 0.86 + 0.03, sv, musicBus);
    }

    const ls = LEAD[mode][step & 63];
    if (ls && ls.length) {
      for (const n of ls) {
        const vel = n[3] * (mode === 'game' ? 0.78 : mode === 'final' ? 0.95 : mode === 'film' ? 0.9 : 0.92) * (0.75 + 0.25 * e);
        if (mode === 'film') {
          leadNote(t, n[1], STEP * n[2] * 0.96, vel, { smooth: true, vib: 13, echo: 0.5, bright: 0.82 });
        } else {
          leadNote(t, n[1], STEP * n[2] * 0.86, vel, { echo: mode === 'menu' ? 0.36 : 0.24 });
          if (mode === 'final' && n[3] >= 0.85) leadNote(t, n[1] + 12, STEP * n[2] * 0.7, vel * 0.42, { echo: 0.18, bright: 1.2 });
        }
      }
    }
  }

  function schedTick() {
    if (!ctx) return;
    try {
      if (ctx.state !== 'running' || muted) { nextTime = 0; return; }
      syncContinuous();
      const now = ctx.currentTime;
      if (musicPlaying && musicMode !== 'off') {
        if (nextTime <= 0 || nextTime < now - 0.03) nextTime = now + 0.07;
        let guard = 0;
        while (nextTime < now + LOOKAHEAD && guard++ < 8) {
          scheduleStep(musicStep, nextTime);
          musicStep++;
          nextTime += STEP;
        }
      }
      ambientTick(now);
    } catch (e) {}
  }

  function ensure() {
    if (ctx) return ctx;
    try {
      const c = new AC();
      ctx = c;
      masterIn = c.createGain(); masterIn.gain.value = 1;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 22; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.22;
      masterGain = c.createGain(); masterGain.gain.value = muted ? 0 : volume;
      analyser = c.createAnalyser(); analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.78;
      masterIn.connect(comp); comp.connect(masterGain); masterGain.connect(analyser); analyser.connect(c.destination);
      sfxBus = c.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(masterIn);
      crowdBus = c.createGain(); crowdBus.gain.value = 0.85; crowdBus.connect(masterIn);
      musicBus = c.createGain(); musicBus.gain.value = 0.0001; musicBus.connect(masterIn);
      voiceBus = c.createGain(); voiceBus.gain.value = 1;
      const vhp = c.createBiquadFilter(); vhp.type = 'highpass'; vhp.frequency.value = 150;
      const vws = c.createWaveShaper(); vws.curve = driveCurve(1.7);
      const vlp = c.createBiquadFilter(); vlp.type = 'lowpass'; vlp.frequency.value = 4200;
      voiceBus.connect(vhp); vhp.connect(vws); vws.connect(vlp); vlp.connect(masterIn);
      NOISE = { white: makeNoiseBuffer(c, 3, 'white'), pink: makeNoiseBuffer(c, 3, 'pink'), brown: makeNoiseBuffer(c, 2, 'brown') };
      delay = c.createDelay(1); delay.delayTime.value = STEP * 2;
      const fb = c.createGain(); fb.gain.value = 0.28;
      const dlp = c.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2300;
      const wet = c.createGain(); wet.gain.value = 0.3;
      delay.connect(dlp); dlp.connect(fb); fb.connect(delay); dlp.connect(wet); wet.connect(musicBus);
      try {
        c.onstatechange = () => {
          try {
            if (c.state === 'running') { syncContinuous(); if (musicPlaying) applyMusicGain(0.06); }
          } catch (e) {}
        };
      } catch (e) {}
      setInterval(schedTick, 25);
      try { const p = c.resume(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) {}
    } catch (e) { ctx = null; return null; }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (!c) return false;
    let requested = false;
    try {
      if (c.state !== 'running') {
        const p = c.resume();
        requested = true;
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (e) {}
    try { syncContinuous(); } catch (e) {}
    if (c.state === 'running') return true;
    try {
      const ua = typeof navigator !== 'undefined' && navigator.userActivation;
      return !!(requested && ua && ua.isActive);
    } catch (e) { return false; }
  }

  function isRunning() { return !!ctx && ctx.state === 'running'; }

  function setMuted(b) {
    muted = !!b;
    if (!ctx || !masterGain) return;
    try {
      const n = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(n);
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, n, 0.015);
      applyMusicGain(0.05);
    } catch (e) {}
  }

  function setVolume(v) {
    volume = norm01(v, volume);
    if (!ctx || !masterGain || muted) return;
    try {
      const n = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(n);
      masterGain.gain.setTargetAtTime(volume, n, 0.02);
    } catch (e) {}
  }

  function startMusic(mode) {
    if (mode !== 'menu' && mode !== 'game' && mode !== 'film' && mode !== 'final') { stopMusic(); return; }
    if (musicPlaying && musicMode === mode) return;
    musicMode = mode; musicPlaying = true; musicStep = 0;
    intensity = MODE_CFG[mode].intensity;
    nextTime = 0;
    applyMusicGain(0.06);
    if (ctx && ctx.state !== 'running') {
      try { const p = ctx.resume(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) {}
    } else syncContinuous();
  }

  function stopMusic() {
    musicPlaying = false; musicMode = 'off'; musicStep = 0; nextTime = 0;
    applyMusicGain(0.045);
  }

  function setIntensity(v) { intensity = norm01(v, intensity); applyMusicGain(0.12); }

  function setHype(v) {
    hype = norm01(v, hype);
    if (!ctx) return;
    try { if (ctx.state === 'running') { ensureAmbient(); applyHype(); } } catch (e) {}
  }

  function setFire(level) {
    fireLevel = norm01(level, fireLevel);
    if (!ctx) return;
    try {
      if (ctx.state === 'running') {
        if (fireLevel > 0.001) ensureFire();
        applyFire();
      }
    } catch (e) {}
  }

  ensure();

  return {
    unlock, isRunning, setMuted, setVolume, getContext: () => ctx, getAnalyser: () => analyser,
    startMusic, stopMusic, setIntensity, setHype, setFire,
    uiMove: sfx(_uiMove), uiSelect: sfx(_uiSelect), uiBack: sfx(_uiBack), bounce: sfx(_bounce), rim: sfx(_rim),
    backboard: sfx(_backboard), swish: sfx(_swish), dunk: sfx(_dunk), jump: sfx(_jump), land: sfx(_land),
    pass: sfx(_pass), steal: sfx(_steal), shove: sfx(_shove), block: sfx(_block), shootRelease: sfx(_shootRelease),
    layup: sfx(_layup), buzzer: sfx(_buzzer), shotclockBuzzer: sfx(_shotclock), finalBuzzer: sfx(_finalBuzzer),
    tipWhistle: sfx(_tipWhistle), fireIgnite: sfx(_fireIgnite), crowdCheer: sfx(_cheer), crowdOoh: sfx(_ooh),
    crowdGroan: sfx(_groan), tick: sfx(_tick), countdownBeep: sfx(_countdown), callout: sfx(_callout), say: sfx(_say),
  };
}
