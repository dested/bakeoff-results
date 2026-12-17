// Painted decoration, drawn once into a canvas: one round plate face and one wrap-around band per place.
import { Rng } from './rng.js';
import { THEME } from './themes.js';
export const CELL = 512;
const css = (c, a = 1) => `rgba(${c.map((x) => Math.round(Math.pow(x, 1 / 2.2) * 255)).join(',')},${a})`;

export function paintAtlas(size = CELL) {
  const cv = document.createElement('canvas');
  cv.width = size * 5; cv.height = size * 4;
  const g = cv.getContext('2d');
  THEME.forEach((t, i) => {
    const r = new Rng(1000 + i);
    for (const band of [0, 1]) {
      const x0 = (i % 5) * size, y0 = (Math.floor(i / 5) + band * 2) * size;
      g.save(); g.translate(x0, y0); g.scale(size / CELL, size / CELL);
      g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip();
      g.fillStyle = css(t.glaze); g.fillRect(0, 0, CELL, CELL);
      (band ? BAND : FACE)[t.name](g, t, r);
      g.restore();
    }
  });
  return cv;
}
const C = CELL / 2;
function ring(g, r0, r1, n, fn) { for (let k = 0; k < n; k++) { g.save(); g.translate(C, C); g.rotate(k / n * Math.PI * 2); fn(k, r0, r1); g.restore(); } }
function petal(g, x, y, w, h) { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - w, y - h * 0.35, x - w * 0.4, y - h, x, y - h); g.bezierCurveTo(x + w * 0.4, y - h, x + w, y - h * 0.35, x, y); }
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
function stroke(g, c, w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
function fill(g, c) { g.fillStyle = c; g.fill(); }

const FACE = {
  celadon(g, t) {
    for (let k = 0; k < 4; k++) { circle(g, C, C, 60 + k * 9); stroke(g, css(t.p1, 0.35), 3); }
    ring(g, 0, 0, 14, () => { petal(g, 0, -120, 34, 105); stroke(g, css(t.p1, 0.55), 5); petal(g, 0, -130, 20, 80); stroke(g, css(t.p2, 0.35), 3); });
    for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; g.beginPath(); g.moveTo(C + Math.cos(a) * 205, C + Math.sin(a) * 205); g.quadraticCurveTo(C + Math.cos(a + 0.08) * 225, C + Math.sin(a + 0.08) * 225, C + Math.cos(a + 0.02) * 250, C + Math.sin(a + 0.02) * 250); stroke(g, css(t.p1, 0.4), 4); }
  },
  delft(g, t) {
    const b = css(t.p1), l = css(t.p2, 0.85);
    circle(g, C, C, 238); stroke(g, b, 10); circle(g, C, C, 175); stroke(g, b, 6); circle(g, C, C, 168); stroke(g, l, 3);
    ring(g, 175, 238, 8, (k) => { g.beginPath(); g.moveTo(-40, -178); g.quadraticCurveTo(0, -250, 40, -178); stroke(g, b, 7); petal(g, 0, -182, 22, 44); fill(g, k % 2 ? b : l); circle(g, 0, -228, 7); fill(g, b); });
    ring(g, 0, 0, 8, () => { petal(g, 0, -20, 30, 92); fill(g, l); petal(g, 0, -20, 16, 70); fill(g, b); });
    ring(g, 0, 0, 8, () => { g.save(); g.rotate(Math.PI / 8); petal(g, 0, -95, 14, 55); fill(g, b); g.restore(); });
    circle(g, C, C, 26); fill(g, b); circle(g, C, C, 13); fill(g, css(t.glaze));
  },
  terracotta(g, t) {
    const k = css(t.p1), cr = css(t.p2);
    circle(g, C, C, 95); fill(g, k); ring(g, 0, 0, 10, () => { petal(g, 0, -10, 18, 70); fill(g, cr); });
    circle(g, C, C, 18); fill(g, k);
    circle(g, C, C, 150); stroke(g, k, 6); circle(g, C, C, 200); stroke(g, k, 6);
    ring(g, 150, 200, 18, () => { g.beginPath(); g.moveTo(-26, -155); g.lineTo(-26, -195); g.lineTo(18, -195); g.lineTo(18, -165); g.lineTo(-8, -165); g.lineTo(-8, -180); stroke(g, k, 7); });
    ring(g, 205, 256, 36, () => { g.beginPath(); g.moveTo(-9, -206); g.lineTo(0, -248); g.lineTo(9, -206); g.closePath(); fill(g, k); });
  },
  zellige(g, t) {
    const cols = [css(t.glaze), css(t.p1), css(t.p2), css([0.95, 0.93, 0.87]), css([0.24, 0.54, 0.24])];
    g.fillStyle = cols[3]; g.fillRect(0, 0, CELL, CELL);
    const star = (x, y, r, col) => { g.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, q = k % 2 ? r * 0.62 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); fill(g, col); stroke(g, css([0.95, 0.93, 0.87]), 4); };
    star(C, C, 120, cols[1]); star(C, C, 70, cols[0]); star(C, C, 30, cols[2]);
    ring(g, 0, 0, 8, (k) => { g.save(); g.translate(0, -185); g.rotate(Math.PI / 8); g.beginPath(); g.rect(-34, -34, 68, 68); fill(g, cols[k % 2 ? 0 : 4]); stroke(g, cols[3], 4); g.restore(); });
    ring(g, 0, 0, 16, (k) => { petal(g, 0, -232, 12, 30); fill(g, cols[k % 2 ? 2 : 1]); });
  },
  jasper(g, t) {
    const w = css(t.p1);
    circle(g, C, C, 230); stroke(g, w, 5); circle(g, C, C, 150); stroke(g, w, 4);
    ring(g, 150, 230, 10, () => { g.beginPath(); g.moveTo(-70, -165); g.quadraticCurveTo(0, -125, 70, -165); stroke(g, w, 9); for (let q = -3; q <= 3; q++) { circle(g, q * 18, -150 + Math.abs(q) * -4, 7); fill(g, w); } circle(g, 70, -172, 12); fill(g, w); });
    // a cameo: an urn in the middle
    g.save(); g.translate(C, C); g.beginPath(); g.ellipse(0, 10, 44, 52, 0, 0, Math.PI * 2); fill(g, w); g.fillRect(-14, -70, 28, 30); g.fillRect(-30, 58, 60, 12); g.fillRect(-36, -78, 72, 10);
    g.beginPath(); g.arc(-52, -10, 16, Math.PI * 0.5, Math.PI * 1.5); stroke(g, w, 6); g.beginPath(); g.arc(52, -10, 16, -Math.PI * 0.5, Math.PI * 0.5); stroke(g, w, 6); g.restore();
  },
  tenmoku(g, t, r) {
    for (let k = 0; k < 500; k++) { const a = r.next() * Math.PI * 2, d = 40 + r.next() * 215; g.beginPath(); g.moveTo(C + Math.cos(a) * d, C + Math.sin(a) * d); g.lineTo(C + Math.cos(a) * (d + 18 + r.next() * 30), C + Math.sin(a) * (d + 18 + r.next() * 30)); stroke(g, css(t.p1, 0.25 + r.next() * 0.3), 1.5 + r.next() * 2); }
    for (let k = 0; k < 260; k++) { const a = r.next() * Math.PI * 2, d = Math.sqrt(r.next()) * 200; circle(g, C + Math.cos(a) * d, C + Math.sin(a) * d, 1.5 + r.next() * 4); fill(g, css(t.p2, 0.35 + r.next() * 0.5)); }
    circle(g, C, C, 247); stroke(g, css(t.p1, 0.9), 9);
  },
  majolica(g, t, r) {
    const y = css(t.p1), gr = css(t.p2), bl = css([0.18, 0.36, 0.6]);
    circle(g, C, C, 236); stroke(g, bl, 12); circle(g, C, C, 214); stroke(g, y, 7);
    ring(g, 0, 0, 7, (k) => { g.save(); g.translate(0, -120); g.rotate(0.6); petal(g, 0, 30, 26, 80); fill(g, gr); g.restore(); g.beginPath(); g.ellipse(0, -150, 38, 30, 0.3, 0, Math.PI * 2); fill(g, y); stroke(g, css([0.75, 0.5, 0.1]), 3); });
    for (let k = 0; k < 5; k++) { const a = k * 1.26; g.beginPath(); g.ellipse(C + Math.cos(a) * 34, C + Math.sin(a) * 34, 30, 24, a, 0, Math.PI * 2); fill(g, y); stroke(g, css([0.75, 0.5, 0.1]), 3); }
    ring(g, 0, 0, 24, () => { circle(g, 0, -225, 5); fill(g, bl); });
  },
  jun(g, t, r) {
    for (let k = 0; k < 9; k++) { const a = r.next() * 6.28, d = r.next() * 170, rr = 30 + r.next() * 70; const gg = g.createRadialGradient(C + Math.cos(a) * d, C + Math.sin(a) * d, 0, C + Math.cos(a) * d, C + Math.sin(a) * d, rr); gg.addColorStop(0, css(t.p1, 0.85)); gg.addColorStop(0.6, css(t.p1, 0.4)); gg.addColorStop(1, css(t.p1, 0)); g.fillStyle = gg; g.fillRect(0, 0, CELL, CELL); }
    circle(g, C, C, 248); stroke(g, css(t.p2, 0.8), 10);
  },
  bisque(g, t, r) {
    for (let k = 0; k < 7; k++) { let x = C, y = C; const a0 = r.next() * 6.28; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 14; s++) { const a = a0 + (r.next() - 0.5) * 0.9; x += Math.cos(a) * 20; y += Math.sin(a) * 20; g.lineTo(x, y); } stroke(g, css(t.p1), k < 3 ? 5 : 3); }
    for (let k = 0; k < 4; k++) { circle(g, C, C, 238 - k * 6); stroke(g, css(t.p2, 0.25), 2); }
  },
  sancai(g, t, r) {
    for (let k = 0; k < 26; k++) { const a = k / 26 * 6.28 + r.next() * 0.1, col = k % 3 === 0 ? t.p2 : k % 3 === 1 ? t.p1 : t.deep; g.save(); g.translate(C, C); g.rotate(a); g.beginPath(); g.moveTo(-10, -60); g.quadraticCurveTo(-26, -160, -8, -256); g.lineTo(24, -256); g.quadraticCurveTo(26, -150, 12, -60); fill(g, css(col, 0.85)); g.restore(); }
    circle(g, C, C, 70); fill(g, css(t.p1)); ring(g, 0, 0, 8, () => { petal(g, 0, -10, 14, 52); fill(g, css(t.glaze)); }); circle(g, C, C, 14); fill(g, css(t.p2));
  },
};
const BAND = {
  celadon(g, t) { for (let k = 0; k < 10; k++) { petal(g, k * 51.2 + 25, 512, 26, 170); stroke(g, css(t.p1, 0.5), 5); } for (let y = 40; y < 300; y += 26) { g.beginPath(); for (let x = 0; x <= 512; x += 8) g.lineTo(x, y + Math.sin(x / 512 * Math.PI * 8) * 8); stroke(g, css(t.p1, 0.3), 3); } },
  delft(g, t) {
    const b = css(t.p1), l = css(t.p2, 0.85);
    g.fillStyle = b; g.fillRect(0, 30, 512, 10); g.fillRect(0, 470, 512, 12);
    for (let k = 0; k < 4; k++) { const x = k * 128 + 64; g.beginPath(); g.moveTo(x, 420); g.bezierCurveTo(x - 30, 330, x + 30, 260, x, 170); stroke(g, b, 6); for (let q = 0; q < 4; q++) { g.save(); g.translate(x + (q % 2 ? 24 : -24), 380 - q * 55); g.rotate(q % 2 ? 0.9 : -0.9); petal(g, 0, 0, 14, 44); fill(g, l); g.restore(); } g.save(); g.translate(x, 160); for (let p = 0; p < 6; p++) { g.rotate(Math.PI / 3); petal(g, 0, 0, 16, 46); fill(g, b); } g.restore(); }
    for (let x = 0; x < 512; x += 32) { g.beginPath(); g.arc(x + 16, 60, 14, 0, Math.PI); stroke(g, b, 5); }
  },
  terracotta(g, t) { const k = css(t.p1); g.fillStyle = k; g.fillRect(0, 80, 512, 10); g.fillRect(0, 190, 512, 10); g.fillRect(0, 380, 512, 120);
    for (let x = 0; x < 512; x += 64) { g.beginPath(); g.moveTo(x + 6, 100); g.lineTo(x + 6, 180); g.lineTo(x + 54, 180); g.lineTo(x + 54, 120); g.lineTo(x + 24, 120); g.lineTo(x + 24, 150); stroke(g, k, 10); }
    for (let x = 0; x < 512; x += 64) { g.save(); g.translate(x + 32, 380); for (let p = -2; p <= 2; p++) { g.save(); g.rotate(p * 0.35); petal(g, 0, 0, 10, 90); fill(g, k); g.restore(); } g.restore(); } },
  zellige(g, t) { const cols = [t.glaze, t.p1, t.p2, [0.24, 0.54, 0.24]]; g.fillStyle = css([0.95, 0.93, 0.87]); g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.save(); g.translate(x * 64 + 32, y * 64 + 32); g.rotate(Math.PI / 4); g.fillStyle = css(cols[(x + y * 3) % 4]); g.fillRect(-20, -20, 40, 40); g.restore(); } },
  jasper(g, t) { const w = css(t.p1); g.fillStyle = w; g.fillRect(0, 50, 512, 12); g.fillRect(0, 450, 512, 12);
    for (let x = 0; x < 512; x += 128) { g.beginPath(); g.moveTo(x, 110); g.quadraticCurveTo(x + 64, 220, x + 128, 110); stroke(g, w, 12); circle(g, x, 104, 16); fill(g, w); g.beginPath(); g.ellipse(x + 64, 320, 26, 60, 0, 0, Math.PI * 2); fill(g, w); circle(g, x + 64, 245, 18); fill(g, w); } },
  tenmoku(g, t, r) { for (let k = 0; k < 700; k++) { const x = r.next() * 512, y = r.next() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r.next() - 0.5) * 4, y + 20 + r.next() * 40); stroke(g, css(t.p1, 0.2 + r.next() * 0.35), 1 + r.next() * 2.5); } g.fillStyle = css(t.p1, 0.9); g.fillRect(0, 0, 512, 24); },
  majolica(g, t) { const y = css(t.p1), gr = css(t.p2), bl = css([0.18, 0.36, 0.6]); g.fillStyle = bl; g.fillRect(0, 40, 512, 14); g.fillRect(0, 460, 512, 14);
    for (let x = 0; x < 512; x += 128) { g.save(); g.translate(x + 40, 300); g.rotate(-0.5); petal(g, 0, 60, 26, 110); fill(g, gr); g.restore(); g.beginPath(); g.ellipse(x + 80, 230, 44, 34, 0.4, 0, Math.PI * 2); fill(g, y); stroke(g, css([0.7, 0.45, 0.1]), 4); } },
  jun(g, t, r) { for (let k = 0; k < 14; k++) { const x = r.next() * 512, y = 100 + r.next() * 350, rr = 40 + r.next() * 80; const gg = g.createRadialGradient(x, y, 0, x, y, rr); gg.addColorStop(0, css(t.p1, 0.8)); gg.addColorStop(1, css(t.p1, 0)); g.fillStyle = gg; g.fillRect(0, 0, 512, 512); } },
  bisque(g, t, r) { for (let k = 0; k < 6; k++) { let x = r.next() * 512, y = 0; g.beginPath(); g.moveTo(x, y); while (y < 512) { x += (r.next() - 0.5) * 40; y += 20 + r.next() * 30; g.lineTo(x, y); } stroke(g, css(t.p1), k < 3 ? 5 : 3); } },
  sancai(g, t, r) { for (let k = 0; k < 18; k++) { const x = k * 28.4 + r.next() * 8, col = k % 3 === 0 ? t.p2 : k % 3 === 1 ? t.p1 : t.deep; g.beginPath(); g.moveTo(x - 12, 0); g.lineTo(x + 12, 0); g.quadraticCurveTo(x + 16, 200 + r.next() * 150, x + 4, 360 + r.next() * 120); g.lineTo(x - 4, 360); g.quadraticCurveTo(x - 14, 200, x - 12, 0); fill(g, css(col, 0.85)); } },
};
