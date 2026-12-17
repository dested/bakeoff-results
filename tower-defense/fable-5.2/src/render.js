// Midnight Market — canvas renderer. Reads sim state, never writes it.
window.TDRender = (function () {
  const D = TDData, Sim = TDSim, ED = D.ENEMIES, TDEF = D.TOWERS;
  const TS = 64, W = D.COLS * TS, H = D.ROWS * TS, TAU = Math.PI * 2;
  let cv, ctx, bg;
  const glows = {}, ghostSpr = {}, stallSpr = {}, iconSpr = {};
  const parts = [], fxs = [], texts = [];
  const seen = new Map(); // enemy id -> smoothed draw state
  let time = 0, shake = 0, flash = 0;
  const FONT = '"Fredoka", "Trebuchet MS", "Segoe UI", sans-serif';

  function prng(s) { return function () { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function hex(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgba(h, a) { const c = hex(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mix(h, k, to) { const c = hex(h), t = to === undefined ? 255 : to; return 'rgb(' + c.map(v => Math.round(v + (t - v) * k)).join(',') + ')'; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function glow(color) {
    if (glows[color]) return glows[color];
    const c = mk(128, 128), g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, rgba(color, 0.9)); gr.addColorStop(0.35, rgba(color, 0.35)); gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return (glows[color] = c);
  }
  function drawGlow(x, y, r, color, a) {
    if (a <= 0.003) return;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a > 1 ? 1 : a;
    ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  // ------------------------------------------------------------ icons (drawn in a 32 box, centred)
  function icon(g, name, s, col) {
    g.save(); g.scale(s / 32, s / 32); g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = g.fillStyle = col || '#fff'; g.lineWidth = 2.4;
    switch (name) {
      case 'dumpling':
        g.beginPath(); g.moveTo(-12, 4); g.quadraticCurveTo(-10, -12, 0, -11); g.quadraticCurveTo(10, -12, 12, 4); g.quadraticCurveTo(0, 10, -12, 4); g.fill();
        g.strokeStyle = 'rgba(40,20,30,.55)'; g.lineWidth = 1.6;
        for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 4, -9 + Math.abs(i)); g.lineTo(i * 4.6, -3 + Math.abs(i) * 0.5); g.stroke(); }
        break;
      case 'wok':
        g.beginPath(); g.arc(-2, 2, 9.5, 0, Math.PI); g.closePath(); g.fill();
        g.lineWidth = 3; g.beginPath(); g.moveTo(7, 2); g.lineTo(14, -2); g.stroke();
        g.beginPath(); g.moveTo(-6, -3); g.quadraticCurveTo(-9, -8, -4, -12); g.quadraticCurveTo(-3, -8, 0, -6); g.quadraticCurveTo(0, -11, 4, -13); g.quadraticCurveTo(4, -7, 2, -3); g.closePath(); g.fill();
        break;
      case 'tea':
        g.beginPath(); g.moveTo(-9, -2); g.lineTo(7, -2); g.quadraticCurveTo(7, 10, -1, 10); g.quadraticCurveTo(-9, 10, -9, -2); g.fill();
        g.lineWidth = 2.4; g.beginPath(); g.arc(8, 3, 4, -1.2, 1.4); g.stroke();
        g.lineWidth = 1.8; g.beginPath(); g.moveTo(-4, -6); g.quadraticCurveTo(-7, -9, -4, -12); g.moveTo(2, -6); g.quadraticCurveTo(-1, -9, 2, -12); g.stroke();
        break;
      case 'lantern':
        g.beginPath(); g.ellipse(0, 1, 8.5, 9.5, 0, 0, TAU); g.fill();
        g.fillRect(-5, -12, 10, 3); g.fillRect(-5, 10, 10, 3);
        g.strokeStyle = 'rgba(40,20,30,.5)'; g.lineWidth = 1.4;
        g.beginPath(); g.ellipse(0, 1, 3.5, 9.5, 0, 0, TAU); g.stroke();
        break;
      case 'skewer':
        g.lineWidth = 2.2; g.beginPath(); g.moveTo(-13, 13); g.lineTo(13, -13); g.stroke();
        for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(i * 6.5, -i * 6.5, 4.6, 0, TAU); g.fill(); }
        break;
      case 'floss':
        g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 4); g.lineTo(0, 14); g.stroke();
        g.beginPath(); g.arc(-5, -1, 6, 0, TAU); g.arc(5, -1, 6, 0, TAU); g.arc(0, -7, 6.5, 0, TAU); g.arc(0, 2, 5, 0, TAU); g.fill();
        break;
      case 'cracker':
        g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -13); g.lineTo(0, 12); g.stroke();
        for (let i = 0; i < 3; i++) { g.save(); g.translate(i % 2 ? 5 : -5, -6 + i * 7); g.rotate(i % 2 ? 0.5 : -0.5); rr(g, -3, -5, 6, 10, 2); g.fill(); g.restore(); }
        g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 2 : 5; g.lineTo(0 + Math.cos(a) * r, -13 + Math.sin(a) * r); } g.closePath(); g.fill();
        break;
      case 'shrine':
        g.beginPath(); g.moveTo(-13, -4); g.quadraticCurveTo(0, -8, 0, -13); g.quadraticCurveTo(0, -8, 13, -4); g.lineTo(9, -2); g.lineTo(-9, -2); g.closePath(); g.fill();
        g.fillRect(-8, -1, 3, 12); g.fillRect(5, -1, 3, 12); g.fillRect(-11, 11, 22, 2.5);
        g.beginPath(); g.arc(0, 5, 3.4, 0, TAU); g.fill();
        break;
    }
    g.restore();
  }
  function iconURL(type, size, col) {
    const k = type + size + (col || '');
    if (iconSpr[k]) return iconSpr[k];
    const c = mk(size, size), g = c.getContext('2d');
    g.translate(size / 2, size / 2); icon(g, TDEF[type].icon, size * 0.82, col);
    return (iconSpr[k] = c.toDataURL());
  }

  // ------------------------------------------------------------ ghosts
  function ghostBody(g, R, ph, n) {
    const w = R, bot = R * 0.95;
    g.beginPath(); g.moveTo(-w, 0); g.bezierCurveTo(-w, -R * 1.38, w, -R * 1.38, w, 0); g.lineTo(w, bot - R * 0.2);
    for (let i = 0; i < n; i++) {
      const x1 = w - (2 * w / n) * (i + 0.5), x2 = w - (2 * w / n) * (i + 1);
      const wob = Math.sin((ph + i / n) * TAU) * R * 0.13;
      g.quadraticCurveTo(x1, bot + R * 0.3 + wob, x2, bot - R * 0.2);
    }
    g.closePath();
  }
  function drawGhost(g, type, R, ph) {
    const def = ED[type], hue = def.hue, dark = '#1a1430';
    g.save(); g.lineJoin = 'round';
    if (type === 'glutton') g.scale(1.16, 1);
    if (type === 'gust') { g.transform(1, 0, -0.35, 1, 0, 0); }
    if (type === 'wisp') {
      g.fillStyle = rgba(hue, 0.5);
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * R * 1.1, -R * 0.2 + Math.sin(ph * TAU) * R * 0.25, R * 0.75, R * 0.3, s * (0.5 + Math.sin(ph * TAU) * 0.3), 0, TAU); g.fill(); }
    }
    ghostBody(g, R, ph, type === 'sprite' || type === 'wisp' ? 3 : 4);
    const gr = g.createLinearGradient(0, -R * 1.1, 0, R * 1.2);
    gr.addColorStop(0, mix(hue, 0.55)); gr.addColorStop(0.5, hue); gr.addColorStop(1, rgba(hue, 0.25));
    g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = Math.max(1.2, R * 0.07); g.stroke();
    // inner sheen
    g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(-R * 0.35, -R * 0.62, R * 0.22, R * 0.13, -0.6, 0, TAU); g.fill();
    const ex = R * 0.34, ey = -R * 0.3;
    g.fillStyle = dark; g.strokeStyle = dark; g.lineWidth = Math.max(1.4, R * 0.09); g.lineCap = 'round';
    const eyes = () => { for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * ex, ey, R * 0.12, R * 0.17, 0, 0, TAU); g.fill(); } };
    const mouth = (rx, ry, y) => { g.beginPath(); g.ellipse(0, y === undefined ? R * 0.2 : y, R * rx, R * ry, 0, 0, TAU); g.fill(); };
    switch (type) {
      case 'glutton': eyes(); mouth(0.42, 0.3, R * 0.3); g.fillStyle = '#ff7a7a'; g.beginPath(); g.ellipse(0, R * 0.42, R * 0.22, R * 0.12, 0, 0, TAU); g.fill(); break;
      case 'picky':
        eyes(); g.beginPath(); g.moveTo(-R * 0.2, R * 0.28); g.lineTo(R * 0.2, R * 0.2); g.stroke();
        g.strokeStyle = '#ffd35a'; g.lineWidth = Math.max(1.4, R * 0.08); g.beginPath(); g.arc(ex, ey, R * 0.24, 0, TAU); g.stroke();
        g.beginPath(); g.moveTo(ex + R * 0.2, ey + R * 0.15); g.lineTo(ex + R * 0.3, R * 0.5); g.stroke();
        break;
      case 'shy':
        for (const s of [-1, 1]) { g.beginPath(); g.arc(s * ex, ey, R * 0.13, 0.15, Math.PI - 0.15); g.stroke(); }
        g.fillStyle = 'rgba(255,140,180,.6)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * R * 0.52, R * 0.02, R * 0.13, R * 0.08, 0, 0, TAU); g.fill(); }
        g.fillStyle = dark; mouth(0.07, 0.06, R * 0.22); break;
      case 'mourner':
        g.save(); ghostBody(g, R, ph, 4); g.clip(); g.fillStyle = 'rgba(16,40,52,.72)'; g.beginPath(); g.ellipse(0, -R * 0.95, R * 1.25, R * 0.62, 0, 0, TAU); g.fill(); g.restore();
        g.fillStyle = dark; eyes(); g.beginPath(); g.arc(0, R * 0.36, R * 0.16, Math.PI + 0.3, -0.3); g.stroke();
        g.fillStyle = '#bff'; g.beginPath(); g.ellipse(ex + R * 0.02, ey + R * 0.32, R * 0.06, R * 0.1, 0, 0, TAU); g.fill(); break;
      case 'nester':
        eyes(); mouth(0.1, 0.1, R * 0.02);
        g.fillStyle = 'rgba(255,255,255,.75)'; for (const p of [[-0.35, 0.5], [0, 0.6], [0.35, 0.5], [0, 0.32]]) { g.beginPath(); g.arc(p[0] * R, p[1] * R, R * 0.14, 0, TAU); g.fill(); }
        break;
      case 'gust':
        eyes(); mouth(0.1, 0.07); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = Math.max(1.2, R * 0.08);
        for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-R * 1.25, -R * 0.5 + i * R * 0.5); g.lineTo(-R * (1.9 + (i % 2) * 0.4), -R * 0.5 + i * R * 0.5); g.stroke(); }
        break;
      case 'wailer':
        g.beginPath(); g.moveTo(-ex - R * 0.2, ey - R * 0.3); g.lineTo(-ex + R * 0.14, ey - R * 0.14); g.moveTo(ex + R * 0.2, ey - R * 0.3); g.lineTo(ex - R * 0.14, ey - R * 0.14); g.stroke();
        eyes(); mouth(0.24, 0.36, R * 0.36); break;
      case 'king': {
        g.beginPath(); g.moveTo(-ex - R * 0.22, ey - R * 0.3); g.lineTo(-ex + R * 0.16, ey - R * 0.16); g.moveTo(ex + R * 0.22, ey - R * 0.3); g.lineTo(ex - R * 0.16, ey - R * 0.16); g.stroke();
        eyes(); mouth(0.46, 0.3, R * 0.34);
        g.fillStyle = '#fff'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * R * 0.15 - R * 0.07, R * 0.1); g.lineTo(i * R * 0.15, R * 0.24); g.lineTo(i * R * 0.15 + R * 0.07, R * 0.1); g.fill(); }
        g.fillStyle = '#ffd35a'; g.strokeStyle = '#a86b12'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(-R * 0.6, -R * 0.9); g.lineTo(-R * 0.7, -R * 1.5); g.lineTo(-R * 0.3, -R * 1.2); g.lineTo(0, -R * 1.65); g.lineTo(R * 0.3, -R * 1.2); g.lineTo(R * 0.7, -R * 1.5); g.lineTo(R * 0.6, -R * 0.9); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#ff5a4a'; g.beginPath(); g.arc(0, -R * 1.12, R * 0.09, 0, TAU); g.fill();
        break;
      }
      case 'sprite': eyes(); mouth(0.12, 0.12, R * 0.25); break;
      default: eyes(); mouth(0.14, 0.18);
    }
    g.restore();
  }
  const FR = 8;
  function ghostSprite(type) {
    if (ghostSpr[type]) return ghostSpr[type];
    const R = ED[type].r * TS, S = Math.ceil(R * 4.6), frames = [];
    for (let f = 0; f < FR; f++) { const c = mk(S, S), g = c.getContext('2d'); g.translate(S / 2, S / 2 + R * 0.25); drawGhost(g, type, R, f / FR); frames.push(c); }
    return (ghostSpr[type] = { frames, S, R });
  }
  function ghostURL(type, size) {
    const k = 'g' + type + size;
    if (iconSpr[k]) return iconSpr[k];
    const c = mk(size, size), g = c.getContext('2d');
    const R = size * (type === 'king' ? 0.27 : type === 'gust' ? 0.3 : 0.36);
    g.translate(size / 2 + (type === 'gust' ? size * 0.1 : 0), size / 2 + R * 0.25); drawGhost(g, type, R, 0.1);
    return (iconSpr[k] = c.toDataURL());
  }

  // ------------------------------------------------------------ stalls
  function stallSprite(tw) {
    const k = tw.type + (tw.path || '') + tw.tier;
    if (stallSpr[k]) return stallSpr[k];
    const def = TDEF[tw.type], hue = def.hue, S = 96, c = mk(S, S), g = c.getContext('2d');
    g.translate(S / 2, S / 2);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(3, 8, 30, 26, 0, 0, TAU); g.fill();
    const round = tw.type === 'lantern' || tw.type === 'shrine' || tw.type === 'tea';
    // wooden counter
    g.fillStyle = '#3a2a25'; rr(g, -27, -27, 54, 54, round ? 27 : 9); g.fill();
    g.strokeStyle = '#5b4037'; g.lineWidth = 2; g.stroke();
    // awning
    g.save(); rr(g, -24, -24, 48, 48, round ? 24 : 7); g.clip();
    g.fillStyle = hue; g.fillRect(-24, -24, 48, 48);
    g.fillStyle = mix(hue, 0.42);
    if (round) { for (let i = 0; i < 8; i += 2) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 30, i / 8 * TAU, (i + 1) / 8 * TAU); g.closePath(); g.fill(); } }
    else for (let i = -24; i < 24; i += 12) g.fillRect(i, -24, 6, 48);
    const sh = g.createLinearGradient(0, -24, 0, 24); sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = sh; g.fillRect(-24, -24, 48, 48);
    g.restore();
    // emblem
    g.fillStyle = 'rgba(28,18,40,.82)'; g.beginPath(); g.arc(0, 0, 15.5, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2; g.stroke();
    icon(g, def.icon, 25, '#fff');
    // recipe pennants: gold = A, teal = B
    if (tw.path) {
      const pc = tw.path === 'A' ? '#ffd35a' : '#5ff0e0';
      for (let i = 0; i < tw.tier; i++) {
        const px = 14 - i * 13, py = -31;
        g.fillStyle = pc; g.strokeStyle = 'rgba(20,10,30,.8)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(px - 5, py); g.lineTo(px + 5, py); g.lineTo(px + 5, py + 9); g.lineTo(px, py + 13); g.lineTo(px - 5, py + 9); g.closePath(); g.fill(); g.stroke();
      }
      g.strokeStyle = pc; g.lineWidth = 2.2; rr(g, -25.5, -25.5, 51, 51, round ? 25.5 : 8); g.stroke();
    }
    return (stallSpr[k] = c);
  }
  function stallURL(type) { return stallSprite({ type, path: null, tier: 0 }).toDataURL(); }

  // ------------------------------------------------------------ static background
  const streetPx = D.STREET.map(p => [(p[0] + 0.5) * TS, (p[1] + 0.5) * TS]);
  const roofPx = D.ROOFS.map(p => [(p[0] + 0.5) * TS, (p[1] + 0.5) * TS]);
  const bulbs = [];
  function tracePath(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); }
  function buildBG() {
    bg = mk(W, H); const g = bg.getContext('2d'), r = prng(11);
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#191536'); gr.addColorStop(1, '#100d24');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let y = 0; y < D.ROWS * 2; y++) for (let x = 0; x < D.COLS * 2; x++) {
      g.fillStyle = 'rgba(160,150,255,' + (0.012 + 0.03 * r()) + ')'; rr(g, x * 32 + 1.5, y * 32 + 1.5, 29, 29, 4); g.fill();
    }
    // rooftops: the wisp draft runs along the top row and right column
    const roof = (x, y, w, h, horiz) => {
      const rg = g.createLinearGradient(x, y, horiz ? x : x + w, horiz ? y + h : y);
      rg.addColorStop(0, '#16283a'); rg.addColorStop(1, '#1d3447');
      g.fillStyle = rg; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(120,220,230,.13)'; g.lineWidth = 1.5;
      for (let i = 0; i < (horiz ? w : h) / 16; i++) for (let j = 0; j < 4; j++) {
        const px = horiz ? x + i * 16 + (j % 2) * 8 : x + j * 16, py = horiz ? y + j * 16 : y + i * 16 + (j % 2) * 8;
        g.beginPath(); g.arc(px + 8, py + 4, 8, 0.1, Math.PI - 0.1); g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,.35)'; if (horiz) g.fillRect(x, y + h, w, 5); else g.fillRect(x - 5, y, 5, h);
    };
    roof(0, 0, W, TS * 0.92, true); roof(W - TS * 0.92, TS * 0.92, TS * 0.92, 10.6 * TS, false);
    // the street
    g.lineJoin = 'round'; g.lineCap = 'butt';
    tracePath(g, streetPx); g.strokeStyle = '#07060f'; g.lineWidth = 62; g.stroke();
    tracePath(g, streetPx); g.strokeStyle = '#4a3f63'; g.lineWidth = 55; g.stroke();
    tracePath(g, streetPx); g.strokeStyle = '#322a49'; g.lineWidth = 49; g.stroke();
    const R0 = Sim.ROUTES[0], p = { x: 0, y: 0 };
    for (let d = 0.3; d < R0.len; d += 0.21) for (let k = -2; k <= 2; k++) {
      Sim.posAt(0, d + r() * 0.1, k * 0.15 + (r() - 0.5) * 0.05, p);
      g.fillStyle = 'rgba(200,190,255,' + (0.03 + r() * 0.07) + ')';
      g.beginPath(); g.ellipse(p.x * TS, p.y * TS, 5 + r() * 2, 4 + r() * 2, r() * 3, 0, TAU); g.fill();
    }
    // warm pools baked along the street + lantern strings
    for (let d = 2.2; d < R0.len - 1; d += 4.6) {
      Sim.posAt(0, d, 0, p); const a = { x: p.x, y: p.y }; Sim.posAt(0, d + 0.05, 0, p);
      const dx = p.x - a.x, dy = p.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo((a.x + nx * 0.62) * TS, (a.y + ny * 0.62) * TS); g.lineTo((a.x - nx * 0.62) * TS, (a.y - ny * 0.62) * TS); g.stroke();
      for (let k = -1; k <= 1; k++) bulbs.push({ x: (a.x + nx * k * 0.42) * TS, y: (a.y + ny * k * 0.42) * TS, c: ['#ffb84d', '#ff6a5e', '#ffd98a'][(k + 1 + bulbs.length) % 3], ph: r() * 6 });
    }
    // stall plots
    for (const s of D.SPOTS) {
      const x = s.x * TS, y = s.y * TS;
      g.fillStyle = '#19152f'; rr(g, x + 5, y + 5, 54, 54, 11); g.fill();
      g.fillStyle = 'rgba(255,236,200,.07)'; rr(g, x + 7, y + 7, 50, 50, 10); g.fill();
      g.setLineDash([6, 5]); g.strokeStyle = 'rgba(255,232,190,.42)'; g.lineWidth = 1.6; g.stroke(); g.setLineDash([]);
      g.strokeStyle = 'rgba(255,232,190,.3)'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 27, y + 32); g.lineTo(x + 37, y + 32); g.moveTo(x + 32, y + 27); g.lineTo(x + 32, y + 37); g.stroke(); g.lineCap = 'butt';
    }
    // crates and planters on unused ground
    const used = new Set(D.SPOTS.map(s => s.x + ',' + s.y));
    for (let i = 0; i < streetPx.length - 1; i++) { let [x, y] = D.STREET[i]; const [x2, y2] = D.STREET[i + 1]; for (;;) { used.add(x + ',' + y); if (x === x2 && y === y2) break; x += Math.sign(x2 - x); y += Math.sign(y2 - y); } }
    // houses fill the blocks nobody can build on
    const free = (x, y) => x >= 0 && x < D.COLS - 1 && y >= 1 && y < D.ROWS && !used.has(x + ',' + y);
    const house = (x, y, w, h) => {
      const px = x * TS + 7, py = y * TS + 7, pw = w * TS - 14, ph = h * TS - 14, horiz = pw >= ph;
      g.fillStyle = 'rgba(0,0,0,.42)'; rr(g, px + 5, py + 7, pw, ph, 7); g.fill();
      g.fillStyle = ['#1f1b3d', '#231e44', '#1b2540', '#261d3f', '#1e2a43'][(r() * 5) | 0]; rr(g, px, py, pw, ph, 7); g.fill();
      g.save(); rr(g, px, py, pw, ph, 7); g.clip();
      g.fillStyle = 'rgba(255,255,255,.04)'; if (horiz) g.fillRect(px, py, pw, ph / 2); else g.fillRect(px, py, pw / 2, ph);
      g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1;
      for (let k = 8; k < (horiz ? pw : ph); k += 9) { g.beginPath(); if (horiz) { g.moveTo(px + k, py); g.lineTo(px + k, py + ph); } else { g.moveTo(px, py + k); g.lineTo(px + pw, py + k); } g.stroke(); }
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.beginPath(); if (horiz) { g.moveTo(px + 5, py + ph / 2); g.lineTo(px + pw - 5, py + ph / 2); } else { g.moveTo(px + pw / 2, py + 5); g.lineTo(px + pw / 2, py + ph - 5); } g.stroke();
      g.strokeStyle = 'rgba(150,140,230,.16)'; g.lineWidth = 1.5; rr(g, px, py, pw, ph, 7); g.stroke();
      for (let k = 0; k < (w * h > 2 ? 2 : 1); k++) {
        if (r() < 0.25) continue;
        const wx = px + 10 + r() * (pw - 30), wy = py + 9 + r() * (ph - 26);
        const lg = g.createRadialGradient(wx + 5, wy + 4, 0, wx + 5, wy + 4, 30); lg.addColorStop(0, 'rgba(255,200,110,.4)'); lg.addColorStop(1, 'rgba(255,200,110,0)');
        g.globalCompositeOperation = 'lighter'; g.fillStyle = lg; g.fillRect(wx - 26, wy - 26, 62, 60); g.globalCompositeOperation = 'source-over';
        g.fillStyle = '#ffd98a'; g.fillRect(wx, wy, 10, 8); g.strokeStyle = '#3a2a30'; g.lineWidth = 1; g.strokeRect(wx, wy, 10, 8); g.beginPath(); g.moveTo(wx + 5, wy); g.lineTo(wx + 5, wy + 8); g.stroke();
      }
      if (r() < 0.6) { const cx = px + 8 + r() * (pw - 22), cy = py + 6 + r() * (ph - 18); g.fillStyle = '#17142c'; g.fillRect(cx, cy, 9, 9); g.strokeStyle = 'rgba(255,255,255,.18)'; g.strokeRect(cx, cy, 9, 9); }
    };
    for (let y = 1; y < D.ROWS; y++) for (let x = 0; x < D.COLS - 1; x++) {
      if (!free(x, y)) continue;
      for (const [w, h] of [[3, 2], [2, 2], [3, 1], [2, 1], [1, 2]]) {
        let ok = r() < 0.85;
        for (let j = 0; j < h && ok; j++) for (let i = 0; i < w; i++) if (!free(x + i, y + j)) { ok = false; break; }
        if (!ok) continue;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used.add((x + i) + ',' + (y + j));
        house(x, y, w, h); break;
      }
    }
    for (let y = 1; y < D.ROWS; y++) for (let x = 0; x < D.COLS - 1; x++) {
      if (used.has(x + ',' + y) || r() > 0.55) continue;
      const cx = x * TS + 14 + r() * 30, cy = y * TS + 14 + r() * 30, k = r();
      if (k < 0.5) { g.fillStyle = '#2a2134'; g.strokeStyle = '#43364d'; g.lineWidth = 1.5; const s = 11 + r() * 7; g.save(); g.translate(cx, cy); g.rotate(r() * 0.6); g.fillRect(-s / 2, -s / 2, s, s); g.strokeRect(-s / 2, -s / 2, s, s); g.beginPath(); g.moveTo(-s / 2, -s / 2); g.lineTo(s / 2, s / 2); g.stroke(); g.restore(); }
      else if (k < 0.8) { g.fillStyle = '#1f3a34'; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(cx + (r() - 0.5) * 14, cy + (r() - 0.5) * 14, 5 + r() * 4, 0, TAU); g.fill(); } g.fillStyle = '#2f5a48'; for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(cx + (r() - 0.5) * 10, cy + (r() - 0.5) * 10, 3, 0, TAU); g.fill(); } }
      else { g.fillStyle = '#2b2440'; g.beginPath(); g.arc(cx, cy, 8, 0, TAU); g.fill(); g.strokeStyle = '#4a3f63'; g.lineWidth = 2; g.stroke(); }
    }
    g.font = '700 11px ' + FONT; g.textAlign = 'left'; g.fillStyle = 'rgba(124,245,230,.42)';
    g.fillText('ROOFTOP DRAFT  ·  WISPS ONLY', 14, 16);
    // entrance mist and town gate
    const m = g.createLinearGradient(0, 0, 150, 0); m.addColorStop(0, 'rgba(140,190,255,.42)'); m.addColorStop(1, 'rgba(140,190,255,0)');
    g.fillStyle = m; g.fillRect(0, 2 * TS + 2, 150, TS - 4);
    const gx = W - 40, gy = 11.5 * TS;
    g.fillStyle = 'rgba(0,0,0,.45)'; rr(g, gx - 12, gy - 50, 26, 106, 6); g.fill();
    g.fillStyle = '#8f2f2b'; rr(g, gx - 16, gy - 54, 24, 108, 6); g.fill(); g.strokeStyle = '#d4604a'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#ffcf5c'; g.fillRect(gx - 6, gy - 44, 4, 88);
    for (const s of [-1, 1]) { g.fillStyle = '#4b4266'; rr(g, gx - 22, gy + s * 50 - 13, 36, 26, 5); g.fill(); g.strokeStyle = '#7d70a8'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#ffcf5c'; g.beginPath(); g.arc(gx - 4, gy + s * 50, 5, 0, TAU); g.fill(); }
    g.save(); g.translate(W - 8, gy); g.rotate(-Math.PI / 2); g.font = '700 12px ' + FONT; g.textAlign = 'center'; g.fillStyle = 'rgba(255,207,92,.8)'; g.fillText('TOWN GATE', 0, 0); g.restore();
    g.font = '700 12px ' + FONT; g.textAlign = 'left'; g.fillStyle = 'rgba(160,200,255,.7)'; g.fillText('THE MIST', 8, 2 * TS - 6);
  }

  // ------------------------------------------------------------ effects
  function part(x, y, vx, vy, T, size, color, add, grav, shrink) { if (parts.length < 1400) parts.push({ x, y, vx, vy, t: T, T, size, color, add, grav: grav || 0, shrink: shrink !== false }); }
  function burst(x, y, n, sp, T, size, color, add, grav) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = sp * (0.35 + Math.random() * 0.75); part(x, y, Math.cos(a) * s, Math.sin(a) * s, T * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.7), color, add, grav); } }
  function text(x, y, s, color, size, T) { texts.push({ x, y, s, color, size: size || 16, t: T || 1.1, T: T || 1.1 }); }
  const HIT = { dumpling: '#fff3d6', floss: '#ff8ad0', cracker: '#ffd35a', pearl: '#b98a5a' };
  function onEvent(ev) {
    const x = ev.x * TS, y = ev.y * TS;
    switch (ev.k) {
      case 'hit': burst(x, y, ev.crit ? 12 : 3, ev.crit ? 150 : 70, 0.3, ev.crit ? 5 : 3, ev.crit ? '#ffd35a' : (HIT[ev.type] || '#fff'), true);
        if (ev.crit) fxs.push({ k: 'ring', x, y, r: 34, t: 0.3, T: 0.3, c: '#ffd35a', w: 3 }); break;
      case 'burst': fxs.push({ k: 'ring', x, y, r: ev.r * TS, t: 0.32, T: 0.32, c: ev.type === 'wok' ? '#ff9a3c' : '#fff0cf', w: ev.type === 'wok' ? 5 : 3, fill: ev.type === 'wok' ? 0.25 : 0.12 });
        if (ev.type === 'wok') burst(x, y, 12, 170, 0.45, 5, '#ffae42', true); else burst(x, y, 5, 90, 0.3, 4, '#fff6e0', false); break;
      case 'chain': fxs.push({ k: 'chain', pts: ev.pts.map(v => v * TS), t: 0.22, T: 0.22, seed: Math.random() * 99 });
        for (let i = 0; i < ev.pts.length; i += 2) { burst(ev.pts[i] * TS, ev.pts[i + 1] * TS, 4, 130, 0.28, 3.5, i % 4 ? '#ffd35a' : '#ff5a4a', true); } break;
      case 'clap': fxs.push({ k: 'ring', x, y, r: ev.r * TS, t: 0.45, T: 0.45, c: '#fff3a0', w: 7, fill: 0.18 }); burst(x, y, 26, 320, 0.4, 4, '#fff3a0', true); shake = Math.max(shake, 5); break;
      case 'flame': for (let i = 0; i < 5; i++) { const a = ev.a + (Math.random() - 0.5) * 2 * ev.cone, s = ev.r * TS / 0.36 * (0.75 + Math.random() * 0.3); part(x + Math.cos(a) * 20, y + Math.sin(a) * 20, Math.cos(a) * s, Math.sin(a) * s, 0.36, 9 + Math.random() * 7, Math.random() < 0.5 ? '#ff8a2a' : '#ffc94d', true, 0, false); } break;
      case 'skewer': fxs.push({ k: 'line', x, y, x1: ev.x1 * TS, y1: ev.y1 * TS, t: 0.3, T: 0.3 }); break;
      case 'pop': fxs.push({ k: 'ring', x, y, r: ev.r * TS, t: 0.3, T: 0.3, c: '#ff8ad0', w: 4, fill: 0.2 }); burst(x, y, 12, 190, 0.4, 4.5, '#ff9bd8', true); break;
      case 'fed': {
        const big = ev.type === 'king' || ev.type === 'glutton';
        fxs.push({ k: 'fed', x, y, type: ev.type, t: 0.75, T: 0.75 });
        burst(x, y, big ? 26 : 5, big ? 200 : 60, 0.6, 3.5, '#ffe9a8', true, -60);
        if (ev.coins > 1 || big) text(x, y - ED[ev.type].r * TS - 8, '+' + ev.coins, ev.bonus ? '#d9c4ff' : '#ffd35a', big ? 20 : 14, 0.9);
        if (ev.type === 'king') { shake = 14; fxs.push({ k: 'ring', x, y, r: 260, t: 0.8, T: 0.8, c: '#ffd35a', w: 10, fill: 0.2 }); }
        break;
      }
      case 'leak': fxs.push({ k: 'ring', x: W - 30, y: 11.5 * TS, r: 120, t: 0.7, T: 0.7, c: '#ff4040', w: 8, fill: 0.3 }); burst(W - 30, 11.5 * TS, 18, 220, 0.6, 5, '#ff5a5a', true);
        text(W - 150, 11.5 * TS - 40 - (texts.length % 4) * 22, '-' + ev.lives + ' lantern' + (ev.lives > 1 ? 's' : ''), '#ff6a6a', 20, 1.6); shake = Math.max(shake, 7 + ev.lives); flash = 0.5; break;
      case 'wail': for (let i = 0; i < 3; i++) fxs.push({ k: 'ring', x, y, r: ev.r * TS, t: 0.5 + i * 0.13, T: 0.5 + i * 0.13, c: '#ff5a9c', w: 4, delay: i * 0.13 }); break;
      case 'warded': fxs.push({ k: 'ring', x, y, r: 36, t: 0.4, T: 0.4, c: '#ffd35a', w: 3 }); break;
      case 'court': fxs.push({ k: 'ring', x, y, r: 90, t: 0.4, T: 0.4, c: '#c8ff9a', w: 5 }); break;
      case 'build': fxs.push({ k: 'ring', x, y, r: 46, t: 0.35, T: 0.35, c: '#fff0cf', w: 4 }); burst(x, y, 12, 120, 0.4, 4, '#d8c7a8', false); break;
      case 'upgrade': fxs.push({ k: 'ring', x, y, r: 54, t: 0.5, T: 0.5, c: '#ffd35a', w: 5 }); burst(x, y, 18, 150, 0.6, 4, '#ffd35a', true, -80); break;
      case 'sell': burst(x, y, 14, 140, 0.5, 4, '#ffd35a', true, 200); break;
    }
  }

  // ------------------------------------------------------------ frame
  function draw(S, ui, dt) {
    time += dt;
    const g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    let sx = 0, sy = 0;
    if (shake > 0.2) { sx = (Math.random() - 0.5) * shake; sy = (Math.random() - 0.5) * shake; shake *= Math.pow(0.002, dt); }
    g.translate(sx, sy);
    g.drawImage(bg, 0, 0);

    // dawn creeps in from the east over the last waves
    const dawn = Math.max(0, Math.min(1, (S.wave - 22) / 8)) * (S.phase === 'won' ? 1.6 : 1);
    if (dawn > 0) {
      const dg = g.createLinearGradient(W, 0, W * 0.2, H); dg.addColorStop(0, 'rgba(255,150,110,' + 0.22 * dawn + ')'); dg.addColorStop(1, 'rgba(120,110,220,' + 0.05 * dawn + ')');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = dg; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    }
    if (S.phase === 'won' && !ui.paused) for (let i = 0; i < 2; i++) part(Math.random() * W, 80 + Math.random() * (H - 80), (Math.random() - 0.5) * 60, -260 - Math.random() * 260, 2.2, 5 + Math.random() * 4, Math.random() < 0.6 ? '#ffd98a' : '#ff9a6a', true);
    // rooftop draft
    const wispy = ui.wispSoon ? 0.5 : 0.16;
    g.setLineDash([4, 18]); g.lineDashOffset = -time * 50; g.lineCap = 'round'; g.strokeStyle = 'rgba(124,245,230,' + wispy + ')'; g.lineWidth = 4;
    tracePath(g, roofPx); g.stroke(); g.setLineDash([]);
    // street lantern strings
    for (const b of bulbs) { const f = 0.75 + 0.25 * Math.sin(time * 2.3 + b.ph); drawGlow(b.x, b.y, 46, b.c, 0.3 * f); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, 3.2, 0, TAU); g.fill(); }

    // burning oil
    for (const p of S.patches) {
      const a = Math.min(1, p.t / 0.6), x = p.x * TS, y = p.y * TS, r = p.r * TS;
      g.fillStyle = 'rgba(120,30,10,' + 0.35 * a + ')'; g.beginPath(); g.ellipse(x, y, r, r * 0.92, 0, 0, TAU); g.fill();
      drawGlow(x, y, r * 1.5, '#ff7a1c', 0.5 * a * (0.8 + 0.2 * Math.sin(time * 17 + x)));
      if (!ui.paused && Math.random() < 0.5) { const an = Math.random() * TAU, rd = Math.random() * r * 0.9; part(x + Math.cos(an) * rd, y + Math.sin(an) * rd, 0, -50, 0.5, 5, Math.random() < 0.5 ? '#ffb347' : '#ff5a1f', true); }
    }

    // stall auras + range rings
    const hot = ui.selTower || null;
    for (const tw of S.towers) {
      const st = tw.st, x = tw.cx * TS, y = tw.cy * TS, r = st.range * tw.rangeMul * TS, on = tw.doused <= 0;
      if (st.kind === 'light') { drawGlow(x, y, r * 1.12, '#ffcf6a', on ? 0.2 + 0.03 * Math.sin(time * 3 + tw.id) + (tw.firing > 0 ? 0.07 : 0) : 0.03); g.strokeStyle = 'rgba(255,211,90,' + (on ? 0.22 : 0.06) + ')'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
      else if (st.kind === 'aura') {
        g.save(); g.translate(x, y); g.rotate(time * 0.25 + tw.id);
        g.strokeStyle = 'rgba(127,214,180,' + (on ? (tw.firing > 0 ? 0.5 : 0.22) : 0.06) + ')'; g.lineWidth = 2.5; g.setLineDash([14, 10]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.setLineDash([]); g.restore();
        if (on) { g.fillStyle = 'rgba(127,214,180,' + (tw.firing > 0 ? 0.075 : 0.03) + ')'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); if (st.strip) { g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r * (0.3 + 0.7 * ((time * 0.4 + tw.id * 0.37) % 1)), 0, TAU); g.stroke(); } }
      }
      if (st.incense) { g.strokeStyle = 'rgba(183,156,255,.25)'; g.setLineDash([3, 7]); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.setLineDash([]); }
      if (st.buffR && on) for (const o of S.towers) { if (o === tw) continue; const dx = o.x - tw.x, dy = o.y - tw.y; if (dx * dx + dy * dy > st.buffR * st.buffR) continue; g.strokeStyle = 'rgba(255,211,90,.34)'; g.lineWidth = 2; g.setLineDash([2, 6]); g.lineDashOffset = -time * 14; g.beginPath(); g.moveTo(x, y); g.lineTo(o.cx * TS, o.cy * TS); g.stroke(); g.setLineDash([]); }
    }
    // the stretch of street (and rooftop draft) a range actually covers
    const covered = (cx, cy, r, col) => {
      const q = { x: 0, y: 0 }; g.lineCap = 'round'; g.lineWidth = 7;
      for (let ri = 0; ri < 2; ri++) {
        const len = Sim.ROUTES[ri].len; let open = false;
        g.strokeStyle = ri ? 'rgba(124,245,230,.55)' : rgba(col, 0.5); g.beginPath();
        for (let d = 0; d <= len; d += 0.2) { Sim.posAt(ri, d, 0, q); const dx = q.x - cx, dy = q.y - cy, inr = dx * dx + dy * dy <= r * r; if (inr) { if (open) g.lineTo(q.x * TS, q.y * TS); else g.moveTo(q.x * TS, q.y * TS); } open = inr; }
        g.stroke();
      }
      g.lineCap = 'butt';
    };
    const ring = (x, y, r, col, fillA) => { g.fillStyle = rgba(col, fillA === undefined ? 0.09 : fillA); g.strokeStyle = rgba(col, 0.75); g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); };
    if (ui.showRanges) for (const tw of S.towers) if (tw.st.range) ring(tw.cx * TS, tw.cy * TS, tw.st.range * tw.rangeMul * TS, TDEF[tw.type].hue, 0.035);
    if (hot && hot.st.range) { covered(hot.cx, hot.cy, hot.st.range * hot.rangeMul, '#ffffff'); ring(hot.cx * TS, hot.cy * TS, hot.st.range * hot.rangeMul * TS, '#ffffff', 0.07); }
    // plots: hover + build preview
    if (ui.build) {
      for (const s of D.SPOTS) { if (Sim.towerAt(S, s.x, s.y)) continue; g.strokeStyle = 'rgba(255,240,200,' + (0.35 + 0.2 * Math.sin(time * 4 + s.x)) + ')'; g.lineWidth = 2; rr(g, s.x * TS + 7, s.y * TS + 7, 50, 50, 10); g.stroke(); }
    }
    if (ui.hover) {
      const s = ui.hover, x = (s.x + 0.5) * TS, y = (s.y + 0.5) * TS, tw = Sim.towerAt(S, s.x, s.y);
      if (!tw && ui.build) {
        const def = TDEF[ui.build], ok = S.coins >= def.cost, rg = def.base.range * TS;
        if (rg) { covered(s.x + 0.5, s.y + 0.5, def.base.range, ok ? '#ffffff' : '#ff5a5a'); ring(x, y, rg, ok ? '#ffffff' : '#ff5a5a', 0.08); }
        g.globalAlpha = ok ? 0.8 : 0.4; g.drawImage(stallSprite({ type: ui.build, path: null, tier: 0 }), x - 48, y - 48); g.globalAlpha = 1;
        if (!ok) { g.font = '600 15px ' + FONT; g.textAlign = 'center'; g.fillStyle = '#ff7a7a'; g.fillText('need ' + (def.cost - S.coins) + ' more', x, y - 40); }
      } else if (!tw) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.5; rr(g, s.x * TS + 6, s.y * TS + 6, 52, 52, 10); g.stroke(); }
      else if (tw !== hot && tw.st.range) ring(x, y, tw.st.range * tw.rangeMul * TS, '#ffffff', 0.04);
    }
    if (ui.selSpot && !Sim.towerAt(S, ui.selSpot.x, ui.selSpot.y)) { g.strokeStyle = '#ffd35a'; g.lineWidth = 3; g.setLineDash([8, 6]); g.lineDashOffset = -time * 20; rr(g, ui.selSpot.x * TS + 5, ui.selSpot.y * TS + 5, 54, 54, 10); g.stroke(); g.setLineDash([]); }

    // drifting lantern motes
    for (let i = 0; i < 26; i++) {
      const ph = i * 7.31, mx = (i * 211.7 + Math.sin(time * 0.21 + ph) * 60 + time * (6 + i % 5)) % W, my = H - ((i * 97.3 + time * (9 + (i % 7) * 2.2)) % (H + 40));
      drawGlow(mx, my, 9 + (i % 3) * 3, i % 4 ? '#ffcf6a' : '#ff8a5e', 0.32 + 0.28 * Math.sin(time * 1.7 + ph));
    }
    let topDealt = 1; for (const tw of S.towers) if (tw.dealtWave > topDealt) topDealt = tw.dealtWave;
    // stalls
    for (const tw of S.towers) {
      const st = tw.st, x = tw.cx * TS, y = tw.cy * TS, def = TDEF[tw.type], on = tw.doused <= 0;
      if (on && !ui.paused && Math.random() < 0.05) {
        const t = tw.type;
        if (t === 'tea' || t === 'dumpling') part(x + (Math.random() - 0.5) * 18, y - 8, (Math.random() - 0.5) * 14, -34, 1.1, 6, 'rgba(235,240,255,0.5)', false, 0, false);
        else if (t === 'wok' || t === 'skewer') part(x + (Math.random() - 0.5) * 14, y - 6, (Math.random() - 0.5) * 30, -60, 0.6, 3, '#ffae42', true);
        else if (t === 'shrine') part(x + (Math.random() - 0.5) * 8, y - 10, (Math.random() - 0.5) * 8, -26, 1.4, 4, '#b79cff', true, 0, false);
        else if (t === 'floss') part(x + (Math.random() - 0.5) * 22, y + (Math.random() - 0.5) * 22, 0, -10, 0.7, 3, '#ff9bd8', true);
      }
      if (on) drawGlow(x, y, 62, def.hue, 0.2 + (tw.firing > 0 ? 0.22 : 0));
      const sc = 1 + (tw.firing > 0 ? 0.07 * Math.min(1, tw.firing / 0.12) : 0);
      const spr = stallSprite(tw);
      g.save(); g.translate(x, y); g.scale(sc, sc);
      if (!on) g.globalAlpha = 0.42;
      g.drawImage(spr, -48, -48); g.globalAlpha = 1;
      // reload ring for the slow hitters
      const cdT = st.kind === 'aura' ? (st.pearl ? st.pearl.cd : 0) : st.cd;
      if (on && cdT >= 1) { const f = 1 - Math.max(0, Math.min(1, tw.cd / cdT)); g.strokeStyle = f >= 1 ? '#fff' : 'rgba(255,255,255,.75)'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 17.5, -Math.PI / 2, -Math.PI / 2 + f * TAU); g.stroke(); }
      if (on && st.clapCd) { const f = 1 - Math.max(0, Math.min(1, tw.cd2 / st.clapCd)); g.strokeStyle = '#fff3a0'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + f * TAU); g.stroke(); }
      if (tw.rateMul > 1 && on) { g.strokeStyle = 'rgba(255,211,90,.9)'; g.lineWidth = 2; g.setLineDash([4, 5]); g.lineDashOffset = -time * 30; g.beginPath(); g.arc(0, 0, 31, 0, TAU); g.stroke(); g.setLineDash([]); }
      if (st.kind === 'line' || st.kind === 'cone') { g.rotate(tw.aim); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(31, 0); g.lineTo(23, -5); g.lineTo(23, 5); g.closePath(); g.fill(); }
      g.restore();
      if (!on) {
        g.fillStyle = 'rgba(10,8,30,.5)'; g.beginPath(); g.arc(x, y, 30, 0, TAU); g.fill();
        g.font = '700 16px ' + FONT; g.textAlign = 'center'; g.fillStyle = '#ff8ab0';
        g.fillText('doused', x, y - 34 - 3 * Math.sin(time * 5)); g.strokeStyle = '#ff5a9c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, tw.doused / 2.6)); g.stroke();
      }
      if (S.phase === 'wave' && on && (st.kind === 'bolt' || st.kind === 'lob' || st.kind === 'cone' || st.kind === 'line' || st.moon || st.pearl)) {
        const f = tw.dealtWave / topDealt;
        g.fillStyle = 'rgba(8,6,20,.75)'; g.fillRect(x - 20, y + 29, 40, 5); g.fillStyle = f > 0.02 ? '#ffd35a' : '#6a5f88'; g.fillRect(x - 19, y + 30, Math.max(2, 38 * f), 3);
      }
      if (tw === hot) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.setLineDash([7, 5]); g.lineDashOffset = -time * 22; g.beginPath(); g.arc(x, y, 36, 0, TAU); g.stroke(); g.setLineDash([]); }
    }

    // ghosts
    const E = S.enemies, order = E.slice().sort((a, b) => (a.route - b.route) || (a.y - b.y));
    const live = new Set();
    let risk = 0;
    for (const e of order) {
      const def = ED[e.type]; live.add(e.id);
      let d = seen.get(e.id); if (!d) { d = { x: e.x, y: e.y, ph: Math.random(), heal: 0, hf: 0, hp: e.hp, flashT: 0 }; seen.set(e.id, d); }
      const k = 1 - Math.pow(0.0005, dt); d.x += (e.x - d.x) * k; d.y += (e.y - d.y) * k;
      if (e.healed > d.heal + 0.5) { d.heal = e.healed; d.hf = 0.4; if (Math.random() < 0.3) part(d.x * TS + (Math.random() - 0.5) * 16, d.y * TS, 0, -40, 0.6, 5, '#6ee0c2', true); }
      if (e.hp < d.hp - 0.01) d.flashT = 0.1; d.hp = e.hp; if (d.flashT > 0) d.flashT -= dt; if (d.hf > 0) d.hf -= dt;
      if (!ui.paused) d.ph = (d.ph + dt * (0.8 + e.speed * 0.5)) % 1;
      const x = d.x * TS, R = def.r * TS, fly = e.route === 1;
      const bob = Math.sin((d.ph) * TAU) * R * 0.12;
      const y = d.y * TS - R * 0.55 + bob - (fly ? 10 : 0);
      const spr = ghostSprite(e.type);
      // shadow
      g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(x, d.y * TS + R * 0.55 + (fly ? 8 : 0), R * 0.8, R * 0.28, 0, 0, TAU); g.fill();
      const a = e.hidden ? 0.2 + 0.06 * Math.sin(time * 6 + e.id) : 0.96;
      if (!e.hidden) drawGlow(x, y, R * 2.3, def.hue, e.lit ? 0.4 : 0.22);
      if (e.lit && !e.hidden && e.mark > 0.15) drawGlow(x, y, R * 2.6, '#ffd35a', 0.25);
      if (def.heal) { g.strokeStyle = 'rgba(110,224,194,' + (0.25 + 0.2 * Math.sin(time * 4)) + ')'; g.lineWidth = 2; g.setLineDash([6, 8]); g.beginPath(); g.arc(x, d.y * TS, def.healR * TS, 0, TAU); g.stroke(); g.setLineDash([]); }
      if (e.burnT > 0) { drawGlow(x, y, R * 2.4, '#ff7a1c', 0.55); if (!ui.paused && Math.random() < 0.3) part(x + (Math.random() - 0.5) * R, y, 0, -70, 0.35, 5, '#ffae42', true); }
      g.globalAlpha = a;
      g.drawImage(spr.frames[(d.ph * FR) | 0], x - spr.S / 2, y - spr.S / 2 - R * 0.25);
      if (d.flashT > 0 && !e.hidden) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45; g.drawImage(spr.frames[(d.ph * FR) | 0], x - spr.S / 2, y - spr.S / 2 - R * 0.25); g.globalCompositeOperation = 'source-over'; }
      g.globalAlpha = 1;
      if (e.hidden) { g.strokeStyle = 'rgba(143,155,255,.55)'; g.setLineDash([3, 5]); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, R * 1.15, 0, TAU); g.stroke(); g.setLineDash([]); }
      // pickiness shield
      if (e.armor > 0) { const left = 1 - e.strip; if (left > 0.01) { g.strokeStyle = 'rgba(255,211,90,' + (0.35 + 0.5 * left) + ')'; g.lineWidth = 2 + 2 * left; g.beginPath(); g.arc(x, y, R * 1.3, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(x, y, R * 1.3, Math.PI - 0.9, Math.PI + 0.9); g.stroke(); } else { g.strokeStyle = 'rgba(127,214,180,.6)'; g.setLineDash([2, 5]); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, R * 1.3, 0, TAU); g.stroke(); g.setLineDash([]); } }
      if (e.sticky > 0) { g.fillStyle = '#ff8ad0'; for (let i = 0; i < e.sticky; i++) { const an = time * 3 + i * TAU / e.sticky + e.id; g.beginPath(); g.arc(x + Math.cos(an) * R * 1.05, y + Math.sin(an) * R * 0.5 + R * 0.3, 3.2, 0, TAU); g.fill(); } }
      const sl = Math.max(e.aSlow, e.slowT > 0 ? e.slowF : 0, e.sticky * e.stackSlow);
      if (sl > 0 && !(def.slowRes >= 1)) { g.strokeStyle = 'rgba(140,220,255,.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, d.y * TS + R * 0.55, R * 0.95, R * 0.34, 0, 0, TAU); g.stroke(); }
      if (e.stunT > 0) { g.fillStyle = '#fff3a0'; for (let i = 0; i < 3; i++) { const an = time * 7 + i * 2.09; g.beginPath(); g.arc(x + Math.cos(an) * R * 0.7, y - R * 1.25 + Math.sin(an) * 3, 2.6, 0, TAU); g.fill(); } }
      if (def.wail) { const f = 1 - Math.max(0, e.abT) / def.wail; g.strokeStyle = 'rgba(255,90,156,' + (0.3 + 0.6 * f) + ')'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, R * 1.45, -Math.PI / 2, -Math.PI / 2 + TAU * f); g.stroke(); if (f > 0.8) { g.strokeStyle = 'rgba(255,90,156,' + 0.25 * Math.sin(time * 20) ** 2 + ')'; g.beginPath(); g.arc(x, d.y * TS, def.wailR * TS, 0, TAU); g.stroke(); } }
      // hunger bar
      if (e.hp < e.maxHp || def.hp >= 2) {
        const bw = Math.max(20, R * 2), bx = x - bw / 2, by = y - R * 1.45 - (e.type === 'king' ? R * 0.5 : 0) - 4, f = Math.max(0, e.hp / e.maxHp);
        g.fillStyle = 'rgba(8,6,20,.8)'; g.fillRect(bx - 1, by - 1, bw + 2, 6);
        g.fillStyle = d.hf > 0 ? '#6ee0c2' : f > 0.5 ? '#ffb84d' : f > 0.25 ? '#ff8a4d' : '#ff5a5a'; g.fillRect(bx, by, bw * f, 4);
      }
      // about to slip through
      const rl = Sim.ROUTES[e.route].len, doomed = ui.cover && e.dist > ui.cover[e.route];
      if (doomed || e.dist > rl - 7) {
        const pu = 0.5 + 0.5 * Math.sin(time * 10 + e.id);
        g.strokeStyle = doomed ? 'rgba(255,60,60,' + (0.6 + 0.4 * pu) + ')' : 'rgba(255,170,60,' + (0.3 + 0.3 * pu) + ')'; g.lineWidth = doomed ? 3 : 2;
        g.beginPath(); g.arc(x, y, R * 1.5 + pu * 3, 0, TAU); g.stroke();
        if (doomed) { risk += def.lives; g.font = '700 16px ' + FONT; g.textAlign = 'center'; g.fillStyle = '#ff5a5a'; g.fillText('!', x, y - R * 1.7 - 6); }
      }
    }
    for (const id of seen.keys()) if (!live.has(id)) seen.delete(id);

    // shots in flight
    for (const sh of S.shots) {
      const p = 1 - sh.t / sh.T, x = (sh.x0 + (sh.x - sh.x0) * p) * TS; let y = (sh.y0 + (sh.y - sh.y0) * p) * TS;
      if (sh.k === 'lob') {
        g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y, 8, 4, 0, 0, TAU); g.fill();
        y -= Math.sin(p * Math.PI) * 70; drawGlow(x, y, 26, '#ff9a3c', 0.9); g.fillStyle = '#ffe2a8'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(255,154,60,.35)'; g.setLineDash([3, 6]); g.lineWidth = 1.5; g.beginPath(); g.arc(sh.x * TS, sh.y * TS, sh.st.splash * TS, 0, TAU); g.stroke(); g.setLineDash([]);
      } else if (sh.k === 'floss') {
        g.strokeStyle = 'rgba(255,138,208,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(sh.x0 * TS, sh.y0 * TS); g.lineTo(x, y); g.stroke();
        drawGlow(x, y, 14, '#ff8ad0', 0.8); g.fillStyle = '#ffc4e8'; g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill();
      } else if (sh.k === 'cracker') {
        drawGlow(x, y, 18, '#ff5a4a', 0.9); g.fillStyle = '#ff4d5e'; g.save(); g.translate(x, y); g.rotate(time * 20); g.fillRect(-3, -6, 6, 12); g.restore();
        if (Math.random() < 0.6) part(x, y, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.2, 3, '#ffd35a', true);
      } else if (sh.k === 'pearl') {
        g.fillStyle = '#3a2418'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x - 2, y - 2, 2, 0, TAU); g.fill();
      } else {
        if (sh.crit) drawGlow(x, y, 22, '#ffd35a', 1);
        g.save(); g.translate(x, y); g.rotate(Math.atan2(sh.y - sh.y0, sh.x - sh.x0)); g.fillStyle = sh.crit ? '#ffd35a' : '#fff3d6'; g.beginPath(); g.ellipse(0, 0, 6.5, 4.2, 0, 0, TAU); g.fill(); g.restore();
      }
    }

    // transient effects
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i]; if (f.delay > 0) { f.delay -= dt; continue; }
      f.t -= dt; if (f.t <= 0) { fxs.splice(i, 1); continue; }
      const p = 1 - f.t / f.T, a = 1 - p;
      if (f.k === 'ring') {
        const r = f.r * (0.25 + 0.75 * Math.pow(p, 0.5));
        g.globalCompositeOperation = 'lighter';
        if (f.fill) { g.fillStyle = rgba(f.c, f.fill * a); g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.fill(); }
        g.strokeStyle = rgba(f.c, a); g.lineWidth = f.w * a + 0.5; g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.stroke();
        g.globalCompositeOperation = 'source-over';
      } else if (f.k === 'chain') {
        const rs = prng((f.seed * 1000 + ((time * 40) | 0)) | 0);
        g.globalCompositeOperation = 'lighter'; g.lineJoin = 'bevel';
        for (const [w, c] of [[7, 'rgba(255,90,60,' + 0.5 * a + ')'], [2.5, 'rgba(255,240,170,' + a + ')']]) {
          g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(f.pts[0], f.pts[1]);
          for (let j = 2; j < f.pts.length; j += 2) { const mx = (f.pts[j] + f.pts[j - 2]) / 2 + (rs() - 0.5) * 22, my = (f.pts[j + 1] + f.pts[j - 1]) / 2 + (rs() - 0.5) * 22; g.lineTo(mx, my); g.lineTo(f.pts[j], f.pts[j + 1]); }
          g.stroke();
        }
        g.globalCompositeOperation = 'source-over';
      } else if (f.k === 'line') {
        g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
        g.strokeStyle = 'rgba(255,120,60,' + 0.5 * a + ')'; g.lineWidth = 10 * a + 2; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x1, f.y1); g.stroke();
        g.strokeStyle = 'rgba(255,240,210,' + a + ')'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x1, f.y1); g.stroke();
        g.globalCompositeOperation = 'source-over';
        if (p < 0.5) { const q = Math.min(1, p * 4), hx = f.x + (f.x1 - f.x) * q, hy = f.y + (f.y1 - f.y) * q; g.fillStyle = '#fff'; g.beginPath(); g.arc(hx, hy, 4, 0, TAU); g.fill(); }
      } else if (f.k === 'fed') {
        const spr = ghostSprite(f.type), y = f.y - spr.R * 0.55 - p * 46;
        drawGlow(f.x, y, spr.R * 3 * (1 + p * 0.5), '#ffe08a', 0.8 * a);
        g.globalAlpha = a * 0.9; const s = 1 - p * 0.35; g.drawImage(spr.frames[0], f.x - spr.S / 2 * s, y - spr.S / 2 * s, spr.S * s, spr.S * s); g.globalAlpha = 1;
      }
    }
    g.globalCompositeOperation = 'source-over';
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t -= dt; if (p.t <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.vx *= 1 - 2.5 * dt; p.vy *= 1 - 2.5 * dt;
      const a = p.t / p.T, sz = p.shrink ? p.size * (0.3 + 0.7 * a) : p.size * (1.6 - 0.6 * a);
      if (p.add) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glow(p.color), p.x - sz * 1.6, p.y - sz * 1.6, sz * 3.2, sz * 3.2); }
      else { g.globalCompositeOperation = 'source-over'; g.globalAlpha = a * 0.8; g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, sz, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.textAlign = 'center';
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i]; t.t -= dt; if (t.t <= 0) { texts.splice(i, 1); continue; }
      const p = 1 - t.t / t.T; g.font = '700 ' + t.size + 'px ' + FONT; g.globalAlpha = Math.min(1, t.t / 0.3);
      g.lineWidth = 4; g.strokeStyle = 'rgba(10,8,25,.85)'; g.strokeText(t.s, t.x, t.y - p * 30); g.fillStyle = t.color; g.fillText(t.s, t.x, t.y - p * 30);
    }
    g.globalAlpha = 1;

    // gate glow shows danger
    drawGlow(W - 36, 11.5 * TS, 90, risk > 0 ? '#ff4040' : '#ffcf5c', risk > 0 ? 0.5 + 0.3 * Math.sin(time * 12) : 0.35);
    if (flash > 0) { flash -= dt; const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62); vg.addColorStop(0, 'rgba(255,40,40,0)'); vg.addColorStop(1, 'rgba(255,40,40,' + Math.max(0, flash) * 0.9 + ')'); g.fillStyle = vg; g.fillRect(0, 0, W, H); }
    return { risk };
  }

  function init(canvas) { cv = canvas; cv.width = W; cv.height = H; ctx = cv.getContext('2d'); buildBG(); for (const t in ED) ghostSprite(t); }
  function reset() { parts.length = 0; fxs.length = 0; texts.length = 0; seen.clear(); shake = 0; flash = 0; }
  return { init, draw, onEvent, reset, iconURL, ghostURL, stallURL, text, TS, W, H };
})();
