import { useSyncExternalStore } from 'react';

const subs = new Set<() => void>();
const tell = () => { for (const s of subs) s(); };
window.addEventListener('popstate', tell);
export const here = () => location.pathname + location.search;
// The film moves between pages without touching its own address.
let virtual: string | null = null;
export function useVirtual() { virtual = '/'; }
export const current = () => virtual ?? here();
const stack: string[] = [];
export function go(to: string, replace = false) {
  if (to === current()) return;
  if (virtual !== null) { if (!replace) stack.push(virtual); virtual = to; }
  else if (replace) history.replaceState(null, '', to); else history.pushState(null, '', to);
  tell();
}
export function back(fallback: string) {
  if (virtual !== null) { virtual = stack.pop() ?? fallback; tell(); return; }
  if (history.length > 1 && history.state !== 'first') history.back(); else go(fallback);
}
export function useRoute(): URL {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, current);
  return new URL(s, 'http://x');
}
