import { useSyncExternalStore } from 'react';

// While the game-show verdict plays, nothing may knock on the glass.
let locked = false;
const subs = new Set<() => void>();
export function setVerdictLock(v: boolean) {
  locked = v;
  subs.forEach((s) => s());
}
export function useVerdictLock() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => locked,
    () => locked,
  );
}
