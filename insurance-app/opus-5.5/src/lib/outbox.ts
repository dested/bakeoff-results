// The outbox: claims and messages written on this phone wait here until
// Harbor & Pine has confirmed it has them. Each item carries its own id, the
// server ignores an id it has already seen, so an item is delivered exactly
// once even if the app is killed between sending and hearing back.
import { CATEGORIES, type PolicyKind } from '../data/seed';
import { feedback } from './feedback';
import { apiFetch, HttpError, isOnline, OfflineError, onBackOnline } from './net';
import { dropPhoto, photoUri } from './photos';
import { getState, persist, setState, showToast, uid, type LocalClaim, type OutItem } from './store';
import { refreshWorld } from './sync';

let flushing = false;
let again = false;
let retryTimer: any = null;
let backoff = 2000;

export function waiting(): number {
  return getState().outbox.filter((i) => i.kind === 'claim').length;
}

export function kick() {
  clearTimeout(retryTimer);
  if (flushing) {
    again = true;
    return;
  }
  flush();
}

function scheduleRetry() {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(kick, backoff);
  backoff = Math.min(backoff * 2, 60000);
}

async function sendItem(item: OutItem) {
  const s = getState();
  if (item.kind === 'claim') {
    const lc = s.local[item.id];
    if (!lc) return { skip: true };
    const photos = lc.photos.map(photoUri).filter(Boolean);
    const iso = lc.whenISO ?? (isNaN(Date.parse(lc.when)) ? lc.createdAt : new Date(lc.when).toISOString());
    const body = { ...lc, photos, clientId: item.id, createdAt: lc.createdAt, incidentAt: iso };
    const res = await apiFetch<{ claim: any; duplicate: boolean }>('/api/claims', {
      method: 'POST',
      body: JSON.stringify(body),
      timeout: 30000,
    });
    return { claim: res.claim, duplicate: res.duplicate };
  }
  // message
  let claimId = item.claimId;
  if (!claimId && item.claimClientId) claimId = s.sent[item.claimClientId]?.serverId;
  if (!claimId) return { blocked: true };
  const photos = (item.photos || []).map(photoUri).filter(Boolean);
  await apiFetch(`/api/claims/${claimId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ clientId: item.id, text: item.text, photos, claimClientId: item.claimClientId }),
    timeout: 30000,
  });
  return {};
}

async function flush() {
  flushing = true;
  try {
    for (;;) {
      again = false;
      const s = getState();
      const item = s.outbox[0];
      if (!item) break;
      if (!isOnline() && getState().net.simulatedOffline) break;
      if (!getState().net.device) break;
      setState({ sending: item.id });
      try {
        const r: any = await sendItem(item);
        if (r.blocked) {
          // its claim hasn't gone yet: try later
          scheduleRetry();
          break;
        }
        if (r.claim) {
          const sent = { ...getState().sent, [item.id]: { serverId: r.claim.id, number: r.claim.number, sentAt: new Date().toISOString() } };
          setState({ sent });
          await persist('sent');
        }
        if (item.kind === 'message') {
          setState((st) => ({ delivered: { ...st.delivered, [item.id]: new Date().toISOString() } }));
          await persist('delivered');
        }
        setState((st) => ({ outbox: st.outbox.filter((i) => i.id !== item.id) }));
        await persist('outbox');
        backoff = 2000;
        // The company has the photos now: free the space on the phone (it shows its copies from now on).
        const sentPhotos = item.kind === 'claim' ? (getState().local[item.id]?.photos ?? []) : (item.photos ?? []);
        setTimeout(() => sentPhotos.forEach((id) => dropPhoto(id)), 15000);
        if (r.claim && !r.duplicate) {
          feedback('sent');
          showToast({
            title: 'Your claim was sent',
            text: `Claim ${r.claim.number}. ${r.claim.adjuster?.name ?? 'Your adjuster'} has it now.`,
            claimId: r.claim.id,
            tone: 'good',
          });
        }
        refreshWorld();
      } catch (e: any) {
        // Every failure is retried, gently: a claim is never given up on.
        setState((st) => ({
          outbox: st.outbox.map((i) => (i.id === item.id ? { ...i, attempts: i.attempts + 1, lastError: e?.message ?? 'failed' } : i)),
        }));
        persist('outbox');
        if (!(e instanceof OfflineError) || getState().net.device) scheduleRetry();
        break;
      }
    }
  } finally {
    flushing = false;
    setState({ sending: null });
    if (again) kick();
  }
}

export type NewClaim = {
  what: string;
  where?: string;
  when?: string;
  whenISO?: string;
  whenLabel?: string;
  note?: string;
  title?: string;
  category?: string;
  policyId?: PolicyKind;
  source?: string;
  photos?: string[];
  safe?: string;
  others?: string;
  othersDetail?: string;
  drivable?: string;
  coords?: { lat: number; lng: number };
};

/** Files a claim: keeps it on the phone first, then sends it when it can. */
export function fileClaim(input: NewClaim): { clientId: string; saved: Promise<boolean> } {
  const clientId = uid('claim');
  const cat = CATEGORIES.find((c) => c.id === input.category);
  const createdAt = new Date().toISOString();
  const lc: LocalClaim = {
    clientId,
    createdAt,
    title: input.title || cat?.title || input.what || 'Something happened',
    what: input.what || cat?.title || 'Something happened',
    where: input.where || '',
    when: input.when || createdAt,
    whenISO: input.whenISO,
    whenLabel: input.whenLabel,
    note: input.note || '',
    category: input.category,
    policyId: input.policyId || cat?.policy,
    source: input.source,
    photos: input.photos || [],
    safe: input.safe,
    others: input.others,
    othersDetail: input.othersDetail,
    drivable: input.drivable,
    coords: input.coords,
  };
  const item: OutItem = { id: clientId, kind: 'claim', createdAt, attempts: 0 };
  setState((s) => ({ local: { ...s.local, [clientId]: lc }, outbox: [...s.outbox, item] }));
  const saved = (async () => {
    const a = await persist('local');
    const b = await persist('outbox');
    return a && b;
  })();
  saved.then(() => kick());
  return { clientId, saved };
}

export function sendMessage(opts: { claimId?: string; claimClientId?: string; text: string; photos?: string[] }) {
  const id = uid('msg');
  const item: OutItem = {
    id,
    kind: 'message',
    createdAt: new Date().toISOString(),
    attempts: 0,
    claimId: opts.claimId,
    claimClientId: opts.claimClientId,
    text: opts.text,
    photos: opts.photos || [],
  };
  setState((s) => ({ outbox: [...s.outbox, item] }));
  persist('outbox').then(() => kick());
  return id;
}

onBackOnline(() => {
  backoff = 2000;
  kick();
});
