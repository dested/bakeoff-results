import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { sound } from './sound';

let enabled = true;

function vibrate(p: number | number[]) {
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && (navigator as any).vibrate && (navigator as any).userActivation?.hasBeenActive) (navigator as any).vibrate(p);
  } catch {}
}

/** One place for "something happened" feedback: haptics on a phone, a soft sound (and vibration if the browser has it) on the web. */
export const feedback = {
  setEnabled(on: boolean) {
    enabled = on;
    sound.setEnabled(on);
  },
  tap() {
    if (!enabled) return;
    if (Platform.OS === 'web') {
      sound.tick();
      vibrate(8);
    } else Haptics.selectionAsync().catch(() => {});
  },
  success() {
    if (!enabled) return;
    if (Platform.OS === 'web') {
      sound.success();
      vibrate([20, 40, 20]);
    } else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  sent() {
    if (!enabled) return;
    if (Platform.OS === 'web') {
      sound.sent();
      vibrate([30, 50, 30]);
    } else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  message() {
    if (!enabled) return;
    if (Platform.OS === 'web') {
      sound.message();
      vibrate([40, 60, 40]);
    } else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  },
  warn() {
    if (!enabled) return;
    if (Platform.OS === 'web') {
      sound.warn();
      vibrate(60);
    } else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  },
  offline() {
    if (!enabled) return;
    if (Platform.OS === 'web') sound.offline();
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },
  online() {
    if (!enabled) return;
    if (Platform.OS === 'web') sound.online();
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  card() {
    if (!enabled) return;
    if (Platform.OS === 'web') sound.card();
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
};
