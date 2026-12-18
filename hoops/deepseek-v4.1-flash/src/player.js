import * as THREE from 'three';
import { TAU, clamp, lerp, damp, smoothstep, easeInOut } from './utils.js';

const V3 = THREE.Vector3;
const deg = (d) => (d * Math.PI) / 180;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function numberTexture(def, team, back) {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const num = String(def.number);
  if (back) {
    g.font = '400 150px Bungee, Impact, sans-serif';
    g.lineWidth = 14; g.strokeStyle = team.secondary;
    g.strokeText(num, 128, 108);
    g.fillStyle = team.ink; g.fillText(num, 128, 108);
    g.font = '700 36px Rajdhani, Arial, sans-serif';
    g.lineWidth = 8; g.strokeStyle = team.secondary;
    g.strokeText(def.short, 128, 218);
    g.fillStyle = team.ink; g.fillText(def.short, 128, 218);
  } else {
    g.font = '400 68px Bungee, Impact, sans-serif';
    g.lineWidth = 12; g.strokeStyle = team.secondary;
    g.strokeText(team.abbr, 128, 70);
    g.fillStyle = team.ink; g.fillText(team.abbr, 128, 70);
    g.font = '400 116px Bungee, Impact, sans-serif';
    g.lineWidth = 12; g.strokeStyle = team.secondary;
    g.strokeText(num, 128, 166);
    g.fillStyle = team.ink; g.fillText(num, 128, 166);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const STD = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.02, ...o });

export function createRig(def, team) {
  const outer = new THREE.Group();
  const spinner = new THREE.Group(); outer.add(spinner);
  const body = new THREE.Group(); spinner.add(body);

  const heightScale = def.height / 2.0;
  const widthScale = def.build * (0.9 + 0.1 * heightScale);
  body.scale.set(widthScale, heightScale, widthScale);

  const skinMat = STD(def.skin, { roughness: 0.58 });
  const jerseyMat = STD(team.primary, { roughness: 0.55 });
  const shortsMat = STD(team.secondary, { roughness: 0.6 });
  const accentMat = STD(team.accent, { roughness: 0.45, emissive: team.accent, emissiveIntensity: 0.22 });
  const trimMat = STD(team.ink, { roughness: 0.5 });
  const whiteMat = STD('#f5f2ea', { roughness: 0.5 });
  const darkMat = STD('#12101c', { roughness: 0.55 });
  const hairMat = STD(def.hairColor, { roughness: 0.72 });
  const accMat = STD(def.accColor, { roughness: 0.5, emissive: def.accColor, emissiveIntensity: 0.16 });
  const soleMat = STD(team.secondary, { roughness: 0.6 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x141018 });
  const sockMat = STD('#f2efe6', { roughness: 0.7 });

  const meshes = [];
  function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, shadow = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx, sy, sz);
    if (shadow) m.castShadow = true;
    parent.add(m); meshes.push(m);
    return m;
  }

  /* ---------------- torso ---------------- */
  // shorts (main body)
  add(body, new THREE.CylinderGeometry(0.285, 0.305, 0.38, 14), shortsMat, 0, 1.00, 0, 0, 0, 0, 1, 1, 0.7);
  // waistband
  add(body, new THREE.CylinderGeometry(0.272, 0.28, 0.075, 14), accentMat, 0, 1.20, 0, 0, 0, 0, 1, 1, 0.7, false);
  // side stripes on shorts
  for (const s of [-1, 1]) {
    add(body, new THREE.BoxGeometry(0.035, 0.34, 0.16), accentMat, s * 0.275, 1.0, 0, 0, 0, 0, 1, 1, 1, false);
  }
  // jersey torso
  const torsoGeo = new THREE.CapsuleGeometry(0.235, 0.25, 7, 16);
  add(body, torsoGeo, jerseyMat, 0, 1.40, 0, 0, 0, 0, 1.18, 0.86, 0.67);
  // chest / shoulder trim panels
  for (const s of [-1, 1]) {
    add(body, new THREE.BoxGeometry(0.03, 0.46, 0.2), accentMat, s * 0.274, 1.39, 0, 0, 0, 0, 1, 1, 1, false);
  }
  // collar
  add(body, new THREE.CylinderGeometry(0.105, 0.125, 0.055, 12), accentMat, 0, 1.71, 0, 0, 0, 0, 1, 1, 0.9, false);

  // decals
  const backTex = numberTexture(def, team, true);
  const frontTex = numberTexture(def, team, false);
  const backMat = new THREE.MeshStandardMaterial({ map: backTex, transparent: true, alphaTest: 0.06, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1 });
  const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, transparent: true, alphaTest: 0.06, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1 });
  const backPlate = add(body, new THREE.PlaneGeometry(0.43, 0.43), backMat, 0, 1.40, -0.166, 0, Math.PI, 0, 1, 1, 1, false);
  const frontPlate = add(body, new THREE.PlaneGeometry(0.38, 0.38), frontMat, 0, 1.40, 0.166, 0, 0, 0, 1, 1, 1, false);
  backPlate.renderOrder = 1; frontPlate.renderOrder = 1;

  // neck
  add(body, new THREE.CylinderGeometry(0.085, 0.095, 0.1, 10), skinMat, 0, 1.73, 0);

  /* ---------------- head ---------------- */
  const head = new THREE.Group();
  head.position.set(0, 1.86, 0.015);
  body.add(head);
  add(head, new THREE.SphereGeometry(0.16, 16, 14), skinMat, 0, 0, 0, 0, 0, 0, 0.96, 1.08, 1.0);
  // ears
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.035, 8, 6), skinMat, s * 0.155, -0.01, -0.005, 0, 0, 0, 0.6, 1, 1);
  // eyes + brows (for replays / close-ups)
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.018, 8, 6), eyeMat, s * 0.057, 0.025, 0.145, 0, 0, 0, 1.15, 1.0, 0.6, false);
    add(head, new THREE.BoxGeometry(0.055, 0.013, 0.018), hairMat, s * 0.058, 0.062, 0.146, 0, 0, s * -0.16, 1, 1, 1, false);
  }
  // nose + mouth hint
  add(head, new THREE.SphereGeometry(0.022, 6, 5), skinMat, 0, -0.005, 0.16, 0, 0, 0, 0.9, 1.15, 1.0, false);

  // hair styles
  const hs = def.hair;
  if (hs === 'mohawk') {
    for (let i = 0; i < 6; i++) {
      const z = -0.14 + i * 0.052;
      const h = 0.16 + 0.09 * Math.sin((i / 5) * Math.PI);
      add(head, new THREE.ConeGeometry(0.052, h, 5), hairMat, 0, 0.185 + h * 0.32, z, -0.18, 0, 0);
    }
    add(head, new THREE.BoxGeometry(0.2, 0.045, 0.25), hairMat, 0, 0.125, -0.03, 0, 0, 0, 1, 1, 1, false);
  } else if (hs === 'flattop') {
    add(head, new THREE.BoxGeometry(0.275, 0.19, 0.27), hairMat, 0, 0.195, -0.012);
    add(head, new THREE.BoxGeometry(0.288, 0.055, 0.282), hairMat, 0, 0.10, -0.008);
  } else if (hs === 'afro') {
    add(head, new THREE.SphereGeometry(0.235, 14, 11), hairMat, 0, 0.135, -0.025, 0, 0, 0, 1.06, 0.94, 1.08);
    add(head, new THREE.SphereGeometry(0.2, 12, 9), hairMat, 0, 0.02, -0.11, 0, 0, 0, 1.1, 1.05, 0.8);
  } else if (hs === 'bald') {
    // beard
    add(head, new THREE.SphereGeometry(0.135, 10, 8), hairMat, 0, -0.1, 0.075, 0.25, 0, 0, 1.0, 0.72, 0.82);
    add(head, new THREE.BoxGeometry(0.1, 0.03, 0.04), hairMat, 0, -0.035, 0.15, 0.1, 0, 0, 1, 1, 1, false);
  } else if (hs === 'dreads') {
    add(head, new THREE.SphereGeometry(0.172, 12, 9), hairMat, 0, 0.05, -0.02, 0, 0, 0, 1.0, 0.86, 1.02);
    for (let i = 0; i < 11; i++) {
      const a = (i / 10) * Math.PI * 1.25 - Math.PI * 0.12;
      const x = Math.cos(a) * 0.155 * (i < 8 ? 1 : -0.3);
      const z = -Math.sin(a) * 0.14 - 0.03;
      const len = 0.24 + (i % 3) * 0.045;
      const side = i === 8 || i === 9;
      add(head, new THREE.CapsuleGeometry(0.028, len, 3, 6), hairMat, side ? (i === 8 ? -0.15 : 0.15) : x, side ? -0.06 : -0.02 - len * 0.25, side ? 0.05 : z, side ? 0.12 : -0.12, 0, side ? (i === 8 ? 0.1 : -0.1) : x * 0.9);
    }
  } else if (hs === 'hightop') {
    add(head, new THREE.BoxGeometry(0.255, 0.3, 0.245), hairMat, 0, 0.245, -0.018);
    add(head, new THREE.BoxGeometry(0.27, 0.075, 0.26), hairMat, 0, 0.11, -0.012);
  } else if (hs === 'topknot') {
    add(head, new THREE.SphereGeometry(0.168, 12, 9), hairMat, 0, 0.06, -0.025, 0, 0, 0, 1.0, 0.82, 1.02);
    add(head, new THREE.SphereGeometry(0.075, 10, 8), hairMat, 0, 0.24, -0.03);
    add(head, new THREE.CylinderGeometry(0.045, 0.055, 0.07, 8), accentMat, 0, 0.19, -0.03);
  } else if (hs === 'visor') {
    // dark skull cap + gold visor band
    add(head, new THREE.SphereGeometry(0.17, 12, 9, 0, TAU, 0, Math.PI * 0.55), hairMat, 0, 0.015, -0.008, 0, 0, 0, 1.0, 0.95, 1.02);
    add(head, new THREE.BoxGeometry(0.3, 0.07, 0.09), darkMat, 0, 0.03, 0.135, -0.08, 0, 0);
    add(head, new THREE.BoxGeometry(0.26, 0.028, 0.02), accMat, 0, 0.03, 0.185, -0.08, 0, 0, 1, 1, 1, false);
    // chin strap
    add(head, new THREE.TorusGeometry(0.155, 0.016, 5, 14), darkMat, 0, -0.01, 0.0, 0.0, 0, 0, 1.0, 1.06, 1.0, false);
  }

  // accessories
  if (def.accessory === 'headband') {
    add(head, new THREE.TorusGeometry(0.158, 0.027, 6, 18), accMat, 0, 0.068, 0.004, Math.PI / 2, 0, 0, 1.0, 1.06, 1.0, false);
  } else if (def.accessory === 'beard' && hs !== 'bald') {
    add(head, new THREE.SphereGeometry(0.12, 9, 7), hairMat, 0, -0.1, 0.065, 0.3, 0, 0, 1.0, 0.7, 0.8);
  } else if (def.accessory === 'mask') {
    add(head, new THREE.BoxGeometry(0.32, 0.1, 0.05), darkMat, 0, -0.02, 0.152, 0, 0, 0);
  }

  /* ---------------- arms ---------------- */
  function buildArm(side) {
    const s = side === 'L' ? -1 : 1;
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.355, 1.595, 0);
    body.add(shoulder);
    const sleeve = def.accessory === 'sleeve' && side === 'L';
    const upperMat = sleeve ? accMat : skinMat;
    const foreMat = sleeve ? accMat : skinMat;
    // shoulder cap (jersey sleeve)
    add(shoulder, new THREE.SphereGeometry(0.105, 10, 8), jerseyMat, 0, -0.01, 0, 0, 0, 0, 1.06, 0.95, 0.9);
    add(shoulder, new THREE.CapsuleGeometry(0.082, 0.2, 5, 9), upperMat, 0, -0.18, 0);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.36, 0);
    shoulder.add(elbow);
    add(elbow, new THREE.CapsuleGeometry(0.068, 0.215, 5, 9), foreMat, 0, -0.165, 0);
    // hand
    add(elbow, new THREE.SphereGeometry(0.095, 10, 8), sleeve ? accMat : skinMat, 0, -0.375, 0, 0, 0, 0, 0.92, 1.05, 0.9);
    if (def.accessory === 'wristband') {
      add(elbow, new THREE.TorusGeometry(0.072, 0.024, 6, 12), accMat, 0, -0.30, 0, Math.PI / 2, 0, 0, 1, 1, 1, false);
    }
    if (def.accessory === 'sleeve' && side === 'L') {
      add(elbow, new THREE.TorusGeometry(0.075, 0.02, 6, 12), whiteMat, 0, -0.31, 0, Math.PI / 2, 0, 0, 1, 1, 1, false);
    }
    const hand = new THREE.Object3D();
    hand.position.set(0, -0.40, 0.015);
    elbow.add(hand);
    return { shoulder, elbow, hand };
  }
  const armL = buildArm('L');
  const armR = buildArm('R');

  /* ---------------- legs ---------------- */
  function buildLeg(side) {
    const s = side === 'L' ? -1 : 1;
    const hip = new THREE.Group();
    hip.position.set(s * 0.145, 0.92, 0);
    body.add(hip);
    // short leg
    add(hip, new THREE.CylinderGeometry(0.172, 0.185, 0.26, 10), shortsMat, 0, -0.10, 0, 0, 0, 0, 1, 1, 0.84);
    add(hip, new THREE.BoxGeometry(0.03, 0.24, 0.13), accentMat, s * 0.175, -0.10, 0, 0, 0, 0, 1, 1, 1, false);
    // thigh
    add(hip, new THREE.CapsuleGeometry(0.102, 0.23, 5, 9), skinMat, 0, -0.23, 0);
    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);
    // shin
    add(knee, new THREE.CapsuleGeometry(0.077, 0.27, 5, 9), skinMat, 0, -0.20, 0);
    // sock
    add(knee, new THREE.CylinderGeometry(0.082, 0.078, 0.14, 10), sockMat, 0, -0.345, 0);
    // sneaker
    add(knee, new THREE.BoxGeometry(0.145, 0.105, 0.31), whiteMat, 0, -0.43, 0.075);
    add(knee, new THREE.BoxGeometry(0.155, 0.055, 0.17), accentMat, 0, -0.408, 0.14, -0.12, 0, 0);
    add(knee, new THREE.BoxGeometry(0.155, 0.035, 0.325), soleMat, 0, -0.472, 0.078);
    return { hip, knee };
  }
  const legL = buildLeg('L');
  const legR = buildLeg('R');

  const rig = {
    outer, spinner, body, head,
    armL, armR, legL, legR,
    handL: armL.hand, handR: armR.hand,
    s: {
      bodyX: 0, bodyZ: 0, bodyY: 0, bodyPY: 0, headX: 0, headY: 0, spinY: 0,
      shLx: 0, shLz: -0.14, elLx: -0.18, shRx: 0, shRz: 0.14, elRx: -0.18,
      hipLx: 0, hipLz: -0.03, kneeLx: 0.05, hipRx: 0, hipRz: 0.03, kneeRx: 0.05,
    },
    heightScale, widthScale, def, team,
    animNodes: [],
    dispose() {
      outer.removeFromParent();
      for (const m of meshes) m.geometry.dispose();
      backTex.dispose(); frontTex.dispose();
    },
  };
  rig.animNodes = [spinner, body, head, armL.shoulder, armL.elbow, armR.shoulder, armR.elbow, legL.hip, legL.knee, legR.hip, legR.knee];
  outer.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return rig;
}

/* ------------------------------------------------------------------ */
/*  PROCEDURAL ANIMATION                                               */
/* ------------------------------------------------------------------ */
const SLOW = 16;
export function animateRig(rig, p, t, dt) {
  const T = {
    bodyX: 0, bodyZ: 0, bodyY: 0, bodyPY: 0, headX: 0, headY: 0, spinY: 0,
    shLx: 0, shLz: -0.14, elLx: -0.18, shRx: 0, shRz: 0.14, elRx: -0.18,
    hipLx: 0, hipLz: -0.03, kneeLx: 0.05, hipRx: 0, hipRz: 0.03, kneeRx: 0.05,
  };
  const speed = Math.hypot(p.vx || 0, p.vz || 0);
  const run = clamp(speed / 5.0, 0, 1.3);
  const phase = p.runPhase || 0;
  const act = p.action || 'idle';
  const at = p.actionT || 0;
  const k = p.actionDur > 0 ? clamp(at / p.actionDur, 0, 1) : 0;
  let directSpin = null;

  const loco = () => {
    const sw = Math.sin(phase) * 0.92 * Math.min(run, 1.15);
    const cw = Math.cos(phase);
    T.hipLx = -sw - 0.05;
    T.hipRx = sw - 0.05;
    T.kneeLx = 0.12 + Math.max(0, -sw * 1.05) + 0.3 * run;
    T.kneeRx = 0.12 + Math.max(0, sw * 1.05) + 0.3 * run;
    T.hipLz = -0.04; T.hipRz = 0.04;
    T.bodyX = 0.05 + 0.12 * Math.min(run, 1.2);
    T.bodyZ = cw * 0.035 * run;
    T.bodyPY = -0.035 * Math.min(run, 1.2) + Math.abs(Math.sin(phase)) * 0.03 * run;
    T.shLx = sw * 0.62 - 0.12;
    T.shRx = -sw * 0.62 - 0.12;
    T.shLz = -0.2; T.shRz = 0.2;
    T.elLx = -0.55 - 0.35 * run; T.elRx = -0.55 - 0.35 * run;
    T.headX = -0.03;
  };

  if (act === 'idle' || act === 'run' || act === 'inbound' || act === 'stand') {
    if (run > 0.25) loco();
    else {
      // breathing idle
      const br = Math.sin(t * 2.2 + p.idx * 1.4) * 0.012;
      T.bodyX = 0.03 + br;
      T.bodyPY = -0.015 + br;
      T.kneeLx = 0.1; T.kneeRx = 0.1;
      T.shLz = -0.16; T.shRz = 0.16;
      T.elLx = -0.22; T.elRx = -0.22;
    }
    if (p.stance === 'defense' && !p.hasBall) {
      // low defensive stance
      T.bodyPY = -0.11 + Math.sin(phase * 2) * 0.012 * run;
      T.bodyX = 0.16 + 0.12 * Math.min(run, 1.2);
      T.kneeLx = 0.66 + Math.max(0, Math.sin(phase) * 0.35) * run;
      T.kneeRx = 0.66 + Math.max(0, -Math.sin(phase) * 0.35) * run;
      T.hipLx = T.hipLx * 0.55 - 0.22; T.hipRx = T.hipRx * 0.55 - 0.22;
      T.hipLz = -0.14; T.hipRz = 0.14;
      T.shLx = -0.35; T.shRx = -0.35;
      T.shLz = -1.02; T.shRz = 1.02;
      T.elLx = -0.52; T.elRx = -0.52;
      T.headX = -0.06;
    } else if (p.hasBall) {
      // dribbling arm + protect arm
      const dp = p.dribblePhase || 0;
      T.shRx = -0.58 + Math.sin(dp * TAU) * 0.2;
      T.shRz = 0.3;
      T.elRx = -1.08 + Math.sin(dp * TAU + 0.6) * 0.24;
      T.shLx = -0.42 - Math.sin(phase) * 0.12 * run;
      T.shLz = -0.62;
      T.elLx = -0.85;
      T.bodyX = 0.12 + 0.1 * Math.min(run, 1.2);
      T.headX = -0.05;
    }
  } else if (act === 'charge') {
    const q = clamp(p.chargeT || 0, 0, 1.2);
    const tension = q > 0.66 ? Math.sin(t * 38) * 0.008 : 0;
    T.bodyX = 0.08; T.bodyPY = -0.12 - 0.025 * Math.min(q, 1) + tension;
    T.hipLx = -0.34; T.hipRx = -0.34; T.kneeLx = 0.72; T.kneeRx = 0.72;
    T.hipLz = -0.1; T.hipRz = 0.1;
    if (p.chargeType === 'layup') {
      T.bodyX = 0.13;
      T.shRx = -1.05; T.shRz = 0.2; T.elRx = -1.62;
      T.shLx = -0.9; T.shLz = -0.35; T.elLx = -1.3;
      T.headX = -0.1;
    } else {
      T.shRx = -2.25; T.shRz = 0.22; T.elRx = -1.42 + tension * 4;
      T.shLx = -2.12; T.shLz = -0.28; T.elLx = -1.52;
      T.headX = -0.13;
      T.kneeLx -= 0.06; T.kneeRx -= 0.06;
    }
  } else if (act === 'jumpshot') {
    T.bodyX = -0.04; T.bodyPY = -0.01;
    T.shRx = -2.88; T.shRz = 0.14; T.elRx = -0.32;
    T.shLx = -2.62; T.shLz = -0.48; T.elLx = -0.68;
    T.hipLx = -0.22; T.hipRx = 0.08; T.kneeLx = 0.32; T.kneeRx = 0.24;
    T.hipLz = -0.05; T.hipRz = 0.05;
    T.headX = -0.14;
    if (k > 0.72) {
      const e = smoothstep(0.72, 1.0, k);
      T.shRx = lerp(T.shRx, -0.4, e * 0.7); T.shLx = lerp(T.shLx, -0.4, e * 0.6);
    }
  } else if (act === 'layup') {
    const lift = smoothstep(0, 0.35, k);
    const fin = smoothstep(0.5, 0.8, k);
    T.bodyX = 0.06 - 0.08 * fin;
    T.bodyPY = 0; T.bodyZ = 0.1 * lift;
    T.hipRx = -1.12 * lift + 0.12; T.kneeRx = 1.0 * lift + 0.12;
    T.hipLx = -0.18 + 0.32 * fin; T.kneeLx = 0.22 + 0.28 * lift;
    T.hipLz = -0.06; T.hipRz = 0.08;
    T.shRx = -2.98 * lift - 0.1; T.shRz = 0.12; T.elRx = -0.25;
    T.shLx = -1.15 + 0.5 * fin; T.shLz = -0.62; T.elLx = -0.72;
    T.headX = -0.15;
    if (k > 0.8) { const e = smoothstep(0.8, 1, k); T.shRx = lerp(T.shRx, -0.6, e); }
  } else if (act === 'jump' || act === 'oopJump') {
    const up = smoothstep(0, 0.25, k);
    T.bodyX = act === 'oopJump' ? -0.08 : 0.0;
    T.shRx = -3.02 * up - 0.1; T.shRz = 0.18;
    T.shLx = -3.02 * up - 0.1; T.shLz = -0.18;
    T.elRx = -0.12; T.elLx = -0.12;
    T.hipLx = -0.25; T.kneeLx = 0.42; T.hipRx = 0.08; T.kneeRx = 0.26;
    T.headX = -0.2;
    // one-hand swat attempt for blocks
    if (act === 'jump' && p.jumpKind === 'block') {
      T.shRx = -2.85 * up - 0.15; T.shRz = 0.08;
      T.shLx = -1.4 * up - 0.2; T.shLz = -0.7; T.elLx = -0.5;
    }
  } else if (act === 'steal') {
    const push = Math.sin(clamp(at / 0.28, 0, 1) * Math.PI);
    T.bodyX = 0.24 + 0.22 * push; T.bodyPY = -0.09 - 0.07 * push;
    T.shRx = -1.15 - 0.35 * push; T.shRz = 0.1; T.elRx = -0.12;
    T.shLx = 0.25; T.shLz = -0.62; T.elLx = -0.7;
    T.hipLx = -0.5 - 0.2 * push; T.kneeLx = 0.55;
    T.hipRx = 0.32; T.kneeRx = 0.38;
    T.headX = -0.12;
  } else if (act === 'shove') {
    const push = Math.sin(clamp(at / 0.34, 0, 1) * Math.PI);
    T.bodyX = 0.14 + 0.2 * push; T.bodyPY = -0.08 - 0.04 * push;
    T.shRx = -1.25 - 0.38 * push; T.shRz = 0.12; T.elRx = -0.12;
    T.shLx = -1.25 - 0.38 * push; T.shLz = -0.12; T.elLx = -0.12;
    T.hipLx = -0.35 - 0.25 * push; T.kneeLx = 0.38;
    T.hipRx = 0.32; T.kneeRx = 0.25;
    T.headX = -0.08;
  } else if (act === 'pass') {
    const push = Math.sin(clamp(at / 0.2, 0, 1) * Math.PI);
    T.bodyX = 0.12 + 0.1 * push;
    T.shRx = -1.15 - 0.2 * push; T.shRz = 0.18; T.elRx = -0.35;
    T.shLx = -0.95 - 0.15 * push; T.shLz = -0.2; T.elLx = -0.5;
    if (p.passKind === 'oop') {
      T.shRx = -2.55 - 0.3 * push; T.elRx = -0.25; T.shRz = 0.12;
      T.bodyX = 0.02 - 0.06 * push; T.bodyPY = 0;
    }
  } else if (act === 'stumble') {
    const w = Math.sin(at * 18) * 0.12;
    T.bodyX = -0.34 + w * 0.5; T.bodyZ = w; T.bodyPY = -0.1;
    T.shLx = -0.7 + w; T.shLz = -1.05; T.elLx = -0.35;
    T.shRx = -0.55 - w; T.shRz = 1.1; T.elRx = -0.3;
    T.hipLx = -0.22; T.kneeLx = 0.5; T.hipRx = 0.26; T.kneeRx = 0.42;
    T.headX = 0.18;
  } else if (act === 'celebrate') {
    const pump = Math.sin(at * 11) * 0.5 + 0.5;
    T.bodyX = -0.1 + Math.sin(at * 11) * 0.04; T.bodyZ = 0; T.bodyPY = 0.01;
    T.shRx = -2.45 - 0.3 * pump; T.shRz = 0.55; T.elRx = -1.35 - 0.3 * pump;
    T.shLx = -1.15 - 0.2 * pump; T.shLz = -1.2; T.elLx = -0.55;
    T.hipLx = -0.18; T.kneeLx = 0.3 + 0.2 * pump;
    T.hipRx = -0.12; T.kneeRx = 0.22;
    T.hipLz = -0.12; T.hipRz = 0.12;
    T.headX = -0.2;
  } else if (act === 'dejected') {
    T.bodyX = 0.16; T.bodyPY = -0.05;
    T.headX = 0.42;
    T.shLx = 0.06; T.shRx = 0.06; T.shLz = -0.1; T.shRz = 0.1; T.elLx = -0.15; T.elRx = -0.15;
    T.kneeLx = 0.18; T.kneeRx = 0.18;
  } else if (act === 'oopRun') {
    loco();
    const call = Math.sin(Math.min(1, at / 0.2) * Math.PI * 0.5);
    T.shRx = -2.7 * call + (1 - call) * T.shRx; T.shRz = 0.16; T.elRx = -0.2;
    T.bodyX = 0.2;
    T.headX = -0.18;
  } else if (act === 'dunk') {
    const d = clamp(at / (p.dunkScoreAt || 0.56), 0, 1);
    const variant = p.dunkVariant || 'tomahawk';
    const post = clamp((at - (p.dunkScoreAt || 0.56)) / 0.35, 0, 1);
    const hang = smoothstep(0.0, 1.0, post);
    T.bodyPY = 0; T.headX = -0.15;
    // base legs: athletically split
    T.hipLx = -0.55 - 0.25 * d; T.kneeLx = 0.95;
    T.hipRx = 0.25; T.kneeRx = 0.3;
    T.hipLz = -0.1; T.hipRz = 0.1;
    const slam = smoothstep(0.42, 0.72, d);
    const hold = smoothstep(0.72, 0.95, d);
    const lower = (v, target) => lerp(v, target, hang * 0.75);
    if (variant === 'tomahawk') {
      T.bodyX = 0.05 + 0.2 * slam;
      T.shRx = lerp(-3.95, -1.6, slam); T.shRz = 0.18; T.elRx = lerp(-0.85, -0.08, slam);
      T.shLx = -0.55; T.shLz = -1.0; T.elLx = -0.42;
      if (hold > 0) { T.shRx = lower(lerp(T.shRx, -2.9, hold), -0.9); T.shLx = lower(T.shLx, -0.5); T.shLz = lower(T.shLz, -0.4); T.elLx = lower(T.elLx, -0.5); }
    } else if (variant === 'windmill') {
      const cyc = easeInOut(clamp(d / 0.82, 0, 1));
      T.bodyX = 0.06 + 0.16 * slam;
      T.shRx = -1.15 - TAU * 0.94 * cyc; T.shRz = 0.16; T.elRx = -0.12;
      T.shLx = -0.55; T.shLz = -1.02; T.elLx = -0.42;
      if (hold > 0) { T.shRx = lower(lerp(T.shRx + TAU, -2.4, hold), -0.9); T.shLx = lower(T.shLx, -0.5); T.shLz = lower(T.shLz, -0.4); T.elLx = lower(T.elLx, -0.5); }
    } else if (variant === 'spin360') {
      directSpin = TAU * smoothstep(0.03, 0.74, d);
      T.bodyX = 0.02 + 0.14 * slam;
      T.shRx = -3.12; T.shRz = 0.1; T.elRx = -0.16;
      T.shLx = -0.5; T.shLz = -1.0; T.elLx = -0.4;
      if (hold > 0) { T.shRx = lower(-3.12, -0.9); T.shLx = lower(T.shLx, -0.5); T.shLz = lower(T.shLz, -0.4); T.elLx = lower(T.elLx, -0.5); }
    } else if (variant === 'reverse') {
      directSpin = -Math.PI * smoothstep(0.06, 0.46, d);
      T.bodyX = 0.04 + 0.1 * slam;
      T.shRx = lerp(-3.0, -3.55, slam); T.shRz = 0.12; T.elRx = -0.18;
      T.shLx = -0.55; T.shLz = -1.0; T.elLx = -0.42;
      if (hold > 0) { T.shRx = lower(T.shRx, -1.2); T.shLx = lower(T.shLx, -0.5); T.shLz = lower(T.shLz, -0.4); T.elLx = lower(T.elLx, -0.5); }
    } else if (variant === 'twohand') {
      T.bodyX = 0.04 + 0.16 * slam;
      T.shRx = lerp(-3.1, -2.15, slam); T.shRz = 0.14; T.elRx = -0.16;
      T.shLx = lerp(-3.1, -2.15, slam); T.shLz = -0.14; T.elLx = -0.16;
      T.hipLx = -0.35; T.hipRx = -0.2; T.kneeLx = 0.6; T.kneeRx = 0.55; T.hipLz = -0.16; T.hipRz = 0.16;
      if (hold > 0) { T.shRx = lower(T.shRx, -0.9); T.shLx = lower(T.shLx, -0.9); T.shLz = lower(T.shLz, -0.35); T.shRz = lower(T.shRz, 0.35); }
    } else if (variant === 'poster') {
      T.bodyX = 0.16 + 0.16 * slam;
      T.hipLx = -1.35; T.kneeLx = 1.15; T.hipRx = 0.38; T.kneeRx = 0.3;
      T.shRx = lerp(-3.18, -2.25, slam); T.shRz = 0.08; T.elRx = -0.1;
      T.shLx = -0.35; T.shLz = -1.15; T.elLx = -0.3;
      if (hold > 0) { T.shRx = lower(T.shRx, -0.9); T.shLx = lower(T.shLx, -0.5); T.shLz = lower(T.shLz, -0.4); }
    } else if (variant === 'cradle') {
      const rock = smoothstep(0.35, 0.68, d);
      T.bodyX = 0.08 + 0.12 * slam;
      T.bodyY = -0.25 * Math.sin(Math.PI * clamp(d / 0.85, 0, 1));
      T.shRx = lerp(-0.55, -3.08, rock); T.shRz = 0.16; T.elRx = lerp(-1.72, -0.2, rock);
      T.shLx = lerp(-0.9, -2.2, rock); T.shLz = -0.5; T.elLx = lerp(-1.0, -0.7, rock);
      if (hold > 0) { T.shRx = lower(T.shRx, -0.9); T.shLx = lower(T.shLx, -0.5); T.shLz = lower(T.shLz, -0.4); }
    } else { // oop
      T.bodyX = 0.06 + 0.14 * slam;
      T.shRx = lerp(-3.1, -2.3, slam); T.shRz = 0.12; T.elRx = -0.14;
      T.shLx = -2.45; T.shLz = -0.55; T.elLx = -0.72;
      if (hold > 0) { T.shRx = lower(T.shRx, -0.9); T.shLx = lower(T.shLx, -0.5); T.shLz = lower(T.shLz, -0.4); T.elLx = lower(T.elLx, -0.5); }
    }
  } else if (act === 'tip') {
    T.bodyX = 0; T.shRx = -3.05; T.shRz = 0.16; T.shLx = -3.05; T.shLz = -0.16;
    T.elRx = -0.08; T.elLx = -0.08; T.headX = -0.22;
    T.kneeLx = 0.2; T.kneeRx = 0.2;
  } else {
    // fallbacks
    if (run > 0.25) loco();
  }

  // smooth interpolation
  const s = rig.s;
  const lambda = act === 'dunk' || act === 'steal' || act === 'shove' || act === 'jumpshot' || act === 'layup' ? 26 : SLOW;
  for (const key in T) {
    if (key === 'spinY') continue;
    s[key] = damp(s[key], T[key], lambda, dt);
  }
  if (directSpin !== null) {
    s.spinY = directSpin;
  } else if (act !== 'dunk' && Math.abs(s.spinY) > 0.001) {
    s.spinY = damp(s.spinY, 0, 14, dt);
  }

  rig.body.position.y = s.bodyPY;
  rig.body.rotation.set(s.bodyX, s.bodyY, s.bodyZ);
  rig.spinner.rotation.y = s.spinY;
  rig.head.rotation.set(s.headX, s.headY, 0);
  rig.armL.shoulder.rotation.set(s.shLx, 0, s.shLz);
  rig.armL.elbow.rotation.x = s.elLx;
  rig.armR.shoulder.rotation.set(s.shRx, 0, s.shRz);
  rig.armR.elbow.rotation.x = s.elRx;
  rig.legL.hip.rotation.set(s.hipLx, 0, s.hipLz);
  rig.legL.knee.rotation.x = s.kneeLx;
  rig.legR.hip.rotation.set(s.hipRx, 0, s.hipRz);
  rig.legR.knee.rotation.x = s.kneeRx;
}

export function getHandWorld(rig, side, target) {
  rig.outer.updateMatrixWorld(true);
  const h = side === 'L' ? rig.handL : rig.handR;
  return h.getWorldPosition(target || new V3());
}

export function resetRigPose(rig) {
  const s = rig.s;
  for (const key in s) s[key] = 0;
  s.shLz = -0.14; s.shRz = 0.14; s.elLx = -0.18; s.elRx = -0.18; s.hipLz = -0.03; s.hipRz = 0.03; s.kneeLx = 0.05; s.kneeRx = 0.05;
  rig.body.rotation.set(0, 0, 0); rig.body.position.y = 0;
  rig.spinner.rotation.y = 0;
  rig.head.rotation.set(0, 0, 0);
  rig.armL.shoulder.rotation.set(0, 0, -0.14); rig.armL.elbow.rotation.x = -0.18;
  rig.armR.shoulder.rotation.set(0, 0, 0.14); rig.armR.elbow.rotation.x = -0.18;
  rig.legL.hip.rotation.set(0, 0, -0.03); rig.legL.knee.rotation.x = 0.05;
  rig.legR.hip.rotation.set(0, 0, 0.03); rig.legR.knee.rotation.x = 0.05;
}
