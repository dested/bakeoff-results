// Visual effects: particles, telegraphs, projectiles, lightning, bursts, floating numbers; server event dispatch.
import * as THREE from 'three';
import { G, on, nowMs, emit, FLAG } from './state.js';
import { R, project } from './render.js';
import { E, playAnim, entById, setFlash } from './entities.js';
import { Sound } from './audio.js';
import { SKILLS } from '../shared/game/classes.js';
import { MONSTERS } from '../shared/game/monsters.js';
import { RARITY, ELEMENTS } from '../shared/consts.js';
import { getMap, LAIR } from '../shared/map.js';
import { getPropGeometry, propMaterials } from './gfx/props.js';
import { Pred } from './net.js';

const EL_COL = { phys: 0xffe6b8, fire: 0xff7a2a, cold: 0x8fd6ff, light: 0xfff27a, poison: 0x9be05a, shadow: 0xb48aff };
const EL_IDX = ['phys', 'fire', 'cold', 'light', 'poison'];
const col = (c) => new THREE.Color(c);
export const FX = { floaters: [], marks: new Map(), stuns: new Map(), zones: [], projs: new Map(), shakeBoost: 0, flashT: 0, bannerQ: [], braz: [], tele: [], mine: [] };
const scene = () => R.scene;

// ---------------------------------------------------------------- particles
class Particles {
  constructor(max, additive) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.col = new Float32Array(max * 3); this.size0 = new Float32Array(max); this.size1 = new Float32Array(max); this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    this.aPos = new Float32Array(max * 3); this.aCol = new Float32Array(max * 4); this.aSize = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.aPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.aCol, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.aSize, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false,
      uniforms: { uScale: { value: 40 } },
      vertexShader: 'attribute float size; attribute vec4 color; varying vec4 vC; uniform float uScale; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*uScale; gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'varying vec4 vC; void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d)*2.0; if(r>1.0) discard; float a=smoothstep(1.0,0.0,r); a*=a; gl_FragColor=vec4(vC.rgb*vC.a*a*1.6,vC.a*a); }',
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 4;
    this.additive = additive;
  }
  add(x, y, z, vx, vy, vz, life, s0, s1, color, grav = 0, drag = 0) {
    if (this.n >= this.max) return;
    const i = this.n++, i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = z; this.pos[i3 + 2] = y; // world (x, up, y)
    this.vel[i3] = vx; this.vel[i3 + 1] = vz; this.vel[i3 + 2] = vy;
    this.life[i] = life; this.maxLife[i] = life; this.size0[i] = s0; this.size1[i] = s1;
    const c = typeof color === 'number' ? _c.setHex(color) : color;
    this.col[i3] = c.r; this.col[i3 + 1] = c.g; this.col[i3 + 2] = c.b; this.grav[i] = grav; this.drag[i] = drag;
  }
  update(dt) {
    for (let i = 0; i < this.n;) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { // swap-remove
        const j = --this.n;
        if (i !== j) { this.copy(j, i); }
        continue;
      }
      const i3 = i * 3;
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= dr; this.vel[i3 + 1] = this.vel[i3 + 1] * dr - this.grav[i] * dt; this.vel[i3 + 2] *= dr;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < 0.02 && this.grav[i] > 0) { this.pos[i3 + 1] = 0.02; this.vel[i3 + 1] *= -0.3; }
      i++;
    }
    for (let i = 0; i < this.n; i++) {
      const i3 = i * 3, i4 = i * 4, k = 1 - this.life[i] / this.maxLife[i];
      this.aPos[i3] = this.pos[i3]; this.aPos[i3 + 1] = this.pos[i3 + 1]; this.aPos[i3 + 2] = this.pos[i3 + 2];
      this.aCol[i4] = this.col[i3]; this.aCol[i4 + 1] = this.col[i3 + 1]; this.aCol[i4 + 2] = this.col[i3 + 2];
      this.aCol[i4 + 3] = k < 0.12 ? k / 0.12 : Math.pow(1 - (k - 0.12) / 0.88, 1.3);
      this.aSize[i] = this.size0[i] + (this.size1[i] - this.size0[i]) * k;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; this.geo.attributes.size.needsUpdate = true;
    this.geo.setDrawRange(0, this.n);
  }
  copy(j, i) {
    for (let k = 0; k < 3; k++) { this.pos[i * 3 + k] = this.pos[j * 3 + k]; this.vel[i * 3 + k] = this.vel[j * 3 + k]; this.col[i * 3 + k] = this.col[j * 3 + k]; }
    this.life[i] = this.life[j]; this.maxLife[i] = this.maxLife[j]; this.size0[i] = this.size0[j]; this.size1[i] = this.size1[j]; this.grav[i] = this.grav[j]; this.drag[i] = this.drag[j];
  }
}
const _c = new THREE.Color();
let PA, PN; // additive, normal
export function initFx() {
  PA = new Particles(G.lowfx ? 1500 : 5000, true); PN = new Particles(G.lowfx ? 600 : 1800, false);
  scene().add(PA.points); scene().add(PN.points);
  FX.PA = PA; FX.PN = PN;
  // geometries / materials
  FX.planeGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  FX.planeGeo1 = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
  FX.sphereGeo = new THREE.SphereGeometry(1, 14, 10);
  FX.ringGeo = new THREE.RingGeometry(0.92, 1, 56).rotateX(-Math.PI / 2);
  FX.coneBeam = new THREE.CylinderGeometry(0.0, 1, 1, 14, 1, true).translate(0, 0.5, 0);
  setupBraziers();
}
export function updateFx(dt) {
  const h = R.renderer.domElement.clientHeight || 720;
  PA.mat.uniforms.uScale.value = PN.mat.uniforms.uScale.value = (h / R.viewH) * (R.renderer.getPixelRatio());
  PA.update(dt); PN.update(dt);
  const t = nowMs();
  // transient meshes
  for (let i = FX.mine.length - 1; i >= 0; i--) {
    const f = FX.mine[i], k = (t - f.t0) / (f.dur * 1000);
    if (k >= 1) { scene().remove(f.obj); f.dispose?.(); FX.mine.splice(i, 1); continue; }
    f.update(k, dt);
  }
  for (let i = FX.zones.length - 1; i >= 0; i--) { const z = FX.zones[i]; if (t > z.until) { FX.zones.splice(i, 1); continue; } zoneTick(z, dt, t); }
  for (const [id, p] of FX.projs) projTick(id, p, dt, t);
  for (let i = FX.floaters.length - 1; i >= 0; i--) if (t - FX.floaters[i].t0 > FX.floaters[i].life) FX.floaters.splice(i, 1);
  updateBraziers(dt, t);
  FX.shakeBoost = Math.max(0, FX.shakeBoost - dt * 4);
}
function addMesh(obj, dur, update, dispose) { scene().add(obj); FX.mine.push({ obj, t0: nowMs(), dur, update, dispose }); }
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
export function shake(a) { R.shake = Math.max(R.shake, a); }

// ---------------------------------------------------------------- ground decals
const decalVS = 'varying vec2 vUv; void main(){ vUv=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
function circleMat(c, soft) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uC: { value: col(c) }, uP: { value: 0 }, uA: { value: 1 } }, vertexShader: decalVS,
    fragmentShader: `uniform vec3 uC; uniform float uP,uA; varying vec2 vUv; void main(){ float d=length(vUv); if(d>1.0) discard; float ring=smoothstep(0.9,0.97,d)*smoothstep(1.0,0.97,d); float fill=smoothstep(uP+0.03,uP-0.03,d)*${soft ? '0.18' : '0.34'}; float a=(0.09+fill+ring*0.8)*uA; gl_FragColor=vec4(uC*a*2.0,a); }` });
}
function coneMat(c, arc) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uC: { value: col(c) }, uP: { value: 0 }, uHalf: { value: arc / 2 }, uA: { value: 1 } }, vertexShader: decalVS,
    fragmentShader: `uniform vec3 uC; uniform float uP,uHalf,uA; varying vec2 vUv; void main(){ float d=length(vUv); if(d>1.0) discard; float an=abs(atan(vUv.y,vUv.x)); if(an>uHalf) discard; float edge=smoothstep(uHalf,uHalf-0.05,an)*smoothstep(0.88,0.97,d)+smoothstep(uHalf-0.06,uHalf,an)*0.5; float fill=smoothstep(uP+0.04,uP-0.04,d)*0.36; float a=(0.09+fill+edge*0.6)*uA; gl_FragColor=vec4(uC*a*2.0,a); }` });
}
function lineMat(c) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uC: { value: col(c) }, uP: { value: 0 }, uA: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=vec2(position.x, position.z*2.0); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uP,uA; varying vec2 vUv; void main(){ float edge=smoothstep(0.85,1.0,abs(vUv.y)); float fill=step(vUv.x,uP)*0.38; float a=(0.1+fill+edge*0.5)*uA; gl_FragColor=vec4(uC*a*2.0,a); }' });
}
export function telegraphCircle(x, y, r, dur, color = 0xff3a2a, soft = false) {
  const m = circleMat(color, soft); const mesh = new THREE.Mesh(FX.planeGeo, m); mesh.position.set(x, 0.06, y); mesh.scale.set(r, 1, r); mesh.renderOrder = 3;
  addMesh(mesh, dur + 0.15, (k) => { m.uniforms.uP.value = Math.min(1, k * (dur + 0.15) / dur); m.uniforms.uA.value = k > 0.93 ? (1 - k) / 0.07 : 1; }, () => m.dispose());
  return mesh;
}
function telegraphCone(x, y, f, arcDeg, range, dur, color = 0xff3a2a) {
  const m = coneMat(color, arcDeg * Math.PI / 180); const mesh = new THREE.Mesh(FX.planeGeo, m); mesh.position.set(x, 0.06, y); mesh.scale.set(range, 1, range); mesh.rotation.y = -f; mesh.renderOrder = 3;
  addMesh(mesh, dur + 0.15, (k) => { m.uniforms.uP.value = Math.min(1, k * (dur + 0.15) / dur); m.uniforms.uA.value = k > 0.93 ? (1 - k) / 0.07 : 1; }, () => m.dispose());
}
function telegraphLine(x, y, f, len, width, dur, color = 0xff3a2a) {
  const m = lineMat(color); const mesh = new THREE.Mesh(FX.planeGeo1, m); mesh.position.set(x, 0.06, y); mesh.scale.set(len, 1, width); mesh.rotation.y = -f; mesh.renderOrder = 3;
  addMesh(mesh, dur + 0.15, (k) => { m.uniforms.uP.value = Math.min(1, k * (dur + 0.15) / dur); m.uniforms.uA.value = k > 0.93 ? (1 - k) / 0.07 : 1; }, () => m.dispose());
}
export function ringBurst(x, y, r, color, dur = 0.45, h = 0.1, thick = 1) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(FX.ringGeo, m); mesh.position.set(x, h, y); mesh.renderOrder = 4;
  addMesh(mesh, dur, (k) => { const s = 0.15 + r * (1 - Math.pow(1 - k, 2.5)); mesh.scale.set(s, 1, s); m.opacity = (1 - k) * 0.95 * thick; }, () => m.dispose());
}
function flashSphere(x, y, z, r, color, dur = 0.22) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const mesh = new THREE.Mesh(FX.sphereGeo, m); mesh.position.set(x, z, y);
  addMesh(mesh, dur, (k) => { const s = Math.min(r, 2.6) * (0.3 + 0.9 * Math.sqrt(k)); mesh.scale.setScalar(s); m.opacity = (1 - k) * 0.38; }, () => m.dispose());
}
// ---------------------------------------------------------------- generic particle bursts
export function sparks(x, y, z, color, n = 10, spd = 5, life = 0.4, size = 0.22) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, up = Math.random() * 0.8, s = spd * (0.4 + Math.random() * 0.7); PA.add(x, y, z, Math.cos(a) * s, Math.sin(a) * s, up * s + 1, life * (0.6 + Math.random() * 0.6), size, size * 0.2, color, 9, 1.5); }
}
export function puff(x, y, z, color, n = 6, spd = 1.6, life = 0.7, size = 0.8) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = spd * Math.random(); PN.add(x + rnd(0.3), y + rnd(0.3), z, Math.cos(a) * s, Math.sin(a) * s, 0.5 + Math.random(), life * (0.6 + Math.random() * 0.8), size * 0.5, size * 1.5, color, -0.2, 1.2); }
}
function burst(x, y, r, color, n = 30, big = 1) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = Math.random() * r * 0.7, s = (2 + Math.random() * 5) * big; PA.add(x + Math.cos(a) * d * 0.3, y + Math.sin(a) * d * 0.3, 0.3, Math.cos(a) * s, Math.sin(a) * s, 1 + Math.random() * 4, 0.35 + Math.random() * 0.5, 0.35 * big, 0.05, color, 8, 1.2); }
}

// ---------------------------------------------------------------- projectiles
function projMesh(fx) {
  const g = new THREE.Group();
  if (fx === 'arrow') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 5).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffeecc, toneMapped: false })); g.add(m);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); g.add(tip);
    g.userData.col = 0xffe6b8; g.userData.size = 0.14;
  } else {
    const cmap = { fireball: 0xff7a2a, greenorb: 0x8be05a, voidorb: 0xa070ff, lightning: 0xfff27a, orb: 0x9ad0ff };
    const c = cmap[fx] || 0xffaa66;
    const core = new THREE.Mesh(FX.sphereGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); core.scale.setScalar(0.18); g.add(core);
    const glow = new THREE.Mesh(FX.sphereGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); glow.scale.setScalar(fx === 'fireball' ? 0.4 : 0.34); g.add(glow);
    g.userData.col = c; g.userData.size = 0.4;
  }
  return g;
}
function spawnProjectile(x, y, id, fx, vx, vy, life, rad, hostile) {
  const mesh = projMesh(fx); mesh.position.set(x, 1.0, y);
  scene().add(mesh);
  const p = { mesh, x, y, vx, vy, life, t0: nowMs(), fx, last: 0 };
  mesh.rotation.y = -Math.atan2(vy, vx);
  FX.projs.set(id, p);
}
function projTick(id, p, dt, t) {
  p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
  p.mesh.position.set(p.x, 1.0, p.y);
  const c = p.mesh.userData.col, s = p.mesh.userData.size;
  PA.add(p.x + rnd(0.05), p.y + rnd(0.05), 1.0 + rnd(0.05), -p.vx * 0.05, -p.vy * 0.05, 0, 0.28, s * (p.fx === 'arrow' ? 0.6 : 1.1), 0.02, c, 0, 2);
  if (p.fx === 'fireball') PA.add(p.x, p.y, 1.0, rnd(0.6), rnd(0.6), 0.5, 0.45, 0.3, 0.02, 0xff5a10, -1, 1);
  if (p.life < -0.5) endProjectile(id, p.x, p.y, 0);
}
function endProjectile(id, x, y, hit) {
  const p = FX.projs.get(id); if (!p) return;
  scene().remove(p.mesh); p.mesh.traverse((o) => { if (o.isMesh && o.geometry !== FX.sphereGeo) o.geometry.dispose(); o.material?.dispose?.(); });
  FX.projs.delete(id);
  const c = p.mesh.userData.col || 0xffaa66;
  if (p.fx === 'arrow') { sparks(x, y, 0.8, 0xffe6b8, 5, 3, 0.2, 0.12); }
  else { sparks(x, y, 0.9, c, hit ? 12 : 6, 4, 0.35, 0.22); flashSphere(x, y, 0.9, 0.7, c, 0.18); }
}

// ---------------------------------------------------------------- lightning
function lightning(paths, color = 0xbfe6ff, width = 0.14, dur = 0.28) {
  const verts = [], idx = [];
  const cam = R.camera.getWorldDirection(new THREE.Vector3());
  for (const pts of paths) {
    const poly = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.7));
      for (let k = 0; k < n; k++) { const t = k / n; const j = k === 0 ? 0 : 0.45; poly.push(new THREE.Vector3(x0 + (x1 - x0) * t + rnd(j), 1.0 + rnd(0.25), y0 + (y1 - y0) * t + rnd(j))); }
    }
    const last = pts[pts.length - 1]; poly.push(new THREE.Vector3(last[0], 1.0, last[1]));
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i], b = poly[i + 1]; const d = b.clone().sub(a).normalize(); const side = d.clone().cross(cam).normalize().multiplyScalar(width);
      const base = verts.length / 3; verts.push(a.x - side.x, a.y - side.y, a.z - side.z, a.x + side.x, a.y + side.y, a.z + side.z, b.x - side.x, b.y - side.y, b.z - side.z, b.x + side.x, b.y + side.y, b.z + side.z);
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    for (const p of poly) if (Math.random() < 0.25) PA.add(p.x, p.z, p.y, rnd(2), rnd(2), rnd(2), 0.3, 0.14, 0.02, color);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  addMesh(mesh, dur, (k) => { m.opacity = (1 - k) * (0.7 + Math.random() * 0.3); }, () => { g.dispose(); m.dispose(); });
}

// ---------------------------------------------------------------- floating text
export function floater(x, y, z, text, color, size = 1, life = 900, vy = 1.6, crit = false) {
  FX.floaters.push({ x: x + rnd(0.3), y: y + rnd(0.3), z, text, color, size, t0: nowMs(), life, vy, crit });
  if (FX.floaters.length > 80) FX.floaters.shift();
}
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

// ---------------------------------------------------------------- zones
function startZone(x, y, id, r, dur, fx, el, hostile) {
  const z = { id, x, y, r, until: nowMs() + dur * 1000, fx, el, hostile, acc: 0 };
  FX.zones.push(z);
  const c = { fire: 0xff6a20, poison: 0x7ad040, tide: 0x4aa0ff, void: 0x8a50ff, rain: 0xffe6b8, pool: 0xffd070, arrow: 0xffe6b8 }[fx] || EL_COL[el] || 0xffaa66;
  const m = circleMat(c, true); m.uniforms.uP.value = 1; const mesh = new THREE.Mesh(FX.planeGeo, m); mesh.position.set(x, 0.05, y); mesh.scale.set(r, 1, r); mesh.renderOrder = 2;
  addMesh(mesh, dur, (k) => { m.uniforms.uA.value = (k > 0.85 ? (1 - k) / 0.15 : 1) * (hostile ? 0.9 : 0.6) * (0.85 + 0.15 * Math.sin(nowMs() * 0.008)); }, () => m.dispose());
}
function zoneTick(z, dt, t) {
  z.acc += dt * z.r * z.r * 2.2;
  while (z.acc > 1) {
    z.acc -= 1;
    const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * z.r, x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d;
    switch (z.fx) {
      case 'rain': case 'arrow': PA.add(x, y, 7, 0, 0, -22, 0.32, 0.12, 0.06, 0xffe6b8); if (Math.random() < 0.3) PA.add(x, y, 0.1, rnd(1), rnd(1), 1.5, 0.2, 0.12, 0.02, 0xffe6b8); break;
      case 'fire': PA.add(x, y, 0.1, rnd(0.3), rnd(0.3), 1.6 + Math.random() * 1.5, 0.6, 0.45, 0.05, Math.random() < 0.5 ? 0xff7a20 : 0xffc040); if (Math.random() < 0.2) PN.add(x, y, 0.5, 0, 0, 1, 1.1, 0.5, 1.3, 0x302018); break;
      case 'poison': PA.add(x, y, 0.1, rnd(0.2), rnd(0.2), 0.8, 0.9, 0.4, 0.1, 0x8be050); break;
      case 'tide': PA.add(x, y, 0.1, rnd(0.3), rnd(0.3), 1.2, 0.8, 0.35, 0.08, 0x6ab8ff); break;
      case 'void': PA.add(x, y, 0.1, -Math.sin(a) * 0.8, Math.cos(a) * 0.8, 1.4, 1.0, 0.45, 0.08, 0x9060ff); break;
      case 'pool': PA.add(x, y, 0.1, rnd(0.1), rnd(0.1), 1.0, 1.2, 0.25, 0.04, 0xffe090); break;
      default: PA.add(x, y, 0.1, 0, 0, 1, 0.6, 0.3, 0.05, EL_COL[z.el] || 0xffaa66);
    }
  }
}

// ---------------------------------------------------------------- brazier objects (boss arena)
function setupBraziers() {
  FX.braz = [];
  const map = getMap();
  const mats = propMaterials();
  for (let i = 0; i < map.braziers.length; i++) {
    const b = map.braziers[i];
    let g; try { g = getPropGeometry('brazier_big', 0); } catch { g = null; }
    const grp = new THREE.Group(); grp.position.set(b.x, 0, b.y);
    let flame = null;
    if (g) { const lit = new THREE.Mesh(g.lit, mats.lit); lit.castShadow = !G.lowfx; grp.add(lit); if (g.glow) { flame = new THREE.Mesh(g.glow, mats.glow); grp.add(flame); } }
    const light = new THREE.PointLight(0xff9a40, 0, 22, 1.4); light.position.set(0, 3.2, 0); grp.add(light);
    // kindle ring
    const ringM = circleMat(0xffc060, true); ringM.uniforms.uP.value = 0;
    const ring = new THREE.Mesh(FX.planeGeo, ringM); ring.scale.set(3.2, 1, 3.2); ring.position.y = 0.05; ring.visible = false; ring.renderOrder = 3; grp.add(ring);
    const safe = new THREE.Mesh(FX.planeGeo, circleMat(0xffd080, true)); safe.material.uniforms.uP.value = 1; safe.material.uniforms.uA.value = 0.5; safe.scale.set(7.5, 1, 7.5); safe.position.y = 0.04; grp.add(safe);
    scene().add(grp);
    FX.braz.push({ x: b.x, y: b.y, grp, flame, light, lit: true, litK: 1, ring, ringM, safe, prog: 0, progT: 0 });
  }
}
function setBrazierState(arr, flash) {
  arr.forEach((v, i) => { const b = FX.braz[i]; if (!b) return; const was = b.lit; b.lit = !!v; if (was && !b.lit && flash !== undefined) { burst(b.x, b.y, 3, 0x8a60ff, 24, 1); } });
}
function updateBraziers(dt, t) {
  for (const b of FX.braz) {
    b.litK += ((b.lit ? 1 : 0) - b.litK) * Math.min(1, dt * 4);
    if (b.flame) { b.flame.visible = b.litK > 0.3; b.flame.scale.setScalar(0.6 + b.litK * 0.5 + Math.sin(t * 0.012 + b.x) * 0.04); }
    b.light.intensity = b.litK * (36 + Math.sin(t * 0.015 + b.y) * 5);
    b.safe.visible = b.litK > 0.5 && G.boss.phase >= 2; b.safe.material.uniforms.uA.value = 0.35 * b.litK;
    if (b.lit && Math.random() < dt * 40) PA.add(b.x + rnd(0.5), b.y + rnd(0.5), 2.2, rnd(0.3), rnd(0.3), 2 + Math.random() * 2, 0.8, 0.5, 0.05, Math.random() < 0.5 ? 0xff8a30 : 0xffc860);
    if (!b.lit && Math.random() < dt * 8) PN.add(b.x + rnd(0.4), b.y + rnd(0.4), 2.0, 0, 0, 0.9, 1.4, 0.4, 1.2, 0x241a34);
    b.ring.visible = !b.lit && b.prog > 0.02 && t - b.progT < 600; if (b.ring.visible) b.ringM.uniforms.uP.value = b.prog;
  }
}

// ---------------------------------------------------------------- audio helper
const snd = (name, x, y, o) => { try { Sound.sfx(name, { x, y, ...o }); } catch {} };

// ---------------------------------------------------------------- event queue + handlers
const IMMEDIATE_SRC = { h: 6, ph: 2, c: 2 };
export function processEvents(rt) {
  const q = G.evq; if (!q || !q.length) return;
  let n = 0;
  for (; n < q.length; n++) {
    const it = q[n];
    if (it.at > rt && !it.imm) break;
    try { handle(it.ev); } catch (e) { console.error('event', it.ev[0], e); }
  }
  if (n) q.splice(0, n);
}
export function queueEventsImmediate() { // mark events that concern me so they play without the interpolation delay
  for (const it of G.evq) {
    if (it.imm !== undefined) continue;
    const e = it.ev, t = e[0];
    it.imm = (t === 'h' && e[6] === G.id) || (t === 'ph' && e[3] === G.id) || (t === 'pd' && e[3] === G.id) || t === 'lvl' && e[3] === G.id || (t === 'hl' && e[3] === G.id) || (t === 'c' && e[3] === G.id) || t === 'cd' || t === 'xp' || t === 'cf' || t === 'tp' || t === 'wpu' || t === 'buff' || t === 'dark' || t === 'stun' || t === 'cdr' || t === 'pot' && e[3] === G.id || t === 'blk' && e[3] === G.id || t === 'dg' && e[3] === G.id;
  }
}
function entPos(id) { const e = entById(id); return e ? (id === G.id ? [e.rx, e.ry] : [e.rx ?? e.x, e.ry ?? e.y]) : null; }
const ELN = (i) => EL_IDX[i] || 'phys';

function handle(ev) {
  const [t, x, y, a, b, c, d, e2] = ev;
  switch (t) {
    case 'cd': { const [, id, dur] = ev; G.cd[id] = nowMs() + dur * 1000; G.cdTotal[id] = dur * 1000; break; }
    case 'cf': { const [, id, why] = ev; if (why === 'res') { emit('toast', 'Not enough resource for that skill'); snd('ui_error'); } else if (why === 'target') { emit('toast', 'No target'); } else if (why === 'town') { emit('toast', 'The lamps of Candlewick keep the peace — step outside to fight'); } delete G.cd[id]; break; }
    case 'xp': { G.lastXp = x; if (E.my) floater(E.my.rx, E.my.ry, 2.7, `+${x} XP`, '#e8d070', 0.8, 1000, 1.0); break; }
    case 'tp': G.target = null; { const m = window.__IN; if (m) { m.attackId = 0; m.path = null; m.interact = null; } } Pred.x = Pred.px = x; Pred.y = Pred.py = y; Pred.pending.length = 0; Pred.hist.clear(); Pred.corrX = Pred.corrY = 0; if (E.my) { E.my.rx = x; E.my.ry = y; } break;
    case 'wpu': emit('toast', 'Waypoint discovered'); snd('waypoint'); break;
    case 'buff': { emit('buffed', ev[1], ev[2]); break; }
    case 'stun': emit('toast', 'Stunned!'); break;
    case 'dark': FX.darkT = nowMs(); break;
    case 'cdr': G.cd = {}; break;
    case 'c': {
      const [, cx, cy, pid, sid, anim, tx, ty, dur, f] = ev;
      const sk = SKILLS[sid];
      if (pid !== G.id) { const en = entById(pid); if (en) { playAnim(pid, anim, dur); en.f = f; } }
      if (pid !== G.id && sk) snd(sk.sfx, cx, cy);
      if (sk && pid !== G.id) castFx(sk, cx, cy, tx, ty, el2(sk));
      break;
    }
    case 'sw': slash(x, y, a, b, c, d, e2); break;
    case 'pj': spawnProjectile(x, y, a, b, c, d, e2, ev[8], ev[9]); if (ev[9]) snd('monster_arrow', x, y); break;
    case 'pe': endProjectile(a, x, y, b); break;
    case 'h': {
      const mid = a, dmg = b, crit = c, el = ELN(d), src = ev[6], dot = ev[7];
      const mon = G.ents.get(mid);
      const px = mon ? mon.rx ?? mon.x : x, py = mon ? mon.ry ?? mon.y : y;
      const hh = (mon?.model?.height || 1.6);
      const mine = src === G.id;
      if (dmg > 0) {
        floater(px, py, hh + 0.2, String(dmg), hex(EL_COL[el] || 0xffffff), crit ? 1.55 : (mine ? 1.05 : 0.85), crit ? 1100 : 800, crit ? 2.2 : 1.6, !!crit);
        if (!dot) {
          sparks(px, py, hh * 0.55, crit ? 0xfff0a0 : EL_COL[el], crit ? 14 : 6, crit ? 6 : 4, 0.35, crit ? 0.3 : 0.2);
          if (mon && mon.model) { mon.flash = 1; mon.punch = 0.12; }
          if (mine || (mon && Math.hypot(px - G.me.x, py - G.me.y) < 14)) snd(crit ? 'hit_crit' : (el === 'phys' ? (src === G.id && G.ch.cls === 'stalker' ? 'arrow_hit' : 'hit_flesh') : (el === 'fire' ? 'fire_hit' : el === 'cold' ? 'ice_shatter' : el === 'light' ? 'lightning_zap' : 'poison_hit')), px, py, { vol: mine ? 1 : 0.55 });
          if (crit && mine) shake(0.18);
          if (mon?.d && MONSTERS[mon.d]) { const fam = MONSTERS[mon.d].family; if (Math.random() < 0.5) snd(`hurt_${fam}`, px, py, { vol: 0.6 }); }
          if (mon) puff(px, py, hh * 0.5, famColor(mon.d), 2, 1.5, 0.5, 0.5);
        }
      } else if (c === 0 && dot === 0) { floater(px, py, hh + 0.2, 'Immune', '#9aa', 0.8, 700); }
      if (src === G.id) G.lastHitAt = nowMs();
      break;
    }
    case 'ph': {
      const pid = a, dmg = b, el = ELN(c);
      const pe = entById(pid); const px = pe ? (pe.rx ?? pe.x) : x, py = pe ? (pe.ry ?? pe.y) : y;
      floater(px, py, 2.0, String(dmg), pid === G.id ? '#ff5a4a' : '#ffb0a0', pid === G.id ? 1.2 : 0.8, 900, 1.5);
      if (pe) { pe.flash = 1; if (pe.anim === 'idle' || pe.anim === 'run') playAnim(pid, 'hit', 0.25); }
      sparks(px, py, 1.0, EL_COL[el] || 0xff5030, 6, 3.5, 0.35, 0.2);
      if (pid === G.id) { FX.flashT = nowMs(); R.gradePass.uniforms.uFlash.value = Math.min(0.5, 0.1 + dmg / Math.max(30, G.me.maxHp) * 1.2); shake(Math.min(0.5, 0.1 + dmg / G.me.maxHp * 1.5)); snd('player_hurt', px, py, { vol: 0.9 }); }
      else snd('player_hurt', px, py, { vol: 0.45 });
      break;
    }
    case 'hl': { const pe = entById(a); if (pe) { floater(pe.rx ?? pe.x, pe.ry ?? pe.y, 2.0, '+' + b, '#7be07a', 0.9, 900); sparks(pe.rx ?? pe.x, pe.ry ?? pe.y, 1.0, 0x7be07a, 5, 2, 0.5, 0.2); } break; }
    case 'dg': { const pe = entById(a); if (pe) floater(pe.rx ?? pe.x, pe.ry ?? pe.y, 2.1, 'Dodge', '#cfe', 0.9, 800); break; }
    case 'blk': { const pe = entById(a); if (pe) floater(pe.rx ?? pe.x, pe.ry ?? pe.y, 2.1, 'Block', '#cde', 0.9, 800); snd('block', x, y); break; }
    case 'd': { // monster death
      const mon = G.ents.get(a); const fam = b;
      const px = mon ? mon.rx ?? mon.x : x, py = mon ? mon.ry ?? mon.y : y;
      deathFx(px, py, fam, mon);
      snd(`death_${fam}`, px, py);
      if (mon) mon.stT = nowMs();
      break;
    }
    case 'bm': { const r = a, fx = b, big = c, el = d; burstFx(x, y, r, fx, big, el); break; }
    case 'tel': telegraphCircle(x, y, a, b, EL_COL[c] || 0xff4030); if (d !== 'void' && d !== 'unlight') snd('telegraph_warn', x, y, { vol: 0.4 }); else snd('telegraph_warn', x, y, { vol: 0.7 }); break;
    case 'ma': monsterAct(ev); break;
    case 'ms': { const mon = G.ents.get(a); if (mon) { mon.stT = nowMs(); } snd(b === 'melee' || b === 'cone' ? 'monster_swing' : b === 'shoot' ? 'monster_arrow' : b === 'summon' ? 'summon' : 'monster_swing', x, y, { vol: 0.8 }); if (b === 'cone') shake(0.12); break; }
    case 'nv': { ringBurst(x, y, a, EL_COL[b] || 0xffffff, 0.5, 0.2); burst(x, y, a, EL_COL[b] || 0xffffff, 40, 1.2); const sk = SKILLS[ev[6]]; if (sk) snd(sk.hitsfx || 'frost_nova', x, y); shake(0.15); break; }
    case 'ds': { const [, sx, sy, pid, ex, ey, dur, sid] = ev; dashFx(sx, sy, ex, ey, dur, sid, pid); break; }
    case 'bl': { const [, sx, sy, pid, ex, ey] = ev; flashSphere(sx, sy, 1, 1.4, 0xff8a40, 0.3); burst(sx, sy, 2, 0xff8a40, 20); flashSphere(ex, ey, 1, 1.4, 0xff8a40, 0.3); burst(ex, ey, 2, 0xffb060, 20); snd('blink', sx, sy); break; }
    case 'cl': { try { lightning(JSON.parse(a), 0xcfe8ff); } catch {} snd('chain_lightning', x, y); break; }
    case 'zn': startZone(x, y, a, b, c, d, e2, ev[8]); break;
    case 'trp': { trapFx(x, y, a, b); snd('trap_set', x, y); break; }
    case 'trt': { burst(x, y, b, 0xffe6b8, 24); ringBurst(x, y, b, 0xffe6b8, 0.4, 0.2); removeTrap(a); snd('trap_trigger', x, y); shake(0.1); break; }
    case 'tre': removeTrap(a); break;
    case 'bf': { buffFx(x, y, a, b, c); break; }
    case 'ch0': { const sid = b; whirlFx(a, c, d, e2); break; }
    case 'st': { FX.stuns.set(a, nowMs() + b * 1000); snd('debuff', x, y, { vol: 0.5 }); break; }
    case 'mk': { FX.marks.set(a, nowMs() + b * 1000); snd('debuff', x, y, { vol: 0.5 }); break; }
    case 'lvl': { levelFx(x, y, a, b); break; }
    case 'pd': { const pe = entById(a); playAnim(a, 'die', 1.2); snd('player_death', x, y); if (a === G.id) { emit('died'); shake(0.4); } break; }
    case 'rev': { const pe = entById(a); if (pe) { pe.dead = false; pe.anim = 'idle'; } pillar(x, y, 0xffe090, 1.0); snd('revive', x, y); break; }
    case 'rvs': { pillar(x, y, 0xffe090, 0.5); break; }
    case 'port': { pillar(x, y, 0x9ad0ff, 0.7); burst(x, y, 2, 0x9ad0ff, 24); snd('portal_use', x, y); break; }
    case 'rcl': { pillar(x, y, 0x9ad0ff, 3.5); snd('portal_open', x, y); break; }
    case 'pot': { const pe = entById(a); if (pe) { sparks(pe.rx ?? pe.x, pe.ry ?? pe.y, 1.2, b ? 0x6aa0ff : 0xff5a5a, 12, 2.5, 0.6, 0.25); } snd('potion', x, y); break; }
    case 'sm': { burst(x, y, 1.5, 0xbfe8ff, 12); snd('summon', x, y, { vol: 0.6 }); break; }
    case 'mb': { const [, sx, sy, mid, ex, ey] = ev; burst(sx, sy, 1.5, 0xaa88ff, 14); const mon = G.ents.get(mid); burst(ex, ey, 1.5, 0xaa88ff, 14); snd('blink', sx, sy, { vol: 0.6 }); break; }
    case 'mc': { const m1 = G.ents.get(a), p = entById(b); if (m1 && p) { lightning([[[m1.rx, m1.ry], [p.rx ?? p.x, p.ry ?? p.y]]], 0x88b8ff, 0.08, 0.35); } snd('boss_cast', x, y, { vol: 0.5 }); break; }
    case 'mhl': { const o = G.ents.get(a), m1 = G.ents.get(b); if (o && m1) lightning([[[m1.rx, m1.ry], [o.rx, o.ry]]], 0x9bff8a, 0.07, 0.4); floater(x, y, 2, '+' + c, '#9bff8a', 0.7); snd('heal', x, y, { vol: 0.5 }); break; }
    case 'howl': { ringBurst(x, y, 8, 0xffc860, 0.8, 0.3); snd('howl', x, y); shake(0.1); break; }
    case 'shd': { ringBurst(x, y, 2.2, 0x6fb7ff, 0.5, 1.0); snd('shield_up', x, y, { vol: 0.6 }); break; }
    case 'ph2': { burst(x, y, 1.5, 0xaa90ff, 14); break; }
    case 'ldr': { ringBurst(x, y, 6, 0xffe080, 0.7, 0.3); snd('boss_phase', x, y, { vol: 0.5 }); emit('toast', 'The pack leader falls — the rest falter!'); break; }
    case 'em': { playAnim(a, b, 4); break; }
    case 'ring': ringBurst(x, y, a, 0xff9a60, 0.6, 0.15); break;
    case 'decoy': burst(x, y, 1.5, 0xff8a40, 14); break;
    case 'trd': snd('trade_done', x, y); break;
    case 'reso': { const mon = G.ents.get(a); const px = mon ? mon.rx : x, py = mon ? mon.ry : y; floater(px, py, (mon?.model?.height || 1.6) + 0.9, `Resonance +${Math.min(30, 10 * (b - 1))}%`, '#7fe8ff', 0.95, 1300, 1.0); ringBurst(px, py, 2.4, 0x7fe8ff, 0.5, 0.3, 0.8); break; }
    case 'cho': { burst(x, y, 2, 0xffe08a, 40, 1.2); ringBurst(x, y, 4, 0xffe08a, 0.6, 0.2); snd('drop_rare', x, y); break; }
    case 'shr': pillar(x, y, 0xffe090, 1.2); snd('revive', x, y, { vol: 0.5 }); break;
    case 'im': pillar(x, y, 0xffa040, 1.5); snd('buff', x, y); break;
    // boss
    case 'bz': { try { const arr = JSON.parse(a); G.boss.br = arr; setBrazierState(arr, b); } catch {} if (b === 1) snd('brazier_light', x, y); else snd('brazier_snuff', x, y); break; }
    case 'bzp': { const br = FX.braz[a]; if (br) { br.prog = b; br.progT = nowMs(); } break; }
    case 'bzl': { const br = FX.braz[a]; if (br) { burst(br.x, br.y, 3, 0xffc060, 36, 1.4); ringBurst(br.x, br.y, 7.5, 0xffc060, 0.7, 0.2); br.prog = 0; } snd('brazier_light', x, y); shake(0.2); break; }
    case 'bzs': { const br = FX.braz[a]; if (br) { burst(br.x, br.y, 3, 0x8a60ff, 36, 1.4); ringBurst(br.x, br.y, 6, 0x8a60ff, 0.7, 0.2); } snd('brazier_snuff', x, y); shake(0.25); break; }
    case 'bossph': { G.boss.phase = a; snd('boss_phase', x, y); shake(0.7); ringBurst(x, y, 24, 0xa070ff, 1.2, 0.2); R.gradePass.uniforms.uFlash.value = 0.4; R.gradePass.uniforms.uFlashCol.value.set(0.5, 0.3, 1); emit('banner', a === 2 ? 'THE LAST LIGHT GOES OUT' : 'THE HOLLOW KING', '#b48aff'); emit('bossphase', a); break; }
    case 'bossintro': { snd('boss_roar', x, y); shake(0.5); emit('banner', 'ORVANE, THE UNLIT KING', '#ff8a4a'); break; }
    case 'bossdead': { snd('boss_death', x, y); shake(0.8); for (let i = 0; i < 4; i++) setTimeout(() => { burst(x + rnd(3), y + rnd(3), 4, 0xffd080, 50, 1.6); ringBurst(x, y, 10 + i * 5, 0xffd080, 1.0, 0.2); }, i * 250); setTimeout(() => snd('victory', x, y), 800); emit('banner', 'ORVANE HAS FALLEN', '#ffd080'); break; }
    case 'bossmsg': { if (a === 'spiral') snd('boss_cast', x, y); break; }
    case 'unl': { try { const arr = JSON.parse(a); void arr; } catch {} snd('boss_enrage', x, y); emit('toast', 'Stand in a lit brazier!'); break; }
  }
}
const el2 = (sk) => sk.el || 'phys';
function famColor(kind) { const f = MONSTERS[kind]?.family; return { beast: 0x6a5040, undead: 0x6a7a6a, construct: 0x706a66, spirit: 0x8ab8c8, insect: 0x6a8a4a, demon: 0x8a3020, slime: 0x4a8a4a, plant: 0x6a9a4a }[f] || 0x808080; }

function castFx(sk, x, y, tx, ty, el) {
  const c = EL_COL[el] || 0xffffff;
  if (sk.kind === 'proj' || sk.kind === 'chain' || sk.kind === 'ground' || sk.kind === 'zone') { sparks(x, y, 1.3, c, 5, 2.5, 0.3, 0.2); }
  if (sk.kind === 'proj' && el !== 'phys') { ringBurst(x, y, 1.2, c, 0.3, 0.1); }
}
function slash(x, y, pid, f, arcDeg, reach, sid) {
  const arc = arcDeg * Math.PI / 180;
  const g = new THREE.RingGeometry(reach * 0.55, reach, 28, 1, -arc / 2, arc); g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({ color: 0xc89860, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m); mesh.position.set(x, 0.95, y); mesh.rotation.y = -f; mesh.renderOrder = 4;
  addMesh(mesh, 0.22, (k) => { m.opacity = (1 - k) * 0.5; mesh.rotation.y = -f - (k - 0.5) * 0.5; const s = 0.88 + k * 0.2; mesh.scale.set(s, 1, s); }, () => { g.dispose(); m.dispose(); });
  const pe = entPos(pid); const px = pe ? pe[0] : x, py = pe ? pe[1] : y;
  for (let i = 0; i < 8; i++) { const a = f + (Math.random() - 0.5) * arc; PA.add(px + Math.cos(a) * reach * 0.8, py + Math.sin(a) * reach * 0.8, 1.0, Math.cos(a) * 2, Math.sin(a) * 2, rnd(1), 0.25, 0.18, 0.02, 0xfff0d0); }
  snd(sid === 'bash' ? 'shield_bash' : 'swing_light', x, y, { vol: pid === G.id ? 1 : 0.7 });
}
function deathFx(x, y, fam, mon) {
  const c = famColor(mon?.d);
  puff(x, y, 0.5, c, 10, 2.4, 0.9, 1.0);
  sparks(x, y, 0.8, fam === 'spirit' ? 0xbfe8ff : fam === 'demon' ? 0xff7a2a : 0xd8c8a8, 14, 4, 0.5, 0.22);
  if (fam === 'spirit') for (let i = 0; i < 10; i++) PA.add(x + rnd(0.4), y + rnd(0.4), 0.5, rnd(0.3), rnd(0.3), 1.2 + Math.random(), 1.2, 0.35, 0.05, 0xbfe8ff);
  if (fam === 'slime' || fam === 'plant') puff(x, y, 0.3, 0x58a048, 8, 3, 0.8, 0.9);
  if (mon?.ld || mon?.el) { ringBurst(x, y, 5, 0xffe080, 0.6, 0.2); shake(0.18); }
  else shake(0.05);
}
function burstFx(x, y, r, fx, big, el) {
  const c = EL_COL[el] || ({ meteor: 0xff7a2a, fire: 0xff7a2a, slam: 0xffe6b8, spore: 0x9be05a, void: 0xa070ff, unlight: 0xa070ff, shock: 0xfff27a, blink: 0xff8a40, slag: 0xff7a2a, tide: 0x6ab8ff, unlit: 0xa070ff }[fx] || 0xffaa66);
  ringBurst(x, y, r, c, 0.5, 0.15);
  burst(x, y, r, c, Math.min(80, 20 + r * 8), big ? 1.3 : 0.8);
  if (big) { flashSphere(x, y, 0.8, r * 0.55, c, 0.3); shake(Math.min(0.6, 0.12 + r * 0.04)); }
  if (fx === 'spore' || fx === 'void') puff(x, y, 0.5, c, 10, 3, 0.9, 1.1);
  const name = fx === 'meteor' ? 'meteor_impact' : fx === 'slam' ? 'slam_ring' : fx === 'spore' ? 'explosion_small' : fx === 'fire' || fx === 'slag' ? 'fire_explode' : fx === 'tide' ? 'tidal_burst' : fx === 'unlight' || fx === 'void' ? 'boss_slam' : fx === 'shock' ? 'lightning_zap' : 'explosion_small';
  snd(name, x, y);
}
function monsterAct(ev) {
  const [, x, y, mid, type, id, windup, tx, ty, shapeJ] = ev;
  const mon = G.ents.get(mid);
  if (mon) { mon.actDur = windup; mon.stT = nowMs(); mon.actAt = nowMs(); }
  let shape = null; try { shape = JSON.parse(shapeJ); } catch {}
  const f = mon ? mon.f : 0; const mx = mon ? mon.rx ?? x : x, my = mon ? mon.ry ?? y : y;
  const col = 0xff3a2a;
  if (type === 'cone' || type === 'melee') { if (shape && (type === 'cone' || (mon && (mon.ld || mon.el || MONSTERS[mon.d]?.rad > 0.8)))) telegraphCone(mx, my, f, shape[0], shape[1] + (mon?.model?.radius || 0.5), windup, col); }
  else if (type === 'nova') { telegraphCircle(mx, my, shape ? shape[0] : 5, windup, col); }
  else if (type === 'lob' || type === 'explode') { telegraphCircle(type === 'explode' ? mx : tx, type === 'explode' ? my : ty, shape ? shape[0] : 3, windup, col); }
  else if (type === 'charge') { const ang = Math.atan2(ty - my, tx - mx); telegraphLine(mx, my, ang, shape ? shape[1] : 10, shape ? shape[0] : 1.5, windup, col); if (mon) mon.f = ang; }
  if (type === 'charge') snd('charge_rumble', mx, my, { vol: 0.7 });
  if (type === 'phase' || id === 'roar') { if (id === 'roar') { snd('boss_roar', mx, my); } }
  if (type === 'buff') snd('howl', mx, my);
  if (type === 'summon' || type === 'heal' || type === 'shield' || type === 'curse') { sparks(mx, my, 1.5, 0xbfe8ff, 6, 2, 0.5, 0.2); }
  if (mon && (mon.ld || mon.el || MONSTERS[mon.d]?.boss)) snd('telegraph_warn', mx, my, { vol: 0.35 });
}
function dashFx(sx, sy, ex, ey, dur, sid, pid) {
  const n = 14;
  for (let i = 0; i < n; i++) setTimeout(() => { const k = i / n; PA.add(sx + (ex - sx) * k, sy + (ey - sy) * k, 0.8, rnd(0.5), rnd(0.5), 0.5, 0.4, 0.45, 0.05, sid === 'leap' ? 0xffd080 : 0xcfe0b0); PN.add(sx + (ex - sx) * k, sy + (ey - sy) * k, 0.2, 0, 0, 0.3, 0.6, 0.4, 0.9, 0x6a6050); }, i * dur * 1000 / n);
  snd(sid === 'leap' ? 'dash' : 'dash', sx, sy);
  if (sid === 'leap') setTimeout(() => { snd('leap_land', ex, ey); shake(0.3); }, dur * 1000);
}
const traps = new Map();
function trapFx(x, y, id, r) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 6, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe6b8, toneMapped: false })); g.add(m);
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); const a = i / 6 * 6.28; s.position.set(Math.cos(a) * 0.4, 0.15, Math.sin(a) * 0.4); g.add(s); }
  g.position.set(x, 0.1, y); scene().add(g); traps.set(id, g);
}
function removeTrap(id) { const g = traps.get(id); if (g) { scene().remove(g); traps.delete(id); } }
function buffFx(x, y, pid, id, r) {
  const c = { aegis: 0xffd060, rally: 0xff6a4a, ward: 0xa0ffb0 }[id] || 0xffffff;
  const pe = entPos(pid); const px = pe ? pe[0] : x, py = pe ? pe[1] : y;
  ringBurst(px, py, Math.min(r, 8), c, 0.7, 0.15); pillar(px, py, c, 0.8);
  for (let i = 0; i < 24; i++) { const a = Math.random() * 6.28, d = Math.random() * Math.min(r, 6); PA.add(px + Math.cos(a) * d, py + Math.sin(a) * d, 0.1, 0, 0, 2 + Math.random() * 2, 1.0, 0.35, 0.05, c); }
  snd(id === 'rally' ? 'warcry' : id === 'ward' ? 'heal' : 'barrier_up', px, py);
}
function pillar(x, y, color, dur = 1) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 12, 16, 1, true).translate(0, 6, 0), m); mesh.position.set(x, 0, y);
  addMesh(mesh, Math.max(0.6, dur), (k) => { m.opacity = (1 - k) * (1 - k) * 0.45; mesh.scale.set(1 - k * 0.6, 1, 1 - k * 0.6); }, () => { mesh.geometry.dispose(); m.dispose(); });
  for (let i = 0; i < 18; i++) PA.add(x + rnd(0.8), y + rnd(0.8), 0.1, 0, 0, 2 + Math.random() * 4, 1.0, 0.3, 0.04, color);
}
function levelFx(x, y, pid, lv) {
  const pe = entPos(pid); const px = pe ? pe[0] : x, py = pe ? pe[1] : y;
  pillar(px, py, 0xffe070, 1.6); ringBurst(px, py, 7, 0xffe070, 0.9, 0.15); burst(px, py, 3, 0xffe070, 50, 1.4);
  snd('levelup', px, py);
  if (pid === G.id) { emit('banner', `LEVEL ${lv}`, '#ffe070'); shake(0.2); }
  else floater(px, py, 2.6, `Level ${lv}!`, '#ffe070', 1.1, 1600, 1.2);
}
function whirlFx(pid, dur, radius) {
  const t0 = nowMs();
  const tick = () => {
    const e = entPos(pid); if (!e || nowMs() - t0 > dur * 1000) return;
    for (let i = 0; i < 4; i++) { const a = (nowMs() * 0.02 + i * 1.57); PA.add(e[0] + Math.cos(a) * radius * 0.9, e[1] + Math.sin(a) * radius * 0.9, 0.9, -Math.sin(a) * 6, Math.cos(a) * 6, 0, 0.3, 0.3, 0.03, 0xfff0d0); }
    if (Math.random() < 0.15) snd('swing_heavy', e[0], e[1], { vol: pid === G.id ? 0.6 : 0.3 });
    requestAnimationFrame(tick);
  };
  tick();
}
// per-frame local effects driven by entity state (stun stars, marks)
export function updateAmbient(dt, cx, cy, zone) {
  // zone-flavoured drifting motes around the camera: fireflies, mist, embers, dust
  const n = G.lowfx ? 0.35 : 1;
  const emitN = (rate, fn) => { FX._amb = (FX._amb || 0) + dt * rate * n; while (FX._amb >= 1) { FX._amb -= 1; fn(); } };
  const rx = () => cx + (Math.random() - 0.5) * 44, ry = () => cy + (Math.random() - 0.5) * 30;
  if (zone === 2) emitN(10, () => { const x = rx(), y = ry(); PA.add(x, y, 0.6 + Math.random() * 2.2, rnd(0.35), rnd(0.35), rnd(0.25), 3 + Math.random() * 3, 0.17, 0.12, Math.random() < 0.7 ? 0xd8ff7a : 0x9ad0ff); });
  else if (zone === 3) emitN(7, () => { const x = rx(), y = ry(); PN.add(x, y, 0.2 + Math.random() * 0.6, rnd(0.4), rnd(0.4), 0.05, 5, 3.2, 4.5, 0x6a8a8a); if (Math.random() < 0.5) PA.add(x, y, 0.5 + Math.random() * 1.4, rnd(0.3), rnd(0.3), 0.2, 3.5, 0.2, 0.1, 0x7affc8); });
  else if (zone === 4) emitN(14, () => { const x = rx(), y = ry(); PA.add(x, y, 0.1, rnd(0.5), rnd(0.5), 0.8 + Math.random() * 1.6, 3 + Math.random() * 2, 0.15, 0.04, Math.random() < 0.6 ? 0xff7a2a : 0xffc060); });
  else if (zone === 5) emitN(11, () => { const x = rx(), y = ry(); PA.add(x, y, 0.2, rnd(0.6), rnd(0.6), 0.6 + Math.random(), 4, 0.17, 0.04, Math.random() < 0.5 ? 0xa070ff : 0x7a5ad0); });
  else if (zone === 1) emitN(5, () => { const x = rx(), y = ry(); PA.add(x, y, 1 + Math.random() * 4, rnd(0.2), rnd(0.2), -0.1, 5, 0.1, 0.06, 0xffe0a0); });
}
export function updateEntityFx(dt) {
  const t = nowMs();
  for (const [id, until] of FX.stuns) { if (t > until) { FX.stuns.delete(id); continue; } const e = entById(id); if (e && Math.random() < dt * 14) { const a = t * 0.01; PA.add((e.rx ?? e.x) + Math.cos(a) * 0.5, (e.ry ?? e.y) + Math.sin(a) * 0.5, (e.model?.height || 1.6) + 0.2, 0, 0, 0, 0.3, 0.2, 0.05, 0xfff27a); } }
  for (const [id, until] of FX.marks) if (t > until) FX.marks.delete(id);
  // monster per-frame punch scale
  for (const e of G.ents.values()) { if (e.punch > 0 && e.model) { e.punch -= dt; const k = 1 + Math.max(0, e.punch) * 0.9 * (e.sc || 1); e.model.root.scale.setScalar(k * 1); } else if (e.model && e.punch !== undefined && e.punch <= 0) { e.punch = undefined; e.model.root.scale.setScalar(1); e.model.setScale?.(e.sc || 1); } }
}
export function resetFx() { for (const f of FX.mine) scene().remove(f.obj); FX.mine.length = 0; FX.zones.length = 0; for (const [id] of FX.projs) endProjectile(id, 0, 0, 0); FX.floaters.length = 0; for (const id of [...traps.keys()]) removeTrap(id); }
