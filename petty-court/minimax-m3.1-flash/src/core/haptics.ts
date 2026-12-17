import { Platform } from 'react-native';

let enabled = true;

export function setHapticsEnabled(v: boolean) {
  enabled = v;
}

export type HapticKind = 'tick' | 'tap' | 'impact' | 'heavy' | 'success' | 'error';

const patterns: Record<HapticKind, number[]> = {
  tick: [6],
  tap: [12],
  impact: [22],
  heavy: [40],
  success: [10, 40, 18],
  error: [24, 60, 24],
};

/**
 * Returns true when a real haptic pulse was fired. On web (and on any
 * device without a vibrator) we fall back to the visual "thump" animation so
 * the interaction still answers the finger.
 */
export async function haptic(kind: HapticKind = 'tap'): Promise<boolean> {
  if (!enabled) return false;
  if (Platform.OS === 'web') {
    try {
      const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
      if (nav && typeof nav.vibrate === 'function') {
        nav.vibrate(patterns[kind]);
        return true;
      }
    } catch {
      /* ignore */
    }
    return false;
  }
  try {
    const Haptics = await import('expo-haptics');
    switch (kind) {
      case 'tick':
        Haptics.selectionAsync();
        return true;
      case 'tap':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        return true;
      case 'impact':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        return true;
      case 'heavy':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        return true;
      case 'success':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return true;
      case 'error':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return true;
      default:
        return false;
    }
  } catch {
    return false;
  }
}
