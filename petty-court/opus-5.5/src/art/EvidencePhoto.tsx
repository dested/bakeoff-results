// Evidence locker "photos": flat 4:3 illustrations of crime scenes, as if snapped on a phone,
// with a little flash glare. Lettering is drawn as stroked paths (no fonts) so it looks the
// same everywhere.
import React, { memo, type ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { PhotoName } from '@/engine/types';

const INK = '#1B1511';
const SW = 3;
const WHITE = '#FFFFFF';
const FRY = '#F7C548';
const RED = '#E5432D';
const r1 = (n: number) => Math.round(n * 10) / 10;

const ink = (w: number = SW) =>
  ({ stroke: INK, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round' }) as const;
const line = (w: number = SW, color: string = INK) =>
  ({ stroke: color, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round', fill: 'none' }) as const;

/** rotate about (ox, oy); absolute M L C Q A Z only, circular arcs */
function xf(d: string, deg: number, ox: number, oy: number): string {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const P = (x: number, y: number) => `${r1(ox + (x - ox) * c - (y - oy) * s)} ${r1(oy + (x - ox) * s + (y - oy) * c)}`;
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

// ---------------------------------------------------------------------------------------------
// tiny handwriting stroke font: glyphs on a 10-unit body, baseline y=10, x-height 4

const GLYPHS: Record<string, [number, string]> = {
  o: [5, 'M2.5 4C4.2 4 5 5.4 5 7C5 8.7 4 10 2.5 10C1 10 0 8.7 0 7C0 5.4 0.9 4 2.5 4Z'],
  n: [4.6, 'M0 4L0 10M0 6.6C0.6 4.8 1.7 4 2.8 4C4 4 4.6 4.9 4.6 6.3L4.6 10'],
  m: [7, 'M0 4L0 10M0 6.3C0.4 4.7 1.2 4 2.1 4C3 4 3.5 4.8 3.5 6L3.5 10M3.5 6.3C3.9 4.7 4.7 4 5.6 4C6.5 4 7 4.8 7 6L7 10'],
  y: [4.8, 'M0 4L2.4 9.4M4.8 4L2 11.8C1.6 12.9 1 13.4 0 13.4'],
  w: [6.8, 'M0 4L1.6 10L3.4 5.6L5.2 10L6.8 4'],
  a: [4.6, 'M4.4 5.4C3.9 4.4 3.2 4 2.3 4C0.9 4 0 5.4 0 7.1C0 8.9 0.9 10 2.2 10C3.3 10 4 9.2 4.4 8M4.6 4L4.6 10'],
  g: [4.6, 'M4.4 5.4C3.9 4.4 3.2 4 2.3 4C0.9 4 0 5.4 0 7.1C0 8.8 0.9 9.8 2.2 9.8C3.3 9.8 4 9 4.4 7.8M4.6 4L4.6 11.6C4.6 12.8 3.7 13.4 2.4 13.4C1.4 13.4 0.6 13 0.2 12.3'],
  p: [4.6, 'M0 4L0 13.4M0 6.6C0.4 4.8 1.4 4 2.5 4C3.8 4 4.6 5.2 4.6 7C4.6 8.8 3.8 10 2.4 10C1.2 10 0.4 9.2 0 8'],
  s: [4.2, 'M4 5C3.6 4.3 2.9 4 2.1 4C1 4 0.3 4.6 0.3 5.5C0.3 7.4 4.2 6.6 4.2 8.5C4.2 9.4 3.4 10 2.2 10C1.2 10 0.4 9.6 0 8.9'],
  r: [3.4, 'M0 4L0 10M0 6.8C0.6 4.8 1.8 4 3.4 4.2'],
  x: [4.4, 'M0 4L4.4 10M4.4 4L0 10'],
  '!': [1.4, 'M0.7 0.6L0.7 7M0.7 9.6L0.7 9.8'],
  ' ': [2.2, ''],
  '1': [2.8, 'M0.4 2L2.6 0L2.6 10'],
  '6': [4.8, 'M4.4 1.2C3.8 0.4 3 0 2.2 0C0.8 0 0 1.8 0 5C0 8.4 1 10 2.4 10C3.8 10 4.8 8.8 4.8 7.2C4.8 5.6 3.8 4.6 2.5 4.6C1.2 4.6 0.3 5.6 0 6.6'],
  '%': [5.4, 'M0.2 10L5.2 0M1.3 0.4C0.6 0.4 0.2 1 0.2 1.7C0.2 2.4 0.6 3 1.3 3C2 3 2.4 2.4 2.4 1.7C2.4 1 2 0.4 1.3 0.4ZM4.1 7C3.4 7 3 7.6 3 8.3C3 9 3.4 9.6 4.1 9.6C4.8 9.6 5.2 9 5.2 8.3C5.2 7.6 4.8 7 4.1 7Z'],
  '°': [3, 'M1.4 0C2.2 0 2.8 0.6 2.8 1.4C2.8 2.2 2.2 2.8 1.4 2.8C0.6 2.8 0 2.2 0 1.4C0 0.6 0.6 0 1.4 0Z'],
};
const TRACK = 1.3;

function textWidth(text: string, size: number) {
  let w = 0;
  for (const ch of text) w += ((GLYPHS[ch]?.[0] ?? 3) + TRACK) * size;
  return w - TRACK * size;
}

/** Path for `text` with its baseline-left at (x, y); size = scale of the 10-unit body. */
function scribble(text: string, x: number, y: number, size: number, slant = 0.18): string {
  let out = '';
  let cx = x;
  for (const ch of text) {
    const g = GLYPHS[ch];
    if (!g) {
      cx += (3 + TRACK) * size;
      continue;
    }
    const [w, d] = g;
    const toks = d.match(/[MLCQZ]|-?\d*\.?\d+/g) ?? [];
    let i = 0;
    while (i < toks.length) {
      const t = toks[i++];
      if (/[MLCQZ]/.test(t)) {
        out += t;
        continue;
      }
      const gx = parseFloat(t);
      const gy = parseFloat(toks[i++]);
      out += `${r1(cx + (gx + slant * (10 - gy)) * size)} ${r1(y + (gy - 10) * size)} `;
    }
    cx += (w + TRACK) * size;
  }
  return out.trim();
}

// ---------------------------------------------------------------------------------------------
// shared bits

function Glare({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const k = (v: number) => r1(v * s);
  return (
    <G>
      <Ellipse cx={x} cy={y} rx={k(22)} ry={k(13)} fill="rgba(255,255,255,0.22)" />
      <Ellipse cx={x} cy={y} rx={k(10)} ry={k(6)} fill="rgba(255,255,255,0.4)" />
      <Path
        d={`M${x} ${r1(y - k(9))}Q${r1(x + k(1.2))} ${r1(y - k(1.2))} ${r1(x + k(9))} ${y}Q${r1(x + k(1.2))} ${r1(y + k(1.2))} ${x} ${r1(y + k(9))}Q${r1(x - k(1.2))} ${r1(y + k(1.2))} ${r1(x - k(9))} ${y}Q${r1(x - k(1.2))} ${r1(y - k(1.2))} ${x} ${r1(y - k(9))}Z`}
        fill={WHITE}
      />
    </G>
  );
}

function Sparkle({ x, y, r, color = WHITE }: { x: number; y: number; r: number; color?: string }) {
  const q = r * 0.22;
  return (
    <Path
      d={`M${x} ${r1(y - r)}Q${r1(x + q)} ${r1(y - q)} ${r1(x + r)} ${y}Q${r1(x + q)} ${r1(y + q)} ${x} ${r1(y + r)}Q${r1(x - q)} ${r1(y + q)} ${r1(x - r)} ${y}Q${r1(x - q)} ${r1(y - q)} ${x} ${r1(y - r)}Z`}
      fill={color}
      {...ink(2)}
    />
  );
}

function Drop({ x, y, s = 1, color = '#7CC8F5' }: { x: number; y: number; s?: number; color?: string }) {
  return (
    <Path
      d={`M${x} ${r1(y - 4 * s)}Q${r1(x + 3 * s)} ${r1(y + 0.4 * s)} ${r1(x + 2.4 * s)} ${r1(y + 1.6 * s)}Q${x} ${r1(y + 4 * s)} ${r1(x - 2.4 * s)} ${r1(y + 1.6 * s)}Q${r1(x - 3 * s)} ${r1(y + 0.4 * s)} ${x} ${r1(y - 4 * s)}Z`}
      fill={color}
      {...ink(1.4)}
    />
  );
}

/** a single fry, base (x, y), h tall, leaning deg */
const fry = (x: number, y: number, h: number, deg: number, w = 8) =>
  xf(
    `M${x - w / 2} ${y}L${x - w / 2} ${y - h + 2}Q${x - w / 2} ${y - h} ${x - w / 2 + 2} ${y - h}L${x + w / 2 - 2} ${y - h}Q${x + w / 2} ${y - h} ${x + w / 2} ${y - h + 2}L${x + w / 2} ${y}Z`,
    deg,
    x,
    y,
  );

// ---------------------------------------------------------------------------------------------
// the photos

const PHOTOS: Record<PhotoName, () => ReactNode> = {
  'empty-fries': () => (
    <G>
      <Rect x={0} y={0} width={160} height={58} fill="#7FD1C7" />
      <Path d="M0 50L160 50" {...line(4, '#C9CED6')} />
      <Rect x={0} y={56} width={160} height={64} fill="#FFF9EE" />
      <Path
        d="M6 56L16 56L16 120L6 120ZM36 56L46 56L46 120L36 120ZM66 56L76 56L76 120L66 120ZM96 56L106 56L106 120L96 120ZM126 56L136 56L136 120L126 120ZM0 64L160 64L160 73L0 73ZM0 84L160 84L160 93L0 93ZM0 104L160 104L160 113L0 113Z"
        fill="rgba(229,67,45,0.5)"
      />
      <Path d="M0 56L160 56" {...line(3)} />
      {/* ketchup smear + crumbs */}
      <Path d="M108 100C108 94 118 92 126 94C134 95 138 100 134 104C130 108 116 108 111 105C109 104 108 102 108 100Z" fill="#C8281A" {...ink(2)} />
      <Ellipse cx={118} cy={97.6} rx={3} ry={1.4} fill="#F0685A" />
      <Circle cx={140} cy={96} r={1.8} fill="#C8281A" {...ink(1.4)} />
      <Circle cx={40} cy={100} r={1.6} fill={FRY} {...ink(1.2)} />
      <Circle cx={47} cy={106} r={1.2} fill={FRY} {...ink(1.2)} />
      <Circle cx={118} cy={80} r={1.4} fill={FRY} {...ink(1.2)} />
      {/* carton */}
      <Path d="M54 46Q80 30 106 46Q80 60 54 46Z" fill="#4A1A12" {...ink()} />
      <Path d="M62 44Q80 36 98 44" {...line(2, '#7A2A1A')} />
      <Path d="M54 46Q80 60 106 46L97 108L63 108Z" fill={RED} {...ink()} />
      <Path d="M60 58Q80 66 100 58" {...line(2.6, WHITE)} />
      <Ellipse cx={70} cy={80} rx={5} ry={3.4} fill="rgba(110,40,10,0.32)" />
      <Ellipse cx={88} cy={92} rx={4} ry={2.6} fill="rgba(110,40,10,0.32)" />
      <Ellipse cx={92} cy={72} rx={2.6} ry={1.8} fill="rgba(110,40,10,0.32)" />
      {/* the one sad fry, draped over the rim */}
      <Path d="M88 42L77 48.4Q72.4 51.4 71 57L69.4 65" fill="none" stroke={INK} strokeWidth={9.4} strokeLinejoin="round" strokeLinecap="square" />
      <Path d="M88 42L77 48.4Q72.4 51.4 71 57L69.4 65" fill="none" stroke={FRY} strokeWidth={5.8} strokeLinejoin="round" strokeLinecap="square" />
      <Path d="M80.6 45.4L75.6 48.6" {...line(1.2, '#E09A2A')} />
      <Circle cx={68.8} cy={58.2} r={0.85} fill={INK} />
      <Circle cx={71.6} cy={58.8} r={0.85} fill={INK} />
      <Path d="M68.8 62.4Q70.2 60.8 71.4 62.6" {...line(1, INK)} />
      <Glare x={128} y={26} s={0.9} />
    </G>
  ),
  'phone-1pct': () => {
    const T = (d: string) => xf(d, -7, 66, 90);
    return (
      <G>
        <Rect x={0} y={0} width={160} height={70} fill="#E9DCC6" />
        <Path d="M0 64L160 64" {...line(6, '#DCCBB0')} />
        {/* empty outlet */}
        <Rect x={114} y={14} width={26} height={38} rx={4} fill="#FFF9EE" {...ink()} />
        <Path d="M122.6 20L122.6 25M131.4 20L131.4 25M122.6 37L122.6 42M131.4 37L131.4 42" {...line(2.2)} />
        <Path d="M125.4 30A1.6 1.6 0 0 1 128.6 30M125.4 47A1.6 1.6 0 0 1 128.6 47" {...line(2)} />
        <Path d="M142 50Q147 46 150 52" {...line(1.4, '#B8AA98')} />
        {/* table */}
        <Rect x={0} y={68} width={160} height={52} fill="#B9814F" />
        <Path d="M0 68L160 68" {...line(3)} />
        <Path d="M10 84Q40 80 70 86M96 104Q126 100 156 106M120 78Q136 76 150 80" {...line(1.8, '#9A6A3E')} />
        {/* phone */}
        <Path d={T('M28 70Q28 64 34 64L98 64Q104 64 104 70L104 108Q104 114 98 114L34 114Q28 114 28 108Z')} fill="#2A2321" {...ink()} />
        <Path d={T('M33 69L99 69L99 109L33 109Z')} fill="#1E2236" />
        <Path d={T('M42 81Q42 79 44 79L68 79Q70 79 70 81L70 97Q70 99 68 99L44 99Q42 99 42 97ZM70 85L73 85L73 93L70 93')} {...line(2.4, WHITE)} />
        <Path d={T('M45 82L49 82L49 96L45 96Z')} fill={RED} />
        <Path d={xf(scribble('1%', 78, 96, 1.5, 0), -7, 66, 90)} {...line(2.4, RED)} />
        <Glare x={52} y={76} s={0.7} />
      </G>
    );
  },
  'shower-phone': () => {
    const T = (d: string) => xf(d, 4, 88, 56);
    const msg = 'on my way!';
    const ts = 0.72;
    const tw = textWidth(msg, ts);
    return (
      <G>
        <Rect x={0} y={0} width={160} height={120} fill="#BFE3F7" />
        <Path
          d="M20 0L20 120M40 0L40 120M60 0L60 120M80 0L80 120M100 0L100 120M120 0L120 120M140 0L140 120M0 20L160 20M0 40L160 40M0 60L160 60M0 80L160 80M0 100L160 100"
          {...line(1.8, '#E6F4FC')}
        />
        <Ellipse cx={30} cy={10} rx={34} ry={14} fill="rgba(255,255,255,0.55)" />
        <Ellipse cx={130} cy={6} rx={40} ry={12} fill="rgba(255,255,255,0.45)" />
        {/* shelf */}
        <Path d="M10 92L150 92L150 100L10 100Z" fill="#EDEFF3" {...ink()} />
        <Path d="M24 100L28 110M136 100L132 110" {...line(3)} />
        {/* shampoo */}
        <Path d="M26 92L26 60Q26 54 32 54L42 54Q48 54 48 60L48 92Z" fill="#F49AB8" {...ink()} />
        <Path d="M32 54L32 46L42 46L42 54" fill="#E5432D" {...ink()} />
        <Rect x={30} y={64} width={14} height={16} rx={2} fill="#FFF9EE" {...ink(2)} />
        <Path d="M33 70L41 70M33 74L39 74" {...line(1.6, '#F2709C')} />
        {/* duck */}
        <Path d="M126 92Q120 92 120 85Q120 79 127 80Q127 72 134 72Q141 72 140 80Q148 78 147 86Q145 92 138 92Z" fill={FRY} {...ink(2.6)} />
        <Path d="M140 77L145 76.4L141 80" fill="#F29B38" {...ink(1.8)} />
        <Circle cx={136} cy={76.4} r={1} fill={INK} />
        {/* phone */}
        <Path d={T('M58 24Q58 16 66 16L108 16Q116 16 116 24L116 84Q116 92 108 92L66 92Q58 92 58 84Z')} fill="#2A2321" {...ink()} />
        <Path d={T('M63 22L111 22L111 86L63 86Z')} fill="#FFF9EE" />
        <Path d={T('M63 22L111 22L111 29L63 29Z')} fill="#E9DCC6" />
        <Path d={T('M66 39Q66 35 70 35L107 35Q111 35 111 39L111 51Q111 55 107 55L78 55L70 61L72.4 55Q66 55 66 51Z')} fill="#16A274" {...ink(1.8)} />
        <Path d={xf(scribble(msg, 88.5 - tw / 2, 48.4, ts, 0), 4, 88, 56)} {...line(1.4, WHITE)} />
        <Path d={T('M68 67L100 67M68 73L90 73')} {...line(2.6, '#DCCBB0')} />
        {/* droplets */}
        <Drop x={14} y={30} />
        <Drop x={56} y={18} s={0.8} />
        <Drop x={124} y={44} />
        <Drop x={146} y={58} s={0.9} />
        <Drop x={98} y={78} s={0.8} />
        <Drop x={60} y={70} s={0.7} />
        <Drop x={18} y={74} s={0.8} />
        <Path d="M150 20L150 34M8 46L8 58M118 56L118 64" {...line(1.6, '#7CC8F5')} />
        <Glare x={104} y={84} s={0.5} />
      </G>
    );
  },
  'thermostat-cold': () => (
    <G>
      <Rect x={0} y={0} width={160} height={120} fill="#D6E8F3" />
      <Path d="M0 0L34 0L28 6L36 10L24 14L30 20L16 22L18 32L8 28L6 40L0 38Z" fill={WHITE} {...ink(2)} />
      <Path d="M160 0L124 0L130 6L120 10L134 15L126 20L142 22L140 32L150 28L152 40L160 36Z" fill={WHITE} {...ink(2)} />
      <Path d="M0 120L0 92L6 96L10 86L16 96L24 92L22 104L32 104L26 112L38 114L36 120Z" fill={WHITE} {...ink(2)} />
      <Path d="M160 120L160 90L154 96L148 86L144 98L134 94L138 106L126 108L132 114L122 120Z" fill={WHITE} {...ink(2)} />
      {/* device */}
      <Circle cx={80} cy={56} r={38} fill="#FFF9EE" {...ink()} />
      <Path d="M56 82.6A32 32 0 0 1 50 42" {...line(7, '#3D6BE0')} />
      <Path d="M110 42A32 32 0 0 1 104 82.6" {...line(7, RED)} />
      <Path d="M57 32A32 32 0 0 1 103 32" {...line(7, '#F5B82E')} />
      <Circle cx={80} cy={56} r={22} fill="#2A2F45" {...ink()} />
      <Path d={scribble('16°', 80 - textWidth('16°', 1.5) / 2, 63, 1.5, 0)} {...line(2.6, '#9FD8FF')} />
      <Path d="M62.6 70.6L55.4 76.4" {...line(4, WHITE)} />
      {/* icicles */}
      <Path d="M66 92L69 104L72 93ZM78 94L80.6 110L84 94ZM90 93L92.6 101L95 92Z" fill="#E6F6FF" {...ink(2)} />
      {/* snowflakes */}
      <Path d="M24 60L36 60M30 54L30 66M26 56L34 64M34 56L26 64M132 64L142 64M137 59L137 69M133.6 60.6L140.4 67.4M140.4 60.6L133.6 67.4M118 16L124 16M121 13L121 19M40 90L46 90M43 87L43 93" {...line(2.4, '#3D8FD6')} />
      <Glare x={98} y={36} s={0.7} />
    </G>
  ),
  'last-slice-gone': () => (
    <G>
      <Rect x={0} y={0} width={160} height={120} fill="#5E3A24" />
      <Path d="M0 14Q40 10 80 16T160 12M0 104Q50 98 100 106T160 102" {...line(2, '#4A2C1A')} />
      {/* lid (open, seen above) */}
      <Path d="M22 4L138 4L142 30L18 30Z" fill="#C99A5E" {...ink()} />
      <Path d="M44 10Q80 4 116 10Q118 22 80 24Q42 22 44 10Z" fill="#B98A50" />
      <Path d="M58 14L102 14M66 19L94 19" {...line(2, '#E5432D')} />
      {/* box bottom */}
      <Path d="M18 30L142 30L146 116L14 116Z" fill="#E2B97F" {...ink()} />
      <Path d="M24 36L136 36L139 110L21 110Z" fill="#EBC895" />
      <Circle cx={80} cy={73} r={32} fill="none" stroke="rgba(140,80,20,0.28)" strokeWidth={7} />
      <Ellipse cx={64} cy={64} rx={7} ry={4.4} fill="rgba(140,80,20,0.3)" />
      <Ellipse cx={96} cy={86} rx={5.4} ry={3.6} fill="rgba(140,80,20,0.3)" />
      <Ellipse cx={90} cy={58} rx={3.6} ry={2.4} fill="rgba(140,80,20,0.3)" />
      {/* crumbs */}
      {[
        [58, 82, 1.8],
        [62, 86, 1.2],
        [72, 92, 1.5],
        [100, 70, 1.6],
        [104, 76, 1.1],
        [84, 98, 1.3],
        [48, 70, 1.2],
        [112, 92, 1.4],
      ].map(([x, y, r], i) => (
        <Circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 0 ? '#C77B35' : '#F2C467'} {...ink(1.2)} />
      ))}
      <Circle cx={76} cy={78} r={2.6} fill={RED} {...ink(1.4)} />
      <Path d="M110 102Q116 96 124 100" {...line(4.4, '#C77B35')} />
      <Glare x={112} y={44} s={0.8} />
    </G>
  ),
  'tv-spoiler': () => (
    <G>
      <Rect x={0} y={0} width={160} height={120} fill="#B9A4F2" />
      <Rect x={0} y={96} width={160} height={24} fill="#8A5A3B" />
      <Path d="M0 96L160 96" {...line(3)} />
      <Path d="M70 12Q74 4 80 2M90 12Q86 4 80 2" {...line(2.4)} />
      {/* tv */}
      <Path d="M26 20Q26 12 34 12L126 12Q134 12 134 20L134 84Q134 92 126 92L34 92Q26 92 26 84Z" fill="#2A2321" {...ink()} />
      <Path d="M34 24Q34 20 38 20L122 20Q126 20 126 24L126 80Q126 84 122 84L38 84Q34 84 34 80Z" fill={RED} />
      <Path d="M80 52L46 32M80 52L114 32M80 52L44 74M80 52L116 74M80 52L80 22M80 52L52 52M80 52L108 52" {...line(4, '#F0685A')} />
      <Path d="M74 28Q74 24 80 24Q86 24 86 28L84 60Q84 63 80 63Q76 63 76 60Z" fill={WHITE} {...ink()} />
      <Circle cx={80} cy={72.6} r={5} fill={WHITE} {...ink()} />
      <Path d="M58 92L54 100M102 92L106 100" {...line(4)} />
      {/* the gasp: someone in the foreground */}
      <Path d="M0 120L0 94Q8 84 22 84Q38 84 44 98Q46 108 44 120Z" fill="#231C18" {...ink()} />
      <Path d="M10 92Q18 88 28 90" {...line(2, '#4A403C')} />
      <Path d="M8 62Q8 54 16 54L54 54Q62 54 62 62L62 68Q62 76 54 76L34 76L26 84L27 76L16 76Q8 76 8 68Z" fill={WHITE} {...ink(2.6)} />
      <Path d={scribble('gasp!', 35 - textWidth('gasp!', 1.25) / 2, 68.6, 1.25, 0.12)} {...line(2, INK)} />
      <Glare x={110} y={30} s={0.6} />
    </G>
  ),
  'served-fries': () => (
    <G>
      <Rect x={0} y={0} width={160} height={120} fill="#F5B82E" />
      <Path
        d="M80 60L60 -10L100 -10ZM80 60L170 10L170 50ZM80 60L170 100L150 130ZM80 60L60 130L20 130ZM80 60L-10 90L-10 50ZM80 60L-10 10L20 -10Z"
        fill="#F7C95A"
      />
      {/* fries */}
      <Path d={fry(64, 56, 32, -16)} fill={FRY} {...ink(2.6)} />
      <Path d={fry(72, 56, 42, -8)} fill={FRY} {...ink(2.6)} />
      <Path d={fry(80, 56, 46, 0)} fill={FRY} {...ink(2.6)} />
      <Path d={fry(88, 56, 40, 8)} fill={FRY} {...ink(2.6)} />
      <Path d={fry(96, 56, 32, 16)} fill={FRY} {...ink(2.6)} />
      <Path d={fry(76, 58, 30, -4)} fill={FRY} {...ink(2.6)} />
      <Path d={fry(86, 58, 28, 5)} fill={FRY} {...ink(2.6)} />
      {/* sleeve + hand behind */}
      <Path d="M62 120L66 104L94 104L98 120Z" fill="#3D6BE0" {...ink()} />
      <Path d="M58 96Q54 80 60 72L100 72Q106 80 102 96Q96 106 80 106Q64 106 58 96Z" fill="#D9A47A" {...ink()} />
      {/* carton */}
      <Path d="M54 50Q80 62 106 50L98 100L62 100Z" fill={RED} {...ink()} />
      <Path d="M60 60Q80 68 100 60" {...line(2.6, WHITE)} />
      <Path d="M80 72L83 79L90 79.6L84.6 84L86.4 91L80 87.4L73.6 91L75.4 84L70 79.6L77 79Z" fill={WHITE} {...ink(2)} />
      {/* fingers + thumb over the front */}
      <Path d="M56 74Q51 74 51 79Q51 84 57 84L62 84ZM55 85Q50 85 50 90Q50 95 56 95L61 95Z" fill="#D9A47A" {...ink(2.6)} />
      <Path d="M104 70Q110 68 112 74Q113 80 104 84" fill="#D9A47A" {...ink(2.6)} />
      <Sparkle x={30} y={30} r={8} />
      <Sparkle x={132} y={26} r={6} />
      <Sparkle x={128} y={86} r={7} />
      <Sparkle x={26} y={84} r={5} />
      <Glare x={92} y={36} s={0.55} />
    </G>
  ),
  'returned-charger': () => (
    <G>
      <Rect x={0} y={0} width={160} height={120} fill="#CDE9DD" />
      <Path d="M0 18L160 18M0 46L160 46M0 74L160 74M0 102L160 102" {...line(1.6, '#BFE0D2')} />
      {/* brick */}
      <Path d="M14 40Q14 34 20 34L40 34Q46 34 46 40L46 62Q46 68 40 68L20 68Q14 68 14 62Z" fill={WHITE} {...ink()} />
      <Path d="M24 34L24 26M36 34L36 26" {...line(5)} />
      <Path d="M24 33L24 27M36 33L36 27" {...line(2, '#C9CED6')} />
      <Path d="M32 42L26 52L31 52L28 60L35 49L30 49Z" fill="#F5B82E" {...ink(1.6)} />
      {/* coiled cable */}
      <Path d="M46 52Q60 54 62 62" {...line(7)} />
      <Path d="M46 52Q60 54 62 62" {...line(3.4, WHITE)} />
      <Ellipse cx={86} cy={72} rx={28} ry={20} fill="none" stroke={INK} strokeWidth={7} />
      <Ellipse cx={86} cy={72} rx={28} ry={20} fill="none" stroke={WHITE} strokeWidth={3.4} />
      <Ellipse cx={90} cy={70} rx={22} ry={15} fill="none" stroke={INK} strokeWidth={7} />
      <Ellipse cx={90} cy={70} rx={22} ry={15} fill="none" stroke={WHITE} strokeWidth={3.4} />
      <Ellipse cx={84} cy={74} rx={25} ry={17} fill="none" stroke={INK} strokeWidth={7} />
      <Ellipse cx={84} cy={74} rx={25} ry={17} fill="none" stroke={WHITE} strokeWidth={3.4} />
      <Path d="M110 82Q126 90 134 100" {...line(7)} />
      <Path d="M110 82Q126 90 134 100" {...line(3.4, WHITE)} />
      <Path d="M130 96L140 104L134 110L124 102Z" fill={WHITE} {...ink(2.6)} />
      <Path d="M138 106L144 110L141 114L135 110Z" fill="#C9CED6" {...ink(2)} />
      {/* bow */}
      <Path d="M86 54Q72 40 68 50Q66 60 86 56Z" fill={RED} {...ink(2.6)} />
      <Path d="M88 54Q102 40 106 50Q108 60 88 56Z" fill={RED} {...ink(2.6)} />
      <Path d="M84 57L76 72L81 72L84 76L86 60ZM90 57L98 72L93 72L90 76L88 60Z" fill={RED} {...ink(2.4)} />
      <Ellipse cx={87} cy={55.6} rx={4} ry={3.6} fill="#B92E1C" {...ink(2.4)} />
      {/* tag */}
      <Path d="M106 50Q114 44 120 40" {...line(1.6)} />
      <Path d="M118 34L134 30L138 44L122 48Z" fill="#FFF9EE" {...ink(2.4)} />
      <Path d="M128 36.4C126.4 34.6 124 36 125.4 38.6L128.4 41.6L130.6 38C131.6 35.4 129 34.4 128 36.4Z" fill={RED} />
      <Glare x={40} y={30} s={0.6} />
    </G>
  ),
  'apology-note': () => {
    const T = (d: string) => xf(d, -5, 80, 60);
    const text = 'sorry x';
    const ts = 1.85;
    const tw = textWidth(text, ts);
    return (
      <G>
        <Rect x={0} y={0} width={160} height={120} fill="#E8F1F4" />
        <Path d="M146 0L146 120" {...line(3, '#C9D6DC')} />
        <Path d="M150 30Q156 30 156 36L156 84Q156 90 150 90" {...line(6, '#AEBDC4')} />
        <Circle cx={22} cy={22} r={7} fill="#16A274" {...ink(2.4)} />
        <Path d={scallop5(126, 102, 8)} fill="#F5B82E" {...ink(2.4)} />
        {/* shadow */}
        <Path d={T('M48 32L120 32L120 98L48 98Z')} fill="rgba(27,21,17,0.14)" />
        <Path d={xf('M44 28L116 28L116 82L100 94L44 94Z', -5, 80, 60)} fill="#FFE27A" {...ink()} />
        <Path d={xf('M116 82L100 94L102 84Z', -5, 80, 60)} fill="#F2C94C" {...ink(2.4)} />
        <Path d={xf('M44 28L116 28L116 36L44 36Z', -5, 80, 60)} fill="#FBD65E" />
        <Path d={xf(scribble(text, 80 - tw / 2, 66, ts, 0.22), -5, 80, 60)} {...line(2.6, '#2C4FAE')} />
        <Path d={xf('M82 80C79 76 73 78 76 83L82 88L88 83C91 78 85 76 82 80Z', -5, 80, 60)} {...line(2.2, RED)} />
        <Circle cx={80} cy={27} r={6} fill={RED} {...ink(2.4)} />
        <Circle cx={78.4} cy={25.4} r={1.6} fill="#F0685A" />
        <Glare x={122} y={30} s={0.6} />
      </G>
    );
  },
};

/** a five-lobed flower magnet */
function scallop5(cx: number, cy: number, r: number): string {
  let d = '';
  for (let i = 0; i <= 5; i++) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const x = r1(cx + r * Math.cos(a));
    const y = r1(cy + r * Math.sin(a));
    d += i === 0 ? `M${x} ${y}` : `A${r1(r * 0.62)} ${r1(r * 0.62)} 0 0 1 ${x} ${y}`;
  }
  return d + 'Z';
}

function EvidencePhotoImpl({ name, width }: { name: PhotoName; width: number }): React.JSX.Element {
  const draw = PHOTOS[name] ?? PHOTOS['empty-fries'];
  return (
    <Svg width={width} height={r1(width * 0.75)} viewBox="0 0 160 120">
      {draw()}
      <Rect x={1.5} y={1.5} width={157} height={117} fill="none" {...ink(3)} />
    </Svg>
  );
}

/** A drawn 4:3 "photo" from the evidence locker. Height is width * 0.75. */
export const EvidencePhoto = memo(EvidencePhotoImpl);
