import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { C, R } from '@/theme';

export function Card({
  children, style, tone = 'paper', tilt = 0, pad = 14, shadow = true,
}: { children?: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'paper' | 'plum' | 'gold' | 'ink'; tilt?: number; pad?: number; shadow?: boolean }) {
  const bg = tone === 'paper' ? C.paper : tone === 'plum' ? C.plum2 : tone === 'gold' ? C.gold : C.ink;
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: R.md,
          borderWidth: 3,
          borderColor: C.ink,
          padding: pad,
          transform: tilt ? [{ rotate: `${tilt}deg` }] : undefined,
          boxShadow: shadow ? `0px 4px 0px 0px ${C.ink}` : undefined,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
