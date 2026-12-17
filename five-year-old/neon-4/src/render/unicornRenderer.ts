import type { GameEngine } from '../game/engine';
import { COAT_PALETTES, INK_COLOR, MANE_PALETTES, RAINBOW_BANDS, SOFT_SHADOW } from '../game/palettes';
import { clamp } from '../prng';
import type { Critter, Unicorn, UnicornOutfit } from '../types';
import { drawFivePointStar } from './skyAndWorld';

// Rich iris eye colors per unicorn archetype for soulful storybook charm
const IRIS_COLORS: Record<Unicorn['archetype'], string> = {
  buttercup: '#7b5cd6', // dreamy violet
  berry: '#e04f96',     // berry rose
  sky: '#389ee0',       // sky cerulean
  mochi: '#d67e38',     // warm amber honey
};

export function drawUnicorn(
  ctx: CanvasRenderingContext2D,
  u: Unicorn,
  engine: GameEngine,
  overridePos?: { x: number; y: number; scale: number }
): void {
  const x = overridePos ? overridePos.x : u.x;
  const y = overridePos ? overridePos.y : u.y;
  const vpScale = clamp(
    Math.min(engine.layout.width / 1060, engine.layout.height / 740),
    0.76,
    1.32
  );
  const sceneBoost = engine.scene === 'salon' ? 1.55 : engine.scene === 'concert' ? 1.12 : 1.16;
  const baseScale = overridePos ? overridePos.scale : u.scale * vpScale * sceneBoost;

  const coat = COAT_PALETTES[u.outfit.coat];
  const maneCols = MANE_PALETTES[u.outfit.mane];

  const isGiantHead = engine.activeSpell.kind === 'giantHeads' && !overridePos;
  const breath = Math.sin(u.breathPhase) * 0.024;

  // Ground shadow
  if (!overridePos && u.action !== 'bubbleTrapped' && u.action !== 'rocket') {
    const groundDist = Math.max(0, engine.layout.groundY - y);
    const shScale = clamp(1 - groundDist / 380, 0.25, 1) * baseScale * u.balloonScale;
    ctx.save();
    ctx.fillStyle = SOFT_SHADOW;
    ctx.beginPath();
    ctx.ellipse(x, engine.layout.groundY + 7, 48 * shScale, 12 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);

  // Peek-a-boo hiding behind a soft unified fluffy cloud!
  if (!overridePos && u.action === 'hide') {
    ctx.scale(baseScale, baseScale);
    drawPeekCloudOverlay(ctx, engine.simTime, u.id);
    ctx.restore();
    return;
  }

  ctx.rotate(overridePos ? 0 : u.rotation);
  const sx = baseScale * u.squashX * u.balloonScale * (1 - breath) * (overridePos ? 1 : u.facing);
  const sy = baseScale * u.squashY * u.balloonScale * (1 + breath);
  ctx.scale(sx, sy);

  const walkSwing = u.action === 'walk' || u.action === 'dance' ? Math.sin(u.walkPhase) * 16 : 0;
  const jumpTuck = u.action === 'jump' || u.action === 'slide' ? -18 : 0;
  const bowTilt = u.action === 'bow' ? 0.26 : 0;
  ctx.rotate(bowTilt);

  // 1) Lush Flowing Multi-Ribbon S-Curve Rainbow Tail!
  drawTail(ctx, maneCols, u.maneWave, u.action === 'rocket');

  // 2) Back Legs (gracefully tapered storybook legs)
  if (!u.tuckedIn) {
    drawCurvedLeg(ctx, -25, -24, walkSwing * -0.75 + jumpTuck * 0.5, coat.shade, coat.hoof);
    drawCurvedLeg(ctx, 18, -24, walkSwing * 0.75 - jumpTuck * 0.5, coat.shade, coat.hoof);
  }

  // 3) Back Wing
  if (u.outfit.wings !== 'none') {
    drawWing(ctx, u.outfit.wings, -10, -52, engine.simTime, u.id, true);
  }

  // 4) Seamless Plush Body + Graceful Arched Neck Silhouette!
  ctx.save();
  const bodyGrad = ctx.createRadialGradient(8, -50, 8, 0, -34, 62);
  bodyGrad.addColorStop(0, coat.belly);
  bodyGrad.addColorStop(0.55, coat.main);
  bodyGrad.addColorStop(1, coat.shade);
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';

  // Draw unified torso + neck curve so there is ZERO awkward rectangular seam!
  ctx.beginPath();
  ctx.moveTo(-36, -36);
  ctx.bezierCurveTo(-44, -56, -16, -64, 12, -58); // smooth plump back
  ctx.quadraticCurveTo(18, -72, 26, -78);          // back of neck
  ctx.lineTo(42, -64);                             // throat under head
  ctx.bezierCurveTo(44, -46, 40, -24, 24, -17);    // rounded chest
  ctx.bezierCurveTo(6, -10, -18, -10, -32, -19);   // soft round belly
  ctx.bezierCurveTo(-42, -24, -42, -30, -36, -36); // round rump
  ctx.closePath();
  ctx.fill();

  // Coat Pattern clipped seamlessly inside body!
  if (u.outfit.pattern !== 'solid') {
    ctx.save();
    ctx.clip();
    drawCoatPattern(ctx, u.outfit.pattern);
    ctx.restore();
  }
  ctx.stroke();

  // Soft painterly highlight on back & belly
  ctx.fillStyle = 'rgba(255,255,255,0.36)';
  ctx.beginPath();
  ctx.ellipse(-4, -49, 20, 7, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 5) Royal Cape or Fluffy Tutu!
  if (u.outfit.cape !== 'none') {
    drawCapeOrTutu(ctx, u.outfit.cape, engine.simTime);
  }

  // 6) Front Legs (or cozy tucked sleepy hooves)
  if (!u.tuckedIn) {
    drawCurvedLeg(ctx, -16, -21, walkSwing + jumpTuck * 0.4, coat.main, coat.hoof);
    drawCurvedLeg(ctx, 25, -21, -walkSwing - jumpTuck * 0.6, coat.main, coat.hoof);
  } else {
    ctx.fillStyle = coat.main;
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(22, -10, 12, 6.8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = coat.hoof;
    ctx.beginPath();
    ctx.ellipse(31, -8, 5, 5.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 7) Front Wing
  if (u.outfit.wings !== 'none') {
    drawWing(ctx, u.outfit.wings, 0, -48, engine.simTime, u.id, false);
  }

  // 8) Flowing Ribbon Mane along neck!
  drawMane(ctx, maneCols, u.maneWave);

  // 9) Expressive Storybook Head (giant when Giant-Heads spell is active!)
  ctx.save();
  ctx.translate(31, -68);
  if (isGiantHead) {
    ctx.scale(1.5, 1.5);
  }

  // Back Ear
  drawEar(ctx, -6, -22, -0.25, coat.shade, coat.cheek);

  // Rounded plush head + soft smiling muzzle as one harmonious storybook shape!
  const headGrad = ctx.createRadialGradient(4, -14, 5, 6, -6, 36);
  headGrad.addColorStop(0, coat.belly);
  headGrad.addColorStop(0.62, coat.main);
  headGrad.addColorStop(1, coat.shade);
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.8;

  ctx.beginPath();
  ctx.moveTo(-20, -6);
  ctx.bezierCurveTo(-22, -26, -4, -33, 14, -27); // crown & forehead
  ctx.bezierCurveTo(24, -24, 29, -15, 34, -10);  // bridge to cute snout
  ctx.bezierCurveTo(42, -5, 42, 8, 31, 13);      // rounded puffy muzzle
  ctx.bezierCurveTo(19, 17, 2, 16, -9, 12);      // soft jaw
  ctx.bezierCurveTo(-18, 9, -20, 2, -20, -6);    // back cheek
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle cream muzzle highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.beginPath();
  ctx.ellipse(28, 1, 10 + u.cheekPuff * 3, 8 + u.cheekPuff * 2, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Cute tiny nostril
  ctx.fillStyle = INK_COLOR;
  ctx.beginPath();
  ctx.ellipse(33, -4, 2.0, 1.5, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Front Ear (positioned slightly behind hats so hats nestle cleanly!)
  drawEar(ctx, -14, -17, -0.58, coat.main, coat.cheek);

  // Magic Unicorn Horn angled proudly forward on the forehead (NEVER collides with hats!)
  drawHorn(ctx, u.outfit.horn, 16, -25, engine.simTime, u.emotion === 'proud');

  // Soft swirling forelock bang framing forehead
  ctx.fillStyle = maneCols[0];
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(4, -27);
  ctx.quadraticCurveTo(16, -22, 20, -11);
  ctx.quadraticCurveTo(9, -12, 1, -21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Expressive Soulful Eyes, Blush & Mouth!
  drawUnicornFace(ctx, u, coat.cheek, engine.simTime, overridePos !== undefined);

  // Fun Glasses!
  if (u.outfit.glasses !== 'none') {
    drawGlasses(ctx, u.outfit.glasses);
  }

  // Silly & Royal Hats nestled cleanly on top of crown between ears & horn!
  if (u.outfit.hat !== 'none') {
    drawHat(ctx, u.outfit.hat, engine.simTime);
  }

  ctx.restore(); // End head transform

  // 10) Mud Splotches & Billowing Bubble-Bath Soap Suds!
  if (!overridePos && u.mudLevel > 0.02) {
    drawMudSplotches(ctx, u.mudLevel);
  }
  if (!overridePos && u.foamLevel > 0.02) {
    drawSoapSuds(ctx, u.foamLevel, engine.simTime);
  }

  ctx.restore();
}

function drawCurvedLeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  swingDeg: number,
  coatCol: string,
  hoofCol: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((swingDeg * Math.PI) / 180);

  ctx.fillStyle = coatCol;
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-6.5, 0);
  ctx.quadraticCurveTo(-8, 12, -6.5, 22);
  ctx.lineTo(6.5, 22);
  ctx.quadraticCurveTo(8, 12, 6.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glossy rounded pastel hoof
  ctx.fillStyle = hoofCol;
  ctx.beginPath();
  ctx.roundRect(-7, 15, 14, 10, [3, 3, 6, 6]);
  ctx.fill();
  ctx.stroke();

  // Tiny shine glint on hoof
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-2.5, 19.5, 2.2, 1.3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawTail(
  ctx: CanvasRenderingContext2D,
  cols: string[],
  wave: number,
  isRocket: boolean
): void {
  ctx.save();
  ctx.translate(-37, -38);
  const w = Math.sin(wave) * (isRocket ? 15 : 7);
  const ribbons = Math.min(4, cols.length);
  for (let i = 0; i < ribbons; i++) {
    ctx.fillStyle = cols[i];
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(2, -2 + i * 2.5);
    ctx.bezierCurveTo(
      -18,
      -20 + i * 5 + w,
      -42,
      -2 + i * 6 - w * 0.7,
      -52 + i * 5,
      14 + i * 5 + w * 0.5
    );
    ctx.quadraticCurveTo(-24, 24 + i * 3, 2, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawMane(ctx: CanvasRenderingContext2D, cols: string[], wave: number): void {
  ctx.save();
  ctx.translate(22, -74);
  for (let i = 0; i < Math.min(4, cols.length); i++) {
    const oy = -10 + i * 10;
    const sw = Math.sin(wave + i * 0.75) * 4.5;
    ctx.fillStyle = cols[i];
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-2, oy);
    ctx.bezierCurveTo(-24 + sw, oy - 6, -32 + sw, oy + 10, -24 + sw, oy + 16);
    ctx.quadraticCurveTo(-12, oy + 16, 0, oy + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawEar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  outer: string,
  inner: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = outer;
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-7, 5);
  ctx.quadraticCurveTo(0, -19, 7, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.moveTo(-3.4, 3);
  ctx.quadraticCurveTo(0, -10, 3.4, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHorn(
  ctx: CanvasRenderingContext2D,
  style: UnicornOutfit['horn'],
  x: number,
  y: number,
  t: number,
  glowing: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.58); // Proudly angled forward from forehead!

  if (glowing) {
    const g = ctx.createRadialGradient(0, -16, 2, 0, -16, 28);
    g.addColorStop(0, 'rgba(255, 240, 140, 0.88)');
    g.addColorStop(1, 'rgba(255, 240, 140, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -16, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.3;

  if (style === 'icecream') {
    ctx.fillStyle = '#f5c782';
    ctx.beginPath();
    ctx.moveTo(-6.5, 4);
    ctx.lineTo(0, -23);
    ctx.lineTo(6.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff96c5';
    ctx.beginPath();
    ctx.arc(0, -23, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(0, -32, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'flower') {
    ctx.fillStyle = '#7ce098';
    ctx.beginPath();
    ctx.moveTo(-4, 4);
    ctx.lineTo(0, -22);
    ctx.lineTo(4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff85c0';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + t * 0.6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 6, -24 + Math.sin(a) * 6, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe56b';
    ctx.beginPath();
    ctx.arc(0, -24, 4.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const grad = ctx.createLinearGradient(0, 4, 0, -33);
    if (style === 'crystal') {
      grad.addColorStop(0, '#a8e6ff');
      grad.addColorStop(0.5, '#e8baff');
      grad.addColorStop(1, '#ffffff');
    } else if (style === 'candycane') {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#ff78a8');
    } else {
      grad.addColorStop(0, '#ffd45e');
      grad.addColorStop(1, '#fff6b8');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(0, -32);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = style === 'candycane' ? '#ff578f' : 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const sy = -4 - i * 8;
      const hw = 4.6 - i * 1.2;
      ctx.beginPath();
      ctx.moveTo(-hw, sy);
      ctx.lineTo(hw, sy - 3);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawUnicornFace(
  ctx: CanvasRenderingContext2D,
  u: Unicorn,
  cheekCol: string,
  t: number,
  isPreview: boolean
): void {
  // Rosy watercolor blush cheeks
  const blushAlpha =
    u.emotion === 'blush' || u.emotion === 'spicy' ? 0.84 : u.emotion === 'giggle' ? 0.68 : 0.45;
  ctx.save();
  ctx.fillStyle = u.emotion === 'spicy' ? `rgba(255, 78, 82, ${blushAlpha})` : cheekCol;
  ctx.globalAlpha = blushAlpha;
  ctx.beginPath();
  ctx.ellipse(15, 3, 8.2 + u.cheekPuff * 2.5, 4.8 + u.cheekPuff * 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Soulful Oversized Storybook Eye!
  const ex = 8;
  const ey = -9;
  ctx.strokeStyle = INK_COLOR;
  ctx.fillStyle = INK_COLOR;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';

  if (u.emotion === 'sleeping' || u.blinkOpen < 0.25) {
    ctx.beginPath();
    ctx.arc(ex, ey + 2, 6.5, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    // Tiny serene sleeping lashes
    ctx.beginPath();
    ctx.moveTo(ex - 6, ey + 5);
    ctx.lineTo(ex - 9, ey + 7);
    ctx.moveTo(ex + 6, ey + 5);
    ctx.lineTo(ex + 9, ey + 7);
    ctx.stroke();
  } else if (u.emotion === 'giggle' || u.emotion === 'proud') {
    ctx.beginPath();
    ctx.arc(ex, ey + 3, 6.8, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
  } else if (u.emotion === 'surprised' || u.emotion === 'spicy' || u.emotion === 'frosty') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, ey, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = IRIS_COLORS[u.archetype];
    ctx.beginPath();
    ctx.arc(ex + 1.5, ey, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(ex + 1.5, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 2.8, ey - 1.8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const lookDx = isPreview ? 1.2 : clamp((u.lookX - u.x) * u.facing * 0.008, -1.8, 2.2);
    const lookDy = isPreview ? 0 : clamp((u.lookY - (u.y - 68)) * 0.008, -1.6, 1.6);

    // Outer white sclera + colored iris + dark pupil + double catchlights!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 7.2, 8.0 * u.blinkOpen, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = IRIS_COLORS[u.archetype];
    ctx.beginPath();
    ctx.ellipse(ex + 0.8 + lookDx * 0.4, ey + lookDy * 0.4, 5.2, 6.2 * u.blinkOpen, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#361f42';
    ctx.beginPath();
    ctx.ellipse(ex + 1.0 + lookDx * 0.5, ey + lookDy * 0.5, 3.4, 4.2 * u.blinkOpen, 0, 0, Math.PI * 2);
    ctx.fill();

    // Big sparkling catchlights!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 2.6 + lookDx * 0.3, ey - 2.6 + lookDy * 0.3, 2.4, 0, Math.PI * 2);
    ctx.arc(ex - 1.4, ey + 2.0, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Soft curved storybook eyelashes
    ctx.beginPath();
    ctx.moveTo(ex - 6, ey - 5);
    ctx.lineTo(ex - 9.5, ey - 8);
    ctx.moveTo(ex - 2.5, ey - 7.5);
    ctx.lineTo(ex - 5, ey - 11);
    ctx.stroke();
  }

  // Expressive Mouth
  if (u.emotion === 'eating') {
    const chomp = 4 + Math.abs(Math.sin(t * 24)) * 4;
    ctx.fillStyle = '#ff6b94';
    ctx.beginPath();
    ctx.ellipse(27, 6, 6, chomp, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (u.emotion === 'surprised' || u.emotion === 'cheeky') {
    ctx.fillStyle = '#ff7ca8';
    ctx.beginPath();
    ctx.ellipse(28, 6, 4.6, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (u.emotion === 'giggle') {
    ctx.fillStyle = '#ff7ca8';
    ctx.beginPath();
    ctx.arc(26, 3, 6.5, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(26, 2, 5.8, 0.12 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Silly goofy tongue sticking out!
  if (u.tongueOut > 0) {
    ctx.fillStyle = '#ff6b98';
    ctx.beginPath();
    ctx.ellipse(30, 10, 4.2, 5.6, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawCoatPattern(ctx: CanvasRenderingContext2D, pattern: UnicornOutfit['pattern']): void {
  if (pattern === 'stars') {
    ctx.fillStyle = 'rgba(255, 224, 102, 0.85)';
    drawFivePointStar(ctx, -14, -38, 9.5, 4.2);
    drawFivePointStar(ctx, 6, -44, 7.5, 3.4);
    drawFivePointStar(ctx, -4, -24, 6.5, 2.8);
  } else if (pattern === 'hearts') {
    ctx.fillStyle = 'rgba(255, 118, 174, 0.72)';
    drawMiniHeart(ctx, -12, -38, 7.5);
    drawMiniHeart(ctx, 7, -42, 6.5);
    drawMiniHeart(ctx, -2, -24, 6);
  } else if (pattern === 'dots') {
    const cols = ['#ff8cc6', '#8cdfff', '#ffe078', '#b89eff'];
    const pts = [
      [-18, -38],
      [-2, -46],
      [12, -34],
      [-8, -24],
      [6, -24],
    ];
    pts.forEach(([px, py], i) => {
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.arc(px, py, 5.4, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (pattern === 'rainbow') {
    ctx.globalAlpha = 0.48;
    for (let i = 0; i < RAINBOW_BANDS.length; i++) {
      ctx.fillStyle = RAINBOW_BANDS[i];
      ctx.fillRect(-45, -62 + i * 9, 95, 9);
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'galaxy') {
    ctx.fillStyle = 'rgba(130, 90, 220, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-6, -36, 28, 16, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5b8';
    drawFivePointStar(ctx, -14, -38, 6.5, 2.8);
    drawFivePointStar(ctx, 6, -32, 5.5, 2.3);
    ctx.beginPath();
    ctx.arc(14, -44, 2.5, 0, Math.PI * 2);
    ctx.arc(-4, -25, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWing(
  ctx: CanvasRenderingContext2D,
  style: UnicornOutfit['wings'],
  x: number,
  y: number,
  t: number,
  id: number,
  isBack: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  const flap = Math.sin(t * 7 + id) * 0.28 + (isBack ? -0.18 : 0.08);
  ctx.rotate(flap);
  if (isBack) ctx.globalAlpha = 0.72;

  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.3;

  if (style === 'butterfly') {
    ctx.fillStyle = '#ff9ad5';
    ctx.beginPath();
    ctx.ellipse(-18, -16, 23, 14, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9ee8ff';
    ctx.beginPath();
    ctx.ellipse(-12, 2, 15, 10, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'fairy') {
    ctx.fillStyle = 'rgba(195, 245, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(-20, -14, 26, 11, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'rainbow') {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = RAINBOW_BANDS[i];
      ctx.beginPath();
      ctx.ellipse(-14 - i * 4, -14 + i * 6, 23 - i * 2, 8, -0.45 + i * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(-28, -34, -42, -10);
    ctx.quadraticCurveTo(-30, -2, -35, 5);
    ctx.quadraticCurveTo(-22, 9, -24, 13);
    ctx.quadraticCurveTo(-10, 15, 0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawCapeOrTutu(
  ctx: CanvasRenderingContext2D,
  style: UnicornOutfit['cape'],
  t: number
): void {
  ctx.save();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.3;

  if (style === 'tutu') {
    const sway = Math.sin(t * 5) * 2;
    ctx.fillStyle = '#ff99cc';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(-8 + i * 10, -26 + sway * 0.3, 12, 16, i * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    const wave = Math.sin(t * 4.5) * 4;
    ctx.fillStyle =
      style === 'royal' ? '#e8569c' : style === 'starry' ? '#6d62cc' : '#ff99c2';
    ctx.beginPath();
    ctx.moveTo(16, -54);
    ctx.quadraticCurveTo(-12, -59, -44, -42 + wave);
    ctx.quadraticCurveTo(-34, -22 + wave, -8, -26);
    ctx.quadraticCurveTo(8, -34, 18, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (style === 'rainbow') {
      ctx.save();
      ctx.clip();
      for (let i = 0; i < RAINBOW_BANDS.length; i++) {
        ctx.fillStyle = RAINBOW_BANDS[i];
        ctx.fillRect(-48, -60 + i * 6.5, 72, 6.5);
      }
      ctx.restore();
      ctx.stroke();
    } else if (style === 'starry' || style === 'royal') {
      ctx.fillStyle = '#ffe570';
      drawFivePointStar(ctx, -18, -41 + wave * 0.4, 7.5, 3.4);
    }
  }
  ctx.restore();
}

function drawGlasses(ctx: CanvasRenderingContext2D, style: UnicornOutfit['glasses']): void {
  ctx.save();
  ctx.translate(9, -9);
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.2;

  if (style === 'stars') {
    ctx.fillStyle = '#ffe259';
    drawFivePointStar(ctx, 0, 0, 12.5, 5.8);
    ctx.stroke();
  } else if (style === 'hearts') {
    ctx.fillStyle = '#ff6b9d';
    drawMiniHeart(ctx, 0, 2, 11.5);
  } else if (style === 'rainbow') {
    const g = ctx.createLinearGradient(-10, -6, 12, 6);
    g.addColorStop(0, '#ff6fa8');
    g.addColorStop(0.5, '#ffe570');
    g.addColorStop(1, '#70d6ff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-10, -7, 22, 13, 5);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(200, 240, 255, 0.58)';
    ctx.beginPath();
    ctx.arc(0, 0, 9.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawHat(ctx: CanvasRenderingContext2D, hat: UnicornOutfit['hat'], t: number): void {
  // Nestled cleanly right behind the forward-angled horn!
  ctx.save();
  ctx.translate(-5, -28);
  ctx.rotate(-0.22);
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.3;

  if (hat === 'crown') {
    ctx.fillStyle = '#ffd859';
    ctx.beginPath();
    ctx.moveTo(-15, 4);
    ctx.lineTo(-18, -16);
    ctx.lineTo(-6, -6);
    ctx.lineTo(0, -21);
    ctx.lineTo(6, -6);
    ctx.lineTo(18, -16);
    ctx.lineTo(15, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff66a3';
    ctx.beginPath();
    ctx.arc(0, -5, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6ce2ff';
    ctx.beginPath();
    ctx.arc(-9, -2, 2.7, 0, Math.PI * 2);
    ctx.arc(9, -2, 2.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'tiara') {
    ctx.fillStyle = '#f8d7ff';
    ctx.beginPath();
    ctx.moveTo(-13, 4);
    ctx.quadraticCurveTo(0, -18, 13, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff72b6';
    drawMiniHeart(ctx, 0, -4, 6);
  } else if (hat === 'frog') {
    ctx.fillStyle = '#7ce687';
    ctx.beginPath();
    ctx.ellipse(0, -2, 16, 11, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-7.5, -11, 6.2, 0, Math.PI * 2);
    ctx.arc(7.5, -11, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(-6.5 + Math.sin(t * 3), -11, 2.7, 0, Math.PI * 2);
    ctx.arc(8.5 + Math.cos(t * 3), -11, 2.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'cupcake') {
    ctx.fillStyle = '#ffd1e8';
    ctx.beginPath();
    ctx.moveTo(-11, 4);
    ctx.lineTo(-8, -6);
    ctx.lineTo(8, -6);
    ctx.lineTo(11, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff85c0';
    ctx.beginPath();
    ctx.arc(-6, -8, 7.5, 0, Math.PI * 2);
    ctx.arc(6, -8, 7.5, 0, Math.PI * 2);
    ctx.arc(0, -15, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff426b';
    ctx.beginPath();
    ctx.arc(0, -25, 4.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'ducky') {
    ctx.fillStyle = '#ffe55c';
    ctx.beginPath();
    ctx.ellipse(0, -4, 13.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(7, -14, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff944d';
    ctx.beginPath();
    ctx.ellipse(15.5, -13, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(9, -15, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'poopcrown') {
    // Hilarious Sparkly Rainbow Swirl Poop-Crown!
    const tiers = [
      { y: 0, rx: 15.5, ry: 7, col: '#ff8cc6' },
      { y: -8, rx: 11.5, ry: 6, col: '#ffe270' },
      { y: -15, rx: 7.5, ry: 5, col: '#80e5ff' },
    ];
    for (const tr of tiers) {
      ctx.fillStyle = tr.col;
      ctx.beginPath();
      ctx.ellipse(0, tr.y, tr.rx, tr.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(-4, -2, 2, 0, Math.PI * 2);
    ctx.arc(4, -2, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'flower') {
    ctx.fillStyle = '#ff85b8';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 9.5, -8 + Math.sin(a) * 9.5, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe56b';
    ctx.beginPath();
    ctx.arc(0, -8, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'wizard') {
    ctx.fillStyle = '#7c62d6';
    ctx.beginPath();
    ctx.ellipse(0, 2, 20, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(1, -29);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe56b';
    drawFivePointStar(ctx, 0, -12, 6, 2.6);
  } else if (hat === 'bow') {
    ctx.fillStyle = '#ff72b6';
    ctx.beginPath();
    ctx.ellipse(-10, -4, 10.5, 6.8, -0.25, 0, Math.PI * 2);
    ctx.ellipse(10, -4, 10.5, 6.8, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffaad4';
    ctx.beginPath();
    ctx.arc(0, -4, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawMudSplotches(ctx: CanvasRenderingContext2D, level: number): void {
  ctx.save();
  ctx.globalAlpha = clamp(level, 0, 1) * 0.88;
  const blobs = [
    [-14, -40, 12, '#8f6046'],
    [6, -30, 10, '#a67456'],
    [22, -62, 8, '#8f6046'],
    [-22, -28, 9, '#d682b0'],
    [14, -44, 7, '#8f6046'],
  ] as const;
  for (const [bx, by, br, col] of blobs) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(bx, by, br * (0.6 + level * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSoapSuds(ctx: CanvasRenderingContext2D, level: number, t: number): void {
  ctx.save();
  const count = Math.ceil(level * 12);
  for (let i = 0; i < count; i++) {
    const bx = -28 + (i % 5) * 14 + Math.sin(t * 2 + i) * 2;
    const by = -24 - Math.floor(i / 5) * 18 + Math.cos(t * 2.5 + i) * 2;
    const br = 8 + (i % 3) * 3.5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeStyle = 'rgba(165, 224, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawPeekCloudOverlay(ctx: CanvasRenderingContext2D, t: number, id: number): void {
  const wiggle = Math.sin(t * 8 + id) * 4;
  ctx.save();
  ctx.translate(0, wiggle);
  // Soft unified silhouette cloud!
  ctx.fillStyle = '#e4d4f5';
  drawUnifiedPuff(ctx, 0, -38, 1.05);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  drawUnifiedPuff(ctx, 0, -42, 1.0);
  ctx.fill();
  // Cheeky peeking eyes above the cloud!
  ctx.fillStyle = INK_COLOR;
  ctx.beginPath();
  ctx.arc(-11, -72, 4.4, 0, Math.PI * 2);
  ctx.arc(11, -72, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-12, -73.5, 1.6, 0, Math.PI * 2);
  ctx.arc(10, -73.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawUnifiedPuff(ctx: CanvasRenderingContext2D, ox: number, oy: number, s: number): void {
  ctx.beginPath();
  ctx.arc(ox - 24 * s, oy + 4 * s, 23 * s, 0, Math.PI * 2);
  ctx.arc(ox, oy - 10 * s, 29 * s, 0, Math.PI * 2);
  ctx.arc(ox + 25 * s, oy + 4 * s, 23 * s, 0, Math.PI * 2);
  ctx.arc(ox, oy + 12 * s, 24 * s, 0, Math.PI * 2);
}

export function drawCritter(ctx: CanvasRenderingContext2D, c: Critter, t: number): void {
  ctx.save();
  ctx.translate(c.x, c.y);
  const hop = Math.abs(Math.sin(c.bouncePhase)) * 6;
  ctx.translate(0, -hop);
  ctx.scale(c.facing * c.squash * 1.12, (2 - c.squash) * 1.12);

  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.4;

  if (c.kind === 'dragon') {
    ctx.fillStyle = '#8ef0c0';
    ctx.beginPath();
    ctx.ellipse(0, -16, 20, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff9ed2';
    ctx.beginPath();
    ctx.ellipse(-10, -24, 10, 7, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8ef0c0';
    ctx.beginPath();
    ctx.arc(14, -24, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe270';
    ctx.beginPath();
    ctx.moveTo(10, -34);
    ctx.lineTo(15, -45);
    ctx.lineTo(18, -33);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (c.kind === 'frogprince') {
    ctx.fillStyle = '#82e685';
    ctx.beginPath();
    ctx.ellipse(0, -14, 19, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(7, -26, 6, 0, Math.PI * 2);
    ctx.arc(-5, -26, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe05c';
    ctx.beginPath();
    ctx.moveTo(-6, -30);
    ctx.lineTo(-4, -39);
    ctx.lineTo(1, -34);
    ctx.lineTo(5, -39);
    ctx.lineTo(8, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (c.kind === 'duckling') {
    ctx.fillStyle = '#ffe86b';
    ctx.beginPath();
    ctx.ellipse(0, -13, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(11, -24, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff944d';
    ctx.beginPath();
    ctx.ellipse(22, -23, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (c.kind === 'narwhal') {
    ctx.fillStyle = '#8ce2ff';
    ctx.beginPath();
    ctx.ellipse(0, -18, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe26b';
    ctx.beginPath();
    ctx.moveTo(19, -22);
    ctx.lineTo(39, -30);
    ctx.lineTo(20, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (c.kind === 'jellycorn') {
    ctx.fillStyle = 'rgba(225, 165, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(0, -24, 18, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = RAINBOW_BANDS[(i + 3) % RAINBOW_BANDS.length];
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(i * 6, -24);
      ctx.quadraticCurveTo(i * 6 + Math.sin(t * 5 + i) * 5, -12, i * 6, -2);
      ctx.stroke();
    }
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#ffe270';
    ctx.beginPath();
    ctx.moveTo(-4, -41);
    ctx.lineTo(0, -55);
    ctx.lineTo(4, -41);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = c.kind === 'cloudcat' ? '#ffffff' : c.kind === 'bunny' ? '#ffd6eb' : '#e6ccff';
    ctx.beginPath();
    ctx.ellipse(0, -16, 19, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-6, -32, 5, c.kind === 'bunny' ? 12 : 7, -0.2, 0, Math.PI * 2);
    ctx.ellipse(8, -32, 5, c.kind === 'bunny' ? 12 : 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe475';
    ctx.beginPath();
    ctx.moveTo(-2, -30);
    ctx.lineTo(1, -42);
    ctx.lineTo(4, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = INK_COLOR;
  ctx.beginPath();
  ctx.arc(c.kind === 'dragon' || c.kind === 'duckling' ? 14 : 7, -24, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(c.kind === 'dragon' || c.kind === 'duckling' ? 15 : 8, -25, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 128, 175, 0.55)';
  ctx.beginPath();
  ctx.ellipse(c.kind === 'dragon' || c.kind === 'duckling' ? 14 : 8, -19, 4, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawMiniHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.4);
  ctx.bezierCurveTo(-size, -size * 0.2, -size * 0.6, -size, 0, -size * 0.35);
  ctx.bezierCurveTo(size * 0.6, -size, size, -size * 0.2, 0, size * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
