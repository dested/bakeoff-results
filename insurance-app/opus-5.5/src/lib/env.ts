import { Platform } from 'react-native';
import Constants from 'expo-constants';

export const isWeb = Platform.OS === 'web';

function query(name: string): string | null {
  if (!isWeb || typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
}

/** The 60-second unattended film (?film=1). */
export const isFilm = query('film') === '1';

/** Where the API lives. On the web it is the same server that served the app. */
export function apiBase(): string {
  if (isWeb) return '';
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  // In Expo Go, the dev server's host is the computer running ./run too.
  const hostUri: string | undefined = (Constants.expoConfig as any)?.hostUri ?? (Constants as any).expoGoConfig?.debuggerHost;
  const host = hostUri ? hostUri.split(':')[0] : '127.0.0.1';
  return `http://${host}:8080`;
}
