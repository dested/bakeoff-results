// Tiny Claims — chunky rounded stroke icons. 24-unit grid, 2.6 stroke, round caps and joins.
import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { C } from '@/theme';

export type IconName = 'gavel'|'scales'|'camera'|'pencil'|'quote'|'share'|'back'|'close'|'check'|'cross'|'plus'|'folder'|'clock'|'megaphone'|'eye'|'lock'|'heart'|'shield'|'star'|'trash'|'undo'|'send'|'sound'|'mute'|'dice'|'handshake'|'scroll'|'docket'|'people'|'image'|'chevron'|'bolt'|'food'|'late'|'borrowed'|'texting'|'spoilers'|'home'|'vibes'|'promises';

export const ICON_NAMES: IconName[] = ['gavel','scales','camera','pencil','quote','share','back','close','check','cross','plus','folder','clock','megaphone','eye','lock','heart','shield','star','trash','undo','send','sound','mute','dice','handshake','scroll','docket','people','image','chevron','bolt','food','late','borrowed','texting','spoilers','home','vibes','promises'];

/** d = stroked path, f = solid path, dots = solid circles [cx, cy, r] */
interface Def { d?: string; f?: string; dots?: ReadonlyArray<readonly [number, number, number]> }

const SPEAKER = 'M3.2 9.6H6.6L11.6 5.2V18.8L6.6 14.4H3.2Z';

const DEFS: Record<IconName, Def> = {
  gavel: { d: 'M10.6 3.2L15 7.6L8 14.6L3.6 10.2ZM11.8 11.4L19.8 19.4M3.2 20.8H11.2' },
  scales: { d: 'M12 3.6V20M7.8 20.4H16.2M5.2 6.8H18.8M5.2 7L2.6 13M5.2 7L7.8 13M18.8 7L16.2 13M18.8 7L21.4 13M2.2 13.6H8.2A3 3 0 0 1 2.2 13.6ZM15.8 13.6H21.8A3 3 0 0 1 15.8 13.6Z' },
  camera: { d: 'M5.4 7.2H7.6L9.4 4.4H14.6L16.4 7.2H18.6A2.8 2.8 0 0 1 21.4 10V17A2.8 2.8 0 0 1 18.6 19.8H5.4A2.8 2.8 0 0 1 2.6 17V10A2.8 2.8 0 0 1 5.4 7.2ZM15.5 13.3A3.5 3.5 0 1 1 8.5 13.3A3.5 3.5 0 1 1 15.5 13.3Z' },
  pencil: { d: 'M3.6 20.4L4.8 15.2L15.4 4.6A2.4 2.4 0 0 1 18.8 4.6L19.4 5.2A2.4 2.4 0 0 1 19.4 8.6L8.8 19.2ZM13.4 6.8L17.2 10.6' },
  quote: { d: 'M4.2 14.6C4.2 10.4 6.2 7.8 9.6 6.8M13.8 14.6C13.8 10.4 15.8 7.8 19.2 6.8', dots: [[6.9, 15, 2.9], [16.5, 15, 2.9]] },
  share: { d: 'M12 14.6V3.4M7.6 7.4L12 3L16.4 7.4M8 10.6H5V20.6H19V10.6H16' },
  back: { d: 'M20 12H4.6M11 5L4 12L11 19' },
  close: { d: 'M5.6 5.6L18.4 18.4M18.4 5.6L5.6 18.4' },
  check: { d: 'M3.8 12.6L9.4 18.2L20.2 6.2' },
  cross: { d: 'M6 6L18 18M18 6L6 18' },
  plus: { d: 'M12 4.4V19.6M4.4 12H19.6' },
  folder: { d: 'M2.8 7.2A2.2 2.2 0 0 1 5 5H8.8L11.2 7.6H19A2.2 2.2 0 0 1 21.2 9.8V17.4A2.2 2.2 0 0 1 19 19.6H5A2.2 2.2 0 0 1 2.8 17.4Z' },
  clock: { d: 'M21.2 12A9.2 9.2 0 1 1 2.8 12A9.2 9.2 0 1 1 21.2 12ZM12 6.8V12L15.4 14.2' },
  megaphone: { d: 'M3 9.8H6.8L15.6 5V19L6.8 14.2H3ZM7.4 14.6L8.8 20M19.2 9.2Q21 12 19.2 14.8' },
  eye: { d: 'M2 12C4.8 7 8.6 5.2 12 5.2C15.4 5.2 19.2 7 22 12C19.2 17 15.4 18.8 12 18.8C8.6 18.8 4.8 17 2 12Z', dots: [[12, 12, 3]] },
  lock: { d: 'M6.8 10.4H17.2A2.4 2.4 0 0 1 19.6 12.8V18.4A2.4 2.4 0 0 1 17.2 20.8H6.8A2.4 2.4 0 0 1 4.4 18.4V12.8A2.4 2.4 0 0 1 6.8 10.4ZM7.8 10.4V7.4A4.2 4.2 0 0 1 16.2 7.4V10.4', dots: [[12, 15.6, 1.6]] },
  heart: { d: 'M12 20.2C4.4 14.8 2.4 10.8 3.2 8C4.2 4.6 8.8 3.8 12 7.8C15.2 3.8 19.8 4.6 20.8 8C21.6 10.8 19.6 14.8 12 20.2Z' },
  shield: { d: 'M12 2.8L20 5.6V11.4C20 16.4 16.6 19.8 12 21.4C7.4 19.8 4 16.4 4 11.4V5.6ZM8.6 11.6L11.2 14.2L15.6 9.4' },
  star: { d: 'M12 2.9L14.7 8.8L21.1 9.5L16.3 13.9L17.6 20.3L12 17L6.4 20.3L7.7 13.9L2.9 9.5L9.3 8.8Z' },
  trash: { d: 'M3.8 6.6H20.2M9.2 6.6V4.6A1.2 1.2 0 0 1 10.4 3.4H13.6A1.2 1.2 0 0 1 14.8 4.6V6.6M5.8 6.6L6.8 18.6A2.2 2.2 0 0 0 9 20.6H15A2.2 2.2 0 0 0 17.2 18.6L18.2 6.6M10 10.6V16.4M14 10.6V16.4' },
  undo: { d: 'M8.6 4.4L4 9L8.6 13.6M4.4 9H14.6A5.3 5.3 0 0 1 14.6 19.6H9' },
  send: { d: 'M21 3L3 10.2L10.2 13.8L13.8 21ZM10.2 13.8L21 3' },
  sound: { d: `${SPEAKER}M15.4 9.2Q17.4 12 15.4 14.8M18.4 6Q22.6 12 18.4 18` },
  mute: { d: `${SPEAKER}M16 9.4L21.2 14.6M21.2 9.4L16 14.6` },
  dice: { d: 'M7 3.4H17A3.6 3.6 0 0 1 20.6 7V17A3.6 3.6 0 0 1 17 20.6H7A3.6 3.6 0 0 1 3.4 17V7A3.6 3.6 0 0 1 7 3.4Z', dots: [[8.3, 8.3, 1.5], [15.7, 8.3, 1.5], [12, 12, 1.5], [8.3, 15.7, 1.5], [15.7, 15.7, 1.5]] },
  handshake: { d: 'M2.6 7V16.4M21.4 7V16.4M2.6 8.8H6.2L11.2 6.2Q12.6 5.6 13.8 6.6L16.6 8.8H21.4M2.6 14.8H5.4L9.8 18.8Q12 20.2 14.2 18.8L18.6 14.8H21.4M13.8 6.6L9.8 9.8Q10.8 12.2 13.2 10.8' },
  scroll: { d: 'M6.6 16V6.2A2.2 2.2 0 0 1 8.8 4H17.8A2.2 2.2 0 0 1 20 6.2V8H16.6M16.6 6.2V17.8A2.2 2.2 0 0 1 14.4 20H5.2A2.2 2.2 0 0 1 3 17.8V16H12.2V17.8A2.2 2.2 0 0 0 14.4 20M10 8.6H13.2M10 12.2H13.2' },
  docket: { d: 'M8.6 5H6.8A2.4 2.4 0 0 0 4.4 7.4V18.6A2.4 2.4 0 0 0 6.8 21H17.2A2.4 2.4 0 0 0 19.6 18.6V7.4A2.4 2.4 0 0 0 17.2 5H15.4M9.8 2.8H14.2A1.2 1.2 0 0 1 15.4 4V5.8A1.2 1.2 0 0 1 14.2 7H9.8A1.2 1.2 0 0 1 8.6 5.8V4A1.2 1.2 0 0 1 9.8 2.8ZM8.6 11.6H15.4M8.6 16H13' },
  people: { d: 'M12.4 8A3.5 3.5 0 1 1 5.4 8A3.5 3.5 0 1 1 12.4 8ZM2.4 20V18.6A4.8 4.8 0 0 1 7.2 13.8H10.6A4.8 4.8 0 0 1 15.4 18.6V20M15.8 4.7A3.5 3.5 0 0 1 15.8 11.3M18.4 14.2A4.8 4.8 0 0 1 21.6 18.6V20' },
  image: { d: 'M6 4H18A3 3 0 0 1 21 7V17A3 3 0 0 1 18 20H6A3 3 0 0 1 3 17V7A3 3 0 0 1 6 4ZM3.6 17.4L9 12.4L13 16L16 13.6L20.4 17.4', dots: [[8.6, 9.2, 1.8]] },
  chevron: { d: 'M9 5L16 12L9 19' },
  bolt: { d: 'M13.6 2.8L5 13.4H11.4L10.4 21.2L19 10.6H12.6Z' },
  // crime categories
  food: { d: 'M5.4 10.8Q12 13.8 18.6 10.8L17.2 21H6.8ZM8.4 10.6L7.2 6.6M12 11.2V3.2M15.6 10.6L16.6 5' },
  late: { d: 'M19.6 13.2A7.6 7.6 0 1 1 4.4 13.2A7.6 7.6 0 1 1 19.6 13.2ZM12 9.4V13.2L14.6 14.8M3.6 6.6L6.6 3.8M20.4 6.6L17.4 3.8M6.4 19.4L5 21.2M17.6 19.4L19 21.2' },
  borrowed: { d: 'M9 2.8V7.4M15 2.8V7.4M6 7.4H18V11.4A6 6 0 0 1 6 11.4ZM12 17.4V21.4' },
  texting: { d: 'M5 4.4H19A2.4 2.4 0 0 1 21.4 6.8V14.2A2.4 2.4 0 0 1 19 16.6H11.2L6.6 20.6V16.6H5A2.4 2.4 0 0 1 2.6 14.2V6.8A2.4 2.4 0 0 1 5 4.4Z', dots: [[8, 10.5, 1.4], [12, 10.5, 1.4], [16, 10.5, 1.4]] },
  spoilers: { d: 'M5.4 7.6H18.6A2.6 2.6 0 0 1 21.2 10.2V17.4A2.6 2.6 0 0 1 18.6 20H5.4A2.6 2.6 0 0 1 2.8 17.4V10.2A2.6 2.6 0 0 1 5.4 7.6ZM8 2.8L12 7.2L16 2.8', dots: [[9.2, 12.2, 1.3], [14.8, 12.2, 1.3], [12, 16.2, 1.5]] },
  home: { d: 'M3.2 11.2L12 3.4L20.8 11.2M5.4 9.8V20.6H18.6V9.8M10 20.4V15.2H14V20.4' },
  vibes: { d: 'M9.2 17.8V6.2L19.2 4V15.8', dots: [[6.5, 17.9, 2.8], [16.5, 15.9, 2.8]] },
  promises: { d: 'M2.6 10.2V20M2.6 16.8H10.2A3.8 3.8 0 0 0 14 13V10.4M21.4 4V13.8M21.4 7.2H13.8A3.8 3.8 0 0 0 10 11V13.6' },
};

export const Icon = React.memo(function Icon({ name, size = 24, color = C.ink }: { name: IconName; size?: number; color?: string }) {
  const def = DEFS[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {def.d ? <Path d={def.d} fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /> : null}
      {def.f ? <Path d={def.f} fill={color} /> : null}
      {def.dots ? def.dots.map((p, i) => <Circle key={i} cx={p[0]} cy={p[1]} r={p[2]} fill={color} />) : null}
    </Svg>
  );
});
