import type { GameEngine } from '../game/engine';
import {
  drawBubbles,
  drawFlyingTreats,
  drawIdleHint,
  drawParticlesAndRipples,
  drawRainbows,
} from './effectsRenderer';
import {
  drawBedtimeBlanketForeground,
  drawSalonTubForeground,
  drawSkyAndWorld,
} from './skyAndWorld';
import { TextureCache } from './textures';
import { drawZeroWordUI } from './uiRenderer';
import { drawCritter, drawUnicorn } from './unicornRenderer';

export class StorybookRenderer {
  private textures = new TextureCache();

  public render(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const { width, height } = engine.layout;

    ctx.save();

    // Gentle comedic camera jiggle on Mega Farts & Cauldron Eruptions!
    if (engine.cameraShake > 0.01) {
      const mag = engine.cameraShake * 11;
      const ox = Math.sin(engine.simTime * 54) * mag;
      const oy = Math.cos(engine.simTime * 47) * mag * 0.7;
      ctx.translate(ox, oy);
    }

    // 1) Painted Sky, Sun/Moon, Clouds, Hills, Pond/Salon/Concert/Castle & Cozy Bed
    drawSkyAndWorld(ctx, engine);

    // 2) Living Painted Watercolor Rainbows (outdoor scenes only!)
    if (engine.scene !== 'salon') {
      drawRainbows(ctx, engine);
    }

    // 3) Hatched Companion Critters (visible in Meadow, Concert, Castle)
    if (engine.scene !== 'salon') {
      for (const c of engine.critters) {
        drawCritter(ctx, c, engine.simTime);
      }
    }

    // 4) Articulated Storybook Unicorns (sorted by Y for clean overlap)
    const visibleUnicorns =
      engine.scene === 'salon'
        ? [engine.getSalonUnicorn()]
        : [...engine.getActiveUnicorns()].sort((a, b) => a.y - b.y);

    for (const u of visibleUnicorns) {
      drawUnicorn(ctx, u, engine);
    }

    // 4b) Foreground cozy layers (Salon Bubble Tub front bowl & Bedtime Starry Quilt tucked OVER sleeping unicorns!)
    drawSalonTubForeground(ctx, engine);
    drawBedtimeBlanketForeground(ctx, engine);

    // 5) Iridescent Thin-Film Soap & Fart Bubbles (in front of unicorns so trapped unicorns sit inside!)
    drawBubbles(ctx, engine);

    // 6) Flying / Dragged Treats
    drawFlyingTreats(ctx, engine);

    // 7) Sparkles, Hearts, Fart-Puffs, Confetti, Musical Notes & Touch Ripples
    drawParticlesAndRipples(ctx, engine);

    // 8) Zero-Word Tactile Cloud Dock & Medallions
    drawZeroWordUI(ctx, engine);

    // 9) Gentle Zero-Word Idle Hint Halo (if untouched for >4.6s)
    drawIdleHint(ctx, engine);

    // 10) Subtle Warm Watercolor Paper Grain Overlay (storybook richness!)
    const paper = this.textures.ensurePaper(ctx);
    if (paper) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.095;
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Soft dreamy vignette glow at edges
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.38,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.75
    );
    vig.addColorStop(0, 'rgba(255,255,255,0)');
    vig.addColorStop(1, 'rgba(72, 42, 92, 0.10)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // Scene transition gentle sparkle fade pop
    if (engine.sceneTransition > 0.01) {
      ctx.fillStyle = `rgba(255, 250, 255, ${(engine.sceneTransition * 0.25).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }
}
