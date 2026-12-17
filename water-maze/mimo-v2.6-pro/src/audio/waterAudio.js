export class WaterAudio {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.intensity = 0;
  }

  async init() {
    if (this.initialized) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();

      // Master gain
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);

      // Water noise source (brown noise)
      this.noiseBuffer = this._makeNoiseBuffer(2.0);
      this.noise = this.ctx.createBufferSource();
      this.noise.buffer = this.noiseBuffer;
      this.noise.loop = true;

      // Bandpass for water character
      this.bp1 = this.ctx.createBiquadFilter();
      this.bp1.type = "bandpass";
      this.bp1.frequency.value = 800;
      this.bp1.Q.value = 0.5;

      this.bp2 = this.ctx.createBiquadFilter();
      this.bp2.type = "bandpass";
      this.bp2.frequency.value = 2400;
      this.bp2.Q.value = 1.2;

      this.gain1 = this.ctx.createGain();
      this.gain1.gain.value = 0.4;
      this.gain2 = this.ctx.createGain();
      this.gain2.gain.value = 0.15;

      this.noise.connect(this.bp1);
      this.noise.connect(this.bp2);
      this.bp1.connect(this.gain1);
      this.bp2.connect(this.gain2);
      this.gain1.connect(this.master);
      this.gain2.connect(this.master);

      // Low rumble
      this.rumble = this.ctx.createOscillator();
      this.rumble.type = "sine";
      this.rumble.frequency.value = 55;
      this.rumbleGain = this.ctx.createGain();
      this.rumbleGain.gain.value = 0.06;
      this.rumble.connect(this.rumbleGain);
      this.rumbleGain.connect(this.master);

      this.noise.start();
      this.rumble.start();

      // LFO for shimmer
      this.lfo = this.ctx.createOscillator();
      this.lfo.frequency.value = 0.3;
      this.lfoGain = this.ctx.createGain();
      this.lfoGain.gain.value = 200;
      this.lfo.connect(this.lfoGain);
      this.lfoGain.connect(this.bp2.frequency);
      this.lfo.start();

      this.initialized = true;
    } catch (e) {
      console.warn("Audio init failed:", e);
    }
  }

  setIntensity(v) {
    if (!this.initialized) return;
    this.intensity = Math.max(0, Math.min(1, v));
    const t = this.ctx.currentTime;
    this.gain1.gain.setTargetAtTime(0.15 + this.intensity * 0.45, t, 0.3);
    this.gain2.gain.setTargetAtTime(0.05 + this.intensity * 0.25, t, 0.3);
    this.rumbleGain.gain.setTargetAtTime(0.02 + this.intensity * 0.1, t, 0.5);
    this.bp1.frequency.setTargetAtTime(500 + this.intensity * 800, t, 0.5);
  }

  playSplash() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const dur = 0.15 + Math.random() * 0.2;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1500 + Math.random() * 2000;
    f.Q.value = 2;
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }

  playSuccess() {
    if (!this.initialized) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t + i * 0.12);
      g.gain.linearRampToValueAtTime(0.15, t + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.6);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + i * 0.12);
      osc.stop(t + i * 0.12 + 0.7);
    });
  }

  _makeNoiseBuffer(duration) {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    return buffer;
  }
}
