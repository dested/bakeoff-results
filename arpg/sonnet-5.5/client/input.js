// Mouse/keyboard control: click-to-move, attack-move, WASD, skills, interaction.
import { G, FLAG, nowMs, emit } from './state.js';
import { R, screenToGround, project } from './render.js';
import { E, playAnim, entById } from './entities.js';
import { OV, pick } from './overlay.js';
import { Pred, send } from './net.js';
import { getMap } from '../shared/map.js';
import { findPath, lineClear } from '../shared/physics.js';
import { SKILLS, CLASSES, skillParams } from '../shared/game/classes.js';
import { effRank } from '../shared/stats.js';
import { Sound } from './audio.js';
import { FX, shake, sparks, ringBurst } from './fx.js';
import { showTip, hideTip, itemTip, moveTip } from './ui.js';

const map = getMap();
export const IN = {
  keys: new Set(), mouse: { x: 0, y: 0, down: false, right: false, inside: false }, ground: null,
  path: null, pathGoal: null, pathT: 0, attackId: 0, goal: null, wasd: [0, 0], shift: false, uiBlocked: false, interact: null, lastCastAt: 0, castQueue: null,
};
const SQ = Math.SQRT1_2;
const slotKey = ['LMB', 'RMB', '1', '2', '3', '4'];

export function initInput(canvasHost) {
  const c = canvasHost;
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('mousemove', (e) => { const r = c.getBoundingClientRect(); IN.mouse.x = e.clientX - r.left; IN.mouse.y = e.clientY - r.top; IN.mouse.inside = true; });
  c.addEventListener('mouseleave', () => { IN.mouse.inside = false; });
  c.addEventListener('mousedown', (e) => { const r = c.getBoundingClientRect(); IN.mouse.x = e.clientX - r.left; IN.mouse.y = e.clientY - r.top; if (!G.joined || G.film) return; if (e.button === 0) onLeftDown(e); else if (e.button === 2) { IN.mouse.right = true; castSlot(1); } });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) { IN.mouse.down = false; } if (e.button === 2) IN.mouse.right = false; });
  c.addEventListener('wheel', (e) => { e.preventDefault(); R.viewH = Math.max(15, Math.min(38, R.viewH * (e.deltaY > 0 ? 1.08 : 0.92))); import('./render.js').then((m) => m.applyCamera()); }, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', (e) => { IN.keys.delete(e.code); if (e.key === 'Shift') IN.shift = false; });
  window.addEventListener('blur', () => { IN.keys.clear(); IN.mouse.down = false; IN.mouse.right = false; });
}
function typing() { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); }
function onKeyDown(e) {
  if (typing() || !G.joined || G.film) return;
  if (e.repeat && !['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) { if (!/^Digit[1-4]$/.test(e.code)) return; }
  IN.keys.add(e.code);
  if (e.key === 'Shift') IN.shift = true;
  const k = e.code;
  if (/^Digit[1-4]$/.test(k)) { castSlot(parseInt(k.slice(5), 10) + 1); e.preventDefault(); }
  else if (k === 'Space') { castSlot(0); e.preventDefault(); }
  else if (k === 'KeyQ') usePotion('hp');
  else if (k === 'KeyE') usePotion('mp');
  else if (k === 'KeyT') send({ k: 'recall' });
  else if (k === 'KeyR') { let best = null, bd = 22; for (const e of G.ents.values()) { if (e.k !== 'p' || !(e.fl & FLAG.DEAD)) continue; const d = Math.hypot(e.rx - Pred.x, e.ry - Pred.y); if (d < bd) { bd = d; best = e; } } if (best) { IN.interact = { kind: 'revive', id: best.id }; IN.attackId = 0; setGoalNear({ x: best.rx, y: best.ry }, 2.4); emit('toast', `Reviving ${best.n}…`); } else emit('toast', 'No fallen ally nearby'); }
  else if (e.key === 'Enter') { emit('ui:chat'); e.preventDefault(); }
  else if (k === 'KeyI') emit('ui:toggle', 'inv');
  else if (k === 'KeyC') emit('ui:toggle', 'char');
  else if (k === 'KeyK') emit('ui:toggle', 'skills');
  else if (k === 'KeyP') emit('ui:toggle', 'party');
  else if (k === 'KeyH') emit('ui:toggle', 'help');
  else if (k === 'KeyM') emit('ui:map');
  else if (k === 'Escape') emit('ui:escape');
  else if (k === 'Tab') { OV.showLoot = !OV.showLoot; e.preventDefault(); }
}

export function usePotion(kind) {
  if (nowMs() < (G.potT?.[kind] || 0)) return;
  if (!(G.ch.pots[kind] > 0)) { emit('toast', 'No potions left'); return; }
  (G.potT ||= {})[kind] = nowMs() + 2500; send({ k: 'use', w: kind });
}
function onLeftDown(e) {
  IN.mouse.down = true;
  const h = pick(IN.mouse.x, IN.mouse.y);
  emit('ui:closeMenus');
  if (h) {
    if (h.kind === 'drop') { IN.interact = { kind: 'drop', id: h.id }; IN.attackId = 0; setGoalNear(G.drops.get(h.id)); return; }
    if (h.kind === 'npc') { IN.interact = { kind: 'npc', id: h.id }; IN.attackId = 0; const n = G.npcs.find((x) => x.id === h.id); setGoalNear(n, 3.2); return; }
    if (h.kind === 'chest') { IN.interact = { kind: 'chest', id: h.id }; IN.attackId = 0; setGoalNear(map.chests.find((x) => x.id === h.id), 2.6); return; }
    if (h.kind === 'wp') { IN.interact = { kind: 'wp', id: h.id }; IN.attackId = 0; const w = G.wps.find((x) => x.id === h.id); setGoalNear(w, 3.4); return; }
    if (h.kind === 'ent' && h.type === 'm') { IN.attackId = h.id; G.target = h.id; IN.interact = null; IN.path = null; return; }
    if (h.kind === 'ent' && h.type === 'p' && G.ents.get(h.id) && (G.ents.get(h.id).fl & FLAG.DEAD)) { const de = G.ents.get(h.id); IN.interact = { kind: 'revive', id: h.id }; IN.attackId = 0; setGoalNear({ x: de.rx, y: de.ry }, 2.4); emit('toast', `Reviving ${de.n}…`); return; }
    if (h.kind === 'ent' && h.type === 'p') { G.target = null; emit('ui:player', h.id, IN.mouse.x, IN.mouse.y); IN.interact = null; return; }
  }
  IN.attackId = 0; IN.interact = null;
  if (IN.shift) { castSlot(0); return; }
  const g = screenToGround(IN.mouse.x, IN.mouse.y);
  if (g) { IN.ground = g; setMoveGoal(g[0], g[1]); showClick(g[0], g[1]); }
}
function showClick(x, y) { ringBurst(x, y, 0.7, 0xffe6a0, 0.35, 0.08); }
function setGoalNear(o, dist = 1.6) { if (!o) return; IN.goal = { x: o.x, y: o.y, near: dist }; computePath(o.x, o.y, true); }
function setMoveGoal(x, y) { IN.goal = { x, y, near: 0.25 }; computePath(x, y, true); }
function computePath(x, y, force) {
  const t = nowMs(); if (!force && t - IN.pathT < 220) return;
  IN.pathT = t;
  const px = Pred.x, py = Pred.y;
  if (lineClear(map, map.solid, px, py, x, y, 0.42)) { IN.path = [[x, y]]; return; }
  IN.path = findPath(map, map.solid, px, py, x, y, 0.42, 5000) || null;
}

// local skill bookkeeping
export function skillOfSlot(i) { return G.ch?.bar?.[i] || null; }
export function skillParamsLocal(id) {
  const rank = effRank(G.ch, G.S, id); if (!rank) return null;
  const mod = (G.ch.ranks[id] || 0) >= 3 ? G.ch.mods[id] : null;
  return skillParams(id, rank, mod, G.S);
}
export function cooldownLeft(id) { const t = G.cd[id]; return t ? Math.max(0, t - nowMs()) : 0; }
export function castSlot(i, tx, ty, tid) {
  const id = skillOfSlot(i); if (!id || (G.me.fl & (FLAG.DEAD | FLAG.STUN))) return false;
  const def = SKILLS[id]; const P = skillParamsLocal(id); if (!P) return false;
  if (cooldownLeft(id) > 60) return false;
  if (G.me.res < (P.cost || 0)) { emit('toast', `Not enough ${CLASSES[G.ch.cls].resName}`); if (nowMs() - (IN.lastErr || 0) > 600) { Sound.sfx('ui_error'); IN.lastErr = nowMs(); } return false; }
  // aim
  let x = tx, y = ty, t = tid || 0;
  if (x === undefined) {
    const h = OV.hover;
    if (h && h.type === 'm') { const m = G.ents.get(h.id); if (m) { x = m.rx; y = m.ry; t = m.id; } }
    if (x === undefined) { const g = screenToGround(IN.mouse.x, IN.mouse.y); if (g) { x = g[0]; y = g[1]; } else { x = Pred.x + Math.cos(Pred.f); y = Pred.y + Math.sin(Pred.f); } }
  }
  if (def.kind === 'chain' || def.kind === 'mark') { if (!t) { const n = nearestMonster(x, y, 5); if (n) { t = n.id; } } }
  send({ k: 'c', s: id, x: +x.toFixed(2), y: +y.toFixed(2), t });
  // optimistic local feedback
  const dx = x - Pred.x, dy = y - Pred.y; Pred.f = Math.atan2(dy, dx);
  const dur = Math.max(0.3, (P.delay || 0) + 0.25);
  playAnim(G.id, def.anim, dur);
  G.cd[id] = nowMs() + P.cd * 1000; G.cdTotal[id] = P.cd * 1000;
  try { Sound.sfx(def.sfx, { vol: 0.9 }); } catch {}
  G.me.res = Math.max(0, G.me.res - (P.cost || 0));
  IN.lastCastAt = nowMs();
  return true;
}
function nearestMonster(x, y, r) { let b = null, bd = r; for (const m of G.ents.values()) { if (m.k !== 'm' || m.st === 7 || m.st === 10) continue; const d = Math.hypot(m.rx - x, m.ry - y); if (d < bd) { bd = d; b = m; } } return b; }

// attack range for the primary skill
function primaryReach() {
  const id = skillOfSlot(0); const P = id && skillParamsLocal(id); if (!P) return 2.5;
  return Math.max(1.2, (P.reach || P.range || 2.5) * 0.9);
}

let hoverT = 0;
export function updateInput(dt, now) {
  // hover detection
  const h = IN.mouse.inside ? pick(IN.mouse.x, IN.mouse.y) : null;
  OV.hover = h ? { type: h.kind === 'ent' ? h.type : h.kind === 'drop' ? 'd' : h.kind, id: h.id } : null;
  const cv = R.renderer.domElement.parentElement;
  cv.dataset.cursor = h ? (h.kind === 'ent' && h.type === 'm' ? 'attack' : 'pointer') : '';
  // hovering a loot label shows the item tooltip (with a comparison to what you wear)
  if (h && h.kind === 'drop' && !IN.uiBlocked) { const d = G.drops.get(h.id); if (d && d.it) { const ev = { clientX: IN.mouse.x, clientY: IN.mouse.y }; if (IN.tipFor !== h.id) { IN.tipFor = h.id; showTip(itemTip(d.it), ev); } else moveTip(ev); } }
  else if (IN.tipFor) { IN.tipFor = 0; hideTip(); }
  // hold-to-move / hold-to-attack
  if (IN.mouse.down && !IN.uiBlocked) {
    if (IN.attackId) { /* keep attacking */ }
    else if (!IN.interact && !IN.shift) { const g = screenToGround(IN.mouse.x, IN.mouse.y); if (g) { IN.ground = g; if (now - hoverT > 90) { hoverT = now; IN.goal = { x: g[0], y: g[1], near: 0.25 }; computePath(g[0], g[1], false); } } }
    else if (IN.shift) { castSlot(0); }
  }
  if (IN.mouse.right && now - IN.lastCastAt > 120) castSlot(1);
  // keep casting primary on the attack target
  G.target = IN.attackId || (OV.hover?.type === 'm' ? OV.hover.id : G.target && G.ents.get(G.target) ? G.target : null);
}

// returns [dx,dy] for the next 50ms input step
export function getMoveDir() {
  const f = G.me.fl;
  if (f & (FLAG.DEAD | FLAG.STUN | FLAG.ROOT)) { IN.path = null; return [0, 0]; }
  // WASD
  let wx = 0, wy = 0;
  if (IN.keys.has('KeyW')) { wx -= SQ; wy -= SQ; } if (IN.keys.has('KeyS')) { wx += SQ; wy += SQ; } if (IN.keys.has('KeyD')) { wx += SQ; wy -= SQ; } if (IN.keys.has('KeyA')) { wx -= SQ; wy += SQ; }
  if (wx || wy) { const l = Math.hypot(wx, wy); IN.path = null; IN.goal = null; IN.attackId = 0; IN.interact = null; return [wx / l, wy / l]; }
  // interaction / attack goals
  if (IN.attackId) {
    const m = G.ents.get(IN.attackId);
    if (!m || m.st === 7 || m.st === 10 || m.hp <= 0) { IN.attackId = 0; IN.path = null; }
    else {
      const dx = m.rx - Pred.x, dy = m.ry - Pred.y, d = Math.hypot(dx, dy) - (m.model?.radius || 0.5);
      const reach = primaryReach();
      const los = lineClear(map, map.solid, Pred.x, Pred.y, m.rx, m.ry, 0.2);
      if (d <= reach && los) {
        Pred.f = Math.atan2(dy, dx);
        if (IN.shift || true) { castSlot(0, m.rx, m.ry, m.id); }
        IN.path = null; return [0, 0];
      }
      if (!IN.path || nowMs() - IN.pathT > 350) { IN.goal = { x: m.rx, y: m.ry, near: reach * 0.8 }; computePath(m.rx, m.ry, true); }
      return followPath(reach * 0.8 + (m.model?.radius || 0.5));
    }
  }
  if (IN.interact) {
    const it = IN.interact; let tgt = null;
    if (it.kind === 'drop') tgt = G.drops.get(it.id); else if (it.kind === 'npc') tgt = G.npcs.find((n) => n.id === it.id); else if (it.kind === 'wp') tgt = G.wps.find((n) => n.id === it.id); else if (it.kind === 'chest') tgt = map.chests.find((n) => n.id === it.id); else if (it.kind === 'revive') { const de = G.ents.get(it.id); tgt = de && (de.fl & FLAG.DEAD) ? { x: de.rx, y: de.ry } : null; }
    if (!tgt) { IN.interact = null; return [0, 0]; }
    const d = Math.hypot(tgt.x - Pred.x, tgt.y - Pred.y);
    const need = it.kind === 'drop' ? 1.8 : it.kind === 'revive' ? 3.4 : 3.6;
    if (d <= need) {
      if (it.kind === 'drop') send({ k: 'pk', id: it.id });
      else if (it.kind === 'npc') send({ k: 'interact', npc: it.id });
      else if (it.kind === 'wp') emit('ui:waypoints', it.id);
      else if (it.kind === 'chest') send({ k: 'chest', id: it.id });
      else if (it.kind === 'revive') send({ k: 'rv', id: it.id });
      IN.interact = null; IN.path = null; return [0, 0];
    }
    if (!IN.path) computePath(tgt.x, tgt.y, true);
    return followPath(need * 0.7);
  }
  return followPath(0.2);
}
function followPath(stopDist) {
  if (!IN.path || !IN.path.length) return [0, 0];
  let wp = IN.path[0];
  while (IN.path.length > 1 && Math.hypot(wp[0] - Pred.x, wp[1] - Pred.y) < 0.55) { IN.path.shift(); wp = IN.path[0]; }
  const dx = wp[0] - Pred.x, dy = wp[1] - Pred.y, d = Math.hypot(dx, dy);
  const last = IN.path.length === 1;
  if (last && d < Math.max(0.12, stopDist * 0.5)) { IN.path = null; return [0, 0]; }
  if (last && IN.goal && Math.hypot(IN.goal.x - Pred.x, IN.goal.y - Pred.y) <= (IN.goal.near || 0.25) && IN.goal.near > 0.5) { IN.path = null; return [0, 0]; }
  const sp = G.me.spd * 0.05;
  const k = last ? Math.min(1, d / sp) : 1; // do not overshoot the final point
  return [dx / d * k, dy / d * k];
}
export function cancelMove() { IN.path = null; IN.goal = null; IN.attackId = 0; IN.interact = null; }
