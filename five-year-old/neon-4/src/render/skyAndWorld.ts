import type { GameEngine } from '../game/engine';
import { INK_COLOR, RAINBOW_BANDS, sampleSkyPalette } from '../game/palettes';
import { clamp, lerp } from '../prng';
import type { CloudProp, MysteryEgg, ToadstoolProp } from '../types';

export function drawSkyAndWorld(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const { width, height, groundY } = engine.layout;
  const pal = sampleSkyPalette(engine.dayProgress);
  const twilight = clamp((engine.dayProgress - 0.58) / 0.42, 0, 1);

  // 1) Painterly Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY + 40);
  skyGrad.addColorStop(0, pal.top);
  skyGrad.addColorStop(0.55, pal.mid);
  skyGrad.addColorStop(1, pal.horizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Rainbow Disco Spell Ambient Wash!
  if (engine.activeSpell.kind === 'rainbowDisco') {
    const hue = (engine.simTime * 110) % 360;
    const discoGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.35,
      30,
      width * 0.5,
      height * 0.45,
      Math.max(width, height) * 0.7
    );
    discoGrad.addColorStop(0, `hsla(${hue}, 95%, 78%, 0.28)`);
    discoGrad.addColorStop(0.5, `hsla(${(hue + 90) % 360}, 90%, 72%, 0.16)`);
    discoGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = discoGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 2) Twinkling Twilight Stars
  if (twilight > 0.05) {
    drawTwilightStars(ctx, width, groundY, engine.simTime, twilight);
  }

  // 3) Warm Volumetric Sunbeams (Day & Golden Hour)
  const sun = engine.getSunPos();
  if (twilight < 0.72) {
    drawSunbeams(ctx, sun.x, sun.y, width, height, engine.simTime, 1 - twilight * 1.35);
  }

  // 4) Smiling Sun or Glowing Crescent Moon
  drawSunOrMoon(ctx, sun.x, sun.y, sun.r, engine, twilight, pal.sunColor, pal.sunGlow);

  // 5) Distant Background Rainbow Arch (soft storybook scenery in Meadow & Castle)
  if (engine.scene === 'meadow' || engine.scene === 'castle') {
    drawDistantSkyArch(ctx, width, groundY, 0.17 * (1 - twilight * 0.55));
  }

  // 6) Fluffy Expressive Sky Clouds (Xylophone clouds in Concert!)
  for (const cl of engine.clouds) {
    drawCloud(ctx, cl, engine, pal.cloudFill, pal.cloudShade);
  }

  // 7) Scene-specific World Architecture & Terrain
  if (engine.scene === 'meadow') {
    drawMeadowTerrain(ctx, engine, pal, twilight);
  } else if (engine.scene === 'salon') {
    drawSalonWorld(ctx, engine, pal);
  } else if (engine.scene === 'concert') {
    drawConcertWorld(ctx, engine, pal);
  } else if (engine.scene === 'castle') {
    drawCastleWorld(ctx, engine, pal);
  }

  // 8) Cozy Star-Cloud Bed during Bedtime Twilight (appears gently on Meadow or current world)
  if (engine.bedPillowAlpha > 0.01) {
    drawCozyCloudBed(ctx, engine);
  }

  // 9) Drifting Golden Fireflies in Sunset / Twilight
  if (twilight > 0.25) {
    drawFireflies(ctx, width, groundY, engine.simTime, twilight);
  }
}

function drawTwilightStars(
  ctx: CanvasRenderingContext2D,
  w: number,
  groundY: number,
  t: number,
  alpha: number
): void {
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197.3 + 43) % 1000) / 1000 * w;
    const sy = ((i * 113.7 + 19) % 1000) / 1000 * (groundY * 0.82);
    const twinkle = 0.45 + 0.55 * Math.sin(t * (1.8 + (i % 4) * 0.6) + i * 1.9);
    const r = (i % 5 === 0 ? 4.2 : 2.3) * (0.7 + twinkle * 0.45);
    ctx.fillStyle = `rgba(255, 249, 212, ${(alpha * twinkle).toFixed(3)})`;
    if (i % 5 === 0) {
      drawFourPointStar(ctx, sx, sy, r * 2.2, r * 0.6);
    } else {
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSunbeams(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  w: number,
  h: number,
  t: number,
  alpha: number
): void {
  ctx.save();
  ctx.translate(sx, sy);
  const maxR = Math.hypot(w, h) * 0.85;
  for (let i = 0; i < 7; i++) {
    const ang = -0.25 + i * 0.42 + Math.sin(t * 0.25 + i) * 0.05;
    const spread = 0.095;
    const grad = ctx.createRadialGradient(0, 0, 20, 0, 0, maxR);
    grad.addColorStop(0, `rgba(255, 250, 215, ${(0.18 * alpha).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(255, 246, 200, ${(0.06 * alpha).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 246, 200, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, maxR, ang - spread, ang + spread);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSunOrMoon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  engine: GameEngine,
  twilight: number,
  sunColor: string,
  sunGlow: string
): void {
  ctx.save();
  const bounce = 1 + Math.sin(engine.sunBounce * Math.PI) * 0.24;
  ctx.translate(x, y);
  ctx.scale(bounce, bounce);

  // Soft outer halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.4);
  halo.addColorStop(0, twilight > 0.65 ? 'rgba(255, 247, 200, 0.55)' : 'rgba(255, 240, 160, 0.58)');
  halo.addColorStop(1, 'rgba(255, 240, 160, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2);
  ctx.fill();

  if (twilight > 0.65) {
    // Cozy Glowing Crescent Moon!
    ctx.fillStyle = '#fff5bd';
    ctx.strokeStyle = '#d9bf78';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0.45, Math.PI * 2 - 0.55, false);
    ctx.quadraticCurveTo(-r * 0.08, 0, Math.cos(0.45) * r * 0.92, Math.sin(0.45) * r * 0.92);
    ctx.fill();
    ctx.stroke();

    // Cute peaceful sleeping face on moon
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-r * 0.36, -r * 0.05, r * 0.12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 160, 190, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, r * 0.14, r * 0.12, r * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Scalloped storybook sun petals
    const rays = 12;
    ctx.save();
    ctx.rotate(engine.simTime * 0.18);
    ctx.fillStyle = sunGlow;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12, r * 0.25, r * 0.16, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Sun body
    ctx.fillStyle = sunColor;
    ctx.strokeStyle = '#f0a94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosy sun cheeks
    ctx.fillStyle = 'rgba(255, 130, 145, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, r * 0.14, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
    ctx.ellipse(r * 0.42, r * 0.14, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes or Cool Sunglasses!
    if (engine.sunCoolTimer > 0) {
      ctx.fillStyle = '#4c3266';
      ctx.strokeStyle = '#ff6b9d';
      ctx.lineWidth = 2.5;
      roundRect(ctx, -r * 0.56, -r * 0.24, r * 0.46, r * 0.3, 6);
      ctx.fill();
      ctx.stroke();
      roundRect(ctx, r * 0.1, -r * 0.24, r * 0.46, r * 0.3, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, -r * 0.1);
      ctx.lineTo(r * 0.1, -r * 0.1);
      ctx.stroke();
      // Glint on sunglasses
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(-r * 0.46, -r * 0.18, r * 0.12, r * 0.06);
      ctx.fillRect(r * 0.2, -r * 0.18, r * 0.12, r * 0.06);
    } else {
      ctx.fillStyle = INK_COLOR;
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.08, r * 0.09, 0, Math.PI * 2);
      ctx.arc(r * 0.28, -r * 0.08, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-r * 0.31, -r * 0.11, r * 0.035, 0, Math.PI * 2);
      ctx.arc(r * 0.25, -r * 0.11, r * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm smile
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, r * 0.06, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

function drawDistantSkyArch(
  ctx: CanvasRenderingContext2D,
  w: number,
  groundY: number,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const cx = w * 0.56;
  const cy = groundY + 30;
  const baseR = Math.min(w * 0.46, groundY * 0.92);
  const bandW = Math.max(8, baseR * 0.036);
  for (let i = 0; i < RAINBOW_BANDS.length; i++) {
    ctx.strokeStyle = RAINBOW_BANDS[i];
    ctx.lineWidth = bandW;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR - i * (bandW - 1), Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  cl: CloudProp,
  engine: GameEngine,
  fill: string,
  shade: string
): void {
  const { width, height } = engine.layout;
  const cx = cl.x * width;
  const cy = cl.y * height + Math.sin(engine.simTime * 1.2 + cl.id) * 4;
  const puffScale = 1 + cl.puff * 0.22;
  const s = cl.scale * puffScale * (engine.layout.isCompact ? 0.75 : 1.0);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);

  const isXylo = engine.scene === 'concert';
  const mainFill = isXylo ? RAINBOW_BANDS[cl.noteIndex % RAINBOW_BANDS.length] : fill;

  // Soft lower shadow puff
  ctx.fillStyle = isXylo ? 'rgba(90, 59, 92, 0.22)' : shade;
  drawCloudSilhouette(ctx, 0, 7, 1.02);
  ctx.fill();

  // Main cloud puff
  ctx.fillStyle = mainFill;
  drawCloudSilhouette(ctx, 0, 0, 1.0);
  ctx.fill();

  if (isXylo) {
    // Soft luminous white inner rim so xylophone clouds look like candy pillows!
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    drawCloudSilhouette(ctx, 0, -4, 0.85);
    ctx.fill();
  }

  // Cute storybook cloud face!
  ctx.fillStyle = INK_COLOR;
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  if (engine.isBedtime) {
    // Sleepy closed eyes
    ctx.beginPath();
    ctx.arc(-14, 2, 5, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.moveTo(9, 2);
    ctx.arc(14, 2, 5, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (cl.puff > 0.25 || cl.sneezeTimer > 0) {
    // Happy squint >< eyes when sneezed/tapped!
    ctx.beginPath();
    ctx.moveTo(-18, -2);
    ctx.lineTo(-11, 2);
    ctx.lineTo(-18, 6);
    ctx.moveTo(18, -2);
    ctx.lineTo(11, 2);
    ctx.lineTo(18, 6);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-14, 1, 3.3, 0, Math.PI * 2);
    ctx.arc(14, 1, 3.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rosy cloud blush
  ctx.fillStyle = `rgba(255, 130, 175, ${(0.28 + cl.blush * 0.45).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(-24, 7, 7, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(24, 7, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Smile or silly 'o' toot mouth
  if (cl.faceMood === 'silly' && cl.blush > 0.2) {
    ctx.fillStyle = '#ff7fa8';
    ctx.beginPath();
    ctx.ellipse(0, 10, 5.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 5, 6.5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCloudSilhouette(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  sc: number
): void {
  ctx.beginPath();
  ctx.arc(ox - 34 * sc, oy + 6 * sc, 24 * sc, 0, Math.PI * 2);
  ctx.arc(ox - 12 * sc, oy - 10 * sc, 30 * sc, 0, Math.PI * 2);
  ctx.arc(ox + 18 * sc, oy - 6 * sc, 27 * sc, 0, Math.PI * 2);
  ctx.arc(ox + 38 * sc, oy + 7 * sc, 22 * sc, 0, Math.PI * 2);
  ctx.arc(ox, oy + 12 * sc, 25 * sc, 0, Math.PI * 2);
}

function drawMeadowTerrain(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  pal: ReturnType<typeof sampleSkyPalette>,
  twilight: number
): void {
  const { width, height, groundY } = engine.layout;

  // Distant pastel castle silhouette & storybook cloud-canopy trees on back hill!
  drawDistantCastleSpire(ctx, width * 0.16, groundY - 58, 0.62, twilight);
  drawPastelTree(ctx, width * 0.06, groundY - 40, 0.9, '#8ee0ab', '#73c994', twilight);
  drawPastelTree(ctx, width * 0.43, groundY - 62, 0.72, '#a7e8a9', '#83cf91', twilight);
  drawPastelTree(ctx, width * 0.77, groundY - 68, 0.86, '#92e0b4', '#6ec49a', twilight);
  drawPastelTree(ctx, width * 0.94, groundY - 46, 0.95, '#ffb7d9', '#eb96c0', twilight);

  // Back rolling hill
  ctx.fillStyle = pal.hillBack;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, groundY - 46);
  ctx.quadraticCurveTo(width * 0.26, groundY - 120, width * 0.54, groundY - 52);
  ctx.quadraticCurveTo(width * 0.82, groundY - 115, width, groundY - 44);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Mid hill
  ctx.fillStyle = pal.hillMid;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, groundY - 20);
  ctx.quadraticCurveTo(width * 0.3, groundY - 68, width * 0.62, groundY - 24);
  ctx.quadraticCurveTo(width * 0.85, groundY - 56, width, groundY - 16);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Foreground velvety sunlit meadow
  const meadowGrad = ctx.createLinearGradient(0, groundY - 20, 0, height);
  meadowGrad.addColorStop(0, pal.hillFront);
  meadowGrad.addColorStop(1, pal.hillFrontDeep);
  ctx.fillStyle = meadowGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, groundY - 8);
  ctx.quadraticCurveTo(width * 0.5, groundY - 30, width, groundY - 6);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Subtle sunlit grass highlight rim
  ctx.strokeStyle = 'rgba(255, 255, 225, 0.38)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, groundY - 8);
  ctx.quadraticCurveTo(width * 0.5, groundY - 30, width, groundY - 6);
  ctx.stroke();

  // Painterly foreground grass tufts for lush storybook depth
  drawGrassTufts(ctx, width, groundY, engine.simTime, pal.hillFrontDeep);

  // Drifting golden sunlit dandelion motes in daytime
  if (twilight < 0.6) {
    drawSunlitMotes(ctx, width, groundY, engine.simTime, 1 - twilight * 1.4);
  }

  // Shimmering Bubble Pond!
  const pond = engine.getPondBounds();
  ctx.save();
  const pondGrad = ctx.createLinearGradient(pond.x, pond.y - pond.ry, pond.x, pond.y + pond.ry);
  pondGrad.addColorStop(0, pal.waterTop);
  pondGrad.addColorStop(1, pal.waterBot);
  ctx.fillStyle = pondGrad;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute pink water-lily pad floating on the pond!
  const lx = pond.x + pond.rx * 0.42;
  const ly = pond.y - pond.ry * 0.25 + Math.sin(engine.simTime * 2) * 2;
  ctx.fillStyle = '#6ad686';
  ctx.strokeStyle = '#47a362';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(lx, ly, 18, 9, 0.1, 0.3, Math.PI * 2 - 0.15);
  ctx.lineTo(lx, ly);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Little lotus blossom on lily pad
  ctx.fillStyle = '#ff99cc';
  ctx.beginPath();
  ctx.ellipse(lx - 4, ly - 5, 6, 4, -0.3, 0, Math.PI * 2);
  ctx.ellipse(lx + 4, ly - 5, 6, 4, 0.3, 0, Math.PI * 2);
  ctx.ellipse(lx, ly - 7, 5, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated water specular ripples inside pond
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const ph = ((engine.simTime * 0.5 + i * 0.33) % 1);
    const rx = pond.rx * (0.2 + ph * 0.55);
    const ry = pond.ry * (0.2 + ph * 0.55);
    ctx.globalAlpha = (1 - ph) * 0.65;
    ctx.beginPath();
    ctx.ellipse(pond.x - 10 + i * 12, pond.y + 2, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Swaying painted flowers
  for (const f of engine.flowers) {
    const fx = f.xNorm * width;
    const fy = groundY + f.yOffset;
    // Don't draw flower right inside pond
    const pdx = (fx - pond.x) / (pond.rx + 12);
    const pdy = (fy - pond.y) / (pond.ry + 12);
    if (pdx * pdx + pdy * pdy < 1) continue;
    drawFlower(ctx, fx, fy, f.scale * f.bloom, f.hue, Math.sin(f.swayPhase) * 0.14, f.spin * Math.PI * 2);
  }

  // Bouncy Toadstools (with peeking frog!)
  for (const t of engine.toadstools) {
    drawToadstool(ctx, t, t.xNorm * width, groundY + 6, false);
  }
}

function drawSalonWorld(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  pal: ReturnType<typeof sampleSkyPalette>
): void {
  const { width, height, groundY } = engine.layout;

  // Soft rose-lavender cloud pavilion backdrop
  const wallGrad = ctx.createLinearGradient(0, 0, 0, height);
  wallGrad.addColorStop(0, '#ffe8f5');
  wallGrad.addColorStop(0.55, '#f4e4ff');
  wallGrad.addColorStop(1, '#e1d3ff');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height);

  // Scalloped fairy curtains + warm glowing string fairy lights along top!
  ctx.fillStyle = '#ffc7e3';
  const scallops = 9;
  const sw = width / scallops;
  for (let i = 0; i < scallops; i++) {
    ctx.beginPath();
    ctx.arc(sw * (i + 0.5), 14, sw * 0.56, 0, Math.PI);
    ctx.fill();
  }
  ctx.save();
  ctx.strokeStyle = 'rgba(220, 175, 225, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < scallops; i++) {
    ctx.moveTo(sw * i, 18);
    ctx.quadraticCurveTo(sw * (i + 0.5), 54, sw * (i + 1), 18);
  }
  ctx.stroke();
  for (let i = 0; i < scallops; i++) {
    const bx = sw * (i + 0.5);
    const by = 36;
    const glow = ctx.createRadialGradient(bx, by, 2, bx, by, 18);
    glow.addColorStop(0, 'rgba(255, 245, 175, 0.9)');
    glow.addColorStop(1, 'rgba(255, 245, 175, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Ornate Golden Royal Mirror behind the unicorn!
  const mx = width * 0.47;
  const my = groundY - 125;
  const mrX = Math.min(180, width * 0.25);
  const mrY = Math.min(155, groundY * 0.34);

  ctx.save();
  ctx.fillStyle = '#ffe599';
  ctx.strokeStyle = '#d49d3b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(mx, my, mrX + 16, mrY + 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const mirrorGrad = ctx.createLinearGradient(mx - mrX, my - mrY, mx + mrX, my + mrY);
  mirrorGrad.addColorStop(0, '#ffffff');
  mirrorGrad.addColorStop(0.35, '#dff6ff');
  mirrorGrad.addColorStop(0.7, '#ffeefb');
  mirrorGrad.addColorStop(1, '#e0f4ff');
  ctx.fillStyle = mirrorGrad;
  ctx.beginPath();
  ctx.ellipse(mx, my, mrX, mrY, 0, 0, Math.PI * 2);
  ctx.fill();

  // Diagonal glass shine
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.beginPath();
  ctx.ellipse(mx - mrX * 0.25, my - mrY * 0.15, mrX * 0.18, mrY * 0.65, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Soft pastel tiled floor
  ctx.fillStyle = '#f8d8f0';
  ctx.fillRect(0, groundY - 12, width, height - groundY + 12);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, groundY - 12);
  ctx.lineTo(width, groundY - 12);
  ctx.stroke();

  // Giant Foamy Rainbow Bubble Tub (back rim & water behind unicorn; front bowl wraps over feet in drawSalonTubForeground!)
  const tubX = mx;
  const tubY = groundY + 12;
  if (engine.salonCategory === 'bath') {
    ctx.save();
    // Tub back rim
    ctx.fillStyle = '#fff5fc';
    ctx.strokeStyle = '#e5a4d0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(tubX, tubY - 16, 170, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sparkling turquoise bubble-bath water
    ctx.fillStyle = '#9fe7ff';
    ctx.beginPath();
    ctx.ellipse(tubX, tubY - 14, 152, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Plush Royal Star Carpet
    ctx.save();
    ctx.fillStyle = '#ff9ecb';
    ctx.strokeStyle = '#ffe37a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(tubX, tubY + 8, 175, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.sunGlow;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(tubX, tubY + 8, 128, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawConcertWorld(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  _pal: ReturnType<typeof sampleSkyPalette>
): void {
  const { width, height, groundY } = engine.layout;

  // Dreamy rainbow stage spotlights sweeping gently across sky
  ctx.save();
  const beams = [0.2, 0.5, 0.8];
  beams.forEach((bx, i) => {
    const sway = Math.sin(engine.simTime * 1.4 + i * 2.1) * 0.25;
    const x = width * bx;
    ctx.save();
    ctx.translate(x, groundY + 10);
    ctx.rotate(sway);
    const g = ctx.createLinearGradient(0, 0, 0, -height * 0.8);
    const col = RAINBOW_BANDS[(i * 2) % RAINBOW_BANDS.length];
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.14 + engine.concertFlash * 0.16;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-25, 0);
    ctx.lineTo(-140, -height * 0.85);
    ctx.lineTo(140, -height * 0.85);
    ctx.lineTo(25, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();

  // Giant Cloud-Amphitheater Stage!
  ctx.save();
  // Fluffy white cloud stage base
  ctx.fillStyle = '#fff9fe';
  ctx.strokeStyle = '#e5c4f0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(width * 0.5, groundY + 18, width * 0.48, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rainbow stage edge stripe
  for (let i = 0; i < RAINBOW_BANDS.length; i++) {
    ctx.fillStyle = RAINBOW_BANDS[i];
    const segW = (width * 0.72) / RAINBOW_BANDS.length;
    const sx = width * 0.14 + i * segW;
    ctx.beginPath();
    ctx.roundRect(sx + 3, groundY + 42, segW - 6, 16, 8);
    ctx.fill();
  }

  // Fluffy foreground cloud puffs along bottom
  ctx.fillStyle = '#f5e6ff';
  for (let i = 0; i < 8; i++) {
    const cx = (i / 7) * width;
    ctx.beginPath();
    ctx.arc(cx, height - 40, 72 + (i % 2) * 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Bouncy Musical Drum-Mushrooms!
  for (const t of engine.toadstools) {
    drawToadstool(ctx, t, t.xNorm * width, groundY + 12, true);
  }
}

function drawCastleWorld(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  pal: ReturnType<typeof sampleSkyPalette>
): void {
  const { width, height, groundY } = engine.layout;

  // Big whimsical Pastel Cloud-Castle in the background!
  drawDistantCastleSpire(ctx, width * 0.5, groundY - 22, engine.layout.isCompact ? 0.95 : 1.38, 0);

  // Soft floating cloud terrace floor
  const floorGrad = ctx.createLinearGradient(0, groundY - 24, 0, height);
  floorGrad.addColorStop(0, '#fff7fd');
  floorGrad.addColorStop(0.4, '#efe0ff');
  floorGrad.addColorStop(1, pal.hillMid);
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, groundY - 10);
  ctx.quadraticCurveTo(width * 0.5, groundY - 34, width, groundY - 10);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Mystery Eggs nestled on soft cloud pillows!
  for (const egg of engine.eggs) {
    drawMysteryEgg(ctx, egg, engine.simTime);
  }

  // Bubbling Iridescent Magic Cauldron!
  drawMagicCauldron(ctx, engine);
}

function drawDistantCastleSpire(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  twilight: number
): void {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // Castle body
  ctx.fillStyle = twilight > 0.6 ? '#8b7cc2' : '#fff2fb';
  ctx.strokeStyle = twilight > 0.6 ? '#5e5094' : '#e0b7e3';
  ctx.lineWidth = 3;

  // Left, Center, Right towers
  const towers = [
    { x: -72, w: 40, h: 108, roof: '#ff96c5' },
    { x: 0, w: 56, h: 150, roof: '#98c8ff' },
    { x: 72, w: 40, h: 108, roof: '#c49eff' },
  ];

  // Connecting wall
  ctx.fillRect(-68, -72, 136, 76);
  ctx.strokeRect(-68, -72, 136, 76);

  for (const tw of towers) {
    ctx.fillStyle = twilight > 0.6 ? '#9989cf' : '#fff7fd';
    ctx.fillRect(tw.x - tw.w / 2, -tw.h, tw.w, tw.h + 4);
    ctx.strokeRect(tw.x - tw.w / 2, -tw.h, tw.w, tw.h + 4);

    // Conical storybook spire roof
    ctx.fillStyle = tw.roof;
    ctx.beginPath();
    ctx.moveTo(tw.x - tw.w * 0.65, -tw.h + 2);
    ctx.lineTo(tw.x, -tw.h - 54);
    ctx.lineTo(tw.x + tw.w * 0.65, -tw.h + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fluttering flag
    ctx.fillStyle = '#ffe169';
    ctx.beginPath();
    ctx.moveTo(tw.x, -tw.h - 54);
    ctx.lineTo(tw.x + 22, -tw.h - 46);
    ctx.lineTo(tw.x, -tw.h - 38);
    ctx.closePath();
    ctx.fill();

    // Glowing arched window
    ctx.fillStyle = twilight > 0.5 ? '#ffe88a' : '#bfe8ff';
    ctx.beginPath();
    ctx.arc(tw.x, -tw.h * 0.56, 9, Math.PI, 0);
    ctx.lineTo(tw.x + 9, -tw.h * 0.56 + 14);
    ctx.lineTo(tw.x - 9, -tw.h * 0.56 + 14);
    ctx.closePath();
    ctx.fill();
  }

  // Grand arched gateway
  ctx.fillStyle = '#ffd1e8';
  ctx.beginPath();
  ctx.arc(0, -18, 20, Math.PI, 0);
  ctx.lineTo(20, 4);
  ctx.lineTo(-20, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawMysteryEgg(ctx: CanvasRenderingContext2D, egg: MysteryEgg, t: number): void {
  ctx.save();
  ctx.translate(egg.x, egg.y);

  // Fluffy cloud nest cushion (clean unified puff)
  ctx.fillStyle = '#e5d4f5';
  ctx.beginPath();
  ctx.arc(-22, 10, 18, 0, Math.PI * 2);
  ctx.arc(0, 14, 23, 0, Math.PI * 2);
  ctx.arc(22, 10, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.arc(-22, 6, 17, 0, Math.PI * 2);
  ctx.arc(0, 10, 22, 0, Math.PI * 2);
  ctx.arc(22, 6, 17, 0, Math.PI * 2);
  ctx.fill();

  if (egg.hatched) {
    // Cracked leftover pastel eggshell halves!
    ctx.fillStyle = `hsl(${egg.hue}, 82%, 86%)`;
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-16, 4, 15, 0.15 * Math.PI, 0.95 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Wobbly pastel egg!
  ctx.rotate(egg.wobble * 0.18 + Math.sin(t * 2.5 + egg.id) * 0.04);

  const grad = ctx.createRadialGradient(-10, -40, 6, 0, -24, 42);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, `hsl(${egg.hue}, 92%, 88%)`);
  grad.addColorStop(1, `hsl(${egg.hue}, 80%, 74%)`);
  ctx.fillStyle = grad;
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.8;

  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.bezierCurveTo(30, -62, 34, -18, 26, 2);
  ctx.quadraticCurveTo(0, 14, -26, 2);
  ctx.bezierCurveTo(-34, -18, -30, -62, 0, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute decorative dots / stripes on egg
  ctx.fillStyle = `hsl(${(egg.hue + 55) % 360}, 92%, 72%)`;
  ctx.beginPath();
  ctx.arc(-11, -34, 6.5, 0, Math.PI * 2);
  ctx.arc(12, -24, 7.5, 0, Math.PI * 2);
  ctx.arc(-4, -12, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Glowing cracks as she taps (1 or 2 taps)!
  if (egg.taps >= 1) {
    ctx.strokeStyle = '#fff59d';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-14, -34);
    ctx.lineTo(-4, -26);
    ctx.lineTo(6, -33);
    if (egg.taps >= 2) {
      ctx.lineTo(16, -22);
      ctx.moveTo(-4, -26);
      ctx.lineTo(0, -14);
    }
    ctx.stroke();
  }

  ctx.restore();
}

function drawMagicCauldron(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const caul = engine.getCauldronPos();
  const c = engine.cauldron;
  const sc = 1 + c.splashAmount * 0.14 + (c.eruptTimer > 0 ? Math.sin(engine.simTime * 22) * 0.06 : 0);

  ctx.save();
  ctx.translate(caul.x, caul.y);
  ctx.scale(sc, 2 - sc * 0.96);

  // Glowing magic potion glow above rim
  const glow = ctx.createRadialGradient(0, -34, 10, 0, -40, 88);
  glow.addColorStop(0, c.swirlColor);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.45 + c.splashAmount * 0.35;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -34, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Cauldron round belly (pastel starry plum — cozy, not spooky!)
  const bodyGrad = ctx.createRadialGradient(-18, -10, 8, 0, 4, 64);
  bodyGrad.addColorStop(0, '#7c5fa8');
  bodyGrad.addColorStop(1, '#4c3473');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 6, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden star emblem on cauldron front
  ctx.fillStyle = '#ffe275';
  drawFivePointStar(ctx, 0, 14, 16, 7);

  // Swirly bubbling potion surface
  ctx.fillStyle = c.swirlColor;
  ctx.beginPath();
  ctx.ellipse(0, -34, 48, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bubbling surface domes
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let i = 0; i < 4; i++) {
    const ph = (c.bubblePhase + i * 1.5) % (Math.PI * 2);
    const bx = Math.cos(i * 2.1) * 26;
    const br = 5 + Math.sin(ph) * 4;
    if (br > 2) {
      ctx.beginPath();
      ctx.arc(bx, -36 - Math.abs(Math.sin(ph)) * 6, br, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Glossy rim
  ctx.strokeStyle = '#ffdf78';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(0, -34, 51, 16, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Visual indicator of tossed ingredients floating right above cauldron (zero numbers!)
  c.ingredients.forEach((_, idx) => {
    const ox = (idx - 0.5) * 26;
    const oy = -64 + Math.sin(engine.simTime * 5 + idx) * 5;
    ctx.fillStyle = '#fff59d';
    drawFivePointStar(ctx, ox, oy, 11, 5);
  });

  ctx.restore();
}

function drawCozyCloudBed(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const bed = engine.getBedPos();
  ctx.save();
  ctx.globalAlpha = engine.bedPillowAlpha;
  ctx.translate(bed.x, bed.y);

  // Soft warm nightlight halo under bed
  const glow = ctx.createRadialGradient(0, -10, 20, 0, -10, bed.rx * 1.35);
  glow.addColorStop(0, 'rgba(255, 232, 175, 0.35)');
  glow.addColorStop(1, 'rgba(255, 232, 175, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(0, -6, bed.rx * 1.35, bed.ry * 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy cloud mattress
  ctx.fillStyle = '#f6edff';
  ctx.strokeStyle = '#c5b3e8';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 4, bed.rx, bed.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft pillows (drawn behind unicorns; the cozy starry quilt blanket folds OVER them in drawBedtimeBlanketForeground!)
  ctx.fillStyle = '#ffe5f2';
  ctx.beginPath();
  ctx.ellipse(-bed.rx * 0.56, -12, 42, 22, -0.15, 0, Math.PI * 2);
  ctx.ellipse(bed.rx * 0.56, -12, 42, 22, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawBedtimeBlanketForeground(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine
): void {
  if (engine.bedPillowAlpha <= 0.01) return;
  const tuckedCount = engine.getActiveUnicorns().filter((u) => u.tuckedIn).length;
  if (tuckedCount <= 0) return;

  const bed = engine.getBedPos();
  ctx.save();
  ctx.globalAlpha = engine.bedPillowAlpha;
  ctx.translate(bed.x, bed.y);

  // Plush starry quilt tucked warmly OVER the unicorns' bodies (leaving their sleepy heads peeking out!)
  const qGrad = ctx.createLinearGradient(0, -34, 0, bed.ry + 12);
  qGrad.addColorStop(0, '#b59bf5');
  qGrad.addColorStop(0.55, '#8c74de');
  qGrad.addColorStop(1, '#6c56bd');
  ctx.fillStyle = qGrad;
  ctx.strokeStyle = '#fff0b3';
  ctx.lineWidth = 3.5;

  const w = bed.rx * 0.94;
  ctx.beginPath();
  ctx.moveTo(-w, 4);
  ctx.quadraticCurveTo(-w * 0.5, -48, 0, -44);
  ctx.quadraticCurveTo(w * 0.5, -48, w, 4);
  ctx.quadraticCurveTo(w * 0.85, bed.ry * 0.88, 0, bed.ry * 0.92);
  ctx.quadraticCurveTo(-w * 0.85, bed.ry * 0.88, -w, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft cream scalloped top-edge trim on quilt
  ctx.strokeStyle = '#fff8de';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.92, -2);
  ctx.quadraticCurveTo(-w * 0.45, -46, 0, -42);
  ctx.quadraticCurveTo(w * 0.45, -46, w * 0.92, -2);
  ctx.stroke();

  // Twinkling golden stars stitched onto the blanket
  ctx.fillStyle = '#fff2a8';
  for (let i = -3; i <= 3; i++) {
    drawFivePointStar(ctx, i * (bed.rx * 0.22), -2 + (Math.abs(i) % 2) * 14, 9, 4);
  }

  ctx.restore();
}

export function drawSalonTubForeground(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine
): void {
  if (engine.scene !== 'salon' || engine.salonCategory !== 'bath') return;
  const { width, groundY } = engine.layout;
  const tubX = width * 0.47;
  const tubY = groundY + 12;

  ctx.save();
  // Glossy pastel pink front tub bowl wrapping warmly around the unicorn's feet!
  const tubGrad = ctx.createLinearGradient(tubX, tubY - 18, tubX, tubY + 60);
  tubGrad.addColorStop(0, '#ffe3f4');
  tubGrad.addColorStop(1, '#f0a3d1');
  ctx.fillStyle = tubGrad;
  ctx.strokeStyle = '#db8ec0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(tubX - 170, tubY - 14);
  ctx.quadraticCurveTo(tubX - 152, tubY + 62, tubX, tubY + 62);
  ctx.quadraticCurveTo(tubX + 152, tubY + 62, tubX + 170, tubY - 14);
  ctx.quadraticCurveTo(tubX, tubY + 4, tubX - 170, tubY - 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden claw feet
  ctx.fillStyle = '#ffcf66';
  ctx.strokeStyle = '#c98e2b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(tubX - 115, tubY + 56, 14, 0, Math.PI * 2);
  ctx.arc(tubX + 115, tubY + 56, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Billowing iridescent foam suds overflowing the front lip!
  for (let i = -5; i <= 5; i++) {
    const bx = tubX + i * 29;
    const by = tubY - 12 + Math.sin(engine.simTime * 2.8 + i) * 3.5;
    const br = 15 + (Math.abs(i) % 2) * 5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = 'rgba(170, 224, 255, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawFireflies(
  ctx: CanvasRenderingContext2D,
  w: number,
  groundY: number,
  t: number,
  alpha: number
): void {
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const fx = ((i * 173 + Math.sin(t * 0.55 + i) * 75) % w + w) % w;
    const fy = groundY - 30 - ((i * 37) % 220) + Math.cos(t * 1.1 + i * 2) * 18;
    const pulse = 0.35 + 0.65 * Math.sin(t * 2.8 + i * 1.7);
    const r = 6 + pulse * 8;
    const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, r);
    g.addColorStop(0, `rgba(255, 248, 175, ${(alpha * pulse).toFixed(2)})`);
    g.addColorStop(1, 'rgba(255, 248, 175, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawToadstool(
  ctx: CanvasRenderingContext2D,
  t: ToadstoolProp,
  x: number,
  y: number,
  isDrum: boolean
): void {
  ctx.save();
  const s = t.scale;
  const inf = t.inflate;
  ctx.translate(x, y);
  ctx.scale(s * (1 + inf * 0.28), s * (1 - inf * 0.16));

  // Peeking cute tiny frog!
  if (t.frogPeek > 0) {
    const peekH = Math.min(1, t.frogPeek) * 26;
    ctx.save();
    ctx.translate(0, -34 - peekH);
    ctx.fillStyle = '#7ce085';
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 8, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Big goofy frog eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-8, -3, 6.5, 0, Math.PI * 2);
    ctx.arc(8, -3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(-7, -3, 3, 0, Math.PI * 2);
    ctx.arc(9, -3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Mushroom stalk
  ctx.fillStyle = '#fff5e4';
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-14, -26, 28, 30, 10);
  ctx.fill();
  ctx.stroke();

  // Plump bouncy cap
  ctx.fillStyle = isDrum ? RAINBOW_BANDS[t.id % RAINBOW_BANDS.length] : `hsl(${t.hue}, 88%, 68%)`;
  ctx.beginPath();
  ctx.ellipse(0, -24, 34, 21, 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(34, -14, 0, -14);
  ctx.quadraticCurveTo(-34, -14, -34, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cream polka dots
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.arc(-15, -31, 6, 0, Math.PI * 2);
  ctx.arc(4, -36, 7, 0, Math.PI * 2);
  ctx.arc(19, -28, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFlower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  hue: number,
  sway: number,
  spin: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  ctx.scale(scale, scale);

  // Stem
  ctx.strokeStyle = '#5eb86e';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4, -10, 0, -20);
  ctx.stroke();

  // Petals
  ctx.translate(0, -21);
  ctx.rotate(spin);
  ctx.fillStyle = `hsl(${hue}, 92%, 78%)`;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 5.2, 4.2, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffe56b';
  ctx.beginPath();
  ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPastelTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  leafLight: string,
  leafDark: string,
  twilight: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = 1 - twilight * 0.32;

  // Curved storybook trunk
  ctx.fillStyle = '#c49678';
  ctx.beginPath();
  ctx.roundRect(-7, -34, 14, 42, 6);
  ctx.fill();

  // Fluffy gouache cloud-canopy
  ctx.fillStyle = leafDark;
  ctx.beginPath();
  ctx.arc(-18, -42, 22, 0, Math.PI * 2);
  ctx.arc(18, -42, 22, 0, Math.PI * 2);
  ctx.arc(0, -58, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = leafLight;
  ctx.beginPath();
  ctx.arc(-14, -48, 19, 0, Math.PI * 2);
  ctx.arc(14, -48, 19, 0, Math.PI * 2);
  ctx.arc(0, -64, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGrassTufts(
  ctx: CanvasRenderingContext2D,
  w: number,
  groundY: number,
  t: number,
  col: string
): void {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.52;
  for (let i = 0; i < 14; i++) {
    const gx = ((i + 0.5) / 14) * w;
    const gy = groundY + 18 + (i % 3) * 22;
    const sw = Math.sin(t * 2 + i) * 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx - 6 + sw, gy - 12, gx - 9 + sw, gy - 16);
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + sw, gy - 14, gx + sw, gy - 20);
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 6 + sw, gy - 11, gx + 9 + sw, gy - 15);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSunlitMotes(
  ctx: CanvasRenderingContext2D,
  w: number,
  groundY: number,
  t: number,
  alpha: number
): void {
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const mx = ((i * 157 + t * 12 + Math.sin(t * 0.7 + i) * 32) % w + w) % w;
    const my = 70 + ((i * 63 + Math.cos(t * 0.9 + i * 2) * 24) % Math.max(120, groundY - 90));
    const pulse = 0.35 + 0.65 * Math.sin(t * 2.2 + i * 1.4);
    ctx.fillStyle = `rgba(255, 253, 224, ${(alpha * pulse * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(mx, my, 2.2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
