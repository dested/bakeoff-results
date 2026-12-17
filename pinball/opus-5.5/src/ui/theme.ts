import type { CSSProperties } from 'react';
import type { TableDef } from '../engine/types';

/** Picks the handful of colours the interface needs out of whatever a table calls its palette. */

type RGB = [number, number, number];
const PAPER = '#f3e6c8', INK = '#0b2230', BRASS = '#e5a53a';

const toRgb = (hex: string): RGB | null => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
};
const toHex = (c: RGB) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = ([r, g, b]: RGB) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contrast = (a: RGB, b: RGB) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => v + (b[i] - v) * t) as RGB;
function oklch([r, g, b]: RGB) {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122 * R + 0.5363 * G + 0.0815 * B), m = Math.cbrt(0.2119 * R + 0.6807 * G + 0.1074 * B), s = Math.cbrt(0.0883 * R + 0.2817 * G + 0.63 * B);
  const L = 0.2105 * l + 0.7936 * m - 0.0041 * s, A = 1.978 * l - 2.4286 * m + 0.4506 * s, Bb = 0.0259 * l + 0.7828 * m - 0.8087 * s;
  return { L, C: Math.hypot(A, Bb), H: (Math.atan2(Bb, A) * 180) / Math.PI };
}
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
/** Darken until it reads as ink on the cream card */
const asInk = (c: RGB, ratio: number) => { let o = c; for (let i = 0; i < 20 && contrast(o, toRgb(PAPER)!) < ratio; i++) o = mix(o, [8, 10, 14], 0.1); return o; };

const cache = new WeakMap<object, CSSProperties>();
export function themeVars(table?: TableDef): CSSProperties {
  const palette = table?.theme?.palette;
  if (!palette || typeof palette !== 'object') return {};
  const hit = cache.get(palette);
  if (hit) return hit;
  const cols = Object.values(palette).map((c) => (typeof c === 'string' ? toRgb(c) : null)).filter((c): c is RGB => !!c).map((rgb) => ({ rgb, ...oklch(rgb) }));
  const paper = toRgb(PAPER)!, night: RGB = [7, 9, 11];

  const darkest = [...cols].sort((a, b) => a.L - b.L)[0];
  const ink = asInk(darkest && darkest.L < 0.42 ? darkest.rgb : toRgb(INK)!, 11);
  // the loudest colour that still stands out from a dark room
  const accent = [...cols].filter((c) => c.L > 0.42 && c.L < 0.82).sort((a, b) => (b.C - Math.abs(b.L - 0.62) * 0.18) - (a.C - Math.abs(a.L - 0.62) * 0.18))[0] ?? { rgb: toRgb('#e8492f')!, ...oklch(toRgb('#e8492f')!) };
  const second = [...cols].filter((c) => c.C > 0.04 && hueGap(c.H, accent.H) > 40).sort((a, b) => (b.C + hueGap(b.H, accent.H) / 1500) - (a.C + hueGap(a.H, accent.H) / 1500))[0];
  const lit = [...cols].filter((c) => c.L > 0.7 && c.C > 0.07 && contrast(c.rgb, night) > 7).sort((a, b) => b.C - a.C)[0];
  const onAccent = contrast(accent.rgb, paper) >= 3 ? paper : contrast(accent.rgb, ink) >= contrast(accent.rgb, paper) ? ink : paper;

  const vars = {
    '--ink': toHex(ink), '--accent': toHex(accent.rgb), '--on-accent': toHex(onAccent), '--accent-ink': toHex(asInk(accent.rgb, 4.7)),
    '--second-ink': toHex(asInk(second?.rgb ?? ink, 6)), '--lit': lit ? toHex(lit.rgb) : BRASS,
  } as CSSProperties;
  cache.set(palette, vars);
  return vars;
}

export const colorOf = (t: TableDef | undefined, c: string | undefined, fallback: string) => {
  const v = c && (t?.theme?.palette?.[c] ?? c);
  return v && toRgb(v) ? v : fallback;
};

export const fontOf = (t?: TableDef) => `"${(typeof t?.theme?.font === 'string' && t.theme.font.replace(/["\\]/g, '')) || 'Barlow Condensed'}", "Barlow Condensed", sans-serif`;

export const num = (n: number) => Math.round(n).toLocaleString('en-US');

const KEY_NAMES: Record<string, string> = {
  ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', Slash: '/', Backslash: '\\', Period: '.', Comma: ',', Semicolon: ';', Quote: "'",
  BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Escape: 'Esc', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl',
  AltLeft: 'L Alt', AltRight: 'R Alt', MetaLeft: 'L Cmd', MetaRight: 'R Cmd', IntlBackslash: '<', Backspace: 'Bksp', CapsLock: 'Caps',
};
export const keyName = (code: string) => KEY_NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
