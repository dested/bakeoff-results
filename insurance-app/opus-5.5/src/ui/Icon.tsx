import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home' | 'claims' | 'check' | 'x' | 'back' | 'next' | 'down' | 'camera' | 'phone' | 'card' | 'bill'
  | 'cover' | 'alert' | 'info' | 'signalOff' | 'signal' | 'up' | 'clock' | 'pin' | 'car' | 'house'
  | 'boat' | 'paw' | 'drop' | 'tree' | 'fire' | 'lock' | 'person' | 'people' | 'message' | 'plus'
  | 'minus' | 'sun' | 'moon' | 'text' | 'glass' | 'help' | 'image' | 'edit' | 'calendar' | 'hurt'
  | 'arrow' | 'refresh' | 'dollar' | 'send' | 'settings' | 'hourglass' | 'phoneSaved' | 'wrench' | 'search';

const P: Record<IconName, string[]> = {
  home: ['M3.5 10.5 12 3.5l8.5 7V20a.5.5 0 0 1-.5.5h-5v-6h-6v6H4a.5.5 0 0 1-.5-.5z'],
  claims: ['M8.5 4.5h7v3h-7z', 'M8 5.5H5.5v15h13v-15H16', 'M9 12h6M9 16h4'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  x: ['M6 6l12 12M18 6 6 18'],
  back: ['M15 5l-7 7 7 7'],
  next: ['M9 5l7 7-7 7'],
  down: ['M5 9l7 7 7-7'],
  camera: ['M3.5 8.5h3.5l2-3h6l2 3h3.5v11h-17z'],
  phone: ['M5.5 3.5h3.5l2 5-2.5 1.6a11 11 0 0 0 5.4 5.4l1.6-2.5 5 2v3.5a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3.5 5.5a2 2 0 0 1 2-2z'],
  card: ['M3.5 5.5h17v13h-17z', 'M7 10.5h5M7 14.5h7'],
  bill: ['M6 3.5h12v17l-3-2-3 2-3-2-3 2z', 'M9 8.5h6M9 12.5h6'],
  cover: ['M12 3.5a8.5 8.5 0 0 1 8.5 8.5h-17A8.5 8.5 0 0 1 12 3.5z', 'M12 12v6a2 2 0 0 0 4 0'],
  alert: ['M12 3.5 2.5 20h19z', 'M12 9.5v5', 'M12 17.2v.3'],
  info: ['M12 11v6', 'M12 7.3v.4'],
  signalOff: ['M4 20v-3M9 20v-6M14 20v-9M19 20V6', 'M3 4l18 17'],
  signal: ['M4 20v-3M9 20v-6M14 20v-9M19 20V6'],
  up: ['M12 19V5M5.5 11.5 12 5l6.5 6.5'],
  clock: ['M12 7v5l3.5 2'],
  pin: ['M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z'],
  car: ['M4.5 16v-4l2-5.5h11l2 5.5v4', 'M3 16h18v3H3z', 'M4.5 12h15', 'M6.5 19v1.5M17.5 19v1.5'],
  house: ['M4 11 12 4l8 7v9.5H4z', 'M10 20.5v-5.5h4v5.5'],
  boat: ['M3 15.5h18l-2.5 5h-13z', 'M12 3v12.5', 'M12 4.5l6.5 9H12'],
  paw: [
    'M9.2 11.2c0-1.6 1.2-2.7 2.8-2.7s2.8 1.1 2.8 2.7l-.9 6.6c-.2 1.3-1 2.2-1.9 2.2s-1.7-.9-1.9-2.2z',
    'M9.3 11.6 6 10.4M14.7 11.6l3.3-1.2',
    'M10.3 8.7 8.4 5.2 6.6 3.6M8.4 5.2l-2.3.4M8.9 6.3l.8-2.4',
    'M13.7 8.7l1.9-3.5 1.8-1.6M15.6 5.2l2.3.4M15.1 6.3l-.8-2.4',
  ],
  drop: ['M12 3.5s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z'],
  tree: ['M12 3 6.5 10.5h3L5 17h14l-4.5-6.5h3z', 'M12 17v4'],
  fire: ['M12 3s5.5 4 5.5 9.5a5.5 5.5 0 0 1-11 0c0-2.3 1.2-3.8 2.2-4.8 0 2 1 3.3 2.3 3.3C11 8 12 5 12 3z'],
  lock: ['M5.5 10.5h13v10h-13z', 'M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3'],
  person: ['M4.5 20.5c0-4 3.4-6 7.5-6s7.5 2 7.5 6'],
  people: ['M2.5 19.5c0-3.4 2.8-5 6-5s6 1.6 6 5', 'M15.5 14.6c3.2.1 6 1.7 6 4.9'],
  message: ['M4 4.5h16v11.5H9.5L4 20.5z'],
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  sun: ['M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4'],
  moon: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'],
  text: ['M3.5 18.5 8.5 6l5 12.5M5.3 14h6.4', 'M14.5 18.5l3.2-7.5 3.3 7.5M15.4 16.3h4.6'],
  glass: ['M3.5 8c5.5-3 11.5-3 17 0l-2 9.5c-4.4-1.5-8.6-1.5-13 0z', 'M9 9.5l-1.5 3M14 9l-2 4.5'],
  help: ['M9.5 9.2a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1.9-1.1 1.7v.5', 'M12 17v.4'],
  image: ['M3.5 5.5h17v13h-17z', 'M3.5 16l5-5 4 4 2.5-2.5 5.5 5'],
  edit: ['M4 20h4L19.5 8.5l-4-4L4 16z', 'M13.5 6.5l4 4'],
  calendar: ['M4 6h16v14.5H4z', 'M4 10.5h16M8.5 3.5v4M15.5 3.5v4'],
  hurt: ['M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z'],
  arrow: ['M4.5 12h15M13.5 6l6 6-6 6'],
  refresh: ['M20 11.5A8 8 0 1 0 17.7 17', 'M20.5 5v6.5H14'],
  dollar: ['M12 3v18', 'M16.5 7.5C16 6 14.3 5 12 5c-2.8 0-4.5 1.3-4.5 3.3 0 4.6 9 2.4 9 7.2 0 2-1.8 3.5-4.5 3.5-2.5 0-4.3-1.2-4.8-3'],
  send: ['M4 12l16-8-6 17-3-7z', 'M11 14l9-10'],
  settings: ['M4 7h10M18 7h2M4 17h4M12 17h8', 'M14 5v4M8 15v4'],
  hourglass: ['M6.5 3.5h11M6.5 20.5h11', 'M7.5 3.5c0 5 9 6 9 8.5s-9 3.5-9 8.5', 'M16.5 3.5c0 5-9 6-9 8.5s9 3.5 9 8.5'],
  phoneSaved: ['M7 2.5h10v19H7z', 'M10.5 18.5h3', 'M9.5 10.5l2 2 3.5-3.5'],
  wrench: ['M14.5 4.5a4.5 4.5 0 0 0 5 6l-9 9a2 2 0 0 1-3-3l9-9a4.5 4.5 0 0 0-2-3z'],
  search: ['M15.5 15.5 20.5 20.5'],
};

export function Icon({ name, size = 24, color = '#000', stroke = 2 }: { name: IconName; size?: number; color?: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} style={{ flexShrink: 0 }} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" {...({ 'aria-hidden': true } as any)}>
      {name === 'camera' && <Circle cx={12} cy={13.5} r={3.5} stroke={color} strokeWidth={stroke} />}
      {name === 'info' && <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={stroke} />}
      {name === 'help' && <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={stroke} />}
      {name === 'clock' && <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={stroke} />}
      {name === 'pin' && <Circle cx={12} cy={9.5} r={2.5} stroke={color} strokeWidth={stroke} />}
      {name === 'person' && <Circle cx={12} cy={8} r={4} stroke={color} strokeWidth={stroke} />}
      {name === 'people' && <Circle cx={8.5} cy={8} r={3.5} stroke={color} strokeWidth={stroke} />}
      {name === 'people' && <Circle cx={16} cy={8.5} r={3} stroke={color} strokeWidth={stroke} />}
      {name === 'sun' && <Circle cx={12} cy={12} r={4} stroke={color} strokeWidth={stroke} />}
      {name === 'search' && <Circle cx={10.5} cy={10.5} r={6} stroke={color} strokeWidth={stroke} />}
      {name === 'card' && <Circle cx={16.5} cy={11} r={1.8} stroke={color} strokeWidth={stroke} />}
      {name === 'image' && <Circle cx={9} cy={9.5} r={1.5} stroke={color} strokeWidth={stroke} />}
      {P[name].map((d, i) => (
        <Path key={i} d={d} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

/** Harbor & Pine's mark: a pine on the shoreline and its reflection in the lake. */
export function Mark({ size = 40, tree = '#F4EFE4', water = '#8FB9A8', bg }: { size?: number; tree?: string; water?: string; bg?: string }) {
  return (
    <Svg width={size} height={size} style={{ flexShrink: 0 }} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" {...({ 'aria-hidden': true } as any)}>
      {bg ? <Rect x={0} y={0} width={48} height={48} rx={12} fill={bg} /> : null}
      <Path d="M24 5 L15.5 17 H19.5 L12.5 26 H35.5 L28.5 17 H32.5 Z" fill={tree} />
      <Rect x={22.4} y={26} width={3.2} height={3} fill={tree} />
      <Rect x={8} y={29.4} width={32} height={1.8} rx={0.9} fill={tree} />
      <Path d="M13.5 33 H34.5 L33 35 H15 Z" fill={water} />
      <Path d="M16.5 37 H31.5 L30 39 H18 Z" fill={water} opacity={0.8} />
      <Path d="M19.5 41 H28.5 L27 43 H21 Z" fill={water} opacity={0.6} />
    </Svg>
  );
}
