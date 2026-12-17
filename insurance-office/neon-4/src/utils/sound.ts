/**
 * Subtle, organic Web Audio office/UI foley synthesizer for Harbor & Pine.
 * Zero external audio files — purely procedural Web Audio API.
 * Used during autonomous film mode (?film=1) and optional tactile mode.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private ambientNodes: { stop: () => void } | null = null;
  private enabled = false;

  public enable() {
    this.enabled = true;
    this.ensureContext();
  }

  public disable() {
    this.enabled = false;
    this.stopAmbient();
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) {
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuf && this.ctx) {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuf = buf;
    }
    return this.ctx;
  }

  /** Very gentle warm office/lakeside morning room tone + soft acoustic chord swell at start */
  public startMorningAmbient() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuf || this.ambientNodes) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.022, now + 1.4);
    master.connect(ctx.destination);

    // Warm filtered room air (low-passed pink-ish hush, barely audible warmth)
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(70, now);
    src.connect(hp);
    hp.connect(lp);
    lp.connect(master);
    src.start(now);

    // Subtle warm sunrise acoustic welcome chord (C major 9, soft felt piano timbre)
    this.playWarmChord([261.63, 329.63, 392.0, 493.88], 0.032, 1.8);

    this.ambientNodes = {
      stop: () => {
        try {
          const t = ctx.currentTime;
          master.gain.cancelScheduledValues(t);
          master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
          master.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
          setTimeout(() => {
            try {
              src.stop();
            } catch {}
          }, 550);
        } catch {}
        this.ambientNodes = null;
      },
    };
  }

  public stopAmbient() {
    this.ambientNodes?.stop();
  }

  private playWarmChord(freqs: number[], peakGain: number, duration: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1100, now);
      g.gain.setValueAtTime(0.0001, now + idx * 0.055);
      g.gain.linearRampToValueAtTime(peakGain / freqs.length, now + idx * 0.055 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + duration);
      osc.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + duration + 0.05);
    });
  }

  /** Crisp, understated mechanical keystroke tick */
  public keyTick(isSpaceOrEnter = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isSpaceOrEnter ? 1450 : 2100 + Math.random() * 650, now);
    bp.Q.setValueAtTime(2.4, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(isSpaceOrEnter ? 0.065 : 0.042, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isSpaceOrEnter ? 0.042 : 0.026));

    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(now, Math.random() * 1.4, 0.05);

    // Tiny low wooden body thock
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isSpaceOrEnter ? 180 : 250 + Math.random() * 45, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.022);
    og.gain.setValueAtTime(isSpaceOrEnter ? 0.05 : 0.028, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);
    osc.connect(og);
    og.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  /** Soft tactile UI click (selecting row, button press) */
  public click() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.028);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  /** Soft paper-page navigation whoosh/tick */
  public navigate() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.065);
    g.gain.setValueAtTime(0.035, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Warm two-note wooden marimba confirmation (payment issued, claim closed, approved) */
  public confirm(big = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = big ? [440, 554.37, 659.25] : [440, 587.33];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(big ? 0.075 : 0.06, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (big ? 0.42 : 0.28));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + (big ? 0.45 : 0.32));
    });
  }

  /** Calm amber alert tone (waiting for second signature / coverage blocked) */
  public notice() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [392, 349.23];
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.055, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.25);
    });
  }
}

export const sound = new SoundEngine();
