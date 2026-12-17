// FX: particles, rings, tracers, lightning, floating texts. Event aggregation for high game speeds.
import { MAP, TOWERS, ENEMIES } from './data.js';
import { TOWER_SCALE } from './sprites.js';
import { HEART_C, TAU, rgba, shade, mix, drawGlow, drawDisc, circ, line, text, drawText, textSprite, bubbleSprite, coinSprite, glowSprite, clamp, easeOut } from './gfx.js';

const HIT_COL = { shrimp: '#ffb08a', urchin: '#d9b8ff', cone: '#ffd37a', jelly: '#a6e4ff', eel: '#fff27a', archer: '#7ff0e0', clam: '#ffd0ec', lantern: '#fff08a', '': '#a6f08a' };
const MUZZLE = { shrimp: [31, 9.5], cone: [44, 0], archer: [33, 0], eel: [22, 0] };

export function muzzleOf(t, ang) {
  const m = MUZZLE[t.type];
  if (!m) return [t.x, t.y];
  const sc = (1 + 0.06 * (t.level || 0)) * TOWER_SCALE, ca = Math.cos(ang), sa = Math.sin(ang);
  return [t.x + (ca * m[0] - sa * m[1]) * sc, t.y + (sa * m[0] + ca * m[1]) * sc];
}

export class FX {
  constructor(R) {
    this.R = R;
    this.reset();
  }
  reset() {
    this.parts = []; this.rings = []; this.beams = []; this.bolts = []; this.texts = []; this.bu = new Map();
    this.hitAcc = new Map(); this.hitClock = 0;
    this.smallGold = 0; this.smallGoldX = 0; this.smallGoldY = 0; this.smallGoldT = 0;
    this.sparkBudget = 0; this.winT = 0; this.busy = false; this.ringBudget = 10; this.lod = 0;
  }

  // ------------------------------------------------------------------ emit helpers
  part(p) { if (this.parts.length < (this.lod ? 220 : 400)) this.parts.push(p); }
  bubble(x, y, s, col, vx = 0, vy = -20, life = 0.8) { if (this.parts.length > (this.lod ? 90 : 200)) return; this.part({ k: 0, x, y, vx, vy, s, col, life, max: life, ph: Math.random() * 6 }); }
  spark(x, y, s, col, vx = 0, vy = 0, life = 0.3, drag = 2) { if (this.parts.length > (this.lod ? 160 : 320)) return; this.part({ k: 1, x, y, vx, vy, s, col, life, max: life, drag }); }
  coin(x, y, vx, vy, life = 0.9) { this.part({ k: 2, x, y, vx, vy, s: 4.2, col: '#ffd45a', life, max: life, rot: Math.random() * 6, g: 260 }); }
  dot(x, y, s, col, vx, vy, life = 0.5) { this.part({ k: 3, x, y, vx, vy, s, col, life, max: life, g: 120 }); }
  ring(x, y, r0, r1, col, life, w = 3, kind = 0, layer = 1) { if (this.rings.length < 56) this.rings.push({ x, y, r0, r1, col, life, max: life, w, kind, layer, rot: Math.random() * 6 }); }
  beam(o) {
    // a tower that is still showing a beam of the same kind just re-aims it (at 5x speed a tower fires several times per frame)
    if (o.uid) {
      const old = this.bu.get(o.uid);
      if (old && old.kind === o.kind && old.life > old.max * 0.4) { old.x1 = o.x1; old.y1 = o.y1; old.x2 = o.x2; old.y2 = o.y2; old.life = Math.max(old.life, o.life * 0.8); old.col = o.col; old.w = o.w; return; }
      this.bu.set(o.uid, o);
    }
    if (this.beams.length < 70) { o.max = o.life; this.beams.push(o); }
  }
  bolt(o) { if (this.bolts.length < 40) { o.max = o.life; o.seed = Math.random() * 1000; this.bolts.push(o); } }
  text(x, y, str, col, size, life = 1.0, vy = -28, extra) {
    if (this.texts.length > 48) return;
    const o = { x, y, str, col, size, life, max: life, vy, dx: (Math.random() - 0.5) * 6 };
    if (extra) Object.assign(o, extra);
    this.texts.push(o);
  }
  // low-importance ring: dropped when the frame already spawned a lot of them (5x speed, 100+ events)
  ring2(x, y, r0, r1, col, life, w = 2) { if (this.ringBudget-- > 0) this.ring(x, y, r0, r1, col, life, w); }
  burst(x, y, n, col, speed, life = 0.5, size = 3) {
    n = Math.min(n, this.busy ? 6 : 18);
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (0.4 + Math.random() * 0.8); this.spark(x, y, size * (0.6 + Math.random() * 0.8), col, Math.cos(a) * v, Math.sin(a) * v, life * (0.6 + Math.random() * 0.6)); }
  }
  bubbleBurst(x, y, n, col, speed = 40) {
    n = Math.min(n, this.busy ? 3 : 12);
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.8); this.bubble(x, y, 1.5 + Math.random() * 3, col, Math.cos(a) * v, Math.sin(a) * v - 14, 0.5 + Math.random() * 0.5); }
  }

  // ------------------------------------------------------------------ events
  onEvents(evs, game, view) {
    const R = this.R;
    let nHit = 0, nKill = 0;
    this.busy = evs.length > 24 || this.lod > 0; this.ringBudget = this.lod ? 2 : this.busy ? 4 : 10;
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      switch (e.k) {
        case 'shot': this.onShot(e, game); break;
        case 'zap': {
          this.bolt({ kind: 0, pts: e.pts, life: 0.24, col: '#ffe75a' });
          for (let k = 0; k < e.pts.length; k++) { const p = e.pts[k]; this.spark(p[0], p[1], 6, '#fff7a0', 0, 0, 0.22); if (k) this.burst(p[0], p[1], 2, '#ffe75a', 60, 0.25, 2.4); }
          if (e.pts.length > 3) R.addShake(1.2 + e.pts.length * 0.2);
          break;
        }
        case 'storm': {
          for (const p of e.pts) {
            const ox = (Math.random() - 0.5) * 40;
            this.bolt({ kind: 1, pts: [[p[0] + ox, p[1] - 300], [p[0], p[1]]], life: 0.4, col: '#d6e6ff' });
            this.ring(p[0], p[1], 6, 38, '#bfe0ff', 0.35, 3);
            this.spark(p[0], p[1], 20, '#ffffff', 0, 0, 0.3);
            this.burst(p[0], p[1], 3, '#bfe0ff', 90, 0.35, 2.6);
          }
          R.flashAmt = Math.max(R.flashAmt, 0.07); R.addShake(2);
          break;
        }
        case 'pulse': {
          if (e.t === 'urchin') { this.ring(e.x, e.y, 8, e.r, '#c9a0ff', 0.38, 5, 2, 0); this.ring(e.x, e.y, 4, e.r * 0.8, '#ffffff', 0.25, 2, 0, 1); }
          else if (e.t === 'jelly') { this.ring(e.x, e.y, 10, e.r, e.c || '#8fd3ff', 0.9, 3, 1, 0); this.ring(e.x, e.y, 6, e.r * 0.7, '#e6f8ff', 0.7, 2, 0, 0); }
          else { this.ring(e.x, e.y, 10, e.r, '#c8f0ff', 0.9, 4, 3, 0); this.ring(e.x, e.y, 6, e.r * 0.6, '#ffffff', 0.6, 3, 0, 1); R.addShake(2); }
          break;
        }
        case 'boom': {
          const r = e.r || 60, col = e.c || '#ffb06a';
          this.ring(e.x, e.y, 4, r, col, 0.38, 4, 0, 1);
          this.ring(e.x, e.y, 2, r * 0.9, '#ffffff', 0.22, 2, 4, 1);
          this.ring(e.x, e.y, 4, r, col, 0.4, 0, 4, 0);
          this.burst(e.x, e.y, e.clam ? 10 : 7, col, r * 2.2, 0.45, 3.2);
          if (e.clam) { for (let k = 0; k < 6; k++) this.bubble(e.x + (Math.random() - 0.5) * r, e.y + (Math.random() - 0.5) * r, 2 + Math.random() * 3, '#ffd7ee', 0, -40, 0.9); R.addShake(1.5); }
          else if (r > 80) R.addShake(1.2);
          break;
        }
        case 'mine': {
          this.beam({ kind: 7, x1: e.tx, y1: e.ty, x2: e.x, y2: e.y, life: 0.45, col: '#c18bff' });
          break;
        }
        case 'hit': {
          nHit++;
          // aggregate per enemy
          let a = this.hitAcc.get(e.id);
          if (!a) { a = { x: e.x, y: e.y, d: 0, tt: e.tt, t0: this.hitClock, n: 0 }; this.hitAcc.set(e.id, a); }
          a.d += e.d; a.x = e.x; a.y = e.y; a.n++; if (e.d > 0 && e.tt) a.tt = e.tt;
          if (this.sparkBudget > 0 && Math.random() < 0.6) { this.sparkBudget--; this.spark(e.x + (Math.random() - 0.5) * 8, e.y + (Math.random() - 0.5) * 8, 4 + Math.min(6, Math.sqrt(e.d) * 0.4), HIT_COL[e.tt] || '#ffffff', (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.2); }
          break;
        }
        case 'kill': nKill++; this.onKill(e, nKill); break;
        case 'leak': {
          const hx = HEART_C[0] - 10, hy = HEART_C[1];
          R.heartFlash = 1; R.addShake(8 + e.cost * 1.5);
          this.text(hx, hy - 70, '-' + e.cost, '#ff4a4a', 44 + Math.min(30, e.cost * 3), 1.8, -34, { leak: true });
          this.ring(hx, hy, 20, 150, '#ff3030', 0.8, 6, 0, 1);
          this.ring(hx, hy, 10, 100, '#ff9a9a', 0.55, 3, 0, 1);
          this.burst(hx, hy, 14, '#ff4a4a', 140, 0.6, 4);
          this.ring(e.x, e.y, 6, 40, '#ff5a5a', 0.4, 3);
          R.leakFlashT = 0.6;
          break;
        }
        case 'heal': {
          this.ring(e.x, e.y, 14, 125, '#7dff9c', 0.7, 3, 0, 0);
          for (let k = 0; k < 7; k++) { const a = Math.random() * TAU, d = 30 + Math.random() * 90; this.part({ k: 4, x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d, vx: 0, vy: -26 - Math.random() * 20, s: 4 + Math.random() * 3, col: '#7dff9c', life: 0.9, max: 0.9 }); }
          break;
        }
        case 'net': {
          this.beam({ kind: 8, x1: e.x, y1: e.y, x2: e.tx, y2: e.ty, life: 0.6, col: '#cfe0e4' });
          this.ring(e.tx, e.ty, 4, 34, '#cfe0e4', 0.5, 2, 5, 1);
          R.addShake(1.5);
          break;
        }
        case 'flash': {
          this.ring(e.x, e.y, 10, e.r, '#fff7b0', 0.7, 6, 0, 1);
          this.ring(e.x, e.y, 6, e.r, '#ffffff', 0.6, 0, 4, 0);
          this.burst(e.x, e.y, 14, '#fff7b0', 160, 0.7, 4);
          R.flashAmt = Math.max(R.flashAmt, 0.05);
          break;
        }
        case 'build': {
          const col = (TOWERS[e.type] && TOWERS[e.type].color) || '#ffffff';
          this.ring(e.x, e.y, 6, 44, col, 0.5, 4, 0, 1);
          this.bubbleBurst(e.x, e.y, 10, '#d8f8ff', 55);
          this.burst(e.x, e.y, 8, col, 80, 0.5, 3);
          break;
        }
        case 'upgrade': {
          const col = (TOWERS[e.type] && TOWERS[e.type].color) || '#ffffff';
          const up = TOWERS[e.type] && TOWERS[e.type].upgrades[e.code];
          this.ring(e.x, e.y, 8, 54, '#ffe27a', 0.6, 4, 0, 1);
          this.ring(e.x, e.y, 4, 38, col, 0.5, 3, 0, 1);
          for (let k = 0; k < 10; k++) { const a = Math.random() * TAU; this.spark(e.x + Math.cos(a) * 18, e.y + Math.sin(a) * 18, 4, k & 1 ? '#ffe27a' : '#ffffff', 0, -50 - Math.random() * 40, 0.8, 1); }
          this.text(e.x, e.y - 42, up ? up.name : 'Upgrade', e.level >= 3 ? '#ffe27a' : '#ffffff', 15, 1.5, -18, { pill: col });
          R.addShake(e.level >= 3 ? 3 : 1);
          break;
        }
        case 'sell': {
          for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2; this.coin(e.x, e.y, Math.cos(a) * (60 + Math.random() * 80), Math.sin(a) * (80 + Math.random() * 90), 1); }
          this.text(e.x, e.y - 30, '+' + e.v, '#ffd45a', 20, 1.3, -30);
          this.bubbleBurst(e.x, e.y, 8, '#d8f8ff', 50);
          break;
        }
        case 'undo': {
          this.ring(e.x, e.y, 44, 4, '#bfe9ff', 0.35, 3, 0, 1);
          this.burst(e.x, e.y, 6, '#bfe9ff', 40, 0.35, 2.5);
          break;
        }
        case 'wave': this.onWave(e, game); break;
        case 'win': this.winT = 0.001; R.winFlash = 1; break;
        case 'lose': R.addShake(14); R.loseT = 0.001; break;
      }
    }
    // frame budget for sparks (more events -> fewer sparks per event)
    this.sparkBudget = nHit > 60 ? 5 : 10;
  }

  onShot(e, game) {
    const t = this.R.towerByUid(e.uid, game);
    const ang = Math.atan2(e.ty - e.y, e.tx - e.x);
    if (t) t._ra = ang;
    const [mx, my] = t ? muzzleOf(t, ang) : [e.x, e.y];
    switch (e.t) {
      case 'shrimp': {
        this.beam({ kind: 0, x1: mx, y1: my, x2: e.tx, y2: e.ty, life: 0.13, col: e.crit ? '#ffe27a' : '#e8fcff', w: e.boom ? 4 : 2, uid: e.crit || e.boom ? 0 : e.uid });
        this.bubbleBurst(mx, my, 3, '#d8f8ff', 36);
        this.ring2(e.tx, e.ty, 2, e.boom ? 20 : 12, '#bff6ff', 0.2, 2);
        if (e.crit) { this.spark(e.tx, e.ty, 30, '#ffe27a', 0, 0, 0.28); this.burst(e.tx, e.ty, 6, '#ffe27a', 110, 0.4, 3.4); this.text(e.tx, e.ty - 18, 'CRIT', '#ffe27a', 14, 0.7, -34); }
        if (e.boom) { this.ring(e.tx, e.ty, 4, 50, '#ffffff', 0.35, 4); this.beam({ kind: 9, x1: mx, y1: my, x2: e.tx, y2: e.ty, life: 0.25, col: '#ffb27a' }); }
        break;
      }
      case 'urchin': {
        this.beam({ kind: 1, x1: mx, y1: my, x2: e.tx, y2: e.ty, life: 0.18, col: '#c9a0ff', w: 2, uid: e.uid });
        this.spark(e.tx, e.ty, 8, '#b07cff', 0, 0, 0.2);
        break;
      }
      case 'cone': {
        this.beam({ kind: 2, x1: mx, y1: my, x2: e.tx, y2: e.ty, life: 0.38, col: '#ffd37a', ext: e.line || 0, uid: e.uid });
        this.ring2(e.tx, e.ty, 3, 22, '#ffe9a8', 0.3, 3);
        this.spark(e.tx, e.ty, 14, '#fff0c0', 0, 0, 0.22);
        this.bubbleBurst(mx, my, 3, '#ffe9b8', 40);
        break;
      }
      case 'archer': {
        this.beam({ kind: 3, x1: mx, y1: my, x2: e.tx, y2: e.ty, life: 0.2, col: '#7ff0e0', uid: e.uid });
        this.bubbleBurst(e.tx, e.ty, 4, '#bffaff', 55);
        this.ring2(e.tx, e.ty, 3, 15, '#bffaff', 0.25, 2);
        break;
      }
    }
  }

  onKill(e, n) {
    const R = this.R;
    const def = ENEMIES[e.type], col = (def && def.color) || '#ffffff';
    const heavy = n < 10;
    if (e.boss) {
      this.ring(e.x, e.y, 10, 230, '#ffd45a', 0.9, 7, 0, 1);
      this.ring(e.x, e.y, 6, 150, '#ffffff', 0.6, 4, 0, 1);
      this.ring(e.x, e.y, 6, 200, col, 0.8, 0, 4, 0);
      this.burst(e.x, e.y, 18, '#ffd45a', 280, 1.0, 5);
      this.burst(e.x, e.y, 18, col, 200, 1.2, 6);
      this.bubbleBurst(e.x, e.y, 12, '#d8f8ff', 120);
      for (let k = 0; k < 16; k++) { const a = Math.random() * TAU, v = 70 + Math.random() * 200; this.coin(e.x, e.y, Math.cos(a) * v, Math.sin(a) * v - 80, 1.4); }
      this.text(e.x, e.y - 30, '+' + e.bounty, '#ffd45a', 40, 2.0, -26, { gold: true });
      R.addShake(16); R.flashAmt = Math.max(R.flashAmt, 0.12);
      return;
    }
    const r = e.r || 12;
    if (heavy) {
      this.ring2(e.x, e.y, r * 0.5, r * 2.3, mix(col, '#ffffff', 0.35), 0.3, 2.4);
      for (let i = 0; i < Math.min(5, 2 + (r / 8 | 0)); i++) { const a = Math.random() * TAU, v = 30 + Math.random() * 60; this.bubble(e.x, e.y, 1.8 + Math.random() * 2.6, mix(col, '#ffffff', 0.5), Math.cos(a) * v, Math.sin(a) * v - 12, 0.45 + Math.random() * 0.4); }
      this.dot(e.x, e.y, 2.6, col, (Math.random() - 0.5) * 120, -40 - Math.random() * 40, 0.4);
      this.dot(e.x, e.y, 2.2, col, (Math.random() - 0.5) * 120, -40 - Math.random() * 40, 0.4);
    } else if (n < 24) this.bubble(e.x, e.y, 2.4, mix(col, '#ffffff', 0.5), (Math.random() - 0.5) * 40, -30, 0.4);
    if (e.bounty >= 5) {
      const nc = Math.min(5, 1 + (e.bounty / 8 | 0));
      if (n < 14) for (let i = 0; i < nc; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.8, v = 50 + Math.random() * 70; this.coin(e.x, e.y, Math.cos(a) * v, Math.sin(a) * v, 0.8); }
      this.text(e.x, e.y - r - 6, '+' + e.bounty, '#ffd45a', e.bounty >= 14 ? 19 : 15, 1.1, -34, { gold: true });
    } else {
      this.smallGold += e.bounty; this.smallGoldX = e.x; this.smallGoldY = e.y - r;
    }
    if (e.route === 'air') { this.burst(e.x, e.y, 3, '#e8f8ff', 70, 0.35, 2.6); }
  }

  onWave(e, game) {
    const R = this.R;
    R.waveFlash = 1;
    this.ring(0, 170, 10, 120, '#9dffb4', 0.9, 4, 0, 1);
    this.ring(0, 300, 10, 120, '#fff0b8', 0.9, 3, 0, 1);
    for (const t of game.towers) {
      if (t.type !== 'clam') continue;
      let inc = t.s.income;
      if (t.s.interest) inc += Math.min(t.s.interestCap, Math.max(0, game.gold - e.income) * t.s.interest);
      inc = Math.round(inc);
      if (inc <= 0) continue;
      t._incomeT = 1.1;
      this.text(t.x, t.y - 60, '+' + inc, '#ffd45a', 21, 1.6, -26, { gold: true });
      for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6; this.coin(t.x, t.y - 6, Math.cos(a) * (40 + Math.random() * 40), Math.sin(a) * (80 + Math.random() * 40), 0.9); }
      this.ring(t.x, t.y, 6, 34, '#ffe9f6', 0.6, 3);
    }
  }

  // ------------------------------------------------------------------ update
  update(dt, game) {
    this.hitClock += dt;
    // flush aggregated damage numbers
    if (this.hitAcc.size) {
      for (const [id, a] of this.hitAcc) {
        if (this.hitClock - a.t0 < 0.32) continue;
        this.hitAcc.delete(id);
        const en = this.R.enemyById.get(id);
        const thr = en ? Math.max(6, en.maxHp * 0.02) : 12;
        if (a.d >= thr && this.texts.length < 40) {
          const s = a.d >= 1000 ? (a.d / 1000).toFixed(1) + 'k' : a.d >= 100 ? String(Math.round(a.d / 10) * 10) : String(Math.round(a.d));
          const big = en ? clamp(a.d / (en.maxHp * 0.12), 0, 1) : 0.3;
          this.text(a.x + (Math.random() - 0.5) * 14, a.y - (en ? en.r : 10) - 6, s, HIT_COL[a.tt] || '#ffffff', 11 + big * 7, 0.8, -32, { dmg: true });
        }
      }
    }
    if (this.smallGold > 0) {
      this.smallGoldT += dt;
      if (this.smallGoldT > 0.55) { this.text(this.smallGoldX, this.smallGoldY, '+' + this.smallGold, '#ffd45a', 13, 0.9, -28, { gold: true }); this.smallGold = 0; this.smallGoldT = 0; }
    }
    // particles
    const P = this.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.life -= dt;
      if (p.life <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; }
      if (p.k === 1 && p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; }
      if (p.g) p.vy += p.g * dt;
      if (p.k === 0) p.vx += Math.sin(p.ph + p.life * 8) * 40 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.rot !== undefined) p.rot += dt * 9;
    }
    const upd = (arr) => { for (let i = arr.length - 1; i >= 0; i--) { arr[i].life -= dt; if (arr[i].life <= 0) { arr[i] = arr[arr.length - 1]; arr.pop(); } } };
    upd(this.rings); upd(this.beams); upd(this.bolts);
    const T = this.texts;
    for (let i = T.length - 1; i >= 0; i--) {
      const t = T[i]; t.life -= dt; t.y += t.vy * dt; t.vy *= Math.max(0, 1 - 1.6 * dt);
      if (t.life <= 0) { T.splice(i, 1); }
    }
    if (this.winT > 0 && game && game.phase === 'won') {
      this.winT += dt;
      if (this.winT < 12 && Math.random() < 0.9) {
        const x = Math.random() * 1600, col = ['#ffe27a', '#7ff0e0', '#ff9ad2', '#bff6ff'][(Math.random() * 4) | 0];
        this.spark(x, 920, 7, col, (Math.random() - 0.5) * 40, -240 - Math.random() * 260, 2.0, 0.4);
        this.bubble(x, 910, 2 + Math.random() * 4, '#e8fbff', 0, -80 - Math.random() * 60, 3);
      }
    }
  }

  // ------------------------------------------------------------------ draw
  drawUnder(c, time) {
    // floor-level rings / area flashes
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      if (r.layer !== 0) continue;
      this.drawRing(c, r, time);
    }
    c.restore();
  }

  drawRing(c, r, time) {
    const p = 1 - r.life / r.max, e = easeOut(p), rad = r.r0 + (r.r1 - r.r0) * e, a = Math.pow(1 - p, 1.3);
    switch (r.kind) {
      case 0: c.strokeStyle = rgba(r.col, a); c.lineWidth = Math.max(0.6, r.w * (1 - p * 0.6)); circ(c, r.x, r.y, rad); c.stroke(); break;
      case 1: // jelly: soft fill + ring
        drawDisc(c, r.col, r.x, r.y, rad, a * 0.22);
        c.strokeStyle = rgba(r.col, a * 0.9); c.lineWidth = r.w; circ(c, r.x, r.y, rad); c.stroke();
        break;
      case 2: // urchin spiky ring
        drawDisc(c, r.col, r.x, r.y, rad, a * 0.18);
        c.strokeStyle = rgba(r.col, a); c.lineWidth = r.w * (1 - p * 0.5); c.setLineDash([2.5, 6]); c.lineDashOffset = -p * 20; circ(c, r.x, r.y, rad); c.stroke(); c.setLineDash([]);
        c.strokeStyle = rgba('#ffffff', a * 0.7); c.lineWidth = 1.4; circ(c, r.x, r.y, rad); c.stroke();
        break;
      case 3: { // maelstrom swirl
        drawDisc(c, r.col, r.x, r.y, rad, a * 0.25);
        c.lineWidth = r.w; c.strokeStyle = rgba(r.col, a);
        for (let k = 0; k < 3; k++) { const a0 = r.rot + p * 6 + k * 2.1; c.beginPath(); c.arc(r.x, r.y, rad * 0.9, a0, a0 + 1.5); c.stroke(); c.beginPath(); c.arc(r.x, r.y, rad * 0.55, a0 + 1, a0 + 2.4); c.stroke(); }
        c.strokeStyle = rgba('#ffffff', a * 0.6); c.lineWidth = 2; circ(c, r.x, r.y, rad); c.stroke();
        break;
      }
      case 4: drawDisc(c, r.col, r.x, r.y, rad, a * 0.35); break; // flat flash disc
      case 5: { // net web
        c.strokeStyle = rgba(r.col, a); c.lineWidth = r.w;
        for (let k = 0; k < 8; k++) { const an = r.rot + k * TAU / 8; line(c, r.x, r.y, r.x + Math.cos(an) * rad, r.y + Math.sin(an) * rad); c.stroke(); }
        circ(c, r.x, r.y, rad * 0.5); c.stroke(); circ(c, r.x, r.y, rad); c.stroke();
        break;
      }
    }
  }

  drawOver(c, time) {
    // rings (layer 1)
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const r of this.rings) if (r.layer === 1) this.drawRing(c, r, time);
    c.restore();
    // beams (shrimp tracers are batched: one path, two strokes per fade bucket)
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    this.drawShrimpBeams(c);
    this.drawArcherSpineBeams(c);
    for (const b of this.beams) if ((b.kind !== 0 || b.w > 2 || b.col !== '#e8fcff') && b.kind !== 1 && b.kind !== 3) this.drawBeam(c, b, time);
    c.restore();
    // bolts
    c.save();
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const b of this.bolts) this.drawBolt(c, b);
    c.restore();
    // particles
    const P = this.parts;
    c.save();
    // pass 1: normal (bubbles, dots, coins)
    let lastA = -1;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], f = p.life / p.max;
      if (p.k === 0) {
        const a = Math.min(1, f * 2) * 0.9; if (Math.abs(a - lastA) > 0.04) { c.globalAlpha = a; lastA = a; }
        const r = p.s * (1.1 - f * 0.2) * 1.34; c.drawImage(bubbleSprite(p.col), p.x - r, p.y - r, r * 2, r * 2);
      } else if (p.k === 3) {
        c.globalAlpha = Math.min(1, f * 2.5); lastA = -1; const r = p.s * (0.5 + f * 0.5); c.drawImage(glowSprite(p.col), p.x - r * 1.4, p.y - r * 1.4, r * 2.8, r * 2.8);
      } else if (p.k === 2) {
        const w = Math.max(0.25, Math.abs(Math.cos(p.rot)));
        c.globalAlpha = Math.min(1, f * 3); lastA = -1;
        c.drawImage(coinSprite(), p.x - p.s * w * 1.3, p.y - p.s * 1.3, p.s * w * 2.6, p.s * 2.6);
      }
    }
    // pass 2: additive (sparks, motes, coin glows)
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < P.length; i++) {
      const p = P[i], k = p.k;
      if (k === 0 || k === 3) continue;
      const f = p.life / p.max;
      if (k === 1) { const r = p.s * (0.4 + f * 0.9) * 1.6; c.globalAlpha = Math.min(1, f * 1.8); c.drawImage(glowSprite(p.col), p.x - r, p.y - r, r * 2, r * 2); }
      else if (k === 4) { const r = p.s * 1.8; c.globalAlpha = Math.min(1, f * 2) * Math.min(1, (1 - f) * 4); c.drawImage(glowSprite(p.col), p.x - r, p.y - r, r * 2, r * 2); }
      else if (k === 2) { const r = p.s * 2.2; c.globalAlpha = Math.min(1, f * 2) * 0.5; c.drawImage(glowSprite('#ffd45a'), p.x - r, p.y - r, r * 2, r * 2); }
    }
    c.globalAlpha = 1;
    c.restore();
  }

  drawShrimpBeams(c) {
    for (let bucket = 0; bucket < 2; bucket++) {
      let any = false;
      c.beginPath();
      for (const b of this.beams) {
        if (b.kind !== 0 || b.w > 2 || b.col !== '#e8fcff') continue;
        const f = b.life / b.max; if ((f > 0.5) !== (bucket === 0)) continue;
        const dx = b.x2 - b.x1, dy = b.y2 - b.y1;
        c.moveTo(b.x1, b.y1);
        c.lineTo(b.x1 + dx * 0.33 + (Math.random() - 0.5) * 3, b.y1 + dy * 0.33 + (Math.random() - 0.5) * 3);
        c.lineTo(b.x1 + dx * 0.66 + (Math.random() - 0.5) * 3, b.y1 + dy * 0.66 + (Math.random() - 0.5) * 3);
        c.lineTo(b.x2, b.y2); any = true;
      }
      if (!any) continue;
      c.globalAlpha = bucket === 0 ? 0.85 : 0.45;
      c.strokeStyle = 'rgba(90,216,255,0.5)'; c.lineWidth = 5; c.stroke();
      c.strokeStyle = '#e8fcff'; c.lineWidth = 2.2; c.stroke();
    }
    c.globalAlpha = 1;
  }

  drawArcherSpineBeams(c) {
    // archer jets (kind 3) and urchin spines (kind 1): batched per fade bucket
    for (let bucket = 0; bucket < 2; bucket++) {
      let n3 = 0, n1 = 0;
      c.beginPath();
      for (const b of this.beams) {
        if (b.kind !== 3) continue;
        const f = b.life / b.max; if ((f > 0.5) !== (bucket === 0)) continue;
        c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); n3++;
      }
      if (n3) {
        c.globalAlpha = (bucket === 0 ? 0.85 : 0.45);
        c.strokeStyle = 'rgba(42,154,176,0.6)'; c.lineWidth = 5; c.stroke();
        c.strokeStyle = '#d6fcff'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#e8ffff'; c.beginPath();
        for (const b of this.beams) {
          if (b.kind !== 3) continue;
          const f = b.life / b.max; if ((f > 0.5) !== (bucket === 0)) continue;
          const p = 1 - f, dx = b.x2 - b.x1, dy = b.y2 - b.y1;
          for (let i = 0; i < 3; i++) { const u = ((p * 3 + i / 3) % 1); c.rect(b.x1 + dx * u - 1.6, b.y1 + dy * u - 1.6, 3.2, 3.2); }
        }
        c.fill();
      }
      c.beginPath();
      for (const b of this.beams) {
        if (b.kind !== 1) continue;
        const f = b.life / b.max; if ((f > 0.5) !== (bucket === 0)) continue;
        const p = 1 - f, u = Math.min(1, p * 4);
        const sx = b.x1 + (b.x2 - b.x1) * Math.max(0, u - 0.4), sy = b.y1 + (b.y2 - b.y1) * Math.max(0, u - 0.4);
        c.moveTo(sx, sy); c.lineTo(b.x1 + (b.x2 - b.x1) * u, b.y1 + (b.y2 - b.y1) * u); n1++;
      }
      if (n1) {
        c.globalAlpha = bucket === 0 ? 0.9 : 0.5;
        c.strokeStyle = '#2a1a4a'; c.lineWidth = 4; c.stroke();
        c.strokeStyle = '#c9a0ff'; c.lineWidth = 2; c.stroke();
      }
    }
    c.globalAlpha = 1;
  }

  drawBeam(c, b, time) {
    const p = 1 - b.life / b.max, f = 1 - p;
    switch (b.kind) {
      case 0: { // shrimp cavitation tracer
        const dx = b.x2 - b.x1, dy = b.y2 - b.y1;
        c.globalAlpha = f;
        c.beginPath(); c.moveTo(b.x1, b.y1);
        const n = 4; for (let i = 1; i < n; i++) { const u = i / n; c.lineTo(b.x1 + dx * u + (Math.random() - 0.5) * 3, b.y1 + dy * u + (Math.random() - 0.5) * 3); }
        c.lineTo(b.x2, b.y2);
        c.strokeStyle = rgba('#5ad8ff', 0.5); c.lineWidth = (b.w || 2) + 3; c.stroke();
        c.strokeStyle = b.col; c.lineWidth = b.w || 2; c.stroke();
        c.globalAlpha = 1; break;
      }
      case 1: { // urchin spine
        c.globalAlpha = f; const u = Math.min(1, p * 4);
        const sx = b.x1 + (b.x2 - b.x1) * Math.max(0, u - 0.4), sy = b.y1 + (b.y2 - b.y1) * Math.max(0, u - 0.4);
        const ex = b.x1 + (b.x2 - b.x1) * u, ey = b.y1 + (b.y2 - b.y1) * u;
        line(c, sx, sy, ex, ey); c.strokeStyle = '#2a1a4a'; c.lineWidth = 4; c.stroke();
        line(c, sx, sy, ex, ey); c.strokeStyle = b.col; c.lineWidth = 2; c.stroke();
        circ(c, ex, ey, 2.4); c.fillStyle = '#9dff6a'; c.fill();
        c.globalAlpha = 1; break;
      }
      case 2: { // cone harpoon
        const dx = b.x2 - b.x1, dy = b.y2 - b.y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
        const u = Math.min(1, p * 5), hx = b.x1 + dx * u, hy = b.y1 + dy * u;
        const ex = b.ext ? b.x2 + ux * b.ext : b.x2, ey = b.ext ? b.y2 + uy * b.ext : b.y2;
        const lu = b.ext ? Math.min(1, p * 5) : u;
        c.globalAlpha = Math.min(1, f * 1.6);
        // line trail
        c.setLineDash([]);
        const tx = b.x1 + (ex - b.x1) * lu, ty = b.y1 + (ey - b.y1) * lu;
        line(c, b.x1, b.y1, tx, ty); c.strokeStyle = '#3a2208'; c.lineWidth = 4.2; c.stroke();
        line(c, b.x1, b.y1, tx, ty); c.strokeStyle = b.col; c.lineWidth = 2; c.stroke();
        if (b.ext) { line(c, b.x2, b.y2, tx, ty); c.strokeStyle = '#fff3cc'; c.lineWidth = 1.2; c.stroke(); }
        // arrowhead
        const hx2 = b.ext ? tx : hx, hy2 = b.ext ? ty : hy;
        c.beginPath(); c.moveTo(hx2 + ux * 10, hy2 + uy * 10); c.lineTo(hx2 - ux * 4 - uy * 5, hy2 - uy * 4 + ux * 5); c.lineTo(hx2 - ux * 4 + uy * 5, hy2 - uy * 4 - ux * 5); c.closePath();
        c.fillStyle = '#fff0b8'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#3a2208'; c.stroke();
        c.globalAlpha = 1; break;
      }
      case 3: { // archer jet
        const dx = b.x2 - b.x1, dy = b.y2 - b.y1;
        c.globalAlpha = f * 0.85;
        line(c, b.x1, b.y1, b.x2, b.y2); c.strokeStyle = rgba('#2a9ab0', 0.6); c.lineWidth = 5; c.stroke();
        line(c, b.x1, b.y1, b.x2, b.y2); c.strokeStyle = '#d6fcff'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#e8ffff';
        for (let i = 0; i < 4; i++) { const u = ((p * 3 + i / 4) % 1); circ(c, b.x1 + dx * u + (Math.random() - 0.5) * 4, b.y1 + dy * u + (Math.random() - 0.5) * 4, 1.8); c.fill(); }
        c.globalAlpha = 1; break;
      }
      case 7: { // mine lob
        const u = Math.min(1, p / 0.8), mx = b.x1 + (b.x2 - b.x1) * u, my = b.y1 + (b.y2 - b.y1) * u - Math.sin(u * Math.PI) * 38;
        if (u < 1) { circ(c, mx, my, 4.6); c.fillStyle = '#2a2438'; c.fill(); c.strokeStyle = '#c18bff'; c.lineWidth = 1.6; c.stroke(); }
        else { c.globalAlpha = f * 2; circ(c, b.x2, b.y2, 5 + p * 14); c.strokeStyle = rgba('#c18bff', 0.6); c.lineWidth = 2; c.stroke(); c.globalAlpha = 1; }
        break;
      }
      case 8: { // net rope
        const sag = 14 * Math.sin(Math.min(1, p * 4) * Math.PI);
        const mx = (b.x1 + b.x2) / 2, my = (b.y1 + b.y2) / 2 + sag;
        c.globalAlpha = Math.min(1, f * 2);
        c.beginPath(); c.moveTo(b.x1, b.y1); c.quadraticCurveTo(mx, my, b.x2, b.y2);
        c.strokeStyle = '#1a2a30'; c.lineWidth = 4; c.stroke(); c.strokeStyle = b.col; c.lineWidth = 2; c.stroke();
        c.globalAlpha = 1; break;
      }
      case 9: { // sonic boom wave
        const dx = b.x2 - b.x1, dy = b.y2 - b.y1, ang = Math.atan2(dy, dx), u = Math.min(1, p * 2.5);
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = rgba(b.col, f); c.lineWidth = 4;
        c.beginPath(); c.arc(b.x1 + dx * u, b.y1 + dy * u, 14 + u * 10, ang - 0.9, ang + 0.9); c.stroke();
        c.globalCompositeOperation = 'source-over'; break;
      }
    }
  }

  drawBolt(c, b) {
    const p = 1 - b.life / b.max, f = 1 - p, pts = b.pts;
    const flick = Math.floor(p * 14);
    let s = b.seed + flick * 17.3;
    const rnd = () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
    const jit = 14;
    c.beginPath();
    for (let i = 0; i < pts.length - 1; i++) {
      const x1 = pts[i][0], y1 = pts[i][1], x2 = pts[i + 1][0], y2 = pts[i + 1][1];
      const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.min(7, (L / 18) | 0)), nx = -(y2 - y1) / (L || 1), ny = (x2 - x1) / (L || 1);
      if (i === 0) c.moveTo(x1, y1);
      for (let k = 1; k < n; k++) { const u = k / n, o = (rnd() - 0.5) * jit * (b.kind === 1 ? 2.2 : 1); c.lineTo(x1 + (x2 - x1) * u + nx * o, y1 + (y2 - y1) * u + ny * o); }
      c.lineTo(x2, y2);
    }
    c.globalAlpha = Math.min(1, f * 1.6);
    c.strokeStyle = rgba(b.col, 0.35); c.lineWidth = b.kind === 1 ? 14 : 9; c.stroke();
    c.strokeStyle = rgba(b.col, 0.9); c.lineWidth = b.kind === 1 ? 5 : 3.2; c.stroke();
    c.strokeStyle = '#ffffff'; c.lineWidth = b.kind === 1 ? 2.4 : 1.5; c.stroke();
    c.globalAlpha = 1;
  }

  drawTexts(c) {
    for (const t of this.texts) {
      const f = t.life / t.max, p = 1 - f;
      const a = Math.min(1, f * 3.2);
      let k;
      if (p < 0.14) k = 0.6 + (p / 0.14) * 0.55 + Math.sin((p / 0.14) * Math.PI) * 0.25; else k = 1.15 - Math.min(0.15, (p - 0.14) * 0.3);
      if (t.leak) k *= 1 + Math.sin(p * 18) * 0.05 * (1 - p);
      if (t.pill) {
        const sp = textSprite(t.str, t.size, t.col, '#06121e'), w = (sp.w - 10) * k + 14, size = t.size * k;
        c.globalAlpha = a * 0.85; c.fillStyle = 'rgba(4,20,34,0.8)';
        c.beginPath(); c.roundRect(t.x - w / 2, t.y - size * 0.8, w, size * 1.6, size * 0.8); c.fill();
        c.strokeStyle = t.pill; c.lineWidth = 1.5; c.stroke();
        drawText(c, t.str, t.x, t.y, t.size, t.col, a, '#06121e', k);
      } else {
        drawText(c, t.str, t.x + t.dx * p, t.y, t.size, t.col, a, t.gold ? '#4a2a00' : t.leak ? '#2a0000' : '#06121e', k);
      }
    }
    c.globalAlpha = 1;
  }
}
