// All sound in the game, synthesised live with the Web Audio API: no files, no network.
// The app feeds it the engine's effects through handle() and one AudioFrame per animation
// frame through update(). All timing comes from ctx.currentTime, so it can also be rendered
// offline: inject an OfflineAudioContext, await start(), then drive handle()/update() from
// ctx.suspend(t) callbacks and resume after each.
import type { Fx } from '../engine/game.ts';
import { Instruments } from './instruments.ts';
import { Jingles } from './jingles.ts';
import { Mixer, type Volumes } from './mixer.ts';
import { Music } from './music.ts';
import { Roller } from './roll.ts';
import { buildSamples } from './samples.ts';
import { Sfx } from './sfx.ts';

export interface AudioFrame {
  balls: { id: number; x: number; y: number; vx: number; vy: number; mode: number; z: number }[]; // mm, mm/s; mode 0 free,1 ramp rail,2 held,3 on plunger
  width: number; // table width mm (for stereo panning)
  height: number;
  multiball: boolean;
  mode: string | null; // timed rule mode active, e.g. 'bloom' or 'trench'
  phase: 'ready' | 'play' | 'bonus' | 'over';
  intensity: number; // 0..1, how exciting things are right now
}

interface Rig {
  mixer: Mixer;
  music: Music;
  sfx: Sfx;
  jingles: Jingles;
  roller: Roller;
}

const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'mousedown', 'keydown', 'touchstart', 'touchend', 'click'] as const;

export class PinballAudio {
  private ctx: BaseAudioContext | null = null;
  private injected = false;
  private offline = false;
  private rig: Rig | null = null;
  private theme: 'abyss' | 'neon' | 'none' = 'abyss';
  private volumes: Required<Volumes> = { master: 1, sfx: 1, music: 1 };
  private started = false;
  private disposed = false;
  private scheduler: ReturnType<typeof setInterval> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private lastUpdate = 0;
  private phase: AudioFrame['phase'] | null = null;

  constructor(opts?: { ctx?: BaseAudioContext }) {
    if (opts?.ctx) {
      this.ctx = opts.ctx;
      this.injected = true;
    }
  }

  /** create and resume the context and begin the music; safe to call again and again */
  async start(): Promise<boolean> {
    if (this.disposed) return false;
    try {
      this.build();
    } catch (err) {
      console.warn('audio unavailable', err);
      return false;
    }
    this.started = true;
    if (this.offline) {
      this.wake();
      return true;
    }
    this.listen();
    await this.resume();
    this.wake();
    return this.running;
  }

  get running(): boolean {
    if (!this.started || this.disposed || !this.ctx) return false;
    return this.offline || this.ctx.state === 'running';
  }

  setVolumes(v: Volumes): void {
    if (v.master !== undefined) this.volumes.master = v.master;
    if (v.sfx !== undefined) this.volumes.sfx = v.sfx;
    if (v.music !== undefined) this.volumes.music = v.music;
    this.rig?.mixer.setVolumes(v);
  }

  setTheme(theme: 'abyss' | 'neon' | 'none'): void {
    this.theme = theme;
    if (this.rig && this.ctx) this.rig.music.setTheme(theme, this.ctx.currentTime);
  }

  /** one game effect */
  handle(fx: Fx): void {
    const rig = this.rig;
    if (!rig || !this.ctx || !this.running) return;
    const t = this.ctx.currentTime + 0.004;
    if (fx.t === 'ev') rig.sfx.event(fx.e, t);
    else if (fx.t === 'sound') rig.jingles.play(fx.name, t);
    else if (fx.t === 'show') rig.jingles.show(fx.name, t);
  }

  /** call every animation frame */
  update(frame: AudioFrame): void {
    const rig = this.rig;
    if (!rig || !this.ctx) return;
    rig.sfx.width = frame.width || 520;
    if (!this.running) return;
    const now = this.ctx.currentTime;
    this.lastUpdate = now;
    if (frame.phase !== this.phase) {
      this.phase = frame.phase;
      rig.mixer.musicCutoff(frame.phase === 'bonus' ? 1100 : frame.phase === 'over' ? 1900 : 18000, now);
    }
    rig.music.setState({ intensity: frame.intensity, urgent: frame.multiball || !!frame.mode, phase: frame.phase }, now);
    rig.music.tick(now, this.lookahead());
    rig.roller.update(frame.balls, frame.width || 520, now);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.scheduler !== null) clearInterval(this.scheduler);
    if (this.retry !== null) clearTimeout(this.retry);
    this.scheduler = this.retry = null;
    if (typeof window !== 'undefined') for (const e of UNLOCK_EVENTS) window.removeEventListener(e, this.unlock, true);
    this.rig?.music.stop();
    this.rig?.roller.dispose();
    this.rig?.mixer.dispose();
    this.rig = null;
    const ctx = this.ctx as (BaseAudioContext & { onstatechange: unknown }) | null;
    if (ctx && !this.injected) {
      ctx.onstatechange = null;
      void (ctx as AudioContext).close().catch(() => {});
    }
    this.ctx = null;
  }

  // ---- internals ----

  private build(): void {
    if (this.rig) return;
    if (!this.ctx) {
      const w = window as typeof window & { webkitAudioContext?: typeof AudioContext };
      const AC = w.AudioContext ?? w.webkitAudioContext;
      if (!AC) throw new Error('no Web Audio');
      this.ctx = new AC({ latencyHint: 'interactive' });
    }
    const ctx = this.ctx;
    this.offline = 'startRendering' in ctx;
    const mixer = new Mixer(ctx);
    const samples = buildSamples(ctx);
    const inst = new Instruments(mixer, samples);
    const music = new Music(mixer, inst, samples);
    music.setTheme(this.theme, ctx.currentTime);
    const sfx = new Sfx(mixer, samples, inst, music);
    const jingles = new Jingles(mixer, inst, samples, music);
    const roller = new Roller(mixer, samples);
    mixer.setVolumes(this.volumes);
    this.rig = { mixer, music, sfx, jingles, roller };
  }

  /** once the context really runs, set the loops and the scheduler going */
  private wake(): void {
    if (!this.rig || !this.ctx || !this.running) return;
    this.rig.roller.start();
    this.rig.music.start(this.ctx.currentTime);
    this.rig.music.tick(this.ctx.currentTime, this.lookahead());
    if (!this.offline && this.scheduler === null) this.scheduler = setInterval(this.beat, 30);
  }

  private lookahead(): number {
    return typeof document !== 'undefined' && document.hidden && !this.offline ? 1.3 : 0.2;
  }

  /** keeps the music going when animation frames stall */
  private beat = (): void => {
    if (!this.rig || !this.ctx || !this.running) return;
    const now = this.ctx.currentTime;
    this.rig.music.tick(now, this.lookahead());
    if (now - this.lastUpdate > 0.25) this.rig.roller.silence(now);
  };

  private async resume(): Promise<void> {
    const ctx = this.ctx as AudioContext | null;
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    // resume() stays pending while autoplay is blocked, so do not wait on it for long
    await Promise.race([ctx.resume().catch(() => {}), new Promise<void>((done) => setTimeout(done, 300))]);
  }

  private unlock = (): void => {
    void this.resume().then(() => this.wake());
  };

  /** autoplay: try now, keep trying, and take the first gesture if the browser insists */
  private listen(): void {
    if (this.retry !== null || typeof window === 'undefined') return;
    for (const e of UNLOCK_EVENTS) window.addEventListener(e, this.unlock, { capture: true, passive: true });
    // back off while blocked (every refused resume() logs a browser warning)
    let wait = 800;
    const again = () => {
      const blocked = !!this.ctx && this.ctx.state !== 'running';
      if (blocked) this.unlock();
      wait = blocked ? Math.min(8000, wait * 1.6) : 800;
      this.retry = setTimeout(again, wait);
    };
    this.retry = setTimeout(again, wait);
    (this.ctx as AudioContext).onstatechange = () => this.wake();
  }
}
