// The whole picture: a row of machines in a dark arcade, one of them being played.
import * as THREE from 'three';
import { Cabinet } from './stage/cabinet';
import { Room } from './stage/room';
import { PostPipeline } from './stage/post';
import { TableView, type ViewAssets } from './tableview';
import { ScoreDisplay } from './display';
import { canvas, drawText, fontCss, loadFont, loadSvg } from './art';
import type { Fx, Game, Program } from '../sim/game';
import type { ArtText, PropSpec } from '../sim/spec';
import { BallState } from '../sim/world';

export const SPACING = 10.5;

export class Machine {
  group: THREE.Group; game: Game | null = null; disp: ScoreDisplay; dispTex: THREE.CanvasTexture;
  constructor(readonly P: Program, readonly view: TableView, readonly cab: Cabinet, disp: ScoreDisplay, tex: THREE.CanvasTexture) { this.group = cab.group; this.disp = disp; this.dispTex = tex; }
  onFx(f: Fx) {
    this.view.onFx(f); this.disp.onFx(f); const c = this.P.L.spec.theme.colors;
    if (f.k === 'flash') this.cab.flash(c.accent, 1); if (f.k === 'multiball' && f.on) this.cab.flash(c.secondary, 1.6); if (f.k === 'flip') this.cab.setButtons(this.game!.inLeft, this.game!.inRight);
  }
  toWorld(x: number, y: number, z: number, out = new THREE.Vector3()) { return out.set(x, z, y).applyMatrix4(this.cab.pf.matrixWorld); }
  dispose() { this.view.dispose(); this.cab.dispose(); this.dispTex.dispose(); this.group.removeFromParent(); }
}

const BALL_VS = `varying vec3 vN; varying vec3 vO; varying vec3 vW; void main(){ vO = normal; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const BALL_FS = `uniform samplerCube cube; uniform sampler2D scr; varying vec3 vN; varying vec3 vO; varying vec3 vW;
void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW); vec3 o=normalize(vO);
  vec2 uv=vec2(atan(o.z,o.x)*.15915+.5, acos(clamp(o.y,-1.,1.))*.3183); float s=texture2D(scr,uv).r;
  N=normalize(N+(s-.08)*.02*vec3(sin(uv.x*90.),cos(uv.y*70.),sin(uv.y*80.)));
  vec3 R=reflect(-V,N); float f=pow(1.-max(dot(N,V),0.),5.);
  vec3 c=min(textureLod(cube,R,s*2.2).rgb,vec3(14.)); c=c*mix(vec3(1.08,1.10,1.14),vec3(1.2),f)+vec3(.012,.013,.015); c*=mix(.5,1.,smoothstep(-1.,-.15,N.y)); c+=vec3(1.,.93,.84)*(pow(max(dot(R,normalize(vec3(.09,.96,.25))),0.),260.)*5.);
  gl_FragColor=vec4(c,1.); }`;

export class SceneView {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.12, 160);
  room!: Room; post: PostPipeline; machines: Machine[] = []; focus = 0; quality: 0 | 1 | 2 = 2;
  private refl: THREE.WebGLRenderTarget; private reflCam = new THREE.PerspectiveCamera();
  private cubes: { rt: THREE.WebGLCubeRenderTarget; cam: THREE.CubeCamera; mat: THREE.ShaderMaterial; n: number; face: number }[] = [];
  private cubeTurn = 0; private w = 1; private h = 1; private time = 0; software = false;
  private pool: { l: THREE.PointLight; t: number; peak: number; decay: number }[] = [];
  private frameN = 0;
  frameMs = 16; autoQuality = true; private slow = 0;

  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(1); r.info.autoReset = true;
    const gl = r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); const name = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; this.software = /swiftshader|llvmpipe|software/i.test(name);
    this.post = new PostPipeline(r);
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#fff', 0, 4.2, 1.6); l.position.set(0, 10, 0); this.scene.add(l); this.pool.push({ l, t: 0, peak: 0, decay: 6 }); }
    this.refl = new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  }

  setRoom(n: number) { if (this.room) { this.scene.remove(this.room.group); this.room.dispose(); } this.room = new Room(this.renderer, { machines: n, spacing: SPACING }); this.scene.add(this.room.group); this.room.setQuality(this.quality); }

  async build(P: Program, slot: number, total: number): Promise<Machine> {
    const spec = P.L.spec, t = spec.theme, a = t.art ?? {};
    const fonts = [t.font?.title, t.font?.label, 'Barlow Condensed', 'Jersey 10', ...[...(a.text ?? []), ...(a.backglassText ?? []), ...(a.cabinetText ?? [])].map((q) => q.font)];
    const plates = new Map<string, HTMLImageElement>(); const want = new Set<string>(); for (const e of spec.elements) if (e.type === 'prop') for (const p of (e as PropSpec).parts) if (p.svg) want.add(p.svg);
    const px = this.quality === 2 ? (slot === this.focus ? 4 : 3) : 2;
    const [pf, pl, bg, side] = await Promise.all([loadSvg(a.playfield, P.L.W * px, P.L.H * px), loadSvg(a.plastics, P.L.W * 2, P.L.H * 2), loadSvg(a.backglass, 1400, 1120), loadSvg(a.cabinet, 1300, 420),
      ...[...want].map(async (s) => { const im = await loadSvg(s, 512, 512); if (im) plates.set(s, im); }), ...fonts.map((f) => loadFont(f))] as [Promise<HTMLImageElement | null>, Promise<HTMLImageElement | null>, Promise<HTMLImageElement | null>, Promise<HTMLImageElement | null>]);
    const assets: ViewAssets = { playfield: pf, plastics: pl, plates };
    const disp = new ScoreDisplay(spec), tex = new THREE.CanvasTexture(disp.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    const over = (im: HTMLImageElement | null, list: ArtText[] | undefined, w: number, h: number, k: number): CanvasImageSource | null => { if (!im || !list?.length) return im; const [cv, g] = canvas(w * k, h * k); g.drawImage(im, 0, 0, w * k, h * k); g.scale(k, k); for (const q of list) drawText(g, q, t.font?.title); return cv; };
    const c = t.colors, cab = new Cabinet({ W: P.L.W, H: P.L.H, slope: P.L.slope, name: spec.name, titleFont: fontCss(t.font?.title, 10).replace(/^\S+ \S+ /, ''), backglass: over(bg, a.backglassText, 700, 560, 2), sideArt: over(side, a.cabinetText, 1300, 420, 1), display: tex, envMap: this.room.envMap,
      colors: { base: c.base, primary: c.primary, secondary: c.secondary, accent: c.accent, cabinet: c.cabinet ?? c.base, metal: c.metal ?? 'chrome', gi: c.gi ?? '#ffd9a0' } });
    const view = new TableView(P, assets, this.room.envMap, px); cab.pf.add(view.group);
    const m = new Machine(P, view, cab, disp, tex);
    view.onLight = (x, y, z, color, peak, decay) => { let p = this.pool[0]; for (const q of this.pool) if (q.l.intensity < p.l.intensity) p = q; m.toWorld(x, y, z, p.l.position); p.l.color.set(color); p.peak = peak; p.t = 1; p.decay = decay; };
    cab.group.position.x = (slot - (total - 1) / 2) * SPACING; this.scene.add(cab.group); cab.group.updateMatrixWorld(true);
    this.room.setMachineGlow(slot, t.room?.color ?? c.primary, 1);
    this.machines[slot] = m; this.chrome(m);
    return m;
  }

  private chrome(m: Machine) {
    const size = this.quality === 2 ? 256 : 128, n = this.quality === 0 ? 0 : 3;
    while (this.cubes.length < n) {
      const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.142, 80, rt);
      this.cubes.push({ n: 0, face: 0, rt, cam, mat: new THREE.ShaderMaterial({ vertexShader: BALL_VS, fragmentShader: BALL_FS, uniforms: { cube: { value: rt.texture }, scr: { value: null } } }) }); this.scene.add(cam);
    }
    void m;
  }

  setQuality(q: 0 | 1 | 2) { this.quality = q; this.post.setQuality(q); this.room?.setQuality(q); this.resize(this.w, this.h); for (const m of this.machines) if (m) m.view.reflectUniforms.uReflectK.value = 0; }
  resize(w: number, h: number) {
    this.w = w; this.h = h; const dpr = Math.min(this.quality === 2 ? 2 : 1, window.devicePixelRatio || 1), k = this.quality === 0 ? (this.software ? 0.4 : 0.6) : 1, pr = Math.min(dpr * k, Math.sqrt((3840 * 2160) / (w * h)));
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.post.setSize(w, h, pr); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.refl.setSize(Math.max(2, Math.round((w * pr) / 2)), Math.max(2, Math.round((h * pr) / 2)));
  }

  get machine(): Machine | undefined { return this.machines[this.focus]; }

  render(dt: number, alpha = 0) {
    this.time += dt; this.frameN++; const { scene, camera, room } = this;
    const m = this.machine;
    this.machines.forEach((q, i) => {
      if (!q) return; const near = Math.abs(q.group.position.x - camera.position.x) < 15 || i === this.focus; q.group.visible = near || true;
      const on = i === this.focus || !!q.game; q.view.update(q.game, dt, i === this.focus ? alpha : 0, on || (this.frameN + i) % 3 === 0 ? (on ? dt : dt * 3) : 0); q.disp.update(dt, q.game, i === this.focus ? 30 : 8); if (q.disp.dirty) { q.dispTex.needsUpdate = true; q.disp.dirty = false; }
      q.cab.setGI(0.35 + 0.65 * q.view.gi); q.cab.update(dt, this.time); if (q.game) q.cab.setPlunger(q.game.pull);
      q.view.reflectUniforms.uReflectK.value = 0;
    });
    for (const p of this.pool) { p.t = Math.max(0, p.t - dt * p.decay); p.l.intensity = p.peak * p.t * p.t; }
    room.update(dt, this.time, camera);
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    if (m && this.quality > 0) { this.ballCubes(m); if (this.quality === 2) this.reflect(m); }
    this.post.render(scene, camera, dt);
  }

  private ballCubes(m: Machine) {
    const live = m.view.balls.map((b, i) => ({ b, i })).filter((q) => q.b.visible); if (!live.length) return;
    // one ball per frame gets fresh reflections; the rest keep theirs
    live.forEach((q, k) => { const c = this.cubes[k % this.cubes.length]; c.mat.uniforms.scr.value = m.view.ballMat[0].roughnessMap; q.b.material = k < this.cubes.length ? c.mat : c.mat; });
    const k = this.cubeTurn++ % Math.min(live.length, this.cubes.length), q = live[k], c = this.cubes[k];
    q.b.getWorldPosition(c.cam.position); const vis = live.map((v) => v.b.visible); q.b.visible = false;
    const bg = this.scene.background, inten = this.scene.backgroundIntensity; this.scene.background = this.room.envMap; this.scene.backgroundIntensity = 1; const auto = this.renderer.shadowMap.autoUpdate; this.renderer.shadowMap.autoUpdate = false;
    m.cab.setGlassVisible(false); this.cubeFaces(c.cam, c.rt, c.n++ === 0 ? 6 : 2); m.cab.setGlassVisible(this.glass);
    this.renderer.shadowMap.autoUpdate = auto; this.scene.background = bg; this.scene.backgroundIntensity = inten; live.forEach((v, i) => { v.b.visible = vis[i]; });
  }
  /** Ball reflections, a few cube faces per frame: the rest are at most two frames old. */
  private cubeFaces(cam: THREE.CubeCamera, rt: THREE.WebGLCubeRenderTarget, n: number) {
    const r = this.renderer, c = this.cubes.find((q) => q.cam === cam)!, old = r.getRenderTarget(); cam.updateMatrixWorld(); if (cam.coordinateSystem !== r.coordinateSystem) { cam.coordinateSystem = r.coordinateSystem; cam.updateCoordinateSystem(); cam.updateMatrixWorld(true); }
    const mip = rt.texture.generateMipmaps; rt.texture.generateMipmaps = false;
    for (let i = 0; i < n; i++) { if (i === n - 1) rt.texture.generateMipmaps = mip; r.setRenderTarget(rt, c.face); r.render(this.scene, cam.children[c.face] as THREE.Camera); c.face = (c.face + 1) % 6; }
    rt.texture.generateMipmaps = mip; r.setRenderTarget(old);
  }
  /** Average frame time (ms) above which quality drops. */
  patience = 25;
  glass = true;
  setGlass(v: boolean) { this.glass = v; for (const m of this.machines) m?.cab.setGlassVisible(v); }

  /** Mirror image of everything above the playfield, for the clear coat. */
  private reflect(m: Machine) {
    const pf = m.cab.pf, n = tv1.set(0, 1, 0).transformDirection(pf.matrixWorld), o = tv2.setFromMatrixPosition(pf.matrixWorld), cam = this.camera, v = this.reflCam;
    if (tv3.copy(cam.position).sub(o).dot(n) <= 0.02) return;
    const d = tv3.copy(cam.position).sub(o).dot(n); v.position.copy(cam.position).addScaledVector(n, -2 * d);
    const fwd = tv4.set(0, 0, -1).applyQuaternion(cam.quaternion), up = tv5.set(0, 1, 0).applyQuaternion(cam.quaternion);
    fwd.addScaledVector(n, -2 * fwd.dot(n)); up.addScaledVector(n, -2 * up.dot(n)); v.up.copy(up); v.lookAt(tv6.copy(v.position).add(fwd));
    v.projectionMatrix.copy(cam.projectionMatrix); v.updateMatrixWorld(); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    const u = m.view.reflectUniforms; u.uReflectM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // oblique near plane so nothing below the playfield shows
    plane.setFromNormalAndCoplanarPoint(n, tv6.copy(o).addScaledVector(n, 0.004)).applyMatrix4(v.matrixWorldInverse); const c4 = clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), p = v.projectionMatrix.elements;
    qv.set((Math.sign(c4.x) + p[8]) / p[0], (Math.sign(c4.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); c4.multiplyScalar(2 / c4.dot(qv)); p[2] = c4.x; p[6] = c4.y; p[10] = c4.z + 1; p[14] = c4.w;
    const hid: THREE.Object3D[] = [m.view.playfield, this.room.group]; for (const q of this.machines) if (q && q !== m) hid.push(q.group); const was = hid.map((h) => h.visible); hid.forEach((h) => { h.visible = false; }); m.cab.setGlassVisible(false);
    // the key light lives in the room group, so keep lights while hiding its meshes
    this.room.group.visible = true; const off: THREE.Object3D[] = []; this.room.group.traverse((q) => { if ((q as THREE.Mesh).isMesh || (q as THREE.Points).isPoints) { if (q.visible) { q.visible = false; off.push(q); } } });
    const auto = this.renderer.shadowMap.autoUpdate; this.renderer.shadowMap.autoUpdate = false; const old = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.refl); this.renderer.clear(); this.renderer.render(this.scene, v); this.renderer.setRenderTarget(old); this.renderer.shadowMap.autoUpdate = auto;
    off.forEach((q) => { q.visible = true; }); hid.forEach((h, i) => { h.visible = was[i]; }); m.cab.setGlassVisible(this.glass);
    u.uReflect.value = this.refl.texture; u.uReflectK.value = 1;
  }

  /** Drop quality when the machine can't keep up. */
  watch(ms: number) {
    this.frameMs += (ms - this.frameMs) * 0.05; if (!this.autoQuality || this.quality === 0) return;
    this.slow = this.frameMs > this.patience * (this.quality === 2 ? 1 : 1.6) ? this.slow + 1 : 0; if (this.slow > 90) { this.slow = 0; this.setQuality((this.quality - 1) as 0 | 1); this.frameMs = 16; }
  }
  held(m: Machine) { return m.game?.world.balls.some((b) => b.state === BallState.Held); }
}
const tv1 = new THREE.Vector3(), tv2 = new THREE.Vector3(), tv3 = new THREE.Vector3(), tv4 = new THREE.Vector3(), tv5 = new THREE.Vector3(), tv6 = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), qv = new THREE.Vector4();
