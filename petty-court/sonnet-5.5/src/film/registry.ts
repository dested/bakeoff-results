// Targets the film autopilot can "tap". Real components register themselves; the director only ever
// presses what a person could press.
export interface Rect { x: number; y: number; w: number; h: number }
export interface FilmTarget {
  measure: () => Promise<Rect | null>;
  press: () => void;
  setText?: (t: string) => void;
  extra?: Record<string, (...a: any[]) => any>;
}
const targets = new Map<string, FilmTarget>();
const waiters = new Set<() => void>();
export function registerTarget(id: string, t: FilmTarget) {
  targets.set(id, t);
  waiters.forEach((w) => w());
  return () => {
    if (targets.get(id) === t) targets.delete(id);
  };
}
export const getTarget = (id: string) => targets.get(id);
export function onTargetsChange(cb: () => void) {
  waiters.add(cb);
  return () => waiters.delete(cb);
}
