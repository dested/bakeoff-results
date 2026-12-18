// Dunk catalogue. Shared by the simulation (ball path, flight) and the character animator (body poses).
//
// Every dunk is an animation timeline phase p in 0..1 (takeoff -> landing). The sim remaps real time onto
// this timeline so that the *slam* key (p = slam) lands exactly when the player's root reaches the height
// needed to put the ball in the rim, however high the jump is.
//
// Ball keys are in BODY-LOCAL coordinates, in units of the player's height H:
//   f = forward (along the body's facing, which includes spin), l = to the body's LEFT, u = up from the feet.
// A right-handed player's dominant hand is on the negative-l side.
// Between keys the ball path is smoothly interpolated (catmull-rom). The ball is considered "in the hands"
// from key 0 until the slam key; after the slam the ball is released and falls through the net.
//
// `spin`   : total extra yaw (radians, +ve = turning toward the player's left) applied smoothly over [spinFrom, spinTo]
// `faceAway`: body faces away from the rim at the slam (reverse jam); sim will rotate the body by PI during flight
// `hang`   : grabs the rim after the slam and hangs (anim 'hang'), then drops
// `need`   : minimum dunk rating (1..10) to be chosen automatically
// `show`   : spectacle points 1..5 (used for replay / crowd / calls)

export const DUNKS = {
  slam2: {
    id: 'slam2', name: 'POWER SLAM', call: 'POWER SLAM', need: 1, show: 1, hang: true, hangTime: 0.55,
    twoHand: true, slam: 0.5, spin: 0, faceAway: false,
    keys: [[0, 0.26, 0, 0.78], [0.3, 0.16, 0, 1.28], [0.44, 0.2, 0, 1.4], [0.5, 0.3, 0, 1.22]],
    desc: 'Both hands. Ball swings up past the head, hammered straight down. Hangs on the rim.',
  },
  tomahawk: {
    id: 'tomahawk', name: 'TOMAHAWK', call: 'TOMAHAWK', need: 3, show: 2, hang: true, hangTime: 0.6,
    twoHand: false, slam: 0.52, spin: 0, faceAway: false,
    keys: [[0, 0.26, -0.1, 0.8], [0.28, 0.0, -0.12, 1.44], [0.44, -0.16, -0.1, 1.44], [0.52, 0.34, -0.08, 1.14]],
    desc: 'One hand. Cocks the ball back behind the head with the arm bent, then chops it down. Legs trail.',
  },
  windmill: {
    id: 'windmill', name: 'WINDMILL', call: 'WINDMILL', need: 6, show: 3, hang: true, hangTime: 0.5,
    twoHand: false, slam: 0.56, spin: 0, faceAway: false,
    keys: [[0, 0.3, -0.05, 0.7], [0.14, 0.1, -0.5, 0.42], [0.28, -0.3, -0.42, 1.0], [0.42, -0.12, -0.12, 1.44], [0.56, 0.36, -0.08, 1.1]],
    desc: 'Ball sweeps a full vertical circle beside the body (low front -> side -> behind -> over the top -> slam).',
  },
  reverse: {
    id: 'reverse', name: 'REVERSE JAM', call: 'REVERSE JAM', need: 5, show: 3, hang: false, hangTime: 0,
    twoHand: false, slam: 0.55, spin: Math.PI, spinFrom: 0.1, spinTo: 0.5, faceAway: true,
    keys: [[0, 0.26, -0.05, 0.8], [0.3, 0.1, -0.15, 1.35], [0.45, -0.1, -0.12, 1.44], [0.55, -0.3, -0.1, 1.18]],
    desc: 'Turns 180 degrees in the air and throws it down backwards over the shoulder, back to the rim.',
  },
  spin360: {
    id: 'spin360', name: '360 SPIN', call: '360 SPIN', need: 7, show: 4, hang: false, hangTime: 0,
    twoHand: true, slam: 0.62, spin: Math.PI * 2, spinFrom: 0.08, spinTo: 0.55, faceAway: false,
    keys: [[0, 0.26, 0, 0.8], [0.3, 0.2, 0, 1.0], [0.5, 0.2, 0, 1.2], [0.62, 0.32, 0, 1.2]],
    desc: 'Full 360 spin with the ball tucked in both hands, then a two-hand slam. Legs tucked tight while spinning.',
  },
  btl: {
    id: 'btl', name: 'BETWEEN THE LEGS', call: 'BETWEEN THE LEGS', need: 8, show: 4, hang: false, hangTime: 0,
    twoHand: false, slam: 0.58, spin: 0, faceAway: false,
    keys: [[0, 0.28, 0, 0.8], [0.16, 0.24, 0.05, 0.5], [0.28, 0.02, 0.0, 0.38], [0.4, 0.12, -0.18, 0.85], [0.58, 0.34, -0.08, 1.2]],
    desc: 'Legs split wide, ball whipped between them from front to back/side, caught and slammed one-handed.',
  },
  backscratch: {
    id: 'backscratch', name: 'BACKSCRATCHER', call: 'BACKSCRATCHER', need: 8, show: 4, hang: true, hangTime: 0.45,
    twoHand: false, slam: 0.56, spin: 0, faceAway: false,
    keys: [[0, 0.26, -0.05, 0.8], [0.26, -0.02, -0.1, 1.44], [0.4, -0.22, -0.05, 1.08], [0.56, 0.32, -0.05, 1.2]],
    desc: 'Ball dragged down behind the back (body arched, knees kicked up), then whipped up and over for the slam.',
  },
  cradle: {
    id: 'cradle', name: 'ROCK THE CRADLE', call: 'ROCK THE CRADLE', need: 6, show: 3, hang: true, hangTime: 0.5,
    twoHand: false, slam: 0.54, spin: 0, faceAway: false,
    keys: [[0, 0.28, -0.1, 0.8], [0.22, 0.2, 0.3, 0.72], [0.38, 0.1, 0.36, 1.2], [0.54, 0.3, 0.0, 1.26]],
    desc: 'Ball cradled in one arm, rocked from the hip up past the face like a baby, then thrown down.',
  },
  doublepump: {
    id: 'doublepump', name: 'DOUBLE PUMP', call: 'DOUBLE PUMP', need: 5, show: 3, hang: true, hangTime: 0.5,
    twoHand: true, slam: 0.58, spin: 0, faceAway: false,
    keys: [[0, 0.24, 0, 0.8], [0.14, 0.18, 0, 1.32], [0.27, 0.22, 0, 1.0], [0.4, 0.16, 0, 1.42], [0.58, 0.3, 0, 1.2]],
    desc: 'Two-hand pump up, down, up again, then a powerful slam.',
  },
  // Alley-oop finishes: ball arrives by air; the sim snaps the ball into the hands at `catch` and the body
  // finishes with the given style. keys[0] is the catch pose (ball overhead).
  oopSlam: {
    id: 'oopSlam', name: 'ALLEY-OOP', call: 'ALLEY-OOP', need: 1, show: 4, hang: true, hangTime: 0.6,
    twoHand: true, slam: 0.58, catch: 0.3, spin: 0, faceAway: false, oop: true,
    keys: [[0.3, 0.2, 0, 1.42], [0.44, 0.1, 0, 1.44], [0.58, 0.3, 0, 1.2]],
    desc: 'Catches the lob with both hands high above the rim and rams it through.',
  },
  oopWind: {
    id: 'oopWind', name: 'OOP WINDMILL', call: 'ALLEY-OOP WINDMILL', need: 6, show: 5, hang: true, hangTime: 0.6,
    twoHand: false, slam: 0.62, catch: 0.28, spin: 0, faceAway: false, oop: true,
    keys: [[0.28, 0.2, -0.05, 1.44], [0.4, -0.3, -0.35, 1.1], [0.5, -0.1, -0.1, 1.44], [0.62, 0.36, -0.08, 1.12]],
    desc: 'Catches the lob, swings it around in a windmill and slams.',
  },
};

export const DUNK_IDS = Object.keys(DUNKS);
export const NORMAL_DUNKS = DUNK_IDS.filter((k) => !DUNKS[k].oop);

// Smooth ball-path sample: returns [f, l, u] in body-local units of H for timeline phase p.
export function sampleDunkBall(def, p, out = [0, 0, 0]) {
  const k = def.keys;
  if (p <= k[0][0]) { out[0] = k[0][1]; out[1] = k[0][2]; out[2] = k[0][3]; return out; }
  const last = k[k.length - 1];
  if (p >= last[0]) { out[0] = last[1]; out[1] = last[2]; out[2] = last[3]; return out; }
  let i = 0;
  while (i < k.length - 2 && p > k[i + 1][0]) i++;
  const a = k[i], b = k[i + 1];
  const p0 = k[Math.max(0, i - 1)], p3 = k[Math.min(k.length - 1, i + 2)];
  const t = (p - a[0]) / (b[0] - a[0]);
  const t2 = t * t, t3 = t2 * t;
  for (let c = 1; c <= 3; c++) {
    const m1 = 0.5 * (b[c] - p0[c]), m2 = 0.5 * (p3[c] - a[c]);
    out[c - 1] = (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * b[c] + (t3 - t2) * m2;
  }
  return out;
}

// Body spin offset (radians) at timeline phase p.
export function dunkSpinAt(def, p) {
  if (!def.spin) return 0;
  const a = def.spinFrom ?? 0, b = def.spinTo ?? def.slam;
  if (p <= a) return 0;
  if (p >= b) return def.spin;
  const t = (p - a) / (b - a);
  return def.spin * (t * t * (3 - 2 * t));
}
