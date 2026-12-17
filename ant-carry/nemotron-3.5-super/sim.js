/* Ants carry a T through two slits — local-agent rigid-body simulation. */
(function () {
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const URLP = new URLSearchParams(location.search);
  const FILM = URLP.has('film');
  const SEED_PARAM = URLP.get('seed');
  const SPEED_PARAM = URLP.get('speed');

  const NEST = { x: 0, y: 0 };
  const WALLS = [];
  let W, H;
  function resize () {
    if (FILM) { W = 1920; H = 1080; }
    else { W = innerWidth; H = innerHeight; }
    canvas.width = W; canvas.height = H;
    if (FILM) { canvas.style.width = '1920px'; canvas.style.height = '1080px'; }
    else { canvas.style.width = '100vw'; canvas.style.height = '100vh'; }
    setupWorld();
  }
  resize();
  if (!FILM) addEventListener('resize', resize);

  // ---------------- seeded PRNG ----------------
  let prngState;
  function seedPRNG (s) { prngState = (s >>> 0) || 0x9e3779b9; }
  function rand () {
    prngState = (prngState * 1664525 + 1013904223) >>> 0;
    return (prngState >>> 8) / 0xffffff;
  }
  function randRange (a, b) { return a + rand() * (b - a); }

  // ---------------- world ----------------
  function addWall (x, s0, s1) {
    const t = 14;
    WALLS.push({
      x: x, s0: s0, s1: s1,
      solids: [
        { x: x - t / 2, y: 0, w: t, h: Math.max(0, s0) },
        { x: x - t / 2, y: s1, w: t, h: Math.max(0, H - s1) }
      ]
    });
  }
  function setupWorld () {
    NEST.x = W * 0.93; NEST.y = H * 0.20;
    WALLS.length = 0;
    addWall(W * 0.35, H * 0.34, H * 0.62);
    addWall(W * 0.68, H * 0.24, H * 0.44);
  }

  // ---------------- math ----------------
  function norm (x, y) { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; }
  function clamp (v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rotPoint (x, y, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return { x: x * c - y * s, y: x * s + y * c };
  }

  // ---------------- rigid body: the T load ----------------
  function Body () { this.reset(); }
  Body.prototype.reset = function () {
    this.p = { x: W * 0.19, y: H * 0.50 };
    this.v = { x: 0, y: 0 };
    this.angle = 0;
    this.omega = 0;
    this.mass = 44;
    this.invMass = 1 / this.mass;
    this.inertia = 8500;
    this.invInertia = 1 / this.inertia;
    this.fx = 0; this.fy = 0; this.tau = 0;
  };
  // local rects around pivot = center of bar; stem points +local-y
  Body.prototype.localRects = function () {
    return [
      { x: -56, y: -12, w: 112, h: 24 },   // bar
      { x: -11, y: 12, w: 22, h: 84 }       // stem
    ];
  };
  Body.prototype.perimeterPoints = function () {
    const pts = [];
    for (const r of this.localRects()) {
      const corners = [
        { x: r.x, y: r.y }, { x: r.x + r.w, y: r.y },
        { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }
      ];
      for (let i = 0; i < 4; i++) {
        const a = corners[i], b = corners[(i + 1) % 4];
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        }
      }
    }
    return pts.map(p => rotPoint(p.x, p.y, this.angle))
      .map(p => ({ x: this.p.x + p.x, y: this.p.y + p.y }));
  };
  Body.prototype.localPoint = function (wx, wy) {
    const dx = wx - this.p.x, dy = wy - this.p.y;
    const c = Math.cos(-this.angle), s = Math.sin(-this.angle);
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  };
  Body.prototype.worldPoint = function (lx, ly) {
    const rp = rotPoint(lx, ly, this.angle);
    return { x: this.p.x + rp.x, y: this.p.y + rp.y };
  };
  Body.prototype.velAtPoint = function (wx, wy) {
    const r = { x: wx - this.p.x, y: wy - this.p.y };
    return { x: this.v.x - this.omega * r.y, y: this.v.y + this.omega * r.x };
  };
  Body.prototype.addForce = function (fx, fy, wx, wy) {
    this.fx += fx; this.fy += fy;
    const r = { x: wx - this.p.x, y: wy - this.p.y };
    this.tau += r.x * fy - r.y * fx;
  };

  function pointRectPen (px, py, r) {
    if (px < r.x || px > r.x + r.w || py < r.y || py > r.y + r.h) return null;
    const dl = px - r.x, dr = (r.x + r.w) - px, dt = py - r.y, db = (r.y + r.h) - py;
    const m = Math.min(dl, dr, dt, db);
    if (m === dl) return { depth: m, nx: -1, ny: 0 };
    if (m === dr) return { depth: m, nx: 1, ny: 0 };
    if (m === dt) return { depth: m, nx: 0, ny: -1 };
    return { depth: m, nx: 0, ny: 1 };
  }

  function bodyContacts (body) {
    const out = [];
    const pts = body.perimeterPoints();
    for (const pt of pts) {
      for (const wall of WALLS) {
        for (const r of wall.solids) {
          const pen = pointRectPen(pt.x, pt.y, r);
          if (pen) out.push({ p: pt, n: { x: pen.nx, ny: pen.ny }, depth: pen.depth,
            r: { x: pt.x - body.p.x, y: pt.y - body.p.y } });
        }
      }
    }
    return out;
  }

  function resolveCollisions (body) {
    // position correction (iterative, clamped)
    for (let it = 0; it < 8; it++) {
      const cons = bodyContacts(body);
      if (!cons.length) break;
      let maxDepth = 0;
      for (const c of cons) {
        const depth = Math.min(c.depth, 2.5);
        const cx = c.n.x * depth * 0.35;
        const cy = c.n.y * depth * 0.35;
        body.p.x += cx * 0.5;
        body.p.y += cy * 0.5;
        body.angle += (c.r.x * cy - c.r.y * cx) * 0.00008;
        maxDepth = Math.max(maxDepth, depth);
      }
      if (maxDepth < 0.05) break;
    }
    // velocity response (restitution 0)
    const cons = bodyContacts(body);
    for (const c of cons) {
      const rvx = body.v.x - body.omega * c.r.y;
      const rvy = body.v.y + body.omega * c.r.x;
      const vn = rvx * c.n.x + rvy * c.n.y;
      if (vn < 0) {
        const rn = c.r.x * c.n.y - c.r.y * c.n.x;
        const invM = body.invMass + rn * rn * body.invInertia;
        const j = -vn / invM;
        body.v.x += (j * c.n.x) * body.invMass;
        body.v.y += (j * c.n.y) * body.invMass;
        body.omega += (c.r.x * (j * c.n.y) - c.r.y * (j * c.n.x)) * body.invInertia;
      }
    }
    if (!isFinite(body.p.x) || !isFinite(body.p.y)) {
      body.p.x = W * 0.19; body.p.y = H * 0.50; body.angle = 0;
      body.v.x = 0; body.v.y = 0; body.omega = 0;
    }
  }

  function roomBounds (body) {
    const pad = 70;
    if (body.p.x < pad) { body.p.x = pad; if (body.v.x < 0) body.v.x *= -0.25; }
    if (body.p.x > W - pad) { body.p.x = W - pad; if (body.v.x > 0) body.v.x *= -0.25; }
    if (body.p.y < pad) { body.p.y = pad; if (body.v.y < 0) body.v.y *= -0.25; }
    if (body.p.y > H - pad) { body.p.y = H - pad; if (body.v.y > 0) body.v.y *= -0.25; }
  }

  // ---------------- scent (local, passes through walls) ----------------
  function scentAt (x, y) {
    const dx = NEST.x - x, dy = NEST.y - y;
    const d = Math.hypot(dx, dy) + 1;
    return { x: dx / d, y: dy / d, strength: 1 / (1 + d / 650) };
  }

  // ---------------- ants ----------------
  function Ant (id) { this.id = id; this.reset(); }
  Ant.prototype.reset = function () {
    this.state = 'searching'; // searching | gripping | backing
    this.p = { x: randRange(W * 0.08, W * 0.42), y: randRange(H * 0.22, H * 0.78) };
    this.v = { x: 0, y: 0 };
    this.angle = rand() * Math.PI * 2;
    this.grip = { x: 0, y: 0 };
    this.stuck = 0;
    this.stuckLimit = 0.7 + rand() * 0.9;
    this.back = 0;
    this.radius = 3 + rand() * 2.5;
    this.bias = (rand() - 0.5) * 0.25;
  };

  function nearestPointOnLoad (body, wx, wy) {
    let best = null, bestD = 1e9;
    const pts = body.perimeterPoints();
    for (const p of pts) {
      const d = Math.hypot(p.x - wx, p.y - wy);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best || { x: body.p.x, y: body.p.y };
  }

  // steering away from nearby solid wall (local sensing, few body lengths)
  function wallSteer (x, y) {
    let sx = 0, sy = 0, n = 0;
    for (const wall of WALLS) {
      for (const r of wall.solids) {
        let dx = 0, dy = 0;
        if (x < r.x) dx = r.x - x; else if (x > r.x + r.w) dx = x - (r.x + r.w);
        if (y < r.y) dy = r.y - y; else if (y > r.y + r.h) dy = y - (r.y + r.h);
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < 42) {
          const cx = clamp(x, r.x, r.x + r.w), cy = clamp(y, r.y, r.y + r.h);
          const ndx = x - cx, ndy = y - cy;
          const nd = Math.hypot(ndx, ndy) || 1;
          const w = 1 - d / 42;
          sx += (ndx / nd) * w; sy += (ndy / nd) * w; n++;
        }
      }
    }
    if (n === 0) return { x: 0, y: 0 };
    const d = Math.hypot(sx, sy) || 1;
    return { x: (sx / d) * 48, y: (sy / d) * 48 };
  }

  // slide along a nearby wall, following the local scent tangent (ants at a wall
  // creep along it until they find the slit). Purely local: wall proximity + scent.
  function wallSlide (x, y, scent) {
    let best = null, bestD = 1e9;
    for (const wall of WALLS) {
      for (const r of wall.solids) {
        let dx = 0, dy = 0;
        if (x < r.x) dx = r.x - x; else if (x > r.x + r.w) dx = x - (r.x + r.w);
        if (y < r.y) dy = r.y - y; else if (y > r.y + r.h) dy = y - (r.y + r.h);
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < 30 && d < bestD) {
          bestD = d;
          // vertical wall: tangent is up/down; follow the scent's vertical component
          best = { x: 0, y: scent.y > 0 ? -1 : 1 };
        }
      }
    }
    if (!best) return { x: 0, y: 0 };
    const w = 1 - bestD / 30;
    return { x: best.x * w * 35, y: best.y * w * 35 };
  }

  Ant.prototype.update = function (body, dt) {
    const s = scentAt(this.p.x, this.p.y);
    if (this.state === 'searching') {
      const np = nearestPointOnLoad(body, this.p.x, this.p.y);
      const d = Math.hypot(np.x - this.p.x, np.y - this.p.y);
      let tx = np.x - this.p.x, ty = np.y - this.p.y;
      if (d > 2) { const ld = Math.hypot(tx, ty) || 1; tx /= ld; ty /= ld; }
      const ws = wallSteer(this.p.x, this.p.y);
      tx += ws.x * 0.45; ty += ws.y * 0.45;
      tx += s.x * 0.12; ty += s.y * 0.12;
      tx += (rand() - 0.5) * 0.15; ty += (rand() - 0.5) * 0.15;
      const ld = Math.hypot(tx, ty) || 1;
      this.v = { x: (tx / ld) * 46, y: (ty / ld) * 46 };
      this.p.x += this.v.x * dt; this.p.y += this.v.y * dt;
      this.angle = Math.atan2(this.v.y, this.v.x);
      if (this.p.x < 0) { this.p.x = 0; this.v.x *= -1; }
      if (this.p.x > W) { this.p.x = W; this.v.x *= -1; }
      if (this.p.y < 0) { this.p.y = 0; this.v.y *= -1; }
      if (this.p.y > H) { this.p.y = H; this.v.y *= -1; }
    if (d < 7) {
      this.state = 'gripping';
      const lp = body.localPoint(np.x, np.y);
      this.grip = { x: lp.x, y: lp.y };
      this.stuck = 0;
      this.stuckLimit = 0.7 + rand() * 0.9;
    }
    } else if (this.state === 'gripping') {
      const wp = body.worldPoint(this.grip.x, this.grip.y);
      this.p.x = wp.x; this.p.y = wp.y;
      const s2 = scentAt(wp.x, wp.y);
      let dx = s2.x + Math.sin(this.id * 7.3 + this.bias) * 0.18;
      let dy = s2.y + Math.cos(this.id * 7.3 + this.bias) * 0.18;
      const slide = wallSlide(wp.x, wp.y, s2);
      dx += slide.x * 0.03; dy += slide.y * 0.03;
      dx += (rand() - 0.5) * 0.08; dy += (rand() - 0.5) * 0.08;
      const nd = Math.hypot(dx, dy) || 1; dx /= nd; dy /= nd;
      this.angle = Math.atan2(dy, dx);
      const F = 160 * s2.strength;
      body.addForce(dx * F, dy * F, wp.x, wp.y);
      const lv = body.velAtPoint(wp.x, wp.y);
      const progress = lv.x * dx + lv.y * dy;
      if (progress < 0.5) this.stuck += dt; else this.stuck *= 0.7;
      if (this.stuck > this.stuckLimit) {
        this.state = 'backing';
        this.back = 0.4;
        this.v = { x: -dx * 30, y: -dy * 30 };
      }
    } else if (this.state === 'backing') {
      this.p.x += this.v.x * dt; this.p.y += this.v.y * dt;
      const ws = wallSteer(this.p.x, this.p.y);
      this.p.x += ws.x * dt; this.p.y += ws.y * dt;
      this.back -= dt;
      if (this.p.x < 0) this.p.x = 0;
      if (this.p.x > W) this.p.x = W;
      if (this.p.y < 0) this.p.y = 0;
      if (this.p.y > H) this.p.y = H;
      if (this.back <= 0) this.state = 'searching';
    }
  };

// ---------------- simulation state ----------------
const body = new Body();
const ants = [];
let simTime = 0;
let through = 0;
const cleared = [false, false];
let done = false;
let currentSeed = 0;

window.__ants = { seed: currentSeed, time: 0, through: 0, done: false };

  function spawnAnts (count, onLoad) {
    for (let i = 0; i < count; i++) {
      const a = new Ant(ants.length);
      if (onLoad) {
        const rects = body.localRects();
        const r = rects[Math.floor(rand() * rects.length)];
        const lx = randRange(r.x, r.x + r.w);
        const ly = randRange(r.y, r.y + r.h);
        const wp = body.worldPoint(lx, ly);
        a.p = wp; a.state = 'searching';
      }
      ants.push(a);
    }
  }

  function setAntCount (n) {
    while (ants.length < n) ants.push(new Ant(ants.length));
    while (ants.length > n) ants.pop();
  }

  function reset (seed) {
    seedPRNG(seed);
    currentSeed = seed;
    body.reset();
    ants.length = 0;
    spawnAnts(24, true);
    simTime = 0; through = 0; cleared[0] = false; cleared[1] = false; done = false;
    window.__ants.seed = currentSeed; window.__ants.time = 0; window.__ants.through = 0; window.__ants.done = false;
  }

  function checkThrough () {
    const cx = body.p.x, cy = body.p.y;
    if (!cleared[0] && cx > WALLS[0].x && cy >= WALLS[0].s0 && cy <= WALLS[0].s1) {
      cleared[0] = true; through++;
      playTone(950, 'square', 0.06, 0.1);
    }
    if (!cleared[1] && cx > WALLS[1].x && cy >= WALLS[1].s0 && cy <= WALLS[1].s1) {
      cleared[1] = true; through++;
      done = true;
      playTone(1500, 'square', 0.08, 0.15);
    }
  }

  const DT = 1 / 120;
  function step (dt) {
    for (const a of ants) a.update(body, dt);
    body.v.x += body.fx * body.invMass * dt;
    body.v.y += body.fy * body.invMass * dt;
    body.omega += body.tau * body.invInertia * dt;
    body.fx = 0; body.fy = 0; body.tau = 0;
    body.v.x *= (1 - 15 * dt); body.v.y *= (1 - 15 * dt);
    body.omega *= (1 - 28 * dt);
    body.p.x += body.v.x * dt; body.p.y += body.v.y * dt;
    body.angle += body.omega * dt;
    if (!isFinite(body.p.x) || !isFinite(body.p.y) || !isFinite(body.angle) || !isFinite(body.omega)) {
      body.p = { x: W * 0.19, y: H * 0.50 }; body.v = { x: 0, y: 0 }; body.angle = 0; body.omega = 0;
    }
    resolveCollisions(body);
    roomBounds(body);
    for (const a of ants) {
      if (!isFinite(a.p.x) || !isFinite(a.p.y)) { a.p = { x: body.p.x, y: body.p.y }; a.v = { x: 0, y: 0 }; a.state = 'searching'; }
      a.p.x = clamp(a.p.x, 0, W); a.p.y = clamp(a.p.y, 0, H);
    }
    checkThrough();
    window.__ants.time = simTime; window.__ants.through = through; window.__ants.done = done;
  }

  // ---------------- audio ----------------
  let audioCtx, droneGain, audioStarted = false;
  function initAudio () {
    if (audioCtx) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    audioCtx.resume();
    const o1 = audioCtx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 100;
    const o2 = audioCtx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 77.8;
    const g = audioCtx.createGain(); g.gain.value = 0.045;
    o1.connect(g); o2.connect(g); g.connect(audioCtx.destination);
    o1.start(); o2.start();
    droneGain = g;
    audioStarted = true;
  }
  let lastWallSound = 0;
  function playTone (freq, type, gain, dur) {
    if (!audioCtx) return;
    const o = audioCtx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0004, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  }
  function wallThud (now) {
    if (!audioCtx || now - lastWallSound < 0.25) return;
    lastWallSound = now;
    playTone(110, 'sawtooth', 0.03, 0.08);
  }

  // ---------------- rendering ----------------
  function drawLoad () {
    ctx.save();
    ctx.translate(body.p.x, body.p.y);
    ctx.rotate(body.angle);
    ctx.fillStyle = '#e8d972';
    ctx.strokeStyle = '#8c7a20';
    ctx.lineWidth = 2.5;
    for (const r of body.localRects()) {
      ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#4a3d10'; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawAnt (a) {
    ctx.save();
    ctx.translate(a.p.x, a.p.y);
    ctx.rotate(a.angle);
    ctx.fillStyle = a.state === 'gripping' ? '#ef5350' : (a.state === 'backing' ? '#ffb74d' : '#64b5f6');
    ctx.beginPath(); ctx.ellipse(0, 0, a.radius, a.radius * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(a.radius * 1.05, 0); ctx.lineTo(a.radius * 2.1, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }

  function draw () {
    ctx.fillStyle = '#0b1124'; ctx.fillRect(0, 0, W, H);
    // nest glow
    ctx.beginPath(); ctx.arc(NEST.x, NEST.y, 320, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(90, 130, 210, 0.10)'; ctx.fill();
    ctx.fillStyle = 'rgba(255, 214, 90, 0.05)';
    ctx.beginPath(); ctx.arc(NEST.x, NEST.y, 95, 0, Math.PI * 2); ctx.fill();
    // walls
    for (const wall of WALLS) {
      ctx.fillStyle = '#394258';
      for (const r of wall.solids) { ctx.fillRect(r.x, r.y, r.w, r.h); }
      ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1;
      ctx.strokeRect(wall.x - 7, wall.s0, 14, wall.s1 - wall.s0);
    }
    ctx.fillStyle = '#8fa0c8'; ctx.font = '12px monospace'; ctx.fillText('nest', NEST.x - 16, NEST.y - 325);
    drawLoad();
    for (const a of ants) drawAnt(a);
    drawHUD();
  }

  function drawHUD () {
    ctx.fillStyle = 'rgba(10, 16, 36, 0.72)';
    ctx.fillRect(10, 10, 270, 166);
    ctx.strokeStyle = 'rgba(90, 110, 160, 0.55)'; ctx.strokeRect(10, 10, 270, 166);
    ctx.fillStyle = '#d8dee9'; ctx.font = '13px monospace';
    ctx.fillText('seed: ' + currentSeed, 22, 30);
    ctx.fillText('time: ' + simTime.toFixed(1) + ' s', 22, 50);
    ctx.fillText('slits: ' + through + ' / 2', 22, 70);
    ctx.fillText('done: ' + (done ? 'YES' : 'no'), 22, 90);
    ctx.fillText('ants: ' + ants.length, 22, 110);
    ctx.fillStyle = '#ef5350'; ctx.fillRect(22, 118, 10, 10);
    ctx.fillStyle = '#d8dee9'; ctx.fillText(' pulling', 38, 127);
    ctx.fillStyle = '#64b5f6'; ctx.fillRect(22, 128, 10, 10); ctx.fillText(' searching', 38, 137);
    ctx.fillStyle = '#ffb74d'; ctx.fillRect(22, 138, 10, 10); ctx.fillText(' backing off', 38, 147);
  }

  // ---------------- controls (normal mode) ----------------
  let speedMult = 1;
  let speedModeMax = false;
  let targetAnts = 24;

  if (!FILM) {
    const antsSlider = document.getElementById('ants');
    const btnAdd = document.getElementById('btnAdd');
    const btnRem = document.getElementById('btnRem');
    const btnSeed = document.getElementById('btnSeed');
    const speedBtns = document.querySelectorAll('.spd');
    const statusEl = document.getElementById('status');

    function setSpeed (s) {
      if (s === 'max') { speedModeMax = true; speedMult = 1; }
      else { speedModeMax = false; speedMult = parseFloat(s) || 1; }
      speedBtns.forEach(b => b.classList.toggle('active', b.dataset.s === String(s)));
    }
    setSpeed(SPEED_PARAM === 'max' ? 'max' : (SPEED_PARAM || '1'));

    speedBtns.forEach(b => b.addEventListener('click', () => setSpeed(b.dataset.s)));
    btnAdd.addEventListener('click', () => { targetAnts++; antsSlider.value = targetAnts; ants.push(new Ant(ants.length)); });
    btnRem.addEventListener('click', () => { if (ants.length > 1) { ants.pop(); targetAnts = ants.length; antsSlider.value = targetAnts; } });
    btnSeed.addEventListener('click', () => reset(Math.floor(randRange(1, 100000))));
    antsSlider.addEventListener('input', (e) => { targetAnts = parseInt(e.target.value, 10) || ants.length; });

    // initial seed from URL or random
    if (SEED_PARAM) reset(parseInt(SEED_PARAM, 10) || Math.floor(randRange(1, 100000)));
    else reset(Math.floor(randRange(1, 100000)));

    // mouse interaction: click adds ant, click on ant removes it
    let mouse = { x: 0, y: 0 };
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!audioStarted) { initAudio(); }
      const hit = ants.find(a => Math.hypot(a.p.x - mouse.x, a.p.y - mouse.y) < 20);
      if (hit) { ants.splice(ants.indexOf(hit), 1); targetAnts = ants.length; antsSlider.value = targetAnts; }
      else { ants.push(new Ant(ants.length)); ants[ants.length - 1].p = { x: mouse.x, y: mouse.y }; targetAnts = ants.length; antsSlider.value = targetAnts; }
    });

    setInterval(() => {
      while (ants.length < targetAnts) ants.push(new Ant(ants.length));
      while (ants.length > targetAnts) ants.pop();
    }, 400);

    function updateStatus () {
      const st = document.getElementById('statusText') || document.createElement('div');
      document.getElementById('status').innerHTML =
        'seed <b>' + currentSeed + '</b> &nbsp;|&nbsp; time <b>' + simTime.toFixed(1) + 's</b> &nbsp;|&nbsp; slits <b>' + through + '/2</b> &nbsp;|&nbsp; ' +
        (done ? '<span class="ok">DONE</span>' : '<span class="bad">working</span>');
    }
  } else {
    // film mode
    speedModeMax = true;
    document.body.classList.add('film');
    if (SEED_PARAM) reset(parseInt(SEED_PARAM, 10) || 1);
    else reset(Math.floor(randRange(1, 100000)));
    initAudio();
  }

  // ---------------- export (refreshed each step) ----------------
  window.__ants.seed = currentSeed;
  window.__ants.time = 0;
  window.__ants.through = 0;
  window.__ants.done = false;

  // ---------------- main loop ----------------
  let acc = 0, last = performance.now();
  let filmFrame = 0, filmWait = 0;
  let filmLastThrough = -1, filmSeedFrames = 0;
  function loop (now) {
    if (!last) last = now;
    if (speedModeMax) {
      for (let i = 0; i < 160; i++) step(DT);
      simTime += 160 * DT;
    } else {
      acc += ((now - last) / 1000) * speedMult;
      last = now;
      let steps = 0;
      while (acc >= DT && steps < 10) { step(DT); acc -= DT; simTime += DT; steps++; }
    }
    if (!FILM) {
      document.getElementById('status').innerHTML =
        'seed <b>' + currentSeed + '</b> &nbsp;|&nbsp; time <b>' + simTime.toFixed(1) + 's</b> &nbsp;|&nbsp; slits <b>' + through + '/2</b> &nbsp;|&nbsp; ' +
        (done ? '<span class="ok">DONE</span>' : '<span class="bad">working</span>');
    }
    // wall-contact sound (throttled)
    const contacts = bodyContacts(body);
    if (contacts.length) wallThud(now / 1000);
    draw();
    if (FILM) {
      filmFrame++; filmSeedFrames++;
      if (done) { if (filmWait <= 0) filmWait = 150; } // ~2.5s pause after success
      else if (through !== filmLastThrough) { filmLastThrough = through; filmSeedFrames = 0; }
      if (filmWait > 0) { filmWait--; if (filmWait === 0) reset(Math.floor(randRange(1, 100000))); }
      else if (filmSeedFrames > 1800) { reset(Math.floor(randRange(1, 100000))); filmSeedFrames = 0; } // cap a stalled seed
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
