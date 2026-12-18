// One basketball goal: padded stanchion, glass backboard (shatterable), bending rim, simulated net, shot clock, LED frame.
// Built in a local frame where +x points from the court towards the baseline; hoop 1 is that frame rotated by PI about y.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COURT } from '../../shared/consts.js';
import { makeCanvas, makeBackboardCanvas, canvasTexture, drawDigit } from './textures.js';
import { createNet, NET_N } from './net.js';

const BX = COURT.BOARD_X, RX = COURT.RIM_X, RY = COURT.RIM_Y;
const GLASS_T = 0.03;
const PAD_X = 13.0;
const BOARD_TOP = COURT.BOARD_Y0 + COURT.BOARD_H;
const BOARD_CY = COURT.BOARD_Y0 + COURT.BOARD_H / 2;

const STEEL = 0x232630;
// materials use vertex colours so each hoop part needs a single draw call
const steelMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.42 });
const padMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.0, roughness: 0.65 });
const rimMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.3, emissive: 0x3a1000, emissiveIntensity: 0.8 });
let shardGeoCache = null, dustGeoCache = null;

function box(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  return g;
}
const merged = (list) => mergeGeometries(list, false);
const colored = (geo, hex) => {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
};
/** Merge parts that carry a `color` attribute; remembers the vertex range of every part so it can be recoloured later. */
function mergeTagged(parts) {
  const ranges = [];
  let at = 0;
  for (const p of parts) { const n = p.attributes.position.count; ranges.push([at, n]); at += n; }
  return { geo: mergeGeometries(parts, false), ranges };
}
function recolor(geo, range, hex) {
  const c = new THREE.Color(hex), a = geo.attributes.color;
  for (let i = range[0]; i < range[0] + range[1]; i++) a.setXYZ(i, c.r, c.g, c.b);
  a.needsUpdate = true;
}

// ---- shard geometry (shared by both hoops) ---------------------------------------------------------------------------
// A non-uniform cracked-glass mesh: cells are tiny around the impact point (rim level, board centre) and grow towards the frame,
// so the burst reads as "smashed from the middle" instead of a uniform tile pattern.
const IMPACT_Y = 3.15;
function makeShardGeometry() {
  if (shardGeoCache) return shardGeoCache;
  const GX = 20, GY = 12, W = COURT.BOARD_W, H = COURT.BOARD_H;
  const Y0 = COURT.BOARD_Y0, Y1 = Y0 + H;
  let seed = 1234;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const warp = (s) => Math.sign(s) * Math.pow(Math.abs(s), 1.7);
  const zs = [], ys = [];
  for (let i = 0; i <= GX; i++) zs.push(warp(-1 + (2 * i) / GX) * (W / 2));
  for (let j = 0; j <= GY; j++) { const s = -1 + (2 * j) / GY; ys.push(IMPACT_Y + warp(s) * (s < 0 ? IMPACT_Y - Y0 : Y1 - IMPACT_Y)); }
  const vz = [], vy = [], border = [];
  for (let j = 0; j <= GY; j++) {
    for (let i = 0; i <= GX; i++) {
      const inner = i > 0 && i < GX && j > 0 && j < GY;
      const gx = inner ? Math.min(zs[i] - zs[i - 1], zs[i + 1] - zs[i]) : 0, gy = inner ? Math.min(ys[j] - ys[j - 1], ys[j + 1] - ys[j]) : 0;
      vz.push(zs[i] + (rnd() - 0.5) * 0.7 * gx);
      vy.push(ys[j] + (rnd() - 0.5) * 0.7 * gy);
      border.push((i === 0 ? 1 : 0) | (i === GX ? 2 : 0) | (j === 0 ? 4 : 0) | (j === GY ? 8 : 0));
    }
  }
  const tris = [];
  for (let j = 0; j < GY; j++) {
    for (let i = 0; i < GX; i++) {
      const a = j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1;
      if (rnd() < 0.5) { tris.push([a, b, d], [a, d, c]); } else { tris.push([a, b, c], [b, d, c]); }
    }
  }
  const n = tris.length * 3;
  const pos = new Float32Array(n * 3), cen = new Float32Array(n * 3), rand = new Float32Array(n * 4), keep = new Float32Array(n), bary = new Float32Array(n * 3);
  tris.forEach((t, k) => {
    const cz = (vz[t[0]] + vz[t[1]] + vz[t[2]]) / 3, cy = (vy[t[0]] + vy[t[1]] + vy[t[2]]) / 3;
    const bm = border[t[0]] & border[t[1]] | (border[t[1]] & border[t[2]]) | (border[t[0]] & border[t[2]]);
    const kp = bm !== 0 ? 1 : 0;
    const r = [rnd(), rnd(), rnd(), rnd()];
    for (let v = 0; v < 3; v++) {
      const o = k * 3 + v;
      pos[o * 3] = 0; pos[o * 3 + 1] = vy[t[v]] - cy; pos[o * 3 + 2] = vz[t[v]] - cz;
      cen[o * 3] = BX + GLASS_T / 2; cen[o * 3 + 1] = cy; cen[o * 3 + 2] = cz;
      rand[o * 4] = r[0]; rand[o * 4 + 1] = r[1]; rand[o * 4 + 2] = r[2]; rand[o * 4 + 3] = r[3];
      keep[o] = kp;
      bary[o * 3 + v] = 1;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCenter', new THREE.BufferAttribute(cen, 3));
  g.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
  g.setAttribute('aKeep', new THREE.BufferAttribute(keep, 1));
  g.setAttribute('aBary', new THREE.BufferAttribute(bary, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(BX - 4, 2, 0), 14);
  shardGeoCache = g;
  return g;
}

const SHARD_VS = /* glsl */`
  uniform float uT; uniform float uPow;
  attribute vec3 aCenter; attribute vec4 aRand; attribute float aKeep; attribute vec3 aBary;
  varying vec3 vN; varying vec3 vV; varying float vA; varying vec3 vB; varying float vK;
  vec3 rotAxis(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
  void main() {
    vec3 lp = position; vec3 n = vec3(-1.0, 0.0, 0.0); vec3 c = aCenter; float al = 1.0;
    if (aKeep < 0.5) {
      float t = max(uT, 0.0);
      // blast away from the impact point: small shards near it fly fast, big ones near the frame drop and tumble
      vec2 rel = c.zy - vec2(0.0, ${IMPACT_Y.toFixed(2)});
      float d = length(rel); vec2 dir = rel / max(d, 0.04);
      float sp = (0.8 + 3.4 * exp(-d * 1.7)) * (0.55 + aRand.x * 0.9);
      vec3 v0 = vec3(-(0.9 + aRand.y * 4.2 * (1.25 - 0.45 * d)) * (0.7 + 0.5 * exp(-d * 1.7)), dir.y * sp * 1.2 + (aRand.z - 0.2) * 2.2, dir.x * sp * 1.5 + (aRand.w - 0.5) * 1.6) * uPow;
      const float G = 14.0;
      float t1 = (v0.y + sqrt(v0.y * v0.y + 2.0 * G * c.y)) / G;
      float tm = min(t, t1);
      vec3 p = c; p.x += v0.x * tm; p.z += v0.z * tm; p.y = c.y + v0.y * tm - 0.5 * G * tm * tm;
      if (t > t1) {
        float tb = t - t1; float vb = (G * t1 - v0.y) * 0.3; float tf = 2.0 * vb / G; float fb = min(tb, tf);
        p.y = vb * fb - 0.5 * G * fb * fb;
        float sl = (1.0 - exp(-4.0 * tb)) / 4.0 * 0.45; p.x += v0.x * sl; p.z += v0.z * sl;
      }
      float landed = t > t1 ? smoothstep(0.0, 0.4, t - t1) : 0.0;
      float ang = (3.0 + 13.0 * aRand.w) * min(t, t1 + 0.25) * (0.5 + exp(-d));
      vec3 ax = normalize(aRand.xyz - 0.5 + vec3(0.001));
      vec3 rl = rotAxis(lp, ax, ang); vec3 rn = rotAxis(n, ax, ang);
      rl = mix(rl, vec3(lp.y, 0.0, lp.z), landed); rn = mix(rn, vec3(0.0, 1.0, 0.0), landed);
      lp = rl; n = normalize(rn); c = p;
      al = 1.0 - smoothstep(1.9, 2.6, t);
      lp *= al;
    }
    vec3 wp = c + lp; wp.y = max(wp.y, 0.004);
    vec4 w4 = modelMatrix * vec4(wp, 1.0);
    vN = mat3(modelMatrix) * n; vV = cameraPosition - w4.xyz; vA = al; vB = aBary; vK = aKeep;
    gl_Position = projectionMatrix * viewMatrix * w4;
  }`;
const SHARD_FS = /* glsl */`
  varying vec3 vN; varying vec3 vV; varying float vA; varying vec3 vB; varying float vK;
  void main() {
    vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vV);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 2.5);
    vec3 R = reflect(-V, N);
    float s1 = pow(max(dot(R, normalize(vec3(-0.2, 1.0, 0.35))), 0.0), 16.0);
    float s2 = pow(max(dot(R, normalize(vec3(0.6, 0.35, -0.8))), 0.0), 28.0);
    float s3 = pow(max(dot(R, normalize(vec3(-0.7, 0.3, 0.7))), 0.0), 28.0);
    // thick-glass edges: a thin bright line along every shard edge (screen-space width)
    float e = min(min(vB.x, vB.y), vB.z);
    float edge = 1.0 - smoothstep(0.0, max(fwidth(e) * 1.6, 1e-4), e);
    vec3 body = vec3(0.30, 0.62, 0.82) * (0.06 + 0.5 * fres);
    vec3 col = body + vec3(1.0, 0.96, 0.88) * s1 * 2.4 + vec3(1.0, 0.3, 0.75) * s2 * 2.4 + vec3(0.2, 0.9, 1.0) * s3 * 2.4;
    col += vec3(0.75, 0.95, 1.0) * edge * (0.9 + 0.8 * fres);
    float a = clamp(0.2 + fres * 0.5 + s1 + s2 + s3 + edge * 0.75, 0.0, 0.95) * vA;
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// glass dust / sparkles thrown out with the shards
const DUST_N = 170;
const DUST_VS = /* glsl */`
  uniform float uT; attribute vec4 aD; varying float vI; varying float vS;
  void main() {
    float t = uT; const float L = 1.7;
    if (t < 0.0 || t > L) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vI = 0.0; vS = 0.0; return; }
    vec3 c0 = vec3(${BX.toFixed(2)}, ${IMPACT_Y.toFixed(2)}, 0.0) + vec3(0.0, (aD.x - 0.5) * 0.5, (aD.y - 0.5) * 0.9);
    vec3 v = vec3(-(0.8 + aD.z * 4.5), (aD.w - 0.25) * 4.0, (aD.x - 0.5) * 5.5);
    vec3 p = c0 + v * t * (1.0 - 0.3 * t); p.y -= 3.0 * t * t; p.y = max(p.y, 0.01);
    vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vI = (1.0 - t / L) * (0.5 + 0.5 * sin(t * 38.0 + aD.x * 40.0)); vS = aD.z;
    gl_PointSize = clamp(70.0 * (0.5 + vS) * (1.0 - 0.6 * t / L) / -mv.z, 2.0, 12.0);
  }`;
const DUST_FS = /* glsl */`
  varying float vI; varying float vS;
  void main() {
    vec2 c = gl_PointCoord - 0.5; float d = length(c);
    float a = exp(-d * d * 22.0) * vI;
    gl_FragColor = vec4(vec3(0.85, 0.97, 1.0) * a * 2.6, a);
  }`;

// ---- shot clock face --------------------------------------------------------------------------------------------------
function drawShotClock(g, w, h, value) {
  g.fillStyle = '#0b0204';
  g.fillRect(0, 0, w, h);
  const on = '#ff2a1c', off = 'rgba(70,8,6,0.9)';
  let s = '';
  if (value == null) s = '--';
  else if (value < 5) s = value.toFixed(1);
  else s = String(Math.ceil(value)).padStart(2, ' ');
  g.save();
  g.shadowColor = '#ff2010';
  g.shadowBlur = 10;
  const dw = 30, dh = 50, gap = 14, y = 7;
  let totalW = 0;
  for (const ch of s) totalW += ch === '.' ? 10 : dw + gap;
  let x = (w - totalW + gap) / 2;
  for (const ch of s) {
    if (ch === '.') { g.fillStyle = on; g.fillRect(x + 1, y + dh - 6, 6, 6); x += 10; continue; }
    if (ch === ' ') { x += dw + gap; continue; }
    if (ch === '-') { g.fillStyle = on; g.fillRect(x + 2, y + dh / 2 - 3, dw - 4, 6); x += dw + gap; continue; }
    drawDigit(g, ch, x, y, dw, dh, on, off);
    x += dw + gap;
  }
  g.restore();
}

export function createHoop({ index, parent, castShadows = true }) {
  const root = new THREE.Group();
  root.name = 'hoop' + index;
  root.rotation.y = index === 0 ? 0 : Math.PI;
  parent.add(root);

  const shadow = (m) => { m.castShadow = castShadows; return m; };

  // --- base pad (static): primary colour block + secondary trim bands --------------------------------------------------
  const padParts = mergeTagged([
    colored(merged([box(1.0, 1.5, 1.56, PAD_X, 0.75, 0), box(1.02, 0.12, 1.58, PAD_X, 1.5, 0)]), 0x1d4ed8), // footprint x 12.5..13.5, |z| < 0.78 (the sim's solid)
    colored(merged([box(1.02, 0.16, 1.58, PAD_X, 0.9, 0), box(1.02, 0.06, 1.58, PAD_X, 0.3, 0)]), 0xff8a1f),
  ]);
  const padMesh = shadow(new THREE.Mesh(padParts.geo, padMat));
  root.add(padMesh);

  // --- upper structure: pole + boom (sways on dunks), pivot at pad top ----------------------------------------------------
  const UP = new THREE.Vector3(PAD_X, 1.56, 0);
  const upper = new THREE.Group();
  upper.position.copy(UP);
  root.add(upper);
  const armLen = Math.hypot(PAD_X - 11.3, 3.9 - 3.55), armAng = Math.atan2(3.9 - 3.55, PAD_X - 11.3);
  const poleGeo = colored(merged([
    box(0.2, 2.5, 0.24, PAD_X, 1.56 + 1.25, 0), box(0.26, 0.3, 0.3, PAD_X, 3.9, 0),
    box(armLen, 0.2, 0.24, (PAD_X + 11.3) / 2, (3.9 + 3.55) / 2, 0, 0, 0, armAng),
    box(0.1, 0.1, 0.9, 11.62, 3.34, 0, 0, 0, 0), // lower brace stub
  ]), STEEL);
  poleGeo.translate(-UP.x, -UP.y, -UP.z);
  upper.add(shadow(new THREE.Mesh(poleGeo, steelMat)));

  // --- backboard assembly (trembles), pivot at boom/board joint ---------------------------------------------------------
  const BP = new THREE.Vector3(11.25, 3.55, 0);
  const board = new THREE.Group();
  board.position.copy(BP).sub(UP);
  upper.add(board);
  const frameParts = [];
  const fw = COURT.BOARD_W, fh = COURT.BOARD_H, ft = 0.06;
  const bxc = BX + 0.03;
  frameParts.push(box(0.1, ft, fw + 2 * ft, bxc, BOARD_TOP + ft / 2, 0), box(0.1, ft, fw + 2 * ft, bxc, COURT.BOARD_Y0 - ft / 2, 0));
  frameParts.push(box(0.1, fh, ft, bxc, BOARD_CY, -(fw / 2 + ft / 2)), box(0.1, fh, ft, bxc, BOARD_CY, fw / 2 + ft / 2));
  // back support: H frame + diagonals
  for (const zz of [-0.62, 0.62]) frameParts.push(box(0.09, fh + 0.1, 0.08, BX + 0.12, BOARD_CY, zz));
  for (const yy of [COURT.BOARD_Y0 + 0.12, BOARD_TOP - 0.12, BOARD_CY]) frameParts.push(box(0.09, 0.08, 1.4, BX + 0.12, yy, 0));
  frameParts.push(box(0.07, 0.07, 1.3, BX + 0.1, BOARD_CY, 0, Math.PI / 4, 0, 0));
  frameParts.push(box(0.09, 0.4, 0.4, BX + 0.14, BOARD_CY, 0));
  // shot-clock housing on top
  frameParts.push(box(0.24, 0.42, 1.1, BX + 0.13, BOARD_TOP + ft + 0.21, 0));
  const boardPadGeo = colored(box(0.1, 0.09, fw + 0.12, bxc, COURT.BOARD_Y0 - ft - 0.045, 0), 0xff8a1f);
  const frameParts2 = mergeTagged([colored(merged(frameParts), STEEL), boardPadGeo]);
  const frameGeo = frameParts2.geo;
  frameGeo.translate(-BP.x, -BP.y, -BP.z);
  board.add(shadow(new THREE.Mesh(frameGeo, steelMat)));

  // glass
  const bbTex = canvasTexture(makeBackboardCanvas(), { aniso: 8 });
  const glassMat = new THREE.MeshStandardMaterial({
    map: bbTex, color: 0xffffff, roughness: 0.06, metalness: 0.0, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    envMapIntensity: 2.2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  glassMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float gA = diffuseColor.a;
      vec3 gSpec = totalSpecular * opacity * 0.6;
      gl_FragColor = vec4(totalDiffuse * gA + gSpec + totalEmissiveRadiance * gA, clamp(gA + max(max(gSpec.r, gSpec.g), gSpec.b), 0.0, 1.0));`);
  };
  const glassG = new THREE.PlaneGeometry(COURT.BOARD_W, COURT.BOARD_H);
  glassG.rotateY(-Math.PI / 2);
  glassG.translate(BX + GLASS_T / 2 - BP.x, BOARD_CY - BP.y, -BP.z);
  const glass = new THREE.Mesh(glassG, glassMat);
  glass.renderOrder = 2;
  board.add(glass);

  // LED frame strip around the glass (flashes red on shot-clock violation, pulses on scores)
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x66ccff });
  const ledT = 0.014, ledX = BX - 0.002;
  const led = new THREE.Mesh(merged([
    box(0.01, ledT, fw + 2 * ft, ledX, BOARD_TOP + ft - ledT / 2, 0), box(0.01, ledT, fw + 2 * ft, ledX, COURT.BOARD_Y0 - ft + ledT / 2, 0),
    box(0.01, fh, ledT, ledX, BOARD_CY, -(fw / 2 + ft - ledT / 2)), box(0.01, fh, ledT, ledX, BOARD_CY, fw / 2 + ft - ledT / 2),
  ]), ledMat);
  led.geometry.translate(-BP.x, -BP.y, -BP.z);
  board.add(led);

  // shot-clock display
  const scCanvas = makeCanvas(128, 64);
  const scCtx = scCanvas.getContext('2d');
  drawShotClock(scCtx, 128, 64, null);
  const scTex = canvasTexture(scCanvas, { aniso: 2 });
  const scMat = new THREE.MeshBasicMaterial({ map: scTex, color: new THREE.Color(1.6, 1.6, 1.6) });
  const scGeo = new THREE.PlaneGeometry(0.82, 0.3);
  scGeo.rotateY(-Math.PI / 2);
  scGeo.translate(BX + 0.001 - BP.x, BOARD_TOP + ft + 0.21 - BP.y, -BP.z);
  const scMesh = new THREE.Mesh(scGeo, scMat);
  board.add(scMesh);
  let scShown = -999;

  // --- rim assembly (bends), pivot where the bracket meets the board -----------------------------------------------------
  const RP = new THREE.Vector3(BX - 0.02, RY, 0);
  const rimG = new THREE.Group();
  rimG.position.copy(RP).sub(UP);
  upper.add(rimG);
  const torus = new THREE.TorusGeometry(COURT.RIM_R + COURT.RIM_TUBE, COURT.RIM_TUBE * 1.15, 10, 40);
  torus.rotateX(Math.PI / 2);
  torus.translate(RX - RP.x, 0, 0);
  const bracketGeo = merged([
    box(0.4, 0.035, 0.2, (RX + COURT.RIM_R + RP.x) / 2 + 0.02 - RP.x, 0, 0),
    box(0.3, 0.025, 0.025, -0.17, 0.1, 0.08, 0, 0, 0.5), box(0.3, 0.025, 0.025, -0.17, 0.1, -0.08, 0, 0, 0.5),
  ]);
  const hookParts = [];
  for (let i = 0; i < NET_N; i++) {
    const a = (i / NET_N) * Math.PI * 2;
    const hg = new THREE.SphereGeometry(0.014, 5, 4);
    hg.translate(RX - RP.x + Math.cos(a) * (COURT.RIM_R - 0.005), -0.012, Math.sin(a) * (COURT.RIM_R - 0.005));
    hookParts.push(hg);
  }
  const rimMesh = shadow(new THREE.Mesh(merged([colored(torus, 0xff5a0a), colored(merged(hookParts), 0xff5a0a), colored(bracketGeo, STEEL)]), rimMat));
  rimG.add(rimMesh);

  // --- net (world space, lives in the parent group) ---------------------------------------------------------------------
  const net = createNet();
  parent.add(net.mesh);
  const anchors = new Float32Array(NET_N * 3);
  const tmpV = new THREE.Vector3();
  const rimLocal = new Float32Array(NET_N * 3);
  for (let i = 0; i < NET_N; i++) {
    const a = (i / NET_N) * Math.PI * 2;
    rimLocal[i * 3] = RX - RP.x + Math.cos(a) * (COURT.RIM_R - 0.012); rimLocal[i * 3 + 1] = -0.01; rimLocal[i * 3 + 2] = Math.sin(a) * (COURT.RIM_R - 0.012);
  }

  // --- shards ----------------------------------------------------------------------------------------------------------------
  const shardMat = new THREE.ShaderMaterial({
    vertexShader: SHARD_VS, fragmentShader: SHARD_FS, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: { uT: { value: 0 }, uPow: { value: 1 } },
  });
  // dust geometry (shared)
  if (!dustGeoCache) {
    const d = new Float32Array(DUST_N * 4);
    for (let k = 0; k < d.length; k++) d[k] = Math.random();
    dustGeoCache = new THREE.BufferGeometry();
    dustGeoCache.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST_N * 3), 3));
    dustGeoCache.setAttribute('aD', new THREE.BufferAttribute(d, 4));
  }
  const dustMat = new THREE.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } } });
  const dust = new THREE.Points(dustGeoCache, dustMat);
  dust.frustumCulled = false; dust.visible = false; dust.renderOrder = 4;
  root.add(dust);
  const shards = new THREE.Mesh(makeShardGeometry(), shardMat);
  shards.frustumCulled = false;
  shards.visible = false;
  shards.renderOrder = 3;
  root.add(shards);

  // --- dynamic state ---------------------------------------------------------------------------------------------------------
  const sp = (k, c) => ({ x: 0, v: 0, k, c, t: 0 });
  const st = {
    bend: sp(900, 10),                          // rim bending down under a dunk/hang (about 5 Hz)
    vib: sp(26000, 16),                         // high-frequency rim vibration (about 25 Hz)
    swayZ: sp(150, 3.2), swayX: sp(190, 3.6),   // stanchion sway
    trem: sp(5500, 11), tremX: sp(4200, 11),    // backboard tremble
    led: 0, ledColor: new THREE.Color(0x66ccff),
    shattered: false, shardT: 0, glassFade: 1, fading: false,
  };
  // damped spring, sub-stepped so stiff springs stay stable at 60 Hz
  const stepSpring = (s, h) => {
    const n = Math.max(1, Math.ceil((h * Math.sqrt(s.k)) / 0.45));
    const hh = h / n;
    for (let i = 0; i < n; i++) { s.v += (-s.k * (s.x - s.t) - s.c * s.v) * hh; s.x += s.v * hh; }
  };

  function update(dt, time, shotClock, urgent) {
    const h = Math.min(dt, 1 / 30);
    stepSpring(st.bend, h); stepSpring(st.vib, h); stepSpring(st.swayZ, h); stepSpring(st.swayX, h); stepSpring(st.trem, h); stepSpring(st.tremX, h);
    upper.rotation.z = st.swayZ.x; upper.rotation.x = st.swayX.x;
    board.rotation.z = st.trem.x; board.rotation.x = st.tremX.x;
    rimG.rotation.z = st.bend.x + st.vib.x;
    root.updateMatrixWorld(true);

    // net anchors in world space
    const me = rimG.matrixWorld;
    for (let i = 0; i < NET_N; i++) {
      tmpV.set(rimLocal[i * 3], rimLocal[i * 3 + 1], rimLocal[i * 3 + 2]).applyMatrix4(me);
      anchors[i * 3] = tmpV.x; anchors[i * 3 + 1] = tmpV.y; anchors[i * 3 + 2] = tmpV.z;
    }
    net.update(dt, anchors);

    // LED frame colour
    st.led = Math.max(0, st.led - dt * 1.4);
    const redFlash = urgent ? (Math.sin(time * 24) > 0 ? 1 : 0.12) : 0;
    if (urgent) { ledMat.color.setRGB(3.2 * redFlash, 0.1 * redFlash, 0.08 * redFlash); }
    else {
      const base = 0.55 + 0.25 * Math.sin(time * 1.7 + index);
      ledMat.color.setRGB(0.18 * base, 0.5 * base, 0.95 * base).lerp(st.ledColor, Math.min(1, st.led) * 0.9).multiplyScalar(1 + st.led * 2.2);
    }

    // shot clock
    const key = shotClock == null ? -1 : shotClock < 5 ? Math.round(shotClock * 10) / 10 : Math.ceil(shotClock);
    if (key !== scShown) {
      scShown = key;
      drawShotClock(scCtx, 128, 64, shotClock);
      scTex.needsUpdate = true;
    }

    // shatter / restore
    if (st.shattered) {
      st.shardT += dt;
      shardMat.uniforms.uT.value = st.shardT; dustMat.uniforms.uT.value = st.shardT;
      if (st.shardT > 2.0) dust.visible = false;
    }
    if (st.fading) {
      st.glassFade = Math.min(1, st.glassFade + dt / 0.7);
      glassMat.opacity = st.glassFade;
      if (st.glassFade >= 1) st.fading = false;
    }
  }

  return {
    root, net, board, update,
    setColors(primary, secondary) {
      recolor(padParts.geo, padParts.ranges[0], primary); recolor(padParts.geo, padParts.ranges[1], secondary);
      recolor(frameGeo, frameParts2.ranges[1], secondary);
      st.ledColor.setHex(secondary);
    },
    rimHit(s) { st.vib.v += 6.5 * s * (Math.random() < 0.5 ? 1 : -1); st.trem.v += 0.9 * s; st.tremX.v += (Math.random() - 0.5) * 0.4 * s; st.swayZ.v += 0.02 * s; net.nudge(s); },
    boardHit(s) { st.trem.v += 1.8 * s; st.tremX.v += (Math.random() - 0.5) * 0.7 * s; st.swayZ.v += 0.03 * s; },
    swish(s) { net.swish(s); st.led = Math.max(st.led, 0.5 + 0.5 * s); },
    dunkShake(s) {
      st.bend.v += 5.0 * s; // peak bend ~ v/omega = 5/30 = 0.17 rad (about 10 degrees) for s = 1
      st.swayZ.v += 0.16 * s; st.swayX.v += (Math.random() - 0.5) * 0.12 * s; st.trem.v += 1.2 * s; st.vib.v += 3.0 * s;
      net.blast(s); st.led = 1.2;
    },
    hang(load) { st.bend.t = 0.2 * Math.max(0, Math.min(1, load)); },
    shatter(power = 1) {
      st.shattered = true; st.shardT = 0; shardMat.uniforms.uT.value = 0; shardMat.uniforms.uPow.value = power;
      shards.visible = true; dust.visible = true; dustMat.uniforms.uT.value = 0; glass.visible = false; st.fading = false; st.led = 1.5;
    },
    restore() {
      if (!st.shattered) return;
      st.shattered = false; shards.visible = false; dust.visible = false; glass.visible = true; glassMat.opacity = 0; st.glassFade = 0; st.fading = true;
    },
    isShattered() { return st.shattered; },
    /** Hidden effect meshes: lets arena.warm() compile their shaders without ever showing them. */
    warmMeshes() { return [shards, dust]; },
    /** Show the hidden effects for one dummy render (true) and put them back (false). */
    warmShow(on) { shards.visible = on || st.shattered; dust.visible = on || (st.shattered && st.shardT < 2.0); },
    getRimWorld(out) {
      return out.set(index === 0 ? RX : -RX, RY, 0);
    },
    flash(color) { st.led = 1.2; if (color != null) st.ledColor.setHex(color); },
    dispose() {
      root.traverse((o) => { if (o.geometry && o.geometry !== shardGeoCache) o.geometry.dispose(); });
      net.dispose(); glassMat.dispose(); ledMat.dispose(); scMat.dispose(); scTex.dispose(); bbTex.dispose(); shardMat.dispose(); dustMat.dispose();
      parent.remove(root); parent.remove(net.mesh);
    },
  };
}
