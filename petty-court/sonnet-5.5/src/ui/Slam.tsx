import React, { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

/** Drops in big and lands with weight (stamp/gavel feel). onLand fires when it hits. */
export function Slam({
  children, delay = 0, from = 2.8, rot = -6, onLand, style, play = true,
}: { children: React.ReactNode; delay?: number; from?: number; rot?: number; onLand?: () => void; style?: StyleProp<ViewStyle>; play?: boolean }) {
  const s = useSharedValue(play ? from : 1);
  const o = useSharedValue(play ? 0 : 1);
  const r = useSharedValue(play ? rot * 2.2 : rot);
  useEffect(() => {
    if (!play) return;
    s.value = withDelay(delay, withSequence(withTiming(1, { duration: 150, easing: Easing.in(Easing.cubic) }), withSpring(1, { damping: 5, stiffness: 420 })));
    o.value = withDelay(delay, withTiming(1, { duration: 80 }));
    r.value = withDelay(delay, withTiming(rot, { duration: 160 }));
    const t = setTimeout(() => onLand?.(), delay + 150);
    return () => clearTimeout(t);
  }, [play]);
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ rotate: `${r.value}deg` }, { scale: s.value }] }));
  return <Animated.View style={[st, style]}>{children}</Animated.View>;
}
