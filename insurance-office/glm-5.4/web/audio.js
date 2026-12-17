// Sound for the portal: small sounds for the work, and a quiet piece of music under the film.
// Everything is made here with WebAudio; nothing is loaded.
import { S, STORE } from './core.js';

const SFX = {
  click(c, out) { blip(c, out, { f: 2100, dur: 0.035, vol: 0.05 }); hiss(c, out, { dur: 0.025, vol: 0.09, f: 3600, q: 1.4 }); },
  tick(c, out) { hiss(c, out, { dur: 0.022, vol: 0.05, f: 4600, q: 2 }); blip(c, out, { f: 1500, type: 'triangle', dur: 0.018, vol: 0.02 }); },
  open(c, out) { hiss(c, out, { dur: 0.17, vol: 0.05, f: 900, to: 2600, q: 1.2 }); blip(c, out, { f: 523.25, to: 783.99, dur: 0.15, vol: 0.045 }); },
  ok(c, out) { blip(c, out, { f: 659.25, dur: 0.11, vol: 0.085 }); blip(c, out, { f: 987.77, t: 0.075, dur: 0.24, vol: 0.085 }); blip(c, out, { f: 987.77, t: 0.075, dur: 0.2, vol: 0.012, type: 'triangle' }); },
  bad(c, out) { blip(c, out, { f: 196, to: 164, dur: 0.17, vol: 0.045, type: 'sawtooth', lp: 900 }); blip(c, out, { f: 174, to: 138, t: 0.11, dur: 0.22, vol: 0.045, type: 'sawtooth', lp: 800 }); },
  pay(c, out) { blip(c, out, { f: 1046.5, dur: 0.1, vol: 0.07, type: 'triangle' }); blip(c, out, { f: 1318.51, t: 0.07, dur: 0.1, vol: 0.07, type: 'triangle' }); blip(c, out, { f: 1567.98, t: 0.14, dur: 0.32, vol: 0.075, type: 'triangle' }); blip(c, out, { f: 3135.96, t: 0.14, dur: 0.3, vol: 0.012 }); hiss(c, out, { t: 0.12, dur: 0.32, vol: 0.035, f: 7000, type: 'highpass' }); blip(c, out, { f: 110, dur: 0.09, vol: 0.07 }); },
  sign(c, out) { blip(c, out, { f: 880, dur: 0.09, vol: 0.06 }); blip(c, out, { f: 698.46, t: 0.08, dur: 0.2, vol: 0.065 }); },
  export(c, out) { hiss(c, out, { dur: 0.3, vol: 0.07, f: 1900, to: 500, q: 0.9 }); blip(c, out, { f: 587.33, t: 0.2, dur: 0.16, vol: 0.04 }); },
};

let noiseBuf = null;
function noise(c) {
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(); s.buffer = noiseBuf; return s;
}
function blip(c, out, { f, to = null, type = 'sine', t = 0, dur = 0.12, vol = 0.1, a = 0.004, lp = null }) {
  const t0 = c.currentTime + t, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + a); g.gain.exponentialRampToValueAtTime(0.0004, t0 + dur);
  o.connect(g);
  if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; g.connect(q); q.connect(out); } else g.connect(out);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
function hiss(c, out, { t = 0, dur = 0.1, vol = 0.1, f = 2500, to = null, q = 1, type = 'bandpass' }) {
  const t0 = c.currentTime + t, s = noise(c), g = c.createGain(), b = c.createBiquadFilter();
  b.type = type; b.frequency.setValueAtTime(f, t0); b.Q.value = q;
  if (to) b.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t0 + dur);
  s.connect(b); b.connect(g); g.connect(out); s.start(t0); s.stop(t0 + dur + 0.03);
}

// ---------- the music under the film ----------
// Four bars in D major, at one beat a second. Calm, so that the sounds of the work stay in front.
const BEAT = 1, BAR = 4;
const CHORDS = [
  { keys: [293.66, 369.99, 440, 554.37], pad: [146.83, 185, 220, 277.18], bass: 73.42 },   // Dmaj7
  { keys: [246.94, 293.66, 369.99, 440], pad: [123.47, 146.83, 220, 293.66], bass: 61.74 }, // Bm7
  { keys: [196, 246.94, 293.66, 369.99], pad: [98, 123.47, 185, 246.94], bass: 98 },       // Gmaj7
  { keys: [220, 277.18, 329.63, 493.88], pad: [110, 138.59, 164.81, 246.94], bass: 110 }, // A add9
];
const PATTERN = [0, 2, 1, 3, 2, 1, 3, 2];
const MELODY = [ // [bar, beat, note, length in beats]
  [0, 2, 739.99, 1.5], [0, 3.5, 659.25, 1], [1, 1, 587.33, 2], [1, 3.5, 493.88, 1.5],
  [2, 1, 587.33, 1], [2, 2, 659.25, 1], [2, 3.5, 739.99, 2], [3, 1, 880, 2.5], [3, 3.5, 739.99, 1.5],
];
function scheduleBar(c, bus, bar, at) {
  const ch = CHORDS[bar % 4];
  // pad: held for the bar, fading in and out
  for (const f of ch.pad) for (const det of [-5, 5]) {
    const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
    lp.type = 'lowpass'; lp.frequency.value = 620 + Math.sin(bar * 1.3) * 80; lp.Q.value = 0.4;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.016, at + 1.3); g.gain.setValueAtTime(0.016, at + BAR - 0.5); g.gain.linearRampToValueAtTime(0, at + BAR + 0.5);
    o.connect(lp); lp.connect(g); g.connect(bus); o.start(at); o.stop(at + BAR + 0.6);
  }
  // keys: eight notes to the bar, soft and short
  PATTERN.forEach((ix, i) => {
    const t = at + i * BEAT / 2, f = ch.keys[ix], v = i % 4 === 0 ? 0.052 : 0.036;
    for (const [mul, type, vol] of [[1, 'sine', v], [2, 'sine', v * 0.22], [1, 'triangle', v * 0.25]]) key(c, bus, f * mul, type, t, vol);
  });
  // bass on the first and third beat
  for (const b of [0, 2]) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(ch.bass * 1.6, at + b * BEAT); o.frequency.exponentialRampToValueAtTime(ch.bass, at + b * BEAT + 0.06);
    g.gain.setValueAtTime(0.12, at + b * BEAT); g.gain.exponentialRampToValueAtTime(0.0006, at + b * BEAT + 1.5);
    o.connect(g); g.connect(bus); o.start(at + b * BEAT); o.stop(at + b * BEAT + 1.6);
  }
  // a soft pulse: a low thump on one and three, a brush on the off-beats
  for (const b of [0, 2]) thump(c, bus, at + b * BEAT, 0.075);
  for (const b of [0.5, 1.5, 2.5, 3.5]) brush(c, bus, at + b * BEAT, b === 1.5 || b === 3.5 ? 0.011 : 0.007);
  for (const [mb, beat, f, len] of MELODY) if (mb === bar % 4 && bar >= 4) melody(c, bus, at + beat * BEAT, f, len * BEAT);
}
function key(c, bus, f, type, t, vol) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0004, t + 1.25);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + 1.3);
}
function thump(c, bus, t, vol) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.16);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + 0.24);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.26);
}
function brush(c, bus, t, vol) {
  const s = noise(c), g = c.createGain(), b = c.createBiquadFilter();
  b.type = 'bandpass'; b.frequency.value = 7800; b.Q.value = 0.8;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0003, t + 0.07);
  s.connect(b); b.connect(g); g.connect(bus); s.start(t); s.stop(t + 0.09);
}
function melody(c, bus, t, f, len) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.038, t + 0.06); g.gain.setValueAtTime(0.038, t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0005, t + len + 0.5);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.55);
}

export function createAudio({ film = false } = {}) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const A = { on: STORE.get('sound', true) !== false, state: 'off' };
  let ctx = null, master = null, sfx = null, bed = null, bedGain = null, meter = null;
  const ensure = () => {
    if (ctx) return ctx;
    if (!film && !(navigator.userActivation && navigator.userActivation.isActive)) return null;
    try { ctx = new AC(); } catch { return null; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ctx.destination);
    meter = ctx.createAnalyser(); meter.fftSize = 2048; meter.connect(comp);
    master = ctx.createGain(); master.gain.value = A.on ? 0.85 : 0; master.connect(meter);
    sfx = ctx.createGain(); sfx.gain.value = 1; sfx.connect(master);
    bed = ctx.createGain(); bed.gain.value = 0.5; bed.connect(master);
    const echo = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
    echo.delayTime.value = 0.375; fb.gain.value = 0.3; wet.gain.value = 0.35;
    bed.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(master);
    A.ctx = ctx; A.state = ctx.state;
    ctx.onstatechange = () => { A.state = ctx.state; };
    return ctx;
  };
  const unlock = () => {
    const c = ensure(); if (!c) return;
    if (c.state === 'suspended') c.resume().then(() => { A.state = c.state; }, () => {});
  };
  A.unlock = unlock;
  // How loud the output is right now (0 to 1), for testing that there is sound.
  A.level = () => { if (!ctx || !meter) return 0; const b = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(b); let r = 0; for (const v of b) r += v * v; return Math.sqrt(r / b.length); };
  A.setOn = v => { A.on = v; STORE.set('sound', !!v); if (ctx && master) master.gain.setTargetAtTime(v ? 0.85 : 0, ctx.currentTime, 0.03); };
  A.play = name => {
    if (!A.on || !SFX[name]) return;
    const c = ensure(); if (!c) return;
    const go = () => SFX[name](c, sfx);
    if (c.state === 'running') return go();
    // A sound asked for inside a click or a key press waits for that press to let the sound in; any other is left out.
    if (navigator.userActivation && navigator.userActivation.isActive) c.resume().then(go, () => {});
  };
  // Music for the film: starts with the picture, fades in, and plays for as long as asked.
  A.startBed = (seconds = 60) => {
    const c = ensure(); if (!c) return;
    bedGain = c.createGain(); bedGain.gain.value = 1; bedGain.connect(bed);
    const from = c.currentTime + 0.05, bars = Math.ceil(seconds / BAR) + 1;
    bed.gain.cancelScheduledValues(c.currentTime); bed.gain.setValueAtTime(0, from); bed.gain.linearRampToValueAtTime(0.5, from + 2.2);
    for (let b = 0; b < bars; b++) scheduleBar(c, bedGain, b, from + b * BAR);
    const end = from + seconds;
    bed.gain.setValueAtTime(0.5, Math.max(from + 2.2, end - 1.5)); bed.gain.linearRampToValueAtTime(0, end + 0.5);
    // a bell to open the morning
    blip(c, sfx, { f: 587.33, dur: 1.6, vol: 0.045, a: 0.01 }); blip(c, sfx, { f: 880, t: 0.25, dur: 2.2, vol: 0.04, a: 0.01 }); blip(c, sfx, { f: 1174.66, t: 0.25, dur: 1.4, vol: 0.01 });
  };
  A.stopBed = () => { if (ctx && bed) { bed.gain.cancelScheduledValues(ctx.currentTime); bed.gain.setTargetAtTime(0, ctx.currentTime, 0.1); } };
  if (film) {
    // The film starts by itself, so the sound has to as well. If the browser holds it back, it is let in by the first touch.
    const c = ensure(); unlock();
    if (c && c.state !== 'running') for (const ev of ['pointerdown', 'keydown', 'touchstart', 'click', 'focus']) window.addEventListener(ev, unlock, { capture: true, passive: true });
    if (c) A.startBed(62);
  } else {
    // During a working day the sounds only start with the first click or key, so the console stays clean.
    for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  }
  return A;
}
