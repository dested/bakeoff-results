// Tiny DOM helpers shared by the UI modules.
import { makeText } from './font.js';

function add(e, k) {
  if (Array.isArray(k)) { for (const x of k) add(e, x); }
  else if (k instanceof Node) e.appendChild(k);
  else if (k != null && k !== false) e.appendChild(document.createTextNode(String(k)));
}
export function el(tag, cls, kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (kids != null) add(e, kids);
  return e;
}
export const div = (cls, kids) => el('div', cls, kids);
/** display-face text canvas */
export const T = (text, size, style, opts) => makeText(text, { size, style, ...(opts || {}) });
/** absolutely positioned wrapper (so the canvas' negative margins never matter) */
export function at(node, x, y, cls) {
  const w = div('rr-abs' + (cls ? ' ' + cls : ''), node);
  w.style.left = x + 'px';
  w.style.top = y + 'px';
  return w;
}
export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export const PLAYER_COLORS = { P1: '#19e0ff', P2: '#b8ff2a', CPU: '#9aa0b8' };
export const PLAYER_STYLES = { P1: 'cyan', P2: 'lime', CPU: 'grey' };
export const INK = '#0b0a1c';
