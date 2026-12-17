/**
 * Tactile Web Audio foley & understated acoustic film score.
 * Pure Web Audio API synthesis — zero external files, 100% offline.
 */

class LedgerAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private filmLoopTimer: number | null = null;
  private filmBedGain: GainNode | null = null;
  private stepIdx = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.stopFilmAmbience();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock() {
    this.ensureContext();
  }

  /** Soft linen-key tick on row navigation */
  public playTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.025);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  /** Crisp soft wooden click when selecting a bank/book line in Workbench */
  public playSelect(active = true) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(active ? 660 : 440, now);
    osc.frequency.exponentialRampToValueAtTime(active ? 820 : 340, now + 0.045);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /** Warm marimba / kalimba two-note resolution when a match locks in */
  public playMatchLock(exactZero = true) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = exactZero ? [392.0, 587.33, 783.99] : [349.23, 523.25]; // G4-D5-G5 or F4-C5
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      harm.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      harm.frequency.setValueAtTime(freq * 2, start);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.14, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);

      osc.connect(gain);
      harm.connect(hGain);
      hGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      harm.start(start);
      osc.stop(start + 0.5);
      harm.stop(start + 0.5);
    });
  }

  /** Soft paper un-stitch when taking a match apart */
  public playUnmatch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(293.66, now + 0.14);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Warm balanced chord when viewing Balance Proof */
  public playProofChord() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [261.63, 329.63, 392.0, 523.25];
    chord.forEach((freq, i) => {
      const start = now + i * 0.04;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.04, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.95);
    });
  }

  /** Quiet, grave low piano/cello resonance when opening "For the Owner" */
  public playOwnerReveal() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // D minor low fifth + somber minor third (D2, A2, F3)
    const tones = [
      { freq: 110.0, delay: 0, amp: 0.085, dur: 2.2 },
      { freq: 164.81, delay: 0.08, amp: 0.06, dur: 2.0 },
      { freq: 261.63, delay: 0.24, amp: 0.045, dur: 1.8 },
    ];
    tones.forEach(({ freq, delay, amp, dur }) => {
      const start = now + delay;
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(360, start);
      filt.frequency.exponentialRampToValueAtTime(180, start + dur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(amp, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(filt);
      filt.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.05);
    });
  }

  /**
   * Understated, warm felt-piano acoustic motif for the 60-second film.
   * Calm, literary, craftsman-shop atmosphere — switches to a deeper minor
   * register when the owner briefing opens.
   */
  public startFilmAmbience(mode: 'warm' | 'grave' = 'warm') {
    this.stopFilmAmbience();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.036, ctx.currentTime);
    master.connect(ctx.destination);
    this.filmBedGain = master;

    // Gentle felt-piano arpeggio figures
    const warmNotes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 349.23, 440.0, 523.25, 440.0, 349.23];
    const graveNotes = [146.83, 220.0, 261.63, 329.63, 220.0, 174.61, 146.83, 220.0];
    const seq = mode === 'warm' ? warmNotes : graveNotes;
    const tempoMs = mode === 'warm' ? 780 : 1050;

    const triggerNote = () => {
      if (!this.ctx || !this.filmBedGain || this.muted) return;
      const now = this.ctx.currentTime;
      const freq = seq[this.stepIdx % seq.length];
      this.stepIdx++;

      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(mode === 'warm' ? 880 : 480, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.65, now + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

      osc.connect(filt);
      filt.connect(env);
      env.connect(this.filmBedGain);

      osc.start(now);
      osc.stop(now + 1.45);
    };

    triggerNote();
    this.filmLoopTimer = window.setInterval(triggerNote, tempoMs);
  }

  public stopFilmAmbience() {
    if (this.filmLoopTimer !== null) {
      window.clearInterval(this.filmLoopTimer);
      this.filmLoopTimer = null;
    }
    if (this.filmBedGain && this.ctx) {
      try {
        this.filmBedGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
      } catch {
        // ignore
      }
      this.filmBedGain = null;
    }
  }
}

export const audio = new LedgerAudioEngine();
