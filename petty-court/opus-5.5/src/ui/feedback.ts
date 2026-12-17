// Haptics with a stand-in for the browser: the whole app physically rumbles (and phones that
// support navigator.vibrate buzz too).
import * as Haptics from 'expo-haptics';
import { Animated, Easing, Platform } from 'react-native';

export const rumble = new Animated.Value(0);
export const flash = new Animated.Value(0);

const ND = Platform.OS !== 'web';

export type HapticKind = 'select' | 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'thud';

function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
    // browsers refuse to buzz before the first real tap (the film never taps); don't ask
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) return;
    (navigator as Navigator).vibrate(pattern);
  } catch {}
}

/** Shake the whole app. amount in px. */
export function shake(amount = 6, ms = 380) {
  rumble.stopAnimation();
  rumble.setValue(0);
  const steps = 7;
  const seq: Animated.CompositeAnimation[] = [];
  for (let i = 0; i < steps; i++) {
    const a = amount * (1 - i / steps) * (i % 2 === 0 ? 1 : -1);
    seq.push(Animated.timing(rumble, { toValue: a, duration: ms / steps, easing: Easing.linear, useNativeDriver: ND }));
  }
  seq.push(Animated.timing(rumble, { toValue: 0, duration: 40, useNativeDriver: ND }));
  Animated.sequence(seq).start();
}

export function flashScreen(ms = 260) {
  flash.stopAnimation();
  flash.setValue(1);
  Animated.timing(flash, { toValue: 0, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: ND }).start();
}

export function haptic(kind: HapticKind) {
  if (Platform.OS === 'web') {
    switch (kind) {
      case 'select':
      case 'light':
        vibrate(8);
        break;
      case 'medium':
        vibrate(18);
        shake(2, 160);
        break;
      case 'thud':
        vibrate(30);
        shake(4, 220);
        break;
      case 'heavy':
        vibrate([40, 30, 60]);
        shake(9, 460);
        break;
      case 'success':
        vibrate([15, 40, 25]);
        shake(3, 200);
        break;
      case 'error':
        vibrate([30, 40, 30]);
        shake(5, 300);
        break;
    }
    return;
  }
  try {
    switch (kind) {
      case 'select':
        Haptics.selectionAsync();
        break;
      case 'light':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'medium':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'thud':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
        shake(3, 200);
        break;
      case 'heavy':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 90);
        shake(8, 420);
        break;
      case 'success':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'error':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        shake(4, 260);
        break;
    }
  } catch {}
}
