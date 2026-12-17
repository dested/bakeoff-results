// Canvas renderer for HADAL BREACH. Everything is drawn procedurally.
import { GRID, CELL, PATH, TOWERS, ENEMIES, TUNING, gx, gy } from './data.js';

const W = GRID.w * CELL, H = GRID.h * CELL;

let cv = null, ctx = null;
let motes = [];
let decor = [];

export function initRender(canvas) {
  cv = canvas;
  ctx = cv.getContext('2d', { alpha: false });
  // seabed furniture: rocks, coral fans, kelp - scattered away from the trench
  decor = [];
  const occupied = (x, y) => PATH.cellSet.has(Math.floor(x / CELL) + ',' + Math.floor(y / CELL));
  for (let i = 0; i < 150; i++) {
    const x = Math.random() * W, y = Math.random() * H;
    if (occupied(x, y)) continue;
    let near = false;
    for (const c of PATH.cells) if (Math.hypot(c.sx - x, c.sy - y) < 62) { near = true; break; }
    if (near) continue;
    const kind = Math.random();
    decor.push({
      x, y, kind: kind < 0.45 ? 'rock' : kind < 0.8 ? 'coral' : 'kelp',
      s: 0.6 + Math.random() * 1.5, r: Math.random() * 6.28, h: 8 + Math.random() * 22,
      hue: Math.random(),
    });
  }
  motes = [];
  for (let i = 0; i < 130; i++) {
    motes.push({
      x: Math.random() * W, y: Math.random() * H,
      r: 0.6 + Math.random() * 1.8,
      s: 0.15 + Math.random() * 0.5,
      p: Math.random() * 6.28,
      a: 0.05 + Math.random() * 0.16,
    });
  }
}

function rgba(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------------------------------------------------------------- background
function drawBackground(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#061a26');
  g.addColorStop(0.55, '#04121b');
  g.addColorStop(1, '#020c12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // seabed silt grid
  ctx.strokeStyle = 'rgba(80, 150, 180, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= W; x += CELL) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); }
  for (let y = 0; y <= H; y += CELL) { ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); }
  ctx.stroke();

  // drifting motes
  for (const m of motes) {
    const y = (m.y - t * m.s * 10) % (H + 40);
    const yy = y < 0 ? y + H + 40 : y;
    const x = m.x + Math.sin(t * 0.5 + m.p) * 7;
    ctx.fillStyle = `rgba(150, 220, 245, ${m.a})`;
    ctx.beginPath(); ctx.arc(x, yy, m.r, 0, 6.2832); ctx.fill();
  }
}

// ----------------------------------------------------------------- decor
function drawDecor(t) {
  for (const d of decor) {
    ctx.save();
    ctx.translate(d.x, d.y);
    const s = d.s;
    if (d.kind === 'rock') {
      ctx.fillStyle = 'rgba(28, 56, 70, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-9 * s, 5 * s);
      ctx.lineTo(-5 * s, -6 * s);
      ctx.lineTo(3 * s, -8 * s);
      ctx.lineTo(9 * s, 0);
      ctx.lineTo(4 * s, 6 * s);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(80, 140, 165, 0.16)'; ctx.lineWidth = 1; ctx.stroke();
    } else if (d.kind === 'coral') {
      const hue = d.hue < 0.4 ? 'rgba(190, 110, 200, 0.35)' : d.hue < 0.75 ? 'rgba(110, 190, 210, 0.30)' : 'rgba(220, 150, 130, 0.28)';
      ctx.strokeStyle = hue; ctx.lineWidth = 1.6 * s; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i - 1) * 0.5 + Math.sin(t * 0.4 + d.r) * 0.08;
        ctx.beginPath(); ctx.moveTo(0, 4 * s);
        ctx.quadraticCurveTo(Math.cos(a) * 7 * s, -6 * s, Math.cos(a) * 11 * s, -12 * s);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(70, 150, 130, 0.30)';
      ctx.lineWidth = 2 * s; ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        const sway = Math.sin(t * 0.8 + d.r + i) * 4;
        ctx.beginPath();
        ctx.moveTo(i * 4 * s - 2 * s, 6 * s);
        ctx.quadraticCurveTo(i * 4 * s - 2 * s + sway, -d.h * 0.5, i * 4 * s - 2 * s + sway * 1.5, -d.h);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// -------------------------------------------------------------------- trench
function trenchPath() {
  ctx.beginPath();
  ctx.moveTo(PATH.pts[0].x, PATH.pts[0].y);
  for (let i = 1; i < PATH.pts.length; i++) ctx.lineTo(PATH.pts[i].x, PATH.pts[i].y);
}

function drawTrench(t) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // outer rock lip
  trenchPath();
  ctx.strokeStyle = 'rgba(34, 86, 104, 0.95)';
  ctx.lineWidth = CELL * 1.28;
  ctx.stroke();

  // trench floor
  trenchPath();
  ctx.strokeStyle = '#0a2432';
  ctx.lineWidth = CELL * 0.96;
  ctx.stroke();

  // inner sheen
  trenchPath();
  ctx.strokeStyle = 'rgba(70, 160, 190, 0.13)';
  ctx.lineWidth = CELL * 0.44;
  ctx.stroke();

  // glowing edge lines
  trenchPath();
  ctx.strokeStyle = 'rgba(90, 215, 245, 0.16)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([16, 13]);
  ctx.lineDashOffset = -t * 14;
  ctx.stroke();
  ctx.setLineDash([]);

  // faint flow lines down the middle
  ctx.strokeStyle = 'rgba(110, 205, 235, 0.09)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < PATH.cells.length; i += 2) {
    const c = PATH.cells[i];
    const w = Math.sin(t * 1.4 + i * 0.6) * 3;
    ctx.moveTo(c.sx - 5 + w, c.sy);
    ctx.lineTo(c.sx + 5 + w, c.sy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawEndpoints(t) {
  // spawn: a fissure the swarm pours out of
  const s = PATH.pts[0];
  ctx.save();
  const pulse = 0.5 + 0.5 * Math.sin(t * 2);
  const g = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 58);
  g.addColorStop(0, `rgba(255, 110, 90, ${0.30 + pulse * 0.14})`);
  g.addColorStop(1, 'rgba(255, 110, 90, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, 58, 0, 6.2832); ctx.fill();
  ctx.strokeStyle = `rgba(255, 140, 110, ${0.5 + pulse * 0.3})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(s.x, s.y, 20 + pulse * 3, 0, 6.2832); ctx.stroke();
  ctx.fillStyle = '#2a0f14';
  ctx.beginPath(); ctx.ellipse(s.x, s.y, 13, 9, 0, 0, 6.2832); ctx.fill();
  ctx.restore();

  // hatchery: the thing you are defending
  const e = PATH.pts[PATH.pts.length - 1];
  ctx.save();
  const p2 = 0.5 + 0.5 * Math.sin(t * 1.6);
  const g2 = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, 96);
  g2.addColorStop(0, `rgba(120, 255, 190, ${0.22 + p2 * 0.12})`);
  g2.addColorStop(1, 'rgba(120, 255, 190, 0)');
  ctx.fillStyle = g2;
  ctx.beginPath(); ctx.arc(e.x, e.y, 96, 0, 6.2832); ctx.fill();
  // dome
  ctx.strokeStyle = `rgba(140, 255, 200, ${0.55 + p2 * 0.25})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(e.x, e.y, 26, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(e.x, e.y, 26, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(e.x - 26, e.y); ctx.lineTo(e.x + 26, e.y); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = t * 0.6 + i * 1.047;
    ctx.fillStyle = 'rgba(150, 255, 205, 0.35)';
    ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * 26, e.y + Math.sin(a) * 26, 2.4, 0, 6.2832); ctx.fill();
  }
  ctx.restore();
}

// --------------------------------------------------------------------- sites
export function drawSpots(spots, hover, buildType, t, affordable) {
  ctx.save();
  for (const s of spots) {
    const active = buildType && affordable !== false;
    const hov = hover && hover.x === s.x && hover.y === s.y;
    if (!active && !hov) continue;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + s.id);
    ctx.beginPath();
    ctx.arc(s.sx, s.sy, hov ? 13 : 10, 0, 6.2832);
    ctx.strokeStyle = hov ? 'rgba(150, 245, 255, 0.95)' : `rgba(90, 200, 235, ${0.18 + pulse * 0.14})`;
    ctx.lineWidth = hov ? 2.2 : 1.2;
    ctx.stroke();
    if (hov) {
      ctx.fillStyle = 'rgba(120, 230, 255, 0.16)';
      ctx.fill();
    }
  }
  ctx.restore();
}

// -------------------------------------------------------------------- towers
function towerBase(t, col) {
  ctx.save();
  ctx.translate(t.sx, t.sy);
  ctx.fillStyle = 'rgba(3, 14, 20, 0.75)';
  ctx.beginPath(); ctx.ellipse(0, 11, 15, 7, 0, 0, 6.2832); ctx.fill();
  ctx.strokeStyle = rgba(col, 0.45);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function pips(x, y, lvl, col) {
  for (let i = 0; i <= lvl; i++) {
    ctx.fillStyle = rgba(col, 0.9);
    ctx.beginPath(); ctx.arc(x - 6 + i * 6, y + 13, 2.1, 0, 6.2832); ctx.fill();
  }
}

const TOWER_ART = {
  polyp(t, t2) {
    const col = TOWERS.polyp.color;
    const k = t.anim;
    ctx.save(); ctx.translate(t.sx, t.sy);
    ctx.rotate(t.angle + Math.PI / 2);
    ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.quadraticCurveTo(0, -2, 0, -7 - k * 3); ctx.stroke();
    ctx.fillStyle = rgba(col, 0.95);
    ctx.beginPath(); ctx.ellipse(0, -9 - k * 3, 8, 7, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(30, 10, 6, 0.85)';
    ctx.beginPath(); ctx.arc(0, -11 - k * 3, 3.4, 0, 6.2832); ctx.fill();
    ctx.restore();
  },
  salt(t, t2) {
    const col = TOWERS.salt.color;
    ctx.save(); ctx.translate(t.sx, t.sy);
    ctx.rotate(t2 * 0.6);
    ctx.strokeStyle = rgba(col, 0.85); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.45);
    ctx.beginPath(); ctx.arc(0, 0, 9 + Math.sin(t2 * 2) * 2, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = rgba(col, 0.95);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + t2 * 0.3;
      ctx.save(); ctx.translate(Math.cos(a) * 15, Math.sin(a) * 15); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(2.6, 2); ctx.lineTo(-2.6, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  },
  frost(t, t2) {
    const col = TOWERS.frost.color;
    ctx.save(); ctx.translate(t.sx, t.sy);
    const p = 0.5 + 0.5 * Math.sin(t2 * 2.2);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.42;
      ctx.save(); ctx.rotate(a);
      const h = 15 + (i === 2 ? 8 : 0) + p * 2;
      ctx.fillStyle = rgba(col, 0.35 + (i === 2 ? 0.35 : 0));
      ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(-4.5, -h); ctx.lineTo(0, -h - 4); ctx.lineTo(4.5, -h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  },
  vent(t, t2) {
    const col = TOWERS.vent.color;
    ctx.save(); ctx.translate(t.sx, t.sy);
    ctx.fillStyle = '#241a18';
    ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(-5, -6); ctx.lineTo(5, -6); ctx.lineTo(10, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(col, 0.8); ctx.lineWidth = 1.4; ctx.stroke();
    const heat = 0.5 + 0.5 * Math.sin(t2 * 3 + t.sx);
    const g = ctx.createRadialGradient(0, -7, 1, 0, -7, 16);
    g.addColorStop(0, rgba(col, 0.95)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -7, 16, 0, 6.2832); ctx.fill();
    ctx.fillStyle = rgba(col, 0.9 + heat * 0.1);
    ctx.beginPath(); ctx.ellipse(0, -7, 5.5, 3, 0, 0, 6.2832); ctx.fill();
    // plume
    ctx.fillStyle = rgba(col, 0.16);
    for (let i = 0; i < 3; i++) {
      const p = (t2 * 0.7 + i * 0.33) % 1;
      ctx.beginPath(); ctx.arc(Math.sin(p * 6 + i) * 4, -8 - p * 26, 3 + p * 6, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  },
  censer(t, t2) {
    const col = TOWERS.censer.color;
    ctx.save(); ctx.translate(t.sx, t.sy);
    ctx.fillStyle = '#0d2a26';
    ctx.beginPath(); ctx.ellipse(0, 12, 11, 5, 0, 0, 6.2832); ctx.fill();
    const bob = Math.sin(t2 * 1.6) * 2.5;
    ctx.translate(0, bob - 4);
    for (let i = 0; i < 2; i++) {
      ctx.strokeStyle = rgba(col, 0.55 - i * 0.2);
      ctx.lineWidth = 1.6;
      ctx.save(); ctx.rotate(t2 * (0.9 + i * 0.7) * (i ? -1 : 1));
      ctx.beginPath(); ctx.ellipse(0, 0, 15 - i * 4, 6 - i * 1.6, 0, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, rgba(col, 0.95)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.2832); ctx.fill();
    ctx.restore();
  },
  harpoon(t, t2) {
    const col = TOWERS.harpoon.color;
    ctx.save(); ctx.translate(t.sx, t.sy);
    ctx.rotate(t.angle);
    ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 12, -1.2, 1.2); ctx.stroke();
    ctx.fillStyle = rgba(col, 0.9);
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(22, -2.6); ctx.lineTo(22, 2.6); ctx.closePath(); ctx.fill();
    const rec = t.anim * 7;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(2 - rec, 0); ctx.lineTo(20 - rec, 0); ctx.stroke();
    ctx.restore();
  },
  anemone(t, t2) {
    const col = TOWERS.anemone.color;
    ctx.save(); ctx.translate(t.sx, t.sy);
    ctx.strokeStyle = rgba(col, 0.85); ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.36;
      const wig = Math.sin(t2 * 3 + i) * 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(Math.cos(a) * 8 + wig, 0, Math.cos(a) * 13, -11 + Math.abs(wig));
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(0, -9, 0.5, 0, -9, 11);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, rgba(col, 0.9)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -9, 11, 0, 6.2832); ctx.fill();
    if (t.anim > 0.2) {
      ctx.strokeStyle = 'rgba(220, 200, 255, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let x = -12;
      ctx.moveTo(x, -6);
      for (let i = 0; i < 5; i++) { x += 6; ctx.lineTo(x, -6 + (Math.random() - 0.5) * 10); }
      ctx.stroke();
    }
    ctx.restore();
  },
  pearl(t, t2) {
    const col = TOWERS.pearl.color;
    ctx.save(); ctx.translate(t.sx, t.sy);
    const open = 0.5 + 0.5 * Math.sin(t2 * 1.1);
    ctx.fillStyle = rgba(col, 0.30);
    ctx.beginPath(); ctx.ellipse(0, 4, 15, 9 + open * 4, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = rgba(col, 0.85); ctx.lineWidth = 1.6; ctx.stroke();
    const g = ctx.createRadialGradient(0, 2, 1, 0, 2, 12);
    g.addColorStop(0, '#fffdf2'); g.addColorStop(0.5, rgba(col, 0.95)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 2, 12, 0, 6.2832); ctx.fill();
    ctx.restore();
  },
};

export function drawTowers(sim, t) {
  for (const tw of sim.towers) {
    const def = TOWERS[tw.type];
    towerBase(tw, def.color);
    const art = TOWER_ART[tw.type];
    if (art) art(tw, t);
    pips(tw.sx - (tw.lvl * 3), tw.sy - 14, tw.lvl, def.color);
    if (tw.buffed) {
      ctx.strokeStyle = 'rgba(140, 255, 196, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(tw.sx, tw.sy, 17, 0, 6.2832); ctx.stroke();
    }
  }
}

// ------------------------------------------------------------------- enemies
const ENEMY_ART = {
  brinworm(e, t) {
    const wob = Math.sin(t * 8 + e.id) * 0.25;
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(e.uy, e.ux) + wob);
    for (let i = 3; i >= 0; i--) {
      ctx.fillStyle = `rgba(${190 - i * 18}, ${120 - i * 10}, ${190 - i * 18}, ${0.95 - i * 0.08})`;
      ctx.beginPath(); ctx.arc(-i * 7, Math.sin(t * 8 + i) * 2, 8 - i * 1.4, 0, 6.2832); ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(6, -2, 1.8, 0, 6.2832); ctx.fill();
    ctx.restore();
  },
  brinling(e, t) {
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(e.uy, e.ux));
    ctx.fillStyle = 'rgba(190, 140, 200, 0.9)';
    for (let i = 1; i >= 0; i--) {
      ctx.beginPath(); ctx.arc(-i * 5, Math.sin(t * 10 + i) * 1.5, 5.5 - i, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  },
  medusa(e, t) {
    ctx.save(); ctx.translate(e.x, e.y);
    const p = Math.sin(t * 6 + e.id) * 0.18;
    ctx.fillStyle = 'rgba(190, 150, 255, 0.55)';
    ctx.beginPath(); ctx.ellipse(0, -3, 11, 9 + p * 4, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(220, 190, 255, 0.6)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(-8 + i * 4, 2);
      ctx.quadraticCurveTo(-8 + i * 4 + Math.sin(t * 7 + i) * 4, 9, -8 + i * 4 + Math.sin(t * 5 + i) * 5, 16);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(-3, -5, 1.4, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(3, -5, 1.4, 0, 6.2832); ctx.fill();
    ctx.restore();
  },
  crab(e, t) {
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(e.uy, e.ux));
    ctx.fillStyle = '#6d3f2e';
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 10, 0, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,140,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#8a5136';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(s * 11, -6, 5, 3.4, s * 0.5, 0, 6.2832); ctx.fill();
    }
    ctx.strokeStyle = '#5a3324'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(-6 + i * 6, 8); ctx.lineTo(-9 + i * 7, 15 + Math.sin(t * 9 + i) * 2); ctx.stroke();
    }
    ctx.fillStyle = '#ffd08a';
    ctx.beginPath(); ctx.arc(5, -3, 1.7, 0, 6.2832); ctx.fill();
    ctx.restore();
  },
  squid(e, t) {
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(e.uy, e.ux));
    ctx.fillStyle = '#7a4fa8';
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.quadraticCurveTo(0, -11, -12, 0); ctx.quadraticCurveTo(0, 11, 14, 0); ctx.fill();
    ctx.fillStyle = 'rgba(220,190,255,0.75)';
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-24, -8 + Math.sin(t * 7) * 3); ctx.lineTo(-24, 8 + Math.sin(t * 7) * 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(210,180,255,0.8)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(10, -4 + i * 3); ctx.quadraticCurveTo(0, -8 + i * 4, -10, -4 + i * 4); ctx.stroke();
    }
    if (e.shield > 0) {
      ctx.strokeStyle = `rgba(150, 220, 255, ${0.35 + 0.4 * (e.shield / Math.max(1, e.shieldMax))})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
  },
  anglerling(e, t) {
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(e.uy, e.ux));
    ctx.fillStyle = '#2e4a3a';
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 9, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#1b3026';
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-20, -8); ctx.lineTo(-20, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4b7a5e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2, -7); ctx.quadraticCurveTo(8, -18, 14, -14); ctx.stroke();
    const g = ctx.createRadialGradient(14, -14, 0.5, 14, -14, 12);
    g.addColorStop(0, '#dfffc0'); g.addColorStop(1, 'rgba(160,255,140,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(14, -14, 12, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(7, -2, 2, 0, 6.2832); ctx.fill();
    ctx.restore();
  },
  drifter(e, t) {
    ctx.save(); ctx.translate(e.x, e.y);
    const p = 0.5 + 0.5 * Math.sin(t * 2 + e.id);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 18 + p * 4);
    g.addColorStop(0, 'rgba(210, 255, 170, 0.85)'); g.addColorStop(1, 'rgba(120, 200, 90, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(160, 210, 120, 0.9)';
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 9, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(230, 255, 200, 0.8)';
    for (let i = 0; i < 5; i++) {
      const a = t * 0.9 + i * 1.257;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 14, Math.sin(a) * 11, 2.2, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  },
  crawler(e, t) {
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(e.uy, e.ux));
    ctx.fillStyle = '#3a2320';
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,60,0.85)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-8 + i * 5, -8); ctx.lineTo(-4 + i * 5, 8);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,150,70,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, 6.2832); ctx.fill();
    ctx.restore();
  },
  gulper(e, t) {
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(e.uy, e.ux));
    ctx.strokeStyle = '#4a5568'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, Math.sin(t * 5) * 3);
    ctx.quadraticCurveTo(0, Math.sin(t * 5 + 1) * 6, 16, 0);
    ctx.stroke();
    ctx.strokeStyle = '#9fb0c4'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(-12 + i * 9, -6); ctx.lineTo(-8 + i * 9, 6); ctx.stroke();
    }
    ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.arc(13, -3, 2, 0, 6.2832); ctx.fill();
    ctx.restore();
  },
  ghostray(e, t) {
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(e.uy, e.ux));
    const a = e.phase > 0 ? 0.30 : 0.85;
    ctx.fillStyle = `rgba(190, 240, 255, ${a})`;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.quadraticCurveTo(0, -16, -18, -4);
    ctx.quadraticCurveTo(-6, 0, -18, 4);
    ctx.quadraticCurveTo(0, 16, 16, 0);
    ctx.fill();
    ctx.strokeStyle = `rgba(220, 250, 255, ${a * 0.8})`; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  },
  broodmother(e, t) {
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.fillStyle = '#4a2f52';
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 13, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(230, 190, 255, 0.75)';
    for (let i = 0; i < 6; i++) {
      const a = t * 0.6 + i * 1.047;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 10, Math.sin(a) * 9, 3.4, 0, 6.2832); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(200,150,255,0.5)'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + t * 0.4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 11); ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 19); ctx.stroke();
    }
    ctx.restore();
  },
  hulk(e, t) {
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.fillStyle = '#2d3a44';
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 15, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(200, 215, 225, 0.8)';
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + e.id;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 11, Math.sin(a) * 9, 3.4, 0, 6.2832); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(220,235,245,0.45)'; ctx.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 11); ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 17); ctx.stroke();
    }
    ctx.restore();
  },
  leviathan(e, t) {
    ctx.save(); ctx.translate(e.x, e.y);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 42);
    g.addColorStop(0, 'rgba(255, 90, 70, 0.30)'); g.addColorStop(1, 'rgba(255, 90, 70, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, 6.2832); ctx.fill();
    ctx.rotate(Math.atan2(e.uy, e.ux));
    ctx.fillStyle = '#3b2230';
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 20, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,110,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 20, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#f3f0e6';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(8 + i * 4, -12); ctx.lineTo(12 + i * 4, 0); ctx.lineTo(8 + i * 4, 12); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,120,90,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, -14); ctx.quadraticCurveTo(-16, -30, -6, -34); ctx.stroke();
    const lg = ctx.createRadialGradient(-6, -34, 1, -6, -34, 16);
    lg.addColorStop(0, '#fff2c0'); lg.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(-6, -34, 16, 0, 6.2832); ctx.fill();
    ctx.restore();
  },
};

export function drawEnemies(sim, t) {
  for (const e of sim.enemies) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + e.r * 0.55, e.r * 0.9, e.r * 0.4, 0, 0, 6.2832); ctx.fill();
    const art = ENEMY_ART[e.type];
    if (art) art(e, t);
    // status tint
    if (e.slow > 0) {
      ctx.strokeStyle = 'rgba(130, 220, 255, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, 6.2832); ctx.stroke();
    }
    if (e.burn > 0) {
      ctx.fillStyle = 'rgba(255, 140, 60, 0.22)';
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 3, 0, 6.2832); ctx.fill();
    }
    if (e.phase > 0) {
      ctx.strokeStyle = 'rgba(220, 250, 255, 0.5)';
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, 0, 6.2832); ctx.stroke();
      ctx.setLineDash([]);
    }
    // health bar
    if (e.hp < e.maxHp || e.r > 15) {
      const w = Math.max(20, e.r * 2.2);
      const p = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(e.x - w / 2, e.y - e.r - 9, w, 3.5);
      ctx.fillStyle = p > 0.5 ? '#7dffb0' : p > 0.22 ? '#ffd76b' : '#ff6b5e';
      ctx.fillRect(e.x - w / 2, e.y - e.r - 9, w * p, 3.5);
    }
    // armour pips
    if (e.armor > 0) {
      ctx.fillStyle = 'rgba(190, 215, 235, 0.9)';
      const n = Math.min(4, Math.ceil(e.armor / 5));
      for (let i = 0; i < n; i++) ctx.fillRect(e.x - (n * 5) / 2 + i * 5, e.y - e.r - 15, 3.5, 3.5);
    }
    if (e.shield > 0) {
      ctx.strokeStyle = 'rgba(150, 220, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 7, -1.2, 1.2); ctx.stroke();
    }
  }
}

// --------------------------------------------------------------- projectiles
export function drawProjectiles(sim, t) {
  for (const p of sim.projectiles) {
    if (p.kind === 'bolt') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.6;
      ctx.shadowColor = p.color; ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - Math.cos(p.ang) * 11, p.y - Math.sin(p.ang) * 11);
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (p.kind === 'dart') {
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color; ctx.shadowBlur = 9;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-5, 3); ctx.lineTo(-3, 0); ctx.lineTo(-5, -3); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.shadowBlur = 0;
    } else if (p.kind === 'burst') {
      const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 14);
      g.addColorStop(0, '#fff'); g.addColorStop(0.4, p.color); g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, 6.2832); ctx.fill();
    }
  }
  // pools
  for (const z of sim.zones) {
    const a = Math.min(1, z.left / 2);
    const g = ctx.createRadialGradient(z.x, z.y, 2, z.x, z.y, z.radius);
    g.addColorStop(0, `rgba(255,140,60,${0.20 * a})`);
    g.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.radius, 0, 6.2832); ctx.fill();
  }
}

// --------------------------------------------------------------- fx overlay
export function drawFx(sim, fx, t) {
  for (const f of fx) {
    if (f.kind === 'zap') {
      ctx.strokeStyle = f.color || 'rgba(200,170,255,0.9)';
      ctx.lineWidth = 2;
      ctx.shadowColor = f.color || '#b78bff'; ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      const steps = 4;
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const jx = (Math.sin(i * 12.9 + t * 30) * 7) * (1 - u);
        const jy = (Math.cos(i * 7.7 + t * 26) * 7) * (1 - u);
        ctx.lineTo(f.x1 + (f.x2 - f.x1) * u + jx, f.y1 + (f.y2 - f.y1) * u + jy);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (f.kind === 'harpoon') {
      ctx.strokeStyle = 'rgba(255,240,200,0.95)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke();
    } else if (f.kind === 'boom') {
      ctx.strokeStyle = `rgba(255,150,80,0.85)`;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.stroke();
      ctx.fillStyle = 'rgba(255,120,50,0.22)';
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill();
    } else if (f.kind === 'kill') {
      const n = f.big ? 7 : 4;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.2832, d = Math.random() * 18;
        ctx.fillStyle = 'rgba(255,220,180,0.85)';
        ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 1.6 + Math.random() * 2, 0, 6.2832); ctx.fill();
      }
    } else if (f.kind === 'impact') {
      ctx.fillStyle = f.crit ? 'rgba(255,240,160,0.95)' : 'rgba(220,245,255,0.75)';
      ctx.beginPath(); ctx.arc(f.x, f.y, f.crit ? 7 : 4, 0, 6.2832); ctx.fill();
    } else if (f.kind === 'dmg') {
      ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.crit ? '#ffe27a' : 'rgba(215,240,255,0.92)';
      ctx.fillText(String(f.v), f.x + (Math.random() * 6 - 3), f.y - 12 - Math.random() * 6);
    } else if (f.kind === 'leak') {
      ctx.strokeStyle = 'rgba(255,90,70,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(f.x, f.y, 20, 0, 6.2832); ctx.stroke();
    } else if (f.kind === 'build' || f.kind === 'upgrade') {
      ctx.strokeStyle = f.kind === 'build' ? 'rgba(140,240,255,0.9)' : 'rgba(150,255,200,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(f.x, f.y, 18, 0, 6.2832); ctx.stroke();
    } else if (f.kind === 'income') {
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd76b';
      ctx.fillText('+' + f.amt, f.x, f.y - 16);
    }
  }
}

// ------------------------------------------------------------------- ranges
export function drawRange(x, y, r, color, alpha = 0.10) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(1, rgba(color, alpha + 0.06));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  ctx.strokeStyle = rgba(color, alpha + 0.35);
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 6]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// -------------------------------------------------------------- main draw
export function render(sim, ui, fx, t) {
  ctx.save();
  ctx.fillStyle = '#03101a';
  ctx.fillRect(0, 0, W, H);
  drawBackground(t);
  drawDecor(t);
  drawTrench(t);
  drawEndpoints(t);
  drawSpots(ui.spots, ui.hoverSpot, ui.buildType, t);

  // tower ranges under the towers
  if (ui.selectedTower) {
    const tw = ui.selectedTower;
    const def = TOWERS[tw.type];
    drawRange(tw.sx, tw.sy, def.levels[tw.lvl].range * CELL * (TUNING.rangeK || 1), def.color, 0.12);
  }
  if (ui.buildType && ui.hoverSpot) {
    const def = TOWERS[ui.buildType];
    drawRange(ui.hoverSpot.sx, ui.hoverSpot.sy, def.levels[0].range * CELL * (TUNING.rangeK || 1), def.color, 0.14);
  }

  drawProjectiles(sim, t);
  drawTowers(sim, t);
  drawEnemies(sim, t);
  drawFx(sim, fx, t);

  // danger ring at the hatchery when something is nearly through
  for (const e of sim.enemies) {
    if (e.dist > sim.total - 260) {
      const a = 0.5 + 0.5 * Math.sin(t * 8);
      ctx.strokeStyle = `rgba(255,80,70,${0.25 + a * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 9, 0, 6.2832); ctx.stroke();
    }
  }
  ctx.restore();
}

export { W as CANVAS_W, H as CANVAS_H };
