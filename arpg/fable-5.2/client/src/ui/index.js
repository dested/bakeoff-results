// Lasthearth UI entry point. See PROTOCOL.md "Client contracts".
import { injectCSS } from './css.js';
import { ui, initTips, tipTick, renderDirty, togglePanel, closeTop, closePanel, openPanel, isOpen, hideTip } from './core.js';
import { initHud, updateHud } from './hud.js';
import { initMinimap, updateMinimap } from './minimap.js';
import { initChat, focusChat, chatFocused } from './chat.js';
import { initLogin } from './login.js';
import { initInventory } from './inventory.js';
import { initPanels, updatePanels } from './panels.js';
import { initSocial, updateSocial } from './social.js';

let G = null;
const mods = [];   // optional modules register {update(dt)} here
export function addUpdater(fn) { mods.push(fn); }

function applyZoom() {
  const z = Math.max(0.6, Math.min(1.2, Math.min(window.innerWidth / 1920, window.innerHeight / 1080)));
  ui.zoom = z; ui.root.style.zoom = z;
}

function typing() {
  const a = document.activeElement;
  return !!(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'));
}

function onKey(ev) {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (typing()) return;
  if (!G.joined) return;
  const k = ev.key;
  if (k === 'Escape') { if (ui.ctxClose && ui.ctxClose()) return; if (closeTop()) ev.preventDefault(); return; }
  if (k === 'Enter') { focusChat(); ev.preventDefault(); return; }
  if (k === '/') { focusChat('/'); ev.preventDefault(); return; }
  const lk = k.length === 1 ? k.toLowerCase() : k;
  if (lk === 'i' || lk === 'b') togglePanel('inv');
  else if (lk === 'c') togglePanel('char');
  else if (lk === 'k') togglePanel('skills');
  else if (lk === 'm') togglePanel('map');
  else if (lk === 'h' || k === '?') togglePanel('help');
}

export function initUI(g) {
  G = g; ui.G = g;
  ui.root = document.getElementById('ui');
  if (!ui.root) { ui.root = document.createElement('div'); ui.root.id = 'ui'; ui.root.style.cssText = 'position:fixed;inset:0;pointer-events:none'; document.body.appendChild(ui.root); }
  injectCSS();
  applyZoom();
  window.addEventListener('resize', applyZoom);
  try { const s = JSON.parse(localStorage.getItem('lh_settings') || 'null'); if (s) Object.assign(G.settings, s); } catch (e) { /* ignore */ }
  const safe = (name, fn) => { try { fn(); } catch (e) { console.error('[ui] init ' + name, e); } };
  safe('hud', () => initHud(G));
  safe('minimap', () => initMinimap(G));
  safe('chat', () => initChat(G));
  safe('social', () => initSocial(G));
  safe('inventory', () => initInventory(G));
  safe('panels', () => initPanels(G));
  safe('login', () => initLogin(G));
  safe('tips', () => initTips());
  window.addEventListener('keydown', onKey);
  // never let the browser context menu appear over the game UI
  ui.root.addEventListener('contextmenu', (e) => e.preventDefault());
  // the death overlay always wins: close every open panel (help included) when the player falls
  G.on('dead', () => { for (const n of ui.stack.slice()) closePanel(n, true); hideTip(); if (ui.ctxClose) ui.ctxClose(); });
  G.on('filmui', (what) => { if (what === 'close') { for (const n of ui.stack.slice()) closePanel(n, true); } else if (what) openPanel(what === 'inv' ? 'inv' : what, true); });
}

export function updateUI(dt) {
  if (!G) return;
  try { updateHud(dt); } catch (e) { console.error('[ui] hud', e); }
  try { updateMinimap(dt); } catch (e) { console.error('[ui] minimap', e); }
  try { updatePanels(dt); updateSocial(dt); } catch (e) { console.error('[ui] panels', e); }
  for (const f of mods) { try { f(dt); } catch (e) { console.error('[ui] update', e); } }
  renderDirty(); tipTick();
}

// true when the pointer event is over an interactive UI element (the game should ignore it)
export function uiHit(ev) {
  if (ui.drag) return true;
  const t = ev && ev.target;
  if (!t || !ui.root) return false;
  if (t === ui.root) return false;
  return ui.root.contains(t);
}
