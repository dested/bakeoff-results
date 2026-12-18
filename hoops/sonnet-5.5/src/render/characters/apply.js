// Pose channels -> joint transforms: body/pelvis/spine/head FK, leg IK (foot targets), arm IK (ball / rim targets).
import * as THREE from 'three';
import { CH } from './pose.js';
import { solveLimb, limbQuat } from './ik.js';

const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _fd = new THREE.Vector3(), _a = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
const _dv = new THREE.Vector3();
const _l = [0, 0, 0];
const _as = new Float32Array(12);

/** Inverse of limbQuat: quaternion -> (sw, az, tw channel) with az unwrapped near azHint. */
function quatToLimb(q, s, azHint, out) {
  _dv.set(0, -1, 0).applyQuaternion(q);
  const sw = Math.acos(_dv.y < -1 ? 1 : _dv.y > 1 ? -1 : -_dv.y);
  let az = azHint;
  if (Math.abs(_dv.x) + Math.abs(_dv.z) > 1e-4) {
    az = Math.atan2(s * _dv.x, _dv.z);
    while (az - azHint > Math.PI) az -= 2 * Math.PI;
    while (az - azHint < -Math.PI) az += 2 * Math.PI;
  }
  limbQuat(_qb, s, sw, az, 0);
  _qb.invert().multiply(q);
  let tau = 2 * Math.atan2(_qb.y, _qb.w);
  if (tau > Math.PI) tau -= 2 * Math.PI; else if (tau < -Math.PI) tau += 2 * Math.PI;
  out[0] = sw; out[1] = az; out[2] = s * tau;
}
const _o = [0, 0, 0, 0];
const _eul = new THREE.Euler();

/** Whole body, pelvis, spine, head and legs. `as` = assist offset (H units, root space) applied to body & feet. */
export function applyBody(M, o, asx, asy, asz) {
  const R = M.rig, D = R.D;
  R.tilt.position.set(o[CH.bx] + asx, o[CH.by] + asy, o[CH.bz] + asz);
  R.tilt.rotation.set(o[CH.tp], o[CH.ty], o[CH.tr], 'YXZ');
  R.pelvis.position.set(o[CH.pox], D.hipY + o[CH.poy], o[CH.poz]);
  R.pelvis.rotation.set(o[CH.plx], o[CH.ply], o[CH.plz], 'YXZ');
  R.spine.rotation.set(o[CH.spx], o[CH.spy], o[CH.spz], 'YXZ');
  R.head.rotation.set(o[CH.hdx], o[CH.hdy], o[CH.hdz], 'YXZ');
  const sh = o[CH.shrug];
  R.sh[0].position.y = R.sh[1].position.y = D.shY + sh * 0.03;
  R.sh[0].position.x = D.shHalf - sh * 0.012; R.sh[1].position.x = -(D.shHalf - sh * 0.012);
  const mo = o[CH.mouth];
  R.mouth.scale.set(1 + mo * 0.25, 0.35 + mo * 1.9, 1);

  R.tilt.updateMatrix(); R.pelvis.updateMatrix();
  _m1.multiplyMatrices(R.tilt.matrix, R.pelvis.matrix);
  _m2.copy(_m1).invert();
  const tp = o[CH.tp] + o[CH.plx];
  for (let k = 0; k < 2; k++) {
    const b = k === 0 ? CH.Lhs : CH.Rhs, s = k === 0 ? 1 : -1;
    let hs = o[b], ha = o[b + 1], ht = o[b + 2], kn = o[b + 3], ax = o[b + 4];
    const ar = o[b + 5], fw = o[b + 9];
    if (fw > 0.002) {
      _v.set(s * o[b + 6] + asx, o[b + 7] + asy, o[b + 8] + asz).applyMatrix4(_m2);
      solveLimb(s, s * D.hipHalf, 0, 0, _v.x, _v.y, _v.z, D.thigh, D.shin, s * 0.1, 0, 1, true, ha, _o, _fd);
      hs += (_o[0] - hs) * fw; ha += (_o[1] - ha) * fw; ht += (_o[2] - ht) * fw; kn += (_o[3] - kn) * fw;
      const ps = Math.atan2(-_fd.z, -_fd.y);
      const axIK = o[b + 10] - tp - ps;
      ax += (axIK - ax) * fw;
      o[b] = hs; o[b + 1] = ha; o[b + 2] = ht; o[b + 3] = kn; o[b + 4] = ax;
    }
    limbQuat(R.hip[k].quaternion, s, hs, ha, ht);
    R.kn[k].rotation.set(kn, 0, 0);
    R.an[k].rotation.set(ax, 0, s * ar);
  }
}

/**
 * Arms. M.arm[k] = { w (smoothed ik weight), tx,ty,tz (wrist target, root space, H units), ax,ay,az (hand aim point),
 * aimK (0..1), px,py,pz (elbow pole, mirrored by side) }. Writes the final arm channels back into `o`.
 * Returns shortfall info in M.reachX/Y/Z (root space H units) for the reach assist.
 */
export function applyArms(M, o, asy) {
  const R = M.rig, D = R.D;
  R.spine.updateMatrix();
  _m1.multiplyMatrices(R.tilt.matrix, R.pelvis.matrix).multiply(R.spine.matrix);
  _m2.copy(_m1).invert();
  M.reachX = M.reachY = M.reachZ = 0; M.reachActive = false;
  let na = 0;
  for (let k = 0; k < 2; k++) {
    const b = k === 0 ? CH.Lsw : CH.Rsw, s = k === 0 ? 1 : -1;
    const req = M.arm[k];
    const w = req.w;
    let sw = o[b], az = o[b + 1], tw = o[b + 2], el = o[b + 3], wf = o[b + 4], wd = o[b + 5], wr = o[b + 6];
    // shoulder position in spine frame (after shrug) and in root space
    const shp = R.sh[k].position;
    _w.set(shp.x, shp.y, shp.z).applyMatrix4(_m1);
    M.shRoot[k].copy(_w);
    if (w > 0.002) {
      // reach assist bookkeeping (root space): collect active targets and where the shoulders would be without assist
      _as[na * 6] = req.tx; _as[na * 6 + 1] = req.ty; _as[na * 6 + 2] = req.tz;
      _as[na * 6 + 3] = _w.x - M.assist.x; _as[na * 6 + 4] = _w.y - M.assist.y; _as[na * 6 + 5] = _w.z - M.assist.z;
      na++;
      _v.set(req.tx, req.ty, req.tz).applyMatrix4(_m2);
      solveLimb(s, shp.x, shp.y, shp.z, _v.x, _v.y, _v.z, D.upper, D.fore, s * req.px, req.py, req.pz, false, az, _o, _fd);
      // shoulder: slerp between the FK and IK orientations (channel lerp would swing the arm through odd poses)
      if (w < 0.999) {
        limbQuat(_qa, s, sw, az, tw);
        limbQuat(_q, s, _o[0], _o[1], _o[2]);
        _qa.slerp(_q, w);
        quatToLimb(_qa, s, az, _l);
        sw = _l[0]; az = _l[1]; tw = _l[2];
      } else { sw = _o[0]; az = _o[1]; tw = _o[2]; }
      el += (_o[3] - el) * w;
      // wrist: aim the hand at the aim point (blend with FK wrist)
      limbQuat(_q, s, sw, az, tw);
      _q2.setFromAxisAngle(_a.set(1, 0, 0), -el);
      _q.multiply(_q2).invert();
      _a.set(req.ax, req.ay, req.az).applyMatrix4(_m2);
      // aim direction: from the wrist target toward the aim point, blended with the forearm axis
      _fd.normalize();
      _a.sub(_v).normalize();
      const kA = req.aimK;
      _a.x = _fd.x + (_a.x - _fd.x) * kA; _a.y = _fd.y + (_a.y - _fd.y) * kA; _a.z = _fd.z + (_a.z - _fd.z) * kA;
      _a.normalize().applyQuaternion(_q);                       // hand axis in forearm frame (hanging = (0,-1,0))
      const wdI = Math.atan2(-_a.z, -_a.y), thI = Math.atan2(_a.x, Math.hypot(_a.y, _a.z));
      const wfI = -s * thI;
      wf += (wfI + req.wf - wf) * w; wd += (wdI + req.wd - wd) * w; wr += (req.wr - wr) * w;
    }
    o[b] = sw; o[b + 1] = az; o[b + 2] = tw; o[b + 3] = el; o[b + 4] = wf; o[b + 5] = wd; o[b + 6] = wr;
    limbQuat(R.sh[k].quaternion, s, sw, az, tw);
    R.el[k].rotation.set(-el, 0, 0);
    R.wr[k].rotation.set(wd, s * wr, -s * wf, 'XZY');
  }
  // minimal body shift that brings every active hand target within reach (iterative projection, starts from zero each frame)
  if (na > 0) {
    const maxR = (D.upper + D.fore) * 0.985;
    let ax = 0, ay = 0, az = 0;
    for (let it = 0; it < 4; it++) {
      for (let k = 0; k < na; k++) {
        const vx = _as[k * 6] - _as[k * 6 + 3] - ax, vy = _as[k * 6 + 1] - _as[k * 6 + 4] - ay, vz = _as[k * 6 + 2] - _as[k * 6 + 5] - az;
        const d = Math.hypot(vx, vy, vz);
        if (d > maxR) { const e = (d - maxR) / d; ax += vx * e; ay += vy * e; az += vz * e; }
      }
    }
    M.reachX = ax; M.reachY = ay; M.reachZ = az; M.reachActive = true;
  }
}
