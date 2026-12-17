/**
 * Keeps a copy of the app itself in the browser, so it opens with no signal
 * at all: the card, the policy, a half-written claim. The list of files is
 * written into /sw.js by ./build.
 */
export function registerOfflineShell() {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV !== 'production') return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  } catch {}
}
