// RIMSHAKERS audio engine: all SFX, crowd ambience and music, synthesized in code.
//
// - Every one-shot / loop / music sample is pre-rendered once at init (pure DSP, see ./sfx/*) inside a
//   Web Worker (main-thread fallback, chunked) and turned into AudioBuffers; playing is just a buffer source.
// - Mix: sfx / ui / voice / crowd / music / fire buses -> master compressor -> soft clipper -> volume.
//   One shared ConvolverNode (generated arena IR) on a send bus.
// - Music is a lookahead step sequencer on the audio clock (pre-rendered drum/bass/stab samples + live
//   oscillator leads).

import { buildJobs, runJob, type JobResult, type JobSpec } from './sfx/jobs';
import { tracks, INTRO_HIT_TIME, type TrackDef, type TrackName, type LeadPreset } from './sfx/music';
import type { SfxName as GeneratedSfxName } from './sfx/oneshots';

export type SfxName = 'bounce' | 'bounceLoose' | 'swish' | 'rim' | 'rimHard' | 'backboard' | 'dunkSlam' | 'netRustle' | 'squeak' | 'jump' | 'land' | 'pass' | 'catch' | 'steal' | 'shove' | 'fall' | 'block' | 'buzzer' | 'shotClockBeep' | 'whistle' | 'fireIgnite' | 'fireShot' | 'turbo' | 'flash' | 'airhorn' | 'organ' | 'menuMove' | 'menuSelect' | 'menuBack' | 'scoreTick' | 'whoosh' | 'stinger';
// compile-time guard: the public SfxName list and the generator registry must contain the same names
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const SFX_NAMES_MATCH: Exact<SfxName, GeneratedSfxName> = true;
void SFX_NAMES_MATCH;
export type CrowdBurstKind = 'cheer' | 'roar' | 'ooh' | 'aww' | 'gasp' | 'boo' | 'clap' | 'chant';
export type MusicTrack = TrackName;
export interface PlayOpts { vol?: number; pan?: number; rate?: number; delay?: number }
export { INTRO_HIT_TIME };

interface Spec {
  trim: number;      // dB relative to the common loudness target
  send: 0 | 1 | 2 | 3; // reverb send level
  pj: number;        // random pitch jitter, semitones (+-)
  vj: number;        // random volume jitter, dB (+-)
  max: number;       // max simultaneous instances
  ui?: 1;            // routed to the UI bus (not muted by pause)
  tone?: 1;          // quieter -> duller (vol drives a low-pass)
}

const SPEC: Record<SfxName, Spec> = {
  bounce: { trim: -4, send: 1, pj: 0.6, vj: 1.5, max: 6, tone: 1 },
  bounceLoose: { trim: -5, send: 1, pj: 0.8, vj: 1.5, max: 4, tone: 1 },
  swish: { trim: 2, send: 2, pj: 0.7, vj: 1, max: 2 },
  rim: { trim: -1, send: 2, pj: 0.5, vj: 1.5, max: 3 },
  rimHard: { trim: 0.5, send: 2, pj: 0.4, vj: 1, max: 2 },
  backboard: { trim: 3, send: 2, pj: 0.5, vj: 1, max: 2 },
  dunkSlam: { trim: 3, send: 3, pj: 0.3, vj: 0.5, max: 2 },
  netRustle: { trim: -8, send: 1, pj: 1, vj: 2, max: 2 },
  squeak: { trim: -11, send: 2, pj: 1.5, vj: 3, max: 4 },
  jump: { trim: -9, send: 1, pj: 1, vj: 2, max: 4 },
  land: { trim: -8, send: 1, pj: 1, vj: 2, max: 4, tone: 1 },
  pass: { trim: -5, send: 1, pj: 1.2, vj: 1.5, max: 3 },
  catch: { trim: -2, send: 1, pj: 1, vj: 1.5, max: 3, tone: 1 },
  steal: { trim: -1, send: 1, pj: 0.8, vj: 1, max: 2 },
  shove: { trim: -4, send: 1, pj: 1, vj: 1.5, max: 3, tone: 1 },
  fall: { trim: -5.5, send: 1, pj: 0.8, vj: 1.5, max: 3, tone: 1 },
  block: { trim: 3, send: 2, pj: 0.8, vj: 1, max: 2 },
  buzzer: { trim: 0, send: 3, pj: 0, vj: 0, max: 1 },
  shotClockBeep: { trim: -4, send: 3, pj: 0, vj: 0, max: 1 },
  whistle: { trim: -6, send: 3, pj: 0.3, vj: 1, max: 1 },
  fireIgnite: { trim: -2, send: 2, pj: 0.5, vj: 1, max: 2 },
  fireShot: { trim: -3, send: 2, pj: 0.8, vj: 1, max: 2 },
  turbo: { trim: -7, send: 1, pj: 1, vj: 1.5, max: 3 },
  flash: { trim: -3, send: 2, pj: 2, vj: 4, max: 6 },
  airhorn: { trim: -1, send: 3, pj: 0.2, vj: 0.5, max: 1 },
  organ: { trim: -3, send: 3, pj: 0, vj: 0, max: 1 },
  menuMove: { trim: -6, send: 0, pj: 0, vj: 0, max: 3, ui: 1 },
  menuSelect: { trim: -5, send: 0, pj: 0, vj: 0, max: 2, ui: 1 },
  menuBack: { trim: -5.5, send: 0, pj: 0, vj: 0, max: 2, ui: 1 },
  scoreTick: { trim: -8, send: 0, pj: 0.3, vj: 0, max: 4, ui: 1 },
  whoosh: { trim: -2, send: 1, pj: 0.4, vj: 0.5, max: 3, ui: 1 },
  stinger: { trim: -2, send: 1, pj: 0, vj: 0, max: 2, ui: 1 },
};

const BURST_TRIM: Record<CrowdBurstKind, number> = { cheer: -3, roar: 0, ooh: -4, aww: -5, gasp: -5, boo: -5, clap: -3, chant: -1 };

// ---- mix constants ----
const SEND_LEVEL = [0, 0.1, 0.22, 0.42];
const SFX_BUS = 0.95;
const UI_BUS = 0.75;
const MUSIC_BUS = 0.16;
const CROWD_BUS = 0.85;
const FIRE_LEVEL = 0.22;
const DUCK_LEVEL = 0.4;
const MAX_VOICES = 56;

/** per music-sample-family mix level inside the music bus */
function instrGain(id: string): number {
  const k = id.split(':')[0];
  switch (k) {
    case 'kick': return 0.75; case 'snare': return 0.8; case 'clap': return 0.5;
    case 'hatC': return 0.6; case 'hatO': return 0.45; case 'shaker': return 0.35; case 'crash': return 0.4;
    case 'tomL': case 'tomM': case 'tomH': return 0.55;
    case 'bass': return 0.55; case 'pop': return 0.5;
    case 'stab': return 0.85; case 'brass': return 0.65; case 'ep': return 0.75; case 'orch': return 0.95;
    case 'riser': return 0.3; case 'scratch': return 0.4;
  }
  return 0.5;
}

const dbToGain = (db: number) => Math.pow(10, db / 20);
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const rnd = (a: number) => (Math.random() * 2 - 1) * a;

interface Voice { name: SfxName; src: AudioBufferSourceNode; gain: GainNode; start: number; end: number }

interface TrackInst {
  name: TrackName;
  def: TrackDef;
  out: GainNode;
  lfo: OscillatorNode | null;
  lfoGain: GainNode | null;
  step: number;       // next step index to schedule (absolute, not wrapped)
  t: number;          // audio time of `step`
  stepDur: number;
  started: boolean;
  done: boolean;
}

export class AudioEngine {
  readonly ctx: AudioContext;
  readonly voiceBus: GainNode;

  private readonly offline: boolean;
  private master: GainNode;
  /** testing aid: tap the final mix */
  tap(node: AudioNode) { this.master.connect(node); }
  private mix: GainNode;
  private gameGain: GainNode;
  private sfxBus: GainNode;
  private uiBus: GainNode;
  private bedDuck: GainNode;
  private crowdBus: GainNode;
  private musicBus: GainNode;
  private fireBus: GainNode;
  private reverbIn: GainNode;
  private sends: GainNode[] = [];
  private convolver: ConvolverNode;
  private voiceAnalyser: AnalyserNode;
  private voiceSend: GainNode;
  private voiceProbe = new Float32Array(256);

  private sfx = new Map<SfxName, AudioBuffer[]>();
  private lastVariant = new Map<SfxName, number>();
  private lastPlay = new Map<SfxName, { t: number; vol: number }>();
  private voices: Voice[] = [];
  private bursts = new Map<CrowdBurstKind, AudioBuffer>();
  private lastBurst = new Map<CrowdBurstKind, number>();
  private musicBufs = new Map<string, AudioBuffer>();
  private loops = new Map<string, AudioBuffer>();

  // crowd bed
  private crowdLevel = 0.25;
  private crowdOn = false;
  private babbleGain: GainNode;
  private roarGain: GainNode;
  private roarFilter: BiquadFilterNode;
  private bedStarted = false;

  // fire
  private fireOn = false;
  private fireSrc: AudioBufferSourceNode | null = null;
  private fireGain: GainNode;

  // music
  private track: TrackInst | null = null;

  private squeakDensity = 0;
  private duckUntil = 0;
  private paused = false;
  private initPromise: Promise<void> | null = null;
  private timer = 0;
  private lastTick = 0;
  private unlockHandler: (() => void) | null = null;

  constructor(opts?: { context?: BaseAudioContext }) {
    const AC: typeof AudioContext = (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (globalThis as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.offline = !!opts?.context;
    this.ctx = (opts?.context as AudioContext | undefined) ?? new AC({ latencyHint: 'interactive' });
    const ctx = this.ctx;
    const gain = (v: number, dst?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (dst) g.connect(dst); return g; };

    // ---- master chain: mix -> compressor -> soft clip -> master volume -> out
    this.master = gain(1, ctx.destination);
    const clipIn = gain(0.5);
    const shaper = ctx.createWaveShaper();
    shaper.curve = softClipCurve();
    shaper.oversample = 'none';
    const clipOut = gain(1, this.master);
    clipIn.connect(shaper); shaper.connect(clipOut);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 12;
    comp.attack.value = 0.002; comp.release.value = 0.2;
    comp.connect(clipIn);
    this.mix = gain(0.9, comp);

    this.gameGain = gain(1, this.mix);
    this.uiBus = gain(UI_BUS, this.mix);
    this.sfxBus = gain(SFX_BUS, this.gameGain);
    this.bedDuck = gain(1, this.gameGain);
    this.crowdBus = gain(CROWD_BUS, this.bedDuck);
    // music EQ: keep the low end for the SFX (bounces, slams) and leave room for the announcer
    const mLow = ctx.createBiquadFilter(); mLow.type = 'lowshelf'; mLow.frequency.value = 140; mLow.gain.value = -5;
    const mMid = ctx.createBiquadFilter(); mMid.type = 'peaking'; mMid.frequency.value = 1800; mMid.Q.value = 0.8; mMid.gain.value = -2;
    mLow.connect(mMid); mMid.connect(this.bedDuck);
    this.musicBus = gain(MUSIC_BUS, mLow);
    this.fireBus = gain(1, this.gameGain);
    this.voiceBus = gain(1, this.gameGain);

    // ---- reverb send bus
    this.reverbIn = gain(1);
    this.convolver = ctx.createConvolver();
    this.convolver.normalize = false;
    const ret = gain(0.85, this.gameGain);
    this.reverbIn.connect(this.convolver);
    this.convolver.connect(ret);
    for (let i = 0; i < SEND_LEVEL.length; i++) this.sends.push(gain(SEND_LEVEL[i], this.reverbIn));
    this.voiceSend = gain(0.1, this.reverbIn);
    this.voiceBus.connect(this.voiceSend);
    this.crowdBus.connect(gain(0.12, this.reverbIn));
    this.musicBus.connect(gain(0.06, this.reverbIn));

    // voice level probe for automatic ducking
    this.voiceAnalyser = ctx.createAnalyser();
    this.voiceAnalyser.fftSize = 256;
    this.voiceBus.connect(this.voiceAnalyser);

    // ---- crowd bed nodes (sources are started once the buffers exist)
    this.babbleGain = gain(0, this.crowdBus);
    this.roarFilter = ctx.createBiquadFilter();
    this.roarFilter.type = 'lowpass'; this.roarFilter.Q.value = 0.5; this.roarFilter.frequency.value = 2000;
    this.roarGain = gain(0, this.crowdBus);
    this.roarFilter.connect(this.roarGain);
    this.fireGain = gain(0, this.fireBus);

    if (!this.offline) {
      this.installUnlock();
      this.timer = window.setInterval(() => this.tick(), 25);
    }
  }

  get unlocked(): boolean { return this.ctx.state === 'running'; }

  // ------------------------------------------------------------------ init / loading

  init(): Promise<void> {
    if (!this.initPromise) this.initPromise = this.load();
    return this.initPromise;
  }

  private async load(): Promise<void> {
    const jobs = buildJobs(this.ctx.sampleRate);
    const pending = new Map(jobs.map(j => [j.id, j] as const));
    const t0 = performance.now();
    try {
      await this.loadInWorker(jobs, pending);
      this.loadStats.worker = true;
    } catch (e) {
      console.warn('[audio] worker unavailable, rendering on the main thread', e);
    }
    if (pending.size) await this.loadOnMainThread([...pending.values()], pending);
    this.loadStats.doneMs = performance.now() - t0;
  }

  private loadInWorker(jobs: JobSpec[], pending: Map<string, JobSpec>): Promise<void> {
    return new Promise((resolve, reject) => {
      let w: Worker;
      try {
        w = new Worker(new URL('./sfx/worker.ts', import.meta.url), { type: 'module' });
      } catch (e) { reject(e); return; }
      const timeout = setTimeout(() => { w.terminate(); reject(new Error('worker timeout')); }, 20000);
      w.onmessage = (e: MessageEvent) => {
        const d = e.data as JobResult & { done?: boolean; error?: string };
        if (d.done) { clearTimeout(timeout); w.terminate(); resolve(); return; }
        if (d.error) { console.warn('[audio] job failed', d.id, d.error); pending.delete(d.id); return; }
        pending.delete(d.id);
        this.accept(d);
      };
      w.onerror = (e) => { clearTimeout(timeout); w.terminate(); e.preventDefault?.(); reject(new Error(e.message || 'worker error')); };
      w.postMessage({ jobs });
    });
  }

  /** fallback: one job per macrotask so no single frame is blocked for long */
  private async loadOnMainThread(jobs: JobSpec[], pending: Map<string, JobSpec>) {
    for (const j of jobs) {
      await new Promise<void>(r => setTimeout(r, 0));
      try { this.accept(runJob(j)); } catch (e) { console.warn('[audio] job failed', j.id, e); }
      pending.delete(j.id);
    }
  }

  /** main-thread cost of loading (ms), for diagnostics */
  readonly loadStats = { mainMs: 0, maxMs: 0, maxJob: '', jobs: 0, worker: false, doneMs: 0 };

  private accept(res: JobResult) {
    const t0 = performance.now();
    this.acceptInner(res);
    const dt = performance.now() - t0;
    this.loadStats.mainMs += dt; this.loadStats.jobs++;
    if (dt > this.loadStats.maxMs) { this.loadStats.maxMs = dt; this.loadStats.maxJob = res.id; }
  }

  private acceptInner(res: JobResult) {
    const { id, sr, chans } = res;
    const buf = this.ctx.createBuffer(chans.length, chans[0].length, sr);
    for (let c = 0; c < chans.length; c++) buf.copyToChannel(chans[c] as Float32Array<ArrayBuffer>, c);
    if (id.startsWith('sfx:')) {
      const name = id.split(':')[1] as SfxName;
      const list = this.sfx.get(name) ?? [];
      list.push(buf);
      this.sfx.set(name, list);
    } else if (id === 'ir') {
      try { this.convolver.buffer = buf; } catch (e) { console.warn('[audio] reverb unavailable', e); }
    } else if (id.startsWith('mus:')) {
      this.musicBufs.set(id.slice(4), buf);
    } else if (id.startsWith('burst:')) {
      this.bursts.set(id.slice(6) as CrowdBurstKind, buf);
    } else {
      this.loops.set(id, buf);
      if (id === 'crowd:roar' || id === 'crowd:babble') this.startBed();
      if (id === 'fire' && this.fireOn) this.startFire();
    }
  }

  // ------------------------------------------------------------------ one-shots

  play(name: SfxName, opts?: PlayOpts): void {
    if (this.ctx.state !== 'running') return; // don't pile up sounds while autoplay keeps us suspended
    const list = this.sfx.get(name);
    const sp = SPEC[name];
    if (!list || !list.length || !sp) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = clamp(opts?.vol ?? 1, 0, 2);
    if (vol <= 0.001) return;
    const when = now + Math.max(0, opts?.delay ?? 0);

    // merge near-simultaneous duplicates (e.g. two systems firing the same event in one frame)
    const lp = this.lastPlay.get(name);
    if (lp && Math.abs(lp.t - when) < 0.025 && vol <= lp.vol) return;
    this.lastPlay.set(name, { t: when, vol });

    // voice management
    this.reapVoices(now);
    let same = 0, oldest: Voice | null = null;
    for (const v of this.voices) if (v.name === name) { same++; if (!oldest || v.start < oldest.start) oldest = v; }
    if (same >= sp.max && oldest) this.killVoice(oldest, now);
    if (this.voices.length >= MAX_VOICES) {
      if (sp.trim < -6) return; // drop unimportant sounds when very busy
      this.killVoice(this.voices[0], now);
    }

    // pick a variant, never the same one twice in a row
    let vi = Math.floor(Math.random() * list.length);
    if (list.length > 1 && vi === this.lastVariant.get(name)) vi = (vi + 1) % list.length;
    this.lastVariant.set(name, vi);
    const buf = list[vi];

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = clamp(opts?.rate ?? 1, 0.25, 4) * Math.pow(2, rnd(sp.pj) / 12);
    const g = ctx.createGain();
    g.gain.value = vol * dbToGain(sp.trim + rnd(sp.vj));
    src.connect(g);
    const chain: AudioNode[] = [src, g];
    let tail: AudioNode = g;
    if (!sp.ui) {
      const f = ctx.createBiquadFilter();
      chain.push(f);
      if (sp.tone) {
        f.type = 'lowpass';
        f.frequency.value = clamp((1200 + 15000 * Math.pow(Math.min(vol, 1), 1.6)) * (1 + rnd(0.15)), 400, 20000);
        f.Q.value = 0.5;
      } else {
        f.type = 'highshelf'; f.frequency.value = 3500; f.gain.value = rnd(2.5);
      }
      g.connect(f); tail = f;
    }
    const pan = opts?.pan ?? 0;
    if (pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      tail.connect(p); tail = p;
      chain.push(p);
    }
    tail.connect(sp.ui ? this.uiBus : this.sfxBus);
    if (sp.send) tail.connect(this.sends[sp.send]);
    src.start(when);
    const v: Voice = { name, src, gain: g, start: when, end: when + buf.duration / src.playbackRate.value };
    this.voices.push(v);
    src.onended = () => {
      for (const n of chain) { try { n.disconnect(); } catch { /* already gone */ } }
      const i = this.voices.indexOf(v);
      if (i >= 0) this.voices.splice(i, 1);
    };
  }

  private reapVoices(now: number) {
    // onended normally removes voices; this guards against missed events
    if (this.voices.length > MAX_VOICES / 2) this.voices = this.voices.filter(v => v.end > now - 0.5);
  }

  private killVoice(v: Voice, now: number) {
    const i = this.voices.indexOf(v);
    if (i >= 0) this.voices.splice(i, 1);
    try {
      v.gain.gain.cancelScheduledValues(now);
      v.gain.gain.setTargetAtTime(0, Math.max(now, v.start), 0.012);
      v.src.stop(Math.max(now, v.start) + 0.06);
    } catch { /* not started / already stopped */ }
  }

  // ------------------------------------------------------------------ crowd

  /** 0 = quiet chatter .. 1 = deafening roar (smoothed). The first call also brings the arena bed in. */
  setCrowd(level: number): void {
    this.crowdLevel = clamp(level, 0, 1);
    this.crowdOn = true;
    this.applyCrowd(0.6);
  }

  /** fade the whole crowd bed in/out (e.g. off in menus). The bed is off until setCrowd() is first called. */
  setCrowdEnabled(on: boolean): void {
    this.crowdOn = on;
    this.applyCrowd(on ? 0.4 : 0.5);
  }

  private applyCrowd(tc: number) {
    const now = this.ctx.currentTime, L = this.crowdLevel, on = this.crowdOn ? 1 : 0;
    this.babbleGain.gain.setTargetAtTime(on * 0.175 * (1 - 0.55 * L), now, tc);
    this.roarGain.gain.setTargetAtTime(on * (0.04 + 0.95 * Math.pow(L, 1.5)), now, tc);
    this.roarFilter.frequency.setTargetAtTime(700 + 7000 * Math.pow(L, 1.3), now, tc);
  }

  private startBed() {
    const bab = this.loops.get('crowd:babble'), roar = this.loops.get('crowd:roar');
    if (!bab || !roar || this.bedStarted) return;
    this.bedStarted = true;
    const ctx = this.ctx, now = ctx.currentTime;
    // two copies of each loop at different rates/offsets -> denser and never audibly repeating
    const mk = (b: AudioBuffer, dst: AudioNode, rate: number, off: number, g: number) => {
      const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate;
      const gn = ctx.createGain(); gn.gain.value = g; s.connect(gn); gn.connect(dst);
      s.start(now + 0.02, off % b.duration);
    };
    mk(bab, this.babbleGain, 1, 0, 0.8);
    mk(bab, this.babbleGain, 0.89, bab.duration * 0.43, 0.7);
    mk(roar, this.roarFilter, 1, 0, 0.75);
    mk(roar, this.roarFilter, 1.09, roar.duration * 0.57, 0.65);
    this.applyCrowd(0.3);
  }

  crowdBurst(kind: CrowdBurstKind, intensity: number): void {
    if (this.ctx.state !== 'running') return;
    const buf = this.bursts.get(kind);
    if (!buf) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const I = clamp(intensity, 0, 1);
    const last = this.lastBurst.get(kind) ?? -1;
    if (now - last < 0.25) return;
    this.lastBurst.set(kind, now);
    const layer = (delay: number, rate: number, gainDb: number, pan: number) => {
      const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800 + 9000 * I; f.Q.value = 0.5;
      const g = ctx.createGain(); g.gain.value = dbToGain(BURST_TRIM[kind] - 14 * (1 - I) + gainDb);
      const p = ctx.createStereoPanner(); p.pan.value = pan;
      s.connect(f); f.connect(g); g.connect(p); p.connect(this.crowdBus);
      s.start(now + delay);
      s.onended = () => { try { p.disconnect(); g.disconnect(); f.disconnect(); s.disconnect(); } catch { /* */ } };
    };
    layer(0, 1 + rnd(0.04), 0, rnd(0.15));
    if (I > 0.75 && (kind === 'roar' || kind === 'cheer' || kind === 'boo')) layer(0.06 + Math.random() * 0.05, 0.94 + rnd(0.03), -4, rnd(0.5));
  }

  /** crackling fire bed while a player is on fire */
  setFire(on: boolean): void {
    if (on === this.fireOn) return;
    this.fireOn = on;
    const now = this.ctx.currentTime;
    if (on) this.startFire();
    else {
      this.fireGain.gain.cancelScheduledValues(now);
      this.fireGain.gain.setTargetAtTime(0, now, 0.25);
      const src = this.fireSrc;
      this.fireSrc = null;
      if (src) { try { src.stop(now + 1.5); } catch { /* */ } }
    }
  }

  private startFire() {
    const buf = this.loops.get('fire');
    if (!buf || this.fireSrc) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    s.connect(this.fireGain);
    s.start(now, Math.random() * buf.duration);
    this.fireSrc = s;
    this.fireGain.gain.cancelScheduledValues(now);
    this.fireGain.gain.setTargetAtTime(FIRE_LEVEL, now, 0.15);
  }

  /** optional: background sneaker squeaks at `density` (0..1 ~ 0..6 squeaks per second) */
  setSqueakDensity(density: number): void { this.squeakDensity = clamp(density, 0, 1); }

  // ------------------------------------------------------------------ mix control

  /** briefly lower crowd + music (e.g. while the announcer speaks). Also automatic from voiceBus level. */
  duck(seconds: number): void {
    const now = this.ctx.currentTime;
    const until = now + Math.max(0, seconds);
    const g = this.bedDuck.gain;
    if (this.duckUntil > now + 0.05) {
      if (until <= this.duckUntil) return;
      g.cancelScheduledValues(now);
      g.setValueAtTime(DUCK_LEVEL, now);
    } else {
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(DUCK_LEVEL, now + 0.08);
    }
    this.duckUntil = until;
    g.setValueAtTime(DUCK_LEVEL, Math.max(until, now + 0.08));
    g.linearRampToValueAtTime(1, Math.max(until, now + 0.08) + 0.45);
  }

  setMasterVolume(v: number): void {
    this.master.gain.setTargetAtTime(clamp(v, 0, 1), this.ctx.currentTime, 0.02);
  }

  /** per-category volume multipliers 0..1 (for an options menu); omitted keys are unchanged */
  setVolumes(v: { sfx?: number; music?: number; crowd?: number; voice?: number; ui?: number }): void {
    const now = this.ctx.currentTime;
    const set = (g: GainNode, base: number, x?: number) => { if (x !== undefined) g.gain.setTargetAtTime(base * clamp(x, 0, 1), now, 0.02); };
    set(this.sfxBus, SFX_BUS, v.sfx);
    set(this.musicBus, MUSIC_BUS, v.music);
    set(this.crowdBus, CROWD_BUS, v.crowd);
    set(this.fireBus, 1, v.sfx);
    set(this.voiceBus, 1, v.voice);
    set(this.uiBus, UI_BUS, v.ui ?? v.sfx);
  }

  /** amount of arena reverb added to the announcer (default 0.1; lower it if the voice has its own reverb) */
  setVoiceReverb(level: number): void {
    this.voiceSend.gain.setTargetAtTime(clamp(level, 0, 1), this.ctx.currentTime, 0.02);
  }

  /** mute everything except UI sounds (menu blips stay audible in the pause menu) */
  setPaused(p: boolean): void {
    if (p === this.paused) return;
    this.paused = p;
    this.gameGain.gain.setTargetAtTime(p ? 0 : 1, this.ctx.currentTime, p ? 0.02 : 0.08);
  }

  // ------------------------------------------------------------------ music

  music(track: MusicTrack | null, opts?: { fade?: number }): void {
    const fade = Math.max(0.01, opts?.fade ?? (track ? 0.6 : 1.2));
    const cur = this.track;
    if (track && cur && cur.name === track && !cur.done) return; // already playing
    if (cur) this.stopTrack(cur, fade);
    this.track = null;
    if (track) this.track = this.newTrack(track);
    this.pumpMusic(this.ctx.currentTime + 0.12);
  }

  /** currently playing (or starting) music track */
  get currentMusic(): MusicTrack | null { return this.track && !this.track.done ? this.track.name : null; }

  private newTrack(name: TrackName): TrackInst {
    const ctx = this.ctx;
    const def = tracks()[name];
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(this.musicBus);
    return { name, def, out, lfo: null, lfoGain: null, step: 0, t: 0, stepDur: 60 / def.bpm / 4, started: false, done: false };
  }

  private stopTrack(tr: TrackInst, fade: number) {
    const now = this.ctx.currentTime;
    tr.done = true;
    tr.out.gain.cancelScheduledValues(now);
    tr.out.gain.setValueAtTime(tr.out.gain.value, now);
    tr.out.gain.setTargetAtTime(0, now, fade / 4);
    const ms = (fade + 2.5) * 1000;
    const stop = () => { try { tr.out.disconnect(); tr.lfo?.stop(); tr.lfo?.disconnect(); tr.lfoGain?.disconnect(); } catch { /* */ } };
    if (this.offline) return;
    setTimeout(stop, ms);
  }

  private trackReady(name: TrackName): boolean {
    for (const st of tracks()[name].ev) for (const e of st) if (e.k === 's' && !this.musicBufs.has(e.id)) return false;
    return true;
  }

  /** schedule music events up to `horizon` (audio time). Called by the timer; exposed for offline rendering. */
  pumpMusic(horizon: number): void {
    const tr = this.track;
    if (!tr || tr.done) return;
    const ctx = this.ctx;
    if (!tr.started) {
      if (!this.trackReady(tr.name)) return;
      tr.started = true;
      tr.t = ctx.currentTime + 0.04;
      tr.out.gain.setValueAtTime(0, ctx.currentTime);
      tr.out.gain.linearRampToValueAtTime(tr.def.gain, tr.t + 0.02);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 5.6;
      const lg = ctx.createGain(); lg.gain.value = 14; // cents
      lfo.connect(lg); lfo.start(tr.t);
      tr.lfo = lfo; tr.lfoGain = lg;
    }
    const def = tr.def;
    if (!this.offline && tr.t < ctx.currentTime - 0.02) {
      // fell behind (context was suspended / timer throttled): skip instead of bursting old notes
      const behind = Math.ceil((ctx.currentTime - tr.t) / tr.stepDur);
      tr.step += behind; tr.t += behind * tr.stepDur;
    }
    while (tr.t < horizon) {
      const idx = def.loop ? tr.step % def.steps : tr.step;
      if (!def.loop && idx >= def.steps) {
        // one-shot track (intro) fully scheduled: release its nodes once the tail has rung out
        tr.done = true;
        const end = tr.t + 3;
        if (tr.lfo) try { tr.lfo.stop(end); } catch { /* */ }
        if (!this.offline) {
          setTimeout(() => { try { tr.out.disconnect(); tr.lfo?.disconnect(); tr.lfoGain?.disconnect(); } catch { /* */ } },
            (end - ctx.currentTime + 1) * 1000);
        }
        break;
      }
      const swing = (idx % 2 === 1) ? def.swing * tr.stepDur : 0;
      const t = tr.t + swing;
      for (const e of def.ev[idx]) {
        if (e.k === 's') this.musSample(tr, e.id, t, e.v, e.len ? e.len * tr.stepDur : 0, e.pan);
        else this.musLead(tr, e.m, t, e.len * tr.stepDur, e.v, e.preset);
      }
      tr.step++;
      tr.t += tr.stepDur;
    }
  }

  private musSample(tr: TrackInst, id: string, t: number, vel: number, gate: number, pan?: number) {
    const buf = this.musicBufs.get(id);
    if (!buf) return;
    const ctx = this.ctx;
    const s = ctx.createBufferSource(); s.buffer = buf;
    const g = ctx.createGain();
    const lvl = vel * instrGain(id);
    g.gain.value = lvl;
    s.connect(g);
    let tail: AudioNode = g;
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); tail = p; }
    tail.connect(tr.out);
    s.start(t);
    if (gate > 0) {
      g.gain.setValueAtTime(lvl, t + gate);
      g.gain.setTargetAtTime(0, t + gate, 0.025);
      s.stop(t + gate + 0.25);
    }
    s.onended = () => { try { tail.disconnect(); g.disconnect(); s.disconnect(); } catch { /* */ } };
  }

  private musLead(tr: TrackInst, midi: number, t: number, dur: number, vel: number, preset: LeadPreset) {
    const ctx = this.ctx;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    const m2 = ctx.createGain();
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass';
    const g = ctx.createGain(); g.gain.value = 0;
    o1.frequency.value = f; o2.frequency.value = f;
    let peak = 0.28 * vel, atk = 0.008, rel = 0.07, fA = 4500, fS = 2200, fQ = 2;
    if (preset === 'square') { o1.type = 'square'; o2.type = 'sawtooth'; o2.detune.value = 8; m2.gain.value = 0.45; }
    else if (preset === 'brass') { o1.type = 'sawtooth'; o2.type = 'sawtooth'; o1.detune.value = -9; o2.detune.value = 9; m2.gain.value = 0.9; atk = 0.03; fA = 3800; fS = 1900; fQ = 1.2; peak = 0.24 * vel; }
    else { o1.type = 'sine'; o2.type = 'triangle'; o2.frequency.value = f * 2; m2.gain.value = 0.12; atk = 0.035; rel = 0.12; fA = 3500; fS = 3000; fQ = 0.7; peak = 0.36 * vel; }
    flt.Q.value = fQ;
    flt.frequency.setValueAtTime(fS * 0.4, t);
    flt.frequency.linearRampToValueAtTime(fA, t + atk + 0.01);
    flt.frequency.setTargetAtTime(fS, t + atk + 0.01, 0.12);
    const end = t + Math.max(dur, 0.06);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + atk);
    g.gain.setTargetAtTime(peak * 0.75, t + atk, 0.15);
    g.gain.setTargetAtTime(0, end, rel / 3);
    o1.connect(flt); o2.connect(m2); m2.connect(flt); flt.connect(g); g.connect(tr.out);
    if (tr.lfoGain) { tr.lfoGain.connect(o1.detune); tr.lfoGain.connect(o2.detune); }
    o1.start(t); o2.start(t);
    o1.stop(end + rel + 0.1); o2.stop(end + rel + 0.1);
    o2.onended = () => {
      try { if (tr.lfoGain) { tr.lfoGain.disconnect(o1.detune); tr.lfoGain.disconnect(o2.detune); } } catch { /* */ }
      try { o1.disconnect(); o2.disconnect(); m2.disconnect(); flt.disconnect(); g.disconnect(); } catch { /* */ }
    };
  }

  // ------------------------------------------------------------------ housekeeping

  private tick() {
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const dt = this.lastTick ? Math.min(0.25, now - this.lastTick) : 0;
    this.lastTick = now;
    this.pumpMusic(now + 0.3);
    // auto-duck while the announcer is audible
    this.voiceAnalyser.getFloatTimeDomainData(this.voiceProbe);
    let e = 0;
    for (let i = 0; i < this.voiceProbe.length; i++) e += this.voiceProbe[i] * this.voiceProbe[i];
    if (e / this.voiceProbe.length > 1e-4) this.duck(0.35);
    // ambient sneaker squeaks
    if (this.squeakDensity > 0 && !this.paused && Math.random() < this.squeakDensity * 6 * dt) {
      this.play('squeak', { vol: 0.25 + Math.random() * 0.45, pan: rnd(0.8) });
    }
  }

  private installUnlock() {
    const ctx = this.ctx;
    const tryResume = () => {
      if (ctx.state === 'running') { this.removeUnlock(); return; }
      if (ctx.state === 'closed') return;
      ctx.resume().then(() => { if (ctx.state === 'running') this.removeUnlock(); }, () => { /* not allowed yet */ });
    };
    this.unlockHandler = tryResume;
    for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'keydown', 'gamepadconnected']) {
      window.addEventListener(ev, tryResume, { capture: true, passive: true });
    }
    // gamepad buttons don't always count as a gesture; keep retrying while suspended
    const retry = window.setInterval(() => {
      if (ctx.state === 'running' || ctx.state === 'closed') { window.clearInterval(retry); return; }
      tryResume();
    }, 500);
    tryResume();
  }

  private removeUnlock() {
    const h = this.unlockHandler;
    if (!h) return;
    this.unlockHandler = null;
    for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'keydown', 'gamepadconnected']) {
      window.removeEventListener(ev, h, { capture: true });
    }
  }

  /** stop timers and close the context */
  dispose(): void {
    if (this.timer) window.clearInterval(this.timer);
    this.removeUnlock();
    if (!this.offline) void this.ctx.close();
  }
}

/** soft clipper for input range +-2 (the WaveShaper input is pre-scaled by 0.5): linear to 0.85, then tanh knee to 1 */
function softClipCurve(): Float32Array<ArrayBuffer> {
  const n = 4096;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 4 - 2; // actual signal value
    const a = Math.abs(x);
    const y = a <= 0.85 ? a : 0.85 + 0.15 * Math.tanh((a - 0.85) / 0.15);
    c[i] = Math.sign(x) * y;
  }
  return c;
}
