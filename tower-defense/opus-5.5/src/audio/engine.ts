import { Bank } from './bank';
import { Band, BAND_CORE, BAND_LATE, BAND_REST } from './band';
import { LOOPS, SFX, type LoopName, type Sfx, type SfxOpts } from './sfx';

export interface MusicState { phase: 'title' | 'build' | 'wave' | 'boss' | 'won' | 'lost'; intensity: number; night: number }

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const num = (x: number | undefined, d: number) => (typeof x === 'number' && isFinite(x) ? x : d);

interface Voice { name: Sfx; prio: number; end: number; src: AudioBufferSourceNode; g: GainNode; level: number }
interface LoopVoice { src: AudioBufferSourceNode; g: GainNode; pan: StereoPannerNode; auto: number; until: number }

/** A dry path and a reverb-send path that always move together. */
class Pair {
  dry: GainNode; wet: GainNode;
  constructor(ctx: BaseAudioContext) { this.dry = ctx.createGain(); this.wet = ctx.createGain(); }
  set(v: number, t: number, tau: number) { for (const g of [this.dry.gain, this.wet.gain]) g.setTargetAtTime(v, t, tau); }
}

/** The whole audio graph. Works on any BaseAudioContext, so offline renders exercise exactly the live code. */
export class Engine {
  readonly bank: Bank;
  readonly band: Band;
  private music_ = { in: null! as Pair, lp: [] as BiquadFilterNode[], pause: null! as Pair, duck: null! as Pair, vol: null! as Pair };
  private sfxVol: Pair; private uiVol: Pair;
  private sends: GainNode[] = [];
  private master: GainNode;
  private conv: ConvolverNode;
  private voices: Voice[] = [];
  private loops = new Map<LoopName, LoopVoice>();
  private last: Partial<Record<Sfx, number>> = {};
  private heat: Partial<Record<Sfx, { h: number; t: number }>> = {};
  private lastVar: Partial<Record<Sfx, number>> = {};
  private ducking = { depth: 1, until: 0 };
  private vol = { master: 1, music: 1, sfx: 1, mute: false };
  private speed = 1;
  private late = new Set<Sfx>();

  constructor(readonly ctx: BaseAudioContext) {
    this.bank = new Bank(ctx);
    const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };

    // master: glue → limiter → hard ceiling → volume
    const mix = gain(1);
    const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -20; glue.knee.value = 14; glue.ratio.value = 2.2; glue.attack.value = 0.018; glue.release.value = 0.22;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = 0.0015; lim.release.value = 0.09;
    const trim = gain(0.8), pre = gain(0.5), ceil = ctx.createWaveShaper();
    const N = 4097, curve = new Float32Array(N); // input ±2 → linear to 0.6, then bends smoothly to 0.88
    for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.28 * Math.tanh((a - 0.6) / 0.28)); }
    ceil.curve = curve;
    const dc = ctx.createBiquadFilter(); dc.type = 'highpass'; dc.frequency.value = 26; dc.Q.value = 0.6;
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 2200; air.gain.value = 2.5;
    this.master = gain(1);
    mix.connect(dc).connect(air).connect(glue).connect(lim).connect(trim).connect(pre).connect(ceil).connect(this.master).connect(ctx.destination);

    // reverb
    this.conv = ctx.createConvolver(); const ret = gain(1); const retLp = ctx.createBiquadFilter(); retLp.type = 'lowpass'; retLp.frequency.value = 5200; retLp.Q.value = 0.5;
    this.conv.connect(retLp).connect(ret).connect(mix);

    // music: in → low-pass (pause) → pause → duck → volume, twice (dry, wet)
    const m = this.music_; m.in = new Pair(ctx); m.pause = new Pair(ctx); m.duck = new Pair(ctx); m.vol = new Pair(ctx);
    for (const k of ['dry', 'wet'] as const) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 16000; lp.Q.value = 0.5; m.lp.push(lp);
      m.in[k].connect(lp).connect(m.pause[k]).connect(m.duck[k]).connect(m.vol[k]).connect(k === 'dry' ? mix : this.conv);
    }
    // sfx and ui
    this.sfxVol = new Pair(ctx); this.uiVol = new Pair(ctx);
    for (const p of [this.sfxVol, this.uiVol]) { p.dry.connect(mix); p.wet.connect(this.conv); }
    for (const s of [0.12, 0.3, 0.6]) { const g = gain(s); g.connect(this.sfxVol.wet); this.sends.push(g); }
    const us = gain(0.14); us.connect(this.uiVol.wet); this.sends.push(us);

    this.band = new Band(ctx, this.bank, m.in.dry, m.in.wet);
  }

  /** ids in the order they are needed */
  static order(): string[] {
    const first: string[] = ['ir', ...BAND_CORE], mid: string[] = [], late: string[] = [];
    const rank = (n: Sfx) => SFX[n].bus === 'ui' || SFX[n].prio <= 2;
    for (const n of Object.keys(SFX) as Sfx[]) { const s = SFX[n]; if (LOOPS[n as LoopName]) { mid.push(n); continue; } for (let i = 0; i < s.n; i++) (i === 0 || (i < 3 && rank(n)) ? mid : late).push(`${n}/${i}`); }
    // the opening bars need the pads right after the core
    return ['wave_start/0', ...first, ...BAND_REST, ...mid, ...BAND_LATE, ...late].filter((x, i, a) => a.indexOf(x) === i);
  }
  load(useWorker = true) { this.bank.load(Engine.order(), useWorker); this.bank.whenReady(['ir'], () => { this.conv.buffer = this.bank.get('ir')!; }); }
  loadNow() { this.bank.loadNow(Engine.order()); this.conv.buffer = this.bank.get('ir')!; }

  /** call often; schedules music up to `ahead` seconds from now */
  tick(ahead = 0.2) {
    const now = this.ctx.currentTime;
    this.band.tick(now, ahead);
    for (const [n, l] of this.loops) if (now > l.until + 1.5) { try { l.src.stop(); } catch { /* already stopped */ } l.g.disconnect(); l.pan.disconnect(); this.loops.delete(n); }
  }

  music(s: MusicState) { this.band.state = { phase: s.phase, intensity: clamp(num(s.intensity, 0), 0, 1), night: clamp(num(s.night, 1), 1, 30) }; }

  play(name: Sfx, o: SfxOpts = {}) {
    const def = SFX[name]; if (!def) return;
    const now = this.ctx.currentTime, pan = clamp(num(o.pan, 0), -1, 1) * 0.75, size = clamp(num(o.size, 0.5), 0, 1), gIn = clamp(num(o.gain, 1), 0, 1.5);
    const L = LOOPS[name as LoopName]; if (L) { this.loop(name as LoopName, L.gain * gIn, pan, now); return; }

    // rate limits: each name has a minimum gap, stretched by game speed and by how busy the cellar already is
    this.voices = this.voices.filter(v => v.end > now);
    const busy = this.voices.length, thin = def.prio >= 3 ? 1 : 1 + 0.55 * Math.log2(this.speed) + Math.max(0, busy - 12) * 0.09;
    const lastT = this.last[name] ?? -9; if (now - lastT < def.gap * thin) return;
    let same = 0; for (const v of this.voices) if (v.name === name) same++;
    if (same >= def.max) return;
    const cap = def.prio >= 3 ? 34 : def.prio === 2 ? 26 : def.prio === 1 ? 20 : 15;
    if (busy >= cap) { // rare sounds push out common ones
      const victim = this.voices.filter(v => v.prio < def.prio).sort((a, b) => a.prio - b.prio || a.end - b.end)[0];
      if (!victim) return; this.kill(victim, now);
    }
    // pick a variant, never the same twice running
    let v = Math.floor(Math.random() * def.n); if (def.n > 1 && v === this.lastVar[name]) v = (v + 1) % def.n;
    const buf = this.bank.get(`${name}/${v}`) ?? this.bank.get(`${name}/0`);
    if (!buf) { // still being rendered: the ones that matter may come a moment late
      if (def.prio >= 3 && def.bus !== 'ui' && !this.late.has(name)) { this.late.add(name); this.bank.whenReady([`${name}/0`], () => { this.late.delete(name); if (this.ctx.currentTime - now < 1.2) this.play(name, o); }); }
      return;
    }
    this.lastVar[name] = v; this.last[name] = now;

    // crowd control: the more often it has sounded lately, the softer each one gets
    const h = (this.heat[name] ??= { h: 0, t: now }); h.h = h.h * Math.exp(-(now - h.t) / 0.8) + 1; h.t = now;
    const crowd = def.prio >= 3 ? 1 : 1 / Math.pow(Math.max(1, h.h / 2), 0.45);
    const rate = Math.pow(2, ((Math.random() * 2 - 1) * def.jit - (size - 0.5) * 2 * def.sz) / 12);
    const lv = def.gain * gIn * crowd * (def.prio >= 3 ? 1 : 0.82 + Math.random() * 0.3) * (def.sz ? 0.75 + size * 0.5 : 1);

    const at = def.prio >= 2 || def.bus === 'ui' ? now : now + Math.random() * 0.014; // de-phase bursts that land on one frame
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
    const g = this.ctx.createGain(); g.gain.value = lv; const p = this.ctx.createStereoPanner(); p.pan.value = def.bus === 'ui' ? pan * 0.4 : pan;
    src.connect(g).connect(p); p.connect(def.bus === 'ui' ? this.uiVol.dry : this.sfxVol.dry); p.connect(this.sends[def.bus === 'ui' ? 3 : def.send]);
    src.start(at); src.onended = () => { g.disconnect(); p.disconnect(); };
    this.voices.push({ name, prio: def.prio, end: at + buf.duration / rate, src, g, level: lv });
    if (def.duck) this.duck(def.duck[0], def.duck[1], now);
  }

  private kill(v: Voice, now: number) { v.g.gain.cancelScheduledValues(now); v.g.gain.setValueAtTime(v.level, now); v.g.gain.linearRampToValueAtTime(0, now + 0.015); try { v.src.stop(now + 0.02); } catch { /* ended */ } v.end = now; }

  private loop(name: LoopName, gain: number, pan: number, now: number) {
    let l = this.loops.get(name);
    if (!l) {
      const buf = this.bank.get(name); if (!buf) return;
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = 0.98 + Math.random() * 0.04;
      const g = this.ctx.createGain(); g.gain.value = 0; const p = this.ctx.createStereoPanner(); p.pan.value = pan;
      src.connect(g).connect(p); p.connect(this.sfxVol.dry); p.connect(this.sends[1]); src.start(now, Math.random() * buf.duration);
      l = { src, g, pan: p, auto: -1, until: now }; this.loops.set(name, l);
    }
    if (now - l.auto < 0.05) return; // many towers share one voice; no need to automate faster than this
    const idle = now > l.until, p = l.g.gain; l.auto = now; l.until = now + 0.25;
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(now); else p.cancelScheduledValues(now);
    p.setTargetAtTime(gain, now, idle ? 0.03 : 0.08); p.setTargetAtTime(0, now + 0.25, 0.07);
    l.pan.pan.setTargetAtTime(pan, now, 0.15);
  }

  private duck(depth: number, hold: number, now: number) {
    const d = this.ducking; if (now < d.until && depth > d.depth) return;
    d.depth = depth; d.until = now + hold;
    for (const g of [this.music_.duck.dry.gain, this.music_.duck.wet.gain]) { g.cancelScheduledValues(now); g.setTargetAtTime(depth, now, 0.02); g.setTargetAtTime(1, now + hold, 0.28); }
  }

  setPaused(p: boolean) {
    const t = this.ctx.currentTime; this.music_.pause.set(p ? 0.4 : 1, t, p ? 0.12 : 0.2);
    for (const f of this.music_.lp) f.frequency.setTargetAtTime(p ? 620 : 16000, t, p ? 0.1 : 0.25);
  }
  setSpeed(m: number) { this.speed = clamp(num(m, 1), 1, 16); }
  setVolume(kind: 'master' | 'music' | 'sfx', v: number) { this.vol[kind] = clamp(num(v, 1), 0, 1); this.applyVol(); }
  mute(m: boolean) { this.vol.mute = !!m; this.applyVol(); }
  private applyVol() {
    const t = this.ctx.currentTime, sq = (x: number) => x * x; // perceptual taper, unity at 1
    this.master.gain.setTargetAtTime(this.vol.mute ? 0 : sq(this.vol.master), t, 0.03);
    this.music_.vol.set(sq(this.vol.music), t, 0.04); this.sfxVol.set(sq(this.vol.sfx), t, 0.04); this.uiVol.set(sq(this.vol.sfx), t, 0.04);
  }
}
