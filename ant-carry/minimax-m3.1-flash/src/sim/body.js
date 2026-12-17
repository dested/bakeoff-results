// A tiny 2D rigid body plus an OBB collision solver.
//
// The body is the T-shaped load. It has mass and rotational inertia, it
// collides with the walls exactly (never overlapping them), and the only thing
// that moves it are the forces the ants apply.

export class Body {
  constructor(parts, density = 1, normalise = true) {
    const raw = parts.map((p) => ({ ...p }));
    let m = 0, cx = 0, cy = 0;
    for (const p of raw) {
      const area = 4 * p.hx * p.hy;
      m += area;
      cx += area * p.cx;
      cy += area * p.cy;
    }
    cx /= m;
    cy /= m;
    if (normalise) density = 1 / m;
    this.com = { x: cx, y: cy };
    this.parts = raw.map((p) => ({ ...p, cx: p.cx - cx, cy: p.cy - cy }));
    this.mass = m * density;
    let I = 0;
    for (const p of this.parts) {
      const w = 4 * p.hx * p.hy * density;
      I += (w * (4 * p.hx * p.hx + 4 * p.hy * p.hy)) / 12;
      I += w * (p.cx * p.cx + p.cy * p.cy);
    }
    this.inertia = I;
    this.invM = 1 / this.mass;
    this.invI = 1 / this.inertia;
    this.x = 0;
    this.y = 0;
    this.a = 0;
    this.vx = 0;
    this.vy = 0;
    this.w = 0;
    this.fx = 0;
    this.fy = 0;
    this.torque = 0;
    this.pvx = 0;
    this.pvy = 0;
    this.pw = 0;
  }

  setPose(x, y, a) {
    // x, y is where the *shape origin* (bar centre) goes.
    this.x = x + this.com.x * Math.cos(a) - this.com.y * Math.sin(a);
    this.y = y + this.com.x * Math.sin(a) + this.com.y * Math.cos(a);
    this.a = a;
  }

  toWorld(lx, ly) {
    const c = Math.cos(this.a);
    const s = Math.sin(this.a);
    return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c };
  }

  toLocal(wx, wy) {
    const c = Math.cos(this.a);
    const s = Math.sin(this.a);
    const dx = wx - this.x;
    const dy = wy - this.y;
    return { x: dx * c + dy * s, y: -dx * s + dy * c };
  }

  velocityAt(lx, ly) {
    const c = Math.cos(this.a);
    const s = Math.sin(this.a);
    const rx = lx * c - ly * s;
    const ry = lx * s + ly * c;
    return { x: this.vx - this.w * ry, y: this.vy + this.w * rx };
  }

  applyForce(fx, fy, lx, ly) {
    this.fx += fx;
    this.fy += fy;
    const c = Math.cos(this.a);
    const s = Math.sin(this.a);
    const rx = lx * c - ly * s;
    const ry = lx * s + ly * c;
    this.torque += rx * fy - ry * fx;
  }

  applyImpulse(jx, jy, lx, ly) {
    this.vx += jx * this.invM;
    this.vy += jy * this.invM;
    const c = Math.cos(this.a);
    const s = Math.sin(this.a);
    const rx = lx * c - ly * s;
    const ry = lx * s + ly * c;
    this.w += (rx * jy - ry * jx) * this.invI;
  }

  // Impulse applied at a point given in world coordinates, relative to the
  // centre of mass.
  applyImpulseAt(jx, jy, rx, ry) {
    this.vx += jx * this.invM;
    this.vy += jy * this.invM;
    this.w += (rx * jy - ry * jx) * this.invI;
  }

  clearForces() {
    this.fx = 0;
    this.fy = 0;
    this.torque = 0;
    this.pvx = 0;
    this.pvy = 0;
    this.pw = 0;
  }

  kinetic() {
    return 0.5 * this.mass * (this.vx * this.vx + this.vy * this.vy) + 0.5 * this.inertia * this.w * this.w;
  }
}

// ---- OBB helpers -------------------------------------------------------

export function partBox(part, body) {
  const c = Math.cos(body.a);
  const s = Math.sin(body.a);
  return {
    cx: body.x + part.cx * c - part.cy * s,
    cy: body.y + part.cx * s + part.cy * c,
    hx: part.hx,
    hy: part.hy,
    ux: c,
    uy: s,
    vx: -s,
    vy: c,
  };
}

// Vertices and outward face normals of an oriented box, in order.
function boxFaces(b) {
  const ux = b.ux * b.hx;
  const uy = b.uy * b.hx;
  const vx = b.vx * b.hy;
  const vy = b.vy * b.hy;
  return {
    v: [
      { x: b.cx - ux - vx, y: b.cy - uy - vy },
      { x: b.cx + ux - vx, y: b.cy + uy - vy },
      { x: b.cx + ux + vx, y: b.cy + uy + vy },
      { x: b.cx - ux + vx, y: b.cy - uy + vy },
    ],
    n: [
      { x: -b.vx, y: -b.vy },
      { x: b.ux, y: b.uy },
      { x: b.vx, y: b.vy },
      { x: -b.ux, y: -b.uy },
    ],
  };
}

// The face of `a` that is furthest from `b`: for each face of a, the
// separation of the deepest of b's vertices from that face's plane. If the
// result is positive the two shapes are apart along that axis.
function maxSeparation(a, facesA, facesB) {
  let best = -Infinity;
  let idx = 0;
  for (let i = 0; i < 4; i++) {
    const n = facesA.n[i];
    const v = facesA.v[i];
    let sep = Infinity;
    for (let j = 0; j < 4; j++) {
      const p = facesB.v[j];
      const d = (p.x - v.x) * n.x + (p.y - v.y) * n.y;
      if (d < sep) sep = d;
    }
    if (sep > best) {
      best = sep;
      idx = i;
    }
  }
  return { sep: best, idx };
}

function clipSegment(p0, p1, nx, ny, offset, out) {
  const d0 = p0.x * nx + p0.y * ny - offset;
  const d1 = p1.x * nx + p1.y * ny - offset;
  if (d0 <= 0) out.push({ x: p0.x, y: p0.y });
  if (d1 <= 0) out.push({ x: p1.x, y: p1.y });
  if (d0 * d1 < 0) {
    const t = d0 / (d0 - d1);
    out.push({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t });
  }
}

// Robust box-vs-box contact: reference face clipping. The normal is always
// taken from the reference face, so corner-on-corner contacts cannot flip
// direction between solver iterations.
export function collideBoxBox(A, B) {
  const fa = boxFaces(A);
  const fb = boxFaces(B);
  const sepA = maxSeparation(A, fa, fb);
  if (sepA.sep > 0) return null;
  const sepB = maxSeparation(B, fb, fa);
  if (sepB.sep > 0) return null;

  let refF;
  let incF;
  let flip;
  let ri;
  if (sepB.sep > sepA.sep + 0.001) {
    refF = fb;
    incF = fa;
    flip = true;
    ri = sepB.idx;
  } else {
    refF = fa;
    incF = fb;
    flip = false;
    ri = sepA.idx;
  }
  const rn = refF.n[ri];

  // The incident face is the one on the other box most anti-parallel to the
  // reference normal.
  let bi = 0;
  let bd = Infinity;
  for (let i = 0; i < 4; i++) {
    const d = incF.n[i].x * rn.x + incF.n[i].y * rn.y;
    if (d < bd) {
      bd = d;
      bi = i;
    }
  }
  let p0 = incF.v[bi];
  let p1 = incF.v[(bi + 1) % 4];

  // Clip against the reference face's two side planes.
  const rv0 = refF.v[ri];
  const rv1 = refF.v[(ri + 1) % 4];
  let tx = rv1.x - rv0.x;
  let ty = rv1.y - rv0.y;
  const tl = Math.hypot(tx, ty) || 1;
  tx /= tl;
  ty /= tl;

  let clipped = [];
  clipSegment(p0, p1, -tx, -ty, -(rv0.x * tx + rv0.y * ty), clipped);
  if (clipped.length < 2) return null;
  let clipped2 = [];
  clipSegment(clipped[0], clipped[1], tx, ty, rv1.x * tx + rv1.y * ty, clipped2);
  if (clipped2.length < 2) return null;

  // Keep the points that are actually inside the reference face.
  const points = [];
  for (const p of clipped2) {
    const sep = (p.x - rv0.x) * rn.x + (p.y - rv0.y) * rn.y;
    if (sep <= 0) points.push({ x: p.x, y: p.y, sep });
  }
  if (!points.length) return null;

  // Normal points from the wall towards the body.
  const nx = flip ? rn.x : -rn.x;
  const ny = flip ? rn.y : -rn.y;
  let depth = 0;
  for (const p of points) depth = Math.max(depth, -p.sep);
  return { nx, ny, points, depth };
}

function projectBox(box, ax, ay) {
  const centre = box.cx * ax + box.cy * ay;
  const ru = box.hx * Math.abs(box.ux * ax + box.uy * ay);
  const rv = box.hy * Math.abs(box.vx * ax + box.vy * ay);
  return { min: centre - ru - rv, max: centre + ru + rv };
}

// Returns {depth, nx, ny} with the normal pointing from b to a (i.e. the
// direction a box would have to move to get out of b), or null.
export function obbOverlap(a, b) {
  const axes = [
    [a.ux, a.uy],
    [a.vx, a.vy],
    [b.ux, b.uy],
    [b.vx, b.vy],
  ];
  let best = Infinity;
  let bnx = 0;
  let bny = 0;
  for (const [ax, ay] of axes) {
    const pa = projectBox(a, ax, ay);
    const pb = projectBox(b, ax, ay);
    const o = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (o <= 0) return null;
    if (o < best) {
      best = o;
      bnx = ax;
      bny = ay;
    }
  }
  // Point the normal from the wall (b) towards the body (a).
  const d = (a.cx - b.cx) * bnx + (a.cy - b.cy) * bny;
  if (d < 0) {
    bnx = -bnx;
    bny = -bny;
  }
  return { depth: best, nx: bnx, ny: bny };
}

function supportPoint(box, dx, dy) {
  const su = box.ux * dx + box.uy * dy;
  const sv = box.vx * dx + box.vy * dy;
  const eu = su >= 0 ? box.hx : -box.hx;
  const ev = sv >= 0 ? box.hy : -box.hy;
  return {
    x: box.cx + box.ux * eu + box.vx * ev,
    y: box.cy + box.uy * eu + box.vy * ev,
  };
}

// Resolve the body's contacts with static wall boxes.
// Velocity impulses handle bouncing and friction; a separate pass resolves
// penetration by moving the body out along the contact normal (split
// impulse), so no energy is injected.
export function solveContacts(body, walls, dt, opts) {
  const { friction = 0.4, restitution = 0.02, slop = 0.004 } = opts || {};
  let contacts = 0;
  const boxes = body.parts.map((p) => partBox(p, body));

  for (let iter = 0; iter < 6; iter++) {
    for (let i = 0; i < boxes.length; i++) {
      const bx = boxes[i];
      for (const wall of walls) {
        const hit = collideBoxBox(bx, wall);
        if (!hit) continue;
        contacts++;
        for (const p of hit.points) {
          const rx = p.x - body.x;
          const ry = p.y - body.y;
          const vpx = body.vx - body.w * ry;
          const vpy = body.vy + body.w * rx;
          const vn = vpx * hit.nx + vpy * hit.ny;
          const rn = rx * hit.ny - ry * hit.nx;
          const effN = body.invM + body.invI * rn * rn;
          let jn = 0;
          if (vn < 0) jn = -(1 + restitution) * vn / effN;
          if (jn <= 0) continue;
          body.applyImpulseAt(hit.nx * jn, hit.ny * jn, rx, ry);

          // Coulomb friction along the contact tangent.
          const tx = -hit.ny;
          const ty = hit.nx;
          const rt = rx * ty - ry * tx;
          const effT = body.invM + body.invI * rt * rt;
          const vpx2 = body.vx - body.w * ry;
          const vpy2 = body.vy + body.w * rx;
          const vt = vpx2 * tx + vpy2 * ty;
          let jt = -vt / effT;
          const maxT = friction * jn;
          if (jt > maxT) jt = maxT;
          if (jt < -maxT) jt = -maxT;
          body.applyImpulseAt(tx * jt, ty * jt, rx, ry);
        }
      }
    }
  }

  // Position pass: push the body out of any wall it is inside. This moves the
  // body without touching its velocity, so no energy is injected.
  let total = 0;
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      const bx = boxes[i];
      for (const wall of walls) {
        const hit = collideBoxBox(bx, wall);
        if (!hit) continue;
        const pen = hit.depth - slop;
        if (pen <= 0) continue;
        const corr = Math.min(pen, 0.02, Math.max(0, 0.05 - total)) * 0.8;
        if (corr <= 0) continue;
        body.x += hit.nx * corr;
        body.y += hit.ny * corr;
        total += corr;
        moved = true;
      }
    }
    if (!moved) break;
    for (let k = 0; k < body.parts.length; k++) boxes[k] = partBox(body.parts[k], body);
  }

  // A body this size cannot spin at 50 rad/s; clamp so that a bad corner
  // contact can never run away.
  const sp = Math.hypot(body.vx, body.vy);
  if (sp > 6) {
    body.vx *= 6 / sp;
    body.vy *= 6 / sp;
  }
  if (body.w > 12) body.w = 12;
  if (body.w < -12) body.w = -12;
  return contacts;
}
