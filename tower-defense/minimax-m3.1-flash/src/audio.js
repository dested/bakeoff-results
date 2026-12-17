// Procedural sound. No assets, no network: everything is synthesised.
// The context is created eagerly so the film can play with sound unattended.

let ctx = null;
let master = null;
let ambientGain = null;
let started = false;
let muted = false;
let lastShot = 0;

export function isMuted() { return muted; }

export function audioState() { return ctx ? ctx.state : 'none'; }

export function initAudio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 22; comp.ratio.value = 9;
    comp.attack.value = 0.004; comp.release.value = 0.22;
    master.connect(comp); comp.connect(ctx.destination);
    ambientGain = ctx.createGain();
    ambientGain.gain.value = 0.0;
    ambientGain.connect(master);
  } catch (e) { ctx = null; }
  return ctx;
}

export function resumeAudio() {
  if (!ctx) initAudio();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (!started) { started = true; startAmbient(); }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.05);
  return muted;
}

function now() { return ctx.currentTime; }

function noiseBuffer(dur) {
  const n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  return buf;
}

// A slow drone plus filtered water noise: the trench.
function startAmbient() {
  if (!ctx) return;
  const t = now();
  for (const [f, g, det] of [[46, 0.16, 0], [69, 0.10, 5], [92, 0.05, -7]]) {
    const o = ctx.createOscillator();
    const gn = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f; o.detune.value = det;
    gn.gain.value = g;
    const lfo = ctx.createOscillator(); const lg = ctx.createGain();
    lfo.frequency.value = 0.07 + Math.random() * 0.05; lg.gain.value = g * 0.6;
    lfo.connect(lg); lg.connect(gn.gain); lfo.start(t);
    o.connect(gn); gn.connect(ambientGain); o.start(t);
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(4); src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8;
  const gn = ctx.createGain(); gn.gain.value = 0.035;
  src.connect(bp); bp.connect(gn); gn.connect(ambientGain);
  src.start(t);
  ambientGain.gain.setTargetAtTime(0.6, t, 2.0);
}

function env(node, t, a, d, peak) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  node.connect(g);
  return g;
}

function tone(freq, dur, type = 'sine', peak = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = now() + delay;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  const g = env(o, t, 0.006, dur, peak);
  g.connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, freq, q, peak, delay = 0, type = 'bandpass') {
  if (!ctx) return;
  const t = now() + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur + 0.05);
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  src.connect(f);
  const g = env(f, t, 0.004, dur, peak);
  g.connect(master);
  src.start(t); src.stop(t + dur + 0.05);
}

// ---- game sounds ------------------------------------------------------
export function sfx(kind, opt = {}) {
  if (!ctx || muted) return;
  const t = now();
  switch (kind) {
    case 'shot': {
      // throttle so a wall of towers does not turn into a wall of noise
      if (t - lastShot < 0.035) return;
      lastShot = t;
      noise(0.05, 2400, 3, 0.05);
      tone(680, 0.05, 'square', 0.025, 340);
      break;
    }
    case 'dart': noise(0.06, 3600, 5, 0.035); break;
    case 'zap': {
      noise(0.09, 1800, 1.2, 0.075);
      tone(1400, 0.09, 'sawtooth', 0.05, 260);
      break;
    }
    case 'boom': {
      noise(0.42, 320, 0.7, 0.30);
      tone(90, 0.38, 'sine', 0.20, 38);
      tone(150, 0.2, 'triangle', 0.08, 60);
      break;
    }
    case 'harpoon': {
      noise(0.12, 1500, 2, 0.09);
      tone(300, 0.14, 'square', 0.06, 1200);
      break;
    }
    case 'hit': noise(0.04, 900, 2, 0.03); break;
    case 'kill': {
      noise(0.16, 500, 0.9, 0.08);
      tone(180, 0.14, 'triangle', 0.05, 90);
      break;
    }
    case 'build': {
      tone(320, 0.1, 'triangle', 0.13, 640);
      tone(640, 0.14, 'sine', 0.09, 980, 0.06);
      break;
    }
    case 'upgrade': {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'sine', 0.1, null, i * 0.055));
      break;
    }
    case 'sell': tone(420, 0.12, 'square', 0.07, 180); break;
    case 'error': tone(150, 0.12, 'square', 0.07, 90); break;
    case 'leak': {
      tone(120, 0.55, 'sawtooth', 0.16, 55);
      noise(0.4, 260, 0.8, 0.12);
      break;
    }
    case 'wave': {
      [196, 262, 330].forEach((f, i) => tone(f, 0.5, 'sine', 0.11, null, i * 0.09));
      break;
    }
    case 'boss': {
      [110, 138, 165].forEach((f, i) => tone(f, 1.0, 'sawtooth', 0.12, f * 0.5, i * 0.12));
      noise(0.9, 180, 0.6, 0.14);
      break;
    }
    case 'win': {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.6, 'triangle', 0.13, null, i * 0.13));
      break;
    }
    case 'lose': {
      [330, 262, 196, 131].forEach((f, i) => tone(f, 0.7, 'sawtooth', 0.13, f * 0.7, i * 0.16));
      break;
    }
    case 'click': tone(900, 0.03, 'square', 0.03, 1200); break;
    case 'deny': tone(220, 0.09, 'square', 0.06, 160); break;
  }
}
