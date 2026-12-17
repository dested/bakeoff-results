// One place for "the phone answers back": haptics on a phone; on the web,
// where there are no haptics, a short sound (and a vibration where the
// browser can do that) stands in.
import * as Haptics from 'expo-haptics';
import { isWeb } from './env';
import { sounds } from './sound';
import { getState } from './store';

export type Feel = 'tap' | 'select' | 'shutter' | 'saved' | 'sent' | 'message' | 'warn';

export function feedback(kind: Feel) {
  if (!getState().prefs.sound) return;
  if (isWeb) {
    try {
      sounds[kind]();
    } catch {}
    try {
      const nav: any = typeof navigator !== 'undefined' ? navigator : null;
      if (nav?.vibrate && kind !== 'tap' && nav.userActivation?.hasBeenActive) nav.vibrate(kind === 'warn' ? [30, 60, 30] : 15);
    } catch {}
    return;
  }
  try {
    if (kind === 'tap') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    else if (kind === 'select' || kind === 'shutter') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else if (kind === 'warn') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {}
}
