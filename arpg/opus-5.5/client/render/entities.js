// Visual representation of networked entities: models, interpolation, labels, health bars.
import * as THREE from 'three';
import { createCharacter, createMonster, createNpc, createSentinel } from './models.js';
import { buildProp, buildBrazierFlame } from './props.js';
import { RARITY } from '../../shared/data/items.js';
import { LEADER_MODS, MONSTERS } from '../../shared/data/monsters.js';

const INTERP = 0.11; // seconds of interpolation delay
const ROLE_NAMES = { villager: 'Townsfolk', elder: 'Keeper of the Wick', merchant: 'Trader', curio: 'Curiosities & Gambles', smith: 'Smith · Reforging', guard: 'Gate Watch' };

let itemGeo = null;
function itemMesh(it) {
  const g = new THREE.Group();
  if (!itemGeo) itemGeo = { bag: new THREE.IcosahedronGeometry(0.22, 0), box: new THREE.BoxGeometry(0.5, 0.12, 0.3), coin: new THREE.CylinderGeometry(0.14, 0.14, 0.05, 10), pot: new THREE.SphereGeometry(0.16, 8, 6) };
  if (it.gold) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffd040, emissive: 0x806010, emissiveIntensity: 0.8, metalness: 0.8, roughness: 0.3 });
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(itemGeo.coin, m); c.position.set((Math.random() - 0.5) * 0.3, 0.03 + i * 0.04, (Math.random() - 0.5) * 0.3); g.add(c); }
  } else if (it.potion) {
    const m = new THREE.MeshStandardMaterial({ color: it.potion === 'hp' ? 0xff2020 : 0x3050ff, emissive: it.potion === 'hp' ? 0x801010 : 0x102080, emissiveIntensity: 1.2 });
    const c = new THREE.Mesh(itemGeo.pot, m); c.position.y = 0.16; g.add(c);
  } else {
    const col = new THREE.Color(RARITY[it.item.rarity].color);
    const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35 + it.item.rarity * 0.25, roughness: 0.5, metalness: 0.4 });
    const c = new THREE.Mesh(itemGeo.box, m); c.position.y = 0.07; c.rotation.y = Math.random() * 6.28; g.add(c);
  }
  return g;
}

export class EntityViews {
  constructor(scene3d, labelsEl) {
    this.s = scene3d;
    this.labelsEl = labelsEl;
    this.views = new Map();
    this.tmp = { x: 0, y: 0, z: 0 };
    this.root = new THREE.Group();
    this.s.scene.add(this.root);
    this.myId = 0;
    this.partyIds = new Set();
  }

  clear() { for (const id of [...this.views.keys()]) this.remove(id); }

  // labels for zone exits and the waypoint, so people know where the ways lead
  setZoneLabels(z) {
    for (const l of this.zoneLabels || []) l.el.remove();
    this.zoneLabels = [];
    const add = (x, y, h, text, cls) => { const el = document.createElement('div'); el.className = 'lbl ' + cls; el.textContent = text; this.labelsEl.appendChild(el); this.zoneLabels.push({ x, y, h, el }); };
    for (const e of z.exits) add(e.x, e.y, 1.2, (e.to === 'town' ? '⟵ ' : '⟶ ') + e.label, 'exitlbl');
    if (z.waypoint) add(z.waypoint.x, z.waypoint.y, 2.8, 'Waypoint', 'exitlbl wp');
    if (z.stash) add(z.stash.x, z.stash.y, 1.4, 'Your stash', 'exitlbl wp');
  }

  // a: add info from server
  add(a, serverTime) {
    let v = this.views.get(a.id);
    if (v) { this.updateInfo(v, a); return v; }
    v = { id: a.id, k: a.k, info: a, buf: [], x: a.x || 0, y: a.y || 0, facing: 0, hp: 100, f: 0, model: null, obj: null, label: null, dead: false, lastMove: 0, speed: 0, auras: {}, bubble: null, hopFrom: null };
    try { this.build(v, a); } catch (e) { console.error('build entity', a, e); v.obj = new THREE.Group(); }
    if (v.obj) { v.obj.position.set(v.x, 0, v.y); this.root.add(v.obj); }
    this.views.set(a.id, v);
    return v;
  }

  build(v, a) {
    const L = document.createElement('div');
    L.className = 'lbl';
    switch (a.k) {
      case 'p': {
        v.model = createCharacter(a.app);
        v.obj = v.model.root;
        L.className = 'lbl pname';
        v.label = L;
        this.setPlayerLabel(v);
        if (a.cls === 'lampwright') v.auras.lantern = this.s.fx.attachAura(v.obj, 'lantern');
        v.ring = this.makeRing(a.id === this.myId ? 0xffc060 : 0x9aa0b0, a.id === this.myId ? 0.5 : 0.25);
        v.obj.add(v.ring);
        break;
      }
      case 'm': {
        v.model = createMonster(a.kind, { leader: !!a.leader, seed: a.id });
        v.obj = v.model.root;
        const sc = (a.guardian ? 1.6 : a.leader ? 1.3 : 1) * ((MONSTERS[a.kind] && MONSTERS[a.kind].scale) || 1);
        v.model.root.scale.setScalar(sc);
        v.scale = sc;
        if (a.leader) {
          const c = a.mods && a.mods[0] && LEADER_MODS[a.mods[0]] ? LEADER_MODS[a.mods[0]].color : 0xff8040;
          v.auras.leader = this.s.fx.attachAura(v.obj, 'leader', { color: c });
        }
        L.className = 'lbl mon' + (a.leader ? ' leader' : '') + (a.guardian ? ' guardian' : '') + (a.boss ? ' boss' : '');
        L.innerHTML = (a.leader ? `<div>${a.name}</div>` : '') + '<div class="hpb"><div></div></div>';
        v.hpEl = L.querySelector('.hpb > div');
        v.hpWrap = L.querySelector('.hpb');
        v.label = L;
        if (a.dead) { v.dead = true; v.model.setDead(true); }
        if (a.boss) L.style.display = 'none';
        break;
      }
      case 'n': {
        v.model = a.kind === 'villager' && a.app ? createCharacter(a.app) : createNpc(a.kind);
        v.obj = v.model.root;
        L.className = 'lbl npc';
        L.innerHTML = `${a.name}<span class="role">${ROLE_NAMES[a.role] || ''}</span>`;
        v.label = L;
        break;
      }
      case 's': {
        v.model = createSentinel();
        v.obj = v.model.root;
        v.light = { x: a.x, y: a.y, color: 0xffb060, intensity: 1.6, distance: 10, h: 2, flicker: 3, dim: 1 };
        this.s.lightSources.push(v.light);
        break;
      }
      case 'i': {
        v.obj = itemMesh(a);
        L.className = 'lbl item ' + (a.gold ? 'gold' : a.potion ? 'pot' : 'r' + a.item.rarity);
        L.textContent = a.gold ? `${a.gold} Gold` : a.potion ? (a.potion === 'hp' ? 'Healing Draught' : 'Wick Oil') : (a.item.name || a.item.base);
        L.dataset.id = a.id;
        v.label = L;
        if (a.item && a.item.rarity >= 2) v.beam = this.s.fx.lootBeam(a.x, a.y, a.item.rarity);
        v.dropT = 0;
        break;
      }
      case 'o': {
        if (a.kind === 'brazier' || a.kind === 'shrine') {
          const b = buildProp('brazier', 0);
          const g = new THREE.Group();
          const mesh = new THREE.Mesh(b.geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
          mesh.castShadow = true;
          g.add(mesh);
          const fl = buildBrazierFlame();
          v.flame = fl.object || fl.mesh || fl.group || fl;
          if (v.flame && v.flame.isObject3D) g.add(v.flame);
          v.flameApi = fl;
          v.obj = g;
          v.light = { x: a.x, y: a.y, color: 0xff9040, intensity: 2.6, distance: 12, h: 2.2, flicker: 5, dim: a.lit ? 1 : 0 };
          this.s.lightSources.push(v.light);
          const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.4, 48, 1, 0, Math.PI * 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(2), transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
          ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
          g.add(ring); v.ring = ring;
          L.className = 'lbl npc';
          v.label = L;
          this.setBrazier(v, a);
        } else if (a.kind === 'trap') {
          const g = new THREE.Group();
          const m = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 6, 12), new THREE.MeshStandardMaterial({ color: 0x8a7a60, metalness: 0.7, roughness: 0.4, emissive: 0x203010 }));
          m.rotation.x = -Math.PI / 2; m.position.y = 0.05;
          g.add(m);
          for (let i = 0; i < 8; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 4), m.material); const an = i / 8 * Math.PI * 2; t.position.set(Math.cos(an) * 0.4, 0.12, Math.sin(an) * 0.4); g.add(t); }
          v.obj = g;
        }
        break;
      }
    }
    if (v.label) this.labelsEl.appendChild(v.label);
  }

  makeRing(color, opacity) {
    if (!this.ringGeo) this.ringGeo = new THREE.RingGeometry(0.55, 0.66, 32);
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.renderOrder = 2;
    return m;
  }

  setPlayerLabel(v) {
    const a = v.info;
    const party = this.partyIds.has(a.id) && a.id !== this.myId;
    v.label.className = 'lbl pname' + (party ? ' party' : '');
    v.label.innerHTML = `<span class="lv">${a.lvl}</span>${a.bk ? '<span class="bk" title="Slayer of the Pale Matriarch">☾</span>' : ''}${a.name}` + (party ? '<div class="hpb ally"><div></div></div>' : '');
    v.hpEl = v.label.querySelector('.hpb > div');
    if (v.ring && a.id !== this.myId) { v.ring.material.color.setHex(party ? 0x70e060 : 0x9aa0b0); v.ring.material.opacity = party ? 0.45 : 0.22; }
  }

  setBrazier(v, a) {
    const lit = !!a.lit;
    if (v.flame && v.flame.isObject3D) v.flame.visible = lit;
    if (v.flameApi && v.flameApi.setLit) v.flameApi.setLit(lit);
    v.light.dim = lit ? 1 : 0;
    v.ring.material.opacity = lit ? 0 : 0.25 + (a.progress || 0) * 0.6;
    v.ring.geometry.dispose();
    v.ring.geometry = new THREE.RingGeometry(2.0, 2.4, 48, 1, 0, Math.PI * 2 * Math.max(0.02, lit ? 1 : (a.progress || 0.02)));
    if (a.kind === 'shrine') {
      v.ring.material.opacity = 0.5;
      v.ring.material.color.setHex(lit ? 0xffb050 : 0x6040a0);
      v.ring.geometry.dispose();
      v.ring.geometry = new THREE.RingGeometry(3.6, 4.0, 64, 1, 0, Math.PI * 2 * Math.max(0.02, lit ? (a.hp !== undefined ? a.hp / 100 : 1) : 1));
      v.label.textContent = lit ? `Lantern Shrine — ${a.hp !== undefined ? a.hp : 100}%` : 'Guttered shrine';
      if (v.obj) v.obj.scale.setScalar(1.35);
      return;
    }
    v.label.textContent = lit ? '' : (a.progress > 0 ? `Rekindling… ${Math.round(a.progress * 100)}%` : 'Snuffed brazier — stand here to rekindle');
  }

  updateInfo(v, a) {
    const old = v.info;
    v.info = { ...old, ...a };
    if (v.k === 'p') {
      if (JSON.stringify(old.app) !== JSON.stringify(a.app) && v.model) v.model.setAppearance(a.app);
      this.setPlayerLabel(v);
    } else if (v.k === 'o' && a.kind === 'brazier') this.setBrazier(v, a);
    else if (v.k === 'm' && a.phase && v.model && v.model.setPhase) { try { v.model.setPhase(a.phase); } catch {} }
    else if (v.k === 'm' && v.label && a.leader) { /* static */ }
  }

  remove(id) {
    const v = this.views.get(id);
    if (!v) return;
    if (v.obj) this.root.remove(v.obj);
    if (v.model && v.model.dispose) try { v.model.dispose(); } catch {}
    if (v.label) v.label.remove();
    if (v.bubble) v.bubble.remove();
    if (v.beam) v.beam.remove();
    for (const a of Object.values(v.auras)) a && a.remove && a.remove();
    if (v.light) { const i = this.s.lightSources.indexOf(v.light); if (i >= 0) this.s.lightSources.splice(i, 1); }
    this.views.delete(id);
  }

  // dynamic state from snapshot
  state(s, t) {
    const v = this.views.get(s[0]);
    if (!v) return;
    const prev = v.buf[v.buf.length - 1];
    if (prev && Math.hypot(prev.x - s[1], prev.y - s[2]) > 3.5 && (v.k === 'm' || v.k === 'p') && s[0] !== this.myId) {
      // big jump: animate a hop instead of sliding
      v.hopFrom = { x: v.x, y: v.y, t: 0 };
      v.buf.length = 0;
    }
    v.buf.push({ t, x: s[1], y: s[2], a: s[3] });
    if (v.buf.length > 30) v.buf.splice(0, v.buf.length - 30);
    const wasDead = v.dead;
    v.hp = s[4]; v.f = s[5];
    v.dead = !!(s[5] & 1);
    if (v.k === 'p' && wasDead && !v.dead && v.model) v.model.setDead(false);
    if (v.k === 'm' && wasDead && !v.dead && v.model) v.model.setDead(false);
  }

  recoil(id, fromX, fromY, amt) {
    const v = this.views.get(id);
    if (!v || v.info.boss || v.k !== 'm') return;
    let dx = v.x - fromX, dy = v.y - fromY; const d = Math.hypot(dx, dy) || 1;
    if (d > 6) { const a = Math.random() * 6.28; dx = Math.cos(a); dy = Math.sin(a); } else { dx /= d; dy /= d; }
    v.recoil = { dx: dx * amt, dy: dy * amt, t: 0.14 };
  }

  snap(id) { const v = this.views.get(id); if (v) { const last = v.buf[v.buf.length - 1]; v.buf.length = 0; if (last) v.buf.push(last); } }

  bubble(id, text) {
    const v = this.views.get(id);
    if (!v) return;
    if (v.bubble) v.bubble.remove();
    const b = document.createElement('div');
    b.className = 'bubble'; b.textContent = text;
    this.labelsEl.appendChild(b);
    v.bubble = b; v.bubbleUntil = performance.now() + 4500;
  }

  // per frame
  update(dt, renderT, me) {
    const pt = this.tmp;
    const itemLabels = [];
    const W = window.innerWidth, H = window.innerHeight;
    for (const v of this.views.values()) {
      if (v.id === this.myId && me) {
        v.x = me.x; v.y = me.y; v.facing = me.facing;
        v.speed = me.moving ? me.speed : 0;
      } else if (v.buf.length) {
        // find bracketing samples
        const b = v.buf;
        let i = b.length - 1;
        while (i > 0 && b[i - 1].t > renderT) i--;
        let x, y, a;
        if (i === 0 || b[i].t <= renderT) {
          const s = b[Math.min(i, b.length - 1)];
          if (b[i].t <= renderT && b.length >= 2 && i === b.length - 1) {
            // extrapolate briefly
            const p = b[b.length - 2], q = b[b.length - 1];
            const k = Math.min(0.1, renderT - q.t) / Math.max(0.01, q.t - p.t);
            x = q.x + (q.x - p.x) * k; y = q.y + (q.y - p.y) * k; a = q.a;
          } else { x = s.x; y = s.y; a = s.a; }
        } else {
          const p = b[i - 1], q = b[i];
          const k = (renderT - p.t) / Math.max(1e-4, q.t - p.t);
          x = p.x + (q.x - p.x) * k; y = p.y + (q.y - p.y) * k;
          let da = q.a - p.a; da = Math.atan2(Math.sin(da), Math.cos(da));
          a = p.a + da * k;
        }
        const ox = v.x, oy = v.y;
        v.x = x; v.y = y;
        const moved = Math.hypot(x - ox, y - oy) / Math.max(dt, 1e-3);
        v.speed = v.speed * 0.8 + moved * 0.2;
        if (v.k !== 'i') {
          let da = a - v.facing; da = Math.atan2(Math.sin(da), Math.cos(da));
          v.facing += da * Math.min(1, dt * 14);
        }
      }
      if (v.obj) {
        let hy = 0;
        if (v.hopFrom) {
          v.hopFrom.t += dt / 0.3;
          const k = Math.min(1, v.hopFrom.t);
          v.obj.position.set(v.hopFrom.x + (v.x - v.hopFrom.x) * k, Math.sin(k * Math.PI) * 1.6, v.hopFrom.y + (v.y - v.hopFrom.y) * k);
          if (k >= 1) v.hopFrom = null;
        } else v.obj.position.set(v.x, hy, v.y);
        if (v.recoil) {
          v.recoil.t -= dt;
          if (v.recoil.t <= 0) v.recoil = null;
          else { const k = v.recoil.t / 0.14; v.obj.position.x += v.recoil.dx * k; v.obj.position.z += v.recoil.dy * k; }
        }
        if (v.k === 'i') {
          v.dropT += dt;
          if (v.dropT < 0.5) v.obj.position.y = Math.sin(v.dropT / 0.5 * Math.PI) * 0.8;
          v.obj.rotation.y += dt * 0.6;
        } else {
          // model faces +Z; game angle a -> dir (cos a, sin a) in (x,z)
          v.obj.rotation.y = Math.atan2(Math.cos(v.facing), Math.sin(v.facing));
        }
        if (v.model) {
          if (v.dead && !v.deadShown) { v.deadShown = true; try { v.model.play('die', 0.9); } catch {} }
          if (!v.dead && v.deadShown) { v.deadShown = false; v.model.setDead(false); }
          const hidden = !!(v.f & 4);
          if (hidden !== !!v.hiddenShown) { v.hiddenShown = hidden; try { v.model.setHidden(hidden); } catch {} }
          const frozen = v.freezeUntil && performance.now() < v.freezeUntil;
          try { v.model.update(frozen ? dt * 0.05 : dt, { moving: v.speed > 0.4 && !v.dead, speed: v.speed, time: this.s.time }); } catch (e) { if (!v.errOnce) { v.errOnce = true; console.error(e); } }
        }
        // heavy footfalls
        if (v.k === 'm' && (v.info.kind === 'golem' || v.info.kind === 'harvester' || v.info.kind === 'matriarch') && v.speed > 0.6 && !v.dead) {
          v.stepT = (v.stepT || 0) + dt;
          if (v.stepT > (v.info.kind === 'matriarch' ? 0.5 : 0.42)) { v.stepT = 0; try { this.s.fx.play('step_dust', { x: v.x, y: v.y }); } catch {} }
        }
        // status auras
        this.statusAuras(v);
        if (v.light) { v.light.x = v.x; v.light.y = v.y; }
        if (v.flame && v.flame.userData && v.flame.userData.update && v.flame.visible) v.flame.userData.update(this.s.time);
      }
      // labels
      if (v.label || v.bubble) {
        const h = v.k === 'i' ? 0.3 : v.k === 'o' ? 2.6 : ((v.model && v.model.height) || 1.8) * (v.scale || 1) + 0.35;
        this.s.project(v.x, v.y, h, pt);
        const vis = pt.z < 1 && pt.x > -100 && pt.x < W + 100 && pt.y > -100 && pt.y < H + 100;
        if (v.label) {
          let show = vis;
          if (v.k === 'm') {
            const damaged = v.hp < 100 && !v.dead;
            show = vis && !v.dead && !(v.f & 4) && (damaged || v.info.leader || v.hover) && !v.info.boss;
            if (v.hpEl && show) { v.hpEl.style.width = v.hp + '%'; v.hpWrap.style.display = damaged || v.hover ? '' : 'none'; }
          }
          if (v.k === 'p' && v.hpEl) v.hpEl.style.width = v.hp + '%';
          if (v.k === 'p' && v.id === this.myId) show = false;
          if (show && v.k === 'i') { v.label.style.display = ''; itemLabels.push({ v, x: pt.x, y: pt.y }); }
          else if (show) { v.label.style.display = ''; v.label.style.transform = `translate(${pt.x | 0}px, ${pt.y | 0}px) translate(-50%, -100%)`; }
          else v.label.style.display = 'none';
        }
        if (v.bubble) {
          if (performance.now() > v.bubbleUntil) { v.bubble.remove(); v.bubble = null; }
          else if (vis) { v.bubble.style.display = ''; v.bubble.style.left = (pt.x | 0) + 'px'; v.bubble.style.top = ((pt.y | 0) - 22) + 'px'; }
          else v.bubble.style.display = 'none';
        }
      }
    }
    if (itemLabels.length) this.layoutItemLabels(itemLabels);
    for (const l of this.zoneLabels || []) {
      this.s.project(l.x, l.y, l.h, pt);
      const vis = pt.z < 1 && pt.x > -50 && pt.x < W + 50 && pt.y > -50 && pt.y < H + 50 && Math.hypot(l.x - (me ? me.x : 0), l.y - (me ? me.y : 0)) < 30;
      if (vis) { l.el.style.display = ''; l.el.style.transform = `translate(${pt.x | 0}px, ${pt.y | 0}px) translate(-50%, -100%)`; } else l.el.style.display = 'none';
    }
  }

  layoutItemLabels(list) {
    list.sort((a, b) => b.y - a.y);
    const placed = [];
    for (const it of list) {
      const w = (it.v.lw || (it.v.lw = it.v.label.textContent.length * 7 + 14)) / 2;
      let y = it.y - 14;
      for (let guard = 0; guard < 12; guard++) {
        const hit = placed.find(p => Math.abs(p.x - it.x) < p.w + w && Math.abs(p.y - y) < 18);
        if (!hit) break;
        y = hit.y - 19;
      }
      placed.push({ x: it.x, y, w });
      it.v.label.style.transform = `translate(${it.x | 0}px, ${y | 0}px) translate(-50%, -50%)`;
    }
  }

  statusAuras(v) {
    if (v.k !== 'm' && v.k !== 'p') return;
    const want = { stun: !!(v.f & 2) && !v.dead, root: !!(v.f & 64) && !v.dead, slow: !!(v.f & 8) && !v.dead, burn: !!(v.f & 16) && !v.dead, poison: !!(v.f & 32) && !v.dead, warcry: !!(v.f & 128), shield: !!(v.f & 256) };
    for (const [k, on] of Object.entries(want)) {
      const has = !!v.auras[k];
      if (on && !has) v.auras[k] = this.s.fx.attachAura(v.obj, k, { height: ((v.model && v.model.height) || 1.8) * (v.scale || 1) });
      else if (!on && has) { v.auras[k].remove(); v.auras[k] = null; }
    }
  }
}
