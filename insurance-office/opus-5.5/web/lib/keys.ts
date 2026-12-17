import { useLayoutEffect, useRef } from 'preact/hooks';
import { signal } from '@preact/signals';

export interface Binding {
  /** "n", "Enter", "ctrl+k", "shift+ArrowDown", "g c" */ key: string;
  label: string;
  run: (e: KeyboardEvent) => void;
  /** show it in the bar at the bottom */ bar?: boolean;
  /** works while somebody is typing in a field too */ typing?: boolean;
  /** written differently in the bar, for pairs like J K */ show?: string;
  /** works while the focus is on something inside a form: the keys of that form itself */ form?: boolean;
}
interface Layer { id: number; modal: boolean; get: () => Binding[]; title: string }
const layers: Layer[] = [];
let ids = 0;
export const layersChanged = signal(0);
export const lit = signal<string | null>(null);
let litTimer = 0, prefix = '', prefixTimer = 0;

export function useKeys(bindings: Binding[], opts: { modal?: boolean; title?: string; /** the keys that work on every page: asked last, shown last */ base?: boolean } = {}) {
  const ref = useRef(bindings);
  ref.current = bindings;
  const sig = bindings.map(b => b.key + b.label).join();
  // Before the page is painted, not after: somebody quick has pressed the next key by then.
  useLayoutEffect(() => {
    const l: Layer = { id: ++ids, modal: !!opts.modal, get: () => ref.current, title: opts.title ?? '' };
    opts.base ? layers.unshift(l) : layers.push(l);
    return () => { layers.splice(layers.indexOf(l), 1); layersChanged.value++; };
  }, []);
  useLayoutEffect(() => { layersChanged.value++; }, [sig]);
}
export function activeLayers(): Layer[] {
  const out: Layer[] = [];
  for (let i = layers.length - 1; i >= 0; i--) { out.push(layers[i]); if (layers[i].modal) break; }
  return out;
}
export const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes((t as HTMLInputElement).type)));

const name = (e: KeyboardEvent) => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const mods = (e.ctrlKey || e.metaKey ? 'ctrl+' : '') + (e.altKey ? 'alt+' : '') + (e.shiftKey && (e.key.length > 1 || /[a-z]/i.test(e.key)) ? 'shift+' : '');
  return mods + (k === ' ' ? 'Space' : k);
};
export const light = (b: Binding) => { lit.value = b.show ?? b.key; clearTimeout(litTimer); litTimer = window.setTimeout(() => { lit.value = null; }, 320); };

export function press(e: KeyboardEvent) {
  if (e.defaultPrevented || e.isComposing) return;
  const typing = isTyping(e.target), k = name(e);
  // A key held down moves through a list. It never signs, pays or closes a second time.
  const moves = /^(shift\+)?(Arrow(Up|Down)|j|k)$|^Page(Up|Down)$/.test(k);
  // Enter and Space belong to the button or the link that has the focus.
  const onButton = (k === 'Enter' || k === 'Space') && e.target instanceof HTMLElement && !!e.target.closest('button, a[href], summary, input[type=checkbox], input[type=radio], [role=radio]');
  if (onButton) return;
  // Somebody filling in a form who tabs to a link or a tick and goes on typing is still filling in the form.
  const inForm = e.target instanceof HTMLElement && e.target !== document.body && !!e.target.closest('form, .work, .dialog, .pop') && !/^(ctrl|alt)\+/.test(k) && k.replace('shift+', '').length === 1;
  const full = prefix ? `${prefix} ${k}` : k;
  const act = activeLayers();
  for (const l of act) for (const b of l.get()) {
    // after G only the two-key ones count: G then O goes somewhere, and never does what O does here
    if (b.key !== full) continue;
    if (typing && !b.typing || inForm && !b.form) continue;
    prefix = '';
    e.preventDefault();
    if (e.repeat && !moves) return;
    // moving through a list takes the focus off whatever was clicked last, so that Enter then opens the row
    if (moves && e.target instanceof HTMLElement && e.target.closest('button, a[href]')) e.target.blur();
    light(b);
    b.run(e);
    return;
  }
  if (prefix) { prefix = ''; if (!typing) e.preventDefault(); return; }
  if (!typing && !inForm && act.some(l => l.get().some(b => b.key.startsWith(k + ' ')))) {
    prefix = k; clearTimeout(prefixTimer); prefixTimer = window.setTimeout(() => { prefix = ''; }, 900);
  }
}
// Enter or Space held down presses a button once. Before anything else sees the key, so that it holds in forms and dialogs too.
addEventListener('keydown', e => {
  if (!e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
  if (isTyping(e.target) && (e.key === ' ' || (e.target as HTMLElement).tagName === 'TEXTAREA' && !e.ctrlKey && !e.metaKey)) return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
addEventListener('keydown', press);

const NAMES: Record<string, string> = { ArrowDown: '↓', ArrowUp: '↑', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Enter: 'Enter', Space: 'Space' };
export const sayKey = (k: string) => k.split(' ').map(p => p.split('+').map(x => NAMES[x] ?? (x.length === 1 ? x.toUpperCase() : x[0].toUpperCase() + x.slice(1))).join('+')).join(' then ');
