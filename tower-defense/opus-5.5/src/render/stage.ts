// The cellar: table, wall, door, Mother, lights, odds and ends.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from './noise';
import { TableBake, REGION } from './bake';
import { SPOTS, MOTHER, PATHS } from '../sim/data';

export const V3 = THREE.Vector3;
export const lathe = (pts: [number, number][], seg = 48) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(0, p[0]), p[1])), seg);
/** smooth a coarse profile with a centripetal spline; a repeated point makes a corner */
export function profile(pts: [number, number][], per = 6): [number, number][] {
  const out: [number, number][] = []; let run: [number, number][] = [];
  const flush = () => { if (run.length < 2) { out.push(...run); run = []; return; } const c = new THREE.SplineCurve(run.map(p => new THREE.Vector2(p[0], p[1]))); const n = (run.length - 1) * per; for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n); out.push([p.x, p.y]); } run = []; };
  pts.forEach((p, i) => { run.push(p); const n = pts[i + 1]; if (n && n[0] === p[0] && n[1] === p[1]) flush(); }); flush(); return out;
}
export function rng(seed: number) { let s = seed | 0; return () => { let t = s = (s + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** adds small procedural variation so nothing looks like flat plastic. One shared program: the numbers are uniforms. */
export function grit(m: THREE.MeshStandardMaterial, o: { scale?: number; col?: number; rough?: number; bump?: number; stretch?: [number, number, number] } = {}) {
  const { scale = 6, col = 0.25, rough = 0.25, bump = 0.02, stretch = [1, 1, 1] } = o; const ga = { value: new THREE.Vector3(...stretch).multiplyScalar(scale) }, gb = { value: new THREE.Vector3(col * 2, rough * 2, bump) };
  m.onBeforeCompile = s => {
    s.uniforms.uGa = ga; s.uniforms.uGb = gb;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vGp;uniform vec3 uGa,uGb;\n${NOISE}\nfloat gritN(vec3 p){p*=uGa;return fbm3(p.xy+p.z*1.7)*.57+fbm3(p.zy*1.1+p.x*1.3+7.)*.57;}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat gN=gritN(vGp);diffuseColor.rgb*=1.+(gN-.5)*uGb.x;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(gN-.5)*uGb.y,.04,1.);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=mix(1.,smoothstep(.2,.85,gN)*2.,min(1.,uGb.x));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 gx=dFdx(vGp),gy=dFdy(vGp);float hx=(gritN(vGp+gx)-gN)*uGb.z,hy=(gritN(vGp+gy)-gN)*uGb.z;vec3 R1=cross(dy,normal),R2=cross(normal,dx);float D=dot(dx,R1);vec3 g=sign(D)*(hx*R1+hy*R2);normal=normalize(abs(D)*normal-g);}');
  };
  m.customProgramCacheKey = () => 'grit'; return m;
}
export const std = (color: number, rough = 0.6, metal = 0, extra: any = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

// ─────────────────────────────────────────── stains: a texture the fight paints on
export class Stains {
  rt: THREE.WebGLRenderTarget; private scene = new THREE.Scene(); private cam: THREE.OrthographicCamera; private mesh: THREE.InstancedMesh; private fadeM: THREE.Mesh; private n = 0; private fade = 0;
  private attr: THREE.InstancedBufferAttribute; private dummy = new THREE.Matrix4(); static MAX = 600;
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(2304, 1382, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false });
    this.cam = new THREE.OrthographicCamera(REGION.x0, REGION.x0 + REGION.w, REGION.z0 + REGION.h, REGION.z0, -1, 1);
    const g = new THREE.PlaneGeometry(1, 1); this.attr = new THREE.InstancedBufferAttribute(new Float32Array(Stains.MAX * 4), 4); g.setAttribute('aC', this.attr);
    const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute vec4 aC;varying vec4 vC;varying vec2 vP;varying vec2 vW;void main(){vC=aC;vP=position.xy*2.;vec4 w=instanceMatrix*vec4(position,1.);vW=w.xy;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec4 vC;varying vec2 vP;varying vec2 vW;${NOISE}void main(){float a=atan(vP.y,vP.x);float r=length(vP)+(fbm3(vW*5.)-.5)*.55;float k=smoothstep(1.,.45,r);gl_FragColor=vC*k;}` });
    this.mesh = new THREE.InstancedMesh(g, m, Stains.MAX); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    this.fadeM = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor, vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.90,.985,.965,.95);}' }));
    this.fadeM.renderOrder = -1; this.scene.add(this.fadeM);
  }
  /** wet, scorch, scuffed flour, splat */
  add(x: number, z: number, size: number, wet: number, scorch: number, scuff: number, splat = 0, stretch = 1, rot = 0) {
    if (this.n >= Stains.MAX) return; const c = Math.cos(rot), s = Math.sin(rot), m = this.dummy.elements; m.fill(0); m[0] = c * size * stretch; m[1] = s * size * stretch; m[4] = -s * size; m[5] = c * size; m[10] = 1; m[12] = x; m[13] = z; m[15] = 1;
    this.mesh.setMatrixAt(this.n, this.dummy); this.attr.setXYZW(this.n, wet, scorch, scuff, splat); this.n++;
  }
  render(r: THREE.WebGLRenderer, dt: number, clear = false) {
    this.fade += dt; this.fadeM.visible = this.fade > 0.5; if (this.fadeM.visible) this.fade = 0;
    if (!this.n && !this.fadeM.visible && !clear) return;
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.attr.needsUpdate = true;
    const old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.rt); if (clear) { const a = r.getClearAlpha(); r.setClearAlpha(0); r.clear(); r.setClearAlpha(a); } r.render(this.scene, this.cam); r.setRenderTarget(old); r.autoClear = ac; this.n = 0;
  }
}

// ───────────────────────────────────────────
export class Stage {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(30, 16 / 9, 2, 120); bake: TableBake; stains = new Stains();
  tableU = { uStain: { value: null as THREE.Texture | null }, uT: { value: 0 }, uHoney: { value: Array.from({ length: 24 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uHoneyN: { value: 0 }, uRange: { value: new THREE.Vector4(0, 0, 0, 0) }, uRangeC: { value: new THREE.Color(1, .8, .4) }, uRangeB: { value: new THREE.Vector4(0, 0, 0, 0) }, uWarm: { value: new THREE.Vector4() }, uBake: { value: new THREE.Vector4(REGION.x0, REGION.z0, REGION.w, REGION.h) }, uDanger: { value: 0 }, uMin: { value: 0 } };
  key: THREE.SpotLight; moon: THREE.DirectionalLight; fill: THREE.HemisphereLight; candles: THREE.PointLight[] = []; motherLight: THREE.PointLight; doorLight: THREE.PointLight; crackLight: THREE.PointLight;
  mother = new THREE.Group(); motherU = { uT: { value: 0 }, uHealth: { value: 1 }, uHit: { value: 0 }, uWarm: { value: 0 } };
  coasters: THREE.InstancedMesh; crack = 0; private crackTo = 0; spotGlow: THREE.InstancedMesh; crackHole!: THREE.Mesh;

  constructor(public r: THREE.WebGLRenderer, q: { tex: number; shadow: number }) {
    r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const S = this.scene; S.background = new THREE.Color(0x050302); S.environment = this.env(); S.environmentIntensity = 0.42;
    this.bake = new TableBake(r, q.tex); 
    this.table(); this.wall(); this.props();
    // lights
    this.key = new THREE.SpotLight(0xffcb98, 2750, 90, 0.64, 0.8, 1.75); this.key.position.set(0.5, 25, -9.5); this.key.target.position.set(12.4, 0, 6); S.add(this.key, this.key.target);
    this.key.castShadow = true; this.key.shadow.mapSize.set(q.shadow, q.shadow); this.key.shadow.camera.near = 8; this.key.shadow.camera.far = 52; this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.025; this.key.shadow.radius = 3.5;
    this.moon = new THREE.DirectionalLight(0x86aee6, 1.35); this.moon.position.set(22, 13, -14); this.moon.target.position.set(10, 0, 5); S.add(this.moon, this.moon.target);
    this.fill = new THREE.HemisphereLight(0x4a5875, 0x2a160a, 0.95); S.add(this.fill);
    for (let i = 0; i < 4; i++) { const p = new THREE.PointLight(0xff9a3c, 0, 9, 1.6); this.candles.push(p); S.add(p); }
    this.motherLight = new THREE.PointLight(0xff9d45, 16, 8, 1.7); this.motherLight.position.set(MOTHER.x, 2.0, MOTHER.y + 0.1); S.add(this.motherLight);
    this.doorLight = new THREE.PointLight(0xffd9a0, 6, 6, 1.6); this.doorLight.position.set(-2.1, 0.5, 2); S.add(this.doorLight);
    this.crackLight = new THREE.PointLight(0x9fc0ff, 0, 5, 1.6); this.crackLight.position.set(10, 0.6, -2.1); S.add(this.crackLight);
    const cg = lathe([[0, 0], [0.43, 0], [0.45, 0.02], [0.45, 0.06], [0.43, 0.08], [0.2, 0.082], [0, 0.082]], 36);
    const cm = grit(std(0x6b4c30, 0.92), { scale: 16, col: 0.6, rough: 0.08, bump: 0.05 });
    this.coasters = new THREE.InstancedMesh(cg, cm, SPOTS.length); const m4 = new THREE.Matrix4(), rr = rng(5);
    SPOTS.forEach((s, i) => { m4.makeRotationY(rr() * 6); m4.setPosition(s.x, 0, s.y); this.coasters.setMatrixAt(i, m4); this.coasters.setColorAt(i, new THREE.Color().setHSL(0.085, 0.18, 0.74 + rr() * 0.2)); });
    this.coasters.receiveShadow = this.coasters.castShadow = true; S.add(this.coasters);
    const ring = new THREE.RingGeometry(0.43, 0.5, 48); ring.rotateX(-Math.PI / 2);
    this.spotGlow = new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, opacity: 1, blending: THREE.AdditiveBlending }), SPOTS.length); SPOTS.forEach((s, i) => { m4.makeTranslation(s.x, 0.09, s.y); this.spotGlow.setMatrixAt(i, m4); this.spotGlow.setColorAt(i, new THREE.Color(0, 0, 0)); }); S.add(this.spotGlow);
    this.buildMother(); this.settle();
  }

  /** scenery that never moves: one mesh per material */
  private settle() {
    this.scene.updateMatrixWorld(true); const bins = new Map<string, THREE.Mesh[]>(); this.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || (m as any).isInstancedMesh || m.userData.keep) return; let p: THREE.Object3D | null = m; while (p) { if (p === this.mother) return; p = p.parent; } if (Array.isArray(m.material)) return; const k = m.material.uuid + m.renderOrder + m.castShadow + Object.keys(m.geometry.attributes).sort().join(); bins.set(k, [...(bins.get(k) ?? []), m]); });
    for (const ms of bins.values()) { if (ms.length < 2) continue; const g = mergeGeometries(ms.map(m => { const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); return q.applyMatrix4(m.matrixWorld); })); if (!g) continue; const q = new THREE.Mesh(g, ms[0].material); q.castShadow = ms[0].castShadow; q.receiveShadow = ms[0].receiveShadow; q.renderOrder = ms[0].renderOrder; for (const m of ms) m.removeFromParent(); this.scene.add(q); }
  }

  private env() {
    const s = new THREE.Scene(); s.background = new THREE.Color(0x0a0705);
    const box = (c: number, i: number, w: number, h: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    box(0xffb873, 14, 5, 4, -7, 9, -6); box(0xffa050, 5, 2, 5, -10, 3, 5); box(0x8fb6ff, 7, 3, 5, 10, 6, -8); box(0x6f8cc0, 1.6, 8, 3, 6, 3, 10); box(0x5a2e14, 1.2, 30, 30, 0, -8, 0); box(0xffd9a8, 26, 0.7, 0.7, -3, 10, -2); box(0xffc890, 2.2, 12, 1.2, 0, 12, 4);
    const p = new THREE.PMREMGenerator(this.r); const t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
  }

  private table() {
    const g = new THREE.PlaneGeometry(REGION.w, REGION.h); g.rotateX(-Math.PI / 2); g.translate(REGION.x0 + REGION.w / 2, 0, REGION.z0 + REGION.h / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); // bake space: v grows with z
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 0.55 });
    const U = { ...this.tableU, uAlb: { value: this.bake.albedo }, uNrm: { value: this.bake.normal.texture } }; this.tableU.uStain.value = this.stains.rt.texture;
    (m as any).defines = { STANDARD: '', USE_UV: '' };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vW;uniform sampler2D uAlb,uNrm,uStain;uniform float uT,uMin,uDanger;uniform vec4 uHoney[24];uniform int uHoneyN;uniform vec4 uRange,uRangeB;uniform vec3 uRangeC;uniform vec4 uBake;
        ${NOISE} vec4 tAlb;vec4 tNrm;vec4 tSt;float tHoney;float tRing;vec3 tGlow;`)
        .replace('#include <color_fragment>', `
        tAlb=texture2D(uAlb,vUv);tAlb.rgb*=tAlb.rgb;tNrm=texture2D(uNrm,vUv);tSt=max(texture2D(uStain,vUv),0.);float flour=tAlb.a;vec3 c=tAlb.rgb;
        float scuff=clamp(tSt.b,0.,1.)*flour;c=mix(c,c*vec3(.50,.43,.36),scuff*.75);
        float splat=clamp(tSt.a,0.,1.);c=mix(c,c*vec3(.42,.35,.22),splat*.7);
        float wet=clamp(tSt.r,0.,1.);c*=1.-.38*wet*mix(vec3(1.),vec3(.8,.9,1.),.5).r;c=mix(c,c*vec3(.80,.92,1.06),wet*.5);
        float sc=clamp(tSt.g,0.,1.);c=mix(c,vec3(.018,.010,.007),sc*.86);
        tHoney=0.;for(int i=0;i<24;i++){if(i>=uHoneyN)break;vec4 h=uHoney[i];float d=length(vW-h.xy)-h.z+(fbm3(vW*3.+float(i))-.5)*.35;tHoney=max(tHoney,smoothstep(.06,-.10,d)*h.w);}
        float hn=tHoney*smoothstep(.35,.75,flour+.25*(fbm3(vW*6.)-.5));tHoney=hn;
        vec3 amber=mix(vec3(.62,.24,.018),vec3(.95,.50,.055),fbm3(vW*2.5+vec2(uT*.03,0.)));c=mix(c,c*amber*.95+amber*.06,hn*.95);
        tGlow=vec3(0.);
        for(int k=0;k<2;k++){vec4 R=k==0?uRange:uRangeB;if(R.w>0.){float d=length(vW-R.xy);float aa=fwidth(d)*1.2;float inside=smoothstep(R.z+aa,R.z-aa,d);if(k==0&&uMin>0.)inside*=smoothstep(uMin-aa,uMin+aa,d);
          float ln=smoothstep(.045,.018,abs(d-R.z))+(k==0&&uMin>0.?smoothstep(.04,.015,abs(d-uMin))*.6:0.);float a=atan(vW.y-R.y,vW.x-R.x);float dash=k==0?1.:step(.5,fract(a*R.z*1.6+uT*.15));
          tGlow+=uRangeC*R.w*(ln*dash*.75+inside*mix(.018,.16,flour));}}
        if(uDanger>.01){float dm=length(vW-vec2(21.4,4.));tGlow+=vec3(1.,.10,.03)*uDanger*flour*smoothstep(5.5,.5,dm)*(.35+.65*smoothstep(.35,1.,sin(dm*2.2+uT*7.)*.5+.5))*.7;}
        diffuseColor.rgb=c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(tNrm.a,.16,clamp(wet*.85,0.,1.));roughnessFactor=mix(roughnessFactor,.10,tHoney);')
        .replace('#include <normal_fragment_maps>', `{vec3 n=tNrm.xyz*2.-1.;n.xy*=mix(1.,.25,max(tHoney,wet*.6));if(tHoney>.01){float e=.04;float h0=fbm3(vW*2.2+uT*.02),hx=fbm3((vW+vec2(e,0.))*2.2+uT*.02),hy=fbm3((vW+vec2(0.,e))*2.2+uT*.02);n.xy+=vec2(h0-hx,h0-hy)*3.2*tHoney;}
          vec3 wn=normalize(vec3(n.x,n.z,n.y));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=tGlow+vec3(.5,.18,.01)*tHoney*.05;');
    };
    const t = new THREE.Mesh(g, m); t.userData.keep = true; t.receiveShadow = true; this.scene.add(t);
    const more = new THREE.Mesh(new THREE.PlaneGeometry(30, REGION.h).rotateX(-Math.PI / 2), grit(std(0x24130a, 0.6), { scale: 1.2, col: 0.7, stretch: [0.15, 1, 5], bump: 0.05 })); more.position.set(REGION.x0 + REGION.w + 15, -0.01, REGION.z0 + REGION.h / 2); more.receiveShadow = true; this.scene.add(more);
    // front lip of the bench and darkness under it
    const lip = new THREE.Mesh(new RoundedBoxGeometry(REGION.w, 0.7, 0.5, 3, 0.1), grit(std(0x2e170b, 0.6), { scale: 1.5, stretch: [0.2, 4, 4] })); lip.position.set(REGION.x0 + REGION.w / 2, -0.36, REGION.z0 + REGION.h + 0.2); this.scene.add(lip);
  }

  private wall() {
    // rough stone course along the back, with a crack
    const rr = rng(11), gs: THREE.BufferGeometry[] = []; const col = new THREE.Color();
    for (let row = 0; row < 5; row++) {
      let x = -9 - rr() * 1.5; const h = 1.15;
      while (x < 44) {
        const w = 1.6 + rr() * 1.9; const y = row * h + 0.5;
        const x0 = x + 0.04, x1 = x + w - 0.04; x += w;
        if (row === 0 && x1 > 9.35 && x0 < 10.65) { // leave a gap for the crack
          for (const [a, b] of [[x0, Math.min(x1, 9.42)], [Math.max(x0, 10.58), x1]]) if (b - a > 0.25) gs.push(stone(a, b, y, h, rr, col)); continue;
        }
        gs.push(stone(x0, x1, y, h, rr, col));
      }
    }
    const mat = grit(std(0xffffff, 0.92, 0, { vertexColors: true }), { scale: 2.2, col: 0.38, rough: 0.12, bump: 0.22 });
    const wall = new THREE.Mesh(mergeGeometries(gs)!, mat); wall.castShadow = wall.receiveShadow = true; this.scene.add(wall);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 12), std(0x0a0706, 1)); back.position.set(16, 5, -3.45); this.scene.add(back);
    this.crackHole = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.4), new THREE.MeshBasicMaterial({ color: 0x010101 })); this.crackHole.position.set(10, 0.6, -3.2); this.scene.add(this.crackHole);
    // left wall with the cellar door
    const wood = grit(std(0x4a2a15, 0.7), { scale: 2.5, col: 0.5, stretch: [5, 0.5, 5], bump: 0.04 });
    const door = new THREE.Group(); door.position.set(-2.75, 0, 2);
    for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new RoundedBoxGeometry(0.22, 4.4, 0.62, 2, 0.04), wood); p.position.set(0, 2.2 + 0.62, (i - 2) * 0.65); door.add(p); }
    const iron = std(0x17130f, 0.5, 0.8); for (const y of [1.15, 3.4]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.24, 3.1, 2, 0.03), iron); b.position.set(0.14, y, 0); door.add(b); for (let i = 0; i < 5; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), iron); n.position.set(0.21, y, (i - 2) * 0.65); door.add(n); } }
    const ringH = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24), iron); ringH.rotation.y = Math.PI / 2; ringH.position.set(0.22, 2.1, 1.2); door.add(ringH);
    for (const z of [-1.85, 1.85]) { const p = new THREE.Mesh(new RoundedBoxGeometry(0.55, 5.6, 0.5, 3, 0.05), wood); p.position.set(-0.05, 2.8, z); door.add(p); }
    const light = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.62), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.5, 0.62) })); light.rotation.y = Math.PI / 2; light.position.set(-0.3, 0.3, 0); door.add(light);
    door.traverse(o => { if ((o as THREE.Mesh).isMesh && o !== light) { o.castShadow = o.receiveShadow = true; } }); this.scene.add(door);
    const lw: THREE.BufferGeometry[] = []; for (let row = 0; row < 5; row++) { let z = -3; while (z < 20) { const w = 1.5 + rr() * 1.6; if (!(z + w > -0.05 && z < 4.1)) { const s = stone(-w / 2, w / 2, row * 1.15 + 0.5, 1.15, rr, col); s.rotateY(Math.PI / 2); s.translate(0.05, 0, z + w / 2); lw.push(s); } z += w; } }
    const left = new THREE.Mesh(mergeGeometries(lw)!, mat); left.castShadow = left.receiveShadow = true; left.position.x = 0.1; this.scene.add(left);
  }

  private props() {
    const S = this.scene, add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.traverse(m => { if ((m as THREE.Mesh).isMesh) { m.castShadow = m.receiveShadow = true; } }); S.add(o); return o; };
    const r = rng(77);
    // garlic
    const gMat = grit(std(0xe6dcc8, 0.55), { scale: 5, col: 0.12, stretch: [3, 0.6, 3], bump: 0.02 });
    const garlic = () => { const g = new THREE.Group(); const lobes = new THREE.SphereGeometry(0.5, 48, 32); const p = lobes.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x); const k = 1 + 0.07 * Math.abs(Math.cos(a * 4)) * (1 - Math.abs(y) * 1.2); const top = y > 0.28 ? Math.max(0.22, 1 - (y - 0.28) * 3.6) : 1; p.setXYZ(i, x * k * top, y > 0.28 ? 0.28 + (y - 0.28) * 2.4 : y * 0.86, z * k * top); } lobes.computeVertexNormals(); const m = new THREE.Mesh(lobes, gMat); m.position.y = 0.4; g.add(m); return g; };
    add(garlic(), 3.4, 0, 14.0, 0.4, 1.15); add(garlic(), 4.5, 0, 14.6, 2, 0.95); const g3 = add(garlic(), 2.4, 0.1, 14.9, 1, 1.0); g3.rotation.z = 1.2;
    // onions
    const oMat = grit(std(0xa85a24, 0.32), { scale: 4, col: 0.35, stretch: [4, 0.4, 4], bump: 0.01 });
    for (const [x, z, s, rz] of [[24.6, 10.2, 0.95, 0.2], [25.7, 11.4, 0.8, -0.5], [24.9, 12.4, 0.7, 0.9]] as number[][]) { const o = new THREE.Mesh(lathe(profile([[0, 0], [0.3, 0.02], [0.56, 0.3], [0.5, 0.66], [0.22, 0.9], [0.07, 1.08], [0.05, 1.28]]), 40), oMat); add(o, x, 0.05, z, 1, s); o.rotation.z = rz * 0.4; }
    // wooden spoon, knife
    const sp = new THREE.Group(); const wd = grit(std(0x8a5a30, 0.6), { scale: 3, col: 0.3, stretch: [0.4, 5, 5] });
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 5, 6, 14), wd); handle.rotation.z = Math.PI / 2; sp.add(handle); const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 16, 0, 6.3, Math.PI / 2, Math.PI / 2), wd); bowl.scale.set(1.35, 0.5, 1); bowl.position.x = 3.1; bowl.position.y = 0.14; sp.add(bowl); const bi = new THREE.Mesh(new THREE.SphereGeometry(0.57, 32, 16, 0, 6.3, Math.PI / 2, Math.PI / 2), std(0x5a381c, 0.8, 0, { side: THREE.BackSide })); bi.scale.copy(bowl.scale); bi.position.copy(bowl.position); sp.add(bi);
    add(sp, 13.4, 0.14, 14.35, 0.12);
    // linen, crumpled over the corner
    const cl = new THREE.PlaneGeometry(7, 5, 120, 90); cl.rotateX(-Math.PI / 2); { const p = cl.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const f = Math.sin(x * 1.5 + Math.sin(z * 0.9) * 1.6) * 0.16 + Math.sin(z * 2.3 + x * 0.8) * 0.1 + Math.sin(x * 3.7 - z * 1.9) * 0.05; p.setY(i, 0.2 + f + Math.max(0, 0.12 * Math.sin(x * 0.7 + z))); } cl.computeVertexNormals(); }
    const cm = std(0xb9ab8e, 0.95, 0, { side: THREE.DoubleSide }); cm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vL;').replace('#include <color_fragment>', '#include <color_fragment>\nvec2 w=sin(vL*150.);diffuseColor.rgb*=.86+.14*w.x*w.y;float b=step(.5,fract(vL.y*.9))*step(fract(vL.y*.9),.62)+step(.66,fract(vL.y*.9))*step(fract(vL.y*.9),.69);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.06,.045),b*.75);'); };
    add(new THREE.Mesh(cl, cm), 25.2, 0, 15.2, -0.5);
    // big background jars and bottles along the wall
    const gm = new Map<number, THREE.Material>(); const glass = (c: number) => { let m = gm.get(c); if (!m) { m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.38, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false, specularIntensity: 1 }); gm.set(c, m); } return m; }; const lidM = std(0x7d6034, 0.4, 0.7);
    const jar = (h: number, rad: number, liq: number, gl: number, fill = 0.7) => { const g = new THREE.Group(); const b = new THREE.Mesh(lathe(profile([[0, 0], [rad * 0.9, 0], [rad * 0.9, 0], [rad, 0.12], [rad, h * 0.72], [rad * 0.7, h * 0.86], [rad * 0.7, h * 0.86], [rad * 0.7, h]]), 40), glass(gl)); const l = new THREE.Mesh(lathe([[0, 0.06], [rad * 0.86, 0.06], [rad * 0.93, 0.16], [rad * 0.93, h * fill], [0, h * fill]], 36), std(liq, 0.3, 0, { emissive: liq, emissiveIntensity: 0.12 })); const lid = new THREE.Mesh(lathe([[0, 0], [rad * 0.78, 0], [rad * 0.8, 0.03], [rad * 0.8, 0.2], [rad * 0.74, 0.24], [0, 0.26]], 36), lidM); lid.position.y = h; b.renderOrder = 2; g.add(l, b, lid); return g; };
    add(jar(2.9, 0.85, 0x7a2412, 0xd8e6dc), 1.6, 0, -1.55); add(jar(2.2, 0.7, 0x8f7a1e, 0xd8e6dc), 3.5, 0, -1.65); add(jar(3.3, 0.78, 0x31451a, 0xcfe0d0, 0.6), 5.35, 0, -1.6);
    add(jar(2.5, 0.8, 0xa8551a, 0xe0e6dc), 14.6, 0, -1.65); add(jar(3.1, 0.72, 0x5c1630, 0xd8e0ea, 0.75), 16.5, 0, -1.6); add(jar(2.0, 0.85, 0xb9902e, 0xe0e6dc, 0.6), 18.5, 0, -1.6);
    add(jar(3.4, 0.9, 0x6d3a12, 0xd8e6dc), 23.6, 0, -1.4); add(jar(2.4, 0.75, 0x30401c, 0xd8e6dc), 25.7, 0, -1.3);
    // crumbs and peppercorns scattered off the trail
    const crumb = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.055, 0), grit(std(0xb98a52, 0.95), { scale: 20 }), 260), corn = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 1), std(0x1c130e, 0.75), 90); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
    for (const im of [crumb, corn]) { for (let i = 0; i < im.count; i++) { let x = 0, z = 0; for (let k = 0; k < 20; k++) { x = -2 + r() * 28; z = -1.6 + r() * 16; if (!SPOTS.some(s => (s.x - x) ** 2 + (s.y - z) ** 2 < 0.4)) break; } e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e); const s = 0.4 + r() * r() * 1.5; sc.set(s, s * (0.7 + r() * 0.5), s); m.compose(new THREE.Vector3(x, 0.03 * s, z), q, sc); im.setMatrixAt(i, m); } im.castShadow = im.receiveShadow = true; S.add(im); }
    // a heel of bread
    const bread = new THREE.SphereGeometry(1.5, 64, 40); { const p = bread.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = Math.sin(x * 5) * 0.03 + Math.sin(z * 7 + x * 3) * 0.02; y = y < -0.3 ? -0.3 : y; const cut = Math.abs(Math.sin((x * 0.9 + z * 0.5) * 2.3)); const gash = y > 0.5 ? Math.pow(1 - cut, 6) * 0.22 : 0; p.setXYZ(i, x * (1.25 + n), (y - gash) * 0.82 + 0.25, z * (0.95 + n)); } bread.computeVertexNormals(); }
    const bm = std(0xa5602a, 0.82); grit(bm, { scale: 2.4, col: 0.5, rough: 0.1, bump: 0.07 }); add(new THREE.Mesh(bread, bm), -1.6, 0, 15.0, 0.5, 0.95);
  }

  private buildMother() {
    const g = this.mother; g.position.set(MOTHER.x + 0.25, 0, MOTHER.y);
    const clay = grit(std(0x8f7a62, 0.42), { scale: 2.2, col: 0.28, rough: 0.2, bump: 0.03 }); const glaze = std(0x2b1a10, 0.18);
    const crock = new THREE.Mesh(lathe(profile([[0, 0], [0.82, 0], [0.82, 0], [0.95, 0.1], [1.06, 0.55], [1.04, 1.0], [0.96, 1.22], [0.96, 1.22], [1.06, 1.3], [1.05, 1.42], [0.95, 1.44], [0.88, 1.38], [0.88, 1.38], [0.86, 1.0], [0, 1.0]]), 72), clay);
    const band = new THREE.Mesh(lathe(profile([[1.055, 0.42], [1.085, 0.45], [1.09, 0.78], [1.07, 0.82]]), 72), glaze);
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.065, 12, 24, Math.PI), clay); h.position.set(0, 1.0, s * 1.06); h.rotation.set(0, Math.PI / 2 * s, 0); h.rotation.x = 0; h.rotation.order = 'YXZ'; h.rotation.set(0, 0, 0); h.scale.set(1.1, 1, 1); h.rotateY(0); h.position.z = s * 1.0; h.rotateX(s * Math.PI / 2.6); g.add(h); }
    const surf = new THREE.CircleGeometry(0.9, 96); surf.rotateX(-Math.PI / 2);
    const sm = new THREE.ShaderMaterial({ uniforms: this.motherU, vertexShader: 'varying vec2 vP;varying vec3 vV;void main(){vP=position.xz;vec4 w=modelMatrix*vec4(position,1.);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec2 vP;varying vec3 vV;uniform float uT,uHealth,uHit,uWarm;${NOISE}
      float H(vec2 p){float h=0.;for(int i=0;i<3;i++){float s=1.9+float(i)*1.9;vec2 q=p*s+float(i)*7.3;vec2 n=floor(q);for(int b=-1;b<=1;b++)for(int a=-1;a<=1;a++){vec2 c=n+vec2(a,b);vec2 o=h22(c+float(i)*3.);float sp=.10+.16*h21(c+5.);float ph=fract(uT*sp*(.35+.9*uHealth)+h21(c));float gr=smoothstep(0.,.72,ph)*(1.-smoothstep(.93,.96,ph));float rad=.44*gr*(.5+.5*o.x);float d=length(q-c-.5-(o-.5)*.6);h=max(h,sqrt(max(rad*rad-d*d,0.))/s*(1.15-.2*float(i)));}}return h+fbm(p*3.+uT*.02)*.06;}
      void main(){float r=length(vP)/.88;vec2 p=vP;float e=.008;float h=H(p),hx=H(p+vec2(e,0.)),hz=H(p+vec2(0.,e));vec3 n=normalize(vec3((h-hx)/e,1.,(h-hz)/e));vec3 V=normalize(vV);
      vec3 sick=vec3(.16,.15,.11);vec3 base=mix(vec3(.50,.30,.13),vec3(.86,.66,.40),fbm(p*2.4+uT*.015));base=mix(sick,base,.25+.75*uHealth);
      vec3 L1=normalize(vec3(-.55,.75,-.45)),L2=normalize(vec3(.6,.5,-.6));float df=max(dot(n,L1),0.);vec3 hv=normalize(L1+V);float sp=pow(max(dot(n,hv),0.),70.);float sp2=pow(max(dot(n,normalize(L2+V)),0.),50.);
      float thin=smoothstep(.03,.15,h);float pulse=.8+.2*sin(uT*1.5+h*9.);vec3 glow=vec3(1.,.42,.10)*(.20+1.05*thin)*pulse*(.22+.95*uHealth)*(1.+uWarm);
      vec3 c=base*(.12+.75*df)+glow*.8+vec3(1.,.85,.6)*sp*1.8+vec3(.5,.65,1.)*sp2*.10;c=mix(c,vec3(1.4,.12,.05),uHit*.7);c*=smoothstep(1.02,.84,r);gl_FragColor=vec4(c,1.);}` });
    const s = new THREE.Mesh(surf, sm); s.position.y = 1.24;
    const cloth = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.035, 8, 60), std(0xb08a52, 0.9)); cloth.rotation.x = Math.PI / 2; cloth.position.y = 1.2;
    // paper label tied to her
    g.add(crock, band, s, cloth); g.traverse(m => { if ((m as THREE.Mesh).isMesh && m !== s) m.castShadow = m.receiveShadow = true; });
    // a little ramp of butter knife
    const ramp = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.07, 0.46, 3, 0.03), grit(std(0x9a6a3a, 0.6), { scale: 3, stretch: [0.4, 4, 4] })); ramp.position.set(21.35, 0.62, 4); ramp.rotation.z = 0.83; ramp.castShadow = ramp.receiveShadow = true; this.scene.add(ramp);
    this.scene.add(g);
  }
  openCrack(now = false) { this.crackTo = 1; if (now) this.crack = 1; this.bake.strip(1); this.crackLight.intensity = 5; }
  closeCrack() { this.crackTo = 0; this.crack = 0; this.bake.strip(0); this.crackLight.intensity = 0; }
}

function stone(x0: number, x1: number, y: number, h: number, rr: () => number, col: THREE.Color) {
  const g = new RoundedBoxGeometry(x1 - x0, h - 0.07, 1.1, 2, 0.13); const p = g.attributes.position; const a = rr() * 9, b = rr() * 9; g.computeVertexNormals();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), yy = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + Math.sin(yy * 3 + a) * 0.04, yy + Math.sin(x * 2.3 + b) * 0.035, z + Math.sin(x * 1.9 + a) * 0.07 + Math.sin(yy * 3.1 + b) * 0.05); }
  g.computeVertexNormals(); g.translate((x0 + x1) / 2, y, -2.75 + rr() * 0.12 - 0.4); const l = 0.10 + rr() * 0.07; col.setHSL(0.07 + rr() * 0.04, 0.16 + rr() * 0.1, l); const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
