import { Platform } from 'react-native';

type Listener = () => void;

const listeners = new Set<Listener>();

function browserOnlineNow(): boolean {
  if (Platform.OS !== 'web') return true;
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export const netState = {
  forcedOffline: false,
  browserOnline: browserOnlineNow(),
};

export function isOnline(): boolean {
  return netState.browserOnline && !netState.forcedOffline;
}

export function setForcedOfflineMemory(on: boolean): void {
  netState.forcedOffline = on;
  emit();
}

export function setBrowserOnline(on: boolean): void {
  if (netState.browserOnline === on) return;
  netState.browserOnline = on;
  emit();
}

export function subscribeNet(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(): void {
  listeners.forEach((l) => {
    try {
      l();
    } catch {
      // keep other listeners running
    }
  });
}

export function attachBrowserNetListeners(): () => void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return () => undefined;
  const onOnline = () => setBrowserOnline(true);
  const onOffline = () => setBrowserOnline(false);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  netState.browserOnline = browserOnlineNow();
  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
  };
}
