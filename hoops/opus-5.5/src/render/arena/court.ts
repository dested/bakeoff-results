// Court floor: canvas wood/paint texture + analytic (resolution independent) court lines + planar reflection.
import * as THREE from 'three';
import type { TeamDef } from '../../sim/types';
import {
  COURT_HALF_L, COURT_HALF_W, KEY_HALF_W, FT_LINE_DIST, CENTER_CIRCLE_R, THREE_R, THREE_CORNER_Z, HOOP_X, BOARD_X,
} from '../../sim/constants';
import { FLOOR } from './layout';
import { paintFloor, FLOOR_TEX_W, FLOOR_TEX_H } from './textures';

const LINE_GLSL = /* glsl */`
uniform vec3 uLineColor;
uniform sampler2D uReflTex;
uniform vec2 uReflTexel;
uniform float uRefl;
varying vec4 vReflUv;
varying vec3 vWPos;

#define CL ${COURT_HALF_L.toFixed(4)}
#define CW ${COURT_HALF_W.toFixed(4)}
#define KEYW ${KEY_HALF_W.toFixed(4)}
#define FTD ${FT_LINE_DIST.toFixed(4)}
#define CCR ${CENTER_CIRCLE_R.toFixed(4)}
#define TR ${THREE_R.toFixed(4)}
#define TCZ ${THREE_CORNER_Z.toFixed(4)}
#define HX ${HOOP_X.toFixed(4)}
#define BX ${BOARD_X.toFixed(4)}
#define LHW 0.0254

float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
// arc of radius r centred at origin, symmetric around +x with half aperture given by (cos, sin)
float sdArcX(vec2 p, vec2 sc, float r) {
  p.y = abs(p.y);
  return (sc.y * p.x > sc.x * p.y) ? abs(length(p) - r) : length(p - sc * r);
}
float sdBoxEdge(vec2 p, vec2 c, vec2 h) {
  vec2 d = abs(p - c) - h;
  return abs(length(max(d, 0.0)) + min(max(d.x, d.y), 0.0));
}
// distance to the nearest painted court line (world xz)
float courtLineDist(vec2 w, out float dashMask) {
  dashMask = 1.0;
  vec2 q = vec2(abs(w.x), abs(w.y));
  float d = sdBoxEdge(q, vec2(0.0), vec2(CL, CW));            // sidelines + baselines
  d = min(d, (q.y <= CW) ? q.x : 1e3);                         // half-court line
  d = min(d, abs(length(w) - CCR));                            // centre circle
  d = min(d, sdBoxEdge(q, vec2(CL - FTD * 0.5, 0.0), vec2(FTD * 0.5, KEYW))); // lane
  // free-throw circle: outer half solid, inner half dashed
  vec2 f = vec2(q.x - (CL - FTD), w.y);
  float fc = abs(length(f) - 1.83);
  if (f.x > 0.0) {
    float ang = atan(f.y, f.x);
    float dash = fract(ang * 1.83 / 0.75 + 0.25);
    if (dash > 0.5) { dashMask = (fc < d) ? 0.0 : 1.0; }
  }
  d = min(d, fc);
  // three point line: arc + straight corner segments
  vec2 t = vec2(HX - q.x, w.y);
  float sth = TCZ / TR;
  float cth = sqrt(1.0 - sth * sth);
  d = min(d, sdArcX(t, vec2(cth, sth), TR));
  d = min(d, sdSeg(q, vec2(CL, TCZ), vec2(HX - cth * TR, TCZ)));
  // restricted area: 1.22 m semicircle + short straights to the backboard plane
  d = min(d, sdArcX(t, vec2(0.0, 1.0), 1.22));
  d = min(d, sdSeg(q, vec2(HX, 1.22), vec2(BX, 1.22)));
  // lane hash marks + low block
  float hx = CL - q.x;
  float hz = q.y - KEYW;
  if (hz > 0.0 && hz < 0.2) {
    d = min(d, abs(hx - 2.134));
    d = min(d, abs(hx - 2.134 - 0.3) );
    d = min(d, abs(hx - 3.35));
    d = min(d, abs(hx - 4.27));
  }
  // coaching box / substitution ticks on the sidelines (8.53 m from the baselines), outside the court
  if (q.y > CW && q.y < CW + 0.91) d = min(d, abs(hx - 8.53));
  return d;
}
`;

export class Court {
  readonly mesh: THREE.Mesh;
  readonly outer: THREE.Mesh;
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  readonly material: THREE.MeshStandardMaterial;
  /** Objects hidden while rendering the reflection (besides the floor itself). */
  readonly reflectionHidden: THREE.Object3D[] = [];
  reflectionScale = 0.5;
  reflectionEnabled = true;

  private rt: THREE.WebGLRenderTarget;
  private uniforms = {
    uLineColor: { value: new THREE.Color(0xf4f1ea) },
    uReflTex: { value: null as THREE.Texture | null },
    uReflTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) },
    uRefl: { value: 1.0 },
    uTexMatrix: { value: new THREE.Matrix4() },
  };
  private reflCams = new WeakMap<THREE.Camera, THREE.Camera>();
  private busy = false;
  private hiddenState: boolean[] = [];
  // scratch
  private _size = new THREE.Vector2();
  private _camPos = new THREE.Vector3();
  private _look = new THREE.Vector3();
  private _target = new THREE.Vector3();
  private _rot = new THREE.Matrix4();
  private _plane = new THREE.Plane();
  private _clip = new THREE.Vector4();
  private _q = new THREE.Vector4();
  private _n = new THREE.Vector3(0, 1, 0);

  constructor(renderer: THREE.WebGLRenderer, home: TeamDef, away: TeamDef) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = FLOOR_TEX_W;
    this.canvas.height = FLOOR_TEX_H;
    paintFloor(this.canvas, home, away);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.generateMipmaps = true;

    this.rt = new THREE.WebGLRenderTarget(512, 512, { samples: 4, type: THREE.HalfFloatType });
    this.rt.texture.generateMipmaps = false;
    this.uniforms.uReflTex.value = this.rt.texture;

    const mat = new THREE.MeshStandardMaterial({ map: this.texture, roughness: 0.34, metalness: 0.0, envMapIntensity: 0.08 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 uTexMatrix;\nvarying vec4 vReflUv;\nvarying vec3 vWPos;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvReflUv = uTexMatrix * vec4(vWPos, 1.0);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + LINE_GLSL)
        .replace('#include <map_fragment>', `#include <map_fragment>
        float dashM;
        float ld = courtLineDist(vWPos.xz, dashM);
        float lfw = max(fwidth(ld), 1e-5);
        float lineA = clamp(0.5 + (LHW - ld) / lfw, 0.0, 1.0) * dashM;
        lineA *= min(1.0, 2.5 * LHW / lfw + 0.25);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLineColor, lineA * 0.96);
        `)
        .replace('#include <opaque_fragment>', `
        {
          // light pool: the floor outside the court falls off into the dark building
          vec2 ov = max(abs(vWPos.xz) - vec2(CL + 0.4, CW + 0.4), 0.0);
          outgoingLight *= 1.0 - 0.5 * smoothstep(0.0, 2.4, length(ov));
          vec2 ruv = vReflUv.xy / vReflUv.w;
          // per-board jitter: boards are never perfectly coplanar, which breaks the mirror into streaks
          float board = floor(vWPos.z / 0.0564);
          float jit = fract(sin(board * 12.9898) * 43758.5453) - 0.5;
          float seg = floor(vWPos.x / 1.7 + jit * 7.0);
          float jit2 = fract(sin(seg * 78.233 + board * 3.1) * 12543.17) - 0.5;
          ruv.y += (jit * 2.0 + jit2 * 1.5) * uReflTexel.y;
          vec2 ty = vec2(0.0, uReflTexel.y);
          vec2 tx = vec2(uReflTexel.x, 0.0);
          vec3 refl = texture2D(uReflTex, ruv).rgb * 0.22;
          refl += texture2D(uReflTex, ruv + ty * 2.0).rgb * 0.17;
          refl += texture2D(uReflTex, ruv - ty * 2.0).rgb * 0.17;
          refl += texture2D(uReflTex, ruv + ty * 4.5).rgb * 0.12;
          refl += texture2D(uReflTex, ruv - ty * 4.5).rgb * 0.12;
          refl += texture2D(uReflTex, ruv + ty * 7.5 + tx).rgb * 0.06;
          refl += texture2D(uReflTex, ruv - ty * 7.5 - tx).rgb * 0.06;
          refl += texture2D(uReflTex, ruv + tx * 2.0).rgb * 0.04;
          refl += texture2D(uReflTex, ruv - tx * 2.0).rgb * 0.04;
          float nv = saturate(dot(normal, geometryViewDir));
          float fres = 0.05 + 0.95 * pow(1.0 - nv, 5.0);
          float k = uRefl * clamp(0.16 + fres * 1.3, 0.0, 0.7) * (1.0 - lineA * 0.3);
          vec3 tint = mix(vec3(1.0), diffuseColor.rgb * 1.4, 0.3);
          outgoingLight = outgoingLight * (1.0 - k * 0.35) + refl * tint * k;
        }
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'arena-floor-v1';
    this.material = mat;

    const geo = new THREE.PlaneGeometry(FLOOR.W, FLOOR.H, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'arena-floor';
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = -10;
    this.mesh.onBeforeRender = (r, s, c) => this.renderReflection(r, s, c);

    // dark arena floor around the wood (under courtside seats / stands)
    const og = new THREE.PlaneGeometry(120, 100, 1, 1);
    og.rotateX(-Math.PI / 2);
    og.translate(0, -0.004, 0);
    this.outer = new THREE.Mesh(og, new THREE.MeshLambertMaterial({ color: 0x15171c }));
    this.outer.receiveShadow = true;
    this.outer.name = 'arena-outer-floor';
  }

  repaint(home: TeamDef, away: TeamDef) {
    paintFloor(this.canvas, home, away);
    this.texture.needsUpdate = true;
  }

  setReflectionStrength(k: number) { this.uniforms.uRefl.value = k; }

  private reflCam(camera: THREE.Camera): THREE.Camera {
    let c = this.reflCams.get(camera);
    if (!c) { c = camera.clone(); this.reflCams.set(camera, c); }
    return c;
  }

  private renderReflection(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    if (this.busy || !this.reflectionEnabled) return;
    const cam = camera as THREE.PerspectiveCamera | THREE.OrthographicCamera;
    this._camPos.setFromMatrixPosition(camera.matrixWorld);
    if (this._camPos.y <= 0.01) return;

    // size the render target
    renderer.getDrawingBufferSize(this._size);
    const w = Math.max(64, Math.floor(this._size.x * this.reflectionScale));
    const h = Math.max(64, Math.floor(this._size.y * this.reflectionScale));
    if (this.rt.width !== w || this.rt.height !== h) {
      this.rt.setSize(w, h);
      this.uniforms.uReflTexel.value.set(1 / w, 1 / h);
    }

    const rc = this.reflCam(camera) as THREE.PerspectiveCamera | THREE.OrthographicCamera;
    // mirror camera across y = 0
    this._rot.extractRotation(camera.matrixWorld);
    this._look.set(0, 0, -1).applyMatrix4(this._rot).add(this._camPos);
    rc.position.set(this._camPos.x, -this._camPos.y, this._camPos.z);
    rc.up.set(0, 1, 0).applyMatrix4(this._rot).reflect(this._n);
    this._target.set(this._look.x, -this._look.y, this._look.z);
    rc.lookAt(this._target);
    (rc as THREE.PerspectiveCamera).far = (cam as THREE.PerspectiveCamera).far;
    rc.layers.mask = camera.layers.mask;
    rc.updateMatrixWorld();
    rc.projectionMatrix.copy(cam.projectionMatrix);
    rc.projectionMatrix.elements[8] *= -1;
    rc.projectionMatrix.elements[12] *= -1;

    const tm = this.uniforms.uTexMatrix.value;
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    tm.multiply(rc.projectionMatrix);
    tm.multiply(rc.matrixWorldInverse);

    // oblique near plane = floor plane
    this._plane.setFromNormalAndCoplanarPoint(this._n, this._target.set(0, 0, 0));
    this._plane.applyMatrix4(rc.matrixWorldInverse);
    const clip = this._clip.set(this._plane.normal.x, this._plane.normal.y, this._plane.normal.z, this._plane.constant);
    const pm = rc.projectionMatrix.elements;
    const q = this._q;
    const ortho = (rc as THREE.OrthographicCamera).isOrthographicCamera === true;
    q.x = (Math.sign(clip.x) + pm[8]) / pm[0];
    q.y = (Math.sign(clip.y) + pm[9]) / pm[5];
    if (ortho) { q.z = -(cam as THREE.OrthographicCamera).far; q.w = 1.0; }
    else { q.z = -1.0; q.w = (1.0 + pm[10]) / pm[14]; }
    clip.multiplyScalar(2.0 / clip.dot(q));
    pm[2] = clip.x; pm[6] = clip.y;
    if (ortho) { pm[10] = clip.z; pm[14] = clip.w - 1.0; }
    else { pm[10] = clip.z + 1.0; pm[14] = clip.w; }

    // render
    this.busy = true;
    this.mesh.visible = false;
    this.outer.visible = false;
    const hidden = this.reflectionHidden;
    for (let i = 0; i < hidden.length; i++) { this.hiddenState[i] = hidden[i].visible; hidden[i].visible = false; }
    const prevRT = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.rt);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, rc);
    renderer.xr.enabled = prevXr;
    renderer.shadowMap.autoUpdate = prevShadow;
    renderer.setRenderTarget(prevRT);
    const vp = (camera as THREE.ArrayCamera & { viewport?: THREE.Vector4 }).viewport;
    if (vp !== undefined) renderer.state.viewport(vp);
    for (let i = 0; i < hidden.length; i++) hidden[i].visible = this.hiddenState[i];
    this.outer.visible = true;
    this.mesh.visible = true;
    this.busy = false;
  }

  dispose() {
    this.rt.dispose();
    this.texture.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
    this.outer.geometry.dispose();
    (this.outer.material as THREE.Material).dispose();
  }
}
