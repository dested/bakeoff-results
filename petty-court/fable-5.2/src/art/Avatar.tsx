// Tiny Claims — the cast. A small parametric face system: one shared head / eyes / brows / mouth rig
// driven by mood, plus per-character hair, outfit and accessory layers. Everything lives in a 100-unit box.
// The coloured disc is centred a touch low (50,54 r44) so hair, buns, spikes and beanies pop out over the top.
import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import { C } from '@/theme';
import type { PersonId } from '@/content/types';

export type Mood = 'neutral' | 'happy' | 'smug' | 'shocked' | 'angry' | 'guilty' | 'sad' | 'sus';
export interface AvatarProps {
  id: PersonId;
  size: number;
  mood?: Mood;
  look?: number;
  /** default true: coloured disc behind the head with ink ring */
  bg?: boolean;
}
export const YOU_LOOKS = 6;

const INK = C.ink;
const SW = 4.2; // main outline
const SF = 2.7; // face detail
const MOUTH_IN = '#7A1F3D';
const TONGUE = '#FF6F91';
const DROP = '#A6E1FF';

const n = (v: number) => Math.round(v * 100) / 100;
/** half-width of the disc (r44, centre 50,54) at height y — lets busts & long hair end exactly on the ring */
const dx = (y: number) => n(Math.sqrt(44 * 44 - (y - 54) * (y - 54)));

// ───────────────────────── face rig ─────────────────────────

type MouthKind = 'smile' | 'prim' | 'grin' | 'open' | 'openS' | 'smirk' | 'smirkS' | 'o' | 'frown' | 'snarl' | 'grimace' | 'flat' | 'skew' | 'tiny';
type Brow = [outer: number, inner: number, arch: number];
interface Face {
  eye: 'open' | 'arc';
  lidT: number;
  lidB: number;
  tilt: number;
  px: number;
  py: number;
  pr: number;
  es: number;
  bl: Brow;
  br: Brow;
  bw: number;
  mouth: MouthKind;
  blush: number;
  sweat?: boolean;
  tear?: boolean;
  vein?: boolean;
}

const F0: Face = { eye: 'open', lidT: 0, lidB: 0, tilt: 0, px: 0, py: 0, pr: 3.7, es: 1, bl: [0, 0, 1.4], br: [0, 0, 1.4], bw: 3.2, mouth: 'smile', blush: 0.45 };
const BASE: Record<Mood, Face> = {
  neutral: F0,
  happy: { ...F0, eye: 'arc', bl: [-1.5, -1.5, 2.2], br: [-1.5, -1.5, 2.2], mouth: 'open', blush: 0.9 },
  smug: { ...F0, lidT: 0.5, px: 1.9, py: 0.9, pr: 3.5, bl: [1.2, 0.8, 0.4], br: [-3.4, -1.6, 2.4], mouth: 'smirk', blush: 0.5 },
  shocked: { ...F0, es: 1.22, pr: 2.2, bl: [-5, -5, 2.8], br: [-5, -5, 2.8], mouth: 'o', blush: 0 },
  angry: { ...F0, lidT: 0.3, tilt: 0.5, pr: 3.1, bl: [-3.2, 3.2, -0.4], br: [-3.2, 3.2, -0.4], bw: 4, mouth: 'snarl', blush: 0, vein: true },
  guilty: { ...F0, px: 2.7, py: -0.9, pr: 3, bl: [1.6, -3, 0.6], br: [1.6, -3, 0.6], mouth: 'grimace', blush: 0.9, sweat: true },
  sad: { ...F0, lidT: 0.2, tilt: -0.34, py: 1.9, pr: 3.9, bl: [2.4, -3.2, 0.4], br: [2.4, -3.2, 0.4], mouth: 'frown', blush: 0.25, tear: true },
  sus: { ...F0, lidT: 0.4, lidB: 0.27, px: -2.7, pr: 2.9, bl: [0.8, 2.6, 0], br: [-2.4, 0.2, 1.3], mouth: 'skew', blush: 0 },
};

function lid(cx: number, cy: number, rx: number, ry: number, frac: number, m: number, top: boolean) {
  const d0 = top ? -ry + 2 * ry * frac : ry - 2 * ry * frac;
  const a = 1 / (rx * rx) + (m * m) / (ry * ry);
  const b = (2 * d0 * m) / (ry * ry);
  const c = (d0 * d0) / (ry * ry) - 1;
  const disc = b * b - 4 * a * c;
  if (disc <= 0) return null;
  const s = Math.sqrt(disc);
  const X1 = (-b - s) / (2 * a);
  const X2 = (-b + s) / (2 * a);
  const x1 = n(cx + X1), y1 = n(cy + d0 + m * X1), x2 = n(cx + X2), y2 = n(cy + d0 + m * X2);
  const large = top ? (d0 > 0 ? 1 : 0) : d0 < 0 ? 1 : 0;
  return {
    fill: `M ${x1} ${y1} A ${rx} ${ry} 0 ${large} ${top ? 1 : 0} ${x2} ${y2} Z`,
    line: `M ${x1} ${y1} L ${x2} ${y2}`,
  };
}

function Eye({ ex, ey, side, f, lidColor, lashes, sparkle, rim }: { ex: number; ey: number; side: number; f: Face; lidColor: string; lashes?: boolean; sparkle?: boolean; rim?: boolean }) {
  const rx = n(6 * f.es), ry = n(6.8 * f.es);
  if (f.eye === 'arc') {
    return (
      <Path d={`M ${n(ex - rx * 0.92)} ${ey + 2.2} Q ${ex} ${n(ey - ry * 1.05)} ${n(ex + rx * 0.92)} ${ey + 2.2}`} fill="none" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
    );
  }
  const m = -side * f.tilt;
  const lt = f.lidT > 0 ? lid(ex, ey, rx, ry, f.lidT, m, true) : null;
  const lb = f.lidB > 0 ? lid(ex, ey, rx, ry, f.lidB, 0, false) : null;
  const pcx = ex + f.px, pcy = ey + f.py + (f.lidT > 0.35 && f.lidB === 0 ? 1.2 : 0);
  return (
    <>
      <Ellipse cx={ex} cy={ey} rx={rx} ry={ry} fill="#FFFFFF" />
      <Circle cx={pcx} cy={pcy} r={f.pr} fill={INK} />
      <Circle cx={n(pcx - f.pr * 0.32)} cy={n(pcy - f.pr * 0.36)} r={n(f.pr * 0.36)} fill="#FFFFFF" />
      {sparkle ? <Circle cx={n(pcx + f.pr * 0.38)} cy={n(pcy + f.pr * 0.4)} r={n(f.pr * 0.2)} fill="#FFFFFF" /> : null}
      {lt ? <Path d={lt.fill} fill={lidColor} /> : null}
      {lb ? <Path d={lb.fill} fill={lidColor} /> : null}
      <Ellipse cx={ex} cy={ey} rx={rx} ry={ry} fill="none" stroke={INK} strokeWidth={rim ? 3.3 : SF} />
      {lt ? <Path d={lt.line} stroke={INK} strokeWidth={SF} strokeLinecap="round" /> : null}
      {lb ? <Path d={lb.line} stroke={INK} strokeWidth={2.2} strokeLinecap="round" /> : null}
      {lashes ? <Path d={`M ${n(ex + side * rx * 0.8)} ${n(ey - ry * 0.62)} l ${side * 3} -2`} stroke={INK} strokeWidth={2.4} strokeLinecap="round" /> : null}
    </>
  );
}

function BrowPath({ ex, by, side, b, w }: { ex: number; by: number; side: number; b: Brow; w: number }) {
  const xo = ex + side * 5.8, xi = ex - side * 5.8;
  return (
    <Path d={`M ${xo} ${n(by + b[0])} Q ${ex} ${n(by + (b[0] + b[1]) / 2 - b[2])} ${xi} ${n(by + b[1])}`} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" />
  );
}

function Mouth({ kind, k, dy }: { kind: MouthKind; k: number; dy: number }) {
  const sw = SF / k;
  const line = { fill: 'none', stroke: INK, strokeWidth: sw + 0.3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const shape = { stroke: INK, strokeWidth: sw, strokeLinejoin: 'round' as const };
  let el: React.ReactNode;
  switch (kind) {
    case 'smile': el = <Path d="M 44.3 62.6 Q 50 68.8 55.7 62.6" {...line} />; break;
    case 'prim': el = <Path d="M 46 63.6 Q 50 66.4 54 63.6" {...line} />; break;
    case 'grin':
      el = (
        <>
          <Path d="M 40.6 60.4 Q 50 62.8 59.4 60.4 Q 59.4 70.2 50 70.2 Q 40.6 70.2 40.6 60.4 Z" fill="#FFFFFF" {...shape} />
          <Path d="M 42.6 65.6 Q 50 67.4 57.4 65.6" fill="none" stroke={INK} strokeWidth={1.4 / k} strokeLinecap="round" opacity={0.35} />
        </>
      );
      break;
    case 'open':
      el = (
        <>
          <Path d="M 40.4 60 Q 50 62.6 59.6 60 Q 60 72.4 50 72.4 Q 40 72.4 40.4 60 Z" fill={MOUTH_IN} />
          <Path d="M 41.6 60.6 Q 50 63 58.4 60.6 L 57.9 63.6 Q 50 65.6 42.1 63.6 Z" fill="#FFFFFF" />
          <Path d="M 44.4 70.4 Q 50 65.8 55.6 70.4 Q 50 72.4 44.4 70.4 Z" fill={TONGUE} />
          <Path d="M 40.4 60 Q 50 62.6 59.6 60 Q 60 72.4 50 72.4 Q 40 72.4 40.4 60 Z" fill="none" {...shape} />
        </>
      );
      break;
    case 'openS':
      el = (
        <>
          <Path d="M 42.6 61 Q 50 63 57.4 61 Q 57.6 70.6 50 70.6 Q 42.4 70.6 42.6 61 Z" fill={MOUTH_IN} />
          <Path d="M 45.4 69 Q 50 65.6 54.6 69 Q 50 70.6 45.4 69 Z" fill={TONGUE} />
          <Path d="M 42.6 61 Q 50 63 57.4 61 Q 57.6 70.6 50 70.6 Q 42.4 70.6 42.6 61 Z" fill="none" {...shape} />
        </>
      );
      break;
    case 'smirk':
      el = <Path d="M 43.2 63.8 Q 51 69.4 57.8 60.2" {...line} />;
      break;
    case 'smirkS': el = <Path d="M 45.2 64.6 Q 51.4 66.6 55.8 61.8" {...line} />; break;
    case 'o':
      el = (
        <>
          <Ellipse cx={50} cy={66} rx={4.6} ry={5.6} fill={MOUTH_IN} {...shape} />
          <Path d="M 47.2 69.2 Q 50 66.8 52.8 69.2 Q 50 70.8 47.2 69.2 Z" fill={TONGUE} />
        </>
      );
      break;
    case 'frown': el = <Path d="M 44.6 67.4 Q 50 61.6 55.4 67.4" {...line} />; break;
    case 'snarl':
      el = (
        <>
          <Path d="M 41.6 68 Q 42 60.6 50 60.6 Q 58 60.6 58.4 68 Q 50 65 41.6 68 Z" fill="#FFFFFF" {...shape} />
          <Path d="M 50 60.8 L 50 65.4 M 45.8 61.4 L 46 66 M 54.2 61.4 L 54 66" stroke={INK} strokeWidth={1.6 / k} strokeLinecap="round" />
        </>
      );
      break;
    case 'grimace':
      el = (
        <>
          <Rect x={42.2} y={60.6} width={15.6} height={7.6} rx={3.4} fill="#FFFFFF" {...shape} />
          <Path d="M 42.6 64.4 L 57.4 64.4 M 47.4 61 L 47.4 67.8 M 52.6 61 L 52.6 67.8" stroke={INK} strokeWidth={1.5 / k} strokeLinecap="round" />
        </>
      );
      break;
    case 'flat': el = <Path d="M 45 64.8 L 55 64.8" {...line} />; break;
    case 'skew': el = <Path d="M 44.6 65.8 Q 50 65.4 55.4 63.6" {...line} />; break;
    default: el = <Path d="M 47 65 L 53 65" {...line} />;
  }
  if (k === 1 && dy === 0) return <>{el}</>;
  return <G transform={`translate(${n(50 * (1 - k))} ${n(65 * (1 - k) + dy)}) scale(${k})`}>{el}</G>;
}

// ───────────────────────── shape helpers ─────────────────────────

/** scalloped arc of curls around (cx,cy), from angle a0 to a1 (degrees, y-up, clockwise on screen) */
function cloud(cx: number, cy: number, R: number, a0: number, a1: number, count: number, bulge = 0.54) {
  let d = '';
  let px = 0, py = 0;
  for (let i = 0; i <= count; i++) {
    const a = ((a0 + ((a1 - a0) * i) / count) * Math.PI) / 180;
    const x = n(cx + R * Math.cos(a)), y = n(cy - R * Math.sin(a));
    if (i === 0) d = `M ${x} ${y}`;
    else {
      const r = n(Math.hypot(x - px, y - py) * bulge);
      d += ` A ${r} ${r} 0 0 1 ${x} ${y}`;
    }
    px = x; py = y;
  }
  return d;
}

function starPts(cx: number, cy: number, R: number, r: number, rot = -90) {
  const out: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = ((rot + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? R : r;
    out.push(`${n(cx + rr * Math.cos(a))},${n(cy + rr * Math.sin(a))}`);
  }
  return out.join(' ');
}

const ol = { stroke: INK, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const ol3 = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

const BODY_D = `M ${50 - dx(84)} 84 C 25 79.5 34 77.5 42 77.5 L 58 77.5 C 66 77.5 75 79.5 ${50 + dx(84)} 84 A 44 44 0 0 1 ${50 - dx(84)} 84 Z`;
const tee = (color: string, extra?: React.ReactNode) => (
  <>
    <Path d={BODY_D} fill={color} {...ol} />
    {extra}
  </>
);

// ───────────────────────── hair builders ─────────────────────────

interface Hair { back?: React.ReactNode; front?: React.ReactNode; top?: React.ReactNode }

function hairCurly(col: string, hi: string, big: boolean): Hair {
  const back = big ? `${cloud(50, 41, 26.5, 214, -34, 9)} Z` : `${cloud(50, 37, 22.5, 205, -25, 8)} Z`;
  const y0 = big ? 41 : 42;
  const frontFill = `M 27.4 ${y0} C 27 29 38 23.5 50 23.5 C 62 23.5 73 29 72.6 ${y0}`;
  const scal = `A 7.6 7.6 0 0 1 61.5 35.4 A 7.6 7.6 0 0 1 50 34.4 A 7.6 7.6 0 0 1 38.5 35.4 A 7.6 7.6 0 0 1 27.4 ${y0}`;
  return {
    back: <Path d={back} fill={col} {...ol} />,
    front: (
      <>
        <Path d={`${frontFill} ${scal} Z`} fill={col} />
        <Path d={`M 72.6 ${y0} ${scal}`} fill="none" {...ol} strokeWidth={3.4} />
        <Path d={big ? 'M 31 23 q 3.5 -4 7.5 -0.5 M 52 15.5 q 4 -3.5 7.5 0.5 M 66 27 q 3.5 -2.5 6 1.5 M 41 28 q 3 -3 6 0' : 'M 34 22 q 3.5 -4 7.5 -0.5 M 54 18.5 q 4 -3.5 7.5 0.5 M 44 28 q 3 -3 6 0'} fill="none" stroke={hi} strokeWidth={2.4} strokeLinecap="round" />
      </>
    ),
  };
}

function hairBob(col: string, hi: string, fy = 37): Hair {
  const outer = 'M 20.5 66 L 24 42 C 24 25 36 18 50 18 C 64 18 76 25 76 42 L 79.5 66';
  return {
    back: <Path d={`${outer} Z`} fill={col} {...ol} />,
    front: (
      <>
        <Path d={`${outer} L 70 66 L 70.6 ${fy} L 29.4 ${fy} L 30 66 Z`} fill={col} {...ol} />
        <Path d="M 33.5 27.5 Q 50 21.5 66.5 27.5" fill="none" stroke={hi} strokeWidth={2.8} strokeLinecap="round" />
      </>
    ),
  };
}

function hairLong(col: string, hi: string): Hair {
  const cap = 'L 22 45 C 22 27 32 16 50 16 C 68 16 78 27 78 45';
  const xl = 50 - dx(76), xr = 50 + dx(76);
  return {
    back: <Path d={`M 50 16 C 32 16 22 27 22 45 C 22 59 17 68 ${xl} 76 A 44 44 0 0 0 ${xr} 76 C 83 68 78 59 78 45 C 78 27 68 16 50 16 Z`} fill={col} {...ol} />,
    front: (
      <>
        <Path d={`M 22 58 ${cap} L 78 58 L 72.4 58 C 72.4 46 62 35 43 29.5 C 39.5 36 30 44 27.6 58 Z`} fill={col} />
        <Path d={`M 22 58 ${cap} L 78 58 M 72.4 58 C 72.4 46 62 35 43 29.5 C 39.5 36 30 44 27.6 58`} fill="none" {...ol} />
        <Path d="M 53 21.5 Q 65 23.5 70.5 33" fill="none" stroke={hi} strokeWidth={2.8} strokeLinecap="round" />
      </>
    ),
  };
}

function hairFloppy(col: string, hi: string): Hair {
  const cap = 'M 24.5 53 C 21 27 34 16 45.5 15.2 Q 48.5 8.5 56.5 7.5 Q 53.5 11.5 55 15.4 C 66 16.4 79 27 75.5 53';
  return {
    back: <Path d={`${cap} Z`} fill={col} {...ol} />,
    front: (
      <>
        <Path d={`${cap} Q 71 50 68.5 45 Q 66 51 60 51.5 Q 56 49.5 54 45 Q 52 52 46.5 52.5 Q 42.5 50.5 41 46 Q 39 51.5 33.5 52 Q 30.5 51 29.5 47.5 Q 28 52 24.5 53 Z`} fill={col} {...ol} />
        <Path d="M 34 26 Q 43 20.5 53 21" fill="none" stroke={hi} strokeWidth={3} strokeLinecap="round" />
        <Path d="M 63.5 22 Q 69 31 67.5 41 M 47 27 Q 44 35 45.5 43" fill="none" stroke="#E8B33A" strokeWidth={2.2} strokeLinecap="round" />
      </>
    ),
  };
}

const CAP = 'M 25.5 50 C 23 29 36 18.5 50 18.5 C 64 18.5 77 29 74.5 50';
const CURTAIN = `${CAP} L 71 49 C 70.5 40 62 33 50 30 C 38 33 29.5 40 29 49 Z`;

function hairBuns(col: string, hi: string): Hair {
  return {
    back: (
      <>
        <Circle cx={29} cy={18} r={10.5} fill={col} {...ol} />
        <Circle cx={71} cy={18} r={10.5} fill={col} {...ol} />
        <Path d="M 23.5 16.5 q 4.5 -6 10 -1.5 M 65.5 16.5 q 4.5 -6 10 -1.5" fill="none" stroke={hi} strokeWidth={2.6} strokeLinecap="round" />
        <Path d={`${CAP} Z`} fill={col} {...ol} />
      </>
    ),
    front: (
      <>
        <Path d={CURTAIN} fill={col} {...ol} />
        <Path d="M 36 26 Q 42 22.5 48 22.5" fill="none" stroke={hi} strokeWidth={2.6} strokeLinecap="round" />
        <Ellipse cx={34.5} cy={25.5} rx={4.4} ry={2.6} fill={C.yellow} stroke={INK} strokeWidth={2.4} transform="rotate(-42 34.5 25.5)" />
        <Ellipse cx={65.5} cy={25.5} rx={4.4} ry={2.6} fill={C.yellow} stroke={INK} strokeWidth={2.4} transform="rotate(42 65.5 25.5)" />
      </>
    ),
  };
}

function hairTopKnot(col: string, hi: string): Hair {
  return {
    back: (
      <>
        <Circle cx={50} cy={13} r={10} fill={col} {...ol} />
        <Path d="M 44.5 11 q 5 -5.5 10.5 -1" fill="none" stroke={hi} strokeWidth={2.6} strokeLinecap="round" />
        <Path d={`${CAP} Z`} fill={col} {...ol} />
      </>
    ),
    front: (
      <>
        <Path d={CURTAIN} fill={col} {...ol} />
        <Path d="M 53 22.5 Q 60 23 65 28" fill="none" stroke={hi} strokeWidth={2.6} strokeLinecap="round" />
      </>
    ),
  };
}

function hairSwoop(col: string, hi: string): Hair {
  return {
    back: <Path d={`${CAP} Z`} fill={col} {...ol} />,
    front: (
      <>
        <Path d={`${CAP} L 71.6 47 C 71 41 67 36.5 61 34.5 C 51 40 38 39.5 31 35.5 C 29 40 28.4 44 28.4 48 Z`} fill={col} {...ol} />
        <Path d="M 40 24.5 Q 51 20.5 62 25" fill="none" stroke={hi} strokeWidth={2.8} strokeLinecap="round" />
      </>
    ),
  };
}

function hairPony(col: string, hi: string): Hair {
  return {
    back: (
      <>
        <Path d="M 68 22 C 80 14 92 22 89 36 C 87 45 82 50 84 58 C 76 54 73 44 75 36 C 72 34 69 28 68 22 Z" fill={col} {...ol} />
        <Path d="M 80 23 Q 85 27 83.5 34" fill="none" stroke={hi} strokeWidth={2.6} strokeLinecap="round" />
        <Path d={`${CAP} Z`} fill={col} {...ol} />
      </>
    ),
    front: (
      <>
        <Path d={`${CAP} L 71.6 47 C 71 41 68 37 64 35 C 55 39.5 42 40.5 28.6 46 Z`} fill={col} {...ol} />
        <Path d="M 37 25.5 Q 47 20.5 59 23.5" fill="none" stroke={hi} strokeWidth={2.8} strokeLinecap="round" />
        <Ellipse cx={72.5} cy={25.5} rx={3} ry={4.6} fill={C.green} stroke={INK} strokeWidth={2.4} transform="rotate(-50 72.5 25.5)" />
      </>
    ),
  };
}

function hairSpikes(col: string, tip: string): Hair {
  const top: [number, number][] = [[26.8, 45], [23.5, 7], [40, 18.5], [50, 3.5], [60, 18.5], [76.5, 7], [73.2, 45]];
  const fringe: [number, number][] = [[70, 36], [63.5, 40], [58, 34.5], [51, 40], [44.5, 34.5], [38, 40], [31, 35.5]];
  const d = `M ${[...top, ...fringe].map((p) => p.join(' ')).join(' L ')} Z`;
  const tips: string[] = [];
  for (let i = 1; i < top.length - 1; i += 2) {
    const [tx, ty] = top[i], [ax, ay] = top[i - 1], [bx, by] = top[i + 1];
    const ka = 12 / Math.hypot(ax - tx, ay - ty), kb = 12 / Math.hypot(bx - tx, by - ty);
    tips.push(`${tx},${ty} ${n(tx + (ax - tx) * ka)},${n(ty + (ay - ty) * ka)} ${n(tx + (bx - tx) * kb)},${n(ty + (by - ty) * kb)}`);
  }
  return {
    front: (
      <>
        <Path d={d} fill={col} />
        {tips.map((p) => <Polygon key={p} points={p} fill={tip} />)}
        <Path d={d} fill="none" {...ol} />
      </>
    ),
  };
}

function beanie(col: string, cuff: string, rib: string, hairCol: string): Hair {
  return {
    front: (
      <>
        <Circle cx={30.4} cy={41.5} r={2.8} fill={hairCol} stroke={INK} strokeWidth={2.4} />
        <Circle cx={69.6} cy={41.5} r={2.8} fill={hairCol} stroke={INK} strokeWidth={2.4} />
        <Path d="M 26.5 35 C 24.5 18 37 9 52 10 C 66 11 76 20 73.5 35 Z" fill={col} {...ol} />
        <Path d="M 35 19 Q 41 14.5 49 14.5" fill="none" stroke="#FF8A7E" strokeWidth={2.8} strokeLinecap="round" />
        <Rect x={24} y={28.5} width={52} height={10.5} rx={5.2} fill={cuff} {...ol} />
        <Path d="M 32 31.5 L 32 36 M 38 31.5 L 38 36 M 44 31.5 L 44 36 M 50 31.5 L 50 36 M 56 31.5 L 56 36 M 62 31.5 L 62 36 M 68 31.5 L 68 36" stroke={rib} strokeWidth={2.2} strokeLinecap="round" />
      </>
    ),
  };
}

function hijab(col: string, shade: string): Hair {
  const xl = 50 - dx(86), xr = 50 + dx(86);
  const outer = `M 50 16 C 31 16 23 29 23 46 C 23 60 25 72 ${xl} 86 A 44 44 0 0 0 ${xr} 86 C 75 72 77 60 77 46 C 77 29 69 16 50 16 Z`;
  return {
    top: (
      <>
        <Path d={`${outer} M 50 33 C 39 33 31.5 41 31.5 53 C 31.5 65 39 73.5 50 73.5 C 61 73.5 68.5 65 68.5 53 C 68.5 41 61 33 50 33 Z`} fill={col} fillRule="evenodd" {...ol} />
        <Path d="M 33 68 C 40 80 54 84 70 80 M 31 44 C 28.5 52 29 60 31 66" fill="none" stroke={shade} strokeWidth={2.6} strokeLinecap="round" />
      </>
    ),
  };
}

// ───────────────────────── the cast ─────────────────────────

interface Char extends Hair {
  bg: string;
  skin: string;
  shade: string;
  deep: string;
  ears?: boolean;
  eyeY?: number;
  /** glasses: the lenses ARE the eyes (fixed, bigger, thick rim) */
  eyeS?: number;
  browDy?: number;
  mouthK?: number;
  mouthDy?: number;
  lashes?: boolean;
  freckles?: boolean;
  bags?: boolean;
  sparkle?: boolean;
  oneEye?: boolean;
  body: React.ReactNode;
  mid?: React.ReactNode;
  collar?: React.ReactNode;
  tune?: (m: Mood, f: Face) => Face;
}

const HOODIE = '#EFA21E';
const cords = (
  <>
    <Path d="M 45.6 82 L 44.6 90.5 M 54.4 82 L 55.4 90.5" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
    <Circle cx={44.5} cy={91.5} r={1.9} fill={C.paper} stroke={INK} strokeWidth={1.8} />
    <Circle cx={55.5} cy={91.5} r={1.9} fill={C.paper} stroke={INK} strokeWidth={1.8} />
  </>
);

const CAST: Record<Exclude<PersonId, 'you'>, Char> = {
  dev: {
    bg: C.yellow, skin: '#D9A06B', shade: '#C08650', deep: '#A46C3A', ears: true,
    ...hairCurly('#4A2E2A', '#7A5446', true),
    body: tee(HOODIE),
    mid: <Path d="M 32 82 C 30 68 40 66 50 66 C 60 66 70 68 68 82 Z" fill="#D98C0E" {...ol} />,
    collar: cords,
    tune: (m, f) => (m === 'neutral' ? { ...f, mouth: 'grin', br: [-2.6, -1.4, 2.4], blush: 0.6 } : f),
  },
  bea: {
    bg: C.red, skin: '#FFE1CB', shade: '#F4C3A4', deep: '#E0A583', eyeY: 55, eyeS: 1.3, browDy: -3.4, mouthDy: 2,
    ...hairBob('#3D3263', '#6E62B0', 34.5),
    top: (
      <>
        <Path d="M 47.4 54 Q 50 51.6 52.6 54 M 32.6 55.5 L 29.8 54.6 M 67.4 55.5 L 70.2 54.6" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      </>
    ),
    body: tee(C.violet),
    collar: (
      <>
        <Path d="M 41.5 75.5 L 50 83.5 L 42.5 90.5 L 35 80.5 Z" fill="#FFFFFF" {...ol3} />
        <Path d="M 58.5 75.5 L 50 83.5 L 57.5 90.5 L 65 80.5 Z" fill="#FFFFFF" {...ol3} />
        <Circle cx={50} cy={85.5} r={2.5} fill={C.yellow} stroke={INK} strokeWidth={2} />
      </>
    ),
    tune: (m, f) => {
      if (m === 'neutral') return { ...f, lidT: 0.16, mouth: 'prim', bl: [0.8, 1.4, 0.4], br: [-4.2, -2.8, 2.8], blush: 0.3 };
      if (m === 'smug') return { ...f, br: [-4.6, -2.8, 2.8] };
      return f;
    },
  },
  marcus: {
    bg: C.blue, skin: '#8D5A3B', shade: '#74452B', deep: '#5E3520', ears: true, bags: true,
    ...beanie(C.red, '#E23A2E', '#A8261D', '#2B2247'),
    body: tee(C.paper),
    mid: (
      <>
        <Path d="M 33 82 C 32 66 68 66 67 82" fill="none" stroke={INK} strokeWidth={8.6} strokeLinecap="round" />
        <Path d="M 33 82 C 32 66 68 66 67 82" fill="none" stroke={C.yellow} strokeWidth={4} strokeLinecap="round" />
      </>
    ),
    collar: (
      <>
        <Rect x={35.6} y={78} width={5.4} height={10.5} rx={2.5} fill={C.ink3} stroke={INK} strokeWidth={2.4} />
        <Rect x={27.6} y={76.4} width={10.8} height={13.6} rx={5.2} fill={C.yellow} {...ol} />
        <Path d="M 31.2 80.5 L 31.2 85" stroke="#FFE9A6" strokeWidth={2.2} strokeLinecap="round" />
        <Rect x={59} y={78} width={5.4} height={10.5} rx={2.5} fill={C.ink3} stroke={INK} strokeWidth={2.4} />
        <Rect x={61.6} y={76.4} width={10.8} height={13.6} rx={5.2} fill={C.yellow} {...ol} />
        <Path d="M 68.8 80.5 L 68.8 85" stroke="#FFE9A6" strokeWidth={2.2} strokeLinecap="round" />
      </>
    ),
    tune: (m, f) => {
      if (m === 'shocked' || f.eye === 'arc') return f;
      const g = { ...f, lidT: Math.max(f.lidT, m === 'guilty' ? 0.34 : 0.5) };
      if (m === 'neutral') return { ...g, py: 0.4, mouth: 'smirkS', bl: [0.6, 0.2, 0.6], br: [0.6, 0.2, 0.6], blush: 0.3 };
      return g;
    },
  },
  priya: {
    bg: C.violet, skin: '#BC7D50', shade: '#A36638', deep: '#874F28', lashes: true,
    ...hairLong('#3A2140', '#6B4474'),
    top: (
      <>
        <Circle cx={26} cy={67.5} r={5} fill="none" stroke={INK} strokeWidth={5.6} />
        <Circle cx={26} cy={67.5} r={5} fill="none" stroke={C.yellow} strokeWidth={2.4} />
        <Circle cx={74} cy={67.5} r={5} fill="none" stroke={INK} strokeWidth={5.6} />
        <Circle cx={74} cy={67.5} r={5} fill="none" stroke={C.yellow} strokeWidth={2.4} />
      </>
    ),
    body: tee(C.green),
    collar: <Circle cx={50} cy={86.5} r={2.3} fill={C.yellow} stroke={INK} strokeWidth={2} />,
    tune: (m, f) => (m === 'neutral' ? { ...f, lidT: 0.24, px: 0.8, mouth: 'smirkS', bl: [0.4, 0.4, 1], br: [-2.6, -1.4, 2.4] } : f),
  },
  ollie: {
    bg: C.green, skin: '#FFD6B4', shade: '#F4B892', deep: '#DE9468', ears: true, eyeY: 55, mouthDy: 0.8, freckles: true,
    ...hairFloppy('#FFD45E', '#FFF0B0'),
    body: (
      <>
        <Path d={`M ${50 - dx(73)} 73 C 22 69.5 32 70.5 40 74 L 60 74 C 68 70.5 78 69.5 ${50 + dx(73)} 73 A 44 44 0 0 1 ${50 - dx(73)} 73 Z`} fill={C.violet} {...ol} />
        <Path d="M 21.5 77.5 Q 25 82 25.5 87 M 78.5 77.5 Q 75 82 74.5 87" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
      </>
    ),
    mid: <Path d="M 23 85 C 18 62 36 59 50 59 C 64 59 82 62 77 85 Z" fill="#6648E6" {...ol} />,
    collar: (
      <>
        <Path d="M 40.5 83 L 39.8 91.6 M 59.5 83 L 60 87" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        <Circle cx={39.7} cy={92.6} r={1.9} fill={C.paper} stroke={INK} strokeWidth={1.8} />
        <Circle cx={60.1} cy={88} r={1.9} fill={C.paper} stroke={INK} strokeWidth={1.8} />
      </>
    ),
    tune: (m, f) => {
      const g = { ...f, blush: Math.max(f.blush, 0.7) };
      return m === 'neutral' ? { ...g, bl: [1.4, -1.6, 0.8], br: [1.4, -1.6, 0.8], blush: 0.9 } : g;
    },
  },
  jo: {
    bg: C.pink, skin: '#A86B45', shade: '#8E5632', deep: '#754224', ears: true, lashes: true, sparkle: true,
    ...hairBuns('#F0338A', '#FF8CC0'),
    top: (
      <>
        <Polygon points={starPts(73.6, 63.5, 5.4, 2.4)} fill={C.yellow} stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
        <Circle cx={26.6} cy={60.6} r={1.8} fill={C.yellow} stroke={INK} strokeWidth={1.6} />
      </>
    ),
    body: tee(C.yellow),
    collar: <Path d="M 43 74.6 Q 50 77 57 74.6" fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />,
    tune: (m, f) => (m === 'neutral' ? { ...f, mouth: 'openS', bl: [-1.6, -1.6, 2.2], br: [-1.6, -1.6, 2.2], blush: 0.7 } : f),
  },
  kenji: {
    bg: C.orange, skin: '#F9D2A4', shade: '#EBB582', deep: '#D2925A', sparkle: true,
    ...hairSpikes('#2B2247', '#FFE66D'),
    top: (
      <>
        <Path d="M 22.5 48 C 20 13 80 13 77.5 48" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
        <Path d="M 22.5 48 C 20 13 80 13 77.5 48" fill="none" stroke={C.blue} strokeWidth={4.4} strokeLinecap="round" />
        <Rect x={24.6} y={44.5} width={6} height={19} rx={3} fill={C.ink3} stroke={INK} strokeWidth={2.4} />
        <Rect x={69.4} y={44.5} width={6} height={19} rx={3} fill={C.ink3} stroke={INK} strokeWidth={2.4} />
        <Rect x={14.6} y={42} width={12.6} height={24} rx={6} fill={C.blue} {...ol} />
        <Rect x={72.8} y={42} width={12.6} height={24} rx={6} fill={C.blue} {...ol} />
        <Path d="M 18.6 47.5 L 18.6 55 M 81.4 47.5 L 81.4 55" stroke="#C4E8FF" strokeWidth={2.4} strokeLinecap="round" />
      </>
    ),
    body: tee(C.green, <Path d="M 41.5 77.5 L 50 91.5 L 58.5 77.5 Z" fill="#FFFFFF" {...ol3} />),
    tune: (m, f) => {
      if (m === 'neutral') return { ...f, es: 1.1, pr: 3.9, mouth: 'open', bl: [-2.8, -2.8, 2.4], br: [-2.8, -2.8, 2.4], blush: 0.6 };
      return f;
    },
  },
  wren: {
    bg: '#B9A7E8', skin: '#FBE9E1', shade: '#EFCFC4', deep: '#D9AEA2', oneEye: true, mouthK: 0.62,
    back: <Path d="M 23 68 L 23 43 C 23 25 36 16.5 50 16.5 C 64 16.5 77 25 77 43 L 77 68 Q 77 72.5 72.5 72.5 L 27.5 72.5 Q 23 72.5 23 68 Z" fill="#E4DCF5" {...ol} />,
    front: (
      <>
        <Path d="M 23 55 L 23 43 C 23 25 36 16.5 50 16.5 C 64 16.5 77 25 77 43 L 77 58 Q 76.5 67 68 66.5 C 57 65.5 51.5 58 51 49 C 50.5 39 45 31.5 38 28 C 32.5 31 28.8 39 28.8 55 Z" fill="#E4DCF5" />
        <Path d="M 23 55 L 23 43 C 23 25 36 16.5 50 16.5 C 64 16.5 77 25 77 43 L 77 58 Q 76.5 67 68 66.5 C 57 65.5 51.5 58 51 49 C 50.5 39 45 31.5 38 28 C 32.5 31 28.8 39 28.8 55" fill="none" {...ol} />
        <Path d="M 47 23 C 55 31 59.5 41 60 53 M 59 21.5 C 66 29 69.5 40 69.5 54" fill="none" stroke="#BFB1E2" strokeWidth={2.4} strokeLinecap="round" />
      </>
    ),
    body: tee(C.ink2),
    collar: (
      <>
        <Rect x={40} y={70.5} width={20} height={11} rx={3.6} fill={C.ink3} {...ol} />
        <Path d="M 46.6 77 L 46.6 79.6 M 53.4 77 L 53.4 79.6" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      </>
    ),
    tune: (m, f) => {
      if (m === 'shocked') return f;
      const g = f.eye === 'arc' ? { ...f, mouth: 'smile' as MouthKind, blush: 0.6 } : { ...f, lidT: Math.max(f.lidT, 0.3) };
      return m === 'neutral' ? { ...g, mouth: 'tiny', bl: [0.6, 0.8, 0], br: [0.6, 0.8, 0], blush: 0.2 } : g;
    },
  },
};

const YOU: Char[] = [
  { bg: C.white, skin: '#E9B182', shade: '#D4955F', deep: '#B97A47', ears: true, ...hairSwoop('#7A4728', '#A86A42'), body: tee(C.violet) },
  { bg: C.white, skin: '#FFDDC4', shade: '#F4BF9E', deep: '#DFA07C', lashes: true, ...hairLong('#C9502A', '#EE8452'), body: tee(C.green) },
  { bg: C.white, skin: '#7E4E32', shade: '#683C24', deep: '#522C18', ears: true, ...hairCurly('#2B2247', '#51457E', false), body: tee(C.yellow) },
  { bg: C.white, skin: '#FFD9B8', shade: '#F3BA94', deep: '#DD9A70', ears: true, lashes: true, ...hairTopKnot('#FFD45E', '#FFF0B0'), body: tee(C.pink) },
  { bg: C.white, skin: '#C98B5C', shade: '#B07242', deep: '#945B30', lashes: true, ...hijab(C.blue, '#2E96DC'), body: tee(C.blue) },
  { bg: C.white, skin: '#FFE3D0', shade: '#F5C6AC', deep: '#E0A385', ears: true, freckles: true, ...hairPony('#F2702A', '#FFA26A'), body: tee(C.blue) },
];

// ───────────────────────── renderer ─────────────────────────

const faceCache = new Map<string, Face>();
function faceFor(key: string, ch: Char, mood: Mood): Face {
  const k = `${key}:${mood}`;
  let f = faceCache.get(k);
  if (!f) {
    f = ch.tune ? ch.tune(mood, BASE[mood]) : BASE[mood];
    if (ch.eyeS) f = { ...f, es: ch.eyeS * (mood === 'shocked' ? 1.05 : 1), pr: f.pr * 1.1, px: f.px * 1.3 };
    faceCache.set(k, f);
  }
  return f;
}

const NECK_D = 'M 43 66 L 43 76.5 Q 50 83.5 57 76.5 L 57 66';
const SWEAT_D = 'M 76 29.5 C 80.4 35.5 81 41 76 41 C 71 41 71.6 35.5 76 29.5 Z';
const VEIN_D = 'M 69 24.5 Q 72 27.5 69 30.5 M 77 24.5 Q 74 27.5 77 30.5 M 70 23.5 Q 73 26.5 76 23.5 M 70 31.5 Q 73 28.5 76 31.5';

function AvatarImpl({ id, size, mood = 'neutral', look = 0, bg = true }: AvatarProps): React.JSX.Element {
  const li = ((Math.round(look) % YOU_LOOKS) + YOU_LOOKS) % YOU_LOOKS;
  const ch = id === 'you' ? YOU[li] : CAST[id] ?? YOU[0];
  const f = faceFor(id === 'you' ? `you${li}` : id, ch, BASE[mood] ? mood : 'neutral');
  const ey = ch.eyeY ?? 53;
  const by = ey - 10 + (ch.browDy ?? 0);
  const xl = 40.2, xr = 59.8;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {bg ? <Circle cx={50} cy={54} r={44} fill={ch.bg} /> : null}
      {ch.back}
      {ch.body}
      {bg ? <Circle cx={50} cy={54} r={44} fill="none" stroke={INK} strokeWidth={SW} /> : null}
      {ch.mid}
      <Path d={NECK_D} fill={ch.skin} {...ol} />
      <Ellipse cx={50} cy={76} rx={5.4} ry={3.4} fill={ch.shade} />
      {ch.collar}
      {ch.ears ? (
        <>
          <Circle cx={27.6} cy={55} r={5.2} fill={ch.skin} {...ol} />
          <Circle cx={72.4} cy={55} r={5.2} fill={ch.skin} {...ol} />
          <Circle cx={27.2} cy={55} r={1.9} fill={ch.shade} />
          <Circle cx={72.8} cy={55} r={1.9} fill={ch.shade} />
        </>
      ) : null}
      <Rect x={28} y={28} width={44} height={46} rx={21} ry={22} fill={ch.skin} {...ol} />
      {f.blush > 0 ? (
        <>
          <Ellipse cx={33.6} cy={ey + 9.4} rx={4.6} ry={2.9} fill="#FF4F7B" fillOpacity={f.blush * 0.55} />
          {ch.oneEye ? null : <Ellipse cx={66.4} cy={ey + 9.4} rx={4.6} ry={2.9} fill="#FF4F7B" fillOpacity={f.blush * 0.55} />}
        </>
      ) : null}
      {ch.freckles ? (
        <>
          <Circle cx={31.6} cy={ey + 6.4} r={0.95} fill={ch.deep} />
          <Circle cx={34.6} cy={ey + 7.6} r={0.95} fill={ch.deep} />
          <Circle cx={37.2} cy={ey + 6} r={0.95} fill={ch.deep} />
          <Circle cx={68.4} cy={ey + 6.4} r={0.95} fill={ch.deep} />
          <Circle cx={65.4} cy={ey + 7.6} r={0.95} fill={ch.deep} />
          <Circle cx={62.8} cy={ey + 6} r={0.95} fill={ch.deep} />
        </>
      ) : null}
      {ch.bags && f.eye === 'open' ? (
        <Path d={`M ${xl - 4.4} ${ey + 8.8} Q ${xl} ${ey + 10.6} ${xl + 4.4} ${ey + 8.8} M ${xr - 4.4} ${ey + 8.8} Q ${xr} ${ey + 10.6} ${xr + 4.4} ${ey + 8.8}`} fill="none" stroke={ch.deep} strokeWidth={1.8} strokeLinecap="round" />
      ) : null}
      <Eye ex={xl} ey={ey} side={-1} f={f} lidColor={ch.shade} lashes={ch.lashes} sparkle={ch.sparkle} rim={!!ch.eyeS} />
      {ch.oneEye ? null : <Eye ex={xr} ey={ey} side={1} f={f} lidColor={ch.shade} lashes={ch.lashes} sparkle={ch.sparkle} rim={!!ch.eyeS} />}
      <Path d={`M 48.4 ${ey + 5.4} Q 50 ${ey + 7.2} 51.6 ${ey + 5.4}`} fill="none" stroke={ch.deep} strokeWidth={2.2} strokeLinecap="round" />
      <Mouth kind={f.mouth} k={ch.mouthK ?? 1} dy={ch.mouthDy ?? 0} />
      {f.tear ? <Path d={`M 35.6 ${ey + 7} C 38.4 ${ey + 10.6} 38.6 ${ey + 14} 35.6 ${ey + 14} C 32.6 ${ey + 14} 32.8 ${ey + 10.6} 35.6 ${ey + 7} Z`} fill={DROP} stroke={INK} strokeWidth={2} strokeLinejoin="round" /> : null}
      {ch.front}
      {ch.top}
      <BrowPath ex={xl} by={by} side={-1} b={f.bl} w={f.bw} />
      {ch.oneEye ? null : <BrowPath ex={xr} by={by} side={1} b={f.br} w={f.bw} />}
      {f.sweat ? <Path d={SWEAT_D} fill={DROP} stroke={INK} strokeWidth={2.2} strokeLinejoin="round" /> : null}
      {f.vein ? (
        <>
          <Path d={VEIN_D} fill="none" stroke={INK} strokeWidth={5.4} strokeLinecap="round" />
          <Path d={VEIN_D} fill="none" stroke={C.red} strokeWidth={2.4} strokeLinecap="round" />
        </>
      ) : null}
    </Svg>
  );
}

export const Avatar = React.memo(AvatarImpl);
