// Animation dispatcher: fills M.cur (pose channels) and M.arm[] (IK requests) for the current RenderState player.
import { CH, clamp } from './pose.js';
import { locoPose } from './loco.js';
import { shootPose, layupPose, passPose, swipePose, shovePose, fallPose, airUpPose, hangPose, celebratePose, tipoffPose } from './moves.js';
import { dunkPose } from './dunk.js';
export { resetArmReq } from './util.js';

export function animate(M, P, dt, now) {
  switch (P.anim) {
    case 'shootJump': shootPose(M, P, dt, now); break;
    case 'layup': layupPose(M, P, dt, now); break;
    case 'pass': passPose(M, P, dt, now); break;
    case 'swipe': swipePose(M, P, dt, now); break;
    case 'shove': shovePose(M, P, dt, now); break;
    case 'fall': fallPose(M, P, dt, now); break;
    case 'airUp': airUpPose(M, P, dt, now); break;
    case 'hang': hangPose(M, P, dt, now); break;
    case 'celebrate': celebratePose(M, P, dt, now); break;
    case 'tipoff': tipoffPose(M, P, dt, now); break;
    case 'dunk': dunkPose(M, P, dt, now); break;
    default: locoPose(M, P, dt, now);
  }
  // secondary: the chest lags behind a fast-spinning body (dunk spins), the head leads it
  const L = M.loco;
  if (L.yawPrev !== null) {
    let dy = P.yaw - L.yawPrev;
    while (dy > Math.PI) dy -= 2 * Math.PI;
    while (dy < -Math.PI) dy += 2 * Math.PI;
    L.yawRate += (clamp(dy / dt, -30, 30) - L.yawRate) * (1 - Math.exp(-dt * 18));
  }
  L.yawPrev = P.yaw;
  const lag = clamp(-0.03 * L.yawRate, -0.55, 0.55);
  M.cur[CH.spy] += lag * (P.anim === 'loco' ? 0.4 : 1);
  M.cur[CH.hdy] -= lag * 0.6;
}
