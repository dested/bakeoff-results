// LAST REEF — tiny procedural icons for the DOM HUD (towers on the palette, enemies in the wave preview).
// Everything is drawn in a 100x100 box and scaled; no images.
import { TOWERS, ENEMIES } from './data.js';

const TAU = Math.PI * 2;
export function rgb(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const hexA = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
export function shade(hex, k) {
  const [r, g, b] = rgb(hex); const t = k < 0 ? 0 : 255, p = Math.abs(k);
  return `rgb(${Math.round(r + (t - r) * p)},${Math.round(g + (t - g) * p)},${Math.round(b + (t - b) * p)})`;
}

const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const ell = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); };
const eye = (c, x, y, r = 4.2, look = 1) => {
  c.fillStyle = '#fff'; circ(c, x, y, r);
  c.fillStyle = '#10202c'; circ(c, x + look * r * 0.3, y + r * 0.05, r * 0.52);
  c.fillStyle = '#fff'; circ(c, x + look * r * 0.45, y - r * 0.25, r * 0.2);
};

// ------------------------------------------------------------------ towers
const TI = {
  shrimp(c, col) {
    const dk = shade(col, -0.5), lt = shade(col, 0.4);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const body = () => { c.beginPath(); c.moveTo(24, 68); c.quadraticCurveTo(22, 36, 56, 38); };
    // tail fan
    c.fillStyle = dk; for (const a of [-0.6, 0, 0.6]) ell(c, 20 + Math.cos(a) * 5, 72 + Math.sin(a) * 6, 9, 4.5, a + 1.2);
    c.fillStyle = col; for (const a of [-0.6, 0, 0.6]) ell(c, 20 + Math.cos(a) * 5, 72 + Math.sin(a) * 6, 7, 3, a + 1.2);
    body(); c.strokeStyle = dk; c.lineWidth = 21; c.stroke();
    body(); c.strokeStyle = col; c.lineWidth = 16; c.stroke();
    body(); c.strokeStyle = 'rgba(80,10,0,.35)'; c.lineWidth = 16; c.setLineDash([2.4, 7.4]); c.stroke(); c.setLineDash([]);
    body(); c.strokeStyle = lt; c.lineWidth = 3; c.globalAlpha = 0.55; c.translate(0, -4); c.stroke(); c.translate(0, 4); c.globalAlpha = 1;
    // big snapping claw
    c.strokeStyle = dk; c.lineWidth = 8; c.beginPath(); c.moveTo(54, 44); c.lineTo(68, 56); c.stroke();
    c.fillStyle = dk; circ(c, 72, 60, 14);
    c.fillStyle = col; circ(c, 72, 60, 12);
    c.fillStyle = '#1b0a06'; c.beginPath(); c.moveTo(76, 60); c.lineTo(90, 52); c.lineTo(90, 68); c.closePath(); c.fill();
    c.fillStyle = lt; c.globalAlpha = 0.7; circ(c, 68, 55, 4); c.globalAlpha = 1;
    // eye + antennae
    c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath(); c.moveTo(60, 32); c.quadraticCurveTo(70, 14, 92, 20); c.moveTo(58, 30); c.quadraticCurveTo(62, 12, 78, 10); c.stroke();
    eye(c, 58, 36, 5.5);
  },
  urchin(c, col) {
    const dk = shade(col, -0.55), lt = shade(col, 0.5);
    c.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU, L = i % 2 ? 35 : 43, x = 50 + Math.cos(a) * 14, y = 50 + Math.sin(a) * 14;
      c.strokeStyle = dk; c.lineWidth = 5.4; c.beginPath(); c.moveTo(x, y); c.lineTo(50 + Math.cos(a) * L, 50 + Math.sin(a) * L); c.stroke();
      c.strokeStyle = i % 2 ? col : lt; c.lineWidth = 3.2; c.stroke();
    }
    const g = c.createRadialGradient(44, 43, 2, 50, 50, 22); g.addColorStop(0, lt); g.addColorStop(0.5, col); g.addColorStop(1, dk);
    c.fillStyle = g; circ(c, 50, 50, 20);
    eye(c, 43, 49, 5); eye(c, 58, 49, 5);
    c.strokeStyle = dk; c.lineWidth = 2; c.beginPath(); c.arc(50, 57, 5, 0.2, Math.PI - 0.2); c.stroke();
  },
  cone(c, col) {
    const dk = shade(col, -0.55), lt = shade(col, 0.45);
    c.lineCap = 'round';
    // foot & head
    c.fillStyle = '#d98a74'; ell(c, 48, 79, 36, 8);
    c.fillStyle = '#f0b09a'; ell(c, 46, 77, 32, 5);
    c.fillStyle = '#d98a74'; circ(c, 20, 70, 9);
    c.strokeStyle = '#d98a74'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(18, 63); c.lineTo(14, 52); c.moveTo(23, 62); c.lineTo(25, 50); c.stroke();
    c.fillStyle = '#fff'; circ(c, 14, 51, 3); circ(c, 25, 49, 3); c.fillStyle = '#10202c'; circ(c, 13.4, 51, 1.5); circ(c, 24.4, 49, 1.5);
    // shell
    const A = [80, 14], L = [27, 66], R = [74, 80];
    c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(L[0], L[1]); c.quadraticCurveTo(46, 86, R[0], R[1]); c.closePath();
    const g = c.createLinearGradient(30, 20, 76, 82); g.addColorStop(0, lt); g.addColorStop(0.5, col); g.addColorStop(1, dk);
    c.fillStyle = g; c.fill(); c.strokeStyle = dk; c.lineWidth = 2; c.stroke();
    c.strokeStyle = 'rgba(70,30,0,.55)'; c.lineWidth = 3; c.setLineDash([5, 4]);
    for (const k of [0.22, 0.42, 0.62, 0.82]) {
      c.beginPath(); c.moveTo(A[0] + (L[0] - A[0]) * k, A[1] + (L[1] - A[1]) * k + 2); c.lineTo(A[0] + (R[0] - A[0]) * k, A[1] + (R[1] - A[1]) * k); c.stroke();
    }
    c.setLineDash([]);
    // harpoon
    c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(24, 62); c.lineTo(5, 38); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(3, 35); c.lineTo(11, 38); c.lineTo(6, 44); c.closePath(); c.fill();
  },
  jelly(c, col) {
    const lt = shade(col, 0.55);
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const x = 28 + i * 8.8; c.strokeStyle = col; c.globalAlpha = 0.75; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x, 54);
      for (let y = 54; y <= 88; y += 3) c.lineTo(x + Math.sin(y * 0.28 + i * 1.4) * 3.2, y);
      c.stroke();
    }
    c.globalAlpha = 0.55; c.lineWidth = 5.5;
    for (const x of [42, 50, 58]) { c.beginPath(); c.moveTo(x, 54); c.quadraticCurveTo(x + (x - 50) * 0.8, 70, x + (x - 50) * 0.4, 80); c.stroke(); }
    c.globalAlpha = 1;
    const g = c.createLinearGradient(0, 18, 0, 60); g.addColorStop(0, lt); g.addColorStop(0.6, col); g.addColorStop(1, shade(col, -0.2));
    c.beginPath(); c.moveTo(16, 58); c.bezierCurveTo(14, 8, 86, 8, 84, 58); c.quadraticCurveTo(70, 64, 58, 58); c.quadraticCurveTo(50, 64, 42, 58); c.quadraticCurveTo(30, 64, 16, 58);
    c.globalAlpha = 0.92; c.fillStyle = g; c.fill(); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.stroke();
    // moon-jelly clover
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; c.beginPath(); c.arc(50 + Math.cos(a) * 6.5, 40 + Math.sin(a) * 5.5, 6, 0, TAU); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.35)'; ell(c, 36, 26, 9, 4, -0.5);
  },
  eel(c, col) {
    const dk = shade(col, -0.55), lt = shade(col, 0.5);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const body = () => { c.beginPath(); c.moveTo(10, 78); c.bezierCurveTo(26, 42, 44, 98, 62, 60); c.quadraticCurveTo(70, 46, 82, 46); };
    body(); c.strokeStyle = dk; c.lineWidth = 17; c.stroke();
    body(); c.strokeStyle = col; c.lineWidth = 12; c.stroke();
    body(); c.strokeStyle = 'rgba(60,40,0,.35)'; c.lineWidth = 12; c.setLineDash([2, 6.5]); c.stroke(); c.setLineDash([]);
    c.fillStyle = col; circ(c, 83, 46, 9); c.strokeStyle = dk; c.lineWidth = 2; c.beginPath(); c.arc(83, 46, 9, 0, TAU); c.stroke();
    eye(c, 86, 43, 4);
    // bolt
    c.fillStyle = '#fff'; c.shadowColor = col; c.shadowBlur = 10;
    c.beginPath(); c.moveTo(40, 8); c.lineTo(26, 32); c.lineTo(36, 32); c.lineTo(30, 52); c.lineTo(52, 24); c.lineTo(41, 24); c.lineTo(50, 8); c.closePath(); c.fill();
    c.shadowBlur = 0; c.strokeStyle = lt; c.lineWidth = 1.5; c.stroke();
  },
  archer(c, col) {
    const dk = shade(col, -0.55), lt = shade(col, 0.5);
    // jet of water
    for (let i = 0; i < 7; i++) {
      const t = i / 6, x = 72 + 22 * t, y = 46 - 40 * t + 10 * t * t;
      c.fillStyle = `rgba(200,250,255,${0.95 - t * 0.5})`; circ(c, x, y, 3.6 - t * 1.6);
    }
    // tail
    c.fillStyle = dk; c.beginPath(); c.moveTo(24, 60); c.lineTo(6, 44); c.lineTo(8, 78); c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(24, 60); c.lineTo(10, 49); c.lineTo(11, 73); c.closePath(); c.fill();
    // fins
    c.fillStyle = dk; c.beginPath(); c.moveTo(34, 48); c.quadraticCurveTo(48, 30, 62, 46); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(42, 70); c.lineTo(36, 84); c.lineTo(54, 72); c.closePath(); c.fill();
    // body
    c.save(); c.translate(46, 60); c.rotate(-0.12);
    const g = c.createLinearGradient(0, -16, 0, 16); g.addColorStop(0, lt); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.25));
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 30, 16, 0, 0, TAU); c.fill();
    c.clip(); c.fillStyle = 'rgba(0,40,40,.4)';
    for (const x of [-14, -4, 6, 16]) { c.beginPath(); c.moveTo(x - 2, -18); c.lineTo(x + 3, -18); c.lineTo(x + 1, 18); c.lineTo(x - 4, 18); c.closePath(); c.fill(); }
    c.restore();
    eye(c, 64, 55, 5);
    c.strokeStyle = dk; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(74, 62); c.lineTo(66, 63); c.stroke();
  },
  lantern(c, col) {
    const dk = '#16384a', lt = shade(col, 0.4);
    // glow
    const gl = c.createRadialGradient(80, 30, 0, 80, 30, 30); gl.addColorStop(0, 'rgba(255,240,130,.85)'); gl.addColorStop(1, 'rgba(255,240,130,0)');
    c.fillStyle = gl; circ(c, 80, 30, 30);
    // tail
    c.fillStyle = dk; c.beginPath(); c.moveTo(26, 62); c.lineTo(6, 46); c.lineTo(8, 80); c.closePath(); c.fill();
    c.strokeStyle = col; c.lineWidth = 1.6; c.stroke();
    // body
    const g = c.createLinearGradient(0, 44, 0, 80); g.addColorStop(0, '#2a5f7c'); g.addColorStop(1, '#0f2a3a');
    c.fillStyle = g; ell(c, 44, 62, 28, 18); c.strokeStyle = hexA(col, 0.9); c.lineWidth = 2; c.beginPath(); c.ellipse(44, 62, 28, 18, 0, 0, TAU); c.stroke();
    // teeth
    c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(62 + i * 3, 66 + i * 1.2); c.lineTo(64 + i * 3, 74 + i * 0.5); c.lineTo(66 + i * 3, 67 + i * 1.2); c.closePath(); c.fill(); }
    // stalk + bulb
    c.strokeStyle = shade(col, -0.2); c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(48, 46); c.quadraticCurveTo(62, 10, 80, 30); c.stroke();
    c.fillStyle = '#fff6b0'; circ(c, 80, 31, 8.5); c.fillStyle = '#fff'; circ(c, 78, 29, 4);
    eye(c, 60, 56, 5, 1); c.fillStyle = hexA(col, 0.9); circ(c, 61, 56, 2);
  },
  clam(c, col) {
    const dk = shade(col, -0.5), lt = shade(col, 0.5);
    // pearl glow
    const gl = c.createRadialGradient(50, 56, 0, 50, 56, 30); gl.addColorStop(0, 'rgba(255,255,255,.9)'); gl.addColorStop(1, 'rgba(255,230,250,0)');
    c.fillStyle = gl; circ(c, 50, 56, 30);
    // lower shell
    c.fillStyle = dk; c.beginPath(); c.moveTo(12, 62); c.quadraticCurveTo(50, 98, 88, 62); c.quadraticCurveTo(50, 70, 12, 62); c.fill();
    c.fillStyle = '#e9a6c8'; c.beginPath(); c.moveTo(16, 62); c.quadraticCurveTo(50, 90, 84, 62); c.quadraticCurveTo(50, 72, 16, 62); c.fill();
    // fan (upper shell), scalloped
    const cx = 50, cy = 66, R = 40;
    c.beginPath(); c.moveTo(cx - 36, cy);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI + (i / n) * Math.PI, a1 = Math.PI + ((i + 1) / n) * Math.PI, am = (a0 + a1) / 2;
      c.quadraticCurveTo(cx + Math.cos(am) * (R + 7), cy + Math.sin(am) * (R + 7) * 0.95, cx + Math.cos(a1) * R, cy + Math.sin(a1) * R * 0.95);
    }
    c.lineTo(cx + 36, cy); c.closePath();
    const g = c.createLinearGradient(0, 18, 0, 66); g.addColorStop(0, lt); g.addColorStop(1, col);
    c.fillStyle = g; c.fill(); c.strokeStyle = dk; c.lineWidth = 2; c.stroke();
    c.strokeStyle = 'rgba(160,70,120,.5)'; c.lineWidth = 2;
    for (let i = 1; i < n; i++) { const a = Math.PI + (i / n) * Math.PI; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.95); c.stroke(); }
    // mantle + pearl
    c.fillStyle = '#c4678f'; ell(c, 50, 64, 30, 6);
    c.fillStyle = '#fff'; circ(c, 50, 58, 8.5); c.fillStyle = 'rgba(255,200,240,.7)'; circ(c, 52, 60, 5); c.fillStyle = '#fff'; circ(c, 47, 55, 2.6);
  },
};

// ------------------------------------------------------------------ enemies (small, no plate)
const EI = {
  slick(c, col) {
    c.fillStyle = shade(col, -0.35); circ(c, 50, 54, 32); circ(c, 30, 62, 18); circ(c, 70, 64, 18);
    c.fillStyle = col; circ(c, 50, 50, 28); circ(c, 32, 60, 15); circ(c, 68, 62, 15);
    c.strokeStyle = 'rgba(255,90,190,.75)'; c.lineWidth = 4; c.beginPath(); c.arc(44, 46, 18, 3.6, 5.2); c.stroke();
    c.strokeStyle = 'rgba(80,220,255,.7)'; c.beginPath(); c.arc(58, 56, 16, 0.2, 1.8); c.stroke();
    eye(c, 42, 52, 6); eye(c, 60, 52, 6);
  },
  bead(c, col) {
    for (const [x, y, r] of [[34, 62, 20], [66, 62, 20], [50, 32, 20]]) {
      c.fillStyle = shade(col, -0.35); circ(c, x, y, r); c.fillStyle = col; circ(c, x, y, r - 3); c.fillStyle = 'rgba(255,255,255,.7)'; circ(c, x - 6, y - 7, 5);
    }
  },
  bag(c, col) {
    c.strokeStyle = shade(col, -0.2); c.lineWidth = 5; c.beginPath(); c.arc(36, 28, 12, Math.PI, 0); c.arc(64, 28, 12, Math.PI, 0); c.stroke();
    c.fillStyle = 'rgba(210,240,255,.92)'; c.beginPath(); c.moveTo(18, 30); c.lineTo(82, 30); c.lineTo(88, 88); c.lineTo(12, 88); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(120,170,200,.9)'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = 'rgba(120,170,200,.7)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(30, 44); c.lineTo(28, 78); c.moveTo(52, 40); c.lineTo(54, 82); c.stroke();
  },
  lion(c, col) {
    c.strokeStyle = shade(col, 0.4); c.lineWidth = 3.5; c.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const a = -2.4 + i * 0.32; c.beginPath(); c.moveTo(50 + Math.cos(a) * 12, 48 + Math.sin(a) * 12); c.lineTo(50 + Math.cos(a) * 42, 46 + Math.sin(a) * 42); c.stroke(); }
    c.fillStyle = shade(col, -0.4); c.beginPath(); c.moveTo(22, 52); c.lineTo(2, 34); c.lineTo(4, 70); c.closePath(); c.fill();
    c.fillStyle = col; ell(c, 52, 54, 32, 18);
    c.fillStyle = '#fff'; for (const x of [40, 52, 64]) { c.fillRect(x - 2, 40, 4, 28); }
    c.fillStyle = col; c.globalAlpha = 0.6; ell(c, 52, 54, 32, 18); c.globalAlpha = 1;
    eye(c, 68, 50, 5);
  },
  star(c, col) {
    c.fillStyle = shade(col, -0.4); c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 22 : 47; c.lineTo(50 + Math.cos(a) * r, 52 + Math.sin(a) * r); }
    c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 19 : 38; c.lineTo(50 + Math.cos(a) * r, 52 + Math.sin(a) * r); }
    c.closePath(); c.fill();
    c.fillStyle = shade(col, 0.5); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * TAU) / 5; circ(c, 50 + Math.cos(a) * 20, 52 + Math.sin(a) * 20, 3.2); }
  },
  tide(c, col) {
    const g = c.createRadialGradient(50, 50, 4, 50, 50, 46); g.addColorStop(0, shade(col, 0.4)); g.addColorStop(0.55, col); g.addColorStop(1, 'rgba(210,40,70,0)');
    c.fillStyle = g; circ(c, 50, 50, 46);
    c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(44, 28, 12, 44); c.fillRect(28, 44, 44, 12);
  },
  net(c, col) {
    c.strokeStyle = shade(col, 0.25); c.lineWidth = 4;
    for (let i = 0; i < 5; i++) { const p = 14 + i * 18; c.beginPath(); c.moveTo(p, 10); c.lineTo(p + 4, 90); c.moveTo(10, p); c.lineTo(90, p + 4); c.stroke(); }
    c.fillStyle = '#d8a45a'; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2 === 0) circ(c, 14 + i * 18 + 2, 14 + j * 18 + 2, 3.4);
  },
  ghost(c, col) {
    c.strokeStyle = col; c.lineWidth = 4; c.setLineDash([6, 5]); c.lineCap = 'round';
    c.beginPath(); c.moveTo(18, 72); c.quadraticCurveTo(14, 34, 56, 34); c.stroke();
    c.beginPath(); c.arc(70, 50, 16, 0, TAU); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(190,235,245,.4)'; circ(c, 70, 50, 14); eye(c, 58, 38, 5);
  },
  split(c, col) {
    c.fillStyle = shade(col, -0.45); circ(c, 50, 52, 38); c.fillStyle = col; circ(c, 50, 50, 34);
    c.fillStyle = shade(col, 0.3); circ(c, 38, 40, 9); circ(c, 62, 58, 9); circ(c, 50, 66, 7);
    c.fillStyle = 'rgba(10,10,10,.5)'; for (const [x, y] of [[34, 70], [70, 36], [66, 72]]) circ(c, x, y, 5);
    eye(c, 42, 46, 6); eye(c, 58, 46, 6);
  },
  trawler(c, col) {
    c.fillStyle = shade(col, -0.45); c.beginPath(); c.moveTo(4, 56); c.lineTo(96, 56); c.lineTo(82, 82); c.lineTo(18, 82); c.closePath(); c.fill();
    c.fillStyle = col; c.fillRect(14, 36, 40, 20); c.fillStyle = '#e8eef2'; c.fillRect(20, 42, 8, 8); c.fillRect(34, 42, 8, 8);
    c.strokeStyle = '#d9a441'; c.lineWidth = 5; c.beginPath(); c.moveTo(70, 56); c.lineTo(78, 14); c.lineTo(96, 40); c.stroke();
    c.strokeStyle = '#ff5a5a'; c.lineWidth = 4; c.beginPath(); c.moveTo(10, 62); c.lineTo(90, 62); c.stroke();
  },
  leviathan(c, col) {
    c.fillStyle = shade(col, -0.5); c.beginPath(); c.moveTo(2, 50); c.lineTo(98, 50); c.lineTo(88, 86); c.lineTo(12, 86); c.closePath(); c.fill();
    c.fillStyle = col; c.fillRect(8, 26, 54, 24);
    c.fillStyle = '#ffb454'; for (let i = 0; i < 4; i++) c.fillRect(14 + i * 12, 32, 7, 8);
    c.fillStyle = '#6b5a70'; circ(c, 78, 40, 22); c.fillStyle = '#c0a0c8';
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; c.beginPath(); c.moveTo(78 + Math.cos(a) * 18, 40 + Math.sin(a) * 18); c.lineTo(78 + Math.cos(a + 0.2) * 28, 40 + Math.sin(a + 0.2) * 28); c.lineTo(78 + Math.cos(a + 0.4) * 18, 40 + Math.sin(a + 0.4) * 18); c.fill(); }
    c.fillStyle = '#ff3a3a'; circ(c, 78, 40, 6);
  },
};

function mk(w, h) {
  const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  return { cv, c };
}

// A round "plate" with the creature on it. size in CSS px.
export function towerIcon(id, size = 44) {
  const { cv, c } = mk(size, size);
  const T = TOWERS[id]; if (!T) return cv;
  const col = T.color;
  c.save(); c.scale(size / 100, size / 100);
  const g = c.createRadialGradient(50, 40, 6, 50, 50, 52); g.addColorStop(0, '#12526a'); g.addColorStop(1, '#04202f');
  c.fillStyle = g; circ(c, 50, 50, 48);
  c.strokeStyle = hexA(col, 0.75); c.lineWidth = 3.5; c.beginPath(); c.arc(50, 50, 47, 0, TAU); c.stroke();
  c.save(); c.beginPath(); c.arc(50, 50, 45, 0, TAU); c.clip();
  c.translate(50, 52); c.scale(0.86, 0.86); c.translate(-50, -50);
  try { (TI[id] || (() => {}))(c, col); } catch (e) { /* never throw from icons */ }
  c.restore(); c.restore();
  cv.className = 'ticon';
  return cv;
}

export function enemyIcon(id, size = 26) {
  const { cv, c } = mk(size, size);
  const E = ENEMIES[id]; if (!E) return cv;
  c.save(); c.scale(size / 100, size / 100);
  try { (EI[id] || EI.slick)(c, E.color); } catch (e) { /* ignore */ }
  c.restore();
  cv.className = 'eicon';
  return cv;
}

// Small inline glyphs for DOM text (SVG strings)
export const SVG = {
  heart: '<svg viewBox="0 0 24 24" class="ic"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.2C.8 8.3 2.7 4.5 6.4 4.5c2 0 3.6 1 4.6 2.6l1 1.5 1-1.5c1-1.6 2.6-2.6 4.6-2.6 3.7 0 5.6 3.8 4 7.3C19.5 16.4 12 21 12 21z"/></svg>',
  coin: '<svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="12" r="9.5" fill="currentColor"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.6"/><path d="M12 7.6v8.8M9.6 10c.5-1 1.5-1.4 2.4-1.4 1.3 0 2.4.6 2.4 1.7 0 2-4.8 1.1-4.8 3.2 0 1 1 1.7 2.4 1.7 1 0 2-.4 2.4-1.4" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="1.4" stroke-linecap="round"/></svg>',
  pause: '<svg viewBox="0 0 24 24" class="ic"><rect x="6" y="5" width="4.2" height="14" rx="1.2" fill="currentColor"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 24 24" class="ic"><path d="M7 4.8v14.4a1 1 0 0 0 1.5.9l11.4-7.2a1 1 0 0 0 0-1.8L8.5 3.9A1 1 0 0 0 7 4.8z" fill="currentColor"/></svg>',
  undo: '<svg viewBox="0 0 24 24" class="ic"><path d="M9 7H4v5M4.4 11.4A8 8 0 1 1 6 17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  restart: '<svg viewBox="0 0 24 24" class="ic"><path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  help: '<svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.3 9.5a2.8 2.8 0 1 1 4.2 2.4c-.9.6-1.5 1.1-1.5 2.1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.2" r="1.3" fill="currentColor"/></svg>',
  sound: '<svg viewBox="0 0 24 24" class="ic"><path d="M4 9.5h3.6L12 5.8v12.4l-4.4-3.7H4z" fill="currentColor"/><path d="M15.2 8.6a5 5 0 0 1 0 6.8M17.8 6a8.6 8.6 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  muted: '<svg viewBox="0 0 24 24" class="ic"><path d="M4 9.5h3.6L12 5.8v12.4l-4.4-3.7H4z" fill="currentColor"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  warn: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 3 1.8 20.5h20.4z" fill="currentColor"/><path d="M12 9.5v5.4" stroke="#111" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.25" fill="#111"/></svg>',
  skull: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 2.5c-4.7 0-8 3.2-8 7.4 0 2.6 1.3 4.4 3 5.4V19h10v-3.7c1.7-1 3-2.8 3-5.4 0-4.2-3.3-7.4-8-7.4z" fill="currentColor"/><circle cx="8.8" cy="10.6" r="2" fill="#111"/><circle cx="15.2" cy="10.6" r="2" fill="#111"/></svg>',
};
