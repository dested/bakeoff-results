// RIM RIOT audio — the arena crowd: a continuous layered bed plus one-shot roars, groans, claps and stomps.
// Works on any BaseAudioContext. The live engine (audio.js) smooths the level and sprinkles random events.
import { rnd, clamp } from './core.js';
import { crowdBuffers } from './crowdbuf.js';

// Bed voices: [centre Hz, Q, group, weight, mod depth, mod rate, noise]
// groups: 0 murmur ("ooh/uh" babble, always there), 1 roar ("aaah/yeah", comes in with excitement),
//         2 air (applause/whistle hiss), 3 rumble (feet, bleachers)
const BED = [
  [250, 1.5, 0, 0.5, 0.55, 0.9, 'pink'], [350, 2.4, 0, 0.6, 0.6, 1.3, 'pink'], [480, 2.8, 0, 0.6, 0.65, 1.7, 'pink'],
  [640, 2.6, 0, 0.45, 0.65, 1.15, 'pink'],
  [600, 2.2, 1, 0.55, 0.45, 0.5, 'pink'], [760, 2.6, 1, 0.7, 0.45, 0.8, 'pink'], [930, 2.8, 1, 0.7, 0.48, 0.65, 'pink'],
  [1130, 2.6, 1, 0.5, 0.45, 1.0, 'pink'], [1450, 2.6, 1, 0.36, 0.48, 0.75, 'white'], [1750, 2.8, 1, 0.22, 0.45, 0.9, 'white'],
  [2700, 3.0, 1, 0.22, 0.45, 0.6, 'white'], [3150, 2.6, 1, 0.14, 0.45, 0.85, 'white'],
  [5200, 0.8, 2, 0.25, 0.55, 2.6, 'white'],
  [95, 1.0, 3, 1.0, 0.5, 0.7, 'pink'], [170, 1.1, 3, 0.7, 0.5, 1.1, 'pink'],
];
// Pre-rendered voice textures in the bed: [buffer, rate, group, gain, pan, lowpass Hz, mod depth, mod rate]
const TEX = [
  ['babble', 0.94, 0, 2.2, -0.55, 3400, 0.3, 0.5], ['babble', 1.07, 0, 2.2, 0.55, 3400, 0.3, 0.65],
  ['roar', 0.95, 1, 2.6, -0.6, 5200, 0.35, 0.45], ['roar', 1.06, 1, 2.6, 0.6, 5200, 0.35, 0.6], ['roar', 1.19, 1, 1.2, 0, 5200, 0.4, 0.8],
  ['applause', 1, 2, 2.4, -0.5, 9000, 0.4, 0.9], ['applause', 0.84, 2, 2.4, 0.5, 9000, 0.4, 1.2],
];

const AAH = [620, 760, 900, 1080, 1280, 1500, 1800, 2200, 2650, 3100];
const OOH = [300, 370, 440, 520, 640, 780, 900];

export function createCrowd(k, out, rev) {
  const ctx = k.ctx;
  const sum = k.gain(1);
  const tilt = k.bq('highshelf', 1400, 0.7, -9); // opens up as the crowd gets louder
  const hp = k.bq('highpass', 45, 0.7);
  sum.connect(tilt); tilt.connect(hp); hp.connect(out);
  const ev = k.gain(1); // one-shots (cheers, claps...) bypass the bed's level and tilt
  ev.connect(hp);
  const groups = [k.gain(0), k.gain(0), k.gain(0), k.gain(0)];
  for (const g of groups) g.connect(sum);
  const sources = [];
  const cb = crowdBuffers(k.sr);
  let built = false;

  function build(t = 0) {
    if (built) return;
    built = true;
    BED.forEach(([f, q, grp, w, depth, mrate, which], i) => {
      const src = ctx.createBufferSource();
      src.buffer = k.buf[which]; src.loop = true; src.playbackRate.value = rnd(0.8, 1.25);
      const bp = k.bq('bandpass', f * rnd(0.95, 1.05), q);
      const g = k.gain(w);
      const mod = ctx.createBufferSource();
      mod.buffer = k.buf.slow; mod.loop = true; mod.playbackRate.value = mrate * rnd(0.8, 1.2);
      const md = k.gain(w * depth * 0.62);
      mod.connect(md); md.connect(g.gain);
      const p = k.pan(grp === 3 ? 0 : ((i * 0.6180339) % 1) * 1.7 - 0.85);
      src.connect(bp); bp.connect(g); g.connect(p); p.connect(groups[grp]);
      src.start(t, rnd(src.buffer.duration - 0.5)); mod.start(t, rnd(19));
      sources.push(src, mod);
    });
    TEX.forEach(([name, rate, grp, gain, panPos, lpf, depth, mrate]) => {
      const src = ctx.createBufferSource();
      src.buffer = cb[name]; src.loop = true; src.playbackRate.value = rate;
      const lp = k.bq('lowpass', lpf, 0.6), g = k.gain(gain);
      const mod = ctx.createBufferSource();
      mod.buffer = k.buf.slow; mod.loop = true; mod.playbackRate.value = mrate * rnd(0.8, 1.2);
      const md = k.gain(gain * depth * 0.62);
      mod.connect(md); md.connect(g.gain);
      const p = k.pan(panPos);
      src.connect(lp); lp.connect(g); g.connect(p); p.connect(groups[grp]);
      src.start(t, rnd(src.buffer.duration - 0.5)); mod.start(t, rnd(19));
      sources.push(src, mod);
    });
    swells(t);
  }

  // one-shot swell of a pre-rendered texture; rates = [start, peak, end] playback rate (pitch gesture)
  function texSwell(t, name, { peak, attack, hold, decay, rates = [1, 1, 1], lpf = 6000, pos = 0 }) {
    const end = t + attack + hold + decay + 0.06;
    const src = ctx.createBufferSource();
    src.buffer = cb[name]; src.loop = true;
    src.playbackRate.setValueAtTime(rates[0], t);
    src.playbackRate.linearRampToValueAtTime(rates[1], t + attack + hold * 0.4);
    src.playbackRate.linearRampToValueAtTime(rates[2], end);
    const lp = k.bq('lowpass', lpf, 0.6), g = k.gain(0), p = k.pan(pos);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(peak * 0.004, t + attack + hold + decay);
    g.gain.linearRampToValueAtTime(0, end);
    src.connect(lp); lp.connect(g); g.connect(p); p.connect(ev);
    src.start(t, rnd(src.buffer.duration - 0.5)); src.stop(end + 0.02);
  }

  // slow independent swells per group (the crowd "breathes")
  function swells(t) {
    [[0, 0.22, 0.12], [1, 0.3, 0.085], [2, 0.3, 0.2], [3, 0.3, 0.15]].forEach(([gi, depth, rate]) => {
      const mod = ctx.createBufferSource(); mod.buffer = k.buf.slow; mod.loop = true; mod.playbackRate.value = rate * rnd(0.8, 1.2);
      const pre = k.gain(1), post = k.gain(1), md = k.gain(depth);
      mod.connect(md); md.connect(post.gain);
      groups[gi].disconnect(); groups[gi].connect(post); post.connect(sum);
      mod.start(t, rnd(19)); sources.push(mod);
    });
  }

  // level 0..1 -> group gains. tc = smoothing time constant
  function setLevel(l, t, tc = 0.25) {
    l = clamp(l, 0, 1);
    const on = clamp(l / 0.06, 0, 1);
    const set = (p, v) => (tc > 0 ? p.setTargetAtTime(v, t, tc) : p.setValueAtTime(v, t));
    set(groups[0].gain, on * (0.5 + 0.4 * l));
    set(groups[1].gain, 2.0 * Math.pow(l, 1.5));
    set(groups[2].gain, 0.55 * Math.pow(l, 2.0));
    set(groups[3].gain, 0.45 * Math.pow(l, 1.8));
    set(sum.gain, on * (0.3 + 0.62 * Math.pow(l, 1.3)));
    set(tilt.gain, -8 + 7 * Math.pow(l, 0.8));
  }

  function panned(pos) { const p = k.pan(pos); p.connect(out); if (rev) { const s = k.gain(0.18); p.connect(s); s.connect(rev); } return p; }

  // a swell of band-passed noise voices with staggered attacks
  function swell(t, freqs, { n, peak, attack, hold, decay, q = 2, glide = 1, spreadT = 0.12, buf = 'pink', depth = 0.4 }) {
    const nodes = [];
    for (let i = 0; i < n; i++) {
      const f = freqs[i % freqs.length] * rnd(0.93, 1.07);
      const t0 = t + rnd(spreadT);
      const a = attack * rnd(0.6, 1.5), h = hold * rnd(0.5, 1.3), d = decay * rnd(0.7, 1.3);
      const end = t0 + a + h + d + 0.05;
      const src = k.noise(t0, end, f > 1400 ? 'white' : buf, rnd(0.8, 1.2));
      const bp = k.bq('bandpass', f, q * rnd(0.8, 1.3));
      if (glide !== 1) { bp.frequency.setValueAtTime(f * (glide < 1 ? 1.06 : 0.88), t0); bp.frequency.exponentialRampToValueAtTime(f * (glide < 1 ? glide : 1.04), t0 + (glide < 1 ? a + h + d * 0.7 : a + h * 0.5)); if (glide > 1) bp.frequency.exponentialRampToValueAtTime(f * 0.93, t0 + a + h + d); }
      const g = k.gain(0);
      const pk = peak * Math.pow(freqs[0] / f, 0.35) / Math.sqrt(n) * rnd(0.7, 1.2);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(pk, t0 + a);
      g.gain.setValueAtTime(pk, t0 + a + h);
      g.gain.exponentialRampToValueAtTime(pk * 0.004, t0 + a + h + d);
      g.gain.linearRampToValueAtTime(0, end);
      // syllabic wobble
      const mod = ctx.createBufferSource(); mod.buffer = k.buf.slow; mod.loop = true; mod.playbackRate.value = rnd(0.7, 2.2);
      const am = k.gain(1); const md = k.gain(depth); mod.connect(md); md.connect(am.gain);
      mod.start(t0, rnd(19)); mod.stop(end);
      const p = k.pan(rnd(-0.9, 0.9));
      src.connect(bp); bp.connect(am); am.connect(g); g.connect(p); p.connect(ev);
      nodes.push(p);
    }
    return nodes;
  }

  // a single fan: "whoo!" falsetto glide
  function whoo(t, vol = 1, pos = rnd(-0.8, 0.8)) {
    const f = rnd(620, 980), len = rnd(0.35, 0.8), end = t + len + 0.1;
    const o = k.osc('triangle', f, t, end);
    k.xline(o.frequency, t, [[0, f * 0.7], [len * 0.25, f * rnd(1.25, 1.5)], [len, f * rnd(0.75, 0.95)]]);
    const vib = k.osc('sine', rnd(5, 7), t, end); const vg = k.gain(f * 0.02); vib.connect(vg); vg.connect(o.frequency);
    const bp = k.bq('bandpass', f * 1.25, 1.2);
    const g = k.gain(0);
    k.line(g.gain, t, [[0, 0], [len * 0.2, 0.12 * vol], [len * 0.6, 0.09 * vol], [len, 0]]);
    const p = panned(pos);
    o.connect(bp); bp.connect(g); g.connect(p);
    return len + 0.1;
  }

  // two-finger whistle
  function whistle(t, vol = 1, pos = rnd(-0.8, 0.8)) {
    const f = rnd(2300, 3300), len = rnd(0.25, 0.6), end = t + len + 0.1;
    const o = k.osc('sine', f, t, end);
    k.xline(o.frequency, t, [[0, f * 0.8], [0.06, f * 1.12], [len * 0.7, f * 1.05], [len, f * 0.8]]);
    const g = k.gain(0);
    k.line(g.gain, t, [[0, 0], [0.03, 0.04 * vol], [len * 0.8, 0.032 * vol], [len, 0]]);
    const p = panned(pos);
    o.connect(g); g.connect(p);
    return len + 0.1;
  }

  // a short shout ("hey!", "yeah!"): saw through vowel formants
  function shout(t, vol = 1, pos = rnd(-0.8, 0.8)) {
    const f0 = rnd(150, 300), len = rnd(0.16, 0.34), end = t + len + 0.08;
    const o = k.osc('sawtooth', f0, t, end);
    k.xline(o.frequency, t, [[0, f0], [len * 0.3, f0 * 1.18], [len, f0 * 0.82]]);
    const g = k.gain(0);
    k.line(g.gain, t, [[0, 0], [0.03, 0.2 * vol], [len * 0.6, 0.15 * vol], [len, 0]]);
    const v = Math.random() < 0.5 ? [[700, 1], [1150, 0.6], [2500, 0.2]] : [[520, 1], [1750, 0.5], [2450, 0.2]];
    const p = panned(pos);
    for (const [f, a] of v) { const b = k.bq('bandpass', f, 6); const bg = k.gain(a); o.connect(b); b.connect(bg); bg.connect(g); }
    g.connect(p);
    return len + 0.1;
  }

  // many hands: n micro-bursts spread over a few ms
  function clap(t, vol = 1, n = 6, spread = 0.02) {
    for (let i = 0; i < n; i++) {
      const p = k.pan(rnd(-0.9, 0.9)); p.connect(ev);
      k.burst(p, t + rnd(spread), { f0: rnd(950, 2300), q: rnd(1.1, 2), a: 0.001, d: rnd(0.05, 0.1), peak: 2.4 * vol * rnd(0.6, 1) / Math.sqrt(n) });
    }
    return 0.15;
  }

  function stomp(t, vol = 1, n = 4, spread = 0.022) {
    for (let i = 0; i < n; i++) {
      const tt = t + rnd(spread), a = vol / Math.sqrt(n);
      k.tone(ev, tt, { f0: rnd(105, 135), f1: 58, glide: 0.06, a: 0.002, d: 0.13, peak: 0.3 * a });
      k.burst(ev, tt, { ft: 'lowpass', f0: rnd(260, 480), q: 0.8, a: 0.001, d: 0.09, peak: 0.42 * a });
      const p = k.pan(rnd(-0.8, 0.8)); p.connect(ev);
      k.burst(p, tt, { f0: rnd(500, 900), q: 1, a: 0.001, d: 0.06, peak: 0.3 * a }); // bleacher rattle
    }
    return 0.22;
  }

  // roar swell on top of the bed
  function cheer(s, t) {
    s = clamp(s, 0.05, 1);
    const up = 1.03 + 0.07 * s;
    // shouted voices (pitch lifts with the excitement, then relaxes), in stereo
    texSwell(t, 'roar', { peak: 1.6 + 4.2 * s, attack: 0.14 - 0.06 * s, hold: 0.3 + 0.7 * s, decay: 1.0 + 1.8 * s, rates: [0.92, up, 0.95], pos: -0.6 });
    texSwell(t + 0.03, 'roar', { peak: 1.6 + 4.2 * s, attack: 0.17 - 0.06 * s, hold: 0.25 + 0.8 * s, decay: 0.9 + 2.0 * s, rates: [1.0, up * 1.1, 1.02], pos: 0.6 });
    if (s > 0.5) texSwell(t + 0.05, 'roar', { peak: 3.2 * s, attack: 0.2, hold: 0.5 * s, decay: 1.0 + 1.2 * s, rates: [1.15, 1.3, 1.12], pos: 0 });
    // the diffuse wall of sound behind them
    const n = 5 + Math.round(3 * s);
    swell(t, AAH, { n, peak: 0.6 + 2.0 * s, attack: 0.16 - 0.07 * s, hold: 0.25 + 0.7 * s, decay: 0.9 + 1.9 * s, q: 2.3, glide: 1.05 });
    swell(t, [110, 170], { n: 2, peak: 0.12 + 0.3 * s, attack: 0.1, hold: 0.3 + 0.5 * s, decay: 0.7 + 1.0 * s, q: 1 });
    // applause arrives a beat later and outlasts the roar
    texSwell(t + 0.12, 'applause', { peak: 0.9 + 3.0 * s, attack: 0.45, hold: 0.5 + 1.0 * s, decay: 1.2 + 1.6 * s, lpf: 9000, pos: -0.45 });
    texSwell(t + 0.2, 'applause', { peak: 0.9 + 3.0 * s, attack: 0.5, hold: 0.4 + 1.1 * s, decay: 1.3 + 1.6 * s, rates: [0.86, 0.86, 0.86], lpf: 9000, pos: 0.45 });
    const m = 2 + Math.round(4 * s);
    for (let i = 0; i < m; i++) whoo(t + 0.04 + rnd(0.9 * (0.5 + s)), 0.8 + s);
    if (s > 0.45) for (let i = 0; i < 1 + Math.round(2 * s); i++) whistle(t + 0.15 + rnd(1.2), 0.8 + s);
    if (s > 0.3) for (let i = 0; i < 2; i++) shout(t + rnd(0.3), 0.6 + s);
    return 1.6 + 3.0 * s;
  }

  // disappointed "ooooh" that sags in pitch
  function groan(s, t) {
    s = clamp(s, 0.05, 1);
    const n = 6 + Math.round(4 * s);
    swell(t, OOH, { n: n - 3, peak: 0.6 + 1.1 * s, attack: 0.13, hold: 0.15 + 0.3 * s, decay: 0.7 + 0.9 * s, q: 3.2, glide: 0.76, depth: 0.3 });
    texSwell(t, 'ooh', { peak: 1.5 + 3.5 * s, attack: 0.12, hold: 0.15 + 0.3 * s, decay: 0.8 + 0.9 * s, rates: [1.03, 1.0, 0.84], lpf: 3200, pos: -0.5 });
    texSwell(t + 0.04, 'ooh', { peak: 1.5 + 3.5 * s, attack: 0.15, hold: 0.2 + 0.3 * s, decay: 0.7 + 1.0 * s, rates: [0.93, 0.9, 0.76], lpf: 3200, pos: 0.5 });
    // a few pitched voices sliding down
    const m = 3 + Math.round(3 * s);
    for (let i = 0; i < m; i++) {
      const t0 = t + rnd(0.1), f0 = rnd(150, 290), len = rnd(0.7, 1.1) * (0.7 + 0.5 * s), end = t0 + len + 0.1;
      const o = k.osc('sawtooth', f0, t0, end);
      k.xline(o.frequency, t0, [[0, f0 * 1.04], [0.12, f0 * 1.1], [len, f0 * 0.7]]);
      const g = k.gain(0);
      k.line(g.gain, t0, [[0, 0], [0.12, 0.13 * (0.5 + s)], [len * 0.5, 0.1 * (0.5 + s)], [len, 0]]);
      const p = panned(rnd(-0.8, 0.8));
      for (const [f, a] of [[430, 1], [820, 0.5], [2400, 0.08]]) {
        const b = k.bq('bandpass', f, 5); b.frequency.setValueAtTime(f, t0); b.frequency.exponentialRampToValueAtTime(f * 0.82, t0 + len);
        const bg = k.gain(a); o.connect(b); b.connect(bg); bg.connect(g);
      }
      g.connect(p);
    }
    return 1.2 + 1.3 * s;
  }

  function stop(t = ctx.currentTime) { for (const s of sources) { try { s.stop(t); } catch (e) { /* already stopped */ } } }

  return { build, setLevel, cheer, groan, clap, stomp, whoo, whistle, shout, stop, input: sum };
}
