import { Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { createOfflineFallbackData, inferAssetFromIncident } from '@/src/data/fallbackSeed';
import { apiRequest, OfflineError, setApiCutoffChecker, setApiSessionId } from '@/src/services/api';
import {
  clearFilmStorage,
  hydrateNativeStorage,
  readStorageSync,
  removeStorageSync,
  setFilmStorageIsolation,
  writeStorageSync,
} from '@/src/services/storage';
import { soundEngine } from '@/src/services/sound';
import type {
  BillingState,
  ClaimDraft,
  ClaimPhotoItem,
  ClaimRecord,
  CoverageScenario,
  CustomerProfile,
  QueuedClaim,
  QueuedMessage,
  ReportClaimInput,
} from '@/src/types/domain';
import type { TextScalePreset } from '@/src/theme/tokens';

const STORAGE_KEYS = {
  outbox: 'outbox_claims_v1',
  messageOutbox: 'outbox_messages_v1',
  draft: 'claim_draft_v1',
  cachedClaims: 'cached_claims_v1',
  cachedBilling: 'cached_billing_v1',
  textScale: 'text_scale_v1',
};

export interface SyncBannerState {
  kind: 'idle' | 'offline' | 'queued' | 'sending' | 'synced';
  title: string;
  detail: string;
  claimNumber?: string;
}

export interface EngineSnapshot {
  hydrated: boolean;
  filmMode: boolean;
  isOffline: boolean;
  forcedOffline: boolean;
  networkOffline: boolean;
  isSyncing: boolean;
  customer: CustomerProfile;
  policies: ReturnType<typeof createOfflineFallbackData>['policies'];
  coverageScenarios: CoverageScenario[];
  claims: ClaimRecord[];
  outbox: QueuedClaim[];
  messageOutbox: QueuedMessage[];
  draft: ClaimDraft | null;
  billing: BillingState;
  textScale: TextScalePreset;
  syncBanner: SyncBannerState | null;
  lastArrivedClaimId: string | null;
}

type Listener = (snapshot: EngineSnapshot) => void;

function detectInitialFilmMode(): boolean {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('film') === '1';
    } catch {
      return false;
    }
  }
  return false;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

class OfflineFirstEngine {
  private listeners = new Set<Listener>();
  private state: EngineSnapshot;
  private syncInFlight = false;
  private syncQueuedAgain = false;
  private bootStarted = false;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private bannerClearTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const filmMode = detectInitialFilmMode();
    if (filmMode) {
      setFilmStorageIsolation(true);
      clearFilmStorage();
      setApiSessionId(`film-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    }

    const fallback = createOfflineFallbackData(new Date());
    const initialOutbox = readStorageSync<QueuedClaim[]>(STORAGE_KEYS.outbox, []).map((item) => ({
      ...item,
      syncState: 'waiting' as const,
    }));
    const initialMessageOutbox = readStorageSync<QueuedMessage[]>(STORAGE_KEYS.messageOutbox, []);
    const initialDraft = readStorageSync<ClaimDraft | null>(STORAGE_KEYS.draft, null);
    const cachedClaims = readStorageSync<ClaimRecord[] | null>(STORAGE_KEYS.cachedClaims, null);
    const cachedBilling = readStorageSync<BillingState | null>(STORAGE_KEYS.cachedBilling, null);
    const savedTextScale = readStorageSync<TextScalePreset>(STORAGE_KEYS.textScale, 'standard');

    const browserOffline =
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.onLine === false;

    this.state = {
      hydrated: Platform.OS === 'web',
      filmMode,
      isOffline: browserOffline,
      forcedOffline: false,
      networkOffline: browserOffline,
      isSyncing: false,
      customer: fallback.customer,
      policies: fallback.policies,
      coverageScenarios: fallback.coverageScenarios,
      claims: cachedClaims && cachedClaims.length > 0 ? cachedClaims : fallback.claims,
      outbox: initialOutbox,
      messageOutbox: initialMessageOutbox,
      draft: initialDraft,
      billing: cachedBilling || fallback.billing,
      textScale: savedTextScale,
      syncBanner: null,
      lastArrivedClaimId: null,
    };

    setApiCutoffChecker(() => this.state.isOffline);
    this.attachWindowBridge();
  }

  private attachWindowBridge() {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const bridge = {
      offline: (on: boolean) => this.setForcedOffline(Boolean(on)),
      report: (input: ReportClaimInput) => this.reportClaim(input),
      waiting: () => this.getWaitingCount(),
      sync: () => this.syncOutbox(),
      getState: () => ({
        isOffline: this.state.isOffline,
        waiting: this.state.outbox.length,
        claimsCount: this.state.claims.length,
        draftStep: this.state.draft?.step ?? null,
      }),
    };
    (window as unknown as { __app?: typeof bridge }).__app = bridge;
  }

  public getSnapshot(): EngineSnapshot {
    return this.state;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    // Recompute derived offline flag cleanly
    const snapshot = { ...this.state };
    this.state = snapshot;
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  public getWaitingCount(): number {
    return this.state.outbox.length;
  }

  public async start() {
    if (this.bootStarted) return;
    this.bootStarted = true;

    // Hydrate AsyncStorage on native first
    if (Platform.OS !== 'web') {
      await hydrateNativeStorage(Object.values(STORAGE_KEYS));
      const outbox = readStorageSync<QueuedClaim[]>(STORAGE_KEYS.outbox, []).map((item) => ({
        ...item,
        syncState: 'waiting' as const,
      }));
      const messageOutbox = readStorageSync<QueuedMessage[]>(STORAGE_KEYS.messageOutbox, []);
      const draft = readStorageSync<ClaimDraft | null>(STORAGE_KEYS.draft, null);
      const cachedClaims = readStorageSync<ClaimRecord[] | null>(STORAGE_KEYS.cachedClaims, null);
      const cachedBilling = readStorageSync<BillingState | null>(STORAGE_KEYS.cachedBilling, null);
      const textScale = readStorageSync<TextScalePreset>(STORAGE_KEYS.textScale, 'standard');

      this.state = {
        ...this.state,
        hydrated: true,
        outbox,
        messageOutbox,
        draft,
        claims: cachedClaims && cachedClaims.length > 0 ? cachedClaims : this.state.claims,
        billing: cachedBilling || this.state.billing,
        textScale,
      };
      this.emit();
    }

    // Monitor OS/Browser connectivity
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', this.handleBrowserOnline);
      window.addEventListener('offline', this.handleBrowserOffline);
    } else {
      NetInfo.addEventListener((net) => {
        const off = net.isConnected === false;
        if (off !== this.state.networkOffline) {
          this.state.networkOffline = off;
          this.state.isOffline = this.state.forcedOffline || this.state.networkOffline;
          this.emit();
          if (!this.state.isOffline) {
            this.syncOutbox();
            this.refreshBootstrap();
          }
        }
      });
    }

    // Boot refresh + immediate auto-sync of any offline claims that survived app kill!
    if (!this.state.isOffline) {
      await this.refreshBootstrap();
      if (this.state.outbox.length > 0 || this.state.messageOutbox.length > 0) {
        await this.syncOutbox();
      }
    }

    // Periodic live check for adjuster messages & retry queued claims if back online
    this.pollTimer = setInterval(() => {
      if (this.state.isOffline) return;
      if (this.state.outbox.length > 0 || this.state.messageOutbox.length > 0) {
        this.syncOutbox();
      } else {
        this.refreshClaimsQuietly();
      }
    }, 1500);
  }

  private handleBrowserOnline = () => {
    this.state.networkOffline = false;
    this.state.isOffline = this.state.forcedOffline || this.state.networkOffline;
    this.emit();
    if (!this.state.isOffline) {
      this.syncOutbox();
      this.refreshBootstrap();
    }
  };

  private handleBrowserOffline = () => {
    this.state.networkOffline = true;
    this.state.isOffline = true;
    this.emit();
  };

  public setForcedOffline(on: boolean): boolean {
    const prevOffline = this.state.isOffline;
    this.state.forcedOffline = Boolean(on);
    this.state.isOffline = this.state.forcedOffline || this.state.networkOffline;
    if (this.state.isOffline && !prevOffline) {
      soundEngine.playCalmAlert();
    }
    this.emit();

    if (!this.state.isOffline) {
      // Signal is back! Automatically flush queued claims & messages by itself!
      if (this.state.outbox.length > 0 || this.state.messageOutbox.length > 0) {
        this.syncOutbox();
      } else {
        this.refreshClaimsQuietly();
      }
    }
    return this.state.isOffline;
  }

  public setTextScale(preset: TextScalePreset) {
    this.state.textScale = preset;
    writeStorageSync(STORAGE_KEYS.textScale, preset);
    this.emit();
  }

  public saveDraft(draft: ClaimDraft | null) {
    this.state.draft = draft;
    if (draft) {
      writeStorageSync(STORAGE_KEYS.draft, draft);
    } else {
      removeStorageSync(STORAGE_KEYS.draft);
    }
    this.emit();
  }

  public clearDraft() {
    this.saveDraft(null);
  }

  private showTemporarySyncedBanner(claimNumber: string) {
    if (this.bannerClearTimer) clearTimeout(this.bannerClearTimer);
    this.state.syncBanner = {
      kind: 'synced',
      title: `Claim ${claimNumber} sent & received`,
      detail: 'Harbor & Pine has your report and assigned Dan Kowalski.',
      claimNumber,
    };
    this.emit();
    this.bannerClearTimer = setTimeout(() => {
      if (this.state.syncBanner?.kind === 'synced') {
        this.state.syncBanner = null;
        this.emit();
      }
    }, 9000);
  }

  // Unified claim filing path used by BOTH the Claim Wizard UI and window.__app.report(...)
  public reportClaim(input: ReportClaimInput): Promise<{
    queued: boolean;
    clientClaimId: string;
    claim?: ClaimRecord;
  }> {
    const what = String(input?.what || 'Incident reported').trim() || 'Incident reported';
    const where = String(input?.where || 'County Rd 12, near Birch Point — Cedar Bay').trim();
    const when = String(input?.when || 'Just now').trim();
    const note = String(input?.note || '').trim();
    const inferred = inferAssetFromIncident(what, note);

    const clientClaimId = generateId('clm');
    const queuedItem: QueuedClaim = {
      clientClaimId,
      what,
      where,
      when,
      note,
      safe: input?.safe !== false,
      anyoneElse: Boolean(input?.anyoneElse),
      otherPartyInfo: input?.otherPartyInfo || '',
      drivable: typeof input?.drivable === 'boolean' ? input.drivable : null,
      policyId: input?.policyId || inferred.policyId,
      assetName: input?.assetName || inferred.assetName,
      category: input?.category || inferred.category,
      photos: Array.isArray(input?.photos) ? input.photos : [],
      createdAt: new Date().toISOString(),
      syncState: 'waiting',
      lastError: null,
    };

    // SYNCHRONOUS durable enqueue BEFORE any async work:
    // Guarantees waiting() immediately returns +1 AND survives instant tab/app kill!
    this.state.outbox = [queuedItem, ...this.state.outbox];
    writeStorageSync(STORAGE_KEYS.outbox, this.state.outbox);
    this.clearDraft();

    if (this.state.isOffline) {
      soundEngine.playOfflineSaved();
      this.state.syncBanner = {
        kind: 'queued',
        title: 'Saved on your phone · Waiting for signal',
        detail: 'Your claim is safely stored and will send by itself as soon as signal returns.',
      };
      this.emit();
      return Promise.resolve({ queued: true, clientClaimId });
    }

    this.emit();

    return this.syncOutbox().then((syncedClaims) => {
      const matched = syncedClaims.find((c) => c.clientClaimId === clientClaimId);
      if (matched) {
        return { queued: false, clientClaimId, claim: matched };
      }
      // Network might have failed mid-attempt — safely stays in outbox!
      return { queued: true, clientClaimId };
    });
  }

  public async syncOutbox(): Promise<ClaimRecord[]> {
    if (this.state.isOffline) return [];
    if (this.syncInFlight) {
      this.syncQueuedAgain = true;
      return [];
    }

    this.syncInFlight = true;
    const syncedNow: ClaimRecord[] = [];

    try {
      if (this.state.outbox.length > 0) {
        this.state.isSyncing = true;
        this.state.outbox = this.state.outbox.map((item) => ({ ...item, syncState: 'sending' }));
        this.state.syncBanner = {
          kind: 'sending',
          title: 'Signal is back · Sending your claim…',
          detail: 'Delivering your saved report to Harbor & Pine now.',
        };
        this.emit();

        // Small human-readable visual pause ONLY in film mode so the viewer actually sees
        // "Signal is back · Sending your claim…" before it transitions to "Sent & received"!
        if (this.state.filmMode) {
          await new Promise((r) => setTimeout(r, 1100));
        }

        // Send oldest first, one by one, strictly idempotent via clientClaimId
        const snapshotQueue = [...this.state.outbox].reverse();
        for (const item of snapshotQueue) {
          if (this.state.isOffline) break;
          try {
            const { status, data } = await apiRequest<{ claim?: ClaimRecord; duplicate?: boolean }>(
              '/api/claims',
              {
                method: 'POST',
                body: {
                  clientClaimId: item.clientClaimId,
                  what: item.what,
                  where: item.where,
                  when: item.when,
                  note: item.note,
                  safe: item.safe,
                  anyoneElse: item.anyoneElse,
                  otherPartyInfo: item.otherPartyInfo,
                  drivable: item.drivable,
                  policyId: item.policyId,
                  assetName: item.assetName,
                  category: item.category,
                  photos: item.photos,
                  createdAt: item.createdAt,
                },
              }
            );

            if ((status === 200 || status === 201) && data?.claim) {
              const arrived = data.claim;
              syncedNow.push(arrived);

              // Remove from durable outbox immediately
              this.state.outbox = this.state.outbox.filter(
                (q) => q.clientClaimId !== item.clientClaimId
              );
              writeStorageSync(STORAGE_KEYS.outbox, this.state.outbox);

              // Merge into server-backed claims list without duplicates
              const existsIdx = this.state.claims.findIndex(
                (c) => c.id === arrived.id || c.clientClaimId === arrived.clientClaimId
              );
              if (existsIdx >= 0) {
                const updated = [...this.state.claims];
                updated[existsIdx] = arrived;
                this.state.claims = updated;
              } else {
                this.state.claims = [arrived, ...this.state.claims];
              }
              this.state.lastArrivedClaimId = arrived.id;
              writeStorageSync(STORAGE_KEYS.cachedClaims, this.state.claims);

              soundEngine.playSignalSynced();
              this.showTemporarySyncedBanner(arrived.claimNumber);
              // Promptly pick up adjuster typing + first answer without waiting for the next poll tick
              setTimeout(() => this.refreshClaimsQuietly(), 1750);
              setTimeout(() => this.refreshClaimsQuietly(), 3350);
            }
          } catch (err) {
            // Keep safely in outbox as 'waiting' so next reconnect retries
            this.state.outbox = this.state.outbox.map((q) =>
              q.clientClaimId === item.clientClaimId
                ? {
                    ...q,
                    syncState: 'waiting',
                    lastError: err instanceof OfflineError ? null : 'Waiting to reconnect',
                  }
                : q
            );
            writeStorageSync(STORAGE_KEYS.outbox, this.state.outbox);
            break;
          }
        }
      }

      // Also flush any queued adjuster thread messages
      if (this.state.messageOutbox.length > 0 && !this.state.isOffline) {
        const msgQueue = [...this.state.messageOutbox];
        for (const qm of msgQueue) {
          if (this.state.isOffline) break;
          try {
            const { status, data } = await apiRequest<{ claim?: ClaimRecord }>(
              `/api/claims/${encodeURIComponent(qm.claimId)}/messages`,
              {
                method: 'POST',
                body: {
                  clientMessageId: qm.clientMessageId,
                  text: qm.text,
                  photos: qm.photos,
                },
              }
            );
            if ((status === 200 || status === 201) && data?.claim) {
              this.state.messageOutbox = this.state.messageOutbox.filter(
                (m) => m.clientMessageId !== qm.clientMessageId
              );
              writeStorageSync(STORAGE_KEYS.messageOutbox, this.state.messageOutbox);
              this.mergeSingleClaim(data.claim);
            }
          } catch {
            break;
          }
        }
      }
    } finally {
      this.state.isSyncing = false;
      if (this.state.outbox.length > 0) {
        this.state.outbox = this.state.outbox.map((item) => ({ ...item, syncState: 'waiting' }));
        writeStorageSync(STORAGE_KEYS.outbox, this.state.outbox);
      }
      this.syncInFlight = false;
      this.emit();

      if (this.syncQueuedAgain && !this.state.isOffline) {
        this.syncQueuedAgain = false;
        this.syncOutbox();
      }
    }

    return syncedNow;
  }

  private mergeSingleClaim(claim: ClaimRecord) {
    const idx = this.state.claims.findIndex((c) => c.id === claim.id);
    if (idx >= 0) {
      const next = [...this.state.claims];
      next[idx] = claim;
      this.state.claims = next;
    } else {
      this.state.claims = [claim, ...this.state.claims];
    }
    writeStorageSync(STORAGE_KEYS.cachedClaims, this.state.claims);
    this.emit();
  }

  public async sendClaimMessage(
    claimId: string,
    text: string,
    photos: ClaimPhotoItem[] = []
  ): Promise<{ queued: boolean; claim?: ClaimRecord }> {
    const cleanText = text.trim();
    if (!cleanText && photos.length === 0) return { queued: false };

    const clientMessageId = generateId('cmsg');
    if (this.state.isOffline) {
      const qm: QueuedMessage = {
        clientMessageId,
        claimId,
        text: cleanText || 'Attached a photo.',
        photos,
        createdAt: new Date().toISOString(),
      };
      this.state.messageOutbox = [...this.state.messageOutbox, qm];
      writeStorageSync(STORAGE_KEYS.messageOutbox, this.state.messageOutbox);
      soundEngine.playOfflineSaved();
      this.emit();
      return { queued: true };
    }

    try {
      const { status, data } = await apiRequest<{ claim?: ClaimRecord }>(
        `/api/claims/${encodeURIComponent(claimId)}/messages`,
        {
          method: 'POST',
          body: { clientMessageId, text: cleanText, photos },
        }
      );
      if ((status === 200 || status === 201) && data?.claim) {
        this.mergeSingleClaim(data.claim);
        // Promptly reflect adjuster typing indicator and follow-up reply in the UI
        setTimeout(() => this.refreshClaimsQuietly(), 850);
        setTimeout(() => this.refreshClaimsQuietly(), 2450);
        return { queued: false, claim: data.claim };
      }
    } catch {
      const qm: QueuedMessage = {
        clientMessageId,
        claimId,
        text: cleanText || 'Attached a photo.',
        photos,
        createdAt: new Date().toISOString(),
      };
      this.state.messageOutbox = [...this.state.messageOutbox, qm];
      writeStorageSync(STORAGE_KEYS.messageOutbox, this.state.messageOutbox);
      this.emit();
      return { queued: true };
    }
    return { queued: false };
  }

  public async payBill(payload: {
    methodId: string;
    updatedExpiry?: string;
    updatedCvc?: string;
    newMethod?: {
      type: 'card' | 'bank';
      brand: string;
      last4: string;
      bank?: string;
      expiry?: string | null;
    };
    simulateDecline?: boolean;
  }): Promise<{
    ok: boolean;
    code?: string;
    title?: string;
    message?: string;
    canUpdateExpiry?: boolean;
    suggestedAlternativeMethodId?: string;
    receipt?: BillingState['lastReceipt'];
  }> {
    if (this.state.isOffline) {
      soundEngine.playCalmAlert();
      return {
        ok: false,
        code: 'OFFLINE',
        title: 'No signal right now — nothing was charged',
        message: `Your policies are still active and you have ${this.state.billing.dueInDays} days left. Try paying again once your phone has signal, or call Cedar Bay at (218) 555-0142.`,
      };
    }

    try {
      const { status, data } = await apiRequest<{
        ok: boolean;
        code?: string;
        title?: string;
        message?: string;
        canUpdateExpiry?: boolean;
        suggestedAlternativeMethodId?: string;
        receipt?: BillingState['lastReceipt'];
        billing?: BillingState;
      }>('/api/billing/pay', {
        method: 'POST',
        body: payload,
      });

      if (status === 200 && data.ok && data.billing) {
        this.state.billing = data.billing;
        writeStorageSync(STORAGE_KEYS.cachedBilling, data.billing);
        soundEngine.playPaymentSuccess();
        this.emit();
        return { ok: true, receipt: data.receipt };
      }

      soundEngine.playCalmAlert();
      return {
        ok: false,
        code: data.code || 'DECLINED',
        title: data.title || "Your payment didn't go through — nothing was charged",
        message:
          data.message ||
          'Please check your payment method or try a different account. Your policies remain active.',
        canUpdateExpiry: data.canUpdateExpiry,
        suggestedAlternativeMethodId: data.suggestedAlternativeMethodId,
      };
    } catch {
      soundEngine.playCalmAlert();
      return {
        ok: false,
        code: 'NETWORK_ERROR',
        title: 'Connection dropped before payment completed — nothing was charged',
        message: 'Check your signal and try again when ready. Your policies remain active.',
      };
    }
  }

  public async toggleAutopay(enabled: boolean) {
    if (this.state.isOffline) return;
    try {
      const { status, data } = await apiRequest<{ ok: boolean; billing?: BillingState }>(
        '/api/billing/autopay',
        { method: 'POST', body: { enabled } }
      );
      if (status === 200 && data.billing) {
        this.state.billing = data.billing;
        writeStorageSync(STORAGE_KEYS.cachedBilling, data.billing);
        this.emit();
      }
    } catch {
      // ignore offline
    }
  }

  public async refreshBootstrap() {
    if (this.state.isOffline) return;
    try {
      const { status, data } = await apiRequest<{
        customer: CustomerProfile;
        policies: EngineSnapshot['policies'];
        coverageScenarios: CoverageScenario[];
        claims: ClaimRecord[];
        billing: BillingState;
      }>('/api/bootstrap');
      if (status === 200 && data?.customer) {
        this.state.customer = data.customer;
        this.state.policies = data.policies;
        this.state.coverageScenarios = data.coverageScenarios;
        this.state.claims = data.claims;
        this.state.billing = data.billing;
        writeStorageSync(STORAGE_KEYS.cachedClaims, data.claims);
        writeStorageSync(STORAGE_KEYS.cachedBilling, data.billing);
        this.emit();
      }
    } catch {
      // Offline or server unreachable — bundled offline snapshot already powers the app seamlessly
    }
  }

  public async refreshClaimsQuietly() {
    if (this.state.isOffline) return;
    try {
      const { status, data } = await apiRequest<ClaimRecord[]>('/api/claims');
      if (status === 200 && Array.isArray(data)) {
        // Detect if a brand new adjuster message just arrived so we play the warm harbor bell!
        let newAdjusterMessageArrived = false;
        for (const incoming of data) {
          const prev = this.state.claims.find((c) => c.id === incoming.id);
          if (prev) {
            const prevAdjCount = prev.messages.filter((m) => m.sender === 'adjuster').length;
            const nextAdjCount = incoming.messages.filter((m) => m.sender === 'adjuster').length;
            if (nextAdjCount > prevAdjCount) {
              newAdjusterMessageArrived = true;
            }
          }
        }

        const prevSerialized = JSON.stringify(this.state.claims);
        const nextSerialized = JSON.stringify(data);
        if (prevSerialized !== nextSerialized) {
          this.state.claims = data;
          writeStorageSync(STORAGE_KEYS.cachedClaims, data);
          if (newAdjusterMessageArrived) {
            soundEngine.playAdjusterReply();
          }
          this.emit();
        }
      }
    } catch {
      // stay quiet when offline
    }
  }
}

export const offlineEngine = new OfflineFirstEngine();
