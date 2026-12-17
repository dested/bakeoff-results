/**
 * A tiny self-contained audio engine: everything is synthesised with the Web
 * Audio API, so there are no external assets to load and no network needed.
 */
type SfxName =
  | 'flip'
  | 'bumper'
  | 'sling'
  | 'lane'
  | 'target'
  | 'ramp'
  | 'drain'
  | 'launch'
  | 'save'
  | 'extra'
  | 'gameover'
  | 'ball';

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export class AudioEngine {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  musicGain: GainNode | null = null;
  sfxGain: GainNode | null = null;
  enabled = true;
  musicOn = false;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private noiseBuf: AudioBuffer | null = null;
  unlockAttempts = 0;

  private ensure(): boolean {
    if (!this.enabled) return false;
    if (!this.ctx) {
      const AC: typeof AudioContext =
        (window as unknown as { AudioContext: typeof AudioContext }).AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
      } catch {
        return false;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.3;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.master);
      // noise buffer for percussion
      const len = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let s = 12345;
      for (let i = 0; i < len; i++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        data[i] = (s / 0x3fffffff - 1) * 0.7;
      }
      this.noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  /** Try to get the audio context running. Safe to call often. */
  unlock() {
    this.unlockAttempts++;
    const ok = this.ensure();
    if (ok && this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return ok;
  }

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  private env(gain: GainNode, t: number, a: number, d: number, peak: number) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  private tone(freq: number, dur: number, type: OscillatorType, peak: number, slideTo?: number, delay = 0) {
    if (!this.ensure() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    this.env(g, t, 0.006, dur, peak);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.06);
  }

  private noise(dur: number, peak: number, filterHz: number, q = 1, delay = 0, sweepTo?: number) {
    if (!this.ensure() || !this.ctx || !this.sfxGain || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(filterHz, t);
    if (sweepTo) filt.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), t + dur);
    filt.Q.value = q;
    const g = this.ctx.createGain();
    this.env(g, t, 0.004, dur, peak);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  sfx(name: SfxName, value = 0) {
    if (!this.ensure() || !this.ctx) return;
    switch (name) {
      case 'flip':
        this.noise(0.07, 0.35, 1800, 0.8);
        this.tone(180, 0.08, 'square', 0.12, 90);
        break;
      case 'bumper': {
        const f = 520 + (value % 5) * 60;
        this.tone(f, 0.16, 'triangle', 0.3, f * 2.1);
        this.noise(0.06, 0.25, 2600, 1.2);
        break;
      }
      case 'sling':
        this.tone(900, 0.09, 'square', 0.16, 1500);
        this.noise(0.05, 0.2, 3200, 1.4);
        break;
      case 'lane':
        this.tone(NOTE(84), 0.14, 'sine', 0.2);
        this.tone(NOTE(91), 0.2, 'sine', 0.14, undefined, 0.05);
        break;
      case 'target':
        this.tone(NOTE(76), 0.2, 'sine', 0.22, NOTE(83));
        break;
      case 'ramp':
        this.noise(0.4, 0.22, 700, 0.6, 0, 2600);
        this.tone(NOTE(64), 0.18, 'sine', 0.16, NOTE(71), 0.16);
        this.tone(NOTE(76), 0.3, 'sine', 0.14, undefined, 0.26);
        break;
      case 'drain':
        this.tone(320, 0.5, 'sawtooth', 0.16, 70);
        this.noise(0.45, 0.15, 400, 0.7, 0, 120);
        break;
      case 'launch':
        this.tone(160, 0.22, 'sawtooth', 0.16, 900);
        this.noise(0.18, 0.16, 900, 0.7, 0, 2400);
        break;
      case 'save':
        this.tone(NOTE(72), 0.12, 'sine', 0.2);
        this.tone(NOTE(79), 0.18, 'sine', 0.2, undefined, 0.1);
        this.tone(NOTE(84), 0.3, 'sine', 0.18, undefined, 0.2);
        break;
      case 'extra':
        for (let i = 0; i < 5; i++) this.tone(NOTE(72 + i * 4), 0.16, 'square', 0.14, undefined, i * 0.09);
        break;
      case 'ball':
        this.tone(NOTE(60), 0.22, 'triangle', 0.2, NOTE(67));
        break;
      case 'gameover':
        for (let i = 0; i < 4; i++) this.tone(NOTE(69 - i * 3), 0.3, 'sawtooth', 0.14, undefined, i * 0.22);
        break;
    }
  }

  // ------------------------------------------------------------------ music

  startMusic(root = 45) {
    if (this.musicOn) return;
    if (!this.ensure() || !this.ctx || !this.musicGain) return;
    this.musicOn = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    const bpm = 104;
    const spb = 60 / bpm / 4; // 16th notes
    const bass = [0, 0, 7, 0, 0, 5, 0, 7, 0, 0, 3, 0, 0, 5, 7, 0];
    const arp = [12, 15, 19, 22, 19, 15, 12, 15, 17, 20, 24, 20, 17, 15, 12, 10];
    const schedule = () => {
      if (!this.ctx || !this.musicGain) return;
      while (this.nextTime < this.ctx.currentTime + 0.2) {
        const s = this.step % 16;
        const t = this.nextTime;
        // kick
        if (s % 4 === 0) {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.frequency.setValueAtTime(120, t);
          o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
          g.gain.setValueAtTime(0.7, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
          o.connect(g);
          g.connect(this.musicGain);
          o.start(t);
          o.stop(t + 0.2);
        }
        // hat
        if (s % 2 === 1 && this.noiseBuf) {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuf;
          const f = this.ctx.createBiquadFilter();
          f.type = 'highpass';
          f.frequency.value = 7000;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.12, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
          src.connect(f);
          f.connect(g);
          g.connect(this.musicGain);
          src.start(t);
          src.stop(t + 0.08);
        }
        // snare
        if (s === 4 || s === 12) {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuf;
          const f = this.ctx.createBiquadFilter();
          f.type = 'bandpass';
          f.frequency.value = 1800;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.3, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
          src.connect(f);
          f.connect(g);
          g.connect(this.musicGain);
          src.start(t);
          src.stop(t + 0.16);
        }
        // bass
        if (s % 2 === 0) {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.value = NOTE(root + bass[s]);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + spb * 1.7);
          const f = this.ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.value = 420;
          o.connect(f);
          f.connect(g);
          g.connect(this.musicGain);
          o.start(t);
          o.stop(t + spb * 2);
        }
        // arp
        if (s % 2 === 1) {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'square';
          o.frequency.value = NOTE(root + 24 + arp[s]);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.055, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + spb * 1.2);
          o.connect(g);
          g.connect(this.musicGain);
          o.start(t);
          o.stop(t + spb * 1.4);
        }
        this.nextTime += spb;
        this.step++;
      }
    };
    schedule();
    this.timer = window.setInterval(schedule, 40);
  }

  stopMusic() {
    this.musicOn = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  setMuted(m: boolean) {
    this.enabled = !m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
    }
    if (m) this.stopMusic();
  }
}

export const audio = new AudioEngine();
