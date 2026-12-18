// Title / character screen, shown over the live 3D backdrop until joined.
import { CLASSES, CLASS_IDS } from '../../../shared/defs.js';
import { ui, h, btn, sound, clear } from './core.js';
import { classEmblem } from './icons.js';

const BULLETS = {
  warden: ['Sword, shield and heavy armor', 'Stuns, taunts, shelters allies', 'Earns spirit with every blow'],
  kindler: ['Fire from afar, wide and bright', 'Blinks out of danger', 'Hearthfire heals the whole party'],
  nightjar: ['Bow: fast, far and fragile', 'Tumbles through attacks', 'Marks and snares the pack'],
};
let G, root, nameIn, errEl, goBtn, cls = 'warden', busy = false;
const cards = {};

function known() {
  try { if (G.act.knownChars) return G.act.knownChars() || []; const a = JSON.parse(localStorage.getItem('lh_chars') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function pick(c) { cls = c; for (const k of CLASS_IDS) cards[k].classList.toggle('sel', k === c); try { localStorage.setItem('lh_lastcls', c); } catch (e) { /* ignore */ } }
function fail(t) { errEl.textContent = t || ''; busy = false; goBtn.disabled = false; if (t) sound('error'); }
function join(name, c) {
  name = String(name || '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 16) return fail('Choose a name between 2 and 16 letters.');
  if (!/^[A-Za-z][A-Za-z0-9 '\-]*$/.test(name)) return fail('Names start with a letter and use letters, digits, spaces, \' or -.');
  if (busy) return;
  if (!G.act.join) return fail('Still connecting to the Hearth…');
  busy = true; goBtn.disabled = true; errEl.textContent = G.connected === false ? 'Connecting…' : '';
  sound('click');
  try { G.act.join(name, c); } catch (e) { fail('Could not reach the server.'); }
  setTimeout(() => { if (busy && !G.joined) { busy = false; goBtn.disabled = false; if (!errEl.textContent || errEl.textContent === 'Connecting…') errEl.textContent = 'No answer from the server yet — try again.'; } }, 6000);
}

export function initLogin(g) {
  G = g;
  if (G.film) return;
  root = h('div', 'lh-login');
  root.append(h('h1', 'lh-title', 'LASTHEARTH'), h('div', 'lh-tag', 'The sun was eaten. One fire still burns.'), h('div', 'lh-tline'));
  const cw = h('div', 'lh-cards');
  for (const k of CLASS_IDS) {
    const c = CLASSES[k];
    const card = h('div', 'lh-card');
    card.style.setProperty('--cc', c.color);
    const img = h('img'); img.src = classEmblem(k); img.draggable = false;
    const ul = h('ul'); for (const b of BULLETS[k] || []) ul.append(h('li', null, b));
    card.append(img, h('div', 'cn', c.name), h('div', 'cb', c.blurb), ul);
    card.addEventListener('click', () => { pick(k); sound('click'); nameIn.focus(); });
    card.addEventListener('dblclick', () => join(nameIn.value, cls));
    cards[k] = card; cw.append(card);
  }
  const row = h('div', 'lh-namerow');
  nameIn = h('input', 'lh-in lh-name'); nameIn.type = 'text'; nameIn.maxLength = 16; nameIn.placeholder = 'Name your wanderer'; nameIn.spellcheck = false; nameIn.autocomplete = 'off';
  nameIn.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') join(nameIn.value, cls); });
  goBtn = btn('Enter the Gate', () => join(nameIn.value, cls), 'big ember');
  row.append(nameIn, goBtn);
  errEl = h('div', 'lh-err');
  const cont = h('div', 'lh-cont');
  root.append(cw, row, errEl, cont, h('div', 'lh-foot', 'Left click to move and strike  ·  Right click and 1–4 for skills  ·  Q flask  ·  H for help'));
  ui.root.append(root);

  const chars = known().filter((c) => c && c.name && CLASSES[c.cls]);
  if (chars.length) {
    cont.append(h('div', 'lbl', 'Return to the fire'));
    for (const c of chars.slice(0, 8)) {
      const b = btn(`${c.name}  ·  ${c.level ? 'Lv ' + c.level + ' ' : ''}${CLASSES[c.cls].name}`, () => { nameIn.value = c.name; pick(c.cls); join(c.name, c.cls); });
      b.style.borderColor = CLASSES[c.cls].color;
      cont.append(b);
    }
    nameIn.value = chars[0].name; cls = chars[0].cls;
  } else { try { const l = localStorage.getItem('lh_lastcls'); if (CLASSES[l]) cls = l; } catch (e) { /* ignore */ } }
  pick(cls);
  setTimeout(() => { if (!G.joined) nameIn.focus(); }, 50);

  G.on('reject', (reason) => fail(String(reason || 'The gate stays shut.')));
  G.on('join', () => { busy = false; root.classList.add('gone'); nameIn.blur(); setTimeout(() => { root.style.display = 'none'; }, 750); });
  G.on('disconnected', (was) => { if (was) { root.style.display = ''; root.classList.remove('gone'); fail('Connection lost. Your character is safe — enter again.'); } });
  if (G.joined) root.style.display = 'none';
}
