// HDR post pipeline: MSAA half-float scene → round-bokeh DOF → progressive bloom → filmic
// tone map → FXAA, grain and dither to the screen. Every pass is a RawShaderMaterial, so the
// programs never depend on scene lights and are compiled exactly once.
import * as THREE from 'three';

const VERT = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const HEAD = /* glsl */ `
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 o;
// Explicit level: implicit derivatives inside loops make D3D compilers unroll them.
vec4 tex(sampler2D t, vec2 p) { return textureLod(t, p, 0.0); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 clean(vec3 c, float lim) { // drops NaN/Inf, keeps the hue when limiting
  float m = max(c.r, max(c.g, c.b));
  if (!(m < 1e6) || !(c.r + c.g + c.b > -1e6)) return vec3(0.0);
  return max(c, 0.0) * min(1.0, lim / max(m, 1e-4));
}
`;

// 13-tap downsample (Jimenez 2014); the first level also thresholds and tames fireflies.
const DOWN = HEAD + /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; uniform vec4 uKnee; uniform float uFirst; uniform float uGain;
vec3 pre(vec3 c) {
  c = clean(c, 48.0) * uGain;
  float b = max(c.r, max(c.g, c.b));
  float s = clamp(b - uKnee.x + uKnee.y, 0.0, 2.0 * uKnee.y);
  s = s * s / (4.0 * uKnee.y + 1e-4);
  return c * max(s, b - uKnee.x) / max(b, 1e-4);
}
vec3 T(vec2 d) { vec3 c = tex(tMap, vUv + d * uTexel).rgb; return uFirst > 0.5 ? pre(c) : c; }
float kw(vec3 c) { return 1.0 / (1.0 + luma(c)); }
void main() {
  vec3 a = T(vec2(-2, 2)), b = T(vec2(0, 2)), c = T(vec2(2, 2));
  vec3 d = T(vec2(-2, 0)), e = T(vec2(0)), f = T(vec2(2, 0));
  vec3 g = T(vec2(-2, -2)), h = T(vec2(0, -2)), i = T(vec2(2, -2));
  vec3 j = T(vec2(-1, 1)), k = T(vec2(1, 1)), l = T(vec2(-1, -1)), m = T(vec2(1, -1));
  if (uFirst > 0.5) {
    vec3 q0 = (j + k + l + m) * 0.25, q1 = (a + b + d + e) * 0.25, q2 = (b + c + e + f) * 0.25;
    vec3 q3 = (d + e + g + h) * 0.25, q4 = (e + f + h + i) * 0.25;
    float w0 = 0.5 * kw(q0), w1 = 0.125 * kw(q1), w2 = 0.125 * kw(q2), w3 = 0.125 * kw(q3), w4 = 0.125 * kw(q4);
    o = vec4((q0 * w0 + q1 * w1 + q2 * w2 + q3 * w3 + q4 * w4) / (w0 + w1 + w2 + w3 + w4), 1.0);
  } else {
    o = vec4(e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125, 1.0);
  }
}`;

// 9-tap tent upsample, mixed with the same-size down level.
const UP = HEAD + /* glsl */ `
uniform sampler2D tMap; uniform sampler2D tBase; uniform vec2 uTexel; uniform vec2 uMix;
void main() {
  vec4 d = uTexel.xyxy * vec4(1.0, 1.0, -1.0, 0.0);
  vec3 s = tex(tMap, vUv - d.xy).rgb + tex(tMap, vUv - d.wy).rgb * 2.0 + tex(tMap, vUv - d.zy).rgb
    + tex(tMap, vUv + d.zw).rgb * 2.0 + tex(tMap, vUv).rgb * 4.0 + tex(tMap, vUv + d.xw).rgb * 2.0
    + tex(tMap, vUv + d.zy).rgb + tex(tMap, vUv + d.wy).rgb * 2.0 + tex(tMap, vUv + d.xy).rgb;
  o = vec4(tex(tBase, vUv).rgb * uMix.x + s / 16.0 * uMix.y, 1.0);
}`;

const COC = /* glsl */ `
uniform sampler2D tDepth; uniform vec4 uCam; // near, far, focus, reversed
uniform vec2 uCoc;                           // gain and limit, in full-res pixels
float cocAt(vec2 uv) {
  float d = tex(tDepth, uv).r;
  if (uCam.w > 0.5) d = 1.0 - d;
  float z = uCam.x * uCam.y / (uCam.y - d * (uCam.y - uCam.x));
  return clamp(uCoc.x * (1.0 - uCam.z / z), -uCoc.y, uCoc.y);
}`;

// Half-res colour + signed CoC (far > 0). Near blur wins so foreground edges stay soft.
const DOF_PRE = HEAD + COC + /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel;
void main() {
  vec4 d = uTexel.xyxy * vec4(-0.5, -0.5, 0.5, 0.5);
  vec2 p0 = vUv + d.xy, p1 = vUv + d.zy, p2 = vUv + d.xw, p3 = vUv + d.zw;
  vec3 a = clean(tex(tMap, p0).rgb, 40.0), b = clean(tex(tMap, p1).rgb, 40.0);
  vec3 c = clean(tex(tMap, p2).rgb, 40.0), e = clean(tex(tMap, p3).rgb, 40.0);
  vec4 k = vec4(cocAt(p0), cocAt(p1), cocAt(p2), cocAt(p3));
  float mn = min(min(k.x, k.y), min(k.z, k.w)), mx = max(max(k.x, k.y), max(k.z, k.w));
  float coc = -mn > mx ? mn : mx;
  vec4 w = abs(k) / uCoc.y + 0.02; // in-focus texels hardly leak into the blur
  w /= (1.0 + 0.12 * vec4(luma(a), luma(b), luma(c), luma(e)));
  vec3 col = (a * w.x + b * w.y + c * w.z + e * w.w) / (w.x + w.y + w.z + w.w);
  o = vec4(col * smoothstep(0.0, 2.0, abs(coc)), coc * 0.5);
}`;

// Golden-angle disc gather, far and near layers in one loop (after Keijiro Takahashi's Kino Bokeh).
const DOF_BLUR = HEAD + /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; uniform float uMax;
void main() {
  vec4 c0 = tex(tMap, vUv);
  vec4 bg = vec4(0.0), fg = vec4(0.0);
  vec2 dir = vec2(1.0, 0.0);
  const mat2 R = mat2(-0.73736888, 0.67549029, -0.67549029, -0.73736888);
  for (int i = 0; i < TAPS; i++) {
    float r = sqrt((float(i) + 0.5) / float(TAPS));
    dir = R * dir;
    vec4 s = tex(tMap, vUv + dir * r * uMax * uTexel);
    float dist = r * uMax;
    float rim = 0.85 + 0.35 * r * r; // a little brighter toward the rim, like a real lens
    float bw = clamp(max(min(c0.a, s.a), 0.0) - dist + 1.5, 0.0, 1.5) / 1.5;
    float fw = clamp(-s.a - dist + 1.5, 0.0, 1.5) / 1.5 * step(0.75, -s.a);
    bg += vec4(s.rgb, 1.0) * bw * rim;
    fg += vec4(s.rgb, 1.0) * fw * rim;
  }
  bg.rgb /= bg.a + step(bg.a, 0.0);
  fg.rgb /= fg.a + step(fg.a, 0.0);
  float a = clamp(fg.a * 3.14159 / float(TAPS), 0.0, 1.0);
  o = vec4(mix(bg.rgb, fg.rgb, a), a);
}`;

const DOF_TENT = HEAD + /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel;
void main() {
  vec4 d = uTexel.xyxy * vec4(0.5, 0.5, -0.5, 0.0);
  o = (tex(tMap, vUv - d.xy) + tex(tMap, vUv - d.zy) + tex(tMap, vUv + d.zy) + tex(tMap, vUv + d.xy)) * 0.25;
}`;

const DOF_MIX = HEAD + COC + /* glsl */ `
uniform sampler2D tMap; uniform sampler2D tBlur;
void main() {
  vec3 c = clean(tex(tMap, vUv).rgb, 200.0);
  vec4 b = tex(tBlur, vUv);
  float f = smoothstep(1.2, 3.6, cocAt(vUv));
  o = vec4(mix(c, b.rgb, f + b.a - f * b.a), 1.0);
}`;

const GRADE = HEAD + /* glsl */ `
uniform sampler2D tMap; uniform sampler2D tBloom; uniform vec2 uRes;
uniform float uBloom, uExposure, uVignette, uAberration, uSaturation, uFade, uFlash, uGain;
float curve(float x) { return clamp(x * (2.36 * x + 0.035) / (x * (2.30 * x + 0.66) + 0.16), 0.0, 1.0); }
vec3 curve3(vec3 x) { return vec3(curve(x.r), curve(x.g), curve(x.b)); }
vec3 film(vec3 x) {
  float p = max(x.r, max(x.g, x.b));
  if (p < 1e-5) return vec3(0.0);
  // Half of the result keeps the hue and saturation exactly, half is a per-channel film
  // response. Only real overexposure walks toward white.
  vec3 q = x / p;
  float tp = curve(p);
  float lo = min(q.r, min(q.g, q.b));
  float white = 1.0 - 1.0 / (1.0 + 0.055 * max(p - 1.2, 0.0));
  // Linear mixes of blue and white read as purple (Abney); bend that path over cyan.
  float blue = clamp((q.b - max(q.r, q.g)) * 1.4, 0.0, 1.0);
  vec3 toward = mix(vec3(1.0), vec3(0.70, 1.0, 1.0), blue);
  vec3 keep = mix(q, toward, white) * tp;
  vec3 pc = curve3(x);
  pc.g += blue * (1.0 - q.g) * 0.10 * smoothstep(0.7, 5.0, p) * pc.b;
  return mix(pc, keep, 0.55 - 0.15 * lo);
}
vec3 toSRGB(vec3 c) { return mix(1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, c * 12.92, step(c, vec3(0.0031308))); }
void main() {
  vec2 q = vUv - 0.5;
  float asp = uRes.x / uRes.y;
  float r2 = dot(q * vec2(asp, 1.0), q * vec2(asp, 1.0));
  vec3 c;
  if (uAberration > 0.0) {
    vec2 s = q * r2 * uAberration * 0.007;
    c = vec3(tex(tMap, vUv + s).r, tex(tMap, vUv).g, tex(tMap, vUv - s).b);
  } else c = tex(tMap, vUv).rgb;
  c = clean(c, 400.0) * uGain;
  c += tex(tBloom, vUv).rgb * uBloom;
  c *= uExposure;
  float v = 1.0 / (1.0 + r2 * uVignette * 1.15);
  c *= v * v;
  c += uFlash * vec3(1.0, 0.95, 0.88) * (1.1 - 0.5 * r2);
  c *= 1.0 - uFade;
  c = film(c);
  float l = luma(c);
  c = clamp(mix(vec3(l), c, uSaturation), 0.0, 1.0);
  c = toSRGB(c);
  o = vec4(c, dot(c, vec3(0.299, 0.587, 0.114)));
}`;

// FXAA 3.11-style edge search on the graded image: MSAA cannot fix chrome glints that are far
// above 1.0, this does. Then grain and triangular dither.
const FINAL = HEAD + /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; uniform float uGrain, uTime, uFxaa;
float L(vec2 p) { return tex(tMap, p).a; }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 fxaa() {
  vec2 px = uTexel;
  float M = L(vUv), N = L(vUv + vec2(0, px.y)), S = L(vUv - vec2(0, px.y)), E = L(vUv + vec2(px.x, 0)), W = L(vUv - vec2(px.x, 0));
  float mx = max(M, max(max(N, S), max(E, W))), mn = min(M, min(min(N, S), min(E, W))), rg = mx - mn;
  if (rg < max(0.045, mx * 0.14)) return tex(tMap, vUv).rgb;
  float NW = L(vUv + px * vec2(-1, 1)), NE = L(vUv + px), SW = L(vUv - px), SE = L(vUv + px * vec2(1, -1));
  float eh = abs(NW + SW - 2.0 * W) + 2.0 * abs(N + S - 2.0 * M) + abs(NE + SE - 2.0 * E);
  float ev = abs(NW + NE - 2.0 * N) + 2.0 * abs(W + E - 2.0 * M) + abs(SW + SE - 2.0 * S);
  bool hz = eh >= ev;
  float a = hz ? S : W, b = hz ? N : E;
  float ga = abs(a - M), gb = abs(b - M);
  float st = hz ? px.y : px.x, la;
  if (ga >= gb) { st = -st; la = 0.5 * (a + M); } else la = 0.5 * (b + M);
  float gs = 0.25 * max(ga, gb);
  vec2 p = vUv + (hz ? vec2(0, st * 0.5) : vec2(st * 0.5, 0));
  vec2 of = hz ? vec2(px.x, 0) : vec2(0, px.y);
  vec2 p1 = p - of, p2 = p + of;
  float e1 = L(p1) - la, e2 = L(p2) - la;
  bool r1 = abs(e1) >= gs, r2 = abs(e2) >= gs;
  float q = 1.0;
  for (int i = 0; i < 9 && !(r1 && r2); i++) {
    q = i < 4 ? 1.0 : (i < 7 ? 2.0 : 4.0);
    if (!r1) { p1 -= of * q; e1 = L(p1) - la; r1 = abs(e1) >= gs; }
    if (!r2) { p2 += of * q; e2 = L(p2) - la; r2 = abs(e2) >= gs; }
  }
  float d1 = hz ? vUv.x - p1.x : vUv.y - p1.y, d2 = hz ? p2.x - vUv.x : p2.y - vUv.y;
  bool c1 = d1 < d2;
  bool ok = ((c1 ? e1 : e2) < 0.0) != (M < la);
  float of1 = ok ? 0.5 - min(d1, d2) / (d1 + d2) : 0.0;
  float av = (2.0 * (N + S + E + W) + NW + NE + SW + SE) / 12.0;
  float sb = clamp(abs(av - M) / rg, 0.0, 1.0);
  sb = (3.0 - 2.0 * sb) * sb * sb;
  of1 = max(of1, sb * sb * 0.38);
  return tex(tMap, vUv + (hz ? vec2(0, of1 * st) : vec2(of1 * st, 0))).rgb;
}
void main() {
  vec3 c = uFxaa > 0.5 ? fxaa() : tex(tMap, vUv).rgb;
  vec2 p = gl_FragCoord.xy;
  float t = fract(uTime * 0.61803) * 251.0;
  if (uGrain > 0.0) {
    float l = dot(c, vec3(0.3, 0.59, 0.11));
    float g = h21(p + t) + h21(p * 0.73 + t * 1.7 + 9.0) - 1.0;
    c += g * uGrain * 0.06 * (0.25 + 0.75 * smoothstep(0.0, 0.25, l)) * (1.0 - 0.6 * l);
  }
  float d = h21(p + 17.0 + t) - h21(p + 71.0 + t);
  o = vec4(c + d / 255.0, 1.0);
}`;

type U = Record<string, THREE.IUniform>;
const u = (value: unknown): THREE.IUniform => ({ value });

export interface PostSettings {
  bloom: number; bloomThreshold: number; exposure: number; dofFocus: number; dofAmount: number;
  vignette: number; grain: number; aberration: number; saturation: number; fade: number; flash: number;
}

export class PostPipeline {
  settings: PostSettings = {
    bloom: 0.55, bloomThreshold: 0.9, exposure: 1, dofFocus: 14, dofAmount: 0,
    vignette: 0.45, grain: 0.35, aberration: 0.25, saturation: 1.06, fade: 0, flash: 0,
  };
  private q: 0 | 1 | 2 = 2;
  private w = 2; private h = 2;
  private sceneRT!: THREE.WebGLRenderTarget;
  private dofA: THREE.WebGLRenderTarget | null = null;
  private dofB: THREE.WebGLRenderTarget | null = null;
  private dofFull: THREE.WebGLRenderTarget | null = null;
  private down: THREE.WebGLRenderTarget[] = [];
  private up: THREE.WebGLRenderTarget[] = [];
  private ldr!: THREE.WebGLRenderTarget;
  private dirty = true;
  private time = 0;
  private fsScene = new THREE.Scene();
  private fsCam = new THREE.Camera();
  private quad: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private m: Record<'down' | 'up' | 'pre' | 'blur' | 'tent' | 'mix' | 'grade' | 'final', THREE.RawShaderMaterial>;
  private black: THREE.DataTexture;

  constructor(private renderer: THREE.WebGLRenderer) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(geo, new THREE.Material());
    this.quad.frustumCulled = false;
    this.fsScene.add(this.quad);
    this.fsScene.matrixWorldAutoUpdate = false;
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.black.needsUpdate = true;
    const mk = (frag: string, uniforms: U, defines?: Record<string, number>) => new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms, ...(defines && { defines }),
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    });
    const v2 = () => new THREE.Vector2(), v4 = () => new THREE.Vector4();
    this.m = {
      down: mk(DOWN, { tMap: u(null), uTexel: u(v2()), uKnee: u(v4()), uFirst: u(0), uGain: u(1) }),
      up: mk(UP, { tMap: u(null), tBase: u(null), uTexel: u(v2()), uMix: u(v2()) }),
      pre: mk(DOF_PRE, { tMap: u(null), tDepth: u(null), uTexel: u(v2()), uCam: u(v4()), uCoc: u(v2()) }),
      blur: mk(DOF_BLUR, { tMap: u(null), uTexel: u(v2()), uMax: u(1) }, { TAPS: 112 }),
      tent: mk(DOF_TENT, { tMap: u(null), uTexel: u(v2()) }),
      mix: mk(DOF_MIX, { tMap: u(null), tBlur: u(null), tDepth: u(null), uCam: u(v4()), uCoc: u(v2()) }),
      grade: mk(GRADE, {
        tMap: u(null), tBloom: u(null), uRes: u(v2()), uBloom: u(0), uExposure: u(1), uVignette: u(0),
        uAberration: u(0), uSaturation: u(1), uFade: u(0), uFlash: u(0), uGain: u(1),
      }),
      final: mk(FINAL, { tMap: u(null), uTexel: u(v2()), uGrain: u(0), uTime: u(0), uFxaa: u(1) }),
    };
    const s = renderer.getDrawingBufferSize(v2());
    this.w = Math.max(2, s.x); this.h = Math.max(2, s.y);
  }

  setSize(w: number, h: number, pixelRatio: number) {
    const W = Math.max(2, Math.round(w * pixelRatio)), H = Math.max(2, Math.round(h * pixelRatio));
    if (W === this.w && H === this.h) return;
    this.w = W; this.h = H; this.dirty = true;
  }

  setQuality(q: 0 | 1 | 2) { if (q !== this.q) { this.q = q; this.dirty = true; } }

  /** The target the scene is drawn into. Programs compiled while it is bound match the real frame. */
  get target() { this.ensure(); return this.sceneRT; }

  /** Compiles all scene and post programs up front (parallel where the driver can). */
  async compile(scene: THREE.Scene, camera: THREE.Camera) {
    const r = this.renderer;
    this.ensure();
    const prev = r.getRenderTarget();
    r.setRenderTarget(this.sceneRT);
    const jobs = [r.compileAsync(scene, camera)];
    for (const m of Object.values(this.m)) { this.quad.material = m; jobs.push(r.compileAsync(this.fsScene, this.fsCam)); }
    r.setRenderTarget(prev);
    await Promise.all(jobs);
  }

  private ensure() {
    if (!this.dirty && this.sceneRT) return;
    this.freeTargets();
    this.dirty = false;
    const { w, h, q } = this;
    const hdr = q > 0 && !!(this.renderer.extensions.has('EXT_color_buffer_float') || this.renderer.extensions.has('EXT_color_buffer_half_float'));
    const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const colorSpace = hdr ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    const rt = (W: number, H: number, o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(Math.max(1, W), Math.max(1, H), {
      type, colorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...o,
    });
    const depth = hdr ? { depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) } : {};
    this.sceneRT = rt(w, h, { depthBuffer: true, samples: q > 0 ? 4 : 0, ...depth });
    const levels = q === 0 ? 4 : 7;
    let W = w, H = h;
    for (let i = 0; i < levels; i++) {
      const div = q === 0 && i === 0 ? 4 : 2;
      W = Math.ceil(W / div); H = Math.ceil(H / div);
      if (Math.min(W, H) < 6) break;
      this.down.push(rt(W, H));
      this.up.push(rt(W, H));
    }
    this.up.pop()?.dispose();
    this.ldr = rt(w, h, { type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace });
    this.m.blur.defines = { TAPS: q === 2 ? 112 : 48 };
    this.m.blur.needsUpdate = true;
  }

  private pass(m: THREE.RawShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.fsScene, this.fsCam);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number) {
    this.ensure();
    const r = this.renderer, s = this.settings, { m, w, h } = this;
    this.time = (this.time + dt) % 1000;
    const autoClear = r.autoClear;
    r.autoClear = true;
    r.setRenderTarget(this.sceneRT);
    r.render(scene, camera);
    r.autoClear = false;
    const shadowAuto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;

    const hdr = this.sceneRT.texture.type === THREE.HalfFloatType;
    let src = this.sceneRT.texture;

    if (hdr && s.dofAmount > 0.004 && this.sceneRT.depthTexture) {
      const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
      if (!this.dofA) {
        const o: THREE.RenderTargetOptions = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false };
        this.dofA = new THREE.WebGLRenderTarget(hw, hh, o);
        this.dofB = new THREE.WebGLRenderTarget(hw, hh, o);
        this.dofFull = new THREE.WebGLRenderTarget(w, h, o);
      }
      const limit = h * 0.026, gain = h * 0.034 * s.dofAmount;
      const rev = (r.capabilities as { reversedDepthBuffer?: boolean }).reversedDepthBuffer ? 1 : 0;
      for (const x of [m.pre, m.mix]) {
        x.uniforms.tMap.value = src;
        x.uniforms.tDepth.value = this.sceneRT.depthTexture;
        x.uniforms.uCam.value.set(camera.near, camera.far, s.dofFocus, rev);
        x.uniforms.uCoc.value.set(gain, limit);
      }
      m.pre.uniforms.uTexel.value.set(1 / w, 1 / h);
      this.pass(m.pre, this.dofA);
      m.blur.uniforms.tMap.value = this.dofA.texture;
      m.blur.uniforms.uTexel.value.set(1 / hw, 1 / hh);
      m.blur.uniforms.uMax.value = Math.min(limit, gain * 1.6) * 0.5;
      this.pass(m.blur, this.dofB!);
      m.tent.uniforms.tMap.value = this.dofB!.texture;
      m.tent.uniforms.uTexel.value.set(1 / hw, 1 / hh);
      this.pass(m.tent, this.dofA);
      m.mix.uniforms.tBlur.value = this.dofA.texture;
      this.pass(m.mix, this.dofFull!);
      src = this.dofFull!.texture;
    }

    let bloomTex: THREE.Texture = this.black;
    if (s.bloom > 0 && this.down.length > 1) {
      const n = this.down.length;
      const th = hdr ? s.bloomThreshold : Math.min(s.bloomThreshold, 0.72);
      for (let i = 0; i < n; i++) {
        const from = i ? this.down[i - 1].texture : src;
        const fw = i ? this.down[i - 1].width : w, fh = i ? this.down[i - 1].height : h;
        m.down.uniforms.tMap.value = from;
        m.down.uniforms.uTexel.value.set(1 / fw, 1 / fh);
        m.down.uniforms.uFirst.value = i ? 0 : 1;
        m.down.uniforms.uKnee.value.set(th, Math.max(th * 0.6, 0.02), 0, 0);
        this.pass(m.down, this.down[i]);
      }
      // Each step keeps the result normalised, so `bloom` is the share of light that scatters.
      for (let i = n - 2; i >= 0; i--) {
        const low = i === n - 2 ? this.down[n - 1] : this.up[i + 1];
        m.up.uniforms.tMap.value = low.texture;
        m.up.uniforms.tBase.value = this.down[i].texture;
        m.up.uniforms.uTexel.value.set(1 / low.width, 1 / low.height);
        const wide = i === 0 ? 0.8 : 0.66;
        m.up.uniforms.uMix.value.set(1 - wide, wide);
        this.pass(m.up, this.up[i]);
      }
      bloomTex = this.up[0].texture;
    }

    const g = m.grade.uniforms;
    g.tMap.value = src; g.tBloom.value = bloomTex; g.uRes.value.set(w, h);
    g.uBloom.value = s.bloom; g.uExposure.value = s.exposure; g.uVignette.value = s.vignette;
    g.uAberration.value = this.q === 0 ? 0 : s.aberration; g.uSaturation.value = s.saturation;
    g.uFade.value = s.fade; g.uFlash.value = s.flash;
    this.pass(m.grade, this.ldr);
    const f = m.final.uniforms;
    f.tMap.value = this.ldr.texture; f.uTexel.value.set(1 / w, 1 / h); f.uGrain.value = s.grain; f.uTime.value = this.time; f.uFxaa.value = 1;
    this.pass(m.final, null);

    r.autoClear = autoClear;
    r.shadowMap.autoUpdate = shadowAuto;
  }

  private freeTargets() {
    this.sceneRT?.depthTexture?.dispose();
    this.sceneRT?.dispose();
    this.ldr?.dispose();
    for (const t of [...this.down, ...this.up, this.dofA, this.dofB, this.dofFull]) t?.dispose();
    this.down = []; this.up = []; this.dofA = this.dofB = this.dofFull = null;
  }

  dispose() {
    this.freeTargets();
    for (const x of Object.values(this.m)) x.dispose();
    this.quad.geometry.dispose();
    this.black.dispose();
  }
}
