// Pettifog emblem (judge wig + gavel) and wordmark. All plain react-native-svg primitives.
import React from 'react';
import Svg, { G, Circle, Ellipse, Path, Rect, Text as SvgText } from 'react-native-svg';
import { C, F } from '@/theme';

const INK = C.ink;
const WIG = '#FFFFFF';
const WIG_SHADE = '#C9BCE6';
const SKIN = '#F2C9A5';

// wig curls: [cx, cy, r]; drawn back to front
const CURLS: [number, number, number][] = [
  [50, 18, 15], [33, 24, 12.5], [67, 24, 12.5], [20, 37, 12], [80, 37, 12],
  [35, 36, 10], [65, 36, 10],
  [17, 53, 11.5], [83, 53, 11.5], [20, 69, 11], [80, 69, 11], [27, 83, 9], [73, 83, 9],
];

/** swirl "C" inside a curl */
function swirl(cx: number, cy: number, r: number) {
  const s = r * 0.5;
  return `M ${cx + s} ${cy + 0.1 * r} A ${s} ${s} 0 1 1 ${cx + 0.1 * r} ${cy - s}`;
}
/** lower-right crescent shade (an arc hugging the inside edge) */
function crescent(cx: number, cy: number, r: number) {
  const rr = r - 1.9;
  const a0 = (-5 * Math.PI) / 180;
  const a1 = (115 * Math.PI) / 180;
  return `M ${cx + rr * Math.cos(a0)} ${cy + rr * Math.sin(a0)} A ${rr} ${rr} 0 0 1 ${cx + rr * Math.cos(a1)} ${cy + rr * Math.sin(a1)}`;
}

const INK_PASS = CURLS.map(([x, y, r]) => `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`).join(' ');

/** 100x100 emblem: a very large judge wig with a gavel across the front. */
export function EmblemShapes() {
  return (
    <G>
      {/* wig: one ink silhouette pass, then each curl */}
      <Path d={INK_PASS} fill={INK} stroke={INK} strokeWidth={6.4} strokeLinejoin="round" />
      {CURLS.map(([x, y, r], i) => (
        <G key={i}>
          <Circle cx={x} cy={y} r={r} fill={WIG} stroke={INK} strokeWidth={2.2} />
          <Path d={crescent(x, y, r)} fill="none" stroke={WIG_SHADE} strokeWidth={r * 0.26} strokeLinecap="round" />
          <Path d={swirl(x, y, r)} fill="none" stroke={INK} strokeWidth={1.7} strokeLinecap="round" />
        </G>
      ))}
      {/* the judge: tired face peeking out of the wig */}
      <Ellipse cx={50} cy={54} rx={14.5} ry={19} fill={SKIN} stroke={INK} strokeWidth={2.6} />
      <Circle cx={43} cy={54.5} r={2.2} fill={INK} />
      <Circle cx={57} cy={54.5} r={2.2} fill={INK} />
      <Path d="M 38.5 52.6 L 47.5 52.6 M 52.5 52.6 L 61.5 52.6" stroke={INK} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M 47.6 59.2 Q 50 62.6 52.4 59.2" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      <Path d="M 44.5 66.5 Q 50 64.2 55.5 66.5" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      {/* enormous bushy brows */}
      <Path
        d="M 34 49 C 32 43 37 39.5 41 41.5 C 43.5 38 49.5 39.5 50.5 44 C 51 47 49 48.5 46.5 48.5 C 43 50.5 37 51 34 49 Z"
        fill={WIG} stroke={INK} strokeWidth={2.2} strokeLinejoin="round"
      />
      <Path
        d="M 66 49 C 68 43 63 39.5 59 41.5 C 56.5 38 50.5 39.5 49.5 44 C 49 47 51 48.5 53.5 48.5 C 57 50.5 63 51 66 49 Z"
        fill={WIG} stroke={INK} strokeWidth={2.2} strokeLinejoin="round"
      />
      {/* gavel across the front */}
      <G transform="translate(75 77) rotate(50)">
        <Rect x={-4} y={2} width={8} height={33} rx={3.5} fill="#C98A56" stroke={INK} strokeWidth={2.8} />
        <Rect x={-1.6} y={5} width={2.2} height={24} rx={1.1} fill="#E9B27E" />
        <Rect x={-17} y={-11} width={34} height={22} rx={5} fill={C.gold} stroke={INK} strokeWidth={3} />
        <Rect x={-17} y={-11} width={8} height={22} rx={3} fill={C.red} stroke={INK} strokeWidth={3} />
        <Rect x={9} y={-11} width={8} height={22} rx={3} fill={C.red} stroke={INK} strokeWidth={3} />
        <Path d="M -4 -6.5 L 5 -6.5" stroke="#FFF1B8" strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M -4 6 L 7 6" stroke={C.gold2} strokeWidth={2.6} strokeLinecap="round" />
      </G>
    </G>
  );
}

export const Emblem = React.memo(function Emblem({ size = 96 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <EmblemShapes />
    </Svg>
  );
});

// ------------------------------------------------------------------ wordmark
// AlfaSlabOne at 100px: PETTIFOG advance width = 563, cap height ~ 78 (measured in Chromium).
// Bricolage700 at 100px: tagline advance width = 1788.
const WORD_W100 = 563;
const CAP_100 = 78;
const TAG_W100 = 1788;
const TAGLINE = 'The Honorable Court of Petty Crimes';

export type WordmarkLayout = 'stack' | 'inline';

/** viewBox size of the wordmark for a given layout: height = width * h / w */
export function wordmarkBox(layout: WordmarkLayout = 'stack', tagline = false): { w: number; h: number } {
  if (layout === 'inline') return { w: 430, h: tagline ? 156 : 138 };
  return { w: 400, h: tagline ? 262 : 226 };
}

export function WordmarkShapes({ layout = 'stack', tagline = false }: { layout?: WordmarkLayout; tagline?: boolean }) {
  const { w, h } = wordmarkBox(layout, tagline);
  const inline = layout === 'inline';
  const fs = inline ? 50 : 64;
  const tw = (WORD_W100 * fs) / 100;
  const cap = (CAP_100 * fs) / 100;
  const embSize = inline ? 112 : 130;
  const cx = inline ? 120 + (w - 120 - 8) / 2 : w / 2;
  const textBlockH = cap + (tagline ? 34 : 0);
  const baseY = inline ? (h - textBlockH) / 2 + cap + (tagline ? 0 : 2) : embSize + 8 + cap + 4;
  const tagFs = inline ? 14.5 : 17;
  const tagY = baseY + (inline ? 29 : 36);
  const tilt = -4;
  const word = (dx: number, dy: number, fill: string, stroke: string, sw: number, key: string) => (
    <SvgText
      key={key}
      x={cx + dx}
      y={baseY + dy}
      fontFamily={F.display}
      fontSize={fs}
      fill={fill}
      stroke={stroke}
      strokeWidth={sw}
      strokeLinejoin="round"
      textAnchor="middle"
      letterSpacing={fs * 0.035}
    >
      PETTIFOG
    </SvgText>
  );
  const sw = fs * 0.115;
  const rx = fs * 0.125;
  const ry = fs * 0.133;
  return (
    <G>
      <G transform={inline ? `translate(8 ${(h - embSize) / 2 - 2}) scale(${embSize / 100})` : `translate(${(w - embSize) / 2} 0) scale(${embSize / 100})`}>
        <EmblemShapes />
      </G>
      <G transform={`rotate(${tilt} ${cx} ${baseY - cap / 2})`}>
        {/* hard stamp shadows: ink (far), red (near), then the cream face */}
        {word(rx + fs * 0.06, ry + fs * 0.06, INK, INK, sw + 1.5, 's0')}
        {word(rx, ry, C.red, C.red, sw, 's1')}
        {word(0, 0, C.paper, INK, sw, 's2')}
        {word(0, 0, C.paper, 'none', 0, 's3')}
        {tagline ? (
          <SvgText
            x={cx}
            y={tagY}
            fontFamily={F.uiBold}
            fontSize={tagFs}
            fill={C.paper2}
            textAnchor="middle"
          >
            {TAGLINE}
          </SvgText>
        ) : null}
      </G>
    </G>
  );
}

export const Wordmark = React.memo(function Wordmark({
  width = 300,
  tagline = false,
  layout = 'stack',
}: {
  width?: number;
  tagline?: boolean;
  layout?: WordmarkLayout;
}) {
  const { w, h } = wordmarkBox(layout, tagline);
  return (
    <Svg width={width} height={(width * h) / w} viewBox={`0 0 ${w} ${h}`}>
      <WordmarkShapes layout={layout} tagline={tagline} />
    </Svg>
  );
});
