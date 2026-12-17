import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  apiGet,
  apiPost,
  isForcedOffline,
  isOnline,
  onNetChange,
  setForcedOffline as setForcedOfflineApi,
} from './api';
import { buildBootstrap, seed } from './seed';
import type { Bill, Claim, ClaimDraft, Photo, PaymentResult } from './types';

const KEYS = {
  draft: 'hp-draft-v1',
  queue: 'hp-queue-v1',
  scale: 'hp-text-scale-v1',
  billPaid: 'hp-bill-paid-v1',
  refCount: 'hp-ref-count-v1',
};

export type AppData = ReturnType<typeof buildBootstrap>;

export type FileClaimInput = {
  category: string;
  categoryLabel: string;
  what: string;
  detail?: string;
  where: string;
  when: number;
  whenLabel?: string;
  safety: Claim['safety'];
  people: string[];
  photos: Photo[];
  note?: string;
};

type StoreValue = {
  data: AppData;
  claims: Claim[];
  draft: ClaimDraft | null;
  textScale: number;
  online: boolean;
  forcedOffline: boolean;
  fs: (n: number) => number;
  setForcedOffline: (on: boolean) => void;
  setTextScale: (n: number) => void;
  refresh: () => Promise<void>;
  saveDraft: (d: ClaimDraft | null) => void;
  clearDraft: () => void;
  fileClaim: (input: FileClaimInput) => Promise<Claim>;
  sendNow: (id: string) => Promise<void>;
  sendMessage: (id: string, text: string, photos?: Photo[]) => Promise<void>;
  payBill: (methodId: string) => Promise<PaymentResult>;
  resetDemo: () => Promise<void>;
  waitingCount: () => number;
};

const StoreCtx = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const v = useContext(StoreCtx);
  if (!v) throw new Error('store missing');
  return v;
}

export function uuid(): string {
  const r = () => Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0');
  return `${r()}-${r().slice(0, 4)}-4${r().slice(0, 3)}-a${r().slice(0, 3)}-${r()}${r().slice(0, 4)}`;
}

function mergeClaims(local: Claim[], server: Claim[]): Claim[] {
  const serverById = new Map(server.map((c) => [c.id, c]));
  const out: Claim[] = [];
  for (const c of local) {
    const s = serverById.get(c.id);
    if (s && c.localStatus === 'sent') {
      out.push({ ...s, localStatus: 'sent' });
    } else {
      out.push(c);
    }
  }
  for (const s of server) {
    if (!local.some((c) => c.id === s.id)) out.push(s);
  }
  // most recently active first
  out.sort((a, b) => {
    const at = Math.max(a.createdAt, ...a.messages.map((m) => m.at), 0);
    const bt = Math.max(b.createdAt, ...b.messages.map((m) => m.at), 0);
    return bt - at;
  });
  return out;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => buildBootstrap());
  const [localClaims, setLocalClaims] = useState<Claim[]>([]);
  const [serverClaims, setServerClaims] = useState<Claim[]>([]);
  const [draft, setDraft] = useState<ClaimDraft | null>(null);
  const [textScale, setTextScaleState] = useState(1);
  const [online, setOnline] = useState(() => isOnline());
  const [forcedOffline, setForcedOfflineState] = useState(() => isForcedOffline());

  const localRef = useRef<Claim[]>([]);
  const flushingRef = useRef(false);
  const pollTick = useRef(0);
  const refCountRef = useRef(0);

  localRef.current = localClaims;

  const claims = useMemo(() => mergeClaims(localClaims, serverClaims), [localClaims, serverClaims]);

  const fs = useCallback((n: number) => Math.round(n * textScale), [textScale]);

  const persistQueue = useCallback((list: Claim[]) => {
    const pending = list.filter((c) => c.localStatus === 'queued' || c.localStatus === 'sending');
    AsyncStorage.setItem(KEYS.queue, JSON.stringify(pending)).catch(() => {});
  }, []);

  const patchLocal = useCallback((id: string, patch: Partial<Claim>) => {
    setLocalClaims((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, ...patch } : c));
      persistQueue(next);
      return next;
    });
  }, [persistQueue]);

  const sendClaim = useCallback(
    async (id: string) => {
      const c = localRef.current.find((x) => x.id === id);
      if (!c || c.localStatus === 'sent') return;
      patchLocal(id, { localStatus: 'sending' });
      try {
        await apiPost('/api/claims', {
          id: c.id,
          ref: c.ref,
          category: c.category,
          what: c.what,
          detail: c.detail,
          where: c.where,
          when: c.when,
          whenLabel: c.whenLabel,
          safety: c.safety,
          people: c.people,
          photos: c.photos,
          note: c.note,
          createdAt: c.createdAt,
        });
        patchLocal(id, { localStatus: 'sent' });
        const fetchFresh = () => {
          apiGet<Claim>(`/api/claims/${id}`)
            .then((fresh) => {
              setServerClaims((prev) => {
                const rest = prev.filter((x) => x.id !== fresh.id);
                return [fresh, ...rest];
              });
            })
            .catch(() => {});
        };
        fetchFresh();
        setTimeout(fetchFresh, 4500);
        setTimeout(fetchFresh, 10000);
        // flush any messages that were waiting on this claim
        const withMsgs = localRef.current.find((x) => x.id === id);
        const pendingMsgs = (withMsgs?.messages || []).filter((m) => m.localStatus === 'queued');
        for (const m of pendingMsgs) {
          try {
            const res = await apiPost<{ ok: boolean; claim?: Claim }>(
              `/api/claims/${id}/messages`,
              { text: m.text, photos: m.photos || [] }
            );
            if (res.claim) {
              setServerClaims((prev) => [res.claim!, ...prev.filter((x) => x.id !== res.claim!.id)]);
            }
            setLocalClaims((prev) =>
              prev.map((cc) =>
                cc.id === id
                  ? {
                      ...cc,
                      messages: cc.messages.map((mm) =>
                        mm.id === m.id ? { ...mm, localStatus: 'sent' as const } : mm
                      ),
                    }
                  : cc
              )
            );
          } catch {}
        }
      } catch (e) {
        patchLocal(id, { localStatus: 'queued' });
      }
    },
    [patchLocal]
  );

  const flush = useCallback(async () => {
    if (!isOnline() || flushingRef.current) return;
    const pending = localRef.current.filter(
      (c) => c.localStatus === 'queued' || c.localStatus === 'sending'
    );
    if (pending.length === 0) return;
    flushingRef.current = true;
    try {
      for (const c of pending) {
        await sendClaim(c.id);
      }
    } finally {
      flushingRef.current = false;
    }
  }, [sendClaim]);

  const refresh = useCallback(async () => {
    if (!isOnline()) return;
    try {
      const boot = await apiGet<AppData>('/api/bootstrap');
      setData((prev) => ({
        ...prev,
        company: boot.company ?? prev.company,
        customer: boot.customer ?? prev.customer,
        adjuster: boot.adjuster ?? prev.adjuster,
        policies: boot.policies ?? prev.policies,
        coverage: boot.coverage ?? prev.coverage,
        quickAnswers: boot.quickAnswers ?? prev.quickAnswers,
        bill: boot.bill ?? prev.bill,
      }));
      setServerClaims(boot.claims || []);
    } catch {}
    try {
      const list = await apiGet<Claim[]>('/api/claims');
      if (Array.isArray(list)) setServerClaims(list);
    } catch {}
  }, []);

  // ---- boot: restore persisted state ----
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [draftRaw, queueRaw, scaleRaw, billPaidRaw, refRaw] = await Promise.all([
          AsyncStorage.getItem(KEYS.draft),
          AsyncStorage.getItem(KEYS.queue),
          AsyncStorage.getItem(KEYS.scale),
          AsyncStorage.getItem(KEYS.billPaid),
          AsyncStorage.getItem(KEYS.refCount),
        ]);
        if (!alive) return;
        if (draftRaw) setDraft(JSON.parse(draftRaw));
        if (queueRaw) {
          const q: Claim[] = JSON.parse(queueRaw);
          setLocalClaims(q.map((c) => ({ ...c, localStatus: c.localStatus === 'sending' ? 'queued' : c.localStatus })));
        }
        if (scaleRaw) setTextScaleState(Number(scaleRaw) || 1);
        if (refRaw) refCountRef.current = Number(refRaw) || 0;
        if (billPaidRaw) {
          const paid = JSON.parse(billPaidRaw);
          setData((prev) => ({ ...prev, bill: { ...prev.bill, paid } }));
        }
      } catch {}
      setOnline(isOnline());
      if (isOnline()) {
        refresh();
        flush();
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- connectivity listeners ----
  useEffect(() => {
    const off = onNetChange((o) => {
      setOnline(o);
      if (o) {
        flush();
        refresh();
      }
    });
    const onOnline = () => {
      setOnline(true);
      flush();
      refresh();
    };
    const onOffline = () => setOnline(false);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
    }
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && isOnline()) {
        flush();
        refresh();
      }
    });
    const iv = setInterval(() => {
      if (!isOnline()) return;
      flush();
      pollTick.current += 1;
      if (pollTick.current % 2 === 0) {
        apiGet<Claim[]>('/api/claims')
          .then((list) => {
            if (Array.isArray(list)) setServerClaims(list);
          })
          .catch(() => {});
      }
    }, 5000);
    return () => {
      off();
      clearInterval(iv);
      sub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      }
    };
  }, [flush, refresh]);

  const setForcedOffline = useCallback((on: boolean) => {
    setForcedOfflineState(on);
    setForcedOfflineApi(on);
    setOnline(!on && isOnline());
    if (!on && isOnline()) {
      flush();
      refresh();
    }
  }, [flush, refresh]);

  const setTextScale = useCallback((n: number) => {
    setTextScaleState(n);
    AsyncStorage.setItem(KEYS.scale, String(n)).catch(() => {});
  }, []);

  const saveDraft = useCallback((d: ClaimDraft | null) => {
    setDraft(d);
    if (d) AsyncStorage.setItem(KEYS.draft, JSON.stringify(d)).catch(() => {});
    else AsyncStorage.removeItem(KEYS.draft).catch(() => {});
  }, []);

  const clearDraft = useCallback(() => saveDraft(null), [saveDraft]);

  const fileClaim = useCallback(
    async (input: FileClaimInput): Promise<Claim> => {
      refCountRef.current += 1;
      AsyncStorage.setItem(KEYS.refCount, String(refCountRef.current)).catch(() => {});
      const claim: Claim = {
        id: uuid(),
        ref: `HP-${2472 + refCountRef.current}`,
        category: input.category,
        what: input.what,
        detail: input.detail,
        where: input.where,
        when: input.when,
        whenLabel: input.whenLabel,
        safety: input.safety,
        people: input.people,
        photos: input.photos,
        note: input.note,
        createdAt: Date.now(),
        localStatus: 'queued',
        messages: [],
        adjuster: { name: seed.adjuster.name, initials: seed.adjuster.initials, title: seed.adjuster.title },
      };
      setLocalClaims((prev) => {
        const next = [claim, ...prev];
        persistQueue(next);
        return next;
      });
      localRef.current = [claim, ...localRef.current];
      if (isOnline()) {
        // fire and forget; flush handles failures
        sendClaim(claim.id).catch(() => {});
      }
      return claim;
    },
    [persistQueue, sendClaim]
  );

  const sendNow = useCallback(
    async (id: string) => {
      await sendClaim(id);
    },
    [sendClaim]
  );

  const sendMessage = useCallback(
    async (id: string, text: string, photos?: Photo[]) => {
      const msgId = uuid();
      const msg = { id: msgId, from: 'customer' as const, text, at: Date.now(), photos: photos || [], localStatus: 'queued' as const };
      setLocalClaims((prev) =>
        prev.map((c) => (c.id === id ? { ...c, messages: [...c.messages, msg] } : c))
      );
      // if the claim is already on the server, try to send the message right away
      const claim = localRef.current.find((c) => c.id === id);
      if (claim?.localStatus === 'sent' && isOnline()) {
        try {
          const res = await apiPost<{ ok: boolean; claim?: Claim }>(`/api/claims/${id}/messages`, {
            text,
            photos: photos || [],
          });
          if (res.claim) {
            setServerClaims((prev) => [res.claim!, ...prev.filter((x) => x.id !== res.claim!.id)]);
          }
          setLocalClaims((prev) =>
            prev.map((c) =>
              c.id === id
                ? {
                    ...c,
                    messages: c.messages.map((m) => (m.id === msgId ? { ...m, localStatus: 'sent' as const } : m)),
                  }
                : c
            )
          );
        } catch {}
      }
    },
    []
  );

  const payBill = useCallback(
    async (methodId: string): Promise<PaymentResult> => {
      try {
        const res = await apiPost<PaymentResult>('/api/payments', {
          methodId,
          amount: data.bill.amount,
        });
        if (res.ok) {
          setData((prev) => ({ ...prev, bill: { ...prev.bill, paid: res.receipt } }));
          AsyncStorage.setItem(KEYS.billPaid, JSON.stringify(res.receipt)).catch(() => {});
          refresh();
        }
        return res;
      } catch (e) {
        return {
          ok: false,
          code: 'offline',
          message:
            'Paying needs a signal. Your bill is still here — we\'ll text you a reminder before it\'s due.',
        };
      }
    },
    [data.bill.amount, refresh]
  );

  const resetDemo = useCallback(async () => {
    try {
      await apiPost('/api/reset', {});
    } catch {}
    setLocalClaims([]);
    AsyncStorage.removeItem(KEYS.queue).catch(() => {});
    AsyncStorage.removeItem(KEYS.draft).catch(() => {});
    AsyncStorage.removeItem(KEYS.billPaid).catch(() => {});
    refCountRef.current = 0;
    setData(buildBootstrap());
    setDraft(null);
    if (isOnline()) refresh();
  }, [refresh]);

  const waitingCount = useCallback(() => {
    return localRef.current.filter(
      (c) => c.localStatus === 'queued' || c.localStatus === 'sending'
    ).length;
  }, []);

  const value: StoreValue = {
    data,
    claims,
    draft,
    textScale,
    online,
    forcedOffline,
    fs,
    setForcedOffline,
    setTextScale,
    refresh,
    saveDraft,
    clearDraft,
    fileClaim,
    sendNow,
    sendMessage,
    payBill,
    resetDemo,
    waitingCount,
  };

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}