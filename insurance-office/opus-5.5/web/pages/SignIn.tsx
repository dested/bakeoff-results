import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { get } from '../lib/api.ts';
import { useKeys } from '../lib/keys.ts';
import { sayError, signIn } from '../lib/store.ts';
import { cue } from '../lib/sound.ts';
import { sayDay } from '../../shared/dates.ts';
import { cx, initials } from '../ui/bits.tsx';
import { Mark } from '../ui/Shell.tsx';
import type { Role } from '../../shared/types.ts';

interface P { id: string; name: string; role: Role; team: string | null }
const GROUPS: { title: string; say: string; of: (p: P) => boolean }[] = [
  { title: 'Intake', say: 'Takes the calls, opens the claims, hands them on', of: p => p.role === 'intake' },
  { title: 'North Shore', say: '', of: p => p.team === 'North Shore' }, { title: 'South Shore', say: '', of: p => p.team === 'South Shore' }, { title: 'Harbor', say: '', of: p => p.team === 'Harbor' },
  { title: 'Auditors', say: 'Read everything, change nothing', of: p => p.role === 'auditor' },
];
export function SignIn() {
  const [d, set] = useState<{ today: string; people: P[]; open: Record<string, number> } | null>(null), [q, setQ] = useState(''), [at, setAt] = useState(0), [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const ask = () => get('/api/people').then(set).catch(e => { sayError(e); setTimeout(ask, 3000); }); void ask(); }, []);
  useLayoutEffect(() => input.current?.focus({ preventScroll: true }), []);
  const plain = (s: string) => s.toLowerCase();
  const groups = useMemo(() => GROUPS.map(g => ({ ...g, people: (d?.people ?? []).filter(g.of).filter(p => plain(`${p.name} ${p.team ?? ''} ${p.role}`).includes(plain(q.trim()))).sort((a, b) => +(b.role === 'supervisor') - +(a.role === 'supervisor') || a.name.localeCompare(b.name)) })), [d, q]);
  const flat = groups.flatMap(g => g.people);
  const choose = async (p: P | undefined) => { if (!p || busy) return; setBusy(true); cue('open'); try { await signIn(p.id); } catch (e) { sayError(e); setBusy(false); } };
  useKeys([{ key: 'ArrowDown', label: 'Down', run: () => setAt(a => Math.min(flat.length - 1, a + 1)), typing: true }, { key: 'ArrowUp', label: 'Up', run: () => setAt(a => Math.max(0, a - 1)), typing: true }, { key: 'Enter', label: 'Sign in', run: () => void choose(flat[at]), typing: true }], { title: 'Sign in' });
  return <div class="signin"><header><div class="brand big"><Mark size={40} /><b>Harbor &amp; Pine</b></div><p>Claims{d ? `, ${sayDay(d.today)}` : ''}</p></header>
    <div class="signin-in"><h1>Who is at this desk?</h1><input ref={input} value={q} onInput={e => { setQ(e.currentTarget.value); setAt(0); }} placeholder="Type your name, or choose it" aria-label="Your name" spellcheck={false} autocomplete="off" />
      <div class="desks">{groups.map(g => <section class={cx(!g.people.length && 'none-here')}><h2>{g.title}</h2>{g.people.map(p => <button type="button" data-user={p.id} class={cx(flat[at] === p && q && 'at')} onClick={() => void choose(p)}><i>{initials(p.name)}</i><span>{p.name}<small>{p.role === 'supervisor' ? 'Runs the team' : p.role === 'adjuster' ? `${d!.open[p.id]} open claims` : p.role === 'intake' ? 'Intake' : 'Auditor'}</small></span></button>)}</section>)}</div></div></div>;
}
