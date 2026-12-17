// Dialogs and forms that stay inside the page.
import { h, raw, esc, api, S, sound } from './core.js';

let current = null;
export function closeModal() {
  const bg = document.getElementById('modal-bg');
  if (bg) bg.remove();
  current = null;
}
export function modal({ title, body, foot = '', onMount, wide = false, onClose }) {
  closeModal();
  const bg = document.createElement('div');
  bg.className = 'modal-bg'; bg.id = 'modal-bg';
  bg.innerHTML = h`<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="mhead"><h2>${title}</h2><button class="btn ghost sm" data-close aria-label="Close" style="margin-left:auto">✕</button></div>
    <div class="mbody">${raw(body)}</div>
    <div class="mfoot">${raw(foot)}</div></div>`;
  document.body.appendChild(bg);
  bg.addEventListener('mousedown', e => { if (e.target === bg) { closeModal(); if (onClose) onClose(); } });
  bg.addEventListener('click', e => { if (e.target.closest('[data-close]')) { closeModal(); if (onClose) onClose(); } });
  current = { bg, onClose };
  const first = bg.querySelector('input, select, textarea');
  if (first) setTimeout(() => first.focus(), 20);
  if (onMount) onMount(bg);
  return bg;
}
export function onModalKey(e) {
  if (!current) return false;
  if (e.key === 'Escape') { e.preventDefault(); const cb = current.onClose; closeModal(); if (cb) cb(); return true; }
  return false;
}
export function showError(bg, message) {
  let el = bg.querySelector('.err');
  if (!el) { el = document.createElement('div'); el.className = 'err'; bg.querySelector('.mbody').appendChild(el); }
  el.textContent = message;
  el.scrollIntoView({ block: 'nearest' });
  sound('bad');
}

// A form in a dialog. fields: [{ key, label, type, hint, value, options, placeholder, required }].
// submit(values) may throw an ApiError; its message is shown in the dialog.
export function formModal({ title, intro = '', fields, submit, okLabel = 'Save', wide = false, onCancel }) {
  const fieldHtml = f => {
    const id = 'f-' + f.key;
    const control = f.options
      ? h`<select class="select" id="${id}" ${f.required ? 'required' : ''}>${raw(f.options.map(o => `<option value="${esc(o.value)}" ${String(o.value) === String(f.value ?? '') ? 'selected' : ''}>${esc(o.label)}</option>`).join(''))}</select>`
      : f.type === 'textarea'
        ? h`<textarea class="input" id="${id}" rows="${f.rows || 4}" placeholder="${f.placeholder || ''}">${f.value ?? ''}</textarea>`
        : h`<input class="input" id="${id}" type="${f.type || 'text'}" value="${f.value ?? ''}" placeholder="${f.placeholder || ''}" ${f.required ? 'required' : ''} ${f.min != null ? raw(`min="${f.min}"`) : ''} ${f.step != null ? raw(`step="${f.step}"`) : ''}>`;
    return h`<div class="field" ${f.show === false ? raw('style="display:none"') : ''}><label for="${id}">${f.label}</label>${control}${f.hint ? h`<div class="hint">${f.hint}</div>` : ''}</div>`;
  };
  const bg = modal({
    title, wide,
    body: h`${intro ? raw(`<div class="muted">${intro}</div>`) : ''}${raw(fields.map(fieldHtml).join(''))}<div class="err hidden"></div>`,
    foot: h`<button class="btn" data-close>Cancel</button><button class="btn primary" data-ok>${okLabel}</button>`,
    onClose: onCancel,
  });
  const submitIt = async () => {
    const ok = bg.querySelector('[data-ok]'); ok.disabled = true;
    const values = {};
    for (const f of fields) { const el = bg.querySelector('#f-' + f.key); if (f.show === false) continue; values[f.key] = f.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value; }
    try { await submit(values, bg); }
    catch (e) { showError(bg, e.message); }
    finally { ok.disabled = false; }
  };
  bg.querySelector('[data-ok]').addEventListener('click', submitIt);
  bg.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.matches('input') || e.target.matches('select'))) { e.preventDefault(); submitIt(); } if (e.key === 'Enter' && e.target.matches('textarea') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submitIt(); } });
  if (fields.some(f => f.onChange)) for (const f of fields) if (f.onChange) bg.querySelector('#f-' + f.key)?.addEventListener('change', () => f.onChange(bg));
  return bg;
}

export function confirmModal({ title, text, okLabel = 'Confirm', danger = false }) {
  return new Promise(resolve => {
    modal({
      title, body: h`<div>${text}</div>`,
      foot: h`<button class="btn" data-close>Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${okLabel}</button>`,
      onClose: () => resolve(false),
    }).querySelector('[data-ok]').addEventListener('click', () => { closeModal(); resolve(true); });
  });
}

export const dollarsToCents = v => {
  const n = Math.round(parseFloat(String(v).replace(/[$,\s]/g, '')) * 100);
  return Number.isFinite(n) ? n : NaN;
};
export const centsToDollars = c => (c == null ? '' : (c / 100).toFixed(2));
