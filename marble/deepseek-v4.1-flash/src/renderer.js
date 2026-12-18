import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BEAT,
  Z_STEP,
  ACT_LEN,
  LANE_COUNT,
  TILE_HALF,
  HAZ_R,
  H_BOUNCE,
  R_MARBLE,
  laneX,
  clamp,
  lerp,
  hash3,
  mulberry32,
} from './sim.js';
import { THEMES, themeIndexForAct } from './themes.js';
import {
  makeTileAtlas,
  makeMarbleTexture,
  makeGlowTexture,
  makeRingTexture,
  makePuffTexture,
  makeStarTexture,
  makeFabricTexture,
  makeEnvTexture,
  mixHex,
  shade,
  rgba,
  TILE_ATLAS_COLS,
  TILE_ATLAS_ROWS,
  TILE_VARIANTS,
} from './textures.js';

export const WATER_Y = -2.15;
const TILE_W = 0.8;
const TILE_H = 0.16;
const TILE_D = 1.66;
const TOP_W = 0.74;
const TOP_D = 1.58;
const TAU = Math.PI * 2;

const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function hexColor(hex) {
  return new THREE.Color(hex);
}

function makeCellUVGeometry(w, h, col, row) {
  const geo = new THREE.PlaneGeometry(w, h);
  geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv;
  const u0 = col / TILE_ATLAS_COLS;
  const u1 = (col + 1) / TILE_ATLAS_COLS;
  const v0 = 1 - (row + 1) / TILE_ATLAS_ROWS;
  const v1 = 1 - row / TILE_ATLAS_ROWS;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, lerp(u0, u1, u), lerp(v0, v1, v));
  }
  uv.needsUpdate = true;
  return geo;
}

const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 pos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = pos.xyww;
}
`;

const SKY_FRAG = `
precision highp float;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uFog;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uStars;
uniform float uClouds;
varying vec3 vDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise2(p);
    p = p * 2.03 + vec2(3.1, 1.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float t = clamp(h * 5.2 + 0.025, 0.0, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(t, 0.58));
  if (h < 0.0) {
    col = mix(uHorizon, uFog, clamp(-h * 5.0, 0.0, 1.0));
  }
  vec3 sd = normalize(uSunDir);
  float sdr = max(dot(d, sd), 0.0);
  col += uSunColor * pow(sdr, 6.0) * 0.07;
  col += uSunColor * pow(sdr, 42.0) * 0.22;
  float disc = smoothstep(0.99905, 0.9996, sdr);
  col = mix(col, uSunColor * 1.5, disc * 0.96);

  if (h > -0.02) {
    vec2 cp = d.xz / (max(h, 0.0) + 0.24) * 1.4;
    cp.x += uTime * 0.012;
    cp.y -= uTime * 0.004;
    float f = fbm(cp * 1.55 + vec2(1.7, 4.2));
    float f2 = fbm(cp * 3.1 + vec2(7.1, 2.2));
    float band = smoothstep(0.54, 0.78, f * 0.76 + f2 * 0.24);
    band *= smoothstep(0.06, 0.22, h) * (1.0 - smoothstep(0.5, 0.95, h));
    vec3 cloudCol = mix(uHorizon, uSunColor, 0.52 + 0.36 * pow(sdr, 2.5)) * 1.03;
    col = mix(col, cloudCol, band * uClouds * 0.46);
  }

  if (uStars > 0.001) {
    vec2 sp = d.xz / (abs(d.y) + 0.42) * 22.0;
    vec2 cell = floor(sp);
    vec2 f = fract(sp) - 0.5;
    float rnd = hash21(cell + 1.7);
    vec2 jitter = vec2(hash21(cell + 11.0), hash21(cell + 23.0)) - 0.5;
    float star = smoothstep(0.972, 1.0, rnd) * smoothstep(0.22, 0.0, length(f + jitter * 0.4));
    float tw = 0.62 + 0.38 * sin(uTime * 2.1 + rnd * 90.0);
    col += vec3(0.86, 0.9, 1.0) * star * tw * uStars * smoothstep(0.06, 0.3, h) * 2.2;
  }

  float grain = hash21(gl_FragCoord.xy + 0.5) - 0.5;
  col += grain * 0.012;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const WATER_VERT = `
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const WATER_FRAG = `
precision highp float;
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uHi;
uniform vec3 uSpec;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFog;
uniform vec3 uCam;
varying vec3 vWorld;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.7);
  return fract(p.x * p.y);
}
float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}

vec2 waveGrad(vec2 p, float t) {
  vec2 g = vec2(0.0);
  vec2 d1 = normalize(vec2(1.0, 0.35));
  float p1 = dot(p, d1) * 0.82 + t * 0.9;
  g += d1 * cos(p1) * 0.05;
  vec2 d2 = normalize(vec2(-0.4, 1.0));
  float p2 = dot(p, d2) * 1.5 - t * 0.65;
  g += d2 * cos(p2) * 0.05;
  vec2 d3 = normalize(vec2(0.7, -0.8));
  float p3 = dot(p, d3) * 3.1 + t * 1.25;
  g += d3 * cos(p3) * 0.04;
  vec2 d4 = normalize(vec2(-0.8, -0.2));
  float p4 = dot(p, d4) * 5.3 - t * 1.7;
  g += d4 * cos(p4) * 0.03;
  return g;
}

void main() {
  vec2 p = vWorld.xz;
  vec2 g = waveGrad(p, uTime);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 V = normalize(uCam - vWorld);
  float fres = pow(1.0 - max(dot(n, V), 0.0), 2.4);

  float swell = noise2(p * 0.1 + vec2(uTime * 0.035, -uTime * 0.02));
  float swell2 = noise2(p * 0.24 - vec2(uTime * 0.05, 0.0));
  vec3 base = mix(uDeep, uShallow, smoothstep(0.24, 0.8, swell * 0.68 + swell2 * 0.32));
  float laneGlow = exp(-abs(p.x) * 0.08);
  base = mix(base, uShallow, laneGlow * 0.22);

  float dist = length(vWorld.xz - uCam.xz);
  float nearF = 1.0 - smoothstep(7.0, 46.0, dist);
  vec2 warp = vec2(noise2(p * 0.42 + vec2(uTime * 0.03, 0.0)), noise2(p * 0.42 + vec2(4.7, -uTime * 0.026))) - 0.5;

  float c1 = sin(p.x * 1.05 + p.y * 0.42 + uTime * 0.55 + 1.5 * sin(p.y * 0.34 - uTime * 0.24) + warp.x * 2.6);
  float c2 = sin(p.y * 1.24 - p.x * 0.34 - uTime * 0.42 + 1.25 * sin(p.x * 0.32 + uTime * 0.2) - warp.y * 2.3);
  float web = abs(c1 + c2 * 0.78 + 0.5 * sin((warp.x - warp.y) * 5.5 + uTime * 0.35));
  float caust = pow(smoothstep(0.6, 0.0, web), 3.0);
  base += uHi * caust * 0.14 * mix(0.32, 1.0, nearF);

  float streak = smoothstep(0.26, 0.0, abs(warp.x * 0.6 + warp.y * 0.5 + 0.16 * sin(p.x * 0.8 + p.y * 0.55 + uTime * 0.8)));
  base += uHi * streak * 0.075 * mix(0.2, 1.0, nearF);

  vec3 R = reflect(-V, n);
  vec3 sd = normalize(uSunDir);
  float rd = max(dot(R, sd), 0.0);
  float spec = pow(rd, 110.0);
  float glit = pow(rd, 640.0);
  base += uSpec * (spec * 0.16 + glit * 1.25);

  base = mix(base, uFog, fres * 0.24);
  base = mix(base, uFog, smoothstep(52.0, 165.0, dist));
  gl_FragColor = vec4(base, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const PARTICLE_VERT = `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
varying vec3 vColor;
varying float vAlpha;
uniform float uHeight;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uHeight / max(0.6, -mv.z);
  vColor = aColor;
  vAlpha = aAlpha;
}
`;

const PARTICLE_FRAG = `
precision highp float;
uniform sampler2D uMap;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 t = texture2D(uMap, gl_PointCoord);
  float a = t.a * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

class ParticleField {
  constructor(scene, map, max, additive, renderOrder = 5) {
    this.max = max;
    this.cursor = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.parts = [];
    for (let i = 0; i < max; i++) {
      this.parts.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, s0: 0.2, s1: 0.2, a0: 1, gravity: 0, drag: 0, r: 1, g: 1, b: 1 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.setDrawRange(0, max);
    this.uniforms = { uMap: { value: map }, uHeight: { value: 1400 } };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = renderOrder;
    scene.add(this.points);
  }

  emit(x, y, z, vx, vy, vz, life, s0, s1, color, opts = {}) {
    const p = this.parts[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    p.alive = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = life; p.maxLife = life;
    p.s0 = s0; p.s1 = s1;
    p.a0 = opts.alpha ?? 1;
    p.gravity = opts.gravity ?? 0;
    p.drag = opts.drag ?? 0;
    p.r = color.r; p.g = color.g; p.b = color.b;
  }

  update(dt) {
    const { parts, pos, col, size, alpha } = this;
    for (let i = 0; i < this.max; i++) {
      const p = parts[i];
      if (!p.alive) {
        alpha[i] = 0;
        size[i] = 0;
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        alpha[i] = 0;
        size[i] = 0;
        continue;
      }
      const u = 1 - p.life / p.maxLife;
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vz *= drag;
      p.vy = p.vy * drag + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const k = i * 3;
      pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z;
      col[k] = p.r; col[k + 1] = p.g; col[k + 2] = p.b;
      size[i] = lerp(p.s0, p.s1, u);
      const fadeIn = Math.min(1, u * 10 + 0.2);
      const fadeOut = 1 - smoothstep(0.55, 1, u);
      alpha[i] = p.a0 * fadeIn * fadeOut;
    }
    const geo = this.points.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aColor.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
  }

  clear() {
    for (const p of this.parts) p.alive = false;
    this.alpha.fill(0);
    this.size.fill(0);
    const geo = this.points.geometry;
    geo.attributes.aAlpha.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }
}

class RingPool {
  constructor(scene, map, max = 24, additive = false) {
    this.items = [];
    this.cursor = 0;
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < max; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 4;
      scene.add(mesh);
      this.items.push({ mesh, active: false, life: 0, maxLife: 0, s0: 1, s1: 2, a0: 1, y: 0 });
    }
  }

  spawn(x, y, z, color, s0, s1, life, alpha = 0.8) {
    const it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    it.active = true;
    it.life = life;
    it.maxLife = life;
    it.s0 = s0;
    it.s1 = s1;
    it.a0 = alpha;
    it.mesh.position.set(x, y, z);
    it.mesh.scale.setScalar(s0);
    it.mesh.material.color.copy(color);
    it.mesh.material.opacity = alpha;
    it.mesh.visible = true;
  }

  update(dt) {
    for (const it of this.items) {
      if (!it.active) continue;
      it.life -= dt;
      if (it.life <= 0) {
        it.active = false;
        it.mesh.visible = false;
        continue;
      }
      const u = 1 - it.life / it.maxLife;
      const e = 1 - Math.pow(1 - u, 2.2);
      it.mesh.scale.setScalar(lerp(it.s0, it.s1, e));
      it.mesh.material.opacity = it.a0 * (1 - smoothstep(0.25, 1, u));
    }
  }

  clear() {
    for (const it of this.items) {
      it.active = false;
      it.mesh.visible = false;
    }
  }
}

function makeSceneNode(geo, mat, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (opts.x !== undefined) m.position.x = opts.x;
  if (opts.y !== undefined) m.position.y = opts.y;
  if (opts.z !== undefined) m.position.z = opts.z;
  if (opts.rx) m.rotation.x = opts.rx;
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rz) m.rotation.z = opts.rz;
  if (opts.sx !== undefined || opts.sy !== undefined || opts.sz !== undefined) {
    m.scale.set(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
  }
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  return m;
}

function detectSoftwareGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /swiftshader|llvmpipe|softpipe|software/i.test(name);
  } catch (e) {
    return false;
  }
}

function bakeGroup(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const remove = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    const src = o.geometry;
    const geo = src.index ? src.toNonIndexed() : src.clone();
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    geo.applyMatrix4(m);
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.morphAttributes = {};
    const key = o.material.uuid;
    let b = buckets.get(key);
    if (!b) {
      b = { material: o.material, geos: [] };
      buckets.set(key, b);
    }
    b.geos.push(geo);
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  for (const b of buckets.values()) {
    const merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
    if (!merged) continue;
    if (b.geos.length > 1) b.geos.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, b.material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
  }
  return group;
}

function triGeometry(a, b, c) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
  geo.computeVertexNormals();
  return geo;
}

function makeFrondGeometry(len, width, lift, droop) {
  const segs = 8;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * len;
    const y = lift * Math.sin(t * Math.PI * 0.62) - droop * t * t * t;
    const w = width * Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), 0.62)) * (1 - 0.22 * t) + 0.012;
    const fold = w * 0.4;
    pos.push(x, y, -w, x, y + fold, 0, x, y, w);
    uv.push(t, 0, t, 0.5, t, 1);
    if (i < segs) {
      const a = i * 3;
      idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export class GameRenderer {
  constructor(canvas, seed, opts = {}) {
    this.canvas = canvas;
    this.seed = seed;
    this.film = !!opts.film;
    const forcedQuality = opts.quality;
    const softwareGL = detectSoftwareGL();
    const lite = forcedQuality === 'low' || (forcedQuality !== 'high' && softwareGL);
    this.lite = lite;
    this.quality = lite ? 'low' : 'high';
    this.gpu = softwareGL ? 'software' : 'hardware';

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: false, powerPreference: 'high-performance', stencil: false });
    this.renderer = renderer;
    renderer.setPixelRatio(this.pixelRatio());
    renderer.shadowMap.enabled = !lite;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.autoClear = true;

    const scene = new THREE.Scene();
    this.scene = scene;
    scene.fog = new THREE.Fog(0xf1d5b1, 20, 140);

    this.camera = new THREE.PerspectiveCamera(39, 1, 0.1, 700);
    this.camera.position.set(0, 5, -6);

    // Environment lighting for glazed materials.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = makeEnvTexture();
    const envRT = pmrem.fromEquirectangular(envTex);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.7;
    envTex.dispose();
    pmrem.dispose();

    this.tex = {
      marble: makeMarbleTexture(),
      glow: makeGlowTexture(128),
      ring: makeRingTexture(256),
      puff: makePuffTexture(64),
      star: makeStarTexture(128),
    };
    this.tex.marble.anisotropy = renderer.capabilities.getMaxAnisotropy();

    this.atlasCache = new Map();
    this.blockMatCache = new Map();
    this.topMatCache = new Map();
    this.fabricCache = new Map();
    this.matCache = new Map();
    this.propTemplates = new Map();
    this.islandTemplates = new Map();
    this.hazardTemplates = {};
    this.pearlTemplate = null;

    this.tileBlockGeo = new RoundedBoxGeometry(TILE_W, TILE_H, TILE_D, 3, 0.04);
    this.topGeos = [];
    for (let v = 0; v < TILE_VARIANTS; v++) {
      this.topGeos.push(makeCellUVGeometry(TOP_W, TOP_D, v % TILE_ATLAS_COLS, Math.floor(v / TILE_ATLAS_COLS)));
    }

    this.buildLights();
    this.buildSkyAndWater();
    this.buildPools();
    this.buildMarble();
    this.buildGuide();

    this.rows = new Map();
    this.debris = [];
    this.sites = [];
    this.siteIndex = 0;
    this.nextSiteZ = -22;
    this.siteRng = mulberry32((seed ^ 0x51f15e) >>> 0);

    this.clock = 0;
    this.simTime = 0;
    this.frozenZ = 0;
    this.camZ = 0;
    this.camX = 0;
    this.lookX = 0;
    this.impact = 0;
    this.squash = 0;
    this.shake = 0;
    this.death = null;
    this.trailTimer = 0;
    this.mixInfo = { from: 0, to: 0, t: 0 };
    this.mix = this.makeMix(0, 0, 0);
    this.intro = 0;
    this.guideVisible = false;
    this.guideTarget = 0;
    this.guideMix = 0;
    this.sfxQueue = [];
    this.lastX = 0;
    this.lastZ = 0;
    this.marblePrev = new THREE.Vector3();
    this.resize();
  }

  pixelRatio() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return this.lite ? Math.min(dpr, 1) * 0.74 : dpr;
  }

  getTheme(i) {
    return THEMES[i];
  }

  getAtlas(ti) {
    let a = this.atlasCache.get(ti);
    if (!a) {
      a = makeTileAtlas(THEMES[ti]);
      a.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      this.atlasCache.set(ti, a);
    }
    return a;
  }

  getBlockMat(ti, variant) {
    const key = `${ti}:${variant}`;
    let m = this.blockMatCache.get(key);
    if (!m) {
      const theme = THEMES[ti];
      m = this.lite
        ? new THREE.MeshStandardMaterial({
            color: hexColor(theme.tileBases[variant]),
            roughness: 0.42,
            metalness: 0.0,
            envMapIntensity: 0.6,
          })
        : new THREE.MeshPhysicalMaterial({
            color: hexColor(theme.tileBases[variant]),
            roughness: 0.38,
            metalness: 0.0,
            clearcoat: 0.45,
            clearcoatRoughness: 0.28,
            envMapIntensity: 0.65,
          });
      this.blockMatCache.set(key, m);
    }
    return m;
  }

  getTopMat(ti) {
    let m = this.topMatCache.get(ti);
    if (!m) {
      m = this.lite
        ? new THREE.MeshStandardMaterial({
            map: this.getAtlas(ti),
            roughness: 0.34,
            metalness: 0.0,
            envMapIntensity: 0.5,
          })
        : new THREE.MeshPhysicalMaterial({
            map: this.getAtlas(ti),
            roughness: 0.27,
            metalness: 0.0,
            clearcoat: 0.62,
            clearcoatRoughness: 0.16,
            envMapIntensity: 0.55,
          });
      this.topMatCache.set(ti, m);
    }
    return m;
  }

  getFabric(ti) {
    let t = this.fabricCache.get(ti);
    if (!t) {
      t = makeFabricTexture(THEMES[ti].env.fabric);
      this.fabricCache.set(ti, t);
    }
    return t;
  }

  mat(color, opts = {}) {
    const key = `${color}|${opts.flat ?? true}|${opts.rough ?? 0.85}|${opts.metal ?? 0}|${opts.emissive ?? 0}|${opts.map ? 'm' : ''}`;
    let m = this.matCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: hexColor(color),
        roughness: opts.rough ?? 0.85,
        metalness: opts.metal ?? 0,
        flatShading: opts.flat ?? true,
        emissive: opts.emissive ? hexColor(color) : new THREE.Color(0),
        emissiveIntensity: opts.emissive ?? 0,
      });
      this.matCache.set(key, m);
    }
    return m;
  }

  buildLights() {
    const scene = this.scene;
    this.hemi = new THREE.HemisphereLight(0xc9ecff, 0xc58a58, 0.95);
    scene.add(this.hemi);

    this.keyLight = new THREE.DirectionalLight(0xffe8c2, 3.2);
    this.keyLight.castShadow = !this.lite;
    this.keyLight.shadow.mapSize.set(this.lite ? 1024 : 2048, this.lite ? 1024 : 2048);
    const sc = this.keyLight.shadow.camera;
    sc.left = -9;
    sc.right = 9;
    sc.top = 10;
    sc.bottom = -9;
    sc.near = 1;
    sc.far = 48;
    this.keyLight.shadow.bias = -0.0006;
    this.keyLight.shadow.normalBias = 0.035;
    scene.add(this.keyLight);
    scene.add(this.keyLight.target);

    this.fillLight = new THREE.DirectionalLight(0xffd6a4, 0.42);
    scene.add(this.fillLight);
    scene.add(this.fillLight.target);
  }

  buildSkyAndWater() {
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color('#2477ad') },
        uHorizon: { value: new THREE.Color('#f8e2bd') },
        uFog: { value: new THREE.Color('#f1d5b1') },
        uSunColor: { value: new THREE.Color('#fff2d2') },
        uSunDir: { value: new THREE.Vector3(-0.55, 0.26, 0.8) },
        uTime: { value: 0 },
        uStars: { value: 0 },
        uClouds: { value: 0.5 },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 28), skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -100;
    this.scene.add(this.sky);

    const waterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color('#0c5b73') },
        uShallow: { value: new THREE.Color('#1fa5ab') },
        uHi: { value: new THREE.Color('#c4f5e6') },
        uSpec: { value: new THREE.Color('#fff2cf') },
        uSunDir: { value: new THREE.Vector3(-0.55, 0.26, 0.8) },
        uSunColor: { value: new THREE.Color('#fff2d2') },
        uFog: { value: new THREE.Color('#f1d5b1') },
        uCam: { value: new THREE.Vector3() },
      },
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      fog: false,
    });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), waterMat);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.set(0, WATER_Y, 200);
    this.water.renderOrder = -10;
    this.scene.add(this.water);
    this.waterAnchor = 200;
  }

  buildPools() {
    this.sparks = new ParticleField(this.scene, this.tex.glow, 520, true, 6);
    this.puffs = new ParticleField(this.scene, this.tex.puff, 520, false, 5);
    this.rings = new RingPool(this.scene, this.tex.ring, 28, false);
    this.glowRings = new RingPool(this.scene, this.tex.ring, 16, true);

    const N = 150;
    this.ambient = { n: N, data: [], pos: new Float32Array(N * 3), col: new Float32Array(N * 3), phase: new Float32Array(N) };
    for (let i = 0; i < N; i++) {
      this.ambient.data.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seed: i * 19.37 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.ambient.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.ambient.col, 3));
    this.ambientMat = new THREE.PointsMaterial({
      size: 0.17,
      map: this.tex.glow,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      vertexColors: true,
      sizeAttenuation: true,
      blending: THREE.NormalBlending,
      alphaTest: 0.01,
    });
    this.ambientPoints = new THREE.Points(geo, this.ambientMat);
    this.ambientPoints.frustumCulled = false;
    this.ambientPoints.renderOrder = 3;
    this.scene.add(this.ambientPoints);
    this.ambientInit = false;
  }

  buildMarble() {
    const group = new THREE.Group();
    const mat = this.lite
      ? new THREE.MeshStandardMaterial({
          map: this.tex.marble,
          roughness: 0.16,
          metalness: 0.05,
          envMapIntensity: 1.0,
        })
      : new THREE.MeshPhysicalMaterial({
          map: this.tex.marble,
          roughness: 0.11,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          envMapIntensity: 1.1,
        });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(R_MARBLE, this.lite ? 28 : 48, this.lite ? 20 : 32), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    group.add(mesh);
    this.scene.add(group);
    this.marble = {
      group,
      mesh,
      mat,
      x: 0,
      y: R_MARBLE,
      z: 0,
      spinX: 0,
      spinZ: 0,
    };
  }

  buildGuide() {
    const mat = new THREE.MeshBasicMaterial({
      map: this.tex.ring,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      color: new THREE.Color('#ffe8b0'),
      blending: THREE.NormalBlending,
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.renderOrder = 7;
    this.scene.add(mesh);
    this.guide = mesh;
  }

  // ------------------------------------------------------------------ themes

  makeMix(from, to, t) {
    const A = THEMES[from];
    const B = THEMES[to];
    const C = (key) => new THREE.Color(mixHex(A[key], B[key], t));
    const V = (key) => {
      const a = A[key];
      const b = B[key];
      return new THREE.Vector3(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)).normalize();
    };
    return {
      skyTop: C('skyTop'),
      skyHorizon: C('skyHorizon'),
      fog: C('fog'),
      sunColor: C('sunColor'),
      skySunDir: V('skySunDir'),
      lightDir: V('lightDir'),
      sunIntensity: lerp(A.sunIntensity, B.sunIntensity, t),
      lightColor: C('lightColor'),
      hemiSky: C('hemiSky'),
      hemiGround: C('hemiGround'),
      hemiIntensity: lerp(A.hemiIntensity, B.hemiIntensity, t),
      fillColor: C('fillColor'),
      fillIntensity: lerp(A.fillIntensity, B.fillIntensity, t),
      waterDeep: C('waterDeep'),
      waterShallow: C('waterShallow'),
      waterHi: C('waterHi'),
      waterSpec: C('waterSpec'),
      stars: lerp(A.stars, B.stars, t),
      clouds: lerp(A.clouds, B.clouds, t),
      exposure: lerp(A.exposure, B.exposure, t),
      particleColor: C('particleColor'),
      particleColor2: C('particleColor2'),
      mixA: A,
      mixB: B,
      mixT: t,
    };
  }

  computeThemeMix(rowFloat) {
    const rf = Math.max(0, rowFloat);
    const a = Math.floor(rf / ACT_LEN);
    const local = rf - a * ACT_LEN;
    const W = 3.2;
    if (local < W && a > 0) {
      const from = themeIndexForAct(a - 1, this.seed);
      const to = themeIndexForAct(a, this.seed);
      const t = smoothstep(0, 1, (local + W) / (2 * W));
      return { from, to, t };
    }
    if (local > ACT_LEN - W) {
      const from = themeIndexForAct(a, this.seed);
      const to = themeIndexForAct(a + 1, this.seed);
      const t = smoothstep(0, 1, (local - (ACT_LEN - W)) / (2 * W));
      return { from, to, t };
    }
    const ti = themeIndexForAct(a, this.seed);
    return { from: ti, to: ti, t: 0 };
  }

  applyTheme(mix) {
    const u = this.sky.material.uniforms;
    u.uTop.value.copy(mix.skyTop);
    u.uHorizon.value.copy(mix.skyHorizon);
    u.uFog.value.copy(mix.fog);
    u.uSunColor.value.copy(mix.sunColor);
    u.uSunDir.value.copy(mix.skySunDir);
    u.uStars.value = mix.stars;
    u.uClouds.value = mix.clouds;

    const w = this.water.material.uniforms;
    w.uDeep.value.copy(mix.waterDeep);
    w.uShallow.value.copy(mix.waterShallow);
    w.uHi.value.copy(mix.waterHi);
    w.uSpec.value.copy(mix.waterSpec);
    w.uSunDir.value.copy(mix.skySunDir);
    w.uSunColor.value.copy(mix.sunColor);
    w.uFog.value.copy(mix.fog);

    this.scene.fog.color.copy(mix.fog);
    this.renderer.toneMappingExposure = mix.exposure;

    this.keyLight.color.copy(mix.lightColor);
    this.keyLight.intensity = mix.sunIntensity;
    this.fillLight.color.copy(mix.fillColor);
    this.fillLight.intensity = mix.fillIntensity;
    this.hemi.color.copy(mix.hemiSky);
    this.hemi.groundColor.copy(mix.hemiGround);
    this.hemi.intensity = mix.hemiIntensity;
  }

  // ------------------------------------------------------------------- reset

  reset(sim) {
    this.seed = sim.seed;
    this.sim = sim;
    this.gen = sim.gen;
    this.death = null;
    this.debris.forEach((d) => this.scene.remove(d.obj));
    this.debris = [];
    for (const vis of this.rows.values()) this.scene.remove(vis.group);
    this.rows.clear();
    this.sparks.clear();
    this.puffs.clear();
    this.rings.clear();
    this.glowRings.clear();
    this.sites.forEach((s) => this.scene.remove(s.group));
    this.sites = [];
    this.siteIndex = 0;
    this.nextSiteZ = -24;
    this.siteRng = mulberry32((this.seed ^ 0x51f15e) >>> 0);
    this.ambientInit = false;

    this.clock = 0;
    this.simTime = 0;
    this.camZ = 0;
    this.camX = 0;
    this.lookX = 0;
    this.intro = 1;
    this.impact = 0;
    this.shake = 0;
    this.trailTimer = 0;

    const m = this.marble;
    m.x = sim.x;
    m.y = R_MARBLE;
    m.z = 0;
    this.marblePrev.set(sim.x, R_MARBLE, 0);
    m.group.position.set(sim.x, R_MARBLE, 0);
    m.group.rotation.set(0, 0, 0);
    m.mesh.rotation.set(0, 0, 0);
    m.group.scale.setScalar(1);
    m.group.visible = true;

    const mm = this.computeThemeMix(0);
    this.mixInfo = mm;
    this.mix = this.makeMix(mm.from, mm.to, mm.t);
    this.applyTheme(this.mix);

    this.syncRows();
    this.updateScenery(0, true);
    this.updateAmbient(0, true);
  }

  // ------------------------------------------------------------------- rows

  createRowVisual(rowIdx) {
    const row = this.gen.getRow(rowIdx);
    const act = Math.floor(rowIdx / ACT_LEN);
    const ti = themeIndexForAct(act, this.seed);
    const group = new THREE.Group();
    group.position.set(0, 0, rowIdx * Z_STEP);
    const vis = { index: rowIdx, group, tiles: [], hazards: [], pearl: null, pearlCollected: false, ti, act, collapsed: false };

    const allPresent = row.tiles === 0b11111;
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      if (!(row.tiles & (1 << lane))) continue;
      const variant = (hash3(this.seed, rowIdx, lane) + lane) % TILE_VARIANTS;
      const tg = new THREE.Group();
      tg.position.x = laneX(lane);
      const block = makeSceneNode(this.tileBlockGeo, this.getBlockMat(ti, variant), { y: -TILE_H / 2, cast: true, receive: true });
      const top = makeSceneNode(this.topGeos[variant], this.getTopMat(ti), { y: 0.003, cast: false, receive: true });
      tg.add(block, top);
      // Edge lantern posts on calmer rows add vertical rhythm and parallax.
      const edge = lane === 0 || lane === 4;
      if (edge && allPresent && (rowIdx + this.seed) % 4 === 0) {
        const side = lane === 0 ? -1 : 1;
        tg.add(this.makePost(ti, side));
      }
      group.add(tg);
      vis.tiles.push({ group: tg, lane, variant });
    }

    for (const h of row.hazards) {
      const hg = this.makeHazard(h);
      hg.position.x = h.x;
      group.add(hg);
      vis.hazards.push({ group: hg, data: h, phase: (hash3(this.seed, rowIdx, h.lane + 10) % 1000) / 1000 * TAU });
    }

    if (row.pearl) {
      const pg = this.makePearl();
      pg.position.set(row.pearl.x, 0.82, 0);
      group.add(pg);
      vis.pearl = pg;
    }

    this.scene.add(group);
    this.rows.set(rowIdx, vis);
    return vis;
  }

  syncRows() {
    if (!this.sim) return;
    const sim = this.sim;
    const base = sim.alive ? sim.row : Math.max(0, sim.row);
    const last = base + (this.lite ? 8 : 10);
    for (let r = Math.max(0, base - 1); r <= last; r++) {
      if (!this.rows.has(r)) this.createRowVisual(r);
    }
    // Remove rows well behind (in case collapse was missed).
    for (const [idx, vis] of this.rows) {
      if (idx < base - 2) {
        this.scene.remove(vis.group);
        this.rows.delete(idx);
      }
    }
  }

  makePost(ti, side) {
    const env = THEMES[ti].env;
    const g = new THREE.Group();
    const brass = this.mat(env.lantern, { flat: false, rough: 0.4, metal: 0.55 });
    const poleMat = this.mat(mixHex(env.stone, '#3b2414', 0.45), { flat: true, rough: 0.65, metal: 0.2 });
    const pole = makeSceneNode(new THREE.CylinderGeometry(0.032, 0.045, 1.75, 6), poleMat, { x: side * 0.3, y: 0.875, cast: true, receive: false });
    const arm = makeSceneNode(new THREE.BoxGeometry(0.3, 0.045, 0.045), poleMat, { x: side * 0.39, y: 1.72, cast: true, receive: false });
    const cap = makeSceneNode(new THREE.ConeGeometry(0.11, 0.12, 6), brass, { x: side * 0.5, y: 1.63, cast: false, receive: false });
    const lamp = makeSceneNode(new THREE.IcosahedronGeometry(0.085, 1), this.mat(env.lantern, { flat: false, rough: 0.4, emissive: 1.5 }), { x: side * 0.5, y: 1.5, cast: false, receive: false });
    g.add(pole, arm, cap, lamp);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.glow, color: hexColor(env.lantern), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.set(side * 0.5, 1.5, 0);
    glow.scale.setScalar(0.75);
    g.add(glow);
    return g;
  }

  makeHazard(h) {
    const root = new THREE.Group();
    root.userData.kind = h.kind;
    root.userData.amp = h.amp || 0;
    root.userData.period = h.period || 2;
    root.userData.tLand = h.tLand || 0;
    root.userData.baseX = h.x;
    const darkMat = this.mat('#3c221a', { flat: true, rough: 0.38, metal: 0.65 });
    const spikeMat = this.mat('#5a2c1f', { flat: true, rough: 0.34, metal: 0.72 });
    const brassMat = this.mat('#d7a441', { flat: false, rough: 0.32, metal: 0.8 });
    const coreMat = this.mat('#ff7a45', { flat: false, rough: 0.35, emissive: 1.9 });
    const ringMat = new THREE.MeshBasicMaterial({ color: hexColor('#ff8b58'), transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
    const glowMat = new THREE.SpriteMaterial({ map: this.tex.glow, color: hexColor('#ff8a50'), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.02, 6, 40), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.035;
    ring.renderOrder = 3;
    root.add(ring);
    root.userData.ring = ring;
    root.userData.ringMat = ringMat;

    if (h.kind === 'lantern') {
      const core = new THREE.Group();
      const bowl = makeSceneNode(new THREE.SphereGeometry(0.24, 10, 8), darkMat, { y: 0, cast: true, receive: false, sy: 0.86 });
      const coal = makeSceneNode(new THREE.IcosahedronGeometry(0.19, 1), coreMat, { y: 0.08, cast: false, receive: false });
      core.add(bowl, coal);
      const dirs = [];
      for (const s of [-1, 1]) {
        dirs.push(new THREE.Vector3(0, -0.7, s).normalize());
        dirs.push(new THREE.Vector3(s, -0.5, 0).normalize());
        dirs.push(new THREE.Vector3(s, -0.1, s).normalize());
        dirs.push(new THREE.Vector3(0, 0.75, s).normalize());
        dirs.push(new THREE.Vector3(s, 0.55, 0).normalize());
      }
      for (const dir of dirs) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 5), spikeMat);
        cone.position.copy(dir).multiplyScalar(0.25);
        cone.quaternion.setFromUnitVectors(UP, dir);
        cone.castShadow = true;
        core.add(cone);
      }
      bakeGroup(core);
      const glow = new THREE.Sprite(glowMat);
      glow.scale.setScalar(1.25);
      core.add(glow);
      core.position.y = 0.52;
      root.add(core);
      root.userData.core = core;

      // Chain of small brass links reaches up out of frame.
      const chainMat = this.mat('#b98a3e', { flat: false, rough: 0.4, metal: 0.75 });
      const chain = new THREE.Group();
      for (let i = 0; i < 7; i++) {
        chain.add(makeSceneNode(new THREE.TorusGeometry(0.055, 0.014, 5, 10), chainMat, { y: 0.98 + i * 0.17, cast: false, receive: false, rx: i % 2 ? Math.PI / 2 : 0, ry: i % 2 ? 0 : Math.PI / 2 }));
      }
      chain.add(makeSceneNode(new THREE.TorusGeometry(0.11, 0.022, 6, 14), brassMat, { y: 2.22, cast: false, receive: false, rx: Math.PI / 2 }));
      root.add(chain);
      bakeGroup(chain);
      root.userData.chainTop = 2.2;
      ring.visible = false;
      ringMat.opacity = 0;
    } else {
      const scale = h.kind === 'sweeper' ? 1.28 : 1.0;
      const core = new THREE.Group();
      const body = makeSceneNode(new THREE.IcosahedronGeometry(0.17, 1), darkMat, { cast: true, receive: false });
      const inner = makeSceneNode(new THREE.IcosahedronGeometry(0.13, 1), coreMat, { cast: false, receive: false, sx: 1.06, sy: 1.06, sz: 1.06 });
      core.add(body, inner);
      const dirs = [
        new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
        new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(1, 1, 1), new THREE.Vector3(-1, 1, 1), new THREE.Vector3(1, -1, 1), new THREE.Vector3(-1, -1, 1),
        new THREE.Vector3(1, 1, -1), new THREE.Vector3(-1, 1, -1), new THREE.Vector3(1, -1, -1), new THREE.Vector3(-1, -1, -1),
      ];
      for (const d of dirs) {
        const dir = d.clone().normalize();
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.31, 5), spikeMat);
        cone.position.copy(dir).multiplyScalar(0.24);
        cone.quaternion.setFromUnitVectors(UP, dir);
        cone.castShadow = true;
        core.add(cone);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 5), coreMat);
        tip.position.copy(dir).multiplyScalar(0.39);
        tip.quaternion.copy(cone.quaternion);
        core.add(tip);
      }
      if (h.kind === 'sweeper') {
        const r1 = makeSceneNode(new THREE.TorusGeometry(0.31, 0.035, 6, 22), brassMat, { cast: true, receive: false });
        const r2 = makeSceneNode(new THREE.TorusGeometry(0.31, 0.035, 6, 22), brassMat, { cast: true, receive: false, rx: Math.PI / 2 });
        core.add(r1, r2);
      }
      bakeGroup(core);
      const glow = new THREE.Sprite(glowMat);
      glow.scale.setScalar(h.kind === 'sweeper' ? 1.45 : 1.05);
      core.add(glow);
      core.scale.setScalar(scale);
      core.position.y = 0.4 * scale;
      root.add(core);
      root.userData.core = core;
    }
    return root;
  }

  makePearl() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: hexColor('#ffc24a'),
      roughness: 0.22,
      metalness: 0.35,
      emissive: hexColor('#ff9f24'),
      emissiveIntensity: 1.0,
    });
    const orb = makeSceneNode(new THREE.IcosahedronGeometry(0.155, 1), mat, { cast: true, receive: false });
    const ring = makeSceneNode(new THREE.TorusGeometry(0.24, 0.018, 6, 26), this.mat('#ffe29a', { flat: false, rough: 0.3, metal: 0.6, emissive: 0.6 }), { cast: false, receive: false, rx: Math.PI / 2.6 });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.glow, color: hexColor('#ffd36e'), transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.setScalar(0.78);
    g.add(orb, ring, glow);
    g.userData.orb = orb;
    g.userData.ring = ring;
    g.userData.glow = glow;
    return g;
  }

  collapseRow(vis, force = 0) {
    if (!vis || vis.collapsed) return;
    vis.collapsed = true;
    vis.group.updateWorldMatrix(true, true);
    const theme = THEMES[vis.ti];
    const rng = this.siteRng;
    const pushDebris = (obj, kind, lane, delay) => {
      this.scene.attach(obj);
      const side = lane - 2;
      const d = {
        obj,
        kind,
        vx: side * (0.28 + rng() * 0.25) + (rng() - 0.5) * 0.7 + force * (rng() - 0.5) * 1.2,
        vy: 0.7 + rng() * 1.3 + force * 1.2,
        vz: -0.35 - rng() * 0.7,
        ax: (rng() - 0.5) * 4.2,
        ay: (rng() - 0.5) * 3.6,
        az: (rng() - 0.5) * 4.2,
        delay,
        age: 0,
        splashed: false,
        radius: kind === 'tile' ? 0.36 : 0.2,
        splashColor: theme.waterHi,
        originX: obj.position.x,
      };
      this.debris.push(d);
    };

    vis.tiles.forEach((t, i) => {
      if (!t.group.parent) return;
      const delay = Math.abs(t.lane - 2) * 0.028 + rng() * 0.045;
      // little dust breath before the tile drops
      if (i < 3) {
        const col = hexColor(theme.tileBases[t.variant % theme.tileBases.length]);
        for (let k = 0; k < 2; k++) {
          this.puffs.emit(t.group.position.x + (rng() - 0.5) * 0.4, 0.12, vis.index * Z_STEP + (rng() - 0.5) * 0.7, (rng() - 0.5) * 0.5, 0.3 + rng() * 0.4, (rng() - 0.5) * 0.4, 0.55 + rng() * 0.3, 0.2, 0.46, col, { gravity: -0.8, drag: 1.2, alpha: 0.45 });
        }
      }
      pushDebris(t.group, 'tile', t.lane, delay);
      t.fallen = true;
    });
    for (const h of vis.hazards) {
      if (h.group.parent) pushDebris(h.group, 'hazard', h.data.lane, 0.03 + rng() * 0.05);
    }
    if (vis.pearl && !vis.pearlCollected && vis.pearl.parent) {
      pushDebris(vis.pearl, 'pearl', 2, 0.02);
    }
    this.scene.remove(vis.group);
    this.rows.delete(vis.index);
  }

  collapseRowsBefore(rowIdx) {
    for (const [idx, vis] of Array.from(this.rows)) {
      if (idx < rowIdx) this.collapseRow(vis);
    }
  }

  // ----------------------------------------------------------------- events

  onSimEvents(events) {
    for (const ev of events) this.handleEvent(ev);
  }

  handleEvent(ev) {
    const mix = this.mix;
    if (ev.type === 'land') {
      this.impact = 1;
      this.squash = 1;
      this.shake = Math.max(this.shake, 0.035);
      const z = ev.row * Z_STEP;
      const themeCol = new THREE.Color(THEMES[this.themeAtRow(ev.row)].tileAccents[3]);
      this.rings.spawn(ev.x, 0.025, z, mix.skyHorizon.clone().lerp(themeCol, 0.25), 0.45, 1.5, 0.42, 0.72);
      const gold = new THREE.Color('#ffd98a');
      const ivory = new THREE.Color('#fff4de');
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + Math.random() * 0.6;
        const sp = 0.5 + Math.random() * 0.7;
        const c = i % 2 ? gold : ivory;
        this.sparks.emit(ev.x + Math.cos(a) * 0.15, 0.06, z + Math.sin(a) * 0.15, Math.cos(a) * sp, 0.7 + Math.random() * 0.9, Math.sin(a) * sp * 0.7, 0.36 + Math.random() * 0.2, 0.07, 0.015, c, { gravity: -2.2, drag: 1.8, alpha: 0.95 });
      }
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * TAU;
        const c = new THREE.Color(mix.skyHorizon);
        this.puffs.emit(ev.x + Math.cos(a) * 0.25, 0.05, z + Math.sin(a) * 0.25, Math.cos(a) * 0.6, 0.25 + Math.random() * 0.3, Math.sin(a) * 0.5, 0.42 + Math.random() * 0.2, 0.17, 0.42, c, { gravity: -0.4, drag: 1.6, alpha: 0.38 });
      }
      this.collapseRowsBefore(ev.row);
      this.sfxQueue.push({ type: 'land', row: ev.row, lane: ev.lane, near: ev.nearMiss });
    } else if (ev.type === 'pearl') {
      const vis = this.rows.get(ev.row);
      const p = vis && vis.pearl ? vis.pearl : null;
      const px = ev.x;
      const pz = ev.row * Z_STEP;
      const py = 0.85;
      if (p && !vis.pearlCollected) {
        vis.pearlCollected = true;
        p.visible = false;
      }
      const gold = new THREE.Color('#ffd36a');
      const pale = new THREE.Color('#fff2c8');
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * TAU;
        const b = (Math.random() - 0.3) * 1.2;
        const sp = 1.4 + Math.random() * 2.6;
        this.sparks.emit(px, py, pz, Math.cos(a) * Math.cos(b) * sp, Math.sin(b) * sp + 1.0, Math.sin(a) * Math.cos(b) * sp, 0.55 + Math.random() * 0.45, 0.13, 0.02, i % 3 === 0 ? pale : gold, { gravity: -3.4, drag: 1.2, alpha: 1 });
      }
      this.glowRings.spawn(px, 0.04, pz, gold, 0.4, 2.1, 0.55, 0.9);
      this.sfxQueue.push({ type: 'pearl', row: ev.row, lane: ev.lane });
    } else if (ev.type === 'nearMiss') {
      const pz = ev.row * Z_STEP;
      const coral = new THREE.Color('#ff9a62');
      const gold = new THREE.Color('#ffe1a0');
      for (let i = 0; i < 8; i++) {
        const s = i % 2 ? -1 : 1;
        this.sparks.emit(ev.x + s * 0.28, 0.26, pz + (Math.random() - 0.5) * 0.5, s * (0.6 + Math.random() * 1.1), 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 1.2, 0.38 + Math.random() * 0.25, 0.09, 0.02, i % 3 ? coral : gold, { gravity: -2.0, drag: 2.0, alpha: 0.95 });
      }
      this.sfxQueue.push({ type: 'nearMiss', row: ev.row });
    } else if (ev.type === 'death') {
      const theme = THEMES[this.themeAtRow(ev.row)];
      this.shake = 0.16;
      this.death = {
        reason: ev.reason,
        row: ev.row,
        age: 0,
        x: ev.x,
        y: R_MARBLE,
        z: ev.row * Z_STEP,
        vx: ev.reason === 'hazard' ? (ev.vx || 0) * 0.5 - Math.sign(ev.x || 1) * 1.4 : (ev.vx || 0) * 0.55,
        vy: ev.reason === 'hazard' ? 3.4 : -0.4,
        vz: ev.reason === 'hazard' ? -1.1 : 0.2,
        splashed: false,
        theme,
      };
      this.collapseRowsBefore(ev.row);
      if (ev.reason === 'hazard') {
        const coral = new THREE.Color('#ff8e58');
        const gold = new THREE.Color('#ffe2a8');
        for (let i = 0; i < 26; i++) {
          const a = Math.random() * TAU;
          const sp = 1.5 + Math.random() * 3.2;
          this.sparks.emit(ev.x, 0.5, ev.row * Z_STEP, Math.cos(a) * sp, 1.2 + Math.random() * 2.8, Math.sin(a) * sp * 0.8, 0.5 + Math.random() * 0.45, 0.15, 0.02, i % 2 ? coral : gold, { gravity: -7, drag: 0.8, alpha: 1 });
        }
      }
      this.sfxQueue.push({ type: 'death', reason: ev.reason });
    }
  }

  popSfx() {
    const q = this.sfxQueue;
    this.sfxQueue = [];
    return q;
  }

  themeAtRow(row) {
    return themeIndexForAct(Math.floor(Math.max(0, row) / ACT_LEN), this.seed);
  }

  // ----------------------------------------------------------------- update

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.viewW = w;
    this.viewH = h;
  }

  updateCamera(dt, sim) {
    const aspect = this.camera.aspect;
    const t = clamp((1.18 - aspect) / 0.62, 0, 1);
    const portrait = smoothstep(0, 1, t);
    let back = lerp(6.55, 11.8, portrait);
    let height = lerp(3.45, 7.2, portrait);
    let ahead = lerp(4.45, 4.25, portrait);
    let lookY = lerp(1.1, 2.0, portrait);
    let fov = lerp(44, 53, portrait);

    const intro = easeOutCubic(clamp(this.intro, 0, 1));
    back += intro * 1.8;
    height += intro * 1.1;

    const m = this.marble;
    const targetZ = sim.z;
    const settle = 1 - Math.exp(-dt * 9.5);
    this.camZ += (targetZ - this.camZ) * settle;
    const tx = m.x;
    this.camX += (tx - this.camX) * (1 - Math.exp(-dt * 6));
    this.lookX += (tx - this.lookX) * (1 - Math.exp(-dt * 5.5));

    const shake = this.shake;
    const sx = shake > 0.001 ? Math.sin(this.clock * 73.0) * shake : 0;
    const sy = shake > 0.001 ? Math.cos(this.clock * 61.0) * shake * 0.8 : 0;

    const cam = this.camera;
    cam.fov = fov;
    cam.updateProjectionMatrix();
    cam.position.set(this.camX * lerp(0.2, 0.12, portrait) + sx, height + sy, this.camZ - back);
    _v1.set(this.lookX * lerp(0.34, 0.16, portrait), lookY, this.camZ + ahead);
    cam.lookAt(_v1);
    cam.updateMatrixWorld();
    this.curFov = fov;
  }

  updateRows(dt, sim) {
    const t = sim.time;
    const visList = this.rows;
    for (const vis of visList.values()) {
      const rz = vis.index * Z_STEP;
      for (const h of vis.hazards) {
        const d = h.data;
        const group = h.group;
        const kind = group.userData.kind;
        const core = group.userData.core;
        const ring = group.userData.ring;
        const ringMat = group.userData.ringMat;
        if (kind === 'urchin') {
          if (core) {
            core.rotation.y = this.clock * 0.9 + h.phase;
            core.rotation.x = Math.sin(this.clock * 0.7 + h.phase) * 0.22;
            core.position.y = 0.4 + Math.sin(this.clock * 2.3 + h.phase) * 0.045;
          }
          if (ring) {
            const pulse = 0.5 + 0.5 * Math.sin(this.clock * 3.0 + h.phase);
            ring.scale.setScalar(0.94 + pulse * 0.12);
            if (ringMat) ringMat.opacity = 0.45 + pulse * 0.33;
          }
        } else {
          const amp = d.amp || 0.8;
          const w = TAU / (d.period || 2);
          const ph = w * (t - (d.tLand || 0));
          const dx = amp * Math.sin(ph);
          group.position.x = d.x + dx;
          if (kind === 'sweeper') {
            if (core) {
              core.rotation.z = -dx / 0.30;
              core.rotation.y += dt * 1.7;
              core.rotation.x = Math.sin(this.clock * 2.5 + h.phase) * 0.18;
              core.position.y = 0.51 + Math.abs(Math.sin(ph)) * 0.04;
            }
          } else {
            if (core) {
              core.rotation.z = Math.sin(ph) * 0.24;
              core.rotation.y = Math.sin(this.clock * 1.2 + h.phase) * 0.35;
            }
          }
        }
        void rz;
      }
      if (vis.pearl && !vis.pearlCollected) {
        const p = vis.pearl;
        p.position.y = 0.82 + Math.sin(this.clock * 2.4 + vis.index * 1.31) * 0.08;
        p.rotation.y = this.clock * 1.4 + vis.index;
        if (p.userData.orb) {
          p.userData.orb.rotation.x = this.clock * 0.8;
          p.userData.orb.rotation.z = this.clock * 0.6;
        }
        if (p.userData.ring) {
          p.userData.ring.rotation.z = this.clock * 0.9;
        }
        const gl = p.userData.glow;
        if (gl) gl.material.opacity = 0.28 + 0.1 * Math.sin(this.clock * 3 + vis.index);
      }
    }
  }

  updateMarble(dt, sim) {
    const m = this.marble;
    if (this.death) {
      const d = this.death;
      d.age += dt;
      if (d.reason === 'hazard') {
        if (!d.splashed) {
          d.vy -= 15 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.z += d.vz * dt;
          if (d.y < R_MARBLE && d.vy < 0) {
            d.y = R_MARBLE;
            if (d.age > 0.2) {
              // roll off the edge after the first bounce
              d.vx *= 0.5;
              d.vz = -0.8;
              d.vy = -1.5;
            } else {
              d.vy *= -0.35;
            }
          }
          m.group.position.set(d.x, d.y, d.z);
          m.mesh.rotation.x += dt * 9;
          m.mesh.rotation.z += dt * 5;
          const waterHit = d.y <= WATER_Y + 0.22 && d.vy < 0 && d.age > 0.32;
          if (waterHit || d.age > 1.0) {
            // if still above water, let it drop in
            if (!waterHit) {
              d.vy = -2.2;
              d.vz = -0.4;
              d.vx *= 0.4;
            } else {
              this.splash(d.x, d.z, 1.15, d.theme);
              d.splashed = true;
            }
          }
        } else {
          d.vy -= 12 * dt;
          d.y += d.vy * dt;
          d.x += d.vx * dt;
          d.z += d.vz * dt;
          m.group.position.set(d.x, d.y, d.z);
          m.mesh.rotation.x += dt * 7;
          if (d.y < WATER_Y - 2.5) m.group.visible = false;
        }
      } else {
        // gap fall
        if (!d.splashed) {
          d.vy -= 15 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.z += d.vz * dt;
          m.group.position.set(d.x, d.y, d.z);
          m.mesh.rotation.x += dt * 2.2;
          m.mesh.rotation.z -= dt * 3.2;
          if (d.y <= WATER_Y + 0.2) {
            this.splash(d.x, d.z, 1.2, d.theme);
            d.splashed = true;
          }
        } else {
          d.vy = Math.max(d.vy - 10 * dt, -4);
          d.y += d.vy * dt;
          d.x += d.vx * 0.3 * dt;
          m.group.position.set(d.x, d.y, d.z);
          if (d.y < WATER_Y - 2.5) m.group.visible = false;
        }
      }
      return;
    }

    if (!sim.alive) return;
    const y = R_MARBLE + sim.height;
    const z = sim.z;
    const dx = sim.x - m.x;
    const dz = z - m.z;

    m.x = sim.x;
    m.y = y;
    m.z = z;

    // Rolling marble: roll about world X for travel along z, about Z for lateral travel.
    _q1.setFromAxisAngle(_v1.set(1, 0, 0), dz / R_MARBLE);
    m.mesh.rotateOnWorldAxis(_v1, dz / R_MARBLE);
    _v1.set(0, 0, 1);
    m.mesh.rotateOnWorldAxis(_v1, -dx / R_MARBLE);

    this.impact *= Math.exp(-dt * 13);
    const s = this.squash > 0.001 ? this.squash : 0;
    this.squash *= Math.exp(-dt * 14);
    const sy = 1 - 0.17 * s * Math.cos(s * 8);
    const sxz = 1 + 0.09 * s * Math.cos(s * 8);
    m.group.scale.set(sxz, sy, sxz);
    m.group.position.set(m.x, m.y, m.z);

    // A little glimmer trail in flight.
    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      this.trailTimer = 0.055;
      const phase = sim.u;
      const a = hash3(this.seed, sim.row, Math.floor(sim.time * 120)) % 1000 / 1000;
      const c = new THREE.Color(a > 0.5 ? '#ffe2a6' : '#fff6e6');
      this.sparks.emit(sim.x + (a - 0.5) * 0.25, y - 0.18, z - 0.2, (a - 0.5) * 0.5, 0.1 + (phase > 0.6 ? -0.25 : 0.1), -0.4, 0.42, 0.075, 0.01, c, { gravity: -0.5, drag: 1.2, alpha: 0.8 });
    }
  }

  splash(x, z, scale, theme) {
    const col = new THREE.Color(theme.waterHi);
    const white = new THREE.Color(theme.waterSpec);
    this.rings.spawn(x, WATER_Y + 0.03, z, new THREE.Color(theme.waterHi), 0.7 * scale, 4.4 * scale, 1.0, 0.72);
    this.glowRings.spawn(x, WATER_Y + 0.035, z, white, 0.4 * scale, 2.2 * scale, 0.6, 0.6);
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * TAU;
      const sp = 0.6 + Math.random() * 2.4;
      this.puffs.emit(x + Math.cos(a) * 0.2, WATER_Y + 0.15, z + Math.sin(a) * 0.2, Math.cos(a) * sp, 2.0 + Math.random() * 4.0 * scale, Math.sin(a) * sp * 0.7, 0.7 + Math.random() * 0.5, 0.16, 0.62, i % 2 ? col : white, { gravity: -11, drag: 0.5, alpha: 0.85 });
    }
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * TAU;
      const sp = 0.4 + Math.random() * 1.4;
      this.sparks.emit(x + Math.cos(a) * 0.3, WATER_Y + 0.2, z + Math.sin(a) * 0.3, Math.cos(a) * sp, 1.2 + Math.random() * 2.2, Math.sin(a) * sp * 0.6, 0.55 + Math.random() * 0.3, 0.09, 0.015, white, { gravity: -7, drag: 0.6, alpha: 0.8 });
    }
    this.sfxQueue.push({ type: 'splash', x, z, scale });
  }

  updateDebris(dt) {
    const list = this.debris;
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      d.age += dt;
      if (d.delay > 0) {
        d.delay -= dt;
        d.obj.position.y += dt * 0.25;
        continue;
      }
      d.vy -= 13.5 * dt;
      d.obj.position.x += d.vx * dt;
      d.obj.position.y += d.vy * dt;
      d.obj.position.z += d.vz * dt;
      d.obj.rotation.x += d.ax * dt;
      d.obj.rotation.y += d.ay * dt;
      d.obj.rotation.z += d.az * dt;
      if (!d.splashed && d.obj.position.y <= WATER_Y + 0.32 && d.vy < 0) {
        d.splashed = true;
        const waterCol = new THREE.Color(d.splashColor);
        const white = new THREE.Color('#ffffff');
        this.rings.spawn(d.obj.position.x, WATER_Y + 0.028, d.obj.position.z, waterCol, 0.35, 2.3, 0.85, 0.55);
        for (let k = 0; k < 7; k++) {
          const a = Math.random() * TAU;
          const sp = 0.5 + Math.random() * 1.3;
          this.puffs.emit(d.obj.position.x, WATER_Y + 0.1, d.obj.position.z, Math.cos(a) * sp, 1.2 + Math.random() * 2.2, Math.sin(a) * sp * 0.7, 0.5 + Math.random() * 0.4, 0.12, 0.42, k % 2 ? waterCol : white, { gravity: -8.5, drag: 0.5, alpha: 0.62 });
        }
        if (d.kind === 'tile') {
          d.vx *= 0.35;
          d.vz *= 0.35;
          d.vy *= 0.3;
        }
        this.sfxQueue.push({ type: 'tileSplash', x: d.obj.position.x, z: d.obj.position.z });
      }
      const dead = d.obj.position.y < WATER_Y - 2.4 || d.age > 4.0;
      if (dead) {
        this.scene.remove(d.obj);
        list.splice(i, 1);
      }
    }
  }

  // ---------------------------------------------------------------- scenery

  getIslandTemplate(ti, variant) {
    const key = `${ti}:${variant}`;
    let tpl = this.islandTemplates.get(key);
    if (tpl) return tpl;
    const theme = THEMES[ti];
    const env = theme.env;
    const rng = mulberry32(hash3(this.seed, ti * 7 + 3, variant * 13 + 5));
    const g = new THREE.Group();
    const r = 4.4 + rng() * 1.3;
    const rockMat = this.mat(env.rock, { flat: true, rough: 0.95 });
    const rockDark = this.mat(shade(env.rock, -0.22), { flat: true, rough: 0.95 });
    const sandMat = this.mat(mixHex(env.stone, env.dome, 0.18), { flat: true, rough: 0.9 });

    const rock = makeSceneNode(new THREE.IcosahedronGeometry(1, 1), rockMat, { y: 0.02, cast: false, receive: false, sx: r * 1.04, sy: 0.92 + rng() * 0.25, sz: r * 0.8 });
    rock.rotation.y = rng() * 6.28;
    g.add(rock);
    const skirt = makeSceneNode(new THREE.IcosahedronGeometry(1, 1), rockDark, { x: r * 0.22, y: -0.12, z: r * 0.18, cast: false, receive: false, sx: r * 0.75, sy: 0.62, sz: r * 0.62 });
    skirt.rotation.y = rng() * 6.28;
    g.add(skirt);
    const terrace = makeSceneNode(new THREE.CylinderGeometry(r * 0.62, r * 0.72, 0.34, 10, 1), sandMat, { y: 0.5, cast: false, receive: false });
    terrace.rotation.y = rng() * 6.28;
    g.add(terrace);
    // little curb around terrace
    const curbMat = this.mat(env.accent, { flat: true, rough: 0.7 });
    const curb = makeSceneNode(new THREE.CylinderGeometry(r * 0.64, r * 0.66, 0.12, 10, 1, true), curbMat, { y: 0.59, cast: false, receive: false });
    curb.material.side = THREE.DoubleSide;
    g.add(curb);
    // mosaic inlay and glazed border tiles on the terrace
    const inlay = makeSceneNode(new THREE.TorusGeometry(r * 0.43, 0.06, 4, 26), this.mat(env.fabric[0], { flat: true, rough: 0.55 }), { y: 0.678, rx: Math.PI / 2, cast: false, receive: false });
    inlay.scale.z = 1;
    g.add(inlay);
    const inlay2 = makeSceneNode(new THREE.TorusGeometry(r * 0.29, 0.035, 4, 22), this.mat(env.fabric[2 % env.fabric.length], { flat: true, rough: 0.55 }), { y: 0.679, rx: Math.PI / 2, cast: false, receive: false });
    g.add(inlay2);
    // shallow stone steps leading down to the water
    for (let i = 0; i < 3; i++) {
      const w = 1.15 - i * 0.14;
      g.add(makeSceneNode(new THREE.BoxGeometry(w, 0.16, 0.42), i % 2 ? sandMat : rockDark, { y: 0.57 - i * 0.16, z: r * 0.56 + i * 0.31, x: (i - 1) * 0.06, cast: false, receive: false }));
    }
    // little painted flower studs and sea-worn stones around the rim
    for (let i = 0; i < 5; i++) {
      const a = rng() * TAU;
      const rr = r * (0.5 + rng() * 0.1);
      const col = i % 2 ? env.fabric[1 % env.fabric.length] : env.lantern;
      g.add(makeSceneNode(new THREE.SphereGeometry(0.1 + rng() * 0.05, 7, 5), this.mat(col, { flat: false, rough: 0.5, emissive: 0.12 }), { x: Math.cos(a) * rr, y: 0.73, z: Math.sin(a) * rr, cast: false, receive: false }));
    }
    // side rocks
    for (let i = 0; i < 4; i++) {
      const a = rng() * TAU;
      const rr = r * (0.82 + rng() * 0.28);
      g.add(makeSceneNode(new THREE.IcosahedronGeometry(0.5 + rng() * 0.55, 0), i % 2 ? rockDark : rockMat, { x: Math.cos(a) * rr, y: 0.04, z: Math.sin(a) * rr * 0.72, cast: false, receive: false, sy: 0.7, ry: rng() * TAU }));
    }
    tpl = { group: g, radius: r, topY: 0.67 };
    this.islandTemplates.set(key, tpl);
    return tpl;
  }

  getPropTemplate(ti, prop, variant) {
    const key = `${ti}:${prop}:${variant}`;
    let tpl = this.propTemplates.get(key);
    if (tpl) return tpl;
    const theme = THEMES[ti];
    const env = theme.env;
    const rng = mulberry32(hash3(ti * 131 + 17, variant * 53 + 29, prop.length * 97));
    const g = new THREE.Group();
    const stoneMat = this.mat(env.stone, { flat: true, rough: 0.88 });
    const stoneDark = this.mat(shade(env.stone, -0.18), { flat: true, rough: 0.9 });
    const domeMat = this.mat(env.dome, { flat: true, rough: 0.72 });
    const woodMat = this.mat(env.wood, { flat: true, rough: 0.85 });
    const brassMat = this.mat(env.lantern, { flat: false, rough: 0.35, metal: 0.55 });
    const glowMat = this.mat(env.lantern, { flat: false, rough: 0.4, emissive: 1.65 });
    const leafMats = env.foliage.map((c) => this.mat(c, { flat: true, rough: 0.9 }));
    const accentMat = this.mat(env.accent, { flat: true, rough: 0.7 });
    const fabricMat = this.mat(env.fabric[0], { flat: true, rough: 0.85 });

    const lanternSprite = (x, y, z, scale = 1.0) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.glow, color: hexColor(env.lantern), transparent: true, opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.position.set(x, y, z);
      s.scale.setScalar(scale);
      return s;
    };

    if (prop === 'arch') {
      const H = 2.5 + rng() * 1.0;
      const W = 1.25 + rng() * 0.25;
      g.add(makeSceneNode(new THREE.BoxGeometry(0.55, H, 0.55), stoneMat, { x: -W, y: H / 2, cast: false }));
      g.add(makeSceneNode(new THREE.BoxGeometry(0.55, H, 0.55), stoneMat, { x: W, y: H / 2, cast: false }));
      g.add(makeSceneNode(new THREE.BoxGeometry(0.78, 0.24, 0.78), stoneDark, { x: -W, y: H + 0.1, cast: false }));
      g.add(makeSceneNode(new THREE.BoxGeometry(0.78, 0.24, 0.78), stoneDark, { x: W, y: H + 0.1, cast: false }));
      const arch = makeSceneNode(new THREE.TorusGeometry(W, 0.3, 8, 26, Math.PI), stoneMat, { y: H + 0.2, cast: false });
      g.add(arch);
      g.add(makeSceneNode(new THREE.BoxGeometry(0.28, 0.55, 0.5), accentMat, { y: H + W + 0.32, cast: false }));
      if (rng() < 0.7) {
        g.add(makeSceneNode(new THREE.SphereGeometry(0.16, 8, 6), glowMat, { y: H + 0.45, x: 0, z: 0, cast: false }));
        g.add(lanternSprite(0, H + 0.45, 0, 1.1));
      }
    } else if (prop === 'dome') {
      const R = 1.45 + rng() * 0.3;
      g.add(makeSceneNode(new THREE.CylinderGeometry(R, R * 1.08, 1.5, 12), stoneMat, { y: 0.75, cast: false }));
      // arcade band
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.3;
        g.add(makeSceneNode(new THREE.BoxGeometry(0.32, 0.5, 0.14), stoneDark, { x: Math.sin(a) * (R + 0.04), y: 0.55, z: Math.cos(a) * (R + 0.04), ry: a, cast: false }));
      }
      g.add(makeSceneNode(new THREE.CylinderGeometry(R * 1.06, R * 1.06, 0.18, 14), stoneDark, { y: 1.56, cast: false }));
      const dome = makeSceneNode(new THREE.SphereGeometry(R, 18, 9, 0, TAU, 0, Math.PI / 2), domeMat, { y: 1.65, cast: false, sy: 1.12 });
      g.add(dome);
      g.add(makeSceneNode(new THREE.ConeGeometry(0.16, 0.65, 6), brassMat, { y: 1.65 + R * 1.12 + 0.25, cast: false }));
      g.add(makeSceneNode(new THREE.SphereGeometry(0.11, 8, 6), brassMat, { y: 1.65 + R * 1.12 + 0.6, cast: false }));
      // little doorway with warm light at night
      g.add(makeSceneNode(new THREE.BoxGeometry(0.5, 0.75, 0.1), this.mat('#3a2018', { flat: true, rough: 0.9 }), { y: 0.38, z: R * 1.07, cast: false }));
    } else if (prop === 'cypress') {
      const H = 3.2 + rng() * 1.4;
      g.add(makeSceneNode(new THREE.CylinderGeometry(0.12, 0.17, 0.9, 6), woodMat, { y: 0.45, cast: false }));
      const m = leafMats[(variant + 2) % leafMats.length];
      g.add(makeSceneNode(new THREE.ConeGeometry(0.72, H * 0.72, 8), m, { y: 0.8 + H * 0.36, cast: false }));
      g.add(makeSceneNode(new THREE.ConeGeometry(0.55, H * 0.5, 8), leafMats[0], { y: 0.8 + H * 0.72, cast: false }));
      g.add(makeSceneNode(new THREE.ConeGeometry(0.32, H * 0.32, 8), m, { y: 0.8 + H * 0.92, cast: false }));
    } else if (prop === 'palm') {
      const H = 3.6 + rng() * 1.2;
      const lean = 0.7 + rng() * 0.7;
      const pts = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        pts.push(new THREE.Vector3(Math.sin(t * 1.5) * lean * t, H * t, 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const trunk = makeSceneNode(new THREE.TubeGeometry(curve, 12, 0.15, 7, false), woodMat, { cast: false });
      g.add(trunk);
      for (let k = 1; k <= 5; k++) {
        const p = curve.getPoint(k / 5.6);
        const ring = makeSceneNode(new THREE.TorusGeometry(0.17 - k * 0.008, 0.032, 5, 10), stoneDark, { x: p.x, y: p.y, cast: false, rx: Math.PI / 2 });
        g.add(ring);
      }
      const top = pts[5];
      const frondMats = env.foliage.map((c) => this.mat(c, { flat: false, rough: 0.78 }));
      frondMats.forEach((m) => {
        m.side = THREE.DoubleSide;
      });
      const leafCount = 9;
      for (let i = 0; i < leafCount; i++) {
        const a = (i / leafCount) * TAU + rng() * 0.35;
        const holder = new THREE.Group();
        holder.position.copy(top);
        holder.rotation.y = a;
        const len = 1.85 + rng() * 0.65;
        const leaf = new THREE.Mesh(makeFrondGeometry(len, 0.27 + rng() * 0.07, 0.5 + rng() * 0.25, 1.05 + rng() * 0.4), frondMats[i % frondMats.length]);
        leaf.rotation.z = -0.12 + rng() * 0.3;
        leaf.rotation.x = (rng() - 0.5) * 0.35;
        leaf.castShadow = false;
        holder.add(leaf);
        g.add(holder);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.7;
        const holder = new THREE.Group();
        holder.position.copy(top);
        holder.rotation.y = a;
        holder.rotation.z = -0.45 - rng() * 0.25;
        const leaf = new THREE.Mesh(makeFrondGeometry(1.15 + rng() * 0.3, 0.2, 0.35, 0.35), frondMats[i % frondMats.length]);
        leaf.castShadow = false;
        holder.add(leaf);
        g.add(holder);
      }
      g.add(makeSceneNode(new THREE.SphereGeometry(0.23, 9, 7), this.mat(shade(env.wood, -0.12), { flat: true, rough: 0.9 }), { x: top.x, y: top.y - 0.02, cast: false }));
      const nutMat = this.mat('#6b4a24', { flat: false, rough: 0.8 });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + rng();
        g.add(makeSceneNode(new THREE.SphereGeometry(0.14, 8, 6), nutMat, { x: top.x + Math.cos(a) * 0.22, y: top.y - 0.2, z: Math.sin(a) * 0.22, cast: false }));
      }
    } else if (prop === 'tower') {
      const H = 4.2 + rng() * 1.8;
      const W = 1.5 + rng() * 0.4;
      g.add(makeSceneNode(new THREE.BoxGeometry(W, H, W), stoneMat, { y: H / 2, cast: false }));
      g.add(makeSceneNode(new THREE.BoxGeometry(W * 1.14, 0.28, W * 1.14), stoneDark, { y: H + 0.12, cast: false }));
      for (const [dx, dz] of [
        [-W * 0.42, -W * 0.42],
        [W * 0.42, -W * 0.42],
        [-W * 0.42, W * 0.42],
        [W * 0.42, W * 0.42],
        [0, W * 0.42],
        [0, -W * 0.42],
      ]) {
        g.add(makeSceneNode(new THREE.BoxGeometry(0.34, 0.4, 0.34), stoneMat, { x: dx, y: H + 0.42, z: dz, cast: false }));
      }
      const roof = makeSceneNode(new THREE.ConeGeometry(W * 0.72, 1.1, 4), accentMat, { y: H + 1.0, ry: Math.PI / 4, cast: false });
      g.add(roof);
      g.add(makeSceneNode(new THREE.SphereGeometry(0.14, 8, 6), brassMat, { y: H + 1.65, cast: false }));
      const wins = 2 + Math.floor(rng() * 2);
      for (let i = 0; i < wins; i++) {
        const y = 1.4 + i * (H - 2.4) / Math.max(1, wins - 1 || 1);
        for (const s of [1, -1]) {
          const isLit = rng() < 0.8;
          g.add(makeSceneNode(new THREE.BoxGeometry(0.3, 0.55, 0.06), isLit ? glowMat : this.mat('#2a1c26', { flat: true }), { x: (rng() - 0.5) * 0.3, y, z: s * (W / 2 + 0.04), cast: false }));
        }
      }
      if (rng() < 0.6) g.add(lanternSprite(0, 1.8, W / 2 + 0.2, 0.8));
    } else if (prop === 'awning') {
      const w = 4.2 + rng() * 0.6;
      const depth = 2.6 + rng() * 0.4;
      const poleMat = woodMat;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          g.add(makeSceneNode(new THREE.CylinderGeometry(0.075, 0.09, 2.8, 6), poleMat, { x: sx * (w / 2 - 0.2), y: 1.4, z: sz * (depth / 2 - 0.2), cast: false }));
        }
      }
      const clothMat = new THREE.MeshStandardMaterial({ map: this.getFabric(ti), roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, depth * 1.05, 6, 2), clothMat);
      cloth.rotation.x = -Math.PI / 2 + 0.26;
      cloth.position.y = 3.1;
      cloth.castShadow = false;
      cloth.receiveShadow = false;
      // gentle scallop
      const pos = cloth.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y < -depth * 0.4) pos.setZ(i, pos.getZ(i) * 0.3);
      }
      pos.needsUpdate = true;
      cloth.geometry.computeVertexNormals();
      g.add(cloth);
      // goods beneath
      const boxCols = env.fabric;
      for (let i = 0; i < 4; i++) {
        g.add(makeSceneNode(new THREE.BoxGeometry(0.8, 0.28 + rng() * 0.25, 0.7), this.mat(boxCols[i % boxCols.length], { flat: true, rough: 0.9 }), { x: -1.25 + i * 0.82, y: 0.22 + rng() * 0.12, z: (rng() - 0.5) * 0.6, ry: rng() * 0.6, cast: false }));
      }
      g.add(makeSceneNode(new THREE.SphereGeometry(0.22, 8, 6), this.mat(env.lantern, { flat: true, rough: 0.6, emissive: 0.5 }), { x: 0, y: 2.45, z: 0.4, cast: false }));
      g.add(lanternSprite(0, 2.45, 0.4, 0.85));
    } else if (prop === 'lanterns') {
      const H = 4.0 + rng() * 1.2;
      const span = 3.8 + rng() * 1.0;
      for (const sx of [-1, 1]) {
        g.add(makeSceneNode(new THREE.CylinderGeometry(0.075, 0.1, H, 6), woodMat, { x: sx * span / 2, y: H / 2, cast: false }));
        g.add(makeSceneNode(new THREE.ConeGeometry(0.16, 0.3, 6), brassMat, { x: sx * span / 2, y: H + 0.15, cast: false }));
      }
      const rope = makeSceneNode(new THREE.CylinderGeometry(0.022, 0.022, span, 5), brassMat, { y: H - 0.15, rz: Math.PI / 2, cast: false });
      g.add(rope);
      const n = 3;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (span / (n + 0.4));
        const drop = 0.5 + (i % 2) * 0.35 + rng() * 0.2;
        g.add(makeSceneNode(new THREE.CylinderGeometry(0.018, 0.018, drop, 4), brassMat, { x, y: H - 0.2 - drop / 2, cast: false }));
        const lamp = makeSceneNode(new THREE.IcosahedronGeometry(0.24, 1), glowMat, { x, y: H - 0.25 - drop, cast: false, sy: 1.25 });
        g.add(lamp);
        g.add(makeSceneNode(new THREE.ConeGeometry(0.18, 0.16, 6), brassMat, { x, y: H - 0.25 - drop + 0.34, cast: false }));
        g.add(makeSceneNode(new THREE.ConeGeometry(0.14, 0.14, 6), brassMat, { x, y: H - 0.25 - drop - 0.34, rx: Math.PI, cast: false }));
        g.add(lanternSprite(x, H - 0.25 - drop, 0, 1.25));
      }
    } else if (prop === 'fruit') {
      const H = 2.3 + rng() * 0.6;
      g.add(makeSceneNode(new THREE.CylinderGeometry(0.17, 0.28, H, 7), woodMat, { y: H / 2, cast: false }));
      const cl = [[0, 0.4, 0], [0.9, 0.1, 0.3], [-0.85, 0.15, -0.2], [0.2, -0.1, -0.85], [-0.25, 0.2, 0.85]];
      for (let i = 0; i < cl.length; i++) {
        const rr = 1.0 + rng() * 0.4;
        g.add(makeSceneNode(new THREE.IcosahedronGeometry(rr, 1), leafMats[i % leafMats.length], { x: cl[i][0] * 1.25, y: H + 0.55 + cl[i][1] * 1.7, z: cl[i][2] * 1.25, cast: false }));
      }
      const fruitCols = [env.accent, env.fabric[0], '#f0a03a'];
      for (let i = 0; i < 16; i++) {
        const a = rng() * TAU;
        const rad = 1.1 + rng() * 1.0;
        const y = H + 0.3 + rng() * 1.7;
        const col = fruitCols[i % fruitCols.length];
        g.add(makeSceneNode(new THREE.SphereGeometry(0.14 + rng() * 0.05, 7, 5), this.mat(col, { flat: false, rough: 0.55 }), { x: Math.cos(a) * rad, y, z: Math.sin(a) * rad * 0.8, cast: false }));
      }
    } else if (prop === 'trellis') {
      const W = 3.4 + rng() * 0.8;
      const H = 2.7 + rng() * 0.5;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        g.add(makeSceneNode(new THREE.BoxGeometry(0.14, H, 0.14), woodMat, { x: sx * W / 2, y: H / 2, z: sz * 0.9, cast: false }));
      }
      for (const sz of [-1, 1]) g.add(makeSceneNode(new THREE.BoxGeometry(W + 0.5, 0.14, 0.16), woodMat, { y: H, z: sz * 0.9, cast: false }));
      for (let i = 0; i < 5; i++) {
        g.add(makeSceneNode(new THREE.BoxGeometry(0.11, 0.11, 2.0), woodMat, { x: -W / 2 + (i + 0.5) * W / 5, y: H + 0.02, cast: false }));
      }
      for (let i = 0; i < 8; i++) {
        const x = -W / 2 + rng() * W;
        g.add(makeSceneNode(new THREE.IcosahedronGeometry(0.5 + rng() * 0.4, 0), leafMats[i % leafMats.length], { x, y: H - 0.05 + rng() * 0.25, z: (rng() - 0.5) * 1.5, cast: false }));
      }
      for (let i = 0; i < 10; i++) {
        const x = -W / 2 + rng() * W;
        g.add(makeSceneNode(new THREE.SphereGeometry(0.12, 6, 5), this.mat(env.accent, { flat: false, rough: 0.55 }), { x, y: H - 0.45 - rng() * 0.8, z: (rng() - 0.5) * 1.3, cast: false }));
      }
    } else if (prop === 'ruins') {
      const n = 3 + Math.floor(rng() * 2);
      for (let i = 0; i < n; i++) {
        const h = 1.2 + rng() * 2.4;
        const x = (i - (n - 1) / 2) * 1.35 + (rng() - 0.5) * 0.3;
        const col = makeSceneNode(new THREE.CylinderGeometry(0.36, 0.42, h, 9), i % 2 ? stoneMat : stoneDark, { x, y: h / 2, z: (rng() - 0.5) * 0.7, rz: (rng() - 0.5) * 0.16, cast: false });
        g.add(col);
        g.add(makeSceneNode(new THREE.BoxGeometry(0.98, 0.22, 0.98), stoneMat, { x, y: 0.11, z: 0, cast: false }));
        if (h > 2.5) g.add(makeSceneNode(new THREE.BoxGeometry(0.98, 0.24, 0.98), stoneMat, { x, y: h + 0.1, z: 0, cast: false }));
      }
      g.add(makeSceneNode(new THREE.BoxGeometry(4.2, 0.24, 1.5), stoneDark, { y: 0.12, cast: false }));
    } else if (prop === 'columns') {
      const n = 4;
      const W = 4.0;
      for (let i = 0; i < n; i++) {
        const x = -W / 2 + (i / (n - 1)) * W;
        const h = 3.2;
        g.add(makeSceneNode(new THREE.CylinderGeometry(0.26, 0.32, h, 10), domeMat, { x, y: h / 2 + 0.25, cast: false }));
        g.add(makeSceneNode(new THREE.BoxGeometry(0.78, 0.22, 0.78), stoneMat, { x, y: 0.15, cast: false }));
        g.add(makeSceneNode(new THREE.BoxGeometry(0.74, 0.22, 0.74), stoneMat, { x, y: h + 0.32, cast: false }));
      }
      g.add(makeSceneNode(new THREE.BoxGeometry(W + 1.0, 0.32, 0.9), stoneMat, { y: 3.75, cast: false }));
      g.add(makeSceneNode(new THREE.ConeGeometry(2.1, 1.1, 3), stoneDark, { y: 4.45, ry: Math.PI / 2, rz: Math.PI / 2, cast: false, sx: 0.3 }));
      g.add(makeSceneNode(new THREE.BoxGeometry(W, 0.18, 0.5), accentMat, { y: 3.84, z: 0.4, cast: false }));
    } else if (prop === 'aqueduct') {
      const bays = 3;
      const bayW = 2.1;
      const W = bays * bayW;
      const H = 2.8 + rng() * 0.8;
      for (let i = 0; i <= bays; i++) {
        const x = -W / 2 + i * bayW;
        g.add(makeSceneNode(new THREE.BoxGeometry(0.62, H, 0.9), stoneMat, { x, y: H / 2, cast: false }));
      }
      for (let i = 0; i < bays; i++) {
        const x = -W / 2 + (i + 0.5) * bayW;
        g.add(makeSceneNode(new THREE.TorusGeometry(bayW / 2 - 0.31, 0.25, 7, 18, Math.PI), stoneMat, { x, y: H - 0.9, cast: false }));
      }
      g.add(makeSceneNode(new THREE.BoxGeometry(W + 0.9, 0.38, 1.05), stoneDark, { y: H + 0.14, cast: false }));
      g.add(makeSceneNode(new THREE.BoxGeometry(W + 0.5, 0.18, 1.2), accentMat, { y: H + 0.42, cast: false }));
    } else if (prop === 'lilies') {
      // lies on water at local y=0; builder is placed at island template's water origin
      const n = 7 + Math.floor(rng() * 4);
      for (let i = 0; i < n; i++) {
        const a = rng() * TAU;
        const rad = 3.9 + rng() * 2.3;
        const x = Math.cos(a) * rad;
        const z = Math.sin(a) * rad * 0.75;
        const pad = makeSceneNode(new THREE.CircleGeometry(0.48 + rng() * 0.32, 10, 0.3, TAU - 0.6), leafMats[i % leafMats.length], { x, y: 0.03 + rng() * 0.02, z, rx: -Math.PI / 2, ry: rng() * 6, cast: false, receive: false });
        g.add(pad);
        if (i % 3 === 0) {
          g.add(makeSceneNode(new THREE.ConeGeometry(0.16, 0.24, 6), this.mat(i % 2 ? '#f6e3d8' : '#f0a7a8', { flat: false, rough: 0.6 }), { x: x + 0.1, y: 0.17, z: z + 0.08, cast: false }));
        }
      }
    } else if (prop === 'reeds') {
      const n = 10;
      for (let i = 0; i < n; i++) {
        const x = (rng() - 0.5) * 2.2;
        const z = (rng() - 0.5) * 1.3;
        const h = 1.0 + rng() * 1.4;
        g.add(makeSceneNode(new THREE.CylinderGeometry(0.028, 0.04, h, 4), leafMats[i % leafMats.length], { x, y: 0.02 + h / 2, z, rz: (rng() - 0.5) * 0.22, cast: false, receive: false }));
        if (i % 2 === 0) g.add(makeSceneNode(new THREE.CylinderGeometry(0.065, 0.065, 0.34, 6), this.mat('#6b4428', { flat: true }), { x, y: 0.02 + h + 0.05, z, rz: (rng() - 0.5) * 0.15, cast: false }));
      }
    } else if (prop === 'pots') {
      const n = 3;
      for (let i = 0; i < n; i++) {
        const x = (i - 1) * 0.95 + (rng() - 0.5) * 0.2;
        const s = 0.8 + rng() * 0.5;
        const col = i === 1 ? env.accent : mixHex('#b95a34', env.stone, i * 0.25);
        const potMat = this.mat(col, { flat: true, rough: 0.7 });
        g.add(makeSceneNode(new THREE.SphereGeometry(0.48 * s, 10, 8), potMat, { x, y: 0.62 * s, z: 0, cast: false, sy: 1.15 }));
        g.add(makeSceneNode(new THREE.CylinderGeometry(0.22 * s, 0.28 * s, 0.22 * s, 8), potMat, { x, y: 1.08 * s, z: 0, cast: false }));
        g.add(makeSceneNode(new THREE.CylinderGeometry(0.27 * s, 0.22 * s, 0.12 * s, 8), this.mat(shade(col, -0.2), { flat: true, rough: 0.8 }), { x, y: 1.23 * s, z: 0, cast: false }));
        if (i !== 1) {
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * TAU + 0.4;
            g.add(makeSceneNode(new THREE.ConeGeometry(0.16, 0.8, 5), leafMats[k % leafMats.length], { x: x + Math.cos(a) * 0.18, y: 1.55 * s + 0.2, z: Math.sin(a) * 0.18, rz: Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5, cast: false }));
          }
        }
      }
    } else if (prop === 'boat') {
      const hullMat = this.mat(env.wood, { flat: true, rough: 0.8 });
      const sailMat = new THREE.MeshStandardMaterial({ color: hexColor(env.fabric[3 % env.fabric.length]), roughness: 0.9, side: THREE.DoubleSide });
      const stripeMat = new THREE.MeshStandardMaterial({ color: hexColor(env.fabric[0]), roughness: 0.9, side: THREE.DoubleSide });
      const hull = makeSceneNode(new THREE.SphereGeometry(1, 12, 7), hullMat, { y: 0.26, cast: false, receive: false, sx: 2.1, sy: 0.42, sz: 0.6 });
      g.add(hull);
      g.add(makeSceneNode(new THREE.BoxGeometry(2.8, 0.1, 0.72), hullMat, { y: 0.45, cast: false }));
      g.add(makeSceneNode(new THREE.CylinderGeometry(0.055, 0.08, 3.3, 6), woodMat, { y: 1.95, x: 0.25, cast: false }));
      const sail = new THREE.Mesh(triGeometry([0.3, 0.85, 0], [0.3, 3.45, 0], [2.2, 1.0, 0.04]), sailMat);
      g.add(sail);
      const sail2 = new THREE.Mesh(triGeometry([0.2, 0.9, 0], [0.2, 3.0, 0], [-1.2, 1.1, -0.04]), stripeMat);
      g.add(sail2);
      g.add(makeSceneNode(new THREE.BoxGeometry(0.08, 0.08, 0.08), glowMat, { x: 2.05, y: 0.78, cast: false }));
      g.add(lanternSprite(2.05, 0.8, 0, 0.8));
      g.userData.bob = true;
    } else if (prop === 'brightleaf') {
      const H = 2.0 + rng() * 0.7;
      g.add(makeSceneNode(new THREE.CylinderGeometry(0.22, 0.38, H, 7), woodMat, { y: H / 2, cast: false }));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        g.add(makeSceneNode(new THREE.IcosahedronGeometry(1.2 + rng() * 0.45, 1), leafMats[i % leafMats.length], { x: Math.cos(a) * 1.15, y: H + 0.9 + rng() * 0.6, z: Math.sin(a) * 1.15, cast: false, sy: 0.85 }));
      }
      g.add(makeSceneNode(new THREE.IcosahedronGeometry(1.5, 1), leafMats[0], { y: H + 1.5, cast: false, sy: 0.8 }));
    } else {
      // fallback: little column
      g.add(makeSceneNode(new THREE.CylinderGeometry(0.28, 0.34, 2.2, 8), stoneMat, { y: 1.1, cast: false }));
      g.add(makeSceneNode(new THREE.BoxGeometry(0.8, 0.22, 0.8), stoneDark, { y: 2.28, cast: false }));
    }
    tpl = g;
    this.propTemplates.set(key, tpl);
    return tpl;
  }

  createSite(z, index) {
    const rng = this.siteRng;
    const rowApprox = Math.max(0, Math.round(z / Z_STEP));
    const act = Math.floor(rowApprox / ACT_LEN);
    const ti = themeIndexForAct(act, this.seed);
    const theme = THEMES[ti];
    const env = theme.env;
    const weights = env.weights;
    const names = Object.keys(weights);
    const total = names.reduce((s, n) => s + weights[n], 0);
    const pickProp = () => {
      let r = rng() * total;
      for (const n of names) {
        r -= weights[n];
        if (r <= 0) return n;
      }
      return names[names.length - 1];
    };

    const side = (index + Math.floor(rng() * 1.8)) % 2 === 0 ? -1 : 1;
    const near = rng() < 0.72;
    const absX = near ? 10.5 + rng() * 8.5 : 19 + rng() * 13;
    const x = side * absX;
    const zz = z + (rng() - 0.5) * 5.0;
    const islVar = Math.floor(rng() * 3);
    const isl = this.getIslandTemplate(ti, islVar);
    const group = new THREE.Group();
    group.position.set(x, WATER_Y, zz);
    const sc = 0.82 + rng() * 0.4;
    group.scale.setScalar(sc);
    group.rotation.y = rng() * TAU;
    const islandClone = isl.group.clone(true);
    group.add(islandClone);

    const topY = isl.topY;
    const r = isl.radius;
    const waterProps = ['boat', 'lilies', 'reeds'];
    const propCount = near ? (rng() < 0.55 ? 2 : 1) : 1;
    const used = [];
    for (let i = 0; i < propCount; i++) {
      let prop = pickProp();
      let tries = 0;
      while (used.includes(prop) && tries < 6) {
        prop = pickProp();
        tries++;
      }
      used.push(prop);
      const variant = Math.floor(rng() * 3);
      const tpl = this.getPropTemplate(ti, prop, variant).clone(true);
      if (prop === 'boat') {
        const a = rng() * 0.8 - 0.4;
        tpl.position.set(Math.cos(a) * (r * 0.75 + 3.2) * (rng() < 0.5 ? 1 : -1), 0.02, Math.sin(a) * (r * 0.4 + 2.2));
        tpl.rotation.y = rng() * 0.9 - 0.45 + (rng() < 0.5 ? 0 : Math.PI);
        tpl.scale.setScalar(0.9 + rng() * 0.35);
      } else if (waterProps.includes(prop)) {
        tpl.position.set(0, 0.02, 0);
        tpl.scale.setScalar(0.95 + rng() * 0.3);
      } else {
        const a = rng() * TAU;
        const rad = 0.6 + rng() * 1.25;
        tpl.position.set(Math.cos(a) * rad, topY, Math.sin(a) * rad * 0.82);
        tpl.rotation.y = rng() * TAU;
        tpl.scale.setScalar(0.86 + rng() * 0.34);
      }
      tpl.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      group.add(tpl);
    }
    // A second small prop on larger islands
    if (near && !this.lite && rng() < 0.5) {
      let prop = pickProp();
      if (waterProps.includes(prop)) prop = prop === 'boat' ? 'pots' : 'palm';
      const tpl = this.getPropTemplate(ti, prop, Math.floor(rng() * 3)).clone(true);
      const a = rng() * TAU;
      tpl.position.set(Math.cos(a) * (1.5 + rng() * 0.9), topY, Math.sin(a) * (1.2 + rng() * 0.8));
      tpl.rotation.y = rng() * TAU;
      tpl.scale.setScalar(0.72 + rng() * 0.26);
      tpl.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      group.add(tpl);
    }

    bakeGroup(group);
    this.scene.add(group);
    const site = { group, z: zz, index };
    this.sites.push(site);

    // Layered hazy far islands for a deep horizon.
    if (index % 2 === 0 || (!this.lite && index % 3 === 0)) {
      const farSide = rng() < 0.5 ? -1 : 1;
      const fx = farSide * (30 + rng() * 26);
      const fz = zz + 22 + rng() * 35;
      const farGroup = new THREE.Group();
      farGroup.position.set(fx, WATER_Y, fz);
      farGroup.scale.setScalar(2.0 + rng() * 1.6);
      const farIsl = this.getIslandTemplate(ti, Math.floor(rng() * 3)).group.clone(true);
      farGroup.add(farIsl);
      const farPropNames = names.filter((n) => !['boat', 'lilies', 'reeds', 'awning'].includes(n));
      for (let k = 0; k < 2; k++) {
        const prop = farPropNames.length ? farPropNames[Math.floor(rng() * farPropNames.length)] : 'dome';
        const tpl = this.getPropTemplate(ti, prop, Math.floor(rng() * 3)).clone(true);
        const a = rng() * TAU;
        tpl.position.set(Math.cos(a) * 1.1, topY, Math.sin(a) * 1.1);
        tpl.rotation.y = rng() * TAU;
        tpl.scale.setScalar(0.9 + rng() * 0.5);
        farGroup.add(tpl);
      }
      farGroup.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      farGroup.userData.far = true;
      bakeGroup(farGroup);
      this.scene.add(farGroup);
      this.sites.push({ group: farGroup, z: fz, index, far: true });
    }
    return site;
  }

  updateScenery(dt, force = false) {
    const camZ = this.camZ;
    const horizonZ = camZ + (this.lite ? 118 : 148);
    let guard = 0;
    while (this.nextSiteZ < horizonZ && guard < 10) {
      this.createSite(this.nextSiteZ, this.siteIndex++);
      this.nextSiteZ += this.lite ? 24 + this.siteRng() * 8 : 12 + this.siteRng() * 8;
      guard++;
    }
    for (let i = this.sites.length - 1; i >= 0; i--) {
      const s = this.sites[i];
      if (s.z < camZ - 46) {
        this.scene.remove(s.group);
        this.sites.splice(i, 1);
      } else if (s.group.userData.bob) {
        s.group.position.y = WATER_Y + 0.02 + Math.sin(this.clock * 1.1 + s.index) * 0.05;
      }
    }
    void dt;
    void force;
  }

  // ---------------------------------------------------------------- ambient

  updateAmbient(dt, force = false) {
    const amb = this.ambient;
    const theme = this.mix;
    const c1 = theme.particleColor;
    const c2 = theme.particleColor2;
    const mode = (theme.mixT < 0.5 ? theme.mixA : theme.mixB).particleMode;
    const spreadX = 17;
    const spreadZ = 28;
    const baseZ = this.camZ + 6;

    for (let i = 0; i < amb.n; i++) {
      const p = amb.data[i];
      if (!this.ambientInit || force) {
        const side = i % 2 === 0 ? -1 : 1;
        p.x = (Math.random() * 1.0 - 0.5) * spreadX * 2;
        p.y = 0.4 + Math.random() * 7.5;
        p.z = baseZ - 12 + Math.random() * spreadZ;
        if (Math.abs(p.x) < 3.0) p.x += Math.sign(p.x || 1) * 4;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
        p.seed = i * 19.37;
        p.side = side;
      }
      const s = p.seed;
      if (mode === 'petals') {
        p.vx = Math.sin(this.clock * 0.7 + s) * 0.45 + 0.25;
        p.vy = -0.28 - 0.18 * Math.sin(s);
        p.vz = 0.25 + Math.cos(this.clock * 0.6 + s * 1.3) * 0.3;
      } else if (mode === 'fireflies') {
        p.vx = Math.sin(this.clock * 0.45 + s) * 0.35;
        p.vy = Math.sin(this.clock * 0.62 + s * 1.7) * 0.3;
        p.vz = 0.15 + Math.cos(this.clock * 0.38 + s * 2.1) * 0.3;
      } else if (mode === 'spray') {
        p.vx = Math.sin(this.clock * 0.5 + s) * 0.3;
        p.vy = 0.12 + 0.18 * Math.sin(this.clock * 0.8 + s);
        p.vz = 0.3 + Math.cos(this.clock * 0.4 + s) * 0.25;
      } else {
        p.vx = Math.sin(this.clock * 0.4 + s) * 0.28 + 0.16;
        p.vy = 0.08 + 0.12 * Math.sin(this.clock * 0.55 + s * 1.4);
        p.vz = 0.25 + Math.cos(this.clock * 0.35 + s * 0.8) * 0.22;
      }
      if (dt > 0) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }
      if (p.z < baseZ - 13) p.z += spreadZ;
      if (p.z > baseZ + 17) p.z -= spreadZ;
      if (p.x > spreadX) p.x -= spreadX * 2;
      if (p.x < -spreadX) p.x += spreadX * 2;
      if (p.y < 0.2) p.y = 7.5 + Math.random() * 0.8;
      if (p.y > 8.2) p.y = 0.5 + Math.random() * 0.5;

      const k = i * 3;
      amb.pos[k] = p.x;
      amb.pos[k + 1] = p.y;
      amb.pos[k + 2] = p.z;
      const col = i % 2 === 0 ? c1 : c2;
      amb.col[k] = col.r;
      amb.col[k + 1] = col.g;
      amb.col[k + 2] = col.b;
    }
    this.ambientInit = true;
    this.ambientMat.opacity = mode === 'fireflies' ? 0.62 + 0.18 * Math.sin(this.clock * 1.1) : 0.74;
    this.ambientMat.size = mode === 'petals' ? 0.26 : mode === 'spray' ? 0.15 : 0.17;
    const wantBlend = mode === 'fireflies' || mode === 'spray' ? THREE.AdditiveBlending : THREE.NormalBlending;
    if (this.ambientMat.blending !== wantBlend) {
      this.ambientMat.blending = wantBlend;
      this.ambientMat.needsUpdate = true;
    }
    const geo = this.ambientPoints.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  // ------------------------------------------------------------------- main

  update(dt, sim, opts = {}) {
    this.clock += dt;
    this.intro = Math.max(0, this.intro - dt / (this.film ? 2.5 : 1.8));
    this.shake *= Math.exp(-dt * 7.5);
    this.simTime = sim.alive ? sim.time : this.simTime;

    const rowFloat = sim.alive ? sim.row + sim.u : sim.deathRow ?? sim.row;
    const mm = this.computeThemeMix(sim.alive ? sim.row + sim.u : sim.row);
    if (mm.from !== this.mixInfo.from || mm.to !== this.mixInfo.to || Math.abs(mm.t - this.mixInfo.t) > 1e-5) {
      this.mixInfo = mm;
      this.mix = this.makeMix(mm.from, mm.to, mm.t);
      this.applyTheme(this.mix);
    }

    this.updateCamera(dt, sim);
    this.syncRows();
    this.updateRows(dt, sim);
    this.updateMarble(dt, sim);
    this.updateDebris(dt);

    // Lighting follows the action.
    const fz = this.camZ + 1.2;
    const ld = this.mix.lightDir;
    const k = this.keyLight;
    k.target.position.set(0, 0, fz + 0.6);
    k.position.set(ld.x * 19, ld.y * 19, fz + 0.6 + ld.z * 19);
    k.target.updateMatrixWorld();
    const fd = this.fillLight;
    fd.target.position.set(0, 0, fz);
    fd.position.set(-ld.x * 12, 7, fz - 9);
    fd.target.updateMatrixWorld();

    // sky & water follow camera
    this.sky.position.copy(this.camera.position);
    const skyU = this.sky.material.uniforms;
    skyU.uTime.value = this.clock;
    const waterU = this.water.material.uniforms;
    waterU.uTime.value = this.clock;
    waterU.uCam.value.copy(this.camera.position);
    if (this.camZ > this.waterAnchor + 80) {
      this.waterAnchor = this.camZ + 80;
      this.water.position.z = this.waterAnchor;
    }

    this.updateScenery(dt);
    this.updateAmbient(dt);

    // Guide marker for pointer steering
    const wantGuide = !!opts.guide && sim.alive;
    this.guideMix += ((wantGuide ? 1 : 0) - this.guideMix) * (1 - Math.exp(-dt * 14));
    if (this.guideMix > 0.01) {
      this.guide.visible = true;
      const targetX = opts.guideX ?? 0;
      const nextRow = sim.row + 1;
      const row = this.gen.getRow(nextRow);
      let safe = false;
      for (let l = 0; l < LANE_COUNT; l++) {
        if (!(row.tiles & (1 << l))) continue;
        if (Math.abs(targetX - laneX(l)) <= TILE_HALF) {
          let hazard = false;
          for (const h of row.hazards) if (Math.abs(targetX - h.x) < HAZ_R + 0.08) hazard = true;
          if (!hazard) safe = true;
        }
      }
      const col = safe ? new THREE.Color('#fff0c2') : new THREE.Color('#ff8a5c');
      this.guide.material.color.lerp(col, 1 - Math.exp(-dt * 12));
      this.guide.material.opacity = this.guideMix * (0.62 + 0.14 * Math.sin(this.clock * 7));
      this.guide.position.set(targetX, 0.035 + 0.015 * Math.sin(this.clock * 5), nextRow * Z_STEP);
      const sc = 0.74 + 0.05 * Math.sin(this.clock * 5);
      this.guide.scale.set(sc, 1, sc);
    } else {
      this.guide.visible = false;
    }

    this.updateParticles(dt);
    this.rings.update(dt);
    this.glowRings.update(dt);
    void rowFloat;
  }

  updateParticles(dt) {
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const drawH = this.renderer.domElement.height;
    const heightPx = drawH / (2 * Math.tan(fovRad / 2));
    this.sparks.uniforms.uHeight.value = heightPx;
    this.puffs.uniforms.uHeight.value = heightPx;
    this.sparks.update(dt);
    this.puffs.update(dt);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
