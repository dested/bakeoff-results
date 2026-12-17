// The music of the film: twenty bars in D for felt piano, bass, pad and brushes, and the lake a long way off.
// Not part of ./build. It was run once in a browser and the result saved as web/morning.webm:
//   bundle this file, open it in a page, await renderPiece(), and encode the samples with
//   ffmpeg -f s16le -ar 48000 -ac 2 -i piece.raw -c:a libopus -b:a 128k web/morning.webm
import { BAR, BEAT, hz, Sound } from '../web/sound.ts';

class Piece extends Sound {
  piano(t: number, note: string, vel = 0.5, hold = 1) {
    const f = hz(note); const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900 + vel * 2600 + f, t); lp.frequency.exponentialRampToValueAtTime(420 + f, t + 1.4); lp.Q.value = 0.3;
    const len = Math.max(0.9, 3.4 - f / 420) * hold;
    for (const [mul, amp, dec] of [[1, 1, 1], [2.002, 0.42, 0.66], [3.007, 0.17, 0.46], [4.016, 0.085, 0.32], [5.03, 0.04, 0.22], [6.05, 0.02, 0.16]] as const) for (const cents of mul <= 2.01 ? [-2.2, 2.6] : [0]) {
      const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mul; o.detune.value = cents; const e = this.env(t, 0.006, 0.2 * vel * amp * (mul <= 2.01 ? 0.62 : 1), len * dec); o.connect(e); e.connect(lp); o.start(t); o.stop(t + len * dec + 0.1);
    }
    const h = this.ctx.createBufferSource(); h.buffer = this.noise; const hf = this.ctx.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 420 + f * 0.6; hf.Q.value = 1.1; const he = this.env(t, 0.002, 0.03 * vel, 0.05); h.connect(hf); hf.connect(he); he.connect(lp); h.start(t, this.rnd() * 1.5, 0.12);
    this.send(lp, Math.max(-0.35, Math.min(0.35, (Math.log2(f / 293) * 0.2))), 0.9);
  }
  bass(t: number, note: string, vel = 0.5, len = 1.6) { const f = hz(note); const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const s = this.ctx.createOscillator(); s.frequency.value = f; const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340; const e = this.env(t, 0.018, 0.085 * vel, len); o.connect(lp); s.connect(lp); lp.connect(e); o.start(t); s.start(t); o.stop(t + len + 0.1); s.stop(t + len + 0.1); this.send(e, 0, 0.15); }
  pad(t: number, notes: string[], len: number, vel = 0.5) {
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022 * vel, t + len * 0.4); g.gain.setValueAtTime(0.022 * vel, t + len * 0.75); g.gain.linearRampToValueAtTime(0, t + len + 0.9);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(380, t); lp.frequency.linearRampToValueAtTime(820, t + len * 0.5); lp.frequency.linearRampToValueAtTime(400, t + len + 0.9); lp.connect(g);
    notes.forEach((n, i) => { for (const c of [-7, 6]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = c + i; o.connect(lp); o.start(t); o.stop(t + len + 1); } }); this.send(g, 0, 1);
  }
  brush(t: number, vel = 0.5) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6200; const e = this.env(t, 0.012, 0.02 * vel, 0.09); s.connect(f); f.connect(e); s.start(t, this.rnd(), 0.2); this.send(e, 0.18, 0.25); }
  heart(t: number, vel = 0.5) { const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(94, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.09); const e = this.env(t, 0.004, 0.085 * vel, 0.2); o.connect(e); o.start(t); o.stop(t + 0.3); this.send(e, 0, 0.05); }
  /** The lake, a long way off. */
  water(t: number, len: number) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.5; const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); for (let x = 0; x < len; x += 1.7) { g.gain.linearRampToValueAtTime(0.005 + this.rnd() * 0.006, t + x + 0.7); g.gain.linearRampToValueAtTime(0.002, t + x + 1.7); } g.gain.linearRampToValueAtTime(0, t + len + 1); s.connect(f); f.connect(g); s.start(t); s.stop(t + len + 1.1); this.send(g, -0.2, 0.3); }

  /** One bar of the piece, at 84 beats a minute. */
  bar(i: number, t: number) {
    const C: [string, string[], string[]][] = [ // bass, pad, arpeggio
      ['D2', ['D3', 'A3', 'E4'], ['D4', 'A4', 'E5', 'F#5']], ['D2', ['D3', 'A3', 'F#4'], ['D4', 'A4', 'E5', 'A5']], // signing in
      ['B1', ['B2', 'F#3', 'D4'], ['D4', 'F#4', 'A4', 'E5']], ['G1', ['G2', 'D3', 'B3'], ['D4', 'G4', 'B4', 'F#5']], ['D2', ['D3', 'A3', 'F#4'], ['A3', 'D4', 'F#4', 'E5']], ['A1', ['A2', 'E3', 'B3'], ['A3', 'E4', 'B4', 'C#5']], ['G1', ['G2', 'D3', 'B3'], ['B3', 'D4', 'G4', 'A4']], // the first claim
      ['E2', ['E3', 'B3', 'G4'], ['B3', 'E4', 'G4', 'D5']], ['B1', ['B2', 'F#3', 'A3'], ['B3', 'D4', 'F#4', 'C#5']], ['G1', ['G2', 'D3', 'A3'], ['B3', 'D4', 'A4', 'F#5']], ['A1', ['A2', 'E3', 'C#4'], ['A3', 'C#4', 'E4', 'B4']], ['F#1', ['F#2', 'C#3', 'A3'], ['A3', 'C#4', 'F#4', 'E5']], // the second
      ['B1', ['B2', 'F#3', 'D4'], ['F#4', 'B4', 'D5', 'A5']], ['G1', ['G2', 'D3', 'B3'], ['G4', 'B4', 'D5', 'F#5']], ['A1', ['A2', 'E3', 'C#4'], ['E4', 'A4', 'C#5', 'E5']], // the signature
      ['D2', ['D3', 'A3', 'F#4'], ['D4', 'F#4', 'A4', 'E5']], ['B1', ['B2', 'F#3', 'D4'], ['D4', 'F#4', 'B4', 'E5']], ['G1', ['G2', 'D3', 'B3'], ['D4', 'G4', 'B4', 'A5']], ['A1', ['A2', 'E3', 'D4'], ['D4', 'E4', 'A4', 'B4']], // the third
      ['D2', ['D3', 'A3', 'F#4'], ['D4', 'A4', 'E5', 'F#5']],
    ];
    if (i >= C.length) return; const [b, p, a] = C[i]; const quiet = i < 2; const thin = i === 12; const last = i === C.length - 1; const B = BEAT; const r = () => (this.rnd() - 0.5) * 0.014;
    this.pad(t, p, last ? BAR * 1.2 : BAR, quiet ? 0.75 : 1); this.bass(t, b, quiet ? 0.5 : 0.8, last ? 3.6 : 1.9); if (!quiet && !thin && !last) this.bass(t + B * 2.5, b, 0.42, 0.9);
    if (last) { a.forEach((n, k) => this.piano(t + k * 0.085, n, 0.62 - k * 0.05, 1.9)); this.piano(t + BEAT * 2, 'A5', 0.3, 1.8); this.piano(t + BEAT * 3, 'D6', 0.2, 1.8); return; }
    const order = quiet ? [0, -1, 2, -1, 1, -1, 3, -1] : thin ? [0, -1, 1, -1, 2, -1, 3, -1] : i % 2 ? [0, 1, 2, 1, 3, 1, 2, 1] : [0, 1, 2, 3, 1, 2, 1, 2];
    order.forEach((k, s) => { if (k >= 0) this.piano(t + s * B / 2 + r() + 0.012, a[k], (s === 0 ? 0.56 : s === 4 ? 0.46 : 0.34) + this.rnd() * 0.06); });
    const TUNE: Record<number, [number, string, number][]> = { 2: [[1.5, 'F#5', 0.4], [3, 'E5', 0.34]], 4: [[0.5, 'A5', 0.42], [2, 'F#5', 0.36], [3, 'E5', 0.34]], 6: [[0.5, 'D5', 0.4], [2, 'B4', 0.34]], 8: [[0.5, 'F#5', 0.42], [1.5, 'E5', 0.36], [2.5, 'D5', 0.38]], 9: [[1.5, 'A5', 0.42], [3, 'F#5', 0.36]], 11: [[0.5, 'C#6', 0.32], [2, 'A5', 0.36]], 13: [[1, 'B5', 0.38], [2.5, 'A5', 0.36]], 14: [[0.5, 'A5', 0.36], [2, 'C#6', 0.36]], 15: [[0, 'D6', 0.44], [1.5, 'A5', 0.4], [3, 'F#5', 0.36]], 16: [[0.5, 'F#5', 0.4], [2, 'D6', 0.4]], 17: [[0, 'B5', 0.42], [1.5, 'A5', 0.4], [3, 'G5', 0.36]], 18: [[0.5, 'A5', 0.4], [2, 'E5', 0.36], [3, 'F#5', 0.34]] };
    for (const [at, n, v] of TUNE[i] ?? []) this.piano(t + at * B + r() + 0.012, n, v + 0.12, 1.15);
    if (i >= 2 && !thin) { this.heart(t, 0.5); this.heart(t + B * 2, 0.34); for (const s of [1, 3]) this.brush(t + s * B, 0.9); if (i > 4) for (const s of [0.5, 1.5, 2.5, 3.5]) this.brush(t + s * B, 0.42); }
  }
}

/** Bar by bar, so that the browser never holds the whole score at once. */
export async function renderPiece(): Promise<AudioBuffer> {
  const c = new OfflineAudioContext(2, 48000 * 61, 48000); const s = new Piece(c); s.water(0, 57); s.bar(0, 0.4);
  for (let i = 1; i < 20; i++) void c.suspend(i * BAR).then(() => { s.bar(i, 0.4 + i * BAR); void c.resume(); });
  return c.startRendering();
}
(globalThis as any).renderPiece = renderPiece;
