import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Person } from '../shared/model.ts';
import { day, firstName, fold } from '../shared/format.ts';
import { del, get, post } from './api.ts';
import { getOverlay, hide, show } from './actions.tsx';
import { DEFS } from './defs.tsx';
import { ClaimPage } from './claim.tsx';
import { FinderOverlay } from './finder.tsx';
import { HistoryPage, QuestionsPage } from './audit.tsx';
import { CustomerPage, NewClaim } from './intake.tsx';
import { dropView, ListPage } from './list.tsx';
import { Morning } from './morning.tsx';
import { NumbersPage } from './numbers.tsx';
import { useKeys } from './keys.ts';
import { go, useRoute } from './router.ts';
import { forget, loadMe, store, useStore } from './store.ts';
import { clearToasts, complain, Dialog, Icon, Kbd, Toasts } from './ui.tsx';

const ROLE: Record<Person['role'], string> = { INTAKE: 'Intake', ADJUSTER: 'Adjuster', SUPERVISOR: 'Supervisor', AUDITOR: 'Auditor' };
const NAV: { to: string; label: string; k: string; icon: string; not?: Person['role'][]; only?: Person['role'][] }[] = [
  { to: '/', label: 'Morning', k: 'm', icon: 'sun' }, { to: '/claims', label: 'Claims', k: 'c', icon: 'folder' }, { to: '/payments', label: 'Payments', k: 'p', icon: 'money', not: ['INTAKE'] },
  { to: '/customers', label: 'Customers', k: 'u', icon: 'people' }, { to: '/policies', label: 'Policies', k: 'o', icon: 'card' }, { to: '/numbers', label: 'Numbers', k: 'n', icon: 'chart', only: ['SUPERVISOR', 'AUDITOR'] },
  { to: '/history', label: 'History', k: 'h', icon: 'clock', only: ['SUPERVISOR', 'AUDITOR'] }, { to: '/questions', label: 'Old data', k: 'q', icon: 'help', only: ['SUPERVISOR', 'AUDITOR'] },
];
const navFor = (me: Person) => NAV.filter((n) => !n.not?.includes(me.role) && (!n.only || n.only.includes(me.role)));

function Mark() { return <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.500 9.200 12.600h3.300L7.500 19.600h17L19.500 12.600h3.300z" fill="currentColor" /><path d="M4.500 23.700c1.900-1.600 3.800-1.600 5.750 0s3.850 1.600 5.750 0 3.850-1.600 5.750 0 3.850 1.600 5.750 0" fill="none" stroke="var(--water)" strokeWidth="2.200" strokeLinecap="round" /><path d="M8.500 28.300c1.250-1 2.500-1 3.750 0s2.500 1 3.750 0 2.500-1 3.750 0 2.500 1 3.750 0" fill="none" stroke="var(--water)" strokeWidth="1.800" strokeLinecap="round" opacity=".55" /></svg>; }

async function signIn(id: string) { clearToasts(); try { await post('/api/session', { userId: id }); forget(); await loadMe(); } catch (e) { complain(e); } } // whoever followed a link to a claim lands on it
async function signOut() { clearToasts(); try { await del('/api/session'); } catch { /* gone either way */ } forget(); go('/', true); }

function SignIn() {
  const [people, setPeople] = useState<Person[]>([]); const [q, setQ] = useState(''); const [at, setAt] = useState(-1); const [down, setDown] = useState('');
  useEffect(() => { void get<{ people: Person[] }>('/api/people').then((r) => setPeople(r.people), (e) => setDown(e.message)); }, []);
  const groups = useMemo(() => { const f = fold(q); const fit = (p: Person) => !f || fold(`${p.name} ${ROLE[p.role]} ${p.team ?? ''}`).split(' ').some((w) => w.startsWith(f)) || fold(p.name).includes(f); const g: [string, Person[]][] = [['Intake', people.filter((p) => p.role === 'INTAKE')], ...['North Shore', 'South Shore', 'Harbor'].map((t): [string, Person[]] => [t, people.filter((p) => p.team === t).sort((a, b) => Number(b.role === 'SUPERVISOR') - Number(a.role === 'SUPERVISOR'))]), ['Audit', people.filter((p) => p.role === 'AUDITOR')]]; return g.map(([n, l]): [string, Person[]] => [n, l.filter(fit)]).filter(([, l]) => l.length); }, [people, q]);
  const flat = groups.flatMap(([, l]) => l).filter((p) => !p.left); const cur = q && at < 0 ? 0 : at;
  return <main className="signin" onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(flat.length - 1, cur + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, cur - 1)); } if (e.key === 'Enter' && flat[cur] && e.target instanceof HTMLInputElement) { e.preventDefault(); void signIn(flat[cur].id); } }}>
    <div className="signin-in"><header><Mark /><div><h1>Harbor &amp; Pine</h1><p>Claims</p></div></header>
      <div className="finder-box"><Icon n="search" size={18} /><input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(-1); }} placeholder="Who are you? Type your name" aria-label="Your name" spellCheck={false} /></div>
      {down && <p className="warn">{down}</p>}
      {q && people.length > 0 && !groups.length && <p className="nobody">Nobody here is called “{q}”.</p>}
      <div className="crew">{groups.map(([n, l]) => <section key={n}><h2>{n}</h2>{l.map((p) => <button key={p.id} disabled={!!p.left} className={flat[cur] === p ? 'at' : ''} onClick={() => void signIn(p.id)} data-person={p.id}><span className="face" data-role={p.role}>{p.name.split(' ').map((w) => w[0]).join('')}</span><span><b>{p.name}</b><small>{p.left ? `Left on ${day(p.left)}` : p.role === 'SUPERVISOR' ? 'Supervisor' : p.role === 'ADJUSTER' ? `Pays up to $${((p.limitCents ?? 0) / 100).toLocaleString('en-US')}` : p.role === 'INTAKE' ? 'Calls and emails' : 'Reads everything'}</small></span></button>)}</section>)}</div></div>
    <Toasts /></main>;
}

function Help() {
  const me = store.me!; const K = ({ k, t }: { k: string; t: string }) => <li><Kbd k={k} /><span>{t}</span></li>; const works = me.role === 'ADJUSTER' || me.role === 'SUPERVISOR';
  return <Dialog title="Everything on the keyboard" wide onClose={hide}><div className="help-cols">
    <section><h4>Anywhere</h4><ul>{[['/', 'Find a customer, policy or claim'], ...navFor(me).map((n) => [`G ${n.k.toUpperCase()}`, n.label]), ...(me.role === 'INTAKE' ? [['G M', 'Take a call']] : []), ['Ctrl Z', 'Undo, while it is offered'], ['G X', 'Sign out'], ['?', 'This page']].filter((x, i, a) => a.findIndex((y) => y[0] === x[0]) === i).map(([k, t]) => <K key={k} k={k} t={t} />)}</ul></section>
    <section><h4>In a list</h4><ul>{[['↑ ↓', 'Move, also J and K'], ['Enter', 'Open'], ['Space', 'Tick, and go to the next'], ['⇧ ↓', 'Tick a stretch'], ['Ctrl A', 'Tick them all'], ['I', 'Narrow by a word'], ['F', 'Filter'], ['S', 'Sort'], ['C', 'Columns'], ['V', 'Keep this filter'], ['1 – 9', 'The kept filters on the left'], ['E', 'Export what is on the screen'], ...(me.role === 'AUDITOR' ? [] : [['B', 'Everything that can be done to the ticked rows']]), ...(me.role === 'SUPERVISOR' || me.role === 'INTAKE' ? [['H', 'Hand to somebody']] : []), ...(works ? [['N', 'Note'], ['D', 'Diary'], ['Z', 'Close']] : [])].map(([k, t]) => <K key={k} k={k} t={t} />)}</ul></section>
    <section><h4>In a claim</h4><ul>{[['[ ]', 'The one before, the one after'], ['Esc', 'Back to the list'], ['T', 'Notes, changes, everything'], ['U', 'The customer'], ...(me.role === 'AUDITOR' ? [] : [['N', 'Write a note'], ['F', 'Add photos or papers']]), ...(me.role === 'ADJUSTER' ? [['X', 'Called, no answer']] : []), ['O', 'As it was in the old program'], ...(works ? [['P', 'Pay'], ['B', 'Money came back'], ['Y', 'Decide'], ['M', 'Estimate'], ['R', 'Money set aside'], ['D', 'Diary'], ['W', 'Correct the facts'], ['Z', 'Close']] : []), ...(me.role === 'SUPERVISOR' ? [['Q', 'Settle the question on top'], ['A', 'Sign the waiting payment'], ['H', 'Hand to somebody']] : [])].map(([k, t]) => <K key={k} k={k} t={t} />)}</ul></section>
  </div></Dialog>;
}

function Shell() {
  const s = useStore(); const me = s.me!; const route = useRoute(); const path = route.pathname; const overlay = getOverlay(); const nav = navFor(me); const [menu, setMenu] = useState(false); useEffect(() => { if (!menu) return; const shut = (e: Event) => { if (!(e.target as Element).closest?.('.me-menu, .me')) setMenu(false); }; window.addEventListener('pointerdown', shut); return () => window.removeEventListener('pointerdown', shut); }, [menu]); useEffect(() => setMenu(false), [path]); const theme = useTheme();
  useKeys({ '/': () => show(<FinderOverlay />), 'Ctrl+k': () => show(<FinderOverlay />), '?': () => show(<Help />), 'Shift+?': () => show(<Help />), ...Object.fromEntries(nav.map((n) => [`g ${n.k}`, () => go(n.to)])), 'g x': () => void signOut() });
  useEffect(() => { const a = document.activeElement; if (a instanceof HTMLButtonElement) a.blur(); clearToasts('bad'); }, [path]);
  useKeys({ Escape: () => setMenu(false) }, { on: menu });
  const list = path.split('/')[1] as keyof typeof DEFS; const m = path.match(/^\/(claims|customers)\/([^/]+)$/); if (m?.[1] === 'claims' && /^\d{6}$/.test(m[2])) m[2] = `${m[2].slice(0, 2)}-${m[2].slice(2)}`; /* typed without the dash */ const main = useRef<HTMLElement>(null);
  const here = decodeURIComponent(route.search.slice(1)).replace(/\+/g, ' ');
  const page = m ? m[1] === 'claims' ? <ClaimPage id={m[2]} /> : <CustomerPage key={m[2] + route.search} id={m[2]} /> : path === '/' ? <Morning /> : path === '/new' ? <NewClaim key={route.search} /> : list in DEFS && path === `/${list}` && !(list === 'payments' && me.role === 'INTAKE') ? <ListPage key={list} name={list} /> : NAV.some((n) => n.to === path) && !nav.some((n) => n.to === path) ? <section className="page"><div className="empty"><p><b>{NAV.find((n) => n.to === path)!.label} isn’t part of {ROLE[me.role].toLowerCase()}.</b></p></div></section> : path === '/numbers' ? <NumbersPage /> : path === '/history' ? <HistoryPage /> : path === '/questions' ? <QuestionsPage /> : <section className="page"><div className="empty"><p><b>There is nothing at this address.</b></p></div></section>;
  return <div className="shell">
    <nav className="side" aria-label="Main"><button className="brand" onClick={() => go('/')}><Mark /><span><b>Harbor &amp; Pine</b><small>{me.team ?? ROLE[me.role]}</small></span></button>
      <button className="side-find" onClick={() => show(<FinderOverlay />)}><Icon n="search" /><span>Find</span><Kbd k="/" /></button>
      <ul>{nav.map((n) => { const on = n.to === '/' ? path === '/' || path === '/new' : path.startsWith(n.to); const def = DEFS[n.to.slice(1) as keyof typeof DEFS]; const presets = on && def ? [...def.presets(me), ...s.views.filter((v) => v.list === def.id)] : []; return <li key={n.to}><button className={on ? 'on' : ''} onClick={() => go(n.to)} aria-current={on ? 'page' : undefined}><Icon n={n.icon} /><span>{n.label}</span><Kbd k={`G ${n.k.toUpperCase()}`} /></button>{presets.length > 0 && <ul className="views">{presets.map((v, i) => <li key={i}><button className={here === v.query ? 'on' : ''} onClick={() => go(`${n.to}?${v.query}`)}><span>{v.name}</span>{i < 9 && <Kbd k={String(i + 1)} />}</button>{'id' in v && <button className="x" aria-label={`Drop ${v.name}`} onClick={() => void dropView(v as any)}><Icon n="x" size={11} /></button>}</li>)}</ul>}</li>; })}</ul>
      <div className="grow" />{s.practice && <p className="practice">Practice copy. Nothing done here reaches the real books.</p>}{!s.online && <p className="offline"><Icon n="alert" />No connection. Trying again…</p>}
      <button className="side-small" onClick={() => show(<Help />)}><Icon n="help" /><span>Keys</span><Kbd k="?" /></button>
      <button className="side-small" onClick={theme.flip}><Icon n={theme.dark ? 'sun' : 'moon'} /><span>{theme.dark ? 'Light' : 'Dark'}</span></button>
      <button className="me" onClick={() => setMenu(!menu)} aria-expanded={menu}><span className="face" data-role={me.role}>{me.name.split(' ').map((w) => w[0]).join('')}</span><span><b>{me.name}</b><small>{ROLE[me.role]}</small></span></button>
      {menu && <div className="me-menu"><p>{me.limitCents ? `You pay up to $${(me.limitCents / 100).toLocaleString('en-US')} without a second signature.` : me.role === 'AUDITOR' ? 'You read everything and change nothing.' : 'You open claims and hand them on.'}</p><button className="btn" onClick={() => void signOut()}>Sign out, {firstName(me.name)} <Kbd k="G X" /></button></div>}
    </nav>
    <main ref={main}>{page}</main>{overlay}<Toasts /></div>;
}
function useTheme() {
  const [dark, set] = useState(() => document.documentElement.dataset.theme === 'dark');
  return { dark, flip: () => { const d = !dark; document.documentElement.dataset.theme = d ? 'dark' : 'light'; try { localStorage.setItem('theme', d ? 'dark' : 'light'); } catch { /* only for this visit */ } set(d); } };
}

function App() {
  const s = useStore(); const [ready, setReady] = useState(false);
  useEffect(() => { void loadMe().then(() => setReady(true)); const out = () => { if (store.me) { forget(); } }; window.addEventListener('signed-out', out); return () => window.removeEventListener('signed-out', out); }, []);
  if (!ready) return null;
  return s.me ? <Shell key={s.me.id} /> : <SignIn />;
}

const film = new URLSearchParams(location.search).has('film');
const root = createRoot(document.getElementById('root')!);
if (film) void import('./film.ts').then((f) => f.prepare()).then((begin) => { root.render(<App />); begin(); });
else root.render(<App />);
