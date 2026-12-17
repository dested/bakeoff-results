import { mulberry32, hashSeed } from "./rng.mjs";

// ---------------------------------------------------------------------------
// World constants (metres, kilograms, seconds)
// ---------------------------------------------------------------------------
export const WORLD = {
  arena: { xmin: 0, xmax: 16, ymin: -6, ymax: 6 },
  nest: { x: 10.35, y: -4.3 },
  start: { x: 2.05, y: 2.65, angle: 0 },
  wallA: { x: 5.0, thick: 0.34, y0: -6, y1: 6, slitCenter: 0.6, slitHalf: 1.06 },
  wallB: { y: -2.0, thick: 0.34, x0: 5.0, x1: 16, slitCenter: 10.6, slitHalf: 1.02 },
};

// T shape in local coordinates before recentring on the centre of mass.
export const T_SHAPE = {
  bar: { x0: -1.2, x1: 1.2, y0: 0.25, y1: 0.67 },
  stem: { x0: -0.31, x1: 0.31, y0: -1.17, y1: 0.25 },
};

export const PHYS = {
  mass: 2.4,
  dragLin: 6.0,
  dragQuad: 20.0,
  dragAng: 2.0,
  dragAngQuad: 4.0,
  wallFriction: 0.18,
  restitution: 0.0,
  dt: 1 / 240,
};

export const ANT = {
  force: 0.46,
  senseRadius: 0.95,
  bodyOffset: 0.105,
  walkSpeed: 0.8,
  roamSpeed: 0.4,
  minSpacing: 0.24,
  forceTau: 0.11,
  // decision weights
  wScent: 0.62,
  wFree: 0.86,
  wPersist: 0.34,
  wBias: 0.12,
  wMove: 0.5,
  wNoise: 0.16,
  relocRadius: 1.0,
  pRoamBase: 0.14,
  backoffProb: 0.5,
  backoffMin: 0.35,
  backoffMax: 0.85,
  // stall
  stallSpeed: 0.075,
  stallBase: 0.62,
  stallRand: 0.55,
};

const TAU = Math.PI * 2;

function norm(x, y) {
  const l = Math.hypot(x, y);
  return l > 1e-9 ? [x / l, y / l] : [1, 0];
}

// ---------------------------------------------------------------------------
// T geometry: COM, inertia, outline polygon, perimeter parametrisation
// ---------------------------------------------------------------------------
function buildTGeometry() {
  const { bar, stem } = T_SHAPE;
  const aBar = (bar.x1 - bar.x0) * (bar.y1 - bar.y0);
  const aStem = (stem.x1 - stem.x0) * (stem.y1 - stem.y0);
  const aTot = aBar + aStem;
  const cBar = [(bar.x0 + bar.x1) / 2, (bar.y0 + bar.y1) / 2];
  const cStem = [(stem.x0 + stem.x1) / 2, (stem.y0 + stem.y1) / 2];
  const comY = (aBar * cBar[1] + aStem * cStem[1]) / aTot;
  const comX = (aBar * cBar[0] + aStem * cStem[0]) / aTot;
  const shift = (r) => ({ x0: r.x0 - comX, x1: r.x1 - comX, y0: r.y0 - comY, y1: r.y1 - comY });
  const b = shift(bar);
  const s = shift(stem);
  const area = aTot;
  const dens = PHYS.mass / area;
  const mBar = aBar * dens;
  const mStem = aStem * dens;
  const hw = (r) => (r.x1 - r.x0) / 2;
  const hh = (r) => (r.y1 - r.y0) / 2;
  const bc = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  const sc = [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2];
  const inertia =
    mBar * ((hw(b) * 2) ** 2 + (hh(b) * 2) ** 2) / 12 + mBar * (bc[0] ** 2 + bc[1] ** 2) +
    mStem * ((hw(s) * 2) ** 2 + (hh(s) * 2) ** 2) / 12 + mStem * (sc[0] ** 2 + sc[1] ** 2);

  const parts = [
    { name: "bar", cx: bc[0], cy: bc[1], hw: hw(b), hh: hh(b) },
    { name: "stem", cx: sc[0], cy: sc[1], hw: hw(s), hh: hh(s) },
  ];

  // Outline polygon, CCW
  const poly = [
    [s.x0, s.y0], [s.x1, s.y0], [s.x1, b.y0], [b.x1, b.y0],
    [b.x1, b.y1], [b.x0, b.y1], [b.x0, b.y0], [s.x0, b.y0],
  ];
  const segs = [];
  let total = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const c = poly[(i + 1) % poly.length];
    const dx = c[0] - a[0], dy = c[1] - a[1];
    const len = Math.hypot(dx, dy);
    const nx = dy / len, ny = -dx / len;
    segs.push({ ax: a[0], ay: a[1], dx, dy, len, nx, ny, s0: total });
    total += len;
  }
  function perimeterPoint(sArc) {
    let u = ((sArc % total) + total) % total;
    for (const sg of segs) {
      if (u <= sg.s0 + sg.len || sg === segs[segs.length - 1]) {
        const t = Math.max(0, Math.min(1, (u - sg.s0) / sg.len));
        return { x: sg.ax + sg.dx * t, y: sg.ay + sg.dy * t, nx: sg.nx, ny: sg.ny };
      }
    }
    const sg = segs[0];
    return { x: sg.ax, y: sg.ay, nx: sg.nx, ny: sg.ny };
  }
  return { parts, poly, segs, perimeter: total, perimeterPoint, inertia, comY };
}

export const T_GEO = buildTGeometry();

export function loadCorners(load) {
  const c = Math.cos(load.angle), s = Math.sin(load.angle);
  const out = [];
  for (const p of T_GEO.parts) {
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const lx = p.cx + sx * p.hw, ly = p.cy + sy * p.hh;
      out.push({ x: load.x + c * lx - s * ly, y: load.y + s * lx + c * ly });
    }
  }
  return out;
}

export function loadToWorld(load, lx, ly) {
  const c = Math.cos(load.angle), s = Math.sin(load.angle);
  return { x: load.x + c * lx - s * ly, y: load.y + s * lx + c * ly };
}

export function loadDirToWorld(load, lx, ly) {
  const c = Math.cos(load.angle), s = Math.sin(load.angle);
  return { x: c * lx - s * ly, y: s * lx + c * ly };
}

export function loadWorldToLocal(load, wx, wy) {
  const c = Math.cos(load.angle), s = Math.sin(load.angle);
  const dx = wx - load.x, dy = wy - load.y;
  return { x: c * dx + s * dy, y: -s * dx + c * dy };
}

// ---------------------------------------------------------------------------
// Walls
// ---------------------------------------------------------------------------
function buildWalls() {
  const A = WORLD.wallA, B = WORLD.wallB, R = WORLD.arena;
  const at = A.thick / 2, bt = B.thick / 2;
  const walls = [];
  // Wall A: vertical, split by slit
  walls.push({ x0: A.x - at, x1: A.x + at, y0: A.y0, y1: A.slitCenter - A.slitHalf, kind: "A" });
  walls.push({ x0: A.x - at, x1: A.x + at, y0: A.slitCenter + A.slitHalf, y1: A.y1, kind: "A" });
  // Wall B: horizontal, split by slit
  walls.push({ x0: B.x0 - at, x1: B.slitCenter - B.slitHalf, y0: B.y - bt, y1: B.y + bt, kind: "B" });
  walls.push({ x0: B.slitCenter + B.slitHalf, x1: B.x1, y0: B.y - bt, y1: B.y + bt, kind: "B" });
  // Arena border (thick, outside the visible room)
  const T = 0.5;
  walls.push({ x0: R.xmin - T, x1: R.xmin, y0: R.ymin - T, y1: R.ymax + T, kind: "border" });
  walls.push({ x0: R.xmax, x1: R.xmax + T, y0: R.ymin - T, y1: R.ymax + T, kind: "border" });
  walls.push({ x0: R.xmin - T, x1: R.xmax + T, y0: R.ymin - T, y1: R.ymin, kind: "border" });
  walls.push({ x0: R.xmin - T, x1: R.xmax + T, y0: R.ymax, y1: R.ymax + T, kind: "border" });
  return walls;
}

export const WALLS = buildWalls();

// Ray vs rect; returns entry distance or Infinity
function rayRect(ox, oy, dx, dy, r) {
  let tmin = 0, tmax = Infinity;
  if (Math.abs(dx) < 1e-9) {
    if (ox < r.x0 || ox > r.x1) return Infinity;
  } else {
    let t1 = (r.x0 - ox) / dx, t2 = (r.x1 - ox) / dx;
    if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }
  if (Math.abs(dy) < 1e-9) {
    if (oy < r.y0 || oy > r.y1) return Infinity;
  } else {
    let t1 = (r.y0 - oy) / dy, t2 = (r.y1 - oy) / dy;
    if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }
  return tmin;
}

export function rayFreeDist(x, y, dx, dy, maxDist) {
  let best = maxDist;
  for (const w of WALLS) {
    if (w.kind === "border") continue;
    const t = rayRect(x, y, dx, dy, w);
    if (t < best) best = t;
  }
  // arena borders too (cheap analytic)
  const R = WORLD.arena;
  if (dx > 1e-9) best = Math.min(best, (R.xmax - x) / dx);
  if (dx < -1e-9) best = Math.min(best, (R.xmin - x) / dx);
  if (dy > 1e-9) best = Math.min(best, (R.ymax - y) / dy);
  if (dy < -1e-9) best = Math.min(best, (R.ymin - y) / dy);
  return Math.max(0, best);
}

export function scentAt(x, y) {
  const dx = WORLD.nest.x - x, dy = WORLD.nest.y - y;
  const d = Math.hypot(dx, dy);
  const L = 6.5;
  return Math.exp(-d / L);
}

// local chemotaxis: finite differences over a body-length scale
export function scentDir(x, y) {
  const e = 0.14;
  const gx = scentAt(x + e, y) - scentAt(x - e, y);
  const gy = scentAt(x, y + e) - scentAt(x, y - e);
  return norm(gx, gy);
}

// ---------------------------------------------------------------------------
// Collision helpers
// ---------------------------------------------------------------------------
function obbCorners(cx, cy, ca, sa, hw, hh) {
  const out = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const lx = sx * hw, ly = sy * hh;
    out.push({ x: cx + ca * lx - sa * ly, y: cy + sa * lx + ca * ly });
  }
  return out;
}

function pointInRect(p, r, eps) {
  return p.x > r.x0 - eps && p.x < r.x1 + eps && p.y > r.y0 - eps && p.y < r.y1 + eps;
}

function pointInObb(p, cx, cy, ca, sa, hw, hh, eps) {
  const dx = p.x - cx, dy = p.y - cy;
  const lx = ca * dx + sa * dy, ly = -sa * dx + ca * dy;
  return Math.abs(lx) <= hw + eps && Math.abs(ly) <= hh + eps;
}

function segIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / den;
  const u = ((cx - ax) * ry - (cy - ay) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: ax + rx * t, y: ay + ry * t };
}

function collectContacts(load, slop = 0) {
  const contacts = [];
  const c = Math.cos(load.angle), s = Math.sin(load.angle);
  for (const part of T_GEO.parts) {
    const cx = load.x + c * part.cx - s * part.cy;
    const cy = load.y + s * part.cx + c * part.cy;
    const rr = Math.hypot(part.hw, part.hh) + slop;
    const corners = obbCorners(cx, cy, c, s, part.hw, part.hh);
    for (const w of WALLS) {
      const wx = (w.x0 + w.x1) / 2, wy = (w.y0 + w.y1) / 2;
      if (cx + rr < w.x0 || cx - rr > w.x1 || cy + rr < w.y0 || cy - rr > w.y1) continue;
      const axes = [[1, 0], [0, 1], [c, s], [-s, c]];
      let minOv = Infinity, nAx = 0, nAy = 0;
      let separated = false;
      for (const [ax, ay] of axes) {
        let pmin = Infinity, pmax = -Infinity;
        for (const p of corners) {
          const d = p.x * ax + p.y * ay;
          if (d < pmin) pmin = d;
          if (d > pmax) pmax = d;
        }
        let wmin = Infinity, wmax = -Infinity;
        for (const [qx, qy] of [[w.x0, w.y0], [w.x1, w.y0], [w.x1, w.y1], [w.x0, w.y1]]) {
          const d = qx * ax + qy * ay;
          if (d < wmin) wmin = d;
          if (d > wmax) wmax = d;
        }
        const ov = Math.min(pmax, wmax) - Math.max(pmin, wmin);
        if (ov <= -slop) { separated = true; break; }
        if (ov < minOv) { minOv = ov; nAx = ax; nAy = ay; }
      }
      if (separated) continue;
      let nx = nAx, ny = nAy;
      const dir = (cx - wx) * nx + (cy - wy) * ny;
      if (dir < 0) { nx = -nx; ny = -ny; }
      // contact points
      const eps = 0.004 + slop;
      const pts = [];
      for (const p of corners) if (pointInRect(p, w, eps)) pts.push(p);
      const wc = [{ x: w.x0, y: w.y0 }, { x: w.x1, y: w.y0 }, { x: w.x1, y: w.y1 }, { x: w.x0, y: w.y1 }];
      for (const p of wc) if (pointInObb(p, cx, cy, c, s, part.hw, part.hh, eps)) pts.push(p);
      if (pts.length === 0) {
        // edge-edge intersections
        for (let i = 0; i < 4; i++) {
          const a = corners[i], b = corners[(i + 1) % 4];
          for (let j = 0; j < 4; j++) {
            const q0 = wc[j], q1 = wc[(j + 1) % 4];
            const hit = segIntersect(a.x, a.y, b.x, b.y, q0.x, q0.y, q1.x, q1.y);
            if (hit) pts.push(hit);
          }
        }
      }
      if (pts.length === 0) pts.push({ x: cx, y: cy });
      // dedupe
      const uniq = [];
      for (const p of pts) {
        if (!uniq.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.025)) uniq.push(p);
      }
      contacts.push({ nx, ny, depth: minOv, pts: uniq, kind: w.kind, part: part.name });
    }
  }
  return contacts;
}

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------
export class Sim {
  constructor(opts = {}) {
    this.seed = (opts.seed ?? 1) >>> 0;
    this.dt = PHYS.dt;
    this.rng = mulberry32(hashSeed(this.seed));
    this.time = 0;
    this.through = 0;
    this.done = false;
    this.doneTime = null;
    this.firstThrough1 = null;
    this.load = {
      x: WORLD.start.x, y: WORLD.start.y, angle: WORLD.start.angle,
      vx: 0, vy: 0, omega: 0,
    };
    this.ants = [];
    this.nextId = 1;
    this.maxPenetration = 0;
    this.jamT = 0;
    this.jammed = false;
    this.stats = { releases: 0, grips: 0, backoffs: 0, events: [] };
    this.occupied = []; // parallel to ants, arclength for gripping ants
    const n = opts.ants ?? 28;
    this.spawnInitial(n);
    if (opts.prewarm) this.prewarm(opts.prewarm);
  }

  rand() { return this.rng(); }
  randRange(a, b) { return a + (b - a) * this.rng(); }

  spawnInitial(n) {
    const P = T_GEO.perimeter;
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.35 * this.rng()) / n) * P;
      this.addAntAt(s);
    }
  }

  addAntAt(s) {
    const gp = T_GEO.perimeterPoint(s);
    const w = loadToWorld(this.load, gp.x + gp.nx * ANT.bodyOffset, gp.y + gp.ny * ANT.bodyOffset);
    const sd = scentDir(w.x, w.y);
    const ant = {
      id: this.nextId++,
      mode: "grip",
      sub: null,
      s: s % T_GEO.perimeter,
      targetS: null,
      walkDir: 1,
      x: w.x, y: w.y,
      heading: Math.atan2(sd[1], sd[0]),
      dx: sd[0], dy: sd[1],
      moveX: sd[0], moveY: sd[1],
      fx: 0, fy: 0,
      desiredX: sd[0], desiredY: sd[1],
      timer: this.randRange(0.0, 0.14),
      decisionInt: this.randRange(0.09, 0.16),
      stallT: 0,
      stallThresh: ANT.stallBase + ANT.stallRand * this.rng(),
      biasX: Math.cos(this.rand() * TAU), biasY: Math.sin(this.rand() * TAU),
      biasT: this.randRange(0.6, 1.6),
      releases: 0,
      roamT: 0,
      roamDur: 0,
      roamOriginX: 0, roamOriginY: 0,
      age: 0,
      pull: 0,
      stallStreak: 0,
      moveT: 0,
      roamRadius: 1.2,
      backoffT: 0,
    };
    this.ants.push(ant);
    return ant;
  }

  // Add an ant near a world point (mouse "drop in"): it starts as a free
  // searcher that wanders the patch of floor where it was dropped (drifting
  // up the scent) until it senses the load's rim, then grips.
  addAntNear(wx, wy) {
    const ant = this.addAntAt(0);
    ant.mode = "roam";
    ant.sub = "roam";
    ant.drop = true;
    ant.x = Math.max(WORLD.arena.xmin + 0.3, Math.min(WORLD.arena.xmax - 0.3, wx));
    ant.y = Math.max(WORLD.arena.ymin + 0.3, Math.min(WORLD.arena.ymax - 0.3, wy));
    ant.roamT = 0;
    ant.roamDur = this.randRange(2.2, 4.2);
    ant.roamRadius = 2.6;
    ant.roamOriginX = ant.x; ant.roamOriginY = ant.y;
    const sd = scentDir(ant.x, ant.y);
    ant.heading = Math.atan2(sd[1], sd[0]);
    ant.moveX = sd[0]; ant.moveY = sd[1];
    // start on a slightly random heading so successive drops do not stack up
    const j = this.randRange(-1.1, 1.1), cj = Math.cos(j), sj = Math.sin(j);
    ant.moveX = sd[0] * cj - sd[1] * sj; ant.moveY = sd[0] * sj + sd[1] * cj;
    ant.releases = 0;
    return ant;
  }

  // Remove nearest ant to world point (mouse "remove")
  removeAntNear(wx, wy, maxDist = 0.9) {
    let bi = -1, bd = maxDist;
    for (let i = 0; i < this.ants.length; i++) {
      const a = this.ants[i];
      const d = Math.hypot(a.x - wx, a.y - wy);
      if (d < bd) { bd = d; bi = i; }
    }
    if (bi >= 0) {
      const [a] = this.ants.splice(bi, 1);
      return a;
    }
    return null;
  }

  addAntAnywhere() {
    const P = T_GEO.perimeter;
    for (let k = 0; k < 40; k++) {
      const s = this.rng() * P;
      if (this.isFreeS(s, null)) {
        const ant = this.addAntAt(s);
        ant.stagger = this.randRange(0.0, 0.3);
        return ant;
      }
    }
    const s = this.rng() * P;
    return this.addAntAt(s);
  }

  removeAntRandom() {
    if (this.ants.length === 0) return null;
    const i = Math.floor(this.rng() * this.ants.length);
    return this.ants.splice(i, 1)[0];
  }

  isFreeS(s, self) {
    const P = T_GEO.perimeter, sp = ANT.minSpacing;
    for (const a of this.ants) {
      if (a === self || a.mode !== "grip") continue;
      let d = Math.abs(a.s - s);
      d = Math.min(d, P - d);
      if (d < sp) return false;
    }
    return true;
  }

  arcDelta(from, to, P) {
    let d = (to - from) % P;
    if (d > P / 2) d -= P;
    if (d < -P / 2) d += P;
    return d;
  }

  // ------------------------------------------------------------------
  gripWorld(a) {
    const gp = T_GEO.perimeterPoint(a.s);
    return loadToWorld(this.load, gp.x + gp.nx * ANT.bodyOffset, gp.y + gp.ny * ANT.bodyOffset);
  }

  gripContactWorld(a) {
    const gp = T_GEO.perimeterPoint(a.s);
    const pc = loadToWorld(this.load, gp.x, gp.y);
    const nw = loadDirToWorld(this.load, gp.nx, gp.ny);
    return { px: pc.x, py: pc.y, nx: nw.x, ny: nw.y };
  }

  pointVel(px, py) {
    const L = this.load;
    const rx = px - L.x, ry = py - L.y;
    return { x: L.vx - L.omega * ry, y: L.vy + L.omega * rx };
  }

  // ------------------------------------------------------------------
  // Ant rules (local only)
  // ------------------------------------------------------------------
  chooseGripDir(a, w) {
    const g = scentDir(w.x, w.y);
    const oldX = a.desiredX, oldY = a.desiredY;
    // individual, slowly wandering pull bias (changes every few seconds)
    a.biasT -= a.decisionInt;
    if (a.biasT <= 0) {
      a.biasT = this.randRange(1.4, 3.8);
      const ba = this.rand() * TAU;
      a.biasX = Math.cos(ba); a.biasY = Math.sin(ba);
    }
    const L = this.load;
    const lv = Math.hypot(L.vx, L.vy);
    const mvx = lv > 0.06 ? L.vx / lv : 0, mvy = lv > 0.06 ? L.vy / lv : 0;
    const mvW = lv > 0.06 ? ANT.wMove : 0;
    let bestScore = -Infinity, bdx = oldX, bdy = oldY;
    const N = 24;
    for (let k = 0; k < N; k++) {
      const ang = (k / N) * TAU;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const free = rayFreeDist(w.x, w.y, dx, dy, ANT.senseRadius) / ANT.senseRadius;
      let score =
        ANT.wScent * (dx * g[0] + dy * g[1]) +
        ANT.wFree * Math.pow(free, 1.6) +
        ANT.wPersist * (dx * oldX + dy * oldY) +
        ANT.wBias * (dx * a.biasX + dy * a.biasY) +
        mvW * (dx * mvx + dy * mvy) +
        (this.rng() - 0.5) * ANT.wNoise;
      if (free * ANT.senseRadius < 0.14) score -= 0.5;
      if (score > bestScore) { bestScore = score; bdx = dx; bdy = dy; }
    }
    a.desiredX = bdx; a.desiredY = bdy;
  }

  updateGripAnt(a, dt) {
    const w = this.gripWorld(a);
    a.x = w.x; a.y = w.y;
    a.heading = Math.atan2(a.desiredY, a.desiredX);
    if (a.backoffT > 0) {
      a.backoffT -= dt;
      if (a.backoffT <= 0) {
        // after backing off, let go and find a new place
        this.releaseAnt(a, w);
        return;
      }
    } else {
      a.timer -= dt;
      if (a.timer <= 0) {
        a.timer = a.decisionInt * this.randRange(0.75, 1.3);
        this.chooseGripDir(a, w);
      }
    }
    // smoothed force toward desired direction
    const k = 1 - Math.exp(-dt / ANT.forceTau);
    const fs = this.done ? 0.3 : 1;
    const tx = a.desiredX * ANT.force * fs, ty = a.desiredY * ANT.force * fs;
    a.fx += (tx - a.fx) * k;
    a.fy += (ty - a.fy) * k;
    const fm = Math.hypot(a.fx, a.fy);
    a.pull = fm / ANT.force;
    // apply force at the grip point on the load boundary
    const cw = this.gripContactWorld(a);
    this.sumFx += a.fx; this.sumFy += a.fy;
    this.sumTau += (cw.px - this.load.x) * a.fy - (cw.py - this.load.y) * a.fx;

    // stall / progress sensing through the load
    const vp = this.pointVel(cw.px, cw.py);
    const speed = Math.hypot(vp.x, vp.y);
    if (a.backoffT > 0) {
      // pulling backwards on purpose: not stalled
      a.stallT = Math.max(0, a.stallT - 3 * dt);
    } else {
      if (speed < ANT.stallSpeed) { a.stallT += dt; a.moveT = 0; }
      else {
        a.stallT = Math.max(0, a.stallT - 2.2 * dt);
        a.moveT = (a.moveT || 0) + dt;
        if (a.moveT > 0.9) a.stallStreak = 0;
      }
      // also frustrate if the path right in front is blocked for a while
      const freeAhead = rayFreeDist(w.x, w.y, a.desiredX, a.desiredY, ANT.senseRadius);
      if (freeAhead < 0.13) a.stallT += dt * 0.5;
      if (a.stallT > a.stallThresh) {
        const streak = a.stallStreak || 0;
        const q = Math.min(0.85, ANT.backoffProb + 0.08 * streak);
        if (this.rng() < q) this.startBackoff(a);
        else this.releaseAnt(a, w);
      }
    }
    a.age += dt;
  }

  startBackoff(a) {
    // frustrated by no progress: heave the load the other way for a moment
    a.backoffT = this.randRange(ANT.backoffMin, ANT.backoffMax);
    a.stallStreak = (a.stallStreak || 0) + 1;
    a.stallT = 0;
    a.timer = a.backoffT;
    const ang = Math.atan2(-a.desiredY, -a.desiredX) + this.randRange(-0.8, 0.8);
    a.desiredX = Math.cos(ang); a.desiredY = Math.sin(ang);
    this.stats.backoffs = (this.stats.backoffs || 0) + 1;
  }

  releaseAnt(a, w) {
    a.releases++;
    a.stallStreak = (a.stallStreak || 0) + 1;
    this.stats.releases++;
    a.fx = 0; a.fy = 0; a.pull = 0;
    a.stallT = 0;
    a.stallThresh = ANT.stallBase + ANT.stallRand * this.rng();
    const streak = a.stallStreak;
    // Mostly relocate along the load's rim; sometimes walk around freely.
    const pRoam = Math.min(0.7, ANT.pRoamBase + 0.09 * (streak - 1) + 0.03 * Math.min(a.releases, 5));
    if (this.rng() < pRoam) {
      a.mode = "roam";
      a.sub = "roam";
      a.roamT = 0;
      a.roamDur = this.randRange(0.6, 1.1) + 0.25 * Math.min(streak, 4);
      a.roamRadius = 1.0 + 0.3 * Math.min(streak, 4);
      a.roamOriginX = w.x; a.roamOriginY = w.y;
      // initially step back/around: away from what blocked it
      const ang = Math.atan2(a.desiredY, a.desiredX) + Math.PI + this.randRange(-1.0, 1.0);
      a.moveX = Math.cos(ang); a.moveY = Math.sin(ang);
      return;
    }
    // walk along perimeter to a locally better grip spot
    const P = T_GEO.perimeter;
    let bestS = a.s, bestScore = -Infinity;
    const cur = a.s;
    const radius = ANT.relocRadius + 0.35 * Math.min(streak - 1, 3);
    const explore = Math.min(0.8, 0.3 + 0.12 * (streak - 1));
    const tries = 10 + 4 * Math.min(streak, 3);
    for (let i = 0; i < tries; i++) {
      const ds = this.randRange(-radius, radius);
      if (Math.abs(ds) < 0.25) continue;
      let s = ((cur + ds) % P + P) % P;
      if (!this.isFreeS(s, a)) continue;
      const gp = T_GEO.perimeterPoint(s);
      const wp = loadToWorld(this.load, gp.x + gp.nx * ANT.bodyOffset, gp.y + gp.ny * ANT.bodyOffset);
      const g = scentDir(wp.x, wp.y);
      const free = rayFreeDist(wp.x, wp.y, g[0], g[1], ANT.senseRadius) / ANT.senseRadius;
      let freeBest = free;
      for (const off of [-0.7, 0, 0.7]) {
        const ca = Math.cos(off), sa = Math.sin(off);
        const fx = g[0] * ca - g[1] * sa, fy = g[0] * sa + g[1] * ca;
        const f2 = rayFreeDist(wp.x, wp.y, fx, fy, ANT.senseRadius) / ANT.senseRadius;
        if (f2 > freeBest) freeBest = f2;
      }
      const score = (1 - explore) * 0.9 * freeBest + explore * this.rng() * 1.1 - 0.18 * Math.abs(ds) + 0.25 * this.rng();
      if (score > bestScore) { bestScore = score; bestS = s; }
    }
    a.mode = "walk";
    a.sub = "walk";
    a.targetS = bestS;
    const d = this.arcDelta(a.s, bestS, P);
    a.walkDir = Math.sign(d) || 1;
    a.walkRemaining = Math.abs(d);
    a.walkPause = 0.05 + 0.1 * this.rng();
    a.fx = 0; a.fy = 0;
  }

  updateWalkAnt(a, dt) {
    // crawling along the load's rim toward a new grip point
    if (a.walkPause > 0) { a.walkPause -= dt; this.placeOnRim(a); return; }
    const P = T_GEO.perimeter;
    const step = ANT.walkSpeed * dt;
    const d = this.arcDelta(a.s, a.targetS, P);
    if (Math.abs(d) <= step + 0.01) {
      a.s = a.targetS;
      if (!this.isFreeS(a.s, a)) {
        // someone took it: look for nearest free spot
        let found = false;
        for (let off = 0.24; off < 1.4 && !found; off += 0.12) {
          for (const sgn of [1, -1]) {
            const s = ((a.targetS + sgn * off) % P + P) % P;
            if (this.isFreeS(s, a)) { a.s = s; found = true; break; }
          }
        }
      }
      this.gripAnt(a);
      return;
    }
    a.s = ((a.s + Math.sign(d) * step) % P + P) % P;
    this.placeOnRim(a);
    // small chance to keep searching if blocked spot
  }

  placeOnRim(a) {
    const w = this.gripWorld(a);
    const gp = T_GEO.perimeterPoint(a.s);
    const n = loadDirToWorld(this.load, gp.nx, gp.ny);
    const tang = loadDirToWorld(this.load, -gp.ny, gp.nx);
    const sgn = Math.sign(this.arcDelta(a.s, a.targetS ?? a.s + 1, T_GEO.perimeter)) || 1;
    a.heading = Math.atan2(tang.y * sgn, tang.x * sgn);
    a.moveX = tang.x * sgn; a.moveY = tang.y * sgn;
    a.x = w.x; a.y = w.y;
    a.desiredX = tang.x * sgn; a.desiredY = tang.y * sgn;
  }

  gripAnt(a) {
    a.mode = "grip";
    a.sub = null;
    a.drop = false;
    a.stallT = 0;
    a.pull = 0;
    a.timer = 0;
    const w = this.gripWorld(a);
    const g = scentDir(w.x, w.y);
    a.desiredX = g[0]; a.desiredY = g[1];
    this.stats.grips++;
  }

  updateRoamAnt(a, dt) {
    // a genuinely free-walking searcher: senses walls, scent, and the load rim nearby
    a.roamT += dt;
    const w = { x: a.x, y: a.y };
    const g = scentDir(a.x, a.y);
    // nearest rim point (local: only if within sense radius)
    let near = null, nearD = ANT.senseRadius + 0.35;
    const P = T_GEO.perimeter;
    const N = 96;
    for (let i = 0; i < N; i++) {
      const s = (i / N) * P;
      const gp = T_GEO.perimeterPoint(s);
      const wp = loadToWorld(this.load, gp.x + gp.nx * ANT.bodyOffset, gp.y + gp.ny * ANT.bodyOffset);
      const d = Math.hypot(wp.x - a.x, wp.y - a.y);
      if (d < nearD && this.isFreeS(s, a)) { nearD = d; near = { s, x: wp.x, y: wp.y, d }; }
    }
    const returning = a.roamT > a.roamDur || nearD < 0.32;
    const oldX = a.moveX, oldY = a.moveY;
    let best = -Infinity, bdx = oldX, bdy = oldY;
    const Ndir = 16;
    for (let k = 0; k < Ndir; k++) {
      const ang = (k / Ndir) * TAU;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const free = rayFreeDist(a.x, a.y, dx, dy, 0.55) / 0.55;
      const dscent = dx * g[0] + dy * g[1];
      let score = 0.55 * Math.pow(free, 1.8) + 0.2 * dscent + 0.45 * (dx * oldX + dy * oldY) + (this.rng() - 0.5) * 0.3;
      if (near) {
        const tx = (near.x - a.x) / (near.d || 1), ty = (near.y - a.y) / (near.d || 1);
        score += (returning ? 2.6 : 0.32) * (dx * tx + dy * ty);
      } else if (a.roamT > a.roamDur) {
        // can't sense the load: head up the scent gradient toward the nest
        score += 1.2 * dscent;
      }
      // don't wander too far from where it let go / was dropped (own path memory)
      const ox = a.x - a.roamOriginX, oy = a.y - a.roamOriginY;
      const od = Math.hypot(ox, oy);
      const leash = a.roamRadius || 1.15;
      if (od > leash) {
        const pull = 1.9 + 1.2 * Math.min(2.0, od - leash);
        score -= pull * (dx * ox + dy * oy) / od;
      }
      if (score > best) { best = score; bdx = dx; bdy = dy; }
    }
    const k = 1 - Math.exp(-dt / 0.07);
    a.moveX += (bdx - a.moveX) * k; a.moveY += (bdy - a.moveY) * k;
    const [ux, uy] = norm(a.moveX, a.moveY);
    a.moveX = ux; a.moveY = uy;
    a.desiredX = ux; a.desiredY = uy;
    a.x += ux * ANT.roamSpeed * dt; a.y += uy * ANT.roamSpeed * dt;
    a.x = Math.max(WORLD.arena.xmin + 0.12, Math.min(WORLD.arena.xmax - 0.12, a.x));
    a.y = Math.max(WORLD.arena.ymin + 0.12, Math.min(WORLD.arena.ymax - 0.12, a.y));
    this.resolveWalkerWalls(a);
    a.heading = Math.atan2(uy, ux);

    // attach when touching a free grip spot
    if (near && nearD < 0.2) {
      a.s = near.s;
      a.x = near.x; a.y = near.y;
      this.gripAnt(a);
      return;
    }
    if (near && returning && nearD < 0.55) {
      // snap to the rim and grip
      a.s = near.s;
      this.gripAnt(a);
    }
  }

  // free-walking ants bounce off walls like a small body; no tunnelling
  resolveWalkerWalls(a) {
    const r = 0.075;
    for (let it = 0; it < 2; it++) {
      for (const w of WALLS) {
        if (w.kind === "border") continue;
        const nx = Math.max(w.x0, Math.min(a.x, w.x1));
        const ny = Math.max(w.y0, Math.min(a.y, w.y1));
        const dx = a.x - nx, dy = a.y - ny;
        const d = Math.hypot(dx, dy);
        if (d >= r) continue;
        if (d < 1e-6) {
          const dl = a.x - w.x0, dr = w.x1 - a.x, db = a.y - w.y0, dt = w.y1 - a.y;
          const m = Math.min(dl, dr, db, dt);
          if (m === dl) a.x = w.x0 - r;
          else if (m === dr) a.x = w.x1 + r;
          else if (m === db) a.y = w.y0 - r;
          else a.y = w.y1 + r;
        } else {
          a.x = nx + (dx / d) * r;
          a.y = ny + (dy / d) * r;
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // Integration & collision
  // ------------------------------------------------------------------
  prewarm(seconds) {
    const steps = Math.round(seconds / this.dt);
    for (let i = 0; i < steps; i++) this.step(this.dt);
  }

  step(dt = this.dt) {
    this.sumFx = 0; this.sumFy = 0; this.sumTau = 0;
    for (const a of this.ants) {
      if (a.mode === "grip") this.updateGripAnt(a, dt);
      else if (a.mode === "walk") this.updateWalkAnt(a, dt);
      else this.updateRoamAnt(a, dt);
    }
    const L = this.load;
    const invM = 1 / PHYS.mass, invI = 1 / T_GEO.inertia;
    let ax = this.sumFx * invM, ay = this.sumFy * invM, alpha = this.sumTau * invI;
    // semi-implicit drag
    const sp = Math.hypot(L.vx, L.vy);
    const dl = 1 / (1 + ((PHYS.dragLin + PHYS.dragQuad * sp) * invM) * dt);
    L.vx = (L.vx + ax * dt) * dl;
    L.vy = (L.vy + ay * dt) * dl;
    const aw = Math.abs(L.omega);
    const da = 1 / (1 + ((PHYS.dragAng + PHYS.dragAngQuad * aw) * invI) * dt);
    L.omega = (L.omega + alpha * dt) * da;
    L.x += L.vx * dt; L.y += L.vy * dt; L.angle += L.omega * dt;

    this.resolveCollisions();

    // safety clamp (drag should make this unreachable)
    const vmax = 2.4;
    const sp2 = Math.hypot(L.vx, L.vy);
    if (sp2 > vmax) { L.vx *= vmax / sp2; L.vy *= vmax / sp2; }
    L.omega = Math.max(-3.2, Math.min(3.2, L.omega));

    this.time += dt;
    const spd = Math.hypot(L.vx, L.vy);
    if (!this.done && spd < 0.055) this.jamT += dt;
    else this.jamT = Math.max(0, this.jamT - 2.5 * dt);
    this.jammed = this.jamT > 0.9;
    this.updateProgress();
  }

  resolveCollisions() {
    const L = this.load;
    const invM = 1 / PHYS.mass, invI = 1 / T_GEO.inertia;
    for (let outer = 0; outer < 6; outer++) {
      const contacts = collectContacts(L);
      if (contacts.length === 0) break;
      let maxPen = 0;
      for (const c of contacts) if (c.depth > maxPen) maxPen = c.depth;
      if (maxPen > this.maxPenetration) this.maxPenetration = maxPen;
      // velocity impulses
      for (let it = 0; it < 3; it++) {
        for (const c of contacts) {
          for (const p of c.pts) {
            const rx = p.x - L.x, ry = p.y - L.y;
            const vpx = L.vx - L.omega * ry, vpy = L.vy + L.omega * rx;
            const vn = vpx * c.nx + vpy * c.ny;
            if (vn < 0) {
              const rn = rx * c.ny - ry * c.nx;
              const kn = invM + rn * rn * invI;
              const jn = -(1 + PHYS.restitution) * vn / kn;
              L.vx += jn * c.nx * invM; L.vy += jn * c.ny * invM;
              L.omega += rn * jn * invI;
            }
            // friction
            const tx = -c.ny, ty = c.nx;
            const vpx2 = L.vx - L.omega * ry, vpy2 = L.vy + L.omega * rx;
            const vt = vpx2 * tx + vpy2 * ty;
            const rt = rx * ty - ry * tx;
            const kt = invM + rt * rt * invI;
            const jtmax = PHYS.wallFriction * Math.max(0, -vn) * (1 / Math.sqrt(Math.max(1, c.pts.length)));
            let jt = -vt / kt;
            jt = Math.max(-jtmax, Math.min(jtmax, jt));
            L.vx += jt * tx * invM; L.vy += jt * ty * invM;
            L.omega += rt * jt * invI;
          }
        }
      }
      // positional separation: move out along the worst separating axis,
      // then re-detect (so multiple walls / corners settle without overshoot)
      let worst = null;
      for (const c of contacts) if (!worst || c.depth > worst.depth) worst = c;
      if (worst && worst.depth > 0.0001) {
        L.x += worst.nx * (worst.depth + 0.0002);
        L.y += worst.ny * (worst.depth + 0.0002);
      }
    }
    // final cleanup: leave zero residual overlap
    for (let k = 0; k < 12; k++) {
      const cs = collectContacts(L);
      if (cs.length === 0) break;
      let worst = null;
      for (const c of cs) if (!worst || c.depth > worst.depth) worst = c;
      if (!worst || worst.depth <= 0.00005) break;
      L.x += worst.nx * (worst.depth + 0.0002);
      L.y += worst.ny * (worst.depth + 0.0002);
    }
  }

  updateProgress() {
    const corners = loadCorners(this.load);
    let minX = Infinity, maxY = -Infinity;
    for (const p of corners) { if (p.x < minX) minX = p.x; if (p.y > maxY) maxY = p.y; }
    const A = WORLD.wallA, B = WORLD.wallB;
    if (this.through < 1 && minX > A.x + A.thick / 2) {
      this.through = 1;
      this.firstThrough1 = this.time;
      this.stats.events.push({ t: this.time, type: "slit1" });
    }
    if (this.through === 1 && maxY < B.y - B.thick / 2) {
      this.through = 2;
      this.done = true;
      this.doneTime = this.time;
      this.stats.events.push({ t: this.time, type: "slit2" });
    }
  }
}

export function getLoadContacts(load, slop = 0) {
  return collectContacts(load, slop);
}

export { TAU, norm };
