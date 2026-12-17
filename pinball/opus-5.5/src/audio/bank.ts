/** Sample cache. Renders in a worker, or in small slices on the main thread when workers are not available. */
import { SR, type Sample } from './dsp';
import { renderKey } from './render';

export interface Entry { buf: AudioBuffer; loop?: [number, number]; freq?: number }
export function toEntry(s: Sample): Entry {
  const b = new AudioBuffer({ length: s.ch[0].length, numberOfChannels: s.ch.length, sampleRate: SR });
  s.ch.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i));
  return { buf: b, loop: s.loop && [s.loop[0] / SR, s.loop[1] / SR], freq: s.freq };
}
export class Bank {
  private map = new Map<string, Entry>();
  private queue: string[] = [];
  private busy = new Set<string>();
  private worker?: Worker;
  private timer?: ReturnType<typeof setTimeout>;
  private dead = false;
  private waiting = new Map<string, ((e: Entry) => void)[]>();
  /** main-thread ms spent rendering (diagnostics) */
  mainMs = 0;

  constructor(useWorker = true, private async = true) {
    if (!useWorker) return;
    try {
      const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ key: string; s?: Sample }>) => { this.busy.delete(e.data.key); if (e.data.s && !this.map.has(e.data.key)) this.store(e.data.key, toEntry(e.data.s)); this.pump(); };
      w.onerror = () => { this.worker = undefined; this.queue.unshift(...this.busy); this.busy.clear(); this.pump(); };
      this.worker = w;
    } catch { /* file:// or an old browser: the main thread does it */ }
  }
  get(key: string) { return this.map.get(key); }
  has(key: string) { return this.map.has(key); }
  /** Render right now if it is not there yet */
  need(key: string): Entry | undefined {
    let e = this.map.get(key);
    if (!e) { const t = performance.now(); try { e = this.store(key, toEntry(renderKey(key))); } catch { return undefined; } this.mainMs += performance.now() - t; }
    return e;
  }
  /** Queue keys; `first` puts them in front */
  want(keys: Iterable<string>, first = false) {
    const k = [...new Set(keys)].filter(x => !this.map.has(x) && !this.busy.has(x));
    if (!k.length) return;
    const s = new Set(k);
    this.queue = first ? [...k, ...this.queue.filter(x => !s.has(x))] : [...this.queue, ...k.filter(x => !this.queue.includes(x))];
    this.pump();
  }
  /** Call back with the sample now or as soon as it has been rendered */
  when(key: string, cb: (e: Entry) => void) { const e = this.map.get(key); if (e) cb(e); else if (!this.async) { const n = this.need(key); if (n) cb(n); } else { (this.waiting.get(key) ?? this.waiting.set(key, []).get(key)!).push(cb); this.want([key], true); } }
  private store(key: string, e: Entry) { this.map.set(key, e); const w = this.waiting.get(key); if (w) { this.waiting.delete(key); w.forEach(f => f(e)); } return e; }
  get pending() { return this.queue.length + this.busy.size; }
  /** Forget music notes that are no longer used */
  prune(keep: Set<string>) { for (const k of this.map.keys()) if (k.startsWith('n:') && !keep.has(k)) this.map.delete(k); this.queue = this.queue.filter(k => !k.startsWith('n:') || keep.has(k)); }
  private pump() {
    if (this.dead) return;
    if (this.worker) {
      const n = Math.min(this.queue.length, 4 - this.busy.size);
      if (n > 0) { const b = this.queue.splice(0, n); b.forEach(k => this.busy.add(k)); this.worker.postMessage(b); }
    } else if (this.queue.length && !this.timer) {
      this.timer = setTimeout(() => { this.timer = undefined; const t = performance.now(); while (this.queue.length && performance.now() - t < 5) this.need(this.queue.shift()!); this.pump(); }, 12);
    }
  }
  dispose() { this.dead = true; this.worker?.terminate(); clearTimeout(this.timer); this.map.clear(); this.queue = []; }
}
