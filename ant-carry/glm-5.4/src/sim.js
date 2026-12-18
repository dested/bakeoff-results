// sim.js — the colony, the T-shaped load and the room. No DOM, no drawing, no planner.
// Deterministic for a given seed: same seed + same number of substeps = same state.
'use strict';

const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

// ---------------------------------------------------------------- tunables (cm, seconds)
export const CFG = {
  roomW: 48, roomH: 27,
  antLen: 0.45, antR: 0.14,
  bar: 4.0, thick: 0.6, stem: 1.2,          // T load: crossbar length, thickness, how far the stem sticks out
  wallX: [16, 32], wallT: 1.0, slitW: [3.0, 2.8], slitY: 13.5,
  nest: { x: 52, y: 13.5 }, scentLambda: 22, nestW: 5.4, nestD: 4.6,
  mass: 0.3, drag: 10, dragA: 12, force: 1.0,
  physHz: 240, thinkEvery: 4,                 // ants think at 60 Hz
  slotSpacing: 0.36, bodyOff: 0.22,
  walkSpeed: 3.0, senseR: 2.6, gripR: 0.2,
  cone: 72 * DEG, coneC: 84 * DEG, cosInfeas: Math.cos(104 * DEG),
  vOK: 0.25,                                   // cm/s of motion along my pull that counts as progress
  patMin: 2.0, patMax: 5.5, pLetgo: 0.4, pLetgoHold: 0.7, holdHurry: 2.5, pScent: 0.5,
  scentSigma: 14 * DEG,
  preRun: 3.0,
  wallFriction: 0.08,
};

export const M_WALK = 0, M_SCENT = 1, M_CONFORM = 2, M_RANDOM = 3, M_HOLD = 4;

// ---------------------------------------------------------------- random
function makeRng(seed) {
  let t = (seed >>> 0) || 1;
  const mul = () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  let a = mul() * 4294967296 | 0, b = mul() * 4294967296 | 0, c = mul() * 4294967296 | 0, d = mul() * 4294967296 | 0;
  for (let i = 0; i < 12; i++) mul();
  return function () {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const x = (a + b | 0) + d | 0;
    d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = (c << 21) | (c >>> 11); c = c + x | 0;
    return (x >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- geometry helpers
function ext(b, ax, ay) { return b.hx * Math.abs(ax * b.c + ay * b.s) + b.hy * Math.abs(-ax * b.s + ay * b.c); }
function verts(b) {
  const ax = b.c * b.hx, ay = b.s * b.hx, bx = -b.s * b.hy, by = b.c * b.hy;
  return [[b.cx + ax + bx, b.cy + ay + by], [b.cx - ax + bx, b.cy - ay + by], [b.cx - ax - bx, b.cy - ay - by], [b.cx + ax - bx, b.cy + ay - by]];
}
// normals of the 4 faces (matching the vertex order above): +y, -x, -y, +x in local terms
function faceNormal(b, i) {
  const nx = [0, -1, 0, 1][i], ny = [1, 0, -1, 0][i];
  return [nx * b.c - ny * b.s, nx * b.s + ny * b.c];
}
function clipSeg(v0, v1, nx, ny, off) {
  const d0 = nx * v0[0] + ny * v0[1] - off, d1 = nx * v1[0] + ny * v1[1] - off;
  if (d0 > 0 && d1 > 0) return null;
  if (d0 <= 0 && d1 <= 0) return [v0, v1];
  const t = d0 > 0 ? d0 / (d0 - d1) : d1 / (d1 - d0);
  const p = [v0[0] + (v1[0] - v0[0]) * t, v0[1] + (v1[1] - v0[1]) * t];
  return d0 > 0 ? [p, v1] : [v0, p];
}
// OBB a (load part) against OBB b (wall). Contacts: point, normal pointing from the wall into the load, depth.
function collide(a, b, out) {
  const dx = a.cx - b.cx, dy = a.cy - b.cy;
  const A = [[a.c, a.s], [-a.s, a.c]], B = [[b.c, b.s], [-b.s, b.c]];
  let best = Infinity, bnx = 0, bny = 0, refIsA = false, refIdx = 0;
  for (let i = 0; i < 2; i++) {
    const ux = A[i][0], uy = A[i][1];
    const dist = dx * ux + dy * uy, ov = ext(a, ux, uy) + ext(b, ux, uy) - Math.abs(dist);
    if (ov <= 0) return;
    if (ov < best) { best = ov; const sg = dist < 0 ? -1 : 1; bnx = sg * ux; bny = sg * uy; refIsA = true; refIdx = i; }
  }
  for (let i = 0; i < 2; i++) {
    const ux = B[i][0], uy = B[i][1];
    const dist = dx * ux + dy * uy, ov = ext(a, ux, uy) + ext(b, ux, uy) - Math.abs(dist);
    if (ov <= 0) return;
    if (ov < best) { best = ov; const sg = dist < 0 ? -1 : 1; bnx = sg * ux; bny = sg * uy; refIsA = false; refIdx = i; }
  }
  // m: reference face normal, pointing from reference shape to incident shape
  const ref = refIsA ? a : b, inc = refIsA ? b : a;
  let mx, my;
  if (refIsA) { mx = -bnx; my = -bny; } else { mx = bnx; my = bny; }
  let fi = refIdx === 0 ? 3 : 0;
  const rv0 = faceNormal(ref, fi);
  if (rv0[0] * mx + rv0[1] * my < 0) fi = (fi + 2) % 4;
  refIdx = fi;
  const rv = verts(ref);
  const r0 = rv[refIdx], r1 = rv[(refIdx + 1) % 4];
  let tx = r1[0] - r0[0], ty = r1[1] - r0[1];
  const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
  const iv = verts(inc);
  let ii = 0, bestDot = Infinity;
  for (let i = 0; i < 4; i++) { const n = faceNormal(inc, i); const d = n[0] * mx + n[1] * my; if (d < bestDot) { bestDot = d; ii = i; } }
  let seg = [iv[ii], iv[(ii + 1) % 4]];
  seg = clipSeg(seg[0], seg[1], -tx, -ty, -tx * r0[0] - ty * r0[1]); if (!seg) return;
  seg = clipSeg(seg[0], seg[1], tx, ty, tx * r1[0] + ty * r1[1]); if (!seg) return;
  const off = mx * r0[0] + my * r0[1];
  for (let i = 0; i < 2; i++) {
    const p = seg[i], sep = mx * p[0] + my * p[1] - off;
    if (sep <= 0) out.push({ px: p[0], py: p[1], nx: bnx, ny: bny, depth: -sep, jn: 0, jt: 0, r: 0 });
  }
}

// ---------------------------------------------------------------- the colony
export class Colony {
  constructor(opts = {}) {
    const c = this.cfg = Object.assign({}, CFG, opts.cfg || {});
    this.seed = (opts.seed >>> 0) || 1;
    this.rng = makeRng(this.seed);
    const g = this.gauss.bind(this);
    this.gaussSpare = null;
    this.time = 0; this.acc = 0; this.sub = 0;
    this.through = 0; this.done = false; this.arrived = false; this.tThrough = [0, 0];
    this.maxPen = 0; this.jamTime = 0; this.hits = []; this.events = [];
    this.trail = []; this.trailAcc = 0;
    // walls as boxes
    this.walls = [];
    const { roomW: W, roomH: H, wallX, wallT: T, slitW, slitY } = c;
    const box = (x, y, w, h) => this.walls.push({ cx: x + w / 2, cy: y + h / 2, hx: w / 2, hy: h / 2, c: 1, s: 0 });
    box(-12, -12, 12, H + 24); box(0, -12, W, 12); box(0, H, W, 12);
    // the nest: a hole in the right boundary with a pocket behind it
    const nh = c.nestW / 2, nd = c.nestD;
    box(W, -12, nd, 12 + slitY - nh); box(W, slitY + nh, nd, H - slitY - nh + 12); box(W + nd, -12, 12, H + 24);
    this.nest = { x: W, y: slitY, hw: nh, depth: nd };
    for (let k = 0; k < 2; k++) {
      const x0 = wallX[k] - T / 2, hw = slitW[k] / 2;
      box(x0, 0, T, slitY - hw); box(x0, slitY + hw, T, H - slitY - hw);
    }
    // the load: two rectangles in the load frame. local x runs along the stem, local y along the crossbar.
    const { bar, thick, stem } = c;
    this.parts = [
      { cx: 0, cy: 0, hx: thick / 2, hy: bar / 2, c: 1, s: 0 },
      { cx: thick / 2 + stem / 2, cy: 0, hx: stem / 2, hy: thick / 2, c: 1, s: 0 },
    ];
    const m1 = bar * thick, m2 = stem * thick, rho = c.mass / (m1 + m2);
    const mm1 = m1 * rho, mm2 = m2 * rho, d = thick / 2 + stem / 2;
    this.inertia = mm1 * (bar * bar + thick * thick) / 12 + mm2 * (stem * stem + thick * thick) / 12 + mm2 * d * d;
    // grip slots along the real perimeter of the T
    this.slots = [];
    const sp = c.slotSpacing;
    const addFace = (cx, cy, len, nx, ny, tx, ty, skip) => {
      const n = Math.max(1, Math.floor(len / sp + 1e-6));
      for (let i = 0; i < n; i++) {
        const u = -len / 2 + (i + 0.5) * (len / n);
        if (skip && skip(u)) continue;
        this.slots.push({ x: cx + tx * u, y: cy + ty * u, nx, ny, owner: -1, px: 0, py: 0, wnx: 0, wny: 0 });
      }
    };
    // crossbar: long faces (+x face skips where the stem attaches), ends
    addFace(thick / 2, 0, bar, 1, 0, 0, 1, u => Math.abs(u) < thick / 2 + 0.12);
    addFace(-thick / 2, 0, bar, -1, 0, 0, 1);
    addFace(0, bar / 2, thick, 0, 1, 1, 0);
    addFace(0, -bar / 2, thick, 0, -1, 1, 0);
    // stem: two sides and the tip
    addFace(d, 0, stem, 0, 1, 1, 0);
    addFace(d, 0, stem, 0, -1, 1, 0);
    addFace(thick / 2 + stem, 0, thick, 1, 0, 0, 1);
    this.slotW = this.slots.map(() => ({ px: 0, py: 0, nx: 0, ny: 0 }));
    // load state
    this.x = 6; this.y = slitY; this.a = 0; this.vx = 0; this.vy = 0; this.w = 0;
    this.ants = [];
    const n = opts.ants ?? c.defaultAnts ?? 160;
    for (let i = 0; i < n; i++) this.ants.push(this.spawnAnt());
    this.contacts = []; this.contacts2 = [];
    this.updateSlotWorld();
    this.step(c.preRun);
    this.trail.length = 0; this.events.length = 0;
  }

  gauss() {
    if (this.gaussSpare !== null) { const v = this.gaussSpare; this.gaussSpare = null; return v; }
    let u = 0, v = 0; while (u === 0) u = this.rng(); v = this.rng();
    const r = Math.sqrt(-2 * Math.log(u)), t = TAU * v;
    this.gaussSpare = r * Math.sin(t); return r * Math.cos(t);
  }
  rand(a, b) { return a + (b - a) * this.rng(); }

  spawnAnt(near = true) {
    const a = { x: 0, y: 0, h: 0, state: M_WALK, slot: -1, mode: M_WALK, dx: 1, dy: 0, rx: 1, ry: 0, f: 0, frust: 0, pat: 0, patMin: 0, patMax: 0,
      sx: 1, sy: 0, st: 0, walkT: 0, side: 1, phase: this.rng() * TAU, px: 0, py: 0, bx: 0, by: 0, ang: 0, spd: 0, held: 0 };
    a.patMin = this.cfg.patMin * this.rand(0.7, 1.3); a.patMax = this.cfg.patMax * this.rand(0.7, 1.3);
    a.side = this.rng() < 0.5 ? -1 : 1;
    let tries = 0;
    do {
      const ang = this.rng() * TAU, r = this.rand(0.9, 3.6);
      a.x = this.x + Math.cos(ang) * r; a.y = this.y + Math.sin(ang) * r; tries++;
    } while (tries < 20 && (this.insideWall(a.x, a.y, this.cfg.antR) || this.insideLoad(a.x, a.y, this.cfg.antR)));
    a.h = this.rng() * TAU;
    a.mx = a.x; a.my = a.y; a.hasAnchor = false;
    return a;
  }

  // ---- sensing (local only)
  scent(x, y) { return Math.exp(-Math.hypot(x - this.cfg.nest.x, y - this.cfg.nest.y) / this.cfg.scentLambda); }
  estimateScent(a) {
    // the ant smells at its own feet and a little ahead on two axes, and gets a noisy bearing
    const e = 0.3, s0 = this.scent(a.px, a.py);
    let gx = this.scent(a.px + e, a.py) - s0, gy = this.scent(a.px, a.py + e) - s0;
    const L = Math.hypot(gx, gy) || 1; gx /= L; gy /= L;
    const n = this.gauss() * this.cfg.scentSigma, cn = Math.cos(n), sn = Math.sin(n);
    a.sx = gx * cn - gy * sn; a.sy = gx * sn + gy * cn;
  }

  insideWall(x, y, r) {
    for (const w of this.walls) { if (Math.abs(x - w.cx) < w.hx + r && Math.abs(y - w.cy) < w.hy + r) return w; }
    return null;
  }
  insideLoad(x, y, r) {
    const c = Math.cos(this.a), s = Math.sin(this.a);
    for (const p of this.parts) {
      const dx = x - this.x, dy = y - this.y;
      const lx = dx * c + dy * s - p.cx, ly = -dx * s + dy * c - p.cy;
      if (Math.abs(lx) < p.hx + r && Math.abs(ly) < p.hy + r) return { p, lx, ly, c, s };
    }
    return null;
  }
  updateSlotWorld() {
    const c = Math.cos(this.a), s = Math.sin(this.a);
    for (let i = 0; i < this.slots.length; i++) {
      const sl = this.slots[i], w = this.slotW[i];
      w.px = this.x + c * sl.x - s * sl.y; w.py = this.y + s * sl.x + c * sl.y;
      w.nx = c * sl.nx - s * sl.ny; w.ny = s * sl.nx + c * sl.ny;
    }
  }

  // ---- ant actions
  grip(a, i) {
    a.state = 1; a.slot = i; this.slots[i].owner = this.ants.indexOf(a); a.mode = M_SCENT; a.f = 1; a.frust = 0; a.held = 0;
    a.pat = this.rand(a.patMin, a.patMax); a.st = 0; a.dx = 1; a.dy = 0;
  }
  release(a) {
    if (a.slot >= 0 && this.slots[a.slot].owner >= 0) this.slots[a.slot].owner = -1;
    a.slot = -1; a.state = M_WALK; a.mode = M_WALK; a.f = 0;
    a.walkT = this.rand(0.35, 1.1);
    a.x = a.bx; a.y = a.by; a.h = Math.atan2(a.ny, a.nx) + this.rand(-1.0, 1.0);
  }
  expel(a, bx, by) {
    // squeezed between the load and a wall: let go and step aside
    const w = this.insideWall(bx, by, this.cfg.antR * 0.5);
    this.release(a);
    if (w) {
      const ox = w.hx + this.cfg.antR - Math.abs(bx - w.cx), oy = w.hy + this.cfg.antR - Math.abs(by - w.cy);
      if (ox < oy) a.x = w.cx + Math.sign(bx - w.cx || 1) * (w.hx + this.cfg.antR); else a.y = w.cy + Math.sign(by - w.cy || 1) * (w.hy + this.cfg.antR);
      a.h = Math.atan2(a.y - by, a.x - bx);
    }
    a.walkT = Math.max(a.walkT, 0.6);
  }
  redecide(a, nx, ny) {
    a.frust = 0; a.pat = this.rand(a.patMin, a.patMax);
    if (this.rng() < (a.f > 0 ? this.cfg.pLetgo : this.cfg.pLetgoHold)) { this.release(a); return false; }
    if (this.rng() < this.cfg.pScent) { a.mode = M_SCENT; this.estimateScent(a); a.st = this.rand(0.6, 1.4); }
    else { a.mode = M_RANDOM; const t = this.rand(-this.cfg.cone, this.cfg.cone), cn = Math.cos(t), sn = Math.sin(t); a.rx = cn * nx - sn * ny; a.ry = sn * nx + cn * ny; }
    return true;
  }
  // pull as close to (dx,dy) as my grip allows
  project(dx, dy, nx, ny, cone, a) {
    const dot = Math.max(-1, Math.min(1, dx * nx + dy * ny));
    let ang = Math.acos(dot);
    if (ang < 1e-6) { a.dx = nx; a.dy = ny; return; }
    // signed angle from n to d
    const sgn = (nx * dy - ny * dx) < 0 ? -1 : 1;
    if (ang > cone) ang = cone;
    const t = sgn * ang, c = Math.cos(t), s = Math.sin(t);
    a.dx = c * nx - s * ny; a.dy = s * nx + c * ny;
  }

  thinkGrip(a, dt) {
    const w = this.slotW[a.slot];
    const rx = w.px - this.x, ry = w.py - this.y;
    const nx = w.nx, ny = w.ny, px = w.px, py = w.py;
    a.px = px; a.py = py; a.nx = nx; a.ny = ny;
    const vx = this.vx - this.w * ry, vy = this.vy + this.w * rx;   // motion of the load where I hold it
    const sp = Math.hypot(vx, vy);
    const c = this.cfg;
    if (a.f > 0) { const pr = a.dx * vx + a.dy * vy; if (pr > c.vOK) a.frust = Math.max(0, a.frust - dt); else a.frust += dt; }
    else { a.frust += dt * c.holdHurry; a.held += dt; }
    switch (a.mode) {
      case M_SCENT: {
        a.st -= dt;
        if (a.st <= 0) { this.estimateScent(a); a.st = this.rand(0.7, 1.6); }
        if (a.sx * nx + a.sy * ny < c.cosInfeas) { a.f = 0; a.mode = M_HOLD; a.held = 0; }
        else { this.project(a.sx, a.sy, nx, ny, c.cone, a); a.f = 1; }
        break;
      }
      case M_RANDOM: {
        if (sp > c.vOK) { const ux = vx / sp, uy = vy / sp; if (ux * nx + uy * ny > c.cosInfeas) { a.mode = M_CONFORM; } }
        if (a.mode === M_RANDOM) { this.project(a.rx, a.ry, nx, ny, c.cone, a); a.f = 1; }
        break;
      }
      case M_CONFORM: {
        if (sp > c.vOK) { const ux = vx / sp, uy = vy / sp; if (ux * nx + uy * ny > c.cosInfeas) { this.project(ux, uy, nx, ny, c.coneC, a); a.f = 1; break; } }
        a.f = 0; a.mode = M_HOLD; a.held = 0;
        break;
      }
      default: a.f = 0;
    }
    if (a.frust >= a.pat) { if (!this.redecide(a, nx, ny)) return; }
    if (a.slot >= 0) {
      const bx = px + nx * c.bodyOff, by = py + ny * c.bodyOff;
      a.bx = bx; a.by = by;
      if (this.insideWall(bx, by, c.antR * 0.6)) this.expel(a, bx, by);
    }
  }

  thinkWalk(a, dt, grid) {
    const c = this.cfg;
    a.walkT -= dt;
    let best = -1, bd = c.senseR * c.senseR;
    const sw = this.slotW;
    for (let i = 0; i < sw.length; i++) {
      const dx = sw[i].px + sw[i].nx * 0.15 - a.x, dy = sw[i].py + sw[i].ny * 0.15 - a.y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    let sx = Math.cos(a.h), sy = Math.sin(a.h), spd = c.walkSpeed * 0.6, turn = 2.0;
    if (best >= 0) {
      const w = sw[best];
      if (this.slots[best].owner < 0 && a.walkT <= 0 && !this.arrived) {
        const tx = w.px + w.nx * 0.14, ty = w.py + w.ny * 0.14, dx = tx - a.x, dy = ty - a.y, dist = Math.hypot(dx, dy);
        if (dist < c.gripR) { this.grip(a, best); return; }
        sx = dx; sy = dy; spd = c.walkSpeed * 0.85; turn = 9;
      } else {
        const tx = w.px + w.nx * 0.6, ty = w.py + w.ny * 0.6, dx = tx - a.x, dy = ty - a.y, dist = Math.hypot(dx, dy);
        if (dist < 0.55) { sx = -w.ny * a.side; sy = w.nx * a.side; } else { sx = dx; sy = dy; }
        spd = c.walkSpeed * 0.75; turn = 6;
      }
      a.mx = w.px; a.my = w.py; a.hasAnchor = true;   // remember where I last touched the load
    } else {
      // lost it: go back to where I last had it (my own bookkeeping of my steps since), searching about there
      const dx = a.mx - a.x, dy = a.my - a.y, dist = Math.hypot(dx, dy);
      if (a.hasAnchor && dist > 0.7) { sx = dx; sy = dy; spd = c.walkSpeed * 0.8; turn = 4; }
      a.h += this.gauss() * (a.hasAnchor && dist > 0.7 ? 0.6 : 1.3) * Math.sqrt(dt);
    }
    const L = Math.hypot(sx, sy);
    if (L > 1e-9) {
      const want = Math.atan2(sy, sx); let d = want - a.h; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      const m = Math.max(-turn * dt, Math.min(turn * dt, d)); a.h += m;
    }
    a.h += this.gauss() * 0.5 * dt;
    // keep a little distance from neighbours
    let px = 0, py = 0;
    for (const o of grid.near(a.x, a.y)) {
      if (o === a) continue;
      const dx = a.x - o.x, dy = a.y - o.y, d2 = dx * dx + dy * dy, R = c.antLen * 0.62;
      if (d2 < R * R && d2 > 1e-9) { const d = Math.sqrt(d2), k = (R - d) / R; px += dx / d * k; py += dy / d * k; }
    }
    const mvx = (Math.cos(a.h) * spd) * dt + px * 1.6, mvy = (Math.sin(a.h) * spd) * dt + py * 1.6;
    a.x += mvx; a.y += mvy;
    a.mx -= mvx; a.my -= mvy;
    a.spd = spd;
    // walls
    const ox0 = a.x, oy0 = a.y;
    for (let k = 0; k < this.walls.length; k++) {
      const wl = this.walls[k], ox = wl.hx + c.antR - Math.abs(a.x - wl.cx), oy = wl.hy + c.antR - Math.abs(a.y - wl.cy);
      if (ox > 0 && oy > 0) {
        if (ox < oy) a.x = wl.cx + Math.sign(a.x - wl.cx || 1) * (wl.hx + c.antR); else a.y = wl.cy + Math.sign(a.y - wl.cy || 1) * (wl.hy + c.antR);
      }
    }
    a.mx -= (a.x - ox0) - mvx; a.my -= (a.y - oy0) - mvy;
    // never under the load
    for (let k = 0; k < 2; k++) {
      const h = this.insideLoad(a.x, a.y, c.antR * 0.8);
      if (!h) break;
      const { p, lx, ly, c: cs, s: sn } = h, ox = p.hx + c.antR * 0.8 - Math.abs(lx), oy = p.hy + c.antR * 0.8 - Math.abs(ly);
      let nx, ny;
      if (ox < oy) { nx = Math.sign(lx || 1); ny = 0; } else { nx = 0; ny = Math.sign(ly || 1); }
      const wx = cs * nx - sn * ny, wy = sn * nx + cs * ny;
      const qx = a.x, qy = a.y;
      a.x += wx * (ox + 0.01); a.y += wy * (oy + 0.01);
      a.mx -= a.x - qx; a.my -= a.y - qy;
    }
    a.px = a.x; a.py = a.y; a.ang = a.h;
  }

  think(dt) {
    const c = this.cfg;
    // grid for neighbour spacing
    const cell = 0.6, map = new Map();
    for (let i = 0; i < this.ants.length; i++) {
      const a = this.ants[i]; if (a.state !== M_WALK) continue;
      const key = (Math.floor(a.x / cell) + 64) * 4096 + (Math.floor(a.y / cell) + 64);
      let arr = map.get(key); if (!arr) { arr = []; map.set(key, arr); } arr.push(a);
    }
    const grid = { near(x, y) { const r = []; const cx = Math.floor(x / cell), cy = Math.floor(y / cell); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const arr = map.get((cx + i + 64) * 4096 + (cy + j + 64)); if (arr) r.push(...arr); } return r; } };
    for (let i = 0; i < this.ants.length; i++) {
      const a = this.ants[i];
      a.phase += dt * (6 + a.spd * 4);
      if (a.state === M_WALK) this.thinkWalk(a, dt, grid); else this.thinkGrip(a, dt);
    }
  }

  // ---- physics
  forces() {
    let fx = 0, fy = 0, tq = 0;
    if (this.arrived) return { fx, fy, tq };
    for (const a of this.ants) {
      if (a.slot < 0 || a.f <= 0) continue;
      const rx = a.px - this.x, ry = a.py - this.y, F = a.f * this.cfg.force;
      fx += a.dx * F; fy += a.dy * F; tq += rx * a.dy * F - ry * a.dx * F;
    }
    return { fx, fy, tq };
  }
  worldParts() {
    const c = Math.cos(this.a), s = Math.sin(this.a);
    return this.parts.map(p => ({ cx: this.x + c * p.cx - s * p.cy, cy: this.y + s * p.cx + c * p.cy, hx: p.hx, hy: p.hy, c, s }));
  }
  findContacts(out) {
    out.length = 0;
    const wp = this.worldParts();
    for (const p of wp) for (const w of this.walls) collide(p, w, out);
    return wp;
  }
  solveVelocity(cons) {
    const im = 1 / this.cfg.mass, iI = 1 / this.inertia, mu = this.cfg.wallFriction;
    for (const ct of cons) { ct.r = [ct.px - this.x, ct.py - this.y]; ct.jn = 0; ct.jt = 0; }
    for (let it = 0; it < 8; it++) {
      for (const ct of cons) {
        const rx = ct.r[0], ry = ct.r[1], nx = ct.nx, ny = ct.ny;
        const rn = rx * ny - ry * nx;
        const k = im + rn * rn * iI;
        const vpx = this.vx - this.w * ry, vpy = this.vy + this.w * rx;
        const vn = vpx * nx + vpy * ny;
        let jn = Math.max(0, ct.jn - vn / k); const dj = jn - ct.jn; ct.jn = jn;
        this.vx += dj * nx * im; this.vy += dj * ny * im; this.w += (rx * dj * ny - ry * dj * nx) * iI;
        // friction along the wall
        const tx = -ny, ty = nx, rt = rx * ty - ry * tx, kt = im + rt * rt * iI;
        const vt = (this.vx - this.w * ry) * tx + (this.vy + this.w * rx) * ty;
        const maxF = mu * ct.jn;
        let jt = Math.max(-maxF, Math.min(maxF, ct.jt - vt / kt)); const djt = jt - ct.jt; ct.jt = jt;
        this.vx += djt * tx * im; this.vy += djt * ty * im; this.w += (rx * djt * ty - ry * djt * tx) * iI;
      }
    }
  }
  solvePosition(cons) {
    const im = 1 / this.cfg.mass, iI = 1 / this.inertia, slop = 0.01;
    let pvx = 0, pvy = 0, pw = 0;
    for (const ct of cons) { ct.r = [ct.px - this.x, ct.py - this.y]; }
    for (let it = 0; it < 12; it++) {
      let any = false;
      for (const ct of cons) {
        const rx = ct.r[0], ry = ct.r[1], nx = ct.nx, ny = ct.ny;
        const rn = rx * ny - ry * nx, k = im + rn * rn * iI;
        const vpn = (pvx - pw * ry) * nx + (pvy + pw * rx) * ny;
        const jp = (ct.depth - slop - vpn) / k;
        if (jp <= 0) continue;
        any = true;
        pvx += jp * nx * im; pvy += jp * ny * im; pw += (rx * jp * ny - ry * jp * nx) * iI;
      }
      if (!any) break;
    }
    this.x += pvx; this.y += pvy; this.a += pw;
  }

  substep() {
    const c = this.cfg, h = 1 / c.physHz;
    this.sub++;
    if (this.sub % c.thinkEvery === 1 || this.sub === 1) { this.updateSlotWorld(); this.think(c.thinkEvery * h); }
    const { fx, fy, tq } = this.forces();
    this.vx += (fx - c.drag * this.vx) / c.mass * h;
    this.vy += (fy - c.drag * this.vy) / c.mass * h;
    this.w += (tq - c.dragA * this.w) / this.inertia * h;
    // velocity-level contacts
    this.findContacts(this.contacts);
    const pre = this.contacts.map(ct => (this.vx - this.w * (ct.py - this.y)) * ct.nx + (this.vy + this.w * (ct.px - this.x)) * ct.ny);
    this.solveVelocity(this.contacts);
    for (let i = 0; i < pre.length; i++) if (pre[i] < -0.6) this.hits.push({ x: this.contacts[i].px, y: this.contacts[i].py, v: -pre[i], t: this.time });
    this.x += this.vx * h; this.y += this.vy * h; this.a += this.w * h;
    this.findContacts(this.contacts2);
    this.solvePosition(this.contacts2);
    // measure any remaining overlap
    this.findContacts(this.contacts);
    for (const ct of this.contacts) if (ct.depth > this.maxPen) this.maxPen = ct.depth;
    this.time += h;
    const sp = Math.hypot(this.vx, this.vy);
    if (sp < 0.08 && this.contacts.length) this.jamTime += h;
    if (!this.arrived && this.x > c.roomW + 2.3) { this.arrived = true; this.tArrived = this.time; for (const a of this.ants) if (a.slot >= 0) this.release(a); this.events.push({ type: 'arrived', t: this.time }); }
    this.trailAcc += h;
    if (this.trailAcc > 0.08) { this.trailAcc = 0; this.trail.push(this.x, this.y); if (this.trail.length > 2 * 900) this.trail.splice(0, 2); }
    // slits cleared: every corner of the load is past the wall
    for (let k = this.through; k < 2; k++) {
      const lim = c.wallX[k] + c.wallT / 2 + 0.02; let ok = true;
      for (const p of this.worldParts()) { const c2 = Math.cos(this.a), s2 = Math.sin(this.a); const ax = c2 * p.hx, ay = s2 * p.hx, bx = -s2 * p.hy, by = c2 * p.hy;
        for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) if (p.cx + sx * ax + sy * bx < lim) { ok = false; } }
      if (ok) { this.through = k + 1; this.tThrough[k] = this.time; this.events.push({ type: 'through', k, t: this.time }); if (this.through === 2) this.done = true; }
      else break;
    }
  }
  step(dt) {
    const h = 1 / this.cfg.physHz;
    this.acc += dt;
    let n = 0;
    while (this.acc >= h && n < 200000) { this.substep(); this.acc -= h; n++; }
    return n;
  }

  // ---- user actions
  addAnts(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = this.spawnAnt(false);
      a.mx = this.x; a.my = this.y; a.hasAnchor = true;
      a.x = x + this.gauss() * 0.25; a.y = y + this.gauss() * 0.25; a.h = this.rng() * TAU; a.walkT = this.rand(0, 0.5);
      if (this.insideWall(a.x, a.y, this.cfg.antR)) { a.y = y; a.x = x; }
      if (this.insideLoad(a.x, a.y, this.cfg.antR)) { a.x = x - 1.2; }
      this.ants.push(a);
    }
  }
  removeAnts(x, y, r) {
    let n = 0;
    for (let i = this.ants.length - 1; i >= 0; i--) {
      const a = this.ants[i], bx = a.state === M_WALK ? a.x : a.bx, by = a.state === M_WALK ? a.y : a.by;
      if ((bx - x) ** 2 + (by - y) ** 2 < r * r) { if (a.slot >= 0) this.slots[a.slot].owner = -1; this.ants.splice(i, 1); n++; }
    }
    return n;
  }
  setAntCount(n) {
    n = Math.max(0, Math.round(n));
    while (this.ants.length < n) { const a = this.spawnAnt(false); const ang = this.rng() * TAU, r = this.rand(1.0, 3.0); a.x = this.x + Math.cos(ang) * r; a.y = this.y + Math.sin(ang) * r; a.walkT = this.rand(0, 0.4); this.ants.push(a); }
    while (this.ants.length > n) {
      let idx = -1, bd = -1;
      for (let i = 0; i < this.ants.length; i++) { const a = this.ants[i]; if (a.slot >= 0) continue; const d = (a.x - this.x) ** 2 + (a.y - this.y) ** 2; if (d > bd) { bd = d; idx = i; } }
      if (idx < 0) idx = this.ants.length - 1;
      if (this.ants[idx].slot >= 0) this.slots[this.ants[idx].slot].owner = -1;
      this.ants.splice(idx, 1);
    }
  }
  counts() {
    const c = { walk: 0, scent: 0, conform: 0, random: 0, hold: 0, pulling: 0 };
    for (const a of this.ants) { if (a.state === M_WALK) c.walk++; else { c[['', 'scent', 'conform', 'random', 'hold'][a.mode]]++; if (a.f > 0) c.pulling++; } }
    return c;
  }
  snapshot() {
    return { seed: this.seed, time: this.time, through: this.through, done: this.done, arrived: this.arrived, ants: this.ants.length, x: this.x, y: this.y, a: this.a,
      speed: Math.hypot(this.vx, this.vy), tThrough: this.tThrough.slice(), maxPen: this.maxPen, counts: this.counts() };
  }
}
CFG.defaultAnts = 160;
