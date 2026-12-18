// Non-locomotion moves: jump shot, lay-up, pass, steal swipe, shove, fall/get-up, air-up (block/rebound/tip), hang,
// celebrations, tip-off stance. Body poses come from keyframe tracks (phase or time); arms follow the ball via IK
// whenever the sim says the hands hold/reach for it (ballMode), otherwise the authored FK arm poses are used.
import * as THREE from 'three';
import { CH, NCH, makeTrack, sampleTrack, sstep, bump, clamp } from './pose.js';
import { D2R, toRoot, gripBall, armTo, setPole, GRIP, FEET, mirrorPose, blendArms } from './util.js';

const tmp = new Float32Array(NCH);
const _G = new THREE.Vector3(), _A = new THREE.Vector3();
const TAU = Math.PI * 2;

// ======================================================================================================== jump shot
// phase 0 takeoff .. 0.5 apex .. 1 landing
const SHOOT = makeTrack([
  [0.00, { ...FEET(1, 0.09, 0.03, -0.03), poy: -0.10, plx: 10, tp: 6, spx: 16, hdx: -12, mouth: 0, la: [95, 20, 0, 100], ra: [105, 10, 0, 105] }],
  [0.07, { ...FEET(1, 0.09, 0.03, -0.03), poy: -0.135, plx: 14, tp: 8, spx: 20, hdx: -16 }],
  [0.17, { ...FEET(0.55, 0.075, 0.0, 0.0), poy: -0.03, plx: 2, tp: 2, spx: 6, hdx: -14, lf: [0.075, 0.12, 0.0, 0.5, 45], rf: [0.075, 0.12, -0.04, 0.5, 45] }],
  [0.27, { lf: [0.075, 0.15, 0, 0, 45], rf: [0.075, 0.15, 0, 0, 45], poy: 0.0, plx: 0, tp: 0, spx: -2, ll: [6, 3, 0, 40, 40, 0], rl: [-4, 3, 0, 52, 40, 0], hdx: -12, mouth: 0.25 }],
  [0.50, { poy: 0.01, plx: -2, tp: -1.7, spx: -5, ll: [3, 3, 0, 26, 44, 0], rl: [-6, 3, 0, 38, 44, 0], hdx: -14, mouth: 0.2 }],
  [0.78, { poy: 0.0, plx: 2, tp: 0.0, spx: 2, ll: [16, 3, 0, 22, 18, 0], rl: [10, 3, 0, 26, 18, 0], hdx: -8, mouth: 0 }],
  [0.93, { lf: [0.085, 0.07, 0.04, 0.6, 5], rf: [0.085, 0.07, -0.03, 0.6, 5], poy: -0.04, spx: 8, ll: [22, 3, 0, 30, 10, 0], rl: [16, 3, 0, 36, 10, 0] }],
  [1.00, { ...FEET(1, 0.09, 0.04, -0.03), poy: -0.10, plx: 8, tp: 4, spx: 16, hdx: -6 }],
]);
// arms after the ball has left the hands, indexed by seconds since release
const SHOOT_FOLLOW = makeTrack([
  [0.00, { ra: [150, 4, 0, 40, 5, 0, 0], la: [112, 18, 0, 92, 0, 0, 0] }],
  [0.09, { ra: [160, 2, 0, 8, 48, 0, 0], la: [106, 14, 0, 80, 0, 0, 0] }],
  [0.45, { ra: [157, 2, 0, 10, 62, 0, 0], la: [90, 20, 0, 62, 0, 0, 0] }],
  [0.85, { ra: [120, 8, 0, 45, 15, 0, 0], la: [40, 18, 0, 40, 0, 0, 0] }],
  [1.30, { ra: [20, 8, 0, 25, 0, 0, 0], la: [20, 8, 0, 20, 0, 0, 0] }],
]);

export function shootPose(M, P) {
  const c = M.cur;
  sampleTrack(SHOOT, clamp(P.phase, 0, 1), c);
  const bm = P.ballMode | 0;
  if (bm && !(P.relT >= 0)) {
    gripBall(M, 1, GRIP.under, 1); gripBall(M, 0, GRIP.side, 1);
    setPole(M, 1, 0.9, -1, -0.2); setPole(M, 0, 0.9, -1, -0.2);
  }
  if (P.relT >= 0) {
    sampleTrack(SHOOT_FOLLOW, P.relT, tmp);
    blendArms(c, tmp, sstep(P.relT / 0.04));
    c[CH.mouth] = 0.15;
  }
}

// ======================================================================================================== lay-up (right-handed; mirrored for ballMode 3)
const LAYUP = makeTrack([
  [0.00, { lf: [0.07, 0.045, 0.06, 1, 0], rf: [0.09, 0.05, -0.1, 0, 0], poy: -0.07, plx: 8, tp: 8, spx: 12, hdx: -12, rl: [58, 4, 0, 98, 20, 0], ll: [0, 4, 0, 0, 0, 0], la: [95, 35, 0, 90], ra: [60, 10, 0, 90] }],
  [0.15, { lf: [0.07, 0.07, 0.04, 0.8, 30], rf: [0.09, 0.4, 0.1, 0, 0], poy: -0.02, plx: 4, tp: 4, spx: 6, rl: [72, 4, 0, 96, 20, 0], ll: [-8, 3, 0, 14, 45, 0] }],
  [0.30, { lf: [0.07, 0.12, 0.0, 0, 45], poy: 0.0, plx: 0, tp: 0, spx: -3, spz: -4, ll: [-14, 3, 0, 22, 50, 0], rl: [74, 5, 0, 92, 15, 0], la: [100, 38, 0, 75], hdx: -14 }],
  [0.52, { poy: 0.01, plx: -3, tp: -2.3, spx: -7, spz: -8, ll: [-20, 3, 0, 26, 52, 0], rl: [68, 6, 0, 88, 12, 0], la: [96, 42, 0, 70], hdx: -18, mouth: 0.15 }],
  [0.78, { poy: 0.0, plx: 2, tp: 0, spx: 0, spz: -2, ll: [8, 3, 0, 20, 30, 0], rl: [26, 5, 0, 34, 30, 0], la: [60, 40, 0, 55], hdx: -8, mouth: 0 }],
  [0.93, { lf: [0.085, 0.07, 0.04, 0.6, 5], rf: [0.085, 0.07, -0.03, 0.6, 5], poy: -0.05, spx: 8, ll: [20, 3, 0, 30, 10, 0], rl: [18, 3, 0, 34, 10, 0] }],
  [1.00, { ...FEET(1, 0.09, 0.05, -0.02), poy: -0.10, plx: 8, tp: 4, spx: 16 }],
]);
const LAYUP_FOLLOW = makeTrack([
  [0.00, { ra: [150, 6, 0, 28, 10, 0, 0] }],
  [0.1, { ra: [168, 8, 0, 6, 32, 0, 0] }],
  [0.4, { ra: [164, 8, 0, 8, 40, 0, 0] }],
  [0.9, { ra: [90, 12, 0, 60, 10, 0, 0] }],
]);

export function layupPose(M, P) {
  const c = M.cur;
  const left = (P.ballMode | 0) === 3 || M.mem.layupLeft;
  if ((P.ballMode | 0) === 3) M.mem.layupLeft = true; else if ((P.ballMode | 0) === 2) M.mem.layupLeft = false;
  sampleTrack(LAYUP, clamp(P.phase, 0, 1), c);
  const bm = P.ballMode | 0;
  if (P.relT >= 0) { sampleTrack(LAYUP_FOLLOW, P.relT, tmp); blendArms(c, tmp, sstep(P.relT / 0.05) * 1); }
  if (left) mirrorPose(c);
  if (bm && !(P.relT >= 0)) {
    const k = bm === 3 ? 0 : 1;
    gripBall(M, k, GRIP.under, 1);
    setPole(M, k, 0.8, -1, -0.1);
  }
}

// ======================================================================================================== chest pass
const PASS = makeTrack([
  [0.00, { ...FEET(1, 0.085, 0.0, -0.05), poy: -0.04, spx: 8, tp: 1.1, la: [60, 15, 0, 100], ra: [60, 15, 0, 100], hdx: -6 }],
  [0.22, { ...FEET(1, 0.08, 0.03, -0.12), poy: -0.06, spx: 10, tp: -1.1, plx: 2, la: [68, 14, 0, 112], ra: [68, 14, 0, 112], spy: 6 }],
  [0.40, { lf: [0.085, 0.045, 0.17, 1, 0], rf: [0.07, 0.07, -0.13, 1, 25], poy: -0.05, spx: 14, tp: 6.9, plx: 4, la: [86, 6, 0, 10, 0, 0, 0], ra: [86, 6, 0, 10, 0, 0, 0], spy: -4 }],
  [0.60, { lf: [0.085, 0.045, 0.17, 1, 0], rf: [0.07, 0.06, -0.12, 1, 20], poy: -0.05, spx: 12, tp: 6.9, la: [88, 6, 0, 6, -10, 0, 70], ra: [88, 6, 0, 6, -10, 0, 70] }],
  [1.00, { ...FEET(1, 0.09, 0.06, -0.04), poy: -0.03, spx: 8, tp: 1.7, la: [50, 12, 0, 40, 0, 0, 40], ra: [50, 12, 0, 40, 0, 0, 40] }],
]);

// overhead pass (used when the ball starts above the shoulders: lobs, outlets)
const PASS_HI = makeTrack([
  [0.00, { ...FEET(1, 0.085, 0.0, -0.05), poy: -0.04, spx: -2, tp: 0, la: [150, 12, 0, 60], ra: [150, 12, 0, 60], hdx: -6 }],
  [0.24, { ...FEET(1, 0.08, 0.03, -0.12), poy: -0.07, spx: -10, tp: -3, plx: -2, la: [168, 12, 0, 70], ra: [168, 12, 0, 70] }],
  [0.40, { lf: [0.085, 0.045, 0.17, 1, 0], rf: [0.07, 0.07, -0.13, 1, 25], poy: -0.05, spx: 16, tp: 6.9, plx: 4, la: [132, 8, 0, 12], ra: [132, 8, 0, 12] }],
  [0.60, { lf: [0.085, 0.045, 0.17, 1, 0], rf: [0.07, 0.06, -0.12, 1, 20], poy: -0.05, spx: 18, tp: 6.9, la: [104, 8, 0, 8, -14, 0, 60], ra: [104, 8, 0, 8, -14, 0, 60] }],
  [1.00, { ...FEET(1, 0.09, 0.06, -0.04), poy: -0.03, spx: 8, tp: 1.7, la: [50, 12, 0, 40, 0, 0, 40], ra: [50, 12, 0, 40, 0, 0, 40] }],
]);

export function passPose(M, P) {
  const c = M.cur;
  if ((P.ballMode | 0) && P.phase < 0.12 && !(P.relT >= 0)) M.mem.passHigh = (P.by - P.y) > 0.86 * M.H;
  sampleTrack(M.mem.passHigh ? PASS_HI : PASS, clamp(P.phase, 0, 1), c);
  if ((P.ballMode | 0) && !(P.relT >= 0)) { gripBall(M, 0, GRIP.hold, 1); gripBall(M, 1, GRIP.hold, 1); }
  c[CH.mouth] = P.phase > 0.35 ? 0.3 : 0;
}

// ======================================================================================================== steal swipe (right arm)
const SWIPE = makeTrack([
  [0.00, { lf: [0.14, 0.045, 0.02, 1, 0], rf: [0.14, 0.045, -0.02, 1, 0], poy: -0.08, tp: 2.9, spx: 14, spy: 4, la: [70, 62, 0, 78], ra: [75, 60, 0, 80], hdx: -10 }],
  [0.20, { lf: [0.15, 0.045, -0.1, 1, 0], rf: [0.1, 0.05, 0.0, 1, 0], poy: -0.1, tp: 0.0, spx: 12, spy: 34, spz: 3, ra: [62, 150, 0, 62, -20, 0, 0], la: [78, 40, 0, 40], hdy: -10, hdx: -10 }],
  [0.42, { lf: [0.14, 0.045, -0.2, 1, 0], rf: [0.1, 0.045, 0.24, 1, 0], poy: -0.12, tp: 11.5, plx: 6, spx: 22, spy: -30, ra: [100, -25, 0, 18, 10, 0, 0], la: [65, 85, 0, 30], hdx: -4, hdy: 12, mouth: 0.4 }],
  [0.62, { lf: [0.14, 0.045, -0.2, 1, 0], rf: [0.1, 0.045, 0.22, 1, 0], poy: -0.12, tp: 10.9, spx: 20, spy: -26, ra: [96, -10, 0, 30, 20, 0, 0], la: [65, 85, 0, 30], mouth: 0.2 }],
  [1.00, { lf: [0.14, 0.045, 0.02, 1, 0], rf: [0.14, 0.045, -0.02, 1, 0], poy: -0.08, tp: 2.9, spx: 14, spy: 0, la: [70, 62, 0, 78], ra: [75, 60, 0, 80], mouth: 0 }],
]);

export function swipePose(M, P) {
  const c = M.cur;
  sampleTrack(SWIPE, clamp(P.phase, 0, 1), c);
  if ((P.ballMode | 0) === 5 || (P.ballMode | 0) === 4) {
    const w = bump(P.phase, 0.22, 0.34, 0.52, 0.66);
    if (w > 0.001) { gripBall(M, 1, GRIP.swat, w); M.arm[1].rate = 30; setPole(M, 1, 0.3, -1, -0.5); }
  }
}

// ======================================================================================================== shove
const SHOVE = makeTrack([
  [0.00, { lf: [0.14, 0.045, 0.0, 1, 0], rf: [0.14, 0.045, 0.0, 1, 0], poy: -0.07, tp: 2.3, spx: 10, la: [70, 62, 0, 78], ra: [70, 62, 0, 78], hdx: -8 }],
  [0.24, { lf: [0.1, 0.045, 0.06, 1, 0], rf: [0.1, 0.06, -0.2, 1, 12], poy: -0.1, tp: -2.3, spx: 4, plx: -2, la: [58, 20, 0, 125], ra: [58, 20, 0, 125], hdx: -6, mouth: 0.2 }],
  [0.40, { lf: [0.1, 0.045, 0.24, 1, 0], rf: [0.09, 0.07, -0.2, 1, 32], poy: -0.09, tp: 12.6, plx: 6, spx: 16, la: [92, 6, 0, 3, 0, 0, 20], ra: [92, 6, 0, 3, 0, 0, 20], hdx: 2, mouth: 0.8 }],
  [0.58, { lf: [0.1, 0.045, 0.25, 1, 0], rf: [0.09, 0.07, -0.21, 1, 32], poy: -0.09, tp: 13.8, plx: 6, spx: 18, la: [94, 6, 0, 2, 0, 0, 20], ra: [94, 6, 0, 2, 0, 0, 20], hdx: 2, mouth: 0.7 }],
  [1.00, { lf: [0.14, 0.045, 0.04, 1, 0], rf: [0.14, 0.045, -0.02, 1, 0], poy: -0.07, tp: 2.3, spx: 10, la: [70, 62, 0, 78], ra: [70, 62, 0, 78], hdx: -8, mouth: 0 }],
]);

export function shovePose(M, P) { sampleTrack(SHOVE, clamp(P.phase, 0, 1), M.cur); }

// ======================================================================================================== fall + get up
// Backwards (fallDir < 0): staggers, goes airborne, slams flat on the back, bounces, lies dazed, sits up, stands.
const FALL_B = makeTrack([
  [0.00, { ...FEET(1, 0.09, 0.0, 0.0), poy: -0.03, tp: 0.0, spx: 4, la: [20, 10, 0, 30], ra: [20, 10, 0, 30], hdx: 0, mouth: 0.1 }],
  [0.08, { lf: [0.12, 0.05, 0.0, 0.3, 0], rf: [0.1, 0.12, 0.1, 0, 0], tp: -12.6, poy: 0.0, spx: -6, plx: -6, la: [135, 25, 0, 20], ra: [150, 20, 0, 12], hdx: -14, mouth: 0.9, ll: [-10, 4, 0, 10, 0, 0], rl: [30, 4, 0, 40, 10, 0] }],
  [0.17, { tp: -35.5, by: 0.06, poy: 0.0, spx: -10, plx: -8, la: [120, 70, 0, 30], ra: [160, 40, 0, 16], hdx: -22, mouth: 1, ll: [50, 6, 0, 70, 30, 0], rl: [65, 6, 0, 90, 30, 0], lf: [0.1, 0.1, 0, 0, 0], rf: [0.1, 0.1, 0, 0, 0] }],
  [0.27, { tp: -67.6, by: 0.1, spx: -8, plx: -2, la: [110, 85, 0, 18], ra: [130, 75, 0, 12], hdx: -25, mouth: 1, ll: [78, 6, 0, 58, 20, 0], rl: [62, 6, 0, 78, 20, 0] }],
  [0.34, { tp: -85.9, by: 0.055, spx: -3, plx: 0, la: [78, 78, 0, 10, 0, 0, 0], ra: [74, 82, 0, 14], hdx: -35, mouth: 0.8, ll: [38, 8, 0, 25, 0, 0], rl: [28, 14, 0, 40, 0, 0], shrug: 0.4 }],
  [0.43, { tp: -76.2, by: 0.07, spx: 2, la: [86, 74, 0, 28], ra: [80, 76, 0, 30], hdx: -20, ll: [68, 6, 0, 70, 0, 0], rl: [58, 14, 0, 52, 0, 0], mouth: 0.5 }],
  [0.52, { tp: -85.9, by: 0.055, spx: 0, la: [72, 80, 0, 12], ra: [70, 84, 0, 12], hdx: -28, hdz: 14, ll: [20, 10, 0, 10, 0, 0], rl: [48, 16, 0, 90, 0, 0], mouth: 0.3 }],
  [0.66, { tp: -85.9, by: 0.055, la: [72, 80, 0, 12], ra: [60, 86, 0, 25], hdx: -26, hdz: -12, ll: [30, 10, 0, 40, 0, 0], rl: [34, 12, 0, 20, 0, 0], mouth: 0.4 }],
  [0.78, { tp: -63.0, by: 0.03, spx: 40, plx: 6, la: [40, 60, 0, 50], ra: [40, 60, 0, 50], hdx: 10, hdz: 0, ll: [82, 8, 0, 100, 0, 0], rl: [82, 8, 0, 100, 0, 0], mouth: 0.2 }],
  [0.88, { ...FEET(0.8, 0.1, 0.1, 0.02), tp: -17.2, by: 0, poy: -0.18, spx: 42, plx: 20, la: [48, 14, 0, 28], ra: [48, 14, 0, 28], hdx: -6, ll: [60, 8, 0, 90, 0, 0], rl: [60, 8, 0, 90, 0, 0], mouth: 0 }],
  [1.00, { ...FEET(1, 0.09, 0.02, -0.02), tp: 0.0, by: 0, poy: -0.03, spx: 8, plx: 2, la: [14, 8, 0, 20], ra: [14, 8, 0, 20], hdx: 0, hdz: 0 }],
]);
// Forwards (fallDir > 0): trips, belly flop, butt in the air, flops over, gets up
const FALL_F = makeTrack([
  [0.00, { ...FEET(1, 0.09, 0.0, 0.0), poy: -0.03, spx: 4, la: [20, 10, 0, 30], ra: [20, 10, 0, 30], mouth: 0.1 }],
  [0.08, { lf: [0.1, 0.05, 0.1, 0.3, 0], rf: [0.1, 0.14, -0.1, 0, 0], tp: 14.3, poy: -0.02, spx: 18, plx: 8, la: [30, 60, 0, 30], ra: [140, 35, 0, 25], hdx: -14, mouth: 0.9, rl: [-35, 4, 0, 60, 30, 0] }],
  [0.18, { tp: 40.1, by: 0.04, poy: 0, spx: 14, plx: 10, la: [140, 30, 0, 10], ra: [150, 25, 0, 10], hdx: -30, mouth: 1, ll: [-10, 6, 0, 50, 30, 0], rl: [-45, 6, 0, 90, 30, 0] }],
  [0.28, { tp: 68.8, by: 0.09, spx: 8, plx: 4, la: [165, 22, 0, 12], ra: [165, 22, 0, 12], hdx: -35, mouth: 1, ll: [-30, 8, 0, 70, 30, 0], rl: [-10, 8, 0, 70, 30, 0] }],
  [0.34, { tp: 83.7, by: 0.07, spx: 3, la: [160, 30, 0, 8], ra: [162, 26, 0, 8], hdx: -40, hdy: 65, mouth: 0.8, ll: [-8, 8, 0, 18, 0, 0], rl: [-12, 12, 0, 24, 0, 0], shrug: 0.4 }],
  [0.45, { tp: 80.2, by: 0.07, spx: 0, la: [140, 40, 0, 40], ra: [150, 36, 0, 30], hdx: -38, hdy: 70, ll: [-35, 8, 0, 95, 0, 0], rl: [-22, 12, 0, 75, 0, 0], mouth: 0.4 }],
  [0.58, { tp: 83.7, by: 0.07, la: [160, 34, 0, 20], ra: [150, 40, 0, 30], hdy: -70, hdx: -38, ll: [-12, 10, 0, 40, 0, 0], rl: [-40, 12, 0, 105, 0, 0], mouth: 0.3 }],
  [0.70, { tp: 83.7, by: 0.07, la: [160, 34, 0, 20], ra: [145, 40, 0, 30], hdy: 40, hdx: -38, ll: [-30, 10, 0, 90, 0, 0], rl: [-16, 12, 0, 50, 0, 0], mouth: 0.3 }],
  [0.80, { tp: 57.3, by: 0.04, spx: 20, plx: 10, la: [100, 30, 0, 30], ra: [100, 30, 0, 30], hdy: 0, hdx: -20, ll: [-20, 8, 0, 100, 0, 0], rl: [-20, 8, 0, 100, 0, 0], mouth: 0.2 }],
  [0.90, { ...FEET(0.8, 0.1, 0.1, -0.02), tp: 17.2, poy: -0.16, spx: 36, plx: 20, la: [40, 14, 0, 28], ra: [40, 14, 0, 28], hdx: -6, hdy: 0, mouth: 0 }],
  [1.00, { ...FEET(1, 0.09, 0.02, -0.02), tp: 0.0, by: 0, poy: -0.03, spx: 8, plx: 2, la: [14, 8, 0, 20], ra: [14, 8, 0, 20], hdx: 0, hdz: 0 }],
]);

export function fallPose(M, P, dt, now) {
  const c = M.cur;
  const back = (P.fallDir ?? -1) <= 0;
  const ph = clamp(P.phase, 0, 1);
  sampleTrack(back ? FALL_B : FALL_F, ph, c);
  // dazed twitching while lying (hands / feet flop)
  const lying = bump(ph, 0.3, 0.38, 0.7, 0.8);
  if (lying > 0) {
    c[CH.Lel] += lying * 0.12 * Math.sin(now * 17);
    c[CH.Rkn] += lying * 0.2 * Math.sin(now * 9 + 1);
    c[CH.mouth] += lying * 0.1 * (1 + Math.sin(now * 5));
  }
  M.mem.stars = lying;
}

// ======================================================================================================== air-up: block / rebound / tip-off
const AIRUP = makeTrack([
  [0.00, { ...FEET(1, 0.09, 0.02, -0.02), poy: -0.1, plx: 8, tp: 2.9, spx: 14, la: [60, 20, 0, 80], ra: [60, 20, 0, 80], hdx: -10 }],
  [0.10, { ...FEET(0.5, 0.08, 0.0, 0.0), lf: [0.08, 0.11, 0, 0.4, 45], rf: [0.08, 0.11, 0, 0.4, 45], poy: -0.03, spx: 2, la: [150, 14, 0, 14], ra: [150, 14, 0, 14], hdx: -16 }],
  [0.25, { lf: [0.08, 0.1, 0, 0, 45], rf: [0.08, 0.1, 0, 0, 45], poy: 0.01, plx: -2, tp: -1.7, spx: -6, la: [172, 14, 0, 4], ra: [172, 14, 0, 4], hdx: -22, mouth: 0.45, ll: [5, 5, 0, 24, 42, 0], rl: [-7, 5, 0, 34, 42, 0] }],
  [0.55, { poy: 0.01, tp: -1.7, spx: -6, la: [174, 14, 0, 4], ra: [174, 14, 0, 4], hdx: -22, mouth: 0.45, ll: [3, 5, 0, 22, 44, 0], rl: [-8, 5, 0, 32, 44, 0] }],
  [0.82, { poy: 0.0, plx: 2, tp: 0.0, spx: 0, la: [140, 14, 0, 20], ra: [140, 14, 0, 20], hdx: -10, mouth: 0.1, ll: [14, 5, 0, 22, 25, 0], rl: [10, 5, 0, 26, 25, 0] }],
  [0.94, { lf: [0.085, 0.07, 0.04, 0.6, 5], rf: [0.085, 0.07, -0.03, 0.6, 5], poy: -0.05, spx: 8, la: [70, 20, 0, 50], ra: [70, 20, 0, 50], ll: [22, 3, 0, 30, 10, 0], rl: [16, 3, 0, 36, 10, 0] }],
  [1.00, { ...FEET(1, 0.09, 0.04, -0.03), poy: -0.1, plx: 8, tp: 4, spx: 16, la: [40, 20, 0, 60], ra: [40, 20, 0, 60] }],
]);

export function airUpPose(M, P) {
  const c = M.cur;
  sampleTrack(AIRUP, clamp(P.phase, 0, 1), c);
  const bm = P.ballMode | 0;
  if (bm === 1) { gripBall(M, 0, GRIP.hold, 1); gripBall(M, 1, GRIP.hold, 1); }
  else if (bm === 2 || bm === 3) { const k = bm === 3 ? 0 : 1; gripBall(M, k, GRIP.hold, 1); }
  else if (bm === 4) { gripBall(M, 0, GRIP.reach, 1); gripBall(M, 1, GRIP.reach, 1); }
  else if (bm === 5) {
    // the arm on the ball's side swats at it (right arm by default); the other arm stays up
    toRoot(M, P.bx, P.by, P.bz, _G);
    const k = _G.x > 0.02 ? 0 : 1;
    gripBall(M, k, GRIP.swat, 1);
    c[CH.mouth] = 0.8;
    setPole(M, k, 0.5, -0.5, -0.8);
  }
}

// ======================================================================================================== hang on the rim
const HANG = makeTrack([
  [0.00, { poy: 0, spx: 4, ll: [6, 4, 0, 18, 22, 0], rl: [-4, 4, 0, 34, 22, 0], la: [172, 12, 0, 4], ra: [172, 12, 0, 4], hdx: -12, shrug: 0.85, mouth: 0.4, lf: [0.08, 0.1, 0, 0, 40], rf: [0.08, 0.1, 0, 0, 40] }],
  [0.78, { poy: 0, spx: 4 }],
  [0.88, { poy: -0.01, spx: 14, ll: [22, 4, 0, 40, 20, 0], rl: [18, 4, 0, 44, 20, 0], la: [120, 14, 0, 30], ra: [120, 14, 0, 30], shrug: 0.3, hdx: -6, mouth: 0.2 }],
  [1.00, { ...FEET(0.7, 0.09, 0.04, -0.02), poy: -0.08, spx: 16, la: [40, 14, 0, 40], ra: [40, 14, 0, 40], shrug: 0, hdx: 0, mouth: 0 }],
]);

export function gripRim(M, gx, gy, gz, want, only = -1) {
  toRoot(M, gx, gy, gz, _G);
  for (let k = 0; k < 2; k++) {
    if (only >= 0 && k !== only) continue;
    const s = k === 0 ? 1 : -1, sep = only >= 0 ? 0.0 : 0.045;
    // wrist sits a little below the rim tube so the hand wraps over it
    armTo(M, k, want, _G.x + s * sep, _G.y - 0.035, _G.z - 0.03, _G.x + s * 0.02, _G.y + 0.02, _G.z + 0.12, 0.45);
    setPole(M, k, 0.8, -0.3, -0.6);
    M.arm[k].wf = 0.15;
  }
}

// Hang styles per dunk: legs/torso/free-arm variations on the basic two-handed hang.
//   one: hang by the dunking (right) hand only, the free arm does its own thing
// All angles in degrees; w = sway signal -1..1, t = seconds. Each fn writes straight into the pose channels (radians).
const d2r = Math.PI / 180;
const setLeg = (c, S, hs, ha, ht, kn, ax) => { const b = S === 'L' ? CH.Lhs : CH.Rhs; c[b] = hs * d2r; c[b + 1] = ha * d2r; c[b + 2] = ht * d2r; c[b + 3] = kn * d2r; c[b + 4] = ax * d2r; c[b + 5] = 0; };
const setArm = (c, S, sw, az, tw, el, wf = 0) => { const b = S === 'L' ? CH.Lsw : CH.Rsw; c[b] = sw * d2r; c[b + 1] = az * d2r; c[b + 2] = tw * d2r; c[b + 3] = el * d2r; c[b + 4] = wf * d2r; c[b + 5] = 0; c[b + 6] = 0; };
const HANG_STYLES = {
  // plain power hang: knees bent back, body swings front/back
  bend: { one: false, fn(c, w, t) { setLeg(c, 'L', 12 + 14 * w, 4, 0, 52, 40); setLeg(c, 'R', -4 - 14 * w, 4, 0, 72, 40); c[CH.tp] += 0.08 * w; } },
  // double pump: pedals the legs in the air
  pedal: { one: false, fn(c, w, t) { const a = Math.sin(t * 11); setLeg(c, 'L', 34 * a, 4, 0, 36 + 40 * Math.max(0, -a), 40); setLeg(c, 'R', -34 * a, 4, 0, 36 + 40 * Math.max(0, a), 40); c[CH.tp] += 0.05 * a; } },
  // backscratcher: stays arched with the knees kicked up behind
  arch: { one: false, fn(c, w, t) { c[CH.spx] = (-20 + 3 * w) * d2r; c[CH.plx] = -8 * d2r; c[CH.tp] -= 0.1; c[CH.hdx] = -26 * d2r; setLeg(c, 'L', -26 + 6 * w, 6, 0, 100, 40); setLeg(c, 'R', -34 - 6 * w, 6, 0, 112, 40); } },
  // windmill: one hand on the rim, wide scissor legs, free arm out for balance, body twisting
  swing: { one: true, fn(c, w, t) { setLeg(c, 'L', 36 + 16 * w, 18, 0, 26, 40); setLeg(c, 'R', -28 - 16 * w, 18, 0, 54, 40); setArm(c, 'L', 100 + 8 * w, 70, 0, 14); c[CH.spy] = 0.3 * w; c[CH.tp] += 0.06 * w; c[CH.spz] = 0.1; } },
  // tomahawk: one hand, the other arm flexes a bicep for the crowd, head turned to them
  flex: { one: true, fn(c, w, t) { setLeg(c, 'L', 20 + 6 * w, 4, 0, 60, 40); setLeg(c, 'R', 8 - 6 * w, 4, 0, 78, 40); setArm(c, 'L', 86, 74, 90, 124 + 6 * w); c[CH.hdy] = 0.4; c[CH.spy] = 0.2; c[CH.spz] = 0.12; } },
  // cradle: rocks one-handed, legs crossed at the ankles, free hand waves
  rock: { one: true, fn(c, w, t) { setLeg(c, 'L', 14 + 6 * w, -14, 0, 46, 40); setLeg(c, 'R', 10 - 6 * w, -14, 0, 58, 40); setArm(c, 'L', 120 + 10 * Math.sin(t * 9), 50, 0, 60 + 30 * Math.sin(t * 9), 0); c[CH.tp] += 0.1 * w; c[CH.spz] = 0.1; } },
};
const HANG_OF = { slam2: 'bend', oopSlam: 'bend', doublepump: 'pedal', backscratch: 'arch', windmill: 'swing', oopWind: 'swing', tomahawk: 'flex', cradle: 'rock' };

export function hangPose(M, P, dt, now) {
  const c = M.cur;
  sampleTrack(HANG, clamp(P.phase, 0, 1), c);
  const st = HANG_STYLES[HANG_OF[P.dunkId] || 'bend'];
  const t = P.animT || 0, k = 1 - sstep((P.phase - 0.78) / 0.1);
  const w = Math.sin(t * TAU * 0.85) * k;
  const lefty = !!M.mem.dunkLeft && st.one;
  if (k > 0.001) {
    const tmpP = tmpPose; tmpP.set(c);
    st.fn(c, w, t);
    // fade the style out towards the release/drop so it blends into the landing crouch
    for (let i = 0; i < NCH; i++) c[i] = tmpP[i] + (c[i] - tmpP[i]) * k;
    c[CH.hdz] += 0.05 * Math.sin(now * 3);
  }
  if (lefty) mirrorPose(c);
  if (P.grip > 0.5) gripRim(M, P.gx, P.gy, P.gz, 1, st.one ? (lefty ? 0 : 1) : -1);
}
const tmpPose = new Float32Array(NCH);

// ======================================================================================================== celebrations (loops)
const CELEB_CHEST = makeTrack([
  [0.0, { ...FEET(1, 0.11, 0.0, 0.0), poy: -0.045, spx: -8, hdx: -14, mouth: 0.9, shrug: 0.2, la: [34, 28, -85, 132, 0, 0, 0], ra: [22, 24, -85, 136, 0, 0, 0], tp: 0.0 }],
  [0.14, { poy: -0.06, spx: -4, la: [30, 32, -85, 124], ra: [58, 40, -80, 70], shrug: 0.3 }],
  [0.28, { poy: -0.04, spx: -10, la: [34, 28, -85, 132], ra: [22, 24, -85, 136] }],
  [0.40, { poy: -0.06, spx: -4, la: [58, 40, -80, 70], ra: [30, 32, -85, 124] }],
  [0.56, { poy: -0.04, spx: -10, la: [34, 28, -85, 132], ra: [22, 24, -85, 136] }],
], { loop: true, period: 0.56 });
// arms thrown up in a V (reads in profile as well as from the front), chest out, roaring, bouncing
const CELEB_WIDE = makeTrack([
  [0.0, { ...FEET(1, 0.12, 0.0, 0.0), poy: -0.02, spx: -12, hdx: -30, mouth: 1, tp: -2.3, la: [150, 36, 0, 10, 0, 0, 0], ra: [150, 36, 0, 10, 0, 0, 0], shrug: 0.3 }],
  [0.3, { poy: -0.06, spx: -4, hdx: -22, la: [138, 32, 0, 16], ra: [138, 32, 0, 16] }],
  [0.6, { poy: 0.0, spx: -14, hdx: -34, la: [158, 40, 0, 6], ra: [158, 40, 0, 6], hdz: 5 }],
  [0.9, { poy: -0.06, spx: -4, hdx: -22, la: [138, 32, 0, 16], ra: [138, 32, 0, 16], hdz: -5 }],
  [1.2, { poy: 0.0, spx: -14, hdx: -34, la: [158, 40, 0, 6], ra: [158, 40, 0, 6], hdz: 5 }],
], { loop: true, period: 1.2 });
const CELEB_FLEX = makeTrack([
  [0.0, { ...FEET(1, 0.13, 0.0, 0.0), poy: -0.05, spx: 4, hdx: -6, mouth: 0.9, shrug: 0.45, la: [84, 76, 90, 118, 0, 0, 0], ra: [84, 76, 90, 118, 0, 0, 0] }],
  [0.4, { poy: -0.07, spx: 8, la: [88, 72, 90, 135], ra: [88, 72, 90, 135], shrug: 0.6 }],
  [0.8, { poy: -0.05, spx: 4, la: [84, 76, 90, 118], ra: [84, 76, 90, 118], shrug: 0.45 }],
], { loop: true, period: 0.8 });
const CELEB_POINT = makeTrack([
  [0.0, { ...FEET(1, 0.1, 0.0, 0.0), poy: -0.03, spx: -4, hdx: -8, hdy: -45, mouth: 0.4, tp: -1.1, ra: [78, 80, 0, 4, 0, 0, 0], la: [20, 14, 0, 60] }],
  [0.35, { ra: [84, 82, 0, 4], poy: -0.04, la: [24, 14, 0, 66], hdy: -48 }],
  [0.7, { ra: [90, 84, 0, 4], poy: -0.03, la: [20, 14, 0, 60], hdy: -42 }],
  [1.0, { ra: [78, 80, 0, 4], poy: -0.03, la: [20, 14, 0, 60], hdy: -45 }],
  [1.25, { ra: [30, 20, 0, 50], poy: -0.02, hdy: -20, la: [30, 16, 0, 50], mouth: 0.1 }],
  [1.5, { shrug: 1, hdz: 14, hdy: 0, hdx: 0, spx: 2, mouth: 0.1, poy: -0.02, la: [48, 52, 10, 80, 0, 0, 70], ra: [48, 52, 10, 80, 0, 0, 70] }],
  [2.0, { shrug: 1, hdz: 14, la: [52, 56, 10, 86, 0, 0, 70], ra: [52, 56, 10, 86, 0, 0, 70] }],
  [2.3, { shrug: 0.0, hdz: 0, la: [20, 14, 0, 60], ra: [20, 14, 0, 60] }],
  [2.6, { ra: [78, 80, 0, 4], poy: -0.03, la: [20, 14, 0, 60], hdy: -45, hdx: -8, shrug: 0, hdz: 0, mouth: 0.4 }],
], { loop: true, period: 2.6 });
const CELEB_HEAT = makeTrack([
  [0.0, { ...FEET(1, 0.1, 0.0, 0.0), poy: -0.04, spx: 6, hdx: 8, mouth: 0.5, tp: 1.7, ra: [100, 24, 0, 104, 0, 0, 0], la: [40, 44, 0, 70] }],
  [0.5, { poy: -0.05, hdz: 8, ra: [104, 20, 0, 98], la: [50, 50, 0, 60], spy: 8 }],
  [1.0, { poy: -0.04, hdz: -8, ra: [100, 24, 0, 104], la: [40, 44, 0, 70], spy: -8 }],
  [1.5, { poy: -0.05, hdz: 8, ra: [104, 20, 0, 98], la: [50, 50, 0, 60], spy: 8 }],
  [2.0, { poy: -0.04, hdz: -8, ra: [100, 24, 0, 104], la: [40, 44, 0, 70], spy: -8 }],
], { loop: true, period: 2.0 });
const CELEBS = [CELEB_CHEST, CELEB_WIDE, CELEB_FLEX, CELEB_POINT, CELEB_HEAT];

export function celebratePose(M, P, dt, now) {
  const c = M.cur, v = (P.celeb | 0) % 5;
  const t = P.animT ?? now;
  sampleTrack(CELEBS[v], t, c);
  // play to the crowd: the main camera is on the +z side, so turn chest + head towards +z (feet stay planted)
  let turn = -P.yaw; turn -= Math.round(turn / TAU) * TAU;
  turn = clamp(turn, -1.45, 1.45);
  c[CH.ply] += 0.22 * turn; c[CH.spy] += 0.5 * turn; c[CH.hdy] += 0.28 * turn;
  c[CH.poy] += 0.008 * Math.sin(t * 9);
  if (v === 4) {                                    // shake the burning hand
    c[CH.Rwf] = 0.7 * Math.sin(t * 38);
    c[CH.Rwd] = 0.2 * Math.sin(t * 38 + 1);
    c[CH.mouth] = 0.35 + 0.2 * Math.sin(t * 7);
  }
  if (v === 0) { c[CH.hdz] = 0.06 * Math.sin(t * 5.6); }
}

// ======================================================================================================== tip-off stance
const TIPOFF = makeTrack([
  [0.0, { ...FEET(1, 0.115, 0.05, -0.06), poy: -0.1, plx: 12, tp: 2.9, spx: 20, hdx: -28, la: [34, 14, 0, 52], ra: [38, 14, 0, 52], mouth: 0.1 }],
  [0.5, { poy: -0.105, spx: 22, la: [38, 16, 0, 58], ra: [42, 16, 0, 58] }],
  [1.0, { poy: -0.1, spx: 20, la: [34, 14, 0, 52], ra: [38, 14, 0, 52] }],
], { loop: true, period: 1.0 });
export function tipoffPose(M, P, dt, now) {
  const t = P.animT ?? now;
  sampleTrack(TIPOFF, t, M.cur);
  M.cur[CH.poy] += 0.006 * Math.sin(t * 7);
}
