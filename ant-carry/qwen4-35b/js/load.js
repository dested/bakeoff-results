// The T-shaped load: a rigid body (two rectangles welded together) with exact
// collision against the wall AABBs. No penetration is allowed: every step we
// resolve contacts with position correction + impulses (linear and angular).

import { LOAD_SHAPE, loadMassProperties } from './world.js';

export function createLoad(x, y, a) {
  const { m, i } = loadMassProperties();
  return {
    x, y, a,          // centroid position + angle
    vx: 0, vy: 0, wa: 0,
    m, i,
    // accumulated force/torque from ants this step
    Fx: 0, Fy: 0, Tz: 0,
    outline: null,    // cached world outline (filled by renderer/sim)
  };
}

// World-space corners of one rect of the load.
export function loadRectCorners(load, rect, out) {
  const c = Math.cos(load.a), s = Math.sin(load.a);
  const x0 = rect.cx - rect.hw, x1 = rect.cx + rect.hw;
  const y0 = rect.cy - rect.hh, y1 = rect.cy + rect.hh;
  const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  for (let k = 0; k < 4; k++) {
    const lx = pts[k][0], ly = pts[k][1];
    out[k*2] = load.x + c * lx - s * ly;
    out[k*2+1] = load.y + s * lx + c * ly;
  }
  return out;
}

// Velocity of the load material point at world offset (rx, ry) from centroid.
export function pointVelocity(load, rx, ry) {
  return { x: load.vx - load.wa * ry, y: load.vy + load.wa * rx };
}

// Integrate one step with Coulomb-ish ground friction + viscous drag.
export function integrateLoad(load, P, dt) {
  let { Fx, Fy, Tz } = load;
  const speed = Math.hypot(load.vx, load.vy);
  const Fmag = Math.hypot(Fx, Fy);

  // static hold: nothing moves unless force/torque beats static friction
  const held =
    speed < 0.4 && Math.abs(load.wa) < 0.03 &&
    Fmag < P.staticFriction && Math.abs(Tz) < P.tauStatic;

  if (held) {
    load.vx = 0; load.vy = 0; load.wa = 0;
  } else {
    // kinetic friction opposes sliding; viscous term tames high speeds
    let fx = Fx, fy = Fy;
    if (speed > 0.01) {
      const fk = P.kineticFriction;
      fx -= (fk * load.vx) / speed;
      fy -= (fk * load.vy) / speed;
    }
    fx -= P.viscous * load.vx;
    fy -= P.viscous * load.vy;
    load.vx += (fx / load.m) * dt;
    load.vy += (fy / load.m) * dt;

    let tq = Tz;
    if (Math.abs(load.wa) > 0.004) {
      tq -= P.tauKinetic * Math.sign(load.wa);
    }
    tq -= P.angViscous * load.wa;
    load.wa += (tq / load.i) * dt;
    load.wa = Math.max(-3, Math.min(3, load.wa));
  }

  load.x += load.vx * dt;
  load.y += load.vy * dt;
  load.a += load.wa * dt;
  load.Fx = 0; load.Fy = 0; load.Tz = 0;
}

// Resolve the load against every wall AABB. Returns the largest impulse
// magnitude seen (for sound/effects). Iterates so multi-contact jams settle.
export function collideLoad(load, walls, P) {
  let maxImpulse = 0;
  const corners = new Float64Array(8);
  for (let iter = 0; iter < 4; iter++) {
    let any = false;
    for (const rect of [LOAD_SHAPE.crossbar, LOAD_SHAPE.stem]) {
      loadRectCorners(load, rect, corners);
      for (const w of walls) {
        // find deepest penetrating corner of the load rect inside the wall
        let deep = null, depth = 0;
        for (let k = 0; k < 4; k++) {
          const px = corners[k*2], py = corners[k*2+1];
          if (px > w.x0 && px < w.x1 && py > w.y0 && py < w.y1) {
            const dl = px - w.x0, dr = w.x1 - px, db = py - w.y0, dtp = w.y1 - py;
            const m = Math.min(dl, dr, db, dtp);
            if (m > depth) { depth = m; deep = { px, py, m, axis: m === dl ? 0 : m === dr ? 1 : m === db ? 2 : 3 }; }
          }
        }
        // also: wall corner inside the load rect (thin wall end poking into load)
        if (!deep) {
          const wpts = [[w.x0, w.y0], [w.x1, w.y0], [w.x1, w.y1], [w.x0, w.y1]];
          for (const [wx, wy] of wpts) {
            // transform into load-local frame
            const c = Math.cos(load.a), s = Math.sin(load.a);
            const dx = wx - load.x, dy = wy - load.y;
            const lx = c * dx + s * dy, ly = -s * dx + c * dy;
            if (lx > rect.cx - rect.hw && lx < rect.cx + rect.hw &&
                ly > rect.cy - rect.hh && ly < rect.cy + rect.hh) {
              const dl = lx - (rect.cx - rect.hw), dr = (rect.cx + rect.hw) - lx;
              const db = ly - (rect.cy - rect.hh), dtp = (rect.cy + rect.hh) - ly;
              const m = Math.min(dl, dr, db, dtp);
              // push direction in local frame, then to world
              let nlx = 0, nly = 0;
              if (m === dl) nlx = -1; else if (m === dr) nlx = 1;
              else if (m === db) nly = -1; else nly = 1;
              const nx = c * nlx - s * nly, ny = s * nlx + c * nly;
              deep = { px: wx, py: wy, m, nx, ny };
            }
          }
        }
        if (!deep) continue;
        any = true;

        // normal: from wall into load (push direction)
        let nx, ny;
        if (deep.nx !== undefined) { nx = deep.nx; ny = deep.ny; }
        else {
          if (deep.axis === 0) { nx = -1; ny = 0; }
          else if (deep.axis === 1) { nx = 1; ny = 0; }
          else if (deep.axis === 2) { nx = 0; ny = -1; }
          else { nx = 0; ny = 1; }
        }
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl; ny /= nl;

        // positional correction (with tiny slop to avoid jitter)
        const corr = Math.max(0, deep.m - 0.01);
        load.x += nx * corr;
        load.y += ny * corr;

        // impulse at contact point
        const rx = deep.px - load.x, ry = deep.py - load.y;
        const vpx = load.vx - load.wa * ry;
        const vpy = load.vy + load.wa * rx;
        const vn = vpx * nx + vpy * ny;
        if (vn < 0) {
          const rn = rx * ny - ry * nx;
          const denom = 1 / load.m + (rn * rn) / load.i;
          const j = (-(1 + P.restitution) * vn) / denom;
          load.vx += (j * nx) / load.m;
          load.vy += (j * ny) / load.m;
          load.wa += (rx * (j * ny) - ry * (j * nx)) / load.i;
          maxImpulse = Math.max(maxImpulse, j);

          // tangential friction at contact
          const tx = -ny, ty = nx;
          const vpx2 = load.vx - load.wa * ry;
          const vpy2 = load.vy + load.wa * rx;
          const vt = vpx2 * tx + vpy2 * ty;
          const rt = rx * ty - ry * tx;
          const denomT = 1 / load.m + (rt * rt) / load.i;
          let jt = -vt / denomT;
          const maxJt = P.wallFriction * Math.abs(j);
          jt = Math.max(-maxJt, Math.min(maxJt, jt));
          load.vx += (jt * tx) / load.m;
          load.vy += (jt * ty) / load.m;
          load.wa += (rx * (jt * ty) - ry * (jt * tx)) / load.i;
        }
      }
    }
    if (!any) break;
  }
  return maxImpulse;
}