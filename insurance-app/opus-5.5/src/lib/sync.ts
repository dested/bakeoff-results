// Keeps the copy of the customer's policies, bill and claims on the phone up
// to date, and notices new messages from an adjuster.
import type { World } from '../data/seed';
import { feedback } from './feedback';
import { isFilm } from './env';
import { apiFetch, isOnline, onBackOnline } from './net';
import { getJSON, setJSON } from './storage';
import { getState, persist, setState, showToast } from './store';

let inflight: Promise<void> | null = null;

function adjusterCount(c: World['claims'][number]) {
  return c.messages.filter((m) => m.from === 'adjuster').length;
}

export function refreshWorld(): Promise<void> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const w = await apiFetch<World>('/api/world', { timeout: 10000 });
      const prev = getState();
      const firstLive = prev.worldFrom !== 'live' && Object.keys(prev.seen).length === 0;
      const seen = { ...prev.seen };
      const notified = getJSON<Record<string, number>>('notified', {});
      let fresh: { claimId: string; name: string; text: string } | null = null;
      for (const c of w.claims) {
        const n = adjusterCount(c);
        if (seen[c.id] == null || firstLive) {
          // A claim we haven't seen before: its earlier messages aren't news,
          // unless it was just filed from this phone.
          const fromHere = Object.values(prev.sent).some((x) => x.serverId === c.id);
          seen[c.id] = fromHere ? 0 : n;
        }
        if (n > seen[c.id]) {
          if (prev.currentClaim === c.id) {
            // they're looking at it: no banner, just the little sound of a new message
            seen[c.id] = n;
            if (!firstLive) feedback('message');
          }
          else if ((notified[c.id] ?? 0) < n) {
            // announce each new message once, not again on every launch
            notified[c.id] = n;
            const last = [...c.messages].reverse().find((m) => m.from === 'adjuster');
            if (last) fresh = { claimId: c.id, name: c.adjuster.name, text: last.text };
          }
        }
      }
      setState({ world: w, worldFrom: 'live', worldAt: new Date().toISOString(), seen });
      persist('world');
      persist('seen');
      setJSON('notified', notified);
      if (fresh) {
        feedback('message');
        showToast({ title: `${fresh.name} wrote to you`, text: fresh.text, claimId: fresh.claimId, tone: 'info' }, 9000);
      }
    } catch {
      // keep what we have
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export function markSeen(claimId: string) {
  const s = getState();
  const c = s.world.claims.find((x) => x.id === claimId);
  if (!c) return;
  const n = adjusterCount(c);
  if (s.seen[claimId] !== n) {
    setState({ seen: { ...s.seen, [claimId]: n } });
    persist('seen');
  }
}

export function unreadFor(s: ReturnType<typeof getState>, claimId: string) {
  const c = s.world.claims.find((x) => x.id === claimId);
  if (!c) return 0;
  return Math.max(0, adjusterCount(c) - (s.seen[claimId] ?? adjusterCount(c)));
}

let pollTimer: any = null;
export function startPolling() {
  const tick = () => {
    const visible = typeof document === 'undefined' || document.visibilityState !== 'hidden';
    if (visible && isOnline()) refreshWorld();
    const fast = getState().currentClaim || Object.keys(getState().sent).length;
    pollTimer = setTimeout(tick, getState().currentClaim ? (isFilm ? 700 : 1500) : fast ? (isFilm ? 1000 : 2500) : 8000);
  };
  clearTimeout(pollTimer);
  tick();
  onBackOnline(() => refreshWorld());
}
