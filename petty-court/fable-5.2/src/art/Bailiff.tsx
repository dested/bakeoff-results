// Bailiff Mo — a snail. He follows up on sentences: slow, polite, never gives up.
import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import { C } from '@/theme';

export type BailiffMood = 'idle' | 'stern' | 'happy';

const INK = C.ink;
const BODY = '#8FE6C2';
const BODY_D = '#5FCFA3';
const SHELL = C.orange;
const SHELL_HI = '#FFC07A';
const o = { stroke: INK, strokeWidth: 7, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

function star(cx: number, cy: number, R: number, r: number) {
  const out: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? R : r;
    out.push(`${Math.round((cx + rr * Math.cos(a)) * 10) / 10},${Math.round((cy + rr * Math.sin(a)) * 10) / 10}`);
  }
  return out.join(' ');
}
const BADGE = star(100, 142, 15, 7.2);

function MoEye({ cx, cy, mood, side }: { cx: number; cy: number; mood: BailiffMood; side: number }) {
  if (mood === 'happy') {
    return (
      <>
        <Circle cx={cx} cy={cy} r={12} fill={BODY} {...o} strokeWidth={6} />
        <Path d={`M ${cx - 6.5} ${cy + 2} Q ${cx} ${cy - 7} ${cx + 6.5} ${cy + 2}`} fill="none" stroke={INK} strokeWidth={4.6} strokeLinecap="round" />
      </>
    );
  }
  const stern = mood === 'stern';
  return (
    <>
      <Circle cx={cx} cy={cy} r={12} fill="#FFFFFF" />
      <Circle cx={cx + 2.5} cy={cy + (stern ? 2.5 : 0.5)} r={5.4} fill={INK} />
      <Circle cx={cx + 0.8} cy={cy + (stern ? 0.6 : -1.4)} r={1.9} fill="#FFFFFF" />
      {stern ? <Path d={side < 0 ? `M ${cx - 10.6} ${cy - 5.6} A 12 12 0 0 1 ${cx + 11.9} ${cy + 1.4} Z` : `M ${cx - 11.9} ${cy + 1.4} A 12 12 0 0 1 ${cx + 10.6} ${cy - 5.6} Z`} fill={BODY_D} /> : null}
      <Circle cx={cx} cy={cy} r={12} fill="none" {...o} strokeWidth={6} />
      {stern ? <Path d={side < 0 ? `M ${cx - 10.6} ${cy - 5.6} L ${cx + 11.9} ${cy + 1.4}` : `M ${cx - 11.9} ${cy + 1.4} L ${cx + 10.6} ${cy - 5.6}`} stroke={INK} strokeWidth={5.5} strokeLinecap="round" /> : null}
    </>
  );
}

function BailiffImpl({ size, mood = 'idle' }: { size: number; mood?: BailiffMood }): React.JSX.Element {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {/* trail */}
      <Path d="M 6 186 L 30 186 M 40 186 L 52 186" stroke="#BFEFDC" strokeWidth={7} strokeLinecap="round" />
      <Ellipse cx={100} cy={185} rx={66} ry={6} fill={C.ink} fillOpacity={0.14} />
      {/* body */}
      <Path d="M 12 177 C 26 165 50 167 80 167 L 118 167 C 127 150 124 124 130 106 C 136 88 166 88 168 108 C 170 130 162 152 158 165 C 155 177 149 181 138 181 L 22 181 C 13 181 9 181 12 177 Z" fill={BODY} {...o} />
      <Path d="M 28 174.5 L 112 174.5" stroke={BODY_D} strokeWidth={4} strokeLinecap="round" />
      {/* shell */}
      <Circle cx={72} cy={114} r={50} fill={SHELL} {...o} />
      <Path d="M 36 96 Q 44 76 64 70" fill="none" stroke={SHELL_HI} strokeWidth={7} strokeLinecap="round" />
      <Path d="M 76 116 C 76 106 62 104 60 116 C 58 132 82 138 92 122 C 102 104 86 82 64 86 C 42 90 32 116 44 136" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <Polygon points={BADGE} fill={C.yellow} stroke={INK} strokeWidth={5.5} strokeLinejoin="round" />
      <Circle cx={100} cy={142} r={3.2} fill={INK} />
      {/* cap */}
      <Path d="M 128 99 C 124 76 170 74 170 96 Z" fill={C.ink3} {...o} />
      <Path d="M 148 94 L 181 97 Q 184 105 176 105 L 148 101 Z" fill={C.ink2} {...o} strokeWidth={6} />
      <Path d="M 131 97.5 L 166 95" stroke={C.yellow} strokeWidth={4.5} strokeLinecap="round" />
      <Circle cx={150} cy={86} r={4.2} fill={C.yellow} stroke={INK} strokeWidth={3} />
      {/* eye stalks */}
      <Path d="M 140 104 L 134 68 M 158 103 L 166 66" stroke={INK} strokeWidth={13} strokeLinecap="round" />
      <Path d="M 140 104 L 134 68 M 158 103 L 166 66" stroke={BODY} strokeWidth={5.5} strokeLinecap="round" />
      <MoEye cx={132} cy={56} mood={mood} side={-1} />
      <MoEye cx={167} cy={54} mood={mood} side={1} />
      {/* face */}
      <Ellipse cx={139} cy={123} rx={5.5} ry={3.6} fill="#FF6F91" fillOpacity={mood === 'stern' ? 0 : 0.6} />
      {mood === 'happy' ? (
        <Path d="M 144 119 Q 152 121 160 118 Q 160 131 152 131 Q 144 131 144 119 Z" fill="#7A1F3D" {...o} strokeWidth={4.5} />
      ) : mood === 'stern' ? (
        <Path d="M 145 124 Q 152 120.5 159 123" fill="none" stroke={INK} strokeWidth={4.6} strokeLinecap="round" />
      ) : (
        <Path d="M 145 120 Q 152 127 159 119.5" fill="none" stroke={INK} strokeWidth={4.6} strokeLinecap="round" />
      )}
      {/* clipboard */}
      <G transform="rotate(9 174 148)">
        <Rect x={158} y={126} width={32} height={42} rx={4.5} fill="#C98548" {...o} strokeWidth={6} />
        <Rect x={162.5} y={132.5} width={23} height={31} rx={2} fill="#FFFFFF" stroke={INK} strokeWidth={3} />
        <Path d="M 167 141 L 181 141 M 167 147.5 L 181 147.5 M 167 154 L 174 154" stroke={C.muted} strokeWidth={3} strokeLinecap="round" />
        <Path d="M 175.5 155 l 2.6 2.8 l 5 -6.4" fill="none" stroke={mood === 'stern' ? C.red : C.green} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" />
        <Rect x={167.5} y={121.5} width={13} height={8.5} rx={3} fill={C.yellow} stroke={INK} strokeWidth={4} />
      </G>
      <Ellipse cx={157} cy={152} rx={7.5} ry={6} fill={BODY} {...o} strokeWidth={5.5} />
    </Svg>
  );
}

export const Bailiff = React.memo(BailiffImpl) as (p: { size: number; mood?: BailiffMood }) => React.JSX.Element;
