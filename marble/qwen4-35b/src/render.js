import { clamp, lerp, R, GRAV, JUMP, APEX, BEAT, VMAX, makeRng } from './core.js';

const PAL = {
  skyTop: '#f7ecd8',
  skyMid: '#f1d9b8',
  skyLow: '#e6b78e',
  skyLow2: '#d59a71',
  sun: '#fff8e8',
  duneFar: '#ddc1a4',
  duneMid: '#c69a79',
  duneNear: '#a8836b',
  slabTop: '#fbf3e4',
  slabLip: '#efd9bd',
  slabFace: '#d0764c',
  slabDeep: '#a5563a',
  slabEdge: '#7e4028',
  spike: '#43312a',
  spikeHi: '#6a4f40',
  bead: '#f0a83c',
  beadHi: '#ffe2a6',
  marble: '#fdf7ec',
  marbleLo: '#d9c3a6',
  band: '#c8764f',
  ink: '#43302a',
  dust: '#ecd9bc',
};

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function field(seed, terms, base) {
  const r = makeRng(seed);
  const t = [];
  for (let i = 0; i < terms; i++) {
    t.push({ f: base * Math.pow(1.93, i) * r.range(0.75, 1.25), p: r.next() * 6.283, a: Math.pow(0.62, i) });
  }
  let norm = 0;
  for (const x of t) norm += x.a;
  return (u) => {
    let s = 0;
    for (const x of t) s += x.a * Math.sin(u * x.f + x.p);
    return s / norm;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
  const st = {
    W: 0, H: 0, dpr: 1, scale: 1,
    overlay: null,
    motes: [],
    fields: null,
    seed: 0,
  };

  function buildFields(seed) {
    st.fields = {
      far: field(seed ^ 0x11, 4, 0.0016),
      mid: field(seed ^ 0x22, 5, 0.0026),
      near: field(seed ^ 0x33, 4, 0.0042),
      chips: field(seed ^ 0x44, 3, 0.02),
    };
    const r = makeRng(seed ^ 0x55);
    st.motes = [];
    for (let i = 0; i < 40; i++) {
      st.motes.push({ x: r.next() * 4000, y: r.range(-420, 320), z: r.range(0.25, 0.85), s: r.range(1.2, 3.2), ph: r.next() * 6.28 });
    }
  }

  function resize(w, h, dpr, seed) {
    st.W = w; st.H = h; st.dpr = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    let scale = Math.min(w / 1250, h / 820);
    if (h > w * 1.15) scale = Math.max(scale, clamp(w / 560, 0.6, 1.05));
    scale = Math.max(scale, Math.min(12 / R, w / 820));
    st.scale = clamp(scale, 0.3, 2.6);
    if (st.seed !== seed) { st.seed = seed; buildFields(seed); }
    buildSky();
    buildVoid();
    buildOverlay();
  }

  function buildSky() {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(st.W));
    c.height = Math.max(2, Math.round(st.H));
    const g2 = c.getContext('2d');
    const { W, H } = st;
    const grad = g2.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, PAL.skyTop);
    grad.addColorStop(0.4, PAL.skyMid);
    grad.addColorStop(0.76, PAL.skyLow);
    grad.addColorStop(1, PAL.skyLow2);
    g2.fillStyle = grad;
    g2.fillRect(0, 0, W, H);
    const sx = W * 0.76, sy = H * 0.17;
    const rr = Math.min(W, H) * 0.52;
    const halo = g2.createRadialGradient(sx, sy, 0, sx, sy, rr);
    halo.addColorStop(0, 'rgba(255,248,226,0.9)');
    halo.addColorStop(0.14, 'rgba(255,238,203,0.45)');
    halo.addColorStop(0.5, 'rgba(250,218,176,0.15)');
    halo.addColorStop(1, 'rgba(250,218,176,0)');
    g2.fillStyle = halo;
    g2.fillRect(0, 0, W, H);
    g2.beginPath();
    g2.arc(sx, sy, Math.min(W, H) * 0.07, 0, 6.2832);
    g2.fillStyle = PAL.sun;
    g2.fill();
    st.skyC = c;
  }

  function buildVoid() {
    const c = document.createElement('canvas');
    c.width = 8; c.height = 256;
    const g2 = c.getContext('2d');
    const gr = g2.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(140,88,60,0)');
    gr.addColorStop(0.22, 'rgba(108,62,42,0.55)');
    gr.addColorStop(1, 'rgba(56,33,23,0.95)');
    g2.fillStyle = gr;
    g2.fillRect(0, 0, 8, 256);
    st.voidC = c;
  }

  function buildOverlay() {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(st.W));
    c.height = Math.max(2, Math.round(st.H));
    const g2 = c.getContext('2d');
    const r = makeRng(0xbeef);
    const img = g2.createImageData(c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = r.next();
      const l = v > 0.5 ? 255 : 0;
      d[i] = l; d[i + 1] = l; d[i + 2] = l;
      d[i + 3] = Math.abs(v - 0.5) * 40;
    }
    g2.putImageData(img, 0, 0);
    const vg = g2.createRadialGradient(c.width * 0.42, c.height * 0.44, Math.min(c.width, c.height) * 0.3,
      c.width * 0.5, c.height * 0.5, Math.max(c.width, c.height) * 0.76);
    vg.addColorStop(0, 'rgba(96,54,34,0)');
    vg.addColorStop(0.6, 'rgba(96,54,34,0.06)');
    vg.addColorStop(1, 'rgba(70,38,24,0.34)');
    g2.fillStyle = vg;
    g2.fillRect(0, 0, c.width, c.height);
    st.overlay = c;
  }

  // ---------------------------------------------------------------- background
  function sky(g) {
    if (st.skyC) { ctx.drawImage(st.skyC, 0, 0, st.W, st.H); return; }
    const { W, H } = st;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, PAL.skyTop);
    grad.addColorStop(0.4, PAL.skyMid);
    grad.addColorStop(0.76, PAL.skyLow);
    grad.addColorStop(1, PAL.skyLow2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  // Dunes are anchored to the terrain level so the horizon reads as a place.
  function duneLayer(g, key, p, baseOff, amp, color, alpha, fade) {
    const { W, scale } = st;
    const f = st.fields[key];
    const baseY = (g.platY || 0) + baseOff;
    const topS = (baseY - amp - 40 - g.camY) * scale;
    const botS = (baseY + fade - g.camY) * scale;
    const grad = ctx.createLinearGradient(0, topS, 0, Math.max(botS, topS + 40));
    grad.addColorStop(0, rgba(color, alpha));
    grad.addColorStop(0.5, rgba(color, alpha * 0.92));
    grad.addColorStop(1, rgba(color, 0));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-6, st.H + 6);
    const step = 16;
    for (let x = -6; x <= W + 6; x += step) {
      const u = g.camX * p + x / scale;
      ctx.lineTo(x, (baseY + amp * f(u) - g.camY) * scale);
    }
    ctx.lineTo(W + 6, st.H + 6);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  function clouds(g, time) {
    const { W, scale } = st;
    ctx.save();
    const baseY = (g.platY || 0) - 430;
    for (let i = 0; i < 5; i++) {
      const r = makeRng((i * 7919 + st.seed) >>> 0);
      const wx = i * 900 + r.range(0, 500) + time * (6 + i * 2);
      const x = ((wx - g.camX * 0.06) % 3600 + 3600) % 3600 - 500;
      const px = x * scale * 0.6;
      if (px < -400 || px > W + 400) continue;
      const y = (baseY + r.range(-90, 90) - g.camY) * scale;
      const w = r.range(180, 420) * scale * 0.7;
      const h = r.range(16, 34) * scale * 0.7;
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#fff4e0';
      ctx.beginPath();
      ctx.ellipse(px, y, w, h, 0, 0, 6.2832);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px + w * 0.4, y - h * 0.5, w * 0.5, h * 0.7, 0, 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();
  }

  function monoliths(g, p, baseOff, color, alpha) {
    const { W, scale } = st;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const baseY = (g.platY || 0) + baseOff;
    const spacing = 560;
    const start = Math.floor((g.camX * p - 300) / spacing);
    const count = Math.ceil(W / scale / spacing) + 2;
    for (let k = start; k < start + count; k++) {
      const r = makeRng(((k * 2654435761) ^ st.seed) >>> 0);
      if (r.next() > 0.4) continue;
      const wx = k * spacing + r.range(0, spacing);
      const h = r.range(90, 220);
      const w = r.range(16, 40);
      const sx = (wx - g.camX * p) * scale;
      const sy = (baseY - g.camY) * scale;
      ctx.beginPath();
      ctx.moveTo(sx - w * scale * 0.5, sy + 300);
      ctx.lineTo(sx - w * scale * 0.32, sy - h * scale);
      ctx.lineTo(sx + w * scale * 0.28, sy - h * scale * 0.93);
      ctx.lineTo(sx + w * scale * 0.5, sy + 300);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function motes(g, time) {
    const { W, H, scale } = st;
    ctx.save();
    ctx.fillStyle = PAL.dust;
    for (const m of st.motes) {
      const u = m.x + time * 12 * m.z;
      const px = (((u - g.camX * m.z) % 2400) + 2400) % 2400 - 260;
      const x = px * scale * 0.6;
      if (x < -20 || x > W + 20) continue;
      const y = ((m.y + Math.sin(time * 0.5 + m.ph) * 22) - (g.camY) * 0.5) * scale * 0.7 + H * 0.42;
      ctx.globalAlpha = 0.1 + 0.16 * m.z;
      ctx.beginPath();
      ctx.arc(x, y, m.s * scale * 0.5, 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ terrain
  function worldTransform(g, shx, shy) {
    ctx.setTransform(st.dpr * st.scale, 0, 0, st.dpr * st.scale,
      (-g.camX * st.scale + shx) * st.dpr, (-g.camY * st.scale + shy) * st.dpr);
  }

  function slab(g, p, time, collapseX) {
    const top = g.world.topOf(p, time);
    const x = p.x, w = p.w, th = p.th;
    if (x + w < collapseX - 40) return;
    const left = Math.max(x, collapseX);
    if (left >= x + w) return;
    const ww = x + w - left;

    ctx.save();
    const sg = ctx.createLinearGradient(0, top + th, 0, top + th + 74);
    sg.addColorStop(0, 'rgba(110,58,36,0.20)');
    sg.addColorStop(1, 'rgba(110,58,36,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(left - 10, top + th - 2, ww + 20, 74);
    ctx.restore();

    const bg = ctx.createLinearGradient(0, top, 0, top + th);
    bg.addColorStop(0, PAL.slabFace);
    bg.addColorStop(0.5, PAL.slabDeep);
    bg.addColorStop(1, PAL.slabEdge);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(left, top + 10);
    ctx.lineTo(x + w, top + 10);
    ctx.lineTo(x + w - 6, top + th);
    ctx.lineTo(left + 6, top + th);
    ctx.closePath();
    ctx.fill();

    // strata
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = '#5f2f1d';
    ctx.lineWidth = 2;
    for (let k = 1; k < 3; k++) {
      const yy = top + 10 + (th - 10) * (k / 3);
      ctx.beginPath();
      ctx.moveTo(left + 4, yy);
      ctx.lineTo(x + w - 4, yy);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = PAL.slabTop;
    ctx.beginPath();
    ctx.moveTo(left, top + 10);
    ctx.lineTo(x + w, top + 10);
    ctx.lineTo(x + w - 4, top);
    ctx.lineTo(left + 4, top);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAL.slabLip;
    ctx.fillRect(left, top + 10, ww, 5);

    const f = st.fields.chips;
    ctx.fillStyle = 'rgba(126,64,40,0.55)';
    for (let k = 0; k < ww; k += 24) {
      const v = f((left + k) * 1.7 + p.i * 31);
      if (v > 0.2) {
        const cw = 5 + v * 10;
        ctx.fillRect(left + k, top + 10, cw, 3 + v * 5);
      }
    }

    if (left > x + 0.5) {
      ctx.fillStyle = 'rgba(80,42,26,0.6)';
      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.lineTo(left + 8, top + th * 0.42);
      ctx.lineTo(left + 2, top + th);
      ctx.lineTo(left - 3, top + th);
      ctx.closePath();
      ctx.fill();
    }
  }

  function spikes(g, p, time) {
    const top = g.world.topOf(p, time);
    for (const s of p.spikes) {
      const n = Math.max(2, Math.round((s.x1 - s.x0) / 15));
      const sw = (s.x1 - s.x0) / n;
      ctx.fillStyle = PAL.spike;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const bx = s.x0 + i * sw;
        ctx.moveTo(bx, top + 3);
        ctx.lineTo(bx + sw * 0.5, top - s.h);
        ctx.lineTo(bx + sw, top + 3);
      }
      ctx.fill();
      ctx.fillStyle = PAL.spikeHi;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const bx = s.x0 + i * sw;
        ctx.moveTo(bx + sw * 0.5, top - s.h);
        ctx.lineTo(bx + sw * 0.8, top + 3);
        ctx.lineTo(bx + sw * 0.5, top + 3);
      }
      ctx.fill();
    }
  }

  function beads(g, time) {
    for (const b of g.world.beads) {
      if (b.got) continue;
      if (Math.abs(b.x - g.m.x) > 1500) continue;
      const bob = Math.sin(time * 2.2 + b.x * 0.01) * 4;
      const y = b.y + bob;
      const gr = ctx.createRadialGradient(b.x, y, 0, b.x, y, b.r * 3.6);
      gr.addColorStop(0, 'rgba(255,214,140,0.6)');
      gr.addColorStop(0.4, 'rgba(240,168,60,0.2)');
      gr.addColorStop(1, 'rgba(240,168,60,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(b.x, y, b.r * 3.6, 0, 6.2832);
      ctx.fill();
      const bg = ctx.createRadialGradient(b.x - b.r * 0.35, y - b.r * 0.4, b.r * 0.1, b.x, y, b.r);
      bg.addColorStop(0, PAL.beadHi);
      bg.addColorStop(0.6, PAL.bead);
      bg.addColorStop(1, '#c07f27');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(b.x, y, b.r, 0, 6.2832);
      ctx.fill();
    }
  }

  // ------------------------------------------------------------------- marble
  function marble(g, time) {
    const m = g.m;
    if (!g.alive) return;

    let shadowY = null;
    for (const p of slice(g, m.x - 60, m.x + 60)) {
      if (m.x < p.x - 10 || m.x > p.x + p.w + 10) continue;
      const top = g.world.topOf(p, g.time);
      if (top >= m.y + R - 2) { shadowY = top; break; }
    }
    if (shadowY !== null) {
      const h = clamp((shadowY - (m.y + R)) / 260, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.32 * (1 - h * 0.72);
      ctx.fillStyle = '#6f3d26';
      ctx.beginPath();
      ctx.ellipse(m.x, shadowY + 4, R * (1.1 - h * 0.42), R * 0.3 * (1 - h * 0.4), 0, 0, 6.2832);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    for (let i = 0; i < g.trail.length; i++) {
      const t = g.trail[i];
      if (t.a <= 0) continue;
      const k = i / g.trail.length;
      ctx.globalAlpha = 0.07 * k * t.a;
      ctx.fillStyle = PAL.marbleLo;
      ctx.beginPath();
      ctx.arc(t.x, t.y, R * (0.45 + 0.4 * k), 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();

    const vyk = clamp(Math.abs(m.vy) / JUMP - 0.55, 0, 1);
    let sy = 1 - 0.3 * m.sq + vyk * 0.14;
    let sx = 1 + 0.24 * m.sq - vyk * 0.09;
    sy = clamp(sy, 0.62, 1.28); sx = clamp(sx, 0.78, 1.32);

    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.scale(sx, sy);

    const gr = ctx.createRadialGradient(-R * 0.34, -R * 0.4, R * 0.08, 0, 0, R * 1.15);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.32, PAL.marble);
    gr.addColorStop(0.76, PAL.marbleLo);
    gr.addColorStop(1, '#c2a988');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, 6.2832);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.995, 0, 6.2832);
    ctx.clip();
    ctx.rotate(m.rot);
    ctx.globalAlpha = 0.62;
    ctx.strokeStyle = PAL.band;
    ctx.lineWidth = R * 0.16;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 1.05, R * 0.34, 0, 0, 6.2832);
    ctx.stroke();
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = '#e6a87e';
    ctx.lineWidth = R * 0.07;
    ctx.beginPath();
    ctx.ellipse(0, -R * 0.5, R * 0.95, R * 0.26, 0, 0, 6.2832);
    ctx.stroke();
    ctx.restore();

    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#fff9ee';
    ctx.lineWidth = R * 0.1;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.93, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-R * 0.33, -R * 0.4, R * 0.19, R * 0.13, -0.5, 0, 6.2832);
    ctx.fill();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(R * 0.32, R * 0.44, R * 0.22, R * 0.12, 0.6, 0, 6.2832);
    ctx.fill();
    ctx.restore();

    if (g.ringT !== undefined && g.ringT < 1) {
      ctx.save();
      ctx.globalAlpha = 0.42 * (1 - g.ringT);
      ctx.strokeStyle = PAL.slabFace;
      ctx.lineWidth = 3.4 * (1 - g.ringT) + 1;
      ctx.beginPath();
      ctx.arc(m.x, m.y, R + 6 + g.ringT * 80, 0, 6.2832);
      ctx.stroke();
      ctx.restore();
    }
  }

  function parts(g) {
    ctx.save();
    for (const p of g.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      if (p.kind === 'dust') { ctx.globalAlpha = a * 0.5; ctx.fillStyle = PAL.dust; }
      else if (p.kind === 'spark') { ctx.globalAlpha = a * 0.9; ctx.fillStyle = PAL.beadHi; }
      else { ctx.globalAlpha = a * 0.95; ctx.fillStyle = PAL.slabFace; }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ preview
  function slice(g, lo, hi) {
    const ps = g.world.plats;
    const out = [];
    for (let i = 0; i < ps.length; i++) {
      if (ps[i].x > hi) break;
      if (ps[i].x + ps[i].w >= lo) out.push(ps[i]);
    }
    return out;
  }

  function preview(g) {
    if (!g.alive) return;
    const m = g.m;
    const near = slice(g, m.x - 240, m.x + 1000);
    if (m.vy < -JUMP * 0.985) return;
    let x = m.x, y = m.y, vx = m.vx, vy = m.vy;
    const dt = 1 / 60;
    ctx.save();
    let landed = null;
    for (let i = 0; i < 96; i++) {
      vy += GRAV * dt;
      const py = y;
      y += vy * dt;
      x += vx * dt;
      if (i % 3 === 0 && i > 2) {
        ctx.globalAlpha = 0.22 * (1 - i / 100);
        ctx.fillStyle = PAL.ink;
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, 6.2832);
        ctx.fill();
      }
      if (vy > 0) {
        for (const p of near) {
          if (x < p.x - 8 || x > p.x + p.w + 8) continue;
          const top = g.world.topOf(p, g.time + i * dt);
          if (py + R <= top + 2 && y + R >= top) { landed = { x, y: top - R }; break; }
        }
      }
      if (landed || y > 900) break;
    }
    if (landed) {
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(landed.x, landed.y + R - 2, 15, 5.5, 0, 0, 6.2832);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------- hud
  const RESTART = 0.72;
  function font(w, s) {
    return `${w} ${s}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
  }

  function hud(g) {
    const { W } = st;
    ctx.save();
    ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    const pad = Math.max(24, W * 0.028);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const big = Math.round(clamp(W * 0.05, 34, 76));
    ctx.font = font(200, big);
    ctx.fillStyle = 'rgba(67,48,42,0.9)';
    ctx.fillText(String(g.score), pad, pad + big * 0.8);
    const sm = Math.round(big * 0.33);
    ctx.font = font(400, sm);
    ctx.fillStyle = 'rgba(67,48,42,0.48)';
    ctx.fillText(String(g.best), pad + 2, pad + big * 0.8 + sm * 1.6);
    const by = pad + big * 0.8 + sm * 1.6 + sm * 1.7;
    ctx.fillStyle = 'rgba(200,118,79,0.8)';
    const shown = Math.min(7, g.gems);
    for (let i = 0; i < shown; i++) {
      ctx.beginPath();
      ctx.arc(pad + 2 + i * sm * 0.95, by - sm * 0.32, sm * 0.27, 0, 6.2832);
      ctx.fill();
    }
    if (g.gems > 7) {
      ctx.fillStyle = 'rgba(67,48,42,0.5)';
      ctx.font = font(400, sm);
      ctx.fillText('+' + (g.gems - 7), pad + 2 + 7 * sm * 0.95, by);
    }
    ctx.restore();
  }

  function deathCard(g) {
    const { W, H } = st;
    const a = clamp(g.deadT / 0.16, 0, 1) * clamp((RESTART - g.deadT) / 0.18, 0, 1);
    if (a <= 0.01) return;
    ctx.save();
    ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    const big = Math.round(clamp(W * 0.09, 56, 140));
    ctx.font = font(200, big);
    ctx.fillStyle = 'rgba(67,48,42,0.92)';
    ctx.fillText(String(g.score), W * 0.5, H * 0.46);
    const sm = Math.round(big * 0.24);
    ctx.font = font(400, sm);
    ctx.fillStyle = 'rgba(67,48,42,0.55)';
    ctx.fillText(String(g.best), W * 0.5, H * 0.46 + sm * 1.8);
    ctx.restore();
  }

  // --------------------------------------------------------------------- draw
  function draw(g, time) {
    const { W, H, scale } = st;
    ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    sky(g);
    const sh = g.shake;
    const r = makeRng((((time * 90) | 0) ^ 0xabc) >>> 0);
    const shx = sh > 0.01 ? r.range(-9, 9) * sh * scale : 0;
    const shy = sh > 0.01 ? r.range(-7, 7) * sh * scale : 0;

    clouds(g, time);
    duneLayer(g, 'far', 0.08, -330, 110, PAL.duneFar, 0.85, 300);
    monoliths(g, 0.14, -310, PAL.duneFar, 0.62);
    duneLayer(g, 'mid', 0.24, -235, 130, PAL.duneMid, 0.85, 280);
    duneLayer(g, 'near', 0.5, -120, 120, PAL.duneNear, 0.72, 240);
    motes(g, time);

    worldTransform(g, shx, shy);

    const vy0 = (g.platY || 0) + 40;
    if (st.voidC) ctx.drawImage(st.voidC, g.camX - 60, vy0, W / scale + 120, 520);

    const collapseX = g.collapseX;
    for (const p of g.world.plats) {
      if (p.x + p.w < g.camX - 90) continue;
      if (p.x > g.camX + W / scale + 90) break;
      slab(g, p, time, collapseX);
    }
    for (const p of g.world.plats) {
      if (p.x + p.w < g.camX - 90) continue;
      if (p.x > g.camX + W / scale + 90) break;
      if (p.spikes.length) spikes(g, p, time);
    }
    beads(g, time);
    preview(g);
    marble(g, time);
    parts(g);

    ctx.save();
    const dg = ctx.createLinearGradient(collapseX - 300, 0, collapseX + 50, 0);
    dg.addColorStop(0, 'rgba(236,217,188,0)');
    dg.addColorStop(0.65, 'rgba(236,217,188,0.5)');
    dg.addColorStop(1, 'rgba(236,217,188,0.9)');
    ctx.fillStyle = dg;
    ctx.fillRect(collapseX - 300, g.camY - 60, 350, H / scale + 120);
    ctx.restore();

    ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    if (g.alive) hud(g);
    else deathCard(g);

    if (st.overlay) {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.globalCompositeOperation = 'overlay';
      ctx.drawImage(st.overlay, 0, 0, W, H);
      ctx.restore();
    }
  }

  return {
    resize,
    draw,
    get scale() { return st.scale; },
    get W() { return st.W; },
    get H() { return st.H; },
  };
}