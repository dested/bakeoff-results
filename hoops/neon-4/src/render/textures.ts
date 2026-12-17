import * as THREE from 'three';
import type { PlayerProfile, TeamProfile } from '../core/types';
import {
  COURT_HALF_X,
  COURT_HALF_Z,
  PAINT_HALF_Z,
  PAINT_X_START,
  RIM_X,
  THREE_PT_CORNER_Z,
  THREE_PT_RADIUS,
} from '../core/constants';

function drawEmblem(
  ctx: CanvasRenderingContext2D,
  type: TeamProfile['emblemType'],
  cx: number,
  cy: number,
  r: number,
  primary: string,
  accent: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = primary;
  ctx.strokeStyle = accent;
  ctx.lineWidth = r * 0.08;

  if (type === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(r * 0.15, -r * 0.85);
    ctx.lineTo(-r * 0.45, r * 0.08);
    ctx.lineTo(r * 0.02, r * 0.08);
    ctx.lineTo(-r * 0.2, r * 0.88);
    ctx.lineTo(r * 0.5, -r * 0.12);
    ctx.lineTo(r * 0.04, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (type === 'flare') {
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const rad = i % 2 === 0 ? r * 0.88 : r * 0.46;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (type === 'fang') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, -r * 0.55);
    ctx.lineTo(0, -r * 0.82);
    ctx.lineTo(r * 0.65, -r * 0.55);
    ctx.lineTo(r * 0.42, r * 0.72);
    ctx.lineTo(0, r * 0.22);
    ctx.lineTo(-r * 0.42, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // phantom diamond-wings
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.86);
    ctx.lineTo(r * 0.75, -r * 0.1);
    ctx.lineTo(r * 0.35, r * 0.82);
    ctx.lineTo(0, r * 0.44);
    ctx.lineTo(-r * 0.35, r * 0.82);
    ctx.lineTo(-r * 0.75, -r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function createCourtTexture(home: TeamProfile, away: TeamProfile): THREE.CanvasTexture {
  const W = 2048;
  const H = 1152;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const toPxX = (wx: number) => ((wx + COURT_HALF_X) / (COURT_HALF_X * 2)) * W;
  const toPxZ = (wz: number) => ((wz + COURT_HALF_Z) / (COURT_HALF_Z * 2)) * H;
  const scaleX = W / (COURT_HALF_X * 2);
  const scaleZ = H / (COURT_HALF_Z * 2);

  // 1. Rich polished maple hardwood planks
  ctx.fillStyle = '#C98A4B';
  ctx.fillRect(0, 0, W, H);

  const plankH = 22;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let row = 0; row < Math.ceil(H / plankH); row++) {
    const y = row * plankH;
    let x = -rand() * 140;
    while (x < W) {
      const len = 140 + rand() * 190;
      const tone = rand();
      const r = Math.floor(194 + tone * 34);
      const g = Math.floor(134 + tone * 28);
      const b = Math.floor(72 + tone * 22);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, len - 1, plankH - 1);

      // Subtle wood grain streak
      ctx.fillStyle = `rgba(110, 62, 22, ${0.07 + rand() * 0.08})`;
      ctx.fillRect(x, y + Math.floor(rand() * (plankH - 4)), len - 2, 2);

      x += len;
    }
    ctx.fillStyle = 'rgba(85, 48, 18, 0.22)';
    ctx.fillRect(0, y + plankH - 1, W, 1);
  }

  // Subtle court vignette / arena spotlight sheen
  const sheen = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.12, W * 0.5, H * 0.5, W * 0.62);
  sheen.addColorStop(0, 'rgba(255, 245, 220, 0.18)');
  sheen.addColorStop(0.65, 'rgba(255, 230, 190, 0.03)');
  sheen.addColorStop(1, 'rgba(20, 12, 6, 0.26)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  // 2. Painted Keys (Left = Team 0 home paint, Right = Team 1 away paint!)
  const drawKey = (side: -1 | 1, team: TeamProfile) => {
    const x1 = toPxX(side === -1 ? -COURT_HALF_X : PAINT_X_START);
    const x2 = toPxX(side === -1 ? -PAINT_X_START : COURT_HALF_X);
    const z1 = toPxZ(-PAINT_HALF_Z);
    const z2 = toPxZ(PAINT_HALF_Z);

    ctx.save();
    ctx.fillStyle = team.secondaryColor;
    ctx.globalAlpha = 0.88;
    ctx.fillRect(x1, z1, x2 - x1, z2 - z1);

    // Accent lane stripes inside paint
    ctx.fillStyle = team.primaryColor;
    ctx.globalAlpha = 0.32;
    ctx.fillRect(x1, z1, x2 - x1, 20);
    ctx.fillRect(x1, z2 - 20, x2 - x1, 20);
    ctx.restore();

    // Free-throw circle
    const ftX = toPxX(side * PAINT_X_START);
    const ftR = PAINT_HALF_Z * scaleZ;
    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(ftX, H / 2, ftR, 0, Math.PI * 2);
    ctx.stroke();

    // Key box outline
    ctx.strokeRect(x1, z1, x2 - x1, z2 - z1);

    // Restricted area arc under rim
    const rimPx = toPxX(side * RIM_X);
    ctx.strokeStyle = team.accentColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(
      rimPx,
      H / 2,
      1.25 * scaleZ,
      side === -1 ? -Math.PI / 2 : Math.PI / 2,
      side === -1 ? Math.PI / 2 : (Math.PI * 3) / 2
    );
    ctx.stroke();

    // Bold rotated team name along baseline!
    ctx.save();
    ctx.translate(toPxX(side * (COURT_HALF_X - 0.55)), H / 2);
    ctx.rotate(side === -1 ? -Math.PI / 2 : Math.PI / 2);
    ctx.font = '900 52px "Russo One", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = team.primaryColor;
    ctx.strokeStyle = '#0A0D16';
    ctx.lineWidth = 6;
    const label = `${team.city} ${team.name}`;
    ctx.strokeText(label, 0, 0);
    ctx.fillText(label, 0, 0);
    ctx.restore();

    ctx.restore();
  };

  drawKey(-1, home);
  drawKey(1, away);

  // 3. Crisp white boundary lines & half-court line
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  ctx.beginPath();
  ctx.moveTo(W / 2, 8);
  ctx.lineTo(W / 2, H - 8);
  ctx.stroke();

  // 4. 3-Point Arcs (matching engine constants exactly!)
  const drawThreePointArc = (side: -1 | 1, color: string) => {
    const rimPx = toPxX(side * RIM_X);
    const rX = THREE_PT_RADIUS * scaleX;
    const rZ = THREE_PT_RADIUS * scaleZ;
    const cornerZPxTop = toPxZ(-THREE_PT_CORNER_Z);
    const cornerZPxBot = toPxZ(THREE_PT_CORNER_Z);
    const basePx = toPxX(side * COURT_HALF_X);

    // Angle where ellipse hits cornerZ
    const sinA = Math.min(0.99, THREE_PT_CORNER_Z / THREE_PT_RADIUS);
    const ang = Math.asin(sinA);
    const cornerJoinX = rimPx - side * Math.cos(ang) * rX;

    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(basePx, cornerZPxTop);
    ctx.lineTo(cornerJoinX, cornerZPxTop);
    if (side === -1) {
      ctx.ellipse(rimPx, H / 2, rX, rZ, 0, -ang, ang, false);
    } else {
      ctx.ellipse(rimPx, H / 2, rX, rZ, 0, Math.PI + ang, Math.PI - ang, true);
    }
    ctx.lineTo(basePx, cornerZPxBot);
    ctx.stroke();

    // Subtle colored outer glow accent
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  };

  drawThreePointArc(-1, home.primaryColor);
  drawThreePointArc(1, away.primaryColor);

  // 5. Center Court RIMSHOCK '96 Logo!
  ctx.save();
  ctx.translate(W / 2, H / 2);

  // Outer dark navy medallion
  ctx.beginPath();
  ctx.arc(0, 0, 178, 0, Math.PI * 2);
  ctx.fillStyle = '#0D1326';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#00E5FF';
  ctx.stroke();

  // Inner neon ring
  ctx.beginPath();
  ctx.arc(0, 0, 152, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#FF5722';
  ctx.stroke();

  // Stylized basketball seams inside emblem
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fillStyle = '#E65100';
  ctx.fill();
  ctx.strokeStyle = '#18100C';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-118, 0);
  ctx.lineTo(118, 0);
  ctx.moveTo(0, -118);
  ctx.lineTo(0, 118);
  ctx.stroke();

  // Lightning bolt slash across emblem
  drawEmblem(ctx, 'bolt', 0, 0, 112, '#FFD800', '#FFFFFF');

  // RIMSHOCK arched text
  ctx.font = '900 44px "Russo One", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#080C18';
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeText('RIMSHOCK', 0, -124);
  ctx.fillText('RIMSHOCK', 0, -124);

  ctx.font = '900 32px "Chakra Petch", sans-serif';
  ctx.fillStyle = '#FFD800';
  ctx.strokeText("RSL '96", 0, 126);
  ctx.fillText("RSL '96", 0, 126);

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createBasketballTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Vibrant arcade orange leather gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#F56A15');
  grad.addColorStop(0.5, '#E45208');
  grad.addColorStop(1, '#C73F04');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle leather pebbles
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 1600; i++) {
    const x = (i * 97) % W;
    const y = (i * 53) % H;
    ctx.fillRect(x, y, 2, 2);
  }

  // Classic black seams
  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, H / 2);
  ctx.lineTo(W, H / 2);
  ctx.moveTo(W * 0.25, 0);
  ctx.lineTo(W * 0.25, H);
  ctx.moveTo(W * 0.75, 0);
  ctx.lineTo(W * 0.75, H);
  ctx.stroke();

  // Curved side seams
  ctx.beginPath();
  ctx.ellipse(W * 0.5, H / 2, W * 0.2, H * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();

  // RSL stamp
  ctx.fillStyle = '#181412';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RIMSHOCK', W * 0.5, H * 0.42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createJerseyTexture(player: PlayerProfile, team: TeamProfile): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Base jersey primary color
  ctx.fillStyle = team.primaryColor;
  ctx.fillRect(0, 0, W, H);

  // Side panels in secondary color + accent piping!
  ctx.fillStyle = team.secondaryColor;
  ctx.fillRect(0, 0, 56, H);
  ctx.fillRect(W / 2 - 48, 0, 96, H);
  ctx.fillRect(W - 56, 0, 56, H);

  ctx.fillStyle = team.accentColor;
  ctx.fillRect(54, 0, 8, H);
  ctx.fillRect(W / 2 - 54, 0, 8, H);
  ctx.fillRect(W / 2 + 46, 0, 8, H);
  ctx.fillRect(W - 62, 0, 8, H);

  // Bold chest stripe
  ctx.fillStyle = team.secondaryColor;
  ctx.fillRect(0, 26, W, 30);
  ctx.fillStyle = team.accentColor;
  ctx.fillRect(0, 54, W, 7);

  // Front side (center at x = W * 0.25) & Back side (center at x = W * 0.75)
  const drawNum = (cx: number, label: string, num: string) => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '900 22px "Russo One", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, cx, 41);

    ctx.font = '900 112px "Russo One", Impact, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = team.secondaryColor;
    ctx.fillStyle = team.jerseyTextColor;
    ctx.strokeText(num, cx, 152);
    ctx.fillText(num, cx, 152);
  };

  drawNum(W * 0.25, team.name, String(player.number));
  drawNum(W * 0.75, player.lastName.toUpperCase(), String(player.number));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBackboardTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Subtle tempered glass sheen
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, 'rgba(220, 245, 255, 0.22)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(1, 'rgba(180, 220, 255, 0.20)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Outer white glass border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Shooter's box
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.strokeRect(W * 0.34, H * 0.45, W * 0.32, H * 0.41);

  // Subtle watermark
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RIMSHOCK', W / 2, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class DynamicShotClockTexture {
  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;
  public texture: THREE.CanvasTexture;
  private lastText = '';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 128;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.update(24, 120);
  }

  public update(shotClock: number, gameClock: number): void {
    const scText = shotClock < 5 ? shotClock.toFixed(1) : String(Math.ceil(shotClock)).padStart(2, '0');
    const mins = Math.floor(gameClock / 60);
    const secs = Math.floor(gameClock % 60);
    const gcText = `${mins}:${String(secs).padStart(2, '0')}`;
    const key = `${scText}|${gcText}`;
    if (key === this.lastText) return;
    this.lastText = key;

    const ctx = this.ctx;
    ctx.fillStyle = '#090A0F';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#333A4A';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 122);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Game clock top strip in amber
    ctx.font = 'bold 28px monospace';
    ctx.fillStyle = '#FFC107';
    ctx.fillText(gcText, 128, 30);

    // Big red shot clock
    ctx.font = '900 66px monospace';
    ctx.fillStyle = shotClock <= 5 ? '#FF1744' : '#FF5252';
    ctx.fillText(scText, 128, 86);

    this.texture.needsUpdate = true;
  }
}

export class DynamicRibbonTexture {
  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;
  public texture: THREE.CanvasTexture;
  private lastKey = '';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 96;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.wrapS = THREE.RepeatWrapping;
    this.texture.colorSpace = THREE.SRGBColorSpace;
  }

  public update(
    home: TeamProfile,
    away: TeamProfile,
    score: [number, number],
    bannerText: string,
    accent: string,
    scrollOffset: number
  ): void {
    const key = `${home.key}-${away.key}-${score[0]}-${score[1]}-${bannerText}-${accent}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      const ctx = this.ctx;
      ctx.fillStyle = '#090D1C';
      ctx.fillRect(0, 0, 1024, 96);

      // Top & bottom neon rails
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, 1024, 7);
      ctx.fillRect(0, 89, 1024, 7);

      ctx.font = '900 34px "Russo One", Impact, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';

      const cleanBanner = bannerText.replace(/!+/g, '!').slice(0, 22);
      const msg = cleanBanner
        ? `★  ${cleanBanner}  ★  ${home.shortName} ${score[0]} - ${score[1]} ${away.shortName}  ★`
        : `★  RIMSHOCK '96  ★  ${home.shortName} ${score[0]} - ${score[1]} ${away.shortName}  ★  NO FOULS  ★`;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(msg, 512, 49, 980);
      this.texture.needsUpdate = true;
    }
    this.texture.offset.x = (scrollOffset * 0.12) % 1;
  }
}

export function createFlashSpriteTexture(): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const cx = S / 2;
  const cy = S / 2;

  const rad = ctx.createRadialGradient(cx, cy, 2, cx, cy, S * 0.48);
  rad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  rad.addColorStop(0.22, 'rgba(210, 240, 255, 0.78)');
  rad.addColorStop(0.55, 'rgba(120, 200, 255, 0.18)');
  rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, S, S);

  // Crisp 4-point lens flare star rays!
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - S * 0.44, cy);
  ctx.lineTo(cx + S * 0.44, cy);
  ctx.moveTo(cx, cy - S * 0.44);
  ctx.lineTo(cx, cy + S * 0.44);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNetTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);

  // Thick crisp white diamond braided nylon cords!
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 7;
  const cols = 12;
  const step = W / cols;
  for (let i = -cols; i <= cols * 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo((i + 3) * step, H);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo((i - 3) * step, H);
    ctx.stroke();
  }
  // Top rim attachment loops
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const portraitCache = new Map<string, string>();

/** Renders an iconic 90s arcade player portrait to a data URL for HUD & Team Select */
export function getPlayerPortraitDataURL(player: PlayerProfile, team: TeamProfile): string {
  const key = `${team.key}:${player.id}`;
  const existing = portraitCache.get(key);
  if (existing) return existing;

  const S = 140;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const app = player.appearance;

  // Dynamic diagonal retro backdrop
  const bg = ctx.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, team.secondaryColor);
  bg.addColorStop(1, '#090B14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Diagonal neon accent slash
  ctx.fillStyle = team.primaryColor;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.moveTo(S * 0.55, 0);
  ctx.lineTo(S, 0);
  ctx.lineTo(S * 0.45, S);
  ctx.lineTo(0, S);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Shoulders & Jersey
  const wScale = 0.85 + (app.bulk - 0.8) * 0.42;
  ctx.fillStyle = team.primaryColor;
  ctx.beginPath();
  ctx.ellipse(S / 2, S + 4, 48 * wScale, 42, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Collar trim
  ctx.strokeStyle = team.accentColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(S / 2, S - 28, 17, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Neck
  ctx.fillStyle = app.skinColor;
  ctx.fillRect(S / 2 - 11, 86, 22, 22);

  // Back hair (ponytail / afro / locs)
  ctx.fillStyle = app.hairColor;
  if (app.hairStyle === 'tall_afro') {
    ctx.beginPath();
    ctx.arc(S / 2, 46, 39, 0, Math.PI * 2);
    ctx.fill();
  } else if (app.hairStyle === 'ponytail') {
    ctx.beginPath();
    ctx.ellipse(S / 2 + 28, 42, 16, 24, 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (app.hairStyle === 'locs') {
    for (let i = -3; i <= 3; i++) {
      ctx.fillRect(S / 2 + i * 9 - 3, 30, 7, 56);
    }
  }

  // Head
  ctx.fillStyle = app.skinColor;
  ctx.beginPath();
  ctx.ellipse(S / 2, 62, 26, 31, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front Hair styles
  ctx.fillStyle = app.hairColor;
  if (app.hairStyle === 'flattop') {
    ctx.fillRect(S / 2 - 26, 16, 52, 26);
  } else if (app.hairStyle === 'mohawk' || app.hairStyle === 'spiked_mohawk') {
    ctx.beginPath();
    ctx.moveTo(S / 2 - 10, 38);
    ctx.lineTo(S / 2 - 12, 10);
    ctx.lineTo(S / 2, 18);
    ctx.lineTo(S / 2 + 12, 10);
    ctx.lineTo(S / 2 + 10, 38);
    ctx.closePath();
    ctx.fill();
  } else if (app.hairStyle === 'spiky') {
    ctx.beginPath();
    ctx.moveTo(S / 2 - 28, 44);
    ctx.lineTo(S / 2 - 18, 16);
    ctx.lineTo(S / 2 - 6, 30);
    ctx.lineTo(S / 2 + 4, 12);
    ctx.lineTo(S / 2 + 15, 28);
    ctx.lineTo(S / 2 + 27, 18);
    ctx.lineTo(S / 2 + 26, 44);
    ctx.closePath();
    ctx.fill();
  } else if (app.hairStyle === 'bleached_crop' || app.hairStyle === 'goggles_fade' || app.hairStyle === 'beard_buzz') {
    ctx.beginPath();
    ctx.arc(S / 2, 48, 26, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (app.hairStyle === 'ponytail') {
    ctx.beginPath();
    ctx.arc(S / 2, 48, 27, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // Headband
  if (app.hasHeadband) {
    ctx.fillStyle = app.headbandColor || team.accentColor;
    ctx.fillRect(S / 2 - 27, 39, 54, 9);
  }

  // Eyes / Fierce arcade brows
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(S / 2 - 15, 56, 10, 6);
  ctx.fillRect(S / 2 + 5, 56, 10, 6);
  ctx.fillStyle = '#111116';
  ctx.fillRect(S / 2 - 11, 57, 4, 5);
  ctx.fillRect(S / 2 + 8, 57, 4, 5);

  ctx.strokeStyle = '#111116';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(S / 2 - 17, 52);
  ctx.lineTo(S / 2 - 4, 55);
  ctx.moveTo(S / 2 + 17, 52);
  ctx.lineTo(S / 2 + 4, 55);
  ctx.stroke();

  // Goggles
  if (app.hasGoggles) {
    ctx.strokeStyle = team.accentColor;
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
    ctx.fillRect(S / 2 - 19, 53, 16, 11);
    ctx.strokeRect(S / 2 - 19, 53, 16, 11);
    ctx.fillRect(S / 2 + 3, 53, 16, 11);
    ctx.strokeRect(S / 2 + 3, 53, 16, 11);
  }

  // Facial hair
  ctx.fillStyle = app.hairColor;
  if (app.hairStyle === 'beard_buzz') {
    ctx.beginPath();
    ctx.arc(S / 2, 74, 24, 0, Math.PI);
    ctx.fill();
  } else if (app.hairStyle === 'shaved_goatee') {
    ctx.fillRect(S / 2 - 9, 76, 18, 14);
  } else if (app.hairStyle === 'mustache_band') {
    ctx.fillRect(S / 2 - 14, 73, 28, 6);
  }

  // Confident smirk
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(S / 2, 76, 8, 0.1 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Jersey Number badge in corner
  ctx.fillStyle = team.accentColor;
  ctx.font = '900 22px "Russo One", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`#${player.number}`, S - 8, 24);

  const url = canvas.toDataURL('image/png');
  portraitCache.set(key, url);
  return url;
}
