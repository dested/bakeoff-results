import { useEffect, useState } from 'preact/hooks';
import type { HistoryRow, Issue } from '../../shared/types.ts';
import { get } from '../lib/api.ts';
import { go, query } from '../lib/router.ts';
import { boot, claimById, me, nameOf, openFrom, people, sayError, seq } from '../lib/store.ts';
import { fieldName, sayAt, sayValue } from '../lib/changes.ts';
import { List, type Column, type Facet } from '../ui/List.tsx';
import { cx, Empty, Icon } from '../ui/bits.tsx';
import { Found, settled } from './Claim.tsx';
import { useRows } from './Lists.tsx';

type Row = HistoryRow & { customer: string };
const kindOf = (f: string) => f.startsWith('payment ') ? 'payment' : f;
const facets: Facet<Row>[] = [
  { id: 'who', label: 'Who', main: true, get: h => h.userId, say: nameOf }, { id: 'what', label: 'What', main: true, get: h => kindOf(h.field), say: v => v === 'payment' ? 'Payment' : fieldName(v) },
  { id: 'day', label: 'Day', main: true, get: h => h.at.slice(0, 10) }, { id: 'role', label: 'Role', get: h => people.value.get(h.userId)?.role ?? 'import', say: v => v === 'import' ? 'The import' : v[0].toUpperCase() + v.slice(1) },
];
const columns: Column<Row>[] = [
  { id: 'id', label: 'Line', width: 62, align: 'right', desc: true, get: h => h.id }, { id: 'at', label: 'When', width: 118, desc: true, get: h => h.at, cell: h => <span class="num">{sayAt(h.at)}</span> },
  { id: 'who', label: 'Who', width: 190, get: h => nameOf(h.userId) }, { id: 'entity', label: 'On', width: 84, get: h => h.entityId, cell: h => <b class="num">{h.entityId}</b> }, { id: 'customer', label: 'Customer', width: 150, get: h => h.customer },
  { id: 'what', label: 'What', width: 130, get: h => fieldName(h.field) }, { id: 'from', label: 'From', width: 150, grow: 1, get: h => sayValue(h.field, h.from) }, { id: 'to', label: 'To', width: 150, grow: 1, get: h => sayValue(h.field, h.to) }, { id: 'why', label: 'Why', width: 200, grow: 1.6, get: h => h.why },
];
export function HistoryPage() {
  const rows = useRows<Row>('history'), [seal, setSeal] = useState<{ rows: number; notes: number; ok: boolean; brokenAt: string | null } | null>(null);
  useEffect(() => { void get('/api/history/check').then(setSeal).catch(sayError); }, [seq.value]);
  if (!rows) return <div class="loading" />;
  return <List def={{ id: 'history', noun: ['line', 'lines'], rows, idOf: h => String(h.id), columns, facets, text: h => `${h.entityId} ${h.customer} ${nameOf(h.userId)} ${fieldName(h.field)} ${h.why}`, start: 'q=&sort=-id',
    presets: [{ name: 'Everything', query: 'q=' }, { name: 'By people', query: 'role=intake,adjuster,supervisor' }, { name: 'Payments', query: 'what=payment' }, { name: 'Money set aside', query: 'what=reserveCents' }, { name: 'By the import', query: 'role=import' }],
    open: (h, ids, label) => { if (h.entity === 'payment' || /^payment P/.test(h.field)) { go(`/payments/${/P\d+/.exec(h.field)?.[0] ?? h.entityId}`); return; } if (h.entity !== 'claim') { go(`/customers/${h.entityId}`); return; } const m = new Map(rows.map(r => [String(r.id), r])); openFrom([...new Set(ids.map(i => m.get(i)!).filter(r => r.entity === 'claim').map(r => r.entityId))], label, `/history?${query.value}`, h.entityId); },
    head: seal && <span class={cx('seal', !seal.ok && 'late')} title="Each line is sealed with the one before it, and so is each note. One that is changed, taken out or slipped in breaks every seal after it."><Icon name={seal.ok ? 'lock' : 'warn'} size={13} />{seal.ok ? `${me.value!.role === 'supervisor' ? `${seal.rows.toLocaleString('en-US')} lines in all offices` : `${seal.rows.toLocaleString('en-US')} lines`}, checked: none altered` : `Altered at ${seal.brokenAt}`}</span>,
    empty: /^p\d{5}$/i.test(query.value.get('q') ?? '') ? <>Nothing has happened to it since the move. <a class="link" href={`/payments/${query.value.get('q')!.toUpperCase()}`}>Everything known about {query.value.get('q')!.toUpperCase()}</a></> : 'Nothing here. The history starts with the move from the old program, which kept none.' }} />;
}

const KINDS: [string, string, string][] = [
  ['no-claim', 'A payment for a claim that is not there', 'Kept and counted.'], ['over-limit', 'Claims paid past the policy limit', 'Left as paid, marked.'], ['paid-not-covered', 'Claims paid that were not covered', 'Left as paid, marked.'],
  ['open-not-covered', 'Open claims that are not covered', 'Marked. Nothing can be paid on them.'], ['left', 'Open claims with somebody who has left', 'On the supervisor’s list to hand on.'], ['nobody', 'Claims nobody was ever given', 'On the supervisor’s and on intake’s list.'],
  ['same-loss', 'Two claims for one loss, perhaps', 'Each points to the other.'], ['closed-reserve', 'Closed claims with money still set aside', 'Set to nothing. The history shows what it was.'], ['twice', 'Customers who were in twice', 'Shown as one. Both numbers find them.'],
  ['namesake', 'Parents and children with one name', 'Left as two people.'], ['email', 'One email for two customers', 'Left as two. They may share it, or one is wrong.'], ['dates', 'Dates written two ways', 'Read into one form.'], ['units', 'Amounts in dollars and in cents', 'Each read by its own unit.'], ['phones', 'Phone numbers written two ways', 'Written one way.'], ['voids', 'Payments stopped and sent again', 'Not counted twice.'],
];
export function OldDataPage() {
  const [all, set] = useState<Issue[] | null>(null), kind = query.value.get('kind');
  const load = () => get<Issue[]>('/api/issues').then(set).catch(sayError);
  useEffect(() => { void load(); }, [seq.value]);
  if (!all) return <div class="loading" />;
  const of = (k: string) => all.filter(i => i.kind === k), shown = kind ? of(kind) : [], left = all.filter(i => i.needs && !i.doneBy).length, may = me.value!.role === 'supervisor';
  const inHand = (i: Issue) => settled(i, i.claimId ? claimById.value.get(i.claimId) : null);
  return <div class="page old"><header class="day-head"><div><h1>What was wrong in the old data</h1><p>{boot.value && `${all.length} findings${me.value!.team ? ` that concern ${me.value!.team} or everybody` : ''}. ${left} need a person to look at them.`} Nothing was thrown away, and every value that was changed has a line in the history.</p></div></header>
    <div class="old-cols"><ul class="kinds">{KINDS.filter(([k]) => of(k).length).map(([k, title, did]) => { const n = of(k), open = n.filter(i => i.needs && !i.doneBy && !inHand(i)).length; return <li><a href={`/old-data?kind=${k}`} class={cx(kind === k && 'on')}><b class="num">{['dates', 'units', 'phones', 'voids'].includes(k) ? '' : n.length}</b><span>{title}<small>{did}</small></span>{open > 0 ? <em class="flag flag-amber">{open} to do</em> : <Icon name="check" size={14} />}</a></li>; })}</ul>
      <div class="findings">{!kind && <Empty>Choose one on the left.</Empty>}{shown.map(i => { const r = i.claimId ? claimById.value.get(i.claimId) : null, done = inHand(i); return <div class="finding" key={i.id}>{(r || i.customerId) && <p class="finding-head">{r ? <a class="link" href={`/claims/${r.id}`}><span class="num">{r.id}</span> {r.customer}</a> : <a class="link" href={`/customers/${i.customerId}`}>{i.customerId}</a>}{r && <span class="dim">{r.office}, {nameOf(r.adjusterId) || 'nobody yet'}</span>}{done && <span class="ok-text">Taken care of since</span>}</p>}<Found i={done ? { ...i, needs: false } : i} may={may} done={() => void load()} /></div>; })}</div></div></div>;
}
