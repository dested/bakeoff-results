import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

type Listener = (kind: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error') => void;

const listeners = new Set<Listener>();

export function onHaptic(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(kind: Parameters<Listener>[0]) {
  listeners.forEach((l) => l(kind));
}

export function tapLight() {
  emit('light');
  if (Platform.OS === 'web') return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function tapMedium() {
  emit('medium');
  if (Platform.OS === 'web') return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

export function tapHeavy() {
  emit('heavy');
  if (Platform.OS === 'web') return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
}

export function notifySuccess() {
  emit('success');
  if (Platform.OS === 'web') return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

export function notifyWarning() {
  emit('warning');
  if (Platform.OS === 'web') return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
}

export function notifyError() {
  emit('error');
  if (Platform.OS === 'web') return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}

export function vibratePulse(count: number, gapMs = 70) {
  if (Platform.OS === 'web') {
    for (let i = 0; i < count; i++) {
      setTimeout(() => emit(i % 2 === 0 ? 'medium' : 'light'), i * gapMs);
    }
    return;
  }
  for (let i = 0; i < count; i++) {
    setTimeout(() => {
      void Haptics.impactAsync(i % 2 === 0 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    }, i * gapMs);
  }
}
