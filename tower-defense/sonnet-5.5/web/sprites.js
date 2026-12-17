// Procedural sprites for the 8 towers and 11 enemies. Everything is drawn with canvas paths (no images).
// Local frame: origin at the creature center, +x = facing / heading.
import { TAU, OUT, rgba, shade, mix, ell, circ, fs, line, eye, star, drawGlow, mkCanvas, warmSprites, warmGlyphs, WARM_COUNT, glowSprite, bubbleSprite } from './gfx.js';
import { ENEMIES, TOWERS, TOWER_ORDER } from './data.js';

// ======================================================================= TOWERS
// S: { time, aim, recoil(0..1 after firing), lvl, glow }
function shrimp(c, t, S) {
  const T = S.time, br = t.branch, lvl = t.level, rc = S.recoil;
  const base = br === 'b' ? '#e8423c' : '#ff7a52';
  const mid = shade(base, -0.16), dark = shade(base, -0.42), lite = shade(base, 0.42);
  c.rotate(S.aim);
  // curled tail
  for (let i = 4; i >= 0; i--) {
    const x = -9 - i * 4.4, y = -i * i * 0.85 + Math.sin(T * 1 + i * 0.8) * (0.4 + i * 0.3);
    ell(c, x, y, 7.4 - i * 0.8, 6.4 - i * 0.75, 0.22 * i); fs(c, i & 1 ? mid : base, 1.8);
  }
  c.save(); c.translate(-31, -15.5 + Math.sin(T * 1 + 4) * 1.2); c.rotate(-1.15);
  for (let k = -1; k <= 1; k++) { c.save(); c.rotate(k * 0.5); ell(c, -5.5, 0, 6.5, 3.4); fs(c, k ? mid : lite, 1.5); c.restore(); }
  c.restore();
  // legs
  c.strokeStyle = dark; c.lineWidth = 1.6; c.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const w = Math.sin(T * 2 + i) * 1.5; line(c, -4 - i * 3, 6, -6 - i * 3 + w, 12); c.stroke(); line(c, -4 - i * 3, -6, -6 - i * 3 - w, -12); c.stroke(); }
  // carapace
  ell(c, 0, 0, 13.5, 9.8); fs(c, base, 2);
  ell(c, -1, -3.2, 8, 3.6, -0.15); c.fillStyle = rgba(lite, 0.6); c.fill();
  c.strokeStyle = rgba(dark, 0.7); c.lineWidth = 1.2; line(c, -5, -8, -5, 8); c.stroke(); line(c, -9.5, -6, -9.5, 6); c.stroke();
  if (br === 'b') { c.strokeStyle = '#ffd25a'; c.lineWidth = 1.6; line(c, -2, -8.5, -2, 8.5); c.stroke(); line(c, 3, -7.5, 3, 7.5); c.stroke(); }
  // antennae
  c.strokeStyle = shade(base, 0.1); c.lineWidth = 1.2;
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(12, s * 3);
    c.quadraticCurveTo(22, s * (9 + Math.sin(T * 1) * 2), 31, s * (5 + Math.sin(T * 1 + s) * 4)); c.stroke();
  }
  // eyes on stalks
  for (const s of [-1, 1]) { line(c, 9, s * 3.5, 12, s * 6); c.strokeStyle = dark; c.lineWidth = 2; c.stroke(); eye(c, 12.5, s * 6.2, 3, 0, '#fff7e0', br === 'b' && lvl >= 3 ? '#ff2030' : '#10151f'); }
  // small claw (becomes a second big claw with Twin Snap)
  const big2 = lvl >= 1 && br !== 'b';
  ell(c, 12, -9.5, big2 ? 7 : 4.8, big2 ? 4.6 : 3, -0.45); fs(c, big2 ? lite : mid, 1.8);
  // big snapper claw
  const ext = -rc * 5, sz = br === 'b' ? 1.22 : 1;
  c.save(); c.translate(10 + ext, 9.5); c.scale(sz, sz);
  ell(c, 0, 0, 7.5, 4.6, 0.55); fs(c, base, 1.8);
  ell(c, 11, 0.5, 10.5, 7, 0.1); fs(c, lite, 2);
  c.strokeStyle = dark; c.lineWidth = 1.6; line(c, 20, 0.5, 11.5, 0.8); c.stroke();
  ell(c, 18.5, -4.2, 5, 2.6, -0.35); fs(c, shade(base, 0.2), 1.5);
  if (br === 'b') { c.strokeStyle = '#ffd25a'; c.lineWidth = 1.8; line(c, 6, -4, 6, 5); c.stroke(); line(c, 10, -5, 10, 6); c.stroke(); }
  c.restore();
  // branch ornaments
  c.globalCompositeOperation = 'lighter';
  if (br === 'a') {
    const n = lvl >= 3 ? 7 : 4;
    for (let i = 0; i < n; i++) { const a = T * 1 + (i / n) * TAU, rr = 10 + (i % 2) * 3; drawGlow(c, '#8ff0ff', 31 + ext + Math.cos(a) * rr, 9.5 + Math.sin(a) * rr * 0.8, 3.6, 0.8); }
  }
  if (br === 'b') {
    if (!S.bake) { c.strokeStyle = rgba('#ff3a3a', 0.5); c.lineWidth = 1; c.setLineDash([3, 4]); line(c, 36, 11, 82, 11); c.stroke(); c.setLineDash([]); }
    if (lvl >= 3) drawGlow(c, '#ff3030', 0, 0, 30, 0.55 + Math.sin(T * 2) * 0.15);
  }
  if (lvl >= 3 && br === 'a') {
    for (let k = 0; k < 3; k++) { const ph = (T * 3 / TAU + k / 3) % 1; c.strokeStyle = rgba('#bffaff', 0.55 * (1 - ph)); c.lineWidth = 1.6; c.beginPath(); c.arc(32, 9.5, 8 + ph * 14, -0.9, 0.9); c.stroke(); }
  }
  if (rc > 0) { drawGlow(c, br === 'a' ? '#8ff0ff' : '#ffe0b0', 31 + ext, 9.5, 18 * rc + 6, rc); }
  c.globalCompositeOperation = 'source-over';
}

function urchin(c, t, S) {
  const T = S.time, lvl = t.level, br = t.branch, fl = S.recoil;
  const n = 18 + lvl * 4, L0 = 21 + lvl * 1.4 + fl * 8 + (br === 'a' ? 2 : 0);
  c.save();
  c.lineCap = 'round';
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, len = L0 + (i % 3 === 0 ? (br === 'a' ? 9 : 4) : 0) + Math.sin(T * 1 + i * 1.7) * 1.3;
    pts.push(a, len);
  }
  c.beginPath(); for (let i = 0; i < n; i++) { const a = pts[i * 2], l = pts[i * 2 + 1]; c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); }
  c.strokeStyle = OUT; c.lineWidth = 5; c.stroke();
  c.beginPath(); for (let i = 0; i < n; i += 2) { const a = pts[i * 2], l = pts[i * 2 + 1]; c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); }
  c.strokeStyle = '#7d3fd0'; c.lineWidth = 3; c.stroke();
  c.beginPath(); for (let i = 1; i < n; i += 2) { const a = pts[i * 2], l = pts[i * 2 + 1]; c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); }
  c.strokeStyle = '#b183ff'; c.lineWidth = 3; c.stroke();
  // tips
  const tipCol = lvl >= 1 ? '#8dff5a' : '#e5d4ff';
  c.fillStyle = tipCol;
  for (let i = 0; i < n; i++) { const a = pts[i * 2], l = pts[i * 2 + 1]; circ(c, Math.cos(a) * l, Math.sin(a) * l, 1.9 + (lvl >= 1 ? 0.5 : 0)); c.fill(); }
  c.restore();
  // body
  circ(c, 0, 0, 12.5); fs(c, '#6a35bd', 2.2);
  circ(c, -1, -1.5, 9.5); c.fillStyle = '#8d57e6'; c.fill();
  ell(c, -4, -5, 5, 2.6, -0.5); c.fillStyle = rgba('#ffffff', 0.35); c.fill();
  eye(c, -4, 0.5, 3.1, 0.4 + Math.sin(T * 1) * 0.3); eye(c, 4, 0.5, 3.1, 0.4 + Math.sin(T * 1) * 0.3);
  c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 4.5, 2.6, 0.15, Math.PI - 0.15); c.stroke();
  c.globalCompositeOperation = 'lighter';
  if (fl > 0) drawGlow(c, '#c9a0ff', 0, 0, 30 + fl * 12, fl * 0.9);
  if (br === 'b') {
    const m = lvl >= 3 ? 5 : 3;
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < m; i++) {
      const a = T / m + (i / m) * TAU, x = Math.cos(a) * 30, y = Math.sin(a) * 30;
      circ(c, x, y, 5.2); fs(c, '#2a2438', 1.6);
      c.strokeStyle = '#6a5a8a'; c.lineWidth = 1.8;
      for (let k = 0; k < 6; k++) { const aa = a + (k / 6) * TAU; line(c, x + Math.cos(aa) * 5, y + Math.sin(aa) * 5, x + Math.cos(aa) * 8, y + Math.sin(aa) * 8); c.stroke(); }
      c.globalCompositeOperation = 'lighter'; drawGlow(c, '#ff4a4a', x, y, 5, 0.5 + 0.5 * Math.sin(T * 2 + i * 2)); c.globalCompositeOperation = 'source-over';
    }
  }
  c.globalCompositeOperation = 'source-over';
}

function cone(c, t, S) {
  const T = S.time, lvl = t.level, br = t.branch, rc = S.recoil;
  c.rotate(S.aim);
  const shellA = br === 'b' ? '#e0903a' : '#f2b04a', shellB = br === 'b' ? '#7a2f1f' : '#9a5a1f';
  // foot
  ell(c, 1, 0, 18, 12.5, 0); fs(c, '#f7e1b2', 2);
  ell(c, 3, -3, 12, 4, -0.1); c.fillStyle = rgba('#ffffff', 0.25); c.fill();
  // head + stalks
  ell(c, 14, 0, 9, 6.4); fs(c, '#f1cf93', 2);
  for (const s of [-1, 1]) { line(c, 14, s * 3, 19, s * 8 + Math.sin(T * 1 + s) * 0.8); c.strokeStyle = OUT; c.lineWidth = 3.2; c.stroke(); line(c, 14, s * 3, 19, s * 8 + Math.sin(T * 1 + s) * 0.8); c.strokeStyle = '#f1cf93'; c.lineWidth = 1.6; c.stroke(); eye(c, 19.5, s * 8.2, 2.6, 0, '#fffbe8'); }
  // harpoon proboscis (retracts on firing)
  const ext = 11 - rc * 8;
  const hh = (ang, off) => {
    c.save(); c.rotate(ang); c.translate(0, off);
    line(c, 17, 0, 24 + ext, 0); c.strokeStyle = OUT; c.lineWidth = 4.4; c.stroke();
    line(c, 17, 0, 24 + ext, 0); c.strokeStyle = br === 'b' ? '#d86a50' : '#f1cf93'; c.lineWidth = 2.4; c.stroke();
    c.beginPath(); c.moveTo(24 + ext, -3.6); c.lineTo(34 + ext, 0); c.lineTo(24 + ext, 3.6); c.lineTo(27 + ext, 0); c.closePath();
    fs(c, lvl >= 3 && br === 'b' ? '#d49bff' : '#ffe08a', 1.5);
    c.restore();
  };
  if (lvl >= 3 && br === 'a') { hh(-0.2, 0); hh(0.2, 0); } else hh(0, 0);
  if (lvl >= 2 && br === 'a' && !S.bake) { c.strokeStyle = rgba('#ffe9a8', 0.4); c.lineWidth = 1; c.setLineDash([2, 4]); line(c, 38 + ext, 0, 70, 0); c.stroke(); c.setLineDash([]); }
  // shell (spiral from above)
  const sc = 1 + lvl * 0.04;
  c.save(); c.translate(-5, 0); c.scale(sc, sc);
  const rings = [15, 11.5, 8.5, 5.6, 3];
  for (let i = 0; i < rings.length; i++) { circ(c, -i * 0.9, -i * 0.5, rings[i]); fs(c, i & 1 ? shellB : shellA, i === 0 ? 2.2 : 1.3); }
  c.fillStyle = rgba('#fff4cc', 0.8);
  for (let i = 0; i < 9; i++) { const a = i * 0.9 + 0.4; circ(c, Math.cos(a) * 13 - 0.4, Math.sin(a) * 13 - 0.2, 1); c.fill(); }
  ell(c, -5, -8, 6, 2.2, -0.6); c.fillStyle = rgba('#ffffff', 0.35); c.fill();
  if (br === 'b') {
    c.fillStyle = '#ffb199';
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.2; c.beginPath(); c.moveTo(Math.cos(a - 0.1) * 14.5, Math.sin(a - 0.1) * 14.5); c.lineTo(Math.cos(a) * (20 + lvl), Math.sin(a) * (20 + lvl)); c.lineTo(Math.cos(a + 0.1) * 14.5, Math.sin(a + 0.1) * 14.5); c.closePath(); fs(c, '#ffd0b8', 1.2); }
  }
  c.restore();
  c.globalCompositeOperation = 'lighter';
  if (lvl >= 1) drawGlow(c, br === 'b' && lvl >= 3 ? '#c27bff' : '#ffd36a', 34 + ext, 0, 7 + rc * 10, 0.35 + rc * 0.6);
  c.globalCompositeOperation = 'source-over';
}

function jelly(c, t, S) {
  const T = S.time, lvl = t.level, br = t.branch, fl = S.recoil;
  const col = br === 'b' ? '#ff9ad2' : '#8fd3ff';
  const pulse = Math.sin(T * 1) * 0.5 + 0.5;
  const sx = 1 + pulse * 0.08 + fl * 0.16, sy = 1 - pulse * 0.07 - fl * 0.1;
  const bob = Math.sin(T * 1) * 1.6;
  c.translate(0, bob - 3);
  c.globalCompositeOperation = 'lighter';
  drawGlow(c, col, 0, 2, 34 + fl * 14, 0.5 + fl * 0.4);
  c.globalCompositeOperation = 'source-over';
  // tentacles
  const nT = br === 'b' ? 9 : 7;
  c.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < nT; i++) {
      const bx = (i / (nT - 1) - 0.5) * 24, len = (br === 'b' ? 26 : 19) + (i % 2) * 6;
      c.beginPath(); c.moveTo(bx, 8);
      for (let k = 1; k <= 5; k++) c.lineTo(bx + Math.sin(T * 1 + i * 1.3 - k * 0.9) * (1.5 + k * 0.9), 8 + (k / 5) * len);
      if (pass === 0) { c.strokeStyle = rgba(OUT, 0.55); c.lineWidth = 3.6; } else { c.strokeStyle = rgba(mix(col, '#ffffff', 0.3), br === 'b' ? 0.9 : 0.7); c.lineWidth = 1.8; }
      c.stroke();
    }
  }
  if (br === 'b') { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < nT; i += 2) { const bx = (i / (nT - 1) - 0.5) * 24; drawGlow(c, '#ff4f7a', bx + Math.sin(T * 1 + i * 1.3 - 4.5) * 5.5, 8 + 26 + (i % 2) * 6, 3.2, 0.9); } c.globalCompositeOperation = 'source-over'; }
  // oral arms
  for (let i = -1; i <= 1; i++) {
    c.beginPath(); c.moveTo(i * 4, 6); c.quadraticCurveTo(i * 7 + Math.sin(T * 1 + i) * 3, 14, i * 3 + Math.sin(T * 1 + i) * 4, 22);
    c.strokeStyle = rgba(OUT, 0.5); c.lineWidth = 5; c.stroke(); c.strokeStyle = rgba('#fff0ff', 0.85); c.lineWidth = 2.6; c.stroke();
  }
  // bell
  c.save(); c.scale(sx, sy);
  const R = 15 + lvl * 0.9;
  c.beginPath(); c.moveTo(-R, 8);
  c.bezierCurveTo(-R, -R * 1.25, R, -R * 1.25, R, 8);
  const sc = 8;
  for (let i = 0; i < sc; i++) { const x1 = R - (i + 0.5) * (2 * R / sc), x2 = R - (i + 1) * (2 * R / sc); c.quadraticCurveTo(x1, 12.5, x2, 8); }
  c.closePath();
  c.fillStyle = rgba(mix(col, '#e8f8ff', 0.25), 0.5); c.fill();
  c.lineWidth = 2; c.strokeStyle = rgba(mix(col, '#06223a', 0.55), 0.95); c.lineJoin = 'round'; c.stroke();
  c.save(); c.clip();
  c.fillStyle = rgba('#ffffff', 0.25); ell(c, -R * 0.35, -R * 0.55, R * 0.45, R * 0.22, -0.5); c.fill();
  c.fillStyle = rgba(col, 0.35); circ(c, 0, 4, R * 0.8); c.fill();
  c.restore();
  // moon-jelly clover
  c.strokeStyle = rgba('#ffffff', 0.9); c.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) { const a = i * (TAU / 4) + 0.4; ell(c, Math.cos(a) * 4.6, -1 + Math.sin(a) * 3.6, 3.7, 2.8, a); c.fillStyle = rgba(br === 'b' ? '#ff7bb8' : '#d4f1ff', 0.6); c.fill(); c.stroke(); }
  if (br === 'b') { c.fillStyle = rgba('#ffd0ec', 0.9); for (let i = 0; i < 6; i++) { circ(c, Math.cos(i * 1.1) * R * 0.7, -R * 0.3 + Math.sin(i * 1.1) * R * 0.3, 1.2); c.fill(); } }
  if (br === 'b' && lvl >= 3) { ell(c, 0, -R * 1.0, 6, 9, 0); fs(c, rgba('#c07bff', 0.9), 1.6); ell(c, -1, -R * 1.1, 2, 5, 0); c.fillStyle = rgba('#fff', 0.5); c.fill(); }
  c.restore();
  if (br === 'a') {
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2 + lvl; k++) { c.strokeStyle = rgba('#b8f0ff', 0.5); c.lineWidth = 1.4; c.beginPath(); c.arc(0, 4, 24 + k * 4, T * [1, 2, -1, 1, 2][k] + k * 2, T * [1, 2, -1, 1, 2][k] + k * 2 + 1.6); c.stroke(); }
    c.globalCompositeOperation = 'source-over';
  }
  if (br === 'a' && lvl >= 3) { c.strokeStyle = rgba('#e6faff', 0.8); c.lineWidth = 1.6; c.setLineDash([4, 5]); c.beginPath(); c.arc(0, 4, 31, -T * 1, -T * 1 + TAU); c.stroke(); c.setLineDash([]); }
}

function eel(c, t, S) {
  const T = S.time, lvl = t.level, br = t.branch, fl = S.recoil;
  c.rotate(S.aim);
  const N = 14, L = 42 + lvl * 3, W = 7.4 + lvl * 0.5;
  const top = [], bot = [], mid = [];
  const exc = 1 + fl * 1.5;
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = 20 - u * L, y = Math.sin(T * 1 - u * 6.5) * (2.5 + u * 6) * exc;
    const w = W * (1 - u * 0.72) * (u < 0.05 ? 0.9 : 1);
    mid.push(x, y); top.push(x, y - w); bot.push(x, y + w);
  }
  c.beginPath(); c.moveTo(top[0], top[1]);
  for (let i = 1; i <= N; i++) c.lineTo(top[i * 2], top[i * 2 + 1]);
  for (let i = N; i >= 0; i--) c.lineTo(bot[i * 2], bot[i * 2 + 1]);
  c.closePath();
  const base = br === 'b' ? '#7ad6c8' : '#cfc23c';
  fs(c, base, 2.4);
  // belly stripe + back
  c.beginPath(); for (let i = 0; i <= N; i++) { const x = mid[i * 2], y = mid[i * 2 + 1] + W * (1 - i / N * 0.72) * 0.45; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
  c.strokeStyle = br === 'b' ? '#fff1a6' : '#ff9a3a'; c.lineWidth = 2.4; c.stroke();
  c.beginPath(); for (let i = 0; i <= N; i++) { const x = mid[i * 2], y = mid[i * 2 + 1] - W * (1 - i / N * 0.72) * 0.5; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
  c.strokeStyle = shade(base, -0.4); c.lineWidth = 1.8; c.stroke();
  // head
  ell(c, 19, mid[1], 9, 7.6, 0); fs(c, shade(base, 0.08), 2);
  c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.arc(23, mid[1] + 1, 3.4, 0.2, 2.2); c.stroke();
  eye(c, 19, mid[1] - 4.2, 2.8, 0.2); eye(c, 19, mid[1] + 4.2, 2.8, -0.2);
  c.globalCompositeOperation = 'lighter';
  for (let i = 2; i < N; i += 3) drawGlow(c, '#8fe8ff', mid[i * 2], mid[i * 2 + 1] - W * 0.5, 4, 0.55 + 0.45 * Math.sin(T * 3 + i * 2));
  if (fl > 0) drawGlow(c, '#ffffaa', 12, mid[1], 22 * fl + 10, fl * 0.55);
  if (br === 'a') { c.strokeStyle = rgba('#ffffaa', 0.85); c.lineWidth = 1.8; for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(4 - k * 6, -W - 2); c.lineTo(2 - k * 6 + 2, -W - 6); c.lineTo(5 - k * 6, -W - 8); c.lineTo(3 - k * 6, -W - 12); c.stroke(); } }
  if (br === 'b') { for (const s of [-1, 1]) { const a = T * 1 * s; drawGlow(c, '#5ff0ff', -2 + Math.cos(a) * 6, s * 15 + Math.sin(a) * 2, 5, 0.9); } }
  if (lvl >= 3) { for (let k = 0; k < 5; k++) { const a = T * 1 + k * (TAU / 5); drawGlow(c, br === 'a' ? '#fff3a0' : '#7ff8ff', Math.cos(a) * 28, Math.sin(a) * 22, 4.5, 0.85); } }
  c.globalCompositeOperation = 'source-over';
}

function archer(c, t, S) {
  const T = S.time, lvl = t.level, br = t.branch, rc = S.recoil;
  c.rotate(S.aim);
  c.translate(-rc * 3, 0);
  const base = br === 'b' ? '#55e6ff' : '#46d7c6';
  const dark = shade(base, -0.45), lite = shade(base, 0.45);
  const wag = Math.sin(T * 1) * 0.25;
  // tail fin
  c.save(); c.translate(-17, 0); c.rotate(wag);
  c.beginPath(); c.moveTo(2, 0); c.lineTo(-13, -9); c.quadraticCurveTo(-8, 0, -13, 9); c.closePath(); fs(c, mix(base, '#ffd25a', 0.35), 2); c.restore();
  // pectoral fins
  const fin = br === 'a' ? 1.35 : 1;
  for (const s of [-1, 1]) { c.save(); c.translate(3, s * 8); c.rotate(s * (0.8 + Math.sin(T * 1 + s) * 0.18)); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-8 * fin, s * 9 * fin, -15 * fin, s * 5 * fin); c.quadraticCurveTo(-8, s * 1, 0, 0); fs(c, rgba(lite, 0.85), 1.6); c.restore(); }
  // body
  c.beginPath(); c.moveTo(22, 0); c.bezierCurveTo(15, -12, -5, -12, -18, -4); c.lineTo(-18, 4); c.bezierCurveTo(-5, 12, 15, 12, 22, 0); c.closePath(); fs(c, base, 2.2);
  c.save(); c.clip();
  c.fillStyle = rgba(dark, 0.85);
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(10 - i * 7, -14); c.lineTo(13 - i * 7, -14); c.lineTo(11 - i * 7, 14); c.lineTo(8 - i * 7, 14); c.closePath(); c.fill(); }
  ell(c, 2, -5, 12, 3.2, -0.05); c.fillStyle = rgba('#ffffff', 0.3); c.fill();
  c.restore();
  c.beginPath(); c.moveTo(22, 0); c.bezierCurveTo(15, -12, -5, -12, -18, -4); c.lineTo(-18, 4); c.bezierCurveTo(-5, 12, 15, 12, 22, 0); c.closePath(); c.strokeStyle = OUT; c.lineWidth = 2.2; c.stroke();
  // snout (longer with Long Spit)
  const sl = 8 + lvl * 2.6;
  ell(c, 22 + sl * 0.4, 0, sl * 0.6 + 2, 2.6); fs(c, shade(base, -0.1), 1.8);
  circ(c, 22 + sl + 1, 0, 1.6); c.fillStyle = '#0a1a22'; c.fill();
  if (lvl >= 3 && br === 'a') { ell(c, 22 + sl * 0.4, 5, sl * 0.5 + 2, 1.8); fs(c, shade(base, -0.1), 1.2); ell(c, 22 + sl * 0.4, -5, sl * 0.5 + 2, 1.8); fs(c, shade(base, -0.1), 1.2); }
  // eyes
  for (const s of [-1, 1]) eye(c, 11, s * 6.6, 4, 0, '#ffffff', br === 'b' ? '#0b3f5a' : '#0a1a22');
  c.globalCompositeOperation = 'lighter';
  if (br === 'b') for (const s of [-1, 1]) drawGlow(c, '#aaf6ff', 11.6, s * 6.6, 6, 0.6 + 0.3 * Math.sin(T * 2));
  if (rc > 0) drawGlow(c, '#bffaff', 23 + sl + 3, 0, 8 + rc * 10, rc);
  if (lvl >= 3 && br === 'b') drawGlow(c, '#aaffee', 23 + sl + 3, 0, 8 + 3 * Math.sin(T * 2), 0.7);
  c.globalCompositeOperation = 'source-over';
}

function lantern(c, t, S) {
  const T = S.time, lvl = t.level, br = t.branch;
  const lure = br === 'b' ? '#ff9af0' : '#fff08a';
  const pulse = 0.75 + 0.25 * Math.sin(T * 1);
  const bobY = Math.sin(T * 1) * 1.5;
  c.translate(0, bobY);
  c.rotate(S.aim);
  // soft light halo
  if (!S.bake) { c.globalCompositeOperation = 'lighter'; drawGlow(c, lure, 22, -6, (46 + lvl * 8) * pulse + S.recoil * 22, 0.55 + 0.25 * lvl / 3); c.globalCompositeOperation = 'source-over'; }
  // tail
  c.save(); c.translate(-16, 0); c.rotate(Math.sin(T * 1) * 0.3);
  c.beginPath(); c.moveTo(3, 0); c.lineTo(-11, -8); c.lineTo(-8, 0); c.lineTo(-11, 8); c.closePath(); fs(c, '#2c4a9a', 2); c.restore();
  for (const s of [-1, 1]) { c.save(); c.translate(2, s * 9); c.rotate(s * 0.7 + Math.sin(T * 2 + s) * 0.2); ell(c, -4, 0, 7, 3.2); fs(c, '#3a5cc0', 1.6); c.restore(); }
  // body
  c.beginPath(); c.moveTo(20, 0); c.bezierCurveTo(14, -12, -6, -11, -17, -3); c.lineTo(-17, 3); c.bezierCurveTo(-6, 11, 14, 12, 20, 0); c.closePath(); fs(c, '#233f90', 2.2);
  ell(c, 0, -4.5, 12, 3, -0.04); c.fillStyle = rgba('#7fa0ff', 0.4); c.fill();
  // photophores
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6 + lvl * 2; i++) { const x = 10 - i * 3.6; drawGlow(c, i & 1 ? '#7ff0ff' : '#ffe98a', x, 5.5 - (i % 2) * 1.4, 2.8, 0.7 + 0.3 * Math.sin(T * 1 + i)); }
  c.globalCompositeOperation = 'source-over';
  // mouth + eye
  c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.arc(17, 0, 4, -1.2, 1.2); c.stroke();
  eye(c, 11, -4.6, 4.2, 0.3, '#fff6d8', '#10204a');
  // lure stalk (esca)
  const lx = 24 + Math.sin(T * 1) * 1.5, ly = -9 + Math.cos(T * 1) * 1.5;
  c.beginPath(); c.moveTo(14, -7); c.quadraticCurveTo(16, -19, lx, ly); c.strokeStyle = OUT; c.lineWidth = 3.4; c.stroke();
  c.beginPath(); c.moveTo(14, -7); c.quadraticCurveTo(16, -19, lx, ly); c.strokeStyle = '#b8c4ff'; c.lineWidth = 1.6; c.stroke();
  circ(c, lx, ly, 5.2 + lvl * 0.5); fs(c, lure, 1.6);
  c.globalCompositeOperation = 'lighter';
  drawGlow(c, '#ffffff', lx, ly, 8, 0.9 * pulse);
  if (lvl >= 2) for (let k = 0; k < 8; k++) { const a = T * (br === 'b' ? -1 : 1) / 8 + k * TAU / 8; c.strokeStyle = rgba(lure, 0.45); c.lineWidth = 1.4; line(c, lx + Math.cos(a) * 8, ly + Math.sin(a) * 8, lx + Math.cos(a) * (14 + lvl * 3), ly + Math.sin(a) * (14 + lvl * 3)); c.stroke(); }
  if (br === 'b') for (let k = 0; k < 2; k++) { const ph = (T * 2 / TAU + k / 2) % 1; c.strokeStyle = rgba('#ff9af0', 0.6 * (1 - ph)); c.lineWidth = 1.5; circ(c, lx, ly, 8 + ph * 18); c.stroke(); }
  if (S.recoil > 0 && lvl >= 3 && br === 'b') drawGlow(c, '#ffffff', lx, ly, 60 * S.recoil + 20, S.recoil);
  c.globalCompositeOperation = 'source-over';
}

function clam(c, t, S) {
  const T = S.time, lvl = t.level, br = t.branch, rc = S.recoil;
  const snapper = br === 'b';
  let open = 0.55 + Math.sin(T * 1) * 0.12 + S.income * 0.35;
  if (snapper) { open = 0.7 + Math.sin(T * 1) * 0.1; if (rc > 0) open = (1 - rc) * 0.25; }
  const sc = snapper && lvl >= 3 ? 1.25 : 1;
  c.scale(sc, sc);
  const shellA = snapper ? '#e8a0c4' : '#f6d6e8', shellB = snapper ? '#8a3a64' : '#b87aa6';
  const gap = 5 + open * 13;
  c.translate(0, 3);
  c.globalCompositeOperation = 'lighter'; drawGlow(c, '#ffc8f0', 0, -2, 28 + S.income * 14, 0.3 + open * 0.3 + S.income * 0.45); c.globalCompositeOperation = 'source-over';
  const shell = (dir) => {
    c.save(); c.translate(0, dir * gap * 0.5); c.scale(1, dir);
    c.beginPath(); c.moveTo(-19.5, 0); c.bezierCurveTo(-22, 11, -11, 18, 0, 18); c.bezierCurveTo(11, 18, 22, 11, 19.5, 0);
    for (let i = 0; i < 7; i++) c.quadraticCurveTo(19.5 - (i + 0.5) * 5.57, 3.2, 19.5 - (i + 1) * 5.57, 0);
    c.closePath();
    fs(c, shellA, 2.2);
    c.save(); c.clip();
    c.strokeStyle = rgba(shellB, 0.75); c.lineWidth = 1.3;
    c.beginPath(); for (let i = 0; i <= 7; i++) { c.moveTo(0, 18); c.lineTo(19.5 - i * 5.57, 0); } c.stroke();
    c.strokeStyle = rgba('#ffffff', 0.5); c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 7; i++) { c.moveTo(0, 18); c.lineTo(19.5 - (i + 0.5) * 5.57, 0); } c.stroke();
    ell(c, -7, 6, 8, 2.6, 0.5); c.fillStyle = rgba('#ffffff', 0.28); c.fill();
    c.restore();
    c.restore();
  };
  shell(-1);
  // mantle + pearls
  ell(c, 0, 0, 16.5, gap * 0.5 + 2.5); fs(c, '#d64a9a', 1.6);
  ell(c, 0, -0.5, 13, gap * 0.5 + 0.5); c.fillStyle = '#ff9fd0'; c.fill();
  const pr = 5.6 + lvl * 0.7;
  const pearls = br === 'a' && lvl >= 2 ? [[-9, 1, 0.68], [9, 1, 0.68], [0, 0, 1]] : [[0, 0, 1]];
  for (const [px, py, k] of pearls) {
    c.globalCompositeOperation = 'lighter'; drawGlow(c, '#fff4ff', px, py, pr * k * 2.4, 0.5); c.globalCompositeOperation = 'source-over';
    circ(c, px, py, pr * k); fs(c, '#fffaf6', 1.6);
    circ(c, px - pr * k * 0.32, py - pr * k * 0.36, pr * k * 0.3); c.fillStyle = '#ffffff'; c.fill();
    circ(c, px + pr * k * 0.3, py + pr * k * 0.3, pr * k * 0.28); c.fillStyle = rgba('#f4c8e8', 0.6); c.fill();
  }
  if (lvl >= 3 && br === 'a') { c.globalCompositeOperation = 'lighter'; drawGlow(c, '#ffe27a', 0, 0, 26, 0.5 + 0.2 * Math.sin(T * 1)); c.globalCompositeOperation = 'source-over'; }
  shell(1);
  if (snapper) {
    const n = lvl >= 3 ? 6 : 5, tl = lvl >= 3 ? 6 : 4.5;
    c.fillStyle = '#fff8ee';
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 6.2;
      c.beginPath(); c.moveTo(x - 2.4, gap * 0.5 + 0.6); c.lineTo(x, gap * 0.5 - tl); c.lineTo(x + 2.4, gap * 0.5 + 0.6); c.closePath(); fs(c, '#fff8ee', 1);
      c.beginPath(); c.moveTo(x - 2.4, -gap * 0.5 - 0.6); c.lineTo(x, -gap * 0.5 + tl); c.lineTo(x + 2.4, -gap * 0.5 - 0.6); c.closePath(); fs(c, '#fff8ee', 1);
    }
  }
  if (rc > 0 && snapper) { c.globalCompositeOperation = 'lighter'; drawGlow(c, '#ffd7ee', 0, 0, 42 * rc + 14, rc * 0.7); c.globalCompositeOperation = 'source-over'; }
}

const TOWER_FN = { shrimp, urchin, cone, jelly, eel, archer, lantern, clam };
export const TOWER_SCALE = 1.45;
export const TW_LOOP = 2.4, TW_W0 = TAU / TW_LOOP; // animation loop of the baked towers (all sprite sines use integer multiples of TW_W0)
// Live (un-baked) draw: used for the placement ghost and icons. S.time is a PHASE in radians (seconds * TW_W0).
export function drawTowerSprite(c, t, S) {
  const f = TOWER_FN[t.type];
  if (!f) return;
  c.save();
  c.translate(t.x, t.y);
  const sc = (1 + 0.06 * t.level) * TOWER_SCALE * S.pop;
  c.scale(sc, sc);
  f(c, t, S);
  c.restore();
}
export function drawTowerIconSprite(c, type, x, y, size, time = 0, lvl = 0, br = null) {
  const f = TOWER_FN[type];
  if (!f) return;
  const t = { uid: 1, type, x: 0, y: 0, level: lvl, branch: br };
  c.save(); c.translate(x, y); const k = size / 56; c.scale(k, k);
  f(c, t, { time: time * TW_W0, aim: -0.6, recoil: 0, income: 0, pop: 1 });
  c.restore();
}

// ---- baked tower atlases: one canvas per (type, level, branch); NF animation frames, drawn rotation-free (aim is applied at draw time).
// Resolution follows the on-screen scale so the bitmaps are drawn ~1:1.
let BAKE_RES = 1;
export function setBakeScale(k) {
  const r = Math.min(2.5, Math.max(1, Math.ceil(k * 4 - 0.02) / 4));
  if (r === BAKE_RES) return false;
  BAKE_RES = r; twCache.clear(); atlases.clear();
  return true;
}
const TW_NF = 24, CLAM_POSES = 9;
const TW_R = { shrimp: 58, urchin: 48, cone: 54, jelly: 47, eel: 38, archer: 55, lantern: 54, clam: 41 };
const twCache = new Map();
export function towerAtlas(type, lvl, br) {
  const key = type + lvl + (br || '');
  let a = twCache.get(key);
  if (a) return a;
  const f = TOWER_FN[type], res = BAKE_RES;
  const sc = (1 + 0.06 * lvl) * TOWER_SCALE, R = Math.ceil(TW_R[type] * sc);
  const cp = Math.ceil(R * 2 * res), nF = type === 'clam' ? CLAM_POSES : TW_NF;
  const cols = Math.max(1, Math.min(nF, Math.floor(4096 / cp))), rows = Math.ceil(nF / cols);
  const cv = mkCanvas(cols * cp, rows * cp), c = cv.getContext('2d');
  const tw = { uid: 0, type, x: 0, y: 0, level: lvl, branch: br };
  const S = { time: 0, aim: 0, recoil: 0, income: 0, pop: 1, bake: 1, open: undefined };
  for (let i = 0; i < nF; i++) {
    if (type === 'clam') { S.open = i / (CLAM_POSES - 1); S.time = 0; } else S.time = (i / nF) * TAU;
    c.save(); c.translate((i % cols) * cp + cp / 2, Math.floor(i / cols) * cp + cp / 2); c.scale(sc * res, sc * res);
    f(c, tw, S); c.restore();
  }
  a = { cv, cp, cols, nF, R, sc, res };
  twCache.set(key, a);
  return a;
}
// Draw a baked tower. S: { time (sec), aim, recoil 0..1, income 0..1, pop }. Recoil / flash are applied as cheap live transforms + additive glows.
export function drawTowerBaked(c, t, S, bk, btx, bty) {
  const type = t.type, lvl = t.level, br = t.branch, rc = S.recoil;
  const at = towerAtlas(type, lvl, br);
  let fi;
  if (type === 'clam') {
    const T = S.time * TW_W0 + t.uid * 1.2;
    let open = br === 'b' ? 0.7 + Math.sin(T) * 0.1 : 0.55 + Math.sin(T) * 0.12 + S.income * 0.35;
    if (br === 'b' && rc > 0) open = (1 - rc) * 0.25;
    fi = Math.max(0, Math.min(CLAM_POSES - 1, Math.round(open * (CLAM_POSES - 1))));
  } else fi = (((S.time / TW_LOOP + t.uid * 0.618034) % 1) * at.nF) | 0;
  const sc = at.sc, h = at.R / sc, sx = (fi % at.cols) * at.cp, sy = ((fi / at.cols) | 0) * at.cp;
  const fast = bk !== undefined;
  const ang = type === 'lantern' || AIM_TYPES[type] ? S.aim : 0, k = sc * S.pop;
  if (fast) { const ca = Math.cos(ang) * k * bk, sa = Math.sin(ang) * k * bk; c.setTransform(ca, sa, -sa, ca, btx + t.x * bk, bty + t.y * bk); }
  else { c.save(); c.translate(t.x, t.y); if (ang) c.rotate(ang); c.scale(k, k); }
  if (rc > 0) {
    if (type === 'shrimp') c.translate(-rc * 3, 0);
    else if (type === 'cone') c.translate(-rc * 4, 0);
    else if (type === 'archer') c.translate(-rc * 3, 0);
    else if (type === 'urchin') { const q = 1 + rc * 0.12; c.scale(q, q); }
    else if (type === 'jelly') c.scale(1 + rc * 0.16, 1 - rc * 0.1);
  }
  if (type === 'lantern') {
    const pulse = 0.75 + 0.25 * Math.sin(S.time * TW_W0 + t.uid * 1.6);
    c.globalCompositeOperation = 'lighter';
    drawGlow(c, br === 'b' ? '#ff9af0' : '#fff08a', 22, -6, (46 + lvl * 8) * pulse + rc * 22, 0.55 + 0.25 * lvl / 3);
    c.globalCompositeOperation = 'source-over';
  }
  c.drawImage(at.cv, sx, sy, at.cp, at.cp, -h, -h, h * 2, h * 2);
  const sight = (type === 'shrimp' && br === 'b') || (type === 'cone' && lvl >= 2 && br === 'a');
  if (rc > 0 || sight) {
    c.globalCompositeOperation = 'lighter';
    switch (type) {
      case 'shrimp': if (rc > 0) drawGlow(c, br === 'a' ? '#8ff0ff' : '#ffe0b0', 31 - rc * 5, 9.5, 18 * rc + 6, rc); break;
      case 'urchin': drawGlow(c, '#c9a0ff', 0, 0, 30 + rc * 12, rc * 0.9); break;
      case 'cone': if (rc > 0) drawGlow(c, br === 'b' && lvl >= 3 ? '#c27bff' : '#ffd36a', 45 - rc * 8, 0, 7 + rc * 10, 0.2 + rc * 0.7); break;
      case 'jelly': drawGlow(c, br === 'b' ? '#ff9ad2' : '#8fd3ff', 0, 2, 34 + rc * 14, rc * 0.5); break;
      case 'eel': drawGlow(c, '#ffffaa', 12, 0, 22 * rc + 10, rc * 0.55); break;
      case 'archer': drawGlow(c, '#bffaff', 34 + lvl * 2.6, 0, 8 + rc * 10, rc); break;
      case 'lantern': if (lvl >= 3 && br === 'b') drawGlow(c, '#ffffff', 24, -9, 60 * rc + 20, rc); break;
      case 'clam': if (br === 'b') drawGlow(c, '#ffd7ee', 0, 0, 42 * rc + 14, rc * 0.7); break;
    }
    c.globalCompositeOperation = 'source-over';
    if (sight) {
      c.setLineDash(type === 'shrimp' ? [3, 4] : [2, 4]); c.lineWidth = 1; c.beginPath();
      if (type === 'shrimp') { c.strokeStyle = 'rgba(255,58,58,0.5)'; c.moveTo(36, 11); c.lineTo(82, 11); }
      else { c.strokeStyle = 'rgba(255,233,168,0.4)'; c.moveTo(49 - rc * 8, 0); c.lineTo(70, 0); }
      c.stroke(); c.setLineDash([]);
    }
  }
  if (!fast) c.restore();
}
const AIM_TYPES = { shrimp: 1, cone: 1, eel: 1, archer: 1 };

// ======================================================================= ENEMIES
// Enemy sprites are drawn with S.ph (phase 0..2PI, all animation uses integer frequencies so the loop is seamless)
// and baked into frame atlases (see enemyAtlas) so 150 enemies cost a handful of canvas calls each.
const BX = new Float32Array(64), BY = new Float32Array(64);
function blob(c, r, n, T, amp, ph) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const rr = r * (1 + amp * Math.sin(a * 3 + T * 2 + ph) + amp * 0.7 * Math.sin(a * 5 - T * 3 + ph * 2) + amp * 0.4 * Math.sin(a * 2 + T));
    BX[i] = Math.cos(a) * rr; BY[i] = Math.sin(a) * rr;
  }
  c.beginPath();
  c.moveTo((BX[n - 1] + BX[0]) / 2, (BY[n - 1] + BY[0]) / 2);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; c.quadraticCurveTo(BX[i], BY[i], (BX[i] + BX[j]) / 2, (BY[i] + BY[j]) / 2); }
  c.closePath();
}

function slick(c, e, S) {
  const r = e.r, T = S.ph;
  c.save(); c.rotate(S.ang || 0);
  blob(c, r, 11, T, 0.07, e.id); fs(c, '#2c2548', 2.4);
  blob(c, r * 0.8, 11, T + 1, 0.08, e.id + 3); c.fillStyle = rgba('#6a58b8', 0.45); c.fill();
  c.lineWidth = 2.4; c.lineCap = 'round';
  const arcs = [['#7af3ff', -2.5, -1.7], ['#ff7ad9', -1.7, -0.9], ['#ffe96a', -0.9, -0.2]];
  for (const [col, a0, a1] of arcs) { c.strokeStyle = rgba(col, 0.85); c.beginPath(); c.arc(0, 0, r * 0.6, a0 + Math.sin(T) * 0.15, a1 + Math.sin(T) * 0.15); c.stroke(); }
  eye(c, r * 0.35, -r * 0.3, r * 0.2, 0, '#ffe96a', '#2a0a10'); eye(c, r * 0.35, r * 0.3, r * 0.2, 0, '#ffe96a', '#2a0a10');
  c.restore();
}

const BEAD_COL = ['#f4a6c8', '#a6e4f4', '#f4e3a6', '#c8a6f4'];
function bead(c, e, S) {
  const r = e.r, T = S.ph * 2, col = BEAD_COL[(e.vid || 0) & 3];
  for (let k = 0; k < 2; k++) { const a = T + k * Math.PI; circ(c, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.5); fs(c, shade(BEAD_COL[((e.vid || 0) + k + 1) & 3], -0.05), 1.3); }
  circ(c, 0, 0, r * 0.95); fs(c, col, 1.8);
  circ(c, -r * 0.3, -r * 0.3, r * 0.28); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
}

function bag(c, e, S) {
  const r = e.r, T = S.ph;
  c.rotate(S.ang + Math.sin(T) * 0.15);
  const fl = Math.sin(T * 5) * r * 0.07;
  for (const s of [-1, 1]) { ell(c, -r * 1.0, s * r * 0.4, r * 0.34, r * 0.22, s * 0.5); fs(c, null, 2.2, '#4b7a96'); }
  c.beginPath(); c.moveTo(r * 1.0, 0);
  c.bezierCurveTo(r * 0.95, -r * 0.55, r * 0.35, -r * 0.85, -r * 0.2, -r * 0.8);
  c.lineTo(-r * 0.7, -r * 0.95 + fl); c.lineTo(-r * 0.85, -r * 0.4); c.lineTo(-r * 0.75, r * 0.1 - fl); c.lineTo(-r * 0.85, r * 0.5); c.lineTo(-r * 0.7, r * 0.95 - fl);
  c.lineTo(-r * 0.2, r * 0.8);
  c.bezierCurveTo(r * 0.35, r * 0.85, r * 0.95, r * 0.55, r * 1.0, 0); c.closePath();
  fs(c, 'rgba(226,246,255,0.92)', 2.2, '#4b7a96');
  c.strokeStyle = 'rgba(120,170,200,0.7)'; c.lineWidth = 1.2;
  line(c, r * 0.5, -r * 0.3, -r * 0.3, -r * 0.1); c.stroke(); line(c, r * 0.4, r * 0.35, -r * 0.4, r * 0.2); c.stroke(); line(c, r * 0.1, 0, -r * 0.6, r * 0.45); c.stroke();
  ell(c, r * 0.25, -r * 0.4, r * 0.32, r * 0.13, -0.3); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
  circ(c, r * 0.2, r * 0.12, r * 0.14); c.fillStyle = 'rgba(255,120,150,0.5)'; c.fill();
}

function lion(c, e, S) {
  const r = e.r, T = S.ph;
  c.rotate(S.ang);
  c.save(); c.translate(-r * 1.1, 0); c.rotate(Math.sin(T * 4) * 0.35);
  c.beginPath(); c.moveTo(r * 0.3, 0); c.lineTo(-r * 0.9, -r * 0.7); c.quadraticCurveTo(-r * 0.5, 0, -r * 0.9, r * 0.7); c.closePath(); fs(c, '#ffb59e', 1.8); c.restore();
  for (const s of [-1, 1]) {
    c.save(); c.translate(r * 0.1, s * r * 0.35); c.rotate(s * (0.9 + Math.sin(T * 2 + s) * 0.12));
    c.beginPath(); c.moveTo(0, 0);
    for (let i = 0; i <= 6; i++) { const a = -0.9 + i * 0.3; c.lineTo(Math.cos(a) * r * 1.35 * (i & 1 ? 0.88 : 1) - r * 0.2, s * Math.abs(Math.sin(a)) * r * 1.2); }
    c.closePath(); fs(c, 'rgba(255,200,170,0.75)', 1.6);
    c.strokeStyle = 'rgba(232,85,58,0.9)'; c.lineWidth = 1.3;
    for (let i = 1; i < 6; i++) { const a = -0.9 + i * 0.3; line(c, 0, 0, Math.cos(a) * r * 1.3 - r * 0.2, s * Math.abs(Math.sin(a)) * r * 1.15); c.stroke(); }
    c.restore();
  }
  ell(c, 0, 0, r * 1.2, r * 0.66); fs(c, '#e8553a', 2.2);
  c.save(); c.clip();
  c.fillStyle = '#fff3ea';
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * r * 0.42 - r * 0.07, -r); c.lineTo(i * r * 0.42 + r * 0.1, -r); c.lineTo(i * r * 0.42 + r * 0.03, r); c.lineTo(i * r * 0.42 - r * 0.14, r); c.fill(); }
  c.restore();
  ell(c, 0, 0, r * 1.2, r * 0.66); c.strokeStyle = OUT; c.lineWidth = 2.2; c.stroke();
  eye(c, r * 0.82, -r * 0.24, r * 0.2); eye(c, r * 0.82, r * 0.24, r * 0.2);
}

function starfish(c, e, S) {
  const r = e.r;
  star(c, 0, 0, r * 1.08, r * 0.46, 5, -Math.PI / 2); fs(c, '#ff8c3a', 2.6);
  c.fillStyle = '#c4551a';
  c.beginPath();
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * TAU / 5; for (let i = 1; i <= 3; i++) { const x = Math.cos(a) * r * (0.28 + i * 0.2), y = Math.sin(a) * r * (0.28 + i * 0.2), rr = r * (0.14 - i * 0.02); c.moveTo(x + rr, y); c.arc(x, y, rr, 0, TAU); } }
  c.fill();
  c.fillStyle = '#ffeabd'; c.strokeStyle = OUT; c.lineWidth = 1.2;
  c.beginPath();
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + k * TAU / 5;
    for (const [rad, side] of [[0.55, 1], [0.55, -1], [0.82, 1], [0.82, -1]]) {
      const bx = Math.cos(a) * r * rad + Math.cos(a + 1.57) * side * r * 0.1, by = Math.sin(a) * r * rad + Math.sin(a + 1.57) * side * r * 0.1;
      c.moveTo(bx + Math.cos(a + 1.57) * 2, by + Math.sin(a + 1.57) * 2); c.lineTo(bx + Math.cos(a + 1.57 * side) * r * 0.2, by + Math.sin(a + 1.57 * side) * r * 0.2); c.lineTo(bx - Math.cos(a + 1.57) * 2, by - Math.sin(a + 1.57) * 2); c.closePath();
    }
  }
  c.fill(); c.stroke();
  circ(c, 0, 0, r * 0.4); fs(c, '#ff6a1a', 2);
  eye(c, r * 0.15, -r * 0.14, r * 0.12, 0); eye(c, r * 0.15, r * 0.14, r * 0.12, 0);
  c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(r * 0.02, -r * 0.3); c.lineTo(r * 0.3, -r * 0.2); c.moveTo(r * 0.02, r * 0.3); c.lineTo(r * 0.3, r * 0.2); c.stroke();
}

function tide(c, e, S) {
  const r = e.r, T = S.ph;
  c.globalCompositeOperation = 'lighter'; drawGlow(c, '#ff3060', 0, 0, r * 2.4, 0.5 + 0.2 * Math.sin(T * 3)); c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 6; i++) {
    const a = T + (i / 6) * TAU, d = r * 0.62 + Math.sin(T * 2 + i) * r * 0.1;
    circ(c, Math.cos(a) * d, Math.sin(a) * d, r * 0.42); fs(c, i & 1 ? '#b81a40' : '#d22b4a', 2);
    circ(c, Math.cos(a) * d - r * 0.1, Math.sin(a) * d - r * 0.12, r * 0.12); c.fillStyle = rgba('#ff9fb4', 0.8); c.fill();
  }
  circ(c, 0, 0, r * 0.72); fs(c, '#d22b4a', 2.4);
  circ(c, -r * 0.12, -r * 0.16, r * 0.5); c.fillStyle = rgba('#ff6a8a', 0.55); c.fill();
  const k = r * 0.38;
  c.beginPath(); c.rect(-k * 0.34, -k, k * 0.68, k * 2); c.rect(-k, -k * 0.34, k * 2, k * 0.68);
  fs(c, '#f4fff4', 2, '#0a4a2a');
  c.globalCompositeOperation = 'lighter'; drawGlow(c, '#7dff9c', 0, 0, r * 0.9, 0.5 + 0.2 * Math.sin(T * 4)); c.globalCompositeOperation = 'source-over';
}

function netE(c, e, S) {
  const r = e.r;
  circ(c, 0, 0, r); c.fillStyle = 'rgba(140,175,180,0.22)'; c.fill();
  c.strokeStyle = 'rgba(170,200,205,0.9)'; c.lineWidth = 1.3;
  c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke();
  for (const k of [0.34, 0.66]) { c.beginPath(); for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU, rr = r * k * (1 + Math.sin(i * 2.3 + e.id) * 0.05); if (i) c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.stroke(); }
  circ(c, 0, 0, r); c.strokeStyle = OUT; c.lineWidth = 4; c.stroke(); c.strokeStyle = '#a8bcc0'; c.lineWidth = 2.4; c.stroke();
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; circ(c, Math.cos(a) * r, Math.sin(a) * r, 3.4); fs(c, i % 2 ? '#ff7a3a' : '#ffd25a', 1.4); }
  c.fillStyle = 'rgba(6,30,50,0.65)'; ell(c, r * 0.35, -r * 0.3, r * 0.18, r * 0.12, 0.6); c.fill();
  eye(c, -r * 0.18, -r * 0.05, r * 0.13, 0, '#e8ffff', '#10301f'); eye(c, r * 0.18, -r * 0.05, r * 0.13, 0, '#e8ffff', '#10301f');
}

function ghost(c, e, S) {
  const r = e.r, T = S.ph, hid = !!S.hid;
  c.rotate(S.ang);
  const out = hid ? 'rgba(232,251,255,0.9)' : OUT;
  const fill = hid ? 'rgba(210,245,255,0.06)' : 'rgba(196,238,246,0.7)';
  for (let i = 4; i >= 0; i--) {
    const x = -r * 0.4 - i * r * 0.42, y = Math.sin(T * 5 - i * 0.8) * r * 0.2;
    ell(c, x, y, r * (0.62 - i * 0.07), r * (0.5 - i * 0.07), 0); fs(c, fill, 1.6, out);
  }
  c.save(); c.translate(-r * 2.4, Math.sin(T * 5 - 3.2) * r * 0.2);
  for (let k = -1; k <= 1; k++) { c.save(); c.rotate(k * 0.45); ell(c, -r * 0.35, 0, r * 0.4, r * 0.18); fs(c, fill, 1.3, out); c.restore(); }
  c.restore();
  ell(c, r * 0.35, 0, r * 0.95, r * 0.62); fs(c, fill, 2, out);
  if (!hid) { ell(c, r * 0.1, 0, r * 0.4, r * 0.18); c.fillStyle = rgba('#ff9ec4', 0.7); c.fill(); }
  c.strokeStyle = out; c.lineWidth = 1.2;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(r * 1.1, s * r * 0.2); c.quadraticCurveTo(r * 2, s * r * (0.9 + Math.sin(T * 3) * 0.2), r * 2.6, s * r * 0.4); c.stroke(); }
  for (const s of [-1, 1]) { circ(c, r * 1.0, s * r * 0.42, r * 0.17); c.fillStyle = hid ? '#cfefff' : '#10151f'; c.fill(); }
}

function split(c, e, S) {
  const r = e.r, T = S.ph;
  blob(c, r, 13, T, 0.06, e.id); fs(c, '#5b4a2a', 2.6);
  blob(c, r * 0.75, 13, T + 2, 0.08, e.id + 1); c.fillStyle = rgba('#8a7240', 0.55); c.fill();
  for (let k = 0; k < 3; k++) {
    const a = T + k * TAU / 3, d = r * 0.58;
    const x = Math.cos(a) * d, y = Math.sin(a) * d, rr = r * (0.36 + Math.sin(T * 3 + k) * 0.03);
    circ(c, x, y, rr); fs(c, '#7b6234', 2);
    circ(c, x - rr * 0.25, y - rr * 0.3, rr * 0.22); c.fillStyle = rgba('#d8c48a', 0.7); c.fill();
    eye(c, x - rr * 0.28, y + rr * 0.1, rr * 0.2, a, '#ffe96a', '#2a0a10'); eye(c, x + rr * 0.28, y + rr * 0.1, rr * 0.2, a, '#ffe96a', '#2a0a10');
  }
  for (let i = 0; i < 3; i++) { const ph = (T / TAU + i / 3) % 1; circ(c, Math.sin(i * 7 + e.id) * r * 0.5, -ph * r * 1.3 + r * 0.2, 2.2 * (1 - ph) + 0.6); c.strokeStyle = rgba('#cceeee', 0.6 * (1 - ph)); c.lineWidth = 1; c.stroke(); }
}

function trawler(c, e, S) {
  const r = e.r, T = S.ph;
  c.rotate(S.ang);
  c.save();
  c.beginPath(); c.moveTo(-r * 1.4, -r * 0.55); c.lineTo(-r * 2.9, -r * 1.1 + Math.sin(T * 2) * 3); c.lineTo(-r * 3.1, r * 1.1 + Math.sin(T * 2 + 1) * 3); c.lineTo(-r * 1.4, r * 0.55); c.closePath();
  c.fillStyle = 'rgba(150,180,185,0.2)'; c.fill();
  c.strokeStyle = 'rgba(180,205,210,0.7)'; c.lineWidth = 1.2; c.stroke();
  for (let i = 1; i < 5; i++) { const k = i / 5; line(c, -r * 1.4, -r * 0.55 + k * r * 1.1, -r * (2.9 + k * 0.2), -r * 1.1 + k * r * 2.2 + Math.sin(T * 2 + k * 2) * 3); c.stroke(); }
  for (let i = 1; i < 4; i++) { const k = i / 4; line(c, -r * (1.4 + k * 1.6), -r * (0.55 + k * 0.55), -r * (1.4 + k * 1.7), r * (0.55 + k * 0.55)); c.stroke(); }
  c.restore();
  c.beginPath(); c.moveTo(r * 1.55, 0); c.quadraticCurveTo(r * 1.2, -r * 0.75, r * 0.3, -r * 0.82); c.lineTo(-r * 1.4, -r * 0.8); c.lineTo(-r * 1.5, -r * 0.55); c.lineTo(-r * 1.5, r * 0.55); c.lineTo(-r * 1.4, r * 0.8); c.lineTo(r * 0.3, r * 0.82); c.quadraticCurveTo(r * 1.2, r * 0.75, r * 1.55, 0); c.closePath();
  fs(c, '#6a7580', 3);
  c.beginPath(); c.moveTo(r * 1.35, 0); c.quadraticCurveTo(r * 1.05, -r * 0.55, r * 0.3, -r * 0.6); c.lineTo(-r * 1.3, -r * 0.58); c.lineTo(-r * 1.3, r * 0.58); c.lineTo(r * 0.3, r * 0.6); c.quadraticCurveTo(r * 1.05, r * 0.55, r * 1.35, 0); c.closePath();
  fs(c, '#8e9aa5', 1.6);
  c.fillStyle = 'rgba(176,92,44,0.65)'; ell(c, -r * 0.3, -r * 0.4, r * 0.3, r * 0.1, 0.2); c.fill(); ell(c, r * 0.5, r * 0.35, r * 0.22, r * 0.1, -0.3); c.fill(); ell(c, -r * 1.0, r * 0.3, r * 0.25, r * 0.12, 0.4); c.fill();
  c.strokeStyle = '#d23b3b'; c.lineWidth = 3; c.beginPath(); c.moveTo(r * 1.2, 0); c.lineTo(r * 0.3, -r * 0.5); c.moveTo(r * 1.2, 0); c.lineTo(r * 0.3, r * 0.5); c.stroke();
  c.beginPath(); c.rect(-r * 0.75, -r * 0.42, r * 0.85, r * 0.84); fs(c, '#e4eaee', 2.4);
  c.beginPath(); c.rect(-r * 0.62, -r * 0.3, r * 0.6, r * 0.6); fs(c, '#c4ced6', 1.6);
  c.fillStyle = '#2a6a9a'; c.fillRect(-r * 0.12, -r * 0.34, r * 0.14, r * 0.68);
  circ(c, -r * 0.45, 0, r * 0.2); fs(c, '#3a4048', 2); circ(c, -r * 0.45, 0, r * 0.1); c.fillStyle = '#10151a'; c.fill();
  c.strokeStyle = '#ffd25a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-r * 1.2, 0); c.lineTo(-r * 0.3, -r * 0.7); c.stroke();
  c.beginPath(); c.rect(-r * 1.45, -r * 0.18, r * 0.35, r * 0.36); fs(c, '#d8aa2a', 1.6);
  for (let i = 0; i < 3; i++) { const ph = (T / TAU + i / 3) % 1; circ(c, -r * 0.45 - ph * r * 0.8, -ph * r * 0.5, 4 + ph * 7); c.fillStyle = rgba('#aab2b8', 0.4 * (1 - ph)); c.fill(); }
  c.globalCompositeOperation = 'lighter';
  const bl = 0.5 + 0.5 * Math.sin(T * 6);
  drawGlow(c, '#ff3030', r * 1.2, -r * 0.55, 11, bl); drawGlow(c, '#3aff6a', r * 1.2, r * 0.55, 9, 1 - bl);
  c.globalCompositeOperation = 'source-over';
}

function leviathan(c, e, S) {
  const r = e.r, T = S.ph;
  c.rotate(S.ang);
  const pulse = 0.6 + 0.4 * Math.sin(T * 3);
  c.globalCompositeOperation = 'lighter'; drawGlow(c, '#ff3a2a', r * 0.2, 0, r * 2.2, 0.28 + pulse * 0.15); c.globalCompositeOperation = 'source-over';
  c.lineCap = 'round';
  for (const pass of [0, 1]) {
    c.strokeStyle = pass ? '#6a5a70' : OUT; c.lineWidth = pass ? 4.5 : 8;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-r * 0.6, s * r * 0.5); c.bezierCurveTo(-r * 1.4, s * r * (0.9 + Math.sin(T * 2) * 0.15), -r * 1.8, s * r * 0.3, -r * 2.3, s * r * 0.6 + Math.sin(T * 2 + s) * 6); c.stroke(); }
  }
  c.beginPath(); c.moveTo(r * 1.2, 0); c.lineTo(r * 0.7, -r * 0.95); c.lineTo(-r * 0.7, -r * 1.05); c.lineTo(-r * 1.3, -r * 0.6); c.lineTo(-r * 1.3, r * 0.6); c.lineTo(-r * 0.7, r * 1.05); c.lineTo(r * 0.7, r * 0.95); c.closePath();
  fs(c, '#4a3a4e', 3.4);
  c.beginPath(); c.moveTo(r * 1.0, 0); c.lineTo(r * 0.62, -r * 0.75); c.lineTo(-r * 0.62, -r * 0.82); c.lineTo(-r * 1.1, -r * 0.5); c.lineTo(-r * 1.1, r * 0.5); c.lineTo(-r * 0.62, r * 0.82); c.lineTo(r * 0.62, r * 0.75); c.closePath();
  fs(c, '#6a5470', 2);
  c.strokeStyle = 'rgba(20,10,24,0.6)'; c.lineWidth = 1.6;
  c.beginPath(); for (let i = -3; i <= 3; i++) { c.moveTo(i * r * 0.3 - r * 0.2, -r * 0.8); c.lineTo(i * r * 0.3 - r * 0.2, r * 0.8); } c.moveTo(-r * 1.0, 0); c.lineTo(r * 0.9, 0); c.stroke();
  c.fillStyle = '#9a8aa6'; c.strokeStyle = OUT; c.lineWidth = 1.5;
  c.beginPath(); for (let i = 0; i < 6; i++) { for (const s of [-1, 1]) { const x = -r * 0.9 + i * r * 0.32; c.moveTo(x - 4, s * r * 0.85); c.lineTo(x, s * r * 1.12); c.lineTo(x + 4, s * r * 0.85); c.closePath(); } } c.fill(); c.stroke();
  c.save(); c.translate(r * 1.15, 0); c.rotate(T);
  circ(c, 0, 0, r * 0.42); fs(c, '#3a2c3e', 2.4);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(Math.cos(a - 0.2) * r * 0.38, Math.sin(a - 0.2) * r * 0.38); c.lineTo(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66); c.lineTo(Math.cos(a + 0.2) * r * 0.38, Math.sin(a + 0.2) * r * 0.38); c.closePath(); fs(c, '#c8b8d0', 1.6); }
  circ(c, 0, 0, r * 0.16); fs(c, '#ff4a3a', 1.6);
  c.restore();
  circ(c, r * 0.1, 0, r * 0.34); fs(c, '#2a1c2e', 2.4);
  circ(c, r * 0.1, 0, r * 0.22); fs(c, '#ff3a3a', 1.6);
  c.globalCompositeOperation = 'lighter'; drawGlow(c, '#ff5a3a', r * 0.1, 0, r * 0.9, 0.6 + pulse * 0.3);
  drawGlow(c, '#ffb04a', -r * 1.2, 0, r * 0.7, 0.4 + pulse * 0.3);
  for (const s of [-1, 1]) drawGlow(c, '#ff4a2a', r * 0.8, s * r * 0.7, 9, pulse);
  c.globalCompositeOperation = 'source-over';
  ell(c, r * 0.05, -r * 0.1, r * 0.1, r * 0.06, -0.5); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fill();
}

const ENEMY_FN = { slick, bead, bag, lion, star: starfish, tide, net: netE, ghost, split, trawler, leviathan };
// ext: half-extent of the drawing in units of r; orient: rotate by heading at draw time; spin: slow constant rotation at draw time
const EN_META = {
  slick: { ext: 1.45, orient: 1 }, bead: { ext: 2.1, variants: 4 }, bag: { ext: 1.75, orient: 1 }, lion: { ext: 2.5, orient: 1 },
  star: { ext: 1.4, spin: 0.25 }, tide: { ext: 2.5 }, net: { ext: 1.25, spin: 0.15 }, ghost: { ext: 3.0, orient: 1, variants: 2 },
  split: { ext: 1.7 }, trawler: { ext: 3.4, orient: 1, res: 1.5 }, leviathan: { ext: 2.8, orient: 1, res: 1.5 },
};
export const ENEMY_META = EN_META;
export const enemyScale = (def) => (def.boss ? 1.05 : def.id === 'bead' ? 1.5 : 1.25);
export const LOOP = 2.4; // seconds per animation loop
const NF = 24;
const atlases = new Map();
export function enemyAtlas(def, variant = 0) {
  const key = def.id + ':' + variant;
  let a = atlases.get(key);
  if (a) return a;
  const f = ENEMY_FN[def.id], meta = EN_META[def.id] || { ext: 2 };
  const k = enemyScale(def), res = BAKE_RES;
  const half = Math.ceil(meta.ext * def.r * k) + 3, cl = half * 2, cp = Math.ceil(cl * res);
  const cols = Math.max(1, Math.min(NF, Math.floor(4096 / cp))), rows = Math.ceil(NF / cols);
  const cv = mkCanvas(cols * cp, rows * cp), c = cv.getContext('2d');
  const e = { id: 3, vid: variant, type: def.id, def, r: def.r };
  const S = { ph: 0, ang: 0, hid: variant === 1 && def.id === 'ghost' ? false : def.id === 'ghost', vis: 1 };
  if (def.id === 'ghost') S.hid = variant === 0;
  for (let i = 0; i < NF; i++) {
    S.ph = (i / NF) * TAU;
    c.save(); c.translate((i % cols) * cp + cp / 2, Math.floor(i / cols) * cp + cp / 2); c.scale(res * k, res * k);
    if (f) f(c, e, S); else { circ(c, 0, 0, def.r); fs(c, def.color, 2); }
    c.restore();
  }
  a = { cv, cl, cp, cols, nF: NF, half, meta, k };
  atlases.set(key, a);
  return a;
}
export function drawEnemySprite(c, e, S) {
  // live (un-baked) draw, used by tools / icons
  const f = ENEMY_FN[e.type];
  if (f) f(c, e, S); else { circ(c, 0, 0, e.r); fs(c, e.def.color, 2); }
}
export function drawEnemyIconSprite(c, type, def, x, y, size, time = 0) {
  const f = ENEMY_FN[type];
  if (!f) return;
  const e = { id: 3, vid: 0, type, def, r: def.r };
  c.save(); c.translate(x, y); const k = size / (def.r * 2.6); c.scale(k, k);
  f(c, e, { ph: (time * 2.6) % TAU, ang: -0.3, hid: false, vis: 1 });
  c.restore();
}

// Build every atlas up front, in small slices (the renderer drains this queue between frames so nothing hitches in play).
export function prewarmTasks() {
  const q = [];
  q.push(() => warmGlyphs());
  for (let i = 0; i < WARM_COUNT(); i += 16) q.push(() => warmSprites(i, i + 16));
  q.push(() => { for (const id of Object.keys(ENEMIES)) { const col = ENEMIES[id].color; for (const k of [0, 0.35, 0.5]) { const cc = k ? mix(col, '#ffffff', k) : col; glowSprite(cc); bubbleSprite(cc); } } for (const id of TOWER_ORDER) { glowSprite(TOWERS[id].color); glowSprite(mix(TOWERS[id].color, '#ffffff', 0.4)); } });
  for (const id of Object.keys(ENEMIES)) {
    const def = ENEMIES[id], nv = (EN_META[id] && EN_META[id].variants) || 1;
    for (let v = 0; v < nv; v++) q.push(() => enemyAtlas(def, v));
  }
  const order = [[0, null], [1, null], [2, 'a'], [2, 'b'], [3, 'a'], [3, 'b']];
  for (const [l, b] of order) for (const type of TOWER_ORDER) q.push(() => towerAtlas(type, l, b));
  return q;
}
