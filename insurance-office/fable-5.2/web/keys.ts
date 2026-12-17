// One listener for the whole portal. The newest layer that knows a key gets it; a dialog can keep
// every key to itself. Two-letter ways around ("g c") are understood everywhere.
import { useEffect, useRef } from 'react';

export type Keys = Record<string, (e: KeyboardEvent) => void | false>;
interface Layer { keys: () => Keys; only: boolean; typing: boolean }
const layers: Layer[] = [];
let pending = ''; let pendingAt = 0;

export function keyName(e: KeyboardEvent): string {
  let k = e.key; if (k === ' ') k = 'Space';
  if (k.length === 1) k = e.shiftKey && /[a-z]/i.test(k) ? 'Shift+' + k.toUpperCase() : k.toLowerCase();
  else if (e.shiftKey) k = 'Shift+' + k;
  if (e.ctrlKey || e.metaKey) k = 'Ctrl+' + k;
  if (e.altKey) k = 'Alt+' + k;
  return k;
}
export const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && !['checkbox', 'radio', 'button'].includes(t.type)));

window.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.isComposing) return;
  const name = keyName(e); const typing = isTyping(e.target);
  const seq = !typing && pending && Date.now() - pendingAt < 1200 ? pending + ' ' + name : '';
  pending = '';
  // "g c" means the same everywhere, also where C alone means something else.
  if (seq) for (let i = layers.length - 1; i >= 0 && !layers[i + 1]?.only; i--) { const f = layers[i].keys()[seq]; if (f) { e.preventDefault(); f(e); return; } }
  // A button that was reached with Tab is pressed by Enter and Space, whatever the page does with those keys.
  const held = e.target instanceof Element && !typing ? e.target.closest('button, a[href], summary') : null;
  if (held && (name === 'Enter' || name === 'Space')) return;
  if (held && /^(Arrow|Page|Home|End|[jk]$)/.test(name) && !layers.at(-1)?.only && !held.closest('[role=radiogroup]')) (held as HTMLElement).blur();
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i]; const keys = l.keys();
    const f = keys[name];
    const before = document.querySelector(`.btn:not(:disabled) > .kbds[data-k="${SHOWN[name] ?? name.toUpperCase()}"]`)?.parentElement;
    if (f && (!typing || l.typing || /^(Ctrl|Alt)\+|^Escape$|^F\d/.test(name))) { if (f(e) !== false) { e.preventDefault(); e.stopPropagation(); strike(before); return; } }
    if (l.only) return;
  }
  if (!typing && name === 'g') { pending = 'g'; pendingAt = Date.now(); e.preventDefault(); }
});

const SHOWN: Record<string, string> = { Enter: '↵', 'Ctrl+Enter': 'Ctrl ↵', Escape: 'Esc', 'Shift+A': '⇧ A', 'Shift+O': '⇧ O' };
/** The button that owns the key gives a little, so the hand knows it was heard. */
function strike(el: Element | null | undefined) { if (!el?.isConnected) return; el.classList.remove('struck'); void (el as HTMLElement).offsetWidth; el.classList.add('struck'); setTimeout(() => el.classList.remove('struck'), 260); }

/** only: keys under this layer don't reach the page behind. typing: these also work inside a text field. */
export function useKeys(keys: Keys, opts: { on?: boolean; only?: boolean; typing?: boolean } = {}) {
  const ref = useRef(keys); ref.current = keys;
  const { on = true, only = false, typing = false } = opts;
  useEffect(() => {
    if (!on) return;
    const l: Layer = { keys: () => ref.current, only, typing };
    layers.push(l); return () => { layers.splice(layers.indexOf(l), 1); };
  }, [on, only, typing]);
}
