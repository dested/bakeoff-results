import { Platform } from 'react-native';

/** ?film=1 → the app plays itself (scripted autopilot with visible taps) for recording. Web only. */
export const IS_FILM: boolean =
  Platform.OS === 'web' && typeof location !== 'undefined' && /[?&]film=1\b/.test(location.search || '');

/** Film runs a little faster so a whole case fits in a minute. */
export const TIME_SCALE = IS_FILM ? 0.5 : 1;
export const ms = (n: number) => Math.round(n * TIME_SCALE);
