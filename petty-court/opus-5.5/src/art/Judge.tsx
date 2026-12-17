// Judge Roo, the gavel and the bench. Same sticker style as the cast (see Face.tsx).
// No transforms or clip paths: rotations are baked into the path coordinates.
import React, { memo } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

const INK = '#1B1511';
const SW = 3.5;
const WHITE = '#FFFFFF';

const FUR = '#B5793F';
const FUR_SH = '#965F2C';
const MUZZLE = '#E8C49A';
const EAR_IN = '#E9A98C';
const WIG = '#F4F1EA';
const WIG_SH = '#D8D0BF';
const ROBE = '#2A2321';
const ROBE_FOLD = '#4B403A';
const GOLD = '#E2AC3F';
const MOUTH = '#6B2320';
const TONGUE = '#F27F8A';
const WOOD = '#8A5A3B';
const WOOD_DK = '#5E3A24';

const ink = (w: number = SW) =>
  ({ stroke: INK, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round' }) as const;
const line = (w: number = SW, color: string = INK) =>
  ({ stroke: color, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round', fill: 'none' }) as const;
const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Rotate (deg, about ox/oy) then translate (dx/dy) an absolute path that only uses
 * M L C Q A Z (arcs must be circular). Lets us bake rotations into coordinates.
 */
function xf(d: string, deg: number, ox: number, oy: number, dx = 0, dy = 0): string {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const P = (x: number, y: number) =>
    `${r1(ox + (x - ox) * c - (y - oy) * s + dx)} ${r1(oy + (x - ox) * s + (y - oy) * c + dy)}`;
  const toks = d.match(/[MLCQAZ]|-?\d*\.?\d+/g) ?? [];
  let out = '';
  let i = 0;
  while (i < toks.length) {
    const cmd = toks[i++];
    if (cmd === 'Z') {
      out += 'Z';
      continue;
    }
    out += cmd;
    const nums: number[] = [];
    while (i < toks.length && !/[MLCQAZ]/.test(toks[i])) nums.push(parseFloat(toks[i++]));
    if (cmd === 'A') {
      for (let k = 0; k + 6 < nums.length + 1; k += 7) {
        out += `${nums[k]} ${nums[k + 1]} 0 ${nums[k + 3]} ${nums[k + 4]} ${P(nums[k + 5], nums[k + 6])}`;
      }
    } else {
      const pts: string[] = [];
      for (let k = 0; k + 1 < nums.length; k += 2) pts.push(P(nums[k], nums[k + 1]));
      out += pts.join(' ');
    }
  }
  return out;
}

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

// ---------------------------------------------------------------------------------------------
// Judge Roo

export type JudgePose = 'idle' | 'stern' | 'shocked' | 'sleepy' | 'smug' | 'pleased';

const EAR_L = 'M33.6 31C26.4 25 21.4 13 23.4 5.6C25.4 0.4 32.4 2.4 36.6 9C40.6 15.6 43.4 23 43.8 28.4Z';
const EAR_L_IN = 'M34.8 26C30.4 21 27.4 14 28 9.4C29.6 6.6 33.2 9.4 35.6 13.6C37.8 17.6 39.4 22 39.6 25Z';
const mirrorX = (d: string) =>
  d.replace(/(-?\d*\.?\d+) (-?\d*\.?\d+)/g, (_, x: string, y: string) => `${r1(100 - parseFloat(x))} ${y}`);
const EAR_R = mirrorX(EAR_L);
const EAR_R_IN = mirrorX(EAR_L_IN);

const HEAD =
  'M50 22C64 22 73 30 73 42C73 51 68.6 56 66.4 62C64.6 67 65.6 75 62 80.6C59.4 84.6 55 86 50 86C45 86 40.6 84.6 38 80.6C34.4 75 35.4 67 33.6 62C31.4 56 27 51 27 42C27 30 36 22 50 22Z';
const MUZZLE_D =
  'M50 56C58.6 56 64.4 61 64.4 68.6C64.4 78.4 58.4 85.8 50 85.8C41.6 85.8 35.6 78.4 35.6 68.6C35.6 61 41.4 56 50 56Z';

function Wig({ dy }: { dy: number }) {
  const Y = (v: number) => r1(v + dy);
  // forehead curls: bumps along the bottom edge, right to left
  const fr: [number, number][] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    fr.push([72 - 44 * t, Y(36.4 - Math.sin(t * Math.PI) * 4.4)]);
  }
  let bumpsD = '';
  for (let i = 1; i < fr.length; i++) {
    const r = r1(Math.hypot(fr[i][0] - fr[i - 1][0], fr[i][1] - fr[i - 1][1]) * 0.6);
    bumpsD += `A${r} ${r} 0 0 1 ${r1(fr[i][0])} ${fr[i][1]}`;
  }
  const rollsL = [41, 49.6, 58.2].map((y) => [22.6, Y(y)] as const);
  const rollsR = rollsL.map(([x, y]) => [100 - x, y] as const);
  return (
    <G>
      {[...rollsL, ...rollsR].map(([x, y], i) => (
        <G key={i}>
          <Ellipse cx={x} cy={y} rx={6.6} ry={4.8} fill={WIG} {...ink(3)} />
          <Path d={`M${x - (x < 50 ? 3 : -3)} ${y}A2.6 2.2 0 1 ${x < 50 ? 1 : 0} ${x} ${r1(y - 2.2)}`} {...line(1.8, WIG_SH)} />
        </G>
      ))}
      <Path d={`M27 ${Y(44)}C24 ${Y(27)} 34 ${Y(15)} 50 ${Y(15)}C66 ${Y(15)} 76 ${Y(27)} 73 ${Y(44)}L72 ${Y(36.4)}${bumpsD}Z`} fill={WIG} {...ink()} />
      <Path
        d={`M31.6 ${Y(27.6)}Q35 ${Y(24)} 38.4 ${Y(26.4)}Q41.8 ${Y(23)} 45.2 ${Y(25.6)}M54.8 ${Y(25.6)}Q58.2 ${Y(23)} 61.6 ${Y(26.4)}Q65 ${Y(24)} 68.4 ${Y(27.6)}M30 ${Y(35)}Q33.4 ${Y(31.6)} 36.8 ${Y(33.6)}M63.2 ${Y(33.6)}Q66.6 ${Y(31.6)} 70 ${Y(35)}`}
        {...line(2, WIG_SH)}
      />
    </G>
  );
}

function Ears({ tilt, dy }: { tilt: number; dy: number }) {
  return (
    <G>
      <Path d={xf(EAR_L, -tilt, 40, 28, 0, dy * 0.4)} fill={FUR} {...ink()} />
      <Path d={xf(EAR_L_IN, -tilt, 40, 28, 0, dy * 0.4)} fill={EAR_IN} />
      <Path d={xf(EAR_R, tilt, 60, 28, 0, dy * 0.4)} fill={FUR} {...ink()} />
      <Path d={xf(EAR_R_IN, tilt, 60, 28, 0, dy * 0.4)} fill={EAR_IN} />
    </G>
  );
}

function Spectacles({ tilt = 0, dy = 0, glint }: { tilt?: number; dy?: number; glint?: boolean }) {
  const lens = (cx: number) => `M${cx - 5.6} 55.4L${cx + 5.6} 55.4A5.6 5.6 0 0 1 ${cx - 5.6} 55.4Z`;
  const T = (d: string) => xf(d, tilt, 50, 56, 0, dy);
  const frame = `M${36.8} 55.4L29.4 48.6M63.2 55.4L70.6 48.6M48.2 55.4Q50 53.4 51.8 55.4`;
  return (
    <G>
      <Path d={T(frame)} {...line(3.4)} />
      <Path d={T(lens(42.4))} fill="rgba(255,255,255,0.35)" {...ink(3.4)} />
      <Path d={T(lens(57.6))} fill="rgba(255,255,255,0.35)" {...ink(3.4)} />
      <Path d={T(lens(42.4))} {...line(1.3, GOLD)} />
      <Path d={T(lens(57.6))} {...line(1.3, GOLD)} />
      {glint ? <Path d={T('M39.2 59.2L42.4 56.6M54.4 59.2L57.6 56.6')} {...line(1.6, WHITE)} /> : null}
    </G>
  );
}

type Lid = 'weary' | 'low' | 'angry' | 'none' | 'closed' | 'happy' | 'wide';

function JudgeEye({ x, y, lid, side }: { x: number; y: number; lid: Lid; side: -1 | 1 }) {
  if (lid === 'wide') {
    return (
      <G>
        <Circle cx={x} cy={y} r={6} fill={WHITE} {...ink(3)} />
        <Circle cx={x} cy={y + 0.4} r={1.6} fill={INK} />
      </G>
    );
  }
  if (lid === 'closed') return <Path d={`M${x - 4.4} ${y}Q${x} ${y + 3.6} ${x + 4.4} ${y}`} {...line(3.2)} />;
  if (lid === 'happy') return <Path d={`M${x - 4.4} ${y + 1.8}Q${x} ${y - 4.4} ${x + 4.4} ${y + 1.8}`} {...line(3.4)} />;
  // lid line height relative to the eye centre
  const ly = lid === 'weary' ? -0.6 : lid === 'low' ? 0.6 : lid === 'angry' ? 0 : -9;
  const ox = x + side * 4.8;
  const ix = x - side * 4.8;
  const lidTopL = lid === 'angry' ? y + ly - 2 : y + ly;
  const lidTopR = lid === 'angry' ? y + ly + 1.6 : y + ly + 0.4;
  return (
    <G>
      <Ellipse cx={x} cy={y} rx={3.8} ry={4.4} fill={INK} />
      <Circle cx={x + 1.2} cy={y + (lid === 'none' ? -1.6 : 1.6)} r={1.1} fill={WHITE} />
      {lid !== 'none' ? (
        <G>
          <Path d={`M${ox} ${r1(lidTopL)}L${ix} ${r1(lidTopR)}L${ix} ${y - 6}L${ox} ${y - 6}Z`} fill={FUR} />
          <Path d={`M${ox} ${r1(lidTopL)}L${ix} ${r1(lidTopR)}`} {...line(3.2)} />
        </G>
      ) : null}
      <Path d={`M${x - 3.6} ${y + 6.4}Q${x} ${y + 8} ${x + 3.6} ${y + 6.4}`} {...line(1.8, FUR_SH)} />
    </G>
  );
}

const POSE: Record<
  JudgePose,
  { lid: Lid; brows: [number, number, number, number]; mouth: string; ear: number; wig: number }
> = {
  // brows: leftOuterY, leftInnerY, rightInnerY, rightOuterY
  idle: { lid: 'weary', brows: [40, 39.4, 39.4, 40], mouth: 'flat', ear: 0, wig: 0 },
  stern: { lid: 'angry', brows: [37.4, 41.4, 41.4, 37.4], mouth: 'frown', ear: 4, wig: 0 },
  shocked: { lid: 'wide', brows: [33.6, 32.6, 32.6, 33.6], mouth: 'o', ear: -6, wig: -7 },
  sleepy: { lid: 'closed', brows: [40.6, 40, 40, 40.6], mouth: 'snore', ear: 16, wig: 1.4 },
  smug: { lid: 'low', brows: [40.4, 40.6, 37, 34.6], mouth: 'smirk', ear: 2, wig: 0 },
  pleased: { lid: 'happy', brows: [37.6, 37, 37, 37.6], mouth: 'smile', ear: -2, wig: 0 },
};

function JudgeMouth({ kind }: { kind: string }) {
  switch (kind) {
    case 'frown':
      return <Path d="M44 79Q50 74.6 56 79" {...line(3.2)} />;
    case 'o':
      return <Ellipse cx={50} cy={79} rx={3.8} ry={4.6} fill={MOUTH} {...ink(3)} />;
    case 'snore':
      return <Ellipse cx={50} cy={77.6} rx={2.6} ry={2} fill={MOUTH} {...ink(2.6)} />;
    case 'smirk':
      return (
        <G>
          <Path d="M44.4 77.2Q50 79 56 74.6" {...line(3.2)} />
          <Path d="M54.8 73.4Q57.2 73.8 57.2 76.2" {...line(2.2)} />
        </G>
      );
    case 'smile':
      return (
        <G>
          <Path d="M43.4 74.6Q50 76 56.6 74.6Q55.8 82.6 50 82.6Q44.2 82.6 43.4 74.6Z" fill={MOUTH} />
          <Path d="M46.4 80.6Q50 78 53.6 80.6Q52 82.4 50 82.4Q48 82.4 46.4 80.6Z" fill={TONGUE} />
          <Path d="M43.4 74.6Q50 76 56.6 74.6Q55.8 82.6 50 82.6Q44.2 82.6 43.4 74.6Z" fill="none" {...ink(3)} />
        </G>
      );
    default:
      return <Path d="M44.4 76.4Q47.4 78.6 50 76Q52.6 78.6 55.6 76.4" {...line(3)} />;
  }
}

function JudgeImpl({ size, pose = 'idle' }: { size: number; pose?: JudgePose }): React.JSX.Element {
  const p = POSE[pose];
  const [lo, li, ri, ro] = p.brows;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {/* robe */}
      <Path d="M-2 102C0 92 12 87.4 34 85.6L66 85.6C88 87.4 100 92 102 102Z" fill={ROBE} {...ink()} />
      <Path d="M17 101Q18 95 15.4 90.6M83 101Q82 95 84.6 90.6M26.6 101Q27.4 95 25.6 88.4M73.4 101Q72.6 95 74.4 88.4" {...line(2.4, ROBE_FOLD)} />
      <Path d="M37.6 85.6L50 102L62.4 85.6Z" fill={WHITE} {...ink()} />
      {/* neck */}
      <Path d="M41.4 74L40.6 88Q50 93 59.4 88L58.6 74Z" fill={FUR} {...ink()} />
      {/* wing collar + bands */}
      <Path d="M40.4 87.2L49.4 91.2L44.4 94.8Z" fill={WHITE} {...ink(2.6)} />
      <Path d="M59.6 87.2L50.6 91.2L55.6 94.8Z" fill={WHITE} {...ink(2.6)} />
      <Path d="M46.4 91.6L45.6 101L49.6 101L49.8 92.2ZM53.6 91.6L54.4 101L50.4 101L50.2 92.2Z" fill={WHITE} {...ink(2.6)} />
      {/* wig back + side rolls, ears, head */}
      <Ears tilt={p.ear} dy={p.wig} />
      <Path d={HEAD} fill={FUR} {...ink()} />
      <Path d="M50 30Q47 40 48 54L52 54Q53 40 50 30Z" fill={FUR_SH} />
      <Path d={MUZZLE_D} fill={MUZZLE} />
      <Path d={HEAD} fill="none" {...ink()} />
      {pose === 'pleased' ? (
        <G>
          <Ellipse cx={34.6} cy={53.6} rx={4} ry={2.8} fill="#E5826A" />
          <Ellipse cx={65.4} cy={53.6} rx={4} ry={2.8} fill="#E5826A" />
        </G>
      ) : null}
      <JudgeEye x={40.6} y={45.6} lid={p.lid} side={-1} />
      <JudgeEye x={59.4} y={45.6} lid={p.lid} side={1} />
      <Path d={`M34.6 ${lo}Q39 ${r1((lo + li) / 2 - 2)} 44.6 ${li}M55.4 ${ri}Q61 ${r1((ri + ro) / 2 - 2)} 65.4 ${ro}`} {...line(3.8, '#5A3518')} />
      {/* nose + mouth */}
      <Path d="M50 70L50 75" {...line(2.6)} />
      <JudgeMouth kind={p.mouth} />
      <Path d="M43 64Q50 60.4 57 64Q56.6 69.8 50 70.8Q43.4 69.8 43 64Z" fill={INK} {...ink(2)} />
      <Ellipse cx={46.8} cy={64} rx={2} ry={1} fill="#6E625B" />
      {pose === 'sleepy' ? <Circle cx={57.8} cy={70.6} r={3.6} fill="rgba(160,215,245,0.85)" {...ink(1.8)} /> : null}
      <Spectacles
        tilt={pose === 'shocked' ? -12 : pose === 'sleepy' ? 6 : 0}
        dy={pose === 'shocked' ? 3 : pose === 'sleepy' ? 2.4 : 0}
        glint={pose === 'stern' || pose === 'smug'}
      />
      <Wig dy={p.wig} />
      {pose === 'shocked' ? <Path d="M20 22L15 18M24.6 15.6L22 10.4M80 22L85 18M75.4 15.6L78 10.4" {...line(2.6)} /> : null}
      {pose === 'sleepy' ? (
        <G>
          <Path d="M82 26L88.4 26L82 32.6L88.4 32.6M89.6 13L94.6 13L89.6 18.4L94.6 18.4" {...line(6, WIG)} />
          <Path d="M82 26L88.4 26L82 32.6L88.4 32.6M89.6 13L94.6 13L89.6 18.4L94.6 18.4" {...line(2.6)} />
        </G>
      ) : null}
    </Svg>
  );
}

/** Judge Roo, head & shoulders, square. */
export const Judge = memo(JudgeImpl);

// ---------------------------------------------------------------------------------------------
// Gavel

// Drawn pointing straight up with the pivot at (0, 0), then rotated -45deg onto (95, 95).
const GAVEL_LOCAL = {
  handle: 'M-4.2 0L-4.2 -58L4.2 -58L4.2 0A4.2 4.2 0 0 1 -4.2 0Z',
  grip: 'M-4.2 -6L4.2 -6M-4.2 -12L4.2 -12',
  collar: 'M-6.4 -56L6.4 -56L6.4 -63L-6.4 -63Z',
  head: 'M-20 -63L20 -63A4 4 0 0 1 24 -67L24 -84A4 4 0 0 1 20 -88L-20 -88A4 4 0 0 1 -24 -84L-24 -67A4 4 0 0 1 -20 -63Z',
  bandL: 'M-16 -63.6L-16 -87.4M-11.6 -63.6L-11.6 -87.4',
  bandR: 'M16 -63.6L16 -87.4M11.6 -63.6L11.6 -87.4',
  shine: 'M-18 -82.4L10 -82.4',
  faceL: 'M-24 -67A4 4 0 0 0 -24 -84L-29 -84A3 3 0 0 0 -32 -81L-32 -70A3 3 0 0 0 -29 -67Z',
  faceR: 'M24 -67A4 4 0 0 1 24 -84L29 -84A3 3 0 0 1 32 -81L32 -70A3 3 0 0 1 29 -67Z',
};
const G_ROT = (d: string) => xf(d, -45, 0, 0, 95, 95);
const GAVEL = Object.fromEntries(Object.entries(GAVEL_LOCAL).map(([k, v]) => [k, G_ROT(v)])) as typeof GAVEL_LOCAL;

function GavelImpl({ size }: { size: number }): React.JSX.Element {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d={GAVEL.handle} fill="#B9814F" {...ink()} />
      <Path d={GAVEL.grip} {...line(2.2, WOOD_DK)} />
      <Path d={GAVEL.faceL} fill={WOOD_DK} {...ink()} />
      <Path d={GAVEL.faceR} fill={WOOD_DK} {...ink()} />
      <Path d={GAVEL.head} fill={WOOD} {...ink()} />
      <Path d={GAVEL.bandL} {...line(2.4, GOLD)} />
      <Path d={GAVEL.bandR} {...line(2.4, GOLD)} />
      <Path d={GAVEL.shine} {...line(2.4, '#B07A54')} />
      <Path d={GAVEL.collar} fill={GOLD} {...ink(3)} />
    </Svg>
  );
}

/** Wooden gavel pointing up-left; its handle end (pivot) sits at the bottom-right corner. */
export const Gavel = memo(GavelImpl);

// ---------------------------------------------------------------------------------------------
// Bench

function BenchImpl({ width, height }: { width: number; height: number }): React.JSX.Element {
  const W = Math.max(60, r1((100 * width) / Math.max(1, height)));
  const h2 = SW / 2;
  const panelL = 4;
  const panelR = W - 4;
  // recessed panels
  const n = Math.max(2, Math.round((panelR - panelL) / 80));
  const gap = 7;
  const pw = (panelR - panelL - gap * (n + 1)) / n;
  const plaqueW = Math.min(W * 0.42, 130);
  const px = W / 2 - plaqueW / 2;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${W} 100`} preserveAspectRatio="none">
      {/* body */}
      <Path d={`M${panelL} 14L${panelR} 14L${panelR} 101L${panelL} 101Z`} fill={WOOD} {...ink()} />
      {Array.from({ length: n }, (_, i) => {
        const x = panelL + gap + i * (pw + gap);
        return (
          <G key={i}>
            <Rect x={r1(x)} y={52} width={r1(pw)} height={32} rx={3} fill={WOOD_DK} {...ink(2.6)} />
            <Rect x={r1(x + 4)} y={56} width={r1(pw - 8)} height={24} rx={2} fill="#7A4D31" />
            <Path d={`M${r1(x + 9)} 64Q${r1(x + pw * 0.45)} 61 ${r1(x + pw - 9)} 66M${r1(x + 12)} 73Q${r1(x + pw * 0.5)} 76 ${r1(x + pw - 12)} 72`} {...line(1.8, WOOD_DK)} />
          </G>
        );
      })}
      <Path d={`M${panelL + 2} 47L${panelR - 2} 47`} {...line(2.4, WOOD_DK)} />
      <Path d={`M${r1(panelL + 10)} 32Q${r1(W * 0.2)} 29 ${r1(W * 0.3)} 33M${r1(W * 0.7)} 31Q${r1(W * 0.8)} 34 ${r1(panelR - 10)} 30`} {...line(1.8, '#6E4429')} />
      {/* kick board */}
      <Path d={`M${panelL} 90L${panelR} 90L${panelR} 101L${panelL} 101Z`} fill={WOOD_DK} {...ink()} />
      {/* top ledge */}
      <Path d={`M${h2} 3L${r1(W - h2)} 3L${r1(W - h2)} 12A4 4 0 0 1 ${r1(W - h2 - 4)} 16L${r1(h2 + 4)} 16A4 4 0 0 1 ${h2} 12Z`} fill="#A06B45" {...ink()} />
      <Path d={`M${h2 + 3} 8L${r1(W - h2 - 3)} 8`} {...line(2, '#B98058')} />
      {/* plaque */}
      <Rect x={r1(px)} y={22} width={r1(plaqueW)} height={24} rx={4} fill={GOLD} {...ink(3)} />
      <Rect x={r1(px + 4)} y={26} width={r1(plaqueW - 8)} height={16} rx={2} fill="#F1C766" />
      {[
        [px + 4.2, 25.8],
        [px + plaqueW - 4.2, 25.8],
        [px + 4.2, 42.2],
        [px + plaqueW - 4.2, 42.2],
      ].map(([x, y], i) => (
        <Circle key={i} cx={r1(x)} cy={y} r={1.6} fill="#B9862A" />
      ))}
    </Svg>
  );
}

/** The judge's bench front panel (wood), with a blank brass plaque for "ROO COURT". */
export const Bench = memo(BenchImpl);
