// Fully synthesised WebAudio score: water bed, drips, solve chime, transitions.

function makeNoiseBuffer(ctx, seconds = 2) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.0990460;
    b1 = 0.96300 * b1 + white * 0.2965164;
    b2 = 0.57000 * b2 + white * 1.0526913;
    d[i] = (b0 + b1 + b2 + white * 0.1848) * 0.22;
  }
  return buf;
}

export class Audio {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.muted = false;
    this.flow = 0;
    this.level = 0.85;
    this._nextDrip = 0;
  }

  start() {
    if (this.started) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) {
      return;
    }
    const ctx = this.ctx;
    this.started = true;

    this.master = ctx.createGain();
    this.master.gain.value = 0.0001;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.006;
    comp.release.value = 0.22;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    // simple stereo space
    this.bus = ctx.createGain();
    this.bus.gain.value = 1;
    const dlyL = ctx.createDelay(1.0);
    dlyL.delayTime.value = 0.19;
    const dlyR = ctx.createDelay(1.0);
    dlyR.delayTime.value = 0.263;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.30;
    this.bus.connect(dlyL);
    this.bus.connect(dlyR);
    dlyL.connect(fb); dlyR.connect(fb);
    fb.connect(dlyL);
    const panL = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const panR = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panL && panR) {
      panL.pan.value = -0.5; panR.pan.value = 0.5;
      dlyL.connect(panL); dlyR.connect(panR);
      panL.connect(wet); panR.connect(wet);
    } else {
      dlyL.connect(wet); dlyR.connect(wet);
    }
    wet.connect(this.master);
    this.bus.connect(this.master);

    this.noiseBuf = makeNoiseBuffer(ctx, 2.5);

    this._buildBed();
    this._rise(2.5);
  }

  _rise(sec) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(0.0001, t);
    this.master.gain.exponentialRampToValueAtTime(this.muted ? 0.0001 : this.level, t + sec);
  }

  _buildBed() {
    const ctx = this.ctx;
    // low drone
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.10;
    this.droneGain.connect(this.master);
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 55;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 82.5;
    const o3 = ctx.createOscillator(); o3.type = 'triangle'; o3.frequency.value = 110.3;
    const g3 = ctx.createGain(); g3.gain.value = 0.25;
    o1.connect(this.droneGain); o2.connect(this.droneGain); o3.connect(g3); g3.connect(this.droneGain);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
    const lfoG = ctx.createGain(); lfoG.gain.value = 6;
    lfo.connect(lfoG); lfoG.connect(o2.frequency);
    o1.start(); o2.start(); o3.start(); lfo.start();

    // water body: brown noise through a moving bandpass
    this.waterSrc = ctx.createBufferSource();
    this.waterSrc.buffer = this.noiseBuf;
    this.waterSrc.loop = true;
    this.waterBP = ctx.createBiquadFilter();
    this.waterBP.type = 'bandpass';
    this.waterBP.frequency.value = 420;
    this.waterBP.Q.value = 0.8;
    this.waterHP = ctx.createBiquadFilter();
    this.waterHP.type = 'highpass';
    this.waterHP.frequency.value = 120;
    this.waterGain = ctx.createGain();
    this.waterGain.gain.value = 0.0001;
    this.waterSrc.connect(this.waterHP);
    this.waterHP.connect(this.waterBP);
    this.waterBP.connect(this.waterGain);
    this.waterGain.connect(this.master);
    this.waterGain.connect(this.bus);
    this.waterSrc.start();

    // high shimmer layer
    this.shimSrc = ctx.createBufferSource();
    this.shimSrc.buffer = this.noiseBuf;
    this.shimSrc.loop = true;
    this.shimBP = ctx.createBiquadFilter();
    this.shimBP.type = 'bandpass';
    this.shimBP.frequency.value = 2600;
    this.shimBP.Q.value = 1.6;
    this.shimGain = ctx.createGain();
    this.shimGain.gain.value = 0.0001;
    this.shimSrc.connect(this.shimBP);
    this.shimBP.connect(this.shimGain);
    this.shimGain.connect(this.master);
    this.shimSrc.start();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(m ? 0.0001 : this.level, t, 0.15);
  }

  /** flow: 0..1 how hard the water is moving */
  setFlow(flow, pouring) {
    if (!this.ctx) return;
    this.flow = flow;
    const t = this.ctx.currentTime;
    const f = Math.max(0, Math.min(1, flow));
    this.waterGain.gain.setTargetAtTime(0.02 + f * 0.30 + (pouring ? 0.10 : 0), t, 0.25);
    this.waterBP.frequency.setTargetAtTime(280 + f * 900, t, 0.4);
    this.shimGain.gain.setTargetAtTime(0.004 + f * 0.035, t, 0.35);
    this.shimBP.frequency.setTargetAtTime(1800 + f * 2600, t, 0.5);
    this.droneGain.gain.setTargetAtTime(0.07 + f * 0.07, t, 0.6);
  }

  _env(node, t, a, d, peak) {
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  drip(pitch = 1) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    const f0 = 420 * pitch * (0.8 + Math.random() * 0.5);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + 0.13);
    const g = ctx.createGain();
    this._env(g, t, 0.004, 0.16, 0.16);
    o.connect(g); g.connect(this.master); g.connect(this.bus);
    o.start(t); o.stop(t + 0.25);
  }

  tickDrip(dt, flow) {
    if (!this.ctx || this.muted) return;
    this._nextDrip -= dt;
    if (this._nextDrip <= 0) {
      this._nextDrip = 0.16 + Math.random() * (1.4 - flow);
      if (Math.random() < 0.35 + flow * 0.5) this.drip(0.7 + Math.random() * 1.6);
    }
  }

  solve() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
    notes.forEach((f, i) => {
      const t = t0 + i * 0.085;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = f * 2.004;
      const g = ctx.createGain();
      const g2 = ctx.createGain();
      g2.gain.value = 0.22;
      this._env(g, t, 0.012, 1.5 - i * 0.12, 0.16);
      this._env(g2, t, 0.01, 0.7, 0.05);
      o.connect(g); o2.connect(g2); g2.connect(g);
      g.connect(this.master); g.connect(this.bus);
      o.start(t); o2.start(t); o.stop(t + 2.0); o2.stop(t + 1.2);
    });
    // sub swell
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(70, t0);
    sub.frequency.exponentialRampToValueAtTime(140, t0 + 1.2);
    const sg = ctx.createGain();
    this._env(sg, t0, 0.25, 1.6, 0.22);
    sub.connect(sg); sg.connect(this.master);
    sub.start(t0); sub.stop(t0 + 2.2);
  }

  whoosh(dur = 1.6) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(180, t);
    bp.frequency.exponentialRampToValueAtTime(3200, t + dur * 0.55);
    bp.frequency.exponentialRampToValueAtTime(220, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.20, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(this.master); g.connect(this.bus);
    src.start(t); src.stop(t + dur + 0.1);

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(120, t);
    thump.frequency.exponentialRampToValueAtTime(38, t + 0.5);
    const tg = ctx.createGain();
    this._env(tg, t, 0.01, 0.6, 0.3);
    thump.connect(tg); tg.connect(this.master);
    thump.start(t); thump.stop(t + 0.8);
  }

  click() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = 1400;
    const g = ctx.createGain();
    this._env(g, t, 0.002, 0.05, 0.05);
    const f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 800;
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.09);
  }
}