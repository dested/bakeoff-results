// Is the app connected to Harbor & Pine? Combines the phone's own network
// state, whether the API actually answers, and the test switch
// window.__app.offline(on), which cuts the app off from its API.
import NetInfo from '@react-native-community/netinfo';
import { apiBase, isFilm } from './env';
import { filmClockOffset } from './filmclock';
import { getItem, setItem, setJSON } from './storage';
import { getState, setState, useStore } from './store';

export class OfflineError extends Error {
  constructor(msg = 'No connection') {
    super(msg);
    this.name = 'OfflineError';
  }
}

export class HttpError extends Error {
  status: number;
  body: any;
  constructor(status: number, body: any) {
    super(`HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

let household: string | null = null;
/** Which copy of the account the API should use. Read after storage is ready (phones load it asynchronously). */
export function householdId(): string {
  if (household) return household;
  household = isFilm ? null : getItem('household');
  if (!household) {
    household = (isFilm ? 'film-' : 'h-') + Math.random().toString(36).slice(2, 12);
    if (!isFilm) setItem('household', household);
  }
  return household;
}

export function isOnline() {
  const n = getState().net;
  return !n.simulatedOffline && n.device && n.reachable;
}

/** Whether we should even try the network right now. */
function mayTry() {
  const n = getState().net;
  return !n.simulatedOffline && n.device;
}

const onlineListeners = new Set<() => void>();
export function onBackOnline(fn: () => void) {
  onlineListeners.add(fn);
  return () => onlineListeners.delete(fn);
}

function setNet(patch: Partial<ReturnType<typeof getState>['net']>) {
  const before = isOnline();
  setState((s) => ({ net: { ...s.net, ...patch } }));
  const after = isOnline();
  if (!before && after) {
    setState((s) => ({ net: { ...s.net, backAt: Date.now() } }));
    onlineListeners.forEach((f) => f());
  }
}

export function setSimulatedOffline(on: boolean) {
  setJSON('simOffline', !!on);
  setNet({ simulatedOffline: !!on, reachable: on ? getState().net.reachable : true });
  if (!on) ping();
}

export async function apiFetch<T = any>(path: string, init: RequestInit & { timeout?: number } = {}): Promise<T> {
  if (!mayTry()) throw new OfflineError();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init.timeout ?? 15000);
  let res: Response;
  try {
    res = await fetch(apiBase() + path, {
      ...init,
      signal: ctrl.signal,
      headers: {
        'content-type': 'application/json',
        'x-household': householdId(),
        ...(isFilm ? { 'x-clock-offset': String(filmClockOffset) } : {}),
        ...(init.headers || {}),
      },
    });
  } catch (e) {
    clearTimeout(timer);
    if (getState().net.reachable) setNet({ reachable: false });
    throw new OfflineError('Could not reach Harbor & Pine');
  }
  clearTimeout(timer);
  // The switch may have been flipped while the request was in flight.
  if (getState().net.simulatedOffline) throw new OfflineError();
  if (!getState().net.reachable) setNet({ reachable: true, lastOkAt: new Date().toISOString() });
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) throw new HttpError(res.status, body);
  return body as T;
}

let pingTimer: any = null;
let pingDelay = 3000;
/** Checks whether the API answers. Keeps checking, gently, while it doesn't. */
export async function ping() {
  clearTimeout(pingTimer);
  if (!mayTry()) return;
  setNet({ checking: true });
  try {
    await apiFetch('/api/health', { timeout: 6000 });
    pingDelay = 3000;
    setNet({ checking: false, reachable: true });
  } catch {
    setNet({ checking: false });
    pingDelay = Math.min(pingDelay * 1.6, 30000);
    pingTimer = setTimeout(ping, pingDelay);
  }
}

export function startNetWatch() {
  try {
    NetInfo.addEventListener((s) => {
      const device = s.isConnected !== false;
      if (device !== getState().net.device) {
        setNet({ device });
        if (device) ping();
      }
    });
  } catch {}
  ping();
}

export type SignalState = 'online' | 'offline' | 'unreachable';
export function useSignal(): SignalState {
  return useStore((s) => {
    if (s.net.simulatedOffline || !s.net.device) return 'offline';
    if (!s.net.reachable) return 'unreachable';
    return 'online';
  });
}
