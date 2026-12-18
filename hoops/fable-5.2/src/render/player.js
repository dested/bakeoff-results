// RIM RIOT — player rig + procedural animation.
// createPlayerRig(def, team) -> { group, update(view, dt), ballPos, headPos, chestPos, setFire, snap, height, ... }
// Model space: figure faces +Z, Y up, LEFT is +X. World: forward = (cos θ, 0, sin θ) => group.rotation.y = π/2 − θ.
// Everything is a pure function of the view plus a little blend state (cross-fade snapshot, gait/dribble phase,
// landing squash). Cyclic phases only ever advance by dt and are reset by snap().
import * as THREE from 'three';
import { buildBody } from './player-body.js';
import { COURT } from '../sim/constants.js';
import { ANIMS, resetPose, makePose, ss, lerp } from './player-anim.js';

const PI = Math.PI;
const BR = COURT.ballR;

const _e = new THREE.Euler(), _m = new THREE.Matrix4();
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), vD = new THREE.Vector3(), vE = new THREE.Vector3();
const vX = new THREE.Vector3(), vY = new THREE.Vector3(), vZ = new THREE.Vector3();
const vDir = new THREE.Vector3(), vP = new THREE.Vector3(), vU = new THREE.Vector3(), vL = new THREE.Vector3();
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion();
const qU = new THREE.Quaternion(), qL = new THREE.Quaternion();
const qH = new THREE.Quaternion(), qSp = new THREE.Quaternion(), qCh = new THREE.Quaternion(), qHd = new THREE.Quaternion();
const qSpR = new THREE.Quaternion(), qChR = new THREE.Quaternion(), qChRi = new THREE.Quaternion(), qHi = new THREE.Quaternion();
const qBody = new THREE.Quaternion(), qSw = new THREE.Quaternion();
const mInv = new THREE.Matrix4();
const hp = new THREE.Vector3(), chP = new THREE.Vector3(), bl = new THREE.Vector3();
const sh = [new THREE.Vector3(), new THREE.Vector3()];
const tg = new THREE.Vector3(), Ng = new THREE.Vector3(), Fg = new THREE.Vector3(), fHint = new THREE.Vector3();
const sum = new THREE.Vector3();
const FIRE = new THREE.Color(1.0, 0.3, 0.04);

function frame(axis, p, zs, q) {
  vY.copy(axis).negate();
  vZ.copy(p).addScaledVector(axis, -p.dot(axis));
  if (vZ.lengthSq() < 1e-8) vZ.set(0, 0, 1).addScaledVector(axis, -axis.z);
  vZ.normalize().multiplyScalar(zs);
  vX.crossVectors(vY, vZ);
  _m.makeBasis(vX, vY, vZ); q.setFromRotationMatrix(_m);
}
// two-bone IK in the parent's space. T = target relative to the root joint. zs: -1 arms (pole = elbow side), +1 legs (pole = knee side)
function ik2(T, a, b, pole, zs, outU, outL) {
  let d = T.length();
  if (d > 1e-6) vDir.copy(T).multiplyScalar(1 / d); else vDir.set(0, -1, 0);
  const dmax = (a + b) * 0.9995, dmin = Math.max(Math.abs(a - b), 0.2 * (a + b));
  d = d > dmax ? dmax : d < dmin ? dmin : d;
  vP.copy(pole).addScaledVector(vDir, -pole.dot(vDir));
  if (vP.lengthSq() < 1e-6) { vP.set(0.3, 0.2, 1).addScaledVector(vDir, -(0.3 * vDir.x + 0.2 * vDir.y + vDir.z)); }
  vP.normalize();
  const cosA = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
  const sinA = Math.sqrt(1 - cosA * cosA);
  vU.copy(vDir).multiplyScalar(cosA).addScaledVector(vP, sinA);
  vL.copy(vDir).multiplyScalar(d).addScaledVector(vU, -a).normalize();
  frame(vU, vP, zs, outU); frame(vL, vP, zs, outL);
}

const V0 = { x: 0, y: 0, z: 0, facing: 0, vx: 0, vz: 0, anim: 'move', t: 0, dur: 0, variant: 0, hasBall: false, hand: 1, turbo: false,
  relT: -1, slamT: 0, hangT: 0, target: null, fire: false, defending: false, speed01: 0 };

export function createPlayerRig(def, team) {
  const V = Object.assign({}, V0);
  const body = buildBody(def, team);
  const { bones, D, mats, face } = body;
  const H = D.H;
  const group = new THREE.Group(); group.name = 'rig:' + (def.id || 'player');
  const pivot = new THREE.Group(); group.add(pivot); pivot.add(bones.hips);
  const Cc = new THREE.Vector3(0, 0.56 * H, 0);
  const AL = D.upper + D.fore, LL = D.thigh + D.shin, stanceW = D.hipW * 1.15;
  const order = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR',
    'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'].map((n) => bones[n]);
  const NB = order.length;
  const armB = [[bones.armL, bones.foreL, bones.handL], [bones.armR, bones.foreR, bones.handR]];
  const legB = [[bones.thighL, bones.shinL, bones.footL], [bones.thighR, bones.shinR, bones.footR]];
  const P = makePose();
  const from = { q: order.map(() => new THREE.Quaternion()), hp: new THREE.Vector3(), pp: new THREE.Vector3(), pq: new THREE.Quaternion(), bl: new THREE.Vector3(), brow: 0, mouth: 0 };
  const last = { q: order.map(() => new THREE.Quaternion()), hp: new THREE.Vector3(), pp: new THREE.Vector3(), pq: new THREE.Quaternion(), bl: new THREE.Vector3(), brow: 0, mouth: 0 };
  // S: small blend / phase state. cycle phases advance only by dt.
  const S = {
    D, H, AL, LL, key: -1, fresh: true, blendT: 1, blendDur: 0.1,
    run: 0, drib: 0, time: 0, guardW: 0, dribW: 0, moveW: 0,
    prevY: 0, peak: 0, land: 0, landT: 9, fire: 0,
    lx: 0, ly: 0, lz: 0, // view.target in the group's local frame (metres), filled per frame
    hasTarget: false,
  };
  const rig = {
    group, height: H, def, team,
    ballPos: new THREE.Vector3(), headPos: new THREE.Vector3(), chestPos: new THREE.Vector3(),
    handL: new THREE.Vector3(), handR: new THREE.Vector3(), // palm centres (world)
    bones, dims: D, draws: D.draws, state: S,
    // reach numbers (metres) for the sim: see docs in the final report
    reach: {
      standing: D.hipY - 0.012 * H + D.spineUp + D.chestUp + D.shoulderUp + AL + D.grip, // palm centre, arm straight up
      fingertip: D.hipY - 0.012 * H + D.spineUp + D.chestUp + D.shoulderUp + AL + D.finger,
      shoulderY: D.hipY - 0.012 * H + D.spineUp + D.chestUp + D.shoulderUp, arm: AL + D.grip,
    },
    update, setFire, snap,
  };

  function setFire(level) {
    S.fire = level < 0 ? 0 : level > 1 ? 1 : (+level || 0);
    applyFire(1);
  }
  function applyFire(flick) {
    const f = S.fire * flick;
    mats.skin.emissive.copy(FIRE).multiplyScalar(0.55 * f);
    mats.solid.emissive.copy(FIRE).multiplyScalar(0.42 * f);
    mats.jersey.emissive.copy(FIRE).multiplyScalar(0.5 * f);
  }
  function snap() {
    S.fresh = true; S.blendT = 1; S.key = -1;
    S.run = 0; S.drib = 0; S.time = 0; S.land = 0; S.landT = 9; S.peak = 0;
  }

  // world point -> rig space (the space the hips live in, feet origin on the floor under the body)
  function toRig(x, y, z, out) { return out.set(x, y, z).applyMatrix4(mInv).add(Cc); }

  // wrist target (rig space) so that the palm centre touches `contact` with palm normal N. Leaves N in Ng and finger dir in Fg.
  function wristFor(contact, N, i, hint, out) {
    if (hint) Fg.copy(hint); else Fg.copy(contact).sub(sh[i]).normalize();
    vE.set(0, 0, 0.35).applyQuaternion(qChR); Fg.add(vE);
    Fg.addScaledVector(N, -Fg.dot(N));
    if (Fg.lengthSq() < 1e-4) { Fg.set(0, 0, 1).applyQuaternion(qChR); Fg.addScaledVector(N, -Fg.dot(N)); }
    Fg.normalize();
    return out.copy(contact).addScaledVector(N, -D.palmT).addScaledVector(Fg, -D.grip);
  }
  // full arm target in rig space -> tg ; returns the hand-orientation weight (Ng/Fg valid when > 0)
  function armTarget(i, hint) {
    const a = P.A[i], sx = i === 0 ? 1 : -1;
    tg.set(sx * a.x * AL, a.y * AL, a.z * AL).applyQuaternion(qChR).add(sh[i]);
    let gw = 0;
    if (a.gb > 0) {
      vA.set(-sx * a.nx, a.ny, a.nz);
      if (a.nC > 0) { vB.set(-sx * a.cnx, a.cny, a.cnz).applyQuaternion(qChR); vA.lerp(vB, a.nC); }
      vA.normalize();
      vB.set(a.gox * H, a.goy * H, a.goz * H).add(bl).addScaledVector(vA, -BR);
      wristFor(vB, vA, i, hint, vC);
      tg.lerp(vC, a.gb); gw = a.gb; Ng.copy(vA);
    }
    if (a.hg > 0) {
      toRig(a.wx, a.wy, a.wz, vB);
      vA.set(a.hnx, a.hny, a.hnz).normalize();
      if (gw > 0) { vD.copy(Fg); }
      wristFor(vB, vA, i, hint, vC);
      tg.lerp(vC, a.hg);
      if (gw > 0) {
        Ng.lerp(vA, a.hg).normalize(); Fg.lerpVectors(vD, Fg, a.hg); Fg.addScaledVector(Ng, -Fg.dot(Ng)).normalize();
        gw = 1 - (1 - gw) * (1 - a.hg);
      } else { Ng.copy(vA); gw = a.hg; }
    }
    return gw;
  }

  function solve(v) {
    // ---- placement
    group.position.set(v.x, v.y, v.z);
    group.rotation.set(0, PI / 2 - v.facing, 0);
    _e.set(P.prx, P.pry, P.prz, 'YXZ'); qBody.setFromEuler(_e);
    _e.set(P.swx, 0, P.swz, 'YXZ'); qSw.setFromEuler(_e);
    vB.set(P.pcx * H, P.pcy * H, P.pcz * H);
    vA.copy(Cc).sub(vB).applyQuaternion(qSw).add(vB);
    pivot.position.set(vA.x + P.pox * H, vA.y + P.poy * H, vA.z + P.poz * H);
    pivot.quaternion.multiplyQuaternions(qSw, qBody);
    pivot.updateWorldMatrix(true, false);
    mInv.copy(pivot.matrixWorld).invert();

    // ---- torso
    hp.set(P.hx * H, D.hipY + P.hy * H, P.hz * H);
    _e.set(P.hrx, P.hry, P.hrz, 'YXZ'); qH.setFromEuler(_e);
    _e.set(P.srx, P.sry, P.srz, 'YXZ'); qSp.setFromEuler(_e);
    _e.set(P.crx, P.cry, P.crz, 'YXZ'); qCh.setFromEuler(_e);
    _e.set(P.nrx, P.nry, P.nrz, 'YXZ'); qHd.setFromEuler(_e);
    qSpR.multiplyQuaternions(qH, qSp); qChR.multiplyQuaternions(qSpR, qCh);
    qChRi.copy(qChR).invert(); qHi.copy(qH).invert();

    const air = P.air >= 0 ? P.air : ss(0.02 * H, 0.16 * H, v.y);
    const planted = (1 - air) * (1 - ss(0, 0.05 * H, v.y));
    if (planted > 0.001) { // drop the pelvis so planted feet can reach the floor
      let drop = 0; const Lm = LL * 0.985;
      for (let i = 0; i < 2; i++) {
        const g = P.G[i], sx = i === 0 ? 1 : -1;
        vA.set(sx * D.hipW, -D.hipDrop, 0).applyQuaternion(qH).add(hp);
        const dx = sx * (stanceW + g.fo * H) + g.fx * H - vA.x, dz = g.fz * H - vA.z;
        const ty = D.ankleH + g.fy * H - v.y, h2 = dx * dx + dz * dz;
        const over = (vA.y - ty) - (h2 < Lm * Lm ? Math.sqrt(Lm * Lm - h2) : 0);
        if (over > drop) drop = over;
      }
      hp.y -= drop * planted;
    }
    chP.set(0, D.spineUp, 0).applyQuaternion(qH).add(hp);
    vA.set(0, D.chestUp, 0).applyQuaternion(qSpR); chP.add(vA);
    for (let i = 0; i < 2; i++) sh[i].set((i === 0 ? 1 : -1) * D.shoulderW, D.shoulderUp, 0).applyQuaternion(qChR).add(chP);

    // ---- ball (rig space)
    const ballRig = () => {
      bl.set(P.cbx * H, P.cby * H, P.cbz * H).applyQuaternion(qChR).add(chP);
      vA.set(P.bx * H, P.by * H, P.bz * H); bl.lerpVectors(vA, bl, P.bC);
      if (P.bW > 0) { toRig(P.bwx, P.bwy, P.bwz, vA); bl.lerp(vA, P.bW); }
    };
    ballRig();

    // ---- reach fix: slide the body so world-anchored hands can reach (dunk contact / rim hang)
    if (P.fix > 0) {
      for (let it = 0; it < 3; it++) {
        sum.set(0, 0, 0); let n = 0;
        for (let i = 0; i < 2; i++) {
          const a = P.A[i];
          if (!((a.gb > 0 && P.bW > 0) || a.hg > 0)) continue;
          armTarget(i, null);
          vA.copy(tg).sub(sh[i]); const len = vA.length();
          const want = Math.min(Math.max(len, P.fixMin * AL), P.fixMax * AL);
          if (Math.abs(want - len) > 1e-5) { sum.addScaledVector(vA, 1 - want / len); n++; }
        }
        if (!n) break;
        sum.multiplyScalar(P.fix / n);
        hp.add(sum); chP.add(sum); sh[0].add(sum); sh[1].add(sum);
        ballRig();
      }
    }

    // ---- arms
    for (let i = 0; i < 2; i++) {
      const a = P.A[i], sx = i === 0 ? 1 : -1, B3 = armB[i];
      let gw = armTarget(i, null);
      for (let pass = 0; pass < 2; pass++) {
        vA.copy(tg).sub(sh[i]).applyQuaternion(qChRi);
        const k = ss(-0.25, 0.55, vA.y / AL);
        vB.set(sx * lerp(0.45, 0.85, k), lerp(-0.55, -0.25, k), lerp(-0.7, 0.5, k));
        if (a.pa < 1) { vC.set(sx * a.px, a.py, a.pz); vB.lerpVectors(vC, vB, a.pa); }
        ik2(vA, D.upper, D.fore, vB, -1, qU, qL);
        if (pass === 1 || gw <= 0) break;
        fHint.set(0, -1, 0).applyQuaternion(qL).applyQuaternion(qChR);
        gw = armTarget(i, fHint);
      }
      B3[0].quaternion.copy(qU);
      B3[1].quaternion.copy(qU).invert().multiply(qL);
      _e.set(a.hd, a.ht, -sx * a.hf, 'YZX'); qA.setFromEuler(_e);
      if (gw > 0) {
        vX.copy(Ng).multiplyScalar(-sx); vY.copy(Fg).negate(); vZ.crossVectors(vX, vY);
        _m.makeBasis(vX, vY, vZ); qB.setFromRotationMatrix(_m);
        qC.multiplyQuaternions(qChR, qL).invert().multiply(qB);
        qA.slerp(qC, gw);
      }
      B3[2].quaternion.copy(qA);
    }

    // ---- legs
    const tip = ss(0, 0.1 * H, v.y) * 0.8;
    for (let i = 0; i < 2; i++) {
      const g = P.G[i], sx = i === 0 ? 1 : -1, B3 = legB[i];
      vA.set(sx * D.hipW, -D.hipDrop, 0).applyQuaternion(qH).add(hp); // hip joint
      vB.set(sx * (stanceW + g.fo * H) + g.fx * H, D.ankleH + g.fy * H - v.y, g.fz * H);
      vC.set(sx * g.gx * LL, g.gy * LL, g.gz * LL).applyQuaternion(qH).add(vA);
      vB.lerp(vC, air).sub(vA).applyQuaternion(qHi);
      vC.set(sx * g.kx, 0.25, 1);
      ik2(vB, D.thigh, D.shin, vC, 1, qU, qL);
      B3[0].quaternion.copy(qU);
      B3[1].quaternion.copy(qU).invert().multiply(qL);
      _e.set(g.fp + tip, P.hry + sx * g.fyaw, 0, 'YXZ'); qA.setFromEuler(_e);
      qB.multiplyQuaternions(qH, qL).invert().multiply(qA); // ground: level foot in rig space
      _e.set(g.gp, 0, 0, 'YXZ'); qC.setFromEuler(_e);          // air: relative to the shin
      B3[2].quaternion.copy(qB).slerp(qC, air);
    }

    bones.hips.quaternion.copy(qH); bones.spine.quaternion.copy(qSp); bones.chest.quaternion.copy(qCh); bones.head.quaternion.copy(qHd);
  }

  function update(view, dt) {
    dt = dt > 0 ? (dt > 0.1 ? 0.1 : dt) : 0;
    // sanitised copy of the view (never trust undefined / NaN fields)
    const v = V, w = view || V0;
    v.x = +w.x || 0; v.y = Math.max(0, +w.y || 0); v.z = +w.z || 0; v.facing = +w.facing || 0; v.vx = +w.vx || 0; v.vz = +w.vz || 0;
    v.anim = w.anim; v.t = Math.max(0, +w.t || 0); v.dur = +w.dur || 0; v.variant = w.variant | 0; v.hasBall = !!w.hasBall;
    v.hand = w.hand < 0 ? -1 : 1; v.turbo = !!w.turbo; v.relT = w.relT >= 0 ? +w.relT : -1; v.slamT = +w.slamT || 0; v.hangT = +w.hangT || 0;
    const wt = w.target; v.target = wt && isFinite(wt.x + wt.y + wt.z) ? wt : null;
    v.fire = !!w.fire; v.defending = !!w.defending; v.speed01 = +w.speed01 || 0;
    const id = ANIMS[v.anim] ? v.anim : 'move';
    const A = ANIMS[id];
    const variant = (v.variant | 0) & 15;
    const key = A.idx * 64 + variant * 2 + (A.ballKey && v.hasBall ? 1 : 0);
    const fresh = S.fresh;
    if (key !== S.key) {
      if (!fresh) {
        for (let i = 0; i < NB; i++) from.q[i].copy(last.q[i]);
        from.hp.copy(last.hp); from.pp.copy(last.pp); from.pq.copy(last.pq); from.bl.copy(last.bl);
        S.blendT = 0; S.blendDur = A.fade || 0.1;
      }
      S.key = key;
    }
    // ---- phases & smoothed weights (dt only)
    const sp = Math.hypot(v.vx || 0, v.vz || 0);
    const wantG = v.defending && id === 'move' ? 1 : 0, wantD = v.hasBall && id === 'move' ? 1 : 0;
    if (fresh) { S.guardW = wantG; S.dribW = wantD; S.prevY = v.y || 0; }
    else {
      if (wantD && S.dribW < 0.02) S.drib = 0; // a new dribble starts with the ball in the hand
      S.guardW += (wantG - S.guardW) * Math.min(1, dt * 9);
      S.dribW += (wantD - S.dribW) * Math.min(1, dt * 12);
    }
    S.time += dt;
    S.run += dt * (1.25 + 0.2 * sp + 0.5 * S.guardW) * (sp > 0.12 ? 1 : 0);
    S.drib += dt * (1.55 + 0.22 * sp);
    S.blendT += dt;
    // landing squash
    const y = v.y || 0;
    if (y > 0.03) { if (y > S.peak) S.peak = y; }
    else if (S.prevY > 0.03 && id !== 'fall') { S.land = Math.min(1, Math.max(0.3, S.peak / 0.5)); S.landT = 0; S.peak = 0; }
    else S.peak = 0;
    S.prevY = y; S.landT += dt;
    // target in the group's local frame
    const tgt = v.target;
    if (tgt) {
      const cf = Math.cos(v.facing), sf = Math.sin(v.facing), dx = tgt.x - v.x, dz = tgt.z - v.z;
      S.lz = dx * cf + dz * sf; S.lx = dx * sf - dz * cf; S.ly = tgt.y - y; S.hasTarget = true;
    } else { S.lx = 0; S.ly = 0; S.lz = 1; S.hasTarget = false; }

    resetPose(P);
    A.fn(S, P, v, sp);
    if (S.land > 0 && id !== 'fall') {
      const tau = S.landT / 0.075, q = S.land * tau * Math.exp(1 - tau);
      if (q > 0.002) { P.hy -= 0.085 * q; P.srx += 0.2 * q; P.hrx += 0.06 * q; P.nrx -= 0.12 * q; }
      else if (tau > 8) S.land = 0;
    }
    solve(v);

    // ---- cross-fade from the pose at the moment the state changed
    let brow = P.brow, mouth = P.mouth;
    if (S.blendT < S.blendDur && !fresh) {
      let a = S.blendT / S.blendDur; a = a * a * (3 - 2 * a);
      for (let i = 0; i < NB; i++) { const q = order[i].quaternion; qA.copy(from.q[i]).slerp(q, a); q.copy(qA); }
      hp.lerpVectors(from.hp, hp, a);
      pivot.position.lerpVectors(from.pp, pivot.position, a);
      qA.copy(from.pq).slerp(pivot.quaternion, a); pivot.quaternion.copy(qA);
      bl.lerpVectors(from.bl, bl, a);
    }
    bones.hips.position.set(hp.x - Cc.x, hp.y - Cc.y, hp.z - Cc.z);
    for (let i = 0; i < NB; i++) last.q[i].copy(order[i].quaternion);
    last.hp.copy(hp); last.pp.copy(pivot.position); last.pq.copy(pivot.quaternion); last.bl.copy(bl);
    // face (smoothed a touch so expressions do not pop)
    const fk = fresh ? 1 : Math.min(1, dt * 14);
    last.brow += (brow - last.brow) * fk; last.mouth += (mouth - last.mouth) * fk;
    if (face.browL) {
      const b = last.brow;
      face.browL.rotation.z = -0.12 - 0.3 * b; face.browR.rotation.z = 0.12 + 0.3 * b;
      const by = D.headC.y + (0.4 + (b > 0 ? -0.07 * b : -0.08 * b)) * D.Rh;
      face.browL.position.y = by; face.browR.position.y = by;
    }
    face.mouth.scale.set(1 - 0.25 * last.mouth, 1 + 3.2 * last.mouth, 1);
    if (S.fire > 0) applyFire(0.86 + 0.14 * Math.sin(S.time * 23) * Math.sin(S.time * 7.3));

    // ---- outputs
    group.updateMatrixWorld(true);
    if (bones.tail) { // hair hangs with gravity (in the head's frame) and streams back at speed; pure function of the pose
      const m = bones.head.matrixWorld.elements, tl = bones.tail;
      const gx = -m[1], gy = -m[5], gz = -m[9];
      let ax = Math.atan2(-gz, Math.max(0.05, -gy) + 0.25) * 0.8 + 0.07 * sp * (0.6 + 0.4 * Math.sin(S.run * 12.566 + 1));
      let az = Math.atan2(gx, Math.max(0.05, -gy) + 0.25) * 0.6;
      if (gy > 0) { ax += (gz > 0 ? -1 : 1) * gy * 1.2; } // upside down: hair flops toward the crown
      tl.rotation.set(ax < -0.22 ? -0.22 : ax > 1.6 ? 1.6 : ax, 0, az < -0.5 ? -0.5 : az > 0.5 ? 0.5 : az);
      tl.updateMatrixWorld(true);
    }
    rig.ballPos.copy(bl).sub(Cc).applyMatrix4(pivot.matrixWorld);
    rig.headPos.set(0, D.headTop, 0).applyMatrix4(bones.head.matrixWorld);
    rig.chestPos.set(0, 0.06 * H, 0).applyMatrix4(bones.chest.matrixWorld);
    rig.handL.set(-D.palmT, -D.grip, 0).applyMatrix4(bones.handL.matrixWorld);
    rig.handR.set(D.palmT, -D.grip, 0).applyMatrix4(bones.handR.matrixWorld);
    S.fresh = false;
  }

  // initial pose so the rig is valid before the first update
  update({ x: 0, y: 0, z: 0, facing: 0, vx: 0, vz: 0, anim: 'move', t: 0, dur: 0, variant: 0, hasBall: false, hand: 1,
    turbo: false, relT: -1, slamT: 0, hangT: 0, target: null, fire: false, defending: false, speed01: 0 }, 0);
  S.fresh = true; S.key = -1;
  return rig;
}
