import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Text, View } from 'react-native';
import { C, F } from '../lib/theme';

export function LogoMark({
  size = 36,
  ring = C.pine,
  tree = C.pine,
  wave = C.lake,
}: {
  size?: number;
  ring?: string;
  tree?: string;
  wave?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="Harbor and Pine mark">
      <Circle cx="24" cy="24" r="21.5" stroke={ring} strokeWidth="2.6" fill="none" />
      <Path d="M24 7.5 L30.2 16.5 L27 16.5 L32.5 24.5 L15.5 24.5 L21 16.5 L17.8 16.5 Z" fill={tree} />
      <Rect x="22.7" y="24.5" width="2.6" height="4.6" rx="1" fill={tree} />
      <Path
        d="M12.5 33.5 q2.9 -2.6 5.8 0 t5.8 0 t5.8 0 t5.8 0"
        stroke={wave}
        strokeWidth="2.3"
        fill="none"
        strokeLinecap="round"
      />
      <Path
        d="M15 39 q2.4 -2.1 4.8 0 t4.8 0 t4.8 0 t4.8 0"
        stroke={wave}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        opacity="0.65"
      />
    </Svg>
  );
}

export function Wordmark({
  size = 30,
  markSize,
  color = C.pine,
  ampColor = C.marigoldDeep,
}: {
  size?: number;
  markSize?: number;
  color?: string;
  ampColor?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <LogoMark size={markSize ?? size + 6} />
      <Text
        accessibilityRole="header"
        style={{
          fontFamily: F.display,
          fontWeight: '700',
          fontSize: size,
          color,
          letterSpacing: 0.2,
        }}
      >
        Harbor <Text style={{ color: ampColor, fontStyle: 'italic', fontWeight: '500' }}>&</Text> Pine
      </Text>
    </View>
  );
}