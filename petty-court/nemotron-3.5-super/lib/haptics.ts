import { Platform } from 'react-native';

let flashListeners: (() => void)[] = [];

export function onFlash(fn: () => void) {
  flashListeners.push(fn);
  return () => { flashListeners = flashListeners.filter((f) => f !== fn); };
}

export function flash() {
  flashListeners.forEach((f) => f());
}

const native = Platform.OS !== 'web' ? require('./haptics.native') : { impact: async () => { flash(); }, notification: async () => { flash(); } };

export async function impact(style: 'light' | 'medium' | 'heavy' = 'medium') {
  return native.impact(style);
}
export async function notification(type: 'success' | 'warning' | 'error' = 'success') {
  return native.notification(type);
}
