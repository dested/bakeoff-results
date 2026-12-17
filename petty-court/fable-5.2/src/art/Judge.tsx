// The Honourable Judge Crumb — a pigeon. Plump, blue-grey, iridescent neck, orange eyes,
// a barrister's wig one size too big, a tiny black robe, and a gavel he is far too fond of.
// 200-unit box; the bird sits left of centre so the gavel wing has room to swing.
import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { C } from '@/theme';

export type JudgePose = 'idle' | 'stern' | 'bang' | 'shocked' | 'pleased';

const INK = C.ink;
const SW = 7;
const HEAD = '#93A8CF';
const HEAD_D = '#7389B6';
const WING = '#B4C4E2';
export const JUDGE_ROBE = '#2E2550';
const ROBE = JUDGE_ROBE;
const ROBE_HI = '#463A73';
const WIG = '#FFFFFF';
const WIG_SH = '#CDC6E4';
const WOOD = '#D08A3C';
const WOOD_D = '#A9642A';
const FOOT = '#FF7E6B';
const o = { stroke: INK, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const n = (v: number) => Math.round(v * 100) / 100;

interface Pose {
  wigR: number; wigX: number; wigY: number;
  eye: 'open' | 'wide' | 'closed';
  lid: number; tilt: number; px: number; py: number;
  brow: [number, number];
  open: boolean;
  arm: number; gav: number; gx: number; gy: number;
  blush: number;
  ruffle?: boolean; swing?: boolean;
}
const POSES: Record<JudgePose, Pose> = {
  idle: { wigR: -6, wigX: 0, wigY: 0, eye: 'open', lid: 0.16, tilt: 0, px: 0, py: 0.5, brow: [-1, -2], open: false, arm: 0, gav: 0, gx: 0, gy: 0, blush: 0.45 },
  stern: { wigR: -2, wigX: 0, wigY: 4, eye: 'open', lid: 0.42, tilt: 0.42, px: 0, py: 2.5, brow: [-4, 6], open: false, arm: 20, gav: 8, gx: 0, gy: 0, blush: 0 },
  bang: { wigR: -10, wigX: -2, wigY: -3, eye: 'open', lid: 0.22, tilt: 0.36, px: 1, py: -1, brow: [-6, 3], open: true, arm: -48, gav: 16, gx: 0, gy: 0, blush: 0.3, swing: true },
  shocked: { wigR: 18, wigX: 12, wigY: -5, eye: 'wide', lid: 0, tilt: 0, px: 0, py: 0, brow: [-10, -10], open: true, arm: -34, gav: 20, gx: 14, gy: -26, blush: 0, ruffle: true },
  pleased: { wigR: -5, wigX: 0, wigY: 1, eye: 'closed', lid: 0, tilt: 0, px: 0, py: 0, brow: [-4, -4], open: false, arm: 12, gav: -4, gx: 0, gy: 0, blush: 0.95 },
};

function cloud(cx: number, cy: number, R: number, a0: number, a1: number, count: number, bulge = 0.54) {
  let d = '';
  let px = 0, py = 0;
  for (let i = 0; i <= count; i++) {
    const a = ((a0 + ((a1 - a0) * i) / count) * Math.PI) / 180;
    const x = n(cx + R * Math.cos(a)), y = n(cy - R * Math.sin(a));
    if (i === 0) d = `M ${x} ${y}`;
    else d += ` A ${n(Math.hypot(x - px, y - py) * bulge)} ${n(Math.hypot(x - px, y - py) * bulge)} 0 0 1 ${x} ${y}`;
    px = x; py = y;
  }
  return d;
}
const WIG_CAP = `${cloud(88, 60, 38, 205, -25, 7)} Q 88 20 53.56 76.06 Z`;

function lid(cx: number, cy: number, r: number, frac: number, m: number) {
  const d0 = -r + 2 * r * frac;
  const a = (1 + m * m) / (r * r);
  const b = (2 * d0 * m) / (r * r);
  const c = (d0 * d0) / (r * r) - 1;
  const s = Math.sqrt(Math.max(0, b * b - 4 * a * c));
  const X1 = (-b - s) / (2 * a), X2 = (-b + s) / (2 * a);
  const x1 = n(cx + X1), y1 = n(cy + d0 + m * X1), x2 = n(cx + X2), y2 = n(cy + d0 + m * X2);
  return { fill: `M ${x1} ${y1} A ${r} ${r} 0 ${d0 > 0 ? 1 : 0} 1 ${x2} ${y2} Z`, line: `M ${x1} ${y1} L ${x2} ${y2}` };
}

function JEye({ cx, side, p }: { cx: number; side: number; p: Pose }) {
  const cy = 77;
  if (p.eye === 'closed') {
    return <Path d={`M ${cx - 11} ${cy - 2} Q ${cx} ${cy + 10} ${cx + 11} ${cy - 2}`} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />;
  }
  if (p.eye === 'wide') {
    return (
      <>
        <Circle cx={cx} cy={cy} r={13.5} fill="#FFFFFF" stroke={INK} strokeWidth={5.5} />
        <Circle cx={cx} cy={cy} r={6.4} fill={C.orange} stroke={INK} strokeWidth={3} />
        <Circle cx={cx} cy={cy} r={2.6} fill={INK} />
      </>
    );
  }
  const l = p.lid > 0 ? lid(cx, cy, 12, p.lid, -side * p.tilt) : null;
  return (
    <>
      <Circle cx={cx} cy={cy} r={12} fill={C.orange} />
      <Circle cx={cx} cy={cy} r={9} fill="none" stroke="#FFC56E" strokeWidth={3} />
      <Circle cx={cx + p.px} cy={cy + p.py} r={5.8} fill={INK} />
      <Circle cx={cx + p.px - 2} cy={cy + p.py - 2.3} r={2.2} fill="#FFFFFF" />
      {l ? <Path d={l.fill} fill={HEAD_D} /> : null}
      <Circle cx={cx} cy={cy} r={12} fill="none" stroke={INK} strokeWidth={5.5} />
      {l ? <Path d={l.line} stroke={INK} strokeWidth={5.5} strokeLinecap="round" /> : null}
    </>
  );
}

/** Head, neck patch, face and wig in the Judge's 200-unit space (head centred on x=88). Shared with the logo. */
export function JudgeHead({ pose = 'idle' }: { pose?: JudgePose }) {
  const p = POSES[pose] ?? POSES.idle;
  const HEAD_PATH = 'M 52 100 C 46 70 56 38 88 38 C 120 38 130 70 124 100 C 116 112 60 112 52 100 Z';
  return (
    <>
      {p.ruffle ? (
        <>
          <Path d="M 54 82 L 38 78 L 49 89 L 36 93 L 52 99 Z" fill={HEAD} {...o} strokeWidth={6} />
          <Path d="M 122 82 L 138 78 L 127 89 L 140 93 L 124 99 Z" fill={HEAD} {...o} strokeWidth={6} />
          <Path d="M 70 42 L 66 26 L 78 36 L 84 22 L 90 37 Z" fill={HEAD} {...o} strokeWidth={6} />
        </>
      ) : null}
      <Path d={HEAD_PATH} fill={HEAD} />
      <Path d="M 50.5 86 Q 88 98 125.5 86 L 125 95.5 Q 88 107.5 51 95.5 Z" fill={C.green} />
      <Path d="M 51 95.5 Q 88 107.5 125 95.5 L 123 103 Q 88 114 53 103 Z" fill={C.violet} />
      <Path d="M 62 92.6 q 4 4 8 1.6 M 106 94.2 q 4 2.4 8 -1.6" fill="none" stroke="#8EF0CC" strokeWidth={3} strokeLinecap="round" />
      <Path d="M 60 52 Q 66 43 76 42" fill="none" stroke="#B9C9E8" strokeWidth={5} strokeLinecap="round" />
      <Path d={HEAD_PATH} fill="none" {...o} />
      {p.blush > 0 ? (
        <>
          <Ellipse cx={60} cy={91} rx={7} ry={4.4} fill="#FF6F91" fillOpacity={p.blush * 0.75} />
          <Ellipse cx={116} cy={91} rx={7} ry={4.4} fill="#FF6F91" fillOpacity={p.blush * 0.75} />
        </>
      ) : null}
      <JEye cx={70.5} side={-1} p={p} />
      <JEye cx={105.5} side={1} p={p} />
      {/* beak */}
      {p.open ? (
        <>
          <Path d="M 79 97 Q 88 124 97 97 Z" fill="#7A1F3D" {...o} strokeWidth={5} />
          <Path d="M 83.6 109 Q 88 118 92.4 109 Q 88 113 83.6 109 Z" fill={C.orange} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        </>
      ) : null}
      <Path d={p.open ? 'M 77 90 Q 88 84 99 90 Q 97 100 88 102.5 Q 79 100 77 90 Z' : 'M 77 90 Q 88 84 99 90 Q 97 104 88 109 Q 79 104 77 90 Z'} fill={C.orange} {...o} strokeWidth={5} />
      {p.open ? null : <Path d="M 84.5 100 Q 88 102.4 91.5 100" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" opacity={0.45} />}
      <Ellipse cx={82.4} cy={88.4} rx={6.4} ry={4.6} fill="#FFFFFF" stroke={INK} strokeWidth={4.4} />
      <Ellipse cx={93.6} cy={88.4} rx={6.4} ry={4.6} fill="#FFFFFF" stroke={INK} strokeWidth={4.4} />
      {/* wig — one size too big */}
      <G transform={`translate(${p.wigX} ${p.wigY}) rotate(${p.wigR} 88 60)`}>
        <Rect x={33} y={72} width={26} height={15} rx={7.5} fill={WIG} {...o} strokeWidth={6} />
        <Rect x={31} y={87} width={26} height={15} rx={7.5} fill={WIG} {...o} strokeWidth={6} />
        <Rect x={117} y={72} width={26} height={15} rx={7.5} fill={WIG} {...o} strokeWidth={6} />
        <Rect x={119} y={87} width={26} height={15} rx={7.5} fill={WIG} {...o} strokeWidth={6} />
        <Path d="M 40 81 q 6 -6 12 0 M 38 96 q 6 -6 12 0 M 124 81 q 6 -6 12 0 M 126 96 q 6 -6 12 0" fill="none" stroke={WIG_SH} strokeWidth={3.6} strokeLinecap="round" />
        <Path d={WIG_CAP} fill={WIG} {...o} />
        <Path d="M 58 53 q 6 -7 13 -1 M 76 41 q 6 -7 13 -1 M 98 44 q 6 -7 13 -1 M 66 33 q 6 -7 13 -1 M 88 29 q 6 -7 13 -1 M 107 57 q 5 -6 11 -1" fill="none" stroke={WIG_SH} strokeWidth={4} strokeLinecap="round" />
      </G>
      {/* brows sit over the wig so the glare always reads */}
      {p.eye === 'closed' || (p.brow[0] === -1 && p.lid < 0.2) ? null : (
        <>
          <Path d={`M 61 ${59.5 + p.brow[0]} Q 70 ${57.5 + (p.brow[0] + p.brow[1]) / 2} 80 ${59.5 + p.brow[1]}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
          <Path d={`M 115 ${59.5 + p.brow[0]} Q 106 ${57.5 + (p.brow[0] + p.brow[1]) / 2} 96 ${59.5 + p.brow[1]}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
        </>
      )}
    </>
  );
}

const foot = 'M 0 0 L 0 8 M 0 8 L -9 12 M 0 8 L 9 12 M 0 8 L 0 14';

function JudgeImpl({ size, pose = 'idle' }: { size: number; pose?: JudgePose }): React.JSX.Element {
  const p = POSES[pose] ?? POSES.idle;
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {/* tail */}
      <Path d="M 46 158 L 13 168 L 17 184 L 52 178 Z" fill={HEAD_D} {...o} />
      <Path d="M 22 168 L 25 181" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      {/* feet */}
      <G transform="translate(74 180)">
        <Path d={foot} fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
        <Path d={foot} fill="none" stroke={FOOT} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round" />
      </G>
      <G transform="translate(102 180)">
        <Path d={foot} fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
        <Path d={foot} fill="none" stroke={FOOT} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round" />
      </G>
      {/* robe */}
      <Path d="M 36 148 C 36 113 58 98 88 98 C 118 98 140 113 140 148 C 140 174 118 183 88 183 C 58 183 36 174 36 148 Z" fill={ROBE} {...o} />
      <Path d="M 62 132 Q 57 156 64 175 M 114 132 Q 119 156 112 175 M 88 136 L 88 180" fill="none" stroke={ROBE_HI} strokeWidth={4} strokeLinecap="round" />
      {/* tucked wing (viewer's left) */}
      <Path d="M 37 160 q 2 13 8 3 q 3 11 8 1 q 2 8 6 -3 L 50 150 Z" fill={WING} {...o} strokeWidth={5.5} />
      <Path d="M 44 122 C 30 132 27 152 34 165 L 60 161 C 52 148 52 134 56 124 Z" fill={ROBE} {...o} />
      {/* head */}
      <G transform="translate(-8.8 -10.8) scale(1.1)">
        <JudgeHead pose={pose} />
      </G>
      {/* collar band + tabs */}
      <Path d="M 56 107 Q 88 119 120 107" fill="none" stroke={INK} strokeWidth={13} strokeLinecap="round" />
      <Path d="M 56 107 Q 88 119 120 107" fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />
      <Path d="M 79 113 L 88 114 L 87 138 L 74 137 Z" fill="#FFFFFF" {...o} strokeWidth={5} />
      <Path d="M 97 113 L 88 114 L 89 138 L 102 137 Z" fill="#FFFFFF" {...o} strokeWidth={5} />
      {/* gavel wing (viewer's right) */}
      <G transform={`translate(134 126) rotate(${p.arm})`}>
        <Path d="M -12 -16 L 24 -13 Q 33 0 24 14 L -12 18 Z" fill={ROBE} {...o} />
        <Ellipse cx={34} cy={0} rx={12} ry={10.5} fill={WING} {...o} strokeWidth={6} />
        <G transform={`translate(${35 + p.gx} ${p.gy}) rotate(${p.gav - p.arm})`}>
          <Rect x={-3.8} y={-50} width={7.6} height={64} rx={3.8} fill={WOOD} {...o} strokeWidth={5.5} />
          <Rect x={-20} y={-66} width={40} height={20} rx={5.5} fill={WOOD_D} />
          <Path d="M -11 -65 L -11 -47 M 11 -65 L 11 -47" stroke={C.yellow} strokeWidth={5} />
          <Path d="M -4 -61.5 L 5 -61.5" stroke="#D99A5B" strokeWidth={3} strokeLinecap="round" />
          <Rect x={-20} y={-66} width={40} height={20} rx={5.5} fill="none" {...o} strokeWidth={6} />
          {p.swing ? <Path d="M -28 -72 Q -37 -60 -32 -46 M -39 -66 Q -45 -58 -42 -49" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" /> : null}
        </G>
        {p.gx === 0 ? (
          <>
            <Ellipse cx={36} cy={1} rx={8.6} ry={7.4} fill={WING} {...o} strokeWidth={5.5} />
            <Path d="M 33 -2 q 4 -2 7 1 M 33 3 q 4 -1.5 7 1" fill="none" stroke={HEAD_D} strokeWidth={2.6} strokeLinecap="round" />
          </>
        ) : null}
      </G>
      {p.ruffle ? (
        <>
          <Path d="M 16 58 Q 14 42 28 36 Q 32 50 16 58 Z" fill={WING} {...o} strokeWidth={5} />
          <Path d="M 18 54 L 26 41" stroke={HEAD_D} strokeWidth={2.6} strokeLinecap="round" />
        </>
      ) : null}
    </Svg>
  );
}

export const Judge = React.memo(JudgeImpl) as (p: { size: number; pose?: JudgePose }) => React.JSX.Element;
