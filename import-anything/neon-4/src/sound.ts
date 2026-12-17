/**
 * Warm, acoustic-inspired Web Audio API sound engine for Foxglove.
 * Zero remote assets — 100% synthesized locally:
 * - Soft morning felt-piano harmonic ambience in ?film=1 mode
 * - Tactile wooden/paper UI foley synced to file drop, clicks, batch fixes, typing, commit, and undo
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private ambienceTimer: number | null = null;
  private ambienceStep = 0;

  setEnabled(on: boolean) {
    this.enabled = on;
    if (on) {
      this.ensureCtx();
    } else {
      this.stopAmbience();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Starts a gentle, warm morning Rhodes/felt-piano chord bed for the 60s film */
  startAmbience() {
    this.enabled = true;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.stopAmbience();

    // Warm Fmaj7 -> Dm9 -> Bbmaj7 -> C6/9 progression (calm bakery morning)
    const chords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [146.83, 220.0, 261.63, 329.63], // Dm9
      [116.54, 174.61, 220.0, 293.66], // Bbmaj7
      [130.81, 196.0, 220.0, 293.66],  // C6/9
    ];

    const playChord = () => {
      if (!this.enabled) return;
      const c = this.ensureCtx();
      if (!c) return;
      const notes = chords[this.ambienceStep % chords.length];
      this.ambienceStep++;
      const now = c.currentTime;

      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(680, now);
      filter.Q.setValueAtTime(0.7, now);

      const master = c.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.055, now + 0.6);
      master.gain.exponentialRampToValueAtTime(0.001, now + 4.4);

      filter.connect(master);
      master.connect(c.destination);

      notes.forEach((freq, i) => {
        const osc = c.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.05);
        const noteGain = c.createGain();
        noteGain.gain.setValueAtTime(i === 0 ? 0.45 : 0.25, now + i * 0.05);
        osc.connect(noteGain);
        noteGain.connect(filter);
        osc.start(now + i * 0.05);
        osc.stop(now + 4.5);
      });
    };

    playChord();
    this.ambienceTimer = window.setInterval(playChord, 4600);
  }

  stopAmbience() {
    if (this.ambienceTimer !== null) {
      window.clearInterval(this.ambienceTimer);
      this.ambienceTimer = null;
    }
  }

  /** Soft paper-drop whoosh + warm wooden settle */
  playDrop() {
    if (!this.enabled) return;
    const c = this.ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    // Gentle filtered noise swoosh
    const bufLen = Math.floor(c.sampleRate * 0.16);
    const buf = c.createBuffer(1, bufLen, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufLen) * Math.PI);
    }
    const noise = c.createBufferSource();
    noise.buffer = buf;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.15);

    const nGain = c.createGain();
    nGain.gain.setValueAtTime(0.06, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(c.destination);
    noise.start(now);

    // Warm marimba settle pair (F4 -> C5)
    this.tone(349.23, now + 0.06, 0.22, 0.09, 'sine');
    this.tone(523.25, now + 0.14, 0.32, 0.08, 'sine');
  }

  /** Crisp, soft mechanical click */
  playClick() {
    if (!this.enabled) return;
    const c = this.ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    this.tone(620, now, 0.035, 0.045, 'triangle');
    this.tone(310, now + 0.008, 0.03, 0.03, 'sine');
  }

  /** Quiet typewriter key tap */
  playKey() {
    if (!this.enabled) return;
    const c = this.ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const pitch = 720 + Math.random() * 140;
    this.tone(pitch, now, 0.022, 0.03, 'triangle');
  }

  /** Crisp positive single-row fix bell */
  playFix() {
    if (!this.enabled) return;
    const c = this.ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    this.tone(523.25, now, 0.14, 0.075, 'sine');
    this.tone(659.25, now + 0.07, 0.24, 0.07, 'sine');
  }

  /** Ascending warm wooden marimba cascade for batch fixes (9 rows / 3 rows / 40 rows!) */
  playBatchFix(count = 4) {
    if (!this.enabled) return;
    const c = this.ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const scale = [349.23, 440.0, 523.25, 659.25, 698.46, 880.0];
    const steps = Math.min(scale.length, Math.max(3, Math.min(count, 5)));
    for (let i = 0; i < steps; i++) {
      this.tone(scale[i], now + i * 0.065, 0.26, 0.075, 'sine');
    }
  }

  /** Warm resonant Fmaj7 chord for committing customers into the book */
  playCommit() {
    if (!this.enabled) return;
    const c = this.ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const notes = [349.23, 440.0, 523.25, 659.25];
    notes.forEach((f, idx) => {
      this.tone(f, now + idx * 0.06, 0.55, 0.075, 'sine');
    });
  }

  /** Gentle descending wooden resolution for trustworthy undo */
  playUndo() {
    if (!this.enabled) return;
    const c = this.ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const notes = [523.25, 440.0, 392.0, 349.23];
    notes.forEach((f, idx) => {
      this.tone(f, now + idx * 0.085, 0.36, 0.07, 'sine');
    });
  }

  private tone(freq: number, start: number, duration: number, peakGain: number, type: OscillatorType) {
    const c = this.ctx;
    if (!c) return;
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peakGain, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(g);
    g.connect(c.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }
}

export const sound = new SoundEngine();
