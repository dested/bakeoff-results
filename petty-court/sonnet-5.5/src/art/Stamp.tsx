// Rubber stamps: double rounded-rect border, Alfa Slab One text auto-fitted to the box, distressed speckle.
import React from 'react';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { C } from '@/theme';

// Alfa Slab One advance widths in em (measured from the ttf), so fitting is identical on every platform.
const ADV: Record<string, number> = {
  A: 0.806, B: 0.775, C: 0.722, D: 0.804, E: 0.713, F: 0.632, G: 0.782, H: 0.84, I: 0.42, J: 0.666, K: 0.835,
  L: 0.653, M: 1.143, N: 0.942, O: 0.792, P: 0.738, Q: 0.81, R: 0.8, S: 0.674, T: 0.78, U: 0.781, V: 0.786,
  W: 1.207, X: 0.8, Y: 0.776, Z: 0.689, '0': 0.732, '1': 0.522, '2': 0.649, '3': 0.623, '4': 0.694, '5': 0.651,
  '6': 0.693, '7': 0.648, '8': 0.7, '9': 0.693, ' ': 0.3, '!': 0.339, '?': 0.63, '.': 0.244, ',': 0.245, '-': 0.389,
  "'": 0.193, '&': 0.828, ':': 0.244,
};
const CAP = 0.778; // cap height in em
const GAP = 0.3; // gap between the two lines (em)
const emWidth = (s: string) => {
  let t = 0;
  for (const ch of s) t += ADV[ch] ?? 0.78;
  return t;
};

/** Natural stamp box: every stamp is the same shape, text shrinks/grows to fit. */
export const STAMP_W = 260;
export const STAMP_H = 100;

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const n1 = (v: number) => Math.round(v * 10) / 10;

interface Layout {
  lines: { t: string; y: number }[];
  fs: number;
}

function layoutText(text: string, w: number, h: number, padX: number, padY: number): Layout {
  const t = text.toUpperCase().trim();
  const availW = w - padX * 2;
  const availH = h - padY * 2;
  const words = t.split(/\s+/);
  const maxFs = h * 0.5;
  const fs1 = Math.min(maxFs, availW / emWidth(t), availH / CAP);
  let lines = [t];
  let fs = fs1;
  if (words.length === 2) {
    const widest = Math.max(emWidth(words[0]), emWidth(words[1]));
    const fs2 = Math.min(maxFs, availW / widest, availH / (2 * CAP + GAP));
    if (fs2 > fs1 * 0.97) {
      lines = words;
      fs = fs2;
    }
  }
  const total = lines.length * CAP * fs + (lines.length - 1) * GAP * fs;
  const top = h / 2 - total / 2;
  return {
    fs,
    lines: lines.map((s, i) => ({ t: s, y: top + CAP * fs + i * (CAP + GAP) * fs })),
  };
}

function speckle(text: string, w: number, h: number) {
  const r = rng(hashStr(text) ^ 0x9e3779b9);
  const circ = (x: number, y: number, rad: number) =>
    `M${n1(x - rad)} ${n1(y)}a${n1(rad)} ${n1(rad)} 0 1 0 ${n1(rad * 2)} 0a${n1(rad)} ${n1(rad)} 0 1 0 ${n1(-rad * 2)} 0`;
  let dots = '';
  const count = Math.round((w * h) / 190);
  for (let i = 0; i < count; i++) dots += circ(r() * w, r() * h, 0.45 + r() * r() * 1.5);
  // a few bigger worn chips, hugging the edges where ink wears first
  for (let i = 0; i < 5; i++) {
    const edge = r();
    const x = i % 2 ? (edge < 0.5 ? r() * 14 : w - r() * 14) : r() * w;
    const y = i % 2 ? r() * h : edge < 0.5 ? r() * 12 : h - r() * 12;
    dots += circ(x, y, 2 + r() * 2.4);
  }
  // hairline scratches
  let scratch = '';
  for (let i = 0; i < 4; i++) {
    const x = r() * w;
    const y = r() * h;
    const a = (r() - 0.5) * 1.2;
    const len = 10 + r() * 22;
    scratch += `M${n1(x)} ${n1(y)}l${n1(Math.cos(a) * len)} ${n1(Math.sin(a) * len)}`;
  }
  return { dots, scratch };
}

export function StampShapes({
  text, color, w, h, rotate = 0, speckle: speckleColor = C.paper,
}: { text: string; color: string; w: number; h: number; rotate?: number; speckle?: string }) {
  const sw = Math.max(2.2, h * 0.05);
  const o = sw / 2 + 1;
  const innerSw = sw * 0.45;
  const ii = o + sw / 2 + h * 0.045 + innerSw / 2;
  const padX = ii + h * 0.07;
  const padY = ii + h * 0.08;
  const L = layoutText(text, w, h, padX, padY);
  const sp = speckle(text, w, h);
  return (
    <G transform={rotate ? `rotate(${rotate} ${w / 2} ${h / 2})` : undefined}>
      <Rect x={o} y={o} width={w - 2 * o} height={h - 2 * o} rx={h * 0.17} fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
      <Rect x={ii} y={ii} width={w - 2 * ii} height={h - 2 * ii} rx={h * 0.1} fill="none" stroke={color} strokeWidth={innerSw} strokeLinejoin="round" />
      {L.lines.map((ln) => (
        <SvgText
          key={ln.t}
          x={w / 2}
          y={ln.y}
          fill={color}
          fontFamily="AlfaSlabOne"
          fontSize={L.fs}
          textAnchor="middle"
        >
          {ln.t}
        </SvgText>
      ))}
      <Path d={sp.dots} fill={speckleColor} />
      <Path d={sp.scratch} fill="none" stroke={speckleColor} strokeWidth={0.9} strokeLinecap="round" />
    </G>
  );
}

/**
 * `width` is the width of the stamp itself. The Svg is a little larger (rotation padding) so a tilted stamp is never
 * clipped; height follows the fixed 2.6:1 stamp shape.
 */
export const Stamp = React.memo(function Stamp({
  text, color, width = 200, rotate = 0, speckle: speckleColor,
}: { text: string; color: string; width?: number; rotate?: number; speckle?: string }) {
  const w = STAMP_W;
  const h = STAMP_H;
  const a = (Math.abs(rotate) * Math.PI) / 180;
  const bw = w * Math.cos(a) + h * Math.sin(a);
  const bh = w * Math.sin(a) + h * Math.cos(a);
  const k = width / w;
  return (
    <Svg width={bw * k} height={bh * k} viewBox={`${-(bw - w) / 2} ${-(bh - h) / 2} ${bw} ${bh}`}>
      <StampShapes text={text} color={color} w={w} h={h} rotate={rotate} speckle={speckleColor} />
    </Svg>
  );
});
