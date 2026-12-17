'use strict';
(function () {
  const G = window.G;
  const I = (G.input = {});

  I.pointers = new Map();
  I.milestone = 0;
  I.milestoneNext = 6;
  I.paintDist = 0;

  function now() { return G.time; }

  function markInput() {
    G.lastInput = now();
    G.hintLevel = 0;
    G.hintTimer = 0;
  }

  function baseBurst(x, y) {
    G.spawn('ring', x, y, { size: 12, hue: G.rand(0, 360), sat: 85, lum: 72, life: 0.5 });
    const hue = (G.time * 60 + x * 0.4) % 360;
    G.burst(x, y, hue, 7, 90, { life: 0.7, size: 4.5, grav: 40, drag: 1.4 });
  }

  function bumpMilestone() {
    I.milestone++;
    if (I.milestone >= I.milestoneNext) {
      const done = G.scene.addRainbowSeg();
      I.milestone = 0;
      I.milestoneNext += 4;
      if (done) {
        G.scene.celebrate();
        G.unicornMod.addBaby();
      }
    }
  }

  function handleTap(x, y) {
    markInput();
    baseBurst(x, y);
    G.reaction();

    const S = G.scene;
    if (G.unicornMod.hit(x, y)) { bumpMilestone(); return; }

    const b = S.hitBubble(x, y);
    if (b) { S.popBubble(b, true); bumpMilestone(); return; }

    const c = S.hitCloud(x, y);
    if (c) { S.puffCloud(c); bumpMilestone(); return; }

    const f = S.hitFlower(x, y);
    if (f) { S.wiggleFlower(f); bumpMilestone(); return; }

    if (S.hitSun(x, y)) { S.tapSun(); bumpMilestone(); return; }

    const st = S.hitStar(x, y);
    if (st) { S.tapStar(st); bumpMilestone(); return; }

    const ff = S.hitFirefly(x, y);
    if (ff) { S.tapFirefly(ff); bumpMilestone(); return; }

    if (S.inPond(x, y)) { S.splashPond(x, y); bumpMilestone(); return; }

    const gy = S.groundY(x);
    if (y > gy - 10) {
      if (Math.random() < 0.4) {
        S.addFlower(x / S.W, G.clamp((y - gy) / (S.H * 0.25), 0, 1), 0.5 + Math.random() * 0.6);
        G.audio.bloom();
        G.burst(x, y - 6, G.rand(0, 360), 6, 60, { life: 0.6, size: 3.5 });
        G.favAdd('flower');
      } else {
        G.audio.sparkleSound((G.time * 60) % 360);
      }
      if (Math.random() < 0.5) G.unicornMod.walkTo(x);
      bumpMilestone();
      return;
    }

    if (Math.random() < 0.18) {
      S.addBubble(x, y, G.rand(12, 26));
      G.audio.bloop();
    } else {
      G.audio.sparkleSound((G.time * 60 + y) % 360);
    }
    if (Math.random() < 0.12) {
      const cx = S.W * 0.5, cy = S.H * 0.78;
      const R = Math.min(S.W * 0.46, S.H * 0.62);
      const a = Math.PI * G.rand(1.1, 1.9);
      G.spawn('spark', cx + Math.cos(a) * R, cy + Math.sin(a) * R, {
        vx: G.rand(-20, 20), vy: G.rand(-20, 20), life: 0.8, size: 5, hue: G.rand(0, 360), sat: 90, lum: 65,
      });
    }
    bumpMilestone();
  }

  function paint(x, y, dx, dy) {
    const S = G.scene;
    const hue = (G.time * 80 + x * 0.6 + y * 0.3) % 360;
    G.spawn('spark', x, y, {
      vx: dx * 8 + G.rand(-15, 15), vy: dy * 8 + G.rand(-15, 15),
      life: G.rand(0.35, 0.7), size: G.rand(3, 6), hue: hue, sat: 92, lum: 68, drag: 1.2,
    });
    if (Math.random() < 0.3) {
      G.spawn('spark', x + G.rand(-6, 6), y + G.rand(-6, 6), {
        vx: G.rand(-10, 10), vy: G.rand(-20, 0), life: G.rand(0.4, 0.8), size: G.rand(2, 4),
        hue: (hue + 40) % 360, sat: 90, lum: 75,
      });
    }

    I.paintDist += Math.hypot(dx, dy);
    if (I.paintDist > 34) {
      I.paintDist = 0;
      const gy = S.groundY(x);
      if (y > gy - 6) {
        S.addFlower(x / S.W, G.clamp((y - gy) / (S.H * 0.25), 0, 1), 0.5 + Math.random() * 0.6);
        G.favAdd('flower');
      } else if (S.inPond(x, y)) {
        S.addRipple(x, y, 40);
        G.favAdd('pond');
      } else {
        G.spawn('star', x, y, { vx: G.rand(-20, 20), vy: G.rand(-30, -5), life: 0.9, size: 6, hue: hue, sat: 90, lum: 72, vr: 2 });
      }
      G.favAdd('paint');
      bumpMilestone();
    }

    const main = G.unicorns && G.unicorns[0];
    if (main && y > S.groundY(x) - 160 && Math.abs(x - main.x) < 280) {
      G.unicornMod.follow(x);
    }
  }

  function onDown(id, x, y) {
    if (G.parentOpen) return;
    G.audio.resume();
    I.pointers.set(id, { x: x, y: y, down: true, sx: x, sy: y, moved: false, t0: G.time, dist: 0 });
    handleTap(x, y);
  }

  function onMove(id, x, y) {
    if (G.parentOpen) return;
    const p = I.pointers.get(id);
    if (!p || !p.down) return;
    const dx = x - p.x, dy = y - p.y;
    const dist = Math.hypot(dx, dy);
    p.x = x; p.y = y;
    p.dist += dist;
    if (dist > 1) {
      p.moved = true;
      markInput();
      paint(x, y, dx, dy);
      G.reaction();
    }
  }

  function onUp(id, x, y) {
    const p = I.pointers.get(id);
    I.pointers.delete(id);
    if (!p) return;
    if (G.parentOpen) return;
    G.spawn('ring', x, y, { size: 8, hue: (G.time * 60) % 360, sat: 80, lum: 75, life: 0.4 });
    G.reaction();
  }

  I.attach = function (canvas) {
    function pos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      const p = pos(e);
      onDown(e.pointerId, p.x, p.y);
    });
    canvas.addEventListener('pointermove', function (e) {
      const p = pos(e);
      onMove(e.pointerId, p.x, p.y);
    });
    window.addEventListener('pointerup', function (e) {
      const p = pos(e);
      onUp(e.pointerId, p.x, p.y);
    });
    window.addEventListener('pointercancel', function (e) {
      I.pointers.delete(e.pointerId);
    });
    canvas.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('dblclick', function (e) { e.preventDefault(); });
  };

  I.reset = function () {
    I.pointers.clear();
    I.milestone = 0;
    I.milestoneNext = 6;
    I.paintDist = 0;
  };

  I.down = onDown;
  I.move = onMove;
  I.up = onUp;
  I.handleTap = handleTap;
})();