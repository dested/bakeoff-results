import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colors, fonts, type } from '../lib/theme';

export function GavelIcon({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <G>
        <Rect x="8" y="48" width="48" height="6" rx="3" fill="#4A2C1A" />
        <Rect x="14" y="42" width="36" height="8" rx="3" fill="#5C3A22" />
        <G transform="rotate(-28 32 28)">
          <Rect x="18" y="10" width="28" height="16" rx="5" fill="#C4342F" />
          <Rect x="18" y="10" width="8" height="16" rx="4" fill="#8E1F1B" />
          <Rect x="30" y="22" width="6" height="22" rx="3" fill="#B8862E" />
          <Rect x="28" y="22" width="10" height="5" rx="2" fill="#E2A93B" />
        </G>
      </G>
    </Svg>
  );
}

export function GavelBang({ trigger, size = 120, style }: { trigger: number; size?: number; style?: StyleProp<ViewStyle> }) {
  const swing = useSharedValue(0);
  const impact = useSharedValue(0);
  useEffect(() => {
    if (!trigger) return;
    swing.value = 0;
    impact.value = 0;
    swing.value = withSequence(
      withTiming(-1, { duration: 180, easing: Easing.in(Easing.quad) }),
      withSpring(0.35, { damping: 8, stiffness: 320 }),
      withSpring(0, { damping: 12 })
    );
    impact.value = withSequence(
      withTiming(0, { duration: 220 }),
      withTiming(1, { duration: 90 }),
      withTiming(0, { duration: 380 })
    );
  }, [trigger, swing, impact]);

  const arm = useAnimatedStyle(() => ({
    transform: [{ rotate: `${swing.value * 28}deg` }, { scale: 1 + Math.abs(swing.value) * 0.06 }],
  }));
  const burst = useAnimatedStyle(() => ({
    opacity: impact.value * 0.85,
    transform: [{ scale: 0.6 + impact.value * 0.7 }],
  }));

  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, burst]}>
        <View
          style={{
            width: size * 0.85,
            height: size * 0.85,
            borderRadius: size,
            backgroundColor: colors.gold,
            opacity: 0.5,
          }}
        />
      </Animated.View>
      <Animated.View style={arm}>
        <GavelIcon size={size * 0.9} />
      </Animated.View>
    </View>
  );
}

export function JudgeSeal({ size = 72, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="46" fill={colors.goldSoft} stroke={colors.goldDark} strokeWidth="3" />
        <Circle cx="50" cy="50" r="36" fill="none" stroke={colors.goldDark} strokeWidth="2" strokeDasharray="4 6" />
        <Path d="M50 28c-8 0-14 5-14 12 0 5 3 8 6 10-2 2-3 4-3 7 0 6 5 11 11 11s11-5 11-11c0-3-1-5-3-7 3-2 6-5 6-10 0-7-6-12-14-12z" fill={colors.inkSoft} />
        <Circle cx="44" cy="42" r="2.2" fill={colors.cream} />
        <Circle cx="56" cy="42" r="2.2" fill={colors.cream} />
        <Path d="M42 52c2 2 5 3 8 3s6-1 8-3" stroke={colors.cream} strokeWidth="2" fill="none" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

export function CourtBanner({ text = 'COURT OF PETTY OFFENSES' }: { text?: string }) {
  return (
    <View style={banner.wrap}>
      <View style={banner.line} />
      <Text style={banner.text}>{text}</Text>
      <View style={banner.line} />
    </View>
  );
}

const banner = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  line: {
    flex: 1,
    height: 2,
    backgroundColor: colors.parchmentDeep,
  },
  text: {
    fontFamily: fonts.bodyBold,
    fontSize: 10.5,
    letterSpacing: 2.2,
    color: colors.goldDark,
  },
});

export function WigHead({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Circle cx="32" cy="36" r="16" fill="#8D8D8D" />
      <Path d="M16 28c0-10 7-18 16-18s16 8 16 18c0 2-1 3-2 3H18c-1 0-2-1-2-3z" fill="#F4F0E6" />
      <Circle cx="18" cy="30" r="6" fill="#F4F0E6" />
      <Circle cx="46" cy="30" r="6" fill="#F4F0E6" />
      <Circle cx="26" cy="34" r="2" fill="#1A0F0A" />
      <Circle cx="38" cy="34" r="2" fill="#1A0F0A" />
      <Path d="M28 42c2 2 6 2 8 0" stroke="#1A0F0A" strokeWidth="2" fill="none" strokeLinecap="round" />
      <Circle cx="32" cy="52" r="5" fill={colors.gold} />
    </Svg>
  );
}

export function RotatingText({ text }: { text: string }) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withRepeat(withTiming(1, { duration: 3000 }), -1, true);
  }, [o]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.55 + o.value * 0.35,
  }));
  return (
    <Animated.Text style={[type.tiny, { fontStyle: 'italic' }, style]}>{text}</Animated.Text>
  );
}

export function PigeonBadge({ size = 52 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Circle cx="32" cy="32" r="30" fill={colors.parchmentDark} stroke={colors.gold} strokeWidth="2" />
      <Path
        d="M20 34c0-8 6-14 13-14 4 0 7 1 9 4 2-2 4-3 7-3 2 0 3 2 2 4-1 2-3 3-5 3-1 4-4 8-9 10-1 3-3 5-6 5-6 0-11-4-11-9z"
        fill="#8D8D8D"
      />
      <Circle cx="41" cy="24" r="1.8" fill="#1A0F0A" />
      <Path d="M47 25c2 0 4 1 5 2" stroke={colors.goldDark} strokeWidth="2" fill="none" strokeLinecap="round" />
      <Path d="M22 36c3 3 7 5 12 5" stroke="#6B6B6B" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <Rect x="18" y="42" width="14" height="8" rx="2" fill={colors.crimson} transform="rotate(-8 25 46)" />
      <Rect x="20" y="43" width="10" height="1.5" fill={colors.cream} transform="rotate(-8 25 46)" />
      <Rect x="20" y="46" width="8" height="1.5" fill={colors.cream} transform="rotate(-8 25 46)" />
    </Svg>
  );
}
