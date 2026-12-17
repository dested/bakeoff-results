import { Platform } from 'react-native';
import * as ExpoHaptics from 'expo-haptics';
import { soundEngine } from './sound';

// Real tactile haptics on iPhone/Android (Expo Go bundled),
// with a subtle Web Audio tactile click stand-in on web so browser users feel crisp confirmation.

export function hapticTap() {
  if (Platform.OS === 'web') {
    soundEngine.playTap();
    return;
  }
  ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function hapticMedium() {
  if (Platform.OS === 'web') {
    soundEngine.playTap();
    return;
  }
  ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

export function hapticSuccess() {
  if (Platform.OS === 'web') {
    soundEngine.playPaymentSuccess();
    return;
  }
  ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Success).catch(() => {});
}

export function hapticWarning() {
  if (Platform.OS === 'web') {
    soundEngine.playCalmAlert();
    return;
  }
  ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Warning).catch(() => {});
}
