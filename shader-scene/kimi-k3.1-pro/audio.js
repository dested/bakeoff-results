// Procedural Web Audio soundscape. No audio files or network requests are used.
export class Soundscape {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.nextCall = 3.0;
    this.nextSplash = 9.0;
    this.nextHorn = 0.35;
  }

  async start() {
    if (!this.ctx) this.setup();
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') {
      try { await this.ctx.resume(); } catch { /* A later gesture can retry. */ }
    }
  }

  setup() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = this.ctx = new AudioContext({ latencyHint: 'playback' });
    const master = this.master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.58, ctx.currentTime + 1.8);
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.03;
    compressor.release.value = 0.5;
    master.connect(compressor).connect(ctx.destination);

    // A four-second noise bed loops through different filters for sea and wind.
    const length = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let brown = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        brown = (brown + 0.018 * white) / 1.018;
        data[i] = brown * 3.2 + white * 0.055;
      }
    }
    const sea = ctx.createBufferSource();
    sea.buffer = buffer;
    sea.loop = true;
    const seaFilter = ctx.createBiquadFilter();
    seaFilter.type = 'lowpass';
    seaFilter.frequency.value = 620;
    seaFilter.Q.value = 0.35;
    this.seaGain = ctx.createGain();
    this.seaGain.gain.value = 0.34;
    sea.connect(seaFilter).connect(this.seaGain).connect(master);
    sea.start();

    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    wind.playbackRate.value = 0.73;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 310;
    windFilter.Q.value = 0.65;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.12;
    const pan = ctx.createStereoPanner();
    wind.connect(windFilter).connect(windGain).connect(pan).connect(master);
    wind.start(ctx.currentTime, 1.7);
    const drift = ctx.createOscillator();
    const driftDepth = ctx.createGain();
    drift.frequency.value = 0.065;
    driftDepth.gain.value = 0.65;
    drift.connect(driftDepth).connect(pan.pan);
    drift.start();

    // Slow sea swell is audible as an amplitude envelope, not a repetitive beat.
    const swell = ctx.createOscillator();
    const swellDepth = ctx.createGain();
    swell.frequency.value = 0.11;
    swellDepth.gain.value = 0.10;
    swell.connect(swellDepth).connect(this.seaGain.gain);
    swell.start();
  }

  whaleCall() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx, now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.8);
    gain.gain.exponentialRampToValueAtTime(0.085, now + 2.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    gain.connect(filter).connect(this.master);

    const voice = ctx.createOscillator();
    voice.type = 'sine';
    voice.frequency.setValueAtTime(104, now);
    voice.frequency.exponentialRampToValueAtTime(53, now + 2.8);
    voice.frequency.exponentialRampToValueAtTime(72, now + 4.8);
    voice.connect(gain);
    voice.start(now);
    voice.stop(now + 5);

    const harmonic = ctx.createOscillator();
    const harmonicGain = ctx.createGain();
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(208, now);
    harmonic.frequency.exponentialRampToValueAtTime(106, now + 2.8);
    harmonic.frequency.exponentialRampToValueAtTime(144, now + 4.8);
    harmonicGain.gain.value = 0.20;
    harmonic.connect(harmonicGain).connect(gain);
    harmonic.start(now);
    harmonic.stop(now + 5);

    const vibrato = ctx.createOscillator();
    const vibratoDepth = ctx.createGain();
    vibrato.frequency.value = 3.7;
    vibratoDepth.gain.value = 1.8;
    vibrato.connect(vibratoDepth);
    vibratoDepth.connect(voice.frequency);
    vibratoDepth.connect(harmonic.frequency);
    vibrato.start(now);
    vibrato.stop(now + 5);
  }

  foghorn() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx, now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.6);
    gain.gain.setValueAtTime(0.045, now + 1.8);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.5);
    gain.connect(this.master);
    for (const [frequency, level] of [[82.4, 1], [123.6, 0.32]]) {
      const oscillator = ctx.createOscillator();
      const partial = ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      partial.gain.value = level;
      oscillator.connect(partial).connect(gain);
      oscillator.start(now);
      oscillator.stop(now + 3.6);
    }
  }

  splash() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx, now = ctx.currentTime;
    const size = Math.floor(ctx.sampleRate * 2.5);
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 2.4);
    filter.Q.value = 0.55;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
  }

  update(t) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Do not dump a backlog of sounds after a suspended tab resumes.
    while (this.nextCall < t - 0.2) this.nextCall += 32;
    while (this.nextSplash < t - 0.2) this.nextSplash += 32;
    while (this.nextHorn < t - 0.2) this.nextHorn += 16;
    if (t >= this.nextCall) { this.whaleCall(); this.nextCall += 32; }
    if (t >= this.nextSplash) { this.splash(); this.nextSplash += 32; }
    if (t >= this.nextHorn) { this.foghorn(); this.nextHorn += 16; }
  }

  toggleMute() {
    if (!this.ctx || !this.master) return;
    this.muted = !this.muted;
    this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.58, this.ctx.currentTime, 0.08);
  }
}
