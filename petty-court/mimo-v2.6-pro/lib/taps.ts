const targets = new Map<string, { x: number; y: number }>();
const listeners = new Set<() => void>();

export function setTapTarget(id: string, x: number, y: number) {
  const prev = targets.get(id);
  if (prev && Math.abs(prev.x - x) < 1 && Math.abs(prev.y - y) < 1) return;
  targets.set(id, { x, y });
  listeners.forEach((l) => l());
}

export function getTapTarget(id: string) {
  return targets.get(id);
}

export function subscribeTapTargets(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function clearTapTargets() {
  targets.clear();
}
