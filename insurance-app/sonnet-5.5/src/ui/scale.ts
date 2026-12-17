import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';
import { useStore } from '../lib/store';

// On the web, honour the browser's own "font size" setting (the root font size) so big text works the same as on a phone.
let webScale = 1;
const ls = new Set<() => void>();
function readRoot() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return 1;
  const px = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return Math.min(3, Math.max(0.85, px / 16));
}
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  webScale = readRoot();
  const tick = () => {
    const n = readRoot();
    if (Math.abs(n - webScale) > 0.001) {
      webScale = n;
      ls.forEach((l) => l());
    }
  };
  setInterval(tick, 700);
  window.addEventListener('resize', tick);
}
const subWeb = (l: () => void) => {
  ls.add(l);
  return () => {
    ls.delete(l);
  };
};

export function useScale(): number {
  const pref = useStore((s) => s.settings.textScale);
  const web = useSyncExternalStore(subWeb, () => webScale, () => 1);
  return Math.min(3, pref * web);
}
