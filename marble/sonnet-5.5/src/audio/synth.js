// Sample synthesis: every timbre is computed here once, into an AudioBuffer, and then replayed.
// That keeps the live graph tiny (source + gain + panner per note), which matters on phones.

export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
const TONE_SR = 24000;

// p: [frequency ratio, amplitude, decay time constant in seconds at ~500 Hz]
const INSTRUMENTS = {
  marimba: { p: [[1, 1, 0.42], [2, 0.05, 0.2], [3.93, 0.24, 0.07], [9.2, 0.08, 0.022]], click: 0.2, dark: 0.22, max: 1.3 },
  xylo: { p: [[1, 1, 0.24], [3.0, 0.4, 0.09], [6.2, 0.17, 0.035], [9.8, 0.06, 0.018]], click: 0.34, dark: 0.45, max: 0.9 },
  kalimba: { p: [[1, 1, 0.55], [1.0035, 0.35, 0.5], [2, 0.1, 0.25], [5.43, 0.2, 0.07], [8.9, 0.05, 0.03]], click: 0.14, dark: 0.3, max: 1.5 },
  glock: { p: [[1, 1, 0.75], [2.756, 0.26, 0.28], [5.404, 0.1, 0.1], [8.93, 0.035, 0.05]], click: 0.1, dark: 0.7, max: 1.6 },
  celesta: { p: [[1, 1, 0.75], [2, 0.18, 0.4], [3, 0.06, 0.2], [4, 0.14, 0.12], [6.8, 0.03, 0.05]], click: 0.06, dark: 0.35, max: 1.7, attack: 0.004 },
  musicbox: { p: [[1, 1, 0.6], [1.0028, 0.45, 0.6], [3.01, 0.08, 0.2], [6.27, 0.17, 0.08], [11.3, 0.03, 0.03]], click: 0.16, dark: 0.6, max: 1.6 },
  toypiano: { p: [[1, 1, 0.36], [2.02, 0.14, 0.2], [3, 0.3, 0.13], [4.17, 0.15, 0.09], [6.8, 0.09, 0.035]], click: 0.28, dark: 0.35, max: 1.1 },
  bass: { p: [[1, 1, 0.42], [2, 0.5, 0.24], [3, 0.2, 0.13], [4, 0.07, 0.08]], click: 0.14, dark: 0.08, max: 1.1, attack: 0.008, k: 0.3 },
  water: { p: [[1, 1, 0.34], [2.01, 0.16, 0.16], [3.2, 0.05, 0.08]], attack: 0.006, glide: 0.9, max: 1.1, click: 0.04, dark: 0.2 },
  breeze: { p: [[1, 1, 0.55], [2, 0.16, 0.34], [3, 0.08, 0.2]], attack: 0.016, vib: 0.005, breath: 0.07, max: 1.3 },
  reed: { p: [[1, 1, 1.3], [2, 0.6, 1.1], [3, 0.42, 0.9], [4, 0.24, 0.7], [5, 0.14, 0.6], [6, 0.08, 0.5], [7, 0.04, 0.4]], attack: 0.026, vib: 0.004, max: 0.85, k: 0.15 },
};

function finish(data, sr, fadeFrac = 0.18) {
  let peak = 1e-9;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  const fade = Math.max(8, Math.floor(data.length * fadeFrac));
  for (let i = 0; i < data.length; i++) {
    let v = data[i] / peak;
    const left = data.length - i;
    if (left < fade) v *= left / fade;
    data[i] = v;
  }
  return data;
}

function toBuffer(ctx, data, sr) {
  const b = ctx.createBuffer(1, data.length, sr);
  b.getChannelData(0).set(data);
  return b;
}

// Add an exponentially decaying sine (fast recurrence, no Math.sin per sample).
function addMode(d, sr, f, amp, tau, start = 0, phase = 0) {
  if (f > sr * 0.45) return;
  const w = (TAU * f) / sr;
  const k = 2 * Math.cos(w);
  let y1 = Math.sin(phase - w), y2 = Math.sin(phase - 2 * w);
  let env = amp;
  const dec = Math.exp(-1 / (tau * sr));
  const i0 = Math.floor(start * sr);
  const n = Math.min(d.length, i0 + Math.ceil(tau * sr * 7));
  for (let i = i0; i < n; i++) {
    const y = k * y1 - y2;
    y2 = y1;
    y1 = y;
    d[i] += y * env;
    env *= dec;
  }
}

// Filtered noise burst. lp: one-pole low-pass coefficient (0..1], hp: high-pass coefficient (0 = none).
function addNoise(d, sr, rand, { amp, tau, attack = 0.0004, start = 0, lp = 1, hp = 0 }) {
  const i0 = Math.floor(start * sr);
  const n = Math.min(d.length, i0 + Math.ceil((attack + tau * 6) * sr));
  const na = Math.max(1, Math.floor(attack * sr));
  const dec = Math.exp(-1 / (tau * sr));
  let l = 0, h = 0, env = amp;
  for (let i = i0; i < n; i++) {
    const x = rand() * 2 - 1;
    l += lp * (x - l);
    h += hp * (l - h);
    const k = i - i0;
    d[i] += (hp ? l - h : l) * env * (k < na ? k / na : 1);
    if (k >= na) env *= dec;
  }
}

// Sine with an exponential pitch glide (drums, bubbles).
function addSweep(d, sr, f0, f1, glideTau, amp, tau, start = 0, attack = 0.001) {
  const i0 = Math.floor(start * sr);
  const n = Math.min(d.length, i0 + Math.ceil((attack + tau * 7) * sr));
  let ph = 0;
  for (let i = i0; i < n; i++) {
    const t = (i - i0) / sr;
    const f = f1 + (f0 - f1) * Math.exp(-t / glideTau);
    ph += (TAU * f) / sr;
    d[i] += Math.sin(ph) * amp * Math.min(1, t / attack) * Math.exp(-t / tau);
  }
}

function renderTone(name, midi) {
  const ins = INSTRUMENTS[name] || INSTRUMENTS.marimba;
  const sr = TONE_SR;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const scale = Math.min(2.2, Math.max(0.55, Math.pow(500 / f, ins.k ?? 0.45)));
  const len = Math.min(ins.max, Math.max(0.35, ins.p[0][2] * scale * 4.2));
  const d = new Float32Array(Math.floor(len * sr));
  const rand = rng(midi * 977 + name.length * 131);
  if (ins.glide || ins.vib) {
    for (const [ratio, amp, tau] of ins.p) {
      if (f * ratio > sr * 0.45) continue;
      let ph = 0;
      const dec = Math.exp(-1 / (tau * scale * sr));
      let env = amp;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        let fr = f * ratio;
        if (ins.glide) fr *= 1 - (1 - ins.glide) * Math.exp(-t / 0.018);
        if (ins.vib) fr *= 1 + ins.vib * Math.sin(TAU * 5.3 * t) * Math.min(1, t / 0.25);
        ph += (TAU * fr) / sr;
        d[i] += Math.sin(ph) * env;
        env *= dec;
      }
    }
  } else {
    for (const [ratio, amp, tau] of ins.p) addMode(d, sr, f * ratio, amp, tau * scale);
  }
  const na = Math.floor((ins.attack ?? 0.0015) * sr);
  for (let i = 0; i < na; i++) d[i] *= i / na;
  if (ins.click) addNoise(d, sr, rand, { amp: ins.click * 2.2 * Math.min(1, 0.45 + ins.dark), tau: 0.0035, lp: ins.dark });
  if (ins.breath) addNoise(d, sr, rand, { amp: ins.breath * 3, tau: 0.06, attack: 0.02, lp: 0.35, hp: 0.12 });
  return finish(d, sr);
}

function renderPerc(name, v, sr) {
  const rand = rng(name.length * 7919 + name.charCodeAt(0) * 31 + v * 1009 + 5);
  const j = () => 0.93 + rand() * 0.14;
  const make = (len) => new Float32Array(Math.floor(len * sr));
  let d;
  switch (name) {
    case 'knock': // marble on a wooden block: weight + body resonance + contact click
      d = make(0.26);
      addSweep(d, sr, 210 * j(), 98 * j(), 0.018, 0.9, 0.05);
      addMode(d, sr, 205 * j(), 0.35, 0.04);
      addMode(d, sr, 430 * j(), 0.6, 0.028);
      addMode(d, sr, 1090 * j(), 0.32, 0.012);
      addMode(d, sr, 2380 * j(), 0.15, 0.006);
      addNoise(d, sr, rand, { amp: 0.7, tau: 0.0022, lp: 0.55 });
      break;
    case 'wb':
      d = make(0.2);
      addMode(d, sr, 840 * j(), 1, 0.028);
      addMode(d, sr, 2130 * j(), 0.34, 0.011);
      addNoise(d, sr, rand, { amp: 0.5, tau: 0.0018, lp: 0.6 });
      break;
    case 'tick':
      d = make(0.06);
      addMode(d, sr, 2650 * j(), 0.55, 0.007);
      addMode(d, sr, 4300 * j(), 0.25, 0.004);
      addNoise(d, sr, rand, { amp: 0.8, tau: 0.0012, hp: 0.3 });
      break;
    case 'tock':
      d = make(0.09);
      addMode(d, sr, 1480 * j(), 0.8, 0.011);
      addMode(d, sr, 2900 * j(), 0.25, 0.006);
      addNoise(d, sr, rand, { amp: 0.5, tau: 0.0015, lp: 0.7 });
      break;
    case 'shaker':
      d = make(0.14);
      addNoise(d, sr, rand, { amp: 1, tau: 0.024, attack: 0.014, lp: 0.85, hp: 0.5 });
      break;
    case 'brush':
      d = make(0.32);
      addNoise(d, sr, rand, { amp: 1, tau: 0.065, attack: 0.022, lp: 0.55, hp: 0.14 });
      break;
    case 'snare':
      d = make(0.24);
      addNoise(d, sr, rand, { amp: 0.9, tau: 0.045, lp: 0.7, hp: 0.18 });
      addMode(d, sr, 196 * j(), 0.55, 0.045);
      addMode(d, sr, 335 * j(), 0.3, 0.03);
      break;
    case 'kick':
      d = make(0.4);
      addSweep(d, sr, 128, 55, 0.03, 1, 0.095, 0, 0.003);
      addNoise(d, sr, rand, { amp: 0.25, tau: 0.004, lp: 0.12 });
      break;
    case 'tom':
      d = make(0.55);
      addSweep(d, sr, 196, 146, 0.04, 1, 0.14, 0, 0.002);
      addMode(d, sr, 322, 0.25, 0.07);
      addNoise(d, sr, rand, { amp: 0.45, tau: 0.01, lp: 0.3 });
      break;
    case 'sleigh':
      d = make(0.3);
      for (let k = 0; k < 3; k++) {
        const at = k * (0.019 + rand() * 0.012);
        for (const f of [2350, 3180, 4020, 5230, 6410]) addMode(d, sr, f * j(), 0.22 / (k + 1), 0.035, at, rand() * TAU);
        addNoise(d, sr, rand, { amp: 0.25 / (k + 1), tau: 0.012, start: at, hp: 0.55 });
      }
      break;
    case 'chug':
      d = make(0.2);
      addNoise(d, sr, rand, { amp: 1, tau: 0.033, attack: 0.008, lp: 0.2, hp: 0.04 });
      addSweep(d, sr, 150, 110, 0.02, 0.12, 0.025);
      break;
    case 'bubble':
      d = make(0.2);
      addSweep(d, sr, 820 * j(), 330 * j(), -1e9, 0, 0.01); // silent: keeps the random stream per variant
      {
        const f0 = 300 + v * 110;
        let ph = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / sr;
          ph += (TAU * f0 * (1 + 1.6 * Math.min(1, t / 0.085))) / sr;
          d[i] = Math.sin(ph) * Math.min(1, t / 0.006) * Math.exp(-t / 0.045);
        }
      }
      break;
    case 'chirp': {
      d = make(0.42);
      let at = 0.005;
      const n = 2 + (v % 3);
      for (let k = 0; k < n; k++) {
        const len = 0.035 + rand() * 0.035;
        const f0 = 2600 + rand() * 1700, f1 = f0 * (rand() > 0.4 ? 1.35 : 0.78);
        let ph = 0;
        const i0 = Math.floor(at * sr), m = Math.floor(len * sr);
        for (let i = 0; i < m && i0 + i < d.length; i++) {
          const u = i / m;
          ph += (TAU * (f0 + (f1 - f0) * u)) / sr;
          d[i0 + i] += Math.sin(ph) * Math.sin(Math.PI * u) ** 2;
        }
        at += len + 0.02 + rand() * 0.04;
      }
      break;
    }
    case 'crack': // splintering wood
      d = make(0.6);
      for (let k = 0; k < 16; k++) {
        const at = k < 3 ? k * 0.011 : 0.03 + rand() * rand() * 0.34;
        addNoise(d, sr, rand, { amp: k < 3 ? 1 : 0.25 + rand() * 0.4, tau: 0.002 + rand() * 0.005, start: at, lp: 0.45 + rand() * 0.4, hp: 0.08 });
        addMode(d, sr, 500 + rand() * 1900, 0.2 + rand() * 0.2, 0.008 + rand() * 0.012, at);
      }
      addSweep(d, sr, 190, 90, 0.02, 0.5, 0.06);
      break;
    case 'tink': // brass bead
      d = make(0.45);
      addMode(d, sr, 3135, 1, 0.075);
      addMode(d, sr, 4720, 0.5, 0.05);
      addMode(d, sr, 7310, 0.2, 0.03);
      addNoise(d, sr, rand, { amp: 0.5, tau: 0.001, hp: 0.4 });
      break;
    case 'click':
    default:
      d = make(0.03);
      addMode(d, sr, 1900 * j(), 0.5, 0.004);
      addNoise(d, sr, rand, { amp: 0.8, tau: 0.001, lp: 0.7 });
  }
  return finish(d, sr, 0.12);
}

export function createBank(ctx) {
  const tones = new Map();
  const percs = new Map();
  const queue = [];
  let head = 0;
  const sr = ctx.sampleRate;

  function baseOf(midi) {
    return 60 + Math.round((midi - 60) / 3) * 3; // one buffer per minor third, repitched at most 1 semitone
  }
  function tone(name, midi) {
    const base = baseOf(midi);
    const key = name + base;
    let b = tones.get(key);
    if (!b) {
      b = toBuffer(ctx, renderTone(name, base), TONE_SR);
      tones.set(key, b);
    }
    return { buffer: b, rate: Math.pow(2, (midi - base) / 12) };
  }
  function perc(name, v = 0) {
    const key = name + v;
    let b = percs.get(key);
    if (!b) {
      b = toBuffer(ctx, renderPerc(name, v, sr), sr);
      percs.set(key, b);
    }
    return b;
  }
  // Background synthesis queue, so that nothing has to be computed in the middle of a bounce.
  const queued = new Set();
  function want(name, x, isPerc) {
    const key = isPerc ? name + x : name + baseOf(x);
    if (queued.has(key) || tones.has(key) || percs.has(key)) return;
    queued.add(key);
    queue.push([name, x, isPerc]);
  }
  // Do queued work for up to `ms` milliseconds (always at least one item). Returns true while work remains.
  function work(ms = 3) {
    const t0 = performance.now();
    while (head < queue.length) {
      const [name, x, isPerc] = queue[head++];
      if (isPerc) perc(name, x);
      else tone(name, x);
      if (performance.now() - t0 >= ms) break;
    }
    return head < queue.length;
  }

  let noiseBuf = null;
  function noise() {
    if (!noiseBuf) {
      const d = new Float32Array(Math.floor(sr * 2));
      const rand = rng(424242);
      for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
      noiseBuf = toBuffer(ctx, d, sr);
    }
    return noiseBuf;
  }

  return { tone, perc, want, work, noise, size: () => tones.size + percs.size };
}

// A small warm room: a few early reflections then a tail that darkens as it decays.
export function impulseResponse(ctx) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 1.25);
  const ir = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    const rand = rng(1234 + ch * 99);
    const pre = Math.floor(sr * 0.012);
    let l = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sr;
      const lp = 0.55 * Math.exp(-t / 0.5) + 0.08;
      l += lp * (rand() * 2 - 1 - l);
      d[i] = l * Math.exp(-t / 0.27) * Math.min(1, t / 0.006);
    }
    for (const [ms, a] of [[13, 0.5], [21, 0.38], [31, 0.3], [43, 0.24]]) {
      const i = Math.floor((sr * (ms + ch * 2.7)) / 1000);
      d[i] += a * (rand() > 0.5 ? 1 : -1);
    }
    let e = 0;
    for (let i = 0; i < len; i++) e += d[i] * d[i];
    const k = 1 / Math.sqrt(e);
    const fade = Math.floor(sr * 0.2);
    for (let i = 0; i < len; i++) d[i] *= k * Math.min(1, (len - i) / fade);
  }
  return ir;
}
