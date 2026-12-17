/** Plays the effects: pre-rendered variants, reward phrases in the current harmony, rolling balls, disc motor. */
import type { Bank } from './bank';
import type { Graph } from './graph';
import { noteKey, playNote, type MusicPlayer } from './player';
import { DRUMS } from './drums';
import { SFX } from './sfx';

interface Voice { name: string; g: GainNode; src: AudioScheduledSourceNode[]; end: number; prio: number; t: number }
export interface RollingBall { id: number; speed: number; surface: 'wood' | 'plastic' | 'wire' | 'air'; pan: number }
const MAX_VOICES = 30;

export function sfxKeys() {
  const mech: string[] = [], rewards: string[] = [];
  for (const [n, d] of Object.entries(SFX)) if (d.render) for (let v = 0; v < (d.n ?? 1); v++) (d.bus === 'reward' ? rewards : mech).push(`s:${n}:${v}`);
  return { mech, rewards };
}
/** every chord tone a reward phrase could need is within these */
export function phraseKeys(): string[] {
  const k = new Set<string>();
  for (const d of Object.values(SFX)) for (const p of d.phrase ?? []) {
    if (p.drum) { for (let v = 0; v < (DRUMS[p.i]?.variants ?? 1); v++) k.add(`d:${p.i}:${v}`); continue; }
    for (const i of [p.k].flat()) { const lo = p.base + Math.floor(i / 4) * 12 + (i % 4) * 2, hi = p.base + 11 + Math.floor(i / 3) * 12 - (i % 3 === 0 ? 1 : 0); for (let m = lo; m <= Math.min(hi, lo + 16); m++) k.add(noteKey(p.i, m)); }
  }
  return [...k];
}

export class Effects {
  private voices: Voice[] = [];
  private last = new Map<string, { t: number; v: number }>();
  private slots: { id: number; seen: number; body: BiquadFilterNode; bg: GainNode; wg: GainNode; bs: AudioBufferSourceNode; ws: AudioBufferSourceNode; pan: StereoPannerNode; live: boolean; off: number }[] = [];
  private motor?: { s: AudioBufferSourceNode; g: GainNode };
  private lastRoll = -1;
  constructor(private ctx: BaseAudioContext, private bank: Bank, private g: Graph, private music: MusicPlayer) {}

  play(name: string, o: { gain?: number; pan?: number; pitch?: number } = {}, when = this.ctx.currentTime) {
    const d = Object.prototype.hasOwnProperty.call(SFX, name) ? SFX[name] : undefined; if (!d) return;
    const L = this.last.get(name), since = L ? when - L.t : 9; if (since >= 0 && since < (d.gap ?? 0.02)) return;
    const c = this.ctx, gain = Math.min(1.6, Math.max(0, o.gain ?? 1)); if (!(gain > 0.004)) return;
    const n = d.n ?? 1; let v = n > 1 ? Math.floor(Math.random() * n) : 0; if (L && n > 1 && v === L.v) v = (v + 1) % n; this.last.set(name, { t: when, v });
    this.voices = this.voices.filter(x => x.end > when);
    const same = this.voices.filter(x => x.name === name); if (same.length >= (d.voices ?? 3)) this.kill(same[0], when);
    if (this.voices.length >= MAX_VOICES) { const w = this.voices.reduce((a, b) => (b.prio < a.prio ? b : a)); if (w.prio > (d.prio ?? 1)) return; this.kill(w, when); }
    const out = c.createGain(); out.gain.value = d.gain * gain * (0.92 + Math.random() * 0.16) * (since < 0.07 ? 0.85 : 1);
    const pan = c.createStereoPanner(); pan.pan.value = Math.min(1, Math.max(-1, (o.pan ?? 0) * 0.75)); out.connect(pan); pan.connect(d.bus === 'reward' ? this.g.reward : this.g.mech);
    const src: AudioScheduledSourceNode[] = []; let end = when + 0.1;
    if (d.render) {
      const e = this.bank.need(`s:${name}:${v}`);
      if (e) {
        const s = c.createBufferSource(); s.buffer = e.buf; let rate = (o.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * (d.pv ?? 0));
        if (d.tune !== undefined) { const ch = this.music.chordAt(when); let best = 99; for (const p of ch.pcs) { const x = ((p - d.tune) % 12 + 18) % 12 - 6; if (Math.abs(x) < Math.abs(best)) best = x; } rate *= Math.pow(2, best / 12); }
        s.playbackRate.value = Math.min(4, Math.max(0.2, rate));
        // a light touch is also a duller one
        if (gain < 0.75 && d.bus !== 'reward') { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = 900 + 9000 * gain; s.connect(f); f.connect(out); } else s.connect(out);
        s.start(when); src.push(s); end = when + e.buf.duration / s.playbackRate.value;
      }
    }
    if (d.phrase) {
      const semis = o.pitch && o.pitch > 0 ? Math.round(12 * Math.log2(o.pitch)) : 0;
      for (const p of d.phrase) {
        const t = when + p.t; end = Math.max(end, t + p.d + 1);
        if (p.drum) { this.music.drum(out, p.i, t, p.v, p.pan); continue; }
        const pcs = this.music.chordAt(t + 0.04).pcs.slice(0, 4), tones: number[] = []; for (let m = p.base; tones.length < 16 && m < 110; m++) if (pcs.includes(m % 12)) tones.push(m);
        const midi = [p.k].flat().map(k => (tones[k] ?? tones[tones.length - 1]) + semis);
        for (const m of midi) if (!this.bank.has(noteKey(p.i, m))) { if (p.i === 'chime' || p.i === 'celesta') this.bank.need(noteKey(p.i, m)); else this.bank.want([noteKey(p.i, m)], true); }
        let to: AudioNode = out; if (p.pan) { const q = c.createStereoPanner(); q.pan.value = p.pan; q.connect(out); to = q; }
        playNote(c, this.bank, to, p.i, midi, t, p.d, 1, p.v, undefined, src);
      }
    }
    if (d.duck) this.g.duck(d.duck[0], d.duck[1], when);
    this.voices.push({ name, g: out, src, end, prio: d.prio ?? 1, t: when });
  }
  private kill(v: Voice, t: number) { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.006); for (const s of v.src) try { s.stop(t + 0.05); } catch { /* not started */ } this.voices.splice(this.voices.indexOf(v), 1); }

  private slot(id: number) {
    let s = this.slots.find(x => x.id === id); if (s) return s;
    s = this.slots.find(x => !x.live); if (s) { s.id = id; s.live = true; return s; }
    if (this.slots.length >= 8) return undefined;
    const c = this.ctx, W = this.bank.need('l:wood'), R = this.bank.need('l:wire'); if (!W || !R) return undefined;
    const mk = (e: typeof W, to: AudioNode) => { const b = c.createBufferSource(); b.buffer = e.buf; b.loop = true; b.connect(to); b.start(c.currentTime, Math.random() * 3.5); return b; };
    const pan = c.createStereoPanner(), bg = c.createGain(), wg = c.createGain(), body = c.createBiquadFilter(); body.type = 'lowpass'; body.Q.value = 0.6; bg.gain.value = wg.gain.value = 0;
    body.connect(bg); bg.connect(pan); wg.connect(pan); pan.connect(this.g.roll);
    s = { id, seen: 0, body, bg, wg, bs: mk(W, body), ws: mk(R, wg), pan, live: true, off: 0 }; this.slots.push(s); return s;
  }
  rolling(balls: RollingBall[], now = this.ctx.currentTime) {
    if (now - this.lastRoll < 0.03 && now >= this.lastRoll) return; this.lastRoll = now;
    const set = (p: AudioParam, v: number, tc = 0.045) => p.setTargetAtTime(v, now, tc);
    for (const b of balls) {
      const s = this.slot(b.id); if (!s) continue; s.seen = now;
      const v = Math.min(1.4, Math.max(0, (b.speed || 0) / 2600)), a = v < 0.008 ? 0 : Math.pow(v, 1.15), wire = b.surface === 'wire', pl = b.surface === 'plastic', air = b.surface === 'air';
      set(s.bg.gain, air ? 0 : wire ? a * 0.08 : a * (pl ? 0.26 : 0.3), air ? 0.015 : 0.045); set(s.wg.gain, wire ? a * 0.17 : 0, wire ? 0.03 : 0.05);
      set(s.body.frequency, (pl ? 420 : 190) + (pl ? 2300 : 1900) * v); set(s.bs.playbackRate, (pl ? 0.95 : 0.62) + 0.62 * v); set(s.ws.playbackRate, 0.7 + 0.5 * v); set(s.pan.pan, Math.min(1, Math.max(-1, b.pan || 0)) * 0.7);
    }
    for (const s of this.slots) if (s.live && s.seen !== now) { set(s.bg.gain, 0, 0.03); set(s.wg.gain, 0, 0.03); s.live = false; }
  }
  discs(rpm: number) {
    const x = Math.min(1.5, Math.abs(rpm || 0) / 120), t = this.ctx.currentTime;
    if (!this.motor) { if (x === 0) return; const e = this.bank.need('l:motor'); if (!e) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = e.buf; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.g.roll); s.start(); this.motor = { s, g }; }
    this.motor.g.gain.setTargetAtTime(x > 0.01 ? 0.035 + 0.06 * Math.min(1, x) : 0, t, 0.25); this.motor.s.playbackRate.setTargetAtTime(0.45 + 0.75 * x, t, 0.35);
  }
}
