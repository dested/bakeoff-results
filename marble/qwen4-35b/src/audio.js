import { makeRng, hashSeed } from './core.js';

const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const ROOT = 110; // A2

function hz(semi) { return ROOT * Math.pow(2, semi / 12); }

export function createAudio(seed) {
  let ctx = null;
  let master = null;
  let wet = null;
  let comp = null;
  let noiseBuf = null;
  let padGain = null;
  let padOsc = [];
  let ready = false;
  let muted = false;
  let rnd = makeRng(hashSeed(seed) ^ 0x77aa13);
  let pattern = [];
  let bar = 0;

  function buildPattern() {
    pattern = [];
    for (let i = 0; i < 16; i++) {
      if (rnd.next() < 0.24) { pattern.push(-1); continue; }
      pattern.push(Math.floor(rnd.next() * 6));
    }
  }
  buildPattern();

  function makeNoise() {
    const n = ctx.sampleRate * 1.2;
    const b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function makeIR() {
    const len = Math.floor(ctx.sampleRate * 2.1);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (i < 200 ? i / 200 : 1);
      }
    }
    return b;
  }

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return null; }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 22;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    comp.connect(master);
    master.connect(ctx.destination);

    wet = ctx.createGain();
    wet.gain.value = 0.3;
    const conv = ctx.createConvolver();
    conv.buffer = makeIR();
    wet.connect(conv);
    conv.connect(comp);

    noiseBuf = makeNoise();
    ready = true;
    startPad();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function startPad() {
    if (!ctx || padGain) return;
    padGain = ctx.createGain();
    padGain.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 620;
    lp.Q.value = 0.6;
    padGain.connect(lp);
    lp.connect(comp);
    lp.connect(wet);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lg = ctx.createGain();
    lg.gain.value = 240;
    lfo.connect(lg);
    lg.connect(lp.frequency);
    lfo.start();
    for (const s of [0, 7, 12, 19]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz(s) * 0.5;
      o.detune.value = (Math.random() * 14 - 7);
      const g = ctx.createGain();
      g.gain.value = 0.055;
      o.connect(g);
      g.connect(padGain);
      o.start();
      padOsc.push(o);
    }
    padGain.gain.setTargetAtTime(0.5, ctx.currentTime, 2.5);
  }

  function env(node, t, a, d, peak) {
    const g = node.gain;
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function tone(type, f0, f1, t, a, d, peak, dest, detune) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d);
    if (detune) o.detune.value = detune;
    const g = ctx.createGain();
    env(g, t, a, d, peak);
    o.connect(g);
    g.connect(dest || comp);
    o.start(t);
    o.stop(t + a + d + 0.05);
    return o;
  }

  function noise(t, dur, peak, type, f, q, dest) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = type;
    bp.frequency.value = f;
    bp.Q.value = q;
    const g = ctx.createGain();
    env(g, t, 0.004, dur, peak);
    s.connect(bp);
    bp.connect(g);
    g.connect(dest || comp);
    s.start(t);
    s.stop(t + dur + 0.06);
  }

  const api = {
    get ready() { return ready; },
    get state() { return ctx ? ctx.state : 'none'; },
    ensure,
    setMuted(m) {
      muted = m;
      if (master) master.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.05);
    },
    reseed(s) { rnd = makeRng(hashSeed(s) ^ 0x77aa13); buildPattern(); bar = 0; },

    bounce(power, beat) {
      if (!ready) return;
      const t = ctx.currentTime + 0.001;
      const p = Math.max(0.4, Math.min(1.5, power));
      tone('sine', 190 * (0.9 + p * 0.2), 52, t, 0.004, 0.16, 0.5 * p, comp);
      tone('triangle', 420, 300, t, 0.002, 0.07, 0.1 * p, comp);
      noise(t, 0.055, 0.16 * p, 'bandpass', 1500 + p * 700, 1.1, comp);
      noise(t, 0.03, 0.1 * p, 'highpass', 4200, 0.7, wet);

      // music lands on the bounce
      const step = beat % 16;
      const deg = pattern[step];
      if (deg >= 0) {
        const oct = (beat % 32) < 16 ? 12 : 24;
        const f = hz(SCALE[deg % SCALE.length] + oct);
        tone('triangle', f, f, t, 0.006, 0.42, 0.1, wet);
        tone('sine', f * 2, f * 2, t, 0.004, 0.16, 0.035, wet);
      }
      if (step % 4 === 0) {
        const b = hz(SCALE[(beat >> 2) % 3] - 12);
        tone('sine', b, b * 0.995, t, 0.01, 0.5, 0.24, comp);
      }
      if (step === 0) {
        bar++;
        if (bar % 4 === 0) {
          const f = hz(SCALE[(bar >> 2) % 4] + 12);
          tone('sine', f, f, t, 0.4, 1.6, 0.05, wet);
          tone('sine', f * 1.5, f * 1.5, t, 0.5, 1.4, 0.03, wet);
        }
      }
    },

    bead(n) {
      if (!ready) return;
      const t = ctx.currentTime + 0.001;
      const deg = SCALE[(n * 2) % SCALE.length] + 24;
      const f = hz(deg);
      tone('sine', f, f, t, 0.003, 0.3, 0.16, wet);
      tone('sine', f * 2.01, f * 2.01, t, 0.002, 0.14, 0.06, wet);
      tone('triangle', f * 0.5, f * 0.5, t, 0.004, 0.2, 0.05, comp);
    },

    edge() {
      if (!ready) return;
      const t = ctx.currentTime + 0.001;
      noise(t, 0.09, 0.12, 'bandpass', 2600, 2.2, wet);
      tone('sine', 880, 1320, t, 0.004, 0.12, 0.06, wet);
    },

    near() {
      if (!ready) return;
      const t = ctx.currentTime + 0.001;
      noise(t, 0.2, 0.1, 'bandpass', 900, 0.8, wet);
      tone('sine', 1400, 500, t, 0.01, 0.18, 0.05, wet);
    },

    scrape(power) {
      if (!ready) return;
      const t = ctx.currentTime + 0.001;
      noise(t, 0.16, 0.14 * power, 'bandpass', 700, 0.7, comp);
      tone('sawtooth', 120, 70, t, 0.005, 0.14, 0.09 * power, comp);
    },

    death(reason) {
      if (!ready) return;
      const t = ctx.currentTime + 0.001;
      tone('sine', 150, 38, t, 0.01, 0.85, 0.4, comp);
      noise(t, 0.7, 0.24, 'lowpass', 900, 0.6, comp);
      noise(t + 0.03, 0.5, 0.14, 'bandpass', 2200, 1.4, wet);
      const f = hz(SCALE[2]);
      tone('triangle', f, f * 0.5, t + 0.05, 0.02, 0.7, 0.09, wet);
      if (padGain) padGain.gain.setTargetAtTime(0.12, t, 0.2);
    },

    revive() {
      if (!ready || !padGain) return;
      padGain.gain.setTargetAtTime(0.5, ctx.currentTime, 0.6);
    },
  };
  return api;
}