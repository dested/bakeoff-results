// All sound is synthesised here and driven by what the water is actually doing.

const CHORDS = [
  [38, 57, 64, 65, 72], // Dm9
  [34, 53, 62, 65, 69], // Bbmaj7
  [41, 57, 60, 64, 72], // Fmaj7
  [36, 55, 62, 64, 69], // C6/9
];
const SOLVED_CHORDS = [
  [38, 57, 62, 66, 73], // Dmaj7
  [43, 59, 62, 66, 74], // Gmaj7
];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.solved = false;
    this.nextChord = 0;
    this.chordIndex = 0;
  }

  start() {
    if (this.ctx) {
      this.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1.5, ctx.currentTime, 0.4);
    this.master.connect(comp);

    // Pink-ish noise loop shared by the water voices.
    const len = ctx.sampleRate * 5;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16;
      }
    }
    this.noise = buf;
    const voice = (type, freq, q, offset) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      const p = ctx.createStereoPanner();
      src.connect(f).connect(g).connect(p).connect(this.master);
      src.start(0, offset);
      return { f, g, p };
    };
    this.stream = voice('bandpass', 1100, 0.7, 0);
    this.rumble = voice('lowpass', 260, 0.8, 1.3);
    this.wash = voice('bandpass', 520, 0.5, 2.6);
    this.fizz = voice('highpass', 3800, 0.5, 3.9);

    // A small stereo delay gives the pad and drops some space.
    this.echo = ctx.createGain();
    this.echo.gain.value = 0.5;
    const left = ctx.createDelay(1);
    const right = ctx.createDelay(1);
    left.delayTime.value = 0.31;
    right.delayTime.value = 0.43;
    const fb = ctx.createGain();
    fb.gain.value = 0.34;
    const pl = ctx.createStereoPanner();
    const pr = ctx.createStereoPanner();
    pl.pan.value = -0.7;
    pr.pan.value = 0.7;
    this.echo.connect(left);
    left.connect(pl).connect(this.master);
    left.connect(right);
    right.connect(pr).connect(this.master);
    right.connect(fb).connect(left);
    this.nextChord = ctx.currentTime + 0.1;
    this.resume();
  }

  resume() {
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 1.5, this.ctx.currentTime, 0.1);
  }

  _tone(freq, when, attack, dur, gain, type = 'sine', pan = 0, sweep = 1, send = 0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    if (sweep !== 1) o.frequency.exponentialRampToValueAtTime(freq * sweep, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(this.master);
    if (send) {
      const s = ctx.createGain();
      s.gain.value = send;
      p.connect(s).connect(this.echo);
    }
    o.start(when);
    o.stop(when + dur + 0.05);
  }

  // One air bubble: a decaying sine whose pitch rises as it surfaces.
  bubble(pan, size) {
    const f = 260 + Math.pow(1 - size, 2) * 1500 + Math.random() * 120;
    const when = this.ctx.currentTime + Math.random() * 0.08;
    this._tone(f, when, 0.004, 0.035 + size * 0.09, 0.018 + size * 0.04, 'sine', pan, 1.7 + Math.random() * 0.5, 0.15);
  }

  solvedChime() {
    if (!this.ctx) return;
    this.solved = true;
    const t = this.ctx.currentTime + 0.05;
    [62, 66, 69, 73, 74, 78, 81, 86].forEach((m, i) => {
      this._tone(hz(m), t + i * 0.11, 0.01, 2.4 - i * 0.1, 0.075, 'sine', -0.5 + i / 7, 1, 0.6);
      this._tone(hz(m) * 2.001, t + i * 0.11, 0.01, 1.2, 0.018, 'sine', 0.5 - i / 7, 1, 0.6);
    });
    this.nextChord = t;
    this.chordIndex = 0;
  }

  crash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(62, t, 0.05, 2.6, 0.5, 'sine', 0, 0.55);
    this._tone(93, t, 0.02, 1.4, 0.2, 'triangle', 0, 0.5);
    this.surge = t + 3.5;
  }

  reset() {
    this.solved = false;
    this.surge = 0;
  }

  // s: {flow 0..1, pour 0..1, impacts per second, pan -1..1, fill 0..1}
  update(s) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state !== 'running') {
      this.resume();
      return;
    }
    const t = ctx.currentTime;
    const surge = this.surge && t < this.surge ? (this.surge - t) / 3.5 : 0;
    const set = (param, v) => param.setTargetAtTime(v, t, 0.18);
    set(this.stream.g.gain, s.pour * 0.3);
    set(this.stream.f.frequency, 850 + s.pour * 500 + Math.sin(t * 7.3) * 90);
    set(this.stream.p.pan, s.pourPan);
    set(this.rumble.g.gain, Math.min(0.75, s.flow * 0.55 + surge * 0.8));
    set(this.wash.g.gain, Math.min(0.5, s.flow * 0.3 + Math.min(s.fill, 1) * 0.06 + surge * 0.5));
    set(this.wash.f.frequency, 420 + Math.sin(t * 1.7) * 110 + surge * 500);
    set(this.fizz.g.gain, Math.min(0.2, s.impacts * 0.00012 + surge * 0.14));
    set(this.fizz.p.pan, s.pan);

    const rate = Math.min(2.6, s.impacts * 0.004 + s.flow * 1.2 + s.pour * 0.6 + surge * 3);
    let n = rate + Math.random() - 0.5;
    while (n > 0.5) {
      this.bubble(Math.max(-1, Math.min(1, s.pan + (Math.random() - 0.5) * 0.9)), Math.random());
      n -= 1;
    }

    // Slow pad underneath.
    if (t + 0.3 > this.nextChord) {
      const set_ = this.solved ? SOLVED_CHORDS : CHORDS;
      const chord = set_[this.chordIndex++ % set_.length];
      const when = Math.max(t, this.nextChord);
      chord.forEach((m, i) => {
        const g = i === 0 ? 0.085 : 0.032;
        this._tone(hz(m), when, 2.2, 8.5, g, i === 0 ? 'sine' : 'triangle', (i - 2) * 0.28, 1, 0.25);
        if (i > 0) this._tone(hz(m) * 1.004, when, 2.6, 8.2, g * 0.55, 'sine', (2 - i) * 0.3, 1);
      });
      if (this.solved) {
        chord.slice(1).forEach((m, i) => this._tone(hz(m + 12), when + 0.5 + i * 0.5, 0.01, 1.8, 0.035, 'sine', (i - 1.5) * 0.4, 1, 0.7));
      }
      this.nextChord = when + 7;
    }
  }
}
