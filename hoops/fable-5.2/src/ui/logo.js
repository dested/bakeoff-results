// The RIM RIOT wordmark: RIOT BLOCK display type with the last "O" swapped for a basketball dropping through a rim.
import { div, T, INK } from './dom.js';

function ballCanvas(size, outline, depth, extrude) {
  const SS = 2; // supersample so it stays crisp when the stage is scaled up
  const r = size * 0.5;
  const ringRx = r * 1.34, ringRy = r * 0.36, ringY = r * 0.36;
  const ringW = Math.max(6, size * 0.105);
  const padX = Math.ceil(ringRx - r + ringW + outline + 4), padT = Math.ceil(outline + 4);
  const padR = padX + Math.ceil(depth * 0.75), padB = Math.ceil(outline + depth + 6);
  const w = size + padX + padR, h = size + padT + padB;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * SS); c.height = Math.ceil(h * SS);
  c.style.width = w + 'px'; c.style.height = h + 'px';
  c.style.margin = `${-padT}px ${-padR}px ${-padB}px ${-padX}px`;
  c.style.display = 'block'; c.style.flex = 'none'; c.style.position = 'relative'; c.style.zIndex = '1';
  const g = c.getContext('2d');
  g.scale(SS, SS);
  const cx = padX + r, cy = padT + r;

  const ringPath = (half) => {
    // half: 0 = back (upper) arc, 1 = front (lower) arc
    g.beginPath();
    g.ellipse(cx, cy + ringY, ringRx, ringRy, 0, half ? 0 : Math.PI, half ? Math.PI : Math.PI * 2);
  };
  const ringStroke = (half) => {
    g.lineCap = 'round';
    ringPath(half); g.lineWidth = ringW + outline * 2; g.strokeStyle = INK; g.stroke();
    const gr = g.createLinearGradient(0, cy + ringY - ringRy - ringW, 0, cy + ringY + ringRy + ringW);
    gr.addColorStop(0, '#ff9a3a'); gr.addColorStop(0.5, '#ff3a14'); gr.addColorStop(1, '#b80a0a');
    ringPath(half); g.lineWidth = ringW; g.strokeStyle = gr; g.stroke();
    ringPath(half); g.lineWidth = ringW * 0.28; g.strokeStyle = 'rgba(255,240,200,.75)';
    g.save(); g.translate(0, -ringW * 0.2); g.stroke(); g.restore();
  };

  // hard extrusion of the ball silhouette
  for (let i = Math.ceil(depth); i >= 1; i--) {
    g.beginPath(); g.arc(cx + i * 0.75, cy + i, r + outline, 0, 7); g.fillStyle = extrude; g.fill();
  }
  ringStroke(0);
  g.beginPath(); g.arc(cx, cy, r + outline, 0, 7); g.fillStyle = INK; g.fill();
  const body = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r * 1.02);
  body.addColorStop(0, '#ffe08a'); body.addColorStop(0.3, '#ffa52a'); body.addColorStop(0.72, '#f0600a'); body.addColorStop(1, '#a82c00');
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = body; g.fill();
  // seams
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
  g.translate(cx, cy); g.rotate(-0.32);
  g.strokeStyle = INK; g.lineWidth = Math.max(3, size * 0.045); g.lineCap = 'butt';
  g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, r * 0.16, r, 0); g.stroke();
  g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * 0.14, 0, 0, r); g.stroke();
  g.beginPath(); g.arc(-r * 1.28, 0, r * 0.98, -1.1, 1.1); g.stroke();
  g.beginPath(); g.arc(r * 1.28, 0, r * 0.98, Math.PI - 1.1, Math.PI + 1.1); g.stroke();
  g.restore();
  // gloss
  const gl = g.createRadialGradient(cx - r * 0.38, cy - r * 0.46, 0, cx - r * 0.38, cy - r * 0.46, r * 0.6);
  gl.addColorStop(0, 'rgba(255,255,255,.75)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = gl; g.fill();
  ringStroke(1);
  return c;
}

/** Wordmark element (flex row). `text` defaults to RIM RIOT; the last O becomes the ball. */
export function makeLogo(text, size) {
  const outline = size * 0.07, depth = size * 0.1, extrude = '#3a0a4a', track = 0.34;
  const o = { outline, depth, extrude, track };
  const t = String(text || 'RIM RIOT').toUpperCase();
  const k = t.lastIndexOf('O');
  const row = div('rr-logo-row');
  row.style.display = 'flex';
  row.style.alignItems = 'center';
  if (k < 0) { row.appendChild(T(t, size, 'gold', o)); return row; }
  const u = size / 7.5, slant = 0.18 * size;
  const gap = track * u - slant / 2;
  const a = t.slice(0, k), b = t.slice(k + 1);
  if (a) row.appendChild(T(a, size, 'gold', o));
  const ball = ballCanvas(size * 0.98, outline, depth, extrude);
  const bw = div('rr-logo-ball', ball);
  bw.style.marginLeft = (a ? gap + size * 0.05 : 0) + 'px';
  bw.style.marginRight = (b ? gap + size * 0.06 : 0) + 'px';
  row.appendChild(bw);
  if (b) row.appendChild(T(b, size, 'gold', o));
  return row;
}
