/* REEFKEEP — canvas renderer. Board is 1440x1080 on the left; HUD (DOM) covers the right 480px. */
(function (root) {
  'use strict';
  const D = root.TD_DATA;
  const TILE = D.TILE, OY = 20; // vertical centering offset for the 1040px board in 1080

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class Renderer {
    constructor(canvas) {
      this.cv = canvas;
      this.cx = canvas.getContext('2d');
      this.W = canvas.width; this.H = canvas.height;
      this.particles = [];
      this.effects = [];
      this.texts = [];
      this.time = 0;
      this.bg = this.makeBg();
      this.shake = 0;
    }

    makeBg() {
      const c = document.createElement('canvas');
      c.width = this.W; c.height = this.H;
      const g = c.getContext('2d');
      const BW = D.BOARD_W;
      // water
      const grad = g.createLinearGradient(0, 0, 0, this.H);
      grad.addColorStop(0, '#0d4a74'); grad.addColorStop(0.45, '#083457'); grad.addColorStop(1, '#03182e');
      g.fillStyle = grad; g.fillRect(0, 0, this.W, this.H);
      // faint caustic blobs
      const rng = mulberry32(1234);
      for (let i = 0; i < 90; i++) {
        const x = rng() * BW, y = rng() * this.H, r = 20 + rng() * 90;
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, `rgba(140,220,255,${0.02 + rng() * 0.05})`); rg.addColorStop(1, 'rgba(140,220,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      // sandy channel: wide polyline
      const pts = D.PATH_PTS;
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(pts[0].x - 80, pts[0].y + OY);
      for (const p of pts) g.lineTo(p.x, p.y + OY);
      g.lineTo(pts[pts.length - 1].x + 90, pts[pts.length - 1].y + OY);
      g.strokeStyle = '#6b5636'; g.lineWidth = 74; g.stroke();
      g.strokeStyle = '#c9ad74'; g.lineWidth = 62; g.stroke();
      g.strokeStyle = 'rgba(255,240,200,0.25)'; g.lineWidth = 40; g.stroke();
      // sand speckles along path
      for (let i = 0; i < 700; i++) {
        const d = rng() * D.PATH_LEN;
        const p = D.posAt(d);
        const off = (rng() - 0.5) * 52;
        g.fillStyle = `rgba(${rng() > 0.5 ? '255,235,190' : '120,95,60'},${0.05 + rng() * 0.12})`;
        g.beginPath(); g.arc(p.x + Math.cos(p.ang + Math.PI / 2) * off, p.y + OY + Math.sin(p.ang + Math.PI / 2) * off, 1 + rng() * 2.2, 0, 7); g.fill();
      }
      // direction chevrons
      g.fillStyle = 'rgba(60,45,25,0.35)';
      for (let d = 220; d < D.PATH_LEN - 100; d += 260) {
        const p = D.posAt(d);
        g.save(); g.translate(p.x, p.y + OY); g.rotate(p.ang);
        g.beginPath(); g.moveTo(10, -7); g.lineTo(-4, 0); g.lineTo(10, 7); g.closePath(); g.fill();
        g.restore();
      }
      // build spots
      for (const s of D.SPOTS) {
        const x = s.x * TILE + TILE / 2, y = s.y * TILE + TILE / 2 + OY;
        g.beginPath(); g.arc(x, y, 27, 0, 7);
        g.fillStyle = 'rgba(255,235,180,0.10)'; g.fill();
        g.setLineDash([6, 6]); g.strokeStyle = 'rgba(255,225,150,0.4)'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
        g.beginPath(); g.arc(x, y, 20, 0, 7);
        g.fillStyle = 'rgba(120,90,50,0.35)'; g.fill();
      }
      // decorations: rocks, seaweed, corals — avoid path band and spots
      const pathBand = (x, y) => {
        for (let d = 0; d < D.PATH_LEN; d += 40) {
          const p = D.posAt(d);
          if (Math.hypot(p.x - x, p.y + OY - y) < 52) return true;
        }
        return false;
      };
      for (let i = 0; i < 130; i++) {
        const x = rng() * BW, y = rng() * this.H;
        if (pathBand(x, y)) continue;
        const nearSpot = D.SPOTS.some(s => Math.hypot(s.x * TILE + 40 - x, s.y * TILE + 40 + OY - y) < 44);
        if (nearSpot) continue;
        const kind = rng();
        if (kind < 0.4) { // seaweed
          g.strokeStyle = `rgba(${60 + rng() * 40},${150 + rng() * 60},${90 + rng() * 40},${0.5 + rng() * 0.3})`;
          g.lineWidth = 2 + rng() * 2.5; g.lineCap = 'round';
          const h = 18 + rng() * 40;
          g.beginPath(); g.moveTo(x, y);
          g.quadraticCurveTo(x + (rng() - 0.5) * 14, y - h * 0.6, x + (rng() - 0.5) * 22, y - h);
          g.stroke();
        } else if (kind < 0.75) { // rock
          g.fillStyle = `rgba(${70 + rng() * 30},${75 + rng() * 25},${85 + rng() * 30},${0.5 + rng() * 0.3})`;
          g.beginPath(); g.ellipse(x, y, 6 + rng() * 14, 4 + rng() * 8, rng() * 3, 0, 7); g.fill();
        } else { // tiny coral
          g.fillStyle = `hsla(${rng() * 360},70%,65%,0.55)`;
          for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + (rng() - 0.5) * 12, y + (rng() - 0.5) * 8, 2 + rng() * 3.5, 0, 7); g.fill(); }
        }
      }
      // entry/exit markers
      g.fillStyle = 'rgba(120,220,255,0.8)';
      g.font = 'bold 15px Trebuchet MS'; g.textAlign = 'left';
      g.fillText('INLET →', 10, D.PATH_PTS[0].y + OY - 48);
      // reef gate at exit
      const ex = D.PATH_PTS[D.PATH_PTS.length - 1].x, ey = D.PATH_PTS[D.PATH_PTS.length - 1].y + OY;
      g.save(); g.translate(ex + 26, ey);
      g.strokeStyle = '#ffd76b'; g.lineWidth = 5;
      g.beginPath(); g.arc(0, 0, 34, -Math.PI / 2, Math.PI / 2); g.stroke();
      g.strokeStyle = 'rgba(255,215,107,0.5)'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 42, -Math.PI / 2, Math.PI / 2); g.stroke();
      g.fillStyle = '#ffd76b'; g.font = 'bold 13px Trebuchet MS'; g.textAlign = 'center';
      g.fillText('REEF', 8, -44); g.fillText('GATE', 8, 56);
      g.restore();
      // vignette on board
      const v = g.createRadialGradient(BW / 2, this.H / 2, this.H * 0.42, BW / 2, this.H / 2, this.H * 0.95);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,8,20,0.42)');
      g.fillStyle = v; g.fillRect(0, 0, BW, this.H);
      return c;
    }

    addText(x, y, text, color, size) {
      this.texts.push({ x, y, text, color: color || '#fff', size: size || 15, life: 1.2, vy: -34 });
    }
    burst(x, y, color, n, spd, size) {
      for (let i = 0; i < (n || 10); i++) {
        const a = Math.random() * Math.PI * 2, s = (spd || 90) * (0.4 + Math.random());
        this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: 0.5 + Math.random() * 0.5, color, size: (size || 3) * (0.6 + Math.random() * 0.8) });
      }
    }
    ring(x, y, r, color, life) { this.effects.push({ kind: 'ring', x, y, r, color, life: life || 0.5, t: 0 }); }

    // events from engine -> visuals + returns nothing (audio handled in ui)
    handleEvent(ev) {
      switch (ev.t) {
        case 'shoot':
          if (ev.kind === 'bubble') this.burst(ev.x, ev.y - 8, 'rgba(160,225,255,0.9)', 3, 40, 2.5);
          break;
        case 'zap': this.effects.push({ kind: 'zap', pts: ev.pts, t: 0, life: 0.22 }); this.burst(ev.pts[ev.pts.length - 1].x, ev.pts[ev.pts.length - 1].y, '#ffe14d', 8, 120, 3); break;
        case 'beam': this.effects.push({ kind: 'beam', pts: ev.pts, t: 0, life: 0.3 }); break;
        case 'burst': this.ring(ev.x, ev.y, ev.r, 'rgba(255,240,200,0.8)', 0.4); this.burst(ev.x, ev.y, 'rgba(230,220,190,0.9)', 12, 150, 3.5); break;
        case 'root': this.effects.push({ kind: 'roots', x: ev.x, y: ev.y, r: ev.r, t: 0, life: 0.5 }); break;
        case 'stunBlast': this.ring(ev.x, ev.y, ev.r, 'rgba(200,200,220,0.9)', 0.6); this.burst(ev.x, ev.y, 'rgba(220,220,255,0.8)', 16, 130, 3); break;
        case 'hit': this.burst(ev.x, ev.y, 'rgba(255,255,255,0.8)', 3, 70, 2); break;
        case 'crit': this.addText(ev.x, ev.y - 14, 'CRIT', '#ffe14d', 18); this.burst(ev.x, ev.y, '#ffe14d', 10, 140, 3); break;
        case 'die': this.burst(ev.x, ev.y, ev.boss ? '#ffb27f' : 'rgba(200,230,255,0.9)', ev.boss ? 26 : 10, ev.boss ? 190 : 110, ev.boss ? 4.5 : 3); break;
        case 'leak':
          this.shake = Math.min(14, this.shake + ev.leak * 3);
          this.ring(D.PATH_LEN > 0 ? D.posAt(D.PATH_LEN).x : ev.x, ev.y, 46, 'rgba(255,80,80,0.9)', 0.7);
          this.burst(ev.x, ev.y, 'rgba(255,90,90,0.95)', 22, 170, 4);
          this.addText(ev.x - 30, ev.y - 20, `-${ev.leak} ${D.ENEMIES[ev.type].name} leaked`, '#ff7b7b', 20);
          break;
        case 'build': this.ring(ev.px, ev.py, 30, 'rgba(160,255,190,0.8)', 0.45); this.burst(ev.px, ev.py, 'rgba(160,255,190,0.9)', 12, 100, 3); break;
        case 'upgrade': this.burst(ev.px, ev.py, '#ffe14d', 18, 130, 3.5); this.addText(ev.px, ev.py - 30, 'UPGRADED', '#ffe14d', 16); break;
        case 'sell': this.burst(ev.px, ev.py, 'rgba(255,255,255,0.8)', 14, 90, 3); this.addText(ev.px, ev.py - 26, `+${ev.refund}g`, '#ffd76b', 16); break;
      }
    }

    draw(game, ui, dt) {
      this.time += dt;
      const g = this.cx;
      g.save();
      if (this.shake > 0) {
        g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
        this.shake = Math.max(0, this.shake - dt * 26);
      }
      g.clearRect(-20, -20, this.W + 40, this.H + 40);
      g.drawImage(this.bg, 0, 0);
      // animated light rays
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x0 = 140 + i * 340 + Math.sin(this.time * 0.14 + i * 2.1) * 60;
        g.beginPath();
        g.moveTo(x0, -20); g.lineTo(x0 + 130, -20);
        g.lineTo(x0 + 330, this.H); g.lineTo(x0 + 90, this.H);
        g.closePath();
        g.fillStyle = `rgba(120,200,255,${0.045 + 0.02 * Math.sin(this.time * 0.3 + i)})`;
        g.fill();
      }
      g.restore();

      const hover = ui.hoverSpot, sel = ui.selected;

      // range rings for selected/hover
      const ringFor = (spot, towerId, tier) => {
        const def = D.TOWERS[towerId];
        const range = towerId && def ? def.tiers[tier || 0].range : 0;
        const x = spot.x * TILE + TILE / 2, y = spot.y * TILE + TILE / 2 + OY;
        g.beginPath(); g.arc(x, y, range, 0, 7);
        g.fillStyle = 'rgba(140,220,255,0.07)'; g.fill();
        g.strokeStyle = 'rgba(160,225,255,0.65)'; g.lineWidth = 2; g.stroke();
      };
      if (sel) ringFor(sel, sel.type, sel.tier);
      else if (hover && ui.shopSel) ringFor(hover, ui.shopSel, 0);

      // ghost preview
      if (hover && ui.shopSel && !game.towerAt(hover.x, hover.y)) {
        const x = hover.x * TILE + TILE / 2, y = hover.y * TILE + TILE / 2 + OY;
        const afford = game.gold >= D.TOWERS[ui.shopSel].cost;
        g.globalAlpha = 0.55;
        this.drawTowerShape(g, ui.shopSel, 0, x, y, this.time, false);
        g.globalAlpha = 1;
        g.beginPath(); g.arc(x, y, 27, 0, 7);
        g.strokeStyle = afford ? 'rgba(160,255,190,0.9)' : 'rgba(255,90,90,0.9)';
        g.lineWidth = 3; g.stroke();
      }

      // towers
      for (const tw of game.towers.values()) {
        const x = tw.px, y = tw.py + OY;
        // stunned stars
        if (tw.stun > 0) {
          g.fillStyle = '#cfe0ff';
          for (let i = 0; i < 3; i++) {
            const a = this.time * 4 + i * 2.1;
            this.star(g, x + Math.cos(a) * 22, y - 26 + Math.sin(a) * 6, 5);
          }
        }
        this.drawTowerShape(g, tw.type, tw.tier, x, y, this.time, tw.stun > 0, tw);
        // tier pips
        g.fillStyle = '#ffe14d';
        for (let i = 0; i <= tw.tier; i++) { g.beginPath(); g.arc(x - 12 + i * 12, y + 26, 3.4, 0, 7); g.fill(); }
        // cooldown sweep
        const def = D.TOWERS[tw.type], tier = def.tiers[tw.tier];
        if (tier.rate) {
          const frac = 1 - Math.max(0, tw.cd) * tier.rate;
          g.beginPath(); g.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
          g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 3; g.stroke();
        }
        // target line
        if (sel === tw && tw.currentTarget && tw.currentTarget.alive) {
          g.beginPath(); g.moveTo(x, y); g.lineTo(tw.currentTarget.x, tw.currentTarget.y + OY);
          g.strokeStyle = 'rgba(255,225,77,0.35)'; g.lineWidth = 1.5; g.setLineDash([5, 6]); g.stroke(); g.setLineDash([]);
        }
      }

      // enemies
      for (const e of game.enemies) {
        this.drawEnemy(g, e);
      }

      // projectiles
      for (const p of game.projectiles) {
        const y = p.y + OY;
        if (p.kind === 'bubble') {
          g.beginPath(); g.arc(p.x, y, 5, 0, 7); g.fillStyle = 'rgba(190,235,255,0.95)'; g.fill();
          g.beginPath(); g.arc(p.x - 1.5, y - 1.5, 2, 0, 7); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fill();
        } else if (p.kind === 'shell') {
          g.save(); g.translate(p.x, y); g.rotate(Math.atan2(p.ty - p.y, p.tx - p.x) + this.time * 6);
          g.fillStyle = '#efe8d2'; g.beginPath(); g.ellipse(0, 0, 7, 4.5, 0, 0, 7); g.fill();
          g.strokeStyle = '#a89a78'; g.lineWidth = 1.5; g.stroke(); g.restore();
        } else if (p.kind === 'lance') {
          g.save(); g.translate(p.x, y); g.rotate(Math.atan2(p.target.y - p.y, p.target.x - p.x));
          g.fillStyle = '#ffb27f'; g.beginPath(); g.moveTo(12, 0); g.lineTo(-6, -4); g.lineTo(-6, 4); g.closePath(); g.fill(); g.restore();
        } else if (p.kind === 'spike') {
          g.save(); g.translate(p.x, y); g.rotate(p.ang);
          g.fillStyle = '#d8f26b'; g.beginPath(); g.moveTo(9, 0); g.lineTo(-5, -3); g.lineTo(-5, 3); g.closePath(); g.fill(); g.restore();
        }
      }

      // effects
      for (const ef of this.effects) {
        ef.t += dt;
        const k = ef.t / ef.life;
        if (k >= 1) continue;
        if (ef.kind === 'zap') {
          g.strokeStyle = `rgba(255,225,77,${1 - k})`; g.lineWidth = 3.5 - k * 2;
          g.beginPath();
          for (let i = 0; i < ef.pts.length; i++) {
            const p = ef.pts[i];
            const px = p.x + (i > 0 && i < ef.pts.length - 1 ? (Math.random() - 0.5) * 14 : 0);
            const py = p.y + OY + (i > 0 && i < ef.pts.length - 1 ? (Math.random() - 0.5) * 14 : 0);
            i ? g.lineTo(px, py) : g.moveTo(px, py);
          }
          g.stroke();
        } else if (ef.kind === 'beam') {
          g.strokeStyle = `rgba(255,190,120,${0.9 * (1 - k)})`;
          g.lineWidth = 9 * (1 - k) + 2;
          g.beginPath(); g.moveTo(ef.pts[0].x, ef.pts[0].y + OY);
          g.lineTo(ef.pts[ef.pts.length - 1].x, ef.pts[ef.pts.length - 1].y + OY); g.stroke();
          g.strokeStyle = `rgba(255,255,255,${0.9 * (1 - k)})`; g.lineWidth = 3;
          g.beginPath(); g.moveTo(ef.pts[0].x, ef.pts[0].y + OY);
          g.lineTo(ef.pts[ef.pts.length - 1].x, ef.pts[ef.pts.length - 1].y + OY); g.stroke();
        } else if (ef.kind === 'ring') {
          g.beginPath(); g.arc(ef.x, ef.y + OY, ef.r * (0.3 + k * 0.7), 0, 7);
          g.strokeStyle = ef.color; g.globalAlpha = 1 - k; g.lineWidth = 4 * (1 - k) + 1; g.stroke(); g.globalAlpha = 1;
        } else if (ef.kind === 'roots') {
          g.strokeStyle = `rgba(110,230,120,${0.75 * (1 - k)})`; g.lineWidth = 3;
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2 + ef.t * 3;
            g.beginPath(); g.moveTo(ef.x, ef.y + OY);
            g.quadraticCurveTo(ef.x + Math.cos(a) * ef.r * 0.5, ef.y + OY + Math.sin(a) * ef.r * 0.5,
              ef.x + Math.cos(a) * ef.r, ef.y + OY + Math.sin(a) * ef.r);
            g.stroke();
          }
        }
      }
      this.effects = this.effects.filter(e => e.t < e.life);

      // particles
      for (const p of this.particles) {
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt;
        if (p.life <= 0) continue;
        g.globalAlpha = Math.min(1, p.life * 2.2);
        g.fillStyle = p.color;
        g.beginPath(); g.arc(p.x, p.y + OY, p.size, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
      this.particles = this.particles.filter(p => p.life > 0);

      // floating texts
      g.textAlign = 'center';
      for (const t of this.texts) {
        t.life -= dt; t.y += t.vy * dt;
        if (t.life <= 0) continue;
        g.globalAlpha = Math.min(1, t.life);
        g.font = `bold ${t.size}px Trebuchet MS`;
        g.strokeStyle = 'rgba(0,20,40,0.8)'; g.lineWidth = 3;
        g.strokeText(t.text, t.x, t.y + OY);
        g.fillStyle = t.color; g.fillText(t.text, t.x, t.y + OY);
      }
      g.globalAlpha = 1;
      this.texts = this.texts.filter(t => t.life > 0);

      // leak warnings: enemies near the end flash red
      for (const e of game.enemies) {
        if (e.dist > D.PATH_LEN - 300) {
          const pulse = 0.5 + 0.5 * Math.sin(this.time * 10);
          g.beginPath(); g.arc(e.x, e.y + OY, e.def.r + 6 + pulse * 3, 0, 7);
          g.strokeStyle = `rgba(255,60,60,${0.4 + pulse * 0.5})`; g.lineWidth = 3; g.stroke();
        }
      }

      // rising ambient bubbles
      if (Math.random() < dt * 6) {
        this.particles.push({ x: Math.random() * D.BOARD_W, y: this.H + 6, vx: (Math.random() - 0.5) * 12, vy: -30 - Math.random() * 40, life: 3 + Math.random() * 2, color: 'rgba(180,230,255,0.35)', size: 1.5 + Math.random() * 3 });
      }

      // paused veil over board
      if (ui.paused) {
        g.fillStyle = 'rgba(4,16,32,0.45)'; g.fillRect(0, 0, D.BOARD_W, this.H);
        g.fillStyle = '#cfe8ff'; g.font = 'bold 44px Trebuchet MS'; g.textAlign = 'center';
        g.fillText('PAUSED', D.BOARD_W / 2, this.H / 2 - 10);
        g.font = '18px Trebuchet MS';
        g.fillText('build, upgrade, sell — press Z to undo · Space to resume', D.BOARD_W / 2, this.H / 2 + 26);
      }
      g.restore();
    }

    star(g, x, y, r) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const rr = i % 2 ? r * 0.45 : r;
        g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.closePath(); g.fill();
    }

    drawTowerShape(g, type, tier, x, y, t, dim, tw) {
      g.save();
      if (dim) g.globalAlpha = 0.45;
      // base rock
      g.fillStyle = 'rgba(60,55,50,0.9)';
      g.beginPath(); g.ellipse(x, y + 18, 24, 10, 0, 0, 7); g.fill();
      const T = this.time;
      switch (type) {
        case 'bubbler': {
          const h = 26 + tier * 6;
          g.fillStyle = ['#8fd8ff', '#6fc6f5', '#4db4ef'][tier];
          g.beginPath(); g.roundRect(x - 8, y + 16 - h, 16, h, 6); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.5)';
          g.beginPath(); g.roundRect(x - 5, y + 14 - h, 4, h - 6, 3); g.fill();
          g.beginPath(); g.arc(x, y + 14 - h, 8 + tier * 2, 0, 7); g.fillStyle = ['#8fd8ff', '#6fc6f5', '#4db4ef'][tier]; g.fill();
          break;
        }
        case 'anemone': {
          const n = 8 + tier * 2;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + Math.sin(T * 2 + i) * 0.12;
            const len = 16 + tier * 5 + Math.sin(T * 3 + i * 1.7) * 3;
            g.strokeStyle = ['#ff8ad8', '#f06ec2', '#d84fa8'][tier];
            g.lineWidth = 4; g.lineCap = 'round';
            g.beginPath(); g.moveTo(x, y + 8);
            g.quadraticCurveTo(x + Math.cos(a) * len * 0.6, y + 8 - Math.abs(Math.sin(a)) * len * 0.4,
              x + Math.cos(a) * len, y + 8 - Math.abs(Math.sin(a)) * len * 0.7);
            g.stroke();
          }
          g.fillStyle = ['#ffb1e6', '#ff8ad8', '#f06ec2'][tier];
          g.beginPath(); g.arc(x, y + 6, 9 + tier * 2, 0, 7); g.fill();
          break;
        }
        case 'clam': {
          const open = tw && tw.flash > 0 ? Math.min(1, tw.flash * 6) : 0;
          g.fillStyle = '#d8cfb4';
          g.beginPath(); g.ellipse(x, y + 12, 22, 10, 0, 0, Math.PI); g.fill();
          g.save(); g.translate(x, y + 10); g.rotate(-open * 0.9);
          g.fillStyle = '#efe8d2';
          g.beginPath(); g.ellipse(0, -2, 22, 10, 0, Math.PI, 0); g.fill();
          g.strokeStyle = '#b0a684'; g.lineWidth = 1.5; g.stroke();
          g.restore();
          g.fillStyle = '#c9b8ff';
          g.beginPath(); g.arc(x, y + 8, 6, 0, 7); g.fill();
          break;
        }
        case 'kelp': {
          const n = 3 + tier;
          for (let i = 0; i < n; i++) {
            const bx = x - 12 + (i / (n - 1)) * 24;
            const h = 26 + tier * 8 + Math.sin(T * 2 + i * 2) * 4;
            g.strokeStyle = ['#7fe07f', '#5ccf6a', '#3fb85a'][tier];
            g.lineWidth = 4.5; g.lineCap = 'round';
            g.beginPath(); g.moveTo(bx, y + 16);
            g.quadraticCurveTo(bx + Math.sin(T * 1.8 + i * 1.3) * 10, y - h * 0.5, bx + Math.sin(T * 2.4 + i) * 14, y + 16 - h);
            g.stroke();
          }
          break;
        }
        case 'eel': {
          const lunge = tw && tw.flash > 0 ? Math.min(1, tw.flash * 5) : 0;
          g.strokeStyle = ['#ffe14d', '#f5d02e', '#e8b91d'][tier];
          g.lineWidth = 9; g.lineCap = 'round';
          g.beginPath();
          g.moveTo(x - 16 - lunge * 8, y + 10);
          g.quadraticCurveTo(x - 4, y - 6 - lunge * 6, x + 10 + lunge * 14, y + 4);
          g.stroke();
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(x + 13 + lunge * 14, y + 2, 3.4, 0, 7); g.fill();
          g.fillStyle = '#222'; g.beginPath(); g.arc(x + 14 + lunge * 14, y + 2, 1.6, 0, 7); g.fill();
          break;
        }
        case 'spire': {
          const h = 34 + tier * 10;
          const grad = g.createLinearGradient(x, y + 16 - h, x, y + 16);
          grad.addColorStop(0, '#ffc59b'); grad.addColorStop(1, '#e07840');
          g.fillStyle = grad;
          g.beginPath();
          g.moveTo(x - 10, y + 16); g.lineTo(x - 4, y + 16 - h * 0.55); g.lineTo(x, y + 16 - h);
          g.lineTo(x + 4, y + 16 - h * 0.55); g.lineTo(x + 10, y + 16); g.closePath(); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.75)';
          g.beginPath(); g.arc(x, y + 16 - h, 4 + tier, 0, 7); g.fill();
          break;
        }
        case 'puffer': {
          const inflate = (tw && tw.flash > 0 ? Math.min(1, tw.flash * 5) : 0) * 0.35 + 0.65 + tier * 0.12;
          const r = 15 * inflate;
          g.fillStyle = ['#c9f24d', '#b5e03a', '#9fcf2c'][tier];
          g.beginPath(); g.arc(x, y + 4, r, 0, 7); g.fill();
          g.strokeStyle = 'rgba(60,80,20,0.8)'; g.lineWidth = 2;
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + T * 0.5;
            g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + 4 + Math.sin(a) * r);
            g.lineTo(x + Math.cos(a) * (r + 6), y + 4 + Math.sin(a) * (r + 6)); g.stroke();
          }
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(x - 5, y, 4, 0, 7); g.arc(x + 5, y, 4, 0, 7); g.fill();
          g.fillStyle = '#222';
          g.beginPath(); g.arc(x - 4, y, 2, 0, 7); g.arc(x + 6, y, 2, 0, 7); g.fill();
          break;
        }
      }
      g.restore();
    }

    drawEnemy(g, e) {
      const x = e.x, y = e.y + OY;
      const def = e.def;
      const flip = Math.cos(e.ang) < 0 ? -1 : 1;
      g.save();
      g.translate(x, y);
      // root tendrils
      if (e.root > 0) {
        g.strokeStyle = 'rgba(110,230,120,0.8)'; g.lineWidth = 2.5;
        for (let i = 0; i < 4; i++) {
          const a = this.time * 5 + i * 1.7;
          g.beginPath(); g.moveTo(0, 0);
          g.lineTo(Math.cos(a) * (def.r + 7), Math.sin(a) * (def.r + 7) * 0.6 + def.r * 0.5);
          g.stroke();
        }
      }
      // slow tint
      if (e.slow < 1 && !def.slowImmune) { g.fillStyle = 'rgba(120,190,255,0.25)'; g.beginPath(); g.arc(0, 0, def.r + 4, 0, 7); g.fill(); }
      if (e.poisonDps > 0) { g.fillStyle = 'rgba(190,90,255,0.25)'; g.beginPath(); g.arc(0, 0, def.r + 4, 0, 7); g.fill(); }
      // body
      g.scale(flip, 1);
      g.fillStyle = def.color;
      switch (e.type) {
        case 'minnow': case 'sardine':
          g.beginPath(); g.ellipse(0, 0, def.r, def.r * 0.45, 0, 0, 7); g.fill();
          g.beginPath(); g.moveTo(-def.r, 0); g.lineTo(-def.r - 6, -5); g.lineTo(-def.r - 6, 5); g.closePath(); g.fill();
          break;
        case 'crab':
          g.beginPath(); g.ellipse(0, 2, def.r, def.r * 0.7, 0, 0, 7); g.fill();
          g.strokeStyle = def.color; g.lineWidth = 3.5;
          for (const s of [-1, 1]) {
            g.beginPath(); g.moveTo(s * 6, -2); g.lineTo(s * 16, -10); g.stroke();
            g.beginPath(); g.moveTo(s * 6, 6); g.lineTo(s * 15, 12); g.stroke();
          }
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(4, -4, 3, 0, 7); g.fill();
          g.fillStyle = '#222'; g.beginPath(); g.arc(5, -4, 1.4, 0, 7); g.fill();
          break;
        case 'turtle':
          g.fillStyle = '#6f9a5e';
          g.beginPath(); g.ellipse(0, 0, def.r + 3, def.r * 0.8, 0, 0, 7); g.fill();
          g.fillStyle = def.color;
          g.beginPath(); g.ellipse(-2, 0, def.r * 0.8, def.r * 0.6, 0, 0, 7); g.fill();
          g.strokeStyle = 'rgba(40,60,30,0.6)'; g.lineWidth = 2;
          g.beginPath(); g.ellipse(-2, 0, def.r * 0.55, def.r * 0.4, 0, 0, 7); g.stroke();
          g.beginPath(); g.arc(def.r + 2, -3, 5, 0, 7); g.fill();
          break;
        case 'jelly':
          g.globalAlpha = 0.75;
          g.beginPath(); g.arc(0, -2, def.r, Math.PI, 0); g.fill();
          g.strokeStyle = def.color; g.lineWidth = 2.5;
          for (let i = -2; i <= 2; i++) {
            g.beginPath(); g.moveTo(i * 5, 0);
            g.quadraticCurveTo(i * 6 + Math.sin(this.time * 4 + i) * 3, 10, i * 4, 16 + Math.sin(this.time * 5 + i) * 3);
            g.stroke();
          }
          g.globalAlpha = 1;
          break;
        case 'ray':
          g.beginPath(); g.moveTo(def.r + 4, 0); g.lineTo(0, -def.r * 0.8); g.lineTo(-def.r, 0); g.lineTo(0, def.r * 0.8); g.closePath(); g.fill();
          g.strokeStyle = def.color; g.lineWidth = 3;
          g.beginPath(); g.moveTo(-def.r, 0); g.quadraticCurveTo(-def.r - 10, Math.sin(this.time * 6) * 4, -def.r - 16, 0); g.stroke();
          break;
        case 'octopus':
          g.beginPath(); g.arc(0, -2, def.r * 0.85, 0, 7); g.fill();
          g.strokeStyle = def.color; g.lineWidth = 4; g.lineCap = 'round';
          for (let i = 0; i < 6; i++) {
            const a = Math.PI / 2 + (i - 2.5) * 0.42;
            g.beginPath(); g.moveTo(Math.cos(a) * def.r * 0.7, -2 + Math.sin(a) * def.r * 0.7);
            g.quadraticCurveTo(Math.cos(a) * (def.r + 8), Math.sin(a) * (def.r + 8) + 6, Math.cos(a) * (def.r + 6) + Math.sin(this.time * 5 + i) * 4, Math.sin(a) * (def.r + 6) + 12);
            g.stroke();
          }
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(4, -6, 3.4, 0, 7); g.arc(-3, -6, 3.4, 0, 7); g.fill();
          g.fillStyle = '#222'; g.beginPath(); g.arc(5, -6, 1.5, 0, 7); g.arc(-2, -6, 1.5, 0, 7); g.fill();
          break;
        case 'puffer':
          g.beginPath(); g.arc(0, 0, def.r, 0, 7); g.fill();
          g.strokeStyle = 'rgba(120,100,20,0.9)'; g.lineWidth = 2;
          for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4 + this.time;
            g.beginPath(); g.moveTo(Math.cos(a) * def.r, Math.sin(a) * def.r);
            g.lineTo(Math.cos(a) * (def.r + 5), Math.sin(a) * (def.r + 5)); g.stroke();
          }
          g.fillStyle = '#fff'; g.beginPath(); g.arc(4, -3, 3.2, 0, 7); g.fill();
          g.fillStyle = '#222'; g.beginPath(); g.arc(5, -3, 1.4, 0, 7); g.fill();
          break;
        case 'star': {
          g.fillStyle = def.color;
          g.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5;
            const rr = i % 2 ? def.r * 0.45 : def.r;
            g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
          }
          g.closePath(); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.6)';
          g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill();
          break;
        }
        case 'shark':
          g.fillStyle = def.color;
          g.beginPath(); g.ellipse(0, 0, def.r + 6, def.r * 0.55, 0, 0, 7); g.fill();
          g.beginPath(); g.moveTo(def.r - 4, 0); g.lineTo(def.r + 12, -9); g.lineTo(def.r + 12, 9); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(-4, -def.r * 0.4); g.lineTo(4, -def.r * 0.95); g.lineTo(10, -def.r * 0.35); g.closePath(); g.fill();
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(def.r - 2, -6, 4, 0, 7); g.fill();
          g.fillStyle = '#111'; g.beginPath(); g.arc(def.r - 1, -6, 2, 0, 7); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.85)';
          for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(def.r - 12 + i * 5, 4); g.lineTo(def.r - 10 + i * 5, 9); g.lineTo(def.r - 8 + i * 5, 4); g.fill(); }
          break;
      }
      g.restore();
      // hp bar
      const w = Math.max(22, def.r * 2);
      const frac = Math.max(0, e.hp / e.maxHp);
      g.fillStyle = 'rgba(0,10,20,0.65)';
      g.fillRect(x - w / 2, y - def.r - 11, w, 5);
      g.fillStyle = frac > 0.5 ? '#7fe07f' : frac > 0.25 ? '#ffd76b' : '#ff6b6b';
      g.fillRect(x - w / 2 + 1, y - def.r - 10, (w - 2) * frac, 3);
      // armor icon
      if (def.armor) {
        const sx = x + w / 2 + 9, sy = y - def.r - 7;
        g.fillStyle = '#cfd8e8';
        g.beginPath(); g.moveTo(sx, sy - 5); g.lineTo(sx + 5, sy - 3); g.lineTo(sx + 5, sy + 1);
        g.lineTo(sx, sy + 6); g.lineTo(sx - 5, sy + 1); g.lineTo(sx - 5, sy - 3); g.closePath(); g.fill();
        g.fillStyle = '#223'; g.font = 'bold 8px Trebuchet MS'; g.textAlign = 'center';
        g.fillText(def.armor, sx, sy + 3);
      }
      // boss label
      if (def.boss) {
        g.fillStyle = '#ffb27f'; g.font = 'bold 11px Trebuchet MS'; g.textAlign = 'center';
        g.fillText('BOSS', x, y - def.r - 16);
      }
    }
  }

  root.TD_RENDER = { Renderer, OY };
})(typeof self !== 'undefined' ? self : this);
