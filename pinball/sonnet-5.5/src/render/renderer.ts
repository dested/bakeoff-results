// The 3D view of a Game. It only reads simulation state; it never changes it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  BloomEffect,
  ChromaticAberrationEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import type { Fx, Game } from '../engine/game.ts';
import type { Compiled } from '../engine/table.ts';
import type { LampDef } from '../engine/types.ts';
import { paintPlayfield, rgba, FONTS } from './art.ts';
import { CameraRig } from './camera.ts';
import { Dmd } from './dmd.ts';
import { chrome, glowDecal, mesh, neon, shadowTexture, glowTexture, ribbon } from './kit.ts';
import { buildBumpers, buildFlippers, buildLamps, buildRamps, buildSlings, buildSwitches, buildTargets, buildWalls, type Ctx, type Part } from './parts.ts';
import { buildToys } from './toys.ts';

const MAX_BALLS = 6;
const MAX_SPARKS = 1600;
const TRAIL = 22;

export interface Quality {
  reflections: boolean;
  ballReflections: boolean;
  bloom: number;
  pixelRatio: number;
}

export class TableRenderer {
  rig: CameraRig;
  dmd = new Dmd();
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private composer: EffectComposer;
  private bloom: BloomEffect;
  private chroma: ChromaticAberrationEffect;
  private t: Compiled;
  private parts: Part[] = [];
  private flash = new Map<string, number>();
  private balls: THREE.Mesh[] = [];
  private shadows: THREE.Mesh[] = [];
  private ballGlow: THREE.Mesh[] = [];
  private trails: { line: THREE.Mesh; pts: THREE.Vector3[]; id: number; age: number }[] = [];
  private cube: THREE.CubeCamera;
  private cubeTarget: THREE.WebGLCubeRenderTarget;
  private mirror: Reflector | null = null;
  private dmdTex: THREE.CanvasTexture;
  private sparks!: THREE.Points;
  private sparkVel = new Float32Array(MAX_SPARKS * 3);
  private sparkLife = new Float32Array(MAX_SPARKS);
  private sparkMax = new Float32Array(MAX_SPARKS);
  private sparkBase = new Float32Array(MAX_SPARKS * 3);
  private sparkHead = 0;
  private popups: { s: THREE.Sprite; age: number }[] = [];
  private popupTex = new Map<string, THREE.CanvasTexture>();
  private shows: { name: string; age: number }[] = [];
  private lights: { light: THREE.PointLight; heat: number }[] = [];
  private hemi: THREE.HemisphereLight;
  private rod: THREE.Group;
  private uniforms = { time: { value: 0 }, flash: { value: 0 } };
  private marine!: THREE.Points;
  private time = 0;
  private frameNo = 0;
  private quality: Quality;
  private width = 1;
  private height = 1;
  /** plunger pull, 0..1, set by the UI */
  pull = 0;
  attract = false;

  constructor(canvas: HTMLCanvasElement, t: Compiled, quality: Quality) {
    this.t = t;
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.setPixelRatio(quality.pixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.rig = new CameraRig(t);

    const th = t.def.theme;
    const scene = this.scene;
    scene.background = new THREE.Color(th.bg).multiplyScalar(0.35);
    scene.environment = this.makeEnvironment();
    scene.environmentIntensity = 0.85;

    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x140a22, 0.75);
    scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xfff2e6, 1.35);
    sun.position.set(-320, 900, 260);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera;
    sc.left = -360;
    sc.right = 360;
    sc.top = 640;
    sc.bottom = -640;
    sc.near = 300;
    sc.far = 1700;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.8;
    sun.shadow.radius = 3;
    scene.add(sun);
    const fill = (color: string, x: number, y: number, z: number, i: number) => {
      const l = new THREE.PointLight(color, i, 900, 0);
      l.position.set(x, y, z);
      scene.add(l);
      return l;
    };
    fill(th.primary, -300, 180, -300, 0.75);
    fill(th.secondary, 300, 180, 200, 0.6);
    for (let i = 0; i < 3; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 320, 0);
      light.position.set(0, 70, 0);
      scene.add(light);
      this.lights.push({ light, heat: 0 });
    }

    const p = (x: number, y: number, h = 0) => new THREE.Vector3(x - t.w / 2, h, y - t.h / 2);
    this.buildPlayfield();
    const stat = new THREE.Group();
    scene.add(stat);
    const ctx: Ctx = { t, scene, p, flash: this.flash };
    const sctx: Ctx = { ...ctx, scene: stat };
    buildWalls(sctx);
    this.buildCabinet(stat);
    this.parts.push(...buildRamps({ ...ctx, scene: stat }));
    this.merge(stat);
    const capped = new Set((t.def.toys ?? []).filter((d) => d.kind === 'jellyfish' && d.linkedTo).map((d) => d.linkedTo!));
    this.parts.push(
      ...buildBumpers(ctx, capped),
      ...buildFlippers(ctx),
      ...buildSlings(ctx),
      ...buildTargets(ctx),
      ...buildSwitches(ctx),
      ...buildLamps(ctx, (l, time) => this.showLevel(l, time)),
      ...buildToys(ctx),
    );

    // plunger rod
    this.rod = new THREE.Group();
    const [px, py] = t.def.plunger.at;
    this.rod.position.copy(p(px, py + 14, 13.5));
    this.rod.add(mesh(new THREE.CylinderGeometry(9, 9, 6, 24).rotateX(Math.PI / 2).translate(0, 0, 3), chrome(0.15)));
    this.rod.add(mesh(new THREE.CylinderGeometry(4, 4, 90, 16).rotateX(Math.PI / 2).translate(0, 0, 50), chrome(0.25)));
    this.rod.add(mesh(new THREE.SphereGeometry(13, 24, 16).translate(0, 0, 100), neon(th.secondary, 0.9)));
    scene.add(this.rod);

    // balls, their shadows and light trails
    this.cubeTarget = new THREE.WebGLCubeRenderTarget(192, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cube = new THREE.CubeCamera(4, 3000, this.cubeTarget);
    const ballGeo = new THREE.SphereGeometry(13.5, 48, 32);
    const studio = this.makeEnvironment(true);
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xdfe6f0, metalness: 1, roughness: 0.06, envMap: studio, envMapIntensity: 1.0 });
    if (quality.ballReflections) {
      // the table's own lights and ramps, mirrored on top of the studio reflection
      const local = this.cubeTarget.texture;
      ballMat.onBeforeCompile = (sh) => {
        sh.uniforms.uLocal = { value: local };
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform samplerCube uLocal;')
          .replace(
            '#include <opaque_fragment>',
            `{
              vec3 wn = inverseTransformDirection(normal, viewMatrix);
              vec3 wv = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
              outgoingLight = outgoingLight * 0.82 + textureCube(uLocal, reflect(-wv, wn)).rgb * 0.85;
            }
            #include <opaque_fragment>`,
          );
      };
    }
    for (let i = 0; i < MAX_BALLS; i++) {
      const b = mesh(ballGeo, ballMat);
      b.visible = false;
      scene.add(b);
      this.balls.push(b);
      const s = new THREE.Mesh(
        new THREE.PlaneGeometry(46, 46).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.8 }),
      );
      s.visible = false;
      s.renderOrder = 1;
      scene.add(s);
      this.shadows.push(s);
      const glow = glowDecal(th.primary, 120, 0.8);
      scene.add(glow);
      this.ballGlow.push(glow);
      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3));
      tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3));
      const idx: number[] = [];
      for (let k = 0; k + 1 < TRAIL; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 2, k * 2 + 1, k * 2 + 3);
      tg.setIndex(idx);
      const line = new THREE.Mesh(
        tg,
        new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      line.frustumCulled = false;
      line.visible = false;
      scene.add(line);
      this.trails.push({ line, pts: [], id: -1, age: 0 });
    }

    this.dmdTex = new THREE.CanvasTexture(this.dmd.canvas);
    this.dmdTex.colorSpace = THREE.SRGBColorSpace;
    this.buildBackbox(scene);
    this.buildSparks();
    this.buildSurroundings();

    this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    this.composer.addPass(new RenderPass(scene, this.rig.camera));
    this.bloom = new BloomEffect({ mipmapBlur: true, intensity: quality.bloom, luminanceThreshold: 0.82, luminanceSmoothing: 0.2, radius: 0.72 });
    this.chroma = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0004, 0.0002), radialModulation: true, modulationOffset: 0.25 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    this.composer.addPass(new EffectPass(this.rig.camera, this.bloom, new VignetteEffect({ darkness: 0.55, offset: 0.22 }), tone));
    this.composer.addPass(new EffectPass(this.rig.camera, this.chroma));
  }

  // ---- construction ----

  /** `bright` is what the steel balls reflect: a lit room, so they read as chrome on a dark table */
  private makeEnvironment(bright = false): THREE.Texture {
    const env = new THREE.Scene();
    const th = this.t.def.theme;
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(100, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          a: { value: bright ? new THREE.Color(0x10131f) : new THREE.Color(th.bg).multiplyScalar(0.6) },
          b: { value: bright ? new THREE.Color(0x6e86a6) : new THREE.Color(th.bg2) },
          c: { value: new THREE.Color(th.primary) },
        },
        vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader:
          'uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 d; void main(){ float h = d.y*0.5+0.5; vec3 col = mix(a, b*2.0, smoothstep(0.2,0.75,h)); col += c * pow(max(0.0, 1.0-abs(d.y-0.12)*4.0), 3.0)*0.45; gl_FragColor = vec4(col,1.0); }',
      }),
    );
    env.add(sky);
    const panel = (color: THREE.ColorRepresentation, k: number, x: number, y: number, z: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), neon(color, k));
      m.material.side = THREE.DoubleSide;
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    panel(0xffffff, 3.2, -40, 60, 20, 40, 18);
    panel(0xfff0dd, 1.8, 30, 70, -30, 30, 30);
    panel(th.primary, 2.4, -80, 12, -30, 14, 60);
    panel(th.secondary, 2.4, 80, 16, 20, 14, 60);
    panel(0xffffff, 1.2, 0, 24, 90, 90, 8);
    panel(th.accent, 1.5, 20, 30, -88, 60, 6);
    if (bright) {
      panel(0xffffff, 4, 0, 88, 0, 70, 70);
      panel(0xffffff, 2.2, -55, 35, 70, 50, 16);
      panel(0xdfe8ff, 1.6, 70, 40, -50, 16, 50);
    }
    const gen = new THREE.PMREMGenerator(this.renderer);
    const tex = gen.fromScene(env, 0.02).texture;
    gen.dispose();
    return tex;
  }

  private buildPlayfield() {
    const t = this.t;
    const art = paintPlayfield(t, 4);
    const tex = new THREE.CanvasTexture(art);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.42,
      metalness: 0.05,
      clearcoat: 0.6,
      clearcoatRoughness: 0.14,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.2,
      envMapIntensity: 0.35,
    });
    const water = t.def.theme.motif === 'abyss';
    const uni = this.uniforms;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uni.time;
      sh.uniforms.uFlash = uni.flash;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor = (modelMatrix * vec4(position,1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFloor; uniform float uTime; uniform float uFlash;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance *= 1.0 + uFlash * 1.6;
          ${
            water
              ? `{
            vec2 q = vFloor * 0.017;
            vec2 i = q;
            float c = 1.0;
            for (int n = 0; n < 4; n++) {
              float tt = uTime * 0.35 * (1.0 - (3.0 / float(n + 1)));
              i = q + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
              c += 1.0 / length(vec2(q.x / (sin(i.x + tt) / 0.005), q.y / (cos(i.y + tt) / 0.005)));
            }
            c = 1.17 - pow(c / 4.0, 1.4);
            float caustic = pow(abs(c), 8.0);
            totalEmissiveRadiance += vec3(0.25, 0.75, 1.0) * clamp(caustic, 0.0, 1.0) * 0.075 * smoothstep(400.0, -500.0, vFloor.y * 0.6 - 200.0);
          }`
              : ''
          }`,
        );
    };
    const floor = mesh(new THREE.PlaneGeometry(t.w, t.h).rotateX(-Math.PI / 2), mat, false, true);
    this.scene.add(floor);

    if (this.quality.reflections) {
      const mirror = new Reflector(new THREE.PlaneGeometry(t.w - 4, t.h - 4), {
        textureWidth: 960,
        textureHeight: 1080,
        multisample: 0,
        shader: {
          name: 'gloss',
          uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
          vertexShader:
            'uniform mat4 textureMatrix; varying vec4 vUv; void main(){ vUv = textureMatrix * vec4(position,1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vUv;
            void main(){
              vec2 uv = vUv.xy / vUv.w;
              vec3 s = vec3(0.0);
              for (int i = -2; i <= 2; i++) for (int j = -1; j <= 1; j++)
                s += texture2D(tDiffuse, uv + vec2(float(j) * 0.0012, float(i) * 0.0018)).rgb;
              gl_FragColor = vec4(min(s / 15.0, vec3(2.5)) * 0.13, 1.0);
            }`,
        },
      });
      mirror.rotation.x = -Math.PI / 2;
      mirror.position.y = 0.25;
      const m = mirror.material as THREE.ShaderMaterial;
      m.transparent = true;
      m.blending = THREE.AdditiveBlending;
      m.depthWrite = false;
      mirror.renderOrder = 0;
      this.scene.add(mirror);
      this.mirror = mirror;
    }
  }

  /** fold static meshes that share a material into one draw call */
  private merge(root: THREE.Group) {
    root.updateMatrixWorld(true);
    const buckets = new Map<string, { mat: THREE.Material; cast: boolean; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();
    const keyOf = (m: THREE.Material) => {
      const s = m as THREE.MeshPhysicalMaterial & THREE.MeshBasicMaterial;
      return [m.type, s.color?.getHexString(), s.color?.r.toFixed(2), s.metalness, s.roughness, s.opacity, s.emissive?.getHexString(), s.emissiveIntensity, s.side].join('|');
    };
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.keep || (m as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material)) return;
      const mat = m.material as THREE.MeshPhysicalMaterial;
      // ramp floors glow when hit: keep those separate
      const unique = mat.transparent && mat.opacity === 0.2;
      const key = (unique ? mat.uuid : keyOf(mat)) + m.castShadow;
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { mat, cast: m.castShadow, geos: [], meshes: [] }));
      let g = m.geometry.clone().applyMatrix4(m.matrixWorld);
      if (g.index) g = g.toNonIndexed();
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      b.geos.push(g);
      b.meshes.push(m);
    });
    for (const b of buckets.values()) {
      const merged = mergeGeometries(b.geos, false);
      if (!merged) continue;
      for (const m of b.meshes) m.parent?.remove(m);
      const out = mesh(merged, b.mat, b.cast, true);
      root.add(out);
    }
  }

  private buildCabinet(root: THREE.Object3D) {
    const t = this.t;
    const th = t.def.theme;
    const W = t.w;
    const H = t.h;
    const wood = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(th.bg2).multiplyScalar(0.55), roughness: 0.35, clearcoat: 1, metalness: 0.2 });
    const trim = chrome(0.18);
    const p = (x: number, y: number, h = 0) => new THREE.Vector3(x - W / 2, h, y - H / 2);
    // inner walls follow the outline
    const outline = t.outline.map((q) => p(q[0], q[1], -2));
    root.add(mesh(ribbon(outline, 3, 36, true), wood, false, true));
    root.add(mesh(ribbon(outline.map((v) => new THREE.Vector3(v.x, 34, v.z)), 3.6, 2.4, true), trim, false, false));
    // outer box
    for (const s of [-1, 1]) {
      const side = mesh(new THREE.BoxGeometry(30, 150, H + 70), wood);
      side.position.set(s * (W / 2 + 19), -34, 5);
      root.add(side);
      const rail = mesh(new THREE.CylinderGeometry(9, 9, H + 74, 20).rotateX(Math.PI / 2), trim);
      rail.position.set(s * (W / 2 + 19), 43, 5);
      root.add(rail);
      for (let k = 0; k < 3; k++) {
        const strip = mesh(new THREE.BoxGeometry(2, 4, H * (0.75 - k * 0.18)), neon(k === 1 ? th.secondary : th.primary, 1.3), false, false);
        strip.position.set(s * (W / 2 + 35), 8 - k * 22, 60 + k * 60);
        root.add(strip);
      }
    }
    const front = mesh(new THREE.BoxGeometry(W + 68, 150, 40), wood);
    front.position.set(0, -52, H / 2 + 40);
    root.add(front);
    const bar = mesh(new THREE.CylinderGeometry(15, 15, W + 76, 32).rotateZ(Math.PI / 2), trim);
    bar.position.set(0, 25, H / 2 + 34);
    root.add(bar);
    // apron below the drain line
    const c = document.createElement('canvas');
    c.width = 1040;
    c.height = 96;
    const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 0, 96);
    gr.addColorStop(0, '#0b1224');
    gr.addColorStop(1, '#05070f');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1040, 96);
    g.strokeStyle = rgba(th.primary, 0.9);
    g.lineWidth = 3;
    g.strokeRect(6, 6, 1028, 84);
    g.font = `38px ${FONTS.display}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = th.text ?? '#fff';
    g.fillText(t.def.name, 520, 36);
    g.font = `600 20px ${FONTS.ui}`;
    g.fillStyle = rgba(th.primary, 0.95);
    g.fillText((t.def.tagline ?? '').toUpperCase(), 520, 72);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const apron = mesh(new THREE.PlaneGeometry(W - 44, 46).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.45, roughness: 0.3, clearcoat: 1 }));
    apron.position.set(-22, 30, H / 2 - 12);
    this.scene.add(apron);
  }

  private buildBackbox(scene: THREE.Scene) {
    const t = this.t;
    const th = t.def.theme;
    const W = t.w + 76;
    const z = -t.h / 2 - 118;
    const c = document.createElement('canvas');
    c.width = 1192;
    c.height = 720;
    const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 0, 720);
    bg.addColorStop(0, th.bg);
    bg.addColorStop(0.6, th.bg2);
    bg.addColorStop(1, '#000');
    g.fillStyle = bg;
    g.fillRect(0, 0, 1192, 720);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      g.fillStyle = rgba(i % 2 ? th.primary : th.secondary, 0.07);
      g.beginPath();
      g.moveTo(596, 300);
      g.arc(596, 300, 900, a, a + 0.11);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(255,255,255,${((i * 37) % 100) / 180})`;
      g.fillRect((i * 613) % 1192, (i * 331) % 560, 2, 2);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `150px ${FONTS.display}`;
    g.shadowColor = th.primary;
    g.shadowBlur = 45;
    g.fillStyle = th.text ?? '#fff';
    g.fillText(t.def.name, 596, 160, 900);
    g.shadowBlur = 0;
    g.strokeStyle = th.secondary;
    g.lineWidth = 3;
    g.strokeText(t.def.name, 596, 160, 900);
    g.font = `600 36px ${FONTS.ui}`;
    g.fillStyle = th.accent;
    g.letterSpacing = '8px';
    g.fillText((t.def.tagline ?? '').toUpperCase(), 596, 268, 1100);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;

    const box = new THREE.Group();
    box.position.set(0, 0, z);
    const frame = mesh(new THREE.BoxGeometry(W + 30, 380, 46), new THREE.MeshPhysicalMaterial({ color: 0x0a0c16, roughness: 0.25, clearcoat: 1, metalness: 0.4 }));
    frame.position.set(0, 150, -26);
    box.add(frame);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(W, 360), new THREE.MeshBasicMaterial({ map: tex }));
    glass.position.set(0, 156, -2);
    box.add(glass);
    const dmd = new THREE.Mesh(new THREE.PlaneGeometry(384, 96), new THREE.MeshBasicMaterial({ map: this.dmdTex }));
    (dmd.material as THREE.MeshBasicMaterial).color.setScalar(1.35);
    dmd.position.set(0, 62, 2);
    box.add(dmd);
    for (const [w, h, x, y] of [
      [W + 36, 7, 0, 342],
      [7, 380, -W / 2 - 16, 152],
      [7, 380, W / 2 + 16, 152],
      [396, 3, 0, 113],
      [396, 3, 0, 11],
    ]) {
      const tube = mesh(new THREE.BoxGeometry(w, h, 6), neon(y > 300 ? th.secondary : th.primary, 1.5), false, false);
      tube.position.set(x, y, 0);
      box.add(tube);
    }
    scene.add(box);
  }

  private buildSparks() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_SPARKS * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX_SPARKS * 3), 3));
    this.sparks = new THREE.Points(
      g,
      new THREE.PointsMaterial({ size: 7, map: glowTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.sparks.frustumCulled = false;
    this.scene.add(this.sparks);
  }

  private burst(x: number, y: number, h: number, color: THREE.ColorRepresentation, n: number, speed: number, k = 2) {
    const c = new THREE.Color(color).multiplyScalar(k);
    const pos = this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      const j = this.sparkHead++ % MAX_SPARKS;
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.8);
      pos.setXYZ(j, x - this.t.w / 2, h, y - this.t.h / 2);
      this.sparkVel.set([Math.cos(a) * v, 80 + Math.random() * speed * 0.9, Math.sin(a) * v], j * 3);
      this.sparkBase.set([c.r, c.g, c.b], j * 3);
      this.sparkLife[j] = this.sparkMax[j] = 0.35 + Math.random() * 0.55;
    }
  }

  private buildSurroundings() {
    const th = this.t.def.theme;
    // drifting motes around the machine
    const n = 1400;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 3200;
      pos[i * 3 + 1] = Math.random() * 900 - 420;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 2600 - 200;
      if (Math.abs(pos[i * 3]) < 330 && pos[i * 3 + 2] > -620 && pos[i * 3 + 2] < 620 && pos[i * 3 + 1] > -100) pos[i * 3 + 1] -= 500;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.marine = new THREE.Points(
      g,
      new THREE.PointsMaterial({ size: 9, map: glowTexture(), color: new THREE.Color(th.primary).multiplyScalar(0.9), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.scene.add(this.marine);
    // a floor of soft coloured light far below
    for (let i = 0; i < 18; i++) {
      const d = glowDecal(i % 3 ? (i % 3 === 1 ? th.primary : th.bg2) : th.secondary, 500 + ((i * 97) % 600), -460 - i);
      d.position.x = ((i * 733) % 2600) - 1300;
      d.position.z = ((i * 467) % 2200) - 1200;
      (d.material as THREE.MeshBasicMaterial).opacity = 0.14;
      this.scene.add(d);
    }
  }

  // ---- per frame ----

  /** compile every shader up front so the first seconds do not stutter */
  async warmUp() {
    try {
      await this.renderer.compileAsync(this.scene, this.rig.camera);
    } catch {
      /* the first frame will do it */
    }
  }

  resize(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h, false);
  }

  handle(f: Fx) {
    this.dmd.handle(f);
    const bump = (key: string, v = 1) => this.flash.set(key, Math.max(this.flash.get(key) ?? 0, v));
    const th = this.t.def.theme;
    if (f.t === 'show') this.shows.push({ name: f.name, age: 0 });
    else if (f.t === 'points') {
      if (f.n >= 2000) this.popup(f.n, f.x, f.y);
    } else if (f.t === 'msg') {
      if (f.big) this.rig.shake = Math.max(this.rig.shake, 0.6);
      if (f.text === 'MULTIBALL') {
        this.rig.cue('wide');
        this.rig.shake = 2;
      }
      if (f.text === 'JACKPOT') {
        this.rig.shake = 1.2;
        this.burst(this.t.w / 2 - 20, this.t.h * 0.4, 60, th.accent, 220, 420);
      }
      if (f.text === 'BALL LOCKED') this.rig.cue('kraken');
    } else if (f.t === 'ev') {
      const e = f.e;
      switch (e.k) {
        case 'bumper': {
          bump(`bumper:${e.i}`);
          const b = this.t.bumpers[e.i];
          this.burst(b.at[0], b.at[1], 36, b.color ?? th.secondary, 26, 230);
          this.light(b.at[0], b.at[1], b.color ?? th.secondary, 1.6);
          this.rig.noteBumper();
          this.rig.shake = Math.max(this.rig.shake, 0.25);
          break;
        }
        case 'sling': {
          bump(`sling:${e.i}`);
          this.burst(e.x, e.y, 16, this.t.slings[e.i].color ?? th.primary, 14, 200);
          this.light(e.x, e.y, this.t.slings[e.i].color ?? th.primary, 1.2);
          break;
        }
        case 'target':
          bump(`target:${e.i}`);
          this.burst(e.x, e.y, 18, this.t.targets[e.i].color ?? th.accent, 18, 170);
          break;
        case 'drop':
          bump(`drop:${e.i}`);
          this.burst(e.x, e.y, 18, this.t.drops[e.i].color ?? th.accent, 22, 180);
          break;
        case 'rollover':
          bump(`rollover:${e.i}`);
          break;
        case 'saucer':
          bump(`saucer:${e.i}`);
          this.burst(e.x, e.y, 10, this.t.saucers[e.i].color ?? th.secondary, 50, 200);
          this.light(e.x, e.y, this.t.saucers[e.i].color ?? th.secondary, 2.4);
          this.rig.cue('kraken');
          break;
        case 'eject':
          bump(`saucer:${e.i}`);
          this.burst(e.x, e.y, 14, this.t.saucers[e.i].color ?? th.secondary, 30, 260);
          break;
        case 'rampEnter':
          bump(`ramp:${e.i}`, 0.7);
          break;
        case 'rampExit':
          bump(`ramp:${e.i}`);
          break;
        case 'kickback':
          this.burst(e.x, e.y, 20, th.accent, 60, 320);
          break;
        case 'drain':
          this.burst(e.x, this.t.drainY - 20, 10, th.secondary, 50, 180);
          break;
        case 'plunge':
          this.burst(e.x, e.y + 14, 14, th.primary, 24, 160);
          break;
        case 'wall':
        case 'rubber':
        case 'ballHit':
          if (e.v > 900) this.burst(e.x, e.y, 14, '#bfe8ff', 6, 120, 1.4);
          break;
      }
    }
  }

  private light(x: number, y: number, color: THREE.ColorRepresentation, heat: number) {
    let best = this.lights[0];
    for (const l of this.lights) if (l.heat < best.heat) best = l;
    best.heat = heat;
    best.light.color.set(color);
    best.light.position.set(x - this.t.w / 2, 75, y - this.t.h / 2);
  }

  private popup(n: number, x: number, y: number) {
    const text = n.toLocaleString('en-US');
    let tex = this.popupTex.get(text);
    if (!tex) {
      const c = document.createElement('canvas');
      c.width = 384;
      c.height = 96;
      const g = c.getContext('2d')!;
      g.font = `54px ${FONTS.display}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 10;
      g.strokeStyle = 'rgba(2,8,20,0.9)';
      g.strokeText(text, 192, 48);
      g.fillStyle = n >= 50000 ? '#ffd45a' : '#eafcff';
      g.fillText(text, 192, 48);
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.popupTex.set(text, tex);
      if (this.popupTex.size > 80) {
        const [k, v] = this.popupTex.entries().next().value!;
        v.dispose();
        this.popupTex.delete(k);
      }
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    const size = n >= 50000 ? 150 : n >= 10000 ? 112 : 78;
    s.scale.set(size, size / 4, 1);
    s.position.set(x - this.t.w / 2, 62, y - this.t.h / 2);
    this.scene.add(s);
    this.popups.push({ s, age: 0 });
    if (this.popups.length > 14) this.scene.remove(this.popups.shift()!.s);
  }

  /** what the light shows ask of a lamp right now */
  private showLevel(l: LampDef, time: number): number {
    let v = 0;
    const [x, y] = l.at;
    for (const s of this.shows) {
      const a = s.age;
      if (s.name === 'flash') v = Math.max(v, a < 0.6 && Math.floor(a * 10) % 2 === 0 ? 1 : 0);
      else if (s.name === 'sweep') {
        const front = this.t.h * (1 - (a % 0.6) / 0.6);
        v = Math.max(v, Math.exp(-(((y - front) / 70) ** 2)));
      } else if (s.name === 'storm') v = Math.max(v, Math.sin(time * 37 + x * 0.13 + y * 0.31) > 0.45 ? 1 : 0);
      else if (s.name === 'jackpot') {
        const d = Math.hypot(x - this.t.w / 2, y - this.t.h * 0.45);
        v = Math.max(v, Math.exp(-(((d - (a % 0.5) * 1100) / 60) ** 2)));
      }
    }
    if (this.attract) {
      const d = Math.hypot(x - this.t.w / 2, y - this.t.h * 0.62);
      v = Math.max(v, Math.max(0, Math.sin(d * 0.028 - time * 5)) ** 3);
    }
    return v;
  }

  /** `draw` false advances all animation state without rendering (used for fast-forward capture) */
  frame(game: Game, dt: number, draw = true) {
    this.time += dt;
    this.frameNo++;
    const time = this.time;
    const t = this.t;
    this.uniforms.time.value = time;
    for (const [k, v] of this.flash) {
      const n = v - dt * 4.5;
      if (n <= 0) this.flash.delete(k);
      else this.flash.set(k, n);
    }
    let storm = 0;
    let jack = 0;
    for (let i = this.shows.length - 1; i >= 0; i--) {
      const s = this.shows[i];
      s.age += dt;
      if (s.name === 'storm') storm = Math.max(storm, Math.random() < 0.09 ? 1 : 0);
      if (s.name === 'jackpot') jack = Math.max(jack, 1 - s.age / 1.6);
      const life = s.name === 'storm' ? 2.6 : s.name === 'jackpot' ? 1.6 : s.name === 'sweep' ? 1.8 : 0.6;
      if (s.age > life) this.shows.splice(i, 1);
    }
    this.uniforms.flash.value = Math.max(storm * 0.8, jack * 0.7, this.uniforms.flash.value - dt * 6);
    this.hemi.intensity = 0.75 + storm * 2.5 + jack * 1.2;

    for (const part of this.parts) part.update(game, dt, time);
    for (const l of this.lights) {
      l.heat = Math.max(0, l.heat - dt * 7);
      l.light.intensity = l.heat * 2.2;
    }
    this.rod.position.z = t.def.plunger.at[1] - t.h / 2 + 14 + this.pull * 34;

    // balls
    const balls = game.world.balls;
    for (let i = 0; i < MAX_BALLS; i++) {
      const b = balls[i];
      const m = this.balls[i];
      const sh = this.shadows[i];
      const trail = this.trails[i];
      const glow = this.ballGlow[i].material as THREE.MeshBasicMaterial;
      if (!b) {
        m.visible = sh.visible = trail.line.visible = false;
        glow.opacity = 0;
        continue;
      }
      const plunger = b.mode === 3 ? this.pull * 30 : 0;
      m.position.set(b.x - t.w / 2, 13.5 + b.z, b.y - t.h / 2 + plunger);
      m.visible = true;
      const w = new THREE.Vector3(b.wx, -b.wz, b.wy);
      const rate = w.length();
      if (rate > 0.01) m.rotateOnWorldAxis(w.divideScalar(rate), rate * dt);
      sh.visible = true;
      sh.position.set(m.position.x + b.z * 0.25 + 3, 0.5, m.position.z - b.z * 0.1 + 2);
      (sh.material as THREE.MeshBasicMaterial).opacity = Math.max(0.15, 0.85 - b.z / 110);
      this.ballGlow[i].position.set(m.position.x, 0.8, m.position.z);
      glow.opacity = game.multiball ? 0.22 : 0.17;
      if (trail.id !== b.id) {
        trail.id = b.id;
        trail.pts.length = 0;
      }
      // one trail point per 1/60 s whatever the refresh rate, the head following the ball
      const head = m.position.clone();
      trail.age += dt;
      if (trail.age >= 1 / 62 || trail.pts.length < 2) {
        trail.age = 0;
        if (!trail.pts.length || trail.pts[0].distanceTo(head) > 3) trail.pts.unshift(head);
        else if (trail.pts.length > 1) trail.pts.pop();
      } else trail.pts[0] = head;
      if (trail.pts.length > TRAIL) trail.pts.length = TRAIL;
      const speed = b.mode === 1 ? Math.abs(b.sv) : Math.hypot(b.vx, b.vy);
      const power = THREE.MathUtils.clamp((speed - 500) / 2000, 0, 1) * (game.multiball ? 1 : 0.8);
      trail.line.visible = power > 0.02 && trail.pts.length > 2;
      if (trail.line.visible) {
        const pos = trail.line.geometry.getAttribute('position') as THREE.BufferAttribute;
        const col = trail.line.geometry.getAttribute('color') as THREE.BufferAttribute;
        const c = new THREE.Color(game.multiball ? t.def.theme.accent : t.def.theme.primary);
        for (let k = 0; k < TRAIL; k++) {
          const q = trail.pts[Math.min(k, trail.pts.length - 1)];
          const prev = trail.pts[Math.min(Math.max(0, k - 1), trail.pts.length - 1)];
          const next = trail.pts[Math.min(k + 1, trail.pts.length - 1)];
          let tx = next.x - prev.x;
          let tz = next.z - prev.z;
          const l = Math.hypot(tx, tz) || 1;
          tx /= l;
          tz /= l;
          const fade = Math.max(0, 1 - k / Math.min(TRAIL, trail.pts.length));
          const wdt = 11 * fade;
          pos.setXYZ(k * 2, q.x - tz * wdt, q.y - 2, q.z + tx * wdt);
          pos.setXYZ(k * 2 + 1, q.x + tz * wdt, q.y - 2, q.z - tx * wdt);
          const a = fade * fade * power * 0.8;
          col.setXYZ(k * 2, c.r * a, c.g * a, c.b * a);
          col.setXYZ(k * 2 + 1, c.r * a, c.g * a, c.b * a);
        }
        pos.needsUpdate = col.needsUpdate = true;
      }
    }

    // particles
    const sp = this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    const sc = this.sparks.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (this.sparkLife[i] <= 0) continue;
      this.sparkLife[i] -= dt;
      const k = Math.max(0, this.sparkLife[i] / this.sparkMax[i]);
      this.sparkVel[i * 3 + 1] -= 620 * dt;
      let y = sp.getY(i) + this.sparkVel[i * 3 + 1] * dt;
      if (y < 2) {
        y = 2;
        this.sparkVel[i * 3 + 1] *= -0.4;
      }
      sp.setXYZ(i, sp.getX(i) + this.sparkVel[i * 3] * dt, y, sp.getZ(i) + this.sparkVel[i * 3 + 2] * dt);
      sc.setXYZ(i, this.sparkBase[i * 3] * k, this.sparkBase[i * 3 + 1] * k, this.sparkBase[i * 3 + 2] * k);
    }
    sp.needsUpdate = sc.needsUpdate = true;

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pp = this.popups[i];
      pp.age += dt;
      pp.s.position.y += dt * 46;
      (pp.s.material as THREE.SpriteMaterial).opacity = Math.min(1, (1.1 - pp.age) * 3);
      if (pp.age > 1.1) {
        this.scene.remove(pp.s);
        pp.s.material.dispose();
        this.popups.splice(i, 1);
      }
    }

    const mp = this.marine.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < mp.count; i++) {
      let y = mp.getY(i) + dt * (7 + (i % 9));
      if (y > 480) y = -420;
      mp.setY(i, y);
    }
    mp.needsUpdate = true;

    if (this.dmd.update(game, dt, time, this.attract ? t.def.name : undefined)) this.dmdTex.needsUpdate = true;

    this.rig.update(game, dt, this.width / Math.max(1, this.height));
    this.chroma.offset.set(0.00035 + this.rig.shake * 0.0009, 0.0002 + jack * 0.001);
    if (!draw) return;

    if (this.quality.ballReflections && balls.length && this.frameNo % 2 === 0) {
      const m = this.balls[0];
      this.cube.position.copy(m.position);
      m.visible = false;
      if (this.mirror) this.mirror.visible = false;
      const trailVis = this.trails[0].line.visible;
      this.trails[0].line.visible = false;
      this.cube.update(this.renderer, this.scene);
      this.trails[0].line.visible = trailVis;
      if (this.mirror) this.mirror.visible = true;
      m.visible = true;
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.composer.render(dt);
  }

  stats() {
    const info = this.renderer.info;
    info.autoReset = false;
    info.reset();
    this.composer.render(0.016);
    const out = { calls: info.render.calls, triangles: info.render.triangles };
    info.autoReset = true;
    return out;
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
    });
    this.cubeTarget.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
