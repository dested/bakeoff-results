/**
 * Only in the film (/?film=1): the app's clock is set to 9:41 in the evening,
 * the way a demo phone's clock is set, so "one bad evening" reads as evening
 * whatever hour the film is recorded at. The API is told the same offset.
 * Outside the film this does nothing at all.
 */
import { Platform } from 'react-native';

export let clockOffsetMs = 0;

(() => {
  try {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!new URLSearchParams(window.location.search).has('film')) return;
    const Real = Date;
    const real = new Real();
    const target = new Real(real.getFullYear(), real.getMonth(), real.getDate(), 21, 41, 8);
    clockOffsetMs = target.getTime() - real.getTime();
    const offset = clockOffsetMs;
    class FilmDate extends Real {
      constructor(...args: any[]) {
        if (args.length === 0) super(Real.now() + offset);
        // @ts-ignore pass through whatever was given
        else super(...args);
      }
      static now() {
        return Real.now() + offset;
      }
    }
    (globalThis as any).Date = FilmDate;
  } catch {}
})();
