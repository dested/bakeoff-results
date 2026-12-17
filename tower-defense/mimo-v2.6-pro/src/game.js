// Interactive game controller + HUD.
import {
  Sim, TOWER_TYPES, SPOTS, PURCHASES, WAVES, ENEMY_TYPES, WORLD,
  publicTowers, publicSpots, nextUpgradeIds,
} from './sim.js';
import { Renderer } from './render.js';
import { sfx, initAudio, toggleMute, isAudioRunning } from './audio.js';

const SPEEDS = [0, 1, 2, 3];
const SPEED_LABEL = ['PAUSE', '1x', '2x', '3x'];

export class Game {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.film = !!opts.film;
    this.seed = opts.seed ?? 1;
    this.autoOrders = opts.orders || null;
    this.autoPilot = !!this.autoOrders;
    this.sim = null;
    this.speedIdx = 1;
    this.placing = null;
    this.selectedTower = null;
    this.selectedEnemy = null;
    this.hoverSpot = null;
    this.hoverTower = null;
    this.undoStack = [];
    this.lastWave = 0;
    this.pendingAuto = this.autoOrders ? [...this.autoOrders] : [];
    this.gameOverAt = 0;
    this.banner = '';
    this.bannerT = 0;
    this.creditsFlash = 0;
    this.build();
  }

  build() {
    this.sim = new Sim(this.seed, {});
    this.lastWave = 0;
    this.undoStack = [];
    this.pendingAuto = this.autoOrders ? [...this.autoOrders] : [];
    this.gameOverAt = 0;
    this.placing = null;
    this.selectedTower = null;
  }

  restart() {
    this.build();
    this.banner = 'NEW DIVE';
    this.bannerT = 1.6;
  }

  // ---- auto pilot: inject orders like a good player ----
  tickAuto() {
    if (!this.autoPilot || !this.pendingAuto.length) return;
    // release by wave number (orders apply at their wave)
    const w = Math.max(1, this.sim.wave);
    const due = this.pendingAuto.filter((o) => o.wave <= w);
    for (const o of due) {
      this.applyPlayerOrder(o);
      this.pendingAuto = this.pendingAuto.filter((x) => x !== o);
    }
  }

  applyPlayerOrder(o) {
    if (o.action === 'build') {
      this.placeTower(o.tower, o.x, o.y, true);
    } else if (o.action === 'upgrade') {
      this.sim.applyOrder({ action: 'upgrade', tower: o.tower, x: o.x, y: o.y });
    } else if (o.action === 'sell') {
      this.sim.applyOrder({ action: 'sell', tower: o.tower, x: o.x, y: o.y });
    }
  }

  placeTower(type, x, y, silent = false) {
    const def = TOWER_TYPES[type];
    if (!def) return false;
    if (this.sim.credits < def.cost) {
      if (!silent) { sfx.error(); this.banner = 'NOT ENOUGH CREDITS'; this.bannerT = 1.1; }
      return false;
    }
    const spot = SPOTS.find((s) => Math.hypot(s.x - x, s.y - y) < 8);
    if (!spot) return false;
    const r = this.sim.applyOrder({ action: 'build', tower: type, x: spot.x, y: spot.y });
    if (r.ok) {
      if (!silent) {
        sfx.build();
        this.undoStack.push({ action: 'sell', tower: type, x: spot.x, y: spot.y });
        this.creditsFlash = 0.4;
      }
      return true;
    }
    return false;
  }

  upgradeTower(tower, upgradeId) {
    const r = this.sim.applyOrder({ action: 'upgrade', tower: upgradeId, x: tower.x, y: tower.y });
    if (r.ok) {
      sfx.upgrade();
      this.undoStack.push({ action: 'sell', tower: tower.type, x: tower.x, y: tower.y, wasUpgrade: true });
      this.creditsFlash = 0.4;
      return true;
    }
    sfx.error();
    this.banner = (r.reason || 'CANNOT').toUpperCase();
    this.bannerT = 1.1;
    return false;
  }

  sellTower(tower) {
    const r = this.sim.applyOrder({ action: 'sell', tower: tower.type, x: tower.x, y: tower.y });
    if (r.ok) {
      sfx.sell();
      this.selectedTower = null;
      return true;
    }
    return false;
  }

  undo() {
    const last = this.undoStack.pop();
    if (!last) {
      this.banner = 'NOTHING TO UNDO';
      this.bannerT = 1.0;
      sfx.error();
      return;
    }
    const t = this.sim.towerAt(last.x, last.y);
    if (t) {
      this.sim.applyOrder({ action: 'sell', tower: t.type, x: last.x, y: last.y });
      sfx.sell();
      this.banner = 'UNDO';
      this.bannerT = 0.8;
    }
  }

  setSpeed(i) {
    this.speedIdx = Math.max(0, Math.min(3, i));
    sfx.ui();
  }

  togglePause() {
    if (this.speedIdx === 0) {
      this.speedIdx = this._lastSpeed || 1;
    } else {
      this._lastSpeed = this.speedIdx;
      this.speedIdx = 0;
    }
    sfx.ui();
  }

  // ---- update ----
  update(dt) {
    if (this.sim.status === 'playing') {
      this.tickAuto();
      const speed = SPEEDS[this.speedIdx];
      // wall-clock stepping — pace does not depend on frame rate
      this._acc = (this._acc || 0) + Math.min(dt, 0.25) * speed;
      let guard = 0;
      while (this._acc >= 1 / 60 && guard++ < 40) {
        this.sim.step(1 / 60);
        this._acc -= 1 / 60;
        if (this.sim.status !== 'playing') break;
      }
    } else if (!this.gameOverAt) {
      this.gameOverAt = performance.now();
      if (this.sim.status === 'won') sfx.win();
      else sfx.lose();
      this.banner = this.sim.status === 'won' ? 'THE TRENCH IS SAFE' : 'THE TRENCH TAKES YOU';
      this.bannerT = 6;
    }

    if (this.sim.wave !== this.lastWave) {
      this.lastWave = this.sim.wave;
      if (this.sim.wave > 0) {
        this.banner = `WAVE ${this.sim.wave}`;
        this.bannerT = 1.5;
        sfx.wave();
      }
    }

    if (this.bannerT > 0) this.bannerT = Math.max(0, this.bannerT - dt);
    if (this.creditsFlash > 0) this.creditsFlash = Math.max(0, this.creditsFlash - dt);
  }

  draw() {
    const ui = {
      selected: this.selectedTower,
      hoverTower: this.hoverTower,
      hoverSpot: this.hoverSpot,
      placing: this.placing,
      canAfford: this.placing ? this.sim.credits >= (TOWER_TYPES[this.placing]?.cost || 0) : true,
      occupied: new Set(this.sim.towers.map((t) => `${t.x},${t.y}`)),
    };
    this.renderer.draw(this.sim, ui);
    this.drawHUD();
  }

  drawHUD() {
    const ctx = this.renderer.ctx;
    const sim = this.sim;
    const W = WORLD.w;

    // top bar
    ctx.save();
    const bar = ctx.createLinearGradient(0, 0, 0, 86);
    bar.addColorStop(0, 'rgba(4,16,28,0.92)');
    bar.addColorStop(1, 'rgba(4,16,28,0.0)');
    ctx.fillStyle = bar;
    ctx.fillRect(0, 0, W, 110);

    // wave
    ctx.fillStyle = '#8fdfff';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WAVE', 36, 36);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(String(sim.wave), 36, 72);
    ctx.fillStyle = 'rgba(140,200,230,0.7)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`/ ${WAVES.length}`, 36 + 52, 70);

    // lives
    ctx.fillStyle = '#8fdfff';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('LIVES', 160, 36);
    const livesCol = sim.lives > 10 ? '#6dffb0' : sim.lives > 4 ? '#ffd166' : '#ff5c6e';
    ctx.fillStyle = livesCol;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(String(sim.lives), 160, 72);

    // credits
    ctx.fillStyle = '#8fdfff';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('CREDITS', 280, 36);
    ctx.fillStyle = this.creditsFlash > 0 ? '#fff' : '#ffd166';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(String(Math.floor(sim.credits)), 280, 72);

    // upcoming
    const next = sim.wave < WAVES.length ? WAVES[sim.wave] : null;
    if (next) {
      ctx.fillStyle = 'rgba(140,200,230,0.75)';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('INCOMING', 440, 30);
      let x = 440;
      const counts = {};
      for (const g of next.groups) counts[g.enemy] = (counts[g.enemy] || 0) + g.count;
      for (const [type, n] of Object.entries(counts)) {
        const d = ENEMY_TYPES[type];
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(x + 8, 54, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d8eef8';
        ctx.font = '13px system-ui, sans-serif';
        ctx.fillText(`${d.name} x${n}`, x + 22, 59);
        x += 22 + ctx.measureText(`${d.name} x${n}`).width + 22;
      }
    }

    // speed controls
    const btnX = W - 330;
    for (let i = 0; i < 4; i++) {
      const bx = btnX + i * 72;
      const active = this.speedIdx === i;
      ctx.fillStyle = active ? 'rgba(90,200,255,0.28)' : 'rgba(20,50,70,0.55)';
      ctx.strokeStyle = active ? '#7fe7ff' : 'rgba(120,180,210,0.35)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, bx, 22, 64, 40, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? '#c9f3ff' : 'rgba(180,210,230,0.75)';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(SPEED_LABEL[i], bx + 32, 47);
    }
    ctx.textAlign = 'left';

    // banner
    if (this.bannerT > 0) {
      const a = Math.min(1, this.bannerT * 1.4);
      ctx.fillStyle = `rgba(120,220,255,${a})`;
      ctx.font = 'bold 42px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.banner, W / 2, 150);
      ctx.textAlign = 'left';
    }

    // bottom palette
    this.drawPalette(ctx);

    // side panel
    if (this.selectedTower) this.drawTowerPanel(ctx, this.selectedTower);
    else if (this.selectedEnemy) this.drawEnemyPanel(ctx, this.selectedEnemy);
    else if (this.placing) this.drawPlacingHint(ctx);

    // hotkey help
    ctx.fillStyle = 'rgba(140,190,220,0.55)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('1-7 towers · U upgrade · S sell · SPACE pause · [ ] speed · Z undo · M mute · R restart', 36, WORLD.h - 18);

    // last leak reason
    if (sim.leakLog && sim.leakLog.length) {
      const last = sim.leakLog[sim.leakLog.length - 1];
      ctx.fillStyle = 'rgba(255,140,160,0.85)';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillText(`Last leak: ${last.type} (wave ${last.wave})`, WORLD.w - 36, 96);
    }

    // audio state
    ctx.fillStyle = isAudioRunning() ? 'rgba(110,255,180,0.7)' : 'rgba(255,180,120,0.7)';
    ctx.textAlign = 'right';
    ctx.fillText(isAudioRunning() ? 'AUDIO ON' : 'AUDIO STARTING…', W - 36, WORLD.h - 18);
    ctx.textAlign = 'left';

    // game over overlay
    if (sim.status !== 'playing') {
      ctx.fillStyle = 'rgba(2,10,18,0.72)';
      ctx.fillRect(0, 0, W, WORLD.h);
      ctx.textAlign = 'center';
      ctx.fillStyle = sim.status === 'won' ? '#7dffb0' : '#ff6b86';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText(sim.status === 'won' ? 'SURFACE CONTACT' : 'PRESSURE HULL BREACH', W / 2, WORLD.h / 2 - 20);
      ctx.fillStyle = '#cfe9f5';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText(`Wave ${sim.wave} · ${Math.floor(sim.credits)} credits · ${sim.kills} kills`, W / 2, WORLD.h / 2 + 28);
      ctx.fillStyle = 'rgba(160,210,235,0.8)';
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Press R to dive again', W / 2, WORLD.h / 2 + 70);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  drawPalette(ctx) {
    const ids = ['vent', 'anemone', 'sonar', 'jelly', 'harpoon', 'lure', 'kelp'];
    const y = WORLD.h - 118;
    const cw = 118, gap = 10;
    const total = ids.length * cw + (ids.length - 1) * gap;
    let x = (WORLD.w - total) / 2;

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const def = TOWER_TYPES[id];
      const afford = this.sim.credits >= def.cost;
      const active = this.placing === id;
      ctx.save();
      ctx.fillStyle = active ? 'rgba(90,200,255,0.28)' : 'rgba(10,28,42,0.78)';
      ctx.strokeStyle = active ? '#7fe7ff' : afford ? 'rgba(110,180,210,0.45)' : 'rgba(255,120,120,0.35)';
      ctx.lineWidth = active ? 2.2 : 1.3;
      roundRect(ctx, x, y, cw, 96, 12);
      ctx.fill();
      ctx.stroke();

      // icon dot
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(x + 28, y + 30, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = afford ? '#e8f6ff' : 'rgba(255,160,160,0.9)';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`${i + 1}  ${def.name}`, x + 48, y + 28);
      ctx.fillStyle = afford ? '#ffd166' : 'rgba(255,170,170,0.85)';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(`${def.cost} cr`, x + 48, y + 50);

      ctx.fillStyle = 'rgba(160,200,225,0.7)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(def.role, x + 14, y + 74);
      if (!afford) {
        ctx.fillStyle = 'rgba(255,120,120,0.9)';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillText('TOO DEAR', x + 70, y + 74);
      }
      ctx.restore();
      x += cw + gap;
    }
  }

  drawTowerPanel(ctx, t) {
    const def = TOWER_TYPES[t.type];
    const px = WORLD.w - 360, py = 130, pw = 336, ph = 360;
    ctx.save();
    ctx.fillStyle = 'rgba(6,20,34,0.92)';
    ctx.strokeStyle = 'rgba(110,180,210,0.35)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, px, py, pw, ph, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = def.color;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(def.name, px + 22, py + 36);
    ctx.fillStyle = 'rgba(170,210,235,0.85)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(def.blurb, px + 22, py + 62);

    const st = t.state;
    const rows = [
      ['Damage', t.type === 'kelp' ? `+${Math.round((st.dmgBoost || 0) * 100)}%` : String(def.damage)],
      ['Range', String(Math.round(def.range * (1 + (st.rangeBoost || 0))))],
      ['Rate', t.type === 'kelp' ? '—' : `${def.rate.toFixed(2)}/s`],
      ['Kills', String(t.kills)],
      ['Damage dealt', String(Math.round(t.damage))],
      ['Invested', `${t.invested} cr`],
    ];
    let ry = py + 100;
    for (const [k, v] of rows) {
      ctx.fillStyle = 'rgba(150,195,220,0.75)';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(k, px + 22, ry);
      ctx.fillStyle = '#eaf6ff';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(v, px + pw - 22, ry);
      ctx.textAlign = 'left';
      ry += 26;
    }

    // upgrades
    const opts = nextUpgradeIds(t);
    if (opts.length) {
      ctx.fillStyle = '#8fdfff';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('UPGRADES', px + 22, ry + 8);
      ry += 28;
      for (const id of opts) {
        const p = PURCHASES.find((q) => q.id === id);
        if (!p) continue;
        const afford = this.sim.credits >= p.cost;
        const by = ry;
        ctx.fillStyle = afford ? 'rgba(40,90,120,0.9)' : 'rgba(40,55,70,0.8)';
        ctx.strokeStyle = afford ? '#7fe7ff' : 'rgba(120,120,120,0.4)';
        roundRect(ctx, px + 18, by, pw - 36, 54, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = afford ? '#eaf6ff' : 'rgba(200,200,200,0.55)';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.fillText(`${p.name}  ·  ${p.cost} cr`, px + 30, by + 22);
        ctx.fillStyle = afford ? 'rgba(180,215,235,0.85)' : 'rgba(180,180,180,0.45)';
        ctx.font = '12px system-ui, sans-serif';
        ctx.fillText(p.blurb, px + 30, by + 42);
        ry += 62;
      }
    }

    // sell
    const sellY = py + ph - 52;
    ctx.fillStyle = 'rgba(120,50,60,0.85)';
    ctx.strokeStyle = 'rgba(255,120,140,0.5)';
    roundRect(ctx, px + 18, sellY, pw - 36, 38, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd0d8';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(`Sell for ${Math.floor(t.invested * 0.7)} cr`, px + 30, sellY + 24);
    ctx.restore();
  }

  drawEnemyPanel(ctx, e) {
    const d = ENEMY_TYPES[e.type];
    const px = WORLD.w - 360, py = 130, pw = 336, ph = 220;
    ctx.save();
    ctx.fillStyle = 'rgba(6,20,34,0.92)';
    ctx.strokeStyle = 'rgba(110,180,210,0.35)';
    roundRect(ctx, px, py, pw, ph, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = d.color;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(d.name, px + 22, py + 36);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`HP ${Math.ceil(e.hp)} / ${Math.ceil(e.maxHp)}`, px + 22, py + 70);
    ctx.fillText(`Speed ${d.speed} · Armor ${d.armor} · Bounty ${d.bounty}`, px + 22, py + 96);
    const tags = [];
    if (d.stealth) tags.push('STEALTH — needs Sonar');
    if (d.slowImmune) tags.push('SLOW IMMUNE');
    if (d.flying) tags.push('FLIES (short lane)');
    if (d.split) tags.push('SPLITS');
    if (d.shield) tags.push('SHIELDED');
    if (d.boss) tags.push('BOSS');
    ctx.fillStyle = 'rgba(255,180,120,0.9)';
    ctx.font = '13px system-ui, sans-serif';
    tags.forEach((t, i) => ctx.fillText(t, px + 22, py + 128 + i * 22));
    ctx.restore();
  }

  drawPlacingHint(ctx) {
    const def = TOWER_TYPES[this.placing];
    if (!def) return;
    const px = WORLD.w - 360, py = 130;
    ctx.save();
    ctx.fillStyle = 'rgba(6,20,34,0.92)';
    ctx.strokeStyle = 'rgba(110,180,210,0.35)';
    roundRect(ctx, px, py, 336, 130, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = def.color;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`Place ${def.name}`, px + 22, py + 36);
    ctx.fillStyle = '#cfe9f5';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(def.blurb, px + 22, py + 64);
    ctx.fillStyle = this.sim.credits >= def.cost ? '#ffd166' : '#ff8a8a';
    ctx.fillText(`Cost ${def.cost} cr  ·  click a glowing pad`, px + 22, py + 96);
    ctx.restore();
  }

  // ---- input ----
  screenToWorld(sx, sy) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (sx - rect.left) / rect.width * WORLD.w,
      y: (sy - rect.top) / rect.height * WORLD.h,
    };
  }

  onPointerMove(sx, sy) {
    const p = this.screenToWorld(sx, sy);
    this.hoverSpot = SPOTS.find((s) => Math.hypot(s.x - p.x, s.y - p.y) < 28) || null;
    this.hoverTower = this.sim.towers.find((t) => Math.hypot(t.x - p.x, t.y - p.y) < 32) || null;
  }

  onPointerDown(sx, sy) {
    const p = this.screenToWorld(sx, sy);

    // palette clicks
    const ids = ['vent', 'anemone', 'sonar', 'jelly', 'harpoon', 'lure', 'kelp'];
    const y = WORLD.h - 118, cw = 118, gap = 10;
    const total = ids.length * cw + (ids.length - 1) * gap;
    let x0 = (WORLD.w - total) / 2;
    if (p.y >= y && p.y <= y + 96) {
      for (let i = 0; i < ids.length; i++) {
        const bx = x0 + i * (cw + gap);
        if (p.x >= bx && p.x <= bx + cw) {
          this.placing = this.placing === ids[i] ? null : ids[i];
          this.selectedTower = null;
          sfx.ui();
          return;
        }
      }
    }

    // speed buttons
    const btnX = WORLD.w - 330;
    if (p.y >= 22 && p.y <= 62 && p.x >= btnX && p.x < btnX + 4 * 72) {
      const i = Math.floor((p.x - btnX) / 72);
      this.setSpeed(i);
      return;
    }

    // panel upgrade / sell
    if (this.selectedTower) {
      const px = WORLD.w - 360, py = 130, pw = 336, ph = 360;
      if (p.x >= px + 18 && p.x <= px + pw - 18) {
        const opts = nextUpgradeIds(this.selectedTower);
        let ry = py + 128;
        for (const id of opts) {
          if (p.y >= ry && p.y <= ry + 54) {
            this.upgradeTower(this.selectedTower, id);
            return;
          }
          ry += 62;
        }
        const sellY = py + ph - 52;
        if (p.y >= sellY && p.y <= sellY + 38) {
          this.sellTower(this.selectedTower);
          return;
        }
      }
    }

    // build on spot
    if (this.placing && this.hoverSpot) {
      this.placeTower(this.placing, this.hoverSpot.x, this.hoverSpot.y);
      return;
    }

    // select tower / enemy
    const t = this.sim.towers.find((tt) => Math.hypot(tt.x - p.x, tt.y - p.y) < 32);
    if (t) {
      this.selectedTower = t;
      this.selectedEnemy = null;
      this.placing = null;
      sfx.ui();
      return;
    }
    const e = this.sim.enemies.find((ee) => !ee.dead && Math.hypot(ee.x - p.x, ee.y - p.y) < 28);
    if (e) {
      this.selectedEnemy = e;
      this.selectedTower = null;
      sfx.ui();
      return;
    }
    this.selectedTower = null;
    this.selectedEnemy = null;
  }

  onKey(key) {
    const k = key.toLowerCase();
    if (k === ' ' || k === 'p') { this.togglePause(); return true; }
    // towers first — 1-7 must not collide with speed
    if (k >= '1' && k <= '7') {
      const ids = ['vent', 'anemone', 'sonar', 'jelly', 'harpoon', 'lure', 'kelp'];
      this.placing = ids[Number(k) - 1];
      this.selectedTower = null;
      sfx.ui();
      return true;
    }
    if (k === '0') { this.setSpeed(0); return true; }
    if (k === '=' || k === '+' || k === ']') {
      this.setSpeed(Math.min(3, this.speedIdx + 1));
      return true;
    }
    if (k === '-' || k === '_' || k === '[') {
      this.setSpeed(Math.max(0, this.speedIdx - 1));
      return true;
    }
    if (k === 'f1') { this.setSpeed(1); return true; }
    if (k === 'f2') { this.setSpeed(2); return true; }
    if (k === 'f3') { this.setSpeed(3); return true; }
    if (k === 'u') {
      if (this.selectedTower) {
        const opts = nextUpgradeIds(this.selectedTower);
        if (opts[0]) this.upgradeTower(this.selectedTower, opts[0]);
      }
      return true;
    }
    if (k === 's') {
      if (this.selectedTower) this.sellTower(this.selectedTower);
      return true;
    }
    if (k === 'z') { this.undo(); return true; }
    if (k === 'm') { toggleMute(); return true; }
    if (k === 'r') { this.restart(); return true; }
    if (k === 'escape') {
      this.placing = null;
      this.selectedTower = null;
      return true;
    }
    return false;
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
