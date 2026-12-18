// Overhead rigging: steel trusses, spotlight fixtures, volumetric-looking light cones, hanging banners,
// and the cables the scoreboard hangs from.
import * as THREE from 'three';
import { GeoBuilder } from './geo.js';
import { createStandMaterial } from './stdlight.js';
import { ROOM } from './layout.js';
import { makeCanvas, hexCss, shade, lum, drawBallLogo } from './textures.js';
import { drawTextC } from './font.js';

const Y_T = 15.8;
const TRUSS_COL = [0.1, 0.105, 0.14];

/** Lattice truss between p0 and p1 (same height); cross-section s. axis: 'x' | 'z'. */
function addTruss(b, axis, fixed, y, a0, a1, s) {
  const h = s / 2, cell = 1.0;
  const P = (t, v, w) => (axis === 'x' ? [t, y + v, fixed + w] : [fixed + w, y + v, t]);
  const corners = [[-h, -h], [h, -h], [h, h], [-h, h]];
  for (const [v, w] of corners) b.bar(P(a0, v, w), P(a1, v, w), 0.07, TRUSS_COL);
  const n = Math.max(1, Math.floor((a1 - a0) / cell));
  const c = (a1 - a0) / n;
  for (let k = 0; k < n; k++) {
    const t0 = a0 + k * c, t1 = t0 + c;
    for (let f = 0; f < 4; f++) {
      const [v0, w0] = corners[f], [v1, w1] = corners[(f + 1) % 4];
      const flip = (k + f) & 1;
      b.bar(P(flip ? t0 : t1, v0, w0), P(flip ? t1 : t0, v1, w1), 0.035, TRUSS_COL);
    }
  }
}

function drawBanner(g, x0, design, sides) {
  const w = 256, h = 512;
  g.save();
  g.translate(x0, 0);
  g.beginPath(); g.rect(0, 0, w, h); g.clip();
  const sd = design === 1 ? sides[0] : design === 2 ? sides[1] : null;
  const year = ['1994', '1996', '1995', '1997'][design];
  if (sd) {
    const c = sd.colors;
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, hexCss(shade(c.primary, 1.0))); gr.addColorStop(1, hexCss(shade(c.primary, 0.55)));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = hexCss(c.secondary); g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h); g.fillRect(0, 0, w, 14);
    const light = lum(c.primary) > 0.7;
    const tc = hexCss(light ? shade(c.secondary, 0.75) : c.trim);
    drawTextC(g, sd.team.abbr, w / 2, 48, 9, tc);
    drawBallLogo(g, w / 2, 262, 46);
    drawTextC(g, 'CHAMPS', w / 2, 340, 6, tc);
    drawTextC(g, year, w / 2, 400, 7, hexCss(c.secondary));
    drawTextC(g, sd.team.name, w / 2, 462, sd.team.name.length > 7 ? 3 : 4, tc);
  } else {
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (design === 0) { gr.addColorStop(0, '#171055'); gr.addColorStop(1, '#070420'); } else { gr.addColorStop(0, '#32052e'); gr.addColorStop(1, '#10020f'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = design === 0 ? '#19e6ff' : '#ff3da6'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
    g.fillStyle = design === 0 ? '#ff3da6' : '#19e6ff'; g.fillRect(0, 0, w, 10);
    drawTextC(g, design === 0 ? 'RRSL' : 'RIOT', w / 2, 50, 10, '#ffd23a');
    drawBallLogo(g, w / 2, 250, 52);
    drawTextC(g, design === 0 ? 'LEAGUE' : 'NIGHT', w / 2, 340, 6, '#ffffff');
    drawTextC(g, design === 0 ? 'CHAMPIONS' : 'ALL STAR', w / 2, 402, 4, '#ffb84a');
    drawTextC(g, year, w / 2, 450, 6, '#19e6ff');
  }
  // pennant notch
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.moveTo(0, h); g.lineTo(w / 2, h - 46); g.lineTo(w, h); g.closePath(); g.fill();
  g.restore();
}

// Cones only live in the air: they fade out below ~5 m (so players and the court stay clean) and near the camera.
const CONE_VS = /* glsl */`
varying vec3 vN; varying vec3 vV; varying float vH; varying vec3 vC; varying float vWY;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vec4 wp = m * vec4(position, 1.0);
  vN = normalize(mat3(m) * normal);
  vV = cameraPosition - wp.xyz;
  vH = -position.y; vC = instanceColor; vWY = wp.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const CONE_FS = /* glsl */`
varying vec3 vN; varying vec3 vV; varying float vH; varying vec3 vC; varying float vWY;
void main() {
  float f = abs(dot(normalize(vN), normalize(vV)));
  float edge = f * f * f;
  float a = edge * (1.0 - vH * 0.55) * smoothstep(0.0, 0.07, vH);
  a *= smoothstep(5.5, 11.0, vWY) * smoothstep(6.0, 20.0, length(vV));
  gl_FragColor = vec4(vC * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createRigging({ group, hideInReflection }) {
  // ---- trusses ---------------------------------------------------------------------------------------------------------------
  const b = new GeoBuilder();
  for (const z of [-12, -6, 0, 6, 12]) addTruss(b, 'x', z, Y_T, -25, 25, 0.55);
  for (const x of [-20, -10, 0, 10, 20]) addTruss(b, 'z', x, Y_T + 0.0, -18, 18, 0.55);
  // perimeter rail trusses
  addTruss(b, 'x', -17, Y_T + 0.3, -25, 25, 0.5); addTruss(b, 'x', 17, Y_T + 0.3, -25, 25, 0.5);
  // scoreboard cables
  for (const [sx, sz] of [[-2.1, -2.1], [2.1, -2.1], [2.1, 2.1], [-2.1, 2.1]]) b.bar([sx, 10.9, sz], [0, Y_T - 0.3, 0], 0.07, [0.15, 0.15, 0.2]);
  const tgeo = b.build();
  const tmat = createStandMaterial();
  tmat.side = THREE.DoubleSide;
  const truss = new THREE.Mesh(tgeo, tmat);
  truss.frustumCulled = false;
  group.add(truss);

  // ---- fixtures + cones ------------------------------------------------------------------------------------------------
  const fx = [];
  const white = new THREE.Color(1.0, 0.86, 0.62);
  for (const x of [-9, -3, 3, 9]) for (const z of [-6, 0, 6]) fx.push({ p: [x, Y_T - 0.5, z * 2], t: [x * 0.8, 0, z * 0.9], r: 1.9, col: white, I: 0.05, party: false, ph: 0, sp: 0 });
  const party = [
    [-20, -12, 0], [-20, 12, 1], [20, -12, 2], [20, 12, 0], [-10, -17, 1], [10, 17, 2], [10, -17, 0], [-10, 17, 1],
  ];
  const PCOL = [new THREE.Color(1, 0.18, 0.62), new THREE.Color(0.15, 0.85, 1), new THREE.Color(1, 0.8, 0.25)];
  party.forEach(([x, z, c], i) => fx.push({ p: [x, Y_T - 0.5, z], t: [0, 0, 0], r: 1.3, col: PCOL[c], I: 0.26, party: true, ph: i * 1.7, sp: 0.35 + (i % 3) * 0.12 }));
  const N = fx.length;
  const coneGeo = new THREE.CylinderGeometry(0.03, 0.5, 1, 20, 1, true);
  coneGeo.translate(0, -0.5, 0);
  const coneMat = new THREE.ShaderMaterial({ vertexShader: CONE_VS, fragmentShader: CONE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, N);
  cones.frustumCulled = false;
  cones.renderOrder = 4;
  const housingGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10); housingGeo.translate(0, -0.2, 0);
  const housings = new THREE.InstancedMesh(housingGeo, new THREE.MeshStandardMaterial({ color: 0x15171f, metalness: 0.7, roughness: 0.45 }), N);
  const lensGeo = new THREE.CircleGeometry(0.15, 12); lensGeo.rotateX(Math.PI / 2); lensGeo.translate(0, -0.455, 0);
  const lenses = new THREE.InstancedMesh(lensGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  housings.frustumCulled = lenses.frustumCulled = false;
  group.add(cones, housings, lenses);
  hideInReflection.push(housings, lenses);

  const m = new THREE.Matrix4(), xa = new THREE.Vector3(), ya = new THREE.Vector3(), za = new THREE.Vector3(), tv = new THREE.Vector3();
  const sv = new THREE.Vector3(), pv = new THREE.Vector3(), col = new THREE.Color();
  function setFixture(i, p, t, R, I, c) {
    pv.set(p[0], p[1], p[2]);
    tv.set(t[0], t[1], t[2]).sub(pv);
    const L = tv.length();
    ya.copy(tv).multiplyScalar(-1 / L);
    xa.set(0, 0, 1).cross(ya);
    if (xa.lengthSq() < 1e-4) xa.set(1, 0, 0).cross(ya);
    xa.normalize();
    za.crossVectors(xa, ya);
    m.makeBasis(xa, ya, za).setPosition(pv);
    housings.setMatrixAt(i, m);
    lenses.setMatrixAt(i, m);
    m.makeBasis(xa, ya, za);
    sv.set(2 * R, L, 2 * R);
    m.scale(sv).setPosition(pv);
    cones.setMatrixAt(i, m);
    col.copy(c).multiplyScalar(I);
    cones.setColorAt(i, col);
    lenses.setColorAt(i, col.copy(c).multiplyScalar(6));
  }
  for (let i = 0; i < N; i++) setFixture(i, fx[i].p, fx[i].t, fx[i].r, fx[i].I, fx[i].col);
  const tgt = [0, 0, 0];

  // ---- banners ----------------------------------------------------------------------------------------------------------------------
  const bc = makeCanvas(1024, 512);
  const bg = bc.getContext('2d');
  const btex = new THREE.CanvasTexture(bc);
  btex.colorSpace = THREE.SRGBColorSpace;
  btex.anisotropy = 4;
  const pos = [], uv = [], idx = [];
  let vi = 0;
  const addBanner = (cx, cy, cz, rotY, design) => {
    const w = 2.4, h = 4.4, seg = 6;
    const u0 = design * 0.25, u1 = u0 + 0.25;
    const c = Math.cos(rotY), s = Math.sin(rotY);
    for (let j = 0; j <= seg; j++) {
      const yy = (j / seg) * h;
      const bend = Math.sin(j * 1.3 + cx) * 0.05;
      for (const [k, u] of [[-w / 2, u0], [w / 2, u1]]) {
        // local (k, yy, bend) rotated about y
        pos.push(cx + k * c + bend * s, cy - yy, cz - k * s + bend * c);
        uv.push(u, 1 - j / seg);
      }
      if (j < seg) { idx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2); }
      vi += 2;
    }
  };
  const bY = 19.0;
  for (let i = 0, x = -26; x <= 26; x += 8.7, i++) { addBanner(x, bY, -ROOM.Z + 0.25, 0, i % 4); addBanner(x + 4, bY, ROOM.Z - 0.25, Math.PI, (i + 2) % 4); }
  for (let i = 0, z = -22; z <= 22; z += 8.8, i++) { addBanner(-ROOM.X + 0.25, bY, z + 3, Math.PI / 2, (i + 1) % 4); addBanner(ROOM.X - 0.25, bY, z + 3, -Math.PI / 2, (i + 3) % 4); }
  const bgeo = new THREE.BufferGeometry();
  bgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bgeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  bgeo.setIndex(idx);
  const bmat = new THREE.MeshBasicMaterial({ map: btex, color: 0x9a9aa8, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, fog: true });
  const banners = new THREE.Mesh(bgeo, bmat);
  banners.frustumCulled = false;
  group.add(banners);
  hideInReflection.push(banners, truss);

  let simT = 0;
  return {
    setTeams(sides) {
      bg.clearRect(0, 0, 1024, 512);
      for (let i = 0; i < 4; i++) drawBanner(bg, i * 256, i, sides);
      btex.needsUpdate = true;
    },
    update(dt, env) {
      simT += dt;
      const exc = Math.min(1, Math.max(0, env.excitement ?? 0.3));
      const act = 0.35 + 0.65 * exc;
      let dirty = false;
      for (let i = 0; i < N; i++) {
        const f = fx[i];
        if (f.party) {
          const a = simT * f.sp + f.ph;
          // sweep around the rim of the court over the stands (the court itself stays clean)
          tgt[0] = (17 + 5 * Math.sin(a * 0.37 + f.ph)) * Math.cos(a);
          tgt[1] = 2.5;
          tgt[2] = (11.5 + 3 * Math.cos(a * 0.6)) * Math.sin(a);
          const pulse = 0.55 + 0.45 * Math.sin(simT * 6.0 + f.ph * 3.0);
          setFixture(i, f.p, tgt, f.r, f.I * (0.35 + 1.1 * act) * (0.7 + 0.3 * pulse), f.col);
          dirty = true;
        }
      }
      if (dirty) {
        cones.instanceMatrix.needsUpdate = true; cones.instanceColor.needsUpdate = true;
        housings.instanceMatrix.needsUpdate = true; lenses.instanceMatrix.needsUpdate = true; lenses.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      tgeo.dispose(); tmat.dispose(); coneGeo.dispose(); coneMat.dispose(); housingGeo.dispose(); lensGeo.dispose();
      bgeo.dispose(); bmat.dispose(); btex.dispose();
      group.remove(truss, cones, housings, lenses, banners);
    },
  };
}
