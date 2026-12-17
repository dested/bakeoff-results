import * as React from 'react';
import { Platform } from 'react-native';
import { Animated, Easing } from 'react-native';

type Kind = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'select';

let Haptics: typeof import('expo-haptics') | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Haptics = require('expo-haptics');
} catch {
  Haptics = null;
}

const listeners = new Set<(kind: Kind) => void>();

/** Web stand-in for haptics: the whole court thumps. Subscribe with useThump. */
export function onThump(fn: (kind: Kind) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function haptic(kind: Kind = 'light') {
  if (Platform.OS !== 'web' && Haptics) {
    try {
      if (kind === 'success' || kind === 'warning' || kind === 'error') Haptics.notificationAsync(Haptics.NotificationFeedbackType[kind]);
      else if (kind === 'select') Haptics.selectionAsync();
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle[kind]);
    } catch {
      // haptics are optional
    }
    return;
  }
  listeners.forEach((l) => l(kind));
}

/** Drives an Animated value 0 → 1 → 0 for thumps; returns [value, play] */
export function useThump(): [Animated.Value, (kind: Kind) => void] {
  const v = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    return onThump((kind) => {
      const amp = kind === 'heavy' || kind === 'error' ? 1 : kind === 'medium' || kind === 'success' || kind === 'warning' ? 0.6 : 0.3;
      Animated.sequence([
        Animated.timing(v, { toValue: amp, duration: 50, useNativeDriver: false, easing: Easing.out(Easing.quad) }),
        Animated.timing(v, { toValue: 0, duration: kind === 'select' ? 90 : 160, useNativeDriver: false, easing: Easing.out(Easing.cubic) }),
      ]).start();
    });
  }, [v]);
  return [v, haptic];
}
