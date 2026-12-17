'use strict';
(function () {
  const G = window.G;
  const U = (G.unicornMod = {});

  function makeUnicorn(opts) {
    const u = {
      x: opts.x,
      scale: opts.scale || 1,
      baby: !!opts.baby,
      facing: 1,
      state: 'idle',
      t: 0,
      dur: 0,
      targetX: opts.x,
      legPhase: Math.random() * 10,
      blink: 0,
      blinkTimer: G.rand(2, 5),
      tailPhase: Math.random() * 10,
      hueShift: Math.random() * 360,
      y: 0,
      jumpY: 0,
      rot: 0,
      crouch: 0,
      fartT: 0,
      eyeOpen: 1,
      followTarget: null,
      vx: 0,
    };

    function setState(name, dur) {
      u.state = name;
      u.t = 0;
      u.dur = dur || 1;
      if (name === 'flip') { u.jumpY = 0; u.rot = 0; }
      if (name === 'fart') { u.fartT = 0; u.crouch = 0; }
      if (name === 'giggle') { }
    }
    u.setState = setState;

    function groundY() {
      return G.scene.groundY(u.x) - 4;
    }

    function doFart(big) {
      setState('fart', big ? 1.1 : 0.8);
      const kind = Math.floor(Math.random() * 5);
      G.audio.fart(kind);
      const sc = u.scale * (Math.min(G.scene.W, G.scene.H) / 820);
      const rearX = u.x - u.facing * 42 * sc;
      const rearY = groundY() - 28 * sc;
      const n = big ? 14 : 8;
      for (let i = 0; i < n; i++) {
        G.spawn('fart', rearX + G.rand(-8, 8), rearY + G.rand(-8, 8), {
          vx: -u.facing * G.rand(20, 70) + G.rand(-20, 20),
          vy: G.rand(-40, -5),
          life: G.rand(0.7, 1.4),
          size: G.rand(10, 22) * (big ? 1.4 : 1),
          hue: G.pick([95, 110, 75, 280, 60]),
          sat: 60, lum: 55,
          drag: 1.2,
        });
      }
      for (let i = 0; i < (big ? 10 : 5); i++) {
        G.spawn('spark', rearX, rearY, {
          vx: -u.facing * G.rand(40, 120), vy: G.rand(-60, 10),
          life: G.rand(0.5, 1), size: G.rand(3, 6),
          hue: G.rand(0, 360), sat: 90, lum: 65, drag: 1,
        });
      }
      G.spawn('ring', rearX, rearY, { size: 16 * (big ? 1.6 : 1), hue: 100, sat: 70, lum: 60, life: 0.6 });
      G.favAdd('fart');
      G.favAdd('unicorn');
    }

    function doFlip() {
      setState('flip', 0.9);
      G.audio.neigh();
      G.audio.giggle();
      G.favAdd('unicorn');
    }

    function doGiggle() {
      setState('giggle', 0.8);
      G.audio.giggle();
      const sc = u.scale * (Math.min(G.scene.W, G.scene.H) / 820);
      for (let i = 0; i < 3; i++) {
        G.spawn('heart', u.x + u.facing * 30 * sc + G.rand(-10, 10), groundY() - 90 * sc, {
          vy: G.rand(-60, -30), vx: G.rand(-15, 15),
          life: G.rand(1, 1.6), size: G.rand(7, 12), hue: G.pick([340, 350, 320]), sat: 85, lum: 70, drag: 0.3,
        });
      }
      G.favAdd('unicorn');
    }

    function doHop() {
      setState('hop', 0.5);
      G.audio.boing();
      G.favAdd('unicorn');
    }

    u.tap = function (x, y) {
      const sc = u.scale * (Math.min(G.scene.W, G.scene.H) / 820);
      const cx = u.x, cy = groundY() - 55 * sc;
      const d = Math.hypot(x - cx, (y - cy) * 0.8);
      if (d > 85 * sc) return false;
      const rear = (x - u.x) * u.facing < -6 * sc;
      if (u.state === 'sleep') {
        u.eyeOpen = 0.5;
        G.audio.chime(G.randInt(7, 10), 1, 0.08);
        G.burst(x, y, 210, 6, 50, { life: 0.6, size: 3 });
        G.favAdd('unicorn');
        return true;
      }
      if (rear || Math.random() < 0.34) {
        doFart(!u.baby);
      } else {
        const r = Math.random();
        if (r < 0.3) doFlip();
        else if (r < 0.6) doGiggle();
        else if (r < 0.8) doHop();
        else {
          G.audio.neigh();
          G.favAdd('unicorn');
          const sc2 = sc;
          for (let i = 0; i < 8; i++) {
            G.spawn('spark', u.x + u.facing * 55 * sc2, groundY() - 95 * sc2, {
              vx: G.rand(-40, 40), vy: G.rand(-70, -10), life: G.rand(0.5, 1), size: G.rand(3, 5),
              hue: G.rand(180, 280), sat: 85, lum: 70, drag: 1,
            });
          }
        }
      }
      return true;
    };

    u.walkTo = function (x) {
      if (u.state === 'sleep' || u.state === 'flip' || u.state === 'fart') return;
      u.targetX = G.clamp(x, 60, G.scene.W - 60);
      if (u.state !== 'walk') setState('walk', 99);
    };

    u.follow = function (x) {
      if (u.state === 'sleep') return;
      u.followTarget = x;
      if (u.state !== 'walk' && u.state !== 'follow') setState('follow', 99);
    };

    u.sleep = function () {
      if (u.state === 'sleep') return;
      setState('sleep', 99);
      u.rot = 0;
      u.jumpY = 0;
      u.crouch = 0;
      u.targetX = u.x;
    };

    u.update = function (dt) {
      u.t += dt;
      u.tailPhase += dt * 2;
      u.hueShift += dt * 12;
      u.blinkTimer -= dt;
      if (u.blinkTimer <= 0) {
        u.blink = 0.18;
        u.blinkTimer = G.rand(2.5, 6);
      }
      u.blink = Math.max(0, u.blink - dt);
      u.eyeOpen = G.lerp(u.eyeOpen, u.state === 'sleep' ? 0 : 1, dt * 3);

      const sc = u.scale * (Math.min(G.scene.W, G.scene.H) / 820);
      const speed = (u.baby ? 90 : 70) * sc * 60 * dt;

      if (u.state === 'walk' || u.state === 'follow') {
        let tx = u.targetX;
        if (u.state === 'follow' && u.followTarget !== null) tx = u.followTarget;
        const dx = tx - u.x;
        if (Math.abs(dx) > 8) {
          u.facing = dx > 0 ? 1 : -1;
          u.x += Math.sign(dx) * Math.min(Math.abs(dx), speed);
          u.legPhase += dt * 10;
        } else {
          if (u.state === 'follow') { setState('idle', 1); u.followTarget = null; }
          else if (u.t > G.rand(2, 5)) {
            if (Math.random() < 0.6) u.walkTo(u.x + G.rand(-200, 200));
            else setState('idle', G.rand(1, 3));
          }
        }
      } else if (u.state === 'idle') {
        u.legPhase += dt * 2;
        if (u.t > u.dur) {
          if (Math.random() < 0.5) u.walkTo(u.x + G.rand(-250, 250));
          else setState('idle', G.rand(1.5, 4));
        }
      } else if (u.state === 'flip') {
        const p = G.clamp(u.t / u.dur, 0, 1);
        u.jumpY = -Math.sin(p * Math.PI) * 90 * sc;
        u.rot = p * G.TAU * u.facing;
        if (p >= 1) { setState('idle', 1); u.jumpY = 0; u.rot = 0; }
      } else if (u.state === 'hop') {
        const p = G.clamp(u.t / u.dur, 0, 1);
        u.jumpY = -Math.sin(p * Math.PI) * 45 * sc;
        if (p >= 1) { setState('idle', 1); u.jumpY = 0; }
      } else if (u.state === 'fart') {
        const p = G.clamp(u.t / u.dur, 0, 1);
        u.crouch = Math.sin(p * Math.PI);
        u.fartT += dt;
        if (u.fartT < 0.5 && Math.random() < 0.5) {
          const rearX = u.x - u.facing * 42 * sc;
          const rearY = groundY() - 26 * sc;
          G.spawn('fart', rearX, rearY, {
            vx: -u.facing * G.rand(10, 40), vy: G.rand(-30, 0),
            life: G.rand(0.5, 1), size: G.rand(8, 16), hue: G.pick([95, 110, 280]), sat: 60, lum: 55, drag: 1.2,
          });
        }
        if (p >= 1) { setState('idle', 1); u.crouch = 0; }
      } else if (u.state === 'giggle') {
        if (u.t > u.dur) setState('idle', 1);
      } else if (u.state === 'sleep') {
        if (Math.random() < dt * 0.5) {
          const sc2 = sc;
          G.spawn('spark', u.x + u.facing * 40 * sc2, groundY() - 40 * sc2, {
            vx: G.rand(-5, 5), vy: G.rand(-25, -12), life: G.rand(1.5, 2.5), size: G.rand(2, 4),
            hue: 210, sat: 60, lum: 80, alpha: 0.6,
          });
        }
      }

      u.x = G.clamp(u.x, 40, G.scene.W - 40);
      u.y = groundY();
    };

    u.draw = function (ctx) {
      const sc = u.scale * (Math.min(G.scene.W, G.scene.H) / 820);
      const night = G.skyT;
      const x = u.x, y = u.y + u.jumpY;
      const crouch = u.crouch * 8 * sc;
      const breathe = u.state === 'sleep' ? 1 + Math.sin(G.time * 1.2) * 0.03 : 1;
      const giggleWob = u.state === 'giggle' ? Math.sin(G.time * 30) * 0.06 : 0;
      const rest = u.state === 'sleep' ? 1 : 0;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(u.facing * sc, sc);
      ctx.rotate(u.rot * u.facing);
      ctx.scale(1, breathe);
      ctx.rotate(giggleWob);

      const bodyLight = G.lerp(97, 62, night);
      const bodyCol = G.hsl(40, 30, bodyLight);
      const bodyShade = G.hsl(230, 25, G.lerp(88, 50, night));

      ctx.save();
      ctx.translate(0, crouch);

      if (rest) {
        ctx.strokeStyle = bodyShade;
        ctx.lineCap = 'round';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(-24, -26);
        ctx.quadraticCurveTo(-34, -12, -16, -8);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(24, -26);
        ctx.quadraticCurveTo(34, -12, 16, -8);
        ctx.stroke();
        ctx.fillStyle = G.hsl(230, 20, G.lerp(70, 40, night));
        ctx.beginPath(); ctx.ellipse(-16, -8, 6, 4, 0, 0, G.TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(16, -8, 6, 4, 0, 0, G.TAU); ctx.fill();
      } else {
        const legSwing = (u.state === 'walk' || u.state === 'follow') ? Math.sin(u.legPhase) * 10 : 0;
        const legSwing2 = (u.state === 'walk' || u.state === 'follow') ? Math.sin(u.legPhase + Math.PI) * 10 : 0;
        ctx.strokeStyle = bodyShade;
        ctx.lineCap = 'round';
        ctx.lineWidth = 9;
        const legs = [[-30, legSwing2], [-14, legSwing], [14, legSwing], [30, legSwing2]];
        for (const lg of legs) {
          ctx.beginPath();
          ctx.moveTo(lg[0], -28);
          ctx.quadraticCurveTo(lg[0] + lg[1] * 0.4, -14, lg[0] + lg[1], -2);
          ctx.stroke();
          ctx.fillStyle = G.hsl(230, 20, G.lerp(70, 40, night));
          ctx.beginPath();
          ctx.ellipse(lg[0] + lg[1], -2, 6, 4, 0, 0, G.TAU);
          ctx.fill();
        }
      }

      ctx.save();
      if (rest) ctx.translate(0, 12);
      drawTail(ctx, u, night);

      const bg = ctx.createLinearGradient(0, -70, 0, -20);
      bg.addColorStop(0, bodyCol);
      bg.addColorStop(1, bodyShade);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(0, -45, 46, 30, 0, 0, G.TAU);
      ctx.fill();

      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.ellipse(30, -62, 22, 26, -0.5, 0, G.TAU);
      ctx.fill();

      drawMane(ctx, u, night);

      const headX = 52, headY = -92;
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.ellipse(headX, headY, 21, 19, 0.2, 0, G.TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(headX + 15, headY + 8, 12, 9, 0.3, 0, G.TAU);
      ctx.fill();

      ctx.fillStyle = bodyShade;
      ctx.beginPath();
      ctx.moveTo(headX - 8, headY - 16);
      ctx.quadraticCurveTo(headX - 4, headY - 30, headX + 2, headY - 18);
      ctx.closePath();
      ctx.fill();

      drawHorn(ctx, u, night, headX, headY);

      const eyeX = headX + 4, eyeY = headY - 2;
      const open = u.eyeOpen * (u.blink > 0 ? 0.1 : 1);
      if (open > 0.15) {
        ctx.fillStyle = G.hsl(230, 45, G.lerp(25, 15, night));
        ctx.beginPath();
        ctx.ellipse(eyeX, eyeY, 4.5, 5.5 * open, 0, 0, G.TAU);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(eyeX + 1.5, eyeY - 2 * open, 1.6, 0, G.TAU);
        ctx.fill();
      } else {
        ctx.strokeStyle = G.hsl(230, 40, G.lerp(30, 18, night));
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(eyeX, eyeY, 4.5, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(255,140,160,0.5)';
      ctx.beginPath();
      ctx.ellipse(headX + 10, headY + 4, 4, 2.6, 0, 0, G.TAU);
      ctx.fill();

      ctx.fillStyle = G.hsl(230, 20, G.lerp(60, 35, night));
      ctx.beginPath();
      ctx.arc(headX + 22, headY + 8, 1.3, 0, G.TAU);
      ctx.fill();

      ctx.restore();
      ctx.restore();
      ctx.restore();

      if (Math.random() < 0.02) {
        const hx = x + u.facing * 60 * sc, hy = y - 120 * sc;
        G.spawn('spark', hx, hy, { vx: G.rand(-8, 8), vy: G.rand(-16, -4), life: G.rand(0.8, 1.6), size: G.rand(2, 4), hue: u.hueShift % 360, sat: 90, lum: 75, alpha: 0.7 });
      }
    };

    return u;
  }

  function drawMane(ctx, u, night) {
    const strands = 5;
    for (let i = 0; i < strands; i++) {
      const t = i / (strands - 1);
      const hue = (u.hueShift + i * 40) % 360;
      ctx.strokeStyle = G.hsl(hue, 85, G.lerp(65, 45, night), 0.9);
      ctx.lineWidth = 7 - i * 0.6;
      ctx.lineCap = 'round';
      const sway = Math.sin(u.tailPhase + i * 0.8) * 4;
      ctx.beginPath();
      ctx.moveTo(44 - i * 3, -100 + i * 4);
      ctx.quadraticCurveTo(30 - i * 4 + sway, -80 + i * 6, 22 - i * 5 + sway, -58 + i * 7);
      ctx.stroke();
    }
  }

  function drawTail(ctx, u, night) {
    const sway = Math.sin(u.tailPhase) * 8;
    const up = u.state === 'fart' ? -18 : 0;
    for (let i = 0; i < 4; i++) {
      const hue = (u.hueShift + 120 + i * 45) % 360;
      ctx.strokeStyle = G.hsl(hue, 85, G.lerp(65, 45, night), 0.9);
      ctx.lineWidth = 8 - i;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-42, -50 + i * 3);
      ctx.quadraticCurveTo(-62 + sway * 0.4, -40 + i * 6 + up * 0.5, -66 + sway, -20 + i * 8 + up);
      ctx.stroke();
    }
  }

  function drawHorn(ctx, u, night, hx, hy) {
    ctx.save();
    const glow = G.glowSprite(50, 95, 70);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(G.time * 3);
    ctx.drawImage(glow, hx - 6 - 14, hy - 34 - 14, 28, 28);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    const grad = ctx.createLinearGradient(hx, hy - 34, hx, hy - 12);
    grad.addColorStop(0, '#fff3b0');
    grad.addColorStop(1, '#f5b301');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(hx - 4, hy - 14);
    ctx.lineTo(hx + 1, hy - 36);
    ctx.lineTo(hx + 5, hy - 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,140,0,0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const yy = hy - 16 - i * 6;
      ctx.beginPath();
      ctx.moveTo(hx - 3 + i, yy);
      ctx.lineTo(hx + 4 - i, yy - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  U.init = function () {
    G.unicorns = [];
    G.unicorns.push(makeUnicorn({ x: G.scene.W * 0.55, scale: 1 }));
    G.babyUnicorns = [];
  };

  U.addBaby = function () {
    if (G.babyUnicorns.length >= 2) return;
    const main = G.unicorns[0];
    G.babyUnicorns.push(makeUnicorn({
      x: main.x + G.rand(-60, 60),
      scale: 0.45,
      baby: true,
    }));
    G.audio.giggle();
    G.burst(main.x, main.y - 60, G.rand(0, 360), 20, 120, { life: 1, size: 5 });
  };

  U.update = function (dt) {
    for (const u of G.unicorns) u.update(dt);
    const main = G.unicorns[0];
    for (let i = 0; i < G.babyUnicorns.length; i++) {
      const b = G.babyUnicorns[i];
      const tx = main.x + (i === 0 ? -70 : 70);
      if (b.state !== 'sleep' && Math.abs(b.x - tx) > 30) b.walkTo(tx);
      b.update(dt);
    }
  };

  U.draw = function (ctx) {
    for (const b of G.babyUnicorns) b.draw(ctx);
    for (const u of G.unicorns) u.draw(ctx);
  };

  U.hit = function (x, y) {
    for (const b of G.babyUnicorns) {
      if (b.tap(x, y)) return true;
    }
    for (const u of G.unicorns) {
      if (u.tap(x, y)) return true;
    }
    return false;
  };

  U.walkTo = function (x) {
    if (G.unicorns[0]) G.unicorns[0].walkTo(x);
  };

  U.follow = function (x) {
    if (G.unicorns[0]) G.unicorns[0].follow(x);
  };

  U.sleep = function () {
    if (G.unicorns[0]) G.unicorns[0].sleep();
    for (const b of G.babyUnicorns) b.sleep();
  };
})();