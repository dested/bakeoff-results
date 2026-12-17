// The sound of the machine. Everything is synthesised; see README.md.
import { Bank } from './bank';
import { clamp, hash } from './dsp';
import { cue, CUE_NAMES, type CueName } from './cues';
import { DEFAULT_MUSIC } from './defaultMusic';
import { MECH_NAMES, mechVars, ROLL_NAMES, SPACES, type MechName, type RollName } from './mechanics';
import { Mixer } from './mixer';
import { compile, warn, type CTrack } from './score';
import { noteKey, Sequencer, trackKeys } from './sequencer';
import type { MusicSpec, SoundKit, SoundSpec } from './spec';

export { DEFAULT_MUSIC };
export type SfxName = MechName | CueName;
export const SFX_NAMES: readonly SfxName[] = [...MECH_NAMES, ...CUE_NAMES];
export interface PlayOpts { strength?: number; pan?: number; pitch?: number; gain?: number; delay?: number }
export type Surface = 'wood' | 'wire' | 'plastic' | 'metal' | 'air';
export interface RollingBall { id: number; speed: number; pan: number; surface: Surface }

const MECH = new Set<string>(MECH_NAMES), CUES = new Set<string>(CUE_NAMES);
const fin = (v: unknown, d: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d);
/** At most this many copies of one sound at a time, and how quickly repeats are allowed. */
const LIMIT: Partial<Record<SfxName, [max: number, gap: number]>> = { bumper: [4, 0.028], sling: [3, 0.03], rubber: [4, 0.02], spinner: [5, 0.016], metal: [4, 0.02], wood: [4, 0.02], jackpot: [1, 0.2], superJackpot: [1, 0.5], multiball: [1, 0.5], knocker: [2, 0.08], drain: [2, 0.1], magnet: [1, 0.2] };
/** How far a full-strength hit pushes the music down, and for how long. */
const DIP: Partial<Record<MechName, [number, number]>> = { bumper: [0.2, 0.07], sling: [0.16, 0.06], knocker: [0.4, 0.16], autoLaunch: [0.25, 0.15], kickerOut: [0.2, 0.1], flipperUp: [0.08, 0.04], drain: [0.25, 0.5], dropReset: [0.15, 0.1], nudge: [0.1, 0.1], plungerRelease: [0.18, 0.12] };

interface Voice { name: string; t: number; end: number; g: GainNode; src: AudioBufferSourceNode }
interface Roll { seen: number; pan: StereoPannerNode; lp: BiquadFilterNode; out: GainNode; loops: Map<RollName, { src: AudioBufferSourceNode; g: GainNode }>; idle: number; tick: number; last: Map<AudioParam, number> }

export class AudioEngine {
  private ctx: BaseAudioContext | null = null; private bank!: Bank; private mx!: Mixer; private seq!: Sequencer;
  private spec: SoundSpec = { kit: 'modern' }; private loaded = false; private compiled: { m: MusicSpec; t: Record<string, CTrack> } | null = null; private themeKey = '';
  private vol = { master: 1, sfx: 1, music: 1 }; private mute = false; private want: string | null = null; private inten = 0;
  private voices: Voice[] = []; private recent = new Map<string, number[]>(); private lastVar = new Map<string, number>(); private rolls = new Map<number, Roll>(); private lastRoll = 0; private rollStep = 0; private retry = 0;
  private offline: boolean;

  /** `context`: render into your own context (e.g. an OfflineAudioContext, see offline.ts). */
  constructor(o: { context?: BaseAudioContext } = {}) { this.offline = !!o.context; if (o.context) this.init(o.context); }

  get running() { return this.ctx?.state === 'running'; }
  /** The final mix as a node, for recording (e.g. connect it to a MediaStreamDestination). null until unlocked. */
  get output(): AudioNode | null { return this.ctx ? this.mx.out : null; }
  get context() { return this.ctx; }

  unlock() {
    try {
      if (!this.ctx) { const AC = globalThis.AudioContext; if (!AC) return; this.init(new AC({ latencyHint: 'interactive' })); }
      const c = this.ctx as AudioContext; if (!c.resume || c.state === 'running' || c.state === 'closed') return;
      c.resume().catch(() => {}); if (!this.retry) this.retry = window.setInterval(() => { if (c.state === 'running') { clearInterval(this.retry); this.retry = 0; } else c.resume().catch(() => {}); }, 400);
    } catch (e) { warn('no audio: ' + String(e)); }
  }

  load(spec: SoundSpec | undefined, themeKey: string) {
    const kit: SoundKit = spec?.kit === 'electromech' || spec?.kit === 'arcade' ? spec.kit : 'modern';
    if (spec?.kit && spec.kit !== kit) warn(`kit "${String(spec.kit)}" unknown, using modern`);
    this.spec = { ...spec, kit }; this.themeKey = String(themeKey ?? ''); const m = spec?.music?.tracks && Object.keys(spec.music.tracks).length ? spec.music : DEFAULT_MUSIC;
    this.compiled = { m, t: compile(m) }; if (!Object.keys(this.compiled.t).length) this.compiled = { m: DEFAULT_MUSIC, t: compile(DEFAULT_MUSIC) }; this.loaded = true; this.want = null; if (this.ctx) this.apply();
  }

  play(name: SfxName, o: PlayOpts = {}) {
    if (!this.ctx || (!this.offline && this.ctx.state !== 'running')) return;
    try { if (MECH.has(name)) this.mech(name as MechName, o); else if (CUES.has(name)) this.cue(name as CueName, o); } catch (e) { warn(`sound ${name}: ${String(e)}`); }
  }

  readonly music = {
    play: (track?: string) => { this.want = track ?? 'main'; if (this.ctx) this.seq.play(this.want); },
    stop: (fade = 0.6) => { this.want = null; if (this.ctx) this.seq.stop(fin(fade, 0.6, 0, 20)); },
    setIntensity: (v: number) => { if (!Number.isFinite(v)) return; this.inten = clamp(v, 0, 1); if (this.ctx) this.seq.intensity(this.inten); },
    current: (): string | null => (this.ctx ? this.seq.current() : this.want),
    duck: (amount: number, secs: number) => { if (this.ctx) this.mx.duckMusic(fin(amount, 0.5, 0, 1), fin(secs, 0.5, 0, 30)); },
  };

  setVolume(v: { master?: number; sfx?: number; music?: number }) { for (const k of ['master', 'sfx', 'music'] as const) this.vol[k] = fin(v?.[k], this.vol[k], 0, 2); this.volumes(); }
  setMuted(m: boolean) { this.mute = !!m; this.volumes(); }
  suspendRolling() { if (!this.ctx) return; const t = this.ctx.currentTime; for (const r of this.rolls.values()) { this.quiet(r, t); } }

  /** Call every frame with every ball in play. Balls you leave out fade away. */
  rolling(balls: RollingBall[]) {
    const c = this.ctx; if (!c || (!this.offline && c.state !== 'running')) return; const t = c.currentTime; this.lastRoll = t; if (t - this.rollStep < 0.024 && this.rollStep <= t) return; const dt = Math.min(0.1, t - this.rollStep); this.rollStep = t;
    let n = 0;
    for (const b of balls ?? []) {
      if (!b || !Number.isFinite(b.speed) || ++n > 8) continue; let r = this.rolls.get(b.id); if (!r) { if (b.speed < 15) continue; r = this.newRoll(b.id); } r.seen = t;
      const v = clamp(b.speed, 0, 5000) / 1000, move = clamp((v - 0.02) / 0.1, 0, 1), air = b.surface === 'air'; this.set(r, r.pan.pan, fin(b.pan, 0, -1, 1) * 0.8, 0.03);
      const s: RollName = air ? 'wood' : ROLL_NAMES.includes(b.surface as RollName) ? (b.surface as RollName) : 'wood';
      if (!air && move > 0) for (const k of s === 'wood' || s === 'plastic' ? (['rumble', s] as const) : [s]) this.loop(r, k);
      this.set(r, r.lp.frequency, s === 'wire' || s === 'metal' ? 1800 + 5200 * v ** 0.8 : 420 + 2700 * v ** 0.9, 0.04);
      for (const [k, l] of r.loops) {
        const on = !air && move > 0 && (k === s || (k === 'rumble' && (s === 'wood' || s === 'plastic')));
        const lvl = k === 'rumble' ? 0.5 * v ** 0.75 : k === 'wood' ? 0.36 * v ** 0.95 : k === 'plastic' ? 0.42 * v ** 0.9 : k === 'wire' ? 0.5 * v ** 0.8 : 0.34 * v ** 0.9;
        this.set(r, l.g.gain, on ? Math.min(0.9, lvl) * move : 0, on ? 0.035 : 0.05); if (on) this.set(r, l.src.playbackRate, k === 'rumble' ? 0.72 + 0.2 * v : k === 'wire' ? 0.62 + 0.3 * v : 0.55 + 0.34 * v, 0.05);
      }
      // seams, insert edges, specks of dirt
      if (s === 'wood' && !air) { r.tick -= v * dt; if (r.tick < 0) { r.tick = 0.12 + Math.random() * 0.5; if (v > 0.15) this.fire(`mech:${this.spec.kit}:wood:${Math.floor(Math.random() * 4)}:0`, 'tick', { t: t + Math.random() * 0.02, gain: 0.05 + 0.07 * Math.min(2, v), rate: 1.1 + Math.random() * 0.7, pan: b.pan * 0.8, lp: 1600 + 1800 * v, to: this.mx.rolls }); } }
    }
    for (const [id, r] of this.rolls) if (r.seen < t - 0.05) { this.quiet(r, t); if (r.seen < t - 2) this.freeRoll(id, r); }
  }

  /** Run the scheduler once. Only needed with an offline context. */
  tick() { if (!this.ctx) return; this.seq.tick(); const t = this.ctx.currentTime; if (this.rolls.size && t - this.lastRoll > 0.25) { this.suspendRolling(); if (t - this.lastRoll > 4) for (const [id, r] of this.rolls) this.freeRoll(id, r); } this.voices = this.voices.filter((v) => v.end > t); }
  /** Resolves when every sound of the loaded table is rendered. */
  async ready() { if (this.ctx) await this.bank.idle(); }

  // ---------------------------------------------------------------- internals

  private init(ctx: BaseAudioContext) {
    this.ctx = ctx; this.bank = new Bank(ctx); this.mx = new Mixer(ctx, this.bank); this.seq = new Sequencer(ctx, this.mx, this.bank); this.volumes(); if (!this.offline) this.clock(); if (this.loaded) { const w = this.want; this.apply(); this.want = w; if (w) this.seq.play(w); } else this.wantMech(); this.seq.intensity(this.inten);
  }
  /** Timer in a worker: not throttled in background tabs, and its messages queue up behind a busy main thread. */
  private clock() {
    const go = () => { try { this.tick(); } catch (e) { warn('scheduler: ' + String(e)); } };
    try { const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })), w = new Worker(url); w.onmessage = go; w.onerror = () => { setInterval(go, 50); }; } catch { setInterval(go, 50); }
  }
  /** One full-strength take of everything first, then the variations. */
  private wantMech() { const a: string[] = [], b: string[] = [], kit = this.spec.kit; for (const n of MECH_NAMES) for (const l of [1, 0]) for (let v = 0; v < mechVars(kit, n); v++) (l && !v ? a : b).push(`mech:${kit}:${n}:${v}:${l}`); this.bank.want(a, 0); this.bank.want(b, 1); }
  private cueKeys() { const k = new Set<string>(); for (const t of Object.values(this.compiled?.t ?? {})) for (const n of CUE_NAMES) for (const x of cue(this.spec.kit, n, t.minor).notes) { k.add(noteKey(x.i, t.root + x.n)[0]); } k.add('note:crash:60:0'); return k; }
  private apply() {
    const { m, t } = this.compiled!, cues = this.cueKeys(), space = typeof m.space === 'string' && SPACES[m.space.toLowerCase()] ? m.space.toLowerCase() : 'hall'; if (m.space && space !== String(m.space).toLowerCase()) warn(`space "${String(m.space)}" unknown, using hall`);
    this.seq.stop(0.8); this.bank.keep(new Set([...cues, ...Object.values(t).flatMap(trackKeys), 'space:machine', 'space:' + space]));
    this.wantMech(); this.bank.want(ROLL_NAMES.map((r) => 'roll:' + r), 0); this.mx.setSpace(space); this.seq.load(t, m); this.bank.want(cues, 1); this.volumes();
  }
  private volumes() { if (this.ctx) this.mx.volume({ ...this.vol, mute: this.mute, kSfx: fin(this.spec.sfxGain, 1, 0, 2), kMusic: fin(this.spec.musicGain, 1, 0, 2) }); }

  private fire(key: string, name: string, o: { t: number; gain: number; rate: number; pan: number; lp?: number; to: AudioNode; send?: number; off?: number; bend?: number; rel?: number }) {
    const e = this.bank.get(key), c = this.ctx!; if (!e || o.gain <= 0.0005) return null; const src = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); src.buffer = e.buf; src.playbackRate.value = o.rate; g.gain.value = o.gain; p.pan.value = clamp(o.pan, -1, 1);
    let head: AudioNode = src; if (o.lp && o.lp < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = -2; src.connect(f); head = f; }
    head.connect(g).connect(p).connect(o.to); if (o.send) { const s = c.createGain(); s.gain.value = o.send; p.connect(s).connect(this.mx.reverbIn); }
    src.start(o.t); let end = o.t + e.buf.duration / o.rate; if (e.loop) { src.loop = true; src.loopStart = e.loop[0]; src.loopEnd = e.loop[1]; end = Infinity; }
    if (o.bend) src.playbackRate.exponentialRampToValueAtTime(o.rate * 2 ** (o.bend / 12), o.t + (o.off ?? 1));
    if (o.off && o.off + o.t < end) { const r = o.rel ?? 0.1; g.gain.setTargetAtTime(0, o.t + o.off, r / 2.5); end = o.t + o.off + r * 2.4; }
    if (end === Infinity) end = o.t + 4; src.stop(end + 0.01); const v: Voice = { name, t: o.t, end, g, src }; src.onended = () => p.disconnect(); this.voices.push(v); this.cap(o.t); return v;
  }
  private kill(v: Voice, t: number) { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.006); try { v.src.stop(t + 0.05); } catch { /* done */ } v.end = t; }
  private cap(t: number) { if (this.voices.length < 56) return; this.voices = this.voices.filter((v) => v.end > this.ctx!.currentTime); if (this.voices.length >= 56) { const v = this.voices.find((x) => x.name !== 'cue') ?? this.voices[0]; this.kill(v, Math.max(t, this.ctx!.currentTime)); this.voices.splice(this.voices.indexOf(v), 1); } }

  private mech(name: MechName, o: PlayOpts, at?: number) {
    const c = this.ctx!, now = c.currentTime, t = at ?? now + fin(o.delay, 0, 0, 10), s = fin(o.strength, 0.8, 0, 1), kit = this.spec.kit, [max, gap] = LIMIT[name] ?? [3, 0.03];
    const times = (this.recent.get(name) ?? []).filter((x) => x > t - 0.4 && x < t + 5); if (times.some((x) => Math.abs(x - t) < gap)) return; times.push(t); this.recent.set(name, times);
    const same = this.voices.filter((v) => v.name === name && v.end > t); if (same.length >= max) this.kill(same[0], t);
    const n = mechVars(kit, name), last = this.lastVar.get(name) ?? -1; let v = Math.floor(Math.random() * n); if (v === last) v = (v + 1) % n; this.lastVar.set(name, v);
    const crowd = 1 / (1 + 0.16 * Math.max(0, times.length - 2)), level = 10 ** (((s - 1) * 15) / 20) * fin(o.gain, 1, 0, 4) * crowd * (0.94 + Math.random() * 0.1);
    const full = `mech:${kit}:${name}:0:1`, key = `mech:${kit}:${name}:${v}:${s < 0.38 ? 0 : 1}`;
    this.fire(this.bank.has(key) ? key : full, name, { t, gain: s < 0.38 ? level * 1.35 : level, rate: 2 ** (fin(o.pitch, 0, -24, 24) / 12) * (1 + (Math.random() - 0.5) * 0.045) * (0.965 + 0.045 * s), pan: fin(o.pan, 0, -1, 1) * 0.75, lp: s < 0.97 ? 1300 * 2 ** (s * 3.9) : undefined, to: this.mx.sfx });
    const d = DIP[name]; if (d && s > 0.3) this.mx.duckMusic(d[0] * s * crowd, d[1], t);
  }

  private cue(name: CueName, o: PlayOpts) {
    const now = this.ctx!.currentTime, tr = this.seq.keyTrack, deck = this.seq.playing, s16 = deck ? deck.t.s16 : 0.115, q = cue(this.spec.kit, name, tr?.minor ?? true), root = tr?.root ?? 69, s = fin(o.strength, 0.85, 0, 1);
    const times = (this.recent.get(name) ?? []).filter((x) => x > now - 1), [, gap] = LIMIT[name] ?? [3, 0.035]; if (times.some((x) => now - x < gap)) return; times.push(now); this.recent.set(name, times);
    const early = now + fin(o.delay, 0, 0, 10); let t = early; if (deck && q.grid) { t = deck.grid(early + 0.004, q.grid); if (t - early > 0.14) t = deck.grid(early + 0.004, q.grid / 2); }
    for (const v of this.voices) if (v.name === 'cue:' + name && v.end > t + 0.1 && q.notes.length > 3) this.kill(v, t); // restart, don't pile up
    let up = Math.round(fin(o.pitch, 0, -24, 36)); if (up) { const P = tr?.minor ?? true ? [0, 3, 5, 7, 10, 12] : [0, 2, 4, 7, 9, 12], oct = Math.floor(up / 12), pc = up - oct * 12; up = oct * 12 + P.reduce((b, x) => (Math.abs(x - pc) < Math.abs(b - pc) ? x : b), 0); }
    const g = 10 ** (((s - 1) * 12) / 20) * fin(o.gain, 1, 0, 4) * 0.95;
    for (const x of q.notes) { const [key, rate] = noteKey(x.i, root + x.n + up), rel = x.i === 'padDark' ? 0.8 : 0.16; this.fire(key, 'cue:' + name, { t: t + x.t * s16, gain: g * x.g, rate, pan: (x.pan ?? 0) + fin(o.pan, 0, -1, 1) * 0.5, lp: s < 0.8 ? 2500 * 2 ** (s * 3) : undefined, to: this.mx.cues, send: 0.2, off: Math.max(0.05, x.d * s16), rel, bend: x.to != null ? x.to - x.n : undefined }); }
    for (const [m, at, st] of q.mech ?? []) this.mech(m, { strength: st * (0.5 + 0.5 * s), gain: 0.8 }, at ? t + at * s16 : now);
    if (q.duck) this.mx.duckMusic(q.duck[0] * (0.5 + 0.5 * s), q.duck[1] * s16, t);
  }

  private set(r: Roll, p: AudioParam, v: number, tau: number) { const l = r.last.get(p); if (l !== undefined && Math.abs(l - v) <= Math.abs(v) * 0.015 + 1e-5) return; r.last.set(p, v); p.setTargetAtTime(v, this.ctx!.currentTime, tau); }
  private newRoll(id: number): Roll { const c = this.ctx!, pan = c.createStereoPanner(), lp = c.createBiquadFilter(), out = c.createGain(); lp.type = 'lowpass'; lp.Q.value = -1; lp.frequency.value = 800; out.gain.value = 1; lp.connect(pan).connect(out).connect(this.mx.rolls); const r: Roll = { seen: c.currentTime, pan, lp, out, loops: new Map(), idle: 0, tick: 0.2, last: new Map() }; this.rolls.set(id, r); return r; }
  private loop(r: Roll, k: RollName) { if (r.loops.has(k)) return; const e = this.bank.get('roll:' + k); if (!e) return; const c = this.ctx!, src = c.createBufferSource(), g = c.createGain(); src.buffer = e.buf; src.loop = true; src.loopStart = e.loop![0]; src.loopEnd = e.loop![1]; g.gain.value = 0; src.connect(g).connect(r.lp); src.start(c.currentTime, e.loop![0] + Math.random() * 3); r.loops.set(k, { src, g }); }
  private quiet(r: Roll, _t: number) { for (const l of r.loops.values()) this.set(r, l.g.gain, 0, 0.04); }
  private freeRoll(id: number, r: Roll) { for (const l of r.loops.values()) { l.src.stop(); l.g.disconnect(); } r.out.disconnect(); this.rolls.delete(id); }
}
