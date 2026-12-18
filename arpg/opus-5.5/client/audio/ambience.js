// Looped ambient beds: a few persistent noise/tone layers whose filter and level wander slowly,
// plus sparse random events (bells, crows, frogs, drips...). Works on any BaseAudioContext.
import { noiseBuffer, rand, pick, mtof } from './dsp.js';
import { tone, noise, fm, kRate } from './synth.js';
import { SFX, bell, bloop } from './sfx.js';
import { AMB_LEVELS } from './levels.js';

const ev = (every, fn) => ({ every, fn });

export const BEDS = {
  town: {
    layers: [
      { color: 'brown', flt: 'lowpass', ff: 380, vol: 0.45, w: { vol: [0.28, 0.55], ff: [280, 520], every: [0.3, 0.9] } },
      { color: 'crackle', flt: 'highpass', ff: 1500, vol: 0.3, rate: 0.93, w: { vol: [0.12, 0.4], every: [0.4, 1.2] } },
      { color: 'crackle', flt: 'bandpass', ff: 3000, Q: 0.7, vol: 0.2, rate: 1.21, w: { vol: [0.08, 0.3], every: [0.4, 1.2] } },
      { color: 'pink', flt: 'bandpass', ff: 450, Q: 0.9, vol: 0.1, wet: 0.4, pan: -0.3, w: { ff: [250, 900], vol: [0.03, 0.16], every: [2, 5] } },
    ],
    events: [
      ev([14, 32], (b, t) => {
        const n = pick([1, 2, 3]);
        const m = pick([57, 62, 50]);
        for (let k = 0; k < n; k++) bell(b.v(t + k * 2.3, 0.5, 1, 'far'), { f: mtof(m), d: 4.5, vol: 0.12, wet: 1.2, ratio: 3.5, index: 1.8 });
      }),
      ev([1.2, 3.5], (b, t) => {
        const v = b.v(t, 1);
        const k = 1 + ((Math.random() * 3) | 0);
        for (let j = 0; j < k; j++) noise(v, { t: j * rand(0.03, 0.09), flt: 'bandpass', ff: rand(1500, 4500), Q: 1, a: 0.0005, d: rand(0.01, 0.03), vol: rand(0.15, 0.4), pan: rand(-0.2, 0.2) });
      }),
    ],
  },
  fields: {
    layers: [
      { color: 'pink', flt: 'bandpass', ff: 380, Q: 1.2, vol: 0.35, wet: 0.3, w: { ff: [220, 650], vol: [0.15, 0.5], every: [1.5, 4] } },
      { color: 'white', flt: 'bandpass', ff: 1100, Q: 6, vol: 0.06, wet: 0.5, pan: 0.3, w: { ff: [600, 1800], vol: [0.0, 0.1], every: [1.5, 3.5] } },
      { color: 'brown', flt: 'lowpass', ff: 140, vol: 0.25 },
    ],
    events: [
      ev([6, 16], (b, t) => SFX.crow_caw(b.v(t, rand(0.12, 0.3), rand(0.85, 1.1), 'far', rand(-0.8, 0.8)))),
      ev([3, 7], (b, t) => noise(b.v(t, 1), { flt: 'bandpass', ff: 3500, Q: 1, a: rand(0.1, 0.3), d: rand(0.3, 0.7), vol: 0.06, pan: rand(-0.8, 0.8) })),
    ],
  },
  mire: {
    layers: [
      { color: 'brown', flt: 'lowpass', ff: 300, vol: 0.3, w: { vol: [0.2, 0.4], ff: [200, 400], every: [1, 3] } },
      { color: 'white', flt: 'bandpass', ff: 4200, Q: 12, vol: 0.03, pan: 0.4, w: { vol: [0.0, 0.05], every: [2, 6] } },
      { color: 'pink', flt: 'bandpass', ff: 900, Q: 0.7, vol: 0.05, wet: 0.4 },
    ],
    events: [
      ev([0.7, 2.5], (b, t) => {
        const v = b.v(t, 1, rand(0.85, 1.2), null, rand(-0.8, 0.8));
        const n = 1 + ((Math.random() * 3) | 0);
        const f = rand(90, 160), r = rand(18, 30);
        for (let k = 0; k < n; k++) {
          tone(v, { t: k * rand(0.28, 0.4), type: 'sawtooth', f, f2: f * 0.92, flt: 'bandpass', ff: 520, Q: 3, trem: [r, 1], a: 0.02, h: 0.12, d: 0.12, vol: 0.16, wet: 0.2 });
        }
      }),
      ev([0.4, 1.6], (b, t) => {
        const v = b.v(t, 1, 1, null, rand(-0.8, 0.8));
        const f = rand(1200, 2600);
        tone(v, { f, f2: f * 1.6, glide: 0.03, a: 0.002, d: 0.1, vol: 0.06, wet: 0.9 });
      }),
      ev([3, 8], (b, t) => {
        const v = b.v(t, 1, 1, null, rand(-0.6, 0.6));
        const n = 4 + ((Math.random() * 5) | 0);
        let tt = 0;
        for (let k = 0; k < n; k++) { tt += rand(0.04, 0.13); bloop(v, tt, rand(150, 450), 0.08); }
        noise(v, { color: 'brown', flt: 'lowpass', ff: 400, a: 0.05, d: 0.5, vol: 0.12 });
      }),
    ],
  },
  vaults: {
    layers: [
      { color: 'brown', flt: 'lowpass', ff: 90, vol: 0.7, w: { vol: [0.5, 0.8], every: [1, 3] } },
      { osc: 'sine', f: 38, vol: 0.15, w: { vol: [0.05, 0.2], every: [1, 3] } },
      { color: 'brown', flt: 'bandpass', ff: 220, Q: 1, vol: 0.18, w: { vol: [0.08, 0.25], ff: [150, 320], every: [1, 3] } },
      { color: 'white', flt: 'highpass', ff: 4500, vol: 0.04, pan: -0.4, w: { vol: [0, 0.07], every: [1, 4] } },
    ],
    events: [
      ev([1.5, 4], (b, t) => {
        const v = b.v(t, 1, 1, null, rand(-0.7, 0.7));
        const f = rand(60, 140);
        tone(v, { f, f2: f * 2.5, glide: 0.06, a: 0.004, d: 0.12, vol: 0.25 });
        noise(v, { color: 'crackle', flt: 'lowpass', ff: 2000, a: 0.005, d: 0.35, vol: 0.25 });
      }),
      ev([6, 15], (b, t) => noise(b.v(t, 1), { flt: 'highpass', ff: 3000, ff2: 5000, a: 0.3, h: rand(0.5, 1.5), d: 0.8, vol: 0.09, pan: rand(-0.8, 0.8), wet: 0.3 })),
      ev([9, 20], (b, t) => {
        const v = b.v(t, 1, 1, 'far', rand(-0.7, 0.7));
        for (let k = 0; k < 3; k++) fm(v, { t: k * rand(0.08, 0.16), f: rand(900, 1400), ratio: 1.47, index: 1.5, d: 0.4, vol: 0.035, wet: 0.8 });
      }),
      ev([15, 30], (b, t) => tone(b.v(t, 1), { type: 'sawtooth', f: 40, f2: 34, flt: 'lowpass', ff: 120, a: 1, h: 1, d: 2, vol: 0.12 })),
    ],
  },
  cathedral: {
    layers: [
      { color: 'pink', flt: 'bandpass', ff: 320, Q: 0.7, vol: 0.28, wet: 0.7, w: { ff: [180, 650], vol: [0.12, 0.38], every: [2, 5] } },
      { color: 'brown', flt: 'lowpass', ff: 110, vol: 0.3 },
      { color: 'white', flt: 'bandpass', ff: 1600, Q: 10, vol: 0.02, wet: 0.8, w: { ff: [1100, 2400], vol: [0, 0.04], every: [2, 5] } },
    ],
    events: [
      ev([2, 6], (b, t) => SFX.moth_flutter(b.v(t, rand(0.15, 0.4), rand(0.9, 1.2), 'far', rand(-0.8, 0.8)))),
      ev([6, 14], (b, t) => noise(b.v(t, 1), { color: 'crackle', flt: 'lowpass', ff: 3000, a: 0.3, d: 1, vol: 0.12, wet: 0.6, pan: rand(-0.6, 0.6) })),
      ev([10, 22], (b, t) => tone(b.v(t, 1, 1, null, rand(-0.6, 0.6)), { type: 'sawtooth', f: 70, f2: 60, flt: 'bandpass', ff: 400, Q: 8, trem: [rand(12, 20), 0.9], a: 0.2, h: 0.3, d: 0.4, vol: 0.08, wet: 0.7 })),
      ev([3, 9], (b, t) => {
        const f = rand(700, 1100);
        tone(b.v(t, 1, 1, null, rand(-0.6, 0.6)), { f, f2: f * 1.5, glide: 0.03, a: 0.002, d: 0.2, vol: 0.05, wet: 1 });
      }),
    ],
  },
};

export const BED_NAMES = Object.keys(BEDS);

const lerpExp = (a, b) => (a > 0 && b > 0 ? a * Math.pow(b / a, Math.random()) : rand(a, b));

export class Bed {
  constructor(eng, name) {
    const ctx = eng.ctx;
    this.eng = eng;
    this.ctx = ctx;
    this.name = name;
    this.def = BEDS[name];
    const lvl = AMB_LEVELS[name] ?? 1;
    this.fade = ctx.createGain();
    this.fade.gain.value = 0;
    this.fade.connect(eng.ambIn);
    this.wfade = ctx.createGain();
    this.wfade.gain.value = 0;
    this.wfade.connect(eng.ambWetIn);
    this.out = ctx.createGain();
    this.out.gain.value = lvl;
    this.out.connect(this.fade);
    this.wet = ctx.createGain();
    this.wet.gain.value = lvl;
    this.wet.connect(this.wfade);
    this.far = ctx.createBiquadFilter();
    this.far.type = 'lowpass';
    this.far.frequency.value = 1700;
    this.far.connect(this.out);
    this.layers = [];
    this.stopAt = Infinity;
    this.evNext = [];
  }
  /** a voice for an event: gain `vol`, pitch `p`, routed 'far' (lowpassed) or near, optional pan */
  v(t, vol = 1, p = 1, route, pan) {
    const v = this.eng.voiceOn(route === 'far' ? this.far : this.out, this.wet, t, p, vol, pan);
    // events are short; detach their nodes a few seconds later
    this.eng.retire(t + 6, v.term, 3);
    return v;
  }
  start(t, fade = 2.5) {
    const ctx = this.ctx;
    for (const L of this.def.layers) {
      let src;
      if (L.osc) {
        src = ctx.createOscillator();
        src.type = L.osc;
        src.frequency.value = L.f;
      } else {
        src = ctx.createBufferSource();
        src.buffer = noiseBuffer(ctx, L.color);
        src.loop = true;
        if (L.rate) src.playbackRate.value = L.rate;
      }
      let node = src;
      let f = null;
      if (L.flt) {
        f = ctx.createBiquadFilter();
        f.type = L.flt;
        kRate(f.frequency, f.Q, f.gain, f.detune);
        f.frequency.value = L.ff;
        if (L.Q) f.Q.value = L.Q;
        node.connect(f);
        node = f;
      }
      const g = ctx.createGain();
      g.gain.value = L.vol;
      node.connect(g);
      node = g;
      if (L.pan) {
        const pn = ctx.createStereoPanner();
        pn.pan.value = L.pan;
        g.connect(pn);
        node = pn;
      }
      node.connect(this.out);
      if (L.wet) {
        const s = ctx.createGain();
        s.gain.value = L.wet;
        node.connect(s);
        s.connect(this.wet);
      }
      if (L.osc) src.start(t);
      else src.start(t, Math.random() * 2);
      this.layers.push({ L, src, f, g, nextW: t });
    }
    this.evNext = this.def.events.map((e) => t + rand(0.3, e.every[0]));
    for (const g of [this.fade.gain, this.wfade.gain]) {
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(1, t + fade);
    }
  }
  stop(t, fade = 2.5) {
    this.stopAt = t + fade;
    for (const g of [this.fade.gain, this.wfade.gain]) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0, t + fade);
    }
    for (const l of this.layers) {
      try { l.src.stop(this.stopAt + 0.05); } catch (e) { /* already stopped */ }
    }
  }
  /** schedule wander + events up to `until`; returns false once finished */
  tick(now, until) {
    if (now > this.stopAt + 0.2) return false;
    for (const l of this.layers) {
      const w = l.L.w;
      if (!w || now < l.nextW) continue;
      const dt = rand(w.every[0], w.every[1]);
      if (w.vol) l.g.gain.setTargetAtTime(rand(w.vol[0], w.vol[1]), now, dt / 2.5);
      if (w.ff && l.f) l.f.frequency.setTargetAtTime(lerpExp(w.ff[0], w.ff[1]), now, dt / 2.5);
      l.nextW = now + dt;
    }
    if (now < this.stopAt) {
      this.def.events.forEach((e, k) => {
        let guard = 0;
        if (this.evNext[k] < now - 0.5) this.evNext[k] = now + rand(0, e.every[0]);
        while (this.evNext[k] < until && guard++ < 8) {
          const t = Math.max(this.evNext[k], now);
          try { e.fn(this, t); } catch (err) { if (!this.err) { this.err = err; console.warn('[audio] ambience event error', this.name, err); } }
          this.evNext[k] = t + rand(e.every[0], e.every[1]);
        }
      });
    }
    return true;
  }
  dispose() {
    try { this.fade.disconnect(); this.wfade.disconnect(); } catch (e) { /* ignore */ }
  }
}
