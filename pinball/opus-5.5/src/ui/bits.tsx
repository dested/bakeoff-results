import { memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { create } from 'zustand';
import { useApp, type AppActions } from '../app/store';
import type { TableDef } from '../engine/types';

/** The controller swaps the actions in after boot, so always look them up at the moment of use. */
export const act = (): AppActions => useApp.getState().actions;

/** State only the interface cares about */
export const useUi = create<{ settings: boolean; fromWorkshop: boolean; draft: TableDef | null }>(() => ({ settings: false, fromWorkshop: false, draft: null }));

export const useTable = () => {
  const table = useApp((s) => s.tables.find((t) => t.id === s.currentId) ?? s.tables[0]);
  const draft = useUi((s) => s.draft);
  const workshop = useApp((s) => s.screen === 'workshop');
  return workshop && draft ? draft : table;
};

/** window keydown with the latest closure */
export function useKeydown(handler: (e: KeyboardEvent) => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const on = (e: KeyboardEvent) => ref.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}

/** Keeps Tab inside a dialog and puts focus back where it was */
export function useDialogFocus(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = ref.current;
    if (!el) return;
    el.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const all = [...el.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, a[href]')].filter((x) => x.tabIndex >= 0 && x.offsetParent);
      if (!all.length) return;
      const i = all.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey ? i <= 0 : i === all.length - 1 || i < 0) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
    };
    el.addEventListener('keydown', trap);
    return () => { el.removeEventListener('keydown', trap); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, [ref]);
}

/** Up / down arrows walk through the buttons of a list */
export function walkButtons(e: KeyboardEvent, root: HTMLElement | null) {
  if (!root || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return false;
  const all = [...root.querySelectorAll<HTMLButtonElement>('button[data-walk]')];
  const i = all.indexOf(document.activeElement as HTMLButtonElement), d = e.key === 'ArrowDown' ? 1 : -1;
  all[i < 0 ? 0 : (i + d + all.length) % all.length]?.focus();
  act().blip('move');
  e.preventDefault();
  return true;
}

export const Key = ({ children, className = '' }: { children: ReactNode; className?: string }) => <kbd className={`keycap font-sans ${className}`}>{children}</kbd>;

// ---------------------------------------------------------------- big names
/** Sets a name as large as its column allows, on one to three lines. */
export function FitName({ text, font, max, className = '' }: { text: string; font: string; max: number; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [fit, setFit] = useState<{ lines: string[]; size: number }>({ lines: [text], size: max * 10 });
  useLayoutEffect(() => {
    let live = true;
    const measure = () => {
      const el = ref.current;
      if (!el || !live) return;
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.font = `100px ${font}`;
      const w = (s: string) => { const m = ctx.measureText(s); return Math.max(m.width, m.actualBoundingBoxRight + Math.max(0, m.actualBoundingBoxLeft)) / 100; };
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), width = el.clientWidth * 0.97, cap = Math.min(max * rem, innerHeight * 0.135);
      const words = text.split(/\s+/);
      let best = { lines: [text], size: 0, value: 0 };
      for (let n = 1; n <= Math.min(3, words.length); n++) {
        for (const lines of splits(words, n)) {
          const size = Math.min(cap / (n === 1 ? 1 : n === 2 ? 1.2 : 1.6), width / Math.max(...lines.map(w)));
          if (size * (1 + (n - 1) * 0.2) > best.value * 1.12) best = { lines, size, value: size * (1 + (n - 1) * 0.2) };
          else if (n === best.lines.length && size > best.size) best = { lines, size, value: size * (1 + (n - 1) * 0.2) };
        }
      }
      setFit({ lines: best.lines, size: best.size });
    };
    measure();
    document.fonts.load(`40px ${font}`, text).then(measure, () => {});
    const ro = new ResizeObserver(measure);
    ro.observe(ref.current!);
    return () => { live = false; ro.disconnect(); };
  }, [text, font, max]);
  return (
    <h1 ref={ref} className={className} style={{ fontFamily: font, fontSize: fit.size, lineHeight: 0.98, paddingBottom: '0.08em' }} aria-label={text}>
      {fit.lines.map((l, i) => <span key={i} className="block whitespace-nowrap">{l}</span>)}
    </h1>
  );
}
function splits(words: string[], n: number): string[][] {
  if (n === 1) return [[words.join(' ')]];
  const out: string[][] = [];
  for (let i = 1; i <= words.length - n + 1; i++) for (const rest of splits(words.slice(i), n - 1)) out.push([words.slice(0, i).join(' '), ...rest]);
  return out;
}

// ---------------------------------------------------------------- score reels
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
/** One drum. Like the real thing it only ever rolls forwards. */
const Reel = memo(function Reel({ digit, className }: { digit: number; className: string }) {
  const ref = useRef<HTMLSpanElement>(null), pos = useRef(digit);
  useLayoutEffect(() => {
    const el = ref.current!, from = pos.current % 10, to = digit >= from ? digit : digit + 10;
    pos.current = to;
    const at = (p: number) => `translateY(${-p * 5}%)`;
    el.style.transform = at(to);
    if (from !== to && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ transform: at(from) }, { transform: at(to) }], { duration: 170, easing: 'cubic-bezier(.3,0,.3,1.25)' });
  }, [digit]);
  return <span className={`reel ${className}`}><span ref={ref}>{DIGITS.map((d, i) => <i key={i}>{d}</i>)}</span></span>;
});
export function Reels({ value, min = 6, className = '' }: { value: number; min?: number; className?: string }) {
  const s = String(Math.max(0, Math.floor(value))), all = s.padStart(min, '0');
  return (
    <span className={`reels ${className}`} role="img" aria-label={`${s} points`}>
      {[...all].map((d, i) => {
        const left = all.length - i;
        return <Reel key={left} digit={+d} className={`${i > 0 && left % 3 === 0 ? 'reel-gap' : ''} ${left > s.length ? 'reel-idle' : ''}`} />;
      })}
    </span>
  );
}
