// audio.js -- thunder and rain, synthesised in the browser.  The lightning
// schedule below is a copy of the one in scene.glsl (same times, same
// integer hash), so each thunderclap follows its own flash by the right delay.
const LTIME = [2.0, 6.5, 10.5, 14.0, 17.5, 20.5, 22.5, 24.2, 26.0, 28.3];
const LINT  = [0.25, 0.30, 0.40, 0.45, 0.55, 0.60, 0.75, 0.80, 1.00, 0.55];
function uhash(x) { x = (x ^ (x >>> 16)) >>> 0; x = Math.imul(x, 0x7feb352d) >>> 0; x = (x ^ (x >>> 15)) >>> 0; x = Math.imul(x, 0x846ca68b) >>> 0; return (x ^ (x >>> 16)) >>> 0; }
function hu(x) { return (uhash(x) & 0xffffff) / 16777216; }

let ctx = null, master, noise, rainGain, windGain, lastT = 0, lastRainSet = -10;

function strikeDelay(I) { return 1.8 - 1.5 * I; }

function thunder(when, I) {
  // rumble: low-passed noise with a rolling amplitude
  const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2;
  lp.frequency.setValueAtTime(60 + 220 * I, when);
  lp.frequency.exponentialRampToValueAtTime(45, when + 4);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(0.25 + 0.75 * I, when + 0.05 + 0.5 * (1 - I));
  for (let k = 0; k < 7; k++) {
    const tt = when + 0.35 + k * 0.42 + Math.random() * 0.2;
    g.gain.setTargetAtTime((0.15 + Math.random() * 0.75) * (0.25 + 0.75 * I), tt, 0.12);
  }
  g.gain.setTargetAtTime(0, when + 3.5 + 2.5 * I, 0.8);
  src.connect(lp).connect(g).connect(master);
  src.start(when); src.stop(when + 10);
  // sharp crack for the close ones
  if (I > 0.55) {
    const c = ctx.createBufferSource(); c.buffer = noise;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const cg = ctx.createGain(); cg.gain.setValueAtTime(0, when);
    cg.gain.linearRampToValueAtTime(0.9 * I, when + 0.012);
    cg.gain.exponentialRampToValueAtTime(0.001, when + 0.35);
    c.connect(hp).connect(cg).connect(master);
    c.start(when, Math.random() * 3, 1);
  }
}

export function startAudio() {
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain(); master.gain.value = 0.8;
    master.connect(comp).connect(ctx.destination);
    const len = ctx.sampleRate * 4;
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // rain: band-passed noise
    const rain = ctx.createBufferSource(); rain.buffer = noise; rain.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.35;
    rainGain = ctx.createGain(); rainGain.gain.value = 0;
    rain.connect(bp).connect(rainGain).connect(master); rain.start();
    // wind: low-passed noise, slowly breathing
    const wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 0.8;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.17;
    const lfoG = ctx.createGain(); lfoG.gain.value = 140;
    lfo.connect(lfoG).connect(lp.frequency); lfo.start();
    windGain = ctx.createGain(); windGain.gain.value = 0.05;
    wind.connect(lp).connect(windGain).connect(master); wind.start();
    ctx.resume();
  } catch (e) { ctx = null; }
  const resume = () => { if (ctx && ctx.state !== 'running') ctx.resume(); };
  window.addEventListener('pointerdown', resume);
  window.addEventListener('keydown', resume);
}

export function tickAudio(t) {
  if (!ctx || ctx.state !== 'running') return;
  // rain builds with the storm, then gusts forever
  if (t - lastRainSet > 0.5) {
    lastRainSet = t;
    const build = Math.min(1, Math.max(0, (t - 2) / 22));
    rainGain.gain.setTargetAtTime(0.015 + 0.075 * build * (0.9 + 0.1 * Math.sin(t * 0.5)), ctx.currentTime, 0.4);
    windGain.gain.setTargetAtTime(0.03 + 0.05 * build, ctx.currentTime, 0.5);
  }
  // story strikes
  for (let k = 0; k < LTIME.length; k++) {
    const at = LTIME[k] + strikeDelay(LINT[k]);
    if (at > lastT && at <= t) thunder(ctx.currentTime + 0.02, LINT[k]);
  }
  // the endless storm: one strike every 3.1 s at a hashed offset
  const nA = Math.floor((lastT - 30) / 3.1), nB = Math.floor((t - 30) / 3.1);
  for (let n = Math.max(0, nA); n <= nB + 1; n++) {
    const T = 30 + 3.1 * n + 1.1 * hu(n * 7 + 3);
    const I = 0.35 + 0.55 * hu(n * 29 + 11);
    const at = T + strikeDelay(I);
    if (at > lastT && at <= t) thunder(ctx.currentTime + 0.02, I);
  }
  lastT = t;
}

export function state() { return ctx ? ctx.state : 'none'; }
