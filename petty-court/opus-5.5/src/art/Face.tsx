// Roo Court cast portraits. Sticker / neo-brutalist cartoon: thick ink outlines, flat warm fills,
// one flat shade shape here and there. Everything lives in a 0..100 viewBox, no transforms,
// no clip paths, no gradients, so it renders the same on iOS and react-native-web.
import React, { memo, type ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Mood, PersonId } from '@/engine/types';
import { PEOPLE } from '@/data/people';

// ---------------------------------------------------------------------------------------------
// tokens + helpers

const INK = '#1B1511';
const SW = 3.5;
const WHITE = '#FFFFFF';
const MOUTH = '#6B2320';
const TONGUE = '#F27F8A';
const TEAR = '#7CC8F5';

const ink = (w: number = SW) =>
  ({ stroke: INK, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round' }) as const;
const line = (w: number = SW, color: string = INK) =>
  ({ stroke: color, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round', fill: 'none' }) as const;

const r1 = (n: number) => Math.round(n * 10) / 10;

function hex(c: string): [number, number, number] {
  const h = c.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
/** Mix two #rrggbb colours. t=0 -> a, t=1 -> b */
export function mix(a: string, b: string, t: number): string {
  const A = hex(a);
  const B = hex(b);
  return (
    '#' +
    A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
  );
}
const shade = (c: string, t = 0.22) => mix(c, '#2A1208', t);

/** Closed scalloped ellipse (curly hair, clouds, wig curls). */
function scallop(cx: number, cy: number, rx: number, ry: number, n: number, k = 0.62, a0 = 0): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = ((a0 + (360 * i) / n) * Math.PI) / 180;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n];
    const q = pts[i - 1];
    const r = Math.hypot(p[0] - q[0], p[1] - q[1]) * k;
    d += `A${r1(r)} ${r1(r)} 0 0 1 ${r1(p[0])} ${r1(p[1])}`;
  }
  return d + 'Z';
}
/** Arcs through the given points (no M). sweep 1 bulges "outward" when travelling clockwise. */
function bumps(pts: [number, number][], k = 0.62, sweep: 0 | 1 = 1): string {
  let d = '';
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    const [px, py] = pts[i - 1];
    const r = Math.hypot(x - px, y - py) * k;
    d += `A${r1(r)} ${r1(r)} 0 0 ${sweep} ${r1(x)} ${r1(y)}`;
  }
  return d;
}
/** Points evenly spaced on a quadratic curve. */
function qpts(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, n: number) {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]);
  }
  return out;
}
/** Rotate a list of points around (ox, oy) and emit them as a polygon path. */
function rotPts(pts: [number, number][], deg: number, ox: number, oy: number) {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x, y]) => [ox + (x - ox) * c - (y - oy) * s, oy + (x - ox) * s + (y - oy) * c] as [number, number]);
}
/** Path of a cubic outline given as flat [x,y,...] after rotation: M p0 C p1 p2 p3 C ... Z */
function rotCubic(flat: number[], deg: number, ox: number, oy: number): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
  const p = rotPts(pts, deg, ox, oy);
  let d = `M${r1(p[0][0])} ${r1(p[0][1])}`;
  for (let i = 1; i + 2 < p.length; i += 3) {
    d += `C${r1(p[i][0])} ${r1(p[i][1])} ${r1(p[i + 1][0])} ${r1(p[i + 1][1])} ${r1(p[i + 2][0])} ${r1(p[i + 2][1])}`;
  }
  return d + 'Z';
}

/** Rounded bar centred on (cx, cy), length l, thickness t, rotated deg. */
function capsule(cx: number, cy: number, l: number, t: number, deg: number): string {
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a) * (l / 2 - t / 2);
  const uy = Math.sin(a) * (l / 2 - t / 2);
  const nx = -Math.sin(a) * (t / 2);
  const ny = Math.cos(a) * (t / 2);
  const r = r1(t / 2);
  const P = (x: number, y: number) => `${r1(x)} ${r1(y)}`;
  return (
    `M${P(cx - ux + nx, cy - uy + ny)}L${P(cx + ux + nx, cy + uy + ny)}` +
    `A${r} ${r} 0 0 0 ${P(cx + ux - nx, cy + uy - ny)}L${P(cx - ux - nx, cy - uy - ny)}` +
    `A${r} ${r} 0 0 0 ${P(cx - ux + nx, cy - uy + ny)}Z`
  );
}

/** Egg-ish head with adjustable jaw. */
function headPath(hw: number, top: number, bottom: number, jaw: number, cx = 50): string {
  const h = bottom - top;
  const yMid = top + h * 0.46;
  return [
    `M${cx} ${top}`,
    `C${r1(cx + hw * 0.56)} ${top} ${r1(cx + hw)} ${r1(top + h * 0.17)} ${r1(cx + hw)} ${r1(yMid)}`,
    `C${r1(cx + hw)} ${r1(top + h * 0.8)} ${r1(cx + hw * jaw)} ${bottom} ${cx} ${bottom}`,
    `C${r1(cx - hw * jaw)} ${bottom} ${r1(cx - hw)} ${r1(top + h * 0.8)} ${r1(cx - hw)} ${r1(yMid)}`,
    `C${r1(cx - hw)} ${r1(top + h * 0.17)} ${r1(cx - hw * 0.56)} ${top} ${cx} ${top}Z`,
  ].join('');
}

// ---------------------------------------------------------------------------------------------
// expressions

type EyeKind =
  | 'dot'
  | 'wide'
  | 'shock'
  | 'half'
  | 'sleepy'
  | 'side'
  | 'kind'
  | 'sly'
  | 'arc'
  | 'angry'
  | 'sad';
type MouthKind =
  | 'smile'
  | 'cool'
  | 'smirk'
  | 'o'
  | 'grit'
  | 'frown'
  | 'open'
  | 'grin'
  | 'gap'
  | 'gapBig'
  | 'warm'
  | 'flat'
  | 'meh'
  | 'wobble';
/** [outerY, innerY, arch] for one brow */
type Brow = [number, number, number];
interface Expr {
  eyes: EyeKind;
  brows: [Brow, Brow];
  mouth: MouthKind;
  tear?: boolean;
  blush?: boolean;
}

const BROWS: Record<Mood, [Brow, Brow]> = {
  neutral: [
    [41.5, 41, 1.4],
    [41.5, 41, 1.4],
  ],
  smug: [
    [42.5, 43, 0.4],
    [35.5, 38.5, 3],
  ],
  shocked: [
    [36.5, 35.5, 3.2],
    [36.5, 35.5, 3.2],
  ],
  angry: [
    [38.5, 44, -0.4],
    [38.5, 44, -0.4],
  ],
  sad: [
    [43, 37.5, 0.6],
    [43, 37.5, 0.6],
  ],
  happy: [
    [39.5, 39, 2.4],
    [39.5, 39, 2.4],
  ],
};

function baseExpr(mood: Mood): Expr {
  switch (mood) {
    case 'smug':
      return { eyes: 'half', brows: BROWS.smug, mouth: 'smirk' };
    case 'shocked':
      return { eyes: 'shock', brows: BROWS.shocked, mouth: 'o' };
    case 'angry':
      return { eyes: 'angry', brows: BROWS.angry, mouth: 'grit' };
    case 'sad':
      return { eyes: 'sad', brows: BROWS.sad, mouth: 'wobble', tear: true };
    case 'happy':
      return { eyes: 'arc', brows: BROWS.happy, mouth: 'open', blush: true };
    default:
      return { eyes: 'dot', brows: BROWS.neutral, mouth: 'smile' };
  }
}

function exprFor(id: PersonId, mood: Mood): Expr {
  const e = baseExpr(mood);
  switch (id) {
    case 'dev':
      if (mood === 'neutral')
        return { eyes: 'dot', brows: [[42, 42.5, 0.8], [38.5, 40.5, 2]], mouth: 'cool' };
      return e;
    case 'marisol':
      if (mood === 'neutral') return { eyes: 'sly', brows: [[40.5, 41, 1.6], [38.5, 40, 2.2]], mouth: 'grin' };
      if (mood === 'happy') return { ...e, mouth: 'grin' };
      return e;
    case 'tom':
      if (mood === 'neutral') return { eyes: 'kind', brows: [[41.5, 40, 1.6], [41.5, 40, 1.6]], mouth: 'smile' };
      return e;
    case 'priya':
      if (mood === 'neutral') return { eyes: 'dot', brows: [[42, 41.5, 1], [35, 37.5, 3]], mouth: 'meh' };
      if (mood === 'smug') return { ...e, brows: [[42.5, 43, 0.4], [33, 36.5, 3.4]] };
      return e;
    case 'jules':
      if (mood === 'neutral') return { eyes: 'wide', brows: [[37.5, 37, 2.4], [37.5, 37, 2.4]], mouth: 'gap' };
      if (mood === 'happy') return { ...e, mouth: 'gapBig' };
      if (mood === 'angry') return { ...e, eyes: 'wide' };
      if (mood === 'smug') return { ...e, mouth: 'gap' };
      return e;
    case 'nana':
      if (mood === 'neutral') return { eyes: 'kind', brows: [[40.5, 39.5, 1.8], [40.5, 39.5, 1.8]], mouth: 'warm', blush: true };
      return { ...e, blush: true };
    case 'kenji':
      if (mood === 'neutral') return { eyes: 'sleepy', brows: [[42, 42, 0.6], [42, 42, 0.6]], mouth: 'flat' };
      if (mood === 'happy') return { ...e, mouth: 'smile' };
      if (mood === 'smug') return { ...e, eyes: 'sleepy' };
      return e;
    case 'bea':
      if (mood === 'neutral') return { eyes: 'side', brows: [[40, 43.5, 0.2], [37.5, 40.5, 1.6]], mouth: 'meh' };
      if (mood === 'smug') return { ...e, eyes: 'side' };
      return e;
    default:
      return e;
  }
}

const EYE_Y = 49;
const EYE_X = 9.2;

function Eye({ x, y, kind, side }: { x: number; y: number; kind: EyeKind; side: -1 | 1 }) {
  const ox = x + side * 4; // outer edge
  const ix = x - side * 4; // inner edge
  switch (kind) {
    case 'wide':
      return (
        <G>
          <Ellipse cx={x} cy={y} rx={5.6} ry={6.2} fill={WHITE} {...ink(3)} />
          <Circle cx={x - side * 0.9} cy={y + 0.6} r={2.3} fill={INK} />
          <Circle cx={x - side * 0.9 + 0.8} cy={y - 0.2} r={0.7} fill={WHITE} />
        </G>
      );
    case 'shock':
      return (
        <G>
          <Circle cx={x} cy={y - 0.5} r={6.2} fill={WHITE} {...ink(3)} />
          <Circle cx={x} cy={y - 0.2} r={1.7} fill={INK} />
        </G>
      );
    case 'half':
      return (
        <G>
          <Path d={`M${x - 3.6} ${y - 0.4}A3.6 3.8 0 0 0 ${x + 3.6} ${y - 0.4}Z`} fill={INK} />
          <Path d={`M${x - 4.6} ${y - 0.6}L${x + 4.6} ${y - 0.2}`} {...line(3.2)} />
        </G>
      );
    case 'sleepy':
      return (
        <G>
          <Path d={`M${x - 3.6} ${y + 0.6}A3.6 3 0 0 0 ${x + 3.6} ${y + 0.6}Z`} fill={INK} />
          <Path d={`M${x - 4.8} ${y + 1}Q${x} ${y - 1.2} ${x + 4.8} ${y + 1}`} {...line(3.2)} />
          <Path d={`M${x - 3} ${y + 6.2}Q${x} ${y + 7.6} ${x + 3} ${y + 6.2}`} {...line(1.8)} />
        </G>
      );
    case 'side':
      return (
        <G>
          <Path
            d={`M${x - 4.6} ${y}Q${x} ${y - 3.6} ${x + 4.6} ${y}Q${x} ${y + 3.4} ${x - 4.6} ${y}Z`}
            fill={WHITE}
            {...ink(2.6)}
          />
          <Circle cx={x + 2} cy={y + 0.2} r={2.2} fill={INK} />
          <Path d={`M${x - 5.2} ${y - 1.4}Q${x} ${y - 3.6} ${x + 5.2} ${y - 1.4}`} {...line(3.4)} />
        </G>
      );
    case 'kind':
      return (
        <G>
          <Ellipse cx={x} cy={y} rx={3} ry={3.7} fill={INK} />
          <Circle cx={x + 1} cy={y - 1.3} r={1.05} fill={WHITE} />
          <Path d={`M${x - 3.4} ${y + 5.6}Q${x} ${y + 3.8} ${x + 3.4} ${y + 5.6}`} {...line(2)} />
        </G>
      );
    case 'sly':
      return (
        <G>
          <Path
            d={`M${x - 3.7} ${y + 1.6}C${x - 3.7} ${y - 5.4} ${x + 3.7} ${y - 5.4} ${x + 3.7} ${y + 1.6}Q${x} ${y - 0.2} ${x - 3.7} ${y + 1.6}Z`}
            fill={INK}
          />
          <Circle cx={x + 1} cy={y - 1.6} r={1} fill={WHITE} />
        </G>
      );
    case 'arc':
      return <Path d={`M${x - 4.2} ${y + 1.6}Q${x} ${y - 4.6} ${x + 4.2} ${y + 1.6}`} {...line(3.4)} />;
    case 'angry':
      return (
        <Path
          d={`M${ox} ${y - 2.6}L${ix} ${y + 0.4}C${ix} ${y + 5.4} ${ox} ${y + 5.6} ${ox} ${y - 2.6}Z`}
          fill={INK}
          {...ink(1.2)}
        />
      );
    case 'sad':
      return (
        <G>
          <Path
            d={`M${ix} ${y - 3.4}L${ox} ${y - 1}C${ox} ${y + 5.6} ${ix} ${y + 5.8} ${ix} ${y - 3.4}Z`}
            fill={INK}
            {...ink(1.2)}
          />
          <Circle cx={x + 0.6} cy={y + 0.4} r={1.3} fill={WHITE} />
          <Circle cx={x - 1.2} cy={y + 2.6} r={0.6} fill={WHITE} />
        </G>
      );
    default:
      return (
        <G>
          <Ellipse cx={x} cy={y} rx={3.1} ry={4} fill={INK} />
          <Circle cx={x + 1.1} cy={y - 1.4} r={1.1} fill={WHITE} />
        </G>
      );
  }
}

function Brows({ brows, y = 0, spread = 0, w = 3.8 }: { brows: [Brow, Brow]; y?: number; spread?: number; w?: number }) {
  const [L, R] = brows;
  const lo = 34.5 - spread;
  const li = 45.5 - spread * 0.4;
  const ri = 54.5 + spread * 0.4;
  const ro = 65.5 + spread;
  const d =
    `M${lo} ${L[0] + y}Q${r1((lo + li) / 2)} ${r1((L[0] + L[1]) / 2 - L[2] * 2 + y)} ${li} ${L[1] + y}` +
    `M${ri} ${R[1] + y}Q${r1((ri + ro) / 2)} ${r1((R[0] + R[1]) / 2 - R[2] * 2 + y)} ${ro} ${R[0] + y}`;
  return <Path d={d} {...line(w)} />;
}

function Mouth({ kind, y = 0, crumb }: { kind: MouthKind; y?: number; crumb?: boolean }) {
  const Y = (v: number) => r1(v + y);
  let el: ReactNode;
  switch (kind) {
    case 'cool':
      el = <Path d={`M44.5 ${Y(64.2)}Q51 ${Y(67.4)} 56.2 ${Y(62.6)}`} {...line(3.3)} />;
      break;
    case 'smirk':
      el = (
        <G>
          <Path d={`M44 ${Y(65.2)}Q51 ${Y(66.8)} 56.6 ${Y(61.8)}`} {...line(3.3)} />
          <Path d={`M55.2 ${Y(60.6)}Q57.8 ${Y(60.9)} 58 ${Y(63.4)}`} {...line(2.4)} />
        </G>
      );
      break;
    case 'o':
      el = <Ellipse cx={50} cy={Y(66.2)} rx={3.9} ry={4.9} fill={MOUTH} {...ink(3)} />;
      break;
    case 'grit':
      el = (
        <G>
          <Rect x={42.4} y={Y(61.2)} width={15.2} height={7} rx={3.2} fill={WHITE} {...ink(3)} />
          <Path
            d={`M43.4 ${Y(64.7)}L56.6 ${Y(64.7)}M46.5 ${Y(61.8)}L46.5 ${Y(67.6)}M50 ${Y(61.8)}L50 ${Y(67.6)}M53.5 ${Y(61.8)}L53.5 ${Y(67.6)}`}
            {...line(1.6)}
          />
        </G>
      );
      break;
    case 'frown':
      el = <Path d={`M44.5 ${Y(67)}Q50 ${Y(62.4)} 55.5 ${Y(67)}`} {...line(3.3)} />;
      break;
    case 'wobble':
      el = (
        <Path
          d={`M44 ${Y(67)}Q45.5 ${Y(64.2)} 47.3 ${Y(65.4)}Q49 ${Y(66.4)} 50.4 ${Y(64.6)}Q52 ${Y(62.8)} 53.6 ${Y(64.6)}Q55 ${Y(66)} 56 ${Y(67.2)}`}
          {...line(3)}
        />
      );
      break;
    case 'open':
      el = (
        <G>
          <Path d={`M41.5 ${Y(61)}Q50 ${Y(62.6)} 58.5 ${Y(61)}Q57.6 ${Y(72.4)} 50 ${Y(72.4)}Q42.4 ${Y(72.4)} 41.5 ${Y(61)}Z`} fill={MOUTH} />
          <Path d={`M45.2 ${Y(69.8)}Q50 ${Y(66.6)} 54.8 ${Y(69.8)}Q52.6 ${Y(72.2)} 50 ${Y(72.2)}Q47.4 ${Y(72.2)} 45.2 ${Y(69.8)}Z`} fill={TONGUE} />
          <Path d={`M42.4 ${Y(61.6)}Q50 ${Y(62.9)} 57.6 ${Y(61.6)}L57.2 ${Y(63.6)}Q50 ${Y(64.9)} 42.8 ${Y(63.6)}Z`} fill={WHITE} />
          <Path d={`M41.5 ${Y(61)}Q50 ${Y(62.6)} 58.5 ${Y(61)}Q57.6 ${Y(72.4)} 50 ${Y(72.4)}Q42.4 ${Y(72.4)} 41.5 ${Y(61)}Z`} fill="none" {...ink(3)} />
        </G>
      );
      break;
    case 'grin':
      // lopsided toothy grin, right corner up
      el = (
        <G>
          <Path d={`M41.6 ${Y(61.6)}Q50 ${Y(63.4)} 59 ${Y(59.4)}Q58.2 ${Y(70.4)} 49.4 ${Y(70.2)}Q42.6 ${Y(70)} 41.6 ${Y(61.6)}Z`} fill={MOUTH} />
          <Path d={`M45.4 ${Y(68.4)}Q50.4 ${Y(65.4)} 55.8 ${Y(67.6)}Q53 ${Y(70.3)} 49.4 ${Y(70.2)}Q47 ${Y(70)} 45.4 ${Y(68.4)}Z`} fill={TONGUE} />
          <Path d={`M42.2 ${Y(62.2)}Q50 ${Y(64)} 58.6 ${Y(60)}L58.2 ${Y(62.4)}Q50 ${Y(66.2)} 42.8 ${Y(64.3)}Z`} fill={WHITE} />
          <Path d={`M41.6 ${Y(61.6)}Q50 ${Y(63.4)} 59 ${Y(59.4)}Q58.2 ${Y(70.4)} 49.4 ${Y(70.2)}Q42.6 ${Y(70)} 41.6 ${Y(61.6)}Z`} fill="none" {...ink(3)} />
        </G>
      );
      break;
    case 'gap':
    case 'gapBig': {
      const big = kind === 'gapBig';
      const b = big ? 73 : 69.6;
      el = (
        <G>
          <Path d={`M40.5 ${Y(61)}Q50 ${Y(63)} 59.5 ${Y(61)}Q58.6 ${Y(b)} 50 ${Y(b)}Q41.4 ${Y(b)} 40.5 ${Y(61)}Z`} fill={MOUTH} {...ink(3)} />
          {big ? (
            <Path d={`M45 ${Y(70.6)}Q50 ${Y(67)} 55 ${Y(70.6)}Q53 ${Y(72.6)} 50 ${Y(72.6)}Q47 ${Y(72.6)} 45 ${Y(70.6)}Z`} fill={TONGUE} />
          ) : null}
          <Path d={`M44.6 ${Y(62.2)}L44.9 ${Y(66.8)}Q47 ${Y(67.6)} 49 ${Y(66.8)}L49 ${Y(62.6)}Z`} fill={WHITE} {...ink(1.8)} />
          <Path d={`M51 ${Y(62.6)}L51 ${Y(66.8)}Q53 ${Y(67.6)} 55.1 ${Y(66.8)}L55.4 ${Y(62.2)}Z`} fill={WHITE} {...ink(1.8)} />
        </G>
      );
      break;
    }
    case 'warm':
      el = (
        <G>
          <Path d={`M42.6 ${Y(61.6)}Q50 ${Y(63.6)} 57.4 ${Y(61.6)}Q56 ${Y(68.8)} 50 ${Y(68.8)}Q44 ${Y(68.8)} 42.6 ${Y(61.6)}Z`} fill={WHITE} {...ink(3)} />
          <Path d={`M44.6 ${Y(65.6)}Q50 ${Y(67.2)} 55.4 ${Y(65.6)}`} {...line(1.6)} />
        </G>
      );
      break;
    case 'flat':
      el = <Path d={`M45.6 ${Y(64.6)}Q48 ${Y(65.4)} 50.4 ${Y(64.6)}T55 ${Y(64.4)}`} {...line(3.2)} />;
      break;
    case 'meh':
      el = <Path d={`M45 ${Y(65)}Q50.5 ${Y(65.6)} 55.4 ${Y(63.4)}`} {...line(3.2)} />;
      break;
    default:
      el = <Path d={`M44.2 ${Y(63.4)}Q50 ${Y(67.8)} 55.8 ${Y(63.4)}`} {...line(3.3)} />;
  }
  return (
    <G>
      {el}
      {crumb ? (
        <G>
          <Path d={`M57.4 ${Y(63.6)}L61.8 ${Y(61.6)}L62.8 ${Y(63.8)}L58.4 ${Y(65.8)}Z`} fill="#F7C548" {...ink(1.6)} />
          <Circle cx={60.6} cy={Y(67.6)} r={0.9} fill="#E0A22E" />
        </G>
      ) : null}
    </G>
  );
}

function Features({ ex, skin, crumb, mouthY = 0 }: { ex: Expr; skin: string; crumb?: boolean; mouthY?: number }) {
  const lx = 50 - EYE_X;
  const rx = 50 + EYE_X;
  return (
    <G>
      {ex.blush ? (
        <G>
          <Ellipse cx={35.5} cy={58.5} rx={4.4} ry={3} fill={mix(skin, '#FF4F6A', 0.38)} />
          <Ellipse cx={64.5} cy={58.5} rx={4.4} ry={3} fill={mix(skin, '#FF4F6A', 0.38)} />
        </G>
      ) : null}
      <Eye x={lx} y={EYE_Y} kind={ex.eyes} side={-1} />
      <Eye x={rx} y={EYE_Y} kind={ex.eyes} side={1} />
      <Brows brows={ex.brows} />
      <Mouth kind={ex.mouth} crumb={crumb} y={mouthY} />
      {ex.tear ? (
        <Path d={`M${rx + 1.2} 55Q${rx + 4} 59.4 ${rx + 1.2} 60.8Q${rx - 1.6} 59.4 ${rx + 1.2} 55Z`} fill={TEAR} {...ink(2)} />
      ) : null}
    </G>
  );
}

// ---------------------------------------------------------------------------------------------
// body parts

const HEAD_TOP = 20;
const HEAD_BOTTOM = 76;

function Shoulders({ color, round, collar = 'crew' }: { color: string; round: boolean; collar?: 'crew' | 'v' | 'none' }) {
  // contour from left to right, with a neckline dip in the middle
  const neck =
    collar === 'v'
      ? 'L39.5 81.2L50 92L60.5 81.2'
      : collar === 'none'
        ? 'Q50 80.6 60.5 81.2'
        : 'Q50 89 60.5 81.2';
  const top = round
    ? `M15 85C20 83.4 28 82 39.5 81.2${neck}C72 82 80 83.4 85 85`
    : `M1 101C3 90 13 84.6 39.5 81.2${neck}C87 84.6 97 90 99 101`;
  const fill = round ? `${top}A49 49 0 0 1 15 85Z` : `${top}L99 102L1 102Z`;
  const sh = shade(color, 0.25);
  return (
    <G>
      <Path d={fill} fill={color} />
      <Path d={top} fill="none" {...ink()} />
      {collar === 'crew' ? <Path d="M42 84.4Q50 91.6 58 84.4" {...line(2.2, sh)} /> : null}
    </G>
  );
}

function Neck({ skin, w = 8.6 }: { skin: string; w?: number }) {
  return (
    <G>
      <Path d={`M${50 - w} 64L${50 - w} 82Q50 90 ${50 + w} 82L${50 + w} 64Z`} fill={skin} {...ink()} />
      <Path d={`M${50 - w + 1.8} 70Q50 80 ${50 + w - 1.8} 70L${50 + w - 1.8} 66L${50 - w + 1.8} 66Z`} fill={shade(skin, 0.28)} />
    </G>
  );
}

function Ears({ skin, hw = 24.5, y = 51 }: { skin: string; hw?: number; y?: number }) {
  const sh = shade(skin, 0.3);
  return (
    <G>
      <Ellipse cx={50 - hw - 0.4} cy={y} rx={4.8} ry={6.4} fill={skin} {...ink()} />
      <Ellipse cx={50 + hw + 0.4} cy={y} rx={4.8} ry={6.4} fill={skin} {...ink()} />
      <Path d={`M${50 - hw - 1.6} ${y - 2.6}Q${50 - hw + 0.8} ${y} ${50 - hw - 1.4} ${y + 2.6}`} {...line(1.8, sh)} />
      <Path d={`M${50 + hw + 1.6} ${y - 2.6}Q${50 + hw - 0.8} ${y} ${50 + hw + 1.4} ${y + 2.6}`} {...line(1.8, sh)} />
    </G>
  );
}

function Head({ skin, hw = 24.5, jaw = 0.62, under }: { skin: string; hw?: number; jaw?: number; under?: ReactNode }) {
  const d = headPath(hw, HEAD_TOP, HEAD_BOTTOM, jaw);
  if (!under) return <Path d={d} fill={skin} {...ink()} />;
  return (
    <G>
      <Path d={d} fill={skin} />
      {under}
      <Path d={d} fill="none" {...ink()} />
    </G>
  );
}

function Nose({ skin, wide }: { skin: string; wide?: boolean }) {
  const sh = shade(skin, 0.45);
  return wide ? (
    <Path d="M46.6 55.8Q45.4 58.6 48 58.8Q50 59.8 52 58.8Q54.6 58.6 53.4 55.8" {...line(2.6, sh)} />
  ) : (
    <Path d="M48.2 56.4Q50 58.8 52.4 56.6" {...line(2.8, sh)} />
  );
}

/** Standard human: back layer, shoulders, neck extras, ears, head, face, hair, top layer. */
function Human(p: {
  skin: string;
  shirt: string;
  round: boolean;
  ex: Expr;
  hw?: number;
  jaw?: number;
  collar?: 'crew' | 'v' | 'none';
  back?: ReactNode;
  neck?: ReactNode;
  ears?: ReactNode;
  noEars?: boolean;
  face?: ReactNode;
  /** drawn on the head fill, under the head outline (shading that may touch the edge) */
  under?: ReactNode;
  hair?: ReactNode;
  top?: ReactNode;
  crumb?: boolean;
  wideNose?: boolean;
  mouthY?: number;
  afterFeatures?: ReactNode;
}) {
  const hw = p.hw ?? 24.5;
  return (
    <G>
      {p.back}
      <Neck skin={p.skin} />
      <Shoulders color={p.shirt} round={p.round} collar={p.collar} />
      {p.neck}
      {p.noEars ? null : <Ears skin={p.skin} hw={hw} />}
      {p.ears}
      <Head skin={p.skin} hw={hw} jaw={p.jaw} under={p.under} />
      {p.face}
      <Nose skin={p.skin} wide={p.wideNose} />
      <Features ex={p.ex} skin={p.skin} crumb={p.crumb} mouthY={p.mouthY} />
      {p.afterFeatures}
      {p.hair}
      {p.top}
    </G>
  );
}

// ---------------------------------------------------------------------------------------------
// accessories

function Hoop({ x, y, r = 4, color = '#F2B632' }: { x: number; y: number; r?: number; color?: string }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill="none" stroke={INK} strokeWidth={4.4} />
      <Circle cx={x} cy={y} r={r} fill="none" stroke={color} strokeWidth={1.8} />
    </G>
  );
}

function Heart({ x, y, s = 1, color = '#E5432D' }: { x: number; y: number; s?: number; color?: string }) {
  const d = `M${x} ${r1(y + 2.8 * s)}C${r1(x - 4.4 * s)} ${r1(y - 0.2 * s)} ${r1(x - 2.4 * s)} ${r1(y - 3.8 * s)} ${x} ${r1(y - 1.4 * s)}C${r1(x + 2.4 * s)} ${r1(y - 3.8 * s)} ${r1(x + 4.4 * s)} ${r1(y - 0.2 * s)} ${x} ${r1(y + 2.8 * s)}Z`;
  return <Path d={d} fill={color} {...ink(1.8)} />;
}

function Glasses({ kind }: { kind: 'rect' | 'round' }) {
  const lens = 'rgba(255,255,255,0.22)';
  if (kind === 'rect') {
    return (
      <G>
        <Path d="M33.4 47L25.6 45.6M66.6 47L74.4 45.6" {...line(3)} />
        <Rect x={32.6} y={43.6} width={15.4} height={10.8} rx={2.6} fill={lens} {...ink(3.2)} />
        <Rect x={52} y={43.6} width={15.4} height={10.8} rx={2.6} fill={lens} {...ink(3.2)} />
        <Path d="M48 47.6Q50 45.8 52 47.6" {...line(3)} />
        <Path d="M35.6 52.2L39.6 46.2M55 52.2L59 46.2" {...line(1.6, WHITE)} />
      </G>
    );
  }
  return (
    <G>
      <Path d="M34.2 48L25.6 46.4M65.8 48L74.4 46.4" {...line(2.8)} />
      <Circle cx={40.8} cy={49} r={6.8} fill={lens} {...ink(3)} />
      <Circle cx={59.2} cy={49} r={6.8} fill={lens} {...ink(3)} />
      <Path d="M47.6 48Q50 46.2 52.4 48" {...line(2.8)} />
      <Path d="M37.4 52.4Q36.4 48.6 39 45.8" {...line(1.6, WHITE)} />
    </G>
  );
}

function Freckles({ color }: { color: string }) {
  const pts: [number, number][] = [
    [34.4, 57.4], [37.8, 59.4], [38.4, 56], [35.2, 60.8], [65.6, 57.4], [62.2, 59.4], [61.6, 56], [64.8, 60.8], [47.2, 55], [52.8, 55],
  ];
  return (
    <G>
      {pts.map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r={0.95} fill={color} />
      ))}
    </G>
  );
}

function Beanie({ color, pom, y = 0 }: { color: string; pom?: string; y?: number }) {
  const sh = shade(color, 0.22);
  const Y = (v: number) => r1(v + y);
  return (
    <G>
      {pom ? <Path d={scallop(50, Y(8), 6.6, 6, 9, 0.66)} fill={pom} {...ink()} /> : null}
      <Path d={`M23.8 ${Y(38)}C22.4 ${Y(17)} 35 ${Y(8.6)} 50 ${Y(8.6)}C65 ${Y(8.6)} 77.6 ${Y(17)} 76.2 ${Y(38)}Z`} fill={color} {...ink()} />
      <Path d={`M38 ${Y(14)}Q36 ${Y(22)} 37.4 ${Y(30)}M50 ${Y(11.4)}L50 ${Y(30)}M62 ${Y(14)}Q64 ${Y(22)} 62.6 ${Y(30)}`} {...line(2.2, sh)} />
      <Path d={`M21.6 ${Y(31)}Q50 ${Y(24.6)} 78.4 ${Y(31)}L79 ${Y(41.6)}Q50 ${Y(35.6)} 21 ${Y(41.6)}Z`} fill={sh} {...ink()} />
      <Path
        d={`M28 ${Y(30.6)}L27.6 ${Y(39.4)}M35 ${Y(29)}L34.8 ${Y(37.8)}M42.2 ${Y(28.2)}L42.2 ${Y(37)}M57.8 ${Y(28.2)}L57.8 ${Y(37)}M65 ${Y(29)}L65.2 ${Y(37.8)}M72 ${Y(30.6)}L72.4 ${Y(39.4)}M50 ${Y(27.9)}L50 ${Y(36.7)}`}
        {...line(1.8, shade(color, 0.42))}
      />
    </G>
  );
}

function Cap({ color }: { color: string }) {
  const sh = shade(color, 0.28);
  return (
    <G>
      <Path d="M24.6 36C23 16 35 8 50 8C65 8 77 16 75.4 36Z" fill={color} {...ink()} />
      <Path d="M50 8.6L50 29M37 12Q33 21 34 30M63 12Q67 21 66 30" {...line(2.2, sh)} />
      <Circle cx={50} cy={8.4} r={2.4} fill={sh} {...ink(2.2)} />
      <Path d="M17 37.4Q50 26 83 37.4Q86 44 77 45Q50 50.4 23 45Q14 44 17 37.4Z" fill={color} {...ink()} />
      <Path d="M22 42.4Q50 47.4 78 42.4" {...line(2.4, sh)} />
    </G>
  );
}

// ---------------------------------------------------------------------------------------------
// the cast

type Draw = (mood: Mood, round: boolean) => ReactNode;

const DEV: Draw = (mood, round) => {
  const skin = '#B07A4F';
  const hair = '#211B19';
  const dots: [number, number][] = [
    [34.6, 65.4], [39.6, 70.2], [45.4, 72.6], [54.6, 72.6], [60.4, 70.2], [65.4, 65.4], [50, 70.4],
  ];
  return (
    <Human
      skin={skin}
      shirt={PEOPLE.dev.color}
      round={round}
      ex={exprFor('dev', mood)}
      collar="v"
      under={
        <G>
          <Path
            d="M25 55C26 70 36 77 50 77C64 77 74 70 75 55Q68 61.6 61 60.4Q55.6 58.6 50 59.6Q44.4 58.6 39 60.4Q32 61.6 25 55Z"
            fill={mix(skin, '#3A2416', 0.16)}
          />
          {dots.map(([x, y], i) => (
            <Circle key={i} cx={x} cy={y} r={0.8} fill={shade(skin, 0.5)} />
          ))}
        </G>
      }
      ears={
        <G>
          <Path d="M24.8 52.2L25.4 59.4M75.2 52.2L74.6 59.4" {...line(5.6)} />
          <Path d="M24.8 52.2L25.4 59.4M75.2 52.2L74.6 59.4" {...line(2.4, WHITE)} />
          <Circle cx={24.6} cy={50.4} r={3} fill={WHITE} {...ink(2.2)} />
          <Circle cx={75.4} cy={50.4} r={3} fill={WHITE} {...ink(2.2)} />
        </G>
      }
      hair={
        <G>
          <Path
            d="M25.6 47C23.4 36 24 25.6 30.4 18.4C37 9.8 50 4.6 63.4 5.2C73 5.6 80.4 9.4 80 15.6C79.6 20.4 75 22.6 70.6 21C73.4 24.6 75.4 31 74.6 46L72 46C71.6 38.8 69.6 33.6 66.2 31.4C60.4 33.4 54.6 30.2 49.4 26.8C45 31.4 37.4 33.4 30.8 33.2C29 37 28.4 41.6 28.4 47Z"
            fill={hair}
            {...ink()}
          />
          <Path d="M35.4 20.4C42.4 13.4 54 10 64 11.2" {...line(3, '#4A403C')} />
          <Path d="M70.6 21C67.2 19.6 66 16.8 67.4 14.4" {...line(2.2, '#4A403C')} />
        </G>
      }
    />
  );
};

const MARISOL: Draw = (mood, round) => {
  const skin = '#C99266';
  const hair = '#3B2418';
  const curl = '#5C3A26';
  const fringe = qpts(73.6, 42, 50, 18, 26.4, 42, 7);
  const curls: [number, number][] = [
    [20, 34], [27, 16], [43, 9], [60, 10], [75, 18], [82, 36], [17, 52], [84, 54],
  ];
  return (
    <Human
      skin={skin}
      shirt={PEOPLE.marisol.color}
      round={round}
      ex={exprFor('marisol', mood)}
      crumb={mood === 'smug'}
      back={
        <G>
          <Path d={scallop(50, 40, 37, 33, 17, 0.64, -90)} fill={hair} {...ink()} />
          {curls.map(([x, y], i) => (
            <Path key={i} d={`M${x - 2.6} ${y + 1.4}A3 3 0 1 1 ${x + 2.4} ${y + 2}`} {...line(2.2, curl)} />
          ))}
        </G>
      }
      ears={
        <G>
          <Hoop x={24.4} y={60.4} r={4.4} />
          <Hoop x={75.6} y={60.4} r={4.4} />
        </G>
      }
      hair={
        <G>
          <Path d={`M25.6 46C23.6 26 34 14 50 14C66 14 76.4 26 74.4 46L73.6 42${bumps(fringe, 0.6, 1)}Z`} fill={hair} />
          <Path d={`M74.4 46L73.6 42${bumps(fringe, 0.6, 1)}L25.6 46`} {...line()} />
          <Path d="M36 22A3 3 0 1 1 41 23.6M56 19.6A3 3 0 1 1 61 21.4" {...line(2.2, curl)} />
        </G>
      }
    />
  );
};

const TOM: Draw = (mood, round) => {
  const skin = '#6B4226';
  const beard = '#2B1C14';
  const ex = exprFor('tom', mood);
  const mouthOpen = ex.mouth === 'open' || ex.mouth === 'o' || ex.mouth === 'grit';
  return (
    <Human
      skin={skin}
      shirt={PEOPLE.tom.color}
      round={round}
      ex={ex}
      hw={26}
      jaw={0.74}
      wideNose
      face={
        <G>
          <Path
            d={`M24.2 46C24 64 33 80.6 50 80.6C67 80.6 76 64 75.8 46L72.6 46C72 54 68 58.4 62 58.8C57.6 59 54 57.2 50 57.2C46 57.2 42.4 59 38 58.8C32 58.4 28 54 27.4 46Z`}
            fill={beard}
            {...ink()}
          />
          <Ellipse cx={50} cy={mouthOpen ? 66.4 : 64.6} rx={mouthOpen ? 10.4 : 7.8} ry={mouthOpen ? 7.8 : 4.2} fill={skin} />
          <Path d="M39.4 59.2C44 58.2 46.6 60.4 50 60.2C53.4 60.4 56 58.2 60.6 59.2C58 62.6 53.4 62.4 50 61.6C46.6 62.4 42 62.6 39.4 59.2Z" fill={beard} />
        </G>
      }
      top={<Beanie color="#F5B82E" y={-3.6} />}
    />
  );
};

const PRIYA: Draw = (mood, round) => {
  const skin = '#9E6B45';
  const hair = '#1A1414';
  const shine = '#3E3634';
  return (
    <Human
      skin={skin}
      shirt={PEOPLE.priya.color}
      round={round}
      ex={exprFor('priya', mood)}
      collar="v"
      back={
        <G>
          <Path
            d="M60 16C66 4 86 2 90 18C93 30 86 40 88 54C89 64 94 70 90 78C84 72 78 64 78 52C78 40 82 30 76 24C72 20 66 20 62 22Z"
            fill={hair}
            {...ink()}
          />
          <Path d="M84 22C86 30 82 40 83 50" {...line(2.4, shine)} />
        </G>
      }
      hair={
        <G>
          <Path
            d="M25.6 46C23.4 24 35 12.6 50 12.6C65 12.6 76.6 24 74.4 46L72.4 46C72.6 33 64.6 25 52 24.4C46 27.6 36 28.4 28.6 35.4C27.8 38.6 27.6 42 27.6 46Z"
            fill={hair}
            {...ink()}
          />
          <Path d="M36 19.6C42 16.4 50 15.6 58 17.4" {...line(2.4, shine)} />
          <Path d={capsule(65, 17.4, 10.4, 5.6, 52)} fill={PEOPLE.priya.color} {...ink(2.8)} />
        </G>
      }
      top={<Glasses kind="rect" />}
    />
  );
};

const JULES: Draw = (mood, round) => {
  const skin = '#F2D3C0';
  const hair = '#FF3FA4';
  const hairSh = '#D61F82';
  return (
    <Human
      skin={skin}
      shirt={PEOPLE.jules.color}
      round={round}
      ex={exprFor('jules', mood)}
      collar="crew"
      hair={
        <G>
          <Path d="M26.2 44C24.6 30 33 20.8 44 19.4L56 19.4C67 20.8 75.4 30 73.8 44L72 44C71 37 68 33 64 31.4L36 31.4C32 33 29 37 28 44Z" fill={mix(skin, '#6A5560', 0.3)} />
          <Path
            d="M37.4 33.4L28 15.6L39.6 21L37.6 4.6L47.4 16.4L52.6 1.6L56.6 16.6L66.6 5.4L64 21L74 15.4L64.2 33.4Q50 29.6 37.4 33.4Z"
            fill={hair}
            {...ink()}
          />
          <Path d="M52.4 8.6L51.6 22M44 14L45.4 24.4M60.6 12.6L58.8 24" {...line(2.2, hairSh)} />
        </G>
      }
      afterFeatures={
        <G>
          <Circle cx={53.4} cy={59.4} r={1.9} fill="none" stroke={INK} strokeWidth={2.8} />
          <Circle cx={53.4} cy={59.4} r={1.9} fill="none" stroke="#E4E4EC" strokeWidth={0.9} />
        </G>
      }
    />
  );
};

const NANA: Draw = (mood, round) => {
  const skin = '#5A3520';
  const hair = '#1E1412';
  const tie = '#F29B38';
  return (
    <Human
      skin={skin}
      shirt={PEOPLE.nana.color}
      round={round}
      ex={exprFor('nana', mood)}
      collar="crew"
      back={
        <G>
          <Path d={scallop(29.6, 15.4, 13.4, 12.6, 11, 0.64, -100)} fill={hair} {...ink()} />
          <Path d={scallop(70.4, 15.4, 13.4, 12.6, 11, 0.64, -80)} fill={hair} {...ink()} />
          <Path d="M24 13A3.4 3.4 0 1 1 29 11M71 11A3.4 3.4 0 1 1 76 13" {...line(2.2, '#3E2A24')} />
        </G>
      }
      ears={
        <G>
          <Heart x={24.6} y={61.6} s={1.15} />
          <Heart x={75.4} y={61.6} s={1.15} />
        </G>
      }
      hair={
        <G>
          <Path d="M25.6 46C23.6 27 34.4 18 50 18C65.6 18 76.4 27 74.4 46L72.6 46C72 34.6 63 28.6 50 28.6C37 28.6 28 34.6 27.4 46Z" fill={hair} {...ink()} />
          <Path d={capsule(35.8, 23.4, 12.4, 6.2, -40)} fill={tie} {...ink(2.8)} />
          <Path d={capsule(64.2, 23.4, 12.4, 6.2, 40)} fill={tie} {...ink(2.8)} />
        </G>
      }
    />
  );
};

const KENJI: Draw = (mood, round) => {
  const skin = '#EFC9A6';
  const hair = '#15110F';
  const cup = '#E5432D';
  return (
    <Human
      skin={skin}
      shirt={PEOPLE.kenji.color}
      round={round}
      ex={exprFor('kenji', mood)}
      collar="crew"
      neck={
        <G>
          <Path d="M31.4 78C32 92 68 92 68.6 78" fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />
          <Path d="M31.4 78C32 92 68 92 68.6 78" fill="none" stroke="#4A4340" strokeWidth={2.6} strokeLinecap="round" />
          <Rect x={23.4} y={72.6} width={12.4} height={15.6} rx={5} fill={cup} {...ink()} />
          <Rect x={64.2} y={72.6} width={12.4} height={15.6} rx={5} fill={cup} {...ink()} />
          <Path d="M27.4 76.6L27.4 84.4M72.6 76.6L72.6 84.4" {...line(2.4, '#B92E1C')} />
        </G>
      }
      hair={
        <G>
          <Path
            d="M24.6 52C20.4 26 31 10.6 49 10.2C54 6.2 60 5.6 62.4 7.8C59.6 8.6 58.2 10 57.8 11.2C70.6 13.6 80 25 75.4 52L72.2 52L71.8 37.4L28.2 37.4L27.8 52Z"
            fill={hair}
            {...ink()}
          />
          <Path d="M34 20.4C40 15.8 49 14.4 56 15.4" {...line(2.6, '#3C3532')} />
          <Path d="M37.4 37.4L38.4 32.6M50 37.4L50.6 32M62.6 37.4L63.4 32.6" {...line(1.8, '#3C3532')} />
        </G>
      }
    />
  );
};

const BEA: Draw = (mood, round) => {
  const skin = '#F6D7C3';
  const hair = '#F2C94C';
  const hairSh = '#D9A432';
  const scarf = '#87A24E';
  const scarfSh = '#5E7631';
  return (
    <Human
      skin={skin}
      shirt={PEOPLE.bea.color}
      round={round}
      ex={exprFor('bea', mood)}
      collar="none"
      noEars
      back={
        <Path d="M20.4 66C16.4 40 24 13 50 13C76 13 83.6 40 79.6 66C74 69.6 66 69 62 64L38 64C34 69 26 69.6 20.4 66Z" fill={hair} {...ink()} />
      }
      neck={
        <G>
          <Path d="M34 71.6C40 79.4 60 79.4 66 71.6L69 81C62 88.6 38 88.6 31 81Z" fill={scarf} {...ink()} />
          <Path d="M55 82.6L58.6 99.6L68.2 97.4L63.4 81Z" fill={scarf} {...ink()} />
          <Path d="M35.4 79.2Q50 85.6 64.6 79.2M57.6 92.2L66 90.4" {...line(2.2, scarfSh)} />
        </G>
      }
      face={<Freckles color="#D08A5E" />}
      hair={
        <G>
          <Path
            d="M23.4 62C19 36 28 14.6 50 14.6C72 14.6 81 36 76.6 62C74 63.6 71.4 63.4 70.4 61.6C72.6 52 72.6 44 71.4 37.6L28.6 37.6C27.4 44 27.4 52 29.6 61.6C28.6 63.4 26 63.6 23.4 62Z"
            fill={hair}
            {...ink()}
          />
          <Path d="M34 21.6C40 18 48 17.2 55 18.4M24.4 50Q23.8 56 25.6 60.4M75.6 50Q76.2 56 74.4 60.4" {...line(2.4, hairSh)} />
          <Path d="M40 37.6L40.6 31.6M52 37.6L52.4 30.8M63 37.6L63.6 32" {...line(1.8, hairSh)} />
        </G>
      }
    />
  );
};

const BISCUIT: Draw = (mood, round) => {
  const fur = '#E2A955';
  const furSh = '#C88A3A';
  const ear = '#A9672F';
  const muzzle = '#F8E2B8';
  const ex = baseExpr(mood);
  // ear rotation (degrees, positive = flop outward) per mood
  const flop = mood === 'shocked' ? -28 : mood === 'sad' ? 16 : mood === 'happy' ? -8 : mood === 'angry' ? -14 : 0;
  const earL = [32, 26, 20, 22, 12, 36, 14.6, 54, 16, 62, 24, 64, 27.4, 56, 29.6, 48, 31, 38, 34, 30];
  const earR = earL.map((v, i) => (i % 2 === 0 ? 100 - v : v));
  const tongue = mood === 'neutral' || mood === 'happy';
  const brows = ex.brows.map(([o, i, a]) => [o - 1.8, i - 1.8, a]) as [Brow, Brow];
  return (
    <G>
      <Shoulders color={PEOPLE.biscuit.color} round={round} collar="none" />
      <Path d={scallop(50, 86, 10, 7.6, 9, 0.62, 20)} fill={muzzle} {...ink(2.6)} />
      <Path d="M50 82L39.6 76.6L38.6 87.4Z" fill="#E5432D" {...ink(2.8)} />
      <Path d="M50 82L60.4 76.6L61.4 87.4Z" fill="#E5432D" {...ink(2.8)} />
      <Rect x={46.6} y={78.8} width={6.8} height={6.6} rx={2.2} fill="#B92E1C" {...ink(2.8)} />
      <Path d={headPath(27, 20, 76, 0.8)} fill={fur} {...ink()} />
      <Path d="M44 21.6Q50 30 56 21.6" {...line(2.6, furSh)} />
      <Path d={rotCubic(earL, -flop, 33, 27)} fill={ear} {...ink()} />
      <Path d={rotCubic(earR, flop, 67, 27)} fill={ear} {...ink()} />
      {/* muzzle */}
      <Path d="M50 52C58 52 65 56 65 63.6C65 71 58.4 75 50 75C41.6 75 35 71 35 63.6C35 56 42 52 50 52Z" fill={muzzle} {...ink(3)} />
      {ex.blush ? (
        <G>
          <Ellipse cx={33.6} cy={58.6} rx={4} ry={2.8} fill="#F08A7A" />
          <Ellipse cx={66.4} cy={58.6} rx={4} ry={2.8} fill="#F08A7A" />
        </G>
      ) : null}
      <Eye x={40.6} y={46.4} kind={ex.eyes} side={-1} />
      <Eye x={59.4} y={46.4} kind={ex.eyes} side={1} />
      <Brows brows={brows} y={-3} spread={-1.6} w={3.6} />
      {/* mouth */}
      {mood === 'shocked' ? (
        <Ellipse cx={50} cy={68.4} rx={4} ry={4.4} fill={MOUTH} {...ink(2.8)} />
      ) : mood === 'angry' ? (
        <G>
          <Path d="M41.6 67.6Q50 63.4 58.4 67.6L57 71.4Q50 69 43 71.4Z" fill={WHITE} {...ink(2.6)} />
          <Path d="M45.6 66L46.6 69.4M54.4 66L53.4 69.4" {...line(1.6)} />
        </G>
      ) : mood === 'sad' ? (
        <Path d="M43 69.2Q46.4 66 50 66.4Q53.6 66 57 69.2" {...line(3)} />
      ) : mood === 'smug' ? (
        <Path d="M43.4 64.4Q47 67.6 50 64Q54 67.6 58.4 62.4" {...line(3)} />
      ) : (
        <G>
          {tongue ? (
            <Path
              d={mood === 'happy' ? 'M45.6 65L54.4 65L54.4 72Q50 78.4 45.6 72Z' : 'M46.6 65.2L53.4 65.2L53.4 70Q50 74.4 46.6 70Z'}
              fill={TONGUE}
              {...ink(2.6)}
            />
          ) : null}
          {tongue ? <Path d={mood === 'happy' ? 'M50 66.6L50 71.6' : 'M50 66.4L50 69.6'} {...line(1.6, '#C9505E')} /> : null}
          <Path d="M42.6 63.6Q46.4 67.6 50 63.8Q53.6 67.6 57.4 63.6" fill="none" {...ink(3)} />
        </G>
      )}
      <Path d="M50 60L50 63.8" {...line(2.6)} />
      <Path d="M44.4 55.4Q50 52.6 55.6 55.4Q55.2 60.4 50 61.2Q44.8 60.4 44.4 55.4Z" fill={INK} {...ink(2)} />
      <Ellipse cx={47.8} cy={55.4} rx={1.6} ry={0.9} fill="#6E625B" />
      {ex.tear ? <Path d="M64 52Q66.8 56.4 64 57.8Q61.2 56.4 64 52Z" fill={TEAR} {...ink(2)} /> : null}
    </G>
  );
};

// ---------------------------------------------------------------------------------------------
// the player

export type YouLook = { skin: number; hair: number; hairColor: number; extra: number };
export const DEFAULT_YOU_LOOK: YouLook = { skin: 2, hair: 5, hairColor: 1, extra: 0 };

const YOU_SKINS = ['#F6D7C3', '#EFC5A0', '#D9A47A', '#B07A4F', '#87573A', '#5A3520'];
const YOU_HAIR_COLORS = ['#231C18', '#5A3824', '#9A5F2E', '#D0642E', '#EFC75E', '#A58BEB'];
/** hair: 0 bald, 1 buzz, 2 curly, 3 long, 4 bun, 5 side-part, 6 afro, 7 beanie
 *  extra: 0 none, 1 glasses, 2 freckles, 3 earring, 4 cap */
export const YOU_LOOK_COUNTS = { skin: YOU_SKINS.length, hair: 8, hairColor: YOU_HAIR_COLORS.length, extra: 5 };

const pick = <T,>(arr: T[], i: number) => arr[((Math.floor(i) % arr.length) + arr.length) % arr.length];

function youParts(look: YouLook): { back?: ReactNode; hair?: ReactNode } {
  const hc = pick(YOU_HAIR_COLORS, look.hairColor);
  const skin = pick(YOU_SKINS, look.skin);
  const dark = hc === YOU_HAIR_COLORS[0] || hc === YOU_HAIR_COLORS[1];
  const hl = dark ? mix(hc, '#FFFFFF', 0.2) : shade(hc, 0.2);
  const style = ((Math.floor(look.hair) % 8) + 8) % 8;
  const cap = look.extra === 4;
  switch (style) {
    case 0:
      return { hair: cap ? undefined : <Path d="M38 25.6Q44 22.4 50 22.2" {...line(2.6, mix(skin, '#FFFFFF', 0.5))} /> };
    case 1:
      return {
        hair: (
          <Path
            d="M25.8 44C24.6 27 35 18.4 50 18.4C65 18.4 75.4 27 74.2 44L72.4 44C72 37 69.6 31.8 65 30.6Q50 27.6 35 30.6C30.4 31.8 28 37 27.6 44Z"
            fill={mix(hc, skin, 0.3)}
            {...ink()}
          />
        ),
      };
    case 2: {
      const fr = qpts(74, 40, 50, 20, 26, 40, 7);
      return {
        hair: (
          <G>
            <Path d={`M25.6 46C21 34 24 14 50 11C76 14 79 34 74.4 46L74 40${bumps(fr, 0.62, 1)}Z`} fill={hc} {...ink()} />
            <Path d={scallop(50, 19, 26, 11, 12, 0.62, 180)} fill={hc} {...ink()} />
            <Path d="M38 16A2.6 2.6 0 1 1 42 18M56 14A2.6 2.6 0 1 1 60 16" {...line(2, hl)} />
          </G>
        ),
      };
    }
    case 3:
      return {
        back: <Path d="M23 30C24 12 76 12 77 30C78 46 81 62 83 76Q80 83 71 81L29 81Q20 83 17 76C19 62 22 46 23 30Z" fill={hc} {...ink()} />,
        hair: (
          <G>
            <Path
              d="M25.6 60C20.4 34 28 14 50 14C72 14 79.6 34 74.4 60L71.4 60C72.4 44 70 32 62 27.4C58 26 53 24.8 50 20.6C47 24.8 42 26 38 27.4C30 32 27.6 44 28.6 60Z"
              fill={hc}
              {...ink()}
            />
            <Path d="M34 22Q41 17.4 46 18.6M66 22Q59 17.4 54 18.6" {...line(2.2, hl)} />
          </G>
        ),
      };
    case 4:
      return {
        back: cap ? undefined : <Path d={scallop(50, 9.6, 9.4, 7.6, 8, 0.62)} fill={hc} {...ink()} />,
        hair: (
          <G>
            <Path d="M25.6 46C23.6 25 34.4 15 50 15C65.6 15 76.4 25 74.4 46L72.6 46C72.6 33 64 26.4 50 26.4C36 26.4 27.4 33 27.4 46Z" fill={hc} {...ink()} />
            {cap ? null : <Path d="M43 17.2Q50 19.6 57 17.2" {...line(4, '#E5432D')} />}
            <Path d="M36 20.4Q43 17.8 48 18.2" {...line(2.2, hl)} />
          </G>
        ),
      };
    case 6:
      return {
        back: <Path d={scallop(50, 34, 35, 28, 19, 0.62, -90)} fill={hc} {...ink()} />,
        hair: (
          <Path d="M25.6 46C23.6 27 34.4 18 50 18C65.6 18 76.4 27 74.4 46L72.6 46C72 34.6 63 28.6 50 28.6C37 28.6 28 34.6 27.4 46Z" fill={hc} {...ink()} />
        ),
      };
    case 7:
      return {
        hair: (
          <G>
            <Path d="M24.6 50L24.4 40L29 40L28.6 50ZM75.4 50L75.6 40L71 40L71.4 50Z" fill={hc} {...ink(2.6)} />
            {cap ? null : <Beanie color="#E5432D" pom="#FFF5E6" y={2} />}
          </G>
        ),
      };
    default:
      // side part with a swoop
      return {
        hair: (
          <G>
            <Path
              d="M25.6 46C23 25 34 13 50 13C66 13 77 25 74.4 46L72.6 46C72.6 37 70.4 32 66 29.6C57 34.4 45.6 33 40 26C37 31.4 31.8 34.4 28.4 38L27.6 46Z"
              fill={hc}
              {...ink()}
            />
            <Path d="M44 19.6C50 24.4 58 25.4 66 23.6" {...line(2.2, hl)} />
          </G>
        ),
      };
  }
}

const YOU = (mood: Mood, round: boolean, look: YouLook): ReactNode => {
  const skin = pick(YOU_SKINS, look.skin);
  const { back, hair } = youParts(look);
  const extra = ((Math.floor(look.extra) % 5) + 5) % 5;
  return (
    <Human
      skin={skin}
      shirt={PEOPLE.you.color}
      round={round}
      ex={exprFor('you', mood)}
      collar="crew"
      back={back}
      ears={extra === 3 ? <Hoop x={24.4} y={59.6} r={3} /> : undefined}
      face={extra === 2 ? <Freckles color={shade(skin, 0.38)} /> : undefined}
      hair={hair}
      top={extra === 1 ? <Glasses kind="round" /> : extra === 4 ? <Cap color="#3D6BE0" /> : undefined}
    />
  );
};

// ---------------------------------------------------------------------------------------------

const CAST: Record<Exclude<PersonId, 'you'>, Draw> = {
  dev: DEV,
  marisol: MARISOL,
  tom: TOM,
  priya: PRIYA,
  jules: JULES,
  nana: NANA,
  kenji: KENJI,
  bea: BEA,
  biscuit: BISCUIT,
};

export type FaceProps = { id: PersonId; size: number; mood?: Mood; look?: YouLook; bg?: string | null };

function FaceImpl({ id, size, mood = 'neutral', look, bg }: FaceProps): React.JSX.Element {
  const round = !!bg;
  const body = id === 'you' ? YOU(mood, round, look ?? DEFAULT_YOU_LOOK) : CAST[id](mood, round);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {bg ? <Circle cx={50} cy={50} r={49} fill={bg} /> : null}
      {body}
    </Svg>
  );
}

/** A cast member's head & shoulders. `bg` draws a circular backdrop (shoulders get cropped to it). */
export const Face = memo(FaceImpl);
