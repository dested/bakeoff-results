// Per-player 512x512 canvas atlas: jersey unwrap, head/face unwrap, shorts, white swatch.
// Layout (canvas pixels):
//   J  jersey      (0,0)   512x256   u around torso (front centre u=.25, back u=.75), v bottom->top
//   H  head        (0,256) 256x256   u around head (front u=.5), v chin->crown
//   S  shorts top  (256,256) 256x128 u around hips (front u=.25), v crotch->waistband
//   L  shorts leg  (256,384) 256x64  u around leg (outer side u=.5), v hem->top
//   W  white       (256,448) 256x64
import * as THREE from 'three';
import type { PlayerDef, TeamDef } from '../../sim/types';

export const ATLAS = 512;

const INSET = 2 / ATLAS;
export const uvJ = (u: number, v: number): [number, number] => [u, 0.5 + INSET + Math.min(1, Math.max(0, v)) * (0.5 - 2 * INSET)];
export const uvH = (u: number, v: number): [number, number] => [u * 0.5, INSET + Math.min(1, Math.max(0, v)) * (0.5 - 2 * INSET)];
export const uvS = (u: number, v: number): [number, number] => [0.5 + u * 0.5, 0.25 + INSET + Math.min(1, Math.max(0, v)) * (0.25 - 2 * INSET)];
export const uvL = (u: number, v: number): [number, number] => [0.5 + u * 0.5, 0.125 + INSET + Math.min(1, Math.max(0, v)) * (0.125 - 2 * INSET)];

function lum(hex: string) {
  const c = new THREE.Color(hex);
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b; // on sRGB components
}
function shade(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  const f = (x: number) => Math.round(Math.max(0, Math.min(1, k >= 0 ? x + (1 - x) * k : x * (1 + k))) * 255);
  return `rgb(${f(c.r)},${f(c.g)},${f(c.b)})`;
}
function rgba(hex: string, a: number): string {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
}

export function numberColors(team: TeamDef): { fill: string; stroke: string } {
  const { primary, secondary, accent, dark } = team.colors;
  let fill = secondary;
  if (dark && lum(secondary) < 0.45) fill = '#ffffff';
  if (!dark && lum(secondary) > 0.6) fill = '#111111';
  // outline: whichever of accent / white / black contrasts best with both primary and fill
  const cands = [accent, '#ffffff', '#111111', secondary];
  let best = cands[0], bestScore = -1;
  for (const c of cands) {
    if (c === fill) continue;
    const s = Math.min(Math.abs(lum(c) - lum(fill)), Math.abs(lum(c) - lum(primary)) + 0.15);
    if (s > bestScore) { bestScore = s; best = c; }
  }
  return { fill, stroke: best };
}

/** Hash-based value noise for hair speckle. */
function rnd(i: number) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/** Hairline height (head-local metres-normalised) as a function of |theta| around the head (0 = front). */
export function hairlineY(absTh: number): number {
  const k: number[][] = [[0, 0.099], [0.5, 0.094], [0.95, 0.085], [1.12, 0.056], [1.3, 0.054], [1.42, 0.074], [1.75, 0.06], [2.2, 0.036], [Math.PI, 0.02]];
  for (let i = 0; i < k.length - 1; i++) {
    if (absTh <= k[i + 1][0]) {
      const t = (absTh - k[i][0]) / (k[i + 1][0] - k[i][0]);
      const s = t * t * (3 - 2 * t);
      return k[i][1] + (k[i + 1][1] - k[i][1]) * s;
    }
  }
  return 0.02;
}

export interface HeadMap { y0: number; y1: number; } // head loft y range (for v)

export function paintAtlas(def: PlayerDef, team: TeamDef, head: HeadMap): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = ATLAS; cv.height = ATLAS;
  const g = cv.getContext('2d')!;
  const L = def.look;
  const { primary, secondary, accent } = team.colors;
  const skin = L.skin;
  const nc = numberColors(team);

  // ---------- white ----------
  g.fillStyle = '#ffffff';
  g.fillRect(256, 448, 256, 64);

  // ---------- jersey (0,0,512,256) ----------
  {
    const W = 512, Hh = 256;
    const X = (u: number) => u * W;
    const Yv = (v: number) => (1 - v) * Hh;
    g.save();
    g.beginPath(); g.rect(0, 0, W, Hh); g.clip();
    g.fillStyle = primary; g.fillRect(0, 0, W, Hh);
    // subtle vertical fabric shading
    const grd = g.createLinearGradient(0, 0, 0, Hh);
    grd.addColorStop(0, 'rgba(255,255,255,0.06)'); grd.addColorStop(1, 'rgba(0,0,0,0.10)');
    g.fillStyle = grd; g.fillRect(0, 0, W, Hh);
    // side panels (accent piping down both sides)
    for (const cu of [0, 0.5, 1]) {
      g.fillStyle = secondary; g.fillRect(X(cu) - 9, 0, 18, Hh);
      g.fillStyle = accent; g.fillRect(X(cu) - 4, 0, 8, Hh);
    }
    // bottom hem
    g.fillStyle = shade(primary, -0.15); g.fillRect(0, Yv(0.06), W, Hh);
    // armholes (skin) with trim, centred on the side seams
    const armhole = (cu: number) => {
      g.beginPath();
      const top = Yv(1.02), bot = Yv(0.66);
      g.moveTo(X(cu - 0.085), top);
      g.bezierCurveTo(X(cu - 0.08), Yv(0.8), X(cu - 0.05), bot, X(cu), bot);
      g.bezierCurveTo(X(cu + 0.05), bot, X(cu + 0.08), Yv(0.8), X(cu + 0.085), top);
      g.closePath();
    };
    const neck = (cu: number, depth: number, wTop: number) => {
      g.beginPath();
      g.moveTo(X(cu - wTop), Yv(1.02));
      g.bezierCurveTo(X(cu - wTop * 0.9), Yv(depth + 0.08), X(cu - 0.02), Yv(depth), X(cu), Yv(depth));
      g.bezierCurveTo(X(cu + 0.02), Yv(depth), X(cu + wTop * 0.9), Yv(depth + 0.08), X(cu + wTop), Yv(1.02));
      g.closePath();
    };
    const trimmed = (fn: () => void) => {
      fn(); g.lineWidth = 14; g.strokeStyle = accent; g.stroke();
      fn(); g.lineWidth = 9; g.strokeStyle = secondary; g.stroke();
      fn(); g.fillStyle = skin; g.fill();
    };
    for (const cu of [0, 0.5, 1]) trimmed(() => armhole(cu));
    trimmed(() => neck(0.25, 0.84, 0.105)); // front: V/scoop neck
    trimmed(() => neck(0.75, 0.93, 0.095)); // back
    // team wordmark (front, small, arched-ish)
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 22px "Arial Black", Impact, "Helvetica Neue", Arial, sans-serif';
    g.lineJoin = 'round';
    const word = team.name.toUpperCase();
    g.save();
    g.translate(X(0.25), Yv(0.75));
    g.scale(0.9, 1);
    g.lineWidth = 5; g.strokeStyle = nc.stroke; g.strokeText(word, 0, 0);
    g.fillStyle = nc.fill; g.fillText(word, 0, 0);
    g.restore();
    // numbers
    const num = String(L.number);
    const drawNum = (cx: number, cy: number, size: number) => {
      g.save();
      g.translate(cx, cy);
      g.scale(num.length > 1 ? 0.78 : 0.95, 1);
      g.font = `bold ${size}px "Arial Black", Impact, "Helvetica Neue", Arial, sans-serif`;
      g.lineWidth = 14; g.strokeStyle = 'rgba(0,0,0,0.25)'; g.strokeText(num, 3, 4);
      g.lineWidth = 12; g.strokeStyle = nc.stroke; g.strokeText(num, 0, 0);
      g.fillStyle = nc.fill; g.fillText(num, 0, 0);
      g.restore();
    };
    drawNum(X(0.25), Yv(0.43), 104);
    drawNum(X(0.75), Yv(0.5), 118);
    // name on the back
    g.save();
    g.translate(X(0.75), Yv(0.82));
    g.font = 'bold 20px "Arial Black", Impact, "Helvetica Neue", Arial, sans-serif';
    const nm = def.short;
    const tw = g.measureText(nm).width;
    g.scale(Math.min(1, 130 / Math.max(1, tw)), 1);
    g.lineWidth = 4; g.strokeStyle = nc.stroke; g.strokeText(nm, 0, 0);
    g.fillStyle = nc.fill; g.fillText(nm, 0, 0);
    g.restore();
    g.restore();
  }

  // ---------- shorts top (256,256,256,128) ----------
  {
    const ox = 256, oy = 256, W = 256, Hh = 128;
    g.save(); g.beginPath(); g.rect(ox, oy, W, Hh); g.clip();
    g.fillStyle = primary; g.fillRect(ox, oy, W, Hh);
    const grd = g.createLinearGradient(0, oy, 0, oy + Hh);
    grd.addColorStop(0, 'rgba(0,0,0,0.0)'); grd.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = grd; g.fillRect(ox, oy, W, Hh);
    for (const cu of [0, 0.5, 1]) {
      g.fillStyle = secondary; g.fillRect(ox + cu * W - 15, oy, 30, Hh);
      g.fillStyle = accent; g.fillRect(ox + cu * W - 6, oy, 12, Hh);
    }
    // waistband
    g.fillStyle = secondary; g.fillRect(ox, oy, W, Hh * 0.12);
    g.fillStyle = accent; g.fillRect(ox, oy + Hh * 0.12, W, 3);
    // little team monogram on front-left
    g.fillStyle = nc.fill;
    g.font = 'bold 16px "Arial Black", Impact, Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(team.abbr, ox + W * 0.34, oy + Hh * 0.45);
    g.restore();
  }
  // ---------- shorts leg (256,384,256,64) ----------
  {
    const ox = 256, oy = 384, W = 256, Hh = 64;
    g.save(); g.beginPath(); g.rect(ox, oy, W, Hh); g.clip();
    g.fillStyle = primary; g.fillRect(ox, oy, W, Hh);
    g.fillStyle = secondary; g.fillRect(ox + W * 0.5 - 15, oy, 30, Hh);
    g.fillStyle = accent; g.fillRect(ox + W * 0.5 - 6, oy, 12, Hh);
    // hem trim
    g.fillStyle = secondary; g.fillRect(ox, oy + Hh * 0.88, W, Hh * 0.12);
    g.fillStyle = accent; g.fillRect(ox, oy + Hh * 0.84, W, 3);
    g.restore();
  }

  // ---------- head (0,256,256,256) ----------
  {
    const ox = 0, oy = 256, S = 256;
    const vOf = (y: number) => (y - head.y0) / (head.y1 - head.y0);
    // u from theta (0 = front): u = .5 + th/2PI
    const X = (th: number) => ox + (0.5 + th / (Math.PI * 2)) * S;
    const Y = (y: number) => oy + (1 - vOf(y)) * S;
    g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip();
    g.fillStyle = skin; g.fillRect(ox, oy, S, S);
    // soft shading: darker under the jaw, slight warm cheeks
    let grd = g.createLinearGradient(0, Y(-0.017), 0, Y(0.02));
    grd.addColorStop(0, 'rgba(0,0,0,0.22)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(ox, Y(0.02), S, Y(-0.017) - Y(0.02));
    for (const sx of [-1, 1]) {
      const rg = g.createRadialGradient(X(sx * 0.62), Y(0.04), 1, X(sx * 0.62), Y(0.04), 16);
      rg.addColorStop(0, 'rgba(200,60,40,0.10)'); rg.addColorStop(1, 'rgba(200,60,40,0)');
      g.fillStyle = rg; g.fillRect(ox, oy, S, S);
    }
    const hairCol = L.hairColor;
    const isFem = !!L.female;
    // ---- scalp hair ----
    const scalp = (alpha: number, minY = -1) => {
      g.beginPath();
      const N = 64;
      g.moveTo(X(-Math.PI), Y(1));
      for (let i = 0; i <= N; i++) {
        const th = -Math.PI + (i / N) * Math.PI * 2;
        const y = Math.max(minY, hairlineY(Math.abs(th)));
        g.lineTo(X(th), Y(y));
      }
      g.lineTo(X(Math.PI), Y(1)); g.closePath();
      g.fillStyle = rgba(hairCol, alpha); g.fill();
    };
    const speckle = (alpha: number, count: number, yMin: number) => {
      for (let i = 0; i < count; i++) {
        const th = -Math.PI + rnd(i) * Math.PI * 2;
        const y = yMin + rnd(i + 999) * (0.13 - yMin);
        if (y < hairlineY(Math.abs(th))) continue;
        g.fillStyle = rnd(i + 77) > 0.5 ? rgba('#000000', alpha) : rgba('#ffffff', alpha * 0.5);
        g.fillRect(X(th), Y(y), 2, 2);
      }
    };
    switch (L.hair) {
      case 'bald': {
        // scalp shine
        const rg = g.createRadialGradient(X(0), Y(0.12), 2, X(0), Y(0.12), 40);
        rg.addColorStop(0, 'rgba(255,255,255,0.10)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.fillRect(ox, oy, S, S);
        break;
      }
      case 'buzz': scalp(0.85); speckle(0.25, 900, 0.02); break;
      case 'mohawk': scalp(0.28); break;
      case 'cornrows': {
        scalp(1.0);
        // rows run front -> crown -> back: lines of constant u
        g.save();
        g.beginPath();
        for (let i = 0; i <= 64; i++) { const th = -Math.PI + (i / 64) * Math.PI * 2; g.lineTo(X(th), Y(hairlineY(Math.abs(th)))); }
        g.lineTo(X(Math.PI), Y(0.2)); g.lineTo(X(-Math.PI), Y(0.2)); g.closePath(); g.clip();
        const rows = 18;
        for (let r = 0; r < rows; r++) {
          const th = -Math.PI + (r + 0.5) / rows * Math.PI * 2;
          g.fillStyle = shade(skin, -0.25);
          g.fillRect(X(th) - 1.2, oy, 2.4, S);
          g.fillStyle = shade(hairCol, 0.18);
          for (let k = 0; k < 40; k++) g.fillRect(X(th) + 3, oy + k * 7, 4, 3);
        }
        g.restore();
        break;
      }
      default: scalp(1.0); speckle(0.3, 500, 0.03); break;
    }
    // ---- brows ----
    const browCol = L.hair === 'bald' || L.hair === 'buzz' ? shade(hairCol === '#000000' ? '#1a1410' : hairCol, -0.2) : shade(hairCol, -0.1);
    g.strokeStyle = browCol; g.lineCap = 'round';
    g.lineWidth = isFem ? 3.2 : 5.2;
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(X(sx * 0.17), Y(0.084));
      g.quadraticCurveTo(X(sx * 0.42), Y(isFem ? 0.092 : 0.089), X(sx * 0.66), Y(0.083));
      g.stroke();
    }
    // ---- eyes ----
    for (const sx of [-1, 1]) {
      const cx = X(sx * 0.43), cy = Y(0.069);
      // socket shadow
      const rg = g.createRadialGradient(cx, cy, 2, cx, cy, 16);
      rg.addColorStop(0, 'rgba(0,0,0,0.18)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(cx - 18, cy - 18, 36, 36);
      g.beginPath(); g.ellipse(cx, cy, 9, 5.2, 0, 0, Math.PI * 2);
      g.fillStyle = '#f4f1ea'; g.fill();
      g.beginPath(); g.arc(cx + sx * -0.5, cy + 0.3, 4.2, 0, Math.PI * 2);
      g.fillStyle = '#3a2516'; g.fill();
      g.beginPath(); g.arc(cx + sx * -0.5, cy + 0.3, 2.2, 0, Math.PI * 2);
      g.fillStyle = '#0b0705'; g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(cx + sx * -0.5 - 2, cy - 2, 1.6, 1.6);
      // upper lid line
      g.beginPath(); g.ellipse(cx, cy + 0.5, 9.5, 5.6, 0, Math.PI * 1.08, Math.PI * 1.92);
      g.lineWidth = isFem ? 2.6 : 2.0; g.strokeStyle = '#120a06'; g.stroke();
    }
    // ---- nose shading / nostrils ----
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(X(sx * 0.09), Y(0.037), 3, 1.6, 0, 0, Math.PI * 2); g.fill(); }
    // ---- mouth ----
    const lip = isFem ? shade(skin, -0.38) : shade(skin, -0.3);
    g.fillStyle = lip;
    g.beginPath(); g.ellipse(X(0), Y(0.0215), 15, isFem ? 3.6 : 2.6, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = shade(skin, -0.6); g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(X(-0.24), Y(0.023)); g.quadraticCurveTo(X(0), Y(0.0205), X(0.24), Y(0.023)); g.stroke();
    // ---- facial hair paint ----
    const fh = L.facialHair;
    if (fh !== 'none') {
      g.fillStyle = rgba(hairCol, 0.95);
      if (fh === 'beard') {
        g.beginPath();
        g.moveTo(X(-1.35), Y(0.075));
        g.lineTo(X(-1.1), Y(0.05));
        g.quadraticCurveTo(X(-0.6), Y(0.036), X(-0.3), Y(0.04));
        g.lineTo(X(0.3), Y(0.04));
        g.quadraticCurveTo(X(0.6), Y(0.036), X(1.1), Y(0.05));
        g.lineTo(X(1.35), Y(0.075)); g.lineTo(X(1.45), Y(-0.02)); g.lineTo(X(-1.45), Y(-0.02)); g.closePath(); g.fill();
      } else if (fh === 'goatee') {
        g.beginPath(); g.ellipse(X(0), Y(0.0), 26, 22, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(X(0), Y(0.032), 20, 4, 0, 0, Math.PI * 2); g.fill();
      } else if (fh === 'mustache') {
        g.beginPath(); g.ellipse(X(0), Y(0.033), 22, 5, 0, 0, Math.PI * 2); g.fill();
      }
      // re-cut the mouth
      g.fillStyle = lip;
      g.beginPath(); g.ellipse(X(0), Y(0.0215), 13, 2.4, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  return cv;
}
