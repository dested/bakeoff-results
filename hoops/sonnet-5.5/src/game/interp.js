// Interpolation between two RenderState snapshots.
const PI = Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
function lerpAngle(a, b, t) { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; else if (d < -PI) d += 2 * PI; return a + d * t; }

export function newSnapshot() {
  const s = { time: 0, players: [], ball: {} };
  for (let i = 0; i < 4; i++) s.players.push({});
  return s;
}

export function copySnapshot(src, dst) {
  dst.time = src.time;
  for (let i = 0; i < 4; i++) Object.assign(dst.players[i], src.players[i]);
  Object.assign(dst.ball, src.ball);
  return dst;
}

export function lerpSnapshot(a, b, t, out) {
  out.time = lerp(a.time, b.time, t);
  for (let i = 0; i < 4; i++) {
    const pa = a.players[i], pb = b.players[i], po = out.players[i];
    const jump = Math.hypot(pb.x - pa.x, pb.z - pa.z) > 2.2 || pa.anim !== pb.anim && (pb.anim === 'fall' || pa.anim === 'dash');
    const k = jump ? 1 : t;
    Object.assign(po, t < 0.5 ? pa : pb); // discrete fields
    po.x = lerp(pa.x, pb.x, k); po.y = lerp(pa.y, pb.y, k); po.z = lerp(pa.z, pb.z, k);
    po.yaw = lerpAngle(pa.yaw, pb.yaw, k);
    po.vx = lerp(pa.vx, pb.vx, t); po.vy = lerp(pa.vy, pb.vy, t); po.vz = lerp(pa.vz, pb.vz, t); po.speed = lerp(pa.speed, pb.speed, t);
    // always use the newest anim identity but interpolate continuous phase when the same anim
    po.anim = pb.anim; po.dunkId = pb.dunkId; po.stance = pb.stance; po.ballMode = pb.ballMode; po.fire = pb.fire; po.usingTurbo = pb.usingTurbo;
    po.grip = pb.grip; po.human = pb.human; po.fallDir = pb.fallDir; po.celeb = pb.celeb; po.hasBall = pb.hasBall; po.animDur = pb.animDur;
    if (pa.anim === pb.anim) {
      po.phase = lerp(pa.phase, pb.phase, t); po.animT = lerp(pa.animT, pb.animT, t);
      po.dribble = pb.dribble < pa.dribble ? pb.dribble + (t > 0.5 ? 0 : 0) : lerp(pa.dribble, pb.dribble, t);
    } else { po.phase = pb.phase; po.animT = pb.animT; po.dribble = pb.dribble; }
    po.relT = pb.relT < 0 ? -1 : (pa.relT < 0 ? pb.relT : lerp(pa.relT, pb.relT, t));
    po.turbo = lerp(pa.turbo, pb.turbo, t); po.hit = lerp(pa.hit, pb.hit, t); po.lean = lerp(pa.lean, pb.lean, t);
    po.bx = lerp(pa.bx, pb.bx, k); po.by = lerp(pa.by, pb.by, k); po.bz = lerp(pa.bz, pb.bz, k);
    po.gx = pb.gx; po.gy = pb.gy; po.gz = pb.gz;
  }
  const ba = a.ball, bb = b.ball, bo = out.ball;
  const bjump = Math.hypot(bb.x - ba.x, bb.y - ba.y, bb.z - ba.z) > 2.5;
  const kb = bjump ? 1 : t;
  bo.x = lerp(ba.x, bb.x, kb); bo.y = lerp(ba.y, bb.y, kb); bo.z = lerp(ba.z, bb.z, kb);
  bo.sx = bb.sx; bo.sy = bb.sy; bo.sz = bb.sz; bo.mode = bb.mode; bo.owner = bb.owner; bo.fire = bb.fire; bo.speed = lerp(ba.speed, bb.speed, t);
  return out;
}
