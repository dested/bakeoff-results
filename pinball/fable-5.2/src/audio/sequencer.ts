// Plays compiled tracks with a long lookahead on the audio clock.
import type { Bank, Entry } from './bank';
import { clamp } from './dsp';
import type { Mixer } from './mixer';
import { stepLen, swing, type CPart, type CTrack, type Ev } from './score';
import { INSTRUMENTS } from './instruments';
import type { MusicSpec } from './spec';

export const LOOKAHEAD = 0.8;
const GRID = 3;
/** Notes are rendered every third semitone and bent the rest of the way. */
export function noteKey(inst: string, midi: number, v = 0): [key: string, rate: number] {
  const ins = INSTRUMENTS[inst]; if ((ins.fam === 'drum' && inst !== 'timpani') || (ins.fam === 'fx' && inst !== 'sonar')) return [`note:${inst}:60:${v % (ins.vars ?? 1)}`, 1];
  const g = Math.round(midi / GRID) * GRID; return [`note:${inst}:${g}:0`, 2 ** ((midi - g) / 12)];
}
const keyCache = new WeakMap<CTrack, string[]>();
export function trackKeys(t: CTrack): string[] {
  let r = keyCache.get(t); if (r) return r; const s = new Set<string>();
  for (const p of t.parts) { const n = p.ins.vars ?? 1, seen = new Set<number>(); for (const b of p.bars) for (const e of b) for (const m of e.notes) seen.add(m); for (const m of seen) for (let v = 0; v < n; v++) s.add(noteKey(p.inst, m, v)[0]); }
  r = [...s]; keyCache.set(t, r); return r;
}

interface Strip { p: CPart; in: GainNode; layer: GainNode; filt: BiquadFilterNode | null; on: boolean; last: { g: GainNode; end: number; src: AudioBufferSourceNode } | null; lastMidi: number; nodes: AudioNode[] }
interface Item { t: number; pi: number; e: Ev }

class Deck {
  readonly strips: Strip[]; private bars: Item[][]; private bar: number; private i = 0; private out: GainNode[]; stopped = Infinity; private live = new Set<AudioBufferSourceNode>(); private openHat: { g: GainNode; end: number } | null = null; private iv = -1;
  constructor(private ctx: BaseAudioContext, private mx: Mixer, private bank: Bank, readonly t: CTrack, public t0: number, startBar: number, trim: number, inten: number, private first = startBar) {
    const vol = t.gain * trim, g = () => { const x = ctx.createGain(); x.gain.value = vol; return x; };
    const ducked = g(), dry = g(), rv = g(), ec = g(); ducked.connect(mx.pumped); dry.connect(mx.dry); rv.connect(mx.reverbIn); ec.connect(mx.echoIn); this.out = [ducked, dry, rv, ec];
    this.strips = t.parts.map((p) => {
      const inp = ctx.createGain(), layer = ctx.createGain(), nodes: AudioNode[] = [inp, layer]; inp.gain.value = p.gain; let head: AudioNode = inp, filt: BiquadFilterNode | null = null;
      if (p.drive > 0) { const a = ctx.createGain(), w = ctx.createWaveShaper(), c = new Float32Array(1025), k = 1 + p.drive * 14; a.gain.value = 1; for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 1; c[i] = (Math.tanh(x * k) / Math.tanh(k * 0.35)) * 0.35; } w.curve = c; w.oversample = '2x'; head.connect(a).connect(w); head = w; nodes.push(a, w); }
      if (p.filter) { filt = ctx.createBiquadFilter(); filt.type = p.filter.type as BiquadFilterType; filt.frequency.value = p.filter.freq; filt.Q.value = p.filter.type === 'bandpass' ? p.filter.q : 20 * Math.log10(Math.max(0.1, p.filter.q)); head.connect(filt); head = filt; nodes.push(filt);
        if (p.filter.lfo > 0) { const o = ctx.createOscillator(), d = ctx.createGain(); o.frequency.value = 1 / (p.filter.lfo * t.spb * t.s16); d.gain.value = p.filter.depth * 600; o.connect(d).connect(filt.detune); o.start(); nodes.push(o, d); } }
      head.connect(layer); let post: AudioNode = layer; if (p.pan) { const s = ctx.createStereoPanner(); s.pan.value = p.pan; layer.connect(s); post = s; nodes.push(s); }
      const send = (to: AudioNode, v: number) => { if (v <= 0.001) return; const s = ctx.createGain(); s.gain.value = v; post.connect(s).connect(to); nodes.push(s); };
      send(ducked, p.duck); send(dry, 1 - p.duck); send(rv, p.reverb * 0.8); send(ec, p.echo * 0.7);
      const on = this.wantOn(p, inten, false); layer.gain.value = on ? 1 : 0; return { p, in: inp, layer, filt, on, last: null, lastMidi: -1, nodes };
    });
    this.bars = Array.from({ length: t.bars }, (_, b) => t.parts.flatMap((p, pi) => p.bars[b].map((e) => ({ t: swing(e.t, t.swing, t.swingOn), pi, e }))).sort((a, b2) => a.t - b2.t));
    this.bar = startBar; this.intensity(inten, true);
  }
  private wantOn(p: CPart, v: number, was: boolean) { const h = was ? 0.03 : 0; return v + 1e-6 >= p.at - h && v < p.until + h; }
  private get barLen() { return this.t.spb * this.t.s16; }
  /** time of bar b, counted from the deck's first bar and never wrapping */
  private barTime(b: number) { return this.t0 + (b - this.first) * this.barLen; }
  beatAfter(t: number) { const b = this.t.s16 * 4; return this.t0 + Math.max(0, Math.ceil((t - this.t0) / b - 1e-6)) * b; }
  grid(t: number, unit: number) { const u = this.t.s16 * unit; return this.t0 + Math.max(0, Math.ceil((t - this.t0) / u - 1e-6)) * u; }
  sectionStart(now: number) { const b = (this.first + Math.max(0, Math.floor((now - this.t0) / this.barLen))) % this.t.bars; let s = 0; for (const x of this.t.sections) if (x <= b) s = x; return s; }
  intensity(v: number, force = false) {
    if (!force && Math.abs(v - this.iv) < 0.004) return; this.iv = v; const now = this.ctx.currentTime, at = Math.max(now, this.t0, force ? 0 : this.beatAfter(now));
    for (const s of this.strips) {
      const on = this.wantOn(s.p, v, s.on); if (on !== s.on) { s.on = on; s.layer.gain.setTargetAtTime(on ? 1 : 0, on ? Math.max(now, at - 0.02) : at, on ? 0.03 : this.t.s16 * 2); }
      const f = s.p.filter; if (f && s.filt && f.to !== f.freq) s.filt.frequency.setTargetAtTime(f.freq * (f.to / f.freq) ** v, now, force ? 0.001 : 0.25);
    }
  }
  schedule(now: number, until: number) {
    if (this.stopped < Infinity) until = Math.min(until, this.stopped);
    for (let guard = 0; guard < 4000; guard++) {
      const items = this.bars[this.bar % this.t.bars], base = this.barTime(this.bar);
      if (this.i >= items.length) { if (base + this.barLen > until) return; this.bar++; this.i = 0; continue; }
      const it = items[this.i], t = base + it.t * this.t.s16; if (t > until) return; this.i++;
      if (t < now - 0.03) continue; // the page stalled: skip rather than bunch up
      const s = this.strips[it.pi]; if (s.on) this.note(s, it.e, Math.max(t, now + 0.002));
    }
  }
  private note(s: Strip, e: Ev, t: number) {
    const { p } = s, ins = p.ins, h = p.human, r = () => Math.random() * 2 - 1, isKick = p.inst.startsWith('kick');
    if (isKick) this.mx.kick(t, this.t.pump * Math.min(1, e.v), this.t.s16 * 4);
    else t = Math.max(this.ctx.currentTime, t + r() * h * 0.006);
    if (p.inst.startsWith('hat') && this.openHat && this.openHat.end > t) { this.openHat.g.gain.setTargetAtTime(0, t, 0.012); this.openHat = null; }
    const v = e.v * (1 + r() * h * 0.22), n = e.notes.length, vg = (v * v * 0.5 + v * 0.5) / (n > 1 ? n ** 0.55 : 1), dur = e.d * this.t.s16 * p.gate, strum = n > 2 && p.inst.startsWith('guitar') ? 0.011 : 0;
    if (ins.mono && s.last && s.last.end > t) { s.last.g.gain.cancelScheduledValues(t); s.last.g.gain.setTargetAtTime(0, t, 0.006); try { s.last.src.stop(t + 0.06); } catch { /* already stopped */ } }
    e.notes.forEach((m, k) => {
      const [key, rate] = noteKey(p.inst, m, Math.floor(Math.random() * 8)), en = this.bank.get(key); if (!en) return;
      const c = this.ctx, src = c.createBufferSource(), g = c.createGain(), t1 = t + k * strum; src.buffer = en.buf;
      const rt = rate * (ins.fam === 'drum' ? 1 + r() * h * 0.02 : 1);
      if (e.slide && s.lastMidi > 0 && n === 1) { src.playbackRate.setValueAtTime(rt * 2 ** (clamp(s.lastMidi - m, -24, 24) / 12), t1); src.playbackRate.exponentialRampToValueAtTime(rt, t1 + Math.min(0.09, dur * 0.5)); } else src.playbackRate.value = rt;
      g.gain.value = vg; src.connect(g).connect(s.in); src.start(t1);
      let end = t1 + en.buf.duration / rt;
      if (en.loop) { src.loop = true; src.loopStart = en.loop[0]; src.loopEnd = en.loop[1]; end = Infinity; }
      if (!ins.ring) { const off = t1 + Math.max(0.02, dur), rel = ins.rel ?? 0.1; if (off < end) { g.gain.setTargetAtTime(0, off, rel / 2.5); end = off + rel * 2.4; } }
      if (end < Infinity) src.stop(end + 0.01); this.live.add(src); src.onended = () => { this.live.delete(src); g.disconnect(); };
      if (ins.mono) s.last = { g, end, src }; if (p.inst === 'hatOpen') this.openHat = { g, end }; s.lastMidi = m;
    });
  }
  stop(at: number, tau: number) {
    if (this.stopped < Infinity) return; this.stopped = at; for (const o of this.out) { o.gain.cancelScheduledValues(at); o.gain.setTargetAtTime(0, at, tau); }
    const end = at + tau * 6 + 0.1; for (const s of this.live) try { s.stop(end); } catch { /* done */ }
    for (const s of this.strips) for (const n of s.nodes) if (n instanceof OscillatorNode) n.stop(end);
    setTimeout(() => { for (const s of this.strips) for (const n of s.nodes) n.disconnect(); for (const o of this.out) o.disconnect(); }, Math.max(0, (end - this.ctx.currentTime) * 1000 + 1500));
  }
}

export class Sequencer {
  tracks: Record<string, CTrack> = {}; private deck: Deck | null = null; private old: Deck[] = []; private want: string | null = null; private since = 0; private trims = new Map<string, number>(); private resume: Record<string, number> = {}; private inten = 0; private trackKeys = new Map<string, string[]>(); private spec: MusicSpec | null = null;
  constructor(private ctx: BaseAudioContext, private mx: Mixer, private bank: Bank) {}
  load(tracks: Record<string, CTrack>, spec: MusicSpec, order = ['attract', 'main', 'multiball', 'mode']) {
    this.stop(0.5); this.tracks = tracks; this.trims.clear(); this.resume = {}; this.trackKeys.clear(); this.spec = spec;
    const names = Object.keys(tracks).sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99);
    names.forEach((n, i) => { const k = trackKeys(tracks[n]); this.trackKeys.set(n, k); this.bank.want(k, i < 2 ? 1 : 2); });
  }
  keys() { return [...this.trackKeys.values()].flat(); }
  resolve(name?: string) { const k = name ?? 'main'; if (this.tracks[k]) return k; const f = Object.keys(this.tracks).find((x) => x.toLowerCase() === k.toLowerCase()); return f ?? (this.tracks.main ? 'main' : Object.keys(this.tracks)[0] ?? null); }
  current() { return this.want; }
  get playing() { return this.deck; }
  /** The track whose key the feedback sounds should use. */
  get keyTrack(): CTrack | null { return this.deck?.t ?? this.tracks[this.want ?? 'main'] ?? Object.values(this.tracks)[0] ?? null; }
  play(name?: string) { const n = this.resolve(name); if (!n) return; if (this.want === n) return; this.want = n; this.since = this.ctx.currentTime; this.bank.want(this.trackKeys.get(n) ?? [], 0); this.tick(); }
  stop(fade = 0.4) { this.want = null; if (this.deck) { const t = this.ctx.currentTime; this.resume[this.deck.t.name] = this.deck.sectionStart(t); this.deck.stop(t, Math.max(0.02, fade / 3)); this.old.push(this.deck); this.deck = null; } this.mx.resetKick(); }
  intensity(v: number) { if (!Number.isFinite(v)) return; this.inten = clamp(v, 0, 1); }
  /** Level a whole track from what its notes add up to, so any composition lands at about the same loudness. */
  private trim(t: CTrack) {
    let tr = this.trims.get(t.name); if (tr) return tr; let e = 0; const secs = t.bars * t.spb * t.s16;
    for (const p of t.parts) { if (p.until <= 1) continue; const cut = p.filter && p.filter.type === 'lowpass' ? clamp((p.filter.to / 1500) ** 0.5, 0.35, 1) : 1; for (const b of p.bars) for (const ev of b) { const n = ev.notes.length; for (const m of ev.notes) { const en: Entry | undefined = this.bank.get(noteKey(p.inst, m)[0]); if (!en) continue; const d = ev.d * t.s16 * p.gate, len = p.ins.ring ? Math.min(0.5, en.buf.duration * 0.3) : en.loop ? d : Math.min(d + 0.1, 0.45); const a = p.gain * ev.v * (n > 1 ? n ** -0.55 : 1) * cut; e += en.energy * a * a * Math.max(len, 0.06); } } }
    const rms = Math.sqrt(e / secs); tr = rms > 0 ? clamp(0.23 / rms, 0.3, 2.5) : 1; this.trims.set(t.name, tr); return tr;
  }
  tick() {
    const now = this.ctx.currentTime;
    if (this.want && this.deck?.t.name !== this.want) {
      const keys = this.trackKeys.get(this.want) ?? [], t = this.tracks[this.want];
      if (t && (this.bank.ready(keys) || now - this.since > 6)) {
        const old = this.deck, at = old ? Math.max(now + 0.03, old.beatAfter(now + 0.05)) : now + 0.08, startBar = this.resume[t.name] ?? 0;
        if (old) { this.resume[old.t.name] = old.sectionStart(now); old.stop(at, 0.05); this.old.push(old); this.mx.resetKick(); this.hit(at); }
        const e = this.spec?.echo, s16 = t.s16; this.mx.setEcho(stepLen(e?.time, 3) * s16, typeof e?.feedback === 'number' ? e.feedback : 0.4);
        this.deck = new Deck(this.ctx, this.mx, this.bank, t, at, startBar, this.trim(t), this.inten);
      }
    }
    for (const d of this.old) d.schedule(now, now + LOOKAHEAD); this.old = this.old.filter((d) => d.stopped > now - 0.2);
    if (this.deck) { this.deck.intensity(this.inten); this.deck.schedule(now, now + LOOKAHEAD); }
  }
  /** A crash to cover the join between two tracks. */
  private hit(t: number) { const e = this.bank.get('note:crash:60:0'); if (!e) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), w = this.ctx.createGain(); s.buffer = e.buf; g.gain.value = 0.42; w.gain.value = 0.25; s.connect(g).connect(this.mx.dry); g.connect(w).connect(this.mx.reverbIn); s.start(t); s.onended = () => { g.disconnect(); w.disconnect(); }; }
}
