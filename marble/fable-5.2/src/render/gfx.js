import * as THREE from 'three';
import { LOOKS } from './looks.js';
import * as S from './glsl.js';
import { plateGeometry, poleGeometry, bead, rope, ringGeo, shelf, readModels } from './geo.js';
import { Rng, hash, clamp, lerp, smooth } from '../rng.js';
import { plateX, plateS, obsX, MARBLE, UNIT } from '../rules.js';

const lin = (hex) => { const n = parseInt(hex.slice(1), 16), f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return new THREE.Vector3(f(n >> 16), f((n >> 8) & 255), f(n & 255)); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
const SLOTS = 4, PER = 6;

// what stands where, place by place
const CAST = {
  delft: { near: ['songbird', 'moonjar', 'teapot', 'gingerjar'], far: ['meiping', 'gingerjar', 'moonjar', 'pagoda'], vase: 'meiping', pillar: 'candlestick', swing: 'teacup', center: 'songbird', carry: 'dancer', enter: 'rise' },
  terracotta: { near: ['jug', 'amphora', 'owl'], far: ['amphora', 'jug', 'amphora', 'bull'], vase: 'amphora', pillar: 'amphora', swing: 'jug', center: 'owl', carry: 'bull', enter: 'rise' },
  celadon: { near: ['koi', 'hare', 'gourd'], far: ['gourd', 'moonjar', 'koi', 'meiping'], vase: 'gourd', pillar: 'meiping', swing: 'bell', center: 'koi', carry: 'owl', enter: 'float' },
  majolica: { near: ['jug', 'songbird', 'teapot'], far: ['jug', 'gingerjar', 'teapot', 'candlestick'], vase: 'jug', pillar: 'candlestick', swing: 'teacup', center: 'songbird', carry: 'cat', enter: 'flip' },
  rose: { near: ['teacup', 'dancer', 'hare', 'teapot'], far: ['teapot', 'cup_stack', 'dancer', 'teacup'], vase: 'dancer', pillar: 'candlestick', swing: 'teacup', center: 'dancer', carry: 'dancer', enter: 'swirl' },
  raku: { near: ['moonjar', 'owl', 'teapot'], far: ['moonjar', 'gourd', 'teapot', 'meiping'], vase: 'gourd', pillar: 'meiping', swing: 'bell', center: 'owl', carry: 'owl', enter: 'mend' },
  moon: { near: ['hare', 'owl', 'moonjar'], far: ['pagoda', 'meiping', 'hare', 'moonjar'], vase: 'meiping', pillar: 'candlestick', swing: 'bell', center: 'hare', carry: 'cat', enter: 'drop' },
  oxblood: { near: ['gingerjar', 'elephant', 'bull'], far: ['pagoda', 'gingerjar', 'meiping', 'pagoda'], vase: 'gingerjar', pillar: 'meiping', swing: 'bell', center: 'elephant', carry: 'elephant', enter: 'rise' },
  bisque: { near: ['dancer', 'candlestick', 'songbird'], far: ['candlestick', 'amphora', 'dancer', 'moonjar'], vase: 'amphora', pillar: 'candlestick', swing: 'bell', center: 'dancer', carry: 'dancer', enter: 'drop' },
  kiln: { near: ['cup_stack', 'moonjar', 'jug'], far: ['jug', 'cup_stack', 'moonjar', 'teapot'], vase: 'cup_stack', pillar: 'jug', swing: 'bell', center: 'moonjar', carry: 'cup_stack', enter: 'mend' },
  turquoise: { near: ['elephant', 'gourd', 'songbird'], far: ['gourd', 'pagoda', 'elephant', 'jug'], vase: 'gourd', pillar: 'candlestick', swing: 'bell', center: 'elephant', carry: 'elephant', enter: 'swirl' },
  memphis: { near: ['cat', 'cup_stack', 'elephant'], far: ['cat', 'cup_stack', 'candlestick', 'teapot'], vase: 'cup_stack', pillar: 'candlestick', swing: 'teacup', center: 'cat', carry: 'cat', enter: 'flip' },
};

const TOP = { dancer: 0.985, bull: 0.8, owl: 0.95, cat: 0.9, elephant: 0.74, cup_stack: 0.98 };

class Batch { // one draw call worth of copies
  constructor(scene, geo, attrs, max, mat, shadowMat) {
    this.geo = geo; this.max = max; this.n = 0; this.a = {};
    for (const k in attrs) { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * attrs[k]), attrs[k]); b.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, b); this.a[k] = b; }
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mat = mat; this.sh = shadowMat; scene.add(this.mesh);
  }
  set(k, i, x, y, z, w) { const a = this.a[k].array; i *= 4; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = w; }
  next() { return this.n < this.max ? this.n++ : this.max - 1; }
  flush() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const k in this.a) { const b = this.a[k]; b.clearUpdateRanges(); b.addUpdateRange(0, this.n * b.itemSize); b.needsUpdate = true; } }
}

export class Gfx {
  constructor(canvas, modelBuf, { hq = true, film = false } = {}) {
    this.hq = hq; this.film = film; this.canvas = canvas;
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false, depth: false }));
    r.autoClear = false; r.debug.checkShaderErrors = /[?&]glcheck/.test(location.search); // asking would stall on every program r.info.autoReset = true; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, 0.2, 420); this.sun = new THREE.OrthographicCamera(-15, 15, 15, -15, 1, 60);
    this.S = hq ? 1024 : 512; this.scale = 1;
    const aniso = Math.min(hq ? 16 : 4, r.capabilities.getMaxAnisotropy());
    const tex = (this.tex = new THREE.DataArrayTexture(new Uint8Array(this.S * this.S * 4 * SLOTS * PER), this.S, this.S, SLOTS * PER));
    tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = aniso; tex.addLayerUpdate(0); tex.needsUpdate = true; // the store is allocated empty; china arrives layer by layer
    const q4 = () => Array.from({ length: SLOTS }, () => V4());
    const depth = new THREE.DepthTexture(hq ? 2048 : 1024, hq ? 2048 : 1024, THREE.UnsignedIntType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.shRT = new THREE.WebGLRenderTarget(depth.image.width, depth.image.width, { depthTexture: depth, depthBuffer: true });
    const U = (this.U = {
      uCam: { value: V3() }, uSun: { value: V3(0, 1, 0) }, uSunCol: { value: V3() }, uTop: { value: V3() }, uMid: { value: V3() }, uLow: { value: V3() }, uAbyss: { value: V3() }, uWinA: { value: V3() }, uWinB: { value: V3() }, uRight: { value: V3() }, uFwd: { value: V3() },
      uTime: { value: 0 }, uAmb: { value: 1 }, uFogNear: { value: 17 }, uBaseY: { value: 0 }, uBeat: { value: 0 }, uWinI: { value: 1 }, uMarble: { value: V4(0, 5, 0, MARBLE) }, uMarbleCol: { value: V3() },
      uShadow: { value: depth }, uShadowMat: { value: new THREE.Matrix4() }, uShadowPx: { value: 1 / depth.image.width }, uVP: { value: new THREE.Matrix4() },
      uTex: { value: tex }, uMat: { value: q4() }, uPlate: { value: q4() }, uBody: { value: q4() }, uClay: { value: q4() }, uAcc: { value: q4() }, uPole: { value: q4() },
    });
    this.lightVP = { value: new THREE.Matrix4() };
    const defs = hq ? { HQ: 1, STEPS: 40 } : { STEPS: 18 };
    const mat = (vs, fs, u = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...u }, defines: defs, ...o });
    const dep = (m, fs = S.DEPTH_FS) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: m.vertexShader, fragmentShader: fs, uniforms: { ...m.uniforms, uVP: this.lightVP }, defines: defs, side: THREE.DoubleSide });
    // sky
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
    this.skyU = { uPanoA: { value: blank }, uPanoB: { value: blank }, uWipe: { value: V4() }, uRotA: { value: 0 }, uRotB: { value: 0 }, uSeaA: { value: V4() }, uSeaB: { value: V4() } };
    for (const s of 'AB') for (const k of ['uTop', 'uMid', 'uLow', 'uAbyss']) this.skyU[k + s] = { value: V3() };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), mat(S.SKY_VS, S.SKY_FS, this.skyU, { side: THREE.BackSide, depthWrite: false, depthTest: true })); sky.frustumCulled = false; sky.renderOrder = 50; this.sky = sky; this.scene.add(sky);
    // plates, poles
    this.plateU = { uSpot: { value: V4() }, uRing: { value: V4() } };
    const pg = plateGeometry(hq ? 72 : 36, hq ? 1 : 0); this.plateU.uSites = { value: pg.userData.sites }; const pm = mat(S.PLATE_VS, S.PLATE_FS(), this.plateU, { side: THREE.DoubleSide });
    this.plates = new Batch(this.scene, pg, { iPos: 4, iRot: 4, iMisc: 4, iState: 4, iImp: 4 }, 230, pm, dep(pm, S.PLATE_DEPTH_FS));
    const lm = mat(S.POLE_VS, S.POLE_FS); this.poles = new Batch(this.scene, poleGeometry(hq ? 20 : 10), { iPos: 4, iLean: 4 }, 140, lm, dep(lm));
    // models
    this.models = readModels(modelBuf); this.batches = {};
    const IA = { iPos: 4, iQuat: 4, iMisc: 4 };
    this.mk = (name, geo, dim, max) => { const m = mat(S.MODEL_VS, S.MODEL_FS, { uDim: { value: new THREE.Vector2(dim[0], dim[1]) } }, { side: THREE.DoubleSide }); return (this.batches[name] = new Batch(this.scene, geo, IA, max, m, dep(m))); };
    for (const k in this.models) { const m = this.models[k]; if (!k.startsWith('shard')) this.mk(k + '-hi', m.hi, [m.height, m.radius], 26); this.mk(k + '-lo', m.lo, [m.height, m.radius], k.startsWith('shard') ? 120 : 60); }
    this.mk('bead', bead(hq ? 14 : 8), [1, 1], 120); this.mk('rope', rope(), [1, 1], 60); this.mk('ring', ringGeo(hq ? 96 : 48), [1, 1], 6); this.mk('shelf', shelf(), [1, 1], 6);
    // the marble
    this.mU = { uSpin: { value: new THREE.Matrix3() }, uCoreA: { value: V3() }, uCoreB: { value: V3() }, uUnder: { value: V4() }, uUnderLayer: { value: 0 }, uUnderSlot: { value: 0 }, uUnderRot: { value: new THREE.Matrix2() }, uGilt: { value: 0 }, uGrow: { value: 1 } };
    const mm = mat(S.MARBLE_VS, S.MARBLE_FS, this.mU); this.marble = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mm); this.marble.frustumCulled = false; this.marble.userData.sh = dep(mm); this.scene.add(this.marble);
    // steam, glitter, petals
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]);
    this.camU = { uCamR: { value: V3() }, uCamU: { value: V3() } };
    this.puffs = new Batch(this.scene, q, { iPos: 4, iCol: 4, iShape: 4 }, 700, mat(S.PUFF_VS, S.PUFF_FS, this.camU, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide }), null); this.puffs.mesh.renderOrder = 100;
    this.parts = []; this.debris = []; this.motes = []; const rng = new Rng(5); for (let i = 0; i < (hq ? 130 : 60); i++) this.motes.push([rng.next(), rng.next(), rng.next(), rng.next()]);
    // after the picture
    const pq = new THREE.BufferGeometry(); pq.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 3, -1, -1, 3], 2));
    pq.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); this.post = new THREE.Mesh(pq); this.post.frustumCulled = false; this.postScene = new THREE.Scene(); this.postScene.add(this.post); this.postCam = new THREE.Camera();
    const pmx = (fs, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;' + S.QUAD_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.dofM = pmx(S.DOF_FS, { uT: { value: null }, uD: { value: null }, uPx: { value: new THREE.Vector2() }, uLens: { value: V3(9, 1.1, 1.6) }, uNF: { value: new THREE.Vector2(0.2, 420) } });
    this.downM = pmx(S.DOWN_FS, { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.upM = pmx(S.UP_FS, { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } }); this.upM.blending = THREE.AdditiveBlending; this.upM.transparent = true;
    this.finM = pmx(S.FINAL_FS, { uT: { value: null }, uB: { value: null }, uG: { value: null }, uBloom: { value: 0.11 }, uTime: { value: 0 }, uDof: { value: 0 }, uDim: { value: 0 }, uFlash: { value: 0 }, uRes: { value: new THREE.Vector2() }, uTint: { value: V3(1, 1, 1) } });
    // the painter
    this.slots = Array.from({ length: SLOTS }, () => ({ place: null, used: 0, ready: 0 })); this.panos = new Map(); this.blank = blank; this.jobs = new Map(); this.jobId = 0; this.uploads = []; this.clock = 0;
    try { // one painter for the skies, two for the china
      this.worker = [0, 1, 2].map(() => { const w = new Worker(new URL('painter.worker.js', document.baseURI)); w.onmessage = (e) => { const f = this.jobs.get(e.data.id); this.jobs.delete(e.data.id); f && f(e.data.data); }; w.onerror = () => { if (!this.worker) return; this.worker = null; for (const [, f] of this.jobs) f.retry(); this.jobs.clear(); }; return w; });
    } catch { this.worker = null; }
    this.eye = { x: 0, y: 0, h: 0, lift: 0, fov: 0, shake: 0, roll: 0, dist: 0 }; this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.spin = new THREE.Quaternion(); this.flash = 0; this.gilt = 0; this.dim = 0;
    this.resize();
  }

  // hand every shader to the driver at once, ask for nothing, and let it breathe before the first picture
  async compileAll() { const sc = new THREE.Scene(), g = this.plates.geo, b = this.batches['bead']; for (const m of [this.plates.mat, this.plates.sh, this.poles.mat, this.poles.sh, b.mat, b.sh, this.marble.material, this.marble.userData.sh, this.puffs.mat, this.sky.material]) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; sc.add(q); } this.r.compile(sc, this.cam); this.r.getContext().flush(); await new Promise((r) => setTimeout(r, 60)); }

  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), cap = this.film ? 1 : this.hq ? 2 : 2, px = Math.min(devicePixelRatio || 1, cap) * this.scale;
    this.r.setPixelRatio(1); const W = Math.round(w * px), H = Math.round(h * px); this.r.setSize(W, H, false); this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px'; this.W = W; this.H = H; this.aspect = w / h;
    for (const t of [this.rt, this.dofRT, ...(this.mips || [])]) t && t.dispose();
    const d = this.hq ? new THREE.DepthTexture(W, H, THREE.UnsignedIntType) : null; this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: d });
    const half = (k) => new THREE.WebGLRenderTarget(Math.max(1, W >> k), Math.max(1, H >> k), { type: THREE.HalfFloatType, depthBuffer: false });
    this.dofRT = this.hq ? half(1) : null; this.mips = []; for (let i = 1; i <= (this.hq ? 6 : 5); i++) this.mips.push(half(i + (this.hq ? 0 : 1)));
  }

  // ---------------------------------------------------- the painter's shelves
  paint(msg) { return new Promise((res) => { const id = ++this.jobId; if (this.worker) { const f = (d) => res(d); f.retry = () => import('./painter.worker.js').then((m) => res(m.job(msg))); this.jobs.set(id, f); this.worker[msg.what === 'sky' ? 0 : 1 + (id % 2)].postMessage({ ...msg, id }); } else import('./painter.worker.js').then((m) => res(m.job(msg))); }); }
  slot(place, pin = 0) {
    let i = this.slots.findIndex((s) => s.place === place);
    if (i < 0) {
      const t = this.clock; let best = -1, age = Infinity; this.slots.forEach((s, j) => { if (s.used < age) { age = s.used; best = j; } }); i = best; const s = this.slots[i]; s.place = place; s.ready = 0; s.used = t; s.loaded = 0;
      const L = LOOKS[place], set = (u, hex, w) => { const c = lin(hex); this.U[u].value[i].set(c.x, c.y, c.z, w); };
      set('uPlate', L.plate, 0); set('uBody', L.body, 0); set('uPole', L.pole, 1); const acc = L.c.find((c) => c !== 'gold'); set('uAcc', place === 'raku' ? '#b04c2c' : place === 'bisque' ? '#cfc2ac' : acc, 1);
      const clay = { terracotta: '#b5582c', raku: '#8a5a43', kiln: '#ff8a3a', celadon: '#d8d3c4', oxblood: '#f1dcc4', bisque: '#efe6d8' }[place] || '#f4ede2'; set('uClay', clay, L.glow); this.U.uMat.value[i].set(L.rough, L.coat, L.crackle, L.trans);
      s.wait = []; for (let v = 0; v < PER; v++) s.wait.push(this.paint({ what: 'ware', S: this.S, place, variant: v }).then((d) => new Promise((ok) => this.uploads.push({ i, v, d, place, ok }))));
    }
    this.slots[i].used = this.clock + pin; return i;
  }
  pano(place) {
    let p = this.panos.get(place); if (p) { p.used = this.clock; return p; }
    const H = this.hq ? 1024 : 512, W = H * 4; p = { tex: null, used: this.clock, place }; this.panos.set(place, p);
    p.wait = this.paint({ what: 'sky', W, H, place }).then((d) => { const t = new THREE.DataTexture(new Uint8Array(d.buffer), W, H); t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.premultiplyAlpha = false; t.anisotropy = 4; t.needsUpdate = true; p.tex = t; });
    if (this.panos.size > 4) { let old = null; for (const q of this.panos.values()) if (q !== p && (!old || q.used < old.used)) old = q; if (old && old.tex) { old.tex.dispose(); this.panos.delete(old.place); } }
    return p;
  }
  async warm(places) { const w = []; for (const b of places) { this.clock += 0.001; w.push(this.pano(b.sky).wait); const s = this.slots[this.slot(b.id)]; if (s.wait) w.push(...s.wait); } const all = Promise.all(w); let done = false; all.then(() => (done = true)); while (!done) { this.upload(99); await new Promise((r) => setTimeout(r, 4)); } this.upload(99); }
  upload(n) { while (n-- > 0 && this.uploads.length) { const u = this.uploads.shift(), s = this.slots[u.i]; if (s.place === u.place) { const at = u.i * PER + u.v; this.tex.image.data.set(u.d, at * this.S * this.S * 4); this.tex.addLayerUpdate(at); this.tex.needsUpdate = true; s.loaded++; if (s.loaded >= PER) s.full = true; } u.ok(); } }

  // ---------------------------------------------------- the track in space
  setWorld(world) { this.world = world; this.parts.length = 0; this.ringAge = 9; this.skyOf = null; this.eye.y = 0; this.eye.x = 0; this.eye.h = 0; this.eye.lift = 0; this.eye.snap = true; this.dim = 0; this.debris.length = 0; this.puffT = 0; }
  frame(i) {
    const R = this.world.rows, r = R[i]; if (r.fr) return r.fr; if (i === 0) return (r.fr = { x: 0, z: 0, h: 0 });
    const a = this.frame(i - 1), h = a.h + r.turn * Math.min(r.db, 2), m = (a.h + h) / 2, d = r.s - R[i - 1].s; return (r.fr = { x: a.x + Math.sin(m) * d, z: a.z - Math.cos(m) * d, h });
  }
  at(i, x, ds, out) { const f = this.frame(i), c = Math.cos(f.h), s = Math.sin(f.h); return out.set(f.x + c * x + s * ds, 0, f.z + s * x - c * ds); }
  mid(i, u, x, out) { const a = this.at(i - 1, x, 0, this._a || (this._a = V3())), b = this.at(i, x, 0, this._b || (this._b = V3())); return out.copy(a).lerp(b, u); }

  put(name, pos, scale, quat, slot, kind, variant = 4) { const b = this.batches[name]; if (!b) return; const i = b.next(); b.set('iPos', i, pos.x, pos.y, pos.z, scale); b.set('iQuat', i, quat.x, quat.y, quat.z, quat.w); b.set('iMisc', i, slot * PER + variant, slot, kind, 0); }
  pole(x, y, z, r, lx, lz, slot) { const i = this.poles.next(); this.poles.set('iPos', i, x, y, z, r); this.poles.set('iLean', i, lx, lz, slot, this.golden ? 1 : 0); }
  plate(x, y, z, r, spin, tx, tz, depth, layer, slot, sq, half, brk, crack, gold, form, ix, iz, age, seed) { const i = this.plates.next(), b = this.plates; b.set('iPos', i, x, y, z, r); b.set('iRot', i, spin, tx, tz, depth); b.set('iMisc', i, layer, slot, sq, half); b.set('iState', i, brk, crack, gold, form); b.set('iImp', i, ix, iz, age, seed); }
  yaw(a) { return this.q.setFromAxisAngle(this._up || (this._up = V3(0, 1, 0)), a); }

  // ---------------------------------------------------- little bursts
  burst(p, n, o = {}) { const { col = '#fff', v = 2.4, up = 2.5, size = 0.06, life = 0.7, kind = 1, g = 7, spread = 0.1 } = o; const c = lin(col); for (let i = 0; i < n && this.parts.length < 420; i++) { const a = Math.random() * 6.283, s = v * (0.35 + 0.65 * Math.random()); this.parts.push({ x: p.x + Math.cos(a) * spread, y: p.y, z: p.z + Math.sin(a) * spread, vx: Math.cos(a) * s + (o.vx || 0), vy: up * (0.4 + 0.8 * Math.random()), vz: Math.sin(a) * s + (o.vz || 0), g, size: size * (0.6 + 0.8 * Math.random()), life, t: 0, kind, c, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, a: o.a ?? 1, grow: o.grow || 0 }); } }
  smash(p, n, slot, v = 4, r = 0.4, h = 1, vx = 0, vz = 0) { for (let i = 0; i < n && this.debris.length < 220; i++) { const a = Math.random() * 6.283, s = v * (0.2 + 0.8 * Math.random()); this.debris.push({ m: 'shard' + (i % 3) + '-lo', x: p.x + Math.cos(a) * r, y: p.y + Math.random() * h, z: p.z + Math.sin(a) * r, vx: Math.cos(a) * s + vx, vy: 1 + Math.random() * v, vz: Math.sin(a) * s + vz, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, 0)), ax: V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), w: 4 + Math.random() * 12, size: (0.12 + 0.34 * Math.random()) * (n > 20 ? 1.1 : 0.8), t: 0, slot, kind: i % 4 === 0 ? 4 : 1 }); } }

  // what happened in the rules, made visible
  event(e, t) {
    const R = this.world.rows;
    if (e.type === 'land') {
      const p = e.plate, i = e.row.i, f = this.frame(i), fx = (p.fx ||= {}); fx.land = t; fx.safe = !!e.idle; fx.va = (-e.off / p.r) * -(1.6 + 3.4 * (1 - e.center)) * 1.0; fx.vy = -(1.1 + 1.1 * Math.min(1, e.row.hop / 2.5)); fx.gold = e.perfect ? 1 : 0; fx.ix = e.off / p.r;
      this.at(i, plateX(p, e.row.beat) + e.off, 0, this.ringP || (this.ringP = V3())); this.ringP.y = e.row.y; this.ringAge = 0; this.ringGold = e.perfect ? 1 : 0; this.ringPlate = p;
      const q = this.ringP.clone(); q.y += 0.06; const look = LOOKS[R[0] && this.world.blocks[e.row.block].id];
      if (e.perfect) { this.burst(q, Math.min(26, 8 + e.streak * 2), { col: '#ffc860', v: 2.6 + Math.min(2, e.streak * 0.15), up: 3.2, size: 0.075, life: 0.75 }); this.gilt = Math.min(1, e.streak / 8); } else if (e.streak === 0) this.gilt *= 0.3;
      this.burst(q, 5, { col: look.plate, v: 1.6, up: 1.2, size: 0.13, life: 0.5, kind: 4, g: 1, a: 0.5 });
      if (e.rim) { this.smash(q, 7, this.slot(this.world.blocks[e.row.block].id), 2.2, 0.1, 0.1); this.eye.shake = Math.max(this.eye.shake, 0.5); }
      this.eye.shake = Math.max(this.eye.shake, e.row.hop > 3 ? 0.6 : 0.14); if (e.row.kind === 'arrive') { this.flash = 1; this.eye.shake = 1; this.burst(q, 30, { col: '#ffffff', v: 5, up: 2, size: 0.3, life: 0.8, kind: 4, g: 2, a: 0.4 }); }
    } else if (e.type === 'bead') { const p = V3().copy(this.mp); this.burst(p, 6, { col: '#ffd27a', v: 1.5, up: 1.4, size: 0.06, life: 0.45, g: 2 }); }
    else if (e.type === 'graze') { const p = V3().copy(this.mp); this.burst(p, 12, { col: '#ffffff', v: 2.5, up: 1.5, size: 0.06, life: 0.5, g: 1 }); this.eye.roll = -e.side * 0.035; this.eye.shake = Math.max(this.eye.shake, 0.25); }
    else if (e.type === 'die') {
      this.dead = { t, reason: e.reason, p: this.mp.clone(), row: e.row, obs: e.obs }; if (e.plate) { (e.plate.fx ||= {}).brk = t; this.smash(this.mp, 14, this.slot(this.world.blocks[e.row.block].id), 3, 0.3, 0.1); }
      if (e.reason === 'missed') { // a dotted line from where the marble came down to the rim it needed
        const row = e.row, i = row.i; let best = null, bd = 9; for (const p of row.plates) if (!p.cracked) { const d = Math.abs(e.x - plateX(p, row.beat)) - p.hw; if (d < bd) { bd = d; best = p; } }
        if (best) { const cx = plateX(best, row.beat), rim = cx + Math.sign(e.x - cx) * best.hw, n = Math.max(2, Math.round(Math.abs(e.x - rim) / 0.16)), q = V3(), col = lin('#ff4a2a'); for (let k = 0; k <= n; k++) { this.at(i, lerp(rim, e.x, k / n), 0, q); this.parts.push({ x: q.x, y: row.y + 0.1, z: q.z, vx: 0, vy: 0, vz: 0, g: 0, size: k === n ? 0.1 : 0.055, life: 1.5, t: 0, kind: 4, c: col, rot: 0, vr: 0, a: 1.2, grow: 0 }); } (best.fx ||= {}).land = t; best.fx.safe = true; best.fx.va = (e.x > cx ? -1 : 1) * -1.6; best.fx.vy = 0; }
      }
      if (e.obs) { e.obs.smashed = t; const p = this.mp.clone(); p.y -= 0.8; if (e.obs.model !== 'bull') this.smash(p, 60, this.slot(this.world.blocks[R[this.si].block].id), 5, 0.3, 1.6); this.eye.shake = 1.4; }
    }
  }

  // ---------------------------------------------------- one frame. v: { t, beat, dt, idle, mx, my, dead }
  render(sim, v) {
    const U = this.U, W = this.world, R = W.rows, dt = v.dt, t = v.t, beat = v.beat, si = (this.si = Math.min(sim.i, R.length - 1)); this.clock += dt; W.ensure(si + 20);
    this.simS = sim.s; this.idle = v.idle; const A = R[si - 1], B = R[si], u = v.idle ? 0 : sim.u, pulse = Math.exp(-5 * (v.phase || 0));
    // ---- which places
    const blk = W.blocks[A.block], nxt = W.blocks[A.block + 1]; const slotOf = {}; for (const b of [W.blocks[A.block - 1], blk, nxt]) if (b) slotOf[b.index] = this.slot(b.id); if (this.nextOpener) this.slot(this.nextOpener); this.upload(1);
    for (let i = 0; i < SLOTS; i++) { const s = this.slots[i], k = clamp((s.loaded || 0) >= PER ? (s.ready += dt * 3) : 0, 0, 1); U.uPlate.value[i].w = k; U.uBody.value[i].w = k; }
    const leap = B.kind === 'arrive' && A.kind === 'launch' && !v.idle ? smooth(0.06, 0.86, u) : 0;
    const LA = LOOKS[blk.sky], LB = nxt ? LOOKS[nxt.sky] : LA, tint = smooth(0.28, 0.64, leap); const col = (k) => lin(LA[k]).lerp(lin(LB[k]), tint); for (const [u, L] of [[this.skyU.uSeaA, LA], [this.skyU.uSeaB, LB]]) { const c = lin(L.sea[1]); u.value.set(c.x, c.y, c.z, L.sea[0]); }
    U.uTop.value.copy(col('top')); U.uMid.value.copy(col('mid')); U.uLow.value.copy(col('low')); U.uAbyss.value.copy(col('abyss')); U.uSunCol.value.copy(col('sun')).multiplyScalar(lerp(LA.sunI, LB.sunI, tint)); U.uAmb.value = lerp(LA.amb, LB.amb, tint);
    for (const [s, L] of [['A', LA], ['B', LB]]) for (const [a, b] of [['uTop', 'top'], ['uMid', 'mid'], ['uLow', 'low'], ['uAbyss', 'abyss']]) this.skyU[a + s].value.copy(lin(L[b]));
    const pa = this.pano(blk.sky), pb = nxt ? this.pano(nxt.sky) : pa; this.skyU.uPanoA.value = pa.tex || this.blank; this.skyU.uPanoB.value = pb.tex || this.blank;
    if (blk.rot === undefined) blk.rot = -this.frame(Math.max(0, blk.first)).h / (Math.PI * 2) + (blk.index ? 0.02 : 0); if (nxt && nxt.rot === undefined) { W.ensure(nxt.first + 1); nxt.rot = -this.frame(nxt.first).h / (Math.PI * 2) + 0.02; } this.skyU.uRotA.value = blk.rot; this.skyU.uRotB.value = nxt ? nxt.rot : 0;
    const glaze = LOOKS[blk.id], gl2 = nxt ? LOOKS[nxt.id] : glaze; this.mU.uCoreA.value.copy(lin(glaze.marble[0]).lerp(lin(gl2.marble[0]), leap)); this.mU.uCoreB.value.copy(lin(glaze.marble[1]).lerp(lin(gl2.marble[1]), leap)); U.uMarbleCol.value.copy(this.mU.uCoreA.value).multiplyScalar(0.8);
    // ---- the marble
    const mp = (this.mp ||= V3()), old = (this.mo ||= V3()); old.copy(mp);
    if (v.dead) mp.copy(v.dead); else if (v.idle) { this.at(0, sim.x, 0, mp); mp.y = v.y + MARBLE; } else { this.mid(si, u, sim.x, mp); mp.y = sim.y + MARBLE; }
    const under = !v.idle && u > 0.5 ? B : A; if (!v.dead) { const fxp = (under === A ? this.ringPlate : null); if (fxp && fxp.fx) mp.y += Math.min(0, fxp.fx.y || 0) * Math.max(0, 1 - u * 8); }
    const spd = old.distanceTo(mp); if (dt > 0 && spd < 3) { const ax = V3(mp.z - old.z, 0, -(mp.x - old.x)); const l = ax.length(); if (l > 1e-5) { ax.multiplyScalar(1 / l); this.q2.setFromAxisAngle(ax, (l / MARBLE) * 0.42); this.spin.premultiply(this.q2); } } else old.copy(mp);
    U.uMarble.value.set(mp.x, mp.y, mp.z, MARBLE); this.mU.uSpin.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.spin).transpose()); this.mU.uGilt.value += (this.gilt - this.mU.uGilt.value) * Math.min(1, dt * 6); this.gilt = v.streak ? Math.min(1, v.streak / 8) : this.gilt * Math.exp(-dt * 2);
    // ---- the camera
    const E = this.eye, f0 = this.frame(si - 1), f1 = this.frame(si), hu = u * u * (3 - 2 * u), hd = lerp(f0.h, f1.h, v.idle ? 0 : hu), k = E.snap ? 1 : 1 - Math.exp(-dt * 5), k2 = E.snap ? 1 : 1 - Math.exp(-dt * 7); E.snap = false;
    const port = clamp((1.25 - this.aspect) / 0.75, 0, 1), big = B.db >= 4 && !v.idle ? Math.sin(Math.PI * u) : 0, base = lerp(A.y, B.y, v.idle ? 0 : u) + (B.db >= 2 && !v.idle ? B.hop * 4 * u * (1 - u) * 0.55 : 0);
    E.h += (hd - E.h) * k; E.x += (sim.x - E.x) * k2; E.y += ((v.dead ? Math.max(mp.y, base - 4) : base) - E.y) * k; E.lift += (big - E.lift) * k; E.shake *= Math.exp(-dt * 7); E.roll *= Math.exp(-dt * 4);
    const c = Math.cos(E.h), s = Math.sin(E.h), P = this.mid(si, v.idle ? 0 : u, 0, V3()), back = lerp(8.7, 9.7, port) + E.lift * 1.4, up = lerp(4.5, 6.2, port) + E.lift * 0.6, ahead = lerp(9.5, 7.2, port);
    const sh = E.shake * 0.09, sx = Math.sin(t * 61) * sh, sy = Math.sin(t * 83 + 1) * sh; const ex = E.x * lerp(0.5, 0.42, port);
    this.cam.position.set(P.x + c * ex - s * back + sx, E.y + up + sy - pulse * 0.02, P.z + s * ex + c * back); const aim = V3(P.x + c * E.x * 0.62 + s * ahead, E.y + lerp(0.62, 0.15, port) + E.lift * 0.8, P.z + s * E.x * 0.62 - c * ahead);
    if (v.dead) { aim.lerp(mp, 0.35 * v.deadK); } this.cam.up.set(Math.sin(E.roll) * c, 1, Math.sin(E.roll) * s); this.cam.lookAt(aim);
    const hf = lerp(0, 38.5, port); let fov = port > 0 ? lerp(47, (2 * Math.atan(Math.tan((hf * Math.PI) / 360) / this.aspect) * 180) / Math.PI, port) : 47; fov = Math.min(fov, 80) + E.lift * 6; this.cam.fov = fov; this.cam.aspect = this.aspect; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    U.uVP.value.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse); U.uCam.value.copy(this.cam.position); U.uFwd.value.set(s, 0, -c); U.uRight.value.set(c, 0, s); U.uTime.value = t; U.uBeat.value = beat; U.uBaseY.value = E.y;
    const dir = (x, y, z, o) => o.set(c * x + s * z, y, s * x - c * z).normalize(); dir(-0.62, 1.15, 0.28, U.uSun.value); dir(-0.42, 0.62, 1, U.uWinA.value); dir(1.1, 0.45, 0.1, U.uWinB.value); U.uWinI.value = lerp(LA.rough > 0.5 ? 0.3 : 1, LB.rough > 0.5 ? 0.3 : 1, leap); this.sky.position.copy(this.cam.position);
    this.skyU.uWipe.value.set(s, 0.05, -c, leap);
    // ---- rows
    const past = R[si - 14]; if (past && past.dec) { past.dec = null; past.obs = []; past.beads = []; }
    for (const b of [this.plates, this.poles]) b.n = 0; for (const k in this.batches) this.batches[k].n = 0; this.puffs.n = 0;
    const tmp = V3(), tp = V3(); const lo = Math.max(0, si - 6); let hi = si; while (hi < R.length - 1 && R[hi].beat < A.beat + 17) hi++;
    this.plateU.uSpot.value.w = 0; this.ringAge += dt;
    for (let i = lo; i <= hi; i++) {
      const row = R[i], b = W.blocks[row.block], sl = slotOf[b.index]; if (sl === undefined) continue; this.golden = b.gold; const f = this.frame(i), cast = CAST[b.id], away = row.beat - beat, look = LOOKS[b.id];
      const inn = i === 0 ? 1 : row.kind === 'arrive' ? smooth(7, 3.5, away) : smooth(12.5, 9.5, away), q = 1 - inn; const bob = -0.05 * pulse * (i > si ? 1 : 0);
      if (inn <= 0) continue;
      row.look ||= {}; row.plates.forEach((p, j) => {
        const fx = (p.fx ||= {}), h = hash(row.seed, j), bt = v.idle ? 0 : Math.min(beat, row.beat + 4); const x = plateX(p, bt) - (p.off || 0), ds = plateS(p, bt, 0); this.at(i, x, ds, tmp);
        let y = row.y + bob, form = 1, tx = 0, tz = 0, spin = f.h + (p.half ? 0 : p.kind === 'tile' ? 0 : ((h % 628) / 100) + t * ((h >>> 10) % 2 ? 0.5 : -0.5) * (row.kind === 'start' ? 0 : 1)), drop = 0;
        switch (cast.enter) { case 'rise': y -= 9 * q * q; break; case 'drop': y += 16 * q * q * q; break; case 'flip': y -= 5 * q * q; tx = q * 5.5; break; case 'mend': form = 1 - q * 1.2; break; case 'float': y -= 5 * q * q; tmp.x += Math.cos(f.h) * Math.sin(q * 3 + h) * 2.5 * q; break; case 'swirl': { const a = q * 4; const r = q * 7; tmp.x += Math.cos(a + h) * r; tmp.z += Math.sin(a + h) * r; y -= 3 * q; break; } }
        // springs: the plate dips, tips towards where it was hit, and rattles
        if (fx.land !== undefined && dt > 0) { const n = 3; for (let z = 0; z < n; z++) { const d = dt / n; fx.vy += (-(fx.y || 0) * 420 - fx.vy * 13) * d; fx.y = (fx.y || 0) + fx.vy * d; fx.va += (-(fx.a || 0) * 260 - fx.va * 6) * d; fx.a = (fx.a || 0) + fx.va * d; } }
        if (p.cracked) { fx.a = 0.05 * Math.sin(t * 9 + h) + 0.03 * Math.sin(t * 23); }
        const since = fx.land === undefined ? -1 : t - fx.land; let crack = since >= 0 && !fx.safe ? smooth(0, 0.09, since) : 0; if (p.cracked) crack = 2;
        if (fx.brk === undefined && row.gone !== undefined) fx.brk = row.gone + j * 0.05; let brk = fx.brk === undefined ? 0 : Math.max(0, t - fx.brk); if (brk > 3) return;
        y += fx.y || 0; const a = fx.a || 0; tx += Math.sin(f.h) * a + (brk > 0 ? 0 : 0); tz += -Math.cos(f.h) * a; if (brk > 0) { y -= 3 * brk * brk; }
        const gold = fx.gold ? 1 : 0, best = this.bestRow && i === this.bestRow ? 1.9 : 0; let depth = p.kind === 'bowl' ? 2.3 : p.kind === 'launch' ? 2.2 : p.kind === 'platter' ? 0.75 : p.kind === 'saucer' ? 1.25 : row.floor ? 0.42 : 1; const layer = sl * PER + (row.kind === 'start' ? 0 : p.lure ? 2 : (h >>> 3) % 4);
        this.plate(tmp.x, y, tmp.z, p.r, spin, tx, tz, depth, layer, sl, row.floor ? 1.16 : p.kind === 'tile' ? 1 : 0, p.half ? p.half : 0, brk, crack, Math.max(gold, best), form, fx.ix || 0, 0, since > 0 && this.ringPlate === p ? this.ringAge : 0, (h % 1000) / 1000);
        if (row.floor) { // tiles laid edge to edge, with more tiles between the rows
          const nx = R[i + 1]; if (nx && nx.floor && nx.plates.some((w) => w.lane === p.lane)) { const g = nx.gone === undefined && row.gone === undefined ? 0 : Math.max(0, t - (row.gone ?? 1e9) - 0.12); if (g < 3) { this.mid(i + 1, 0.5, x, tp); this.plate(tp.x, (row.y + nx.y) / 2 + bob - 9 * q * q - 5 * g * g, tp.z, p.r, f.h, 0, 0, 0.42, sl * PER + ((h >>> 5) % 4), sl, 1.16, 0, g, 0, 0, form, 0, 0, 0, 0.4); } }
        } else if (row.look.hang && p.mv && !p.mv.orbit) { const fall = brk > 0 ? -12 * brk : 0; if (i >= si) for (const w of [0, 2.094, 4.189]) { tp.set(tmp.x + Math.cos(w + h) * p.r * 0.93, y + 0.1 * depth * p.r - fall, tmp.z + Math.sin(w + h) * p.r * 0.93); this.q2.setFromAxisAngle(V3(Math.sin(w + h), 0, -Math.cos(w + h)), 0.066 * p.r); this.put('rope', tp, 1, this.q2, sl, 4); } }
        else if (form > 0.6 || cast.enter !== 'mend') { const fall = brk > 0 ? 7 * brk * brk : 0; let py = y - 0.06 * p.r * depth - fall * 0.5; const L = row.look;
          if (L && L.carry && !p.cracked) { const m = cast.carry, sc = (m === 'bull' ? 1.5 : 1.75) * Math.min(1.1, p.r), hop = 0.05 * Math.abs(Math.sin((beat + row.i) * Math.PI)); py -= TOP[m] * sc + fall * 0.6; tp.set(tmp.x, py + hop * 0, tmp.z); this.put(m + '-hi', tp, sc, this.yaw(-f.h + Math.PI * (m === 'bull' || m === 'elephant' ? 0.5 + (row.i % 2) : 1) + 0.12 * Math.sin(beat * Math.PI)), sl, 0, 4 + (row.i % 2)); this.plate(tp.x, py - 0.02, tp.z, this.models[m].base * sc * 1.25, h, 0, 0, 0.7, sl * PER + 1, sl, 0, 0, brk, 0, 0, 1, 0, 0, 0, 0.2); py -= 0.1; }
          else if (L && L.stack && !p.mv && brk === 0) for (let w = 1; w < 5; w++) { this.plate(tmp.x + 0.03 * Math.sin(h + w * 2), y - w * 0.13 * p.r, tmp.z + 0.03 * Math.cos(h + w * 3), p.r * (0.97 - 0.03 * w), spin + w, tx, tz, 1, sl * PER + ((h >>> 3) + w) % 4, sl, 0, 0, 0, 0, 0, form, 0, 0, 0, 0.2); py -= 0.13 * p.r; }
          this.pole(tmp.x, py - (p.mv && p.mv.orbit ? 0.1 : 0), tmp.z, 0.05 + 0.022 * p.r, a * p.r * 0.5 + fall * 0.4 * Math.sin(h), fall * 0.4, sl); }
      });
      // a carousel has an arm
      const orb = row.plates.find((p) => p.mv && p.mv.orbit); if (orb) { this.at(i, orb.x, 0, tmp); tmp.y = row.y - 0.5 - 9 * q * q; this.pole(tmp.x, tmp.y + 0.35, tmp.z, 0.16, 0, 0, sl); }
      if (i === si && !v.dead) { const p = row.plates[0]; this.at(i, sim.x, 0, tmp); this.plateU.uSpot.value.set(tmp.x, row.y, tmp.z, v.idle ? 0 : smooth(0, 0.3, u) * 0.95); }
      // obstacles
      for (const o of row.obs) this.obstacle(o, i, row, sl, cast, beat, t, q, b);
      // beads
      for (const bd of row.beads) if (!bd.got && !(v.idle && i > 9) && row.beat - beat < 9) { const m = this.mid(i, bd.f, bd.x, tmp), a = R[i - 1]; m.y = a.y + (row.y - a.y) * bd.f + 4 * row.hop * bd.f * (1 - bd.f) + MARBLE + 0.05 * Math.sin(t * 4 + bd.f * 9); const gone = bd.missed ? 0 : 1; if (gone) this.put('bead', m, 0.095 * (1 + pulse * 0.25) * smooth(9, 7.5, row.beat - beat), this.yaw(0), sl, 3); }
      if (row.wind) this.steam(i, row, sl, t, dt, beat, q, v);
      // the scenery
      for (const it of this.decor(i, row, b)) {
        this.at(i, it.x, it.ds, tmp); const far = it.scale > 3 || Math.abs(it.x) > 14, near = row.beat - beat < (it.scale > 3 ? 3 : this.hq ? 9 : 2.5), name = it.m + (near || (this.hq && far && Math.abs(it.x) < 18) ? '-hi' : '-lo'); const sway = 0.03 * Math.sin(t * 1.3 + it.h), rise = it.big ? 12 * q * q : 8 * q * q; tmp.y = row.y + it.y - rise - 0.07 * pulse * (it.big ? 1.5 : 1); if (it.x * 0 + (row.s - sim.s) < -3.2 && !v.idle) it.out = it.out || t; const fallen = row.gone !== undefined ? Math.max(0, t - row.gone - 0.25 - (it.h % 10) * 0.05) : 0; if (fallen > 2.5) continue; tmp.y -= fallen * fallen * 7;
        this.q2.setFromAxisAngle(V3(Math.cos(it.h), 0, Math.sin(it.h)), sway + fallen * 0.5); const Q = this.yaw(it.yaw - f.h).premultiply(this.q2); this.put(name, tmp, it.scale, Q, sl, it.kind, it.v);
        if (!it.big) { const md = this.models[it.m]; this.plate(tmp.x, tmp.y - 0.02, tmp.z, Math.max(md.base * 1.7, 0.45) * it.scale, it.h, sway, 0, 0.8, sl * PER + (it.h >> 2) % 4, sl, 0, 0, fallen > 0 ? fallen : 0, 0, 0, 1, 0, 0, 0, 0.3); this.pole(tmp.x, tmp.y - 0.08, tmp.z, 0.06 * it.scale + 0.03, sway * 2, 0, sl); } else this.pole(tmp.x, tmp.y + 0.05, tmp.z, it.scale * this.models[it.m].base * 0.36, 0, 0, sl);
      }
      if (row.ring && i > si - 4) { this.at(i, 0, 0, tmp); tmp.y = row.y + 1.3 - 12 * q * q; // it stays where it is and passes overhead
        this.put('ring', tmp, lerp(5.8, 9, port), this.yaw(-f.h), sl, 0, 4); }
    }
    // ---- debris, particles, motes
    const D = this.debris; for (let i = D.length - 1; i >= 0; i--) { const d = D[i]; d.t += dt; d.vy -= 15 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; this.q2.setFromAxisAngle(d.ax, d.w * dt); d.q.premultiply(this.q2); if (d.t > 2.2) { D.splice(i, 1); continue; } this.put(d.m, d, d.size, d.q, d.slot, d.kind); }
    const puff = (x, y, z, sz, c, a, rot, asp, kind) => { const i = this.puffs.next(); this.puffs.set('iPos', i, x, y, z, sz); this.puffs.set('iCol', i, c.x, c.y, c.z, a); this.puffs.set('iShape', i, rot, asp, kind, 0); };
    const T = this.parts; for (let i = T.length - 1; i >= 0; i--) { const p = T[i]; p.t += dt; if (p.t >= p.life) { T.splice(i, 1); continue; } p.vy -= p.g * dt; const dr = Math.exp(-dt * 1.6); p.vx *= dr; p.vz *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt; const l = p.t / p.life; puff(p.x, p.y, p.z, p.size * (1 + p.grow * l) * (p.kind === 1 ? 1 - l * 0.6 : 1), p.c, p.a * (1 - l) * (p.grow ? Math.min(1, l * (p.trail ? 3 : 6)) : 1), p.rot, 1, p.kind); }
    const mk = { petal: [2, 0.085], leaf: [2, 0.11], dust: [4, 0.02], snow: [4, 0.035], ember: [4, 0.03], confetti: [3, 0.055] }[LA.motes], mc = lin(LA.mote), ember = LA.motes === 'ember'; const bx = 26, by = 13, bz = 34, wrap = (a, n) => ((a % n) + n) % n; if (ember) mc.multiplyScalar(2.6);
    for (const m of this.motes) { const fall = (ember ? -1 : 1) * (0.35 + m[3] * 0.5), wx = m[0] * bx + Math.sin(t * 0.7 + m[3] * 40) * 0.6 + t * 0.3, wy = m[1] * by - t * fall, wz = m[2] * bz; const x = this.cam.position.x + wrap(wx - this.cam.position.x, bx) - bx / 2 + s * 12, y = E.y + wrap(wy - E.y, by) - by / 2 + 1.5, z = this.cam.position.z + wrap(wz - this.cam.position.z, bz) - bz / 2 - c * 12; const dy = Math.abs(y - E.y - 1.5) / (by / 2), near = (x - this.cam.position.x) * s - (z - this.cam.position.z) * c; if (near < 2.5) continue; puff(x, y, z, mk[1] * (0.6 + m[3]), mc, smooth(1, 0.7, dy) * 0.9 * smooth(2.5, 4.5, near), t * (0.5 + m[3]) + m[3] * 9, mk[0] === 2 ? 0.5 + 0.5 * Math.abs(Math.sin(t * 1.5 + m[0] * 30)) : 1, mk[0]); }
    if (!v.idle && !v.dead && dt > 0 && this.parts.length < 300) this.parts.push({ x: mp.x, y: mp.y, z: mp.z, vx: 0, vy: 0, vz: 0, g: 0, size: 0.24, life: 0.3, t: 0, kind: 0, c: U.uMarbleCol.value.clone().multiplyScalar(0.7).addScalar(0.25), rot: 0, vr: 0, a: 0.3 * Math.min(1, dt * 60), grow: -0.75, trail: 1 });
    if (this.gilt > 0.55 && !v.idle && !v.dead && dt > 0 && Math.random() < dt * 60 * this.gilt) this.burst(mp, 1, { col: '#ffcf6a', v: 0.4, up: 0.3, size: 0.06, life: 0.6, g: 1.5, spread: 0.2 });
    for (const b of [this.plates, this.poles, this.puffs]) b.flush(); for (const k in this.batches) this.batches[k].flush();
    // ---- refraction needs to know the plate under the marble
    { const p = under.plates.length > 1 ? under.plates.reduce((a, b) => (Math.abs(plateX(a, beat) - sim.x) < Math.abs(plateX(b, beat) - sim.x) ? a : b)) : under.plates[0]; const h = hash(under.seed, under.plates.indexOf(p)), fh = this.frame(under.i).h, sl = slotOf[under.block]; this.at(under.i, plateX(p, beat), 0, tmp); this.mU.uUnder.value.set(tmp.x, under.y, tmp.z, sl === undefined || (p.fx && p.fx.brk !== undefined) ? 0 : p.r); if (sl !== undefined) { this.mU.uUnderLayer.value = sl * PER + (under.kind === 'start' ? 0 : p.lure ? 2 : (h >>> 3) % 4); this.mU.uUnderSlot.value = sl; } const sp = fh + (p.half || p.kind === 'tile' ? 0 : (h % 628) / 100 + t * ((h >>> 10) % 2 ? 0.5 : -0.5) * (under.kind === 'start' ? 0 : 1)); const cs = Math.cos(sp), sn = Math.sin(sp); this.mU.uUnderRot.value.set(cs, sn, -sn, cs); }
    this.plateU.uRing.value.set(this.ringP ? this.ringP.x : 0, 0, this.ringP ? this.ringP.z : 0, this.ringGold || 0);
    this.marble.visible = !v.hide; this.flash *= Math.exp(-dt * 6); this.draw(t, mp, aim, v);
  }

  decor(i, row, b) {
    if (row.dec) return row.dec; const gild = (k, h) => (b.gold && h % 5 < 2 ? 3 : k); const out = (row.dec = []), rng = new Rng(hash(row.seed, 77)), cast = CAST[b.id]; if (i < 1) return out; const k = row.i - b.first; row.ring = row.kind === 'row' && (k === (b.index || this.world.tour ? 4 : 7) || (k > 12 && k % 24 === 0)); const R = this.world.rows; for (let j = 1; j < 5; j++) { const n = R[i + j]; if (!n || n.db >= 2 || n.kind === 'launch' || n.y - row.y > 1.4) row.ring = false; } // the camera must never fly into it
    if (row.db < 1) return out;
    for (const sd of [-1, 1]) {
      if (rng.chance(0.62)) { const m = rng.pick(cast.near), sc = rng.range(1.2, 2.1) * (m === 'teacup' || m === 'bull' ? 0.8 : 1); out.push({ m, x: sd * rng.range(6, 9.5), ds: rng.range(-1.5, 1.5), y: rng.range(-1.6, 1.2), scale: sc, yaw: -sd * rng.range(0.3, 1.4) + Math.PI, kind: rng.chance(0.4) ? 2 : 0, v: rng.int(4, 5), h: rng.int(0, 999) }); }
      if (rng.chance(0.5)) { const m = rng.pick(cast.far), sc = rng.range(5, 11); out.push({ m, x: sd * rng.range(14, 34), ds: rng.range(-3, 3), y: rng.range(-9, -3.5), scale: sc, yaw: -sd * rng.range(0.2, 1.2) + Math.PI, kind: rng.chance(0.2) ? 2 : 0, v: rng.int(4, 5), h: rng.int(0, 999), big: true }); }
    }
    for (const it of out) it.kind = gild(it.kind, it.h); return out;
  }

  obstacle(o, i, row, sl, cast, beat, t, q, b) {
    const R = this.world.rows, a = R[i - 1], P = this._p || (this._p = V3()); const f = this.frame(i), cy = Math.cos(f.h), sy = Math.sin(f.h), rise = 9 * q * q; if (o.smashed !== undefined && o.model !== 'bull') return;
    // once it is behind the marble it gets out of the way at once, or it would hide the next plate
    if (o.past === undefined && !this.idle && this.simS > o.s + 0.55 && (o.model !== 'center' || row.i < this.si)) o.past = t; const gone = o.past === undefined ? 0 : t - o.past; if (gone > 0.9) return; const fall = o.model === 'swing' ? -gone * gone * 60 - gone * 4 : o.model === 'bull' ? gone * gone * 9 : gone * gone * 34 + gone * 3;
    if (o.model === 'center') { const m = this.models[cast.center], sc = Math.min(1.7, o.r / m.radius * 1.02); this.at(i, o.x, 0, P); P.y = row.y + ((row.plates[0].fx || {}).y || 0) - rise - fall; this.put(cast.center + '-hi', P, sc, this.yaw(-f.h), sl, 2, 5); return; }
    const u = (o.s - a.s) / (row.s - a.s), mid = a.y + (row.y - a.y) * u + 4 * row.hop * u * (1 - u);
    if (o.model === 'bull') {
      const bb = clamp(beat, o.mv.beat - 2.6, o.mv.beat + 2.6), x = obsX(o, bb), m = this.models.bull, sc = 1.75, ph = beat * Math.PI * 4; const y = Math.min(a.y, row.y) - 0.35 - rise; this.mid(i, u, x, P); P.y = y + 0.1 + Math.abs(Math.sin(ph * 0.5)) * 0.28; const dir = Math.sign(o.mv.v); const Q = this.yaw(-f.h + (dir > 0 ? Math.PI / 2 : -Math.PI / 2)); this.q2.setFromAxisAngle(V3(cy * 0 + sy, 0, -cy), -dir * 0.14 * Math.sin(ph * 0.5 * 2)); Q.premultiply(this.q2); const bs = this.slot(b.id); this.put('bull-hi', P, sc, Q, bs, 0, 4);
      if (Math.abs(beat - o.mv.beat) < 2 && Math.random() < 0.5) { const g = P.clone(); g.y = y + 0.15; this.burst(g, 1, { col: '#f4ede2', v: 0.8, up: 1, size: 0.28, life: 0.7, kind: 4, g: 1, a: 0.5, grow: 1 }); }
      this.mid(i, u, 0, P); P.y = y - fall; this.put('shelf', P, 1, this.yaw(-f.h), sl, 1); for (const sx of [-6, 6]) { this.mid(i, u, sx, P); this.pole(P.x, y - 0.1 - fall, P.z, 0.14, 0, 0, sl); } return;
    }
    if (o.model === 'swing') {
      const x = obsX(o, beat), Lr = 11, an = Math.asin(clamp((x - o.x) / Lr, -0.95, 0.95)); this.mid(i, u, o.x, P); const py = mid + MARBLE + Lr + q * q * 14 - fall; const hx = P.x + cy * Math.sin(an) * Lr, hz = P.z + sy * Math.sin(an) * Lr, hy = py - Math.cos(an) * Lr; this.q2.setFromAxisAngle(V3(-sy, 0, cy), an); const name = cast.swing, m = this.models[name]; const g = V3(hx, hy, hz);
      if (name === 'bell') { g.y += 0.62; const Q = this.yaw(-f.h).premultiply(this.q2); this.put('bell-hi', g, 1.28, Q, sl, 0, 4); this.put('rope', V3(g.x, g.y - 0.05, g.z), 1, this.q2, sl, 4); }
      else { const sc = name === 'teacup' ? 0.92 : 1.35; g.y -= name === 'teacup' ? 0.45 : 0.6; const Q = this.yaw(-f.h + 0.6 * Math.sin(t + o.seed)).premultiply(this.q2); this.put(name + '-hi', g, sc, Q, sl, 0, 4); this.put('rope', V3(g.x, g.y + (name === 'teacup' ? 0.2 : 1.1), g.z), 1, this.q2, sl, 4); if (name === 'teacup') this.plate(g.x, g.y - 0.02, g.z, 0.78, t * 0.3, 0, Math.cos(f.h) * an, 0.9, sl * PER + 1, sl, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0.5); }
      return;
    }
    const name = o.model === 'pillar' ? cast.pillar : cast.vase, m = this.models[name]; let sc = o.r / m.radius; const want = o.model === 'pillar' ? 2.5 : 2.1; sc = clamp(sc, want * 0.62, want * 1.25); this.mid(i, u, o.x, P); const fl = row.floor && o.model !== 'pillar'; if (fl) sc = clamp(o.r / m.radius, 2.1, 2.9); P.y = fl ? (a.y + row.y) / 2 - rise - fall + 0.06 : mid + MARBLE - sc * 0.55 - rise - fall; const Q = this.yaw(-f.h + Math.PI * 0 + (o.seed % 7) * 0.2); this.put(name + '-hi', P, sc, Q, sl, name === 'dancer' ? 0 : 0, 4 + (o.seed % 2)); if (fl) return; this.plate(P.x, P.y - 0.02, P.z, Math.max(0.5, m.base * sc * 1.45), 0, 0, 0, 0.8, sl * PER + 3, sl, 0, 0, gone, 0, 0, 1, 0, 0, 0, 0.6); this.pole(P.x, P.y - 0.08, P.z, 0.09, 0, 0, sl);
  }

  steam(i, row, sl, t, dt, beat, q, v) {
    const sd = Math.sign(row.wind), P = this._p || (this._p = V3()), f = this.frame(i), R = this.world.rows, a = R[i - 1]; this.mid(i, 0.5, -sd * 4.9, P); const y = (a.y + row.y) / 2 + 0.35 - 9 * q * q - (row.gone !== undefined ? Math.max(0, t - row.gone) ** 2 * 6 : 0); P.y = y; const on = smooth(3.2, 2.2, row.beat - beat) * (row.beat > beat - 0.2 ? 1 : 0);
    this.put('teapot-hi', P, 1.7, this.yaw(-f.h + (sd > 0 ? 0 : Math.PI)), sl, 0, 4); this.plate(P.x, P.y - 0.03, P.z, 1.0, 0, 0, 0, 0.8, sl * PER + 1, sl, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0.2); this.pole(P.x, P.y - 0.1, P.z, 0.12, 0, 0, sl);
    if (on > 0 && dt > 0 && Math.random() < dt * 34) { const c = Math.cos(f.h), s = Math.sin(f.h); this.burst(V3(P.x + c * sd * 1.3, y + 1.15, P.z + s * sd * 1.3), 1, { col: '#ffffff', v: 0.3, up: 0.9, vx: c * sd * 8.5, vz: s * sd * 8.5, size: 0.28, life: 1.0, kind: 0, g: -1.6, a: 0.3 * on, grow: 2.6 }); }
  }

  draw(t, mp, aim, v) {
    const r = this.r, U = this.U, cam = this.cam, sc = this.sun, s = U.uSun.value; this.camU.uCamR.value.setFromMatrixColumn(cam.matrixWorld, 0); this.camU.uCamU.value.setFromMatrixColumn(cam.matrixWorld, 1);
    // shadows, snapped to whole texels so that they don't crawl
    const foc = V3(mp.x, U.uBaseY.value, mp.z).addScaledVector(U.uFwd.value, 8.5); const ext = 14.5; sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.position.copy(foc).addScaledVector(s, 26); sc.up.copy(U.uFwd.value); sc.lookAt(foc); sc.updateProjectionMatrix(); sc.updateMatrixWorld(); this.lightVP.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
    { const o = V3(0, 0, 0).applyMatrix4(this.lightVP.value), n = this.shRT.width / 2, e = this.lightVP.value.elements; e[12] += (Math.round(o.x * n) - o.x * n) / n; e[13] += (Math.round(o.y * n) - o.y * n) / n; } U.uShadowMat.value.copy(this.lightVP.value);
    const bs = [this.plates, this.poles, ...Object.values(this.batches)]; const hid = [this.sky, this.puffs.mesh, this.batches.ring.mesh]; if (!this.hq) for (const k in this.batches) if (k.endsWith('-lo')) hid.push(this.batches[k].mesh); const vis = hid.map((m) => m.visible); hid.forEach((m) => (m.visible = false)); for (const b of bs) b.mesh.material = b.sh; const mm = this.marble.material; this.marble.material = this.marble.userData.sh;
    U.uShadow.value = null; r.setRenderTarget(this.shRT); if (!this.lite || !this.cleared) { r.clear(true, true, false); if (!this.lite) r.render(this.scene, sc); else this.cleared = true; } U.uShadow.value = this.shRT.depthTexture;
    for (const b of bs) b.mesh.material = b.mat; this.marble.material = mm; hid.forEach((m, i) => (m.visible = vis[i]));
    r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(this.scene, cam);
    const pass = (m, to) => { this.post.material = m; r.setRenderTarget(to); r.render(this.postScene, this.postCam); };
    if (this.dofRT) { const d = this.dofM.uniforms; d.uT.value = this.rt.texture; d.uD.value = this.rt.depthTexture; d.uPx.value.set(this.H / this.W / 1080 * 1.0, 1 / 1080); d.uLens.value.set(cam.position.distanceTo(mp) + 2.2, 1.05, 0.9); pass(this.dofM, this.dofRT); }
    const M = this.mips, D = this.downM.uniforms; let src = this.rt; M.forEach((m, i) => { D.uT.value = src.texture; D.uPx.value.set(0.5 / src.width, 0.5 / src.height).multiplyScalar(i ? 1 : 1.4); D.uFirst.value = i ? 0 : 1; pass(this.downM, m); src = m; });
    const X = this.upM.uniforms; for (let i = M.length - 1; i > 0; i--) { X.uT.value = M[i].texture; X.uPx.value.set(1 / M[i].width, 1 / M[i].height); X.uK.value = 0.9; pass(this.upM, M[i - 1]); }
    const F = this.finM.uniforms; F.uT.value = this.rt.texture; F.uB.value = this.dofRT ? this.dofRT.texture : this.blank; F.uG.value = M[0].texture; F.uDof.value = this.dofRT ? 1 : 0; F.uTime.value = t; F.uRes.value.set(this.W, this.H); F.uFlash.value = this.flash; F.uDim.value = v.dim || 0; F.uTint.value.copy(U.uSunCol.value).multiplyScalar(1 / Math.max(0.01, U.uSunCol.value.x)); pass(this.finM, null);
  }
}
