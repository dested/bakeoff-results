import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COURT, TEAMS, LEAGUE_NAME, GAME_TITLE } from './data.js';
import { TAU, clamp, lerp, smoothstep, mulberry32, damp } from './utils.js';

const V3 = THREE.Vector3;
const C = (hex) => new THREE.Color(hex);

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function texFromCanvas(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ------------------------------------------------------------------ */
/*  COURT TEXTURE                                                      */
/* ------------------------------------------------------------------ */
function makeCourtTexture() {
  const W = 2048, H = 1024;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const rnd = mulberry32(1996);
  const MX = (x) => ((x + 14) / 28) * W;
  const MZ = (z) => ((z + 7.5) / 15) * H;
  const SX = W / 28, SZ = H / 15;

  // hardwood planks
  g.fillStyle = '#c98a4b';
  g.fillRect(0, 0, W, H);
  const rows = 46, rh = H / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * 260;
    while (x < W) {
      const len = 150 + rnd() * 280;
      const hue = 24 + rnd() * 9;
      const light = 54 + rnd() * 13;
      g.fillStyle = `hsl(${hue} ${56 + rnd() * 12}% ${light}%)`;
      g.fillRect(x, r * rh, len + 1, rh + 1);
      for (let k = 0; k < 4; k++) {
        g.strokeStyle = `rgba(70,34,10,${0.035 + rnd() * 0.05})`;
        g.lineWidth = 1 + rnd() * 1.4;
        const yy = r * rh + 4 + rnd() * (rh - 8);
        g.beginPath();
        g.moveTo(x + 4, yy);
        g.bezierCurveTo(x + len * 0.3, yy + rnd() * 5 - 2.5, x + len * 0.65, yy + rnd() * 5 - 2.5, x + len - 4, yy + rnd() * 4 - 2);
        g.stroke();
      }
      g.fillStyle = 'rgba(48,22,8,0.25)';
      g.fillRect(x + len - 1.5, r * rh, 2.2, rh);
      x += len;
    }
    g.fillStyle = 'rgba(48,22,8,0.20)';
    g.fillRect(0, r * rh, W, 1.6);
  }
  // warm sheen across the floor
  let lg = g.createLinearGradient(0, 0, W, H);
  lg.addColorStop(0, 'rgba(255,244,210,0.14)');
  lg.addColorStop(0.45, 'rgba(255,255,255,0)');
  lg.addColorStop(1, 'rgba(20,6,60,0.16)');
  g.fillStyle = lg; g.fillRect(0, 0, W, H);

  function lwLine(width, color, glow, fn, dash) {
    g.save();
    if (dash) g.setLineDash(dash);
    if (glow) { g.shadowColor = glow; g.shadowBlur = 14; }
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
    g.beginPath(); fn(); g.stroke();
    g.restore();
  }
  function ellipsePath(cx, cz, rx, rz, a0, a1) {
    g.ellipse(MX(cx), MZ(cz), rx * SX, rz * SZ, 0, a0, a1);
  }

  // painted keys
  for (const dir of [1, -1]) {
    const xA = dir === 1 ? 8.2 : -14, xB = dir === 1 ? 14 : -8.2;
    const px = MX(xA), pw = MX(xB) - MX(xA);
    const pz = MZ(-COURT.keyHalfW), ph = MZ(COURT.keyHalfW) - MZ(-COURT.keyHalfW);
    const baseGrad = g.createLinearGradient(px, 0, px + pw, 0);
    baseGrad.addColorStop(0, 'rgba(13,22,74,0.94)');
    baseGrad.addColorStop(0.55, 'rgba(21,36,110,0.93)');
    baseGrad.addColorStop(1, 'rgba(10,12,54,0.96)');
    g.fillStyle = baseGrad;
    g.fillRect(px, pz, pw, ph);
    // subtle painted grain
    g.save(); g.beginPath(); g.rect(px, pz, pw, ph); g.clip();
    g.strokeStyle = 'rgba(130,230,255,0.05)'; g.lineWidth = 9;
    for (let xx = px - 700; xx < px + pw + 500; xx += 46) {
      g.beginPath(); g.moveTo(xx, pz + ph + 30); g.lineTo(xx + 240, pz - 30); g.stroke();
    }
    // glowing glow near baseline
    const rimGlow = g.createRadialGradient(MX(dir * COURT.hoopX), MZ(0), 4, MX(dir * COURT.hoopX), MZ(0), 4.2 * SX);
    rimGlow.addColorStop(0, 'rgba(255,160,60,0.22)');
    rimGlow.addColorStop(1, 'rgba(255,160,60,0)');
    g.fillStyle = rimGlow; g.fillRect(px, pz, pw, ph);
    g.restore();

    // key border
    lwLine(7, '#f4fff8', '#22f5e0', () => {
      const x0 = MX(xA), x1 = MX(xB), y0 = MZ(-COURT.keyHalfW), y1 = MZ(COURT.keyHalfW);
      g.moveTo(x0, y0); g.lineTo(x1, y0); g.lineTo(x1, y1); g.lineTo(x0, y1);
    });
    // lane hash marks
    for (const zs of [-1, 1]) {
      const zOut = zs * (COURT.keyHalfW + 0.18);
      for (let k = 1; k <= 4; k++) {
        const x = dir * (COURT.ftX + k * 0.95);
        if (Math.abs(x) > 13.7) continue;
        lwLine(5, '#ffe66d', null, () => {
          g.moveTo(MX(x), MZ(zs * COURT.keyHalfW)); g.lineTo(MX(x), MZ(zOut));
        });
      }
    }
    // free throw circle
    g.save();
    g.beginPath();
    if (dir === 1) g.rect(MX(COURT.ftX), 0, 400, H); else g.rect(0, 0, MX(-COURT.ftX), H);
    g.clip();
    lwLine(6, '#f4fff8', '#22f5e0', () => ellipsePath(dir * COURT.ftX, 0, COURT.centerR, COURT.centerR, 0, TAU));
    g.restore();
    lwLine(6, 'rgba(255,235,160,0.85)', null, () => ellipsePath(dir * COURT.ftX, 0, COURT.centerR, COURT.centerR, 0, TAU), [14, 14]);
    // restricted-area arc
    const rAng = Math.asin(clamp(1.25 / 2.0, -1, 1));
    g.save();
    g.beginPath();
    if (dir === 1) g.rect(0, 0, MX(dir * COURT.hoopX), H); else g.rect(MX(dir * COURT.hoopX), 0, W - MX(dir * COURT.hoopX), H);
    g.clip();
    lwLine(6, '#ffe66d', null, () => {
      g.beginPath();
      const a0 = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      const a1 = dir === 1 ? Math.PI * 1.5 : Math.PI / 2;
      g.ellipse(MX(dir * COURT.hoopX), MZ(0), 1.25 * SX, 1.25 * SZ, 0, a0, a1);
    });
    g.restore();
  }

  // three point arcs
  const halfAng = Math.asin(COURT.cornerZ / COURT.threeR);
  for (const dir of [1, -1]) {
    const cx = dir * COURT.hoopX, cz = 0;
    const a0 = dir === 1 ? Math.PI - halfAng : -halfAng;
    const a1 = dir === 1 ? Math.PI + halfAng : halfAng;
    lwLine(8, '#fff9ea', '#22f5e0', () => {
      g.beginPath();
      g.ellipse(MX(cx), MZ(cz), COURT.threeR * SX, COURT.threeR * SZ, 0, a0, a1);
    });
    const xCorner = Math.abs(cx) - Math.sqrt(COURT.threeR * COURT.threeR - COURT.cornerZ * COURT.cornerZ);
    for (const zs of [-1, 1]) {
      lwLine(8, '#fff9ea', '#22f5e0', () => {
        g.moveTo(MX(dir * xCorner), MZ(zs * COURT.cornerZ));
        g.lineTo(MX(dir * 13.93), MZ(zs * COURT.cornerZ));
      });
    }
  }

  // boundary + half court
  lwLine(9, '#fffdf4', '#ffe14a', () => {
    g.rect(MX(-13.94), MZ(-7.44), MX(13.94) - MX(-13.94), MZ(7.44) - MZ(-7.44));
  });
  lwLine(7, '#fffdf4', '#22f5e0', () => { g.moveTo(MX(0), MZ(-7.44)); g.lineTo(MX(0), MZ(7.44)); });

  // centre circle logo
  g.save();
  const ccx = MX(0), ccz = MZ(0);
  const crx = 2.25 * SX, cry = 2.25 * SZ;
  const cg = g.createRadialGradient(ccx, ccz, 10, ccx, ccz, crx);
  cg.addColorStop(0, 'rgba(44,30,118,0.96)');
  cg.addColorStop(0.62, 'rgba(14,34,96,0.95)');
  cg.addColorStop(1, 'rgba(7,15,52,0.97)');
  g.fillStyle = cg;
  g.beginPath(); g.ellipse(ccx, ccz, crx, cry, 0, 0, TAU); g.fill();
  // rings
  g.lineWidth = 10; g.strokeStyle = '#fffdf4'; g.shadowColor = '#25ffe3'; g.shadowBlur = 18;
  g.beginPath(); g.ellipse(ccx, ccz, crx, cry, 0, 0, TAU); g.stroke();
  g.shadowBlur = 0;
  g.lineWidth = 4; g.strokeStyle = '#ffd84a';
  g.beginPath(); g.ellipse(ccx, ccz, 1.96 * SX, 1.96 * SZ, 0, 0, TAU); g.stroke();
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.beginPath(); g.ellipse(ccx, ccz, 1.62 * SX, 1.62 * SZ, 0, 0, TAU); g.stroke();
  // stylised lightning bolts
  for (let s = -1; s <= 1; s += 2) {
    g.save();
    g.translate(ccx + s * 128, ccz);
    g.rotate(s * -0.12);
    g.fillStyle = s < 0 ? '#ff4f9e' : '#2cf2e2';
    g.shadowColor = g.fillStyle; g.shadowBlur = 12;
    g.beginPath();
    g.moveTo(-8 * s, -56); g.lineTo(18 * s, -56); g.lineTo(2 * s, -8); g.lineTo(22 * s, -8);
    g.lineTo(-12 * s, 58); g.lineTo(-1 * s, 8); g.lineTo(-20 * s, 8); g.closePath(); g.fill();
    g.restore();
  }
  // logo text (compensate non-square metre scale)
  g.translate(ccx, ccz);
  g.scale(1, (SZ / SX));
  g.rotate(-0.055);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '400 56px Bungee, Impact, sans-serif';
  const tg = g.createLinearGradient(0, -46, 0, 42);
  tg.addColorStop(0, '#fff7c2'); tg.addColorStop(0.45, '#ffd43b'); tg.addColorStop(0.75, '#ff8e2b'); tg.addColorStop(1, '#ff3f7d');
  g.lineJoin = 'round';
  g.lineWidth = 14; g.strokeStyle = '#120a36';
  g.strokeText('RIMFIRE', 0, -18);
  g.fillStyle = tg; g.fillText('RIMFIRE', 0, -18);
  g.font = '700 15px Rajdhani, Arial, sans-serif';
  g.fillStyle = '#bdfbff';
  g.fillText('H Y P E R C O U R T   L E A G U E', 0, 36);
  g.font = '700 11px Rajdhani, Arial, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillText('E S T .   1 9 9 6', 0, 56);
  // stars
  for (const [sx, sy, ss] of [[-122, -94, 7], [126, 94, 6], [-104, 96, 5], [118, -98, 5]]) {
    g.fillStyle = '#fff3b0';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, rr = i % 2 ? ss * 0.42 : ss;
      g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
  }
  g.restore();

  // subtle wordmarks on the apron edges
  g.save();
  g.globalAlpha = 0.32; g.fillStyle = '#141a4f';
  g.font = '400 20px Bungee, Impact, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('RIMFIRE', MX(-5.2), MZ(7.12));
  g.fillText('RIMFIRE', MX(5.2), MZ(-7.12));
  g.fillText('HYPERCOURT LEAGUE', MX(5.6), MZ(7.12));
  g.fillText('HYPERCOURT LEAGUE', MX(-5.6), MZ(-7.12));
  g.restore();

  const t = texFromCanvas(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 16;
  return t;
}

/* ------------------------------------------------------------------ */
/*  CROWD                                                              */
/* ------------------------------------------------------------------ */
function makeCrowd() {
  const rnd = mulberry32(424242);
  const geoms = [];
  const flashPositions = [];
  let ampSeed = 0;

  const SKIN = ['#f0c39a', '#d9a273', '#b97b4e', '#8a5735', '#68412a', '#f5d3b3', '#a2693f'];
  const HAIR = ['#20140e', '#3a2214', '#0e0d12', '#6a3a1e', '#d7b56a', '#2b2b35'];
  const NEUTRAL = ['#ffd23f', '#ff4fa6', '#22e6d2', '#f4efff', '#ff8a3c', '#8a5cff', '#67d9ff', '#ff6a5c'];

  function addBox(w, h, d, x, y, z, colorHex, kind, phase, amp, rotY = 0) {
    const geo = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    if (rotY) geo.rotateY(rotY);
    geo.translate(x, y, z);
    const n = geo.attributes.position.count;
    const col = C(colorHex);
    const colors = new Float32Array(n * 3);
    const phases = new Float32Array(n);
    const amps = new Float32Array(n);
    const kinds = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
      phases[i] = phase; amps[i] = amp;
      kinds[i] = kind >= 0 ? kind : 4;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aAmp', new THREE.BufferAttribute(amps, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
    geo.deleteAttribute('uv');
    geoms.push(geo);
  }

  function addFan(x, floorY, z, facingRot, rowFactor) {
    const phase = rnd() * TAU;
    const amp = 0.45 + rnd() * 0.75 + (rowFactor || 0) * 0.15;
    const fanType = rnd() < 0.42 ? 0 : rnd() < 0.72 ? 1 : 2;
    let shirtKind = -1;
    let shirtColor = '#ffd23f';
    if (fanType === 0) shirtKind = rnd() < 0.22 ? 1 : 0;
    else if (fanType === 1) shirtKind = rnd() < 0.22 ? 3 : 2;
    else shirtColor = NEUTRAL[Math.floor(rnd() * NEUTRAL.length)];
    const skin = SKIN[Math.floor(rnd() * SKIN.length)];
    const hair = HAIR[Math.floor(rnd() * HAIR.length)];
    const energetic = rnd() < 0.34;
    const bothArms = energetic && rnd() < 0.62;
    const oneArm = energetic && !bothArms;
    const sign = rnd() < 0.5 ? 1 : -1;
    const h = 0.86 + rnd() * 0.2;

    function part(w, hh, d, ox, oy, oz, col, kind) {
      const ca = Math.cos(facingRot), sa = Math.sin(facingRot);
      const wx = x + ox * ca + oz * sa;
      const wz = z - ox * sa + oz * ca;
      addBox(w, hh, d, wx, floorY + oy, wz, col, kind, phase, amp, facingRot);
    }
    // torso
    part(0.42, 0.56, 0.26, 0, 0.34 + (h - 0.86) * 0.2, 0, shirtColor, shirtKind);
    // shoulders/arms
    if (bothArms) {
      part(0.1, 0.52, 0.1, -0.28, 0.82, 0.02, skin, -1);
      part(0.1, 0.52, 0.1, 0.28, 0.82, 0.02, skin, -1);
    } else if (oneArm) {
      part(0.1, 0.52, 0.1, sign * 0.28, 0.82, 0.02, skin, -1);
      part(0.1, 0.42, 0.1, -sign * 0.26, 0.36, 0.02, skin, -1);
    } else {
      part(0.1, 0.44, 0.1, -0.27, 0.38, 0.02, skin, -1);
      part(0.1, 0.44, 0.1, 0.27, 0.38, 0.02, skin, -1);
    }
    // head
    part(0.22, 0.22, 0.22, 0, 0.76, 0, skin, -1);
    // hair
    if (rnd() < 0.72) part(0.235, 0.085, 0.235, 0, 0.885, -0.01, hair, -1);
    // a few signs / foam fingers
    if (rnd() < 0.045) {
      part(0.46, 0.34, 0.04, sign * 0.3, 1.12, 0.05, fanType === 1 ? '#ffd23f' : '#ffffff', -1);
    }
    if (rnd() < 0.08) flashPositions.push([x + (rnd() - 0.5) * 0.2, floorY + 0.95 + rnd() * 0.55, z + 0.1, rnd() * TAU]);
  }

  // Far stand (z positive, faces -Z)
  const farRows = 13, farCols = 47;
  for (let r = 0; r < farRows; r++) {
    const floorY = 0.52 + r * 0.37;
    const z = 9.75 + r * 0.75;
    for (let i = 0; i < farCols; i++) {
      if (rnd() < 0.045) continue;
      const x = -16.4 + i * 0.7 + (rnd() - 0.5) * 0.12;
      addFan(x, floorY, z + (rnd() - 0.5) * 0.14, Math.PI + (rnd() - 0.5) * 0.3, r / farRows);
    }
  }
  // Near stand (z negative, faces +Z)
  const nearRows = 10, nearCols = 45;
  for (let r = 0; r < nearRows; r++) {
    const floorY = 0.5 + r * 0.37;
    const z = -10.1 - r * 0.76;
    for (let i = 0; i < nearCols; i++) {
      if (rnd() < 0.12) continue;
      const x = -16.0 + i * 0.72 + (rnd() - 0.5) * 0.12;
      addFan(x, floorY, z + (rnd() - 0.5) * 0.14, (rnd() - 0.5) * 0.3, r / nearRows);
    }
  }
  // End stands
  for (const sx of [-1, 1]) {
    for (let r = 0; r < 8; r++) {
      const floorY = 0.48 + r * 0.36;
      const x = sx * (16.2 + r * 0.76);
      for (let i = 0; i < 19; i++) {
        if (rnd() < 0.12) continue;
        const z = -6.5 + i * 0.72 + (rnd() - 0.5) * 0.12;
        addFan(x + (rnd() - 0.5) * 0.14, floorY, z, -sx * Math.PI / 2 + (rnd() - 0.5) * 0.3, r / 8);
      }
    }
  }

  const merged = mergeGeometries(geoms, false);
  geoms.forEach((gm) => gm.dispose());
  return { geometry: merged, flashPositions };
}

/* ------------------------------------------------------------------ */
/*  WORLD                                                              */
/* ------------------------------------------------------------------ */
export class World {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.hype = 0.25;
    this.hypeTarget = 0.25;
    this.homeIdx = 0;
    this.awayIdx = 1;
    this.rng = mulberry32(777);

    this.buildSky();
    this.buildCity();
    this.buildFloor();
    this.buildStandsAndCrowd();
    this.buildStructure();
    this.buildSigns();
    this.buildHoops();
    this.buildLights();
    this.buildAtmosphere();
    this.setTeams(0, 1);
  }

  /* -------------------- sky -------------------- */
  buildSky() {
    const geo = new THREE.SphereGeometry(190, 32, 18);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: C('#050218') },
        uMid: { value: C('#2a0a63') },
        uHorizon: { value: C('#ff3f7a') },
        uGlow: { value: C('#ff9a3c') },
        uSunDir: { value: new V3(0.1, 0.08, -1).normalize() },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec3 vDir; uniform vec3 uTop,uMid,uHorizon,uGlow,uSunDir;
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.2, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.24, h));
          col = mix(col, uTop, smoothstep(0.16, 0.72, h));
          float s = max(dot(d, uSunDir), 0.0);
          col += uGlow * pow(s, 18.0) * 0.85;
          col += uGlow * pow(s, 110.0) * 1.6;
          col += vec3(1.0,0.82,0.55) * pow(s, 600.0) * 2.2;
          // faint bands
          col += 0.024 * sin(h * 85.0) * vec3(0.8,0.5,1.0) * smoothstep(0.05, 0.4, h);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const sky = new THREE.Mesh(geo, mat);
    sky.name = 'sky';
    this.sky = sky;
    this.scene.add(sky);

    // stars
    const N = 380;
    const pos = new Float32Array(N * 3);
    const rr = mulberry32(99);
    for (let i = 0; i < N; i++) {
      const az = rr() * TAU, el = 0.2 + rr() * 1.25;
      const r = 165;
      pos[i * 3] = Math.cos(el) * Math.cos(az) * r;
      pos[i * 3 + 1] = Math.sin(el) * r;
      pos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd6ff, size: 1.1, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
    this.scene.add(this.stars);
  }

  /* -------------------- distant city -------------------- */
  buildCity() {
    function windowTex(seed, hueShift) {
      const c = makeCanvas(128, 256);
      const g = c.getContext('2d');
      const r = mulberry32(seed);
      g.fillStyle = '#0a0826'; g.fillRect(0, 0, 128, 256);
      const cols = 6, rows = 13;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (r() < 0.42) continue;
          const pal = ['#ffd67a', '#ffb347', '#7ff5ff', '#ff6fb5', '#fff3d6', '#ff9a5c'];
          g.fillStyle = pal[Math.floor(r() * pal.length)];
          g.globalAlpha = 0.45 + r() * 0.55;
          g.fillRect(8 + x * 19, 12 + y * 18, 10, 10);
        }
      }
      g.globalAlpha = 1;
      return texFromCanvas(c);
    }
    const texs = [windowTex(11), windowTex(22), windowTex(33)];
    const rnd = mulberry32(404);
    const group = new THREE.Group();
    this.city = group;
    this.cityLights = [];
    for (let i = 0; i < 26; i++) {
      const w = 3.2 + rnd() * 4.8, h = 8 + rnd() * 22, d = 3 + rnd() * 4;
      const x = -62 + i * 4.8 + (rnd() - 0.5) * 3.2;
      const z = -27 - rnd() * 18;
      const mat = new THREE.MeshBasicMaterial({ map: texs[i % 3], color: 0x9a94c8, fog: true });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      b.position.set(x, h / 2 - 0.5, z);
      group.add(b);
      // roof crown / antenna
      if (rnd() < 0.55) {
        const spire = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2 + rnd() * 4, 0.12), new THREE.MeshBasicMaterial({ color: 0x1a1540 }));
        spire.position.set(x + (rnd() - 0.5) * w * 0.5, h + 1, z);
        group.add(spire);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff3355, toneMapped: false }));
        beacon.position.copy(spire.position); beacon.position.y += 1.6 + rnd() * 1.6;
        group.add(beacon);
        this.cityLights.push(beacon);
      }
      // neon roof strip
      if (rnd() < 0.4) {
        const col = [0xff3f9e, 0x22f2e2, 0xffd23f, 0xa259ff][Math.floor(rnd() * 4)];
        const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.14, 0.1), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
        strip.position.set(x, h - 0.45, z + d / 2 + 0.06);
        group.add(strip);
      }
    }
    // side buildings
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const w = 4 + rnd() * 3, h = 9 + rnd() * 13;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshBasicMaterial({ map: texs[i % 3], color: 0x817cae }));
        b.position.set(sx * (34 + rnd() * 14), h / 2, -18 - i * 7);
        group.add(b);
      }
    }
    this.scene.add(group);
  }

  /* -------------------- floor -------------------- */
  buildFloor() {
    const courtTex = makeCourtTexture();
    this.courtTex = courtTex;
    const mat = new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.4, metalness: 0.06 });
    const court = new THREE.Mesh(new THREE.PlaneGeometry(28, 15), mat);
    court.rotation.x = -Math.PI / 2;
    court.position.y = 0;
    court.receiveShadow = true;
    this.court = court;
    this.scene.add(court);

    // dark apron slab
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x120b30, roughness: 0.52, metalness: 0.25 });
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(60, 44), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.045;
    apron.receiveShadow = true;
    this.scene.add(apron);

    // glowing edge strips around the court
    const mkStrip = (len, x, z, color, rot = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.09), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
      m.position.set(x, 0.015, z); m.rotation.y = rot;
      this.scene.add(m);
      return m;
    };
    mkStrip(29.2, 0, 7.78, 0xff3f9e);
    mkStrip(29.2, 0, -7.78, 0x22f2e2);
    mkStrip(16.2, 14.28, 0, 0xffd23f, Math.PI / 2);
    mkStrip(16.2, -14.28, 0, 0x8a5cff, Math.PI / 2);
  }

  /* -------------------- stands + crowd -------------------- */
  buildStandsAndCrowd() {
    const tierMat = new THREE.MeshStandardMaterial({ color: 0x120d2d, roughness: 0.8, metalness: 0.15 });
    const tierGeos = [];
    const addTier = (w, h, d, x, y, z) => {
      const gm = new THREE.BoxGeometry(w, h, d);
      gm.translate(x, y, z);
      tierGeos.push(gm);
    };
    // far tiers
    for (let r = 0; r < 13; r++) {
      const top = 0.16 + r * 0.37;
      const z = 9.45 + r * 0.75;
      addTier(35, top + 0.45, 0.75, 0, (top - 0.45) / 2, z + 0.1);
    }
    // near tiers
    for (let r = 0; r < 10; r++) {
      const top = 0.14 + r * 0.37;
      const z = -9.8 - r * 0.76;
      addTier(34, top + 0.45, 0.76, 0, (top - 0.45) / 2, z - 0.1);
    }
    // end tiers
    for (const sx of [-1, 1]) {
      for (let r = 0; r < 8; r++) {
        const top = 0.12 + r * 0.36;
        const x = sx * (15.95 + r * 0.76);
        addTier(0.76, top + 0.45, 15.5, x + sx * 0.05, (top - 0.45) / 2, 0);
      }
    }
    const tiers = new THREE.Mesh(mergeGeometries(tierGeos, false), tierMat);
    tiers.receiveShadow = false;
    this.scene.add(tiers);

    // glowing row nosings on the far stand
    for (let r = 0; r < 13; r += 2) {
      const y = 0.18 + r * 0.37;
      const z = 9.08 + r * 0.75;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(34.4, 0.035, 0.04), new THREE.MeshBasicMaterial({ color: r % 4 === 0 ? 0xff3f9e : 0x2b7bff, toneMapped: false }));
      strip.position.set(0, y, z);
      this.scene.add(strip);
    }

    // crowd
    const { geometry, flashPositions } = makeCrowd();
    this.crowdUniforms = {
      uTime: { value: 0 }, uHype: { value: 0.25 },
      uHomeA: { value: C(TEAMS[0].primary) }, uHomeB: { value: C(TEAMS[0].accent) },
      uAwayA: { value: C(TEAMS[1].primary) }, uAwayB: { value: C(TEAMS[1].accent) },
      uFogColor: { value: C('#170a36') }, uFogDensity: { value: 0.004 },
    };
    const crowdMat = new THREE.ShaderMaterial({
      uniforms: this.crowdUniforms,
      vertexShader: `
        attribute float aPhase; attribute float aAmp; attribute float aKind; attribute vec3 color;
        uniform float uTime, uHype;
        uniform vec3 uHomeA, uHomeB, uAwayA, uAwayB;
        varying vec3 vColor; varying float vFogDepth;
        void main(){
          vec3 p = position;
          float bob = sin(uTime * (2.4 + aAmp * 2.2) + aPhase) * (0.025 + uHype * 0.30 * aAmp);
          p.y += max(bob, -0.035);
          p.x += sin(uTime * 1.7 + aPhase * 1.7) * 0.045 * uHype * aAmp;
          vec3 base = color;
          if (aKind < 0.5) base = uHomeA;
          else if (aKind < 1.5) base = uHomeB;
          else if (aKind < 2.5) base = uAwayA;
          else if (aKind < 3.5) base = uAwayB;
          vec3 n = normalize(normal);
          float lit = 0.52 + 0.48 * max(dot(n, normalize(vec3(0.15, 0.82, 0.55))), 0.0);
          lit += 0.16 * max(dot(n, normalize(vec3(-0.6, 0.4, -0.4))), 0.0);
          vColor = base * lit * (0.82 + 0.30 * uHype);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vFogDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vFogDepth;
        uniform vec3 uFogColor; uniform float uFogDensity;
        void main(){
          float f = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          gl_FragColor = vec4(mix(vColor, uFogColor, clamp(f, 0.0, 0.7)), 1.0);
        }`,
    });
    this.crowd = new THREE.Mesh(geometry, crowdMat);
    this.crowd.frustumCulled = false;
    this.scene.add(this.crowd);

    // camera flashes in the crowd
    const fn = flashPositions.length;
    const fp = new Float32Array(fn * 3), ph = new Float32Array(fn);
    flashPositions.forEach((f, i) => { fp[i * 3] = f[0]; fp[i * 3 + 1] = f[1]; fp[i * 3 + 2] = f[2]; ph[i] = f[3]; });
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    fg.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    const flashMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uHype: { value: 0.25 }, uPixel: { value: 1 } },
      vertexShader: `attribute float aPhase; uniform float uTime,uHype,uPixel; varying float vB;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
          float cyc = fract(uTime * (0.55 + 0.35 * fract(aPhase * 3.1)) + aPhase * 5.3);
          float blink = smoothstep(0.0, 0.025, cyc) * (1.0 - smoothstep(0.025, 0.085, cyc));
          float gate = step(1.0 - (0.16 + 0.45 * uHype), fract(aPhase * 17.77 + floor(uTime * 2.0) * 0.371));
          vB = blink * gate * (0.7 + 0.6 * uHype);
          gl_PointSize = uPixel * (14.0 + 10.0 * fract(aPhase * 7.1)) * (14.0 / max(1.0, -mv.z)) * 1.7;
        }`,
      fragmentShader: `varying float vB; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(1.0,0.97,0.9) * a * vB * 2.2, a * vB); }`,
    });
    this.flashes = new THREE.Points(fg, flashMat);
    this.flashes.frustumCulled = false;
    this.scene.add(this.flashes);
  }

  /* -------------------- trusses, lamps, beams -------------------- */
  buildStructure() {
    const metal = new THREE.MeshStandardMaterial({ color: 0x17142e, roughness: 0.5, metalness: 0.65 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0b0920, roughness: 0.7, metalness: 0.3 });
    const group = new THREE.Group();
    this.scene.add(group);

    // overhead lighting truss across the far side
    const trussZ = -8.6, trussY = 9.9;
    for (const dy of [-0.22, 0.22]) {
      const chord = new THREE.Mesh(new THREE.BoxGeometry(28, 0.1, 0.12), metal);
      chord.position.set(0, trussY + dy, trussZ);
      group.add(chord);
    }
    for (let x = -13.5; x <= 13.6; x += 1.0) {
      const diag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.66, 0.06), metal);
      diag.position.set(x, trussY, trussZ);
      diag.rotation.z = (Math.round(x) % 2 === 0) ? 0.62 : -0.62;
      group.add(diag);
    }
    // lamp banks
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff4d6, toneMapped: false });
    const lampPositions = [-11.2, -6.4, -1.6, 3.2, 8.0, 12.4];
    this.lamps = [];
    lampPositions.forEach((x, i) => {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.36, 0.62), dark);
      housing.position.set(x, trussY - 0.46, trussZ + 0.16);
      housing.rotation.x = 0.42;
      group.add(housing);
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.04), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe8b8 : 0xffd9f2, toneMapped: false }));
      face.position.set(x, trussY - 0.51, trussZ + 0.45);
      face.rotation.x = 0.42;
      group.add(face);
      this.lamps.push(face);
    });

    // vertical truss towers in the far corners
    for (const sx of [-1, 1]) {
      const tower = new THREE.Group();
      for (const dx of [-0.22, 0.22]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 12.5, 0.12), metal);
        post.position.set(sx * 16.9 + dx, 6.25, -8.9);
        tower.add(post);
      }
      for (let y = 0.6; y < 12.4; y += 1.15) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.06), metal);
        bar.position.set(sx * 16.9, y, -8.9);
        bar.rotation.z = (Math.round(y) % 2 === 0) ? 0.5 : -0.5;
        tower.add(bar);
      }
      // bank of lights high on the tower
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.45), dark);
      head.position.set(sx * 16.5, 11.4, -8.6);
      head.rotation.y = sx * 0.45;
      tower.add(head);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.9, 0.05), new THREE.MeshBasicMaterial({ color: sx < 0 ? 0xff7bd1 : 0x7af5ff, toneMapped: false }));
      lamp.position.set(sx * 16.35, 11.4, -8.34);
      lamp.rotation.y = sx * 0.45;
      tower.add(lamp);
      group.add(tower);
    }

    // light cones (additive, subtle)
    this.beams = [];
    const beamDefs = [
      { x: -9.5, z: -5.8, tx: -5.0, color: 0xff5fc0, op: 0.055 },
      { x: -1.6, z: -6.3, tx: -1.0, color: 0xffe2a8, op: 0.042 },
      { x: 6.2, z: -6.0, tx: 4.5, color: 0x63f2ff, op: 0.055 },
      { x: 11.6, z: -5.8, tx: 7.0, color: 0xffd26a, op: 0.04 },
    ];
    for (const b of beamDefs) {
      const h = 12.5;
      const geo = new THREE.ConeGeometry(3.4, h, 28, 1, true);
      geo.translate(0, -h / 2, 0);
      const mat = new THREE.MeshBasicMaterial({ color: b.color, transparent: true, opacity: b.op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
      const cone = new THREE.Mesh(geo, mat);
      cone.position.set(b.x, 10.4, b.z);
      cone.lookAt(b.tx, 0, 0);
      cone.rotateX(-Math.PI / 2);
      // cone geometry points down -Y; orient -Y toward target
      const dir = new V3(b.tx - b.x, -10.4, 0 - b.z).normalize();
      cone.quaternion.setFromUnitVectors(new V3(0, -1, 0), dir);
      cone.userData = { baseOp: b.op, phase: this.rng() * TAU, x: b.x, tx: b.tx, z: b.z };
      this.beams.push(cone);
      this.scene.add(cone);
    }

    // courtside LED ribbon boards
    const ribbon = new THREE.Group();
    this.ribbonCanvas = makeCanvas(2048, 128);
    this.ribbonTex = texFromCanvas(this.ribbonCanvas);
    this.ribbonTex.wrapS = THREE.RepeatWrapping;
    this.ribbonTex.wrapT = THREE.ClampToEdgeWrapping;
    this.ribbonTex.repeat.set(2, 1);
    const rMat = new THREE.MeshBasicMaterial({ map: this.ribbonTex, toneMapped: false, color: new THREE.Color(1.45, 1.45, 1.45), fog: false });
    const backMat = new THREE.MeshStandardMaterial({ color: 0x080718, roughness: 0.6, metalness: 0.4 });
    for (const [z, ry] of [[8.22, Math.PI], [-8.22, 0]]) {
      const back = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.92, 0.16), backMat);
      back.position.set(0, 0.52, z + (ry === 0 ? -0.09 : 0.09));
      ribbon.add(back);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(24.8, 0.72), rMat);
      face.position.set(0, 0.52, z + (ry === 0 ? 0.0 : 0.0));
      face.rotation.y = ry;
      // Plane default faces +Z; for far board (z=+8.22) we want +Z (toward camera): ry=0; near board faces -Z: PI
      face.rotation.y = ry === Math.PI ? 0 : Math.PI;
      face.position.z = z + (ry === Math.PI ? 0.005 : -0.005);
      ribbon.add(face);
    }
    this.ribbon = ribbon;
    this.scene.add(ribbon);
    this.redrawRibbon();
  }

  redrawRibbon() {
    const g = this.ribbonCanvas.getContext('2d');
    const W = 2048, H = 128;
    const home = TEAMS[this.homeIdx], away = TEAMS[this.awayIdx];
    g.clearRect(0, 0, W, H);
    const grd = g.createLinearGradient(0, 0, W, 0);
    grd.addColorStop(0, '#160a3c'); grd.addColorStop(0.5, '#2a0f56'); grd.addColorStop(1, '#160a3c');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // border lines
    g.fillStyle = '#ff3f9e'; g.fillRect(0, 0, W, 5);
    g.fillStyle = '#22f2e2'; g.fillRect(0, H - 5, W, 5);
    const items = [
      ['RIMFIRE', '#ffe14a'], ['★', '#ff5fb0'], [LEAGUE_NAME, '#7ff5ff'], ['★', '#ff5fb0'],
      [`${home.city} ${home.name}`, home.primary], ['VS', '#ffffff'], [`${away.city} ${away.name}`, away.primary], ['★', '#ff5fb0'],
      ['NO FOULS', '#ffe14a'], ['★', '#ff5fb0'], ['BRING THE HOUSE', '#7ff5ff'], ['★', '#ff5fb0'],
    ];
    let x = 20;
    for (const [text, col] of items) {
      g.font = text === '★' ? '400 52px Bungee, sans-serif' : '400 54px Bungee, sans-serif';
      const w = g.measureText(text).width;
      g.textBaseline = 'middle';
      g.shadowColor = col; g.shadowBlur = 12;
      g.fillStyle = col;
      g.fillText(text, x, H / 2 + 4);
      g.shadowBlur = 0;
      x += w + 44;
      if (x > W - 120) break;
    }
    this.ribbonTex.needsUpdate = true;
  }

  /* -------------------- neon signs -------------------- */
  buildSigns() {
    // big RIMFIRE sign above the far stand
    const c = makeCanvas(1536, 384);
    const g = c.getContext('2d');
    g.clearRect(0, 0, 1536, 384);
    g.save();
    g.translate(768, 170);
    g.transform(1, 0, -0.08, 1, 0, 0);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '400 196px Bungee, Impact, sans-serif';
    g.lineJoin = 'round';
    g.lineWidth = 30; g.strokeStyle = '#12062e'; g.strokeText('RIMFIRE', 0, 0);
    g.lineWidth = 12; g.strokeStyle = '#ff3f9e'; g.shadowColor = '#ff3f9e'; g.shadowBlur = 28; g.strokeText('RIMFIRE', 0, 0);
    g.shadowBlur = 0;
    const tg = g.createLinearGradient(0, -110, 0, 110);
    tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.28, '#fff07a'); tg.addColorStop(0.58, '#ffb02e'); tg.addColorStop(0.82, '#ff4d4d'); tg.addColorStop(1, '#ff2f8e');
    g.fillStyle = tg; g.fillText('RIMFIRE', 0, 0);
    // highlight sheen
    g.globalAlpha = 0.35; g.fillStyle = '#ffffff';
    g.fillText('RIMFIRE', 0, -6); g.globalAlpha = 1;
    g.font = '700 42px Rajdhani, Arial, sans-serif';
    g.fillStyle = '#9ff7ff'; g.shadowColor = '#22f2e2'; g.shadowBlur = 16;
    g.fillText('★  H Y P E R C O U R T   L E A G U E  ★', 0, 148);
    g.restore();
    const tex = texFromCanvas(c);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, fog: false, depthWrite: false });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 3.3), mat);
    sign.position.set(0, 8.75, -17.9);
    this.scene.add(sign);
    this.bigSign = sign;
    // sign backing frame
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0b0820, roughness: 0.6, metalness: 0.5 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(13.7, 3.75, 0.18), frameMat);
    frame.position.set(0, 8.75, -18.06);
    this.scene.add(frame);
    // chase bulbs around the sign
    this.bulbs = [];
    const bulbGeo = new THREE.SphereGeometry(0.09, 8, 6);
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      const x = -6.75 + t * 13.5;
      for (const y of [6.93, 10.57]) {
        const m = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false }));
        m.position.set(x, y, -18.0);
        this.scene.add(m); this.bulbs.push({ m, phase: i * 0.42 + (y > 8 ? 1.2 : 0) });
      }
    }

    // side LED panels with team names
    this.sidePanels = [];
    for (const sx of [-1, 1]) {
      const pc = makeCanvas(768, 160);
      const pt = texFromCanvas(pc);
      const pm = new THREE.MeshBasicMaterial({ map: pt, transparent: true, toneMapped: false, fog: false, depthWrite: false });
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.3), pm);
      panel.position.set(sx * 10.6, 8.0, -17.65);
      panel.rotation.z = sx * -0.035;
      this.scene.add(panel);
      const back = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.58, 0.16), frameMat);
      back.position.set(sx * 10.6, 8.0, -17.82);
      back.rotation.z = sx * -0.035;
      this.scene.add(back);
      this.sidePanels.push({ panel, canvas: pc, tex: pt, sx });
    }
  }

  redrawSidePanels() {
    for (const sp of this.sidePanels) {
      const team = TEAMS[sp.sx < 0 ? this.homeIdx : this.awayIdx];
      const g = sp.canvas.getContext('2d');
      g.clearRect(0, 0, 768, 160);
      g.fillStyle = 'rgba(8,5,26,0.92)'; g.fillRect(0, 0, 768, 160);
      g.fillStyle = team.primary; g.fillRect(0, 0, 18, 160); g.fillRect(750, 0, 18, 160);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '400 50px Bungee, Impact, sans-serif';
      g.fillStyle = team.primary; g.shadowColor = team.primary; g.shadowBlur = 16;
      g.fillText(team.city, 384, 54);
      g.fillStyle = '#fff8e6'; g.fillText(team.name, 384, 112);
      g.shadowBlur = 0;
      sp.tex.needsUpdate = true;
    }
  }

  /* -------------------- hoops -------------------- */
  buildHoops() {
    this.hoops = { left: this.buildHoop(-1), right: this.buildHoop(1) };
  }

  buildHoop(dir) {
    const grp = new THREE.Group();
    const hx = dir * COURT.hoopX;
    const bx = dir * COURT.boardX;
    const rimColor = C(TEAMS[0].rimColor);

    // glass backboard
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbfeaff, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.0,
      clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false,
    });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.055, COURT.boardTop - COURT.boardBottom, COURT.boardW), glassMat);
    glass.position.set(bx, (COURT.boardTop + COURT.boardBottom) / 2, 0);
    grp.add(glass);

    // white frame + shooter's square
    const white = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6), toneMapped: false });
    const fw = 0.055;
    const boardFaceX = bx - dir * 0.045;
    const topY = COURT.boardTop, botY = COURT.boardBottom;
    for (const [y, h] of [[topY, fw], [botY, fw]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, h, COURT.boardW + 0.06), white);
      m.position.set(boardFaceX, y, 0); grp.add(m);
    }
    for (const z of [-COURT.boardW / 2, COURT.boardW / 2]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, COURT.boardTop - COURT.boardBottom + fw, fw), white);
      m.position.set(boardFaceX, (topY + botY) / 2, z); grp.add(m);
    }
    // inner square (bottom at rim height)
    const sqY0 = 3.06, sqY1 = 3.52, sqZ = 0.3;
    for (const y of [sqY0, sqY1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, sqZ * 2), white);
      m.position.set(boardFaceX - dir * 0.004, y, 0); grp.add(m);
    }
    for (const z of [-sqZ, sqZ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, sqY1 - sqY0 + 0.05, 0.05), white);
      m.position.set(boardFaceX - dir * 0.004, (sqY0 + sqY1) / 2, z); grp.add(m);
    }

    // rim
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x2a1208, roughness: 0.34, metalness: 0.7, emissive: rimColor, emissiveIntensity: 2.4 });
    const rimBase = new V3(hx, COURT.rimY, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(COURT.rimR, COURT.rimTube, 12, 40), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.copy(rimBase);
    grp.add(rim);
    // rim bracket
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(bx - hx) - COURT.rimR, 0.09, 0.16), new THREE.MeshStandardMaterial({ color: 0x1c1838, roughness: 0.4, metalness: 0.8 }));
    bracket.position.set((hx + bx) / 2, COURT.rimY - 0.01, 0);
    grp.add(bracket);

    // net
    const strands = 12, levels = 6, segs = [];
    const basePositions = [];
    for (let l = 0; l < levels; l++) {
      const t = l / (levels - 1);
      const rad = COURT.rimR * (1 - 0.34 * Math.sin(t * Math.PI * 0.5));
      const y = COURT.rimY - 0.015 - t * 0.45;
      for (let i = 0; i < strands; i++) {
        const a = (i + (l % 2) * 0.5) / strands * TAU;
        basePositions.push({ x: hx + Math.cos(a) * rad, y, z: Math.sin(a) * rad, l, a });
      }
    }
    for (let l = 0; l < levels - 1; l++) {
      for (let i = 0; i < strands; i++) {
        const a0 = basePositions[l * strands + i];
        const b1 = basePositions[(l + 1) * strands + i];
        const b2 = basePositions[(l + 1) * strands + ((i - 1 + strands) % strands)];
        segs.push([a0, b1], [a0, b2]);
      }
    }
    const netPos = new Float32Array(segs.length * 2 * 3);
    const netGeo = new THREE.BufferGeometry();
    netGeo.setAttribute('position', new THREE.BufferAttribute(netPos, 3));
    const netMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    const net = new THREE.LineSegments(netGeo, netMat);
    net.frustumCulled = false;
    grp.add(net);

    // stanchion & arm
    const metal = new THREE.MeshStandardMaterial({ color: 0x17142f, roughness: 0.45, metalness: 0.7 });
    const postX = dir * 15.25;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.5, 0.44), metal);
    post.position.set(postX, 1.75, 0); grp.add(post);
    const armLen = Math.abs(bx - postX) + 0.5;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.2, 0.26), metal);
    arm.position.set((postX + bx) / 2, 3.72, 0); grp.add(arm);
    const armLow = new THREE.Mesh(new THREE.BoxGeometry(armLen * 0.86, 0.1, 0.16), metal);
    armLow.position.set((postX + bx) / 2, 3.36, 0); armLow.rotation.z = dir * 0.26; grp.add(armLow);
    // padded base in team colors
    const padMat = new THREE.MeshStandardMaterial({ color: 0x201640, roughness: 0.7 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.7, 1.0), padMat);
    pad.position.set(postX, 0.85, 0); grp.add(pad);
    const padStripeMat = new THREE.MeshStandardMaterial({ color: rimColor, emissive: rimColor, emissiveIntensity: 0.8, roughness: 0.5 });
    const padStripe = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 1.03), padStripeMat);
    padStripe.position.set(postX, 1.18, 0); grp.add(padStripe);

    // shot clock box above board (faces broadcast camera, +Z)
    const scCanvas = makeCanvas(256, 128);
    const scTex = texFromCanvas(scCanvas);
    const scMat = new THREE.MeshBasicMaterial({ map: scTex, toneMapped: false, fog: false });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), scMat);
    sc.position.set(bx, 4.42, 0.26);
    grp.add(sc);
    const scBack = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.64, 0.26), new THREE.MeshStandardMaterial({ color: 0x07061a, roughness: 0.5 }));
    scBack.position.set(bx, 4.42, 0.12); grp.add(scBack);
    // support for shot clock
    const scArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.08), metal);
    scArm.position.set(bx, 4.02, 0.05); grp.add(scArm);

    this.scene.add(grp);
    return {
      dir, group: grp, rim, rimMat, rimBase, net, netGeo, segs, netPos, netKick: 0, netT: 0,
      boardGlass: glass, padStripeMat,
      shotClock: { canvas: scCanvas, tex: scTex, last: null },
      shake: 0, shakeT: 0,
    };
  }

  drawShotClock(hoop, value, low, teamColor) {
    const key = `${Math.ceil(value)}|${low ? 1 : 0}|${teamColor}`;
    if (hoop.shotClock.last === key) return;
    hoop.shotClock.last = key;
    const g = hoop.shotClock.canvas.getContext('2d');
    g.fillStyle = '#06051a'; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#2a2458'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 120);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 98px Rajdhani, Arial, sans-serif';
    g.shadowColor = low ? '#ff3030' : '#ff8a2a'; g.shadowBlur = 22;
    g.fillStyle = low ? '#ff3b3b' : '#ffb13b';
    const v = Math.max(0, Math.ceil(value));
    g.fillText(String(v).padStart(2, '0'), 128, 68);
    g.shadowBlur = 0;
    hoop.shotClock.tex.needsUpdate = true;
  }

  kickNet(side, power = 1, time = 0) {
    const h = this.hoops[side];
    if (!h) return;
    h.netKick = Math.max(h.netKick, power);
    h.netT = 0;
  }

  shakeHoop(side, power = 1) {
    const h = this.hoops[side];
    if (!h) return;
    h.shake = Math.max(h.shake, power);
    h.shakeT = 0;
  }

  /* -------------------- lights -------------------- */
  buildLights() {
    const hemi = new THREE.HemisphereLight(0xa79cff, 0x2c1838, 1.25);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff1dc, 2.35);
    key.position.set(7, 19, 13);
    key.target.position.set(0, 0, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -16; key.shadow.camera.right = 16;
    key.shadow.camera.top = 13; key.shadow.camera.bottom = -11;
    key.shadow.camera.near = 2; key.shadow.camera.far = 48;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key); this.scene.add(key.target);
    this.keyLight = key;

    const fill = new THREE.DirectionalLight(0x7fdcff, 0.55);
    fill.position.set(-10, 8, 6);
    this.scene.add(fill);

    // colour accent spots near the hoops
    this.hoopLights = [];
    for (const dir of [-1, 1]) {
      const l = new THREE.PointLight(dir < 0 ? 0xff4fa6 : 0x27f2e0, 60, 22, 1.8);
      l.position.set(dir * 10.5, 5.2, 2.5);
      this.scene.add(l);
      this.hoopLights.push(l);
    }
    // warm back light for rim glow
    const back = new THREE.PointLight(0xffb35c, 55, 30, 1.7);
    back.position.set(0, 8.5, -9.5);
    this.scene.add(back);
    this.backLight = back;
  }

  /* -------------------- atmosphere particles -------------------- */
  buildAtmosphere() {
    const N = 180;
    const pos = new Float32Array(N * 3), seed = new Float32Array(N);
    const r = mulberry32(555);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (r() - 0.5) * 34;
      pos[i * 3 + 1] = 1 + r() * 10;
      pos[i * 3 + 2] = (r() - 0.5) * 20;
      seed[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uHype: { value: 0.3 } },
      vertexShader: `attribute float aSeed; uniform float uTime,uHype; varying float vA;
        void main(){ vec3 p = position; p.x += sin(uTime*0.22 + aSeed*12.0)*0.9; p.y += sin(uTime*0.35 + aSeed*7.0)*0.5; p.z += cos(uTime*0.18 + aSeed*9.0)*0.7;
          vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv; vA = 0.22 + 0.3*aSeed + 0.3*uHype;
          gl_PointSize = (2.0 + aSeed*3.2) * (16.0 / max(1.0,-mv.z)) * 9.0; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(1.0,0.85,0.75)*a*vA, a*vA*0.7); }`,
    });
    this.dust = new THREE.Points(g, m);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  /* -------------------- team theming -------------------- */
  setTeams(homeIdx, awayIdx) {
    this.homeIdx = homeIdx; this.awayIdx = awayIdx;
    const home = TEAMS[homeIdx], away = TEAMS[awayIdx];
    this.crowdUniforms.uHomeA.value.set(home.primary);
    this.crowdUniforms.uHomeB.value.set(home.accent);
    this.crowdUniforms.uAwayA.value.set(away.primary);
    this.crowdUniforms.uAwayB.value.set(away.accent);
    // left hoop is defended by the home team, right hoop by away
    this.setHoopColors('left', home.rimColor, home.primary);
    this.setHoopColors('right', away.rimColor, away.primary);
    if (this.hoopLights) {
      this.hoopLights[0].color.set(home.primary);
      this.hoopLights[1].color.set(away.primary);
    }
    this.redrawRibbon();
    this.redrawSidePanels();
  }

  setHoopColors(side, rimColor, padColor) {
    const h = this.hoops?.[side];
    if (!h) return;
    h.rimColor = C(rimColor);
    h.padColor = C(padColor);
    h.rimMat.emissive.copy(h.rimColor);
    h.padStripeMat.color.copy(h.padColor);
    h.padStripeMat.emissive.copy(h.padColor);
    h.shotClock.last = null;
  }

  /* -------------------- per-frame -------------------- */
  update(dt, time, opts = {}) {
    this.time = time;
    const hyp = opts.hype ?? 0.3;
    this.hypeTarget = hyp;
    this.hype = damp(this.hype, hyp, 2.6, dt);
    this.crowdUniforms.uTime.value = time;
    this.crowdUniforms.uHype.value = this.hype;
    if (this.flashes) {
      this.flashes.material.uniforms.uTime.value = time;
      this.flashes.material.uniforms.uHype.value = this.hype;
    }
    if (this.dust) {
      this.dust.material.uniforms.uTime.value = time;
      this.dust.material.uniforms.uHype.value = this.hype;
    }
    this.stars.rotation.y = time * 0.003;
    this.ribbonTex.offset.x = (this.ribbonTex.offset.x + dt * 0.018) % 1;
    // bulbs chase
    for (const b of this.bulbs) {
      const on = Math.sin(time * 4.2 + b.phase) > -0.25;
      b.m.visible = on;
      b.m.scale.setScalar(on ? 1 : 0.001);
    }
    // city beacons
    for (let i = 0; i < this.cityLights.length; i++) {
      const b = this.cityLights[i];
      b.visible = Math.sin(time * 2.2 + i * 1.7) > 0.2;
    }
    // beams breathe
    for (const cone of this.beams) {
      cone.material.opacity = cone.userData.baseOp * (0.75 + 0.35 * Math.sin(time * 0.7 + cone.userData.phase)) * (0.8 + this.hype * 0.6);
      cone.rotation.y = time * 0.045 * (cone.userData.x > 0 ? 1 : -1);
    }
    // hoops: rim, net, shot clock
    const sc = opts.shotClock ?? 14;
    const low = sc <= 5;
    for (const side of ['left', 'right']) {
      const h = this.hoops[side];
      // rim shake
      let ox = 0, oy = 0, oz = 0;
      if (h.shake > 0.01) {
        h.shakeT += dt;
        const k = h.shake * Math.exp(-h.shakeT * 7.5);
        oy = Math.sin(h.shakeT * 46) * 0.045 * k;
        ox = Math.sin(h.shakeT * 37 + 0.6) * 0.05 * k;
        oz = Math.sin(h.shakeT * 53) * 0.03 * k;
        if (k < 0.02) h.shake = 0;
      }
      h.rim.position.set(h.rimBase.x + ox * 0.4, h.rimBase.y + oy, h.rimBase.z + oz * 0.4);
      // pulse rim when shot clock is low
      const pulse = low ? 0.6 + 0.5 * Math.sin(time * 11) : 0;
      if (low) {
        h.rimMat.emissive.copy(h.rimColor).lerp(C('#ff2a2a'), 0.72 + 0.22 * Math.sin(time * 11));
        h.rimMat.emissiveIntensity = 2.4 + pulse * 1.4;
      } else {
        h.rimMat.emissive.copy(h.rimColor);
        h.rimMat.emissiveIntensity = 2.35 + 0.25 * Math.sin(time * 2.4 + (side === 'left' ? 0 : 1.6));
      }
      // net animation
      h.netT += dt;
      h.netKick *= Math.exp(-2.7 * dt);
      const kick = h.netKick;
      const arr = h.netPos;
      let p = 0;
      for (let s = 0; s < h.segs.length; s++) {
        for (let e = 0; e < 2; e++) {
          const b = h.segs[s][e];
          const t = b.l / 5;
          const wav = Math.sin(time * 1.8 + b.a * 2 + b.l * 0.8) * 0.006;
          const sw = kick * Math.sin(b.l * 1.25 - h.netT * 15) * 0.055 * (0.25 + t);
          const bulge = kick * Math.sin(t * Math.PI) * 0.11;
          const rad = Math.cos(b.a) * (bulge + sw), radz = Math.sin(b.a) * (bulge + sw);
          arr[p++] = b.x + rad + wav + ox * (0.3 + t);
          arr[p++] = b.y + kick * 0.05 * Math.sin(t * Math.PI) + oy * (0.3 + t);
          arr[p++] = b.z + radz + wav + oz * (0.3 + t);
        }
      }
      h.netGeo.attributes.position.needsUpdate = true;
      // shot clock display
      if (opts.scores) this.drawShotClock(h, sc, low, side === 'left' ? TEAMS[this.homeIdx].rimColor : TEAMS[this.awayIdx].rimColor);
    }
  }
}
