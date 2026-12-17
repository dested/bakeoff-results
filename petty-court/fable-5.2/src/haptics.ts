// Haptics, with a stand-in for places that cannot buzz (the web): the screen itself takes the hit.
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { emit } from '@/engine/store';

export type Hap = 'tap' | 'select' | 'thud' | 'slam' | 'success' | 'warn' | 'error';

const WEB_PATTERN: Record<Hap, number | number[]> = {
  tap: 8,
  select: 12,
  thud: 28,
  slam: [70, 40, 110],
  success: [18, 40, 18, 40, 30],
  warn: [30, 40, 30],
  error: [50, 30, 50],
};
const KICK: Partial<Record<Hap, number>> = { thud: 0.4, slam: 1, error: 0.5, warn: 0.25, success: 0.2 };

export function haptic(kind: Hap) {
  const kick = KICK[kind];
  if (kick) emit('shake', kick); // visible weight everywhere; on the web it is the whole stand-in
  if (Platform.OS === 'web') {
    try {
      const nav: any = typeof navigator !== 'undefined' ? navigator : null;
      const active = !nav?.userActivation || nav.userActivation.hasBeenActive;
      if (nav && active && typeof nav.vibrate === 'function') nav.vibrate(WEB_PATTERN[kind]);
    } catch {}
    return;
  }
  try {
    switch (kind) {
      case 'tap':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        break;
      case 'select':
        Haptics.selectionAsync().catch(() => {});
        break;
      case 'thud':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        break;
      case 'slam':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), 90);
        setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}), 220);
        break;
      case 'success':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        break;
      case 'warn':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        break;
      case 'error':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        break;
    }
  } catch {}
}
