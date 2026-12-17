// Cinderreach client - baked player character sprite sheets (4 facings x 14 frames).
import { CLASSES, type ClassId } from '../shared/config';

export const ANIMC: Record<string, number[]> = {
  idle: [0, 1], walk: [2, 3, 4, 5], attack: [6, 7, 8], cast: [9, 10], hurt: [11], dead: [12, 13],
};
export const CELL = 96;
export const COLS = 4;   // facings: front, right, back, left
export const ROWS = 14;

export interface EquipSig { weapon?: string; armorTier?: number; helm?: boolean; shield?: boolean; glow?: number; }

export interface CharArt { canvas: HTMLCanvasElement; cell: number; cols: number; rows: number; }

const cache = new Map<string, CharArt>();

export function facingFromDir(dir: number, vx = 0, vy = 0): number {
  // screen-space: sx = dx - dy, sy = dx + dy
  const sx = vx - vy, sy = vx + vy;
  if (Math.abs(sy) >= Math.abs(sx)) return sy >= 0 ? 0 : 2;   // front / back
  return sx > 0 ? 1 : 3;                                       // right / left
}

export function buildChar(cls: ClassId, sig: EquipSig): CharArt {
  const key = `${cls}|${sig.weapon || ''}|${sig.armorTier || 0}|${sig.helm ? 1 : 0}|${sig.shield ? 1 : 0}|${sig.glow || 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = CELL * COLS; canvas.height = CELL * ROWS;
  const g = canvas.getContext('2d')!;
  const c = CLASSES[cls];
  for (let f = 0; f < ROWS; f++) {
    for (let fac = 0; fac < COLS; fac++) {
      const x = fac * CELL, y = f * CELL;
      g.save();
      g.translate(x + CELL / 2, y + CELL - 8);
      drawPose(g, cls, fac, f, sig, c.color, c.color2);
      g.restore();
    }
  }
  const art = { canvas, cell: CELL, cols: COLS, rows: ROWS };
  cache.set(key, art);
  return art;
}

interface Pose { bob: number; legL: number; legR: number; armL: number; armR: number; lean: number; weapon: number; }

function poseFor(frame: number, t: number): Pose {
  const p: Pose = { bob: 0, legL: 0, legR: 0, armL: 0, armR: 0, lean: 0, weapon: 0 };
  switch (frame) {
    case 0: p.bob = Math.sin(t * 2) * 1; p.armL = 0.1; p.armR = -0.1; break;
    case 1: p.bob = Math.sin(t * 2 + 1) * 1; p.armL = -0.1; p.armR = 0.1; break;
    case 2: p.legL = 0.5; p.legR = -0.5; p.armR = 0.4; p.armL = -0.4; p.bob = -1; break;
    case 3: p.legL = 0.2; p.legR = 0.2; p.bob = 0; break;
    case 4: p.legL = -0.5; p.legR = 0.5; p.armR = -0.4; p.armL = 0.4; p.bob = -1; break;
    case 5: p.legL = 0.2; p.legR = 0.2; break;
    case 6: p.lean = -0.25; p.armR = -1.2; p.weapon = -1.2; break;      // windup
    case 7: p.lean = 0.3; p.armR = 1.1; p.weapon = 1.3; p.legL = 0.4; break; // strike
    case 8: p.lean = 0.1; p.armR = 0.5; p.weapon = 0.6; break;          // recover
    case 9: p.armL = -0.9; p.armR = -0.9; p.bob = 1; break;             // cast wind
    case 10: p.armL = -1.3; p.armR = -1.3; p.bob = -1; break;           // cast release
    case 11: p.lean = -0.4; p.armL = 0.6; p.armR = 0.6; break;          // hurt
    case 12: p.lean = 0.9; p.bob = 6; break;                            // dead fall
    case 13: p.lean = 1.4; p.bob = 12; break;                           // dead down
  }
  return p;
}

function drawPose(g: CanvasRenderingContext2D, cls: ClassId, fac: number, frame: number, sig: EquipSig, col: string, col2: string) {
  const t = frame;
  const p = poseFor(frame, t);
  const mirror = fac === 3 ? -1 : 1;
  g.scale(mirror, 1);
  if (fac === 2) g.globalAlpha = 0.96;

  // shadow
  g.save();
  g.globalAlpha = 0.35;
  g.fillStyle = '#000';
  g.beginPath(); g.ellipse(0, 2, 16, 6, 0, 0, Math.PI * 2); g.fill();
  g.restore();

  const dead = frame >= 12;
  if (dead) { g.translate(0, p.bob * 0.4); g.rotate(p.lean * 0.5); }
  else g.rotate(p.lean * 0.15);

  const skin = cls === 'emberwright' ? '#d8b48c' : cls === 'nightblade' ? '#c9a68a' : '#d8b48c';
  const tier = sig.armorTier || 0;
  const armorCol = ['#6b6257', '#8a8f96', '#b0873f', '#c9b26a'][Math.min(3, tier)];
  const robe = cls === 'emberwright';
  const bulky = cls === 'warden';

  const torsoW = bulky ? 16 : robe ? 13 : 12;
  const torsoH = 20;
  const hipY = -14;
  const headY = hipY - torsoH - 8;

  // legs
  g.strokeStyle = shade(col2, -0.2); g.lineWidth = bulky ? 6 : 5; g.lineCap = 'round';
  drawLimb(g, -4, hipY, -4 + p.legL * 6, 0, g.strokeStyle, g.lineWidth);
  drawLimb(g, 4, hipY, 4 + p.legR * 6, 0, g.strokeStyle, g.lineWidth);
  // boots
  g.fillStyle = shade(armorCol, -0.3);
  g.beginPath(); g.ellipse(-4 + p.legL * 6, 0, 4, 2.5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(4 + p.legR * 6, 0, 4, 2.5, 0, 0, Math.PI * 2); g.fill();

  // torso
  const grad = g.createLinearGradient(-torsoW / 2, hipY - torsoH, torsoW / 2, hipY);
  grad.addColorStop(0, shade(robe ? col : armorCol, 0.15));
  grad.addColorStop(1, shade(robe ? col : armorCol, -0.25));
  g.fillStyle = grad;
  roundRect(g, -torsoW / 2, hipY - torsoH, torsoW, torsoH, 4); g.fill();
  // belt / trim
  g.fillStyle = shade(col, 0.1);
  g.fillRect(-torsoW / 2, hipY - 4, torsoW, 3);
  if (robe) { // robe skirt
    g.fillStyle = shade(col, -0.15);
    g.beginPath(); g.moveTo(-torsoW / 2, hipY - 4); g.lineTo(torsoW / 2, hipY - 4); g.lineTo(torsoW / 2 + 4, hipY + 8); g.lineTo(-torsoW / 2 - 4, hipY + 8); g.closePath(); g.fill();
  }
  // chest plate highlight by tier
  if (tier > 0) {
    g.fillStyle = shade(armorCol, 0.25);
    roundRect(g, -torsoW / 2 + 2, hipY - torsoH + 3, torsoW - 4, 8, 3); g.fill();
  }

  // arms
  const shoulderY = hipY - torsoH + 4;
  g.strokeStyle = shade(robe ? col : armorCol, -0.1); g.lineWidth = bulky ? 6 : 5;
  const armAx = -torsoW / 2 - 1, armBx = torsoW / 2 + 1;
  drawLimb(g, armAx, shoulderY, armAx - 3 + p.armL * 8, shoulderY + 12 + Math.abs(p.armL) * 2, g.strokeStyle, g.lineWidth);
  drawLimb(g, armBx, shoulderY, armBx + 3 + p.armR * 8, shoulderY + 12 + Math.abs(p.armR) * 2, g.strokeStyle, g.lineWidth);
  // hands
  g.fillStyle = skin;
  g.beginPath(); g.arc(armAx - 3 + p.armL * 8, shoulderY + 13 + Math.abs(p.armL) * 2, 2.4, 0, Math.PI * 2); g.fill();
  const handX = armBx + 3 + p.armR * 8, handY = shoulderY + 13 + Math.abs(p.armR) * 2;
  g.beginPath(); g.arc(handX, handY, 2.4, 0, Math.PI * 2); g.fill();

  // head
  g.fillStyle = skin;
  g.beginPath(); g.arc(0, headY, 7, 0, Math.PI * 2); g.fill();
  // hair / hood
  if (cls === 'nightblade') {
    g.fillStyle = shade(col2, -0.3);
    g.beginPath(); g.arc(0, headY - 1, 7.5, Math.PI, 0); g.fill();
    g.fillRect(-7.5, headY - 2, 15, 4);
  } else {
    g.fillStyle = shade(col2, -0.2);
    g.beginPath(); g.arc(0, headY - 2, 7, Math.PI, 0); g.fill();
  }
  if (fac === 2) { /* back of head: no face */ }
  else if (!dead) {
    g.fillStyle = '#2a2018';
    g.fillRect(-3, headY - 1, 2, 2); g.fillRect(1, headY - 1, 2, 2);
  }
  if (sig.helm) {
    g.fillStyle = shade(armorCol, 0.1);
    g.beginPath(); g.arc(0, headY - 2, 8, Math.PI, 0); g.fill();
    g.fillRect(-8, headY - 2, 16, 3);
    if (cls === 'warden') { g.fillRect(-1, headY - 10, 2, 6); }
  }

  // shield (offhand) on left arm
  if (sig.shield) {
    g.save();
    g.translate(armAx - 4 + p.armL * 8, shoulderY + 8 + p.armL * 2);
    g.fillStyle = shade(armorCol, 0.05);
    roundRect(g, -5, -8, 10, 16, 3); g.fill();
    g.fillStyle = shade(col, 0.2);
    g.fillRect(-1, -6, 2, 12);
    g.restore();
  }

  // weapon in right hand
  drawWeapon(g, sig.weapon || '', handX, handY, p.weapon, fac, col, col2, cls);

  // glow for epic/legendary
  const glow = sig.glow || 0;
  if (glow > 0 && !dead) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gc = glow === 2 ? '255,154,46' : '192,123,255';
    const rg = g.createRadialGradient(0, hipY - 10, 2, 0, hipY - 10, 26);
    rg.addColorStop(0, `rgba(${gc},0.35)`); rg.addColorStop(1, `rgba(${gc},0)`);
    g.fillStyle = rg; g.beginPath(); g.arc(0, hipY - 10, 26, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  g.globalAlpha = 1;
}

function drawLimb(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, col: string, w: number) {
  g.strokeStyle = col; g.lineWidth = w;
  g.beginPath(); g.moveTo(x1, y1);
  const mx = (x1 + x2) / 2 + (y2 - y1) * 0.1, my = (y1 + y2) / 2;
  g.quadraticCurveTo(mx, my, x2, y2);
  g.stroke();
}

function drawWeapon(g: CanvasRenderingContext2D, weapon: string, hx: number, hy: number, ang: number, fac: number, col: string, col2: string, cls: ClassId) {
  if (!weapon) return;
  g.save();
  g.translate(hx, hy);
  g.rotate(ang * 0.9 + (fac === 2 ? 0.3 : 0));
  if (weapon === 'sword') {
    g.fillStyle = '#c8cdd4';
    g.beginPath(); g.moveTo(-1.5, 0); g.lineTo(1.5, 0); g.lineTo(1.2, -26); g.lineTo(0, -30); g.lineTo(-1.2, -26); g.closePath(); g.fill();
    g.fillStyle = '#8a6a3a'; g.fillRect(-4, -2, 8, 3);
    g.fillStyle = '#5a4326'; g.fillRect(-1.5, 0, 3, 7);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(-0.5, -26, 1, 24);
  } else if (weapon === 'staff') {
    g.strokeStyle = '#6b4a2a'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -30); g.stroke();
    const rg = g.createRadialGradient(0, -32, 1, 0, -32, 8);
    rg.addColorStop(0, '#ffd166'); rg.addColorStop(0.5, '#ff7a33'); rg.addColorStop(1, 'rgba(255,122,51,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(0, -32, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff7a33'; g.beginPath(); g.arc(0, -32, 3, 0, Math.PI * 2); g.fill();
  } else if (weapon === 'dagger') {
    g.fillStyle = '#dfe4ea';
    g.beginPath(); g.moveTo(-1.2, 0); g.lineTo(1.2, 0); g.lineTo(0.8, -14); g.lineTo(0, -17); g.lineTo(-0.8, -14); g.closePath(); g.fill();
    g.fillStyle = '#3a2a4a'; g.fillRect(-1.2, 0, 2.4, 6);
    g.fillStyle = 'rgba(157,107,255,0.6)'; g.fillRect(-0.4, -14, 0.8, 12);
  }
  g.restore();
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; gg += (255 - gg) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; gg *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${gg | 0},${b | 0})`;
}