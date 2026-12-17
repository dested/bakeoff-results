// Simple UI glyphs, 24-unit grid, round-capped ink strokes to match the art.
import React, { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

export type IconGlyph =
  | 'docket'
  | 'gavel'
  | 'record'
  | 'back'
  | 'close'
  | 'camera'
  | 'pencil'
  | 'quote'
  | 'share'
  | 'sound'
  | 'mute'
  | 'undo'
  | 'trash'
  | 'check'
  | 'scale'
  | 'shield'
  | 'flame'
  | 'clock'
  | 'plus'
  | 'sparkle'
  | 'download'
  | 'photo'
  | 'chevron';

/** stroke: outlined paths; fill: solid paths in the same colour */
const GLYPHS: Record<IconGlyph, { stroke: string; fill?: string }> = {
  docket: {
    stroke:
      'M7 5H17A2 2 0 0 1 19 7V19.5A2 2 0 0 1 17 21.5H7A2 2 0 0 1 5 19.5V7A2 2 0 0 1 7 5ZM9.5 3H14.5V6.5H9.5ZM8.5 11H15.5M8.5 14.5H15.5M8.5 18H12.5',
  },
  gavel: {
    stroke: 'M13.2 2.7L20.3 9.8L16.8 13.3L9.7 6.2ZM13.2 9.8L4.5 18.5M3 21.2H13.5',
  },
  record: {
    stroke: 'M3 7A2 2 0 0 1 5 5H9.5L11.5 7.5H19A2 2 0 0 1 21 9.5V18A2 2 0 0 1 19 20H5A2 2 0 0 1 3 18ZM3 11H21M8 15.5H13',
  },
  back: { stroke: 'M20 12H5M11 5.5L4.5 12L11 18.5' },
  close: { stroke: 'M6 6L18 18M18 6L6 18' },
  camera: {
    stroke:
      'M4 8.5A2 2 0 0 1 6 6.5H8L9.5 4.5H14.5L16 6.5H18A2 2 0 0 1 20 8.5V17.5A2 2 0 0 1 18 19.5H6A2 2 0 0 1 4 17.5ZM15.5 13A3.5 3.5 0 1 1 8.5 13A3.5 3.5 0 1 1 15.5 13Z',
  },
  pencil: {
    stroke: 'M4 20L5 15.5L15.3 5.2A2.1 2.1 0 0 1 18.3 5.2L18.8 5.7A2.1 2.1 0 0 1 18.8 8.7L8.5 19ZM13.5 7L17 10.5M4 20L8.5 19',
  },
  quote: {
    stroke: 'M9.5 11C9.5 15 7.5 17.6 5 18.6M20 11C20 15 18 17.6 15.5 18.6',
    fill: 'M9.6 10.8A2.8 2.8 0 1 1 4 10.8A2.8 2.8 0 1 1 9.6 10.8ZM20.1 10.8A2.8 2.8 0 1 1 14.5 10.8A2.8 2.8 0 1 1 20.1 10.8Z',
  },
  share: {
    stroke:
      'M12 3.5V14.5M8 7.5L12 3.5L16 7.5M8.5 10.5H6.5A1.5 1.5 0 0 0 5 12V19A1.5 1.5 0 0 0 6.5 20.5H17.5A1.5 1.5 0 0 0 19 19V12A1.5 1.5 0 0 0 17.5 10.5H15.5',
  },
  sound: { stroke: 'M3.5 9.5H7L11.5 5.5V18.5L7 14.5H3.5ZM15 9A4 4 0 0 1 15 15M17.8 6.4A7.6 7.6 0 0 1 17.8 17.6' },
  mute: { stroke: 'M3.5 9.5H7L11.5 5.5V18.5L7 14.5H3.5ZM15.5 9.5L20.5 14.5M20.5 9.5L15.5 14.5' },
  undo: { stroke: 'M9 4.5L4.5 9L9 13.5M4.5 9H14.5A5.5 5.5 0 0 1 14.5 20H10' },
  trash: {
    stroke:
      'M4.5 6.5H19.5M9.5 6.5V4.5A1 1 0 0 1 10.5 3.5H13.5A1 1 0 0 1 14.5 4.5V6.5M6.5 6.5L7.5 19A1.8 1.8 0 0 0 9.3 20.5H14.7A1.8 1.8 0 0 0 16.5 19L17.5 6.5M10 10.5V16.5M14 10.5V16.5',
  },
  check: { stroke: 'M4.5 12.5L9.5 17.5L19.5 6.5' },
  scale: {
    stroke:
      'M12 4.5V20M8 20.5H16M4.5 7H19.5M5.5 7L2.8 13.5M5.5 7L8.2 13.5M18.5 7L15.8 13.5M18.5 7L21.2 13.5M2.5 13.5H8.5A3 3 0 0 1 2.5 13.5ZM15.5 13.5H21.5A3 3 0 0 1 15.5 13.5Z',
    fill: 'M13.4 3.6A1.4 1.4 0 1 1 10.6 3.6A1.4 1.4 0 1 1 13.4 3.6Z',
  },
  shield: { stroke: 'M12 3L19.5 6V11.5C19.5 16 16.5 19.5 12 21C7.5 19.5 4.5 16 4.5 11.5V6ZM8.8 12L11.2 14.4L15.4 10' },
  flame: {
    stroke:
      'M12 21C8 21 5.5 18.3 5.5 14.8C5.5 10.5 9 9 9.5 4C12.5 6.2 13.6 8.8 13.1 11C14.5 10.4 15.3 9.2 15.5 7.8C17.6 9.8 18.5 12.4 18.5 14.8C18.5 18.3 16 21 12 21ZM12 21C10.3 21 9.3 19.8 9.3 18.3C9.3 16.3 11 15.5 11.5 13.5C13.5 15 14.7 16.5 14.7 18.3C14.7 19.8 13.7 21 12 21Z',
  },
  clock: { stroke: 'M20.5 12.5A8.5 8.5 0 1 1 3.5 12.5A8.5 8.5 0 1 1 20.5 12.5ZM12 7.5V12.5L15.2 14.6' },
  plus: { stroke: 'M12 5V19M5 12H19' },
  sparkle: {
    stroke:
      'M11 3C11.6 7.8 13.2 9.4 18 10C13.2 10.6 11.6 12.2 11 17C10.4 12.2 8.8 10.6 4 10C8.8 9.4 10.4 7.8 11 3ZM18 15.5C18.3 17.4 18.6 17.7 20.5 18C18.6 18.3 18.3 18.6 18 20.5C17.7 18.6 17.4 18.3 15.5 18C17.4 17.7 17.7 17.4 18 15.5Z',
  },
  download: { stroke: 'M12 3.5V14.5M7.5 10L12 14.5L16.5 10M4.5 16.5V18.5A2 2 0 0 0 6.5 20.5H17.5A2 2 0 0 0 19.5 18.5V16.5' },
  photo: {
    stroke:
      'M5.5 4.5H18.5A2 2 0 0 1 20.5 6.5V17.5A2 2 0 0 1 18.5 19.5H5.5A2 2 0 0 1 3.5 17.5V6.5A2 2 0 0 1 5.5 4.5ZM3.8 16.2L9 11L13.5 15.5L16 13L20.2 17.2',
    fill: 'M17.4 8.6A1.7 1.7 0 1 1 14 8.6A1.7 1.7 0 1 1 17.4 8.6Z',
  },
  chevron: { stroke: 'M9 5L16 12L9 19' },
};

function IconImpl({
  name,
  size,
  color = '#1B1511',
  strokeWidth = 2.2,
}: {
  name: IconGlyph;
  size: number;
  color?: string;
  strokeWidth?: number;
}): React.JSX.Element {
  const g = GLYPHS[name] ?? GLYPHS.plus;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {g.fill ? <Path d={g.fill} fill={color} /> : null}
      <Path d={g.stroke} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** UI glyph (24 grid). Stroke icons in ink by default. */
export const Icon = memo(IconImpl);
