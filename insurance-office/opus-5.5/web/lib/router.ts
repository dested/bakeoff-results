import { signal, computed } from '@preact/signals';

/** In the film the address bar stays where it is, so opening it again starts it again. */
export const virtual = { on: false };
const here = () => location.pathname + location.search;
export const url = signal(here());
export const path = computed(() => url.value.split('?')[0]);
export const query = computed(() => new URLSearchParams(url.value.split('?')[1] ?? ''));
let backStack: string[] = [];

export function go(to: string, opts: { replace?: boolean } = {}) {
  if (to === url.value) return;
  if (!opts.replace) backStack.push(url.value);
  if (!virtual.on) history[opts.replace ? 'replaceState' : 'pushState'](null, '', to);
  url.value = to;
}
export function back(fallback = '/') {
  const to = backStack.pop();
  if (virtual.on) { url.value = to ?? fallback; return; }
  if (to) history.back(); else go(fallback);
}
addEventListener('popstate', () => { if (!virtual.on) url.value = here(); });
/** Every link inside the portal is a real link: it can be opened in a new tab, and a plain click stays in the page. */
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest?.('a[href^="/"]') as HTMLAnchorElement | null;
  if (!a || a.target || a.hasAttribute('download')) return;
  e.preventDefault();
  go(a.getAttribute('href')!);
});
