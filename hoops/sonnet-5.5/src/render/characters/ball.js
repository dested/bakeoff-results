// Basketball model: procedural canvas texture, spin from the sim's angular velocity, optional flame trail.
import * as THREE from 'three';
import { makeBallTexture } from './textures.js';
import { createBatch, CELL } from './fx.js';

const BALL_R = 0.125;
const TRAIL_N = 22;

export function createBallModel() {
  const group = new THREE.Group();
  group.name = 'ball';
  const tex = makeBallTexture();
  const geo = new THREE.SphereGeometry(BALL_R, 32, 20);
  const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.8, roughness: 0.62, metalness: 0.0, emissive: 0x000000 });
  const sphere = new THREE.Mesh(geo, mat);
  sphere.castShadow = true; sphere.receiveShadow = false;
  group.add(sphere);

  // flame trail (world-space particles; the batch group cancels the ball's translation)
  const trailG = new THREE.Group(); trailG.matrixAutoUpdate = false;
  const batch = createBatch(TRAIL_N + 8);
  trailG.add(batch.mesh); group.add(trailG);
  const hist = new Float32Array(TRAIL_N * 3), ages = new Float32Array(TRAIL_N).fill(9);
  let hi = 0, fire = false, fireAmt = 0, acc = 0, t = 0;
  const q = new THREE.Quaternion(), dq = new THREE.Quaternion();
  let seeded = false;

  const ball = {
    mesh: group,
    sphere,
    setFire(b) { fire = !!b; },
    update(b, dt) {
      if (!(dt > 0)) dt = 1 / 60;
      if (dt > 0.1) dt = 0.1;
      t += dt;
      group.position.set(b.x, b.y, b.z);
      // integrate world-axis spin: q' = q + 0.5 * dt * (w, 0) * q
      const h = 0.5 * dt;
      dq.set(b.sx * h, b.sy * h, b.sz * h, 0).multiply(q);
      q.set(q.x + dq.x, q.y + dq.y, q.z + dq.z, q.w + dq.w).normalize();
      sphere.quaternion.copy(q);
      if (b.fire !== undefined) fire = !!b.fire;
      fireAmt += ((fire ? 1 : 0) - fireAmt) * (1 - Math.exp(-dt * 8));
      mat.emissive.setRGB(fireAmt * 0.5, fireAmt * 0.16, 0);
      // trail
      trailG.matrix.makeTranslation(-b.x, -b.y, -b.z); trailG.matrixWorldNeedsUpdate = true;
      if (!seeded) { for (let i = 0; i < TRAIL_N; i++) { hist[i * 3] = b.x; hist[i * 3 + 1] = b.y; hist[i * 3 + 2] = b.z; } seeded = true; }
      acc += dt * 90;
      while (acc >= 1) { acc -= 1; hi = (hi + 1) % TRAIL_N; hist[hi * 3] = b.x; hist[hi * 3 + 1] = b.y; hist[hi * 3 + 2] = b.z; ages[hi] = 0; }
      batch.begin();
      if (fireAmt > 0.03) {
        for (let k = 0; k < TRAIL_N; k++) {
          const i = (hi - k + TRAIL_N) % TRAIL_N;
          ages[i] += k === 0 ? 0 : 0;
          const u = k / TRAIL_N;
          const sz = BALL_R * (1.9 - 1.3 * u) * fireAmt;
          const w = 1 - u;
          const jx = Math.sin(t * 20 + k * 1.7) * 0.03 * u, jz = Math.cos(t * 17 + k * 2.3) * 0.03 * u;
          batch.add(hist[i * 3] + jx, hist[i * 3 + 1] + 0.02 + 0.08 * u, hist[i * 3 + 2] + jz, sz, 1.0, 0.4 + 0.55 * w, 0.1 + 0.4 * w * w, 0.55 * w * fireAmt, CELL.flame, k * 0.7);
        }
        batch.add(b.x, b.y, b.z, BALL_R * 2.6 * fireAmt, 1.0, 0.55, 0.15, 0.35 * fireAmt, CELL.glow);
      }
      batch.end();
    },
    dispose() { geo.dispose(); mat.dispose(); tex.dispose(); batch.dispose(); },
  };
  return ball;
}
