// Tiny Claims — bigger illustrated pieces: gavel, sound block, scales, crime stickers, burst, placard.
import React from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import { C } from '@/theme';
import type { CrimeCat } from '@/content/types';

export { LogoMark } from './Logo';

const INK = C.ink;
const WOOD = '#D98A45';
const WOOD_D = '#B4682B';
const WOOD_L = '#F3B777';
const BRASS_D = '#E5A21C';
const BRASS_L = '#FFE59A';
const STEEL = '#CFC9E0';
const STEEL_D = '#A9A1C4';

const ol = (w: number) => ({ stroke: INK, strokeWidth: w, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const });
const noFill = (w: number) => ({ fill: 'none', ...ol(w) });

/** A tube with an ink outline: thick ink stroke under a thinner colour stroke. */
const Tube = ({ d, color, w }: { d: string; color: string; w: number }) => (
  <>
    <Path d={d} fill="none" stroke={INK} strokeWidth={w + 9} strokeLinecap="round" strokeLinejoin="round" />
    <Path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  </>
);

// ---------------------------------------------------------------- Gavel

/** Where the end of the handle (the hand) is, as fractions of the art box. Rotate GavelArt around this point. */
export const GAVEL_PIVOT = { x: 0.17, y: 0.83 };

/** Hero gavel. Handle runs from bottom-left (pivot) up-right; the striking face of the head is the lower-right one. Rotate clockwise to slam. */
export const GavelArt = React.memo(function GavelArt({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {/* local frame: x runs along the handle from the pivot, y runs along the head (positive = striking face) */}
      <G transform="translate(34 166) rotate(-45)">
        {/* handle */}
        <Rect x={8} y={-8.5} width={112} height={17} rx={8} fill={WOOD_L} {...ol(8)} />
        <Rect x={28} y={1} width={78} height={4.5} rx={2} fill={WOOD} />
        {/* grip */}
        <Rect x={-9} y={-12.5} width={38} height={25} rx={11} fill={WOOD_D} {...ol(8)} />
        <Rect x={-1} y={-8} width={18} height={4.5} rx={2.2} fill={WOOD} />
        <Line x1={36} y1={-7} x2={36} y2={7} {...ol(4.5)} />
        {/* head barrel */}
        <Rect x={108} y={-50} width={50} height={100} rx={6} fill={WOOD} {...ol(8)} />
        <Rect x={112} y={-46} width={10} height={92} fill={WOOD_D} />
        <Rect x={144} y={-34} width={7} height={18} rx={3.5} fill={WOOD_L} />
        <Rect x={144} y={16} width={7} height={14} rx={3.5} fill={WOOD_L} />
        {/* end caps */}
        <Rect x={102} y={-58} width={62} height={19} rx={8} fill={WOOD_D} {...ol(8)} />
        <Rect x={146} y={-53.5} width={10} height={5} rx={2.5} fill={WOOD} />
        <Rect x={102} y={39} width={62} height={19} rx={8} fill={WOOD_D} {...ol(8)} />
        <Rect x={146} y={43.5} width={10} height={5} rx={2.5} fill={WOOD} />
        {/* brass band */}
        <Rect x={104} y={-12} width={58} height={24} rx={6} fill={C.yellow} {...ol(8)} />
        <Rect x={108} y={-8} width={9} height={16} fill={BRASS_D} />
        <Rect x={145} y={-6.5} width={7} height={13} rx={3.5} fill={BRASS_L} />
      </G>
    </Svg>
  );
});

/** Centre of the block's top face, as fractions of the art box (where the gavel lands). */
export const SOUND_BLOCK_TOP = { x: 0.5, y: 0.47 };

/** The wooden block the gavel hits. Square box; the block sits in the middle band. */
export const SoundBlock = React.memo(function SoundBlock({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Ellipse cx={106} cy={143} rx={88} ry={30} fill={INK} opacity={0.16} />
      <Path d="M18 94A82 30 0 0 1 182 94V128A82 30 0 0 1 18 128Z" fill={WOOD_D} {...ol(8)} />
      <Path d="M150 119.5V153.5A82 30 0 0 0 178 136V98Z" fill="#9A5622" />
      <Ellipse cx={100} cy={94} rx={82} ry={30} fill={WOOD} {...ol(8)} />
      <Ellipse cx={100} cy={94} rx={56} ry={19} fill={WOOD_L} />
      <Ellipse cx={100} cy={94} rx={56} ry={19} fill="none" stroke={WOOD_D} strokeWidth={4} />
      <Path d="M62 88Q76 80 96 79" fill="none" stroke="#FFD9A8" strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
});

// ---------------------------------------------------------------- Scales

/** Scales of justice. tilt −1..1 tips the beam: −1 = left pan down, 1 = right pan down. */
export const ScalesArt = React.memo(function ScalesArt({ size, tilt = 0 }: { size: number; tilt?: number }) {
  const t = Math.max(-1, Math.min(1, tilt));
  const a = (t * 15 * Math.PI) / 180;
  const px = 100;
  const py = 50;
  const L = 60;
  const dx = L * Math.cos(a);
  const dy = L * Math.sin(a);
  const ends = [
    { x: px - dx, y: py - dy },
    { x: px + dx, y: py + dy },
  ];
  const f = (n: number) => n.toFixed(1);
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {/* base + column */}
      <Ellipse cx={104} cy={184} rx={62} ry={9} fill={INK} opacity={0.16} />
      <Rect x={92.5} y={50} width={15} height={114} fill={C.yellow} {...ol(8)} />
      <Rect x={101} y={56} width={3.5} height={100} fill={BRASS_D} />
      <Path d="M64 172Q64 154 100 154Q136 154 136 172Z" fill={C.yellow} {...ol(8)} />
      <Rect x={50} y={168} width={100} height={16} rx={8} fill={C.yellow} {...ol(8)} />
      <Rect x={112} y={172} width={32} height={8} rx={4} fill={BRASS_D} />
      {/* pans (hang straight down from the beam ends) */}
      {ends.map((e, i) => (
        <G key={i}>
          <Path d={`M${f(e.x - 25)} ${f(e.y + 58)}L${f(e.x)} ${f(e.y)}L${f(e.x + 25)} ${f(e.y + 58)}`} {...noFill(5)} />
          <Path
            d={`M${f(e.x - 30)} ${f(e.y + 58)}H${f(e.x + 30)}Q${f(e.x + 27)} ${f(e.y + 80)} ${f(e.x)} ${f(e.y + 80)}Q${f(e.x - 27)} ${f(e.y + 80)} ${f(e.x - 30)} ${f(e.y + 58)}Z`}
            fill={C.yellow}
            {...ol(8)}
          />
          <Path d={`M${f(e.x + 6)} ${f(e.y + 73)}Q${f(e.x + 19)} ${f(e.y + 72)} ${f(e.x + 22)} ${f(e.y + 64)}`} fill="none" stroke={BRASS_D} strokeWidth={5} strokeLinecap="round" />
        </G>
      ))}
      {/* beam */}
      <Line x1={ends[0].x} y1={ends[0].y} x2={ends[1].x} y2={ends[1].y} stroke={INK} strokeWidth={19} strokeLinecap="round" />
      <Line x1={ends[0].x} y1={ends[0].y} x2={ends[1].x} y2={ends[1].y} stroke={C.yellow} strokeWidth={10} strokeLinecap="round" />
      {/* pivot finial */}
      <Circle cx={px} cy={py - 2} r={13} fill={C.red} {...ol(8)} />
      <Circle cx={px - 4} cy={py - 6} r={3.4} fill="#FFB1A8" />
    </Svg>
  );
});

// ---------------------------------------------------------------- Burst

/** Comic starburst / seal. Sits behind "GUILTY". */
export const Burst = React.memo(function Burst({ size, color, points = 14 }: { size: number; color: string; points?: number }) {
  const n = Math.max(5, Math.round(points));
  const pts = React.useMemo(() => {
    const out: string[] = [];
    const inner = n >= 12 ? 73 : 68;
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? inner : 88;
      const ang = (Math.PI * i) / n - Math.PI / 2;
      out.push(`${(97 + r * Math.cos(ang)).toFixed(1)},${(96 + r * Math.sin(ang)).toFixed(1)}`);
    }
    return out.join(' ');
  }, [n]);
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Polygon points={pts} fill={INK} stroke={INK} strokeWidth={8} strokeLinejoin="round" transform="translate(4 6)" />
      <Polygon points={pts} fill={color} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      <Circle cx={97} cy={96} r={58} fill="none" stroke={C.white} strokeOpacity={0.55} strokeWidth={3.5} strokeDasharray="7 8" strokeLinecap="round" />
    </Svg>
  );
});

// ---------------------------------------------------------------- Placard

/** Mugshot height-chart backdrop. Not square: the viewBox is width × height in px. */
export const Placard = React.memo(function Placard({ width, height }: { width: number; height: number }) {
  const step = Math.max(16, Math.min(30, height / 7));
  const rows: React.ReactNode[] = [];
  let i = 0;
  for (let y = height - 14; y > 14; y -= step / 2, i++) {
    const major = i % 2 === 0;
    if (major) {
      rows.push(<Line key={`l${i}`} x1={3} y1={y} x2={width - 3} y2={y} stroke={INK} strokeOpacity={i % 4 === 0 ? 0.55 : 0.22} strokeWidth={i % 4 === 0 ? 2.5 : 1.5} />);
    }
    const len = major ? 14 : 8;
    rows.push(<Line key={`a${i}`} x1={3} y1={y} x2={3 + len} y2={y} stroke={INK} strokeWidth={major ? 2.5 : 1.5} strokeOpacity={0.7} />);
    rows.push(<Line key={`b${i}`} x1={width - 3 - len} y1={y} x2={width - 3} y2={y} stroke={INK} strokeWidth={major ? 2.5 : 1.5} strokeOpacity={0.7} />);
  }
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Rect x={1.5} y={1.5} width={width - 3} height={height - 3} rx={12} fill={C.paper2} />
      {rows}
      <Rect x={1.5} y={1.5} width={width - 3} height={height - 3} rx={12} fill="none" stroke={INK} strokeWidth={3} />
    </Svg>
  );
});

// ---------------------------------------------------------------- Crime stickers

/** Die-cut sticker: ink keyline, thick white border, hard shadow, slight tilt. `sil` is the smoothed silhouette of the art. */
const Sticker = ({ size, rot, tf, sil, children }: { size: number; rot: number; tf: string; sil: string; children: React.ReactNode }) => (
  <Svg width={size} height={size} viewBox="0 0 200 200">
    <G transform={`rotate(${rot} 100 100) ${tf}`}>
      <Path d={sil} fill={INK} stroke={INK} strokeWidth={30} strokeLinejoin="round" opacity={0.2} transform="translate(4 7)" />
      <Path d={sil} fill={INK} stroke={INK} strokeWidth={30} strokeLinejoin="round" />
      <Path d={sil} fill={C.white} stroke={C.white} strokeWidth={21} strokeLinejoin="round" />
      {children}
    </G>
  </Svg>
);

const FRIES: ReadonlyArray<readonly [number, number, number, boolean]> = [
  // cx, top, rot, missing
  [66, 58, -16, false],
  [134, 60, 16, false],
  [78, 44, -10, false],
  [122, 52, 10, true],
  [89, 48, -4, true],
  [111, 42, 5, false],
  [100, 30, 0, false],
];

const FoodArt = (
  <>
    {FRIES.map(([cx, top, rot, missing], i) =>
      missing ? (
        <Rect key={i} x={cx - 6.5} y={top} width={13} height={114 - top} rx={3.5} fill="none" stroke={INK} strokeOpacity={0.5} strokeWidth={3.5} strokeDasharray="5 6" strokeLinecap="round" transform={`rotate(${rot} ${cx} 114)`} />
      ) : (
        <G key={i} transform={`rotate(${rot} ${cx} 114)`}>
          <Rect x={cx - 6.5} y={top} width={13} height={114 - top} rx={3.5} fill={C.yellow} {...ol(6)} />
          <Rect x={cx + 0.5} y={top + 5} width={3.5} height={90 - top} fill={BRASS_D} />
        </G>
      ),
    )}
    <Path d="M56 94Q100 116 144 94L134 166Q100 176 66 166Z" fill={C.red} />
    <Path d="M124 106Q136 101 143 96L133.5 165Q124 168 116 169Z" fill="#D8362B" />
    <Path d="M56 94Q100 116 144 94L134 166Q100 176 66 166Z" {...noFill(7)} />
    <Circle cx={93} cy={138} r={15} fill={C.yellow} {...ol(5)} />
    <Path d="M86 139Q93 147 100 139" {...noFill(4)} />
    <Circle cx={87.5} cy={133} r={2.3} fill={INK} />
    <Circle cx={98.5} cy={133} r={2.3} fill={INK} />
  </>
);

const Z = (x: number, y: number, s: number, w: number) => (
  <Path d={`M${x} ${y}h${s}l${-s} ${s}h${s}`} fill="none" stroke={C.violet} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
);

const LATE_BODY = 'M48 106A52 52 0 0 1 152 106C152 128 152 146 158 158Q163 172 148 171Q137 168 128 173Q116 181 104 172Q92 166 80 173Q66 181 54 172Q38 172 42 158C48 146 48 128 48 106Z';
const LateArt = (
  <>
    <Line x1={100} y1={60} x2={100} y2={42} {...ol(7)} />
    <Circle cx={100} cy={38} r={8} fill={C.yellow} {...ol(6)} />
    <Circle cx={64} cy={58} r={17} fill={C.yellow} {...ol(7)} />
    <Circle cx={136} cy={58} r={17} fill={C.yellow} {...ol(7)} />
    <Path d={LATE_BODY} fill={C.red} />
    <Path d="M136 150C140 138 140 124 138 104A40 40 0 0 0 126 76Q150 86 149 110C149 130 150 146 155 158Q158 168 148 168Q140 166 136 150Z" fill="#D8362B" />
    <Path d={LATE_BODY} {...noFill(7)} />
    <Circle cx={100} cy={104} r={37} fill={C.paper} {...ol(6)} />
    <Path d="M100 73V79M131 104H125M69 104H75M100 135V129" {...noFill(4)} />
    <Ellipse cx={79} cy={110} rx={6} ry={4} fill={C.pink} opacity={0.8} />
    <Ellipse cx={121} cy={110} rx={6} ry={4} fill={C.pink} opacity={0.8} />
    <Path d="M79 96Q86 103 93 96M107 96Q114 103 121 96" {...noFill(5)} />
    <Path d="M100 113L89 123M100 113L113 121" {...noFill(5)} />
    <Circle cx={100} cy={113} r={4} fill={INK} />
    {Z(148, 34, 13, 6)}
    {Z(164, 19, 8, 5)}
  </>
);

const BorrowedArt = (
  <>
    {/* tails */}
    <Tube d="M100 88C92 104 80 112 72 124" color={C.blue} w={8} />
    <Tube d="M100 88C108 106 122 118 134 136" color={C.blue} w={8} />
    {/* connector */}
    <G transform="rotate(-32 138 148)">
      <Rect x={133.5} y={156} width={9} height={15} rx={2.5} fill={STEEL} {...ol(5)} />
      <Rect x={129} y={134} width={18} height={25} rx={5} fill={C.white} {...ol(6)} />
    </G>
    {/* wall brick */}
    <G transform="rotate(22 66 146)">
      <Rect x={52} y={164} width={8} height={15} rx={2} fill={STEEL} {...ol(5)} />
      <Rect x={72} y={164} width={8} height={15} rx={2} fill={STEEL} {...ol(5)} />
      <Rect x={43} y={122} width={46} height={46} rx={11} fill={C.white} {...ol(7)} />
      <Rect x={76} y={130} width={6} height={30} rx={3} fill="#E6E1F2" />
      <Path d="M68 132L58 146H65L62 158L73 143H66Z" fill={C.yellow} {...ol(3.5)} />
    </G>
    {/* bow loops */}
    <Tube d="M100 88C76 52 38 62 46 88C53 110 84 104 100 88" color={C.blue} w={8} />
    <Tube d="M100 88C124 52 162 62 154 88C147 110 116 104 100 88" color={C.blue} w={8} />
    <Rect x={90} y={78} width={20} height={20} rx={7} fill={C.blue} {...ol(6)} />
    <Path d="M95 84H102" fill="none" stroke="#BDE6FF" strokeWidth={3.5} strokeLinecap="round" />
  </>
);

const TextingArt = (
  <>
    <Rect x={82} y={24} width={78} height={152} rx={15} fill={C.ink2} {...ol(7)} />
    <Rect x={90} y={35} width={62} height={130} rx={8} fill="#F3EEFF" />
    <Rect x={110} y={35} width={22} height={7} rx={3.5} fill={C.ink2} />
    <Rect x={104} y={50} width={42} height={24} rx={10} fill={C.blue} />
    <Path d="M113 59H137M113 66H128" fill="none" stroke={C.white} strokeWidth={3.5} strokeLinecap="round" />
    <Rect x={118} y={79} width={28} height={17} rx={8.5} fill={C.blue} />
    <Path d="M126 87.5H138" fill="none" stroke={C.white} strokeWidth={3.5} strokeLinecap="round" />
    <Path d="M112 104H130M135 104L137.5 106.5L142 101" fill="none" stroke={C.muted} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M61 114H93A21 21 0 0 1 93 156H76L56 172L59 155.9A21 21 0 0 1 61 114Z" fill={C.white} {...ol(7)} />
    <Circle cx={62} cy={136} r={5.5} fill={INK} />
    <Circle cx={77} cy={131} r={5.5} fill={INK} />
    <Circle cx={92} cy={136} r={5.5} fill={INK} />
  </>
);

const SpoilersArt = (
  <>
    <Path d="M100 58L76 26M100 58L126 22" {...noFill(7)} />
    <Circle cx={76} cy={26} r={7} fill={C.yellow} {...ol(5)} />
    <Circle cx={126} cy={22} r={7} fill={C.yellow} {...ol(5)} />
    <Path d="M56 156L50 171M144 156L150 171" {...noFill(9)} />
    <Rect x={30} y={54} width={140} height={104} rx={20} fill={C.violet} />
    <Path d="M34 138H166V140A16 16 0 0 1 150 154H50A16 16 0 0 1 34 140Z" fill="#6447E0" />
    <Rect x={30} y={54} width={140} height={104} rx={20} {...noFill(7)} />
    <Rect x={42} y={66} width={92} height={80} rx={15} fill="#C9EEFF" {...ol(6)} />
    <Path d="M51 86L60 75" fill="none" stroke={C.white} strokeWidth={5} strokeLinecap="round" />
    <Path d="M60 81L73 77M103 77L116 81" {...noFill(4.5)} />
    <Circle cx={70} cy={98} r={11} fill={C.white} {...ol(4.5)} />
    <Circle cx={106} cy={98} r={11} fill={C.white} {...ol(4.5)} />
    <Circle cx={70} cy={99} r={4} fill={INK} />
    <Circle cx={106} cy={99} r={4} fill={INK} />
    <Ellipse cx={88} cy={127} rx={8} ry={10} fill={INK} />
    <Ellipse cx={88} cy={132} rx={4.5} ry={3.5} fill={C.red} />
    <Circle cx={152} cy={84} r={8} fill={C.yellow} {...ol(5)} />
    <Circle cx={152} cy={108} r={8} fill={C.yellow} {...ol(5)} />
    <Path d="M145 127H159M145 137H159" {...noFill(4)} />
  </>
);

const MUG = 'M84 108H150V152A14 14 0 0 1 136 166H98A14 14 0 0 1 84 152Z';
const HomeArt = (
  <>
    <Ellipse cx={116} cy={168} rx={54} ry={9} fill={C.blue} {...ol(6)} />
    {/* tap */}
    <Path d="M76 20V36" {...noFill(7)} />
    <Rect x={60} y={12} width={32} height={13} rx={6.5} fill={C.red} {...ol(6)} />
    <Tube d="M40 166V72Q40 36 76 36H92Q112 36 112 56V60" color={STEEL} w={16} />
    <Path d="M46 150V74Q46 44 76 43" fill="none" stroke={STEEL_D} strokeWidth={4} strokeLinecap="round" />
    <Rect x={99} y={58} width={26} height={11} rx={5} fill={STEEL} {...ol(6)} />
    <Path d="M112 78C119 88 119 96 112 96C105 96 105 88 112 78Z" fill={C.blue} {...ol(5)} />
    {/* stink */}
    <Path d="M137 98q-6 -7 0 -14q6 -7 0 -14M155 100q-6 -7 0 -14q6 -7 0 -14" fill="none" stroke={C.green} strokeWidth={5.5} strokeLinecap="round" />
    {/* mug */}
    <Path d="M150 120H160A13 13 0 0 1 160 146H150" {...noFill(17)} />
    <Path d="M150 120H160A13 13 0 0 1 160 146H150" fill="none" stroke={C.yellow} strokeWidth={6} strokeLinecap="round" />
    <Path d={MUG} fill={C.yellow} />
    <Rect x={138} y={112} width={8} height={50} fill={BRASS_D} />
    <Path d="M84 108H150V117Q145 118 143 127Q141 134 137 127Q135 117 126 117Q118 117 116 126Q114 139 108 126Q106 117 97 117Q91 117 89 123Q87 126 84 121Z" fill="#7A4A2B" />
    <Path d={MUG} {...noFill(7)} />
    <Path d="M97 141Q103 135 109 141M119 141Q125 135 131 141" {...noFill(4)} />
    <Path d="M106 153Q114 147 122 153" {...noFill(4)} />
  </>
);

const VibesArt = (
  <>
    {/* aux cable + jack */}
    <Tube d="M128 150C160 150 172 130 158 114C146 100 150 88 162 84" color={C.green} w={6} />
    <Rect x={158.5} y={38} width={7} height={22} rx={3} fill={STEEL} {...ol(4.5)} />
    <Rect x={153} y={56} width={18} height={30} rx={6} fill={C.ink2} {...ol(5)} />
    <Path d="M159 46.5H165" {...noFill(3)} />
    {/* speaker */}
    <Rect x={46} y={30} width={84} height={140} rx={14} fill={C.orange} />
    <Rect x={116} y={34} width={11} height={132} fill="#E87E1F" />
    <Rect x={46} y={30} width={84} height={140} rx={14} {...noFill(7)} />
    <Circle cx={86} cy={62} r={14} fill={C.ink2} {...ol(6)} />
    <Circle cx={86} cy={62} r={4.5} fill={C.yellow} />
    <Circle cx={86} cy={120} r={30} fill={C.ink2} {...ol(6)} />
    <Circle cx={86} cy={120} r={19} fill="none" stroke="#5A4A8A" strokeWidth={4} />
    <Circle cx={86} cy={120} r={9} fill={C.yellow} {...ol(4)} />
    <Path d="M66 106Q70 98 78 95" fill="none" stroke="#8C7CC4" strokeWidth={4} strokeLinecap="round" />
    {/* note */}
    <Path d="M28 62V34L40 30" {...noFill(5.5)} />
    <Ellipse cx={22.5} cy={62} rx={7.5} ry={6} fill={C.pink} {...ol(5)} />
  </>
);

const SK1 = '#F7CFA0';
const SK1_D = '#E5B07C';
const SK2 = '#A9714B';
const SK2_D = '#8D5936';
const PromisesArt = (
  <>
    <Path d="M100 80C87 71 88 58 95 58C98 58 100 61 100 63C100 61 102 58 105 58C112 58 113 71 100 80Z" fill={C.red} {...ol(5)} />
    {/* sleeves */}
    <Rect x={10} y={84} width={28} height={50} rx={8} fill={C.pink} {...ol(7)} />
    <Rect x={162} y={84} width={28} height={50} rx={8} fill={C.blue} {...ol(7)} />
    {/* pinkies, hooked: one curls down, the other curls up */}
    <Path d="M136 112H108C94 112 91 124 92 138" fill="none" stroke={INK} strokeWidth={27} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M136 112H108C94 112 91 124 92 138" fill="none" stroke={SK2} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M64 130H93C107 130 110 118 109 104" fill="none" stroke={INK} strokeWidth={27} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M64 130H93C107 130 110 118 109 104" fill="none" stroke={SK1} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
    {/* fists, thumbs up */}
    <Rect x={26} y={78} width={54} height={66} rx={21} fill={SK1} {...ol(7)} />
    <Path d="M63 96H76M62 111H76" fill="none" stroke={SK1_D} strokeWidth={4.5} strokeLinecap="round" />
    <Ellipse cx={57} cy={80} rx={17} ry={10} fill={SK1} {...ol(6)} transform="rotate(-14 57 80)" />
    <Rect x={120} y={78} width={54} height={66} rx={21} fill={SK2} {...ol(7)} />
    <Path d="M124 128H138M124 96H137" fill="none" stroke={SK2_D} strokeWidth={4.5} strokeLinecap="round" />
    <Ellipse cx={143} cy={80} rx={17} ry={10} fill={SK2} {...ol(6)} transform="rotate(14 143 80)" />
  </>
);

const STICKERS: Record<CrimeCat, { rot: number; tf: string; sil: string; art: React.ReactNode }> = {
  food: { rot: -6, tf: 'translate(0 2)', sil: 'M56 94L42 64Q42 42 62 34Q100 18 138 34Q158 42 158 64L144 94L134 166Q100 176 66 166Z', art: FoodArt },
  late: { rot: 5, tf: 'translate(0 8) scale(0.95)', sil: 'M42 158C48 146 46 128 46 106Q44 78 50 66Q44 44 64 40Q100 28 136 40L146 28L158 14H176V34L164 52L152 66Q156 80 154 106C152 128 152 146 158 158Q164 174 148 172H54Q36 174 42 158Z', art: LateArt },
  borrowed: { rot: -4, tf: 'translate(0 -12)', sil: 'M100 64C80 40 30 46 34 88C36 104 46 112 58 114L38 132L34 160L46 178L64 184L86 176L98 136L104 122L118 146L124 172L146 176L160 150L146 116C164 112 168 100 166 88C170 46 120 40 100 64Z', art: BorrowedArt },
  texting: { rot: 6, tf: 'translate(-8 0)', sil: 'M97 24H145A15 15 0 0 1 160 39V161A15 15 0 0 1 145 176H97A15 15 0 0 1 82 161V156H76L56 172L59 156A21 21 0 0 1 61 114H82V39A15 15 0 0 1 97 24Z', art: TextingArt },
  spoilers: { rot: -5, tf: 'translate(6 10) scale(0.94)', sil: 'M50 54H72L68 30Q74 14 84 24L100 44L118 20Q128 8 134 22L130 54H150A20 20 0 0 1 170 74V138A20 20 0 0 1 152 158L154 172H46L48 158A20 20 0 0 1 30 138V74A20 20 0 0 1 50 54Z', art: SpoilersArt },
  home: { rot: 4, tf: 'translate(9 11) scale(0.9)', sil: 'M30 170V72Q30 36 58 28L60 12H92V28Q124 32 124 58L126 66H160L166 108L174 132L164 150L172 168L160 178H70Z', art: HomeArt },
  vibes: { rot: -5, tf: 'translate(10 8) scale(0.92)', sil: 'M16 64V34L40 26L46 30H130L152 56L158 36H166L172 60V86L166 110Q182 146 132 160L130 170H46V72Q16 80 16 64Z', art: VibesArt },
  promises: { rot: 5, tf: 'translate(12 6) scale(0.88)', sil: 'M10 84H30Q36 66 58 66L72 70Q88 66 90 56Q100 48 110 56Q112 66 128 70L142 66Q164 66 170 84H190V134H172Q166 146 142 146H104Q100 152 90 150L58 146Q34 146 28 134H10Z', art: PromisesArt },
};

/** Die-cut sticker illustration for a crime category. */
export const CrimeSticker = React.memo(function CrimeSticker({ cat, size }: { cat: CrimeCat; size: number }) {
  const s = STICKERS[cat] ?? STICKERS.food;
  return (
    <Sticker size={size} rot={s.rot} tf={s.tf} sil={s.sil}>
      {s.art}
    </Sticker>
  );
});
