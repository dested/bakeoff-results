import React, { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { audioSettings, onHaptic } from '@/audio';

/** The browser has no haptics: heavy events shake the whole screen instead. (Also runs on phones, with the real thing.) */
export function ShakeRoot({ children }: { children: React.ReactNode }) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  useEffect(
    () =>
      onHaptic((e) => {
        if (!audioSettings.hapticsEnabled()) return;
        const amp = e.kind === 'heavy' ? 9 : e.kind === 'thud' ? 5 : e.kind === 'error' ? 6 : e.kind === 'warning' ? 3 : 0;
        if (!amp) return;
        const a = amp * (0.6 + e.intensity * 0.6);
        x.value = withSequence(withTiming(a, { duration: 32 }), withTiming(-a * 0.9, { duration: 44 }), withTiming(a * 0.55, { duration: 44 }), withTiming(-a * 0.25, { duration: 44 }), withTiming(0, { duration: 50 }));
        y.value = withSequence(withTiming(-a * 0.6, { duration: 32 }), withTiming(a * 0.7, { duration: 44 }), withTiming(-a * 0.3, { duration: 44 }), withTiming(0, { duration: 70 }));
      }),
    [],
  );
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return <Animated.View style={[{ flex: 1 }, st]}>{children}</Animated.View>;
}
