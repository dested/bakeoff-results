'use strict';
(function () {
  const G = (window.G = window.G || {});

  G.TAU = Math.PI * 2;
  G.MAX_PARTS = 1100;
  G.MAX_BUBBLES = 40;
  G.MAX_FLOWERS = 260;
  G.reactions = 0;
  G.simulating = false;
  G.filmMode = false;
  G.time = 0;
  G.frame = 0;
  G.skyT = 0;
  G.skyTarget = 0;
  G.playTime = 0;
  G.activeSince = 0;
  G.lastInput = 0;
  G.hintLevel = 0;
  G.hintTimer = 0;
  G.ended = false;
  G.endT = 0;
  G.soundOn = true;
  G.volume = 0.8;
  G.filmT = 0;
  G.parentOpen = false;
  G.booted = false;
  G.WIND_START = 840;
  G.WIND_DUR = 190;
  G.HINT_DELAY = 4.5;

  G.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  G.lerp = function (a, b, t) { return a + (b - a) * t; };
  G.rand = function (a, b) { return a + Math.random() * (b - a); };
  G.randInt = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  G.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  G.easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  G.easeInOut = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  G.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  G.hsl = function (h, s, l, a) {
    h = ((h % 360) + 360) % 360;
    return 'hsla(' + h.toFixed(1) + ',' + s.toFixed(1) + '%,' + l.toFixed(1) + '%,' + (a === undefined ? 1 : a) + ')';
  };

  G.mixHsl = function (c1, c2, t) {
    let dh = c2[0] - c1[0];
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;
    return [c1[0] + dh * t, G.lerp(c1[1], c2[1], t), G.lerp(c1[2], c2[2], t)];
  };

  const glowCache = new Map();
  G.glowSprite = function (hue, sat, light) {
    const key = Math.round(hue / 12) * 12 + '|' + Math.round(sat / 10) * 10 + '|' + Math.round(light / 10) * 10;
    let c = glowCache.get(key);
    if (c) return c;
    const size = 64;
    c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, G.hsl(hue, sat, Math.min(97, light + 25), 1));
    grad.addColorStop(0.35, G.hsl(hue, sat, light, 0.55));
    grad.addColorStop(1, G.hsl(hue, sat, light, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    glowCache.set(key, c);
    return c;
  };

  G.parts = new Array(G.MAX_PARTS);
  for (let i = 0; i < G.MAX_PARTS; i++) {
    G.parts[i] = { alive: false, type: 'spark', x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 4, hue: 200, sat: 90, lum: 65, alpha: 1, rot: 0, vr: 0, grav: 0, drag: 0, wobble: 0, phase: 0, data: 0 };
  }
  G.partCursor = 0;

  G.spawn = function (type, x, y, opts) {
    const p = G.parts[G.partCursor];
    G.partCursor = (G.partCursor + 1) % G.MAX_PARTS;
    p.alive = true;
    p.type = type;
    p.x = x; p.y = y;
    p.vx = opts.vx || 0; p.vy = opts.vy || 0;
    p.max = p.life = opts.life || 1;
    p.size = opts.size || 4;
    p.hue = opts.hue === undefined ? 200 : opts.hue;
    p.sat = opts.sat === undefined ? 90 : opts.sat;
    p.lum = opts.lum === undefined ? 65 : opts.lum;
    p.alpha = opts.alpha === undefined ? 1 : opts.alpha;
    p.rot = opts.rot || 0;
    p.vr = opts.vr || 0;
    p.grav = opts.grav || 0;
    p.drag = opts.drag === undefined ? 0 : opts.drag;
    p.wobble = opts.wobble || 0;
    p.phase = Math.random() * G.TAU;
    p.data = opts.data || 0;
    return p;
  };

  G.burst = function (x, y, hue, count, speed, opts) {
    opts = opts || {};
    for (let i = 0; i < count; i++) {
      const a = Math.random() * G.TAU;
      const s = speed * (0.4 + Math.random() * 0.8);
      G.spawn(opts.type || 'spark', x, y, {
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - (opts.up || 0),
        life: (opts.life || 0.9) * (0.6 + Math.random() * 0.7),
        size: (opts.size || 5) * (0.5 + Math.random()),
        hue: hue + (opts.hueSpread ? (Math.random() - 0.5) * opts.hueSpread : (Math.random() - 0.5) * 24),
        sat: opts.sat === undefined ? 95 : opts.sat,
        lum: opts.lum === undefined ? 68 : opts.lum,
        grav: opts.grav || 0,
        drag: opts.drag === undefined ? 1.6 : opts.drag,
        type: opts.type,
      });
    }
  };

  G.updateParts = function (dt) {
    const parts = G.parts;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.vy += p.grav * dt;
      if (p.drag) {
        const d = Math.max(0, 1 - p.drag * dt);
        p.vx *= d; p.vy *= d;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.wobble) p.x += Math.sin(G.time * 3 + p.phase) * p.wobble * dt;
    }
  };

  G.drawParts = function (ctx, W, H) {
    const parts = G.parts;
    ctx.save();
    for (let pass = 0; pass < 2; pass++) {
      const additive = pass === 0;
      ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (!p.alive) continue;
        const isAdd = p.type === 'spark' || p.type === 'glow' || p.type === 'star' || p.type === 'firefly' || p.type === 'heart';
        if (isAdd !== additive) continue;
        const t = p.life / p.max;
        const a = p.alpha * (t < 0.25 ? t / 0.25 : 1);
        if (p.type === 'spark' || p.type === 'glow' || p.type === 'firefly') {
          const s = p.size * (0.5 + t * 0.8);
          const spr = G.glowSprite(p.hue, p.sat, p.lum);
          ctx.globalAlpha = a;
          ctx.drawImage(spr, p.x - s, p.y - s, s * 2, s * 2);
        } else if (p.type === 'star') {
          ctx.globalAlpha = a;
          ctx.fillStyle = G.hsl(p.hue, p.sat, Math.min(95, p.lum + 20));
          drawStarShape(ctx, p.x, p.y, p.size * (0.6 + t * 0.6), p.rot);
        } else if (p.type === 'petal') {
          ctx.globalAlpha = a * 0.95;
          ctx.fillStyle = G.hsl(p.hue, p.sat, p.lum);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, G.TAU);
          ctx.fill();
          ctx.restore();
        } else if (p.type === 'ring') {
          const r = p.size * (1.6 - t) * 2.2;
          ctx.globalAlpha = a * 0.8;
          ctx.strokeStyle = G.hsl(p.hue, p.sat, p.lum + 15);
          ctx.lineWidth = Math.max(1.5, p.size * 0.22 * t);
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, G.TAU);
          ctx.stroke();
        } else if (p.type === 'fart') {
          const r = p.size * (1.4 - t * 0.4) * (1 + 0.15 * Math.sin(G.time * 9 + p.phase));
          ctx.globalAlpha = a * 0.5;
          const spr = G.glowSprite(p.hue, 65, 55);
          ctx.drawImage(spr, p.x - r, p.y - r, r * 2, r * 2);
        } else if (p.type === 'heart') {
          ctx.globalAlpha = a;
          ctx.fillStyle = G.hsl(p.hue, p.sat, p.lum);
          drawHeart(ctx, p.x, p.y, p.size * (0.7 + t * 0.5));
        } else if (p.type === 'droplet') {
          ctx.globalAlpha = a;
          ctx.fillStyle = G.hsl(p.hue, p.sat, p.lum + 15);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * t, 0, G.TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  function drawStarShape(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * G.TAU;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.32, Math.sin(a + Math.PI / 4) * r * 0.32);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHeart(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s, -s * 0.45, -s * 0.45, -s, 0, -s * 0.35);
    ctx.bezierCurveTo(s * 0.45, -s, s, -s * 0.45, 0, s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  G.reaction = function () { G.reactions++; };

  G.fav = { counts: {}, total: 0, top: null };
  G.favAdd = function (kind, n) {
    n = n || 1;
    G.fav.counts[kind] = (G.fav.counts[kind] || 0) + n;
    G.fav.total += n;
    let best = null, bestN = 0;
    for (const k in G.fav.counts) {
      if (G.fav.counts[k] > bestN) { bestN = G.fav.counts[k]; best = k; }
    }
    G.fav.top = bestN >= 8 ? best : null;
    G.saveFav();
  };
  G.saveFav = function () {
    if (G.simulating) return;
    try {
      localStorage.setItem('magicmeadow.v1', JSON.stringify({ counts: G.fav.counts, top: G.fav.top }));
    } catch (e) {}
  };
  G.loadFav = function () {
    try {
      const raw = localStorage.getItem('magicmeadow.v1');
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.counts) {
          G.fav.counts = d.counts;
          G.fav.total = 0;
          for (const k in d.counts) G.fav.total += d.counts[k];
          G.fav.top = d.top || null;
        }
      }
    } catch (e) {}
  };
  G.clearFav = function () {
    G.fav.counts = {};
    G.fav.total = 0;
    G.fav.top = null;
    try { localStorage.removeItem('magicmeadow.v1'); } catch (e) {}
  };

  G.favBoost = function (kind) {
    if (!G.fav.top) return 1;
    if (G.fav.top === kind) return 1.8;
    return 1;
  };
})();