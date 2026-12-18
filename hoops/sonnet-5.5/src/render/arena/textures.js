// Procedural canvas textures: parquet, court paint map, logo emblem, backboard glass, seven-segment digits.
import * as THREE from 'three';
import { COURT } from '../../shared/consts.js';

export const FLOOR_W = 28; // metres covered by the paint map (|x| <= 14)
export const FLOOR_H = 16; // (|z| <= 8)
export const WOOD_TILE = 4; // metres per repeat of the parquet detail texture

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/** Small deterministic PRNG (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- colour helpers (colours are 0xRRGGBB ints) -------------------------------------------------------------------
export const hexCss = (h, a = 1) => `rgba(${(h >> 16) & 255},${(h >> 8) & 255},${h & 255},${a})`;
export const lum = (h) => (0.299 * ((h >> 16) & 255) + 0.587 * ((h >> 8) & 255) + 0.114 * (h & 255)) / 255;
export function shade(h, f) {
  const r = Math.min(255, Math.max(0, Math.round(((h >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((h >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((h & 255) * f)));
  return (r << 16) | (g << 8) | b;
}
export function mixHex(a, b, t) {
  const ch = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export const FONT = '"Arial Black", Impact, "Helvetica Neue", Arial, sans-serif';

/** Largest font size (<= maxPx) at which `text` fits in maxW. */
export function fitFont(ctx, text, maxW, maxPx, weight = '900', spacing = 0) {
  let px = maxPx;
  for (let i = 0; i < 12; i++) {
    ctx.font = `${weight} ${px}px ${FONT}`;
    if (ctx.measureText(text).width + spacing * text.length <= maxW) break;
    px *= 0.88;
  }
  return px;
}

/** Fat outlined text centred at (0,0) of the current transform. */
export function outlinedText(ctx, text, px, fill, stroke, strokeW, weight = '900') {
  ctx.font = `${weight} ${px}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = strokeW;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = fill;
  ctx.fillText(text, 0, 0);
}

// ---- Parquet detail (tiling, planks run along +x) -------------------------------------------------------------------
export function makeWoodCanvas(size = 1024, seed = 11) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const r = rng(seed);
  const rows = 40;
  const rh = size / rows;
  g.fillStyle = '#c4934f';
  g.fillRect(0, 0, size, size);

  const plank = (x, y, len, tone) => {
    // draw wrapped copies so the tile is seamless
    for (const ox of [0, -size]) {
      const px = x + ox;
      if (px > size || px + len < 0) continue;
      const hue = 31 + tone.h, sat = 52 + tone.s, l = 54 + tone.l;
      const grad = g.createLinearGradient(0, y, 0, y + rh);
      grad.addColorStop(0, `hsl(${hue},${sat}%,${l + 3.5}%)`);
      grad.addColorStop(0.5, `hsl(${hue},${sat}%,${l}%)`);
      grad.addColorStop(1, `hsl(${hue},${sat + 2}%,${l - 4.5}%)`);
      g.fillStyle = grad;
      g.fillRect(px, y, len, rh);
      // grain streaks
      g.lineWidth = 1;
      const nStreak = 7 + Math.floor(r() * 8);
      for (let k = 0; k < nStreak; k++) {
        const yy = y + 1 + r() * (rh - 2);
        const amp = 0.4 + r() * 1.2, fr = 0.01 + r() * 0.03, ph = r() * 6.28;
        g.strokeStyle = r() < 0.6 ? `rgba(92,52,20,${0.05 + r() * 0.1})` : `rgba(255,232,180,${0.05 + r() * 0.09})`;
        g.beginPath();
        for (let sx = 0; sx <= len; sx += 12) {
          const yy2 = yy + Math.sin(sx * fr + ph) * amp;
          if (sx === 0) g.moveTo(px + sx, yy2); else g.lineTo(px + sx, yy2);
        }
        g.stroke();
      }
      // occasional knot
      if (r() < 0.05) {
        const kx = px + len * (0.2 + r() * 0.6), ky = y + rh * 0.5;
        const kg = g.createRadialGradient(kx, ky, 0, kx, ky, rh * 0.5);
        kg.addColorStop(0, 'rgba(70,36,12,0.55)'); kg.addColorStop(1, 'rgba(70,36,12,0)');
        g.fillStyle = kg;
        g.beginPath(); g.ellipse(kx, ky, rh * 0.7, rh * 0.38, 0, 0, 6.3); g.fill();
      }
      // seams
      g.fillStyle = 'rgba(52,26,8,0.55)';
      g.fillRect(px, y + rh - 1.3, len, 1.3);   // lower long edge
      g.fillRect(px, y, 1.3, rh);                // end joint
      g.fillStyle = 'rgba(255,240,205,0.22)';
      g.fillRect(px, y + 0.3, len, 1);           // bevel highlight on upper edge
    }
  };

  for (let row = 0; row < rows; row++) {
    let x = -r() * size * 0.35;
    const y = row * rh;
    while (x < size) {
      const len = size * (0.2 + r() * 0.36);
      plank(x, y, len, { h: (r() - 0.5) * 7, s: (r() - 0.5) * 10, l: (r() - 0.5) * 9 });
      x += len;
    }
  }
  // fine speckle
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(60,30,10,0.05)' : 'rgba(255,240,200,0.05)';
    g.fillRect(r() * size, r() * size, 1 + r() * 2, 1);
  }
  return c;
}

// ---- Ball + flames logo ---------------------------------------------------------------------------------------------
function flame(g, bx, by, w, h, lean) {
  g.moveTo(bx - w / 2, by);
  g.bezierCurveTo(bx - w * 0.62, by - h * 0.4, bx - w * 0.1 + lean * 0.4, by - h * 0.55, bx + lean, by - h);
  g.bezierCurveTo(bx + w * 0.12 + lean, by - h * 0.55, bx + w * 0.62, by - h * 0.35, bx + w / 2, by);
  g.closePath();
}

/** Flaming basketball emblem centred at (cx,cy), ball radius r. */
export function drawBallLogo(g, cx, cy, r) {
  g.save();
  g.translate(cx, cy);
  // flames behind the ball
  const tongues = [
    [-0.78, 0.15, 0.55, 1.15, -0.25], [-0.5, -0.1, 0.6, 1.65, -0.2], [-0.2, -0.35, 0.62, 2.0, -0.08], [0.1, -0.4, 0.66, 2.25, 0.05],
    [0.4, -0.3, 0.6, 1.85, 0.15], [0.68, -0.05, 0.55, 1.45, 0.22], [0.88, 0.2, 0.45, 0.95, 0.2],
  ];
  const layers = [['#c8102e', 1.0], ['#ff5a1a', 0.78], ['#ffb11a', 0.54], ['#fff0a0', 0.3]];
  for (const [col, sc] of layers) {
    g.fillStyle = col;
    g.beginPath();
    for (const t of tongues) flame(g, t[0] * r, t[1] * r, t[2] * r * sc * 1.1, t[3] * r * sc, t[4] * r);
    g.fill();
  }
  // ball
  const bg = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  bg.addColorStop(0, '#ffc15a'); bg.addColorStop(0.45, '#ff8a1f'); bg.addColorStop(1, '#b53c00');
  g.fillStyle = bg;
  g.strokeStyle = '#150a05';
  g.lineWidth = r * 0.09;
  g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.fill(); g.stroke();
  g.lineWidth = r * 0.07;
  g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke();
  g.beginPath(); g.arc(-r * 1.25, 0, r * 0.95, -0.95, 0.95); g.stroke();
  g.beginPath(); g.arc(r * 1.25, 0, r * 0.95, Math.PI - 0.95, Math.PI + 0.95); g.stroke();
  g.restore();
}

// ---- Court paint map (RGBA, premultiplied, 28 x 16 m) ----------------------------------------------------------------
/**
 * Draws the painted court into `canvas`. Pixel (px,py) = ((x+14)*s, (z+8)*s); z = -8 is the top row (the far side as seen
 * from the broadcast camera), so text drawn upright reads correctly from the +z side.
 * `sides[0]` is the team whose house is the -x end, `sides[1]` the +x end.
 */
export function paintCourt(canvas, sides) {
  const W = canvas.width, H = canvas.height;
  const s = W / FLOOR_W;
  const g = canvas.getContext('2d');
  const X = (x) => (x + 14) * s;
  const Z = (z) => (z + 8) * s;
  g.clearRect(0, 0, W, H);
  g.lineCap = 'butt';

  // 1) apron outside the lines: deep navy, with team colour washes towards each end
  g.fillStyle = 'rgba(11,15,38,0.93)';
  g.fillRect(0, 0, W, H);
  g.clearRect(X(-COURT.HL), Z(-COURT.HW), COURT.HL * 2 * s, COURT.HW * 2 * s);

  // 2) end strips: team colour, big team name (letters' tops point at centre court)
  sides.forEach((tm, i) => {
    const sgn = i === 0 ? -1 : 1;
    const c = tm.colors;
    const x0 = sgn > 0 ? COURT.HL : -14, x1 = sgn > 0 ? 14 : -COURT.HL;
    const grad = g.createLinearGradient(X(sgn > 0 ? 12 : -12), 0, X(sgn > 0 ? 14 : -14), 0);
    grad.addColorStop(0, hexCss(shade(c.primary, 0.78), 0.97));
    grad.addColorStop(1, hexCss(shade(c.primary, 0.42), 0.97));
    g.fillStyle = grad;
    g.fillRect(X(x0), Z(-8), (x1 - x0) * s, 16 * s);
    // accent stripe along the baseline
    g.fillStyle = hexCss(c.secondary, 0.95);
    g.fillRect(X(sgn > 0 ? 12.0 : -12.18), Z(-8), 0.18 * s, 16 * s);
    g.save();
    g.translate(X(sgn * 13.05), Z(0));
    g.rotate(sgn > 0 ? -Math.PI / 2 : Math.PI / 2);
    const name = tm.team.name;
    const px = fitFont(g, name, 12.5 * s, 1.55 * s);
    const lightPrimary = lum(c.primary) > 0.7;
    outlinedText(g, name, px, hexCss(lightPrimary ? c.secondary : mixHex(c.trim, 0xffffff, 0.3)), hexCss(shade(c.primary, 0.18)), px * 0.14);
    g.restore();
  });

  // 3) side strips: league text, upright for the +z camera
  g.save();
  for (const zc of [-7.25, 7.25]) {
    for (const [xc, txt] of [[-7.6, 'RIM RIOT'], [0, 'STREET LEAGUE'], [7.6, 'RIM RIOT']]) {
      g.save();
      g.translate(X(xc), Z(zc));
      const px = fitFont(g, txt, 4.6 * s, 0.56 * s);
      outlinedText(g, txt, px, 'rgba(230,236,255,0.92)', 'rgba(8,10,30,0.9)', px * 0.1);
      g.restore();
    }
  }
  g.restore();

  // 4) the keys (lane + free-throw semicircle) in team colours
  const keyFill = (tm, sgn) => {
    const c = tm.colors;
    const xb = sgn * COURT.HL, xf = sgn * (COURT.HL - COURT.FT_DIST);
    const grad = g.createLinearGradient(X(xb), 0, X(xf), 0);
    grad.addColorStop(0, hexCss(shade(c.primary, 1.0), 0.97));
    grad.addColorStop(1, hexCss(shade(c.primary, 0.84), 0.97));
    g.fillStyle = grad;
    g.fillRect(Math.min(X(xb), X(xf)), Z(-COURT.LANE_HW), Math.abs(X(xb) - X(xf)), COURT.LANE_HW * 2 * s);
    g.beginPath();
    g.arc(X(xf), Z(0), COURT.CENTER_R * s, sgn > 0 ? Math.PI / 2 : -Math.PI / 2, sgn > 0 ? Math.PI * 1.5 : Math.PI / 2, sgn < 0 ? false : false);
    g.closePath();
    g.fill();
  };
  keyFill(sides[0], -1);
  keyFill(sides[1], 1);

  // 5) lines
  const white = 'rgba(250,247,238,0.97)';
  const lineW = 0.065 * s;
  g.lineWidth = lineW;
  g.strokeStyle = white;
  g.strokeRect(X(-COURT.HL), Z(-COURT.HW), COURT.HL * 2 * s, COURT.HW * 2 * s);
  g.beginPath(); g.moveTo(X(0), Z(-COURT.HW)); g.lineTo(X(0), Z(COURT.HW)); g.stroke();

  sides.forEach((tm, i) => {
    const sgn = i === 0 ? -1 : 1;
    const c = tm.colors;
    const rimX = sgn * COURT.RIM_X;
    const xb = sgn * COURT.HL, xf = sgn * (COURT.HL - COURT.FT_DIST);
    const laneLine = lum(c.primary) > 0.7 ? hexCss(shade(c.secondary, 0.8)) : white;
    g.strokeStyle = laneLine;
    g.lineWidth = lineW;
    g.strokeRect(Math.min(X(xb), X(xf)), Z(-COURT.LANE_HW), Math.abs(X(xb) - X(xf)), COURT.LANE_HW * 2 * s);
    // free-throw circle: solid toward the middle, dashed inside the key
    g.beginPath();
    g.arc(X(xf), Z(0), COURT.CENTER_R * s, sgn > 0 ? Math.PI / 2 : -Math.PI / 2, sgn > 0 ? Math.PI * 1.5 : Math.PI / 2);
    g.stroke();
    g.setLineDash([0.28 * s, 0.22 * s]);
    g.beginPath();
    g.arc(X(xf), Z(0), COURT.CENTER_R * s, sgn > 0 ? -Math.PI / 2 : Math.PI / 2, sgn > 0 ? Math.PI / 2 : Math.PI * 1.5);
    g.stroke();
    g.setLineDash([]);
    // lane marks (hash ticks)
    g.fillStyle = laneLine;
    for (const d of [1.7, 2.5, 3.3, 4.1]) {
      const mx = sgn * (COURT.HL - d);
      for (const zz of [-1, 1]) g.fillRect(X(mx) - 0.025 * s, Z(zz * COURT.LANE_HW) + (zz > 0 ? 0 : -0.22 * s), 0.05 * s, 0.22 * s);
    }
    g.strokeStyle = white;
    // three point line
    const a0 = Math.asin(COURT.THREE_CORNER_Z / COURT.THREE_R);
    g.beginPath();
    for (let k = 0; k <= 48; k++) {
      const a = -a0 + (2 * a0 * k) / 48;
      const px = rimX - sgn * Math.cos(a) * COURT.THREE_R, pz = Math.sin(a) * COURT.THREE_R;
      if (k === 0) g.moveTo(X(px), Z(pz)); else g.lineTo(X(px), Z(pz));
    }
    g.stroke();
    const cx3 = rimX - sgn * Math.cos(a0) * COURT.THREE_R;
    for (const zz of [-1, 1]) {
      g.beginPath(); g.moveTo(X(cx3), Z(zz * COURT.THREE_CORNER_Z)); g.lineTo(X(xb), Z(zz * COURT.THREE_CORNER_Z)); g.stroke();
    }
    // restricted area
    g.beginPath();
    g.arc(X(rimX), Z(0), 0.9 * s, sgn > 0 ? Math.PI / 2 : -Math.PI / 2, sgn > 0 ? Math.PI * 1.5 : Math.PI / 2);
    g.stroke();
    for (const zz of [-1, 1]) { g.beginPath(); g.moveTo(X(rimX), Z(zz * 0.9)); g.lineTo(X(sgn * 11.1), Z(zz * 0.9)); g.stroke(); }
    // backboard line
    g.lineWidth = lineW * 1.6;
    g.beginPath(); g.moveTo(X(sgn * COURT.BOARD_X), Z(-0.9)); g.lineTo(X(sgn * COURT.BOARD_X), Z(0.9)); g.stroke();

    // team abbreviation in the key (upright for the +z camera)
    g.save();
    g.translate(X(sgn * 8.15), Z(0));
    const abbr = tm.team.abbr;
    const px = fitFont(g, abbr, 3.0 * s, 1.55 * s);
    const pc = lum(c.primary) > 0.7 ? shade(c.secondary, 0.85) : c.secondary;
    outlinedText(g, abbr, px, hexCss(pc, 0.96), hexCss(shade(c.primary, 0.25), 0.9), px * 0.12);
    g.restore();
  });

  // 6) centre circle + logo
  g.save();
  g.translate(X(0), Z(0));
  const cr = COURT.CENTER_R * s;
  const cg = g.createRadialGradient(0, 0, cr * 0.2, 0, 0, cr);
  cg.addColorStop(0, 'rgba(22,26,66,0.96)'); cg.addColorStop(1, 'rgba(10,12,34,0.97)');
  g.fillStyle = cg;
  g.beginPath(); g.arc(0, 0, cr, 0, 6.2832); g.fill();
  g.strokeStyle = hexCss(sides[0].colors.secondary, 0.95);
  g.lineWidth = 0.16 * s;
  g.beginPath(); g.arc(0, 0, cr * 0.93, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
  g.strokeStyle = hexCss(sides[1].colors.secondary, 0.95);
  g.beginPath(); g.arc(0, 0, cr * 0.93, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
  g.strokeStyle = white;
  g.lineWidth = lineW;
  g.beginPath(); g.arc(0, 0, cr, 0, 6.2832); g.stroke();
  drawBallLogo(g, 0, -0.34 * s, 0.5 * s);
  g.translate(0, 1.02 * s);
  const lp = fitFont(g, 'RIM RIOT', 2.9 * s, 0.62 * s);
  outlinedText(g, 'RIM RIOT', lp, '#ffd23a', 'rgba(12,8,30,0.95)', lp * 0.16);
  g.restore();
}

// ---- Backboard glass ------------------------------------------------------------------------------------------------
export function makeBackboardCanvas() {
  const W = 512, H = Math.round(512 * (COURT.BOARD_H / COURT.BOARD_W));
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const ppm = W / COURT.BOARD_W;
  g.clearRect(0, 0, W, H);
  // faint cool tint
  g.fillStyle = 'rgba(150,200,235,0.10)';
  g.fillRect(0, 0, W, H);
  // diagonal sheen streaks
  const sh = g.createLinearGradient(0, 0, W, H);
  sh.addColorStop(0, 'rgba(255,255,255,0)');
  sh.addColorStop(0.28, 'rgba(255,255,255,0.0)');
  sh.addColorStop(0.34, 'rgba(255,255,255,0.20)');
  sh.addColorStop(0.40, 'rgba(255,255,255,0.0)');
  sh.addColorStop(0.50, 'rgba(255,255,255,0.0)');
  sh.addColorStop(0.55, 'rgba(255,255,255,0.12)');
  sh.addColorStop(0.60, 'rgba(255,255,255,0.0)');
  sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  // white border and shooter's square (bottom edge at rim height)
  g.strokeStyle = 'rgba(255,255,255,0.97)';
  g.lineWidth = 0.05 * ppm;
  const b = 0.045 * ppm;
  g.strokeRect(b + g.lineWidth / 2, b + g.lineWidth / 2, W - 2 * b - g.lineWidth, H - 2 * b - g.lineWidth);
  const sqW = 0.62 * ppm, sqH = 0.47 * ppm;
  const sqBottom = H - (COURT.RIM_Y - COURT.BOARD_Y0 + 0.02) * ppm;
  g.strokeRect(W / 2 - sqW / 2, sqBottom - sqH, sqW, sqH);
  return c;
}

// ---- Seven segment digits (shot clock, jumbotron clock) ---------------------------------------------------------------
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
/** Draws one digit in a w x h box. */
export function drawDigit(g, ch, x, y, w, h, on, off) {
  const t = Math.max(2, w * 0.18);
  const segs = SEG[ch] || '';
  const rect = {
    a: [x + t * 0.6, y, w - t * 1.2, t], b: [x + w - t, y + t * 0.6, t, h / 2 - t * 0.9], c: [x + w - t, y + h / 2 + t * 0.3, t, h / 2 - t * 0.9],
    d: [x + t * 0.6, y + h - t, w - t * 1.2, t], e: [x, y + h / 2 + t * 0.3, t, h / 2 - t * 0.9], f: [x, y + t * 0.6, t, h / 2 - t * 0.9],
    g: [x + t * 0.6, y + h / 2 - t / 2, w - t * 1.2, t],
  };
  for (const k of 'abcdefg') {
    g.fillStyle = segs.includes(k) ? on : off;
    g.fillRect(rect[k][0], rect[k][1], rect[k][2], rect[k][3]);
  }
}

export function canvasTexture(canvas, { srgb = true, repeat = false, aniso = 4, premultiply = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  t.premultiplyAlpha = premultiply;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
