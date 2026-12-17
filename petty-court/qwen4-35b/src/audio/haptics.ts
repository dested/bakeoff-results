import { Platform } from 'react-native'
import * as Haptics from 'expo-haptics'

type Listener = (strength: number) => void
const listeners = new Set<Listener>()

export function onHapticVisual(fn: Listener) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

let lastHaptic = 0

export function haptic(level: 'light' | 'medium' | 'heavy' | 'success' | 'warning' = 'light') {
  const now = Date.now()
  if (now - lastHaptic < 18) return
  lastHaptic = now

  if (Platform.OS !== 'web') {
    try {
      if (level === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      else if (level === 'warning') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {})
      else if (level === 'heavy') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {})
      else if (level === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    } catch {}
    return
  }

  // Browser stand-in: a visible, physical-feeling thump instead of a vibration.
  const strength = level === 'heavy' ? 1 : level === 'success' ? 0.8 : level === 'medium' ? 0.6 : level === 'warning' ? 0.7 : 0.35
  listeners.forEach((l) => l(strength))
}

export function isNativeHaptics() {
  return Platform.OS !== 'web'
}