import { MAP_WIDTH } from './map';
import type { SoundEvent } from './types';

export class ConservatoryAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastPlayed = new Map<string, number>();
  private ambientStarted = false;
  private ambientTimer = 0;

  public get isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.44, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** Initializes or resumes Web Audio; safe to call on boot (?film=1) and on user gestures */
  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.005;
        comp.release.value = 0.12;

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.44;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);

        // Pre-generate 1.2s white noise buffer for mist sprayers, ignites & electric crackles
        const len = Math.floor(this.ctx.sampleRate * 1.2);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let s = 1337;
        for (let i = 0; i < len; i++) {
          s = (s * 16807) % 2147483647;
          data[i] = (s / 1073741823.5) - 1;
        }
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.ambientStarted && this.ctx.state === 'running') {
        this.startAmbientPad();
      }
    } catch {
      // Headless or restricted audio environment
    }
  }

  private startAmbientPad(): void {
    if (!this.ctx || !this.master || this.ambientStarted) return;
    this.ambientStarted = true;
    const now = this.ctx.currentTime;

    // Gentle conservatory glass-pad fifth (D3 + A3) very softly underneath
    const freqs = [146.83, 220.0];
    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(0.032, now + 2.5);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.connect(padGain);
    padGain.connect(this.master);

    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.connect(lp);
      osc.start(now);
    }
  }

  /** Occasional soft conservatory wind-chime note during gameplay */
  public tickAmbient(dt: number, active: boolean, bossWave: boolean): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    if (!this.ambientStarted) this.startAmbientPad();
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = active ? (bossWave ? 2.1 : 3.4) : 5.5;

    // Pentatonic D Dorian glass-celesta chime notes
    const scale = bossWave ? [293.66, 349.23, 440.0, 523.25, 587.33] : [440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
    const idx = Math.floor((this.ctx.currentTime * 1.7) % scale.length);
    this.playTone(scale[idx], 'sine', 0.45, 0.035, 0);
  }

  private canPlay(key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  private panFromX(x: number): number {
    return Math.max(-0.75, Math.min(0.75, (x / MAP_WIDTH) * 1.5 - 0.75));
  }

  private makePanNode(pan: number): AudioNode {
    if (!this.ctx || !this.master) throw new Error('Audio not ready');
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      p.connect(this.master);
      return p;
    }
    return this.master;
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    pan: number,
    endFreq?: number,
    delay = 0
  ): void {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(this.makePanNode(pan));
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(
    duration: number,
    volume: number,
    filterType: BiquadFilterType,
    filterFreq: number,
    q: number,
    pan: number
  ): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.makePanNode(pan));
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public playEvents(events: SoundEvent[]): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    for (const ev of events) {
      this.playOne(ev);
    }
  }

  private playOne(ev: SoundEvent): void {
    switch (ev.type) {
      case 'fire': {
        const pan = this.panFromX(ev.x);
        if (!this.canPlay(`fire_${ev.tower}`, ev.tower === 'sundew' ? 65 : 55)) return;
        if (ev.tower === 'sundew') {
          if (ev.branch === 'b') {
            this.playTone(540, 'triangle', 0.18, 0.08, pan, 680);
          } else {
            this.playTone(290, 'sine', 0.09, 0.11, pan, 510);
          }
        } else if (ev.tower === 'mist') {
          this.playNoise(0.22, 0.11, 'bandpass', 2400, 1.4, pan);
          this.playTone(1180, 'sine', 0.14, 0.05, pan, 1480);
        } else if (ev.tower === 'bramble') {
          this.playTone(148, 'triangle', 0.18, 0.16, pan, 58);
          this.playNoise(0.11, 0.07, 'lowpass', 720, 1, pan);
        } else if (ev.tower === 'voltaic') {
          if (ev.branch === 'b') {
            // Fulminator / Capacitor thunder lance!
            this.playTone(220, 'sawtooth', 0.24, 0.16, pan, 62);
            this.playNoise(0.2, 0.15, 'bandpass', 1800, 1.2, pan);
            this.playTone(1320, 'sine', 0.18, 0.09, pan, 660);
          } else {
            this.playNoise(0.09, 0.11, 'highpass', 2800, 2, pan);
            this.playTone(980, 'sawtooth', 0.08, 0.07, pan, 1620);
          }
        } else if (ev.tower === 'needle') {
          this.playTone(1580, 'triangle', 0.11, 0.1, pan, 2680);
          this.playTone(790, 'sine', 0.08, 0.07, pan, 420);
        } else if (ev.tower === 'kiln') {
          this.playTone(196, 'sine', 0.26, 0.14, pan, 130);
          this.playNoise(0.22, 0.09, 'lowpass', 920, 1.2, pan);
        }
        break;
      }

      case 'reaction': {
        const pan = this.panFromX(ev.x);
        if (!this.canPlay(`rx_${ev.kind}`, 95)) return;
        if (ev.kind === 'ignite') {
          this.playTone(165, 'sawtooth', 0.22, 0.14, pan, 64);
          this.playNoise(0.24, 0.14, 'bandpass', 620, 0.9, pan);
        } else if (ev.kind === 'surge') {
          this.playTone(880, 'triangle', 0.14, 0.08, pan, 1320);
          this.playTone(1320, 'sine', 0.15, 0.07, pan, 1760, 0.04);
        } else if (ev.kind === 'shatter') {
          this.playTone(1960, 'sine', 0.15, 0.11, pan, 2640);
          this.playTone(2350, 'triangle', 0.16, 0.09, pan, 1560, 0.03);
        } else if (ev.kind === 'bloom') {
          this.playTone(320, 'sine', 0.18, 0.11, pan, 720);
          this.playNoise(0.14, 0.08, 'bandpass', 1200, 1.6, pan);
        } else if (ev.kind === 'shred') {
          this.playNoise(0.1, 0.09, 'bandpass', 1650, 2.2, pan);
        } else if (ev.kind === 'reveal') {
          this.playTone(1046, 'sine', 0.14, 0.08, pan, 1568);
        }
        break;
      }

      case 'armor_clink': {
        if (!this.canPlay('clink', 110)) return;
        const pan = this.panFromX(ev.x);
        this.playTone(2180, 'triangle', 0.07, 0.06, pan, 1980);
        this.playTone(3290, 'sine', 0.06, 0.045, pan);
        break;
      }

      case 'shield_hit': {
        if (!this.canPlay(ev.broken ? 'sh_brk' : 'sh_hit', ev.broken ? 70 : 120)) return;
        const pan = this.panFromX(ev.x);
        if (ev.broken) {
          this.playTone(1568, 'sine', 0.18, 0.12, pan, 880);
          this.playTone(2093, 'triangle', 0.16, 0.09, pan, 1175, 0.03);
        } else {
          this.playTone(1480, 'sine', 0.06, 0.055, pan, 1720);
        }
        break;
      }

      case 'kill': {
        if (!this.canPlay(ev.boss ? 'kill_boss' : 'kill', ev.boss ? 20 : 55)) return;
        const pan = this.panFromX(ev.x);
        if (ev.boss) {
          this.playTone(110, 'sawtooth', 0.65, 0.22, pan, 42);
          this.playNoise(0.55, 0.2, 'lowpass', 850, 0.8, pan);
          this.playTone(587.33, 'sine', 0.45, 0.14, pan, undefined, 0.08);
          this.playTone(880.0, 'sine', 0.55, 0.14, pan, undefined, 0.18);
        } else {
          this.playTone(460, 'sine', 0.07, 0.055, pan, 280);
        }
        break;
      }

      case 'leak': {
        if (!this.canPlay('leak', 140)) return;
        this.playTone(440, 'triangle', 0.35, 0.18, 0.4, 293.66);
        this.playTone(110, 'sine', 0.4, 0.2, 0.4, 72);
        break;
      }

      case 'build': {
        const pan = this.panFromX(ev.x);
        this.playTone(330, 'triangle', 0.1, 0.15, pan, 440);
        this.playTone(660, 'sine', 0.12, 0.11, pan, undefined, 0.045);
        break;
      }

      case 'upgrade': {
        const pan = this.panFromX(ev.x);
        const notes = ev.tier === 3 ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
        notes.forEach((n, idx) => {
          this.playTone(n, 'triangle', 0.2, 0.12, pan, undefined, idx * 0.055);
        });
        break;
      }

      case 'sell': {
        const pan = this.panFromX(ev.x);
        this.playTone(880, 'sine', 0.09, 0.12, pan);
        this.playTone(1174.66, 'sine', 0.14, 0.11, pan, undefined, 0.055);
        break;
      }

      case 'undo': {
        this.playTone(520, 'sine', 0.11, 0.12, 0, 360);
        break;
      }

      case 'mildew': {
        if (!this.canPlay('mildew', 180)) return;
        this.playNoise(0.28, 0.1, 'lowpass', 580, 2.0, this.panFromX(ev.x));
        break;
      }

      case 'wave_start': {
        if (ev.boss) {
          this.playTone(146.83, 'sawtooth', 0.65, 0.18, 0, 110);
          this.playTone(220.0, 'triangle', 0.55, 0.14, 0, undefined, 0.15);
          this.playTone(293.66, 'triangle', 0.65, 0.15, 0, undefined, 0.3);
        } else {
          this.playTone(392.0, 'triangle', 0.16, 0.11, 0);
          this.playTone(523.25, 'sine', 0.22, 0.1, 0, undefined, 0.08);
        }
        break;
      }

      case 'wave_clear': {
        const notes = [440, 554.37, 659.25, 880];
        notes.forEach((n, idx) => {
          this.playTone(n, 'sine', 0.24, 0.09, 0, undefined, idx * 0.06);
        });
        break;
      }

      case 'victory': {
        const chord = [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66];
        chord.forEach((n, idx) => {
          this.playTone(n, 'triangle', 0.75, 0.14, 0, undefined, idx * 0.075);
        });
        break;
      }

      case 'defeat': {
        const notes = [392, 349.23, 293.66, 220];
        notes.forEach((n, idx) => {
          this.playTone(n, 'triangle', 0.45, 0.15, 0, undefined, idx * 0.14);
        });
        break;
      }
    }
  }
}
