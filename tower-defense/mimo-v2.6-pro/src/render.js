// TRENCH renderer — deep-sea bioluminescent canvas.
import {
  WORLD, PATH, FLIGHT_PATH, PATH_META, FLIGHT_META, SPOTS, TOWER_TYPES, ENEMY_TYPES,
  pointAt, tangentAt,
} from './sim.js';

const W = WORLD.w, H = WORLD.h;

function hex(c, a = 1) {
  if (c.startsWith('rgb')) return c;
  const n = parseInt(c.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}

function lerp(a, b, t) { return a + (b - a) * t; }

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.t = 0;
    this.camX = 0;
    this.camY = 0;
    this.camScale = 1;
    this.motes = [];
    for (let i = 0; i < 90; i++) {
      this.motes.push({
        x: Math.random() * W, y: Math.random() * H,
        r: 1 + Math.random() * 2.4,
        s: 0.15 + Math.random() * 0.5,
        p: Math.random() * Math.PI * 2,
        a: 0.15 + Math.random() * 0.35,
      });
    }
    this.stars = [];
    for (let i = 0; i < 60; i++) {
      this.stars.push({ x: Math.random() * W, y: Math.random() * H * 0.6, r: Math.random() * 1.6, tw: Math.random() * 6 });
    }
  }

  resize(cssW, cssH) {
    // keep internal 1920x1080; CSS scales
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
  }

  draw(sim, ui = {}) {
    const ctx = this.ctx;
    this.t += 1 / 60;
    const shake = sim.shake > 0 ? sim.shake * 10 : 0;
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;

    // --- background ---
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#03101c');
    g.addColorStop(0.45, '#04182b');
    g.addColorStop(1, '#020a14');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // faint bioluminescent fog
    const fog = ctx.createRadialGradient(W * 0.35, H * 0.35, 40, W * 0.35, H * 0.35, 900);
    fog.addColorStop(0, 'rgba(30,90,120,0.12)');
    fog.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, W, H);

    // stars / surface glimmers
    ctx.save();
    for (const s of this.stars) {
      const a = 0.15 + 0.15 * Math.sin(this.t * 1.3 + s.tw);
      ctx.fillStyle = `rgba(120,200,230,${a})`;
      ctx.beginPath();
      ctx.arc(s.x + sx * 0.2, s.y + sy * 0.2, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(sx, sy);

    this.drawPath(ctx);
    this.drawSpots(ctx, ui);

    // entities
    for (const e of sim.enemies) {
      if (e.dead || e.leaked) continue;
      this.drawEnemy(ctx, e, sim);
    }
    for (const t of sim.towers) {
      this.drawTower(ctx, t, sim, ui);
    }
    this.drawEffects(ctx, sim);
    this.drawFloaters(ctx, sim);

    // targeting lines (when inspecting a tower)
    if (ui.hoverTower) {
      const t = ui.hoverTower;
      const def = TOWER_TYPES[t.type];
      ctx.save();
      ctx.strokeStyle = hex(def.color, 0.35);
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(t.x, t.y, def.range * (1 + (t.state.rangeBoost || 0)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    this.drawLeakWarning(ctx, sim);
    this.drawVignette(ctx);
  }

  drawPath(ctx) {
    // trench floor
    const pts = PATH;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // deep shadow
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 92;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();

    // sand
    const sand = ctx.createLinearGradient(0, 0, W, H);
    sand.addColorStop(0, '#1a3348');
    sand.addColorStop(0.5, '#24405a');
    sand.addColorStop(1, '#16283c');
    ctx.strokeStyle = sand;
    ctx.lineWidth = 72;
    ctx.stroke();

    // inner glow line
    ctx.strokeStyle = 'rgba(90,180,220,0.16)';
    ctx.lineWidth = 58;
    ctx.stroke();

    // animated current shimmer
    const phase = (this.t * 40) % 80;
    ctx.setLineDash([18, 62]);
    ctx.lineDashOffset = -phase;
    ctx.strokeStyle = 'rgba(120,220,255,0.13)';
    ctx.lineWidth = 50;
    ctx.stroke();
    ctx.setLineDash([]);

    // edge bioluminescence
    ctx.strokeStyle = 'rgba(80,220,255,0.22)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const x = pts[i][0], y = pts[i][1];
      if (i === 0) ctx.moveTo(x, y - 36);
      else {
        const p = pts[i - 1];
        const mx = (p[0] + x) / 2, my = (p[1] + y) / 2;
        const ang = Math.atan2(y - p[1], x - p[0]);
        ctx.lineTo(mx - Math.sin(ang) * 36, my + Math.cos(ang) * 36);
        ctx.lineTo(x - Math.sin(ang) * 36, y + Math.cos(ang) * 36);
      }
    }
    ctx.stroke();

    // flight lane (dotted, faint)
    ctx.setLineDash([4, 14]);
    ctx.strokeStyle = 'rgba(120,200,255,0.12)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(FLIGHT_PATH[0][0], FLIGHT_PATH[0][1]);
    for (let i = 1; i < FLIGHT_PATH.length; i++) ctx.lineTo(FLIGHT_PATH[i][0], FLIGHT_PATH[i][1]);
    ctx.stroke();
    ctx.setLineDash([]);

    // entrance / exit markers
    this.drawGate(ctx, PATH[0][0] + 60, PATH[0][1], true);
    this.drawGate(ctx, PATH[PATH.length - 1][0] - 80, PATH[PATH.length - 1][1], false);
    ctx.restore();
  }

  drawGate(ctx, x, y, isStart) {
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 2.2);
    const col = isStart ? '90,200,255' : '255,80,110';
    const grd = ctx.createRadialGradient(x, y, 4, x, y, 70);
    grd.addColorStop(0, `rgba(${col},${0.35 + pulse * 0.25})`);
    grd.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(x, y, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${col},0.7)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 26 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(${col},0.85)`;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isStart ? 'IN' : 'OUT', x, y + 6);
    ctx.restore();
  }

  drawSpots(ctx, ui) {
    const hover = ui.hoverSpot;
    const placing = ui.placing;
    for (const s of SPOTS) {
      const occupied = ui.occupied && ui.occupied.has(`${s.x},${s.y}`);
      const isHover = hover && hover.x === s.x && hover.y === s.y;
      ctx.save();
      if (!occupied) {
        const canAfford = placing ? ui.canAfford : true;
        const a = isHover ? 0.55 : (placing && !canAfford ? 0.12 : 0.28);
        const col = placing ? (canAfford ? '120,255,180' : '255,120,120') : '100,190,230';
        const grd = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 34);
        grd.addColorStop(0, `rgba(${col},${a})`);
        grd.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${col},${isHover ? 0.9 : 0.45})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
          const r = 16;
          const px = s.x + Math.cos(ang) * r, py = s.y + Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      if (isHover && placing) {
        const def = TOWER_TYPES[placing];
        if (def) {
          ctx.strokeStyle = `rgba(${hexRgb(def.color)},0.35)`;
          ctx.setLineDash([8, 10]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s.x, s.y, def.range, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }
  }

  drawTower(ctx, t, sim, ui) {
    const def = TOWER_TYPES[t.type];
    const selected = ui.selected === t;
    const hover = ui.hoverTower === t;
    const flash = t.flash > 0 ? t.flash : 0;

    ctx.save();
    // pad
    const pad = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, 36);
    pad.addColorStop(0, hex(def.color, 0.28));
    pad.addColorStop(1, hex(def.color, 0.02));
    ctx.fillStyle = pad;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 36, 0, Math.PI * 2);
    ctx.fill();

    // range ring when selected
    if (selected || hover) {
      const range = def.range * (1 + (t.state.rangeBoost || 0));
      ctx.strokeStyle = hex(def.color, selected ? 0.55 : 0.28);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.x, t.y, range, 0, Math.PI * 2);
      ctx.stroke();
    }

    // body by type
    ctx.translate(t.x, t.y);
    const glow = 0.55 + flash * 1.4;
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 14 + flash * 18;

    if (t.type === 'vent') this.shapeVent(ctx, t, glow);
    else if (t.type === 'anemone') this.shapeAnemone(ctx, t, glow);
    else if (t.type === 'sonar') this.shapeSonar(ctx, t, glow);
    else if (t.type === 'jelly') this.shapeJelly(ctx, t, glow);
    else if (t.type === 'harpoon') this.shapeHarpoon(ctx, t, glow);
    else if (t.type === 'lure') this.shapeLure(ctx, t, glow);
    else if (t.type === 'kelp') this.shapeKelp(ctx, t, glow);

    ctx.shadowBlur = 0;

    // level pips
    for (let i = 0; i < t.level; i++) {
      ctx.fillStyle = hex(def.color, 0.9);
      ctx.beginPath();
      ctx.arc(-10 + i * 10, 26, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // status ring for upgrade
    if (t.upgrade) {
      ctx.strokeStyle = hex(def.color, 0.5);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  shapeVent(ctx, t, glow) {
    const c = TOWER_TYPES.vent.color;
    ctx.fillStyle = hex(c, 0.9);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(12, 12);
    ctx.lineTo(0, 6);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.fill();
    // flame tip
    const flick = Math.sin(this.t * 9 + t.id) * 3;
    ctx.fillStyle = hex('#ffd27a', glow);
    ctx.beginPath();
    ctx.ellipse(0, -16 + flick, 5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    if (t.state.splash) {
      ctx.strokeStyle = hex(c, 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (t.state.eruption) {
      ctx.fillStyle = hex('#ffb066', 0.35);
      ctx.beginPath();
      ctx.arc(0, 0, 16 + Math.sin(this.t * 3) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  shapeAnemone(ctx, t, glow) {
    const c = TOWER_TYPES.anemone.color;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + this.t * 0.4;
      const len = 16 + Math.sin(this.t * 3 + i) * 3;
      ctx.strokeStyle = hex(c, 0.75 * glow);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
      ctx.quadraticCurveTo(Math.cos(a) * len * 0.7, Math.sin(a) * len * 0.7, Math.cos(a + 0.3) * len, Math.sin(a + 0.3) * len);
      ctx.stroke();
    }
    ctx.fillStyle = hex(c, 0.85);
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    if (t.state.chill) {
      ctx.fillStyle = hex('#b8f0ff', 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  shapeSonar(ctx, t, glow) {
    const c = TOWER_TYPES.sonar.color;
    ctx.strokeStyle = hex(c, 0.9 * glow);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(0, -10);
    ctx.stroke();
    // dish
    ctx.save();
    ctx.rotate(Math.sin(this.t * 1.2) * 0.4 + t.aim * 0.15);
    ctx.fillStyle = hex(c, 0.85);
    ctx.beginPath();
    ctx.ellipse(0, -12, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // ping rings
    const p = (this.t * 0.8) % 1;
    ctx.strokeStyle = hex(c, 0.45 * (1 - p) * glow);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -8, 10 + p * 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  shapeJelly(ctx, t, glow) {
    const c = TOWER_TYPES.jelly.color;
    const bob = Math.sin(this.t * 2.5 + t.id) * 3;
    ctx.fillStyle = hex(c, 0.75 * glow);
    ctx.beginPath();
    ctx.arc(0, -6 + bob, 15, Math.PI, 0);
    ctx.quadraticCurveTo(15, 6 + bob, 8, 12 + bob);
    ctx.quadraticCurveTo(2, 6 + bob, 0, 14 + bob);
    ctx.quadraticCurveTo(-2, 6 + bob, -8, 12 + bob);
    ctx.quadraticCurveTo(-15, 6 + bob, -15, -6 + bob);
    ctx.fill();
    ctx.fillStyle = hex('#e8fffb', 0.5);
    ctx.beginPath();
    ctx.arc(-4, -10 + bob, 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (t.state.freezeChance > 0) {
      ctx.strokeStyle = hex('#9be7ff', 0.55);
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + this.t;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
        ctx.stroke();
      }
    }
  }

  shapeHarpoon(ctx, t, glow) {
    const c = TOWER_TYPES.harpoon.color;
    ctx.save();
    ctx.rotate(t.aim || -Math.PI / 2);
    ctx.fillStyle = hex(c, 0.9);
    ctx.fillRect(-6, -22, 12, 30);
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(7, -18);
    ctx.lineTo(-7, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hex('#fff2c8', glow * 0.8);
    ctx.fillRect(-3, -26, 6, 10);
    ctx.restore();
    ctx.fillStyle = hex(c, 0.8);
    ctx.beginPath();
    ctx.arc(0, 6, 11, 0, Math.PI * 2);
    ctx.fill();
    if (t.state.pierce) {
      ctx.strokeStyle = hex(c, 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, 0); ctx.lineTo(16, 0);
      ctx.stroke();
    }
  }

  shapeLure(ctx, t, glow) {
    const c = TOWER_TYPES.lure.color;
    const spin = this.t * 1.6;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i / 3) * Math.PI * 2;
      ctx.fillStyle = hex(c, 0.55 * glow);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 12, Math.sin(a) * 8, 8, 5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = hex(c, 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    if (t.state.pullAura) {
      const p = (this.t * 0.5) % 1;
      ctx.strokeStyle = hex(c, 0.35 * (1 - p));
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + p * 30, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  shapeKelp(ctx, t, glow) {
    const c = TOWER_TYPES.kelp.color;
    for (let i = 0; i < 5; i++) {
      const x = -14 + i * 7;
      const sway = Math.sin(this.t * 1.5 + i * 0.8) * 4;
      ctx.strokeStyle = hex(c, 0.7 * glow);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.quadraticCurveTo(x + sway, 0, x + sway * 1.5, -18);
      ctx.stroke();
      // leaves
      ctx.fillStyle = hex(c, 0.5 * glow);
      ctx.beginPath();
      ctx.ellipse(x + sway * 0.6, -6, 5, 3, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t.state.dmgBoost > 0) {
      ctx.fillStyle = hex('#cfff9e', 0.18);
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t.state.dmgAura > 0) {
      const p = (this.t * 0.4) % 1;
      ctx.fillStyle = hex('#7dff8a', 0.12 * (1 - p));
      ctx.beginPath();
      ctx.arc(0, 0, 14 + p * 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawEnemy(ctx, e, sim) {
    const d = ENEMY_TYPES[e.type];
    const revealed = sim.isRevealed(e);
    const r = d.radius * (0.6 + 0.4 * Math.min(1, e.spawnScale));
    const bob = Math.sin(e.bob) * 2;

    ctx.save();
    if (!revealed) ctx.globalAlpha = 0.18;

    // trail glow
    const grd = ctx.createRadialGradient(e.x, e.y + bob, 1, e.x, e.y + bob, r * 2.2);
    grd.addColorStop(0, hex(d.color, 0.35));
    grd.addColorStop(1, hex(d.color, 0));
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(e.x, e.y + bob, r * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // body
    const flash = e.hitFlash > 0 ? 0.65 : 0;
    ctx.fillStyle = flash ? '#ffffff' : hex(d.color, 0.92);
    ctx.shadowColor = d.color;
    ctx.shadowBlur = 12;

    if (e.type === 'manta') {
      const ang = Math.atan2(Math.sin(e.bob * 0.4), 1) * 0.15;
      ctx.save();
      ctx.translate(e.x, e.y + bob);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(22, -16, 28, 0);
      ctx.quadraticCurveTo(22, 16, 0, 8);
      ctx.quadraticCurveTo(-18, 2, -26, 0);
      ctx.quadraticCurveTo(-18, -2, 0, -8);
      ctx.fill();
      ctx.restore();
    } else if (e.type === 'leviathan') {
      // boss: coiling body
      ctx.save();
      ctx.translate(e.x, e.y + bob);
      for (let i = 0; i < 6; i++) {
        const a = e.bob * 0.5 + i * 0.7;
        ctx.fillStyle = hex(d.color, 0.55 + i * 0.07);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (10 + i * 3), Math.sin(a * 0.8) * (8 + i * 2), r * (0.9 - i * 0.1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-10, -6, 5, 0, Math.PI * 2);
      ctx.arc(10, -6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#200';
      ctx.beginPath();
      ctx.arc(-10, -6, 2, 0, Math.PI * 2);
      ctx.arc(10, -6, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (e.type === 'angler') {
      ctx.save();
      ctx.translate(e.x, e.y + bob);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.1, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      // lure
      const lx = Math.sin(e.bob * 1.2) * 6;
      ctx.strokeStyle = hex(d.color, 0.8);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r * 0.3, -r * 0.7);
      ctx.quadraticCurveTo(r * 0.7 + lx, -r * 1.6, r * 0.2 + lx, -r * 1.8);
      ctx.stroke();
      ctx.fillStyle = '#7ef9ff';
      ctx.beginPath();
      ctx.arc(r * 0.2 + lx, -r * 1.8, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (e.type === 'medusa') {
      const pulse = 1 + Math.sin(e.bob * 1.4) * 0.08;
      ctx.beginPath();
      ctx.arc(e.x, e.y + bob, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hex(d.color, 0.55);
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const a = e.bob * 0.8 + i * 1.25;
        ctx.beginPath();
        ctx.moveTo(e.x + Math.cos(a) * r * 0.5, e.y + bob + Math.sin(a) * r * 0.5);
        ctx.quadraticCurveTo(
          e.x + Math.cos(a) * r * 1.2, e.y + bob + Math.sin(a) * r * 1.2 + 8,
          e.x + Math.cos(a + 0.4) * r * 1.4, e.y + bob + Math.sin(a) * r * 1.5 + 14
        );
        ctx.stroke();
      }
    } else if (e.type === 'swarmling') {
      const ang = e.bob * 2;
      ctx.save();
      ctx.translate(e.x, e.y + bob);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(-r * 0.6, r * 0.7);
      ctx.lineTo(-r * 0.3, 0);
      ctx.lineTo(-r * 0.6, -r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      // default critter
      ctx.beginPath();
      ctx.arc(e.x, e.y + bob, r, 0, Math.PI * 2);
      ctx.fill();
      // little fins
      ctx.fillStyle = hex(d.color, 0.5);
      ctx.beginPath();
      ctx.arc(e.x - r * 0.9, e.y + bob, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // status icons
    const icons = [];
    if (e.burnDur > 0) icons.push('#ff8a45');
    if (e.slowDur > 0 || e.freeze > 0) icons.push('#9be7ff');
    if (e.markDur > 0) icons.push('#5ce1ff');
    if (e.stun > 0) icons.push('#c58cff');
    if (e.fear > 0) icons.push('#ff5c8a');
    if (e.shield > 0) icons.push('#8affc1');
    icons.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(e.x - 12 + i * 10, e.y + bob - r - 10, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // HP bar
    const w = Math.max(22, r * 2.2);
    const hpFrac = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(e.x - w / 2, e.y + bob - r - 7, w, 5);
    ctx.fillStyle = hpFrac > 0.5 ? '#6dffb0' : hpFrac > 0.22 ? '#ffd166' : '#ff5c6e';
    ctx.fillRect(e.x - w / 2, e.y + bob - r - 7, w * hpFrac, 5);
    if (e.shield > 0) {
      const sf = Math.min(1, e.shield / Math.max(1, e.maxShield));
      ctx.fillStyle = 'rgba(120,255,200,0.8)';
      ctx.fillRect(e.x - w / 2, e.y + bob - r - 10, w * sf, 3);
    }
    ctx.restore();
  }

  drawEffects(ctx, sim) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const fx of sim.effects) {
      const k = 1 - fx.t / fx.dur;
      if (fx.kind === 'shot') {
        ctx.strokeStyle = hex(fx.color, 0.75 * k);
        ctx.lineWidth = (fx.thick || 2) * (0.6 + k);
        ctx.beginPath();
        ctx.moveTo(fx.x1, fx.y1);
        ctx.lineTo(fx.x2, fx.y2);
        ctx.stroke();
      } else if (fx.kind === 'chain') {
        // jagged
        const mx = (fx.x1 + fx.x2) / 2 + (Math.random() - 0.5) * 18;
        const my = (fx.y1 + fx.y2) / 2 + (Math.random() - 0.5) * 18;
        ctx.strokeStyle = hex(fx.color, 0.85 * k);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(fx.x1, fx.y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(fx.x2, fx.y2);
        ctx.stroke();
      } else if (fx.kind === 'pulse') {
        const r = (fx.size || 80) * (0.35 + (1 - k) * 0.9);
        ctx.strokeStyle = hex(fx.color, 0.55 * k);
        ctx.lineWidth = 3 * k + 1;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'die') {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + fx.t * 4;
          const d = (1 - k) * 46;
          ctx.fillStyle = hex(fx.color, 0.7 * k);
          ctx.beginPath();
          ctx.arc(fx.x + Math.cos(a) * d, fx.y + Math.sin(a) * d, 3 + (1 - k) * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (fx.kind === 'build' || fx.kind === 'upgrade' || fx.kind === 'sell') {
        const r = 18 + (1 - k) * 30;
        ctx.strokeStyle = hex(fx.color, 0.7 * k);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'leak') {
        ctx.fillStyle = hex(fx.color, 0.5 * k);
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, 30 + (1 - k) * 40, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'spark') {
        ctx.fillStyle = hex(fx.color, 0.9 * k);
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, 3 * k + 1, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'freeze') {
        ctx.strokeStyle = hex(fx.color, 0.8 * k);
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(fx.x, fx.y);
          ctx.lineTo(fx.x + Math.cos(a) * 16 * (1 - k), fx.y + Math.sin(a) * 16 * (1 - k));
          ctx.stroke();
        }
      } else if (fx.kind === 'pull' || fx.kind === 'fear' || fx.kind === 'stun' || fx.kind === 'mark' || fx.kind === 'drain') {
        ctx.strokeStyle = hex(fx.color, 0.8 * k);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, 10 + (1 - k) * 18, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'burstup') {
        ctx.fillStyle = hex(fx.color, 0.5 * k);
        ctx.beginPath();
        ctx.moveTo(fx.x, fx.y - 20 * (1 - k));
        ctx.lineTo(fx.x - 8, fx.y + 4);
        ctx.lineTo(fx.x + 8, fx.y + 4);
        ctx.closePath();
        ctx.fill();
      } else if (fx.kind === 'waveclear') {
        ctx.fillStyle = hex(fx.color, 0.25 * k);
        ctx.fillRect(0, 0, W, H);
      }
    }
    ctx.restore();
  }

  drawFloaters(ctx, sim) {
    ctx.save();
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of sim.floaters) {
      const k = 1 - f.t / f.dur;
      ctx.fillStyle = hex(f.color || '#fff', 0.9 * k);
      ctx.fillText(f.text, f.x, f.y - f.t * 28);
    }
    ctx.restore();
  }

  drawLeakWarning(ctx, sim) {
    // highlight enemies very close to leaking
    let warn = null;
    for (const e of sim.enemies) {
      if (e.dead || e.leaked) continue;
      const remain = e.meta.total - e.t;
      const secs = remain / Math.max(20, ENEMY_TYPES[e.type].speed);
      if (secs < 4.5) {
        if (!warn || secs < warn.secs) warn = { e, secs };
      }
    }
    if (!warn) return;
    const e = warn.e;
    const d = ENEMY_TYPES[e.type];
    const pulse = 0.45 + 0.55 * Math.abs(Math.sin(this.t * 6));
    ctx.save();
    ctx.strokeStyle = `rgba(255,70,100,${pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(e.x, e.y, d.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    // arrow toward exit
    ctx.fillStyle = `rgba(255,70,100,${pulse})`;
    ctx.beginPath();
    ctx.moveTo(e.x + 28, e.y);
    ctx.lineTo(e.x + 18, e.y - 8);
    ctx.lineTo(e.x + 18, e.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawVignette(ctx) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

function hexRgb(c) {
  if (c.startsWith('#')) {
    const n = parseInt(c.slice(1), 16);
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  }
  return '255,255,255';
}
