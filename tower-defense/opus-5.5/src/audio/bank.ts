import { makeSynth, type Synth } from './synth';

/**
 * Sample bank: renders synth.ts ids into AudioBuffers, in a Blob worker when possible, otherwise on the main
 * thread in short slices. Buffers arrive in request order, so ask for the urgent ones first.
 */
export class Bank {
  private map = new Map<string, AudioBuffer>();
  private queue: string[] = [];
  private synths = new Map<number, Synth>();
  private worker: Worker | null = null;
  private waiters: { ids: string[]; done: () => void }[] = [];
  private timer = 0;

  constructor(private ctx: BaseAudioContext) {}

  /** the darkest instruments have nothing above 10 kHz: half rate costs half the time and memory */
  private rate(id: string) { const sr = this.ctx.sampleRate; return sr >= 44100 && /^(bass|reed|glass)\//.test(id) ? sr / 2 : sr; }

  get(id: string): AudioBuffer | undefined { return this.map.get(id); }
  has(id: string) { return this.map.has(id); }
  hasAll(ids: string[]) { return ids.every(i => this.map.has(i)); }

  /** resolves once all ids are available */
  whenReady(ids: string[], done: () => void) { if (this.hasAll(ids)) done(); else this.waiters.push({ ids, done }); }

  load(ids: string[], useWorker = true) {
    this.queue = ids.filter(i => !this.map.has(i));
    if (useWorker && this.startWorker()) return;
    this.slice();
  }

  /** synchronous render of everything: tests only */
  loadNow(ids: string[]) { for (const id of ids) if (!this.map.has(id)) this.renderHere(id); }

  private startWorker(): boolean {
    try {
      const src = `var __name=function(f){return f};var mk=(${makeSynth.toString()});var c={};onmessage=function(e){e.data.forEach(function(j){var id=j[0],r=j[1],s=c[r]||(c[r]=mk(r)),ch=[];try{ch=s.render(id)||[]}catch(x){}postMessage({id:id,ch:ch},ch.map(function(c){return c.buffer}))})}`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      const w = new Worker(url); this.worker = w;
      let alive = false;
      const fail = () => { if (this.worker !== w) return; w.terminate(); this.worker = null; this.queue = this.queue.filter(i => !this.map.has(i)); this.slice(); };
      w.onerror = e => { e.preventDefault?.(); fail(); };
      w.onmessage = e => {
        alive = true; const { id, ch } = e.data as { id: string; ch: Float32Array<ArrayBuffer>[] };
        this.store(id, ch); if (--left <= 0) { w.terminate(); this.worker = null; URL.revokeObjectURL(url); }
      };
      let left = this.queue.length; if (!left) { w.terminate(); this.worker = null; return true; }
      w.postMessage(this.queue.map(id => [id, this.rate(id)]));
      setTimeout(() => { if (!alive) fail(); }, 4000);
      return true;
    } catch { this.worker = null; return false; }
  }

  private slice = () => {
    clearTimeout(this.timer);
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < 7) { const id = this.queue.shift()!; if (!this.map.has(id)) this.renderHere(id); }
    if (this.queue.length) this.timer = setTimeout(this.slice, 12) as unknown as number;
  };

  private renderHere(id: string) {
    const r = this.rate(id); let synth = this.synths.get(r); if (!synth) this.synths.set(r, (synth = makeSynth(r)));
    let ch: Float32Array<ArrayBuffer>[] | null = null;
    try { ch = synth.render(id); } catch { /* a missing sound is better than a crash */ }
    if (ch) this.store(id, ch);
  }

  private store(id: string, ch: Float32Array<ArrayBuffer>[]) {
    if (ch.length) {
      const b = this.ctx.createBuffer(ch.length, ch[0].length, this.rate(id));
      ch.forEach((c, i) => b.copyToChannel(c, i)); this.map.set(id, b);
    }
    this.waiters = this.waiters.filter(w => { if (!this.hasAll(w.ids)) return true; w.done(); return false; });
  }
}
