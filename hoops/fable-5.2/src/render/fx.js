// Particles, shock rings, the ball trail and the floor markers under players.
import * as THREE from 'three';

const MAX = 4096;

function makePoints(additive) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4), size = new Float32Array(MAX);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0, 0);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 800 } },
    vertexShader: `attribute vec4 aColor; attribute float aSize; varying vec4 vColor; uniform float uScale;
      void main(){ vColor = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.0, aSize * uScale / max(0.1, -mv.z)); }`,
    fragmentShader: additive
      ? `varying vec4 vColor; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.6); gl_FragColor = vec4(vColor.rgb * a * vColor.a, 1.0); }`
      : `varying vec4 vColor; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float soft = vColor.a > 1.5 ? step(d, 1.2) : smoothstep(1.0, 0.2, d); float al = vColor.a > 1.5 ? 1.0 : vColor.a; gl_FragColor = vec4(vColor.rgb, soft * al); if (gl_FragColor.a < 0.01) discard; }`,
    transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.renderOrder = additive ? 20 : 19;
  return { pts, pos, col, size, geo, mat };
}

export function createFX(scene) {
  const add = makePoints(true), alp = makePoints(false);
  scene.add(add.pts); scene.add(alp.pts);
  // particle pool (struct of arrays)
  const P = {
    n: 0, kind: new Uint8Array(MAX), x: new Float32Array(MAX), y: new Float32Array(MAX), z: new Float32Array(MAX),
    vx: new Float32Array(MAX), vy: new Float32Array(MAX), vz: new Float32Array(MAX), life: new Float32Array(MAX), max: new Float32Array(MAX),
    s0: new Float32Array(MAX), s1: new Float32Array(MAX), r0: new Float32Array(MAX), g0: new Float32Array(MAX), b0: new Float32Array(MAX),
    r1: new Float32Array(MAX), g1: new Float32Array(MAX), b1: new Float32Array(MAX), a: new Float32Array(MAX), grav: new Float32Array(MAX), drag: new Float32Array(MAX),
  };
  const rnd = (a, b) => a + Math.random() * (b - a);

  // kind 0 = additive glow, 1 = soft alpha (dust/smoke), 2 = hard square (confetti)
  function spawn(kind, x, y, z, vx, vy, vz, life, s0, s1, c0, c1, alpha, grav, drag) {
    if (P.n >= MAX) return;
    const i = P.n++;
    P.kind[i] = kind; P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz;
    P.life[i] = life; P.max[i] = life; P.s0[i] = s0; P.s1[i] = s1;
    P.r0[i] = c0[0]; P.g0[i] = c0[1]; P.b0[i] = c0[2]; P.r1[i] = c1[0]; P.g1[i] = c1[1]; P.b1[i] = c1[2];
    P.a[i] = alpha; P.grav[i] = grav; P.drag[i] = drag;
  }

  const FIRE0 = [6.0, 3.6, 1.0], FIRE1 = [2.2, 0.25, 0.02], EMBER = [5, 2.2, 0.4], SMOKE0 = [0.16, 0.14, 0.13], SMOKE1 = [0.05, 0.05, 0.05];
  const WHITE = [3, 3, 3], DUST0 = [0.85, 0.8, 0.7], DUST1 = [0.7, 0.66, 0.6];

  const api = {
    flame(x, y, z, scale = 1, vx = 0, vz = 0) {
      spawn(0, x + rnd(-0.14, 0.14) * scale, y, z + rnd(-0.14, 0.14) * scale, vx * 0.3 + rnd(-0.3, 0.3), rnd(1.2, 2.9) * scale, vz * 0.3 + rnd(-0.3, 0.3), rnd(0.28, 0.55), rnd(0.3, 0.48) * scale, 0.04, FIRE0, FIRE1, rnd(0.5, 0.9), 0, 1.2);
    },
    ember(x, y, z, scale = 1) {
      spawn(0, x, y, z, rnd(-1.2, 1.2), rnd(1.5, 4.5), rnd(-1.2, 1.2), rnd(0.5, 1.1), 0.07 * scale, 0.02, EMBER, FIRE1, 1, -2.5, 0.6);
    },
    smoke(x, y, z) {
      spawn(1, x, y, z, rnd(-0.3, 0.3), rnd(0.8, 1.6), rnd(-0.3, 0.3), rnd(0.6, 1.1), 0.25, 0.7, SMOKE0, SMOKE1, 0.22, 0, 0.8);
    },
    sparks(x, y, z, n = 24, color = WHITE, speed = 6, size = 0.09) {
      for (let i = 0; i < n; i++) {
        const th = Math.random() * Math.PI * 2, ph = Math.acos(rnd(-0.4, 1));
        const sp = speed * rnd(0.35, 1);
        spawn(0, x, y, z, Math.cos(th) * Math.sin(ph) * sp, Math.cos(ph) * sp, Math.sin(th) * Math.sin(ph) * sp, rnd(0.25, 0.6), size * rnd(0.6, 1.3), 0.01, color, color, 1, 9, 1.5);
      }
    },
    burst(x, y, z, n, color, speed = 3, size = 0.5, life = 0.35) {
      for (let i = 0; i < n; i++) spawn(0, x, y, z, rnd(-1, 1) * speed, rnd(-0.2, 1) * speed, rnd(-1, 1) * speed, life * rnd(0.6, 1.2), size * rnd(0.5, 1), size * 0.1, color, color, 0.8, 0, 3);
    },
    dust(x, z, n = 8, speed = 1.6) {
      for (let i = 0; i < n; i++) {
        const th = Math.random() * Math.PI * 2, sp = speed * rnd(0.4, 1);
        spawn(1, x + Math.cos(th) * 0.15, 0.06, z + Math.sin(th) * 0.15, Math.cos(th) * sp, rnd(0.15, 0.7), Math.sin(th) * sp, rnd(0.35, 0.7), 0.16, 0.6, DUST0, DUST1, 0.3, 0, 2.6);
      }
    },
    streak(x, y, z, color, a = 0.5) {
      spawn(0, x, y, z, 0, 0, 0, 0.22, 0.34, 0.05, color, color, a, 0, 0);
    },
    confetti(n, colors, cx = 0, spread = 12) {
      for (let i = 0; i < n; i++) {
        const c = colors[(Math.random() * colors.length) | 0];
        spawn(2, cx + rnd(-spread, spread), rnd(9, 15), rnd(-7, 7), rnd(-0.8, 0.8), rnd(-1.5, -0.4), rnd(-0.8, 0.8), rnd(3.5, 6.5), rnd(0.07, 0.13), 0.08, c, c, 2, 1.4, 1.1);
      }
    },
    glass(x, y, z, n = 90) {
      const c = [1.6, 2.2, 2.6];
      for (let i = 0; i < n; i++) spawn(0, x, y + rnd(-0.5, 0.5), z + rnd(-0.9, 0.9), rnd(-4, 4), rnd(-1, 4), rnd(-3, 3), rnd(0.5, 1.1), rnd(0.04, 0.1), 0.02, c, c, 1, 11, 0.6);
    },
  };

  // ---- shock rings
  const rings = [];
  const ringGeo = new THREE.RingGeometry(0.82, 1.0, 48);
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false; m.renderOrder = 18; scene.add(m);
    rings.push({ m, t: 0, dur: 0, r0: 0, r1: 0 });
  }
  api.ring = (x, y, z, color, r0 = 0.3, r1 = 2.4, dur = 0.45, flat = true, bright = 2.5) => {
    let r = rings.find((q) => !q.m.visible) || rings[0];
    r.m.visible = true; r.t = 0; r.dur = dur; r.r0 = r0; r.r1 = r1; r.b = bright;
    r.m.position.set(x, y, z);
    r.m.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
    r.m.material.color.set(color).multiplyScalar(bright);
  };

  // ---- ball trail (camera-facing ribbon)
  const TR = 22;
  const trailPos = new Float32Array(TR * 2 * 3), trailCol = new Float32Array(TR * 2 * 4);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3).setUsage(THREE.DynamicDrawUsage));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 4).setUsage(THREE.DynamicDrawUsage));
  const idx = [];
  for (let i = 0; i < TR - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  trailGeo.setIndex(idx);
  trailGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const trailMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const trail = new THREE.Mesh(trailGeo, trailMat); trail.frustumCulled = false; trail.renderOrder = 17; scene.add(trail);
  const hist = []; for (let i = 0; i < TR; i++) hist.push(new THREE.Vector3());
  let histN = 0, trailAmt = 0;
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();
  const trailColor = new THREE.Color(1, 1, 1);

  api.trail = (pos, on, color, camera, width = 0.11, reset = false) => {
    if (reset) histN = 0;
    for (let i = Math.min(histN, TR - 1); i > 0; i--) hist[i].copy(hist[i - 1]);
    hist[0].copy(pos); if (histN < TR) histN++;
    trailAmt += ((on ? 1 : 0) - trailAmt) * 0.25;
    if (color) trailColor.set(color);
    trail.visible = trailAmt > 0.02 && histN > 2;
    if (!trail.visible) return;
    for (let i = 0; i < TR; i++) {
      const p = hist[Math.min(i, histN - 1)];
      const q = hist[Math.min(i + 1, histN - 1)];
      tmpA.subVectors(p, q); tmpB.subVectors(camera.position, p);
      tmpC.crossVectors(tmpA, tmpB);
      const l = tmpC.length(); if (l > 1e-5) tmpC.multiplyScalar(1 / l); else tmpC.set(0, 1, 0);
      const k = 1 - i / (TR - 1);
      const w = width * (0.25 + 0.75 * k);
      const o = i * 6;
      trailPos[o] = p.x + tmpC.x * w; trailPos[o + 1] = p.y + tmpC.y * w; trailPos[o + 2] = p.z + tmpC.z * w;
      trailPos[o + 3] = p.x - tmpC.x * w; trailPos[o + 4] = p.y - tmpC.y * w; trailPos[o + 5] = p.z - tmpC.z * w;
      const a = k * k * trailAmt * (i >= histN ? 0 : 1);
      const c = i * 8;
      for (let j = 0; j < 2; j++) { trailCol[c + j * 4] = trailColor.r * a; trailCol[c + j * 4 + 1] = trailColor.g * a; trailCol[c + j * 4 + 2] = trailColor.b * a; trailCol[c + j * 4 + 3] = 1; }
    }
    trailGeo.attributes.position.needsUpdate = true; trailGeo.attributes.color.needsUpdate = true;
  };

  // ---- floor markers under the four players
  const markers = [];
  const discGeo = new THREE.RingGeometry(0.46, 0.62, 40);
  const glowGeo = new THREE.CircleGeometry(0.62, 32);
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = glow.rotation.x = -Math.PI / 2; ring.renderOrder = 5; glow.renderOrder = 4;
    ring.visible = glow.visible = false;
    scene.add(ring); scene.add(glow);
    markers.push({ ring, glow, color: new THREE.Color(), human: false });
  }
  api.setMarker = (i, color, human) => { const m = markers[i]; m.color.set(color); m.human = human; };
  api.marker = (i, x, z, y, hasBall, visible, time) => {
    const m = markers[i];
    m.ring.visible = m.glow.visible = visible;
    if (!visible) return;
    const air = Math.max(0, 1 - y * 0.45);
    const s = (m.human ? 1.12 : 0.9) * (0.6 + 0.4 * air);
    m.ring.position.set(x, 0.022, z); m.glow.position.set(x, 0.02, z);
    m.ring.scale.setScalar(s); m.glow.scale.setScalar(s);
    const pulse = hasBall ? 0.75 + 0.25 * Math.sin(time * 9) : 0.55;
    m.ring.material.color.copy(m.color).multiplyScalar((m.human ? 1.5 : 0.75) * pulse);
    m.glow.material.color.copy(m.color);
    m.glow.material.opacity = hasBall ? 0.22 : 0.0;
  };

  api.update = (dt, camera, viewportH) => {
    // integrate
    let n = P.n;
    for (let i = 0; i < n; i++) {
      P.life[i] -= dt;
      if (P.life[i] <= 0) {
        n--; P.n = n;
        if (i !== n) {
          P.kind[i] = P.kind[n]; P.x[i] = P.x[n]; P.y[i] = P.y[n]; P.z[i] = P.z[n]; P.vx[i] = P.vx[n]; P.vy[i] = P.vy[n]; P.vz[i] = P.vz[n];
          P.life[i] = P.life[n]; P.max[i] = P.max[n]; P.s0[i] = P.s0[n]; P.s1[i] = P.s1[n]; P.r0[i] = P.r0[n]; P.g0[i] = P.g0[n]; P.b0[i] = P.b0[n];
          P.r1[i] = P.r1[n]; P.g1[i] = P.g1[n]; P.b1[i] = P.b1[n]; P.a[i] = P.a[n]; P.grav[i] = P.grav[n]; P.drag[i] = P.drag[n];
        }
        i--; continue;
      }
      const dr = Math.exp(-P.drag[i] * dt);
      P.vx[i] *= dr; P.vz[i] *= dr; P.vy[i] = P.vy[i] * dr - P.grav[i] * dt;
      P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
      if (P.kind[i] === 2) { P.vx[i] += Math.sin(P.life[i] * 7 + i) * dt * 2.2; if (P.y[i] < 0.03) { P.y[i] = 0.03; P.vx[i] = P.vz[i] = P.vy[i] = 0; } }
      else if (P.y[i] < 0.02 && P.grav[i] > 0) { P.y[i] = 0.02; P.vy[i] *= -0.35; }
    }
    // upload
    let na = 0, nb = 0;
    for (let i = 0; i < n; i++) {
      const k = 1 - P.life[i] / P.max[i];
      const T = P.kind[i] === 0 ? add : alp;
      const j = P.kind[i] === 0 ? na++ : nb++;
      T.pos[j * 3] = P.x[i]; T.pos[j * 3 + 1] = P.y[i]; T.pos[j * 3 + 2] = P.z[i];
      T.size[j] = P.s0[i] + (P.s1[i] - P.s0[i]) * k;
      T.col[j * 4] = P.r0[i] + (P.r1[i] - P.r0[i]) * k; T.col[j * 4 + 1] = P.g0[i] + (P.g1[i] - P.g0[i]) * k; T.col[j * 4 + 2] = P.b0[i] + (P.b1[i] - P.b0[i]) * k;
      const fade = P.kind[i] === 2 ? 2 : P.a[i] * Math.min(1, (1 - k) * 2.5) * Math.min(1, k * 12 + 0.3);
      T.col[j * 4 + 3] = fade;
    }
    for (const [T, c] of [[add, na], [alp, nb]]) {
      T.geo.setDrawRange(0, c);
      T.geo.attributes.position.needsUpdate = true; T.geo.attributes.aColor.needsUpdate = true; T.geo.attributes.aSize.needsUpdate = true;
      T.mat.uniforms.uScale.value = viewportH / (2 * Math.tan((camera.fov * Math.PI) / 360));
    }
    for (const r of rings) {
      if (!r.m.visible) continue;
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) { r.m.visible = false; continue; }
      const e = 1 - Math.pow(1 - k, 3);
      r.m.scale.setScalar(r.r0 + (r.r1 - r.r0) * e);
      r.m.material.opacity = (1 - k) * (1 - k);
    }
  };
  api.clear = () => { P.n = 0; histN = 0; for (const r of rings) r.m.visible = false; };
  api.count = () => P.n;
  return api;
}
