// RIM RIOT — player body builder: chunky action-figure athlete made from primitives.
// Model space: figure faces +Z, Y up, the figure's LEFT is +X. Bones rest pointing down (-Y).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _col = new THREE.Color();
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion();
const _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);

function paint(g, hex) {
  _col.set(hex);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _col.r; a[i * 3 + 1] = _col.g; a[i * 3 + 2] = _col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function xf(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); _m.compose(_v.set(x, y, z), _q, _s.set(1, 1, 1));
  g.applyMatrix4(_m); return g;
}
function ell(col, rx, ry, rz, x = 0, y = 0, z = 0, ws = 12, hs = 8) {
  const g = new THREE.SphereGeometry(1, ws, hs); g.scale(rx, ry, rz); g.translate(x, y, z); return paint(g, col);
}
function cyl(col, rTop, rBot, h, x = 0, y = 0, z = 0, seg = 12) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1); g.translate(x, y, z); return paint(g, col);
}
function cone(col, r, h, seg = 7) { const g = new THREE.ConeGeometry(r, h, seg, 1); g.translate(0, h / 2, 0); return paint(g, col); }
function caps(col, r, len, seg = 8) { const g = new THREE.CapsuleGeometry(r, len, 3, seg); return paint(g, col); }
function torus(col, R, t, rs = 6, ts = 20) { const g = new THREE.TorusGeometry(R, t, rs, ts); g.rotateX(Math.PI / 2); return paint(g, col); }
function box(col, sx, sy, sz, x = 0, y = 0, z = 0) { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z); return paint(g, col); }

// Lofted tube through elliptical / super-elliptical rings: [y, rx, rz, cx, cz, exponent, colour]
function loft(col, rings, seg = 16, v0 = 0, v1 = 1) {
  rings = rings.slice();
  if (rings[0][0] > rings[rings.length - 1][0]) rings.reverse();
  const n = rings.length, row = seg + 1;
  const pos = [], uv = [], colr = [], idx = [];
  const y0 = rings[0][0], y1 = rings[n - 1][0];
  for (let i = 0; i < n; i++) {
    const r = rings[i], y = r[0], rx = r[1], rz = r[2], cx = r[3] || 0, cz = r[4] || 0, ex = r[5] || 2;
    _col.set(r[6] || col);
    const v = v0 + (v1 - v0) * (y - y0) / ((y1 - y0) || 1);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      let c = Math.cos(a), s = Math.sin(a);
      if (ex !== 2) { c = Math.sign(c) * Math.pow(Math.abs(c), 2 / ex); s = Math.sign(s) * Math.pow(Math.abs(s), 2 / ex); }
      pos.push(cx + rx * c, y, cz + rz * s); uv.push(1 - j / seg, v); colr.push(_col.r, _col.g, _col.b);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * row + j, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const rb = rings[0], rt = rings[n - 1];
  let ci = pos.length / 3;
  _col.set(rb[6] || col); pos.push(rb[3] || 0, y0, rb[4] || 0); uv.push(0.5, v0); colr.push(_col.r, _col.g, _col.b);
  for (let j = 0; j < seg; j++) idx.push(ci, j, j + 1);
  ci++;
  _col.set(rt[6] || col); pos.push(rt[3] || 0, y1, rt[4] || 0); uv.push(0.5, v1); colr.push(_col.r, _col.g, _col.b);
  const o = (n - 1) * row;
  for (let j = 0; j < seg; j++) idx.push(ci, o + j + 1, o + j);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nr = g.attributes.normal;
  for (let i = 0; i < n; i++) { // weld the seam normals
    const a = i * row, b = a + seg;
    _v.set(nr.getX(a) + nr.getX(b), nr.getY(a) + nr.getY(b), nr.getZ(a) + nr.getZ(b)).normalize();
    nr.setXYZ(a, _v.x, _v.y, _v.z); nr.setXYZ(b, _v.x, _v.y, _v.z);
  }
  return g;
}
// loft whose axis is +Z: rings [z, halfW, halfH, cx, cy, exp, colour]
function loftZ(col, rings, seg = 14) {
  const g = loft(col, rings.map((r) => [r[0], r[1], r[2], r[3] || 0, -(r[4] || 0), r[5], r[6]]), seg);
  g.rotateX(Math.PI / 2);
  return g;
}

// recolour a vertical band of a loft (columns j0±half) wherever it still has the base colour
function stripe(g, seg, j0, half, hex, baseHex) {
  const c = g.attributes.color, row = seg + 1, n = Math.floor(c.count / row);
  const base = new THREE.Color(baseHex), col = new THREE.Color(hex);
  for (let i = 0; i < n; i++) for (let j = 0; j <= seg; j++) {
    let d = Math.abs(j - j0) % seg; d = Math.min(d, seg - d);
    if (d > half) continue;
    const k = i * row + j;
    if (Math.abs(c.getX(k) - base.r) + Math.abs(c.getY(k) - base.g) + Math.abs(c.getZ(k) - base.b) > 0.01) continue;
    c.setXYZ(k, col.r, col.g, col.b);
  }
  return g;
}
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }
function lum(hex) { const c = new THREE.Color(hex); return 0.3 * c.r + 0.6 * c.g + 0.1 * c.b; }

function makeJerseyTexture(def, team) {
  if (typeof document === 'undefined') return null;
  const C = team.colors, W = 1024, Hh = 512;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
  const g = cv.getContext('2d');
  g.fillStyle = C.primary; g.fillRect(0, 0, W, Hh);
  // subtle vertical fabric shading
  const gr = g.createLinearGradient(0, 0, 0, Hh);
  gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  // side panels at u = 0/1 (left side) and u = 0.5 (right side)
  for (const x of [0, 512, 1024]) {
    g.fillStyle = C.trim; g.fillRect(x - 52, 0, 104, Hh);
    g.fillStyle = C.secondary; g.fillRect(x - 40, 0, 80, Hh);
  }
  // hem
  g.fillStyle = C.secondary; g.fillRect(0, Hh - 26, W, 26);
  g.fillStyle = C.trim; g.fillRect(0, Hh - 34, W, 8);
  const hole = (x, y, rx, ry) => {
    g.beginPath(); g.ellipse(x, y, rx + 20, ry + 20, 0, 0, Math.PI * 2); g.fillStyle = C.secondary; g.fill();
    g.beginPath(); g.ellipse(x, y, rx + 9, ry + 9, 0, 0, Math.PI * 2); g.fillStyle = C.trim; g.fill();
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = def.skin; g.fill();
  };
  for (const x of [0, 512, 1024]) hole(x, 0, 92, 128); // arm holes
  hole(768, -6, 84, 78); // front scoop
  hole(256, -6, 80, 46); // back neck
  g.fillStyle = def.skin; g.fillRect(0, 0, W, 10);
  const font = (px) => `900 italic ${px}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  const outline = lum(C.text) > 0.4 ? C.secondary : C.trim;
  const text = (s, x, y, px, maxW) => {
    g.font = font(px); g.textAlign = 'center'; g.textBaseline = 'middle';
    let sx = 1; const w = g.measureText(s).width; if (maxW && w > maxW) sx = maxW / w;
    g.save(); g.translate(x, y); g.scale(sx, 1);
    g.lineJoin = 'round'; g.lineWidth = Math.max(6, px * 0.14); g.strokeStyle = outline; g.strokeText(s, 0, 0);
    g.fillStyle = C.text; g.fillText(s, 0, 0); g.restore();
  };
  text(team.abbr, 768, 128, 46, 170);
  text(String(def.number), 768, 262, 190, 250);
  text(def.short, 256, 96, 50, 250);
  text(String(def.number), 256, 250, 210, 270);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

export function buildBody(def, team) {
  const H = def.height, B = def.build;
  const wS = 0.6 + 0.4 * B, wR = 0.4 + 0.6 * B;
  const ex = new Set(def.extras || []);
  const C = team.colors, skin = def.skin, hairC = (def.hair && def.hair.color) || '#111111';
  const style = (def.hair && def.hair.style) || 'bald';
  const w = (x) => x * H * wS, r = (x) => x * H * wR;
  const Rh = 0.10 + 0.02 * H;                       // head radius: nearly constant => short players get big heads
  const neckY = H - 2.16 * Rh - 0.012 * H;          // neck joint height so that the crown lands on def.height
  const tk = (neckY - 0.555 * H) / (0.30 * H);      // torso length factor
  const D = {
    H, wS, wR, Rh, ankleH: 0.045 * H, shin: 0.24 * H, thigh: 0.245 * H,
    hipY: 0.555 * H, hipDrop: 0.025 * H, hipW: 0.078 * H * wS,
    spineUp: 0.03 * H * tk, chestUp: 0.115 * H * tk, neckUp: 0.155 * H * tk,
    shoulderUp: 0.105 * H * tk, shoulderW: 0.114 * H * wS,
    upper: 0.175 * H, fore: 0.16 * H, grip: 0.058 * H, palmT: 0.016 * H, finger: 0.108 * H,
    headC: new THREE.Vector3(0, 1.08 * Rh + 0.012 * H, 0.008 * H), headTop: 0,
  };
  const dark = '#17171c', white = '#f3f1ec';
  const shortsC = C.primary, sleeveC = lum(C.secondary) < 0.25 ? C.secondary : dark;
  const tex = makeJerseyTexture(def, team);
  const mats = {
    skin: new THREE.MeshStandardMaterial({ color: skin, roughness: 0.5, metalness: 0.0 }),
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.0 }),
    jersey: new THREE.MeshStandardMaterial({ map: tex, color: tex ? '#ffffff' : C.primary, roughness: 0.74, metalness: 0.0 }),
  };
  for (const k in mats) { mats[k].emissive = new THREE.Color(0, 0, 0); }

  const bones = {}, parts = {};
  const mk = (name, parent, x, y, z) => {
    const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z);
    if (parent) parent.add(o); bones[name] = o; parts[name] = { skin: [], solid: [], jersey: [] }; return o;
  };
  const hips = mk('hips', null, 0, D.hipY, 0);
  const spine = mk('spine', hips, 0, D.spineUp, 0);
  const chest = mk('chest', spine, 0, D.chestUp, 0);
  mk('head', chest, 0, D.neckUp, 0);
  for (const [sfx, sx] of [['L', 1], ['R', -1]]) {
    const a = mk('arm' + sfx, chest, sx * D.shoulderW, D.shoulderUp, 0);
    const f = mk('fore' + sfx, a, 0, -D.upper, 0);
    mk('hand' + sfx, f, 0, -D.fore, 0);
    const t = mk('thigh' + sfx, hips, sx * D.hipW, -D.hipDrop, 0);
    const s = mk('shin' + sfx, t, 0, -D.thigh, 0);
    mk('foot' + sfx, s, 0, -D.shin, 0);
  }
  const add = (bone, mat, g) => { parts[bone][mat].push(g); };

  // ---- pelvis / shorts
  const pelvisG = loft(shortsC, [
    [-0.092 * H, w(0.04), r(0.036)],
    [-0.078 * H, w(0.092), r(0.062)],
    [-0.05 * H, w(0.14), r(0.08)],
    [-0.02 * H, w(0.154), r(0.086)],
    [0.008 * H, w(0.14), r(0.083)],
    [0.03 * H, w(0.118), r(0.076)],
    [0.03 * H, w(0.12), r(0.078), 0, 0, 2, C.secondary],
    [0.048 * H, w(0.116), r(0.075), 0, 0, 2, C.secondary],
    [0.054 * H, w(0.09), r(0.06), 0, 0, 2, C.secondary],
  ], 24);
  const stripeC = C.secondary;
  stripe(pelvisG, 24, 0, 1, stripeC, shortsC); stripe(pelvisG, 24, 12, 1, stripeC, shortsC);
  add('hips', 'solid', pelvisG);

  // ---- abdomen + chest (jersey, v mapped by absolute height)
  const vAbs = (yAbs) => (yAbs - 0.55 * H) / (neckY - 0.55 * H);
  const sY = D.hipY + D.spineUp, cY = sY + D.chestUp, tH = H * tk;
  add('spine', 'jersey', loft('#ffffff', [
    [-0.03 * tH, w(0.114), r(0.071)],
    [0.03 * tH, w(0.1), r(0.065)],
    [0.09 * tH, w(0.1), r(0.066)],
    [0.13 * tH, w(0.09), r(0.06)],
  ], 20, vAbs(sY - 0.03 * tH), vAbs(sY + 0.13 * tH)));
  add('chest', 'jersey', loft('#ffffff', [
    [-0.078 * tH, w(0.09), r(0.058)],
    [-0.07 * tH, w(0.11), r(0.074)],
    [-0.02 * tH, w(0.118), r(0.079)],
    [0.04 * tH, w(0.13), r(0.086), 0, 0.004 * H],
    [0.085 * tH, w(0.136), r(0.083), 0, 0.002 * H],
    [0.118 * tH, w(0.128), r(0.072)],
    [0.14 * tH, w(0.09), r(0.058)],
    [0.153 * tH, w(0.05), r(0.046)],
    [0.158 * tH, w(0.02), r(0.02)],
  ], 22, vAbs(cY - 0.07 * tH), vAbs(cY + 0.158 * tH)));

  // ---- arms
  for (const [sfx, sx] of [['L', 1], ['R', -1]]) {
    const U = D.upper, F = D.fore;
    const sleeve = ex.has('sleeve' + sfx);
    add('arm' + sfx, 'skin', ell(skin, r(0.05), r(0.05), r(0.05), sx * 0.008 * H, -0.004 * H, 0, 14, 10));
    add('arm' + sfx, 'skin', loft(skin, [
      [0, r(0.04), r(0.042)], [-0.35 * U, r(0.041), r(0.044), 0, 0.003 * H], [-0.75 * U, r(0.034), r(0.035)], [-U, r(0.028), r(0.029)],
    ], 12));
    add('fore' + sfx, 'skin', ell(skin, r(0.035), r(0.035), r(0.035), 0, 0, 0, 14, 10));
    add('fore' + sfx, 'skin', loft(skin, [
      [0, r(0.029), r(0.03)], [-0.25 * F, r(0.034), r(0.036)], [-0.7 * F, r(0.027), r(0.029)], [-F, r(0.023), r(0.025)], [-F - 0.012 * H, r(0.012), r(0.012)],
    ], 12));
    if (sleeve) {
      add('arm' + sfx, 'solid', loft(sleeveC, [
        [-0.42 * U, r(0.043), r(0.046)], [-0.75 * U, r(0.037), r(0.038)], [-U, r(0.031), r(0.032)], [-U - 0.01 * H, r(0.02), r(0.02)],
      ], 12));
      add('fore' + sfx, 'solid', ell(sleeveC, r(0.038), r(0.038), r(0.038), 0, 0, 0, 14, 10));
      add('fore' + sfx, 'solid', loft(sleeveC, [
        [0, r(0.031), r(0.032)], [-0.25 * F, r(0.037), r(0.039)], [-0.7 * F, r(0.03), r(0.032)], [-0.9 * F, r(0.027), r(0.029)], [-0.91 * F, r(0.02), r(0.02)],
      ], 12));
    }
    if (ex.has('wristbands')) add('fore' + sfx, 'solid', cyl(C.trim, r(0.031), r(0.03), 0.04 * H, 0, -0.84 * F, 0, 12));
    // hand: chunky mitten, palm normal = toward the body midline (-sx X), thumb forward (+Z)
    const hs = H * (0.55 + 0.45 * wR);
    add('hand' + sfx, 'skin', loft(skin, [
      [0.004 * hs, 0.02 * hs, 0.024 * hs],
      [-0.02 * hs, 0.02 * hs, 0.034 * hs, 0, 0, 2.6],
      [-0.058 * hs, 0.021 * hs, 0.04 * hs, 0, 0, 2.8],
      [-0.09 * hs, 0.018 * hs, 0.036 * hs, 0, 0, 2.8],
      [-0.106 * hs, 0.011 * hs, 0.024 * hs, 0, 0, 2.4],
    ], 12));
    add('hand' + sfx, 'skin', xf(caps(skin, 0.012 * hs, 0.03 * hs, 6), -sx * 0.006 * hs, -0.04 * hs, 0.04 * hs, 0.7, 0, 0));
  }

  // ---- legs
  for (const [sfx, sx] of [['L', 1], ['R', -1]]) {
    const T = D.thigh, S = D.shin;
    add('thigh' + sfx, 'skin', loft(skin, [[-0.3 * T, r(0.058), r(0.06)], [-0.7 * T, r(0.05), r(0.052)], [-T, r(0.038), r(0.039)]], 12));
    add('thigh' + sfx, 'solid', stripe(loft(shortsC, [
      [0.03 * H, r(0.04), r(0.046)],
      [0, r(0.06), r(0.066)],
      [-0.4 * T, r(0.07), r(0.074)],
      [-0.66 * T, r(0.076), r(0.079)],
      [-0.66 * T, r(0.077), r(0.08), 0, 0, 2, C.secondary],
      [-0.7 * T, r(0.0775), r(0.0805), 0, 0, 2, C.secondary],
      [-0.7 * T, r(0.0775), r(0.0805), 0, 0, 2, C.trim],
      [-0.74 * T, r(0.078), r(0.081), 0, 0, 2, C.trim],
      [-0.745 * T, r(0.05), r(0.05), 0, 0, 2, shade(shortsC, 0.35)],
    ], 20), 20, sx > 0 ? 0 : 10, 1, stripeC, shortsC));
    add('shin' + sfx, 'skin', ell(skin, r(0.047), r(0.047), r(0.047), 0, 0, 0.002 * H, 14, 10));
    add('shin' + sfx, 'skin', loft(skin, [
      [0, r(0.04), r(0.041)], [-0.28 * S, r(0.046), r(0.05), 0, -0.006 * H], [-0.7 * S, r(0.034), r(0.035)], [-S, r(0.029), r(0.03)],
    ], 12));
    if (ex.has('kneepads')) {
      add('shin' + sfx, 'solid', ell(dark, r(0.051), r(0.062), r(0.04), 0, -0.004 * H, r(0.018), 12, 8));
      add('shin' + sfx, 'solid', cyl(dark, r(0.0475), r(0.046), 0.05 * H, 0, -0.012 * H, 0, 12));
    }
    const hi = ex.has('hightops');
    const shoeC = hi ? (lum(C.secondary) < 0.3 ? C.secondary : dark) : white;
    const accent = lum(C.primary) > 0.75 ? C.secondary : C.primary;
    add('shin' + sfx, 'solid', loft(white, [[-0.62 * S, r(0.036), r(0.037)], [-0.64 * S, r(0.0365), r(0.0375)], [-S, r(0.032), r(0.033)]], 12));
    const k = H, fw = H * (0.6 + 0.4 * wR);
    add('foot' + sfx, 'solid', loftZ(shoeC, [
      [-0.058 * k, 0.016 * fw, 0.014 * k, 0, -0.022 * k],
      [-0.05 * k, 0.031 * fw, 0.03 * k, 0, -0.015 * k, 3],
      [-0.02 * k, 0.037 * fw, 0.036 * k, 0, -0.009 * k, 3],
      [0.03 * k, 0.04 * fw, 0.034 * k, 0, -0.011 * k, 3],
      [0.075 * k, 0.042 * fw, 0.027 * k, 0, -0.018 * k, 3],
      [0.108 * k, 0.038 * fw, 0.021 * k, 0, -0.024 * k, 3],
      [0.125 * k, 0.027 * fw, 0.015 * k, 0, -0.03 * k, 3],
      [0.133 * k, 0.01 * fw, 0.006 * k, 0, -0.036 * k],
    ], 14));
    add('foot' + sfx, 'solid', loftZ(hi ? white : accent, [
      [-0.062 * k, 0.018 * fw, 0.008 * k, 0, -0.037 * k, 4],
      [-0.052 * k, 0.034 * fw, 0.0095 * k, 0, -0.0355 * k, 4],
      [0.03 * k, 0.043 * fw, 0.0095 * k, 0, -0.0355 * k, 4],
      [0.08 * k, 0.045 * fw, 0.0095 * k, 0, -0.0355 * k, 4],
      [0.115 * k, 0.04 * fw, 0.0095 * k, 0, -0.0355 * k, 4],
      [0.137 * k, 0.02 * fw, 0.008 * k, 0, -0.037 * k, 4],
    ], 14));
    add('foot' + sfx, 'solid', ell(hi ? C.trim : white, 0.036 * fw, 0.017 * k, 0.03 * k, 0, -0.027 * k, 0.106 * k, 10, 6)); // toe cap
    add('foot' + sfx, 'solid', ell(hi ? C.trim : accent, 0.02 * fw, 0.009 * k, 0.034 * k, 0, 0.018 * k, 0.045 * k, 8, 5)); // laces / tongue
    const top = hi ? 0.075 * k : 0.022 * k;
    add('foot' + sfx, 'solid', loft(shoeC, [
      [-0.02 * k, 0.036 * fw, 0.042 * k, 0, -0.006 * k],
      [top - 0.012 * k, 0.036 * fw, 0.04 * k, 0, -0.006 * k],
      [top - 0.012 * k, 0.037 * fw, 0.041 * k, 0, -0.006 * k, 2, hi ? C.trim : accent],
      [top, 0.036 * fw, 0.039 * k, 0, -0.006 * k, 2, hi ? C.trim : accent],
      [top + 0.002 * k, 0.026 * fw, 0.028 * k, 0, -0.006 * k, 2, dark],
    ], 12));
    if (hi) add('foot' + sfx, 'solid', cyl(C.trim, 0.0385 * fw, 0.0385 * fw, 0.014 * k, 0, 0.03 * k, -0.004 * k, 12));
  }

  // ---- head
  const hc = D.headC, R = Rh;
  const hp = (g, x, y, z, rx = 0, ry = 0, rz = 0) => xf(g, hc.x + x * R, hc.y + y * R, hc.z + z * R, rx, ry, rz);
  add('head', 'skin', cyl(skin, r(0.037), r(0.041), 0.09 * H, 0, 0.012 * H, -0.004 * H, 12));
  add('head', 'skin', hp(loft(skin, [
    [-1.08, 0.10, 0.12, 0, 0.14], [-1.0, 0.36, 0.40, 0, 0.13], [-0.8, 0.58, 0.66, 0, 0.09], [-0.5, 0.76, 0.84, 0, 0.04],
    [-0.15, 0.87, 0.94, 0, 0.01], [0.25, 0.90, 0.98, 0, 0], [0.6, 0.80, 0.88, 0, -0.01], [0.88, 0.55, 0.62, 0, -0.02],
    [1.02, 0.28, 0.32, 0, -0.02], [1.08, 0.05, 0.06, 0, -0.02],
  ].map((q) => [q[0] * R, q[1] * R, q[2] * R, 0, q[4] * R]), 20), 0, 0, 0));
  for (const sx of [1, -1]) {
    add('head', 'skin', hp(ell(skin, 0.09 * R, 0.2 * R, 0.13 * R), sx * 0.88, -0.04, -0.02));
    add('head', 'solid', hp(ell(white, 0.19 * R, 0.19 * R, 0.1 * R), sx * 0.36, 0.08, 0.86));
    add('head', 'solid', hp(ell('#15100c', 0.115 * R, 0.13 * R, 0.05 * R, 0, 0, 0, 8, 6), sx * 0.34, 0.075, 0.935));
    add('head', 'skin', hp(xf(ell(skin, 0.225 * R, 0.13 * R, 0.13 * R, 0, 0, 0, 10, 6), 0, 0, 0, 0, 0, sx * 0.12), sx * 0.365, 0.22, 0.85));
  }
  add('head', 'skin', hp(ell(skin, 0.12 * R, 0.17 * R, 0.15 * R, 0, 0, 0, 8, 6), 0, -0.15, 0.96));

  const hair = (g) => add('head', 'solid', g);
  // swinging hair piece (ponytail / dreads / long hair): its own little bone so it can lag and hang with gravity
  let tailP = null;
  const mkTail = (x, y, z) => { tailP = new THREE.Vector3(hc.x + x * R, hc.y + y * R, hc.z + z * R); mk('tail', bones.head, tailP.x, tailP.y, tailP.z); };
  const tail = (g) => { g.translate(-tailP.x, -tailP.y, -tailP.z); add('tail', 'solid', g); };
  const capG = (sc = 1.045, yb = 0.5) => {
    const q = [[yb, 0.84, 0.93], [0.75, 0.7, 0.79], [0.94, 0.46, 0.52], [1.05, 0.22, 0.25], [1.1, 0.04, 0.04]];
    hair(hp(loft(hairC, q.map((a) => [a[0] * R * (0.5 + sc / 2), a[1] * R * sc, a[2] * R * sc, 0, -0.02 * R]), 18), 0, 0, 0));
    hair(hp(ell(hairC, 0.86 * R * sc, 0.78 * R * sc, 0.74 * R * sc, 0, 0, 0, 14, 10), 0, 0.02, -0.3));
  };
  let hairTop = 1.08;
  if (style === 'buzz') capG(1.03, 0.52);
  else if (style === 'afro') {
    hair(hp(ell(hairC, 1.34 * R, 1.22 * R, 1.3 * R, 0, 0, 0, 18, 14), 0, 0.82, -0.3));
    hair(hp(ell(hairC, 0.9 * R, 0.8 * R, 0.8 * R, 0, 0, 0, 12, 8), 0, 0.0, -0.4));
    hairTop = 2.04;
  } else if (style === 'mohawk') {
    for (let i = 0; i < 7; i++) {
      const a = THREE.MathUtils.lerp(0.95, -1.75, i / 6), hgt = (0.55 + 0.4 * Math.sin(Math.PI * (i + 0.6) / 7)) * R;
      const g = cone(hairC, 0.3 * R, hgt * 1.15, 6); g.scale(0.5, 1, 1);
      hair(hp(xf(g, 0, 0, 0, a, 0, 0), 0, 0.98 * Math.cos(a), 0.9 * Math.sin(a) - 0.02));
    }
    hair(hp(ell(hairC, 0.13 * R, 1.06 * R, 0.96 * R, 0, 0, 0, 8, 12), 0, 0.03, -0.06));
    hairTop = 1.9;
  } else if (style === 'flattop') {
    capG(1.035, 0.5);
    hair(hp(loft(hairC, [[0.6 * R, 0.76 * R, 0.82 * R, 0, 0, 3], [1.0 * R, 0.82 * R, 0.88 * R, 0, 0, 3.5], [1.46 * R, 0.88 * R, 0.94 * R, 0, 0, 4], [1.52 * R, 0.84 * R, 0.9 * R, 0, 0, 4]], 16), 0, 0, -0.04));
    hairTop = 1.52;
  } else if (style === 'ponytail') {
    capG(1.06, 0.46);
    hair(hp(ell(hairC, 0.2 * R, 0.2 * R, 0.2 * R), 0, 0.5, -1.02));
    hair(hp(ell(C.trim, 0.14 * R, 0.14 * R, 0.1 * R), 0, 0.46, -1.14));
    mkTail(0, 0.5, -1.0);
    tail(hp(xf(ell(hairC, 0.21 * R, 0.5 * R, 0.23 * R), 0, 0, 0, 0.5, 0, 0), 0, 0.1, -1.36));
    tail(hp(xf(ell(hairC, 0.17 * R, 0.52 * R, 0.19 * R), 0, 0, 0, 0.12, 0, 0), 0, -0.6, -1.5));
    tail(hp(ell(hairC, 0.1 * R, 0.2 * R, 0.11 * R), 0, -1.12, -1.53));
  } else if (style === 'dreads') {
    capG(1.07, 0.48);
    for (let i = 0; i < 13; i++) {
      const a = THREE.MathUtils.lerp(1.15, Math.PI * 2 - 1.15, i / 12); // angle from the front (+Z)
      const len = (1.25 + 0.3 * Math.sin(i * 2.3)) * R, sn = Math.sin(a), cs = Math.cos(a);
      const g = caps(hairC, 0.085 * R, len, 6);
      if (!tailP) mkTail(0, 0.62, -0.1);
      tail(hp(xf(g, 0, 0, 0, -0.1 * cs, 0, 0.1 * sn), 0.95 * sn, 0.3 - len / R * 0.42, 0.98 * cs - 0.05));
    }
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.42;
      hair(hp(xf(caps(hairC, 0.09 * R, 0.9 * R, 6), 0, 0, 0, -1.15, 0, 0), Math.sin(a) * 0.7, 0.86 + 0.1 * Math.cos(a), -0.35));
    }
    hairTop = 1.16;
  } else if (style === 'long') {
    capG(1.07, 0.44);
    mkTail(0, 0.5, -0.45);
    tail(hp(ell(hairC, 0.98 * R, 1.2 * R, 0.6 * R, 0, 0, 0, 14, 10), 0, -0.55, -0.55));
    for (const sx of [1, -1]) tail(hp(ell(hairC, 0.2 * R, 0.95 * R, 0.42 * R), sx * 0.86, -0.5, 0.02));
    hairTop = 1.14;
  } else if (style === 'bun') {
    capG(1.05, 0.48);
    hair(hp(ell(hairC, 0.42 * R, 0.4 * R, 0.42 * R, 0, 0, 0, 12, 10), 0, 1.12, -0.5));
    hair(hp(xf(torus(C.trim, 0.26 * R, 0.07 * R, 6, 14), 0, 0, 0, -0.42, 0, 0), 0, 0.9, -0.4));
    hairTop = 1.5;
  } else if (style === 'spiky') {
    capG(1.05, 0.5);
    const dirs = [[0, 0]];
    for (let i = 0; i < 6; i++) dirs.push([0.62, i / 6 * Math.PI * 2 + 0.5]);
    for (let i = 0; i < 8; i++) dirs.push([1.15, i / 8 * Math.PI * 2]);
    for (const [pol, az] of dirs) {
      if (pol > 1 && Math.abs(Math.cos(az)) > 0.8 && Math.cos(az) > 0) continue; // keep the face clear
      const g = cone(hairC, 0.24 * R, 0.62 * R, 6);
      const dx = Math.sin(pol) * Math.sin(az), dy = Math.cos(pol), dz = Math.sin(pol) * Math.cos(az);
      _q.setFromUnitVectors(_v.set(0, 1, 0), new THREE.Vector3(dx, dy, dz));
      g.applyQuaternion(_q);
      hair(hp(g, dx * 0.82, 0.1 + dy * 0.88, dz * 0.86 - 0.03));
    }
    hairTop = 1.6;
  }
  D.headTop = hc.y + hairTop * R;
  const faceHair = lum(hairC) > 0.55 && style !== 'buzz' ? shade(hairC, 0.8) : hairC;
  if (ex.has('beard')) {
    hair(hp(ell(faceHair, 0.5 * R, 0.44 * R, 0.5 * R, 0, 0, 0, 12, 8), 0, -0.84, 0.52));
    for (const sx of [1, -1]) {
      hair(hp(ell(faceHair, 0.36 * R, 0.44 * R, 0.52 * R), sx * 0.5, -0.62, 0.3));
      hair(hp(ell(faceHair, 0.15 * R, 0.46 * R, 0.3 * R), sx * 0.8, -0.24, 0.1));
      hair(hp(xf(ell(faceHair, 0.22 * R, 0.085 * R, 0.1 * R, 0, 0, 0, 8, 6), 0, 0, 0, 0, 0, -sx * 0.35), sx * 0.2, -0.36, 0.9));
    }
  }
  if (ex.has('goatee')) {
    hair(hp(ell(faceHair, 0.27 * R, 0.3 * R, 0.3 * R, 0, 0, 0, 10, 8), 0, -0.92, 0.6));
    for (const sx of [1, -1]) {
      hair(hp(xf(ell(faceHair, 0.2 * R, 0.065 * R, 0.09 * R, 0, 0, 0, 8, 6), 0, 0, 0, 0, 0, -sx * 0.3), sx * 0.18, -0.35, 0.9));
      hair(hp(ell(faceHair, 0.06 * R, 0.2 * R, 0.08 * R, 0, 0, 0, 6, 6), sx * 0.34, -0.56, 0.82));
    }
  }
  if (ex.has('mustache')) {
    for (const sx of [1, -1]) {
      hair(hp(xf(ell(faceHair, 0.3 * R, 0.11 * R, 0.13 * R, 0, 0, 0, 10, 6), 0, 0, 0, 0, sx * 0.3, -sx * 0.32), sx * 0.22, -0.37, 0.9));
      hair(hp(ell(faceHair, 0.09 * R, 0.24 * R, 0.1 * R, 0, 0, 0, 6, 6), sx * 0.47, -0.58, 0.76));
    }
  }
  if (ex.has('headband')) {
    const g = torus(C.trim, 1, 0.07, 6, 28); g.scale(0.89 * R, 2.3 * R, 0.975 * R);
    hair(hp(xf(g, 0, 0, 0, -0.1, 0, 0), 0, 0.5, -0.02));
  }
  if (ex.has('goggles')) {
    const g = torus(dark, 1, 0.045, 6, 28); g.scale(0.9 * R, 2.2 * R, 0.97 * R);
    hair(hp(g, 0, 0.12, -0.03));
    for (const sx of [1, -1]) {
      const fr = cyl(dark, 0.3 * R, 0.3 * R, 0.2 * R, 0, 0, 0, 14); fr.rotateX(Math.PI / 2);
      hair(hp(xf(fr, 0, 0, 0, 0, sx * 0.3, 0), sx * 0.37, 0.12, 0.84));
      const ln = ell('#5ff2ff', 0.24 * R, 0.24 * R, 0.07 * R, 0, 0, 0, 12, 6);
      hair(hp(xf(ln, 0, 0, 0, 0, sx * 0.3, 0), sx * 0.4, 0.12, 0.95));
    }
    hair(hp(box(dark, 0.22 * R, 0.1 * R, 0.1 * R), 0, 0.14, 0.95));
  }

  // ---- assemble: one mesh per (bone, material)
  let draws = 0;
  for (const name in parts) {
    for (const mk2 of ['skin', 'solid', 'jersey']) {
      const list = parts[name][mk2];
      if (!list.length) continue;
      const g = list.length > 1 ? mergeGeometries(list, false) : list[0];
      for (const q of list) if (q !== g) q.dispose();
      const m = new THREE.Mesh(g, mats[mk2]);
      m.castShadow = true; m.receiveShadow = false; m.name = name + ':' + mk2;
      bones[name].add(m); draws++;
    }
  }
  // ---- animated face bits
  const browC = lum(hairC) > 0.45 ? shade(hairC, 0.55) : (lum(hairC) < 0.02 && lum(skin) < 0.08 ? '#000000' : hairC);
  const face = {};
  const fm = (name, g, x, y, z) => {
    const m = new THREE.Mesh(g, mats.solid); m.position.set(hc.x + x * R, hc.y + y * R, hc.z + z * R);
    m.castShadow = false; bones.head.add(m); face[name] = m; draws++; return m;
  };
  if (!ex.has('goggles')) {
    fm('browL', ell(browC, 0.24 * R, 0.07 * R, 0.08 * R, 0, 0, 0, 8, 5), 0.37, 0.4, 0.89);
    fm('browR', ell(browC, 0.24 * R, 0.07 * R, 0.08 * R, 0, 0, 0, 8, 5), -0.37, 0.4, 0.89);
  }
  fm('mouth', ell('#3b1210', 0.25 * R, 0.07 * R, 0.07 * R, 0, 0, 0, 10, 6), 0, -0.53, 0.855);
  D.draws = draws;
  return { bones, mats, face, D, tex };
}
