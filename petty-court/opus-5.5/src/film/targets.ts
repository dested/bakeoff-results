// Registry of tappable things so the film director can drive the real UI like a person would.
import type { ComponentRef } from 'react';
import type { ScrollView, View } from 'react-native';

export type HostRef = ComponentRef<typeof View>;
export type ScrollRef = ComponentRef<typeof ScrollView>;

export interface FilmTarget {
  ref: { current: HostRef | null };
  press?: () => void;
  /** for text inputs */
  setText?: (t: string) => void;
  /** for the draw pad: points are 0..1 relative to the pad */
  stroke?: (pts: number[], done: boolean, color?: string) => void;
  /** scroll containers: scroll so a child is visible */
  scrollTo?: (y: number) => void;
}

const targets = new Map<string, FilmTarget>();

export function registerTarget(id: string, t: FilmTarget) {
  targets.set(id, t);
  return () => {
    if (targets.get(id) === t) targets.delete(id);
  };
}

export function getTarget(id: string): FilmTarget | undefined {
  return targets.get(id);
}

export function measureTarget(id: string): Promise<{ x: number; y: number; w: number; h: number } | null> {
  const t = targets.get(id);
  const node = t?.ref.current;
  if (!node) return Promise.resolve(null);
  return new Promise((res) => {
    try {
      node.measureInWindow((x, y, w, h) => res({ x, y, w, h }));
    } catch {
      res(null);
    }
  });
}
