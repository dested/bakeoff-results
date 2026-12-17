import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const STORAGE_KEY = 'so_sue_me_court_state_v1';

// Capture ?film=1 once at cold boot so it persists across Expo Router navigations
const INITIAL_FILM_MODE: boolean = (() => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('film') === '1';
  } catch {
    return false;
  }
})();

export function isFilmMode(): boolean {
  return INITIAL_FILM_MODE;
}

export async function loadPersistedState<T>(): Promise<T | null> {
  if (isFilmMode()) return null;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function savePersistedState<T>(data: T): Promise<void> {
  if (isFilmMode()) return;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export async function clearPersistedState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
