import { Bank } from './bank';
import { SR } from './dsp';
import { Effects, phraseKeys, sfxKeys, type RollingBall } from './effects';
import { buildGraph, type Graph } from './graph';
import { MusicPlayer, type NoteLog } from './player';
import type { MusicDef, MusicState } from './types';

export type { MusicDef, MusicState } from './types';
export type { RollingBall } from './effects';
export { compile as compileMusic } from './score';
export type SfxName = 'flipperUp' | 'flipperDown' | 'bumper' | 'sling' | 'rubber' | 'metal' | 'wood' | 'plastic' | 'target' | 'drop' | 'dropReset' | 'spinner' | 'rollover' | 'gate'
  | 'plungerPull' | 'plungerRelease' | 'autoLaunch' | 'holeIn' | 'holeOut' | 'rampEnter' | 'rampDone' | 'ballBall' | 'glass' | 'land' | 'drain' | 'trough' | 'kickback' | 'magnet' | 'tilt' | 'knocker' | 'nudge'
  | 'start' | 'chimeLow' | 'chimeMid' | 'chimeHigh' | 'lit' | 'complete' | 'modeStart' | 'lock' | 'multiball' | 'jackpot' | 'superJackpot' | 'ballSave' | 'bonusTick' | 'extraBall' | 'gameOver' | 'roar' | 'splash' | 'zap' | 'bell' | 'laugh' | 'whoosh';
export { SFX } from './sfx';

const LOOKAHEAD = 0.5;

export class AudioEngine {
  private ctx?: AudioContext;
  private bank: Bank;
  private g?: Graph;
  private music?: MusicPlayer;
  private fx?: Effects;
  private def?: MusicDef;
  private state: MusicState = 'attract';
  private intensity = 0.5;
  private vol = { master: 1, sfx: 1, music: 1 };
  private timer?: ReturnType<typeof setInterval>;
  private paused = false;
  private dead = false;
  private rpm = 0;
  /** main-thread ms spent in the sequencer (diagnostics) */
  stats = { ticks: 0, ms: 0, worst: 0 };

  constructor(o: { worker?: boolean } = {}) {
    this.bank = new Bank(o.worker ?? true);
    const k = sfxKeys();
    this.bank.want(['r:hall', 'r:cab', 'r:spring', ...k.mech, 'l:wood', 'l:wire', ...k.rewards, 'l:motor', ...phraseKeys()]);
  }
  /** Create / resume the context. Safe to call many times, with or without a user gesture. Resolves true when running. */
  async unlock(): Promise<boolean> {
    if (this.dead) return false;
    try {
      if (!this.ctx) {
        const AC = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return false;
        try { this.ctx = new AC({ sampleRate: SR, latencyHint: 'interactive' }); } catch { this.ctx = new AC({ latencyHint: 'interactive' }); }
        this.g = buildGraph(this.ctx, this.bank); this.g.setVolume(this.vol);
        this.music = new MusicPlayer(this.ctx, this.bank, this.g, this.def); this.music.intensity = this.intensity;
        this.fx = new Effects(this.ctx, this.bank, this.g, this.music);
        if (this.state !== 'off') this.music.setState(this.state); else this.music.setState('off');
        if (this.rpm) this.fx.discs(this.rpm);
        this.timer = setInterval(() => this.tick(), 60);
      }
      if (!this.paused && this.ctx.state !== 'running') await Promise.race([this.ctx.resume(), new Promise(r => setTimeout(r, 400))]);
      this.tick();
    } catch { /* stays silent */ }
    return this.running;
  }
  get running(): boolean { return this.ctx?.state === 'running'; }
  /** Number of samples still being synthesised in the background; 0 = everything is ready (about 2-3 s after setMusic) */
  get loading(): number { return this.bank.pending; }
  private tick() {
    if (!this.running || !this.music) return;
    const t = performance.now();
    try { this.music.tick(this.ctx!.currentTime + (typeof document !== 'undefined' && document.hidden ? 2.5 : LOOKAHEAD)); } catch (e) { console.warn('[music]', e); }
    const d = performance.now() - t; this.stats.ticks++; this.stats.ms += d; if (d > this.stats.worst) this.stats.worst = d;
  }
  /** Load a table's soundtrack and start it from the first section of the current state */
  setMusic(def: MusicDef | undefined): void {
    this.def = def;
    if (this.music) { this.music.setDef(def); this.bank.prune(new Set([...this.music.allKeys(), ...phraseKeys(), ...this.kept])); this.tick(); }
    else { try { const keys = new MusicPlayer(null as unknown as BaseAudioContext, this.bank, null as unknown as Graph, def).allKeys(); this.bank.want(keys); } catch { /* unlock() falls back */ } }
  }
  /** Synthesise another table's instruments ahead of time, so that switching to it is seamless */
  preload(def: MusicDef | undefined): void { try { const keys = new MusicPlayer(null as unknown as BaseAudioContext, this.bank, null as unknown as Graph, def).allKeys(); this.kept.push(...keys); this.bank.want(keys); } catch { /* it will load when needed */ } }
  private kept: string[] = [];
  setMusicState(state: MusicState): void { this.state = state; this.music?.setState(state); }
  /** 0..1: brings tracks with `minIntensity` in and out (at the next bar) while in state "play" */
  setIntensity(x: number): void { this.intensity = Math.min(1, Math.max(0, +x || 0)); if (this.music) this.music.intensity = this.intensity; }
  sfx(name: SfxName | string, o?: { gain?: number; pan?: number; pitch?: number }): void { if (this.running) try { this.fx!.play(name, o); } catch { /* never break the game */ } }
  setRolling(balls: RollingBall[]): void { if (this.running) try { this.fx!.rolling(balls); } catch { /* ignore */ } }
  setDiscs(rpm: number): void { if (rpm === this.rpm) return; this.rpm = rpm; if (this.ctx) this.fx?.discs(rpm); }
  setVolume(v: { master?: number; sfx?: number; music?: number }): void { Object.assign(this.vol, v); this.g?.setVolume(v); }
  duck(ms: number): void { if (this.running) this.g!.duck(0.4, Math.max(0, ms) / 1000); }
  setPaused(p: boolean): void { this.paused = p; if (!this.ctx) return; (p ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  dispose(): void { this.dead = true; clearInterval(this.timer); this.bank.dispose(); this.ctx?.close().catch(() => {}); this.ctx = undefined; this.music = undefined; this.fx = undefined; this.g = undefined; }
  /** diagnostics */
  get debug() { return { pending: this.bank.pending, missed: this.music?.missed ?? 0, mainMs: this.bank.mainMs, player: this.music }; }
}

export interface OfflineJob {
  def?: MusicDef; seconds: number;
  states?: { t: number; state: MusicState; intensity?: number }[];
  sfx?: { t: number; name: string; gain?: number; pan?: number; pitch?: number }[];
  rolling?: (t: number) => RollingBall[];
  volume?: { master?: number; sfx?: number; music?: number };
  /** solo these tracks */
  only?: string[];
}
/** Render music and effects faster than real time; used for testing */
export async function renderOffline(job: OfflineJob): Promise<{ buffer: AudioBuffer; notes: NoteLog[]; warnings: string[]; renderMs: number }> {
  const ctx = new OfflineAudioContext(2, Math.ceil(job.seconds * SR), SR), bank = new Bank(false, false), g = buildGraph(ctx, bank);
  const t0 = performance.now(), m = new MusicPlayer(ctx, bank, g, job.def), fx = new Effects(ctx, bank, g, m); m.log = []; m.only = job.only;
  g.setVolume({ master: 1, sfx: 1, music: 1, ...job.volume });
  for (const k of m.allKeys()) bank.need(k);
  if (job.sfx?.length) for (const k of phraseKeys()) bank.need(k);
  const renderMs = performance.now() - t0;
  m.setState('off'); (m as unknown as { pend: unknown }).pend = undefined;
  // work in small steps through suspend(), exactly like the live look-ahead scheduler
  const states = [...(job.states ?? [])], hits = [...(job.sfx ?? [])].sort((x, y) => x.t - y.t);
  const step = (t: number) => {
    while (states[0] && states[0].t <= t + 1e-6) { const s = states.shift()!; if (s.intensity !== undefined) m.intensity = s.intensity; m.setState(s.state, t); }
    while (hits[0] && hits[0].t < t + 0.05) { const s = hits.shift()!; fx.play(s.name, s, Math.max(t, s.t)); }
    if (job.rolling) fx.rolling(job.rolling(t), t);
    m.tick(Math.min(job.seconds, t + LOOKAHEAD));
  };
  for (let t = 0.05; t < job.seconds; t += 0.05) ctx.suspend(t).then(() => { step(ctx.currentTime); return ctx.resume(); }).catch(() => {});
  step(0);
  return { buffer: await ctx.startRendering(), notes: m.log, warnings: m.score.warnings, renderMs };
}
