/** Turns a MusicDef into timed events. Pure, never throws on bad input: problems end up in `warnings`. */
import { DRUMS } from './drums';
import { INSTRUMENTS } from './instruments';
import type { MusicDef, MusicState, Pattern, SectionDef, StateDef, TrackDef } from './types';

export interface Chord { name: string; root: number; pcs: number[]; bass: number }
export interface Ev { t: number; dur: number; tr: number; midi: number[]; drum?: string; vel: number; glide?: boolean; bar: number }
export interface CSection { name: string; beats: number; bars: number; events: Ev[]; chords: { t: number; c: Chord }[] }
export interface CState { name: MusicState; bpm: number; enter: string; loopFrom: number; gain: number; sections: CSection[] }
export interface CTrack { name: string; inst: string; def: TrackDef; drums: boolean }
export interface Score { title: string; beats: number; tracks: CTrack[]; states: Partial<Record<MusicState, CState>>; home: Chord; warnings: string[] }

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const SCALES: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], locrian: [0, 1, 3, 5, 6, 8, 10], harmonicMinor: [0, 2, 3, 5, 7, 8, 11], melodicMinor: [0, 2, 3, 5, 7, 9, 11], phrygianDominant: [0, 1, 4, 5, 7, 8, 10],
  majorPentatonic: [0, 2, 4, 7, 9], minorPentatonic: [0, 3, 5, 7, 10], blues: [0, 3, 5, 6, 7, 10], wholeTone: [0, 2, 4, 6, 8, 10],
};
const QUAL: Record<string, number[]> = {
  '': [0, 4, 7], maj: [0, 4, 7], M: [0, 4, 7], m: [0, 3, 7], min: [0, 3, 7], '-': [0, 3, 7], '5': [0, 7], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '69': [0, 4, 7, 9, 14], m69: [0, 3, 7, 9, 14],
  '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], M7: [0, 4, 7, 11], mmaj7: [0, 3, 7, 11], mM7: [0, 3, 7, 11], '9': [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14],
  add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], sus2: [0, 2, 7], sus4: [0, 5, 7], sus: [0, 5, 7], '7sus4': [0, 5, 7, 10], '7sus': [0, 5, 7, 10], dim: [0, 3, 6], o: [0, 3, 6], dim7: [0, 3, 6, 9], o7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10], aug: [0, 4, 8], '+': [0, 4, 8], '7#5': [0, 4, 8, 10], '7b9': [0, 4, 7, 10, 13], '7#9': [0, 4, 7, 10, 15], '7b5': [0, 4, 6, 10], m11: [0, 3, 7, 10, 17], '11': [0, 5, 7, 10, 14], '13': [0, 4, 7, 10, 21],
};
export function pitchClass(s: unknown): number | undefined {
  const m = typeof s === 'string' ? /^([A-Ga-g])([#b♯♭]?)/.exec(s.trim()) : null;
  return m ? (PC[m[1].toUpperCase()] + (m[2] === '#' || m[2] === '♯' ? 1 : m[2] ? -1 : 0) + 12) % 12 : undefined;
}
export function parseChord(s: string): Chord | undefined {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s.trim());
  if (!m) return undefined;
  const root = pitchClass(m[1])!, iv = QUAL[m[2].replace(/[()\s]/g, '')];
  if (!iv) return undefined;
  return { name: s, root, pcs: iv.map(i => (root + i) % 12), bass: m[3] ? pitchClass(m[3])! : root };
}
const shiftChord = (c: Chord, n: number): Chord => n ? { name: c.name, root: (c.root + n + 120) % 12, bass: (c.bass + n + 120) % 12, pcs: c.pcs.map(p => (p + n + 120) % 12) } : c;

interface Tok { s: string; t: number; d: number }
/** one bar of mini notation -> tokens with start and length in beats; "-" lengthens the previous one */
function barTokens(bar: string, t0: number, beats: number, out: Tok[]) {
  const toks = bar.replace(/([[\]])/g, ' $1 ').split(/\s+/).filter(Boolean);
  type N = string | N[];
  const root: N[] = [], st: N[][] = [root];
  for (const k of toks) {
    if (k === '[') { const g: N[] = []; st[st.length - 1].push(g); st.push(g); }
    else if (k === ']') { if (st.length > 1) st.pop(); }
    else st[st.length - 1].push(k);
  }
  const walk = (l: N[], a: number, len: number) => {
    const w = len / Math.max(1, l.length);
    l.forEach((x, i) => {
      if (typeof x !== 'string') walk(x, a + i * w, w);
      else if (x === '-' || x === '_') { const p = out[out.length - 1]; if (p) p.d += w; }
      else out.push({ s: x, t: a + i * w, d: w });
    });
  };
  walk(root, t0, beats);
  return toks.length;
}
const splitBars = (s: string) => s.trim().replace(/^\|+|\|+$/g, '').split('|').map(b => b.trim());
function expand(s: string): string[] {
  const out: string[] = [];
  for (const b of splitBars(s)) {
    const m = /^%(\d*)$/.exec(b);
    if (m) { const n = +(m[1] || 1), at = out.length - n; for (let i = 0; i < n; i++) out.push(out[at + i] ?? ''); }
    else out.push(b);
  }
  return out;
}

export function compile(def: MusicDef): Score {
  const warnings: string[] = [], warn = (m: string) => { if (warnings.length < 60 && !warnings.includes(m)) warnings.push(m); };
  const num = (x: unknown, d: number, lo: number, hi: number) => (typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
  const beats = num(def.beats, 4, 1, 12), swing = num(def.swing, 0, 0, 1), keyPc = pitchClass(def.key) ?? 0;
  const scaleName = SCALES[def.scale ?? ''] ? def.scale! : 'minor', scl = SCALES[scaleName];
  if (def.scale && !SCALES[def.scale]) warn(`unknown scale "${def.scale}"`);
  const warp = (t: number) => { if (!swing) return t; const b = Math.floor(t + 1e-9), f = t - b, p = 0.5 + swing / 6; return b + (f < 0.5 ? (f / 0.5) * p : p + ((f - 0.5) / 0.5) * (1 - p)); };

  const tracks: CTrack[] = [];
  for (const [name, d] of Object.entries(def.tracks ?? {})) {
    if (!d || typeof d !== 'object') continue;
    const drums = d.inst === 'drums';
    if (!drums && !INSTRUMENTS[d.inst]) warn(`track "${name}": unknown instrument "${d.inst}", using piano`);
    tracks.push({ name, inst: drums ? 'drums' : INSTRUMENTS[d.inst] ? d.inst : 'piano', def: d, drums });
  }

  const resolve = (p: Pattern | null | undefined, where: string): Pattern | undefined => {
    for (let i = 0; i < 4 && typeof p === 'string' && p.trim()[0] === '@'; i++) { const n = p.trim().slice(1); p = def.patterns?.[n]; if (p == null) warn(`${where}: pattern "@${n}" not found`); }
    return p ?? undefined;
  };
  const section = (name: string, depth = 0): SectionDef | undefined => {
    const s = def.sections?.[name];
    if (!s || typeof s !== 'object') { warn(`section "${name}" not found`); return undefined; }
    if (!s.like || depth > 6) return s;
    const b = section(s.like, depth + 1);
    return b ? { ...b, ...s, parts: { ...b.parts, ...s.parts }, dynamics: { ...b.dynamics, ...s.dynamics } } : s;
  };

  const build = (name: string, shift: number): CSection | undefined => {
    const s = section(name);
    if (!s) return undefined;
    const tr = shift + Math.round(num(s.transpose, 0, -24, 24));
    const cb = typeof s.chords === 'string' ? expand(s.chords) : [];
    const longest = () => Math.max(1, ...Object.values(s.parts ?? {}).map(p => { const q = resolve(p, name); return typeof q === 'string' ? expand(q).length : q ? Math.max(...Object.values(q).map(x => splitBars(String(x)).length)) : 1; }));
    const bars = Math.round(num(s.bars, cb.length || longest(), 1, 128)), total = bars * beats;
    const chords: CSection['chords'] = [];
    for (let b = 0; b < (cb.length ? bars : 0); b++) {
      const tk: Tok[] = []; barTokens(cb[b % cb.length], b * beats, beats, tk);
      for (const t of tk) { if (t.s === '.') continue; const c = parseChord(t.s); if (c) chords.push({ t: t.t, c: shiftChord(c, tr) }); else warn(`${name}: cannot read chord "${t.s}"`); }
    }
    if (!chords.length) chords.push({ t: 0, c: shiftChord(home, tr) });
    if (chords[0].t > 0) chords.unshift({ t: 0, c: chords[0].c });
    const chordAt = (t: number) => { let c = chords[0].c; for (const x of chords) if (x.t <= t + 1e-6) c = x.c; return c; };
    const events: Ev[] = [];
    const dyn = (track: string, t: number) => { const d = s.dynamics?.[track]; if (!Array.isArray(d) || !d.length) return 1; const u = (t / total) * (d.length - 1), i = Math.min(d.length - 1, Math.floor(u)), a = num(d[i], 1, 0, 2), b = num(d[i + 1], a, 0, 2); return a + (b - a) * (u - i); };

    const drumPart = (ti: number, part: Record<string, string>, from: number, to: number, rel: boolean) => {
      for (const [piece, raw] of Object.entries(part)) {
        if (!DRUMS[piece]) { warn(`${name}: unknown drum "${piece}"`); continue; }
        const src = resolve(String(raw), name), bs = typeof src === 'string' ? splitBars(src).map(b => b.replace(/\s+/g, '')) : [];
        for (let i = 1; i < bs.length; i++) if (bs[i] === '%') bs[i] = bs[i - 1];
        if (!bs.length) continue;
        for (let b = from; b < to; b++) {
          const st = bs[(rel ? b - from : b) % bs.length], n = st.length;
          for (let i = 0; i < n; i++) {
            const ch = st[i], v = ch === 'X' ? 1 : ch === 'x' ? 0.76 : ch === 'o' ? 0.42 : ch >= '1' && ch <= '9' ? +ch / 9 : ch === 'r' ? 0.6 : 0;
            if (!v) { if (ch !== '.' && ch !== '-') warn(`${name}: drum step "${ch}"`); continue; }
            const t = b * beats + (i * beats) / n, w = beats / n;
            for (let k = 0, m = ch === 'r' ? 3 : 1; k < m; k++) { const tt = t + (k * w) / m; events.push({ t: warp(tt), dur: w, tr: ti, midi: [], drum: piece, vel: v * (0.85 + 0.15 * k) * dyn(tracks[ti].name, tt), bar: b }); }
          }
        }
      }
    };

    const melodic = (ti: number, pat: string) => {
      const T = tracks[ti], info = INSTRUMENTS[T.inst], oct = Math.round(num(T.def.octave, info.octave, 0, 8)), gate = num(T.def.gate, 0.95, 0.05, 1.5), nv = Math.round(num(T.def.voices, 3, 1, 6)), bs = expand(pat);
      const toks: Tok[] = [];
      for (let b = 0; b < bars; b++) { const c = barTokens(bs[b % bs.length], b * beats, beats, toks); if (c > 1 && ![2, 3, 4, 5, 6, 8, 9, 10, 12, 16, 24, 32].includes(c) && !bs[b % bs.length].includes('[')) warn(`${name}.${T.name} bar ${b + 1}: ${c} steps - miscounted?`); }
      let prev: number[] = [];
      const base = 12 * (oct + 1);
      /** inversion closest to the previous chord, staying around the track's octave */
      const voicing = (c: Chord) => {
        let pcs = c.pcs; if (pcs.length > nv) pcs = nv < 4 ? [pcs[0], pcs[1], ...pcs.slice(3)].slice(0, nv) : pcs.slice(0, nv);
        let best: number[] = [], cost = 1e9;
        for (let st = base - 7; st < base + 7; st++) {
          const p = pcs.map(q => st + ((q - st) % 12 + 12) % 12).sort((a, b) => a - b);
          while (p.length < nv) p.push(p[p.length - pcs.length] + 12);
          const mid = p.reduce((a, b) => a + b, 0) / p.length;
          let k = Math.abs(mid - (base + 4)) * 0.6; if (prev.length) for (let i = 0; i < p.length; i++) k += Math.abs(p[i] - (prev[i] ?? p[i]));
          for (let i = 1; i < p.length; i++) { const d = p[i] - p[i - 1]; if (d < 3) k += d === 1 ? 5 : 2; }
          if (k < cost - 1e-6) { cost = k; best = p; }
        }
        return best;
      };
      const near = (pc: number) => base + (((pc - base) % 12) + 12) % 12;
      const pitch = (k: string, c: Chord): number[] | undefined => {
        let sh = 0, m: RegExpExecArray | null; while (k[0] === '<' || k[0] === '>') { sh += k[0] === '<' ? -12 : 12; k = k.slice(1); }
        if ((m = /^([A-G])([#b]*)(-?\d)$/.exec(k))) return [12 * (+m[3] + 1) + PC[m[1]] + [...m[2]].reduce((a, x) => a + (x === '#' ? 1 : -1), 0) + tr + sh];
        if (k === 'x' || k === 'X') { prev = voicing(c); return prev.map(p => p + sh); }
        if ((m = /^v(\d+)$/.exec(k))) { const v = voicing(c); prev = v; const i = Math.max(0, +m[1] - 1); return [v[i % v.length] + 12 * Math.floor(i / v.length) + sh]; }
        if ((m = /^r(\d*)$/.exec(k))) {
          const n = +(m[1] || 1), o = 12 * Math.floor((n - 1) / 7), d = (n - 1) % 7, r = near(n === 1 ? c.bass : c.root), rel = c.pcs.map(p => (p - c.root + 12) % 12), pick = (a: number[], f: number) => a.find(x => rel.includes(x)) ?? f;
          const sc = [2, 5, 9].map(i => { const up = scl.map(x => (x + keyPc + tr - c.root + 120) % 12); return [i, i + 1, i - 1].find(x => up.includes(x)) ?? i; });
          const iv = [0, sc[0], pick([4, 3], 7), sc[1], pick([7, 6, 8], 7), sc[2], pick([10, 11, 9], scl.includes(10) ? 10 : 11)][d];
          return [r + iv + o + sh];
        }
        if ((m = /^([#b]?)(\d{1,2})$/.exec(k))) { const n = +m[2] - 1; if (n < 0) return undefined; return [base + keyPc + tr + scl[n % scl.length] + 12 * Math.floor(n / scl.length) + (m[1] === '#' ? 1 : m[1] ? -1 : 0) + sh]; }
        return undefined;
      };
      for (const tk of toks) {
        if (tk.s === '.' || tk.s === 'z') continue;
        let k = tk.s, vel = 0.8, g = gate, rep = 1, glide = false;
        const mr = /\*(\d+)/.exec(k); if (mr) { rep = Math.min(16, Math.max(1, +mr[1])); k = k.replace(mr[0], ''); }
        if (k[0] === '~') { glide = true; k = k.slice(1); }
        for (let q; (q = k[k.length - 1]) && "!?'".includes(q); k = k.slice(0, -1)) { if (q === '!') vel = 1; else if (q === '?') vel = 0.55; else g = Math.min(g, 0.45); }
        const c = chordAt(tk.t), midi: number[] = [];
        for (const part of k.split('+')) { const p = pitch(part, c); if (p) midi.push(...p); else warn(`${name}.${T.name}: cannot read "${tk.s}"`); }
        if (!midi.length) continue;
        const [lo, hi] = info.range, notes = [...new Set(midi.map(p => { while (p < lo) p += 12; while (p > hi) p -= 12; return p; }))];
        for (let i = 0; i < rep; i++) {
          const a = tk.t + (tk.d * i) / rep, w = tk.d / rep, t = warp(a);
          if (a >= total - 1e-6) break;
          events.push({ t, dur: Math.max(0.05, (warp(Math.min(total, a + w)) - t) * g), tr: ti, midi: notes, vel: vel * (rep > 1 && i % 2 ? 0.82 : 1) * dyn(T.name, a), glide: glide && i === 0, bar: Math.floor(a / beats + 1e-6) });
        }
      }
    };

    const hasFill = s.fill && typeof s.fill === 'object' && bars > 1;
    let filled = false;
    for (const [tn, raw] of Object.entries(s.parts ?? {})) {
      const ti = tracks.findIndex(t => t.name === tn), p = resolve(raw, `${name}.${tn}`);
      if (p == null) continue;
      if (ti < 0) { warn(`${name}: no track "${tn}"`); continue; }
      if (tracks[ti].drums) {
        if (typeof p !== 'object') { warn(`${name}.${tn}: a drum part must be an object {piece: steps}`); continue; }
        const f = hasFill && !filled; drumPart(ti, p, 0, f ? bars - 1 : bars, false);
        if (f) { drumPart(ti, s.fill!, bars - 1, bars, true); filled = true; }
      } else if (typeof p === 'string') melodic(ti, p);
      else warn(`${name}.${tn}: a ${tracks[ti].inst} part must be a string`);
    }
    events.sort((a, b) => a.t - b.t);
    return { name, beats: total, bars, events, chords: chords.map(c => ({ t: warp(c.t), c: c.c })) };
  };

  const third = scl.includes(4) ? 4 : 3;
  const home: Chord = { name: 'key', root: keyPc, bass: keyPc, pcs: [keyPc, (keyPc + third) % 12, (keyPc + 7) % 12] };
  const states: Score['states'] = {};
  for (const [sn, raw] of Object.entries(def.states ?? {}) as [MusicState, string | string[] | StateDef][]) {
    if (!raw) continue;
    const d: StateDef = typeof raw === 'string' ? { form: [raw] } : Array.isArray(raw) ? { form: raw } : raw;
    const form = Array.isArray(d.form) ? d.form : typeof d.form === 'string' ? [d.form as string] : [];
    const secs: CSection[] = []; const cache = new Map<string, CSection | undefined>();
    for (const n of form) { if (!cache.has(n)) { try { cache.set(n, build(n, Math.round(num(d.transpose, 0, -24, 24)))); } catch (e) { warn(`section "${n}": ${e}`); } } const c = cache.get(n); if (c) secs.push(c); }
    if (!secs.some(s => s.events.length)) { warn(`state "${sn}" has nothing to play`); continue; }
    states[sn] = { name: sn, bpm: num(d.bpm, num(def.bpm, 120, 30, 260), 30, 260), enter: d.enter ?? (sn === 'multiball' || sn === 'gameover' ? 'beat' : sn === 'play' ? 'half' : 'bar'), loopFrom: Math.round(num(d.loopFrom, 0, -1, secs.length - 1)), gain: num(d.gain, 1, 0, 2) * num(def.gain, 1, 0, 2), sections: secs };
  }
  const fb: [MusicState, MusicState[]][] = [['play', ['multiball', 'attract', 'plunge']], ['multiball', ['play']], ['plunge', ['play']], ['attract', ['play']], ['gameover', ['attract']]];
  for (const [a, l] of fb) if (!states[a]) for (const b of l) if (states[b]) { states[a] = { ...states[b]!, name: a }; break; }
  return { title: String(def.title ?? ''), beats, tracks, states, home, warnings };
}
