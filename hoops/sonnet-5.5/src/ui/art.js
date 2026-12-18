// Drawn character badges (pixel-art portraits built from rectangles) and team crests.
import { getGlyph } from './font.js';
import { makeIcon, poly, mix, rgb, hexCss, TAU } from './gfx.js';

const portraitCache = new Map();
const crestCache = new Map();

const PW = 32, PH = 36;

function rect(c, col, x, y, w, h) { c.fillStyle = col; c.fillRect(x, y, w, h); }

function drawHair(c, look, hair, hairDark, hairLight, front) {
  // front=false -> things behind the head (afro mass, ponytail, braids); front=true -> over the head
  const st = look.hair;
  if (!front) {
    if (st === 'afro') {
      for (let y = -2; y < 26; y++) for (let x = 0; x < PW; x++) {
        const dx = x - 15.5, dy = y - 9.5;
        if (dx * dx / 120 + dy * dy / 100 < 1) { c.fillStyle = (dx + dy < -6) ? hairLight : hair; c.fillRect(x, y, 1, 1); }
      }
    } else if (st === 'ponytail') {
      rect(c, hair, 22, 8, 4, 3); rect(c, hair, 24, 10, 4, 4); rect(c, hairDark, 25, 14, 3, 6); rect(c, hairDark, 25, 20, 2, 3);
    } else if (st === 'braids') {
      for (const bx of [6, 8, 22, 24]) for (let y = 8; y < 28; y++) { c.fillStyle = (y + bx) % 4 < 2 ? hair : hairDark; c.fillRect(bx, y, 2, 1); }
    }
    return;
  }
  switch (st) {
    case 'bald':
      rect(c, 'rgba(255,255,255,0.35)', 12, 7, 4, 1); rect(c, 'rgba(255,255,255,0.25)', 11, 8, 2, 1);
      break;
    case 'fade':
      rect(c, hair, 11, 5, 10, 1); rect(c, hair, 10, 6, 12, 1); rect(c, hair, 9, 7, 14, 2);
      rect(c, hairDark, 9, 9, 1, 4); rect(c, hairDark, 22, 9, 1, 4);
      rect(c, hairLight, 12, 6, 4, 1);
      break;
    case 'afro':
      rect(c, hair, 9, 6, 14, 3); rect(c, hairDark, 9, 9, 1, 3); rect(c, hairDark, 22, 9, 1, 3);
      break;
    case 'braids':
      rect(c, hair, 10, 5, 12, 1); rect(c, hair, 9, 6, 14, 3); rect(c, hairLight, 11, 6, 4, 1);
      for (let i = 0; i < 6; i++) rect(c, hairDark, 10 + i * 2, 9, 1, 1);
      break;
    case 'mohawk':
      rect(c, hair, 14, 0, 4, 9); rect(c, hairLight, 14, 0, 1, 8); rect(c, hairDark, 17, 1, 1, 8);
      rect(c, hairDark, 11, 6, 10, 1); rect(c, hairDark, 10, 7, 12, 1);
      break;
    case 'flattop':
      rect(c, hair, 10, 0, 12, 8); rect(c, hairLight, 11, 1, 10, 1); rect(c, hairDark, 9, 6, 14, 3); rect(c, hairDark, 22, 8, 1, 4); rect(c, hairDark, 9, 8, 1, 4);
      break;
    case 'ponytail':
      rect(c, hair, 11, 5, 10, 1); rect(c, hair, 10, 6, 12, 1); rect(c, hair, 9, 7, 14, 2); rect(c, hairLight, 12, 6, 4, 1);
      rect(c, hairDark, 9, 9, 1, 3);
      break;
    case 'bun':
      rect(c, hair, 11, 5, 10, 1); rect(c, hair, 10, 6, 12, 1); rect(c, hair, 9, 7, 14, 2); rect(c, hairLight, 12, 6, 4, 1);
      rect(c, hair, 13, 0, 6, 1); rect(c, hair, 12, 1, 8, 3); rect(c, hairLight, 13, 1, 3, 1); rect(c, hairDark, 18, 3, 2, 1); rect(c, hair, 13, 4, 6, 1);
      break;
    default: break;
  }
}

/** Pixel portrait canvas (32x36 cells, transparent bg). Cached. */
export function portrait(look, colors, number, key) {
  const ck = key + '|' + colors.primary + '|' + colors.secondary;
  let cv = portraitCache.get(ck);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = PW; cv.height = PH;
  const c = cv.getContext('2d');
  const skin = hexCss(look.skin), skinDark = hexCss(mix(look.skin, 0x000000, 0.22)), skinLight = hexCss(mix(look.skin, 0xffffff, 0.18));
  const hair = hexCss(look.hairColor), hairDark = hexCss(mix(look.hairColor, 0x000000, 0.4)), hairLight = hexCss(mix(look.hairColor, 0xffffff, 0.28));
  const jersey = hexCss(colors.primary), jerseyDark = hexCss(mix(colors.primary, 0x000000, 0.28)), trim = hexCss(colors.trim), sec = hexCss(colors.secondary);

  drawHair(c, look, hair, hairDark, hairLight, false);

  // jersey / shoulders
  for (let y = 25; y < PH; y++) {
    const hw = Math.min(15, 8 + (y - 25) * 1.1) | 0;
    rect(c, jersey, 16 - hw, y, hw * 2, 1);
    rect(c, jerseyDark, 16 + hw - 2, y, 2, 1);
    rect(c, sec, 16 - hw, y, 1, 1); rect(c, sec, 16 + hw - 1, y, 1, 1);
  }
  rect(c, sec, 3, 31, 2, 5); rect(c, sec, 27, 31, 2, 5);
  // neck + collar
  rect(c, skinDark, 13, 21, 6, 5);
  rect(c, trim, 11, 25, 10, 1); rect(c, trim, 12, 26, 1, 1); rect(c, trim, 19, 26, 1, 1); rect(c, skinDark, 13, 25, 6, 1); rect(c, skinDark, 14, 26, 4, 1);
  rect(c, trim, 12, 27, 1, 0); // collar tip
  // number on the chest
  const ns = String(number);
  const gw = 6;
  const nx = 16 - Math.floor((ns.length * gw - 1) / 2);
  for (let i = 0; i < ns.length; i++) {
    const g = getGlyph(ns[i], 'std');
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (g.rows[y][x] === '1') rect(c, hexCss(colors.number), nx + i * gw + x, 28 + y, 1, 1);
  }

  // head: rounded block
  const rows = [[11, 20], [10, 21], [9, 22], [9, 22], [9, 22], [9, 22], [9, 22], [9, 22], [9, 22], [9, 22], [9, 22], [9, 22], [10, 21], [10, 21], [11, 20], [12, 19], [13, 18]];
  rows.forEach(([a, b], i) => rect(c, skin, a, 6 + i, b - a + 1, 1));
  rect(c, skinDark, 21, 8, 1, 9); rect(c, skinDark, 20, 17, 1, 3);
  rect(c, skinLight, 10, 9, 1, 4);
  // ears
  rect(c, skinDark, 8, 12, 1, 4); rect(c, skinDark, 23, 12, 1, 4); rect(c, skin, 8, 13, 1, 2);
  // face
  rect(c, '#fff', 11, 13, 4, 2); rect(c, '#fff', 17, 13, 4, 2);
  rect(c, '#20140c', 13, 13, 2, 2); rect(c, '#20140c', 19, 13, 2, 2);
  rect(c, hairDark, 11, 11, 4, 1); rect(c, hairDark, 17, 11, 4, 1);
  rect(c, skinDark, 15, 15, 2, 2); // nose
  if (look.beard) {
    const bc = hairDark;
    rect(c, bc, 9, 15, 2, 4); rect(c, bc, 21, 15, 2, 4); rect(c, bc, 10, 19, 12, 2); rect(c, bc, 12, 21, 8, 2); rect(c, bc, 13, 17, 6, 1);
    rect(c, '#7a1d1d', 14, 18, 4, 1);
  } else {
    rect(c, '#7a1d1d', 13, 18, 6, 1); rect(c, '#b53030', 14, 19, 4, 1);
  }
  drawHair(c, look, hair, hairDark, hairLight, true);
  if (look.headband) { rect(c, sec, 9, 9, 14, 2); rect(c, trim, 9, 11, 14, 1); }
  portraitCache.set(ck, cv);
  return cv;
}
export const PORTRAIT_W = PW, PORTRAIT_H = PH;

// ---- team crests ---------------------------------------------------------------------------------------------
function crestGlyph(c, id, col, col2) {
  c.fillStyle = col; c.strokeStyle = col;
  switch (id) {
    case 'hammers': {
      c.save(); c.translate(20, 20); c.rotate(-0.6);
      c.fillRect(-2.4, -6, 4.8, 24);
      c.fillStyle = col2; c.fillRect(-11, -10, 22, 9);
      c.fillStyle = col; c.fillRect(-11, -10, 22, 3);
      c.restore();
      break;
    }
    case 'scorpions': {
      c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.arc(23, 21, 9, Math.PI * 0.55, Math.PI * 1.85); c.stroke();
      poly(c, [29, 8, 34, 13, 27, 13], col2);
      c.fillStyle = col; c.beginPath(); c.ellipse(15, 26, 6, 4, 0, 0, TAU); c.fill();
      c.lineWidth = 3; c.beginPath(); c.moveTo(11, 24); c.lineTo(7, 18); c.moveTo(7, 18); c.lineTo(11, 17); c.stroke();
      break;
    }
    case 'foxes': {
      poly(c, [8, 7, 15, 15, 25, 15, 32, 7, 31, 24, 20, 35, 9, 24], col);
      poly(c, [10, 10, 14, 15, 11, 16], col2); poly(c, [30, 10, 26, 15, 29, 16], col2);
      poly(c, [14, 26, 20, 35, 26, 26, 20, 22], '#fff');
      c.fillStyle = '#15151a'; c.fillRect(13, 19, 3, 2); c.fillRect(24, 19, 3, 2); c.fillRect(19, 31, 3, 3);
      break;
    }
    case 'yetis': {
      c.lineWidth = 3; c.lineCap = 'butt';
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI / 3 + 0.5;
        c.beginPath(); c.moveTo(20 + Math.cos(a) * 11, 21 + Math.sin(a) * 11); c.lineTo(20 - Math.cos(a) * 11, 21 - Math.sin(a) * 11); c.stroke();
        for (const s of [-1, 1]) {
          const bx = 20 + Math.cos(a) * 7 * s, by = 21 + Math.sin(a) * 7 * s;
          c.lineWidth = 2;
          c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a + 0.9 * s) * 4 * s, by + Math.sin(a + 0.9 * s) * 4 * s); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a - 0.9 * s) * 4 * s, by + Math.sin(a - 0.9 * s) * 4 * s); c.stroke();
          c.lineWidth = 3;
        }
      }
      c.fillStyle = col2; c.beginPath(); c.arc(20, 21, 3, 0, TAU); c.fill();
      break;
    }
    default: break;
  }
}

/** Team crest canvas (40x44 cells, hard pixels). Cached per team + kit colours. */
export function crest(team, colors) {
  const ck = team.id + '|' + colors.primary + '|' + colors.secondary;
  let cv = crestCache.get(ck);
  if (cv) return cv;
  const prim = hexCss(colors.primary), sec = hexCss(colors.secondary), trim = hexCss(colors.trim);
  const dark = hexCss(mix(colors.primary, 0, 0.5));
  const pal = [[16, 16, 24], [255, 255, 255], rgb(colors.primary), rgb(colors.secondary), rgb(colors.trim), rgb(mix(colors.primary, 0, 0.5))];
  cv = makeIcon(40, 44, (c) => {
    // shield
    poly(c, [2, 2, 38, 2, 38, 20, 33, 31, 20, 42, 7, 31, 2, 20], hexCss(0x15151a));
    poly(c, [4, 4, 36, 4, 36, 19, 31.5, 29.5, 20, 39.5, 8.5, 29.5, 4, 19], trim);
    poly(c, [6, 6, 34, 6, 34, 18.5, 30, 28, 20, 36.5, 10, 28, 6, 18.5], prim);
    poly(c, [6, 6, 34, 6, 34, 11, 6, 11], dark);
    // glyph in the secondary colour on a primary field
    c.save(); c.translate(0, 1);
    crestGlyph(c, team.id, sec, trim);
    c.restore();
  }, '#101018', pal);
  crestCache.set(ck, cv);
  return cv;
}
