import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { Fx, Game, Table } from '../engine/game';
import { samplePath } from '../engine/geometry';
import type { TableDef } from '../engine/types';
import { R } from '../engine/world';
import { color, mix, mkCanvas, paint, paintPlayfield, pick, playfieldJob } from './art';
import { Director, type CamMode } from './camera';
import { Dmd } from './dmd';
import { bounds, circlePts, curtain, flat, lathe, slab, tube, uvBox, type P2 } from './geo';
import { makeEnv, Mats, texture } from './materials';
import { Particles } from './particles';
import { glowTex, PartModels } from './parts';

export const S = 0.01; // one scene unit is 100 mm
const LAYER_BALL = 1;
/** Ceiling lamps that exist only in the ball's reflection; the rest of the chrome gets them from the environment map. */
const LAYER_LAMPS = 2;
/** Small lamps that light only the playfield artwork: a plain loop in its shader, so there can be many. */
const LAMPS = 24;

interface BallM { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; cube: THREE.WebGLCubeRenderTarget; cam: THREE.CubeCamera; q: THREE.Quaternion; seen: boolean; streak: THREE.Mesh; shadow: THREE.Mesh }

export class View {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 200); director: Director; dmd = new Dmd(); parts!: PartModels; M!: Mats; T!: Table; particles = new Particles();
  table = new THREE.Group(); shakeG = new THREE.Group(); private composer: EffectComposer; private pass: RenderPass; private bloom: UnrealBloomPass; private grade: ShaderPass; private w = 1; private h = 1;
  private key: THREE.DirectionalLight; private fill: THREE.HemisphereLight; private gi: THREE.PointLight[] = []; private flash: { pos: THREE.Vector3; color: THREE.Color; n: number }[] = []; private hot!: THREE.PointLight; private lampP: THREE.Vector4[] = []; private lampC: THREE.Color[] = []; private giSpots: [number, number, number][] = []; private giCol = new THREE.Color();
  private env: THREE.WebGLRenderTarget | null = null; private refl: THREE.WebGLRenderTarget; private reflCam = new THREE.PerspectiveCamera(); private reflMat = new THREE.Matrix4(); private playfield: THREE.Mesh | null = null; private room: THREE.Group = new THREE.Group();
  private balls: BallM[] = []; private t = 0; private giLevel = 1; private show = { kind: '', t: 9 }; private shake = 0; quality: 'high' | 'medium' | 'low' = 'high'; private frame = 0; private face = -1; private backglass: THREE.MeshBasicMaterial | null = null; private topper: THREE.Object3D[] = [];
  attract = false; high = 0;

  /** `share`: use another view's renderer and effects; only one of them draws at a time. */
  constructor(public canvas: HTMLCanvasElement, share?: View) {
    const r = (this.r = share?.r ?? new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.setClearColor(0x050607); r.info.autoReset = false; r.debug.checkShaderErrors = false;
    this.scene.matrixWorldAutoUpdate = false; this.scene.add(this.shakeG); this.shakeG.add(this.table); this.scene.add(this.room); this.scene.add(this.cam); this.cam.layers.enable(LAYER_BALL);
    this.key = new THREE.DirectionalLight('#fff1dc', 2.3); this.key.position.set(-3.6, 11, 1.5); this.key.castShadow = true; const c = this.key.shadow.camera; c.left = -6.4; c.right = 6.4; c.top = 6.4; c.bottom = -6.4; c.near = 1; c.far = 24; this.key.shadow.mapSize.set(4096, 4096); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.012; this.key.shadow.radius = 3.2; this.scene.add(this.key, this.key.target); this.fill = new THREE.HemisphereLight('#ffe9cc', '#24303a', 0.32); this.scene.add(this.fill);
    this.director = new Director(this.cam); for (let i = 0; i < 3; i++) this.flash.push({ pos: new THREE.Vector3(), color: new THREE.Color(), n: 0 });
    for (let i = 0; i < LAMPS; i++) { this.lampP.push(new THREE.Vector4()); this.lampC.push(new THREE.Color(0, 0, 0)); } this.table.add(this.particles.mesh); this.particles.mesh.frustumCulled = false;
    if (share) { this.refl = share.refl; this.composer = share.composer; this.bloom = share.bloom; this.grade = share.grade; this.pass = share.pass; this.quality = share.quality; this.resize(share.w, share.h); return; }
    this.refl = new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.composer = new EffectComposer(r, rt); this.pass = new RenderPass(this.scene, this.cam); this.composer.addPass(this.pass); this.bloom = new UnrealBloomPass(new THREE.Vector2(960, 540), 0.32, 0.5, 1.25); this.composer.addPass(this.bloom);
    this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, fade: { value: 1 }, asp: { value: 1.78 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float t,fade,asp;
      vec3 aces(vec3 v){ const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=a*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(b*v,0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 d=(u-.5)*vec2(asp/1.78,1.); float r2=dot(d,d); vec2 ca=(u-.5)*r2*.0032; vec3 c=vec3(texture2D(tDiffuse,u+ca).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-ca).b);
        c*=1.-smoothstep(.12,.62,r2)*.62; c=aces(c*1.42); c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.1); c=pow(c,vec3(1./2.2)); c+=(h(u*917.+fract(t))-.5)*.018; gl_FragColor=vec4(c*fade,1.); }` }); this.composer.addPass(this.grade);
  }

  resize(w: number, h: number) { const dpr = Math.min(this.quality === 'high' ? 2 : 1, window.devicePixelRatio || 1) * (this.quality === 'low' ? 0.75 : 1); this.w = w; this.h = h; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h); this.bloom.setSize((w * dpr) / 2, (h * dpr) / 2); this.refl.setSize((w * dpr) / 2, (h * dpr) / 2); this.cam.aspect = w / h; this.grade.uniforms.asp.value = w / h; this.cam.updateProjectionMatrix(); this.director.aspect = w / h; }
  setQuality(q: 'high' | 'medium' | 'low') { if (q === this.quality) return; this.quality = q; const s = q === 'high' ? 4096 : q === 'medium' ? 2048 : 1024; this.key.shadow.mapSize.set(s, s); this.key.shadow.map?.dispose(); (this.key.shadow as any).map = null; const n = q === 'high' ? 4 : q === 'medium' ? 2 : 0; this.composer.renderTarget1.samples = n; this.composer.renderTarget2.samples = n; this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); if (this.w > 1) this.resize(this.w, this.h); }
  setCamera(m: CamMode) { this.director.mode = m; }

  /** Builds a table. With `breathe` the work is spread over frames so that another view can keep drawing. */
  load(T: Table, breathe?: () => Promise<void>): Promise<void> { this.warmed = false; const p = this.assemble(T, breathe).catch((e) => console.error('load', e)); this.ready = p as Promise<void>; return this.ready; }
  ready: Promise<void> = Promise.resolve(); warmed = false;
  private async assemble(T: Table, breathe?: () => Promise<void>) {
    const t0 = performance.now(), def = T.def; this.clearTable(); this.T = T; this.M = new Mats(def); this.parts = new PartModels(T, this.M); this.table.add(this.parts.root); this.table.position.set((-T.W / 2) * S, 0, (-T.H / 2) * S); this.table.scale.setScalar(S);
    const rest = async () => { const job = playfieldJob(def, T.parts, T.W, T.H, this.quality === 'low' ? 2 : 4); for (const s of job.steps) { s(); if (breathe) await breathe(); } if (this.T !== T) return;
      const rm = def.theme.room ?? [mix(Object.values(def.theme.palette)[0], '#20140c', 0.5), Object.values(def.theme.palette)[1] ?? '#334455'], a = color(def, rm[0]), b = color(def, rm[1]); this.env?.dispose(); this.env = makeEnv(this.r, a, b); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.62; if (breathe) await breathe();
      this.buildPlayfield(job.canvas); if (breathe) await breathe(); this.buildCabinet(a, b); if (breathe) await breathe(); this.buildLights(); this.dmd.setTable(def); this.director.setTable(T.W * S, T.H * S); while (this.balls.length < 1) this.balls.push(this.makeBall());
      if (breathe) { const seen = new Set<THREE.Texture>(); const tex: THREE.Texture[] = []; this.scene.traverse((o: any) => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) for (const t of [m.map, m.emissiveMap, ...Object.values(m.uniforms ?? {}).map((u: any) => u?.value)]) if (t?.isTexture && t.image && !t.isRenderTargetTexture && !seen.has(t)) { seen.add(t); tex.push(t); } }); for (const t of tex) { this.r.initTexture(t); await breathe(); } }
      // compile for the HDR target the scene is really drawn into: the variants for the screen would be the wrong ones
      const before = this.r.getRenderTarget(); this.r.setRenderTarget(this.composer.renderTarget1); const compiling = this.r.compileAsync(this.scene, this.cam); this.r.setRenderTarget(before); try { await compiling; } catch { /* compiled on first use instead */ }
      await this.rehearse(breathe ?? (async () => {})); if (this.T === T) { this.warmed = true; console.info(`pinball: ${def.id} ready in ${Math.round(performance.now() - t0)} ms, ${this.r.info.programs?.length} shaders`); } };
    await this.parts.build(breathe); if (this.T !== T) return; await rest();
  }
  /** Draw everything once, a few models at a time, into a postage stamp, so that the first real frame has nothing left to upload. */
  private async rehearse(breathe: () => Promise<void>) {
    const stamp = new THREE.WebGLRenderTarget(16, 9, { type: THREE.HalfFloatType }), all: [THREE.Object3D, boolean, boolean][] = [], hidden: THREE.Object3D[] = []; this.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) { all.push([o, o.visible, o.frustumCulled]); o.visible = false; o.frustumCulled = false; } else if (!o.visible) { hidden.push(o); o.visible = true; } }); this.scene.updateMatrixWorld();
    for (let i = 0; i < all.length; i += 8) { const some = all.slice(i, i + 8); for (const [o] of some) o.visible = true; const before = this.r.getRenderTarget(); this.r.shadowMap.needsUpdate = i + 8 >= all.length; this.r.setRenderTarget(stamp); this.r.render(this.scene, this.cam); this.r.setRenderTarget(before); for (const [o] of some) o.visible = false; await breathe(); }
    for (const [o, v, c] of all) { o.visible = v; o.frustumCulled = c; } for (const o of hidden) o.visible = false; stamp.dispose();
  }
  private clearTable() { if (!this.parts) return; const kill = (o: THREE.Object3D) => { o.traverse((q: any) => { q.geometry?.dispose?.(); const ms = Array.isArray(q.material) ? q.material : q.material ? [q.material] : []; for (const m of ms) if (m !== this.dmd.mat && !m.keep) { m.map?.dispose?.(); m.dispose(); } }); o.removeFromParent(); }; kill(this.parts.root); for (const o of this.extra) kill(o); this.extra = []; this.M.dispose(); for (const l of this.gi) l.removeFromParent(); this.gi = []; this.room.clear(); for (const b of this.balls) this.dropBall(b); this.balls = []; this.particles.clear(); }
  private extra: THREE.Object3D[] = [];

  private buildPlayfield(cv: HTMLCanvasElement) {
    const { T, M } = this, map = texture(cv); this.artCanvas = cv;
    const mat = M.k(new THREE.MeshPhysicalMaterial({ map, roughness: 0.46, clearcoat: 0.16, clearcoatRoughness: 0.2, envMapIntensity: 0.55 })); const u = { tRefl: { value: this.refl.texture }, reflM: { value: this.reflMat }, lampP: { value: this.lampP }, lampC: { value: this.lampC } };
    mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 reflM; varying vec4 vRefl; varying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\n vec4 wp0=modelMatrix*vec4(transformed,1.); vWp=wp0.xyz; vRefl=reflM*wp0;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tRefl; varying vec4 vRefl; varying vec3 vWp; uniform vec4 lampP[${LAMPS}]; uniform vec3 lampC[${LAMPS}];`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
        { vec3 lit=vec3(0.); for(int i=0;i<${LAMPS};i++){ vec3 q=lampP[i].xyz-vWp; float d2=dot(q,q); lit+=lampC[i]*(q.y/(sqrt(d2)*(d2+lampP[i].w))); } gl_FragColor.rgb+=diffuseColor.rgb*lit*.3183;
          vec3 vd=normalize(cameraPosition-vWp); float f=.05+.95*pow(1.-clamp(vd.y,0.,1.),5.); vec2 ru=vRefl.xy/vRefl.w; vec3 rc=textureLod(tRefl,ru,.6).rgb*.6+textureLod(tRefl,ru,2.2).rgb*.4; gl_FragColor.rgb+=min(rc,vec3(6.))*f*1.9; }`); };
    const g = uvBox(flat([[0, 0], [T.W, 0], [T.W, T.H], [0, T.H]], 0, this.parts.holesCut), [0, 0, T.W, T.H]); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.playfield = m; this.table.add(m); this.extra.push(m);
  }
  artCanvas: HTMLCanvasElement | null = null;
  thumb(def: TableDef, parts: any[], W: number, H: number): string { const big = paintPlayfield(def, parts, W, H, 1); const [c, x] = mkCanvas(257, 533); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, 257, 533); return c.toDataURL('image/jpeg', 0.85); }

  private buildCabinet(roomA: string, roomB: string) {
    const { T, M } = this, def = T.def, W = T.W, H = T.H, g = new THREE.Group(); this.table.add(g); this.extra.push(g); const add = (geo: THREE.BufferGeometry, m: THREE.Material, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
    const pal = Object.values(def.theme.palette), ink = pal[0], side = color(def, def.theme.cabinet, pal[1]), body = M.paint(mix(side, '#000000', 0.25)), inner = M.k(new THREE.MeshPhysicalMaterial({ color: mix(ink, '#000000', 0.25), roughness: 0.78, clearcoat: 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.6 }));
    // corners outside the arch get a printed panel so the arch reads as a solid shape
    const o = T.parts.find((p) => p.id === 'outline') as any; if (o) { const pts = samplePath(o.path, false, 1.5) as P2[]; const top = pts.filter((q) => q[1] < 300); const poly: P2[] = [...top, [W + 1, top[top.length - 1][1]], [W + 1, -12], [-1, -12], [-1, top[0][1]]]; const pm = this.parts.plastic(poly, [], 31, { color: pal[1] ? Object.keys(def.theme.palette)[1] : undefined, color2: Object.keys(def.theme.palette)[2], art: 'rays' }, false); pm.receiveShadow = true; for (const q of [[18, 18], [W - 18, 18], [16, 90], [W - 16, 90]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8), M.bulb); b.position.set(q[0], 36, q[1]); g.add(b); } }
    const wallH = 78; for (const s of [0, 1]) { const x = s ? W : 0; add(new THREE.BoxGeometry(3, wallH + 60, H + 30).translate(x + (s ? 1.5 : -1.5), wallH / 2 - 30, H / 2), inner); add(new THREE.BoxGeometry(20, 420, H + 90).translate(x + (s ? 13 : -13), wallH - 212, H / 2 + 14), body); add(slab([[x + (s ? 0 : -24), -30], [x + (s ? 24 : 0), -30], [x + (s ? 24 : 0), H + 46], [x + (s ? 0 : -24), H + 46]], wallH, wallH + 5, 2), M.trim); }
    add(new THREE.BoxGeometry(W + 6, wallH + 60, 6).translate(W / 2, wallH / 2 - 30, -14), inner); add(slab([[-30, H + 12], [W + 30, H + 12], [W + 30, H + 62], [W / 2, H + 70], [-30, H + 62]], wallH - 4, wallH + 9, 4), M.trim); add(new THREE.BoxGeometry(W + 46, 420, 22).translate(W / 2, wallH - 216, H + 48), body);
    // flipper buttons, start button
    for (const s of [0, 1]) add(new THREE.CylinderGeometry(12, 12, 12, 24).rotateZ(Math.PI / 2).translate(s ? W + 26 : -26, 40, H - 60), M.paint(pick(def, 4)));
    this.apron(g);
    // backbox, leaning back a little with the slope of the table
    const bb = new THREE.Group(); bb.position.set(W / 2, wallH + 8, -60); bb.rotation.x = -0.16; g.add(bb); const bw = W + 110, bh = 560; const put = (geo: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(geo, m); q.castShadow = false; bb.add(q); return q; }; put(new THREE.BoxGeometry(bw, bh, 130).translate(0, bh / 2, -72), body);
    for (const s of [-1, 1]) put(new THREE.BoxGeometry(12, bh, 14).translate(s * (bw / 2 - 4), bh / 2, -2), M.trim); put(new THREE.BoxGeometry(bw, 12, 14).translate(0, bh - 4, -2), M.trim); put(new THREE.BoxGeometry(bw - 14, 14, 12).translate(0, 168, 0), M.trim); put(new THREE.BoxGeometry(bw - 14, 162, 8).translate(0, 84, -3), M.black);
    const dm = put(new THREE.PlaneGeometry(540, 135).translate(0, 86, 2.5), this.dmd.mat); dm.renderOrder = 1; for (const [x, y, w2, h2] of [[0, 157, 556, 6], [0, 15, 556, 6], [-275, 86, 6, 148], [275, 86, 6, 148]] as const) put(new THREE.BoxGeometry(w2, h2, 8).translate(x, y, 3), M.trim);
    const [cv, x] = mkCanvas(1200, 800); x.scale(2, 2); const bgArt = def.backglass; x.fillStyle = mix(ink, '#000000', 0.2); x.fillRect(0, 0, 600, 400); if (bgArt?.length) paint(x, def, bgArt, 600, 400); else { paint(x, def, [{ kind: 'sunburst', at: [300, 420], color: Object.keys(def.theme.palette)[1], count: 30 }, { kind: 'halftone', at: [300, 420], r: 330, color: Object.keys(def.theme.palette)[4], opacity: 0.8 }, { kind: 'text', at: [300, 190], text: def.name, fontSize: Math.min(140, 900 / def.name.length), color: pal[pal.length - 1].startsWith('#') ? '#fff3d8' : undefined, stroke: Object.keys(def.theme.palette)[0], strokeWidth: 20 }], 600, 400); }
    this.backglass = M.k(new THREE.MeshBasicMaterial({ map: texture(cv), color: new THREE.Color(1.15, 1.15, 1.15) })); const bg = put(new THREE.PlaneGeometry(bw - 22, 372).translate(0, 362, 2.5), this.backglass); void bg;
    // the room: far, dark, warm and out of focus
    const [rc, rx] = mkCanvas(2048, 1024); const gr = rx.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, mix(roomA, '#000000', 0.72)); gr.addColorStop(0.5, mix(roomA, '#000000', 0.45)); gr.addColorStop(0.62, mix(roomB, '#000000', 0.7)); gr.addColorStop(1, '#020203'); rx.fillStyle = gr; rx.fillRect(0, 0, 2048, 1024); rx.globalCompositeOperation = 'lighter'; let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); const bok = [color(def, def.theme.gi, '#ffd9a0'), pal[4] ?? '#ff7a4a', roomB, '#ffcf8a']; for (let i = 0; i < 130; i++) { const bx = rnd() * 2048, by = 330 + rnd() * rnd() * 420 * (rnd() > 0.5 ? 1 : -0.6), br = 7 + rnd() * 26, cc = bok[i % 4]; const q = rx.createRadialGradient(bx, by, br * 0.2, bx, by, br); const al = 0.05 + rnd() * 0.22; const hx = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0'); q.addColorStop(0, cc + hx(al)); q.addColorStop(0.85, cc + hx(al * 1.2)); q.addColorStop(1, cc + '00'); rx.fillStyle = q; rx.beginPath(); rx.arc(bx, by, br, 0, 7); rx.fill(); }
    for (const [lw, lh, lx, lz, k] of [[1.5, 15, -5.4, -1, 5.5], [1.5, 15, 5.4, -1, 5.5], [0.5, 11, 0, -1.5, 3.2], [9, 1.2, 0, 9.5, 2.2]] as const) { const lm = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh).rotateX(Math.PI / 2), M.k(new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0da').multiplyScalar(k), side: THREE.DoubleSide }))); lm.position.set(lx, 13, lz); lm.layers.set(LAYER_LAMPS); this.room.add(lm); }
    const rt = texture(rc); const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), M.k(new THREE.MeshBasicMaterial({ map: rt, side: THREE.BackSide, depthWrite: false }))); sky.rotation.y = 0.6; this.room.add(sky); const [fc, fx] = mkCanvas(1024, 1024); fx.fillStyle = mix(roomA, '#000000', 0.35); fx.fillRect(0, 0, 1024, 1024); for (let r = 0; r < 32; r++) for (let k = -1; k < 9; k++) { const q = rnd(); fx.fillStyle = mix(mix(roomA, '#3a2416', 0.5), '#000000', 0.3 + q * 0.4); fx.fillRect(k * 128 + (r % 2) * 64 + 1, r * 32 + 1, 126, 30); fx.strokeStyle = `rgba(255,220,170,${0.02 + rnd() * 0.04})`; fx.beginPath(); fx.moveTo(k * 128 + (r % 2) * 64, r * 32 + 4 + rnd() * 22); fx.lineTo(k * 128 + 120 + (r % 2) * 64, r * 32 + 4 + rnd() * 22); fx.stroke(); }
    const ft = texture(fc); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; const fm = M.k(new THREE.ShaderMaterial({ uniforms: { m: { value: ft }, a: { value: new THREE.Color(bok[0]) }, b: { value: new THREE.Color(roomB) }, c: { value: new THREE.Color(bok[1]) } }, vertexShader: 'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 p;uniform sampler2D m;uniform vec3 a,b,c;void main(){ vec3 t=textureLod(m,p.xz*.11,2.2).rgb; vec2 q=p.xz; float glow=exp(-dot(q,q)*.007); vec3 l=a*glow*2.6; l+=c*.9*exp(-dot(q-vec2(-9.5,-5.),q-vec2(-9.5,-5.))*.035); l+=b*1.8*exp(-dot(q-vec2(10.,-7.),q-vec2(10.,-7.))*.03); l+=a*.5*exp(-dot(q-vec2(9.,7.),q-vec2(9.,7.))*.05); float sh=smoothstep(2.6,6.2,abs(q.x))+smoothstep(6.,9.5,abs(q.y)); l*=clamp(sh,.0,1.); gl_FragColor=vec4(t*l*1.9,1.); }` })); const fl = new THREE.Mesh(new THREE.CircleGeometry(46, 48).rotateX(-Math.PI / 2), fm); fl.position.y = -8; this.neighbours(cv); this.room.add(fl);
  }
  /** The rest of the arcade: a row of other machines, out of focus. */
  private neighbours(glass: HTMLCanvasElement) {
    const soft = (src: HTMLCanvasElement, w: number, h: number, r: number) => { const [a, x] = mkCanvas(w, h); x.drawImage(src, 0, 0, w, h); const [c, y] = mkCanvas(w, h); y.fillStyle = '#000'; y.fillRect(0, 0, w, h); y.filter = `blur(${r}px)`; y.drawImage(a, r, r, w - 2 * r, h - 2 * r); return texture(c); };
    const M = this.M, art = soft(this.artCanvas!, 128, 256, 7), gl = soft(glass, 192, 128, 7), W = this.T.W * S, H = this.T.H * S; const mat = (t: THREE.Texture, k: number, ph: number) => M.k(new THREE.ShaderMaterial({ uniforms: { m: { value: t }, t: this.time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D m;uniform float t;void main(){ vec3 c=texture2D(m,u).rgb; gl_FragColor=vec4(c*${k.toFixed(2)}*(.85+.15*sin(t*1.7+${ph.toFixed(1)}+u.y*7.)),1.);}` }));
    const black = M.k(new THREE.MeshBasicMaterial({ color: '#050506' })); let i = 0;
    for (const x of [-8.1, 8.1, -16.4, 16.4]) { const g = new THREE.Group(), far = Math.abs(x) > 10 ? 0.62 : 1; g.position.set(x, -0.35, -0.25 - (i % 3) * 0.2); g.add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 4, H + 0.9).translate(0, -2.02, 0), black)); const pf = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.5, H + 0.5).rotateX(-Math.PI / 2), mat(art, 0.95 * far, i * 2.1)); pf.position.y = 0.01; g.add(pf); g.add(new THREE.Mesh(new THREE.BoxGeometry(W + 1, 6.4, 1.2).translate(0, 4.1, -H / 2 - 1.4), black)); const bg = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.7, 3.7), mat(gl, 1.5 * far, i * 1.3)); bg.position.set(0, 4.6, -H / 2 - 0.78); bg.rotation.x = -0.14; g.add(bg); this.room.add(g); i++; }
  }
  private time = { value: 0 };
  private apron(g: THREE.Group) {
    const { T, M } = this, def = T.def, W = T.W, H = T.H, pl = T.plunger, lx = T.hasPlunger ? pl.x - 22 : W - 12; const poly: P2[] = [[12, H - 92], [60, H - 80], [165, H - 52], [lx - 165 + 12, H - 52], [lx - 48, H - 80], [lx, H - 92], [lx, H + 12], [12, H + 12]]; const b = bounds(poly), k = 4, [cv, x] = mkCanvas((b[2] - b[0]) * k, (b[3] - b[1]) * k); x.scale(k, k); x.translate(-b[0], -b[1]); const pal = def.theme.palette, names = Object.keys(pal), ink = pal[names[0]], paper = '#f3e6c8', acc = pick(def, 4);
    x.fillStyle = mix(ink, '#000000', 0.15); x.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); x.strokeStyle = acc; x.lineWidth = 2.2; x.beginPath(); poly.slice(0, 6).forEach((q, i) => (i ? x.lineTo(q[0], q[1] + 5) : x.moveTo(q[0], q[1] + 5))); x.stroke(); x.strokeStyle = paper; x.lineWidth = 0.8; x.beginPath(); poly.slice(0, 6).forEach((q, i) => (i ? x.lineTo(q[0], q[1] + 8.5) : x.moveTo(q[0], q[1] + 8.5))); x.stroke();
    const cx = (12 + lx) / 2; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 40; do { x.font = `${fs}px "${def.theme.font ?? 'Bungee'}"`; fs -= 1; } while (x.measureText(def.name).width > 148 && fs > 10); x.lineJoin = 'round'; x.lineWidth = fs * 0.2; x.strokeStyle = acc; x.strokeText(def.name, cx, H - 14); x.fillStyle = paper; x.fillText(def.name, cx, H - 14);
    const card = (x0: number, title: string, lines: string[]) => { const w = 122, h = 64, y0 = H - 60; x.save(); x.fillStyle = paper; x.fillRect(x0, y0, w, h); x.strokeStyle = ink; x.lineWidth = 0.7; x.strokeRect(x0 + 2.5, y0 + 2.5, w - 5, h - 5); x.fillStyle = acc; x.font = '700 8.5px "Barlow Condensed"'; x.textAlign = 'center'; x.fillText(title, x0 + w / 2, y0 + 9.5); x.fillStyle = ink; x.textAlign = 'left'; const n = lines.length, lh = Math.min(8.6, 47 / Math.max(1, n)); let z = Math.min(7.4, lh * 0.92); x.font = `600 ${z}px "Barlow Condensed"`; lines.forEach((l, i) => { let q = z; x.font = `600 ${q}px "Barlow Condensed"`; while (x.measureText(l).width > w - 13 && q > 3.6) { q -= 0.2; x.font = `600 ${q}px "Barlow Condensed"`; } x.fillText(l, x0 + 6.5, y0 + 19 + i * lh); }); x.restore(); };
    card(22, 'HOW TO PLAY', def.howTo ?? ['Hit things. Light lights.', 'Keep the ball alive.']); card(lx - 132, `${def.balls ?? 3} BALLS PER PLAY`, ['Left / right arrows: flippers', 'Hold space: plunger', 'A, D, W: nudge. Too much tilts.', 'Drain early and the ball is saved.', 'One player. No quarters needed.']);
    const geo = uvBox(slab(poly, 30, 33, 0.8), b); const m = new THREE.Mesh(geo, M.k(new THREE.MeshPhysicalMaterial({ map: texture(cv), roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 }))); m.castShadow = m.receiveShadow = true; g.add(m); const edge = new THREE.Mesh(tube(poly.slice(0, 6).map((q) => new THREE.Vector3(q[0], 32, q[1])), 1.5, 6), M.trim); g.add(edge); const lip = new THREE.Mesh(curtain(poly.slice(0, 6), 0, 31, true), M.black); lip.visible = false; g.add(lip);
  }
  private buildLights() {
    const { T } = this; this.giCol = new THREE.Color(color(T.def, T.def.theme.gi, '#ffd9a0'));
    // one lamp under every plastic and post cluster, thinned out so that they spread over the table
    const cand: [number, number, number][] = [...this.parts.bulbs.map((b) => [b.x, 16, b.y] as [number, number, number]), [70, 30, 90], [T.W / 2, 34, 60], [T.W - 80, 30, 90], [26, 24, 420], [T.W - 74, 24, 420], [26, 24, 620], [T.W - 74, 24, 620], [T.W / 2, 30, T.H - 70]]; this.giSpots = []; for (const c of cand) if (this.giSpots.length < LAMPS - 8 && this.giSpots.every((q) => Math.hypot(q[0] - c[0], q[2] - c[2]) > 62)) this.giSpots.push(c);
    for (const [x, y, z] of [[-620, 700, 200], [T.W + 620, 700, T.H - 300]]) { const l = new THREE.PointLight(this.giCol, 1, 30, 1.2); l.position.set((x - T.W / 2) * S, y * S, (z - T.H / 2) * S); this.scene.add(l); this.gi.push(l); }
    this.hot = new THREE.PointLight('#ffffff', 0, 5, 1.7); this.scene.add(this.hot); this.gi.push(this.hot);
  }
  private lamps() {
    const { T } = this; let n = 0; const put = (x: number, y: number, z: number, c: THREE.Color, k: number, soft = 0.04) => { if (n >= LAMPS) return; this.lampP[n].set((x - T.W / 2) * S, y * S, (z - T.H / 2) * S, soft); this.lampC[n].copy(c).multiplyScalar(k); n++; };
    for (const [x, y, z] of this.giSpots) put(x, y, z, this.giCol, 0.62 * this.giLevel);
    let best = 0; this.hot.intensity = 0; const cand = (x: number, y: number, z: number, c: THREE.Color, k: number) => { if (k > best) { best = k; this.hot.position.set((x - T.W / 2) * S, y * S, (z - T.H / 2) * S); this.hot.color.copy(c); this.hot.intensity = k; } };
    for (const [, b] of this.parts.bumpers) { const p = T.parts[b.part] as any; put(p.at[0], 30, p.at[1], b.col, 0.5 * this.giLevel + b.hit * 12, 0.1); cand(p.at[0], 60, p.at[1], b.col, b.hit * 9); }
    for (const f of this.flash) if (f.n > 0.05) { put(f.pos.x, 60, f.pos.z, f.color, f.n, 0.2); cand(f.pos.x, 70, f.pos.z, f.color, f.n * 0.7); }
    for (; n < LAMPS; n++) this.lampC[n].setRGB(0, 0, 0);
  }

  // ------------------------------------------------------------------ the ball
  private makeBall(): BallM {
    const cube = new THREE.WebGLCubeRenderTarget(this.quality === 'high' ? 384 : 192, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.03, 80, cube); cam.children.forEach((c) => { c.layers.enable(LAYER_LAMPS); });
    const mat = new THREE.ShaderMaterial({ uniforms: { env: { value: cube.texture }, c: { value: new THREE.Vector3() }, rot: { value: new THREE.Matrix3() }, rad: { value: R * S }, dark: { value: 0 } }, vertexShader: 'varying vec3 wp,wn;void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;wn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 wp,wn;uniform samplerCube env;uniform vec3 c;uniform mat3 rot;uniform float rad,dark;
        float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
        void main(){ vec3 N=normalize(wn),V=normalize(cameraPosition-wp); vec3 L=rot*N;
          // a ball that has seen some play: faint scratches and smudges that turn with it
          float s1=n3(vec3(L.x*60.,L.y*6.,L.z*9.)),s2=n3(vec3(L.x*7.,L.y*70.,L.z*8.)),sm=n3(L*3.2); vec3 g=(transpose(rot)*(vec3(s1,s2,s1*s2)-.45))*.035*smoothstep(.35,.8,sm+.15); N=normalize(N+g);
          vec3 r=reflect(-V,N); vec3 o=wp-c; float t=1e3; if(r.y<-1e-4){ t=(-rad-o.y)/r.y; } vec3 d=r; if(t<40.) d=o+r*t; d.x=-d.x; // cube maps are left-handed
          vec3 e=textureLod(env,d,sm*1.2).rgb; float f=pow(1.-max(dot(N,V),0.),4.); vec3 col=min(e,vec3(14.))*mix(vec3(.80,.82,.85),vec3(1.),f);
          // the glass and the room above give a polished ball a soft grey sky and a bright edge
          float up=r.y*.5+.5; col=col*1.6+vec3(.30,.31,.33)*smoothstep(.4,1.,up)+vec3(.55,.57,.62)*f;
          vec3 lk=normalize(vec3(-.3,.92,.12)); col+=vec3(1.,.95,.86)*pow(max(dot(r,lk),0.),220.)*9.; vec3 lk2=normalize(vec3(.5,.8,.4)); col+=vec3(1.,.9,.78)*pow(max(dot(r,lk2),0.),90.)*1.6;
          float ao=smoothstep(-1.,-.35,N.y); col*=mix(.35,1.,ao); gl_FragColor=vec4(col*(1.-dark),1.); }` });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), mat); mesh.castShadow = true; this.table.add(mesh);
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: streakTex(), color: '#dfe8f2', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); streak.renderOrder = 3; this.table.add(streak);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(R * 4.4, R * 4.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.8 })); sh.renderOrder = 2; this.table.add(sh);
    return { mesh, mat, cube, cam, q: new THREE.Quaternion(), seen: false, streak, shadow: sh };
  }
  private dropBall(b: BallM) { for (const o of [b.mesh, b.streak, b.shadow]) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); } b.cube.dispose(); }

  // ------------------------------------------------------------------ events from the game
  fx(f: Fx) {
    const P = this.parts; switch (f.t) {
      case 'hit': {
        const b = P.bumpers.get(f.part); const hot = new THREE.Color(1, 0.86, 0.6);
        if (f.kind === 'bumper' && b) { b.hit = 1; this.particles.burst(f.x, 24, f.y, 12, b.col, 420); this.shake = Math.max(this.shake, 0.22); }
        else if (f.kind === 'sling') { const s = P.slings.get(f.part); if (s) s.hit = 1; this.particles.burst(f.x, 14, f.y, 8, hot, 320); this.shake = Math.max(this.shake, 0.18); }
        else if (f.kind === 'target') { const d = P.drops.get(f.part); if (d) d.hit = 1; this.particles.burst(f.x, 14, f.y, 10, hot, 360); }
        else if (f.kind === 'gate') { const g = P.gates.get(f.part); if (g) g.hit = 1; }
        else if (f.kind === 'hole') { this.particles.burst(f.x, 8, f.y, 26, new THREE.Color(pick(this.T.def, 4)), 520); this.flashAt(0, f.x, f.y, '#ffe2b0', 26); }
        else if (f.kind === 'ramp') this.particles.burst(f.x, f.z + 12, f.y, 10, hot, 260);
        else if (f.kind === 'kickback') { this.particles.burst(f.x, 12, f.y, 30, hot, 700); this.flashAt(1, f.x, f.y, '#ffd9a0', 20); }
        else if ((f.kind === 'metal' || f.kind === 'ballBall') && f.v > 900) this.particles.burst(f.x, f.z + 14, f.y, Math.min(14, f.v / 220), hot, f.v * 0.35);
        else if (f.kind === 'flipper' && f.v > 1500) this.particles.burst(f.x, 12, f.y, 5, hot, 260);
        for (const t of P.toys) if (t.reactsTo && t.reactsTo === f.id) t.jolt = 1; break;
      }
      case 'flash': { const i = P.inserts.get(f.id); if (i) i.flash = 1; break; }
      case 'show': this.dmd.say(f.text, f.sub, f.ms, f.fx); break;
      case 'lightshow': this.show = { kind: f.kind, t: 0 }; if (f.kind === 'flash' || f.kind === 'strobe') for (let i = 0; i < 3; i++) this.flashAt(i, 100 + i * 150, 250 + (i % 2) * 300, pick(this.T.def, 4 + (i % 2)), 30); break;
      case 'shake': this.shake = Math.max(this.shake, f.n); break;
      case 'game': if (f.what === 'multiball') { this.show = { kind: 'spiral', t: 0 }; this.shake = 1; } else if (f.what === 'drain') this.show = { kind: 'dim', t: 0 }; else if (f.what === 'start') { this.dmd.clear(); this.show = { kind: 'sweep', t: 0 }; } break;
      case 'points': this.particles.burst(f.x, 30, f.y, 6, new THREE.Color('#ffe9b0'), 200); break;
    }
  }
  private flashAt(i: number, x: number, y: number, c: string, n: number) { const l = this.flash[i % 3]; l.color.set(c.startsWith('#') ? c : color(this.T.def, c)); l.pos.set(x, 0, y); l.n = n; }

  // ------------------------------------------------------------------ one frame
  render(g: Game | null, dt: number, lead: number, draw = true) {
    if (!this.parts || !this.warmed) return; this.frame++; this.slowness = dt > 0.021 ? Math.min(120, this.slowness + 1) : Math.max(0, this.slowness - 0.5); this.t += dt; const t = this.t, P = this.parts, T = this.T; this.r.info.reset();
    const w = g?.world;
    if (w) {
      w.flippers.forEach((f, i) => { const a = Math.max(f.lo, Math.min(f.hi, f.a + f.w * lead)); P.flippers[i].rotation.y = -a; });
      for (const s of w.spins) { const o = P.spinners.get(s.part); if (o) o.rotation.x = s.a; } for (const d of w.discs) { const o = P.discs.get(d.part); if (o) o.rotation.y = -(d.a + d.w * lead); }
      for (const [i, d] of P.drops) { const down = w.down[i]; d.y += ((down ? -30 : 0) - d.y) * Math.min(1, dt * (down ? 26 : 12)); d.hit *= Math.exp(-dt * 16); const p = T.parts[i] as any; d.g.position.set(p.at[0] - d.nx * d.hit * 3.4, d.y, p.at[1] - d.ny * d.hit * 3.4); }
      if (P.plunger) P.plunger.position.z = T.plunger.y + g!.pull * 46;
    }
    for (const [, b] of P.bumpers) { b.hit *= Math.exp(-dt * 11); b.ring.position.y = 27 - Math.sin(Math.min(1, b.hit * 1.3) * Math.PI * 0.9) * 13; const base = 0.5 * this.giLevel; b.mat.emissiveIntensity = base + b.hit * 2.6; b.body.emissiveIntensity = 0.35 * this.giLevel + b.hit * 3; }
    for (const [, s] of P.slings) { s.hit *= Math.exp(-dt * 14); const p = s.arm as any; p.userData.x ??= p.position.x; p.userData.z ??= p.position.z; p.position.x = p.userData.x + s.nx * s.hit * 11; p.position.z = p.userData.z + s.ny * s.hit * 11; s.plastic.position.y = s.hit * 1.4; (s.plastic as any).material.emissiveIntensity = 0.34 * this.giLevel + s.hit * 1.6; }
    for (const [, q] of P.gates) { q.hit *= Math.exp(-dt * 6); q.o.rotation.x = q.dir * q.hit * 0.9 * Math.cos(t * 30); }
    // lamps
    this.show.t += dt; const sk = this.show.kind, st = this.show.t, on = st < 1.6; let gi = 1; if (sk === 'dim' && st < 1.8) gi = 0.35 + 0.65 * Math.min(1, st / 1.8); else if (on && (sk === 'strobe' || sk === 'flash')) gi = Math.sin(st * 44) > 0 ? 1.35 : 0.35; if (g?.tilted) gi = 0.08; if (g?.multiball) gi *= 0.78 + 0.22 * Math.sin(t * 6); this.giLevel += (gi - this.giLevel) * Math.min(1, dt * 22);
    this.gi.forEach((l) => { if (l !== this.hot) l.intensity = 8 * this.giLevel; }); this.M.bulb.color.set(color(T.def, T.def.theme.gi, '#ffd9a0')).multiplyScalar(3.4 * this.giLevel + 0.1); for (const m of P.lit) if (!(m as any).sl) m.emissiveIntensity = 0.34 * this.giLevel; if (this.backglass) this.backglass.color.setScalar(0.55 + 0.6 * this.giLevel);
    for (const [id, i] of P.inserts) { const s = g ? (id === 'shootAgain' && g.phase === 'live' && !g.lights.get(id) ? (g.extraBalls > 0 ? 1 : g.world.time < g.saveUntil ? 2 : 0) : g.lights.get(id) ?? 0) : 0; let want = s === 1 ? 1 : s === 2 ? (Math.sin(t * 11) > 0 ? 1.15 : 0.05) : 0; if (this.attract) want = Math.max(want, Math.pow(Math.max(0, Math.sin(t * 2.2 - i.y * 0.012 + Math.abs(i.x - T.W / 2) * 0.006)), 6)); if (on) { const q = sk === 'sweep' ? Math.exp(-Math.pow((i.y - T.H * (1 - st / 0.9)) / 90, 2)) : sk === 'chase' ? (Math.sin(st * 26 + i.y * 0.03) > 0.4 ? 1 : 0) : sk === 'spiral' ? (Math.sin(st * 14 + Math.atan2(i.y - T.H / 2, i.x - T.W / 2) * 2 + Math.hypot(i.x - T.W / 2, i.y - T.H / 2) * 0.02) > 0 ? 1.2 : 0) : sk === 'strobe' || sk === 'flash' ? (Math.sin(st * 44) > 0 ? 1.2 : 0) : 0; want = Math.max(want, q); } i.flash *= Math.exp(-dt * 3.2); want += i.flash * 1.6; i.level += (want - i.level) * Math.min(1, dt * (want > i.level ? 40 : 13)); i.mat.emissiveIntensity = i.level * 2.6; i.glow.opacity = Math.min(0.85, i.level * 0.42); }
    this.flash.forEach((l) => { l.n *= Math.exp(-dt * 7); }); this.lamps();
    for (const toy of P.toys) toy.update(t, dt, g);
    this.particles.update(dt);
    // balls
    const list = w ? w.balls.filter((b) => b.mode !== 3 && b.z > -38) : []; while (this.balls.length < list.length) this.balls.push(this.makeBall());
    const d3 = new THREE.Vector3(), dq = new THREE.Quaternion(), ax = new THREE.Vector3();
    this.balls.forEach((m, i) => { const b = list[i], vis = !!b; m.mesh.visible = vis; m.streak.visible = false; m.shadow.visible = vis && b.z < 60; if (!vis) return; const ld = b.mode === 0 || b.mode === 1 ? lead : 0; m.mesh.position.set(b.x + b.vx * ld, b.z + R - (b.mode === 0 && b.hole >= 0 ? Math.min(6, b.fall) : 0), b.y + b.vy * ld); ax.set(-b.wx, -b.wz, -b.wy); const an = ax.length() * dt; if (an > 1e-6) { dq.setFromAxisAngle(ax.normalize(), an); m.q.premultiply(dq); } const u = m.mat.uniforms; u.rot.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(m.q.clone().invert())); m.shadow.position.set(b.x + b.vx * ld, b.mode === 1 ? b.z + 0.6 : 0.5, b.y + b.vy * ld); (m.shadow.material as THREE.MeshBasicMaterial).opacity = b.mode === 2 ? 0 : 0.75 * Math.max(0, 1 - (b.mode === 1 ? 0 : b.z) / 60);
      const sp = Math.hypot(b.vx, b.vy); if (sp > 900 && b.mode < 2) { m.streak.visible = true; const L = Math.min(150, sp * 0.034), a = Math.atan2(b.vy, b.vx); m.streak.scale.set(L, R * 1.7, 1); m.streak.rotation.set(-Math.PI / 2, 0, -a); m.streak.position.set(b.x - (Math.cos(a) * L) / 2, b.z + R * 0.9, b.y - (Math.sin(a) * L) / 2); (m.streak.material as THREE.MeshBasicMaterial).opacity = Math.min(0.3, (sp - 900) / 7000); } });
    // cabinet shake and nudge
    this.shake *= Math.exp(-dt * 7); const sh = this.shakeOn ? this.shake * 0.016 : 0; this.shakeG.position.set((w?.tableX ?? 0) * S * 1.6 + Math.sin(t * 91) * sh, Math.sin(t * 77) * sh * 0.5, (w?.tableY ?? 0) * S * 1.6 + Math.cos(t * 83) * sh);
    this.director.update(dt, list, g, T); this.dmd.update(dt, g, this.attract, this.high); this.grade.uniforms.t.value = t % 10; this.time.value = t; this.grade.uniforms.fade.value = this.director.fade;
    this.asideNow += (this.aside - this.asideNow) * Math.min(1, dt * 7); if (Math.abs(this.asideNow) > 0.001) this.cam.setViewOffset(this.w, this.h, -this.w * this.asideNow, 0, this.w, this.h); else if (this.cam.view?.enabled) this.cam.clearViewOffset();
    if (!draw) return; this.scene.updateMatrixWorld(); this.r.shadowMap.needsUpdate = true; this.mirror();
    // each ball sees the table from where it is. A fixed number of cube faces is refreshed per frame, whatever the number of balls
    const total = list.length * 6, faces = Math.min(total, this.slowness > 60 ? 2 : this.quality === 'high' ? 6 : this.quality === 'medium' ? 3 : 1); const hide = this.balls.map((b) => b.mesh.visible);
    for (const [, i] of P.inserts) i.gm.visible = i.glow.opacity > 0.015;
    for (let k = 0; k < faces; k++) {
      this.face = (this.face + 1) % total; const bi = Math.floor(this.face / 6), f = this.face % 6, m = this.balls[bi]; if (f === 0 || !m.seen) { m.mesh.getWorldPosition(d3); m.cam.position.copy(d3); m.cam.updateMatrixWorld(true); if (!m.seen) { m.cam.coordinateSystem = this.r.coordinateSystem; m.cam.updateCoordinateSystem(); m.cam.updateMatrixWorld(true); } m.seen = true; }
      m.mesh.visible = m.shadow.visible = m.streak.visible = false; const old = this.r.getRenderTarget(); m.cube.texture.generateMipmaps = f === 5; this.r.setRenderTarget(m.cube, f); this.r.render(this.scene, m.cam.children[f] as THREE.PerspectiveCamera); this.r.setRenderTarget(old); m.mesh.visible = hide[bi]; m.shadow.visible = list[bi].z < 60;
    }
    list.forEach((b, i) => { const m = this.balls[i]; m.mesh.getWorldPosition(m.mat.uniforms.c.value); m.streak.visible = Math.hypot(b.vx, b.vy) > 900 && b.mode < 2; });
    this.pass.scene = this.scene; this.pass.camera = this.cam; this.composer.render(dt);
  }
  shakeOn = true;
  /** Rises while frames come late; the reflections in the ball are then refreshed less often. */
  private slowness = 0;
  /** Share of the window width to move the picture to the right, for a panel on the left. */
  aside = 0; private asideNow = 0;

  /** The clear coat over the artwork mirrors whatever stands on it. */
  private mirror() {
    if (!this.playfield || this.quality === 'low') return; const c = this.cam, m = this.reflCam; const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), up = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion), dir = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), tgt = p.clone().add(dir); p.y *= -1; tgt.y *= -1; up.y *= -1; m.position.copy(p); m.up.copy(up); m.lookAt(tgt); m.near = c.near; m.far = c.far; m.updateMatrixWorld(); m.projectionMatrix.copy(c.projectionMatrix);
    this.reflMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.004).applyMatrix4(m.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), q = new THREE.Vector4(), e = m.projectionMatrix.elements; q.x = (Math.sign(cp.x) + e[8]) / e[0]; q.y = (Math.sign(cp.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    this.playfield.visible = false; this.room.visible = false; const old = this.r.getRenderTarget(); this.r.setRenderTarget(this.refl); this.r.setClearColor(0x000000, 1); this.r.clear(); this.r.render(this.scene, m); this.r.setRenderTarget(old); this.playfield.visible = true; this.room.visible = true;
  }
}
let _st: THREE.Texture | null = null, _sh: THREE.Texture | null = null;
function streakTex() { if (_st) return _st; const [c, x] = mkCanvas(128, 32); const d = x.createImageData(128, 32); for (let j = 0; j < 32; j++) for (let i = 0; i < 128; i++) { const o = (j * 128 + i) * 4, v = Math.pow(i / 127, 1.6) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(j - 15.5) / 15.5, 2)), 1.4); d.data[o] = d.data[o + 1] = d.data[o + 2] = 255; d.data[o + 3] = v * 255; } x.putImageData(d, 0, 0); _st = texture(c); return _st; }
function shadowTex() { if (_sh) return _sh; const [c, x] = mkCanvas(128, 128); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(0.3, 'rgba(0,0,0,.7)'); g.addColorStop(0.65, 'rgba(0,0,0,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); _sh = texture(c); return _sh; }
export { circlePts, lathe, glowTex };
