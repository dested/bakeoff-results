export class AudioEngine {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  enabled = true;
  private noise: AudioBuffer | null = null;

  private step = 0;
  private nextNote = 0;
  private resumeTimer: number | null = null;

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor({ latencyHint: 'interactive' });
      this.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 6;
      const master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.master = master;
      const len = Math.floor(ctx.sampleRate * 0.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let s = 12345;
      for (let i = 0; i < len; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; d[i] = (s / 2147483648) * 0.6; }
      this.noise = buf;
      void ctx.resume();
      this.nextNote = ctx.currentTime + 0.08;
      window.setInterval(() => this.scheduleMusic(), 70);
      this.resumeTimer = window.setInterval(() => {
        if (ctx.state === 'running') { if (this.resumeTimer !== null) clearInterval(this.resumeTimer); this.resumeTimer = null; }
        else void ctx.resume();
      }, 400);
      const kick = () => { if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume(); };
      document.addEventListener('pointerdown', kick);
      document.addEventListener('keydown', kick);
    } catch { this.ctx = null; }
  }

  setEnabled(v: boolean) {
    this.enabled = v;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v ? 0.5 : 0, this.ctx.currentTime, 0.05);
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, sweep = 0, delay = 0) {
    const ctx = this.ctx, m = this.master;
    if (!ctx || !m || !this.enabled) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (sweep) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + sweep), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(m);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private hiss(dur: number, gain: number, freq: number, sweep = 0) {
    const ctx = this.ctx, m = this.master;
    if (!ctx || !m || !this.enabled || !this.noise) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(50, freq + sweep), t + dur);
    f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(m);
    src.start(t); src.stop(t + dur);
  }

  private scheduleMusic() {
    const ctx = this.ctx, m = this.master;
    if (!ctx || !m || !this.enabled || ctx.state !== 'running') return;
    const scale = [55, 82.41, 110, 164.81, 220, 329.63, 440, 659.25];
    const bass = [55, 55, 82.41, 55, 65.41, 65.41, 82.41, 49];
    while (this.nextNote < ctx.currentTime + 0.2) {
      const i = this.step % 8;
      const t = this.nextNote;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(bass[i], t);
      const fg = ctx.createBiquadFilter();
      fg.type = 'lowpass';
      fg.frequency.setValueAtTime(380, t);
      fg.frequency.exponentialRampToValueAtTime(160, t + 0.24);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.075, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      o.connect(fg); fg.connect(g); g.connect(m);
      o.start(t); o.stop(t + 0.28);
      if (i % 2 === 0) {
        const o2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(scale[(this.step * 3) % scale.length] * 2, t);
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.exponentialRampToValueAtTime(0.028, t + 0.02);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o2.connect(g2); g2.connect(m);
        o2.start(t); o2.stop(t + 0.52);
      }
      this.nextNote += 0.205;
      this.step++;
    }
  }

  play(kind: string, strength = 0.5) {
    if (!this.ctx || !this.enabled) return;
    const s = Math.max(0.15, Math.min(1, strength));
    switch (kind) {
      case 'bumper':
        this.tone(460 + s * 260, 0.13, 'triangle', 0.24, 420);
        this.tone(920, 0.07, 'sine', 0.09, 200);
        break;
      case 'sling':
      case 'target':
        this.tone(880, 0.16, 'square', 0.09, -300);
        this.tone(1320, 0.22, 'sine', 0.12, 0);
        break;
      case 'hit':
        this.tone(150 + s * 120, 0.045, 'square', 0.045 * s, -60);
        break;
      case 'wall':
        this.tone(110, 0.035, 'triangle', 0.03 * s, -30);
        break;
      case 'flipper':
        this.hiss(0.035, 0.06, 1400);
        this.tone(190, 0.04, 'square', 0.05, -60);
        break;
      case 'zone':
      case 'spinner':
      case 'rollover':
        this.tone(660 + s * 300, 0.12, 'sine', 0.1, 300);
        break;
      case 'teleport':
        this.tone(300, 0.35, 'sawtooth', 0.09, 1400);
        break;
      case 'kicker':
        this.tone(220, 0.2, 'sawtooth', 0.12, 600);
        break;
      case 'launch':
        this.hiss(0.3, 0.1, 300, 2600);
        this.tone(160, 0.28, 'sawtooth', 0.1, 500);
        break;
      case 'drain':
      case 'timeout':
        this.tone(340, 0.6, 'sawtooth', 0.14, -260);
        this.tone(170, 0.7, 'triangle', 0.09, -110);
        break;
      case 'gameover':
        for (let i = 0; i < 4; i++) this.tone(440 / (1 + i * 0.25), 0.7, 'sine', 0.09, 0, i * 0.11);
        break;
      case 'clack':
        this.hiss(0.04, 0.07, 2400);
        break;
      case 'nudge':
        this.tone(90, 0.1, 'square', 0.05, -30);
        break;
      case 'score':
        break;
    }
  }
}

export const audio = new AudioEngine();
