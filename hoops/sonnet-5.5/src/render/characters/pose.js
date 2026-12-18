// Pose channels, authoring sugar and keyframe tracks.
//
// A pose is a Float32Array of NCH channels. Angles are stored in radians, lengths in H units (H = player height).
// Arms/legs use a direction + twist parameterisation (see apply.js):
//   upper limb direction d = (s*sin(sw)*sin(az), -cos(sw), sin(sw)*cos(az))   s = +1 left, -1 right
//   sw : swing from hanging-down (0) via horizontal (90) to straight up (180); may be negative = swung backwards
//   az : which way the limb swings: 0 forward, 90 outward (away from the body centre), 180 backward, -90 across the body
//   tw : twist about the limb axis (mirrored for the right side so the same numbers mean the same pose)
//   el : elbow flexion (forearm swings forward) / kn : knee flexion (shin swings backward)
//   wf/wd/wr : wrist flex (palm side +) / deviation / roll
// Everything authored for the left side with these definitions is mirrored automatically on the right.

const NAMES = [];
export const CH = {};
const def = (n) => { CH[n] = NAMES.length; NAMES.push(n); };

// body (whole-body tilt about the feet, plus offset in H units)
['tp', 'tr', 'ty', 'bx', 'by', 'bz'].forEach(def);
// pelvis rotation (pitch fwd+, yaw, roll) and offset
['plx', 'ply', 'plz', 'pox', 'poy', 'poz'].forEach(def);
// spine, head
['spx', 'spy', 'spz', 'hdx', 'hdy', 'hdz'].forEach(def);
['mouth', 'shrug', 'brow'].forEach(def);
for (const S of ['L', 'R']) {
  ['sw', 'az', 'tw', 'el', 'wf', 'wd', 'wr'].forEach((n) => def(S + n));
}
for (const S of ['L', 'R']) {
  ['hs', 'ha', 'ht', 'kn', 'ax', 'ar', 'fx', 'fy', 'fz', 'fw', 'fp'].forEach((n) => def(S + n));
}
export const NCH = NAMES.length;
export const CH_NAMES = NAMES;

const LINEAR = new Set(['bx', 'by', 'bz', 'pox', 'poy', 'poz', 'mouth', 'shrug', 'brow']);
for (const S of ['L', 'R']) for (const n of ['fx', 'fy', 'fz', 'fw']) LINEAR.add(S + n);
export const IS_ANGLE = new Uint8Array(NCH);
NAMES.forEach((n, i) => { IS_ANGLE[i] = LINEAR.has(n) ? 0 : 1; });
const D2R = Math.PI / 180;

// Arm / leg groups for sugar
const ARM = ['sw', 'az', 'tw', 'el', 'wf', 'wd', 'wr'];
const LEG = ['hs', 'ha', 'ht', 'kn', 'ax', 'ar'];
const FOOT = ['fx', 'fy', 'fz', 'fw', 'fp']; // fx outward(+), fy ankle height, fz forward, fw ik weight, fp foot pitch (deg, toe down +)

/**
 * Write a spec into a pose array. Angles in DEGREES. Spec keys:
 *   any channel name (e.g. spx: 10, tp: -5), la/ra: [sw,az,tw,el,wf,wd,wr], arms: same for both,
 *   ll/rl: [hs,ha,ht,kn,ax,ar], legs: both, lf/rf: [fx,fy,fz,fw,fp] foot IK targets, feet: both (fx mirrored automatically).
 * A `null`/undefined entry inside an array leaves that channel untouched.
 */
export function writeSpec(pose, spec) {
  const setCh = (name, v) => { const i = CH[name]; if (v == null) return; pose[i] = IS_ANGLE[i] ? v * D2R : v; };
  for (const k in spec) {
    const v = spec[k];
    if (k === 'la' || k === 'ra' || k === 'arms') {
      for (const S of (k === 'arms' ? ['L', 'R'] : [k === 'la' ? 'L' : 'R'])) for (let i = 0; i < v.length; i++) setCh(S + ARM[i], v[i]);
    } else if (k === 'll' || k === 'rl' || k === 'legs') {
      for (const S of (k === 'legs' ? ['L', 'R'] : [k === 'll' ? 'L' : 'R'])) for (let i = 0; i < v.length; i++) setCh(S + LEG[i], v[i]);
    } else if (k === 'lf' || k === 'rf' || k === 'feet') {
      for (const S of (k === 'feet' ? ['L', 'R'] : [k === 'lf' ? 'L' : 'R'])) for (let i = 0; i < v.length; i++) setCh(S + FOOT[i], v[i]);
    } else if (CH[k] !== undefined) {
      setCh(k, v);
    } else if (k !== 'hold') {
      throw new Error('unknown pose key ' + k);
    }
  }
  return pose;
}

export function makePose(spec, base) {
  const p = new Float32Array(NCH);
  if (base) p.set(base);
  if (spec) writeSpec(p, spec);
  return p;
}

/** The relaxed standing pose every track starts from. */
export const NEUTRAL = makePose({
  arms: [8, 4, 0, 14, 0, 0, 0],
  legs: [0, 4, 0, 0, 0, 0],
  feet: [null, 0.045, 0, 0, 0],
});

export function copyPose(dst, src) { dst.set(src); return dst; }

// ------------------------------------------------------------------------------------------------------------
// Tracks: keyframes [[t, spec], ...]; unspecified channels carry over from the previous key.
// Interpolation is monotone cubic Hermite (no overshoot between keys, eases into extremes).
export function makeTrack(keys, opts = {}) {
  const n = keys.length;
  const t = new Float32Array(n);
  const v = [];
  let prev = opts.base ? Float32Array.from(opts.base) : Float32Array.from(NEUTRAL);
  for (let i = 0; i < n; i++) {
    const p = Float32Array.from(prev);
    writeSpec(p, keys[i][1]);
    t[i] = keys[i][0]; v.push(p); prev = p;
  }
  // per-channel tangents
  const m = v.map(() => new Float32Array(NCH));
  const ten = opts.tension ?? 0.9;
  for (let i = 1; i < n - 1; i++) {
    const hold = keys[i][1].hold;
    for (let c = 0; c < NCH; c++) {
      if (hold) { m[i][c] = 0; continue; }
      const d0 = (v[i][c] - v[i - 1][c]) / (t[i] - t[i - 1]);
      const d1 = (v[i + 1][c] - v[i][c]) / (t[i + 1] - t[i]);
      m[i][c] = d0 * d1 <= 0 ? 0 : ten * 2 * d0 * d1 / (d0 + d1);   // harmonic mean => monotone
    }
  }
  return { t, v, m, n, loop: !!opts.loop, period: opts.loop ? (opts.period ?? t[n - 1]) : 0 };
}

/** Sample a track at time x (phase or seconds). Writes into out (Float32Array NCH). */
export function sampleTrack(tr, x, out) {
  const { t, v, m, n } = tr;
  if (tr.loop) { const P = tr.period; x = x - Math.floor(x / P) * P; }
  if (x <= t[0]) { out.set(v[0]); return out; }
  if (x >= t[n - 1]) { out.set(v[n - 1]); return out; }
  let i = 0;
  while (i < n - 2 && x > t[i + 1]) i++;
  const h = t[i + 1] - t[i], s = (x - t[i]) / h, s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  const a = v[i], b = v[i + 1], ma = m[i], mb = m[i + 1];
  for (let c = 0; c < NCH; c++) out[c] = h00 * a[c] + h10 * h * ma[c] + h01 * b[c] + h11 * h * mb[c];
  return out;
}

export function lerpPose(out, a, b, k) {
  for (let i = 0; i < NCH; i++) out[i] = a[i] + (b[i] - a[i]) * k;
  return out;
}

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sstep = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
export const lerp = (a, b, k) => a + (b - a) * k;
/** smooth bump: 0 outside [a,d], 1 inside [b,c] */
export const bump = (x, a, b, c, d) => sstep((x - a) / (b - a)) * (1 - sstep((x - c) / (d - c)));
