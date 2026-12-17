// Chunky 24x24 icon set: stroke 2.4, round caps + joins. `fill` (optional) fills the main closed shape(s).
import React from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';

export type IconName =
  | 'gavel' | 'scales' | 'folder' | 'plus' | 'camera' | 'pencil' | 'note' | 'dice' | 'check' | 'cross' | 'share'
  | 'gear' | 'bell' | 'chat' | 'hourglass' | 'siren' | 'stamp' | 'trophy' | 'snack' | 'wig' | 'star' | 'heart'
  | 'lock' | 'arrow-left' | 'arrow-right' | 'chevron-right' | 'image' | 'eraser' | 'undo' | 'trash' | 'book'
  | 'mic' | 'fire' | 'flag' | 'clock';

// A drawing element: stroke path, fillable path (`f`), or a solid dot (`o`: cx, cy, r).
type El = { d: string; f?: true } | { o: [number, number, number] };
const p = (d: string): El => ({ d });
const pf = (d: string): El => ({ d, f: true });
const dot = (cx: number, cy: number, r = 1.3): El => ({ o: [cx, cy, r] });

// 8-tooth gear outline, computed once.
function gearPath(): string {
  const pol = (r: number, a: number) => {
    const t = ((a - 90) * Math.PI) / 180;
    return `${(12 + r * Math.cos(t)).toFixed(2)} ${(12 + r * Math.sin(t)).toFixed(2)}`;
  };
  const ro = 9.5;
  const ri = 6.9;
  let d = '';
  for (let k = 0; k < 8; k++) {
    const a = k * 45;
    d += `${k === 0 ? 'M' : 'L'}${pol(ri, a - 14)} L${pol(ro, a - 9)} L${pol(ro, a + 9)} L${pol(ri, a + 14)} `;
    d += `A${ri} ${ri} 0 0 1 ${pol(ri, a + 45 - 14)} `;
  }
  return d + 'Z';
}

const ICONS: Record<IconName, El[]> = {
  gavel: [
    pf('M16.2 7.4 L11.6 2.8 L3.8 10.6 L8.4 15.2 Z'),
    p('M12.4 11.2 L20 18.8'),
    p('M3.5 21.3 H11.5'),
  ],
  scales: [
    p('M12 4 V19.5'),
    p('M8 20.5 H16'),
    p('M4.5 7 H19.5'),
    p('M4.5 7 L2.6 13.5 M4.5 7 L6.4 13.5'),
    p('M19.5 7 L17.6 13.5 M19.5 7 L21.4 13.5'),
    pf('M2.2 13.5 H6.8 a2.3 2.3 0 0 1 -4.6 0 Z'),
    pf('M17.2 13.5 H21.8 a2.3 2.3 0 0 1 -4.6 0 Z'),
  ],
  folder: [pf('M3.5 7.5 a2 2 0 0 1 2-2 H9.5 l2.2 2.5 H18.5 a2 2 0 0 1 2 2 V17 a2 2 0 0 1 -2 2 H5.5 a2 2 0 0 1 -2-2 Z')],
  plus: [p('M12 5 V19 M5 12 H19')],
  camera: [
    pf('M4 8 H7 l1.5 -2.5 h7 L17 8 H20 a1 1 0 0 1 1 1 V18 a1 1 0 0 1 -1 1 H4 a1 1 0 0 1 -1-1 V9 a1 1 0 0 1 1-1 Z'),
    p('M12 11 a3.2 3.2 0 1 0 0.01 0'),
  ],
  pencil: [
    pf('M14.5 5.5 L18.5 9.5 L8.5 19.5 L3.8 20.2 L4.5 15.5 Z'),
    p('M12.3 7.7 L16.3 11.7'),
    p('M16 4 a1.9 1.9 0 0 1 2.7 0 l1.3 1.3 a1.9 1.9 0 0 1 0 2.7 l-1.5 1.5'),
  ],
  note: [
    pf('M5 5 a1 1 0 0 1 1-1 h12 a1 1 0 0 1 1 1 V14 l-6.5 7 H6 a1 1 0 0 1 -1-1 Z'),
    p('M19 14 h-5 a1 1 0 0 0 -1 1 v6'),
    p('M8.5 8.5 H15.5 M8.5 12 H12.5'),
  ],
  dice: [
    pf('M6.5 4 H17.5 a2.5 2.5 0 0 1 2.5 2.5 V17.5 a2.5 2.5 0 0 1 -2.5 2.5 H6.5 a2.5 2.5 0 0 1 -2.5-2.5 V6.5 A2.5 2.5 0 0 1 6.5 4 Z'),
    dot(8.6, 8.6), dot(15.4, 8.6), dot(12, 12), dot(8.6, 15.4), dot(15.4, 15.4),
  ],
  check: [p('M4.5 12.5 L9.7 17.7 L19.5 7')],
  cross: [p('M6 6 L18 18 M18 6 L6 18')],
  share: [
    p('M12 15 V3.8 M7.7 8 L12 3.8 L16.3 8'),
    p('M6.5 11.5 H6 a1.5 1.5 0 0 0 -1.5 1.5 V18.5 a1.5 1.5 0 0 0 1.5 1.5 H18 a1.5 1.5 0 0 0 1.5-1.5 V13 a1.5 1.5 0 0 0 -1.5-1.5 H17.5'),
  ],
  gear: [pf(gearPath()), p('M12 9.3 a2.7 2.7 0 1 0 0.01 0')],
  bell: [
    pf('M6 17 V11 a6 6 0 0 1 12 0 V17 l1.8 2 H4.2 Z'),
    p('M10 21.6 a2 2 0 0 0 4 0'),
    p('M12 3.2 V5'),
  ],
  chat: [
    pf('M5 4.5 H19 a2 2 0 0 1 2 2 V14.5 a2 2 0 0 1 -2 2 H12.5 L8 20.5 V16.5 H5 a2 2 0 0 1 -2-2 V6.5 a2 2 0 0 1 2-2 Z'),
    p('M8 9 H16 M8 12.2 H13'),
  ],
  hourglass: [
    pf('M7 3.5 H17 V6.5 C17 9.2 14 10.6 12 12 C10 10.6 7 9.2 7 6.5 Z'),
    pf('M7 20.5 H17 V17.5 C17 14.8 14 13.4 12 12 C10 13.4 7 14.8 7 17.5 Z'),
    p('M5.2 3.5 H18.8 M5.2 20.5 H18.8'),
  ],
  siren: [
    pf('M6.5 17.5 V12.5 a5.5 5.5 0 0 1 11 0 V17.5 Z'),
    pf('M4 17.5 H20 V20.5 H4 Z'),
    p('M12 2.8 V4.5 M3.8 6 L5.3 7.5 M20.2 6 L18.7 7.5'),
    p('M9.7 12.5 a2.4 2.4 0 0 1 2.4 -2.4'),
  ],
  stamp: [
    pf('M12 3.2 a2.6 2.6 0 0 1 2.6 2.6 c0 2.2 -1.4 3.2 -1.4 5 H10.8 c0 -1.8 -1.4 -2.8 -1.4 -5 A2.6 2.6 0 0 1 12 3.2 Z'),
    pf('M5.5 12.5 H18.5 a2 2 0 0 1 2 2 V17 H3.5 V14.5 a2 2 0 0 1 2-2 Z'),
    p('M4 20.8 H20'),
  ],
  trophy: [
    pf('M7 3.8 H17 V9.5 a5 5 0 0 1 -10 0 Z'),
    p('M7 5.8 H4.2 V7.2 a3.2 3.2 0 0 0 3.2 3.2 M17 5.8 H19.8 V7.2 a3.2 3.2 0 0 1 -3.2 3.2'),
    p('M12 14.5 V17.2'),
    pf('M8 17.2 H16 V20.5 H8 Z'),
  ],
  snack: [
    pf('M6 11 H18 L16.6 21 H7.4 Z'),
    p('M8.6 10.5 L8 4.5 M12 10.5 V3.5 M15.4 10.5 L16 4.5'),
    p('M5 11 H19'),
  ],
  wig: [
    pf('M12 3 C7.2 3 4.6 6.4 4.6 10 A2.5 2.5 0 0 0 4.6 14.7 A2.5 2.5 0 0 0 5.4 19.4 L9 19.6 C8.8 16.2 9 13 9.6 10.6 C10.8 9 13.2 9 14.4 10.6 C15 13 15.2 16.2 15 19.6 L18.6 19.4 A2.5 2.5 0 0 0 19.4 14.7 A2.5 2.5 0 0 0 19.4 10 C19.4 6.4 16.8 3 12 3 Z'),
  ],
  star: [pf('M12 3.2 L14.6 8.7 L20.6 9.5 L16.2 13.7 L17.3 19.7 L12 16.8 L6.7 19.7 L7.8 13.7 L3.4 9.5 L9.4 8.7 Z')],
  heart: [pf('M12 20 C5.5 15.4 3.2 12 3.2 8.8 A4.6 4.6 0 0 1 12 6.8 A4.6 4.6 0 0 1 20.8 8.8 C20.8 12 18.5 15.4 12 20 Z')],
  lock: [
    pf('M6 10.5 H18 a1.5 1.5 0 0 1 1.5 1.5 V18.5 a2 2 0 0 1 -2 2 H6.5 a2 2 0 0 1 -2-2 V12 A1.5 1.5 0 0 1 6 10.5 Z'),
    p('M8 10.5 V7.5 a4 4 0 0 1 8 0 V10.5'),
    dot(12, 15, 1.4),
    p('M12 15.5 V17.5'),
  ],
  'arrow-left': [p('M20 12 H4.5 M10.5 5.8 L4.3 12 L10.5 18.2')],
  'arrow-right': [p('M4 12 H19.5 M13.5 5.8 L19.7 12 L13.5 18.2')],
  'chevron-right': [p('M9 4.5 L16.5 12 L9 19.5')],
  image: [
    pf('M5.5 4 H18.5 a2.5 2.5 0 0 1 2.5 2.5 V17.5 a2.5 2.5 0 0 1 -2.5 2.5 H5.5 a2.5 2.5 0 0 1 -2.5-2.5 V6.5 A2.5 2.5 0 0 1 5.5 4 Z'),
    dot(8.5, 9, 1.7),
    p('M3.8 17.5 L9.2 12.3 L13 16 L15.5 13.8 L20.2 18'),
  ],
  eraser: [
    pf('M13.5 4.5 L20 11 L12.2 18.8 H8 L4 14.8 Z'),
    p('M8.8 9.2 L15.4 15.8'),
    p('M12.5 20.2 H21'),
  ],
  undo: [p('M8.2 4.5 L4 9 L8.2 13.5'), p('M4.5 9 H14.5 a5 5 0 0 1 0 10 H8')],
  trash: [
    pf('M6 6.5 L7 19 a2 2 0 0 0 2 1.8 H15 a2 2 0 0 0 2-1.8 L18 6.5 Z'),
    p('M3.8 6.5 H20.2'),
    p('M9.5 6 V4.6 a1 1 0 0 1 1-1 h3 a1 1 0 0 1 1 1 V6'),
    p('M10 10.5 V16.5 M14 10.5 V16.5'),
  ],
  book: [
    pf('M12 6.5 C10 4.7 6.5 4.4 3.5 5.5 V18.5 C6.5 17.4 10 17.7 12 19.5 C14 17.7 17.5 17.4 20.5 18.5 V5.5 C17.5 4.4 14 4.7 12 6.5 Z'),
    p('M12 6.7 V19.3'),
  ],
  mic: [
    pf('M12 3 a3.5 3.5 0 0 1 3.5 3.5 V11 a3.5 3.5 0 0 1 -7 0 V6.5 A3.5 3.5 0 0 1 12 3 Z'),
    p('M5.5 11 a6.5 6.5 0 0 0 13 0'),
    p('M12 17.5 V21 M8.5 21 H15.5'),
  ],
  fire: [
    pf('M12 21 C7.6 21 5 18.2 5 14.4 C5 11.2 7.2 9.8 8.3 6.2 C10.3 7.1 11.4 8.4 11.6 10 C13.4 8.7 14.2 6 13.6 3.2 C17.2 5.6 19 9.6 19 14 C19 18.2 16.4 21 12 21 Z'),
    p('M12 20.6 C10.2 20.6 9 19.3 9 17.7 C9 15.8 10.8 14.8 12 12.8 C13.4 14.4 15 15.8 15 17.7 C15 19.3 13.8 20.6 12 20.6 Z'),
  ],
  flag: [
    p('M5 21 V3.5'),
    pf('M5 4.8 C8.8 2.6 12.6 6.6 19 4.4 V13.2 C12.6 15.4 8.8 11.4 5 13.6'),
  ],
  clock: [
    pf('M12 3 a9 9 0 1 0 0.01 0 Z'),
    p('M12 7 V12 L15.6 14.2'),
  ],
};

export const ICON_NAMES = Object.keys(ICONS) as IconName[];

export const Icon = React.memo(function Icon({
  name, size = 24, color = '#fff', fill,
}: { name: IconName; size?: number; color?: string; fill?: string }) {
  const els = ICONS[name] ?? ICONS.star;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
        {els.map((e, i) =>
          'o' in e ? (
            <Circle key={i} cx={e.o[0]} cy={e.o[1]} r={e.o[2]} fill={color} stroke="none" />
          ) : (
            <Path key={i} d={e.d} fill={e.f && fill ? fill : 'none'} />
          ),
        )}
      </G>
    </Svg>
  );
});
