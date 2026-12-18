import * as THREE from 'three';
import { TAU, clamp, lerp } from './utils.js';

const V3 = THREE.Vector3;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function canvasTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let _tex = null;
function getTextures() {
  if (_tex) return _tex;
  // soft round glow
  let c = makeCanvas(64, 64); let g = c.getContext('2d');
  let gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.7, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const glow = canvasTex(c);

  // stylised flame sprite
  c = makeCanvas(128, 160); g = c.getContext('2d');
  g.clearRect(0, 0, 128, 160);
  function flame(x, y, w, h, colIn, colMid, colOut, alpha) {
    g.save();
    g.globalAlpha = alpha;
    const grad = g.createLinearGradient(x, y + h * 0.5, x, y - h * 0.5);
    grad.addColorStop(0, colOut); grad.addColorStop(0.35, colMid); grad.addColorStop(0.75, colIn); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x, y - h * 0.5);
    g.bezierCurveTo(x + w * 0.55, y - h * 0.18, x + w * 0.62, y + h * 0.25, x, y + h * 0.5);
    g.bezierCurveTo(x - w * 0.66, y + h * 0.25, x - w * 0.56, y - h * 0.12, x - w * 0.12, y - h * 0.22);
    g.bezierCurveTo(x - w * 0.04, y - h * 0.05, x + w * 0.08, y - h * 0.25, x, y - h * 0.5);
    g.closePath(); g.fill();
    g.restore();
  }
  flame(64, 98, 96, 126, 'rgba(255,244,180,1)', 'rgba(255,140,26,0.92)', 'rgba(255,36,24,0.4)', 0.95);
  flame(58, 108, 52, 78, 'rgba(255,255,230,1)', 'rgba(255,226,96,0.96)', 'rgba(255,120,20,0.4)', 0.95);
  const flameTex = canvasTex(c);

  // green ring shock texture
  c = makeCanvas(128, 128); g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.strokeStyle = 'white'; g.lineWidth = 7; g.shadowColor = 'white'; g.shadowBlur = 12;
  g.beginPath(); g.arc(64, 64, 48, 0, TAU); g.stroke();
  const ring = canvasTex(c);

  c = makeCanvas(32, 32); g = c.getContext('2d');
  g.fillStyle = 'white'; g.fillRect(0, 0, 32, 32);
  const square = canvasTex(c);

  _tex = { glow, flame: flameTex, ring, square };
  return _tex;
}

class ParticlePool {
  constructor(scene, max, additive) {
    this.max = max;
    this.items = [];
    this.free = [];
    for (let i = 0; i < max; i++) {
      this.items.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, s0: 0.1, s1: 0.1, r: 1, g: 1, b: 1, grav: 0, drag: 0, wind: 0, flutter: 0, phase: 0, rot: 0, fadeIn: 0.05 });
      this.free.push(max - 1 - i);
    }
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uPx: { value: 800 }, uAdd: { value: additive ? 1 : 0 }, uSquare: { value: additive ? 0 : 1 } },
      vertexShader: `
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha; uniform float uPx;
        varying vec3 vColor; varying float vAlpha;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uPx / max(0.5, -mv.z); vColor = aColor; vAlpha = aAlpha; }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha; uniform float uAdd, uSquare;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float d = length(c);
          float soft = smoothstep(0.5, 0.05, d);
          float sq = 1.0 - smoothstep(0.48, 0.5, max(abs(c.x), abs(c.y)));
          float mask = mix(soft, sq, uSquare);
          if (vAlpha <= 0.002) discard;
          vec3 col = vColor;
          if (uAdd > 0.5) { gl_FragColor = vec4(col * mask * vAlpha * 1.6, mask * vAlpha); }
          else { gl_FragColor = vec4(col * (0.82 + 0.18 * (1.0 - d)), mask * vAlpha); }
        }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 5 : 4;
    scene.add(this.points);
  }
  spawn(o) {
    if (!this.free.length) return null;
    const idx = this.free.pop();
    const p = this.items[idx];
    p.alive = true;
    p.x = o.x; p.y = o.y; p.z = o.z;
    p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.life = 0; p.maxLife = o.life || 0.6;
    p.s0 = o.s0 ?? 0.12; p.s1 = o.s1 ?? p.s0;
    p.r = o.r ?? 1; p.g = o.g ?? 1; p.b = o.b ?? 1;
    p.grav = o.grav ?? 0; p.drag = o.drag ?? 0; p.wind = o.wind ?? 0; p.flutter = o.flutter ?? 0;
    p.phase = Math.random() * TAU; p.rot = Math.random() * TAU;
    p.fadeIn = o.fadeIn ?? 0.06;
    return idx;
  }
  update(dt) {
    const pos = this.pos, col = this.col, size = this.size, alpha = this.alpha;
    for (let i = 0; i < this.max; i++) {
      const p = this.items[i];
      if (!p.alive) { alpha[i] = 0; size[i] = 0; continue; }
      p.life += dt;
      if (p.life >= p.maxLife) { p.alive = false; this.free.push(i); alpha[i] = 0; size[i] = 0; continue; }
      p.vy += p.grav * dt;
      if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; p.vz *= f; }
      p.x += (p.vx + (p.flutter ? Math.sin(p.life * 7 + p.phase) * p.flutter : 0)) * dt;
      p.z += (p.vz + (p.wind ? p.wind * dt : 0)) * dt;
      p.y += p.vy * dt;
      if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      const t = p.life / p.maxLife;
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      col[i * 3] = p.r; col[i * 3 + 1] = p.g; col[i * 3 + 2] = p.b;
      size[i] = lerp(p.s0, p.s1, t);
      let a = 1;
      if (t < p.fadeIn) a = t / p.fadeIn;
      a *= 1 - Math.pow(t, 2.2);
      alpha[i] = a;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.tex = getTextures();
    this.add = new ParticlePool(scene, 520, true);
    this.debris = new ParticlePool(scene, 280, false);
    this.rings = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: this.tex.ring, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      m.visible = false; m.renderOrder = 6;
      scene.add(m);
      this.rings.push({ m, active: false, t: 0, dur: 0.5, r0: 0.5, r1: 3, color: new THREE.Color() });
    }
    this.pxPerM = 900;
  }
  setViewport(height, fovDeg) {
    this.pxPerM = height / (2 * Math.tan((fovDeg * Math.PI / 180) / 2));
    this.add.points.material.uniforms.uPx.value = this.pxPerM;
    this.debris.points.material.uniforms.uPx.value = this.pxPerM;
  }
  ring(x, y, z, color, r0 = 0.4, r1 = 3.2, dur = 0.55) {
    const r = this.rings.find((q) => !q.active) || this.rings[0];
    r.active = true; r.t = 0; r.dur = dur; r.r0 = r0; r.r1 = r1;
    r.color.set(color);
    r.m.material.color.copy(r.color).multiplyScalar(1.8);
    r.m.position.set(x, y, z);
    r.m.visible = true;
  }
  sparks(pos, opts = {}) {
    const n = opts.count ?? 16;
    const col = opts.color || [1, 0.7, 0.25];
    const spd = opts.speed ?? 3.5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, e = (Math.random() - 0.25) * 1.4;
      const s = spd * (0.35 + Math.random() * 0.85);
      this.add.spawn({
        x: pos.x + (Math.random() - 0.5) * 0.15, y: pos.y + (Math.random() - 0.5) * 0.15, z: pos.z + (Math.random() - 0.5) * 0.15,
        vx: Math.cos(a) * s, vy: Math.abs(e) * s * 0.7 + 0.8, vz: Math.sin(a) * s,
        life: (opts.life ?? 0.55) * (0.6 + Math.random() * 0.7),
        s0: (opts.size ?? 0.11) * (0.7 + Math.random() * 0.8), s1: 0.01,
        r: col[0], g: col[1], b: col[2], grav: opts.grav ?? -7, drag: 1.2, fadeIn: 0.02,
      });
    }
  }
  fireBurst(pos, count = 36) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, s = 1.2 + Math.random() * 3.6;
      const hot = Math.random();
      this.add.spawn({
        x: pos.x + (Math.random() - 0.5) * 0.4, y: pos.y + Math.random() * 1.0, z: pos.z + (Math.random() - 0.5) * 0.4,
        vx: Math.cos(a) * s * 0.45, vy: 1.5 + Math.random() * 4.4, vz: Math.sin(a) * s * 0.45,
        life: 0.5 + Math.random() * 0.7, s0: 0.16 + Math.random() * 0.2, s1: 0.02,
        r: 1.0, g: hot > 0.45 ? 0.55 + hot * 0.35 : 0.28, b: hot > 0.7 ? 0.3 : 0.08, grav: 1.5, drag: 1.4, fadeIn: 0.03,
      });
    }
  }
  emberTrail(pos, count = 2, hot = false) {
    for (let i = 0; i < count; i++) {
      this.add.spawn({
        x: pos.x + (Math.random() - 0.5) * 0.16, y: pos.y + (Math.random() - 0.5) * 0.16, z: pos.z + (Math.random() - 0.5) * 0.16,
        vx: (Math.random() - 0.5) * 0.7, vy: 0.6 + Math.random() * 1.3, vz: (Math.random() - 0.5) * 0.7,
        life: 0.3 + Math.random() * 0.4, s0: 0.12 + Math.random() * 0.12, s1: 0.01,
        r: 1, g: hot ? 0.78 : 0.5 + Math.random() * 0.25, b: hot ? 0.3 : 0.1, grav: 0.6, drag: 1.0, fadeIn: 0.04,
      });
    }
  }
  dust(pos, count = 10, col = [1, 0.85, 0.6]) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, s = 1 + Math.random() * 2.4;
      this.add.spawn({
        x: pos.x + (Math.random() - 0.5) * 0.5, y: 0.06 + Math.random() * 0.1, z: pos.z + (Math.random() - 0.5) * 0.5,
        vx: Math.cos(a) * s, vy: 0.25 + Math.random() * 0.5, vz: Math.sin(a) * s,
        life: 0.35 + Math.random() * 0.35, s0: 0.16, s1: 0.42, r: col[0] * 0.65, g: col[1] * 0.65, b: col[2] * 0.65, grav: 0.2, drag: 2.2, fadeIn: 0.12,
      });
    }
  }
  confetti(origin, count = 120, colors = ['#ffd23f', '#ff4fa6', '#22f2e2', '#fff5d6', '#8a5cff']) {
    const cols = colors.map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      const c = cols[i % cols.length];
      const a = Math.random() * TAU, r = Math.random() * (origin.r || 5);
      this.debris.spawn({
        x: origin.x + Math.cos(a) * r, y: origin.y + Math.random() * 1.5, z: origin.z + Math.sin(a) * r * 0.6,
        vx: (Math.random() - 0.5) * 2.4, vy: -0.8 - Math.random() * 2.2, vz: (Math.random() - 0.5) * 2.2,
        life: 2.4 + Math.random() * 2.2, s0: 0.11 + Math.random() * 0.06, s1: 0.08 + Math.random() * 0.05,
        r: c.r, g: c.g, b: c.b, grav: -1.6, drag: 0.55, flutter: 1.6, fadeIn: 0.02,
      });
    }
  }
  update(dt, time) {
    this.add.update(dt);
    this.debris.update(dt);
    for (const r of this.rings) {
      if (!r.active) continue;
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) { r.active = false; r.m.visible = false; continue; }
      const rad = lerp(r.r0, r.r1, 1 - Math.pow(1 - k, 2.5));
      r.m.scale.setScalar(rad * 2);
      r.m.material.opacity = (1 - k) * 0.85;
      r.m.rotation.z = time * 0.6 + rad * 0.2;
    }
  }
}

export function createFireAura(scale = 1) {
  const tex = getTextures();
  const group = new THREE.Group();
  const sprites = [];
  const defs = [
    { x: 0, y: 0.0, s: 1.0, z: 0, col: 0xff8a22 },
    { x: -0.22, y: -0.06, s: 0.72, z: 0.06, col: 0xffb02e },
    { x: 0.2, y: -0.02, s: 0.78, z: -0.05, col: 0xff5a1e },
    { x: 0.02, y: 0.12, s: 0.62, z: 0.02, col: 0xffe27a },
    { x: -0.08, y: -0.22, s: 0.95, z: -0.02, col: 0xff3d1e },
  ];
  defs.forEach((d, i) => {
    const mat = new THREE.SpriteMaterial({ map: tex.flame, color: d.col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95, toneMapped: false });
    const sp = new THREE.Sprite(mat);
    sp.userData = { base: d, phase: i * 1.37 };
    sp.scale.setScalar(d.s * scale);
    sp.position.set(d.x * scale, d.y * scale, d.z * scale);
    sp.renderOrder = 7;
    group.add(sp);
    sprites.push(sp);
  });
  return {
    group, sprites, scale,
    update(t) {
      for (const sp of sprites) {
        const d = sp.userData.base, ph = sp.userData.phase;
        const fl = 0.82 + 0.26 * Math.sin(t * 14 + ph) + 0.12 * Math.sin(t * 23 + ph * 2);
        sp.scale.set(d.s * scale * (0.9 + 0.12 * Math.sin(t * 17 + ph)), d.s * scale * 1.38 * fl, 1);
        sp.position.x = d.x * scale + Math.sin(t * 9 + ph) * 0.045 * scale;
        sp.position.y = d.y * scale + Math.sin(t * 11 + ph * 1.7) * 0.05 * scale;
        sp.material.opacity = 0.72 + 0.24 * Math.sin(t * 18 + ph);
        sp.material.rotation = Math.sin(t * 4 + ph) * 0.2;
      }
    },
  };
}

export function createIndicator(colorHex, label = '') {
  const group = new THREE.Group();
  const col = new THREE.Color(colorHex);
  const mat = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.7), transparent: true, opacity: 0.95, toneMapped: false, fog: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 8, 36), mat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.045;
  group.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.016, 6, 36, Math.PI * 1.35), mat);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 0.06;
  group.add(ring2);
  // chevron above the head
  const arrowMat = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.8), toneMapped: false, fog: false });
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.26, 4), arrowMat);
  arrow.rotation.x = Math.PI;
  arrow.position.y = 2.42;
  group.add(arrow);
  group.visible = false;
  group.renderOrder = 8;
  return { group, ring, ring2, arrow, mat, arrowMat };
}
