import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, ViewStyle } from 'react-native';
import { Colors, Fonts } from '../theme/tokens';

export type StampVariant =
  | 'crimson'
  | 'teal'
  | 'brass'
  | 'ink'
  | 'orange'
  | 'plum';

interface StampProps {
  label: string;
  variant?: StampVariant;
  rotate?: number;
  size?: 'sm' | 'md' | 'lg';
  animate?: boolean;
  style?: ViewStyle;
}

const PALETTE: Record<StampVariant, { color: string; bg: string }> = {
  crimson: { color: Colors.crimson, bg: 'rgba(200, 50, 43, 0.08)' },
  teal: { color: Colors.teal, bg: 'rgba(31, 122, 110, 0.09)' },
  brass: { color: Colors.brassDark, bg: 'rgba(212, 160, 55, 0.14)' },
  ink: { color: Colors.ink, bg: 'rgba(28, 22, 19, 0.06)' },
  orange: { color: Colors.orange, bg: 'rgba(217, 107, 39, 0.1)' },
  plum: { color: Colors.plum, bg: 'rgba(110, 59, 110, 0.1)' },
};

export const Stamp: React.FC<StampProps> = ({
  label,
  variant = 'crimson',
  rotate = -7,
  size = 'md',
  animate = false,
  style,
}) => {
  const scale = useRef(new Animated.Value(animate ? 2.1 : 1)).current;
  const opacity = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!animate) return;
    scale.setValue(2.1);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 160,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 140,
        useNativeDriver: true,
      }),
    ]).start();
  }, [animate, label, scale, opacity]);

  const colors = PALETTE[variant];
  const padH = size === 'lg' ? 18 : size === 'sm' ? 7 : 11;
  const padV = size === 'lg' ? 7 : size === 'sm' ? 3 : 4;
  const fontSize = size === 'lg' ? 24 : size === 'sm' ? 10 : 12;
  const borderWidth = size === 'lg' ? 3.5 : 2;

  return (
    <Animated.View
      style={[
        styles.box,
        {
          borderColor: colors.color,
          backgroundColor: colors.bg,
          borderWidth,
          paddingHorizontal: padH,
          paddingVertical: padV,
          opacity,
          transform: [{ rotate: `${rotate}deg` }, { scale }],
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            color: colors.color,
            fontSize,
            letterSpacing: size === 'lg' ? 3 : 1.4,
          },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  box: {
    borderRadius: 5,
    alignSelf: 'flex-start',
    borderStyle: 'solid',
  },
  text: {
    fontFamily: Fonts.monoBold,
    textTransform: 'uppercase',
  },
});
