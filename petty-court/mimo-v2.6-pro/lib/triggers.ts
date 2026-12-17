type Fn = () => void;
const map = new Map<string, Set<Fn>>();

export function onTrigger(name: string, fn: Fn) {
  if (!map.has(name)) map.set(name, new Set());
  map.get(name)!.add(fn);
  return () => {
    map.get(name)?.delete(fn);
  };
}

export function trigger(name: string) {
  map.get(name)?.forEach((fn) => fn());
}
