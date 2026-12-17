import { RADIUS_BY_SIZE } from "./maps.js";

export class Renderer2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.bg = null;
    this.dpr = 1;
    this.w = 0;
    this.h = 0;
  }

  resize(w, h, dpr) {
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.bg = this._makeBg();
  }

  _makeBg() {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(this.w * this.dpr * 0.5));
    c.height = Math.max(1, Math.round(this.h * this.dpr * 0.5));
    const g = c.getContext("2d");
    g.fillStyle = "#04060d";
    g.fillRect(0, 0, c.width, c.height);
    let seed = 1234;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 26; i++) {
      const x = rnd() * c.width;
      const y = rnd() * c.height;
      const r = 60 + rnd() * 220;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      const hue = rnd() < 0.5 ? "30, 60, 110" : "20, 90, 100";
      grad.addColorStop(0, `rgba(${hue}, ${0.05 + rnd() * 0.06})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 240; i++) {
      const x = rnd() * c.width;
      const y = rnd() * c.height;
      g.fillStyle = `rgba(200, 215, 235, ${0.12 + rnd() * 0.3})`;
      g.fillRect(x, y, 1, 1);
    }
    return c;
  }

  render(state, particles, time, cam, ptScale) {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.bg, 0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const z = cam.zoom;
    const ox = this.w / 2 - cam.x * z;
    const oy = this.h / 2 - cam.y * z;
    const sx = (wx) => wx * z + ox;
    const sy = (wy) => wy * z + oy;

    ctx.globalCompositeOperation = "lighter";

    for (const s of state.stars) {
      const x = sx(s.x);
      const y = sy(s.y);
      const r = RADIUS_BY_SIZE[s.size] * z;
      const col = s.owner >= 0 ? state.cssPalette[s.owner] : "#4a5568";
      const pulse = 1 + 0.05 * Math.sin(time * 1.7 + s.x * 0.01);
      const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4 * pulse);
      halo.addColorStop(0, col);
      halo.addColorStop(0.25, col + "55");
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = s.owner >= 0 ? 0.5 + Math.min(0.4, s.g / 90) : 0.22;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.4 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.62 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#eef4fb";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.3 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    const byColor = new Map();
    for (const p of particles.all) {
      if (p.dead) continue;
      const key = p.owner;
      let arr = byColor.get(key);
      if (!arr) byColor.set(key, (arr = []));
      arr.push(p);
    }
    for (const [owner, arr] of byColor) {
      const col = state.cssPalette[owner] || "#8899aa";
      ctx.fillStyle = col;
      for (const p of arr) {
        let a = 0.55 + p.bright * 0.35;
        if (p.mode === 2) a *= Math.max(0, p.life * 2);
        else if (p.mode === 1) a *= Math.max(0.3, Math.min(1, p.life));
        ctx.globalAlpha = Math.min(1, a);
        const sz = (1.6 + p.bright) * Math.min(1.6, ptScale);
        ctx.fillRect(sx(p.x) - sz / 2, sy(p.y) - sz / 2, sz, sz);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}