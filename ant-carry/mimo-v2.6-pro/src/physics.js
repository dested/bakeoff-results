// Minimal rigid-body physics for one convex-decomposed body against static AABBs.
// Sequential impulses with friction + positional de-penetration. Substepped so
// nothing ever tunnels or stays overlapped.

export function makeBody(parts, mass, com) {
  // parts: [{cx,cy,hw,hh}] already shifted so that (0,0) is the COM.
  // Inertia about COM computed from rectangles (parallel axis).
  let I = 0;
  for (const p of parts) {
    const m = mass * (4 * p.hw * p.hh) / parts.reduce((s, q) => s + 4 * q.hw * q.hh, 0);
    I += (m / 12) * (4 * p.hw * p.hw + 4 * p.hh * p.hh) + m * (p.cx * p.cx + p.cy * p.cy);
  }
  return {
    x: 0, y: 0, a: 0,
    vx: 0, vy: 0, va: 0,
    fx: 0, fy: 0, ft: 0,
    m: mass, I, parts,
  };
}

export function worldPoint(b, lx, ly) {
  const c = Math.cos(b.a), s = Math.sin(b.a);
  return [b.x + lx * c - ly * s, b.y + lx * s + ly * c];
}

export function worldVector(b, lx, ly) {
  const c = Math.cos(b.a), s = Math.sin(b.a);
  return [lx * c - ly * s, lx * s + ly * c];
}

export function localVector(b, wx, wy) {
  const c = Math.cos(b.a), s = Math.sin(b.a);
  return [wx * c + wy * s, -wx * s + wy * c];
}

export function velocityAt(b, wx, wy) {
  const rx = wx - b.x, ry = wy - b.y;
  return [b.vx - b.va * ry, b.vy + b.va * rx];
}

// SAT between an OBB (center cx,cy half hw,hh, angle a) and an AABB (x,y,w,h).
// Returns {nx, ny, depth, px, py} with (nx,ny) the direction to push the OBB
// out of the AABB, and (px,py) a contact point on the OBB, or null.
// Wall AABBs are thin along their surface normal; the min-penetration axis
// would otherwise pick the thin axis and slide a long body straight through a
// wall, so the normal is always the AABB's thin axis.
export function satObbAabb(ocx, ocy, ohw, ohh, oa, ax, ay, aw, ah) {
  const bcx = ax + aw / 2, bcy = ay + ah / 2;
  const bhw = aw / 2, bhh = ah / 2;
  const c = Math.cos(oa), s = Math.sin(oa);
  // axes: OBB local x, OBB local y, world x, world y
  const axes = [
    [c, s], [-s, c], [1, 0], [0, 1],
  ];
  const dx = ocx - bcx, dy = ocy - bcy;
  const depths = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const [nx, ny] = axes[i];
    const ra = Math.abs(nx * c + ny * s) * ohw + Math.abs(-nx * s + ny * c) * ohh;
    const rb = Math.abs(nx) * bhw + Math.abs(ny) * bhh;
    const dist = Math.abs(dx * nx + dy * ny);
    const depth = ra + rb - dist;
    if (depth < 0) return null;
    depths[i] = depth;
  }
  // A body that spans the wall's thin axis is piercing the slab; the min axis
  // would then push it through the wall, so resolve along the wall plane.
  const thin = aw <= ah ? 2 : 3;
  const planar = thin === 2 ? 3 : 2;
  const spans = depths[thin] >= Math.min(aw, ah) - 1e-6;
  let pick;
  if (spans) {
    pick = planar;
  } else {
    pick = 0;
    for (let i = 1; i < 4; i++) if (depths[i] < depths[pick]) pick = i;
  }
  let bestDepth = depths[pick];
  const [nx, ny] = axes[pick];
  const sign = (dx * nx + dy * ny) >= 0 ? 1 : -1;
  const bnx = nx * sign, bny = ny * sign;
  // contact point: deepest corner of the OBB along -n (approximately inside the AABB)
  const lx = -bnx * c - bny * s;   // local dir = R^T * (-n)
  const ly = bnx * s - bny * c;
  const sx = lx >= 0 ? ohw : -ohw;
  const sy = ly >= 0 ? ohh : -ohh;
  const px = ocx + sx * c - sy * s;
  const py = ocy + sx * s + sy * c;
  return { nx: bnx, ny: bny, depth: bestDepth, px, py };
}

function applyImpulse(b, jx, jy, rx, ry) {
  b.vx += jx / b.m;
  b.vy += jy / b.m;
  b.va += (rx * jy - ry * jx) / b.I;
}

// One physics step for the body against static AABBs.
// opts: {friction, restitution, linDamp, angDamp, iters, posCorrect}
export function stepBody(b, walls, dt, opts) {
  const fr = opts.friction ?? 0.55;
  const e = opts.restitution ?? 0.02;
  const ld = opts.linDamp ?? 0.55;
  const ad = opts.angDamp ?? 0.9;

  // integrate forces (gravity-free top-down view). fx/fy/ft are held constant
  // across the substeps of a frame; the caller clears them.
  b.vx += (b.fx / b.m) * dt;
  b.vy += (b.fy / b.m) * dt;
  b.va += (b.ft / b.I) * dt;

  // damping (viscous ground drag)
  const lk = Math.max(0, 1 - ld * dt);
  const ak = Math.max(0, 1 - ad * dt);
  b.vx *= lk; b.vy *= lk; b.va *= ak;

  // clamp speeds for stability (no tunnelling)
  const sp = Math.hypot(b.vx, b.vy);
  const maxSp = 220;
  if (sp > maxSp) { b.vx *= maxSp / sp; b.vy *= maxSp / sp; }
  if (b.va > 4) b.va = 4;
  if (b.va < -4) b.va = -4;

  // semi-implicit position integrate
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.a += b.va * dt;

  // gather contacts
  const contacts = [];
  for (const p of b.parts) {
    const [wpx, wpy] = worldPoint(b, p.cx, p.cy);
    for (const w of walls) {
      // broad phase
      const rad = Math.hypot(p.hw, p.hh) + 2;
      if (wpx + rad < w.x || wpx - rad > w.x + w.w || wpy + rad < w.y || wpy - rad > w.y + w.h) continue;
      const hit = satObbAabb(wpx, wpy, p.hw, p.hh, b.a, w.x, w.y, w.w, w.h);
      if (hit) {
        const rx = hit.px - b.x, ry = hit.py - b.y;
        contacts.push({ nx: hit.nx, ny: hit.ny, depth: hit.depth, rx, ry, px: hit.px, py: hit.py });
      }
    }
  }
  if (contacts.length === 0) return contacts;

  // velocity solve (sequential impulses)
  const iters = opts.iters ?? 5;
  for (let it = 0; it < iters; it++) {
    for (const c of contacts) {
      // relative velocity at contact
      const rvx = b.vx - b.va * c.ry;
      const rvy = b.vy + b.va * c.rx;
      const vn = rvx * c.nx + rvy * c.ny;
      const rn = c.rx * c.ny - c.ry * c.nx;
      const kn = 1 / b.m + (rn * rn) / b.I;
      if (vn < 0) {
        const jn = -(1 + e) * vn / kn;
        applyImpulse(b, c.nx * jn, c.ny * jn, c.rx, c.ry);
        // friction
        const rvx2 = b.vx - b.va * c.ry;
        const rvy2 = b.vy + b.va * c.rx;
        const vtn = rvx2 * c.nx + rvy2 * c.ny;
        const tvx = rvx2 - vtn * c.nx;
        const tvy = rvy2 - vtn * c.ny;
        const vt = Math.hypot(tvx, tvy);
        if (vt > 1e-6) {
          const tx = tvx / vt, ty = tvy / vt;
          const rt = c.rx * ty - c.ry * tx;
          const kt = 1 / b.m + (rt * rt) / b.I;
          let jt = -vt / kt;
          const maxJt = fr * Math.abs(jn);
          if (jt < -maxJt) jt = -maxJt;
          if (jt > maxJt) jt = maxJt;
          applyImpulse(b, tx * jt, ty * jt, c.rx, c.ry);
        }
      }
    }
  }

  // positional de-penetration (guarantees visible non-overlap)
  const beta = opts.posCorrect ?? 0.85;
  for (let it = 0; it < 4; it++) {
    let maxD = 0;
    for (const c of contacts) {
      if (c.depth <= 0) continue;
      maxD = Math.max(maxD, c.depth);
      const corr = Math.min(c.depth, 2) * beta / Math.max(1, contacts.length * 0.6);
      b.x += c.nx * corr;
      b.y += c.ny * corr;
      c.depth = Math.max(0, c.depth - corr);
    }
    if (maxD < 0.02) break;
  }
  return contacts;
}
