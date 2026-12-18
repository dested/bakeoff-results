// Login screen: saved heroes, new hero creation with live 3D class portraits.
import * as THREE from 'three';
import { G, emit, on, esc } from './state.js';
import { createCharacterModel } from './gfx/characters.js';
import { CLASSES } from '../shared/game/classes.js';
import { connect } from './net.js';
import { Sound } from './audio.js';

const LOOK = {
  warden: { weapon: { type: 'sword', tier: 2, rarity: 2 }, offhand: { type: 'shield', tier: 2, rarity: 1 }, chest: { type: 'plate', tier: 2, rarity: 1 }, head: { type: 'helm', tier: 1, rarity: 0 }, hands: { type: 'gauntlets', tier: 1, rarity: 0 }, feet: { type: 'greaves', tier: 1, rarity: 0 } },
  stalker: { weapon: { type: 'longbow', tier: 2, rarity: 2 }, offhand: { type: 'quiver', tier: 1, rarity: 0 }, chest: { type: 'leather', tier: 2, rarity: 1 }, head: { type: 'hood', tier: 2, rarity: 1 }, hands: { type: 'gloves', tier: 1, rarity: 0 }, feet: { type: 'boots', tier: 1, rarity: 0 } },
  emberist: { weapon: { type: 'staff', tier: 2, rarity: 3 }, offhand: null, chest: { type: 'robe', tier: 2, rarity: 1 }, head: { type: 'cap', tier: 2, rarity: 1 }, hands: null, feet: { type: 'boots', tier: 1, rarity: 0 } },
};
let pr = null;
function initPortraits(cards) {
  if (pr) return;
  const canvas = document.createElement('canvas'); canvas.width = 580; canvas.height = 340;
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return; }
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0x8a7aaa, 0x2a1a1a, 1.2)); const key = new THREE.DirectionalLight(0xffcc99, 2.4); key.position.set(3, 5, 4); scene.add(key); const rim = new THREE.DirectionalLight(0x6a8aff, 1.4); rim.position.set(-4, 2, -3); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(28, 580 / 340, 0.1, 50); cam.position.set(0, 1.5, 6.2); cam.lookAt(0, 1.05, 0);
  const models = {};
  for (const id of ['warden', 'stalker', 'emberist']) { const m = createCharacterModel(id, { skin: 1, hair: 2, seed: 7 }); m.setEquipment(LOOK[id]); m.root.visible = false; scene.add(m.root); models[id] = m; }
  pr = { renderer, scene, cam, models, cards, t: 0 };
}
function renderPortraits(dt) {
  if (!pr) return;
  pr.t += dt;
  for (const id of Object.keys(pr.models)) {
    const m = pr.models[id]; const card = pr.cards[id]; if (!card || !card.isConnected) continue;
    for (const k in pr.models) pr.models[k].root.visible = k === id;
    m.root.rotation.y = Math.PI * 0.18 + Math.sin(pr.t * 0.6) * 0.5;
    const anim = Math.floor(pr.t / 3) % 3 === 2 ? (id === 'warden' ? 'attack' : id === 'stalker' ? 'shoot' : 'cast') : 'idle';
    m.update(dt, { speed: 0, anim, animT: pr.t % 3, animDur: 0.9, dead: false, time: pr.t, id: 3 });
    pr.renderer.render(pr.scene, pr.cam);
    const c = card.getContext('2d'); c.clearRect(0, 0, card.width, card.height); c.drawImage(pr.renderer.domElement, 0, 0, card.width, card.height);
  }
}
const heroes = () => { try { return JSON.parse(localStorage.getItem('candlewick.heroes') || '[]'); } catch { return []; } };
export function saveHero(h) { try { const l = heroes().filter((x) => x.name.toLowerCase() !== h.name.toLowerCase()); l.unshift(h); localStorage.setItem('candlewick.heroes', JSON.stringify(l.slice(0, 8))); } catch {} }
export function randomToken() { const a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 30); }

let rafId = 0;
export function showLogin(msg) {
  const root = document.getElementById('login'); root.classList.remove('hidden');
  const list = heroes(); let selCls = list.length ? null : 'warden';
  root.innerHTML = `<div class="box"><h1>Candlewick</h1><div class="tag">The dusk never ends. The lamps still burn. Come and stand with us.</div>
  <div id="saved"></div>
  <div class="row" id="cards"></div>
  <div class="field"><input id="nm" type="text" maxlength="16" placeholder="Hero name" autocomplete="off" spellcheck="false" style="width:240px;font-size:17px"><button id="go" style="font-size:17px;padding:8px 26px">Enter Candlewick</button></div>
  <div class="field" style="margin-top:2px"><details><summary style="cursor:pointer;color:#a8997a;font-size:12px">I have a hero key (play an existing hero from another browser)</summary><input id="key" type="text" placeholder="Hero key" style="width:300px;margin-top:6px"></details></div>
  <div class="err" id="err">${esc(msg || '')}</div></div>`;
  const cards = {};
  const cardsEl = root.querySelector('#cards');
  for (const id of ['warden', 'stalker', 'emberist']) {
    const C = CLASSES[id];
    const c = document.createElement('div'); c.className = 'clscard' + (selCls === id ? ' sel' : ''); c.dataset.id = id;
    c.innerHTML = `<canvas width="290" height="170"></canvas><h3>${C.name}</h3><div class="role">${C.role}</div><p>${esc(C.blurb)}</p>`;
    c.onclick = () => { selCls = id; for (const k of cardsEl.children) k.classList.toggle('sel', k.dataset.id === id); };
    cardsEl.appendChild(c); cards[id] = c.querySelector('canvas');
  }
  initPortraits(cards); if (pr) pr.cards = cards;
  const saved = root.querySelector('#saved');
  if (list.length) {
    saved.innerHTML = '<div class="sub" style="text-align:center;margin-bottom:6px;color:#a8997a">Your heroes</div><div class="row" id="hl" style="margin-bottom:16px"></div>';
    for (const h of list) { const d = document.createElement('div'); d.className = 'hero'; d.innerHTML = `<b style="color:${CLASSES[h.cls]?.color}">${esc(h.name)}</b><span class="sub">${CLASSES[h.cls]?.name || ''}</span>`; d.onclick = () => enter(h.name, h.cls, h.token); saved.querySelector('#hl').appendChild(d); }
  }
  const nm = root.querySelector('#nm'), err = root.querySelector('#err');
  const go = () => {
    const name = nm.value.trim().replace(/\s+/g, ' ');
    if (!/^[A-Za-z][A-Za-z0-9' _-]{2,15}$/.test(name)) { err.textContent = "Names are 3–16 characters: letters, numbers, spaces, - _ '"; return; }
    const existing = heroes().find((h) => h.name.toLowerCase() === name.toLowerCase());
    const keyIn = root.querySelector('#key').value.trim();
    if (!selCls && !existing && !keyIn) { err.textContent = 'Choose a class first.'; return; }
    enter(name, existing?.cls || selCls || 'warden', keyIn || existing?.token || randomToken());
  };
  root.querySelector('#go').onclick = go; nm.onkeydown = (e) => { if (e.key === 'Enter') go(); e.stopPropagation(); }; nm.onkeyup = (e) => e.stopPropagation();
  function enter(name, cls, token) { err.textContent = 'Entering…'; Sound.unlock(); G.pending = { name, cls, token }; G.noReconnect = false; try { G.ws?.close(); } catch {} G.noReconnect = false; connect({ name, cls, token }); }
  let last = performance.now();
  cancelAnimationFrame(rafId);
  const loop = (t) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; if (!root.classList.contains('hidden')) { renderPortraits(dt); rafId = requestAnimationFrame(loop); } };
  rafId = requestAnimationFrame(loop);
  Sound.music?.setZone?.('title');
}
on('err', (m) => { const e = document.getElementById('err'); if (e && !document.getElementById('login').classList.contains('hidden')) { e.textContent = m.t; G.noReconnect = true; try { G.ws.close(); } catch {} } });
on('welcome', () => {
  if (G.pending) { saveHero({ name: G.ch.name, cls: G.ch.cls, token: G.pending.token }); G.cred = { ...G.cred, token: G.pending.token }; }
  document.getElementById('login').classList.add('hidden'); cancelAnimationFrame(rafId); document.activeElement?.blur?.();
});
