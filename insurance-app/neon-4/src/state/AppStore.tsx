import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { offlineEngine, type EngineSnapshot } from './offlineEngine';
import { TEXT_SCALE_MULTIPLIER, type TextScalePreset } from '@/src/theme/tokens';
import type { ClaimDraft, ClaimPhotoItem, ReportClaimInput } from '@/src/types/domain';

interface AppContextValue {
  state: EngineSnapshot;
  fontScale: number;
  fs: (baseSize: number) => number;
  setTextScale: (preset: TextScalePreset) => void;
  setForcedOffline: (on: boolean) => void;
  saveDraft: (draft: ClaimDraft | null) => void;
  clearDraft: () => void;
  reportClaim: (input: ReportClaimInput) => ReturnType<typeof offlineEngine.reportClaim>;
  syncNow: () => ReturnType<typeof offlineEngine.syncOutbox>;
  sendClaimMessage: (
    claimId: string,
    text: string,
    photos?: ClaimPhotoItem[]
  ) => ReturnType<typeof offlineEngine.sendClaimMessage>;
  payBill: typeof offlineEngine.payBill;
  toggleAutopay: (enabled: boolean) => Promise<void>;
  refreshClaims: () => Promise<void>;
}

const AppStoreContext = createContext<AppContextValue | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<EngineSnapshot>(() => offlineEngine.getSnapshot());

  useEffect(() => {
    const unsub = offlineEngine.subscribe(setState);
    offlineEngine.start();
    return unsub;
  }, []);

  const value = useMemo<AppContextValue>(() => {
    const fontScale = TEXT_SCALE_MULTIPLIER[state.textScale] ?? 1.0;
    return {
      state,
      fontScale,
      fs: (baseSize: number) => Math.round(baseSize * fontScale),
      setTextScale: (preset) => offlineEngine.setTextScale(preset),
      setForcedOffline: (on) => offlineEngine.setForcedOffline(on),
      saveDraft: (draft) => offlineEngine.saveDraft(draft),
      clearDraft: () => offlineEngine.clearDraft(),
      reportClaim: (input) => offlineEngine.reportClaim(input),
      syncNow: () => offlineEngine.syncOutbox(),
      sendClaimMessage: (claimId, text, photos) =>
        offlineEngine.sendClaimMessage(claimId, text, photos),
      payBill: (payload) => offlineEngine.payBill(payload),
      toggleAutopay: (enabled) => offlineEngine.toggleAutopay(enabled),
      refreshClaims: () => offlineEngine.refreshClaimsQuietly(),
    };
  }, [state]);

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}
