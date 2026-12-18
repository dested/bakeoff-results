// Mouse + keyboard: classic ARPG controls. Translates what the player does into G.act calls.
import { CLASSES, SKILLS, MONSTERS, ST, PICKUP_R, INTERACT_R } from '../../shared/defs.js';

export function initInput(G, canvas, api) {
  const world = G.world;
  const keys = new Set();
  let lmb = false, rmb = false, shift = false;
  let intent = null;          // {type:'attack'|'loot'|'npc'|'way'|'revive'|'skill', id, x, y, key, slot}
  const pickTried = new Map(); // lootId -> time
  let lastAuto = 0;

  const uiHit = (ev) => { try { return !!(api.uiHit && api.uiHit(ev)); } catch (e) { return false; } };
  const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
  const ent = (id) => (id ? G.entities.get(id) : null);
  const alive = (e) => e && !e.dead && !(e.st & ST.DEAD);
  const skillAt = (slot) => { const c = G.char; if (!c) return null; const id = CLASSES[c.cls].skills[slot]; return id ? { id, sk: SKILLS[id] } : null; };
  const radiusOf = (e) => (e && e.k === 'm' && MONSTERS[e.t] ? MONSTERS[e.t].r * (e.el === 2 ? 1.2 : 1) : 0.4);

  function setMouse(ev) { G.mouse.x = ev.clientX; G.mouse.y = ev.clientY; }
  function refreshHover() {
    const m = G.mouse;
    try { const w = api.screenToWorld(m.x, m.y); if (w && Number.isFinite(w.x) && Number.isFinite(w.y)) { m.wx = w.x; m.wy = w.y; } } catch (e) { /* renderer not ready */ }
    try { m.hover = api.pickEntity(m.x, m.y) || 0; } catch (e) { m.hover = 0; }
  }
  function waystoneAt(x, y) { for (const w of world.pois.waypoints) if (Math.hypot(w.x - x, w.y - y) < 1.7) return w; return null; }

  function onDown(ev) {
    if (ev.button !== 0 && ev.button !== 2) return;
    if (uiHit(ev)) return;
    if (document.activeElement && document.activeElement !== document.body && typing()) document.activeElement.blur();
    setMouse(ev); refreshHover();
    shift = ev.shiftKey;
    if (!G.joined || !G.me) return;
    if (G.dead) return;
    if (ev.button === 2) { rmb = true; intent = null; ev.preventDefault(); useSlot(1, false); return; }
    lmb = true; G.mouse.down = true;
    intent = null;
    if (shift) { G.act.castSlot(0, G.mouse.wx, G.mouse.wy, 0); return; }
    const e = ent(G.mouse.hover);
    if (e) {
      if (e.k === 'm' && alive(e)) intent = { type: 'attack', id: e.id };
      else if (e.k === 'l') intent = { type: 'loot', id: e.id };
      else if (e.k === 'n') intent = { type: 'npc', key: e.t, x: e.x, y: e.y };
      else if (e.k === 'p' && e.id !== G.myId) {
        const mine = G.party && G.party.members && G.party.members.some((m) => m.id === e.id);
        if (!alive(e) && mine) intent = { type: 'revive', id: e.id };
        else { lmb = false; G.mouse.down = false; G.emit('playermenu', e.id, ev.clientX, ev.clientY); }
      }
    }
    if (!intent && lmb) { const w = waystoneAt(G.mouse.wx, G.mouse.wy); if (w) intent = { type: 'way', id: w.id, x: w.x, y: w.y }; }
    // act on the press itself, so even the quickest click does something
    if (intent && intent.type === 'attack') { const t = ent(intent.id); if (t) attackWith(0, t); }
    else if (!intent && lmb) G.act.moveTo(G.mouse.wx, G.mouse.wy, { force: true });
  }
  function onUp(ev) {
    if (ev.button === 0) { lmb = false; G.mouse.down = false; if (intent && intent.type === 'attack') { if (intent.hits) intent = null; else intent.once = true; } }   // a single click still lands one attack
    if (ev.button === 2) rmb = false;
  }
  function onMove(ev) { setMouse(ev); shift = ev.shiftKey; }
  function onKeyDown(ev) {
    if (ev.key === 'Shift') shift = true;
    if (typing() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (!G.joined || !G.me) return;
    const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (k >= '1' && k <= '4') { keys.add(k); useSlot(+k + 1, true); ev.preventDefault(); }
    else if (k === 'q' && !ev.repeat) G.act.flask();
    else if (k === 't' && !ev.repeat) { intent = null; G.act.recall(); }
    else if (k === ' ' && !ev.repeat && G.dead) G.act.respawn();
  }
  function onKeyUp(ev) { if (ev.key === 'Shift') shift = false; const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key; keys.delete(k); }
  function onBlur() { lmb = rmb = shift = false; G.mouse.down = false; keys.clear(); }

  canvas.addEventListener('mousedown', onDown);
  window.addEventListener('mouseup', onUp);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  // mouse wheel: camera zoom, remembered between sessions
  let zoomTarget = 1;
  try { const z = parseFloat(localStorage.getItem('lh_zoom')); if (Number.isFinite(z)) zoomTarget = Math.min(1.6, Math.max(0.7, z)); } catch (e) { /* no storage */ }
  G.cam.zoom = zoomTarget;
  function onWheel(ev) {
    if (uiHit(ev)) return;                       // scrolling a panel or the chat log
    ev.preventDefault();
    if (!ev.deltaY) return;
    const step = Math.min(3, Math.max(0.3, Math.abs(ev.deltaY) / 100));
    zoomTarget = Math.min(1.6, Math.max(0.7, zoomTarget * Math.pow(ev.deltaY < 0 ? 1.1 : 1 / 1.1, step)));
    try { localStorage.setItem('lh_zoom', zoomTarget.toFixed(3)); } catch (e) { /* no storage */ }
  }
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  document.addEventListener('contextmenu', (ev) => { if (!typing()) ev.preventDefault(); });

  // Use the skill in a slot at the cursor. Melee skills aimed at a far monster walk in first.
  function useSlot(slot, fromKey) {
    const s = skillAt(slot); if (!s || !s.sk) return false;
    const me = G.me, m = G.mouse; if (!me) return false;
    const tgt = ent(m.hover);
    if (fromKey && (s.sk.kind === 'melee' || s.sk.kind === 'arc') && tgt && tgt.k === 'm' && alive(tgt)) {
      const d = Math.hypot(tgt.x - me.x, tgt.y - me.y) - radiusOf(tgt);
      if (d > s.sk.range + (s.sk.lunge || 0) - 0.4) { intent = { type: 'skill', id: tgt.id, slot }; return false; }
    }
    return G.act.castSlot(slot, m.wx, m.wy, tgt && tgt.k === 'm' ? tgt.id : 0);
  }

  function attackWith(slot, target) {
    const me = G.me, s = skillAt(slot); if (!s || !s.sk) return true;
    const d = Math.hypot(target.x - me.x, target.y - me.y);
    const reach = s.sk.kind === 'arc' || s.sk.kind === 'melee' ? s.sk.range + (s.sk.lunge || 0) - 0.55 + radiusOf(target) : s.sk.range - 1.2;
    if (d > reach) { G.act.moveTo(target.x, target.y); return false; }
    if (G.act.canCast(s.id) === '') { if (G.act.isMoving()) G.act.stop(); if (G.act.castSlot(slot, target.x, target.y, target.id) && intent && intent.id === target.id) intent.hits = (intent.hits || 0) + 1; }
    return true;
  }

  let lastUp = 0;
  function update(now) {
    const dtz = lastUp ? Math.min(0.25, Math.max(0, now - lastUp)) : 0; lastUp = now;
    if (Math.abs(G.cam.zoom - zoomTarget) > 0.0005) G.cam.zoom += (zoomTarget - G.cam.zoom) * (1 - Math.exp(-dtz * 10)); else G.cam.zoom = zoomTarget;
    refreshHover();
    const me = G.me; if (!G.joined || !me) return;
    if (G.dead) { intent = null; return; }
    // auto-pick gold and flasks in reach
    if (now - lastAuto > 0.12) {
      lastAuto = now;
      for (const e of G.entities.values()) {
        if (e.k !== 'l' || !(e.g || e.fl)) continue;
        if (Math.hypot(e.x - me.x, e.y - me.y) > PICKUP_R - 0.2) continue;
        const t = pickTried.get(e.id) || 0; if (now - t < 0.5) continue;
        pickTried.set(e.id, now); G.act.pick(e.id);
      }
      if (pickTried.size > 200) pickTried.clear();
    }
    const m = G.mouse;
    if (intent) {
      const it = intent;
      if (it.type === 'attack' || it.type === 'skill') {
        const t = ent(it.id);
        if (!alive(t)) intent = null;
        else if (it.type === 'attack') { if (lmb) attackWith(0, t); else if (it.once && !it.hits) attackWith(0, t); else intent = null; }
        else if (attackWith(it.slot, t)) intent = null;
      } else if (it.type === 'loot') {
        const t = ent(it.id);
        if (!t) intent = null;
        else if (Math.hypot(t.x - me.x, t.y - me.y) <= PICKUP_R - 0.3) { G.act.pick(t.id); intent = null; }
        else G.act.moveTo(t.x, t.y);
      } else if (it.type === 'npc' || it.type === 'way') {
        const need = it.type === 'npc' ? INTERACT_R - 1.4 : 2.6;
        if (Math.hypot(it.x - me.x, it.y - me.y) <= need) { G.act.stop(); G.emit(it.type === 'npc' ? 'npc' : 'waystone', it.type === 'npc' ? it.key : it.id); intent = null; }
        else if (!G.act.isMoving() || now - (it.t || 0) > 0.6) { it.t = now; G.act.moveTo(it.x, it.y); }
      } else if (it.type === 'revive') {
        const t = ent(it.id);
        if (!t || alive(t)) intent = null;
        else if (Math.hypot(t.x - me.x, t.y - me.y) <= 2.4) { G.act.stop(); G.act.revive(t.id); intent = null; }
        else G.act.moveTo(t.x, t.y);
      }
    } else if (lmb) {
      const h = ent(m.hover);
      if (shift) G.act.castSlot(0, m.wx, m.wy, 0);
      else if (h && h.k === 'm' && alive(h)) { intent = { type: 'attack', id: h.id }; attackWith(0, h); }   // held button slid onto a monster: fight it
      else if (Math.hypot(m.wx - me.x, m.wy - me.y) > 0.6) G.act.moveTo(m.wx, m.wy);
    }
    if (rmb) useSlot(1, false);
    for (const k of keys) if (k >= '1' && k <= '4') useSlot(+k + 1, false);
  }

  return { update, clear() { intent = null; lmb = rmb = false; }, debug: () => ({ intent: intent && Object.assign({}, intent), lmb, rmb, shift, keys: [...keys], zoomTarget }) };
}
