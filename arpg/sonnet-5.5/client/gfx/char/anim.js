// Pose evaluation for character animations. A "pose" is a flat Float32Array of channels (see CH_NAMES).
// Everything here is allocation-free at runtime (keyframes are compiled once at module load).
import { S_1H, S_2H, S_BOW, S_XBOW, S_STAFF, S_WAND } from './weapons.js';

export const CH_NAMES = ['rx', 'ry', 'rz', 'rr', 'lx', 'ly', 'lz', 'lr', 'gl', 'gr', 'dr', 'ty', 'tp', 'tr', 'hy', 'hz', 'hw',
  'ay', 'ap', 'ar', 'oy', 'oz', 'l0', 'l1', 'z0', 'z1', 'gc', 'sw', 'rwx', 'rwy', 'rwz', 'lwx', 'lwy', 'lwz', 'hdy', 'hdp', 'hdr', 'rpd', 'lpd'];
export const CH = {};
CH_NAMES.forEach((n, i) => { CH[n] = i; });
export const NCH = CH_NAMES.length;
// rx..rz right hand target (torso space), rr roll (only when the hand holds nothing); lx..lr left hand;
// rw*/lw*: desired direction of the held item's main (Y) axis, torso space (forearm roll is solved to match);
// gl: left hand follows weapon 2nd grip (0..1); gr: right hand follows the bow string; dr: bow draw (0..1);
// ty,tp,tr torso yaw/pitch/roll; hy,hz hips offset; hw hips yaw; ay,ap,ar rig yaw/pitch/roll; oy,oz rig offset;
// l0,l1 leg stance pitch (R,L); z0,z1 leg splay; gc: legs compensate hips height (ground contact); sw: arm swing weight (run).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const eIn = (x) => x * x;
const TAU = Math.PI * 2;

function ease(e, u) { return e === 1 ? u * u : e === 2 ? 1 - (1 - u) * (1 - u) : e === 3 ? u : u * u * (3 - 2 * u); }

function compile(frames) {
  return frames.map((f) => {
    const v = new Float32Array(NCH).fill(NaN);
    for (const k in f[2]) { if (!(k in CH)) throw new Error('bad channel ' + k); v[CH[k]] = f[2][k]; }
    return { p: f[0], e: f[1], v };
  });
}

function evalKF(out, kf, p, stance) {
  let i = 0;
  while (i < kf.length - 2 && p >= kf[i + 1].p) i++;
  const a = kf[i], b = kf[i + 1];
  let u = (p - a.p) / (b.p - a.p);
  u = ease(b.e, clamp(u, 0, 1));
  for (let c = 0; c < NCH; c++) {
    let va = a.v[c], vb = b.v[c];
    if (va !== va) va = stance[c];
    if (vb !== vb) vb = stance[c];
    out[c] = va + (vb - va) * u;
  }
}

// ------------------------------------------------------------------ keyframe tables (right-hand weapon, torso-space targets)
// [p, ease(0 smooth,1 in,2 out,3 linear), {channels}] ; unspecified channels fall back to the stance.
const K = {};
K.attack = compile([
  [0, 0, {}],
  [0.36, 2, { rx: -0.52, ry: 0.84, rz: -0.14, rwx: -0.3, rwy: 1, rwz: -0.45, ty: -0.6, tp: -0.14, hy: -0.02, l0: 0.25, l1: -0.15 }],
  [0.6, 1, { rx: 0.0, ry: 0.3, rz: 0.52, rwx: 0.1, rwy: -0.4, rwz: 1, ty: 0.55, tp: 0.3, hy: -0.07, l0: 0.3, l1: -0.4, lx: 0.45, ly: 0.35, lz: -0.05 }],
  [0.78, 2, { rx: 0.22, ry: 0.0, rz: 0.45, rwx: 0.8, rwy: -0.7, rwz: 0.35, ty: 0.7, tp: 0.34, hy: -0.07, l0: 0.3, l1: -0.4, lx: 0.45, ly: 0.35, lz: -0.05 }],
  [1.0, 0, {}],
]);
K.attack2 = compile([
  [0, 0, {}],
  [0.36, 2, { rx: 0.2, ry: 0.25, rz: 0.3, rwx: 0.9, rwy: 0.2, rwz: 0.6, ty: 0.65, tp: 0.08, hy: -0.03, l0: -0.15, l1: 0.25 }],
  [0.6, 1, { rx: -0.58, ry: 0.5, rz: 0.42, rwx: -0.9, rwy: -0.1, rwz: 0.5, ty: -0.65, tp: 0.15, hy: -0.06, l0: -0.35, l1: 0.3, lx: 0.45, ly: 0.2, lz: 0.0 }],
  [0.78, 2, { rx: -0.62, ry: 0.5, rz: 0.25, rwx: -1, rwy: -0.2, rwz: -0.1, ty: -0.8, tp: 0.15, hy: -0.06, l0: -0.35, l1: 0.3, lx: 0.45, ly: 0.2, lz: 0.0 }],
  [1.0, 0, {}],
]);
K.slam = compile([
  [0, 0, {}],
  [0.42, 2, { rx: -0.2, ry: 1.0, rz: -0.12, rwx: 0, rwy: 1, rwz: -0.6, tp: -0.38, l0: 0.2, l1: -0.2, ly: 0.9, lx: 0.3, lz: -0.05 }],
  [0.6, 1, { rx: -0.14, ry: 0.15, rz: 0.52, rwx: 0, rwy: -0.9, rwz: 0.7, tp: 0.6, hy: -0.12, l0: -0.35, l1: 0.35, ly: 0.2, lz: 0.3, lx: 0.3 }],
  [0.84, 3, { rx: -0.14, ry: 0.15, rz: 0.52, rwx: 0, rwy: -0.9, rwz: 0.7, tp: 0.6, hy: -0.12, l0: -0.35, l1: 0.35, ly: 0.2, lz: 0.3, lx: 0.3 }],
  [1.0, 0, {}],
]);
K.dash = compile([
  [0, 0, {}],
  [0.3, 2, { rx: -0.4, ry: 0.3, rz: -0.15, rwx: 0, rwy: 0.5, rwz: -0.8, tp: 0.15, hy: -0.08, l0: 0.4, l1: -0.3, lx: 0.4, ly: 0.2, lz: 0.1 }],
  [0.55, 1, { rx: -0.2, ry: 0.42, rz: 0.52, rwx: 0, rwy: 0.1, rwz: 1, tp: 0.6, hy: -0.12, l0: -0.65, l1: 0.7, lx: 0.4, ly: 0.2, lz: -0.2, ty: 0.15 }],
  [0.85, 3, { rx: -0.2, ry: 0.42, rz: 0.52, rwx: 0, rwy: 0.1, rwz: 1, tp: 0.6, hy: -0.12, l0: -0.65, l1: 0.7, lx: 0.4, ly: 0.2, lz: -0.2, ty: 0.15 }],
  [1.0, 0, {}],
]);
K.buff = compile([
  [0, 0, {}],
  [0.3, 2, { rx: -0.42, ry: 1.0, rz: 0.1, rwx: 0, rwy: 1, rwz: 0, lx: 0.42, ly: 1.0, lz: 0.1, lwx: 0, lwy: 1, lwz: 0, tp: -0.22, gl: 0, gr: 0, hy: -0.03 }],
  [0.85, 3, { rx: -0.46, ry: 1.04, rz: 0.1, rwx: 0, rwy: 1, rwz: 0, lx: 0.46, ly: 1.04, lz: 0.1, lwx: 0, lwy: 1, lwz: 0, tp: -0.26, gl: 0, gr: 0 }],
  [1.0, 0, {}],
]);
K.hit = compile([
  [0, 0, {}],
  [0.2, 2, { tp: -0.42, tr: 0.18, hy: -0.05, rx: -0.55, ry: 0.3, rz: 0.0, lx: 0.55, ly: 0.3, lz: 0.0, gl: 0, gr: 0, oz: -0.05 }],
  [1.0, 0, {}],
]);
// cast with a staff / wand / generic: raise then thrust
K.cast = compile([
  [0, 0, {}],
  [0.38, 2, { rx: -0.32, ry: 0.95, rz: 0.1, rwx: 0, rwy: 1, rwz: -0.5, tp: -0.14, lx: 0.42, ly: 0.75, lz: 0.2, lwx: 0, lwy: 1, lwz: 0, hy: -0.02 }],
  [0.6, 1, { rx: -0.22, ry: 0.5, rz: 0.55, rwx: 0, rwy: 0.55, rwz: 0.85, tp: 0.26, lx: 0.3, ly: 0.5, lz: 0.5, lwx: 0, lwy: 0.8, lwz: 0.5, hy: -0.04, l1: -0.3, l0: 0.2 }],
  [0.82, 2, { rx: -0.22, ry: 0.5, rz: 0.55, rwx: 0, rwy: 0.55, rwz: 0.85, tp: 0.26, lx: 0.3, ly: 0.5, lz: 0.5, lwx: 0, lwy: 0.8, lwz: 0.5, hy: -0.04, l1: -0.3, l0: 0.2 }],
  [1.0, 0, {}],
]);
K.cast2 = compile([
  [0, 0, {}],
  [0.38, 2, { rx: -0.55, ry: 0.45, rz: 0.1, rwx: -0.8, rwy: 0.6, rwz: 0.2, ty: -0.5, lx: 0.55, ly: 0.55, lz: 0.0, lwx: 0.3, lwy: 1, lwz: 0 }],
  [0.6, 1, { rx: 0.15, ry: 0.55, rz: 0.5, rwx: 0.5, rwy: 0.5, rwz: 0.7, ty: 0.55, tp: 0.12, lx: 0.4, ly: 0.7, lz: 0.4, lwx: 0, lwy: 0.9, lwz: 0.4 }],
  [0.82, 2, { rx: 0.15, ry: 0.55, rz: 0.5, rwx: 0.5, rwy: 0.5, rwz: 0.7, ty: 0.55, tp: 0.12, lx: 0.4, ly: 0.7, lz: 0.4, lwx: 0, lwy: 0.9, lwz: 0.4 }],
  [1.0, 0, {}],
]);
K.xshoot = compile([
  [0, 0, {}],
  [0.3, 2, { rx: -0.2, ry: 0.62, rz: 0.4, tp: -0.04, ty: -0.12, rpd: 0.0, lpd: 0.15 }],
  [0.58, 3, { rx: -0.2, ry: 0.63, rz: 0.4, tp: -0.04, ty: -0.12, rpd: 0.0, lpd: 0.15 }],
  [0.64, 1, { rx: -0.22, ry: 0.58, rz: 0.34, tp: -0.2, ty: -0.12, rpd: 0.0, lpd: 0.15 }],
  [1.0, 0, {}],
]);
K.spinA = compile([
  [0, 0, {}],
  [0.12, 2, { rx: -0.86, ry: 0.5, rz: 0.12, rwx: -1, rwy: 0.05, rwz: 0.25, lx: 0.86, ly: 0.5, lz: 0.1, lwx: 1, lwy: 0, lwz: 0.2, tp: 0.12, hy: -0.04, l0: 0.25, l1: -0.25, z0: -0.2, z1: 0.2, gl: 0 }],
  [0.88, 3, { rx: -0.86, ry: 0.5, rz: 0.12, rwx: -1, rwy: 0.05, rwz: 0.25, lx: 0.86, ly: 0.5, lz: 0.1, lwx: 1, lwy: 0, lwz: 0.2, tp: 0.12, hy: -0.04, l0: 0.25, l1: -0.25, z0: -0.2, z1: 0.2, gl: 0 }],
  [1.0, 0, {}],
]);
K.spin2H = compile([   // two-hand weapons: keep the weapon out in front of the chest, sweeping
  [0, 0, {}],
  [0.12, 2, { rx: -0.45, ry: 0.35, rz: 0.4, rwx: -0.9, rwy: 0.1, rwz: 0.4, tp: 0.12, hy: -0.04, l0: 0.25, l1: -0.25, z0: -0.2, z1: 0.2 }],
  [0.88, 3, { rx: -0.45, ry: 0.35, rz: 0.4, rwx: -0.9, rwy: 0.1, rwz: 0.4, tp: 0.12, hy: -0.04, l0: 0.25, l1: -0.25, z0: -0.2, z1: 0.2 }],
  [1.0, 0, {}],
]);

// ------------------------------------------------------------------ evaluation
// ctx: { style, stance, anim, p (0..1 animT/animDur), t (animT s), dur, id, time, dead }
export function computePose(out, c) {
  const st = c.stance, p = c.p, t = c.t, style = c.style;
  for (let i = 0; i < NCH; i++) out[i] = st[i];
  const a = c.anim;
  const two = style === S_2H || style === S_XBOW;
  switch (a) {
    case 'idle': case 'run': return;
    case 'attack': case 'attack2': {
      if (style === S_BOW) { shootBow(out, c, a === 'attack2' ? 0.8 : 1); return; }
      if (style === S_XBOW) { evalKF(out, K.xshoot, p, st); return; }
      if (style === S_STAFF || style === S_WAND) { evalKF(out, a === 'attack' ? K.cast : K.cast2, p, st); return; }
      evalKF(out, a === 'attack' ? K.attack : K.attack2, p, st);
      if (style === S_2H) { out[CH.tp] += 0.08; out[CH.hy] -= 0.02; }
      if (c.shield) keepShield(out, st);
      return;
    }
    case 'shoot': {
      if (style === S_BOW) { shootBow(out, c, 1); return; }
      if (style === S_XBOW) { evalKF(out, K.xshoot, p, st); return; }
      if (style === S_STAFF || style === S_WAND) { evalKF(out, K.cast, p, st); return; }
      evalKF(out, K.attack, p, st); return;
    }
    case 'cast': {
      if (style === S_BOW) { shootBow(out, c, 1); return; }
      if (style === S_XBOW) { evalKF(out, K.xshoot, p, st); return; }
      evalKF(out, K.cast, p, st); return;
    }
    case 'slam': {
      if (style === S_BOW) { evalKF(out, K.dash, p, st); return; }
      evalKF(out, K.slam, p, st);
      if (c.shield) keepShield(out, st);
      return;
    }
    case 'dash': evalKF(out, K.dash, p, st); if (c.shield) keepShield(out, st); return;
    case 'buff': evalKF(out, K.buff, p, st); return;
    case 'hit': evalKF(out, K.hit, p, st); return;
    case 'spin': {
      evalKF(out, two ? K.spin2H : K.spinA, p, st);
      const rev = Math.max(2, Math.round(c.dur * 3.2));
      out[CH.ay] = TAU * rev * spinCurve(clamp(p, 0, 1));
      return;
    }
    case 'die': die(out, c); return;
    case 'emote_wave': {
      out[CH.sw] = 0;
      const e = smooth(t / 0.25);
      out[CH.rx] += (-0.5 - st[CH.rx]) * e + 0.13 * Math.sin(t * 11) * e;
      out[CH.ry] += (0.98 - st[CH.ry]) * e;
      out[CH.rz] += (0.1 - st[CH.rz]) * e;
      out[CH.rr] = 0.5 * Math.sin(t * 11) * e;
      out[CH.rwx] = 0.35 * Math.sin(t * 11) * e; out[CH.rwy] = 1; out[CH.rwz] = 0.0;
      out[CH.gl] = st[CH.gl] * (1 - e);
      out[CH.tp] += -0.04 * e; out[CH.tr] += 0.05 * e;
      return;
    }
    case 'emote_cheer': {
      const e = smooth(t / 0.2);
      const j = Math.abs(Math.sin(t * 7.5));
      out[CH.sw] = 0;
      out[CH.rx] += (-0.4 - st[CH.rx]) * e; out[CH.ry] += (1.08 - st[CH.ry]) * e; out[CH.rz] += (0.1 - st[CH.rz]) * e;
      out[CH.lx] += (0.4 - st[CH.lx]) * e; out[CH.ly] += (1.08 - st[CH.ly]) * e; out[CH.lz] += (0.1 - st[CH.lz]) * e;
      out[CH.rwx] = 0; out[CH.rwy] = 1; out[CH.rwz] = 0.0; out[CH.lwx] = 0; out[CH.lwy] = 1; out[CH.lwz] = 0.0;
      out[CH.gl] = 0; out[CH.gr] = 0; out[CH.dr] = 0;
      out[CH.tp] += -0.2 * e;
      out[CH.oy] = 0.16 * j * e;
      out[CH.hy] = -0.07 * (1 - j) * e;
      out[CH.l0] = 0.35 * j; out[CH.l1] = 0.35 * j; out[CH.gc] = 1 - j;
      out[CH.z0] = -0.1 * e; out[CH.z1] = 0.1 * e;
      return;
    }
    case 'emote_dance': {
      const e = smooth(t / 0.25);
      const s5 = Math.sin(t * 6), s10 = Math.sin(t * 12), c5 = Math.cos(t * 6);
      out[CH.sw] = 0;
      out[CH.rx] += (-0.52 - st[CH.rx]) * e; out[CH.ry] += (0.9 + 0.18 * s10 - st[CH.ry]) * e; out[CH.rz] += (0.12 - st[CH.rz]) * e;
      out[CH.lx] += (0.52 - st[CH.lx]) * e; out[CH.ly] += (0.9 - 0.18 * s10 - st[CH.ly]) * e; out[CH.lz] += (0.12 - st[CH.lz]) * e;
      out[CH.rwx] = 0.5 * s10; out[CH.rwy] = 1; out[CH.rwz] = 0.1; out[CH.lwx] = -0.5 * s10; out[CH.lwy] = 1; out[CH.lwz] = 0.1;
      out[CH.gl] = 0; out[CH.gr] = 0; out[CH.dr] = 0;
      out[CH.ty] = 0.35 * s5 * e; out[CH.tr] = 0.16 * c5 * e; out[CH.hw] = -0.3 * s5 * e;
      out[CH.hy] = -0.03 * e + 0.04 * Math.abs(s5) * e;
      out[CH.oy] = 0.05 * Math.abs(c5) * e;
      out[CH.ay] = 0.3 * Math.sin(t * 3) * e;
      out[CH.l0] = 0.4 * s5 * e; out[CH.l1] = -0.4 * s5 * e;
      out[CH.z0] = -0.12 * e; out[CH.z1] = 0.12 * e;
      return;
    }
    case 'emote_sit': {
      const e = smooth(t / 0.45);
      out[CH.sw] = 0;
      out[CH.hy] = -0.76 * e; out[CH.gc] = 1 - e;
      out[CH.l0] = -1.42 * e; out[CH.l1] = -1.42 * e;
      out[CH.z0] = -0.14 * e; out[CH.z1] = 0.14 * e;
      out[CH.tp] = 0.04 * e;
      out[CH.rx] += (-0.3 - st[CH.rx]) * e; out[CH.ry] += (-0.02 - st[CH.ry]) * e; out[CH.rz] += (0.36 - st[CH.rz]) * e;
      out[CH.lx] += (0.3 - st[CH.lx]) * e; out[CH.ly] += (-0.02 - st[CH.ly]) * e; out[CH.lz] += (0.36 - st[CH.lz]) * e;
      out[CH.gl] = 0; out[CH.gr] = 0; out[CH.dr] = 0;
      return;
    }
    default: return;
  }
}

function keepShield(out, st) {
  out[CH.lx] = st[CH.lx]; out[CH.ly] = st[CH.ly]; out[CH.lz] = st[CH.lz];
  out[CH.lwx] = st[CH.lwx]; out[CH.lwy] = st[CH.lwy]; out[CH.lwz] = st[CH.lwz];
}

function spinCurve(q) {
  // progress -> rotation fraction (0..1): ease in over the first 10%, constant, ease out over the last 10%
  const a = 0.1, b = 0.9;
  const total = a / 2 + (b - a) + (1 - b) / 2;
  let r;
  if (q < a) r = (q * q) / (2 * a);
  else if (q < b) r = a / 2 + (q - a);
  else { const u = q - b, d = 1 - b; r = a / 2 + (b - a) + u - (u * u) / (2 * d); }
  return r / total;
}

function shootBow(out, c, power) {
  const st = c.stance, p = c.p;
  // timeline: 0..0.14 raise, 0.12..0.56 draw, 0.56 release, then recover
  const aim = smooth(p / 0.14) * (1 - smooth((p - 0.8) / 0.2));
  const draw = p < 0.56 ? smooth(clamp((p - 0.1) / 0.46, 0, 1)) : 0;
  const rel = p >= 0.56 ? Math.max(0, 1 - (p - 0.56) / 0.12) : 0;   // recoil kick
  const ty = -0.7 * aim, hw = -0.75 * aim;
  out[CH.ty] = ty; out[CH.hw] = hw;
  out[CH.tp] = st[CH.tp] - 0.03 * aim - 0.07 * rel;
  out[CH.gr] = aim;
  out[CH.dr] = draw * (power > 0.9 ? 1 : 0.85);
  // left (bow) arm points toward rig-forward regardless of torso/hip yaw (aim dir in torso space)
  const yaw = ty + hw;
  const s = Math.sin(-yaw), co = Math.cos(-yaw);
  const reach = 0.52;
  const lx = 0.3 + reach * s, lz = reach * co;
  out[CH.lx] = st[CH.lx] + (lx - st[CH.lx]) * aim;
  out[CH.ly] = st[CH.ly] + (0.54 - st[CH.ly]) * aim;
  out[CH.lz] = st[CH.lz] + (lz - st[CH.lz]) * aim;
  out[CH.l0] = 0.15 * aim; out[CH.l1] = -0.15 * aim;
  out[CH.z0] = -0.28 * aim; out[CH.z1] = 0.28 * aim;
  out[CH.hy] = -0.04 * aim;
  out[CH.rpd] = 1 - 0.95 * aim; out[CH.lpd] = 0.3;
}

function die(out, c) {
  const st = c.stance;
  const p = c.dead ? 1 : clamp(c.p, 0, 1);
  const dir = (c.id & 1) ? 1 : -1;               // +1 fall forward (face down), -1 fall backward
  const k1 = smooth(p / 0.22);                   // stagger
  const k2 = eIn(clamp((p - 0.28) / 0.62, 0, 1)); // fall
  const k3 = smooth(clamp((p - 0.8) / 0.2, 0, 1));
  out[CH.sw] = 0;
  out[CH.gl] = 0; out[CH.gr] = 0; out[CH.dr] = 0;
  out[CH.tp] = -0.35 * dir * k1 * (1 - k2);
  out[CH.hy] = -0.1 * k1 - 0.2 * k2 * (1 - k3);
  out[CH.ap] = dir * (Math.PI / 2 - 0.08) * k2;
  out[CH.oy] = 0.2 * k2;
  out[CH.oz] = -dir * 0.15 * k2 - 0.05 * k1;
  out[CH.gc] = 1 - k1;
  out[CH.rx] = -0.62 * k1 + st[CH.rx] * (1 - k1); out[CH.ry] = (0.45 + 0.1 * k2) * k1 + st[CH.ry] * (1 - k1); out[CH.rz] = -0.1 * k1 + st[CH.rz] * (1 - k1);
  out[CH.lx] = 0.62 * k1 + st[CH.lx] * (1 - k1); out[CH.ly] = (0.45 + 0.1 * k2) * k1 + st[CH.ly] * (1 - k1); out[CH.lz] = -0.1 * k1 + st[CH.lz] * (1 - k1);
  out[CH.l0] = 0.3 * k2; out[CH.l1] = -0.1 * k2;
  out[CH.z0] = -0.15 * k2; out[CH.z1] = 0.2 * k2;
  out[CH.tr] = 0.1 * k1;
}

// ------------------------------------------------------------------ stances (ready poses)
function setW(out, side, x, y, z) {
  const n = Math.hypot(x, y, z) || 1;
  const o = side === 'r' ? CH.rwx : CH.lwx;
  out[o] = x / n; out[o + 1] = y / n; out[o + 2] = z / n;
}
export function makeStance(out, style, offType) {
  out.fill(0);
  out[CH.gc] = 1; out[CH.sw] = 1; out[CH.rpd] = 1; out[CH.lpd] = 1;
  out[CH.rx] = -0.33; out[CH.ry] = 0.0; out[CH.rz] = 0.16;
  out[CH.lx] = 0.33; out[CH.ly] = 0.0; out[CH.lz] = 0.16;
  out[CH.tp] = 0.02;
  setW(out, 'r', 0, 1, 0.3); setW(out, 'l', 0, 1, 0.1);
  switch (style) {
    case S_1H:
      out[CH.rx] = -0.33; out[CH.ry] = 0.2; out[CH.rz] = 0.3;
      setW(out, 'r', -0.05, 0.85, 0.5);
      if (offType === 'shield' || offType === 'buckler') { out[CH.lx] = 0.24; out[CH.ly] = 0.14; out[CH.lz] = 0.34; setW(out, 'l', 0, 1, 0.1); }
      else if (offType) { out[CH.lx] = 0.22; out[CH.ly] = 0.12; out[CH.lz] = 0.38; setW(out, 'l', 0, 1, 0); }
      break;
    case S_2H:
      out[CH.rx] = -0.2; out[CH.ry] = 0.2; out[CH.rz] = 0.36; out[CH.gl] = 1; out[CH.tp] = 0.05;
      setW(out, 'r', 0.1, 1, 0.35);
      break;
    case S_BOW:
      out[CH.lx] = 0.24; out[CH.ly] = 0.3; out[CH.lz] = 0.44; out[CH.tp] = 0.03;
      out[CH.rx] = -0.28; out[CH.ry] = 0.02; out[CH.rz] = 0.2;
      setW(out, 'l', 0, 1, 0.05);
      break;
    case S_XBOW:
      out[CH.rx] = -0.24; out[CH.ry] = 0.26; out[CH.rz] = 0.38; out[CH.gl] = 1;
      setW(out, 'r', 0, 1, 0);
      break;
    case S_STAFF:
      out[CH.rx] = -0.31; out[CH.ry] = 0.14; out[CH.rz] = 0.4;
      setW(out, 'r', 0, 1, 0.08);
      break;
    case S_WAND:
      out[CH.rx] = -0.3; out[CH.ry] = 0.2; out[CH.rz] = 0.32;
      setW(out, 'r', 0, 0.8, 0.6);
      if (offType) { out[CH.lx] = 0.22; out[CH.ly] = 0.14; out[CH.lz] = 0.38; setW(out, 'l', 0, 1, 0); }
      break;
  }
}
