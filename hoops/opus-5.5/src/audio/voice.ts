// Arena announcer voice: browser wrapper around the pure formant synthesizer in
// ./voice/.  Lines are synthesized from hand-written phonemes into AudioBuffers
// (24 kHz mono) and played through an "arena" bus: the PA chain (EQ, drive,
// compression, -3 dBFS peak) is baked into each buffer; a generated arena
// impulse response (early reflections + slapback + tail) is applied live with a
// ConvolverNode.

import { LINE_DEFS } from './voice/lines';
import { RenderJob, VOICE_SR } from './voice/render';
import { makeArenaIR } from './voice/fx';

/** id -> display text for every line the announcer can say. */
export const VOICE_LINES: Record<string, string> = Object.fromEntries(
  Object.entries(LINE_DEFS).map(([id, d]) => [id, d.text]),
);

export interface SayOptions {
  /** Higher interrupts lower; equal/lower is dropped while something plays. Default 0. */
  priority?: number;
  /** Seconds from now before the line starts. Default 0. */
  delay?: number;
}

interface Utterance {
  gain: GainNode;
  sources: AudioBufferSourceNode[];
  start: number;
  end: number;
  priority: number;
}

const SLICE_MS = 3; // synchronous work budget per event-loop turn while prerendering
const STEP_SAMPLES = 480;

/** Yield to the event loop (MessageChannel is not clamped like nested setTimeout). */
function yieldTurn(): Promise<void> {
  return new Promise(resolve => {
    if (typeof MessageChannel !== 'undefined') {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => { ch.port1.close(); resolve(); };
      ch.port2.postMessage(0);
    } else setTimeout(resolve, 0);
  });
}

/** Trim trailing near-silence (keeps a short tail) so sequences flow. */
function trimTail(x: Float32Array<ArrayBuffer>, sr: number): Float32Array<ArrayBuffer> {
  let last = x.length - 1;
  while (last > 0 && Math.abs(x[last]) < 0.004) last--;
  const end = Math.min(x.length, last + Math.round(0.03 * sr));
  const y = x.subarray(0, end);
  const fade = Math.min(y.length, Math.round(0.01 * sr));
  for (let i = 0; i < fade; i++) y[y.length - 1 - i] *= i / fade;
  return y;
}

export class Announcer {
  /** Called whenever a line (or sequence) starts, so the game can duck crowd/music. */
  onSpeak?: (id: string, duration: number) => void;

  private readonly ctx: AudioContext;
  private readonly bus: GainNode;
  private readonly out: GainNode;
  private readonly wet: GainNode;
  private readonly buffers = new Map<string, AudioBuffer>();
  private current: Utterance | null = null;
  private readonly lastPick = new Map<string, string>();
  private readonly prefixCache = new Map<string, string[]>();
  private prerendering: Promise<void> | null = null;
  /** Timing of the last prerender (longest synchronous slice, total wall time). */
  readonly prerenderStats = { maxSliceMs: 0, totalMs: 0, lines: 0, slices: 0, slicesOver8ms: 0 };

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.out = ctx.createGain();
    this.out.gain.value = 1;
    const dry = ctx.createGain();
    dry.gain.value = 0.95; // dry + reverb peaks land around -3 dBFS
    this.bus.connect(dry);
    dry.connect(this.out);
    // arena reverb: generated IR (slapback off the far wall + darkening tail)
    const [l, r] = makeArenaIR(ctx.sampleRate, 1.9);
    const ir = ctx.createBuffer(2, l.length, ctx.sampleRate);
    ir.copyToChannel(l, 0);
    ir.copyToChannel(r, 1);
    const conv = ctx.createConvolver();
    conv.normalize = false;
    conv.buffer = ir;
    const pre = ctx.createDelay(0.1);
    pre.delayTime.value = 0.012;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.12;
    this.bus.connect(pre);
    pre.connect(conv);
    conv.connect(this.wet);
    this.wet.connect(this.out);
    this.out.connect(destination);
  }

  /** True while a line is scheduled or playing. */
  get speaking(): boolean {
    return !!this.current && this.ctx.currentTime < this.current.end;
  }

  /** Master volume of the announcer (linear). */
  set volume(v: number) { this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01); }
  get volume(): number { return this.out.gain.value; }

  /** Reverb send level (linear, default 0.12; more = bigger arena, less intelligible). */
  set reverb(v: number) { this.wet.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01); }
  get reverb(): number { return this.wet.gain.value; }

  /** Whether a line id exists. */
  has(id: string): boolean { return id in LINE_DEFS; }

  /** Whether a line has already been synthesized. */
  isReady(id: string): boolean { return this.buffers.has(id); }

  /**
   * Synthesize every line into AudioBuffers (~1 s of CPU in total). Work is
   * sliced into ~3 ms chunks with a macrotask yield between them, so the page
   * keeps rendering. Safe to call more than once (returns the same promise).
   */
  prerender(onProgress?: (f: number) => void): Promise<void> {
    if (this.prerendering) {
      if (onProgress) void this.prerendering.then(() => onProgress(1));
      return this.prerendering;
    }
    this.prerendering = (async () => {
      const ids = Object.keys(LINE_DEFS);
      const stats = this.prerenderStats;
      const t0 = performance.now();
      let done = 0;
      await yieldTurn();
      let sliceStart = performance.now();
      const maybeYield = async () => {
        const now = performance.now();
        if (now - sliceStart > SLICE_MS) {
          const d = now - sliceStart;
          stats.maxSliceMs = Math.max(stats.maxSliceMs, d);
          stats.slices++;
          if (d > 8) stats.slicesOver8ms++;
          await yieldTurn();
          sliceStart = performance.now();
        }
      };
      for (const id of ids) {
        if (!this.buffers.has(id)) {
          const d = LINE_DEFS[id];
          const job = new RenderJob(d.ph, d.style);
          for (;;) {
            await maybeYield();
            if (job.step(STEP_SAMPLES)) break;
          }
          await maybeYield();
          if (!this.buffers.has(id)) this.buffers.set(id, this.toBuffer(job.result!));
          stats.lines++;
        }
        done++;
        onProgress?.(done / ids.length);
      }
      stats.maxSliceMs = Math.max(stats.maxSliceMs, performance.now() - sliceStart);
      stats.totalMs = performance.now() - t0;
    })();
    return this.prerendering;
  }

  /**
   * Play a line. Renders synchronously if it was not prerendered.
   * Returns its duration in seconds, or 0 if dropped / unknown.
   */
  say(id: string, opts: SayOptions = {}): number {
    const buf = this.getBuffer(id);
    if (!buf) return 0;
    const t = this.claim(opts);
    if (t < 0) return 0;
    this.play([buf], [t], opts.priority ?? 0);
    this.onSpeak?.(id, buf.duration);
    return buf.duration;
  }

  /** Say a random line among `${prefix}1..n` (avoids repeating the previous pick). */
  sayRandom(prefix: string, rng: () => number = Math.random, opts: SayOptions = {}): number {
    const ids = this.variants(prefix);
    if (ids.length === 0) return 0;
    let pick = ids[Math.min(ids.length - 1, Math.floor(rng() * ids.length))];
    if (ids.length > 1 && pick === this.lastPick.get(prefix)) {
      pick = ids[(ids.indexOf(pick) + 1 + Math.floor(rng() * (ids.length - 1))) % ids.length];
    }
    const d = this.say(pick, opts);
    if (d > 0) this.lastPick.set(prefix, pick);
    return d;
  }

  /** All ids for a prefix, e.g. 'dunk_' -> ['dunk_1', ..., 'dunk_8']. */
  variants(prefix: string): string[] {
    let v = this.prefixCache.get(prefix);
    if (!v) {
      const esc = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp('^' + esc + '\\d+$');
      v = Object.keys(LINE_DEFS).filter(id => re.test(id));
      if (v.length === 0 && prefix in LINE_DEFS) v = [prefix];
      this.prefixCache.set(prefix, v);
    }
    return v;
  }

  /**
   * Play several lines back to back as one utterance, e.g.
   * ['team_voltage', 'versus', 'team_riptide']. Returns total duration (0 if dropped).
   */
  sequence(ids: string[], gap = 0.12, opts: SayOptions = {}): number {
    const bufs: AudioBuffer[] = [];
    for (const id of ids) { const b = this.getBuffer(id); if (b) bufs.push(b); }
    if (bufs.length === 0) return 0;
    const t0 = this.claim(opts);
    if (t0 < 0) return 0;
    const starts: number[] = [];
    let t = t0;
    for (const b of bufs) { starts.push(t); t += b.duration + gap; }
    const total = t - gap - t0;
    this.play(bufs, starts, opts.priority ?? 0);
    this.onSpeak?.(ids.join('+'), total);
    return total;
  }

  /** Stop whatever is playing (short fade). */
  stop(): void {
    if (this.current) this.kill(this.current, this.ctx.currentTime);
    this.current = null;
  }

  // ---------------------------------------------------------------------------

  private getBuffer(id: string): AudioBuffer | null {
    let b = this.buffers.get(id);
    if (b) return b;
    const d = LINE_DEFS[id];
    if (!d) {
      console.warn(`[Announcer] unknown line "${id}"`);
      return null;
    }
    const job = new RenderJob(d.ph, d.style);
    while (!job.step(1 << 20)) { /* synchronous fallback render */ }
    b = this.toBuffer(job.result!);
    this.buffers.set(id, b);
    return b;
  }

  private toBuffer(x: Float32Array<ArrayBuffer>): AudioBuffer {
    const y = trimTail(x, VOICE_SR);
    const b = this.ctx.createBuffer(1, y.length, VOICE_SR);
    b.copyToChannel(y, 0);
    return b;
  }

  /** Resolve priority rules; returns start time or -1 if dropped. */
  private claim(opts: SayOptions): number {
    if (this.ctx.state !== 'running') return -1; // suspended (autoplay): don't queue lines at t=0
    const now = this.ctx.currentTime;
    const prio = opts.priority ?? 0;
    const cur = this.current;
    if (cur && now < cur.end) {
      if (prio <= cur.priority) return -1;
      this.kill(cur, now);
      this.current = null;
    }
    return now + Math.max(0, opts.delay ?? 0) + 0.005;
  }

  private play(bufs: AudioBuffer[], starts: number[], priority: number): void {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.connect(this.bus);
    const sources: AudioBufferSourceNode[] = [];
    let end = 0;
    for (let i = 0; i < bufs.length; i++) {
      const s = ctx.createBufferSource();
      s.buffer = bufs[i];
      s.connect(g);
      s.start(starts[i]);
      end = Math.max(end, starts[i] + bufs[i].duration);
      sources.push(s);
    }
    const u: Utterance = { gain: g, sources, start: starts[0], end, priority };
    sources[sources.length - 1].onended = () => {
      g.disconnect();
      if (this.current === u) this.current = null;
    };
    this.current = u;
  }

  private kill(u: Utterance, now: number): void {
    u.gain.gain.cancelScheduledValues(now);
    u.gain.gain.setValueAtTime(u.gain.gain.value, now);
    u.gain.gain.linearRampToValueAtTime(0, now + 0.025);
    for (const s of u.sources) {
      try { s.stop(now + 0.03); } catch { /* not started yet */ }
    }
    u.end = now;
  }
}
