// The small noises of a desk, made here as they happen: keys, a mouse, a pen, two bells.
// The music they sit on is morning.webm, written and rendered by scripts/piece.ts.
const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export const hz = (n: string) => { const m = n.match(/^([A-G]#?)(\d)$/)!; return 440 * 2 ** ((NOTE[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12); };
function seeded(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const BEAT = 60 / 84; export const BAR = BEAT * 4;

export class Sound {
  ctx: BaseAudioContext; out: GainNode; protected room: GainNode; protected dry: GainNode; protected noise: AudioBuffer; protected rnd = seeded(7);
  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 6; limit.attack.value = 0.004; limit.release.value = 0.18; limit.knee.value = 8;
    this.out = ctx.createGain(); this.out.gain.value = 1.35; this.out.connect(limit); limit.connect(ctx.destination);
    const len = ctx.sampleRate * 2; this.noise = ctx.createBuffer(1, len, ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = this.rnd() * 2 - 1;
    // a wooden room, 2.6 seconds
    const n = Math.floor(ctx.sampleRate * 2.6); const ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; const k = 0.55 - 0.45 * t; lp += (this.rnd() * 2 - 1 - lp) * k; x[i] = lp * (1 - t) ** 2.6 * (i < 900 ? i / 900 : 1); } }
    const verb = ctx.createConvolver(); verb.buffer = ir; this.room = ctx.createGain(); this.room.gain.value = 0.34; this.room.connect(verb); verb.connect(this.out);
    this.dry = ctx.createGain(); this.dry.connect(this.out);
  }
  protected env(t: number, a: number, peak: number, d: number): GainNode { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return g; }
  protected send(n: AudioNode, pan = 0, wet = 1) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); p.connect(this.dry); if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; p.connect(w); w.connect(this.room); } }

  // ---- the desk
  key(t: number, soft = 1) { const v = (0.7 + this.rnd() * 0.5) * soft; const s = this.ctx.createBufferSource(); s.buffer = this.noise; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2100 + this.rnd() * 1300; f.Q.value = 1.2; const e = this.env(t, 0.0015, 0.1 * v, 0.022); s.connect(f); f.connect(e); s.start(t, this.rnd(), 0.06); const o = this.ctx.createOscillator(); o.frequency.value = 170 + this.rnd() * 50; const oe = this.env(t, 0.002, 0.06 * v, 0.035); o.connect(oe); o.start(t); o.stop(t + 0.07); const p = (this.rnd() - 0.5) * 0.3; this.send(e, p, 0.12); this.send(oe, p, 0.1); }
  click(t: number) { for (const [dt, v, q] of [[0, 1, 2600], [0.075, 0.6, 3300]]) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = q; f.Q.value = 2.2; const e = this.env(t + dt, 0.001, 0.13 * v, 0.014); s.connect(f); f.connect(e); s.start(t + dt, this.rnd(), 0.04); this.send(e, 0.12, 0.1); } }
  done(t: number, low = false) { const n = low ? ['D5', 'A5'] : ['A5', 'E6']; n.forEach((x, i) => { const f = hz(x); for (const [m, a] of [[1, 1], [2.76, 0.18]]) { const o = this.ctx.createOscillator(); o.frequency.value = f * m; const e = this.env(t + i * 0.11, 0.004, 0.045 * a, m > 1 ? 0.35 : 1.3); o.connect(e); o.start(t + i * 0.11); o.stop(t + i * 0.11 + 1.5); this.send(e, 0.1 * i, 1); } }); }
  /** A pen across paper: the second signature. */
  pen(t: number) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(2600, t); const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); const strokes = [0.1, 0.08, 0.13, 0.07, 0.16, 0.2]; let x = t; for (const l of strokes) { f.frequency.linearRampToValueAtTime(2000 + this.rnd() * 2200, x + l); g.gain.linearRampToValueAtTime(0.045 + this.rnd() * 0.03, x + l * 0.4); g.gain.linearRampToValueAtTime(0.006, x + l); x += l + 0.018; } g.gain.linearRampToValueAtTime(0, x + 0.05); s.connect(f); f.connect(g); s.start(t); s.stop(x + 0.1); this.send(g, 0.15, 0.2); }

}
