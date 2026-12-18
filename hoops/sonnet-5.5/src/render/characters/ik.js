// Analytic two-bone IK in the parent joint's frame, producing the (sw, az, tw, bend) channels used by pose.js.
import * as THREE from 'three';

const PI = Math.PI, TAU = Math.PI * 2;
const _q = new THREE.Quaternion(), _ax = new THREE.Vector3(), _f = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

/** Build the limb quaternion for channels (sw, az, tw) on side s (+1 left, -1 right). */
export function limbQuat(q, s, sw, az, tw) {
  _ax.set(-Math.cos(az), 0, s * Math.sin(az));
  q.setFromAxisAngle(_ax, sw);
  _q.setFromAxisAngle(_yAxis, s * tw);
  q.multiply(_q);
  return q;
}

/**
 * Solve a two-bone chain.
 *  s: side (+1 left / -1 right); shoulder (sx,sy,sz) -> wrist target (tx,ty,tz), lengths l1,l2,
 *  pole (px,py,pz): direction the elbow/knee should point towards; bendBack: true for knees.
 *  az0: azimuth to unwrap against. Writes out[0..3] = sw, az, tw(channel, already mirrored), bend.
 *  fdirOut: unit direction of the lower segment in the parent frame. Returns reach ratio (dist / (l1+l2)).
 */
export function solveLimb(s, sx, sy, sz, tx, ty, tz, l1, l2, px, py, pz, bendBack, az0, out, fdirOut) {
  let dx = tx - sx, dy = ty - sy, dz = tz - sz;
  let d = Math.hypot(dx, dy, dz);
  if (d < 1e-6) { dx = 0; dy = -1; dz = 0; d = 1e-6; }
  const total = l1 + l2;
  const reach = d / total;
  const maxR = total * 0.9995, minR = Math.abs(l1 - l2) + 0.015;
  const dd = d > maxR ? maxR : d < minR ? minR : d;
  const ix = dx / d, iy = dy / d, iz = dz / d;
  let dot = px * ix + py * iy + pz * iz;
  let qx = px - ix * dot, qy = py - iy * dot, qz = pz - iz * dot;
  let ql = Math.hypot(qx, qy, qz);
  if (ql < 1e-4) { // pole parallel to the chain: pick any perpendicular
    qx = 0; qy = 0; qz = 1; dot = iz; qx -= ix * dot; qy -= iy * dot; qz -= iz * dot; ql = Math.hypot(qx, qy, qz) || 1;
  }
  qx /= ql; qy /= ql; qz /= ql;
  let cosA = (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd);
  cosA = cosA > 1 ? 1 : cosA < -1 ? -1 : cosA;
  const sinA = Math.sqrt(1 - cosA * cosA);
  const ex = ix * l1 * cosA + qx * l1 * sinA, ey = iy * l1 * cosA + qy * l1 * sinA, ez = iz * l1 * cosA + qz * l1 * sinA;
  const wx = ix * dd, wy = iy * dd, wz = iz * dd;
  const ux = ex / l1, uy = ey / l1, uz = ez / l1;
  const fx = (wx - ex) / l2, fy = (wy - ey) / l2, fz = (wz - ez) / l2;
  const sw = Math.acos(uy > 1 ? -1 : uy < -1 ? 1 : -uy);
  let az = (Math.abs(ux) + Math.abs(uz) < 1e-5) ? az0 : Math.atan2(s * ux, uz);
  while (az - az0 > PI) az -= TAU;
  while (az - az0 < -PI) az += TAU;
  // lower segment direction in the twist-free upper-limb frame
  _ax.set(-Math.cos(az), 0, s * Math.sin(az));
  _q.setFromAxisAngle(_ax, sw).invert();
  _f.set(fx, fy, fz).applyQuaternion(_q);
  const rho = Math.hypot(_f.x, _f.z);
  let tau = 0;
  if (rho > 1e-4) tau = bendBack ? Math.atan2(-_f.x, -_f.z) : Math.atan2(_f.x, _f.z);
  out[0] = sw; out[1] = az; out[2] = s * tau; out[3] = Math.atan2(rho, -_f.y);
  if (fdirOut) fdirOut.set(fx, fy, fz);
  return reach;
}
