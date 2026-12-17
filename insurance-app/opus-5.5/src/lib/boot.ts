// Runs before anything is drawn: wires up connectivity, the outbox, syncing
// and the test hooks on window.__app.
import { CATEGORIES } from '../data/seed';
import { isFilm, isWeb } from './env';
import { setSimulatedOffline, startNetWatch } from './net';
import { fileClaim, kick, waiting } from './outbox';
import { storageReady } from './storage';
import { getState, mergeOutbox, rehydrate, setState } from './store';
import { refreshWorld, startPolling } from './sync';

function guessCategory(what: string) {
  const t = (what || '').toLowerCase();
  const pick = (id: string) => CATEGORIES.find((c) => c.id === id)!;
  if (/deer|animal|moose|elk|bear/.test(t)) return pick('car-animal');
  if (/crash|collision|accident|rear.?end|another car/.test(t)) return pick('car-crash');
  if (/windshield|glass/.test(t)) return pick('car-glass');
  if (/boat/.test(t)) return pick('boat-damage');
  if (/water|pipe|leak|flood|heater/.test(t)) return pick('home-water');
  if (/tree|storm|wind|hail|roof/.test(t)) return pick('home-storm');
  if (/fire|smoke/.test(t)) return pick('home-fire');
  if (/theft|stolen|break/.test(t)) return pick('home-theft');
  if (/car|truck|drive/.test(t)) return pick('car-other');
  return undefined;
}

const api = {
  /** Cut the app off from its API (true) or connect it again (false). */
  offline(on: boolean = true) {
    setSimulatedOffline(!!on);
    return !!on;
  },
  /** File a claim the same way the screens do. Resolves once it is kept on this phone. */
  report(input: { what?: string; where?: string; when?: string; note?: string } = {}) {
    const cat = guessCategory(input.what || '');
    const { clientId, saved } = fileClaim({
      what: input.what || 'Something happened',
      title: input.what || cat?.title,
      where: input.where || '',
      when: input.when || new Date().toISOString(),
      whenLabel: input.when,
      note: input.note || '',
      category: cat?.id,
      policyId: cat?.policy,
    });
    return saved.then((ok) => ({ id: clientId, kept: ok, waiting: waiting() }));
  },
  /** How many claims are still to be sent. */
  waiting() {
    return waiting();
  },
  /** For poking around: what the app knows right now. */
  state() {
    const s = getState();
    return { net: s.net, outbox: s.outbox, sent: s.sent, draft: s.draft, claims: s.world.claims.map((c) => c.number + ' ' + c.title) };
  },
};

if (isWeb && typeof window !== 'undefined') {
  (window as any).__app = api;
  // Another tab of the app changed what's on this phone: take its version, so
  // two tabs never overwrite each other's waiting claims.
  window.addEventListener('storage', (e) => {
    if (!e.key || !e.key.startsWith(isFilm ? 'hpfilm:' : 'hp:')) return;
    const key = e.key.slice(e.key.indexOf(':') + 1);
    if (!['outbox', 'local', 'sent', 'draft', 'answered', 'delivered'].includes(key)) return;
    try {
      const value = e.newValue == null ? null : JSON.parse(e.newValue);
      const s = getState();
      if (key === 'outbox') {
        setState({ outbox: mergeOutbox(s.outbox, Array.isArray(value) ? value : [], s.sent, s.delivered) });
        kick();
      } else if (key === 'draft') setState({ draft: value });
      else {
        const merged = { ...(value ?? {}), ...((s as any)[key] ?? {}) };
        setState({ [key]: merged } as any);
        // something was confirmed in the other tab: drop it from ours too
        if (key === 'sent' || key === 'delivered') setState((st) => ({ outbox: mergeOutbox(st.outbox, [], st.sent, st.delivered) }));
      }
    } catch {}
  });
  // Keyboard: Space chooses a radio or flips a switch, as it does in any form.
  window.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Spacebar') return;
    const t = e.target as HTMLElement | null;
    const role = t?.getAttribute?.('role');
    if (role === 'radio' || role === 'switch' || role === 'tab') {
      e.preventDefault();
      t!.click();
    }
  });
  // Keep the app itself on the phone so it opens with no signal.
  try {
    if ('serviceWorker' in navigator && window.isSecureContext) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then(() => navigator.serviceWorker.ready)
          .then((reg) => {
            // hand over what this page already loaded, so it all works offline next time
            setTimeout(() => {
              const urls = performance
                .getEntriesByType('resource')
                .map((r) => r.name)
                .filter((u) => u.startsWith(location.origin) && !u.includes('/api/'));
              reg.active?.postMessage({ type: 'cache', urls: ['/', ...urls] });
            }, 3000);
          })
          .catch(() => {});
      });
    }
  } catch {}
}

storageReady.then(() => {
  if (!isWeb) rehydrate();
  startNetWatch();
  kick();
  refreshWorld();
  startPolling();
});

export default api;
