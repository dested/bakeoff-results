// GPU-instanced crowd: thousands of low-poly fans posed entirely in the vertex shader, plus camera flashes.
import * as THREE from 'three';
import type { TeamDef } from '../../sim/types';
import { BOWL, bowlPerimeter, bowlPointAt, lowerTreadH, upperTreadH } from './layout';
import { GeoBuilder, rng } from './util';

export interface Seat { x: number; y: number; z: number; yaw: number; zone: number; }
// zones: 0 courtside, 1 lower bowl, 2 upper bowl, 3 officials

function yawToward(nx: number, nz: number, x: number, z: number): number {
  // inward normal blended toward the centre of the court
  const l = Math.hypot(x, z) || 1;
  const fx = -nx * 0.7 - (x / l) * 0.3;
  const fz = -nz * 0.7 - (z / l) * 0.3;
  return Math.atan2(fx, fz);
}

function isAisle(x: number, z: number, nx: number, nz: number, d: number): boolean {
  const hw = 0.5;
  if (Math.abs(nz) > 0.999) {
    for (const ax of [-13.2, -6.3, 6.3, 13.2]) if (Math.abs(x - ax) < hw) return true;
    return false;
  }
  if (Math.abs(nx) > 0.999) {
    for (const az of [-3.6, 3.6]) if (Math.abs(z - az) < hw) return true;
    return false;
  }
  // corners: aisle on the diagonal
  const a = Math.atan2(nz, nx);
  const r = BOWL.RC + d;
  for (const m of [Math.PI / 4, 3 * Math.PI / 4, -Math.PI / 4, -3 * Math.PI / 4]) {
    let da = a - m;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    if (Math.abs(da) * r < hw) return true;
  }
  return false;
}

export function layoutSeats(): { near: Seat[]; far: Seat[] } {
  const near: Seat[] = [];
  const far: Seat[] = [];
  const R = rng(4242);
  const pitch = 0.56;
  // lower bowl
  for (let k = 0; k < BOWL.lowerRows; k++) {
    const d = k * BOWL.lowerDepth + 0.52;
    const y = lowerTreadH(k);
    const P = bowlPerimeter(d);
    const n = Math.floor(P / pitch);
    const off = R() * pitch;
    for (let i = 0; i < n; i++) {
      const p = bowlPointAt(d, (i * P) / n + off);
      if (p.z > BOWL.nearClipZ - 0.3) continue;
      if (isAisle(p.x, p.z, p.nx, p.nz, d)) continue;
      const j = (R() - 0.5) * 0.06;
      near.push({ x: p.x + p.nz * j, y, z: p.z - p.nx * j, yaw: yawToward(p.nx, p.nz, p.x, p.z) + (R() - 0.5) * 0.25, zone: 1 });
    }
  }
  // upper bowl
  for (let k = 0; k < BOWL.upperRows; k++) {
    const d = BOWL.upperD0 + k * BOWL.upperDepth + 0.48;
    const y = upperTreadH(k);
    const P = bowlPerimeter(d);
    const n = Math.floor(P / pitch);
    const off = R() * pitch;
    for (let i = 0; i < n; i++) {
      const p = bowlPointAt(d, (i * P) / n + off);
      if (isAisle(p.x, p.z, p.nx, p.nz, d)) continue;
      far.push({ x: p.x, y, z: p.z, yaw: yawToward(p.nx, p.nz, p.x, p.z) + (R() - 0.5) * 0.2, zone: 2 });
    }
  }
  // courtside (floor level, on chairs)
  for (const side of [-1, 1]) {
    // far side only: the camera side stays clear so the broadcast camera sees the near sideline
    for (let row = 0; row < (side < 0 ? 2 : 0); row++) {
      const z = side * (10.2 + row * 0.8);
      const y = row * 0.22;
      for (let x = -16.6; x <= 16.6; x += 0.64) {
        if (side < 0 && Math.abs(x) < 5.1) continue; // scorer's table
        near.push({ x: x + (R() - 0.5) * 0.08, y, z, yaw: (side < 0 ? 0 : Math.PI) + (R() - 0.5) * 0.3, zone: 0 });
      }
    }
    // baseline row behind the photographers
    for (let z = -10.4; z <= 10.4; z += 0.64) {
      if (Math.abs(z) < 1.5) continue;
      near.push({ x: side * 18.05, y: 0, z, yaw: (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (R() - 0.5) * 0.3, zone: 0 });
    }
  }
  // officials at the scorer's table
  for (let i = -3; i <= 3; i++) near.push({ x: i * 1.15, y: 0, z: -10.35, yaw: (R() - 0.5) * 0.2, zone: 3 });
  return { near, far };
}

// ---------------------------------------------------------------------------------------------
// Fan geometry (parts posed in the shader)
// parts: 0 thigh, 1 shin, 2 torso, 3 head, 4 arm L, 5 arm R, 6 sign, 7 foam finger
// mats : 0 shirt, 1 skin, 2 pants, 3 hair, 4 sign face, 5 cardboard, 6 shoe, 7 foam finger
// ---------------------------------------------------------------------------------------------
function fanGeometry(detail: boolean): THREE.BufferGeometry {
  const b = new GeoBuilder().defineAttr('aPart', 1).defineAttr('aMat', 1);
  const P = (part: number, mat: number) => b.attr('aPart', part).attr('aMat', mat);
  if (detail) {
    P(0, 2); b.box(0, -0.225, 0.0, 0.34, 0.45, 0.2);
    P(1, 2); b.box(0, -0.2, 0, 0.3, 0.42, 0.15);
    P(1, 6); b.box(0, -0.42, 0.05, 0.32, 0.07, 0.26);
  }
  P(2, 0); b.box(0, 0.29, 0, 0.42, 0.58, 0.24);
  P(3, 1); b.box(0, 0.17, 0.01, 0.2, 0.25, 0.22);
  if (detail) { P(3, 1); b.box(0, 0.02, 0, 0.1, 0.08, 0.1); }
  P(3, 3); b.box(0, 0.275, -0.01, 0.215, 0.08, 0.235);
  P(3, 3); b.box(0, 0.19, -0.105, 0.215, 0.18, 0.04);
  for (const part of [4, 5]) {
    if (detail) {
      P(part, 0); b.box(0, -0.12, 0, 0.125, 0.27, 0.125);
      P(part, 1); b.box(0, -0.42, 0, 0.1, 0.36, 0.1);
    } else {
      P(part, 0); b.box(0, -0.29, 0, 0.12, 0.6, 0.12);
    }
  }
  if (detail) {
    P(6, 4); b.quad([-0.36, -0.23, 0.012], [0.36, -0.23, 0.012], [0.36, 0.23, 0.012], [-0.36, 0.23, 0.012], [0, 0, 1]);
    P(6, 5); b.quad([-0.36, -0.23, -0.004], [0.36, -0.23, -0.004], [0.36, 0.23, -0.004], [-0.36, 0.23, -0.004], [0, 0, -1]);
    P(7, 7); b.box(0, -0.68, 0, 0.16, 0.2, 0.09);
    P(7, 7); b.box(0, -0.9, 0, 0.055, 0.26, 0.055);
  }
  const g = b.build();
  g.deleteAttribute('color');
  return g;
}

const VERT = /* glsl */`
attribute float aPart;
attribute float aMat;
attribute vec4 iPos;
attribute vec4 iShirt;
attribute vec4 iSkin;
attribute vec4 iHair;
attribute vec4 iRand;
uniform float uTime;
uniform float uEx;
uniform vec2 uSide;
uniform vec3 uFocus;
uniform float uLight;
uniform float uSweep;
uniform vec3 uFingerA;
uniform vec3 uFingerB;
uniform vec3 uCam;
varying vec3 vCol;
varying vec2 vUv;
varying float vSign;

mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }

void main() {
  float seed = iRand.x;
  float t = uTime;
  float ph = seed * 6.2831853;
  // ---- excitement for this fan (global + section eruption behind a hoop)
  float sideE = iPos.x > 0.0 ? uSide.x : uSide.y;
  float sideMask = smoothstep(9.0, 16.5, abs(iPos.x));
  float ex = max(uEx, sideE * sideMask);
  ex = clamp(ex + (fract(seed * 7.13) - 0.5) * 0.14, 0.0, 1.0);
  // fans close to the camera vanish (replay / crowd cameras)
  vec3 dcam = iPos.xyz + vec3(0.0, 1.0, 0.0) - uCam;
  if (dot(dcam, dcam) < 4.0) { vCol = vec3(0.0); vUv = vec2(0.0); vSign = 0.0; gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
  // camera-side fans must not hide the near sideline: they stay low when they would cross the sight line
  float signOk = 1.0;
  float upOk = 1.0;
  if (iPos.z > 8.0 && uCam.z > iPos.z + 0.3) {
    // sight line from the camera to a point just inside the near sideline
    float yl = uCam.y * (iPos.z - 7.3) / max(uCam.z - 7.3, 0.1);
    float rel = yl - 0.12 - iPos.y;
    float exMax = 0.12 + 0.48 * smoothstep(1.85, 2.05, rel) + 0.4 * smoothstep(2.4, 2.65, rel);
    ex = min(ex, exMax);
    signOk = smoothstep(2.5, 2.8, rel);
    upOk = smoothstep(2.1, 2.6, rel);
  }
  float stand = smoothstep(iRand.y - 0.07, iRand.y + 0.07, ex);
  float jumpA = smoothstep(0.74, 0.96, ex);
  float clapA = smoothstep(0.22, 0.5, ex);
  float beh = iRand.z;
  float prop = iShirt.w;
  float isSign = (prop > 0.5 && prop < 1.5) ? 1.0 : 0.0;
  float isFinger = prop > 1.5 ? 1.0 : 0.0;

  float jf = 1.6 + fract(seed * 3.7) * 0.7;
  float jph = t * jf * 3.14159 + ph;
  float jump = jumpA * stand * 0.3 * abs(sin(jph));
  float clapPh = t * (10.5 + fract(seed * 5.3) * 4.0) + ph;
  float clap = clapA * (1.0 - jumpA);
  float bob = stand * clap * 0.03 * sin(clapPh);
  float hipY = mix(0.47, 0.93, stand) + jump + bob;
  vec3 hip = vec3(0.0, hipY, mix(-0.07, 0.0, stand));
  float idle = 1.0 - clapA;
  float sway = 0.05 * sin(t * (0.5 + seed * 0.6) + ph) * (0.4 + idle) + jumpA * 0.06 * sin(jph * 0.5);
  float lean = mix(-0.14, 0.06, stand) + clap * 0.06 + jumpA * 0.08 * sin(jph * 2.0);
  mat3 Rt = rotZ(sway) * rotX(lean);

  // ---- arms
  float pitchL = mix(0.55, 0.12, stand), pitchR = pitchL;
  float inL = 0.18, inR = 0.18, sprL = 0.0, sprR = 0.0;
  float clapIn = 0.3 + 0.15 * sin(clapPh);
  if (beh < 0.6) {
    pitchL = mix(pitchL, 1.25, clap); pitchR = pitchL;
    inL = mix(inL, clapIn, clap); inR = inL;
  } else if (beh < 0.82) {
    pitchR = mix(pitchR, 2.45 + 0.45 * sin(clapPh * 0.5), clap); sprR = 0.12 * clap;
    pitchL = mix(pitchL, 0.45, clap);
  } else {
    float w = sin(clapPh * 0.33);
    pitchL = mix(pitchL, 2.65, clap); pitchR = pitchL;
    sprL = clap * (0.35 + 0.3 * w); sprR = clap * (0.35 - 0.3 * w);
  }
  float up = jumpA * stand;
  pitchL = mix(pitchL, 2.8 + 0.18 * sin(jph), up); pitchR = mix(pitchR, 2.8 + 0.18 * sin(jph + 0.7), up);
  sprL = mix(sprL, 0.38, up); sprR = mix(sprR, 0.38, up);
  inL = mix(inL, 0.0, up); inR = mix(inR, 0.0, up);
  float raise = stand * signOk;
  if (isSign > 0.5) {
    pitchL = mix(0.95, 2.9, raise); pitchR = pitchL;
    inL = mix(0.3, 0.12, raise); inR = inL; sprL = 0.0; sprR = 0.0;
  }
  if (isFinger > 0.5) {
    pitchR = mix(1.1, 2.55 + 0.3 * sin(clapPh * 0.5), max(stand, clapA)); sprR = 0.08; inR = 0.0;
  }
  float pitchMax = mix(1.3, 3.3, upOk);
  isFinger *= upOk;
  pitchL = min(pitchL, pitchMax); pitchR = min(pitchR, pitchMax);
  mat3 RaL = Rt * rotZ(sprL) * rotY(inL) * rotX(-pitchL);
  mat3 RaR = Rt * rotZ(-sprR) * rotY(-inR) * rotX(-pitchR);
  vec3 shL = hip + Rt * vec3(-0.27, 0.55, 0.0);
  vec3 shR = hip + Rt * vec3(0.27, 0.55, 0.0);

  // ---- head looks at the action
  vec3 dW = uFocus - (iPos.xyz + vec3(0.0, 1.2, 0.0));
  vec3 dL = rotY(-iPos.w) * dW;
  float hYaw = clamp(atan(dL.x, dL.z), -0.75, 0.75);
  float hPitch = clamp(atan(-dL.y, length(dL.xz)), -0.2, 0.5) + jumpA * 0.15 * sin(jph);

  // ---- pose the vertex
  vec3 p = position;
  vec3 n = normal;
  float thighP = mix(1.5708, 0.05, stand);
  if (aPart < 0.5) { mat3 R = rotX(-thighP); p = hip + R * p; n = R * n; }
  else if (aPart < 1.5) { p = hip + rotX(-thighP) * vec3(0.0, -0.45, 0.0) + p; }
  else if (aPart < 2.5) { p = hip + Rt * p; n = Rt * n; }
  else if (aPart < 3.5) { mat3 R = Rt * rotY(hYaw) * rotX(hPitch); p = hip + Rt * vec3(0.0, 0.6, 0.0) + R * p; n = R * n; }
  else if (aPart < 4.5) { p = shL + RaL * p; n = RaL * n; }
  else if (aPart < 5.5) { p = shR + RaR * p; n = RaR * n; }
  else if (aPart < 6.5) {
    vec3 c = hip + Rt * vec3(0.0, mix(0.42, 1.42, raise), mix(0.34, 0.1, raise));
    p = c + Rt * (p * isSign); n = Rt * n;
  } else { p = shR + RaR * (p * isFinger); n = RaR * n; }

  mat3 Ry = rotY(iPos.w);
  vec3 wp = iPos.xyz + Ry * p;
  vec3 wn = normalize(Ry * n);

  // ---- colour
  vec3 pants = mix(vec3(0.025, 0.03, 0.06), vec3(0.16, 0.13, 0.09), step(0.72, fract(seed * 11.3)));
  pants = mix(pants, vec3(0.08, 0.1, 0.2), step(0.85, fract(seed * 4.7)));
  vec3 shoe = mix(vec3(0.85), vec3(0.04), step(0.5, fract(seed * 2.9)));
  vec3 alb = iShirt.rgb;
  if (aMat > 0.5 && aMat < 1.5) alb = iSkin.rgb;
  else if (aMat > 1.5 && aMat < 2.5) alb = pants;
  else if (aMat > 2.5 && aMat < 3.5) alb = iHair.rgb;
  else if (aMat > 3.5 && aMat < 4.5) alb = vec3(1.0);
  else if (aMat > 4.5 && aMat < 5.5) alb = vec3(0.55, 0.5, 0.42);
  else if (aMat > 5.5 && aMat < 6.5) alb = shoe;
  else if (aMat > 6.5) alb = fract(seed * 5.1) < 0.6 ? uFingerA : uFingerB;
  vSign = (aMat > 3.5 && aMat < 4.5) ? 1.0 : 0.0;
  float si = iSkin.w;
  vUv = vec2((mod(si, 4.0) + uv.x) / 4.0, (3.0 - floor(si / 4.0) + uv.y) / 4.0);

  // ---- lighting: lit from the court lights, darker with distance / height
  vec3 toC = vec3(-iPos.x, 0.0, -iPos.z);
  float dC = length(toC);
  toC /= max(dC, 0.001);
  vec3 L = normalize(toC + vec3(0.0, 1.25, 0.0));
  float ndl = max(dot(wn, L), 0.0);
  float lit = 0.2 + 0.08 * wn.y + ndl * 0.9;
  float fall = mix(1.0, 0.3, smoothstep(10.0, 38.0, dC)) * mix(1.0, 0.42, smoothstep(3.0, 18.0, iPos.y)) * iHair.w;
  vec3 sweep = vec3(0.0);
  if (uSweep > 0.001) {
    float ang = atan(iPos.z, iPos.x);
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      float ca = t * (0.45 + 0.17 * fk) * (k == 1 ? -1.0 : 1.0) + fk * 2.1;
      float da = mod(ang - ca + 3.14159, 6.28318) - 3.14159;
      float hy = 6.0 + 4.0 * sin(t * 0.7 + fk * 1.7);
      float g = exp(-pow(da * dC / 3.2, 2.0) - pow((iPos.y - hy) / 3.0, 2.0));
      vec3 bc = k == 0 ? vec3(1.0, 0.2, 0.8) : (k == 1 ? vec3(0.2, 0.8, 1.0) : vec3(1.0, 0.85, 0.2));
      sweep += bc * g;
    }
    sweep *= uSweep * 0.9;
  }
  vCol = alb * (lit * fall * uLight + sweep);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const FRAG = /* glsl */`
uniform sampler2D uSigns;
varying vec3 vCol;
varying vec2 vUv;
varying float vSign;
void main() {
  vec3 c = vCol;
  if (vSign > 0.5) c *= texture2D(uSigns, vUv).rgb;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SKINS = ['#f3d2b8', '#e8b98f', '#d29a6a', '#b77b4f', '#9a6440', '#7b4a2e', '#5c3823', '#3f2618', '#c68642', '#f1c9a5'];
const HAIRS = ['#120c08', '#120c08', '#120c08', '#2a1a10', '#2a1a10', '#4a2e18', '#8a5a2a', '#d8b46a', '#a03a14', '#9a9a9a', '#d0d0d0'];
const RANDOM_SHIRTS = ['#f4f4f4', '#e6e6e6', '#d8d8d8', '#141414', '#1a1a20', '#26262c', '#5a5c62', '#8a8c90', '#1d2a4a', '#2c3e66',
  '#3a4a6a', '#5a1a22', '#7a2028', '#1e3a2a', '#3a5a3a', '#6a5a42', '#8a6a4a', '#b8a888', '#c42020', '#1f4fd6', '#ff7a00', '#6a2aa8',
  '#e05a8a', '#1a8aa0', '#d8c040']

export class Crowd {
  readonly near: THREE.Mesh;   // courtside + lower bowl (detailed fans, also reflected in the floor)
  readonly far: THREE.Mesh;    // upper bowl (simplified fans)
  readonly seats: Seat[];
  readonly material: THREE.ShaderMaterial;
  readonly signTex: THREE.CanvasTexture;
  readonly uniforms = {
    uTime: { value: 0 },
    uEx: { value: 0 },
    uSide: { value: new THREE.Vector2() },
    uFocus: { value: new THREE.Vector3(0, 1, 0) },
    uLight: { value: 1.0 },
    uSweep: { value: 0 },
    uFingerA: { value: new THREE.Color() },
    uFingerB: { value: new THREE.Color() },
    uSigns: { value: null as THREE.Texture | null },
    uCam: { value: new THREE.Vector3(0, 8, 18) },
  };
  private nearSeats: Seat[];
  private farSeats: Seat[];

  constructor(signCanvas: HTMLCanvasElement) {
    const { near, far } = layoutSeats();
    this.nearSeats = near; this.farSeats = far;
    this.seats = near.concat(far);
    this.signTex = new THREE.CanvasTexture(signCanvas);
    this.signTex.colorSpace = THREE.SRGBColorSpace;
    this.signTex.anisotropy = 4;
    this.uniforms.uSigns.value = this.signTex;
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG });
    this.near = this.makeMesh(fanGeometry(true), near, 'crowd-near');
    this.far = this.makeMesh(fanGeometry(false), far, 'crowd-far');
  }

  private makeMesh(base: THREE.BufferGeometry, seats: Seat[], name: string): THREE.Mesh {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.getAttribute(k));
    const n = seats.length;
    const pos = new Float32Array(n * 4);
    const rnd = new Float32Array(n * 4);
    const R = rng(n * 31 + 7);
    for (let i = 0; i < n; i++) {
      const s = seats[i];
      pos[i * 4] = s.x; pos[i * 4 + 1] = s.y; pos[i * 4 + 2] = s.z; pos[i * 4 + 3] = s.yaw;
      rnd[i * 4] = R();
      // stand threshold: officials never stand, courtside stand late
      rnd[i * 4 + 1] = s.zone === 3 ? 2.0 : 0.3 + R() * 0.4 + (s.zone === 0 ? 0.08 : 0);
      rnd[i * 4 + 2] = s.zone === 3 ? 0.0 : R();
      rnd[i * 4 + 3] = 0;
    }
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 4));
    g.setAttribute('iRand', new THREE.InstancedBufferAttribute(rnd, 4));
    g.setAttribute('iShirt', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('iSkin', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('iHair', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    g.instanceCount = n;
    const m = new THREE.Mesh(g, this.material);
    m.frustumCulled = false;
    m.name = name;
    return m;
  }

  /** (Re)assign shirt colours / props for the two teams. */
  paint(home: TeamDef, away: TeamDef) {
    const R = rng(1977);
    const c = new THREE.Color();
    const set = (arr: Float32Array, i: number, hex: string, k = 1) => {
      c.set(hex); arr[i * 4] = c.r * k; arr[i * 4 + 1] = c.g * k; arr[i * 4 + 2] = c.b * k;
    };
    const hp = home.colors.primary, hs = home.colors.secondary, ha = home.colors.accent;
    const ap = away.colors.primary, as = away.colors.secondary;
    for (const [mesh, seats] of [[this.near, this.nearSeats], [this.far, this.farSeats]] as [THREE.Mesh, Seat[]][]) {
      const g = mesh.geometry as THREE.InstancedBufferGeometry;
      const sh = (g.getAttribute('iShirt') as THREE.InstancedBufferAttribute).array as Float32Array;
      const sk = (g.getAttribute('iSkin') as THREE.InstancedBufferAttribute).array as Float32Array;
      const hr = (g.getAttribute('iHair') as THREE.InstancedBufferAttribute).array as Float32Array;
      for (let i = 0; i < seats.length; i++) {
        const s = seats[i];
        const student = s.zone === 1 && s.x < -18 && Math.abs(s.z) < 9;      // home student section
        const awayBlock = s.zone !== 3 && s.x > 13 && s.z < -9;               // travelling fans in one corner
        let shirt: string;
        const r = R();
        if (s.zone === 3) shirt = R() < 0.5 ? '#151515' : '#e8e8e8';
        else if (student) shirt = r < 0.82 ? hp : (r < 0.92 ? hs : '#ffffff');
        else if (awayBlock && r < 0.5) shirt = r < 0.38 ? ap : as;
        else if (r < 0.36) shirt = hp;
        else if (r < 0.46) shirt = hs;
        else if (r < 0.5) shirt = ha;
        else if (r < 0.6) shirt = ap;
        else if (r < 0.63) shirt = as;
        else shirt = RANDOM_SHIRTS[Math.floor(R() * RANDOM_SHIRTS.length)];
        set(sh, i, shirt, 0.72 + R() * 0.25);
        // props (only near fans have the geometry)
        const pr = R();
        sh[i * 4 + 3] = s.zone === 3 ? 0 : (pr < 0.055 ? 1 : (pr < 0.095 ? 2 : 0));
        set(sk, i, SKINS[Math.floor(R() * SKINS.length)], 0.9 + R() * 0.15);
        sk[i * 4 + 3] = Math.floor(R() * 16);
        // hair, or a cap in team colours
        const capR = R();
        set(hr, i, capR < 0.12 ? (R() < 0.7 ? hp : ap) : HAIRS[Math.floor(R() * HAIRS.length)]);
        // light factor: courtside brighter, per-fan variation
        hr[i * 4 + 3] = (s.zone === 0 || s.zone === 3 ? 1.12 : 1.0) * (0.85 + R() * 0.25);
      }
      g.getAttribute('iShirt').needsUpdate = true;
      g.getAttribute('iSkin').needsUpdate = true;
      g.getAttribute('iHair').needsUpdate = true;
    }
    this.uniforms.uFingerA.value.set(hp);
    this.uniforms.uFingerB.value.set(luma01(hs) > 0.15 ? hs : ha);
    this.signTex.needsUpdate = true;
  }

  /** Random fan head position (for flashes). */
  randomHead(r: number, out: THREE.Vector3): THREE.Vector3 {
    const s = this.seats[Math.min(this.seats.length - 1, Math.floor(r * this.seats.length))];
    return out.set(s.x + Math.sin(s.yaw) * 0.35, s.y + 1.75, s.z + Math.cos(s.yaw) * 0.35);
  }

  dispose() {
    this.near.geometry.dispose();
    this.far.geometry.dispose();
    this.material.dispose();
    this.signTex.dispose();
  }
}

function luma01(hex: string) {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

// ---------------------------------------------------------------------------------------------
// Camera flashes: a pool of additive point sprites with scheduled start times.
// ---------------------------------------------------------------------------------------------
const FLASH_N = 160;
export class Flashes {
  readonly points: THREE.Points;
  private data: Float32Array;
  private attr: THREE.BufferAttribute;
  private next = 0;
  private seed = 4242;
  readonly uniforms = { uTime: { value: 0 }, uScale: { value: 500 } };

  constructor() {
    this.data = new Float32Array(FLASH_N * 4);
    for (let i = 0; i < FLASH_N; i++) this.data[i * 4 + 3] = -1000;
    const g = new THREE.BufferGeometry();
    this.attr = new THREE.BufferAttribute(this.data, 4);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aFlash', this.attr);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLASH_N * 3), 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 aFlash;
        uniform float uTime;
        uniform float uScale;
        varying float vI;
        void main() {
          float age = uTime - aFlash.w;
          float I = (age < 0.0 || age > 0.4) ? 0.0 : exp(-age * 15.0) * (age < 0.01 ? age / 0.01 : 1.0);
          vI = I;
          vec4 mv = modelViewMatrix * vec4(aFlash.xyz, 1.0);
          gl_Position = projectionMatrix * mv;
          if (-mv.z < 3.0) I = 0.0;
          vI = I;
          gl_PointSize = I > 0.002 ? clamp(uScale * 1.5 / -mv.z, 3.0, 96.0) * (0.6 + 0.4 * I) : 0.0;
        }`,
      fragmentShader: /* glsl */`
        varying float vI;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d) * 2.0;
          float core = exp(-r * r * 18.0);
          float halo = exp(-r * 4.5) * 0.35;
          float rays = exp(-abs(d.x) * 60.0) * exp(-abs(d.y) * 5.0) + exp(-abs(d.y) * 60.0) * exp(-abs(d.x) * 5.0);
          float a = (core * 3.0 + halo + rays * 0.8) * vI;
          if (a < 0.003) discard;
          gl_FragColor = vec4(vec3(0.85, 0.92, 1.0) * a * 4.0, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.points.name = 'camera-flashes';
  }

  private rand() { this.seed = (this.seed * 9301 + 49297) % 233280; return this.seed / 233280; }

  /** Schedule one flash at p starting at time t0. */
  add(x: number, y: number, z: number, t0: number) {
    const i = this.next;
    this.next = (this.next + 1) % FLASH_N;
    const o = i * 4;
    this.data[o] = x; this.data[o + 1] = y; this.data[o + 2] = z; this.data[o + 3] = t0;
    this.attr.needsUpdate = true;
  }

  burst(intensity: number, now: number, pick: (r: number, out: THREE.Vector3) => THREE.Vector3, tmp: THREE.Vector3) {
    const n = Math.round(10 + Math.min(1.5, Math.max(0, intensity)) * 100);
    for (let k = 0; k < n; k++) {
      const u = this.rand();
      const t0 = now + Math.pow(u, 1.6) * 1.5;   // front-loaded over ~1.5 s
      pick(this.rand(), tmp);
      this.add(tmp.x, tmp.y, tmp.z, t0);
    }
  }

  get rnd() { return this.rand(); }

  update(time: number, scale: number) {
    this.uniforms.uTime.value = time;
    this.uniforms.uScale.value = scale;
  }

  dispose() { this.points.geometry.dispose(); (this.points.material as THREE.Material).dispose(); }
}
