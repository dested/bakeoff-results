import { RADIUS_BY_SIZE } from "./maps.js";

export class Fx {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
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
  }

  draw(state, cam, drags, time) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    const z = cam.zoom;
    const ox = this.w / 2 - cam.x * z;
    const oy = this.h / 2 - cam.y * z;
    const sx = (wx) => wx * z + ox;
    const sy = (wy) => wy * z + oy;

    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    for (let i = 0; i < state.stars.length; i++) {
      const s = state.stars[i];
      const g = Math.floor(s.g);
      const col = s.owner >= 0 ? state.cssPalette[s.owner] : "rgba(120,132,150,0.75)";
      ctx.font = "500 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.85;
      const r = RADIUS_BY_SIZE[s.size] * z;
      ctx.fillText(String(g), sx(s.x), sy(s.y) + r + 7);
      ctx.globalAlpha = 1;
    }

    for (const cf of state.captureFlash) {
      const a = Math.max(0, 1 - cf.t / 1.2);
      const rr = 14 + cf.t * 130;
      ctx.beginPath();
      ctx.arc(sx(cf.x), sy(cf.y), rr * z * 0.6 + rr * 0.4, 0, Math.PI * 2);
      ctx.strokeStyle = state.cssPalette[cf.owner] || "#fff";
      ctx.globalAlpha = a * 0.7;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (drags) {
      for (const d of drags) this._drawDrag(ctx, state, sx, sy, d, time, z);
    }
  }

  _drawDrag(ctx, state, sx, sy, d, time, z) {
    {
      const from = state.stars[d.from];
      const x1 = sx(from.x);
      const y1 = sy(from.y);
      const x2 = sx(d.x);
      const y2 = sy(d.y);
      const col = state.cssPalette[d.owner];

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0, col);
      grad.addColorStop(1, "rgba(255,255,255,0.85)");
      ctx.strokeStyle = grad;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 7]);
      ctx.lineDashOffset = -time * 40;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      const ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 10 * Math.cos(ang - 0.4), y2 - 10 * Math.sin(ang - 0.4));
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 10 * Math.cos(ang + 0.4), y2 - 10 * Math.sin(ang + 0.4));
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const r0 = Math.max(16, RADIUS_BY_SIZE[from.size] * z + 9);
      ctx.beginPath();
      ctx.arc(x1, y1, r0, -Math.PI / 2, -Math.PI / 2 + d.frac * Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillStyle = "rgba(235,242,250,0.95)";
      ctx.textBaseline = "bottom";
      const units = Math.max(1, Math.floor(from.g * d.frac));
      ctx.fillText(`${Math.round(d.frac * 100)}%  ·  ${units}`, x2 + 14, y2 - 8);
      ctx.textBaseline = "top";

      if (d.target >= 0) {
        const t = state.stars[d.target];
        const rt = RADIUS_BY_SIZE[t.size] * z + 8;
        ctx.beginPath();
        ctx.arc(sx(t.x), sy(t.y), rt, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  }
}