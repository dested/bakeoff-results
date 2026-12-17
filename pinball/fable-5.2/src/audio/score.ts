// Turns a MusicSpec (forgiving JSON) into a flat list of timed notes. Pure; never throws.
import { findInst, INSTRUMENTS, type Inst } from './instruments';
import type { FilterSpec, MusicSpec, PartSpec, PlaySpec, TrackSpec } from './spec';
import { clamp, hash, Rng } from './dsp';

const warned = new Set<string>();
export function warn(msg: string) { if (warned.has(msg) || warned.size > 60) return; warned.add(msg); console.warn('[audio] ' + msg); }
const num = (v: unknown, d: number, lo: number, hi: number) => { const n = typeof v === 'string' ? parseFloat(v) : v; return typeof n === 'number' && Number.isFinite(n) ? clamp(n, lo, hi) : d; };

export interface Ev { t: number; d: number; notes: number[]; v: number; slide: boolean }
export interface CPart {
  inst: string; ins: Inst; bars: Ev[][];
  at: number; until: number; gain: number; pan: number; filter: Required<FilterSpec> | null; reverb: number; echo: number; gate: number; drive: number; duck: number; human: number;
}
export interface CTrack {
  name: string; tempo: number; s16: number; spb: number; bars: number; sections: number[]; swing: number; swingOn: number; pump: number; gain: number;
  parts: CPart[]; root: number; minor: boolean; scale: number[];
}

const PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const SCALES: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], locrian: [0, 1, 3, 5, 6, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11], melodic: [0, 2, 3, 5, 7, 9, 11], spanish: [0, 1, 4, 5, 7, 8, 10], blues: [0, 3, 5, 6, 7, 10], pentatonic: [0, 2, 4, 7, 9], minorpentatonic: [0, 3, 5, 7, 10], whole: [0, 2, 4, 6, 8, 10],
};
export function parseKey(k: unknown): { root: number; scale: number[]; minor: boolean } {
  const m = /^\s*([A-Ga-g])([#b♯♭]?)\s*(.*)$/.exec(String(k ?? 'A minor'));
  if (!m) { warn(`key "${String(k)}" not understood, using A minor`); return { root: 9, scale: SCALES.minor, minor: true }; }
  const root = (PC[m[1].toLowerCase()] + (/[#♯]/.test(m[2]) ? 1 : /[b♭]/.test(m[2]) ? 11 : 0)) % 12, q = m[3].toLowerCase().replace(/[^a-z]/g, '');
  let name = q === '' || q === 'maj' || q === 'ionian' ? 'major' : q === 'm' || q === 'min' || q === 'aeolian' || q === 'naturalminor' ? 'minor' : q.startsWith('harmonic') ? 'harmonic' : q.startsWith('melodic') ? 'melodic' : q.includes('phrygiandom') ? 'spanish' : q.includes('pent') ? (q.includes('min') ? 'minorpentatonic' : 'pentatonic') : q.startsWith('whole') ? 'whole' : q;
  if (!SCALES[name]) { warn(`scale "${m[3]}" unknown, using minor`); name = 'minor'; }
  const scale = SCALES[name]; return { root, scale, minor: scale.includes(3) && !scale.includes(4) };
}

const QUAL: [RegExp, number[]][] = [
  [/^(m7b5|ø7?|min7b5)/, [0, 3, 6, 10]], [/^(mmaj7|mM7)/, [0, 3, 7, 11]], [/^(madd9|m\(add9\))/i, [0, 2, 3, 7]], [/^(m11|min11)/, [0, 3, 7, 10, 17]], [/^(m9|min9|-9)/, [0, 3, 7, 10, 14]], [/^(m7|min7|-7)/, [0, 3, 7, 10]], [/^(m6|min6)/, [0, 3, 7, 9]],
  [/^(maj9|M9|Δ9)/, [0, 4, 7, 11, 14]], [/^(maj7|M7|Δ7?|maj13)/, [0, 4, 7, 11]], [/^(maj|M)/, [0, 4, 7]], [/^(dim7|°7)/, [0, 3, 6, 9]], [/^(dim|°|o)/, [0, 3, 6]], [/^(aug|\+)/, [0, 4, 8]], [/^(min|m|-)/, [0, 3, 7]],
  [/^(7sus4?|9sus4?)/, [0, 5, 7, 10]], [/^(sus2)/, [0, 2, 7]], [/^(sus4?)/, [0, 5, 7]], [/^(add9|add2)/, [0, 2, 4, 7]], [/^(6\/9|69)/, [0, 4, 7, 9, 14]], [/^6/, [0, 4, 7, 9]], [/^7#9/, [0, 4, 10, 15]], [/^7b9/, [0, 4, 10, 13]], [/^(9|11|13)/, [0, 4, 7, 10, 14]], [/^7/, [0, 4, 7, 10]], [/^5/, [0, 7]],
];
export interface Chord { root: number; iv: number[]; bass: number }
const ROMAN: Record<string, number> = { i: 0, ii: 1, iii: 2, iv: 3, v: 4, vi: 5, vii: 6 };
export function parseChord(s: string, key: { root: number; scale: number[] }): Chord | null {
  let m = /^([A-G])([#b♯♭]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(s);
  if (m) {
    const root = (PC[m[1].toLowerCase()] + (/[#♯]/.test(m[2]) ? 1 : /[b♭]/.test(m[2]) ? 11 : 0)) % 12, q = m[3];
    const iv = q === '' ? [0, 4, 7] : QUAL.find(([r]) => r.test(q))?.[1]; if (!iv) return null;
    return { root, iv, bass: m[4] ? (PC[m[4].toLowerCase()] + (m[5] === '#' ? 1 : m[5] === 'b' ? 11 : 0)) % 12 : root };
  }
  m = /^([b#]?)(vii|vi|iv|v|iii|ii|i)([^/]*)$/i.exec(s);
  if (m) {
    const d = ROMAN[m[2].toLowerCase()], sc = key.scale.length === 7 ? key.scale : SCALES.minor, root = (key.root + sc[d] + (m[1] === 'b' ? 11 : m[1] === '#' ? 1 : 0)) % 12;
    const low = m[2] === m[2].toLowerCase(), q = m[3], iv = q ? QUAL.find(([r]) => r.test(low && !/^(m|dim|ø|°|sus|aug)/.test(q) ? 'm' + q : q))?.[1] : null;
    return { root, iv: iv ?? (low ? [0, 3, 7] : [0, 4, 7]), bass: root };
  }
  return null;
}

/** Note value → length in 16ths. */
export function stepLen(s: unknown, d: number): number {
  if (s == null) return d;
  const m = /^\s*(?:(\d+)\s*\/\s*)?(\d+)\s*(\.|t|d)?\s*$/i.exec(String(s)); if (!m) { warn(`step "${String(s)}" not understood`); return d; }
  let v = m[1] ? (16 * +m[1]) / +m[2] : +m[2] > 2 ? 16 / +m[2] : +m[2] * 16; if (!(v > 0)) return d;
  if (m[3] === '.' || m[3] === 'd') v *= 1.5; else if (m[3]) v *= 2 / 3; return clamp(v, 0.25, 64);
}

/** "B2" is a note; "b2" is a flat second. */
const noteName = (s: string) => { const m = /^([A-Gac-g]|b(?=[b#]))([#b♯♭]?)(-?\d)$/.exec(s); return m ? (+m[3] + 1) * 12 + PC[m[1].toLowerCase()] + (/[#♯]/.test(m[2]) ? 1 : /[b♭]/.test(m[2]) ? -1 : 0) : null; };

interface Raw { t: number; d: number; tok: string; v: number; slide: boolean } // one hit of a pattern; tok 'x' = rhythm hit
interface Pat { len: number; ev: Raw[] }

function parseBar(src: string, step: number, ins: Inst): Pat {
  const ev: Raw[] = []; let t = 0, last: Raw | null = null; const drum = ins.fam === 'drum' && ins !== INSTRUMENTS.timpani;
  const rhythm = drum || (/[xX]/.test(src) && /^[xXo.\-_\s]+$/.test(src));
  if (rhythm) for (const ch of src.replace(/\s/g, '')) {
    if (ch === '_' && last && !drum) last.d += step;
    else if (ch !== '.' && ch !== '-' && ch !== '_' && ch !== '0') {
      const v = ch === 'X' ? 1.2 : ch === 'o' || ch === 'g' ? 0.42 : /[1-9]/.test(ch) ? +ch / 8 : 0.85; last = { t, d: step, tok: 'x', v, slide: false }; ev.push(last);
    } else if (ins.fam === 'pad' && last && ch === '.') last.d += step; else last = ins.fam === 'pad' ? last : null;
    t += step;
  }
  else for (let tok of src.match(/~?\[[^\]]*\][^\s]*|[^\s]+/g) ?? []) {
    let n = 1; const dm = /:(\d+(?:\.\d+)?)$/.exec(tok); if (dm) { n = clamp(+dm[1], 0.25, 256); tok = tok.slice(0, dm.index); }
    if (tok === '.' || tok === 'r' || tok === 'R') last = null;
    else if (/^[_-]+$/.test(tok)) { if (last) last.d += step * n; }
    else {
      let v = 0.85, slide = false; if (tok[0] === '~') { slide = true; tok = tok.slice(1); }
      const a = /[!?]+$/.exec(tok); if (a) { v = a[0][0] === '!' ? 1.15 : 0.5; tok = tok.slice(0, a.index); }
      last = { t, d: step * n, tok, v, slide }; ev.push(last);
    }
    t += step * n;
  }
  return { len: t, ev };
}

function parsePlay(p: string | string[], step: number, spb: number, ins: Inst, where: string): Pat {
  const list: string[] = []; let prev = ''; const stepsIn = (x: string) => parseBar(x, step, ins).len / step || 1;
  const add = (raw: string, bar: boolean) => { let s = raw.trim(), n = 1; const m = /\*\s*(\d+)\s*$/.exec(s); if (m) { n = clamp(+m[1], 1, 64); s = s.slice(0, m.index).trim(); } if (s === '%') { s = prev; } else if (n > 1 && !bar && stepsIn(s) * n * step <= spb + 1e-6) { s = Array(n).fill(s).join(' '); n = 1; } prev = s; for (let i = 0; i < n; i++) list.push(s); };
  const isList = Array.isArray(p), whole = isList ? p.map(String) : [String(p)];
  for (const w of whole) { const bars = w.split('|').filter((x, i, a) => x.trim() || (a.length > 1 && i > 0 && i < a.length - 1)); if (!bars.length) list.push(''); for (const b of bars) add(b, isList || bars.length > 1); }
  const out: Pat = { len: 0, ev: [] }, single = list.length === 1 && !isList;
  for (const s of list) {
    const b = parseBar(s, step, ins); let L = b.len;
    const bars = L / spb, near = Math.round(bars);
    if (single && L < spb * 0.78 && L > 0) { /* short patterns loop at their own length */ }
    else if (Math.abs(bars - near) > 1e-6 || near < 1) { const r = Math.max(1, bars - Math.floor(bars) < 0.3 && bars > 1 ? Math.floor(bars) : Math.ceil(bars)); if (bars > 0.7) warn(`${where}: "${s.slice(0, 40)}" is ${+bars.toFixed(2)} bars long; fitted to ${r}`); L = r * spb; }
    for (const e of b.ev) if (e.t < L - 1e-6) out.ev.push({ ...e, t: e.t + out.len, d: Math.min(e.d, L - e.t) });
    out.len += L;
  }
  if (out.len <= 0) out.len = spb;
  return out;
}

/** Pick the entry for a section out of "x" | [..] | { A: x, "*": y }. */
function pick<T>(v: T | Record<string, T> | undefined, sec: string): T | undefined {
  if (v == null || typeof v !== 'object' || Array.isArray(v)) return v as T | undefined;
  const r = v as Record<string, T>; return r[sec] ?? r[sec.replace(/\d+$/, '')] ?? r['*'];
}

export function compileTrack(name: string, spec: MusicSpec, tr: TrackSpec): CTrack {
  const key = parseKey(tr.key ?? spec.key), tempo = num(tr.tempo ?? spec.tempo, 120, 40, 220), beats = Math.round(num(tr.beats, 4, 2, 7)), spb = beats * 4;
  const form = (Array.isArray(tr.form) ? tr.form.map(String) : String(tr.form ?? 'A').split(/[\s,|-]+/)).filter(Boolean).slice(0, 64); if (!form.length) form.push('A');
  const secBars = form.map((s) => Math.round(num(typeof tr.bars === 'object' && tr.bars ? (pick(tr.bars, s) ?? 8) : tr.bars, 8, 1, 64)));
  const sections: number[] = []; let bars = 0; for (const n of secBars) { sections.push(bars); bars += n; }
  const root4 = 60 + key.root;

  const chordCache = new Map<string, { t: number; d: number; c: Chord }[]>();
  const chordsFor = (sec: string) => {
    let r = chordCache.get(sec); if (r) return r; r = [];
    const src = pick(tr.chords as string | string[] | Record<string, string | string[]> | undefined, sec);
    if (src) {
      const cells = (Array.isArray(src) ? src.map(String) : /\|/.test(String(src)) ? String(src).split('|') : String(src).trim().split(/\s+/)).map((x) => x.trim()).filter(Boolean);
      let t = 0, prev: string[] = [];
      for (const cell of cells) { let cs = cell.split(/\s+/); if (cell === '%') cs = prev; prev = cs; for (const c of cs) { const d = spb / cs.length, p = /^[._-]$/.test(c) ? null : parseChord(c, key); if (p) r.push({ t, d, c: p }); else if (r.length) { r[r.length - 1].d += d; if (!/^[._-]$/.test(c)) warn(`chord "${c}" not understood`); } else r.push({ t, d, c: { root: key.root, iv: key.minor ? [0, 3, 7] : [0, 4, 7], bass: key.root } }); t += d; } }
    }
    if (!r.length) r.push({ t: 0, d: spb, c: { root: key.root, iv: key.minor ? [0, 3, 7] : [0, 4, 7], bass: key.root } });
    chordCache.set(sec, r); return r;
  };
  const chordAt = (sec: string, t: number) => { const cs = chordsFor(sec), L = cs[cs.length - 1].t + cs[cs.length - 1].d, x = ((t % L) + L) % L + 1e-6; for (let i = cs.length - 1; i >= 0; i--) if (cs[i].t <= x) return cs[i].c; return cs[0].c; };
  const voice = (c: Chord, oct: number) => { const lo = 12 * (oct + 1) - 4, iv = c.iv.length > 4 ? c.iv.filter((x) => x !== 7) : c.iv; return [...new Set(iv.map((x) => { const pc = (c.root + x) % 12; return lo + ((pc - lo) % 12 + 12) % 12; }))].sort((a, b) => a - b); };
  const inScale = (d: number) => { const s = key.scale, n = s.length, z = d - 1, o = Math.floor(z / n); return s[z - o * n] + 12 * o; };
  /** Degrees as written by musicians assume seven steps; map them onto shorter scales by interval. */
  const degree = (tok: string, oct: number, ch: Chord | null): number | null => {
    const m = /^([b#]*)(-?)(\d{1,2})([',]*)$/.exec(tok); if (!m || +m[3] < 1) return null;
    let d = +m[3]; let s: number; const seven = key.scale.length === 7;
    if (ch) { const o = Math.floor((d - 1) / 7), k = (d - 1) % 7, third = ch.iv.find((x) => x === 3 || x === 4) ?? (ch.iv.includes(5) ? 5 : key.minor ? 3 : 4), fifth = ch.iv.find((x) => x >= 6 && x <= 8) ?? 7, sev = ch.iv.find((x) => x === 10 || x === 11 || x === 9) ?? 10; s = [0, 2, third, 5, fifth, third === 3 && !ch.iv.includes(9) ? 8 : 9, sev][k] + 12 * o; let r = ch.root; if (r > 8) r -= 12; s += 12 * (oct + 1) + r; }
    else { s = seven ? inScale(d) : (key.minor ? SCALES.minor : SCALES.major)[(d - 1) % 7] + 12 * Math.floor((d - 1) / 7); s += 12 * (oct + 1) + key.root; }
    for (const c of m[1]) s += c === 'b' ? -1 : 1; if (m[2]) s -= 12; for (const c of m[4]) s += c === "'" ? 12 : -12; return s;
  };

  const parts: CPart[] = [];
  for (const [pi, raw] of (Array.isArray(tr.parts) ? tr.parts : []).slice(0, 40).entries()) {
    const p: PartSpec = raw ?? ({} as PartSpec), inst = findInst(p.inst); if (!inst) { warn(`${name}: no instrument "${String(p.inst)}"`); continue; }
    const ins = INSTRUMENTS[inst], step = stepLen(p.step, 1), oct = Math.round(num(p.oct, ins.oct, 0, 8)), follow = p.follow ?? (ins.fam === 'bass' && !!tr.chords), tr2 = Math.round(num(p.transpose, 0, -36, 36)), where = `${name}/${inst}`;
    const poly = ins.fam !== 'bass' && !ins.mono, drum = ins.fam === 'drum' && inst !== 'timpani', arp = p.arp ? String(p.arp).toLowerCase() : '', range = Math.round(num(p.range, 1, 1, 4)), rng = new Rng(hash(where) + pi);
    const out: Ev[][] = Array.from({ length: bars }, () => []), cache = new Map<string, Pat | null>(); let ai = 0;
    const notesOf = (tok: string, sec: string, t: number, v: { v: number }): number[] => {
      if (drum) return [60];
      const ch = chordAt(sec, t);
      if (tok === 'x' && arp) {
        let ladder: number[] = []; for (let o = 0; o < range; o++) ladder.push(...voice(ch, oct).map((n) => n + 12 * o)); if (arp.startsWith('down')) ladder.reverse(); if (arp.startsWith('updown') && ladder.length > 2) ladder = [...ladder, ...ladder.slice(1, -1).reverse()];
        return [arp.startsWith('rand') ? ladder[Math.floor(rng.u() * ladder.length)] : ladder[ai++ % ladder.length]];
      }
      if (tok === 'x' || tok === '@') { if (ins.fam === 'fx' || ins === INSTRUMENTS.timpani) return [12 * (oct + 1) + key.root]; return poly ? voice(ch, oct) : [12 * (oct + 1) + (ch.bass > 8 ? ch.bass - 12 : ch.bass)]; }
      if (tok[0] === '[') return tok.slice(1, tok.lastIndexOf(']')).split(/[\s,]+/).flatMap((x) => (x ? notesOf(x, sec, t, v) : []));
      if (tok.includes('+') && tok.length > 2) return tok.split('+').flatMap((x) => (x ? notesOf(x, sec, t, v) : []));
      const n = noteName(tok); if (n != null) return [n];
      const d = degree(tok, oct, follow ? ch : null); if (d != null) return [d];
      const c = parseChord(tok, key); if (c) return poly ? voice(c, oct) : [12 * (oct + 1) + (c.root > 8 ? c.root - 12 : c.root)];
      warn(`${where}: "${tok}" is not a note`); return [];
    };
    form.forEach((sec, si) => {
      let pat = cache.get(sec);
      if (pat === undefined) {
        const src = pick(p.play as PlaySpec | undefined as string | string[] | Record<string, string | string[]> | undefined, sec);
        if (src == null) pat = null;
        else if (src === 'chords' || src === 'chord' || src === 'root') pat = { len: 0, ev: [] };
        else { try { pat = parsePlay(src, step, spb, ins, where); } catch (e) { warn(`${where}: ${String(e)}`); pat = null; } }
        cache.set(sec, pat);
      }
      const b0 = sections[si], n = secBars[si], total = n * spb, fill = typeof p.fill === 'string' && p.fill.trim() ? parsePlay(p.fill + (p.fill.includes('|') ? '' : '|'), step, spb, ins, where) : null, end = fill ? total - fill.len : total;
      const put = (e: Raw, t: number, lim: number) => { const o = { v: e.v }, notes = notesOf(e.tok, sec, t, o).map((x) => { let y = x + tr2; while (ins.fam === 'bass' && y < 28) y += 12; return clamp(y, 21, 108); }); if (!notes.length) return; const bar = Math.floor(t / spb + 1e-6); out[b0 + bar]?.push({ t: t - bar * spb, d: Math.min(e.d, lim - t), notes, v: e.v, slide: e.slide }); };
      if (pat && pat.len === 0) { const cs = chordsFor(sec), L = cs[cs.length - 1].t + cs[cs.length - 1].d; for (let o = 0; o < end - 1e-6; o += L) for (const c of cs) if (o + c.t < end - 1e-6) put({ t: 0, d: c.d, tok: 'x', v: 0.85, slide: false }, o + c.t, total); }
      else if (pat && pat.ev.length) for (let o = 0; o < end - 1e-6; o += pat.len) for (const e of pat.ev) if (o + e.t < end - 1e-6) put(e, o + e.t, end);
      if (fill && (pat || typeof p.play !== 'object')) for (const e of fill.ev) if (end + e.t < total) put(e, end + e.t, total);
    });
    const fs = p.filter, f: FilterSpec | null = fs == null ? null : typeof fs === 'object' ? fs : { freq: num(fs, 8000, 30, 20000) }, fq = num(f?.freq, 2000, 30, 20000);
    const g = num(p.gain, 0.7, 0, 1.5);
    parts.push({
      inst, ins, bars: out, at: num(p.at, 0, 0, 1), until: num(p.until, 9, 0, 9), gain: (g / 0.7) ** 1.15, pan: num(p.pan, 0, -1, 1), gate: num(p.gate, 0.95, 0.05, 4), drive: num(p.drive, 0, 0, 1), human: num(p.human, 0.2, 0, 1),
      reverb: num(p.reverb, ins.rev ?? 0.1, 0, 1), echo: num(p.echo, ins.echo ?? 0, 0, 1), duck: num(p.duck, ins.duck ?? (ins.fam === 'bass' || ins.fam === 'pad' ? 1 : ins.fam === 'keys' || ins.fam === 'lead' ? 0.55 : 0.5), 0, 1),
      filter: f ? { type: ['lowpass', 'highpass', 'bandpass'].includes(String(f.type)) ? String(f.type) : 'lowpass', freq: fq, to: num(f.to, fq, 30, 20000), q: num(f.q, 0.8, 0.1, 15), lfo: num(f.lfo, 0, 0, 64), depth: num(f.depth, 1, 0, 4) } : null,
    });
  }
  return {
    name, tempo, s16: 15 / tempo, spb, bars, sections, swing: num(tr.swing ?? spec.swing, 0, 0, 1.2), swingOn: num(tr.swingOn ?? spec.swingOn, 16, 4, 32) <= 8 ? 8 : 16,
    pump: num(tr.pump, 0.35, 0, 1), gain: num(tr.gain, 1, 0, 2) * num(spec.gain, 1, 0, 2), parts, root: root4, minor: key.minor, scale: key.scale,
  };
}
export function compile(spec: MusicSpec): Record<string, CTrack> {
  const out: Record<string, CTrack> = {};
  for (const [k, t] of Object.entries(spec?.tracks ?? {})) if (t && typeof t === 'object') { try { out[k] = compileTrack(k, spec, t); } catch (e) { warn(`track ${k}: ${String(e)}`); } }
  return out;
}
/** Where a 16th-grid position lands once swung. */
export function swing(t: number, amt: number, on: number) {
  if (!amt) return t; const u = on === 8 ? 4 : 2, k = Math.floor(t / u + 1e-9), p = t / u - k, m = 0.5 + amt / 6; return u * (k + (p < 0.5 ? (p / 0.5) * m : m + ((p - 0.5) / 0.5) * (1 - m)));
}
