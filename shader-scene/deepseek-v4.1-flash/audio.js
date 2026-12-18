/*
 * The Lamplighter — procedural soundtrack (Web Audio, no samples, no network).
 *
 * Everything is synthesised in the browser from oscillators and seeded noise:
 *   • a slow surf bed (filtered noise with breathing filters + stereo panning)
 *   • a low B/F# drone and a D-major / B-minor pad progression (8 chords x 7.5 s)
 *   • sparse FM bell notes that follow the star-moth's path
 *   • soft footsteps while the crab walks, and two big swell + sub-boom blooms
 *     at 22.4 s and 46.5 s, matching the visual clicks in scene.glsl
 *
 * The composition is exactly 60 s long and loops seamlessly. The class is used
 * live by app.js; renderOffline() is only a development aid for level checks.
 */

const LOOP = 60.0;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Scratch helpers for deterministic "random" values.
function rnd(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// -----------------------------------------------------------------------------
//  Score
// -----------------------------------------------------------------------------
const CHORDS = [
  { t: 0.0,  dur: 7.5, notes: [47, 54, 57, 61, 62] }, // Bm(add9)
  { t: 7.5,  dur: 7.5, notes: [43, 50, 54, 59, 62] }, // Gmaj7
  { t: 15.0, dur: 7.5, notes: [50, 57, 61, 64, 66] }, // Dmaj9
  { t: 22.5, dur: 7.5, notes: [45, 52, 59, 61, 64] }, // Aadd9
  { t: 30.0, dur: 7.5, notes: [47, 54, 61, 62, 66] }, // Bm(add9)
  { t: 37.5, dur: 7.5, notes: [43, 50, 54, 59, 61] }, // Gmaj7(#11)
  { t: 45.0, dur: 7.5, notes: [50, 57, 61, 64, 66] }, // Dmaj9
  { t: 52.5, dur: 7.5, notes: [45, 52, 57, 59, 64] }, // Asus2(add9)
];

const PENTA = [74, 76, 78, 81, 83, 86, 88, 90, 93]; // D5 E5 F#5 A5 B5 D6 E6 F#6 A6
const BELLS = [];
function note(t, m, g, p, d = 2.6) { BELLS.push({ t, m, g, p, d }); }

// Act I: a quiet night, then a small star wanders in.
note(1.8, 74, 0.050, -0.35, 2.8);
note(3.6, 69, 0.045, 0.20, 3.0);
note(5.1, 78, 0.050, -0.12, 2.8);
// The star-moth rises past the moon.
note(6.3, 81, 0.055, 0.15, 2.5);
note(6.9, 83, 0.048, 0.32, 2.4);
note(7.5, 86, 0.060, 0.10, 2.8);
note(8.3, 78, 0.044, -0.20, 2.4);
note(9.0, 81, 0.048, 0.24, 2.6);
note(9.7, 86, 0.056, -0.15, 2.8);
note(10.4, 83, 0.044, 0.30, 2.4);
// Walking with the lantern: a patient, climbing figure.
note(11.6, 74, 0.048, -0.30, 2.6);
note(13.1, 76, 0.046, 0.10, 2.6);
note(14.5, 78, 0.048, 0.35, 2.6);
note(15.8, 81, 0.052, -0.10, 2.8);
note(17.0, 83, 0.052, 0.20, 2.6);
note(18.0, 86, 0.058, -0.25, 2.8);
note(18.8, 76, 0.048, 0.25, 2.4);
note(19.5, 78, 0.052, 0.00, 2.4);
note(20.1, 81, 0.058, -0.20, 2.6);
note(20.7, 83, 0.060, 0.18, 2.4);
note(21.2, 86, 0.066, -0.05, 2.6);
note(21.7, 88, 0.064, 0.20, 2.4);
note(22.05, 90, 0.062, -0.10, 2.4);
// First bloom: a warm D-major halo.
note(22.4, 50, 0.075, 0.00, 4.6);
note(22.4, 74, 0.105, -0.25, 3.6);
note(22.4, 81, 0.095, 0.25, 3.4);
note(22.4, 86, 0.105, 0.00, 3.8);
note(22.43, 90, 0.080, -0.15, 3.0);
note(22.9, 93, 0.052, 0.30, 2.4);
note(23.3, 90, 0.048, -0.30, 2.4);
note(23.7, 88, 0.044, 0.15, 2.2);
note(24.2, 86, 0.048, -0.20, 2.4);
note(24.8, 83, 0.044, 0.25, 2.4);
note(25.4, 81, 0.046, -0.10, 2.6);
note(26.1, 78, 0.050, 0.15, 2.8);
// Settling; the camera breathes out.
note(27.3, 74, 0.050, -0.20, 3.0);
note(28.6, 69, 0.044, 0.15, 3.0);
note(29.9, 71, 0.040, -0.25, 2.8);
note(31.2, 66, 0.044, 0.10, 3.0);
// Act II: the long build toward the star-tide.
note(32.5, 74, 0.044, -0.30, 2.8);
note(33.6, 76, 0.044, 0.20, 2.6);
note(34.7, 78, 0.048, -0.10, 2.6);
note(35.8, 81, 0.048, 0.25, 2.6);
note(36.8, 83, 0.054, -0.20, 2.6);
note(37.7, 86, 0.058, 0.15, 2.6);
note(38.5, 78, 0.048, -0.25, 2.4);
note(39.2, 81, 0.052, 0.20, 2.4);
note(39.9, 83, 0.052, -0.10, 2.4);
note(40.6, 86, 0.058, 0.25, 2.4);
note(41.2, 88, 0.058, -0.20, 2.4);
note(41.8, 90, 0.060, 0.10, 2.4);
note(42.4, 93, 0.054, -0.10, 2.4);
note(43.1, 90, 0.048, 0.25, 2.4);
note(43.9, 88, 0.044, -0.20, 2.4);
// The moth dives low over the water before the second bloom.
note(44.05, 66, 0.048, 0.10, 3.0);
note(44.65, 69, 0.046, -0.20, 2.8);
note(45.25, 74, 0.050, 0.15, 2.8);
note(45.85, 78, 0.052, -0.10, 2.6);
// Second bloom: a much larger cluster.
note(46.5, 50, 0.085, 0.00, 5.0);
note(46.5, 74, 0.125, -0.30, 4.0);
note(46.5, 81, 0.110, 0.30, 3.8);
note(46.5, 86, 0.120, 0.00, 4.2);
note(46.52, 90, 0.105, -0.20, 3.6);
note(46.55, 93, 0.095, 0.20, 3.4);
// The star-tide: 28 fast bells climbing and curling down again.
{
  const pattern = [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 8, 6, 7, 5, 6, 4, 5, 3, 4, 2, 3, 1, 2, 0, 1, 2, 3, 4];
  const n = pattern.length;
  for (let i = 0; i < n; i++) {
    const t = 47.0 + i * 0.235;
    const arc = 0.035 + 0.040 * Math.sin(Math.PI * i / (n - 1));
    const midi = PENTA[pattern[i]] + ((i > 8 && i < 21) ? 0 : 0);
    const pan = Math.sin(i * 1.71 + 0.4) * 0.55;
    note(t, midi, arc, pan, 1.8 + 0.9 * rnd(i + 40));
    if (i % 4 === 2) note(t + 0.018, midi - 12, arc * 0.45, -pan, 2.4);
  }
}
// Release: the sky settles into the opening chord again.
note(53.7, 86, 0.050, 0.10, 3.0);
note(54.5, 83, 0.044, -0.20, 2.8);
note(55.3, 81, 0.048, 0.20, 3.0);
note(56.1, 78, 0.044, -0.15, 3.0);
note(56.9, 76, 0.040, 0.15, 3.0);
note(57.7, 74, 0.044, -0.10, 3.2);
note(58.6, 69, 0.036, 0.10, 3.4);

const BLOOMS = [
  { t: 22.4, power: 1.0 },
  { t: 46.5, power: 1.35 },
];

// -----------------------------------------------------------------------------
//  Buffers
// -----------------------------------------------------------------------------
function makeNoise(ctx, seconds, channels = 1) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(channels, len, ctx.sampleRate);
  for (let c = 0; c < channels; c++) {
    const d = buf.getChannelData(c);
    let s = rnd(c * 13.7 + 2.1) * 1000;
    for (let i = 0; i < len; i++) {
      // xorshift-ish deterministic white noise
      s = (s * 16807 + 12345) % 2147483647;
      d[i] = (s / 1073741823.5) - 1;
    }
  }
  return buf;
}

function makeImpulse(ctx, seconds, decay) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let s = rnd(c * 7.3 + 0.9) * 5000 + 17;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      s = (s * 16807 + 12345) % 2147483647;
      const w = (s / 1073741823.5) - 1;
      lp += 0.36 * (w - lp);                       // darken the tail a little
      const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / 180));
      d[i] = lp * env;
    }
  }
  return buf;
}

// -----------------------------------------------------------------------------
//  Soundtrack
// -----------------------------------------------------------------------------
export class Soundtrack {
  constructor({ film = false, getTime = () => 0 } = {}) {
    this.film = !!film;
    this.getTime = getTime;
    this.ctx = null;
    this.started = false;
    this.armed = false;
    this.t0 = 0;
    this.nextCycle = 0;
    this.timer = null;
    this.poll = null;
    this.noiseBuf = null;
    this.contGain = null;
  }

  // --- public API -----------------------------------------------------------
  async start(elapsed = 0.0, autoplay = false) {
    const ctx = this._create();
    if (!ctx) return false;
    let ok = false;
    try {
      const p = ctx.resume().then(() => true).catch(() => false);
      const timeout = new Promise((res) => setTimeout(() => res(false), 420));
      ok = await Promise.race([p, timeout]);
    } catch (e) { ok = false; }
    if (!this.started && ctx.state === 'running') {
      this._begin(elapsed);
      return true;
    }
    this._arm();
    return false;
  }

  // Only listen for a gesture; do not create an AudioContext before the user
  // touches the page in normal (non-film) mode.
  armGesture() {
    this._arm();
  }

  // Called by app.js on pointerdown/keydown, and by our own gesture listeners.
  gesture() {
    if (this.started) return;
    const ctx = this.ctx || this._create();
    if (!ctx) return;
    const go = () => {
      if (!this.started && ctx.state === 'running') this._begin(this.getTime());
    };
    try { ctx.resume().then(go).catch(() => {}); } catch (e) {}
    if (ctx.state === 'running') go();
    this._arm();
  }

  // --- setup ----------------------------------------------------------------
  _arm() {
    if (this.armed) return;
    this.armed = true;
    const handler = () => this.gesture();
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', handler, { passive: true });
      window.addEventListener('keydown', handler);
      window.addEventListener('touchstart', handler, { passive: true });
    }
    // If autoplay was blocked in film mode, keep checking quietly; some browsers
    // unlock audio on their own shortly after load.
    if (this.film) {
      this.poll = setInterval(() => {
        if (this.started) { clearInterval(this.poll); this.poll = null; return; }
        if (this.ctx && this.ctx.state === 'running') {
          this._begin(this.getTime());
          clearInterval(this.poll); this.poll = null;
        }
      }, 250);
    }
  }

  _create() {
    if (this.ctx) return this.ctx;
    const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    let ctx;
    try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { return null; }
    this.ctx = ctx;
    this._buildGraph(ctx);
    this.noiseBuf = makeNoise(ctx, 4.0, 1);
    this._buildContinuous(ctx);
    return ctx;
  }

  _buildGraph(ctx) {
    this.master = ctx.createGain();
    this.master.gain.value = 0.80;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.knee.value = 20;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.008;
    comp.release.value = 0.28;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    // Long, dark hall reverb from a seeded noise impulse response.
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = makeImpulse(ctx, 3.2, 2.6);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.62;
    this.convolver.connect(this.wet);
    this.wet.connect(this.master);

    // Pad bus: dry + reverb send.
    this.padDry = ctx.createGain();  this.padDry.gain.value = 0.42;
    this.padSend = ctx.createGain(); this.padSend.gain.value = 0.46;
    this.padDry.connect(this.master);
    this.padSend.connect(this.convolver);
  }

  _surfLayer(ctx, out, { type, freq, q, gain, pan, lfo, floor = 0.5, sweep = 120 }) {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    let node = src;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    node.connect(f); node = f;
    if (type === 'bandpass') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = Math.min(3200, freq * 2.2); lp.Q.value = 0.4;
      node.connect(lp); node = lp;
    }
    const g = ctx.createGain();
    g.gain.value = gain * floor;
    node.connect(g);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan; g.connect(p); p.connect(out); }
    else g.connect(out);

    // slow swell (integer cycles per 60 s so the loop breathes in time)
    const lfoN = ctx.createOscillator(); lfoN.type = 'sine'; lfoN.frequency.value = lfo;
    const lfoG = ctx.createGain(); lfoG.gain.value = gain * (1 - floor) * 0.85;
    lfoN.connect(lfoG); lfoG.connect(g.gain); lfoN.start();
    // filter motion
    const lfoF = ctx.createOscillator(); lfoF.type = 'sine'; lfoF.frequency.value = lfo * 0.5;
    const lfoFG = ctx.createGain(); lfoFG.gain.value = sweep;
    lfoF.connect(lfoFG); lfoFG.connect(f.frequency); lfoF.start();
    src.start();
  }

  _buildContinuous(ctx) {
    this.contGain = ctx.createGain();
    this.contGain.gain.value = 0.0001;
    this.contGain.connect(this.master);

    // --- Surf: three layered, slowly breathing noise bands.
    this._surfLayer(ctx, this.contGain, { type: 'lowpass', freq: 430, q: 0.35, gain: 0.32, pan: -0.35, lfo: 8 / 60, floor: 0.48, sweep: 120 });
    this._surfLayer(ctx, this.contGain, { type: 'bandpass', freq: 760, q: 0.45, gain: 0.13, pan: 0.38, lfo: 11 / 60, floor: 0.35, sweep: 180 });
    this._surfLayer(ctx, this.contGain, { type: 'highpass', freq: 2300, q: 0.4, gain: 0.022, pan: 0.15, lfo: 5 / 60, floor: 0.45, sweep: 280 });

    // --- Low drone: B1 + F#2, a fifth that sits kindly under every chord.
    const droneLP = ctx.createBiquadFilter();
    droneLP.type = 'lowpass'; droneLP.frequency.value = 190; droneLP.Q.value = 0.4;
    const droneG = ctx.createGain();
    droneG.gain.value = 0.11;
    droneLP.connect(droneG); droneG.connect(this.contGain);
    const d1 = ctx.createOscillator(); d1.type = 'sine'; d1.frequency.value = mtof(35);  // B1
    const d2 = ctx.createOscillator(); d2.type = 'sine'; d2.frequency.value = mtof(42);  // F#2
    const d1g = ctx.createGain(); d1g.gain.value = 0.62;
    const d2g = ctx.createGain(); d2g.gain.value = 0.34;
    d1.connect(d1g); d1g.connect(droneLP);
    d2.connect(d2g); d2g.connect(droneLP);
    // slow tremolo for the drone
    const tl = ctx.createOscillator(); tl.type = 'sine'; tl.frequency.value = 3 / 60;
    const tlg = ctx.createGain(); tlg.gain.value = 0.035;
    tl.connect(tlg); tlg.connect(droneG.gain);
    d1.start(); d2.start(); tl.start();
  }

  // --- scheduling -----------------------------------------------------------
  _begin(elapsed) {
    if (this.started) return;
    this.started = true;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.t0 = now + 0.08 - elapsed;     // ctx time at song time 0
    const cg = this.contGain.gain;
    cg.cancelScheduledValues(now);
    cg.setValueAtTime(Math.max(0.0001, cg.value), now);
    cg.linearRampToValueAtTime(1.0, now + 2.2);
    this.nextCycle = 0;
    this._scheduleCycle(0);
    this._scheduleCycle(1);
    this.nextCycle = 2;
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this._tick(), 3000);
  }

  _tick() {
    if (!this.started || !this.ctx) return;
    const songNow = this.ctx.currentTime - this.t0;
    while (this.nextCycle * LOOP < songNow + 75) {
      this._scheduleCycle(this.nextCycle);
      this.nextCycle++;
    }
  }

  _scheduleCycle(k) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const c0 = this.t0 + k * LOOP;
    if (c0 + LOOP < now - 4) return;

    // Chords
    for (const ch of CHORDS) this._schedulePad(c0 + ch.t, ch.dur, ch.notes, now);

    // Bells
    for (const b of BELLS) {
      const at = c0 + b.t;
      if (at < now + 0.02) continue;
      this._bell(at, b.m, b.g, b.p, b.d);
    }

    // Footsteps in the two walking passages (gait period 1.06 s, two plants per cycle).
    const walks = [[8.8, 19.0], [36.2, 51.0]];
    for (const [wa, wb] of walks) {
      const n0 = Math.ceil(wa / 0.53), n1 = Math.floor(wb / 0.53);
      for (let n = n0; n <= n1; n++) {
        const at = c0 + n * 0.53;
        if (at < now + 0.03) continue;
        this._footstep(at, n % 2 === 0, n);
      }
    }

    // Blooms
    for (const bl of BLOOMS) {
      const at = c0 + bl.t;
      if (at > now + 0.04) this._boom(at, bl.power);
      this._shimmerSwell(c0 + bl.t, bl.power, now);
    }
  }

  _schedulePad(tStart, dur, notes, now) {
    const ctx = this.ctx;
    const start = Math.max(tStart, now + 0.04);
    const offset = start - tStart;
    if (offset > dur * 0.70) return;
    const attack = offset > 0.08 ? 0.9 : 2.5;
    const rel = 2.9;
    const sustainEnd = Math.max(start + 0.8, tStart + dur);
    const endTime = sustainEnd + rel;

    for (let i = 0; i < notes.length; i++) {
      const f = mtof(notes[i]);
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 780 + i * 170;
      filt.Q.value = 0.55;
      const g = ctx.createGain();
      const amp = (0.030 - i * 0.0018) * (i === 0 ? 1.18 : 1.0);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(amp, start + attack);
      g.gain.linearRampToValueAtTime(amp * 0.80, sustainEnd);
      g.gain.linearRampToValueAtTime(0.0001, endTime);
      filt.connect(g);
      g.connect(this.padDry);
      g.connect(this.padSend);
      // sawtooth body + triangle sheen, detuned a few cents apart
      for (const [type, det, lvl] of [['sawtooth', -5, 0.45], ['triangle', 6, 0.90]]) {
        const o = ctx.createOscillator();
        o.type = type; o.frequency.value = f; o.detune.value = det;
        const og = ctx.createGain(); og.gain.value = lvl;
        o.connect(og); og.connect(filt);
        o.start(start); o.stop(endTime + 0.05);
      }
      // A quiet sine an octave up adds air without extra filter work.
      if (i >= notes.length - 2) {
        const o = ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = f * 2.0;
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.0001, start);
        og.gain.linearRampToValueAtTime(amp * 0.20, start + attack + 0.8);
        og.gain.linearRampToValueAtTime(0.0001, endTime);
        o.connect(og); og.connect(this.padDry);
        o.start(start); o.stop(endTime + 0.05);
      }
    }
    // soft sub root under each chord
    const root = mtof(notes[0] - 12);
    if (root > 28) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = root;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.050, start + attack);
      g.gain.linearRampToValueAtTime(0.032, sustainEnd);
      g.gain.linearRampToValueAtTime(0.0001, endTime);
      o.connect(g); g.connect(this.padDry);
      o.start(start); o.stop(endTime + 0.05);
    }
  }

  // FM celesta-like bell: sine carrier, fast-decaying inharmonic modulator.
  _bell(at, midi, gain, pan, decay) {
    const ctx = this.ctx;
    const f = mtof(midi);
    const out = ctx.createGain();
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan; out.connect(p); p.connect(this.master); }
    else out.connect(this.master);
    const send = ctx.createGain(); send.gain.value = 0.85;
    if (p) p.connect(send); else out.connect(send);
    send.connect(this.convolver);

    const car = ctx.createOscillator(); car.type = 'sine'; car.frequency.value = f;
    const mod = ctx.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * 3.5;
    const modG = ctx.createGain();
    modG.gain.setValueAtTime(f * 1.45, at);
    modG.gain.exponentialRampToValueAtTime(Math.max(1, f * 0.04), at + decay * 0.42);
    mod.connect(modG); modG.connect(car.frequency);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(gain, at + 0.006);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 0.34), at + decay * 0.34);
    env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    car.connect(env); env.connect(out);

    // octave partial for a glassy upper sparkle
    const part = ctx.createOscillator(); part.type = 'sine'; part.frequency.value = f * 2.0;
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.0001, at);
    pg.gain.linearRampToValueAtTime(gain * 0.17, at + 0.006);
    pg.gain.exponentialRampToValueAtTime(0.0001, at + decay * 0.55);
    part.connect(pg); pg.connect(out);

    car.start(at); mod.start(at); part.start(at);
    car.stop(at + decay + 0.05); mod.stop(at + decay + 0.05); part.stop(at + decay + 0.05);
  }

  _footstep(at, low, index) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    const f0 = low ? 96 : 118;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.55, at + 0.11);
    const g = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = low ? 0.10 : 0.22; o.connect(g); g.connect(pan); pan.connect(this.master); }
    else { o.connect(g); g.connect(this.master); }
    const send = ctx.createGain(); send.gain.value = 0.25;
    if (pan) pan.connect(send); else g.connect(send);
    send.connect(this.convolver);
    const amp = 0.028 + 0.006 * rnd(index + 3.7);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(amp, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.13);
    o.start(at); o.stop(at + 0.15);
  }

  _boom(at, power) {
    const ctx = this.ctx;
    // soft sub drop
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(76, at);
    o.frequency.exponentialRampToValueAtTime(38, at + 1.15);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(0.24 * power, at + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 1.9);
    o.connect(g); g.connect(this.master);
    const send = ctx.createGain(); send.gain.value = 0.18; g.connect(send); send.connect(this.convolver);
    o.start(at); o.stop(at + 2.0);

    // gentle body knock
    const o2 = ctx.createOscillator(); o2.type = 'triangle';
    o2.frequency.setValueAtTime(150, at);
    o2.frequency.exponentialRampToValueAtTime(82, at + 0.22);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, at);
    g2.gain.linearRampToValueAtTime(0.06 * power, at + 0.012);
    g2.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
    o2.connect(g2); g2.connect(this.master);
    o2.start(at); o2.stop(at + 0.5);
  }

  // Filtered-noise breath that rushes in before each bloom, peaks on the click,
  // then opens into a high shimmer and fades.
  _shimmerSwell(at, power, now) {
    const ctx = this.ctx;
    const pre = 2.3, post = 2.8;
    const start = at - pre;
    if (start + pre + post < now) return;
    const s = Math.max(start, now + 0.03);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 0.6;
    bp.frequency.setValueAtTime(240, s);
    bp.frequency.exponentialRampToValueAtTime(1700 * (0.85 + 0.2 * power), at);
    bp.frequency.exponentialRampToValueAtTime(520, at + post);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 190;
    const g = ctx.createGain();
    const peak = 0.050 * power;
    g.gain.setValueAtTime(0.0001, s);
    if (at > s + 0.05) g.gain.exponentialRampToValueAtTime(peak, at - 0.05);
    else g.gain.linearRampToValueAtTime(peak, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + post);
    src.connect(bp); bp.connect(hp); hp.connect(g);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) {
      p.pan.setValueAtTime(0.45, s);
      p.pan.linearRampToValueAtTime(-0.35, at + post);
      g.connect(p); p.connect(this.master);
      const send = ctx.createGain(); send.gain.value = 0.55;
      p.connect(send); send.connect(this.convolver);
    } else {
      g.connect(this.master);
      const send = ctx.createGain(); send.gain.value = 0.55; g.connect(send); send.connect(this.convolver);
    }
    src.start(s); src.stop(at + post + 0.08);
  }
}

// -----------------------------------------------------------------------------
//  Development aid: render the 60 s score offline (not used by the page).
// -----------------------------------------------------------------------------
export async function renderOffline(seconds = 60.0, sampleRate = 48000) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const off = new OAC(2, Math.floor(sampleRate * seconds), sampleRate);
  const st = new Soundtrack({ film: true });
  st.ctx = off;
  st._buildGraph(off);
  st.noiseBuf = makeNoise(off, 4.0, 1);
  st._buildContinuous(off);
  st.contGain.gain.value = 1.0;
  st.t0 = 0.05;
  st.started = true;
  st._scheduleCycle(0);
  st._scheduleCycle(1);
  return await off.startRendering();
}
