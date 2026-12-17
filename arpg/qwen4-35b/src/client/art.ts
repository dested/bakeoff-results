import type { AreaId, AreaDef, Rarity } from '../shared/config';
import { AREAS, MONSTER_MAP, RARITY } from '../shared/config';

export interface Cell { x: number; y: number; w: number; h: number; }

/** All prop sprites for an area packed into one canvas.
 *  Returns cells keyed by name; each cell's anchor is bottom-centre (the point that touches the ground).
 *  `size` is the largest single cell dimension (max of any cell w/h), handy for uniform scaling. */
export function buildProps(area: AreaId): { canvas: HTMLCanvasElement; cells: Record<string, Cell>; size: number } {
  const items = PROP_KEYS.map(k => ({ ...k }));
  items.sort((a, b) => b.h - a.h || b.w - a.w);
  const gap = 6, pad = 4;
  let px = pad, py = pad, rowH = 0, maxW = 0;
  const placed: { k: PropKey; x: number; y: number }[] = [];
  for (const it of items) {
    if (px + it.w + pad > 4096 && px > pad) { px = pad; py += rowH + gap; rowH = 0; }
    placed.push({ k: it, x: px, y: py });
    px += it.w + gap;
    rowH = Math.max(rowH, it.h);
    maxW = Math.max(maxW, px);
  }
  const W = maxW + pad, H = py + rowH + pad;
  const [canvas, ctx] = mkCanvas(W, H);
  const cells: Record<string, Cell> = {};
  let size = 0;
  for (const pl of placed) {
    const { k } = pl;
    const rnd = mulberry32(hashStr('prop:' + k.key + ':' + area));
    ctx.save();
    ctx.translate(pl.x, pl.y);
    drawProp(ctx, k.fam, k.v, k.w, k.h, area, rnd);
    ctx.restore();
    cells[k.key] = { x: pl.x, y: pl.y, w: k.w, h: k.h };
    size = Math.max(size, k.w, k.h);
  }
  return { canvas, cells, size };
}

/** Monster sprite sheet: one canvas per monster id, frames in a grid. */
export interface MonsterArt { canvas: HTMLCanvasElement; cellW: number; cellH: number; cols: number; rows: number; frames: number; }

/** Townsfolk / vendor sprites, same layout as MonsterArt. */
export type NpcKind = 'villager' | 'guard' | 'smith' | 'apothecary' | 'broker';

/** Small icon for an item (used on the ground as a drop, and in the inventory UI). 64x64. */
export function buildItemIcon(slot: string, rarity: string, weapon?: string): HTMLCanvasElement {
  const [c, ctx] = mkCanvas(64, 64);
  const rar = RARITY[(rarity as Rarity)] ?? RARITY.common;
  const steel = '#aeb4bc', steelD = '#5c626b', steelL = '#e8ecf0';
  const wood = '#8a5a34', woodD = '#5c3a20';
  const gold = '#c9a24a', goldD = '#8a6a24', goldL = '#f0d488';
  const gem = rar.color;
  ctx.lineJoin = 'round';
  if (slot === 'weapon') {
    const kind = weapon === 'staff' ? 'staff' : weapon === 'dagger' ? 'dagger' : 'sword';
    ctx.save();
    ctx.translate(32, 32);
    if (kind === 'sword') {
      ctx.rotate(-0.62);
      poly(ctx, [[-3, 8], [3, 8], [2.4, -16], [0, -24], [-2.4, -16]], steel, outOf(steelD), 1.6);
      ctx.strokeStyle = steelL; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0.6, 6); ctx.lineTo(0.4, -18); ctx.stroke();
      poly(ctx, [[-10, 8], [10, 8], [9, 11], [-9, 11]], gold, outOf(goldD), 1.4);
      ctx.fillStyle = wood; ctx.fillRect(-2, 11, 4, 9);
      ctx.strokeStyle = woodD; ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-2, 13 + i * 2.6); ctx.lineTo(2, 12 + i * 2.6); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 22, 3, 0, 7); ctx.fillStyle = gold; ctx.fill(); ctx.strokeStyle = outOf(goldD); ctx.lineWidth = 1.2; ctx.stroke();
    } else if (kind === 'dagger') {
      ctx.rotate(-0.62);
      poly(ctx, [[-2.6, 4], [2.6, 4], [2, -10], [0, -17], [-2, -10]], steel, outOf(steelD), 1.6);
      ctx.strokeStyle = steelL; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0.5, 3); ctx.lineTo(0.3, -12); ctx.stroke();
      poly(ctx, [[-7, 4], [7, 4], [6, 7], [-6, 7]], gold, outOf(goldD), 1.4);
      ctx.fillStyle = wood; ctx.fillRect(-1.8, 7, 3.6, 8);
      ctx.beginPath(); ctx.arc(0, 17, 2.6, 0, 7); ctx.fillStyle = gold; ctx.fill(); ctx.strokeStyle = outOf(goldD); ctx.lineWidth = 1.2; ctx.stroke();
    } else {
      ctx.rotate(-0.5);
      ctx.strokeStyle = outOf(woodD); ctx.lineWidth = 5.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 24); ctx.quadraticCurveTo(2, 0, 0, -18); ctx.stroke();
      ctx.strokeStyle = wood; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(0, 24); ctx.quadraticCurveTo(2, 0, 0, -18); ctx.stroke();
      ctx.strokeStyle = shade(wood, 0.35); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(1, 20); ctx.quadraticCurveTo(3, 0, 1, -16); ctx.stroke();
      glowDot(ctx, 0, -22, 11, '#ffcf7a', 0.55);
      const g = ctx.createRadialGradient(-2, -25, 1, 0, -22, 7);
      g.addColorStop(0, '#fff3d0'); g.addColorStop(0.5, '#ffb35c'); g.addColorStop(1, '#a34b12');
      ctx.beginPath(); ctx.arc(0, -22, 6.4, 0, 7); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = outOf('#5c2a08'); ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-4, -18); ctx.lineTo(4, -18); ctx.moveTo(0, -16); ctx.lineTo(0, -28); ctx.stroke();
    }
    ctx.restore();
  } else if (slot === 'offhand') {
    const kind = weapon === 'codex' ? 'codex' : weapon === 'lantern' ? 'lantern' : weapon === 'buckler' ? 'buckler' : 'shield';
    if (kind === 'shield') {
      ctx.beginPath();
      ctx.moveTo(13, 12); ctx.lineTo(51, 12);
      ctx.quadraticCurveTo(52, 34, 32, 55);
      ctx.quadraticCurveTo(12, 34, 13, 12);
      ctx.closePath();
      const g = ctx.createLinearGradient(13, 12, 51, 55);
      g.addColorStop(0, steelL); g.addColorStop(0.45, steel); g.addColorStop(1, steelD);
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = outOf(steelD); ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(17, 16); ctx.lineTo(47, 16);
      ctx.quadraticCurveTo(48, 34, 32, 50);
      ctx.quadraticCurveTo(16, 34, 17, 16);
      ctx.closePath();
      ctx.strokeStyle = shade(steelD, -0.2); ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(32, 13); ctx.lineTo(32, 53); ctx.strokeStyle = rgba(hexToRgb(steelD), 0.6); ctx.lineWidth = 1.4; ctx.stroke();
      const bg = ctx.createRadialGradient(30, 28, 1, 32, 31, 7);
      bg.addColorStop(0, steelL); bg.addColorStop(1, steelD);
      ctx.beginPath(); ctx.arc(32, 31, 6, 0, 7); ctx.fillStyle = bg; ctx.fill();
      ctx.strokeStyle = outOf(steelD); ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = rgba(hexToRgb(steelL), 0.9);
      for (const [rx, ry] of [[17, 16], [47, 16], [20, 40], [44, 40]] as const) { ctx.beginPath(); ctx.arc(rx, ry, 1.5, 0, 7); ctx.fill(); }
    } else if (kind === 'buckler') {
      const g = ctx.createRadialGradient(27, 26, 3, 32, 32, 19);
      g.addColorStop(0, steelL); g.addColorStop(0.6, steel); g.addColorStop(1, steelD);
      ctx.beginPath(); ctx.arc(32, 32, 18, 0, 7); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = outOf(steelD); ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(32, 32, 13, 0, 7); ctx.strokeStyle = rgba(hexToRgb(steelD), 0.7); ctx.lineWidth = 1.2; ctx.stroke();
      const bg = ctx.createRadialGradient(30, 30, 1, 32, 32, 6);
      bg.addColorStop(0, steelL); bg.addColorStop(1, steelD);
      ctx.beginPath(); ctx.arc(32, 32, 5, 0, 7); ctx.fillStyle = bg; ctx.fill();
      ctx.strokeStyle = outOf(steelD); ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = rgba(hexToRgb(steelL), 0.9);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ctx.beginPath(); ctx.arc(32 + Math.cos(a) * 15.5, 32 + Math.sin(a) * 15.5, 1.3, 0, 7); ctx.fill(); }
    } else if (kind === 'codex') {
      poly(ctx, [[16, 12], [48, 12], [48, 52], [16, 52]], '#6a3a3a', outOf('#3a1c1c'), 2);
      poly(ctx, [[19, 15], [48, 15], [48, 49], [19, 49]], '#7a4444', null, 0);
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(45, 15, 4, 34);
      ctx.strokeStyle = rgba(hexToRgb('#8a7a5a'), 0.8); ctx.lineWidth = 0.8;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(45.5, 18 + i * 6.5); ctx.lineTo(48.5, 18 + i * 6.5); ctx.stroke(); }
      ctx.strokeStyle = gold; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(31, 31, 8, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(31, 20); ctx.lineTo(31, 42); ctx.moveTo(20, 31); ctx.lineTo(42, 31); ctx.stroke();
      glowDot(ctx, 31, 31, 7, gem, 0.5);
      ctx.fillStyle = gold; ctx.fillRect(48, 28, 5, 7);
      ctx.strokeStyle = outOf(goldD); ctx.lineWidth = 1.2; ctx.strokeRect(48, 28, 5, 7);
    } else {
      ctx.strokeStyle = outOf('#3a3a42'); ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(32, 12, 6, Math.PI, 0); ctx.stroke();
      poly(ctx, [[22, 16], [42, 16], [40, 22], [24, 22]], '#4a4a54', outOf('#26262c'), 1.6);
      const g = ctx.createLinearGradient(24, 22, 40, 48);
      g.addColorStop(0, '#ffd9a0'); g.addColorStop(0.5, '#ff9a3c'); g.addColorStop(1, '#c33d10');
      poly(ctx, [[25, 22], [39, 22], [38, 46], [26, 46]], g, outOf('#3a3a42'), 2);
      glowDot(ctx, 32, 36, 12, '#ff9a3c', 0.5);
      ctx.strokeStyle = '#4a4a54'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(32, 22); ctx.lineTo(32, 46); ctx.stroke();
      poly(ctx, [[23, 46], [41, 46], [40, 51], [24, 51]], '#4a4a54', outOf('#26262c'), 1.6);
      ctx.fillStyle = '#fff0c0';
      ctx.beginPath(); ctx.moveTo(32, 30); ctx.quadraticCurveTo(35, 35, 32, 40); ctx.quadraticCurveTo(29, 35, 32, 30); ctx.fill();
    }
  } else if (slot === 'helm') {
    ctx.beginPath();
    ctx.moveTo(13, 36); ctx.quadraticCurveTo(12, 10, 32, 9); ctx.quadraticCurveTo(52, 10, 51, 36);
    ctx.lineTo(49, 46); ctx.quadraticCurveTo(32, 52, 15, 46);
    ctx.closePath();
    const g = ctx.createLinearGradient(14, 10, 50, 50);
    g.addColorStop(0, steelL); g.addColorStop(0.5, steel); g.addColorStop(1, steelD);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = outOf(steelD); ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#14161c';
    ctx.fillRect(17, 28, 30, 6);
    poly(ctx, [[29, 12], [35, 12], [34.6, 44], [29.4, 44]], steel, outOf(steelD), 1.6);
    ctx.fillStyle = rgba(hexToRgb('#ffcf7a'), 0.9);
    ctx.beginPath(); ctx.arc(24, 31, 1.6, 0, 7); ctx.arc(40, 31, 1.6, 0, 7); ctx.fill();
    ctx.strokeStyle = rgba(hexToRgb(steelL), 0.7); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(18, 20); ctx.quadraticCurveTo(32, 12, 46, 20); ctx.stroke();
    ctx.fillStyle = rgba(hexToRgb(steelD), 0.9);
    for (const [rx, ry] of [[17, 42], [47, 42], [32, 12]] as const) { ctx.beginPath(); ctx.arc(rx, ry, 1.4, 0, 7); ctx.fill(); }
  } else if (slot === 'chest') {
    ctx.beginPath();
    ctx.moveTo(14, 16); ctx.quadraticCurveTo(20, 10, 27, 12); ctx.lineTo(37, 12);
    ctx.quadraticCurveTo(44, 10, 50, 16);
    ctx.lineTo(47, 34); ctx.quadraticCurveTo(46, 48, 38, 52);
    ctx.lineTo(26, 52); ctx.quadraticCurveTo(18, 48, 17, 34);
    ctx.closePath();
    const g = ctx.createLinearGradient(16, 12, 48, 52);
    g.addColorStop(0, steelL); g.addColorStop(0.5, steel); g.addColorStop(1, steelD);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = outOf(steelD); ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(32, 13); ctx.lineTo(32, 51); ctx.strokeStyle = rgba(hexToRgb(steelD), 0.7); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20, 22); ctx.quadraticCurveTo(32, 28, 44, 22); ctx.strokeStyle = rgba(hexToRgb(steelD), 0.6); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#2a2d34';
    ctx.fillRect(24, 44, 16, 5);
    ctx.fillStyle = gold; ctx.fillRect(29, 44.5, 6, 4);
    ctx.fillStyle = rgba(hexToRgb(steelL), 0.8);
    for (const [rx, ry] of [[18, 18], [46, 18]] as const) { ctx.beginPath(); ctx.arc(rx, ry, 1.5, 0, 7); ctx.fill(); }
  } else if (slot === 'boots') {
    const boot = (ox: number, oy: number, flip: number) => {
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + 11, oy);
      ctx.lineTo(ox + 11 + flip * 6, oy + 22);
      ctx.quadraticCurveTo(ox + 12 + flip * 8, oy + 30, ox + 4 + flip * 8, oy + 30);
      ctx.lineTo(ox - flip * 2, oy + 30);
      ctx.closePath();
      const g = ctx.createLinearGradient(ox, oy, ox + 12, oy + 30);
      g.addColorStop(0, '#7a5a3a'); g.addColorStop(1, '#4a3420');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = outOf('#2e2012'); ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(ox + 1, oy + 8); ctx.lineTo(ox + 10, oy + 6); ctx.moveTo(ox + 2, oy + 15); ctx.lineTo(ox + 11, oy + 13); ctx.stroke();
      ctx.strokeStyle = '#2e2012'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(ox - flip * 2, oy + 30); ctx.lineTo(ox + 4 + flip * 8, oy + 30); ctx.stroke();
    };
    boot(16, 14, 1);
    boot(34, 18, -1);
  } else if (slot === 'ring') {
    const g = ctx.createLinearGradient(18, 20, 46, 48);
    g.addColorStop(0, goldL); g.addColorStop(0.5, gold); g.addColorStop(1, goldD);
    ctx.beginPath(); ctx.arc(32, 36, 13, 0, 7);
    ctx.strokeStyle = g; ctx.lineWidth = 5.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(32, 36, 13, 0, 7);
    ctx.strokeStyle = outOf(goldD); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(32, 36, 15.6, 0, 7); ctx.strokeStyle = rgba(hexToRgb(goldD), 0.8); ctx.lineWidth = 1; ctx.stroke();
    poly(ctx, [[26, 20], [32, 12], [38, 20], [32, 26]], gem, outOf(shade(gem, -0.5)), 1.6);
    ctx.strokeStyle = rgba(hexToRgb('#ffffff'), 0.7); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(28, 19); ctx.lineTo(32, 14); ctx.stroke();
    glowDot(ctx, 32, 19, 9, gem, 0.4);
  } else if (slot === 'amulet') {
    ctx.strokeStyle = gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(14, 12); ctx.quadraticCurveTo(32, 30, 50, 12); ctx.stroke();
    ctx.fillStyle = goldL;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = 14 + (50 - 14) * t;
      const y = 12 + 16 * Math.sin(Math.PI * t);
      ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 7); ctx.fill();
    }
    poly(ctx, [[28, 28], [36, 28], [34, 33], [30, 33]], gold, outOf(goldD), 1.2);
    ctx.beginPath();
    ctx.moveTo(32, 32);
    ctx.quadraticCurveTo(42, 40, 32, 52);
    ctx.quadraticCurveTo(22, 40, 32, 32);
    ctx.closePath();
    const g = ctx.createRadialGradient(29, 40, 2, 32, 43, 11);
    g.addColorStop(0, shade(gem, 0.5)); g.addColorStop(0.6, gem); g.addColorStop(1, shade(gem, -0.45));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = outOf(shade(gem, -0.55)); ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = rgba(hexToRgb('#ffffff'), 0.65); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(28, 39); ctx.quadraticCurveTo(30, 44, 31, 48); ctx.stroke();
    glowDot(ctx, 32, 42, 12, gem, 0.4);
  }
  ctx.save();
  ctx.shadowColor = rar.color;
  ctx.shadowBlur = rarity === 'epic' || rarity === 'legendary' ? 10 : 5;
  ctx.strokeStyle = rar.color;
  ctx.lineWidth = rarity === 'common' ? 2 : 2.6;
  ctx.globalAlpha = rarity === 'common' ? 0.75 : 1;
  rrect(ctx, 3, 3, 58, 58, 9);
  ctx.stroke();
  ctx.restore();
  if (rarity === 'epic' || rarity === 'legendary') {
    const spark = (x: number, y: number, r: number) => {
      ctx.strokeStyle = rgba(hexToRgb('#ffffff'), 0.9);
      ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
      ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
      ctx.moveTo(x - r * 0.5, y - r * 0.5); ctx.lineTo(x + r * 0.5, y + r * 0.5);
      ctx.moveTo(x + r * 0.5, y - r * 0.5); ctx.lineTo(x - r * 0.5, y + r * 0.5);
      ctx.stroke();
      glowDot(ctx, x, y, r * 1.6, rar.color, 0.5);
    };
    spark(11, 11, 4);
    spark(53, 51, 3);
    if (rarity === 'legendary') spark(51, 12, 2.4);
  }
  return c;
}

/** A soft round particle sprite (white, alpha falloff) used for embers/sparks/magic. 64x64. */
export function buildParticle(): HTMLCanvasElement {
  const [c, ctx] = mkCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.38)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

/** Top-down ground texture for an area. 1024x1024 canvas covering the whole area
 *  (AREAS[area].w x AREAS[area].h world units, world (0,0) at canvas centre).
 *  The renderer maps world -> texture with uv = (x/w + 0.5, y/h + 0.5). */
export function buildGround(area: AreaId): HTMLCanvasElement {
  const def = AREAS[area];
  const S = 1024;
  const [cv, ctx] = mkCanvas(S, S);
  const rnd = mulberry32(hashStr('ground:' + area));
  const n1 = makeValueNoise(hashStr(area + ':n1'), 9);
  const n2 = makeValueNoise(hashStr(area + ':n2'), 21);
  const n3 = makeValueNoise(hashStr(area + ':n3'), 47);
  const dark = hexToRgb(shade(def.ground, -0.5));
  const light = hexToRgb(mixHex(def.ground, def.ground2, 1));
  const mid = hexToRgb(def.ground);
  const [patch, pctx] = mkCanvas(256, 256);
  const img = pctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = x / 256, v = y / 256;
      const t0 = sampleVA(n1, 9, u, v) * 0.55 + sampleVA(n2, 21, u, v) * 0.3 + sampleVA(n3, 47, u, v) * 0.15;
      const t = clamp01((t0 - 0.18) / 0.64);
      const i = (y * 256 + x) * 4;
      img.data[i] = t < 0.5 ? lerpN(dark.r, mid.r, t * 2) : lerpN(mid.r, light.r, (t - 0.5) * 2);
      img.data[i + 1] = t < 0.5 ? lerpN(dark.g, mid.g, t * 2) : lerpN(mid.g, light.g, (t - 0.5) * 2);
      img.data[i + 2] = t < 0.5 ? lerpN(dark.b, mid.b, t * 2) : lerpN(mid.b, light.b, (t - 0.5) * 2);
      img.data[i + 3] = 255;
    }
  }
  pctx.putImageData(img, 0, 0);
  ctx.drawImage(patch, 0, 0, S, S);
  for (let i = 0; i < 56; i++) {
    const x = rnd() * S, y = rnd() * S, r = 60 + rnd() * 130;
    const lighten = rnd() < 0.5;
    const col = lighten ? shade(def.ground2, 0.12) : shade(def.ground, -0.32);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(hexToRgb(col), 0.13));
    g.addColorStop(1, rgba(hexToRgb(col), 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  if (area === 'town') groundTown(ctx, rnd, def);
  else if (area === 'fields') groundFields(ctx, rnd, def);
  else if (area === 'hollow') groundHollow(ctx, rnd, def);
  else if (area === 'wastes') groundWastes(ctx, rnd, def);
  else groundThrone(ctx, rnd, def);
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * S, y = rnd() * S;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,240,220,0.05)';
    ctx.beginPath(); ctx.arc(x, y, 0.5 + rnd() * 0.9, 0, 7); ctx.fill();
  }
  const fog = hexToRgb(def.fog);
  const vg = ctx.createRadialGradient(512, 512, 250, 512, 512, 780);
  vg.addColorStop(0, rgba(fog, 0));
  vg.addColorStop(0.72, rgba(fog, 0.24));
  vg.addColorStop(1, rgba(fog, 0.66));
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, S, S);
  if (area === 'town' || area === 'throne') {
    const lg = ctx.createRadialGradient(512, 470, 0, 512, 470, 430);
    lg.addColorStop(0, rgba(hexToRgb(def.light), 0.07));
    lg.addColorStop(1, rgba(hexToRgb(def.light), 0));
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, S, S);
  }
  return cv;
}

/** Monster sprite sheet: one canvas per monster id, frames in a grid. */
export function buildMonster(id: string): MonsterArt {
  const m = MONSTER_MAP[id];
  if (!m) throw new Error('buildMonster: unknown monster id "' + id + '"');
  const cell = MONSTER_CELL[id] ?? 96;
  const pal = palFor(m);
  const draw = MONSTER_DRAW[id];
  if (!draw) throw new Error('buildMonster: no art for "' + id + '"');
  return renderSheet(cell, cell, (ctx, p, f) => {
    const rnd = mulberry32(hashStr(id + ':' + f));
    draw(ctx, pal, p, cell, cell, rnd, f, id);
  });
}

/** Townsfolk / vendor sprites, same layout as MonsterArt. */
export function buildNpc(kind: NpcKind): MonsterArt {
  return renderSheet(96, 96, (ctx, p, f) => {
    const rnd = mulberry32(hashStr('npc:' + kind + ':' + f));
    drawNpc(ctx, kind, p, 96, 96, rnd, f);
  });
}

/** Frame layout shared by monster/npc sheets. */
export const ANIM: Record<string, number[]> = { idle: [0, 1], walk: [2, 3, 4, 5], attack: [6, 7, 8], hurt: [9], dead: [10, 11] };

interface RGB { r: number; g: number; b: number }
interface Pal { base: string; dark: string; light: string; deep: string; accent: string; eye: string; outline: string }
interface Pose {
  bob: number; lean: number; crouch: number; legPhase: number;
  armF: number; armB: number; headDip: number; wSwing: number;
  flash: number; collapse: number; lunge: number; t: number;
  pitch: number; special: number;
}
interface DrawFn { (ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number, id: string): void }

const TAU = Math.PI * 2;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function hexToRgb(h: string): RGB {
  const s = h.replace('#', '');
  const n = parseInt(s.length === 3 ? s.split('').map(c => c + c).join('') : s, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function rgb(r: number, g: number, b: number): string {
  return 'rgb(' + Math.round(clampN(r, 0, 255)) + ',' + Math.round(clampN(g, 0, 255)) + ',' + Math.round(clampN(b, 0, 255)) + ')';
}
function rgba(c: RGB, a: number): string {
  return 'rgba(' + Math.round(c.r) + ',' + Math.round(c.g) + ',' + Math.round(c.b) + ',' + a + ')';
}
function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a), cb = hexToRgb(b);
  return rgb(lerpN(ca.r, cb.r, t), lerpN(ca.g, cb.g, t), lerpN(ca.b, cb.b, t));
}
function shade(c: string, t: number): string {
  return t >= 0 ? mixHex(c, '#ffe9c4', t) : mixHex(c, '#0e1420', -t);
}
function outOf(c: string): string { return mixHex(c, '#07090e', 0.74); }
function clamp01(v: number): number { return v < 0 ? 0 : v > 1 ? 1 : v; }
function clampN(v: number, a: number, b: number): number { return v < a ? a : v > b ? b : v; }
function lerpN(a: number, b: number, t: number): number { return a + (b - a) * t; }

function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return [c, ctx];
}

function poly(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>, fill: string | CanvasGradient | null, stroke: string | null, lw: number): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}
function capsulePath(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w1: number, w2: number): void {
  const dx = x2 - x1, dy = y2 - y1;
  const d = Math.hypot(dx, dy) || 0.001;
  const px = -dy / d, py = dx / d;
  ctx.beginPath();
  ctx.moveTo(x1 + px * w1 / 2, y1 + py * w1 / 2);
  ctx.lineTo(x2 + px * w2 / 2, y2 + py * w2 / 2);
  ctx.arc(x2, y2, w2 / 2, Math.atan2(py, px), Math.atan2(-py, -px));
  ctx.lineTo(x1 - px * w1 / 2, y1 - py * w1 / 2);
  ctx.arc(x1, y1, w1 / 2, Math.atan2(-py, -px), Math.atan2(py, px));
  ctx.closePath();
}
function limb(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w1: number, w2: number, fill: string, outline: string | null, lw = 1.6): void {
  capsulePath(ctx, x1, y1, x2, y2, w1, w2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = lw; ctx.stroke(); }
}
function limb2(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, w: number, fill: string, outline: string | null): void {
  limb(ctx, x1, y1, x2, y2, w, w * 0.86, fill, outline);
  limb(ctx, x2, y2, x3, y3, w * 0.86, w * 0.7, fill, outline);
}
function blob(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, fill: string | CanvasGradient, stroke: string | null, lw = 1.6, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function shadowEllipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha = 0.38): void {
  const rr = Math.max(rx, ry);
  const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
  g.addColorStop(0, 'rgba(10,13,22,' + alpha + ')');
  g.addColorStop(0.7, 'rgba(10,13,22,' + alpha * 0.55 + ')');
  g.addColorStop(1, 'rgba(10,13,22,0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rr);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
  ctx.restore();
}
function glowDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a = 1): void {
  const c = hexToRgb(color);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(c, a));
  g.addColorStop(0.45, rgba(c, a * 0.45));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function flashOverlay(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(255,84,52,0.22)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function poseFor(frame: number): Pose {
  const p: Pose = { bob: 0, lean: 0, crouch: 0, legPhase: 0, armF: 0.12, armB: -0.12, headDip: 0, wSwing: 0, flash: 0, collapse: 0, lunge: 0, t: frame / 11, pitch: 0, special: 0 };
  switch (frame) {
    case 0: break;
    case 1: p.bob = -1.3; p.armF = -0.05; p.armB = 0.07; p.headDip = 0.6; break;
    case 2: p.legPhase = 0; p.bob = -1; break;
    case 3: p.legPhase = Math.PI / 2; p.bob = 0.6; break;
    case 4: p.legPhase = Math.PI; p.bob = -1; break;
    case 5: p.legPhase = Math.PI * 1.5; p.bob = 0.6; break;
    case 6: p.lean = -0.4; p.crouch = 0.28; p.armF = -2.35; p.armB = -0.5; p.wSwing = -0.5; p.special = 1; break;
    case 7: p.lean = 0.42; p.lunge = 1; p.armF = 1.15; p.armB = 0.55; p.wSwing = 0.85; p.crouch = 0.12; break;
    case 8: p.lean = 0.14; p.armF = 0.55; p.armB = 0.2; p.wSwing = 0.25; p.crouch = 0.06; break;
    case 9: p.lean = -0.55; p.headDip = 2.2; p.flash = 1; p.crouch = 0.16; p.armF = -0.4; p.armB = -0.5; break;
    case 10: p.collapse = 0.55; p.crouch = 0.5; p.headDip = 3; break;
    case 11: p.collapse = 1; p.crouch = 1; break;
  }
  return p;
}

interface SheetDraw { (ctx: CanvasRenderingContext2D, p: Pose, f: number): void }

function renderSheet(cellW: number, cellH: number, draw: SheetDraw): MonsterArt {
  const cols = 4, rows = 3;
  const [canvas, ctx] = mkCanvas(cols * cellW, rows * cellH);
  for (let f = 0; f < 12; f++) {
    const [tmp, tctx] = mkCanvas(cellW, cellH);
    const p = poseFor(f);
    draw(tctx, p, f);
    if (p.flash) flashOverlay(tctx, cellW, cellH);
    ctx.drawImage(tmp, (f % cols) * cellW, Math.floor(f / cols) * cellH);
  }
  return { canvas, cellW, cellH, cols, rows, frames: 12 };
}

const EYE_FOR: Record<string, string> = {
  husk: '#d8c86a', wolf_alpha: '#8fd0ff', wraith: '#cfeaff', hollow_king: '#ff6a2c',
  golem: '#ffb35c', magma_hound: '#ffd23c', cinderbat: '#ff8a3c', wisp: '#ffd23c',
  crypt_warden: '#ffd23c', king_guard: '#ffb35c', brute: '#ff8a3c',
};

function palFor(m: { color: string; color2: string; id: string }, accent?: string, eye?: string): Pal {
  return {
    base: m.color,
    dark: m.color2,
    light: mixHex(m.color, '#ffe9c4', 0.5),
    deep: mixHex(m.color2, '#0c1018', 0.55),
    accent: accent ?? '#ff9a3c',
    eye: eye ?? EYE_FOR[m.id] ?? '#ffd23c',
    outline: mixHex(m.color2, '#07090e', 0.72),
  };
}

const MONSTER_CELL: Record<string, number> = {
  husk: 96, crawler: 84, toad: 96, boar: 112, wolf: 96, wolf_alpha: 128,
  sentry: 96, rot: 112, leech: 88, wraith: 112, crypt_warden: 144,
  wisp: 88, golem: 144, brute: 128, cinderbat: 88, magma_hound: 112,
  hollow_king: 224, king_guard: 128,
};

interface PersonCfg {
  H: number;
  pal: Pal;
  skin: string;
  build: number;
  hunch: number;
  torso: 'rags' | 'tunic' | 'robe' | 'armor' | 'plate';
  head: 'bare' | 'skull' | 'helm' | 'hood' | 'horned';
  weapon: 'none' | 'sword' | 'greatsword' | 'spear' | 'bow' | 'hammer' | 'staff' | 'club' | 'claw';
  cloak?: string;
  tatter?: boolean;
  glowEyes?: boolean;
  pauldrons?: boolean;
  hair?: string;
  beard?: string;
  soot?: boolean;
  plume?: string;
  pouch?: boolean;
  vials?: boolean;
  apron?: string;
  collar?: string;
  crest?: string;
  shoulderWeapon?: boolean;
  belt?: string | null;
}

function drawPerson(ctx: CanvasRenderingContext2D, cfg: PersonCfg, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const gy = ch - 7;
  const pal = cfg.pal;
  const out = pal.outline;
  if (p.collapse >= 1) { drawDeathLump(ctx, cfg, gy, cw); return; }
  const cx = cw / 2 + p.lunge * cw * 0.04;
  const H = cfg.H;
  const crouch = p.crouch;
  const legLen = H * 0.40 * (1 - crouch * 0.3);
  const hipY = gy - legLen + p.bob * 0.3;
  const torsoH = H * (0.33 - crouch * 0.03);
  const hunch = cfg.hunch * (1 - p.collapse * 0.5);
  const shoulderY = hipY - torsoH + p.bob * 0.5 + hunch * H * 0.05;
  const w = H * 0.30 * cfg.build;
  const headR = H * 0.115;
  const headY = shoulderY - headR * 0.62 + p.headDip + hunch * H * 0.09;
  const headX = cx + hunch * H * 0.06;
  const hw = w / 2;
  const robe = cfg.torso === 'robe';

  shadowEllipse(ctx, cx - 2, gy + 1, w * 0.62, Math.min(4.5, H * 0.05), 0.34);

  const stride = H * 0.095 * (robe ? 0.35 : 1);
  const ph = p.legPhase;
  const legW = H * 0.058 * cfg.build;
  const legCol = robe ? pal.deep : shade(pal.dark, -0.15);
  for (let i = 0; i < 2; i++) {
    const far = i === 0;
    const phase = ph + (far ? Math.PI : 0);
    const hipX = cx + (far ? -1 : 1) * w * 0.17;
    const sw = Math.sin(phase);
    const footX = hipX + sw * stride;
    const footY = gy - Math.max(0, sw) * H * 0.025;
    const kneeX = (hipX + footX) / 2 + (far ? -1 : 1) * H * 0.02;
    const kneeY = (hipY + footY) / 2 - H * 0.01;
    const col = far ? shade(legCol, -0.28) : legCol;
    limb2(ctx, hipX, hipY, kneeX, kneeY, footX, footY - H * 0.02, legW, col, out);
    blob(ctx, footX + H * 0.02, footY - H * 0.012, legW * 0.72, legW * 0.45, shade(cfg.skin, -0.55), out, 1.2);
  }

  ctx.save();
  ctx.translate(cx, hipY);
  ctx.rotate(p.lean * 0.45);
  ctx.translate(-cx, -hipY);

  if (cfg.cloak) {
    const sway = Math.sin(p.t * TAU) * H * 0.02 - p.lean * H * 0.06;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.9, shoulderY + H * 0.02);
    ctx.quadraticCurveTo(cx - hw * 1.5 + sway, hipY, cx - hw * 1.25 + sway * 1.4, gy - H * 0.02);
    const hemY = gy - H * 0.02;
    for (let i = 0; i <= 5; i++) {
      const hxp = cx - hw * 1.25 + sway * 1.4 + (i / 5) * hw * 2.5;
      ctx.lineTo(hxp, hemY + (i % 2 === 0 ? 0 : -H * 0.035) - Math.abs(Math.sin(i * 12.9898)) * H * 0.02);
    }
    ctx.quadraticCurveTo(cx + hw * 1.5 + sway, hipY, cx + hw * 0.9, shoulderY + H * 0.02);
    ctx.closePath();
    const g = ctx.createLinearGradient(cx - hw * 1.5, shoulderY, cx + hw * 1.5, gy);
    g.addColorStop(0, shade(cfg.cloak, -0.3));
    g.addColorStop(0.55, cfg.cloak);
    g.addColorStop(1, shade(cfg.cloak, 0.12));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = outOf(cfg.cloak); ctx.lineWidth = 1.8; ctx.stroke();
  }

  const swing = Math.sin(ph);
  const aB = swing * 0.45 + p.armB;
  const shoulderBX = cx - w * 0.40, shoulderBY = shoulderY + H * 0.035;
  const backHand = drawArmSegment(ctx, cfg, shoulderBX, shoulderBY, aB, 0.5 + Math.abs(p.armB) * 0.3, H, true, f);
  if (cfg.shoulderWeapon) {
    const [bhx, bhy] = backHand;
    drawHammerAt(ctx, bhx, bhy, 2.75, H);
  }

  const tg = ctx.createLinearGradient(cx - hw, hipY, cx + hw, shoulderY);
  tg.addColorStop(0, shade(pal.base, -0.32));
  tg.addColorStop(0.55, pal.base);
  tg.addColorStop(1, shade(pal.base, 0.16));
  if (robe) {
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.85, shoulderY + H * 0.01);
    ctx.quadraticCurveTo(cx, shoulderY - H * 0.045, cx + hw * 0.85, shoulderY + H * 0.01);
    ctx.quadraticCurveTo(cx + hw * 1.15, hipY, cx + hw * 1.45, gy - H * 0.015);
    for (let i = 0; i <= 4; i++) {
      const hxp = cx + hw * 1.45 - (i / 4) * hw * 2.9;
      ctx.lineTo(hxp, gy - H * 0.015 - (i % 2 === 0 ? 0 : H * 0.025));
    }
    ctx.quadraticCurveTo(cx - hw * 1.15, hipY, cx - hw * 0.85, shoulderY + H * 0.01);
    ctx.closePath();
    ctx.fillStyle = tg; ctx.fill();
    ctx.strokeStyle = out; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = rgba(hexToRgb(pal.deep), 0.5); ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * hw * 0.5, shoulderY + H * 0.06);
      ctx.quadraticCurveTo(cx + i * hw * 0.7, hipY, cx + i * hw * 0.85, gy - H * 0.04);
      ctx.stroke();
    }
    if (cfg.collar) {
      ctx.strokeStyle = cfg.collar; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - hw * 0.8, shoulderY + H * 0.03); ctx.quadraticCurveTo(cx, shoulderY + H * 0.09, cx + hw * 0.8, shoulderY + H * 0.03); ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - hw, shoulderY + H * 0.045);
    ctx.quadraticCurveTo(cx - hw * 0.92, shoulderY - H * 0.02, cx - hw * 0.55, shoulderY - H * 0.028);
    ctx.lineTo(cx + hw * 0.55, shoulderY - H * 0.028);
    ctx.quadraticCurveTo(cx + hw * 0.92, shoulderY - H * 0.02, cx + hw, shoulderY + H * 0.045);
    ctx.quadraticCurveTo(cx + hw * 0.82, hipY - H * 0.06, cx + hw * 0.66, hipY + H * 0.015);
    if (cfg.torso === 'rags' || cfg.tatter) {
      const hemY = hipY + H * 0.015;
      const n = 5;
      for (let i = 0; i <= n; i++) {
        const hxp = cx + hw * 0.66 - (i / n) * hw * 1.32;
        ctx.lineTo(hxp, hemY + (i % 2 === 0 ? H * 0.05 + Math.abs(Math.sin(i * 78.233)) * H * 0.03 : -H * 0.01));
      }
    } else {
      ctx.quadraticCurveTo(cx, hipY + H * 0.045, cx - hw * 0.66, hipY + H * 0.015);
    }
    ctx.quadraticCurveTo(cx - hw * 0.82, hipY - H * 0.06, cx - hw, shoulderY + H * 0.045);
    ctx.closePath();
    ctx.fillStyle = tg; ctx.fill();
    ctx.strokeStyle = out; ctx.lineWidth = 2; ctx.stroke();
    if (cfg.torso === 'rags') {
      ctx.save();
      ctx.translate(cx - hw * 0.3, shoulderY + torsoH * 0.45);
      ctx.rotate(0.3);
      ctx.fillStyle = rgba(hexToRgb(pal.deep), 0.75);
      ctx.fillRect(-H * 0.05, -H * 0.04, H * 0.1, H * 0.08);
      ctx.restore();
      ctx.strokeStyle = rgba(hexToRgb(pal.light), 0.4); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - hw * 0.36, shoulderY + torsoH * 0.42); ctx.lineTo(cx - hw * 0.2, shoulderY + torsoH * 0.5); ctx.stroke();
    }
    if (cfg.torso === 'tunic') {
      ctx.strokeStyle = rgba(hexToRgb(pal.deep), 0.55); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(cx - hw * 0.3, shoulderY + H * 0.05); ctx.quadraticCurveTo(cx - hw * 0.36, hipY - H * 0.04, cx - hw * 0.3, hipY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + hw * 0.25, shoulderY + H * 0.06); ctx.quadraticCurveTo(cx + hw * 0.32, hipY - H * 0.04, cx + hw * 0.26, hipY); ctx.stroke();
    }
    if (cfg.belt !== null) {
      const beltY = hipY - H * 0.035;
      ctx.fillStyle = cfg.belt ?? shade(pal.deep, -0.2);
      ctx.fillRect(cx - hw * 0.68, beltY, hw * 1.36, H * 0.032);
      ctx.fillStyle = mixHex('#c9a24a', pal.base, 0.2);
      ctx.fillRect(cx - H * 0.02, beltY - H * 0.004, H * 0.04, H * 0.04);
      if (cfg.pouch) {
        blob(ctx, cx + hw * 0.5, beltY + H * 0.05, H * 0.045, H * 0.055, '#8a6a3a', outOf('#4a3418'), 1.4);
        ctx.strokeStyle = '#5c421f'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(cx + hw * 0.5 - H * 0.03, beltY + H * 0.015); ctx.lineTo(cx + hw * 0.5 + H * 0.03, beltY + H * 0.015); ctx.stroke();
        ctx.fillStyle = '#c9a24a';
        ctx.beginPath(); ctx.arc(cx + hw * 0.5 + H * 0.01, beltY + H * 0.045, H * 0.012, 0, 7); ctx.fill();
      }
      if (cfg.vials) {
        const vc = ['#5ad46a', '#4aa8ff', '#ff5a6a'];
        for (let i = 0; i < 3; i++) {
          const vx = cx - hw * 0.55 + i * H * 0.05;
          const vy = beltY + H * 0.02;
          ctx.fillStyle = '#2a2d34';
          ctx.fillRect(vx - H * 0.008, vy - H * 0.012, H * 0.016, H * 0.014);
          rrect(ctx, vx - H * 0.02, vy, H * 0.04, H * 0.062, H * 0.014);
          ctx.fillStyle = vc[i]; ctx.fill();
          ctx.strokeStyle = out; ctx.lineWidth = 1.1; ctx.stroke();
          ctx.fillStyle = rgba(hexToRgb('#ffffff'), 0.55);
          ctx.fillRect(vx - H * 0.012, vy + H * 0.012, H * 0.008, H * 0.03);
        }
      }
    }
    if (cfg.crest) {
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.3, shoulderY + H * 0.01);
      ctx.lineTo(cx + hw * 0.3, shoulderY + H * 0.01);
      ctx.lineTo(cx + hw * 0.26, hipY + H * 0.03);
      ctx.lineTo(cx - hw * 0.26, hipY + H * 0.03);
      ctx.closePath();
      ctx.fillStyle = cfg.crest; ctx.fill();
      ctx.strokeStyle = outOf(cfg.crest); ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = mixHex('#c9a24a', cfg.crest, 0.35);
      ctx.beginPath(); ctx.arc(cx, shoulderY + torsoH * 0.42, H * 0.028, 0, 7); ctx.fill();
    }
    if (cfg.apron) {
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.5, shoulderY + H * 0.08);
      ctx.lineTo(cx + hw * 0.5, shoulderY + H * 0.08);
      ctx.lineTo(cx + hw * 0.62, hipY + H * 0.05);
      ctx.lineTo(cx - hw * 0.62, hipY + H * 0.05);
      ctx.closePath();
      ctx.fillStyle = cfg.apron; ctx.fill();
      ctx.strokeStyle = outOf(cfg.apron); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = rgba(hexToRgb(shade(cfg.apron, 0.3)), 0.5); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - hw * 0.4, shoulderY + H * 0.12); ctx.lineTo(cx - hw * 0.5, hipY); ctx.stroke();
    }
    if (cfg.torso === 'armor' || cfg.torso === 'plate') {
      const plateG = ctx.createLinearGradient(cx - hw, shoulderY, cx + hw, hipY);
      plateG.addColorStop(0, shade(pal.base, -0.15));
      plateG.addColorStop(0.5, shade(pal.base, 0.22));
      plateG.addColorStop(1, shade(pal.base, -0.25));
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.78, shoulderY + H * 0.02);
      ctx.quadraticCurveTo(cx, shoulderY - H * 0.015, cx + hw * 0.78, shoulderY + H * 0.02);
      ctx.quadraticCurveTo(cx + hw * 0.6, hipY - H * 0.08, cx + hw * 0.5, hipY - H * 0.02);
      ctx.lineTo(cx - hw * 0.5, hipY - H * 0.02);
      ctx.quadraticCurveTo(cx - hw * 0.6, hipY - H * 0.08, cx - hw * 0.78, shoulderY + H * 0.02);
      ctx.closePath();
      ctx.fillStyle = plateG; ctx.fill();
      ctx.strokeStyle = outOf(pal.base); ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = rgba(hexToRgb(pal.light), 0.55); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(cx - hw * 0.5, shoulderY + H * 0.06); ctx.quadraticCurveTo(cx, shoulderY + H * 0.12, cx + hw * 0.5, shoulderY + H * 0.06); ctx.stroke();
      ctx.fillStyle = rgba(hexToRgb(pal.light), 0.8);
      for (const [rx, ry] of [[cx - hw * 0.6, shoulderY + H * 0.05], [cx + hw * 0.6, shoulderY + H * 0.05], [cx - hw * 0.4, hipY - H * 0.06], [cx + hw * 0.4, hipY - H * 0.06]] as const) {
        ctx.beginPath(); ctx.arc(rx, ry, H * 0.012, 0, 7); ctx.fill();
      }
      if (cfg.torso === 'plate') {
        ctx.fillStyle = shade(pal.base, -0.35);
        for (let i = -1; i <= 1; i++) {
          rrect(ctx, cx + i * hw * 0.42 - hw * 0.17, hipY - H * 0.015, hw * 0.34, H * 0.075, H * 0.015);
          ctx.fill();
          ctx.strokeStyle = outOf(pal.base); ctx.lineWidth = 1.2; ctx.stroke();
        }
      }
      if (cfg.pauldrons) {
        for (const s of [-1, 1]) {
          const ppx = cx + s * hw * 0.92, ppy = shoulderY + H * 0.015;
          blob(ctx, ppx, ppy, hw * 0.42, H * 0.05, shade(pal.base, s > 0 ? 0.2 : -0.2), outOf(pal.base), 1.8);
          ctx.strokeStyle = rgba(hexToRgb(pal.light), 0.6); ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(ppx, ppy + H * 0.01, hw * 0.3, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
          if (cfg.torso === 'plate') {
            poly(ctx, [[ppx + s * hw * 0.3, ppy - H * 0.02], [ppx + s * hw * 0.52, ppy - H * 0.055], [ppx + s * hw * 0.34, ppy + H * 0.015]], shade(pal.base, 0.1), outOf(pal.base), 1.2);
          }
        }
      }
    }
    if (cfg.collar) {
      ctx.strokeStyle = cfg.collar; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(cx - hw * 0.62, shoulderY + H * 0.02); ctx.quadraticCurveTo(cx, shoulderY + H * 0.1, cx + hw * 0.62, shoulderY + H * 0.02); ctx.stroke();
    }
  }

  drawHead(ctx, cfg, f, headX, headY, headR);

  const aF = -swing * 0.45 + p.armF;
  const shoulderFX = cx + w * 0.40, shoulderFY = shoulderY + H * 0.035;
  const frontHand = drawArmSegment(ctx, cfg, shoulderFX, shoulderFY, aF, 0.45, H, false, f);

  if (cfg.soot) {
    ctx.fillStyle = 'rgba(30,26,22,0.5)';
    for (let i = 0; i < 7; i++) {
      const sx = cx + (rnd() - 0.5) * w * 0.9;
      const sy = shoulderY + rnd() * torsoH;
      ctx.beginPath(); ctx.arc(sx, sy, H * 0.012 + rnd() * H * 0.014, 0, 7); ctx.fill();
    }
  }

  ctx.restore();
  void frontHand;
}

function drawArmSegment(ctx: CanvasRenderingContext2D, cfg: PersonCfg, sx: number, sy: number, angle: number, bend: number, H: number, back: boolean, f: number): [number, number, number] {
  const pal = cfg.pal;
  const out = pal.outline;
  let a = angle;
  let b = bend;
  if (cfg.weapon === 'bow' && !back) {
    a = f === 6 ? 1.42 : f === 7 ? 1.34 : f === 8 ? 0.9 : 1.0 + Math.sin(poseFor(f).legPhase) * 0.05;
    b = 0.12;
  }
  if (cfg.weapon === 'bow' && back) {
    a = f === 6 ? -0.55 : f === 7 ? -0.3 : -0.2;
    b = f === 6 ? 1.5 : 1.1;
  }
  const u = H * 0.155, fo = H * 0.145;
  const ex = sx + Math.sin(a) * u;
  const ey = sy + Math.cos(a) * u;
  const a2 = a + b;
  const hx = ex + Math.sin(a2) * fo;
  const hy = ey + Math.cos(a2) * fo;
  const col = back ? shade(pal.base, -0.35) : pal.base;
  const sleeved = cfg.torso === 'robe' || cfg.torso === 'rags' || cfg.torso === 'tunic';
  limb2(ctx, sx, sy, ex, ey, hx, hy, H * 0.05 * cfg.build, sleeved ? col : shade(cfg.skin, back ? -0.3 : -0.1), out);
  blob(ctx, hx, hy, H * 0.034, H * 0.034, back ? shade(cfg.skin, -0.3) : cfg.skin, out, 1.3);
  if (cfg.weapon === 'claw' && !back) {
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 1.6;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo(hx + Math.sin(a2) * H * 0.04 + i * H * 0.015, hy + Math.cos(a2) * H * 0.04, hx + Math.sin(a2) * H * 0.06 + i * H * 0.02, hy + Math.cos(a2) * H * 0.055 + H * 0.01);
      ctx.stroke();
    }
  }
  if (back || cfg.weapon === 'none') return [hx, hy, a2];
  if (cfg.weapon === 'bow') { drawBow(ctx, hx, hy, H, f); return [hx, hy, a2]; }
  let wa: number;
  if (f === 6) wa = Math.PI + 0.55;
  else if (f === 7) wa = 0.8;
  else if (f === 8) wa = 0.42;
  else wa = Math.PI - 0.32 + Math.sin(poseFor(f).legPhase) * 0.08;
  if (cfg.weapon === 'sword') drawBlade(ctx, hx, hy, wa, H * 0.34, false, pal);
  else if (cfg.weapon === 'greatsword') drawBlade(ctx, hx, hy, wa, H * 0.5, true, pal);
  else if (cfg.weapon === 'club') {
    limb(ctx, hx - Math.sin(wa) * H * 0.04, hy - Math.cos(wa) * H * 0.04, hx + Math.sin(wa) * H * 0.26, hy + Math.cos(wa) * H * 0.26, H * 0.045, H * 0.075, '#6a4a30', outOf('#3a2618'), 1.5);
    ctx.fillStyle = '#5a4a3a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(hx + Math.sin(wa) * H * (0.14 + i * 0.05), hy + Math.cos(wa) * H * (0.14 + i * 0.05), H * 0.014, 0, 7); ctx.fill();
    }
  } else if (cfg.weapon === 'hammer') {
    drawHammerAt(ctx, hx, hy, wa, H);
  } else if (cfg.weapon === 'staff') {
    const bx = hx - Math.sin(wa) * H * 0.18, by = hy - Math.cos(wa) * H * 0.18;
    const tx = hx + Math.sin(wa) * H * 0.42, ty = hy + Math.cos(wa) * H * 0.42;
    limb(ctx, bx, by, tx, ty, H * 0.028, H * 0.032, '#6a4a30', outOf('#3a2618'), 1.4);
    glowDot(ctx, tx, ty, H * 0.09, '#ff9a3c', 0.6);
    blob(ctx, tx, ty, H * 0.038, H * 0.038, '#ffb35c', outOf('#a34b12'), 1.4);
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath(); ctx.arc(tx - H * 0.012, ty - H * 0.012, H * 0.012, 0, 7); ctx.fill();
  } else if (cfg.weapon === 'spear') {
    const tx = hx, ty = hy - H * 0.42;
    limb(ctx, hx, hy + H * 0.2, tx, ty + H * 0.06, H * 0.026, H * 0.03, '#6a4a30', outOf('#3a2618'), 1.4);
    poly(ctx, [[tx - H * 0.026, ty + H * 0.06], [tx, ty - H * 0.05], [tx + H * 0.026, ty + H * 0.06], [tx, ty + H * 0.09]], '#aeb4bc', outOf('#5c626b'), 1.4);
  }
  return [hx, hy, a2];
}

function drawHammerAt(ctx: CanvasRenderingContext2D, hx: number, hy: number, wa: number, H: number): void {
  limb(ctx, hx - Math.sin(wa) * H * 0.05, hy - Math.cos(wa) * H * 0.05, hx + Math.sin(wa) * H * 0.3, hy + Math.cos(wa) * H * 0.3, H * 0.032, H * 0.036, '#6a4a30', outOf('#3a2618'), 1.4);
  const tx = hx + Math.sin(wa) * H * 0.32, ty = hy + Math.cos(wa) * H * 0.32;
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(-wa + Math.PI / 2);
  const g = ctx.createLinearGradient(-H * 0.09, -H * 0.05, H * 0.09, H * 0.05);
  g.addColorStop(0, shade('#8a8f98', -0.3)); g.addColorStop(0.5, '#8a8f98'); g.addColorStop(1, shade('#8a8f98', 0.2));
  rrect(ctx, -H * 0.09, -H * 0.055, H * 0.18, H * 0.11, H * 0.02);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = outOf('#4a4e56'); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}

function drawBlade(ctx: CanvasRenderingContext2D, hx: number, hy: number, ang: number, len: number, great: boolean, pal: Pal): void {
  const dx = Math.sin(ang), dy = Math.cos(ang);
  const px = -dy, py = dx;
  const gw = len * (great ? 0.115 : 0.09);
  const out = outOf('#4a4e56');
  limb(ctx, hx - dx * len * 0.16, hy - dy * len * 0.16, hx, hy, len * 0.045, len * 0.05, '#4a3a28', outOf('#2a2014'), 1.3);
  ctx.beginPath(); ctx.arc(hx - dx * len * 0.19, hy - dy * len * 0.19, len * 0.045, 0, 7);
  ctx.fillStyle = '#c9a24a'; ctx.fill(); ctx.strokeStyle = outOf('#8a6a24'); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hx + px * len * 0.13, hy + py * len * 0.13);
  ctx.lineTo(hx - px * len * 0.13, hy - py * len * 0.13);
  ctx.strokeStyle = '#8a6a24'; ctx.lineWidth = len * 0.05; ctx.stroke();
  ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = len * 0.032; ctx.stroke();
  const tipX = hx + dx * len, tipY = hy + dy * len;
  const b1x = hx + dx * len * 0.06 + px * gw / 2, b1y = hy + dy * len * 0.06 + py * gw / 2;
  const b2x = hx + dx * len * 0.06 - px * gw / 2, b2y = hy + dy * len * 0.06 - py * gw / 2;
  ctx.beginPath();
  ctx.moveTo(b1x, b1y);
  ctx.lineTo(tipX - dx * len * 0.12 + px * gw * 0.28, tipY - dy * len * 0.12 + py * gw * 0.28);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX - dx * len * 0.12 - px * gw * 0.28, tipY - dy * len * 0.12 - py * gw * 0.28);
  ctx.lineTo(b2x, b2y);
  ctx.closePath();
  const g = ctx.createLinearGradient(b2x, b2y, b1x, b1y);
  g.addColorStop(0, '#6a7078'); g.addColorStop(0.5, '#aeb4bc'); g.addColorStop(0.72, '#e8ecf0'); g.addColorStop(1, '#8a9098');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(hx + dx * len * 0.1 + px * gw * 0.18, hy + dy * len * 0.1 + py * gw * 0.18); ctx.lineTo(tipX - dx * len * 0.16, tipY - dy * len * 0.16); ctx.stroke();
  if (great) {
    ctx.strokeStyle = rgba(hexToRgb(pal.accent), 0.5); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(hx + dx * len * 0.14, hy + dy * len * 0.14); ctx.lineTo(tipX - dx * len * 0.2, tipY - dy * len * 0.2); ctx.stroke();
  }
}

function drawBow(ctx: CanvasRenderingContext2D, hx: number, hy: number, H: number, f: number): void {
  const R = H * 0.19;
  const out = outOf('#4a3418');
  ctx.beginPath();
  ctx.moveTo(hx, hy - R);
  ctx.quadraticCurveTo(hx + R * 0.85, hy, hx, hy + R);
  ctx.strokeStyle = out; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.strokeStyle = shade('#7a5230', 0.3); ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(hx + R * 0.16, hy - R * 0.8); ctx.quadraticCurveTo(hx + R * 0.78, hy, hx + R * 0.16, hy + R * 0.8); ctx.stroke();
  const pull = f === 6 ? R * 0.62 : f === 7 ? 0 : R * 0.1;
  ctx.strokeStyle = 'rgba(232,220,192,0.9)'; ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(hx, hy - R);
  ctx.lineTo(hx - pull, hy);
  ctx.lineTo(hx, hy + R);
  ctx.stroke();
  if (f === 6) {
    ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(hx - pull, hy); ctx.lineTo(hx + R * 0.9, hy); ctx.stroke();
    poly(ctx, [[hx + R * 0.9, hy], [hx + R * 0.78, hy - 2.4], [hx + R * 0.78, hy + 2.4]], '#aeb4bc', null, 0);
    poly(ctx, [[hx - pull - 3, hy - 2], [hx - pull + 2, hy], [hx - pull - 3, hy + 2]], '#e8dcc0', null, 0);
  } else if (f === 7) {
    ctx.strokeStyle = 'rgba(255,240,210,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(hx + R * 0.4, hy - 3); ctx.lineTo(hx + R * 1.15, hy - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + R * 0.5, hy + 2.5); ctx.lineTo(hx + R * 1.05, hy + 2.5); ctx.stroke();
  }
}

function drawHead(ctx: CanvasRenderingContext2D, cfg: PersonCfg, f: number, hx: number, hy: number, r: number): void {
  const pal = cfg.pal;
  const out = pal.outline;
  ctx.fillStyle = shade(cfg.skin, -0.35);
  ctx.fillRect(hx - r * 0.3, hy + r * 0.5, r * 0.6, r * 0.6);
  if (cfg.head === 'skull') {
    blob(ctx, hx, hy, r * 0.92, r, '#d9d2c2', outOf('#6d6656'), 1.8);
    blob(ctx, hx, hy + r * 0.55, r * 0.62, r * 0.5, '#c9c2b0', outOf('#6d6656'), 1.5);
    ctx.fillStyle = '#14100c';
    ctx.beginPath(); ctx.ellipse(hx - r * 0.38, hy - r * 0.05, r * 0.26, r * 0.3, 0.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx + r * 0.38, hy - r * 0.05, r * 0.26, r * 0.3, -0.1, 0, TAU); ctx.fill();
    if (cfg.glowEyes) {
      glowDot(ctx, hx - r * 0.38, hy - r * 0.02, r * 0.3, pal.eye, 0.8);
      glowDot(ctx, hx + r * 0.38, hy - r * 0.02, r * 0.3, pal.eye, 0.8);
      ctx.fillStyle = pal.eye;
      ctx.beginPath(); ctx.arc(hx - r * 0.38, hy - r * 0.02, r * 0.09, 0, 7); ctx.arc(hx + r * 0.38, hy - r * 0.02, r * 0.09, 0, 7); ctx.fill();
    }
    poly(ctx, [[hx, hy + r * 0.18], [hx - r * 0.12, hy + r * 0.42], [hx + r * 0.12, hy + r * 0.42]], '#14100c', null, 0);
    ctx.strokeStyle = '#8a8272'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(hx - r * 0.5, hy + r * 0.72); ctx.lineTo(hx + r * 0.5, hy + r * 0.72); ctx.stroke();
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(hx + i * r * 0.2, hy + r * 0.62); ctx.lineTo(hx + i * r * 0.2, hy + r * 0.82); ctx.stroke();
    }
    return;
  }
  const skinG = ctx.createRadialGradient(hx + r * 0.3, hy - r * 0.3, r * 0.2, hx, hy, r * 1.15);
  skinG.addColorStop(0, shade(cfg.skin, 0.22));
  skinG.addColorStop(0.6, cfg.skin);
  skinG.addColorStop(1, shade(cfg.skin, -0.35));
  blob(ctx, hx, hy, r * 0.92, r, skinG, outOf(shade(cfg.skin, -0.4)), 1.8);
  if (cfg.head === 'bare') {
    if (cfg.hair) {
      ctx.beginPath();
      ctx.moveTo(hx - r * 0.95, hy - r * 0.1);
      ctx.quadraticCurveTo(hx - r * 1.0, hy - r * 1.05, hx, hy - r * 1.02);
      ctx.quadraticCurveTo(hx + r * 1.0, hy - r * 1.05, hx + r * 0.95, hy - r * 0.1);
      ctx.quadraticCurveTo(hx + r * 0.7, hy - r * 0.55, hx, hy - r * 0.5);
      ctx.quadraticCurveTo(hx - r * 0.7, hy - r * 0.55, hx - r * 0.95, hy - r * 0.1);
      ctx.closePath();
      ctx.fillStyle = cfg.hair; ctx.fill();
      ctx.strokeStyle = outOf(cfg.hair); ctx.lineWidth = 1.4; ctx.stroke();
    }
    if (cfg.beard) {
      ctx.beginPath();
      ctx.moveTo(hx - r * 0.7, hy + r * 0.25);
      ctx.quadraticCurveTo(hx - r * 0.75, hy + r * 1.15, hx, hy + r * 1.2);
      ctx.quadraticCurveTo(hx + r * 0.75, hy + r * 1.15, hx + r * 0.7, hy + r * 0.25);
      ctx.quadraticCurveTo(hx + r * 0.3, hy + r * 0.62, hx, hy + r * 0.58);
      ctx.quadraticCurveTo(hx - r * 0.3, hy + r * 0.62, hx - r * 0.7, hy + r * 0.25);
      ctx.closePath();
      ctx.fillStyle = cfg.beard; ctx.fill();
      ctx.strokeStyle = outOf(cfg.beard); ctx.lineWidth = 1.3; ctx.stroke();
    }
  }
  const eyeY = hy - r * 0.08;
  if (cfg.head === 'helm' || cfg.head === 'horned') {
    ctx.fillStyle = '#14161c';
    ctx.fillRect(hx - r * 0.8, eyeY - r * 0.14, r * 1.6, r * 0.3);
    if (cfg.glowEyes) {
      glowDot(ctx, hx - r * 0.38, eyeY, r * 0.3, pal.eye, 0.9);
      glowDot(ctx, hx + r * 0.38, eyeY, r * 0.3, pal.eye, 0.9);
    }
    ctx.fillStyle = pal.eye;
    ctx.beginPath(); ctx.arc(hx - r * 0.38, eyeY, r * 0.1, 0, 7); ctx.arc(hx + r * 0.38, eyeY, r * 0.1, 0, 7); ctx.fill();
    const mg = ctx.createLinearGradient(hx - r, hy - r, hx + r, hy + r * 0.5);
    mg.addColorStop(0, shade(pal.base, -0.2)); mg.addColorStop(0.55, shade(pal.base, 0.25)); mg.addColorStop(1, shade(pal.base, -0.3));
    ctx.beginPath();
    ctx.moveTo(hx - r * 1.02, hy + r * 0.1);
    ctx.quadraticCurveTo(hx - r * 1.05, hy - r * 1.0, hx, hy - r * 1.05);
    ctx.quadraticCurveTo(hx + r * 1.05, hy - r * 1.0, hx + r * 1.02, hy + r * 0.1);
    ctx.lineTo(hx + r * 0.85, hy + r * 0.1);
    ctx.quadraticCurveTo(hx + r * 0.8, hy - r * 0.4, hx, hy - r * 0.42);
    ctx.quadraticCurveTo(hx - r * 0.8, hy - r * 0.4, hx - r * 0.85, hy + r * 0.1);
    ctx.closePath();
    ctx.fillStyle = mg; ctx.fill();
    ctx.strokeStyle = outOf(pal.base); ctx.lineWidth = 1.8; ctx.stroke();
    poly(ctx, [[hx - r * 0.14, hy - r * 0.5], [hx + r * 0.14, hy - r * 0.5], [hx + r * 0.12, hy + r * 0.75], [hx - r * 0.12, hy + r * 0.75]], shade(pal.base, 0.12), outOf(pal.base), 1.4);
    ctx.strokeStyle = rgba(hexToRgb(pal.light), 0.6); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(hx - r * 0.7, hy - r * 0.55); ctx.quadraticCurveTo(hx, hy - r * 0.95, hx + r * 0.7, hy - r * 0.55); ctx.stroke();
    if (cfg.plume) {
      ctx.beginPath();
      ctx.moveTo(hx, hy - r * 1.05);
      ctx.quadraticCurveTo(hx - r * 0.15, hy - r * 1.7, hx + r * 0.25, hy - r * 1.85);
      ctx.quadraticCurveTo(hx + r * 0.12, hy - r * 1.35, hx + r * 0.1, hy - r * 1.0);
      ctx.closePath();
      ctx.fillStyle = cfg.plume; ctx.fill();
      ctx.strokeStyle = outOf(cfg.plume); ctx.lineWidth = 1.3; ctx.stroke();
    }
    if (cfg.head === 'horned') {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(hx + s * r * 0.85, hy - r * 0.5);
        ctx.quadraticCurveTo(hx + s * r * 1.5, hy - r * 1.1, hx + s * r * 1.35, hy - r * 1.7);
        ctx.strokeStyle = outOf('#8a8272'); ctx.lineWidth = r * 0.3; ctx.stroke();
        ctx.strokeStyle = '#c9c2b0'; ctx.lineWidth = r * 0.22; ctx.stroke();
        ctx.strokeStyle = '#8a8272'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(hx + s * r * 1.05, hy - r * 0.85); ctx.lineTo(hx + s * r * 1.25, hy - r * 0.95); ctx.stroke();
      }
    }
    return;
  }
  ctx.fillStyle = 'rgba(20,16,12,0.85)';
  ctx.beginPath(); ctx.ellipse(hx - r * 0.36, eyeY, r * 0.16, r * 0.2, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx + r * 0.36, eyeY, r * 0.16, r * 0.2, 0, 0, TAU); ctx.fill();
  if (cfg.glowEyes) {
    glowDot(ctx, hx - r * 0.36, eyeY, r * 0.34, pal.eye, 0.85);
    glowDot(ctx, hx + r * 0.36, eyeY, r * 0.34, pal.eye, 0.85);
    ctx.fillStyle = pal.eye;
    ctx.beginPath(); ctx.arc(hx - r * 0.36, eyeY, r * 0.09, 0, 7); ctx.arc(hx + r * 0.36, eyeY, r * 0.09, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = shade(cfg.skin, -0.45); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(hx - r * 0.1, hy + r * 0.22); ctx.lineTo(hx + r * 0.06, hy + r * 0.3); ctx.stroke();
  ctx.beginPath();
  if (f === 7) { ctx.moveTo(hx - r * 0.3, hy + r * 0.55); ctx.quadraticCurveTo(hx, hy + r * 0.85, hx + r * 0.3, hy + r * 0.55); }
  else { ctx.moveTo(hx - r * 0.26, hy + r * 0.58); ctx.quadraticCurveTo(hx, hy + r * 0.7, hx + r * 0.26, hy + r * 0.56); }
  ctx.stroke();
  if (cfg.head === 'hood') {
    ctx.beginPath();
    ctx.moveTo(hx - r * 1.15, hy + r * 0.7);
    ctx.quadraticCurveTo(hx - r * 1.2, hy - r * 0.9, hx, hy - r * 1.25);
    ctx.quadraticCurveTo(hx + r * 1.2, hy - r * 0.9, hx + r * 1.15, hy + r * 0.7);
    ctx.quadraticCurveTo(hx + r * 0.5, hy + r * 0.35, hx + r * 0.55, hy - r * 0.1);
    ctx.quadraticCurveTo(hx, hy - r * 0.75, hx - r * 0.55, hy - r * 0.1);
    ctx.quadraticCurveTo(hx - r * 0.5, hy + r * 0.35, hx - r * 1.15, hy + r * 0.7);
    ctx.closePath();
    ctx.fillStyle = pal.base; ctx.fill();
    ctx.strokeStyle = outOf(pal.base); ctx.lineWidth = 1.8; ctx.stroke();
  }
}

function drawDeathLump(ctx: CanvasRenderingContext2D, cfg: PersonCfg, gy: number, cw: number): void {
  const pal = cfg.pal;
  const out = pal.outline;
  const H = cfg.H;
  const cx = cw / 2;
  const w = H * 0.30 * cfg.build;
  shadowEllipse(ctx, cx - 2, gy + 1, w * 0.9, Math.min(5, H * 0.055), 0.36);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.75, gy - H * 0.02);
  ctx.quadraticCurveTo(cx - w * 0.8, gy - H * 0.16, cx - w * 0.3, gy - H * 0.17);
  ctx.quadraticCurveTo(cx + w * 0.3, gy - H * 0.2, cx + w * 0.62, gy - H * 0.12);
  ctx.quadraticCurveTo(cx + w * 0.8, gy - H * 0.06, cx + w * 0.7, gy - H * 0.01);
  ctx.closePath();
  const tg = ctx.createLinearGradient(cx - w * 0.7, gy - H * 0.18, cx + w * 0.7, gy);
  tg.addColorStop(0, shade(pal.base, -0.35));
  tg.addColorStop(0.6, pal.base);
  tg.addColorStop(1, shade(pal.base, -0.15));
  ctx.fillStyle = tg; ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 2; ctx.stroke();
  const hx = cx + w * 0.85, hy = gy - H * 0.09;
  const r = H * 0.1;
  if (cfg.head === 'skull' || cfg.head === 'helm' || cfg.head === 'horned') {
    blob(ctx, hx, hy, r, r * 0.9, cfg.head === 'skull' ? '#d9d2c2' : shade(pal.base, 0.1), out, 1.6);
    ctx.fillStyle = '#14100c';
    ctx.beginPath(); ctx.ellipse(hx + r * 0.3, hy, r * 0.22, r * 0.16, 0.3, 0, TAU); ctx.fill();
  } else {
    blob(ctx, hx, hy, r, r * 0.9, cfg.skin, out, 1.6);
    ctx.strokeStyle = shade(cfg.skin, -0.5); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(hx + r * 0.1, hy - r * 0.1); ctx.lineTo(hx + r * 0.5, hy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + r * 0.15, hy + r * 0.3); ctx.quadraticCurveTo(hx + r * 0.4, hy + r * 0.45, hx + r * 0.6, hy + r * 0.3); ctx.stroke();
  }
  limb(ctx, cx - w * 0.2, gy - H * 0.12, cx - w * 0.9, gy - H * 0.03, H * 0.045, H * 0.035, shade(cfg.skin, -0.2), out, 1.3);
  limb(ctx, cx + w * 0.1, gy - H * 0.05, cx - w * 0.35, gy - H * 0.01, H * 0.05, H * 0.04, shade(pal.dark, -0.2), out, 1.3);
  limb(ctx, cx + w * 0.25, gy - H * 0.06, cx + w * 0.55, gy - H * 0.02, H * 0.05, H * 0.04, shade(pal.dark, -0.2), out, 1.3);
  if (cfg.weapon === 'sword' || cfg.weapon === 'greatsword') {
    limb(ctx, cx - w * 1.1, gy - 2, cx - w * 0.2, gy - 4, 3, 3, '#8a9098', outOf('#4a4e56'), 1.2);
  } else if (cfg.weapon === 'spear') {
    limb(ctx, cx - w * 1.2, gy - 2, cx + w * 0.2, gy - 5, 2.6, 2.6, '#6a4a30', outOf('#3a2618'), 1.2);
  }
  ctx.fillStyle = rgba(hexToRgb(pal.deep), 0.3);
  ctx.beginPath(); ctx.ellipse(cx, gy - H * 0.01, w * 0.85, H * 0.035, 0, 0, TAU); ctx.fill();
}

function slashArcs(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, color = 'rgba(255,240,220,0.5)'): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.arc(x - r * 0.4, y, r * (0.7 + i * 0.25), -0.9 + i * 0.12, 0.5 + i * 0.1);
    ctx.stroke();
  }
}

function smashFx(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, accent: string): void {
  ctx.strokeStyle = 'rgba(255,240,210,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.3, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(accent), 0.5);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.65, r * 0.2, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,210,0.4)';
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (1.1 + i * 0.2);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.1);
    ctx.lineTo(x + Math.cos(a) * r * (0.8 + i * 0.06), y + Math.sin(a) * r * 0.3);
    ctx.stroke();
  }
  glowDot(ctx, x, y - r * 0.1, r * 0.5, accent, 0.3);
}

const MONSTER_DRAW: Record<string, DrawFn> = {
  husk: drawHusk,
  crawler: drawCrawler,
  toad: drawToad,
  boar: drawBoar,
  wolf: drawWolf,
  wolf_alpha: drawWolfAlpha,
  sentry: drawSentry,
  rot: drawRot,
  leech: drawLeech,
  wraith: drawWraith,
  crypt_warden: drawCryptWarden,
  wisp: drawWisp,
  golem: drawGolem,
  brute: drawBrute,
  cinderbat: drawCinderbat,
  magma_hound: drawMagmaHound,
  hollow_king: drawHollowKing,
  king_guard: drawKingGuard,
};

function drawHusk(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.66;
  drawPerson(ctx, {
    H, pal, skin: mixHex(pal.base, '#d8c8a8', 0.45), build: 0.9, hunch: 0.85,
    torso: 'rags', head: 'bare', weapon: 'claw', tatter: true, glowEyes: true, belt: null,
  }, p, cw, ch, rnd, f);
  if (f === 7) slashArcs(ctx, cw * 0.5 + H * 0.2, ch - 7 - H * 0.45, H * 0.3, 3);
}

function drawRot(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.64;
  drawPerson(ctx, {
    H, pal, skin: mixHex(pal.base, '#8a9a6a', 0.3), build: 1.4, hunch: 0.45,
    torso: 'armor', head: 'horned', weapon: 'claw', pauldrons: true, glowEyes: true,
  }, p, cw, ch, rnd, f);
  const cx = cw / 2, gy = ch - 7;
  ctx.fillStyle = 'rgba(138,90,44,0.55)';
  for (let i = 0; i < 5; i++) {
    const rx = cx + (rnd() - 0.5) * H * 0.4, ry = gy - H * (0.25 + rnd() * 0.4);
    ctx.beginPath(); ctx.ellipse(rx, ry, H * 0.05 + rnd() * H * 0.04, H * 0.035 + rnd() * H * 0.03, rnd(), 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(90,122,58,0.5)';
  for (let i = 0; i < 6; i++) {
    const rx = cx + (rnd() - 0.5) * H * 0.5, ry = gy - H * (0.1 + rnd() * 0.55);
    ctx.beginPath(); ctx.arc(rx, ry, H * 0.015 + rnd() * H * 0.02, 0, 7); ctx.fill();
  }
  if (f === 7) slashArcs(ctx, cw * 0.5 + H * 0.22, gy - H * 0.5, H * 0.34, 2);
}

function drawSentry(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.68;
  drawPerson(ctx, {
    H, pal, skin: '#d9d2c2', build: 0.92, hunch: 0.15,
    torso: 'rags', head: 'skull', weapon: 'bow', glowEyes: true, tatter: true, belt: null,
  }, p, cw, ch, rnd, f);
  const cx = cw / 2, gy = ch - 7;
  ctx.strokeStyle = 'rgba(217,210,194,0.8)'; ctx.lineWidth = 1.6;
  const ribY = gy - H * 0.52;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx, ribY + i * H * 0.07, H * 0.11 - i * H * 0.015, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
}

function drawKingGuard(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.7;
  drawPerson(ctx, {
    H, pal, skin: '#c9c2b0', build: 1.15, hunch: 0.2,
    torso: 'plate', head: 'helm', weapon: 'greatsword', pauldrons: true, glowEyes: true,
    crest: mixHex(pal.dark, '#1a1622', 0.4), tatter: true,
  }, p, cw, ch, rnd, f);
  if (f === 7) smashFx(ctx, cw / 2 + H * 0.16, ch - 8, H * 0.4, pal.accent);
}

function drawCryptWarden(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.7;
  drawPerson(ctx, {
    H, pal, skin: '#b9a86a', build: 1.35, hunch: 0.25,
    torso: 'plate', head: 'horned', weapon: 'hammer', pauldrons: true, glowEyes: true,
    cloak: mixHex(pal.dark, '#241c10', 0.5), tatter: true,
  }, p, cw, ch, rnd, f);
  if (f === 7) smashFx(ctx, cw / 2 + H * 0.2, ch - 8, H * 0.45, pal.accent);
}

function drawGolem(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number, id: string): void {
  const H = ch * 0.7;
  const gy = ch - 8;
  const srnd = mulberry32(hashStr(id + ':stable'));
  const cx = cw / 2 + p.lunge * H * 0.06;
  const crouch = p.crouch + (p.collapse > 0 ? 0.45 : 0);
  const rock = pal.base, rockD = pal.dark, rockL = shade(pal.base, 0.28);
  const out = pal.outline;
  if (p.collapse >= 1) {
    shadowEllipse(ctx, cx - 3, gy + 1, H * 0.42, Math.min(6, H * 0.07), 0.4);
    const chunks: [number, number, number][] = [[-0.3, 0.06, 0.13], [-0.1, 0.1, 0.16], [0.12, 0.05, 0.12], [0.3, 0.09, 0.1], [-0.02, 0.02, 0.09], [0.2, 0.13, 0.07]];
    for (const [ox, oy, r] of chunks) {
      const px = cx + ox * H, py = gy - oy * H;
      poly(ctx, [[px - r * H, py], [px - r * H * 0.4, py - r * H * 0.8], [px + r * H * 0.5, py - r * H * 0.7], [px + r * H, py - r * H * 0.1], [px + r * H * 0.4, py + r * H * 0.2]], mixHex(rock, '#241208', 0.4), out, 1.6);
    }
    glowDot(ctx, cx, gy - H * 0.06, H * 0.14, pal.accent, 0.25);
    ctx.fillStyle = rgba(hexToRgb(pal.accent), 0.5);
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(cx + (srnd() - 0.5) * H * 0.5, gy - srnd() * H * 0.08, 1.2, 0, 7); ctx.fill(); }
    return;
  }
  const legH = H * 0.3 * (1 - crouch * 0.3);
  const hipY = gy - legH;
  const torsoCY = hipY - H * 0.2 + p.bob * 0.6;
  shadowEllipse(ctx, cx - 3, gy + 1, H * 0.36, Math.min(6, H * 0.06), 0.42);
  const stride = H * 0.07;
  for (let i = 0; i < 2; i++) {
    const far = i === 0;
    const phase = p.legPhase + (far ? Math.PI : 0);
    const hipX = cx + (far ? -1 : 1) * H * 0.11;
    const footX = hipX + Math.sin(phase) * stride;
    const col = far ? shade(rockD, -0.3) : rockD;
    limb2(ctx, hipX, hipY, (hipX + footX) / 2 + (far ? -2 : 2), (hipY + gy) / 2, footX, gy - H * 0.03, H * 0.085, col, out);
    poly(ctx, [[footX - H * 0.06, gy], [footX + H * 0.07, gy], [footX + H * 0.05, gy - H * 0.045], [footX - H * 0.05, gy - H * 0.04]], shade(rockD, -0.2), out, 1.5);
  }
  ctx.save();
  ctx.translate(cx, hipY);
  ctx.rotate(p.lean * 0.35);
  ctx.translate(-cx, -hipY);
  const bodyPts: [number, number][] = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU - Math.PI / 2;
    const rr = H * (0.24 + srnd() * 0.05);
    bodyPts.push([cx + Math.cos(a) * rr * 1.15, torsoCY + Math.sin(a) * rr]);
  }
  poly(ctx, bodyPts, rock, out, 2.2);
  const fg = ctx.createLinearGradient(cx - H * 0.25, torsoCY - H * 0.2, cx + H * 0.25, torsoCY + H * 0.2);
  fg.addColorStop(0, rgba(hexToRgb(shade(rock, -0.35)), 0.55));
  fg.addColorStop(0.6, 'rgba(0,0,0,0)');
  fg.addColorStop(1, rgba(hexToRgb(rockL), 0.4));
  ctx.fillStyle = fg;
  ctx.beginPath();
  bodyPts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); });
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(hexToRgb(rockL), 0.5); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(cx - H * 0.1, torsoCY - H * 0.18); ctx.lineTo(cx + H * 0.06, torsoCY - H * 0.05); ctx.lineTo(cx + H * 0.02, torsoCY + H * 0.12); ctx.stroke();
  const cracks: [number, number][][] = [
    [[cx - H * 0.14, torsoCY - H * 0.1], [cx - H * 0.05, torsoCY], [cx - H * 0.1, torsoCY + H * 0.12]],
    [[cx + H * 0.08, torsoCY - H * 0.16], [cx + H * 0.14, torsoCY - H * 0.02], [cx + H * 0.06, torsoCY + H * 0.1]],
    [[cx - H * 0.02, torsoCY + H * 0.05], [cx + H * 0.04, torsoCY + H * 0.16]],
  ];
  for (const cr of cracks) {
    ctx.strokeStyle = 'rgba(120,30,8,0.9)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); cr.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); }); ctx.stroke();
    ctx.strokeStyle = rgba(hexToRgb(pal.accent), 0.95); ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  glowDot(ctx, cx, torsoCY, H * 0.2, pal.accent, 0.14);
  for (const s of [-1, 1]) {
    const px = cx + s * H * 0.26, py = torsoCY - H * 0.16;
    poly(ctx, [[px - H * 0.09, py + H * 0.05], [px - H * 0.05, py - H * 0.07], [px + H * 0.07, py - H * 0.05], [px + H * 0.09, py + H * 0.06]], shade(rock, s > 0 ? 0.15 : -0.2), out, 1.8);
  }
  const headY = torsoCY - H * 0.3;
  poly(ctx, [[cx - H * 0.08, headY + H * 0.06], [cx - H * 0.06, headY - H * 0.05], [cx + H * 0.06, headY - H * 0.05], [cx + H * 0.08, headY + H * 0.06]], shade(rockD, 0.1), out, 1.6);
  glowDot(ctx, cx, headY + H * 0.01, H * 0.06, pal.accent, 0.8);
  ctx.fillStyle = '#ffd9a0';
  ctx.fillRect(cx - H * 0.05, headY, H * 0.035, H * 0.018);
  ctx.fillRect(cx + H * 0.015, headY, H * 0.035, H * 0.018);
  let armFA = 0.35 + Math.sin(p.legPhase + Math.PI) * 0.2 + p.armF * 0.8;
  let armBA = -0.3 + Math.sin(p.legPhase) * 0.2 + p.armB * 0.8;
  if (f === 6) { armFA = -2.5; armBA = -2.3; }
  if (f === 7) { armFA = 1.25; armBA = 1.15; }
  if (f === 8) { armFA = 0.7; armBA = 0.6; }
  for (const [s, aa] of [[-1, armBA], [1, armFA]] as const) {
    const sx = cx + s * H * 0.24, sy = torsoCY - H * 0.1;
    const ex = sx + Math.sin(aa) * H * 0.2;
    const ey = sy + Math.cos(aa) * H * 0.2;
    const hx2 = ex + Math.sin(aa + 0.3) * H * 0.18;
    const hy2 = ey + Math.cos(aa + 0.3) * H * 0.18;
    const col = s < 0 ? shade(rockD, -0.25) : rock;
    limb2(ctx, sx, sy, ex, ey, hx2, hy2, H * 0.08, col, out);
    const fr = H * 0.085;
    poly(ctx, [[hx2 - fr, hy2], [hx2 - fr * 0.5, hy2 - fr * 0.8], [hx2 + fr * 0.6, hy2 - fr * 0.7], [hx2 + fr, hy2 + fr * 0.2], [hx2, hy2 + fr * 0.6]], shade(col, 0.08), out, 1.8);
    ctx.strokeStyle = rgba(hexToRgb(pal.accent), 0.7); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(hx2 - fr * 0.4, hy2); ctx.lineTo(hx2 + fr * 0.3, hy2 - fr * 0.2); ctx.stroke();
  }
  ctx.restore();
  if (f === 7) {
    smashFx(ctx, cx + H * 0.2, gy, H * 0.42, pal.accent);
    ctx.fillStyle = 'rgba(120,90,70,0.4)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.arc(cx + H * 0.2 + (rnd() - 0.5) * H * 0.5, gy - rnd() * H * 0.14, H * 0.03 + rnd() * H * 0.03, 0, 7); ctx.fill();
    }
  }
}

function drawBrute(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.64;
  const gy = ch - 8;
  const cx = cw / 2 + p.lunge * H * 0.12 + (f === 6 ? -H * 0.04 : 0);
  const out = pal.outline;
  const crouch = p.crouch + (p.collapse > 0 ? 0.4 : 0);
  shadowEllipse(ctx, cx - 3, gy + 1, H * 0.34, Math.min(6, H * 0.06), 0.4);
  if (p.collapse >= 1) {
    poly(ctx, [[cx - H * 0.3, gy], [cx - H * 0.22, gy - H * 0.16], [cx + H * 0.1, gy - H * 0.2], [cx + H * 0.34, gy - H * 0.1], [cx + H * 0.3, gy]], mixHex(pal.base, '#1a0e08', 0.35), out, 2);
    blob(ctx, cx + H * 0.3, gy - H * 0.08, H * 0.12, H * 0.09, shade(pal.base, -0.2), out, 1.8);
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath(); ctx.moveTo(cx + H * 0.36, gy - H * 0.04); ctx.lineTo(cx + H * 0.42, gy - H * 0.1); ctx.lineTo(cx + H * 0.4, gy - H * 0.02); ctx.fill();
    glowDot(ctx, cx, gy - H * 0.08, H * 0.16, pal.accent, 0.15);
    return;
  }
  const legH = H * 0.26 * (1 - crouch * 0.35);
  const hipY = gy - legH;
  const bodyCY = hipY - H * 0.16 + p.bob * 0.7;
  const pitch = f === 6 ? -0.1 : f === 7 ? 0.22 : f === 8 ? 0.08 : 0;
  const stride = H * 0.09;
  for (let i = 0; i < 2; i++) {
    const far = i === 0;
    const phase = p.legPhase + (far ? Math.PI : 0);
    const hipX = cx + (far ? -1 : 1) * H * 0.09;
    let footX = hipX + Math.sin(phase) * stride;
    let footY = gy - Math.max(0, Math.sin(phase)) * H * 0.03;
    if (f === 7) { footX = hipX - H * 0.12; footY = gy - H * 0.02; }
    limb2(ctx, hipX, hipY, (hipX + footX) / 2 + (far ? -2 : 2), (hipY + footY) / 2, footX, footY, H * 0.075, far ? shade(pal.dark, -0.3) : pal.dark, out);
    poly(ctx, [[footX - H * 0.05, footY], [footX + H * 0.06, footY], [footX + H * 0.04, footY - H * 0.035], [footX - H * 0.04, footY - H * 0.035]], shade(pal.dark, -0.15), out, 1.4);
  }
  ctx.save();
  ctx.translate(cx, bodyCY);
  ctx.rotate(pitch + p.lean * 0.2);
  ctx.translate(-cx, -bodyCY);
  const torsoPts: [number, number][] = [
    [cx - H * 0.24, bodyCY + H * 0.14], [cx - H * 0.28, bodyCY - H * 0.06],
    [cx - H * 0.16, bodyCY - H * 0.2], [cx + H * 0.1, bodyCY - H * 0.22],
    [cx + H * 0.24, bodyCY - H * 0.08], [cx + H * 0.2, bodyCY + H * 0.14],
  ];
  poly(ctx, torsoPts, pal.base, out, 2.2);
  const tg = ctx.createLinearGradient(cx - H * 0.25, bodyCY - H * 0.2, cx + H * 0.25, bodyCY + H * 0.15);
  tg.addColorStop(0, rgba(hexToRgb(shade(pal.base, -0.4)), 0.6));
  tg.addColorStop(0.65, 'rgba(0,0,0,0)');
  tg.addColorStop(1, rgba(hexToRgb(shade(pal.base, 0.3)), 0.45));
  ctx.fillStyle = tg;
  ctx.beginPath(); torsoPts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); }); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(hexToRgb(pal.accent), 0.85); ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(cx - H * 0.16, bodyCY - H * 0.12); ctx.lineTo(cx - H * 0.06, bodyCY - H * 0.02); ctx.lineTo(cx - H * 0.12, bodyCY + H * 0.1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + H * 0.06, bodyCY - H * 0.16); ctx.lineTo(cx + H * 0.14, bodyCY - H * 0.04); ctx.stroke();
  glowDot(ctx, cx - H * 0.06, bodyCY, H * 0.16, pal.accent, 0.16);
  const armAA = f === 6 ? -0.9 : f === 7 ? 1.5 : f === 8 ? 0.9 : 0.5 + Math.sin(p.legPhase + Math.PI) * 0.25;
  const armAB = f === 6 ? -1.1 : f === 7 ? 1.3 : 0.4 + Math.sin(p.legPhase) * 0.25;
  for (const [s, aa] of [[-1, armAB], [1, armAA]] as const) {
    const sx = cx + s * H * 0.2, sy = bodyCY - H * 0.1;
    const hx2 = sx + Math.sin(aa) * H * 0.3;
    const hy2 = sy + Math.cos(aa) * H * 0.3;
    const col = s < 0 ? shade(pal.base, -0.35) : pal.base;
    limb2(ctx, sx, sy, sx + Math.sin(aa) * H * 0.15, sy + Math.cos(aa) * H * 0.15 - H * 0.02, hx2, hy2, H * 0.07, col, out);
    blob(ctx, hx2, hy2, H * 0.06, H * 0.055, shade(col, -0.1), out, 1.6);
  }
  const headX = cx + H * 0.16 + (f === 6 ? H * 0.06 : 0);
  const headY = bodyCY - H * 0.24 + (f === 6 ? H * 0.1 : 0) + p.headDip;
  const hr = H * 0.17;
  poly(ctx, [[headX - hr, headY - hr * 0.4], [headX - hr * 0.6, headY - hr], [headX + hr * 0.7, headY - hr * 0.9], [headX + hr * 1.15, headY + hr * 0.1], [headX + hr * 0.9, headY + hr * 0.85], [headX - hr * 0.5, headY + hr * 0.9]], shade(pal.base, 0.12), out, 2);
  ctx.fillStyle = '#1a0e08';
  ctx.beginPath(); ctx.ellipse(headX + hr * 0.45, headY - hr * 0.15, hr * 0.16, hr * 0.12, 0, 0, TAU); ctx.fill();
  glowDot(ctx, headX + hr * 0.45, headY - hr * 0.15, hr * 0.4, pal.eye, 0.9);
  ctx.fillStyle = '#e8dcc0';
  for (let i = 0; i < 4; i++) {
    const tx = headX + hr * (0.1 + i * 0.22);
    ctx.beginPath(); ctx.moveTo(tx, headY + hr * 0.55); ctx.lineTo(tx + hr * 0.09, headY + hr * 0.2); ctx.lineTo(tx + hr * 0.18, headY + hr * 0.55); ctx.fill();
  }
  ctx.strokeStyle = rgba(hexToRgb(pal.accent), 0.8); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(headX - hr * 0.6, headY - hr * 0.5); ctx.lineTo(headX - hr * 0.2, headY - hr * 0.2); ctx.stroke();
  ctx.restore();
  if (f === 7) {
    ctx.strokeStyle = 'rgba(255,220,180,0.3)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const yy = gy - H * (0.15 + i * 0.12);
      ctx.beginPath(); ctx.moveTo(cx - H * 0.3 - i * 4, yy); ctx.lineTo(cx - H * 0.55 - i * 6, yy + 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(150,100,70,0.35)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(cx + H * 0.3 + rnd() * H * 0.2, gy - rnd() * H * 0.1, H * 0.03 + rnd() * H * 0.03, 0, 7); ctx.fill(); }
  }
  if (f === 6) {
    glowDot(ctx, cx - H * 0.2, bodyCY - H * 0.2, H * 0.1, pal.accent, 0.3);
  }
}

function drawWolfBase(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number, kind: 'wolf' | 'alpha' | 'hound'): void {
  const gy = ch - 7;
  const out = pal.outline;
  const bodyL = cw * (kind === 'alpha' ? 0.56 : 0.5);
  const bodyH = ch * (kind === 'alpha' ? 0.3 : 0.27);
  const legH = ch * 0.2;
  const collapse = p.collapse;
  const cx = cw / 2 + p.lunge * cw * 0.06;
  const bodyCY = gy - legH - bodyH * 0.55 + p.bob * 0.6 - collapse * bodyH * 0.5;
  const stride = bodyL * 0.16;
  const frontX = cx + bodyL * 0.34, backX = cx - bodyL * 0.34;
  shadowEllipse(ctx, cx - 4, gy + 1, bodyL * 0.42, Math.min(5, ch * 0.04), 0.36);
  const legPhase = p.legPhase;
  const legPairs: [number, number, boolean][] = [
    [backX + bodyL * 0.1, 0, true], [frontX - bodyL * 0.14, Math.PI, true],
    [backX + bodyL * 0.16, Math.PI, false], [frontX - bodyL * 0.08, 0, false],
  ];
  for (const [lx, phOff, far] of legPairs) {
    const phase = legPhase + phOff;
    const sw = Math.sin(phase);
    let footX = lx + sw * stride;
    let footY = gy - Math.max(0, sw) * ch * 0.02;
    if (collapse > 0.5) { footX = lx + (far ? 6 : -6); footY = gy - (1 - collapse) * ch * 0.02; }
    const ax = lx + (far ? 3 : 0), ay = bodyCY + bodyH * 0.25 + (far ? 2 : 0);
    const col = far ? shade(pal.base, -0.4) : pal.base;
    limb2(ctx, ax, ay, (ax + footX) / 2 + (far ? -2 : 2), (ay + footY) / 2, footX, footY, ch * 0.045, col, out);
    blob(ctx, footX + 1, footY - 1, ch * 0.028, ch * 0.018, shade(col, -0.3), out, 1.1);
  }
  const tailWag = Math.sin(legPhase) * bodyL * 0.05;
  ctx.beginPath();
  ctx.moveTo(backX, bodyCY - bodyH * 0.15);
  ctx.quadraticCurveTo(backX - bodyL * 0.22, bodyCY - bodyH * 0.4 + tailWag * 0.5, backX - bodyL * 0.3, bodyCY - bodyH * 0.15 + tailWag + collapse * bodyH * 0.4);
  ctx.strokeStyle = out; ctx.lineWidth = ch * 0.05; ctx.stroke();
  ctx.strokeStyle = shade(pal.base, -0.1); ctx.lineWidth = ch * 0.036; ctx.stroke();
  if (kind === 'alpha') {
    ctx.strokeStyle = shade(pal.base, 0.25); ctx.lineWidth = ch * 0.02;
    ctx.beginPath(); ctx.moveTo(backX - bodyL * 0.18, bodyCY - bodyH * 0.3 + tailWag * 0.6); ctx.lineTo(backX - bodyL * 0.3, bodyCY - bodyH * 0.15 + tailWag + collapse * bodyH * 0.4); ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(backX - bodyL * 0.06, bodyCY - bodyH * 0.3);
  ctx.quadraticCurveTo(cx - bodyL * 0.1, bodyCY - bodyH * 0.52, frontX - bodyL * 0.16, bodyCY - bodyH * 0.42);
  ctx.quadraticCurveTo(frontX + bodyL * 0.06, bodyCY - bodyH * 0.3, frontX + bodyL * 0.02, bodyCY + bodyH * 0.1);
  ctx.quadraticCurveTo(cx, bodyCY + bodyH * 0.42, backX + bodyL * 0.04, bodyCY + bodyH * 0.3);
  ctx.quadraticCurveTo(backX - bodyL * 0.1, bodyCY + bodyH * 0.2, backX - bodyL * 0.06, bodyCY - bodyH * 0.3);
  ctx.closePath();
  const bg = ctx.createLinearGradient(0, bodyCY - bodyH * 0.5, 0, bodyCY + bodyH * 0.4);
  bg.addColorStop(0, shade(pal.base, 0.24));
  bg.addColorStop(0.55, pal.base);
  bg.addColorStop(1, shade(pal.base, -0.32));
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 2; ctx.stroke();
  if (kind === 'hound') {
    ctx.strokeStyle = rgba(hexToRgb(pal.accent), 0.9); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx - bodyL * 0.2, bodyCY - bodyH * 0.2); ctx.lineTo(cx - bodyL * 0.08, bodyCY); ctx.lineTo(cx - bodyL * 0.14, bodyCY + bodyH * 0.25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + bodyL * 0.06, bodyCY - bodyH * 0.3); ctx.lineTo(cx + bodyL * 0.16, bodyCY - bodyH * 0.05); ctx.lineTo(cx + bodyL * 0.1, bodyCY + bodyH * 0.2); ctx.stroke();
    glowDot(ctx, cx, bodyCY, bodyL * 0.3, pal.accent, 0.12);
  }
  if (kind === 'alpha') {
    ctx.fillStyle = shade(pal.base, 0.35);
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const sx2 = backX + (frontX - backX) * t * 0.8;
      const sy2 = bodyCY - bodyH * (0.42 + Math.sin(t * Math.PI) * 0.1);
      ctx.beginPath(); ctx.moveTo(sx2 - bodyL * 0.03, sy2 + bodyH * 0.1); ctx.lineTo(sx2, sy2 - bodyH * 0.22); ctx.lineTo(sx2 + bodyL * 0.03, sy2 + bodyH * 0.1); ctx.fill();
    }
  }
  ctx.strokeStyle = rgba(hexToRgb(shade(pal.base, -0.35)), 0.6); ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    const fx = backX + bodyL * 0.1 + i * bodyL * 0.14;
    ctx.beginPath(); ctx.moveTo(fx, bodyCY + bodyH * 0.1); ctx.quadraticCurveTo(fx + 2, bodyCY + bodyH * 0.22, fx - 1, bodyCY + bodyH * 0.3); ctx.stroke();
  }
  const headX = frontX + bodyL * 0.2, headY = bodyCY - bodyH * 0.5 + (f === 7 ? bodyH * 0.1 : 0) + collapse * bodyH * 0.5;
  const hr = ch * (kind === 'alpha' ? 0.115 : 0.1);
  if (kind === 'alpha') {
    ctx.fillStyle = shade(pal.base, 0.4);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.6 + (i / 6) * Math.PI * 0.9;
      const mx = frontX - bodyL * 0.1 + Math.cos(a) * hr * 1.5;
      const my = headY + hr * 0.6 + Math.sin(a) * hr * 1.4;
      ctx.beginPath(); ctx.moveTo(frontX - bodyL * 0.12, headY + hr * 0.6); ctx.lineTo(mx, my); ctx.lineTo(frontX - bodyL * 0.06 + Math.cos(a + 0.3) * hr * 0.4, headY + hr * 0.6 + Math.sin(a + 0.3) * hr * 0.4); ctx.fill();
    }
    ctx.strokeStyle = '#6a737d'; ctx.lineWidth = ch * 0.03;
    ctx.beginPath(); ctx.arc(frontX - bodyL * 0.08, headY + hr * 0.9, hr * 1.15, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    ctx.fillStyle = '#8a939d';
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * 0.3 + i * Math.PI * 0.2;
      const px = frontX - bodyL * 0.08 + Math.cos(a) * hr * 1.15;
      const py = headY + hr * 0.9 + Math.sin(a) * hr * 1.15;
      poly(ctx, [[px - 2, py], [px, py + 5], [px + 2, py]], '#8a939d', out, 1);
    }
  }
  ctx.beginPath();
  ctx.moveTo(headX - hr * 1.1, headY - hr * 0.4);
  ctx.quadraticCurveTo(headX - hr * 0.9, headY - hr * 1.15, headX + hr * 0.1, headY - hr * 0.95);
  ctx.quadraticCurveTo(headX + hr * 1.3, headY - hr * 0.5, headX + hr * 1.75, headY + hr * 0.15);
  ctx.lineTo(headX + hr * 1.6, headY + hr * 0.45);
  ctx.quadraticCurveTo(headX + hr * 0.6, headY + hr * 0.55, headX + hr * 0.2, headY + hr * 0.75);
  ctx.quadraticCurveTo(headX - hr * 0.8, headY + hr * 0.8, headX - hr * 1.1, headY - hr * 0.4);
  ctx.closePath();
  const hg = ctx.createLinearGradient(headX - hr, headY - hr, headX + hr, headY + hr);
  hg.addColorStop(0, shade(pal.base, 0.2)); hg.addColorStop(1, shade(pal.base, -0.25));
  ctx.fillStyle = hg; ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 1.8; ctx.stroke();
  for (const s of [-1, 1]) {
    const ex = headX - hr * 0.5 + s * hr * 0.45;
    ctx.beginPath();
    ctx.moveTo(ex - hr * 0.28, headY - hr * 0.75);
    ctx.lineTo(ex + s * hr * 0.1, headY - hr * 1.7);
    ctx.lineTo(ex + hr * 0.3, headY - hr * 0.6);
    ctx.closePath();
    ctx.fillStyle = s < 0 ? shade(pal.base, -0.3) : pal.base; ctx.fill();
    ctx.strokeStyle = out; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.ellipse(headX + hr * 0.35, headY - hr * 0.15, hr * 0.22, hr * 0.18, 0.2, 0, TAU); ctx.fill();
  glowDot(ctx, headX + hr * 0.35, headY - hr * 0.12, hr * 0.5, pal.eye, 0.9);
  ctx.fillStyle = pal.eye;
  ctx.beginPath(); ctx.arc(headX + hr * 0.38, headY - hr * 0.12, hr * 0.09, 0, 7); ctx.fill();
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.arc(headX + hr * 1.68, headY + hr * 0.22, hr * 0.16, 0, 7); ctx.fill();
  if (f === 7 || collapse > 0) {
    ctx.beginPath();
    ctx.moveTo(headX + hr * 0.3, headY + hr * 0.45);
    ctx.quadraticCurveTo(headX + hr * 1.1, headY + hr * (collapse > 0 ? 0.5 : 0.9), headX + hr * 1.6, headY + hr * 0.42);
    ctx.strokeStyle = '#14100c'; ctx.lineWidth = 1.6; ctx.stroke();
    if (collapse === 0) {
      ctx.fillStyle = '#e8e4d8';
      ctx.beginPath(); ctx.moveTo(headX + hr * 0.7, headY + hr * 0.45); ctx.lineTo(headX + hr * 0.82, headY + hr * 0.85); ctx.lineTo(headX + hr * 0.95, headY + hr * 0.45); ctx.fill();
      ctx.beginPath(); ctx.moveTo(headX + hr * 1.25, headY + hr * 0.42); ctx.lineTo(headX + hr * 1.35, headY + hr * 0.78); ctx.lineTo(headX + hr * 1.45, headY + hr * 0.4); ctx.fill();
    }
  }
  if (kind === 'hound' && f === 7) {
    const mx = headX + hr * 1.8, my = headY + hr * 0.35;
    glowDot(ctx, mx + hr, my, hr * 2.2, pal.accent, 0.5);
    ctx.beginPath();
    ctx.moveTo(mx, my - hr * 0.3);
    ctx.lineTo(mx + hr * 2.6, my - hr * 0.9);
    ctx.lineTo(mx + hr * 2.4, my + hr * 0.8);
    ctx.lineTo(mx, my + hr * 0.3);
    ctx.closePath();
    const fg2 = ctx.createLinearGradient(mx, my, mx + hr * 2.6, my);
    fg2.addColorStop(0, '#ffd23c'); fg2.addColorStop(0.5, '#ff6a1c'); fg2.addColorStop(1, 'rgba(163,75,18,0)');
    ctx.fillStyle = fg2; ctx.fill();
    ctx.fillStyle = 'rgba(255,210,60,0.8)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(mx + hr * (0.8 + rnd() * 1.8), my + (rnd() - 0.5) * hr * 1.4, 1.3, 0, 7); ctx.fill(); }
  }
  if (f === 7 && kind !== 'hound') slashArcs(ctx, headX + hr * 1.4, headY, hr * 2, 2);
}

function drawWolf(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  drawWolfBase(ctx, pal, p, cw, ch, rnd, f, 'wolf');
}
function drawWolfAlpha(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  drawWolfBase(ctx, pal, p, cw, ch, rnd, f, 'alpha');
}
function drawMagmaHound(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  drawWolfBase(ctx, pal, p, cw, ch, rnd, f, 'hound');
}

function drawBoar(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const gy = ch - 7;
  const out = pal.outline;
  const bodyL = cw * 0.52;
  const bodyH = ch * 0.3;
  const legH = ch * 0.16;
  const collapse = p.collapse;
  const cx = cw / 2 + p.lunge * cw * 0.08;
  const pitch = f === 6 ? -0.14 : f === 7 ? 0.16 : f === 8 ? 0.06 : 0;
  const bodyCY = gy - legH - bodyH * 0.5 + p.bob * 0.5 - collapse * bodyH * 0.45;
  shadowEllipse(ctx, cx - 4, gy + 1, bodyL * 0.44, Math.min(5, ch * 0.042), 0.4);
  const stride = bodyL * 0.14;
  const frontX = cx + bodyL * 0.36, backX = cx - bodyL * 0.36;
  const legPairs: [number, number, boolean][] = [
    [backX + bodyL * 0.12, 0, true], [frontX - bodyL * 0.16, Math.PI, true],
    [backX + bodyL * 0.18, Math.PI, false], [frontX - bodyL * 0.1, 0, false],
  ];
  for (const [lx, phOff, far] of legPairs) {
    const phase = p.legPhase + phOff;
    const sw = Math.sin(phase);
    let footX = lx + sw * stride;
    let footY = gy - Math.max(0, sw) * ch * 0.015;
    if (collapse > 0.5) { footX = lx + (far ? 6 : -6); }
    const ax = lx + (far ? 3 : 0), ay = bodyCY + bodyH * 0.3;
    limb2(ctx, ax, ay, (ax + footX) / 2, (ay + footY) / 2, footX, footY, ch * 0.05, far ? shade(pal.dark, -0.3) : pal.dark, out);
    poly(ctx, [[footX - ch * 0.025, footY], [footX + ch * 0.03, footY], [footX + ch * 0.02, footY - ch * 0.025], [footX - ch * 0.02, footY - ch * 0.02]], '#241a10', out, 1);
  }
  ctx.save();
  ctx.translate(cx, bodyCY);
  ctx.rotate(pitch + p.lean * 0.15);
  ctx.translate(-cx, -bodyCY);
  ctx.beginPath();
  ctx.moveTo(backX - bodyL * 0.04, bodyCY - bodyH * 0.25);
  ctx.quadraticCurveTo(cx - bodyL * 0.05, bodyCY - bodyH * 0.62, frontX - bodyL * 0.1, bodyCY - bodyH * 0.5);
  ctx.quadraticCurveTo(frontX + bodyL * 0.1, bodyCY - bodyH * 0.35, frontX + bodyL * 0.06, bodyCY + bodyH * 0.15);
  ctx.quadraticCurveTo(cx, bodyCY + bodyH * 0.5, backX, bodyCY + bodyH * 0.35);
  ctx.quadraticCurveTo(backX - bodyL * 0.08, bodyCY + bodyH * 0.1, backX - bodyL * 0.04, bodyCY - bodyH * 0.25);
  ctx.closePath();
  const bg = ctx.createLinearGradient(0, bodyCY - bodyH * 0.6, 0, bodyCY + bodyH * 0.4);
  bg.addColorStop(0, shade(pal.base, 0.22));
  bg.addColorStop(0.55, pal.base);
  bg.addColorStop(1, shade(pal.base, -0.35));
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = shade(pal.dark, -0.1);
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const mx = backX + (frontX * 0.7 - backX) * t;
    const my = bodyCY - bodyH * (0.4 + Math.sin(t * Math.PI) * 0.18);
    ctx.beginPath(); ctx.moveTo(mx - bodyL * 0.03, my + bodyH * 0.14); ctx.lineTo(mx + bodyL * 0.01, my - bodyH * 0.2); ctx.lineTo(mx + bodyL * 0.04, my + bodyH * 0.14); ctx.fill();
  }
  ctx.strokeStyle = rgba(hexToRgb(shade(pal.base, -0.4)), 0.7); ctx.lineWidth = 1.3;
  for (let i = 0; i < 5; i++) {
    const fx = backX + bodyL * 0.08 + i * bodyL * 0.12;
    ctx.beginPath(); ctx.moveTo(fx, bodyCY + bodyH * 0.05); ctx.quadraticCurveTo(fx + 2, bodyCY + bodyH * 0.2, fx, bodyCY + bodyH * 0.34); ctx.stroke();
  }
  const headX = frontX + bodyL * 0.18, headY = bodyCY + bodyH * (f === 6 ? 0.28 : 0.05) + collapse * bodyH * 0.4;
  const hr = ch * 0.13;
  ctx.beginPath();
  ctx.moveTo(headX - hr * 0.9, headY - hr * 0.7);
  ctx.quadraticCurveTo(headX + hr * 0.4, headY - hr * 1.0, headX + hr * 0.9, headY - hr * 0.3);
  ctx.quadraticCurveTo(headX + hr * 1.5, headY + hr * 0.35, headX + hr * 1.35, headY + hr * 0.85);
  ctx.quadraticCurveTo(headX + hr * 0.4, headY + hr * 1.1, headX - hr * 0.7, headY + hr * 0.7);
  ctx.closePath();
  const hg = ctx.createLinearGradient(headX, headY - hr, headX, headY + hr);
  hg.addColorStop(0, shade(pal.base, 0.18)); hg.addColorStop(1, shade(pal.base, -0.3));
  ctx.fillStyle = hg; ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 1.8; ctx.stroke();
  blob(ctx, headX + hr * 1.25, headY + hr * 0.5, hr * 0.34, hr * 0.3, shade(pal.base, -0.15), out, 1.4);
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.arc(headX + hr * 1.2, headY + hr * 0.44, hr * 0.07, 0, 7); ctx.arc(headX + hr * 1.36, headY + hr * 0.5, hr * 0.07, 0, 7); ctx.fill();
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.ellipse(headX + hr * 0.45, headY - hr * 0.15, hr * 0.14, hr * 0.12, 0.2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#241a10';
  ctx.beginPath(); ctx.arc(headX + hr * 0.47, headY - hr * 0.15, hr * 0.06, 0, 7); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(headX - hr * 0.5, headY - hr * 0.65);
  ctx.quadraticCurveTo(headX - hr * 0.75, headY - hr * 1.2, headX - hr * 0.15, headY - hr * 1.05);
  ctx.closePath();
  ctx.fillStyle = shade(pal.dark, 0.1); ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = hr * 0.16;
  ctx.beginPath();
  ctx.moveTo(headX + hr * 1.0, headY + hr * 0.8);
  ctx.quadraticCurveTo(headX + hr * 1.35, headY + hr * 0.5, headX + hr * 1.2, headY + hr * 0.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(headX + hr * 0.7, headY + hr * 0.85);
  ctx.quadraticCurveTo(headX + hr * 1.0, headY + hr * 0.6, headX + hr * 0.9, headY + hr * 0.25);
  ctx.stroke();
  if (f === 7) {
    ctx.strokeStyle = 'rgba(255,220,180,0.3)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const yy = bodyCY + (rnd() - 0.5) * bodyH;
      ctx.beginPath(); ctx.moveTo(backX - bodyL * 0.2 - i * 5, yy); ctx.lineTo(backX - bodyL * 0.45 - i * 7, yy + 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(150,120,90,0.35)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(backX - bodyL * 0.3 + rnd() * bodyL * 0.2, gy - rnd() * ch * 0.08, ch * 0.025 + rnd() * ch * 0.025, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

function drawCrawler(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.5;
  const gy = ch - 6;
  const out = pal.outline;
  const cx = cw / 2 + p.lunge * H * 0.14;
  const bob = Math.sin(p.legPhase * 2) * H * 0.03 + p.bob * 0.4;
  const bodyY = gy - H * 0.26 + bob - (p.collapse > 0 ? H * 0.1 : 0);
  shadowEllipse(ctx, cx - 2, gy + 1, H * 0.36, Math.min(4, H * 0.05), 0.32);
  if (p.collapse >= 1) {
    blob(ctx, cx, gy - H * 0.1, H * 0.3, H * 0.12, shade(pal.base, -0.2), out, 1.8);
    blob(ctx, cx, gy - H * 0.14, H * 0.24, H * 0.07, shade(pal.base, 0.25), null, 0);
    ctx.strokeStyle = out; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const lx = cx - H * 0.18 + i * H * 0.12;
      ctx.beginPath(); ctx.moveTo(lx, gy - H * 0.14); ctx.lineTo(lx + (rnd() - 0.5) * H * 0.1, gy - H * 0.34 - rnd() * H * 0.06); ctx.stroke();
    }
    return;
  }
  const legAnchors = [-0.2, -0.05, 0.1];
  for (let s = -1; s <= 1; s += 2) {
    for (let i = 0; i < 3; i++) {
      const ax = cx + legAnchors[i] * H * 1.6;
      const ay = bodyY + H * 0.1;
      const phase = p.legPhase + i * 2.1 + (s > 0 ? Math.PI : 0);
      const sw = Math.sin(phase);
      const footX = ax + s * H * (0.22 + i * 0.03) + sw * H * 0.05;
      const footY = gy - Math.max(0, sw) * H * 0.05;
      const kneeX = ax + s * H * 0.14;
      const kneeY = ay - H * 0.08;
      const col = s < 0 ? shade(pal.dark, -0.2) : mixHex(pal.base, pal.dark, 0.45);
      limb2(ctx, ax, ay, kneeX, kneeY, footX, footY, H * 0.035, col, out);
    }
  }
  ctx.beginPath();
  ctx.ellipse(cx, bodyY, H * 0.32, H * 0.19, 0, 0, TAU);
  const bg = ctx.createLinearGradient(0, bodyY - H * 0.2, 0, bodyY + H * 0.2);
  bg.addColorStop(0, shade(pal.base, 0.25));
  bg.addColorStop(0.6, pal.base);
  bg.addColorStop(1, shade(pal.base, -0.35));
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = shade(pal.dark, -0.15);
  for (let i = 0; i < 4; i++) {
    const tx = cx - H * 0.2 + i * H * 0.13;
    ctx.beginPath(); ctx.moveTo(tx - H * 0.03, bodyY - H * 0.12); ctx.lineTo(tx, bodyY - H * 0.3 - (f === 6 ? H * 0.05 : 0)); ctx.lineTo(tx + H * 0.03, bodyY - H * 0.12); ctx.fill();
  }
  ctx.strokeStyle = rgba(hexToRgb(pal.dark), 0.6); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(cx - H * 0.2, bodyY + H * 0.02); ctx.quadraticCurveTo(cx, bodyY + H * 0.1, cx + H * 0.2, bodyY + H * 0.02); ctx.stroke();
  const headX = cx + H * 0.3, headY = bodyY + H * 0.04;
  blob(ctx, headX, headY, H * 0.11, H * 0.09, shade(pal.base, -0.1), out, 1.6);
  const mand = f === 7 ? H * 0.12 : H * 0.07;
  ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(headX + H * 0.08, headY - H * 0.03); ctx.quadraticCurveTo(headX + H * 0.16, headY - mand, headX + H * 0.2, headY - mand * 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(headX + H * 0.08, headY + H * 0.03); ctx.quadraticCurveTo(headX + H * 0.16, headY + mand, headX + H * 0.2, headY + mand * 0.6); ctx.stroke();
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.arc(headX + H * 0.03, headY - H * 0.02, H * 0.02, 0, 7); ctx.fill();
  ctx.fillStyle = pal.eye;
  ctx.beginPath(); ctx.arc(headX + H * 0.035, headY - H * 0.02, H * 0.011, 0, 7); ctx.fill();
  if (f === 7) slashArcs(ctx, headX + H * 0.2, headY, H * 0.2, 2);
}

function drawToad(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number, id: string): void {
  const srnd = mulberry32(hashStr(id + ':stable'));
  const H = ch * 0.58;
  const gy = ch - 7;
  const out = pal.outline;
  const cx = cw / 2;
  const inflate = f === 6 ? 1 : f === 7 ? 0.25 : 0.12 + Math.sin(p.t * TAU) * 0.05;
  const squat = p.crouch * 0.3 + (p.collapse > 0 ? 0.35 : 0);
  const bodyY = gy - H * 0.26 * (1 - squat) + p.bob * 0.3;
  const bodyRx = H * 0.38, bodyRy = H * 0.26 * (1 - squat * 0.4);
  shadowEllipse(ctx, cx - 2, gy + 1, bodyRx * 0.9, Math.min(5, H * 0.05), 0.36);
  for (const s of [-1, 1]) {
    const fx = cx + s * bodyRx * 0.85;
    blob(ctx, fx, bodyY + bodyRy * 0.45, H * 0.11, H * 0.15, shade(pal.base, s > 0 ? 0.1 : -0.25), out, 1.8, s * 0.3);
    ctx.beginPath();
    ctx.moveTo(fx, bodyY + bodyRy * 0.55);
    ctx.quadraticCurveTo(fx + s * H * 0.06, gy - H * 0.06, cx + s * bodyRx * 0.45, gy - H * 0.01);
    ctx.strokeStyle = out; ctx.lineWidth = H * 0.05; ctx.stroke();
    ctx.strokeStyle = shade(pal.base, -0.15); ctx.lineWidth = H * 0.036; ctx.stroke();
    for (let t = 0; t < 3; t++) {
      blob(ctx, cx + s * bodyRx * (0.32 + t * 0.08), gy - H * 0.015, H * 0.022, H * 0.014, shade(pal.base, -0.1), out, 1);
    }
  }
  for (const s of [-1, 1]) {
    limb(ctx, cx + s * H * 0.12, bodyY + bodyRy * 0.5, cx + s * H * 0.16, gy - H * 0.02, H * 0.04, H * 0.03, shade(pal.base, -0.1), out, 1.4);
    for (let t = 0; t < 3; t++) {
      blob(ctx, cx + s * (H * 0.14 + t * H * 0.025), gy - H * 0.015, H * 0.016, H * 0.011, shade(pal.base, -0.05), out, 0.9);
    }
  }
  const bg = ctx.createLinearGradient(0, bodyY - bodyRy, 0, bodyY + bodyRy);
  bg.addColorStop(0, shade(pal.base, 0.28));
  bg.addColorStop(0.55, pal.base);
  bg.addColorStop(1, shade(pal.base, -0.3));
  ctx.beginPath();
  ctx.ellipse(cx, bodyY, bodyRx, bodyRy, 0, 0, TAU);
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 2; ctx.stroke();
  blob(ctx, cx, bodyY + bodyRy * 0.45, bodyRx * 0.62, bodyRy * 0.42, shade(pal.base, 0.3), null, 0);
  ctx.fillStyle = rgba(hexToRgb(pal.dark), 0.55);
  for (let i = 0; i < 9; i++) {
    const wx = cx + (srnd() - 0.5) * bodyRx * 1.5;
    const wy = bodyY - bodyRy * 0.2 + (srnd() - 0.5) * bodyRy * 1.1;
    ctx.beginPath(); ctx.arc(wx, wy, H * 0.014 + srnd() * H * 0.014, 0, 7); ctx.fill();
  }
  const sacR = H * 0.13 * inflate + H * 0.03;
  if (inflate > 0.2) {
    const sacY = bodyY - bodyRy * 0.15;
    const sg = ctx.createRadialGradient(cx, sacY + sacR * 0.3, sacR * 0.2, cx, sacY, sacR);
    sg.addColorStop(0, shade(pal.base, 0.45));
    sg.addColorStop(1, shade(pal.base, 0.05));
    blob(ctx, cx, sacY, sacR, sacR * 0.85, sg, outOf(pal.base), 1.6);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.ellipse(cx - sacR * 0.35, sacY - sacR * 0.3, sacR * 0.18, sacR * 0.1, -0.5, 0, TAU); ctx.fill();
  }
  const headY = bodyY - bodyRy * 0.75 - (f === 6 ? H * 0.03 : 0);
  for (const s of [-1, 1]) {
    const ex = cx + s * H * 0.14;
    blob(ctx, ex, headY - H * 0.06, H * 0.065, H * 0.07, shade(pal.base, 0.15), out, 1.6);
    ctx.fillStyle = '#d8b23c';
    ctx.beginPath(); ctx.ellipse(ex, headY - H * 0.07, H * 0.042, H * 0.05, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#14100c';
    ctx.beginPath(); ctx.ellipse(ex, headY - H * 0.07, H * 0.014, H * 0.042, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.arc(ex - H * 0.015, headY - H * 0.1, H * 0.012, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#1c2414'; ctx.lineWidth = 2;
  ctx.beginPath();
  if (f === 7) {
    ctx.moveTo(cx - H * 0.2, bodyY - bodyRy * 0.32);
    ctx.quadraticCurveTo(cx, bodyY - bodyRy * 0.05, cx + H * 0.2, bodyY - bodyRy * 0.32);
    ctx.quadraticCurveTo(cx, bodyY + bodyRy * 0.25, cx - H * 0.2, bodyY - bodyRy * 0.32);
    ctx.fillStyle = '#241a10'; ctx.fill();
  } else {
    ctx.moveTo(cx - H * 0.22, bodyY - bodyRy * 0.3);
    ctx.quadraticCurveTo(cx, bodyY - bodyRy * 0.12, cx + H * 0.22, bodyY - bodyRy * 0.3);
  }
  ctx.stroke();
  ctx.fillStyle = '#1c2414';
  ctx.beginPath(); ctx.arc(cx - H * 0.05, headY + H * 0.02, H * 0.012, 0, 7); ctx.arc(cx + H * 0.05, headY + H * 0.02, H * 0.012, 0, 7); ctx.fill();
  if (f === 7) {
    const bx = cx + H * 0.3, by = bodyY - bodyRy * 0.2;
    glowDot(ctx, bx, by, H * 0.1, '#a8d84a', 0.5);
    blob(ctx, bx, by, H * 0.045, H * 0.04, '#b8e05a', outOf('#5a7a2a'), 1.3);
    ctx.fillStyle = 'rgba(184,224,90,0.6)';
    ctx.beginPath(); ctx.arc(bx - H * 0.08, by + H * 0.03, H * 0.02, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(bx - H * 0.14, by + H * 0.05, H * 0.012, 0, 7); ctx.fill();
  }
  if (p.collapse >= 1) {
    ctx.fillStyle = rgba(hexToRgb(pal.deep), 0.3);
    ctx.beginPath(); ctx.ellipse(cx, gy - H * 0.04, bodyRx * 0.8, H * 0.05, 0, 0, TAU); ctx.fill();
  }
}

function drawLeech(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.62;
  const gy = ch - 6;
  const out = pal.outline;
  const cx = cw / 2 + p.lunge * H * 0.1;
  const n = 7;
  const segs: [number, number, number][] = [];
  const headRear = f === 6 ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = cx - H * 0.34 + t * H * 0.62;
    const wave = Math.sin(p.legPhase * 1.5 - t * 4.2) * H * 0.05;
    let y = gy - H * 0.16 + wave;
    if (i === n - 1) y -= headRear * H * 0.16;
    const r = H * (0.13 - t * 0.07);
    segs.push([x, y, r]);
  }
  shadowEllipse(ctx, cx - 2, gy + 1, H * 0.4, Math.min(4, H * 0.045), 0.3);
  ctx.fillStyle = rgba(hexToRgb(pal.dark), 0.25);
  ctx.beginPath(); ctx.ellipse(cx, gy, H * 0.36, H * 0.04, 0, 0, TAU); ctx.fill();
  for (let i = n - 1; i >= 1; i--) {
    const [x, y, r] = segs[i];
    const g = ctx.createLinearGradient(x, y - r, x, y + r);
    g.addColorStop(0, shade(pal.base, 0.25));
    g.addColorStop(0.6, pal.base);
    g.addColorStop(1, shade(pal.base, -0.35));
    blob(ctx, x, y, r, r * 0.88, g, out, 1.6);
    ctx.strokeStyle = rgba(hexToRgb(pal.dark), 0.7); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x + r * 0.4, y, r * 0.7, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.45, r * 0.3, r * 0.14, -0.4, 0, TAU); ctx.fill();
  }
  const [hx, hy, hr] = segs[n - 1];
  const mouthR = hr * (f === 7 ? 1.15 : 0.85);
  blob(ctx, hx + hr * 0.3, hy, mouthR, mouthR * 0.9, '#2a1420', out, 1.6);
  ctx.fillStyle = '#e8e0d0';
  const teeth = 8;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const tx = hx + hr * 0.3 + Math.cos(a) * mouthR * 0.85;
    const ty = hy + Math.sin(a) * mouthR * 0.8;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + Math.cos(a) * hr * 0.28, ty + Math.sin(a) * hr * 0.28);
    ctx.lineTo(tx + Math.cos(a + 0.5) * hr * 0.1, ty + Math.sin(a + 0.5) * hr * 0.1);
    ctx.fill();
  }
  glowDot(ctx, hx + hr * 0.3, hy, mouthR * 0.7, '#ff5a6a', f === 7 ? 0.5 : 0.2);
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.arc(hx + hr * 0.05, hy - hr * 0.5, hr * 0.09, 0, 7); ctx.arc(hx + hr * 0.55, hy - hr * 0.5, hr * 0.09, 0, 7); ctx.fill();
  if (f === 7) slashArcs(ctx, hx + hr, hy, hr * 1.6, 2);
  if (p.collapse >= 1) {
    ctx.fillStyle = rgba(hexToRgb(pal.deep), 0.4);
    ctx.beginPath(); ctx.ellipse(cx, gy - H * 0.03, H * 0.3, H * 0.04, 0, 0, TAU); ctx.fill();
  }
}

function drawWraith(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.68;
  const gy = ch - 7;
  const cx = cw / 2 + p.lunge * H * 0.08;
  const floatY = gy - H * 0.14 + p.bob * 1.2 + Math.sin(p.t * TAU) * H * 0.025 - (p.collapse > 0 ? p.collapse * H * 0.06 : 0);
  const dissolve = p.collapse;
  shadowEllipse(ctx, cx - 2, gy + 1, H * 0.2, Math.min(4, H * 0.035), 0.22 * (1 - dissolve * 0.6));
  ctx.save();
  ctx.globalAlpha = 0.88 - dissolve * 0.55;
  glowDot(ctx, cx, floatY - H * 0.4, H * 0.4, pal.base, 0.16);
  const hemY = floatY - dissolve * H * 0.1;
  const topY = floatY - H * 0.66;
  ctx.beginPath();
  ctx.moveTo(cx - H * 0.1, topY + H * 0.1);
  ctx.quadraticCurveTo(cx - H * 0.06, topY - H * 0.06, cx, topY - H * 0.08);
  ctx.quadraticCurveTo(cx + H * 0.06, topY - H * 0.06, cx + H * 0.1, topY + H * 0.1);
  ctx.quadraticCurveTo(cx + H * 0.2, topY + H * 0.16, cx + H * 0.17, floatY - H * 0.3);
  ctx.quadraticCurveTo(cx + H * 0.15, hemY - H * 0.1, cx + H * 0.13, hemY);
  const hemN = 5;
  for (let i = 0; i <= hemN; i++) {
    const t = i / hemN;
    const hxp = cx + H * 0.13 - t * H * 0.26;
    const hang = (i % 2 === 0 ? H * 0.05 : H * 0.015) + Math.sin(p.t * TAU + i * 1.7) * H * 0.02;
    ctx.lineTo(hxp, hemY + hang * (1 - dissolve * 0.7));
  }
  ctx.quadraticCurveTo(cx - H * 0.15, hemY - H * 0.1, cx - H * 0.17, floatY - H * 0.3);
  ctx.quadraticCurveTo(cx - H * 0.2, topY + H * 0.16, cx - H * 0.1, topY + H * 0.1);
  ctx.closePath();
  const bg = ctx.createLinearGradient(0, topY, 0, hemY + H * 0.06);
  bg.addColorStop(0, rgba(hexToRgb(pal.deep), 0.95));
  bg.addColorStop(0.45, rgba(hexToRgb(pal.base), 0.75));
  bg.addColorStop(1, rgba(hexToRgb(pal.base), 0.12));
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = rgba(hexToRgb(shade(pal.base, 0.35)), 0.55); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(pal.deep), 0.5); ctx.lineWidth = 1.1;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * H * 0.06, topY + H * 0.2);
    ctx.quadraticCurveTo(cx + i * H * 0.09, floatY - H * 0.25, cx + i * H * 0.07, hemY - H * 0.02);
    ctx.stroke();
  }
  const faceY = topY + H * 0.06;
  blob(ctx, cx, faceY, H * 0.075, H * 0.09, 'rgba(8,12,20,0.92)', null, 0);
  glowDot(ctx, cx - H * 0.03, faceY, H * 0.045, pal.eye, 0.9);
  glowDot(ctx, cx + H * 0.03, faceY, H * 0.045, pal.eye, 0.9);
  ctx.fillStyle = pal.eye;
  ctx.beginPath(); ctx.arc(cx - H * 0.03, faceY, H * 0.014, 0, 7); ctx.arc(cx + H * 0.03, faceY, H * 0.014, 0, 7); ctx.fill();
  let handL: [number, number] = [cx - H * 0.19, floatY - H * 0.18];
  let handR: [number, number] = [cx + H * 0.19, floatY - H * 0.18];
  if (f === 6) { handL = [cx - H * 0.08, floatY - H * 0.3]; handR = [cx + H * 0.08, floatY - H * 0.3]; }
  if (f === 7) { handL = [cx - H * 0.1, floatY - H * 0.02]; handR = [cx + H * 0.22, floatY - H * 0.08]; }
  if (f === 8) { handL = [cx - H * 0.14, floatY - H * 0.12]; handR = [cx + H * 0.16, floatY - H * 0.12]; }
  for (const [hxx, hyy, s] of [[handL[0], handL[1], -1], [handR[0], handR[1], 1]] as const) {
    const sx2 = cx + s * H * 0.13, sy2 = topY + H * 0.2;
    limb2(ctx, sx2, sy2, (sx2 + hxx) / 2 + s * H * 0.03, (sy2 + hyy) / 2, hxx, hyy, H * 0.035, rgba(hexToRgb(pal.deep), 0.85), null);
    ctx.strokeStyle = 'rgba(207,234,255,0.75)'; ctx.lineWidth = 1.3;
    for (let t = -1; t <= 1; t++) {
      ctx.beginPath();
      ctx.moveTo(hxx, hyy);
      ctx.lineTo(hxx + t * H * 0.02 + s * H * 0.015, hyy + H * 0.045);
      ctx.stroke();
    }
  }
  if (f === 6) glowDot(ctx, cx, floatY - H * 0.3, H * 0.09, '#7ab6ff', 0.6);
  if (f === 7) {
    ctx.strokeStyle = 'rgba(122,182,255,0.6)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const a = -0.8 + i * 0.4;
      ctx.beginPath();
      ctx.moveTo(cx + H * 0.1, floatY - H * 0.06);
      ctx.lineTo(cx + H * 0.1 + Math.cos(a) * H * 0.2, floatY - H * 0.06 + Math.sin(a) * H * 0.2);
      ctx.stroke();
    }
    glowDot(ctx, cx + H * 0.16, floatY - H * 0.05, H * 0.12, '#7ab6ff', 0.5);
    slashArcs(ctx, cx + H * 0.14, floatY - H * 0.06, H * 0.22, 2, 'rgba(190,225,255,0.55)');
  }
  ctx.restore();
  if (dissolve > 0) {
    ctx.fillStyle = rgba(hexToRgb(pal.base), 0.4);
    for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.arc(cx + (rnd() - 0.5) * H * 0.3, floatY - H * 0.3 - rnd() * H * 0.3 * dissolve, 1.4, 0, 7); ctx.fill();
    }
  }
}

function drawWisp(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.55;
  const gy = ch - 6;
  const cx = cw / 2;
  const cy = gy - H * 0.45 + p.bob * 1.4 + Math.sin(p.t * TAU * 2) * H * 0.04;
  const dim = p.collapse > 0 ? 1 - p.collapse * 0.75 : 1;
  const flare = f === 7 ? 1.45 : 1;
  shadowEllipse(ctx, cx, gy, H * 0.13, Math.min(3.5, H * 0.03), 0.2 * dim);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowDot(ctx, cx, cy, H * 0.34 * flare * dim, pal.accent, 0.4 * dim);
  glowDot(ctx, cx, cy, H * 0.17 * flare * dim, '#ffcf7a', 0.65 * dim);
  const coreR = H * 0.075 * flare * (0.9 + rnd() * 0.25) * dim;
  for (let i = 0; i < 3; i++) {
    const ox = (rnd() - 0.5) * H * 0.05, oy = (rnd() - 0.5) * H * 0.05;
    const g = ctx.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, coreR * (1.3 - i * 0.2));
    g.addColorStop(0, 'rgba(255,255,240,' + 0.95 * dim + ')');
    g.addColorStop(0.6, 'rgba(255,210,120,' + 0.6 * dim + ')');
    g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx + ox, cy + oy, coreR * (1.3 - i * 0.2), 0, TAU); ctx.fill();
  }
  const sparkN = p.collapse > 0 ? 10 : 6;
  for (let i = 0; i < sparkN; i++) {
    const back = p.collapse > 0 ? rnd() * TAU : Math.PI * 0.7 + (rnd() - 0.5) * 1.2;
    const dist2 = H * (0.12 + rnd() * (p.collapse > 0 ? 0.3 : 0.2));
    const sx = cx + Math.cos(back) * dist2;
    const sy = cy + Math.sin(back) * dist2 * 0.8 + H * 0.04;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,210,90,' + 0.8 * dim + ')' : 'rgba(255,140,50,' + 0.7 * dim + ')';
    ctx.beginPath(); ctx.arc(sx, sy, 0.8 + rnd() * 1.6, 0, 7); ctx.fill();
  }
  if (f === 7) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + rnd() * 0.4;
      const d = H * (0.2 + rnd() * 0.12);
      ctx.fillStyle = 'rgba(255,220,120,0.8)';
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.2, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
  if (p.collapse >= 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowDot(ctx, cx, gy - H * 0.1, H * 0.12, pal.accent, 0.2);
    ctx.restore();
  }
}

function drawCinderbat(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.62;
  const gy = ch - 6;
  const out = pal.outline;
  const cx = cw / 2 + p.lunge * H * 0.1;
  const cy = gy - H * 0.56 + p.bob * 1.2 + Math.sin(p.t * TAU) * H * 0.05 - (p.collapse > 0 ? p.collapse * H * 0.35 : 0);
  const flying = p.collapse < 0.5;
  shadowEllipse(ctx, cx, gy, H * 0.16, Math.min(3.5, H * 0.035), flying ? 0.2 : 0.3);
  const flap = flying ? Math.sin(p.legPhase + 0.4) : -0.8;
  const spread = f === 6 ? 0.7 : f === 7 ? 1.2 : 1;
  for (const s of [-1, 1] as const) {
    const sx = cx + s * H * 0.05, sy = cy - H * 0.02;
    const tipX = cx + s * H * (0.34 + 0.12 * flap * spread);
    const tipY = cy - H * 0.16 * flap * spread - H * 0.02;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx + s * H * 0.24, sy - H * 0.14 * flap - H * 0.04, tipX, tipY);
    ctx.quadraticCurveTo(cx + s * H * 0.26, cy + H * 0.06, cx + s * H * 0.16, cy + H * 0.1);
    ctx.quadraticCurveTo(cx + s * H * 0.2, cy + H * 0.02, cx + s * H * 0.11, cy + H * 0.06);
    ctx.quadraticCurveTo(cx + s * H * 0.13, cy - H * 0.01, sx, sy + H * 0.04);
    ctx.closePath();
    const wg = ctx.createLinearGradient(sx, sy, tipX, tipY);
    wg.addColorStop(0, shade(pal.dark, -0.1));
    wg.addColorStop(1, shade(pal.base, -0.25));
    ctx.fillStyle = wg; ctx.fill();
    ctx.strokeStyle = out; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = rgba(hexToRgb(shade(pal.base, 0.2)), 0.6); ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(cx + s * H * 0.22, cy - H * 0.05 * flap); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx, sy + H * 0.02); ctx.lineTo(cx + s * H * 0.17, cy + H * 0.05); ctx.stroke();
    ctx.strokeStyle = rgba(hexToRgb(pal.accent), 0.4); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.quadraticCurveTo(cx + s * H * 0.26, cy + H * 0.06, cx + s * H * 0.16, cy + H * 0.1); ctx.stroke();
  }
  blob(ctx, cx, cy, H * 0.11, H * 0.14, pal.base, out, 1.7);
  blob(ctx, cx, cy + H * 0.04, H * 0.07, H * 0.07, shade(pal.base, 0.2), null, 0);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * H * 0.03, cy - H * 0.09);
    ctx.lineTo(cx + s * H * 0.07, cy - H * 0.2);
    ctx.lineTo(cx + s * H * 0.09, cy - H * 0.07);
    ctx.closePath();
    ctx.fillStyle = shade(pal.dark, 0.15); ctx.fill();
    ctx.strokeStyle = out; ctx.lineWidth = 1.2; ctx.stroke();
  }
  glowDot(ctx, cx - H * 0.03, cy - H * 0.02, H * 0.045, pal.eye, 0.9);
  glowDot(ctx, cx + H * 0.03, cy - H * 0.02, H * 0.045, pal.eye, 0.9);
  ctx.fillStyle = pal.eye;
  ctx.beginPath(); ctx.arc(cx - H * 0.03, cy - H * 0.02, H * 0.014, 0, 7); ctx.arc(cx + H * 0.03, cy - H * 0.02, H * 0.014, 0, 7); ctx.fill();
  if (f === 7 || p.collapse > 0) {
    ctx.fillStyle = '#e8e0d0';
    ctx.beginPath(); ctx.moveTo(cx - H * 0.025, cy + H * 0.07); ctx.lineTo(cx - H * 0.012, cy + H * 0.12); ctx.lineTo(cx, cy + H * 0.07); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + H * 0.005, cy + H * 0.07); ctx.lineTo(cx + H * 0.02, cy + H * 0.12); ctx.lineTo(cx + H * 0.032, cy + H * 0.07); ctx.fill();
  }
  if (flying) {
    ctx.strokeStyle = shade(pal.dark, -0.2); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx - H * 0.02, cy + H * 0.1); ctx.lineTo(cx - H * 0.03, cy + H * 0.16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + H * 0.02, cy + H * 0.1); ctx.lineTo(cx + H * 0.03, cy + H * 0.16); ctx.stroke();
  }
}

function drawHollowKing(ctx: CanvasRenderingContext2D, pal: Pal, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const H = ch * 0.74;
  const gy = ch - 10;
  const cx = cw / 2 + p.lunge * H * 0.05;
  const out = pal.outline;
  const gold = '#c9a24a', goldD = '#8a6a24', goldL = '#f0d488';
  const cloakC = '#2a2438';
  const bone = '#cfc4a8';
  const crouch = p.crouch + (p.collapse > 0 ? p.collapse * 0.55 : 0);
  const legLen = H * 0.36 * (1 - crouch * 0.35);
  const hipY = gy - legLen + p.bob * 0.3;
  const torsoH = H * 0.3;
  const shoulderY = hipY - torsoH;
  const w = H * 0.3;
  const hw = w / 2;
  const headR = H * 0.085;
  const headY = shoulderY - headR * 0.8 + p.headDip + (f === 7 ? H * 0.03 : 0);
  const sway = Math.sin(p.t * TAU) * H * 0.015 - p.lean * H * 0.05 + (f === 6 ? -H * 0.02 : 0);
  shadowEllipse(ctx, cx - 3, gy + 1, w * 0.75, Math.min(7, H * 0.045), 0.42);
  const stride = H * 0.07;
  for (let i = 0; i < 2; i++) {
    const far = i === 0;
    const phase = p.legPhase + (far ? Math.PI : 0);
    const hipX = cx + (far ? -1 : 1) * w * 0.16;
    const sw = Math.sin(phase);
    const footX = hipX + sw * stride;
    const footY = gy - Math.max(0, sw) * H * 0.02;
    limb2(ctx, hipX, hipY, (hipX + footX) / 2, (hipY + footY) / 2, footX, footY - H * 0.015, H * 0.055, far ? shade(cloakC, -0.3) : shade(cloakC, -0.1), out);
    blob(ctx, footX + H * 0.015, footY - H * 0.012, H * 0.035, H * 0.02, '#1a1622', out, 1.2);
  }
  ctx.save();
  ctx.translate(cx, hipY);
  ctx.rotate(p.lean * 0.4 - p.collapse * 0.25);
  ctx.translate(-cx, -hipY);
  ctx.beginPath();
  ctx.moveTo(cx - hw * 1.05, shoulderY + H * 0.01);
  ctx.quadraticCurveTo(cx - hw * 1.7 + sway, hipY - H * 0.1, cx - hw * 1.45 + sway * 1.5, gy - H * 0.01);
  const hemY = gy - H * 0.01;
  for (let i = 0; i <= 7; i++) {
    const hxp = cx - hw * 1.45 + sway * 1.5 + (i / 7) * hw * 2.9;
    ctx.lineTo(hxp, hemY + (i % 2 === 0 ? H * 0.01 : -H * 0.05) + (f === 6 ? -H * 0.02 : 0));
  }
  ctx.quadraticCurveTo(cx + hw * 1.7 + sway, hipY - H * 0.1, cx + hw * 1.05, shoulderY + H * 0.01);
  ctx.closePath();
  const cg = ctx.createLinearGradient(cx - hw * 1.6, shoulderY, cx + hw * 1.6, gy);
  cg.addColorStop(0, shade(cloakC, -0.35));
  cg.addColorStop(0.5, cloakC);
  cg.addColorStop(1, shade(cloakC, 0.18));
  ctx.fillStyle = cg; ctx.fill();
  ctx.strokeStyle = outOf(cloakC); ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(gold), 0.4); ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - hw * 1.3 + sway, hipY);
  ctx.quadraticCurveTo(cx - hw * 1.1 + sway, gy - H * 0.1, cx - hw * 0.9, gy - H * 0.03);
  ctx.stroke();
  const tg = ctx.createLinearGradient(cx - hw, hipY, cx + hw, shoulderY);
  tg.addColorStop(0, '#241f2c');
  tg.addColorStop(0.5, '#3a3440');
  tg.addColorStop(1, '#241f2c');
  ctx.beginPath();
  ctx.moveTo(cx - hw * 0.9, shoulderY + H * 0.03);
  ctx.quadraticCurveTo(cx, shoulderY - H * 0.03, cx + hw * 0.9, shoulderY + H * 0.03);
  ctx.quadraticCurveTo(cx + hw * 0.7, hipY - H * 0.05, cx + hw * 0.55, hipY + H * 0.01);
  ctx.lineTo(cx - hw * 0.55, hipY + H * 0.01);
  ctx.quadraticCurveTo(cx - hw * 0.7, hipY - H * 0.05, cx - hw * 0.9, shoulderY + H * 0.03);
  ctx.closePath();
  ctx.fillStyle = tg; ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(gold), 0.75); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(cx - hw * 0.5, shoulderY + H * 0.04); ctx.quadraticCurveTo(cx, shoulderY + H * 0.1, cx + hw * 0.5, shoulderY + H * 0.04); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, shoulderY + H * 0.06); ctx.lineTo(cx, hipY - H * 0.02); ctx.stroke();
  ctx.fillStyle = gold;
  ctx.fillRect(cx - hw * 0.5, hipY - H * 0.045, hw, H * 0.028);
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.arc(cx, hipY - H * 0.031, H * 0.014, 0, 7); ctx.fill();
  glowDot(ctx, cx, hipY - H * 0.031, H * 0.03, pal.accent, 0.5);
  for (const s of [-1, 1]) {
    const ppx = cx + s * hw * 0.95, ppy = shoulderY + H * 0.015;
    blob(ctx, ppx, ppy, hw * 0.42, H * 0.045, '#3a3440', outOf('#3a3440'), 1.8);
    ctx.strokeStyle = rgba(hexToRgb(gold), 0.7); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(ppx, ppy + H * 0.008, hw * 0.3, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
  blob(ctx, cx, headY, headR * 0.9, headR, bone, outOf('#6a5f4a'), 1.8);
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.ellipse(cx - headR * 0.36, headY - headR * 0.05, headR * 0.24, headR * 0.28, 0.1, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + headR * 0.36, headY - headR * 0.05, headR * 0.24, headR * 0.28, -0.1, 0, TAU); ctx.fill();
  const flare = f === 6 ? 1.5 : f === 7 ? 1.3 : 1;
  const dimE = p.collapse > 0 ? 0.4 : 1;
  glowDot(ctx, cx - headR * 0.36, headY, headR * 0.4 * flare, pal.accent, 0.9 * dimE);
  glowDot(ctx, cx + headR * 0.36, headY, headR * 0.4 * flare, pal.accent, 0.9 * dimE);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(cx - headR * 0.36, headY, headR * 0.1, 0, 7); ctx.arc(cx + headR * 0.36, headY, headR * 0.1, 0, 7); ctx.fill();
  poly(ctx, [[cx, headY + headR * 0.22], [cx - headR * 0.1, headY + headR * 0.45], [cx + headR * 0.1, headY + headR * 0.45]], '#14100c', null, 0);
  ctx.strokeStyle = '#8a7f6a'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx - headR * 0.4, headY + headR * 0.62); ctx.lineTo(cx + headR * 0.4, headY + headR * 0.62); ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(cx + i * headR * 0.16, headY + headR * 0.55); ctx.lineTo(cx + i * headR * 0.16, headY + headR * 0.72); ctx.stroke();
  }
  const crownY = headY - headR * 0.85;
  ctx.beginPath();
  ctx.moveTo(cx - headR * 0.85, crownY);
  ctx.lineTo(cx - headR * 0.9, crownY - headR * 0.55);
  ctx.lineTo(cx - headR * 0.5, crownY - headR * 0.28);
  ctx.lineTo(cx - headR * 0.2, crownY - headR * 0.75);
  ctx.lineTo(cx, crownY - headR * 0.35);
  ctx.lineTo(cx + headR * 0.2, crownY - headR * 0.75);
  ctx.lineTo(cx + headR * 0.5, crownY - headR * 0.28);
  ctx.lineTo(cx + headR * 0.9, crownY - headR * 0.55);
  ctx.lineTo(cx + headR * 0.85, crownY);
  ctx.closePath();
  const crg = ctx.createLinearGradient(cx - headR, crownY - headR, cx + headR, crownY);
  crg.addColorStop(0, goldD); crg.addColorStop(0.5, goldL); crg.addColorStop(1, goldD);
  ctx.fillStyle = crg; ctx.fill();
  ctx.strokeStyle = outOf(goldD); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = pal.accent;
  ctx.beginPath(); ctx.arc(cx - headR * 0.55, crownY - headR * 0.12, headR * 0.09, 0, 7); ctx.arc(cx + headR * 0.55, crownY - headR * 0.12, headR * 0.09, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, crownY - headR * 0.55, headR * 0.1, 0, 7); ctx.fill();
  glowDot(ctx, cx, crownY - headR * 0.3, headR * 0.8, goldL, f === 6 ? 0.5 : 0.2);
  let swordAng: number;
  let handX = cx, handY = hipY - H * 0.02;
  let secondHand: [number, number] | null = null;
  if (f === 6) { swordAng = Math.PI + 0.5; handX = cx + hw * 0.3; handY = shoulderY - H * 0.08; secondHand = [cx - hw * 0.15, shoulderY - H * 0.02]; }
  else if (f === 7) { swordAng = Math.PI / 2 + 0.06; handX = cx + hw * 0.35; handY = hipY + H * 0.02; secondHand = [cx - hw * 0.05, hipY - H * 0.02]; }
  else if (f === 8) { swordAng = Math.PI / 2 + 0.02; handX = cx + hw * 0.3; handY = hipY; secondHand = null; }
  else { swordAng = Math.PI / 2; handX = cx + hw * 0.1; handY = hipY - H * 0.04; secondHand = [cx - hw * 0.12, hipY - H * 0.01]; }
  const armTo = (tx: number, ty: number, s: number) => {
    const sx2 = cx + s * hw * 0.8, sy2 = shoulderY + H * 0.04;
    const ex = (sx2 + tx) / 2 + s * H * 0.02, ey = (sy2 + ty) / 2 + H * 0.01;
    limb2(ctx, sx2, sy2, ex, ey, tx, ty, H * 0.04, '#3a3440', out);
    blob(ctx, tx, ty, H * 0.028, H * 0.028, '#241f2c', out, 1.2);
  };
  armTo(handX, handY, 1);
  if (secondHand) armTo(secondHand[0], secondHand[1], -1);
  const bladeLen = H * 0.52;
  const sdx = Math.sin(swordAng), sdy = Math.cos(swordAng);
  const tipX = handX + sdx * bladeLen, tipY = handY + sdy * bladeLen;
  const gripX = handX - sdx * bladeLen * 0.16, gripY = handY - sdy * bladeLen * 0.16;
  limb(ctx, gripX, gripY, handX + sdx * bladeLen * 0.05, handY + sdy * bladeLen * 0.05, H * 0.028, H * 0.032, '#241f2c', outOf('#141018'), 1.4);
  ctx.beginPath(); ctx.arc(gripX, gripY, H * 0.026, 0, 7);
  ctx.fillStyle = gold; ctx.fill(); ctx.strokeStyle = outOf(goldD); ctx.lineWidth = 1.3; ctx.stroke();
  const px2 = -sdy, py2 = sdx;
  const gw = bladeLen * 0.13;
  ctx.beginPath();
  ctx.moveTo(handX + px2 * bladeLen * 0.16, handY + py2 * bladeLen * 0.16);
  ctx.lineTo(handX - px2 * bladeLen * 0.16, handY - py2 * bladeLen * 0.16);
  ctx.strokeStyle = outOf(goldD); ctx.lineWidth = bladeLen * 0.055; ctx.stroke();
  ctx.strokeStyle = gold; ctx.lineWidth = bladeLen * 0.036; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(handX + sdx * bladeLen * 0.08 + px2 * gw / 2, handY + sdy * bladeLen * 0.08 + py2 * gw / 2);
  ctx.lineTo(tipX - sdx * bladeLen * 0.1 + px2 * gw * 0.3, tipY - sdy * bladeLen * 0.1 + py2 * gw * 0.3);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX - sdx * bladeLen * 0.1 - px2 * gw * 0.3, tipY - sdy * bladeLen * 0.1 - py2 * gw * 0.3);
  ctx.lineTo(handX + sdx * bladeLen * 0.08 - px2 * gw / 2, handY + sdy * bladeLen * 0.08 - py2 * gw / 2);
  ctx.closePath();
  const sg = ctx.createLinearGradient(handX - px2 * gw, handY - py2 * gw, handX + px2 * gw, handY + py2 * gw);
  sg.addColorStop(0, '#3a3f48'); sg.addColorStop(0.5, '#6a7078'); sg.addColorStop(0.75, '#9aa0a8'); sg.addColorStop(1, '#4a5058');
  ctx.fillStyle = sg; ctx.fill();
  ctx.strokeStyle = out; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(pal.accent), 0.65); ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(handX + sdx * bladeLen * 0.14, handY + sdy * bladeLen * 0.14);
  ctx.lineTo(tipX - sdx * bladeLen * 0.14, tipY - sdy * bladeLen * 0.14);
  ctx.stroke();
  ctx.restore();
  if (f === 7) {
    const ix = handX + sdx * bladeLen * 0.9;
    smashFx(ctx, ix, gy, H * 0.4, pal.accent);
    ctx.strokeStyle = 'rgba(20,16,12,0.8)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.15 + i * 0.17);
      ctx.beginPath();
      ctx.moveTo(ix, gy - 2);
      ctx.lineTo(ix + Math.cos(a) * H * (0.15 + rnd() * 0.15), gy - 2 + Math.sin(a) * H * 0.05);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(90,80,70,0.4)';
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(ix + (rnd() - 0.5) * H * 0.5, gy - rnd() * H * 0.12, H * 0.025 + rnd() * H * 0.03, 0, 7); ctx.fill(); }
  }
  if (f === 8) {
    ctx.strokeStyle = 'rgba(200,190,170,0.3)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const wx = tipX + (rnd() - 0.5) * H * 0.1;
      ctx.beginPath();
      ctx.moveTo(wx, tipY - H * 0.05);
      ctx.quadraticCurveTo(wx + H * 0.02, tipY - H * 0.12, wx - H * 0.01, tipY - H * 0.18);
      ctx.stroke();
    }
  }
  if (p.collapse >= 1) {
    ctx.save();
    ctx.translate(cx + w * 0.9, gy - H * 0.02);
    ctx.rotate(0.4);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.8, 0);
    ctx.lineTo(-headR * 0.85, -headR * 0.5);
    ctx.lineTo(-headR * 0.45, -headR * 0.25);
    ctx.lineTo(-headR * 0.15, -headR * 0.65);
    ctx.lineTo(headR * 0.15, -headR * 0.25);
    ctx.lineTo(headR * 0.45, -headR * 0.65);
    ctx.lineTo(headR * 0.75, -headR * 0.25);
    ctx.lineTo(headR * 0.85, -headR * 0.5);
    ctx.lineTo(headR * 0.8, 0);
    ctx.closePath();
    ctx.fillStyle = gold; ctx.fill();
    ctx.strokeStyle = outOf(goldD); ctx.lineWidth = 1.3; ctx.stroke();
    ctx.restore();
  }
}

const NPC_SKINS = ['#e8b48a', '#d8a070', '#c08858', '#a4703f'];
const NPC_HAIRS = ['#3a2a1a', '#6a4a2a', '#8a6a3a', '#5a5a5a', '#2a2018'];
const NPC_TUNICS = ['#7a6a4a', '#5a6a7a', '#8a5a3a', '#6a5a6a', '#5a7a5a'];

function drawNpc(ctx: CanvasRenderingContext2D, kind: NpcKind, p: Pose, cw: number, ch: number, rnd: () => number, f: number): void {
  const srnd = mulberry32(hashStr('npc:' + kind + ':stable'));
  const skin = NPC_SKINS[Math.floor(srnd() * NPC_SKINS.length)];
  const hair = NPC_HAIRS[Math.floor(srnd() * NPC_HAIRS.length)];
  let cfg: PersonCfg;
  if (kind === 'villager') {
    const tun = NPC_TUNICS[Math.floor(srnd() * NPC_TUNICS.length)];
    cfg = {
      H: ch * 0.7, pal: { base: tun, dark: shade(tun, -0.35), light: shade(tun, 0.3), deep: shade(tun, -0.55), accent: '#c9a24a', eye: '#2a2018', outline: outOf(tun) },
      skin, build: 0.95 + srnd() * 0.15, hunch: 0.06, torso: 'tunic', head: 'bare', weapon: 'none',
      hair, pouch: true, belt: '#4a3620',
    };
  } else if (kind === 'guard') {
    const st = '#6a737d';
    cfg = {
      H: ch * 0.74, pal: { base: st, dark: shade(st, -0.35), light: shade(st, 0.3), deep: shade(st, -0.55), accent: '#c9a24a', eye: '#2a2018', outline: outOf(st) },
      skin, build: 1.1, hunch: 0, torso: 'plate', head: 'helm', weapon: 'spear',
      pauldrons: true, collar: '#8a939d', plume: '#b83a2a', belt: '#3a2a1a',
    };
  } else if (kind === 'smith') {
    const tun = '#5a4a3a';
    cfg = {
      H: ch * 0.73, pal: { base: tun, dark: shade(tun, -0.35), light: shade(tun, 0.3), deep: shade(tun, -0.55), accent: '#ff8a3c', eye: '#2a2018', outline: outOf(tun) },
      skin: shade(skin, -0.1), build: 1.2, hunch: 0.04, torso: 'tunic', head: 'bare', weapon: 'hammer',
      beard: '#5a3a1a', soot: true, apron: '#6a4a2a', belt: '#3a2a1a',
    };
  } else if (kind === 'apothecary') {
    const rob = '#4a3a5a';
    cfg = {
      H: ch * 0.71, pal: { base: rob, dark: shade(rob, -0.35), light: shade(rob, 0.3), deep: shade(rob, -0.55), accent: '#5ad46a', eye: '#2a2018', outline: outOf(rob) },
      skin, build: 0.92, hunch: 0.1, torso: 'robe', head: 'hood', weapon: 'staff',
      cloak: shade(rob, -0.25), vials: true, belt: null,
    };
  } else {
    const tun = '#6a5a3a';
    cfg = {
      H: ch * 0.69, pal: { base: tun, dark: shade(tun, -0.35), light: shade(tun, 0.3), deep: shade(tun, -0.55), accent: '#c9a24a', eye: '#2a2018', outline: outOf(tun) },
      skin, build: 0.9, hunch: 0.03, torso: 'tunic', head: 'bare', weapon: 'none',
      hair: '#5a5a5a', cloak: '#5a3a2a', pouch: true, belt: '#3a2a1a',
    };
  }
  drawPerson(ctx, cfg, p, cw, ch, rnd, f);
}

type PropFam = 'tree' | 'deadtree' | 'rock' | 'grass' | 'ruin' | 'bone' | 'house' | 'lamp' | 'well' | 'banner' | 'crate' | 'barrel' | 'pillar' | 'crystal' | 'grave' | 'lava' | 'obelisk' | 'ember' | 'brazier' | 'throne';

interface PropKey { key: string; fam: PropFam; v: number; w: number; h: number }

const PROP_FAM: Record<PropFam, { n: number; w: number; h: number }> = {
  tree: { n: 4, w: 96, h: 128 },
  deadtree: { n: 2, w: 72, h: 112 },
  rock: { n: 3, w: 56, h: 48 },
  grass: { n: 3, w: 44, h: 40 },
  ruin: { n: 2, w: 104, h: 64 },
  bone: { n: 3, w: 56, h: 44 },
  house: { n: 4, w: 128, h: 144 },
  lamp: { n: 2, w: 40, h: 104 },
  well: { n: 1, w: 88, h: 96 },
  banner: { n: 2, w: 48, h: 100 },
  crate: { n: 2, w: 48, h: 44 },
  barrel: { n: 2, w: 44, h: 52 },
  pillar: { n: 2, w: 48, h: 112 },
  crystal: { n: 3, w: 56, h: 76 },
  grave: { n: 2, w: 48, h: 56 },
  lava: { n: 2, w: 88, h: 40 },
  obelisk: { n: 2, w: 48, h: 112 },
  ember: { n: 3, w: 40, h: 48 },
  brazier: { n: 2, w: 56, h: 72 },
  throne: { n: 1, w: 112, h: 136 },
};

const PROP_KEYS: PropKey[] = (Object.keys(PROP_FAM) as PropFam[]).flatMap(fam => {
  const d = PROP_FAM[fam];
  return Array.from({ length: d.n }, (_, v): PropKey => ({
    key: d.n > 1 ? fam + '_' + (v + 1) : fam, fam, v, w: d.w, h: d.h,
  }));
});

interface AreaTint { base: string; dark: string; light: string; accent: string }

const AREA_TINT: Record<AreaId, AreaTint> = {
  town: { base: '#5a7a3a', dark: '#3a5226', light: '#8aa85a', accent: '#c9a24a' },
  fields: { base: '#6a7a3c', dark: '#46522a', light: '#9aa45e', accent: '#d8b23c' },
  hollow: { base: '#54646c', dark: '#38444c', light: '#84949e', accent: '#7ab6ff' },
  wastes: { base: '#7a5238', dark: '#523424', light: '#a4764e', accent: '#ff6a2c' },
  throne: { base: '#5a5468', dark: '#3a3448', light: '#8a8298', accent: '#c07bff' },
};

function propShadow(ctx: CanvasRenderingContext2D, w: number, h: number, rx: number, a = 0.3): void {
  ctx.fillStyle = 'rgba(10,8,6,' + a + ')';
  ctx.beginPath(); ctx.ellipse(w / 2, h - 2.5, rx, Math.min(5, rx * 0.3), 0, 0, TAU); ctx.fill();
}

function drawProp(ctx: CanvasRenderingContext2D, fam: PropFam, v: number, w: number, h: number, area: AreaId, rnd: () => number): void {
  const tint = AREA_TINT[area];
  switch (fam) {
    case 'tree': drawTree(ctx, v, w, h, tint, rnd); break;
    case 'deadtree': drawDeadTree(ctx, v, w, h, tint, rnd); break;
    case 'rock': drawRock(ctx, v, w, h, tint, rnd); break;
    case 'grass': drawGrass(ctx, v, w, h, tint, rnd); break;
    case 'ruin': drawRuin(ctx, v, w, h, tint, rnd); break;
    case 'bone': drawBone(ctx, v, w, h, tint, rnd); break;
    case 'house': drawHouse(ctx, v, w, h, tint, rnd); break;
    case 'lamp': drawLamp(ctx, v, w, h, tint, rnd); break;
    case 'well': drawWell(ctx, v, w, h, tint, rnd); break;
    case 'banner': drawBanner(ctx, v, w, h, tint, rnd); break;
    case 'crate': drawCrate(ctx, v, w, h, tint, rnd); break;
    case 'barrel': drawBarrel(ctx, v, w, h, tint, rnd); break;
    case 'pillar': drawPillar(ctx, v, w, h, tint, rnd); break;
    case 'crystal': drawCrystal(ctx, v, w, h, tint, rnd); break;
    case 'grave': drawGrave(ctx, v, w, h, tint, rnd); break;
    case 'lava': drawLava(ctx, v, w, h, tint, rnd); break;
    case 'obelisk': drawObelisk(ctx, v, w, h, tint, rnd); break;
    case 'ember': drawEmber(ctx, v, w, h, tint, rnd); break;
    case 'brazier': drawBrazier(ctx, v, w, h, tint, rnd); break;
    case 'throne': drawThrone(ctx, v, w, h, tint, rnd); break;
  }
}

function drawTree(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.3, 0.32);
  const canopyR = w * (0.26 + v * 0.025);
  const trunkTop = h - canopyR * (1.5 + v * 0.12);
  const bark = '#5a4230', barkD = '#3a2a1c';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.055, h - 3);
  ctx.quadraticCurveTo(cx - w * 0.035, h - (h - trunkTop) * 0.5, cx - w * 0.028, trunkTop + canopyR * 0.3);
  ctx.lineTo(cx + w * 0.028, trunkTop + canopyR * 0.3);
  ctx.quadraticCurveTo(cx + w * 0.035, h - (h - trunkTop) * 0.5, cx + w * 0.055, h - 3);
  ctx.closePath();
  const tg = ctx.createLinearGradient(cx - w * 0.05, 0, cx + w * 0.05, 0);
  tg.addColorStop(0, barkD); tg.addColorStop(0.55, bark); tg.addColorStop(1, shade(bark, 0.2));
  ctx.fillStyle = tg; ctx.fill();
  ctx.strokeStyle = outOf(barkD); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(barkD), 0.6); ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const bx = cx - w * 0.02 + i * w * 0.02;
    ctx.beginPath(); ctx.moveTo(bx, h - 8); ctx.quadraticCurveTo(bx + 1.5, h - (h - trunkTop) * 0.5, bx, trunkTop + canopyR * 0.4); ctx.stroke();
  }
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * w * 0.055, h - 3);
    ctx.quadraticCurveTo(cx + s * w * 0.1, h - 6, cx + s * w * 0.13, h - 2);
    ctx.strokeStyle = barkD; ctx.lineWidth = 2.4; ctx.stroke();
  }
  const leaf = mixHex(tint.base, '#6a8a3c', 0.3 + v * 0.1);
  const blobs: [number, number, number][] = v === 3
    ? [[cx - canopyR * 0.5, trunkTop - canopyR * 0.1, canopyR * 0.62], [cx + canopyR * 0.55, trunkTop - canopyR * 0.25, canopyR * 0.55], [cx, trunkTop - canopyR * 0.6, canopyR * 0.5]]
    : v === 1
      ? [[cx - canopyR * 0.62, trunkTop, canopyR * 0.72], [cx + canopyR * 0.62, trunkTop, canopyR * 0.72], [cx, trunkTop - canopyR * 0.35, canopyR * 0.8]]
      : [[cx - canopyR * 0.45, trunkTop + canopyR * 0.1, canopyR * 0.66], [cx + canopyR * 0.45, trunkTop + canopyR * 0.1, canopyR * 0.66], [cx, trunkTop - canopyR * 0.45, canopyR * 0.78], [cx - canopyR * 0.1, trunkTop + canopyR * 0.25, canopyR * 0.6]];
  for (const [bx, by, br] of blobs) {
    blob(ctx, bx, by, br, br * 0.85, shade(leaf, -0.25), outOf(shade(leaf, -0.45)), 1.6);
  }
  for (const [bx, by, br] of blobs) {
    const lg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.4, br * 0.1, bx, by, br);
    lg.addColorStop(0, shade(leaf, 0.3));
    lg.addColorStop(0.6, leaf);
    lg.addColorStop(1, shade(leaf, -0.2));
    blob(ctx, bx, by - br * 0.08, br * 0.92, br * 0.78, lg, null, 0);
  }
  ctx.fillStyle = rgba(hexToRgb(tint.light), 0.5);
  for (let i = 0; i < 7; i++) {
    const a = rnd() * TAU, d = rnd() * canopyR * 0.8;
    ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * d, trunkTop - canopyR * 0.3 + Math.sin(a) * d * 0.6, 2.2, 1.4, a, 0, TAU); ctx.fill();
  }
  if (v === 2) {
    ctx.strokeStyle = barkD; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, trunkTop + canopyR * 0.3); ctx.lineTo(cx - canopyR * 0.5, trunkTop - canopyR * 0.1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, trunkTop + canopyR * 0.2); ctx.lineTo(cx + canopyR * 0.55, trunkTop - canopyR * 0.2); ctx.stroke();
  }
}

function drawDeadTree(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.26, 0.3);
  const bark = mixHex('#5a4a3a', tint.dark, 0.35);
  const barkD = shade(bark, -0.4);
  const topY = h * (v === 0 ? 0.12 : 0.2);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.07, h - 3);
  ctx.quadraticCurveTo(cx - w * 0.045, h * 0.6, cx - w * 0.03, topY + h * 0.12);
  ctx.lineTo(cx + w * 0.03, topY + h * 0.1);
  ctx.quadraticCurveTo(cx + w * 0.05, h * 0.6, cx + w * 0.075, h - 3);
  ctx.closePath();
  const tg = ctx.createLinearGradient(cx - w * 0.07, 0, cx + w * 0.07, 0);
  tg.addColorStop(0, barkD); tg.addColorStop(0.55, bark); tg.addColorStop(1, shade(bark, 0.15));
  ctx.fillStyle = tg; ctx.fill();
  ctx.strokeStyle = outOf(barkD); ctx.lineWidth = 1.4; ctx.stroke();
  const branches: [number, number, number, number][] = v === 0
    ? [[-1, 0.42, 0.3, 0.3], [1, 0.34, 0.26, 0.22], [-1, 0.24, 0.18, 0.12], [1, 0.16, 0.14, 0.06]]
    : [[-1, 0.5, 0.34, 0.36], [1, 0.44, 0.3, 0.3], [-1, 0.3, 0.2, 0.16], [1, 0.22, 0.16, 0.1], [-1, 0.14, 0.1, 0.04]];
  for (const [s, yy, len, up] of branches) {
    const sy = h * yy;
    ctx.beginPath();
    ctx.moveTo(cx + s * w * 0.02, sy);
    ctx.quadraticCurveTo(cx + s * w * (0.02 + len * 0.5), sy - h * up * 0.4, cx + s * w * (0.02 + len), sy - h * up);
    ctx.strokeStyle = outOf(barkD); ctx.lineWidth = 3.4; ctx.stroke();
    ctx.strokeStyle = bark; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + s * w * (0.02 + len * 0.6), sy - h * up * 0.55);
    ctx.lineTo(cx + s * w * (0.02 + len * 0.75), sy - h * up * 0.95);
    ctx.strokeStyle = barkD; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.03, topY + h * 0.12);
  ctx.lineTo(cx - w * 0.015, topY);
  ctx.lineTo(cx + w * 0.02, topY + h * 0.03);
  ctx.lineTo(cx + w * 0.03, topY + h * 0.1);
  ctx.closePath();
  ctx.fillStyle = barkD; ctx.fill();
  ctx.fillStyle = 'rgba(10,8,6,0.8)';
  ctx.beginPath(); ctx.ellipse(cx + w * 0.01, h * 0.55, w * 0.022, h * 0.035, 0.1, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(hexToRgb(barkD), 0.7); ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const bx = cx - w * 0.03 + i * w * 0.03;
    ctx.beginPath(); ctx.moveTo(bx, h - 6); ctx.quadraticCurveTo(bx + 2, h * 0.6, bx, h * 0.3); ctx.stroke();
  }
  void rnd;
}

function drawRock(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  const stone = mixHex('#6a6660', tint.base, 0.18);
  propShadow(ctx, w, h, w * 0.36, 0.32);
  const rocks: [number, number, number, number][] = v === 0
    ? [[cx - w * 0.16, h - 6, w * 0.2, h * 0.34], [cx + w * 0.14, h - 5, w * 0.16, h * 0.26], [cx, h - 8, w * 0.24, h * 0.44]]
    : v === 1
      ? [[cx, h - 7, w * 0.3, h * 0.5], [cx - w * 0.24, h - 4, w * 0.14, h * 0.2], [cx + w * 0.26, h - 4, w * 0.12, h * 0.18]]
      : [[cx - w * 0.1, h - 6, w * 0.22, h * 0.4], [cx + w * 0.16, h - 7, w * 0.18, h * 0.32]];
  for (const [rx, ry, rw, rh] of rocks) {
    const pts: [number, number][] = [];
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      const jitter = 0.82 + rnd() * 0.3;
      pts.push([rx + Math.cos(a) * rw * jitter, ry - Math.abs(Math.sin(a)) * rh * jitter]);
    }
    pts.push([rx + rw * 0.9, ry]);
    pts.push([rx - rw * 0.9, ry]);
    poly(ctx, pts, stone, outOf(shade(stone, -0.5)), 1.6);
    const fg = ctx.createLinearGradient(rx - rw, ry - rh, rx + rw, ry);
    fg.addColorStop(0, rgba(hexToRgb(shade(stone, 0.3)), 0.55));
    fg.addColorStop(0.5, 'rgba(0,0,0,0)');
    fg.addColorStop(1, rgba(hexToRgb(shade(stone, -0.35)), 0.5));
    poly(ctx, pts, fg, null, 0);
    ctx.strokeStyle = rgba(hexToRgb(shade(stone, -0.45)), 0.7); ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx - rw * 0.4, ry - rh * 0.5);
    ctx.lineTo(rx + rw * 0.1, ry - rh * 0.25);
    ctx.lineTo(rx + rw * 0.35, ry - rh * 0.55);
    ctx.stroke();
    ctx.fillStyle = rgba(hexToRgb(tint.dark), 0.5);
    ctx.beginPath(); ctx.ellipse(rx - rw * 0.3, ry - rh * 0.15, rw * 0.22, rh * 0.1, 0.3, 0, TAU); ctx.fill();
  }
}

function drawGrass(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.24, 0.18);
  const blade = mixHex(tint.base, '#8aa85a', v * 0.15);
  const bladeD = shade(blade, -0.35);
  const n = 7 + v * 2;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const bx = cx + (t - 0.5) * w * 0.5 + (rnd() - 0.5) * 3;
    const bh = h * (0.45 + rnd() * 0.45) * (v === 2 ? 1.1 : 1);
    const lean = (rnd() - 0.5) * w * 0.3 + (t - 0.5) * w * 0.12;
    ctx.beginPath();
    ctx.moveTo(bx - 1.4, h - 2);
    ctx.quadraticCurveTo(bx + lean * 0.4, h - 2 - bh * 0.6, bx + lean, h - 2 - bh);
    ctx.quadraticCurveTo(bx + lean * 0.4 + 1.6, h - 2 - bh * 0.55, bx + 1.4, h - 2);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? blade : bladeD;
    ctx.fill();
    ctx.strokeStyle = outOf(bladeD); ctx.lineWidth = 0.8; ctx.stroke();
  }
  if (v !== 1) {
    ctx.fillStyle = mixHex(tint.accent, '#d8b23c', 0.5);
    for (let i = 0; i < 2 + v; i++) {
      const bx = cx + (rnd() - 0.5) * w * 0.4;
      const by = h - 2 - h * (0.6 + rnd() * 0.3);
      ctx.beginPath(); ctx.ellipse(bx, by, 1.4, 2.6, 0.2, 0, TAU); ctx.fill();
    }
  }
}

function drawRuin(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const stone = mixHex('#6a6a70', tint.base, 0.2);
  const stoneD = shade(stone, -0.4);
  propShadow(ctx, w, h, w * 0.4, 0.3);
  const bx = w * 0.12, by = h - 4;
  const blocks: [number, number, number, number, number][] = v === 0
    ? [[0, 0, w * 0.4, h * 0.3, -0.02], [w * 0.36, -h * 0.06, w * 0.34, h * 0.36, 0.03], [w * 0.66, -h * 0.02, w * 0.24, h * 0.3, -0.05], [w * 0.14, -h * 0.3, w * 0.3, h * 0.28, 0.04]]
    : [[0, -h * 0.04, w * 0.3, h * 0.34, 0.03], [w * 0.26, 0, w * 0.36, h * 0.28, -0.02], [w * 0.58, -h * 0.08, w * 0.3, h * 0.38, 0.05], [w * 0.4, -h * 0.32, w * 0.26, h * 0.24, -0.06]];
  for (const [ox, oy, bw, bh, rot] of blocks) {
    ctx.save();
    ctx.translate(bx + ox, by + oy);
    ctx.rotate(rot);
    rrect(ctx, 0, -bh, bw, bh, 2);
    const g = ctx.createLinearGradient(0, -bh, 0, 0);
    g.addColorStop(0, shade(stone, 0.2)); g.addColorStop(1, stoneD);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = rgba(hexToRgb(stoneD), 0.6); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(bw * 0.3, -bh); ctx.lineTo(bw * 0.34, -bh * 0.5); ctx.lineTo(bw * 0.28, 0); ctx.stroke();
    ctx.fillStyle = rgba(hexToRgb(tint.dark), 0.45);
    ctx.beginPath(); ctx.ellipse(bw * 0.7, -bh * 0.2, bw * 0.2, bh * 0.12, 0.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = rgba(hexToRgb(stoneD), 0.5);
  for (let i = 0; i < 6; i++) {
    const px = w * (0.15 + rnd() * 0.7);
    ctx.beginPath(); ctx.ellipse(px, h - 3 - rnd() * 3, 2 + rnd() * 2.5, 1.5 + rnd() * 1.5, rnd(), 0, TAU); ctx.fill();
  }
  ctx.fillStyle = rgba(hexToRgb(tint.base), 0.4);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.ellipse(w * (0.2 + rnd() * 0.6), h - 5 - rnd() * h * 0.2, 2.5, 1.5, 0, 0, TAU); ctx.fill();
  }
}

function drawBone(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const bone = '#cfc4a8', boneD = '#8a7f68';
  propShadow(ctx, w, h, w * 0.34, 0.22);
  const gy = h - 4;
  const cx = w / 2;
  if (v === 0) {
    ctx.strokeStyle = boneD; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.arc(cx, gy, w * 0.26, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.strokeStyle = bone; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, gy, w * 0.26, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * (1.2 + i * 0.2);
      const rx = cx + Math.cos(a) * w * 0.26, ry = gy + Math.sin(a) * w * 0.26;
      ctx.strokeStyle = bone; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.cos(a) * 2, ry + Math.sin(a) * 2 + 4); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(cx, gy + 2, w * 0.09, h * 0.1, 0, 0, TAU);
    ctx.fillStyle = bone; ctx.fill();
    ctx.strokeStyle = boneD; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#2a2418';
    ctx.beginPath(); ctx.arc(cx - w * 0.03, gy + 1, 1.6, 0, 7); ctx.arc(cx + w * 0.03, gy + 1, 1.6, 0, 7); ctx.fill();
  } else if (v === 1) {
    for (let i = 0; i < 3; i++) {
      const fx = cx - w * 0.22 + i * w * 0.2, fy = gy - i * 2;
      const ang = -0.5 + i * 0.4 + rnd() * 0.2;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(ang);
      rrect(ctx, -w * 0.13, -2.2, w * 0.26, 4.4, 2.2);
      ctx.fillStyle = bone; ctx.fill();
      ctx.strokeStyle = boneD; ctx.lineWidth = 1.1; ctx.stroke();
      blob(ctx, -w * 0.13, 0, 3.4, 3, bone, boneD, 1);
      blob(ctx, w * 0.13, 0, 3.4, 3, bone, boneD, 1);
      ctx.restore();
    }
  } else {
    ctx.save();
    ctx.translate(cx, gy - 2);
    ctx.rotate(-0.35);
    rrect(ctx, -w * 0.2, -2, w * 0.4, 4, 2);
    ctx.fillStyle = bone; ctx.fill();
    ctx.strokeStyle = boneD; ctx.lineWidth = 1.1; ctx.stroke();
    blob(ctx, -w * 0.2, 0, 3.2, 2.8, bone, boneD, 1);
    blob(ctx, w * 0.2, 0, 3.2, 2.8, bone, boneD, 1);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(cx + w * 0.1, gy - 6);
    ctx.quadraticCurveTo(cx + w * 0.24, gy - 12, cx + w * 0.3, gy - 4);
    ctx.strokeStyle = bone; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = boneD; ctx.lineWidth = 1; ctx.stroke();
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.3 + i * 5, gy);
      ctx.quadraticCurveTo(cx - w * 0.28 + i * 5, gy - 5 - i * 2, cx - w * 0.2 + i * 5, gy - 3);
      ctx.strokeStyle = rgba(hexToRgb(bone), 0.8); ctx.lineWidth = 1.6; ctx.stroke();
    }
  }
}

function drawHouse(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.42, 0.34);
  const plaster = ['#c8b898', '#b8a888', '#d0c0a0', '#a89878'][v];
  const roofCol = ['#8a6a3a', '#4a525c', '#8a4a3a', '#5a4230'][v];
  const wood = '#5a4230', woodD = '#3a2a1c';
  const bodyW = w * (v === 1 ? 0.72 : 0.6), bodyH = h * (v === 2 ? 0.52 : 0.44);
  const bx = cx - bodyW / 2, by = h - 8 - bodyH;
  rrect(ctx, bx, by, bodyW, bodyH, 2);
  const wg = ctx.createLinearGradient(bx, by, bx + bodyW, by + bodyH);
  wg.addColorStop(0, shade(plaster, 0.12)); wg.addColorStop(1, shade(plaster, -0.22));
  ctx.fillStyle = wg; ctx.fill();
  ctx.strokeStyle = outOf(shade(plaster, -0.5)); ctx.lineWidth = 1.8; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(wood), 0.8); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(bx + bodyW * 0.5, by); ctx.lineTo(bx + bodyW * 0.5, by + bodyH); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx, by + bodyH * 0.5); ctx.lineTo(bx + bodyW, by + bodyH * 0.5); ctx.stroke();
  if (v === 3) {
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + bodyW, by + bodyH); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + bodyW, by); ctx.lineTo(bx, by + bodyH); ctx.stroke();
  }
  const roofH = h * 0.3, roofOver = w * 0.07;
  ctx.beginPath();
  if (v === 1) {
    ctx.moveTo(bx - roofOver, by + 2);
    ctx.lineTo(bx + bodyW * 0.5, by - roofH);
    ctx.lineTo(bx + bodyW + roofOver, by + 2);
  } else {
    ctx.moveTo(bx - roofOver, by + 2);
    ctx.lineTo(cx - bodyW * 0.18, by - roofH);
    ctx.lineTo(cx + bodyW * 0.18, by - roofH);
    ctx.lineTo(bx + bodyW + roofOver, by + 2);
  }
  ctx.closePath();
  const rg = ctx.createLinearGradient(0, by - roofH, 0, by + 2);
  rg.addColorStop(0, shade(roofCol, 0.22)); rg.addColorStop(1, shade(roofCol, -0.25));
  ctx.fillStyle = rg; ctx.fill();
  ctx.strokeStyle = outOf(shade(roofCol, -0.5)); ctx.lineWidth = 1.8; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(shade(roofCol, -0.4)), 0.7); ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const yy = by - roofH + (roofH + 2) * (i / 4);
    const half = bodyW * 0.5 + roofOver * (i / 4) + bodyW * 0.18 * (1 - i / 4);
    ctx.beginPath(); ctx.moveTo(cx - half, yy); ctx.lineTo(cx + half, yy); ctx.stroke();
  }
  const dw = bodyW * 0.22, dh = bodyH * 0.62;
  const dx = cx + (v === 2 ? -bodyW * 0.22 : bodyW * 0.18) - dw / 2, dy = by + bodyH - dh;
  ctx.beginPath();
  ctx.moveTo(dx, dy + dh);
  ctx.lineTo(dx, dy + dh * 0.3);
  ctx.quadraticCurveTo(dx + dw / 2, dy - dh * 0.12, dx + dw, dy + dh * 0.3);
  ctx.lineTo(dx + dw, dy + dh);
  ctx.closePath();
  const dg = ctx.createLinearGradient(dx, dy, dx + dw, dy + dh);
  dg.addColorStop(0, wood); dg.addColorStop(1, woodD);
  ctx.fillStyle = dg; ctx.fill();
  ctx.strokeStyle = outOf(woodD); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#c9a24a';
  ctx.beginPath(); ctx.arc(dx + dw * 0.78, dy + dh * 0.55, 1.6, 0, 7); ctx.fill();
  const winY = by + bodyH * 0.24, winS = bodyW * 0.16;
  for (const wx of v === 1 ? [cx - bodyW * 0.28, cx + bodyW * 0.28] : [cx - bodyW * 0.26]) {
    rrect(ctx, wx - winS / 2, winY, winS, winS, 1.5);
    ctx.fillStyle = '#ffd9a0'; ctx.fill();
    ctx.strokeStyle = outOf(woodD); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wx, winY); ctx.lineTo(wx, winY + winS); ctx.moveTo(wx - winS / 2, winY + winS / 2); ctx.lineTo(wx + winS / 2, winY + winS / 2); ctx.stroke();
    glowDot(ctx, wx, winY + winS / 2, winS * 1.3, '#ffb35c', 0.25);
  }
  if (v !== 0) {
    const chx = cx + bodyW * 0.3, chy = by - roofH * 0.75;
    ctx.fillStyle = '#6a5a4a';
    ctx.fillRect(chx, chy, w * 0.07, roofH * 0.7);
    ctx.strokeStyle = outOf('#3a3028'); ctx.lineWidth = 1.3;
    ctx.strokeRect(chx, chy, w * 0.07, roofH * 0.7);
    ctx.fillStyle = 'rgba(30,24,18,0.5)';
    ctx.fillRect(chx, chy, w * 0.07, 3);
  }
  ctx.fillStyle = rgba(hexToRgb(tint.dark), 0.35);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.ellipse(bx + rnd() * bodyW, by + bodyH - 2 - rnd() * 4, 3 + rnd() * 3, 1.5 + rnd(), 0, 0, TAU); ctx.fill();
  }
}

function drawLamp(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.24, 0.3);
  const iron = '#3a3a42', ironD = '#22222a';
  ctx.beginPath();
  ctx.ellipse(cx, h - 4, w * 0.2, 4, 0, 0, TAU);
  ctx.fillStyle = ironD; ctx.fill();
  ctx.strokeStyle = outOf(ironD); ctx.lineWidth = 1.2; ctx.stroke();
  const postW = w * 0.09;
  ctx.fillStyle = iron;
  ctx.fillRect(cx - postW / 2, h * 0.22, postW, h * 0.74);
  ctx.strokeStyle = outOf(ironD); ctx.lineWidth = 1.2;
  ctx.strokeRect(cx - postW / 2, h * 0.22, postW, h * 0.74);
  ctx.fillStyle = rgba(hexToRgb('#8a8a96'), 0.5);
  ctx.fillRect(cx - postW / 2 + 1, h * 0.22, 1.5, h * 0.74);
  if (v === 0) {
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.24);
    ctx.quadraticCurveTo(cx + w * 0.16, h * 0.16, cx + w * 0.2, h * 0.24);
    ctx.strokeStyle = iron; ctx.lineWidth = 2.4; ctx.stroke();
  }
  const lx = v === 0 ? cx + w * 0.2 : cx;
  const ly = v === 0 ? h * 0.26 : h * 0.14;
  const lw2 = w * 0.17, lh2 = h * 0.1;
  glowDot(ctx, lx, ly + lh2 / 2, lw2 * 2.4, '#ffb35c', 0.35);
  ctx.beginPath();
  ctx.moveTo(lx - lw2 / 2, ly);
  ctx.lineTo(lx + lw2 / 2, ly);
  ctx.lineTo(lx + lw2 * 0.36, ly + lh2);
  ctx.lineTo(lx - lw2 * 0.36, ly + lh2);
  ctx.closePath();
  const lg = ctx.createLinearGradient(lx, ly, lx, ly + lh2);
  lg.addColorStop(0, '#ffe9b0'); lg.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = lg; ctx.fill();
  ctx.strokeStyle = outOf(ironD); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(lx - lw2 * 0.62, ly);
  ctx.lineTo(lx, ly - lh2 * 0.5);
  ctx.lineTo(lx + lw2 * 0.62, ly);
  ctx.closePath();
  ctx.fillStyle = iron; ctx.fill();
  ctx.strokeStyle = outOf(ironD); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath(); ctx.arc(lx, ly - lh2 * 0.55, 1.6, 0, 7);
  ctx.fillStyle = tint.accent; ctx.fill();
  void rnd;
}

function drawWell(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.38, 0.34);
  const stone = '#6a6660', stoneD = '#4a4640';
  const wood = '#5a4230', woodD = '#3a2a1c';
  const ringY = h - 16, ringRx = w * 0.3, ringRy = h * 0.07;
  ctx.beginPath();
  ctx.ellipse(cx, ringY + 8, ringRx, ringRy, 0, 0, Math.PI);
  ctx.lineTo(cx - ringRx, ringY);
  ctx.ellipse(cx, ringY, ringRx, ringRy, 0, Math.PI, 0, true);
  ctx.closePath();
  const sg = ctx.createLinearGradient(cx - ringRx, 0, cx + ringRx, 0);
  sg.addColorStop(0, stoneD); sg.addColorStop(0.5, stone); sg.addColorStop(1, shade(stone, -0.3));
  ctx.fillStyle = sg; ctx.fill();
  ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, ringY, ringRx, ringRy, 0, 0, TAU);
  ctx.fillStyle = '#181410'; ctx.fill();
  ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, ringY + 2, ringRx * 0.82, ringRy * 0.7, 0, 0, TAU);
  ctx.fillStyle = 'rgba(60,80,110,0.5)'; ctx.fill();
  ctx.strokeStyle = rgba(hexToRgb(stoneD), 0.6); ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.15 + i * 0.18);
    const px = cx + Math.cos(a) * ringRx, py = ringY + Math.sin(a) * ringRy + 6;
    ctx.beginPath(); ctx.moveTo(px, py - 5); ctx.lineTo(px, py + 3); ctx.stroke();
  }
  for (const s of [-1, 1]) {
    ctx.fillStyle = wood;
    ctx.fillRect(cx + s * ringRx * 0.8 - 2.5, h * 0.24, 5, ringY - h * 0.24 + 8);
    ctx.strokeStyle = outOf(woodD); ctx.lineWidth = 1.2;
    ctx.strokeRect(cx + s * ringRx * 0.8 - 2.5, h * 0.24, 5, ringY - h * 0.24 + 8);
  }
  ctx.beginPath();
  ctx.moveTo(cx - ringRx * 1.05, h * 0.28);
  ctx.lineTo(cx, h * 0.1);
  ctx.lineTo(cx + ringRx * 1.05, h * 0.28);
  ctx.closePath();
  const rg = ctx.createLinearGradient(0, h * 0.1, 0, h * 0.28);
  rg.addColorStop(0, shade(wood, 0.2)); rg.addColorStop(1, woodD);
  ctx.fillStyle = rg; ctx.fill();
  ctx.strokeStyle = outOf(woodD); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = woodD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - ringRx * 0.8, h * 0.26); ctx.lineTo(cx + ringRx * 0.8, h * 0.26); ctx.stroke();
  ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(cx, h * 0.26); ctx.lineTo(cx, ringY - 6); ctx.stroke();
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(cx - 5, ringY - 10);
  ctx.lineTo(cx + 5, ringY - 10);
  ctx.lineTo(cx + 4, ringY - 3);
  ctx.lineTo(cx - 4, ringY - 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outOf(woodD); ctx.lineWidth = 1.2; ctx.stroke();
  void tint; void rnd; void v;
}

function drawBanner(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.2, 0.28);
  const cloth = v === 0 ? '#7a2a2a' : '#2a3a6a';
  const clothD = shade(cloth, -0.35);
  const wood = '#4a3626';
  ctx.fillStyle = wood;
  ctx.fillRect(cx - 2, h * 0.08, 4, h * 0.88);
  ctx.strokeStyle = outOf('#2a1c10'); ctx.lineWidth = 1;
  ctx.strokeRect(cx - 2, h * 0.08, 4, h * 0.88);
  ctx.beginPath(); ctx.arc(cx, h * 0.06, 3.4, 0, 7);
  ctx.fillStyle = '#c9a24a'; ctx.fill();
  ctx.strokeStyle = outOf('#8a6a24'); ctx.lineWidth = 1; ctx.stroke();
  ctx.strokeStyle = wood; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(cx - w * 0.3, h * 0.14); ctx.lineTo(cx + w * 0.3, h * 0.14); ctx.stroke();
  const bw = w * 0.52, bh = h * 0.56;
  ctx.beginPath();
  ctx.moveTo(cx - bw / 2, h * 0.15);
  ctx.lineTo(cx + bw / 2, h * 0.15);
  ctx.lineTo(cx + bw / 2, h * 0.15 + bh);
  const tips = 3;
  for (let i = tips; i >= 0; i--) {
    const t = i / tips;
    ctx.lineTo(cx - bw / 2 + bw * t, h * 0.15 + bh - (i % 2 === 0 ? 0 : bh * 0.12) + Math.sin(t * 5 + v) * 2);
  }
  ctx.closePath();
  const cg = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
  cg.addColorStop(0, clothD); cg.addColorStop(0.45, cloth); cg.addColorStop(0.55, shade(cloth, 0.15)); cg.addColorStop(1, clothD);
  ctx.fillStyle = cg; ctx.fill();
  ctx.strokeStyle = outOf(clothD); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb('#c9a24a'), 0.8); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(cx, h * 0.15 + bh * 0.42, bw * 0.2, 0, TAU); ctx.stroke();
  if (v === 0) {
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.15 + bh * 0.28);
    ctx.quadraticCurveTo(cx + bw * 0.1, h * 0.15 + bh * 0.42, cx, h * 0.15 + bh * 0.56);
    ctx.quadraticCurveTo(cx - bw * 0.1, h * 0.15 + bh * 0.42, cx, h * 0.15 + bh * 0.28);
    ctx.fillStyle = '#c9a24a'; ctx.fill();
  } else {
    ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(cx - bw * 0.12, h * 0.15 + bh * 0.3); ctx.lineTo(cx + bw * 0.12, h * 0.15 + bh * 0.54); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + bw * 0.12, h * 0.15 + bh * 0.3); ctx.lineTo(cx - bw * 0.12, h * 0.15 + bh * 0.54); ctx.stroke();
  }
  ctx.strokeStyle = rgba(hexToRgb(clothD), 0.6); ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - bw / 2 + bw * (i / 3), h * 0.16);
    ctx.quadraticCurveTo(cx - bw / 2 + bw * (i / 3) + 2, h * 0.15 + bh * 0.6, cx - bw / 2 + bw * (i / 3), h * 0.15 + bh * 0.9);
    ctx.stroke();
  }
  void tint; void rnd;
}

function drawCrate(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.34, 0.3);
  const wood = v === 0 ? '#7a5a38' : '#6a4a2c';
  const woodD = shade(wood, -0.4);
  const bw = w * (v === 0 ? 0.62 : 0.54), bh = h * (v === 0 ? 0.66 : 0.58);
  const bx = cx - bw / 2, by = h - 6 - bh;
  const topD = h * 0.1;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + topD, by - topD);
  ctx.lineTo(bx + bw + topD, by - topD);
  ctx.lineTo(bx + bw, by);
  ctx.closePath();
  ctx.fillStyle = shade(wood, 0.22); ctx.fill();
  ctx.strokeStyle = outOf(woodD); ctx.lineWidth = 1.4; ctx.stroke();
  rrect(ctx, bx, by, bw, bh, 1.5);
  const fg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  fg.addColorStop(0, wood); fg.addColorStop(1, woodD);
  ctx.fillStyle = fg; ctx.fill();
  ctx.strokeStyle = outOf(woodD); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(woodD), 0.8); ctx.lineWidth = 1.2;
  if (v === 0) {
    ctx.beginPath();
    ctx.moveTo(bx, by); ctx.lineTo(bx + bw, by + bh);
    ctx.moveTo(bx + bw, by); ctx.lineTo(bx, by + bh);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(bx, by + bh * 0.5); ctx.lineTo(bx + bw, by + bh * 0.5);
    ctx.moveTo(bx + bw * 0.5, by); ctx.lineTo(bx + bw * 0.5, by + bh);
    ctx.stroke();
  }
  ctx.fillStyle = '#4a4a52';
  for (const [px, py] of [[bx, by], [bx + bw - 5, by], [bx, by + bh - 5], [bx + bw - 5, by + bh - 5]] as const) {
    ctx.fillRect(px, py, 5, 5);
  }
  void tint; void rnd;
}

function drawBarrel(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.3, 0.3);
  const wood = v === 0 ? '#6a4a2c' : '#5a3a24';
  const woodD = shade(wood, -0.4);
  const bw = w * 0.56, bh = h * 0.78;
  const bx = cx - bw / 2, by = h - 5 - bh;
  ctx.beginPath();
  ctx.moveTo(bx + bw * 0.12, by);
  ctx.quadraticCurveTo(bx - bw * 0.08, by + bh * 0.5, bx + bw * 0.12, by + bh);
  ctx.lineTo(bx + bw * 0.88, by + bh);
  ctx.quadraticCurveTo(bx + bw * 1.08, by + bh * 0.5, bx + bw * 0.88, by);
  ctx.closePath();
  const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  g.addColorStop(0, woodD); g.addColorStop(0.4, wood); g.addColorStop(0.6, shade(wood, 0.18)); g.addColorStop(1, woodD);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = outOf(woodD); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(woodD), 0.7); ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const sx = bx + bw * (0.12 + i * 0.19);
    ctx.beginPath(); ctx.moveTo(sx, by + 2); ctx.quadraticCurveTo(sx + (i - 2) * 2, by + bh * 0.5, sx, by + bh - 2); ctx.stroke();
  }
  ctx.strokeStyle = '#4a4a52'; ctx.lineWidth = 2.6;
  for (const yy of [0.22, 0.78]) {
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.06, by + bh * yy);
    ctx.quadraticCurveTo(cx, by + bh * yy + 3, bx + bw * 0.94, by + bh * yy);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(cx, by, bw * 0.38, bh * 0.07, 0, 0, TAU);
  ctx.fillStyle = shade(wood, 0.25); ctx.fill();
  ctx.strokeStyle = outOf(woodD); ctx.lineWidth = 1.3; ctx.stroke();
  if (v === 1) {
    ctx.fillStyle = 'rgba(122,42,42,0.5)';
    ctx.beginPath(); ctx.ellipse(cx + bw * 0.1, by + bh * 0.3, bw * 0.12, bh * 0.08, 0.4, 0, TAU); ctx.fill();
  }
  void tint; void rnd;
}

function drawPillar(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.32, 0.32);
  const stone = mixHex('#7a7a82', tint.base, 0.2);
  const stoneD = shade(stone, -0.4);
  const pw = w * 0.42;
  const baseH = h * 0.08, capH = v === 0 ? h * 0.08 : 0;
  const shaftTop = v === 0 ? h * 0.14 : h * 0.3;
  rrect(ctx, cx - pw * 0.72, h - 6 - baseH, pw * 1.44, baseH, 2);
  ctx.fillStyle = shade(stone, -0.15); ctx.fill();
  ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - pw / 2, h - 6 - baseH);
  if (v === 1) {
    ctx.lineTo(cx - pw / 2 + 2, shaftTop + 8);
    ctx.lineTo(cx - pw * 0.2, shaftTop);
    ctx.lineTo(cx + pw * 0.1, shaftTop + 10);
    ctx.lineTo(cx + pw * 0.3, shaftTop + 2);
    ctx.lineTo(cx + pw / 2, shaftTop + 12);
  } else {
    ctx.lineTo(cx - pw / 2, shaftTop);
    ctx.lineTo(cx + pw / 2, shaftTop);
  }
  ctx.lineTo(cx + pw / 2, h - 6 - baseH);
  ctx.closePath();
  const g = ctx.createLinearGradient(cx - pw / 2, 0, cx + pw / 2, 0);
  g.addColorStop(0, stoneD); g.addColorStop(0.45, stone); g.addColorStop(0.65, shade(stone, 0.2)); g.addColorStop(1, shade(stone, -0.3));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(stoneD), 0.55); ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const fx = cx - pw / 2 + pw * (i / 4);
    ctx.beginPath(); ctx.moveTo(fx, shaftTop + 6); ctx.lineTo(fx, h - 8 - baseH); ctx.stroke();
  }
  if (v === 0) {
    rrect(ctx, cx - pw * 0.68, shaftTop - capH, pw * 1.36, capH, 2);
    ctx.fillStyle = shade(stone, 0.1); ctx.fill();
    ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.strokeStyle = rgba(hexToRgb(stoneD), 0.7); ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - pw * 0.2, shaftTop + (h - shaftTop) * 0.4);
  ctx.lineTo(cx + pw * 0.05, shaftTop + (h - shaftTop) * 0.55);
  ctx.lineTo(cx - pw * 0.1, shaftTop + (h - shaftTop) * 0.72);
  ctx.stroke();
  ctx.fillStyle = rgba(hexToRgb(tint.dark), 0.4);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(cx + (rnd() - 0.5) * pw, h - 8 - rnd() * 6, 2.5, 1.5, 0, 0, TAU); ctx.fill();
  }
}

function drawCrystal(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  const gy = h - 4;
  propShadow(ctx, w, h, w * 0.3, 0.3);
  const crys = mixHex(tint.accent, '#9ad8ff', 0.35);
  const crysD = shade(crys, -0.45);
  const shards: [number, number, number, number][] = v === 0
    ? [[cx, gy, w * 0.16, h * 0.72], [cx - w * 0.2, gy, w * 0.11, h * 0.44], [cx + w * 0.22, gy, w * 0.1, h * 0.38]]
    : v === 1
      ? [[cx - w * 0.22, gy, w * 0.12, h * 0.4], [cx + w * 0.02, gy, w * 0.17, h * 0.66], [cx + w * 0.24, gy, w * 0.1, h * 0.34]]
      : [[cx - w * 0.12, gy, w * 0.1, h * 0.36], [cx + w * 0.1, gy, w * 0.12, h * 0.44], [cx, gy - 2, w * 0.08, h * 0.3]];
  glowDot(ctx, cx, gy - h * 0.3, w * 0.55, crys, 0.22);
  for (const [sx, sy, sw, sh] of shards) {
    ctx.beginPath();
    ctx.moveTo(sx - sw / 2, sy);
    ctx.lineTo(sx - sw * 0.36, sy - sh * 0.72);
    ctx.lineTo(sx, sy - sh);
    ctx.lineTo(sx + sw * 0.36, sy - sh * 0.72);
    ctx.lineTo(sx + sw / 2, sy);
    ctx.closePath();
    const g = ctx.createLinearGradient(sx - sw / 2, sy, sx + sw / 2, sy - sh);
    g.addColorStop(0, crysD); g.addColorStop(0.5, crys); g.addColorStop(1, shade(crys, 0.35));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = outOf(crysD); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(sx - sw * 0.1, sy - sh * 0.15); ctx.lineTo(sx - sw * 0.05, sy - sh * 0.75); ctx.lineTo(sx, sy - sh * 0.92); ctx.stroke();
    ctx.strokeStyle = rgba(hexToRgb(crysD), 0.6); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx + sw * 0.15, sy - sh * 0.2); ctx.lineTo(sx + sw * 0.2, sy - sh * 0.55); ctx.stroke();
  }
  ctx.fillStyle = mixHex('#5a5a62', tint.base, 0.25);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.ellipse(cx + (rnd() - 0.5) * w * 0.5, gy - rnd() * 3, 3 + rnd() * 3, 2 + rnd() * 1.5, 0, 0, TAU); ctx.fill();
  }
}

function drawGrave(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.34, 0.28);
  const dirt = mixHex('#4a3a2c', tint.dark, 0.4);
  ctx.beginPath();
  ctx.ellipse(cx, h - 6, w * 0.36, h * 0.09, 0, 0, TAU);
  ctx.fillStyle = dirt; ctx.fill();
  ctx.strokeStyle = outOf(shade(dirt, -0.4)); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(shade(dirt, 0.2)), 0.5); ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.25 + i * w * 0.15, h - 8);
    ctx.quadraticCurveTo(cx - w * 0.22 + i * w * 0.15, h - 12, cx - w * 0.18 + i * w * 0.15, h - 8);
    ctx.stroke();
  }
  const stone = mixHex('#6a6a72', tint.base, 0.15);
  const stoneD = shade(stone, -0.4);
  const sw = w * 0.34, sh = h * 0.52;
  ctx.save();
  ctx.translate(cx + (v === 1 ? 3 : -1), h - 8);
  ctx.rotate(v === 1 ? 0.09 : -0.04);
  ctx.beginPath();
  ctx.moveTo(-sw / 2, 0);
  ctx.lineTo(-sw / 2, -sh + sw * 0.5);
  ctx.quadraticCurveTo(-sw / 2, -sh - sw * 0.1, 0, -sh - sw * 0.12);
  ctx.quadraticCurveTo(sw / 2, -sh - sw * 0.1, sw / 2, -sh + sw * 0.5);
  ctx.lineTo(sw / 2, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(-sw / 2, -sh, sw / 2, 0);
  g.addColorStop(0, shade(stone, 0.18)); g.addColorStop(1, stoneD);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.5; ctx.stroke();
  if (v === 0) {
    ctx.strokeStyle = rgba(hexToRgb(stoneD), 0.8); ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-sw * 0.2, -sh * 0.62); ctx.lineTo(sw * 0.15, -sh * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-sw * 0.1, -sh * 0.42); ctx.lineTo(sw * 0.2, -sh * 0.34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sw * 0.3, -sh * 0.7); ctx.lineTo(sw * 0.1, -sh * 0.2); ctx.stroke();
  } else {
    ctx.strokeStyle = rgba(hexToRgb('#c9a24a'), 0.6); ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(0, -sh * 0.55, sw * 0.22, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -sh * 0.72); ctx.lineTo(0, -sh * 0.38); ctx.stroke();
  }
  ctx.fillStyle = rgba(hexToRgb(tint.dark), 0.45);
  ctx.beginPath(); ctx.ellipse(-sw * 0.25, -sh * 0.15, sw * 0.18, sh * 0.1, 0.3, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rgba(hexToRgb(tint.base), 0.6); ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const gx = cx + (rnd() - 0.5) * w * 0.6;
    ctx.beginPath(); ctx.moveTo(gx, h - 5); ctx.quadraticCurveTo(gx + 1, h - 9, gx + 3, h - 11); ctx.stroke();
  }
}

function drawLava(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2, cy = h - 6;
  const rx = w * 0.44, ry = h * 0.3;
  ctx.fillStyle = 'rgba(20,10,6,0.5)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 2, rx * 1.08, ry * 1.1, 0, 0, TAU); ctx.fill();
  ctx.beginPath();
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const jr = 0.82 + rnd() * 0.3;
    const px = cx + Math.cos(a) * rx * jr, py = cy + Math.sin(a) * ry * jr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#2a140c'; ctx.fill();
  ctx.strokeStyle = '#180a06'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.save();
  ctx.clip();
  const lg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
  lg.addColorStop(0, v === 0 ? '#ffd23c' : '#ffe98a');
  lg.addColorStop(0.45, '#ff8a2c');
  lg.addColorStop(0.8, '#c83a10');
  lg.addColorStop(1, '#6a1c08');
  ctx.fillStyle = lg;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  ctx.strokeStyle = 'rgba(255,230,140,0.85)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < (v === 0 ? 4 : 6); i++) {
    const a = rnd() * TAU;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rx * 0.15, cy + Math.sin(a) * ry * 0.15);
    let px = cx, py = cy;
    for (let s = 0; s < 3; s++) {
      px += Math.cos(a + (rnd() - 0.5)) * rx * 0.22;
      py += Math.sin(a + (rnd() - 0.5)) * ry * 0.3;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(60,20,10,0.75)';
  for (let i = 0; i < (v === 0 ? 6 : 3); i++) {
    const a = rnd() * TAU, d = rnd() * 0.8;
    ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 3 + rnd() * 5, 2 + rnd() * 3, rnd(), 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,240,180,0.9)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(cx + (rnd() - 0.5) * rx * 1.2, cy + (rnd() - 0.5) * ry * 1.2, 1 + rnd() * 1.6, 0, 7); ctx.fill();
  }
  ctx.restore();
  glowDot(ctx, cx, cy, rx * 0.9, '#ff8a2c', 0.3);
  ctx.strokeStyle = rgba(hexToRgb(tint.accent), 0.3); ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const sx = cx + (rnd() - 0.5) * rx;
    ctx.beginPath();
    ctx.moveTo(sx, cy - ry * 0.4);
    ctx.quadraticCurveTo(sx + 3, cy - ry * 0.9, sx - 1, cy - ry * 1.3);
    ctx.stroke();
  }
}

function drawObelisk(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.3, 0.34);
  const stone = mixHex('#3a3a44', tint.dark, 0.3);
  const stoneD = shade(stone, -0.45);
  const ow = w * (v === 0 ? 0.34 : 0.4);
  const topY = h * (v === 0 ? 0.08 : 0.16);
  ctx.save();
  ctx.translate(cx, h - 5);
  ctx.rotate(v === 1 ? 0.05 : -0.02);
  ctx.translate(-cx, -(h - 5));
  ctx.beginPath();
  ctx.moveTo(cx - ow / 2, h - 5);
  ctx.lineTo(cx - ow * 0.3, topY + h * 0.06);
  ctx.lineTo(cx, topY);
  ctx.lineTo(cx + ow * 0.3, topY + h * 0.06);
  ctx.lineTo(cx + ow / 2, h - 5);
  ctx.closePath();
  const g = ctx.createLinearGradient(cx - ow / 2, 0, cx + ow / 2, 0);
  g.addColorStop(0, stoneD); g.addColorStop(0.5, stone); g.addColorStop(0.7, shade(stone, 0.22)); g.addColorStop(1, shade(stone, -0.3));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = rgba(hexToRgb(tint.accent), 0.9);
  const runes = v === 0 ? 5 : 3;
  for (let i = 0; i < runes; i++) {
    const ry = topY + h * 0.14 + i * (h * 0.68 / runes);
    const rw2 = ow * 0.16;
    ctx.fillRect(cx - rw2 / 2, ry, rw2, 2.4);
    if (i % 2 === 0) ctx.fillRect(cx - rw2 * 0.9, ry + 4, rw2 * 0.7, 2);
    glowDot(ctx, cx, ry + 1.2, rw2 * 1.6, tint.accent, 0.35);
  }
  ctx.strokeStyle = rgba(hexToRgb(stoneD), 0.7); ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - ow * 0.2, h * 0.5);
  ctx.lineTo(cx + ow * 0.05, h * 0.62);
  ctx.lineTo(cx - ow * 0.1, h * 0.78);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = mixHex('#4a4a52', tint.base, 0.2);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(cx + (rnd() - 0.5) * w * 0.6, h - 5 - rnd() * 3, 2.5 + rnd() * 2, 1.6 + rnd(), 0, 0, TAU); ctx.fill();
  }
}

function drawEmber(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  const gy = h - 4;
  propShadow(ctx, w, h, w * 0.26, 0.2);
  if (v === 2) {
    ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const sx = cx + (i - 1) * w * 0.16;
      ctx.beginPath();
      ctx.moveTo(sx, gy);
      ctx.quadraticCurveTo(sx + (i - 1) * 3, gy - h * 0.3, sx + (i - 1) * 5, gy - h * (0.45 + i * 0.08));
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const bx = cx + (i - 1) * w * 0.16 + (i - 1) * 5;
      const by = gy - h * (0.45 + i * 0.08);
      glowDot(ctx, bx, by, w * 0.22, '#ff8a3c', 0.5);
      ctx.beginPath(); ctx.arc(bx, by, 2.2 + i * 0.4, 0, 7);
      ctx.fillStyle = i === 1 ? '#ffd23c' : '#ff8a3c'; ctx.fill();
    }
  } else {
    const n = v === 0 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const px = cx + (rnd() - 0.5) * w * 0.5;
      const py = gy - rnd() * h * 0.16;
      const pr = 4 + rnd() * 4.5;
      blob(ctx, px, py, pr, pr * 0.6, '#241410', '#140a06', 1.2);
      const hot = rnd() < 0.7;
      if (hot) {
        glowDot(ctx, px, py - 1, pr * 1.5, '#ff8a3c', 0.45);
        ctx.beginPath(); ctx.arc(px, py - pr * 0.2, pr * 0.4, 0, 7);
        ctx.fillStyle = '#ffb35c'; ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(255,180,90,0.8)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(cx + (rnd() - 0.5) * w * 0.4, gy - h * (0.3 + rnd() * 0.4), 0.9, 0, 7); ctx.fill();
    }
  }
  void tint;
}

function drawBrazier(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.3, 0.32);
  const metal = v === 0 ? '#4a4a52' : mixHex('#5a5a62', tint.base, 0.2);
  const metalD = shade(metal, -0.45);
  const bowlY = h * 0.42, bowlRx = w * 0.3, bowlRy = h * 0.08;
  if (v === 0) {
    for (const s of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * bowlRx * 0.5, bowlY + bowlRy);
      ctx.lineTo(cx + s * bowlRx * 0.8, h - 4);
      ctx.strokeStyle = outOf(metalD); ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = metal; ctx.lineWidth = 2.6; ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - bowlRx * 0.4, bowlY + bowlRy);
    ctx.lineTo(cx - bowlRx * 0.55, h - 5);
    ctx.lineTo(cx + bowlRx * 0.55, h - 5);
    ctx.lineTo(cx + bowlRx * 0.4, bowlY + bowlRy);
    ctx.closePath();
    const g = ctx.createLinearGradient(cx - bowlRx * 0.5, 0, cx + bowlRx * 0.5, 0);
    g.addColorStop(0, metalD); g.addColorStop(0.5, metal); g.addColorStop(1, shade(metal, -0.3));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = outOf(metalD); ctx.lineWidth = 1.5; ctx.stroke();
    rrect(ctx, cx - bowlRx * 0.7, h - 8, bowlRx * 1.4, 5, 2);
    ctx.fillStyle = shade(metal, -0.2); ctx.fill();
    ctx.strokeStyle = outOf(metalD); ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(cx, bowlY + bowlRy * 0.7, bowlRx, bowlRy, 0, 0, Math.PI);
  ctx.lineTo(cx - bowlRx, bowlY);
  ctx.ellipse(cx, bowlY, bowlRx, bowlRy, 0, Math.PI, 0, true);
  ctx.closePath();
  const bg = ctx.createLinearGradient(cx - bowlRx, 0, cx + bowlRx, 0);
  bg.addColorStop(0, metalD); bg.addColorStop(0.5, metal); bg.addColorStop(1, shade(metal, -0.35));
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = outOf(metalD); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, bowlY, bowlRx * 0.88, bowlRy * 0.7, 0, 0, TAU);
  ctx.fillStyle = '#241410'; ctx.fill();
  ctx.fillStyle = '#ff6a2c';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(cx + (rnd() - 0.5) * bowlRx * 1.2, bowlY + (rnd() - 0.5) * bowlRy * 0.8, 1.4 + rnd() * 1.4, 0, 7); ctx.fill();
  }
  glowDot(ctx, cx, bowlY - h * 0.12, w * 0.42, '#ff8a3c', 0.4);
  const flame = (fx: number, fy: number, fw: number, fh: number, col: string) => {
    ctx.beginPath();
    ctx.moveTo(fx - fw / 2, fy);
    ctx.quadraticCurveTo(fx - fw * 0.4, fy - fh * 0.5, fx - fw * 0.1, fy - fh * 0.7);
    ctx.quadraticCurveTo(fx, fy - fh, fx + fw * 0.12, fy - fh * 0.62);
    ctx.quadraticCurveTo(fx + fw * 0.42, fy - fh * 0.45, fx + fw / 2, fy);
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
  };
  flame(cx, bowlY + 1, bowlRx * 1.1, h * 0.3, '#e85a1c');
  flame(cx - bowlRx * 0.15, bowlY + 1, bowlRx * 0.7, h * 0.22, '#ff9a3c');
  flame(cx + bowlRx * 0.2, bowlY + 1, bowlRx * 0.5, h * 0.16, '#ffd23c');
  ctx.fillStyle = 'rgba(255,240,180,0.9)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(cx + (rnd() - 0.5) * bowlRx, bowlY - h * (0.2 + rnd() * 0.22), 0.9, 0, 7); ctx.fill();
  }
}

function drawThrone(ctx: CanvasRenderingContext2D, v: number, w: number, h: number, tint: AreaTint, rnd: () => number): void {
  const cx = w / 2;
  propShadow(ctx, w, h, w * 0.42, 0.38);
  const stone = mixHex('#4a4452', tint.dark, 0.3);
  const stoneD = shade(stone, -0.45);
  const gold = '#c9a24a', goldD = '#8a6a24';
  rrect(ctx, cx - w * 0.36, h - 10, w * 0.72, 8, 2);
  ctx.fillStyle = shade(stone, -0.15); ctx.fill();
  ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.4; ctx.stroke();
  rrect(ctx, cx - w * 0.3, h - 18, w * 0.6, 8, 2);
  ctx.fillStyle = stone; ctx.fill();
  ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.4; ctx.stroke();
  const seatY = h - 44;
  rrect(ctx, cx - w * 0.26, seatY, w * 0.52, h * 0.1, 3);
  const sg = ctx.createLinearGradient(0, seatY, 0, seatY + h * 0.1);
  sg.addColorStop(0, shade(stone, 0.15)); sg.addColorStop(1, stoneD);
  ctx.fillStyle = sg; ctx.fill();
  ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.2, seatY + 2);
  ctx.lineTo(cx + w * 0.2, seatY + 2);
  ctx.lineTo(cx + w * 0.16, seatY + h * 0.07);
  ctx.lineTo(cx - w * 0.16, seatY + h * 0.07);
  ctx.closePath();
  ctx.fillStyle = '#5a1c24'; ctx.fill();
  ctx.strokeStyle = outOf('#3a1018'); ctx.lineWidth = 1.2; ctx.stroke();
  const backTop = h * 0.06;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.22, seatY + 4);
  ctx.lineTo(cx - w * 0.24, backTop + h * 0.1);
  ctx.lineTo(cx - w * 0.12, backTop);
  ctx.lineTo(cx, backTop + h * 0.05);
  ctx.lineTo(cx + w * 0.12, backTop);
  ctx.lineTo(cx + w * 0.24, backTop + h * 0.1);
  ctx.lineTo(cx + w * 0.22, seatY + 4);
  ctx.closePath();
  const bg = ctx.createLinearGradient(cx - w * 0.24, backTop, cx + w * 0.24, seatY);
  bg.addColorStop(0, stoneD); bg.addColorStop(0.5, stone); bg.addColorStop(1, shade(stone, -0.3));
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.8; ctx.stroke();
  ctx.strokeStyle = rgba(hexToRgb(gold), 0.7); ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.16, seatY - 4);
  ctx.lineTo(cx - w * 0.17, backTop + h * 0.12);
  ctx.lineTo(cx, backTop + h * 0.07);
  ctx.lineTo(cx + w * 0.17, backTop + h * 0.12);
  ctx.lineTo(cx + w * 0.16, seatY - 4);
  ctx.stroke();
  glowDot(ctx, cx, backTop + h * 0.14, w * 0.14, tint.accent, 0.4);
  ctx.beginPath();
  ctx.moveTo(cx, backTop + h * 0.08);
  ctx.lineTo(cx - w * 0.05, backTop + h * 0.15);
  ctx.lineTo(cx - w * 0.03, backTop + h * 0.22);
  ctx.lineTo(cx + w * 0.03, backTop + h * 0.22);
  ctx.lineTo(cx + w * 0.05, backTop + h * 0.15);
  ctx.closePath();
  ctx.fillStyle = gold; ctx.fill();
  ctx.strokeStyle = outOf(goldD); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.arc(cx - w * 0.018, backTop + h * 0.15, 1.6, 0, 7); ctx.arc(cx + w * 0.018, backTop + h * 0.15, 1.6, 0, 7); ctx.fill();
  for (const s of [-1, 1]) {
    rrect(ctx, cx + s * w * 0.26 - w * 0.04, seatY - h * 0.1, w * 0.08, h * 0.14, 2);
    ctx.fillStyle = shade(stone, 0.05); ctx.fill();
    ctx.strokeStyle = outOf(stoneD); ctx.lineWidth = 1.3; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + s * w * 0.26, seatY - h * 0.11, w * 0.035, 0, 7);
    ctx.fillStyle = gold; ctx.fill();
    ctx.strokeStyle = outOf(goldD); ctx.lineWidth = 1.1; ctx.stroke();
  }
  ctx.fillStyle = rgba(hexToRgb(stoneD), 0.5);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.ellipse(cx + (rnd() - 0.5) * w * 0.5, h - 6 - rnd() * 4, 2.5, 1.5, 0, 0, TAU); ctx.fill();
  }
  void v;
}

interface ValueNoise { cells: number; data: Float32Array }

function makeValueNoise(seed: number, cells: number): ValueNoise {
  const rnd = mulberry32(seed);
  const data = new Float32Array(cells * cells);
  for (let i = 0; i < data.length; i++) data[i] = rnd();
  return { cells, data };
}

function sampleVA(n: ValueNoise, _cells: number, u: number, v: number): number {
  const c = n.cells;
  const x = u * c, y = v * c;
  const xi = Math.floor(x), yi = Math.floor(y);
  const x0 = ((xi % c) + c) % c, y0 = ((yi % c) + c) % c;
  const x1 = (x0 + 1) % c, y1 = (y0 + 1) % c;
  const fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = n.data[y0 * c + x0], b = n.data[y0 * c + x1];
  const d = n.data[y1 * c + x0], e = n.data[y1 * c + x1];
  return lerpN(lerpN(a, b, sx), lerpN(d, e, sx), sy);
}

function groundTown(ctx: CanvasRenderingContext2D, rnd: () => number, def: AreaDef): void {
  const S = 1024;
  for (let p = 0; p < 3; p++) {
    const y0 = 180 + p * 320 + rnd() * 60;
    for (let i = 0; i < 110; i++) {
      const t = i / 110;
      const x = 40 + t * (S - 80);
      const y = y0 + Math.sin(t * Math.PI * 2 + p * 2) * 70 + (rnd() - 0.5) * 30;
      const col = mixHex(def.ground2, '#8a8070', 0.35 + rnd() * 0.25);
      ctx.beginPath();
      ctx.ellipse(x, y, 8 + rnd() * 7, 5 + rnd() * 4, rnd() * 0.6, 0, TAU);
      ctx.fillStyle = rgba(hexToRgb(col), 0.45);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,16,12,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.arc(512, 512, 150, 0, TAU);
  ctx.strokeStyle = 'rgba(138,128,112,0.25)';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 300; i++) {
    const x = rnd() * S, y = rnd() * S;
    if (rnd() < 0.55) {
      ctx.strokeStyle = 'rgba(90,110,60,0.3)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 2, y - 5, x + 4 + rnd() * 2, y - 8 - rnd() * 3);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(30,24,18,0.18)';
      ctx.beginPath();
      ctx.ellipse(x, y, 1.5 + rnd() * 2, 1 + rnd(), 0, 0, TAU);
      ctx.fill();
    }
  }
}

function groundFields(ctx: CanvasRenderingContext2D, rnd: () => number, def: AreaDef): void {
  const S = 1024;
  const straw = mixHex(def.ground2, '#a89858', 0.5);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * S, y = rnd() * S;
    const len = 4 + rnd() * 8;
    const lean = (rnd() - 0.5) * 6;
    ctx.strokeStyle = rgba(hexToRgb(rnd() < 0.5 ? straw : shade(def.ground2, 0.15)), 0.3 + rnd() * 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.5, y - len * 0.6, x + lean, y - len);
    ctx.stroke();
  }
  for (let i = 0; i < 40; i++) {
    const x = rnd() * S, y = rnd() * S, r = 20 + rnd() * 50;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(58,48,32,0.22)');
    g.addColorStop(1, 'rgba(58,48,32,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  for (let i = 0; i < 120; i++) {
    const x = rnd() * S, y = rnd() * S;
    ctx.fillStyle = 'rgba(40,34,26,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y, 1.5 + rnd() * 2.5, 1 + rnd() * 1.5, rnd(), 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S, y = rnd() * S;
    ctx.fillStyle = 'rgba(24,20,14,0.3)';
    ctx.beginPath(); ctx.ellipse(x, y, 2.4, 1.8, 0.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 5, y + 2, 2.4, 1.8, 0.3, 0, TAU); ctx.fill();
  }
}

function groundHollow(ctx: CanvasRenderingContext2D, rnd: () => number, def: AreaDef): void {
  const S = 1024;
  const tile = 96;
  const stone = mixHex(def.ground2, '#6a6a78', 0.45);
  for (let ty = 0; ty < S / tile; ty++) {
    for (let tx = 0; tx < S / tile; tx++) {
      const x = tx * tile + (rnd() - 0.5) * 4, y = ty * tile + (rnd() - 0.5) * 4;
      const missing = rnd() < 0.12;
      if (!missing) {
        ctx.beginPath();
        ctx.moveTo(x + 3, y + 3);
        ctx.lineTo(x + tile - 3 - rnd() * 4, y + 3 + rnd() * 3);
        ctx.lineTo(x + tile - 3, y + tile - 3);
        ctx.lineTo(x + 3 + rnd() * 3, y + tile - 3 - rnd() * 4);
        ctx.closePath();
        ctx.fillStyle = rgba(hexToRgb(shade(stone, (rnd() - 0.5) * 0.2)), 0.5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(16,16,22,0.4)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        if (rnd() < 0.3) {
          ctx.strokeStyle = 'rgba(20,20,26,0.5)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + tile * (0.2 + rnd() * 0.6), y + 4);
          ctx.lineTo(x + tile * (0.3 + rnd() * 0.4), y + tile * (0.4 + rnd() * 0.4));
          ctx.lineTo(x + tile * (0.2 + rnd() * 0.6), y + tile - 4);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = 'rgba(12,12,18,0.4)';
        ctx.fillRect(x + 4, y + 4, tile - 8, tile - 8);
      }
      if (rnd() < 0.25) {
        ctx.fillStyle = 'rgba(84,100,72,0.3)';
        ctx.beginPath();
        ctx.ellipse(x + rnd() * tile, y + tile - 4, 5 + rnd() * 6, 2.5, 0, 0, TAU);
        ctx.fill();
      }
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = rnd() * S, y = rnd() * S;
    ctx.fillStyle = 'rgba(150,150,160,0.14)';
    ctx.beginPath();
    ctx.ellipse(x, y, 1.5 + rnd() * 2, 1 + rnd(), 0, 0, TAU);
    ctx.fill();
  }
}

function groundWastes(ctx: CanvasRenderingContext2D, rnd: () => number, def: AreaDef): void {
  const S = 1024;
  for (let i = 0; i < 90; i++) {
    let x = rnd() * S, y = rnd() * S;
    let a = rnd() * TAU;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 4 + Math.floor(rnd() * 5);
    for (let s = 0; s < segs; s++) {
      a += (rnd() - 0.5) * 1.4;
      x += Math.cos(a) * (14 + rnd() * 26);
      y += Math.sin(a) * (14 + rnd() * 26);
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(24,10,6,0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,120,50,0.12)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  for (let i = 0; i < 50; i++) {
    const x = rnd() * S, y = rnd() * S, r = 24 + rnd() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(20,8,4,0.3)');
    g.addColorStop(1, 'rgba(20,8,4,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  for (let i = 0; i < 240; i++) {
    const x = rnd() * S, y = rnd() * S;
    const r = 0.8 + rnd() * 1.6;
    ctx.fillStyle = rnd() < 0.7 ? 'rgba(255,140,60,0.5)' : 'rgba(255,210,60,0.45)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    if (rnd() < 0.15) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
      g.addColorStop(0, 'rgba(255,140,60,0.25)');
      g.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r * 6, 0, TAU); ctx.fill();
    }
  }
  ctx.fillStyle = rgba(hexToRgb(def.ground), 0.001);
  void ctx.fillStyle;
}

function groundThrone(ctx: CanvasRenderingContext2D, rnd: () => number, def: AreaDef): void {
  const S = 1024;
  const tile = 128;
  for (let ty = 0; ty < S / tile; ty++) {
    for (let tx = 0; tx < S / tile; tx++) {
      const x = tx * tile, y = ty * tile;
      ctx.strokeStyle = 'rgba(12,10,18,0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);
      ctx.strokeStyle = 'rgba(140,130,160,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + tile - 4);
      ctx.lineTo(x + 4, y + 4);
      ctx.lineTo(x + tile - 4, y + 4);
      ctx.stroke();
      if (rnd() < 0.35) {
        ctx.strokeStyle = 'rgba(201,162,74,0.16)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        let vx = x + rnd() * tile, vy = y + 6;
        ctx.moveTo(vx, vy);
        for (let s = 0; s < 4; s++) {
          vx += (rnd() - 0.5) * 30;
          vy += 18 + rnd() * 20;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }
      if (rnd() < 0.2) {
        ctx.fillStyle = 'rgba(10,8,14,0.35)';
        ctx.beginPath();
        ctx.ellipse(x + tile * (0.3 + rnd() * 0.4), y + tile * (0.3 + rnd() * 0.4), 8 + rnd() * 12, 5 + rnd() * 8, rnd(), 0, TAU);
        ctx.fill();
      }
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = rnd() * S, y = rnd() * S;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
    g.addColorStop(0, 'rgba(192,123,255,0.14)');
    g.addColorStop(1, 'rgba(192,123,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 26, 0, TAU); ctx.fill();
  }
  for (let i = 0; i < 140; i++) {
    const x = rnd() * S, y = rnd() * S;
    ctx.fillStyle = 'rgba(160,150,180,0.1)';
    ctx.beginPath();
    ctx.ellipse(x, y, 1.5 + rnd() * 2, 1 + rnd(), 0, 0, TAU);
    ctx.fill();
  }
  void def;
}