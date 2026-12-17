import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, Person, filmMode } from './api';
import { Icon, Kbd, Loading, Modal, ToastHost, useToast, setQuiet } from './ui';
import { initials, ROLES } from './format';
import Today from './pages/Today';
import Claims from './pages/Claims';
import ClaimDetail from './pages/Claim';
import Payments from './pages/Payments';
import Customers from './pages/Customers';
import Policies from './pages/Policies';
import People from './pages/People';
import Reports from './pages/Reports';
import DataQuality from './pages/DataQuality';
import Audit from './pages/Audit';
import SignIn from './pages/SignIn';
import Film, { filmHooks } from './film';
import { soundRunning, wakeSound } from './sound';

export interface Route {
  name: string;
  params: Record<string, string>;
  query: URLSearchParams;
}

function parseLocation(): Route {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const query = new URLSearchParams(window.location.search);
  const parts = path.split('/').filter(Boolean);
  if (!parts.length) return { name: 'today', params: {}, query };
  if (parts[0] === 'claims' && parts[1]) return { name: 'claim', params: { id: parts[1] }, query };
  const known = ['claims', 'payments', 'customers', 'policies', 'people', 'reports', 'data', 'audit'];
  if (known.includes(parts[0])) return { name: parts[0], params: {}, query };
  return { name: 'today', params: {}, query };
}

export function navigate(to: string) {
  let target = to;
  if (filmMode() && !/(\?|&)film=1(&|$)/.test(target)) {
    target += (target.includes('?') ? '&' : '?') + 'film=1';
  }
  if (target === window.location.pathname + window.location.search) return;
  window.history.pushState({}, '', target);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export default function App() {
  const [user, setUser] = useState<Person | null>(null);
  const [booted, setBooted] = useState(false);
  const [route, setRoute] = useState<Route>(parseLocation);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [waiting, setWaiting] = useState<{ count: number; amount: number } | null>(null);
  const [businessDay, setBusinessDay] = useState('2026-12-01');
  const toast = useToast();
  const searchRef = useRef<HTMLInputElement>(null);

  const onPop = useCallback(() => setRoute(parseLocation()), []);
  useEffect(() => {
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [onPop]);

  useEffect(() => {
    api.get('/api/session').then((d) => { setUser(d.user); }).catch(() => {}).finally(() => setBooted(true));
  }, []);

  // the number of payments waiting for a signature, for the rail badge
  useEffect(() => {
    if (!user || user.role === 'INTAKE') { setWaiting(null); return; }
    let alive = true;
    const load = () => api.get('/api/payments?status=waiting').then((d) => {
      if (!alive) return;
      setWaiting({ count: d.payments.length, amount: d.payments.reduce((s: number, p: any) => s + p.amountCents, 0) });
    }).catch(() => {});
    load();
    const t = setInterval(load, 20000);
    return () => { alive = false; clearInterval(t); };
  }, [user, route.name]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if (e.key === '/' && !typing) { e.preventDefault(); setSearchOpen(true); }
      if (e.key === '?' && !typing) { e.preventDefault(); setKeysOpen(true); }
      if (e.key === 'Escape' && searchOpen) setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen]);

  const signIn = useCallback(async (id: string) => {
    setQuiet(false);
    const d = await api.post('/api/session', { userId: id });
    setUser(d.user);
    navigate('/');
  }, []);

  const signOut = useCallback(async () => {
    setQuiet(true);
    setUser(null);
    setMenuOpen(false);
    navigate('/');
    await new Promise((r) => setTimeout(r, 350));
    try { await api.del('/api/session'); } catch { /* the session may already be gone */ }
  }, []);

  useEffect(() => {
    filmHooks.signIn = signIn;
    filmHooks.signOut = signOut;
    filmHooks.navigate = navigate;
  });

  // the film has sound only if the browser lets it; keep the button honest
  useEffect(() => {
    if (!filmMode()) return;
    const t = setInterval(() => setSoundOn(soundRunning()), 800);
    return () => clearInterval(t);
  }, []);

  const nav = useMemo(() => {
    if (!user) return [];
    const role = user.role;
    const items: { name: string; label: string; icon: string; count?: number; hot?: boolean }[] = [];
    items.push({ name: 'today', label: 'Today', icon: 'home' });
    items.push({ name: 'claims', label: 'Claims', icon: 'list' });
    if (role !== 'INTAKE') items.push({ name: 'payments', label: 'Payments', icon: 'money', count: waiting?.count, hot: (waiting?.count || 0) > 0 });
    items.push({ name: 'customers', label: 'Customers', icon: 'users' });
    items.push({ name: 'policies', label: 'Policies', icon: 'file' });
    if (role === 'SUPERVISOR' || role === 'AUDITOR') items.push({ name: 'reports', label: 'Reports', icon: 'chart' });
    if (role === 'AUDITOR' || role === 'SUPERVISOR') items.push({ name: 'data', label: 'Data', icon: 'alert' });
    if (role === 'AUDITOR') items.push({ name: 'audit', label: 'Audit trail', icon: 'shield' });
    items.push({ name: 'people', label: 'People', icon: 'users' });
    return items;
  }, [user, waiting]);

  if (!booted) {
    return <div className="signin"><Loading label="Opening the portal" />{filmMode() && <Film />}</div>;
  }

  if (!user) {
    return <ToastHost><SignIn onPick={signIn} />{filmMode() && <Film />}</ToastHost>;
  }

  const body = () => {
    switch (route.name) {
      case 'claims': return <Claims user={user} route={route} />;
      case 'claim': return <ClaimDetail user={user} id={route.params.id} />;
      case 'payments': return <Payments user={user} />;
      case 'customers': return <Customers user={user} route={route} />;
      case 'policies': return <Policies user={user} route={route} />;
      case 'people': return <People user={user} />;
      case 'reports': return <Reports user={user} />;
      case 'data': return <DataQuality user={user} />;
      case 'audit': return <Audit user={user} />;
      default: return <Today user={user} />;
    }
  };

  return (
    <ToastHost>
      <div className={`app${filmMode() ? ' filmmode' : ''}`}>
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark"><Icon name="home" size={13} /></span>
            <span className="brand-name">Harbor &amp; Pine</span>
            <span className="brand-sub">Claims</span>
          </div>
          <div className="searchbox">
            <span className="icon"><Icon name="search" size={13} /></span>
            <input ref={searchRef} placeholder="Search customers, policies, claims" data-testid="global-search"
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => { setSearchQ(e.target.value); setSearchOpen(true); }}
              value={searchQ} />
            <span className="kbd-hint"><Kbd>/</Kbd></span>
          </div>
          <div className="top-right">
            <div className="daychip" title="The records were taken out of the old program on this day">
              <span className="faint">Today</span><b>{fmtDay(businessDay)}</b>
            </div>
            <div style={{ position: 'relative' }}>
              {filmMode() && (
                <button className={`soundbtn${soundOn ? ' on' : ''}`} onClick={() => { wakeSound(); setSoundOn(soundRunning()); }}
                  title={soundOn ? 'Sound is on' : 'Turn the sound on'} data-testid="sound-toggle">
                  <Icon name={soundOn ? 'sound' : 'mute'} size={13} />
                </button>
              )}
              <button className="userchip" onClick={() => setMenuOpen((v) => !v)} data-testid="user-chip">
                <span className="avatar">{initials(user.name)}</span>
                <span className="nm">{user.name}</span>
                <span className="rl">{ROLES[user.role]}{user.team ? ` · ${user.team}` : ''}</span>
              </button>
              {menuOpen && (
                <div style={{
                  position: 'absolute', right: 0, top: 34, width: 250, background: 'var(--panel)',
                  border: '1px solid var(--line)', borderRadius: 8, boxShadow: 'var(--shadow-2)', zIndex: 60, overflow: 'hidden',
                }}>
                  <div style={{ padding: '9px 12px', borderBottom: '1px solid var(--line-2)' }}>
                    <div className="strong">{user.name}</div>
                    <div className="tiny muted">{user.id} · {ROLES[user.role]}{user.team ? ` · ${user.team}` : ''}</div>
                    {user.paysUpToCents ? (
                      <div className="tiny muted">May pay up to ${(user.paysUpToCents / 100).toLocaleString()}</div>
                    ) : null}
                  </div>
                  <button className="rail-item" style={{ width: '100%' }} onClick={() => { setMenuOpen(false); setUser(null); api.del('/api/session').catch(() => {}); navigate('/'); }}>
                    <span className="ic"><Icon name="arrow" size={13} /></span> Sign out and pick somebody else
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="body">
          <nav className="rail">
            <div className="rail-group">
              {nav.map((n) => (
                <button key={n.name} className={`rail-item${route.name === n.name || (n.name === 'claims' && route.name === 'claim') ? ' on' : ''}`}
                  onClick={() => navigate(`/${n.name === 'today' ? '' : n.name}`)} data-testid={`nav-${n.name}`}>
                  <span className="ic"><Icon name={n.icon} size={14} /></span>
                  {n.label}
                  {n.count !== undefined && n.count > 0 && <span className={`rail-count${n.hot ? ' hot' : ''}`}>{n.count}</span>}
                </button>
              ))}
            </div>
            <div className="rail-group" style={{ marginTop: 18 }}>
              <div className="rail-title">Keyboard</div>
              <div style={{ padding: '2px 8px' }} className="tiny faint">
                <div style={{ marginBottom: 3 }}><Kbd>/</Kbd> search</div>
                <div style={{ marginBottom: 3 }}><Kbd>j</Kbd> <Kbd>k</Kbd> move in lists</div>
                <div style={{ marginBottom: 3 }}><Kbd>x</Kbd> select a row</div>
                <div><Kbd>?</Kbd> all shortcuts</div>
              </div>
            </div>
          </nav>
          <main className="main">{body()}</main>
        </div>
      </div>
      {searchOpen && (
        <SearchPanel user={user} q={searchQ} onQuery={setSearchQ}
          onClose={() => { setSearchOpen(false); searchRef.current?.blur(); }} />
      )}
      {keysOpen && <Shortcuts onClose={() => setKeysOpen(false)} />}
      {filmMode() && <Film />}
    </ToastHost>
  );
}

function fmtDay(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${Number(m[3])} ${months[Number(m[2]) - 1]}`;
}

function SearchPanel({ user, q, onQuery, onClose }: { user: Person; q: string; onQuery: (s: string) => void; onClose: () => void }) {
  const setQ = onQuery;
  const [res, setRes] = useState<any>({ customers: [], policies: [], claims: [], people: [] });
  const [sel, setSel] = useState(0);
  const [looking, setLooking] = useState(false);
  const list = useMemo(() => [
    ...res.claims.map((c: any) => ({ group: 'Claims', t: c.id, s: `${c.customer_name} · ${c.status}`, go: () => navigate(`/claims/${c.id}`) })),
    ...res.customers.map((c: any) => ({ group: 'Customers', t: c.name, s: `${c.id} · ${c.town || ''}`, go: () => navigate(`/customers?q=${encodeURIComponent(c.id)}`) })),
    ...res.policies.map((p: any) => ({ group: 'Policies', t: p.id, s: `${p.customer_name} · ${p.product}`, go: () => navigate(`/policies?q=${encodeURIComponent(p.id)}`) })),
    ...res.people.map((p: any) => ({ group: 'People', t: p.name, s: `${p.id} · ${ROLES[p.role]}`, go: () => navigate(`/people`) })),
  ], [res]);

  useEffect(() => {
    setLooking(true);
    const t = setTimeout(() => {
      api.get(`/api/search?q=${encodeURIComponent(q)}`).then(setRes).catch(() => {}).finally(() => setLooking(false));
    }, 120);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, list.length - 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
      if (e.key === 'Enter') { e.preventDefault(); list[sel]?.go(); onClose(); }
      if (e.key === 'Escape') { onClose(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [list, sel, onClose]);

  let lastGroup = '';
  return (
    <div className="searchpanel fadein" onMouseDown={(e) => e.stopPropagation()}>
      <div className="tiny faint" style={{ padding: '8px 14px' }}>
        Half a name, the last four digits of a policy, a claim number — type in the box above.
      </div>
      {list.length === 0 && (looking
        ? <div className="empty" style={{ padding: 24 }}>Looking…</div>
        : <div className="empty" style={{ padding: 24 }}>Nothing found for “{q}”.</div>)}
      {list.map((item, i) => {
        const head = item.group !== lastGroup ? item.group : null;
        lastGroup = item.group;
        return (
          <div key={i}>
            {head && <div className="gtitle">{head}</div>}
            <div className={`item${i === sel ? ' on' : ''}`} onMouseEnter={() => setSel(i)} onClick={() => { item.go(); onClose(); }}>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="t truncate">{item.t}</div>
                <div className="s truncate">{item.s}</div>
              </div>
              <span className="pill">{item.group}</span>
            </div>
          </div>
        );
      })}
      <div style={{ padding: '7px 12px', borderTop: '1px solid var(--line-2)' }} className="tiny faint">
        <Kbd>↑</Kbd> <Kbd>↓</Kbd> to move · <Kbd>↵</Kbd> to open · <Kbd>esc</Kbd> to close
      </div>
    </div>
  );
}


function Shortcuts({ onClose }: { onClose: () => void }) {
  const groups: [string, [string, string][]][] = [
    ['Anywhere', [
      ['/', 'search for a customer, a policy, a claim'],
      ['?', 'this list'],
      ['esc', 'close what is open'],
    ]],
    ['In a list of claims', [
      ['j / k', 'down and up'],
      ['↵', 'open the claim'],
      ['x', 'tick the claim'],
      ['s', 'keep this view of the list'],
      ['e', 'export exactly what is on the screen'],
    ]],
    ['In a search', [
      ['↑ / ↓', 'move through the answers'],
      ['↵', 'open the one that is picked'],
    ]],
  ];
  return (
    <Modal title="The keyboard" onClose={onClose}>
      <div className="grid g2" style={{ gap: 18 }}>
        {groups.map(([title, rows]) => (
          <div key={title}>
            <div className="tiny faint" style={{ marginBottom: 6 }}>{title.toUpperCase()}</div>
            {rows.map(([k, what]) => (
              <div key={k} style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '3px 0' }}>
                <span style={{ minWidth: 52 }}><Kbd>{k}</Kbd></span>
                <span className="muted" style={{ fontSize: 12.5 }}>{what}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Modal>
  );
}
