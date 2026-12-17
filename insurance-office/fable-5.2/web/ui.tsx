import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { createPortal } from 'react-dom';
import { useKeys } from './keys.ts';
import { changed, store, useStore } from './store.ts';
import { fold, toCents, usd } from '../shared/format.ts';
import type { Status, Step } from '../shared/model.ts';
import { STATUS_NAME } from '../shared/rules.ts';
import { day } from '../shared/format.ts';

// ---- icons, drawn on a 16 grid
const PATHS: Record<string, string> = {
  sun: 'M8 5.2a2.8 2.8 0 1 1 0 5.600 2.800 2.800 0 0 1 0-5.600zM8 1.500v1.600M8 12.900v1.600M1.500 8h1.600M12.900 8h1.600M3.400 3.400l1.100 1.100M11.500 11.500l1.100 1.100M12.600 3.400l-1.100 1.100M4.500 11.500l-1.100 1.100',
  folder: 'M2 4.500V12a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H8L6.500 3.500H3a1 1 0 0 0-1 1z',
  money: 'M2 4.500h12v7H2zM8 6.300a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM4 6.500v3M12 6.500v3',
  people: 'M6 7.500a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600zM1.800 13c0-2.300 1.900-3.700 4.200-3.700s4.200 1.400 4.200 3.700M10.800 7.300a2 2 0 1 0-.7-3.900M11.600 9.500c1.600.3 2.700 1.500 2.700 3.200',
  card: 'M4 2h6l2.500 2.500V14H4zM10 2v2.500h2.500M6 7.500h4.500M6 10h4.500',
  chart: 'M2 13.500h12M4 11V7.500M7 11V4M10 11V6M13 11V2.500',
  clock: 'M8 2.300a5.700 5.700 0 1 1 0 11.400A5.700 5.700 0 0 1 8 2.300zM8 5v3.200l2.200 1.400',
  help: 'M8 2.300a5.700 5.700 0 1 1 0 11.400A5.700 5.700 0 0 1 8 2.300zM6.300 6.500c0-1 .8-1.600 1.700-1.600s1.700.6 1.700 1.500c0 1.200-1.700 1.300-1.700 2.500M8 10.900v.2',
  clip: 'M11.500 6.500l-4.700 4.700a1.800 1.800 0 0 1-2.500-2.500l5.300-5.300a2.900 2.900 0 0 1 4.100 4.100l-5.600 5.600',
  search: 'M7 2.800a4.200 4.200 0 1 1 0 8.400 4.200 4.200 0 0 1 0-8.400zM10.200 10.200l3.300 3.300',
  check: 'M3 8.500l3.200 3.200L13 4.800', x: 'M4 4l8 8M12 4l-8 8', plus: 'M8 3v10M3 8h10', right: 'M6 3.500L10.500 8 6 12.500', left: 'M10 3.500L5.500 8 10 12.500', down: 'M3.500 6L8 10.500 12.500 6', up: 'M3.500 10L8 5.500 12.500 10',
  filter: 'M2 3.500h12L9.500 8.700V13l-3-1.500V8.700z', save: 'M4 2.500h8V14l-4-2.800L4 14z', out: 'M8 10V2.500M5 5l3-2.700L11 5M3 9.500V13h10V9.500', phone: 'M3.500 2.500h2.300l1.200 3-1.500 1.100a8 8 0 0 0 3.900 3.900L10.500 9l3 1.200v2.300a1 1 0 0 1-1.100 1A10.300 10.300 0 0 1 2.500 3.600a1 1 0 0 1 1-1.100z',
  mail: 'M2 4h12v8.500H2zM2.300 4.300L8 9l5.700-4.700', pin: 'M8 14S3.500 9.800 3.500 6.500a4.500 4.500 0 0 1 9 0C12.500 9.800 8 14 8 14zM8 5a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z', home: 'M2.500 7.500L8 3l5.500 4.500M4 6.500V13h8V6.500', car: 'M2 10.500V8.300l1.200-.5L4.500 5h7l1.300 2.800 1.200.5v2.200zM2.800 10.500v1.500M13.200 10.500v1.500M4.800 9h.1M11.100 9h.1', boat: 'M2 10h12l-1.800 3H3.800zM8 2.500V10M8 3.500l4 5H8', alert: 'M8 2.500L14.500 13.500h-13zM8 6.500v3.500M8 11.600v.2', pen: 'M3 13l.7-2.900L10.800 3a1.400 1.400 0 0 1 2 0l.2.2a1.400 1.400 0 0 1 0 2L5.900 12.300zM9.700 4.200l2.100 2.100', swap: 'M3 5.500h9.500M10 3l2.500 2.500L10 8M13 10.500H3.500M6 8l-2.500 2.500L6 13', lock: 'M4 7.500h8V13H4zM5.500 7.500V5.300a2.500 2.500 0 0 1 5 0v2.200', moon: 'M12.800 9.600A5.300 5.300 0 0 1 6.400 3.200 5.300 5.300 0 1 0 12.800 9.600z', undo: 'M5.500 3L2.500 6l3 3M2.500 6H10a3.500 3.500 0 0 1 0 7H6.500', columns: 'M2.500 3h11v10h-11zM6.200 3v10M9.800 3v10', sort: 'M5 3v10M5 13l-2.300-2.500M5 13l2.300-2.500M11 13V3M11 3L8.700 5.500M11 3l2.300 2.500', diary: 'M3 3.500h10V13H3zM3 6.500h10M5.500 2v2.500M10.500 2v2.500', stop: 'M8 2.300a5.700 5.700 0 1 1 0 11.400A5.700 5.700 0 0 1 8 2.300zM4 12L12 4',
};
export function Icon({ n, size = 16 }: { n: string; size?: number }) {
  return <svg className="icon" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[n] ?? ''} /></svg>;
}
export const Kbd = ({ k }: { k: string }) => <span className="kbds" aria-hidden="true" data-k={k}>{k.split(' ').map((x, i) => <kbd key={i}>{x}</kbd>)}</span>;

export function Button({ children, k, kind = '', icon, onClick, disabled, type = 'button', title, autoFocus, id }: { children?: ReactNode; k?: string; kind?: '' | 'main' | 'quiet' | 'bad' | 'link'; icon?: string; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void; disabled?: boolean; type?: 'button' | 'submit'; title?: string; autoFocus?: boolean; id?: string }) {
  return <button id={id} type={type} className={`btn ${kind}`} onClick={onClick} disabled={disabled} title={title} autoFocus={autoFocus}>{icon && <Icon n={icon} />}{children !== undefined && <span>{children}</span>}{k && <Kbd k={k} />}</button>;
}

export const StatusTag = ({ s }: { s: Status }) => <span className={`status s-${s}`}><i />{STATUS_NAME[s]}</span>;

export function DueText({ step }: { step: Step }) {
  useStore();
  if (!step.due) return null;
  if (step.late > 0) return <span className={step.late > 30 ? 'due very' : 'due late'}>{step.late}d late</span>;
  return <span className="due">{step.due === store.today ? 'today' : day(step.due, store.today)}</span>;
}
export function Who({ id, me }: { id: string | null | undefined; me?: boolean }) {
  const p = id ? store.people.get(id) : null;
  if (!p) return <span className="dim">nobody</span>;
  return <span className={p.left ? 'who left' : 'who'} title={p.left ? `Left on ${day(p.left)}` : p.team ?? undefined}>{me && p.id === store.me?.id ? 'you' : p.name}{p.left && <small> left</small>}</span>;
}
export const Money = ({ c, short, dash = true }: { c: number | null | undefined; short?: boolean; dash?: boolean }) => c === null || c === undefined ? <>{dash ? '–' : ''}</> : <>{usd(c, short)}</>;
export const ProductIcon = ({ p }: { p: string }) => <Icon n={p === 'HOME' ? 'home' : p === 'CAR' ? 'car' : 'boat'} />;

// ---- toasts
export interface ToastT { id: number; text: ReactNode; kind: 'ok' | 'bad' | 'news'; act?: { label: string; run: () => void } }
let toasts: ToastT[] = []; let toastN = 0;
export function toast(text: ReactNode, kind: ToastT['kind'] = 'ok', act?: ToastT['act'], ms = kind === 'bad' ? 9000 : act ? 8000 : 4200) {
  // One step back is all that is offered: what was done before this can't be undone by itself any more.
  if (kind === 'ok') toasts = toasts.filter((t) => !t.act);
  const id = ++toastN; toasts = [...toasts, { id, text, kind, act }].slice(-4); changed();
  setTimeout(() => dropToast(id), ms);
}
export function dropToast(id: number) { if (toasts.some((t) => t.id === id)) { toasts = toasts.filter((t) => t.id !== id); changed(); } }
export function clearToasts(only?: ToastT['kind']) { toasts = only ? toasts.filter((t) => t.kind !== only) : []; changed(); }
export const complain = (e: unknown) => toast(e instanceof Error ? e.message : String(e), 'bad');
export function Toasts() {
  useStore();
  useKeys({ 'Ctrl+z': () => { const t = [...toasts].reverse().find((x) => x.act?.label === 'Undo'); if (!t) return false; t.act!.run(); dropToast(t.id); } }, { on: toasts.some((t) => t.act?.label === 'Undo') });
  return <div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}><Icon n={t.kind === 'bad' ? 'alert' : t.kind === 'news' ? 'people' : 'check'} /><span>{t.text}</span>{t.act && <button className="btn link" onClick={() => { t.act!.run(); dropToast(t.id); }}>{t.act.label}{t.act.label === 'Undo' && <Kbd k="Ctrl Z" />}</button>}<button className="x" onClick={() => dropToast(t.id)} aria-label="Dismiss"><Icon n="x" size={12} /></button></div>)}</div>;
}

// ---- dialog
export function Dialog({ title, children, onClose, wide, foot, go }: { title: ReactNode; children: ReactNode; onClose: () => void; wide?: boolean; foot?: ReactNode; go?: boolean /* start on the main button, not on the first field */ }) {
  const box = useRef<HTMLDivElement>(null); const tid = useId();
  useKeys({ Escape: onClose, 'Ctrl+Enter': () => { const m = box.current?.querySelector<HTMLButtonElement>('footer .main'); if (!m) return false; if (!m.disabled) m.click(); }, Tab: (e) => trap(e, box.current), 'Shift+Tab': (e) => trap(e, box.current) }, { only: true, typing: true });
  useLayoutEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    const q = (sel: string) => box.current?.querySelector<HTMLElement>(sel) ?? null; const main = q('footer .main:not(:disabled)');
    const first = (go ? main : null) ?? q('[data-first], input:not([type=hidden]), textarea, select') ?? main ?? q('footer button, button');
    first?.focus(); if (first instanceof HTMLTextAreaElement) first.setSelectionRange(first.value.length, first.value.length);
    return () => was?.focus?.();
  }, []);
  return createPortal(<div className="veil" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><div ref={box} className={`dialog ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={tid}><header><h2 id={tid}>{title}</h2><button className="x" onClick={onClose} aria-label="Close"><Icon n="x" /></button></header><div className="dialog-body">{children}</div>{foot && <footer>{foot}</footer>}</div></div>, document.body);
}
function trap(e: KeyboardEvent, box: HTMLElement | null): void | false {
  if (!box) return false;
  const all = [...box.querySelectorAll<HTMLElement>('button, input, textarea, select, a[href], [tabindex="0"]')].filter((x) => !x.hasAttribute('disabled') && x.offsetParent !== null);
  if (!all.length) return false;
  const i = all.indexOf(document.activeElement as HTMLElement);
  if (e.shiftKey ? i <= 0 : i === all.length - 1 || i < 0) { (e.shiftKey ? all.at(-1)! : all[0]).focus(); return; }
  return false;
}

// ---- one list to choose from, used for every menu in the portal
export interface Pick { id: string; label: ReactNode; text?: string; hint?: ReactNode; group?: string; on?: boolean; off?: string; icon?: string }
export function Picker({ title, items, onPick, onClose, multi, anchor, placeholder, empty = 'Nothing matches.', free, foot }: { title: string; items: Pick[]; onPick: (id: string, keep: boolean) => void; onClose: () => void; multi?: boolean; anchor?: DOMRect | null; placeholder?: string; empty?: string; free?: (text: string) => Pick | null; foot?: ReactNode }) {
  const [q, setQ] = useState(''); const [at, setAt] = useState(() => Math.max(0, items.findIndex((i) => i.on))); const box = useRef<HTMLDivElement>(null); const list = useRef<HTMLDivElement>(null); const took = useRef(false);
  const shown = useMemo(() => {
    const words = fold(q).split(' ').filter(Boolean);
    const hit = items.filter((i) => { const t = fold(`${i.group ?? ''} ${i.text ?? (typeof i.label === 'string' ? i.label : i.id)}`); return words.every((w) => (' ' + t).includes(' ' + w) || t.includes(w)); });
    const f = fold(q); if (f) { const rank = (i: Pick) => { const l = fold(i.text ?? (typeof i.label === 'string' ? i.label : i.id)); const own = fold(typeof i.label === 'string' ? i.label : l); return own === f ? 0 : own.startsWith(f) ? 1 : (' ' + own).includes(' ' + f) ? 2 : 3; }; hit.sort((a, b) => rank(a) - rank(b)); }
    const extra = q.trim() && free ? free(q.trim()) : null; return extra ? [...hit, extra] : hit;
  }, [q, items, free]);
  const i = Math.min(at, shown.length - 1);
  const choose = (n: number, keep: boolean) => { const p = shown[n]; if (!p || p.off) return; if (!keep && !multi) onClose(); onPick(p.id, keep || !!multi); }; // closed first, so that a choice can open the next thing
  const step = (d: number) => { if (!shown.length) return; let n = i; do n = (n + d + shown.length) % shown.length; while (shown[n].off && n !== i); setAt(n); };
  useKeys({
    Escape: onClose, ArrowDown: () => step(1), ArrowUp: () => step(-1), PageDown: () => setAt(Math.min(shown.length - 1, i + 8)), PageUp: () => setAt(Math.max(0, i - 8)), Enter: () => { if (!multi) return choose(i, false); if (q || (!took.current && !shown[i]?.on)) choose(i, true); onClose(); }, Tab: () => { if (!multi) return; choose(i, true); took.current = true; setQ(''); },
    ...(multi ? { Space: () => { if (q) return false; choose(i, true); took.current = true; } } : {}),
  }, { only: true, typing: true });
  useEffect(() => { list.current?.querySelector('[data-at=true]')?.scrollIntoView({ block: 'nearest' }); }, [i, shown]);
  useLayoutEffect(() => { const was = document.activeElement as HTMLElement | null; box.current?.querySelector('input')?.focus(); return () => was?.focus?.(); }, []);
  const style = anchor ? { left: Math.max(8, Math.min(anchor.left, innerWidth - 340)), top: Math.min(anchor.bottom + 4, innerHeight - 300) } : undefined;
  let group: string | undefined;
  return createPortal(<div className={anchor ? 'veil clear' : 'veil top'} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={box} className={`picker ${anchor ? 'anchored' : ''}`} style={style} role="dialog" aria-label={title}>
      <div className="picker-head"><Icon n="search" /><input value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} placeholder={placeholder ?? title} aria-label={title} role="combobox" aria-expanded="true" aria-controls="picker-list" spellCheck={false} autoComplete="off" /></div>
      <div ref={list} className="picker-list" id="picker-list" role="listbox" aria-multiselectable={multi}>
        {shown.length === 0 && <p className="dim pad">{empty}</p>}
        {shown.map((p, n) => { const head = p.group !== group ? (group = p.group) : undefined; return <div key={p.id + n}>{head && <h4>{head}</h4>}<div role="option" aria-selected={!!p.on} aria-disabled={!!p.off} data-at={n === i} className={`pick ${n === i ? 'at' : ''} ${p.off ? 'off' : ''}`} title={p.off} onMouseMove={() => n !== i && setAt(n)} onMouseDown={(e) => { e.preventDefault(); choose(n, e.ctrlKey || e.metaKey); }}>{multi && <span className={`box ${p.on ? 'on' : ''}`}>{p.on && <Icon n="check" size={11} />}</span>}{p.icon && <Icon n={p.icon} />}<span className="pick-label">{p.label}</span>{!multi && p.on && <Icon n="check" size={13} />}{p.hint !== undefined && <span className="pick-hint">{p.hint}</span>}</div></div>; })}
      </div>
      <div className="picker-foot">{foot}{multi ? <><Kbd k="Enter" /> take it <Kbd k="Tab" /> take it and go on</> : <><Kbd k="↑ ↓" /> choose <Kbd k="Enter" /> take it</>} <Kbd k="Esc" /> leave</div>
    </div>
  </div>, document.body);
}

// ---- fields
export function Field({ label, children, hint, bad }: { label: string; children: ReactNode; hint?: ReactNode; bad?: string | null }) {
  return <label className={`field ${bad ? 'bad' : ''}`}><span className="field-label">{label}</span>{children}{(bad || hint) && <span className="field-hint">{bad || hint}</span>}</label>;
}
export function MoneyInput({ value, onChange, ref, id }: { value: string; onChange: (t: string) => void; ref?: Ref<HTMLInputElement>; id?: string }) {
  const bad = value.trim() !== '' && toCents(value) === null;
  return <span className={`money-in ${bad ? 'bad' : ''}`}><b>$</b><input id={id} ref={ref} value={value} onChange={(e) => onChange(e.target.value)} inputMode="decimal" autoComplete="off" spellCheck={false} onBlur={() => { const c = toCents(value); if (c !== null) onChange(plain(c)); }} /></span>;
}
export const plain = (c: number) => usd(c).replace('$', '');
export function useBusy(): [boolean, (f: () => Promise<unknown>) => Promise<void>] {
  const [busy, set] = useState(false); const on = useRef(false);
  return [busy, async (f) => { if (on.current) return; on.current = true; set(true); try { await f(); } catch (e) { complain(e); } finally { on.current = false; set(false); } }];
}
