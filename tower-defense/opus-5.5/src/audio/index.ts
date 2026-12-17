import { Engine, type MusicState } from './engine';
import { SFX, type Sfx, type SfxOpts } from './sfx';
export type { Sfx, SfxOpts } from './sfx';
export type { MusicState } from './engine';

/** Live front end: owns the AudioContext and the clock, remembers settings made before it exists. Never throws. */
export class Sound {
  private ctx: AudioContext | null = null;
  private eng: Engine | null = null;
  private retry = 0; private hooked = false;
  private want = { music: null as MusicState | null, paused: false, speed: 1, mute: false, vol: { master: 1, music: 1, sfx: 1 } };

  /** true while the context is actually running */
  get ready(): boolean { return this.ctx?.state === 'running'; }

  start(): void {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
        this.ctx = new AC({ latencyHint: 'interactive' }); const e = (this.eng = new Engine(this.ctx)); e.load();
        const w = this.want; (['master', 'music', 'sfx'] as const).forEach(k => e.setVolume(k, w.vol[k])); e.mute(w.mute); e.setPaused(w.paused); e.setSpeed(w.speed); if (w.music) e.music(w.music);
        setInterval(this.tick, 40);
      }
      this.resume();
      if (!this.hooked) { this.hooked = true; for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, this.resume, { capture: true, passive: true }); document.addEventListener('visibilitychange', this.resume); }
    } catch { /* no audio on this machine: stay silent */ }
  }

  private resume = () => {
    const c = this.ctx; if (!c || c.state === 'running' || c.state === 'closed') return;
    try { c.resume().then(this.tick, () => {}); } catch { /* try again later */ }
    if (!this.retry) this.retry = setInterval(() => { if (this.ready) { clearInterval(this.retry); this.retry = 0; } else this.resume(); }, 500) as unknown as number;
  };

  private held: { name: Sfx; opts?: SfxOpts; at: number } | null = null;
  private tick = () => {
    const h = this.held; if (h && this.ready) { this.held = null; if (performance.now() - h.at < 1200) this.play(h.name, h.opts); }
    if (this.ready) this.safe(e => e.tick(document.hidden ? 1.4 : 0.2)); else if (!this.retry) this.resume();
  };
  private safe(f: (e: Engine) => void) { if (this.eng) try { f(this.eng); } catch (err) { if (!this.warned) { this.warned = true; console.warn('sound:', err); } } }
  private warned = false;

  play(name: Sfx, opts?: SfxOpts): void {
    if (this.ready) this.safe(e => e.play(name, opts));
    else if (this.ctx && SFX[name]?.prio === 3 && SFX[name].bus !== 'ui') this.held = { name, opts, at: performance.now() }; // context still waking up
  }
  music(state: MusicState): void { this.want.music = state; this.safe(e => e.music(state)); }
  setPaused(p: boolean): void { if (p === this.want.paused && this.eng) return; this.want.paused = p; this.safe(e => e.setPaused(p)); }
  setSpeed(mult: number): void { this.want.speed = mult; this.safe(e => e.setSpeed(mult)); }
  setVolume(kind: 'master' | 'music' | 'sfx', v: number): void { this.want.vol[kind] = v; this.safe(e => e.setVolume(kind, v)); }
  mute(m: boolean): void { this.want.mute = m; this.safe(e => e.mute(m)); }
}
