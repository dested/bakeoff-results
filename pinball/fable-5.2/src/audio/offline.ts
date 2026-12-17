// Renders the engine faster than real time, sample-accurately: for tests, and for film sound without glitches.
import { AudioEngine } from './engine';
import type { SoundSpec } from './spec';

/**
 * `script(engine, t)` is called every `step` seconds of audio time, like a game loop: call play(), rolling(), music.* from it.
 * Returns the finished mix.
 */
export async function renderOffline(o: { spec?: SoundSpec; themeKey?: string; secs: number; sampleRate?: number; step?: number; script: (e: AudioEngine, t: number) => void }): Promise<AudioBuffer> {
  const sr = o.sampleRate ?? 48000, ctx = new OfflineAudioContext(2, Math.ceil(o.secs * sr), sr), step = o.step ?? 1 / 60, q = 128 / sr, e = new AudioEngine({ context: ctx });
  e.load(o.spec, o.themeKey ?? ''); await e.ready(); await new Promise((r) => setTimeout(r, 0));
  const at = (t: number) => { o.script(e, t); e.tick(); };
  let i = 1; const next = () => { const t = Math.ceil((i * step) / q) * q; i++; if (t >= o.secs) return; void ctx.suspend(t).then(() => { at(ctx.currentTime); next(); void ctx.resume(); }); };
  at(0); next(); return ctx.startRendering();
}
/** 16-bit PCM WAV. */
export function wav(b: AudioBuffer): ArrayBuffer {
  const n = b.length, c = b.numberOfChannels, out = new DataView(new ArrayBuffer(44 + n * c * 2)), w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * c * 2, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, c, true); out.setUint32(24, b.sampleRate, true); out.setUint32(28, b.sampleRate * c * 2, true); out.setUint16(32, c * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * c * 2, true);
  const chs = Array.from({ length: c }, (_, k) => b.getChannelData(k)); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) out.setInt16(44 + (i * c + k) * 2, Math.max(-1, Math.min(1, chs[k][i])) * 32767, true);
  return out.buffer;
}
