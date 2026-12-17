/** Look-ahead sequencer. Every state runs on its own "deck" of track channels, so switching is a musical cross-fade. */
import type { Bank } from './bank';
import { DRUMS } from './drums';
import { SR, rng } from './dsp';
import type { Graph } from './graph';
import { INSTRUMENTS } from './instruments';
import { compile, type Chord, type CState, type Ev, type Score } from './score';
import type { MusicDef, MusicState } from './types';
import { DEFAULT_MUSIC } from './fallback';

const ZONE = 3;
const zone = (m: number) => Math.round(m / ZONE) * ZONE;
export const noteKey = (inst: string, midi: number) => `n:${inst}:${zone(midi)}`;

interface Channel { input: AudioNode; fade: GainNode; lfo?: OscillatorNode; last?: number; on: boolean; onBar: number }
interface Deck { st: CState; si: number; t0: number; ei: number; spb: number; ch: (Channel | undefined)[]; level: number; done?: boolean }
export interface NoteLog { t: number; dur: number; state: string; section: string; bar: number; beat: number; track: string; inst: string; midi: number[]; drum?: string; vel: number }

/** One note on any output; also used by the reward phrases */
export function playNote(ctx: BaseAudioContext, bank: Bank, out: AudioNode, inst: string, midi: number[], t: number, dur: number, gain: number, vel: number, from?: number, sources?: AudioScheduledSourceNode[]) {
  const info = INSTRUMENTS[inst]; if (!info) return;
  const g = ctx.createGain(), rel = info.rel, end = t + dur, stop = end + rel * 2.2 + 0.02;
  let n = 0;
  for (const m of midi) {
    const z = zone(m), e = bank.get(`n:${inst}:${z}`); if (!e) continue;
    const s = ctx.createBufferSource(); s.buffer = e.buf;
    const rate = (440 * Math.pow(2, (m - 69) / 12)) / (e.freq ?? 440 * Math.pow(2, (z - 69) / 12));
    if (from !== undefined && midi.length === 1 && Math.abs(from - m) < 25) { s.playbackRate.setValueAtTime(rate * Math.pow(2, (from - m) / 12), t); s.playbackRate.exponentialRampToValueAtTime(rate, t + Math.min(dur * 0.6, info.glide ?? 0.05)); }
    else s.playbackRate.value = rate;
    if (e.loop) { s.loop = true; s.loopStart = e.loop[0]; s.loopEnd = e.loop[1]; }
    s.connect(g); s.start(t); s.stop(stop); sources?.push(s); n++;
  }
  if (!n) return;
  const a = gain * Math.pow(vel, 1.25) * (midi.length > 1 ? 1.25 / Math.sqrt(midi.length) : 1);
  g.gain.setValueAtTime(a, t);
  g.gain.setTargetAtTime(0, end, rel / 3.2);
  if (vel < 0.72) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = 900 + 9000 * vel * vel; g.connect(f); f.connect(out); } else g.connect(out);
  return g;
}

export class MusicPlayer {
  score: Score;
  private deck?: Deck;
  private pend?: { state: MusicState; at: number };
  private state: MusicState = 'attract';
  private chords: { t: number; c: Chord }[] = [];
  private r = rng(7);
  private dr = new Map<string, number>();
  private hats?: { g: GainNode; t: number };
  private resume = new Map<string, number>();
  private waitFrom = -1;
  intensity = 0.5;
  log?: NoteLog[];
  /** play only these tracks (testing the mix) */
  only?: string[];
  /** notes skipped because their sample was not rendered yet (diagnostics) */
  missed = 0;

  constructor(private ctx: BaseAudioContext, private bank: Bank, private g: Graph, def?: MusicDef) { this.score = this.load(def); }

  private load(def?: MusicDef) {
    let s: Score | undefined;
    try { if (def && typeof def === 'object') { s = compile(def); if (s.warnings.length) console.warn('[music] ' + s.warnings.join('\n[music] ')); if (!Object.keys(s.states).length) s = undefined; } } catch (e) { console.warn('[music] unusable, playing the default tune', e); }
    return s ?? compile(DEFAULT_MUSIC);
  }
  private keysOf(st?: CState, sections = 99): string[] {
    const k = new Set<string>();
    for (const s of st?.sections.slice(0, sections) ?? []) for (const e of s.events) { if (e.drum) for (let v = 0; v < (DRUMS[e.drum]?.variants ?? 1); v++) k.add(`d:${e.drum}:${v}`); else for (const m of e.midi) k.add(noteKey(this.score.tracks[e.tr].inst, m)); }
    return [...k];
  }
  allKeys(): Set<string> { const k = new Set<string>(); for (const s of Object.values(this.score.states)) for (const x of this.keysOf(s)) k.add(x); return k; }
  private preload() {
    const st = this.score.states, cur = this.state === 'off' ? undefined : st[this.state];
    this.bank.want([...this.keysOf(cur, 1), ...this.keysOf(cur), ...this.keysOf(st.plunge), ...this.keysOf(st.play), ...this.keysOf(st.multiball), ...this.keysOf(st.gameover), ...this.keysOf(st.attract)], true);
  }
  setDef(def?: MusicDef) {
    this.score = this.load(def); this.resume.clear();
    const now = this.ctx.currentTime; if (this.deck) this.drop(this.deck, now + 0.02, 0.12); this.deck = undefined; this.chords = []; this.waitFrom = -1;
    this.preload();
    if (this.state !== 'off') this.pend = { state: this.state, at: -1 };
  }
  setState(s: MusicState, when = this.ctx.currentTime) {
    if (s !== 'off' && !this.score.states[s]) return;
    if (s === this.state && (this.deck || this.pend)) return;
    this.state = s;
    this.pend = { state: s, at: this.boundary(s, when) };
    if (s !== 'off') this.bank.want([...this.keysOf(this.score.states[s], 1), ...this.keysOf(this.score.states[s])], true);
  }
  /** next musical moment for a switch; -1 = as soon as the samples are there */
  private boundary(s: MusicState, now: number) {
    const d = this.deck; if (!d) return -1;
    const enter = s === 'off' ? 'beat' : this.score.states[s]!.enter, q = enter === 'bar' ? this.score.beats : enter === 'half' ? Math.max(1, this.score.beats / 2) : 1;
    // t0 may already belong to the next, pre-scheduled section: the grid is the same
    const b = (now + 0.06 - d.t0) / d.spb;
    return d.t0 + Math.ceil(b / q) * q * d.spb;
  }
  private open(s: MusicState, t: number): Deck {
    const st = this.score.states[s]!, deck: Deck = { st, si: s === 'play' ? this.resume.get(s) ?? 0 : 0, t0: t, ei: 0, spb: 60 / st.bpm, ch: [], level: this.levelOf(st) };
    if (deck.si >= st.sections.length) deck.si = Math.max(0, st.loopFrom);
    this.resume.delete(s);
    try { this.g.echoTime.setValueAtTime(Math.min(1.9, deck.spb * 0.75), t); } catch { /* past */ }
    this.enterSection(deck);
    return deck;
  }
  private enterSection(d: Deck) { const s = d.st.sections[d.si]; for (const c of s.chords) this.chords.push({ t: d.t0 + c.t * d.spb, c: c.c }); if (this.chords.length > 400) this.chords.splice(0, 200); }

  private levels = new WeakMap<CState, number>();
  /** Evens out the loudness of differently arranged tunes, from the (pre-levelled) note list */
  private levelOf(st: CState) {
    let l = this.levels.get(st);
    if (l === undefined) {
      let e = 0, sec = 0; const spb = 60 / st.bpm;
      for (const s of st.sections) {
        sec += s.beats * spb;
        for (const v of s.events) { const T = this.score.tracks[v.tr], g = T.def.gain ?? 0.7, a = g * Math.pow(v.vel, 1.25), info = INSTRUMENTS[T.inst]; e += v.drum ? a * a * (DRUMS[v.drum]?.level ?? 0.5) ** 2 * 0.02 : a * a * 0.0125 * Math.min(v.dur * spb, info?.hold ? 99 : 0.6); }
      }
      const want = { attract: 0.057, plunge: 0.064, play: 0.075, multiball: 0.083, gameover: 0.057, off: 0.07 }[st.name] ?? 0.08;
      l = Math.min(3, Math.max(0.25, want / Math.sqrt(e / Math.max(1, sec) + 1e-7))) * st.gain; this.levels.set(st, l);
    }
    return l;
  }

  private channel(d: Deck, ti: number): Channel {
    const have = d.ch[ti]; if (have) return have;
    const c = this.ctx, T = this.score.tracks[ti], def = T.def, info = INSTRUMENTS[T.inst], num = (x: unknown, y: number, lo = 0, hi = 2) => (typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : y);
    const fade = c.createGain(); fade.gain.value = num(def.gain, 0.7) * d.level;
    const pan = c.createStereoPanner(); pan.pan.value = num(def.pan, 0, -1, 1);
    const input = c.createGain(); let at: AudioNode = input, lfo: OscillatorNode | undefined;
    const eq = (type: BiquadFilterType, f: number) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = 0.5; at.connect(b); at = b; };
    if (def.highpass) eq('highpass', num(def.highpass, 100, 20, 8000));
    if (def.lowpass) eq('lowpass', num(def.lowpass, 8000, 100, 18000));
    const tr = num(def.tremolo, info?.tremolo ?? 0, 0, 1);
    if (tr > 0) { const tg = c.createGain(), dep = c.createGain(); lfo = c.createOscillator(); tg.gain.value = 1 - tr / 2; dep.gain.value = tr / 2; lfo.frequency.value = Math.max(4.5, Math.min(9, (d.st.bpm / 60) * 3)); lfo.connect(dep); dep.connect(tg.gain); lfo.start(); at.connect(tg); at = tg; }
    at.connect(fade); fade.connect(pan); pan.connect(this.g.music);
    const send = (v: number, to: AudioNode) => { if (v > 0.001) { const s = c.createGain(); s.gain.value = v; pan.connect(s); s.connect(to); } };
    send(num(def.reverb, T.drums ? 0.12 : info?.reverb ?? 0.2, 0, 1.5), this.g.hallSend); send(num(def.spring, info?.spring ?? 0, 0, 1.5), this.g.spring); send(num(def.echo, 0, 0, 1.5), this.g.echo);
    return (d.ch[ti] = { input, fade, lfo, on: false, onBar: -1 });
  }
  private drop(d: Deck, at: number, tail: number) {
    d.done = true;
    for (const c of d.ch) if (c) { c.fade.gain.setTargetAtTime(0, at, tail / 3); c.lfo?.stop(at + tail * 3); }
    if (!('startRendering' in this.ctx)) setTimeout(() => d.ch.forEach(c => c?.fade.disconnect()), Math.max(0, (at - this.ctx.currentTime) * 1000) + tail * 3000 + 200);
  }
  chordAt(t: number): Chord { let c: Chord | undefined; for (const x of this.chords) { if (x.t <= t + 0.03) c = x.c; } return c ?? this.score.home; }

  /** schedule everything up to `until` */
  tick(until: number) {
    const now = this.ctx.currentTime;
    for (let guard = 0; guard < 4000; guard++) {
      const p = this.pend;
      if (p && p.at < 0) {
        const st = p.state === 'off' ? undefined : this.score.states[p.state];
        if (st) { // first start: wait briefly for the samples of the first section
          if (this.waitFrom < 0) this.waitFrom = performance.now();
          if (this.keysOf(st, 1).some(k => !this.bank.has(k)) && performance.now() - this.waitFrom < 4000) return;
        }
        p.at = Math.max(now + 0.06, 0.06);
      }
      if (p && p.at <= until) {
        // finish the old deck up to the switch, then hand over
        if (this.deck) { this.run(this.deck, p.at); if (this.deck.st.name === 'play') this.resume.set('play', p.state === 'multiball' ? (this.deck.si + 1) % this.deck.st.sections.length : 0); this.drop(this.deck, p.at, 0.3); }
        this.chords = this.chords.filter(c => c.t < p.at);
        this.deck = p.state === 'off' ? undefined : this.open(p.state, Math.max(p.at, now + 0.01)); this.pend = undefined;
      }
      if (!this.deck || !this.run(this.deck, until)) return;
    }
  }
  /** returns true when a section boundary was crossed and there is more to do */
  private run(d: Deck, until: number): boolean {
    if (d.done) return false;
    for (;;) {
      const s = d.st.sections[d.si];
      while (d.ei < s.events.length) { const e = s.events[d.ei], t = d.t0 + e.t * d.spb; if (t >= until) return false; d.ei++; this.event(d, s.name, e, t); }
      const end = d.t0 + s.beats * d.spb;
      if (end >= until) return false;
      let n = d.si + 1; if (n >= d.st.sections.length) { if (d.st.loopFrom < 0) { d.done = true; return false; } n = d.st.loopFrom; }
      d.si = n; d.t0 = end; d.ei = 0; this.enterSection(d);
    }
  }
  private event(d: Deck, section: string, e: Ev, t: number) {
    const T = this.score.tracks[e.tr], def = T.def, now = this.ctx.currentTime;
    if (t < now - 0.02) return; // the main thread was blocked: skip rather than pile up
    const c = this.channel(d, e.tr);
    if (c.onBar !== e.bar) { c.onBar = e.bar; const x = d.st.name === 'play' ? this.intensity : d.st.name === 'multiball' ? 1 : 0.5; c.on = d.st.name !== 'play' || (x >= (def.minIntensity ?? 0) - (c.on ? 0.07 : 0) - 1e-6 && x <= (def.maxIntensity ?? 1) + 1e-6); }
    if (!c.on || (this.only && !this.only.includes(T.name))) return;
    this.log?.push({ t, dur: e.dur * d.spb, state: d.st.name, section, bar: e.bar + 1, beat: e.t - e.bar * this.score.beats + 1, track: T.name, inst: T.inst, midi: e.midi, drum: e.drum, vel: e.vel });
    const h = (this.r() + this.r() - 1) * 0.004, at = Math.max(now, t + (e.drum ? h * 0.5 : h) + 0.004), vel = Math.min(1.1, e.vel * (0.95 + this.r() * 0.1));
    if (e.drum) { this.drum(c.input, e.drum, at, vel); return; }
    const from = e.glide ? c.last : undefined; c.last = e.midi[e.midi.length - 1];
    if (!playNote(this.ctx, this.bank, c.input, T.inst, e.midi, at, e.dur * d.spb, 1, vel, from)) this.missed++;
  }
  drum(out: AudioNode, name: string, at: number, vel: number, pan?: number) {
    const info = DRUMS[name], n = info?.variants ?? 1, i = ((this.dr.get(name) ?? 0) + 1) % n; this.dr.set(name, i);
    const b = this.bank.get(`d:${name}:${i}`) ?? this.bank.get(`d:${name}:0`); if (!b) { this.missed++; return; }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b.buf; s.playbackRate.value = 1 + (this.r() - 0.5) * 0.02; g.gain.value = Math.pow(vel, 1.4);
    let o: AudioNode = out;
    if (vel < 0.6) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = 1500 + 14000 * vel; f.connect(out); o = f; }
    const px = pan ?? KIT_PAN[name]; if (px) { const p = this.ctx.createStereoPanner(); p.pan.value = px; p.connect(o); o = p; }
    s.connect(g); g.connect(o); s.start(at);
    if (info?.choke) { if (this.hats && this.hats.t < at) this.hats.g.gain.setTargetAtTime(0, at, 0.012); this.hats = { g, t: at }; }
  }
}
const KIT_PAN: Record<string, number> = { hat: 0.28, openHat: 0.28, pedalHat: 0.28, ride: -0.32, rideBell: -0.32, crash: 0.22, tomHigh: 0.25, tomMid: -0.05, tomLow: -0.3, tambourine: -0.35, shaker: 0.4, conga: 0.3, bongo: -0.3, cowbell: 0.2, woodblock: -0.25, triangle: 0.4, rim: 0.1 };
export { SR };
