import type { GameEngine } from '../game/engine';
import {
  COAT_PALETTES,
  INGREDIENT_COLORS,
  INK_COLOR,
  MANE_PALETTES,
  RAINBOW_BANDS,
} from '../game/palettes';
import type {
  CoatColorId,
  IngredientId,
  ManeColorId,
  SalonCategory,
  SceneId,
  TreatId,
  UIHitZone,
} from '../types';
import { drawTreatIcon } from './effectsRenderer';
import { drawFivePointStar, drawFourPointStar } from './skyAndWorld';
import { drawMiniHeart } from './unicornRenderer';

// 100% ZERO-WORD, ZERO-NUMBER tactile illustrated UI!
export function drawZeroWordUI(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const { width, height, dockHeight } = engine.layout;

  // Soft frosted-cloud bottom dock bar
  ctx.save();
  const dockTop = height - dockHeight;
  const dockGrad = ctx.createLinearGradient(0, dockTop, 0, height);
  dockGrad.addColorStop(0, 'rgba(255, 250, 255, 0.72)');
  dockGrad.addColorStop(1, 'rgba(246, 232, 255, 0.9)');
  ctx.fillStyle = dockGrad;
  ctx.beginPath();
  ctx.roundRect(14, dockTop + 4, width - 28, dockHeight - 10, 32);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Soft frosted cloud shelves in Salon for cohesive gallery framing
  if (engine.scene === 'salon' && !engine.layout.isPortrait) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 252, 255, 0.55)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(18, 112, 80, height - dockHeight - 130, 34);
    ctx.fill();
    ctx.stroke();

    const itemCount = engine.getSalonItemsForCategory(engine.salonCategory).length;
    const rightW = itemCount > 5 ? 154 : 84;
    ctx.beginPath();
    ctx.roundRect(width - rightW - 18, 112, rightW, height - dockHeight - 130, 34);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Draw every active tactile UI medallion
  for (const z of engine.uiZones) {
    if (z.kind === 'parentCorner') {
      drawParentCornerIcon(ctx, z, engine.parentHoldProgress);
    } else if (z.kind === 'crownPickup') {
      drawFloatingCrownPickup(ctx, z, engine.crownBobPhase);
    } else if (z.kind === 'summonFriend') {
      drawSummonFriendHeart(ctx, z, engine.simTime);
    } else if (z.kind === 'sunWake') {
      drawSunWakeButton(ctx, z, engine.simTime);
    } else if (z.kind === 'blanketTuck') {
      // Visual affordance handled gracefully by cozy pillow bed + idle halo!
      continue;
    } else {
      drawMedallionButton(ctx, z, engine);
    }
  }
}

function drawMedallionButton(
  ctx: CanvasRenderingContext2D,
  z: UIHitZone,
  engine: GameEngine
): void {
  const isSelected =
    (z.kind === 'scene' && engine.scene === z.payload) ||
    (z.kind === 'salonCat' && engine.salonCategory === z.payload) ||
    (z.kind === 'salonUnicorn' && String(engine.selectedSalonUnicornId) === z.payload);

  const r = Math.max(20, z.r - 7);
  const pop = 1 + Math.sin(z.bounce * Math.PI) * 0.22 + (isSelected ? 0.08 : 0);

  ctx.save();
  ctx.translate(z.x, z.y);
  ctx.scale(pop, pop);

  // Tactile pill drop-shadow
  ctx.fillStyle = 'rgba(90, 59, 92, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 4, r, 0, Math.PI * 2);
  ctx.fill();

  // Button face
  const bg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 4, 0, 0, r);
  if (isSelected) {
    bg.addColorStop(0, '#fffdf5');
    bg.addColorStop(1, '#ffe0f2');
  } else {
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(1, '#f4ebff');
  }
  ctx.fillStyle = bg;
  ctx.strokeStyle = isSelected ? '#ff6ba8' : '#e0ccf2';
  ctx.lineWidth = isSelected ? 4 : 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Illustrated icon inside (ZERO words, ZERO numbers!)
  if (z.kind === 'scene') {
    drawSceneIcon(ctx, z.payload as SceneId, r * 0.72);
  } else if (z.kind === 'treat') {
    if (z.payload === '__next__') {
      drawNextWheelIcon(ctx, r * 0.62);
    } else {
      drawTreatIcon(ctx, z.payload as TreatId, 0, 0, r * 0.76);
    }
  } else if (z.kind === 'salonCat') {
    drawSalonCatIcon(ctx, z.payload as SalonCategory, r * 0.68);
  } else if (z.kind === 'salonItem') {
    drawSalonItemIcon(ctx, engine.salonCategory, z.payload, r * 0.72);
  } else if (z.kind === 'salonUnicorn') {
    const u = engine.unicorns[parseInt(z.payload, 10)];
    if (u) drawMiniUnicornFace(ctx, u.outfit.coat, u.outfit.mane, r * 0.68);
  } else if (z.kind === 'salonFavSave') {
    ctx.fillStyle = '#ff639e';
    drawMiniHeart(ctx, 0, 3, r * 0.68);
    ctx.fillStyle = '#fff59d';
    drawFourPointStar(ctx, r * 0.32, -r * 0.32, r * 0.3, r * 0.1);
  } else if (z.kind === 'salonFavLoad') {
    const fav = engine.persisted.favourites.find((f) => f.id === z.payload);
    if (fav) {
      drawMiniUnicornFace(ctx, fav.outfit.coat, fav.outfit.mane, r * 0.65);
      ctx.fillStyle = '#ff639e';
      drawMiniHeart(ctx, r * 0.45, r * 0.45, r * 0.34);
    }
  } else if (z.kind === 'concertCmd') {
    drawConcertCmdIcon(ctx, z.payload, r * 0.7);
  } else if (z.kind === 'ingredient') {
    drawIngredientIcon(ctx, z.payload as IngredientId, r * 0.68);
  } else if (z.kind === 'wand') {
    drawBubbleWandIcon(ctx, r * 0.74);
  }

  ctx.restore();
}

function drawSceneIcon(ctx: CanvasRenderingContext2D, id: SceneId, s: number): void {
  ctx.save();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2;

  if (id === 'meadow') {
    // Rainbow arc + green meadow hill + little sun!
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = RAINBOW_BANDS[i];
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, s * 0.35, s * (0.88 - i * 0.14), Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    ctx.fillStyle = '#84de8b';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.55, s * 0.85, s * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (id === 'salon') {
    // Golden Crown + Sparkly Soap Bubble!
    ctx.fillStyle = '#ffd859';
    ctx.beginPath();
    ctx.moveTo(-s * 0.68, s * 0.38);
    ctx.lineTo(-s * 0.78, -s * 0.38);
    ctx.lineTo(-s * 0.28, 0);
    ctx.lineTo(0, -s * 0.58);
    ctx.lineTo(s * 0.28, 0);
    ctx.lineTo(s * 0.78, -s * 0.38);
    ctx.lineTo(s * 0.68, s * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff6ba8';
    ctx.beginPath();
    ctx.arc(0, s * 0.06, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'concert') {
    // Big cheerful Double Musical Note!
    ctx.fillStyle = '#ff6ba8';
    ctx.strokeStyle = '#ff6ba8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(-s * 0.38, s * 0.4, s * 0.26, s * 0.19, -0.3, 0, Math.PI * 2);
    ctx.ellipse(s * 0.34, s * 0.28, s * 0.26, s * 0.19, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, s * 0.34);
    ctx.lineTo(-s * 0.14, -s * 0.48);
    ctx.lineTo(s * 0.56, -s * 0.6);
    ctx.lineTo(s * 0.56, s * 0.22);
    ctx.stroke();
  } else {
    // Pastel Castle Turret + Star!
    ctx.fillStyle = '#f2d9ff';
    ctx.fillRect(-s * 0.45, -s * 0.1, s * 0.9, s * 0.72);
    ctx.strokeRect(-s * 0.45, -s * 0.1, s * 0.9, s * 0.72);
    ctx.fillStyle = '#8cc8ff';
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, -s * 0.08);
    ctx.lineTo(0, -s * 0.78);
    ctx.lineTo(s * 0.62, -s * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe56b';
    drawFivePointStar(ctx, 0, s * 0.25, s * 0.22, s * 0.1);
  }
  ctx.restore();
}

function drawNextWheelIcon(ctx: CanvasRenderingContext2D, s: number): void {
  // Colorful swirling rainbow carousel arrow!
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.fillStyle = RAINBOW_BANDS[i];
    ctx.beginPath();
    ctx.arc(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.45, s * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.26, 0, Math.PI * 2);
  ctx.fill();
}

function drawSalonCatIcon(ctx: CanvasRenderingContext2D, cat: SalonCategory, s: number): void {
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2;
  if (cat === 'coat') {
    // Paint splat palette
    ctx.fillStyle = '#ff99cc';
    ctx.beginPath();
    ctx.arc(-s * 0.25, -s * 0.15, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8cdfff';
    ctx.beginPath();
    ctx.arc(s * 0.28, s * 0.18, s * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe570';
    ctx.beginPath();
    ctx.arc(s * 0.22, -s * 0.3, s * 0.26, 0, Math.PI * 2);
    ctx.fill();
  } else if (cat === 'mane') {
    // Flowing rainbow waves
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = RAINBOW_BANDS[i];
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, -s * 0.35 + i * s * 0.24);
      ctx.quadraticCurveTo(0, -s * 0.65 + i * s * 0.24, s * 0.65, -s * 0.2 + i * s * 0.24);
      ctx.stroke();
    }
  } else if (cat === 'hat') {
    ctx.fillStyle = '#ffd859';
    ctx.beginPath();
    ctx.moveTo(-s * 0.6, s * 0.35);
    ctx.lineTo(-s * 0.68, -s * 0.3);
    ctx.lineTo(0, -s * 0.55);
    ctx.lineTo(s * 0.68, -s * 0.3);
    ctx.lineTo(s * 0.6, s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cat === 'wings') {
    ctx.fillStyle = '#dff5ff';
    ctx.beginPath();
    ctx.ellipse(-s * 0.15, -s * 0.1, s * 0.62, s * 0.34, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (cat === 'glasses') {
    ctx.fillStyle = '#ff72b6';
    ctx.beginPath();
    ctx.arc(-s * 0.38, 0, s * 0.3, 0, Math.PI * 2);
    ctx.arc(s * 0.38, 0, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (cat === 'cape') {
    ctx.fillStyle = '#e8569c';
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, -s * 0.5);
    ctx.lineTo(s * 0.35, -s * 0.5);
    ctx.lineTo(s * 0.65, s * 0.55);
    ctx.lineTo(-s * 0.65, s * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Bubble bath soap bubbles!
    ctx.fillStyle = '#9ee8ff';
    ctx.beginPath();
    ctx.arc(-s * 0.2, s * 0.15, s * 0.42, 0, Math.PI * 2);
    ctx.arc(s * 0.32, -s * 0.22, s * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawSalonItemIcon(
  ctx: CanvasRenderingContext2D,
  cat: SalonCategory,
  item: string,
  s: number
): void {
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2;

  if (item === 'none') {
    // Soft pale empty circle (clear/remove item)
    ctx.strokeStyle = '#c4a8d9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.38, -s * 0.38);
    ctx.lineTo(s * 0.38, s * 0.38);
    ctx.stroke();
    return;
  }

  if (cat === 'coat') {
    const pal = COAT_PALETTES[item as CoatColorId];
    if (pal) {
      ctx.fillStyle = pal.main;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.cheek;
      ctx.beginPath();
      ctx.arc(s * 0.22, s * 0.2, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (cat === 'mane') {
    if (item === 'pattern_cycle') {
      ctx.fillStyle = '#ffe169';
      drawFivePointStar(ctx, 0, 0, s * 0.72, s * 0.32);
      ctx.stroke();
      return;
    }
    if (item === 'horn_cycle') {
      ctx.fillStyle = '#ffd859';
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, s * 0.62);
      ctx.lineTo(0, -s * 0.72);
      ctx.lineTo(s * 0.3, s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return;
    }
    const cols = MANE_PALETTES[item as ManeColorId];
    if (cols) {
      for (let i = 0; i < Math.min(4, cols.length); i++) {
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.arc(-s * 0.38 + i * s * 0.25, Math.sin(i) * s * 0.18, s * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (cat === 'bath') {
    if (item === 'mud_splat') {
      ctx.fillStyle = '#966347';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.56, 0, Math.PI * 2);
      ctx.arc(s * 0.45, -s * 0.32, s * 0.24, 0, Math.PI * 2);
      ctx.arc(-s * 0.42, s * 0.35, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (item === 'sponge_scrub') {
      ctx.fillStyle = '#ffe56b';
      ctx.beginPath();
      ctx.roundRect(-s * 0.62, -s * 0.44, s * 1.24, s * 0.88, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f0be3c';
      ctx.beginPath();
      ctx.arc(-s * 0.25, -s * 0.1, 3, 0, Math.PI * 2);
      ctx.arc(s * 0.2, s * 0.12, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (item === 'bubble_shower') {
      ctx.fillStyle = '#80e5ff';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(i * s * 0.34, s * 0.18, s * 0.16, s * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd1e8';
      ctx.beginPath();
      ctx.arc(0, -s * 0.38, s * 0.36, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (item === 'tub_fart') {
      // Hilarious bubbling rainbow fart cloud!
      ctx.fillStyle = '#ff99d6';
      ctx.beginPath();
      ctx.arc(-s * 0.24, s * 0.1, s * 0.38, 0, Math.PI * 2);
      ctx.arc(s * 0.22, -s * 0.08, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#99ecff';
      ctx.beginPath();
      ctx.arc(s * 0.48, -s * 0.45, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffe56b';
      drawFourPointStar(ctx, 0, 0, s * 0.78, s * 0.24);
    }
    return;
  }

  // Hat / Wings / Glasses / Cape stylized preview
  if (cat === 'hat') {
    if (item === 'crown') {
      ctx.fillStyle = '#ffd859';
      ctx.beginPath();
      ctx.moveTo(-s * 0.58, s * 0.38);
      ctx.lineTo(-s * 0.68, -s * 0.34);
      ctx.lineTo(-s * 0.24, -s * 0.04);
      ctx.lineTo(0, -s * 0.62);
      ctx.lineTo(s * 0.24, -s * 0.04);
      ctx.lineTo(s * 0.68, -s * 0.34);
      ctx.lineTo(s * 0.58, s * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff639e';
      ctx.beginPath();
      ctx.arc(0, s * 0.08, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (item === 'frog') {
      ctx.fillStyle = '#7ce687';
      ctx.beginPath();
      ctx.arc(0, s * 0.1, s * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-s * 0.28, -s * 0.35, s * 0.24, 0, Math.PI * 2);
      ctx.arc(s * 0.28, -s * 0.35, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (item === 'poopcrown') {
      ctx.fillStyle = '#ff99cc';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.3, s * 0.58, s * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe270';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.02, s * 0.42, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#80e5ff';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.32, s * 0.26, s * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (item === 'ducky') {
      ctx.fillStyle = '#ffe55c';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff944d';
      ctx.beginPath();
      ctx.ellipse(s * 0.5, 0, s * 0.24, s * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (item === 'cupcake') {
      drawTreatIcon(ctx, 'cupcake', 0, 2, s * 1.15);
    } else if (item === 'wizard') {
      ctx.fillStyle = '#7c62d6';
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, s * 0.45);
      ctx.lineTo(0, -s * 0.68);
      ctx.lineTo(s * 0.56, s * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (item === 'bow') {
      ctx.fillStyle = '#ff72b6';
      ctx.beginPath();
      ctx.ellipse(-s * 0.36, 0, s * 0.38, s * 0.26, 0, 0, Math.PI * 2);
      ctx.ellipse(s * 0.36, 0, s * 0.38, s * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (item === 'tiara') {
      ctx.fillStyle = '#f2c8ff';
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.35);
      ctx.quadraticCurveTo(0, -s * 0.65, s * 0.55, s * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ff85b8';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * s * 0.34, Math.sin(a) * s * 0.34, s * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe56b';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cat === 'wings') {
    const col =
      item === 'butterfly'
        ? '#ff9ad5'
        : item === 'fairy'
        ? '#a8f0ff'
        : item === 'rainbow'
        ? '#ffe078'
        : '#ffffff';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(-s * 0.1, 0, s * 0.62, s * 0.36, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (cat === 'glasses') {
    if (item === 'stars') {
      ctx.fillStyle = '#ffe259';
      drawFivePointStar(ctx, 0, 0, s * 0.66, s * 0.3);
      ctx.stroke();
    } else if (item === 'hearts') {
      ctx.fillStyle = '#ff6b9d';
      drawMiniHeart(ctx, 0, 3, s * 0.64);
    } else if (item === 'rainbow') {
      ctx.fillStyle = '#70d6ff';
      ctx.beginPath();
      ctx.roundRect(-s * 0.64, -s * 0.32, s * 1.28, s * 0.64, 6);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#d4f5ff';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (cat === 'cape') {
    const col =
      item === 'royal'
        ? '#e8569c'
        : item === 'starry'
        ? '#6d62cc'
        : item === 'tutu'
        ? '#ff99cc'
        : '#ffaa6b';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, -s * 0.5);
    ctx.lineTo(s * 0.35, -s * 0.5);
    ctx.lineTo(s * 0.62, s * 0.54);
    ctx.lineTo(-s * 0.62, s * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawMiniUnicornFace(
  ctx: CanvasRenderingContext2D,
  coatId: CoatColorId,
  maneId: ManeColorId,
  s: number
): void {
  const coat = COAT_PALETTES[coatId];
  const mane = MANE_PALETTES[maneId];
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2;

  // Mini horn
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, -s * 0.34);
  ctx.lineTo(0, -s * 0.88);
  ctx.lineTo(s * 0.16, -s * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mini head circle
  ctx.fillStyle = coat.main;
  ctx.beginPath();
  ctx.arc(0, s * 0.08, s * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mane tuft
  ctx.fillStyle = mane[0];
  ctx.beginPath();
  ctx.arc(-s * 0.36, -s * 0.25, s * 0.26, 0, Math.PI * 2);
  ctx.fill();

  // Happy eyes
  ctx.fillStyle = INK_COLOR;
  ctx.beginPath();
  ctx.arc(-s * 0.2, s * 0.04, s * 0.1, 0, Math.PI * 2);
  ctx.arc(s * 0.2, s * 0.04, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawConcertCmdIcon(ctx: CanvasRenderingContext2D, cmd: string, s: number): void {
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';

  if (cmd === 'jump') {
    // Bouncy upward spring arrow + star!
    ctx.fillStyle = '#7ce695';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.72);
    ctx.lineTo(s * 0.55, -s * 0.08);
    ctx.lineTo(s * 0.22, -s * 0.08);
    ctx.lineTo(s * 0.22, s * 0.65);
    ctx.lineTo(-s * 0.22, s * 0.65);
    ctx.lineTo(-s * 0.22, -s * 0.08);
    ctx.lineTo(-s * 0.55, -s * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cmd === 'spin') {
    // Swirly ballet ribbon star!
    ctx.strokeStyle = '#ff72b6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.54, 0.3, Math.PI * 1.75);
    ctx.stroke();
    ctx.fillStyle = '#ffe26b';
    drawFivePointStar(ctx, 0, 0, s * 0.36, s * 0.16);
  } else if (cmd === 'fartBand') {
    // Hilarious Rainbow Fart-Cloud Symphony!
    const cols = ['#ff78b8', '#ffe169', '#75e6b3', '#75d6ff'];
    const pts = [
      [-s * 0.36, s * 0.12, s * 0.32],
      [0, -s * 0.14, s * 0.38],
      [s * 0.38, s * 0.08, s * 0.32],
      [0, s * 0.26, s * 0.3],
    ];
    pts.forEach(([px, py, pr], i) => {
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    });
    // Musical note puffing out!
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(-s * 0.1, s * 0.08, s * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 0.04, s * 0.08);
    ctx.lineTo(s * 0.04, -s * 0.45);
    ctx.lineTo(s * 0.35, -s * 0.34);
    ctx.stroke();
  } else if (cmd === 'bubbleCannon') {
    // Trio of shimmering soap bubbles!
    const bs = [
      [-s * 0.26, s * 0.2, s * 0.34, '#9ee8ff'],
      [s * 0.28, -s * 0.16, s * 0.36, '#ffb3e6'],
      [-s * 0.15, -s * 0.38, s * 0.22, '#c8b3ff'],
    ] as const;
    for (const [bx, by, br, col] of bs) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Peek-a-boo unified soft cloud with cheeky peeking eyes!
    ctx.fillStyle = '#e5d4f5';
    ctx.beginPath();
    ctx.arc(-s * 0.3, s * 0.18, s * 0.34, 0, Math.PI * 2);
    ctx.arc(0, -s * 0.04, s * 0.4, 0, Math.PI * 2);
    ctx.arc(s * 0.32, s * 0.18, s * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-s * 0.3, s * 0.12, s * 0.33, 0, Math.PI * 2);
    ctx.arc(0, -s * 0.1, s * 0.39, 0, Math.PI * 2);
    ctx.arc(s * 0.32, s * 0.12, s * 0.31, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(-s * 0.18, -s * 0.46, s * 0.11, 0, Math.PI * 2);
    ctx.arc(s * 0.18, -s * 0.46, s * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawIngredientIcon(ctx: CanvasRenderingContext2D, ing: IngredientId, s: number): void {
  const col = INGREDIENT_COLORS[ing];
  ctx.fillStyle = col;
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2;

  if (ing === 'rainbowDrop') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.72);
    ctx.bezierCurveTo(s * 0.65, 0, s * 0.55, s * 0.65, 0, s * 0.65);
    ctx.bezierCurveTo(-s * 0.55, s * 0.65, -s * 0.65, 0, 0, -s * 0.72);
    ctx.fill();
    ctx.stroke();
  } else if (ing === 'soapBubble') {
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-s * 0.22, -s * 0.22, s * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (ing === 'chiliBean') {
    drawTreatIcon(ctx, 'chili', 0, 0, s * 1.1);
  } else if (ing === 'glitterStar') {
    drawFivePointStar(ctx, 0, 0, s * 0.74, s * 0.34);
    ctx.stroke();
  } else if (ing === 'giggleBerry') {
    drawTreatIcon(ctx, 'giggleberry', 0, 0, s * 1.1);
  } else if (ing === 'cloudFluff') {
    // Crisp pastel sky-blue fluffy cloud orb (high contrast on white medallion!)
    ctx.fillStyle = '#7ec8f5';
    ctx.beginPath();
    ctx.arc(-s * 0.3, s * 0.14, s * 0.34, 0, Math.PI * 2);
    ctx.arc(0, -s * 0.1, s * 0.4, 0, Math.PI * 2);
    ctx.arc(s * 0.3, s * 0.14, s * 0.33, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8f8ff';
    ctx.beginPath();
    ctx.arc(-s * 0.28, s * 0.1, s * 0.28, 0, Math.PI * 2);
    ctx.arc(0, -s * 0.12, s * 0.33, 0, Math.PI * 2);
    ctx.arc(s * 0.28, s * 0.1, s * 0.27, 0, Math.PI * 2);
    ctx.fill();
    // Cute tiny happy cloud eyes!
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(-s * 0.14, s * 0.04, s * 0.08, 0, Math.PI * 2);
    ctx.arc(s * 0.14, s * 0.04, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (ing === 'musicNote') {
    ctx.beginPath();
    ctx.ellipse(-s * 0.15, s * 0.35, s * 0.28, s * 0.2, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(s * 0.1, s * 0.32);
    ctx.lineTo(s * 0.1, -s * 0.56);
    ctx.lineTo(s * 0.5, -s * 0.38);
    ctx.stroke();
  } else {
    // crownJewel
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.7);
    ctx.lineTo(s * 0.56, 0);
    ctx.lineTo(0, s * 0.7);
    ctx.lineTo(-s * 0.56, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawBubbleWandIcon(ctx: CanvasRenderingContext2D, s: number): void {
  // Sparkly Rainbow Bubble-Wand!
  ctx.save();
  ctx.rotate(-0.45);
  // Wand handle
  ctx.strokeStyle = '#ff6ba8';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.78);
  ctx.lineTo(0, -s * 0.05);
  ctx.stroke();

  // Golden bubble hoop filled with shimmering iridescent film
  const g = ctx.createRadialGradient(-s * 0.12, -s * 0.38, 2, 0, -s * 0.34, s * 0.42);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#9eeeff');
  g.addColorStop(1, '#ffb8ec');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#ffd454';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -s * 0.34, s * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tiny escaping bubbles!
  ctx.fillStyle = '#a8ecff';
  ctx.beginPath();
  ctx.arc(s * 0.48, -s * 0.56, s * 0.16, 0, Math.PI * 2);
  ctx.arc(s * 0.62, -s * 0.22, s * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFloatingCrownPickup(ctx: CanvasRenderingContext2D, z: UIHitZone, phase: number): void {
  const bob = Math.sin(phase) * 9;
  ctx.save();
  ctx.translate(z.x, z.y + bob);

  // Soft radiant sunbeam pillow glow behind crown
  const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 52);
  glow.addColorStop(0, 'rgba(255, 240, 140, 0.85)');
  glow.addColorStop(1, 'rgba(255, 240, 140, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();

  // Golden Royal Queen's Crown!
  ctx.fillStyle = '#ffd859';
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, 14);
  ctx.lineTo(-32, -16);
  ctx.lineTo(-12, -2);
  ctx.lineTo(0, -24);
  ctx.lineTo(12, -2);
  ctx.lineTo(32, -16);
  ctx.lineTo(26, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ff639e';
  ctx.beginPath();
  ctx.arc(0, 1, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6ce2ff';
  ctx.beginPath();
  ctx.arc(-16, 4, 4, 0, Math.PI * 2);
  ctx.arc(16, 4, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSummonFriendHeart(ctx: CanvasRenderingContext2D, z: UIHitZone, t: number): void {
  const pulse = 1 + Math.sin(t * 3.5) * 0.08;
  ctx.save();
  ctx.translate(z.x, z.y);
  ctx.scale(pulse, pulse);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.strokeStyle = '#ff85c0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ff6ba8';
  drawMiniHeart(ctx, 0, 4, 21);
  ctx.fillStyle = '#ffe570';
  drawFourPointStar(ctx, 16, -16, 9, 3);
  ctx.restore();
}

function drawSunWakeButton(ctx: CanvasRenderingContext2D, z: UIHitZone, t: number): void {
  const pulse = 1 + Math.sin(t * 2.4) * 0.07;
  ctx.save();
  ctx.translate(z.x, z.y);
  ctx.scale(pulse, pulse);

  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 44);
  glow.addColorStop(0, 'rgba(255, 232, 130, 0.78)');
  glow.addColorStop(1, 'rgba(255, 232, 130, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffe46b';
  ctx.strokeStyle = '#f2a944';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Happy waking sun eyes
  ctx.fillStyle = INK_COLOR;
  ctx.beginPath();
  ctx.arc(-7, -2, 2.5, 0, Math.PI * 2);
  ctx.arc(7, -2, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 3, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

function drawParentCornerIcon(
  ctx: CanvasRenderingContext2D,
  z: UIHitZone,
  holdProgress: number
): void {
  ctx.save();
  ctx.translate(z.x, z.y);
  ctx.globalAlpha = holdProgress > 0.01 ? 0.92 : 0.34;

  // Subtle muted translucent circle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();

  // Tiny padlock silhouette (ZERO words, ZERO numbers!)
  ctx.strokeStyle = '#5a3b5c';
  ctx.fillStyle = '#5a3b5c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -3, 4.8, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-6.5, -2.5, 13, 10, 2.5);
  ctx.fill();

  // Continuous 2-second hold radial progress ring
  if (holdProgress > 0.01) {
    ctx.strokeStyle = '#8b5cd6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + holdProgress * Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}
