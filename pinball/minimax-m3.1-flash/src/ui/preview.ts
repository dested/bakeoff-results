import type { TableDef } from '../engine/table';
import { buildTable } from '../engine/tablebuild';

/** Draw a small, stylised preview of a table (used in the table picker). */
export function drawTablePreview(canvas: HTMLCanvasElement, table: TableDef) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 180;
  const h = canvas.clientHeight || 240;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const built = buildTable(table);
  const s = Math.min(w / 920, h / 1120);
  const ox = (w - 920 * s) / 2;
  const oy = (h - 1120 * s) / 2;
  const th = table.theme;

  const bg = ctx.createLinearGradient(0, oy, 0, oy + 1120 * s);
  bg.addColorStop(0, th.bg2);
  bg.addColorStop(1, th.bg);
  ctx.fillStyle = bg;
  ctx.fillRect(ox, oy, 920 * s, 1120 * s);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);

  // painted art
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(460, 610, 130 + i * 52, 0, Math.PI * 2);
    ctx.strokeStyle = i % 2 ? th.accent2 : th.accent;
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // rails
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const col of built.world.colliders) {
    if (col.kind !== 'poly') continue;
    if (col.id.startsWith('ramp:') || col.id.startsWith('target:')) continue;
    ctx.beginPath();
    ctx.moveTo(col.pts[0].x, col.pts[0].y);
    for (const p of col.pts) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = th.rail;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = col.tag === 'rubber' ? 7 : 11;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // bumpers
  for (const b of built.bumpers) {
    const g = ctx.createRadialGradient(b.def.x, b.def.y, 2, b.def.x, b.def.y, b.def.r);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.4, b.def.color ?? th.accent);
    g.addColorStop(1, 'rgba(0,0,0,0.7)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.def.x, b.def.y, b.def.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // targets
  for (const t of built.targets) {
    ctx.fillStyle = t.def.color ?? th.accent2;
    ctx.fillRect(t.def.x - t.def.w / 2, t.def.y - t.def.h / 2, t.def.w, t.def.h);
  }
  // flippers
  for (const f of built.world.flippers) {
    ctx.save();
    ctx.translate(f.px, f.py);
    ctx.rotate(f.angle);
    ctx.fillStyle = th.accent;
    ctx.beginPath();
    ctx.roundRect(0, -f.rad, f.len, f.rad * 2, f.rad);
    ctx.fill();
    ctx.restore();
  }
  // ball
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(built.plunger.x, built.plunger.y - 13, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}
