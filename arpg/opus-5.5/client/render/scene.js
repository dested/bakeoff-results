// Renderer: camera, lights, post-processing, zone geometry and entity visuals.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { buildProp, buildBrazierFlame } from './props.js';
import { makeGroundTexture, makeWaterMaterial, makeLavaMaterial, GROUND_TINT } from './ground.js';
import { FX } from './fx.js';

export const THEMES = {
  town: { fog: 0x0c0e18, hemiSky: 0x4a5070, hemiGround: 0x1a1410, hemiI: 1.0, moon: 0x8090c0, moonI: 0.9, exposure: 1.05, fogNear: 30, fogFar: 70 },
  fields: { fog: 0x0e1018, hemiSky: 0x505a78, hemiGround: 0x1a1612, hemiI: 1.0, moon: 0x9aa6d0, moonI: 1.0, exposure: 1.12, fogNear: 26, fogFar: 62 },
  mire: { fog: 0x09130f, hemiSky: 0x40605a, hemiGround: 0x0e1810, hemiI: 0.95, moon: 0x90c0b0, moonI: 0.8, exposure: 1.1, fogNear: 20, fogFar: 54 },
  vaults: { fog: 0x120706, hemiSky: 0x603a30, hemiGround: 0x1c0a08, hemiI: 0.85, moon: 0xc07050, moonI: 0.5, exposure: 1.1, fogNear: 24, fogFar: 58 },
  cathedral: { fog: 0x0e0b16, hemiSky: 0x4a4068, hemiGround: 0x15101a, hemiI: 0.75, moon: 0xa0a0d0, moonI: 0.7, exposure: 1.0, fogNear: 28, fogFar: 64 },
};

const FADE_KINDS = new Set(['waypoint', 'well', 'cart', 'altar', 'cocoon_cluster', 'house', 'dead_tree', 'ash_tree', 'willow', 'pillar', 'broken_pillar', 'cave_rock', 'stalagmite', 'town_wall', 'gate', 'boulder', 'arch', 'wick_tower', 'kiln', 'crystal', 'mire_rock', 'rock', 'lamp_post', 'stall']);
const NO_SHADOW = new Set(['wheat', 'reed', 'lily', 'bones', 'lava_crack', 'mushroom', 'waypoint']);

export class Scene3D {
  constructor(container) {
    this.container = container;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setSize(window.innerWidth, window.innerHeight);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.5, 200);
    this.camDist = 22; this.camPitch = 0.9; this.camYaw = Math.PI / 4;
    this.zoomTarget = 22;
    this.hemi = new THREE.HemisphereLight(0x404860, 0x15120e, 0.8);
    this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0x8090c0, 0.8);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(2048, 2048);
    const sc = this.moon.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 90;
    this.moon.shadow.bias = -0.0008; this.moon.shadow.normalBias = 0.03;
    this.scene.add(this.moon); this.scene.add(this.moon.target);
    this.lantern = new THREE.PointLight(0xffb070, 60, 16, 1.6);
    this.lantern.castShadow = false;
    this.scene.add(this.lantern);
    this.lightPool = [];
    for (let i = 0; i < 10; i++) { const l = new THREE.PointLight(0xffa050, 0, 12, 1.8); this.scene.add(l); this.lightPool.push(l); }
    this.scene.fog = new THREE.Fog(0x0b0d17, 26, 60);
    this.scene.background = new THREE.Color(0x05060a);
    this.zoneGroup = new THREE.Group(); this.scene.add(this.zoneGroup);
    this.lightSources = [];
    this.fx = new FX(this.scene, this.camera);
    this.time = 0;
    this.shake = 0;
    this.fadeUniforms = { uFocusPx: { value: new THREE.Vector2(-9999, -9999) }, uFocusDepth: { value: 0 }, uFadeR: { value: 140 } };
    this.propMat = this.makePropMaterial();
    this.setupPost();
    this.focus = new THREE.Vector3();
    this.darkness = 0; this.darknessTarget = 0;
    this.hurt = 0;
    window.addEventListener('resize', () => this.resize());
    this.tmpV = new THREE.Vector3();
  }

  setupPost() {
    const r = this.renderer;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.62, 0.5, 0.86);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uHurt: { value: 0 }, uDark: { value: 0 }, uTime: { value: 0 }, uSat: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uHurt; uniform float uDark; uniform float uTime; uniform float uSat; varying vec2 vUv;
        void main(){
          vec4 c = texture2D(tDiffuse, vUv);
          vec2 d = vUv - 0.5; float r = length(d * vec2(1.6, 1.0));
          float vig = smoothstep(0.95, 0.35, r);
          c.rgb *= mix(0.55, 1.0, vig);
          float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
          c.rgb = mix(vec3(l), c.rgb, uSat);
          float pulse = 0.6 + 0.4 * sin(uTime * 6.0);
          c.rgb = mix(c.rgb, vec3(0.45, 0.0, 0.0) + c.rgb * 0.55, uHurt * smoothstep(0.42, 1.0, r) * pulse);
          c.rgb *= 1.0 - uDark * smoothstep(0.15, 0.7, r) * 0.85;
          gl_FragColor = c;
        }`,
    });
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }

  // adaptive quality: step down if frames are too slow (never steps back up, to avoid flicker)
  setQuality(q) {
    if (q === this.quality) return;
    this.quality = q;
    const r = this.renderer;
    if (q >= 1) { r.setPixelRatio(1); this.moon.shadow.mapSize.set(1024, 1024); if (this.moon.shadow.map) { this.moon.shadow.map.dispose(); this.moon.shadow.map = null; } }
    if (q >= 2) { r.setPixelRatio(0.75); r.shadowMap.enabled = false; this.moon.castShadow = false; this.bloom.enabled = false; }
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  makePropMaterial() {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.0 });
    const U = this.fadeUniforms;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = 'uniform vec2 uFocusPx; uniform float uFocusDepth; uniform float uFadeR;\n' + sh.fragmentShader.replace('void main() {', `void main() {
        {
          vec2 fdv = gl_FragCoord.xy - uFocusPx; fdv.y *= (fdv.y < 0.0 ? 0.75 : 1.25);
          float fd = length(fdv);
          if (fd < uFadeR && gl_FragCoord.z < uFocusDepth - 0.0004) {
            float k = 1.0 - smoothstep(uFadeR * 0.55, uFadeR, fd);
            vec2 p = mod(floor(gl_FragCoord.xy), 4.0);
            float b = mod(p.x * 2.0 + p.y * 3.0 + p.x * p.y, 4.0) / 4.0 + 0.1;
            if (k * 0.85 > b) discard;
          }
        }`);
    };
    m.customProgramCacheKey = () => 'propfade';
    return m;
  }

  clearZone() {
    for (const c of [...this.zoneGroup.children]) {
      this.zoneGroup.remove(c);
      c.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.userData.ownGeo) o.geometry.dispose(); });
    }
    this.lightSources = [];
  }

  setZone(z, grid) {
    this.clearZone();
    const th = THEMES[z.theme] || THEMES.fields;
    this.theme = z.theme;
    this.th = th;
    this.scene.fog.color.setHex(th.fog); this.scene.fog.near = th.fogNear; this.scene.fog.far = th.fogFar;
    this.scene.background.setHex(th.fog).multiplyScalar(0.6);
    this.hemi.color.setHex(th.hemiSky); this.hemi.groundColor.setHex(th.hemiGround); this.hemi.intensity = th.hemiI;
    this.moon.color.setHex(th.moon); this.moon.intensity = th.moonI;
    this.renderer.toneMappingExposure = th.exposure;
    const W = z.w, H = z.h;
    // ground with per-vertex darkening near blocked tiles
    const geo = new THREE.PlaneGeometry(W + 40, H + 40, W + 40, H + 40);
    geo.rotateX(-Math.PI / 2);
    geo.translate(W / 2, 0, H / 2);
    const pos = geo.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const tint = new THREE.Color(GROUND_TINT && GROUND_TINT[z.theme] !== undefined ? GROUND_TINT[z.theme] : 0xffffff);
    for (let i = 0; i < pos.count; i++) {
      const x = Math.round(pos.getX(i)), y = Math.round(pos.getZ(i));
      let blocked = 0, water = 0, lava = 0;
      for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) { const v = grid.get(x + dx, y + dy); if (v !== 0) blocked++; if (v === 2) water++; if (v === 3) lava++; }
      let b = 1 - 0.55 * blocked / 4;
      if (blocked === 4 && !water && !lava) {
        // deeper darkness further from walkable ground
        let near = false;
        for (let dy = -3; dy <= 2 && !near; dy++) for (let dx = -3; dx <= 2; dx++) if (grid.get(x + dx, y + dy) === 0) { near = true; break; }
        if (!near) b = 0.22;
      }
      const n = Math.sin(x * 0.37 + y * 0.21) * 0.05 + Math.sin(x * 0.11 - y * 0.17) * 0.07;
      col[i * 3] = tint.r * (b + n); col[i * 3 + 1] = tint.g * (b + n); col[i * 3 + 2] = tint.b * (b + n);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const tex = makeGroundTexture(z.theme);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set((W + 40) / 8, (H + 40) / 8);
    tex.anisotropy = 8;
    const gmat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.95, metalness: 0 });
    const ground = new THREE.Mesh(geo, gmat);
    ground.position.set(-20, 0, -20).multiplyScalar(0);
    ground.receiveShadow = true;
    ground.userData.ownGeo = true;
    // the plane was generated centred on W/2 with margin; shift so tiles line up
    geo.translate(0, 0, 0);
    this.zoneGroup.add(ground);
    // water / lava surfaces
    const buildTiles = (v, mat, yOff) => {
      const quads = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grid.get(x, y) === v) quads.push(x, y);
      if (!quads.length) return;
      const g = new THREE.BufferGeometry();
      const P = new Float32Array(quads.length / 2 * 18), UV = new Float32Array(quads.length / 2 * 12);
      for (let i = 0; i < quads.length; i += 2) {
        const x = quads[i], y = quads[i + 1], o = i / 2 * 18, u = i / 2 * 12;
        const e = 0.35;
        const v6 = [x - e, y - e, x + 1 + e, y - e, x + 1 + e, y + 1 + e, x - e, y - e, x + 1 + e, y + 1 + e, x - e, y + 1 + e];
        for (let k = 0; k < 6; k++) { P[o + k * 3] = v6[k * 2]; P[o + k * 3 + 1] = yOff; P[o + k * 3 + 2] = v6[k * 2 + 1]; UV[u + k * 2] = v6[k * 2] / 4; UV[u + k * 2 + 1] = v6[k * 2 + 1] / 4; }
      }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, mat);
      mesh.userData.ownGeo = true;
      mesh.receiveShadow = true;
      this.zoneGroup.add(mesh);
      return mesh;
    };
    this.lavaMat = null; this.waterMat = null;
    try { const wm = makeWaterMaterial(); this.waterMat = wm; buildTiles(2, wm, 0.06); } catch (e) { console.warn(e); }
    try { const lm = makeLavaMaterial(); this.lavaMat = lm; buildTiles(3, lm, 0.08); } catch (e) { console.warn(e); }
    // props (instanced)
    const groups = new Map();
    for (const p of z.props) {
      const key = p[0] + ':' + p[1];
      let g = groups.get(key); if (!g) groups.set(key, g = []); g.push(p);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [key, list] of groups) {
      const [kind, variant] = key.split(':');
      let built;
      try { built = buildProp(kind, +variant); } catch (e) { console.warn('prop', kind, e); continue; }
      if (!built || !built.geometry) continue;
      const mat = FADE_KINDS.has(kind) ? this.propMat : this.propMatNoFade || (this.propMatNoFade = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 }));
      const im = new THREE.InstancedMesh(built.geometry, mat, list.length);
      im.castShadow = !NO_SHADOW.has(kind);
      im.receiveShadow = true;
      let gm = null;
      if (built.glow) {
        gm = new THREE.InstancedMesh(built.glow, new THREE.MeshBasicMaterial({ vertexColors: !!built.glow.attributes.color, color: built.glow.attributes.color ? new THREE.Color(1, 1, 1).multiplyScalar(kind === 'waypoint' ? 0.32 : kind === 'wick_tower' ? 0.8 : 1) : new THREE.Color(built.glowColor || 0xffaa55).multiplyScalar(1.4), toneMapped: false, fog: true }), list.length);
      }
      list.forEach((p, i) => {
        t.set(p[2], 0, p[3]); q.setFromAxisAngle(up, p[4]); s.setScalar(p[5] || 1);
        m4.compose(t, q, s);
        im.setMatrixAt(i, m4);
        if (gm) gm.setMatrixAt(i, m4);
        if (built.light && !['lamp_post', 'wick_tower', 'waypoint'].includes(kind)) {
          this.lightSources.push({ x: p[2], y: p[3], color: built.light.color, intensity: built.light.intensity * 0.12, distance: built.light.distance, h: built.light.y || 1.5, flicker: Math.random() * 10 });
        }
      });
      im.computeBoundingSphere();
      this.zoneGroup.add(im);
      if (gm) { gm.computeBoundingSphere(); this.zoneGroup.add(gm); }
    }
    for (const l of z.lights) this.lightSources.push({ x: l[0], y: l[1], color: l[2], intensity: l[3], distance: l[4], h: l[5] || 2.5, flicker: Math.random() * 10, wick: l[4] >= 30 });
    // exits: glowing archway markers
    for (const e of z.exits) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(e.r * 0.7, e.r, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x80a0ff).multiplyScalar(1.5), transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(e.x, 0.05, e.y);
      ring.userData.ownGeo = true;
      this.zoneGroup.add(ring);
      this.lightSources.push({ x: e.x, y: e.y, color: 0x7090ff, intensity: 1.2, distance: 8, h: 1.5, flicker: 0 });
    }
    this.fx.ambient(z.theme);
  }

  updateLights(dt) {
    const fx = this.focus.x, fz = this.focus.z;
    const cand = this.lightSources.map(s => ({ s, d: (s.x - fx) ** 2 + (s.y - fz) ** 2 })).filter(c => c.d < 34 * 34).sort((a, b) => a.d - b.d);
    for (let i = 0; i < this.lightPool.length; i++) {
      const l = this.lightPool[i];
      const c = cand[i];
      if (!c) { l.intensity = 0; continue; }
      const s = c.s;
      l.position.set(s.x, s.h, s.y);
      l.color.setHex(s.color);
      const fl = s.flicker ? 0.88 + 0.12 * Math.sin(this.time * 9 + s.flicker) * Math.sin(this.time * 5.3 + s.flicker * 2) : 1;
      l.intensity = s.intensity * 16 * fl * (s.dim !== undefined ? s.dim : 1) * (s.wick && this.wickFlareUntil > this.time ? 2.2 + Math.sin(this.time * 3) * 0.3 : 1);
      l.distance = s.distance * 1.4;
    }
  }

  // world -> screen pixels
  project(x, y, h, out) {
    const v = this.tmpV.set(x, h, y).project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * window.innerWidth;
    out.y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    out.z = v.z;
    return out;
  }
  // screen -> ground point
  groundAt(sx, sy) {
    const ndc = new THREE.Vector3(sx / window.innerWidth * 2 - 1, -(sy / window.innerHeight) * 2 + 1, 0.5);
    ndc.unproject(this.camera);
    const dir = ndc.sub(this.camera.position).normalize();
    const t = -this.camera.position.y / dir.y;
    return { x: this.camera.position.x + dir.x * t, y: this.camera.position.z + dir.z * t };
  }

  render(dt, fx, fy, opts = {}) {
    this.time += dt;
    // camera follow with slight lag
    const k = 1 - Math.exp(-dt * 8);
    this.focus.x += (fx - this.focus.x) * k;
    this.focus.z += (fy - this.focus.z) * k;
    if (opts.snap) { this.focus.x = fx; this.focus.z = fy; }
    this.camDist += (this.zoomTarget - this.camDist) * (1 - Math.exp(-dt * 5));
    const yaw = this.camYaw + (opts.yawOffset || 0), pitch = this.camPitch + (opts.pitchOffset || 0);
    const dist = this.camDist * (opts.distMul || 1);
    let sh = Math.min(1.2, this.shake + (this.fx.shake || 0));
    this.shake *= Math.exp(-dt * 6);
    const sx = (Math.random() - 0.5) * sh * 0.4, sz = (Math.random() - 0.5) * sh * 0.4;
    const ly = opts.lookY !== undefined ? opts.lookY : 0.8;
    this.camera.position.set(this.focus.x + Math.cos(yaw) * Math.cos(pitch) * dist + sx, Math.sin(pitch) * dist + (ly - 0.8), this.focus.z + Math.sin(yaw) * Math.cos(pitch) * dist + sz);
    this.camera.lookAt(this.focus.x + sx, ly, this.focus.z + sz);
    // moon shadow follows focus
    this.moon.position.set(this.focus.x - 14, 30, this.focus.z - 22);
    this.moon.target.position.set(this.focus.x, 0, this.focus.z);
    // lantern follows player
    if (opts.lantern) {
      this.lantern.position.set(opts.lantern.x + 0.6, 4.2, opts.lantern.y + 0.6);
      const fl = 0.93 + 0.07 * Math.sin(this.time * 11) * Math.sin(this.time * 7.1);
      this.lantern.intensity = (opts.lanternI || 40) * fl;
      this.lantern.distance = opts.lanternR || 16;
    }
    if ((this._lt = (this._lt || 0) + dt) > 0.1) { this._lt = 0; this.updateLights(dt); }
    // occlusion fade uniforms
    const pr = this.renderer.getPixelRatio();
    const fp = this.project(fx, fy, 1.0, {});
    this.fadeUniforms.uFocusPx.value.set(fp.x * pr, (window.innerHeight - fp.y) * pr);
    this.fadeUniforms.uFocusDepth.value = fp.z * 0.5 + 0.5;
    this.fadeUniforms.uFadeR.value = Math.min(window.innerWidth, window.innerHeight) * 0.3 * pr;
    // grade
    this.darkness += (this.darknessTarget - this.darkness) * (1 - Math.exp(-dt * 2));
    this.grade.uniforms.uHurt.value = this.hurt;
    this.grade.uniforms.uDark.value = this.darkness;
    this.grade.uniforms.uTime.value = this.time;
    this.grade.uniforms.uSat.value = opts.dead ? 0.15 : 1;
    for (const m of [this.lavaMat, this.waterMat]) if (m && m.uniforms && m.uniforms.time) m.uniforms.time.value = this.time;
    this.fx.setFocus(this.focus.x, this.focus.z);
    this.fx.update(dt, this.time);
    this.composer.render(dt);
  }
}

export { buildProp, buildBrazierFlame };
