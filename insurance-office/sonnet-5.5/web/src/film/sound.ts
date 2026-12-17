/**
 * The film's sound, made here from oscillators and noise: a quiet piece for a
 * morning on the lake (D major, 72 bpm, eighteen bars) and the small sounds of
 * somebody working. No recordings, nothing downloaded.
 */
const BEAT = 60 / 72;
const BAR = BEAT * 4;
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

// bass, then the notes of the pad
const CHORDS: Record<string, [number, number[]]> = {
  Dmaj9: [38, [57, 61, 64, 66]],
  Bm11: [35, [57, 59, 62, 64]],
  Gmaj7: [31, [55, 59, 62, 66]],
  A9s: [33, [55, 59, 62, 64]],
  A6: [33, [57, 61, 64, 66]],
  Fsm7: [30, [57, 61, 64, 66]],
  Gmaj9: [31, [57, 59, 62, 66]],
  Em9: [28, [55, 59, 62, 66]],
};
const SONG = ["Dmaj9", "Dmaj9", "Bm11", "Bm11", "Gmaj7", "Gmaj7", "A9s", "A6", "Fsm7", "Gmaj9", "Em9", "A9s", "Dmaj9", "Bm11", "Gmaj7", "A6", "Dmaj9", "Dmaj9"];

// a few long notes over the second half: [bar, beat, midi, beats]
const TUNE: [number, number, number, number][] = [
  [8, 0, 73, 1.5], [8, 1.5, 76, 2.5], [9, 0, 74, 3], [10, 0, 71, 1.5], [10, 1.5, 74, 2.5], [11, 0, 73, 3.5],
  [12, 0, 78, 2], [12, 2, 76, 2], [13, 0, 74, 3], [13, 3, 73, 1], [14, 0, 71, 2], [14, 2, 74, 2],
  [15, 0, 73, 2], [15, 2, 76, 2], [16, 0, 78, 4], [17, 0, 74, 4],
];

export class Sound {
  ctx: AudioContext;
  private out: GainNode;
  private music: GainNode;
  private wet: GainNode;
  private noise: AudioBuffer;

  constructor(context: BaseAudioContext = new AudioContext()) {
    this.ctx = context as AudioContext;
    const c = this.ctx;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 3;
    comp.connect(c.destination);
    this.out = c.createGain();
    this.out.gain.value = 2.3;
    this.out.connect(comp);
    this.music = c.createGain();
    this.music.gain.value = 0.8;
    this.music.connect(this.out);

    const verb = c.createConvolver();
    const len = Math.floor(c.sampleRate * 2.4);
    const ir = c.createBuffer(2, len, c.sampleRate);
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = rand() * Math.pow(1 - i / len, 3.2);
    }
    verb.buffer = ir;
    this.wet = c.createGain();
    this.wet.gain.value = 0.34;
    this.wet.connect(verb);
    verb.connect(this.out);

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = rand();
  }

  /** One decaying tone. */
  private tone(at: number, freq: number, peak: number, decay: number, type: OscillatorType = "sine", to: AudioNode = this.out, attack = 0.005, send = 0.5) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    o.connect(g);
    g.connect(to);
    if (send) {
      const s = c.createGain();
      s.gain.value = send;
      g.connect(s);
      s.connect(this.wet);
    }
    o.start(at);
    o.stop(at + attack + decay + 0.05);
  }

  private hiss(at: number, freq: number, q: number, peak: number, decay: number, to: AudioNode = this.out, sweep = 0) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(freq, at);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, at + decay);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.012, decay / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    src.connect(f);
    f.connect(g);
    g.connect(to);
    src.start(at, (at * 0.37) % 1);
    src.stop(at + decay + 0.05);
  }

  private pad(at: number, midi: number, dur: number, peak: number) {
    const c = this.ctx;
    const g = c.createGain();
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(700, at);
    f.frequency.linearRampToValueAtTime(1500, at + dur * 0.6);
    f.frequency.linearRampToValueAtTime(800, at + dur + 1);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + 0.9);
    g.gain.setValueAtTime(peak, at + dur - 0.2);
    g.gain.linearRampToValueAtTime(0.0001, at + dur + 1.1);
    for (const [detune, type] of [[-7, "triangle"], [7, "triangle"], [0, "sine"]] as [number, OscillatorType][]) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = hz(midi);
      o.detune.value = detune;
      o.connect(f);
      o.start(at);
      o.stop(at + dur + 1.2);
    }
    f.connect(g);
    g.connect(this.music);
    const s = c.createGain();
    s.gain.value = 0.6;
    g.connect(s);
    s.connect(this.wet);
  }

  /** A soft struck string. */
  private pluck(at: number, midi: number, peak: number) {
    const f = hz(midi);
    this.tone(at, f, peak, 1.4, "sine", this.music, 0.006, 0.7);
    this.tone(at, f * 2.001, peak * 0.28, 0.7, "sine", this.music, 0.004, 0.5);
    this.tone(at, f * 3.003, peak * 0.09, 0.3, "triangle", this.music, 0.003, 0.3);
  }

  private water(at: number, dur: number, peak: number) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 520;
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 0.23;
    depth.gain.value = 240;
    lfo.connect(depth);
    depth.connect(f.frequency);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + 1.2);
    g.gain.setValueAtTime(peak, at + Math.max(1.3, dur - 2));
    g.gain.linearRampToValueAtTime(0.0001, at + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.music);
    src.start(at);
    lfo.start(at);
    src.stop(at + dur);
    lfo.stop(at + dur);
  }

  /** Lay out the whole piece from `t0` (audio clock). */
  score(t0: number) {
    this.water(t0, 9, 0.11);
    this.water(t0 + 52, 8.5, 0.09);
    SONG.forEach((name, bar) => {
      const at = t0 + bar * BAR;
      if (at - t0 >= 59) return;
      const [bass, notes] = CHORDS[name]!;
      const last = bar >= 16;
      for (const n of notes) this.pad(at, n, last && bar === 17 ? 3.0 : BAR, 0.017);
      // bass on one, and a lighter one on three once the day is going
      this.tone(at, hz(bass + 12), 0.14, BEAT * 2.4, "sine", this.music, 0.03, 0.15);
      if (bar >= 4 && !last) this.tone(at + BEAT * 2.5, hz(bass + 12), 0.07, BEAT * 1.2, "sine", this.music, 0.02, 0.1);
      // the figure: eighth notes through the chord, sparse to begin with
      const up = [notes[0]!, notes[2]!, notes[3]! , notes[1]! + 12, notes[2]! + 12, notes[3]!, notes[1]! + 12, notes[2]!];
      for (let i = 0; i < 8; i++) {
        if (bar < 2 && i % 4) continue;
        if (bar < 4 && i % 2) continue;
        if (bar >= 16) break;
        const accent = i === 0 ? 1 : i % 2 ? 0.6 : 0.8;
        this.pluck(at + (i * BEAT) / 2 + (i % 2 ? 0.012 : 0), up[i]! + 12, 0.036 * accent);
      }
      // a brushed offbeat keeps it moving through the middle
      if (bar >= 4 && bar < 15) for (let b = 0; b < 4; b++) this.hiss(at + (b + 0.5) * BEAT, 7200, 0.9, b === 1 || b === 3 ? 0.022 : 0.012, 0.09, this.music);
    });
    for (const [bar, beat, midi, beats] of TUNE) {
      const at = t0 + bar * BAR + beat * BEAT;
      if (at - t0 > 58) continue;
      this.tone(at, hz(midi), 0.05, beats * BEAT + 0.6, "sine", this.music, 0.05, 0.9);
      this.tone(at, hz(midi) * 2, 0.008, beats * BEAT * 0.6, "sine", this.music, 0.05, 0.6);
    }
    // ring out
    const end = t0 + 16 * BAR;
    [62, 66, 69, 73, 76, 81].forEach((n, i) => this.pluck(end + i * 0.11, n, 0.045));
    // a shape for the minute: in quietly, fullest at the signature, away at the end
    const g = this.music.gain;
    g.setValueAtTime(0.62, t0);
    g.linearRampToValueAtTime(0.78, t0 + 14);
    g.linearRampToValueAtTime(0.7, t0 + 24);
    g.linearRampToValueAtTime(1.0, t0 + 39);
    g.linearRampToValueAtTime(0.8, t0 + 50);
    g.linearRampToValueAtTime(0.75, t0 + 57.5);
    g.linearRampToValueAtTime(0.0001, t0 + 60.5);
  }

  // ---- the sounds of work. While the browser holds sound back they are dropped,
  // not queued, so they can't all go off at once later.
  private get held() {
    return this.ctx.state === "suspended" && typeof AudioContext !== "undefined" && this.ctx instanceof AudioContext;
  }
  click() {
    if (this.held) return;
    const t = this.ctx.currentTime;
    this.hiss(t, 2600, 2.5, 0.27, 0.035);
    this.tone(t, 1500, 0.025, 0.04, "sine", this.out, 0.002, 0.15);
  }
  key() {
    if (this.held) return;
    const t = this.ctx.currentTime;
    this.hiss(t, 3200 + Math.random() * 900, 3, 0.13, 0.028);
    this.tone(t, 190 + Math.random() * 40, 0.035, 0.035, "sine", this.out, 0.002, 0);
  }
  page() {
    if (this.held) return;
    this.hiss(this.ctx.currentTime, 500, 0.8, 0.028, 0.28, this.out, 2200);
  }
  /** Money out, or a claim finished. */
  done() {
    if (this.held) return;
    const t = this.ctx.currentTime;
    this.tone(t, hz(81), 0.085, 0.7, "sine", this.out, 0.004, 0.8);
    this.tone(t + 0.1, hz(86), 0.085, 1.1, "sine", this.out, 0.004, 0.8);
    this.tone(t + 0.1, hz(86) * 2.01, 0.016, 0.5, "sine", this.out, 0.004, 0.5);
  }
  /** A signature. */
  stamp() {
    if (this.held) return;
    const t = this.ctx.currentTime;
    this.tone(t, 96, 0.2, 0.16, "sine", this.out, 0.003, 0.2);
    this.hiss(t, 900, 1.2, 0.16, 0.07);
    [74, 78, 81, 86].forEach((n, i) => this.tone(t + 0.09 + i * 0.07, hz(n), 0.06, 0.9, "sine", this.out, 0.004, 0.8));
  }
}
