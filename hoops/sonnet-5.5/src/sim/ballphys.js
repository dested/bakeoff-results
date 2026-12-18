// Ball physics: gravity, floor, walls, glass backboard, rim (torus), net. Pure functions on plain objects so the
// same code drives the real ball and the "dry run" used to plan shots whose outcome is decided at release.
import { COURT, PHYS } from '../shared/consts.js';

const { RIM_Y, RIM_R, RIM_TUBE, RIM_X, BOARD_X, BOARD_W, BOARD_H, BOARD_Y0, BALL_R: R, WALL_X, WALL_Z } = COURT;
const G = PHYS.G_BALL;
const RIMC = RIM_R + RIM_TUBE;       // radius of the rim tube centreline
const NET_DEPTH = 0.45;

export function newBallState() {
  return {
    x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, sx: 0, sy: 0, sz: 0,
    rimHits: 0, boardHits: 0, scored: 0, // scored: 0 | 1 (+x hoop) | 2 (-x hoop)
    evRim: 0, evBoard: 0, evFloor: 0, evWall: 0, evScore: 0, evNet: 0, // contact strengths since last cleared
    py: R, netT: 0,
  };
}

export function clearBallEvents(b) { b.evRim = b.evBoard = b.evFloor = b.evWall = b.evScore = b.evNet = 0; }

function sub(b, h) {
  b.vy -= G * h;
  b.py = b.y;
  b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;

  // floor
  if (b.y < R) {
    b.y = R;
    if (b.vy < 0) {
      const vn = -b.vy;
      b.vy = vn > 1.1 ? vn * 0.80 : 0;
      const f = vn > 1.1 ? 0.985 : 0.9;
      b.vx *= f; b.vz *= f;
      if (vn > b.evFloor) b.evFloor = vn;
    }
  }
  if (b.y <= R + 1e-3 && b.vy === 0) { // rolling
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0) {
      const ns = Math.max(0, sp - 2.4 * h);
      const k = ns / sp; b.vx *= k; b.vz *= k;
      if (ns < 0.04) { b.vx = 0; b.vz = 0; }
    }
  }
  // walls
  if (b.x > WALL_X - R) { b.x = WALL_X - R; if (b.vx > 0) { b.evWall = Math.max(b.evWall, b.vx); b.vx *= -0.55; } }
  else if (b.x < -WALL_X + R) { b.x = -WALL_X + R; if (b.vx < 0) { b.evWall = Math.max(b.evWall, -b.vx); b.vx *= -0.55; } }
  if (b.z > WALL_Z - R) { b.z = WALL_Z - R; if (b.vz > 0) { b.evWall = Math.max(b.evWall, b.vz); b.vz *= -0.5; } }
  else if (b.z < -WALL_Z + R) { b.z = -WALL_Z + R; if (b.vz < 0) { b.evWall = Math.max(b.evWall, -b.vz); b.vz *= -0.5; } }

  // hoop pad / base (solid, 1.5 m tall) behind each baseline
  const ax = Math.abs(b.x);
  if (ax > 12.5 - R && ax < 13.5 + R && Math.abs(b.z) < 0.78 + R && b.y < 1.5 + R) {
    const sx = b.x > 0 ? 1 : -1;
    const dIn = ax - (12.5 - R), dOut = 13.5 + R - ax, dz = 0.78 + R - Math.abs(b.z), dy = 1.5 + R - b.y;
    const m = Math.min(dIn, dOut, dz, dy);
    if (m === dy) { b.y = 1.5 + R; if (b.vy < 0) b.vy = -b.vy * 0.5; }
    else if (m === dz) { b.z = (b.z >= 0 ? 1 : -1) * (0.78 + R); b.vz = -b.vz * 0.5; }
    else if (m === dIn) { b.x = sx * (12.5 - R); if (b.vx * sx > 0) b.vx = -b.vx * 0.5; }
    else { b.x = sx * (13.5 + R); if (b.vx * sx < 0) b.vx = -b.vx * 0.5; }
    b.evWall = Math.max(b.evWall, 3);
  }
  // hoops
  if (Math.abs(b.x) > RIM_X - 1.0 && b.y > 2.0 && b.y < 5.4) {
    const sx = b.x > 0 ? 1 : -1;
    hoop(b, sx, h);
  }
}

function hoop(b, sx, h) {
  const cx = sx * RIM_X;
  // --- backboard (front face at BOARD_X, slab 0.06 thick)
  const fx = sx * b.x;
  if (fx > BOARD_X - R && fx < BOARD_X + 0.06 + R &&
      Math.abs(b.z) < BOARD_W * 0.5 + R * 0.4 && b.y > BOARD_Y0 - R * 0.4 && b.y < BOARD_Y0 + BOARD_H + R * 0.4) {
    const pfx = sx * (b.x - b.vx * h);
    const vxs = sx * b.vx;
    if (pfx <= BOARD_X && vxs > 0) { // from the front
      b.x = sx * (BOARD_X - R);
      b.vx = -b.vx * 0.60; b.vy *= 0.96; b.vz *= 0.96;
      b.boardHits++; if (vxs > b.evBoard) b.evBoard = vxs;
    } else if (pfx >= BOARD_X + 0.06 && vxs < 0) { // from behind
      b.x = sx * (BOARD_X + 0.06 + R);
      b.vx = -b.vx * 0.5; b.boardHits++; if (-vxs > b.evBoard) b.evBoard = -vxs;
    }
  }
  // --- rim: sphere vs torus
  const dx = b.x - cx, dz = b.z;
  const hd = Math.hypot(dx, dz);
  if (hd > 1e-5) {
    const px = cx + (dx / hd) * RIMC, pz = (dz / hd) * RIMC;
    const ex = b.x - px, ey = b.y - RIM_Y, ez = b.z - pz;
    const dist = Math.hypot(ex, ey, ez);
    const minD = R + RIM_TUBE;
    if (dist < minD && dist > 1e-6) {
      const nx = ex / dist, ny = ey / dist, nz = ez / dist;
      b.x += nx * (minD - dist); b.y += ny * (minD - dist); b.z += nz * (minD - dist);
      const vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (vn < 0) {
        const e = 0.58;
        b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; b.vz -= (1 + e) * vn * nz;
        // tangential friction
        const t = 0.94; b.vx = b.vx * t + (1 - t) * (b.vx - 0) * 0; // keep simple
        b.vx *= 0.97; b.vz *= 0.97;
        b.rimHits++; if (-vn > b.evRim) b.evRim = -vn;
      }
    }
    // --- net: soft cone below the rim keeps the ball inside and slows it
    if (b.y < RIM_Y + 0.02 && b.y > RIM_Y - NET_DEPTH && hd < RIMC + 0.02) {
      const tt = Math.min(1, Math.max(0, (RIM_Y - b.y) / NET_DEPTH));
      const coneR = RIMC - 0.09 * tt;
      if (hd + R > coneR) {
        const over = hd + R - coneR;
        const ux = dx / hd, uz = dz / hd;
        b.x -= ux * over * 0.6; b.z -= uz * over * 0.6;
        const vr = b.vx * ux + b.vz * uz;
        if (vr > 0) { b.vx -= vr * ux * 1.2; b.vz -= vr * uz * 1.2; }
      }
      const k = Math.max(0, 1 - 7 * h);
      b.vx *= k; b.vz *= k;
      if (b.vy < -2.2) b.vy *= Math.max(0, 1 - 4.5 * h);
      if (b.evNet < Math.abs(b.vy)) b.evNet = Math.abs(b.vy);
    }
  }
  // --- scoring: ball centre crosses the rim plane downwards inside the opening
  if (b.py > RIM_Y && b.y <= RIM_Y && b.vy < 0 && b.scored === 0) {
    if (hd < RIM_R - 0.01) { b.scored = sx > 0 ? 1 : 2; b.evScore = -b.vy; }
  }
}

// Advance the ball by dt with speed-dependent substeps (deterministic for a given dt).
export function stepBall(b, dt) {
  const sp = Math.hypot(b.vx, b.vy, b.vz);
  const n = Math.min(10, Math.max(1, Math.ceil((sp * dt) / 0.045)));
  const h = dt / n;
  for (let i = 0; i < n; i++) sub(b, h);
}

// ---------- shot planning ----------

// Ballistic arc from (rx,ry,rz) to (tx,ty,tz) with an apex `extra` metres above the higher end. Writes velocity into out.
export function solveArc(rx, ry, rz, tx, ty, tz, extra, out) {
  const ya = Math.max(ry, ty) + Math.max(0.15, extra);
  const t1 = Math.sqrt((2 * (ya - ry)) / G), t2 = Math.sqrt((2 * (ya - ty)) / G);
  const T = t1 + t2;
  out.vx = (tx - rx) / T; out.vz = (tz - rz) / T; out.vy = G * t1; out.T = T;
  return out;
}

const scratch = newBallState();
const vscratch = { vx: 0, vy: 0, vz: 0, T: 0 };

// Fly a ball from (x,y,z) with velocity (vx,vy,vz) with no players present; report what happens.
export function dryRun(x, y, z, vx, vy, vz, dt = PHYS.DT, out = {}) {
  const b = scratch;
  b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.py = y;
  b.rimHits = 0; b.boardHits = 0; b.scored = 0; clearBallEvents(b);
  let t = 0, floorT = -1;
  while (t < 4.0) {
    stepBall(b, dt); t += dt;
    if (b.scored && b.y < RIM_Y - 0.55) break;
    if (b.evFloor > 0 && t > 0.1) { floorT = t; break; }
    if (b.y < RIM_Y - 0.6 && b.vy < 0 && !b.scored && b.rimHits === 0 && b.boardHits === 0) break;
  }
  out.made = b.scored > 0; out.rim = b.rimHits; out.board = b.boardHits; out.t = t; out.floorT = floorT;
  out.swish = out.made && b.rimHits === 0 && b.boardHits === 0;
  return out;
}

// Plan a shot from release point (rx,ry,rz) at hoop side sx (+1 / -1) so that the physics gives `wantMake`.
// opts: { arc (extra metres), spread (0..1, how loose the make aim is: 0 = dead centre), missStyle: 'short'|'long'|'side'|'air'|'any',
//         bank (try the glass first), rnd: RNG }. Returns { vx,vy,vz, made, swish, rim, board, style }.
export function planShot(rx, ry, rz, sx, wantMake, opts, out = {}) {
  const rnd = opts.rnd;
  const cx = sx * RIM_X;
  // unit vector from rim toward shooter in xz (front of rim) and its perpendicular
  let ux = rx - cx, uz = rz; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
  const wx = -uz, wz = ux;
  const arc = opts.arc ?? 1.2;
  const res = {};
  let best = null;
  for (let attempt = 0; attempt < 18; attempt++) {
    let a = 0, c = 0, ty = RIM_Y, tx, tz, style = 'center';
    if (wantMake) {
      const rho = (rnd.next() < (opts.rattle ?? 0.15) && attempt < 12) ? rnd.range(0.15, 0.28)
        : (opts.spread ?? 0.4) * 0.17 * (attempt < 8 ? 1 : 0.5) * rnd.next();
      const ang = rnd.next() * Math.PI * 2;
      a = Math.cos(ang) * rho; c = Math.sin(ang) * rho;
      if (opts.bank && attempt < 10) {
        // aim at the glass above the rim; the bounce decides
        tx = sx * (BOARD_X - R - 0.01); tz = rnd.range(-0.35, 0.35) * (rz >= 0 ? 1 : -1) * 0.6;
        ty = RIM_Y + rnd.range(0.2, 0.55); style = 'bank';
      } else { tx = cx + ux * a + wx * c; tz = uz * a + wz * c; }
    } else {
      const m = opts.missStyle || 'any';
      let k = m === 'any' ? ['short', 'long', 'side'][rnd.int(3)] : m;
      if (k === 'short') { a = rnd.range(0.3, 0.52); c = rnd.range(-0.2, 0.2); }
      else if (k === 'long') { a = -rnd.range(0.3, 0.55); c = rnd.range(-0.2, 0.2); }
      else if (k === 'side') { a = rnd.range(-0.2, 0.2); c = rnd.sign() * rnd.range(0.32, 0.55); }
      else { a = rnd.range(0.9, 1.6); c = rnd.range(-0.6, 0.6); } // air ball (short)
      if (opts.bank && k !== 'air' && attempt < 6) { // miss off the glass
        tx = sx * (BOARD_X - R - 0.01); tz = rnd.range(-0.9, 0.9); ty = RIM_Y + rnd.range(0.55, 1.1); style = 'board';
      } else { tx = cx + ux * a + wx * c; tz = uz * a + wz * c; style = k; }
    }
    solveArc(rx, ry, rz, tx, ty, tz, arc + (wantMake ? 0 : rnd.range(-0.15, 0.25)), vscratch);
    dryRun(rx, ry, rz, vscratch.vx, vscratch.vy, vscratch.vz, PHYS.DT, res);
    if (res.made === wantMake) {
      best = { vx: vscratch.vx, vy: vscratch.vy, vz: vscratch.vz, made: res.made, swish: res.swish, rim: res.rim, board: res.board, style, T: vscratch.T };
      break;
    }
    if (!best && attempt === 17) {
      best = { vx: vscratch.vx, vy: vscratch.vy, vz: vscratch.vz, made: res.made, swish: res.swish, rim: res.rim, board: res.board, style, T: vscratch.T };
    }
  }
  if (!best) { // dead centre fallback
    solveArc(rx, ry, rz, cx, RIM_Y, 0, arc, vscratch);
    dryRun(rx, ry, rz, vscratch.vx, vscratch.vy, vscratch.vz, PHYS.DT, res);
    best = { vx: vscratch.vx, vy: vscratch.vy, vz: vscratch.vz, made: res.made, swish: res.swish, rim: res.rim, board: res.board, style: 'center', T: vscratch.T };
  }
  Object.assign(out, best);
  return out;
}
