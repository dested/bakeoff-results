// Procedural 90s-arcade basketball player: model built from code + procedural animation.
// One skinned mesh (one draw call + shadow) per player; poses are computed every frame
// from the PlayerRenderState and blended between consecutive acts.
import * as THREE from 'three';
import type { PlayerDef, TeamDef, PlayerRenderState, ActName, DunkType } from '../sim/types';
import { BALL_R } from '../sim/constants';
import { buildRig, B, type BuiltRig, type Dims } from './player/build';
import { AnimCtx, poseFor } from './player/anims';
import { P, A, Lg, armI, legI, newPose, type Pose, wrapPi, smooth } from './player/pose';

// ---- module-level scratch (allocation-free update) ----
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
const _S = new THREE.Vector3(), _T = new THREE.Vector3(), _pole = new THREE.Vector3();
const _u = new THREE.Vector3(), _f = new THREE.Vector3(), _dir = new THREE.Vector3(), _pp = new THREE.Vector3();
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _qRoot = new THREE.Quaternion(), _qBody = new THREE.Quaternion(), _qPel = new THREE.Quaternion();
const _qChest = new THREE.Quaternion(), _qClav = new THREE.Quaternion(), _qLower = new THREE.Quaternion();
const _qHand = new THREE.Quaternion(), _qOv = new THREE.Quaternion(), _qUpper = new THREE.Quaternion();
const _m1 = new THREE.Matrix4(), _mInv = new THREE.Matrix4();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _wrist = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);
const HEAD_SCALE = 1.08;

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const expK = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/**
 * Analytic two-bone IK in world space. Sets upper.quaternion (local, given parent world quat)
 * and lower.rotation.x (hinge). Writes the lower bone's world quaternion into outLowerQ and the
 * end-effector world position into outEnd.
 * Arms: elbow hinge bends the forearm toward local +z; legs: knee bends the shin toward local -z.
 */
function solveTwoBone(S: THREE.Vector3, T: THREE.Vector3, poleDir: THREE.Vector3, a: number, b: number,
  parentQ: THREE.Quaternion, upper: THREE.Object3D, lower: THREE.Object3D, isArm: boolean,
  outLowerQ: THREE.Quaternion, outEnd: THREE.Vector3) {
  _dir.subVectors(T, S);
  let d = _dir.length();
  if (d < 1e-6) { _dir.set(0, -1, 0); d = 1e-6; } else _dir.divideScalar(d);
  const dMin = Math.abs(a - b) * 1.02 + 1e-4, dMax = (a + b) * 0.9995;
  d = Math.min(dMax, Math.max(dMin, d));
  const cosA = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  _pp.copy(poleDir).addScaledVector(_dir, -poleDir.dot(_dir));
  if (_pp.lengthSq() < 1e-10) {
    _pp.set(0, 0, isArm ? -1 : 1).addScaledVector(_dir, -_dir.z * (isArm ? -1 : 1));
    if (_pp.lengthSq() < 1e-10) _pp.set(1, 0, 0);
  }
  _pp.normalize();
  _u.copy(_dir).multiplyScalar(cosA).addScaledVector(_pp, sinA); // upper bone direction
  // elbow / knee position and lower direction
  _v1.copy(S).addScaledVector(_u, a);                 // joint
  outEnd.copy(S).addScaledVector(_dir, d);
  _f.subVectors(outEnd, _v1).normalize();
  const bend = Math.acos(Math.min(1, Math.max(-1, _u.dot(_f))));
  // bend direction (perpendicular to u, away from the pole)
  _Z.copy(_pp).addScaledVector(_u, -_pp.dot(_u)).multiplyScalar(-1);
  if (_Z.lengthSq() < 1e-10) _Z.set(0, 0, 1);
  _Z.normalize();
  if (!isArm) _Z.negate();
  _Y.copy(_u).negate();
  _X.crossVectors(_Y, _Z).normalize();
  _Z.crossVectors(_X, _Y);
  _m1.makeBasis(_X, _Y, _Z);
  _qUpper.setFromRotationMatrix(_m1);
  _q1.copy(parentQ).invert().multiply(_qUpper);
  upper.quaternion.copy(_q1);
  lower.rotation.set(isArm ? -bend : bend, 0, 0);
  outLowerQ.copy(_qUpper).multiply(lower.quaternion);
}

/** Orthonormal basis quaternion for a hand: fingers along F (-Y local), palm normal along N. */
function handBasis(F: THREE.Vector3, N: THREE.Vector3, left: boolean, out: THREE.Quaternion) {
  _Y.copy(F).normalize().negate();
  _X.copy(N).multiplyScalar(left ? -1 : 1);
  _X.addScaledVector(_Y, -_X.dot(_Y));
  if (_X.lengthSq() < 1e-8) { _X.set(1, 0, 0).addScaledVector(_Y, -_Y.x); }
  _X.normalize();
  _Z.crossVectors(_X, _Y);
  _m1.makeBasis(_X, _Y, _Z);
  return out.setFromRotationMatrix(_m1);
}

export class PlayerModel {
  readonly root: THREE.Object3D;
  readonly def: PlayerDef;
  readonly team: TeamDef;
  readonly height: number;

  private rig: BuiltRig;
  private dims: Dims;
  private bones: THREE.Bone[];
  private scaler = new THREE.Group();
  private pivot = new THREE.Object3D();
  private body = new THREE.Object3D();
  private ctx = new AnimCtx();

  private poseCur: Pose = newPose();
  private poseFrom: Pose = newPose();
  private poseOut: Pose = newPose();
  private blendT = 1;
  private blendDur = 0.1;
  private lastAct: ActName | null = null;
  private lastActT = 0;
  private lastDunk: DunkType | null = null;
  private lastHasBall = false;
  private lastY = 0;
  private wasAir = false;
  private vyAtLand = 0;
  private lookYaw = 0;
  private fireAmt = 0;

  private ball = new THREE.Vector3();
  private headTop = new THREE.Vector3();
  private palm = [new THREE.Vector3(), new THREE.Vector3()];
  private palmN = [new THREE.Vector3(), new THREE.Vector3()];
  private handQ = [new THREE.Quaternion(), new THREE.Quaternion()];
  private bounce = false;
  private prevDrib = 0;
  private hairA = new THREE.Vector2();
  private hairV = new THREE.Vector2();
  private prevHead = new THREE.Vector3();
  private prevHeadV = new THREE.Vector3();
  private hairInit = false;

  constructor(def: PlayerDef, team: TeamDef) {
    this.def = def; this.team = team;
    this.height = Math.max(1.5, Math.min(2.4, def.look.height));
    this.rig = buildRig(def, team);
    this.dims = this.rig.dims;
    this.bones = this.rig.bones;
    this.root = new THREE.Object3D();
    this.root.name = 'player:' + def.id;
    this.scaler.scale.setScalar(this.height);
    this.root.add(this.scaler);
    this.scaler.add(this.pivot);
    this.pivot.position.set(0, this.dims.comY, 0);
    this.pivot.rotation.order = 'YXZ';
    this.pivot.add(this.body);
    this.body.position.set(0, -this.dims.comY, 0);
    this.body.add(this.bones[B.PELVIS]);
    this.scaler.add(this.rig.mesh);
    for (const b of this.bones) b.rotation.order = 'YXZ';
    this.root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(this.bones);
    this.rig.mesh.bind(skeleton);
    // arcade proportions: enlarge the head after binding (keeps the crown at ~standing height)
    const hb = this.bones[B.HEAD];
    hb.scale.setScalar(HEAD_SCALE);
    hb.position.y -= 0.127 * (HEAD_SCALE - 1);
    const c = this.ctx;
    c.H = this.height; c.D = this.dims; c.ballR = BALL_R / this.height;
    c.celebrate = hash(def.id) % 3;
    c.dribPhase = (hash(def.id + 'd') % 1000) / 1000;
    c.runPhase = (hash(def.id + 'r') % 1000) / 1000;
    c.time = (hash(def.id + 't') % 1000) / 100;
  }

  // ------------------------------------------------------------------ update
  update(s: PlayerRenderState, dt: number): void {
    dt = dt > 0 ? Math.min(dt, 0.1) : 0;
    const c = this.ctx;
    const H = this.height;
    c.time += dt;
    c.facing = s.facing;
    c.rootX = s.x; c.rootY = s.y; c.rootZ = s.z;
    c.hoopX = s.hoopX;

    // ---- locomotion signals ----
    const spdRaw = Math.hypot(s.vx, s.vz);
    c.speed += (spdRaw - c.speed) * expK(14, dt);
    const fx = Math.cos(s.facing), fz = Math.sin(s.facing);
    if (spdRaw > 0.25) {
      const vf = s.vx * fx + s.vz * fz;          // forward component
      const vl = s.vx * fz - s.vz * fx;          // left component (local +x)
      const ang = Math.atan2(vl, vf);
      c.moveAng += wrapPi(ang - c.moveAng) * expK(16, dt);
      c.moveAng = wrapPi(c.moveAng);
    }
    const loco = s.act === 'none';
    const moveTarget = loco ? smooth((spdRaw - 0.25) / 1.6) : 0;
    c.wMove += (moveTarget - c.wMove) * expK(12, dt);
    c.wDef += ((s.defending && !s.hasBall ? 1 : 0) - c.wDef) * expK(9, dt);
    c.wDrib += ((s.hasBall && s.dribbling ? 1 : 0) - c.wDrib) * expK(14, dt);
    c.wHold += ((s.hasBall && !s.dribbling ? 1 : 0) - c.wHold) * expK(14, dt);
    c.wTurbo += ((s.turbo && spdRaw > 1 ? 1 : 0) - c.wTurbo) * expK(8, dt);
    // gait frequency (cycles/s) - longer strides for turbo; quicker shuffles in defence
    const legScale = Math.sqrt(2 / H);
    let f = (1.15 + 0.045 * c.speed) * legScale;
    const st = 0.45 * c.wDef + (1 - c.wDef) * (0.26 + 0.24 * (1 - smooth(c.speed / 6)));
    const sweepMax = 0.62 + (0.16 - 0.62) * c.wDef;
    f = Math.max(f, (st * c.speed) / (sweepMax * H));
    c.runFreq = f;
    c.runPhase = (c.runPhase + f * dt * (c.wMove > 0.01 ? 1 : 0.0)) % 1;
    // dribble
    const prevD = c.dribPhase;
    const dribHz = 2.2 + 0.35 * c.wMove + 0.2 * c.wTurbo;
    c.dribPhase = (c.dribPhase + dribHz * dt) % 1;
    if (s.hasBall && s.dribbling && c.wDrib > 0.5 && loco) {
      const hitAt = 0.45;
      if ((prevD < hitAt && c.dribPhase >= hitAt) || (prevD > c.dribPhase && c.dribPhase >= hitAt)) this.bounce = true;
    }
    this.prevDrib = prevD;
    c.dribLead = Math.min(0.35, c.speed * 0.045);

    // ---- air / landing ----
    c.air = Math.min(1, Math.max(0, s.y / 0.08));
    const vy = dt > 0 ? (s.y - this.lastY) / dt : 0;
    const isAir = s.y > 0.06;
    if (this.wasAir && !isAir) { c.landT = 0; c.landAmp = Math.min(0.1, 0.035 + Math.abs(this.vyAtLand) * 0.012); }
    if (isAir) this.vyAtLand = vy;
    this.wasAir = isAir;
    this.lastY = s.y;
    c.landT += dt;

    // ---- catch timing (alley-oop) ----
    if (s.hasBall && !this.lastHasBall) c.catchT = 0;
    else if (c.catchT >= 0) c.catchT += dt;
    if (!s.hasBall) c.catchT = -1;
    this.lastHasBall = s.hasBall;

    // ---- push direction in body space ----
    {
      const dx = s.fallDirX, dz = s.fallDirZ;
      const l = Math.hypot(dx, dz);
      if (l > 1e-4) {
        const ux = dx / l, uz = dz / l;
        c.fallLZ = ux * fx + uz * fz;
        c.fallLX = ux * fz - uz * fx;
      } else { c.fallLX = 0; c.fallLZ = -1; }
    }

    // ---- act transitions ----
    const restarted = s.act === this.lastAct && s.actT + 1e-4 < this.lastActT - 0.02;
    if (s.act !== this.lastAct || restarted || (s.act === 'dunk' && s.dunk !== this.lastDunk)) {
      if (this.lastAct !== null) {
        this.poseFrom.set(this.poseOut);
        this.blendT = 0;
        // dunk -> hang should flow quickly; knockdown/stand-ups a bit slower
        this.blendDur = s.act === 'hang' ? 0.08 : (this.lastAct === 'knockdown' ? 0.14 : 0.1);
      } else this.blendT = 1;
      this.lastAct = s.act;
      this.lastDunk = s.dunk;
    }
    this.lastActT = s.actT;

    // ---- pose ----
    poseFor(this.poseCur, c, s);
    if (this.blendT < this.blendDur) {
      this.blendT += dt;
      const x = Math.min(1, this.blendT / this.blendDur);
      const w = 1 - (1 - x) * (1 - x); // quadratic ease-out: moves immediately, settles softly
      // shortest-path for full-body rotations
      this.poseFrom[P.PIV_RY] = this.poseCur[P.PIV_RY] + wrapPi(this.poseFrom[P.PIV_RY] - this.poseCur[P.PIV_RY]);
      this.poseFrom[P.PIV_RX] = this.poseCur[P.PIV_RX] + wrapPi(this.poseFrom[P.PIV_RX] - this.poseCur[P.PIV_RX]);
      const o = this.poseOut, a = this.poseFrom, b = this.poseCur;
      for (let i = 0; i < P.N; i++) o[i] = a[i] + (b[i] - a[i]) * w;
    } else {
      this.poseOut.set(this.poseCur);
    }
    const p = this.poseOut;
    // landing dip (all acts)
    if (c.landT < 0.4) {
      const lt = c.landT;
      const k = lt < 0.05 ? lt / 0.05 : 1 - smooth((lt - 0.05) / 0.33);
      const dip = c.landAmp * k;
      p[P.PEL_Y] -= dip;
      p[P.SPI_RX] += dip * 1.5;
      p[P.HEAD_RX] -= dip * 0.8;
    }

    // ---- head look ----
    {
      const lx = s.lookX - s.x, lz = s.lookZ - s.z;
      let target = 0;
      if (lx * lx + lz * lz > 0.04) {
        const ang = Math.atan2(lz, lx);
        // our yaw convention: positive local Y rotation turns +z toward +x (the left)
        const bodyYaw = p[P.PIV_RY] + p[P.PEL_RY] + p[P.SPI_RY] + p[P.CHE_RY];
        let rel = wrapPi(-(ang - s.facing)) ;
        rel = wrapPi(rel - bodyYaw);
        const lim = 70 * Math.PI / 180;
        target = Math.max(-lim, Math.min(lim, rel));
      }
      this.lookYaw += (target - this.lookYaw) * expK(10, dt);
    }

    // ---- fire ----
    this.fireAmt += ((s.fire ? 1 : 0) - this.fireAmt) * expK(4, dt);
    this.rig.fire.value = this.fireAmt;
    this.rig.fireTime.value = c.time;

    this.applyPose(p, s, dt);
  }

  // ------------------------------------------------------------------ rig
  private applyPose(p: Pose, s: PlayerRenderState, dt: number) {
    const H = this.height, D = this.dims, b = this.bones;
    const c = this.ctx;
    // root
    this.root.position.set(s.x, s.y, s.z);
    const yaw = Math.atan2(Math.cos(s.facing), Math.sin(s.facing));
    this.root.rotation.set(0, yaw, 0);
    _qRoot.setFromAxisAngle(_UP, yaw);
    // pivot / body
    this.pivot.position.set(p[P.PIV_X], D.comY + p[P.PIV_Y], p[P.PIV_Z]);
    this.pivot.rotation.set(p[P.PIV_RX], p[P.PIV_RY], p[P.PIV_RZ], 'YXZ');
    const pel = b[B.PELVIS];
    pel.position.set(p[P.PEL_X], D.pelvisY + p[P.PEL_Y], p[P.PEL_Z]);
    pel.rotation.set(p[P.PEL_RX], p[P.PEL_RY], p[P.PEL_RZ], 'YXZ');
    b[B.SPINE].rotation.set(p[P.SPI_RX], p[P.SPI_RY], p[P.SPI_RZ], 'YXZ');
    b[B.CHEST].rotation.set(p[P.CHE_RX], p[P.CHE_RY], p[P.CHE_RZ], 'YXZ');
    const look = this.lookYaw * p[P.LOOKW];
    b[B.NECK].rotation.set(p[P.HEAD_RX] * 0.4, (p[P.HEAD_RY] + look) * 0.4, p[P.HEAD_RZ] * 0.4, 'YXZ');
    b[B.HEAD].rotation.set(p[P.HEAD_RX] * 0.6, (p[P.HEAD_RY] + look) * 0.6, p[P.HEAD_RZ] * 0.6, 'YXZ');
    b[B.CLAV_L].rotation.set(0, 0, 0); b[B.CLAV_R].rotation.set(0, 0, 0);
    b[B.HAIR].rotation.set(this.hairA.x, 0, this.hairA.y);
    this.root.updateMatrixWorld(true);

    // ---- rim assist: shift the whole body so world-targeted hands can reach ----
    const assist = p[P.ASSIST];
    if (assist > 0.001) {
      const reach = (D.UA + D.FA + 0.058) * H * 0.985 + 0.035 * H;
      let best = 0;
      _v3.set(0, 0, 0);
      for (let side = 0; side < 2; side++) {
        const i = armI(side);
        const ww = p[i + A.WW];
        if (ww < 0.01) continue;
        _S.setFromMatrixPosition(b[side === 0 ? B.UARM_L : B.UARM_R].matrixWorld);
        _T.set(p[i + A.WX], p[i + A.WY], p[i + A.WZ]);
        _v1.subVectors(_T, _S);
        const d = _v1.length();
        const ex = d - reach;
        if (ex > 0 && ex * ww > best) { best = ex * ww; _v3.copy(_v1).multiplyScalar(ex * ww / d); }
      }
      if (best > 0) {
        _v3.multiplyScalar(assist);
        const maxS = 1.3 * H;
        if (_v3.length() > maxS) _v3.setLength(maxS);
        // world -> scaler local (undo root yaw and scale)
        _q1.copy(_qRoot).invert();
        _v3.applyQuaternion(_q1).divideScalar(H);
        this.pivot.position.add(_v3);
        this.pivot.updateMatrixWorld(true);
      }
    }

    // world quaternions of the chain
    _qBody.copy(_qRoot).multiply(this.pivot.quaternion);
    _qPel.copy(_qBody).multiply(pel.quaternion);
    _qChest.copy(_qPel).multiply(b[B.SPINE].quaternion).multiply(b[B.CHEST].quaternion);
    const chest = b[B.CHEST];
    _mInv.copy(chest.matrixWorld).invert();

    // ---- arms ----
    for (let side = 0; side < 2; side++) {
      const i = armI(side);
      const sgn = side === 0 ? 1 : -1;
      const left = side === 0;
      const clav = b[left ? B.CLAV_L : B.CLAV_R];
      const ua = b[left ? B.UARM_L : B.UARM_R], fa = b[left ? B.FARM_L : B.FARM_R], hd = b[left ? B.HAND_L : B.HAND_R];
      // target (palm) in world
      _T.set(sgn * p[i + A.TX], p[i + A.TY], p[i + A.TZ]).applyMatrix4(chest.matrixWorld);
      const ww = p[i + A.WW];
      if (ww > 0.0001) { _v1.set(p[i + A.WX], p[i + A.WY], p[i + A.WZ]); _T.lerp(_v1, Math.min(1, ww)); }
      // shrug from target elevation (chest space)
      _v2.copy(_T).applyMatrix4(_mInv);
      const ex = _v2.x - sgn * D.shoulderX, ey = _v2.y - D.shoulderY, ez = _v2.z;
      const elev = Math.atan2(ey, Math.hypot(ex, ez));
      const shrug = 0.52 * smooth((elev + 0.15) / 1.55) + p[i + A.SHRUG];
      const prot = 0.22 * Math.max(-0.5, Math.min(1, ez / 0.4)) * (1 - smooth(elev / 1.2));
      clav.rotation.set(0, -sgn * prot, sgn * shrug, 'YXZ');
      clav.updateMatrixWorld(true);
      _qClav.copy(_qChest).multiply(clav.quaternion);
      // pole
      _pole.set(sgn * p[i + A.PX], p[i + A.PY], p[i + A.PZ]).applyQuaternion(_qChest);
      _S.setFromMatrixPosition(ua.matrixWorld);
      const la = D.UA * H, lb = D.FA * H;
      // hand override basis (world)
      const how = p[i + A.HOW];
      if (how > 0.001) {
        _v1.set(sgn * p[i + A.FX], p[i + A.FY], p[i + A.FZ]).applyQuaternion(_qChest);
        _v2.set(sgn * p[i + A.NX], p[i + A.NY], p[i + A.NZ]).applyQuaternion(_qChest);
        handBasis(_v1, _v2, left, _qOv);
      }
      const tw = p[i + A.TWIST], fl = p[i + A.FLEX];
      _e.set(0, left ? -tw : tw, left ? -fl : fl, 'YXZ');
      _q3.setFromEuler(_e);
      // palm offset in hand space
      _v4.set(left ? D.palm[0] : -D.palm[0], D.palm[1], D.palm[2]).multiplyScalar(H);
      // pass 1: aim wrist at the palm target, then correct by the palm offset
      _v2.copy(_T);
      for (let it = 0; it < 2; it++) {
        solveTwoBone(_S, _v2, _pole, la, lb, _qClav, ua, fa, true, _qLower, _wrist);
        _qHand.copy(_qLower).multiply(_q3);
        if (how > 0.001) _qHand.slerp(_qOv, Math.min(1, how));
        if (it === 0) {
          _v1.copy(_v4).applyQuaternion(_qHand);
          _v2.copy(_T).sub(_v1);
        }
      }
      _q1.copy(_qLower).invert().multiply(_qHand);
      hd.quaternion.copy(_q1);
      this.handQ[side].copy(_qHand);
      ua.updateMatrixWorld(true);
      this.palm[side].copy(_v4).applyQuaternion(_qHand).add(_wrist);
      this.palmN[side].set(left ? -1 : 1, 0, 0).applyQuaternion(_qHand);
    }

    // ---- legs ----
    for (let side = 0; side < 2; side++) {
      const i = legI(side);
      const sgn = side === 0 ? 1 : -1;
      const left = side === 0;
      const th = b[left ? B.THIGH_L : B.THIGH_R], sh = b[left ? B.SHIN_L : B.SHIN_R], ft = b[left ? B.FOOT_L : B.FOOT_R];
      _S.setFromMatrixPosition(th.matrixWorld);
      _T.set(sgn * p[i + Lg.TX], p[i + Lg.TY], p[i + Lg.TZ]).applyMatrix4(this.body.matrixWorld);
      _pole.set(sgn * p[i + Lg.PX], p[i + Lg.PY], p[i + Lg.PZ]).applyQuaternion(_qBody);
      solveTwoBone(_S, _T, _pole, D.TH * H, D.SH * H, _qPel, th, sh, false, _qLower, _wrist);
      _e.set(-p[i + Lg.PITCH], sgn * p[i + Lg.YAW], 0, 'YXZ');
      _q2.setFromEuler(_e);
      _q1.copy(_qBody).multiply(_q2);
      _q3.copy(_qLower).invert().multiply(_q1);
      ft.quaternion.copy(_q3);
      th.updateMatrixWorld(true);
    }

    // ---- head top, hair sway ----
    const head = b[B.HEAD];
    this.headTop.set(0, D.headTop, 0).applyMatrix4(head.matrixWorld);
    this.headTop.y += 0.06;
    if (dt > 0) {
      _v1.setFromMatrixPosition(head.matrixWorld);
      if (!this.hairInit) { this.prevHead.copy(_v1); this.prevHeadV.set(0, 0, 0); this.hairInit = true; }
      _v2.subVectors(_v1, this.prevHead).divideScalar(dt);     // velocity
      _v3.subVectors(_v2, this.prevHeadV).divideScalar(dt);    // accel
      this.prevHead.copy(_v1); this.prevHeadV.copy(_v2);
      // to head-local-ish (undo root yaw)
      _q1.copy(_qRoot).invert();
      _v3.applyQuaternion(_q1);
      const tx = Math.max(-0.7, Math.min(0.7, _v3.z * 0.012 + _v3.y * 0.006));
      const tz = Math.max(-0.6, Math.min(0.6, -_v3.x * 0.012));
      const k = 90, damp = 9;
      this.hairV.x += ((tx - this.hairA.x) * k - this.hairV.x * damp) * dt;
      this.hairV.y += ((tz - this.hairA.y) * k - this.hairV.y * damp) * dt;
      this.hairA.x += this.hairV.x * dt; this.hairA.y += this.hairV.y * dt;
      this.hairA.x = Math.max(-0.8, Math.min(0.8, this.hairA.x));
      this.hairA.y = Math.max(-0.7, Math.min(0.7, this.hairA.y));
    }

    // ---- ball ----
    const wR = p[P.BALL_R], wL = p[P.BALL_L], w2 = p[P.BALL_2], wD = p[P.BALL_D];
    const sum = wR + wL + w2 + wD;
    const r = BALL_R + 0.004;
    _v1.copy(this.palm[1]).addScaledVector(this.palmN[1], r);   // right palm ball
    this.ball.set(0, 0, 0);
    if (sum < 1e-3) {
      // act defines no hold (e.g. a shove while holding the ball): keep it in the right palm
      this.ball.copy(_v1);
    } else {
      if (wR > 0) this.ball.addScaledVector(_v1, wR);
      if (wL > 0) { _v2.copy(this.palm[0]).addScaledVector(this.palmN[0], r); this.ball.addScaledVector(_v2, wL); }
      if (w2 > 0) { _v2.copy(this.palm[0]).add(this.palm[1]).multiplyScalar(0.5); this.ball.addScaledVector(_v2, w2); }
      if (wD > 0) {
        const ps = c.dribPhase;
        const g = ps < 0.45 ? Math.pow(ps / 0.45, 1.35) : Math.pow(1 - (ps - 0.45) / 0.55, 2);
        const fxw = Math.cos(s.facing), fzw = Math.sin(s.facing);
        // floor point: under the hand, pushed ahead when running
        _v2.set(_v1.x + fxw * c.dribLead * 0.9, BALL_R, _v1.z + fzw * c.dribLead * 0.9);
        _v3.copy(_v1).lerp(_v2, g);
        this.ball.addScaledVector(_v3, wD);
      }
      this.ball.multiplyScalar(1 / sum);
    }
  }

  // ------------------------------------------------------------------ API
  ballHoldPos(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.ball); }

  consumeDribbleBounce(): boolean { const b = this.bounce; this.bounce = false; return b; }

  headPos(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.headTop); }

  handPos(right: boolean, out: THREE.Vector3): THREE.Vector3 { return out.copy(this.palm[right ? 1 : 0]); }

  /** Debug/tuning: world position of the fingertip top of a hand. */
  fingertipPos(right: boolean, out: THREE.Vector3): THREE.Vector3 {
    const side = right ? 1 : 0;
    out.set(0, -0.1135 * this.height, 0).applyQuaternion(this.handQ[side]);
    return out.add(_v1.setFromMatrixPosition(this.bones[right ? B.HAND_R : B.HAND_L].matrixWorld));
  }

  /** Number of draw calls this model adds (excluding the shadow pass). */
  get drawCalls() { return 1; }

  dispose(): void {
    this.root.removeFromParent();
    this.rig.geometry.dispose();
    this.rig.material.dispose();
    this.rig.texture.dispose();
    this.rig.mesh.skeleton.dispose();
  }
}
