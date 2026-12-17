import React, { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

/** Bounces whenever `k` changes (a reaction), or on mount if `onMount`. */
export function Pop({ k, children, style, amount = 0.18, onMount }: { k: unknown; children: React.ReactNode; style?: StyleProp<ViewStyle>; amount?: number; onMount?: boolean }) {
  const s = useSharedValue(1);
  const first = React.useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (!onMount) return;
    }
    s.value = withSequence(withTiming(1 + amount, { duration: 90 }), withSpring(1, { damping: 6, stiffness: 300 }));
  }, [k]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <Animated.View style={[st, style]}>{children}</Animated.View>;
}
