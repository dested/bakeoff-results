// Every sound is rendered once, off the main thread, and kept as an AudioBuffer.
import { render } from './render';
import type { Sample } from './dsp';

export interface Entry { buf: AudioBuffer; loop?: [number, number]; energy: number }

export class Bank {
  private have = new Map<string, Entry>();
  private pending = new Map<string, number>();
  private queue: string[][] = [[], [], [], []];
  private workers: { w: Worker; busy: string | null }[] = [];
  private waits: { keys: string[]; done: () => void }[] = [];
  private local = false;
  constructor(private ctx: BaseAudioContext) {
    const n = Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency ?? 4) - 2));
    try {
      for (let i = 0; i < n; i++) {
        const slot = { w: new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' }), busy: null as string | null };
        slot.w.onmessage = (e) => { const d = e.data as { key: string; error?: string } & Sample; slot.busy = null; if (d.error) { console.warn('[audio]', d.key, d.error); this.settle(d.key); } else this.store(d.key, d); this.pump(); };
        slot.w.onerror = () => { const k = slot.busy; this.workers = this.workers.filter((x) => x !== slot); if (k) this.queue[0].unshift(k); if (!this.workers.length) this.local = true; this.pump(); };
        this.workers.push(slot);
      }
    } catch { this.local = true; }
  }
  get(key: string) { return this.have.get(key); }
  has(key: string) { return this.have.has(key); }
  /** Ask for sounds; lower prio = sooner. */
  want(keys: Iterable<string>, prio = 1) {
    for (const k of keys) { if (this.have.has(k)) continue; const p = this.pending.get(k); if (p !== undefined && p <= prio) continue; if (p !== undefined) this.queue[p] = this.queue[p].filter((x) => x !== k); this.pending.set(k, prio); if (!this.workers.some((w) => w.busy === k)) this.queue[prio].push(k); }
    this.pump();
  }
  ready(keys: string[]) { return keys.every((k) => this.have.has(k) || !this.pending.has(k)); }
  when(keys: string[]): Promise<void> { return this.ready(keys) ? Promise.resolve() : new Promise((done) => this.waits.push({ keys, done })); }
  idle() { return this.when([...this.pending.keys()]); }
  /** Forget notes that the current table does not use. */
  keep(used: Set<string>) { for (const k of this.have.keys()) if ((k.startsWith('note:') || k.startsWith('space:')) && !used.has(k)) this.have.delete(k); for (const q of this.queue) for (let i = q.length - 1; i >= 0; i--) if (q[i].startsWith('note:') && !used.has(q[i])) { this.pending.delete(q[i]); q.splice(i, 1); } }
  private next() { for (const q of this.queue) if (q.length) return q.shift()!; return null; }
  private pump() {
    for (const s of this.workers) if (!s.busy) { const k = this.next(); if (!k) return; s.busy = k; s.w.postMessage({ key: k, sr: this.ctx.sampleRate }); }
    if (this.local) { this.local = false; const step = () => { const k = this.next(); if (!k) { this.local = true; return; } try { this.store(k, render(k, this.ctx.sampleRate)); } catch { this.settle(k); } setTimeout(step, 12); }; setTimeout(step, 0); }
  }
  private store(key: string, s: Sample) {
    const b = this.ctx.createBuffer(s.ch.length, s.ch[0].length, this.ctx.sampleRate); s.ch.forEach((c, i) => b.copyToChannel(c, i));
    this.have.set(key, { buf: b, loop: s.loop, energy: s.energy ?? 0.02 }); this.settle(key);
  }
  private settle(key: string) { this.pending.delete(key); if (this.waits.length) this.waits = this.waits.filter((w) => { if (!this.ready(w.keys)) return true; w.done(); return false; }); }
}
