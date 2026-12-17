// LAST REEF — tiny DOM helpers: cached setters so the per-frame update only touches the DOM when a value changes.
export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
export function refsOf(root, into) {
  const r = into || {};
  root.querySelectorAll('[data-r]').forEach((n) => { r[n.dataset.r] = n; });
  return r;
}
// text
export function T(node, text) {
  if (!node) return;
  text = String(text);
  if (node._t !== text) { node._t = text; node.textContent = text; }
}
// html
export function H(node, html) {
  if (!node) return;
  if (node._h !== html) { node._h = html; node.innerHTML = html; }
}
// class toggle
export function C(node, cls, on) {
  if (!node) return;
  on = !!on;
  const m = node._cm || (node._cm = {});
  if (m[cls] !== on) { m[cls] = on; node.classList.toggle(cls, on); }
}
// style property
export function S(node, prop, val) {
  if (!node) return;
  const m = node._sm || (node._sm = {});
  if (m[prop] !== val) { m[prop] = val; node.style[prop] = val; }
}
// attribute
export function A(node, name, val) {
  if (!node) return;
  const m = node._am || (node._am = {});
  if (m[name] !== val) { m[name] = val; if (val == null) node.removeAttribute(name); else node.setAttribute(name, val); }
}
