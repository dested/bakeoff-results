// Haptics: expo-haptics on native, navigator.vibrate on web, and an event stream (onHaptic) on both so the UI can
// shake the screen as the browser's stand-in for a buzz.
import { Platform } from 'react-native';
import { settings } from './settings';

export type HapticKind = 'tap' | 'select' | 'thud' | 'heavy' | 'success' | 'warning' | 'error' | 'rumble';
export interface HapticEvent {
  kind: HapticKind;
  /** 0..1 */
  intensity: number;
}

const listeners = new Set<(e: HapticEvent) => void>();
export function onHaptic(cb: (e: HapticEvent) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
function emit(kind: HapticKind, intensity: number) {
  const e = { kind, intensity: Math.max(0, Math.min(1, intensity)) };
  for (const cb of [...listeners]) {
    try {
      cb(e);
    } catch {}
  }
}

let H: any = null;
let loaded = false;
function native(): any {
  if (Platform.OS === 'web') return null;
  if (!loaded) {
    loaded = true;
    try {
      H = require('expo-haptics');
    } catch {
      H = null;
    }
  }
  return H;
}

function vibrate(pattern: number | number[]) {
  try {
    const nav: any = typeof navigator !== 'undefined' ? navigator : null;
    if (nav && typeof nav.vibrate === 'function' && (!nav.userActivation || nav.userActivation.hasBeenActive)) nav.vibrate(pattern);
  } catch {}
}

function fire(kind: HapticKind, intensity: number, web: number | number[], run: (h: any) => Promise<unknown> | void) {
  emit(kind, intensity);
  if (!settings.haptics) return;
  const h = native();
  if (h) {
    try {
      const p = run(h);
      if (p && typeof (p as Promise<unknown>).catch === 'function') (p as Promise<unknown>).catch(() => {});
    } catch {}
  } else vibrate(web);
}

let rumbleTimers: any[] = [];
function cancelRumble() {
  for (const t of rumbleTimers) clearTimeout(t);
  rumbleTimers = [];
}

export const haptics = {
  tap: () => fire('tap', 0.25, 8, (h) => h.impactAsync(h.ImpactFeedbackStyle.Light)),
  select: () => fire('select', 0.15, 5, (h) => h.selectionAsync()),
  thud: () => fire('thud', 0.55, 20, (h) => h.impactAsync(h.ImpactFeedbackStyle.Medium)),
  heavy: () => fire('heavy', 1, 40, (h) => h.impactAsync(h.ImpactFeedbackStyle.Heavy)),
  success: () => fire('success', 0.5, [12, 60, 14], (h) => h.notificationAsync(h.NotificationFeedbackType.Success)),
  warning: () => fire('warning', 0.6, [22, 60, 22], (h) => h.notificationAsync(h.NotificationFeedbackType.Warning)),
  error: () => fire('error', 0.8, [30, 50, 30, 50, 34], (h) => h.notificationAsync(h.NotificationFeedbackType.Error)),
  /** Escalating pulse train: gaps shrink and pulses strengthen over `ms`. */
  rumble(ms: number): void {
    cancelRumble();
    const total = Math.max(120, ms);
    const pulses: Array<{ at: number; k: number }> = [];
    let t = 0;
    while (t < total) {
      const u = t / total;
      pulses.push({ at: t, k: 0.2 + 0.8 * u });
      t += 130 - 95 * u; // 130ms -> 35ms apart
    }
    const h = settings.haptics ? native() : null;
    if (!h && settings.haptics) {
      const pat: number[] = [];
      for (let i = 0; i < pulses.length; i++) {
        const next = i + 1 < pulses.length ? pulses[i + 1].at : total;
        const on = Math.round(8 + 22 * pulses[i].k);
        pat.push(on, Math.max(10, next - pulses[i].at - on));
      }
      vibrate(pat);
    }
    for (const p of pulses) {
      rumbleTimers.push(
        setTimeout(() => {
          emit('rumble', p.k);
          if (h) {
            try {
              const style = p.k < 0.4 ? h.ImpactFeedbackStyle.Light : p.k < 0.75 ? h.ImpactFeedbackStyle.Medium : h.ImpactFeedbackStyle.Heavy;
              const r = h.impactAsync(style);
              if (r && r.catch) r.catch(() => {});
            } catch {}
          }
        }, p.at),
      );
    }
  },
};
