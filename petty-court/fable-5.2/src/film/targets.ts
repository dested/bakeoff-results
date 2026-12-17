// The film (?film=1) drives the real interface: every tappable thing can register a name,
// and the film's "finger" looks it up, moves there, and presses it through the same handler a thumb would.
import { Platform } from 'react-native';

export interface Target {
  press: () => void;
}
const targets = new Map<string, Target>();

export function registerTarget(id: string, t: Target) {
  targets.set(id, t);
  return () => {
    if (targets.get(id) === t) targets.delete(id);
  };
}
export function getTarget(id: string) {
  return targets.get(id);
}
export function measureTarget(id: string): { x: number; y: number; w: number; h: number } | null {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
  const el = document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

export const FILM: { on: boolean } = { on: false };
try {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && /[?&]film=1/.test(window.location.search)) FILM.on = true;
} catch {}
