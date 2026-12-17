import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export type HapticStyle = 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'warning' | 'error';

type PulseListener = (intensity: 'light' | 'medium' | 'heavy') => void;
const listeners = new Set<PulseListener>();

export function subscribeWebHapticPulse(fn: PulseListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emitWebPulse(intensity: 'light' | 'medium' | 'heavy') {
  listeners.forEach((fn) => fn(intensity));
}

export function triggerHaptic(style: HapticStyle = 'light'): void {
  if (Platform.OS === 'web') {
    // Visual micro-pulse stand-in on web + vibration where supported
    const map: Record<HapticStyle, { vib: number | number[]; pulse: 'light' | 'medium' | 'heavy' }> = {
      selection: { vib: 8, pulse: 'light' },
      light: { vib: 12, pulse: 'light' },
      medium: { vib: 22, pulse: 'medium' },
      heavy: { vib: [28, 18, 36], pulse: 'heavy' },
      success: { vib: [14, 24, 24], pulse: 'medium' },
      warning: { vib: [24, 30, 24], pulse: 'medium' },
      error: { vib: [32, 24, 32, 24, 40], pulse: 'heavy' },
    };
    const spec = map[style];
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(spec.vib);
      } catch {
        // Not supported in desktop Chrome
      }
    }
    if (spec.pulse === 'heavy' || spec.pulse === 'medium') {
      emitWebPulse(spec.pulse);
    }
    return;
  }

  // Real iOS / Android Expo Go Haptics
  try {
    switch (style) {
      case 'selection':
        void Haptics.selectionAsync();
        break;
      case 'light':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'medium':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'heavy':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case 'success':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'warning':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case 'error':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
    }
  } catch {
    // Ignore on unsupported simulator
  }
}
