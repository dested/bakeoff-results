import { Platform } from 'react-native';

export const FILM_MODE: boolean = (() => {
  if (Platform.OS !== 'web') return false;
  try {
    if (typeof window === 'undefined') return false;
    const q = new URLSearchParams(window.location.search);
    const v = q.get('film');
    return v != null && v !== '0' && v !== 'false';
  } catch {
    return false;
  }
})();

export const FILM_SCALE = 0.22;
