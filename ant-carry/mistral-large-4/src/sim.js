// ============================================================================
// "Ants carry a T through two slits" — pure simulation core.
// No DOM, no rendering, no Math.random: deterministic for a given seed.
//
// RULE COMPLIANCE MAP (see RULES.md):
//  * Rule 1 (rigid body): the load is one rigid body (position, angle, velocity,
//    angular velocity). It moves only because ants apply forces at their grip
//    points; walls resolve through exact polygon-vs-rect contacts + impulses.
//  * Rule 2 (local knowledge): ant AI reads ONLY what senseAnt() returns:
//    own state, nearby ants (within SENSE_R), surface raycasts within RAY_LEN,
//    the local scent gradient, and — while gripping — the velocity of the load
//    AT THE GRIP POINT (the pull it feels). It never sees the load's global
//    position/angle, the map, or the exit. (The only global reads in this file
//    are in the harness functions that detect slit crossings for scoring.)
//  * Rule 3 (scent): scentAt() is a static field, stronger toward the nest,
//    passing through walls. It is the only thing that comes from outside.
//  * Rule 4 (no planner): no search, no waypoints, no scripted anything.
//    Behaviour is a per-ant state machine; see antThink().
// ============================================================================

export const DT = 1 / 240;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const D2R = Math.PI / 180;

// ---------------------------------------------------------------- course ---
export const W = {
  w: 1920, h: 1080, t: 24,               // world size, outer wall thickness
  nest: { x: 1425, y: 950, r: 200 },     // the nest (scent source, goal)
  slit1: { y: 300, x0: 820, x1: 1010 },  // gap in wall 1 (horizontal, left-ish)
  slit2: { y: 700, x0: 1330, x1: 1520 }, // gap in wall 2 (horizontal, right-ish)
};

// Wall segments as axis-aligned rects (the two slits are simply gaps).
export function wallRects() {
  const T = W.t, r = [];
  r.push({ x0: 0, y0: 0, x1: W.w, y1: T });                       // top
  r.push({ x0: 0, y0: W.h - T, x1: W.w, y1: W.h });               // bottom
  r.push({ x0: 0, y0: 0, x1: T, y1: W.h });                       // left
  r.push({ x0: W.w - T, y0: 0, x1: W.w, y1: W.h });               // right
  // wall 1: horizontal at y=300, slit x in [820,1010]
  r.push({ x0: T, y0: W.slit1.y - T / 2, x1: W.slit1.x0, y1: W.slit1.y + T / 2 });
  r.push({ x0: W.slit1.x1, y0: W.slit1.y - T / 2, x1: W.w - T, y1: W.slit1.y + T / 2 });
  // wall 2: horizontal at y=700, slit x in [1330,1520]
  r.push({ x0: T, y0: W.slit2.y - T / 2, x1: W.slit2.x0, y1: W.slit2.y + T / 2 });
  r.push({ x0: W.slit2.x1, y0: W.slit2.y - T / 2, x1: W.w - T, y1: W.slit2.y + T / 2 });
  return r;
}

// ------------------------------------------------------------------ load ---
// T shape in LOCAL coordinates relative to the centre of mass.
// Bar: 200 x 26, centred at (0,-28.9). Stem: 40 x 104, centred at (0,+36.1).
// Extent along local x = 200, along local y = 130. Slits are 190 wide, so the
// load fits through a slit ONLY when its 130-side faces the wall (bar across
// the direction of travel, stem alongside the wall). That is the "right way"
// it must be turned to; bar-parallel (200) never fits.
export const LOAD = {
  mass: 2.0,
  inertia: 3386 * 2.0,                    // about COM, for mass above
  verts: [
    [-100, -41.9], [100, -41.9], [100, -15.9], [20, -15.9],
    [20, 88.1], [-20, 88.1], [-20, -15.9], [-100, -15.9],
  ],
  rects: [                                 // the two OBBs used for collision
    { cx: 0, cy: -28.9, hx: 100, hy: 13 },
    { cx: 0, cy: 36.1, hx: 20, hy: 52 },
  ],
};

export const START = { x: 560, y: 130, theta: 0 * D2R };

// ------------------------------------------------------------------ scent ---
// Rule 3: weak scent, stronger toward the nest, passes straight through walls.
export function scentAt(x, y) {
  const dx = W.nest.x - x, dy = W.nest.y - y;
  const d = Math.hypot(dx, dy) + 1e-6;
  return 1 / (1 + d / 240);                // 1 at the nest, ~0 far away
}
// Local gradient: the ant samples the field at three nearby points.
export function scentGradient(x, y, e = 6) {
  const s0 = scentAt(x, y);
  const sx = (scentAt(x + e, y) - s0) / e;
  const sy = (scentAt(x, y + e) - s0) / e;
  const m = Math.hypot(sx, sy) + 1e-9;
  return { x: sx / m, y: sy / m, mag: s0 };
}

// ------------------------------------------------------------------ ants ----
export const ANT = {
  r: 4.5,
  senseR: 50,          // "a few body lengths" (body ~10u)
  rayLen: 40,
  rayAngles: [-70, -35, 0, 35, 70].map(a => a * D2R),
  gripDist: 14,        // attach when the surface is this close
  speed: 62,
  speedRe: 50,
  turn: 3.8,           // rad/s
  fMax: 1.05,          // force one ant can put on the load
  vEps: 7,             // grip-point speed below which the pull counts as jammed
  repel: 7,
};

// per-ant behaviour weights (see RULES.md)
export const BW = {
  carry:  { scent: 2.5, align: 0.4, persist: 0.3, noise: 0.25, jamTangent: 1.0 },
  search: { scent: 0.08, cohesion: 1.4, align: 0.5, wander: 1.1, avoid: 2.6, attract: 1.6 },
  repos:  { tangent: 1.0, outward: -0.4, scent: 0.1, avoid: 2.6, attract: 1.0 },
};

// ---------------------------------------------------------------- helpers ---
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const TAU = Math.PI * 2;
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }

function rayAABB(ox, oy, dx, dy, R) {
  // slab test; returns entry distance or Infinity
  let tmin = 0, tmax = Infinity, nx = 0, ny = 0;
  if (Math.abs(dx) < 1e-12) { if (ox < R.x0 || ox > R.x1) return null; }
  else {
    let t1 = (R.x0 - ox) / dx, t2 = (R.x1 - ox) / dx, n = -1;
    if (t1 > t2) { const q = t1; t1 = t2; t2 = q; n = 1; }
    if (t1 > tmin) { tmin = t1; nx = n; ny = 0; }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (Math.abs(dy) < 1e-12) { if (oy < R.y0 || oy > R.y1) return null; }
  else {
    let t1 = (R.y0 - oy) / dy, t2 = (R.y1 - oy) / dy, n = -1;
    if (t1 > t2) { const q = t1; t1 = t2; t2 = q; n = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = n; }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (tmin <= 0) return null;             // origin inside
  return { t: tmin, nx, ny };
}

function raySeg(ox, oy, dx, dy, ax, ay, bx, by) {
  const sx = bx - ax, sy = by - ay;
  const den = dx * sy - dy * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((ax - ox) * sy - (ay - oy) * sx) / den;
  const u = ((ax - ox) * dy - (ay - oy) * dx) / den;
  if (t > 0 && u >= 0 && u <= 1) return t;
  return null;
}

// ------------------------------------------------------------------- sim ----
export function createSim(seed, opts = {}) {
  const rng = mulberry32(seed);
  const walls = wallRects();
  const dt = DT;                          // physics step (s)
  const aiEvery = 2;                     // ant AI runs every 2nd step (120 Hz)

  const load = {
    x: START.x, y: START.y, theta: START.theta,
    vx: 0, vy: 0, omega: 0,
    fx: 0, fy: 0, tq: 0,
    mass: LOAD.mass, inertia: LOAD.inertia,
  };

  const ants = [];
  const events = [];                     // {t, type, ...} for sound/UI
  let time = 0, stepCount = 0;
  let through = 0, done = false, gaveUp = false;

  // ---- geometry helpers (used by physics AND by what an ant can feel) ----
  function cosT() { return Math.cos(load.theta); }
  function sinT() { return Math.sin(load.theta); }
  function localToWorld(lx, ly, out) {
    const c = cosT(), s = sinT();
    out.x = load.x + lx * c - ly * s;
    out.y = load.y + lx * s + ly * c;
    return out;
  }
  function worldToLocal(wx, wy, out) {
    const c = cosT(), s = sinT();
    const dx = wx - load.x, dy = wy - load.y;
    out.x = dx * c + dy * s;
    out.y = -dx * s + dy * c;
    return out;
  }
  const worldVerts = LOAD.verts.map(v => ({ x: 0, y: 0 }));
  function updateWorldVerts() {
    for (let i = 0; i < LOAD.verts.length; i++)
      localToWorld(LOAD.verts[i][0], LOAD.verts[i][1], worldVerts[i]);
  }
  function pointVel(px, py, out) {       // velocity of a load point (felt pull)
    out.x = load.vx - load.omega * (py - load.y);
    out.y = load.vy + load.omega * (px - load.x);
    return out;
  }

  // ---- contacts: exact polygon(load) vs rect(wall), SAT + vertex supports ---
  function computeContacts() {
    const c = cosT(), s = sinT();
    const out = [];
    for (const rc of LOAD.rects) {
      const cx = load.x + rc.cx * c - rc.cy * s;
      const cy = load.y + rc.cx * s + rc.cy * c;
      for (const R of walls) {
        const rcx = (R.x0 + R.x1) / 2, rcy = (R.y0 + R.y1) / 2;
        const rhx = (R.x1 - R.x0) / 2, rhy = (R.y1 - R.y0) / 2;
        const dx = cx - rcx, dy = cy - rcy;
        const a1x = c, a1y = s, a2x = -s, a2y = c;
        const axes = [[a1x, a1y], [a2x, a2y], [1, 0], [0, 1]];
        let best = null;
        for (const [ux, uy] of axes) {
          const rL = rc.hx * Math.abs(ux * a1x + uy * a1y) + rc.hy * Math.abs(ux * a2x + uy * a2y);
          const rW = rhx * Math.abs(ux) + rhy * Math.abs(uy);
          const dist = Math.abs(dx * ux + dy * uy);
          const ov = rL + rW - dist;
          if (ov <= 0) { best = null; break; }
          if (!best || ov < best.ov) best = { ov, ux, uy, d: dx * ux + dy * uy };
        }
        if (!best) continue;
        let nx = best.ux, ny = best.uy;
        if (best.d < 0) { nx = -nx; ny = -ny; }   // normal: wall -> load
        // contact points = load-rect vertices deepest along -n
        const verts = [];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          const vx = cx + sx * rc.hx * a1x + sy * rc.hy * a2x;
          const vy = cy + sx * rc.hx * a1y + sy * rc.hy * a2y;
          verts.push({ x: vx, y: vy, pen: (vx - cx) * nx + (vy - cy) * ny });
        }
        let m = Infinity;
        for (const v of verts) m = Math.min(m, v.pen);
        for (const v of verts) if (v.pen < m + 1e-6) out.push({ px: v.x, py: v.y, nx, ny, depth: best.ov });
      }
    }
    return out;
  }

  const BETA = 0.2, SLOP = 0.03, MU = 0.15, ITERS = 12, POS_LIN = 0.5, POS_ANG = 0.5;
  function solveContacts(contacts) {
    const invM = 1 / load.mass, invI = 1 / load.inertia;
    for (const c of contacts) {
      c.rx = c.px - load.x; c.ry = c.py - load.y;
      c.rn = c.rx * c.ny - c.ry * c.nx;
      c.lam = 0; c.lamT = 0;
      c.bias = BETA / dt * Math.max(0, c.depth - SLOP);
    }
    for (let it = 0; it < ITERS; it++) {
      for (const c of contacts) {
        const vn = load.vx * c.nx + load.vy * c.ny + load.omega * c.rn;
        let lam = -(vn - c.bias) / (invM + c.rn * c.rn * invI);
        const nl = Math.max(0, c.lam + lam); lam = nl - c.lam; c.lam = nl;
        load.vx += lam * c.nx * invM; load.vy += lam * c.ny * invM; load.omega += lam * c.rn * invI;
        const tx = -c.ny, ty = c.nx;
        const rt = c.rx * ty - c.ry * tx;
        const vt = load.vx * tx + load.vy * ty + load.omega * rt;
        let lt = -vt / (invM + rt * rt * invI);
        const mf = MU * c.lam;
        const nt = clamp(c.lamT + lt, -mf, mf); lt = nt - c.lamT; c.lamT = nt;
        load.vx += lt * tx * invM; load.vy += lt * ty * invM; load.omega += lt * rt * invI;
      }
    }
    // positional projection (mass-weighted) so the load never visibly overlaps
    const invM0 = 1 / load.mass, invI0 = 1 / load.inertia;
    for (const c of contacts) {
      const pen = c.depth - SLOP;
      if (pen <= 0) continue;
      const keff = invM0 + c.rn * c.rn * invI0;
      load.x += c.nx * pen * POS_LIN * (invM0 / keff);
      load.y += c.ny * pen * POS_LIN * (invM0 / keff);
      load.theta += pen * POS_LIN * (c.rn * invI0 / keff);
    }
  }

  // ---- what an ant may read (Rule 2). Nothing global about the load. ----
  const _pv = { x: 0, y: 0 };
  function senseAnt(a) {
    const s = {
      scent: scentGradient(a.x, a.y),                 // Rule 3: local field sample
      neighbors: [],                                  // ants within SENSE_R
      rays: [],                                       // surfaces within RAY_LEN
      gripVel: null,                                  // filled only while carrying
    };
    for (const b of ants) {
      if (b === a) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < ANT.senseR * ANT.senseR)
        s.neighbors.push({ dx, dy, d: Math.sqrt(d2), heading: b.heading, state: b.state, d: b.d });
    }
    for (let ri = 0; ri < ANT.rayAngles.length; ri++) {
      const ang = ANT.rayAngles[ri];
      const dx = Math.cos(a.heading + ang), dy = Math.sin(a.heading + ang);
      let best = null;
      for (const R of walls) {
        const h = rayAABB(a.x, a.y, dx, dy, R);
        if (h && h.t < ANT.rayLen && (!best || h.t < best.t)) best = { t: h.t, nx: h.nx, ny: h.ny, kind: 0, ang };
      }
      for (let i = 0; i < worldVerts.length; i++) {
        const p = worldVerts[i], q = worldVerts[(i + 1) % worldVerts.length];
        const t = raySeg(a.x, a.y, dx, dy, p.x, p.y, q.x, q.y);
        if (t !== null && t < ANT.rayLen && (!best || t < best.t)) {
          const ex = q.x - p.x, ey = q.y - p.y;
          const el = Math.hypot(ex, ey) + 1e-9;
          let nx = -ey / el, ny = ex / el;
          const hx = a.x + dx * t, hy = a.y + dy * t;
          if (nx * (a.x - hx) + ny * (a.y - hy) < 0) { nx = -nx; ny = -ny; }
          best = { t, nx, ny, kind: 1, hx, hy, ang };
        }
      }
      s.rays.push(best);
    }
    if (a.state === 'carry' && a.grip) {
      localToWorld(a.grip.lx, a.grip.ly, _pv);
      s.gripVel = pointVel(_pv.x, _pv.y, { x: 0, y: 0 }); // the pull it feels
      s.gripWorld = { x: _pv.x, y: _pv.y };
      s.gripN = { x: a.grip.nx * cosT() - a.grip.ny * sinT(), y: a.grip.nx * sinT() + a.grip.ny * cosT() };
    }
    return s;
  }

  // nearest point on the load outline (used to attach / to walk around it)
  function nearestOnLoad(wx, wy) {
    let best = null;
    for (let i = 0; i < worldVerts.length; i++) {
      const p = worldVerts[i], q = worldVerts[(i + 1) % worldVerts.length];
      const ex = q.x - p.x, ey = q.y - p.y;
      const L2 = ex * ex + ey * ey;
      let u = L2 > 0 ? ((wx - p.x) * ex + (wy - p.y) * ey) / L2 : 0;
      u = clamp(u, 0, 1);
      const px = p.x + u * ex, py = p.y + u * ey;
      const d = Math.hypot(wx - px, wy - py);
      if (!best || d < best.d) {
        const el = Math.sqrt(L2) + 1e-9;
        let nx = -ey / el, ny = ex / el;
        if (nx * (wx - px) + ny * (wy - py) < 0) { nx = -nx; ny = -ny; }
        best = { d, wx: px, wy: py, nx, ny };
      }
    }
    return best;
  }

  function attach(a, worldPt, nWorld) {
    const loc = worldToLocal(worldPt.x, worldPt.y, { x: 0, y: 0 });
    const c = cosT(), s = sinT();
    a.grip = {
      lx: loc.x, ly: loc.y,
      nx: nWorld.x * c + nWorld.y * s,   // local normal (what it feels)
      ny: -nWorld.x * s + nWorld.y * c,
    };
    a.state = 'carry';
    a.jam = 0;
    a.jamLimit = 2.5 + rng() * 3.5;
    a.side = rng() < 0.5 ? -1 : 1;
    a.reArc = 200 + rng() * 500;
    a.reTime = 7.5;
    a.arc = 0;
    events.push({ t: time, type: 'grip', id: a.id });
  }
  function release(a) {
    a.grip = null;
    a.state = 'reposition';
    a.arc = 0;
    a.reTime = 4.0 + rng() * 3.0;
    a.reArc = 200 + rng() * 500;
    a.side = rng() < 0.5 ? -1 : 1;
    events.push({ t: time, type: 'release', id: a.id });
  }

  // ---- the ant's brain. Reads only its own state + senseAnt() output. ----
  const _d = { x: 0, y: 0 };
  function antThink(a, s, dtA) {
    const w = a.state === 'carry' ? BW.carry : a.state === 'reposition' ? BW.repos : BW.search;
    let dx = 0, dy = 0;
    // smooth personal noise
    const nz = Math.sin(time * 2.1 + a.id * 12.9898) * 0.5 + Math.sin(time * 5.3 + a.id * 78.233) * 0.5;
    if (a.state === 'carry') {
      let ax = 0, ay = 0, n = 0;
      for (const nb of s.neighbors) {
        if (nb.state === 'carry') { ax += nb.d.x; ay += nb.d.y; }
        else { ax += Math.cos(nb.heading); ay += Math.sin(nb.heading); }
        n++;
      }
      if (n) { ax /= n; ay /= n; }
      dx = w.scent * s.scent.x + w.align * ax + w.persist * Math.cos(a.heading) + w.noise * nz;
      dy = w.scent * s.scent.y + w.align * ay + w.persist * Math.sin(a.heading) + w.noise * nz;
      // Rule 2: while gripping it feels the pull. If the load is not moving the
      // way it pulls (jam), it shifts its pull toward the local surface tangent
      // (it cannot read the load's angle; the tangent is local to its grip).
      if (s.gripVel) {
        const along = s.gripVel.x * dx + s.gripVel.y * dy;   // signed speed along pull
        if (along < ANT.vEps) a.jam += dtA; else a.jam = Math.max(0, a.jam - 2 * dtA);
        if (a.jam > 0.35) {
          const tx = -s.gripN.y * a.side, ty = s.gripN.x * a.side;
          const k = w.jamTangent * Math.min(1, a.jam);
          dx = dx * (1 - k) + tx * k;
          dy = dy * (1 - k) + ty * k;
        }
      }
      const m = Math.hypot(dx, dy) + 1e-9;
      a.d.x = dx / m; a.d.y = dy / m;
    } else if (a.state === 'reposition') {
      // walk around the load: follow the local surface tangent, pressing on it
      let nHit = null, bestT = 1e9;
      for (const r of s.rays) if (r && r.kind === 1 && r.t < bestT) { bestT = r.t; nHit = r; }
      if (nHit) {
        const tx = -nHit.ny * a.side, ty = nHit.nx * a.side;
        dx = w.tangent * tx + w.outward * nHit.nx + w.scent * s.scent.x;
        dy = w.tangent * ty + w.outward * nHit.ny + w.scent * s.scent.y;
      } else {
        dx = w.scent * s.scent.x + Math.cos(a.heading); dy = w.scent * s.scent.y + Math.sin(a.heading);
      }
      a.d.x = Math.cos(a.heading); a.d.y = Math.sin(a.heading);
    } else { // search
      let cx = 0, cy = 0, ax = 0, ay = 0, n = 0;
      for (const nb of s.neighbors) {
        cx += nb.dx; cy += nb.dy;
        ax += Math.cos(nb.heading); ay += Math.sin(nb.heading);
        n++;
      }
      if (n) { cx /= n; cy /= n; ax /= n; ay /= n; }
      const wander = a.heading + nz * 0.9;
      dx = w.scent * s.scent.x + w.cohesion * cx / (1 + Math.hypot(cx, cy) * 0.05)
         + w.align * ax + w.wander * Math.cos(wander);
      dy = w.scent * s.scent.y + w.cohesion * cy / (1 + Math.hypot(cx, cy) * 0.05)
         + w.align * ay + w.wander * Math.sin(wander);
      a.d.x = Math.cos(a.heading); a.d.y = Math.sin(a.heading);
    }
    // local tactile attraction: if the load is within sensing range, close in
    // (applies to detached ants only — a carrying ant is already on it)
    if (a.state !== 'carry') {
      let bt = 1e9, br = null;
      for (const r of s.rays) if (r && r.kind === 1 && r.t < bt) { bt = r.t; br = r; }
      if (br && bt < ANT.rayLen) {
        const aw = a.state === 'reposition' ? BW.repos.attract : BW.search.attract;
        dx += Math.cos(br.ang) * aw * (1 - bt / ANT.rayLen);
        dy += Math.sin(br.ang) * aw * (1 - bt / ANT.rayLen);
      }
    }
    // wall avoidance from local rays (walls only — never the load itself)
    let avx = 0, avy = 0;
    for (const r of s.rays) {
      if (!r || r.kind !== 0) continue;
      const wgt = (1 - r.t / ANT.rayLen);
      if (wgt > 0) { avx += r.nx * wgt; avy += r.ny * wgt; }
    }
    const aw = a.state === 'carry' ? 0 : w.avoid;
    dx += avx * aw; dy += avy * aw;
    const m = Math.hypot(dx, dy) + 1e-9;
    const want = Math.atan2(dy / m, dx / m);
    a.heading += clamp(angDiff(a.heading, want), -ANT.turn * dtA, ANT.turn * dtA);
    if (a.state !== 'carry') { a.d.x = Math.cos(a.heading); a.d.y = Math.sin(a.heading); }
  }

  // ---- movement + collisions for a detached ant ----
  function moveAnt(a, dt, speed) {
    a.x += Math.cos(a.heading) * speed * dt;
    a.y += Math.sin(a.heading) * speed * dt;
    // walls
    for (const R of walls) {
      const nx = clamp(a.x, R.x0, R.x1), ny = clamp(a.y, R.y0, R.y1);
      let dx = a.x - nx, dy = a.y - ny;
      const d2 = dx * dx + dy * dy;
      if (d2 < ANT.r * ANT.r) {
        const d = Math.sqrt(d2) + 1e-9;
        if (d > 1e-9) { a.x = nx + dx / d * ANT.r; a.y = ny + dy / d * ANT.r; }
        else {
          // centre inside: push out along the smallest axis
          const l = a.x - R.x0, rr = R.x1 - a.x, tp = a.y - R.y0, bt = R.y1 - a.y;
          const m = Math.min(l, rr, tp, bt);
          if (m === l) a.x = R.x0 - ANT.r; else if (m === rr) a.x = R.x1 + ANT.r;
          else if (m === tp) a.y = R.y0 - ANT.r; else a.y = R.y1 + ANT.r;
        }
      }
    }
    // load (detached ants walk around it)
    const c = cosT(), s = sinT();
    for (const rc of LOAD.rects) {
      const cx = load.x + rc.cx * c - rc.cy * s, cy = load.y + rc.cx * s + rc.cy * c;
      const lx = (a.x - cx) * c + (a.y - cy) * s;
      const ly = -(a.x - cx) * s + (a.y - cy) * c;
      const qx = clamp(lx, -rc.hx, rc.hx), qy = clamp(ly, -rc.hy, rc.hy);
      let dx = lx - qx, dy = ly - qy;
      const d2 = dx * dx + dy * dy;
      if (d2 < ANT.r * ANT.r) {
        const d = Math.sqrt(d2);
        if (d > 1e-9) {
          const wx = cx + (qx + dx / d * ANT.r) * c - (qy + dy / d * ANT.r) * s;
          const wy = cy + (qx + dx / d * ANT.r) * s + (qy + dy / d * ANT.r) * c;
          a.x = wx; a.y = wy;
        } else {
          const push = ANT.r - d;
          const wx = cx + (qx - (lx - qx || 0) + (lx > 0 ? push : -push)) * c - qy * s;
          a.x = cx + (qx + (lx - qx === 0 ? (lx >= 0 ? push : -push) : 0)) * c - qy * s;
          a.y = cy + (qx) * s + (qy + (ly - qy === 0 ? (ly >= 0 ? push : -push) : 0)) * c;
        }
      }
    }
  }

  // ---- one ant AI tick ----
  const _g = { x: 0, y: 0 };
  function antTick(a, dtA) {
    const s = senseAnt(a);
    antThink(a, s, dtA);
    if (a.state === 'carry' && a.grip) {
      localToWorld(a.grip.lx, a.grip.ly, _g);
      // apply the pull at the grip point (the only way the load ever moves)
      const f = ANT.fMax;
      load.fx += a.d.x * f; load.fy += a.d.y * f;
      load.tq += (_g.x - load.x) * (a.d.y * f) - (_g.y - load.y) * (a.d.x * f);
      a.x = _g.x + s.gripN.x * (ANT.r + 1);
      a.y = _g.y + s.gripN.y * (ANT.r + 1);
      a.heading = Math.atan2(a.d.y, a.d.x);
      if (a.jam > a.jamLimit || rng() < dtA * 0.012) release(a);
    } else {
      const speed = a.state === 'reposition' ? ANT.speedRe : ANT.speed;
      const px = a.x, py = a.y;
      moveAnt(a, dtA, speed);
      if (a.state === 'reposition') {
        a.arc += Math.hypot(a.x - px, a.y - py);
        a.reTime -= dtA;
        const near = nearestOnLoad(a.x, a.y);
        if (a.arc > 15 && near && near.d < ANT.gripDist * 1.6) {
          attach(a, { x: near.wx, y: near.wy }, { x: near.nx, y: near.ny });
        } else if (a.reTime <= 0) {
          if (near && near.d < ANT.gripDist * 2.5 && a.arc > a.reArc)
            attach(a, { x: near.wx, y: near.wy }, { x: near.nx, y: near.ny });
          else a.state = 'search';
        }
      } else {
        // search: grip on touch
        for (const r of s.rays) {
          if (r && r.kind === 1 && r.t < ANT.gripDist) {
            attach(a, { x: r.hx, y: r.hy }, { x: r.nx, y: r.ny });
            break;
          }
        }
      }
    }
  }

  // ---- public: spawn / remove (mouse) ----
  let nextId = 1;
  function spawnAnt(x, y) {
    const a = {
      id: nextId++, x, y,
      heading: rng() * TAU,
      state: 'search',
      grip: null,
      d: { x: 1, y: 0 },
      jam: 0, jamLimit: 1.5, side: 1, reArc: 60, reTime: 4, arc: 0,
    };
    ants.push(a);
    return a;
  }
  function removeAnt(a) {
    const i = ants.indexOf(a);
    if (i >= 0) ants.splice(i, 1);
  }
  function setAntCount(n) {
    n = clamp(Math.floor(n), 0, 160);
    while (ants.length > n) {
      // prefer removing detached ants
      const i = ants.findIndex(a => a.state !== 'carry');
      ants.splice(i >= 0 ? i : ants.length - 1, 1);
    }
    while (ants.length < n) {
      // drop new ants around the load (where the work is)
      const near = nearestOnLoad(load.x + (rng() - 0.5) * 200, load.y + (rng() - 0.5) * 200);
      const p = near && near.d < 260 ? { x: near.wx + near.nx * (ANT.r + 6 + rng() * 30), y: near.wy + near.ny * (ANT.r + 6 + rng() * 30) } : { x: load.x + (rng() - 0.5) * 240, y: load.y + (rng() - 0.5) * 240 };
      const a = spawnAnt(clamp(p.x, 30, W.w - 30), clamp(p.y, 30, W.h - 30));
      a.heading = Math.atan2(load.y - a.y, load.x - a.x);
    }
  }

  // ---- initial colony: already at work on the load ----
  function init() {
    const n = opts.ants ?? 100;
    for (let i = 0; i < n; i++) {
      const a = spawnAnt(0, 0);
      // ring around the load
      let x, y, tries = 0;
      do {
        const ang = rng() * TAU, rad = 95 + rng() * 110;
        x = load.x + Math.cos(ang) * rad; y = load.y + Math.sin(ang) * rad;
        tries++;
      } while (tries < 20 && (x < 34 || x > W.w - 34 || y < 34 || y > W.slit1.y - 60));
      a.x = x; a.y = y;
      a.heading = Math.atan2(load.y - a.y, load.x - a.x) + (rng() - 0.5);
      if (rng() < 0.55) {                 // majority start gripping: "at work"
        const per = [];
        let total = 0;
        for (let k = 0; k < worldVerts.length; k++) {
          const p = worldVerts[k], q = worldVerts[(k + 1) % worldVerts.length];
          const L = Math.hypot(q.x - p.x, q.y - p.y); per.push(L); total += L;
        }
        // initial colony grips biased to the bar (edges 0..3 are the bar outline)
        let barLen = per[0] + per[1] + per[2] + per[3];
        let pick = (rng() < 0.7 ? rng() * barLen : barLen + rng() * (total - barLen));
        for (let k = 0; k < worldVerts.length; k++) {
          pick -= per[k];
          if (pick <= 0) {
            const p = worldVerts[k], q = worldVerts[(k + 1) % worldVerts.length];
            const u = rng();
            const wx = p.x + (q.x - p.x) * u, wy = p.y + (q.y - p.y) * u;
            const el = Math.hypot(q.x - p.x, q.y - p.y) + 1e-9;
            let nx = -(q.y - p.y) / el, ny = (q.x - p.x) / el;
            if (nx * (load.x - wx) + ny * (load.y - wy) > 0) { nx = -nx; ny = -ny; }
            attach(a, { x: wx, y: wy }, { x: nx, y: ny });
            break;
          }
        }
      }
    }
  }

  // ---- one physics step ----
  function step() {
    stepCount++;
    const ai = stepCount % aiEvery === 0;
    const dtA = ai ? dt * aiEvery : 0;
    load.fx = 0; load.fy = 0; load.tq = 0;
    if (ai) {
      // ant-ant soft repulsion (local)
      for (let i = 0; i < ants.length; i++) {
        const a = ants[i];
        if (a.state === 'carry') continue;
        for (let j = i + 1; j < ants.length; j++) {
          const b = ants[j];
          if (b.state === 'carry') continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < ANT.repel * ANT.repel && d2 > 1e-9) {
            const d = Math.sqrt(d2), push = (ANT.repel - d) * 0.5;
            const ux = dx / d, uy = dy / d;
            a.x -= ux * push; a.y -= uy * push;
            b.x += ux * push; b.y += uy * push;
          }
        }
      }
      for (const a of ants) antTick(a, dtA);
    }
    // integrate the rigid body (Rule 1: only ant forces + damping move it)
    load.vx += load.fx / load.mass * dt;
    load.vy += load.fy / load.mass * dt;
    load.omega += load.tq / load.inertia * dt;
    const dl = 1 / (1 + 0.9 * dt), dr = 1 / (1 + 2.2 * dt);
    load.vx *= dl; load.vy *= dl; load.omega *= dr;
    const sp = Math.hypot(load.vx, load.vy);
    if (sp > 130) { load.vx *= 130 / sp; load.vy *= 130 / sp; }
    load.omega = clamp(load.omega, -3.2, 3.2);
    load.x += load.vx * dt;
    load.y += load.vy * dt;
    load.theta += load.omega * dt;
    updateWorldVerts();
    const contacts = computeContacts();
    solveContacts(contacts);
    updateWorldVerts();
    time += dt;

    // ---- harness-only global reads (scoring; ants never see these) ----
    if (through === 0 && load.y > W.slit1.y + 26) { through = 1; events.push({ t: time, type: 'slit', n: 1 }); }
    if (through === 1 && load.y > W.slit2.y + 26) { through = 2; events.push({ t: time, type: 'slit', n: 2 }); }
    if (through === 2 && Math.hypot(load.x - W.nest.x, load.y - W.nest.y) < W.nest.r) {
      if (!done) events.push({ t: time, type: 'done' });
      done = true;
    }
    if (!done && time > 1500) { done = true; gaveUp = true; }
  }

  function advance(seconds) {
    const n = Math.round(seconds / dt);
    for (let i = 0; i < n; i++) { step(); if (done && gaveUp) break; }
  }

  updateWorldVerts();
  init();
  updateWorldVerts();

  return {
    seed, walls, ants, load, W, LOAD, ANT,
    get time() { return time; },
    get through() { return through; },
    get done() { return done; },
    get gaveUp() { return gaveUp; },
    events,
    step, advance,
    spawnAnt, removeAnt, setAntCount,
    detach(a) { if (a.state === 'carry') { a.grip = null; a.state = 'search'; } },
    nearestOnLoad, localToWorld, worldToLocal, pointVel, senseAnt,
    get worldVerts() { return worldVerts; },
    carryingCount() { let n = 0; for (const a of ants) if (a.state === 'carry') n++; return n; },
  };
}
