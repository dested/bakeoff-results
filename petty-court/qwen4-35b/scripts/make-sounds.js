'use strict';

const fs = require('fs');
const path = require('path');

const SR = 22050;
const OUT_DIR = path.join(__dirname, '..', 'assets', 'sounds');

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFrom(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function sine(freq, t) {
  return Math.sin(2 * Math.PI * freq * t);
}

function env(t, attack, decay) {
  if (t <= 0) return 0;
  if (attack > 0 && t < attack) return t / attack;
  return Math.exp(-(t - (attack > 0 ? attack : 0)) / decay);
}

function makeLowpass(fc) {
  const k = 1 - Math.exp((-2 * Math.PI * fc) / SR);
  let y = 0;
  return function (x) {
    y += k * (x - y);
    return y;
  };
}

function makeSVF(fc, q, mode) {
  const fcFn = typeof fc === 'function' ? fc : null;
  let low = 0;
  let band = 0;
  return function (x, t) {
    const c = fcFn ? fcFn(t) : fc;
    const f = 2 * Math.sin((Math.PI * Math.min(c, SR * 0.45)) / SR);
    const v3 = x - low - band / q;
    band += f * v3;
    low += f * band;
    if (mode === 'bp') return band;
    if (mode === 'hp') return v3 - band;
    return low;
  };
}

function encodeWav(samples) {
  const n = samples.length;
  const dataBytes = n * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), o);
    o += 2;
  }
  return buf;
}

function render(name, ms, make, opts) {
  const n = Math.max(1, Math.round((ms / 1000) * SR));
  const buf = new Float32Array(n);
  const rnd = mulberry32(seedFrom(name));
  const sample = make(rnd);
  for (let i = 0; i < n; i++) {
    const v = sample(i / SR, i);
    buf[i] = Number.isFinite(v) ? v : 0;
  }
  const fi = Math.max(1, Math.round(0.003 * SR));
  const fo = Math.max(1, Math.round(((opts.fadeOutMs == null ? 12 : opts.fadeOutMs) / 1000) * SR));
  for (let i = 0; i < fi && i < n; i++) buf[i] *= i / fi;
  for (let i = 0; i < fo && i < n; i++) buf[n - 1 - i] *= i / fo;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(buf[i]);
    if (a > peak) peak = a;
  }
  if (peak > 1e-9) {
    const s = (opts.target == null ? 0.8 : opts.target) / peak;
    for (let i = 0; i < n; i++) buf[i] *= s;
  }
  const file = path.join(OUT_DIR, name + '.wav');
  fs.writeFileSync(file, encodeWav(buf));
  return { file, bytes: fs.statSync(file).size, ms };
}

const SOUNDS = [
  {
    name: 'tap',
    ms: 70,
    target: 0.8,
    fadeOutMs: 8,
    make: (rnd) => {
      const lp = makeLowpass(3200);
      const noise = () => rnd() * 2 - 1;
      return (t) => {
        const burst = lp(noise()) * env(t, 0.0005, 0.006) * 0.75;
        const blip = sine(900, t) * env(t, 0.0005, 0.016) * 0.85;
        return burst + blip;
      };
    },
  },
  {
    name: 'type',
    ms: 45,
    target: 0.7,
    fadeOutMs: 5,
    make: (rnd) => {
      const hp = makeSVF(2400, 0.7, 'hp');
      const noise = () => rnd() * 2 - 1;
      return (t) => {
        const click = sine(2200, t) * env(t, 0.0004, 0.007) * 0.9;
        const tick = hp(noise()) * env(t, 0.0003, 0.003) * 0.5;
        return click + tick;
      };
    },
  },
  {
    name: 'vote',
    ms: 260,
    target: 0.75,
    fadeOutMs: 40,
    make: () => {
      return (t) => {
        let v = sine(330, t) * env(t, 0.001, 0.028) * 0.55;
        const t1 = t - 0.06;
        if (t1 >= 0) v += sine(520, t1) * env(t1, 0.002, 0.065) * 0.8;
        const t2 = t - 0.15;
        if (t2 >= 0) v += sine(780, t2) * env(t2, 0.002, 0.085) * 0.85;
        return v;
      };
    },
  },
  {
    name: 'stamp',
    ms: 320,
    target: 0.8,
    fadeOutMs: 30,
    make: (rnd) => {
      const lp = makeLowpass(2600);
      const hp = makeSVF(3500, 0.7, 'hp');
      const noise = () => rnd() * 2 - 1;
      return (t) => {
        const thud = sine(110, t) * env(t, 0.001, 0.055) * 0.95;
        const slap = lp(noise()) * env(t, 0.0005, 0.04) * 0.5;
        const ts = t - 0.03;
        let scritch = 0;
        if (ts >= 0 && ts < 0.06) scritch = hp(noise()) * env(ts, 0.002, 0.022) * 0.14;
        return thud + slap + scritch;
      };
    },
  },
  {
    name: 'gavel',
    ms: 1100,
    target: 0.85,
    fadeOutMs: 40,
    make: (rnd) => {
      const bp = makeSVF(2000, 1.6, 'bp');
      const noise = () => rnd() * 2 - 1;
      const knocks = [0, 0.33, 0.66];
      return (t) => {
        const nz = bp(noise(), t);
        let v = 0;
        for (const t0 of knocks) {
          const dt = t - t0;
          if (dt < 0) continue;
          v += sine(180, dt) * env(dt, 0.001, 0.12) * 0.9;
          v += nz * env(dt, 0.0003, 0.015) * 0.5;
        }
        return v;
      };
    },
  },
  {
    name: 'drumroll',
    ms: 2600,
    target: 0.75,
    fadeOutMs: 20,
    make: (rnd) => {
      const bp = makeSVF(1800, 1.2, 'bp');
      const noise = () => rnd() * 2 - 1;
      const dur = 2.6;
      return (t) => {
        const ramp = 0.05 + (0.5 - 0.05) * Math.min(1, t / dur);
        const pulse = Math.pow(0.5 * (1 + sine(28, t)), 2);
        const amp = ramp * (0.45 + 0.55 * pulse);
        return bp(noise(), t) * amp;
      };
    },
  },
  {
    name: 'sting',
    ms: 2000,
    target: 0.8,
    fadeOutMs: 60,
    make: () => {
      const saw = (f, t) => {
        let s = 0;
        for (let h = 1; h <= 8; h++) s += sine(f * h, t) / h;
        return s;
      };
      const chord = [
        [110, 0.5],
        [164.81, 0.42],
        [220, 0.36],
        [261.63, 0.3],
      ];
      return (t) => {
        let v = 0;
        for (const [f, a] of chord) v += saw(f, t) * a;
        v *= env(t, 0.03, 0.55);
        v += sine(55, t) * env(t, 0.008, 0.35) * 0.75;
        v += sine(2093, t) * (0.55 + 0.45 * sine(6, t)) * env(t, 0.25, 0.7) * 0.12;
        return v;
      };
    },
  },
  {
    name: 'buzzer',
    ms: 500,
    target: 0.75,
    fadeOutMs: 25,
    make: () => {
      const lp = makeLowpass(5000);
      return (t) => {
        const sq = (f) => (sine(f, t) >= 0 ? 1 : -1);
        let hold = 1;
        if (t > 0.36) hold = Math.exp(-(t - 0.36) / 0.045);
        const wobble = 0.85 + 0.15 * sine(7, t);
        return lp((sq(110) + sq(113)) * 0.5 * wobble * hold);
      };
    },
  },
  {
    name: 'ding',
    ms: 900,
    target: 0.75,
    fadeOutMs: 60,
    make: (rnd) => {
      const noise = () => rnd() * 2 - 1;
      return (t) => {
        const strike = noise() * env(t, 0.0002, 0.002) * 0.3;
        const p1 = sine(1320, t) * env(t, 0.001, 0.5) * 0.6;
        const p2 = sine(1980, t) * env(t, 0.001, 0.28) * 0.3;
        const p3 = sine(2640, t) * env(t, 0.001, 0.14) * 0.16;
        return strike + p1 + p2 + p3;
      };
    },
  },
  {
    name: 'murmur',
    ms: 1400,
    target: 0.18,
    fadeOutMs: 120,
    make: (rnd) => {
      const lp = makeLowpass(700);
      const f1 = 2 + rnd() * 2;
      const f2 = 2 + rnd() * 2;
      const p1 = rnd() * Math.PI * 2;
      const p2 = rnd() * Math.PI * 2;
      let brown = 0;
      return (t) => {
        brown = brown * 0.995 + (rnd() * 2 - 1) * 0.05;
        const lfo =
          0.65 +
          0.2 * Math.sin(2 * Math.PI * f1 * t + p1) +
          0.15 * Math.sin(2 * Math.PI * f2 * t + p2);
        return lp(brown) * Math.max(0.15, lfo);
      };
    },
  },
  {
    name: 'gasp',
    ms: 900,
    target: 0.6,
    fadeOutMs: 60,
    make: (rnd) => {
      const bp = makeSVF((tt) => 400 + 1200 * Math.min(1, tt / 0.5), 2.5, 'bp');
      const noise = () => rnd() * 2 - 1;
      return (t) => bp(noise(), t) * env(t, 0.35, 0.22);
    },
  },
  {
    name: 'cheer',
    ms: 1600,
    target: 0.55,
    fadeOutMs: 80,
    make: (rnd) => {
      const bp = makeSVF(2200, 0.9, 'bp');
      const noise = () => rnd() * 2 - 1;
      const claps = [];
      for (let i = 0; i < 30; i++) {
        claps.push({
          t0: 0.04 + rnd() * 1.42,
          dur: 0.008 + rnd() * 0.014,
          amp: 0.35 + rnd() * 0.65,
        });
      }
      claps.sort((a, b) => a.t0 - b.t0);
      let phase = 0;
      return (t) => {
        const nz = noise();
        let v = 0;
        for (const c of claps) {
          const dt = t - c.t0;
          if (dt >= 0 && dt < c.dur) v += nz * env(dt, 0.001, c.dur / 3) * c.amp;
        }
        v = bp(v, t);
        const f = 300 + 400 * Math.min(1, t / 0.35);
        phase += (2 * Math.PI * f) / SR;
        const woop = Math.sin(phase) * env(t, 0.06, 0.16) * 0.4;
        return v + woop;
      };
    },
  },
  {
    name: 'whoosh',
    ms: 400,
    target: 0.7,
    fadeOutMs: 30,
    make: (rnd) => {
      const bp = makeSVF((tt) => {
        const half = 0.2;
        if (tt < half) return 200 + 2800 * (tt / half);
        return 3000 - 2700 * Math.min(1, (tt - half) / half);
      }, 1.4, 'bp');
      const noise = () => rnd() * 2 - 1;
      return (t) => {
        const x = Math.min(1, Math.max(0, t / 0.4));
        const amp = Math.pow(Math.sin(Math.PI * x), 1.3);
        return bp(noise(), t) * amp;
      };
    },
  },
  {
    name: 'served',
    ms: 1300,
    target: 0.75,
    fadeOutMs: 80,
    make: () => {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      return (t) => {
        let v = 0;
        for (let i = 0; i < notes.length; i++) {
          const dt = t - i * 0.06;
          if (dt >= 0 && dt < 0.18) {
            const rel = Math.min(1, (0.18 - dt) / 0.02);
            v += sine(notes[i], dt) * env(dt, 0.004, 0.06) * rel * 0.7;
          }
        }
        const tb = t - 0.9;
        if (tb >= 0) {
          v += (sine(1046.5, tb) * 0.5 + sine(2093, tb) * 0.16) * env(tb, 0.003, 0.26) * 0.65;
        }
        return v;
      };
    },
  },
  {
    name: 'appeal',
    ms: 700,
    target: 0.6,
    fadeOutMs: 50,
    make: (rnd) => {
      const hp = makeSVF(3000, 0.7, 'hp');
      const noise = () => rnd() * 2 - 1;
      let phase = 0;
      return (t) => {
        const f = 440 - 50 * Math.min(1, t / 0.7);
        const vib = 6 * Math.sin(2 * Math.PI * 5.5 * t);
        phase += (2 * Math.PI * (f + vib)) / SR;
        const main = Math.sin(phase) * env(t, 0.02, 0.3) * 0.85;
        const rustle = t < 0.06 ? hp(noise()) * env(t, 0.002, 0.028) * 0.16 : 0;
        return main + rustle;
      };
    },
  },
];

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const results = [];
  for (const s of SOUNDS) {
    results.push(render(s.name, s.ms, s.make, s));
  }
  for (const r of results) {
    console.log(`${path.basename(r.file)}  ${r.bytes} bytes  (${r.ms} ms)`);
  }
  console.log(`Wrote ${results.length} files to ${OUT_DIR}`);
}

main();