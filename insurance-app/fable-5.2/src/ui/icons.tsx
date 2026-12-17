/**
 * Harbor & Pine icon set.
 *
 * Stroke-only line icons on a 24 x 24 grid, round caps and joins, drawn to be
 * recognised at 28-32 px by someone who is not looking for long.
 *
 * The geometry lives in ICON_DATA as plain data so the same drawings can be
 * rendered by react-native-svg here and by a plain Node script (contact sheet,
 * PNG generation) without a second copy.
 *
 * Each icon is a list of primitives:
 *   'M3 12h18'              a stroked path (SVG path data)
 *   { c:   [cx, cy, r] }    a stroked circle
 *   { r:   [x, y, w, h, rx] } a stroked rounded rectangle
 *   { dot: [cx, cy, r] }    a small solid dot
 */
import * as React from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconPrim =
  | string
  | { readonly c: readonly [number, number, number] }
  | { readonly r: readonly [number, number, number, number, number] }
  | { readonly dot: readonly [number, number, number] };

// Two sizes of one cloud, so storm / hail / cloud-up / cloud-check read as a family.
// Each starts from the bottom-left of the cloud and ends at the x of its bottom-right;
// the caller supplies the starting point and the baseline y.
const CLOUD_LOW = 'a4.5 4.5 0 0 1-.29-8.99 5.5 5.5 0 0 1 10.77 1A4 4 0 0 1 17.2';
const CLOUD_SMALL = 'a4 4 0 0 1-.1-8 5 5 0 0 1 9.77.8A3.6 3.6 0 0 1 16.8';

export const ICON_DATA = {
  // ── What happened ─────────────────────────────────────────────────────────
  car: [
    'M4.95 16.5h-1.2a1.5 1.5 0 0 1-1.5-1.5v-2.6a2 2 0 0 1 1.6-2l2.9-.6 2-3.2a2.3 2.3 0 0 1 2-1.1h3.3a2.3 2.3 0 0 1 1.8.9l2.6 3.4 1.8.5a2 2 0 0 1 1.5 1.9V15a1.5 1.5 0 0 1-1.5 1.5h-1.7',
    'M9.55 16.5h4.4',
    'M6.75 9.8h11.7',
    { c: [7.25, 16.5, 2.3] },
    { c: [16.25, 16.5, 2.3] },
  ],
  home: [
    'M3 11.2 12 3.8l9 7.4',
    'M5.5 9.5V19A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V9.5',
    'M10 20.5V15a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5.5',
  ],
  boat: [
    'M12 3v13.5',
    'M12 4l6.5 9.5H12',
    'M12 7.5l-4.8 6H12',
    'M3 16.5h18l-1.9 3.1a2 2 0 0 1-1.7.9H6.6a2 2 0 0 1-1.7-.9z',
  ],
  deer: [
    'M8.6 13c0-1.8 1.5-3 3.4-3s3.4 1.2 3.4 3c0 2-.6 3.6-1.2 5.4-.4 1.4-1 2.6-2.2 2.6s-1.8-1.2-2.2-2.6c-.6-1.8-1.2-3.4-1.2-5.4z',
    'M8.7 12.2C7 10.6 5.3 10.2 3.6 10.6c.4 2 1.9 3.4 4.9 3.6',
    'M15.3 12.2c1.7-1.6 3.4-2 5.1-1.6-.4 2-1.9 3.4-4.9 3.6',
    'M10.2 10.2 8 7V2.8',
    'M8 7 4.8 5.6V3.2',
    'M13.8 10.2 16 7V2.8',
    'M16 7l3.2-1.4V3.2',
    { dot: [12, 18.6, 1.1] },
  ],
  crash: [
    // two cars meeting nose to nose
    'M2 9.5h2.2a1.5 1.5 0 0 1 1.3.7l1.9 3.1 2.1.5a1.7 1.7 0 0 1 1.3 1.65v2.3a1 1 0 0 1-1 1h-.6',
    'M4.3 18.75H2',
    { c: [6.6, 18.75, 2.3] },
    'M22 9.5h-2.2a1.5 1.5 0 0 0-1.3.7l-1.9 3.1-2.1.5a1.7 1.7 0 0 0-1.3 1.65v2.3a1 1 0 0 0 1 1h.6',
    'M19.7 18.75H22',
    { c: [17.4, 18.75, 2.3] },
    'M12 3v4.5',
    'M8.2 3.8l1.6 3',
    'M15.8 3.8l-1.6 3',
  ],
  glass: [
    'M6.6 5.5h10.8a2 2 0 0 1 1.9 1.4l2.4 8.5a2 2 0 0 1-1.9 2.6H4.2a2 2 0 0 1-1.9-2.6l2.4-8.5a2 2 0 0 1 1.9-1.4z',
    'M11.5 5.5l1.5 4-2.5 2.5 3 2.5-1 3.5',
    'M10.5 12 7 11',
  ],
  theft: [
    { r: [4.5, 11, 15, 10, 2.5] },
    'M8 11V7.5A4 4 0 0 1 15.7 6',
    'M12.5 11l-1.7 3.2 2.7 1.5-1.5 3.3',
  ],
  storm: [
    `M7.8 14.6h-.5${CLOUD_SMALL} 14.6`,
    'M12.8 10.5l-3 5.2H14l-3 5.3',
  ],
  tree: [
    'M12 2 7.8 7.5H10L6 12.8h3L4.5 18.5h15L15 12.8h3l-4-5.3h2.2z',
    'M12 18.5v3',
  ],
  water: [
    'M12 3c3.7 4.3 6.2 7.5 6.2 10.8a6.2 6.2 0 0 1-12.4 0C5.8 10.5 8.3 7.3 12 3z',
    'M9.3 14.3a2.8 2.8 0 0 0 2.2 2.6',
  ],
  fire: [
    'M12 2.5c.6 3.2 2.4 4.8 4 6.6 1.5 1.7 2.5 3.4 2.5 5.6a6.5 6.5 0 0 1-13 0c0-1.9.7-3.5 1.9-4.9.3 1.4 1 2.3 2.1 2.7C9 9.2 9.8 5.3 12 2.5z',
    'M12 21.2c1.5 0 2.6-1.2 2.6-2.7 0-1.3-.9-2.3-2.6-3.9-1.7 1.6-2.6 2.6-2.6 3.9 0 1.5 1.1 2.7 2.6 2.7z',
  ],
  hail: [
    `M7.3 14.6${CLOUD_SMALL} 14.6z`,
    { dot: [7.5, 18.2, 1.15] },
    { dot: [12, 18.2, 1.15] },
    { dot: [16.5, 18.2, 1.15] },
    { dot: [9.75, 21.2, 1.15] },
    { dot: [14.25, 21.2, 1.15] },
  ],
  wrench: [
    'M20.77 5.92A5.2 5.2 0 0 1 14.12 12.85L7.09 19.89a2.1 2.1 0 0 1-2.97-2.97L11.15 9.88A5.2 5.2 0 0 1 18.08 3.23L15.08 6.23l2.69 2.69z',
  ],
  question: [
    { c: [12, 12, 9.5] },
    'M9.3 9.4a2.8 2.8 0 0 1 5.4.9c0 1.9-2.7 2.3-2.7 4.2',
    { dot: [12, 17.3, 1.2] },
  ],

  // ── Everyday actions ──────────────────────────────────────────────────────
  camera: [
    'M3 8.5a2 2 0 0 1 2-2h2.2l1.4-2.1a1 1 0 0 1 .8-.4h5.2a1 1 0 0 1 .8.4l1.4 2.1H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    { c: [12, 13, 3.5] },
  ],
  image: [
    { r: [3, 4, 18, 16, 2.5] },
    { c: [8.5, 9.2, 1.7] },
    'M21 15.5l-4.2-4.2a1.5 1.5 0 0 0-2.1 0L6 20',
  ],
  pin: [
    'M12 21c-4-4.2-6.5-7.4-6.5-11a6.5 6.5 0 0 1 13 0c0 3.6-2.5 6.8-6.5 11z',
    { c: [12, 10, 2.4] },
  ],
  clock: [{ c: [12, 12, 9.5] }, 'M12 6.8V12l3.4 2.1'],
  phone: [
    'M5.2 3.5h2.9a1.6 1.6 0 0 1 1.5 1.1l1 3a1.6 1.6 0 0 1-.5 1.7L8.6 10.6a13 13 0 0 0 4.8 4.8l1.3-1.5a1.6 1.6 0 0 1 1.7-.5l3 1a1.6 1.6 0 0 1 1.1 1.5v2.9a1.7 1.7 0 0 1-1.8 1.7C10.4 20 4 13.6 3.5 5.3a1.7 1.7 0 0 1 1.7-1.8z',
  ],
  chat: [
    'M4 5.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-6.5L7 20.5v-4H6a2 2 0 0 1-2-2z',
    { dot: [8.5, 10, 1.1] },
    { dot: [12, 10, 1.1] },
    { dot: [15.5, 10, 1.1] },
  ],
  send: ['M21 3 10.2 13.8', 'M21 3l-6.4 18-4.4-7.2L3 9.4z'],
  check: ['M4.5 12.5l5 5L19.5 7'],
  'check-circle': [{ c: [12, 12, 9.5] }, 'M7.8 12.3l3 3 5.4-6'],
  alert: [
    'M10.3 4.5 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0z',
    'M12 9.5v4.5',
    { dot: [12, 17.3, 1.2] },
  ],
  info: [{ c: [12, 12, 9.5] }, 'M12 11v5.5', { dot: [12, 7.6, 1.2] }],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  'chevron-right': ['M8.5 5l7 7-7 7'],
  'chevron-left': ['M15.5 5l-7 7 7 7'],
  'chevron-down': ['M5 9l7 7 7-7'],
  'chevron-up': ['M5 15l7-7 7 7'],
  'arrow-right': ['M4 12h16', 'M13.5 5.5 20 12l-6.5 6.5'],
  'arrow-left': ['M20 12H4', 'M10.5 5.5 4 12l6.5 6.5'],

  // ── Policy, money, people ─────────────────────────────────────────────────
  card: [
    { r: [2.5, 5, 19, 14, 2.5] },
    'M6.5 9.5h5',
    { dot: [17, 9.5, 1.2] },
    'M6.5 14.5h11',
  ],
  dollar: [
    { c: [12, 12, 9.5] },
    'M15 9.3c-.4-1.1-1.5-1.8-3-1.8-1.7 0-3 .9-3 2.2 0 3 6 1.5 6 4.6 0 1.3-1.3 2.2-3 2.2-1.6 0-2.7-.7-3.1-1.8',
    'M12 5.8v1.7',
    'M12 16.5v1.7',
  ],
  bank: ['M3.5 9.5 12 4l8.5 5.5z', 'M7 12.5v5', 'M12 12.5v5', 'M17 12.5v5', 'M3.5 20.5h17'],
  wallet: [
    { r: [3, 6.5, 18, 13.5, 2.5] },
    'M6.5 6.5l8.6-2.8a1.5 1.5 0 0 1 2 1.4v1.4',
    'M21 11h-3.5a2.25 2.25 0 0 0 0 4.5H21',
  ],
  calendar: [
    { r: [3.5, 5, 17, 16, 2.5] },
    'M3.5 10h17',
    'M8 3v4',
    'M16 3v4',
    { dot: [8, 14, 1.1] },
    { dot: [12, 14, 1.1] },
    { dot: [16, 14, 1.1] },
    { dot: [8, 17.5, 1.1] },
    { dot: [12, 17.5, 1.1] },
  ],
  document: [
    'M14 3H7.5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V7.5z',
    'M14 3v4.5h4.5',
    'M9 12.5h6',
    'M9 16.5h6',
  ],
  person: [{ c: [12, 8, 4] }, 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
  people: [
    { c: [9, 8.5, 3.5] },
    'M2.5 20a6.5 6.5 0 0 1 13 0',
    'M15.5 5.2a3.5 3.5 0 0 1 0 6.6',
    'M18 14.2a6.5 6.5 0 0 1 3.5 5.8',
  ],
  police: [
    // peaked officer's cap, front on
    'M12 2.8 3.8 6.8c-.9.4-1.2 1.5-.6 2.3l2.3 3.4h13l2.3-3.4c.6-.8.3-1.9-.6-2.3z',
    'M5.5 12.5V16h13v-3.5',
    'M5.5 16c-1.2.8-2 1.8-2 2.8 0 .5.3.9.8 1.1 2.3.7 4.9 1.1 7.7 1.1s5.4-.4 7.7-1.1c.5-.2.8-.6.8-1.1 0-1-.8-2-2-2.8',
    { dot: [12, 8, 1.5] },
  ],
  medical: [{ c: [12, 12, 9.5] }, 'M10 6.5h4V10h3.5v4H14v3.5h-4V14H6.5v-4H10z'],
  tow: [
    // tow truck: cab, boom and hook
    'M13 17.75v-8.5a1 1 0 0 1 1-1h2.6a2 2 0 0 1 1.7.9l2.4 3.6a2 2 0 0 1 .3 1.1v2.9a1 1 0 0 1-1 1h-.3',
    'M15.3 17.75H9.2',
    'M4.8 17.75H3',
    'M13 13.75 4 4.25',
    'M4 4.25v4.5a1.5 1.5 0 0 0 3 0v-.5',
    { c: [7, 17.75, 2.2] },
    { c: [17.5, 17.75, 2.2] },
  ],
  anchor: [
    { c: [12, 4.8, 2.1] },
    'M12 6.9V21',
    'M8.5 10.5h7',
    'M4 13.5c0 4.1 3.6 7.5 8 7.5s8-3.4 8-7.5',
  ],

  // ── Status and device ─────────────────────────────────────────────────────
  'signal-off': [
    'M4.5 20v-2.5',
    'M9.5 20v-6',
    'M14.5 20v-2.5',
    'M19.5 15.5V5',
    'M4 3.5l16.5 16.5',
  ],
  signal: ['M4.5 20v-2.5', 'M9.5 20v-6', 'M14.5 20V10', 'M19.5 20V5'],
  'cloud-up': [
    `M8 16.5H7${CLOUD_LOW} 16.5H16`,
    'M12 20.5V12',
    'M9 14.5l3-3 3 3',
  ],
  'cloud-check': [`M7 18.5${CLOUD_LOW} 18.5z`, 'M8.5 13.2l2.4 2.4 4.6-5'],
  hourglass: [
    'M5 3h14',
    'M5 21h14',
    'M7 3v3.2c0 1.2.5 2.3 1.4 3.1L12 12l3.6-2.7c.9-.8 1.4-1.9 1.4-3.1V3',
    'M7 21v-3.2c0-1.2.5-2.3 1.4-3.1L12 12l3.6 2.7c.9.8 1.4 1.9 1.4 3.1V21',
  ],
  'phone-device': [{ r: [6.5, 2.5, 11, 19, 2.5] }, 'M10.5 18h3'],
  sun: [
    { c: [12, 12, 4] },
    'M12 2.5v2',
    'M12 19.5v2',
    'M2.5 12h2',
    'M19.5 12h2',
    'M5.3 5.3l1.4 1.4',
    'M17.3 17.3l1.4 1.4',
    'M18.7 5.3l-1.4 1.4',
    'M6.7 17.3l-1.4 1.4',
  ],
  moon: ['M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a8 8 0 0 0 10.7 10.7z'],
  'text-size': ['M3 19 8 5l5 14', 'M4.8 14.5h6.4', { c: [17.6, 15.6, 2.9] }, 'M20.5 12.5V19'],
  settings: [
    'M4 6h8',
    'M18 6h2',
    { c: [15, 6, 2] },
    'M4 12h2',
    'M12 12h8',
    { c: [9, 12, 2] },
    'M4 18h9',
    'M19 18h1',
    { c: [16, 18, 2] },
  ],
  eye: ['M2.5 12s3.4-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.4 6.5-9.5 6.5S2.5 12 2.5 12z', { c: [12, 12, 3] }],
  flashlight: [
    'M7 7h10v2l-2 3.2v7.3a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 9 19.5v-7.3L7 9z',
    'M12 14.5v2',
    'M12 2v2',
    'M6.2 2.8l1.2 1.7',
    'M17.8 2.8l-1.2 1.7',
  ],
  trash: [
    'M4 6.5h16',
    'M9.5 6.5v-2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2',
    'M6 6.5l.8 12.6a2 2 0 0 0 2 1.9h6.4a2 2 0 0 0 2-1.9L18 6.5',
    'M10 11v5.5',
    'M14 11v5.5',
  ],
  pencil: [
    'M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z',
    'M14.5 6l3.5 3.5',
  ],
  refresh: ['M20 12a8 8 0 1 1-2.34-5.66L20 8', 'M20 3.5V8h-4.5'],
  lock: [{ r: [4.5, 10.5, 15, 10.5, 2.5] }, 'M8 10.5v-3a4 4 0 0 1 8 0v3', { dot: [12, 15.7, 1.4] }],
  heart: [
    'M12 20C7 16.1 3.5 12.8 3.5 8.9A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.5 2.7c0 3.9-3.5 7.2-8.5 11.1z',
  ],
  lifebuoy: [
    { c: [12, 12, 9.5] },
    { c: [12, 12, 4] },
    'M5.3 5.3l3.9 3.9',
    'M14.8 14.8l3.9 3.9',
    'M18.7 5.3l-3.9 3.9',
    'M9.2 14.8l-3.9 3.9',
  ],
} as const satisfies Record<string, readonly IconPrim[]>;

export type IconName = keyof typeof ICON_DATA;

export const ICON_NAMES = Object.keys(ICON_DATA) as IconName[];

export type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
};

// Icons are decorative: the control that holds one carries the label.
const HIDDEN_FROM_ASSISTIVE_TECH =
  Platform.OS === 'web'
    ? ({ 'aria-hidden': true } as const)
    : ({
        accessible: false,
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      } as const);

export function Icon({
  name,
  size = 24,
  color = '#17211B',
  strokeWidth = 2,
}: IconProps): React.JSX.Element {
  const prims: readonly IconPrim[] = ICON_DATA[name] ?? ICON_DATA.question;
  const line = {
    fill: 'none',
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...HIDDEN_FROM_ASSISTIVE_TECH}>
      {prims.map((p, i) => {
        if (typeof p === 'string') return <Path key={i} d={p} {...line} />;
        if ('c' in p) return <Circle key={i} cx={p.c[0]} cy={p.c[1]} r={p.c[2]} {...line} />;
        if ('r' in p) {
          return (
            <Rect key={i} x={p.r[0]} y={p.r[1]} width={p.r[2]} height={p.r[3]} rx={p.r[4]} {...line} />
          );
        }
        return <Circle key={i} cx={p.dot[0]} cy={p.dot[1]} r={p.dot[2]} fill={color} />;
      })}
    </Svg>
  );
}
