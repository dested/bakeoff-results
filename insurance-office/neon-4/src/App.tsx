import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from './api';
import { ClaimsFilterState, PageRoute, User } from './types';
import { LoginView } from './components/LoginView';
import { Sidebar } from './components/Sidebar';
import { MorningView } from './components/MorningView';
import { ClaimsListView } from './components/ClaimsListView';
import { ClaimDetailView } from './components/ClaimDetailView';
import { ApprovalsView } from './components/ApprovalsView';
import { CustomersView } from './components/CustomersView';
import { ReportsView } from './components/ReportsView';
import { DataQualityView } from './components/DataQualityView';
import { NewClaimModal } from './components/NewClaimModal';
import { KeyboardHelpModal } from './components/KeyboardHelpModal';
import { runFilmMorning } from './film/director';

function defaultFiltersForUser(u: User): ClaimsFilterState {
  if (u.role === 'ADJUSTER') {
    return { scope: 'mine', status: 'new,open,decided', sort: 'priority', dir: 'desc' };
  }
  if (u.role === 'SUPERVISOR') {
    return { scope: 'team', status: 'new,open,decided', sort: 'priority', dir: 'desc' };
  }
  if (u.role === 'INTAKE') {
    return { scope: 'unassigned', status: 'new', sort: 'reported', dir: 'asc' };
  }
  return { scope: 'all', status: 'new,open,decided', sort: 'priority', dir: 'desc' };
}

export const App: React.FC = () => {
  const isFilmQuery =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('film') === '1';

  const [booting, setBooting] = useState(true);
  const [filmMode, setFilmMode] = useState(false);
  const [portalDate, setPortalDate] = useState('2026-12-02');
  const [people, setPeople] = useState<User[]>([]);
  const [codes, setCodes] = useState<Record<string, Record<string, string>>>({});
  const [user, setUser] = useState<User | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loadingUserId, setLoadingUserId] = useState<string | null>(null);

  const [route, setRoute] = useState<PageRoute>({ page: 'morning' });
  const [claimsFilters, setClaimsFilters] = useState<ClaimsFilterState>({
    status: 'new,open,decided',
    sort: 'priority',
    dir: 'desc',
  });
  const [refreshKey, setRefreshKey] = useState(0);
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [dataQualityBadgeCount, setDataQualityBadgeCount] = useState(0);

  const [newClaimModal, setNewClaimModal] = useState<{ open: boolean; policy?: any }>({ open: false });
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const mainScrollRef = useRef<HTMLElement>(null);
  const gChordRef = useRef<number>(0);

  const loadBadges = useCallback(async (u: User) => {
    try {
      const pplRes = await api.getPeople();
      setPeople(pplRes.people ?? []);
      if (u.role === 'SUPERVISOR' || u.role === 'AUDITOR') {
        const [appRes, dqRes] = await Promise.all([api.getApprovals(), api.getDataQuality()]);
        setPendingApprovalCount((appRes.approvals ?? []).length);
        const s = dqRes.summary;
        setDataQualityBadgeCount(
          (s?.departedOpenClaims ?? 0) +
            (s?.orphanPayments ?? 0) +
            (s?.overLimitOpenClaims ?? 0)
        );
      } else {
        setPendingApprovalCount(0);
        setDataQualityBadgeCount(0);
      }
    } catch {
      // ignore
    }
  }, []);

  // Initial bootstrap (handles both normal mode and isolated ?film=1 mode!)
  useEffect(() => {
    let cancelled = false;
    const filmAbort = new AbortController();

    async function init() {
      try {
        const [pplRes, codesRes] = await Promise.all([api.getPeople(), api.getCodes()]);
        if (cancelled) return;
        setPeople(pplRes.people ?? []);
        setPortalDate(pplRes.portalDate ?? '2026-12-02');
        setCodes(codesRes ?? {});

        if (isFilmQuery) {
          const filmRes = await api.startFilmSession('gadeyemi');
          if (cancelled) return;
          setFilmMode(true);
          setUser(filmRes.user);
          setClaimsFilters(defaultFiltersForUser(filmRes.user));
          setRoute({ page: 'morning' });
          await loadBadges(filmRes.user);
          setBooting(false);

          // Launch autonomous 60-second film choreography once mounted
          setTimeout(() => {
            if (!cancelled) {
              runFilmMorning(filmAbort.signal);
            }
          }, 220);
          return;
        }

        // Normal mode: check current user returned cleanly from /api/people (avoids 401 console noise)
        if (pplRes.currentUser) {
          setFilmMode(Boolean(pplRes.filmMode));
          setUser(pplRes.currentUser);
          setClaimsFilters(defaultFiltersForUser(pplRes.currentUser));
          await loadBadges(pplRes.currentUser);
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    }

    init();

    const onBeforeUnload = () => {
      if (isFilmQuery) {
        navigator.sendBeacon?.('/api/film/end');
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      cancelled = true;
      filmAbort.abort();
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [isFilmQuery, loadBadges]);

  const handleSelectUser = async (userId: string) => {
    setLoadingUserId(userId);
    setLoginError(null);
    try {
      const res = await api.signIn(userId);
      setUser(res.user);
      setClaimsFilters(defaultFiltersForUser(res.user));
      setRoute({ page: 'morning' });
      setRefreshKey((k) => k + 1);
      await loadBadges(res.user);
      mainScrollRef.current?.scrollTo({ top: 0 });
    } catch (err: any) {
      setLoginError(err instanceof ApiError ? err.message : 'Sign-in failed.');
    } finally {
      setLoadingUserId(null);
    }
  };

  const handleSignOut = async () => {
    await api.signOut().catch(() => {});
    setUser(null);
    setRoute({ page: 'morning' });
  };

  const handleNavigate = (next: PageRoute) => {
    if (next.page === 'claims' && next.filters) {
      setClaimsFilters(next.filters);
    }
    setRoute(next);
    mainScrollRef.current?.scrollTo({ top: 0 });
  };

  const handleOpenClaim = (claimId: string) => {
    setRoute({ page: 'claim', claimId });
    mainScrollRef.current?.scrollTo({ top: 0 });
  };

  const handleOpenClaimsWithFilter = (f: ClaimsFilterState) => {
    setClaimsFilters({ sort: 'priority', dir: 'desc', ...f });
    setRoute({ page: 'claims', filters: f });
    mainScrollRef.current?.scrollTo({ top: 0 });
  };

  const handleDataChanged = () => {
    setRefreshKey((k) => k + 1);
    if (user) loadBadges(user);
  };

  // Global keyboard shortcuts (G+M, G+C, G+A, G+U, G+R, G+D, N, ?)
  useEffect(() => {
    if (!user) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (inInput) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        if (shortcutsOpen) {
          setShortcutsOpen(false);
          return;
        }
        if (newClaimModal.open) {
          setNewClaimModal({ open: false });
          return;
        }
      }
      if ((e.key === 'n' || e.key === 'N') && (user.role === 'INTAKE' || user.role === 'SUPERVISOR')) {
        e.preventDefault();
        setNewClaimModal({ open: true });
        return;
      }

      const now = Date.now();
      if (e.key === 'g' || e.key === 'G') {
        gChordRef.current = now;
        return;
      }
      if (now - gChordRef.current < 900) {
        gChordRef.current = 0;
        const k = e.key.toLowerCase();
        if (k === 'm') handleNavigate({ page: 'morning' });
        else if (k === 'c') handleNavigate({ page: 'claims' });
        else if (k === 'a' && (user.role === 'SUPERVISOR' || user.role === 'AUDITOR'))
          handleNavigate({ page: 'approvals' });
        else if (k === 'u') handleNavigate({ page: 'customers' });
        else if (k === 'r' && user.role !== 'INTAKE') handleNavigate({ page: 'reports' });
        else if (k === 'd' && (user.role === 'SUPERVISOR' || user.role === 'AUDITOR'))
          handleNavigate({ page: 'data-quality' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, shortcutsOpen, newClaimModal.open]);

  if (booting) {
    return (
      <div className="min-h-screen bg-[#F6F5F1] flex items-center justify-center text-sm text-[#5F6C66]">
        Loading Harbor &amp; Pine Claims Desk...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        people={people}
        portalDate={portalDate}
        onSelectUser={handleSelectUser}
        error={loginError}
        loadingUserId={loadingUserId}
      />
    );
  }

  return (
    <div className="h-screen flex overflow-hidden bg-[#F6F5F1]">
      <Sidebar
        user={user}
        people={people}
        portalDate={portalDate}
        route={route}
        pendingApprovalCount={pendingApprovalCount}
        dataQualityBadgeCount={dataQualityBadgeCount}
        filmMode={filmMode}
        onNavigate={handleNavigate}
        onOpenNewClaim={() => setNewClaimModal({ open: true })}
        onSwitchUser={handleSelectUser}
        onSignOut={handleSignOut}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <main ref={mainScrollRef} data-testid="main-scroll" className="flex-1 min-w-0 overflow-y-auto">
        {route.page === 'morning' && (
          <MorningView
            user={user}
            people={people}
            refreshKey={refreshKey}
            onNavigate={handleNavigate}
            onOpenClaim={handleOpenClaim}
            onOpenClaimsWithFilter={handleOpenClaimsWithFilter}
            onOpenNewClaim={(policy) => setNewClaimModal({ open: true, policy })}
            onDataChanged={handleDataChanged}
          />
        )}

        {route.page === 'claims' && (
          <ClaimsListView
            user={user}
            people={people}
            codes={codes}
            filters={claimsFilters}
            refreshKey={refreshKey}
            onChangeFilters={setClaimsFilters}
            onOpenClaim={handleOpenClaim}
            onDataChanged={handleDataChanged}
          />
        )}

        {route.page === 'claim' && (
          <ClaimDetailView
            claimId={route.claimId}
            user={user}
            people={people}
            refreshKey={refreshKey}
            onBack={() => handleNavigate({ page: 'claims' })}
            onOpenClaim={handleOpenClaim}
            onDataChanged={handleDataChanged}
          />
        )}

        {route.page === 'approvals' && (
          <ApprovalsView
            user={user}
            refreshKey={refreshKey}
            onOpenClaim={handleOpenClaim}
            onDataChanged={handleDataChanged}
          />
        )}

        {route.page === 'customers' && (
          <CustomersView
            user={user}
            initialQuery={route.initialQuery}
            onOpenClaim={handleOpenClaim}
            onOpenNewClaim={(policy) => setNewClaimModal({ open: true, policy })}
          />
        )}

        {route.page === 'reports' && (
          <ReportsView
            user={user}
            refreshKey={refreshKey}
            onDrillDown={handleOpenClaimsWithFilter}
            onOpenDataQuality={() => handleNavigate({ page: 'data-quality' })}
          />
        )}

        {route.page === 'data-quality' && (
          <DataQualityView
            refreshKey={refreshKey}
            onOpenClaim={handleOpenClaim}
            onDrillDown={handleOpenClaimsWithFilter}
          />
        )}
      </main>

      {newClaimModal.open && (
        <NewClaimModal
          user={user}
          people={people}
          codes={codes}
          portalDate={portalDate}
          preselectedPolicy={newClaimModal.policy ?? null}
          onClose={() => setNewClaimModal({ open: false })}
          onCreated={(claimId) => {
            setNewClaimModal({ open: false });
            handleDataChanged();
            handleOpenClaim(claimId);
          }}
        />
      )}

      {shortcutsOpen && <KeyboardHelpModal onClose={() => setShortcutsOpen(false)} />}
    </div>
  );
};
