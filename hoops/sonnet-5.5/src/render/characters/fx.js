// Particle FX for characters and the ball: one instanced billboard batch per owner (1 draw call).
//  - on fire: flames lick off head / shoulders / hands / feet, trailing flames when moving fast, warm body glow
//  - turbo: speed streaks behind the player and dust puffs at the feet
//  - fall: dizzy stars orbiting the head while lying
//  - ball: flame trail
// Particles live in WORLD space (the batch group cancels the owner's transform).
import * as THREE from 'three';

// ----------------------------------------------------------------------------------------------------- atlas
let ATLAS = null;
function atlas() {
  if (ATLAS) return ATLAS;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d');
  // cell 0: flame (tall teardrop, white-hot core -> orange -> transparent)
  g.save(); g.translate(32, 38); g.scale(0.62, 1);
  let gr = g.createRadialGradient(0, 8, 0, 0, 8, 30);
  gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.28, 'rgba(255,224,120,0.95)'); gr.addColorStop(0.62, 'rgba(255,120,20,0.55)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 8, 30, 0, Math.PI * 2); g.fill();
  g.restore();
  g.save(); g.translate(32, 0);
  const gt = g.createLinearGradient(0, 2, 0, 38);
  gt.addColorStop(0, 'rgba(255,90,0,0)'); gt.addColorStop(1, 'rgba(255,170,40,0.5)');
  g.fillStyle = gt; g.beginPath(); g.moveTo(0, 2); g.quadraticCurveTo(9, 22, 14, 40); g.lineTo(-14, 40); g.quadraticCurveTo(-9, 22, 0, 2); g.fill();
  g.restore();
  // cell 1: soft glow
  gr = g.createRadialGradient(96, 32, 0, 96, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(64, 0, 64, 64);
  // cell 2: star
  g.save(); g.translate(160, 32); g.fillStyle = '#ffffff'; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = (Math.PI * 2 * i) / 10 - Math.PI / 2, r = i % 2 === 0 ? 29 : 11; if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fill(); g.restore();
  // cell 3: streak (v = 0 head .. 1 tail); u across
  for (let y = 0; y < 64; y++) {
    const a = Math.pow(1 - y / 63, 1.4);
    const gx = g.createLinearGradient(192, 0, 256, 0);
    gx.addColorStop(0, 'rgba(255,255,255,0)'); gx.addColorStop(0.5, `rgba(255,255,255,${a})`); gx.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gx; g.fillRect(192, y, 64, 1);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = true;
  ATLAS = t; return t;
}

// ----------------------------------------------------------------------------------------------------- batch
const VERT = /* glsl */`
attribute vec2 corner;
attribute vec3 iPos;
attribute vec4 iCol;
attribute vec4 iSize;   // x size, y streak flag, z rotation, w atlas cell
attribute vec3 iDir;    // streak: world offset to the tail
varying vec2 vUv; varying vec4 vCol; varying float vCell;
void main() {
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  vec2 uv = corner * 0.5 + 0.5;
  if (iSize.y > 0.5) {
    vec4 mt = modelViewMatrix * vec4(iPos + iDir, 1.0);
    vec2 ax = mt.xy - mv.xy; float l = length(ax);
    vec2 d = l > 1e-5 ? ax / l : vec2(0.0, 1.0);
    vec2 n = vec2(-d.y, d.x);
    mv.xy += d * uv.y * l + n * corner.x * iSize.x;
    mv.z += (mt.z - mv.z) * uv.y;
    vUv = vec2(uv.x, uv.y);
  } else {
    float cs = cos(iSize.z), sn = sin(iSize.z);
    vec2 r = vec2(corner.x * cs - corner.y * sn, corner.x * sn + corner.y * cs) * iSize.x;
    mv.xy += r;
    vUv = vec2(uv.x, 1.0 - uv.y);
  }
  vCol = iCol; vCell = iSize.w;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
uniform sampler2D map;
varying vec2 vUv; varying vec4 vCol; varying float vCell;
void main() {
  vec4 t = texture2D(map, vec2((vUv.x + vCell) * 0.25, vUv.y));
  gl_FragColor = vec4(t.rgb * vCol.rgb, t.a * vCol.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const CELL = { flame: 0, glow: 1, star: 2, streak: 3 };

export function createBatch(cap) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); // dummy (bounding calc)
  g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const iPos = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); iPos.setUsage(THREE.DynamicDrawUsage);
  const iCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); iCol.setUsage(THREE.DynamicDrawUsage);
  const iSize = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); iSize.setUsage(THREE.DynamicDrawUsage);
  const iDir = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); iDir.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iPos', iPos); g.setAttribute('iCol', iCol); g.setAttribute('iSize', iSize); g.setAttribute('iDir', iDir);
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: atlas() } }, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  let n = 0;
  return {
    mesh, cap,
    begin() { n = 0; },
    /** add a billboard sprite */
    add(x, y, z, size, r, gr, b, a, cell, rot = 0) {
      if (n >= cap) return;
      const i3 = n * 3, i4 = n * 4;
      iPos.array[i3] = x; iPos.array[i3 + 1] = y; iPos.array[i3 + 2] = z;
      iCol.array[i4] = r; iCol.array[i4 + 1] = gr; iCol.array[i4 + 2] = b; iCol.array[i4 + 3] = a;
      iSize.array[i4] = size; iSize.array[i4 + 1] = 0; iSize.array[i4 + 2] = rot; iSize.array[i4 + 3] = cell;
      iDir.array[i3] = iDir.array[i3 + 1] = iDir.array[i3 + 2] = 0;
      n++;
    },
    /** add a streak from head (x,y,z) to tail (x+dx, ...) with half-width w */
    streak(x, y, z, dx, dy, dz, w, r, gr, b, a) {
      if (n >= cap) return;
      const i3 = n * 3, i4 = n * 4;
      iPos.array[i3] = x; iPos.array[i3 + 1] = y; iPos.array[i3 + 2] = z;
      iDir.array[i3] = dx; iDir.array[i3 + 1] = dy; iDir.array[i3 + 2] = dz;
      iCol.array[i4] = r; iCol.array[i4 + 1] = gr; iCol.array[i4 + 2] = b; iCol.array[i4 + 3] = a;
      iSize.array[i4] = w; iSize.array[i4 + 1] = 1; iSize.array[i4 + 2] = 0; iSize.array[i4 + 3] = CELL.streak;
      n++;
    },
    end() {
      g.instanceCount = n; mesh.visible = n > 0;
      iPos.needsUpdate = iCol.needsUpdate = iSize.needsUpdate = iDir.needsUpdate = true;
    },
    dispose() { g.dispose(); mat.dispose(); },
  };
}

// ----------------------------------------------------------------------------------------------------- per-player FX
const NP = 40;                 // particle pool
const rnd = (() => { let s = 1337; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();

export function createFx(M) {
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  const batch = createBatch(64);
  group.add(batch.mesh);
  const R = M.rig;
  const emit = [R.head, R.spine, R.sh[0], R.sh[1], R.wr[0], R.wr[1], R.an[0], R.an[1], R.pelvis];
  const emitW = [0.5, 1.4, 1.0, 1.0, 0.8, 0.8, 1.0, 1.0, 0.6];       // head, back, shoulders, hands, feet, hips
  const emitSum = emitW.reduce((a, b) => a + b, 0);
  // particle arrays
  const px = new Float32Array(NP), py = new Float32Array(NP), pz = new Float32Array(NP);
  const vx = new Float32Array(NP), vy = new Float32Array(NP), vz = new Float32Array(NP);
  const age = new Float32Array(NP).fill(9), life = new Float32Array(NP).fill(1), size = new Float32Array(NP), seed = new Float32Array(NP);
  const kind = new Uint8Array(NP);            // 0 flame, 1 spark, 2 dust, 3 streak
  let head = 0, acc = 0, accT = 0, fireAmt = 0;
  const fx = { group, fireGlow: 0, update, dispose() { batch.dispose(); } };

  const spawn = (k, x, y, z, ux, uy, uz, sz, lf) => {
    const i = head; head = (head + 1) % NP;
    kind[i] = k; px[i] = x; py[i] = y; pz[i] = z; vx[i] = ux; vy[i] = uy; vz[i] = uz; size[i] = sz; life[i] = lf; age[i] = 0; seed[i] = rnd() * 6.283;
  };
  const pick = () => { let r = rnd() * emitSum, i = 0; for (; i < emit.length - 1; i++) { r -= emitW[i]; if (r <= 0) break; } return i; };

  function update(P, dt, now) {
    // cancel the owner's transform so particles can be written in world space
    R.root.updateMatrix();
    group.matrix.copy(R.root.matrix).invert();
    group.matrixWorldNeedsUpdate = true;
    const H = M.H;
    const wantFire = !!P.fire;
    fireAmt += ((wantFire ? 1 : 0) - fireAmt) * (1 - Math.exp(-dt * (wantFire ? 5 : 3)));
    fx.fireGlow = fireAmt * (0.75 + 0.25 * Math.sin(now * 17) * Math.sin(now * 7.3));
    const spd = P.speed || 0;
    // ---- emission
    if (fireAmt > 0.05) {
      acc += dt * (50 + 10 * Math.min(spd, 8)) * fireAmt;
      while (acc >= 1) {
        acc -= 1;
        const e = emit[pick()]; const m = e.matrixWorld.elements;
        const trail = Math.min(1, spd / 6);
        spawn(0, m[12] + (rnd() - 0.5) * 0.12 * H, m[13] + (rnd() - 0.3) * 0.08 * H, m[14] + (rnd() - 0.5) * 0.12 * H,
          (rnd() - 0.5) * 0.5 + (P.vx || 0) * 0.28 * trail, 1.3 + rnd() * 1.5, (rnd() - 0.5) * 0.5 + (P.vz || 0) * 0.28 * trail, (0.2 + rnd() * 0.22) * (0.65 + 0.35 * H / 1.9), 0.36 + rnd() * 0.3);
        if (rnd() < 0.18) spawn(1, m[12], m[13], m[14], (rnd() - 0.5) * 1.6, 1.2 + rnd() * 2.2, (rnd() - 0.5) * 1.6, 0.05, 0.5 + rnd() * 0.4);
      }
    }
    if (P.usingTurbo && spd > 3) {
      accT += dt * 34;
      while (accT >= 1) {
        accT -= 1;
        const e = emit[rnd() < 0.5 ? 1 : 8]; const m = e.matrixWorld.elements;
        const sx = (rnd() - 0.5) * 0.7 * H, sy = (rnd() - 0.3) * 0.45 * H;
        spawn(3, m[12] + sx * Math.cos(P.yaw), m[13] + sy, m[14] - sx * Math.sin(P.yaw), P.vx || 0, 0, P.vz || 0, 0.012 + rnd() * 0.01, 0.2 + rnd() * 0.08);
      }
      if (rnd() < dt * 14) {
        const e = emit[6 + (rnd() < 0.5 ? 1 : 0)]; const m = e.matrixWorld.elements;
        spawn(2, m[12], R.root.position.y + 0.04, m[14], -(P.vx || 0) * 0.15 + (rnd() - 0.5) * 0.6, 0.35 + rnd() * 0.4, -(P.vz || 0) * 0.15 + (rnd() - 0.5) * 0.6, 0.12, 0.4);
      }
    }
    // ---- integrate + draw
    batch.begin();
    for (let i = 0; i < NP; i++) {
      const a = age[i]; if (a >= life[i]) continue;
      const u = a / life[i];
      age[i] = a + dt;
      const k = kind[i];
      if (k === 0) {            // flame lick
        vx[i] += Math.sin(now * 9 + seed[i]) * dt * 1.6; vz[i] += Math.cos(now * 8 + seed[i] * 1.3) * dt * 1.6;
        px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
        const s = size[i] * (0.55 + 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ) * (1 - 0.5 * u * u);
        const w = 1 - u;
        batch.add(px[i], py[i], pz[i], s * H * 0.42, 1.0, 0.45 + 0.5 * w, 0.12 + 0.5 * w * w, 0.5 * Math.min(1, (1 - u) * 1.6), CELL.flame, Math.sin(seed[i]) * 0.25);
      } else if (k === 1) {     // spark
        vy[i] -= dt * 1.2; px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
        batch.add(px[i], py[i], pz[i], size[i] * (1 - u), 1, 0.8, 0.35, 1 - u, CELL.glow);
      } else if (k === 2) {     // dust puff
        px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt; vx[i] *= 0.95; vz[i] *= 0.95;
        batch.add(px[i], py[i], pz[i], size[i] * (1 + 2.2 * u), 0.55, 0.55, 0.5, 0.35 * (1 - u), CELL.glow);
      } else {                  // turbo streak: stays in place in the world, trailing behind
        const len = 0.9 + 0.8 * Math.min(1, (P.speed || 6) / 8);
        const sp = Math.hypot(vx[i], vz[i]) || 1;
        batch.streak(px[i], py[i], pz[i], -vx[i] / sp * len, 0, -vz[i] / sp * len, size[i] * (1 - u * 0.6), 0.55, 0.9, 1.0, 0.8 * (1 - u));
      }
    }
    // dizzy stars while lying after a fall
    const st = M.mem.stars || 0;
    if (P.anim === 'fall' && st > 0.05) {
      const hm = R.head.matrixWorld.elements;
      for (let k = 0; k < 3; k++) {
        const a = now * 5 + k * 2.094;
        batch.add(hm[12] + Math.cos(a) * 0.22 * H * 0.5, hm[13] + (P.fallDir < 0 ? 0.1 : 0.16) * H + 0.03 * Math.sin(now * 9 + k), hm[14] + Math.sin(a) * 0.22 * H * 0.5, 0.075 * H * st, 1, 0.92, 0.3, 0.95 * st, CELL.star, now * 3 + k);
      }
    }
    batch.end();
  }
  return fx;
}
