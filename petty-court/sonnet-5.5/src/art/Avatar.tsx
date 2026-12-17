// Flat sticker avatars. Everything is drawn with a handful of react-native-svg primitives, no gradients,
// so 20+ of them on one screen stay cheap.
//
// Coordinate systems:
//   head space  - head centre ~(50,52), skull spans x 23..77, y 24..80. Hair, hats and face features live here.
//   avatar space - the final 100x100 box. A <G transform> maps head space into it (bust: smaller + shoulders,
//   otherwise bigger head + neck stub).
import React from 'react';
import Svg, { ClipPath, Circle, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import { C } from '@/theme';
import type { Mood, PersonId } from '@/types';
import { FACES, mix, shade, tint, type FaceSpec, type HeadShape } from './faces';

const INK = C.ink;
const WHITE = '#FFFFFF';
const SW = 3.1; // head-space outline width

const ol = { stroke: INK, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const line = (w: number, c: string = INK) => ({
  stroke: c, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' as const,
});

// ------------------------------------------------------------------ head shapes
const HEAD: Record<HeadShape, string> = {
  round: 'M 50 25 C 66 25 77 37 77 52 C 77 68 66 79 50 79 C 34 79 23 68 23 52 C 23 37 34 25 50 25 Z',
  oval: 'M 50 23 C 66 23 75 36 75 52 C 75 69 65 81 50 81 C 35 81 25 69 25 52 C 25 36 34 23 50 23 Z',
  square: 'M 38 25 L 62 25 Q 76 25 76 39 L 76 61 Q 76 80 58 80 L 42 80 Q 24 80 24 61 L 24 39 Q 24 25 38 25 Z',
  heart: 'M 50 25 C 68 25 78 36 78 49 C 78 64 66 79 50 82 C 34 79 22 64 22 49 C 22 36 32 25 50 25 Z',
};
const EAR_X: Record<HeadShape, number> = { round: 23.5, oval: 25.5, square: 24.5, heart: 22.5 };

// highest y (head space) that a hair/hat style reaches: used to shrink the head so tall hair never gets cropped
const TOP_Y: Record<string, number> = {
  bald: 24, buzz: 22, short: 15, spiky: 6, swoop: 8, sidepart: 13, bob: 14, long: 12, puff: 3, bunBraids: 3,
  asym: 12, curly: 4, coils: 11, pony: 14,
};

function blobD(cs: number[][]) {
  return cs.map(([x, y, r]) => `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`).join(' ');
}
/** union of circles with a single clean outline: ink pass, then colour pass */
function Blob({ cs, fill }: { cs: number[][]; fill: string }) {
  const d = blobD(cs);
  return (
    <>
      <Path d={d} fill={INK} stroke={INK} strokeWidth={SW * 2} strokeLinejoin="round" />
      <Path d={d} fill={fill} />
    </>
  );
}

// ------------------------------------------------------------------ hair
function hairLayers(f: FaceSpec): { back: React.ReactNode; front: React.ReactNode; over: React.ReactNode } {
  const hc = f.hairColor;
  const hl = tint(hc, 0.3);
  const hd = shade(hc, 0.3);
  const none = null;
  switch (f.hair) {
    case 'bald':
      return { back: none, front: none, over: none };
    case 'buzz':
      return {
        back: none,
        front: (
          <>
            <Path d="M 23.5 46 C 21 31 33 22 50 22 C 67 22 79 31 76.5 46 C 74 42 71 38 66 35.5 C 58 33 42 33 34 35.5 C 29 38 26 42 23.5 46 Z" fill={hc} {...ol} />
            <Path d="M 33 28 Q 41 24 50 24" {...line(2, hl)} />
          </>
        ),
        over: none,
      };
    case 'short':
      return {
        back: none,
        front: (
          <>
            <Path d="M 21.5 49 C 18.5 31 31 14.5 50 14.5 C 69 14.5 81.5 31 78.5 49 C 76 43 73 39 69 37 C 62 41 54 37 48 31.5 C 44 38 36 40.5 30 38 C 26 40 23.5 44 21.5 49 Z" fill={hc} {...ol} />
            <Path d="M 33 24 Q 41 18.5 51 18.5" {...line(2.4, hl)} />
          </>
        ),
        over: none,
      };
    case 'spiky':
      return {
        back: none,
        front: (
          <>
            <Path d="M 22 51 L 13 41 L 23 38.5 L 14 25 L 28 29 L 25 13 L 38 22 L 42 6 L 52 19 L 62 7 L 66 22 L 80 14 L 76 30 L 89 33 L 78 42 L 80 51 C 77 44 73 38.5 68 36.5 C 60 41 52 36 47 31 C 43 38.5 34 41 29 38.5 C 25 41 23 45 22 51 Z" fill={hc} {...ol} />
            <Path d="M 31 27 L 29 19 M 45 21 L 44 13 M 58 21 L 62 14" {...line(2.2, hl)} />
          </>
        ),
        over: none,
      };
    case 'swoop':
      return {
        back: none,
        front: (
          <>
            <Path d="M 21.5 50 C 16 33 26 16 44 14 C 46 8 55 6 58 12 C 62 9 68 11 69 16 C 78 20 84 33 78.5 50 C 77 44 75 40 71 38 C 63 43 52 40 45 31 C 44 39 37 43 31 41 C 26 43 23 46 21.5 50 Z" fill={hc} {...ol} />
            <Path d="M 52 40 Q 58 43 64 41 M 33 22 Q 40 16 48 17" {...line(2.2, hl)} />
          </>
        ),
        over: none,
      };
    case 'sidepart':
      return {
        back: none,
        front: (
          <>
            <Path d="M 21.5 50 C 17.5 30 30 13 50 13 C 69 13 81 28 78.5 48 C 77.5 43 75.5 39.5 72 37.5 C 62 38.5 45 33 37 23.5 C 35 32 31 38 26 42 C 24 44 22.5 47 21.5 50 Z" fill={hc} {...ol} />
            <Path d="M 37 23.5 C 35 19 31.5 17.5 28 17.5" {...line(2, hd)} />
            <Path d="M 46 19 Q 58 20 68 27" {...line(2.4, hl)} />
          </>
        ),
        over: none,
      };
    case 'bob':
      return {
        back: (
          <>
            <Path d="M 50 14 C 30 14 17 30 17 52 C 17 66 18 74 22 81 C 28 85 34 83 38 79 L 62 79 C 66 83 72 85 78 81 C 82 74 83 66 83 52 C 83 30 70 14 50 14 Z" fill={hc} {...ol} />
            <Path d="M 22 66 Q 22 74 26 78" {...line(2.2, hl)} />
          </>
        ),
        front: (
          <>
            <Path d="M 21 50 C 19 30 31 16 50 16 C 69 16 81 30 79 50 C 76 44 72 39 66 37 C 61 43 55 44 50 35 C 45 44 39 43 34 37 C 28 39 24 44 21 50 Z" fill={hc} {...ol} />
            <Path d="M 33 24 Q 41 19 50 19" {...line(2.4, hl)} />
          </>
        ),
        over: none,
      };
    case 'long':
      return {
        back: (
          <>
            <Path d="M 50 12 C 28 12 16 30 17 52 C 18 70 14 86 20 99 L 38 99 C 36 90 34 84 32 77 L 68 77 C 66 84 64 90 62 99 L 80 99 C 86 86 82 70 83 52 C 84 30 72 12 50 12 Z" fill={hc} {...ol} />
            <Path d="M 22 60 Q 21 76 24 90 M 78 60 Q 79 76 76 90" {...line(2.2, hl)} />
          </>
        ),
        front: (
          <>
            <Path d="M 21 54 C 18 31 31 15.5 50 15.5 C 69 15.5 82 31 79 54 C 77 46 74 40 68 36 C 62 42 56 42 50 31 C 44 42 38 42 32 36 C 26 40 23 46 21 54 Z" fill={hc} {...ol} />
            <Path d="M 50 17 L 50 31" {...line(2, hd)} />
            <Path d="M 33 24 Q 40 19 47 19" {...line(2.4, hl)} />
          </>
        ),
        over: none,
      };
    case 'puff':
      return {
        back: <Blob cs={[[50, 22, 21], [29, 28, 14.5], [71, 28, 14.5], [38, 13, 12.5], [62, 13, 12.5], [20, 44, 10], [80, 44, 10], [50, 9, 9]]} fill={hc} />,
        front: (
          <>
            <Path d="M 19.5 48 C 17 28 34 19.5 50 19.5 C 66 19.5 83 28 80.5 48 C 75 40 63 37 50 37 C 37 37 25 40 19.5 48 Z" fill={hc} />
            <Path d="M 24 46.5 C 29 40 38 37 50 37 C 62 37 71 40 76 46.5" {...line(SW)} />
            <Path d="M 30 22 Q 36 16 44 15 M 60 14 Q 68 15 72 22" {...line(2.2, hl)} />
          </>
        ),
        over: none,
      };
    case 'bunBraids':
      return {
        back: (
          <>
            <Circle cx={50} cy={14} r={12} fill={hc} {...ol} />
            <Path d="M 42.5 15 L 46 11.5 L 49.5 15 L 53 11.5 L 56.5 15 M 43.5 19 L 47 15.5 L 50.5 19 L 54 15.5 L 57.5 19" {...line(1.9, hd)} />
          </>
        ),
        front: (
          <>
            <Path d="M 21.5 49 C 19.5 31 31 20.5 50 20.5 C 69 20.5 80.5 31 78.5 49 C 76.5 43 72 38 66 36 C 60 40 56 39 50 32.5 C 44 39 40 40 34 36 C 28 38 24 43 21.5 49 Z" fill={hc} {...ol} />
            <Path d="M 50 21.5 L 50 32" {...line(1.8, hd)} />
            <Path d="M 40.5 22.5 Q 50 28.5 59.5 22.5" {...line(5.6)} />
            <Path d="M 40.5 22.5 Q 50 28.5 59.5 22.5" {...line(2.6, f.hairTip ?? C.pink)} />
          </>
        ),
        over: none,
      };
    case 'asym':
      return {
        back: none,
        front: (
          <>
            {/* shaved side (viewer-left): short darker fuzz */}
            <Path d="M 21.5 50 C 19.5 36 25 25 35 20 L 36 36 C 30 38 25 43 21.5 50 Z" fill={hd} {...ol} />
          </>
        ),
        over: (
          <>
            {/* long dyed swoop sweeping down the viewer-right side */}
            <Path d="M 33 21 C 38 13 52 11 63 14 C 76 18 84 30 81.5 48 L 84 68 C 84.5 76 77 79 72.5 74 C 75.5 66 75 56 70 50 C 63 47 48 43 38 36 C 35 31 33 26 33 21 Z" fill={hc} {...ol} />
            <Path d="M 73 60 C 75 56 72 51 70 50 C 76 52 79 58 79 66 C 79 72 76 76 72.5 74 C 74 70 75 66 73 60 Z" fill={f.hairTip ?? hc} />
            <Path d="M 42 19 Q 56 15 66 21 M 50 36 Q 60 42 69 46" {...line(2.2, hl)} />
          </>
        ),
      };
    case 'curly':
      return {
        back: <Blob cs={[[50, 20, 17], [32, 24, 12], [68, 24, 12], [22, 40, 9], [78, 40, 9], [41, 12, 10], [59, 12, 10], [24, 52, 5.5], [76, 52, 5.5]]} fill={hc} />,
        front: (
          <>
            <Path d="M 20.5 48 C 18 28 34 20 50 20 C 66 20 82 28 79.5 48 C 74 40 63 37 50 37 C 37 37 26 40 20.5 48 Z" fill={hc} />
            <Path d="M 24 46.5 C 29 40 38 37 50 37 C 62 37 71 40 76 46.5" {...line(SW)} />
            <Path d="M 32 21 Q 38 16 45 16 M 58 16 Q 64 16 70 21" {...line(2.2, hl)} />
          </>
        ),
        over: none,
      };
    case 'coils':
      return {
        back: <Blob cs={[[26, 40, 7], [27, 30, 7], [34, 22, 7], [44, 18, 7], [56, 18, 7], [66, 22, 7], [73, 30, 7], [74, 40, 7], [50, 24, 12]]} fill={hc} />,
        front: (
          <>
            <Path d="M 21.5 46 C 19 30 33 22 50 22 C 67 22 81 30 78.5 46 C 73 40 63 37.5 50 37.5 C 37 37.5 27 40 21.5 46 Z" fill={hc} />
            <Path d="M 24.5 46 C 30 40 38 37.5 50 37.5 C 62 37.5 70 40 75.5 46" {...line(SW)} />
            <Path d="M 34 24.5 Q 40 21 46 21 M 58 21 Q 64 21 70 25" {...line(2.2, hl)} />
          </>
        ),
        over: none,
      };
    case 'pony':
      return {
        back: (
          <>
            <Path d="M 68 24 C 84 14 98 26 92 44 C 90 54 84 60 86 72 C 78 66 76 56 78 48 C 80 40 76 34 68 34 Z" fill={hc} {...ol} />
          </>
        ),
        front: (
          <>
            <Path d="M 21.5 49 C 18.5 31 31 14.5 50 14.5 C 69 14.5 81.5 31 78.5 49 C 76 43 73 39 69 37 C 62 41 54 37 48 31.5 C 44 38 36 40.5 30 38 C 26 40 23.5 44 21.5 49 Z" fill={hc} {...ol} />
            <Path d="M 33 24 Q 41 18.5 51 18.5" {...line(2.4, hl)} />
            <Circle cx={74} cy={29} r={4.2} fill={f.hairTip ?? C.pink} {...ol} strokeWidth={2.4} />
          </>
        ),
        over: none,
      };
  }
}

// ------------------------------------------------------------------ eyes, brows, mouths
type EyeKind = 'open' | 'wide' | 'happy' | 'sleep' | 'squint';
interface EyeOpts { kind: EyeKind; lid: number; slant: number; look: number; sz: number; shiny?: boolean }

function Eye({ f, x, y, side, o }: { f: FaceSpec; x: number; y: number; side: -1 | 1; o: EyeOpts }) {
  const { kind } = o;
  if (kind === 'happy') return <Path d={`M ${x - 5.4} ${y + 2.4} Q ${x} ${y - 6.2} ${x + 5.4} ${y + 2.4}`} {...line(3)} />;
  if (kind === 'sleep') return <Path d={`M ${x - 5.4} ${y - 1.2} Q ${x} ${y + 5.2} ${x + 5.4} ${y - 1.2}`} {...line(2.9)} />;
  if (kind === 'squint') {
    const s = side; // left eye ">" , right eye "<"
    return <Path d={`M ${x - s * 4.6} ${y - 4.2} L ${x + s * 3.6} ${y + 0.2} L ${x - s * 4.6} ${y + 4.4}`} {...line(3.2)} />;
  }
  const sz = o.sz;
  let body: React.ReactNode;
  if (kind === 'wide') {
    body = (
      <>
        <Ellipse cx={x} cy={y} rx={6.4} ry={7} fill={WHITE} stroke={INK} strokeWidth={2.4} />
        <Circle cx={x + o.look} cy={y + 0.4} r={2.3} fill={INK} />
        <Circle cx={x + o.look + 0.7} cy={y - 0.5} r={0.8} fill={WHITE} />
      </>
    );
  } else if (f.eyes === 'big') {
    body = (
      <>
        <Ellipse cx={x} cy={y} rx={5.6 * sz} ry={6.2 * sz} fill={WHITE} stroke={INK} strokeWidth={2.3} />
        <Circle cx={x + o.look} cy={y + 0.6} r={3.1 * sz} fill={INK} />
        <Circle cx={x + o.look + 1} cy={y - 0.8} r={1.1 * sz} fill={WHITE} />
      </>
    );
  } else if (f.eyes === 'sparkle') {
    body = (
      <>
        <Ellipse cx={x + o.look * 0.5} cy={y} rx={4.8 * sz} ry={6 * sz} fill={INK} />
        <Circle cx={x + o.look * 0.5 - 1.5} cy={y - 2.2} r={2 * sz} fill={WHITE} />
        <Circle cx={x + o.look * 0.5 + 1.8} cy={y + 2.2} r={1 * sz} fill={WHITE} />
      </>
    );
  } else if (f.eyes === 'beady') {
    body = <Circle cx={x + o.look * 0.6} cy={y} r={2.7 * sz} fill={INK} />;
  } else {
    body = (
      <>
        <Ellipse cx={x + o.look * 0.5} cy={y} rx={3.5 * sz} ry={4.6 * sz} fill={INK} />
        <Circle cx={x + o.look * 0.5 + 1.1} cy={y - 1.6} r={1.3 * sz} fill={WHITE} />
        {o.shiny && <Circle cx={x + o.look * 0.5 - 1.2} cy={y + 1.8} r={0.8} fill={WHITE} />}
      </>
    );
  }
  let lid: React.ReactNode = null;
  if (o.lid > 0 || o.slant) {
    const top = y - 7.5;
    const yl = y - 5.2 + o.lid * 10;
    const yOuter = yl - o.slant;
    const yInner = yl + o.slant;
    const yLeft = side < 0 ? yOuter : yInner;
    const yRight = side < 0 ? yInner : yOuter;
    const w = 7.2;
    lid = (
      <>
        <Path d={`M ${x - w} ${top} L ${x + w} ${top} L ${x + w} ${yRight} L ${x - w} ${yLeft} Z`} fill={f.skin} />
        <Path d={`M ${x - w + 0.6} ${yLeft} L ${x + w - 0.6} ${yRight}`} {...line(2.7)} />
      </>
    );
  }
  return (
    <>
      {body}
      {lid}
    </>
  );
}

interface BrowOpts { lift: number; tilt: number; arch: number }
const BROW_LEN = { soft: 12, thick: 13, thin: 12, bushy: 14.5, arch: 13.5 };
const BROW_W = { soft: 3.1, thick: 4.8, thin: 2.3, bushy: 5.4, arch: 3.6 };
const BROW_ARCH = { soft: 1.4, thick: 0.8, thin: 1.2, bushy: 1.4, arch: 4 };
function browD(f: FaceSpec, x: number, y: number, side: -1 | 1, o: BrowOpts) {
  const half = BROW_LEN[f.brows] / 2;
  const xo = x + side * half;
  const xi = x - side * half;
  const yi = y + o.lift - o.tilt;
  const yo = y + o.lift + o.tilt * 0.4;
  const yc = (yi + yo) / 2 - BROW_ARCH[f.brows] - o.arch;
  return `M ${xo} ${yo} Q ${x} ${yc} ${xi} ${yi}`;
}

const TONGUE = '#FF6B8A';
const TEAR = '#5BC8F5';

function Mouth({ f, mood, y0 }: { f: FaceSpec; mood: Mood; y0: number }) {
  const lip = f.lips;
  const T = (d: string, w = 3) => <Path d={d} {...line(w, lip ?? INK)} />;
  const m = f.deadpan && mood !== 'sleepy' ? 'flat' : mood;
  const dy = y0 - 68; // shift for mustache faces
  const P = (s: string) => s.replace(/\{y(-?[\d.]+)\}/g, (_: string, n: string) => String(68 + Number(n) + dy));
  switch (m) {
    case 'shock':
      return (
        <>
          <Ellipse cx={50} cy={70 + dy} rx={5.2} ry={7} fill={INK} />
          <Ellipse cx={50} cy={73.6 + dy} rx={3} ry={2.2} fill={TONGUE} />
        </>
      );
    case 'laugh':
      return (
        <>
          <Path d={P('M 37 {y-6} Q 50 {y-2} 63 {y-6} Q 62 {y12} 50 {y12} Q 38 {y12} 37 {y-6} Z')} fill={INK} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
          <Path d={P('M 39.2 {y-4.6} Q 50 {y-0.8} 60.8 {y-4.6} L 60.2 {y-0.6} Q 50 {y3} 39.8 {y-0.6} Z')} fill={WHITE} />
          <Ellipse cx={50} cy={76 + dy} rx={6} ry={3.2} fill={TONGUE} />
        </>
      );
    case 'sad':
      return T(P('M 42.5 {y4} Q 50 {y-4.5} 57.5 {y4}'));
    case 'angry':
      return (
        <>
          <Rect x={41} y={64.5 + dy} width={18} height={8.5} rx={2.6} fill={WHITE} stroke={INK} strokeWidth={2.6} />
          <Path d={P('M 41 {y1.5} L 59 {y1.5} M 47 {y-3.5} L 47 {y5} M 53 {y-3.5} L 53 {y5}')} {...line(1.6)} />
        </>
      );
    case 'sleepy':
      return <Ellipse cx={50} cy={69.5 + dy} rx={3} ry={3.8} fill={INK} />;
    case 'proud':
      return <Path d={P('M 39.5 {y-4} Q 50 {y11} 60.5 {y-4} Q 50 {y-1.5} 39.5 {y-4} Z')} fill={lip ?? INK} stroke={lip ?? INK} strokeWidth={2.2} strokeLinejoin="round" />;
    case 'sweat':
      return <Path d={P('M 40.5 {y2.5} L 44.2 {y-0.5} L 47.8 {y2.5} L 51.4 {y-0.5} L 55 {y2.5} L 58.5 {y-0.5}')} {...line(2.7)} />;
    case 'wink':
      return (
        <>
          <Path d={P('M 41 {y-4.5} Q 50 {y-3.5} 59 {y-4.5} Q 58 {y6} 50 {y6} Q 42 {y6} 41 {y-4.5} Z')} fill={INK} stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
          <Ellipse cx={51} cy={73.2 + dy} rx={3.4} ry={2} fill={TONGUE} />
        </>
      );
    case 'smug':
      return <Path d={P('M 42.5 {y1.2} Q 49 {y3.2} 58 {y-3.5}')} {...line(3, lip ?? INK)} />;
    case 'sus':
      return <Path d={P('M 42 {y1.5} Q 46.5 {y-0.5} 50 {y1.5} T 58 {y0.5}')} {...line(2.8)} />;
    default:
  }
  switch (f.mouth) {
    case 'flat':
      return <Path d={P('M 43.5 {y1} L 56.5 {y1}')} {...line(3.2)} />;
    case 'smirk':
      return <Path d={P('M 43 {y1} Q 50 {y3} 57.5 {y-3}')} {...line(3, lip ?? INK)} />;
    case 'cat':
      return <Path d={P('M 43 {y-1.5} Q 46.5 {y4} 50 {y-1} Q 53.5 {y4} 57 {y-1.5}')} {...line(2.8, lip ?? INK)} />;
    case 'open':
      return (
        <>
          <Path d={P('M 42 {y-3.5} Q 50 {y-2.5} 58 {y-3.5} Q 57 {y6} 50 {y6} Q 43 {y6} 42 {y-3.5} Z')} fill={INK} stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
          <Ellipse cx={50} cy={73.4 + dy} rx={3.6} ry={2} fill={TONGUE} />
        </>
      );
    case 'grin':
      return (
        <>
          <Path d={P('M 37.5 {y-5} Q 50 {y-3} 62.5 {y-5} Q 62 {y11} 50 {y11} Q 38 {y11} 37.5 {y-5} Z')} fill={INK} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
          <Path d={P('M 39.5 {y-3.6} Q 50 {y-1.8} 60.5 {y-3.6} L 60.2 {y1.6} Q 50 {y3.4} 39.8 {y1.6} Z')} fill={WHITE} />
          <Ellipse cx={50} cy={75 + dy} rx={6.2} ry={3.1} fill={TONGUE} />
        </>
      );
    case 'rascal':
      return (
        <>
          <Path d={P('M 40 {y-4} Q 51 {y-2} 61.5 {y-6.5} Q 60 {y8} 50 {y7} Q 41 {y5.5} 40 {y-4} Z')} fill={INK} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
          <Path d={P('M 42 {y-2.8} Q 51 {y-1} 59.8 {y-5} L 59.6 {y-1.2} Q 51 {y1.2} 42.6 {y-0.4} Z')} fill={WHITE} />
          <Ellipse cx={51} cy={73.6 + dy} rx={4.4} ry={2.3} fill={TONGUE} />
        </>
      );
    default:
      return T(P('M 42.5 {y-1.5} Q 50 {y6} 57.5 {y-1.5}'));
  }
}

function Nose({ f, y }: { f: FaceSpec; y: number }) {
  switch (f.nose) {
    case 'dot':
      return <Circle cx={50} cy={y} r={1.5} fill={INK} />;
    case 'button':
      return <Path d={`M 47.2 ${y + 0.6} Q 50 ${y + 3.2} 52.8 ${y + 0.6}`} {...line(2.3)} />;
    case 'long':
      return <Path d={`M 51.5 ${y - 5} L 52 ${y + 1} Q 50 ${y + 3} 47.4 ${y + 1.4}`} {...line(2.3)} />;
    case 'round':
      return <Ellipse cx={50} cy={y + 0.4} rx={3.5} ry={2.8} fill={shade(f.skin, 0.16)} stroke={INK} strokeWidth={2.1} />;
    default:
      return <Path d={`M 48.7 ${y} Q 50 ${y + 1.4} 51.3 ${y}`} {...line(2.1)} />;
  }
}

// ------------------------------------------------------------------ small decorations
const sparkleD = (x: number, y: number, s: number) =>
  `M ${x} ${y - s} Q ${x} ${y} ${x + s} ${y} Q ${x} ${y} ${x} ${y + s} Q ${x} ${y} ${x - s} ${y} Q ${x} ${y} ${x} ${y - s} Z`;
const dropD = (x: number, y: number, s = 1) =>
  `M ${x} ${y} C ${x - 1 * s} ${y + 3 * s} ${x - 3.4 * s} ${y + 4.6 * s} ${x - 3.4 * s} ${y + 7 * s} A ${3.4 * s} ${3.4 * s} 0 0 0 ${x + 3.4 * s} ${y + 7 * s} C ${x + 3.4 * s} ${y + 4.6 * s} ${x + 1 * s} ${y + 3 * s} ${x} ${y} Z`;

function MoodExtras({ mood, f }: { mood: Mood; f: FaceSpec }) {
  switch (mood) {
    case 'shock': {
      const d = [-152, -128, -52, -28]
        .map((a) => {
          const r = (a * Math.PI) / 180;
          const p = (rad: number) => `${(50 + rad * Math.cos(r)).toFixed(1)} ${(52 + rad * Math.sin(r)).toFixed(1)}`;
          return `M ${p(46)} L ${p(53)}`;
        })
        .join(' ');
      return (
        <>
          <Path d={d} {...line(5.2)} />
          <Path d={d} {...line(2.4, WHITE)} />
        </>
      );
    }
    case 'sad':
      return <Path d={dropD(66, 60, 1)} fill={TEAR} stroke={INK} strokeWidth={2} strokeLinejoin="round" />;
    case 'laugh':
      return (
        <>
          <Path d={dropD(24.5, 47, 0.85)} fill={TEAR} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <Path d={dropD(75.5, 47, 0.85)} fill={TEAR} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
        </>
      );
    case 'sweat':
      return (
        <>
          <Path d={dropD(75, 33, 1.15)} fill={TEAR} stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
          <Path d="M 73.2 42 Q 73 44.6 74.6 45.6" {...line(1.4, WHITE)} />
        </>
      );
    case 'angry': {
      const d = 'M 65 29 q 3.4 0 3.4 3.4 M 77 29 q -3.4 0 -3.4 3.4 M 65 41 q 3.4 0 3.4 -3.4 M 77 41 q -3.4 0 -3.4 -3.4';
      return (
        <>
          <Path d={d} {...line(5.6)} />
          <Path d={d} {...line(2.6, C.red)} />
        </>
      );
    }
    case 'sleepy': {
      const d = 'M 71 30 h 8 l -8 9 h 8 M 80 12 h 11 l -11 12 h 11';
      return (
        <>
          <Path d={d} {...line(5.4)} />
          <Path d={d} {...line(2.4, WHITE)} />
          <Circle cx={59.5} cy={63} r={4.6} fill="#CDEBFF" stroke={INK} strokeWidth={2} />
        </>
      );
    }
    case 'proud':
      return (
        <>
          <Path d={sparkleD(79, 25, 10) + ' ' + sparkleD(89, 43, 5.5)} fill={C.gold} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
        </>
      );
    default:
      return null;
  }
}

// ------------------------------------------------------------------ the head
interface MoodSpec {
  eyeL: EyeOpts;
  eyeR: EyeOpts;
  browL: BrowOpts;
  browR: BrowOpts;
  tilt: number;
  dy: number;
  blush?: 'pink' | 'red' | 'none';
}
const eo = (kind: EyeKind, p: Partial<EyeOpts> = {}): EyeOpts => ({ kind, lid: 0, slant: 0, look: 0, sz: 1, ...p });
const bo = (lift = 0, tilt = 0, arch = 0): BrowOpts => ({ lift, tilt, arch });

function moodSpec(f: FaceSpec, mood: Mood): MoodSpec {
  const rest = f.lids ?? 0;
  switch (mood) {
    case 'smug':
      return { eyeL: eo('open', { lid: Math.max(rest, 0.4), look: 1.6 }), eyeR: eo('open', { lid: Math.max(rest, 0.4), look: 1.6 }), browL: bo(1.5, -1.5), browR: bo(-4, 0.5, 1), tilt: -4, dy: 0 };
    case 'shock':
      return { eyeL: eo('wide'), eyeR: eo('wide'), browL: bo(-6.5, 1.5, 1.5), browR: bo(-6.5, 1.5, 1.5), tilt: 0, dy: -1.5 };
    case 'sus':
      return { eyeL: eo('open', { lid: Math.max(rest, 0.45), look: 2.4 }), eyeR: eo('open', { lid: Math.max(rest, 0.2), look: 2.4 }), browL: bo(2.5, -3), browR: bo(-5.5, 1, 1.5), tilt: 4, dy: 0 };
    case 'laugh':
      return { eyeL: eo('squint'), eyeR: eo('squint'), browL: bo(-3, 0, 2), browR: bo(-3, 0, 2), tilt: -5, dy: 0, blush: 'pink' };
    case 'sad':
      return { eyeL: eo('open', { shiny: true, sz: 1.08 }), eyeR: eo('open', { shiny: true, sz: 1.08 }), browL: bo(0, 5.5), browR: bo(0, 5.5), tilt: 3, dy: 1, blush: 'none' };
    case 'angry':
      return { eyeL: eo('open', { lid: 0.3, slant: 3.4 }), eyeR: eo('open', { lid: 0.3, slant: 3.4 }), browL: bo(2.5, -5.5), browR: bo(2.5, -5.5), tilt: 0, dy: 0, blush: 'red' };
    case 'sleepy':
      return { eyeL: eo('sleep'), eyeR: eo('sleep'), browL: bo(2, 1), browR: bo(2, 1), tilt: 7, dy: 1.5 };
    case 'proud':
      return { eyeL: eo('happy'), eyeR: eo('happy'), browL: bo(-3.5, 0, 2), browR: bo(-3.5, 0, 2), tilt: -4, dy: -1.5, blush: 'pink' };
    case 'sweat':
      return { eyeL: eo('open', { look: -1.6, sz: 0.92 }), eyeR: eo('open', { look: -1.6, sz: 0.92 }), browL: bo(-2.5, 4.5), browR: bo(-2.5, 4.5), tilt: -2, dy: 0 };
    case 'wink':
      return { eyeL: eo('open', { look: 0.5 }), eyeR: eo('happy'), browL: bo(-3, 0, 1.5), browR: bo(2, -1), tilt: 5, dy: 0, blush: 'pink' };
    default:
      return { eyeL: eo('open', { lid: rest }), eyeR: eo('open', { lid: rest }), browL: bo(), browR: bo(), tilt: 0, dy: 0 };
  }
}

function HeadGroup({ f, mood }: { f: FaceSpec; mood: Mood }) {
  const ms = moodSpec(f, mood);
  const hair = hairLayers(f);
  const skinShade = shade(f.skin, 0.2);
  const browC = mix(f.hairColor, INK, 0.62);
  const ex = EAR_X[f.head];
  const gap = 11.6;
  const ey = 53;
  const noseY = f.mustache ? 58.4 : 60;
  const mouthY = f.mustache ? 70.4 : 68;
  const hasHat = !!f.hat;
  const lashD: string[] = [];
  if (f.lashes && ms.eyeL.kind === 'open') {
    lashD.push(`M ${50 - gap - 5.2} ${ey - 3.6} l -2.8 -2.2`);
    lashD.push(`M ${50 + gap + 5.2} ${ey - 3.6} l 2.8 -2.2`);
  }
  const blushKind = ms.blush ?? (f.blush ? 'pink' : 'none');
  const covered = f.hair === 'asym' && !hasHat; // viewer-right brow hides under the fringe

  const earringEls = (() => {
    if (!f.earrings) return null;
    const ec = f.earColor ?? C.gold;
    const lx = ex - 0.5;
    const rx = 100 - ex + 0.5;
    if (f.earrings === 'hoop') {
      const d = `M ${lx - 5} 66 a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0 M ${rx - 5} 66 a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0`;
      return (
        <>
          <Path d={d} {...line(5.4)} />
          <Path d={d} {...line(2.4, ec)} />
        </>
      );
    }
    if (f.earrings === 'drop') {
      return (
        <>
          <Path d={`M ${lx} 60 L ${lx} 66 M ${rx} 60 L ${rx} 66`} {...line(2.2)} />
          <Circle cx={lx} cy={69.5} r={4.6} fill={ec} stroke={INK} strokeWidth={2.4} />
          <Circle cx={rx} cy={69.5} r={4.6} fill={ec} stroke={INK} strokeWidth={2.4} />
          <Circle cx={lx - 1.3} cy={68} r={1.2} fill={WHITE} />
          <Circle cx={rx - 1.3} cy={68} r={1.2} fill={WHITE} />
        </>
      );
    }
    return (
      <>
        <Circle cx={lx} cy={60.5} r={2.3} fill={ec} stroke={INK} strokeWidth={1.8} />
        <Circle cx={rx} cy={60.5} r={2.3} fill={ec} stroke={INK} strokeWidth={1.8} />
      </>
    );
  })();

  return (
    <>
      {hair.back}
      {f.headphones === 'on' && (
        <>
          <Path d="M 22 54 C 20 12 80 12 78 54" {...line(7.4)} />
          <Path d="M 22 54 C 20 12 80 12 78 54" {...line(4, f.headphoneColor ?? C.red)} />
        </>
      )}
      {/* ears */}
      <Ellipse cx={ex} cy={54} rx={4.8} ry={6.2} fill={f.skin} {...ol} />
      <Ellipse cx={100 - ex} cy={54} rx={4.8} ry={6.2} fill={f.skin} {...ol} />
      <Path d={`M ${ex - 1.6} 51.5 Q ${ex + 1} 54 ${ex - 0.6} 57 M ${100 - ex + 1.6} 51.5 Q ${100 - ex - 1} 54 ${100 - ex + 0.6} 57`} {...line(1.5, skinShade)} />
      {/* head */}
      <Path d={HEAD[f.head]} fill={f.skin} {...ol} />
      <Path d="M 73 40 C 79 50 76 66 64 77 C 71 65 73 52 73 40 Z" fill={skinShade} fillOpacity={0.45} />
      {blushKind !== 'none' && (
        <Path
          d="M 26.3 62 a 5.7 3.4 0 1 0 11.4 0 a 5.7 3.4 0 1 0 -11.4 0 M 62.3 62 a 5.7 3.4 0 1 0 11.4 0 a 5.7 3.4 0 1 0 -11.4 0"
          fill={blushKind === 'red' ? C.red : '#FF6F91'}
          fillOpacity={blushKind === 'red' ? 0.5 : 0.5}
        />
      )}
      {f.freckles && (
        <Path
          d="M 36 63.5 h .1 M 41 65.5 h .1 M 33 66 h .1 M 59 65.5 h .1 M 64 63.5 h .1 M 67 66 h .1 M 44 62 h .1 M 56 62 h .1"
          {...line(2.4, mix(f.skin, '#6A2E14', 0.55))}
        />
      )}
      {f.stubble && (
        <>
          <Path d="M 24.5 55 Q 26 80 50 80.5 Q 74 80 75.5 55 Q 73 71 50 73 Q 27 71 24.5 55 Z" fill={INK} fillOpacity={0.2} />
          <Path d="M 34 76 h .1 M 40 78 h .1 M 46 77 h .1 M 54 77 h .1 M 60 78 h .1 M 66 76 h .1 M 30 70 h .1 M 70 70 h .1" {...line(1.9, INK)} strokeOpacity={0.55} />
        </>
      )}
      {/* face */}
      <Nose f={f} y={noseY} />
      <Mouth f={f} mood={mood} y0={mouthY} />
      {f.mustache && (
        <Path d="M 37 65.5 C 39 59.5 47 59.2 50 62.8 C 53 59.2 61 59.5 63 65.5 C 58 67.6 53 66.6 50 64.6 C 47 66.6 42 67.6 37 65.5 Z" fill={f.hairColor} {...ol} strokeWidth={2.4} />
      )}
      {f.crumbs && <Path d="M 63 72.5 h .1 M 65.5 70 h .1" {...line(2.8, '#F4C26B')} />}
      {/* hair over the face, then eyes/brows on top so expressions never hide */}
      {hair.front}
      {covered && <Path d={browD(f, 50 + gap, ey - 9.6, 1, ms.browR)} {...line(BROW_W[f.brows], browC)} />}
      {hair.over}
      <Eye f={f} x={50 - gap} y={ey} side={-1} o={ms.eyeL} />
      <Eye f={f} x={50 + gap} y={ey} side={1} o={ms.eyeR} />
      {lashD.length > 0 && <Path d={lashD.join(' ')} {...line(2.3)} />}
      <Path d={browD(f, 50 - gap, ey - 9.6, -1, ms.browL)} {...line(BROW_W[f.brows], browC)} />
      {!covered && <Path d={browD(f, 50 + gap, ey - 9.6, 1, ms.browR)} {...line(BROW_W[f.brows], browC)} />}
      {f.piercing === 'brow' && <Circle cx={29.6} cy={43.4} r={1.7} fill="#F4F4FA" stroke={INK} strokeWidth={1.2} />}
      {f.piercing === 'brow' && <Circle cx={32.6} cy={45.6} r={1.7} fill="#F4F4FA" stroke={INK} strokeWidth={1.2} />}
      {f.piercing === 'nose' && <Circle cx={53.6} cy={61.4} r={1.5} fill={C.gold} stroke={INK} strokeWidth={1} />}
      {f.multiStud && (
        <>
          <Circle cx={ex - 1.2} cy={50} r={1.5} fill={f.earColor ?? '#E8E8F0'} stroke={INK} strokeWidth={1} />
          <Circle cx={ex - 2.2} cy={54} r={1.5} fill={f.earColor ?? '#E8E8F0'} stroke={INK} strokeWidth={1} />
          <Circle cx={ex - 1.2} cy={58} r={1.5} fill={f.earColor ?? '#E8E8F0'} stroke={INK} strokeWidth={1} />
        </>
      )}
      {/* glasses */}
      {f.glasses && <Glasses f={f} gap={gap} ey={ey} />}
      {/* hat */}
      {f.hat === 'beanie' && <Beanie c={f.hatColor ?? C.gold} />}
      {f.hat === 'cap' && <Cap c={f.hatColor ?? C.plum3} badge={f.accent} />}
      {/* clip, pen */}
      {f.clip && <Clip kind={f.clip} c={f.clipColor ?? C.pink} />}
      {f.pen && (
        <>
          <Path d="M 28 50 L 17 24" {...line(6.4)} />
          <Path d="M 28 50 L 17 24" {...line(3.2, '#FFFFFF')} />
          <Path d="M 21.4 34.5 L 17 24" {...line(3.2, C.blue)} />
          <Path d="M 28.2 50.4 L 29 52.4" {...line(3.2)} />
        </>
      )}
      {earringEls}
      <MoodExtras mood={mood} f={f} />
    </>
  );
}

function Glasses({ f, gap, ey }: { f: FaceSpec; gap: number; ey: number }) {
  const gc = f.glassColor ?? INK;
  const xl = 50 - gap;
  const xr = 50 + gap;
  let lens: string;
  let bridge: string;
  if (f.glasses === 'square') {
    const w = 9.6;
    const h = 7.4;
    const r = 3.2;
    const rect = (cx: number) => `M ${cx - w + r} ${ey - h} H ${cx + w - r} Q ${cx + w} ${ey - h} ${cx + w} ${ey - h + r} V ${ey + h - r} Q ${cx + w} ${ey + h} ${cx + w - r} ${ey + h} H ${cx - w + r} Q ${cx - w} ${ey + h} ${cx - w} ${ey + h - r} V ${ey - h + r} Q ${cx - w} ${ey - h} ${cx - w + r} ${ey - h} Z`;
    lens = rect(xl) + ' ' + rect(xr);
    bridge = `M ${xl + w} ${ey - 2} L ${xr - w} ${ey - 2} M ${xl - w} ${ey - 3} L 25 ${ey - 4} M ${xr + w} ${ey - 3} L 75 ${ey - 4}`;
  } else if (f.glasses === 'cat') {
    const cat = (cx: number, s: number) => `M ${cx - 10} ${ey - 4.5 + s * 0} Q ${cx - 10 * s} ${ey - 9} ${cx + 1} ${ey - 8} Q ${cx + 9 * s} ${ey - 8} ${cx + 10 * s} ${ey - 2} Q ${cx + 9} ${ey + 8} ${cx} ${ey + 8} Q ${cx - 8 * s} ${ey + 8} ${cx - 10 * s} ${ey + 0.5} Z`;
    lens = cat(xl, 1) + ' ' + cat(xr, 1);
    bridge = `M ${xl + 9} ${ey - 3} Q 50 ${ey - 5.5} ${xr - 9} ${ey - 3} M ${xl - 10} ${ey - 4} L 25 ${ey - 6} M ${xr + 10} ${ey - 4} L 75 ${ey - 6}`;
  } else {
    const r = 8.9;
    const circ = (cx: number) => `M ${cx - r} ${ey} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
    lens = circ(xl) + ' ' + circ(xr);
    bridge = `M ${xl + r} ${ey - 1.5} Q 50 ${ey - 4.5} ${xr - r} ${ey - 1.5} M ${xl - r} ${ey - 2} L 25 ${ey - 3} M ${xr + r} ${ey - 2} L 75 ${ey - 3}`;
  }
  const dark = gc === INK;
  return (
    <>
      <Path d={lens} fill={WHITE} fillOpacity={0.12} stroke={INK} strokeWidth={dark ? 3.6 : 5.6} strokeLinejoin="round" />
      {!dark && <Path d={lens} fill="none" stroke={gc} strokeWidth={2.6} strokeLinejoin="round" />}
      <Path d={bridge} {...line(dark ? 3 : 5.2)} />
      {!dark && <Path d={bridge} {...line(2.2, gc)} />}
      <Path d={`M ${xl - 6} ${ey - 3.4} L ${xl - 3.2} ${ey - 6.2} M ${xr - 6} ${ey - 3.4} L ${xr - 3.2} ${ey - 6.2}`} {...line(1.8, WHITE)} />
    </>
  );
}

function Beanie({ c }: { c: string }) {
  const cuff = shade(c, 0.12);
  return (
    <>
      <Path d="M 20.5 38 C 18 18 32 9 50 9 C 68 9 82 18 79.5 38 Z" fill={c} {...ol} />
      <Path d="M 30 22 Q 36 15 44 13" {...line(2.6, tint(c, 0.45))} />
      <Rect x={18.5} y={30} width={63} height={13} rx={5.5} fill={cuff} {...ol} />
      <Path d="M 27 32.5 V 40.5 M 34 32.5 V 40.5 M 41 32.5 V 40.5 M 48 32.5 V 40.5 M 55 32.5 V 40.5 M 62 32.5 V 40.5 M 69 32.5 V 40.5 M 76 32.5 V 40.5" {...line(1.5, shade(c, 0.45))} />
      <Circle cx={50} cy={8.5} r={6.6} fill={tint(c, 0.3)} {...ol} strokeWidth={2.6} />
    </>
  );
}

function Cap({ c, badge }: { c: string; badge: string }) {
  return (
    <>
      <Path d="M 22 39 C 20 16 34 12 50 12 C 66 12 80 16 78 39 Z" fill={c} {...ol} />
      <Rect x={20} y={32} width={60} height={8} rx={2} fill={shade(c, 0.25)} {...ol} strokeWidth={2.6} />
      <Path d="M 24 40 Q 50 52 76 40 Q 50 45 24 40 Z" fill={shade(c, 0.4)} {...ol} strokeWidth={2.6} />
      <Circle cx={50} cy={27} r={5} fill={C.gold} {...ol} strokeWidth={2.4} />
      <Path d="M 50 23.5 L 51.2 26.2 L 54 26.4 L 51.8 28.3 L 52.5 31 L 50 29.5 L 47.5 31 L 48.2 28.3 L 46 26.4 L 48.8 26.2 Z" fill={badge} />
    </>
  );
}

function Clip({ kind, c }: { kind: 'flower' | 'star' | 'bar'; c: string }) {
  if (kind === 'flower') {
    const petals = [0, 1, 2, 3, 4].map((i) => {
      const a = (i * 72 - 90) * (Math.PI / 180);
      const x = 66 + 4.4 * Math.cos(a);
      const y = 33 + 4.4 * Math.sin(a);
      return `M ${x - 3.2} ${y} a 3.2 3.2 0 1 0 6.4 0 a 3.2 3.2 0 1 0 -6.4 0 Z`;
    });
    const d = petals.join(' ');
    return (
      <>
        <Path d={d} fill={INK} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <Path d={d} fill={c} />
        <Circle cx={66} cy={33} r={2.6} fill={C.gold} stroke={INK} strokeWidth={1.4} />
      </>
    );
  }
  if (kind === 'star') {
    return <Path d={sparkleD(68, 32, 8)} fill={c} stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />;
  }
  return (
    <>
      <Path d="M 62 26 L 74 34 M 59 32 L 71 40" {...line(5.6)} />
      <Path d="M 62 26 L 74 34 M 59 32 L 71 40" {...line(2.6, c)} />
    </>
  );
}

// ------------------------------------------------------------------ body (bust)
type Neck = 'u' | 'v' | 'high' | 'crew';
const NECKLINE: Record<Neck, string> = {
  u: 'Q 50 80 59 64.5',
  v: 'L 50 81 L 59 64.5',
  crew: 'Q 50 73 59 64.5',
  high: 'L 59 64.5',
};
const BODY_L = 'M 13.2 80 C 14 72 21 68.5 32 66.5 L 41 64.5';
const BODY_R = 'L 68 66.5 C 79 68.5 86 72 86.8 80 A 47.5 47.5 0 0 1 13.2 80 Z';
const bodyD = (n: Neck) => `${BODY_L} ${NECKLINE[n]} ${BODY_R}`;

function Body({ f, step }: { f: FaceSpec; step: 'back' | 'neck' | 'body' | 'front' }) {
  const t = f.top;
  const col = f.topColor;
  const bs = { stroke: INK, strokeWidth: 2.8, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const necks: Record<string, Neck> = {
    tee: 'u', hoodie: 'u', blazer: 'v', cardigan: 'v', vest: 'v', velvet: 'u', denim: 'u', stripe: 'crew', turtle: 'high', sweater: 'crew',
  };
  const neck = necks[t];
  if (step === 'back') {
    if (t === 'hoodie') return <Path d="M 30 70 C 27 54 38 48 50 48 C 62 48 73 54 70 70 Z" fill={shade(col, 0.28)} {...bs} />;
    return null;
  }
  if (step === 'neck') {
    const sk = shade(f.skin, 0.22);
    const nd = `M 42.5 52 L 41 64.5 ${NECKLINE[neck]} L 57.5 52 Z`;
    return (
      <>
        <Path d={nd} fill={f.skin} {...bs} />
        <Path d="M 42.7 61 L 57.3 61 L 57.3 67.5 Q 50 72 42.7 67.5 Z" fill={sk} />
      </>
    );
  }
  if (step === 'front') {
    return (
      <>
        {f.headphones === 'neck' && (
          <>
            <Path d="M 27 72 C 26 100 74 100 73 72" {...line(7.4)} />
            <Path d="M 27 72 C 26 100 74 100 73 72" {...line(3.8, f.headphoneColor ?? C.red)} />
            <Rect x={19.5} y={62} width={14} height={19} rx={5.5} fill={f.headphoneColor ?? C.red} {...bs} />
            <Rect x={66.5} y={62} width={14} height={19} rx={5.5} fill={f.headphoneColor ?? C.red} {...bs} />
            <Rect x={25} y={66} width={6} height={11} rx={3} fill={tint(f.headphoneColor ?? C.red, 0.55)} />
            <Rect x={69} y={66} width={6} height={11} rx={3} fill={tint(f.headphoneColor ?? C.red, 0.55)} />
          </>
        )}
        {f.bowTie && (
          <>
            <Path d="M 50 71 L 40 65.5 L 40 76.5 Z M 50 71 L 60 65.5 L 60 76.5 Z" fill={f.bowTie} {...bs} strokeWidth={2.4} />
            <Circle cx={50} cy={71} r={3} fill={shade(f.bowTie, 0.2)} {...bs} strokeWidth={2.2} />
          </>
        )}
        {f.scarf && <Path d="M 36 66 Q 50 78 64 66 L 66 74 Q 50 86 34 74 Z" fill={f.scarf} {...bs} />}
        {f.crumbs && <Path d="M 36 84 h .1 M 61 80 h .1 M 54 90 h .1 M 44 88 h .1 M 68 88 h .1" {...line(3.4, '#F4C26B')} />}
      </>
    );
  }
  // step === 'body'
  const hi = tint(col, 0.35);
  const lo = shade(col, 0.25);
  switch (t) {
    case 'stripe': {
      const stripes = [69, 77, 85, 93].map((y) => `M 0 ${y} H 100 V ${y + 4.2} H 0 Z`).join(' ');
      return (
        <>
          <Defs>
            <ClipPath id="pfBodyClip">
              <Path d={bodyD('crew')} />
            </ClipPath>
          </Defs>
          <Path d={bodyD(neck)} fill={col} />
          <G clipPath="url(#pfBodyClip)">
            <Path d={stripes} fill={f.accent} />
          </G>
          <Path d={bodyD(neck)} fill="none" {...bs} />
          <Path d="M 41 64.5 Q 50 73 59 64.5" {...line(4.4)} />
          <Path d="M 41 64.5 Q 50 73 59 64.5" {...line(1.8, f.accent)} />
        </>
      );
    }
    case 'hoodie':
      return (
        <>
          <Path d={bodyD(neck)} fill={col} {...bs} />
          <Path d="M 18 82 C 20 76 24 72 30 69" {...line(2.2, hi)} />
          <Path d="M 40 64.5 Q 50 80 60 64.5" {...line(7)} />
          <Path d="M 40 64.5 Q 50 80 60 64.5" {...line(3.8, shade(col, 0.1))} />
          <Path d="M 45 75.5 L 44 90 M 55 75.5 L 56 91" {...line(4.4)} />
          <Path d="M 45 75.5 L 44 90 M 55 75.5 L 56 91" {...line(1.9, f.accent)} />
          <Circle cx={44} cy={90.5} r={1.8} fill={INK} />
          <Circle cx={56} cy={91.5} r={1.8} fill={INK} />
        </>
      );
    case 'blazer':
      return (
        <>
          <Path d={bodyD(neck)} fill={col} {...bs} />
          <Path d="M 41 64.5 L 50 81 L 59 64.5 L 55.5 64.5 L 50 73 L 44.5 64.5 Z" fill={f.accent} {...bs} strokeWidth={2.2} />
          <Path d="M 40 64.5 L 33 76 L 44.5 82.5 L 50 81 Z M 60 64.5 L 67 76 L 55.5 82.5 L 50 81 Z" fill={shade(col, 0.3)} {...bs} strokeWidth={2.2} />
          <Path d="M 50 81 L 50 99" {...line(2, shade(col, 0.4))} />
          <Circle cx={64} cy={80} r={2.6} fill={C.gold} stroke={INK} strokeWidth={1.6} />
          <Path d="M 18 82 C 20 76 24 72 30 69" {...line(2.2, hi)} />
        </>
      );
    case 'cardigan':
      return (
        <>
          <Path d={bodyD(neck)} fill={col} {...bs} />
          <Path d="M 41 64.5 L 50 81 L 59 64.5 L 56 64.5 L 50 73.5 L 44 64.5 Z" fill={WHITE} {...bs} strokeWidth={2.2} />
          <Path d="M 50 81 L 50 99" {...line(2.2, lo)} />
          <Circle cx={50} cy={86} r={2.1} fill={f.accent} stroke={INK} strokeWidth={1.4} />
          <Circle cx={50} cy={93} r={2.1} fill={f.accent} stroke={INK} strokeWidth={1.4} />
          <Path d="M 18 82 C 20 76 24 72 30 69" {...line(2.2, hi)} />
          <Path d="M 26 82 L 26 92 M 74 82 L 74 92" {...line(1.6, lo)} />
        </>
      );
    case 'vest':
      return (
        <>
          <Path d={bodyD(neck)} fill={WHITE} {...bs} />
          <Path d="M 27 69 L 41 64.5 L 50 81 L 59 64.5 L 73 69 C 71.5 78 74 86 72 93 A 47.5 47.5 0 0 1 28 93 C 26 86 28.5 78 27 69 Z" fill={col} {...bs} />
          <Path d="M 41 64.5 L 50 81 L 59 64.5 L 55.5 64.5 L 50 73 L 44.5 64.5 Z" fill={WHITE} {...bs} strokeWidth={2.2} />
          <Path d="M 36 90 L 64 90 M 34 95 L 66 95" {...line(1.8, shade(col, 0.4))} />
          <Path d="M 33 78 L 38 74 M 36 84 L 40 80" {...line(1.8, tint(col, 0.5))} />
        </>
      );
    case 'velvet':
      return (
        <>
          <Path d={bodyD(neck)} fill={col} {...bs} />
          <Path d="M 18 82 C 20 76 24 72 30 69" {...line(2.2, tint(col, 0.4))} />
          <Path d="M 32 65 C 34 79 66 79 68 65 L 62 61.5 C 58 71 42 71 38 61.5 Z" fill={f.accent} {...bs} />
          <Path d="M 40 69 Q 50 77 60 69" {...line(1.7, tint(f.accent, 0.5))} />
          <Circle cx={50} cy={80} r={3.2} fill={C.gold} stroke={INK} strokeWidth={1.8} />
        </>
      );
    case 'denim':
      return (
        <>
          <Path d={bodyD(neck)} fill={col} {...bs} />
          <Path d="M 41 64.5 Q 50 80 59 64.5 Q 50 70 41 64.5 Z" fill="#9AA0B5" />
          <Path d="M 41 64.5 Q 50 80 59 64.5" {...line(2.4)} />
          <Path d="M 39.5 64 L 33 74 L 44 77 Z M 60.5 64 L 67 74 L 56 77 Z" fill={f.accent} {...bs} strokeWidth={2.2} />
          <Path d="M 44 78 L 44 99 M 56 78 L 56 99" {...line(1.7, f.accent)} strokeDasharray="3 2.4" />
          <Path d="M 18 82 C 20 76 24 72 30 69" {...line(2.2, hi)} />
        </>
      );
    case 'turtle':
      return (
        <>
          <Path d={bodyD(neck)} fill={col} {...bs} />
          <Path d="M 18 82 C 20 76 24 72 30 69" {...line(2.2, hi)} />
          <Path d="M 40.5 57 Q 50 61 59.5 57 L 61.5 69 Q 50 75 38.5 69 Z" fill={f.accent} {...bs} />
          <Path d="M 44 59.5 L 43.5 71 M 50 61 L 50 73 M 56 59.5 L 56.5 71" {...line(1.5, shade(f.accent, 0.3))} />
        </>
      );
    case 'sweater':
      return (
        <>
          <Path d={bodyD(neck)} fill={col} {...bs} />
          <Path d="M 41 64.5 Q 50 73 59 64.5" {...line(6.5)} />
          <Path d="M 41 64.5 Q 50 73 59 64.5" {...line(3.2, f.accent)} />
          <Path d="M 30 86 L 30 96 M 38 88 L 38 98 M 62 88 L 62 98 M 70 86 L 70 96" {...line(1.8, lo)} />
        </>
      );
    default:
      return (
        <>
          <Path d={bodyD(neck)} fill={col} {...bs} />
          <Path d="M 18 82 C 20 76 24 72 30 69" {...line(2.2, hi)} />
          <Path d="M 40.5 64.5 Q 50 79 59.5 64.5" {...line(2.2, lo)} />
        </>
      );
  }
}

/** Just the head (head space: skull spans x 23..77, y 24..80), with the mood's tilt applied. Used by Bailiff. */
export function HeadShapes({ face, mood = 'neutral' }: { face: FaceSpec; mood?: Mood }) {
  const ms = moodSpec(face, mood);
  return (
    <G transform={`translate(0 ${ms.dy}) rotate(${ms.tilt} 50 88)`}>
      <HeadGroup f={face} mood={mood} />
    </G>
  );
}

// ------------------------------------------------------------------ the whole avatar
export function AvatarShapes({ face, mood = 'neutral', bust = false }: { face: FaceSpec; mood?: Mood; bust?: boolean }) {
  const ms = moodSpec(face, mood);
  const top = Math.min(TOP_Y[face.hair] ?? 14, face.hat ? (face.hat === 'beanie' ? 1.5 : 9) : 99);
  const chinY = bust ? 65.5 : 84;
  const s = bust ? Math.min(0.9, (chinY - 3.5) / (80 - top)) : Math.min(1.14, (chinY - 4) / (80 - top));
  const tx = 50 - 50 * s;
  const ty = chinY - 80 * s;
  const head = (
    <G transform={`translate(${tx} ${ty + ms.dy * s}) scale(${s}) rotate(${ms.tilt} 50 88)`}>
      <HeadGroup f={face} mood={mood} />
    </G>
  );
  if (bust) {
    return (
      <G>
        <Body f={face} step="back" />
        <Body f={face} step="neck" />
        <Body f={face} step="body" />
        <Body f={face} step="front" />
        {head}
      </G>
    );
  }
  // head only: neck stub + a hint of collar so the colour identity still reads
  const hp = face.headphones === 'neck';
  return (
    <G>
      <Path d="M 43 76 L 43 100 L 57 100 L 57 76 Z" fill={face.skin} stroke={INK} strokeWidth={2.8} strokeLinejoin="round" />
      <Path d="M 43.5 82 L 56.5 82 L 56.5 89 Q 50 93 43.5 89 Z" fill={shade(face.skin, 0.22)} />
      <Path d="M 22 101 C 23 92 34 90 43 91.5 Q 50 98 57 91.5 C 66 90 77 92 78 101 Z" fill={hp ? (face.headphoneColor ?? C.red) : face.topColor} stroke={INK} strokeWidth={2.8} strokeLinejoin="round" />
      {face.bowTie && <Path d="M 50 95 L 42 91 L 42 99 Z M 50 95 L 58 91 L 58 99 Z" fill={face.bowTie} stroke={INK} strokeWidth={2} strokeLinejoin="round" />}
      {head}
    </G>
  );
}

export const Avatar = React.memo(function Avatar({
  face, id, mood = 'neutral', size = 64, bust = false, ring, bg,
}: {
  face?: FaceSpec; id?: PersonId; mood?: Mood; size?: number; bust?: boolean;
  /** colour of a ring drawn round the avatar (e.g. "currently speaking") */
  ring?: string;
  /** colour of an ink-outlined disc drawn behind the avatar */
  bg?: string;
}) {
  const f = face ?? FACES[id ?? 'you'];
  const inner = <AvatarShapes face={f} mood={mood} bust={bust} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {bg && <Circle cx={50} cy={50} r={48} fill={bg} stroke={INK} strokeWidth={3} />}
      {ring ? (
        <>
          <Circle cx={50} cy={50} r={46.5} fill="none" stroke={INK} strokeWidth={8.4} />
          <Circle cx={50} cy={50} r={46.5} fill="none" stroke={ring} strokeWidth={5} />
          <G transform="translate(6 6) scale(0.88)">{inner}</G>
        </>
      ) : (
        inner
      )}
    </Svg>
  );
});
