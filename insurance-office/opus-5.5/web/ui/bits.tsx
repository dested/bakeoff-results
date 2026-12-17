import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ClaimRow, Status } from '../../shared/types.ts';
import { sayKey, useKeys } from '../lib/keys.ts';
import { nameOf } from '../lib/store.ts';
import { parseUsd, usd } from '../../shared/money.ts';
import { cue } from '../lib/sound.ts';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

const PATHS: Record<string, string> = {
  search: 'M7 12.2A5.2 5.2 0 1 0 7 1.8a5.2 5.2 0 0 0 0 10.4ZM11 11l3.4 3.4',
  check: 'M2.8 8.4 6.4 12l6.8-7.6', cross: 'M4 4l8 8M12 4l-8 8', down: 'M4 6.2 8 10l4-3.8', right: 'M6.2 4 10 8l-3.8 4', left: 'M9.8 4 6 8l3.8 4',
  phone: 'M3.2 2.2h2.4l1.2 3.2-1.6 1.2a8 8 0 0 0 4.2 4.2l1.2-1.6 3.2 1.2v2.4c0 .7-.6 1.2-1.3 1.2C6.6 13.6 2.4 9.4 2 3.5c0-.7.5-1.3 1.2-1.3Z',
  mail: 'M2 3.8h12v8.4H2zM2.4 4.2 8 8.6l5.6-4.4', out: 'M8 2v8.4M4.6 7 8 10.6 11.4 7M2.6 13.6h10.8', person: 'M8 8a2.8 2.8 0 1 0 0-5.6A2.8 2.8 0 0 0 8 8ZM2.8 14c.4-2.8 2.5-4.4 5.2-4.4s4.8 1.6 5.2 4.4',
  warn: 'M8 2.2 14.4 13.4H1.6zM8 6.4v3.2M8 11.4v.2', pen: 'M3 13l.6-2.8L11 2.8l2.2 2.2-7.4 7.4z', filter: 'M2 3.6h12M4.4 8h7.2M6.6 12.4h2.8', plus: 'M8 3v10M3 8h10',
  clock: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM8 4.8V8l2.2 1.6', eye: 'M1.6 8S4 3.8 8 3.8 14.4 8 14.4 8 12 12.2 8 12.2 1.6 8 1.6 8ZM8 9.8a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6Z',
  swap: 'M3 5.4h9.6M10 2.8l2.6 2.6L10 8M13 10.6H3.4M6 8l-2.6 2.6L6 13.2', clip: 'M12.6 7.4 7.4 12.6a3 3 0 0 1-4.2-4.2l5.6-5.6a2 2 0 0 1 2.8 2.8L6 11.2a1 1 0 0 1-1.4-1.4l4.8-4.8', print: 'M4.4 6V2.4h7.2V6M4.4 11.4H2.4V6h11.2v5.4h-2M4.4 9.4h7.2v4.2H4.4z', lock: 'M4 7.2h8v6H4zM5.6 7V5a2.4 2.4 0 0 1 4.8 0v2', home: 'M2.4 7.6 8 2.8l5.6 4.8M4 6.6v6.6h8V6.6', car: 'M2 11.4V8.2l1.8-3.8h8.4L14 8.2v3.2zM2.4 8h11.2M4.6 11.4v1.4M11.4 11.4v1.4', boat: 'M2 10h12l-1.8 3.2H3.8zM7.6 10V2.6l4.6 5.6H7.6',
};
export const Icon = ({ name, size = 16 }: { name: keyof typeof PATHS | string; size?: number }) =>
  <svg class="icon" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true"><path d={PATHS[name]} /></svg>;
export const productIcon = (p: string) => ({ HOME: 'home', CAR: 'car', BOAT: 'boat' })[p] ?? 'home';

export const Kbd = ({ k }: { k: string }) => <kbd>{sayKey(k)}</kbd>;

/** Four states, one circle that fills up. Readable without color. */
export const STATUS: Record<Status, string> = { new: 'New', open: 'Open', decided: 'Decided', closed: 'Closed' };
export function StatusMark({ s, label = true }: { s: Status; label?: boolean }) {
  const fill = { new: 0, open: 0.38, decided: 0.72, closed: 1 }[s];
  const c = 2 * Math.PI * 2.5;
  return <span class={`status status-${s}`} title={STATUS[s]}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <circle cx="6" cy="6" r="5" class="ring" />{fill > 0 && <circle cx="6" cy="6" r="2.5" class="fill" stroke-dasharray={`${c * fill} ${c}`} transform="rotate(-90 6 6)" />}</svg>{label && STATUS[s]}</span>;
}
export const initials = (n: string) => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('');
export const Who = ({ id, none = 'Nobody yet', short }: { id: string | null; none?: string; short?: boolean }) => id
  ? <span class="who"><i aria-hidden="true">{initials(nameOf(id))}</i>{short ? nameOf(id).split(' ')[0] : nameOf(id)}</span> : <span class="who nobody">{none}</span>;

export function Button({ k, kind = 'plain', children, ...p }: { k?: string; kind?: 'main' | 'plain' | 'quiet' | 'danger'; children: ComponentChildren } & Omit<JSX.IntrinsicElements['button'], 'kind' | 'children'>) {
  return <button type="button" {...p} class={cx('btn', `btn-${kind}`, p.class as string)} onClick={e => { cue('click'); (p.onClick as any)?.(e); }}>{children}{k && <Kbd k={k} />}</button>;
}

/** A row of choices that is one stop for Tab. The arrows move the choice, and so does a click. */
export function Choices<T extends string>({ label, options, value, onPick }: { label: string; options: { v: T; label: string; title?: string; weak?: boolean }[]; value: T | ''; onPick: (v: T) => void }) {
  const ref = useRef<HTMLDivElement>(null), at = options.findIndex(o => o.v === value);
  const keys = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    const i = at < 0 ? (d > 0 ? 0 : options.length - 1) : (at + d + options.length) % options.length;
    onPick(options[i].v); ref.current!.querySelectorAll('button')[i].focus();
  };
  return <div class="chips" role="radiogroup" aria-label={label} ref={ref} onKeyDown={keys}>{options.map((o, i) => <button type="button" role="radio" aria-checked={o.v === value} tabIndex={(at < 0 ? i === 0 : i === at) ? 0 : -1} class={cx('chip', o.v === value && 'on', o.weak && 'chip-no')} title={o.title} onClick={() => onPick(o.v)}>{o.label}</button>)}</div>;
}
export function Field({ label, hint, error, children, wide }: { label: string; hint?: ComponentChildren; error?: string | null; children: ComponentChildren; wide?: boolean }) {
  return <label class={cx('field', wide && 'wide')}><span class="field-label">{label}</span>{children}{error ? <span class="field-error">{error}</span> : hint ? <span class="field-hint">{hint}</span> : null}</label>;
}
/** A dollar amount as people type it: 1200, 1,200.50, $1200 */
export function MoneyInput({ cents, onCents, ...p }: { cents: number | null; onCents: (c: number | null) => void } & Omit<JSX.IntrinsicElements['input'], 'value'>) {
  const [text, setText] = useState(cents == null ? '' : (cents / 100).toFixed(2));
  const last = useRef(cents), box = useRef<HTMLInputElement>(null);
  // A value set from outside is written out, but never while somebody is typing in the field: what they type is theirs.
  useEffect(() => { if (cents !== last.current && document.activeElement !== box.current) { last.current = cents; setText(cents == null ? '' : (cents / 100).toFixed(2)); } }, [cents]);
  return <span class="money-input"><i>$</i><input ref={box} inputMode="decimal" autocomplete="off" {...(p as any)} value={text}
    onInput={e => { const v = e.currentTarget.value; setText(v); last.current = v.trim() ? parseUsd(v) : null; onCents(last.current); }}
    onBlur={() => { if (last.current != null) setText((last.current / 100).toFixed(2)); }} aria-invalid={text.trim() !== '' && parseUsd(text) == null} /></span>;
}

/** Keeps the focus where somebody expects it when something opens. */
export const useFocus = <T extends HTMLElement>(select = false) => {
  const ref = useRef<T>(null);
  useLayoutEffect(() => { ref.current?.focus({ preventScroll: false }); if (select) (ref.current as any)?.select?.(); }, []);
  return ref;
};
export function useOutside(ref: { current: HTMLElement | null }, close: () => void) {
  useEffect(() => {
    const f = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const t = setTimeout(() => addEventListener('pointerdown', f, true), 0);
    return () => { clearTimeout(t); removeEventListener('pointerdown', f, true); };
  }, []);
}
export function Dialog({ title, onClose, children, width = 520 }: { title: string; onClose: () => void; children: ComponentChildren; width?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const from = useRef(document.activeElement as HTMLElement | null);
  useKeys([{ key: 'Escape', label: 'Close', run: onClose, bar: true, typing: true }], { modal: true, title });
  useEffect(() => {
    if (!ref.current!.contains(document.activeElement)) ref.current!.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const f = [...ref.current!.querySelectorAll<HTMLElement>('button,input,select,textarea,a[href],[tabindex="0"]')].filter(x => !x.hasAttribute('disabled') && x.offsetParent);
      if (!f.length) return;
      const a = document.activeElement;
      if (e.shiftKey && (a === f[0] || a === ref.current)) { e.preventDefault(); f.at(-1)!.focus(); } else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    };
    addEventListener('keydown', trap, true);
    return () => { removeEventListener('keydown', trap, true); from.current?.focus?.(); };
  }, []);
  return <div class="veil" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}><div class="dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} style={{ width: `${width}px` }}>
    <header><h2>{title}</h2><button type="button" class="icon-btn" onClick={onClose} aria-label="Close"><Icon name="cross" /></button></header>{children}</div></div>;
}

/** What is wrong or worth knowing about a claim, in one or two words. */
export function Flags({ r }: { r: ClaimRow }) {
  return <>{r.asking && <span class="flag flag-red">Customer is waiting</span>}{r.status !== 'closed' && r.overdue && <span class="flag flag-red">{r.quiet} days quiet</span>}
    {!r.covered && <span class="flag flag-amber" title={r.coverWhy}>Not covered</span>}
    {!!r.waitingCents && <span class="flag flag-blue">Waiting for a signature</span>}</>;
}
export const Money = ({ c, dim }: { c: number | null | undefined; dim?: boolean }) => c == null ? <span class="none">–</span> : <span class={cx('num', (dim || c === 0) && 'zero', c < 0 && 'neg')}>{usd(c)}</span>;
export const Empty = ({ children }: { children: ComponentChildren }) => <p class="empty">{children}</p>;
