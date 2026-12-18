// Entity visuals: players, monsters, NPCs and loot drops.
import * as THREE from 'three';
import { G, on, nowMs, lerpAngle, FLAG } from './state.js';
import { R } from './render.js';
import { renderServerTime, sampleEntity, myPos, Pred } from './net.js';
import { createCharacterModel, createItemModel } from './gfx/characters.js';
import { createMonsterModel, MONSTER_INFO } from './gfx/monsters.js';
import { visualOf, BASES, tierOf } from '../shared/game/items.js';
import { RARITY } from '../shared/consts.js';

const IN_HOVER_ATTACK = () => true;
export const E = { my: null, xray: null, npcModels: [], dropVis: new Map(), selRing: null, markRing: null };
const ANIM_OF_ST = ['idle', 'idle', 'windup', 'strike', 'cast', 'hit', 'stun', 'die', 'rise', 'special', 'burrowed'];
const ST_DUR = [0, 0, 1, 0.3, 0.6, 0.2, 1, 1, 1, 1, 1];

function shadowAll(root, on = true) { if (G.lowfx) return; root.traverse((o) => { if (o.isMesh) { o.castShadow = on; } }); }

export function playerEquipVisual(ch) { const v = {}; for (const s of ['weapon', 'offhand', 'head', 'chest', 'hands', 'feet']) v[s] = visualOf(ch.eq?.[s]); return v; }

function makePlayer(e) {
  const m = createCharacterModel(e.c, { skin: e.id % 4, hair: e.id % 5, seed: e.id });
  m.setEquipment(e.eq || {});
  e.model = m; e.cls = e.c;
  R.scene.add(m.root); shadowAll(m.root);
  e.anim = 'idle'; e.animT0 = 0; e.animDur = 1; e.flash = 0; e.rf = e.f;
  e.dead = !!(e.fl & FLAG.DEAD);
}
function makeMonster(e) {
  const m = createMonsterModel(e.d, { seed: e.id, elite: !!e.el });
  e.model = m; e.info = MONSTER_INFO?.[e.d];
  if (e.sc !== 1) m.setScale?.(e.sc);
  R.scene.add(m.root); shadowAll(m.root);
  e.actDur = 1; e.flash = 0; e.rf = e.f; e.stT = nowMs();
  if (e.el || e.ld) {
    const col = e.ec ? new THREE.Color(e.ec) : new THREE.Color(0xffd870);
    const ring = new THREE.Mesh(RING_GEO, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    const r = (e.info?.radius || 0.6) * (e.sc || 1) + 0.45; ring.scale.set(r, 1, r); ring.position.y = 0.06; ring.renderOrder = 2; m.root.add(ring); e.ring = ring;
  }
}
const RING_GEO = new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2);
on('ent+', (e) => { try { if (e.k === 'p') makePlayer(e); else makeMonster(e); } catch (err) { console.error('model fail', e.d || e.c, err); } });
on('ent-', (e) => { if (e.model) { R.scene.remove(e.model.root); e.model.dispose?.(); e.model = null; } });

export function initMyModel() {
  if (E.my) { R.scene.remove(E.my.root); E.my.dispose?.(); }
  const ch = G.ch;
  const m = createCharacterModel(ch.cls, { skin: G.id % 4, hair: G.id % 5, seed: G.id });
  m.setEquipment(playerEquipVisual(ch));
  R.scene.add(m.root); shadowAll(m.root);
  { const ring = new THREE.Mesh(RING_GEO, new THREE.MeshBasicMaterial({ color: 0xbff0e0, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); ring.scale.set(0.85, 1, 0.85); ring.position.y = 0.05; ring.renderOrder = 2; m.root.add(ring); }
  E.my = { id: G.id, model: m, anim: 'idle', animT0: 0, animDur: 1, flash: 0, rf: Math.PI / 2, rx: G.me.x, ry: G.me.y, speed: 0, mine: true };
  buildXray();
  if (!E.selRing) {
    const geo = new THREE.RingGeometry(0.9, 1.1, 40).rotateX(-Math.PI / 2);
    E.selRing = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.9, depthTest: false, toneMapped: false }));
    E.selRing.renderOrder = 5; E.selRing.visible = false; R.scene.add(E.selRing);
  }
}
on('ch', (m) => { if ((m.eq || m.level) && E.my) { E.my.model.setEquipment(playerEquipVisual(G.ch)); buildXray(); } });
on('ch', (m) => { if ((m.eq || m.level) && E.my) E.my.model.setEquipment(playerEquipVisual(G.ch)); });
function syncXray() {}
function buildXray() {}

export function initNpcs() {
  for (const n of E.npcModels) R.scene.remove(n.model.root);
  E.npcModels = [];
  const looks = {
    smith: ['warden', { weapon: { type: 'mace', tier: 2, rarity: 1 }, chest: { type: 'plate', tier: 2, rarity: 0 }, head: { type: 'helm', tier: 1, rarity: 0 }, hands: { type: 'gauntlets', tier: 1, rarity: 0 } }],
    alch: ['emberist', { weapon: { type: 'wand', tier: 1, rarity: 1 }, chest: { type: 'robe', tier: 2, rarity: 1 }, head: { type: 'cap', tier: 1, rarity: 0 }, offhand: { type: 'tome', tier: 1, rarity: 0 } }],
    gamb: ['stalker', { weapon: { type: 'crossbow', tier: 2, rarity: 2 }, chest: { type: 'leather', tier: 3, rarity: 2 }, head: { type: 'hood', tier: 2, rarity: 1 }, feet: { type: 'boots', tier: 2, rarity: 0 } }],
    captain: ['warden', { weapon: { type: 'greatsword', tier: 3, rarity: 2 }, chest: { type: 'plate', tier: 3, rarity: 2 }, head: { type: 'helm', tier: 3, rarity: 2 }, feet: { type: 'greaves', tier: 3, rarity: 1 }, hands: { type: 'gauntlets', tier: 3, rarity: 1 } }],
  };
  for (const n of G.npcs) {
    const look = looks[n.id]; if (!look) continue;
    const m = createCharacterModel(look[0], { skin: (n.x | 0) % 4, hair: (n.y | 0) % 5, seed: n.x | 0 });
    m.setEquipment(look[1]);
    m.root.position.set(n.x, 0, n.y); m.root.rotation.y = Math.PI / 2 - (n.face || 0);
    R.scene.add(m.root); shadowAll(m.root);
    E.npcModels.push({ n, model: m, st: { speed: 0, anim: 'idle', animT: 0, animDur: 1, dead: false, time: 0, id: (n.x | 0) } });
  }
}

const _st = { speed: 0, anim: 'idle', animT: 0, animDur: 1, dead: false, time: 0, id: 0 };
// trigger an action animation on a player entity (or me)
export function playAnim(id, anim, dur) {
  const e = id === G.id ? E.my : G.ents.get(id); if (!e) return;
  e.anim = anim; e.animT0 = nowMs(); e.animDur = dur;
  if (anim === 'die') e.dead = true;
}
export function entById(id) { return id === G.id ? E.my : G.ents.get(id); }
export function setFlash(id, a = 1) { const e = entById(id); if (e) e.flash = Math.max(e.flash || 0, a); }

export function updateEntities(dt, now, alpha) {
  const rt = renderServerTime(now);
  const time = now / 1000;
  // me
  const my = E.my;
  if (my) {
    const [mx, my2] = myPos(alpha);
    const dx = mx - my.rx, dy = my2 - my.ry;
    const sp = dt > 0 ? Math.hypot(dx, dy) / dt : 0;
    my.speed += (sp - my.speed) * Math.min(1, dt * 12);
    my.rx = mx; my.ry = my2;
    const fl = G.me.fl;
    my.dead = !!(fl & FLAG.DEAD);
    my.rf = lerpAngle(my.rf, Pred.f, Math.min(1, dt * 14));
    const r = my.model.root; r.position.set(mx, 0, my2); r.rotation.y = Math.PI / 2 - my.rf;
    stepModel(my, dt, time, my.speed > 0.25 ? my.speed : 0, true);
    my.model.flash?.(my.flash || 0); my.flash = Math.max(0, (my.flash || 0) - dt * 5);
    syncXray();
  }
  for (const e of G.ents.values()) {
    if (!e.model) continue;
    sampleEntity(e, rt);
    const dx = e.x - e.rx, dy = e.y - e.ry;
    const sp = dt > 0 ? Math.hypot(dx, dy) / dt : 0;
    e.speed += (Math.min(sp, 14) - e.speed) * Math.min(1, dt * 10);
    e.rx = e.x; e.ry = e.y;
    e.rf = lerpAngle(e.rf ?? e.f, e.f, Math.min(1, dt * 12));
    const r = e.model.root; r.position.set(e.rx, e.flyH || 0, e.ry); r.rotation.y = Math.PI / 2 - e.rf;
    if (e.k === 'p') { e.dead = !!(e.fl & FLAG.DEAD); stepModel(e, dt, time, e.speed > 0.3 ? e.speed : 0, true); }
    else stepMonster(e, dt, time);
    e.model.flash?.(e.flash || 0); e.flash = Math.max(0, (e.flash || 0) - dt * 5);
  }
  // target / hover ring
  if (E.selRing) {
    const tid = G.target; const te = tid ? G.ents.get(tid) : null;
    if (te && te.model && te.st !== 7 && te.st !== 10) { const r = (te.info?.radius || 0.6) * (te.sc || 1) + 0.35; E.selRing.visible = true; E.selRing.position.set(te.rx, 0.08, te.ry); E.selRing.scale.set(r, 1, r); E.selRing.material.color.setHex(IN_HOVER_ATTACK() ? 0xff5a4a : 0xffd060); }
    else E.selRing.visible = false;
  }
  for (const n of E.npcModels) { _st.id = n.st.id; _st.time = time; _st.speed = 0; _st.anim = 'idle'; _st.dead = false; _st.animT = 0; _st.animDur = 1; n.model.update(dt, _st); }
}
function stepModel(e, dt, time, speed, isPlayer) {
  const t = nowMs();
  let anim = e.anim || 'idle', animT = (t - (e.animT0 || 0)) / 1000;
  if (e.dead) { if (anim !== 'die') { anim = 'die'; e.anim = 'die'; e.animT0 = t - 5000; animT = 5; } }
  else if (animT > e.animDur && anim !== 'idle') { if (anim.startsWith('emote') && animT < 6 && speed < 0.3) { /* hold emotes */ if (anim !== 'emote_dance' && anim !== 'emote_sit') { anim = 'idle'; e.anim = 'idle'; } else { animT = animT % 4; } } else { anim = 'idle'; e.anim = 'idle'; } }
  if (anim.startsWith('emote') && speed > 0.5) { anim = 'idle'; e.anim = 'idle'; }
  _st.speed = speed; _st.anim = anim; _st.animT = animT; _st.animDur = e.animDur || 1; _st.dead = !!e.dead; _st.time = time; _st.id = e.id;
  e.model.update(dt, _st);
}
function stepMonster(e, dt, time) {
  const t = nowMs();
  const st = e.st;
  let anim = ANIM_OF_ST[st] || 'idle';
  let dur = 1;
  if (st === 2) dur = e.actDur || 1; else if (st === 3) dur = 0.3; else if (st === 4) dur = e.actDur || 0.6; else if (st === 5) dur = 0.22; else if (st === 8) dur = 1; else if (st === 9) dur = e.actDur || 1.5;
  let animT = (t - e.stT) / 1000;
  if (st === 7) animT = Math.max(animT, 0);
  _st.speed = (st === 0 || st === 1) && e.speed > 0.25 ? e.speed : 0; _st.anim = anim; _st.animT = animT; _st.animDur = dur; _st.dead = st === 7 && animT > 1.0; _st.time = time; _st.id = e.id;
  e.model.update(dt, _st);
}

// ---------------------------------------------------------------- drops
export function dropModel(d) {
  const it = d.it;
  if (it) { const B = BASES[it.b]; return createItemModel(B.slot, B.type, tierOf(it.l), it.r); }
  if (d.g) return createItemModel('gold', 'gold', 0, 0);
  return createItemModel(d.p === 'mp' ? 'potion_mp' : 'potion_hp', 'potion', 0, 0);
}
const beamGeo = new THREE.CylinderGeometry(0.08, 0.22, 7, 10, 1, true).translate(0, 3.5, 0);
on('drop+', (d) => {
  let g; try { g = dropModel(d); } catch (e) { console.warn('drop model', e); g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: 0xffcc66 })); g.add(m); }
  const grp = new THREE.Group(); grp.add(g);
  const r = d.it ? d.it.r : 0;
  if (r >= 1) {
    const col = RARITY[r].glow;
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: r >= 3 ? 0.55 : r === 2 ? 0.4 : 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    beam.scale.set(r >= 3 ? 1.5 : 1, r >= 3 ? 1.3 : r === 2 ? 1 : 0.7, r >= 3 ? 1.5 : 1); grp.add(beam); d.beam = beam;
    const light = null; void light;
  }
  grp.position.set(d.x, 0, d.y);
  d.vis = grp; d.model = g; d.born = nowMs(); d.spin = Math.random() * 6;
  R.scene.add(grp); E.dropVis.set(d.id, d);
  g.position.y = 1.6; // falls into place
});
on('drop-', (id) => { const d = E.dropVis.get(id); if (!d) return; R.scene.remove(d.vis); d.vis.traverse((o) => { if (o.isMesh && o.material && o.geometry && o.geometry !== beamGeo) { o.geometry.dispose?.(); } }); E.dropVis.delete(id); });
export function updateDrops(dt, now) {
  for (const d of E.dropVis.values()) {
    const age = (now - d.born) / 1000;
    const k = Math.min(1, age / 0.45);
    const y = k < 1 ? (1 - k * k) * 1.6 : 0.28 + Math.sin(age * 2.5 + d.spin) * 0.07;
    d.model.position.y = y; d.model.rotation.y = age * 1.4 + d.spin;
    if (d.beam) d.beam.material.opacity = (d.it.r >= 3 ? 0.55 : d.it.r === 2 ? 0.4 : 0.28) * (0.8 + 0.2 * Math.sin(age * 3));
  }
}
