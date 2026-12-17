// Full-bleed decorative backgrounds. Each is ONE <Pattern> tile, so they are cheap and static.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { C } from '@/theme';

// outline-only motifs in a 24x24 box (same family as icons.tsx)
const GAVEL = 'M16.2 7.4 L11.6 2.8 L3.8 10.6 L8.4 15.2 Z M12.4 11.2 L20 18.8 M3.5 21.3 H11.5';
const SCALES =
  'M12 4 V19.5 M8 20.5 H16 M4.5 7 H19.5 M4.5 7 L2.6 13.5 M4.5 7 L6.4 13.5 M19.5 7 L17.6 13.5 M19.5 7 L21.4 13.5 ' +
  'M2.2 13.5 H6.8 a2.3 2.3 0 0 1 -4.6 0 Z M17.2 13.5 H21.8 a2.3 2.3 0 0 1 -4.6 0 Z';
const STAR = 'M12 3.2 L14.6 8.7 L20.6 9.5 L16.2 13.7 L17.3 19.7 L12 16.8 L6.7 19.7 L7.8 13.7 L3.4 9.5 L9.4 8.7 Z';
const FRIES = 'M6 11 H18 L16.6 21 H7.4 Z M8.6 10.5 L8 4.5 M12 10.5 V3.5 M15.4 10.5 L16 4.5 M5 11 H19';
const WIG =
  'M12 3 C7.2 3 4.6 6.4 4.6 10 A2.5 2.5 0 0 0 4.6 14.7 A2.5 2.5 0 0 0 5.4 19.4 L9 19.6 C8.8 16.2 9 13 9.6 10.6 C10.8 9 13.2 9 14.4 10.6 C15 13 15.2 16.2 15 19.6 L18.6 19.4 A2.5 2.5 0 0 0 19.4 14.7 A2.5 2.5 0 0 0 19.4 10 C19.4 6.4 16.8 3 12 3 Z';
const PLUS = 'M12 7 V17 M7 12 H17';

type Item = { d: string; x: number; y: number; r: number; s: number };
const TILE = 200;
// staggered (brick) layout, every motif at its own tilt
const ITEMS: Item[] = [
  { d: GAVEL, x: 30, y: 28, r: -18, s: 1.2 },
  { d: STAR, x: 98, y: 22, r: 10, s: 0.7 },
  { d: SCALES, x: 164, y: 30, r: 8, s: 1.05 },
  { d: FRIES, x: 62, y: 80, r: -10, s: 1.1 },
  { d: WIG, x: 128, y: 78, r: 7, s: 1.1 },
  { d: STAR, x: 184, y: 92, r: -14, s: 0.55 },
  { d: SCALES, x: 28, y: 132, r: -9, s: 1.0 },
  { d: GAVEL, x: 100, y: 130, r: 14, s: 1.15 },
  { d: FRIES, x: 166, y: 136, r: 9, s: 1.0 },
  { d: STAR, x: 60, y: 180, r: -6, s: 0.6 },
  { d: WIG, x: 134, y: 182, r: -6, s: 0.95 },
  { d: PLUS, x: 14, y: 82, r: 0, s: 0.42 },
  { d: PLUS, x: 100, y: 62, r: 0, s: 0.4 },
  { d: PLUS, x: 82, y: 112, r: 0, s: 0.36 },
  { d: PLUS, x: 186, y: 58, r: 0, s: 0.38 },
  { d: PLUS, x: 150, y: 108, r: 0, s: 0.34 },
  { d: PLUS, x: 20, y: 184, r: 0, s: 0.4 },
];
const DOTS: [number, number][] = [[58, 10], [140, 12], [118, 104], [196, 120], [8, 112], [96, 190], [180, 190], [44, 52]];

export const PlumPattern = React.memo(function PlumPattern({
  color = C.mute, opacity = 0.11, scale = 1,
}: { color?: string; opacity?: number; scale?: number }) {
  const t = TILE * scale;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="pfPlum" x={0} y={0} width={t} height={t} patternUnits="userSpaceOnUse">
            <G transform={`scale(${scale})`} fill="none" stroke={color} strokeOpacity={opacity} strokeLinecap="round" strokeLinejoin="round">
              {ITEMS.map((it, i) => (
                <G key={i} transform={`translate(${it.x} ${it.y}) rotate(${it.r}) scale(${it.s}) translate(-12 -12)`}>
                  <Path d={it.d} strokeWidth={1.6 / it.s} />
                </G>
              ))}
              {DOTS.map(([cx, cy], i) => <Circle key={`d${i}`} cx={cx} cy={cy} r={1.6} strokeWidth={1.4} />)}
            </G>
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#pfPlum)" />
      </Svg>
    </View>
  );
});

// warm paper speckle + a few fibres, 160x160 tile
const SPECKS = (() => {
  let a = 20240611;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let dots = '';
  for (let i = 0; i < 46; i++) {
    const x = r() * 160;
    const y = r() * 160;
    const rad = 0.4 + r() * r() * 1.3;
    dots += `M${(x - rad).toFixed(1)} ${y.toFixed(1)}a${rad.toFixed(2)} ${rad.toFixed(2)} 0 1 0 ${(rad * 2).toFixed(2)} 0a${rad.toFixed(2)} ${rad.toFixed(2)} 0 1 0 ${(-rad * 2).toFixed(2)} 0`;
  }
  let fibres = '';
  for (let i = 0; i < 9; i++) {
    const x = 8 + r() * 140;
    const y = 8 + r() * 140;
    const dx = (r() - 0.5) * 22;
    const dy = (r() - 0.5) * 12;
    fibres += `M${x.toFixed(1)} ${y.toFixed(1)}q${(dx / 2 + (r() - 0.5) * 6).toFixed(1)} ${(dy / 2 + (r() - 0.5) * 6).toFixed(1)} ${dx.toFixed(1)} ${dy.toFixed(1)}`;
  }
  return { dots, fibres };
})();

export const PaperTexture = React.memo(function PaperTexture({ opacity = 1 }: { opacity?: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="pfPaper" x={0} y={0} width={160} height={160} patternUnits="userSpaceOnUse">
            <Path d={SPECKS.dots} fill="#8A5A2B" fillOpacity={0.17 * opacity} />
            <Path d={SPECKS.fibres} fill="none" stroke="#A9743A" strokeOpacity={0.2 * opacity} strokeWidth={0.7} strokeLinecap="round" />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#pfPaper)" />
      </Svg>
    </View>
  );
});
