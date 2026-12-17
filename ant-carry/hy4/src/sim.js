import * as planck from 'planck';

// ---------------------------------------------------------------------------
// Deterministic RNG (mulberry32). Every random choice in the model goes through
// this so a seed fully determines a run.
// ---------------------------------------------------------------------------
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const V = (x, y) => ({ x, y });
const add = (a, b) => V(a.x + b.x, a.y + b.y);
const sub = (a, b) => V(a.x - b.x, a.y - b.y);
const mul = (a, s) => V(a.x * s, a.y * s);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const len = (a) => Math.hypot(a.x, a.y);
const norm = (a) => { const l = len(a); return l > 1e-9 ? V(a.x / l, a.y / l) : V(0, 0); };
const rot = (a, c, s) => V(a.x * c - a.y * s, a.x * s + a.y * c);
const rot90 = (a) => V(-a.y, a.x);
const clamp = (v, lo, hi) => v < lo ? lo : (v > hi ? hi : v);
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------------------
// Geometry of the room. Two vertical walls, each split by one narrow slit.
// The slits are at different heights so a rigid T cannot simply be pushed
// through: the crowd has to turn it, back up, and turn again.
// ---------------------------------------------------------------------------
export const GEO = {
  W: 172, H: 96,
  wallX: [70, 116],
  wallT: 2.4,            // wall thickness
  slitC: [31, 63],       // slit centre heights
  slitH: 6.0,            // slit half height (opening = 12 wide)
  // T shaped load, body-local frame. At angle 0 the crossbar is vertical
  // (perpendicular to travel) and does NOT fit through a slit (14 > 12).
  // Rotated 90 deg the crossbar lies along travel and only the short stem
  // (6.5 < 12) has to fit. So the crowd must turn it to get through.
  load: {
    Lc: 14.0, tc: 2.0,   // crossbar length / thickness
    Ls: 6.5, ts: 2.0,    // stem length / thickness
    density: 0.5,
  },
  nestX: 200,            // scent increases toward +x (the nest is to the right)
  antSpeed: 7.2,
  start: V(30, 48),
};

// Wall rectangles (axis aligned). `corner` marks the slit edge used by the
// local "which way is the opening" sense.
function buildWalls() {
  const rects = [];
  const { W, H, wallX, wallT, slitC, slitH } = GEO;
  const t = 6; // outer boundary thickness
  const boundary = [
    { x0: -t, y0: -t, x1: W + t, y1: 0 },
    { x0: -t, y0: H, x1: W + t, y1: H + t },
    { x0: -t, y0: 0, x1: 0, y1: H },
    { x0: W, y0: 0, x1: W + t, y1: H + t },
  ];
  for (const b of boundary) rects.push({ ...b, kind: 'boundary' });
  for (let k = 0; k < 2; k++) {
    const wx = wallX[k], sc = slitC[k], h = slitH, hw = wallT / 2;
    // lower segment (below slit): top edge is a slit corner, opening is +y
    rects.push({ x0: wx - hw, y0: 0, x1: wx + hw, y1: sc - h,
      kind: 'wall', wx, sc, corner: V(wx, sc - h), gapDir: V(0, 1), wallIndex: k });
    // upper segment (above slit): bottom edge is a slit corner, opening is -y
    rects.push({ x0: wx - hw, y0: sc + h, x1: wx + hw, y1: H,
      kind: 'wall', wx, sc, corner: V(wx, sc + h), gapDir: V(0, -1), wallIndex: k });
  }
  return rects;
}

function nearestOnRect(p, r) {
  const cx = clamp(p.x, r.x0, r.x1), cy = clamp(p.y, r.y0, r.y1);
  // if p inside rect, push to nearest edge
  if (cx === p.x && cy === p.y) {
    const dl = p.x - r.x0, dr = r.x1 - p.x, dt = p.y - r.y0, db = r.y1 - p.y;
    const m = Math.min(dl, dr, dt, db);
    if (m === dl) return V(r.x0, p.y);
    if (m === dr) return V(r.x1, p.y);
    if (m === dt) return V(p.x, r.y0);
    return V(p.x, r.y1);
  }
  return V(cx, cy);
}

// nearest point (body-local) on the T footprint, plus its outward normal
function nearestOnLoad(pl, L) {
  const boxes = [
    { hx: L.ts / 2, hy: L.Ls / 2, cx: -L.Ls / 2, cy: 0 }, // stem (local -x)
    { hx: L.tc / 2, hy: L.Lc / 2, cx: 0, cy: 0 },         // crossbar (local y)
  ];
  // T: crossbar vertical (along local y) centred at origin, stem horizontal
  // (along local -x) from the crossbar midpoint. Re-define cleanly below.
  void boxes;
  const bxs = [
    { hx: L.tc / 2, hy: L.Lc / 2, cx: 0, cy: 0 },          // crossbar: thin in x, long in y
    { hx: L.Ls / 2, hy: L.ts / 2, cx: -L.Ls / 2, cy: 0 },  // stem: long in -x, thin in y
  ];
  let best = null, bestD = Infinity;
  for (const b of bxs) {
    const q = V(clamp(pl.x, b.cx - b.hx, b.cx + b.hx), clamp(pl.y, b.cy - b.hy, b.cy + b.hy));
    let n;
    if (q.x === pl.x && q.y === pl.y) {
      const dl = pl.x - (b.cx - b.hx), dr = (b.cx + b.hx) - pl.x;
      const dt = pl.y - (b.cy - b.hy), db = (b.cy + b.hy) - pl.y;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) { q.x = b.cx - b.hx; n = V(-1, 0); }
      else if (m === dr) { q.x = b.cx + b.hx; n = V(1, 0); }
      else if (m === dt) { q.y = b.cy - b.hy; n = V(0, -1); }
      else { q.y = b.cy + b.hy; n = V(0, 1); }
    } else {
      n = norm(sub(pl, q));
    }
    const d = len(sub(pl, q));
    if (d < bestD) { bestD = d; best = { point: q, normal: n, dist: d }; }
  }
  return best;
}

// ---------------------------------------------------------------------------
// The World: one rigid body, static walls, a crowd of locally-sensing ants.
// ---------------------------------------------------------------------------
export class World {
  constructor(seed, opts = {}) {
    this.seed = seed >>> 0;
    this.rng = makeRng(this.seed);
    this.opts = opts;
    this.time = 0;
    this.done = false;
    this.through = 0;
    this.cleared = [false, false];
    this.maxTime = opts.maxTime || 900;
    this.walls = buildWalls();
    this.events = [];           // e.g. slit cleared, for sound / hud

    // Physics world (no gravity: top-down view).
    this.pw = new planck.World(V(0, 0));
    for (const r of this.walls) {
      const b = this.pw.createBody();
      b.createFixture(planck.Box((r.x1 - r.x0) / 2, (r.y1 - r.y0) / 2,
        V((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2), 0),
        { friction: 0.45, restitution: 0 });
      r.body = b;
    }

    const L = GEO.load;
    this.L = L;
    const body = this.pw.createDynamicBody({
      position: V(GEO.start.x, GEO.start.y),
      angle: 0,
      linearDamping: TUNE.linDamp,
      angularDamping: TUNE.angDamp,
    });
    // crossbar: thin in x, long in y, centred at origin
    body.createFixture(planck.Box(L.tc / 2, L.Lc / 2, V(0, 0), 0),
      { density: L.density, friction: 0.5, restitution: 0 });
    // stem: long in -x, thin in y, from the crossbar midpoint
    body.createFixture(planck.Box(L.Ls / 2, L.ts / 2, V(-L.Ls / 2, 0), 0),
      { density: L.density, friction: 0.5, restitution: 0 });
    body.setBullet(true); // continuous-ish collision for the thin slits
    this.body = body;
    this.mass = body.getMass();
    this.inertia = body.getInertia();

    this.ants = [];
    this.setAntCount(opts.antCount != null ? opts.antCount : 160);
  }

  // ---- ant population control (used by UI, safe mid-run) ----
  setAntCount(n) {
    n = clamp(Math.round(n), 0, 400);
    while (this.ants.length < n) this.ants.push(this.spawnAnt());
    if (this.ants.length > n) this.ants.length = n;
  }
  addAntAt(p) {
    this.ants.push(this.spawnAnt(p));
  }
  removeAntNear(p, radius = 4) {
    let bi = -1, bd = radius * radius;
    for (let i = 0; i < this.ants.length; i++) {
      const d = (this.ants[i].p.x - p.x) ** 2 + (this.ants[i].p.y - p.y) ** 2;
      if (d < bd) { bd = d; bi = i; }
    }
    if (bi >= 0) this.ants.splice(bi, 1);
  }

  spawnAnt(p) {
    const r = this.rng;
    if (!p) {
      // searching ants emerge near the load's general area (colony at work),
      // spread around it, never reading absolute load pose beyond a few lengths.
      const c = this.body.getPosition();
      const a = r() * Math.PI * 2, rad = 6 + r() * 20;
      p = V(clamp(c.x + Math.cos(a) * rad, 3, GEO.W - 3),
        clamp(c.y + Math.sin(a) * rad, 3, GEO.H - 3));
    }
    return {
      p: V(p.x, p.y),
      state: 'search',
      heading: r() * Math.PI * 2,
      grip: null, gnorm: null,
      frust: 0,
      sigma: 1,
      detachAge: 0,
      want: V(1, 0),
      pulling: false,
      noise: r() * 100,
    };
  }

  bodyFrame() {
    const a = this.body.getAngle();
    return { c: Math.cos(a), s: Math.sin(a) };
  }
  toWorld(local, c, s) {
    const ctr = this.body.getPosition();
    return V(ctr.x + local.x * c - local.y * s, ctr.y + local.x * s + local.y * c);
  }
  toLocal(world, c, s) {
    const ctr = this.body.getPosition();
    const dx = world.x - ctr.x, dy = world.y - ctr.y;
    return V(dx * c + dy * s, -dx * s + dy * c);
  }

  // local scent gradient sampled with a finite difference over a few body
  // lengths. Scent is linear in x and passes straight through walls.
  scentGradient() {
    // finite-difference sample of scent(x,y)=x over ~2 body lengths; the field
    // is linear, so the locally-sensed gradient is the same +x everywhere.
    return V(1, 0);
  }

  // local wall sensing within a few body lengths of the grip point
  senseWalls(p) {
    const Rs = TUNE.senseR;     // sense radius
    let repel = V(0, 0), gap = V(0, 0), gapW = 0;
    for (const r of this.walls) {
      if (r.kind !== 'wall') continue;
      const q = nearestOnRect(p, r);
      const dv = sub(p, q), dist = len(dv);
      if (dist < Rs) {
        const w = (1 - dist / Rs);
        // repulsion away from the wall surface
        if (dist > 1e-4) repel = add(repel, mul(norm(dv), w));
        // sense a slit corner nearby -> the opening is along the wall that way
        const cd = len(sub(p, r.corner));
        if (cd < Rs + TUNE.gapExtra) {
          const cw = (1 - cd / (Rs + TUNE.gapExtra));
          gap = add(gap, mul(r.gapDir, cw));
          gapW += cw;
        }
      }
    }
    return { repel, gap: norm(gap), gapW: Math.min(gapW, 2) };
  }

  step(dt) {
    if (this.done) return;
    const r = this.rng;
    const { c, s } = this.bodyFrame(); // cos/sin of body angle, for physics transforms
    const g = this.scentGradient();
    const { W_SCENT, W_MOTION, W_ROT, W_REPEL, W_GAP, FP } = TUNE;
    let F = V(0, 0);

    for (const ant of this.ants) {
      // ---- SEARCHING: wander locally, avoid walls, attach when close ----
      if (ant.state === 'search') {
        ant.heading += (r() - 0.5) * 2.4 * dt;
        // weak drift toward the nest (scent), small compared to wandering
        const dir = V(Math.cos(ant.heading), Math.sin(ant.heading));
        dir.x += 0.18; // faint scent bias
        const nd = norm(dir);
        let np = add(ant.p, mul(nd, GEO.antSpeed * dt));
        // do not walk through walls / out of the room; bounce off what is felt
        let out = null;
        for (const w of this.walls) {
          if (np.x > w.x0 - 0.6 && np.x < w.x1 + 0.6 && np.y > w.y0 - 0.6 && np.y < w.y1 + 0.6) {
            const q = nearestOnRect(np, w);
            let o = norm(sub(ant.p, q)); // toward the side the ant is already on
            if (len(o) < 1e-6) o = norm(sub(np, q));
            np = add(q, mul(o, 0.8));
            out = o;
          }
        }
        const cx = clamp(np.x, 2, GEO.W - 2), cy = clamp(np.y, 2, GEO.H - 2);
        if (cx !== np.x || cy !== np.y) {
          out = norm(V(cx !== np.x ? (np.x < 2 ? 1 : -1) : 0,
                       cy !== np.y ? (np.y < 2 ? 1 : -1) : 0));
        }
        np.x = cx; np.y = cy;
        if (out) ant.heading = Math.atan2(out.y, out.x) + (r() - 0.5) * 1.4;
        ant.p = np;
        ant.want = nd;
        ant.pulling = false;

        // locally sense the load surface; attach if within a few body lengths
        const pl = this.toLocal(ant.p, c, s);
        const hit = nearestOnLoad(pl, this.L);
        if (hit.dist < TUNE.attachR) {
          ant.state = 'pull';
          // a little jitter so many ants don't grip exactly the same point
          ant.grip = V(hit.point.x + (r() - 0.5) * 1.4, hit.point.y + (r() - 0.5) * 1.4);
          // store the surface normal as a WORLD-SPACE felt direction (own state),
          // so no later decision needs the load's angle
          ant.gnorm = rot(hit.normal, c, s);
          ant.frust = 0;
          ant.detachAge = 0;
        }
        continue;
      }

      // ---- PULLING: apply a force at the grip point ----
      ant.detachAge += dt;
      const gripW = this.toWorld(ant.grip, c, s);
      // the ant's own movement felt through the load = velocity of its grip point
      const vp = this.body.getLinearVelocityFromWorldPoint(planck.Vec2(gripW.x, gripW.y));
      const speed = len(vp);
      const mhat = speed > 1e-3 ? mul(vp, 1 / speed) : V(0, 0);

      // frustration grows only on a genuine, persistent jam
      if (speed < TUNE.vStuck) ant.frust = Math.min(1, ant.frust + dt / TUNE.frustUp);
      else ant.frust = Math.max(0, ant.frust - dt / TUNE.frustDown);
      const fr = smooth(ant.frust);

      // local surface tangent (from the outward normal at this grip)
      const nW = ant.gnorm;         // own felt surface normal (world space)
      const tangent = rot90(nW);

      const walls = this.senseWalls(gripW); // walls near this ant's own position

      // desired pull direction = weighted blend of purely local inputs
      let u = V(0, 0);
      u = add(u, mul(g, W_SCENT * (1 - 0.55 * fr)));        // scent toward nest
      u = add(u, mul(mhat, W_MOTION * smooth(speed / 1.2))); // follow sensed motion
      u = add(u, mul(tangent, W_ROT * fr * ant.sigma));      // coherent rotation when stuck
      u = add(u, mul(walls.repel, W_REPEL));                  // local wall repulsion (backs up)
      u = add(u, mul(walls.gap, W_GAP * walls.gapW));         // locally sensed slit corner
      u = norm(u);
      if (len(u) < 1e-6) u = V(g.x, g.y);
      // small per-ant jitter
      const j = (r() - 0.5) * 0.25;
      u = norm(V(u.x - u.y * j, u.y + u.x * j));
      ant.want = u;
      ant.pulling = true;

      const f = mul(u, FP);
      F = add(F, f);
      this.body.applyForce(planck.Vec2(f.x, f.y), planck.Vec2(gripW.x, gripW.y));
      ant.p = gripW; // searching position tracks the grip while attached

      // turnover: ants let go (especially when frustrated) and re-join
      let pDet = 0.02 + 0.15 * fr;
      if (ant.detachAge > 14) pDet += 0.15;
      if (r() < pDet * dt) {
        ant.state = 'search';
        ant.p = add(gripW, mul(nW, 1.5));
        ant.heading = Math.atan2(nW.y, nW.x) + (r() - 0.5) * 2;
        ant.pulling = false;
      }
    }

    // integrate physics (only ant forces + wall contacts drive the load)
    this.pw.step(dt, 10, 4);
    this.time += dt;

    // progress: a slit is cleared once the load's centre passes that wall
    const nx = this.body.getPosition().x;
    for (let k = 0; k < 2; k++) {
      if (!this.cleared[k] && nx > GEO.wallX[k] + GEO.wallT / 2 + 2) {
        this.cleared[k] = true;
        this.through = this.cleared[0] + this.cleared[1] * 1; // count of cleared walls
        this.events.push({ type: 'slit', k, t: this.time });
      }
    }
    // maintain a sensible "through" even if it backs out (monotonic progress)
    if (this.through >= 2) { this.done = true; this.events.push({ type: 'done', t: this.time }); }
    if (this.time >= this.maxTime) { this.done = true; this.events.push({ type: 'timeout', t: this.time }); }
  }

  // read-only snapshot for rendering / introspection (NOT available to ants)
  snapshot() {
    const pos = this.body.getPosition();
    return {
      x: pos.x, y: pos.y, a: this.body.getAngle(),
      vx: this.body.getLinearVelocity().x, vy: this.body.getLinearVelocity().y,
      w: this.body.getAngularVelocity(),
    };
  }
}

// count of cleared slits, recomputed cleanly
// Tunable behaviour weights (overridable by the headless harness / URL for
// experiments; the shipped defaults are these).
export const TUNE = {
  W_SCENT: 1.0, W_MOTION: 1.4, W_ROT: 1.15, W_REPEL: 1.5, W_GAP: 1.9,
  FP: 1.15, frustUp: 1.1, frustDown: 0.3, vStuck: 0.3,
  senseR: 6.0, gapExtra: 3.0, attachR: 3.2,
  linDamp: 0.9, angDamp: 3.0,
};

export function countCleared(w) {
  return (w.cleared[0] ? 1 : 0) + (w.cleared[1] ? 1 : 0);
}
