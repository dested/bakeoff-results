// Builds the joint hierarchy and merged, vertex-coloured meshes of one player (all in H units, height = 1).
import * as THREE from 'three';
import { rgb, mix, scaleCol, loft, limb, ellipsoid, roundBox, xf, merge } from './geom.js';
import { makeJerseyTexture, makeBlobTexture } from './textures.js';

const PI = Math.PI;

export function makeDims(look) {
  const b = look.build ?? 0.5;
  const armK = look.armLength ?? (1.06 + 0.1 * (1 - b));
  return {
    b,
    hipY: 0.53, ankleH: 0.045, thigh: 0.25, shin: 0.235,
    hipHalf: 0.05 + 0.014 * b,
    waistUp: 0.09,                // spine joint above the pelvis joint
    shY: 0.195,                   // shoulder joint above the spine joint
    shHalf: 0.14 + 0.045 * b,
    neckY: 0.22,                 // head pivot above the spine joint
    upper: 0.19 * armK, fore: 0.17 * armK, handLen: 0.1,
    headR: 0.084,
    // radii
    thighR: 0.064 + 0.013 * b, armR: 0.04 + 0.01 * b,
  };
}

const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

// ---------------------------------------------------------------------------------------------------------------
function buildTorso(D, jerseyMat) {
  const b = D.b, N = 24;
  const wx = 0.108 + 0.03 * b, wz = 0.08 + 0.02 * b, cx = 0.138 + 0.037 * b, cz = 0.094 + 0.022 * b;
  const sx = D.shHalf + 0.012;
  const w = [1, 1, 1];
  const R = [
    [-0.04, wx * 0.97, wz * 0.97], [0, wx, wz], [0.07, wx * 1.07, wz * 1.05], [0.13, cx, cz], [0.175, sx, cz * 0.93],
    [0.205, sx * 0.72, wz * 0.9], [0.222, 0.06, 0.058], [0.232, 0.0, 0.0],
  ].map(([y, rx, rz]) => ({ y, rx, rz, c: w }));
  const yb = -0.04, yt = 0.232;
  const g = loft(R, N, {
    start: PI / 2,
    uv: (i, j, p, uv, off) => { uv[off] = j / N; uv[off + 1] = (p[1] - yb) / (yt - yb); },
  });
  return new THREE.Mesh(g, jerseyMat);
}

function buildPelvis(D, C) {
  const b = D.b;
  const rx = 0.105 + 0.022 * b, rz = 0.082 + 0.014 * b;
  const sh = C.shorts, tr = C.trim;
  const rings = [
    { y: -0.085, rx: 0, rz: 0, c: sh }, { y: -0.075, rx: rx * 0.62, rz: rz * 0.7, c: sh }, { y: -0.04, rx: rx * 0.97, rz: rz * 0.97, c: sh },
    { y: 0.0, rx: rx * 1.02, rz: rz * 1.0, c: sh }, { y: 0.05, rx: rx * 0.98, rz: rz * 0.98, c: sh }, { y: 0.074, rx: rx * 0.95, rz: rz * 0.95, c: sh },
    { y: 0.0745, rx: rx * 0.96, rz: rz * 0.96, c: tr }, { y: 0.1, rx: rx * 0.94, rz: rz * 0.94, c: tr },
  ];
  const g = loft(rings, 20);
  // side stripe on each hip
  const stripes = [];
  for (const s of [-1, 1]) {
    const st = ellipsoid(0.006, 0.07, 0.03, C.stripe, 8, 6);
    xf(st, [s * (rx * 0.99), -0.0, 0.0]);
    stripes.push(st);
  }
  return merge([g, ...stripes]);
}

function buildThigh(D, C, s) {
  const L = D.thigh;
  const g = limb(L, {
    r0: D.thighR, r1: 0.05 + 0.008 * D.b, cap0: D.thighR * 0.6, cap1: 0.05 + 0.006 * D.b, N: 16,
    prof: (t) => (t < 0.46 ? 1.1 : t < 0.66 ? 1.1 - 0.13 * ((t - 0.46) / 0.2) : 0.97),
    bands: [[0.6, C.shorts], [0.64, C.trim], [1, C.skin]], steps: 6,
  });
  // outer stripe along the shorts leg
  const st = ellipsoid(0.0045, 0.085, 0.014, C.stripe, 8, 6);
  xf(st, [s * (D.thighR * 1.1), -0.075, 0]);
  return merge([g, st]);
}

function buildShin(D, C) {
  const L = D.shin;
  return limb(L, {
    r0: 0.043 + 0.008 * D.b, r1: 0.032 + 0.005 * D.b, cap0: 0.018, cap1: 0.03, N: 16,
    prof: (t) => 1 + 0.2 * Math.sin(Math.PI * Math.min(1, t / 0.62)) * (t < 0.62 ? 1 : 0) + (t > 0.9 ? 0.12 : 0),
    bands: [[0.08, C.skin], [0.19, C.sockTrim], [0.27, C.sockSec], [1, C.sock]], steps: 5,
  });
}

function buildFoot(D, C) {
  const parts = [];
  const sole = roundBox(0.037, 0.0085, 0.098, C.sole, 0.5, 14, 8); xf(sole, [0, -0.0365, 0.045]);
  const upper = roundBox(0.034, 0.03, 0.082, C.shoe, 0.55, 14, 8); xf(upper, [0, -0.004, 0.042]);
  const toe = ellipsoid(0.033, 0.026, 0.045, C.shoe, 12, 8); xf(toe, [0, -0.012, 0.1]);
  const toeCap = ellipsoid(0.0335, 0.0215, 0.02, C.shoeAcc, 12, 8); xf(toeCap, [0, -0.015, 0.132]);
  const collar = roundBox(0.036, 0.034, 0.042, C.shoe, 0.5, 12, 8); xf(collar, [0, 0.026, -0.008]);
  const heel = ellipsoid(0.031, 0.03, 0.026, C.shoeAcc, 10, 6); xf(heel, [0, -0.004, -0.04]);
  const stripe = ellipsoid(0.0045, 0.022, 0.055, C.shoeAcc, 6, 5);
  const s1 = stripe.clone(); xf(s1, [0.0345, -0.004, 0.035], [0, 0, -0.25]);
  const s2 = stripe.clone(); xf(s2, [-0.0345, -0.004, 0.035], [0, 0, 0.25]);
  parts.push(sole, upper, toe, toeCap, collar, heel, s1, s2);
  return merge(parts);
}

function buildUpperArm(D, C, sleeve) {
  const L = D.upper, r0 = D.armR;
  const bands = sleeve ? [[1, C.sleeve]] : [[1, C.skin]];
  const g = limb(L, { r0: r0 * 1.06, r1: r0 * 0.88, cap0: r0 * 1.0, cap1: r0 * 0.8, N: 12, bands, prof: (t) => 1 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 1.6)), steps: 4 });
  return g;
}

function buildForeArm(D, C, sleeve, wrist) {
  const L = D.fore, r0 = D.armR * 0.88;
  const base = sleeve ? C.sleeve : C.skin;
  const bands = wrist ? [[0.78, base], [0.97, C.wrist], [1, base]] : [[1, base]];
  return limb(L, { r0, r1: r0 * 0.74, cap0: r0 * 0.7, cap1: r0 * 0.5, N: 12, bands, prof: (t) => (wrist && t > 0.78 && t < 0.97 ? 1.17 : 1) * (1 + 0.1 * Math.sin(Math.PI * t * 0.9)), steps: 4 });
}

function buildHand(D, C) {
  const k = 1.32; // big arcade hands
  const palm = roundBox(0.0165 * k, 0.042 * k, 0.03 * k, C.skin, 0.55, 12, 8); xf(palm, [0, -0.046 * k, 0.003]);
  const fing = roundBox(0.0135 * k, 0.034 * k, 0.029 * k, C.skin, 0.55, 12, 8); xf(fing, [0, -0.1 * k, 0.012 * k], [0.28, 0, 0]);
  const thumb = ellipsoid(0.0105 * k, 0.03 * k, 0.011 * k, C.skin, 8, 6); xf(thumb, [0, -0.058 * k, 0.034 * k], [0.7, 0, 0]);
  return merge([palm, fing, thumb]);
}

// ---------------------------------------------------------------------------------------------------------------
/** Head mesh (skin + face + hair + beard + headband + neck merged). Returns { head, swing? } */
function buildHead(D, look, C) {
  const parts = [];
  const hr = D.headR;
  const cy = 0.078;               // head centre above the head pivot
  const skin = C.skin, hair = C.hair;
  const dark = [0.03, 0.02, 0.02];
  // neck
  const neck = limb(0.07, { r0: 0.04 + 0.006 * D.b, r1: 0.042 + 0.006 * D.b, cap0: 0.0, cap1: 0.0, N: 10, bands: [[1, C.skinShade]], steps: 1 });
  xf(neck, [0, 0.04, 0]);
  parts.push(neck);
  // skull + jaw
  const skull = ellipsoid(0.078, 0.086, 0.083, skin, 16, 12); xf(skull, [0, cy, 0]);
  const jaw = ellipsoid(0.064, 0.05, 0.066, skin, 14, 8); xf(jaw, [0, cy - 0.04, 0.012]);
  parts.push(skull, jaw);
  // ears, nose
  for (const s of [-1, 1]) { const e = ellipsoid(0.012, 0.022, 0.014, C.skinShade, 8, 6); xf(e, [s * 0.078, cy - 0.002, -0.004]); parts.push(e); }
  const nose = ellipsoid(0.013, 0.017, 0.016, C.skinShade, 8, 6); xf(nose, [0, cy - 0.018, 0.081]); parts.push(nose);
  // eyes + brows
  for (const s of [-1, 1]) {
    const w = ellipsoid(0.0165, 0.0105, 0.007, [0.92, 0.92, 0.9], 10, 6); xf(w, [s * 0.032, cy + 0.016, 0.0735], [0, s * 0.18, 0]);
    const p = ellipsoid(0.0075, 0.0085, 0.0045, dark, 8, 6); xf(p, [s * 0.032, cy + 0.0155, 0.079], [0, s * 0.18, 0]);
    const br = roundBox(0.02, 0.0048, 0.006, look.hairCol ? hair : scaleCol(hair, 0.75), 0.5, 8, 5); xf(br, [s * 0.032, cy + 0.037, 0.0745], [0, s * 0.18, -s * 0.12]);
    parts.push(w, p, br);
  }
  // hair
  const hs = look.hair || 'bald';
  let swing = null;
  const cap = (ry = 0.07, oy = 0.022, oz = -0.012, k = 1.04) => { const h = ellipsoid(0.08 * k, ry, 0.084 * k, hair, 16, 10); xf(h, [0, cy + oy, oz]); return h; };
  if (hs === 'fade') {
    parts.push(cap(0.066, 0.026, -0.01, 1.03));
    // darker sides (fade) as skin-ish shading
    for (const s of [-1, 1]) { const f = ellipsoid(0.005, 0.034, 0.046, mix(skin, hair, 0.5), 10, 8); xf(f, [s * 0.0752, cy + 0.016, -0.022]); parts.push(f); }
  } else if (hs === 'afro') {
    const a = ellipsoid(0.126, 0.116, 0.118, hair, 20, 14); xf(a, [0, cy + 0.03, -0.044]); parts.push(a);
  } else if (hs === 'flattop') {
    parts.push(cap(0.062, 0.02, -0.01, 1.03));
    const t = roundBox(0.083, 0.045, 0.088, hair, 0.28, 16, 8); xf(t, [0, cy + 0.082, -0.008]); parts.push(t);
  } else if (hs === 'mohawk') {
    parts.push(cap(0.055, 0.03, -0.012, 1.0));
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), z = -0.072 + t * 0.14, ang = (t - 0.5) * 2;
      const hgt = 0.044 + 0.036 * Math.sin(Math.PI * (0.15 + 0.7 * t));
      const sp = ellipsoid(0.013, hgt, 0.02, hair, 8, 6);
      xf(sp, [0, cy + 0.07 * Math.sqrt(Math.max(0, 1 - (z / 0.088) ** 2)) + hgt * 0.7, z], [-ang * 0.3, 0, 0]); parts.push(sp);
    }
  } else if (hs === 'ponytail') {
    parts.push(cap(0.066, 0.026, -0.01, 1.03));
    const tie = ellipsoid(0.018, 0.016, 0.016, scaleCol(mix(hair, C.trim, 0.6), 1), 8, 6); xf(tie, [0, cy + 0.04, -0.085]); parts.push(tie);
    const tail = limb(0.17, { r0: 0.022, r1: 0.008, cap0: 0.02, cap1: 0.012, N: 8, bands: [[1, hair]], steps: 3, prof: (t) => 1 + 0.5 * Math.sin(Math.PI * t) });
    xf(tail, [0, cy + 0.038, -0.088]);
    swing = { geo: tail, pivot: [0, cy + 0.038, -0.088], kind: 'tail' };
  } else if (hs === 'bun') {
    parts.push(cap(0.066, 0.026, -0.01, 1.03));
    const bun = ellipsoid(0.04, 0.036, 0.04, hair, 12, 8); xf(bun, [0, cy + 0.1, -0.03]); parts.push(bun);
    const band = ellipsoid(0.027, 0.01, 0.027, C.trim, 8, 5); xf(band, [0, cy + 0.082, -0.03]); parts.push(band);
  } else if (hs === 'braids') {
    parts.push(cap(0.066, 0.026, -0.01, 1.03));
    const bs = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = PI * (0.62 + 0.76 * (i / (n - 1)));            // around the back half of the head
      const rx = Math.sin(a) * 0.078, rz = Math.cos(a) * 0.082;
      const len = 0.17 + 0.035 * Math.sin(i * 1.7);
      const br = limb(len, { r0: 0.0105, r1: 0.008, cap0: 0.01, cap1: 0.012, N: 6, bands: [[0.9, hair], [1, C.trim]], steps: 3 });
      xf(br, [rx, cy + 0.0, rz], [0, 0, 0]);
      bs.push(br);
    }
    swing = { geo: merge(bs), pivot: [0, cy + 0.0, -0.02], kind: 'braids' };
  }
  // beard
  if (look.beard) {
    const bc = scaleCol(hair, 0.8);
    const bd = ellipsoid(0.07, 0.052, 0.066, bc, 14, 8); xf(bd, [0, cy - 0.058, 0.02]); parts.push(bd);
    const mu = ellipsoid(0.03, 0.01, 0.014, bc, 10, 6); xf(mu, [0, cy - 0.026, 0.078]); parts.push(mu);
    for (const s of [-1, 1]) { const sb = ellipsoid(0.012, 0.045, 0.045, bc, 8, 6); xf(sb, [s * 0.07, cy - 0.025, 0.012]); parts.push(sb); }
  }
  // headband
  if (look.headband) {
    const hb = loft([
      { y: cy + 0.032, rx: 0.0735, rz: 0.0795, c: C.band }, { y: cy + 0.034, rx: 0.0755, rz: 0.0815, c: C.band },
      { y: cy + 0.056, rx: 0.0735, rz: 0.0795, c: C.band }, { y: cy + 0.058, rx: 0.07, rz: 0.076, c: C.band },
    ], 18);
    xf(hb, [0, 0, -0.004], [0.06, 0, 0]);
    parts.push(hb);
  }
  const head = merge(parts);
  // mouth lives in its own mesh (animated)
  const mouth = ellipsoid(0.021, 0.011, 0.005, [0.16, 0.02, 0.03], 10, 6);
  xf(mouth, [0, cy - 0.04, 0.0775]);
  // eyelids for blinking: two skin-coloured ellipsoids centred on the eyes, scaled in y by the model (hidden otherwise)
  const lidParts = [];
  for (const s of [-1, 1]) {
    const l = ellipsoid(0.0185, 0.0122, 0.0095, skin, 10, 6);
    xf(l, [s * 0.032, 0, 0.0742], [0, s * 0.18, 0]);
    lidParts.push(l);
  }
  const lids = merge(lidParts);
  return { head, mouth, lids, swing, cy, hairTop: { afro: 0.055, mohawk: 0.07, flattop: 0.04, bun: 0.05 }[hs] || 0.0 };
}

// ---------------------------------------------------------------------------------------------------------------
function mkGroup(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function mkMesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; parent.add(m); return m;
}

export function buildPlayer({ look, colors, number, name }) {
  const D = makeDims(look);
  const skin = rgb(look.skin);
  const hairC = rgb(look.hairColor ?? 0x111111);
  const prim = rgb(colors.primary), sec = rgb(colors.secondary), trim = rgb(colors.trim), shoe = rgb(colors.shoe);
  const shoeLum = lum(shoe);
  const C = {
    skin, skinShade: scaleCol(skin, 0.86), hair: hairC,
    shorts: prim, trim, stripe: sec,
    sock: prim, sockTrim: trim, sockSec: sec,
    shoe, shoeAcc: shoeLum > 0.35 ? scaleCol(shoe, 0.45) : mix(trim, [1, 1, 1], 0.4),
    sole: shoeLum > 0.5 ? [0.05, 0.05, 0.06] : [0.92, 0.92, 0.9],
    sleeve: lum(sec) >= 0.05 ? sec : lum(trim) >= 0.05 ? trim : mix(sec, [0.3, 0.3, 0.3], 0.5), wrist: [0.95, 0.95, 0.95], band: sec,
  };
  // contrast tweaks: wristbands/headband
  if (lum(prim) > 0.6) { C.band = lum(sec) > 0.5 ? scaleCol(trim, 0.8) : sec; }
  look = { ...look, hairCol: true };

  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.0, emissive: 0x000000 });
  bodyMat.userData.base = 0.022;
  const jerseyTex = makeJerseyTexture(colors, number, name, look.skin);
  const jerseyMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.78, metalness: 0.0, emissive: 0x000000 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.5, emissive: 0x000000 });
  const geos = [];

  const root = new THREE.Group();
  const scaleG = mkGroup(root); scaleG.scale.setScalar(look.height);
  const tilt = mkGroup(scaleG);
  const pelvis = mkGroup(tilt, 0, D.hipY, 0);
  const meshes = [];
  const add = (parent, geo, mat, x, y, z) => { geos.push(geo); const m = mkMesh(parent, geo, mat, x, y, z); meshes.push(m); return m; };
  add(pelvis, buildPelvis(D, C), bodyMat);
  const spine = mkGroup(pelvis, 0, D.waistUp, 0);
  const torso = mkMesh(spine, buildTorso(D, jerseyMat).geometry, jerseyMat); geos.push(torso.geometry); meshes.push(torso);

  const H = buildHead(D, look, C);
  const neck = mkGroup(spine, 0, D.neckY, 0);
  const head = mkGroup(neck, 0, 0, 0);
  add(head, H.head, bodyMat);
  const mouth = add(head, H.mouth, mouthMat, 0, 0, 0);
  mouth.position.set(0, H.cy - 0.04, 0.0775); mouth.geometry.translate(0, -(H.cy - 0.04), -0.0775);
  const lids = add(head, H.lids, bodyMat, 0, H.cy + 0.016, 0); lids.visible = false;
  let swing = null;
  if (H.swing) {
    swing = mkGroup(head, H.swing.pivot[0], H.swing.pivot[1], H.swing.pivot[2]);
    geos.push(H.swing.geo);
    const g = H.swing.geo;
    g.translate(-H.swing.pivot[0], -H.swing.pivot[1], -H.swing.pivot[2]);
    const m = mkMesh(swing, g, bodyMat); meshes.push(m);
    swing.userData.kind = H.swing.kind;
  }

  const sh = [], el = [], wr = [], hip = [], kn = [], an = [];
  for (let k = 0; k < 2; k++) {
    const s = k === 0 ? 1 : -1;                           // +x = the character's left
    const sleeve = !!look.sleeve && k === (look.sleeveArm === 'L' ? 0 : 1);   // default: the right (shooting) arm
    const wrist = !!look.wristbands;
    sh[k] = mkGroup(spine, s * D.shHalf, D.shY, 0);
    add(sh[k], buildUpperArm(D, C, sleeve), bodyMat);
    el[k] = mkGroup(sh[k], 0, -D.upper, 0);
    add(el[k], buildForeArm(D, C, sleeve, wrist), bodyMat);
    wr[k] = mkGroup(el[k], 0, -D.fore, 0);
    add(wr[k], buildHand(D, C), bodyMat);
    hip[k] = mkGroup(pelvis, s * D.hipHalf, 0, 0);
    add(hip[k], buildThigh(D, C, s), bodyMat);
    kn[k] = mkGroup(hip[k], 0, -D.thigh, 0);
    add(kn[k], buildShin(D, C), bodyMat);
    an[k] = mkGroup(kn[k], 0, -D.shin, 0);
    add(an[k], buildFoot(D, C), bodyMat);
  }

  // blob shadow (child of root, counter-offset in y by the model)
  const blobMat = new THREE.MeshBasicMaterial({ map: makeBlobTexture(), transparent: true, depthWrite: false, opacity: 0.8 });
  const blobGeo = new THREE.PlaneGeometry(1, 1); blobGeo.rotateX(-Math.PI / 2);
  const blob = new THREE.Mesh(blobGeo, blobMat); blob.renderOrder = 1; blob.frustumCulled = false;
  root.add(blob);

  return {
    D, C, root, scaleG, tilt, pelvis, spine, neck, head, mouth, lids, hairTop: H.hairTop, headCy: H.cy, swing, sh, el, wr, hip, kn, an, meshes, blob,
    bodyMat, jerseyMat, mouthMat, jerseyTex, geos, blobMat, blobGeo,
  };
}
