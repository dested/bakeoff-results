'use strict';
(function () {
  const G = window.G;
  const S = (G.scene = {});

  S.W = 0; S.H = 0;
  S.clouds = [];
  S.bubbles = [];
  S.flowers = [];
  S.butterflies = [];
  S.fireflies = [];
  S.stars = [];
  S.ripples = [];
  S.fish = [];
  S.birds = [];
  S.reeds = [];
  S.rainbow = { segs: 2, shimmer: 0, celebrate: 0 };
  S.bubbleTimer = 0;
  S.fishTimer = 3;
  S.birdTimer = 6;
  S.shootTimer = 8;
  S.pollenTimer = 0;
  S.sunFace = 0;
  S.moonFace = 0;
  S.waveT = 0;

  function hillBack(x) {
    const H = S.H;
    return H * 0.585 + Math.sin(x * 0.0038 + 1.7) * H * 0.035 + Math.sin(x * 0.009 + 0.4) * H * 0.012;
  }
  function hillMid(x) {
    const H = S.H;
    return H * 0.655 + Math.sin(x * 0.0045 + 3.1) * H * 0.04 + Math.sin(x * 0.011 + 1.2) * H * 0.014;
  }
  function hillFront(x) {
    const H = S.H;
    return H * 0.735 + Math.sin(x * 0.0052 + 0.6) * H * 0.03 + Math.sin(x * 0.0125 + 2.4) * H * 0.013;
  }
  S.groundY = hillFront;
  S.hillBackY = hillBack;
  S.hillMidY = hillMid;

  S.pond = { fx: 0.27, fy: 0.87, rx: 200, ry: 80 };

  S.layout = function (W, H) {
    S.W = W; S.H = H;
    const p = S.pond;
    p.rx = G.clamp(Math.min(W * 0.2, H * 0.32), 90, 280);
    p.ry = p.rx * 0.42;
    p.cx = W * p.fx;
    p.cy = H * p.fy;
    if (S.clouds.length === 0) initSky();
    for (const c of S.clouds) { c.x = G.clamp(c.x, -200, W + 200); }
    if (S.stars.length === 0) initStars();
    if (S.reeds.length === 0) initReeds();
  };

  function initSky() {
    S.clouds = [];
    const n = 5;
    for (let i = 0; i < n; i++) {
      S.clouds.push({
        x: Math.random() * S.W,
        fx: Math.random(),
        fy: 0.06 + Math.random() * 0.26,
        s: 0.6 + Math.random() * 0.9,
        v: 6 + Math.random() * 10,
        puffed: 0,
        reform: 0,
        wob: 0,
        seed: Math.random() * 10,
      });
    }
  }

  function initStars() {
    S.stars = [];
    const n = 70;
    for (let i = 0; i < n; i++) {
      S.stars.push({
        fx: Math.random(),
        fy: Math.random() * 0.55,
        r: 0.8 + Math.random() * 1.8,
        phase: Math.random() * G.TAU,
        sp: 0.5 + Math.random() * 2,
      });
    }
  }

  function initReeds() {
    S.reeds = [];
    const p = S.pond;
    for (let i = 0; i < 5; i++) {
      const side = i < 3 ? -1 : 1;
      S.reeds.push({
        fx: p.fx + side * (0.09 + Math.random() * 0.05),
        h: 0.05 + Math.random() * 0.05,
        phase: Math.random() * G.TAU,
        head: Math.random() < 0.6,
      });
    }
  }

  S.reset = function () {
    S.bubbles = [];
    S.flowers = [];
    S.butterflies = [];
    S.fireflies = [];
    S.ripples = [];
    S.fish = [];
    S.birds = [];
    S.rainbow.segs = 2;
    S.rainbow.celebrate = 0;
    for (let i = 0; i < 14; i++) addFlower(Math.random(), Math.random(), 0.6 + Math.random() * 0.4);
    for (let i = 0; i < 3; i++) addButterfly();
    seedFireflies();
  };

  function seedFireflies() {
    S.fireflies = [];
    for (let i = 0; i < 26; i++) {
      S.fireflies.push({
        x: Math.random() * S.W,
        y: S.H * (0.6 + Math.random() * 0.35),
        phase: Math.random() * G.TAU,
        vx: G.rand(-12, 12),
        vy: G.rand(-8, 8),
        flare: 0,
      });
    }
  }

  function addFlower(fx, t, scale) {
    if (S.flowers.length >= G.MAX_FLOWERS) S.flowers.shift();
    S.flowers.push({
      fx: fx,
      t: t,
      scale: scale || (0.5 + Math.random() * 0.7),
      hue: G.pick([340, 20, 45, 55, 275, 300, 200, 10, 60]),
      growth: 0,
      wiggle: 0,
      phase: Math.random() * G.TAU,
      petals: G.randInt(5, 7),
    });
  }
  S.addFlower = addFlower;

  function addButterfly() {
    if (S.butterflies.length >= 14) return;
    S.butterflies.push({
      x: Math.random() * S.W,
      y: S.H * (0.3 + Math.random() * 0.4),
      tx: Math.random() * S.W,
      ty: S.H * (0.25 + Math.random() * 0.45),
      hue: G.pick([20, 45, 200, 280, 330, 55]),
      flap: Math.random() * G.TAU,
      t: 0,
    });
  }
  S.addButterfly = addButterfly;

  function addBubble(x, y, r) {
    if (S.bubbles.length >= G.MAX_BUBBLES) return;
    S.bubbles.push({
      x: x,
      y: y,
      r: r || G.rand(14, 34),
      vy: -G.rand(18, 42),
      phase: Math.random() * G.TAU,
      hue: G.rand(0, 360),
      wob: G.rand(8, 22),
      born: G.time,
      content: Math.random() < 0.22 ? G.pick(['heart', 'star', 'fish', 'flower']) : null,
    });
  }
  S.addBubble = addBubble;

  function addRipple(x, y, max) {
    S.ripples.push({ x: x, y: y, r: 4, max: max || 60, a: 1 });
  }
  S.addRipple = addRipple;

  function popBubble(b, byKid) {
    const i = S.bubbles.indexOf(b);
    if (i >= 0) S.bubbles.splice(i, 1);
    G.audio.pop(1.4 - b.r / 40);
    G.spawn('ring', b.x, b.y, { size: b.r, hue: b.hue, sat: 80, lum: 75, life: 0.5 });
    const n = Math.floor(b.r / 4) + 4;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * G.TAU;
      const sp = G.rand(30, 120);
      G.spawn('droplet', b.x, b.y, {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: G.rand(0.4, 0.8), size: G.rand(2, 4.5),
        hue: b.hue, sat: 70, lum: 80, grav: 220, drag: 0.6,
      });
    }
    G.burst(b.x, b.y, b.hue, 8, 90, { life: 0.7, size: 4 });
    if (b.content === 'heart') {
      G.spawn('heart', b.x, b.y, { vy: -50, life: 1.4, size: 12, hue: 340, sat: 90, lum: 70, drag: 0.4 });
      G.audio.giggle();
    } else if (b.content === 'star') {
      G.spawn('star', b.x, b.y, { vy: -60, life: 1.3, size: 10, hue: 50, sat: 95, lum: 75, vr: 2, drag: 0.4 });
      G.audio.twinkle();
    } else if (b.content === 'fish') {
      jumpFish();
    } else if (b.content === 'flower') {
      addFlower(b.x / S.W, G.clamp((b.y - hillFront(b.x)) / (S.H * 0.25), 0, 1), 0.7);
      G.audio.bloom();
    }
    if (byKid) G.favAdd('bubble');
  }
  S.popBubble = popBubble;

  function jumpFish() {
    const p = S.pond;
    S.fish.push({
      x: p.cx + G.rand(-p.rx * 0.5, p.rx * 0.5),
      y: p.cy,
      vx: G.rand(-40, 40),
      vy: -G.rand(160, 240),
      t: 0,
      hue: G.pick([200, 30, 340]),
    });
    G.audio.splash();
    addRipple(S.fish[S.fish.length - 1].x, p.cy, 50);
    for (let k = 0; k < 8; k++) {
      G.spawn('droplet', S.fish[S.fish.length - 1].x, p.cy, {
        vx: G.rand(-60, 60), vy: G.rand(-120, -30),
        life: G.rand(0.4, 0.7), size: G.rand(2, 4), hue: 195, sat: 80, lum: 80, grav: 300,
      });
    }
  }
  S.jumpFish = jumpFish;

  function puffCloud(c) {
    c.puffed = 1;
    c.reform = 4 + Math.random() * 3;
    G.audio.puff();
    const cx = c.x, cy = c.y;
    G.burst(cx, cy, 200, 14, 120, { life: 0.9, size: 6, sat: 40, lum: 85 });
    const nb = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < nb; i++) {
      S.butterflies.push({
        x: cx + G.rand(-30, 30), y: cy + G.rand(-10, 10),
        tx: Math.random() * S.W, ty: S.H * (0.25 + Math.random() * 0.45),
        hue: G.pick([20, 45, 200, 280, 330]), flap: Math.random() * G.TAU, t: 0,
      });
    }
    if (S.butterflies.length > 14) S.butterflies.splice(0, S.butterflies.length - 14);
    G.favAdd('cloud');
  }
  S.puffCloud = puffCloud;

  function splashPond(x, y) {
    G.audio.splash();
    addRipple(x, y, 70);
    addRipple(x, y, 40);
    for (let k = 0; k < 10; k++) {
      G.spawn('droplet', x, y, {
        vx: G.rand(-90, 90), vy: G.rand(-160, -40),
        life: G.rand(0.4, 0.8), size: G.rand(2, 5), hue: 195, sat: 85, lum: 82, grav: 320,
      });
    }
    G.favAdd('pond');
    if (Math.random() < 0.5) jumpFish();
  }
  S.splashPond = splashPond;

  function wiggleFlower(f) {
    f.wiggle = 1;
    G.audio.bloom();
    for (let k = 0; k < 6; k++) {
      G.spawn('petal', f.x, f.y - 10, {
        vx: G.rand(-40, 40), vy: G.rand(-60, -10),
        life: G.rand(0.8, 1.4), size: G.rand(3, 6), hue: f.hue, sat: 85, lum: 70,
        grav: 60, drag: 0.8, vr: G.rand(-3, 3),
      });
    }
    G.burst(f.x, f.y - 8, f.hue, 6, 60, { life: 0.6, size: 3.5 });
    G.favAdd('flower');
  }
  S.wiggleFlower = wiggleFlower;

  S.tapStar = function (st) {
    G.audio.twinkle();
    G.audio.chime(G.randInt(8, 12), 1, 0.1);
    const x = st.fx * S.W, y = st.fy * S.H;
    G.burst(x, y, 50, 10, 80, { life: 0.8, size: 4, type: 'star' });
    G.spawn('star', x, y, { vx: G.rand(60, 140), vy: G.rand(20, 60), life: 1.6, size: 9, hue: 50, sat: 95, lum: 80, vr: 3, drag: 0.3 });
    G.favAdd('star');
  };

  S.tapFirefly = function (f) {
    f.flare = 1;
    G.audio.twinkle();
    G.burst(f.x, f.y, 55, 8, 60, { life: 0.7, size: 4 });
    G.favAdd('star');
  };

  S.tapSun = function () {
    G.audio.chime(G.randInt(5, 9), 1, 0.14);
    G.audio.boing();
    S.sunFace = 1;
    const x = S.sunX, y = S.sunY;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * G.TAU;
      G.spawn('spark', x + Math.cos(a) * 30, y + Math.sin(a) * 30, {
        vx: Math.cos(a) * 120, vy: Math.sin(a) * 120,
        life: 0.8, size: 6, hue: 45, sat: 95, lum: 70, drag: 1.5,
      });
    }
    G.spawn('ring', x, y, { size: 40, hue: 45, sat: 95, lum: 70, life: 0.7 });
    G.favAdd('sun');
  };

  S.update = function (dt) {
    S.waveT += dt;
    const W = S.W, H = S.H;
    const night = G.skyT;

    for (const c of S.clouds) {
      c.x += c.v * dt * (0.4 + c.s * 0.3);
      if (c.x > W + 220) c.x = -220;
      c.fx = c.x / W;
      if (c.puffed) {
        c.reform -= dt;
        if (c.reform <= 0) c.puffed = 0;
      }
      c.wob = Math.max(0, c.wob - dt * 2);
    }

    S.bubbleTimer -= dt;
    if (S.bubbleTimer <= 0 && S.bubbles.length < G.MAX_BUBBLES) {
      S.bubbleTimer = G.rand(0.7, 1.8) / G.favBoost('bubble');
      const p = S.pond;
      if (Math.random() < 0.6) {
        addBubble(p.cx + G.rand(-p.rx * 0.7, p.rx * 0.7), p.cy - 6, G.rand(12, 30));
      } else {
        const x = Math.random() * W;
        addBubble(x, hillFront(x) + G.rand(0, 20), G.rand(10, 24));
      }
    }

    for (let i = S.bubbles.length - 1; i >= 0; i--) {
      const b = S.bubbles[i];
      b.y += b.vy * dt;
      b.x += Math.sin(G.time * 1.4 + b.phase) * b.wob * dt;
      if (b.y < -40 || b.y < H * 0.02) {
        S.bubbles.splice(i, 1);
      }
    }

    S.fishTimer -= dt;
    if (S.fishTimer <= 0) {
      S.fishTimer = G.rand(4, 9);
      if (Math.random() < 0.7) jumpFish();
    }
    for (let i = S.fish.length - 1; i >= 0; i--) {
      const f = S.fish[i];
      f.t += dt;
      f.vy += 380 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.vy > 0 && f.y > S.pond.cy) {
        S.fish.splice(i, 1);
        addRipple(f.x, S.pond.cy, 40);
        G.audio.splash();
      }
    }

    for (let i = S.ripples.length - 1; i >= 0; i--) {
      const r = S.ripples[i];
      r.r += 60 * dt;
      r.a -= 1.4 * dt;
      if (r.a <= 0 || r.r > r.max) S.ripples.splice(i, 1);
    }

    for (const bf of S.butterflies) {
      bf.t += dt;
      bf.flap += dt * 14;
      const dx = bf.tx - bf.x, dy = bf.ty - bf.y;
      const d = Math.hypot(dx, dy);
      if (d < 20) {
        bf.tx = Math.random() * W;
        bf.ty = H * (0.2 + Math.random() * 0.5);
      } else {
        bf.x += (dx / d) * 40 * dt + Math.sin(bf.t * 3) * 20 * dt;
        bf.y += (dy / d) * 40 * dt + Math.cos(bf.t * 2.3) * 16 * dt;
      }
    }

    if (night > 0.55) {
      for (const f of S.fireflies) {
        f.phase += dt;
        f.flare = Math.max(0, f.flare - dt * 1.5);
        f.vx += G.rand(-20, 20) * dt;
        f.vy += G.rand(-16, 16) * dt;
        f.vx = G.clamp(f.vx, -26, 26);
        f.vy = G.clamp(f.vy, -20, 20);
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.x < -20) f.x = W + 20;
        if (f.x > W + 20) f.x = -20;
        if (f.y < H * 0.5) f.vy += 20 * dt;
        if (f.y > H) f.vy -= 30 * dt;
      }
    }

    S.birdTimer -= dt;
    if (S.birdTimer <= 0 && night < 0.4) {
      S.birdTimer = G.rand(7, 14);
      const dir = Math.random() < 0.5 ? 1 : -1;
      const y = H * G.rand(0.12, 0.3);
      const n = G.randInt(3, 6);
      for (let i = 0; i < n; i++) {
        S.birds.push({
          x: dir > 0 ? -30 - i * 26 : W + 30 + i * 26,
          y: y + i * 12 + G.rand(-6, 6),
          v: dir * G.rand(50, 70),
          flap: Math.random() * G.TAU,
        });
      }
    }
    for (let i = S.birds.length - 1; i >= 0; i--) {
      const b = S.birds[i];
      b.x += b.v * dt;
      b.flap += dt * 10;
      if (b.x < -80 || b.x > W + 80) S.birds.splice(i, 1);
    }

    S.shootTimer -= dt;
    if (S.shootTimer <= 0) {
      S.shootTimer = night > 0.6 ? G.rand(4, 9) : G.rand(12, 22);
      if (night > 0.5 || Math.random() < 0.3) {
        const x = Math.random() * W * 0.7;
        const y = H * G.rand(0.05, 0.25);
        G.spawn('spark', x, y, {
          vx: G.rand(180, 300), vy: G.rand(60, 120),
          life: 1.2, size: 5, hue: night > 0.5 ? 55 : 45, sat: 90, lum: 80, drag: 0,
        });
        if (night > 0.5) G.audio.twinkle();
      }
    }

    S.pollenTimer -= dt;
    if (S.pollenTimer <= 0) {
      S.pollenTimer = 0.25;
      if (night < 0.5) {
        G.spawn('spark', Math.random() * W, H * G.rand(0.5, 0.95), {
          vx: G.rand(-8, 8), vy: G.rand(-22, -8),
          life: G.rand(2, 4), size: G.rand(1.5, 3), hue: G.rand(40, 60), sat: 80, lum: 80, alpha: 0.5,
        });
      }
    }

    for (const f of S.flowers) {
      if (f.growth < 1) f.growth = Math.min(1, f.growth + dt * 1.4);
      f.wiggle = Math.max(0, f.wiggle - dt * 2.2);
    }

    S.sunFace = Math.max(0, S.sunFace - dt * 0.8);
    S.rainbow.shimmer += dt;
    if (S.rainbow.celebrate > 0) S.rainbow.celebrate -= dt;
  };

  S.sunPos = function () {
    const W = S.W, H = S.H;
    const t = G.skyT;
    const x = W * 0.82;
    const y = H * (0.16 + t * 0.5);
    return { x: x, y: y, r: Math.min(W, H) * 0.062 };
  };

  S.drawSky = function (ctx) {
    const W = S.W, H = S.H;
    const t = G.skyT;
    const dayTop = [210, 88, 70], dayMid = [199, 82, 80], dayHor = [45, 95, 82];
    const duskTop = [268, 55, 42], duskMid = [330, 72, 62], duskHor = [22, 95, 66];
    const nightTop = [234, 62, 10], nightMid = [230, 58, 18], nightHor = [222, 52, 26];
    let top, mid, hor;
    if (t < 0.5) {
      const k = t * 2;
      top = G.mixHsl(dayTop, duskTop, k);
      mid = G.mixHsl(dayMid, duskMid, k);
      hor = G.mixHsl(dayHor, duskHor, k);
    } else {
      const k = (t - 0.5) * 2;
      top = G.mixHsl(duskTop, nightTop, k);
      mid = G.mixHsl(duskMid, nightMid, k);
      hor = G.mixHsl(duskHor, nightHor, k);
    }
    const breathe = Math.sin(G.time * 0.1) * 2;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, G.hsl(top[0] + breathe, top[1], top[2]));
    grad.addColorStop(0.55, G.hsl(mid[0] + breathe, mid[1], mid[2]));
    grad.addColorStop(1, G.hsl(hor[0], hor[1], hor[2]));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  };

  S.drawStars = function (ctx) {
    const a = G.clamp((G.skyT - 0.55) / 0.35, 0, 1);
    if (a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const st of S.stars) {
      const tw = 0.5 + 0.5 * Math.sin(G.time * st.sp + st.phase);
      const x = st.fx * S.W, y = st.fy * S.H;
      ctx.globalAlpha = a * (0.35 + tw * 0.65);
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.arc(x, y, st.r * (0.7 + tw * 0.5), 0, G.TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  S.drawSunMoon = function (ctx) {
    const t = G.skyT;
    const sp = S.sunPos();
    S.sunX = sp.x; S.sunY = sp.y;
    const sunA = G.clamp(1 - (t - 0.45) / 0.3, 0, 1);
    if (sunA > 0) {
      ctx.save();
      ctx.globalAlpha = sunA;
      const glowR = sp.r * (3.2 + Math.sin(G.time * 0.7) * 0.15);
      const spr = G.glowSprite(48, 95, 70);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = sunA * 0.8;
      ctx.drawImage(spr, sp.x - glowR, sp.y - glowR, glowR * 2, glowR * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = sunA;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(G.time * 0.05);
      ctx.fillStyle = G.hsl(48, 95, 72, 0.5);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * G.TAU;
        const len = sp.r * (1.5 + 0.12 * Math.sin(G.time * 2 + i));
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.06) * sp.r * 1.05, Math.sin(a - 0.06) * sp.r * 1.05);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.lineTo(Math.cos(a + 0.06) * sp.r * 1.05, Math.sin(a + 0.06) * sp.r * 1.05);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      const cg = ctx.createRadialGradient(sp.x - sp.r * 0.3, sp.y - sp.r * 0.3, sp.r * 0.1, sp.x, sp.y, sp.r);
      cg.addColorStop(0, '#fff7d6');
      cg.addColorStop(0.7, '#ffdf6e');
      cg.addColorStop(1, '#ffc93c');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, G.TAU);
      ctx.fill();
      drawSunFace(ctx, sp.x, sp.y, sp.r, S.sunFace, sunA);
      ctx.restore();
    }

    const moonA = G.clamp((t - 0.5) / 0.3, 0, 1);
    if (moonA > 0) {
      const mx = S.W * 0.2, my = S.H * (0.5 - t * 0.32);
      const mr = Math.min(S.W, S.H) * 0.05;
      S.moonX = mx; S.moonY = my; S.moonR = mr;
      ctx.save();
      ctx.globalAlpha = moonA;
      const glowR = mr * 3;
      const spr = G.glowSprite(210, 60, 80);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = moonA * 0.5;
      ctx.drawImage(spr, mx - glowR, my - glowR, glowR * 2, glowR * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = moonA;
      const mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.2, mx, my, mr);
      mg.addColorStop(0, '#fdfff6');
      mg.addColorStop(1, '#d9e8f2');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, G.TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(180,200,215,0.5)';
      ctx.beginPath(); ctx.arc(mx + mr * 0.3, my - mr * 0.2, mr * 0.16, 0, G.TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(mx - mr * 0.25, my + mr * 0.3, mr * 0.12, 0, G.TAU); ctx.fill();
      drawMoonFace(ctx, mx, my, mr, moonA);
      ctx.restore();
    }
  };

  function drawSunFace(ctx, x, y, r, smile, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(180,120,20,0.85)';
    ctx.fillStyle = 'rgba(180,120,20,0.85)';
    ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.lineCap = 'round';
    const ey = y - r * 0.15;
    const ex = r * 0.34;
    const happy = 0.5 + smile * 0.5;
    ctx.beginPath();
    ctx.arc(x - ex, ey, r * 0.13, Math.PI * (0.15 + happy * 0.1), Math.PI * (0.85 + happy * 0.1));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + ex, ey, r * 0.13, Math.PI * (0.15 + happy * 0.1), Math.PI * (0.85 + happy * 0.1));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y + r * 0.12, r * (0.3 + smile * 0.15), Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,150,120,0.4)';
    ctx.beginPath(); ctx.arc(x - ex * 1.25, y + r * 0.18, r * 0.14, 0, G.TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + ex * 1.25, y + r * 0.18, r * 0.14, 0, G.TAU); ctx.fill();
    ctx.restore();
  }

  function drawMoonFace(ctx, x, y, r, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha * 0.8;
    ctx.strokeStyle = 'rgba(120,140,165,0.9)';
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.lineCap = 'round';
    const ey = y - r * 0.1;
    const ex = r * 0.32;
    ctx.beginPath();
    ctx.arc(x - ex, ey, r * 0.14, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + ex, ey, r * 0.14, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y + r * 0.25, r * 0.12, 0, Math.PI, false);
    ctx.stroke();
    ctx.restore();
  }

  function cloudShape(ctx, x, y, s, seed) {
    const lobes = [
      [0, 0, 34], [-30, 8, 24], [30, 8, 24], [-14, -14, 22], [16, -12, 20], [46, 12, 16], [-48, 12, 15],
    ];
    ctx.beginPath();
    for (let i = 0; i < lobes.length; i++) {
      const l = lobes[i];
      const wob = Math.sin(seed + i * 1.7) * 2;
      ctx.moveTo(x + (l[0] + l[2] + wob) * s, y + l[1] * s);
      ctx.arc(x + (l[0] + wob) * s, y + l[1] * s, (l[2] + wob) * s, 0, G.TAU);
    }
    ctx.fill();
  }

  S.drawClouds = function (ctx) {
    const night = G.skyT;
    for (const c of S.clouds) {
      const x = c.x, y = c.fy * S.H;
      c.y = y;
      const s = c.s * (Math.min(S.W, S.H) / 820) * (c.puffed ? Math.max(0.001, 1 - c.puffed * (1 - Math.min(1, c.reform / 1))) : 1);
      const alpha = c.puffed ? G.clamp(c.reform / 2, 0.15, 0.8) : 0.92;
      ctx.save();
      ctx.globalAlpha = alpha;
      const lit = G.lerp(100, 55, night);
      ctx.fillStyle = G.hsl(210, 30 + night * 20, lit, 1);
      cloudShape(ctx, x, y, s, c.seed);
      ctx.fillStyle = G.hsl(210, 40, G.lerp(88, 45, night), 0.5);
      ctx.save();
      ctx.translate(0, 6 * s);
      cloudShape(ctx, x, y, s * 0.92, c.seed + 3);
      ctx.restore();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  };

  S.drawRainbow = function (ctx) {
    const rb = S.rainbow;
    if (rb.segs <= 0) return;
    const W = S.W, H = S.H;
    const cx = W * 0.5;
    const cy = H * 0.78;
    const R = Math.min(W * 0.46, H * 0.62);
    const hues = [0, 28, 52, 130, 200, 230, 275];
    ctx.save();
    ctx.lineCap = 'round';
    const baseA = 0.22 + rb.segs * 0.075 + (rb.celebrate > 0 ? 0.15 : 0);
    for (let i = 0; i < rb.segs && i < 7; i++) {
      const r = R - i * (R * 0.045);
      const shim = 0.8 + 0.2 * Math.sin(rb.shimmer * 2 + i * 0.9);
      ctx.globalAlpha = G.clamp(baseA * shim, 0, 0.85);
      ctx.strokeStyle = G.hsl(hues[i], 92, 60);
      ctx.lineWidth = R * 0.042;
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI * 1.02, Math.PI * 1.98);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  function hillPath(ctx, yFn, W, H) {
    ctx.beginPath();
    ctx.moveTo(0, yFn(0));
    const step = Math.max(8, W / 90);
    for (let x = step; x <= W + step; x += step) {
      ctx.lineTo(x, yFn(x));
    }
    ctx.lineTo(W + step, H + 10);
    ctx.lineTo(0, H + 10);
    ctx.closePath();
  }

  S.drawHills = function (ctx) {
    const W = S.W, H = S.H;
    const night = G.skyT;
    const dark = 1 - night * 0.62;

    ctx.save();
    hillPath(ctx, hillBack, W, H);
    let g = ctx.createLinearGradient(0, H * 0.5, 0, H);
    g.addColorStop(0, G.hsl(140, 45, G.lerp(72, 30, night)));
    g.addColorStop(1, G.hsl(150, 40, G.lerp(58, 24, night)));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();

    ctx.save();
    hillPath(ctx, hillMid, W, H);
    g = ctx.createLinearGradient(0, H * 0.58, 0, H);
    g.addColorStop(0, G.hsl(125, 52, G.lerp(64, 26, night)));
    g.addColorStop(1, G.hsl(135, 48, G.lerp(50, 20, night)));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();

    ctx.save();
    hillPath(ctx, hillFront, W, H);
    g = ctx.createLinearGradient(0, H * 0.66, 0, H);
    g.addColorStop(0, G.hsl(112, 58, G.lerp(58, 22, night)));
    g.addColorStop(0.5, G.hsl(118, 55, G.lerp(48, 18, night)));
    g.addColorStop(1, G.hsl(125, 50, G.lerp(40, 15, night)));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = G.hsl(95, 60, G.lerp(68, 28, night), 0.6);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, hillFront(0));
    const step = Math.max(8, W / 90);
    for (let x = step; x <= W; x += step) ctx.lineTo(x, hillFront(x));
    ctx.stroke();
    ctx.restore();
  };

  S.drawPond = function (ctx) {
    const p = S.pond;
    const night = G.skyT;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(p.cx, p.cy, p.rx, p.ry, 0, 0, G.TAU);
    const g = ctx.createRadialGradient(p.cx, p.cy - p.ry * 0.3, p.rx * 0.1, p.cx, p.cy, p.rx);
    g.addColorStop(0, G.hsl(192, 85, G.lerp(72, 30, night)));
    g.addColorStop(0.7, G.hsl(200, 80, G.lerp(58, 24, night)));
    g.addColorStop(1, G.hsl(205, 75, G.lerp(48, 20, night)));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = G.hsl(205, 60, G.lerp(40, 16, night), 0.8);
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = G.hsl(190, 90, G.lerp(85, 45, night), 0.7);
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const yy = p.cy - p.ry * 0.4 + i * p.ry * 0.4;
      const off = Math.sin(S.waveT * 1.2 + i * 2) * p.rx * 0.08;
      ctx.beginPath();
      ctx.ellipse(p.cx + off, yy, p.rx * (0.5 - i * 0.12), p.ry * 0.12, 0, 0, Math.PI, false);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const r of S.ripples) {
      ctx.globalAlpha = Math.max(0, r.a) * 0.7;
      ctx.strokeStyle = G.hsl(190, 90, 85);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.4, 0, 0, G.TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const f of S.fish) {
      ctx.save();
      ctx.translate(f.x, f.y);
      const ang = Math.atan2(f.vy, f.vx);
      ctx.rotate(ang * 0.4);
      ctx.fillStyle = G.hsl(f.hue, 85, 65);
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7, 0, 0, G.TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-22, -7);
      ctx.lineTo(-22, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.arc(7, -2, 1.6, 0, G.TAU);
      ctx.fill();
      ctx.restore();
    }

    for (const rd of S.reeds) {
      const x = rd.fx * S.W;
      const baseY = hillFront(x) + 6;
      const h = rd.h * S.H;
      const sway = Math.sin(S.waveT * 1.3 + rd.phase) * 6;
      ctx.strokeStyle = G.hsl(120, 45, G.lerp(38, 16, night));
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + sway * 0.5, baseY - h * 0.6, x + sway, baseY - h);
      ctx.stroke();
      if (rd.head) {
        ctx.fillStyle = G.hsl(25, 55, G.lerp(38, 16, night));
        ctx.beginPath();
        ctx.ellipse(x + sway, baseY - h - 6, 4.5, 11, sway * 0.02, 0, G.TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  S.drawFlowers = function (ctx) {
    const night = G.skyT;
    const W = S.W, H = S.H;
    for (const f of S.flowers) {
      const x = f.fx * W;
      const gy = hillFront(x);
      const y = G.lerp(gy + 8, H * 0.985, f.t);
      f.x = x; f.y = y;
      const depth = 0.6 + f.t * 0.7;
      const size = 11 * f.scale * depth * (Math.min(W, H) / 820) * G.easeOut(f.growth);
      if (size < 0.5) continue;
      const sway = Math.sin(S.waveT * 1.6 + f.phase) * 0.08 + f.wiggle * Math.sin(G.time * 22) * 0.25;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(sway);
      ctx.strokeStyle = G.hsl(120, 50, G.lerp(40, 18, night));
      ctx.lineWidth = Math.max(1.5, size * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(size * 0.2, -size * 1.2, 0, -size * 2.1);
      ctx.stroke();
      ctx.fillStyle = G.hsl(120, 55, G.lerp(45, 20, night));
      ctx.beginPath();
      ctx.ellipse(size * 0.35, -size * 1.1, size * 0.4, size * 0.18, 0.5, 0, G.TAU);
      ctx.fill();
      const lit = G.lerp(68, 34, night);
      ctx.fillStyle = G.hsl(f.hue, 85, lit);
      for (let i = 0; i < f.petals; i++) {
        const a = (i / f.petals) * G.TAU + f.phase;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * size * 0.62, -size * 2.1 + Math.sin(a) * size * 0.62, size * 0.42, size * 0.3, a, 0, G.TAU);
        ctx.fill();
      }
      ctx.fillStyle = G.hsl(50, 95, G.lerp(70, 40, night));
      ctx.beginPath();
      ctx.arc(0, -size * 2.1, size * 0.34, 0, G.TAU);
      ctx.fill();
      ctx.restore();
    }
  };

  S.drawBirds = function (ctx) {
    const night = G.skyT;
    if (night > 0.5) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(60,70,90,0.7)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const b of S.birds) {
      const f = Math.sin(b.flap) * 5;
      ctx.beginPath();
      ctx.moveTo(b.x - 8, b.y - f);
      ctx.quadraticCurveTo(b.x, b.y + 3, b.x + 8, b.y - f);
      ctx.stroke();
    }
    ctx.restore();
  };

  S.drawButterflies = function (ctx) {
    const night = G.skyT;
    if (night > 0.7) return;
    ctx.save();
    ctx.globalAlpha = 1 - night;
    for (const bf of S.butterflies) {
      const flap = Math.abs(Math.sin(bf.flap));
      ctx.save();
      ctx.translate(bf.x, bf.y);
      ctx.fillStyle = G.hsl(bf.hue, 85, 65);
      ctx.save();
      ctx.scale(1, 0.6 + flap * 0.4);
      ctx.beginPath();
      ctx.ellipse(-6, 0, 6, 8, -0.4, 0, G.TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(6, 0, 6, 8, 0.4, 0, G.TAU);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(50,40,40,0.9)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 1.6, 5, 0, 0, G.TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  S.drawFireflies = function (ctx) {
    const a = G.clamp((G.skyT - 0.6) / 0.3, 0, 1);
    if (a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of S.fireflies) {
      const pulse = 0.5 + 0.5 * Math.sin(f.phase * 2.2);
      const glow = (0.35 + pulse * 0.65 + f.flare) * a;
      const r = 5 + f.flare * 8;
      const spr = G.glowSprite(55, 95, 65);
      ctx.globalAlpha = glow * 0.9;
      ctx.drawImage(spr, f.x - r * 2, f.y - r * 2, r * 4, r * 4);
      ctx.globalAlpha = glow;
      ctx.fillStyle = '#fffbc8';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 1.6 + f.flare, 0, G.TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  S.drawBubbles = function (ctx) {
    for (const b of S.bubbles) {
      const wob = 1 + Math.sin(G.time * 3 + b.phase) * 0.05;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(wob, 2 - wob);
      const g = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, b.r * 0.1, 0, 0, b.r);
      g.addColorStop(0, 'rgba(255,255,255,0.05)');
      g.addColorStop(0.75, G.hsl(b.hue, 80, 80, 0.12));
      g.addColorStop(0.92, G.hsl(b.hue, 90, 75, 0.4));
      g.addColorStop(1, G.hsl(b.hue + 40, 90, 70, 0.65));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, G.TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, b.r - 1, 0, G.TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.35, -b.r * 0.4, b.r * 0.18, b.r * 0.1, -0.6, 0, G.TAU);
      ctx.fill();
      ctx.restore();
    }
  };

  S.inPond = function (x, y) {
    const p = S.pond;
    const dx = (x - p.cx) / (p.rx + 24);
    const dy = (y - p.cy) / (p.ry + 24);
    return dx * dx + dy * dy <= 1;
  };

  S.hitBubble = function (x, y) {
    let best = null, bestD = 1e9;
    for (const b of S.bubbles) {
      const d = Math.hypot(x - b.x, y - b.y);
      if (d < b.r + 26 && d < bestD) { best = b; bestD = d; }
    }
    return best;
  };

  S.hitCloud = function (x, y) {
    for (const c of S.clouds) {
      if (c.puffed) continue;
      const cy = c.fy * S.H;
      const s = c.s * (Math.min(S.W, S.H) / 820);
      if (Math.abs(x - c.x) < 70 * s && Math.abs(y - cy) < 45 * s) return c;
    }
    return null;
  };

  S.hitFlower = function (x, y) {
    let best = null, bestD = 1e9;
    for (const f of S.flowers) {
      if (f.x === undefined) continue;
      const d = Math.hypot(x - f.x, y - (f.y - 14));
      if (d < 34 && d < bestD) { best = f; bestD = d; }
    }
    return best;
  };

  S.hitStar = function (x, y) {
    if (G.skyT < 0.6) return null;
    let best = null, bestD = 1e9;
    for (const st of S.stars) {
      const sx = st.fx * S.W, sy = st.fy * S.H;
      const d = Math.hypot(x - sx, y - sy);
      if (d < 30 && d < bestD) { best = st; bestD = d; }
    }
    return best;
  };

  S.hitFirefly = function (x, y) {
    if (G.skyT < 0.65) return null;
    let best = null, bestD = 1e9;
    for (const f of S.fireflies) {
      const d = Math.hypot(x - f.x, y - f.y);
      if (d < 34 && d < bestD) { best = f; bestD = d; }
    }
    return best;
  };

  S.hitSun = function (x, y) {
    if (G.skyT > 0.5 || S.sunX === undefined) return false;
    return Math.hypot(x - S.sunX, y - S.sunY) < Math.min(S.W, S.H) * 0.062 + 30;
  };

  S.addRainbowSeg = function () {
    if (S.rainbow.segs < 7) {
      S.rainbow.segs++;
      G.audio.gliss(true);
      const cx = S.W * 0.5, cy = S.H * 0.78;
      const R = Math.min(S.W * 0.46, S.H * 0.62) - (S.rainbow.segs - 1) * (R0() * 0.045);
      for (let i = 0; i < 16; i++) {
        const a = Math.PI * (1.05 + Math.random() * 0.9);
        G.spawn('spark', cx + Math.cos(a) * R, cy + Math.sin(a) * R, {
          vx: G.rand(-30, 30), vy: G.rand(-20, 20), life: G.rand(0.6, 1.2), size: G.rand(3, 6),
          hue: [0, 28, 52, 130, 200, 230, 275][S.rainbow.segs - 1], sat: 90, lum: 65,
        });
      }
      if (S.rainbow.segs === 7) {
        S.rainbow.celebrate = 4;
        G.audio.celebrate();
        return true;
      }
    }
    return false;
  };

  function R0() { return Math.min(S.W * 0.46, S.H * 0.62); }

  S.celebrate = function () {
    S.rainbow.celebrate = 4;
    G.audio.celebrate();
    const W = S.W, H = S.H;
    for (let i = 0; i < 5; i++) {
      const x = W * G.rand(0.15, 0.85);
      const y = H * G.rand(0.15, 0.4);
      const hue = G.rand(0, 360);
      setTimeout(function () {
        if (G.simulating) return;
        G.burst(x, y, hue, 26, 160, { life: 1.4, size: 5, grav: 60, drag: 0.8 });
        G.spawn('ring', x, y, { size: 30, hue: hue, sat: 90, lum: 70, life: 0.8 });
        G.audio.pop(0.8 + Math.random() * 0.6);
      }, i * 260);
    }
  };
})();