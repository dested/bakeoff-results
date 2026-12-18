import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export async function tapFeedback(strong = false): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
      if (nav && typeof nav.vibrate === 'function') nav.vibrate(strong ? 14 : 7);
      return;
    }
    if (strong) {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Haptics are a nicety; the visual press state is always there.
  }
}

export async function successFeedback(): Promise<void> {
  try {
    if (Platform.OS === 'web') return;
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // ignore
  }
}
