// Phoneme string -> finished announcer audio (pure, no WebAudio).

import { compileSteps } from './compile';
import type { Compiled, VoiceStyle } from './compile';
import { KlattSynth, SR } from './klatt';
import type { SynthOptions } from './klatt';
import { PaProcessor } from './fx';
import type { PaOptions } from './fx';

export const VOICE_SR = SR;

export interface RenderOptions {
  /** Apply the PA chain (EQ/drive/compression/normalise). Default true. */
  fx?: boolean | PaOptions;
  synth?: SynthOptions;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * Resumable render job, so a browser can spread synthesis over several event
 * loop turns: call `step(n)` until it returns true, then read `result`.
 */
export class RenderJob {
  result: Float32Array<ArrayBuffer> | null = null;
  private synth: KlattSynth | null = null;
  private readonly ph: string;
  private readonly style: VoiceStyle;
  private readonly opts: RenderOptions;
  constructor(ph: string, style: VoiceStyle = {}, opts: RenderOptions = {}) {
    this.ph = ph; this.style = style; this.opts = opts;
  }

  private pa: PaProcessor | null = null;
  private comp: Generator<void, Compiled, void> | null = null;

  /**
   * Advance by up to `samples` samples of work (synthesis; post-processing runs
   * in larger chunks since it is cheaper). Returns true when finished.
   */
  step(samples = 2400): boolean {
    if (this.result) return true;
    if (!this.synth) {
      if (!this.comp) this.comp = compileSteps(this.ph, this.style);
      const r = this.comp.next();
      if (!r.done) return false;
      const c = r.value;
      this.synth = new KlattSynth(c.tracks, c.nFrames, { seed: hash(this.ph), ...this.opts.synth });
      return false;
    }
    if (!this.synth.done) {
      this.synth.step(samples);
      return false;
    }
    const fx = this.opts.fx ?? true;
    if (fx && !this.pa) this.pa = new PaProcessor(this.synth.out, SR, typeof fx === 'object' ? fx : {});
    if (this.pa && !this.pa.step(samples * 6)) return false;
    this.result = this.synth.out;
    return true;
  }
}

export function renderPhonemes(ph: string, style?: VoiceStyle, opts?: RenderOptions): Float32Array<ArrayBuffer> {
  const job = new RenderJob(ph, style, opts);
  while (!job.step(1 << 20)) { /* run */ }
  return job.result!;
}
