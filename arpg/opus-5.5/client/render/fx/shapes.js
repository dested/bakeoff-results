// Pooled shader meshes: ground decals (telegraphs, rings, slashes, pools...), columns (beams/fire), spheres (bubbles/flashes).
// Output is premultiplied: rgb = emitted+covered colour, alpha = how much of the background is hidden (uAdd=1 -> pure additive).
import * as THREE from 'three';

const FOG_PARS = /* glsl */`
#ifdef USE_FOG
uniform vec3 fogColor;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear;
uniform float fogFar;
#endif
#endif
varying float vFogDepth;`;
const FOG_APPLY = /* glsl */`
#ifdef USE_FOG
#ifdef FOG_EXP2
  float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
#else
  float ff = smoothstep(fogNear, fogFar, vFogDepth);
#endif
  col = col * (1.0 - ff) + fogColor * ff * oa;
#endif`;

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), u.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * vn(p); p *= 2.03; a *= 0.5; } return v; }
uniform float uGain, uGov;
const float PI = 3.14159265;
float sq(float x){ return x * x; }
float wrapA(float a){ return mod(a + PI, 2.0 * PI) - PI; }`;

const DECAL_VS = /* glsl */`
varying vec2 vP;
varying float vFogDepth;
void main() {
  vP = vec2(position.x, position.z);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

// styles: 0 telegraph, 1 glow, 2 shockwave, 3 rune circle, 4 poison pool, 5 slash arc, 6 wind, 7 thorn/frost ring, 8 scorch, 9 crack(rect), 10 soft disc
const DECAL_FS = /* glsl */`
uniform float uStyle, uShape, uAlpha, uFill, uInner, uArc, uAng, uTime, uR, uLen, uW, uAdd, uSeed, uWrap;
uniform vec3 uColor, uColor2;
varying vec2 vP;
${FOG_PARS}
${NOISE}
void main() {
  vec3 col = vec3(0.0);
  float a = 0.0;          // coverage
  float r = length(vP);
  float ang = atan(vP.y, vP.x);
  int st = int(uStyle + 0.5);
  if (st == 0) {
    // telegraph
    float edgeD, prog, inside, front;
    if (uShape < 0.5) {
      float da = abs(wrapA(ang - uAng));
      inside = step(r, 1.0) * step(uInner, r) * step(da, uArc);
      edgeD = (1.0 - r) * uR;
      if (uInner > 0.001) edgeD = min(edgeD, (r - uInner) * uR);
      if (uArc < 3.1) edgeD = min(edgeD, (uArc - da) * max(r, 0.05) * uR);
      float pr = uInner + (1.0 - uInner) * uFill;
      prog = step(r, pr);
      front = exp(-sq((r - pr) * uR / 0.09)) * step(0.01, uFill) * step(uFill, 0.999);
    } else {
      float along = (vP.x + 1.0) * 0.5 * uLen;
      float across = abs(vP.y) * uW * 0.5;
      inside = step(abs(vP.x), 1.0) * step(abs(vP.y), 1.0);
      edgeD = min(min(along, uLen - along), uW * 0.5 - across);
      float pl = uFill * uLen;
      prog = step(along, pl);
      front = exp(-sq((along - pl) / 0.09)) * step(0.01, uFill) * step(uFill, 0.999);
    }
    float ed = max(edgeD, 0.0);
    float edge = exp(-sq(ed / 0.06)) + 0.3 * exp(-ed / 0.3);
    float stripes = 0.5 + 0.5 * sin((vP.x * uR + vP.y * uR) * 4.0 - uTime * 6.0);
    float fillA = 0.14 + 0.05 * stripes + prog * (0.22 + 0.1 * stripes);
    a = inside * clamp(fillA + edge * 0.7 + front * 0.6, 0.0, 1.0);
    col = inside * (uColor * (fillA * 0.55 + prog * 0.1) + uColor * edge * 0.9 + uColor2 * front * 1.1);
    a *= 0.85;
  } else if (st == 1) {
    float g = exp(-r * r * 4.0) * (1.0 - smoothstep(0.85, 1.0, r));
    a = g; col = uColor * g;
  } else if (st == 2) {
    float rw = uFill, th = max(uInner, 0.01);
    float d = r - rw;
    float prof = d > 0.0 ? exp(-sq(d / (th * 0.3))) : exp(-sq(d / th));
    float n = 0.65 + 0.7 * fbm(vec2(ang * 3.0 + uSeed, r * 6.0 - uTime * 2.0));
    prof *= n * step(r, 1.0);
    a = prof; col = mix(uColor2, uColor, clamp(prof * 1.3, 0.0, 1.0)) * prof;
  } else if (st == 3) {
    float rot = ang + uTime * 0.6;
    float ring1 = exp(-sq((r - 0.93) / 0.025));
    float ring2 = exp(-sq((r - 0.72) / 0.018));
    float band = step(0.76, r) * step(r, 0.89);
    float seg = fract(rot * 12.0 / (2.0 * PI));
    float glyph = band * step(0.18, seg) * step(seg, 0.82) * step(0.5, vn(vec2(floor(rot * 12.0 / (2.0 * PI)) * 3.1 + uSeed, floor(r * 40.0)))) * 0.55;
    float inner = exp(-r * r * 3.0) * 0.25 * uFill;
    float sweep = step(fract((ang + PI) / (2.0 * PI)), uFill);
    a = (ring1 + ring2 * 0.8 + glyph) * (0.35 + 0.65 * sweep) + inner;
    a *= step(r, 1.0);
    col = uColor * a + uColor2 * ring1 * 0.6;
  } else if (st == 4) {
    vec2 q = vP * 3.0;
    float n = fbm(q + vec2(uSeed, uTime * 0.25));
    float edgeN = 0.78 + 0.22 * fbm(vec2(ang * 2.0 + uSeed, 1.0));
    float m = 1.0 - smoothstep(edgeN - 0.12, edgeN, r);
    float cells = fbm(q * 2.2 - vec2(uTime * 0.4, uSeed));
    float bub = smoothstep(0.62, 0.7, cells) * (1.0 - smoothstep(0.7, 0.78, cells));
    float glow = smoothstep(0.45, 0.8, n);
    a = m * (0.55 + 0.25 * n);
    col = (uColor2 * (0.25 + 0.3 * n) + uColor * (glow * 1.2 + bub * 2.5)) * m;
  } else if (st == 5) {
    // slash arc: sweep from uAng by uArc (signed) - head at uFill; trail length uInner (radians)
    float s = uArc >= 0.0 ? 1.0 : -1.0;
    float u = wrapA(ang - uAng) * s;
    float head = uFill * abs(uArc);
    float behind;
    if (uWrap > 0.5) behind = mod(head - u, 2.0 * PI);
    else { if (u < -0.02) u += 2.0 * PI; behind = head - u; }
    float tr = max(uInner, 0.05);
    float tt = behind / tr; // 0 at the blade, 1 at the end of the trail
    float vis = step(0.0, tt) * (1.0 - smoothstep(0.75, 1.0, tt));
    float th = 0.55 * pow(max(1.0 - tt, 0.0), 0.9) * smoothstep(-0.01, 0.07, tt) + 0.03;
    float inr = 0.97 - th;
    float band = smoothstep(inr - 0.04, inr + 0.1, r) * (1.0 - smoothstep(0.955, 0.995, r));
    float grad = smoothstep(inr, 0.96, r);
    float edge = exp(-sq((r - 0.94) / 0.022)) * (1.0 - tt) * step(0.0, tt);
    float n = 0.7 + 0.6 * vn(vec2(r * 34.0, behind * 3.0 + uSeed));
    float k = vis * band * (0.2 + 0.8 * grad) * (1.0 - tt * 0.7) * n;
    float hot = vis * (edge + band * grad * exp(-tt * 7.0) * 0.5);
    a = clamp(k, 0.0, 1.0);
    col = uColor * k + uColor2 * hot;
  } else if (st == 6) {
    float da = abs(wrapA(ang - uAng));
    float sect = 1.0 - smoothstep(uArc * 0.75, uArc, da);
    float n = vn(vec2(ang * 18.0 + uSeed, r * 5.0 - uTime * 9.0));
    float streak = smoothstep(0.55, 0.95, n);
    float front = step(r, uFill) * smoothstep(uFill - 0.5, uFill, r);
    a = sect * front * (0.15 + streak * 0.7) * step(0.08, r);
    col = mix(uColor2, uColor, streak) * a;
  } else if (st == 7) {
    float n = fbm(vec2(ang * 4.0 + uSeed, r * 8.0 + uTime * 0.3));
    float rr = 0.78 + 0.12 * (n - 0.5);
    float ring = exp(-sq((r - rr) / 0.08));
    float spikes = pow(max(0.0, sin(ang * 13.0 + uSeed + n * 4.0)), 8.0) * smoothstep(0.45, 0.8, r) * (1.0 - smoothstep(0.8, 1.0, r));
    float fill = (1.0 - smoothstep(0.3, 0.9, r)) * 0.18;
    a = (ring + spikes * 0.8) * (0.5 + 0.6 * n) + fill;
    a *= step(r, 1.0);
    col = mix(uColor2, uColor, clamp(ring, 0.0, 1.0)) * a;
  } else if (st == 8) {
    float n = fbm(vP * 2.5 + uSeed);
    float m = 1.0 - smoothstep(0.55 + 0.3 * n, 0.95, r);
    float hot = smoothstep(0.55, 0.75, fbm(vP * 7.0 - uSeed)) * m * uFill;
    a = m * 0.85;
    col = uColor * hot * 3.0 + uColor2 * a;
  } else if (st == 9) {
    float along = (vP.x + 1.0) * 0.5;
    float off = (vn(vec2(along * uLen * 2.2, uSeed)) - 0.5) * 0.55 + (vn(vec2(along * uLen * 7.0, uSeed + 3.0)) - 0.5) * 0.25;
    float y = vP.y * uW * 0.5 - off;
    float br = (vn(vec2(along * uLen * 1.3, uSeed + 9.0)) - 0.5);
    float y2 = vP.y * uW * 0.5 - off - br * (fract(along * uLen * 0.7) * 1.5);
    float core = exp(-sq(y / 0.06)) + 0.6 * exp(-sq(y2 / 0.05)) * step(0.3, abs(br) * 2.0);
    float halo = exp(-sq(y / 0.45));
    float shown = step(along, uFill) * smoothstep(0.0, 0.04, along) * (1.0 - smoothstep(0.96, 1.0, along));
    a = (core + halo * 0.5) * shown;
    col = (uColor * core * 2.5 + uColor2 * halo) * shown;
    a = clamp(a, 0.0, 1.0) * 0.8;
  } else {
    float g = (1.0 - smoothstep(uInner, 1.0, r));
    a = g; col = uColor * g;
  }
  a *= uAlpha;
  col *= uAlpha * mix(1.0, uGain, uGov);
  float oa = a * (1.0 - uAdd);
  ${FOG_APPLY}
  gl_FragColor = vec4(clamp(col, 0.0, 40.0), clamp(oa, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const VOL_VS = /* glsl */`
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
varying vec3 vLP;
varying float vFogDepth;
void main() {
  vUv = uv;
  vLP = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

// column styles: 0 soft beam, 1 fire, 2 spiral, 3 heal beam (dense sparkle)
const COLUMN_FS = /* glsl */`
uniform float uStyle, uAlpha, uTime, uAdd, uFill, uSeed, uTop;
uniform vec3 uColor, uColor2;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vLP;
${FOG_PARS}
${NOISE}
void main() {
  float facing = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
  float y = vUv.y;
  int st = int(uStyle + 0.5);
  float a; vec3 col;
  if (st == 1) {
    float n = fbm(vec2(vUv.x * 6.0 + uSeed, y * 2.5 + uTime * 4.0));
    float n2 = fbm(vec2(vUv.x * 14.0 - uSeed, y * 7.0 + uTime * 8.0));
    float core = pow(facing, 1.2);
    float vf = smoothstep(0.0, 0.04, y) * (1.0 - smoothstep(uTop - 0.3, uTop, y));
    float flame = smoothstep(0.3, 0.8, n * 0.75 + n2 * 0.45 + core * 0.25);
    float base = 1.0 - smoothstep(0.0, 0.12, y);
    a = vf * core * (0.2 + 0.9 * flame + base * 0.6);
    col = mix(uColor, uColor2, smoothstep(0.55, 1.0, flame * core + base * 0.3)) * a;
  } else if (st == 2) {
    float s = sin((vUv.x * 4.0 + y * 3.0 - uTime * 2.5) * 6.2831);
    float vf = smoothstep(0.0, 0.08, y) * pow(max(1.0 - y, 0.0), 1.5);
    a = vf * (pow(facing, 1.2) * 0.45 + max(s, 0.0) * 0.5 * facing);
    col = mix(uColor, uColor2, max(s, 0.0)) * a;
  } else {
    float vf = smoothstep(0.0, 0.04, y) * pow(max(1.0 - y, 0.0), 1.2);
    float st2 = 0.8 + 0.2 * sin(y * 30.0 - uTime * 6.0 + vUv.x * 6.2831 * 2.0);
    float core = pow(facing, 2.2);
    a = vf * core * st2;
    col = mix(uColor, uColor2, pow(facing, 6.0)) * a;
  }
  a *= uAlpha; col *= uAlpha * mix(1.0, uGain, uGov);
  float oa = a * (1.0 - uAdd);
  ${FOG_APPLY}
  gl_FragColor = vec4(clamp(col, 0.0, 40.0), clamp(oa, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// sphere styles: 0 bubble, 1 flash (filled), 2 dark void (normal blend, glowing rim)
const SPHERE_FS = /* glsl */`
uniform float uStyle, uAlpha, uTime, uAdd, uFill, uPow, uSeed;
uniform vec3 uColor, uColor2;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vLP;
${FOG_PARS}
${NOISE}
void main() {
  float facing = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
  float rim = pow(max(1.0 - facing, 0.0), uPow);
  int st = int(uStyle + 0.5);
  float a; vec3 col;
  if (st == 0) {
    vec3 p = normalize(vLP);
    float hex = vn(vec2(atan(p.z, p.x) * 6.0, p.y * 8.0 + uTime * 0.6));
    float band = 0.5 + 0.5 * sin(p.y * 18.0 - uTime * 3.0);
    a = rim * (0.8 + 0.4 * hex) + 0.05 + 0.06 * band * rim;
    col = mix(uColor, uColor2, rim) * a;
  } else if (st == 1) {
    a = clamp(uFill * pow(facing, 1.5) + rim, 0.0, 1.0);
    col = mix(uColor2, uColor, rim) * (uFill * pow(facing, 1.5) * 1.5 + rim);
  } else {
    float n = fbm(vec2(atan(vLP.z, vLP.x) * 3.0 + uTime * 2.0, vLP.y * 3.0 - uTime));
    a = clamp(0.92 * pow(facing, 0.35) + rim, 0.0, 1.0);
    col = uColor * (1.0 - rim) * 0.2 + uColor2 * rim * (1.2 + n * 2.0);
  }
  a *= uAlpha; col *= uAlpha * mix(1.0, uGain, uGov);
  float oa = a * (1.0 - uAdd);
  ${FOG_APPLY}
  gl_FragColor = vec4(clamp(col, 0.0, 40.0), clamp(oa, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function baseUniforms(extra) {
  return THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uStyle: { value: 0 }, uAlpha: { value: 1 }, uTime: { value: 0 }, uAdd: { value: 1 }, uFill: { value: 0 }, uSeed: { value: 0 },
    uColor: { value: new THREE.Color(1, 1, 1) }, uColor2: { value: new THREE.Color(1, 1, 1) }, ...extra,
  }]);
}

function premulMat(uniforms, vs, fs, side = THREE.FrontSide) {
  return new THREE.ShaderMaterial({
    uniforms, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, depthTest: true, fog: true, side,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
}

export class ShapePool {
  constructor(root, gain) {
    this.root = root;
    this.gain = gain || { value: 1 };
    const dg = new THREE.PlaneGeometry(2, 2, 1, 1); dg.rotateX(-Math.PI / 2);
    const cg = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true); cg.translate(0, 0.5, 0);
    const sg = new THREE.SphereGeometry(1, 32, 20);
    this.defs = {
      decal: {
        geo: dg, order: 3,
        mat: () => premulMat(baseUniforms({ uShape: { value: 0 }, uInner: { value: 0 }, uArc: { value: Math.PI }, uAng: { value: 0 },
          uR: { value: 1 }, uLen: { value: 1 }, uW: { value: 1 }, uWrap: { value: 0 } }), DECAL_VS, DECAL_FS, THREE.DoubleSide),
      },
      column: {
        geo: cg, order: 7,
        mat: () => premulMat(baseUniforms({ uTop: { value: 1 } }), VOL_VS, COLUMN_FS, THREE.FrontSide),
      },
      sphere: {
        geo: sg, order: 6,
        mat: () => premulMat(baseUniforms({ uPow: { value: 2.5 } }), VOL_VS, SPHERE_FS, THREE.FrontSide),
      },
    };
    this.free = { decal: [], column: [], sphere: [] };
    this.live = new Set();
    for (let i = 0; i < 24; i++) this.release(this._make('decal'));
    for (let i = 0; i < 6; i++) { this.release(this._make('column')); this.release(this._make('sphere')); }
  }

  _make(type) {
    const d = this.defs[type];
    const mat = d.mat();
    mat.uniforms.uGain = this.gain;
    mat.uniforms.uGov = { value: 1 };
    const mesh = new THREE.Mesh(d.geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = d.order;
    mesh.visible = false;
    this.root.add(mesh);
    return { type, mesh, u: mat.uniforms };
  }

  acquire(type) {
    const it = this.free[type].pop() || this._make(type);
    const m = it.mesh, u = it.u;
    m.visible = true;
    m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);
    u.uAlpha.value = 1; u.uFill.value = 0; u.uAdd.value = 1; u.uStyle.value = 0; u.uSeed.value = Math.random() * 50;
    u.uColor.value.setRGB(1, 1, 1); u.uColor2.value.setRGB(1, 1, 1); u.uGov.value = 1;
    if (type === 'decal') { u.uShape.value = 0; u.uInner.value = 0; u.uArc.value = Math.PI; u.uAng.value = 0; u.uR.value = 1; u.uLen.value = 1; u.uW.value = 1; u.uWrap.value = 0; }
    if (type === 'sphere') u.uPow.value = 2.5;
    if (type === 'column') u.uTop.value = 1;
    this.live.add(it);
    return it;
  }

  release(it) {
    it.mesh.visible = false;
    this.live.delete(it);
    this.free[it.type].push(it);
  }

  setTime(t) {
    for (const it of this.live) it.u.uTime.value = t;
  }
}
