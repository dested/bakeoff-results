import { Platform } from 'react-native';

// Pure Web Audio API foley & warm acoustic sound design — zero remote assets, zero codec failures.
// Gently brings the 60-second film to life (soft lakeside rain ambience, tactile fingertip taps,
// shutter click, calm offline save tone, ascending signal-return chime, warm harbor-bell reply chime).

class HarborSoundEngine {
  private ctx: AudioContext | null = null;
  private rainNodes: {
    source: AudioBufferSourceNode;
    masterGain: GainNode;
    dropletInterval: ReturnType<typeof setInterval> | null;
  } | null = null;
  private enabled = true;

  private ensureContext(): AudioContext | null {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !this.enabled) {
      return null;
    }
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlock() {
    this.ensureContext();
  }

  public startRainAmbience(volume = 0.09) {
    const ctx = this.ensureContext();
    if (!ctx || this.rainNodes) return;

    try {
      // Create 4 seconds of smooth pink/brown-weighted noise buffer for warm rain on a car roof
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 4;
      const buffer = ctx.createBuffer(2, length, sampleRate);

      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
          b6 = white * 0.115926;
          data[i] = pink * 0.045;
        }
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      // Shape like soft rain on a windshield/car roof (warm low rumble + gentle high mist)
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 1450;
      lowpass.Q.value = 0.7;

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 140;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 1.4);

      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(masterGain);
      masterGain.connect(ctx.destination);
      source.start();

      // Occasional soft raindrop patters on roof/glass
      const dropletInterval = setInterval(() => {
        if (!this.ctx || !this.rainNodes) return;
        const currentGain = this.rainNodes.masterGain.gain.value;
        if (currentGain < 0.015) return;
        this.playRaindrop(currentGain * 0.55);
      }, 380);

      this.rainNodes = { source, masterGain, dropletInterval };
    } catch {
      // ignore audio failures
    }
  }

  private playRaindrop(scale: number) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const freq = 620 + Math.random() * 980;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.035);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(Math.min(0.024, scale * (0.3 + Math.random() * 0.7)), now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {
      // ignore
    }
  }

  public fadeRainAmbience(targetVolume: number, durationSeconds = 1.6) {
    if (!this.ctx || !this.rainNodes) return;
    try {
      const now = this.ctx.currentTime;
      this.rainNodes.masterGain.gain.cancelScheduledValues(now);
      this.rainNodes.masterGain.gain.setValueAtTime(
        Math.max(0.0001, this.rainNodes.masterGain.gain.value),
        now
      );
      this.rainNodes.masterGain.gain.linearRampToValueAtTime(
        Math.max(0.0001, targetVolume),
        now + durationSeconds
      );
    } catch {
      // ignore
    }
  }

  public stopRainAmbience() {
    if (!this.rainNodes) return;
    try {
      if (this.rainNodes.dropletInterval) clearInterval(this.rainNodes.dropletInterval);
      this.rainNodes.source.stop();
      this.rainNodes.source.disconnect();
      this.rainNodes.masterGain.disconnect();
    } catch {
      // ignore
    }
    this.rainNodes = null;
  }

  // Soft tactile fingertip click
  public playTap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.026);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.095, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.036);
    } catch {
      // ignore
    }
  }

  // Soft mechanical keyboard tick for film typing
  public playKeyTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(760 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.014);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.025, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.022);
    } catch {
      // ignore
    }
  }

  // Realistic two-stage camera shutter snap
  public playShutter() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [0, 0.055].forEach((offset, idx) => {
        const len = Math.floor(ctx.sampleRate * 0.035);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = idx === 0 ? 2200 : 1550;
        filter.Q.value = 1.4;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(idx === 0 ? 0.24 : 0.16, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.038);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(now + offset);
      });
    } catch {
      // ignore
    }
  }

  private playMarimbaNote(freq: number, delaySec: number, volume = 0.13, decay = 0.42) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);

      overGain.gain.setValueAtTime(0.0001, start);
      overGain.gain.linearRampToValueAtTime(volume * 0.22, start + 0.008);
      overGain.gain.exponentialRampToValueAtTime(0.0001, start + decay * 0.45);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + decay + 0.05);
      overtone.stop(start + decay + 0.05);
    } catch {
      // ignore
    }
  }

  // Calm grounded confirmation when saved offline on phone
  public playOfflineSaved() {
    this.playMarimbaNote(329.63, 0, 0.14, 0.45);     // E4
    this.playMarimbaNote(392.0, 0.13, 0.14, 0.55);   // G4
  }

  // Warm ascending pine-wood chime when signal returns & claim is received
  public playSignalSynced() {
    this.playMarimbaNote(293.66, 0, 0.13, 0.42);     // D4
    this.playMarimbaNote(369.99, 0.11, 0.13, 0.45);  // F#4
    this.playMarimbaNote(440.0, 0.22, 0.14, 0.52);   // A4
    this.playMarimbaNote(587.33, 0.34, 0.15, 0.78);  // D5
  }

  // Warm harbor-bell chime when Dan Kowalski's message arrives
  public playAdjusterReply() {
    this.playMarimbaNote(523.25, 0, 0.14, 0.55);     // C5
    this.playMarimbaNote(659.25, 0.14, 0.16, 0.85);  // E5
  }

  // Subtle calm low pulse for offline drop or payment decline (never jarring!)
  public playCalmAlert() {
    this.playMarimbaNote(261.63, 0, 0.11, 0.35);     // C4
    this.playMarimbaNote(220.0, 0.13, 0.10, 0.42);   // A3
  }

  // Settled chord for successful bill payment
  public playPaymentSuccess() {
    this.playMarimbaNote(349.23, 0, 0.12, 0.5);      // F4
    this.playMarimbaNote(440.0, 0.1, 0.13, 0.55);    // A4
    this.playMarimbaNote(523.25, 0.2, 0.14, 0.72);   // C5
  }
}

export const soundEngine = new HarborSoundEngine();
