import React, { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { hashStr } from '@/engine/rng';

/** A tiny breathing bob so a full courtroom never sits perfectly still. */
export function Idle({ seed, children, amp = 2.2, style }: { seed: string; children: React.ReactNode; amp?: number; style?: StyleProp<ViewStyle> }) {
  const y = useSharedValue(0);
  useEffect(() => {
    const h = hashStr(seed);
    const dur = 900 + (h % 500);
    y.value = withDelay(
      h % 700,
      withRepeat(withSequence(withTiming(-amp, { duration: dur, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: dur, easing: Easing.inOut(Easing.sin) })), -1),
    );
  }, [seed, amp]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[st, style]}>{children}</Animated.View>;
}
