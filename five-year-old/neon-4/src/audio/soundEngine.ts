import type { FartStyle, ParentSettings } from '../types';

// Joyful F-major pentatonic scale spanning 3 octaves (always consonant!)
const PENTATONIC_HZ = [
  349.23, // F4
  392.0,  // G4
  440.0,  // A4
  523.25, // C5
  587.33, // D5
  698.46, // F5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1396.91,// F6
];

// Gentle lullaby melody (F major / D minor dreamy music-box phrase)
const LULLABY_SEQ = [
  523.25, 440.0, 392.0, 349.23,
  440.0, 523.25, 587.33, 523.25,
  698.46, 587.33, 523.25, 440.0,
  392.0, 440.0, 349.23, 349.23,
];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;
  private volumeScale: number = 0.82;
  private fartScale: number = 1.0;
  private activeVoices: number = 0;
  private readonly maxVoices = 26;
  private lullabyTimer: number = 0;
  private lullabyStep: number = 0;
  private ambientTimer: number = 0;
  private lastRainbowNoteTime: number = 0;

  public applySettings(settings: ParentSettings): void {
    this.volumeScale =
      settings.volume === 'quiet' ? 0.38 : settings.volume === 'loud' ? 1.0 : 0.78;
    this.fartScale = settings.fartLevel === 'gentle' ? 0.52 : 1.0;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volumeScale, this.ctx.currentTime, 0.05);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public unlock(): void {
    if (this.muted) return;
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.setupGraph(this.ctx);
      } catch {
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private setupGraph(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.16;

    const master = ctx.createGain();
    master.gain.value = this.volumeScale;

    master.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = master;

    // Synthesize soft airy storybook reverb impulse response
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * 1.15);
    const impulse = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let s = ch === 0 ? 12345 : 67891;
      for (let i = 0; i < len; i++) {
        s = (s * 16807) % 2147483647;
        const white = (s / 2147483647) * 2 - 1;
        const env = Math.pow(1 - i / len, 2.7);
        data[i] = white * env * 0.45;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;

    const reverbLP = ctx.createBiquadFilter();
    reverbLP.type = 'lowpass';
    reverbLP.frequency.value = 3400;

    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.28;

    reverbGain.connect(convolver);
    convolver.connect(reverbLP);
    reverbLP.connect(master);
    this.reverbSend = reverbGain;

    // Pre-generate 1.5s white noise buffer for puffs, splashes, sneezes & farts
    const nLen = Math.floor(rate * 1.5);
    const nBuf = ctx.createBuffer(1, nLen, rate);
    const nData = nBuf.getChannelData(0);
    let ns = 98765;
    for (let i = 0; i < nLen; i++) {
      ns = (ns * 48271) % 2147483647;
      nData[i] = (ns / 2147483647) * 2 - 1;
    }
    this.noiseBuffer = nBuf;
  }

  private ready(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || !this.masterGain) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.activeVoices >= this.maxVoices) return null;
    return this.ctx;
  }

  private trackVoice(durationSec: number): void {
    this.activeVoices++;
    setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    }, Math.max(30, durationSec * 1000 + 40));
  }

  // --- MUSICAL CHIMES, HARP, MARIMBA, XYLOPHONE ---

  public playPentatonicNote(
    index: number,
    options?: { volume?: number; timber?: 'harp' | 'marimba' | 'bell' | 'lullaby'; detune?: number }
  ): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;

    const idx = ((Math.round(index) % PENTATONIC_HZ.length) + PENTATONIC_HZ.length) % PENTATONIC_HZ.length;
    const freq = PENTATONIC_HZ[idx];
    const timber = options?.timber ?? 'harp';
    const vol = (options?.volume ?? 0.22);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const env = ctx.createGain();
    const lp = ctx.createBiquadFilter();

    lp.type = 'lowpass';
    if (timber === 'marimba') {
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.5, now);
      osc2.frequency.setValueAtTime(freq * 2.0, now);
      lp.frequency.setValueAtTime(2200, now);
      lp.frequency.exponentialRampToValueAtTime(600, now + 0.28);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(vol, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    } else if (timber === 'bell') {
      osc.type = 'sine';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2.756, now);
      lp.frequency.setValueAtTime(5200, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(vol * 0.85, now + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    } else if (timber === 'lullaby') {
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);
      lp.frequency.setValueAtTime(1600, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(vol * 0.55, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
    } else {
      // harp
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);
      lp.frequency.setValueAtTime(4200, now);
      lp.frequency.exponentialRampToValueAtTime(1100, now + 0.65);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(vol, now + 0.009);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    }

    if (options?.detune) {
      osc.detune.value = options.detune;
      osc2.detune.value = options.detune;
    }

    const harmGain = ctx.createGain();
    harmGain.gain.value = timber === 'marimba' ? 0.14 : timber === 'lullaby' ? 0.12 : 0.25;

    osc.connect(lp);
    osc2.connect(harmGain);
    harmGain.connect(lp);
    lp.connect(env);
    env.connect(this.masterGain);
    if (this.reverbSend) env.connect(this.reverbSend);

    const dur = timber === 'lullaby' ? 1.35 : timber === 'bell' ? 0.9 : 0.78;
    osc.start(now);
    osc2.start(now);
    osc.stop(now + dur);
    osc2.stop(now + dur);
    this.trackVoice(dur);
  }

  public playRainbowStrokeNote(heightNorm: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    if (ctx.currentTime - this.lastRainbowNoteTime < 0.065) return;
    this.lastRainbowNoteTime = ctx.currentTime;
    const idx = Math.floor((1 - Math.max(0, Math.min(1, heightNorm))) * (PENTATONIC_HZ.length - 1));
    this.playPentatonicNote(idx, { volume: 0.16, timber: 'harp' });
  }

  public playSparkleGlissando(up: boolean = true, steps: number = 6, vol: number = 0.16): void {
    const ctx = this.ready();
    if (!ctx) return;
    for (let i = 0; i < steps; i++) {
      const idx = up ? i + 2 : PENTATONIC_HZ.length - 1 - i;
      setTimeout(() => {
        this.playPentatonicNote(idx, { volume: vol, timber: 'bell' });
      }, i * 52);
    }
  }

  // --- BUBBLES & WATER ---

  public playBubblePop(sizeNorm: number = 0.5): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Larger bubbles = deeper hollow bloop; small bubbles = crisp high pip!
    const baseHz = 560 - Math.max(0, Math.min(1, sizeNorm)) * 280;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 2.55, now + 0.055);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.28, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(env);
    env.connect(this.masterGain);
    if (this.reverbSend) env.connect(this.reverbSend);

    osc.start(now);
    osc.stop(now + 0.085);
    this.trackVoice(0.09);

    // Pair every bubble pop with a tiny delicate fairy shimmer chime!
    const noteIdx = Math.floor((1 - Math.max(0, Math.min(1, sizeNorm))) * 7) + 3;
    this.playPentatonicNote(noteIdx, { volume: 0.09, timber: 'bell' });
  }

  public playBubbleBlow(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);

    lfo.frequency.value = 18;
    lfoGain.gain.value = 34;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.14, now + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.3);
    lfo.stop(now + 0.3);
    this.trackVoice(0.32);
  }

  public playSplash(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.26);
    bp.Q.value = 1.4;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.masterGain);

    src.start(now);
    src.stop(now + 0.32);
    this.trackVoice(0.35);

    // A couple water bloop droplets
    this.playWaterBloop(now + 0.03, 420);
    this.playWaterBloop(now + 0.09, 640);
  }

  private playWaterBloop(startTime: number, baseHz: number, vol: number = 0.14): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseHz, startTime);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 2.1, startTime + 0.075);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(vol, startTime + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.09);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + 0.1);
  }

  public playScrubSqueak(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(1050, now + 0.1);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
    this.trackVoice(0.14);
  }

  // --- THE MASTERPIECE CARTOON FART SYNTHESIZER ---

  public playFart(style: FartStyle = 'raspberry', pitchScale: number = 1.0): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const gainMul = this.fartScale;

    if (style === 'squeaker') {
      this.synthFartBurst(ctx, now, {
        dur: 0.24,
        startHz: 245 * pitchScale,
        midHz: 375 * pitchScale,
        endHz: 190 * pitchScale,
        flutterHz: 46,
        formantStart: 980,
        formantEnd: 460,
        vol: 0.34 * gainMul,
        noiseVol: 0.07 * gainMul,
      });
      return;
    }

    if (style === 'raspberry') {
      this.synthFartBurst(ctx, now, {
        dur: 0.48,
        startHz: 118 * pitchScale,
        midHz: 94 * pitchScale,
        endHz: 62 * pitchScale,
        flutterHz: 27,
        formantStart: 760,
        formantEnd: 240,
        vol: 0.46 * gainMul,
        noiseVol: 0.15 * gainMul,
      });
      return;
    }

    if (style === 'tuba') {
      this.synthFartBurst(ctx, now, {
        dur: 0.62,
        startHz: 86 * pitchScale,
        midHz: 78 * pitchScale,
        endHz: 48 * pitchScale,
        flutterHz: 19,
        formantStart: 540,
        formantEnd: 170,
        vol: 0.52 * gainMul,
        noiseVol: 0.1 * gainMul,
      });
      return;
    }

    if (style === 'bubbly') {
      this.synthFartBurst(ctx, now, {
        dur: 0.54,
        startHz: 108 * pitchScale,
        midHz: 88 * pitchScale,
        endHz: 66 * pitchScale,
        flutterHz: 23,
        formantStart: 620,
        formantEnd: 260,
        vol: 0.38 * gainMul,
        noiseVol: 0.11 * gainMul,
      });
      // Wet bathtub bloops popping right through it!
      const bloopTimes = [0.04, 0.12, 0.21, 0.31, 0.42];
      const bloopHz = [310, 440, 360, 520, 610];
      for (let i = 0; i < bloopTimes.length; i++) {
        this.playWaterBloop(now + bloopTimes[i], bloopHz[i] * pitchScale, 0.2 * gainMul);
      }
      return;
    }

    if (style === 'rapid') {
      // Hilarious poot-poot-poot-poot-PRRRT!
      const offsets = [0, 0.1, 0.19, 0.28, 0.38];
      for (let i = 0; i < offsets.length; i++) {
        const isLast = i === offsets.length - 1;
        this.synthFartBurst(ctx, now + offsets[i], {
          dur: isLast ? 0.36 : 0.085,
          startHz: (130 + i * 24) * pitchScale,
          midHz: (145 + i * 18) * pitchScale,
          endHz: (isLast ? 70 : 110 + i * 14) * pitchScale,
          flutterHz: isLast ? 26 : 38,
          formantStart: isLast ? 820 : 720 + i * 70,
          formantEnd: isLast ? 230 : 480,
          vol: (isLast ? 0.44 : 0.3) * gainMul,
          noiseVol: 0.1 * gainMul,
        });
      }
      return;
    }

    if (style === 'balloon') {
      // Loose deflating cartoon balloon: pbbbb-wheee-prrr-pfft!
      this.synthFartBurst(ctx, now, {
        dur: 0.72,
        startHz: 390 * pitchScale,
        midHz: 520 * pitchScale,
        endHz: 115 * pitchScale,
        flutterHz: 52,
        formantStart: 1350,
        formantEnd: 320,
        vol: 0.36 * gainMul,
        noiseVol: 0.12 * gainMul,
      });
      return;
    }

    // 'mega' — THE LEGENDARY RAINBOW SUPER-TOOT!
    // 1) Cheeky tiny squeak prelude
    this.synthFartBurst(ctx, now, {
      dur: 0.12,
      startHz: 290 * pitchScale,
      midHz: 350 * pitchScale,
      endHz: 260 * pitchScale,
      flutterHz: 45,
      formantStart: 1050,
      formantEnd: 700,
      vol: 0.28 * gainMul,
      noiseVol: 0.06 * gainMul,
    });
    // 2) Giant rolling brassy rainbow-cloud raspberry
    this.synthFartBurst(ctx, now + 0.14, {
      dur: 0.85,
      startHz: 112 * pitchScale,
      midHz: 84 * pitchScale,
      endHz: 46 * pitchScale,
      flutterHz: 24,
      formantStart: 920,
      formantEnd: 185,
      vol: 0.56 * gainMul,
      noiseVol: 0.18 * gainMul,
    });
    // 3) Bubbly tail bloops
    this.playWaterBloop(now + 0.32, 340, 0.2 * gainMul);
    this.playWaterBloop(now + 0.48, 490, 0.2 * gainMul);
    this.playWaterBloop(now + 0.68, 620, 0.22 * gainMul);
    // 4) Sparkly magical rainbow harp flourish right after!
    setTimeout(() => {
      this.playSparkleGlissando(true, 7, 0.15);
    }, 520);
  }

  private synthFartBurst(
    ctx: AudioContext,
    startTime: number,
    cfg: {
      dur: number;
      startHz: number;
      midHz: number;
      endHz: number;
      flutterHz: number;
      formantStart: number;
      formantEnd: number;
      vol: number;
      noiseVol: number;
    }
  ): void {
    if (!this.masterGain) return;
    const { dur, startHz, midHz, endHz, flutterHz, formantStart, formantEnd, vol, noiseVol } = cfg;

    // Core buzzing oscillator (sawtooth + sub triangle)
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(startHz, startTime);
    osc.frequency.linearRampToValueAtTime(midHz, startTime + dur * 0.35);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, endHz), startTime + dur);

    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(startHz * 0.5, startTime);
    sub.frequency.exponentialRampToValueAtTime(Math.max(24, endHz * 0.5), startTime + dur);
    const subGain = ctx.createGain();
    subGain.gain.value = 0.42;

    // Lip-flutter FM & AM modulation (what makes it genuinely comedic & flapping!)
    const flutter = ctx.createOscillator();
    flutter.type = 'sine';
    flutter.frequency.setValueAtTime(flutterHz, startTime);
    flutter.frequency.linearRampToValueAtTime(flutterHz * 0.62, startTime + dur);

    const flutterFM = ctx.createGain();
    flutterFM.gain.value = startHz * 0.26;
    flutter.connect(flutterFM);
    flutterFM.connect(osc.frequency);

    // Vowel-like resonant formant filter
    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.value = 3.2;
    formant.frequency.setValueAtTime(formantStart, startTime);
    formant.frequency.exponentialRampToValueAtTime(Math.max(120, formantEnd), startTime + dur);

    // Warm low body shelf so it's round and cartoon-like, never harsh
    const lowBody = ctx.createBiquadFilter();
    lowBody.type = 'lowpass';
    lowBody.frequency.setValueAtTime(formantStart * 2.1, startTime);
    lowBody.frequency.exponentialRampToValueAtTime(520, startTime + dur);

    // Amplitude envelope with flutter ripples
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, startTime);
    amp.gain.linearRampToValueAtTime(vol, startTime + Math.min(0.03, dur * 0.18));
    amp.gain.setValueAtTime(vol * 0.88, startTime + dur * 0.65);
    amp.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    const flutterAM = ctx.createGain();
    flutterAM.gain.value = vol * 0.34;
    flutter.connect(flutterAM);
    flutterAM.connect(amp.gain);

    osc.connect(formant);
    sub.connect(subGain);
    subGain.connect(lowBody);
    formant.connect(lowBody);
    lowBody.connect(amp);
    amp.connect(this.masterGain);

    osc.start(startTime);
    sub.start(startTime);
    flutter.start(startTime);
    osc.stop(startTime + dur + 0.03);
    sub.stop(startTime + dur + 0.03);
    flutter.stop(startTime + dur + 0.03);

    // Breathy raspberry air-puff noise layer
    if (this.noiseBuffer && noiseVol > 0.01) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const nBP = ctx.createBiquadFilter();
      nBP.type = 'bandpass';
      nBP.frequency.setValueAtTime(formantStart * 1.4, startTime);
      nBP.frequency.exponentialRampToValueAtTime(Math.max(220, formantEnd * 1.2), startTime + dur);
      nBP.Q.value = 1.8;

      const nEnv = ctx.createGain();
      nEnv.gain.setValueAtTime(0.0001, startTime);
      nEnv.gain.linearRampToValueAtTime(noiseVol, startTime + 0.02);
      nEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      nSrc.connect(nBP);
      nBP.connect(nEnv);
      nEnv.connect(this.masterGain);
      nSrc.start(startTime);
      nSrc.stop(startTime + dur + 0.02);
    }

    this.trackVoice(dur + 0.05);
  }

  // --- EXPRESSIVE CARTOON VOCALS & ACTION SFX ---

  public playGiggle(pitch: number = 1.0): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const chirps = [0, 0.095, 0.19, 0.29];
    const baseNotes = [620, 740, 690, 860];

    for (let i = 0; i < chirps.length; i++) {
      const t = now + chirps[i];
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = 'triangle';
      const hz = baseNotes[i] * pitch;
      osc.frequency.setValueAtTime(hz * 0.88, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.18, t + 0.055);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.95, t + 0.082);

      bp.type = 'bandpass';
      bp.frequency.value = hz * 1.6;
      bp.Q.value = 2.2;

      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.22, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.088);

      osc.connect(bp);
      bp.connect(env);
      env.connect(this.masterGain);
      if (this.reverbSend) env.connect(this.reverbSend);

      osc.start(t);
      osc.stop(t + 0.095);
    }
    this.trackVoice(0.42);
  }

  public playHappyNeigh(pitch: number = 1.0): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(920 * pitch, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.38);

    vib.frequency.value = 22;
    vibGain.gain.value = 55 * pitch;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 * pitch, now);
    bp.frequency.exponentialRampToValueAtTime(750 * pitch, now + 0.38);
    bp.Q.value = 3.0;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.18, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc.connect(bp);
    bp.connect(env);
    env.connect(this.masterGain);
    if (this.reverbSend) env.connect(this.reverbSend);

    osc.start(now);
    vib.start(now);
    osc.stop(now + 0.44);
    vib.stop(now + 0.44);
    this.trackVoice(0.46);
  }

  public playChomp(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240 + i * 60, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.075);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.24, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.095);
    }
    this.trackVoice(0.24);
  }

  public playBoing(pitch: number = 1.0): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(160 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.22);

    lfo.frequency.value = 18;
    lfoG.gain.value = 48 * pitch;
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.28, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.36);
    lfo.stop(now + 0.36);
    this.trackVoice(0.38);
  }

  public playSneeze(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Cute "ah-" inhale chirp
    const osc = ctx.createOscillator();
    const oEnv = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(460, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.14);
    oEnv.gain.setValueAtTime(0.0001, now);
    oEnv.gain.linearRampToValueAtTime(0.16, now + 0.04);
    oEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(oEnv);
    oEnv.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);

    // "-CHOO!" soft sneeze burst
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now + 0.18);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.42);
    bp.Q.value = 1.6;
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.0001, now + 0.18);
    nEnv.gain.linearRampToValueAtTime(0.3, now + 0.21);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    n.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(this.masterGain);
    n.start(now + 0.18);
    n.stop(now + 0.47);
    this.trackVoice(0.5);
  }

  public playEggTap(stage: number): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    const base = 320 + stage * 110;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.07);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.28, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
    this.trackVoice(0.15);
  }

  public playFanfare(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const notes = [0, 2, 3, 5, 7];
    notes.forEach((n, i) => {
      setTimeout(() => {
        this.playPentatonicNote(n, { volume: 0.22, timber: i === notes.length - 1 ? 'bell' : 'harp' });
      }, i * 85);
    });
  }

  public playMagicSpell(): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.playSplash();
    this.playSparkleGlissando(true, 9, 0.18);
  }

  public playYawn(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.linearRampToValueAtTime(510, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(250, now + 0.95);

    lp.type = 'lowpass';
    lp.frequency.value = 900;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.13, now + 0.24);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);

    osc.connect(lp);
    lp.connect(env);
    env.connect(this.masterGain);
    if (this.reverbSend) env.connect(this.reverbSend);

    osc.start(now);
    osc.stop(now + 1.05);
    this.trackVoice(1.08);
  }

  public playSoftPurr(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 148;
    lfo.frequency.value = 16;
    lfoG.gain.value = 0.04;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.08, now + 0.15);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    lfo.connect(lfoG);
    lfoG.connect(env.gain);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.68);
    lfo.stop(now + 0.68);
    this.trackVoice(0.7);
  }

  public playUiPop(pitchIdx: number = 4): void {
    this.playPentatonicNote(pitchIdx, { volume: 0.18, timber: 'marimba' });
  }

  // Gentle ambient music-box / twilight lullaby ticker
  public tickAmbience(dt: number, twilightFactor: number, isSleeping: boolean): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;

    if (twilightFactor > 0.55) {
      // Soft music-box lullaby during twilight & bedtime
      this.lullabyTimer -= dt;
      if (this.lullabyTimer <= 0) {
        const hz = LULLABY_SEQ[this.lullabyStep % LULLABY_SEQ.length];
        this.lullabyStep++;
        this.lullabyTimer = isSleeping ? 1.45 : 1.05;
        this.playLullabyFreq(hz, isSleeping ? 0.08 : 0.11);
      }
    } else {
      // Subtle daytime wind-chime sparkle occasionally
      this.ambientTimer -= dt;
      if (this.ambientTimer <= 0) {
        this.ambientTimer = 3.8 + ((this.lullabyStep * 7) % 3) * 0.9;
        const noteIdx = (this.lullabyStep * 3) % PENTATONIC_HZ.length;
        this.lullabyStep++;
        this.playPentatonicNote(noteIdx, { volume: 0.045, timber: 'bell' });
      }
    }
  }

  private playLullabyFreq(freq: number, vol: number): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const env = ctx.createGain();
    const hGain = ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.value = freq;
    osc2.frequency.value = freq * 2;
    hGain.gain.value = 0.08;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);

    osc.connect(env);
    osc2.connect(hGain);
    hGain.connect(env);
    env.connect(this.masterGain);
    if (this.reverbSend) env.connect(this.reverbSend);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.65);
    osc2.stop(now + 1.65);
    this.trackVoice(1.7);
  }
}
