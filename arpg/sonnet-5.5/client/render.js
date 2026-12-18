// Scene, camera, lights, terrain, props, post-processing.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { getMap, W, H, TOWN } from '../shared/map.js';
import { fbm, hash2, vnoise } from '../shared/util.js';
import { ZONE } from '../shared/consts.js';
import { G, clamp } from './state.js';
import { getPropGeometry, propMaterials, PROP_TYPES } from './gfx/props.js';

export const R = { renderer: null, scene: null, camera: null, composer: null, sun: null, hemi: null, viewH: 21, aspect: 16 / 9, target: new THREE.Vector3(160, 0, 498), shake: 0, zoneMood: null, lampLights: [], lampPos: [], water: null, lava: null, time: 0, camAz: Math.PI / 4, camEl: 0.66, props: [] };
const map = getMap();

export const MOODS = {
  [ZONE.TOWN]: { fog: 0x2a2038, bg: 0x181226, amb: 0x66608a, ambI: 1.61, sun: 0xffc890, sunI: 1.95, hemiSky: 0x8a80b0, hemiGround: 0x3a3a52, hemiI: 1.33, bloom: 0.55, grade: [1.06, 0.98, 0.94] },
  [ZONE.GLOAM]: { fog: 0x182030, bg: 0x0e1420, amb: 0x4a5a78, ambI: 1.36, sun: 0xa8b8ff, sunI: 1.62, hemiSky: 0x5a6a9a, hemiGround: 0x1c2a22, hemiI: 1.23, bloom: 0.6, grade: [0.94, 1.02, 1.06] },
  [ZONE.REACH]: { fog: 0x14262a, bg: 0x0a1618, amb: 0x3a6a6a, ambI: 1.44, sun: 0x8ad0c0, sunI: 1.43, hemiSky: 0x4a8a8a, hemiGround: 0x1a2a22, hemiI: 1.23, bloom: 0.7, grade: [0.92, 1.06, 1.02] },
  [ZONE.VAULTS]: { fog: 0x2a1212, bg: 0x140808, amb: 0x7a4a4a, ambI: 1.44, sun: 0xff9a6a, sunI: 1.37, hemiSky: 0x8a4a4a, hemiGround: 0x2a1410, hemiI: 1.14, bloom: 0.8, grade: [1.1, 0.94, 0.9] },
  [ZONE.LAIR]: { rim: 1.1, fog: 0x140a22, bg: 0x08040e, amb: 0x5a4a8a, ambI: 1.19, sun: 0x9a7aff, sunI: 1.17, hemiSky: 0x5a4a9a, hemiGround: 0x1a1020, hemiI: 1.04, bloom: 0.9, grade: [1.0, 0.92, 1.1] },
};

export function initRenderer(canvas) {
  const lowfx = G.lowfx;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowfx ? 1 : 2));
  renderer.shadowMap.enabled = !lowfx;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;
  R.renderer = renderer;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0e1420);
  scene.fog = new THREE.Fog(0x182030, 70, 135);
  R.scene = scene;
  R.camera = new THREE.OrthographicCamera(-20, 20, 12, -12, 1, 400);
  R.hemi = new THREE.HemisphereLight(0x5a6a9a, 0x1c2a22, 0.65); scene.add(R.hemi);
  R.amb = new THREE.AmbientLight(0x4a5a78, 0.8); scene.add(R.amb);
  const sun = new THREE.DirectionalLight(0xa8b8ff, 1.25);
  sun.castShadow = !lowfx;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 160;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);
  R.sun = sun;
  // soft cool rim light from the far side so dark creatures keep a readable edge against the ground
  const rim = new THREE.DirectionalLight(0x9ab4ff, 0.65); rim.position.set(20, 16, -26); scene.add(rim); R.rim = rim;
  // pooled point lights for lamps/braziers
  const nLights = lowfx ? 2 : 7;
  for (let i = 0; i < nLights; i++) { const l = new THREE.PointLight(0xffaa55, 0, 16, 1.6); scene.add(l); R.lampLights.push(l); }
  // post-processing
  const size = new THREE.Vector2(); renderer.getSize(size);
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: lowfx ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, R.camera));
  R.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.6, 0.55, 0.78);
  if (!lowfx) composer.addPass(R.bloom);
  R.gradePass = new ShaderPass(GradeShader);
  composer.addPass(R.gradePass);
  composer.addPass(new OutputPass());
  R.composer = composer;
  resize();
  window.addEventListener('resize', resize);
  const _t0 = performance.now(); buildTerrain(); const _t1 = performance.now(); buildProps(); const _t2 = performance.now(); G.bootParts = { terrain: Math.round(_t1 - _t0), props: Math.round(_t2 - _t1) };
  setMood(ZONE.TOWN, true);
  return R;
}

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVig: { value: 0.32 }, uRed: { value: 0 }, uGrade: { value: new THREE.Vector3(1, 1, 1) }, uDark: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Vector3(1, 0.2, 0.1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig,uRed,uDark,uTime,uFlash; uniform vec3 uGrade,uFlashCol; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    vec4 c=texture2D(tDiffuse,vUv);
    vec2 q=vUv-0.5; float r=length(q*vec2(1.0,0.82));
    float vig=smoothstep(0.30,0.95,r)*uVig;
    c.rgb*=uGrade;
    c.rgb*=1.0-vig;
    // low-health pulse: red vignette
    float pulse=0.55+0.45*sin(uTime*6.0);
    c.rgb=mix(c.rgb,c.rgb*vec3(1.0,0.55,0.5)+vec3(0.35,0.0,0.0)*smoothstep(0.25,0.9,r),uRed*pulse*smoothstep(0.1,0.9,r+0.25));
    c.rgb=mix(c.rgb,c.rgb*vec3(0.55,0.55,0.8),uDark*smoothstep(0.1,0.9,r)*0.6);
    c.rgb+=uFlashCol*uFlash*(0.25+smoothstep(0.2,0.9,r)*0.5);
    c.rgb+=(h(vUv*vec2(1920.0,1080.0)+fract(uTime))-0.5)*0.008;
    gl_FragColor=c;
  }`,
};

export function resize() {
  const c = R.renderer.domElement.parentElement || document.body;
  const w = Math.max(320, c.clientWidth || window.innerWidth), h = Math.max(240, c.clientHeight || window.innerHeight);
  R.renderer.setSize(w, h, false);
  R.composer?.setSize(w, h);
  R.aspect = w / h;
  applyCamera();
}
export function applyCamera() {
  const cam = R.camera, vh = R.viewH, vw = vh * R.aspect;
  cam.left = -vw / 2; cam.right = vw / 2; cam.top = vh / 2; cam.bottom = -vh / 2; cam.updateProjectionMatrix();
}
export function setCameraTarget(x, y, dt) {
  const t = R.target; t.x = x; t.z = y;
  const d = 90, el = R.camEl, az = R.camAz;
  const sx = (Math.random() - 0.5) * R.shake, sy = (Math.random() - 0.5) * R.shake;
  R.camera.position.set(t.x + Math.cos(az) * Math.cos(el) * d + sx, Math.sin(el) * d + sy, t.z + Math.sin(az) * Math.cos(el) * d);
  R.camera.lookAt(t.x + sx * 0.5, 0.8, t.z);
  R.shake *= Math.exp(-dt * 9); if (R.shake < 0.01) R.shake = 0;
  R.sun.position.set(t.x - 26, 52, t.z + 18); R.sun.target.position.set(t.x, 0, t.z);
  R.sun.target.updateMatrixWorld();
}
// world -> screen (px in canvas CSS pixels)
const _v = new THREE.Vector3();
export function project(x, y, h = 0) {
  _v.set(x, h, y).project(R.camera);
  const c = R.renderer.domElement;
  const w = c.clientWidth, hh = c.clientHeight;
  return [(_v.x * 0.5 + 0.5) * w, (-_v.y * 0.5 + 0.5) * hh, _v.z];
}
const _ray = new THREE.Raycaster(); const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const _hit = new THREE.Vector3(); const _ndc = new THREE.Vector2();
export function screenToGround(px, py) {
  const c = R.renderer.domElement;
  _ndc.set((px / c.clientWidth) * 2 - 1, -(py / c.clientHeight) * 2 + 1);
  _ray.setFromCamera(_ndc, R.camera);
  if (_ray.ray.intersectPlane(_plane, _hit)) return [_hit.x, _hit.z];
  return null;
}

// ---------------------------------------------------------------- moods
export function setMood(zone, instant) {
  const m = MOODS[zone] || MOODS[ZONE.GLOAM];
  R.zoneMood = { zone, m, k: instant ? 1 : 0 };
  if (instant) applyMoodNow(m, 1);
  R.moodFrom = captureMood();
}
function captureMood() { return { fog: R.scene.fog.color.clone(), bg: R.scene.background.clone(), amb: R.amb.color.clone(), ambI: R.amb.intensity, sun: R.sun.color.clone(), sunI: R.sun.intensity, hs: R.hemi.color.clone(), hg: R.hemi.groundColor.clone(), hi: R.hemi.intensity, bloom: R.bloom.strength, rim: R.rim ? R.rim.intensity : 0.65, grade: R.gradePass.uniforms.uGrade.value.clone() }; }
function applyMoodNow(m, k) {
  const f = R.moodFrom;
  const mix = (a, b) => a + (b - a) * k;
  const col = (cur, from, to) => { if (from) cur.copy(from).lerp(new THREE.Color(to), k); else cur.set(to); };
  col(R.scene.fog.color, f?.fog, m.fog); col(R.scene.background, f?.bg, m.bg); col(R.amb.color, f?.amb, m.amb); col(R.sun.color, f?.sun, m.sun); col(R.hemi.color, f?.hs, m.hemiSky); col(R.hemi.groundColor, f?.hg, m.hemiGround);
  R.amb.intensity = mix(f?.ambI ?? m.ambI, m.ambI); R.sun.intensity = mix(f?.sunI ?? m.sunI, m.sunI); R.hemi.intensity = mix(f?.hi ?? m.hemiI, m.hemiI);
  R.bloom.strength = mix(f?.bloom ?? m.bloom, m.bloom);
  if (R.rim) R.rim.intensity = mix(f?.rim ?? 0.65, m.rim ?? 0.65);
  const g = R.gradePass.uniforms.uGrade.value; const tg = new THREE.Vector3(...m.grade); if (f?.grade) g.copy(f.grade).lerp(tg, k); else g.copy(tg);
}
export function updateMood(dt) {
  const z = R.zoneMood; if (!z || z.k >= 1) return;
  z.k = Math.min(1, z.k + dt / 2.5);
  applyMoodNow(z.m, z.k * z.k * (3 - 2 * z.k));
}

// ---------------------------------------------------------------- terrain
const PAL = {
  [ZONE.TOWN]: { a: [0.36, 0.31, 0.31], b: [0.28, 0.25, 0.27], c: [0.36, 0.29, 0.22] },
  [ZONE.GLOAM]: { a: [0.16, 0.22, 0.17], b: [0.22, 0.18, 0.27], c: [0.12, 0.17, 0.15] },
  [ZONE.REACH]: { a: [0.17, 0.24, 0.21], b: [0.23, 0.27, 0.19], c: [0.12, 0.17, 0.2] },
  [ZONE.VAULTS]: { a: [0.12, 0.105, 0.125], b: [0.2, 0.09, 0.06], c: [0.09, 0.085, 0.1] },
  [ZONE.LAIR]: { a: [0.1, 0.085, 0.14], b: [0.17, 0.09, 0.2], c: [0.07, 0.06, 0.1] },
};
const TRAIL_COL = { [ZONE.GLOAM]: [0.33, 0.27, 0.22], [ZONE.REACH]: [0.28, 0.27, 0.22], [ZONE.VAULTS]: [0.26, 0.24, 0.25], [ZONE.LAIR]: [0.2, 0.17, 0.25], [ZONE.TOWN]: [0.4, 0.34, 0.3] };
function groundTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const n = 0.78 + 0.22 * (vnoise(x * 0.09, y * 0.09, 5) * 0.5 + vnoise(x * 0.3, y * 0.3, 9) * 0.3 + hash2(x, y, 3) * 0.2);
    const v = Math.min(255, n * 255) | 0; const i = (y * 256 + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}
function cobbleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#9a9494'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) { const off = (r % 2) * 16; for (let k = -1; k < 9; k++) { const x = k * 32 + off + (hash2(k, r, 4) - 0.5) * 3, y = r * 32; const sh = 0.75 + hash2(k, r, 9) * 0.35; g.fillStyle = `rgb(${(150 * sh) | 0},${(143 * sh) | 0},${(146 * sh) | 0})`; g.beginPath(); g.roundRect?.(x + 1.5, y + 1.5, 29, 29, 7); if (!g.roundRect) g.rect(x + 1.5, y + 1.5, 29, 29); g.fill(); } }
  g.strokeStyle = 'rgba(30,24,30,0.7)'; g.lineWidth = 2;
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function cellInfo(x, y) {
  // returns zone/trail/terrain for a vertex (max of adjacent cells)
  let z = 0, tr = 0, ter = 0, open = 0;
  for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
    const cx = x + dx, cy = y + dy; if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue;
    const i = cy * W + cx;
    if (map.zone[i]) { z = Math.max(z, map.zone[i] === ZONE.TOWN ? map.zone[i] : (z === ZONE.TOWN ? z : map.zone[i])); open++; }
    if (map.trail[i]) tr++;
    if (map.terrain[i]) ter = Math.max(ter, map.terrain[i]);
  }
  return { z, tr, ter, open };
}
function buildTerrain() {
  const group = new THREE.Group(); R.scene.add(group); R.terrain = group;
  const tex = groundTexture();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vec2(position.x, position.z) * 0.14;'); };
  const CH = 40;
  const cols = Math.ceil(W / CH), rows = Math.ceil(H / CH);
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const x0 = cx * CH, y0 = cy * CH, x1 = Math.min(W, x0 + CH), y1 = Math.min(H, y0 + CH);
    // skip chunks that are completely solid & far from any open cell
    let any = false; for (let y = Math.max(0, y0 - 6); y < Math.min(H, y1 + 6) && !any; y++) for (let x = Math.max(0, x0 - 6); x < Math.min(W, x1 + 6); x++) if (map.zone[y * W + x]) { any = true; break; }
    if (!any) continue;
    const nx = x1 - x0, ny = y1 - y0;
    const pos = new Float32Array((nx + 1) * (ny + 1) * 3), col = new Float32Array((nx + 1) * (ny + 1) * 3), nor = new Float32Array((nx + 1) * (ny + 1) * 3);
    let p = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const info = cellInfo(x, y);
      let c;
      if (!info.open) c = [0.045, 0.04, 0.06];
      else {
        const pal = PAL[info.z] || PAL[ZONE.GLOAM];
        const n1 = fbm(x * 0.045, y * 0.045, 31, 3), n2 = fbm(x * 0.11 + 9, y * 0.11, 17, 2);
        const t = clamp((n1 - 0.35) * 2.2, 0, 1);
        c = [0, 1, 2].map((k) => pal.a[k] + (pal.b[k] - pal.a[k]) * t);
        const dk = clamp((n2 - 0.5) * 1.6, -0.5, 0.5);
        c = c.map((v, k) => v * (1 + dk * 0.35) + (pal.c[k] - v) * clamp(-dk * 0.6, 0, 0.4));
        if (info.tr) { const tc = TRAIL_COL[info.z] || TRAIL_COL[ZONE.GLOAM]; const tt = Math.min(1, info.tr / 3) * 0.9; c = c.map((v, k) => v + (tc[k] * (0.85 + n2 * 0.3) - v) * tt); }
        if (info.ter === 1) c = [0.05, 0.1, 0.11]; else if (info.ter === 2) c = [0.08, 0.03, 0.02];
        // nearby-to-border darkening so the playable area reads clearly
        if (info.open < 4) c = c.map((v) => v * (0.55 + 0.1 * info.open));
      }
      col[p] = c[0]; col[p + 1] = c[1]; col[p + 2] = c[2];
      pos[p] = x; pos[p + 1] = 0; pos[p + 2] = y; nor[p] = 0; nor[p + 1] = 1; nor[p + 2] = 0; p += 3;
    }
    const idx = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = y * (nx + 1) + x, b = a + 1, c2 = a + nx + 1, d = c2 + 1; idx.push(a, c2, b, b, c2, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(idx);
    // uv is derived in the shader from world position; supply a dummy
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((nx + 1) * (ny + 1) * 2), 2));
    const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = !G.lowfx; mesh.frustumCulled = true;
    group.add(mesh);
  }
  // town cobbles overlay
  {
    const ctex = cobbleTexture();
    const geo = new THREE.PlaneGeometry(TOWN.x1 - TOWN.x0 + 1, TOWN.y1 - TOWN.y0 + 1); geo.rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({ map: ctex, color: 0xa6a4b6, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    ctex.repeat.set((TOWN.x1 - TOWN.x0 + 1) / 8, (TOWN.y1 - TOWN.y0 + 1) / 8);
    const plane = new THREE.Mesh(geo, m); plane.position.set((TOWN.x0 + TOWN.x1 + 1) / 2, 0.01, (TOWN.y0 + TOWN.y1 + 1) / 2); plane.receiveShadow = !G.lowfx; group.add(plane);
    // dirt patches & plaza ring colour via vertex tint plane
    const ring = new THREE.Mesh(new THREE.RingGeometry(5, 9, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6a5a48, transparent: true, opacity: 0.35, depthWrite: false }));
    ring.position.set(160, 0.03, 481); group.add(ring);
  }
  // water & lava
  const mk = (cell) => {
    const pos = [], idx = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map.terrain[y * W + x] === cell) { const b = pos.length / 3; pos.push(x, 0, y, x + 1, 0, y, x, 0, y + 1, x + 1, 0, y + 1); idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  };
  const wg = mk(1);
  if (wg) {
    R.waterMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uFog: { value: new THREE.Color(0x14262a) } },
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `uniform float uTime; varying vec3 vP;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec2 p=vP.xz*0.35; float a=n(p+vec2(uTime*0.15,uTime*0.08)); float b=n(p*2.3-vec2(uTime*0.2,uTime*0.11)); float w=a*0.6+b*0.4;
          vec3 base=mix(vec3(0.03,0.08,0.09),vec3(0.07,0.2,0.2),w); float sp=smoothstep(0.7,0.9,n(p*5.0+uTime*0.4))*0.5; base+=vec3(0.25,0.5,0.45)*sp; gl_FragColor=vec4(base,0.88);
          #include <tonemapping_fragment>
          #include <colorspace_fragment> }` });
    const m = new THREE.Mesh(wg, R.waterMat); m.position.y = -0.12; group.add(m);
  }
  const lg = mk(2);
  if (lg) {
    R.lavaMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `uniform float uTime; varying vec3 vP;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec2 p=vP.xz*0.4; float a=n(p+vec2(uTime*0.08,0.))+n(p*2.1-vec2(0.,uTime*0.1))*0.6; float cr=smoothstep(0.75,1.15,a);
          vec3 c=mix(vec3(1.4,0.45,0.06),vec3(0.18,0.05,0.03),cr); c+=vec3(0.8,0.3,0.0)*pow(max(0.,1.-cr),3.0); gl_FragColor=vec4(c,1.0); }`, toneMapped: false });
    const m = new THREE.Mesh(lg, R.lavaMat); m.position.y = -0.08; group.add(m);
    R.lavaLight = true;
  }
}

// ---------------------------------------------------------------- props
const NOSHADOW = new Set(['tallgrass', 'fern', 'reed_clump', 'lilypads', 'ash_pile', 'bones', 'mushroom_small', 'candle_cluster', 'campfire', 'driftwood', 'crab_shell']);
function buildProps() {
  const mats = propMaterials();
  const CH = 48;
  const buckets = new Map();
  const lamps = [];
  let missing = new Set();
  for (const pr of map.props) {
    const info = PROP_TYPES[pr.t];
    if (!info) { missing.add(pr.t); continue; }
    if (pr.t === 'brazier_big') continue;           // drawn dynamically (lit / snuffed) by fx.js
    const v = pr.v % (info.variants || 1);
    const key = `${(pr.x / CH) | 0},${(pr.y / CH) | 0}|${pr.t}|${v}`;
    let b = buckets.get(key); if (!b) buckets.set(key, b = { t: pr.t, v, list: [], cx: (pr.x / CH) | 0, cy: (pr.y / CH) | 0 });
    b.list.push(pr);
    if (info.hasLights || pr.t === 'lantern_post' || pr.t === 'brazier' || pr.t === 'wisp_pole' || pr.t === 'lamp_tower' || pr.t === 'brazier_big' || pr.t === 'shrine' || pr.t === 'fountain' || pr.t === 'campfire') lamps.push(pr);
  }
  if (missing.size) console.warn('missing prop types', [...missing]);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const grp = new THREE.Group(); R.scene.add(grp); R.propGroup = grp;
  for (const b of buckets.values()) {
    const g = getPropGeometry(b.t, b.v);
    if (!g || !g.lit) continue;
    const n = b.list.length;
    const mesh = new THREE.InstancedMesh(g.lit, mats.lit, n);
    const glow = g.glow ? new THREE.InstancedMesh(g.glow, mats.glow, n) : null;
    for (let i = 0; i < n; i++) {
      const p = b.list[i];
      pos.set(p.x, 0, p.y); q.setFromAxisAngle(up, p.r); const s = p.s || 1; sc.set(s, s, s);
      m4.compose(pos, q, sc); mesh.setMatrixAt(i, m4); glow?.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); mesh.castShadow = !G.lowfx && !NOSHADOW.has(b.t); mesh.receiveShadow = !G.lowfx && !NOSHADOW.has(b.t);
    grp.add(mesh);
    if (glow) { glow.instanceMatrix.needsUpdate = true; glow.computeBoundingSphere(); grp.add(glow); }
  }
  installOcclusionCut(mats.lit); installOcclusionCut(mats.glow);
  // lamp positions for pooled lights
  R.lampPos = [];
  for (const pr of lamps) {
    const g = getPropGeometry(pr.t, pr.v % (PROP_TYPES[pr.t]?.variants || 1));
    const ls = g?.lights?.length ? g.lights : [{ x: 0, y: 2.6, z: 0, color: 0xffaa55, intensity: 1.4, distance: 14 }];
    const c = Math.cos(pr.r), s = Math.sin(pr.r);
    for (const l of ls.slice(0, 1)) R.lampPos.push({ x: pr.x + (l.x * c + l.z * s) * (pr.s || 1), y: (l.y || 2.5) * (pr.s || 1), z: pr.y + (-l.x * s + l.z * c) * (pr.s || 1), color: l.color ?? 0xffaa55, intensity: l.intensity ?? 1.4, distance: l.distance ?? 14 });
  }
}
const _vp = new THREE.Vector3();
export function updateLamps(dt) {
  const L = R.lampLights, tx = R.target.x, tz = R.target.z;
  if (!L.length || !R.lampPos.length) return;
  R.lampT = (R.lampT || 0) - dt;
  if (R.lampT > 0) { for (const l of L) if (l.userData.fl) l.intensity = l.userData.base * (0.9 + 0.1 * Math.sin(R.time * 9 + l.userData.ph)); return; }
  R.lampT = 0.3;
  const cand = [];
  for (const p of R.lampPos) { const d = (p.x - tx) ** 2 + (p.z - tz) ** 2; if (d < 28 * 28) cand.push([d, p]); }
  cand.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < L.length; i++) {
    const l = L[i], c = cand[i];
    if (!c) { l.intensity = 0; l.userData.fl = false; continue; }
    const p = c[1]; l.position.set(p.x, p.y, p.z); l.color.setHex(p.color); l.distance = Math.max(10, p.distance); l.userData = { base: p.intensity * 14, fl: true, ph: i * 1.7 }; l.intensity = l.userData.base;
  }
}
export function updateWorldAnim(dt) {
  R.time += dt;
  if (R.waterMat) R.waterMat.uniforms.uTime.value = R.time;
  if (R.lavaMat) R.lavaMat.uniforms.uTime.value = R.time;
  R.gradePass.uniforms.uTime.value = R.time;
}

// ---- "see-through" occluders: props that are in front of the hero within a screen-space ellipse are dither-faded
export const OCC = { uPP: { value: new THREE.Vector3(-9999, -9999, 0) }, uPR: { value: 100 } };
function installOcclusionCut(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPP = OCC.uPP; sh.uniforms.uPR = OCC.uPR;
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uPP; uniform float uPR;\nvoid main() {')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { vec2 dd = (gl_FragCoord.xy - uPP.xy) / uPR; float rr = length(dd * vec2(1.0, 1.35));
        if (rr < 1.0 && gl_FragCoord.z < uPP.z - 0.0016) { float fade = smoothstep(0.35, 1.0, rr); float nz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (nz > fade) discard; } }`);
  };
  mat.needsUpdate = true;
}
export function updateOcclusion(x, y) {
  const c = R.renderer.domElement; const pr = R.renderer.getPixelRatio();
  const p = project(x, y, 1.0);
  OCC.uPP.value.set(p[0] * pr, (c.clientHeight - p[1]) * pr, p[2] * 0.5 + 0.5);
  OCC.uPR.value = (c.clientHeight * pr / R.viewH) * 2.3;
}
