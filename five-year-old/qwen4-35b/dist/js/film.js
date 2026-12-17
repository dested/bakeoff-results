'use strict';
(function () {
  const G = window.G;
  const F = (G.film = {});

  const LEN = 62;
  let pid = 1000;
  let beats = [];
  let gesture = null;

  function W() { return G.scene.W; }
  function H() { return G.scene.H; }

  function tapAt(x, y) {
    const id = pid++;
    G.input.down(id, x, y);
    G.input.up(id, x, y);
  }
  function tapRandom() {
    tapAt(Math.random() * W(), Math.random() * H());
  }
  function tapBubble() {
    const bs = G.scene.bubbles;
    if (bs.length) {
      bs.sort(function (a, b) { return b.r - a.r; });
      const b = bs[Math.floor(Math.random() * Math.min(3, bs.length))];
      tapAt(b.x, b.y);
    } else tapRandom();
  }
  function boopUnicorn(rear) {
    const u = G.unicorns && G.unicorns[0];
    if (!u) { tapRandom(); return; }
    const sc = u.scale * Math.min(W(), H()) / 820;
    const x = rear ? u.x - u.facing * 42 * sc : u.x + u.facing * 12 * sc;
    const y = u.y - (rear ? 28 : 55) * sc;
    tapAt(x, y);
  }
  function tapCloud() {
    const cs = G.scene.clouds.filter(function (c) { return !c.puffed; });
    if (cs.length) {
      const c = cs[Math.floor(Math.random() * cs.length)];
      tapAt(c.x, c.fy * H());
    } else tapRandom();
  }
  function tapSun() {
    if (G.scene.sunX !== undefined) tapAt(G.scene.sunX, G.scene.sunY);
    else tapRandom();
  }
  function splashPond() {
    const p = G.scene.pond;
    tapAt(p.cx, p.cy);
  }
  function multiTap(n) {
    const ids = [];
    for (let i = 0; i < n; i++) {
      const id = pid++;
      ids.push(id);
      G.input.down(id, Math.random() * W(), Math.random() * H());
    }
    for (const id of ids) G.input.up(id, Math.random() * W(), Math.random() * H());
  }

  function rainbowPts() {
    const cx = W() * 0.5, cy = H() * 0.78, R = Math.min(W() * 0.46, H() * 0.62);
    const pts = [];
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const a = G.lerp(Math.PI * 1.04, Math.PI * 1.96, i / n);
      pts.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R });
    }
    return pts;
  }
  function gardenPts() {
    const pts = [];
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const x = G.lerp(W() * 0.1, W() * 0.9, i / n);
      pts.push({ x: x, y: G.scene.groundY(x) + 16 + Math.sin(i * 0.8) * 12 });
    }
    return pts;
  }
  function cometPts() {
    return [
      { x: W() * 0.18, y: H() * 0.52 },
      { x: W() * 0.42, y: H() * 0.3 },
      { x: W() * 0.66, y: H() * 0.22 },
      { x: W() * 0.86, y: H() * 0.12 },
    ];
  }

  function startDrag(pts, dur) {
    if (gesture) { G.input.up(gesture.id, pts[pts.length - 1].x, pts[pts.length - 1].y); }
    const id = pid++;
    gesture = { pts: pts, t: 0, dur: dur, id: id };
    G.input.down(id, pts[0].x, pts[0].y);
  }

  function at(t, fn) { beats.push({ t: t, fn: fn, done: false }); }

  function buildBeats() {
    beats = [];
    at(0.2, tapRandom);
    at(0.7, tapRandom);
    at(1.3, tapBubble);
    at(2.0, tapBubble);
    at(2.7, tapRandom);
    at(3.3, tapBubble);
    at(4.2, function () { startDrag(rainbowPts(), 2.8); });
    at(7.6, tapRandom);
    at(8.2, function () { boopUnicorn(false); });
    at(8.9, function () { boopUnicorn(true); });
    at(9.7, function () { boopUnicorn(false); });
    at(10.6, tapRandom);
    at(11.4, tapCloud);
    at(12.4, splashPond);
    at(13.4, tapBubble);
    at(13.9, tapBubble);
    at(14.6, function () { startDrag(gardenPts(), 3.2); });
    at(18.2, tapRandom);
    at(18.8, function () { boopUnicorn(true); });
    at(19.8, tapBubble);
    at(20.8, function () { multiTap(3); });
    at(21.8, tapRandom);
    at(22.4, function () { startDrag(cometPts(), 1.8); });
    at(24.6, function () { boopUnicorn(false); });
    at(25.6, tapBubble);
    at(26.6, tapCloud);
    at(27.6, splashPond);
    at(28.6, tapRandom);
    at(29.2, function () { boopUnicorn(true); });
    at(30.2, function () { startDrag(rainbowPts(), 2.8); });
    at(33.4, function () { multiTap(3); });
    at(34.4, tapBubble);
    at(35.0, tapBubble);
    at(35.8, tapSun);
    at(36.8, function () { boopUnicorn(false); });
    at(37.8, tapRandom);
    at(38.4, function () { startDrag(gardenPts(), 3.2); });
    at(42.0, tapBubble);
    at(42.8, function () { boopUnicorn(true); });
    at(43.8, tapCloud);
    at(44.8, splashPond);
    at(45.8, function () { multiTap(4); });
    at(46.8, function () { startDrag(rainbowPts(), 2.6); });
    at(49.8, tapRandom);
    at(50.4, tapBubble);
    at(51.2, function () { boopUnicorn(false); });
    at(52.0, function () {
      for (let i = 0; i < 6; i++) {
        (function (k) {
          setTimeout(function () { if (G.filmMode) tapRandom(); }, k * 90);
        })(i);
      }
    });
    at(53.0, tapSun);
    at(54.0, function () { startDrag(cometPts(), 1.6); });
    at(56.0, function () { multiTap(4); });
    at(57.0, function () {
      for (let i = 0; i < 8; i++) {
        (function (k) {
          setTimeout(function () { if (G.filmMode) tapBubble(); }, k * 80);
        })(i);
      }
    });
    at(59.0, function () { boopUnicorn(true); });
    at(60.0, tapRandom);
  }

  F.init = function () {
    buildBeats();
    for (let i = 0; i < 8; i++) {
      G.scene.addBubble(Math.random() * W(), H() * (0.4 + Math.random() * 0.5), G.rand(14, 30));
    }
    G.filmT = 0;
  };

  F.update = function (dt) {
    G.filmT += dt;
    if (G.filmT >= LEN) {
      G.filmT -= LEN;
      buildBeats();
    }
    for (const b of beats) {
      if (!b.done && G.filmT >= b.t) {
        b.done = true;
        try { b.fn(); } catch (e) {}
      }
    }
    if (gesture) {
      const g = gesture;
      g.t += dt;
      const prog = Math.min(1, g.t / g.dur);
      const idx = prog * (g.pts.length - 1);
      const i0 = Math.floor(idx);
      const i1 = Math.min(g.pts.length - 1, i0 + 1);
      const f = idx - i0;
      const x = G.lerp(g.pts[i0].x, g.pts[i1].x, f);
      const y = G.lerp(g.pts[i0].y, g.pts[i1].y, f);
      G.input.move(g.id, x, y);
      if (prog >= 1) {
        G.input.up(g.id, x, y);
        gesture = null;
      }
    }
  };
})();