import { getBiome } from '../core/biomes';
import { BEAT_DURATION } from '../core/constants';
import type { SimEvent } from '../core/types';

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Pure Web Audio Procedural Sound & Beat-Synced Generative Acoustic Music Engine.
 * Zero external samples — all foley, percussion, marimba, celesta, bass, pads,
 * courtyard reverb, and dotted-eighth stereo delay are synthesized in code.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain!: GainNode;
  private dryGain!: GainNode;
  private reverbNode!: ConvolverNode;
  private reverbGain!: GainNode;
  private delayL!: DelayNode;
  private delayR!: DelayNode;
  private delayGain!: GainNode;
  private noiseBuf!: AudioBuffer;

  private muted = false;
  private initialized = false;
  private lastChordBeat = -999;

  /**
   * Attempt to create & resume AudioContext. Safe to call eagerly at startup AND on user gestures.
   */
  unlock(): void {
    if (!this.initialized) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      try {
        this.ctx = new Ctx();
        this.setupGraph(this.ctx);
        this.initialized = true;
      } catch {
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  get isRunning(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  get isMuted(): boolean {
    return this.muted;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(m ? 0.0 : 0.82, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute(): boolean {
    this.unlock();
    this.setMuted(!this.muted);
    return this.muted;
  }

  private setupGraph(ctx: AudioContext): void {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 14;
    comp.ratio.value = 4.0;
    comp.attack.value = 0.004;
    comp.release.value = 0.14;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0.0 : 0.82;

    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 0.92;

    // Algorithmic Sunlit Stone Courtyard Stereo Reverb IR (1.45s warm diffuse tail)
    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = this.buildCourtyardIR(ctx, 1.45);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.34;

    // Beat-synced Dotted-Eighth Stereo Ping-Pong Delay
    const dTime = BEAT_DURATION * 0.75;
    this.delayL = ctx.createDelay(1.0);
    this.delayR = ctx.createDelay(1.0);
    this.delayL.delayTime.value = dTime;
    this.delayR.delayTime.value = dTime * 0.5;

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.28;
    fbR.gain.value = 0.28;

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2600;

    const merger = ctx.createChannelMerger(2);
    this.delayGain = ctx.createGain();
    this.delayGain.gain.value = 0.26;

    this.delayGain.connect(delayFilter);
    delayFilter.connect(this.delayL);
    this.delayL.connect(fbL);
    fbL.connect(this.delayR);
    this.delayR.connect(fbR);
    fbR.connect(this.delayL);

    this.delayL.connect(merger, 0, 0);
    this.delayR.connect(merger, 0, 1);

    this.dryGain.connect(comp);
    this.reverbNode.connect(this.reverbGain);
    this.reverbGain.connect(comp);
    merger.connect(comp);
    comp.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Pre-generate 2.0s warm noise buffer for foley & percussion
    const len = Math.floor(ctx.sampleRate * 2.0);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = this.noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      ch[i] = (b0 + b1 + b2 + white * 0.35) * 0.65;
    }
  }

  private buildCourtyardIR(ctx: AudioContext, durSec: number): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * durSec);
    const buf = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const data = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // Early courtyard stone reflections + smooth exponential decay
        const env = Math.pow(1 - t, 2.8) * (i < sr * 0.015 ? i / (sr * 0.015) : 1.0);
        const w = (Math.random() * 2 - 1) * env;
        lp = lp * 0.68 + w * 0.32;
        data[i] = lp;
      }
    }
    return buf;
  }

  /**
   * Process simulation events right on the beat!
   */
  handleEvents(events: SimEvent[]): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      switch (ev.type) {
        case 'bounce':
          this.playBounceAndGroove(ev, now);
          break;
        case 'apex':
          this.playOffbeatApex(ev, now);
          break;
        case 'medallion':
          this.playMedallionChime(ev, now);
          break;
        case 'resonator':
          this.playResonatorBowl(ev, now);
          break;
        case 'crumble':
          this.playCrumbleShards(now);
          break;
        case 'near_miss':
          this.playNearMissGlint(ev, now);
          break;
        case 'threshold':
          this.playThresholdWindChimes(ev, now);
          break;
        case 'rim_glance':
          this.playRimGlance(now);
          break;
        case 'death':
          this.playDeathSound(ev, now);
          break;
      }
    }
  }

  private scaleNoteHz(biomeIndex: number, degree: number, octaveOffset: number = 0): number {
    const b = getBiome(biomeIndex);
    const len = b.scaleIntervals.length;
    const wrapped = ((degree % len) + len) % len;
    const extraOct = Math.floor(degree / len);
    const midi = b.scaleRootMidi + b.scaleIntervals[wrapped] + (octaveOffset + extraOct) * 12;
    return midiToHz(midi);
  }

  private playBounceAndGroove(ev: SimEvent, now: number): void {
    const ctx = this.ctx!;
    const biome = getBiome(ev.biomeIndex);
    const beatInt = Math.round(ev.beat);
    const barBeat = ((beatInt % 4) + 4) % 4;
    const chordBar = Math.floor(beatInt / 4) % biome.chordDegrees.length;
    const chordDeg = biome.chordDegrees[chordBar];

    // 1. Tactile material bounce foley + pitched melodic percussion note
    const motifOffsets = [0, 2, 4, 2, 1, 4, 3, 2];
    const melodicDeg = chordDeg + motifOffsets[((beatInt % 8) + 8) % 8];
    const freq = this.scaleNoteHz(ev.biomeIndex, melodicDeg, 0);

    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.55, Math.min(0.55, ev.x * 0.08));
    pan.connect(this.dryGain);
    pan.connect(this.reverbNode);

    // Pitched acoustic body tailored to material
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    const gain2 = ctx.createGain();

    let decay = 0.24;
    let overtoneRatio = 2.0;
    let overtoneAmp = 0.18;
    let clickFreq = 1800;

    switch (biome.soundMaterial) {
      case 'wood':
        osc.type = 'sine';
        osc2.type = 'sine';
        overtoneRatio = 3.98; // Authentic rosewood marimba partial!
        overtoneAmp = 0.22;
        decay = 0.22;
        clickFreq = 1250;
        break;
      case 'ceramic':
      case 'porcelain':
        osc.type = 'sine';
        osc2.type = 'triangle';
        overtoneRatio = 2.76; // Glassy porcelain bell partial
        overtoneAmp = 0.16;
        decay = 0.34;
        clickFreq = 3200;
        break;
      case 'sandstone':
      case 'basalt':
        osc.type = 'triangle';
        osc2.type = 'sine';
        overtoneRatio = 1.5;
        overtoneAmp = 0.18;
        decay = 0.26;
        clickFreq = 1100;
        break;
      default: // travertine stone & marble
        osc.type = 'sine';
        osc2.type = 'triangle';
        overtoneRatio = 2.0;
        overtoneAmp = 0.15;
        decay = 0.26;
        clickFreq = 1950;
        break;
    }

    if (ev.tileKind === 'slick') {
      overtoneRatio = 3.0;
      clickFreq = 3800;
      decay = 0.32;
    }

    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * overtoneRatio, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + decay);

    gain2.gain.setValueAtTime(0.0001, now);
    gain2.gain.linearRampToValueAtTime(0.28 * overtoneAmp, now + 0.003);
    gain2.gain.exponentialRampToValueAtTime(0.0008, now + decay * 0.55);

    osc.connect(gain);
    osc2.connect(gain2);
    gain.connect(pan);
    gain2.connect(pan);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + decay + 0.03);
    osc2.stop(now + decay + 0.03);

    // Crisp physical contact knock transient (bandpass-filtered noise)
    this.playNoiseBurst(now, clickFreq, 3.2, 0.022, 0.16, pan);

    // 2. Beat-Locked Warm Felt Kick / Frame Drum on downbeats & crisp Wood-Rim groove on backbeats
    if (barBeat === 0 || barBeat === 2) {
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      const startHz = barBeat === 0 ? 112 : 94;
      kick.frequency.setValueAtTime(startHz, now);
      kick.frequency.exponentialRampToValueAtTime(44, now + 0.095);
      kGain.gain.setValueAtTime(0.0001, now);
      kGain.gain.linearRampToValueAtTime(barBeat === 0 ? 0.34 : 0.22, now + 0.005);
      kGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
      kick.connect(kGain);
      kGain.connect(this.dryGain);
      kick.start(now);
      kick.stop(now + 0.22);
    } else if (ev.biomeIndex >= 1 || ev.streak >= 3) {
      // Crisp organic wood-rim / clava backbeat pulse!
      const rimPan = ctx.createStereoPanner();
      rimPan.pan.value = barBeat === 1 ? -0.22 : 0.22;
      rimPan.connect(this.dryGain);
      rimPan.connect(this.reverbNode);
      this.playNoiseBurst(now, 2450, 7.5, 0.018, 0.11, rimPan);
      const rimOsc = ctx.createOscillator();
      const rimG = ctx.createGain();
      rimOsc.type = 'sine';
      rimOsc.frequency.setValueAtTime(barBeat === 1 ? 820 : 940, now);
      rimG.gain.setValueAtTime(0.0001, now);
      rimG.gain.linearRampToValueAtTime(0.055, now + 0.002);
      rimG.gain.exponentialRampToValueAtTime(0.0006, now + 0.045);
      rimOsc.connect(rimG);
      rimG.connect(rimPan);
      rimOsc.start(now);
      rimOsc.stop(now + 0.06);
    }

    // 3. Warm Plucked Upright/Felt Bass on chord changes (barBeat 0, and syncopated 2.5/3 when grooving)
    if (barBeat === 0 || (barBeat === 2 && ev.streak >= 2)) {
      const bassDeg = barBeat === 0 ? chordDeg : chordDeg + 4;
      const bassHz = this.scaleNoteHz(ev.biomeIndex, bassDeg, -2);
      const bOsc = ctx.createOscillator();
      const bFilt = ctx.createBiquadFilter();
      const bGain = ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bassHz, now);
      bFilt.type = 'lowpass';
      bFilt.frequency.setValueAtTime(620, now);
      bFilt.frequency.exponentialRampToValueAtTime(190, now + 0.38);
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime(barBeat === 0 ? 0.28 : 0.18, now + 0.012);
      bGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
      bOsc.connect(bFilt);
      bFilt.connect(bGain);
      bGain.connect(this.dryGain);
      bGain.connect(this.reverbNode);
      bOsc.start(now);
      bOsc.stop(now + 0.68);
    }

    // 4. Lush Warm Sunlit Pad Chord on bar changes (blooms richer as streak/flow rises!)
    if (barBeat === 0 && beatInt !== this.lastChordBeat && beatInt >= 4) {
      this.lastChordBeat = beatInt;
      const padLevel = ev.streak >= 5 ? 0.085 : ev.streak >= 2 ? 0.055 : 0.032;
      const chordOffsets = [0, 2, 4, 6];
      const padDur = BEAT_DURATION * 4.2;
      for (let v = 0; v < chordOffsets.length; v++) {
        const hz = this.scaleNoteHz(ev.biomeIndex, chordDeg + chordOffsets[v], v === 0 ? -1 : 0);
        const pOsc = ctx.createOscillator();
        const pFilt = ctx.createBiquadFilter();
        const pGain = ctx.createGain();
        pOsc.type = v % 2 === 0 ? 'sine' : 'triangle';
        pOsc.frequency.setValueAtTime(hz, now);
        pOsc.detune.setValueAtTime((v - 1.5) * 4.5, now);
        pFilt.type = 'lowpass';
        pFilt.frequency.value = 950 + ev.streak * 65;
        pGain.gain.setValueAtTime(0.0001, now);
        pGain.gain.linearRampToValueAtTime(padLevel, now + 0.28);
        pGain.gain.exponentialRampToValueAtTime(0.0006, now + padDur);
        pOsc.connect(pFilt);
        pFilt.connect(pGain);
        pGain.connect(this.reverbNode);
        pGain.connect(this.dryGain);
        pOsc.start(now);
        pOsc.stop(now + padDur + 0.05);
      }
    }
  }

  private playOffbeatApex(ev: SimEvent, now: number): void {
    const ctx = this.ctx!;
    // Delicate bamboo brush shaker on every bounce apex (creates infectious lilting swing!)
    const pan = ctx.createStereoPanner();
    const beatIdx = Math.floor(ev.beat);
    pan.pan.value = beatIdx % 2 === 0 ? -0.32 : 0.32;
    pan.connect(this.dryGain);
    this.playNoiseBurst(now, 6400, 1.4, 0.036, 0.065, pan, 'highpass');

    // Subtle kalimba harmonic off-beat sparkle when player builds streak!
    if (ev.streak >= 2) {
      const biome = getBiome(ev.biomeIndex);
      const chordBar = Math.floor(beatIdx / 4) % biome.chordDegrees.length;
      const chordDeg = biome.chordDegrees[chordBar];
      const noteDeg = chordDeg + (beatIdx % 2 === 0 ? 4 : 6);
      const hz = this.scaleNoteHz(ev.biomeIndex, noteDeg, 1);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0006, now + 0.24);
      osc.connect(g);
      g.connect(pan);
      g.connect(this.delayGain);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  private playMedallionChime(ev: SimEvent, now: number): void {
    const ctx = this.ctx!;
    // Ascending radiant celesta bell climbing the biome's scale with your streak!
    const deg = ev.streak % 10;
    const hz = this.scaleNoteHz(ev.biomeIndex, deg, 1);
    const hzFifth = this.scaleNoteHz(ev.biomeIndex, deg + 4, 1);

    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.5, Math.min(0.5, ev.x * 0.09));
    pan.connect(this.dryGain);
    pan.connect(this.reverbNode);
    pan.connect(this.delayGain);

    for (const [f, amp, dur] of [
      [hz, 0.20, 0.55],
      [hz * 2.0, 0.07, 0.32],
      [hzFifth, 0.08, 0.42],
    ] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0006, now + dur);
      o.connect(g);
      g.connect(pan);
      o.start(now);
      o.stop(now + dur + 0.04);
    }
  }

  private playResonatorBowl(ev: SimEvent, now: number): void {
    const ctx = this.ctx!;
    // Shimmering Bronze Singing Bowl + Soaring Harmonic Glide for 2-beat sky-vault!
    const rootHz = this.scaleNoteHz(ev.biomeIndex, 0, 0);
    const fifthHz = this.scaleNoteHz(ev.biomeIndex, 4, 0);
    const highHz = this.scaleNoteHz(ev.biomeIndex, 2, 1);
    const dur = BEAT_DURATION * 2.3;

    for (const [f, amp, det] of [
      [rootHz, 0.22, 0],
      [rootHz, 0.14, 6],
      [fifthHz, 0.16, -4],
      [highHz, 0.12, 3],
    ] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * 0.995, now);
      o.frequency.exponentialRampToValueAtTime(f * 1.005, now + 0.22);
      o.detune.value = det;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0006, now + dur);
      o.connect(g);
      g.connect(this.dryGain);
      g.connect(this.reverbNode);
      g.connect(this.delayGain);
      o.start(now);
      o.stop(now + dur + 0.05);
    }
  }

  private playCrumbleShards(now: number): void {
    const ctx = this.ctx!;
    // Staggered dry terracotta pottery shard clinks
    for (let i = 0; i < 4; i++) {
      const t = now + 0.015 + i * 0.032 + Math.random() * 0.015;
      const pan = ctx.createStereoPanner();
      pan.pan.value = (i - 1.5) * 0.32;
      pan.connect(this.dryGain);
      pan.connect(this.reverbNode);
      this.playNoiseBurst(t, 1900 + i * 520, 6.5, 0.035, 0.13, pan);
    }
  }

  private playNearMissGlint(ev: SimEvent, now: number): void {
    const ctx = this.ctx!;
    const hz = this.scaleNoteHz(ev.biomeIndex, 6, 2);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(hz * 0.92, now);
    o.frequency.exponentialRampToValueAtTime(hz * 1.08, now + 0.12);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
    o.connect(g);
    g.connect(this.reverbNode);
    g.connect(this.delayGain);
    o.start(now);
    o.stop(now + 0.30);
  }

  private playThresholdWindChimes(ev: SimEvent, now: number): void {
    const ctx = this.ctx!;
    // Radiant 5-note temple wind-chime cascade across stereo as a new architectural place opens!
    const degrees = [0, 2, 4, 6, 9];
    for (let i = 0; i < degrees.length; i++) {
      const t = now + i * 0.075;
      const hz = this.scaleNoteHz(ev.biomeIndex, degrees[i], 1);
      const pan = ctx.createStereoPanner();
      pan.pan.value = -0.6 + i * 0.3;
      pan.connect(this.reverbNode);
      pan.connect(this.delayGain);
      pan.connect(this.dryGain);

      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.15);
      o.connect(g);
      g.connect(pan);
      o.start(t);
      o.stop(t + 1.2);
    }
  }

  private playRimGlance(now: number): void {
    const ctx = this.ctx!;
    this.playNoiseBurst(now, 1450, 4.0, 0.03, 0.22, this.dryGain);
    this.playNoiseBurst(now + 0.05, 1100, 3.5, 0.025, 0.14, this.dryGain);
  }

  private playDeathSound(ev: SimEvent, now: number): void {
    const ctx = this.ctx!;
    if (ev.reason && ev.reason !== 'fell') {
      // Heavy hollow ceramic-on-stone knock!
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(260, now);
      o.frequency.exponentialRampToValueAtTime(92, now + 0.12);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      o.connect(g);
      g.connect(this.dryGain);
      g.connect(this.reverbNode);
      o.start(now);
      o.stop(now + 0.18);
      this.playNoiseBurst(now, 1400, 2.2, 0.055, 0.28, this.dryGain);
    }

    // Soft downward airy whoosh + gentle warm descending two-note sigh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 1.6;
    filt.frequency.setValueAtTime(880, now);
    filt.frequency.exponentialRampToValueAtTime(180, now + 0.55);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.16, now + 0.08);
    ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);
    src.connect(filt);
    filt.connect(ng);
    ng.connect(this.reverbNode);
    ng.connect(this.dryGain);
    src.start(now);
    src.stop(now + 0.62);

    const n1 = this.scaleNoteHz(ev.biomeIndex, 4, 0);
    const n2 = this.scaleNoteHz(ev.biomeIndex, 0, 0);
    for (const [hz, delay] of [
      [n1, 0.02],
      [n2, 0.18],
    ] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hz, now + delay);
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.linearRampToValueAtTime(0.14, now + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0006, now + delay + 0.42);
      o.connect(g);
      g.connect(this.reverbNode);
      g.connect(this.dryGain);
      o.start(now + delay);
      o.stop(now + delay + 0.45);
    }
  }

  private playNoiseBurst(
    startTime: number,
    freq: number,
    q: number,
    dur: number,
    amp: number,
    dest: AudioNode,
    filterType: BiquadFilterType = 'bandpass',
  ): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(freq, startTime);
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(amp, startTime + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0005, startTime + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(dest);
    src.start(startTime, Math.random() * 0.5, dur + 0.02);
  }
}
