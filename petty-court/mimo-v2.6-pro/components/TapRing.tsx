import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../lib/theme';

export function TapRing({
  x,
  y,
  active,
  size = 64,
}: {
  x: number;
  y: number;
  active: boolean;
  size?: number;
}) {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);
  const press = useSharedValue(0);

  useEffect(() => {
    if (active) {
      opacity.value = withTiming(1, { duration: 120 });
      scale.value = withSequence(
        withTiming(1, { duration: 180 }),
        withRepeat(withTiming(1.08, { duration: 700 }), -1, true)
      );
      press.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 160 }),
          withTiming(0, { duration: 320 }),
          withTiming(0, { duration: 500 })
        ),
        -1,
        false
      );
    } else {
      opacity.value = withTiming(0, { duration: 180 });
      scale.value = withTiming(0.4, { duration: 180 });
    }
  }, [active, opacity, scale, press]);

  const ring = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value * (1 - press.value * 0.22) }],
  }));
  const dot = useAnimatedStyle(() => ({
    opacity: opacity.value * (0.35 + press.value * 0.65),
    transform: [{ scale: 0.35 + press.value * 0.45 }],
  }));

  return (
    <View
      pointerEvents="none"
      style={[styles.wrap, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
    >
      <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, ring]} />
      <Animated.View
        style={[
          styles.dot,
          { width: size * 0.42, height: size * 0.42, borderRadius: size * 0.21 },
          dot,
        ]}
      />
    </View>
  );
}

export function TapPulse({ x, y, trigger, size = 70 }: { x: number; y: number; trigger: number; size?: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!trigger) return;
    p.value = 0;
    p.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.quad) });
  }, [trigger, p]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - p.value,
    transform: [{ scale: 0.3 + p.value * 1.1 }],
  }));
  return (
    <View pointerEvents="none" style={[styles.wrap, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}>
      <Animated.View
        style={[styles.ring, { width: size, height: size, borderRadius: size / 2, borderColor: colors.gold }, style]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    zIndex: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: 'rgba(255, 248, 234, 0.92)',
    backgroundColor: 'rgba(226, 169, 59, 0.18)',
  },
  dot: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 248, 234, 0.95)',
  },
});
