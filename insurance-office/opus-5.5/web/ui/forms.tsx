import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { addDays, sayDate, sayDay, weekday } from '../../shared/dates.ts';
import { me, people, today } from '../lib/store.ts';
import { usdShort } from '../../shared/money.ts';
import { cx, Kbd } from './bits.tsx';
import { isTyping, useKeys } from '../lib/keys.ts';

/** A day to look at something again: the usual ones are one click, any other is typed. */
export function FollowUp({ day, onDay, label = 'Look at it again', numbered }: { day: string | null; onDay: (d: string | null) => void; label?: string; numbered?: boolean }) {
  const [other, setOther] = useState('');
  const t = today.value, skip = (d: string) => weekday(d) === 6 ? addDays(d, 2) : weekday(d) === 0 ? addDays(d, 1) : d;
  const fri = addDays(t, ((5 - weekday(t) + 7) % 7) || 7);
  const usual: [string, string][] = [['Tomorrow', skip(addDays(t, 1))], ['Friday', fri], ['In a week', skip(addDays(t, 7))], ['In two weeks', skip(addDays(t, 14))]];
  useKeys(numbered ? usual.map(([l, d], i) => ({ key: String(i + 1), form: true, label: l, run: () => onDay(d), ...(i ? {} : { show: '1 / 4', label: 'Choose a day', bar: true }) })) : [], { title: 'Diary' });
  return <fieldset class="field follow">{label && <legend class="field-label">{label}</legend>}<div class="chips">{usual.map(([l, d], i) => <button type="button" class={cx('chip', day === d && 'on')} aria-pressed={day === d} title={sayDay(d)} onClick={() => onDay(day === d && !numbered ? null : d)}>{numbered && <Kbd k={String(i + 1)} />}{l}</button>)}
    <input type="date" aria-label="Another day" value={numbered ? other : day ?? ''} min={t} onInput={e => numbered ? setOther(e.currentTarget.value) : onDay(e.currentTarget.value || null)} onKeyDown={e => { if (numbered && e.key === 'Enter' && other) { e.preventDefault(); onDay(other); } }} class={cx((numbered ? other : day && !usual.some(u => u[1] === day)) && 'on')} />{numbered && other && <button type="button" class="btn btn-main" onClick={() => onDay(other)}>Take {sayDate(other, t)}</button>}</div>{day && <span class="field-hint">{sayDate(day, t)}, {sayDay(day).split(',')[0]}</span>}</fieldset>;
}

export interface Pickable { id: string; name: string; open: number; limitCents?: number | null; team?: string | null }
/** Who could take it, fewest open claims first. A number key picks, Enter confirms. */
export function PickAdjuster({ team, value, onPick, onEnter, even, gets, now, over }: { /** how many of the claims have more to pay than this adjuster may pay alone */ over?: Map<string, number>; team: Pickable[]; value: string | null; onPick: (id: string) => void; onEnter: () => void; even?: boolean; gets?: Map<string, number>; now?: string | null }) {
  const rows = [...(even ? [{ id: 'even', name: 'The same number to each', open: -1 }, { id: 'level', name: 'To whoever has the fewest', open: -1 }] as Pickable[] : []), ...team];
  const offices = new Set(team.map(p => p.team)).size;
  const most = Math.max(1, ...team.map(p => p.open + (gets?.get(p.id) ?? 0)));
  const [, tick] = useState(0), box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      // a window that is open over this one has the keys
      const veil = [...document.querySelectorAll('.veil')].at(-1);
      if (veil && !veil.contains(box.current)) return;
      // the arrows of another row of choices are not for this one
      const group = e.target instanceof HTMLElement ? e.target.closest('[role=radiogroup]') : null;
      if (group && group !== box.current && e.key.startsWith('Arrow')) return;
      const i = rows.findIndex(r => r.id === value);
      if (/^[1-9]$/.test(e.key) && rows[+e.key - 1]) { e.preventDefault(); e.stopPropagation(); onPick(rows[+e.key - 1].id); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); onPick(rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].id); }
      else if (e.key === 'Enter' && value && !(e.target instanceof HTMLElement && e.target.closest('button, a') && !e.target.closest('.adjuster'))) { e.preventDefault(); e.stopPropagation(); onEnter(); }
      tick(x => x + 1);
    };
    addEventListener('keydown', f, true);
    return () => removeEventListener('keydown', f, true);
  }, [value, rows.length, onEnter]);
  return <div class="adjusters" ref={box} role="radiogroup" aria-label="Adjuster">{rows.map((p, i) => <button type="button" role="radio" aria-checked={value === p.id} tabIndex={(value ? value === p.id : i === 0) ? 0 : -1} class={cx('adjuster', p.open < 0 && 'auto', value === p.id && 'on')} onClick={() => onPick(p.id)}>
    {i < 9 ? <Kbd k={String(i + 1)} /> : <span />}<span class="adjuster-name">{p.name}{offices > 1 && p.open >= 0 && <small>{p.team}</small>}{p.id === now ? <small>has it now</small> : p.open >= 0 && me.value?.role !== 'intake' && <small class={cx(!!over?.get(p.id) && 'late')}>pays up to {usdShort(people.value.get(p.id)?.limitCents)}{over?.get(p.id) ? `, less than ${over.get(p.id)} of these ${over.get(p.id) === 1 ? 'needs' : 'need'}` : ''}</small>}</span>{p.open >= 0 && <><span class="load"><i style={{ width: `${p.open / most * 100}%` }} />{gets?.get(p.id) ? <i class="more" style={{ width: `${gets.get(p.id)! / most * 100}%` }} /> : null}</span><span class="num adjuster-n">{p.open}{gets?.get(p.id) ? ` + ${gets.get(p.id)}` : ' open'}</span></>}</button>)}</div>;
}
