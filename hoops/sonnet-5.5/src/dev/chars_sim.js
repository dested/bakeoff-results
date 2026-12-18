// Fake "sim" for the character test page: produces RenderState-like player + ball objects the way the real simulation
// will (parabolic jump root height, dunk timeline remapping, ball world position from sampleDunkBall rotated by yaw/spin
// and scaled by player height, ...). Every driver is `makeDriver(name, look) -> { dur, step(t, P, B) }` with t in seconds.
import { DUNKS, sampleDunkBall, dunkSpinAt } from '../shared/dunks.js';
import { COURT } from '../shared/consts.js';

export const RIM = { x: COURT.RIM_X, y: COURT.RIM_Y, z: 0 };
const G_BALL = 15;
const LEFTY = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lefty') === '1';   // mirror one-hand dunks / lay-ups (ballMode 3)

export function newPlayer(team = 0, slot = 0) {
  return {
    team, slot, x: 0, y: 0, z: 0, yaw: Math.PI / 2, vx: 0, vy: 0, vz: 0, speed: 0,
    anim: 'loco', animT: 0, animDur: 0, phase: 0, dunkId: '', relT: -1, stance: 'neutral',
    ballMode: 0, bx: 0, by: 0, bz: 0, grip: 0, gx: 0, gy: 0, gz: 0, fallDir: -1, celeb: 0, dribble: 0,
    turbo: 1, usingTurbo: false, fire: false, hit: 0, human: -1, lean: 0,
  };
}
export function newBall() { return { x: 0, y: 0.125, z: 0, sx: 0, sy: 0, sz: 0, mode: 'loose', owner: -1, fire: false, speed: 0 }; }

const sstep = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** body-local (f forward, l left, u up, in units of H) -> world */
function bodyToWorld(P, H, f, l, u, out) {
  const s = Math.sin(P.yaw), c = Math.cos(P.yaw);
  out[0] = P.x + H * (f * s + l * c); out[1] = P.y + H * u; out[2] = P.z + H * (f * c - l * s);
  return out;
}
const _w = [0, 0, 0];
const _k = [0, 0, 0];

function setBall(P, wx, wy, wz, mode) { P.ballMode = mode; P.bx = wx; P.by = wy; P.bz = wz; }
function carry(B, P, owner) { B.x = P.bx; B.y = P.by; B.z = P.bz; B.mode = 'held'; B.owner = owner; B.speed = 0; B.fire = !!P.fire; }

/** ballistic flight from (x0,y0,z0) to target in time T under G_BALL */
function flight(x0, y0, z0, x1, y1, z1, T, t, out) {
  const k = t / T;
  out[0] = x0 + (x1 - x0) * k; out[2] = z0 + (z1 - z0) * k;
  const vy = (y1 - y0 + 0.5 * G_BALL * T * T) / T;
  out[1] = y0 + vy * t - 0.5 * G_BALL * t * t;
  return out;
}

export const DRIVER_NAMES = [
  'idle', 'walk', 'run', 'sprint', 'sprintFire', 'back', 'strafe', 'defend', 'shuffle', 'triple', 'dribble', 'dribbleRun', 'dribbleSprint',
  'shoot', 'shootFire', 'layup', 'pass', 'swipe', 'shove', 'fallB', 'fallF', 'celeb0', 'celeb1', 'celeb2', 'celeb3', 'celeb4', 'tipoff',
  'block', 'rebound', 'jump', 'hang', 'hangOop',
  ...Object.keys(DUNKS).map((k) => 'dunk:' + k),
];

export function makeDriver(name, look) {
  const H = look.height;
  const yaw0 = Math.PI / 2;                 // facing +x (rim at +x)
  const sp = { idle: 0, walk: 2, run: 6, sprint: 8.2, sprintFire: 8.2, back: -3, strafe: 0 };

  // ---------------------------------------------------------------- locomotion
  if (name in sp || name === 'sprintFire' || name === 'defend' || name === 'shuffle' || name === 'triple' || name.startsWith('dribble')) {
    let v = sp[name] ?? 0, dur = 3.2;
    const cfg = { stance: 'neutral', bm: 0, lat: 0 };
    if (name === 'defend') { cfg.stance = 'defend'; v = 0; }
    if (name === 'shuffle') { cfg.stance = 'defend'; v = 0; cfg.lat = 3.2; }
    if (name === 'strafe') { cfg.lat = 3.5; }
    if (name === 'triple') { cfg.stance = 'offense'; cfg.bm = 1; }
    if (name === 'dribble') { cfg.stance = 'offense'; cfg.bm = 2; }
    if (name === 'dribbleRun') { cfg.stance = 'offense'; cfg.bm = 2; v = 5.5; }
    if (name === 'dribbleSprint') { cfg.stance = 'offense'; cfg.bm = 2; v = 8; }
    return {
      dur,
      step(t, P, B) {
        const dir = Math.sign(v) || 0;
        const spd = Math.abs(v), lat = cfg.lat * Math.sin(t * 1.5);
        P.anim = 'loco'; P.stance = cfg.stance; P.animT = t; P.animDur = 0;
        P.yaw = yaw0;
        P.vx = dir * spd; P.vz = -lat;
        P.speed = Math.hypot(P.vx, P.vz);
        P.x = -6 + (dir * spd * t); P.z = 0;
        if (cfg.lat) P.z = (cfg.lat / 1.5) * (Math.cos(t * 1.5) - 1);
        P.usingTurbo = name.startsWith('sprint'); P.fire = name === 'sprintFire' || name === 'shootFire';
        P.dribble = (t * 2.2) % 1; // bounce cycle
        P.ballMode = cfg.bm;
        if (cfg.bm === 1) { bodyToWorld(P, H, 0.22, -0.06, 0.55, _w); setBall(P, _w[0], _w[1], _w[2], 1); carry(B, P, 0); }
        if (cfg.bm >= 2) {
          const d = P.dribble;                         // 0 and 1 floor, 0.5 top
          const h = Math.sin(Math.PI * d);
          const hh = 0.125 + (0.55 + 0.4) * 0 + h * (0.95 - 0.125) * (1);
          bodyToWorld(P, H, 0.3 + 0.1 * (spd / 8), cfg.bm === 2 ? -0.16 : 0.16, 0, _w);
          setBall(P, _w[0], hh, _w[2], cfg.bm); carry(B, P, 0);
        }
        if (!cfg.bm) { B.x = 0; B.y = 0.125; B.z = 3; B.mode = 'loose'; B.owner = -1; }
      },
    };
  }

  // ---------------------------------------------------------------- jump shot
  if (name === 'shoot' || name === 'shootFire') {
    const T = 0.78, apex = 0.5, rel = 0.5;
    return {
      dur: 2.0,
      step(t, P, B) {
        P.anim = 'loco'; P.yaw = yaw0; P.x = 4.5; P.z = 0; P.y = 0; P.vx = P.vy = P.vz = 0; P.speed = 0; P.relT = -1; P.ballMode = 0;
        P.fire = name === 'shootFire'; P.phase = 0; P.stance = 'offense';
        if (t < 0.4) { P.ballMode = 1; bodyToWorld(P, H, 0.24, -0.06, 0.6, _w); setBall(P, _w[0], _w[1], _w[2], 1); carry(B, P, 0); return; }
        const tt = t - 0.4;
        if (tt < T) {
          P.anim = 'shootJump'; P.phase = tt / T; P.animT = tt; P.animDur = T;
          const k = tt / T;
          P.y = 4 * apex * k * (1 - k); P.vy = 4 * apex * (1 - 2 * k) / T;
          const p = k;
          // ball path: set point -> above the forehead at release
          const a = sstep(p / rel);
          if (p < rel) {
            bodyToWorld(P, H, 0.2 + 0.02 * a, -0.06 - 0.02 * a, 0.62 + 0.72 * a, _w);
            setBall(P, _w[0], _w[1], _w[2], 1); carry(B, P, 0);
          } else {
            P.relT = tt - rel * T;
            bodyToWorld(P, H, 0.22, -0.08, 1.36, _w);
            if (!P.__rel) P.__rel = _w.slice();
            const Tf = 0.95, R0 = P.__rel;
            flight(R0[0], R0[1], R0[2], RIM.x, RIM.y, 0, Tf, Math.min(P.relT, Tf), _k);
            B.x = _k[0]; B.y = _k[1]; B.z = _k[2]; B.mode = 'shot'; B.owner = -1; B.fire = P.fire;
          }
          if (p < rel) P.__rel = null;
        } else {
          P.anim = 'loco';
          const Tf = 0.95;
          flight(P.__rel?.[0] ?? 8, P.__rel?.[1] ?? 2, 0, RIM.x, RIM.y, 0, Tf, Math.min(tt - rel * T, Tf), _k);
          B.x = _k[0]; B.y = _k[1]; B.z = _k[2]; B.mode = 'shot';
        }
      },
    };
  }

  // ---------------------------------------------------------------- layup
  if (name === 'layup') {
    const T = 0.72, run = 0.5, rel = 0.55;
    return {
      dur: 2.2,
      step(t, P, B) {
        const x0 = RIM.x - 2.6 - 6 * run;
        P.yaw = yaw0; P.z = 0; P.y = 0; P.relT = -1; P.ballMode = 0; P.anim = 'loco'; P.phase = 0; P.stance = 'offense'; P.vz = 0;
        if (t < run) {
          P.x = x0 + 6 * t; P.vx = 6; P.speed = 6; P.dribble = (t * 2) % 1;
          bodyToWorld(P, H, 0.3, -0.16, 0, _w); const d = P.dribble; setBall(P, _w[0], 0.125 + Math.sin(Math.PI * d) * 0.8, _w[2], 2); carry(B, P, 0); return;
        }
        const tt = t - run;
        P.vx = 5; P.speed = 5;
        if (tt < T) {
          const k = tt / T;
          P.x = x0 + 6 * run + 3.2 * tt; P.anim = 'layup'; P.phase = k; P.animT = tt; P.animDur = T;
          P.y = 4 * 0.58 * k * (1 - k);
          const kk = sstep(k / rel);
          if (k < rel) {
            bodyToWorld(P, H, 0.3 + 0.12 * kk, -0.16 + 0.04 * kk, 0.62 + 0.86 * kk, _w);
            setBall(P, _w[0], _w[1], _w[2], 2); carry(B, P, 0); P.__rel = null;
          } else {
            P.relT = tt - rel * T;
            if (!P.__rel) { bodyToWorld(P, H, 0.42, -0.12, 1.48, _w); P.__rel = _w.slice(); }
            const Tf = 0.75;
            flight(P.__rel[0], P.__rel[1], P.__rel[2], RIM.x, RIM.y, 0, Tf, Math.min(P.relT, Tf), _k);
            B.x = _k[0]; B.y = _k[1]; B.z = _k[2]; B.mode = 'shot';
          }
        } else {
          P.x = x0 + 6 * run + 3.2 * T + 1.5 * (tt - T); P.vx = 2; P.speed = 2; P.y = 0; P.relT = tt - rel * T;
          B.x = RIM.x; B.y = Math.max(0.125, RIM.y - 0.5 * G_BALL * (tt - T) ** 2); B.z = 0;
        }
      },
    };
  }

  // ---------------------------------------------------------------- pass
  if (name === 'pass') {
    const T = 0.28, rel = 0.4;
    return {
      dur: 1.4,
      step(t, P, B) {
        const t0 = 0.5;
        P.yaw = yaw0; P.x = 0; P.z = 0; P.y = 0; P.relT = -1; P.anim = 'loco'; P.ballMode = 0; P.stance = 'offense'; P.vx = P.vz = P.speed = 0;
        const tt = t - t0;
        if (tt < 0) { bodyToWorld(P, H, 0.22, -0.06, 0.58, _w); setBall(P, _w[0], _w[1], _w[2], 1); carry(B, P, 0); return; }
        if (tt < T) {
          P.anim = 'pass'; P.phase = tt / T; P.animT = tt; P.animDur = T;
          if (P.phase < rel) {
            const k = sstep(P.phase / rel);
            bodyToWorld(P, H, 0.18 + 0.1 * k, -0.04, 0.58 + 0.06 * k, _w); setBall(P, _w[0], _w[1], _w[2], 1); carry(B, P, 0);
            P.__r = _w.slice();
          } else { P.relT = tt - rel * T; }
        } else { P.relT = tt - rel * T; P.phase = 1; }
        if (P.relT >= 0) { const r = P.__r || [0.4, 1.2, 0]; B.x = r[0] + 14 * P.relT; B.y = r[1]; B.z = r[2]; B.mode = 'pass'; B.owner = -1; }
        if (tt >= T) P.anim = 'loco';
      },
    };
  }

  // ---------------------------------------------------------------- swipe / shove / fall
  if (name === 'swipe') {
    const T = 0.36;
    return {
      dur: 1.6,
      step(t, P, B) {
        P.yaw = yaw0; P.x = 0; P.z = 0; P.y = 0; P.ballMode = 0; P.anim = 'loco'; P.stance = 'defend'; P.vx = P.vz = P.speed = 0;
        const tt = t - 0.4;
        // the ball carrier's ball hangs ahead of us at hip height, slightly to our right
        const bx = 0.95 + 0.05 * Math.sin(t * 5), by = 0.95 + 0.15 * Math.sin(t * 7), bz = -0.35;
        if (tt >= 0 && tt < T) {
          P.anim = 'swipe'; P.phase = tt / T; P.animT = tt; P.animDur = T;
          P.ballMode = 5; P.bx = bx; P.by = by; P.bz = bz;
        }
        B.x = bx; B.y = by; B.z = bz; B.mode = 'held'; B.owner = 1;
        P.x = 0;
      },
    };
  }
  if (name === 'shove') {
    const T = 0.4;
    return {
      dur: 1.5,
      step(t, P, B) {
        P.yaw = yaw0; P.x = 0; P.z = 0; P.y = 0; P.ballMode = 0; P.anim = 'loco'; P.stance = 'defend'; P.vx = P.vz = P.speed = 0;
        const tt = t - 0.4;
        if (tt >= 0 && tt < T) { P.anim = 'shove'; P.phase = tt / T; P.animT = tt; P.animDur = T; P.hit = tt / T > 0.4 && tt / T < 0.55 ? 0.8 : 0; }
        B.y = -5;
      },
    };
  }
  if (name === 'fallB' || name === 'fallF') {
    const T = 1.2, dir = name === 'fallB' ? -1 : 1;
    return {
      dur: 2.2,
      step(t, P, B) {
        P.yaw = yaw0; P.z = 0; P.y = 0; P.ballMode = 0; P.stance = 'neutral'; P.fallDir = dir; P.hit = 0;
        const tt = t - 0.3;
        P.anim = tt >= 0 && tt < T ? 'fall' : 'loco';
        P.x = 0;
        if (tt >= 0 && tt < T) {
          const ph = tt / T; P.phase = ph; P.animT = tt; P.animDur = T;
          // slide a little in the direction of the fall
          P.x = dir * 1.3 * sstep(ph / 0.5);
          P.hit = ph > 0.25 && ph < 0.5 ? 1 - (ph - 0.25) / 0.25 : 0;
          P.vx = 0;
        } else if (tt >= T) { P.x = dir * 1.3; }
        B.y = -5;
      },
    };
  }
  if (name.startsWith('celeb')) {
    const v = +name.slice(5);
    return {
      dur: 3.0,
      step(t, P, B) {
        P.yaw = Math.PI / 4; P.x = 0; P.z = 0; P.y = 0; P.anim = 'celebrate'; P.celeb = v; P.animT = t; P.animDur = 3; P.phase = (t / 3) % 1; P.ballMode = 0; B.y = -5;
      },
    };
  }
  if (name === 'tipoff') {
    return {
      dur: 2.0,
      step(t, P, B) { P.yaw = yaw0; P.x = 0; P.z = 0; P.y = 0; P.anim = 'tipoff'; P.animT = t; P.phase = (t / 2) % 1; P.ballMode = 0; B.y = -5; },
    };
  }
  if (name === 'block' || name === 'rebound' || name === 'jump') {
    const T = 0.8;
    return {
      dur: 2.0,
      step(t, P, B) {
        P.yaw = yaw0; P.x = 0; P.z = 0; P.y = 0; P.ballMode = 0; P.anim = 'loco'; P.stance = 'defend'; P.vx = P.vz = P.speed = 0;
        B.y = -5;
        const tt = t - 0.4;
        if (tt >= 0 && tt < T) {
          const k = tt / T;
          P.anim = 'airUp'; P.phase = k; P.animT = tt; P.animDur = T; P.y = 4 * 0.62 * k * (1 - k);
          if (name === 'block') { P.ballMode = 5; bodyToWorld(P, H, 0.42, -0.14, 1.34 - 0.2 * k, _w); P.bx = _w[0]; P.by = _w[1]; P.bz = _w[2]; B.x = P.bx; B.y = P.by; B.z = P.bz; }
          if (name === 'rebound') { P.ballMode = 4; bodyToWorld(P, H, 0.16, 0, 1.4 - 0.05 * k, _w); P.bx = _w[0]; P.by = _w[1]; P.bz = _w[2]; B.x = P.bx; B.y = P.by; B.z = P.bz; }
        }
      },
    };
  }

  // ---------------------------------------------------------------- hang (generic) after a plain dunk
  if (name === 'hang' || name === 'hangOop') {
    const hangTime = 1.4;
    return {
      dur: hangTime + 0.4,
      step(t, P, B) {
        P.yaw = yaw0; P.z = 0; P.ballMode = 0; P.anim = 'hang'; P.animT = t; P.animDur = hangTime; P.phase = clamp(t / hangTime, 0, 1);
        P.grip = 1; P.gx = RIM.x - 0.27; P.gy = RIM.y; P.gz = 0;
        P.x = P.gx - 0.12 * H;
        let y = RIM.y + 0.03 - 1.24 * H;
        if (P.phase > 0.8) { const tau = (P.phase - 0.8) * hangTime; y = Math.max(0, y - 0.5 * 19 * tau * tau); P.grip = P.phase < 0.82 ? 1 : 0; if (y <= 0) P.anim = 'loco'; }
        P.y = y; B.x = RIM.x; B.y = 0.125; B.z = 0; B.mode = 'dead';
      },
    };
  }

  // ---------------------------------------------------------------- dunks
  if (name.startsWith('dunk:')) {
    const id = name.slice(5), def = DUNKS[id];
    const T = 0.9, tS = 0.4;                          // air time, real time of the slam
    return {
      dur: T + 1.3 + (def.hang ? def.hangTime : 0.3),
      def,
      step(t, P, B) {
        P.ballMode = 0; P.grip = 0; P.relT = -1; P.dunkId = id; P.stance = 'offense'; P.z = 0;
        const slamP = def.slam;
        const keyAtSlam = sampleDunkBall(def, slamP, [0, 0, 0]);
        const yawSlam = yaw0 + dunkSpinAt(def, slamP);
        // root xz at slam so that the ball is above the rim centre (slightly in front of it when facing it)
        const sS = Math.sin(yawSlam), cS = Math.cos(yawSlam);
        const sx = RIM.x - H * (keyAtSlam[0] * sS + keyAtSlam[1] * cS), sz = RIM.z - H * (keyAtSlam[0] * cS - keyAtSlam[1] * sS);
        const ys = RIM.y + 0.12 - keyAtSlam[2] * H;                  // root height needed at the slam
        const x0 = sx - 2.6, z0 = sz;
        const run = 0.5;
        if (t < run) {                                 // run-up
          P.anim = 'loco'; P.yaw = yaw0; P.x = x0 - 6 * (run - t); P.z = z0; P.y = 0; P.vx = 6; P.speed = 6; P.vz = 0; P.stance = 'offense';
          P.dribble = (t * 2) % 1;
          bodyToWorld(P, H, 0.3, -0.16, 0, _w); setBall(P, _w[0], 0.125 + Math.sin(Math.PI * P.dribble) * 0.8, _w[2], 2); carry(B, P, 0);
          return;
        }
        const tt = t - run;
        const a = ys / (tS * (T - tS));                              // y = a t (T - t)
        const pAt = (u) => (u <= tS ? (u / tS) * slamP : slamP + ((u - tS) / (T - tS)) * (1 - slamP));
        if (tt < T || (def.hang && tt < tS + 0.05)) {
          const u = Math.min(tt, T);
          const p = pAt(u);
          const afterSlamHang = def.hang && u >= tS;
          P.anim = 'dunk'; P.phase = p; P.animT = tt; P.animDur = T;
          P.vx = u < tS ? 6 : 1; P.speed = P.vx; P.vy = a * (T - 2 * u);
          P.x = u < tS ? x0 + (sx - x0) * (u / tS) : sx + 0.6 * (u - tS) * 0 + 0.5 * (u - tS);
          P.z = z0;
          P.y = Math.max(0, a * u * (T - u));
          P.yaw = yaw0 + dunkSpinAt(def, p);
          sampleDunkBall(def, p, _k);
          if (LEFTY && !def.twoHand) _k[1] = -_k[1];
          // before the catch of an alley-oop the ball arrives by air (the sim snaps it into the hands at `catch`)
          const hands = def.oop ? def.catch : 0;
          if (def.oop && p < hands) {
            const tc = tS * (hands / slamP);
            sampleDunkBall(def, hands, _k);
            const cyaw = yaw0 + dunkSpinAt(def, hands);
            const cs = Math.sin(cyaw), cc = Math.cos(cyaw);
            const xc = x0 + (sx - x0) * (tc / tS), yc = a * tc * (T - tc);
            const wx = xc + H * (_k[0] * cs + _k[1] * cc), wy = yc + H * _k[2], wz = z0 + H * (_k[0] * cc - _k[1] * cs);
            flight(xc - 4.2, 3.3, z0 + 1.2, wx, wy, wz, tc + 0.25, Math.min(u + 0.25, tc + 0.25), _w);
            setBall(P, _w[0], _w[1], _w[2], 4); carry(B, P, 0);
          } else if (p <= slamP + 1e-6) {
            bodyToWorld(P, H, _k[0], _k[1], _k[2], _w);
            setBall(P, _w[0], _w[1], _w[2], def.twoHand ? 1 : (LEFTY ? 3 : 2)); carry(B, P, 0);
          } else {
            // ball falls through the net
            const dtf = u - tS;
            B.x = RIM.x; B.y = Math.max(0.125, RIM.y + 0.1 - 0.5 * G_BALL * dtf * dtf); B.z = 0; B.mode = 'dunk'; B.owner = -1;
          }
          if (u > tS) { P.hit = u - tS < 0.12 ? 1 - (u - tS) / 0.12 : 0; }
          if (afterSlamHang) { P.anim = 'dunk'; }
          if (tt >= T) P.anim = 'loco';
          return;
        }
        // after: hang or landed
        B.x = RIM.x; B.y = 0.125; B.z = 0; B.mode = 'dead';
        if (def.hang) {
          const th = tt - tS - 0.05, hang = def.hangTime;
          const k = th / hang;
          P.anim = k < 1 ? 'hang' : 'loco';
          P.animT = th; P.animDur = hang; P.phase = clamp(k, 0, 1);
          P.grip = 1; P.gx = RIM.x - 0.27; P.gy = RIM.y; P.gz = 0; P.yaw = yaw0 + dunkSpinAt(def, 1);
          let yh = RIM.y + 0.03 - 1.24 * H;
          const ysAt = a * tS * (T - tS);
          yh = ysAt + (yh - ysAt) * sstep(th / 0.15);
          P.x = sx + 0.5 * 0.05 + (RIM.x - 0.27 - 0.12 * H - sx - 0.025) * sstep(th / 0.2);
          if (k > 0.8) { const tau = (k - 0.8) * hang; yh = Math.max(0, yh - 0.5 * 19 * tau * tau); P.grip = k < 0.83 ? 1 : 0; }
          P.y = yh; P.vx = 0; P.speed = 0;
        } else {
          P.anim = 'loco'; P.y = 0; P.x = sx + 0.5 * (T - tS); P.yaw = yaw0 + dunkSpinAt(def, 1);
        }
      },
    };
  }
  throw new Error('unknown driver ' + name);
}
