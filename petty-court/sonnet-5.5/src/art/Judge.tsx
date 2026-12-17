// The Honorable Judge (enormous wig, tired eyes) and the Bailiff (officious, clipboard, whistle). 200x200 boxes.
import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { C } from '@/theme';
import type { Mood } from '@/types';
import { BAILIFF_FACE, shade, tint } from './faces';
import { HeadShapes } from './Avatar';

const INK = C.ink;
const WHITE = '#FFFFFF';
const SW = 4.4;
const ol = { stroke: INK, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const line = (w: number, c: string = INK) => ({
  stroke: c, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' as const,
});

const circ = (x: number, y: number, r: number) => `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
function Blob({ cs, fill, w = SW }: { cs: number[][]; fill: string; w?: number }) {
  const d = cs.map(([x, y, r]) => circ(x, y, r)).join(' ');
  return (
    <>
      <Path d={d} fill={INK} stroke={INK} strokeWidth={w * 2} strokeLinejoin="round" />
      <Path d={d} fill={fill} />
    </>
  );
}
const swirl = (x: number, y: number, r: number, flip = 1) => {
  const pts: string[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const a = (0.4 + t * 2.7 * Math.PI) * flip;
    const rad = r * (0.1 + 0.5 * t);
    pts.push(`${(x + rad * Math.cos(a)).toFixed(1)} ${(y + rad * Math.sin(a)).toFixed(1)}`);
  }
  return 'M ' + pts.join(' L ');
};

const SKIN = '#F0BE98';
const SKIN_D = shade(SKIN, 0.22);
const TEAR = '#5BC8F5';
const TONGUE = '#FF6B8A';

// --- wig geometry
const WIG_BACK = [
  [100, 44, 36], [66, 54, 26], [134, 54, 26], [50, 84, 22], [150, 84, 22], [48, 112, 20], [152, 112, 20], [54, 138, 15], [146, 138, 15],
];
const WIG_FRONT = [[79, 65, 9.5], [92, 58, 10], [108, 58, 10], [121, 65, 9.5]];
const WIG_SIDE = [[57, 104, 12], [55, 127, 12], [143, 104, 12], [145, 127, 12]];

function Wig({ part }: { part: 'back' | 'front' }) {
  const lav = '#C9C1E6';
  if (part === 'back') {
    const sw = WIG_BACK.map(([x, y, r], i) => swirl(x, y, r, i % 2 ? -1 : 1)).join(' ');
    return (
      <>
        <Blob cs={WIG_BACK} fill={WHITE} />
        {/* soft shade on the lower-right of each big curl */}
        <Path d={WIG_BACK.map(([x, y, r]) => `M ${x + r * 0.25} ${y + r * 0.88} A ${r * 0.9} ${r * 0.9} 0 0 0 ${x + r * 0.88} ${y + r * 0.1}`).join(' ')} {...line(3, lav)} />
        <Path d={sw} {...line(2.4, lav)} />
      </>
    );
  }
  const cs = [...WIG_FRONT, ...WIG_SIDE];
  return (
    <>
      <Blob cs={cs} fill={WHITE} />
      <Path d={cs.map(([x, y, r], i) => swirl(x, y, r, i % 2 ? -1 : 1)).join(' ')} {...line(2.4, lav)} />
    </>
  );
}

// --- the mood table for the judge
interface JMood {
  eye: 'open' | 'wide' | 'closed' | 'happy' | 'squint';
  lid: number; slant: number; look: number;
  browL: [number, number]; browR: [number, number]; // [lift, tilt(+ inner up)]
  mouth: 'flat' | 'o' | 'smirk' | 'slack' | 'yell' | 'frown' | 'smile' | 'laugh' | 'wavy';
  wig: [number, number, number]; // dx, dy, rotate
  flush?: boolean; tears?: boolean; zzz?: boolean; sparkle?: boolean; sweat?: boolean; lines?: boolean; blush?: boolean;
}
function jmood(m: Mood): JMood {
  switch (m) {
    case 'shock': return { eye: 'wide', lid: 0, slant: 0, look: 0, browL: [-15, 4], browR: [-15, 4], mouth: 'o', wig: [0, -7, 0], lines: true };
    case 'smug': return { eye: 'open', lid: 0.58, slant: 0, look: 3, browL: [3, -3], browR: [-8, 2], mouth: 'smirk', wig: [0, 0, 0] };
    case 'sleepy': return { eye: 'closed', lid: 1, slant: 0, look: 0, browL: [4, 2], browR: [4, 2], mouth: 'slack', wig: [-3, 3, -5], zzz: true };
    case 'angry': return { eye: 'open', lid: 0.3, slant: 5, look: 0, browL: [2, -8], browR: [2, -8], mouth: 'yell', wig: [0, 0, 0], flush: true };
    case 'sad': return { eye: 'open', lid: 0.2, slant: 0, look: 0, browL: [0, 9], browR: [0, 9], mouth: 'frown', wig: [0, 2, 0], tears: true };
    case 'proud': return { eye: 'happy', lid: 0, slant: 0, look: 0, browL: [-7, 1], browR: [-7, 1], mouth: 'smile', wig: [0, -2, 0], sparkle: true, blush: true };
    case 'laugh': return { eye: 'squint', lid: 0, slant: 0, look: 0, browL: [-6, 0], browR: [-6, 0], mouth: 'laugh', wig: [0, -3, 0], tears: true, blush: true };
    case 'sus': return { eye: 'open', lid: 0.5, slant: 1, look: 4, browL: [4, -4], browR: [-10, 1], mouth: 'wavy', wig: [0, 0, 2] };
    case 'sweat': return { eye: 'open', lid: 0.1, slant: 0, look: -3, browL: [-3, 7], browR: [-3, 7], mouth: 'wavy', wig: [0, 0, 0], sweat: true };
    case 'wink': return { eye: 'open', lid: 0.35, slant: 0, look: 0, browL: [-4, 0], browR: [3, -2], mouth: 'smirk', wig: [0, 0, 0] };
    default: return { eye: 'open', lid: 0.52, slant: 0, look: 0, browL: [1, 3], browR: [1, 3], mouth: 'flat', wig: [0, 0, 0] };
  }
}

function JEye({ x, y, side, m, wink }: { x: number; y: number; side: -1 | 1; m: JMood; wink?: boolean }) {
  if (wink || m.eye === 'happy') return <Path d={`M ${x - 10} ${y + 4} Q ${x} ${y - 11} ${x + 10} ${y + 4}`} {...line(5)} />;
  if (m.eye === 'closed') return <Path d={`M ${x - 10} ${y - 2} Q ${x} ${y + 9} ${x + 10} ${y - 2}`} {...line(4.6)} />;
  if (m.eye === 'squint') {
    return <Path d={`M ${x - side * 9} ${y - 8} L ${x + side * 7} ${y} L ${x - side * 9} ${y + 8}`} {...line(5)} />;
  }
  const wide = m.eye === 'wide';
  const rx = wide ? 12 : 10;
  const ry = wide ? 13 : 8.2;
  const lidY = y - ry + m.lid * ry * 2;
  const yl = side < 0 ? lidY - m.slant : lidY + m.slant;
  const yr = side < 0 ? lidY + m.slant : lidY - m.slant;
  return (
    <>
      <Ellipse cx={x} cy={y} rx={rx} ry={ry} fill={WHITE} stroke={INK} strokeWidth={3.6} />
      <Circle cx={x + m.look} cy={y + (wide ? 0 : 1.5)} r={wide ? 3.6 : 4.4} fill={INK} />
      <Circle cx={x + m.look + 1.4} cy={y + (wide ? -1.2 : 0)} r={1.4} fill={WHITE} />
      {m.lid > 0 || m.slant ? (
        <>
          <Path d={`M ${x - rx - 2} ${y - ry - 3} L ${x + rx + 2} ${y - ry - 3} L ${x + rx + 2} ${yr} L ${x - rx - 2} ${yl} Z`} fill={SKIN} />
          <Path d={`M ${x - rx} ${yl} L ${x + rx} ${yr}`} {...line(4)} />
        </>
      ) : null}
      {/* tired bag */}
      {!wide && m.eye === 'open' && <Path d={`M ${x - 9} ${y + ry + 4} Q ${x} ${y + ry + 10} ${x + 9} ${y + ry + 4}`} {...line(2.6, SKIN_D)} />}
    </>
  );
}

/** giant bushy brow: a row of fluffy circles along a line */
function JBrow({ cx, cy, side, lift, tilt }: { cx: number; cy: number; side: -1 | 1; lift: number; tilt: number }) {
  const cs: number[][] = [];
  for (let i = 0; i < 5; i++) {
    const t = (i - 2) / 2; // -1..1 ; for left brow inner end is t=+1
    const inner = side < 0 ? t : -t;
    const x = cx + t * 17.5;
    const y = cy + lift - inner * tilt * 0.9 + (1 - Math.abs(t)) * -3;
    const r = 9.2 - Math.abs(t) * 2.4;
    cs.push([x, y, r]);
  }
  const hairs = cs.map(([x, y, r]) => `M ${x - r * 0.3} ${y + r * 0.3} q ${r * 0.3} ${-r * 0.6} ${r * 0.7} ${-r * 0.5}`).join(' ');
  return (
    <>
      <Blob cs={cs} fill="#D9D2EE" w={3.8} />
      <Path d={hairs} {...line(2.2, '#8E80B6')} />
    </>
  );
}

function JMouth({ m }: { m: JMood }) {
  const y = 140;
  switch (m.mouth) {
    case 'o':
      return (
        <>
          <Ellipse cx={100} cy={y + 2} rx={9} ry={12} fill={INK} />
          <Ellipse cx={100} cy={y + 8} rx={5} ry={3.6} fill={TONGUE} />
        </>
      );
    case 'smirk':
      return <Path d={`M 88 ${y} Q 100 ${y + 5} 114 ${y - 8}`} {...line(4.4)} />;
    case 'slack':
      return (
        <>
          <Ellipse cx={100} cy={y + 2} rx={8} ry={7} fill={INK} />
          <Path d={`M 106 ${y + 6} Q 109 ${y + 15} 106 ${y + 19}`} {...line(3, TEAR)} />
        </>
      );
    case 'yell':
      return (
        <>
          <Path d={`M 82 ${y - 6} Q 100 ${y - 2} 118 ${y - 6} Q 116 ${y + 16} 100 ${y + 16} Q 84 ${y + 16} 82 ${y - 6} Z`} fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <Path d={`M 85 ${y - 4} Q 100 ${y} 115 ${y - 4} L 114 ${y + 3} Q 100 ${y + 7} 86 ${y + 3} Z`} fill={WHITE} />
          <Ellipse cx={100} cy={y + 11} rx={8} ry={3.6} fill={TONGUE} />
        </>
      );
    case 'frown':
      return <Path d={`M 86 ${y + 6} Q 100 ${y - 8} 114 ${y + 6}`} {...line(4.4)} />;
    case 'smile':
      return <Path d={`M 84 ${y - 4} Q 100 ${y + 16} 116 ${y - 4} Q 100 ${y} 84 ${y - 4} Z`} fill={INK} stroke={INK} strokeWidth={3.4} strokeLinejoin="round" />;
    case 'laugh':
      return (
        <>
          <Path d={`M 82 ${y - 6} Q 100 ${y - 2} 118 ${y - 6} Q 116 ${y + 16} 100 ${y + 16} Q 84 ${y + 16} 82 ${y - 6} Z`} fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <Ellipse cx={100} cy={y + 11} rx={9} ry={4} fill={TONGUE} />
        </>
      );
    case 'wavy':
      return <Path d={`M 86 ${y + 2} Q 91 ${y - 3} 96 ${y + 2} T 106 ${y + 2} T 114 ${y}`} {...line(4)} />;
    default:
      return <Path d={`M 88 ${y + 2} Q 100 ${y - 3} 112 ${y + 2}`} {...line(4.4)} />;
  }
}

const sparkle = (x: number, y: number, s: number) =>
  `M ${x} ${y - s} Q ${x} ${y} ${x + s} ${y} Q ${x} ${y} ${x} ${y + s} Q ${x} ${y} ${x - s} ${y} Q ${x} ${y} ${x} ${y - s} Z`;

function Robe() {
  const robe = '#2E1D45';
  return (
    <>
      <Path d="M 16 200 L 22 170 C 28 154 54 146 80 143 L 120 143 C 146 146 172 154 178 170 L 184 200 Z" fill={robe} {...ol} />
      <Path d="M 30 176 C 36 164 52 158 68 154" {...line(3.4, '#4A3270')} />
      <Path d="M 170 176 C 164 164 148 158 132 154" {...line(3.4, '#4A3270')} />
      {/* gold-trimmed opening */}
      <Path d="M 80 143 L 100 196 L 120 143" {...line(10)} />
      <Path d="M 80 143 L 100 196 L 120 143" {...line(5, C.gold)} />
      {/* jabot */}
      <Path d="M 84 145 Q 100 154 116 145 L 120 172 Q 116 180 110 174 Q 105 182 100 175 Q 95 182 90 174 Q 84 180 80 172 Z" fill={WHITE} {...ol} strokeWidth={3.6} />
      <Path d="M 92 154 L 91 170 M 100 156 L 100 172 M 108 154 L 109 170" {...line(2.4, '#B9B0DA')} />
      <Path d="M 86 164 Q 100 172 114 164" {...line(2.4, '#B9B0DA')} />
    </>
  );
}

function Bench() {
  return (
    <>
      <Rect x={-2} y={176} width={204} height={30} fill="#8B5A2B" stroke={INK} strokeWidth={SW} />
      <Rect x={-2} y={176} width={204} height={9} fill={C.gold} stroke={INK} strokeWidth={SW} />
      <Path d="M 34 187 V 204 M 84 187 V 204 M 134 187 V 204 M 184 187 V 204" {...line(2.6, '#5E3A18')} />
      <Path d="M 6 181 H 40" {...line(2.4, WHITE)} strokeOpacity={0.6} />
    </>
  );
}
function Gavel() {
  return (
    <>
      <Rect x={136} y={168.5} width={38} height={8} rx={3} fill="#5E3A18" {...ol} strokeWidth={3.4} />
      <Path d="M 156 160 L 180 140" {...line(10.5)} />
      <Path d="M 156 160 L 180 140" {...line(6, '#C98A4B')} />
      <G transform="rotate(-22 152 160)">
        <Rect x={134} y={149} width={36} height={22} rx={6} fill="#B5733A" {...ol} />
        <Rect x={138} y={149} width={5} height={22} fill={C.gold} stroke={INK} strokeWidth={2.4} />
        <Rect x={161} y={149} width={5} height={22} fill={C.gold} stroke={INK} strokeWidth={2.4} />
        <Path d="M 148 155 L 156 155" {...line(2.4, '#E8B070')} />
      </G>
    </>
  );
}

export function JudgeShapes({ mood = 'neutral', bench = true }: { mood?: Mood; bench?: boolean }) {
  const m = jmood(mood);
  const [wx, wy, wr] = m.wig;
  const tilt = mood === 'sleepy' ? 'rotate(3 100 150)' : '';
  return (
    <G>
      <Robe />
      <G transform={tilt}>
        <G transform={`translate(${wx} ${wy}) rotate(${wr} 100 80)`}>
          <Wig part="back" />
        </G>
        {/* face */}
        <Path d="M 68 82 C 68 70 132 70 132 82 L 136 114 C 136 140 120 154 100 154 C 80 154 64 140 64 114 Z" fill={SKIN} {...ol} />
        <Path d="M 124 92 C 133 106 131 134 114 150 C 124 134 126 112 124 92 Z" fill={SKIN_D} fillOpacity={0.45} />
        {(m.flush || m.blush) && (
          <Path d="M 68 124 a 9 5 0 1 0 18 0 a 9 5 0 1 0 -18 0 M 114 124 a 9 5 0 1 0 18 0 a 9 5 0 1 0 -18 0" fill={m.flush ? C.red : '#FF6F91'} fillOpacity={m.flush ? 0.5 : 0.45} />
        )}
        {/* nose */}
        <Ellipse cx={100} cy={122} rx={11} ry={8.5} fill={shade(SKIN, 0.1)} stroke={INK} strokeWidth={3.2} />
        <Path d="M 94 118 Q 96 115 99 115" {...line(2.4, tint(SKIN, 0.6))} />
        <JMouth m={m} />
        <JEye x={82} y={106} side={-1} m={m} />
        <JEye x={118} y={106} side={1} m={m} wink={mood === 'wink'} />
        <G transform={`translate(${wx} ${wy}) rotate(${wr} 100 80)`}>
          <Wig part="front" />
        </G>
        <JBrow cx={81} cy={89} side={-1} lift={m.browL[0]} tilt={m.browL[1]} />
        <JBrow cx={119} cy={89} side={1} lift={m.browR[0]} tilt={m.browR[1]} />
        {m.tears && (
          <>
            <Path d="M 72 120 C 70 126 66 129 66 134 A 6 6 0 0 0 78 134 C 78 129 74 126 72 120 Z" fill={TEAR} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
            {mood === 'laugh' && <Path d="M 128 120 C 130 126 134 129 134 134 A 6 6 0 0 1 122 134 C 122 129 126 126 128 120 Z" fill={TEAR} stroke={INK} strokeWidth={3} strokeLinejoin="round" />}
          </>
        )}
        {m.sweat && <Path d="M 142 76 C 139 84 134 88 134 94 A 8 8 0 0 0 150 94 C 150 88 145 84 142 76 Z" fill={TEAR} stroke={INK} strokeWidth={3} strokeLinejoin="round" />}
      </G>
      {m.lines && (
        <>
          <Path d="M 24 40 L 8 28 M 20 62 L 2 58 M 176 40 L 192 28 M 180 62 L 198 58" {...line(8)} />
          <Path d="M 24 40 L 8 28 M 20 62 L 2 58 M 176 40 L 192 28 M 180 62 L 198 58" {...line(4, WHITE)} />
        </>
      )}
      {m.zzz && (
        <>
          <Path d="M 150 40 h 14 l -14 16 h 14 M 168 14 h 20 l -20 22 h 20" {...line(9)} />
          <Path d="M 150 40 h 14 l -14 16 h 14 M 168 14 h 20 l -20 22 h 20" {...line(4.4, WHITE)} />
        </>
      )}
      {m.sparkle && <Path d={sparkle(166, 56, 17) + ' ' + sparkle(184, 86, 9) + ' ' + sparkle(30, 70, 10)} fill={C.gold} stroke={INK} strokeWidth={3} strokeLinejoin="round" />}
      {bench && (
        <>
          <Bench />
          <Gavel />
        </>
      )}
    </G>
  );
}

export const Judge = React.memo(function Judge({ mood = 'neutral', size = 160, bench = true }: { mood?: Mood; size?: number; bench?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <JudgeShapes mood={mood} bench={bench} />
    </Svg>
  );
});

// ------------------------------------------------------------------ bailiff
export function BailiffShapes({ mood = 'neutral' }: { mood?: Mood }) {
  const navy = '#2B3A6B';
  const bs = { stroke: INK, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <G>
      {/* body */}
      <Path d="M 22 204 L 28 166 C 34 146 60 138 84 135 L 116 135 C 140 138 166 146 172 166 L 178 204 Z" fill={navy} {...bs} />
      <Path d="M 36 180 C 40 166 52 160 66 156" {...line(3.4, tint(navy, 0.3))} />
      {/* shirt + tie */}
      <Path d="M 82 136 L 100 166 L 118 136 L 108 132 L 100 140 L 92 132 Z" fill="#CFE3FF" {...bs} strokeWidth={3.4} />
      <Path d="M 96 142 L 104 142 L 107 176 L 100 184 L 93 176 Z" fill={C.red} {...bs} strokeWidth={3.4} />
      <Path d="M 95 150 L 105 158" {...line(2.6, C.red2)} />
      {/* epaulettes + badge + buttons */}
      <Rect x={36} y={148} width={32} height={11} rx={3} fill={C.gold} stroke={INK} strokeWidth={3.4} transform="rotate(-18 52 153)" />
      <Rect x={132} y={148} width={32} height={11} rx={3} fill={C.gold} stroke={INK} strokeWidth={3.4} transform="rotate(18 148 153)" />
      <Path d="M 142 166 L 145.6 173 L 153.5 174.2 L 147.7 179.6 L 149.2 187.5 L 142 183.7 L 134.8 187.5 L 136.3 179.6 L 130.5 174.2 L 138.4 173 Z" fill={C.gold} {...bs} strokeWidth={3} />
      <Circle cx={86} cy={188} r={4.2} fill={C.gold} stroke={INK} strokeWidth={2.8} />
      <Circle cx={114} cy={188} r={4.2} fill={C.gold} stroke={INK} strokeWidth={2.8} />
      {/* whistle on a lanyard */}
      <Path d="M 82 138 C 70 156 74 176 90 184" {...line(7)} />
      <Path d="M 82 138 C 70 156 74 176 90 184" {...line(3, C.gold)} />
      <Path d="M 83 182 h 20 q 8 0 8 7 q 0 7 -8 7 h -20 z" fill="#E8E8F0" {...bs} strokeWidth={3.2} />
      <Circle cx={100} cy={189} r={2.2} fill={INK} />
      {/* head */}
      <G transform="translate(25 4) scale(1.5)">
        <HeadShapes face={BAILIFF_FACE} mood={mood} />
      </G>
      {/* clipboard held to the chest */}
      <G transform="rotate(-8 44 160)">
        <Rect x={14} y={126} width={52} height={68} rx={6} fill="#B5733A" {...bs} />
        <Rect x={20} y={136} width={40} height={52} rx={2} fill={C.paper} stroke={INK} strokeWidth={2.8} />
        <Path d="M 26 146 H 54 M 26 154 H 54 M 26 162 H 46 M 26 170 H 54" {...line(2.4, '#8A74AE')} />
        <Path d="M 26 178 l 4 4 l 8 -9" {...line(3.4, C.green2)} />
        <Rect x={29} y={120} width={22} height={13} rx={4} fill="#D8D8E4" {...bs} strokeWidth={3.2} />
      </G>
      {/* hand gripping the clipboard */}
      <Ellipse cx={66} cy={182} rx={9.5} ry={8} fill={BAILIFF_FACE.skin} {...bs} strokeWidth={3.4} />
    </G>
  );
}

export const Bailiff = React.memo(function Bailiff({ mood = 'neutral', size = 160 }: { mood?: Mood; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <BailiffShapes mood={mood} />
    </Svg>
  );
});
