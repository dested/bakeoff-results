// Procedural soundscape: ambient colony hum, skittering activity, jam tension,
// and chimes when the load clears each slit. No external assets, no network.

function makeNoiseBuffer(ctx, seconds, brown) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else d[i] = w;
  }
  return buf;
}

function makeImpulse(ctx, seconds, decay) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (1 - Math.exp(-i / 200));
    }
  }
  return buf;
}

const SCALE = [0, 3, 5, 7, 10, 12, 15, 17]; // D minor pentatonic-ish
function noteFreq(semi, base = 293.66) { return base * Math.pow(2, semi / 12); }

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.ready = false;
    this.volume = 0.9;
    this.lastThrough = 0;
    this.wasJammed = false;
    this.wasDone = false;
    this.simRef = null;
    this.stepPhase = 0;
    this.tickCount = 0;
    this.time = 0;
  }

  init() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: "playback" });
    } catch (e) { return; }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? this.volume : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.35;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    // reverb bus
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = makeImpulse(ctx, 2.8, 2.6);
    this.wet = ctx.createGain(); this.wet.gain.value = 0.32;
    this.reverb.connect(this.wet); this.wet.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 1;
    this.musicBus.connect(this.master);
    this.musicBus.connect(this.reverb);

    // ---- ambient pad ----
    this.padGain = ctx.createGain(); this.padGain.gain.value = 0.0001;
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = "lowpass"; this.padFilter.frequency.value = 480; this.padFilter.Q.value = 0.6;
    this.padGain.connect(this.padFilter); this.padFilter.connect(this.musicBus);
    const padNotes = [36.71, 73.42, 110.0, 146.83, 174.61, 220.0]; // D1 D2 A2 D3 F3 A3
    const padGains = [0.22, 0.30, 0.24, 0.20, 0.12, 0.08];
    this.padOsc = [];
    padNotes.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? "sine" : "triangle";
      o.frequency.value = f;
      o.detune.value = (i % 2 ? 1 : -1) * (2 + i);
      const g = ctx.createGain(); g.gain.value = padGains[i] * 0.35;
      o.connect(g); g.connect(this.padGain);
      o.start();
      this.padOsc.push(o);
    });
    // pad filter LFO
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.055;
    const lfoG = ctx.createGain(); lfoG.gain.value = 190;
    lfo.connect(lfoG); lfoG.connect(this.padFilter.frequency); lfo.start();
    // slow gain LFO
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.09;
    const lfo2G = ctx.createGain(); lfo2G.gain.value = 0.28;
    const padLevel = ctx.createGain(); padLevel.gain.value = 0.62;
    lfo2.connect(lfo2G); lfo2G.connect(padLevel.gain); lfo2.start();
    this.padLevel = padLevel;
    this.padGain.disconnect(); this.padGain.connect(padLevel); padLevel.connect(this.padFilter);

    // ---- air / room noise ----
    const air = ctx.createBufferSource();
    air.buffer = makeNoiseBuffer(ctx, 3, true); air.loop = true;
    const airF = ctx.createBiquadFilter(); airF.type = "lowpass"; airF.frequency.value = 520;
    const airG = ctx.createGain(); airG.gain.value = 0.10;
    air.connect(airF); airF.connect(airG); airG.connect(this.master);
    air.start();
    this.airG = airG;

    // ---- rustle of feet (follows load motion) ----
    const rus = ctx.createBufferSource();
    rus.buffer = makeNoiseBuffer(ctx, 2.5, false); rus.loop = true;
    const rusF = ctx.createBiquadFilter(); rusF.type = "bandpass"; rusF.frequency.value = 2600; rusF.Q.value = 0.7;
    const rusF2 = ctx.createBiquadFilter(); rusF2.type = "highpass"; rusF2.frequency.value = 1100;
    this.rustleG = ctx.createGain(); this.rustleG.gain.value = 0.0;
    rus.connect(rusF); rusF.connect(rusF2); rusF2.connect(this.rustleG); this.rustleG.connect(this.master);
    rus.start();
    // slow random flutter on the rustle
    const fl = ctx.createOscillator(); fl.type = "sawtooth"; fl.frequency.value = 5.2;
    const flG = ctx.createGain(); flG.gain.value = 0.25;
    const flTarget = ctx.createGain(); flTarget.gain.value = 0.6;
    fl.connect(flG); flG.connect(flTarget.gain);
    const rusMod = ctx.createGain(); rusMod.gain.value = 0.6; // baseline set by update
    // (keep simple: rustleG is modulated in update)

    // ---- jam tension drone ----
    this.tensionG = ctx.createGain(); this.tensionG.gain.value = 0.0001;
    const tF = ctx.createBiquadFilter(); tF.type = "lowpass"; tF.frequency.value = 190; tF.Q.value = 1.2;
    this.tensionG.connect(tF); tF.connect(this.master);
    this.tensionOsc = [];
    for (const [f, g, type] of [[55.0, 0.5, "sawtooth"], [82.41, 0.32, "triangle"], [110.3, 0.16, "sine"]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = Math.random() * 8 - 4;
      const og = ctx.createGain(); og.gain.value = g;
      o.connect(og); og.connect(this.tensionG); o.start();
      this.tensionOsc.push(o);
    }
    const tl = ctx.createOscillator(); tl.frequency.value = 2.1;
    const tlg = ctx.createGain(); tlg.gain.value = 0.0045;
    tl.connect(tlg); tlg.connect(this.tensionG.gain); tl.start();

    // ---- done warmth ----
    this.ready = true;
    this.setPad(0.055, 1.2);
  }

  resume() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state !== "running") {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.08);
  }

  setPad(level, tc = 0.8) {
    if (!this.ready) return;
    this.padGain.gain.setTargetAtTime(Math.max(0.0001, level), this.ctx.currentTime, tc);
  }

  tone(freq, when, dur, gain, type = "sine", send = 0.7) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = "sine"; o2.frequency.value = freq * 2.003;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    const g2 = ctx.createGain(); g2.gain.value = 0.22;
    o.connect(g); o2.connect(g2); g2.connect(g);
    const dry = ctx.createGain(); dry.gain.value = 1 - send * 0.6;
    const wet = ctx.createGain(); wet.gain.value = send;
    g.connect(dry); g.connect(wet);
    dry.connect(this.master); wet.connect(this.reverb);
    o.start(when); o2.start(when);
    o.stop(when + dur + 0.1); o2.stop(when + dur + 0.1);
  }

  noiseBurst(when, dur, gain, freq, q = 0.8) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = makeNoiseBuffer(ctx, dur + 0.1, false);
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(when); src.stop(when + dur + 0.1);
  }

  playSlit(which) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.04;
    if (which === 1) {
      const seq = [7, 12, 15];
      seq.forEach((s, i) => this.tone(noteFreq(s), t + i * 0.1, 2.2, 0.15, "sine", 0.8));
      this.noiseBurst(t, 0.5, 0.05, 3200, 0.6);
    } else {
      const seq = [12, 15, 19, 24, 27];
      seq.forEach((s, i) => this.tone(noteFreq(s), t + i * 0.085, 3.0, 0.14, "sine", 0.85));
      this.tone(noteFreq(-12), t, 3.4, 0.13, "triangle", 0.5);
      this.noiseBurst(t, 0.8, 0.07, 4200, 0.6);
    }
  }

  playDone() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.05;
    // D major bloom
    [2, 9, 14, 18, 21, 26].forEach((s, i) => {
      const f = noteFreq(s, 220);
      this.tone(f, t + i * 0.07, 4.5, i === 0 ? 0.16 : 0.10, "sine", 0.9);
      this.tone(f * 2, t + i * 0.07 + 0.01, 2.2, 0.035, "sine", 0.9);
    });
    this.tone(73.42, t, 5.0, 0.12, "triangle", 0.5);
    this.noiseBurst(t + 0.1, 1.4, 0.05, 5200, 0.5);
  }

  playJamEnter() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.tone(73.42, t, 1.2, 0.08, "triangle", 0.5);
  }

  playReset() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.35, 0.05, 900, 0.5);
    this.tone(noteFreq(0, 220), t, 0.9, 0.06, "sine", 0.7);
  }

  update(sim, dtReal) {
    this.time += dtReal;
    if (!this.ready) return;
    if (this.ctx.state === "running" && dtReal > 0) {
      // (nothing needed; scheduling handled by setTargetAtTime)
    }
    if (sim !== this.simRef) {
      this.simRef = sim;
      this.lastThrough = sim.through;
      this.wasJammed = !!sim.jammed;
      this.wasDone = !!sim.done;
    }
    const now = this.ctx.currentTime;
    // events
    if (sim.through > this.lastThrough) {
      for (let k = this.lastThrough + 1; k <= sim.through; k++) this.playSlit(k);
      this.lastThrough = sim.through;
    } else if (sim.through < this.lastThrough) {
      this.lastThrough = sim.through;
    }
    if (sim.jammed && !this.wasJammed) this.playJamEnter();
    this.wasJammed = !!sim.jammed;
    if (sim.done && !this.wasDone) this.playDone();
    this.wasDone = !!sim.done;

    // continuous layers
    const speed = Math.hypot(sim.load.vx, sim.load.vy);
    let pulling = 0;
    for (const a of sim.ants) if (a.mode === "grip") pulling += Math.min(1, a.pull);
    const pullFrac = pulling / Math.max(1, sim.ants.length);
    const activity = Math.min(1, speed / 0.55) * (0.45 + 0.55 * pullFrac);
    const targetRustle = sim.done ? 0.004 : 0.006 + activity * 0.05;
    this.rustleG.gain.setTargetAtTime(targetRustle, now, 0.25);
    // tension swells while jammed, eases off through the slit
    const targetTension = (sim.jammed && !sim.done) ? 0.085 : 0.0001;
    this.tensionG.gain.setTargetAtTime(targetTension, now, sim.jammed ? 0.9 : 0.5);
    // pad grows a touch with colony size and after completion
    const base = 0.04 + 0.0009 * Math.min(sim.ants.length, 60) + (sim.done ? 0.035 : 0) + (sim.jammed ? 0.012 : 0);
    this.padGain.gain.setTargetAtTime(base, now, 0.8);

    // skittering step ticks following load motion
    if (!sim.done && sim._audioMove === undefined) sim._audioMove = 0;
    if (sim._audioMove !== undefined) {
      const moved = Math.hypot(sim.load.x - (sim._audioLastX ?? sim.load.x), sim.load.y - (sim._audioLastY ?? sim.load.y));
      sim._audioLastX = sim.load.x; sim._audioLastY = sim.load.y;
      sim._audioMove += moved;
      if (sim._audioMove > 0.11) {
        sim._audioMove = 0;
        this.tickCount++;
        const jitter = (Math.random() - 0.5) * 900;
        this.noiseBurst(now + Math.random() * 0.02, 0.05 + Math.random() * 0.04, 0.02 + 0.03 * activity, 2100 + jitter, 1.4);
        if (this.tickCount % 4 === 0) {
          this.tone(noteFreq(SCALE[this.tickCount % SCALE.length], 146.83), now + 0.01, 0.5, 0.018, "triangle", 0.9);
        }
      }
    }
  }
}
