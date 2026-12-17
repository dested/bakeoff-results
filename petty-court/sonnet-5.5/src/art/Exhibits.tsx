// Exhibit scenes: 15 little evidence illustrations, 200x200, drawn in code (react-native-svg primitives only).
// `ExhibitShapes` is G-level (drop it in any <Svg> with a transform); `Exhibit` is the convenience wrapper.
import React from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { C } from '@/theme';
import type { ExhibitId } from '@/types';

const INK = C.ink;
const J = { strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const S5 = { stroke: INK, strokeWidth: 4.5, ...J } as const; // main outline
const S4 = { stroke: INK, strokeWidth: 3.6, ...J } as const;
const S3 = { stroke: INK, strokeWidth: 3, ...J } as const; // detail
const S2 = { stroke: INK, strokeWidth: 2.2, ...J } as const;

const Back = ({ c, r = 88, cx = 100, cy = 100 }: { c: string; r?: number; cx?: number; cy?: number }) => (
  <Circle cx={cx} cy={cy} r={r} fill={c} />
);
const Shadow = ({ cx = 100, cy = 182, rx = 56, ry = 7 }: { cx?: number; cy?: number; rx?: number; ry?: number }) => (
  <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={INK} fillOpacity={0.16} />
);

/** outlined cable: ink under, colour on top */
const Cable = ({ d, color, w = 6, ink = 4 }: { d: string; color: string; w?: number; ink?: number }) => (
  <G>
    <Path d={d} fill="none" stroke={INK} strokeWidth={w + ink + 2} strokeLinecap="round" strokeLinejoin="round" />
    <Path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  </G>
);

const Sparkle = ({ x, y, s = 1, fill = C.gold }: { x: number; y: number; s?: number; fill?: string }) => (
  <Path
    d={`M ${x} ${y - 9 * s} Q ${x + 1.5 * s} ${y - 1.5 * s} ${x + 9 * s} ${y} Q ${x + 1.5 * s} ${y + 1.5 * s} ${x} ${y + 9 * s} Q ${x - 1.5 * s} ${y + 1.5 * s} ${x - 9 * s} ${y} Q ${x - 1.5 * s} ${y - 1.5 * s} ${x} ${y - 9 * s} Z`}
    fill={fill}
    {...S2}
  />
);

/** teardrop, point up, centred on x, tip at y */
const drop = (x: number, y: number, s = 1) =>
  `M ${x} ${y} L ${x + 3.4 * s} ${y + 7 * s} A ${4 * s} ${4 * s} 0 1 1 ${x - 3.4 * s} ${y + 7 * s} Z`;

// ============================================================ fries
function Fries() {
  const fry = (x: number, y: number, h: number, a: number, fill = '#FFD23C', w = 14) => (
    <G key={`${x}-${h}`} transform={`rotate(${a} ${x} ${y})`}>
      <Rect x={x - w / 2} y={y - h} width={w} height={h} rx={3} fill={fill} {...S3} />
      <Rect x={x - w / 2 + 2.5} y={y - h + 5} width={3} height={Math.min(h - 18, 24)} rx={1.5} fill="#FFF3A6" />
    </G>
  );
  return (
    <G>
      <Back c="#FFE29A" />
      <Shadow cy={184} rx={58} />
      {fry(72, 122, 62, -20, '#F7B92E')}
      {fry(124, 122, 60, 20, '#F7B92E')}
      {fry(86, 122, 78, -8)}
      {fry(112, 122, 80, 9)}
      {fry(99, 122, 88, 0, '#FFDD55')}
      {/* carton */}
      <Path d="M 60 100 L 140 100 L 132 170 L 68 170 Z" fill={C.red2} {...S5} />
      <Path d="M 55 108 Q 100 126 145 108 L 133 176 Q 100 183 67 176 Z" fill={C.red} {...S5} />
      <Path d="M 64 142 Q 77 130 90 142 T 116 142 T 138 140" fill="none" stroke={C.white} strokeWidth={7} strokeLinecap="butt" strokeLinejoin="round" />
      <Path d="M 70 118 L 66 160" stroke="#FF8D86" strokeWidth={4} strokeLinecap="round" />
      {/* the lone sad fry */}
      <G transform="translate(154 163) rotate(-14) scale(1.1)">
        <Ellipse cx={2} cy={11} rx={26} ry={4} fill={INK} fillOpacity={0.15} />
        <Rect x={-27} y={-9} width={54} height={18} rx={5} fill="#FFD23C" {...S3} />
        <Rect x={-22} y={-5.5} width={26} height={3} rx={1.5} fill="#FFF3A6" />
        <Circle cx={-14} cy={-0.5} r={1.7} fill={INK} />
        <Circle cx={-5} cy={-0.5} r={1.7} fill={INK} />
        <Path d="M -15 5.5 Q -9.5 2 -4 5.5" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
        <Path d={drop(-18, 0.5, 0.45)} fill="#6EC9F5" stroke={INK} strokeWidth={1.2} />
      </G>
      <Path d="M 128 182 q 3 -6 7 0 M 176 182 q 3 -5 6 0" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.5} />
    </G>
  );
}

// ============================================================ charger
function Charger() {
  const cable = 'M 100 84 C 100 114 64 108 64 130 C 64 154 134 154 134 134 C 134 114 76 118 76 140 C 76 160 124 166 152 156';
  return (
    <G>
      <Back c="#BDEFF3" />
      <Shadow cy={184} rx={62} />
      {/* coiled cable (starts under the brick) */}
      <Cable d={cable} color={C.white} w={6} ink={4} />
      {/* wall brick */}
      <Rect x={68} y={36} width={64} height={58} rx={12} fill={C.white} {...S5} />
      <Path d="M 118 40 Q 128 40 128 52 L 128 82 Q 128 90 118 90 Z" fill="#E4DFF0" />
      <Rect x={82} y={20} width={9} height={18} rx={2} fill="#C9C4D6" {...S3} />
      <Rect x={109} y={20} width={9} height={18} rx={2} fill="#C9C4D6" {...S3} />
      <Path d="M 104 46 L 88 68 L 98 68 L 94 84 L 113 60 L 102 60 Z" fill={C.gold} {...S3} />
      <Rect x={92} y={88} width={16} height={9} rx={3} fill="#8E86B5" {...S3} />
      {/* plug */}
      <G transform="translate(152 156) rotate(-12)">
        <Rect x={0} y={-9} width={12} height={18} rx={3} fill="#8E86B5" {...S3} />
        <Rect x={10} y={-6} width={24} height={12} rx={5} fill="#C9C4D6" {...S3} />
        <Rect x={20} y={-2} width={9} height={4} rx={2} fill={INK} />
      </G>
      {/* calendar page: March */}
      <G transform="translate(140 24) rotate(8)">
        <Rect x={0} y={0} width={44} height={46} rx={5} fill={C.white} {...S4} />
        <Path d="M 0 5 Q 0 0 5 0 L 39 0 Q 44 0 44 5 L 44 15 L 0 15 Z" fill={C.red} {...S4} />
        <SvgText x={22} y={12.5} fontSize={11} fontFamily="Bricolage800" fill={C.white} textAnchor="middle">MAR</SvgText>
        {[0, 1, 2, 3].map((i) => <Circle key={i} cx={9 + i * 9} cy={24} r={1.8} fill={INK} fillOpacity={0.35} />)}
        {[0, 1, 2, 3].map((i) => <Circle key={i} cx={9 + i * 9} cy={34} r={1.8} fill={INK} fillOpacity={0.35} />)}
        <Circle cx={27} cy={34} r={5.2} fill="none" stroke={C.red} strokeWidth={2.2} />
      </G>
      <Sparkle x={34} y={52} s={0.8} />
    </G>
  );
}

// ============================================================ shower
function Shower() {
  const drops: [number, number, number][] = [
    [60, 82, 1], [78, 98, 1.1], [96, 84, 1], [114, 100, 1.1], [124, 80, 0.9],
    [68, 122, 1.1], [88, 130, 1], [106, 120, 1.15], [120, 134, 1],
    [78, 152, 1], [98, 154, 1.1],
  ];
  return (
    <G>
      <Back c="#CFE2FF" />
      <Shadow cy={186} rx={60} />
      {/* pipe + head */}
      <Path d="M 168 4 L 168 44 L 128 46" fill="none" stroke={INK} strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M 168 4 L 168 44 L 128 46" fill="none" stroke="#D5D9E8" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={156} y={2} width={24} height={9} rx={3} fill="#AEB4CC" {...S3} />
      <Path d="M 50 62 Q 50 30 92 30 Q 134 30 134 62 Z" fill="#E8EAF2" {...S5} />
      <Path d="M 62 46 Q 70 36 84 34" fill="none" stroke={C.white} strokeWidth={4.5} strokeLinecap="round" />
      <Path d="M 48 62 L 136 62 L 130 72 L 54 72 Z" fill="#AEB4CC" {...S4} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <Circle key={i} cx={61 + i * 11.5} cy={67} r={1.8} fill={INK} />)}
      {/* water */}
      {drops.map(([x, y, s], i) => (
        <Path key={i} d={drop(x, y, s)} fill="#6EC9F5" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      ))}
      {[[61, 76], [96, 76], [127, 74], [73, 108], [107, 108]].map(([x, y], i) => (
        <Line key={i} x1={x} y1={y} x2={x} y2={y + 6} stroke="#6EC9F5" strokeWidth={3} strokeLinecap="round" />
      ))}
      {/* puddle */}
      <Ellipse cx={90} cy={174} rx={46} ry={9} fill="#8ED6F2" {...S4} />
      <Path d="M 66 174 Q 90 180 114 174" fill="none" stroke={C.white} strokeWidth={3} strokeLinecap="round" />
      {/* towel on a rail, bone dry */}
      <Path d="M 128 98 L 190 98" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      <Path d="M 128 98 L 190 98" stroke="#D5D9E8" strokeWidth={4} strokeLinecap="round" />
      <Path d="M 140 90 L 182 90 L 184 168 L 138 168 Z" fill="#FF8FB8" {...S5} />
      <Path d="M 138.6 140 L 183.6 140 L 183.9 150 L 138.3 150 Z" fill={C.white} />
      <Path d="M 138.2 156 L 183.8 156 L 184 160 L 138 160 Z" fill={C.white} />
      <Path d="M 138 168 L 138 178 M 145 168 L 145 177 M 152 168 L 152 178 M 160 168 L 160 177 M 167 168 L 167 178 M 174 168 L 174 177 M 181 168 L 181 178" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M 146 100 L 146 130" stroke="#FFC0D6" strokeWidth={4} strokeLinecap="round" />
    </G>
  );
}

// ============================================================ pizza
function Pizza() {
  const cx = 100, cy = 124, R = 54;
  const P = (a: number, r = R) => `${(cx + r * Math.cos((a * Math.PI) / 180)).toFixed(2)} ${(cy + r * Math.sin((a * Math.PI) / 180)).toFixed(2)}`;
  const A1 = 18, A2 = 82; // the missing slice
  const body = (r: number) => `M ${cx} ${cy} L ${P(A2, r)} A ${r} ${r} 0 1 1 ${P(A1, r)} Z`;
  const pep: [number, number][] = [[80, 102], [114, 98], [68, 130], [98, 122], [132, 126], [84, 152], [118, 80]];
  return (
    <G transform="rotate(-4 100 100)">
      <Back c="#FFD4A8" />
      <Shadow cy={186} rx={66} />
      {/* open lid */}
      <Path d="M 42 56 L 158 56 L 168 14 L 32 14 Z" fill="#C98F4C" {...S5} />
      <Path d="M 48 50 L 152 50 L 159 22 L 41 22 Z" fill="#DDA865" />
      <Ellipse cx={122} cy={36} rx={14} ry={7} fill="#B8803F" fillOpacity={0.5} />
      <Path d="M 58 38 Q 70 28 82 38" fill="none" stroke={C.red} strokeWidth={4.5} strokeLinecap="round" />
      {/* box */}
      <Rect x={34} y={54} width={132} height={132} rx={9} fill="#E7B574" {...S5} />
      <Path d="M 44 64 L 156 64" stroke="#F3CE97" strokeWidth={3.5} strokeLinecap="round" />
      <Ellipse cx={130} cy={160} rx={16} ry={9} fill="#B8803F" fillOpacity={0.45} />
      {/* pizza */}
      <Path d={body(R)} fill="#E0A55B" />
      <Path d={body(R - 8)} fill="#FFC94A" />
      <Path d={body(R)} fill="none" {...S5} />
      {pep.map(([x, y], i) => (
        <G key={i}>
          <Circle cx={x} cy={y} r={7} fill="#E0483A" {...S3} />
          <Circle cx={x - 2} cy={y - 2} r={1.5} fill="#FF8D7F" />
        </G>
      ))}
      <Path d="M 118 104 Q 126 112 120 118" fill="none" stroke="#FFE08A" strokeWidth={3.5} strokeLinecap="round" />
      {/* cheese strings across the gap */}
      <Path d={`M ${P(A2, 42)} Q 96 165 ${P(A2 - 6, 52)}`} fill="none" stroke="#FFC94A" strokeWidth={3} strokeLinecap="round" />
      {/* the lonely pepperoni left in the gap */}
      <Circle cx={132} cy={160} r={7} fill="#E0483A" {...S3} />
      <Circle cx={130} cy={158} r={1.5} fill="#FF8D7F" />
      <Path d="M 137 170 q 3 -4 6 0 M 150 160 q 2 -4 5 0" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.5} />
    </G>
  );
}

// ============================================================ mug
function Mug() {
  return (
    <G>
      <Back c="#FFD0E2" />
      <Shadow cx={100} cy={176} rx={52} />
      <Ellipse cx={120} cy={178} rx={44} ry={8} fill="none" stroke="#9A6A45" strokeWidth={3.5} opacity={0.55} />
      {/* steam */}
      <Path d="M 80 56 C 68 46 92 38 80 26 M 106 54 C 94 44 118 36 106 22" fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" />
      <Path d="M 80 56 C 68 46 92 38 80 26 M 106 54 C 94 44 118 36 106 22" fill="none" stroke={C.white} strokeWidth={5} strokeLinecap="round" />
      {/* handle */}
      <Path d="M 136 84 C 170 74 176 128 136 134" fill="none" stroke={INK} strokeWidth={20} strokeLinecap="round" />
      <Path d="M 136 84 C 170 74 176 128 136 134" fill="none" stroke="#3CC8D4" strokeWidth={11} strokeLinecap="round" />
      {/* body */}
      <Path d="M 52 70 L 142 70 L 136 160 Q 134 176 118 176 L 76 176 Q 60 176 58 160 Z" fill="#3CC8D4" {...S5} />
      <Path d="M 120 76 L 136 76 L 131 160 Q 129 170 120 172 Z" fill="#2AA6B4" />
      <Path d="M 54 94 L 140 94 L 138 112 L 55 112 Z" fill={C.gold} />
      <Path d="M 54 94 L 140 94 M 55 112 L 138 112" stroke={INK} strokeWidth={3} />
      <Path d="M 66 80 L 62 150" stroke="#9BE8EE" strokeWidth={5} strokeLinecap="round" />
      <SvgText x={97} y={148} fontSize={24} fontFamily="PermanentMarker" fill={C.white} stroke={INK} strokeWidth={0.5} textAnchor="middle" transform="rotate(-5 97 140)">MINE</SvgText>
      <Path d="M 70 156 Q 96 162 124 154" fill="none" stroke={C.white} strokeWidth={3} strokeLinecap="round" opacity={0.9} />
      {/* rim + coffee */}
      <Ellipse cx={97} cy={70} rx={45} ry={12} fill="#E8FBFD" {...S5} />
      <Ellipse cx={97} cy={71} rx={36} ry={8} fill="#6B3E26" />
      <Path d="M 78 69 Q 90 66 104 68" fill="none" stroke="#9A6A45" strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M 128 154 L 123 161 L 130 165 L 125 172" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </G>
  );
}

// ============================================================ hoodie
function Hoodie() {
  const body = C.pink;
  const dark = '#E05A8C';
  const sleeve = 'M 72 72 C 56 80 44 98 38 124 L 32 154 Q 31 163 40 165 L 54 168 Q 63 169 64 160 L 70 124 Z';
  return (
    <G>
      <Back c="#E0D2FF" />
      <Shadow cy={184} rx={62} />
      {/* hood (behind) */}
      <Ellipse cx={100} cy={52} rx={33} ry={27} fill={dark} {...S5} />
      {/* sleeves */}
      <Path d={sleeve} fill={body} {...S5} />
      <G transform="translate(200 0) scale(-1 1)">
        <Path d={sleeve} fill={body} {...S5} />
      </G>
      {/* torso */}
      <Path d="M 68 66 Q 100 82 132 66 L 138 164 Q 100 172 62 164 Z" fill={body} {...S5} />
      {/* cuffs */}
      <Path d="M 32 150 L 64 156 L 62 168 L 31 162 Z" fill={dark} {...S4} />
      <G transform="translate(200 0) scale(-1 1)">
        <Path d="M 32 150 L 64 156 L 62 168 L 31 162 Z" fill={dark} {...S4} />
      </G>
      {/* hem */}
      <Path d="M 62 152 Q 100 160 138 152 L 138 164 Q 100 172 62 164 Z" fill={dark} {...S4} />
      {/* pocket */}
      <Path d="M 76 112 L 124 112 L 130 148 Q 100 154 70 148 Z" fill="#F0709F" {...S4} />
      {/* hood opening */}
      <Ellipse cx={100} cy={62} rx={22} ry={14} fill="#5C2A55" {...S4} />
      <Path d="M 84 58 Q 100 52 116 58" fill="none" stroke="#7A3F70" strokeWidth={4} strokeLinecap="round" />
      {/* drawstrings */}
      <Path d="M 90 76 Q 86 90 88 104 M 110 76 Q 114 92 111 110" fill="none" stroke={C.white} strokeWidth={3.6} strokeLinecap="round" />
      <Rect x={85.5} y={102} width={5} height={9} rx={2} fill={INK} />
      <Rect x={108.5} y={108} width={5} height={9} rx={2} fill={INK} />
      {/* patch */}
      <Path d="M 74 78 L 70 120" stroke="#FFB6D0" strokeWidth={4} strokeLinecap="round" />
    </G>
  );
}

// ============================================================ tupperware
function Tupperware() {
  return (
    <G>
      <Back c="#C8F0DC" />
      <Shadow cy={178} rx={66} />
      {/* leftovers */}
      <Path d="M 54 150 Q 56 124 80 124 Q 92 112 110 122 Q 138 118 146 148 Z" fill="#F0833A" />
      <Path d="M 66 134 Q 76 130 82 138 M 96 128 Q 106 126 112 134 M 122 130 Q 132 130 136 140" fill="none" stroke="#FFC27A" strokeWidth={4} strokeLinecap="round" />
      <Circle cx={92} cy={141} r={4} fill="#7FD06A" {...S2} />
      <Circle cx={124} cy={146} r={3} fill="#7FD06A" {...S2} />
      {/* tub */}
      <Path d="M 40 96 L 160 96 L 148 164 Q 146 174 136 174 L 64 174 Q 54 174 52 164 Z" fill={C.white} fillOpacity={0.4} {...S5} />
      <Path d="M 50 104 L 58 160" stroke={C.white} strokeWidth={4.5} strokeLinecap="round" opacity={0.9} />
      {/* lid */}
      <Rect x={34} y={74} width={132} height={26} rx={10} fill={C.white} fillOpacity={0.75} {...S5} />
      <Path d="M 48 82 L 100 82" stroke={C.white} strokeWidth={4.5} strokeLinecap="round" />
      <Rect x={26} y={80} width={16} height={26} rx={5} fill="#3CC8D4" {...S4} />
      <Rect x={158} y={80} width={16} height={26} rx={5} fill="#3CC8D4" {...S4} />
      <Rect x={84} y={64} width={32} height={14} rx={6} fill="#3CC8D4" {...S4} />
      {/* masking tape label */}
      <G transform="rotate(-5 100 130)">
        <Path d="M 62 108 L 140 106 L 142 118 L 138 122 L 142 128 L 140 134 L 60 136 L 58 128 L 62 122 L 58 116 Z" fill="#F3E2B3" {...S3} />
        <SvgText x={100} y={130} fontSize={25} fontFamily="PermanentMarker" fill={INK} textAnchor="middle">2023</SvgText>
        <Path d="M 70 134 Q 100 128 132 132" fill="none" stroke={C.red} strokeWidth={2.4} strokeLinecap="round" />
      </G>
      <Sparkle x={168} y={40} s={0.8} />
    </G>
  );
}

// ============================================================ phone
function Phone() {
  return (
    <G>
      <Back c="#D2DCFF" />
      <Shadow cx={96} cy={186} rx={52} />
      <Rect x={42} y={16} width={90} height={164} rx={16} fill={INK} stroke={INK} strokeWidth={4.5} />
      <Rect x={48} y={22} width={78} height={152} rx={11} fill="#F8F9FF" />
      <Rect x={74} y={26} width={26} height={7} rx={3.5} fill={INK} />
      <Rect x={48} y={36} width={78} height={14} fill="#E8EBFA" />
      <Circle cx={60} cy={43} r={4.5} fill={C.pink} {...S2} />
      <Rect x={69} y={40} width={28} height={6} rx={3} fill="#B7BBD6" />
      {/* bubbles */}
      <Rect x={54} y={58} width={46} height={19} rx={9} fill="#E1E3F0" {...S2} />
      <SvgText x={77} y={71} fontSize={10} fontFamily="Bricolage700" fill={INK} textAnchor="middle">u close?</SvgText>
      <Rect x={62} y={84} width={58} height={19} rx={9} fill={C.blue} {...S2} />
      <SvgText x={91} y={97.5} fontSize={10} fontFamily="Bricolage700" fill={C.white} textAnchor="middle">on my way</SvgText>
      <SvgText x={120} y={114} fontSize={8} fontFamily="Bricolage700" fill="#8A8EAE" textAnchor="end">Seen 4:12</SvgText>
      <Rect x={54} y={122} width={34} height={19} rx={9} fill="#E1E3F0" {...S2} />
      <SvgText x={71} y={135} fontSize={10} fontFamily="Bricolage700" fill={INK} textAnchor="middle">...</SvgText>
      <Rect x={54} y={152} width={72} height={14} rx={7} fill="#fff" {...S2} />
      {/* big floating SEEN bubble */}
      <G transform="rotate(-7 154 150)">
        <Path d="M 120 138 L 128 148 L 118 156 Z" fill={C.green} {...S3} />
        <Rect x={118} y={128} width={72} height={40} rx={20} fill={C.green} {...S5} />
        <Path d="M 119 150 L 128 150 L 122 156 Z" fill={C.green} />
        <SvgText x={154} y={155} fontSize={21} fontFamily="AlfaSlabOne" fill={C.white} textAnchor="middle">Seen</SvgText>
        <Path d="M 130 136 Q 140 132 152 134" fill="none" stroke="#9BF0C7" strokeWidth={3.5} strokeLinecap="round" />
      </G>
      <Path d="M 156 42 L 160 52 M 168 36 L 168 48 M 178 44 L 172 52" stroke={INK} strokeWidth={3} strokeLinecap="round" />
    </G>
  );
}

// ============================================================ parking
function Parking() {
  return (
    <G>
      <Back c="#D3EBC6" />
      {/* the spot */}
      <Path d="M 52 124 L 186 124 L 194 184 L 36 184 Z" fill="#4A4263" {...S5} />
      <Path d="M 70 130 L 56 178 M 168 130 L 180 178 M 70 130 L 168 130" fill="none" stroke={C.white} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Ellipse cx={116} cy={160} rx={22} ry={6} fill={INK} fillOpacity={0.3} />
      {/* P sign */}
      <Rect x={39} y={70} width={12} height={78} fill="#B8B5C8" {...S4} />
      <Rect x={26} y={142} width={38} height={9} rx={4} fill="#8F8BA8" {...S4} />
      <Rect x={14} y={14} width={62} height={62} rx={11} fill={C.blue} {...S5} />
      <Rect x={20} y={20} width={50} height={50} rx={7} fill="none" stroke={C.white} strokeWidth={2.6} />
      <Path d="M 33 61 L 33 28 L 48 28 Q 60 28 60 39 Q 60 50 48 50 L 33 50" fill="none" stroke={C.white} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      {/* note on the sign */}
      <G transform="rotate(7 66 88)">
        <Rect x={52} y={78} width={38} height={28} fill="#FFE46B" {...S3} />
        <SvgText x={71} y={96} fontSize={9.5} fontFamily="PermanentMarker" fill={INK} textAnchor="middle">SAVED</SvgText>
        <Rect x={65} y={72} width={12} height={9} fill="#F3E2B3" fillOpacity={0.9} stroke={INK} strokeWidth={1.6} />
      </G>
      {/* traffic cone holding the spot */}
      <G transform="translate(116 150)">
        <Rect x={-19} y={14} width={38} height={9} rx={3} fill="#F46A24" {...S4} />
        <Path d="M -13 14 L -6 -34 Q 0 -40 6 -34 L 13 14 Z" fill="#FF8A3D" {...S5} />
        <Path d="M -9.6 -8 L 9.6 -8 L 11 2 L -11 2 Z" fill={C.white} />
        <Path d="M -6 -26 L -8 8" stroke="#FFC08A" strokeWidth={3.5} strokeLinecap="round" />
      </G>
      <Sparkle x={172} y={50} s={0.8} />
    </G>
  );
}

// ============================================================ seat
function Seat() {
  return (
    <G>
      <Back c="#C9E8FF" />
      <Shadow cy={186} rx={66} />
      {/* window */}
      <Rect x={20} y={22} width={46} height={62} rx={20} fill={C.white} {...S5} />
      <Rect x={27} y={29} width={32} height={48} rx={14} fill="#8FCBF5" />
      <Path d="M 33 62 Q 33 55 40 56 Q 44 50 51 55 Q 57 55 56 63 Z" fill={C.white} />
      {/* tray table from the seat behind, with a nervous cup */}
      <Rect x={148} y={122} width={46} height={9} rx={3} fill="#B8B5C8" {...S4} />
      <G transform="rotate(10 176 122)">
        <Path d="M 166 92 L 186 92 L 183 122 L 169 122 Z" fill={C.white} {...S4} />
        <Path d="M 167.2 102 L 184.8 102 L 184 112 L 168 112 Z" fill={C.red} />
        <Rect x={163} y={87} width={26} height={7} rx={3} fill="#E4DFF0" {...S3} />
      </G>
      <Path d={drop(190, 70, 0.8)} fill="#8A5A3A" {...S2} />
      <Path d="M 168 80 L 164 70 M 178 78 L 180 66" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
      {/* base */}
      <Path d="M 66 160 L 126 160 L 134 184 L 58 184 Z" fill="#8F8BA8" {...S5} />
      {/* reclined back */}
      <G transform="rotate(22 112 152)">
        <Rect x={84} y={56} width={56} height={100} rx={22} fill={C.blue} {...S5} />
        <Path d="M 92 84 L 92 132" stroke="#8FA9FF" strokeWidth={5} strokeLinecap="round" />
        <Rect x={78} y={30} width={68} height={38} rx={16} fill={C.paper} {...S5} />
        <Path d="M 88 40 L 122 40" stroke={C.white} strokeWidth={4.5} strokeLinecap="round" />
        <Path d="M 86 74 Q 112 82 138 74" fill="none" stroke="#3E5FCC" strokeWidth={3} strokeLinecap="round" />
      </G>
      {/* cushion + armrest */}
      <Rect x={40} y={136} width={96} height={32} rx={14} fill={C.blue} {...S5} />
      <Path d="M 52 145 L 98 145" stroke="#8FA9FF" strokeWidth={4.5} strokeLinecap="round" />
      <Rect x={50} y={118} width={46} height={15} rx={7.5} fill="#3E5FCC" {...S4} />
      {/* recline arrow */}
      <Path d="M 80 100 Q 74 50 106 30" fill="none" stroke={C.red} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 9" />
      <Path d="M 100 20 L 118 26 L 106 40 Z" fill={C.red} {...S2} />
    </G>
  );
}

// ============================================================ speaker
function Note({ x, y, color, s = 1, rot = 0 }: { x: number; y: number; color: string; s?: number; rot?: number }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <Path d="M 6 -2 L 6 -30 Q 6 -33 10 -31 L 22 -26 L 22 -18 L 6 -23" fill={color} {...S3} />
      <Ellipse cx={0} cy={0} rx={8} ry={6} fill={color} {...S3} transform="rotate(-20)" />
      <Path d="M 6 -2 L 6 -30" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />
    </G>
  );
}
function Speaker() {
  return (
    <G>
      <Back c="#FFC9C4" />
      <Shadow cy={178} rx={56} />
      {/* aux cable */}
      <Cable d="M 148 118 C 184 118 192 170 150 172 C 118 174 84 164 52 174" color={C.white} w={5} ink={4} />
      <G transform="translate(36 174) rotate(-8)">
        <Rect x={0} y={-6} width={14} height={12} rx={3} fill="#8F8BA8" {...S3} />
        <Rect x={12} y={-3} width={20} height={6} rx={3} fill="#D5D9E8" {...S3} />
        <Path d="M 20 -3 L 20 3 M 25 -3 L 25 3" stroke={INK} strokeWidth={1.8} />
      </G>
      {/* body */}
      <Rect x={50} y={36} width={100} height={124} rx={24} fill="#40375C" {...S5} />
      <Path d="M 58 62 L 58 130" stroke="#6A5E92" strokeWidth={4} strokeLinecap="round" />
      <Circle cx={100} cy={70} r={13} fill="#5E5384" {...S4} />
      <Circle cx={100} cy={70} r={5} fill={C.gold} {...S3} />
      <Circle cx={100} cy={120} r={31} fill="#5E5384" {...S4} />
      <Circle cx={100} cy={120} r={22} fill="#40375C" {...S3} />
      <Circle cx={100} cy={120} r={9} fill={C.gold} {...S4} />
      <Circle cx={96} cy={116} r={2.5} fill="#FFF3A6" />
      <Rect x={146} y={108} width={10} height={20} rx={4} fill="#8F8BA8" {...S3} />
      <Circle cx={134} cy={50} r={3.2} fill={C.green} stroke={INK} strokeWidth={2} />
      {/* notes */}
      <Note x={28} y={78} color={C.pink} s={0.9} rot={-10} />
      <Note x={166} y={62} color={C.teal} s={1} rot={8} />
      <Path d="M 30 112 Q 22 124 30 136 M 170 92 Q 180 104 172 116" fill="none" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
      <Sparkle x={150} y={22} s={0.7} />
    </G>
  );
}

// ============================================================ fish (microwave)
function Fish() {
  return (
    <G>
      <Back c="#E1F5B8" />
      <Shadow cy={186} rx={66} />
      {/* ghostly smell */}
      <Path d="M 56 70 Q 46 58 56 48 Q 66 38 56 28 M 144 70 Q 134 58 144 48 Q 154 38 144 28" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      <Path d="M 56 70 Q 46 58 56 48 Q 66 38 56 28 M 144 70 Q 134 58 144 48 Q 154 38 144 28" fill="none" stroke="#7FD06A" strokeWidth={4} strokeLinecap="round" />
      <Path d="M 78 70 L 78 34 Q 78 12 100 12 Q 122 12 122 34 L 122 70 Q 115 62 108.5 70 Q 100 62 91.5 70 Q 85 62 78 70 Z" fill="#D5F59A" {...S5} />
      <Circle cx={91} cy={34} r={3.6} fill={INK} />
      <Circle cx={109} cy={34} r={3.6} fill={INK} />
      <Ellipse cx={100} cy={48} rx={4} ry={5.5} fill={INK} />
      <Path d="M 84 22 Q 88 18 94 18" fill="none" stroke={C.white} strokeWidth={3.2} strokeLinecap="round" />
      {/* microwave */}
      <Rect x={24} y={76} width={152} height={102} rx={14} fill="#EDE7F6" {...S5} />
      <Path d="M 34 84 L 120 84" stroke={C.white} strokeWidth={4.5} strokeLinecap="round" />
      <Rect x={38} y={90} width={90} height={74} rx={10} fill="#3A3350" {...S4} />
      <Ellipse cx={83} cy={128} rx={36} ry={26} fill="#6A5E3A" fillOpacity={0.55} />
      <Ellipse cx={83} cy={146} rx={34} ry={7} fill={C.white} {...S3} />
      {/* the fish */}
      <G transform="translate(83 128)">
        <Path d="M 20 0 L 36 -13 L 36 13 Z" fill="#3CC8D4" {...S3} />
        <Ellipse cx={0} cy={0} rx={24} ry={14} fill="#3CC8D4" {...S4} />
        <Path d="M -4 -13 Q 4 -22 12 -12 Z" fill="#2AA6B4" {...S3} />
        <Path d="M 2 -12 Q 8 0 2 12 M 10 -10 Q 15 0 10 10" fill="none" stroke="#2AA6B4" strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M -15 -7 l 5 5 m 0 -5 l -5 5" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        <Path d="M -24 2 Q -19 6 -14 3" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      </G>
      {/* panel */}
      <Rect x={136} y={90} width={30} height={74} rx={6} fill="#D4CCE6" {...S4} />
      <Rect x={140} y={95} width={22} height={13} rx={3} fill={INK} />
      <SvgText x={151} y={105.5} fontSize={9} fontFamily="SpecialElite" fill="#5CFF9A" textAnchor="middle">5:00</SvgText>
      {[0, 1, 2].map((r) => [0, 1].map((c) => <Circle key={`${r}${c}`} cx={145 + c * 12} cy={120 + r * 12} r={4} fill={r === 2 && c === 1 ? C.red : '#8E86B5'} {...S2} />))}
      <Rect x={36} y={176} width={22} height={9} rx={3} fill="#8F8BA8" {...S3} />
      <Rect x={142} y={176} width={22} height={9} rx={3} fill="#8F8BA8" {...S3} />
    </G>
  );
}

// ============================================================ remote
function Remote() {
  return (
    <G>
      <Back c="#D8D8F0" />
      <Shadow cx={104} cy={186} rx={44} />
      <G transform="rotate(-18 100 100)">
        <Rect x={70} y={10} width={60} height={180} rx={26} fill="#40375C" {...S5} />
        <Path d="M 77 36 L 77 150" stroke="#6A5E92" strokeWidth={4} strokeLinecap="round" />
        <Rect x={90} y={14} width={20} height={5} rx={2.5} fill="#1B1026" opacity={0.7} />
        <Circle cx={100} cy={40} r={10} fill={C.red} {...S3} />
        <Path d="M 96 36.5 A 5.5 5.5 0 1 0 104 36.5 M 100 33 L 100 40" fill="none" stroke={C.white} strokeWidth={2.2} strokeLinecap="round" />
        <Circle cx={100} cy={78} r={19} fill={C.green} {...S4} />
        <Path d="M 94 68 L 94 88 L 111 78 Z" fill={C.white} {...S3} />
        <Path d="M 88 70 Q 90 66 94 65" fill="none" stroke="#9BF0C7" strokeWidth={3} strokeLinecap="round" />
        <Circle cx={100} cy={123} r={22} fill="#6A5E92" {...S4} />
        <Circle cx={100} cy={123} r={8.5} fill="#40375C" {...S3} />
        <Path d="M 100 106 L 95.5 113 L 104.5 113 Z M 100 140 L 95.5 133 L 104.5 133 Z M 83 123 L 90 118.5 L 90 127.5 Z M 117 123 L 110 118.5 L 110 127.5 Z" fill={C.white} />
        {[0, 1].map((r) => [0, 1, 2].map((c) => <Circle key={`${r}${c}`} cx={84 + c * 16} cy={162 + r * 15} r={5.5} fill="#8E86B5" {...S2} />))}
      </G>
      <Path d="M 154 28 L 162 20 M 164 42 L 176 38 M 146 18 L 148 8" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />
      <Circle cx={36} cy={176} r={2.4} fill="#E8B867" stroke={INK} strokeWidth={1.2} />
      <Circle cx={48} cy={182} r={1.8} fill="#E8B867" stroke={INK} strokeWidth={1.2} />
      <Circle cx={160} cy={180} r={2.2} fill="#E8B867" stroke={INK} strokeWidth={1.2} />
    </G>
  );
}

// ============================================================ receipt
function Receipt() {
  const x0 = 56, x1 = 136;
  const rows: [number, number][] = [[34, 14], [28, 12], [40, 14], [22, 12], [36, 14], [30, 12]];
  return (
    <G>
      <Back c="#FFE3CF" />
      <Shadow cx={98} cy={188} rx={44} />
      <G transform="rotate(5 96 100)">
        <Path
          d={`M ${x0} 16 L ${x1} 16 L ${x1} 180 ${[...Array(11)].map((_, i) => `L ${(x1 - ((x1 - x0) * i) / 10).toFixed(1)} ${180 + (i % 2 ? 0 : 6)}`).join(' ')} L ${x0} 180 Z`}
          fill="#FFFDF6"
          {...S5}
        />
        {/* heading */}
        <Rect x={72} y={26} width={48} height={6} rx={3} fill={INK} />
        <Rect x={82} y={37} width={28} height={3.5} rx={1.7} fill={INK} fillOpacity={0.4} />
        <Path d="M 64 48 L 128 48" stroke={INK} strokeWidth={2} strokeDasharray="3 4" strokeLinecap="round" />
        {rows.map(([w, p], i) => (
          <G key={i}>
            <Rect x={64} y={58 + i * 15} width={w} height={4.5} rx={2.2} fill={INK} fillOpacity={0.75} />
            <Rect x={128 - p} y={58 + i * 15} width={p} height={4.5} rx={2.2} fill={INK} fillOpacity={0.45} />
          </G>
        ))}
        <Path d="M 64 150 L 128 150" stroke={INK} strokeWidth={2} strokeDasharray="3 4" strokeLinecap="round" />
        <Rect x={64} y={156} width={30} height={7} rx={3} fill={INK} />
        <Rect x={104} y={156} width={24} height={7} rx={3} fill={INK} />
        {/* barcode */}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => <Rect key={i} x={68 + i * 4.8} y={168} width={i % 3 === 0 ? 3 : 1.6} height={8} fill={INK} />)}
        {/* red pen: circled item */}
        <Path d="M 60 76 C 58 62 90 58 120 62 C 138 66 136 84 114 86 C 86 90 56 88 58 72 C 60 62 80 62 100 60" fill="none" stroke={C.red} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M 138 78 C 150 74 156 66 160 56" fill="none" stroke={C.red} strokeWidth={3} strokeLinecap="round" />
        <Path d="M 154 62 L 161 54 L 163 64" fill="none" stroke={C.red} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      </G>
      <SvgText x={168} y={124} fontSize={36} fontFamily="PermanentMarker" fill={C.red} textAnchor="middle" transform="rotate(10 168 124)">?!</SvgText>
      <Sparkle x={30} y={36} s={0.7} />
    </G>
  );
}

// ============================================================ generic (magnifying glass)
function Generic() {
  return (
    <G>
      <Back c="#FFF0A8" />
      <Shadow cx={104} cy={184} rx={58} />
      {/* handle */}
      <G transform="rotate(45 100 100)">
        <Rect x={126} y={90} width={62} height={20} rx={9} fill="#9A5E2E" {...S5} />
        <Rect x={118} y={87} width={14} height={26} rx={4} fill={C.gold} {...S4} />
        <Path d="M 140 96 L 180 96" stroke="#C98A56" strokeWidth={4} strokeLinecap="round" />
      </G>
      {/* lens */}
      <Circle cx={88} cy={88} r={54} fill={C.gold} {...S5} />
      <Circle cx={88} cy={88} r={42} fill="#F1FAFF" {...S4} />
      <Path d="M 60 66 Q 68 50 86 46" fill="none" stroke={C.white} strokeWidth={6} strokeLinecap="round" />
      {/* the question */}
      <Path d="M 70 76 Q 70 56 88 56 Q 108 56 108 74 Q 108 84 96 90 Q 90 94 90 102" fill="none" stroke={INK} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M 70 76 Q 70 56 88 56 Q 108 56 108 74 Q 108 84 96 90 Q 90 94 90 102" fill="none" stroke={C.red} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={90} cy={118} r={8} fill={INK} />
      <Circle cx={90} cy={118} r={4.4} fill={C.red} />
      <Sparkle x={160} y={34} s={0.9} />
      <Sparkle x={30} y={150} s={0.7} fill={C.pink} />
    </G>
  );
}

// ============================================================
export function ExhibitShapes({ id }: { id: ExhibitId }) {
  switch (id) {
    case 'fries': return <Fries />;
    case 'charger': return <Charger />;
    case 'shower': return <Shower />;
    case 'pizza': return <Pizza />;
    case 'mug': return <Mug />;
    case 'hoodie': return <Hoodie />;
    case 'tupperware': return <Tupperware />;
    case 'phone': return <Phone />;
    case 'parking': return <Parking />;
    case 'seat': return <Seat />;
    case 'speaker': return <Speaker />;
    case 'fish': return <Fish />;
    case 'remote': return <Remote />;
    case 'receipt': return <Receipt />;
    default: return <Generic />;
  }
}

export const Exhibit = React.memo(function Exhibit({ id, size = 120 }: { id: ExhibitId; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <ExhibitShapes id={id} />
    </Svg>
  );
});
