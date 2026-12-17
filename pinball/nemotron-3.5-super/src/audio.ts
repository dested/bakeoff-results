type Sound = 'flipper' | 'bumper' | 'wall' | 'launch' | 'drain' | 'target' | 'lane';

export class PinAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  start(): Promise<void> | void {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
    }
    return this.ctx.resume();
  }

  private tone(freq: number, type: OscillatorType, dur: number, volume = 0.1, endFreq?: number, when?: number) {
    if (this.muted || !this.ctx) return;
    try {
      const t = when ?? this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    } catch { /* audio blocked or context suspended */ }
  }

  private noise(dur: number, volume = 0.05, when?: number) {
    if (this.muted || !this.ctx) return;
    try {
      const t = when ?? this.ctx.currentTime;
      const len = this.ctx.sampleRate * dur;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
      src.stop(t + dur);
    } catch { /* audio blocked or context suspended */ }
  }

  play(s: Sound) {
    try { this.start(); } catch { /* */ }
    if (this.ctx && this.ctx.state === 'suspended') return;
    switch (s) {
      case 'flipper': this.tone(160, 'triangle', 0.05, 0.09, 120); break;
      case 'bumper': this.tone(650, 'square', 0.1, 0.1, 1000); this.noise(0.06, 0.03); break;
      case 'wall': this.tone(90, 'sine', 0.04, 0.05); break;
      case 'launch': this.tone(180, 'sawtooth', 0.3, 0.07, 700); break;
      case 'drain': this.tone(80, 'sawtooth', 0.5, 0.1, 40); break;
      case 'target': this.tone(1400, 'triangle', 0.06, 0.1); break;
      case 'lane': this.tone(900, 'triangle', 0.08, 0.08, 1600); break;
    }
  }

  setMuted(m: boolean) { this.muted = m; }
}

export const audio = new PinAudio();
