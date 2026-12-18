// Verlet cloth net: 12 strands x 6 rings, pinned to the rim ring, swished by a virtual ball sphere, flung by impulses.
// Simulated in world space so it lags behind rim motion. No per-frame allocation.
import * as THREE from 'three';
import { COURT } from '../../shared/consts.js';
import { makeCanvas } from './textures.js';

export const NET_N = 12;
const ROWS = 6;
const P = NET_N * ROWS;
const R_TOP = COURT.RIM_R - 0.012;
// ring radius and (negative) y offset per row, relative to the rim centre
const RAD = [R_TOP, 0.243, 0.222, 0.2, 0.185, 0.178];
const DY = [0, -0.085, -0.172, -0.262, -0.352, -0.44];

let netTexture = null;
function getNetTexture() {
  if (netTexture) return netTexture;
  const c = makeCanvas(64, 64);
  const g = c.getContext('2d');
  g.strokeStyle = '#ffffff';
  g.lineWidth = 9;
  g.lineCap = 'butt';
  g.beginPath();
  g.moveTo(-8, -8); g.lineTo(72, 72);
  g.moveTo(72, -8); g.lineTo(-8, 72);
  g.stroke();
  netTexture = new THREE.CanvasTexture(c);
  netTexture.wrapS = netTexture.wrapT = THREE.RepeatWrapping;
  netTexture.colorSpace = THREE.SRGBColorSpace;
  netTexture.anisotropy = 4;
  return netTexture;
}

export function createNet() {
  const pos = new Float32Array(P * 3), prev = new Float32Array(P * 3);
  const restX = new Float32Array(P), restY = new Float32Array(P), restZ = new Float32Array(P);
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < NET_N; i++) {
      const a = (i / NET_N) * Math.PI * 2, p = j * NET_N + i;
      restX[p] = Math.cos(a) * RAD[j]; restY[p] = DY[j]; restZ[p] = Math.sin(a) * RAD[j];
    }
  }
  // constraints: vertical (stiff), horizontal (loose), diagonal (loose)
  const ca = [], cb = [], cr = [], ck = [];
  const dist = (a, b) => Math.hypot(restX[a] - restX[b], restY[a] - restY[b], restZ[a] - restZ[b]);
  const add = (a, b, k) => { ca.push(a); cb.push(b); cr.push(dist(a, b)); ck.push(k); };
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < NET_N; i++) {
      const p = j * NET_N + i, pr = j * NET_N + ((i + 1) % NET_N);
      if (j < ROWS - 1) {
        add(p, (j + 1) * NET_N + i, 1.0);
        add(p, (j + 1) * NET_N + ((i + 1) % NET_N), 0.35);
        add(pr, (j + 1) * NET_N + i, 0.35);
      }
      if (j > 0) add(p, pr, 0.25);
    }
  }
  const NC = ca.length;
  const A = Uint16Array.from(ca), B = Uint16Array.from(cb), RL = Float32Array.from(cr), KS = Float32Array.from(ck);
  const shapeK = [0, 0.02, 0.025, 0.03, 0.03, 0.03];

  // render geometry: (N+1) x ROWS verts so uv can wrap
  const W = NET_N + 1;
  const gpos = new Float32Array(W * ROWS * 3);
  const uv = new Float32Array(W * ROWS * 2);
  const idx = [];
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i <= NET_N; i++) { uv[(j * W + i) * 2] = i; uv[(j * W + i) * 2 + 1] = j; }
  }
  for (let j = 0; j < ROWS - 1; j++) {
    for (let i = 0; i < NET_N; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(gpos, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({
    map: getNetTexture(), color: 0xf4f6ff, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.95,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;

  // virtual ball passing through
  const ball = { active: false, y: 0, vy: 0, r: 0.14, cx: 0, cz: 0, t: 0 };
  let cx = 0, cy = 0, cz = 0; // rim centre (world)
  let primed = false;

  function reset(anchors) {
    cx = cy = cz = 0;
    for (let i = 0; i < NET_N; i++) { cx += anchors[i * 3] / NET_N; cy += anchors[i * 3 + 1] / NET_N; cz += anchors[i * 3 + 2] / NET_N; }
    for (let p = 0; p < P; p++) {
      pos[p * 3] = prev[p * 3] = cx + restX[p];
      pos[p * 3 + 1] = prev[p * 3 + 1] = cy + restY[p];
      pos[p * 3 + 2] = prev[p * 3 + 2] = cz + restZ[p];
    }
    primed = true;
  }

  /** anchors: Float32Array(N*3) world positions of the rim attachment points. */
  function update(dt, anchors) {
    if (!primed) reset(anchors);
    cx = cy = cz = 0;
    for (let i = 0; i < NET_N; i++) { cx += anchors[i * 3]; cy += anchors[i * 3 + 1]; cz += anchors[i * 3 + 2]; }
    cx /= NET_N; cy /= NET_N; cz /= NET_N;
    const steps = Math.min(4, Math.max(1, Math.round(dt * 120)));
    const h = Math.min(dt, 1 / 30) / steps;
    const damp = Math.pow(0.28, h); // per substep velocity retention (28 % of the velocity survives one second)
    const g = 16.0 * h * h;
    for (let s = 0; s < steps; s++) {
      // pin the top ring
      for (let i = 0; i < NET_N; i++) {
        pos[i * 3] = anchors[i * 3]; pos[i * 3 + 1] = anchors[i * 3 + 1]; pos[i * 3 + 2] = anchors[i * 3 + 2];
        prev[i * 3] = pos[i * 3]; prev[i * 3 + 1] = pos[i * 3 + 1]; prev[i * 3 + 2] = pos[i * 3 + 2];
      }
      // integrate
      for (let p = NET_N; p < P; p++) {
        const o = p * 3;
        const vx = (pos[o] - prev[o]) * damp, vy = (pos[o + 1] - prev[o + 1]) * damp, vz = (pos[o + 2] - prev[o + 2]) * damp;
        prev[o] = pos[o]; prev[o + 1] = pos[o + 1]; prev[o + 2] = pos[o + 2];
        pos[o] += vx; pos[o + 1] += vy - g; pos[o + 2] += vz;
        // soft pull back to the rest funnel (keeps a net shape; stronger near the rim)
        const k = shapeK[(p / NET_N) | 0];
        pos[o] += (cx + restX[p] - pos[o]) * k;
        pos[o + 1] += (cy + restY[p] - pos[o + 1]) * k;
        pos[o + 2] += (cz + restZ[p] - pos[o + 2]) * k;
      }
      // distance constraints
      for (let it = 0; it < 3; it++) {
        for (let c = 0; c < NC; c++) {
          const a = A[c] * 3, b = B[c] * 3;
          const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
          const diff = ((d - RL[c]) / d) * KS[c];
          const wa = A[c] < NET_N ? 0 : 1, wb = B[c] < NET_N ? 0 : 1;
          const w = wa + wb;
          if (w === 0) continue;
          const k = diff / w;
          pos[a] += dx * k * wa; pos[a + 1] += dy * k * wa; pos[a + 2] += dz * k * wa;
          pos[b] -= dx * k * wb; pos[b + 1] -= dy * k * wb; pos[b + 2] -= dz * k * wb;
        }
      }
      // ball passing through: push particles out of the sphere and drag them along
      if (ball.active) {
        ball.y -= ball.vy * h;
        ball.t += h;
        const R = ball.r, R2 = R * R;
        for (let p = NET_N; p < P; p++) {
          const o = p * 3;
          const dx = pos[o] - ball.cx, dy = pos[o + 1] - ball.y, dz = pos[o + 2] - ball.cz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < R2 * 1.4) {
            const d = Math.sqrt(d2) || 1e-5;
            if (d < R) {
              const f = R / d;
              pos[o] = ball.cx + dx * f; pos[o + 1] = ball.y + dy * f; pos[o + 2] = ball.cz + dz * f;
            }
            pos[o + 1] -= ball.vy * h * 0.35; // friction drags the mesh down with the ball
          }
        }
        if (ball.y < cy - 0.75) ball.active = false;
      }
    }
    // write geometry
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i <= NET_N; i++) {
        const src = (j * NET_N + (i % NET_N)) * 3, dst = (j * W + i) * 3;
        gpos[dst] = pos[src]; gpos[dst + 1] = pos[src + 1]; gpos[dst + 2] = pos[src + 2];
      }
    }
    posAttr.needsUpdate = true;
  }

  /** A ball passes through the net. strength 0..1 (1 = hard dunk). */
  function swish(strength) {
    ball.active = true;
    ball.cx = cx; ball.cz = cz;
    ball.y = cy + 0.2;
    ball.vy = 3.6 + 6.5 * strength;
    ball.r = 0.145 + 0.02 * strength;
    ball.t = 0;
    if (strength > 0.55) {
      // a dunk yanks the net up and outwards
      const k = (strength - 0.4) * 0.22;
      for (let p = NET_N; p < P; p++) {
        const row = (p / NET_N) | 0, o = p * 3;
        const rr = row / (ROWS - 1);
        const ang = Math.atan2(restZ[p], restX[p]);
        prev[o] -= Math.cos(ang) * k * 0.5 * rr; prev[o + 2] -= Math.sin(ang) * k * 0.5 * rr;
        prev[o + 1] -= k * 0.8 * rr;
        prev[o] += Math.sin(p * 12.9) * k * 0.15; prev[o + 2] += Math.cos(p * 7.7) * k * 0.15;
      }
    }
  }

  /** Extra impulse for rim-hanging dunks: net blasts upward/outward. */
  function blast(strength) {
    const k = 0.12 * strength;
    for (let p = NET_N; p < P; p++) {
      const row = (p / NET_N) | 0, o = p * 3;
      const rr = row / (ROWS - 1);
      const ang = Math.atan2(restZ[p], restX[p]);
      prev[o] -= Math.cos(ang) * k * rr; prev[o + 2] -= Math.sin(ang) * k * rr;
      prev[o + 1] -= k * 1.3 * rr * (0.6 + 0.4 * Math.sin(p * 3.1));
    }
  }

  /** Little disturbance from the rim being struck. */
  function nudge(strength) {
    const k = 0.02 * strength;
    for (let p = NET_N; p < P; p++) {
      const o = p * 3;
      prev[o] += Math.sin(p * 5.3) * k; prev[o + 2] += Math.cos(p * 2.9) * k; prev[o + 1] += Math.sin(p * 1.7) * k * 0.5;
    }
  }

  return { mesh, update, swish, blast, nudge, reset, dispose() { geo.dispose(); mat.dispose(); } };
}
