import type { TableConfig, InsertDef } from '../schema/tableSchema';
import type { PinballEngine } from '../engine/PinballEngine';

/**
 * Generates high-resolution illustrated 2D Canvas playfield artwork (albedo)
 * directly from any TableConfig JSON, plus a live dynamic emissive insert canvas
 * that illuminates inserts, rollovers, skill shots, and lamp chases in real time!
 */
export function createPlayfieldAlbedoCanvas(config: TableConfig): HTMLCanvasElement {
  const scale = 2; // 1120 x 2160 crisp 2x texture
  const W = config.dimensions.width;
  const H = config.dimensions.height;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  const { theme } = config;
  const centerX = config.dimensions.shooterWallX * 0.5;

  // 1. Rich multi-stop lacquered base gradient
  const bgGrad = ctx.createRadialGradient(centerX, 460, 40, centerX, 540, 700);
  bgGrad.addColorStop(0, theme.playfieldBgSecondary);
  bgGrad.addColorStop(0.65, theme.playfieldBg);
  bgGrad.addColorStop(1, '#04060d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical wood/brushed sheen grain lines
  ctx.save();
  ctx.globalAlpha = 0.04;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  for (let x = 8; x < W; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Style-specific illustrated centerpiece art
  if (theme.artStyle === 'cybergrid') {
    drawCybergridArtwork(ctx, config, centerX);
  } else if (theme.artStyle === 'artdeco') {
    drawArtDecoArtwork(ctx, config, centerX);
  } else {
    drawCosmicArtwork(ctx, config, centerX);
  }

  // 3. Shooter lane visual skill-shot calibration gauge
  drawShooterLaneArt(ctx, config);

  // 4. Diegetic feature bases (rings/slots/arrows painted beneath JSON elements)
  drawFeatureBackplates(ctx, config);

  // 5. Lower apron deck graphics & instruction cards
  drawApronGraphics(ctx, config, centerX);

  return canvas;
}

function drawCybergridArtwork(
  ctx: CanvasRenderingContext2D,
  config: TableConfig,
  cx: number,
): void {
  const { primaryGlow, secondaryGlow, tertiaryGlow } = config.theme;

  // Perspective synthwave grid radiating down from upper core
  ctx.save();
  ctx.strokeStyle = primaryGlow;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1.2;

  const vanishY = 260;
  for (let i = -9; i <= 9; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 24, vanishY);
    ctx.lineTo(cx + i * 110, 1020);
    ctx.stroke();
  }
  for (let row = 0; row < 14; row++) {
    const t = Math.pow(row / 13, 1.55);
    const y = vanishY + t * 720;
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(config.dimensions.shooterWallX - 4, y);
    ctx.stroke();
  }
  ctx.restore();

  // Glowing geometric sun / neon core emblem in center playfield
  ctx.save();
  const coreY = 560;
  const sunGrad = ctx.createRadialGradient(cx, coreY, 10, cx, coreY, 145);
  sunGrad.addColorStop(0, `${secondaryGlow}55`);
  sunGrad.addColorStop(0.5, `${primaryGlow}22`);
  sunGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(cx, coreY, 145, 0, Math.PI * 2);
  ctx.fill();

  // Concentric technical rings & cyber chevrons
  ctx.strokeStyle = primaryGlow;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, coreY, 106, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = secondaryGlow;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.arc(cx, coreY, 122, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Sweeping energy circuit traces linking center to ramps & bumpers
  ctx.strokeStyle = primaryGlow;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 3;
  const traces: Array<Array<[number, number]>> = [
    [[cx - 86, coreY - 60], [116, 465], [105, 360]],
    [[cx + 86, coreY - 60], [398, 465], [408, 360]],
    [[cx, coreY - 106], [cx, 375]],
    [[cx - 72, coreY + 75], [148, 745]],
    [[cx + 72, coreY + 75], [366, 745]],
  ];
  for (const pts of traces) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }

  // Center playfield banner emblem (cleanly sized to sit between both slingshots with zero overlap!)
  ctx.globalAlpha = 0.92;
  ctx.font = '900 19px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#060a18';
  ctx.strokeText(config.theme.artworkTitle, cx, 796);
  const txtGrad = ctx.createLinearGradient(cx - 95, 785, cx + 95, 808);
  txtGrad.addColorStop(0, primaryGlow);
  txtGrad.addColorStop(0.5, '#ffffff');
  txtGrad.addColorStop(1, secondaryGlow);
  ctx.fillStyle = txtGrad;
  ctx.fillText(config.theme.artworkTitle, cx, 796);

  // Subtle subtitle stamp
  ctx.font = '700 9px "Chakra Petch", sans-serif';
  ctx.fillStyle = tertiaryGlow;
  ctx.globalAlpha = 0.8;
  ctx.fillText('HYPER-VELOCITY PINBALL', cx, 814);
  ctx.restore();
}

function drawArtDecoArtwork(
  ctx: CanvasRenderingContext2D,
  config: TableConfig,
  cx: number,
): void {
  const { primaryGlow, secondaryGlow, tertiaryGlow } = config.theme;

  // Radial gilded Art-Deco sunburst from central Vault
  ctx.save();
  const sunY = 472;
  ctx.translate(cx, sunY);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 380, Math.sin(a) * 380);
    ctx.lineTo(Math.cos(a + 0.065) * 380, Math.sin(a + 0.065) * 380);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? `${primaryGlow}14` : `${secondaryGlow}0c`;
    ctx.fill();
  }

  // Ornate concentric clockwork gear rings
  for (const r of [68, 112, 152]) {
    ctx.strokeStyle = primaryGlow;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = r === 112 ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Gear teeth around r = 112
  ctx.strokeStyle = primaryGlow;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 4;
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 112, Math.sin(a) * 112);
    ctx.lineTo(Math.cos(a) * 124, Math.sin(a) * 124);
    ctx.stroke();
  }
  ctx.restore();

  // Art-Deco stepped frame borders
  ctx.save();
  ctx.strokeStyle = primaryGlow;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 232, config.dimensions.shooterWallX - 48, 650);
  ctx.strokeStyle = secondaryGlow;
  ctx.globalAlpha = 0.25;
  ctx.strokeRect(32, 240, config.dimensions.shooterWallX - 64, 634);

  // Gilded playfield title
  ctx.globalAlpha = 0.94;
  ctx.font = '900 17px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = primaryGlow;
  ctx.fillText(config.theme.artworkTitle, cx, 796);
  ctx.font = '700 9px "Chakra Petch", sans-serif';
  ctx.fillStyle = tertiaryGlow;
  ctx.fillText('CHRONOMETER EDITION', cx, 814);
  ctx.restore();
}

function drawCosmicArtwork(
  ctx: CanvasRenderingContext2D,
  config: TableConfig,
  cx: number,
): void {
  const { primaryGlow, secondaryGlow, tertiaryGlow } = config.theme;

  // Deterministic starfield (LCG)
  ctx.save();
  let s = 918273;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 240; i++) {
    const x = rand() * config.dimensions.shooterWallX;
    const y = rand() * 940;
    const r = 0.6 + rand() * 1.8;
    ctx.fillStyle = rand() > 0.7 ? secondaryGlow : '#ffffff';
    ctx.globalAlpha = 0.15 + rand() * 0.55;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Solar Eclipse corona disk in upper-mid playfield
  const ey = 540;
  const corona = ctx.createRadialGradient(cx, ey, 42, cx, ey, 175);
  corona.addColorStop(0, '#040510');
  corona.addColorStop(0.28, '#040510');
  corona.addColorStop(0.35, `${primaryGlow}aa`);
  corona.addColorStop(0.55, `${tertiaryGlow}33`);
  corona.addColorStop(0.8, `${secondaryGlow}18`);
  corona.addColorStop(1, 'transparent');
  ctx.globalAlpha = 1;
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(cx, ey, 175, 0, Math.PI * 2);
  ctx.fill();

  // Orbital trajectory ellipses
  ctx.strokeStyle = secondaryGlow;
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(cx, ey);
    ctx.rotate((i * Math.PI) / 3 + 0.3);
    ctx.beginPath();
    ctx.ellipse(0, 0, 150 + i * 24, 58 + i * 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Center banner
  ctx.globalAlpha = 0.94;
  ctx.font = '900 19px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const g = ctx.createLinearGradient(cx - 95, 785, cx + 95, 808);
  g.addColorStop(0, secondaryGlow);
  g.addColorStop(0.5, '#ffffff');
  g.addColorStop(1, primaryGlow);
  ctx.fillStyle = g;
  ctx.fillText(config.theme.artworkTitle, cx, 796);
  ctx.font = '700 9px "Chakra Petch", sans-serif';
  ctx.fillStyle = primaryGlow;
  ctx.fillText('DEEP SPACE MISSION', cx, 814);
  ctx.restore();
}

function drawShooterLaneArt(ctx: CanvasRenderingContext2D, config: TableConfig): void {
  const sx = config.dimensions.shooterWallX;
  const w = config.dimensions.width - sx;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(sx, config.plunger.laneTopY, w, config.dimensions.height - config.plunger.laneTopY);

  // Skill shot gauge stripes along shooter lane
  const cx = config.plunger.x;
  for (let i = 0; i < 12; i++) {
    const y = config.plunger.restY - 22 - i * 48;
    if (y < config.plunger.laneTopY + 30) break;
    ctx.strokeStyle = i < 4 ? config.theme.tertiaryGlow : config.theme.primaryGlow;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 12, y);
    ctx.lineTo(cx + 12, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFeatureBackplates(ctx: CanvasRenderingContext2D, config: TableConfig): void {
  ctx.save();
  // Bumper recessed rings
  for (const b of config.bumpers) {
    const grad = ctx.createRadialGradient(b.x, b.y, b.radius * 0.6, b.x, b.y, b.radius + 16);
    grad.addColorStop(0, `${b.color}44`);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Saucer recessed metal rings
  for (const sc of config.saucers) {
    ctx.fillStyle = '#030408';
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, sc.radius + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sc.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Painted dark bezel borders around all inserts
  ctx.globalAlpha = 0.9;
  for (const ins of config.inserts) {
    drawInsertShape(ctx, ins, '#0b1020', ins.color, true);
  }

  // Rollover lane painted slots
  for (const ro of config.rollovers) {
    ctx.fillStyle = '#060a14';
    ctx.strokeStyle = ro.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(ro.x - 5, ro.y - 16, 10, 32, 5);
    ctx.fill();
    ctx.stroke();
  }

  // Flipper sweep arc guides on playfield (authentic wear/graphic arcs!)
  for (const fl of config.flippers) {
    ctx.strokeStyle = fl.rubberColor ?? config.theme.primaryGlow;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 2;
    const a1 = (Math.min(fl.restAngleDeg, fl.activeAngleDeg) * Math.PI) / 180;
    const a2 = (Math.max(fl.restAngleDeg, fl.activeAngleDeg) * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(fl.x, fl.y, fl.length + 5, a1, a2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawApronGraphics(
  ctx: CanvasRenderingContext2D,
  config: TableConfig,
  cx: number,
): void {
  const H = config.dimensions.height;
  const sx = config.dimensions.shooterWallX;
  const { primaryGlow, secondaryGlow, cabinetColor } = config.theme;

  ctx.save();
  // Left & right angled apron plates
  ctx.fillStyle = cabinetColor;
  ctx.beginPath();
  ctx.moveTo(0, H - 166);
  ctx.lineTo(cx - 74, H - 62);
  ctx.lineTo(cx - 74, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(sx, H - 166);
  ctx.lineTo(cx + 74, H - 62);
  ctx.lineTo(cx + 74, H);
  ctx.lineTo(sx, H);
  ctx.closePath();
  ctx.fill();

  // Glowing neon trim lines along apron edges
  ctx.strokeStyle = primaryGlow;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(10, H - 166);
  ctx.lineTo(cx - 74, H - 62);
  ctx.stroke();

  ctx.strokeStyle = secondaryGlow;
  ctx.beginPath();
  ctx.moveTo(sx - 2, H - 166);
  ctx.lineTo(cx + 74, H - 62);
  ctx.stroke();

  // Mini classic instruction card on left apron
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.strokeStyle = `${primaryGlow}88`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(18, H - 102, 116, 82, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 9px "Chakra Petch", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CONTROLS', 26, H - 86);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 8px "JetBrains Mono", monospace';
  ctx.fillText('A / D / SHIFT : FLIP', 26, H - 70);
  ctx.fillText('SPACE / DOWN  : LAUNCH', 26, H - 56);
  ctx.fillText('W / Z / X     : NUDGE', 26, H - 42);
  ctx.fillText('E             : STUDIO', 26, H - 28);

  // Right apron rules summary card
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.strokeStyle = `${secondaryGlow}88`;
  ctx.beginPath();
  ctx.roundRect(sx - 134, H - 102, 116, 82, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 9px "Chakra Petch", sans-serif';
  ctx.fillText('RULES', sx - 126, H - 86);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 8px "JetBrains Mono", monospace';
  ctx.fillText('LOCK 2 -> MULTIBALL', sx - 126, H - 70);
  ctx.fillText('RAMPS  -> JACKPOTS', sx - 126, H - 56);
  ctx.fillText('TOP ABC-> MULTIPLIER', sx - 126, H - 42);
  ctx.fillText('BANKS  -> 2X FRENZY', sx - 126, H - 28);

  ctx.restore();
}

function drawInsertShape(
  ctx: CanvasRenderingContext2D,
  ins: InsertDef,
  fillStyle: string,
  strokeStyle: string,
  drawLabel: boolean,
): void {
  ctx.save();
  ctx.translate(ins.x, ins.y);
  ctx.rotate((ins.angleDeg * Math.PI) / 180);

  const s = ins.size;
  ctx.beginPath();
  if (ins.shape === 'circle') {
    ctx.arc(0, 0, s, 0, Math.PI * 2);
  } else if (ins.shape === 'diamond') {
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.82, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.82, 0);
    ctx.closePath();
  } else if (ins.shape === 'arrow') {
    ctx.moveTo(s * 1.15, 0);
    ctx.lineTo(-s * 0.75, -s * 0.72);
    ctx.lineTo(-s * 0.4, 0);
    ctx.lineTo(-s * 0.75, s * 0.72);
    ctx.closePath();
  } else if (ins.shape === 'pill') {
    ctx.roundRect(-s * 1.7, -s * 0.56, s * 3.4, s * 1.12, s * 0.56);
  } else if (ins.shape === 'star') {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s : s * 0.48;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  }

  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = strokeStyle;
  ctx.stroke();

  if (drawLabel && ins.label) {
    ctx.rotate(-(ins.angleDeg * Math.PI) / 180);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.max(8, Math.min(11, s * 0.48))}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ins.label, 0, 0.5);
  }

  ctx.restore();
}

/**
 * Live dynamic emissive lightmap updated every frame from PinballEngine state!
 * Feeds directly into Three.js emissiveMap -> UnrealBloomPass for authentic glowing inserts.
 */
export function updatePlayfieldEmissiveCanvas(
  ctx: CanvasRenderingContext2D,
  engine: PinballEngine,
  timeSec: number,
): void {
  const { width: W, height: H } = engine.config.dimensions;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  if (engine.tilted) return; // Classic tilt blackout!

  const pulseFast = 0.5 + 0.5 * Math.sin(timeSec * 14);
  const pulseMed = 0.5 + 0.5 * Math.sin(timeSec * 6.5);
  const multiballStrobe = engine.multiballActive || engine.lightShowMode === 'jackpot';

  // 1. Dynamic playfield inserts
  for (let idx = 0; idx < engine.config.inserts.length; idx++) {
    const ins = engine.config.inserts[idx];
    let intensity = 0.08; // faint warm unlit ambient glass

    switch (ins.bind) {
      case 'ballSave':
        if (engine.ballSaveTimer > 0) {
          intensity = engine.ballSaveTimer < 3 ? (pulseFast > 0.45 ? 1.0 : 0.12) : 0.65 + 0.35 * pulseMed;
        }
        break;
      case 'lock1':
        if (engine.lockCount >= 1) intensity = 1.0;
        else if (engine.lockLit && !engine.multiballActive) intensity = 0.35 + 0.65 * pulseMed;
        break;
      case 'lock2':
        if (engine.lockCount >= 2 || engine.multiballActive) intensity = 1.0;
        else if (engine.lockCount >= 1) intensity = 0.35 + 0.65 * pulseFast;
        break;
      case 'lock3':
        if (engine.lockCount >= 3 || engine.multiballActive) intensity = 1.0;
        break;
      case 'multiball':
        intensity = engine.multiballActive ? 0.55 + 0.45 * pulseFast : 0.18 + 0.14 * pulseMed;
        break;
      case 'jackpot':
        if (engine.multiballActive) {
          intensity = 0.5 + 0.5 * Math.sin(timeSec * 16 + idx * 1.4);
        } else {
          intensity = 0.32 + 0.28 * Math.sin(timeSec * 4.5 + idx);
        }
        break;
      case 'frenzy':
        intensity = engine.frenzyTimer > 0 ? 0.65 + 0.35 * pulseFast : 0.1;
        break;
      case 'mult2x':
        intensity = engine.multiplier >= 2 ? 0.95 : 0.08;
        break;
      case 'mult3x':
        intensity = engine.multiplier >= 3 ? 0.95 : 0.08;
        break;
      case 'mult4x':
        intensity = engine.multiplier >= 4 ? 0.95 : 0.08;
        break;
      case 'mult6x':
        intensity = engine.multiplier >= 6 ? 0.95 : 0.08;
        break;
      case 'mult8x':
        intensity = engine.multiplier >= 8 ? 0.95 : 0.08;
        break;
      case 'combo':
        intensity = engine.comboTimer > 0 ? 0.6 + 0.4 * pulseFast : 0.22 + 0.16 * pulseMed;
        break;
      case 'kickback':
        intensity = engine.kickbackLit ? 0.72 + 0.28 * pulseMed : 0.06;
        break;
      default:
        intensity = 0.22 + 0.15 * Math.sin(timeSec * 3 + idx);
    }

    if (multiballStrobe) {
      const wave = 0.5 + 0.5 * Math.sin(timeSec * 12 - ins.y * 0.015);
      intensity = Math.max(intensity, wave * 0.85);
    }

    if (intensity > 0.07) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, intensity);
      drawInsertShape(ctx, ins, ins.color, '#ffffff', true);
      ctx.restore();
    }
  }

  // 2. Rollover lane under-lights + Skill Shot beacon!
  for (const ro of engine.rollovers.values()) {
    const isSkill = engine.skillShotTimer > 0 && engine.skillShotRolloverId === ro.def.id;
    let alpha = ro.lit ? 0.95 : 0.18;
    if (isSkill) alpha = 0.3 + 0.7 * pulseFast;
    if (ro.flash > 0) alpha = Math.min(1, alpha + ro.flash);

    ctx.save();
    ctx.globalAlpha = alpha;
    const grad = ctx.createRadialGradient(ro.def.x, ro.def.y, 2, ro.def.x, ro.def.y, ro.def.radius * 1.9);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, ro.def.color);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ro.def.x, ro.def.y, ro.def.radius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    if (ro.def.label) {
      ctx.fillStyle = '#060812';
      ctx.font = '900 11px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ro.def.label, ro.def.x, ro.def.y + 1);
    }
    ctx.restore();
  }

  // 3. Pop bumper under-playfield glow bursts
  for (const b of engine.bumpers.values()) {
    const glow = 0.28 + b.flash * 0.72;
    ctx.save();
    ctx.globalAlpha = glow;
    const g = ctx.createRadialGradient(b.def.x, b.def.y, b.def.radius * 0.7, b.def.x, b.def.y, b.def.radius * 2.1);
    g.addColorStop(0, b.flash > 0.3 ? '#ffffff' : b.def.color);
    g.addColorStop(0.55, b.def.color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.def.x, b.def.y, b.def.radius * 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Saucer pulsing halo
  for (const sc of engine.saucers.values()) {
    const active = sc.ballId !== null || engine.lockLit;
    const glow = active ? 0.55 + 0.45 * pulseFast : 0.25;
    ctx.save();
    ctx.globalAlpha = Math.min(1, glow + sc.flash * 0.5);
    const g = ctx.createRadialGradient(sc.def.x, sc.def.y, sc.def.radius * 0.4, sc.def.x, sc.def.y, sc.def.radius * 2.2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, sc.def.color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sc.def.x, sc.def.y, sc.def.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Generates an illuminated 2D Canvas backglass artwork for the 3D backbox!
 */
export function createBackglassCanvas(config: TableConfig): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const { primaryGlow, secondaryGlow, tertiaryGlow, playfieldBg } = config.theme;

  const grad = ctx.createLinearGradient(0, 0, 1024, 512);
  grad.addColorStop(0, playfieldBg);
  grad.addColorStop(0.5, '#131838');
  grad.addColorStop(1, playfieldBg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Diagonal radiant light beams
  ctx.save();
  ctx.translate(512, 320);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 650, Math.sin(a) * 650);
    ctx.lineTo(Math.cos(a + 0.1) * 650, Math.sin(a + 0.1) * 650);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? `${primaryGlow}22` : `${secondaryGlow}18`;
    ctx.fill();
  }
  ctx.restore();

  // Glowing frame border
  ctx.strokeStyle = primaryGlow;
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, 988, 476);
  ctx.strokeStyle = secondaryGlow;
  ctx.lineWidth = 3;
  ctx.strokeRect(30, 30, 964, 452);

  // Giant marquee title
  ctx.save();
  ctx.font = '900 78px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = primaryGlow;
  ctx.shadowBlur = 28;
  const titleGrad = ctx.createLinearGradient(160, 120, 864, 240);
  titleGrad.addColorStop(0, primaryGlow);
  titleGrad.addColorStop(0.5, '#ffffff');
  titleGrad.addColorStop(1, secondaryGlow);
  ctx.fillStyle = titleGrad;
  ctx.fillText(config.name, 512, 185);

  ctx.shadowBlur = 12;
  ctx.shadowColor = tertiaryGlow;
  ctx.font = '700 24px "Chakra Petch", sans-serif';
  ctx.fillStyle = tertiaryGlow;
  ctx.fillText(config.subtitle || 'HYPERBALL PINBALL', 512, 260);
  ctx.restore();

  return canvas;
}
