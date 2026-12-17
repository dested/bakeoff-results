import { ENEMY_MAP } from './enemies';
import type { GameEngine } from './engine';
import {
  BUILD_SPOTS,
  CANAL_WIDTH,
  MAP_HEIGHT,
  MAP_WIDTH,
  ORCHID_POS,
  PATH_LENGTH,
  PATH_POINTS,
  PEDESTAL_RADIUS,
  samplePath,
  SLUICE_POS,
} from './map';
import { SeededRNG } from './rng';
import { ELEVATED_RANGE_MULT, getNextUpgrades, getTowerStats, TOWER_MAP } from './towers';
import type { BuildSpot, EnemyInstance, GroundHazard, Projectile, TowerId, TowerInstance, VisualEffect } from './types';

export interface RenderUIState {
  hoveredSpotId: number | null;
  selectedTowerUid: number | null;
  buildTool: TowerId | null;
  previewUpgradeRange: number | null;
  filmHighlightPos: { x: number; y: number; alpha: number; color: string } | null;
}

export class ConservatoryRenderer {
  private backdrop: HTMLCanvasElement;
  private animTime = 0;
  private motes: { x: number; y: number; r: number; speedX: number; speedY: number; phase: number }[] = [];

  constructor() {
    this.backdrop = document.createElement('canvas');
    this.backdrop.width = MAP_WIDTH;
    this.backdrop.height = MAP_HEIGHT;
    this.bakeBackdrop();
    const mRng = new SeededRNG(4207);
    for (let i = 0; i < 36; i++) {
      this.motes.push({
        x: mRng.range(0, MAP_WIDTH),
        y: mRng.range(0, MAP_HEIGHT),
        r: mRng.range(1.1, 2.5),
        speedX: mRng.range(4, 12),
        speedY: mRng.range(-7, -2),
        phase: mRng.range(0, Math.PI * 2),
      });
    }
  }

  /** Pre-renders the lush Art Nouveau Victorian Glasshouse garden & limestone canal once */
  private bakeBackdrop(): void {
    const ctx = this.backdrop.getContext('2d')!;
    const rng = new SeededRNG(1898);

    // 1. Deep conservatory slate-emerald earth gradient
    const bgGrad = ctx.createRadialGradient(540, 360, 80, 600, 380, 820);
    bgGrad.addColorStop(0, '#16302a');
    bgGrad.addColorStop(0.58, '#102420');
    bgGrad.addColorStop(1, '#091513');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    // 2. Subtle conservatory flagstone / conservatory ironwork grid
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 178, 155, 0.045)';
    ctx.lineWidth = 1;
    for (let x = 40; x < MAP_WIDTH; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, MAP_HEIGHT);
      ctx.stroke();
    }
    for (let y = 40; y < MAP_HEIGHT; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(MAP_WIDTH, y);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Organic moss patches & garden soil texture
    for (let i = 0; i < 90; i++) {
      const x = rng.range(0, MAP_WIDTH);
      const y = rng.range(0, MAP_HEIGHT);
      const r = rng.range(24, 95);
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      const isWarm = rng.next() > 0.65;
      g.addColorStop(0, isWarm ? 'rgba(54, 86, 62, 0.20)' : 'rgba(26, 66, 56, 0.24)');
      g.addColorStop(1, 'rgba(12, 28, 24, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Layered Art Nouveau Botanical Ferns, Monstera & Conservatory Moon-Buds
    for (let i = 0; i < 72; i++) {
      const fx = rng.range(15, MAP_WIDTH - 15);
      const fy = rng.range(15, MAP_HEIGHT - 15);
      const angle = rng.range(0, Math.PI * 2);
      const len = rng.range(30, 68);
      this.drawFernFrond(ctx, fx, fy, angle, len, rng.next() > 0.5 ? '#1c4436' : '#24523e');
    }

    // Subtle botanical blossoms & glowing orchid buds nestled in the moss
    for (let i = 0; i < 42; i++) {
      const bx = rng.range(24, MAP_WIDTH - 24);
      const by = rng.range(24, MAP_HEIGHT - 24);
      const isAmber = rng.next() > 0.55;
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = isAmber ? '#e8c468' : '#7ae6d4';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(bx + Math.cos(a) * 4, by + Math.sin(a) * 4, 3.2, 1.8, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff5d1';
      ctx.beginPath();
      ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Cloister Mandala Mosaic beneath the Central Cloister Island
    ctx.save();
    ctx.translate(665, 522);
    ctx.strokeStyle = 'rgba(196, 170, 110, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 52, Math.sin(a) * 52);
      ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 92);
      ctx.stroke();
    }
    ctx.restore();

    // 6. Sunken Limestone Irrigation Canal (multi-pass masonry!)
    const tracePath = () => {
      ctx.beginPath();
      ctx.moveTo(PATH_POINTS[0].x, PATH_POINTS[0].y);
      for (let i = 1; i < PATH_POINTS.length; i++) {
        ctx.lineTo(PATH_POINTS[i].x, PATH_POINTS[i].y);
      }
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer deep mossy soil shadow
    tracePath();
    ctx.strokeStyle = 'rgba(3, 9, 8, 0.72)';
    ctx.lineWidth = CANAL_WIDTH + 22;
    ctx.stroke();

    // Outer limestone coping rim
    tracePath();
    ctx.strokeStyle = '#6e6552';
    ctx.lineWidth = CANAL_WIDTH + 14;
    ctx.stroke();

    // Warm cream limestone top curb
    tracePath();
    ctx.strokeStyle = '#aba085';
    ctx.lineWidth = CANAL_WIDTH + 8;
    ctx.stroke();

    // Inner stone bevel shadow
    tracePath();
    ctx.strokeStyle = '#3a3c34';
    ctx.lineWidth = CANAL_WIDTH + 2;
    ctx.stroke();

    // Wet verdigris-slate canal bed
    tracePath();
    ctx.strokeStyle = '#203635';
    ctx.lineWidth = CANAL_WIDTH - 4;
    ctx.stroke();

    // Center subtle water reflection ribbon
    tracePath();
    ctx.strokeStyle = 'rgba(92, 168, 162, 0.14)';
    ctx.lineWidth = CANAL_WIDTH - 18;
    ctx.stroke();

    // Limestone flagstone seam ticks & inlaid brass flow chevrons along the canal!
    for (let d = 32; d < PATH_LENGTH - 36; d += 34) {
      const s = samplePath(d);
      const nx = -Math.sin(s.angle);
      const ny = Math.cos(s.angle);
      // Stone curb joints
      ctx.strokeStyle = 'rgba(26, 28, 22, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(s.x + nx * (CANAL_WIDTH * 0.5 + 1), s.y + ny * (CANAL_WIDTH * 0.5 + 1));
      ctx.lineTo(s.x + nx * (CANAL_WIDTH * 0.5 + 6), s.y + ny * (CANAL_WIDTH * 0.5 + 6));
      ctx.moveTo(s.x - nx * (CANAL_WIDTH * 0.5 + 1), s.y - ny * (CANAL_WIDTH * 0.5 + 1));
      ctx.lineTo(s.x - nx * (CANAL_WIDTH * 0.5 + 6), s.y - ny * (CANAL_WIDTH * 0.5 + 6));
      ctx.stroke();

      // Subtle inlaid brass flow chevron every 170px
      if (Math.floor(d / 34) % 5 === 2) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.strokeStyle = 'rgba(218, 185, 112, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -6);
        ctx.lineTo(4, 0);
        ctx.lineTo(-6, 6);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();

    // 7. Conservatory Overhead Wrought-Iron & Stained-Glass Sunlight Shafts (subtle atmospheric depth!)
    ctx.save();
    const beamGrad = ctx.createLinearGradient(0, 0, MAP_WIDTH, MAP_HEIGHT);
    beamGrad.addColorStop(0, 'rgba(255, 226, 150, 0.045)');
    beamGrad.addColorStop(0.5, 'rgba(130, 232, 222, 0.02)');
    beamGrad.addColorStop(1, 'rgba(255, 220, 145, 0.04)');
    ctx.fillStyle = beamGrad;
    for (let i = -1; i < 6; i++) {
      const bx = i * 260;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 115, 0);
      ctx.lineTo(bx - 165, MAP_HEIGHT);
      ctx.lineTo(bx - 280, MAP_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle Art Nouveau corner wrought-iron glasshouse framing & corner filigree arches
    ctx.strokeStyle = 'rgba(206, 174, 108, 0.30)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, MAP_WIDTH - 16, MAP_HEIGHT - 16);
    ctx.strokeStyle = 'rgba(206, 174, 108, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(14, 14, MAP_WIDTH - 28, MAP_HEIGHT - 28);
    // Decorative corner glasshouse scrolls
    const corners: [number, number, number, number][] = [
      [14, 14, 1, 1],
      [MAP_WIDTH - 14, 14, -1, 1],
      [14, MAP_HEIGHT - 14, 1, -1],
      [MAP_WIDTH - 14, MAP_HEIGHT - 14, -1, -1],
    ];
    ctx.strokeStyle = 'rgba(222, 188, 118, 0.36)';
    ctx.lineWidth = 1.6;
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * 34);
      ctx.quadraticCurveTo(cx + sx * 12, cy + sy * 12, cx + sx * 34, cy);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + sx * 14, cy + sy * 14, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 8. Soft Orchid Pavilion Floor Halo
    ctx.save();
    const og = ctx.createRadialGradient(ORCHID_POS.x, ORCHID_POS.y, 10, ORCHID_POS.x, ORCHID_POS.y, 90);
    og.addColorStop(0, 'rgba(240, 226, 178, 0.22)');
    og.addColorStop(0.6, 'rgba(116, 214, 184, 0.08)');
    og.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(ORCHID_POS.x, ORCHID_POS.y, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawFernFrond(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    len: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    const pairs = 6;
    for (let i = 1; i <= pairs; i++) {
      const t = i / (pairs + 1);
      const px = t * len;
      const leafLen = (1 - t * 0.65) * 11;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(px, side * leafLen * 0.55, leafLen * 0.65, 2.7, side * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  public render(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    ui: RenderUIState,
    dt: number
  ): void {
    this.animTime += dt;

    ctx.save();
    if (engine.screenShake > 0.1) {
      const sx = Math.sin(this.animTime * 95) * engine.screenShake;
      const sy = Math.cos(this.animTime * 112) * engine.screenShake;
      ctx.translate(sx, sy);
    }

    // 1. Pre-baked Conservatory Backdrop
    ctx.drawImage(this.backdrop, 0, 0);

    // 2. Animated Canal Water Shimmer Ripples
    this.drawCanalShimmer(ctx);

    // 3. Persistent Ground Hazards (Resin pools, Bramble/Ironwood vines, Molten glass)
    for (const h of engine.hazards) {
      if (h.kind !== 'mildew_cloud') this.drawHazard(ctx, h);
    }

    // 4. Cracked North Sluice (Entry) & Nocturne Orchid Sanctuary (Exit)
    this.drawNorthSluice(ctx, engine);
    this.drawNocturneOrchid(ctx, engine);

    // 5. Build Pedestals (and hover/synergy previews)
    this.drawPedestals(ctx, engine, ui);

    // 6. Active Kiln Hearth Aura Filaments (between Kilns and buffed towers!)
    this.drawAuraLinks(ctx, engine, ui.selectedTowerUid);

    // 7. Selected Tower Range Circle & Hover Preview Range / Synergy Links
    this.drawRangeAndSynergyOverlays(ctx, engine, ui);

    // 8. Towers (sorted gently by Y for crisp botanical depth)
    const sortedTowers = [...engine.towers].sort((a, b) => a.y - b.y);
    for (const t of sortedTowers) {
      this.drawTower(ctx, t, engine, t.uid === ui.selectedTowerUid);
    }

    // 9. Continuous Sun-Glass / Helios Beams
    for (const t of engine.towers) {
      if (t.type === 'sundew' && t.branch === 'b' && t.tier >= 2 && t.beamTargetId) {
        const target = engine.enemies.find((e) => e.uid === t.beamTargetId);
        if (target) this.drawSundewBeam(ctx, t, target);
      }
    }

    // 10. Ground Enemies -> Projectiles -> Flying Enemies (natural layering!)
    const groundEnemies: EnemyInstance[] = [];
    const flyingEnemies: EnemyInstance[] = [];
    for (const e of engine.enemies) {
      if (e.flying) flyingEnemies.push(e);
      else groundEnemies.push(e);
    }
    for (const e of groundEnemies) this.drawEnemy(ctx, e);
    for (const p of engine.projectiles) this.drawProjectile(ctx, p);
    for (const e of flyingEnemies) this.drawEnemy(ctx, e);

    // 11. Mildew Spores Clouds (over towers/enemies so jammed area is unmistakable!)
    for (const h of engine.hazards) {
      if (h.kind === 'mildew_cloud') this.drawHazard(ctx, h);
    }

    // 12. Additive Visual Effects & Floating Reaction Badges
    for (const fx of engine.effects) {
      this.drawEffect(ctx, fx);
    }

    // 12b. Drifting conservatory sunlit pollen motes (subtle atmospheric life!)
    this.drawPollenMotes(ctx);

    // 13. Subtle Film Mode Focus Ring (when ?film=1 builds/upgrades a tower!)
    if (ui.filmHighlightPos && ui.filmHighlightPos.alpha > 0.01) {
      const fp = ui.filmHighlightPos;
      ctx.save();
      ctx.strokeStyle = fp.color;
      ctx.globalAlpha = fp.alpha;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, 34 + (1 - fp.alpha) * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 14. Subtle Crimson Vignette Edge when Enemies are About to Leak!
    if (engine.dangerPulse > 0.05) {
      const pulse = (0.5 + 0.5 * Math.sin(this.animTime * 8)) * engine.dangerPulse * 0.28;
      ctx.save();
      const vg = ctx.createRadialGradient(
        ORCHID_POS.x,
        ORCHID_POS.y,
        40,
        ORCHID_POS.x,
        ORCHID_POS.y,
        280
      );
      vg.addColorStop(0, `rgba(255, 84, 96, ${pulse})`);
      vg.addColorStop(1, 'rgba(255, 84, 96, 0)');
      ctx.fillStyle = vg;
      ctx.fillRect(ORCHID_POS.x - 280, ORCHID_POS.y - 280, 560, 560);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawCanalShimmer(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(138, 224, 214, 0.22)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const offset = (this.animTime * 36) % 140;
    for (let d = offset; d < PATH_LENGTH - 24; d += 140) {
      const s0 = samplePath(d);
      const s1 = samplePath(Math.min(PATH_LENGTH, d + 22));
      ctx.beginPath();
      ctx.moveTo(s0.x, s0.y);
      ctx.lineTo(s1.x, s1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawNorthSluice(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    ctx.save();
    ctx.translate(SLUICE_POS.x, SLUICE_POS.y);

    // Subtle blight mist pulsing when wave is active
    const mistAlpha = engine.waveActive ? 0.34 + 0.14 * Math.sin(this.animTime * 4) : 0.16;
    const mg = ctx.createRadialGradient(8, 0, 4, 18, 0, 56);
    mg.addColorStop(0, `rgba(176, 108, 232, ${mistAlpha})`);
    mg.addColorStop(1, 'rgba(176, 108, 232, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(14, 0, 56, 0, Math.PI * 2);
    ctx.fill();

    // Ornate wrought-iron sluice arch
    ctx.fillStyle = '#3d372e';
    ctx.strokeStyle = '#c8a55c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-24, -34, 28, 68, 5);
    ctx.fill();
    ctx.stroke();

    // Iron bars
    ctx.strokeStyle = '#73654e';
    ctx.lineWidth = 2;
    for (let y = -22; y <= 22; y += 11) {
      ctx.beginPath();
      ctx.moveTo(-18, y);
      ctx.lineTo(0, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawNocturneOrchid(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const { x, y } = ORCHID_POS;
    const lifeRatio = Math.max(0, engine.lives / engine.maxLives);
    const breathe = 1 + Math.sin(this.animTime * 2.4) * 0.04;

    ctx.save();
    ctx.translate(x, y);

    // Danger warning ripple if enemies are nearing the Orchid!
    if (engine.dangerPulse > 0.05) {
      const r = 46 + ((this.animTime * 45) % 40);
      ctx.strokeStyle = `rgba(255, 96, 108, ${(1 - (r - 46) / 40) * 0.75 * engine.dangerPulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ornate glass pavilion plinth
    ctx.fillStyle = '#1d332f';
    ctx.strokeStyle = '#d9b96c';
    ctx.lineWidth = 2.5;
    this.drawOctagon(ctx, 0, 0, 46);
    ctx.fill();
    ctx.stroke();

    // Inner luminous pool
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 40);
    glow.addColorStop(0, `rgba(255, 244, 198, ${0.42 * lifeRatio + 0.12})`);
    glow.addColorStop(0.65, `rgba(116, 232, 206, ${0.24 * lifeRatio + 0.05})`);
    glow.addColorStop(1, 'rgba(16, 36, 32, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fill();

    // Nocturne Orchid Petals — count reflects remaining lives!
    const outerPetals = Math.max(2, Math.ceil(lifeRatio * 8));
    ctx.scale(breathe, breathe);
    for (let i = 0; i < outerPetals; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2 + Math.sin(this.animTime * 0.7) * 0.05;
      ctx.save();
      ctx.rotate(a);
      const pg = ctx.createLinearGradient(0, 0, 32, 0);
      pg.addColorStop(0, '#fff7dc');
      pg.addColorStop(0.65, '#d6f5e3');
      pg.addColorStop(1, '#79d9c0');
      ctx.fillStyle = pg;
      ctx.strokeStyle = 'rgba(255, 240, 196, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.quadraticCurveTo(18, -11, 31, 0);
      ctx.quadraticCurveTo(18, 11, 4, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Golden Orchid Heart Core
    ctx.fillStyle = lifeRatio > 0.3 ? '#ffe082' : '#ff7b82';
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9e6';
    ctx.beginPath();
    ctx.arc(-2, -2, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Compact petal life counter beneath pavilion (crisp vector dot + text, no flaky emoji!)
    ctx.save();
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8, 18, 16, 0.85)';
    ctx.beginPath();
    ctx.roundRect(x - 36, y + 48, 72, 20, 6);
    ctx.fill();
    ctx.strokeStyle = engine.lives <= 5 ? 'rgba(255, 118, 128, 0.7)' : 'rgba(218, 185, 112, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = engine.lives <= 5 ? '#ff7c86' : '#f7e6b7';
    ctx.fillText(`${engine.lives} / ${engine.maxLives}`, x, y + 62);
    ctx.restore();
  }

  private drawPollenMotes(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const m of this.motes) {
      const mx = ((m.x + this.animTime * m.speedX) % MAP_WIDTH + MAP_WIDTH) % MAP_WIDTH;
      const my = ((m.y + this.animTime * m.speedY) % MAP_HEIGHT + MAP_HEIGHT) % MAP_HEIGHT;
      const a = 0.14 + 0.14 * Math.sin(this.animTime * 2.2 + m.phase);
      ctx.fillStyle = `rgba(255, 232, 162, ${a})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPedestals(ctx: CanvasRenderingContext2D, engine: GameEngine, ui: RenderUIState): void {
    for (const s of BUILD_SPOTS) {
      const occupied = engine.getTowerAtSpot(s.id);
      const isHover = ui.hoveredSpotId === s.id;
      const canBuildHere = !occupied && ui.buildTool !== null;
      const canAfford = ui.buildTool ? engine.dew >= TOWER_MAP[ui.buildTool].cost : true;

      ctx.save();
      ctx.translate(s.x, s.y);

      // Soft drop shadow
      ctx.fillStyle = 'rgba(2, 8, 7, 0.55)';
      this.drawOctagon(ctx, 2, 4, PEDESTAL_RADIUS + (s.elevated ? 4 : 1));
      ctx.fill();

      if (s.elevated) {
        // Elevated Sun-Plinth (+15% Range!) — stepped golden limestone base
        ctx.fillStyle = '#474334';
        ctx.strokeStyle = '#e8c468';
        ctx.lineWidth = 2;
        this.drawOctagon(ctx, 0, 0, PEDESTAL_RADIUS + 4);
        ctx.fill();
        ctx.stroke();

        // Sunburst ring inlay
        ctx.strokeStyle = 'rgba(245, 208, 108, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, PEDESTAL_RADIUS - 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Main octagonal brass-rimmed pedestal
      ctx.fillStyle = occupied ? '#1c2e2b' : isHover ? '#24453d' : '#162926';
      ctx.strokeStyle = isHover
        ? canBuildHere && !canAfford
          ? '#ff6b6b'
          : '#f4d47c'
        : s.elevated
        ? '#e5be60'
        : canBuildHere
        ? 'rgba(130, 212, 184, 0.65)'
        : 'rgba(130, 165, 146, 0.42)';
      ctx.lineWidth = isHover ? 2.5 : 1.6;
      this.drawOctagon(ctx, 0, 0, PEDESTAL_RADIUS);
      ctx.fill();
      ctx.stroke();

      // Empty pedestal emblem (crisp custom vector Sunburst +15% on Sun-Plinths!)
      if (!occupied) {
        if (s.elevated) {
          ctx.save();
          ctx.strokeStyle = 'rgba(248, 212, 112, 0.78)';
          ctx.fillStyle = 'rgba(248, 212, 112, 0.85)';
          ctx.lineWidth = 1.2;
          // Mini vector sun rays above +15%
          for (let r = 0; r < 8; r++) {
            const a = (r / 8) * Math.PI * 2 + this.animTime * 0.4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 4.5, -5 + Math.sin(a) * 4.5);
            ctx.lineTo(Math.cos(a) * 7.2, -5 + Math.sin(a) * 7.2);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, -5, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '800 9.5px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('+15%', 0, 8.5);
          ctx.restore();
        } else {
          ctx.strokeStyle = canBuildHere ? 'rgba(156, 232, 206, 0.5)' : 'rgba(140, 172, 156, 0.25)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.lineTo(6, 0);
          ctx.moveTo(0, -6);
          ctx.lineTo(0, 6);
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  private drawAuraLinks(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    selectedUid: number | null
  ): void {
    ctx.save();
    for (const t of engine.towers) {
      if (t.buffSources.length === 0) continue;
      for (const srcUid of t.buffSources) {
        const kiln = engine.getTowerByUid(srcUid);
        if (!kiln) continue;
        const highlighted = selectedUid === kiln.uid || selectedUid === t.uid;
        ctx.strokeStyle = highlighted ? 'rgba(255, 212, 118, 0.65)' : 'rgba(242, 168, 72, 0.22)';
        ctx.lineWidth = highlighted ? 2.2 : 1.2;
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = -this.animTime * 22;
        ctx.beginPath();
        ctx.moveTo(kiln.x, kiln.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawRangeAndSynergyOverlays(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    ui: RenderUIState
  ): void {
    // 1. Selected tower range & upgrade preview range
    if (ui.selectedTowerUid !== null) {
      const sel = engine.getTowerByUid(ui.selectedTowerUid);
      if (sel) {
        const stats = getTowerStats(sel);
        const def = TOWER_MAP[sel.type];
        ctx.save();
        ctx.fillStyle = 'rgba(130, 224, 204, 0.06)';
        ctx.strokeStyle = def.accent;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(sel.x, sel.y, stats.range, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Kiln aura circle
        if (sel.type === 'kiln' && stats.auraRadius > 0) {
          ctx.strokeStyle = '#ffcf6e';
          ctx.setLineDash([7, 5]);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(sel.x, sel.y, stats.auraRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Hovered upgrade range preview
        if (ui.previewUpgradeRange && ui.previewUpgradeRange > stats.range + 2) {
          ctx.strokeStyle = '#ffe599';
          ctx.globalAlpha = 0.72;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(sel.x, sel.y, ui.previewUpgradeRange, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }
    }

    // 2. Placement ghost & Live Synergy Preview Links!
    if (ui.buildTool && ui.hoveredSpotId !== null) {
      const spot = BUILD_SPOTS.find((s) => s.id === ui.hoveredSpotId);
      if (spot && !engine.getTowerAtSpot(spot.id)) {
        const def = TOWER_MAP[ui.buildTool];
        const canAfford = engine.dew >= def.cost;
        const previewRange = def.base.range * (spot.elevated ? ELEVATED_RANGE_MULT : 1);

        ctx.save();
        ctx.fillStyle = canAfford ? 'rgba(124, 232, 206, 0.09)' : 'rgba(255, 92, 92, 0.09)';
        ctx.strokeStyle = canAfford ? def.accent : '#ff6b6b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(spot.x, spot.y, previewRange, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Kiln aura preview
        if (ui.buildTool === 'kiln' && def.base.auraRadius) {
          ctx.strokeStyle = '#ffcf6e';
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, def.base.auraRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Live Synergy Preview Tethers to nearby existing towers!
        for (const other of engine.towers) {
          const d = Math.hypot(other.x - spot.x, other.y - spot.y);
          const syn = this.getPreviewSynergy(ui.buildTool, other, d);
          if (!syn) continue;
          ctx.strokeStyle = syn.color;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 4]);
          ctx.lineDashOffset = -this.animTime * 28;
          ctx.beginPath();
          ctx.moveTo(spot.x, spot.y);
          ctx.lineTo(other.x, other.y);
          ctx.stroke();
          ctx.setLineDash([]);

          const mx = (spot.x + other.x) * 0.5;
          const my = (spot.y + other.y) * 0.5 - 6;
          ctx.font = '700 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(8, 18, 16, 0.85)';
          const tw = ctx.measureText(syn.label).width + 10;
          ctx.fillRect(mx - tw / 2, my - 9, tw, 15);
          ctx.fillStyle = syn.color;
          ctx.fillText(syn.label, mx, my + 2);
        }

        // Translucent ghost tower silhouette
        ctx.globalAlpha = canAfford ? 0.65 : 0.35;
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.arc(spot.x, spot.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private getPreviewSynergy(
    placing: TowerId,
    other: TowerInstance,
    dist: number
  ): { label: string; color: string } | null {
    if (placing === 'kiln' && other.type !== 'kiln' && dist <= 155) {
      return { label: '✦ Hearth +16% Rate', color: '#ffcf6e' };
    }
    if (other.type === 'kiln' && placing !== 'kiln') {
      const auraR = getTowerStats(other).auraRadius;
      if (dist <= auraR) return { label: '✦ Warmed by Kiln', color: '#ffcf6e' };
    }
    if (dist <= 260) {
      if ((placing === 'voltaic' && other.type === 'mist') || (placing === 'mist' && other.type === 'voltaic')) {
        return { label: '⚡ Galvanic Surge', color: '#7ef4ff' };
      }
      if ((placing === 'kiln' && other.type === 'sundew') || (placing === 'sundew' && other.type === 'kiln')) {
        return { label: '🔥 Amber Ignite', color: '#ffaa44' };
      }
      if (
        ((placing === 'needle' || placing === 'bramble') && other.type === 'mist' && other.branch === 'a') ||
        (placing === 'mist' && (other.type === 'needle' || other.type === 'bramble'))
      ) {
        return { label: '❄ Shatter Combo', color: '#b8faff' };
      }
      if (
        (placing === 'bramble' && (other.type === 'sundew' || other.type === 'voltaic')) ||
        (other.type === 'bramble' && (placing === 'sundew' || placing === 'voltaic'))
      ) {
        return { label: '⚔ Armor Shred', color: '#c7e88b' };
      }
    }
    return null;
  }

  // ==================== BESPOKE TOWER RENDERING ====================

  private drawTower(
    ctx: CanvasRenderingContext2D,
    t: TowerInstance,
    engine: GameEngine,
    selected: boolean
  ): void {
    const def = TOWER_MAP[t.type];
    ctx.save();
    ctx.translate(t.x, t.y);

    // Selection ring
    if (selected) {
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, PEDESTAL_RADIUS + 5 + Math.sin(this.animTime * 6) * 1.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Hearth warm aura halo under buffed towers
    if (t.buffSources.length > 0) {
      const hg = ctx.createRadialGradient(0, 0, 6, 0, 0, 26);
      hg.addColorStop(0, 'rgba(255, 196, 86, 0.35)');
      hg.addColorStop(1, 'rgba(255, 196, 86, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tower body shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(2, 6, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Draw bespoke tower silhouette by type + branch + tier (rich scale!)
    ctx.save();
    ctx.scale(1.12, 1.12);
    switch (t.type) {
      case 'sundew':
        this.drawSundewTower(ctx, t);
        break;
      case 'mist':
        this.drawMistTower(ctx, t);
        break;
      case 'bramble':
        this.drawBrambleTower(ctx, t);
        break;
      case 'voltaic':
        this.drawVoltaicTower(ctx, t);
        break;
      case 'needle':
        this.drawNeedleTower(ctx, t);
        break;
      case 'kiln':
        this.drawKilnTower(ctx, t);
        break;
    }
    // Muzzle / pulse flash
    if (t.fireFlash > 0.1) {
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(0, 0, 1, 0, 0, 18);
      fg.addColorStop(0, def.accent);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = t.fireFlash * 0.48;
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Mildew Jam overlay
    if (t.jamTimer > 0) {
      ctx.fillStyle = 'rgba(216, 78, 172, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.fillStyle = '#ffc2e8';
      ctx.textAlign = 'center';
      ctx.fillText('JAM', 0, -23);
    }

    // Tier Diamonds (bottom edge of pedestal)
    const pipY = PEDESTAL_RADIUS - 3;
    for (let i = 0; i < t.tier; i++) {
      const px = (i - (t.tier - 1) / 2) * 9;
      ctx.fillStyle = t.tier === 3 ? '#ffe07d' : def.accent;
      ctx.strokeStyle = '#12201d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, pipY - 3.5);
      ctx.lineTo(px + 3.5, pipY);
      ctx.lineTo(px, pipY + 3.5);
      ctx.lineTo(px - 3.5, pipY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Affordable Upgrade Indicator Chevron (top-right of pedestal)
    const nextUps = getNextUpgrades(t);
    if (nextUps.length > 0 && nextUps.some((u) => engine.dew >= u.cost)) {
      const bob = Math.sin(this.animTime * 5 + t.uid) * 2;
      ctx.fillStyle = '#ffe07d';
      ctx.strokeStyle = '#14221e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(18, -22 + bob);
      ctx.lineTo(24, -14 + bob);
      ctx.lineTo(12, -14 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawSundewTower(ctx: CanvasRenderingContext2D, t: TowerInstance): void {
    const pulse = 1 + Math.sin(this.animTime * 4 + t.uid) * 0.05;
    // Jade calyx leaves
    ctx.fillStyle = '#2d6e4e';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(11, 0, 8, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.rotate(t.angle);
    const kick = -t.recoil * 4;

    if (t.branch === 'b' && t.tier >= 2) {
      // Sun-Glass Focus / Helios Beam — pivoting brass magnifying dish!
      ctx.fillStyle = '#b8893c';
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Magnifying glass lens forward
      ctx.fillStyle = t.tier === 3 ? 'rgba(255, 232, 130, 0.85)' : 'rgba(255, 198, 102, 0.72)';
      ctx.strokeStyle = '#f2c26b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(13, 0, 5.5, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (t.branch === 'a' && t.tier >= 2) {
      // Pitch Lobber / Amber Mire — bulbous bubbling brass-resin cauldron
      ctx.fillStyle = '#73421d';
      ctx.strokeStyle = '#e8b35a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(kick, 0, t.tier === 3 ? 14.5 : 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f5a623';
      ctx.beginPath();
      ctx.arc(kick + 2, 0, (t.tier === 3 ? 9 : 7) * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff0a8';
      ctx.beginPath();
      ctx.arc(kick + 4, -2, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Base Sundew Pitcher
      ctx.fillStyle = '#b85328';
      ctx.strokeStyle = '#f4c26b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(kick + 3, 0, 13 * pulse, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Amber sap mouth
      ctx.fillStyle = '#ffcf6e';
      ctx.beginPath();
      ctx.arc(kick + 12, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawMistTower(ctx: CanvasRenderingContext2D, t: TowerInstance): void {
    const isFrost = t.branch === 'a' && t.tier >= 2;
    const isLure = t.branch === 'b' && t.tier >= 2;

    // Brass base ring
    ctx.fillStyle = '#254a4a';
    ctx.strokeStyle = isFrost ? '#b8faff' : isLure ? '#f4cf72' : '#7adbd6';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating dual perfume nozzles
    ctx.save();
    ctx.rotate(t.angle + this.animTime * 0.9);
    ctx.strokeStyle = '#d9b56c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    if (t.tier === 3) {
      ctx.moveTo(0, -16);
      ctx.lineTo(0, 16);
    }
    ctx.stroke();

    // Glass atomizer core bulb
    const grad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 10);
    if (isFrost) {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, '#8ceeff');
      grad.addColorStop(1, '#26789c');
    } else if (isLure) {
      grad.addColorStop(0, '#fff7cc');
      grad.addColorStop(0.55, '#f2b84b');
      grad.addColorStop(1, '#8c4b27');
    } else {
      grad.addColorStop(0, '#dcffff');
      grad.addColorStop(0.55, '#42c4c4');
      grad.addColorStop(1, '#195c63');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, t.tier === 3 ? 10 : 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawBrambleTower(ctx: CanvasRenderingContext2D, t: TowerInstance): void {
    const isRoots = t.branch === 'a' && t.tier >= 2;
    const isCluster = t.branch === 'b' && t.tier >= 2;

    // Wrought-iron thorny cradle
    ctx.fillStyle = '#334029';
    ctx.strokeStyle = '#9ec472';
    ctx.lineWidth = 1.8;
    this.drawOctagon(ctx, 0, 0, 15);
    ctx.fill();
    ctx.stroke();

    ctx.rotate(t.angle);
    const kick = -t.recoil * 5;

    if (isCluster) {
      // Briar Cluster / Canopy Barrage — thorny rose multi-pod launcher
      const petals = t.tier === 3 ? 6 : 4;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2;
        ctx.fillStyle = '#7fc253';
        ctx.strokeStyle = '#e0f7a8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(kick + Math.cos(a) * 8, Math.sin(a) * 8, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#d9f29b';
      ctx.beginPath();
      ctx.arc(kick, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Mortar tube + pulsing thorny pod
      ctx.fillStyle = isRoots ? '#4d3a27' : '#4a5244';
      ctx.strokeStyle = isRoots ? '#d4b26a' : '#a8c28c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(kick - 8, -9, 22, 18, 5);
      ctx.fill();
      ctx.stroke();

      // Spiked seed-pod inside muzzle
      ctx.fillStyle = t.tier === 3 ? '#d6a449' : '#85c45a';
      ctx.beginPath();
      ctx.arc(kick + 8, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawVoltaicTower(ctx: CanvasRenderingContext2D, t: TowerInstance): void {
    const isSpire = t.branch === 'a' && t.tier >= 2;
    const isCap = t.branch === 'b' && t.tier >= 2;

    // Copper base coil
    ctx.fillStyle = '#2d3f4a';
    ctx.strokeStyle = '#d99e52';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isCap) {
      // Arc Capacitor / Fulminator — glowing Leyden jar scaling with charge!
      const glowR = 7 + t.charge * 6;
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, glowR + 6);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, `rgba(116, 240, 255, ${0.45 + t.charge * 0.5})`);
      g.addColorStop(1, 'rgba(62, 198, 240, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, glowR + 6, 0, Math.PI * 2);
      ctx.fill();

      // Heavy twin brass electrodes
      ctx.rotate(t.angle);
      ctx.fillStyle = '#d9a44a';
      ctx.fillRect(4, -8, 12, 3.5);
      ctx.fillRect(4, 4.5, 12, 3.5);
      ctx.fillStyle = '#d6fcff';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Belljar Tesla Spiral / Resonance Spire
      const rings = t.tier === 3 ? 3 : isSpire ? 2 : 1;
      ctx.strokeStyle = '#7ef4ff';
      ctx.lineWidth = 1.6;
      for (let r = 0; r < rings; r++) {
        ctx.beginPath();
        ctx.arc(0, 0, 6 + r * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Center finial + ambient micro-spark
      ctx.fillStyle = '#e8ffff';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();

      const sparkA = this.animTime * 8 + t.uid * 2;
      ctx.strokeStyle = 'rgba(170, 250, 255, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(sparkA) * 5, Math.sin(sparkA) * 5);
      ctx.lineTo(Math.cos(sparkA + 0.5) * 13, Math.sin(sparkA + 0.5) * 13);
      ctx.stroke();
    }
  }

  private drawNeedleTower(ctx: CanvasRenderingContext2D, t: TowerInstance): void {
    const isSyringe = t.branch === 'a' && t.tier >= 2;
    const isPrism = t.branch === 'b' && t.tier >= 2;

    // Astrolabe brass gimbal base
    ctx.strokeStyle = '#d4af63';
    ctx.fillStyle = '#2b2430';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.rotate(t.angle);
    const kick = -t.recoil * 6;

    // Subtle ruby/emerald/prism sightline
    ctx.strokeStyle = isSyringe
      ? 'rgba(114, 240, 168, 0.22)'
      : isPrism
      ? 'rgba(255, 162, 232, 0.25)'
      : 'rgba(255, 110, 145, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(54, 0);
    ctx.stroke();

    // Pneumatic quartz rail barrel
    ctx.fillStyle = '#d9b56c';
    ctx.fillRect(kick - 8, -3.5, 28, 7);
    ctx.fillStyle = isSyringe ? '#72f0a8' : isPrism ? '#ffa6eb' : '#ff6b8b';
    ctx.fillRect(kick - 4, -1.6, 26, 3.2);

    if (isPrism) {
      // Crystal prism triangle on carriage
      ctx.fillStyle = '#ffd1f5';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(kick + 12, 0);
      ctx.lineTo(kick + 2, -8);
      ctx.lineTo(kick + 2, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isSyringe) {
      // Emerald venom ampoule vials
      ctx.fillStyle = '#4be88d';
      ctx.beginPath();
      ctx.ellipse(kick + 1, -6.5, 5, 2.8, 0, 0, Math.PI * 2);
      ctx.ellipse(kick + 1, 6.5, 5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawKilnTower(ctx: CanvasRenderingContext2D, t: TowerInstance): void {
    const isHearth = t.branch === 'a' && t.tier >= 2;
    const isFlare = t.branch === 'b' && t.tier >= 2;
    const flicker = 0.88 + 0.12 * Math.sin(this.animTime * 11 + t.uid);

    // Warm outer ember glow
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, t.tier === 3 ? 28 : 22);
    g.addColorStop(0, `rgba(255, 210, 110, ${0.55 * flicker})`);
    g.addColorStop(1, 'rgba(242, 120, 35, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, t.tier === 3 ? 28 : 22, 0, Math.PI * 2);
    ctx.fill();

    // Ornate octagonal brass lantern frame
    ctx.fillStyle = '#472817';
    ctx.strokeStyle = '#f2c166';
    ctx.lineWidth = 2;
    this.drawOctagon(ctx, 0, 0, t.tier === 3 ? 16 : 14);
    ctx.fill();
    ctx.stroke();

    // Inner stained-glass solar core
    ctx.fillStyle = isFlare ? '#fff0a8' : '#ff9f38';
    ctx.beginPath();
    ctx.arc(0, 0, (isHearth ? 9.5 : 8) * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2 * flicker, 0, Math.PI * 2);
    ctx.fill();

    if (isFlare) {
      // Rotating brass heliostat mirror
      ctx.rotate(t.angle);
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 16, -0.75, 0.75);
      ctx.stroke();
    } else {
      // Brass heat-vanes
      ctx.rotate(this.animTime * (isHearth ? 1.1 : 0.5));
      ctx.strokeStyle = '#f2c166';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
        ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
        ctx.stroke();
      }
    }
  }

  private drawSundewBeam(ctx: CanvasRenderingContext2D, t: TowerInstance, target: EnemyInstance): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const w = (t.tier === 3 ? 4.5 : 3.2) + t.beamRamp * 4.5;
    ctx.strokeStyle = t.tier === 3 ? 'rgba(255, 162, 54, 0.55)' : 'rgba(255, 198, 86, 0.48)';
    ctx.lineWidth = w + 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(t.x + Math.cos(t.angle) * 14, t.y + Math.sin(t.angle) * 14);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();

    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = Math.max(1.8, w * 0.45);
    ctx.beginPath();
    ctx.moveTo(t.x + Math.cos(t.angle) * 14, t.y + Math.sin(t.angle) * 14);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.restore();
  }

  // ==================== ENEMY RENDERING ====================

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyInstance): void {
    const def = ENEMY_MAP[e.type];
    const nearLeak = e.dist / PATH_LENGTH > 0.78;

    ctx.save();
    ctx.translate(e.x, e.y);

    // About-to-leak warning pulse ring!
    if (nearLeak) {
      const p = 0.5 + 0.5 * Math.sin(this.animTime * 12);
      ctx.strokeStyle = `rgba(255, 90, 98, ${0.45 + p * 0.45})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 7 + p * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Burrowed Mole-Grub: animated subterranean dirt ripples!
    if (e.burrowed) {
      ctx.fillStyle = 'rgba(130, 96, 62, 0.75)';
      ctx.strokeStyle = '#e0be94';
      ctx.lineWidth = 1.5;
      for (let k = -1; k <= 1; k++) {
        const rx = Math.cos(e.angle) * k * 7;
        const ry = Math.sin(e.angle) * k * 7;
        ctx.beginPath();
        ctx.arc(rx, ry, 6 + Math.sin(this.animTime * 14 + k) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Cloaked Veil-Moth translucency
    if (e.cloaked) {
      ctx.globalAlpha = 0.34;
    }

    // Ground shadow (offset further down for airborne flyers!)
    const flyLift = e.flying ? -7 + Math.sin(e.wobblePhase) * 2.5 : 0;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(2, e.flying ? 11 : 4, e.radius * 0.9, e.radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, flyLift);
    ctx.rotate(e.angle);

    // Draw bespoke articulated insect silhouette
    const bodyCol = e.hitFlash > 0.25 ? '#ffffff' : def.primaryColor;
    const accCol = def.accentColor;

    if (e.type === 'goliath') {
      // Colossal Gilded Goliath Stag Boss!
      // Sweeping twin stag mandibles
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(14, -10);
      ctx.quadraticCurveTo(32, -16, 36, -4);
      ctx.moveTo(14, 10);
      ctx.quadraticCurveTo(32, 16, 36, 4);
      ctx.stroke();
      // Heavy segmented gilded carapace
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = '#2e210e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 24, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Emerald glowing dorsal crest
      ctx.fillStyle = accCol;
      ctx.beginPath();
      ctx.ellipse(-6, 0, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff0b3';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
    } else if (e.type === 'scarab') {
      // Burnished metallic armored dome beetle
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Plate seam
      ctx.strokeStyle = '#3b2b18';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(12, 0);
      ctx.moveTo(4, -10);
      ctx.lineTo(4, 10);
      ctx.stroke();
    } else if (e.type === 'wasp') {
      // Sleek striped flying wasp + rapid translucent wings
      const wingFlap = Math.sin(e.wobblePhase * 2.2) * 0.45;
      ctx.fillStyle = 'rgba(235, 250, 255, 0.65)';
      ctx.save();
      ctx.rotate(-0.5 + wingFlap);
      ctx.beginPath();
      ctx.ellipse(-2, -10, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.rotate(0.5 - wingFlap);
      ctx.beginPath();
      ctx.ellipse(-2, 10, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accCol;
      ctx.fillRect(-5, -4.5, 3, 9);
      ctx.fillRect(1, -4.5, 3, 9);
    } else if (e.type === 'moth') {
      // Spectral lunar moth with crescent wings
      const flap = 0.72 + Math.sin(e.wobblePhase) * 0.25;
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(-3, -10 * flap, 10, 6.5 * flap, -0.35, 0, Math.PI * 2);
      ctx.ellipse(-3, 10 * flap, 10, 6.5 * flap, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff5ff';
      ctx.beginPath();
      ctx.ellipse(2, 0, 8, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'cicada') {
      // Crystalline teal cicada
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-4, -10);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-4, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.type === 'mender') {
      // Bioluminescent magenta fungal healer
      const p = 1 + Math.sin(this.animTime * 6 + e.uid) * 0.1;
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 12 * p, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Healing cross emblem
      ctx.strokeStyle = '#fff0f8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(5, 0);
      ctx.moveTo(0, -5);
      ctx.lineTo(0, 5);
      ctx.stroke();
    } else if (e.type === 'matriarch') {
      // Bloated brood queen with glowing egg sacs
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 18, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f2b8ff';
      for (const [ex, ey] of [
        [-8, -5],
        [-8, 5],
        [-1, 0],
      ]) {
        ctx.beginPath();
        ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.type === 'grub') {
      // Segmented mole-grub
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 1.6;
      for (let s = -1; s <= 1; s++) {
        ctx.beginPath();
        ctx.arc(s * 6, Math.sin(e.wobblePhase + s) * 1.6, 7.5 - Math.abs(s) * 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // Aphid Mite / Broodling
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, e.radius, e.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Status ambient under-glow on afflicted enemies (instant combo readability!)
    if (e.resinStacks > 0 || e.mistTimer > 0 || e.scorchTimer > 0) {
      ctx.save();
      ctx.translate(0, flyLift);
      if (e.mistTimer > 0) {
        ctx.strokeStyle = 'rgba(104, 240, 248, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (e.resinStacks > 0) {
        ctx.fillStyle = `rgba(245, 168, 42, ${0.18 + e.resinStacks * 0.09})`;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (e.scorchTimer > 0) {
        ctx.strokeStyle = 'rgba(255, 132, 46, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Prism Shield hexagonal barrier overlay!
    if (e.shield > 0) {
      ctx.save();
      ctx.translate(0, flyLift);
      ctx.strokeStyle = '#82f7ff';
      ctx.fillStyle = 'rgba(92, 232, 240, 0.16)';
      ctx.lineWidth = 2;
      this.drawHexagon(ctx, 0, 0, e.radius + 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Crystallized Frost Shell overlay!
    if (e.crystalTimer > 0) {
      ctx.save();
      ctx.translate(0, flyLift);
      ctx.fillStyle = 'rgba(186, 248, 255, 0.42)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -(e.radius + 5));
      ctx.lineTo(e.radius + 4, 0);
      ctx.lineTo(0, e.radius + 5);
      ctx.lineTo(-(e.radius + 4), 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.globalAlpha = 1;

    // Health & Shield Bars (always visible on Bosses, Shielded, or Damaged bugs)
    const showBar = e.boss || e.hp < e.maxHp || e.shield > 0;
    if (showBar) {
      const bw = e.boss ? 56 : Math.max(22, e.radius * 1.8);
      const bh = e.boss ? 6 : 4;
      const by = flyLift - e.radius - 11;
      ctx.fillStyle = 'rgba(8, 14, 13, 0.85)';
      ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);
      const hpRatio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = e.boss ? '#ffd166' : hpRatio > 0.5 ? '#7ae582' : hpRatio > 0.25 ? '#f4b942' : '#ff6b6b';
      ctx.fillRect(-bw / 2, by, bw * hpRatio, bh);

      if (e.maxShield > 0 && e.shield > 0) {
        const shRatio = Math.max(0, e.shield / e.maxShield);
        ctx.fillStyle = '#6cf2ff';
        ctx.fillRect(-bw / 2, by - 4, bw * shRatio, 3);
      }

      if (e.boss) {
        ctx.font = '800 9.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(8, 16, 14, 0.85)';
        ctx.fillText('GILDED GOLIATH', 1, by - 8);
        ctx.fillStyle = '#ffe28a';
        ctx.fillText('GILDED GOLIATH', 0, by - 9);
      }
    }

    // Compact Color-Coded Status Pips (Resin, Mist, Shred, Venom, Scorch)
    const pips: string[] = [];
    if (e.resinStacks > 0) pips.push('#ffbe4f');
    if (e.mistTimer > 0) pips.push('#5ce1e6');
    if (e.shredTimer > 0) pips.push('#ff6b6b');
    if (e.venomTimer > 0) pips.push('#72f0a8');
    if (e.scorchTimer > 0) pips.push('#ff7b29');
    if (pips.length > 0) {
      const py = flyLift - e.radius - (showBar ? 19 : 11);
      for (let i = 0; i < pips.length; i++) {
        const px = (i - (pips.length - 1) / 2) * 7;
        ctx.fillStyle = pips[i];
        ctx.beginPath();
        ctx.arc(px, py, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawHazard(ctx: CanvasRenderingContext2D, h: GroundHazard): void {
    const fade = Math.min(1, h.timer / 0.8);
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.globalAlpha = fade;

    if (h.kind === 'resin_pool') {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, h.radius);
      g.addColorStop(0, 'rgba(242, 162, 42, 0.55)');
      g.addColorStop(0.75, 'rgba(210, 122, 24, 0.35)');
      g.addColorStop(1, 'rgba(210, 122, 24, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'bramble_vines' || h.kind === 'ironwood_vines') {
      const isIron = h.kind === 'ironwood_vines';
      ctx.strokeStyle = isIron ? '#c7b878' : '#7ac454';
      ctx.lineWidth = isIron ? 2.4 : 1.8;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + h.uid;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(
          Math.cos(a + 0.5) * h.radius * 0.5,
          Math.sin(a + 0.5) * h.radius * 0.5,
          Math.cos(a) * h.radius * 0.85,
          Math.sin(a) * h.radius * 0.85
        );
        ctx.stroke();
      }
    } else if (h.kind === 'molten_glass') {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, h.radius);
      g.addColorStop(0, 'rgba(255, 224, 126, 0.65)');
      g.addColorStop(0.6, 'rgba(255, 112, 34, 0.35)');
      g.addColorStop(1, 'rgba(255, 80, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'mildew_cloud') {
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, h.radius);
      g.addColorStop(0, 'rgba(214, 72, 168, 0.28)');
      g.addColorStop(0.7, 'rgba(148, 44, 132, 0.14)');
      g.addColorStop(1, 'rgba(148, 44, 132, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 148, 214, 0.28)';
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile): void {
    ctx.save();
    if (p.kind === 'mortar' || p.kind === 'pitch') {
      const arc = Math.sin(Math.min(1, p.progress) * Math.PI) * p.arcHeight;
      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Airborne pod
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y - arc, p.kind === 'mortar' ? 6.5 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'needle' || p.kind === 'prism_shard') {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.kind === 'needle' ? 3 : 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(6, 0);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.stroke();
    } else {
      // Sap / Thorn Burr
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.kind === 'burr' ? 4.2 : 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath();
      ctx.arc(p.x - 1, p.y - 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawEffect(ctx: CanvasRenderingContext2D, fx: VisualEffect): void {
    const t = 1 - Math.max(0, fx.timer / fx.maxTimer); // 0 -> 1
    const alpha = Math.max(0, 1 - t);

    ctx.save();
    if (fx.kind === 'lightning' && fx.points && fx.points.length >= 2) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = (fx.width ?? 2.8) + 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      this.strokeJaggedPath(ctx, fx.points);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.2, (fx.width ?? 2.8) * 0.5);
      this.strokeJaggedPath(ctx, fx.points);
    } else if (fx.kind === 'beam' && fx.x2 !== undefined && fx.y2 !== undefined) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = fx.accent ?? fx.color;
      ctx.globalAlpha = alpha * 0.65;
      ctx.lineWidth = (fx.width ?? 10) * (1 + t * 0.4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx.x, fx.y);
      ctx.lineTo(fx.x2, fx.y2);
      ctx.stroke();
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = (fx.width ?? 10) * 0.4;
      ctx.beginPath();
      ctx.moveTo(fx.x, fx.y);
      ctx.lineTo(fx.x2, fx.y2);
      ctx.stroke();
    } else if (fx.kind === 'ring' || fx.kind === 'heal_ring') {
      const r = (fx.radius ?? 50) * (0.25 + t * 0.8);
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = alpha * 0.72;
      ctx.lineWidth = fx.width ?? 2.5;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === 'explosion' || fx.kind === 'spore_burst') {
      ctx.globalCompositeOperation = 'lighter';
      const r = (fx.radius ?? 45) * (0.3 + t * 0.8);
      const g = ctx.createRadialGradient(fx.x, fx.y, 1, fx.x, fx.y, r);
      g.addColorStop(0, fx.accent ?? '#ffffff');
      g.addColorStop(0.55, fx.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha * 0.8;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (fx.kind === 'shatter') {
      const r = (fx.radius ?? 40) * (0.2 + t * 0.9);
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(fx.x + Math.cos(a) * r * 0.4, fx.y + Math.sin(a) * r * 0.4);
        ctx.lineTo(fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r);
        ctx.stroke();
      }
    } else if (fx.kind === 'needle_trail' && fx.x2 !== undefined && fx.y2 !== undefined) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = fx.width ?? 2;
      ctx.beginPath();
      ctx.moveTo(fx.x, fx.y);
      ctx.lineTo(fx.x2, fx.y2);
      ctx.stroke();
    } else if (fx.kind === 'spark') {
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.4;
        ctx.beginPath();
        ctx.moveTo(fx.x, fx.y);
        ctx.lineTo(fx.x + Math.cos(a) * (6 + t * 10), fx.y + Math.sin(a) * (6 + t * 10));
        ctx.stroke();
      }
    } else if (fx.kind === 'petal_drop') {
      ctx.fillStyle = fx.color;
      ctx.globalAlpha = alpha;
      ctx.translate(fx.x + Math.sin(t * 7) * 14, fx.y + t * 44);
      ctx.rotate(t * 3.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (fx.kind === 'floating_text' && fx.text) {
      ctx.globalAlpha = Math.min(1, alpha * 1.4);
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(8, 16, 14, 0.85)';
      ctx.fillText(fx.text, fx.x + 1, fx.y - t * 24 + 1);
      ctx.fillStyle = fx.color;
      ctx.fillText(fx.text, fx.x, fx.y - t * 24);
    }
    ctx.restore();
  }

  private strokeJaggedPath(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]): void {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const j = Math.sin(this.animTime * 60 + i * 7.3) * Math.min(11, len * 0.14);
      ctx.lineTo(mx - (dy / len) * j, my + (dx / len) * j);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }

  private drawOctagon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  private drawHexagon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + this.animTime * 0.6;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}
