import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { activeLayers, layersChanged, lit, sayKey, useKeys } from '../lib/keys.ts';
import { go, path } from '../lib/router.ts';
import { boot, lastSeen, me, setTheme, signOut, theme, toasts, today, trouble } from '../lib/store.ts';
import { setSound, soundMode } from '../lib/sound.ts';
import { sayDay } from '../../shared/dates.ts';
import { cx, Dialog, Icon, initials, Kbd, useOutside } from './bits.tsx';
import { Search, searching } from './Search.tsx';
import type { Role } from '../../shared/types.ts';

export const Mark = ({ size = 28 }: { size?: number }) => <svg class="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
  <path d="M16 3 21.6 11.4h-2.7L23.4 18H17v3.6h-2V18H8.6l4.5-6.6h-2.7z" fill="currentColor" /><path class="water" d="M4.6 23.4c1.9 0 1.9 1.4 3.8 1.4s1.9-1.4 3.8-1.4 1.9 1.4 3.8 1.4 1.9-1.4 3.8-1.4 1.9 1.4 3.8 1.4 1.9-1.4 3.8-1.4M8.4 28.4c1.9 0 1.9-1.4 3.8-1.4s1.9 1.4 3.8 1.4 1.9-1.4 3.8-1.4 1.9 1.4 3.8 1.4" /></svg>;

const PLACES: { to: string; label: string; key: string; roles: Role[] }[] = [
  { to: '/', label: 'My day', key: 'g d', roles: ['intake', 'adjuster', 'supervisor', 'auditor'] },
  { to: '/new', label: 'Open a claim', key: 'g o', roles: ['intake', 'supervisor'] },
  { to: '/claims', label: 'Claims', key: 'g c', roles: ['intake', 'adjuster', 'supervisor', 'auditor'] },
  { to: '/payments', label: 'Payments', key: 'g p', roles: ['adjuster', 'supervisor', 'auditor'] },
  { to: '/customers', label: 'Customers', key: 'g u', roles: ['intake', 'adjuster', 'supervisor', 'auditor'] },
  { to: '/policies', label: 'Policies', key: 'g l', roles: ['intake', 'adjuster', 'supervisor', 'auditor'] },
  { to: '/numbers', label: 'Numbers', key: 'g n', roles: ['supervisor', 'auditor'] },
  { to: '/history', label: 'History', key: 'g h', roles: ['supervisor', 'auditor'] },
  { to: '/old-data', label: 'Old data', key: 'g x', roles: ['supervisor', 'auditor'] },
];
export const ROLE: Record<Role, string> = { intake: 'Intake', adjuster: 'Adjuster', supervisor: 'Supervisor', auditor: 'Auditor' };

export function Shell({ children }: { children: ComponentChildren }) {
  const p = me.value!;
  const [menu, setMenu] = useState(false), [help, setHelp] = useState(false);
  const undo = toasts.value.filter(t => t.action?.label === 'Undo').at(-1);
  const places = PLACES.filter(x => x.roles.includes(p.role));
  useKeys([
    { key: 'ctrl+k', label: 'Find anything', run: () => { searching.value = true; }, typing: true },
    { key: '/', label: 'Find', run: () => { searching.value = true; }, bar: true },
    { key: '?', label: 'All keys', run: () => setHelp(true), bar: true },
    ...places.map(x => ({ key: x.key, label: x.label, run: () => go(path.value === x.to ? x.to : lastSeen.get(x.to) ?? x.to) })),
    ...(undo ? [{ key: 'z', label: 'Undo', run: () => { undo.action!.run(); toasts.value = toasts.value.filter(t => t.id !== undo.id); }, bar: true }] : []),
  ], { title: 'Everywhere', base: true });
  useEffect(() => { document.title = `${places.find(x => x.to === path.value)?.label ?? path.value.split('/').pop()} · Harbor & Pine`; }, [path.value]);
  const on = (to: string) => to === '/' ? path.value === '/' : path.value === to || path.value.startsWith(to + '/');
  return <div class="shell">
    <header class="top">
      <a class="brand" href="/" aria-label="Harbor & Pine, my day"><Mark /><b>Harbor &amp; Pine</b></a>
      <nav aria-label="Places">{places.map(x => <a href={path.value === x.to ? x.to : lastSeen.get(x.to) ?? x.to} class={cx(on(x.to) && 'on')} aria-current={on(x.to) ? 'page' : undefined} title={sayKey(x.key)}>{x.label}</a>)}</nav>
      <button type="button" class="find" id="find" onClick={() => { searching.value = true; }}><Icon name="search" size={15} /><span>Name, last four of a policy, claim</span><kbd>/</kbd></button>
      <button type="button" class="me" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><i>{initials(p.name)}</i><span>{p.name}<small>{ROLE[p.role]}{p.team ? `, ${p.team}` : ''}</small></span><Icon name="down" size={12} /></button>
      {menu && <Menu close={() => setMenu(false)} />}
    </header>
    <main>{children}</main>
    <Bar />
    {searching.value && <Search />}
    {help && <Help close={() => setHelp(false)} />}
    <div class="toasts" role="status" aria-live="polite">{toasts.value.map(t => <div key={t.id} class={cx('toast', t.tone === 'no' && 'toast-no')}><Icon name={t.tone === 'ok' ? 'check' : 'warn'} size={15} /><span>{t.text}</span>
      {t.action && <button type="button" onClick={() => { t.action!.run(); toasts.value = toasts.value.filter(x => x.id !== t.id); }}>{t.action.label}{t === undo && <Kbd k="z" />}</button>}</div>)}</div>
  </div>;
}

function Menu({ close }: { close: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, close);
  useKeys([{ key: 'Escape', label: 'Close', run: close, bar: true }], { modal: true });
  useEffect(() => { ref.current?.querySelector('button')?.focus(); }, []);
  const choice = <T extends string>(label: string, now: T, options: [T, string][], set: (v: T) => void) => <fieldset><legend>{label}</legend><div class="segments">{options.map(([v, l]) => <button type="button" class={cx(now === v && 'on')} aria-pressed={now === v} onClick={() => set(v)}>{l}</button>)}</div></fieldset>;
  return <div class="menu" ref={ref}>
    {choice('Light', theme.value, [['light', 'Light'], ['dark', 'Dark'], ['auto', 'As my computer']], setTheme)}
    {choice('Sound', soundMode.value, [['off', 'Off'], ['cues', 'Cues'], ['music', 'Cues and quiet music']], setSound)}
    <button type="button" class="menu-item" onClick={() => { close(); void signOut(); }}>Sign out, or sign in as somebody else</button>
  </div>;
}

/** The keys that work right now, and whether the page is up to date. A key lights up when it is used. */
function Bar() {
  layersChanged.value;
  const seen = new Set<string>(), items: { k: string; label: string }[] = [];
  for (const l of activeLayers()) for (const b of l.get()) if (b.bar && !seen.has(b.show ?? b.key)) { seen.add(b.show ?? b.key); items.push({ k: b.show ?? b.key, label: b.label }); }
  return <footer class="bar"><div class="keys">{items.map(i => <span class={cx(lit.value === i.k && 'lit')}><kbd>{i.k.includes(' / ') ? i.k : sayKey(i.k)}</kbd>{i.label}</span>)}</div>
    <div class={cx('sync', trouble.value && 'bad')}>{trouble.value ? <><Icon name="warn" size={13} />Not connected. What you see may be old.</> : <>{boot.value?.second && <b class="second">A second copy. What is done here is not in the other one. </b>}{sayDay(today.value)} · up to date</>}</div></footer>;
}

function Help({ close }: { close: () => void }) {
  const below = useRef(activeLayers().map(l => ({ title: l.title, keys: l.get().map(b => ({ k: b.show ?? b.key, label: b.label })) })));
  return <Dialog title="Everything the keyboard does here" onClose={close} width={760}><div class="help">{below.current.filter(l => l.keys.length).map(l => <section><h3>{l.title || 'This page'}</h3>
    <dl>{[...new Map(l.keys.map(k => [k.k + k.label, k])).values()].map(k => <><dt><kbd>{k.k.includes(' / ') ? k.k : sayKey(k.k)}</kbd></dt><dd>{k.label}</dd></>)}</dl></section>)}</div></Dialog>;
}
