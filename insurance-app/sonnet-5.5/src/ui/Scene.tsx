import React from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { radius } from '../theme';

function pine(x: number, base: number, h: number, fill: string, key: string) {
  const w = h * 0.46;
  const tiers = 3;
  const pts: React.ReactElement[] = [];
  for (let i = 0; i < tiers; i++) {
    const top = base - h + (h * 0.8 * i) / tiers - (i === 0 ? 0 : 0);
    const bottom = base - h * 0.14 - (h * 0.62 * (tiers - 1 - i)) / tiers;
    const half = (w / 2) * (0.5 + (0.5 * (i + 1)) / tiers);
    pts.push(<Polygon key={`${key}${i}`} points={`${x},${top} ${x + half},${bottom} ${x - half},${bottom}`} fill={fill} />);
  }
  pts.push(<Rect key={`${key}t`} x={x - h * 0.03} y={base - h * 0.16} width={h * 0.06} height={h * 0.16} fill={fill} />);
  return pts;
}

/** A dusk on Lake Ansel: pines, a lantern moon, still water. Decorative only. */
export function Scene({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#17463A' }, style]} aria-hidden>
      <Svg width="100%" height="100%" viewBox="0 0 400 170" preserveAspectRatio="xMidYMax slice" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#15412F" />
            <Stop offset="0.5" stopColor="#276073" />
            <Stop offset="0.86" stopColor="#E5A64A" />
            <Stop offset="1" stopColor="#F2B134" />
          </LinearGradient>
          <LinearGradient id="lake" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E3A547" stopOpacity="0.85" />
            <Stop offset="0.4" stopColor="#2C6679" />
            <Stop offset="1" stopColor="#1A4656" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="170" fill="url(#sky)" />
        <Circle cx="300" cy="84" r="26" fill="#FBE3A4" opacity={0.14} />
        <Circle cx="300" cy="84" r="16" fill="#FBE3A4" opacity={0.28} />
        <Circle cx="300" cy="84" r="10" fill="#FFF0C4" />
        <Path d="M0 128 L34 112 L78 124 L132 104 L190 122 L250 108 L312 124 L360 110 L400 122 L400 170 L0 170 Z" fill="#1A5143" opacity={0.92} />
        {pine(20, 138, 40, '#0E3427', 'a')}
        {pine(50, 140, 54, '#0C2E23', 'b')}
        {pine(80, 138, 34, '#12402F', 'c')}
        {pine(344, 138, 44, '#12402F', 'd')}
        {pine(372, 140, 62, '#0C2E23', 'e')}
        {pine(397, 138, 46, '#0E3427', 'f')}
        <Rect x="0" y="136" width="400" height="34" fill="url(#lake)" />
        <Rect x="278" y="143" width="44" height="2.6" rx="1.3" fill="#FFE7A8" opacity={0.7} />
        <Rect x="286" y="150" width="28" height="2.4" rx="1.2" fill="#FFE7A8" opacity={0.5} />
        <Rect x="292" y="157" width="16" height="2.2" rx="1.1" fill="#FFE7A8" opacity={0.35} />
        <Path d="M0 150 Q25 145 50 150 T100 150 T150 150 T200 150 T250 150" stroke="#9ED0DE" strokeWidth="1.6" fill="none" opacity={0.35} />
        <Path d="M0 160 Q30 155 60 160 T120 160 T180 160 T240 160 T300 160" stroke="#9ED0DE" strokeWidth="1.6" fill="none" opacity={0.3} />
      </Svg>
    </View>
  );
}
