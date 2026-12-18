// The 11 dunks. Body poses are keyframe tracks over the dunk timeline (see shared/dunks.js); arms follow the ball by IK
// (ballMode 1/2/3/4) and take the authored FK poses otherwise. Keys are written as `f`: 0..1 = takeoff..slam,
// 1..2 = slam..landing, so the same numbers work whatever the dunk's slam phase is.
import { DUNKS } from '../../shared/dunks.js';
import { HOOPS } from '../../shared/consts.js';
import { CH, makeTrack, sampleTrack, sstep, clamp } from './pose.js';
import { gripBall, GRIP, FEET, mirrorPose, setPole } from './util.js';
import { gripRim } from './moves.js';

// ---- reusable pieces ---------------------------------------------------------------------------------------------
const CROUCH = { ...FEET(1, 0.09, 0.03, -0.03), poy: -0.115, plx: 12, tp: 6, spx: 22, hdx: -12, la: [60, 20, 0, 100], ra: [60, 20, 0, 100], mouth: 0 };
const PUSH = { lf: [0.08, 0.13, 0.0, 0.45, 45], rf: [0.08, 0.13, -0.03, 0.45, 45], poy: -0.04, plx: 4, tp: 2, spx: 8, hdx: -12 };
const AIR = { lf: [0.08, 0.14, 0, 0, 45], rf: [0.08, 0.14, 0, 0, 45] };
const LAND = [
  [1.8, { lf: [0.085, 0.08, 0.04, 0.5, 10], rf: [0.085, 0.08, -0.03, 0.5, 10], poy: -0.03, ll: [12, 3, 0, 20, 20, 0], rl: [8, 3, 0, 26, 20, 0], spx: 4, mouth: 0.2 }],
  [2.0, { ...FEET(1, 0.095, 0.05, -0.02), poy: -0.11, plx: 10, tp: 5, spx: 18, la: [40, 22, 0, 60], ra: [40, 22, 0, 60], mouth: 0 }],
];
const hangLegs = { ll: [14, 4, 0, 38, 30, 0], rl: [6, 4, 0, 52, 30, 0] };

/** Build a track from keys given in f (0..2) for a dunk with slam phase `slam`. */
function ftrack(slam, keys) {
  return makeTrack(keys.map(([f, spec]) => [f <= 1 ? f * slam : slam + (f - 1) * (1 - slam), spec]), { base: undefined, tension: 0.85 });
}

// ---- per-dunk keys -----------------------------------------------------------------------------------------------
const KEYS = {
  // two hands, ball swings up past the head and is hammered down
  slam2: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.4, { ...AIR, poy: 0.03, plx: 10, spx: 8, tp: 0, ll: [62, 5, 0, 108, 35, 0], rl: [66, 5, 0, 112, 35, 0], hdx: -10, mouth: 0.3 }],
    [0.72, { poy: 0.04, plx: -2, spx: -10, tp: -3, ll: [20, 4, 0, 52, 40, 0], rl: [10, 4, 0, 58, 40, 0], hdx: -24, mouth: 0.6 }],
    [0.92, { poy: 0.04, plx: -6, spx: -14, tp: -4, ll: [14, 4, 0, 58, 40, 0], rl: [4, 4, 0, 66, 40, 0], hdx: -26 }],
    [1.0, { poy: 0.02, plx: 8, spx: 26, tp: 8, ll: [6, 4, 0, 60, 40, 0], rl: [-6, 4, 0, 72, 40, 0], hdx: 4, mouth: 1 }],
    [1.25, { poy: 0.0, plx: 2, spx: 14, tp: 2, ...hangLegs, la: [165, 14, 0, 20], ra: [165, 14, 0, 20], hdx: -8, mouth: 0.5 }],
    [1.5, { poy: 0.0, spx: 8, ll: [16, 4, 0, 30, 30, 0], rl: [10, 4, 0, 38, 30, 0], la: [140, 14, 0, 30], ra: [140, 14, 0, 30] }],
    ...LAND,
  ],
  // one hand: the ball is cocked back behind the head, then chopped down; legs trail
  tomahawk: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.5, { ...AIR, poy: 0.03, plx: 0, spx: -8, tp: -4, spy: 10, ll: [34, 6, 0, 66, 35, 0], rl: [-16, 6, 0, 86, 35, 0], la: [150, 10, 0, 20], hdx: -22, mouth: 0.5 }],
    [0.86, { poy: 0.04, plx: -10, spx: -28, tp: -10, spy: 22, ll: [14, 6, 0, 50, 40, 0], rl: [-36, 6, 0, 104, 40, 0], la: [162, 6, 0, 14], hdx: -26, mouth: 0.8 }],
    [1.0, { poy: 0.02, plx: 12, spx: 32, tp: 10, spy: -12, ll: [38, 5, 0, 36, 25, 0], rl: [26, 5, 0, 62, 25, 0], la: [50, 24, 0, 44], hdx: 4, mouth: 1 }],
    [1.25, { poy: 0.0, plx: 4, spx: 16, tp: 3, spy: 0, ...hangLegs, la: [160, 14, 0, 20], ra: [160, 14, 0, 20], hdx: -8 }],
    [1.5, { poy: 0.0, spx: 8, la: [140, 14, 0, 30], ra: [140, 14, 0, 30] }],
    ...LAND,
  ],
  // the ball sweeps a full vertical circle beside the body
  windmill: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.26, { ...AIR, poy: 0.01, plx: 6, spx: 14, tp: 4, spz: 16, plz: 6, ll: [52, 6, 0, 78, 35, 0], rl: [-18, 6, 0, 62, 35, 0], la: [70, 70, 0, 25], hdx: -10, hdz: -8, mouth: 0.4 }],
    [0.52, { poy: 0.03, plx: -4, spx: -14, tp: -4, spz: 8, spy: -22, plz: 0, ll: [14, 6, 0, 52, 40, 0], rl: [-12, 6, 0, 64, 40, 0], la: [80, 50, 0, 30], hdx: -18, mouth: 0.8 }],
    [0.78, { poy: 0.04, plx: -9, spx: -24, tp: -8, spz: 0, spy: -8, ll: [-18, 6, 0, 56, 40, 0], rl: [46, 6, 0, 74, 40, 0], la: [86, 30, 0, 40], hdx: -26, mouth: 1 }],
    [1.0, { poy: 0.02, plx: 12, spx: 28, tp: 8, spy: 0, spz: 0, ll: [28, 5, 0, 42, 30, 0], rl: [32, 5, 0, 54, 30, 0], la: [60, 30, 0, 40], hdx: 4, mouth: 1 }],
    [1.25, { poy: 0.0, spx: 14, ...hangLegs, la: [160, 14, 0, 20], ra: [160, 14, 0, 20], hdx: -8 }],
    [1.5, { poy: 0.0, spx: 8, la: [140, 14, 0, 30], ra: [140, 14, 0, 30] }],
    ...LAND,
  ],
  // turns 180 in the air (the sim rotates the body), jams it backwards over the shoulder
  reverse: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.36, { ...AIR, poy: 0.02, plx: 4, spx: 8, tp: 0, ll: [48, 5, 0, 82, 35, 0], rl: [52, 5, 0, 86, 35, 0], la: [70, 40, 0, 70], hdx: -10, mouth: 0.4 }],
    [0.78, { poy: 0.04, plx: -6, spx: -16, tp: -6, ll: [24, 5, 0, 60, 40, 0], rl: [8, 5, 0, 78, 40, 0], la: [90, 60, 0, 40], hdx: -14, hdy: -30, mouth: 0.8 }],
    [1.0, { poy: 0.04, plx: -10, spx: -26, tp: -12, ll: [38, 8, 0, 44, 40, 0], rl: [46, 8, 0, 60, 40, 0], la: [104, 38, 0, 30], hdx: -22, hdy: -40, mouth: 1 }],
    [1.3, { poy: 0.0, plx: -2, spx: -10, tp: -4, ll: [30, 6, 0, 40, 35, 0], rl: [26, 6, 0, 52, 35, 0], la: [90, 40, 0, 40], ra: [70, 30, 0, 40], hdy: 0, hdx: -10 }],
    [1.6, { poy: 0.0, spx: 0, ll: [14, 4, 0, 26, 30, 0], rl: [10, 4, 0, 32, 30, 0], la: [60, 30, 0, 40], ra: [50, 24, 0, 40] }],
    ...LAND,
  ],
  // full 360 with the ball tucked in both hands, legs tucked tight, then unfold into a two-hand slam
  spin360: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.32, { ...AIR, poy: 0.0, plx: 18, spx: 30, tp: 2, ll: [96, 6, 0, 128, 40, 0], rl: [100, 6, 0, 130, 40, 0], hdx: -4, mouth: 0.3 }],
    [0.84, { poy: -0.01, plx: 16, spx: 28, tp: 2, ll: [92, 6, 0, 126, 40, 0], rl: [96, 6, 0, 128, 40, 0], hdx: -6 }],
    [0.93, { poy: 0.03, plx: 4, spx: 0, tp: -2, ll: [44, 5, 0, 76, 40, 0], rl: [36, 5, 0, 82, 40, 0], hdx: -16, mouth: 0.7 }],
    [1.0, { poy: 0.03, plx: 8, spx: 20, tp: 6, ll: [12, 4, 0, 44, 40, 0], rl: [4, 4, 0, 58, 40, 0], hdx: 2, mouth: 1 }],
    [1.4, { poy: 0.0, spx: 8, ll: [14, 4, 0, 30, 30, 0], rl: [10, 4, 0, 36, 30, 0], la: [90, 14, 0, 50], ra: [90, 14, 0, 50] }],
    ...LAND,
  ],
  // legs split, the ball whipped between them front to back, caught and slammed one-handed
  btl: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.3, { ...AIR, poy: 0.04, plx: 14, spx: 34, tp: 4, ll: [78, 14, 0, 28, 30, 0], rl: [-46, 12, 0, 44, 30, 0], la: [80, 60, 0, 30], hdx: -16, mouth: 0.5 }],
    [0.5, { poy: 0.06, plx: 18, spx: 44, tp: 8, ll: [92, 18, 0, 20, 30, 0], rl: [-58, 16, 0, 34, 30, 0], la: [100, 64, 0, 20], hdx: -8, mouth: 0.7 }],
    [0.72, { poy: 0.05, plx: 6, spx: 16, tp: 0, ll: [52, 10, 0, 56, 35, 0], rl: [-20, 10, 0, 66, 35, 0], la: [70, 50, 0, 40], hdx: -18, mouth: 0.6 }],
    [1.0, { poy: 0.03, plx: 10, spx: 24, tp: 8, ll: [12, 5, 0, 50, 40, 0], rl: [-4, 5, 0, 66, 40, 0], la: [50, 30, 0, 50], hdx: 4, mouth: 1 }],
    [1.25, { poy: 0.0, spx: 10, la: [140, 14, 0, 30], ra: [140, 14, 0, 30], ...hangLegs }],
    [1.5, { poy: 0.0, spx: 6, la: [120, 14, 0, 30], ra: [120, 14, 0, 30] }],
    ...LAND,
  ],
  // ball dragged down the back with the body arched and the knees kicked up, then whipped over
  backscratch: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.3, { ...AIR, poy: 0.03, plx: 2, spx: -6, tp: -2, ll: [40, 5, 0, 90, 35, 0], rl: [36, 5, 0, 96, 35, 0], la: [120, 30, 0, 30], hdx: -20, mouth: 0.4 }],
    [0.5, { poy: 0.05, plx: -6, spx: -16, tp: -6, ll: [10, 5, 0, 82, 40, 0], rl: [-6, 5, 0, 100, 40, 0], la: [150, 20, 0, 24], hdx: -26, mouth: 0.7 }],
    [0.74, { poy: 0.05, plx: -14, spx: -36, tp: -14, ll: [-30, 5, 0, 118, 40, 0], rl: [-36, 5, 0, 126, 40, 0], la: [140, 24, 0, 20], hdx: -32, mouth: 1 }],
    [1.0, { poy: 0.02, plx: 10, spx: 28, tp: 10, ll: [26, 5, 0, 62, 30, 0], rl: [16, 5, 0, 76, 30, 0], la: [60, 40, 0, 50], hdx: 4, mouth: 1 }],
    [1.25, { poy: 0.0, spx: 10, ...hangLegs, la: [160, 14, 0, 20], ra: [160, 14, 0, 20] }],
    [1.5, { poy: 0.0, spx: 6, la: [120, 14, 0, 30], ra: [120, 14, 0, 30] }],
    ...LAND,
  ],
  // ball rocked from the hip up past the face like a baby, then thrown down
  cradle: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.42, { ...AIR, poy: 0.02, plx: 4, spx: 14, tp: 2, spy: 20, spz: -8, ll: [66, 6, 0, 104, 35, 0], rl: [56, 6, 0, 100, 35, 0], la: [90, 60, 0, 30], hdx: -8, hdy: -14, mouth: 0.3 }],
    [0.7, { poy: 0.04, plx: -2, spx: -6, tp: -2, spy: 28, spz: -10, ll: [30, 6, 0, 72, 40, 0], rl: [22, 6, 0, 86, 40, 0], la: [100, 50, 0, 30], hdx: -18, hdy: -10, mouth: 0.6 }],
    [1.0, { poy: 0.02, plx: 10, spx: 26, tp: 8, spy: 0, spz: 0, ll: [10, 5, 0, 56, 40, 0], rl: [0, 5, 0, 70, 40, 0], la: [60, 40, 0, 40], hdx: 4, mouth: 1 }],
    [1.25, { poy: 0.0, spx: 12, ...hangLegs, la: [160, 14, 0, 20], ra: [160, 14, 0, 20] }],
    [1.5, { poy: 0.0, spx: 6, la: [120, 14, 0, 30], ra: [120, 14, 0, 30] }],
    ...LAND,
  ],
  // two-hand pump up, down, up again, then slam; the legs pedal along
  doublepump: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.24, { ...AIR, poy: 0.02, plx: 6, spx: 4, tp: 0, ll: [68, 5, 0, 112, 35, 0], rl: [72, 5, 0, 118, 35, 0], hdx: -12, mouth: 0.3 }],
    [0.47, { poy: 0.04, plx: 6, spx: 16, tp: 5, ll: [14, 4, 0, 38, 40, 0], rl: [4, 4, 0, 46, 40, 0], hdx: -6, mouth: 0.4 }],
    [0.69, { poy: 0.05, plx: -4, spx: -10, tp: -3, ll: [56, 5, 0, 102, 35, 0], rl: [60, 5, 0, 108, 35, 0], hdx: -22, mouth: 0.7 }],
    [1.0, { poy: 0.02, plx: 8, spx: 28, tp: 8, ll: [8, 4, 0, 58, 40, 0], rl: [-4, 4, 0, 70, 40, 0], hdx: 4, mouth: 1 }],
    [1.25, { poy: 0.0, spx: 12, ...hangLegs, la: [165, 14, 0, 20], ra: [165, 14, 0, 20] }],
    [1.5, { poy: 0.0, spx: 6, la: [140, 14, 0, 30], ra: [140, 14, 0, 30] }],
    ...LAND,
  ],
  // alley-oop: stretch for the lob, catch it high with both hands, ram it through
  oopSlam: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.34, { ...AIR, poy: 0.05, plx: -4, spx: -8, tp: -3, ll: [12, 5, 0, 32, 42, 0], rl: [-6, 5, 0, 44, 42, 0], hdx: -26, mouth: 0.5, la: [170, 14, 0, 6], ra: [170, 14, 0, 6] }],
    [0.52, { poy: 0.06, plx: -6, spx: -12, tp: -4, ll: [8, 5, 0, 38, 42, 0], rl: [-10, 5, 0, 54, 42, 0], hdx: -28, mouth: 0.8 }],
    [0.8, { poy: 0.06, plx: -8, spx: -20, tp: -6, ll: [-6, 5, 0, 60, 42, 0], rl: [-20, 5, 0, 80, 42, 0], hdx: -28, mouth: 0.9 }],
    [1.0, { poy: 0.03, plx: 10, spx: 28, tp: 9, ll: [20, 5, 0, 38, 40, 0], rl: [8, 5, 0, 54, 40, 0], hdx: 4, mouth: 1 }],
    [1.25, { poy: 0.0, spx: 14, ...hangLegs, la: [165, 14, 0, 20], ra: [165, 14, 0, 20] }],
    [1.5, { poy: 0.0, spx: 6, la: [140, 14, 0, 30], ra: [140, 14, 0, 30] }],
    ...LAND,
  ],
  // alley-oop windmill: catch, swing it around, slam
  oopWind: [
    [0.0, CROUCH], [0.14, PUSH],
    [0.4, { ...AIR, poy: 0.05, plx: -4, spx: -8, tp: -3, ll: [14, 5, 0, 34, 42, 0], rl: [-4, 5, 0, 46, 42, 0], hdx: -26, mouth: 0.5, la: [170, 14, 0, 6], ra: [170, 14, 0, 6] }],
    [0.66, { poy: 0.05, plx: 0, spx: -8, tp: -2, spz: 12, spy: -24, ll: [50, 6, 0, 76, 40, 0], rl: [-10, 6, 0, 62, 40, 0], la: [80, 60, 0, 30], hdx: -18, mouth: 0.8 }],
    [0.84, { poy: 0.06, plx: -8, spx: -26, tp: -9, spz: 2, spy: -10, ll: [-14, 6, 0, 52, 40, 0], rl: [44, 6, 0, 76, 40, 0], la: [90, 30, 0, 40], hdx: -28, mouth: 1 }],
    [1.0, { poy: 0.03, plx: 12, spx: 28, tp: 9, spy: 0, spz: 0, ll: [26, 5, 0, 42, 40, 0], rl: [28, 5, 0, 56, 40, 0], la: [60, 30, 0, 40], hdx: 4, mouth: 1 }],
    [1.25, { poy: 0.0, spx: 14, ...hangLegs, la: [165, 14, 0, 20], ra: [165, 14, 0, 20] }],
    [1.5, { poy: 0.0, spx: 6, la: [140, 14, 0, 30], ra: [140, 14, 0, 30] }],
    ...LAND,
  ],
};

const TRACKS = {};
for (const id of Object.keys(DUNKS)) TRACKS[id] = ftrack(DUNKS[id].slam, KEYS[id]);

// grip presets mixed over the dunk: hand cups/pulls the ball early and goes on top for the slam
const _g = { sh: 0, side: 0, up: 0, back: 0, off: 0, aim: 0 };
function gripMix(a, b, k) {
  _g.sh = a.sh + (b.sh - a.sh) * k; _g.side = a.side + (b.side - a.side) * k; _g.up = a.up + (b.up - a.up) * k;
  _g.back = a.back + (b.back - a.back) * k; _g.off = 0; _g.aim = a.aim + (b.aim - a.aim) * k;
  return _g;
}
const HOLD_TOP = { sh: 0.3, side: 0.8, up: 0.8, back: 0.25, off: 0, aim: 0.7 };
const EARLY = { tomahawk: GRIP.back, backscratch: GRIP.back, cradle: GRIP.under, btl: GRIP.under, windmill: GRIP.side };

const POLE_DEF = [0.7, -1, -0.3];
const POLES = { backscratch: [0.5, 0.5, -0.9], tomahawk: [0.8, 0.5, -0.5] };

export function dunkPose(M, P, dt, now) {
  let id = P.dunkId;
  if (!DUNKS[id]) id = 'slam2';                    // unknown id: fall back to the plain slam
  const def = DUNKS[id];
  const c = M.cur;
  const p = clamp(P.phase, 0, 1);
  sampleTrack(TRACKS[id], p, c);
  const bm = P.ballMode | 0;
  // left-handed carry => mirror the right-handed pose
  const mirror = (bm === 3) || (bm === 0 && M.mem.dunkLeft);
  if (bm === 3) M.mem.dunkLeft = true; else if (bm === 2 || bm === 1 || bm === 4) M.mem.dunkLeft = false;
  if (mirror && !def.twoHand) mirrorPose(c);
  const k = Math.min(1, p / def.slam);
  if (bm === 1 || bm === 4) {
    const g = bm === 4 ? GRIP.reach : gripMix(GRIP.hold, HOLD_TOP, sstep((k - 0.6) / 0.4));
    gripBall(M, 0, g, 1); gripBall(M, 1, g, 1);
    setPole(M, 0, 0.8, -0.6, -0.4); setPole(M, 1, 0.8, -0.6, -0.4);
  } else if (bm === 2 || bm === 3) {
    const arm = bm === 3 ? 0 : 1;
    const g = gripMix(EARLY[id] || GRIP.under, GRIP.top, sstep((k - 0.62) / 0.34));
    gripBall(M, arm, g, 1);
    const pole = POLES[id] || POLE_DEF;
    setPole(M, arm, pole[0], pole[1], pole[2]);
    M.arm[arm].rate = 22;
  } else if (def.hang && p >= def.slam - 0.01) {
    // slam is done and the sim hasn't switched to 'hang' yet: reach for the rim in front of us
    const hp = HOOPS[P.x >= 0 ? 0 : 1];
    gripRim(M, hp.x - hp.side * 0.27, hp.y, 0, sstep((p - def.slam) / 0.06));
  }
  c[CH.mouth] = c[CH.mouth] + 0 * now;
}
