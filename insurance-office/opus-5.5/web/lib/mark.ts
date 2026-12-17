import { useLayoutEffect, useState } from 'preact/hooks';

interface Mark { i: number; id: string | null; prev: string | null; next: string | null }
/**
 * The marked row of a list. The mark belongs to the row and not to its place: when somebody else adds or takes away a row above,
 * the mark stays where the eye is, and the next key does not act on another one.
 * When the row itself goes, or work on it sends it to another part of the list, the one after it takes the mark.
 */
export function useMark(ids: string[], start = 0): [number, (i: number) => number] {
  const make = (i: number): Mark => ({ i, id: ids[i] ?? null, prev: ids[i - 1] ?? null, next: ids[i + 1] ?? null });
  const [m, set] = useState<Mark>(() => make(start));
  const find = (id: string | null) => id != null ? ids.indexOf(id) : -1;
  let at = find(m.id);
  if (at < 0) at = find(m.next) >= 0 ? find(m.next) : Math.min(m.i, ids.length - 1);
  else if (at !== m.i && ids[at - 1] !== m.prev && ids[at + 1] !== m.next && find(m.next) >= 0) at = find(m.next);
  useLayoutEffect(() => { if (at >= 0) { const n = make(at); if (n.i !== m.i || n.id !== m.id || n.prev !== m.prev || n.next !== m.next) set(n); } });
  return [at, i => { const n = Math.max(0, Math.min(ids.length - 1, i)); set(make(n)); return n; }];
}
