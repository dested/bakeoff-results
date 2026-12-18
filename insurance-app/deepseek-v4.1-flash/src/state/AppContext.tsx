import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import {
  CATEGORY_META,
  buildBill,
  buildPayloadFromInput,
  buildSeedData,
  emptyDraft,
  outboxItemFromPayload,
} from '@/data/seed';
import { api, ApiError, NetworkError } from '@/lib/api';
import {
  approveHomeQuote,
  claimFromOutbox,
  draftToPayload,
} from '@/lib/claims';
import { makeId } from '@/lib/format';
import {
  attachBrowserNetListeners,
  isOnline,
  netState,
  setForcedOfflineMemory,
  subscribeNet,
} from '@/lib/net';
import { clearStoredData, loadDataAsync, loadDataSync, saveData } from '@/lib/storage';
import type {
  AppData,
  Claim,
  ClaimPayload,
  Draft,
  Message,
  OutboxItem,
  Payment,
  SampleKey,
  TextSize,
} from '@/lib/types';

type ReportInput = Record<string, unknown>;

type AppContextValue = {
  ready: boolean;
  data: AppData;
  claims: Claim[];
  outbox: OutboxItem[];
  draft: Draft | null;
  textSize: TextSize;
  online: boolean;
  syncing: boolean;
  payment: Payment | null;
  bill: ReturnType<typeof buildBill>;
  justSentId: string | null;
  setTextSize: (size: TextSize) => void;
  updateDraft: (patch: Partial<Draft>) => void;
  ensureDraft: () => void;
  clearDraft: () => void;
  submitDraft: () => { id: string; online: boolean } | null;
  approveClaim: (claimId: string) => void;
  markClaimRead: (claimId: string) => void;
  sendMessage: (
    claimId: string,
    body: string,
    photo?: { sampleKey?: SampleKey; uri?: string; caption?: string },
  ) => void;
  payBill: (
    methodId: string,
    card?: { number: string; expiry: string; cvc: string; name: string },
  ) => Promise<{
    ok: boolean;
    code?: string;
    message?: string;
    receipt?: { confirmation: string; paidAt: string; amount: number; methodLabel: string };
  }>;
  setOffline: (on: boolean) => void;
  flushOutbox: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

function isFilmMode(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('film') === '1';
  } catch {
    return false;
  }
}

function initialWebOrSeed(): AppData {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    // The film always opens on the same fresh morning, even if the app was used earlier.
    if (isFilmMode() && !(window as any).__hpFilmBooted) {
      (window as any).__hpFilmBooted = true;
      clearStoredData();
    }
  }
  return loadDataSync() ?? buildSeedData();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const bootRef = useRef<AppData | null>(null);
  if (!bootRef.current) {
    bootRef.current = initialWebOrSeed();
    // Make the persisted "cut off from API" state take effect before first render.
    netState.forcedOffline = bootRef.current.forcedOffline;
  }
  const [data, setData] = useState<AppData>(bootRef.current);
  const dataRef = useRef<AppData>(data);
  const [ready, setReady] = useState<boolean>(Platform.OS === 'web');
  const readyRef = useRef<boolean>(ready);
  const [online, setOnlineState] = useState<boolean>(() => isOnline());
  const [syncing, setSyncing] = useState(false);
  const [justSentId, setJustSentId] = useState<string | null>(null);
  const flushingRef = useRef(false);
  const rerunRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const bill = useMemo(() => buildBill(new Date()), []);

  const commit = useCallback((updater: AppData | ((prev: AppData) => AppData)) => {
    const prev = dataRef.current;
    const next = typeof updater === 'function' ? (updater as (p: AppData) => AppData)(prev) : updater;
    if (next === prev) return;
    dataRef.current = next;
    saveData(next);
    setData(next);
  }, []);

  const refreshOnline = useCallback(() => {
    const next = isOnline();
    setOnlineState((old) => (old === next ? old : next));
    return next;
  }, []);

  const clearRetry = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const flushRef = useRef<() => Promise<void>>(async () => undefined);

  const scheduleRetry = useCallback(() => {
    if (retryTimerRef.current) return;
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      if (isOnline()) void flushRef.current();
    }, 4500);
  }, []);

  const flushOutbox = useCallback(async () => {
    if (!readyRef.current) return;
    if (flushingRef.current) {
      rerunRef.current = true;
      return;
    }
    if (!isOnline()) {
      refreshOnline();
      return;
    }
    flushingRef.current = true;
    setSyncing(true);
    clearRetry();
    try {
      let guard = 0;
      while (guard < 25) {
        guard += 1;
        if (!isOnline()) break;
        const current = dataRef.current;
        const item = current.outbox[0];
        if (!item) break;
        try {
          const res = await api.flushOutboxItem(item);
          const reply = res?.claim?.adjusterReply;
          const receivedAt = res?.claim?.receivedAt || reply?.at || new Date().toISOString();
          const rich = claimFromOutbox(
            item,
            {
              author: reply?.author || 'Daniel',
              body: reply?.body || '',
              at: reply?.at || receivedAt,
            },
            new Date(),
          );
          commit((prev) => {
            if (!prev.outbox.some((o) => o.id === item.id)) return prev;
            const nextOutbox = prev.outbox.filter((o) => o.id !== item.id);
            const exists = prev.claims.some((c) => c.id === rich.id);
            const nextClaims = exists
              ? prev.claims.map((c) => (c.id === rich.id ? { ...rich, unread: true } : c))
              : [rich, ...prev.claims];
            return { ...prev, outbox: nextOutbox, claims: nextClaims };
          });
          if (mountedRef.current) setJustSentId(item.id);
        } catch (err: any) {
          const isClientError =
            err instanceof ApiError &&
            err.status >= 400 &&
            err.status < 500 &&
            err.status !== 408 &&
            err.status !== 429;
          commit((prev) => ({
            ...prev,
            outbox: prev.outbox.map((o) =>
              o.id === item.id
                ? {
                    ...o,
                    attempts: o.attempts + 1,
                    lastError: err?.message || 'Could not send',
                  }
                : o,
            ),
          }));
          if (!isClientError) {
            scheduleRetry();
          }
          break;
        }
      }

      // Retry any queued thread messages once the outbox is empty.
      if (isOnline()) {
        const pendingMessages: { claimId: string; message: Message }[] = [];
        for (const c of dataRef.current.claims) {
          for (const m of c.messages) {
            if (m.from === 'you' && m.pending) pendingMessages.push({ claimId: c.id, message: m });
          }
        }
        for (const pm of pendingMessages) {
          if (!isOnline()) break;
          try {
            await api.sendMessage(pm.claimId, {
              id: pm.message.id,
              body: pm.message.body,
              at: pm.message.at,
            });
            commit((prev) => ({
              ...prev,
              claims: prev.claims.map((c) =>
                c.id === pm.claimId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === pm.message.id ? { ...m, pending: false } : m,
                      ),
                    }
                  : c,
              ),
            }));
          } catch {
            break;
          }
        }
      }
    } finally {
      flushingRef.current = false;
      if (mountedRef.current) setSyncing(false);
      refreshOnline();
      if (rerunRef.current) {
        rerunRef.current = false;
        if (isOnline()) {
          setTimeout(() => {
            void flushRef.current();
          }, 60);
        }
      } else if (isOnline() && dataRef.current.outbox.length > 0) {
        scheduleRetry();
      }
    }
  }, [clearRetry, commit, refreshOnline, scheduleRetry]);

  flushRef.current = flushOutbox;

  // Hydrate on native.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let cancelled = false;
    (async () => {
      const loaded = await loadDataAsync();
      if (cancelled) return;
      if (loaded) {
        netState.forcedOffline = loaded.forcedOffline;
        dataRef.current = loaded;
        setData(loaded);
      }
      readyRef.current = true;
      setReady(true);
      const nowOnline = refreshOnline();
      if (nowOnline) void flushRef.current();
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshOnline]);

  // Listen for browser connectivity + our forced offline switch.
  useEffect(() => {
    mountedRef.current = true;
    const detach = attachBrowserNetListeners();
    const unsubscribe = subscribeNet(() => {
      const nowOnline = refreshOnline();
      if (nowOnline) {
        void flushRef.current();
      }
    });
    if (readyRef.current && isOnline()) {
      const t = setTimeout(() => {
        void flushRef.current();
      }, 80);
      return () => {
        mountedRef.current = false;
        clearTimeout(t);
        unsubscribe();
        detach();
        clearRetry();
      };
    }
    return () => {
      mountedRef.current = false;
      unsubscribe();
      detach();
      clearRetry();
    };
  }, [clearRetry, refreshOnline]);

  const setOffline = useCallback(
    (on: boolean) => {
      const forced = !!on;
      setForcedOfflineMemory(forced);
      commit((prev) => (prev.forcedOffline === forced ? prev : { ...prev, forcedOffline: forced }));
      const nowOnline = refreshOnline();
      if (nowOnline) {
        void flushRef.current();
      }
    },
    [commit, refreshOnline],
  );

  const setTextSize = useCallback(
    (size: TextSize) => {
      commit((prev) => ({ ...prev, textSize: size }));
    },
    [commit],
  );

  const ensureDraft = useCallback(() => {
    commit((prev) => (prev.draft ? prev : { ...prev, draft: emptyDraft() }));
  }, [commit]);

  const updateDraft = useCallback(
    (patch: Partial<Draft>) => {
      const now = new Date();
      commit((prev) => {
        const base: Draft = prev.draft ?? emptyDraft(now)!;
        const next: Draft = { ...base, ...patch, updatedAt: now.toISOString() };
        if (patch.category && patch.category !== base.category) {
          if (patch.where === undefined) {
            next.where = CATEGORY_META[patch.category].whereDefault;
          }
          if (patch.what === undefined) next.what = undefined;
        }
        if (patch.whenChoice === 'now' || patch.whenChoice === 'today') {
          next.whenIso = now.toISOString();
          next.whenLabel = patch.whenChoice === 'now' ? 'Just now' : 'Earlier today';
        }
        if (patch.whenChoice === 'other' && patch.whenIso === undefined) {
          next.whenIso = base.whenIso || now.toISOString();
        }
        return { ...prev, draft: next };
      });
    },
    [commit],
  );

  const clearDraft = useCallback(() => {
    commit((prev) => (prev.draft ? { ...prev, draft: null } : prev));
  }, [commit]);

  const enqueuePayload = useCallback(
    (payload: ClaimPayload): OutboxItem => {
      const item = outboxItemFromPayload(payload);
      commit((prev) => {
        if (prev.outbox.some((o) => o.id === item.id)) return prev;
        return { ...prev, outbox: [...prev.outbox, item] };
      });
      return item;
    },
    [commit],
  );

  const submitDraft = useCallback((): { id: string; online: boolean } | null => {
    const draft = dataRef.current.draft;
    if (!draft || !draft.category || !draft.what) return null;
    const now = new Date();
    const payload = draftToPayload(draft, now);
    const snapshot = { ...draft, updatedAt: now.toISOString() };
    const item = { ...outboxItemFromPayload(payload), snapshot } as OutboxItem;
    commit((prev) => {
      if (prev.outbox.some((o) => o.id === payload.id)) return prev;
      return { ...prev, draft: null, outbox: [...prev.outbox, item] };
    });
    const onlineNow = isOnline();
    if (onlineNow) void flushRef.current();
    return { id: payload.id, online: onlineNow };
  }, [commit]);

  const reportProgrammatic = useCallback(
    (input: ReportInput = {}) => {
      const now = new Date();
      const payload = buildPayloadFromInput(input || {}, now);
      enqueuePayload(payload);
      if (isOnline()) void flushRef.current();
      return { id: payload.id, waiting: dataRef.current.outbox.length };
    },
    [enqueuePayload],
  );

  const approveClaim = useCallback(
    (claimId: string) => {
      const claim = dataRef.current.claims.find((c) => c.id === claimId);
      if (!claim) return;
      const updated = approveHomeQuote(claim, new Date());
      commit((prev) => ({
        ...prev,
        claims: prev.claims.map((c) => (c.id === claimId ? updated : c)),
      }));
      if (isOnline()) {
        api.approveClaim(claimId).catch(() => undefined);
      }
    },
    [commit],
  );

  const markClaimRead = useCallback(
    (claimId: string) => {
      commit((prev) => {
        const target = prev.claims.find((c) => c.id === claimId);
        if (!target || !target.unread) return prev;
        return {
          ...prev,
          claims: prev.claims.map((c) => (c.id === claimId ? { ...c, unread: false } : c)),
        };
      });
    },
    [commit],
  );

  const sendMessage = useCallback(
    (
      claimId: string,
      body: string,
      photo?: { sampleKey?: SampleKey; uri?: string; caption?: string },
    ) => {
      const hasPhoto = !!(photo?.sampleKey || photo?.uri);
      const clean = body.trim() || (hasPhoto ? 'Photo attached' : '');
      if (!clean) return;
      const at = new Date().toISOString();
      const message: Message = {
        id: makeId('m'),
        from: 'you',
        author: 'You',
        body: clean,
        at,
        ...(hasPhoto
          ? {
              photoKey: photo?.sampleKey,
              photoUri: photo?.uri,
              photoCaption: photo?.caption || 'Photo from you',
            }
          : {}),
        pending: !isOnline(),
      };
      commit((prev) => ({
        ...prev,
        claims: prev.claims.map((c) =>
          c.id === claimId ? { ...c, messages: [...c.messages, message] } : c,
        ),
      }));
      if (isOnline()) {
        api
          .sendMessage(claimId, { id: message.id, body: message.body, at })
          .then(() => {
            commit((prev) => ({
              ...prev,
              claims: prev.claims.map((c) =>
                c.id === claimId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === message.id ? { ...m, pending: false } : m,
                      ),
                    }
                  : c,
              ),
            }));
          })
          .catch(() => {
            // stays pending and will be retried when signal returns
          });
      }
    },
    [commit],
  );

  const payBill = useCallback(
    async (
      methodId: string,
      card?: { number: string; expiry: string; cvc: string; name: string },
    ) => {
      try {
        const res = await api.payBill({ amount: bill.amount, methodId, card });
        if (res.ok && res.receipt) {
          commit((prev) => ({ ...prev, payment: res.receipt as Payment }));
        }
        return res;
      } catch (err: any) {
        if (err instanceof NetworkError) {
          return {
            ok: false,
            code: 'offline',
            message: "You'll need a signal to pay. Nothing was charged.",
          };
        }
        if (err instanceof ApiError) {
          return { ok: false, code: err.code, message: err.message };
        }
        return {
          ok: false,
          code: 'error',
          message: 'Something went wrong on our side. Nothing was charged. Please try again.',
        };
      }
    },
    [bill.amount, commit],
  );

  // Expose the test / film bridge on web.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const bridge = {
      offline(on: boolean) {
        setOffline(!!on);
      },
      report(input: ReportInput) {
        return reportProgrammatic(input || {});
      },
      waiting() {
        return dataRef.current.outbox.length;
      },
    };
    (window as any).__app = bridge;
    return () => {
      if ((window as any).__app === bridge) {
        delete (window as any).__app;
      }
    };
  }, [reportProgrammatic, setOffline]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      data,
      claims: data.claims,
      outbox: data.outbox,
      draft: data.draft,
      textSize: data.textSize,
      online,
      syncing,
      payment: data.payment,
      bill,
      justSentId,
      setTextSize,
      updateDraft,
      ensureDraft,
      clearDraft,
      submitDraft,
      approveClaim,
      markClaimRead,
      sendMessage,
      payBill,
      setOffline,
      flushOutbox,
    }),
    [
      ready,
      data,
      online,
      syncing,
      bill,
      justSentId,
      setTextSize,
      updateDraft,
      ensureDraft,
      clearDraft,
      submitDraft,
      approveClaim,
      markClaimRead,
      sendMessage,
      payBill,
      setOffline,
      flushOutbox,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
