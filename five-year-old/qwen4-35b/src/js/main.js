'use strict';
(function () {
  const G = window.G;
  let canvas, ctx;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    G.scene.layout(w, h);
    G.W = w; G.H = h;
  }

  function hintUpdate(dt) {
    if (G.ended) { G.hintTimer = 0; return; }
    const idle = G.time - G.lastInput;
    if (idle > G.HINT_DELAY) {
      G.hintTimer += dt;
      if (G.hintTimer > 3.4) {
        G.hintTimer = 0;
        fireHint(idle > 13 ? 2 : 1);
      }
    } else {
      G.hintTimer = 0;
    }
  }

  function fireHint(lvl) {
    const W = G.scene.W, H = G.scene.H;
    const u = G.unicorns && G.unicorns[0];
    if (u) u.walkTo(W * 0.5);
    G.scene.addBubble(W * 0.5 + G.rand(-50, 50), H * 0.72, G.rand(24, 36));
    G.burst(W * 0.5, H * 0.52, G.rand(0, 360), 12, 90, { life: 1.1, size: 4.5 });
    G.spawn('ring', W * 0.5, H * 0.52, { size: 20, hue: G.rand(0, 360), sat: 85, lum: 72, life: 0.8 });
    if (lvl >= 2) {
      G.audio.neigh();
      G.spawn('spark', W * 0.15, H * 0.12, { vx: 240, vy: 90, life: 1.3, size: 7, hue: 50, sat: 90, lum: 82 });
      G.scene.addBubble(W * 0.35, H * 0.75, G.rand(18, 28));
      G.scene.addBubble(W * 0.65, H * 0.75, G.rand(18, 28));
    } else {
      G.audio.chime(G.randInt(5, 9), 1, 0.07);
    }
  }

  G.step = function (dt) {
    G.time += dt;
    G.frame++;
    G.playTime += dt;

    if (G.playTime > G.WIND_START) {
      G.skyTarget = G.clamp((G.playTime - G.WIND_START) / G.WIND_DUR, 0, 1);
    } else {
      G.skyTarget = 0;
    }
    G.skyT += (G.skyTarget - G.skyT) * Math.min(1, dt * 0.7);

    if (!G.ended && G.skyT > 0.8) {
      G.ended = true;
      G.unicornMod.sleep();
      G.audio.lullabyNote(0);
      G.audio.lullabyNote(2);
    }

    G.scene.update(dt);
    G.unicornMod.update(dt);
    G.updateParts(dt);
    G.audio.music(dt, G.skyT > 0.5);
    if (G.ended && Math.random() < dt * 0.25) {
      G.audio.lullabyNote(Math.floor(G.time) % 15);
    }
    hintUpdate(dt);
    if (G.filmMode) G.film.update(dt);
    G.parent.update();
  };

  function drawVignette(ctx, W, H) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(20,10,40,' + (0.10 + G.skyT * 0.16) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function render() {
    const W = G.scene.W, H = G.scene.H;
    ctx.clearRect(0, 0, W, H);
    G.scene.drawSky(ctx);
    G.scene.drawStars(ctx);
    G.scene.drawSunMoon(ctx);
    G.scene.drawClouds(ctx);
    G.scene.drawRainbow(ctx);
    G.scene.drawHills(ctx);
    G.scene.drawPond(ctx);
    G.scene.drawFlowers(ctx);
    G.scene.drawBirds(ctx);
    G.scene.drawButterflies(ctx);
    G.scene.drawFireflies(ctx);
    G.unicornMod.draw(ctx);
    G.scene.drawBubbles(ctx);
    G.drawParts(ctx, W, H);
    drawVignette(ctx, W, H);
  }

  let lastT = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (!lastT) lastT = now;
    let dt = (now - lastT) / 1000;
    lastT = now;
    if (dt > 0.1) dt = 0.1;
    if (dt <= 0) return;
    if (G.simulating) return;
    if (document.hidden) return;
    try {
      G.step(dt);
      render();
    } catch (e) {
      if (!G._errCount) G._errCount = 0;
      G._errCount++;
      if (G._errCount < 4 && window.console) console.error('game error', e);
    }
  }

  G.newDay = function () {
    G.skyT = 0;
    G.skyTarget = 0;
    G.playTime = 0;
    G.ended = false;
    G.endT = 0;
    for (const u of G.unicorns) { u.setState('idle', 2); u.eyeOpen = 1; }
    for (const b of G.babyUnicorns) { b.setState('idle', 2); b.eyeOpen = 1; }
    G.audio.gliss(true);
    G.lastInput = G.time;
  };

  function boot() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
    G.scene.reset();
    G.unicornMod.init();
    G.input.attach(canvas);
    G.parent.init();
    G.loadFav();

    const params = new URLSearchParams(location.search);
    const filmParam = params.get('film');
    if (filmParam === '1' || filmParam === 'true') {
      G.filmMode = true;
      G.film.init();
      G.audio.init();
      G.audio.resume();
      let tries = 0;
      const rt = setInterval(function () {
        G.audio.resume();
        tries++;
        if (tries > 12 || G.audio.ready()) clearInterval(rt);
      }, 300);
    }

    G.booted = true;
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();