// createPlayerModel: rig + pose state machine + FX, driven by RenderState player objects.
import * as THREE from 'three';
import { buildPlayer } from './build.js';
import { NCH, NEUTRAL, CH, sstep } from './pose.js';
import { applyBody, applyArms } from './apply.js';
import { animate, resetArmReq } from './anims.js';
import { createFx } from './fx.js';

const BLEND = {
  loco: 0.12, shootJump: 0.07, layup: 0.08, dunk: 0.09, hang: 0.08, airUp: 0.08, pass: 0.07, swipe: 0.06, shove: 0.06, fall: 0.05,
  celebrate: 0.14, tipoff: 0.14,
};

function armReq() {
  return { want: 0, w: 0, rate: 18, tx: 0, ty: 0, tz: 0, ax: 0, ay: 0, az: 0, aimK: 0.5, px: 0.55, py: -1, pz: -0.2, wf: 0, wd: 0, wr: 0 };
}

export function createPlayerModel({ look, colors, number, name }) {
  const rig = buildPlayer({ look, colors, number, name });
  const H = look.height;
  const M = {
    rig, H, look, D: rig.D,
    cur: Float32Array.from(NEUTRAL), snap: Float32Array.from(NEUTRAL), out: Float32Array.from(NEUTRAL),
    blendT: 1, blendDur: 0.1, keyA: '', keyD: '',
    arm: [armReq(), armReq()],
    shRoot: [new THREE.Vector3(), new THREE.Vector3()],
    assist: new THREE.Vector3(), reachX: 0, reachY: 0, reachZ: 0,
    sy: 0, cy: 1, P: null, time: 0,
    // anim memory
    loco: { cyc: 0, vf: 0, vl: 0, def: 0, run: 0, lean: 0, yawPrev: null, yawRate: 0, tw: 0 },
    mem: {}, headPos: new THREE.Vector3(), sw: { x: 0.15, z: 0, ax: 0, az: 0, vf: 0, vl: 0, vy: 0 },
    flash: 0, blinkIn: 1.5 + (look.height * 13.7) % 2, blinkT: 0,
  };
  const fx = createFx(M);
  M.fx = fx;
  rig.root.add(fx.group);

  const model = {
    root: rig.root,
    height: H,
    shadowBlob: rig.blob,
    _M: M,
    update(P, dt, now) {
      const R = rig;
      if (dt > 0.1) dt = 0.1;
      if (!(dt > 1e-4)) dt = 1e-4;                // paused: pose follows P, smoothing/cycles barely advance
      M.P = P; M.time += dt;
      if (!(P.phase >= 0)) P.phase = 0;
      R.root.position.set(P.x, P.y, P.z);
      R.root.rotation.y = P.yaw;
      M.sy = Math.sin(P.yaw); M.cy = Math.cos(P.yaw);
      // --- anim key / cross-fade
      if (P.anim !== M.keyA || (P.anim === 'dunk' && P.dunkId !== M.keyD)) {
        M.keyA = P.anim; M.keyD = P.dunkId;
        M.snap.set(M.out);
        M.blendT = 0;
        M.blendDur = BLEND[P.anim] ?? 0.1;
      }
      // --- pose
      M.cur.set(NEUTRAL);
      resetArmReq(M);
      animate(M, P, dt, now);
      M.blendT += dt;
      const k = M.blendT >= M.blendDur ? 1 : sstep(M.blendT / M.blendDur);
      const o = M.out, a = M.snap, c = M.cur;
      for (let i = 0; i < NCH; i++) o[i] = a[i] + (c[i] - a[i]) * k;
      // --- IK weights
      for (let i = 0; i < 2; i++) {
        const r = M.arm[i];
        r.w += (r.want - r.w) * (1 - Math.exp(-dt * r.rate));
        if (Math.abs(r.want - r.w) < 0.002) r.w = r.want;
      }
      // reach assist (airborne only): lift/shift the body so hands can still reach a target that is too far.
      // Desired shift = the minimal shift that brings every active hand target within reach (measured last frame).
      const air = sstep((P.y - 0.04) / 0.25);
      let ax = 0, ay = 0, az = 0;
      if (M.reachActive && air > 0) { ax = M.reachX * air; ay = Math.max(0, M.reachY) * air; az = M.reachZ * air; }
      const lim = 0.4, mg = Math.hypot(ax, ay, az);
      if (mg > lim) { ax *= lim / mg; ay *= lim / mg; az *= lim / mg; }
      const ks = 1 - Math.exp(-dt * 24);
      M.assist.x += (ax - M.assist.x) * ks; M.assist.y += (ay - M.assist.y) * ks; M.assist.z += (az - M.assist.z) * ks;
      applyBody(M, o, M.assist.x, M.assist.y, M.assist.z);
      applyArms(M, o);
      // secondary motion: ponytail / braids trail behind the head (under-damped spring on the local head velocity)
      if (R.swing) {
        const sw = M.sw, lf = (P.vx || 0) * M.sy + (P.vz || 0) * M.cy, ll = (P.vx || 0) * M.cy - (P.vz || 0) * M.sy;
        const kv = 1 - Math.exp(-dt * 12);
        sw.vf += (lf - sw.vf) * kv; sw.vl += (ll - sw.vl) * kv; sw.vy += ((P.vy || 0) - sw.vy) * kv;
        const tx = Math.max(-0.35, Math.min(1.1, 0.06 * sw.vf + 0.035 * sw.vy + 0.5 * (o[CH.tp] + o[CH.spx] + o[CH.hdx]) + 0.15));
        const tz = Math.max(-0.7, Math.min(0.7, -0.05 * sw.vl + 0.3 * (o[CH.tr] + o[CH.spz] + o[CH.hdz])));
        const sub = Math.max(1, Math.ceil(dt / (1 / 120)));
        for (let i = 0; i < sub; i++) {
          const h = dt / sub;
          sw.ax += ((tx - sw.x) * 220 - sw.ax * 13) * h; sw.x += sw.ax * h;
          sw.az += ((tz - sw.z) * 220 - sw.az * 13) * h; sw.z += sw.az * h;
        }
        R.swing.rotation.set(sw.x - o[CH.hdx] * 0.3, 0, sw.z);
      }
      // blink: every 2.2-5.5 s, ~0.13 s long; also a longer squint-free pause while the mouth is wide open (shouting)
      M.blinkIn -= dt;
      if (M.blinkIn <= 0) { M.blinkT = 0.13; M.blinkIn = 2.2 + ((M.time * 7.31 + P.x * 3.17) % 1) * 3.3; }
      if (M.blinkT > 0) {
        M.blinkT -= dt;
        const u = 1 - Math.max(0, M.blinkT) / 0.13;                     // 0..1
        const k = u < 0.4 ? u / 0.4 : 1 - (u - 0.4) / 0.6;
        R.lids.visible = k > 0.04; R.lids.scale.y = 0.05 + 0.95 * k;
      } else R.lids.visible = false;
      R.root.updateMatrixWorld(true);
      fx.update(P, dt, now);
      // blob
      const bl = R.blob, h = Math.max(0, P.y);
      const sc = H * (0.62 + 0.15 * Math.min(1, h / 2));
      bl.position.set(0, 0.012 - P.y, 0); bl.scale.set(sc, 1, sc * 0.9);
      R.blobMat.opacity = 0.6 * (1 - Math.min(1, h / 3.4) * 0.65);
      // materials: hit flash + fire glow
      const fl = Math.max(P.hit || 0, 0);
      const fire = fx.fireGlow;
      R.bodyMat.emissive.setRGB(0.022 + fl * 0.1 + fire * 0.22, 0.022 + fl * 0.1 + fire * 0.07, 0.022 + fl * 0.1);
      R.jerseyMat.emissive.copy(R.bodyMat.emissive);
    },
    setVisible(b) { rig.root.visible = !!b; },
    // World position just above the top of the head (hair included); follows the real head for every pose (lying, hanging, spinning).
    headPos(out) {
      const h = rig.head;
      h.updateWorldMatrix(true, false);
      out.set(0, rig.headCy, 0).applyMatrix4(h.matrixWorld);          // head centre
      out.y += H * (0.092 + rig.hairTop);                              // world-up, so a lying player's tag sits above the head, not beside it
      return out;
    },
    handPos(side, out) {
      const w = rig.wr[side ? 1 : 0];
      w.updateWorldMatrix(true, false);
      return out.set(0, -0.055, 0.0).applyMatrix4(w.matrixWorld);
    },
    dispose() {
      for (const g of rig.geos) g.dispose();
      rig.bodyMat.dispose(); rig.jerseyMat.dispose(); rig.mouthMat.dispose(); rig.jerseyTex.dispose();
      rig.blobMat.dispose(); rig.blobGeo.dispose(); fx.dispose();
      if (rig.root.parent) rig.root.parent.remove(rig.root);
    },
  };
  return model;
}
