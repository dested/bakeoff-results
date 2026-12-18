// Effects: pooled particles, projectiles, ground telegraphs/shapes, bursts, pillars, ambience.
// Ground shapes are thin rings with a very faint fill (kept below the bloom threshold); only the
// landing flash and particles are allowed to bloom.
import * as THREE from 'three';
import { HF, MONSTERS } from '../../../shared/defs.js';
import { UNIT, glow, makeGlowTexture } from './util3.js';

const NP = 4000;
const HOSTILE = 0xff3018;
const KCOL = {
  quake: 0xffa050, sunfall: 0xffa030, hearth: 0xff9040, snare: 0xb8c4d0, mark: 0xff2848, barrage: 0x9a88ff, stepburst: 0xff8030, rally: 0xffd060,
  heartnova: 0xff7030, slam: 0xff5020, blast: 0xff6a18, nova: 0x9b7bff, molten: 0xff5a1e, meteor: 0xff4a18, safe: 0xffd890, killburst: 0xff5030,
  cleave: 0xffe8c8, flare: 0xff7020, bash: 0xc8dcff, bosscleave: 0xff3018, charge: 0xffd080, tumble: 0x90ffd0, sunlance: 0xfff0a0, bosslance: 0xff3018,
};
const IMPACT = { sunfall: 1, meteor: 1, blast: 1, slam: 1, quake: 1, killburst: 1, heartnova: 1, stepburst: 1, nova: 1 };
const PCOL = { ember: 0xff8a30, arrow: 0xf0e4c8, thorn: 0xb8ff50, hex: 0x60ffb0, orb: 0xc080ff };

function sectorGeo(arc, seg = 48) {
  const pos = [0, 0, 0], idx = [];
  for (let i = 0; i <= seg; i++) { const t = -arc / 2 + (arc * i) / seg; pos.push(Math.cos(t), 0, Math.sin(t)); }
  for (let i = 0; i < seg; i++) idx.push(0, i + 1, i + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const lineGeo = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 1, 0, -0.5, 1, 0, 0.5, 0, 0, 0.5], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; })();

const SHAPE_VS = 'varying vec2 vL; void main(){ vL = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// P = (size1: radius or length, size2: width, progress 0..1, mode 0 radial / 1 rect)   A = (ring alpha, fill alpha, style, ring thickness)
const SHAPE_FS = `
uniform vec3 color; uniform vec4 P; uniform vec4 A; varying vec2 vL;
void main(){
  float a = 0.0;
  if (P.w < 0.5) {
    float r = P.x; float d = length(vL) * r; float th = A.w;
    float ring = smoothstep(r - th - 0.06, r - th, d) * (1.0 - smoothstep(r - 0.04, r, d));
    float pr = P.z * r;
    float fill = 1.0 - step(pr, d);
    float lead = P.z < 0.999 ? fill * smoothstep(pr - 0.3, pr, d) : 0.0;
    a = ring * A.x + fill * A.y + lead * A.y;
    if (A.z > 0.5 && A.z < 1.5) {          // wire: spokes and concentric strands
      float ang = atan(vL.y, vL.x);
      float spoke = 1.0 - smoothstep(0.0, 0.05, abs(sin(ang * 3.0)) * d / 3.0);
      float cr = abs(fract(d / r * 3.0 + 0.5) - 0.5) * r / 3.0;
      float strands = 1.0 - smoothstep(0.0, 0.05, cr);
      a += max(spoke, strands) * A.x * 0.55 * (1.0 - step(r, d));
    } else if (A.z > 1.5 && A.z < 2.5) {   // cracks
      float ang = atan(vL.y, vL.x);
      float k = ang * 5.0 + sin(d * 2.1) * 0.7;
      float dist = abs(sin(k)) * d / 5.0;
      float len = r * (0.55 + 0.45 * fract(sin(floor(k / 3.14159 + 0.5) * 12.9898) * 43758.5453));
      a += (1.0 - smoothstep(0.0, 0.07, dist)) * (1.0 - step(len, d)) * A.x;
    } else if (A.z > 2.5) {                // swoosh crescent
      float t = clamp((d / r - 0.72) / 0.28, 0.0, 1.0);
      a = t * t * t * A.x * (1.0 - smoothstep(r - 0.05, r, d));
    }
  } else {
    vec2 q = vec2(vL.x * P.x, (vL.y + 0.5) * P.y);
    float bd = min(min(q.x, P.x - q.x), min(q.y, P.y - q.y));
    float ring = 1.0 - smoothstep(A.w, A.w + 0.05, bd);
    float fill = 1.0 - step(P.z, vL.x);
    a = ring * A.x + fill * A.y;
  }
  gl_FragColor = vec4(color * a, 1.0);
}`;

export function initFx(S) {
  const G = S.G, scene = S.scene;
  const tmpC = new THREE.Color();

  // ------------------------------------------------------------------ particles
  const pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), pSize = new Float32Array(NP);
  const pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP), pMax = new Float32Array(NP), pGrav = new Float32Array(NP), pS0 = new Float32Array(NP), pC0 = new Float32Array(NP * 3);
  let pNext = 0;
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pg.setAttribute('color', new THREE.BufferAttribute(pCol, 3).setUsage(THREE.DynamicDrawUsage));
  pg.setAttribute('size', new THREE.BufferAttribute(pSize, 1).setUsage(THREE.DynamicDrawUsage));
  const pMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: makeGlowTexture(64) }, scale: { value: 500 } },
    vertexShader: 'attribute float size; uniform float scale; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = size * scale / -mv.z; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vC; void main(){ float a = texture2D(map, gl_PointCoord).r; gl_FragColor = vec4(vC * a, 1.0); }',
    vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const points = new THREE.Points(pg, pMat); points.frustumCulled = false; scene.add(points);

  function emit(x, y, z, vx, vy, vz, hex, mul, size, life, grav = 0) {
    const i = pNext; pNext = (pNext + 1) % NP;
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z; pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz;
    tmpC.set(hex); pC0[i * 3] = tmpC.r * mul; pC0[i * 3 + 1] = tmpC.g * mul; pC0[i * 3 + 2] = tmpC.b * mul;
    pS0[i] = size; pLife[i] = life; pMax[i] = life; pGrav[i] = grav;
  }
  function burst(x, z, hex, n = 14, speed = 4, y = 1, size = 0.4, life = 0.5, up = 2) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = speed * (0.3 + Math.random() * 0.7);
      emit(x, y + Math.random() * 0.4, z, Math.cos(a) * s, up * (0.2 + Math.random()), Math.sin(a) * s, hex, 1.1, size * (0.6 + Math.random() * 0.8), life * (0.5 + Math.random() * 0.8), 6);
    }
  }
  function ringBurst(x, z, r, hex, n = 20, y = 0.3) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; emit(x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a) * 1.5, 1 + Math.random() * 1.5, Math.sin(a) * 1.5, hex, 1.2, 0.35, 0.4 + Math.random() * 0.3, 3); } }

  // ------------------------------------------------------------------ projectiles
  const projMesh = new Map(); const projPool = [];
  function projGet(kind) {
    let m = projPool.pop();
    if (!m) { m = new THREE.Mesh(UNIT.ico, glow(0xffffff, 1)); scene.add(m); }
    m.geometry = kind === 'arrow' || kind === 'thorn' ? UNIT.box : UNIT.ico1;
    m.material = glow(PCOL[kind] || 0xffffff, kind === 'arrow' ? 1.5 : 2.2);
    const s = kind === 'orb' ? 0.8 : 0.45;
    if (kind === 'arrow') m.scale.set(0.05, 0.05, 2.2); else if (kind === 'thorn') m.scale.set(0.12, 0.12, 0.8); else m.scale.set(s, s, s);
    m.visible = true; m.userData.px = null; return m;
  }

  // ------------------------------------------------------------------ ground shapes
  const shapes = []; const shapePool = []; const geoCache = new Map();
  const discGeo = sectorGeo(Math.PI * 2, 64);
  function coneGeo(arc) { const k = Math.round(arc * 20); let g = geoCache.get(k); if (!g) geoCache.set(k, (g = sectorGeo(Math.min(6.283, Math.max(0.1, arc)), 32))); return g; }
  function mkShape() {
    const mat = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(1, 1, 1) }, P: { value: new THREE.Vector4(1, 1, 1, 0) }, A: { value: new THREE.Vector4(0, 0, 0, 0.1) } },
      vertexShader: SHAPE_VS, fragmentShader: SHAPE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2,
    });
    const m = new THREE.Mesh(discGeo, mat); m.renderOrder = 2; m.frustumCulled = false; scene.add(m);
    return { mesh: m, P: mat.uniforms.P.value, A: mat.uniforms.A.value, col: mat.uniforms.color.value };
  }
  // type: aoe | cone | line
  function shape(type, kind, hostile, delay, dur, x, z, o) {
    if (shapes.length > 80) return null;
    const s = shapePool.pop() || mkShape();
    s.type = type; s.kind = kind; s.hostile = !!hostile; s.delay = Math.max(0, delay || 0); s.dur = Math.max(0, dur || 0); s.t = 0; s.landed = false; s.acc = 0;
    s.x = x; s.z = z; s.r = o.r || 1; s.len = o.len || 1; s.w = o.w || 1; s.dir = o.dir || 0; s.arc = o.arc || 0; s.dx = o.dx || 0; s.dz = o.dz || 0;
    s.color = hostile ? HOSTILE : (KCOL[kind] || 0xffe0b0); s.col.set(s.color);
    s.style = 0; s.mode = 'std';
    const m = s.mesh; m.visible = true; m.position.set(x, 0.07, z);
    if (type === 'line') { m.geometry = lineGeo; m.rotation.y = -s.dir; m.scale.set(s.len, 1, s.w); s.P.set(s.len, s.w, 0, 1); s.A.set(0, 0, 0, 0.07); }
    else { m.geometry = type === 'cone' ? coneGeo(s.arc) : discGeo; m.rotation.y = type === 'cone' ? -s.dir : 0; m.scale.set(s.r, 1, s.r); s.P.set(s.r, 1, 0, 0); s.A.set(0, 0, 0, Math.min(0.16, 0.07 + s.r * 0.012)); }
    // per-kind behaviour
    if (kind === 'rally') { s.mode = 'expand'; s.life = 0.6; }
    else if (kind === 'mark') { s.mode = 'fade'; s.life = 0.9; s.ringA = 0.7; s.A.w = 0.07; }
    else if (kind === 'cleave' || kind === 'bash') { if (!hostile) { s.mode = 'fade'; s.life = 0.18; s.ringA = 0.32; s.A.z = 3; } }
    else if (kind === 'charge' || kind === 'tumble') { if (!hostile) { s.mode = 'streak'; s.life = 0.3; } }
    else if (kind === 'snare') s.A.z = 1;
    shapes.push(s); return s;
  }
  function freeShape(s) { s.mesh.visible = false; shapePool.push(s); }

  // ------------------------------------------------------------------ pooled additive meshes (pillars, beams, meteors, streaks, god rays)
  const blobs = []; const blobPool = []; const blobMats = new Map();
  function blobMat(hex, mul) { const k = hex + '|' + mul; let m = blobMats.get(k); if (!m) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(mul), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }); blobMats.set(k, m); } return m; }
  function blob(geo, hex, mul, life, init, step) {
    if (blobs.length > 90) return;
    let m = blobPool.pop(); if (!m) { m = new THREE.Mesh(UNIT.cyl, blobMat(0xffffff, 1)); m.frustumCulled = false; scene.add(m); }
    m.geometry = UNIT[geo]; m.material = blobMat(hex, mul); m.visible = true; m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); init(m);
    blobs.push({ m, t: 0, life, step });
  }
  function beam(x, z, dx, dz, len, w, c) {
    blob('box', c, 0.8, 0.36, (m) => { m.position.set(x + dx * len / 2, 1.2, z + dz * len / 2); m.rotation.y = -Math.atan2(dz, dx); m.scale.set(len, 0.16, w); m.userData.w = w; }, (m, u) => { const k = u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45; m.scale.y = 0.16 * k + 0.01; m.scale.z = m.userData.w * k + 0.01; });
    blob('box', 0xfff4d8, 1.0, 0.28, (m) => { m.position.set(x + dx * len / 2, 1.2, z + dz * len / 2); m.rotation.y = -Math.atan2(dz, dx); m.scale.set(len, 0.08, w * 0.3); m.userData.w = w * 0.3; }, (m, u) => { const k = 1 - u; m.scale.y = 0.08 * k + 0.005; m.scale.z = m.userData.w * k + 0.005; });
  }
  function swoosh(x, z, dir, r, arc, hex) {
    const s = shape('cone', 'cleave', 0, 0, 0, x, z, { r, dir, arc });
    if (s) { s.color = hex || 0xffe8c8; s.col.set(s.color); s.mode = 'fade'; s.life = 0.18; s.ringA = 0.28; s.A.z = 3; }
  }

  function land(s) {
    const k = s.kind, x = s.x, z = s.z, r = s.r, c = s.color;
    if (s.type === 'aoe') {
      if (IMPACT[k]) {
        burst(x, z, c, Math.min(34, 10 + r * 5), 2.5 + r * 1.3, 0.4, 0.45, 0.55, 4); ringBurst(x, z, r * 0.92, c, Math.min(30, 10 + r * 4));
        S.lights.flash(x, 2, z, c, 0.8 + r * 0.2, 9 + r * 2.5, 0.35);
        const d = Math.hypot(x - S.tx, z - S.tz); if (d < 22) S.shake((k === 'sunfall' || k === 'meteor' || k === 'slam' || k === 'quake' ? 0.35 : 0.15) * (1 - d / 30));
        if (k === 'quake' || k === 'slam') { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283; emit(x + Math.cos(a) * r * 0.8, 0.2, z + Math.sin(a) * r * 0.8, Math.cos(a) * 2.5, 0.6 + Math.random() * 1.2, Math.sin(a) * 2.5, 0x8a7a66, 0.5, 0.8 + Math.random() * 0.6, 0.7 + Math.random() * 0.5, 1); } }
        if (k === 'quake') { s.dur = 1.3; s.A.z = 2; s.cracks = true; }
        if (k === 'sunfall' || k === 'meteor') blob('ico1', c, 0.6, 0.28, (m) => { m.position.set(x, 0.7, z); }, (m, u) => { const q = 0.5 + u * r * 1.1; m.scale.set(q, q * 0.5 * (1 - u), q); });
      } else if (k === 'safe') ringBurst(x, z, r, c, 24);
    } else if (s.type === 'cone') {
      if (k === 'flare' || s.hostile) {
        const n = k === 'flare' ? 46 : 16;
        for (let i = 0; i < n; i++) { const a = s.dir + (Math.random() - 0.5) * s.arc, sp = s.r * (1.2 + Math.random() * 1.4); emit(x + Math.cos(a) * 0.6, 0.8 + Math.random() * 0.7, z + Math.sin(a) * 0.6, Math.cos(a) * sp, 0.4 + Math.random() * 1.6, Math.sin(a) * sp, Math.random() < 0.3 ? 0xffc050 : c, 1.4, 0.5 + Math.random() * 0.6, 0.3 + Math.random() * 0.3, -1); }
        S.lights.flash(x + Math.cos(s.dir) * 2.5, 1.5, z + Math.sin(s.dir) * 2.5, c, 1.4, 11, 0.3);
      }
    } else if (s.type === 'line') {
      const n = Math.min(40, Math.ceil(s.len * 2));
      for (let i = 0; i < n; i++) { const u = Math.random(); emit(x + s.dx * s.len * u, 0.4 + Math.random() * 1.2, z + s.dz * s.len * u, (Math.random() - 0.5) * 2, 0.6 + Math.random() * 1.6, (Math.random() - 0.5) * 2, c, 1.3, 0.35, 0.3 + Math.random() * 0.35, 0); }
      if (k === 'sunlance' || k === 'bosslance') { beam(x, z, s.dx, s.dz, s.len, Math.min(0.4, s.w * 0.28), c); S.lights.flash(x + s.dx * s.len * 0.4, 2, z + s.dz * s.len * 0.4, c, 1.2, 16, 0.35); S.shake(0.22); }
    }
  }

  function onEvent(ev) {
    const t = ev[0];
    if (t === 'aoe') {
      const [, kind, x, y, r, delay, dur, hostile] = ev;
      if (kind === 'whirl' || kind === 'eclipse') return; // blades are on the actor; the eclipse is the scene going dark
      if (kind === 'stepburst' && !hostile) { burst(x, y, 0xff9030, 22, 5, 0.8, 0.4, 0.45, 3); }
      shape('aoe', kind, hostile, delay, dur, x, y, { r: r || 1 });
      if ((kind === 'sunfall' || kind === 'meteor') && delay > 0.05) {
        const c = hostile ? 0xff4a18 : 0xffc040;
        blob('box', c, 0.9, delay, (m) => { m.scale.set(0.12, 3.2, 0.12); m.rotation.z = 0.3; m.position.set(x + 7, 24, y); }, (m, u) => { const q = 1 - u; m.position.set(x + 7 * q * 1.05, 24 * q + 2.2, y); if (Math.random() < 0.7) emit(m.position.x - 0.7, m.position.y + 2.2, y, 0, 0.5, 0, 0xff9a30, 1.2, 0.6, 0.3, 0); });
      }
    } else if (t === 'cone') {
      const [, kind, x, y, dir, arc, range, delay, hostile] = ev;
      shape('cone', kind, hostile, delay, 0, x, y, { r: range || 1, dir, arc: arc || 1 });
    } else if (t === 'line') {
      const [, kind, x1, y1, x2, y2, width, delay, hostile] = ev;
      const len = Math.hypot(x2 - x1, y2 - y1) || 0.01;
      shape('line', kind, hostile, delay, 0, x1, y1, { len, w: width || 1, dx: (x2 - x1) / len, dz: (y2 - y1) / len, dir: Math.atan2(y2 - y1, x2 - x1) });
    } else if (t === 'hit') {
      const e = G.entities.get(ev[1]); if (!e) return;
      const fl = ev[3] | 0;
      if (fl & (HF.DODGE | HF.BLOCK)) return;
      if (fl & HF.HEAL) { if (Math.random() < 0.5) emit(e.x + (Math.random() - 0.5), 0.3, e.y + (Math.random() - 0.5), 0, 2.5, 0, 0x60ff80, 1.0, 0.3, 0.6, 0); return; }
      if (!(fl & HF.DOT)) burst(e.x, e.y, fl & HF.FIRE ? 0xff8a30 : fl & HF.FROST ? 0xa0d0ff : fl & HF.GLOAM ? 0xb090ff : 0xffe8c0, fl & HF.CRIT ? 7 : 3, fl & HF.CRIT ? 5 : 3, 1.2, fl & HF.CRIT ? 0.26 : 0.18, 0.24, 2);
      if (ev[1] === G.myId && !(fl & HF.DOT)) { const frac = (ev[2] || 0) / Math.max(1, e.mhp || 100); S.shake(Math.min(0.5, 0.1 + frac * 2)); S.screenFlash(0.3, 0.02, 0.0, Math.min(0.4, 0.08 + frac * 1.5)); }
      else if ((fl & HF.CRIT) && ev[4] === G.myId) S.shake(0.08);
    } else if (t === 'die') {
      const e = G.entities.get(ev[1]); if (!e) return;
      const big = e.el >= 2 || (MONSTERS[e.t] || {}).heavy;
      burst(e.x, e.y, e.k === 'p' ? 0xfff0c0 : 0xff7a30, big ? 30 : 10, big ? 6 : 3.5, 0.8, 0.4, 0.7, 4); burst(e.x, e.y, 0x7a7068, big ? 16 : 6, 2.5, 0.6, 0.6, 0.9, 2);
      if (big) { S.lights.flash(e.x, 2, e.y, 0xff8a40, 1.6, 14, 0.45); if (Math.hypot(e.x - S.tx, e.y - S.tz) < 20) S.shake(e.el === 3 ? 0.9 : 0.22); }
    } else if (t === 'pend') {
      if (ev[4]) burst(ev[2], ev[3], 0xffb060, 6, 3.5, 1.0, 0.35, 0.28, 2);
    } else if (t === 'tp') {
      const [, , x1, y1, x2, y2] = ev;
      for (let i = 0; i < 20; i++) { const u = i / 19; emit(x1 + (x2 - x1) * u, 0.6 + Math.random() * 1.2, y1 + (y2 - y1) * u, (Math.random() - 0.5) * 1.5, 1 + Math.random(), (Math.random() - 0.5) * 1.5, 0xff9a40, 1.3, 0.4, 0.3 + u * 0.4, 0); }
      burst(x2, y2, 0xffb060, 12, 4, 1); S.lights.flash(x2, 1.5, y2, 0xff9a40, 1.2, 10, 0.3);
    } else if (t === 'lvl' || t === 'rez' || t === 'way') {
      let x, z; if (t === 'way') { const w = (G.world.pois.waypoints || []).find((p) => p.id === ev[1]); if (!w) return; x = w.x; z = w.y; } else { const e = G.entities.get(ev[1]); if (!e) return; x = e.x; z = e.y; }
      const c = t === 'lvl' ? 0xffe08a : t === 'rez' ? 0xa0ffc0 : 0x7fe0ff;
      blob('cyl', c, 0.4, 0.9, (m) => { m.position.set(x, 3.6, z); m.scale.set(0.2, 7, 0.2); }, (m, u) => { const k = (1 - u); m.scale.set(0.2 * k + 0.01, 7, 0.2 * k + 0.01); });
      ringBurst(x, z, 1.0, c, 10); S.lights.flash(x, 2.5, z, c, t === 'rez' ? 1.4 : 0.7, t === 'rez' ? 14 : 10, 0.45);
      if (t === 'rez') burst(x, z, c, 18, 3.5, 0.6, 0.35, 0.6, 4);
    } else if (t === 'buff') {
      const e = G.entities.get(ev[1]); if (e && ev[2] !== 'whirl') ringBurst(e.x, e.y, 0.9, ev[2] === 'enrage' ? 0xff3020 : ev[2] === 'mark' ? 0xff3050 : 0xffd070, 12, 0.2);
    } else if (t === 'cast') {
      const e = G.entities.get(ev[1]); if (!e) return;
      const c = e.c === 'kindler' ? 0xff8030 : e.c === 'nightjar' ? 0x90ffd0 : 0xffe0b0, d = ev[3] || 0;
      for (let i = 0; i < 4; i++) emit(e.x + Math.cos(d) * 0.8, 1.2 + Math.random() * 0.4, e.y + Math.sin(d) * 0.8, Math.cos(d) * 3 + (Math.random() - 0.5) * 2, 0.5 + Math.random(), Math.sin(d) * 3 + (Math.random() - 0.5) * 2, c, 1.2, 0.3, 0.22, 0);
    } else if (t === 'pick') {
      const e = G.entities.get(ev[1]); if (e) for (let i = 0; i < 5; i++) emit(e.x, 0.3, e.y, (Math.random() - 0.5) * 2, 3 + Math.random() * 2, (Math.random() - 0.5) * 2, 0xffe080, 1.2, 0.3, 0.45, 0);
    } else if (t === 'boss') {
      if (ev[1] === 'dead') {
        const b = G.world.pois.arena;
        for (let i = 0; i < 46; i++) emit(b.x + (Math.random() - 0.5) * 22, Math.random() * 2, b.y + (Math.random() - 0.5) * 22, 0, 0.8 + Math.random() * 1.6, 0, 0xffd080, 1.0, 0.3, 3 + Math.random() * 3, -0.2);
        S.screenFlash(1, 0.9, 0.7, 0.22);
      }
    }
  }

  let ambAcc = 0, fireAcc = 0;
  const AMB = [0xff9a50, 0xff9a50, 0x50ffc0, 0xa8c0ff, 0xff5a30];
  function update(dt, time) {
    pMat.uniforms.scale.value = S.pxScale || 500;
    // ---- ambience: drifting ash / spores, flames on light sources ----
    ambAcc += dt * 24;
    const amb = AMB[S.zone] || AMB[0];
    while (ambAcc > 1) {
      ambAcc -= 1;
      const x = S.tx + (Math.random() - 0.5) * 60, z = S.tz + (Math.random() - 0.5) * 50;
      const ember = Math.random() < (S.zone === 1 || S.zone === 4 ? 0.3 : S.zone === 0 ? 0.18 : 0.55);
      emit(x, Math.random() * 5, z, 0.6 + Math.random() * 0.8, ember ? 0.4 + Math.random() * 0.6 : -0.15, -0.3 + Math.random() * 0.4, ember ? amb : 0x9a948c, ember ? 1.2 : 0.45, 0.16 + Math.random() * 0.14, 3 + Math.random() * 3, 0);
    }
    fireAcc += dt;
    if (fireAcc > 0.045) {
      fireAcc = 0;
      for (const em of S.props.emitters) {
        if (Math.abs(em.x - S.tx) + Math.abs(em.z - S.tz) > 55) continue;
        const k = em.k;
        if (k === 'hearth') { for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28, r = Math.random() * 1.0; emit(em.x + Math.cos(a) * r, 1.3 + Math.random() * 0.4, em.z + Math.sin(a) * r, (Math.random() - 0.5) * 0.6, 2.4 + Math.random() * 2.6, (Math.random() - 0.5) * 0.6, Math.random() < 0.5 ? 0xff7a20 : 0xffb040, 1.4, 1.2 + Math.random() * 0.7, 0.6 + Math.random() * 0.7, -1); } }
        else if (k === 'torch' || k === 'fire' || k === 'lantern') emit(em.x + (k === 'lantern' ? 0 : (Math.random() - 0.5) * 0.2), em.y + (k === 'fire' ? -0.3 : 0.1), em.z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.3, 1.2 + Math.random() * 1.2, (Math.random() - 0.5) * 0.3, 0xff8a30, 1.4, k === 'lantern' ? 0.25 : 0.5, 0.35 + Math.random() * 0.35, -0.5);
        else if (k === 'cold' && Math.random() < 0.4) emit(em.x + (Math.random() - 0.5) * 0.3, em.y, em.z + (Math.random() - 0.5) * 0.3, 0, 0.8 + Math.random(), 0, 0x9cc4ff, 1.3, 0.35, 0.5, 0);
        else if ((k === 'shroom' || k === 'way') && Math.random() < 0.12) emit(em.x + (Math.random() - 0.5), 0.4, em.z + (Math.random() - 0.5), 0, 0.5 + Math.random() * 0.5, 0, k === 'way' ? 0x7fe0ff : 0x50ffc0, 1.1, 0.25, 1.5, 0);
      }
      for (const e of G.entities.values()) if (e.k === 'o' && e.s) emit(e.x + (Math.random() - 0.5) * 0.4, 1.7, e.y + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, 1.6 + Math.random() * 1.8, (Math.random() - 0.5) * 0.3, Math.random() < 0.5 ? 0xff8a30 : 0xffb850, 1.4, 0.6 + Math.random() * 0.4, 0.45 + Math.random() * 0.35, -1);
    }
    // ---- projectiles ----
    for (const [id, m] of projMesh) if (!G.projectiles.has(id)) { m.visible = false; projPool.push(m); projMesh.delete(id); }
    for (const p of G.projectiles.values()) {
      let m = projMesh.get(p.id); if (!m) { m = projGet(p.kind); projMesh.set(p.id, m); }
      const h = p.kind === 'orb' ? 1.4 : 1.25, ud = m.userData;
      m.position.set(p.x, h, p.y);
      const c = PCOL[p.kind] || 0xffffff;
      if (p.kind === 'arrow' || p.kind === 'thorn') {
        m.rotation.set(0, Math.PI / 2 - Math.atan2(p.vy, p.vx), 0);
        if (ud.px !== null) for (let i = 0; i < 3; i++) { const u = i / 3; emit(ud.px + (p.x - ud.px) * u, h, ud.py + (p.y - ud.py) * u, 0, 0, 0, c, p.kind === 'arrow' ? 0.55 : 0.9, 0.2, 0.16, 0); }
      } else {
        m.rotation.y = time * 6; m.rotation.x = time * 4;
        emit(p.x + (Math.random() - 0.5) * 0.15, h + (Math.random() - 0.5) * 0.15, p.y + (Math.random() - 0.5) * 0.15, 0, 0.3, 0, c, 1.2, p.kind === 'orb' ? 0.7 : 0.45, 0.26, 0);
      }
      ud.px = p.x; ud.py = p.y;
    }
    // ---- ground shapes ----
    for (let i = shapes.length - 1; i >= 0; i--) {
      const s = shapes[i]; s.t += dt;
      const A = s.A, P = s.P; let done = false;
      if (s.mode === 'expand') {           // rally: a ring that runs outward and fades
        const u = Math.min(1, s.t / s.life), q = 1 - (1 - u) * (1 - u);
        s.mesh.scale.set(s.r * q + 0.01, 1, s.r * q + 0.01); P.x = s.r * q + 0.01; P.z = 0; A.x = 0.45 * (1 - u); A.y = 0; done = u >= 1;
      } else if (s.mode === 'fade') {      // mark sigil ring, cleave swoosh
        const u = Math.min(1, s.t / s.life); P.z = 0; A.x = s.ringA * (1 - u); A.y = 0; done = u >= 1;
      } else if (s.mode === 'streak') {    // charge / tumble dash trail
        const u = Math.min(1, s.t / s.life); P.z = 1; A.x = 0; A.y = 0.04 * (1 - u); done = u >= 1;
        if (!s.landed) { s.landed = true; try { land(s); } catch (e) { console.error(e); } }
      } else if (!s.landed) {
        const u = s.delay > 0 ? Math.min(1, s.t / s.delay) : 1;
        P.z = u;
        if (s.hostile) { A.x = 0.45 + 0.2 * Math.sin(s.t * 16); A.y = 0.012 + 0.03 * u; }
        else { A.x = s.kind === 'safe' ? 0.5 : 0.26; A.y = 0.008 + 0.014 * u; }
        if (u >= 1) { s.landed = true; s.t = 0; try { land(s); } catch (e) { console.error(e); } }
      } else {
        const flash = Math.max(0, 1 - s.t / 0.25);
        P.z = 1;
        if (s.dur > 0) {
          const fade = Math.max(0, Math.min(1, (s.dur - s.t) / 0.5));
          const k = s.kind;
          if (s.cracks) { A.x = 0.4 * fade; A.y = flash * 0.06; A.w = 0.0; }
          else if (s.hostile) { A.x = 0.36 * fade; A.y = (0.012 + flash * 0.05) * fade; }
          else { A.x = (k === 'safe' ? 0.5 + 0.1 * Math.sin(s.t * 3) : k === 'hearth' ? 0.22 : 0.24) * fade; A.y = ((k === 'safe' ? 0.022 : 0.01) + flash * 0.035) * fade; }
          const rate = k === 'barrage' ? 34 : k === 'hearth' ? 6 : k === 'safe' ? 8 : k === 'molten' ? 4 : k === 'snare' || s.cracks ? 0 : 3;
          s.acc += dt * rate;
          while (s.acc > 1) {
            s.acc -= 1; const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * s.r, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
            if (k === 'barrage') { blob('box', 0xb0a0ff, 0.9, 0.16, (m) => { m.scale.set(0.05, 1.8, 0.05); m.rotation.z = 0.18; m.position.set(x + 1.6, 9, z); }, (m, u2) => { m.position.set(x + 1.6 * (1 - u2), 9 * (1 - u2) + 0.9, z); }); if (Math.random() < 0.5) emit(x, 0.15, z, 0, 0.6, 0, 0xb0a0ff, 0.9, 0.3, 0.2, 0); }
            else emit(x, 0.2, z, (Math.random() - 0.5) * 0.3, 1.0 + Math.random() * 1.4, (Math.random() - 0.5) * 0.3, s.color, 1.2, 0.3, 0.7, -0.4);
          }
          done = s.t >= s.dur;
        } else { A.x = (s.hostile ? 0.45 : 0.26) * flash; A.y = (s.hostile ? 0.08 : 0.045) * flash; done = s.t > 0.25; }
      }
      if (done) { freeShape(s); shapes.splice(i, 1); }
    }
    // ---- blobs ----
    for (let i = blobs.length - 1; i >= 0; i--) {
      const b = blobs[i]; b.t += dt; const u = Math.min(1, b.t / b.life);
      b.step(b.m, u);
      if (u >= 1) { b.m.visible = false; blobPool.push(b.m); blobs.splice(i, 1); }
    }
    // ---- integrate particles ----
    for (let i = 0; i < NP; i++) {
      let l = pLife[i]; if (l <= 0) { if (pSize[i] !== 0) pSize[i] = 0; continue; }
      l -= dt; pLife[i] = l;
      const j = i * 3;
      pVel[j + 1] -= pGrav[i] * dt;
      pPos[j] += pVel[j] * dt; pPos[j + 1] += pVel[j + 1] * dt; pPos[j + 2] += pVel[j + 2] * dt;
      if (pPos[j + 1] < 0.03) { pPos[j + 1] = 0.03; pVel[j + 1] *= -0.3; }
      const k = l <= 0 ? 0 : Math.min(1, (l / pMax[i]) * 2.2) * Math.min(1, (pMax[i] - l) * 12);
      pCol[j] = pC0[j] * k; pCol[j + 1] = pC0[j + 1] * k; pCol[j + 2] = pC0[j + 2] * k;
      pSize[i] = pS0[i] * (0.6 + 0.4 * k);
    }
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true; pg.attributes.size.needsUpdate = true;
  }

  return { update, onEvent, onLocalCast() {}, burst, emit, swoosh };
}
