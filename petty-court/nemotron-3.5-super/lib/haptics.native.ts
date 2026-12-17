import * as Haptics from 'expo-haptics';

export async function impact(style: 'light' | 'medium' | 'heavy' = 'medium') {
  try {
    const s = style === 'light' ? Haptics.ImpactFeedbackStyle.Light : style === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium;
    await Haptics.impactAsync(s);
  } catch {}
}
export async function notification(type: 'success' | 'warning' | 'error' = 'success') {
  try {
    const t = type === 'success' ? Haptics.NotificationFeedbackType.Success : type === 'error' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Warning;
    await Haptics.notificationAsync(t);
  } catch {}
}
