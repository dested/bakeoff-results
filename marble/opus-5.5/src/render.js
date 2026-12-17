// Draws the world. Nothing here changes the game; it only looks at the Sim.
import * as THREE from 'three';
import { buildShapes } from './shapes.js';
import { paintAtlas } from './patterns.js';
import { THEME, HOURS } from './themes.js';
import { along } from './gen.js';
import { obstacleU } from './rules.js';
import { hash, Rng } from './rng.js';
import { GLAZE_V, GLAZE_F, SEA_V, SEA_F, SKY_V, SKY_F, MARBLE_V, MARBLE_F, FLAT_V, FLAT_F, TRAIL_V, TRAIL_F } from './glsl.js';

const V3 = THREE.Vector3;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const ease = (t) => t * t * (3 - 2 * t);
const DISH = { plate: 1, platter: 1, saucer: 1, bowl: 1, puck: 1, tray: 1, slab: 1, ring: 1, tile: 1 };
const TILE = ['hex', 'square', 'square', 'star', 'octa', 'hex', 'square', 'hex', 'octa', 'octa'];
const PLATE = ['lotus', 'plate', 'plate', 'star', 'plate', 'plate', 'plate', 'plate', 'plate', 'octa'];

class Pool {
  constructor(geo, mat, cap, scene, extra = true) {
    this.geo = geo; this.cap = cap;
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; };
    this.A = at('iA', 4); this.C = at('iC', 3);
    if (extra) { this.B = at('iB', 4); this.D = at('iD', 3); }
    this.n = 0; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  push(m, a, b, c, d) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.mesh.setMatrixAt(i, m);
    this.A.array.set(a, i * 4); this.C.array.set(c, i * 3);
    if (this.B) { this.B.array.set(b, i * 4); this.D.array.set(d, i * 3); }
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const a of [this.A, this.B, this.C, this.D]) if (a) { a.needsUpdate = true; a.addUpdateRange?.(0, this.n * a.itemSize); }
  }
}

export class View {
  constructor(canvas, quality) {
    this.q = quality;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }));
    r.setPixelRatio(quality.dpr);
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 900);
    this.G = buildShapes(quality.detail);
    const tex = new THREE.CanvasTexture(paintAtlas(quality.tex));
    tex.colorSpace = THREE.NoColorSpace; tex.flipY = false; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.U = {
      uSun: { value: new V3(0.3, 0.7, -0.5).normalize() }, uSunCol: { value: new V3(2.6, 2.5, 2.3) }, uSkyTop: { value: new V3() }, uSkyHor: { value: new V3() },
      uSea: { value: new V3() }, uSea2: { value: new V3() }, uCam: { value: new V3() }, uWinF: { value: new V3() }, uWinR: { value: new V3() }, uWinU: { value: new V3() },
      uMarble: { value: new THREE.Vector4(0, 0, 0, 0.3) }, uTime: { value: 0 }, uFog: { value: 0.0042 }, uAmb: { value: 1 }, uNight: { value: 0 }, uAtlas: { value: tex },
    };
    const U = this.U;
    const defines = quality.low ? { LOW: 1 } : {};
    const mk = (v, f, extra = {}, opts = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: { ...U, ...extra }, defines, ...opts });
    this.glaze = mk(GLAZE_V, GLAZE_F, {}, { side: THREE.DoubleSide });
    this.pools = {};
    const caps = { plate: 40, lotus: 40, octa: 40, platter: 12, saucer: 40, bowl: 10, puck: 40, square: 30, hex: 30, star: 40, tray: 30, slab: 20, ring: 30, stem: 160, bottle: 50, jar: 40, bell: 20, drip: 40 };
    for (const k in caps) this.pools[k] = new Pool(this.G[k], this.glaze, caps[k], this.scene);
    this.vases = this.G.vases.map((g) => new Pool(g, this.glaze, 40, this.scene));
    this.pools.pad = new Pool(this.G.platter.clone(), this.glaze, 40, this.scene);
    this.gold = mk(FLAT_V, FLAT_F, { uMetal: { value: 1 } });
    this.matte = mk(FLAT_V, FLAT_F, { uMetal: { value: 0 } }, { transparent: true, depthWrite: false });
    this.beads = new Pool(this.G.bead, this.gold, 80, this.scene, false);
    this.hoops = new Pool(this.G.hoop, this.gold, 12, this.scene, false);
    this.flecks = new Pool(this.G.grain, this.gold, 200, this.scene, false);
    this.drops = new Pool(this.G.grain.clone(), this.matte, 400, this.scene, false);
    this.cords = new Pool(this.G.drip.clone(), this.gold, 20, this.scene, false);
    // sea
    this.ripples = Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, -99, 0));
    this.shadows = Array.from({ length: 24 }, () => new THREE.Vector4());
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), mk(SEA_V, SEA_F, { uRip: { value: this.ripples }, uShad: { value: this.shadows }, uOrigin: { value: new THREE.Vector2() } }));
    this.sea.frustumCulled = false; this.scene.add(this.sea);
    // sky
    const sky = new THREE.BufferGeometry(); sky.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.skyMat = mk(SKY_V, SKY_F, { uInvVP: { value: new THREE.Matrix4() } }, { depthWrite: false });
    this.sky = new THREE.Mesh(sky, this.skyMat); this.sky.frustumCulled = false; this.sky.renderOrder = -1; this.scene.add(this.sky);
    // the marble
    this.marbleMat = mk(MARBLE_V, MARBLE_F, { uSpin: { value: new THREE.Matrix3() }, uCore1: { value: new V3(0.9, 0.25, 0.12) }, uCore2: { value: new V3(1, 0.75, 0.2) }, uGlow: { value: 0 } });
    this.marble = new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 32), this.marbleMat);
    this.marble.frustumCulled = false; this.scene.add(this.marble);
    // a thread drawn behind the marble: gold while you keep landing in the middle
    const N = (this.trailN = 90);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    tg.setAttribute('side', new THREE.BufferAttribute(new Float32Array(N * 2).map((_, i) => (i % 2 ? 1 : -1)), 1));
    tg.setAttribute('age', new THREE.BufferAttribute(new Float32Array(N * 2).map((_, i) => Math.floor(i / 2) / (N - 1)), 1));
    const idx = []; for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    tg.setIndex(idx);
    this.trailMat = new THREE.ShaderMaterial({ vertexShader: TRAIL_V, fragmentShader: TRAIL_F, uniforms: { uCol: { value: new V3(1, 0.75, 0.3) }, uAlpha: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
    this.trail = new THREE.Mesh(tg, this.trailMat); this.trail.frustumCulled = false; this.scene.add(this.trail);
    this.hist = [];
    this.spin = new THREE.Quaternion();
    this.m4 = new THREE.Matrix4(); this.q4 = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new V3(); this.sc = new V3();
    this.parts = [];
    this.rowFx = new Map();
    this.cam = { y: 5, yaw: 0, shake: 0, kick: 0, init: false };
    this.ripI = 0;
    this.time = 0;
    this.light = { t: -1, h: -1 };
    this.size = [0, 0];
  }

  resize(w, h) {
    if (w === this.size[0] && h === this.size[1]) return;
    this.size = [w, h];
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  reset() { this.rowFx.clear(); this.parts.length = 0; this.cam.init = false; this.hist.length = 0; for (const r of this.ripples) r.w = 0; }
  fx(i) { let f = this.rowFx.get(i); if (!f) this.rowFx.set(i, (f = { dip: 0, dv: 0, tilt: 0, tv: 0, gold: 0, goldAt: -1, flash: 0, broke: -1, rose: false })); return f; }
  ripple(x, z, amp) { const r = this.ripples[this.ripI++ % 16]; r.set(x, z, this.time, amp); }

  // ---- reacting to the game ------------------------------------------------------------------
  event(e, sim) {
    const P = {};
    if (e.type === 'land') {
      const f = this.fx(e.row.i), off = e.u - e.shape.u;
      f.dv -= e.row.hop >= 2 ? 1.3 : 0.9; f.tv += clamp(off / e.shape.half, -1, 1) * (e.grade === 'rim' ? 2.2 : 0.9);
      if (e.grade === 'centre') { f.goldAt = this.time; f.gold = 1; }
      f.flash = e.grade === 'centre' ? 0.6 : 0.2;
      sim.pos(P);
      const th = THEME[e.row.theme];
      this.burst(P.x, e.row.y + 0.05, P.z, e.grade === 'centre' ? 10 : 5, e.grade === 'centre' ? [1, 0.78, 0.35] : th.glaze, 2.2, e.grade === 'centre');
      this.cam.kick = e.row.hop >= 2 ? 0.22 : 0.1;
    } else if (e.type === 'bead') {
      const p = along(e.row, e.bead.p, e.bead.u); this.burst(p.x, e.bead.y, p.z, 6, [1, 0.8, 0.35], 2.5, true);
    } else if (e.type === 'hoop') {
      const p = along(e.row, e.hoop.p, e.hoop.u); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; this.spark(p.x + Math.cos(e.row.yaw) * Math.cos(a) * 1.25, e.hoop.y + Math.sin(a) * 1.25, p.z + Math.sin(e.row.yaw) * Math.cos(a) * 1.25, [1, 0.8, 0.35], true, 0.7, [0, 0, 0], 0.018); }
    } else if (e.type === 'near') {
      sim.pos(P); this.burst(P.x, P.y, P.z, 5, [1, 1, 1], 1.5, false);
    } else if (e.type === 'die') {
      this.cam.shake = 0.35;
      if (e.reason === 'hit') { sim.pos(P); this.burst(P.x, P.y, P.z, 16, THEME[e.row.theme].glaze, 4, false); }
    } else if (e.type === 'splash') {
      sim.pos(P); this.ripple(P.x, P.z, 1.4);
      const th = THEME[sim.a.theme];
      for (let k = 0; k < 40; k++) this.spark(P.x, 0.05, P.z, th.skyHor.map((x, j) => (x + th.sea[j]) * 0.5), false, 1, [(Math.random() - 0.5) * 4, 4 + Math.random() * 7, (Math.random() - 0.5) * 4], 0.06 + Math.random() * 0.1);
    }
  }
  burst(x, y, z, n, col, sp, gold) { for (let k = 0; k < n; k++) this.spark(x, y, z, col, gold, 1, [(Math.random() - 0.5) * sp, Math.random() * sp * 1.2, (Math.random() - 0.5) * sp], gold ? 0.02 + Math.random() * 0.025 : 0.03 + Math.random() * 0.04); }
  spark(x, y, z, col, gold, life = 1, v = [0, 0, 0], size = 0.05) {
    if (this.parts.length > 560) this.parts.shift();
    this.parts.push({ x, y, z, vx: v[0], vy: v[1], vz: v[2], life, max: life, col, gold, size, r: Math.random() * 6 });
  }

  // ---- light and weather follow the place you are in ----------------------------------------
  setLight(theme, hour, blend, th2, h2) {
    const A = THEME[theme], B = THEME[th2], ha = HOURS[hour], hb = HOURS[h2], t = ease(blend);
    const mix3 = (k) => [0, 1, 2].map((j) => lerp(A[k][j], B[k][j], t));
    const hs = [0, 1, 2].map((j) => lerp(ha.sun[j], hb.sun[j], t)), tint = [0, 1, 2].map((j) => lerp(ha.tint[j], hb.tint[j], t));
    const sky = lerp(ha.sky, hb.sky, t), gain = lerp(ha.gain, hb.gain, t);
    const U = this.U;
    U.uSun.value.set(...hs).normalize();
    const sun = mix3('sun'); U.uSunCol.value.set(sun[0] * gain * tint[0], sun[1] * gain * tint[1], sun[2] * gain * tint[2]);
    const top = mix3('skyTop'), hor = mix3('skyHor'), sea = mix3('sea'), sea2 = mix3('sea2');
    U.uSkyTop.value.set(...top.map((x, j) => x * sky * tint[j]));
    U.uSkyHor.value.set(...hor.map((x, j) => x * sky * tint[j]));
    U.uSea.value.set(...sea); U.uSea2.value.set(...sea2);
    U.uAmb.value = lerp(ha.amb, hb.amb, t);
    U.uNight.value = (hour === 3 ? 1 - t : 0) + (h2 === 3 ? t : 0);
  }

  // ---- every frame -----------------------------------------------------------------------------
  frame(sim, dt, beatNow) {
    this.time += dt;
    const U = this.U; U.uTime.value = this.time;
    const W = sim.world, spb = 60 / sim.a.bpm;
    // where things are
    const P = sim.pos({});
    const cur = sim.i;
    // place blend: from the current row's place toward the next one as it approaches
    const row = sim.a, pl = W.places[row.place];
    const nextPl = W.places[row.place + 1];
    let blend = 0, th2 = pl.theme, h2 = pl.hour;
    if (nextPl) { const d = nextPl.beat - beatNow; blend = clamp(1 - d / 6, 0, 1); th2 = nextPl.theme; h2 = nextPl.hour; }
    this.setLight(pl.theme, pl.hour, blend, th2, h2);
    if (row.place > 0) { const prev = W.places[row.place - 1], d = beatNow - pl.beat; if (d < 0) { /* already handled */ } }

    // camera
    this.updateCamera(sim, P, dt);
    U.uCam.value.copy(this.camera.position);
    U.uMarble.value.set(P.x, P.y, P.z, 0.3);
    this.sea.position.set(this.camera.position.x, 0, this.camera.position.z);

    for (const p of Object.values(this.pools)) p.begin();
    for (const p of this.vases) p.begin();
    this.beads.begin(); this.hoops.begin(); this.cords.begin();
    let ns = 0; for (const s of this.shadows) s.z = 0;

    const from = Math.max(0, cur - 3), to = cur + 30;
    for (let i = from; i <= to; i++) {
      const r = W.row(i), f = this.fx(i);
      // springs on each plate
      f.dv += (-f.dip * 160 - f.dv * 14) * dt; f.dip += f.dv * dt;
      f.tv += (-f.tilt * 200 - f.tv * 12) * dt; f.tilt += f.tv * dt;
      f.flash *= Math.exp(-dt * 6);
      const th = THEME[r.theme];
      // rising out of the glaze, ahead
      const appear = r.beat - r.lead - 1.8, rise = clamp((beatNow - appear) / 1.8, 0, 1);
      if (rise <= 0) continue;
      const yr = -(1 - ease(rise)) * 18;
      if (!f.rose && rise > 0.55) { f.rose = true; const p = along(r, 0, r.path); if (i > cur + 1) this.ripple(p.x, p.z, 0.5); }
      // falling away, behind
      const breakBeat = r.beat + r.hop * 0.5;
      const passed = cur > i || (cur === i && sim.state !== 'run' && sim.state !== 'hold' && sim.reason === 'hit');
      const age = passed ? Math.max(0, (beatNow - breakBeat) * spb) : 0;
      if (age > 2.6) continue;
      if (passed && age > 0 && f.broke < 0) { f.broke = this.time; this.onBreak && this.onBreak(r, f); }
      const bt = passed && age > 0 ? age : passed && beatNow >= breakBeat ? 0.0001 : -1;
      const sink = bt > 0 ? bt * bt * 7 : 0;
      const bm = bt > 0 ? breakBeat : beatNow;
      const goldR = f.goldAt >= 0 ? clamp((this.time - f.goldAt) * 4, 0, 1.2) : 0;
      for (const s of r.shapes) {
        let su = s.u, so = 0, sy = 0;
        const m = s.motion;
        if (m) {
          const ph = (bm - r.beat) * 6.283185 / Math.abs(m.period);
          if (m.type === 'slide') su += m.amp * (Math.cos(ph + m.phase) - Math.cos(m.phase));
          else if (m.type === 'bob') sy += m.amp * (Math.cos(ph + m.phase) - Math.cos(m.phase));
          else if (m.type === 'orbit') { const a = m.angle + ph * Math.sign(m.period); su = m.radius * Math.cos(a); so = m.radius * Math.sin(a); }
        }
        const pos = along(r, so / r.len, su);
        const y = r.y + yr + sy + f.dip * (s === r.shapes[0] || Math.abs(su - sim.m.u) < s.half ? 1 : 0.2);
        let geo = s.kind;
        if (geo === 'plate') geo = PLATE[r.theme];
        else if (geo === 'tile') geo = TILE[r.theme];
        const pool = this.pools[geo] || this.pools.plate;
        this.e.set(f.tilt * 0.05 * 0, -pos.yaw, -f.tilt * 0.06, 'YXZ');
        this.q4.setFromEuler(this.e);
        const sx = geo === 'tray' ? s.half : s.half, sz = geo === 'tray' ? s.half : s.half;
        this.m4.compose(this.v.set(pos.x, y, pos.z), this.q4, this.sc.set(sx, 1, sz));
        const pat = s.kind === 'puck' ? 0 : 1;
        pool.push(this.m4, [r.theme, bt, goldR * (f.gold ? 1 : 0), f.flash], [0, th.rough, pat, 1], s.kind === 'puck' ? th.p2.map((x) => x * 0.9 + 0.05) : s.kind === 'saucer' && r.shapes.length > 1 ? th.p1 : th.glaze, th.body);
        // the stem it stands on
        const stemW = geo === 'tray' ? 1.1 : geo === 'bowl' ? 0.95 : Math.min(0.9, 0.45 + s.half * 0.25);
        this.e.set(0, -pos.yaw, 0); this.q4.setFromEuler(this.e);
        this.m4.compose(this.v.set(pos.x, y - 0.08 - sink, pos.z), this.q4, this.sc.set(stemW, 1, stemW));
        this.pools.stem.push(this.m4, [r.theme, -1, 0, 0], [1, th.rough, 0, 0], th.deep, th.body);
        if (ns < 24 && rise > 0.9 && bt < 0) this.shadows[ns++].set(pos.x, pos.z, s.half * (s.kind === 'tray' ? 1.4 : 1), y);
      }
      if (r.wheel) {
        const pos = along(r, 0, 0), y = r.y + yr - 0.45 - sink;
        this.e.set(0, -pos.yaw - (bm - r.beat) * 6.283 / r.wheel.period, 0); this.q4.setFromEuler(this.e);
        this.m4.compose(this.v.set(pos.x, y, pos.z), this.q4, this.sc.set(r.wheel.radius + 1.1, 1, r.wheel.radius + 1.1));
        this.pools.platter.push(this.m4, [r.theme, bt, 0, 0], [0, th.rough, 1, 1], th.deep, th.body);
        this.m4.compose(this.v.set(pos.x, y - 0.1, pos.z), this.q4, this.sc.set(1.3, 1, 1.3));
        this.pools.stem.push(this.m4, [r.theme, -1, 0, 0], [1, th.rough, 0, 0], th.glaze, th.body);
      }
      // obstacles
      for (const o of r.obs) {
        const ou = obstacleU(o, bt > 0 ? breakBeat : beatNow), pos = along(r, o.p, ou);
        const k = o.kind;
        this.e.set(0, -pos.yaw, 0); this.q4.setFromEuler(this.e);
        const col = k === 'drip' ? th.p1 : k === 'bell' ? th.deep : th.glaze;
        if (k === 'bottle') { this.m4.compose(this.v.set(pos.x, r.y + yr - 0.05 - sink * 1.5, pos.z), this.q4, this.sc.set(o.r, o.top - r.y, o.r)); this.pools.bottle.push(this.m4, [r.theme, -1, 0, 0], [1, th.rough, 1, 1], col, th.body); }
        else if (k === 'jar') { this.m4.compose(this.v.set(pos.x, Math.min(0, yr) - 0.4 - sink, pos.z), this.q4, this.sc.set(o.r * 1.02, o.top + 0.4, o.r * 1.02)); this.pools.jar.push(this.m4, [r.theme, -1, 0, 0], [1, th.rough, 1, 0], col, th.body);
          this.m4.compose(this.v.set(pos.x, o.top + Math.min(0, yr) - 0.02 - sink, pos.z), this.q4, this.sc.set(o.r * 0.62, 0.05, o.r * 0.62)); }
        else if (k === 'bell') {
          const swing = Math.sin((beatNow - o.beat0) * 6.283 / o.period + o.phase) * 0.12;
          this.e.set(0, -pos.yaw, swing * Math.sign(o.amp)); this.q4.setFromEuler(this.e);
          const h = 2.2, base = o.bot + yr;
          this.m4.compose(this.v.set(pos.x, base, pos.z), this.q4, this.sc.set(o.r * 1.1, h, o.r * 1.1)); this.pools.bell.push(this.m4, [r.theme, -1, 0, 0], [1, 0.08, 1, 0], th.p1, th.body);
          this.m4.compose(this.v.set(pos.x, base + h * 0.98, pos.z), this.q4, this.sc.set(0.025, 40, 0.025)); this.cords.push(this.m4, [0, 0, 0, 0], null, [0.55, 0.42, 0.25]);
        } else if (k === 'drip') {
          const wob = 1 + 0.06 * Math.sin(this.time * 7 + o.u * 3);
          this.m4.compose(this.v.set(pos.x, -2, pos.z), this.q4, this.sc.set(o.r * wob, 80, o.r * wob)); this.pools.drip.push(this.m4, [r.theme, -1, 0, 0], [1, 0.03, 0, 0], th.p1, th.p1);
        } else if (k === 'roller') {
          const roll = ou / o.r;
          this.e.set(roll, -pos.yaw, Math.PI / 2, 'YXZ'); this.q4.setFromEuler(this.e);
          this.m4.compose(this.v.set(pos.x, r.y + yr + o.r - sink, pos.z), this.q4, this.sc.set(o.r, 1.5, o.r));
          // lying down, centred on its axis
          this.v.set(0, -0.75, 0).applyQuaternion(this.q4); this.m4.elements[12] += this.v.x; this.m4.elements[13] += this.v.y; this.m4.elements[14] += this.v.z;
          this.pools.bottle.push(this.m4, [r.theme, -1, 0, 0], [1, th.rough, 1, 0], th.p2, th.body);
        }
      }
      // treats
      for (const g of r.beads) {
        if (g.got && this.time - (g.seen || (g.seen = this.time)) > 0) continue;
        const p = along(r, g.p, g.u), bob = Math.sin(this.time * 4 + g.id) * 0.06;
        this.e.set(this.time, this.time * 1.3, 0); this.q4.setFromEuler(this.e);
        this.m4.compose(this.v.set(p.x, g.y + bob + yr, p.z), this.q4, this.sc.set(1, 1, 1));
        this.beads.push(this.m4, [0, 0, 0, g.gone ? 0 : 0.15], null, g.gone ? [0.5, 0.45, 0.4] : [1, 0.74, 0.32]);
      }
      for (const g of r.hoops) {
        const p = along(r, g.p, g.u);
        const spin = g.got ? (this.time - g.at) * 9 : 0;
        this.e.set(0, -p.yaw + spin, 0); this.q4.setFromEuler(this.e);
        if (g.got && this.time - g.at > 0.5) continue;
        const s = g.got ? 1 + (this.time - g.at) * 0.8 : 1;
        this.m4.compose(this.v.set(p.x, g.y + yr, p.z), this.q4, this.sc.set(s, s, s));
        this.hoops.push(this.m4, [0, 0, 0, g.got ? 0.6 : 0.1], null, [1, 0.74, 0.32]);
      }
    }
    this.scenery(W, cur, beatNow);
    // particles
    this.flecks.begin(); this.drops.begin();
    for (let k = this.parts.length - 1; k >= 0; k--) {
      const p = this.parts[k];
      p.life -= dt; if (p.life <= 0 || p.y < -0.5) { this.parts.splice(k, 1); continue; }
      p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 8;
      this.e.set(p.r, p.r * 0.7, 0); this.q4.setFromEuler(this.e);
      const s = p.size * Math.min(1, p.life / p.max * 3);
      this.m4.compose(this.v.set(p.x, p.y, p.z), this.q4, this.sc.set(s, s, s));
      (p.gold ? this.flecks : this.drops).push(this.m4, [0, 0, 0.95, p.gold ? 0.5 : 0.1], null, p.col);
    }
    for (const p of Object.values(this.pools)) p.end();
    for (const p of this.vases) p.end();
    this.beads.end(); this.hoops.end(); this.flecks.end(); this.drops.end(); this.cords.end();

    // the marble
    this.marble.position.set(P.x, P.y, P.z);
    const sp = sim.state === 'run' ? sim.a.len / sim.a.dur : sim.state === 'hold' ? 0 : 4;
    this.v.set(Math.cos(P.yaw), 0, Math.sin(P.yaw));
    this.q4.setFromAxisAngle(this.v, -sp * dt / 0.3);
    this.spin.premultiply(this.q4);
    this.v.set(0, 0, 1); this.q4.setFromAxisAngle(this.v.set(Math.sin(P.yaw), 0, -Math.cos(P.yaw)), sim.m.v * dt / 0.3);
    this.spin.premultiply(this.q4).normalize();
    this.m4.makeRotationFromQuaternion(this.spin).invert();
    this.marbleMat.uniforms.uSpin.value.setFromMatrix4(this.m4);
    this.marble.visible = sim.state !== 'dead';
    this.marbleMat.uniforms.uGlow.value = Math.min(1.5, sim.streak * 0.25);
    this.updateTrail(sim, P, dt);

    // sky needs the inverse view-projection
    this.camera.updateMatrixWorld();
    this.skyMat.uniforms.uInvVP.value.copy(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse).invert();
    this.renderer.render(this.scene, this.camera);
  }

  updateTrail(sim, P, dt) {
    const h = this.hist, N = this.trailN;
    if (sim.state === 'run' || sim.state === 'fall') h.unshift([P.x, P.y, P.z]); else h.length = 0;
    if (h.length > N) h.length = N;
    const want = sim.streak >= 2 ? Math.min(1, 0.35 + sim.streak * 0.12) : 0.18;
    this.trailMat.uniforms.uAlpha.value += (want - this.trailMat.uniforms.uAlpha.value) * Math.min(1, dt * 4);
    const gold = sim.streak >= 2;
    this.trailMat.uniforms.uCol.value.set(gold ? 1 : 0.9, gold ? 0.74 : 0.92, gold ? 0.3 : 0.95);
    const pos = this.trail.geometry.attributes.position, a = pos.array, cam = this.camera.position;
    for (let i = 0; i < N; i++) {
      const p = h[Math.min(i, h.length - 1)] || [P.x, P.y, P.z], q = h[Math.min(i + 1, h.length - 1)] || p;
      let dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2];
      const vx = cam.x - p[0], vy = cam.y - p[1], vz = cam.z - p[2];
      let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const l = Math.hypot(sx, sy, sz) || 1;
      const w = 0.05 * (1 - i / N) * (h.length > 1 ? 1 : 0);
      sx *= w / l; sy *= w / l; sz *= w / l;
      a.set([p[0] - sx, p[1] - sy, p[2] - sz, p[0] + sx, p[1] + sy, p[2] + sz], i * 6);
    }
    pos.needsUpdate = true;
  }
  project(x, y, z) { this.v.set(x, y, z).project(this.camera); return [(this.v.x * 0.5 + 0.5) * this.size[0], (-this.v.y * 0.5 + 0.5) * this.size[1], this.v.z < 1]; }

  updateCamera(sim, P, dt) {
    const W = sim.world, c = this.cam;
    const portrait = this.camera.aspect < 0.9;
    const back = portrait ? 7.4 : 6.6, up = portrait ? 5.0 : 4.1, ahead = portrait ? 5.5 : 6.5;
    this.camera.fov = portrait ? 66 : 50;
    this.camera.updateProjectionMatrix();
    const s = sim.s;
    const rowAt = (s) => { let i = Math.max(0, sim.i - 2); while (W.row(i).s + W.row(i).len < s) i++; while (i > 0 && W.row(i).s > s) i--; return W.row(i); };
    const rA = rowAt(s), fA = clamp((s - rA.s) / rA.len, 0, 1);
    const ground = lerp(rA.y, W.row(rA.i + 1).y, ease(fA));
    if (!c.init) { c.y = ground; c.u = sim.m.u; c.init = true; }
    c.y += (ground - c.y) * (1 - Math.exp(-dt * (sim.state === 'run' || sim.state === 'hold' ? 3.5 : 0.6)));
    c.u += (sim.m.u - c.u) * (1 - Math.exp(-dt * 5));
    const rb = rowAt(Math.max(0, s - back)), fb = (Math.max(0, s - back) - rb.s) / rb.len;
    const pb = along(rb, fb, c.u * 0.5);
    const rf = rowAt(s + ahead), ff = (s + ahead - rf.s) / rf.len;
    const pf = along(rf, ff, c.u * 0.62);
    c.shake *= Math.exp(-dt * 5); c.kick *= Math.exp(-dt * 9);
    const sh = c.shake * 0.5;
    const yb = c.y + up + (sim.state === 'fall' || sim.state === 'dead' ? 1.2 : 0);
    this.camera.position.set(pb.x + (Math.random() - 0.5) * sh, yb - c.kick + (Math.random() - 0.5) * sh, pb.z + (Math.random() - 0.5) * sh);
    let ly = c.y + 0.4 - c.kick * 0.5;
    if (sim.state === 'fall' || sim.state === 'dead') ly = Math.min(ly, Math.max(P.y, c.y - 4));
    this.camera.lookAt(pf.x, ly, pf.z);
    // the studio window sits ahead and above, so plate tops catch it
    const fw = new V3(pf.x - pb.x, 0, pf.z - pb.z).normalize();
    this.U.uWinF.value.set(fw.x, 0.9, fw.z).normalize();
    this.U.uWinR.value.set(-fw.z, 0, fw.x);
    this.U.uWinU.value.crossVectors(this.U.uWinR.value, this.U.uWinF.value).normalize();
  }

  scenery(W, cur, beatNow) {
    // giant pots standing in the glaze, far out on both sides, like hills
    for (let i = Math.max(0, cur - 6); i < cur + 34; i++) {
      const r = W.row(i), h = hash(W.seed, 777, i), rng = new Rng(h);
      const th = THEME[r.theme];
      for (let k = 0; k < 2; k++) {
        if (rng.next() > 0.55) continue;
        const side = rng.sign(), dist = rng.range(16, 75), size = Math.max(4, dist * rng.range(0.18, 0.5));
        const p = along(r, rng.next(), side * dist);
        let ok = true;
        for (let j = Math.max(0, i - 18); j < i + 18 && ok; j += 2) { const q = W.row(j); const dx = q.x - p.x, dz = q.z - p.z; if (dx * dx + dz * dz < (size * 0.45 + 7) ** 2) ok = false; }
        if (!ok) continue;
        const kind = rng.int(this.vases.length);
        this.e.set(0, rng.next() * 6.28, 0); this.q4.setFromEuler(this.e);
        const rad = size * rng.range(0.3, 0.42);
        this.m4.compose(this.v.set(p.x, -size * 0.06, p.z), this.q4, this.sc.set(rad, size, rad));
        const glaze = rng.chance(0.3) ? th.deep : rng.chance(0.3) ? th.p2 : th.glaze;
        this.vases[kind].push(this.m4, [r.theme, -1, 0, 0], [1, th.rough, 1, 1], glaze, th.body);
      }
      if (r.entry && i > 0) {
        for (const side of [-1, 1]) {
          const p = along(r, 0.05, side * 8.4), size = 13 + (i % 3) * 2;
          this.e.set(0, -p.yaw, 0); this.q4.setFromEuler(this.e);
          this.m4.compose(this.v.set(p.x, -1, p.z), this.q4, this.sc.set(2.6, size, 2.6));
          this.vases[(i >> 2) % 2].push(this.m4, [r.theme, -1, 0, 0], [1, th.rough, 1, 1], th.glaze, th.body);
        }
      }
      if (rng.next() < 0.6) {
        const side = rng.sign(), p = along(r, rng.next(), side * rng.range(4.5, 13)), s = rng.range(0.7, 2.2);
        const bob = Math.sin(this.time * 0.8 + i) * 0.04;
        this.e.set(0, rng.next() * 6.28, 0); this.q4.setFromEuler(this.e);
        this.m4.compose(this.v.set(p.x, 0.05 + bob, p.z), this.q4, this.sc.set(s, 0.5, s));
        this.pools.pad.push(this.m4, [r.theme, -1, 0, 0], [0, th.rough, 1, 1], rng.chance(0.5) ? th.glaze : th.deep, th.body);
      }
    }
  }
}
